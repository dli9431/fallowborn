'use strict';
const fs = require('fs');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/map_tiles.js', 'js/map_paint.js', 'js/map_labels.js', 'js/ui_misc.js'
]);
const { test, expect } = require('../support/fixture');
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, summarize } = require('../support/game/map-performance');

/* Opt-in diagnostic (FB_MAP_OWNERSHIP=1), never acceptance evidence: where the
   time goes when counties change hands. Each arm draws the same changes of the
   same campaign in its own page; only the page is altered, never a game file:
     S    the map without tiles, as it is
     F    the map with tiles, as it is
     FN   tiles, with no tile painted until a rapid series is over
     FQ   tiles, with one redraw once the last tile in view is painted,
          instead of one redraw after every painting task that finished a tile
     FB   tiles, with the close-zoom border geometry kept between changes and
          chained into runs, and the troop outlines chained at far zoom
     FBQ  FB and FQ together
   Workloads: a rapid series of seven changes two frames apart (the cadence of
   the phone page), single changes followed to rest, changes of nothing, with
   a county selected, spread over the world and of half the world, and a pan.
   A rapid sample runs from one frame time to another, so the frame that draws
   a change is counted in the next sample; the event log tells them apart. */
test.skip(process.env.FB_MAP_OWNERSHIP !== '1', 'Set FB_MAP_OWNERSHIP=1 to follow ownership changes on the map.');

const CENTER = 'ravenna', COUNTIES = 12, SERIES = 4, CHANGES = 7;
const ARMS = {
  S:'no tiles as it is',
  F:'tiles as it is',
  FN:'tiles not painted during a series',
  FQ:'tiles with one redraw when the view is painted',
  FB:'tiles with kept and chained borders',
  FBQ:'tiles with kept borders and one redraw'
};

/* Runs in the page: hooks, staged counties and the arm. */
async function prepareProbe(input) {
  const M = FB.map, T = FB.mapTiles, L = FB.mapLabels, s = FB.state, w = FB.world, arm = input.arm;
  const tiles = arm !== 'S', keepBorders = arm.indexOf('FB') === 0, oneRedraw = arm.charAt(arm.length - 1) === 'Q';
  const P = window.ownershipProbe = { arm:arm, log:[], tasks:[], frames:[], hold:false, held:[], inSlice:false,
    redrawOwed:false, requests:0, redrawsSaved:0, logging:false };
  const clock = function () { return performance.now(); };
  P.round = function (value) { return Math.round(value * 100) / 100; };
  P.frame = function () { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); };
  P.sleep = function (ms) { return new Promise(function (resolve) { nativeTimeout.call(window, resolve, ms); }); };
  const nativeTimeout = window.setTimeout;
  function note(kind, at, extra) {
    const row = { kind:kind, at:at, ms:clock() - at };
    if (extra) Object.keys(extra).forEach(function (key) { row[key] = extra[key]; });
    if (P.logging) P.log.push(row);
    return row;
  }

  FB.game.setPaused(true);
  if (FB.selectArmy) FB.selectArmy(null);
  if (T.active() !== tiles) T.setEnabled(tiles);

  /* ---- timers: the tile painting tasks and the realm name search ---- */
  window.setTimeout = function (fn, ms) {
    if (typeof fn !== 'function') return nativeTimeout.apply(window, arguments);
    const slice = fn.name === 'slice';
    return nativeTimeout.call(window, function run() {
      if (slice && P.hold) { P.held.push(run); return; }
      const at = clock(), searches = L.stats.placements;
      if (slice) P.inSlice = true;
      try { fn(); } finally {
        P.inSlice = false;
        const kind = slice ? 'slice' : L.stats.placements > searches ? 'names' : 'timer';
        if (kind !== 'timer' || clock() - at > 1) note(kind, at);
      }
      if (slice) P.flushRedraw();
    }, ms);
  };
  P.release = function () {
    P.hold = false;
    P.held.splice(0).forEach(function (run) { nativeTimeout.call(window, run, 0); });
  };

  /* ---- redraw requests ---- */
  const request = M.request;
  P.viewPainted = function () { return T.visibleKeys().every(function (key) { return T.has(key); }); };
  P.flushRedraw = function () {
    // a tile the memory cap refuses never finishes, so rest ends the wait too
    if (P.redrawOwed && (P.viewPainted() || T.idle())) { P.redrawOwed = false; request.call(M); }
  };
  M.request = function () {
    P.requests++;
    if (oneRedraw && P.inSlice && T.active()) {
      if (P.redrawOwed) P.redrawsSaved++;
      P.redrawOwed = true;
      return;
    }
    return request.apply(M, arguments);
  };

  /* ---- the rebuild ---- */
  const part = { names:0, layers:0, low:0, lowAt:0 };
  const build = M.buildBase, select = M.select, layers = M.countyLayers;
  M.countyLayers = function () {
    const at = clock();
    try { return layers.apply(this, arguments); } finally { part.layers += clock() - at; }
  };
  const proto = CanvasRenderingContext2D.prototype, createData = proto.createImageData, putData = proto.putImageData;
  const LW = Math.ceil(w.W / 2), LH = Math.ceil(w.H / 2);
  proto.createImageData = function (a, b) {
    if (a === LW && b === LH) part.lowAt = clock();
    return createData.apply(this, arguments);
  };
  proto.putImageData = function (data) {
    const out = putData.apply(this, arguments);
    if (part.lowAt && data.width === LW && data.height === LH) { part.low += clock() - part.lowAt; part.lowAt = 0; }
    return out;
  };
  M.buildBase = function () {
    const at = clock();
    part.layers = 0; part.low = 0;
    try { return build.apply(this, arguments); } finally {
      const change = T.active() ? T.stats.change : null;
      note('build', at, { layers:part.layers, low:part.low,
        change:change ? [change.counties, change.kept, change.stale] : null });
    }
  };
  M.select = function () {
    const at = clock();
    try { return select.apply(this, arguments); } finally { if (M.selected) note('select', at); }
  };

  /* ---- the frame, by its parts ---- */
  const stamp = { tiles:0, tilesEnd:0, sites:0, names:0, namesEnd:0, armies:0 };
  let drawing = false, sitesValue = w.sitesRender;
  Object.defineProperty(w, 'sitesRender', { configurable:true, enumerable:true,
    get:function () { if (drawing && !stamp.sites) stamp.sites = clock(); return sitesValue; },
    set:function (value) { sitesValue = value; } });
  const tileDraw = T.draw, nameDraw = L.draw, armies = FB.renderArmies;
  T.draw = function () {
    stamp.tiles = clock();
    try { return tileDraw.apply(this, arguments); } finally { stamp.tilesEnd = clock(); }
  };
  L.draw = function () {
    stamp.names = clock();
    try { return nameDraw.apply(this, arguments); } finally { stamp.namesEnd = clock(); }
  };
  FB.renderArmies = function () {
    const at = clock();
    try { return armies.apply(this, arguments); } finally { stamp.armies += clock() - at; }
  };

  /* ---- kept borders: the drawn edges of a border tile, chained into runs
     between the same two counties once, and sorted by strength again after
     every change ---- */
  const SIZE = 64, kept = { world:w, tiles:{}, canvas:null, ctx:null, builtMs:0, built:0, sortedMs:0 };
  P.kept = kept;
  function runsOf(tx, ty) {
    const W = w.W, H = w.H, grid = w.grid, at = clock();
    const gx0 = Math.max(1, tx * SIZE), gy0 = Math.max(1, ty * SIZE);
    const gx1 = Math.min(W - 1, (tx + 1) * SIZE - 1), gy1 = Math.min(H - 1, (ty + 1) * SIZE - 1);
    const pairs = new Map();
    function cell(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? 0 : grid[y * W + x]; }
    function edge(x0, y0, x1, y1, u, v) {
      const lo = Math.min(u, v), hi = Math.max(u, v), key = lo * 65536 + hi;
      let list = pairs.get(key);
      if (!list) { list = { u:lo, v:hi, segs:[] }; pairs.set(key, list); }
      list.segs.push([x0, y0, x1, y1]);
    }
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const a = cell(gx - 1, gy - 1), b = cell(gx, gy - 1), c = cell(gx - 1, gy), d = cell(gx, gy);
        if (a === b && b === c && c === d) continue;
        if (a && b && c && d) {
          if (b === c && c === d) { edge(gx, gy - 0.5, gx - 0.5, gy, a, b); continue; }
          if (a === c && c === d) { edge(gx, gy - 0.5, gx + 0.5, gy, b, a); continue; }
          if (a === b && b === d) { edge(gx - 0.5, gy, gx, gy + 0.5, c, a); continue; }
          if (a === b && b === c) { edge(gx + 0.5, gy, gx, gy + 0.5, d, a); continue; }
        }
        if (a !== b) edge(gx, gy, gx, gy - 0.5, a, b);
        if (c !== d) edge(gx, gy, gx, gy + 0.5, c, d);
        if (a !== c) edge(gx, gy, gx - 0.5, gy, a, c);
        if (b !== d) edge(gx, gy, gx + 0.5, gy, b, d);
      }
    }
    const block = FB.mapPaint.shiftBlock(gx0 - 2, gy0 - 2, gx1 - gx0 + 5, gy1 - gy0 + 5), placed = new Map();
    function place(x, y) {
      const key = x * 2 * 65536 + y * 2;
      let p = placed.get(key);
      if (!p) { p = block.point(x, y, [0, 0]); placed.set(key, p); }
      return p;
    }
    const runs = [];
    let segments = 0;
    pairs.forEach(function (pair) {
      const ends = new Map(), used = new Uint8Array(pair.segs.length);
      const keyOf = function (x, y) { return x * 2 * 65536 + y * 2; };
      pair.segs.forEach(function (q, i) {
        [keyOf(q[0], q[1]), keyOf(q[2], q[3])].forEach(function (k) {
          if (ends.has(k)) ends.get(k).push(i); else ends.set(k, [i]);
        });
      });
      function walk(i, fromStart) {
        const points = [], q = pair.segs[i];
        let x = fromStart ? q[0] : q[2], y = fromStart ? q[1] : q[3];
        points.push(place(x, y));
        while (i >= 0) {
          used[i] = 1; segments++;
          const r = pair.segs[i], atStart = r[0] === x && r[1] === y;
          x = atStart ? r[2] : r[0]; y = atStart ? r[3] : r[1];
          points.push(place(x, y));
          const next = ends.get(keyOf(x, y)).filter(function (k) { return !used[k]; });
          i = next.length ? next[0] : -1;
        }
        runs.push({ u:pair.u, v:pair.v, points:points });
      }
      // open runs from their ends first, then the closed ones
      pair.segs.forEach(function (q, i) {
        if (used[i]) return;
        if (ends.get(keyOf(q[0], q[1])).length === 1) walk(i, true);
        else if (ends.get(keyOf(q[2], q[3])).length === 1) walk(i, false);
      });
      pair.segs.forEach(function (q, i) { if (!used[i]) walk(i, true); });
    });
    kept.builtMs += clock() - at; kept.built++;
    return { runs:runs, segments:segments };
  }
  P.keptPaths = function (tx, ty, keys) {
    const id = tx + ':' + ty, tile = kept.tiles[id] || (kept.tiles[id] = runsOf(tx, ty));
    const owners = keys[0], holders = keys[1], paths = [new Path2D(), new Path2D(), new Path2D()];
    tile.runs.forEach(function (run) {
      const u = run.u, v = run.v;
      const cls = !u || !v ? 2 : holders[u - 1] === holders[v - 1] ? 0 : owners[u - 1] === owners[v - 1] ? 1 : 2;
      const path = paths[cls], points = run.points;
      path.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) path.lineTo(points[i][0], points[i][1]);
    });
    return paths;
  };
  P.borderTiles = function () {
    const z = M.zoom, sx = M.viewX, sy = M.viewY, out = [];
    const tx0 = Math.max(0, Math.floor((sx - 2) / SIZE)), ty0 = Math.max(0, Math.floor((sy - 2) / SIZE));
    const tx1 = Math.min(Math.floor((w.W - 1) / SIZE), Math.floor((sx + M.canvas.width / z + 2) / SIZE));
    const ty1 = Math.min(Math.floor((w.H - 1) / SIZE), Math.floor((sy + M.canvas.height / z + 2) / SIZE));
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) out.push([tx, ty]);
    return out;
  };
  P.useKept = function () {
    if (!M.shifted() || M.zoom < M.SITE_Z_MID) return;
    if (!M.countyBorderCache) {
      if (!kept.canvas) { kept.canvas = document.createElement('canvas'); kept.ctx = kept.canvas.getContext('2d'); }
      M.countyBorderCache = { keys:M.ownerHolderKeys(), tiles:{}, canvas:kept.canvas, ctx:kept.ctx, view:null, shifted:true };
    }
    const cache = M.countyBorderCache;
    P.borderTiles().forEach(function (t) {
      const id = t[0] + ':' + t[1];
      if (!cache.tiles[id]) cache.tiles[id] = P.keptPaths(t[0], t[1], cache.keys);
    });
  };
  if (keepBorders) {
    const outline = FB.provinceOutline;
    FB.provinceOutline = function (pid) { return (FB.provinceShape && FB.provinceShape(pid)) || outline(pid); };
  }

  const render = M.render;
  M.render = function () {
    const at = clock();
    Object.keys(stamp).forEach(function (key) { stamp[key] = 0; });
    const before = M.countyBorderCache ? Object.keys(M.countyBorderCache.tiles).length : 0;
    let keptMs = 0;
    if (keepBorders) { const t0 = clock(); P.useKept(); keptMs = clock() - t0; }
    drawing = true;
    try { return render.apply(this, arguments); } finally {
      drawing = false;
      const from = stamp.tilesEnd || at, frame = T.active() ? T.stats.frame : null;
      note('render', at, { kept:keptMs, tiles:stamp.tilesEnd - stamp.tiles,
        // borders, selection and de jure lines, up to the settlements
        borders:stamp.sites ? stamp.sites - from : null,
        sites:stamp.sites && stamp.names ? stamp.names - stamp.sites : null,
        names:stamp.namesEnd - stamp.names, armies:stamp.armies, missing:frame ? frame.missing : null,
        borderTiles:M.countyBorderCache ? Object.keys(M.countyBorderCache.tiles).length - before : 0 });
    }
  };

  /* ---- long tasks and long animation frames ---- */
  const kinds = PerformanceObserver.supportedEntryTypes || [];
  P.supported = kinds.indexOf('longtask') >= 0;
  function keep(entry) {
    if (entry.entryType === 'longtask') P.tasks.push({ at:entry.startTime, ms:entry.duration });
    else P.frames.push({ at:entry.startTime, ms:entry.duration, render:entry.renderStart, style:entry.styleAndLayoutStart,
      script:entry.scripts ? entry.scripts.reduce(function (sum, row) { return sum + row.duration; }, 0) : null });
  }
  ['longtask', 'long-animation-frame'].forEach(function (type) {
    if (kinds.indexOf(type) < 0) return;
    new PerformanceObserver(function (list) { list.getEntries().forEach(keep); }).observe({ type:type });
  });

  /* ---- the staged counties ---- */
  const land = w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id]; });
  const from = s.owner[input.center];
  // the twelve counties and the other realm the phone page moves
  const owned = function (id) { return land.filter(function (p) { return s.owner[p.id] === id; }); };
  const near = owned(from).slice(0, input.counties).map(function (p) { return p.id; });
  const other = Object.keys(s.realms).sort().find(function (id) {
    return id !== from && s.realms[id].alive && owned(id).length > 0;
  });
  if (near.length !== input.counties || !other) throw new Error('No staged ownership change is available');
  const open = land.filter(function (p) { return s.owner[p.id] !== other; }), scattered = [];
  for (let i = 0; i < input.counties; i++) scattered.push(open[Math.floor((i + 0.5) * open.length / input.counties)].id);
  const owner = {}, holder = {};
  land.forEach(function (p) { owner[p.id] = s.owner[p.id]; holder[p.id] = s.holder ? s.holder[p.id] : undefined; });
  P.sets = { near:near, scattered:scattered, none:[],
    large:open.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return p.id; }) };
  P.give = function (ids) {
    let changed = 0;
    ids.forEach(function (id) { if (s.owner[id] !== other) changed++; s.owner[id] = other; if (s.holder) s.holder[id] = other; });
    return changed;
  };
  P.back = function (ids) {
    let changed = 0;
    ids.forEach(function (id) { if (s.owner[id] !== owner[id]) changed++; s.owner[id] = owner[id]; if (s.holder) s.holder[id] = holder[id]; });
    return changed;
  };
  P.work = function () {
    const t = T.stats;
    return { slices:t.slices, realm:t.realmPaints, ground:t.groundPaints, worker:t.workerPaints, evictions:t.evictions,
      blocked:t.capBlocked, requests:P.requests, saved:P.redrawsSaved, searches:L.stats.placements };
  };
  P.since = function (before) {
    const now = P.work(), out = {};
    Object.keys(now).forEach(function (key) { out[key] = now[key] - before[key]; });
    return out;
  };
  P.camera = function () {
    if (input.zoom === null) { M.fitView(); M.request(); } else M.centerOn(input.center, input.zoom, true);
  };
  P.settle = async function () {
    M.request(); await P.frame(); await P.frame();
    const t0 = clock();
    while (!T.idle() && clock() - t0 < 30000) await P.sleep(20);
    await P.sleep(400);
    M.request(); await P.frame(); await P.frame();
    return T.idle();
  };
  P.camera();
  const settled = await P.settle();
  return { settled:settled, tiles:T.active(), canvas:[M.canvas.width, M.canvas.height], dpr:M.dpr, zoom:M.zoom,
    level:T.levelFor(M.zoom), from:from, to:other, near:near, large:P.sets.large.length, land:land.length,
    supported:P.supported, loaf:kinds.indexOf('long-animation-frame') >= 0,
    used:tiles ? T.usedBytes() : null, cap:tiles ? T.capBytes() : null, tileCount:tiles ? T.tileCount() : null,
    cores:navigator.hardwareConcurrency };
}

/* Runs in the page: one rapid series, measured exactly as the phone page does. */
async function rapidSeries(input) {
  const P = window.ownershipProbe, UI = FB.ui;
  P.camera();
  const settled = await P.settle();
  P.log = []; P.tasks = []; P.frames = []; P.logging = true;
  P.hold = P.arm === 'FN';
  const before = P.work(), samples = [], starts = [], changed = [];
  let last = await P.frame();
  for (let i = 0; i < input.changes; i++) {
    starts.push(performance.now());
    changed.push(i % 2 ? P.back(P.sets.near) : P.give(P.sets.near));
    UI.mapDirty();
    await P.frame();
    const now = await P.frame();
    samples.push(P.round(now - last));
    last = now;
  }
  // the frame that draws the last change ends here
  const tail = P.round(await P.frame() - last), end = performance.now();
  const during = P.since(before), missing = FB.mapTiles.active() ? FB.mapTiles.stats.frame.missing : null;
  P.back(P.sets.near);
  P.release();
  UI.mapDirty();
  await P.frame(); await P.frame();
  while (!FB.mapTiles.idle() && performance.now() - end < 30000) await P.sleep(10);
  const rest = performance.now();
  await P.sleep(200);
  P.logging = false;
  const inside = function (row) { return row.at < end && row.at + row.ms > starts[0]; };
  return { settled:settled, samples:samples, tail:tail, changed:changed, during:during, missing:missing,
    starts:starts.map(function (at) { return P.round(at - starts[0]); }), end:P.round(end - starts[0]),
    rest:P.round(rest - end), tasks:P.tasks.filter(inside).map(function (row) { return [P.round(row.at - starts[0]), P.round(row.ms)]; }),
    frames:P.frames.filter(inside), log:P.log.filter(inside).map(function (row) {
      const out = {};
      Object.keys(row).forEach(function (key) {
        out[key] = key === 'at' ? P.round(row.at - starts[0]) : typeof row[key] === 'number' ? P.round(row[key]) : row[key];
      });
      return out;
    }) };
}

/* Runs in the page: single changes, each followed until nothing is left to do. */
async function pacedChanges() {
  const P = window.ownershipProbe, M = FB.map, T = FB.mapTiles, UI = FB.ui, out = [];
  async function step(kind, set, way) {
    await P.settle();
    P.log = []; P.tasks = []; P.frames = []; P.logging = true;
    const before = P.work(), start = performance.now();
    const asked = way ? P.sets[set].length : 0, changed = way ? P[way](P.sets[set]) : 0;
    UI.mapDirty();
    const gaps = [];
    let last = await P.frame(), shown = null, quiet = 0;
    while (performance.now() - start < 15000) {
      const now = await P.frame();
      gaps.push(now - last); last = now;
      const built = P.log.find(function (row) { return row.kind === 'build'; });
      if (shown === null && built && P.log.some(function (row) { return row.kind === 'render' && row.at >= built.at; })) {
        shown = performance.now() - start;
      }
      quiet = shown !== null && T.idle() && !P.redrawOwed ? quiet + 1 : 0;
      if (quiet >= 8) break;
    }
    await P.sleep(200);
    P.logging = false;
    const log = P.log.slice(), painting = log.filter(function (row) { return row.kind === 'slice'; });
    const renders = log.filter(function (row) { return row.kind === 'render'; });
    const total = function (rows) { return P.round(rows.reduce(function (sum, row) { return sum + row.ms; }, 0)); };
    const lastWork = log.reduce(function (end, row) { return Math.max(end, row.at + row.ms); }, start);
    out.push({ kind:kind, asked:asked, changed:changed, shown:P.round(shown), done:P.round(lastWork - start),
      build:log.filter(function (row) { return row.kind === 'build'; })
        .map(function (row) { return [P.round(row.ms), P.round(row.layers), P.round(row.low), row.change]; }),
      select:total(log.filter(function (row) { return row.kind === 'select'; })),
      first:renders.length ? ['ms', 'kept', 'tiles', 'borders', 'sites', 'names', 'armies', 'missing', 'borderTiles']
        .reduce(function (sum, key) {
          sum[key] = renders[0][key] === null ? null : P.round(renders[0][key]);
          return sum;
        }, {}) : null,
      renders:renders.length, rendersMs:total(renders), laterRender:renders.slice(1).map(function (row) { return P.round(row.ms); }),
      slices:painting.length, slicesMs:total(painting),
      sliceMax:P.round(painting.reduce(function (max, row) { return Math.max(max, row.ms); }, 0)),
      search:total(log.filter(function (row) { return row.kind === 'names'; })),
      gapMax:P.round(Math.max.apply(null, gaps)), gapsOver25:gaps.filter(function (gap) { return gap > 25; }).length,
      work:P.since(before), tasks:P.tasks.filter(function (row) { return row.at + row.ms > start; }).map(function (row) {
        const over = log.filter(function (e) { return e.at < row.at + row.ms && e.at + e.ms > row.at; });
        return { at:P.round(row.at - start), ms:P.round(row.ms), over:over.map(function (e) { return e.kind + ' ' + P.round(e.ms); }) };
      }),
      frames:P.frames.filter(function (row) { return row.at + row.ms > start; }).map(function (row) {
        return { at:P.round(row.at - start), ms:P.round(row.ms), script:row.script === null ? null : P.round(row.script),
          afterRender:row.style ? P.round(row.at + row.ms - row.style) : null };
      }),
      used:T.active() ? T.usedBytes() : null });
  }
  P.camera();
  for (let i = 0; i < 4; i++) { await step(i ? 'later' : 'first', 'near', 'give'); await step('revert', 'near', 'back'); }
  for (let i = 0; i < 3; i++) await step('noop', 'none', null);
  for (let i = 0; i < 2; i++) { await step('scattered', 'scattered', 'give'); await step('scattered', 'scattered', 'back'); }
  M.selected = 'ravenna';
  await step('settle', 'none', null);
  for (let i = 0; i < 2; i++) { await step('selected', 'near', 'give'); await step('selected', 'near', 'back'); }
  M.selected = null;
  await step('settle', 'none', null);
  for (let i = 0; i < 2; i++) { await step('large', 'large', 'give'); await step('large', 'large', 'back'); }
  return out;
}

/* Runs in the page: thirty pan steps, for the hitches of an ordinary pan. */
async function panLap() {
  const P = window.ownershipProbe, M = FB.map;
  P.camera();
  await P.settle();
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height), rows = [];
  P.log = []; P.tasks = []; P.frames = []; P.logging = true;
  const before = P.work();
  let last = await P.frame();
  for (let i = 0; i < 30; i++) {
    const mark = P.log.length;
    M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
    const now = await P.frame(), events = P.log.slice(mark), render = events.find(function (row) { return row.kind === 'render'; });
    rows.push([P.round(now - last), render ? P.round(render.ms) : null, render ? P.round(render.borders) : null,
      render ? P.round(render.sites) : null, render ? render.borderTiles : null, render ? render.missing : null,
      P.round(events.filter(function (row) { return row.kind === 'slice'; }).reduce(function (sum, row) { return sum + row.ms; }, 0))]);
    last = now;
  }
  P.logging = false;
  return { columns:['frame', 'render', 'borders', 'sites', 'newBorderTiles', 'missing', 'slices'], rows:rows, work:P.since(before),
    tasks:P.tasks.map(function (row) { return P.round(row.ms); }) };
}

/* Runs in the page after every timed step of arm F at close zoom: what the
   kinds of border path hold and cost, and whether the kept ones look the same. */
async function inspectBorders(input) {
  const P = window.ownershipProbe, M = FB.map, proto = Path2D.prototype, moveTo = proto.moveTo, lineTo = proto.lineTo;
  P.camera();
  await P.settle();
  const shifted = M.shifted, tiles = P.borderTiles(), kinds = {};
  function fromGame() {
    M.countyBorderCache = null;
    M.render();
    return tiles.map(function (t) { return M.countyBorderCache.tiles[t[0] + ':' + t[1]]; });
  }
  function timed(make) {
    const ms = [];
    let paths = null;
    for (let i = 0; i < input.repeats; i++) { const at = performance.now(); paths = make(); ms.push(P.round(performance.now() - at)); }
    let moves = 0, lines = 0;
    proto.moveTo = function () { moves++; return moveTo.apply(this, arguments); };
    proto.lineTo = function () { lines++; return lineTo.apply(this, arguments); };
    try { make(); } finally { proto.moveTo = moveTo; proto.lineTo = lineTo; }
    return { paths:paths, ms:ms, moves:moves, lines:lines };
  }
  kinds.drawn = timed(fromGame);
  // a whole frame that keeps its border cache, to take off the two above and below
  const still = [];
  for (let i = 0; i < input.repeats; i++) { const at = performance.now(); M.render(); still.push(P.round(performance.now() - at)); }
  M.shifted = function () { return false; };
  try { kinds.plain = timed(fromGame); } finally { M.shifted = shifted; M.countyBorderCache = null; }
  const keys = M.ownerHolderKeys();
  tiles.forEach(function (t) { P.keptPaths(t[0], t[1], keys); });
  const geometryMs = P.round(P.kept.builtMs);
  kinds.kept = timed(function () { return tiles.map(function (t) { return P.keptPaths(t[0], t[1], keys); }); });

  const canvas = document.createElement('canvas');
  canvas.width = M.canvas.width; canvas.height = M.canvas.height;
  const ctx = canvas.getContext('2d'), z = M.zoom, style = ['rgba(20,16,10,0.30)', 'rgba(20,16,10,0.55)', 'rgba(20,16,10,0.85)'];
  function stroke(paths) {
    const at = performance.now();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (paths) {
      ctx.save(); ctx.scale(z, z); ctx.translate(-M.viewX, -M.viewY);
      ctx.lineWidth = 1.2 / z; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let cls = 0; cls < 3; cls++) {
        ctx.strokeStyle = style[cls];
        paths.forEach(function (tile) { ctx.stroke(tile[cls]); });
      }
      ctx.restore();
    }
    ctx.getImageData(0, 0, 1, 1);
    return P.round(performance.now() - at);
  }
  const strokeMs = { nothing:[], drawn:[], plain:[], kept:[] }, pixels = {};
  for (let i = 0; i < input.repeats + 2; i++) {
    Object.keys(strokeMs).forEach(function (key) {
      const ms = stroke(key === 'nothing' ? null : kinds[key].paths);
      if (i > 1) strokeMs[key].push(ms);
    });
  }
  const png = {};
  ['drawn', 'kept', 'plain'].forEach(function (key) {
    stroke(kinds[key].paths);
    pixels[key] = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    png[key] = canvas.toDataURL('image/png');
  });
  const against = {};
  ['kept', 'plain'].forEach(function (key) {
    let any = 0, over16 = 0, over64 = 0, max = 0;
    for (let i = 3; i < pixels.drawn.length; i += 4) {
      const d = Math.abs(pixels[key][i] - pixels.drawn[i]);
      if (d) any++;
      if (d > 16) over16++;
      if (d > 64) over64++;
      if (d > max) max = d;
    }
    against[key] = { pixels:pixels.drawn.length / 4, any:any, over16:over16, over64:over64, max:max };
  });
  canvas.width = 0; canvas.height = 0;
  const out = { borderTiles:tiles.length, geometryMs:geometryMs, stillFrameMs:still, kinds:{}, strokeMs:strokeMs, against:against, png:png };
  Object.keys(kinds).forEach(function (key) {
    out.kinds[key] = { ms:kinds[key].ms, moves:kinds[key].moves, lines:kinds[key].lines };
  });
  return out;
}

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' ownership changes', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });
    Object.keys(ZOOMS).forEach(function (zoomKey) {
      Object.keys(ARMS).forEach(function (arm) {
        test('ownership at ' + zoomKey + ' arm ' + arm + ': ' + ARMS[arm], async function ({ page }, testInfo) {
          test.skip(testInfo.project.name !== 'chromium-served', 'Measured in Chromium.');
          test.setTimeout(300000);
          const name = 'ownership-' + profileKey + '-' + zoomKey + '-' + arm;
          const report = { profile:profileKey, zoom:zoomKey, arm:arm, order:process.env.FB_MAP_OWNERSHIP_ORDER || null,
            cpuThrottle:CPU_THROTTLE, campaign:CAMPAIGN_CODE, rapid:[] };
          await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
          const cdp = await page.context().newCDPSession(page);
          try {
            report.setup = await page.evaluate(prepareProbe, { arm:arm, center:CENTER, counties:COUNTIES,
              zoom:ZOOMS[zoomKey].zoom });
            await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
            for (let i = 0; i < SERIES; i++) report.rapid.push(await page.evaluate(rapidSeries, { changes:CHANGES }));
            report.paced = await page.evaluate(pacedChanges);
            report.pan = await page.evaluate(panLap);
            if (arm === 'F' && zoomKey === 'close') {
              report.borders = await page.evaluate(inspectBorders, { repeats:10 });
              Object.keys(report.borders.png).forEach(function (key) {
                fs.writeFileSync(testInfo.outputPath('borders-' + profileKey + '-' + key + '.png'),
                  Buffer.from(report.borders.png[key].split(',')[1], 'base64'));
              });
              delete report.borders.png;
            }
          } finally {
            await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 }).catch(function () {});
            await cdp.detach().catch(function () {});
            fs.writeFileSync(testInfo.outputPath(name + '.json'), JSON.stringify(report));
            console.log('map-ownership-arm ' + JSON.stringify({ profile:profileKey, zoom:zoomKey, arm:arm, order:report.order,
              setup:report.setup, rapid:report.rapid.map(function (row) { return row.samples.concat([row.tail]); }),
              sample:summarize([].concat.apply([], report.rapid.map(function (row) { return row.samples.slice(1); }))) }));
          }
          expect(report.setup.supported, 'long task observer').toBe(true);
          expect(report.setup.tiles).toBe(arm !== 'S');
          expect(report.setup.settled, 'tiles finished').toBe(true);
          report.rapid.forEach(function (row) {
            expect(row.settled).toBe(true);
            expect(row.changed, 'every change moved every county').toEqual(new Array(CHANGES).fill(COUNTIES));
          });
          report.paced.forEach(function (row, i) {
            expect(row.changed, 'step ' + i + ' ' + row.kind).toBe(row.asked);
            expect(row.build.length, 'step ' + i + ' rebuilds once').toBe(1);
            expect(row.first, 'step ' + i + ' was drawn').not.toBeNull();
          });
        });
      });
    });
  });
});
