'use strict';
const fs = require('fs');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/map_tiles.js', 'js/ui_misc.js', 'js/ui_panels.js'
]);
const { test, expect } = require('../support/fixture');
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE } = require('../support/game/map-performance');

/* Opt-in diagnostic (FB_MAP_SELECTION=1), never acceptance evidence: what a
   map refresh costs while a county is selected. Every refresh selects the
   county again so that the highlight follows conquests. The letter S is the
   map without tiles, F the map with them; only the page is altered:
     0    the selection as the game builds it
     K    kept when the county, its group and the group's members are the same
     L    the shade image and the outlines built when a frame first draws them
     A    K and L together, and only the shade around counties that joined or
          left the group painted again
   The play case counts how often a refresh in a season changes a selection. */
test.skip(process.env.FB_MAP_SELECTION !== '1', 'Set FB_MAP_SELECTION=1 to follow refreshes with a selected county.');

const CENTER = 'ravenna', COUNTIES = 12, RAPID = 7;
const WAYS = { 0:'as the game builds it', K:'kept when unchanged', L:'built when drawn', A:'kept, built when drawn, shade in parts',
  J:'as A, with the drawn outlines joined into loops (map tiles only)',
  G:'as the game builds it, with a getter on the world as the ownership diagnostic has' };

/* Runs in the page: hooks, the changed selection, staged counties. */
async function prepareSelection(input) {
  const M = FB.map, T = FB.mapTiles, s = FB.state, w = FB.world;
  const way = input.way === 'G' ? '0' : input.way;
  if (input.way === 'G') {
    const sites = w.sitesRender;
    Object.defineProperty(w, 'sitesRender', { configurable:true, enumerable:true, get:function () { return sites; } });
  }
  const groupOf = FB.ui._shared.mapGroupOf, SHADE = [18, 28, 38, 56], FILL_Z = 6;
  const P = window.selectionProbe = { log:[], tasks:[], logging:false };
  const clock = function () { return performance.now(); };
  P.round = function (value) { return Math.round(value * 100) / 100; };
  P.frame = function () { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); };
  P.sleep = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };
  P.groupOf = groupOf;
  function note(kind, at, extra) {
    if (P.logging) P.log.push(Object.assign({ kind:kind, at:at, ms:clock() - at }, extra));
  }
  FB.game.setPaused(true);
  if (FB.selectArmy) FB.selectArmy(null);
  if (T.active() !== input.tiles) T.setEnabled(input.tiles);

  /* ---- the changed selection ---- */
  const select = M.select, render = M.render, W = w.W, H = w.H, grid = w.grid;
  const K = { members:null, index:-1, active:false, pending:false, shaded:null, shadeReady:false, parts:{},
    kept:0, rebuilt:0 };
  const packed = new Uint32Array(new Uint8Array(SHADE).buffer)[0];
  function membersOf(provId, group) {
    const own = group ? group(provId) : null;
    return { own:own, list:w.provs.map(function (p) { return own != null && !p.wasteland && group(p.id) === own; }) };
  }
  function paintShade(x0, y0, x1, y1, outside) {
    const img = M.hiliteCtx.createImageData(x1 - x0 + 1, y1 - y0 + 1), px = new Uint32Array(img.data.buffer);
    for (let y = y0, o = 0; y <= y1; y++) {
      for (let k = y * W + x0, end = y * W + x1; k <= end; k++, o++) if (outside[grid[k]]) px[o] = packed;
    }
    M.hiliteCtx.putImageData(img, x0, y0);
  }
  /* the shade raster for the present members; by parts when few counties moved */
  function shade() {
    const outside = new Uint8Array(w.provs.length + 1);
    for (let i = 0; i < w.provs.length; i++) outside[i + 1] = K.members[i] ? 0 : 1;
    const boxes = [];
    let area = 0;
    for (let i = 0; i < w.provs.length; i++) {
      if (K.shaded && K.shaded[i + 1] === outside[i + 1]) continue;
      const b = FB.provinceBounds(w.provs[i].id);
      if (b) { boxes.push(b); area += (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1); }
    }
    if (way !== 'L' && K.shaded && area < W * H / 2) {
      boxes.forEach(function (b) { paintShade(b.minX, b.minY, b.maxX, b.maxY, outside); });
      K.parts.shadeCells = area;
    } else { paintShade(0, 0, W - 1, H - 1, outside); K.parts.shadeCells = W * H; }
    K.shaded = outside; K.shadeReady = true;
  }
  /* the edges between members and the rest inside a box, as cell sides or as
     the contour through their middles */
  function trace(inside, b, smooth) {
    const path = new Path2D();
    function cell(x, y) { return x >= 0 && y >= 0 && x < W && y < H ? inside[grid[y * W + x]] : 0; }
    if (!smooth) {
      for (let y = b.minY; y <= b.maxY; y++) for (let x = b.minX; x <= b.maxX; x++) {
        if (!inside[grid[y * W + x]]) continue;
        if (!cell(x - 1, y)) { path.moveTo(x, y); path.lineTo(x, y + 1); }
        if (!cell(x + 1, y)) { path.moveTo(x + 1, y); path.lineTo(x + 1, y + 1); }
        if (!cell(x, y - 1)) { path.moveTo(x, y); path.lineTo(x + 1, y); }
        if (!cell(x, y + 1)) { path.moveTo(x, y + 1); path.lineTo(x + 1, y + 1); }
      }
      return path;
    }
    for (let gy = b.minY; gy <= b.maxY + 1; gy++) for (let gx = b.minX; gx <= b.maxX + 1; gx++) {
      const a = cell(gx - 1, gy - 1), c = cell(gx, gy - 1), d = cell(gx - 1, gy), e = cell(gx, gy);
      if (a === c && c === d && d === e) continue;
      const at = [];
      if (a !== c) at.push(gx, gy - 0.5);
      if (d !== e) at.push(gx, gy + 0.5);
      if (a !== d) at.push(gx - 0.5, gy);
      if (c !== e) at.push(gx + 0.5, gy);
      if (at.length === 4) { path.moveTo(at[0], at[1]); path.lineTo(at[2], at[3]); }
      else for (let i = 0; i < at.length; i += 2) { path.moveTo(gx, gy); path.lineTo(at[i], at[i + 1]); }
    }
    return path;
  }
  function boxOf(test) {
    const out = { minX:W, minY:H, maxX:-1, maxY:-1 };
    w.provs.forEach(function (p, i) {
      const b = test(i) ? FB.provinceBounds(p.id) : null;
      if (!b) return;
      out.minX = Math.min(out.minX, b.minX); out.minY = Math.min(out.minY, b.minY);
      out.maxX = Math.max(out.maxX, b.maxX); out.maxY = Math.max(out.maxY, b.maxY);
    });
    return out.maxX >= 0 ? out : null;
  }
  /* what the next frame draws, and nothing else */
  function build() {
    if (!K.pending || !M.selected) return 0;
    const at = clock(), z = M.zoom, shifted = !!(M.shifted && M.shifted());
    K.parts = {};
    if (K.active && !K.shadeReady && !(shifted && z >= FILL_Z)) { shade(); K.parts.shade = clock() - at; }
    if (!shifted) {
      const smooth = z > FILL_Z, key = smooth ? 'OutlineSmooth' : 'Outline', t0 = clock();
      if (!M['selected' + key]) {
        const only = new Uint8Array(w.provs.length + 1);
        only[K.index + 1] = 1;
        if (K.box) M['selected' + key] = trace(only, K.box, smooth);
      }
      if (K.active && !M['group' + key] && K.groupBox) {
        const inside = new Uint8Array(w.provs.length + 1);
        K.members.forEach(function (member, i) { inside[i + 1] = member ? 1 : 0; });
        M['group' + key] = trace(inside, K.groupBox, smooth);
      }
      K.parts.outlines = clock() - t0;
    } else if (way === 'J' && !M.drawnSelection) {
      const t0 = clock(), inside = new Uint8Array(w.provs.length + 1);
      K.members.forEach(function (member, i) { inside[i + 1] = member ? 1 : 0; });
      M.drawnSelection = { info:M.selectionInfo, selected:FB.provinceShape(M.selected),
        group:K.active && K.groupBox ? joinedOutline(inside, K.groupBox) : null };
      K.parts.outlines = clock() - t0;
    }
    return clock() - at;
  }
  /* the drawn edges around the members, each with the members on its left,
     joined end to start into closed loops */
  function joinedOutline(inside, b) {
    const gx0 = b.minX - 1, gy0 = b.minY - 1, gx1 = b.maxX + 2, gy1 = b.maxY + 2, segs = [], starts = new Map();
    const key = function (x, y) { return (x * 2 + 8) * 65536 + (y * 2 + 8); };
    function at(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? 0 : grid[y * W + x]; }
    function edge(x0, y0, x1, y1, u, v, rx, ry) { // (rx, ry) lies on the side of u
      if (inside[u] === inside[v]) return;
      const left = (x1 - x0) * (ry - y0) - (y1 - y0) * (rx - x0) > 0;
      if (left === !!inside[u]) segs.push([x0, y0, x1, y1]); else segs.push([x1, y1, x0, y0]);
    }
    for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) {
      const p = at(x - 1, y - 1), q = at(x, y - 1), r = at(x - 1, y), t = at(x, y);
      if (p === q && q === r && r === t) continue;
      if (p && q && r && t) {
        if (q === r && r === t) { edge(x, y - 0.5, x - 0.5, y, p, q, x - 0.5, y - 0.5); continue; }
        if (p === r && r === t) { edge(x, y - 0.5, x + 0.5, y, q, p, x + 0.5, y - 0.5); continue; }
        if (p === q && q === t) { edge(x - 0.5, y, x, y + 0.5, r, p, x - 0.5, y + 0.5); continue; }
        if (p === q && q === r) { edge(x + 0.5, y, x, y + 0.5, t, p, x + 0.5, y + 0.5); continue; }
      }
      if (p !== q) edge(x, y, x, y - 0.5, p, q, x - 0.5, y - 0.5);
      if (r !== t) edge(x, y, x, y + 0.5, r, t, x - 0.5, y + 0.5);
      if (p !== r) edge(x, y, x - 0.5, y, p, r, x - 0.5, y - 0.5);
      if (q !== t) edge(x, y, x + 0.5, y, q, t, x + 0.5, y - 0.5);
    }
    segs.forEach(function (s, i) {
      const k = key(s[0], s[1]);
      if (starts.has(k)) starts.get(k).push(i); else starts.set(k, [i]);
    });
    const block = FB.mapPaint.shiftBlock(gx0 - 2, gy0 - 2, gx1 - gx0 + 5, gy1 - gy0 + 5), placed = new Map();
    function place(x, y) {
      const k = key(x, y);
      let p = placed.get(k);
      if (!p) { p = block.point(x, y, [0, 0]); placed.set(k, p); }
      return p;
    }
    const path = new Path2D(), used = new Uint8Array(segs.length);
    P.joined = { segments:segs.length, loops:0 };
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      let cur = i, p = place(segs[i][0], segs[i][1]);
      path.moveTo(p[0], p[1]);
      P.joined.loops++;
      while (cur >= 0) {
        used[cur] = 1;
        p = place(segs[cur][2], segs[cur][3]);
        path.lineTo(p[0], p[1]);
        const next = (starts.get(key(segs[cur][2], segs[cur][3])) || []).filter(function (n) { return !used[n]; });
        cur = next.length ? next[0] : -1;
      }
      path.closePath();
    }
    return path;
  }
  function changedSelect(provId, group, color) {
    const pr = provId && w.byId[provId];
    if (!pr) { forget(); return select.apply(M, arguments); }
    const next = membersOf(provId, group || M.ownerOf), active = next.own != null;
    const same = M.selected === provId && K.index === pr.idx && K.active === active && K.members &&
      next.list.every(function (member, i) { return member === K.members[i]; });
    if (way !== 'L' && same) {
      K.kept++;
      M.highlightColor = typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : null;
      M.request();
      return undefined;
    }
    K.rebuilt++;
    K.members = next.list; K.index = pr.idx; K.active = active;
    if (way === 'K') return select.apply(M, arguments);
    M.selected = provId;
    M.highlightColor = typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : null;
    M.focusMembers = next.list; M.focusGroupActive = active;
    M.groupOutline = M.selectedOutline = M.groupOutlineSmooth = M.selectedOutlineSmooth = null;
    K.box = FB.provinceBounds(provId); K.groupBox = active ? boxOf(function (i) { return next.list[i]; }) : null;
    M.selectionInfo = { index:pr.idx + 1, inRealm:next.list, box:K.box, groupBox:K.groupBox };
    M.drawnSelection = null;
    K.shadeReady = false; K.pending = true;
    M.request();
    return undefined;
  }
  function forget() { K.members = null; K.index = -1; K.active = false; K.pending = false; K.shaded = null; K.shadeReady = false; }
  P.counts = function () { return { kept:K.kept, rebuilt:K.rebuilt }; };

  const active = way === '0' ? select : changedSelect;
  // the game's own selection by its parts: the scan of the world between the
  // new image and the put, the put, and the two smooth traces after it
  const hc = M.hiliteCtx, newData = hc.createImageData, putData = hc.putImageData;
  let stamps = null;
  hc.createImageData = function () { if (stamps) stamps[0] = clock(); return newData.apply(hc, arguments); };
  hc.putImageData = function () {
    if (stamps) stamps[1] = clock();
    try { return putData.apply(hc, arguments); } finally { if (stamps) stamps[2] = clock(); }
  };
  M.select = function () {
    const at = clock(), kept = K.kept;
    if (way === '0') stamps = [];
    try { return active.apply(this, arguments); } finally {
      const t = stamps;
      stamps = null;
      if (M.selected) note('select', at, { kept:K.kept > kept,
        split:t && t.length === 3 ? [t[0] - at, t[1] - t[0], t[2] - t[1], clock() - t[2]].map(P.round) : null });
    }
  };
  M.render = function () {
    const at = clock(), built = way === '0' || way === 'K' ? 0 : build(), parts = built ? K.parts : null;
    try { return render.apply(this, arguments); } finally { note('render', at, { built:built, parts:parts }); }
  };
  const rebuild = M.buildBase;
  M.buildBase = function () {
    const at = clock();
    try { return rebuild.apply(this, arguments); } finally { note('build', at); }
  };
  const kinds = PerformanceObserver.supportedEntryTypes || [];
  P.supported = kinds.indexOf('longtask') >= 0;
  if (P.supported) new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (entry) { P.tasks.push({ at:entry.startTime, ms:entry.duration }); });
  }).observe({ type:'longtask' });

  /* ---- the same picture? the changed selection against the game's own ---- */
  P.compare = function () {
    const el = M.canvas, pid = M.selected, color = M.highlightColor;
    function shot() {
      M.render(); M.render();
      const raster = M.focusGroupActive ? M.hiliteCtx.getImageData(0, 0, W, H).data : null;
      return { view:M.ctx.getImageData(0, 0, el.width, el.height).data, raster:raster };
    }
    const mine = shot(), shadeDrawn = K.shadeReady, png = way === 'J' ? [el.toDataURL('image/png')] : null;
    select.call(M, pid, groupOf, color);
    forget();
    const game = shot(), out = { view:0, over16:0, over64:0, viewMax:0, raster:shadeDrawn ? 0 : null, joined:P.joined || null };
    if (png) out.png = { joined:png[0], drawn:el.toDataURL('image/png') };
    for (let i = 0; i < game.view.length; i++) {
      const d = Math.abs(game.view[i] - mine.view[i]);
      if (d) out.view++;
      if (d > 16) out.over16++;
      if (d > 64) out.over64++;
      if (d > out.viewMax) out.viewMax = d;
    }
    if (shadeDrawn && game.raster) for (let i = 0; i < game.raster.length; i++) if (game.raster[i] !== mine.raster[i]) out.raster++;
    // the control: the same view without a selection must look different
    select.call(M, null);
    const bare = shot();
    out.control = 0;
    for (let i = 0; i < game.view.length; i++) if (game.view[i] !== bare.view[i]) out.control++;
    M.select(pid, groupOf, color);
    return out;
  };

  /* ---- the staged counties ---- */
  const land = w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id]; });
  const owned = function (id) { return land.filter(function (p) { return s.owner[p.id] === id; }); };
  const home = s.owner[input.center], realms = Object.keys(s.realms).sort().filter(function (id) {
    return s.realms[id].alive && owned(id).length > 0 && id !== home && id !== 'player';
  });
  const bySize = realms.slice().sort(function (a, b) { return owned(a).length - owned(b).length || (a < b ? -1 : 1); });
  const small = bySize[0], large = bySize[bySize.length - 1];
  const other = realms.find(function (id) { return id !== small && id !== large; });
  const ids = function (list, skip) {
    return list.map(function (p) { return p.id; }).filter(function (id) { return id !== skip; });
  };
  P.pid = { home:input.center, small:owned(small)[0].id, large:owned(large)[0].id };
  P.pid.neighbour = ids(owned(home), input.center)[0];
  const apart = land.filter(function (p) { return [home, small, large, other, 'player'].indexOf(s.owner[p.id]) < 0; });
  const open = land.filter(function (p) { return s.owner[p.id] !== other; });
  P.sets = { none:[], inside:ids(owned(home), input.center).slice(0, input.counties),
    insideLarge:ids(owned(large), P.pid.large).slice(0, input.counties),
    elsewhere:ids(apart).slice(0, input.counties),
    half:ids(open.filter(function (p, i) { return i % 2 === 0; }), input.center) };
  P.sets.one = P.sets.inside.slice(0, 1);
  const owner = Object.assign({}, s.owner), holder = Object.assign({}, s.holder);
  P.give = function (set) { set.forEach(function (id) { s.owner[id] = other; if (s.holder) s.holder[id] = other; }); };
  P.back = function (set) { set.forEach(function (id) { s.owner[id] = owner[id]; if (s.holder) s.holder[id] = holder[id]; }); };
  P.camera = function () {
    if (input.zoom === null) { M.fitView(); M.request(); } else M.centerOn(input.center, input.zoom, true);
  };
  /* At rest: nothing left to paint and every tile in view finished, for 250 ms
     on end. A first quiet moment is not enough: a tile in view that had to make
     room is asked for again only by the frame after it. */
  P.settle = async function () {
    const resting = function () { return T.idle() && !(T.active() && T.stats.frame && T.stats.frame.missing); };
    M.request(); await P.frame(); await P.frame();
    const t0 = clock();
    let since = resting() ? t0 : null;
    while ((since === null || clock() - since < 250) && clock() - t0 < 30000) {
      await P.sleep(20);
      if (!resting()) since = null; else if (since === null) since = clock();
    }
    return since !== null && clock() - since >= 250;
  };
  P.camera();
  const settled = await P.settle();
  return { settled:settled, tiles:T.active(), canvas:[M.canvas.width, M.canvas.height], zoom:M.zoom, world:[W, H],
    provs:w.provs.length, supported:P.supported, pids:P.pid,
    realms:{ home:[home, owned(home).length], small:[small, owned(small).length], large:[large, owned(large).length], other:other },
    sets:Object.keys(P.sets).map(function (key) { return [key, P.sets[key].length]; }) };
}

/* Runs in the page: single refreshes and taps, each followed to rest. */
async function pacedRefreshes() {
  const P = window.selectionProbe, M = FB.map, T = FB.mapTiles, UI = FB.ui, out = [];
  async function follow(kind, act) {
    const settled = await P.settle();
    P.log = []; P.tasks = []; P.logging = true;
    const start = performance.now(), gaps = [];
    act();
    let last = await P.frame(), quiet = 0, shown = null;
    while (performance.now() - start < 15000) {
      const now = await P.frame();
      gaps.push(now - last); last = now;
      if (shown === null && P.log.some(function (row) { return row.kind === 'render'; })) shown = performance.now() - start;
      quiet = shown !== null && T.idle() ? quiet + 1 : 0;
      if (quiet >= 4) break;
    }
    await P.sleep(120);
    P.logging = false;
    const log = P.log, first = log.find(function (row) { return row.kind === 'render'; });
    const sum = function (name) {
      return P.round(log.reduce(function (total, row) { return row.kind === name ? total + row.ms : total; }, 0));
    };
    const tasks = P.tasks.filter(function (row) { return row.at + row.ms > start; });
    out.push({ kind:kind, settled:settled, build:sum('build'), select:sum('select'),
      kept:log.some(function (row) { return row.kind === 'select' && row.kept; }),
      split:(log.find(function (row) { return row.kind === 'select'; }) || {}).split || null,
      first:first ? P.round(first.ms) : null, built:first ? P.round(first.built) : null, parts:first && first.parts,
      renders:log.filter(function (row) { return row.kind === 'render'; }).length, shown:P.round(shown),
      gapMax:P.round(Math.max.apply(null, gaps)), tasks:tasks.map(function (row) {
        return [P.round(row.at - start), P.round(row.ms), log.filter(function (e) {
          return e.at < row.at + row.ms && e.at + e.ms > row.at;
        }).map(function (e) { return e.kind; }).join(' ')];
      }) });
  }
  const refresh = function (way, set) { return function () { if (way) P[way](P.sets[set]); UI.mapDirty(); }; };
  async function change(kind, set, times) {
    for (let i = 0; i < times; i++) {
      await follow(kind + ' gone', refresh('give', set));
      await follow(kind + ' back', refresh('back', set));
    }
  }
  async function nothing(kind, times) { for (let i = 0; i < times; i++) await follow(kind, refresh(null)); }
  const tap = function (key) { return function () { M.select(P.pid[key], P.groupOf); }; };
  const checks = [];
  async function check(label) {
    await P.settle();
    checks.push(Object.assign({ at:label }, P.compare()));
  }

  P.camera();
  M.select(null);
  await nothing('warm up', 1);
  await change('unselected elsewhere', 'elsewhere', 2);
  await nothing('unselected none', 2);
  for (let i = 0; i < 2; i++) {
    M.select(null);
    await follow('tap home', tap('home'));
    await follow('tap neighbour', tap('neighbour'));
    await follow('tap large', tap('large'));
    await follow('tap small', tap('small'));
  }
  await change('small realm elsewhere', 'elsewhere', 2);
  await nothing('small realm none', 2);
  await check('small realm');
  M.select(P.pid.large, P.groupOf);
  await change('large realm elsewhere', 'elsewhere', 2);
  await change('large realm inside', 'insideLarge', 2);
  await nothing('large realm none', 2);
  M.select(P.pid.home, P.groupOf);
  await change('home elsewhere', 'elsewhere', 3);
  await change('home inside', 'inside', 3);
  await change('home one county', 'one', 3);
  await nothing('home none', 4);
  await change('home half the world', 'half', 1);
  // the pictures after a change by parts, and after it is undone
  P.give(P.sets.inside); UI.mapDirty();
  await check('home changed');
  P.back(P.sets.inside); UI.mapDirty();
  await P.settle();
  P.give(P.sets.one); UI.mapDirty();
  await check('home one county changed');
  P.back(P.sets.one); UI.mapDirty();
  await check('home back');
  for (const mode of ['duchy', 'kingdom']) {
    UI.setMapMode(mode);
    await change(mode + ' elsewhere', 'elsewhere', 1);
    await change(mode + ' inside', 'inside', 1);
    await check(mode);
  }
  UI.setMapMode('realm');
  M.select(P.pid.home, P.groupOf);
  return { steps:out, checks:checks };
}

/* Runs in the page: an ordinary pan of thirty steps, with no selection and
   with the home and the large realm selected. Frame times and the time of
   the render call itself. */
async function panSelected() {
  const P = window.selectionProbe, M = FB.map, rows = [];
  for (const key of [null, 'home', 'large', 'home', null]) {
    if (key) M.select(P.pid[key], P.groupOf); else M.select(null);
    P.camera();
    await P.settle();
    const step = 0.05 * Math.min(M.canvas.width, M.canvas.height), frames = [];
    P.log = []; P.tasks = []; P.logging = true;
    let last = await P.frame();
    for (let i = 0; i < 30; i++) {
      M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
      const now = await P.frame();
      frames.push(P.round(now - last)); last = now;
    }
    P.logging = false;
    rows.push({ selected:key, frames:frames, renders:P.log.filter(function (row) { return row.kind === 'render'; })
      .map(function (row) { return P.round(row.ms); }), tasks:P.tasks.length });
  }
  return rows;
}

/* Runs in the page: changes two frames apart, as the phone page makes them.
   Each sample runs from one frame time to another. */
async function rapidRefreshes(input) {
  const P = window.selectionProbe, M = FB.map, UI = FB.ui, rows = [];
  for (const row of [['unselected', null, 'elsewhere'], ['elsewhere', 'home', 'elsewhere'], ['inside', 'home', 'inside'],
    ['elsewhere', 'home', 'elsewhere'], ['inside', 'home', 'inside'], ['unselected', null, 'elsewhere']]) {
    if (row[1]) M.select(P.pid[row[1]], P.groupOf); else M.select(null);
    await P.settle();
    P.tasks = [];
    const samples = [], start = performance.now();
    let last = await P.frame();
    for (let i = 0; i < input.changes; i++) {
      P[i % 2 ? 'back' : 'give'](P.sets[row[2]]);
      UI.mapDirty();
      await P.frame();
      const now = await P.frame();
      samples.push(P.round(now - last)); last = now;
    }
    const tail = P.round(await P.frame() - last);
    P.back(P.sets[row[2]]);
    UI.mapDirty();
    await P.sleep(200);
    rows.push({ kind:row[0], samples:samples, tail:tail, tasks:P.tasks.filter(function (task) { return task.at > start; }).length });
  }
  return rows;
}

/* Runs in the page after the timed steps of the game's own selection: its
   parts one by one, for a small, the home and the large realm. */
function splitSelection(input) {
  const P = window.selectionProbe, M = FB.map, w = FB.world, W = w.W, H = w.H, grid = w.grid, hc = M.hiliteCtx, out = {};
  const copy = document.createElement('canvas');
  copy.width = M.canvas.width; copy.height = M.canvas.height;
  const ctx = copy.getContext('2d'), z = M.zoom;
  function view(draw) { // a synchronous drawing at the present camera
    ctx.save(); ctx.scale(z, z); ctx.translate(-M.viewX, -M.viewY);
    draw();
    ctx.restore();
    ctx.getImageData(0, 0, 1, 1);
  }
  Object.keys(P.pid).forEach(function (key) {
    if (key === 'neighbour') return;
    const pid = P.pid[key], row = out[key] = {}, index = w.byId[pid].idx + 1;
    function time(name, act) {
      const at = performance.now(), result = act();
      (row[name] = row[name] || []).push(P.round(performance.now() - at));
      return result;
    }
    for (let n = 0; n < input.repeats; n++) {
      time('whole select', function () { M.select(pid, P.groupOf); });
      const members = time('members', function () {
        const own = P.groupOf(pid);
        return w.provs.map(function (p) { return !p.wasteland && P.groupOf(p.id) === own; });
      });
      const img = time('clear and new image', function () { hc.clearRect(0, 0, W, H); return hc.createImageData(W, H); }), d = img.data;
      time('scan for the shade', function () {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const k = y * W + x, v = grid[k];
          if (!v || members[v - 1]) continue;
          d[k * 4] = 18; d[k * 4 + 1] = 28; d[k * 4 + 2] = 38; d[k * 4 + 3] = 56;
        }
      });
      let sides = 0;
      time('scan for the square outlines', function () {
        const group = new Path2D(), one = new Path2D();
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const k = y * W + x, v = grid[k];
          if (!v) continue;
          const l = x > 0 ? grid[k - 1] : 0, r = x + 1 < W ? grid[k + 1] : 0, u = y > 0 ? grid[k - W] : 0, b = y + 1 < H ? grid[k + W] : 0;
          if (members[v - 1]) {
            if (!(l && members[l - 1])) { group.moveTo(x, y); group.lineTo(x, y + 1); sides++; }
            if (!(r && members[r - 1])) { group.moveTo(x + 1, y); group.lineTo(x + 1, y + 1); sides++; }
            if (!(u && members[u - 1])) { group.moveTo(x, y); group.lineTo(x + 1, y); sides++; }
            if (!(b && members[b - 1])) { group.moveTo(x, y + 1); group.lineTo(x + 1, y + 1); sides++; }
          }
          if (v === index) {
            if (l !== index) { one.moveTo(x, y); one.lineTo(x, y + 1); }
            if (r !== index) { one.moveTo(x + 1, y); one.lineTo(x + 1, y + 1); }
            if (u !== index) { one.moveTo(x, y); one.lineTo(x + 1, y); }
            if (b !== index) { one.moveTo(x, y + 1); one.lineTo(x + 1, y + 1); }
          }
        }
      });
      row.sides = sides;
      time('put the image', function () { hc.putImageData(img, 0, 0); });
      view(function () {});
      time('first draw of the new image', function () { view(function () { ctx.drawImage(M.hilite, 0, 0); }); });
      time('next draw of the image', function () { view(function () { ctx.drawImage(M.hilite, 0, 0); }); });
      const left = Math.max(0, Math.floor(M.viewX)), top = Math.max(0, Math.floor(M.viewY));
      const wide = Math.min(W - left, Math.ceil(copy.width / z) + 2), high = Math.min(H - top, Math.ceil(copy.height / z) + 2);
      time('draw of the part in view', function () {
        view(function () { ctx.drawImage(M.hilite, left, top, wide, high, left, top, wide, high); });
      });
      time('stroke the square outline once', function () {
        view(function () { ctx.lineWidth = 3 / z; ctx.lineCap = 'square'; if (M.groupOutline) ctx.stroke(M.groupOutline); });
      });
      time('stroke the smooth outline once', function () {
        view(function () { ctx.lineWidth = 3 / z; ctx.lineCap = 'square'; if (M.groupOutlineSmooth) ctx.stroke(M.groupOutlineSmooth); });
      });
      // with the edge shift the first frame traces the drawn outlines
      M.render();
      if (M.drawnSelection !== undefined && M.shifted && M.shifted()) {
        time('frame with the drawn outlines kept', function () { M.render(); });
        M.drawnSelection = null;
        time('frame that traces the drawn outlines', function () { M.render(); });
      }
      // what is left of a whole select is the two smooth traces
      M.select(null);
      time('frame without a selection', function () { M.render(); });
    }
  });
  copy.width = 0; copy.height = 0;
  return out;
}

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' selection refreshes', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });
    Object.keys(ZOOMS).forEach(function (zoomKey) {
      ['S', 'F'].forEach(function (mode) {
        Object.keys(WAYS).forEach(function (way) {
          const arm = mode + way;
          test('selection at ' + zoomKey + ' arm ' + arm + ': ' + WAYS[way], async function ({ page }, testInfo) {
            test.skip(testInfo.project.name !== 'chromium-served', 'Measured in Chromium.');
            test.setTimeout(330000);
            const report = { profile:profileKey, zoom:zoomKey, arm:arm, order:process.env.FB_MAP_SELECTION_ORDER || null,
              cpuThrottle:CPU_THROTTLE, campaign:CAMPAIGN_CODE };
            await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
            const cdp = await page.context().newCDPSession(page);
            try {
              report.setup = await page.evaluate(prepareSelection, { way:way, tiles:mode === 'F', center:CENTER,
                counties:COUNTIES, zoom:ZOOMS[zoomKey].zoom });
              await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
              report.paced = await page.evaluate(pacedRefreshes);
              report.paced.checks.forEach(function (row, i) {
                if (!row.png) return;
                Object.keys(row.png).forEach(function (key) {
                  fs.writeFileSync(testInfo.outputPath('outline-' + i + '-' + row.at.replace(/ /g, '-') + '-' + key + '.png'),
                    Buffer.from(row.png[key].split(',')[1], 'base64'));
                });
                delete row.png;
              });
              report.rapid = await page.evaluate(rapidRefreshes, { changes:RAPID });
              report.pan = await page.evaluate(panSelected);
              // two revisions compared as they are skip the parts of the older selection
              if (way === '0' && process.env.FB_MAP_SELECTION_PAIR !== '1') report.split = await page.evaluate(splitSelection, { repeats:6 });
            } finally {
              await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 }).catch(function () {});
              await cdp.detach().catch(function () {});
              fs.writeFileSync(testInfo.outputPath('selection-' + profileKey + '-' + zoomKey + '-' + arm + '.json'),
                JSON.stringify(report));
              console.log('map-selection-arm ' + JSON.stringify({ profile:profileKey, zoom:zoomKey, arm:arm,
                order:report.order, setup:report.setup, checks:report.paced && report.paced.checks }));
            }
            expect(report.setup.supported, 'long task observer').toBe(true);
            expect(report.setup.tiles).toBe(mode === 'F');
            expect(report.setup.settled, 'tiles finished').toBe(true);
            report.paced.checks.forEach(function (row) {
              expect(row.control, row.at + ' shows the selection').toBeGreaterThan(0);
            });
            report.paced.steps.forEach(function (row, i) {
              expect(row.first, 'step ' + i + ' ' + row.kind + ' was drawn').not.toBeNull();
              expect(row.settled, 'step ' + i + ' ' + row.kind + ' began at rest').toBe(true);
            });
          });
        });
      });
    });
  });
});

/* Runs in the page: a season day by day, as it passes at ordinary speed.
   Counts the days that refresh the map and the selections each would change. */
function playSeason(input) {
  const G = FB.game, UI = FB.ui, s = FB.state, w = FB.world, groupOf = UI._shared.mapGroupOf, original = UI.mapDirty;
  let calls = 0;
  UI.mapDirty = function () { calls++; };
  Object.assign(G.auto, { all:true, style:'first', hosts:'manual' });
  G.uiPrefs.hideTips = true; G.uiPrefs.hideBeginnerHints = true;
  if (UI.coachmarkReset) UI.coachmarkReset();
  if (s.player.flags) delete s.player.flags.tutorial;
  const land = w.provs.filter(function (p) { return !p.wasteland; });
  function groups() { return land.map(function (p) { return groupOf(p.id); }); }
  let shown = groups();
  const rows = [], stops = {};
  let days = 0;
  // the season is staged as winter, so that it ends in the yearly world tick;
  // two more world ticks follow directly, then one transfer as the control
  s.date.season = 3;
  for (let guard = 0; guard < input.days * 3; guard++) {
    const turn = s.turn;
    calls = 0;
    let result = 'day';
    if (days < input.days) {
      G.paused = false;
      result = G.passDay({ liveTick:true, deferUi:true });
      if (s.turn !== turn) days++;
    } else if (!stops.tick || stops.tick < 2) { FB.worldTick(s); result = 'tick'; }
    else if (!stops.control) {
      const pid = land.find(function (p) { return s.owner[p.id] && s.owner[p.id] !== s.owner[s.player.provinceId]; }).id;
      FB.transferProvince(s, pid, s.owner[s.player.provinceId]); result = 'control';
    } else break;
    if (result !== 'day') stops[result] = (stops[result] || 0) + 1;
    if (!calls) continue;
    const now = groups(), touched = {};
    let moved = 0;
    now.forEach(function (id, i) { if (id !== shown[i]) { moved++; touched[id] = 1; touched[shown[i]] = 1; } });
    rows.push({ day:days, by:result, calls:calls, moved:moved,
      // counties whose selection would look different after this refresh
      changed:now.filter(function (id) { return id != null && touched[id]; }).length });
    shown = now;
  }
  G.paused = true;
  UI.mapDirty = original;
  return { days:days, stops:stops, land:land.length, refreshes:rows.length, rows:rows,
    home:groupOf(s.player.provinceId), dead:!!s.player.dead };
}

[['476', CAMPAIGN_CODE], ['867', 'PERIOD-867-farmer-london-m-Period'], ['867', 'RISEISL-867-farmer-baghdad-m-Hasan']]
  .forEach(function (start) {
    test('selection in play, a season of ' + start[1], async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'Measured in Chromium.');
      test.setTimeout(240000);
      await startHistoricalGame(page, testInfo, { bookmark:start[0], code:start[1] });
      const report = await page.evaluate(playSeason, { days:90 });
      fs.writeFileSync(testInfo.outputPath('selection-play.json'), JSON.stringify(report));
      console.log('map-selection-play ' + JSON.stringify({ start:start[1], report:report }));
      expect(report.days).toBe(90);
      expect(report.rows.some(function (row) { return row.by === 'control' && row.moved > 0; }), 'the control was seen').toBe(true);
    });
  });
