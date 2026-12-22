/* Fallowborn — map tiles: the map backdrop painted in fixed-size tiles at a few
   zoom levels, each tile holding two layers. The ground layer carries terrain,
   sea, coast and rivers and does not change during a campaign; the realm layer
   carries realm colors and county borders; after an ownership change it is
   painted again only for the tiles that touch a changed county, visible
   ones first, laid over the ground they already have. The ground painter (js/map_paint.js) paints the ground
   layer from its lookup tables, whose bytes count against the cap below,
   and the realm layer is cut away under the rivers it paints; without the
   painter the ground keeps the plain look of the base image. The realm layer
   is painted in one shared canvas and laid over the ground into the tile's
   view, so a tile keeps two canvases (its ground and its view) and a frame
   copies one opaque image per tile. With memory to spare on desktop, a tile
   with weather also keeps its view without it. A frame only copies finished tiles;
   missing ones are painted after the frame, and until then the simple base
   image fills their place so the map never shows a hole.

   Painting stays off the main thread or in short slices. A background worker,
   started from a Blob as the autosave codec of js/save.js is, builds the
   ground painter's lookup tables and paints whole ground layers; it returns
   raw pixels, which the main thread only puts into the tile. The realm layer
   and the river cut need the live realm data and stay on the main thread,
   painted a band of rows at a time. When the browser refuses the worker, or
   it fails or stays silent, the ground is painted on the main thread in bands
   of rows too, which give exactly the pixels of the whole tile. Each task
   yields after about SLICE_MS, so no task paints a whole tile at once.

   Every retained map canvas, the tiles and the existing base, flat, highlight
   and border canvases included, counts against one memory cap (width times
   height times 4). When a new tile does not fit, the tiles farthest from the
   view are dropped first. On phones tiles are painted at a pixel ratio of at
   most 2. On every device the world-sized base and flat images are dropped
   while tiles are active, so an ownership change or a new map never bakes a
   whole world image; a half-resolution simple base stands in for missing
   tiles.

   The player turns the path on and off with the Map detail setting: Full
   draws tiles, Simple the base image of js/mapview.js. Full falls back to
   Simple by itself when the browser refuses a canvas or the memory cap
   cannot hold one screen. Pure presentation: no simulation, save or random
   draw reads or feeds it. */
window.FB = window.FB || {};

(function () {
  'use strict';

  /* Tile edge in tile pixels, and the tile pixels per world cell of each zoom
     level. A tile at scale s covers TILE / s world cells on each side. */
  const TILE = 256;
  const LEVELS = [1, 2, 4, 8];
  /* Phones paint tiles at this pixel ratio at most; the canvas keeps the
     device ratio and stretches the tiles. */
  const PHONE_TILE_RATIO = 2;
  /* Memory caps in bytes, for every retained map canvas together. */
  const CAP_BYTES = { phone:32000000, desktop:96000000 };
  /* Time one painting task may take before it yields, in ms, and while the
     view moves. */
  const SLICE_MS = 6, SLICE_MOVING_MS = 3;
  /* Most and fewest rows of tile pixels in one band of the main-thread
     ground painter (multiples of every level's sample step), and the rows in
     one band of a cell layer (the realm layer, and the plain ground). The
     painter's bands start small on every tile, since the first ones of a
     level are the slowest, then grow or shrink with the time the last one
     took. */
  const BAND_ROWS = 16, LEAST_ROWS = 4, CELL_ROWS = 16;
  let bandRows = LEAST_ROWS;
  /* A worker silent for this long is given up for the main-thread slices. */
  const WORKER_WAIT_MS = 10000;
  /* Rivers as the base image draws them; the realm layer is cut away under
     them with the same stroke so they keep their color under a realm wash. */
  const RIVER_STYLE = 'rgba(60,110,160,0.75)', RIVER_CUT = 'rgba(0,0,0,0.75)', RIVER_WIDTH = 1.2;

  const T = {
    enabled:false,
    TILE:TILE, LEVELS:LEVELS, PHONE_TILE_RATIO:PHONE_TILE_RATIO, CAP_BYTES:CAP_BYTES,
    /* counters for tests and the performance diagnostic; frame describes the
       last drawn frame */
    stats:{ groundPaints:0, realmPaints:0, rewashes:0, evictions:0, capBlocked:0, frame:null, prepareMs:null,
      prepareWhere:null, workerPaints:0, workerMs:null, bandPaints:0, workerFailures:0,
      slices:0, sliceMaxMs:0, change:null, planLayouts:0, planReuses:0,
      boundsWhere:null, boundsMs:null, boundsChangeReads:0 }
  };
  FB.mapTiles = T;

  let profile = null;          // { phone } fixed when the path starts over
  let capOverride = null;      // a smaller cap set by T.configure
  let entries = {};            // tile key -> tile record
  let entryCount = 0, tileBytes = 0;
  let scratch = null, scratchCtx = null, scratchImg = null, realmTile = null, realmCtx = null;
  let low = null, lowCtx = null;
  // counts every change of a picture a frame may copy; a finished view keeps its number as its stamp
  let changes = 1;
  let ground = null, realm = null, rivers = null, bounds = null;
  // washEpoch counts the weather laid into the views; rewashed: it changed since the last
  // plan; unseenWash: tiles in view carry weather that no frame was asked for yet
  let groundEpoch = 0, realmEpoch = 0, washEpoch = 0, rewashed = false, unseenWash = false;
  let view = null, visible = {}, wanted = [], timer = null, timerLate = false;
  // the tiles of the last plan, kept while a pan stays inside their bounds (layTiles)
  let laid = null;
  // a tile in view was dropped or found no room since the last plan
  let shortInView = false;
  /* why Full shows as Simple: 'canvas' (the browser refused one), 'memory'
     (the cap cannot hold one screen), or null; settled once the world images
     are back; shortage is what the cap was short for ({ area, held }) */
  let failed = null, settled = false, shortage = null;
  /* the ground painter (js/map_paint.js) paints the ground layer unless a
     test turns it off; its RGBA buffer and the river cover of one tile */
  let usePainter = true, paintImg = null, cover = null;
  /* the tile worker: the tables generation it holds, the bytes it holds,
     the one ground layer it is painting, and a watchdog; tablesGen numbers
     every new ground; job is the main-thread tile being painted in bands */
  let useWorker = true, worker = null, workerFailed = false, workerGen = -1, workerBytes = 0;
  let inflight = null, watchdog = null, tablesGen = 0, nextId = 0, job = null;
  /* the county bounds: the ground generation whose worker is reading them,
     one whose worker could not, and a main-thread read under way
     ({ grid, row, ms, b }) */
  let boundsGen = -1, workerBoundsFailed = -1, boundsScan = null;

  function bytesOf(canvas) { return canvas ? canvas.width * canvas.height * 4 : 0; }
  function clampInt(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }

  function detectProfile() {
    return { phone:!!(FB.isTouch || (FB.isSmallScreen && FB.isSmallScreen())) };
  }
  function profileOf() {
    if (!profile) profile = detectProfile();
    return profile;
  }

  T.active = function () {
    return T.enabled && !failed && !!FB.world && !!(FB.map && FB.map.canvas);
  };
  T.isPhone = function () { return profileOf().phone; };
  /* While tiles are active no device keeps the world-sized base and flat
     images: an ownership change then rebuilds only the realm tables and the
     half-resolution simple base, never a whole world image. */
  T.dropsWorldCanvases = function () { return T.active(); };
  T.capBytes = function () {
    return capOverride || (profileOf().phone ? CAP_BYTES.phone : CAP_BYTES.desktop);
  };
  /* Tile pixels per canvas pixel at the same zoom: below 1 on phones whose
     device ratio passes PHONE_TILE_RATIO. */
  T.density = function () {
    const dpr = (FB.map && FB.map.dpr) || 1;
    return profileOf().phone && dpr > PHONE_TILE_RATIO ? PHONE_TILE_RATIO / dpr : 1;
  };
  /* Tile pixels per CSS pixel the ground is painted for: the device ratio,
     at most PHONE_TILE_RATIO on phones. */
  function paintRatio() {
    const dpr = (FB.map && FB.map.dpr) || 1;
    return profileOf().phone && dpr > PHONE_TILE_RATIO ? PHONE_TILE_RATIO : dpr;
  }
  /* The level for a map zoom (canvas pixels per world cell): the nearest
     power of two of the wanted tile density, within LEVELS; a coarser one
     while the cap cannot hold a screen of that level, so that a large window
     shows a softer map rather than one with unfinished tiles. The lowest
     level is given even when it does not fit: T.draw then stops the path. */
  T.levelFor = function (z) {
    const s = ownLevel(z);
    if (s === LEVELS[0] || !FB.world || !FB.map || !FB.map.canvas) return s;
    return levelWithin(FB.map.canvas, z, s, fixedBytes(true));
  };
  function ownLevel(z) {
    const target = z * T.density();
    return clampInt(Math.pow(2, Math.round(Math.log(Math.max(target, 1e-6)) / Math.LN2)),
      LEVELS[0], LEVELS[LEVELS.length - 1]);
  }
  /* The level s, or the next coarser one whose screen fits under the cap
     beside the other bytes wherever the view lies on the tiles. */
  function levelWithin(size, z, s, other) {
    while (s > LEVELS[0] && other + screenBytes(size, s / z, s, 1) > T.capBytes()) s /= 2;
    return s;
  }
  /* What the close-zoom border picture and the kept ground hold: one of them at
     a time has pixels (js/mapview.js). */
  function borderBytes() { return bytesOf(FB.map.countyBorderCanvas) + FB.map.groundBytes(); }
  /* Whether they may take this many bytes at a zoom: under the cap, and without
     a coarser level for it; with ring, also beside all tiles of the last plan,
     those around the view included. */
  T.roomFor = function (z, bytes, ring) {
    const M = FB.map, border = borderBytes();
    if (!T.active()) return T.usedBytes() - border + bytes <= T.capBytes();
    const screen = bytesOf(M.canvas), other = fixedBytes(true) - Math.max(border, screen), s = ownLevel(z);
    if (ring && laid && other + Math.max(bytes, screen) + laid.ring.reduce(function (sum, t) {
      return sum + t.geo.w * t.geo.h * 4 * 2;
    }, 0) > T.capBytes()) return false;
    const within = levelWithin(M.canvas, z, s, other + Math.max(bytes, screen));
    return within === levelWithin(M.canvas, z, s, other + screen) &&
      other + bytes + screenBytes(M.canvas, within / z, within, 1) <= T.capBytes();
  };
  /* The flat close-zoom look (no grain, no baked borders) once the old
     renderer's cross-fade to its flat image is complete. */
  T.flatFor = function (z) {
    const mid = FB.map.SITE_Z_MID;
    return z >= mid && FB.clamp((z - mid) / 2, 0, 1) >= 1;
  };

  /* ---------- memory ---------- */
  function freeEntry(e) {
    dropBare(e);
    tileBytes -= bytesOf(e.ground) + bytesOf(e.view);
    if (e.ground) { e.ground.width = 0; e.ground.height = 0; }
    if (e.view) { e.view.width = 0; e.view.height = 0; }
    e.ground = null; e.view = null;
    delete entries[e.key];
    entryCount--;
    changes++;
  }
  function clearTiles() {
    Object.keys(entries).forEach(function (key) { freeEntry(entries[key]); });
    entries = {}; entryCount = 0; tileBytes = 0;
    visible = {}; wanted = []; view = null; job = null; laid = null; unseenWash = false; shortInView = false;
    if (timer) { clearTimeout(timer); timer = null; }
  }
  /* Canvases outside the tiles: the visible canvas, the world images, the
     scratch and simple base of this module, the de jure border caches, the
     close-zoom border cache, and the ground painter's lookup data.
     The close-zoom cache and that of the de jure view shown are reserved at
     one screen before they exist: they are made while a frame is drawn, after
     it chose the level of its tiles, which then had to make way for them. */
  function fixedBytes(reserveBorders) {
    const M = FB.map;
    let total = bytesOf(M.canvas) + bytesOf(M.base) + bytesOf(M.baseFlat) + bytesOf(M.hilite) +
      bytesOf(scratch) + bytesOf(realmTile) + bytesOf(low);
    total += reserveBorders ? Math.max(borderBytes(), bytesOf(M.canvas)) : borderBytes();
    const dejure = M.dejureBorderCache || {};
    Object.keys(dejure).forEach(function (mode) {
      if (!dejure[mode]) return;
      const held = bytesOf(dejure[mode].canvas);
      total += reserveBorders && mode === M.dejureBorderMode ? Math.max(held, bytesOf(M.canvas)) : held;
    });
    // the weather wash, pen strokes and icon sheets
    if (FB.mapOverlays) total += FB.mapOverlays.bytes();
    return total + lookupBytes();
  }
  /* Bytes of the tiles that cover a canvas at a density in tile pixels per
     canvas pixel: the fewest that can, plus extra ones on each axis where
     the view is not aligned to them. No level shows more than its world. */
  function screenBytes(size, density, level, extra) {
    const w = FB.world;
    const across = Math.min(Math.ceil(size.width * density / TILE) + extra, Math.ceil(w.W * level / TILE));
    const down = Math.min(Math.ceil(size.height * density / TILE) + extra, Math.ceil(w.H * level / TILE));
    return across * down * TILE * TILE * 4 * 2;
  }
  /* A quick estimate that rules out a cap far too small at any zoom: the
     fewest tiles that cover a screen at 1 / sqrt(2) tile pixels per wanted
     one. A real view can need more, since it is seldom aligned to its tiles
     and the lowest level has no coarser one, so T.draw also counts the tiles
     it is about to show. held is everything outside the tiles that is not
     sized by the screen. */
  function screenFits(size, held) {
    return held + screenCanvases(size) +
      screenBytes(size, Math.SQRT1_2 * T.density(), LEVELS[LEVELS.length - 1], 0) <= T.capBytes();
  }
  /* The visible canvas and the border cache as fixedBytes reserves it; the
     cache keeps an older, larger size until close zoom draws it again. */
  function screenCanvases(size) {
    const screen = size.width * size.height * 4;
    return screen + Math.max(screen, borderBytes());
  }
  function heldBytes() { return fixedBytes(true) - screenCanvases(FB.map.canvas); }
  /* Whether a screen at a zoom fits wherever the view lies on the tiles, at
     the level it would be drawn with; at the lowest level the tiles end at
     the world's edges. Asked before Full returns, so that the next pan does
     not end it again. */
  function anyViewFits(size, z, held) {
    const w = FB.world, other = held + screenCanvases(size);
    if (levelWithin(size, z, ownLevel(z), other) > LEVELS[0]) return true;
    const across = Math.min((Math.ceil(size.width / z / TILE) + 1) * TILE, w.W);
    const down = Math.min((Math.ceil(size.height / z / TILE) + 1) * TILE, w.H);
    return other + across * down * 4 * 2 <= T.capBytes();
  }
  /* Bytes held now by every retained map canvas, tiles included. */
  T.retainedBytes = function () {
    if (!FB.map || !FB.map.canvas) return 0;
    return fixedBytes(false) + tileBytes - lookupBytes();
  };
  /* What the cap counts: the retained canvases and the painter's lookup data. */
  T.usedBytes = function () {
    if (!FB.map || !FB.map.canvas) return 0;
    return fixedBytes(false) + tileBytes;
  };
  T.tileBytes = function () { return tileBytes; };
  T.tileCount = function () { return entryCount; };
  /* Canvases this module retains, for the performance diagnostic. */
  T.canvases = function () {
    const rows = [];
    if (scratch) rows.push({ name:'mapTiles.scratch', canvas:scratch });
    if (realmTile) rows.push({ name:'mapTiles.realmLayer', canvas:realmTile });
    if (low) rows.push({ name:'mapTiles.simpleBase', canvas:low });
    Object.keys(entries).sort().forEach(function (key) {
      const e = entries[key];
      if (e.ground) rows.push({ name:'mapTiles.' + key + '.ground', canvas:e.ground });
      if (e.view) rows.push({ name:'mapTiles.' + key + '.view', canvas:e.view });
      if (e.bare) rows.push({ name:'mapTiles.' + key + '.bare', canvas:e.bare });
    });
    return rows;
  };

  /* How far a tile is from the current view, in world cells; tiles of another
     level or look are farther than any tile of the current one. */
  function distanceOf(s, flat, tx, ty) {
    if (!view) return 0;
    const span = TILE / s;
    const dx = (tx + 0.5) * span - view.cx, dy = (ty + 0.5) * span - view.cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (s !== view.s || flat !== view.flat) {
      return 1e9 + Math.abs(Math.log(s / view.s) / Math.LN2) * 1e6 + (flat !== view.flat ? 5e5 : 0) + d;
    }
    return d;
  }
  /* Drop copies without weather, then the farthest tiles that are neither in
     view nor nearer than the given distance, until the extra bytes fit under
     the cap. */
  function makeRoom(extra, nearer, keep, evenVisible) {
    const cap = T.capBytes();
    let used = fixedBytes(true) + tileBytes;
    if (used + extra > cap) {
      Object.keys(entries).forEach(function (key) {
        if (used + extra > cap) used -= dropBare(entries[key]);
      });
    }
    while (used + extra > cap) {
      let worst = null, worstD = -1;
      Object.keys(entries).forEach(function (key) {
        if (key === keep || (visible[key] && !evenVisible)) return;
        const e = entries[key], d = distanceOf(e.s, e.flat, e.tx, e.ty);
        if (d > nearer && d > worstD) { worst = e; worstD = d; }
      });
      if (!worst) return false;
      used -= bytesOf(worst.ground) + bytesOf(worst.view);
      freeEntry(worst);
      T.stats.evictions++;
    }
    return true;
  }
  /* Keep the cap after it shrank or the fixed canvases grew (a resize, a
     border cache): tiles out of view go first, then the farthest in view,
     and the next frame takes a coarser level or stops the path. */
  function trim() {
    if (makeRoom(0, -1, null, false)) return;
    makeRoom(0, -1, null, true);
    shortInView = true;
    FB.map.request();
  }
  /* The bytes a tile still needs for its two canvases. */
  function lacking(e, geo) {
    return (e && e.ground ? 0 : geo.w * geo.h * 4) + (e && e.view ? 0 : geo.w * geo.h * 4);
  }
  /* What the ring around the view may take: the free bytes, and the tiles
     out of view with their distance, which it may only take from farther
     away than itself. */
  function ringRoom() {
    const far = [];
    let spare = 0; // the copies without weather, which makeRoom drops first
    Object.keys(entries).forEach(function (key) {
      const e = entries[key];
      spare += bytesOf(e.bare);
      if (visible[key]) return;
      far.push({ d:distanceOf(e.s, e.flat, e.tx, e.ty), bytes:bytesOf(e.ground) + bytesOf(e.view) });
    });
    return { free:T.capBytes() - fixedBytes(true) - tileBytes + spare, far:far };
  }
  /* Whether makeRoom would find these bytes for a ring tile, without
     dropping anything to find out. */
  function ringFits(room, extra, dist) {
    let free = room.free;
    for (let i = 0; free < extra && i < room.far.length; i++) if (room.far[i].d > dist) free += room.far[i].bytes;
    return free >= extra;
  }

  /* ---------- world images ---------- */
  /* Sizing a canvas clears it, so both ways the next base rebuild has to
     paint the whole world and not only the counties that changed. */
  function dropWorld() {
    const M = FB.map;
    M.base.width = 0; M.base.height = 0;
    M.baseFlat.width = 0; M.baseFlat.height = 0;
    M.forgetPainted();
  }
  function restoreWorld() {
    const M = FB.map, w = FB.world;
    M.base.width = w.W; M.base.height = w.H;
    M.baseFlat.width = w.W; M.baseFlat.height = w.H;
    M.forgetPainted();
  }
  function freeLow() {
    if (low) { low.width = 0; low.height = 0; }
    low = null; lowCtx = null;
  }
  function freeScratch() {
    if (scratch) { scratch.width = 0; scratch.height = 0; }
    if (realmTile) { realmTile.width = 0; realmTile.height = 0; }
    scratch = null; scratchCtx = null; scratchImg = null; realmTile = null; realmCtx = null;
    paintImg = null; cover = null;
  }
  function ensureScratch() {
    if (scratch) return true;
    scratch = document.createElement('canvas');
    // only the images are painted; nothing is ever drawn on this canvas, which makes them
    scratch.width = scratch.height = 1;
    scratchCtx = scratch.getContext('2d');
    if (!scratchCtx) { fail('canvas'); freeScratch(); return false; }
    scratchImg = scratchCtx.createImageData(TILE + 2, TILE + 2);
    return true;
  }

  /* ---------- Full and Simple ---------- */
  /* The tile path cannot go on: the path is off from here on, and the next
     frame (or base rebuild) puts the world images back and draws Simple. It
     is tried again for a new world, when Full is chosen anew and, after a
     memory shortage, once the map is small enough. T.onChange, when set, is
     told of every fallback and return (the Settings sheet says why). */
  T.onChange = null;
  function tellChange() { if (T.onChange) T.onChange(); }
  function fail(reason) {
    if (failed) return;
    failed = reason;
    settled = false;
    shortage = reason === 'memory' ? { area:FB.map.canvas.width * FB.map.canvas.height, held:heldBytes() } : null;
    FB.map.request();
    tellChange();
  }
  /* Free everything the tiles held after a failure and bring back the world
     images, still unpainted. True when that happened now, so that the caller
     rebuilds the base. */
  T.settle = function () {
    if (!failed || settled || !FB.world) return false;
    settled = true;
    stopWorker();
    clearTiles();
    ground = null; realm = null; rivers = null;
    freeLow();
    freeScratch();
    if (FB.mapPaint) FB.mapPaint.release();
    restoreWorld();
    return true;
  };
  /* The browser dropped its canvases and gives them back blank: paint every
     tile and the simple base again. */
  T.lost = function () {
    if (!T.active() || !ground) return;
    groundEpoch++;
    job = null;
    if (low) low.width = 0;
    T.ownershipChanged();
    FB.map.request();
  };
  /* The map canvas was sized again. A new pixel ratio changes the widths of
     rivers and shores and the sizes of the marks on the ground, so every
     tile is painted again; the lookup tables do not depend on it, and ground
     under way for the old ratio is dropped. After a memory shortage Full
     returns once a smaller map fits, judged by the kind of device that
     T.reset is about to read. */
  T.resized = function () {
    const el = FB.map && FB.map.canvas;
    if (T.active() && ground && ground.painter && ground.ratio !== paintRatio()) {
      ground.ratio = paintRatio();
      groundEpoch++;
      job = null;
      FB.map.request();
    }
    if (!T.enabled || failed !== 'memory' || !el || !FB.world || !settled) return;
    if (el.width * el.height >= shortage.area) return;
    const before = profile;
    profile = detectProfile();
    if (!screenFits(el, shortage.held) || !anyViewFits(el, FB.map.zoom, shortage.held)) {
      profile = before;
      return;
    }
    T.reset();
    FB.map.buildBase();
    FB.map.request();
    tellChange();
  };

  /* The detail of a player who never chose one: a data value per kind of
     device (FBDATA.mapDetail), read once so that a window resize does not
     change the map under the player. */
  let deviceDetail = null;
  function defaultDetail() {
    if (!deviceDetail) {
      const table = window.FBDATA && FBDATA.mapDetail;
      deviceDetail = table && table[detectProfile().phone ? 'phone' : 'desktop'] === 'full' ? 'full' : 'simple';
    }
    return deviceDetail;
  }
  /* The Map detail setting: the player's own choice, else the device's. */
  T.detail = function () {
    const prefs = FB.game && FB.game.uiPrefs, own = prefs && prefs.mapDetail;
    return own === 'full' || own === 'simple' ? own : defaultDetail();
  };
  /* Why a map set to Full draws as Simple ('canvas' or 'memory'), or null. */
  T.fallback = function () { return T.enabled ? failed : null; };
  /* The setting as the map opens (FB.map.init), before a world is bound. */
  T.startDetail = function () { T.enabled = T.detail() === 'full'; };
  /* Choose and remember a detail; the map changes at once. */
  T.setDetail = function (value) {
    const game = FB.game, full = value === 'full';
    if (game && game.uiPrefs) {
      game.uiPrefs.mapDetail = full ? 'full' : 'simple';
      if (game.saveUiPrefs) game.saveUiPrefs();
    }
    T.setEnabled(full);
  };

  /* Start over: a new world, or the path turned on or off. The profile is
     fixed here so a window resize cannot flip the phone choices mid-campaign. */
  T.reset = function () {
    clearTiles();
    ground = null; realm = null; rivers = null; bounds = null; boundsScan = null; boundsGen = -1;
    groundEpoch++; realmEpoch++;
    failed = null; settled = false; shortage = null;
    held = null; lastView = null;
    profile = detectProfile();
    if (T.dropsWorldCanvases()) dropWorld();
  };

  /* Turn the path on or off now, without touching the player's setting. */
  T.setEnabled = function (on) {
    on = !!on;
    if (on === T.enabled) return;
    T.enabled = on;
    const M = FB.map;
    T.reset();
    if (!M || !M.canvas || !FB.world) return;
    if (!on) {
      stopWorker();
      restoreWorld();
      freeLow();
      freeScratch();
      if (FB.mapPaint) FB.mapPaint.release();
    }
    M.buildBase();
    M.request();
    tellChange();
  };

  /* A smaller cap for tests; null restores the profile's cap. painter:false
     keeps the plain ground of the base image (tests compare the layers with
     the old renderer through it); null or true restores the ground painter.
     worker:false paints the ground in main-thread slices, as a browser
     without the worker does; null or true tries the worker again. */
  T.configure = function (options) {
    const has = function (key) { return !!options && Object.prototype.hasOwnProperty.call(options, key); };
    if (has('capBytes')) {
      capOverride = options.capBytes || null;
      if (T.active()) trim();
    }
    let renew = false;
    if (has('painter')) {
      const on = options.painter !== false;
      if (on !== usePainter) { usePainter = on; renew = true; }
    }
    if (has('worker')) {
      const on = options.worker !== false;
      if (on !== useWorker || (on && workerFailed)) {
        useWorker = on;
        workerFailed = false;
        stopWorker();
        renew = true;
      }
    }
    if (renew) {
      ground = null;
      if (T.active()) { T.ownershipChanged(); trim(); FB.map.request(); }
    }
  };
  T.painterActive = function () { return !!(ground && ground.painter); };
  /* How ground layers are painted now: 'worker', 'sliced' (main-thread
     bands) or 'plain' (no ground painter); null while the path is off. */
  T.paintMode = function () {
    if (!T.active() || !ground) return null;
    if (!ground.painter) return 'plain';
    return workerOn() ? 'worker' : 'sliced';
  };
  /* Nothing left to paint for the current view: no wanted tile, no band
     job, no worker layer, no lookup tables on their way, no county bounds
     still to read, no season's weather on its way and no tile in view that
     the next frame has to ask for again. */
  T.idle = function () {
    if (!T.active()) return true;
    scan();
    if (shortInView || rewashed || (FB.mapOverlays && FB.mapOverlays.pending())) return false;
    return !wanted.length && !job && !inflight && !waitingForTables() && (!ground || boundsReady());
  };

  function riverPath() {
    const path = new Path2D();
    for (const rv of ((FB.activeGeography && FB.activeGeography.rivers) || [])) {
      for (let i = 0; i < rv.length; i += 2) {
        const x = FB.lonToX(rv[i]), y = FB.latToY(rv[i + 1]);
        if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
      }
    }
    return path;
  }

  /* The ground painter's whole lookup tables on the main thread
     (js/map_paint.js), built now if the worker holds the only copy; null
     without the painter. The main thread needs them only to paint ground
     bands itself. */
  function fullTables() {
    if (!ground || !ground.painter) return null;
    if (!ground.tables) {
      const P = FB.mapPaint, t0 = now();
      ground.tables = P.prepare(P.worldInput(ground.world, ground.tints), ground.paintLook);
      T.stats.prepareMs = now() - t0;
      T.stats.prepareWhere = 'main';
      ground.light = null;
    }
    return ground.tables;
  }
  /* What the river cut of a realm layer reads: the whole tables, or the
     rivers the worker sent back with the world's own grid. */
  function riverTables() { return ground ? ground.tables || ground.light : null; }
  function waitingForTables() { return !!(ground && ground.painter && !riverTables()); }
  /* Bytes of the painter's lookup tables and scratch space, on the main
     thread and in the worker, and of the buffers this module keeps for it;
     they count against the cap. The main thread's whole scratch is counted
     whenever it holds the whole tables, since it may paint with them. */
  function lookupBytes() {
    if (!ground || !ground.painter) return 0;
    const P = FB.mapPaint, t = riverTables();
    let total = TILE * TILE * 4 + TILE * TILE;
    if (ground.tables) total += ground.tables.bytes + P.SCRATCH_BYTES;
    else total += (t ? t.bytes : 0) + P.RIVER_BYTES;
    if (worker && workerGen === ground.gen) total += workerBytes;
    return total;
  }
  T.lookupBytes = lookupBytes;

  /* ---------- the tile worker ---------- */
  /* The worker's text: the ground painter and a small message loop. Only the
     painter's inputs enter it: the grid, county tints and relief, rivers and
     the compiled look, never the game state. */
  function workerSource() {
    return ['var P = ' + FB.mapPaint.source() + ';',
      'var tables = null, gen = -1;',
      'function clock() { return self.performance && performance.now ? performance.now() : Date.now(); }',
      'onmessage = function (event) {',
      '  var m = event.data;',
      '  try {',
      '    if (m.type === "drop") { tables = null; gen = -1; P.release(); return; }',
      '    if (m.type === "prepare") {',
      '      tables = null; gen = -1;',
      '      var t0 = clock();',
      '      tables = P.prepare(m.input, m.look); gen = m.gen;',
      '      var R = tables.rivers;',
      '      postMessage({ type:"tables", gen:gen, ms:clock() - t0, W:tables.W, H:tables.H, HW:tables.HW,',
      '        HH:tables.HH, rivers:R, riverBytes:R.pts.byteLength + R.starts.byteLength + R.boxes.byteLength,',
      '        held:tables.bytes + m.input.grid.byteLength + P.SCRATCH_BYTES });',
      '      return;',
      '    }',
      '    if (m.type === "bounds") {',
      '      if (!tables || m.gen !== gen) { postMessage({ type:"bounds", gen:m.gen, none:true }); return; }',
      '      var t2 = clock(), B = P.boundsOf(m.n, tables.W, tables.H);',
      '      P.boundsRows(B, tables.grid, tables.W, 0, tables.H);',
      '      postMessage({ type:"bounds", gen:gen, ms:clock() - t2, minX:B.minX, maxX:B.maxX, minY:B.minY, maxY:B.maxY },',
      '        [B.minX.buffer, B.maxX.buffer, B.minY.buffer, B.maxY.buffer]);',
      '      return;',
      '    }',
      '    if (m.type === "paint") {',
      '      if (!tables || m.gen !== gen) { postMessage({ type:"tile", gen:m.gen, id:m.id, pixels:null }); return; }',
      '      var t1 = clock(), px = new Uint8ClampedArray(m.req.w * m.req.h * 4);',
      '      P.paintGround(tables, m.req, px, m.req.w);',
      '      postMessage({ type:"tile", gen:m.gen, id:m.id, pixels:px.buffer, ms:clock() - t1 }, [px.buffer]);',
      '    }',
      '  } catch (error) {',
      '    postMessage({ type:"error", gen:m && m.gen, message:String(error && error.message || error) });',
      '  }',
      '};'].join('\n');
  }
  function workerOn() {
    return !!(useWorker && !workerFailed && worker && ground && ground.painter);
  }
  function startWorker() {
    if (worker) return true;
    if (!useWorker || workerFailed || !window.Worker || !window.Blob || !window.URL || !URL.createObjectURL) {
      return false;
    }
    try {
      // Blob workers also start from file://, as the autosave codec's do.
      const url = URL.createObjectURL(new Blob([workerSource()], { type:'text/javascript' }));
      try { worker = new Worker(url); }
      finally { URL.revokeObjectURL(url); }
      worker.onmessage = workerMessage;
      worker.onerror = function (event) {
        if (event && event.preventDefault) event.preventDefault();
        giveUpWorker();
      };
      return true;
    } catch (error) {
      worker = null;
      giveUpWorker();
      return false;
    }
  }
  function clearWatch() {
    if (watchdog) { clearTimeout(watchdog); watchdog = null; }
  }
  function watch() {
    clearWatch();
    watchdog = setTimeout(function () { watchdog = null; giveUpWorker(); }, WORKER_WAIT_MS);
  }
  function stopWorker() {
    clearWatch();
    if (worker) worker.terminate();
    worker = null; inflight = null; workerGen = -1; workerBytes = 0; boundsGen = -1;
  }
  /* The browser refused the worker, or it failed or went silent: the rest
     is painted in main-thread slices, from tables built there. */
  function giveUpWorker() {
    stopWorker();
    workerFailed = true;
    T.stats.workerFailures++;
    // tables the worker never sent are built here, in one task
    if (T.active() && waitingForTables()) fullTables();
    schedule();
  }
  function post(message) {
    try { worker.postMessage(message); watch(); return true; }
    catch (error) { giveUpWorker(); return false; }
  }
  /* Hand the worker the inputs of a new ground; false when there is no worker. */
  function workerPrepare() {
    if (!startWorker()) return false;
    workerGen = -1; workerBytes = 0;
    const P = FB.mapPaint;
    boundsGen = -1;
    return post({ type:'prepare', gen:ground.gen, input:P.worldInput(ground.world, ground.tints),
      look:ground.paintLook });
  }
  /* With no ground left to paint, ask the worker for the county bounds of
     the grid it holds, so reading them never delays a tile. */
  function askBounds() {
    if (!workerOn() || workerGen !== ground.gen || boundsGen === ground.gen || boundsReady()) return;
    boundsGen = ground.gen;
    if (!post({ type:'bounds', gen:ground.gen, n:ground.world.provs.length })) boundsGen = -1;
  }
  function workerMessage(event) {
    const m = event.data || {};
    clearWatch();
    if (m.type === 'error') { giveUpWorker(); return; }
    if (m.type === 'bounds') {
      // a reply for an older ground or world is dropped; its grid may be gone
      if (!m.none && ground && m.gen === ground.gen && m.gen === boundsGen && ground.world === FB.world &&
          !boundsReady()) {
        takeBounds(ground.world.grid, m, 'worker', m.ms);
      }
      // the worker could not read this ground's grid: the main thread reads it in slices
      if (ground && m.gen === ground.gen && m.gen === boundsGen && !boundsReady()) workerBoundsFailed = ground.gen;
      if (m.gen === boundsGen) boundsGen = -1;
      rewatch();
      schedule();
      return;
    }
    if (m.type === 'tables') {
      if (!ground || m.gen !== ground.gen) { rewatch(); return; }
      workerGen = m.gen; workerBytes = m.held;
      if (!ground.tables) {
        ground.light = { W:m.W, H:m.H, HW:m.HW, HH:m.HH, grid:ground.world.grid, look:ground.paintLook,
          rivers:m.rivers, bytes:m.riverBytes };
        T.stats.prepareMs = m.ms;
        T.stats.prepareWhere = 'worker';
      }
      rewatch();
      schedule();
      return;
    }
    if (m.type !== 'tile' || !inflight || m.id !== inflight.id) { rewatch(); return; }
    const sent = inflight;
    inflight = null;
    const e = sent.e;
    if (m.pixels && ground && m.gen === ground.gen && sent.epoch === groundEpoch &&
        entries[sent.key] === e && e.ge !== groundEpoch) {
      putGround(e, new Uint8ClampedArray(m.pixels));
      T.stats.workerPaints++;
      T.stats.workerMs = m.ms;
      if (ready(e) && visible[e.key]) FB.map.request();
    }
    feedWorker();
    rewatch();
    schedule();
  }
  /* Keep the watchdog on while the worker owes an answer. */
  function rewatch() {
    if (worker && (inflight || (ground && ground.painter && workerGen !== ground.gen) ||
        (ground && boundsGen === ground.gen))) watch();
  }
  /* Give the worker the nearest wanted tile whose ground it can paint. */
  function feedWorker() {
    if (inflight || !ground || !T.active() || !workerOn() || workerGen !== ground.gen) return;
    if (FB.game && FB.game.fastForwarding) return;
    for (let guard = 0; guard < 64; guard++) {
      const want = scan().worker;
      if (!want) { askBounds(); return; }
      const e = claim(want);
      if (!e) continue;
      const id = ++nextId;
      inflight = { id:id, key:want.key, e:e, epoch:groundEpoch };
      if (!post({ type:'paint', gen:ground.gen, id:id, req:paintRequest(e) })) inflight = null;
      return;
    }
  }
  /* A whole ground layer's raw pixels (w * h RGBA) into its tile. */
  function putGround(e, px) {
    if (!ensureScratch()) return;
    const img = paintImage(), d = img.data, row = e.w * 4;
    if (e.w === TILE) d.set(px.subarray(0, e.h * row));
    else for (let y = 0; y < e.h; y++) d.set(px.subarray(y * row, (y + 1) * row), y * TILE * 4);
    const c = e.ground.getContext('2d');
    if (!c) { fail('canvas'); return; }
    c.putImageData(img, 0, 0, 0, 0, e.w, e.h);
    groundDone(e);
    T.stats.groundPaints++;
    // a band job painting ground into the same buffer starts its tile again
    if (job && job.layer === 'ground') job.row = 0;
  }
  function paintImage() {
    if (!paintImg) paintImg = scratchCtx.createImageData(TILE, TILE);
    return paintImg;
  }
  function coverBuffer() {
    if (!cover) cover = new Uint8Array(TILE * TILE);
    return cover;
  }

  /* New owners, colors or muted counties: rebuild the realm tables, then
     find the counties that really changed. Only the tiles that touch one of
     them get their realm layer painted again, laid over the ground they
     already have; every other finished tile stays as it is. Until a touched
     tile is painted, the simple base, rebuilt here with the new colors,
     stands in for it. When nothing changed, no tile is painted again. The
     ground tables are rebuilt, and the ground layers repainted, only when
     the map look itself changed, and then every tile is painted again. */
  T.ownershipChanged = function () {
    if (!T.active()) return;
    const M = FB.map, w = FB.world;
    const look = FB.mapLook.current(true);
    const keys = M.ownerHolderKeys();
    const layers = M.countyLayers(keys[0], look);
    const stamp = JSON.stringify([look.source, usePainter ? FBDATA.mapGround || null : null]);
    let rebuilt = false;
    if (!ground || ground.stamp !== stamp || ground.world !== w) {
      rebuilt = true;
      const paintLook = usePainter && FB.mapPaint ? FB.mapPaint.current() : null;
      ground = { stamp:stamp, world:w, look:look, tints:layers.tints, painter:!!paintLook, paintLook:paintLook,
        tables:null, light:null, gen:++tablesGen, ratio:1 };
      job = null;
      if (ground.painter) {
        ground.ratio = paintRatio();
        // the worker builds the tables off the main thread; without it, now
        T.stats.prepareMs = null;
        if (!workerPrepare()) fullTables();
      } else if (worker) {
        post({ type:'drop' });
        clearWatch();
        workerGen = -1; workerBytes = 0;
      }
      rivers = !ground.painter && typeof Path2D === 'function' ? riverPath() : null;
      groundEpoch++;
    }
    const prev = realm;
    realm = { look:look, owners:keys[0], holders:keys[1], realms:layers.realms,
      weights:layers.weights, muted:layers.muted };
    const change = !prev || rebuilt ? null : changedCounties(prev, realm);
    if (change && !change.list.length) {
      // the same colors, borders and muting the finished tiles were painted with
      T.stats.change = { counties:0, kept:entryCount, stale:0 };
      if (low && low.width) { M.dirty = true; return; }
    } else {
      const before = realmEpoch++;
      T.stats.change = settleTiles(change, before);
    }
    if (T.dropsWorldCanvases()) buildLow(layers, look);
    M.dirty = true;
  };

  /* ---------- conquest: which tiles a change touches ---------- */
  function sameRealmColor(a, b) {
    return a === b || !!(a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
  }
  /* The counties whose realm paint differs between two realm tables: owner
     or holder (they decide the border strength), realm color and weight, or
     muting. Null when the two tables do not describe the same counties. */
  function changedCounties(prev, next) {
    const n = next.owners.length;
    if (prev.owners.length !== n) return null;
    const flags = new Uint8Array(n), list = [];
    for (let i = 0; i < n; i++) {
      if (prev.owners[i] !== next.owners[i] || prev.holders[i] !== next.holders[i] ||
          prev.weights[i] !== next.weights[i] || prev.muted[i] !== next.muted[i] ||
          !sameRealmColor(prev.realms[i], next.realms[i])) {
        flags[i] = 1;
        list.push(i);
      }
    }
    return { flags:flags, list:list };
  }
  /* ---------- county bounds ---------- */
  /* The bounding box of every county in world cells, kept for the grid it
     was read from. A whole grid is read once, before the first change of
     owner needs it: taken from the outline boxes of js/mapview.js when they
     were read already, else by the tile worker once it has no ground left
     to paint, or, without the worker, in main-thread slices of BOUNDS_ROWS
     rows once no tile is waiting to be painted. A change that comes before
     any of these has finished reads the rest of the grid itself
     (stats.boundsChangeReads). */
  const BOUNDS_ROWS = 32;
  function boundsReady() {
    const w = FB.world;
    if (!w) return false;
    if (bounds && bounds.grid === w.grid) return true;
    // the outlines of js/mapview.js may have read the same boxes already
    if (w._provinceBoundsReady) {
      const P = FB.mapPaint, b = P.boundsOf(w.provs.length, w.W, w.H);
      for (const pr of w.provs) {
        const box = pr._bounds;
        if (!box) return false;
        b.minX[pr.idx] = box.minX; b.maxX[pr.idx] = box.maxX; b.minY[pr.idx] = box.minY; b.maxY[pr.idx] = box.maxY;
      }
      takeBounds(w.grid, b, 'outlines', 0);
      return true;
    }
    return false;
  }
  function takeBounds(grid, b, where, ms) {
    bounds = { grid:grid, minX:b.minX, maxX:b.maxX, minY:b.minY, maxY:b.maxY };
    boundsScan = null;
    T.stats.boundsWhere = where;
    T.stats.boundsMs = ms;
  }
  /* The main thread still has to read the bounds: none for this grid yet,
     and no worker that reads them once it has no ground to paint. */
  function boundsOwed() {
    if (!T.active() || !ground || boundsReady()) return false;
    return !(workerOn() && workerBoundsFailed !== ground.gen);
  }
  /* Read grid rows into the bounds until the clock passes the deadline
     (none: to the end), going on from an earlier read of the same grid. */
  function readBounds(deadline, where) {
    const P = FB.mapPaint, w = FB.world, W = w.W, H = w.H, grid = w.grid;
    if (!boundsScan || boundsScan.grid !== grid) {
      boundsScan = { grid:grid, row:0, ms:0, b:P.boundsOf(w.provs.length, W, H) };
    }
    const read = boundsScan, t0 = now();
    while (read.row < H) {
      const to = Math.min(H, read.row + BOUNDS_ROWS);
      P.boundsRows(read.b, grid, W, read.row, to);
      read.row = to;
      if (deadline !== null && now() >= deadline) break;
    }
    read.ms += now() - t0;
    if (read.row >= H) takeBounds(grid, read.b, where, read.ms);
  }
  function countyBounds() {
    if (!boundsReady()) {
      T.stats.boundsChangeReads++;
      readBounds(null, 'change');
    }
    return bounds;
  }
  T.boundsReady = boundsReady;
  /* A county's box as the tile path holds it, [minX, maxX, minY, maxY] by
     county index, or null before it is read. The outlines of js/mapview.js
     take their boxes from here when they can. */
  T.countyBox = function (i) {
    if (!bounds || !FB.world || bounds.grid !== FB.world.grid) return null;
    return [bounds.minX[i], bounds.maxX[i], bounds.minY[i], bounds.maxY[i]];
  };
  /* Whether a tile's realm layer reads a changed county: a county cell in
     the tile, or up to two cells beyond it (a pixel reads the grid up to
     half a cell away through the edge shift, its border looks one cell to
     the right and below, and a cut corner reads the cells around it). The
     boxes of the changed counties rule most tiles out; the others are
     checked cell by cell, within a work budget past which a tile is simply
     painted again. */
  function touchesChange(e, change, box, budget) {
    const w = FB.world, W = w.W, H = w.H, grid = w.grid, flags = change.flags, list = change.list;
    const xa = Math.max(0, e.x0 - 2), xb = Math.min(W - 1, e.x0 + e.cw + 2);
    const ya = Math.max(0, e.y0 - 2), yb = Math.min(H - 1, e.y0 + e.ch + 2);
    let near = false;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (box.maxX[i] >= xa && box.minX[i] <= xb && box.maxY[i] >= ya && box.minY[i] <= yb) { near = true; break; }
    }
    if (!near) return false;
    const area = (xb - xa + 1) * (yb - ya + 1);
    if (area > budget.cells) return true;
    budget.cells -= area;
    for (let y = ya; y <= yb; y++) {
      for (let k = y * W + xa, end = y * W + xb; k <= end; k++) {
        const v = grid[k];
        if (v && flags[v - 1]) return true;
      }
    }
    return false;
  }
  /* A change among some counties: finished tiles that do not touch them take
     the new epoch as they are; the others, and tiles already waiting for an
     earlier change, stay to be painted. A change spread over most of the
     world leaves every tile to be painted. */
  function settleTiles(change, before) {
    const out = { counties:change ? change.list.length : null, kept:0, stale:0 };
    const usable = !!change && change.list.length * 4 <= realm.owners.length;
    const box = usable ? countyBounds() : null, budget = { cells:3000000 };
    Object.keys(entries).forEach(function (key) {
      const e = entries[key];
      if (usable && e.re === before && e.ge === groundEpoch && e.ground && e.view &&
          !touchesChange(e, change, box, budget)) {
        e.re = realmEpoch;
        out.kept++;
      } else out.stale++;
    });
    return out;
  }

  /* The phone's simple base: one flat color per county at half resolution. */
  function buildLow(layers, look) {
    const w = FB.world, W = w.W, H = w.H, grid = w.grid;
    const LW = Math.ceil(W / 2), LH = Math.ceil(H / 2);
    if (!low) {
      low = document.createElement('canvas');
      lowCtx = low.getContext('2d');
    }
    if (!lowCtx) { fail('canvas'); return; }
    if (low.width !== LW) low.width = LW;
    if (low.height !== LH) low.height = LH;
    const tone = FB.map.mutedTone, colors = [];
    for (let i = 0; i < layers.tints.length; i++) {
      let col = layers.realms[i]
        ? FB.mix(layers.realms[i], layers.tints[i], 1 - layers.weights[i]) : layers.tints[i];
      if (layers.muted[i]) col = FB.mix(col, tone.color, tone.strength);
      colors.push(col);
    }
    const img = lowCtx.createImageData(LW, LH), d = img.data;
    const top = look.seaTop, bot = look.seaBottom;
    for (let ly = 0; ly < LH; ly++) {
      const y = Math.min(H - 1, ly * 2), t = y / H;
      const sr = top[0] + (bot[0] - top[0]) * t, sg = top[1] + (bot[1] - top[1]) * t;
      const sb = top[2] + (bot[2] - top[2]) * t;
      for (let lx = 0; lx < LW; lx++) {
        const v = grid[y * W + Math.min(W - 1, lx * 2)], o = (ly * LW + lx) * 4;
        if (v) { const c = colors[v - 1]; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; }
        else { d[o] = sr; d[o + 1] = sg; d[o + 2] = sb; }
        d[o + 3] = 255;
      }
    }
    lowCtx.putImageData(img, 0, 0);
    changes++;
  }

  /* ---------- painting ---------- */
  /* World cells of a tile; edge tiles are cut to the world. */
  function geometry(s, tx, ty) {
    const w = FB.world, span = TILE / s;
    const x0 = tx * span, y0 = ty * span;
    const cw = Math.min(span, w.W - x0), ch = Math.min(span, w.H - y0);
    return { x0:x0, y0:y0, cw:cw, ch:ch, w:cw * s, h:ch * s };
  }

  /* The drawn county of every pixel of a band of rows of a tile, through
     the edge shift that the ground painter, hit testing and the overlays
     share (js/map_paint.js): ids holds the grid value (0 for sea) of rows
     from..to and of one world cell more to the right and below, so a pixel
     can look one cell right and down for its border; cells holds the
     shifted grid cell of the band's own pixels (x + 65536 * y), which picks
     the grain and the sea tone. */
  let bandIds = null, bandCells = null;
  function bandOf(e, from, to) {
    const P = FB.mapPaint, w = FB.world, W = w.W, H = w.H, grid = w.grid, s = e.s;
    const IW = e.w + s, rows = to - from + s, own = to - from;
    if (!bandIds) {
      bandIds = new Int32Array((TILE + 8) * (TILE + 8));
      bandCells = new Int32Array(TILE * TILE);
    }
    const shift = P.shiftRows(Math.floor(e.x0) - 1, e.cw + 4), d = [0, 0];
    for (let j = 0; j < rows; j++) {
      const wy = e.y0 + (from + j + 0.5) / s;
      shift.load(Math.floor(wy));
      for (let x = 0; x < IW; x++) {
        const wx = e.x0 + (x + 0.5) / s;
        shift.at(wx, wy, d);
        const qx = wx + d[0], qy = wy + d[1];
        bandIds[j * IW + x] = P.drawnAt(grid, W, H, qx, qy);
        if (j < own && x < e.w) {
          bandCells[j * e.w + x] = clampInt(Math.floor(qx), 0, W - 1) + 65536 * clampInt(Math.floor(qy), 0, H - 1);
        }
      }
    }
  }

  /* One pixel of the ground layer, as the base image paints its cell
     without the realm color: terrain tint with grain, sea with its speckle,
     and the coast darkened where no county border runs. v is the drawn
     county, rv and dv the ones a world cell to the right and below. */
  function groundPixel(d, o, v, cell, rv, dv, grained) {
    const look = ground.look, H = FB.world.H, x = cell & 65535, y = cell >>> 16;
    let r, g, b;
    if (!v) {
      const t = y / H, top = look.seaTop, bot = look.seaBottom;
      r = top[0] + (bot[0] - top[0]) * t; g = top[1] + (bot[1] - top[1]) * t; b = top[2] + (bot[2] - top[2]) * t;
      if (grained) {
        const n = FB.noise2(x >> look.seaShift, y >> look.seaShift) * look.seaGrain - look.seaGrain / 2;
        r += n; g += n; b += n;
      }
    } else {
      const c = ground.tints[v - 1];
      r = c[0]; g = c[1]; b = c[2];
      if (grained) {
        const n = 1 - look.landGrain / 2 + FB.noise2(x, y) * look.landGrain;
        r *= n; g *= n; b *= n;
        const border = (rv && rv !== v) || (dv && dv !== v);
        if (!border && (!rv || !dv)) {
          const f = look.borders.coast, ink = look.ink;
          r = ink[0] + (r - ink[0]) * f; g = ink[1] + (g - ink[1]) * f; b = ink[2] + (b - ink[2]) * f;
        }
      }
    }
    d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
  }

  /* One pixel of the realm layer: the realm color, the birthplace picker's
     muting and the county border, each laid over the ground in turn,
     folded into one color and opacity so that the two layers together give
     the base image's color. */
  function realmPixel(d, o, v, cell, rv, dv, grained) {
    const look = realm.look;
    if (!v) { d[o] = 0; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = 0; return; }
    const p = v - 1;
    const n = grained ? 1 - look.landGrain / 2 + FB.noise2(cell & 65535, cell >>> 16) * look.landGrain : 1;
    let cr = 0, cg = 0, cb = 0, through = 1, a;
    const rc = realm.realms[p];
    if (rc && realm.weights[p] > 0) {
      a = realm.weights[p];
      cr = cr * (1 - a) + rc[0] * n * a; cg = cg * (1 - a) + rc[1] * n * a; cb = cb * (1 - a) + rc[2] * n * a;
      through *= 1 - a;
    }
    if (realm.muted[p]) {
      const tone = FB.map.mutedTone, mc = tone.color;
      a = tone.strength;
      cr = cr * (1 - a) + mc[0] * n * a; cg = cg * (1 - a) + mc[1] * n * a; cb = cb * (1 - a) + mc[2] * n * a;
      through *= 1 - a;
    }
    if (grained) {
      if ((rv && rv !== v) || (dv && dv !== v)) {
        const oth = (rv && rv !== v) ? rv : dv;
        const borders = look.borders, ink = look.ink;
        const f = realm.holders[p] === realm.holders[oth - 1] ? borders.demesne
          : realm.owners[p] === realm.owners[oth - 1] ? borders.realm : borders.sovereign;
        a = 1 - f;
        cr = cr * (1 - a) + ink[0] * a; cg = cg * (1 - a) + ink[1] * a; cb = cb * (1 - a) + ink[2] * a;
        through *= 1 - a;
      }
    }
    const A = 1 - through;
    if (A <= 0) { d[o] = 0; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = 0; return; }
    d[o] = cr / A; d[o + 1] = cg / A; d[o + 2] = cb / A; d[o + 3] = A * 255;
  }

  /* The painter's request for a tile (js/map_paint.js). */
  function paintRequest(e) {
    return { s:e.s, x0:e.x0, y0:e.y0, w:e.w, h:e.h, ratio:ground.ratio, flat:e.flat };
  }
  function newTileCanvas(e) {
    const canvas = document.createElement('canvas');
    canvas.width = e.w; canvas.height = e.h;
    tileBytes += bytesOf(canvas);
    return canvas;
  }
  /* Rows from..to (exclusive) of the ground painter's pixels of a tile into
     the shared RGBA buffer. A band starting on a multiple of LEAST_ROWS
     gives exactly those rows of the whole tile (js/map_paint.js). */
  function groundRows(e, from, to) {
    const img = paintImage();
    FB.mapPaint.paintGround(fullTables(), { s:e.s, x0:e.x0, y0:e.y0 + from / e.s, w:e.w, h:to - from,
      ratio:ground.ratio, flat:e.flat }, from ? img.data.subarray(from * TILE * 4) : img.data, TILE);
  }
  /* The finished buffer into the ground layer, with no stretching. */
  function finishGround(e) {
    const c = e.ground.getContext('2d');
    if (!c) { fail('canvas'); return; }
    c.putImageData(paintImage(), 0, 0, 0, 0, e.w, e.h);
  }
  /* Cut the realm layer away where the painted rivers run, so they keep
     their own color under a realm wash. */
  function cutRivers(e, c) {
    const buf = coverBuffer();
    if (!FB.mapPaint.riverCover(riverTables(), paintRequest(e), buf)) return;
    const img = c.getImageData(0, 0, e.w, e.h), d = img.data;
    for (let i = 0, n = e.w * e.h; i < n; i++) {
      if (buf[i]) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * (255 - buf[i]) / 255);
    }
    c.putImageData(img, 0, 0);
  }

  /* Rows from..to (exclusive) of a cell layer, one tile pixel each, into
     the scratch image: every pixel takes the county drawn there, so the
     realm layer's colors and borders follow the same shifted edges as the
     painted coast. */
  function cellRows(e, layer, from, to) {
    bandOf(e, from, to);
    const d = scratchImg.data, SW = TILE + 2, s = e.s, IW = e.w + s, grained = !e.flat;
    const pixel = layer === 'ground' ? groundPixel : realmPixel;
    for (let y = from; y < to; y++) {
      const j = y - from;
      for (let x = 0; x < e.w; x++) {
        const id = j * IW + x;
        pixel(d, (y * SW + x) * 4, bandIds[id], bandCells[j * e.w + x], bandIds[id + s], bandIds[id + s * IW], grained);
      }
    }
  }
  function cellLayerRows(e) { return e.h; }

  /* Paint one whole layer of a tile now (the synchronous path of flush and
     paintTile). */
  function paintLayer(e, layer) {
    if (layer === 'ground' && ground.painter) {
      groundRows(e, 0, e.h);
      finishGround(e);
      return;
    }
    cellRows(e, layer, 0, cellLayerRows(e));
    finishCells(e, layer);
  }
  function finishCells(e, layer) {
    // the realm layer is painted into a shared tile canvas, then laid over the ground into the view
    const c = layer === 'ground' ? e.ground.getContext('2d') : realmContext();
    if (!c) { fail('canvas'); return; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.putImageData(scratchImg, 0, 0, 0, 0, e.w, e.h);
    if (ground.painter) {
      if (layer === 'realm') cutRivers(e, c);
    } else if (rivers) {
      c.setTransform(e.s, 0, 0, e.s, -e.x0 * e.s, -e.y0 * e.s);
      c.lineWidth = RIVER_WIDTH;
      c.lineJoin = 'round';
      if (layer === 'ground') {
        c.strokeStyle = RIVER_STYLE;
        c.stroke(rivers);
      } else {
        c.globalCompositeOperation = 'destination-out';
        c.strokeStyle = RIVER_CUT;
        c.stroke(rivers);
        c.globalCompositeOperation = 'source-over';
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (layer === 'realm') compose(e);
  }
  /* The shared canvas the realm layer of one tile is painted in. It is read
     back for the river cut, so the browser may keep it in memory rather than
     on the GPU; the view canvases a frame copies are only ever drawn into. */
  function realmContext() {
    if (!realmTile) {
      realmTile = document.createElement('canvas');
      realmTile.width = TILE; realmTile.height = TILE;
      try { realmCtx = realmTile.getContext('2d', { willReadFrequently:true }); }
      catch (error) { realmCtx = null; }
      if (!realmCtx) realmCtx = realmTile.getContext('2d');
    }
    return realmCtx;
  }
  /* The view of a tile, the one image a frame copies: the opaque ground with
     the realm layer laid over it. */
  function compose(e) {
    const c = e.view.getContext('2d');
    if (!c) { fail('canvas'); return; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.imageSmoothingEnabled = false;
    c.drawImage(e.ground, 0, 0);
    c.drawImage(realmTile, 0, 0, e.w, e.h, 0, 0, e.w, e.h);
    layWash(e, c, true);
  }
  /* The season's weather over a view that holds none (js/map_overlays.js).
     fresh: the layers below it were laid just now. */
  function layWash(e, c, fresh) {
    const O = FB.mapOverlays, washes = !!O && O.washTouches(e.x0, e.y0, e.cw, e.ch);
    if (!washes) dropBare(e);
    else if (fresh || !e.bare) keepBare(e);
    e.washed = washes && O.washTile(c, e);
    // in this painting task, not in the first frame that shows the tile
    FB.map.settleCanvas(e.view);
    e.we = washEpoch;
    e.stamp = ++changes;
  }
  /* A copy of the view before the weather is laid over it, so that the next
     season's needs no realm layer. Only with bytes to spare beside a kept
     ground that grows for a pan, and never on a phone, whose cap the tiles
     need; makeRoom takes the copies back first. */
  function keepBare(e) {
    if (!e.bare) {
      if (T.isPhone() ||
          fixedBytes(true) + bytesOf(FB.map.canvas) + tileBytes + e.w * e.h * 4 > T.capBytes()) return;
      e.bare = newTileCanvas(e);
    }
    const c = e.bare.getContext('2d');
    if (!c) { dropBare(e); return; }
    c.drawImage(e.view, 0, 0);
  }
  function dropBare(e) {
    if (!e.bare) return 0;
    const held = bytesOf(e.bare);
    tileBytes -= held;
    e.bare.width = 0; e.bare.height = 0;
    e.bare = null;
    return held;
  }
  /* Give a tile that lacks nothing but the current weather its new wash,
     over the copy without any or over a view that had none. False when its
     realm layer has to be painted for it. */
  function rewash(e) {
    if (!ready(e) || (e.washed && !e.bare)) return false;
    const c = e.view.getContext('2d');
    if (!c) return false;
    if (e.washed) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.imageSmoothingEnabled = false;
      c.drawImage(e.bare, 0, 0);
    }
    layWash(e, c, false);
    T.stats.rewashes++;
    return true;
  }
  /* Another season's weather, or none: the finished tiles it changes get
     theirs in painting tasks (rewash), and show what they have until then. A
     tile without weather before and after stays as it is. */
  T.washChanged = function () {
    washEpoch++;
    if (!T.active()) return;
    Object.keys(entries).forEach(function (key) {
      const e = entries[key];
      if (e.we === washEpoch - 1 && !e.washed && !FB.mapOverlays.washTouches(e.x0, e.y0, e.cw, e.ch)) e.we = washEpoch;
    });
    rewashed = true;
    FB.map.request();
  };

  /* A new ground leaves the view to be laid again, so the realm layer is
     painted again over it. */
  function groundDone(e) {
    e.ge = groundEpoch;
    e.re = -1;
  }
  function ready(e) {
    return !!(e && e.ground && e.view && e.ge === groundEpoch && e.re === realmEpoch);
  }
  // ready to copy, and with the current weather as well
  function finished(e) { return ready(e) && e.we === washEpoch; }
  function needsOf(want) {
    const e = entries[want.key];
    return { ground:!e || e.ge !== groundEpoch, realm:!e || e.re !== realmEpoch || e.we !== washEpoch };
  }

  /* The tile record of a wanted tile, with both layer canvases allocated so
     the cap counts them before they are painted. Null when the cap cannot
     make room: a tile in view may drop any tile out of view, a ring tile
     only farther ones. T.draw lets a view through only when its tiles fit,
     so a tile in view finds no room only when something else has grown since:
     the next frame then takes a coarser level or stops the path. */
  function claim(want) {
    let e = entries[want.key];
    const geo = geometry(want.s, want.tx, want.ty);
    const extra = lacking(e, geo);
    // a ring tile that cannot fit drops nothing on the way to finding out
    if (extra && ((!want.visible && !ringFits(ringRoom(), extra, want.dist)) ||
        !makeRoom(extra, want.visible ? -1 : want.dist, want.key))) {
      T.stats.capBlocked++;
      want.blocked = true;
      if (want.visible) { shortInView = true; FB.map.request(); }
      return null;
    }
    if (!e) {
      e = { key:want.key, s:want.s, flat:want.flat, tx:want.tx, ty:want.ty,
        x0:geo.x0, y0:geo.y0, cw:geo.cw, ch:geo.ch, w:geo.w, h:geo.h,
        ground:null, view:null, bare:null, ge:-1, re:-1, we:-1, washed:false };
      entries[want.key] = e;
      entryCount++;
    }
    if (!e.ground) e.ground = newTileCanvas(e);
    if (!e.view) e.view = newTileCanvas(e);
    return e;
  }

  /* Paint whatever a wanted tile still lacks, whole and at once (flush and
     paintTile). False when nothing was painted, because it was finished or
     the cap could not make room for it. */
  function paintWanted(want) {
    const need = needsOf(want);
    if (!need.ground && !need.realm) return false;
    if (!ensureScratch()) return false;
    if (ground.painter && !fullTables()) return false;
    // the band job's scratch rows are overwritten here
    job = null;
    const e = claim(want);
    if (!e) return false;
    if (need.ground) {
      const t0 = now();
      paintLayer(e, 'ground');
      groundDone(e);
      T.stats.groundPaints++;
      T.stats.groundMs = now() - t0;
    }
    if (!finished(e) && !rewash(e)) {
      const t0 = now();
      paintLayer(e, 'realm');
      e.re = realmEpoch;
      T.stats.realmPaints++;
      T.stats.realmMs = now() - t0;
    }
    return true;
  }

  /* Drop finished and cap-blocked tiles from the wanted list, and find the
     nearest tile with main-thread work (a realm layer, or a ground layer
     when the worker is not painting) and the nearest whose ground the
     worker can take. Nothing is found while the lookup tables are on their
     way: the simple base stands in until then. */
  function scan() {
    const out = { main:null, worker:null };
    const viaWorker = workerOn(), waiting = waitingForTables();
    wanted = wanted.filter(function (want) {
      if (want.blocked) return false;
      const need = needsOf(want);
      if (!need.ground && !need.realm) return false;
      if (waiting) return true;
      // the realm layer is laid over a finished ground, so it waits for the ground
      if (!out.main && (need.ground ? !viaWorker : need.realm)) out.main = want;
      if (!out.worker && viaWorker && need.ground && !(inflight && inflight.key === want.key)) out.worker = want;
      return true;
    });
    return out;
  }
  /* Start the band job of a tile: its ground first when the main thread
     paints it, then its realm layer. */
  function startJob(want) {
    const need = needsOf(want);
    const e = claim(want);
    if (!e) return null;
    const layer = need.ground && !workerOn() ? 'ground' : 'realm';
    bandRows = LEAST_ROWS;
    // rewash: the tile can be shown as it is, only its weather is an earlier season's
    return { key:want.key, e:e, visible:want.visible, layer:layer, row:0, rewash:ready(e),
      epoch:layer === 'ground' ? groundEpoch : realmEpoch };
  }
  /* One band of the band job. True when the job is over: finished, or
     no longer current (evicted, repainted elsewhere, new owners or look). */
  function stepJob(j) {
    const e = j.e;
    if (entries[j.key] !== e) return true;
    if (j.layer === 'ground') {
      if (j.epoch !== groundEpoch || e.ge === groundEpoch) return nextLayer(j);
      if (ground.painter) {
        if (j.row < e.h) {
          const to = Math.min(e.h, j.row + bandRows), t0 = now();
          groundRows(e, j.row, to);
          const ms = now() - t0;
          if (ms > SLICE_MS * 2) bandRows = Math.max(LEAST_ROWS, bandRows / 2);
          else if (ms < SLICE_MS) bandRows = Math.min(BAND_ROWS, bandRows * 2);
          j.row = to;
          return false;
        }
        finishGround(e);
      } else {
        const rows = cellLayerRows(e);
        if (j.row < rows) {
          const to = Math.min(rows, j.row + CELL_ROWS);
          cellRows(e, 'ground', j.row, to);
          j.row = to;
          return false;
        }
        finishCells(e, 'ground');
      }
      groundDone(e);
      T.stats.groundPaints++;
      T.stats.bandPaints++;
      return nextLayer(j);
    }
    if (j.epoch !== realmEpoch || finished(e) || e.ge !== groundEpoch || rewash(e)) return true;
    const rows = cellLayerRows(e);
    if (j.row < rows) {
      const to = Math.min(rows, j.row + CELL_ROWS);
      cellRows(e, 'realm', j.row, to);
      j.row = to;
      return false;
    }
    finishCells(e, 'realm');
    e.re = realmEpoch;
    T.stats.realmPaints++;
    return true;
  }
  function nextLayer(j) {
    if (finished(j.e)) return true;
    j.layer = 'realm'; j.row = 0; j.epoch = realmEpoch;
    return false;
  }

  function tileKey(s, flat, tx, ty) { return s + (flat ? 'f' : 'g') + ':' + tx + ':' + ty; }

  /* The tiles of the last plan: the visible ones and the ring around them,
     with their keys and world cells. A pan inside the same tile bounds
     keeps them; another level, look, bounds or world lays them out again.
     They hold no canvas: whether a tile is finished, how far it is from the
     view and the painting order are worked out on every plan. */
  function layTiles(w, s, flat, tx0, ty0, tx1, ty1, maxTx, maxTy) {
    if (laid && laid.world === w && laid.W === w.W && laid.H === w.H && laid.s === s && laid.flat === flat &&
        laid.tx0 === tx0 && laid.ty0 === ty0 && laid.tx1 === tx1 && laid.ty1 === ty1) {
      T.stats.planReuses++;
      return laid;
    }
    const ring = [], tiles = [], seen = {};
    let bytes = 0;
    for (let ty = Math.max(0, ty0 - 1); ty <= Math.min(maxTy, ty1 + 1); ty++) {
      for (let tx = Math.max(0, tx0 - 1); tx <= Math.min(maxTx, tx1 + 1); tx++) {
        const inView = tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1;
        const t = { key:tileKey(s, flat, tx, ty), tx:tx, ty:ty, inView:inView, geo:geometry(s, tx, ty) };
        ring.push(t);
        if (inView) { seen[t.key] = true; tiles.push(t); bytes += t.geo.w * t.geo.h * 4 * 2; }
      }
    }
    T.stats.planLayouts++;
    laid = { world:w, W:w.W, H:w.H, s:s, flat:flat, tx0:tx0, ty0:ty0, tx1:tx1, ty1:ty1,
      ring:ring, tiles:tiles, visible:seen, bytes:bytes };
    return laid;
  }

  /* Work out the tiles of a view: the visible ones, and the wanted ones
     still to paint (visible first, then one ring around for panning),
     nearest first; at the zoom's own level unless a level is given. A ring
     tile the cap has no room for is not wanted: it would be asked for and
     refused again after every frame of a resting map. */
  function plan(sx, sy, z, flat, level) {
    const M = FB.map, w = FB.world, el = M.canvas;
    const s = level || T.levelFor(z), span = TILE / s;
    const vx1 = sx + el.width / z, vy1 = sy + el.height / z;
    const maxTx = Math.ceil(w.W / span) - 1, maxTy = Math.ceil(w.H / span) - 1;
    const tx0 = Math.max(0, Math.floor(sx / span)), ty0 = Math.max(0, Math.floor(sy / span));
    const tx1 = Math.min(maxTx, Math.floor(vx1 / span)), ty1 = Math.min(maxTy, Math.floor(vy1 / span));
    view = { s:s, flat:flat, cx:(sx + vx1) / 2, cy:(sy + vy1) / 2 };
    const layout = layTiles(w, s, flat, tx0, ty0, tx1, ty1, maxTx, maxTy);
    visible = layout.visible;
    wanted = []; rewashed = false; shortInView = false;
    let room = null;
    for (const t of layout.ring) {
      const e = entries[t.key];
      if (finished(e)) continue;
      const dist = distanceOf(s, flat, t.tx, t.ty), extra = t.inView ? 0 : lacking(e, t.geo);
      if (extra) {
        if (!room) room = ringRoom();
        if (!ringFits(room, extra, dist)) continue;
      }
      wanted.push({ key:t.key, s:s, flat:flat, tx:t.tx, ty:t.ty, visible:t.inView, dist:dist,
        d:(t.inView ? 0 : 1e8) + dist });
    }
    wanted.sort(function (a, b) { return a.d - b.d; });
    return { s:s, span:span, tiles:layout.tiles, bytes:layout.bytes };
  }

  function schedule() {
    // nothing for the main thread: an idle worker may still read the county bounds
    if (!wanted.length && !job && !boundsOwed()) { feedWorker(); return; }
    if (timer) {
      // a task put off while the view moves runs now for a tile in view
      if (!timerLate || !wanted.some(function (want) { return want.visible; })) return;
      clearTimeout(timer);
    }
    timerLate = false;
    timer = setTimeout(slice, 0);
  }
  /* One painting task: feed the worker, then band steps of the nearest
     main-thread work until SLICE_MS passed. Its length is recorded. */
  function slice() {
    timer = null; timerLate = false;
    if (!T.active() || (FB.game && FB.game.fastForwarding)) return;
    const t0 = now();
    trim();
    feedWorker();
    /* while the view moves, the main thread paints only tiles in view and
       in shorter tasks, so painting does not crowd the frames; the ring
       around the view waits until the view is still */
    const moving = T.moving(), budget = moving ? SLICE_MOVING_MS : SLICE_MS;
    let paintedVisible = false, busy = false, waiting = false;
    if (ensureScratch()) {
      for (;;) {
        if (job && moving && !job.visible) { waiting = true; break; }
        if (!job) {
          const want = scan().main;
          if (want && moving && !want.visible) { waiting = true; break; }
          if (want) job = startJob(want);
          if (!job) { if (want) continue; break; }
        }
        if (stepJob(job)) {
          if (job.visible && ready(job.e)) {
            if (job.rewash) unseenWash = true; else paintedVisible = true;
          }
          job = null;
        }
        if (failed) return; // the next frame settles it
        if (now() - t0 > budget) { busy = true; break; }
      }
    }
    /* with no tile left for the main thread, the rest of the slice reads
       county bounds the worker is not reading; never while the view moves */
    let reading = false;
    if (!busy && !waiting && !job && boundsOwed()) {
      if (moving) waiting = true;
      else { readBounds(t0 + budget, 'slices'); reading = boundsOwed(); }
    }
    feedWorker();
    const ms = now() - t0;
    T.stats.slices++;
    if (ms > T.stats.sliceMaxMs) T.stats.sliceMaxMs = ms;
    // a new season's weather asks for one frame, when every tile in view has it
    if (unseenWash && !wanted.some(function (want) { return want.visible && !want.blocked && !finished(entries[want.key]); })) {
      unseenWash = false;
      paintedVisible = true;
    }
    if (paintedVisible) FB.map.request();
    if (waiting && !busy) { timer = setTimeout(slice, SETTLE_MS); timerLate = true; return; }
    if (job || busy || reading || scan().main) schedule();
  }

  /* Paint every wanted tile of the current view now, within the cap. Tests
     and the performance diagnostic use it to start from finished tiles. */
  T.flush = function () {
    if (!T.active()) return 0;
    const M = FB.map;
    if (!ground || !realm) T.ownershipChanged();
    if (timer) { clearTimeout(timer); timer = null; }
    plan(M.viewX, M.viewY, M.zoom, T.flatFor(M.zoom));
    trim();
    let painted = 0;
    wanted.forEach(function (want) { if (!failed && paintWanted(want)) painted++; });
    wanted = [];
    return painted;
  };

  /* Forget one tile, as if it had been evicted (tests). */
  T.drop = function (key) {
    if (entries[key]) freeEntry(entries[key]);
  };
  /* Paint one tile now, both layers, replacing a finished one, and give
     the time each layer took in ms (tests and the performance diagnostic).
     Null when the tile is outside the world or the cap has no room. */
  T.paintTile = function (s, flat, tx, ty) {
    if (!T.active() || LEVELS.indexOf(s) < 0) return null;
    if (!ground || !realm) T.ownershipChanged();
    const span = TILE / s, w = FB.world;
    if (tx < 0 || ty < 0 || tx * span >= w.W || ty * span >= w.H) return null;
    const key = tileKey(s, !!flat, tx, ty);
    T.drop(key);
    if (!paintWanted({ key:key, s:s, flat:!!flat, tx:tx, ty:ty, visible:true, dist:0 })) return null;
    return { key:key, groundMs:T.stats.groundMs, realmMs:T.stats.realmMs, painter:!!ground.painter };
  };
  /* The ground painter's whole tables, built on the main thread if only the
     worker held them, and the request a tile's ground was painted with
     (tests). */
  T.groundTables = function () { return ground && ground.painter && T.active() ? fullTables() : null; };
  T.paintRequestOf = function (key) {
    const e = entries[key];
    return e && ground && ground.painter ? paintRequest(e) : null;
  };
  /* A finished tile's ground layer pixels (tests). */
  T.groundPixels = function (key) {
    const e = entries[key];
    if (!ready(e)) return null;
    return e.ground.getContext('2d').getImageData(0, 0, e.w, e.h).data;
  };
  T.visibleKeys = function () { return Object.keys(visible).sort(); };
  T.has = function (key) { return ready(entries[key]); };
  T.tileRect = function (key) {
    const e = entries[key];
    return e ? { x0:e.x0, y0:e.y0, cw:e.cw, ch:e.ch, w:e.w, h:e.h, s:e.s, flat:e.flat } : null;
  };

  /* ---------- frames ---------- */
  /* While the player zooms (FB.map.zoomedAt, set by the wheel, a pinch and
     the zoom buttons), frames keep the level they were drawing and stretch
     its finished tiles, and nothing is painted; once the zoom has been still
     for ZOOM_SETTLE_MS, the level of the zoom is painted and sharpens the
     map. A missing tile is stretched meanwhile from finished tiles of
     another level, over the simple base. */
  const ZOOM_SETTLE_MS = 200;
  /* While the view moves, tiles are copied without smoothing, which costs
     far less per pixel; a frame with smoothing follows once the view has
     been still for SETTLE_MS. */
  const SETTLE_MS = 150;
  let lastView = null, held = null, settleTimer = null, movedAt = -1e9;
  /* The view moved within the last SETTLE_MS. */
  T.moving = function () { return now() - movedAt < SETTLE_MS; };
  /* Other levels to stretch a missing tile from, nearest first, the sharper
     one first between two as near. */
  const FALLBACK = {};
  LEVELS.forEach(function (s) {
    FALLBACK[s] = LEVELS.filter(function (o) { return o !== s; }).sort(function (a, b) {
      const da = Math.abs(Math.log(a / s)), db = Math.abs(Math.log(b / s));
      return da - db || b - a;
    });
  });
  function settleLater(ms) {
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      settleTimer = null;
      if (T.active()) FB.map.request();
    }, ms);
  }
  T.zooming = function () {
    const M = FB.map;
    return !!(M && M.zoomedAt && now() - M.zoomedAt < ZOOM_SETTLE_MS);
  };
  /* The level and look a frame draws: the zoom's own, or while zooming the
     one drawn before. */
  function drawLevel(z, flat) {
    const want = { s:T.levelFor(z), flat:flat };
    if (!held || !T.zooming()) held = want;
    return held;
  }
  /* Stretch the finished tiles of other levels over one missing tile's
     cells. True when they cover it all. */
  function stretchInto(ctx, geo, s, flat, sx, sy, z) {
    const looks = [flat, !flat];
    for (let f = 0; f < 2; f++) {
      const list = FALLBACK[s];
      for (let l = 0; l < list.length; l++) {
        const s2 = list[l], span2 = TILE / s2;
        const tx0 = Math.floor(geo.x0 / span2), tx1 = Math.floor((geo.x0 + geo.cw - 1e-6) / span2);
        const ty0 = Math.floor(geo.y0 / span2), ty1 = Math.floor((geo.y0 + geo.ch - 1e-6) / span2);
        let all = true, any = false;
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const e = entries[tileKey(s2, looks[f], tx, ty)];
            if (!ready(e)) { all = false; continue; }
            const ix0 = Math.max(geo.x0, e.x0), ix1 = Math.min(geo.x0 + geo.cw, e.x0 + e.cw);
            const iy0 = Math.max(geo.y0, e.y0), iy1 = Math.min(geo.y0 + geo.ch, e.y0 + e.ch);
            if (ix1 <= ix0 || iy1 <= iy0) continue;
            const X0 = Math.round((ix0 - sx) * z), Y0 = Math.round((iy0 - sy) * z);
            const X1 = Math.round((ix1 - sx) * z), Y1 = Math.round((iy1 - sy) * z);
            if (X1 <= X0 || Y1 <= Y0) continue;
            ctx.drawImage(e.view, (ix0 - e.x0) * s2, (iy0 - e.y0) * s2, (ix1 - ix0) * s2, (iy1 - iy0) * s2,
              X0, Y0, X1 - X0, Y1 - Y0);
            any = true;
          }
        }
        if (any && all) return true;
        if (any) return false;
      }
    }
    return false;
  }
  /* The void beyond the world's edges; the tiles cover the world itself. */
  function fillVoid(ctx, sx, sy, z, box) {
    const w = FB.world, el = FB.map.canvas;
    const left = box ? box[0] : 0, above = box ? box[1] : 0;
    const right = box ? box[2] : el.width, below = box ? box[3] : el.height;
    const X0 = Math.round((0 - sx) * z), Y0 = Math.round((0 - sy) * z);
    const X1 = Math.round((w.W - sx) * z), Y1 = Math.round((w.H - sy) * z);
    if (X0 <= left && Y0 <= above && X1 >= right && Y1 >= below) return;
    ctx.fillStyle = FB.mapLook.current().seaVoid;
    if (Y0 > above) ctx.fillRect(left, above, right - left, Math.min(below, Y0) - above);
    if (Y1 < below) ctx.fillRect(left, Math.max(above, Y1), right - left, below - Math.max(above, Y1));
    const top = Math.max(above, Y0), bottom = Math.min(below, Y1);
    if (bottom > top) {
      if (X0 > left) ctx.fillRect(left, top, Math.min(right, X0) - left, bottom - top);
      if (X1 < right) ctx.fillRect(Math.max(left, X1), top, right - Math.max(left, X1), bottom - top);
    }
  }

  /* Draw the backdrop of one frame: the void beyond the world, then the
     finished tiles, copied; a missing tile shows the simple base, with any
     finished tiles of another level stretched over it. Nothing is painted
     here; missing tiles are queued for the next painting task, except
     while the player zooms. False, with nothing drawn, when the path has to
     stop here: the frame then draws Simple.
     With kept, the record of the moving ground (js/mapview.js), nothing is
     drawn either: T.changedBoxes and T.drawPart then say and draw what the
     picture it keeps still lacks. again: the same frame after all draws here. */
  let drawing = null;
  T.draw = function (ctx, sx, sy, z, flatA, kept, again) {
    const M = FB.map;
    if (!ground || !realm) T.ownershipChanged();
    if (!failed && !screenFits(M.canvas, heldBytes())) fail('memory');
    if (failed) return false;
    const use = drawLevel(z, flatA >= 1), flat = use.flat;
    const zooming = T.zooming();
    const layout = plan(sx, sy, z, flat, use.s);
    if (zooming) wanted = [];
    // the tiles in view, without the ring around them, have to fit together
    else if (fixedBytes(true) + layout.bytes > T.capBytes()) { fail('memory'); return false; }
    const same = !!lastView && lastView.sx === sx && lastView.sy === sy && lastView.z === z;
    const moved = same ? !!again && lastView.moved : true;
    lastView = { sx:sx, sy:sy, z:z, moved:moved };
    if (moved) movedAt = now();
    // only animation frames take the rough copy; a direct render draws in full
    const smooth = ctx.imageSmoothingEnabled, rough = smooth && moved && !!M.inFrame;
    const frame = { level:layout.s, flat:flat, visible:layout.tiles.length, drawn:0, missing:0, simple:0,
      stretched:0, held:use.s !== T.levelFor(z), rough:rough };
    drawing = { layout:layout, flat:flat, frame:frame };
    if (kept) {
      for (const t of layout.tiles) if (ready(entries[t.key])) frame.drawn++; else frame.missing++;
    } else {
      fillVoid(ctx, sx, sy, z);
      if (rough) ctx.imageSmoothingEnabled = false;
      drawTiles(ctx, sx, sy, z, null);
      ctx.imageSmoothingEnabled = smooth;
    }
    T.stats.frame = frame;
    if (zooming) settleLater(ZOOM_SETTLE_MS);
    else if (rough) settleLater(SETTLE_MS);
    schedule();
    return true;
  };
  /* The tiles of the last frame's level that meet a box of pixels of a picture
     whose left top corner lies at sx, sy. */
  function tilesMeeting(sx, sy, z, box) {
    const w = FB.world, s = drawing.layout.s, span = TILE / s, list = [];
    const tx0 = Math.max(0, Math.floor((sx + box[0] / z) / span)), ty0 = Math.max(0, Math.floor((sy + box[1] / z) / span));
    const tx1 = Math.min(Math.ceil(w.W / span) - 1, Math.floor((sx + box[2] / z) / span));
    const ty1 = Math.min(Math.ceil(w.H / span) - 1, Math.floor((sy + box[3] / z) / span));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) list.push({ key:tileKey(s, drawing.flat, tx, ty), geo:geometry(s, tx, ty) });
    }
    return list;
  }
  /* What changed in the tiles of a kept picture since its record was made:
     boxes of its pixels to draw again, or null when all of it has to be. have
     is the box the picture covers, seen the one on the screen: a tile outside
     it waits until it is seen. What stands in for a tile that is not finished
     may come from any other, so it is drawn again after every change; with
     waits, the picture goes on showing the tile as it was until it is finished.
     The record is brought up to date. */
  T.changedBoxes = function (kept, sx, sy, z, have, seen, waits) {
    const level = drawing.layout.s + (drawing.flat ? 'f' : 'g');
    const before = kept.level === level ? kept.tiles : null, now = {}, boxes = [];
    for (const t of tilesMeeting(sx, sy, z, have)) {
      const e = entries[t.key], stamp = ready(e) ? e.stamp : -changes, geo = t.geo, held = before ? before[t.key] : stamp;
      now[t.key] = stamp;
      // a tile that was not in the picture lies wholly in a part painted after this
      if (held === undefined || held === stamp) continue;
      if (waits && !ready(e)) { now[t.key] = held; continue; }
      const box = [Math.round((geo.x0 - sx) * z), Math.round((geo.y0 - sy) * z),
        Math.round((geo.x0 + geo.cw - sx) * z), Math.round((geo.y0 + geo.ch - sy) * z)];
      if (box[0] >= seen[2] || box[1] >= seen[3] || box[2] <= seen[0] || box[3] <= seen[1]) { now[t.key] = held; continue; }
      for (let a = 0; a < 2; a++) { box[a] = Math.max(box[a], have[a]); box[a + 2] = Math.min(box[a + 2], have[a + 2]); }
      if (box[2] > box[0] && box[3] > box[1]) boxes.push(box);
    }
    kept.level = level; kept.tiles = now;
    return before ? boxes : null;
  };
  /* Whether finished tiles cover this box of a kept picture. */
  T.covers = function (sx, sy, z, box) {
    return tilesMeeting(sx, sy, z, box).every(function (t) { return ready(entries[t.key]); });
  };
  /* Draw the tiles of the last frame's level inside one box; rough is the
     unsmoothed copy of a moving view. */
  T.drawPart = function (ctx, sx, sy, z, box, rough) {
    fillVoid(ctx, sx, sy, z, box);
    if (rough) ctx.imageSmoothingEnabled = false;
    drawTiles(ctx, sx, sy, z, box);
  };
  function drawTiles(ctx, sx, sy, z, box) {
    const M = FB.map, layout = drawing.layout, flat = drawing.flat, frame = drawing.frame;
    const simple = M.base && M.base.width ? (flat ? M.baseFlat : M.base) : null;
    for (const t of box ? tilesMeeting(sx, sy, z, box) : layout.tiles) {
      const geo = t.geo;
      const X0 = Math.round((geo.x0 - sx) * z), Y0 = Math.round((geo.y0 - sy) * z);
      const X1 = Math.round((geo.x0 + geo.cw - sx) * z), Y1 = Math.round((geo.y0 + geo.ch - sy) * z);
      if (X1 <= X0 || Y1 <= Y0) continue;
      if (box && (X0 >= box[2] || X1 <= box[0] || Y0 >= box[3] || Y1 <= box[1])) continue;
      const e = entries[t.key];
      if (ready(e)) {
        ctx.drawImage(e.view, 0, 0, e.w, e.h, X0, Y0, X1 - X0, Y1 - Y0);
        if (!box) frame.drawn++;
        continue;
      }
      if (!box) frame.missing++;
      if (simple) {
        ctx.drawImage(simple, geo.x0, geo.y0, geo.cw, geo.ch, X0, Y0, X1 - X0, Y1 - Y0);
        frame.simple++;
      } else if (low && low.width) {
        ctx.drawImage(low, geo.x0 / 2, geo.y0 / 2, geo.cw / 2, geo.ch / 2, X0, Y0, X1 - X0, Y1 - Y0);
        frame.simple++;
      } else {
        ctx.fillStyle = FB.mapLook.current().seaVoid;
        ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      }
      if (stretchInto(ctx, geo, layout.s, flat, sx, sy, z)) frame.stretched++;
    }
  }
})();
