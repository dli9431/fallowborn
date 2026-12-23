/* Fallowborn — canvas map: rendering, pan/zoom/pinch, hit-testing */
window.FB = window.FB || {};

(function () {
  'use strict';

  const DEFAULT_FOCUS_COLOR = '#e8dec4';
  /* A muted county recedes toward a dark neutral, distinct from the pale
     wasteland wash, so the counties that remain in color read as the choice. */
  const MUTED_COUNTY = [56, 50, 44], MUTED_STRENGTH = 0.68;
  const FOCUS_SHADE = [18, 28, 38];
  /* the same shade as a fill (alpha 56 of 255), and the zoom from which
     county fills follow the drawn edges of the edge shift */
  const FOCUS_SHADE_CSS = 'rgba(18,28,38,0.2196)';
  /* the realms at war with the selected one: their outline, and the tint of
     their land as a pixel (alpha 84 of 255) and as a fill, strong enough to
     tell from a realm whose own color is orange or brown */
  const ENEMY_COLOR = '#e8261c', ENEMY_TINT = [178, 16, 26, 84], ENEMY_TINT_CSS = 'rgba(178,16,26,0.3294)';
  const ENEMY_UNDER = 'rgba(38,4,6,0.85)';
  const SHIFT_FILL_Z = 6;
  /* the zoom from which markers on the grid move with the edge shift */
  const SHIFT_MARK_Z = 1.5;

  /* ---------- map look (data/map_look.js) ----------
     The palette of the base image, the name labels, the county seat line and
     the home flag. FB.mapLook.catalogFaults checks a whole table (the mod
     loader runs it on the merged result), FB.mapLook.merge applies a mod's
     sparse patch without touching either input, and FB.mapLook.current
     returns the table compiled once into numbers and ready-made style
     strings so no frame parses a color. */
  /* the top-level keys that are not sections of LOOK_SECTIONS */
  const LOOK_PLAIN_KEYS = { schema:1, terrain:1, ink:1 };
  function lookObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function lookHex(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  }
  function lookRange(a, b) {
    return function (value) { return typeof value === 'number' && isFinite(value) && value >= a && value <= b; };
  }
  const LOOK_SECTIONS = {
    wasteland: { color:lookHex, mix:lookRange(0, 1) },
    land: { grain:lookRange(0, 0.3) },
    realm: { strength:lookRange(0.4, 0.9), wash:lookRange(0, 0.3) },
    sea: { top:lookHex, bottom:lookHex, void:lookHex, grain:lookRange(0, 12),
      cell:function (value) { return value === 1 || value === 2 || value === 4 || value === 8 || value === 16; } },
    borders: { demesne:lookRange(0.2, 1), realm:lookRange(0.2, 1), sovereign:lookRange(0.2, 1), coast:lookRange(0.2, 1) },
    label: { ink:lookHex, halo:lookHex, haloAlpha:lookRange(0.3, 1), wasteInk:lookHex },
    seat: { line:lookHex, alpha:lookRange(0.3, 1) },
    home: { cloth:lookHex, pole:lookHex, edge:lookHex }
  };
  function lookLuminance(hex) {
    const c = FB.hexToRgb(hex).map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function lookContrast(a, b) {
    const x = lookLuminance(a), y = lookLuminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function lookDistance(a, b) {
    const p = FB.hexToRgb(a), q = FB.hexToRgb(b);
    return Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]) + (p[2] - q[2]) * (p[2] - q[2]));
  }
  function lookRgba(hex, alpha) {
    const c = FB.hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (Math.round(alpha * 1000) / 1000) + ')';
  }
  const mapLook = FB.mapLook = {};

  mapLook.catalogFaults = function (look) {
    const out = [];
    if (!lookObject(look)) return ['mapLook: must be an object.'];
    Object.keys(look).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(LOOK_PLAIN_KEYS, key) &&
          !Object.prototype.hasOwnProperty.call(LOOK_SECTIONS, key)) out.push('mapLook.' + key + ': is not recognized.');
    });
    if (look.schema !== 1) out.push('mapLook.schema: must be 1.');
    const terrain = look.terrain;
    if (!lookObject(terrain)) out.push('mapLook.terrain: must be an object.');
    else {
      const names = Object.keys(terrain);
      if (names.length > 32) out.push('mapLook.terrain: holds at most 32 terrains.');
      names.forEach(function (name) {
        if (!/^[a-z][a-z0-9_]{0,31}$/.test(name)) out.push('mapLook.terrain.' + name + ': needs a snake_case terrain id.');
        else if (!lookHex(terrain[name])) out.push('mapLook.terrain.' + name + ': must be a #rrggbb color.');
      });
      // a terrain without its own tint draws as farmland, so that one is required
      if (typeof terrain.farmland !== 'string') out.push('mapLook.terrain: needs a farmland color.');
    }
    if (!lookHex(look.ink)) out.push('mapLook.ink: must be a #rrggbb color.');
    Object.keys(LOOK_SECTIONS).forEach(function (section) {
      const spec = LOOK_SECTIONS[section], row = look[section];
      if (!lookObject(row)) { out.push('mapLook.' + section + ': must be an object.'); return; }
      Object.keys(row).forEach(function (key) {
        if (!Object.prototype.hasOwnProperty.call(spec, key)) out.push('mapLook.' + section + '.' + key + ': is not recognized.');
      });
      Object.keys(spec).forEach(function (key) {
        if (!Object.prototype.hasOwnProperty.call(row, key)) out.push('mapLook.' + section + '.' + key + ': is required.');
        else if (!spec[key](row[key])) out.push('mapLook.' + section + '.' + key + ': is out of range or not a valid value.');
      });
    });
    if (out.length) return out;
    /* relations that keep the map readable */
    const b = look.borders;
    if (!(b.sovereign <= b.realm && b.realm <= b.demesne)) {
      out.push('mapLook.borders: sovereign borders must be at least as strong as realm borders, and those as demesne borders.');
    }
    if (lookContrast(look.label.ink, look.label.halo) < 4.5) {
      out.push('mapLook.label: ink and halo need a contrast ratio of at least 4.5.');
    }
    if (lookContrast(look.label.wasteInk, look.label.halo) < 3) {
      out.push('mapLook.label: wasteInk and halo need a contrast ratio of at least 3.');
    }
    if (lookContrast(look.home.cloth, look.home.pole) < 3) {
      out.push('mapLook.home: cloth and pole need a contrast ratio of at least 3.');
    }
    Object.keys(look.terrain).forEach(function (name) {
      [look.sea.top, look.sea.bottom].forEach(function (water) {
        if (lookDistance(water, look.terrain[name]) < 40) out.push('mapLook.terrain.' + name + ': is too close to the sea colors to read as land.');
      });
    });
    return out;
  };

  mapLook.merge = function (base, patch) {
    const out = JSON.parse(JSON.stringify(base));
    if (!lookObject(patch)) return out;
    Object.keys(patch).forEach(function (key) {
      if (lookObject(patch[key]) && lookObject(out[key])) {
        Object.keys(patch[key]).forEach(function (inner) { out[key][inner] = patch[key][inner]; });
      } else out[key] = JSON.parse(JSON.stringify(patch[key]));
    });
    return out;
  };

  /* The player's choice of light names with a dark outline (Settings, Map
     name colors). */
  function labelsLight() {
    const prefs = FB.game && FB.game.uiPrefs;
    return !!prefs && prefs.mapLabelsLight === true;
  }
  /* light swaps the ink and the halo of the names. Light letters live by
     their outline on pale ground, so it is wider and nearly solid. */
  function compileLook(look, light) {
    const terrain = {};
    Object.keys(look.terrain).forEach(function (name) { terrain[name] = FB.hexToRgb(look.terrain[name]); });
    const own = look.label, label = !light ? own
      : { ink:own.halo, halo:own.ink, haloAlpha:Math.max(0.9, own.haloAlpha), wasteInk:own.halo };
    return {
      source:look, light:light, terrain:terrain,
      wasteland:FB.hexToRgb(look.wasteland.color), wastelandMix:look.wasteland.mix,
      landGrain:look.land.grain, realmStrength:look.realm.strength, realmWash:look.realm.wash,
      seaTop:FB.hexToRgb(look.sea.top), seaBottom:FB.hexToRgb(look.sea.bottom), seaVoid:look.sea.void,
      seaGrain:look.sea.grain, seaShift:Math.round(Math.log(look.sea.cell) / Math.LN2),
      ink:FB.hexToRgb(look.ink), borders:look.borders,
      labelInk:label.ink, labelInkDim:lookRgba(label.ink, 0.48),
      haloWidth:light ? 3 : 2, // CSS pixels of the stroke, half of it outside the letters
      labelHalo:lookRgba(label.halo, label.haloAlpha), labelHaloDim:lookRgba(label.halo, label.haloAlpha * 0.5),
      realmInk:lookRgba(label.ink, 0.72), realmInkDim:lookRgba(label.ink, 0.34),
      realmHalo:lookRgba(label.halo, label.haloAlpha * 0.55),
      wasteInk:lookRgba(label.wasteInk, 0.78), wasteInkDim:lookRgba(label.wasteInk, 0.4),
      seatLine:lookRgba(look.seat.line, look.seat.alpha), seatLineDim:lookRgba(look.seat.line, look.seat.alpha * 0.5),
      homeCloth:look.home.cloth, homePole:look.home.pole, homeEdge:look.home.edge
    };
  }
  let compiledLook = null;
  /* The compiled palette of the current FBDATA.mapLook. A new table object
     (a mod applied or removed) or name color compiles again; buildBase asks for a fresh
     compile so an in-place edit is also seen at the next rebuild. */
  mapLook.current = function (fresh) {
    const look = FBDATA.mapLook, light = labelsLight();
    if (!lookObject(look)) throw new Error('FBDATA.mapLook is missing: data/map_look.js did not run.');
    if (!compiledLook || fresh || compiledLook.source !== look || compiledLook.light !== light) {
      compiledLook = compileLook(look, light);
    }
    return compiledLook;
  };

  const M = {
    canvas: null, ctx: null,
    base: null, baseCtx: null,
    baseFlat: null, baseFlatCtx: null,
    hilite: null, hiliteCtx: null,
    viewX: 0, viewY: 0, zoom: 1, minZoom: 0.5, maxZoom: 80,
    ownerOf: null, colorOf: null, colorOpacityOf: null,
    selected: null, playerProv: null, capitals: [], capitalSet: {},
    homeMarked: false, // Center on home was used: the home border shows until the next choice on the map
    focusMembers: null, focusGroupActive: false,
    enemyMembers: null, enemyOutline: null, enemyOutlineSmooth: null,
    groupOutline: null, selectedOutline: null,
    groupOutlineSmooth: null, selectedOutlineSmooth: null,
    highlightColor: null,
    dejureBorderMode: null, dejureBorderCache: {},
    countyBorderCache: null, countyBorderCanvas: null,
    onTap: null, dirty: true,
    marketGood: null,
    eventsOverlay: false, visibleEvents: [],
    warTargets: null, warSelected: null, warTargetMap: null,
    visibleSites: [], _sitePool: [], _labelRects: [], _rectCount: 0,
    pointers: {}, pinchD: 0, downX: 0, downY: 0, moved: false, dpr: 1,
    wheelActive: false, wheelTimer: null, zoomedAt: 0, viewMoved: true, markShift: false,
    frameCount: 0 // frames drawn: work for one of them can be told from the next
  };
  FB.map = M;
  let glide = null; // the zoom under way: { zoom, px, py, at }, see glideTo
  M.isInteracting = function () {
    return M.wheelActive || !!glide || Object.keys(M.pointers).length > 0;
  };

  function flushUiAfterMapInteraction() {
    if (M.isInteracting()) return;
    if (FB.ui && FB.ui.flushMapInteractionRefresh) {
      FB.ui.flushMapInteractionRefresh();
    }
  }

  /* Settlement marker detail thresholds (screen zoom) and tap hit radii in
     screen pixels (scaled by dpr at use). Below SITE_Z_MID the map draws no
     settlement layer at all — the layer is reserved for close inspection so
     ordinary pan/zoom never pays for it; between the two, county heads and
     authored cities show as bare shape-coded markers, and at SITE_Z_DETAIL
     every currently visible settlement appears as its procedural emblem
     (js/siteart.js) with its name label — labels live only in the emblem
     band, so intermediate zoom stays uncluttered. The named hit radii are a
     floor: a drawn emblem widens its own target to its half-size. */
  const SITE_Z_MID = 6;
  const SITE_Z_DETAIL = 12;
  const SITE_HIT_MOUSE = 7;
  const SITE_HIT_TOUCH = 15;

  /* The player's text size (Settings, Text size) for the names on the map,
     1 for the normal one. */
  M.labelScale = function () { return FB.game && FB.game.textScale ? FB.game.textScale() : 1; };
  function settlementLabelCssPx(rank) {
    return (rank === 2 ? 12.5 : 11.5) * M.labelScale();
  }
  M.settlementLabelCssPx = settlementLabelCssPx;
  /* The letter size of county names at a zoom and of de jure titles, in
     canvas pixels. */
  M.countyLabelPx = function (z) { return Math.round((10 * M.dpr + Math.min(4, z)) * M.labelScale()); };
  M.titleLabelPx = function () { return Math.round(13 * M.dpr * M.labelScale()); };
  M.SITE_Z_MID = SITE_Z_MID;

  M.init = function (canvas) {
    if (M.canvas) {
      M.useWorld();
      return;
    }
    M.canvas = canvas;
    M.ctx = canvas.getContext('2d');
    M.base = document.createElement('canvas');
    M.baseCtx = M.base.getContext('2d');
    M.baseFlat = document.createElement('canvas');
    M.baseFlatCtx = M.baseFlat.getContext('2d');
    M.hilite = document.createElement('canvas');
    M.hiliteCtx = M.hilite.getContext('2d');
    // a canvas the browser dropped comes back blank: paint the whole world next time
    for (const image of [M.base, M.baseFlat]) {
      image.addEventListener('contextlost', forgetPainted);
      image.addEventListener('contextrestored', forgetPainted);
    }
    // browsers that do not report it drop canvases while the page is hidden
    if (!('oncontextlost' in canvas)) document.addEventListener('visibilitychange', forgetPainted);
    // the weather wash and the icon sheets are painted again in the same cases
    if (FB.mapOverlays) {
      M.hilite.addEventListener('contextrestored', FB.mapOverlays.reset);
      if (!('oncontextlost' in canvas)) document.addEventListener('visibilitychange', FB.mapOverlays.reset);
    }
    // the shade of a selection is kept between refreshes in the same way
    M.hilite.addEventListener('contextlost', forgetShade);
    M.hilite.addEventListener('contextrestored', forgetShade);
    // a lost graphics process blanks every canvas, the tiles included
    if (FB.mapTiles) M.hilite.addEventListener('contextrestored', FB.mapTiles.lost);
    if (!('oncontextlost' in canvas)) document.addEventListener('visibilitychange', forgetShade);
    // and so are the kept ground and borders
    M.hilite.addEventListener('contextlost', forgetGround);
    M.hilite.addEventListener('contextrestored', forgetGround);
    if (!('oncontextlost' in canvas)) document.addEventListener('visibilitychange', forgetGround);

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', function () { M.resize(); M.request(); });
    if (FB.mapTiles) FB.mapTiles.startDetail();
    M.useWorld();
  };

  /* Rebind the off-screen paint surfaces after a bookmark switch. The visible
     canvas and its input listeners survive, so moving between start dates or
     loading another date in one session cannot stack pointer handlers. */
  M.useWorld = function () {
    if (!M.canvas || !FB.world) return;
    forgetPainted();
    dropGround();
    M.base.width = FB.world.W; M.base.height = FB.world.H;
    /* flat close-zoom backdrop, same 1:1 raster geometry as the base */
    M.baseFlat.width = FB.world.W; M.baseFlat.height = FB.world.H;
    M.hilite.width = FB.world.W; M.hilite.height = FB.world.H;
    forgetShade();
    // the tile path (js/map_tiles.js) starts over; while it is on it drops the base and flat images
    if (FB.mapTiles) FB.mapTiles.reset();
    M.selected = null;
    M.playerProv = null;
    M.homeMarked = false;
    M.capitals = [];
    M.ownerOf = null;
    M.colorOf = null;
    M.colorOpacityOf = null;
    M.holderOf = null;
    M.focusMembers = null;
    M.focusGroupActive = false;
    forgetEnemies();
    M.groupOutline = null;
    M.selectedOutline = null;
    M.groupOutlineSmooth = null;
    M.selectedOutlineSmooth = null;
    M.drawnSelection = null;
    M.highlightColor = null;
    M.dejureBorderMode = null;
    M.dejureBorderCache = {};
    M.countyBorderCache = null;
    M.countyBorderCanvas = null;
    M.warTargets = null;
    M.warSelected = null;
    M.warTargetMap = null;
    M.visibleSites.length = 0; // no stale settlement hit targets from the old world
    M._sitePool.length = 0;
    M._rectCount = 0;
    if (FB.mapLabels) FB.mapLabels.invalidate();
    M.dirty = true;
    M.resize();
    M.fitView();
    M.request();
  };

  M.resize = function () {
    const el = M.canvas;
    if (!el) return;
    stopGlide();
    M.dpr = window.devicePixelRatio || 1;
    const w = el.clientWidth, h = el.clientHeight;
    if (w && h) { el.width = Math.round(w * M.dpr); el.height = Math.round(h * M.dpr); }
    /* The title shell deliberately paints before any bookmark is activated.
       A viewport change there still sizes the visible canvas, but there is no
       world raster from which to derive a minimum zoom yet. */
    if (!FB.world) return;
    M.minZoom = Math.min(el.width / FB.world.W, el.height / FB.world.H) * 0.85;
    if (FB.mapTiles) FB.mapTiles.resized();
  };

  M.fitView = function () {
    const el = M.canvas;
    stopGlide();
    M.zoom = Math.min(el.width / FB.world.W, el.height / FB.world.H);
    M.viewX = (FB.world.W - el.width / M.zoom) / 2;
    M.viewY = (FB.world.H - el.height / M.zoom) / 2;
  };

  M.centerOn = function (provId, zoomTo, forceZoom) {
    const pr = FB.world.byId[provId];
    if (!pr) return;
    stopGlide();
    if (zoomTo) {
      M.zoom = forceZoom ? zoomTo : Math.max(M.zoom, zoomTo);
      M.zoom = Math.max(M.minZoom, Math.min(M.maxZoom, M.zoom));
    }
    M.viewX = pr.cx - M.canvas.width / M.zoom / 2;
    M.viewY = pr.cy - M.canvas.height / M.zoom / 2;
    clampView();
    M.request();
  };

  M.centerOnXY = function (x, y, zoomTo, forceZoom) {
    if (typeof x !== 'number' || typeof y !== 'number') return;
    stopGlide();
    if (zoomTo) {
      M.zoom = forceZoom ? zoomTo : Math.max(M.zoom, zoomTo);
      M.zoom = Math.max(M.minZoom, Math.min(M.maxZoom, M.zoom));
    }
    M.viewX = x - M.canvas.width / M.zoom / 2;
    M.viewY = y - M.canvas.height / M.zoom / 2;
    clampView();
    M.request();
  };

  M.centerHome = function () {
    const s = FB.state;
    if (!s) return;
    if (FB.game && FB.game.observe) {
      M.fitView();
      M.request();
      return;
    }
    const player = s.player;
    const pid = player.provinceId;
    M.homeMarked = true;
    if (!FB.station.holdsCounty(player, s)) {
      const slot = typeof player.homeSettlement === 'number'
        ? player.homeSettlement : 0;
      const county = FB.world.sitesByProv && FB.world.sitesByProv[pid];
      const site = county && county.list && county.list[slot];
      if (site) {
        M.centerOnXY(site.x, site.y, SITE_Z_DETAIL);
        return;
      }
    }
    M.centerOn(pid, FB.station.isDucal(player, s) ? 2.2 : SITE_Z_DETAIL);
  };

  /* ---------- base image ---------- */
  /* mutedOf(pid), optional: true dims that county in the baked base. The
     birthplace picker uses it for counties a beginning does not offer; any
     other caller omits it, which clears the muting. */
  M.setOwnerFns = function (ownerOf, colorOf, capitals, holderOf, colorOpacityOf, mutedOf) {
    dropCountyBorders();
    M.ownerOf = ownerOf; M.colorOf = colorOf; M.capitals = capitals || [];
    M.mutedOf = typeof mutedOf === 'function' ? mutedOf : null;
    /* lookup for the per-label capital star; rebuilt with the capitals list */
    M.capitalSet = {};
    for (const cap of M.capitals) M.capitalSet[cap] = 1;
    M.holderOf = holderOf || null;
    M.colorOpacityOf = colorOpacityOf || null;
    // new owners or capitals: realm name positions are searched again
    if (FB.mapLabels) FB.mapLabels.invalidate();
  };

  /* Owner/holder keys per province, shared by the baked base borders and the
     close-zoom vector border pass so both graduate border strength the same
     way. */
  function ownerHolderKeys() {
    const owners = [], holders = [];
    for (let i = 0; i < FB.world.provs.length; i++) {
      const pr = FB.world.provs[i];
      if (pr.wasteland) {
        owners.push('~waste');
        holders.push('~waste');
      } else {
        const own = M.ownerOf ? M.ownerOf(pr.id) : pr.realm0;
        owners.push(own || '~none');
        holders.push(M.holderOf ? (M.holderOf(pr.id) || own || '~none') : (own || '~none'));
      }
    }
    return [owners, holders];
  }
  M.ownerHolderKeys = ownerHolderKeys;
  M.mutedTone = { color:MUTED_COUNTY, strength:MUTED_STRENGTH };

  /* The paint of every county, split into its ground tint (terrain, with the
     wasteland mix) and the realm color laid over it at a weight (realm
     strength times the realm's opacity; 0 for wasteland). buildBase mixes the
     two into one color; the tile path (js/map_tiles.js) keeps them apart. */
  M.countyLayers = function (owners, look) {
    const w = FB.world, lookTerrain = look.terrain;
    const tints = [], realms = [], weights = [], muted = [];
    for (let i = 0; i < w.provs.length; i++) {
      const pr = w.provs[i];
      const tint = lookTerrain[pr.terrain] || lookTerrain.farmland;
      if (pr.wasteland) {
        tints.push(FB.mix(tint, look.wasteland, look.wastelandMix));
        realms.push(null);
        weights.push(0);
      } else {
        const own = owners[i] !== '~none' ? owners[i] : null;
        const rc = M.colorOf && own ? M.colorOf(own) : '#888888';
        const opacity = M.colorOpacityOf && own
          ? FB.clamp(M.colorOpacityOf(own), 0, 1) : 1;
        let realm = FB.hexToRgb(rc);
        /* every realm but the player's own is washed toward grey; the color
           the player chose in settings is used exactly as chosen */
        if (own !== 'player' && look.realmWash > 0) {
          const grey = realm[0] * 0.3 + realm[1] * 0.55 + realm[2] * 0.15;
          realm = FB.mix(realm, [grey, grey, grey], look.realmWash);
        }
        tints.push(tint);
        realms.push(realm);
        weights.push(look.realmStrength * opacity);
      }
      muted.push(!!(M.mutedOf && M.mutedOf(pr.id)));
    }
    // the Weather and Resources views put their own colors in place of the realms'
    if (FB.mapOverlays) FB.mapOverlays.colorCounties(realms, weights);
    return { tints:tints, realms:realms, weights:weights, muted:muted };
  };

  /* What the base and flat images show: the world, palette, rivers and
     canvases they were painted from, and every county's final color, owner
     and holder. Null when their pixels are unknown, so the next rebuild
     paints the whole world. */
  let painted = null, basePaints = 0; // how often those pixels were painted, whole or in part
  function forgetPainted() { painted = null; }
  M.forgetPainted = forgetPainted;

  /* The final color of every county and the keys its borders compare. */
  function paintInputs() {
    const w = FB.world, keys = ownerHolderKeys(), colors = [];
    /* palette from data/map_look.js, compiled once per rebuild */
    const look = mapLook.current(true);
    const layers = M.countyLayers(keys[0], look);
    for (let i = 0; i < w.provs.length; i++) {
      let col = layers.realms[i]
        ? FB.mix(layers.realms[i], layers.tints[i], 1 - layers.weights[i]) : layers.tints[i];
      if (layers.muted[i]) col = FB.mix(col, MUTED_COUNTY, MUTED_STRENGTH);
      colors.push(col);
    }
    return { world:w, grid:w.grid, base:M.base, flat:M.baseFlat,
      look:look, stamp:JSON.stringify(look.source),
      rivers:(FB.activeGeography && FB.activeGeography.rivers) || null, riverBoxes:null,
      owners:keys[0], holders:keys[1], colors:colors };
  }

  /* The counties that look different from what the images show, or null when
     the images cannot be patched and the whole world has to be painted. */
  function changedSincePaint(p) {
    const was = painted;
    if (!was || was.world !== p.world || was.grid !== p.grid || was.base !== p.base || was.flat !== p.flat ||
        was.stamp !== p.stamp || was.rivers !== p.rivers || was.colors.length !== p.colors.length) return null;
    if (p.base.width !== p.world.W || p.base.height !== p.world.H ||
        p.flat.width !== p.world.W || p.flat.height !== p.world.H) return null;
    if ((M.baseCtx.isContextLost && M.baseCtx.isContextLost()) ||
        (M.baseFlatCtx.isContextLost && M.baseFlatCtx.isContextLost())) return null;
    const list = [];
    for (let i = 0; i < p.colors.length; i++) {
      const a = was.colors[i], b = p.colors[i];
      if (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2] ||
          was.owners[i] !== p.owners[i] || was.holders[i] !== p.holders[i]) list.push(i);
    }
    return list;
  }

  /* The rectangles [x, y, width, height] to paint for these counties: each
     county's box and one cell to the left and above, whose borders look at
     it. Boxes are joined where one box costs no more than the two. Null when
     together they would cover more than half of the world. */
  function changedRects(w, list) {
    ensureProvinceBounds(w);
    const rects = [];
    for (let n = 0; n < list.length; n++) {
      const b = w.provs[list[n]]._bounds;
      if (b.maxX < b.minX) continue;
      let x0 = Math.max(0, b.minX - 1), y0 = Math.max(0, b.minY - 1), x1 = b.maxX + 1, y1 = b.maxY + 1;
      for (let i = 0; i < rects.length; i++) {
        const q = rects[i];
        const ux0 = Math.min(x0, q[0]), uy0 = Math.min(y0, q[1]);
        const ux1 = Math.max(x1, q[0] + q[2]), uy1 = Math.max(y1, q[1] + q[3]);
        if ((ux1 - ux0) * (uy1 - uy0) > (x1 - x0) * (y1 - y0) + q[2] * q[3]) continue;
        x0 = ux0; y0 = uy0; x1 = ux1; y1 = uy1;
        rects.splice(i, 1);
        i = -1; // the larger box may take in an earlier one
      }
      rects.push([x0, y0, x1 - x0, y1 - y0]);
    }
    let cells = 0;
    for (let i = 0; i < rects.length; i++) cells += rects[i][2] * rects[i][3];
    return cells > w.W * w.H / 2 ? null : rects;
  }

  function strokeRivers(target, p) {
    target.strokeStyle = 'rgba(60,110,160,0.75)';
    target.lineWidth = 1.2;
    target.lineJoin = 'round';
    // the box of every stretch between two points, with room for the line's width
    const boxes = [];
    for (const rv of (p.rivers || [])) {
      let px = 0, py = 0;
      target.beginPath();
      for (let i = 0; i < rv.length; i += 2) {
        const x = FB.lonToX(rv[i]), y = FB.latToY(rv[i + 1]);
        if (i === 0) target.moveTo(x, y);
        else {
          target.lineTo(x, y);
          boxes.push([Math.min(px, x) - 2, Math.min(py, y) - 2, Math.max(px, x) + 2, Math.max(py, y) + 2]);
        }
        px = x; py = y;
      }
      target.stroke();
    }
    p.riverBoxes = boxes;
  }
  function meetsRiver(rect, boxes) {
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b[0] < rect[0] + rect[2] && b[2] > rect[0] && b[1] < rect[1] + rect[3] && b[3] > rect[1]) return true;
    }
    return false;
  }

  /* Paint only these rectangles of the two images. Where one meets a river,
     its cells go to a temporary world-sized canvas, the rivers are stroked
     whole there and the rectangle is copied back: a stroke clipped to the
     rectangle comes out slightly different in some browsers. The temporary
     canvas is freed at once. False when it cannot be made. bands, when the
     cells were computed before: for each rectangle its bands from the top,
     as [y, cells]. */
  function paintRects(p, rects, bands) {
    const dry = [], wet = [];
    function bandsOf(q) {
      return bands ? bands[rects.indexOf(q)] : [[q[1], paintCells(p, q[0], q[1], q[2], q[3], null)]];
    }
    function put(target, key, q, list) {
      for (let i = 0; i < list.length; i++) target.putImageData(list[i][1][key], q[0], list[i][0]);
    }
    for (let i = 0; i < rects.length; i++) (meetsRiver(rects[i], p.riverBoxes) ? wet : dry).push(rects[i]);
    let scratch = null, sc = null;
    if (wet.length) {
      scratch = document.createElement('canvas');
      scratch.width = p.world.W; scratch.height = p.world.H;
      sc = scratch.getContext('2d');
      if (!sc) return false;
    }
    for (const q of dry) {
      const cells = bandsOf(q);
      put(M.baseCtx, 'base', q, cells);
      put(M.baseFlatCtx, 'flat', q, cells);
    }
    if (wet.length) {
      const cells = wet.map(bandsOf);
      const copy = function (key, target) {
        wet.forEach(function (q, i) { put(sc, key, q, cells[i]); });
        strokeRivers(sc, p);
        for (const q of wet) target.drawImage(scratch, q[0], q[1], q[2], q[3], q[0], q[1], q[2], q[3]);
      };
      copy('base', M.baseCtx);
      copy('flat', M.baseFlatCtx);
      scratch.width = 0; scratch.height = 0;
    }
    return true;
  }

  /* An ownership, color or muting change: paints the counties that differ
     from what the images show, or the whole world when they cannot be
     patched. Both ways give the same pixels, in the same call. */
  M.buildBase = function () {
    dropCountyBorders();
    if (FB.mapLabels) FB.mapLabels.invalidate();
    const w = FB.world, W = w.W, H = w.H;
    /* the tile path repaints its realm layer instead; it keeps no
       world-sized base or flat image, so nothing more is baked */
    if (FB.mapTiles && FB.mapTiles.active()) {
      FB.mapTiles.ownershipChanged();
      if (FB.mapTiles.dropsWorldCanvases()) { forgetPainted(); M.dirty = true; return; }
    }
    // tiles that cannot go on give the world images back here, to be painted whole
    if (FB.mapTiles) FB.mapTiles.settle();
    const p = paintInputs(), changed = changedSincePaint(p);
    if (changed) p.riverBoxes = painted.riverBoxes;
    forgetPainted(); // until the new pixels are in place
    const rects = changed ? changedRects(w, changed) : null;
    if (!rects || !paintRects(p, rects)) {
      const cells = paintCells(p, 0, 0, W, H, w._provinceBoundsReady ? null : newProvinceBounds(w));
      w._provinceBoundsReady = true;
      M.baseCtx.putImageData(cells.base, 0, 0);
      M.baseFlatCtx.putImageData(cells.flat, 0, 0);
      // rivers on both copies
      strokeRivers(M.baseCtx, p);
      strokeRivers(M.baseFlatCtx, p);
    }
    basePaints++;
    painted = p;
    M.dirty = true;
  };

  /* New county colors in short tasks, for a change that may show a moment
     late: the steps compute the cells in bands of rows, and the last one puts
     them into the images, with the pixels M.buildBase gives. Null where the
     map tiles do it or nothing is painted yet. The list is emptied once the
     images were painted from elsewhere in between, which had the new colors. */
  const BAND_CELLS = 140000;
  M.recolorSteps = function () {
    if (!painted || (FB.mapTiles && FB.mapTiles.active())) return null;
    const was = painted, steps = [];
    function step(work) {
      steps.push(function () { if (painted === was) work(); else steps.length = 0; });
    }
    step(function () {
      const p = paintInputs(), changed = changedSincePaint(p);
      if (!changed) { M.recolor(); return; }
      if (!changed.length) return;
      p.riverBoxes = was.riverBoxes;
      let rects = changedRects(p.world, changed);
      const part = rects;
      if (!rects) rects = [[0, 0, p.world.W, p.world.H]];
      const bands = rects.map(function (q) {
        const list = [], rows = Math.max(1, Math.floor(BAND_CELLS / q[2]));
        for (let y = q[1]; y < q[1] + q[3]; y += rows) list.push([y, Math.min(rows, q[1] + q[3] - y)]);
        return list;
      });
      // small rectangles share a task
      let queue = [], cells = 0;
      const flush = function () {
        const mine = queue;
        queue = []; cells = 0;
        if (mine.length) step(function () {
          mine.forEach(function (m) { m.band[1] = paintCells(p, m.q[0], m.band[0], m.q[2], m.band[1], null); });
        });
      };
      rects.forEach(function (q, i) {
        bands[i].forEach(function (band) {
          if (cells + q[2] * band[1] > BAND_CELLS) flush();
          queue.push({ q:q, band:band });
          cells += q[2] * band[1];
        });
      });
      flush();
      step(function () {
        forgetPainted();
        const differs = function (id, i) { return id !== was.owners[i]; };
        const held = function (id, i) { return id !== was.holders[i]; };
        if (p.owners.some(differs) || p.holders.some(held)) dropCountyBorders();
        if (part) {
          if (!paintRects(p, rects, bands)) { M.recolor(); return; }
        } else {
          bands[0].forEach(function (band) {
            M.baseCtx.putImageData(band[1].base, 0, band[0]);
            M.baseFlatCtx.putImageData(band[1].flat, 0, band[0]);
          });
          strokeRivers(M.baseCtx, p);
          strokeRivers(M.baseFlatCtx, p);
        }
        basePaints++;
        painted = p;
        M.dirty = true;
      });
    });
    return steps;
  };

  /* The cells of one rectangle of the world as two images: the base, and its
     flat sibling blitted in the close-zoom band instead: identical county
     and sea colors with no per-pixel noise and no baked borders, so the
     magnified backdrop reads as a clean flat wash under the crisp vector
     border pass (drawCloseBorders), never as blurred raster blocks. With
     bounds (a whole paint), the box of every county is noted on the way. */
  function paintCells(p, left, top, width, height, bounds) {
    const w = p.world, W = w.W, H = w.H;
    const img = M.baseCtx.createImageData(width, height), d = img.data;
    const flatImg = M.baseFlatCtx.createImageData(width, height), fd = flatImg.data;
    const look = p.look, colors = p.colors, owners = p.owners, holders = p.holders;
    const seaTop = look.seaTop, seaBot = look.seaBottom;
    const seaShift = look.seaShift, seaGrain = look.seaGrain;
    const landGrain = look.landGrain, landBase = 1 - landGrain / 2;
    const inkR = look.ink[0], inkG = look.ink[1], inkB = look.ink[2];
    const fDemesne = look.borders.demesne, fRealm = look.borders.realm;
    const fSovereign = look.borders.sovereign, fCoast = look.borders.coast;
    const right = left + width, bottom = top + height;
    let o = 0;
    for (let y = top; y < bottom; y++) {
      let run = 0, runX = 0; // the county of the cells since runX
      const seaT = y / H;
      const seaR = seaTop[0] + (seaBot[0] - seaTop[0]) * seaT;
      const seaG = seaTop[1] + (seaBot[1] - seaTop[1]) * seaT;
      const seaB = seaTop[2] + (seaBot[2] - seaTop[2]) * seaT;
      for (let x = left; x < right; x++, o += 4) {
        const k = y * W + x;
        const v = w.grid[k];
        let r, g, b;
        if (v !== run && bounds) {
          if (run) widenBounds(bounds[run - 1], runX, x - 1, y);
          run = v; runX = x;
        }
        if (!v) {
          r = seaR; g = seaG; b = seaB;
          fd[o] = r; fd[o + 1] = g; fd[o + 2] = b; fd[o + 3] = 255;
          const n = FB.noise2(x >> seaShift, y >> seaShift) * seaGrain - seaGrain / 2;
          r += n; g += n; b += n;
        } else {
          const c = colors[v - 1];
          fd[o] = c[0]; fd[o + 1] = c[1]; fd[o + 2] = c[2]; fd[o + 3] = 255;
          const n = landBase + FB.noise2(x, y) * landGrain;
          r = c[0] * n; g = c[1] * n; b = c[2] * n;
          // borders
          const rv = x + 1 < W ? w.grid[k + 1] : v;
          const dv = y + 1 < H ? w.grid[k + W] : v;
          if ((rv && rv !== v) || (dv && dv !== v)) {
            const oth = (rv && rv !== v) ? rv : dv;
            // borders: faintest inside one lord's demesne, stronger between
            // holders of the same realm, strongest between sovereign realms
            const sameHolder = holders[v - 1] === holders[oth - 1];
            const sameRealm = owners[v - 1] === owners[oth - 1];
            const f = sameHolder ? fDemesne : sameRealm ? fRealm : fSovereign;
            r = inkR + (r - inkR) * f; g = inkG + (g - inkG) * f; b = inkB + (b - inkB) * f;
          } else if (!rv || !dv) {
            // coastline
            r = inkR + (r - inkR) * fCoast; g = inkG + (g - inkG) * fCoast; b = inkB + (b - inkB) * fCoast;
          }
        }
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
      }
      if (run && bounds) widenBounds(bounds[run - 1], runX, right - 1, y);
    }
    return { base:img, flat:flatImg };
  }

  /* Close-zoom borders (zoom >= SITE_Z_MID): the flat backdrop bakes no
     border pixels, so county boundaries are stroked as anti-aliased vectors
     instead. Each 2x2 block of raster cells contributes straight segments
     between the midpoints of its crossed edges, which cuts the raster
     staircase into smooth diagonals; strength follows the same
     demesne / realm / sovereign graduation as the baked borders, and alpha
     ramps the pass in with the flat backdrop cross-fade. */
  const BORDER_STYLE = [
    'rgba(20,16,10,0.30)', 'rgba(20,16,10,0.55)', 'rgba(20,16,10,0.85)'
  ];
  const borderCross = new Float32Array(8);

  /* Small lazy spatial tiles bound geometry work to the visible map. A cached
     viewport bitmap also avoids restroking borders on stationary tick frames. */
  const DEJURE_TILE_SIZE = 64;
  M.setDejureBorders = function (mode) {
    M.dejureBorderMode = mode === 'duchy' || mode === 'kingdom' ? mode : null;
    const w = FB.world;
    if (!M.dejureBorderMode || !w || M.dejureBorderCache[mode]) {
      M.request();
      return;
    }
    const keys = [null], groups = {};
    for (let i = 0; i < w.provs.length; i++) {
      const pr = w.provs[i];
      keys[pr.idx + 1] = pr.wasteland ? null :
        (mode === 'duchy' ? pr.duchy : FB.dejureOf(pr.id).kingdom) || null;
      const id = keys[pr.idx + 1];
      if (!id) continue;
      const group = groups[id] || (groups[id] = { id:id, area:0, x:0, y:0 });
      const area = Math.max(1, pr.area);
      group.area += area;
      group.x += pr.cx * area;
      group.y += pr.cy * area;
    }
    const labels = Object.keys(groups).map(function (id) {
      const group = groups[id];
      group.x /= group.area;
      group.y /= group.area;
      group.distance = Infinity;
      return group;
    });
    // Anchor on a member county nearest the centroid, keeping labels on land.
    for (let i = 0; i < w.provs.length; i++) {
      const pr = w.provs[i], group = groups[keys[pr.idx + 1]];
      if (!group) continue;
      const dx = pr.cx - group.x, dy = pr.cy - group.y;
      const distance = dx * dx + dy * dy;
      if (distance < group.distance) {
        group.distance = distance;
        group.cx = pr.cx; group.cy = pr.cy;
      }
    }
    labels.sort(function (a, b) { return b.area - a.area || a.id.localeCompare(b.id); });
    const canvas = document.createElement('canvas');
    M.dejureBorderCache[mode] = {
      keys:keys, labels:labels, tiles:{}, canvas:canvas,
      ctx:canvas.getContext('2d'), view:null, labelLayout:null
    };
    M.request();
  };

  function dejureBorderTile(cache, tx, ty) {
    const id = tx + ':' + ty;
    if (cache.tiles[id]) return cache.tiles[id];
    const w = FB.world, keys = cache.keys;
    const path = new Path2D();
    if (cache.shifted) {
      // with the edge shift the lines run along the drawn county edges
      const gx0 = tx * DEJURE_TILE_SIZE, gy0 = ty * DEJURE_TILE_SIZE;
      const gx1 = Math.min(w.W, gx0 + DEJURE_TILE_SIZE - 1), gy1 = Math.min(w.H, gy0 + DEJURE_TILE_SIZE - 1);
      const place = drawnPlacer(gx0, gy0, gx1, gy1);
      drawnEdges(gx0, gy0, gx1, gy1, function (x0, y0, x1, y1, u, v) {
        const a = keys[u] || null, b = keys[v] || null;
        if (a === b) return;
        const p = place(x0, y0), q = place(x1, y1);
        path.moveTo(p[0], p[1]); path.lineTo(q[0], q[1]);
      });
      cache.tiles[id] = path;
      return path;
    }
    const points = [];
    function cross(a, b, x, y) {
      if (a !== b && (a || b)) points.push(x, y);
    }
    function key(x, y) {
      return x < 0 || y < 0 || x >= w.W || y >= w.H ? null :
        keys[w.grid[y * w.W + x]] || null;
    }
    const x0 = tx * DEJURE_TILE_SIZE, y0 = ty * DEJURE_TILE_SIZE;
    const x1 = Math.min(w.W + 1, x0 + DEJURE_TILE_SIZE);
    const y1 = Math.min(w.H + 1, y0 + DEJURE_TILE_SIZE);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const a = key(x - 1, y - 1), b = key(x, y - 1);
        const c = key(x - 1, y), d = key(x, y);
        if (a === b && b === c && c === d) continue;
        points.length = 0;
        cross(a, b, x, y - 0.5);
        cross(c, d, x, y + 0.5);
        cross(a, c, x - 0.5, y);
        cross(b, d, x + 0.5, y);
        if (points.length === 4) {
          path.moveTo(points[0], points[1]);
          path.lineTo(points[2], points[3]);
        } else {
          for (let i = 0; i < points.length; i += 2) {
            path.moveTo(x, y);
            path.lineTo(points[i], points[i + 1]);
          }
        }
      }
    }
    cache.tiles[id] = path;
    return path;
  }

  function drawDejureBorders(ctx, sx, sy, z) {
    const cache = M.dejureBorderMode && M.dejureBorderCache[M.dejureBorderMode];
    if (!cache) return;
    const shifted = M.shifted();
    if (!!cache.shifted !== shifted) { cache.shifted = shifted; cache.tiles = {}; cache.view = null; }
    const width = M.canvas.width, height = M.canvas.height;
    const view = cache.view;
    const moved = !view || view.x !== sx || view.y !== sy || view.z !== z ||
        view.width !== width || view.height !== height || view.dpr !== M.dpr;
    // the tile path strokes straight onto the map while the view moves
    const direct = moved && shifted && M.viewMoved;
    const fresh = moved || !cache.painted;
    if (fresh) {
      const canvas = cache.canvas, paint = direct ? ctx : cache.ctx;
      if (!direct) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        paint.clearRect(0, 0, width, height);
      }
      // Include midpoint overhang and the screen-width keyline at tile edges.
      const margin = 1 + 4 * M.dpr / z;
      const w = FB.world;
      const tx0 = Math.max(0, Math.floor((sx - margin) / DEJURE_TILE_SIZE));
      const ty0 = Math.max(0, Math.floor((sy - margin) / DEJURE_TILE_SIZE));
      const tx1 = Math.min(Math.floor(w.W / DEJURE_TILE_SIZE),
        Math.floor((sx + width / z + margin) / DEJURE_TILE_SIZE));
      const ty1 = Math.min(Math.floor(w.H / DEJURE_TILE_SIZE),
        Math.floor((sy + height / z + margin) / DEJURE_TILE_SIZE));
      paint.save();
      paint.scale(z, z);
      paint.translate(-sx, -sy);
      // Draw every dark keyline before the pale pass to avoid tile seams.
      for (let pass = 0; pass < 2; pass++) {
        paint.strokeStyle = pass ? DEFAULT_FOCUS_COLOR : outlineUnderColor(DEFAULT_FOCUS_COLOR);
        paint.lineWidth = (pass ? 1.35 : 3.55) * M.dpr / z;
        paint.lineCap = 'square';
        paint.lineJoin = 'round';
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            paint.stroke(dejureBorderTile(cache, tx, ty));
          }
        }
      }
      paint.restore();
      if (moved) cache.view = { x:sx, y:sy, z:z, width:width, height:height, dpr:M.dpr };
      cache.painted = !direct;
      if (direct) return;
    }
    ctx.drawImage(cache.canvas, 0, 0);
  }

  function dejureLabelLayout(ctx, sx, sy, z) {
    const cache = M.dejureBorderMode && M.dejureBorderCache[M.dejureBorderMode];
    if (!cache) return null;
    if (cache.labelLayout && cache.labelLayout.view === cache.view &&
        cache.labelLayout.locale === FB.locale) return cache.labelLayout;
    const width = M.canvas.width, height = M.canvas.height;
    const size = 8 * M.dpr;
    let occupied = {};
    // Conservative screen bins avoid pairwise label comparisons.
    function fits(x, y, w, h) {
      const x0 = Math.floor((x - w / 2 - 3 * M.dpr) / size);
      const x1 = Math.floor((x + w / 2 + 3 * M.dpr) / size);
      const y0 = Math.floor((y - h - 3 * M.dpr) / size);
      const y1 = Math.floor((y + 3 * M.dpr) / size);
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) if (occupied[xx + ':' + yy]) return false;
      }
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) occupied[xx + ':' + yy] = true;
      }
      return true;
    }
    const layout = { view:cache.view, locale:FB.locale, counties:z >= SITE_Z_MID, labels:[] };
    if (layout.counties) {
      const fs = M.countyLabelPx(z);
      ctx.font = 'bold ' + fs + 'px Georgia'; // as js/map_labels.js draws county names
      const provs = FB.world.provs;
      for (let i = 0; i < provs.length; i++) {
        const pr = provs[i];
        if (pr.wasteland) continue;
        const x = (pr.cx - sx) * z, y = (pr.cy - sy) * z;
        if (x < 0 || y < 0 || x > width || y > height) continue;
        const textWidth = ctx.measureText(FB.L(pr.name)).width + 14 * M.dpr;
        if (pr.area * z * z < 1200 * M.dpr || !fits(x, y, textWidth, fs)) {
          layout.counties = false;
          break;
        }
      }
    }
    if (!layout.counties) {
      occupied = {};
      const table = M.dejureBorderMode === 'duchy' ? FBDATA.duchies : FBDATA.kingdoms;
      const fs = M.titleLabelPx();
      ctx.font = 'bold ' + fs + 'px Georgia';
      for (let i = 0; i < cache.labels.length; i++) {
        const group = cache.labels[i], definition = table[group.id];
        if (!definition) continue;
        const x = (group.cx - sx) * z, y = (group.cy - sy) * z;
        if (x < 0 || y < 0 || x > width || y > height) continue;
        const name = FB.L(definition.name);
        const textWidth = ctx.measureText(name).width;
        if (fits(x, y, textWidth, fs)) {
          layout.labels.push({ id:group.id, text:name, x:x, y:y, w:textWidth });
        }
      }
    }
    cache.labelLayout = layout;
    return layout;
  }

  /* With the edge shift, the drawn county edges of one spatial tile joined
     into lines, each between the same two counties: [{ u, v, points }], the
     county values on either side (0 for sea) and x, y pairs in world units.
     The world grid fixes them, so they outlive ownership changes; only the
     strength of a line depends on who holds its counties. The least recently
     used tiles are dropped beyond KEPT_BORDER_TILES, or beyond one screen
     when the view needs more. */
  const KEPT_BORDER_TILES = 64;
  let borderLines = new Map(), borderLinesGrid = null, borderTilesShown = 0;
  function keptBorderLines(tx, ty) {
    const w = FB.world, id = tx + ':' + ty;
    if (borderLinesGrid !== w.grid) { borderLines = new Map(); borderLinesGrid = w.grid; }
    let lines = borderLines.get(id);
    if (lines) borderLines.delete(id); // put back below as the newest
    else lines = traceBorderLines(tx, ty);
    borderLines.set(id, lines);
    const most = Math.max(KEPT_BORDER_TILES, borderTilesShown);
    while (borderLines.size > most) borderLines.delete(borderLines.keys().next().value);
    return lines;
  }
  function traceBorderLines(tx, ty) {
    const w = FB.world, lines = [], pairs = new Map();
    const gx0 = Math.max(1, tx * DEJURE_TILE_SIZE), gy0 = Math.max(1, ty * DEJURE_TILE_SIZE);
    const gx1 = Math.min(w.W - 1, (tx + 1) * DEJURE_TILE_SIZE - 1);
    const gy1 = Math.min(w.H - 1, (ty + 1) * DEJURE_TILE_SIZE - 1);
    if (gx1 < gx0 || gy1 < gy0) return lines;
    const place = drawnPlacer(gx0, gy0, gx1, gy1);
    drawnEdges(gx0, gy0, gx1, gy1, function (x0, y0, x1, y1, a, b) {
      const u = Math.min(a, b), v = Math.max(a, b), key = u * 65536 + v;
      let pair = pairs.get(key);
      if (!pair) { pair = { u:u, v:v, segs:[] }; pairs.set(key, pair); }
      pair.segs.push(x0, y0, x1, y1);
    });
    function pointKey(x, y) { return (x * 2 + 8) * 65536 + (y * 2 + 8); }
    pairs.forEach(function (pair) {
      const segs = pair.segs, n = segs.length / 4, used = new Uint8Array(n), ends = new Map();
      for (let i = 0; i < n * 2; i++) {
        const key = pointKey(segs[i * 2], segs[i * 2 + 1]), list = ends.get(key);
        if (list) list.push(i >> 1); else ends.set(key, [i >> 1]);
      }
      // one line from the point (x, y) of edge i, as far as unused edges lead on
      function follow(i, x, y) {
        const points = [];
        let p = place(x, y);
        points.push(p[0], p[1]);
        while (i >= 0) {
          used[i] = 1;
          const far = segs[i * 4] === x && segs[i * 4 + 1] === y ? 2 : 0;
          x = segs[i * 4 + far]; y = segs[i * 4 + far + 1];
          p = place(x, y);
          points.push(p[0], p[1]);
          const list = ends.get(pointKey(x, y));
          i = -1;
          for (let k = 0; k < list.length; k++) if (!used[list[k]]) { i = list[k]; break; }
        }
        lines.push({ u:pair.u, v:pair.v, points:new Float32Array(points) });
      }
      // lines with a loose end start there; what is left runs in loops
      for (let i = 0; i < n * 2; i++) {
        const x = segs[i * 2], y = segs[i * 2 + 1];
        if (!used[i >> 1] && ends.get(pointKey(x, y)).length === 1) follow(i >> 1, x, y);
      }
      for (let i = 0; i < n; i++) if (!used[i]) follow(i, segs[i * 4], segs[i * 4 + 1]);
    });
    return lines;
  }
  /* 2 along a coast and between realms, 1 between the lands of two holders in
     one realm, 0 inside the lands of one holder. */
  function lineStrength(cache, line) {
    const u = line.u, v = line.v, owners = cache.keys[0], holders = cache.keys[1];
    return !u || !v ? 2 : holders[u - 1] === holders[v - 1] ? 0 : owners[u - 1] === owners[v - 1] ? 1 : 2;
  }
  /* With the edge shift, the county borders of one spatial tile, graduated
     as below. */
  function shiftedBorderTile(cache, tx, ty) {
    const id = tx + ':' + ty;
    if (cache.tiles[id]) return cache.tiles[id];
    const paths = [new Path2D(), new Path2D(), new Path2D()], lines = keptBorderLines(tx, ty);
    for (let i = 0; i < lines.length; i++) {
      const points = lines[i].points, path = paths[lineStrength(cache, lines[i])];
      path.moveTo(points[0], points[1]);
      for (let k = 2; k < points.length; k += 2) path.lineTo(points[k], points[k + 1]);
    }
    cache.tiles[id] = paths;
    return paths;
  }
  /* Forget the close-zoom borders after an ownership change. With map tiles
     on and the borders in view, the canvas stays for the next frame. */
  function dropCountyBorders() {
    M.countyBorderCache = null;
    // the kept ground has the old borders; the next frame is drawn without one
    ground = building = null; restFrames = 0;
    if (M.zoom < SITE_Z_MID || !M.shifted()) M.countyBorderCanvas = null;
  }

  function countyBorderTile(cache, tx, ty) {
    if (cache.shifted) return shiftedBorderTile(cache, tx, ty);
    const id = tx + ':' + ty;
    return cache.tiles[id] || (cache.tiles[id] = gridBorders(cache, tx, ty, -Infinity, -Infinity, Infinity, Infinity));
  }
  /* The borders of one spatial tile along the grid, graduated as above, as
     far as they lie in a box of world cells. */
  function gridBorders(cache, tx, ty, wx0, wy0, wx1, wy1) {
    const w = FB.world, W = w.W, H = w.H, grid = w.grid;
    const x0 = Math.max(1, tx * DEJURE_TILE_SIZE, Math.floor(wx0));
    const y0 = Math.max(1, ty * DEJURE_TILE_SIZE, Math.floor(wy0));
    const x1 = Math.min(W - 1, (tx + 1) * DEJURE_TILE_SIZE - 1, Math.ceil(wx1));
    const y1 = Math.min(H - 1, (ty + 1) * DEJURE_TILE_SIZE - 1, Math.ceil(wy1));
    const owners = cache.keys[0], holders = cache.keys[1];
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    function strength(u, v) {
      if (!u || !v) return 2; // coastline
      if (holders[u - 1] === holders[v - 1]) return 0;
      if (owners[u - 1] === owners[v - 1]) return 1;
      return 2;
    }
      for (let gy = y0; gy <= y1; gy++) {
        const rowUp = (gy - 1) * W, rowDn = gy * W;
        for (let gx = x0; gx <= x1; gx++) {
          const a = grid[rowUp + gx - 1], b = grid[rowUp + gx];
          const c = grid[rowDn + gx - 1], d = grid[rowDn + gx];
          if (a === b && b === c && c === d) continue;
          let n = 0, blockCls = -1;
          if (a !== b) {
            borderCross[0] = gx; borderCross[1] = gy - 0.5; n = 1;
            blockCls = strength(a, b);
          }
          if (c !== d) {
            borderCross[n * 2] = gx; borderCross[n * 2 + 1] = gy + 0.5; n++;
            const s = strength(c, d); if (s > blockCls) blockCls = s;
          }
          if (a !== c) {
            borderCross[n * 2] = gx - 0.5; borderCross[n * 2 + 1] = gy; n++;
            const s = strength(a, c); if (s > blockCls) blockCls = s;
          }
          if (b !== d) {
            borderCross[n * 2] = gx + 0.5; borderCross[n * 2 + 1] = gy; n++;
            const s = strength(b, d); if (s > blockCls) blockCls = s;
          }
          if (n < 2) continue;
          const ctx = paths[blockCls];
          if (n === 2) {
            ctx.moveTo(borderCross[0], borderCross[1]);
            ctx.lineTo(borderCross[2], borderCross[3]);
          } else {
            for (let i = 0; i < n; i++) {
              ctx.moveTo(gx, gy);
              ctx.lineTo(borderCross[i * 2], borderCross[i * 2 + 1]);
            }
          }
        }
      }
    return paths;
  }
  /* The drawn borders of one spatial tile as far as they reach into a box of
     world cells: only the pieces of each line that do. */
  function shiftedBorders(cache, tx, ty, wx0, wy0, wx1, wy1) {
    const paths = [new Path2D(), new Path2D(), new Path2D()], lines = keptBorderLines(tx, ty);
    for (let i = 0; i < lines.length; i++) {
      const points = lines[i].points, path = paths[lineStrength(cache, lines[i])];
      let down = false;
      for (let k = 2; k < points.length; k += 2) {
        const ax = points[k - 2], ay = points[k - 1], bx = points[k], by = points[k + 1];
        if ((ax < wx0 && bx < wx0) || (ax > wx1 && bx > wx1) || (ay < wy0 && by < wy0) || (ay > wy1 && by > wy1)) {
          down = false;
          continue;
        }
        if (!down) path.moveTo(ax, ay);
        path.lineTo(bx, by);
        down = true;
      }
    }
    return paths;
  }

  /* Stroke the visible county borders at a zoom into a context already
     scaled to the world. */
  function strokeCloseBorders(paint, cache, sx, sy, z, width, height) {
    const tx0 = Math.max(0, Math.floor((sx - 2) / DEJURE_TILE_SIZE));
    const ty0 = Math.max(0, Math.floor((sy - 2) / DEJURE_TILE_SIZE));
    const tx1 = Math.min(Math.floor((FB.world.W - 1) / DEJURE_TILE_SIZE),
      Math.floor((sx + width / z + 2) / DEJURE_TILE_SIZE));
    const ty1 = Math.min(Math.floor((FB.world.H - 1) / DEJURE_TILE_SIZE),
      Math.floor((sy + height / z + 2) / DEJURE_TILE_SIZE));
    borderTilesShown = Math.max(0, tx1 - tx0 + 1) * Math.max(0, ty1 - ty0 + 1);
    paint.lineWidth = 1.2 / z;
    paint.lineJoin = 'round'; paint.lineCap = 'round';
    for (let cls = 0; cls < 3; cls++) {
      paint.strokeStyle = BORDER_STYLE[cls];
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          paint.stroke(countyBorderTile(cache, tx, ty)[cls]);
        }
      }
    }
  }
  /* The borders that reach into one box of canvas pixels, as the paths of each
     spatial tile, and their strokes in a context that is not scaled. */
  function borderPart(cache, sx, sy, z, box) {
    // two pixels more, so that the ends of a cut line stay out of the box
    const x0 = sx + (box[0] - 2) / z, y0 = sy + (box[1] - 2) / z, x1 = sx + (box[2] + 2) / z, y1 = sy + (box[3] + 2) / z;
    const tx1 = Math.min(Math.floor((FB.world.W - 1) / DEJURE_TILE_SIZE), Math.floor(x1 / DEJURE_TILE_SIZE));
    const ty1 = Math.min(Math.floor((FB.world.H - 1) / DEJURE_TILE_SIZE), Math.floor(y1 / DEJURE_TILE_SIZE));
    const tiles = [];
    for (let ty = Math.max(0, Math.floor(y0 / DEJURE_TILE_SIZE)); ty <= ty1; ty++) {
      for (let tx = Math.max(0, Math.floor(x0 / DEJURE_TILE_SIZE)); tx <= tx1; tx++) {
        tiles.push((cache.shifted ? shiftedBorders : gridBorders)(cache, tx, ty, x0, y0, x1, y1));
      }
    }
    if (box[2] - box[0] >= M.canvas.width && box[3] - box[1] >= M.canvas.height) borderTilesShown = tiles.length;
    return tiles;
  }
  function strokeBorderPart(paint, tiles, sx, sy, z) {
    paint.scale(z, z); paint.translate(-sx, -sy);
    paint.lineWidth = 1.2 / z;
    paint.lineJoin = 'round'; paint.lineCap = 'round';
    for (let cls = 0; cls < 3; cls++) {
      paint.strokeStyle = BORDER_STYLE[cls];
      for (let i = 0; i < tiles.length; i++) paint.stroke(tiles[i][cls]);
    }
  }
  function countyBorders() {
    const shifted = M.shifted();
    if (M.countyBorderCache && M.countyBorderCache.shifted !== shifted) M.countyBorderCache = null;
    if (!M.countyBorderCache) {
      const canvas = borderCanvas();
      M.countyBorderCache = { keys:ownerHolderKeys(), tiles:{}, canvas:canvas,
        ctx:canvas.getContext('2d'), view:null, shifted:shifted };
    }
    return M.countyBorderCache;
  }
  function borderCanvas() {
    if (!M.countyBorderCanvas) {
      M.countyBorderCanvas = document.createElement('canvas');
      M.countyBorderCanvas.width = M.countyBorderCanvas.height = 0; // until a resting view draws the borders on it
    }
    return M.countyBorderCanvas;
  }

  /* ---------- the kept ground ----------
     While the view pans at one zoom, or rests, what lies under the selection
     and the names stands still on the land: the backdrop and the county
     borders. It is kept in one picture, and a frame draws only what a pan
     uncovered and the tiles that changed, then copies it. The picture is
     anchored to the land at sx, sy: a point lies x, y whole pixels from there,
     at x, y modulo the size of its sheet, so what leaves on one side makes
     room on the other and nothing is moved. have is the box painted so far,
     seen the one on the screen. At rest the picture is exact. A pan goes on
     with it, follows the view in whole pixels and adds tiles copied without
     smoothing.
     The browser copies a whole canvas that was shown before it is drawn on
     again. So the sheet is made of pieces, of which a strip touches few, and
     where the memory cap has room it has a margin: what a pan is about to
     uncover is painted between the frames, which then only copy. Without the
     margin a pan keeps its ground only where that is dear to draw: with the
     borders of close zoom, or the smoothed world image of Simple far out. On
     phones that image is cheap, and Simple keeps no ground below close zoom.
     The sheet takes the room of the border picture, which a frame drawn from
     the kept ground does not need: only one of the two has any pixels. */
  const REST_MS = 160;
  const GROUND_MARGIN = 192, GROUND_MARGIN_PHONE = 64; // CSS pixels
  const PIECE = 512, PIECE_PHONE = 256; // canvas pixels
  let ground = null, restTimer = null, restFrames = 0, aheadTimer = null, groundMargin = 0, groundWaits = false;
  let building = null, buildTimer = null; // a ground that is not complete yet
  let sheet = null; // { width, height, size, columns, pieces:[{ canvas, ctx, fresh }] }
  function dropSheet() {
    if (sheet) sheet.pieces.forEach(function (piece) { piece.canvas.width = piece.canvas.height = 0; });
    sheet = null;
  }
  /* A sheet of this size, the one at hand where it fits; null without one. */
  function sheetOf(width, height) {
    const size = FB.mapTiles.isPhone() ? PIECE_PHONE : PIECE;
    if (sheet && sheet.width === width && sheet.height === height && sheet.size === size) return sheet;
    dropSheet();
    if (M.countyBorderCanvas) M.countyBorderCanvas.width = M.countyBorderCanvas.height = 0;
    if (M.countyBorderCache) M.countyBorderCache.view = null;
    const pieces = [];
    for (let y = 0; y < height; y += size) {
      for (let x = 0; x < width; x += size) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(size, width - x); canvas.height = Math.min(size, height - y);
        pieces.push({ canvas:canvas, ctx:canvas.getContext('2d'), fresh:false });
      }
    }
    sheet = { width:width, height:height, size:size, columns:Math.ceil(width / size), pieces:pieces };
    if (!pieces.every(function (piece) { return !!piece.ctx; })) dropSheet();
    return sheet;
  }
  /* The canvases of the kept ground, for the memory count. */
  M.groundCanvases = function () { return sheet ? sheet.pieces.map(function (piece) { return piece.canvas; }) : []; };
  M.groundBytes = function () { return sheet ? sheet.width * sheet.height * 4 : 0; };
  M.keepGround = true; // off, every frame draws its backdrop whole
  M.groundStats = { frames:0, whole:0, parts:0, ahead:0, late:0 };
  /* The margin there is room for, 0 without. A resting view does without one
     where finished tiles would have to go for it. */
  function marginFor(z, resting) {
    const T = FB.mapTiles, m = Math.round((T.isPhone() ? GROUND_MARGIN_PHONE : GROUND_MARGIN) * M.dpr);
    return T.roomFor(z, (M.canvas.width + m * 2) * (M.canvas.height + m * 2) * 4, resting) ? m : 0;
  }
  /* Once a pan has stopped, whether or not a frame was asked for since: the
     margin goes before the next painting task drops tiles for it. */
  let marginTimer = null;
  function giveMarginBack() {
    marginTimer = null;
    const g = ground || building;
    if (!g || g.use !== 'pan' || !g.margin || !M.canvas || !FB.world || marginFor(M.zoom, true)) return;
    dropGround();
    M.request();
  }
  /* How this frame uses the kept ground: 'pan', 'rest' or null. A resting view
     keeps one from its second frame on, so that a single one is drawn once. */
  function groundUse(last, z, flatA, tiled) {
    const moved = M.viewMoved;
    if (moved) restFrames = 0; else if (M.inFrame) restFrames++;
    if (!M.keepGround || !M.inFrame || !last || last.z !== z ||
        last.width !== M.canvas.width || last.height !== M.canvas.height) return null;
    if (!moved && restFrames < 2) return null;
    const T = FB.mapTiles;
    if (!T) return null;
    if (tiled && T.zooming()) return null;
    // a phone copies the one world image in less time than the pieces of a sheet
    if (!tiled && flatA <= 0 && T.isPhone()) return null;
    const bare = moved && !!ground && ground.use === 'rest' && !ground.margin;
    // a pan that came to rest begins another picture, which may not keep the margin
    if (!ground || ground.keys[0] !== z || bare || (!moved && ground.use === 'pan')) {
      groundMargin = marginFor(z, !moved);
      if (bare && groundMargin) ground = null; // the pan begins one with it
    }
    if (marginTimer) { clearTimeout(marginTimer); marginTimer = null; }
    if (moved && tiled && groundMargin) marginTimer = setTimeout(giveMarginBack, REST_MS);
    if (moved && !groundMargin && flatA <= 0 && (tiled || z >= 2)) return null;
    // Simple needs no border canvas at these zooms: only where there is room for one
    if (!tiled && flatA <= 0 && !groundMargin && !T.roomFor(z, M.canvas.width * M.canvas.height * 4)) return null;
    return moved ? 'pan' : 'rest';
  }
  /* A frame that does not use the kept ground gives its memory back, except the
     first one of a resting view: the next frame may use it again. */
  function firstAtRest() { return M.inFrame && !M.viewMoved && restFrames < 2; }
  function dropGround() { ground = building = null; dropSheet(); }
  // the browser may have blanked the canvases
  function forgetGround() {
    dropGround();
    if (M.countyBorderCache) M.countyBorderCache.view = null;
  }
  /* Everything a kept ground shows beside the finished tiles, to compare. */
  function groundKeys(z, tiled, borders) {
    return [z, M.canvas.width, M.canvas.height, tiled, M.dpr, FB.world, FB.world.grid, mapLook.current().seaVoid,
      borders && borders.keys, tiled ? 0 : basePaints];
  }
  function keysDiffer(a, b) { return a.some(function (key, i) { return key !== b[i]; }); }
  /* A browser paints a canvas when it is first copied after a change. This
     makes it do so now, in the task that drew on it, not in the next frame. */
  let settling = null;
  M.settleCanvas = function (canvas) {
    if (!settling) {
      const one = document.createElement('canvas');
      one.width = one.height = 1;
      settling = one.getContext('2d');
    }
    if (settling) settling.drawImage(canvas, 0, 0, 1, 1, 0, 0, 1, 1);
  };
  function settleSheet() {
    sheet.pieces.forEach(function (piece) {
      if (piece.fresh) { piece.fresh = false; M.settleCanvas(piece.canvas); }
    });
  }
  /* The box of the picture a view shows, in whole pixels. */
  function seenBox(g, sx, sy, z) {
    const x = Math.round((sx - g.sx) * z), y = Math.round((sy - g.sy) * z);
    return [x, y, x + M.canvas.width, y + M.canvas.height];
  }
  function meets(a, b) { return a[0] < b[2] && a[1] < b[3] && a[2] > b[0] && a[3] > b[1]; }
  /* A new picture of the ground is painted piece by piece in short tasks, and
     the frames draw theirs directly until it is complete. */
  const BUILD_MS = 5, BUILD_ROUNDS = 3;
  function beginGround(sx, sy, z, tiled, use, keys) {
    const width = M.canvas.width, height = M.canvas.height, m = groundMargin;
    const own = sheetOf(width + m * 2, height + m * 2);
    building = null;
    if (!own) { M.keepGround = false; return; } // a browser that gives no canvas is not asked again
    const g = building = { sheet:own, keys:keys, use:use, sx:sx, sy:sy, width:own.width, height:own.height, margin:m,
      have:[0, 0, width, height], seen:[0, 0, width, height], level:null, tiles:null, due:[], late:[], rounds:0 };
    // the tiles as they are now: one that changes meanwhile is painted again
    if (tiled) FB.mapTiles.changedBoxes(g, sx, sy, z, g.have, g.seen);
    dueBoxes(g, g.have);
    if (!buildTimer) buildTimer = setTimeout(function () { buildGround(BUILD_MS); }, 0);
  }
  function dueBoxes(g, box) {
    eachPiece(g, box, function (piece, ox, oy, x0, y0, x1, y1) { g.due.push([x0, y0, x1, y1]); });
  }
  function clock() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function buildGround(ms) {
    if (buildTimer) { clearTimeout(buildTimer); buildTimer = null; }
    const g = building, z = M.zoom, T = FB.mapTiles, tiled = !!(T && T.active()), flatA = flatShare(z), end = clock() + ms;
    if (!g) return;
    // something changed: the next frame that can use a picture begins another
    if (!FB.world || g.sheet !== sheet || g.keys[0] !== z || (tiled && T.zooming()) || (FB.game && FB.game.fastForwarding)) {
      building = null;
      return;
    }
    const borders = flatA > 0 ? countyBorders() : null;
    if (keysDiffer(g.keys, groundKeys(z, tiled, borders))) { building = null; return; }
    while (g.due.length) {
      paintGround(g, g.due.shift(), z, flatA, tiled, borders);
      settleSheet();
      if (!g.due.length && g.rounds++ < BUILD_ROUNDS) {
        // what the view uncovered since
        const seen = seenBox(g, M.viewX, M.viewY, z);
        if (!meets(seen, g.have)) { building = null; return; }
        g.seen = seen;
        uncovered(g, seen).forEach(function (strip) { dueBoxes(g, strip); });
        if (tiled) {
          const changed = T.changedBoxes(g, g.sx, g.sy, z, g.have, seen);
          if (!changed) { building = null; return; }
          changed.forEach(function (box) { dueBoxes(g, box); });
        }
      }
      if (g.due.length && clock() >= end) {
        buildTimer = setTimeout(function () { buildGround(BUILD_MS); }, 0);
        return;
      }
    }
    building = null;
    ground = g;
    M.groundStats.whole++;
  }
  /* Complete a picture under way now (tests). True when there is one. */
  M.finishGround = function () {
    buildGround(Infinity);
    catchUp(Infinity);
    return !!ground;
  };
  /* Whether the kept ground still has work to come: a picture under way,
     boxes that wait, or a task or frame of its own (tests, measurements). */
  M.groundPending = function () {
    return !!(building || buildTimer || lateTimer || aheadTimer || restTimer || marginTimer || (ground && ground.late.length));
  };
  /* What changed under a resting view, a tile in new colors, is painted into
     its kept ground in the same short tasks. The frames show the picture as it
     is meanwhile, and one more frame the finished one. g.late holds the boxes
     that wait, each on one piece. */
  let lateTimer = null;
  function lateBox(g, box) {
    eachPiece(g, box, function (piece, ox, oy, x0, y0, x1, y1) {
      if (!g.late.some(function (q) { return q[0] <= x0 && q[1] <= y0 && q[2] >= x1 && q[3] >= y1; })) g.late.push([x0, y0, x1, y1]);
    });
  }
  function areaOf(boxes) {
    return boxes.reduce(function (sum, q) { return sum + (q[2] - q[0]) * (q[3] - q[1]); }, 0);
  }
  function catchUp(ms) {
    if (lateTimer) { clearTimeout(lateTimer); lateTimer = null; }
    const g = ground, z = M.zoom, T = FB.mapTiles, end = clock() + ms;
    // a view that moved on is looked after by its next frame
    if (!g || !g.late.length || g.use !== 'rest' || g.sheet !== sheet || !T || !T.active() || T.zooming() ||
        g.sx !== M.viewX || g.sy !== M.viewY || (FB.game && FB.game.fastForwarding)) return;
    const flatA = flatShare(z), borders = flatA > 0 ? countyBorders() : null, wait = [];
    if (keysDiffer(g.keys, groundKeys(z, true, borders))) return;
    let painted = false;
    while (g.late.length) {
      const box = g.late.shift();
      // a tile that is painted again at the moment: the frame it asks for comes back here
      if (!T.covers(g.sx, g.sy, z, box)) { wait.push(box); continue; }
      paintGround(g, box, z, flatA, true, borders);
      settleSheet();
      M.groundStats.late++;
      painted = true;
      if (g.late.length && clock() >= end) {
        g.late = g.late.concat(wait);
        lateTimer = setTimeout(function () { catchUp(BUILD_MS); }, 0);
        return;
      }
    }
    g.late = wait;
    if (painted) M.request();
  }
  /* Draw a frame's ground from the kept picture. False with nothing drawn when
     the frame has to draw it directly: the tile path has to stop, or there is
     no picture of this ground yet. */
  function drawGround(ctx, sx, sy, z, flatA, tiled, use) {
    const width = M.canvas.width, height = M.canvas.height, resting = use === 'rest';
    const borders = flatA > 0 ? countyBorders() : null;
    const keys = groundKeys(z, tiled, borders);
    const g = ground;
    if (tiled && !FB.mapTiles.draw(ctx, sx, sy, z, flatA, true)) { ground = building = null; return false; }
    // the lines of the spatial tiles in view stay traced
    if (borders) borderTilesShown = (Math.ceil(width / z / DEJURE_TILE_SIZE) + 1) * (Math.ceil(height / z / DEJURE_TILE_SIZE) + 1);
    const seen = g || building ? seenBox(g || building, sx, sy, z) : null;
    function serves(q) { // whether a picture can show this frame, or will
      return q.sheet === sheet && (resting ? q.use === 'rest' && q.sx === sx && q.sy === sy : meets(seen, q.have)) &&
        !keysDiffer(q.keys, keys);
    }
    if (!g || !serves(g)) {
      if (resting && tiled && FB.mapTiles.stats.frame.missing) {
        ground = building = null; groundWaits = true;
        return false;
      }
      // the frame that completes the view is drawn directly too
      if (resting && groundWaits) { groundWaits = false; ground = building = null; return false; }
      ground = null;
      if (!building || !serves(building)) beginGround(sx, sy, z, tiled, use, keys);
      return false;
    }
    const was = g.seen;
    g.seen = seen; g.use = use;
    let parts = uncovered(g, seen);
    if (tiled) {
      const changed = FB.mapTiles.changedBoxes(g, g.sx, g.sy, z, g.have, seen, resting);
      // what still waits when the picture moves on is painted now, unless it is much
      if (!changed || (!resting && areaOf(g.late) > width * height / 4)) {
        ground = null;
        beginGround(sx, sy, z, tiled, use, keys);
        return false;
      }
      if (resting) {
        changed.forEach(function (box) { lateBox(g, box); });
        if (g.late.length && !lateTimer) lateTimer = setTimeout(function () { catchUp(BUILD_MS); }, 0);
      } else { parts = parts.concat(changed, g.late); g.late = []; }
    }
    for (let i = 0; i < parts.length; i++) paintGround(g, parts[i], z, flatA, tiled, borders);
    M.groundStats.frames++; M.groundStats.parts += parts.length;
    const x = seen[0], y = seen[1]; // the view's left top corner in the picture

    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    eachPiece(g, seen, function (piece, ox, oy, x0, y0, x1, y1) {
      piece.fresh = false;
      ctx.drawImage(piece.canvas, x0 + ox, y0 + oy, x1 - x0, y1 - y0, x0 - x, y0 - y, x1 - x0, y1 - y0);
    });
    ctx.imageSmoothingEnabled = smooth;
    if (!resting && g.margin && !aheadTimer) {
      g.from = was;
      if (aheadOf(g)) aheadTimer = setTimeout(function () { aheadTimer = null; paintAhead(g, z, flatA, tiled); }, 0);
    }
    // a view that came to rest between pixels is drawn once more, exactly
    if (restTimer) { clearTimeout(restTimer); restTimer = null; }
    if (Math.abs((sx - g.sx) * z - x) > 0.01 || Math.abs((sy - g.sy) * z - y) > 0.01) {
      restTimer = setTimeout(function () { restTimer = null; M.request(); }, REST_MS);
    }
    return true;
  }
  /* The box a pan that came from the box g.from should find painted: the margin
     on the sides it moves to, once half of it is used up. Null while enough is. */
  function aheadOf(g) {
    const box = g.seen.slice(), was = g.from;
    let more = false;
    for (let a = 0; a < 2; a++) {
      const b = a + 2;
      if (box[a] > was[a] && g.have[b] - box[b] < g.margin / 2) { box[b] += g.margin; more = true; }
      else if (box[a] < was[a] && box[a] - g.have[a] < g.margin / 2) { box[a] -= g.margin; more = true; }
    }
    return more ? box : null;
  }
  /* Between two frames of a pan: what the next ones will uncover. */
  function paintAhead(g, z, flatA, tiled) {
    if (ground !== g || g.use !== 'pan' || M.zoom !== z || g.sheet !== sheet) return;
    const borders = flatA > 0 ? countyBorders() : null, box = aheadOf(g);
    if (!box || keysDiffer(g.keys, groundKeys(z, tiled, borders))) return;
    let parts = uncovered(g, box);
    if (tiled) {
      const changed = FB.mapTiles.changedBoxes(g, g.sx, g.sy, z, g.have, g.seen);
      if (!changed) { ground = null; return; }
      parts = parts.concat(changed);
    }
    if (!parts.length) return;
    for (let i = 0; i < parts.length; i++) paintGround(g, parts[i], z, flatA, tiled, borders);
    M.groundStats.ahead += parts.length;
    settleSheet();
  }
  /* The strips to paint so that the picture covers a box; what no longer fits
     on its sheet is let go. */
  function uncovered(g, box) {
    const have = g.have, strips = [];
    for (let a = 0; a < 2; a++) {
      const b = a + 2, size = a ? g.height : g.width;
      let from = 0, to = 0;
      if (box[b] > have[b]) {
        from = have[b]; to = box[b];
        have[b] = to; have[a] = Math.max(have[a], to - size);
      } else if (box[a] < have[a]) {
        to = have[a]; from = box[a];
        have[a] = from; have[b] = Math.min(have[b], from + size);
      } else continue;
      strips.push(a ? [have[0], from, have[2], to] : [from, have[1], to, have[3]]);
    }
    return strips;
  }
  /* The stretches of one axis between two places of the picture, each on one
     row or column of pieces: [from, to, what to add for the place on it, its
     number]. */
  function stretches(from, to, length, size) {
    const list = [];
    while (from < to) {
      const at = ((from % length) + length) % length, n = Math.floor(at / size);
      const end = Math.min(to, from + Math.min((n + 1) * size, length) - at);
      list.push([from, end, at - n * size - from, n]);
      from = end;
    }
    return list;
  }
  /* The parts of a box of the picture on the pieces of its sheet, where a
     pixel lies ox, oy further on. */
  function eachPiece(g, box, visit) {
    const across = stretches(box[0], box[2], g.width, g.sheet.size), down = stretches(box[1], box[3], g.height, g.sheet.size);
    down.forEach(function (q) {
      across.forEach(function (p) {
        visit(g.sheet.pieces[q[3] * g.sheet.columns + p[3]], p[2], q[2], p[0], q[0], p[1], q[1]);
      });
    });
  }
  function paintGround(g, area, z, flatA, tiled, borders) {
    const sx = g.sx, sy = g.sy, have = g.have;
    // only what the picture still has: the rest of the sheet is another place now
    const box = [Math.max(area[0], have[0]), Math.max(area[1], have[1]), Math.min(area[2], have[2]), Math.min(area[3], have[3])];
    if (box[2] <= box[0] || box[3] <= box[1]) return;
    eachPiece(g, box, function (piece, ox, oy, x0, y0, x1, y1) {
      const c = piece.ctx, part = [x0, y0, x1, y1];
      piece.fresh = true;
      c.save();
      c.beginPath(); c.rect(x0 + ox, y0 + oy, x1 - x0, y1 - y0); c.clip();
      c.translate(ox, oy);
      c.imageSmoothingEnabled = flatA > 0 || z < 2;
      if (tiled) FB.mapTiles.drawPart(c, sx, sy, z, part, g.use === 'pan');
      else {
        c.fillStyle = mapLook.current().seaVoid;
        c.fillRect(x0, y0, x1 - x0, y1 - y0);
        drawSimpleBackdrop(c, sx, sy, z, flatA);
      }
      if (borders) {
        c.globalAlpha = flatA;
        strokeBorderPart(c, borderPart(borders, sx, sy, z, part), sx, sy, z);
      }
      c.restore();
    });
  }

  function drawCloseBorders(ctx, sx, sy, z, alpha) {
    const cache = countyBorders(), width = M.canvas.width, height = M.canvas.height;
    const view = cache.view;
    const fresh = !view || view.x !== sx || view.y !== sy || view.z !== z ||
        view.width !== width || view.height !== height;
    if (fresh && (M.viewMoved || firstAtRest() || building)) {
      /* while the view moves, and in the frames before a resting view has its
         kept ground, the lines go straight onto the map, sparing a screen-sized
         clear and copy, and only the pieces in view: whole tiles reach far
         beyond it, and stroking a line costs as much outside the screen as
         inside; the cache is filled once the view is still without a kept
         ground */
      ctx.save(); ctx.globalAlpha = alpha;
      strokeBorderPart(ctx, borderPart(cache, sx, sy, z, [0, 0, width, height]), sx, sy, z);
      ctx.restore();
      cache.view = null;
    } else {
      if (fresh) {
        const paint = cache.ctx, canvas = cache.canvas;
        dropGround(); // it has the memory of this canvas
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        paint.clearRect(0, 0, width, height);
        paint.save();
        paint.scale(z, z); paint.translate(-sx, -sy);
        strokeCloseBorders(paint, cache, sx, sy, z, width, height);
        paint.restore();
        cache.view = { x:sx, y:sy, z:z, width:width, height:height };
      }
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.drawImage(cache.canvas, 0, 0); ctx.restore();
    }
  }
  function drawMarketOverlay(ctx, sx, sy, z) {
    const shifted = M.shifted();
    if (M.marketGood && FB.state && shifted && FB.marketOverlayColors) {
      // market prices fill each county along its drawn edges
      const colors = FB.marketOverlayColors(M.marketGood);
      if (colors) fillDrawnCounties(ctx, sx, sy, z, function (i) { return colors[i]; });
    } else if (M.marketGood && FB.state && FB.renderMarketOverlay) {
      FB.renderMarketOverlay(ctx, M.marketGood, sx, sy, z);
    }
  }

  FB.renderWarTargetOverlay = M.renderWarTargetOverlay = function (ctx, toScreen, z, dpr) {
    const map = FB.map;
    if (!map || !FB.world) return;
    const targets = map.warTargets || [];
    if (!targets.length) return;

    // Connections show which claim markers belong to the same available package.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 220, 125, 0.9)';
    ctx.lineWidth = 2 * dpr;
    ctx.setLineDash([5 * dpr, 4 * dpr]);
    (map.warClaimLinks || []).forEach(function (link) {
      const a = FB.world.byId[link[0]], b = FB.world.byId[link[1]];
      if (!a || !b) return;
      const start = toScreen(a.cx, a.cy), end = toScreen(b.cx, b.cy);
      ctx.beginPath(); ctx.moveTo(start[0], start[1]); ctx.lineTo(end[0], end[1]); ctx.stroke();
    });
    ctx.restore();

    for (let i = 0; i < targets.length; i++) {
      const pid = targets[i];
      const pr = FB.world.byId[pid];
      if (!pr) continue;
      const point = toScreen(pr.cx, pr.cy);
      const selected = pid === map.warSelected || (map.warClaimSelected || []).indexOf(pid) >= 0;
      const radius = (selected ? 12 : 5) * dpr;
      ctx.beginPath();
      ctx.arc(point[0], point[1], radius, 0, Math.PI * 2);
      ctx.fillStyle = selected
        ? 'rgba(239, 155, 85, 0.34)'
        : 'rgba(218, 77, 62, 0.88)';
      ctx.fill();
      ctx.strokeStyle = selected
        ? 'rgba(255, 220, 125, 0.98)'
        : 'rgba(255, 190, 105, 0.96)';
      ctx.lineWidth = (selected ? 2.6 : 1.5) * dpr;
      ctx.stroke();

      if (selected && z >= 0.95) {
        ctx.font = Math.round(11 * dpr) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe08a';
        ctx.fillText('\u2694', point[0], point[1]);
      }
    }
  };

  FB.renderRaidOverlay = M.renderRaidOverlay = function (ctx, toScreen, z, dpr) {
    const map = FB.map;
    const state = FB.state;
    if (!map || !state) return;
    const targets = map.raidTargets || [];
    if (!targets.length) return;

    // 1. Markers for unselected reachable targets (distinguishing unfortified vs fortified)
    for (let i = 0; i < targets.length; i++) {
      const pid = targets[i];
      if (pid === map.raidSelected) continue;
      const pr = FB.world.byId[pid];
      if (!pr) continue;
      const point = toScreen(pr.cx, pr.cy);
      const fort = FB.fortAt ? FB.fortAt(state, pid) : null;
      const hasFort = fort && !fort.ruined && fort.level > 0;

      if (hasFort) {
        // Fortified target: Draw distinct fortress marker
        const fSize = (4 + fort.level * 1.5) * dpr;
        ctx.fillStyle = 'rgba(20, 20, 28, 0.90)';
        ctx.strokeStyle = 'rgba(255, 185, 50, 0.95)';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.rect(point[0] - fSize, point[1] - fSize, fSize * 2, fSize * 2);
        ctx.fill();
        ctx.stroke();

        if (z >= 0.95) {
          ctx.font = Math.round(9 * dpr) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🏰', point[0], point[1]);
        } else {
          ctx.fillStyle = 'rgba(255, 195, 60, 0.95)';
          ctx.beginPath();
          ctx.arc(point[0], point[1], 2.5 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Unfortified target: clean red/amber pip
        ctx.fillStyle = 'rgba(235, 95, 70, 0.85)';
        ctx.beginPath();
        ctx.arc(point[0], point[1], 3.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Selected target ring and multi-waypoint expedition route with fort markers
    if (map.raidSelected) {
      const selPr = FB.world.byId[map.raidSelected];
      const p = state.player;
      const homePid = p && (p.provinceId || (p.provs && p.provs[0]));
      const homePr = homePid && FB.world.byId[homePid];
      const fort = FB.fortAt ? FB.fortAt(state, map.raidSelected) : null;
      const hasFort = fort && !fort.ruined && fort.level > 0;

      if (selPr) {
        const point = toScreen(selPr.cx, selPr.cy);
        ctx.beginPath();
        ctx.arc(point[0], point[1], (11 + Math.min(5, z)) * dpr, 0, Math.PI * 2);
        ctx.strokeStyle = hasFort ? 'rgba(255, 175, 40, 0.98)' : 'rgba(255, 215, 80, 0.98)';
        ctx.lineWidth = 2.5 * dpr;
        ctx.stroke();
        ctx.fillStyle = hasFort ? 'rgba(255, 160, 30, 0.32)' : 'rgba(255, 215, 80, 0.28)';
        ctx.fill();

        if (hasFort) {
          ctx.font = Math.round(11 * dpr) + 'px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🏰', point[0], point[1]);
        }
      }

      // Draw full march route through intermediate counties
      if (selPr && homePr) {
        const marchRoute = FB.raidMarchRoute ? FB.raidMarchRoute(state, homePid, map.raidSelected) : [map.raidSelected];
        const waypoints = [homePid];
        if (marchRoute && marchRoute.length) {
          for (let w = 0; w < marchRoute.length; w++) {
            if (waypoints.indexOf(marchRoute[w]) < 0) waypoints.push(marchRoute[w]);
          }
        } else {
          waypoints.push(map.raidSelected);
        }

        // Draw dotted march path between consecutive waypoints
        ctx.strokeStyle = 'rgba(255, 195, 60, 0.95)';
        ctx.lineWidth = 2.2 * dpr;
        ctx.setLineDash([5 * dpr, 4 * dpr]);
        ctx.beginPath();
        for (let w = 0; w < waypoints.length; w++) {
          const wpPr = FB.world.byId[waypoints[w]];
          if (!wpPr) continue;
          const pt = toScreen(wpPr.cx, wpPr.cy);
          if (w === 0) ctx.moveTo(pt[0], pt[1]);
          else ctx.lineTo(pt[0], pt[1]);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw intermediate waypoint nodes and fort indicators
        for (let w = 1; w < waypoints.length - 1; w++) {
          const wpPid = waypoints[w];
          const wpPr = FB.world.byId[wpPid];
          if (!wpPr) continue;
          const pt = toScreen(wpPr.cx, wpPr.cy);
          const wpFort = FB.fortAt ? FB.fortAt(state, wpPid) : null;
          const wpHasFort = wpFort && !wpFort.ruined && wpFort.level > 0;

          if (wpHasFort) {
            ctx.fillStyle = 'rgba(20, 20, 28, 0.92)';
            ctx.strokeStyle = 'rgba(255, 185, 50, 0.98)';
            ctx.lineWidth = 1.5 * dpr;
            ctx.beginPath();
            ctx.rect(pt[0] - 6 * dpr, pt[1] - 6 * dpr, 12 * dpr, 12 * dpr);
            ctx.fill();
            ctx.stroke();
            ctx.font = Math.round(9 * dpr) + 'px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🏰', pt[0], pt[1]);
          } else {
            ctx.fillStyle = 'rgba(255, 215, 80, 0.95)';
            ctx.beginPath();
            ctx.arc(pt[0], pt[1], 3.5 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  };

  /* ---------- selection highlight ----------
     Selection preserves the political and terrain colors which already carry
     map meaning. Land outside the active group receives a cool focus shade;
     the group's perimeter and the exact selected county are drawn later as
     zoom-independent, two-tone lines. */
  /* groupOf: optional (pid) => groupKey|null deciding what counts as "the
     realm" for the highlight (map filters); defaults to sovereign ownership */
  M.focusColor = function () {
    if (M.highlightColor && typeof M.highlightColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(M.highlightColor)) {
      return M.highlightColor.toLowerCase();
    }
    const prefs = FB.game && FB.game.uiPrefs;
    const color = prefs && prefs.realmHighlightColor;
    return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)
      ? color.toLowerCase() : DEFAULT_FOCUS_COLOR;
  };

  M.focusOpacity = function () {
    const prefs = FB.game && FB.game.uiPrefs;
    const opacity = prefs && prefs.realmHighlightOpacity;
    return typeof opacity === 'number' && isFinite(opacity)
      ? FB.clamp(opacity, 0, 1) : 1;
  };

  function outlineUnderColor(color) {
    const rgb = FB.hexToRgb(color);
    const light = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    return light < 125 ? 'rgba(248,242,224,0.82)' : 'rgba(10,15,20,0.78)';
  }

  function lighterFocusColor(color) {
    const rgb = FB.mix(FB.hexToRgb(color), [255, 252, 240], 0.32);
    function channel(value) {
      const hex = Math.round(value).toString(16);
      return hex.length < 2 ? '0' + hex : hex;
    }
    return '#' + channel(rgb[0]) + channel(rgb[1]) + channel(rgb[2]);
  }

  function strokeFocusPath(ctx, path, color, width, z, under) {
    if (!path) return;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = under || outlineUnderColor(color);
    ctx.lineWidth = (width + 2.2) * M.dpr / z;
    ctx.stroke(path);
    ctx.strokeStyle = color;
    ctx.lineWidth = width * M.dpr / z;
    ctx.stroke(path);
  }

  /* ---------- the edge shift ----------
     With map tiles on, the drawn map moves its coasts and county borders a
     little off the world grid (js/map_paint.js): the map at a world point p
     shows the grid at p + d(p), with the corner of a county cut where the
     three cells around it share one other county. A tap resolves through
     the same shift, so it picks the county drawn under it, and everything
     placed on the grid (outlines, borders, fills, markers and routes) is
     drawn where its grid point lies on the drawn map. With tiles off the
     map draws the grid as it is and nothing moves. */
  M.shifted = function () {
    return !!(FB.mapTiles && FB.mapTiles.active() && FB.mapPaint && FB.mapPaint.drawnCell);
  };
  const shiftOut = [0, 0];
  /* The county drawn at a world point, or null for sea and the void. */
  M.countyAt = function (wx, wy) {
    const w = FB.world;
    if (!w || !M.shifted()) return FB.provinceAtGrid(wx, wy);
    const v = FB.mapPaint.drawnCell(w.grid, w.W, w.H, wx, wy);
    return v ? w.provs[v - 1] : null;
  };
  /* The grid point shown at a world point of the drawn map. */
  M.gridPoint = function (wx, wy, out) {
    out = out || [0, 0];
    if (!M.shifted()) { out[0] = wx; out[1] = wy; return out; }
    FB.mapPaint.shiftAt(wx, wy, shiftOut);
    out[0] = wx + shiftOut[0]; out[1] = wy + shiftOut[1];
    return out;
  };
  /* Where a grid point lies on the drawn map. */
  M.drawnPoint = function (gx, gy, out) {
    out = out || [0, 0];
    if (!M.shifted()) { out[0] = gx; out[1] = gy; return out; }
    return FB.mapPaint.drawnPoint(gx, gy, out);
  };
  /* Drawn positions of the points markers sit on, remembered between
     frames: most are county centres and settlements that never move. */
  let markMemo = new Map(), markWorld = null, markCount = 0;
  function drawnMark(gx, gy) {
    if (markWorld !== FB.world || markCount > 4096) { markMemo = new Map(); markWorld = FB.world; markCount = 0; }
    let column = markMemo.get(gx);
    if (!column) markMemo.set(gx, column = new Map());
    let p = column.get(gy);
    if (!p) { p = FB.mapPaint.drawnPoint(gx, gy, [0, 0]); column.set(gy, p); markCount++; }
    return p;
  }
  /* Where the last frame placed a marker on the grid point (gx, gy), in
     world units: moved with the edge shift from SHIFT_MARK_Z on. */
  M.markPoint = function (gx, gy) {
    return M.markShift ? drawnMark(gx, gy) : [gx, gy];
  };

  /* Visit every edge of the drawn map between two different county values
     around the cell corners gx0..gx1, gy0..gy1 (inclusive): the cell edges,
     with the corner of a land cell cut where its three neighbours around
     that corner share one other county, as js/map_paint.js paints it.
     visit(x0, y0, x1, y1, a, b) gets the edge in grid points and the
     county values on either side (0 for sea and beyond the world), a on
     the left going from (x0, y0) to (x1, y1). */
  function drawnEdges(gx0, gy0, gx1, gy1, visit) {
    const w = FB.world, W = w.W, H = w.H, grid = w.grid;
    function at(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? 0 : grid[y * W + x]; }
    function edge(x0, y0, x1, y1, a, b, rx, ry) {
      if ((x1 - x0) * (ry - y0) - (y1 - y0) * (rx - x0) > 0) visit(x0, y0, x1, y1, a, b);
      else visit(x1, y1, x0, y0, a, b);
    }
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const a = at(gx - 1, gy - 1), b = at(gx, gy - 1), c = at(gx - 1, gy), d = at(gx, gy);
        if (a === b && b === c && c === d) continue;
        if (a && b && c && d) {
          // one odd county among four land cells: its corner is cut
          if (b === c && c === d) { edge(gx, gy - 0.5, gx - 0.5, gy, a, b, gx - 0.5, gy - 0.5); continue; }
          if (a === c && c === d) { edge(gx, gy - 0.5, gx + 0.5, gy, b, a, gx + 0.5, gy - 0.5); continue; }
          if (a === b && b === d) { edge(gx - 0.5, gy, gx, gy + 0.5, c, a, gx - 0.5, gy + 0.5); continue; }
          if (a === b && b === c) { edge(gx + 0.5, gy, gx, gy + 0.5, d, a, gx + 0.5, gy + 0.5); continue; }
        }
        if (a !== b) edge(gx, gy, gx, gy - 0.5, a, b, gx - 0.5, gy - 0.5);
        if (c !== d) edge(gx, gy, gx, gy + 0.5, c, d, gx - 0.5, gy + 0.5);
        if (a !== c) edge(gx, gy, gx - 0.5, gy, a, c, gx - 0.5, gy - 0.5);
        if (b !== d) edge(gx, gy, gx + 0.5, gy, b, d, gx + 0.5, gy - 0.5);
      }
    }
  }
  /* Drawn positions of the grid points of one trace, each worked out once. */
  function drawnPlacer(gx0, gy0, gx1, gy1) {
    const block = FB.mapPaint.shiftBlock(gx0 - 2, gy0 - 2, gx1 - gx0 + 5, gy1 - gy0 + 5);
    const memo = new Map(), out = [0, 0];
    return function (x, y) {
      const key = (x * 2 + 8) * 65536 + (y * 2 + 8);
      let p = memo.get(key);
      if (!p) { block.point(x, y, out); p = [out[0], out[1]]; memo.set(key, p); }
      return p;
    };
  }
  /* The drawn edges between members and the rest, around the cells
     bx0..bx1, by0..by1, as one stroke path. */
  function drawnOutline(member, bx0, by0, bx1, by1) {
    const place = drawnPlacer(bx0, by0, bx1 + 1, by1 + 1), path = new Path2D();
    drawnEdges(bx0, by0, bx1 + 1, by1 + 1, function (x0, y0, x1, y1, a, b) {
      if (!member(a) === !member(b)) return;
      const p = place(x0, y0), q = place(x1, y1);
      path.moveTo(p[0], p[1]); path.lineTo(q[0], q[1]);
    });
    return path;
  }
  /* The drawn area of the members within the cells bx0..bx1, by0..by1, as
     closed loops for a nonzero fill: every edge runs with the members on
     its left and the edges are chained end to start. */
  function drawnShape(member, bx0, by0, bx1, by1) {
    const segs = [];
    drawnEdges(bx0, by0, bx1 + 1, by1 + 1, function (x0, y0, x1, y1, a, b) {
      const ia = !!member(a), ib = !!member(b);
      if (ia === ib) return;
      if (ia) segs.push(x0, y0, x1, y1); else segs.push(x1, y1, x0, y0);
    });
    const n = segs.length / 4, used = new Uint8Array(n), starts = new Map();
    function key(x, y) { return (x * 2 + 8) * 65536 + (y * 2 + 8); }
    for (let i = 0; i < n; i++) {
      const k = key(segs[i * 4], segs[i * 4 + 1]);
      const list = starts.get(k);
      if (list) list.push(i); else starts.set(k, [i]);
    }
    const place = drawnPlacer(bx0, by0, bx1 + 1, by1 + 1), path = new Path2D();
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      let cur = i, p = place(segs[i * 4], segs[i * 4 + 1]);
      path.moveTo(p[0], p[1]);
      for (let guard = 0; guard <= n; guard++) {
        used[cur] = 1;
        const ex = segs[cur * 4 + 2], ey = segs[cur * 4 + 3];
        p = place(ex, ey);
        path.lineTo(p[0], p[1]);
        const list = starts.get(key(ex, ey));
        let next = -1;
        if (list) for (let k = 0; k < list.length; k++) if (!used[list[k]]) { next = list[k]; break; }
        if (next < 0) break;
        cur = next;
      }
      path.closePath();
    }
    return path;
  }
  /* A county's drawn outline (stroke) and area (fill), kept on the county. */
  function provinceDrawn(pr, kind) {
    const cacheKey = kind === 'shape' ? '_drawnShape' : '_drawnOutline';
    if (pr[cacheKey]) return pr[cacheKey];
    const bounds = FB.provinceBounds(pr.id);
    if (!bounds) return null;
    const index = pr.idx + 1;
    const member = function (v) { return v === index; };
    pr[cacheKey] = (kind === 'shape' ? drawnShape : drawnOutline)(member,
      bounds.minX - 1, bounds.minY - 1, bounds.maxX + 1, bounds.maxY + 1);
    return pr[cacheKey];
  }
  FB.provinceShape = function (pid) {
    const w = FB.world, pr = w && w.byId && w.byId[pid];
    return pr && M.shifted() ? provinceDrawn(pr, 'shape') : null;
  };
  /* Fill the drawn area of every county in view that has a color, at a
     zoom where the shift is wider than a pixel or two; colorOf(index)
     gives a CSS color or null. */
  function fillDrawnCounties(ctx, sx, sy, z, colorOf) {
    const w = FB.world, x1 = sx + M.canvas.width / z, y1 = sy + M.canvas.height / z;
    ensureProvinceBounds(w);
    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-sx, -sy);
    for (let i = 0; i < w.provs.length; i++) {
      const pr = w.provs[i], b = pr._bounds;
      if (!b || b.minX > b.maxX || b.maxX + 2 < sx || b.minX - 2 > x1 || b.maxY + 2 < sy || b.minY - 2 > y1) continue;
      const color = colorOf(i);
      if (!color) continue;
      const shape = provinceDrawn(pr, 'shape');
      if (!shape) continue;
      ctx.fillStyle = color;
      ctx.fill(shape);
    }
    ctx.restore();
  }
  M.fillDrawnCounties = fillDrawnCounties;

  /* Smooth variant of the selection outlines for the close-zoom band: the
     same marching-squares midpoint contour the vector border pass draws
     (drawCloseBorders), so the two-tone highlight lies exactly on the crisp
     border line instead of clashing with it as a raster staircase. inside
     maps a grid cell value to membership; out-of-grid cells count as
     outside, so world-edge coastlines still close. Built once per selection,
     not per frame. */
  function traceSmoothOutline(inside, bx0, by0, bx1, by1) {
    const w = FB.world, W = w.W, H = w.H, grid = w.grid;
    const cross = [0, 0, 0, 0, 0, 0, 0, 0];
    function cellIn(x, y) {
      return x >= 0 && y >= 0 && x < W && y < H && !!inside(grid[y * W + x]);
    }
    /* boundary segments only occur in blocks around the member cells, so the
       scan confines itself to their bounding box (a county's box is tiny) */
    const gx0 = Math.max(0, bx0), gx1 = Math.min(W, bx1 + 1);
    const gy0 = Math.max(0, by0), gy1 = Math.min(H, by1 + 1);
    const path = new Path2D();
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const a = cellIn(gx - 1, gy - 1), b = cellIn(gx, gy - 1);
        const c = cellIn(gx - 1, gy), d = cellIn(gx, gy);
        if (a === b && b === c && c === d) continue;
        let n = 0;
        if (a !== b) { cross[0] = gx; cross[1] = gy - 0.5; n = 1; }
        if (c !== d) { cross[n * 2] = gx; cross[n * 2 + 1] = gy + 0.5; n++; }
        if (a !== c) { cross[n * 2] = gx - 0.5; cross[n * 2 + 1] = gy; n++; }
        if (b !== d) { cross[n * 2] = gx + 0.5; cross[n * 2 + 1] = gy; n++; }
        if (n === 2) {
          path.moveTo(cross[0], cross[1]);
          path.lineTo(cross[2], cross[3]);
        } else if (n >= 3) {
          for (let i = 0; i < n; i++) {
            path.moveTo(gx, gy);
            path.lineTo(cross[i * 2], cross[i * 2 + 1]);
          }
        }
      }
    }
    return path;
  }

  /* Province bounds serve every vector outline. Discover all of them in one
     grid pass: the wartime troop overlay may request dozens of previously
     unseen counties in one frame, and scanning the full world once per
     county made the first low-zoom pan needlessly quadratic. The first
     whole paint of the base image notes them on its own pass (paintCells),
     and with map tiles on their worker has usually read the same boxes. */
  function newProvinceBounds(w) {
    return w.provs.map(function (pr) {
      pr._bounds = { minX:w.W, minY:w.H, maxX:-1, maxY:-1 };
      return pr._bounds;
    });
  }
  function widenBounds(bounds, x0, x1, y) {
    if (x0 < bounds.minX) bounds.minX = x0;
    if (x1 > bounds.maxX) bounds.maxX = x1;
    if (y < bounds.minY) bounds.minY = y;
    if (y > bounds.maxY) bounds.maxY = y;
  }
  function ensureProvinceBounds(w) {
    if (w._provinceBoundsReady) return;
    const bounds = newProvinceBounds(w), tiles = FB.mapTiles;
    if (tiles && tiles.countyBox && tiles.countyBox(0)) {
      bounds.forEach(function (b, i) {
        const box = tiles.countyBox(i);
        b.minX = box[0]; b.maxX = box[1]; b.minY = box[2]; b.maxY = box[3];
      });
    } else {
      for (let y = 0; y < w.H; y++) {
        for (let x = 0; x < w.W; x++) {
          const v = w.grid[y * w.W + x];
          if (v) widenBounds(bounds[v - 1], x, x, y);
        }
      }
    }
    w._provinceBoundsReady = true;
  }

  FB.provinceBounds = function (pid) {
    const w = FB.world;
    if (!w || !w.byId || !w.grid) return null;
    const pr = w.byId[pid];
    if (!pr) return null;
    ensureProvinceBounds(w);
    const bounds = pr._bounds;
    return bounds && bounds.minX <= bounds.maxX ? bounds : null;
  };

  FB.provinceOutline = function (pid) {
    const w = FB.world;
    if (!w || !w.byId || !w.grid) return null;
    const pr = w.byId[pid];
    if (!pr) return null;
    // with the edge shift the outline follows the drawn county
    if (M.shifted()) return provinceDrawn(pr, 'outline');
    return provinceSmoothOutline(pr);
  };
  function provinceSmoothOutline(pr) {
    if (pr._outline) return pr._outline;
    const pidx = pr.idx;
    const bounds = FB.provinceBounds(pr.id);
    if (!bounds) return null;
    pr._outline = traceSmoothOutline(
      function (v) { return v === pidx + 1; },
      bounds.minX - 1, bounds.minY - 1,
      bounds.maxX + 1, bounds.maxY + 1
    );
    return pr._outline;
  }

  /* A county-only selection does not need the realm focus raster. Cache the
     crisp path inside the county bounds so travel list taps avoid allocating
     and scanning a world-sized ImageData buffer. */
  function provincePixelOutline(pid) {
    const w = FB.world;
    if (!w || !w.byId || !w.grid) return null;
    const pr = w.byId[pid];
    if (!pr) return null;
    if (pr._pixelOutline) return pr._pixelOutline;
    const bounds = FB.provinceBounds(pid);
    if (!bounds) return null;
    const selectedIndex = pr.idx + 1;
    pr._pixelOutline = tracePixelOutline(function (v) { return v === selectedIndex; }, bounds);
    return pr._pixelOutline;
  }

  /* The cell sides between the members and the rest, inside the bounds of
     the members. */
  function tracePixelOutline(member, bounds) {
    const w = FB.world, W = w.W, H = w.H, grid = w.grid;
    const outline = new Path2D();
    for (let y = bounds.minY; y <= bounds.maxY; y++) {
      for (let x = bounds.minX; x <= bounds.maxX; x++) {
        const k = y * W + x;
        if (!member(grid[k])) continue;
        if (!(x > 0 && member(grid[k - 1]))) {
          outline.moveTo(x, y); outline.lineTo(x, y + 1);
        }
        if (!(x + 1 < W && member(grid[k + 1]))) {
          outline.moveTo(x + 1, y); outline.lineTo(x + 1, y + 1);
        }
        if (!(y > 0 && member(grid[k - W]))) {
          outline.moveTo(x, y); outline.lineTo(x + 1, y);
        }
        if (!(y + 1 < H && member(grid[k + W]))) {
          outline.moveTo(x, y + 1); outline.lineTo(x + 1, y + 1);
        }
      }
    }
    return outline;
  }

  /* ---------- the selected county and its group ----------
     A selection only works out who belongs to the group. The frame that draws
     it builds the rest: the shade over other land, and the one kind of outline
     its zoom uses. Every map refresh selects again, so a selection whose
     county and group are the same keeps what it has. */

  /* The members the shade raster (M.hilite) was painted for, null when it has
     to be painted whole. The raster outlives its selection: the next one
     repaints only the counties that joined or left the group. */
  let shadedMembers = null, shadedTones = null;
  function forgetShade() { shadedMembers = shadedTones = null; }
  /* What lies over a county: 0 nothing, 1 the shade, 2 the tint of an enemy.
     A rebel vassal is an enemy inside the group. */
  function toneOf(i) { return M.enemyMembers && M.enemyMembers[i] ? 2 : M.focusMembers[i] ? 0 : 1; }
  function paintShade() {
    const w = FB.world, W = w.W, H = w.H, grid = w.grid;
    const tones = M.focusMembers.map(function (member, i) { return toneOf(i); });
    const pixels = new Uint32Array(new Uint8Array([0, 0, 0, 0].concat(FOCUS_SHADE, 56, ENEMY_TINT)).buffer);
    let boxes = [], area = 0;
    if (shadedMembers) {
      for (let i = 0; i < tones.length; i++) {
        const b = tones[i] !== shadedTones[i] && FB.provinceBounds(w.provs[i].id);
        if (b) { boxes.push(b); area += (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1); }
      }
    }
    if (!shadedMembers || area > W * H / 2) boxes = [{ minX:0, minY:0, maxX:W - 1, maxY:H - 1 }];
    boxes.forEach(function (b) {
      const img = M.hiliteCtx.createImageData(b.maxX - b.minX + 1, b.maxY - b.minY + 1);
      const px = new Uint32Array(img.data.buffer);
      for (let y = b.minY, o = 0; y <= b.maxY; y++) {
        for (let k = y * W + b.minX, end = y * W + b.maxX; k <= end; k++, o++) {
          const v = grid[k];
          if (v) px[o] = pixels[tones[v - 1]];
        }
      }
      M.hiliteCtx.putImageData(img, b.minX, b.minY);
    });
    shadedMembers = M.focusMembers; shadedTones = tones;
  }

  function groupMember(v) { return !!(v && M.focusMembers[v - 1]); }
  function enemyMember(v) { return !!(v && M.enemyMembers[v - 1]); }
  function forgetEnemies() { M.enemyMembers = M.enemyOutline = M.enemyOutlineSmooth = null; }
  // whether a county's names stand out: no group is lit, or it is in it or at war with it
  M.inFocus = function (i) {
    return !M.focusGroupActive || !!(M.focusMembers && M.focusMembers[i]) || !!(M.enemyMembers && M.enemyMembers[i]);
  };
  function groupBounds(members) {
    const w = FB.world, box = { minX:w.W, minY:w.H, maxX:-1, maxY:-1 };
    members.forEach(function (member, i) {
      const b = member && FB.provinceBounds(w.provs[i].id);
      if (!b) return;
      widenBounds(box, b.minX, b.maxX, b.minY);
      widenBounds(box, b.minX, b.maxX, b.maxY);
    });
    return box.maxX >= 0 ? box : null;
  }
  /* Build the outlines a frame strokes if they are missing: the pixel-edge
     pair, or the smoothed pair of the close-zoom band. */
  function ensureSelectionOutlines(smooth) {
    if (smooth) {
      if (!M.selectedOutlineSmooth) M.selectedOutlineSmooth = FB.provinceOutline(M.selected);
    } else if (!M.selectedOutline) M.selectedOutline = provincePixelOutline(M.selected);
    if (!M.focusGroupActive) return;
    function trace(members, member) {
      const b = groupBounds(members);
      return !b ? null : smooth ? traceSmoothOutline(member, b.minX, b.minY, b.maxX, b.maxY) : tracePixelOutline(member, b);
    }
    const group = smooth ? 'groupOutlineSmooth' : 'groupOutline', enemy = smooth ? 'enemyOutlineSmooth' : 'enemyOutline';
    if (!M[group]) M[group] = trace(M.focusMembers, groupMember);
    if (M.enemyMembers && !M[enemy]) M[enemy] = trace(M.enemyMembers, enemyMember);
  }

  /* ---------- the home border ----------
     The player's home county has its own border, a double line in the colors
     of the home flag, while it is selected and after Center on home. The
     latter lasts until another county is selected or the map is tapped; a
     refresh that selects the same county again keeps it. */
  M.homeBorderShown = function () {
    return !!M.playerProv && (M.homeMarked || M.selected === M.playerProv);
  };
  // ctx is in world units; thinner on the far map, where a county is only a few pixels wide
  function drawHomeBorder(ctx, smooth, shifted) {
    const pr = M.homeBorderShown() ? FB.world.byId[M.playerProv] : null;
    const path = !pr ? null : shifted ? provinceDrawn(pr, 'shape')
      : smooth ? provinceSmoothOutline(pr) : provincePixelOutline(pr.id);
    if (!path) return;
    const look = mapLook.current(), scale = FB.clamp(M.zoom / M.dpr / 2, 0.5, 1);
    strokeFocusPath(ctx, path, look.homeCloth, 6 * scale, M.zoom, look.homePole);
    // the dark line down the middle makes it two lines
    ctx.strokeStyle = look.homePole;
    ctx.lineWidth = 1.8 * scale * M.dpr / M.zoom;
    ctx.stroke(path);
  }

  M.selectProvince = function (provId, highlightColor) {
    if (provId !== M.selected) M.homeMarked = false;
    M.selected = provId;
    M.highlightColor = (typeof highlightColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(highlightColor))
      ? highlightColor.toLowerCase() : null;
    M.focusMembers = null;
    M.focusGroupActive = false;
    forgetEnemies();
    M.groupOutline = null;
    M.groupOutlineSmooth = null;
    M.selectedOutline = provId ? provincePixelOutline(provId) : null;
    M.drawnSelection = null;
    const pr = provId && FB.world.byId[provId];
    M.selectedOutlineSmooth = pr ? provinceSmoothOutline(pr) : null;
    M.request();
  };

  /* The selection outlines along the drawn edges, built when a shifted
     frame first needs them. Both are closed loops: every frame strokes them,
     and the same edges as thousands of separate pieces slow a pan. */
  function drawnSelection() {
    if (M.drawnSelection) return M.drawnSelection;
    const pr = FB.world.byId[M.selected];
    if (!pr) return null;
    function shape(members, member) {
      const b = M.focusGroupActive && members ? groupBounds(members) : null;
      return b ? drawnShape(member, b.minX - 1, b.minY - 1, b.maxX + 1, b.maxY + 1) : null;
    }
    M.drawnSelection = { selected:provinceDrawn(pr, 'shape'), group:shape(M.focusMembers, groupMember),
      enemy:shape(M.enemyMembers, enemyMember) };
    return M.drawnSelection;
  }

  function sameMembers(a, b) {
    return a === b || !!(a && b) && a.length === b.length && a.every(function (member, i) { return member === b[i]; });
  }
  /* enemyOf: optional (pid) => whether the county belongs to an enemy of the
     group; such land is tinted and outlined in red instead of shaded. */
  M.select = function (provId, groupOf, highlightColor, enemyOf) {
    const w = FB.world, pr = provId ? w.byId[provId] : null;
    M.highlightColor = (typeof highlightColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(highlightColor))
      ? highlightColor.toLowerCase() : null;
    if (!groupOf) groupOf = M.ownerOf;
    // realm membership by province index (wastelands and unowned stay out)
    const own = pr && groupOf ? groupOf(provId) : null;
    const active = own != null;
    const members = pr ? w.provs.map(function (p) {
      return active && !p.wasteland && groupOf(p.id) === own;
    }) : null;
    let enemies = active && enemyOf ? w.provs.map(function (p) { return !p.wasteland && !!enemyOf(p.id); }) : null;
    if (enemies && enemies.indexOf(true) < 0) enemies = null;
    const same = !!members && M.selected === provId && M.focusGroupActive === active &&
      sameMembers(members, M.focusMembers) && sameMembers(enemies, M.enemyMembers);
    if (provId !== M.selected) M.homeMarked = false;
    M.selected = provId;
    if (!same) {
      M.focusMembers = members;
      M.focusGroupActive = active;
      forgetEnemies();
      M.enemyMembers = enemies;
      M.groupOutline = null;
      M.selectedOutline = null;
      M.groupOutlineSmooth = null;
      M.selectedOutlineSmooth = null;
      M.drawnSelection = null;
    }
    M.request();
  };

  /* ---------- settlement markers (screen space) ----------
     Runs after the base raster and selection overlay, before county labels,
     armies, campaign objectives, and travelers. Iterates the compiled
     world.sitesRender list once into reusable rank buckets, retaining
     head/authored/province/index order within city > town > village;
     a rejected label keeps its marker and hit target.
     Name labels draw only in the emblem band (zoom >= SITE_Z_DETAIL) — the
     intermediate band shows bare shape markers. Only markers actually drawn
     land in the reused M.visibleSites list. */
  function settlementHitRecord(n) {
    if (M._sitePool.length <= n) M._sitePool.push({ pid:'', index:0, x:0, y:0, hs:0 });
    return M._sitePool[n];
  }

  const settlementDrawBuckets = [[], [], []];
  /* The settlements that may appear in this view, in drawing order. Looking
     through the whole world costs a frame far more than drawing them, so the
     ones in a wider region are kept until the view leaves it. */
  let siteRegion = null;
  function sitesNear(sites, z) {
    const m = 96 * M.dpr / z, w = M.canvas.width / z + m * 2, h = M.canvas.height / z + m * 2;
    const x0 = M.viewX - m, y0 = M.viewY - m, r = siteRegion;
    if (r && r.sites === sites && r.count === sites.length && x0 >= r.x0 && y0 >= r.y0 &&
        x0 + w <= r.x1 && y0 + h <= r.y1 && r.x1 - r.x0 <= w * 4) return r.list;
    const next = { sites:sites, count:sites.length, x0:x0 - w / 2, y0:y0 - h / 2, x1:x0 + w * 1.5, y1:y0 + h * 1.5, list:[] };
    for (const site of sites) {
      if (site.x >= next.x0 && site.x <= next.x1 && site.y >= next.y0 && site.y <= next.y1) next.list.push(site);
    }
    siteRegion = next;
    return next.list;
  }
  let labelRectBins = new Map();
  function binKey(x, y) { return (y + 4096) * 16384 + x + 4096; }
  function indexLabelRect(rect) {
    const size = 64 * M.dpr;
    for (let y = Math.floor(rect[1] / size); y <= Math.floor(rect[3] / size); y++) {
      for (let x = Math.floor(rect[0] / size); x <= Math.floor(rect[2] / size); x++) {
        const key = binKey(x, y), bin = labelRectBins.get(key);
        if (bin) bin.push(rect); else labelRectBins.set(key, [rect]);
      }
    }
  }
  function labelRectBlocked(x0, y0, x1, y1) {
    const size = 64 * M.dpr;
    for (let y = Math.floor(y0 / size); y <= Math.floor(y1 / size); y++) {
      for (let x = Math.floor(x0 / size); x <= Math.floor(x1 / size); x++) {
        const bin = labelRectBins.get(binKey(x, y));
        if (!bin) continue;
        for (let i = 0; i < bin.length; i++) {
          const r = bin[i];
          if (!(x1 < r[0] || x0 > r[2] || y1 < r[1] || y0 > r[3])) return true;
        }
      }
    }
    return false;
  }
  // name labels (js/map_labels.js) also yield to placed settlement labels
  M._settlementLabelBlocked = labelRectBlocked;

  function drawSettlements(ctx, z) {
    const el = M.canvas, dpr = M.dpr, sites = FB.world.sitesRender;
    const detail = z >= SITE_Z_DETAIL, look = mapLook.current();
    const m = -40 * dpr, mw = el.width + 80 * dpr, mh = el.height + 48 * dpr;
    /* the frame-level smoothing rule already applies at these zooms,
       including to the scaled emblem blits */
    ctx.textAlign = 'center';
    for (let rank = 0; rank < 3; rank++) settlementDrawBuckets[rank].length = 0;
    const countyVisibility = {};
    const countyArt = {};
    for (const site of sitesNear(sites, z)) {
      // Most generated sites cannot appear in the intermediate marker band.
      if (!detail && site.index !== 0 && !site.authored) continue;
      const x = (site.x - M.viewX) * z, y = (site.y - M.viewY) * z;
      if (x < m || y < m || x > mw || y > mh) continue;
      if (countyVisibility[site.pid] === undefined) {
        countyVisibility[site.pid] = FB.settlementVisibleCount(FB.state, site.pid);
      }
      if (site.index >= countyVisibility[site.pid]) continue;
      const rank = FB.siteKindRank(FB.state, site);
      if (!detail && site.index !== 0 && rank !== 2) continue;
      settlementDrawBuckets[rank].push(site);
    }
    for (let sweep = 2; sweep >= 0; sweep--) {
      for (const site of settlementDrawBuckets[sweep]) {
        // with the edge shift a settlement stands where the drawn map shows its point
        const at = M.markPoint(site.x, site.y);
        const scrX = (at[0] - M.viewX) * z, scrY = (at[1] - M.viewY) * z;
        const rank = sweep;
        const focused = M.inFocus(site.pidx);
        const u = dpr;
        /* detailed zoom: the site's cached emblem, scaled from its one fixed
           canvas to the current css-pixel size — zooming changes only the
           blit, never the art; below that a shape marker. */
        let half = 0;
        if (detail && FB.siteArt) {
          const scale = rank === 2 ? 1 : (rank === 1 ? 0.9 : 0.8);
          half = Math.round(FB.clamp(z * 1.1, 12, 24) * scale * u);
          if (!countyArt[site.pid]) {
            const culture = FB.countyCulture(FB.state, site.pid);
            countyArt[site.pid] = {
              culture:culture, presentation:FB.siteArtPresentation(culture, FB.state)
            };
          }
          const art = countyArt[site.pid];
          const img = FB.siteArt(rank, site.site, art.culture, FB.state, art.presentation);
          ctx.globalAlpha = focused ? 1 : 0.45;
          ctx.drawImage(img, scrX - half, scrY - half, half * 2, half * 2);
          ctx.globalAlpha = 1;
        }
        if (!half) {
          // shape distinguishes the kind (never color alone)
          ctx.beginPath();
          if (rank === 2) {
            ctx.moveTo(scrX, scrY - 3.8 * u); ctx.lineTo(scrX + 3.8 * u, scrY);
            ctx.lineTo(scrX, scrY + 3.8 * u); ctx.lineTo(scrX - 3.8 * u, scrY);
            ctx.closePath();
          } else if (rank === 1) {
            ctx.rect(scrX - 2.7 * u, scrY - 2.7 * u, 5.4 * u, 5.4 * u);
          } else {
            ctx.arc(scrX, scrY, 2.3 * u, 0, 6.2832);
          }
          ctx.fillStyle = focused ? '#f2e8cf' : 'rgba(242,232,207,0.45)';
          ctx.fill();
          ctx.lineWidth = 1.1 * u;
          ctx.strokeStyle = focused ? 'rgba(24,18,10,0.9)' : 'rgba(24,18,10,0.45)';
          ctx.stroke();
        }
        /* the county head (the county seat) is marked by a red ruled line under
           its name in the emblem band; the bare markers of the intermediate
           band carry no name, so they keep a ring in the same red */
        const seat = site.index === 0;
        if (seat && !detail) {
          ctx.beginPath();
          ctx.arc(scrX, scrY, half ? half + 4.5 * u : (rank === 2 ? 6.5 : 5.5) * u,
            0, 6.2832);
          ctx.lineWidth = (half ? 1.8 : 1.3) * u;
          ctx.strokeStyle = focused ? look.seatLine : look.seatLineDim;
          ctx.stroke();
        }
        if (FB.renderFortBadge) {
          FB.renderFortBadge(ctx, FB.state, site, scrX, scrY, half, dpr);
        }
        const pad = 3.5 * dpr;
        // label, emblem band only: deterministic rectangle rejection in
        // priority order, below the emblem first, above only under pressure
        if (detail) {
          let seatDrawn = false;
          const fs = Math.round(settlementLabelCssPx(rank) * dpr);
          const font = 'bold ' + fs + 'px Georgia';
          // the current name, measured through the label module's bounded width cache
          const name = FB.settlementDisplayName(FB.state, site.pid, site.index);
          let tw;
          if (FB.mapLabels && FB.mapLabels.textWidth) tw = FB.mapLabels.textWidth(ctx, font, name);
          else { ctx.font = font; tw = ctx.measureText(name).width; }
          const lx = scrX;
          const gap = half ? half + 5 * u : (rank === 2 ? 9.5 : 8.5) * dpr;
          for (let pos = 0; pos < 2; pos++) {
            const above = pos === 1;
            const ly = above ? scrY - gap - fs * 0.28 : scrY + gap + fs * 0.72;
            const rx0 = lx - tw / 2 - pad, ry0 = ly - fs - pad;
            const rx1 = lx + tw / 2 + pad, ry1 = ly + pad;
            if (labelRectBlocked(rx0, ry0, rx1, ry1)) continue;
            if (M._labelRects.length <= M._rectCount) M._labelRects.push([0, 0, 0, 0]);
            const rr = M._labelRects[M._rectCount++];
            rr[0] = rx0; rr[1] = ry0; rr[2] = rx1; rr[3] = ry1;
            indexLabelRect(rr);
            // the font is set only for a name that is drawn, and only when the context lacks it
            if (ctx.font !== font) ctx.font = font;
            ctx.lineWidth = look.haloWidth * dpr;
            ctx.strokeStyle = focused ? look.labelHalo : look.labelHaloDim;
            ctx.fillStyle = focused ? look.labelInk : look.labelInkDim;
            ctx.strokeText(name, lx, ly);
            ctx.fillText(name, lx, ly);
            if (seat) {
              ctx.beginPath();
              ctx.moveTo(lx - tw / 2, ly + 3 * dpr); ctx.lineTo(lx + tw / 2, ly + 3 * dpr);
              ctx.lineWidth = 1.3 * dpr;
              ctx.strokeStyle = focused ? look.seatLine : look.seatLineDim;
              ctx.stroke();
              seatDrawn = true;
            }
            break;
          }
          /* a seat whose name found no room keeps a short red rule under its emblem */
          if (seat && !seatDrawn) {
            const run = (half || 6 * dpr) * 0.8, ry = scrY + (half || 6 * dpr) + 4 * dpr;
            ctx.beginPath();
            ctx.moveTo(scrX - run, ry); ctx.lineTo(scrX + run, ry);
            ctx.lineWidth = 1.5 * dpr;
            ctx.strokeStyle = focused ? look.seatLine : look.seatLineDim;
            ctx.stroke();
          }
        }
        /* a drawn emblem itself blocks later settlement and county labels, so
           a dense cluster stays legible instead of stacking text over art */
        if (half) {
          if (M._labelRects.length <= M._rectCount) M._labelRects.push([0, 0, 0, 0]);
          const ir = M._labelRects[M._rectCount++];
          ir[0] = scrX - half - pad; ir[1] = scrY - half - pad;
          ir[2] = scrX + half + pad; ir[3] = scrY + half + pad;
          indexLabelRect(ir);
        }
        const hit = settlementHitRecord(M.visibleSites.length);
        hit.pid = site.pid; hit.index = site.index; hit.x = scrX; hit.y = scrY;
        hit.hs = half;
        M.visibleSites.push(hit);
      }
    }
  }

  /* New county colors with the same owners, borders and names. late: they may
     show a moment later, so a resting view keeps its picture until they are
     painted; otherwise, as for another map mode, the next frame shows them. */
  M.recolor = function (late) {
    if (!M.canvas || !FB.world) return;
    if (!late && ground && ground.use === 'rest') ground = null;
    if (FB.mapTiles && FB.mapTiles.dropsWorldCanvases()) FB.mapTiles.ownershipChanged();
    else M.buildBase();
    M.request();
  };

  /* ---------- render loop ---------- */
  /* Place names or their size changed: measure the labels again and draw once. M.request
     joins the changes of one frame, and of a whole fast-forward burst. */
  M.relabel = function () {
    const caches = M.dejureBorderCache || {};
    Object.keys(caches).forEach(function (mode) { if (caches[mode]) caches[mode].labelLayout = null; });
    if (FB.mapLabels) FB.mapLabels.invalidate();
    M.request();
  };
  M.request = function () {
    if (!M.canvas || !FB.world) return;
    if (FB.game && FB.game.fastForwarding) {
      M._fastForwardRenderPending = true;
      return;
    }
    if (M._raf) return;
    M._raf = requestAnimationFrame(function (at) {
      M._raf = null;
      stepGlide(at);
      if (FB.game && FB.game.fastForwarding) {
        M._fastForwardRenderPending = true;
        return;
      }
      /* an animation frame: the tile path may draw a moving view in its
         cheaper way (a direct call to render always draws in full) */
      M.inFrame = true;
      try {
        if (FB.loadTiming) FB.loadTiming.measure('Render map',M.render,M);
        else M.render();
      } finally { M.inFrame = false; }
    });
  };
  M.flushFastForwardRender = function () {
    if (!M._fastForwardRenderPending) return;
    M._fastForwardRenderPending = false;
    M.request();
  };

  function clampView() {
    const el = M.canvas;
    const vw = el.width / M.zoom, vh = el.height / M.zoom;
    const mar = 120 / M.zoom;
    function axis(value, viewport, worldSize) {
      const min = -mar - viewport * 0.2;
      const max = worldSize + mar - viewport * 0.8;
      /* At minimum zoom a tall or narrow mobile viewport can see more than
         the permitted map span on one axis. Reversed clamp bounds make small
         drags flip between their two distant endpoints; pin that surplus
         axis to the centered midpoint instead. */
      return min <= max ? FB.clamp(value, min, max) : (min + max) / 2;
    }
    M.viewX = axis(M.viewX, vw, FB.world.W);
    M.viewY = axis(M.viewY, vh, FB.world.H);
  }

  /* How far the flat close-zoom image covers the other one at a zoom. */
  function flatShare(z) { return z >= SITE_Z_MID ? FB.clamp((z - SITE_Z_MID) / 2, 0, 1) : 0; }
  /* Without tiles: the world image of the zoom, magnified. */
  function drawSimpleBackdrop(ctx, sx, sy, z, flatA) {
    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-sx, -sy);
    if (flatA >= 1) {
      ctx.drawImage(M.baseFlat, 0, 0);
    } else {
      ctx.drawImage(M.base, 0, 0);
      if (flatA > 0) {
        ctx.globalAlpha = flatA;
        ctx.drawImage(M.baseFlat, 0, 0);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  M.render = function () {
    const ctx = M.ctx, el = M.canvas;
    if (!el || !FB.world || !el.width) return;
    M.frameCount++;
    // tiles that cannot go on (js/map_tiles.js): this frame already draws Simple
    if (FB.mapTiles && FB.mapTiles.settle()) M.buildBase();
    // a new season or changed resources, noticed here and prepared between frames
    if (FB.mapOverlays) FB.mapOverlays.frame();
    const tiled = !!(FB.mapTiles && FB.mapTiles.active());
    /* close zoom cross-fades the noisy base raster into its flat sibling —
       one solid tone per county with no baked borders — so emblems and
       labels sit on a clean wash, and the crisp county structure comes from
       the anti-aliased vector border pass rather than blurred raster
       blocks; ordinary zooms keep the crisp pixel raster */
    const z = M.zoom;
    const sx = M.viewX, sy = M.viewY;
    const flatA = flatShare(z);
    ctx.imageSmoothingEnabled = flatA > 0 ? true : z < 2;
    /* a frame whose view differs from the last one strokes its border
       lines straight onto the map instead of caching them for still frames */
    const last = M._lastFrameView;
    M.viewMoved = !!M.inFrame && (!last || last.x !== sx || last.y !== sy || last.z !== z ||
      last.width !== el.width || last.height !== el.height);
    M._lastFrameView = { x:sx, y:sy, z:z, width:el.width, height:el.height };
    const shifted = tiled && M.shifted();
    // where the ground is kept, only what a pan uncovered and what changed is drawn
    const use = groundUse(last, z, flatA, tiled), kept = !!use && drawGround(ctx, sx, sy, z, flatA, tiled, use);
    if (!kept && !firstAtRest() && !(use && building)) dropGround();
    if (!kept && tiled) {
      // Map detail set to Full: copies finished tiles only, with the void beyond the world
      if (!FB.mapTiles.draw(ctx, sx, sy, z, flatA, false, !!use)) { M._lastFrameView = last; M.render(); return; }
    } else if (!kept) {
      ctx.fillStyle = mapLook.current().seaVoid;
      ctx.fillRect(0, 0, el.width, el.height);
      drawSimpleBackdrop(ctx, sx, sy, z, flatA);
    }
    if (!kept && flatA > 0) drawCloseBorders(ctx, sx, sy, z, flatA);
    if (flatA > 0) drawMarketOverlay(ctx, sx, sy, z);
    // the hilite canvas is fully transparent with nothing selected — skip
    // the world-sized blit on the common (pan/march) frames
    if (M.selected) {
      /* with the edge shift, counties outside the focus group are shaded
         along their drawn edges where the shift spans more than a pixel or
         two; at lower zooms the shade raster sits within the outline */
      const drawnShade = shifted && M.focusGroupActive && z >= SHIFT_FILL_Z && M.focusMembers;
      if (drawnShade) {
        const tints = [null, FOCUS_SHADE_CSS, ENEMY_TINT_CSS];
        fillDrawnCounties(ctx, sx, sy, z, function (i) { return tints[toneOf(i)]; });
      }
      ctx.save();
      ctx.scale(M.zoom, M.zoom);
      ctx.translate(-sx, -sy);
      if (M.focusGroupActive && !drawnShade) {
        if (shadedMembers !== M.focusMembers) paintShade();
        ctx.drawImage(M.hilite, 0, 0);
      }
      const focusColor = M.focusColor();
      /* close zoom strokes the smoothed contours so the highlight lies
         exactly on the vector border lines; lower zooms keep the crisp
         pixel-edge outlines that match the unsmoothed raster; with the
         edge shift both follow the drawn edges */
      const smooth = flatA > 0;
      const drawn = shifted ? drawnSelection() : null;
      if (!drawn) ensureSelectionOutlines(smooth);
      strokeFocusPath(ctx, drawn ? drawn.group : smooth ? M.groupOutlineSmooth : M.groupOutline,
        focusColor, 1.35, M.zoom);
      // above the group's own outline: where the two realms meet, the border is red
      strokeFocusPath(ctx, drawn ? drawn.enemy : smooth ? M.enemyOutlineSmooth : M.enemyOutline,
        ENEMY_COLOR, 2.4, M.zoom, ENEMY_UNDER);
      strokeFocusPath(ctx, drawn ? drawn.selected : smooth ? M.selectedOutlineSmooth : M.selectedOutline,
        lighterFocusColor(focusColor), 2, M.zoom);
      ctx.restore();
    }
    // above the selection's lines, and also with nothing selected
    if (M.homeBorderShown()) {
      ctx.save();
      ctx.scale(z, z);
      ctx.translate(-sx, -sy);
      drawHomeBorder(ctx, flatA > 0, shifted);
      ctx.restore();
    }

    drawDejureBorders(ctx, sx, sy, z);

    /* labels & markers in screen space; with the edge shift a grid point
       goes where the drawn map shows it (below SHIFT_MARK_Z the shift is
       under a pixel and markers stay put) */
    const markShift = shifted && z >= SHIFT_MARK_Z;
    function toScreen(wx, wy) {
      if (markShift) { const p = drawnMark(wx, wy); wx = p[0]; wy = p[1]; }
      return [(wx - sx) * z, (wy - sy) * z];
    }
    M.markShift = markShift;

    // settlement markers & labels run ahead of county labels so a
    // detailed-zoom county label yields to a placed settlement label
    M.visibleSites.length = 0;
    M._rectCount = 0;
    labelRectBins = new Map();
    if (FB.world.sitesRender && z >= SITE_Z_MID) drawSettlements(ctx, z);

    /* realm names (or de jure title names under a de jure filter), then
       capitals, then counties by size: js/map_labels.js drops a name that
       does not fit rather than stacking it */
    const titleLabels = dejureLabelLayout(ctx, sx, sy, z);
    // names step aside for resource icons; weather signs take the room names leave
    if (FB.mapOverlays) FB.mapOverlays.placeIcons(sx, sy, z);
    if (FB.mapLabels) FB.mapLabels.draw(ctx, sx, sy, z, titleLabels);
    if (FB.mapOverlays) FB.mapOverlays.over(ctx, sx, sy, z);
    // holy war objectives and temporary occupations sit beneath hosts
    if (FB.state && FB.renderGreatHolyWar) {
      FB.renderGreatHolyWar(ctx, toScreen, z, M.dpr);
    }
    // field armies (hosts on the march, battle markers)
    if (FB.state && FB.renderArmies) FB.renderArmies(ctx, toScreen, z, M.dpr);
    // overland journeys: valid destination rings, route, and traveler
    if (FB.state && FB.renderTravel) FB.renderTravel(ctx, toScreen, z, M.dpr);
    M.visibleEvents.length = 0;
    if (FB.state && M.eventsOverlay && FB.tournaments && FB.systemEnabled(FB.state, 'tournaments')) {
      const clusters = {};
      FB.tournaments.active(FB.state).forEach(function (event) {
        const group = FB.world.sitesByProv[event.provinceId];
        const site = group && group.list[event.settlement];
        if (!site) return;
        const point = toScreen(site.x, site.y);
        if (point[0] < 0 || point[1] < 0 || point[0] > M.canvas.width || point[1] > M.canvas.height) return;
        const key = z >= SITE_Z_DETAIL ? event.id : Math.floor(point[0] / (48 * M.dpr)) + ':' + Math.floor(point[1] / (48 * M.dpr));
        const cluster = clusters[key] || (clusters[key] = { x:point[0], y:point[1], ids:[] });
        cluster.ids.push(event.id);
      });
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + (12 * M.dpr) + 'px sans-serif';
      Object.keys(clusters).forEach(function (key) {
        const c = clusters[key]; M.visibleEvents.push(c);
        ctx.beginPath(); ctx.arc(c.x, c.y, 12 * M.dpr, 0, Math.PI * 2);
        ctx.fillStyle = '#ecd292'; ctx.fill(); ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 2 * M.dpr; ctx.stroke();
        ctx.fillStyle = '#20160c'; ctx.fillText(c.ids.length > 1 ? String(c.ids.length) : '⚑', c.x, c.y);
      });
      ctx.restore();
    }
    // raiding expedition map overlay: reachable targets and selected target route
    if (FB.state && FB.renderRaidOverlay) FB.renderRaidOverlay(ctx, toScreen, z, M.dpr);
    // war declaration map overlay: available objectives and selected conquest
    if (FB.state && FB.renderWarTargetOverlay) {
      FB.renderWarTargetOverlay(ctx, toScreen, z, M.dpr);
    }
    if (M.marketGood && FB.state && FB.renderMarketRoutes) {
      FB.renderMarketRoutes(ctx, M.marketGood, toScreen, z, M.dpr);
    }

    // player home marker
    if (M.playerProv) {
      const pr = FB.world.byId[M.playerProv];
      if (pr) {
        const s = toScreen(pr.cx, pr.cy);
        drawHomeFlag(ctx, s[0], s[1] + HOME_FLAG_DROP * M.dpr, M.dpr);
      }
    }
    /* The weather lies in elements above this canvas and moves with it in the
       same frame. Last, since a changed style makes the next font set on a
       canvas work out the styles of the page in the middle of the frame. */
    if (FB.mapOverlays) FB.mapOverlays.placeLayers(sx, sy, z);
  };

  /* The home flag: a pole with a swallow-tailed cloth, drawn as paths so it
     needs no image. Its pole foot sits HOME_FLAG_DROP css px below the county
     centre; M.homeFlagBox gives the screen rectangle names keep clear of. */
  const HOME_FLAG_DROP = 4;
  M.homeFlagBox = function (x, y, dpr) {
    const base = y + HOME_FLAG_DROP * dpr;
    return [x - 3 * dpr, base - 26 * dpr, x + 19 * dpr, base + 3 * dpr];
  };
  function drawHomeFlag(ctx, x, y, u) {
    const look = mapLook.current();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24);
    ctx.lineWidth = 4; ctx.strokeStyle = look.homePole; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(17, -24); ctx.lineTo(12.5, -18.5); ctx.lineTo(17, -13); ctx.lineTo(0, -13);
    ctx.closePath();
    ctx.fillStyle = look.homeCloth; ctx.fill();
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -23);
    ctx.lineWidth = 1.6; ctx.strokeStyle = look.homeEdge; ctx.stroke();
    ctx.restore();
  }

  /* ---------- input ---------- */
  function ptr(e) {
    const r = M.canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * M.dpr, (e.clientY - r.top) * M.dpr];
  }
  function onDown(e) {
    M.canvas.setPointerCapture(e.pointerId);
    const p = ptr(e);
    M.pointers[e.pointerId] = p;
    stopGlide(); // what is pressed is what is seen
    const keys = Object.keys(M.pointers);
    if (keys.length === 1) { M.downX = p[0]; M.downY = p[1]; M.moved = false; }
    else if (keys.length === 2) {
      const a = M.pointers[keys[0]], b = M.pointers[keys[1]];
      M.pinchD = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    e.preventDefault();
  }
  function onMove(e) {
    if (!(e.pointerId in M.pointers)) return;
    const p = ptr(e);
    const keys = Object.keys(M.pointers);
    if (keys.length === 1) {
      const old = M.pointers[e.pointerId];
      const dx = p[0] - old[0], dy = p[1] - old[1];
      if (Math.abs(p[0] - M.downX) + Math.abs(p[1] - M.downY) > 8 * M.dpr) M.moved = true;
      M.viewX -= dx / M.zoom; M.viewY -= dy / M.zoom;
      clampView(); M.request();
    } else if (keys.length === 2) {
      M.pointers[e.pointerId] = p;
      const a = M.pointers[keys[0]], b = M.pointers[keys[1]];
      const nd = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (M.pinchD > 0 && nd > 0) {
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        zoomAt(mid[0], mid[1], nd / M.pinchD);
      }
      M.pinchD = nd;
      M.moved = true;
    }
    M.pointers[e.pointerId] = p;
    e.preventDefault();
  }
  /* Settlement hit-testing scans only the markers drawn on the last frame,
     in screen space, on pointer release. Overlaps resolve by nearest center,
     then render priority (list order: kind, head, authored, province/index).
     The named radii are a floor: a detailed-zoom emblem covers its own
     half-size, so tapping the visible art always hits. */
  function hitSite(px, py, pointerType) {
    const base = (pointerType === 'mouse' ? SITE_HIT_MOUSE : SITE_HIT_TOUCH) * M.dpr;
    let best = null, bd = Infinity;
    for (const s of M.visibleSites) {
      const r = Math.max(base, (s.hs || 0) + 2 * M.dpr);
      const dx = s.x - px, dy = s.y - py;
      const d = dx * dx + dy * dy;
      if (d <= r * r && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function onUp(e) {
    const wasSingle = Object.keys(M.pointers).length === 1;
    delete M.pointers[e.pointerId];
    M.pinchD = 0;
    flushUiAfterMapInteraction();
    // an aborted gesture (notification shade, incoming call) is not a tap
    if (e.type === 'pointercancel') return;
    if (wasSingle && !M.moved) {
      const p = ptr(e);
      if (M.eventsOverlay && FB.ui && FB.ui.showGames) {
        const hit = M.visibleEvents.filter(function (v) {
          const dx = v.x - p[0], dy = v.y - p[1];
          return dx * dx + dy * dy <= Math.pow(18 * M.dpr, 2);
        })[0];
        if (hit) {
          if (hit.ids.length === 1) FB.ui.showTournament(hit.ids[0]);
          else FB.ui.showGames('upcoming', false, hit.ids);
          return;
        }
      }
      const wx = M.viewX + p[0] / M.zoom, wy = M.viewY + p[1] / M.zoom;
      // the county drawn under the tap, through the edge shift when tiles are on
      const pr = M.countyAt(wx, wy);
      const site = hitSite(p[0], p[1], e.pointerType);
      // markers on the grid are placed through the same shift
      const g = M.markShift ? M.gridPoint(wx, wy) : [wx, wy];
      if (M.homeMarked) { M.homeMarked = false; M.request(); }
      if (M.onTap) M.onTap(pr, g[0], g[1], site);
    }
  }
  /* How many steps of WHEEL_STEP a wheel event zooms, positive to zoom in. A
     mouse notch is about WHEEL_PX pixels or three lines; a touchpad sends many
     events of a few pixels, which count in proportion. A touchpad pinch arrives
     as a wheel with ctrlKey and much smaller numbers. Sideways scrolling is no
     zoom. */
  const WHEEL_STEP = 1.18, WHEEL_PX = 100, WHEEL_LINES = 3, WHEEL_MOST = 3, WHEEL_PINCH = 10;
  function wheelSteps(e) {
    // the unit is read before the amount: a browser may convert it otherwise
    const mode = e.deltaMode, notch = mode === 1 ? WHEEL_LINES : mode === 2 ? 1 : WHEEL_PX;
    const steps = -(e.deltaY || 0) / notch;
    return e.ctrlKey ? FB.clamp(steps * WHEEL_PINCH, -1, 1) : FB.clamp(steps, -WHEEL_MOST, WHEEL_MOST);
  }
  /* The player's own pace for those steps (Settings, Scroll zoom speed), 1 for
     the normal one. */
  M.SCROLL_ZOOM_MIN = 0.25; M.SCROLL_ZOOM_MAX = 3;
  M.scrollZoomSpeed = function () {
    const prefs = FB.game && FB.game.uiPrefs, speed = prefs && prefs.scrollZoomSpeed;
    return typeof speed === 'number' && isFinite(speed) ? FB.clamp(speed, M.SCROLL_ZOOM_MIN, M.SCROLL_ZOOM_MAX) : 1;
  };
  function onWheel(e) {
    e.preventDefault();
    const steps = wheelSteps(e) * M.scrollZoomSpeed();
    if (!steps) return;
    M.wheelActive = true;
    if (M.wheelTimer !== null) window.clearTimeout(M.wheelTimer);
    M.wheelTimer = window.setTimeout(function () {
      M.wheelTimer = null;
      M.wheelActive = false;
      flushUiAfterMapInteraction();
    }, 120);
    const p = ptr(e);
    glideTo(p[0], p[1], Math.pow(WHEEL_STEP, steps));
  }
  /* Another zoom, with the land under one point of the canvas kept there. */
  function setZoom(px, py, zoom) {
    const wx = M.viewX + px / M.zoom, wy = M.viewY + py / M.zoom;
    // the tile path stretches the tiles it has until the zoom is still
    M.zoomedAt = clock();
    M.zoom = FB.clamp(zoom, M.minZoom, M.maxZoom);
    M.viewX = wx - px / M.zoom;
    M.viewY = wy - py / M.zoom;
    clampView();
  }
  // at once: a pinch follows the fingers
  function zoomAt(px, py, factor) {
    stopGlide();
    setZoom(px, py, M.zoom * factor);
    M.request();
  }

  /* ---------- the gliding zoom ----------
     The wheel, the zoom buttons and the zoom keys set the zoom the map is to
     reach, and the animation frames take it there around the same point of the
     canvas: each goes a share of the way that depends on the time since the last
     one, so a slow frame goes further instead of arriving later. Another step
     moves the target. M.zoom is always the zoom drawn. */
  const GLIDE_MS = 45;      // nine tenths of the way take about 2.3 times as long
  const GLIDE_FIRST_MS = 8; // the first frame already moves
  const GLIDE_END = 0.004;  // of the logarithm: nearer than this it has arrived
  const calm = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function glideTo(px, py, factor) {
    if (!M.canvas || !FB.world) return;
    const zoom = FB.clamp((glide ? glide.zoom : M.zoom) * factor, M.minZoom, M.maxZoom);
    // a skip draws no frames to glide in
    if ((calm && calm.matches) || (FB.game && FB.game.fastForwarding)) {
      stopGlide();
      setZoom(px, py, zoom);
    } else glide = { zoom:zoom, px:px, py:py, at:glide ? glide.at : clock() - GLIDE_FIRST_MS };
    M.request();
  }
  /* Move the view for the frame of this time, and ask for the next one. */
  function stepGlide(at) {
    const g = glide;
    if (!g) return;
    const way = Math.log(g.zoom / M.zoom), left = way * Math.exp(-Math.max(0, at - g.at) / GLIDE_MS);
    g.at = Math.max(g.at, at);
    if (Math.abs(left) < GLIDE_END || (FB.game && FB.game.fastForwarding)) {
      stopGlide();
      setZoom(g.px, g.py, g.zoom);
    } else {
      setZoom(g.px, g.py, M.zoom * Math.exp(way - left));
      M.request();
    }
  }
  /* Leave the zoom where it is. The panels that waited for it are refreshed in
     a task of their own, not in the frame that ends it. */
  function stopGlide() {
    if (!glide) return;
    glide = null;
    window.setTimeout(flushUiAfterMapInteraction, 0);
  }
  M.zoomIn = function () { zoomAt(M.canvas.width / 2, M.canvas.height / 2, 1.35); };
  M.zoomOut = function () { zoomAt(M.canvas.width / 2, M.canvas.height / 2, 1 / 1.35); };
  // the same for a button or a key: the map glides there
  M.glideIn = function () { glideTo(M.canvas.width / 2, M.canvas.height / 2, 1.35); };
  M.glideOut = function () { glideTo(M.canvas.width / 2, M.canvas.height / 2, 1 / 1.35); };
  M.panBy = function (dx, dy) {
    M.viewX += dx / M.zoom; M.viewY += dy / M.zoom;
    clampView(); M.request();
  };
})();
