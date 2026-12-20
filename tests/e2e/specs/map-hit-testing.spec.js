'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_tiles.js', 'js/mapview.js', 'js/map_paint.js', 'js/map_labels.js',
  'js/armies.js', 'js/market.js', 'js/travel.js', 'js/tournaments.js', 'js/ui_misc.js', 'js/util.js',
  'data/map_look.js', 'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE } = require('../support/game/map-performance');

/* With map tiles on, coasts and county borders follow the shared edge shift
   (js/map_paint.js). A tap near a shifted border or coast picks the county
   the player sees, and every overlay lines up with the drawn edges: the
   selection and realm outlines, the focus shade, county and de jure
   borders, the birthplace picker's muted counties, market fills, and the
   markers of war targets, raids, travel, market routes, tournaments and
   settlements. While zooming, the tiles present are stretched and the map
   sharpens once the zoom stops. One fixed 476 campaign, paused. */

const CENTER = 'ravenna';

test.describe.configure({ mode:'parallel' });

/* Runs in the page: shared probes over the drawn map, kept on window. */
function installProbe() {
  const M = FB.map, T = FB.mapTiles, P = FB.mapPaint, w = FB.world;
  const H = {};
  /* the county value (index + 1, 0 for sea) drawn at a world point, and the
     value of the unshifted grid there */
  H.value = function (x, y) { return P.drawnCell(w.grid, w.W, w.H, x, y); };
  H.gridValue = function (x, y) {
    const cx = Math.floor(x), cy = Math.floor(y);
    return cx < 0 || cy < 0 || cx >= w.W || cy >= w.H ? 0 : w.grid[cy * w.W + cx];
  };
  /* the drawn value when a ring of radius r around the point shows the same, else -1 */
  H.stable = function (x, y, r) {
    const v = H.value(x, y);
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      if (H.value(x + r * Math.cos(a), y + r * Math.sin(a)) !== v) return -1;
    }
    return v;
  };
  H.show = function (center, zoom) {
    FB.game.setPaused(true);
    T.setEnabled(true);
    M.centerOn(center, zoom, true);
    T.flush();
    if (FB.mapLabels) FB.mapLabels.flush();
    M.render();
  };
  /* the whole cells inside the canvas, margin cells in from its edges */
  H.viewCells = function (margin) {
    const z = M.zoom;
    return { x0:Math.max(1, Math.ceil(M.viewX + margin)), y0:Math.max(1, Math.ceil(M.viewY + margin)),
      x1:Math.min(w.W - 2, Math.floor(M.viewX + M.canvas.width / z - margin)),
      y1:Math.min(w.H - 2, Math.floor(M.viewY + M.canvas.height / z - margin)) };
  };
  /* points on the drawn edges between two values, between the centres of
     neighbouring cells in view, with only those two values within 0.22 of
     the point; t is where the edge crosses (the grid's edge is at 0.5) */
  H.boundaries = function () {
    const r = H.viewCells(1), out = [];
    for (let y = r.y0; y < r.y1; y++) {
      for (let x = r.x0; x < r.x1; x++) {
        for (let k = 0; k < 2; k++) {
          const dx = k ? 0 : 1, dy = k ? 1 : 0, ax = x + 0.5, ay = y + 0.5;
          const va = H.value(ax, ay), vb = H.value(ax + dx, ay + dy);
          if (va === vb) continue;
          let lo = 0, hi = 1;
          for (let i = 0; i < 24; i++) {
            const m = (lo + hi) / 2;
            if (H.value(ax + dx * m, ay + dy * m) === va) lo = m; else hi = m;
          }
          const t = (lo + hi) / 2, px = ax + dx * t, py = ay + dy * t;
          if (H.value(px - dx * 0.2, py - dy * 0.2) !== va || H.value(px + dx * 0.2, py + dy * 0.2) !== vb) continue;
          let clean = true;
          for (let i = 0; i < 12 && clean; i++) {
            const a = i * Math.PI / 6, v = H.value(px + 0.22 * Math.cos(a), py + 0.22 * Math.sin(a));
            if (v !== va && v !== vb) clean = false;
          }
          if (clean) out.push({ x:px, y:py, a:va, b:vb, t:t });
        }
      }
    }
    return out;
  };
  /* points in view at least r from every drawn edge */
  H.interior = function (r, step) {
    const c = H.viewCells(1), out = [];
    for (let y = c.y0 + 0.25; y < c.y1; y += step) {
      for (let x = c.x0 + 0.25; x < c.x1; x += step) {
        const v = H.stable(x, y, r);
        if (v >= 0) out.push({ x:x, y:y, v:v });
      }
    }
    return out;
  };
  H.spread = function (list, most) {
    if (list.length <= most) return list;
    const out = [];
    for (let i = 0; i < most; i++) out.push(list[Math.floor(i * list.length / most)]);
    return out;
  };
  const scratch = document.createElement('canvas').getContext('2d'), S = 16;
  /* a world point within width/2 of a stroked path (paths in world units) */
  H.inStroke = function (paths, x, y, width) {
    scratch.setTransform(S, 0, 0, S, 0, 0);
    scratch.lineWidth = width;
    scratch.lineCap = 'round';
    scratch.lineJoin = 'round';
    for (let i = 0; i < paths.length; i++) if (paths[i] && scratch.isPointInStroke(paths[i], x * S, y * S)) return true;
    return false;
  };
  H.inPath = function (path, x, y) {
    scratch.setTransform(S, 0, 0, S, 0, 0);
    return scratch.isPointInPath(path, x * S, y * S, 'nonzero');
  };
  H.css = function (color) { scratch.fillStyle = '#000'; scratch.fillStyle = color; return scratch.fillStyle; };
  /* a stroke set against the drawn edges: every edge point where line(a, b)
     is on the stroke, every point far from any edge and every edge point
     without a line off it */
  H.checkStrokes = function (pathsOf, line, most) {
    const edges = H.boundaries();
    const paths = typeof pathsOf === 'function' ? null : pathsOf;
    function near(x, y) { return paths || pathsOf(x, y); }
    const on = H.spread(edges.filter(function (b) { return line(b.a, b.b); }), most);
    const off = H.spread(edges.filter(function (b) { return !line(b.a, b.b); }), most);
    const far = H.spread(H.interior(0.35, 0.5), most);
    const out = { on:on.length, missed:0, moved:0, off:off.length, offHit:0, far:far.length, farHit:0 };
    on.forEach(function (b) {
      if (!H.inStroke(near(b.x, b.y), b.x, b.y, 0.12)) out.missed++;
      if (Math.abs(b.t - 0.5) > 0.1) out.moved++;
    });
    off.forEach(function (b) { if (H.inStroke(near(b.x, b.y), b.x, b.y, 0.12)) out.offHit++; });
    far.forEach(function (p) { if (H.inStroke(near(p.x, p.y), p.x, p.y, 0.12)) out.farHit++; });
    return out;
  };
  /* the cached border paths of the 64-cell tiles near a point; tiles maps
     'tx:ty' to a path or a list of paths */
  H.tilePaths = function (tiles) {
    const list = Object.keys(tiles).map(function (key) {
      const parts = key.split(':'), tx = +parts[0], ty = +parts[1], v = tiles[key];
      return { x0:tx * 64 - 1, y0:ty * 64 - 1, x1:tx * 64 + 65, y1:ty * 64 + 65, paths:Array.isArray(v) ? v : [v] };
    });
    return function (x, y) {
      let out = [];
      list.forEach(function (t) {
        if (x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1) out = out.concat(t.paths);
      });
      return out;
    };
  };
  /* a county's drawn shape against the drawn values around it */
  H.checkShape = function (pr, most) {
    const shape = FB.provinceShape(pr.id), b = FB.provinceBounds(pr.id), index = pr.idx + 1;
    const out = { points:0, wrong:0, shifted:0, ok:!!shape };
    if (!shape || !b) return out;
    const pts = [];
    for (let y = b.minY - 0.8; y < b.maxY + 1.8; y += 0.37) {
      for (let x = b.minX - 0.8; x < b.maxX + 1.8; x += 0.37) {
        const v = H.stable(x, y, 0.12);
        if (v >= 0) pts.push({ x:x, y:y, v:v });
      }
    }
    H.spread(pts, most).forEach(function (p) {
      out.points++;
      if (H.inPath(shape, p.x, p.y) !== (p.v === index)) out.wrong++;
      if ((H.gridValue(p.x, p.y) === index) !== (p.v === index)) out.shifted++;
    });
    return out;
  };
  /* counties whose centre lies in view */
  H.visibleCounties = function (margin) {
    const z = M.zoom, x0 = M.viewX + margin, y0 = M.viewY + margin;
    const x1 = M.viewX + M.canvas.width / z - margin, y1 = M.viewY + M.canvas.height / z - margin;
    return w.provs.filter(function (pr) {
      return !pr.wasteland && pr.cx > x0 && pr.cx < x1 && pr.cy > y0 && pr.cy < y1;
    });
  };
  /* a recorded marker at screen point (sx, sy): its world point and the grid point it stands for */
  H.markAt = function (sx, sy) {
    const z = M.zoom, x = M.viewX + sx / z, y = M.viewY + sy / z, g = M.gridPoint(x, y);
    return { x:x, y:y, gx:g[0], gy:g[1] };
  };
  window.hitProbe = H;
  return { W:w.W, H:w.H };
}

test.describe('map hit testing and overlays with the edge shift', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('a tap near a shifted border or coast picks the county drawn under it', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installProbe);
    const found = await page.evaluate(function (center) {
      const H = window.hitProbe, M = FB.map, w = FB.world;
      H.show(center, 14);
      const z = M.zoom, rect = M.canvas.getBoundingClientRect();
      const picks = { border:[], coastSea:[], coastLand:[] };
      function far(list, X, Y) {
        return list.every(function (p) { return Math.abs(p.X - X) + Math.abs(p.Y - Y) > 60; });
      }
      for (let Y = 60; Y < M.canvas.height - 60; Y += 3) {
        for (let X = 60; X < M.canvas.width - 60; X += 3) {
          const wx = M.viewX + X / z, wy = M.viewY + Y / z;
          const d = H.value(wx, wy), g = H.gridValue(wx, wy);
          if (d === g) continue;
          const kind = d && g ? 'border' : g ? 'coastSea' : 'coastLand';
          if (picks[kind].length >= 4 || !far(picks[kind], X, Y)) continue;
          // the whole neighbourhood of the tap shows the same county
          if (H.stable(wx, wy, 2.5 / z) !== d) continue;
          const cx = rect.left + X / M.dpr, cy = rect.top + Y / M.dpr;
          if (document.elementFromPoint(cx, cy) !== M.canvas) continue;
          picks[kind].push({ X:X, Y:Y, cx:cx, cy:cy, drawn:d ? w.provs[d - 1].id : null,
            grid:FB.provinceAtGrid(wx, wy) ? FB.provinceAtGrid(wx, wy).id : null });
        }
      }
      window.hitTaps = [];
      const original = M.onTap;
      window.hitTapRestore = function () { M.onTap = original; };
      // record what a tap resolves to; the panels it would open are not under test
      M.onTap = function (pr, gx, gy, site) {
        window.hitTaps.push({ id:pr ? pr.id : null, gx:gx, gy:gy, site:!!site });
      };
      return { picks:picks, markShift:M.markShift };
    }, CENTER);
    expect(found.markShift).toBe(true);
    const all = [].concat(found.picks.border, found.picks.coastSea, found.picks.coastLand);
    expect(found.picks.border.length, 'taps near shifted county borders').toBeGreaterThanOrEqual(2);
    expect(found.picks.coastSea.length + found.picks.coastLand.length, 'taps near shifted coasts').toBeGreaterThanOrEqual(2);
    for (const pick of all) await page.mouse.click(pick.cx, pick.cy);
    const result = await page.evaluate(function () {
      const w = FB.world, P = FB.mapPaint;
      window.hitTapRestore();
      return window.hitTaps.map(function (tap) {
        const v = P.drawnAt(w.grid, w.W, w.H, tap.gx, tap.gy);
        return { id:tap.id, gridPointShows:v ? w.provs[v - 1].id : null };
      });
    });
    expect(result.length, 'one tap per click').toBe(all.length);
    all.forEach(function (pick, i) {
      const label = 'tap at ' + pick.X + ',' + pick.Y;
      expect(pick.drawn, label + ' drawn county differs from the grid').not.toBe(pick.grid);
      expect(result[i].id, label + ' picks the drawn county').toBe(pick.drawn);
      // the grid point handed on with the tap shows the same county
      expect(result[i].gridPointShows, label + ' grid point').toBe(pick.drawn);
    });
  });

  test('outlines, county borders and de jure borders run along the drawn edges', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installProbe);
    const result = await page.evaluate(function (center) {
      const H = window.hitProbe, M = FB.map, w = FB.world;
      H.show(center, 14);
      // county borders: every drawn edge between two different values
      const county = H.checkStrokes(H.tilePaths(M.countyBorderCache.tiles), function () { return true; }, 160);
      // de jure duchy borders: edges between counties of different duchies
      M.setDejureBorders('duchy');
      M.render();
      const cache = M.dejureBorderCache.duchy;
      const dejurePaths = Object.keys(cache.tiles);
      const dejure = H.checkStrokes(H.tilePaths(cache.tiles), function (a, b) {
        return (cache.keys[a] || null) !== (cache.keys[b] || null);
      }, 160);
      M.setDejureBorders(null);
      // the selected county and its group (counties west of the centre)
      const home = w.byId[center];
      const groupOf = function (pid) { return w.byId[pid].cx < home.cx ? 'west' : 'east'; };
      M.select(center, groupOf);
      M.render();
      const drawn = M.drawnSelection;
      const sel = home.idx + 1;
      const selected = H.checkStrokes([drawn && drawn.selected], function (a, b) { return (a === sel) !== (b === sel); }, 120);
      const member = function (v) { return !!(v && M.focusMembers[v - 1]); };
      const group = H.checkStrokes([drawn && drawn.group], function (a, b) { return member(a) !== member(b); }, 120);
      // the province outline every overlay uses
      const outline = H.checkStrokes([FB.provinceOutline(center)], function (a, b) { return (a === sel) !== (b === sel); }, 120);
      // a refresh with the same group keeps both paths, another group does not
      M.select(center, groupOf);
      M.render();
      const kept = M.drawnSelection === drawn;
      M.select(center, function (pid) { return pid === center ? 'alone' : null; });
      M.render();
      const alone = M.drawnSelection, joined = { kept:kept, changed:alone !== drawn && !!alone.group,
        shape:drawn.selected === FB.provinceShape(center) && alone.selected === drawn.selected };
      M.select(null);
      return { county:county, dejure:dejure, selected:selected, group:group, outline:outline, joined:joined,
        hasDrawn:!!(drawn && drawn.selected && drawn.group), dejureTiles:dejurePaths.length };
    }, CENTER);
    expect(result.hasDrawn).toBe(true);
    expect(result.joined).toEqual({ kept:true, changed:true, shape:true });
    expect(result.dejureTiles).toBeGreaterThan(0);
    ['county', 'dejure', 'selected', 'group', 'outline'].forEach(function (name) {
      const r = result[name];
      expect(r.on, name + ' edge points checked').toBeGreaterThan(10);
      expect(r.moved, name + ' edge points off the grid lines').toBeGreaterThan(0);
      expect(r.missed, name + ' drawn edge points off the stroke').toBe(0);
      expect(r.farHit, name + ' points far from any edge on the stroke').toBe(0);
      if (name !== 'county') expect(r.offHit, name + ' edges without a line stroked').toBe(0);
    });
    expect(result.dejure.off, 'edges inside a duchy').toBeGreaterThan(0);
  });

  test('troop county outlines at far zoom stroke the joined drawn shape with tiles on', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installProbe);
    const result = await page.evaluate(function (center) {
      const H = window.hitProbe, M = FB.map, T = FB.mapTiles, w = FB.world, s = FB.state;
      H.show(center, 14);
      // the joined shape runs along the drawn edges of its county and no other edge
      const index = w.byId[center].idx + 1;
      const edges = H.checkStrokes([FB.provinceShape(center)], function (a, b) { return (a === index) !== (b === index); }, 120);

      // one host in the centre county and in two of its neighbours
      const pids = [center].concat(Object.keys(w.adj[center]).sort().filter(function (id) {
        return w.byId[id] && !w.byId[id].wasteland;
      }).slice(0, 2));
      const realm = Object.keys(s.realms).sort().find(function (id) { return id !== 'player' && s.realms[id].alive; });
      FB.selectArmy(null);
      s.armies = pids.map(function (pid, i) {
        return { id:'outline-host-' + i, realm:realm, at:pid, from:pid, men:400, size:400,
          units:{ levy:400 }, path:[], moveLeft:0, supply:100 };
      });
      // the paths one frame strokes, told apart by county and kind
      function strokes(view) {
        view();
        if (T.active()) T.flush();
        const kinds = new Map();
        pids.forEach(function (pid) {
          const shape = FB.provinceShape(pid);
          if (shape) kinds.set(shape, 'shape ' + pid);
          kinds.set(FB.provinceOutline(pid), 'outline ' + pid);
        });
        const seen = {}, ctx = M.ctx;
        ctx.stroke = function (path) {
          const kind = kinds.get(path);
          if (kind) seen[kind] = (seen[kind] || 0) + 1;
          return CanvasRenderingContext2D.prototype.stroke.apply(ctx, arguments);
        };
        try { M.render(); } finally { delete ctx.stroke; }
        return { zoom:M.zoom, seen:seen };
      }
      const far = function () { M.fitView(); };
      const tiles = strokes(far);
      const nearer = strokes(function () { M.centerOn(center, 1.4, true); });
      T.setEnabled(false);
      const plain = strokes(far);
      return { pids:pids, edges:edges, tiles:tiles, nearer:nearer, plain:plain, shapeWithoutTiles:FB.provinceShape(center) };
    }, CENTER);
    expect(result.edges.on, 'edge points checked').toBeGreaterThan(10);
    expect(result.edges.moved, 'edge points off the grid lines').toBeGreaterThan(0);
    expect(result.edges.missed, 'drawn edge points off the stroke').toBe(0);
    expect(result.edges.farHit, 'points far from any edge on the stroke').toBe(0);
    expect(result.edges.offHit, 'other edges stroked').toBe(0);
    expect(result.pids.length).toBe(3);
    const twice = function (kind) {
      const out = {};
      result.pids.forEach(function (pid) { out[kind + ' ' + pid] = 2; });
      return out;
    };
    expect(result.tiles.zoom).toBeLessThan(1.35);
    expect(result.tiles.seen, 'tiles on: each county twice, as a joined shape').toEqual(twice('shape'));
    expect(result.nearer.seen, 'no troop county outline from zoom 1.35').toEqual({});
    expect(result.plain.zoom).toBeLessThan(1.35);
    expect(result.shapeWithoutTiles).toBeNull();
    expect(result.plain.seen, 'tiles off: each county twice, as its outline').toEqual(twice('outline'));
  });

  test('close county borders keep their traced lines through ownership changes with tiles on', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installProbe);
    const result = await page.evaluate(function (center) {
      const H = window.hitProbe, M = FB.map, T = FB.mapTiles, P = FB.mapPaint, w = FB.world, s = FB.state;
      const realms = Object.keys(s.realms).sort().filter(function (id) { return id !== 'player' && s.realms[id].alive; });
      const index = w.byId[center].idx + 1;
      // one realm holds every county; the centre county gets the given owner and holder
      function assign(owner, holder) {
        M.setOwnerFns(function (pid) { return pid === center ? owner : realms[0]; }, M.colorOf, M.capitals,
          function (pid) { return pid === center ? holder : realms[0]; }, M.colorOpacityOf);
        M.buildBase();
      }
      // how often one frame traces edges: each trace places its points through one shift block
      function traces() {
        const block = P.shiftBlock;
        let n = 0;
        P.shiftBlock = function () { n++; return block.apply(P, arguments); };
        try { M.render(); } finally { P.shiftBlock = block; }
        return n;
      }
      // each strength of the drawn borders against the edges that should have it
      function ofStrength(cls) {
        const tiles = M.countyBorderCache.tiles, own = {};
        Object.keys(tiles).forEach(function (id) { own[id] = tiles[id][cls]; });
        return H.tilePaths(own);
      }
      // the centre county's own edges towards other held counties, on the given strength
      function around(cls) {
        return H.checkStrokes(ofStrength(cls), function (a, b) {
          return !!a && !!b && (a === index || b === index) && !w.provs[a - 1].wasteland && !w.provs[b - 1].wasteland;
        }, 80);
      }
      function strengths(ofCenter) {
        return [0, 1, 2].map(function (cls) {
          return H.checkStrokes(ofStrength(cls), function (a, b) {
            if (!a || !b || w.provs[a - 1].wasteland !== w.provs[b - 1].wasteland) return cls === 2;
            return cls === (a === index || b === index ? ofCenter : 0);
          }, 80);
        });
      }
      const out = { realms:realms.length, states:[] };
      M.select(null);
      assign(realms[0], realms[0]);
      H.show(center, 14);
      const canvas = M.countyBorderCanvas;
      [[0, 0, 0], [0, 1, 1], [1, 1, 2], [0, 0, 0]].forEach(function (step) {
        assign(realms[step[0]], realms[step[1]]);
        const traced = traces();
        out.states.push({ traced:traced, sameCanvas:M.countyBorderCanvas === canvas && M.countyBorderCache.canvas === canvas,
          around:around(step[2]), strengths:strengths(step[2]) });
      });

      // the store is bounded: after many other views the first one is traced again, the last one is not
      M.centerOn(center, 8, true);
      const home = { x:M.viewX, y:M.viewY };
      out.homeFirst = traces();
      out.homeAgain = (assign(realms[0], realms[0]), traces());
      let last = null;
      out.views = 0;
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 8; x++) {
          const view = { x:x * 128 + 8, y:y * 128 + 8 };
          if (Math.abs(view.x - home.x) < 256 && Math.abs(view.y - home.y) < 256) continue;
          M.viewX = view.x; M.viewY = view.y;
          M.render();
          last = view; out.views++;
        }
      }
      assign(realms[0], realms[0]);
      M.viewX = last.x; M.viewY = last.y;
      out.lastAgain = traces();
      M.viewX = home.x; M.viewY = home.y;
      out.homeDropped = traces();

      // a change away from the close band lets the canvas go
      M.fitView();
      assign(realms[0], realms[0]);
      out.farCanvas = M.countyBorderCanvas === null;

      // without tiles the borders are the grid's own and nothing is kept
      T.setEnabled(false);
      M.centerOn(center, 14, true);
      out.plainTraces = traces();
      const plain = M.countyBorderCanvas;
      out.plainShifted = M.countyBorderCache.shifted;
      assign(realms[0], realms[0]);
      out.plainDropped = M.countyBorderCanvas === null;
      M.render();
      out.plainNew = !!M.countyBorderCanvas && M.countyBorderCanvas !== plain;
      return out;
    }, CENTER);
    expect(result.realms).toBeGreaterThan(1);
    result.states.forEach(function (state, i) {
      const label = 'change ' + i;
      expect(state.traced, label + ' reads no edges from the grid').toBe(0);
      expect(state.sameCanvas, label + ' paints the same canvas').toBe(true);
      state.strengths.forEach(function (r, cls) {
        const name = label + ' strength ' + cls;
        expect(r.missed, name + ' edge points off the stroke').toBe(0);
        expect(r.offHit, name + ' edges of another strength').toBe(0);
        expect(r.farHit, name + ' points far from any edge').toBe(0);
      });
      expect(state.strengths[0].on, label + ' plain county edges').toBeGreaterThan(10);
      expect(state.around.on, label + ' edges around the changed county').toBeGreaterThan(10);
      expect(state.around.missed, label + ' edges around the changed county off their strength').toBe(0);
    });
    expect(result.views).toBeGreaterThan(30);
    expect(result.homeFirst, 'new tiles are traced').toBeGreaterThan(0);
    expect(result.homeAgain, 'kept through a change').toBe(0);
    expect(result.lastAgain, 'the last view is kept').toBe(0);
    expect(result.homeDropped, 'the oldest view was dropped').toBeGreaterThan(0);
    expect(result.farCanvas, 'no canvas kept away from the close band').toBe(true);
    expect(result.plainTraces, 'tiles off: no drawn edges').toBe(0);
    expect(result.plainShifted).toBe(false);
    expect(result.plainDropped, 'tiles off: the canvas goes with the change').toBe(true);
    expect(result.plainNew).toBe(true);
  });

  test('the focus shade and the market colors fill the drawn county shapes', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installProbe);
    const result = await page.evaluate(function (center) {
      const H = window.hitProbe, M = FB.map, w = FB.world;
      H.show(center, 14);
      const counties = H.visibleCounties(-2);
      // each drawn county shape holds exactly the points drawn as that county
      const shapes = { counties:0, points:0, wrong:0, shifted:0, missing:0 };
      H.spread(counties, 24).forEach(function (pr) {
        const r = H.checkShape(pr, 220);
        if (!r.ok) { shapes.missing++; return; }
        shapes.counties++; shapes.points += r.points; shapes.wrong += r.wrong; shapes.shifted += r.shifted;
      });
      /* every county a fill may reach: the frame fills each county whose
         bounds come near the view, wasteland and off-centre ones included */
      const shapeOwner = new Map();
      const vx0 = M.viewX - 3, vy0 = M.viewY - 3;
      const vx1 = M.viewX + M.canvas.width / M.zoom + 3, vy1 = M.viewY + M.canvas.height / M.zoom + 3;
      w.provs.forEach(function (pr) {
        const b = FB.provinceBounds(pr.id);
        if (!b || b.maxX < vx0 || b.minX > vx1 || b.maxY < vy0 || b.minY > vy1) return;
        shapeOwner.set(FB.provinceShape(pr.id), pr);
      });
      function recordFills(run) {
        const fills = [], proto = CanvasRenderingContext2D.prototype, fill = proto.fill;
        proto.fill = function (path) {
          if (path instanceof Path2D) fills.push({ pr:shapeOwner.get(path) || null, style:this.fillStyle });
          return fill.apply(this, arguments);
        };
        try { run(); } finally { proto.fill = fill; }
        return fills;
      }
      // the focus shade: every county in view outside the group, along its drawn shape
      const home = w.byId[center];
      const groupOf = function (pid) { return w.byId[pid].cx < home.cx ? 'west' : 'east'; };
      const shadeFills = recordFills(function () { M.select(center, groupOf); M.render(); });
      const shade = H.css('rgba(18,28,38,0.2196)');
      const shaded = {};
      let foreign = 0;
      shadeFills.forEach(function (f) {
        if (f.style !== shade) return;
        if (!f.pr) { foreign++; return; }
        shaded[f.pr.id] = true;
      });
      let shadeWrong = 0, shadeCount = 0;
      counties.forEach(function (pr) {
        const outside = !M.focusMembers[pr.idx];
        if (outside) shadeCount++;
        if (!!shaded[pr.id] !== outside) shadeWrong++;
      });
      M.select(null);
      // market colors: each county's price color along its drawn shape
      const market = FB.ensureMarket(FB.state);
      const good = market && market.goods[0];
      M.marketGood = good;
      const colors = FB.marketOverlayColors(good) || [];
      const marketFills = recordFills(function () { M.render(); });
      M.marketGood = null;
      M.render();
      let colored = 0, marketWrong = 0;
      const filled = {};
      marketFills.forEach(function (f) { if (f.pr) filled[f.pr.id] = f.style; });
      counties.forEach(function (pr) {
        const want = colors[pr.idx];
        if (!want) { if (filled[pr.id]) marketWrong++; return; }
        colored++;
        if (filled[pr.id] !== H.css(want)) marketWrong++;
      });
      return { shapes:shapes, shadeCount:shadeCount, shadeWrong:shadeWrong, foreign:foreign,
        good:good || null, colored:colored, marketWrong:marketWrong, counties:counties.length };
    }, CENTER);
    expect(result.counties).toBeGreaterThan(4);
    expect(result.shapes.missing).toBe(0);
    expect(result.shapes.points).toBeGreaterThan(500);
    expect(result.shapes.shifted, 'points the shift moves to another county').toBeGreaterThan(0);
    expect(result.shapes.wrong, 'points inside a drawn shape but drawn as another county, or the reverse').toBe(0);
    expect(result.shadeCount, 'counties shaded outside the group').toBeGreaterThan(0);
    expect(result.shadeWrong, 'counties shaded along their drawn shape').toBe(0);
    expect(result.foreign, 'shade fills that are not county shapes').toBe(0);
    expect(result.good).toBeTruthy();
    expect(result.colored, 'counties with a market color').toBeGreaterThan(0);
    expect(result.marketWrong, 'market colors on the drawn county shapes').toBe(0);
  });

  test('the birthplace picker mutes the counties drawn under each pixel', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installProbe);
    const result = await page.evaluate(function (center) {
      const H = window.hitProbe, M = FB.map, T = FB.mapTiles, w = FB.world;
      H.show(center, 14);
      const el = M.canvas, z = M.zoom, sx = M.viewX, sy = M.viewY;
      const scratch = document.createElement('canvas');
      scratch.width = el.width; scratch.height = el.height;
      const sc = scratch.getContext('2d');
      function backdrop() {
        T.flush();
        sc.imageSmoothingEnabled = false;
        T.draw(sc, sx, sy, z, 1);
        return sc.getImageData(0, 0, el.width, el.height).data;
      }
      const before = backdrop();
      const fns = [M.ownerOf, M.colorOf, M.capitals, M.holderOf, M.colorOpacityOf, M.mutedOf];
      const muted = function (pid) { return w.byId[pid].idx % 2 === 0; };
      M.setOwnerFns(fns[0], fns[1], fns[2], fns[3], fns[4], muted);
      M.buildBase();
      const after = backdrop();
      M.setOwnerFns(fns[0], fns[1], fns[2], fns[3], fns[4], fns[5]);
      M.buildBase();
      T.flush();
      const out = { mutedPixels:0, mutedChanged:0, plainPixels:0, plainChanged:0, shifted:0, shiftedRight:0 };
      for (let Y = 4; Y < el.height - 4; Y += 3) {
        for (let X = 4; X < el.width - 4; X += 3) {
          const wx = sx + (X + 0.5) / z, wy = sy + (Y + 0.5) / z;
          const v = H.stable(wx, wy, 0.2);
          if (v <= 0) continue;
          const o = (Y * el.width + X) * 4;
          const changed = before[o] !== after[o] || before[o + 1] !== after[o + 1] || before[o + 2] !== after[o + 2];
          const isMuted = (v - 1) % 2 === 0;
          if (isMuted) { out.mutedPixels++; if (changed) out.mutedChanged++; }
          else { out.plainPixels++; if (changed) out.plainChanged++; }
          const g = H.gridValue(wx, wy);
          if (g > 0 && ((g - 1) % 2 === 0) !== isMuted) {
            out.shifted++;
            if (changed === isMuted) out.shiftedRight++;
          }
        }
      }
      return out;
    }, CENTER);
    expect(result.mutedPixels).toBeGreaterThan(1000);
    expect(result.plainPixels).toBeGreaterThan(1000);
    // river pixels keep the ground's color, muted or not
    expect(result.mutedChanged / result.mutedPixels, 'muted pixels changed').toBeGreaterThanOrEqual(0.95);
    expect(result.plainChanged / result.plainPixels, 'pixels of other counties changed').toBeLessThanOrEqual(0.005);
    expect(result.shifted, 'pixels the shift moves to another county').toBeGreaterThan(20);
    expect(result.shiftedRight / result.shifted, 'muting follows the drawn county there').toBeGreaterThanOrEqual(0.95);
  });

  test('war targets, raids, travel, market routes, tournaments and settlements stand on their drawn counties',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      await page.evaluate(installProbe);
      const result = await page.evaluate(function (center) {
        const H = window.hitProbe, M = FB.map, w = FB.world, P = FB.mapPaint;
        // markers sit where the inverse of the shift puts their point, to a few hundredths of a cell
        const NEAR = 0.05;
        H.show(center, 8);
        /* counties whose centre the drawn map shows as the county itself,
           with room around it for the few hundredths the inverse shift may miss by */
        const counties = H.visibleCounties(3).filter(function (pr) {
          for (let k = 0; k < 9; k++) {
            const dx = k === 8 ? 0 : 0.08 * Math.cos(k * Math.PI / 4), dy = k === 8 ? 0 : 0.08 * Math.sin(k * Math.PI / 4);
            if (P.drawnAt(w.grid, w.W, w.H, pr.cx + dx, pr.cy + dy) !== pr.idx + 1) return false;
          }
          return true;
        });
        const pick = function (from, n) { return H.spread(counties.slice(from), n).map(function (pr) { return pr.id; }); };
        const war = pick(0, 6), raid = pick(1, 6), travel = pick(2, 6), route = pick(3, 4), games = pick(4, 3);
        M.warTargets = war; M.warSelected = null; M.warClaimLinks = [];
        M.raidTargets = raid; M.raidSelected = null;
        M.travelTargets = travel; M.travelPreview = null;
        const market = FB.ensureMarket(FB.state), good = market.goods[0];
        M.marketGood = good;
        // record the points each overlay draws at
        const proto = CanvasRenderingContext2D.prototype, saved = {};
        let current = null;
        const points = { war:[], raid:[], travel:[], route:[] };
        ['arc', 'moveTo', 'lineTo', 'rect'].forEach(function (name) {
          saved[name] = proto[name];
          proto[name] = function (a, b, c, d) {
            if (current) {
              if (name === 'rect') points[current].push([a + c / 2, b + d / 2]);
              else points[current].push([a, b]);
            }
            return saved[name].apply(this, arguments);
          };
        });
        const wrapped = { renderWarTargetOverlay:'war', renderRaidOverlay:'raid', renderTravel:'travel',
          renderMarketRoutes:'route' };
        const originals = {};
        Object.keys(wrapped).forEach(function (name) {
          originals[name] = FB[name];
          FB[name] = function () {
            current = wrapped[name];
            try { return originals[name].apply(this, arguments); } finally { current = null; }
          };
        });
        const routeLines = FB.marketRouteLines, active = FB.tournaments.active, enabled = FB.systemEnabled;
        FB.marketRouteLines = function () { return [{ kind:'venture', goodId:good, route:route }]; };
        const events = games.filter(function (pid) {
          const group = w.sitesByProv[pid];
          return group && group.list[0];
        }).map(function (pid, i) { return { id:'hit-test-' + i, provinceId:pid, settlement:0 }; });
        FB.tournaments.active = function () { return events; };
        FB.systemEnabled = function (state, id) { return id === 'tournaments' ? true : enabled.apply(this, arguments); };
        M.eventsOverlay = true;
        try { M.render(); }
        finally {
          Object.keys(saved).forEach(function (name) { proto[name] = saved[name]; });
          Object.keys(originals).forEach(function (name) { FB[name] = originals[name]; });
          FB.marketRouteLines = routeLines; FB.tournaments.active = active; FB.systemEnabled = enabled;
        }
        const tournaments = M.visibleEvents.map(function (c) { return [c.x, c.y]; });
        const sites = M.visibleSites.map(function (s) {
          const site = w.sitesByProv[s.pid].list[s.index];
          return { at:[s.x, s.y], gx:site.x, gy:site.y, pid:s.pid };
        });
        M.eventsOverlay = false;
        M.warTargets = []; M.raidTargets = []; M.travelTargets = []; M.marketGood = null;
        M.render();
        /* each marker: the grid point it stands for is one of its overlay's
           county centres, and the county drawn under it is that county */
        function check(list, ids, pointOf) {
          const out = { markers:list.length, unmatched:0, wrongCounty:0, moved:0, hit:{}, oldMiss:0 };
          list.forEach(function (s) {
            const m = H.markAt(s[0], s[1]);
            const match = ids.filter(function (id) {
              const g = pointOf(id);
              return Math.abs(g[0] - m.gx) < NEAR && Math.abs(g[1] - m.gy) < NEAR;
            })[0];
            if (!match) { out.unmatched++; return; }
            out.hit[match] = true;
            const g = pointOf(match);
            if (Math.abs(m.x - g[0]) + Math.abs(m.y - g[1]) > 0.05) out.moved++;
            const drawn = M.countyAt(m.x, m.y);
            if (!drawn || drawn.id !== match) out.wrongCounty++;
            // where the unshifted point would have put it
            const old = M.countyAt(g[0], g[1]);
            if (!old || old.id !== match) out.oldMiss++;
          });
          out.distinct = Object.keys(out.hit).length;
          delete out.hit;
          return out;
        }
        const centre = function (pid) { return [w.byId[pid].cx, w.byId[pid].cy]; };
        const markers = {
          war:check(points.war, war, centre),
          raid:check(points.raid, raid, centre),
          travel:check(points.travel, travel, centre),
          route:check(points.route, route, centre)
        };
        // a tournament stands on its settlement's point
        const siteOf = function (id) {
          const e = events.filter(function (ev) { return ev.id === id; })[0];
          const site = w.sitesByProv[e.provinceId].list[0];
          return [site.x, site.y];
        };
        let tourUnmatched = 0, tourMoved = 0;
        tournaments.forEach(function (t) {
          const m = H.markAt(t[0], t[1]);
          const ok = events.some(function (e) {
            const g = siteOf(e.id);
            if (Math.abs(g[0] - m.gx) < NEAR && Math.abs(g[1] - m.gy) < NEAR) {
              if (Math.abs(m.x - g[0]) + Math.abs(m.y - g[1]) > 0.05) tourMoved++;
              return true;
            }
            return false;
          });
          if (!ok) tourUnmatched++;
        });
        let siteUnmatched = 0, siteMoved = 0;
        sites.forEach(function (s) {
          const m = H.markAt(s.at[0], s.at[1]);
          if (Math.abs(s.gx - m.gx) > NEAR || Math.abs(s.gy - m.gy) > NEAR) siteUnmatched++;
          if (Math.abs(m.x - s.gx) + Math.abs(m.y - s.gy) > 0.05) siteMoved++;
          /* a settlement is drawn inside the county it belongs to when its
             point is, away from the drawn edge */
          const v = P.drawnAt(w.grid, w.W, w.H, s.gx, s.gy);
          if (v && w.provs[v - 1].id === s.pid && H.stable(m.x, m.y, 0.08) === v &&
              M.countyAt(m.x, m.y).id !== s.pid) siteUnmatched++;
        });
        return { markShift:M.markShift, markers:markers, counts:{ war:war.length, raid:raid.length,
          travel:travel.length, route:route.length, events:events.length },
          tournaments:{ markers:tournaments.length, unmatched:tourUnmatched, moved:tourMoved },
          sites:{ markers:sites.length, unmatched:siteUnmatched, moved:siteMoved } };
      }, CENTER);
      expect(result.markShift).toBe(true);
      Object.keys(result.markers).forEach(function (name) {
        const r = result.markers[name];
        expect(r.markers, name + ' markers drawn').toBeGreaterThan(0);
        expect(r.unmatched, name + ' markers off their county centres').toBe(0);
        expect(r.distinct, name + ' every county marked').toBe(result.counts[name]);
        expect(r.wrongCounty, name + ' markers outside their drawn county').toBe(0);
        expect(r.moved, name + ' markers moved with the shift').toBeGreaterThan(0);
      });
      expect(result.counts.events).toBeGreaterThan(0);
      expect(result.tournaments.markers, 'tournament markers drawn').toBeGreaterThan(0);
      expect(result.tournaments.unmatched, 'tournaments off their settlements').toBe(0);
      expect(result.tournaments.moved, 'tournament markers moved with the shift').toBeGreaterThan(0);
      expect(result.sites.markers, 'settlement markers drawn').toBeGreaterThan(0);
      expect(result.sites.unmatched, 'settlements off their drawn points or counties').toBe(0);
      expect(result.sites.moved, 'settlement markers moved with the shift').toBeGreaterThan(0);
    });

  test('zooming stretches the tiles present and the map sharpens once the zoom stops', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installProbe);
    const held = await page.evaluate(function (center) {
      const H = window.hitProbe, M = FB.map, T = FB.mapTiles;
      H.show(center, 4);
      const level = T.levelFor(M.zoom);
      const paints = T.stats.groundPaints + T.stats.realmPaints;
      // three zoom steps: the zoom's own level changes, the frame keeps the old one
      M.zoomIn(); M.zoomIn(); M.zoomIn();
      M.render();
      const frame = Object.assign({}, T.stats.frame);
      return { level:level, want:T.levelFor(M.zoom), zoom:M.zoom, frame:frame, zooming:T.zooming(), paints:paints };
    }, CENTER);
    expect(held.want).not.toBe(held.level);
    expect(held.zooming).toBe(true);
    expect(held.frame.held, 'the frame keeps the level drawn before').toBe(true);
    expect(held.frame.level).toBe(held.level);
    expect(held.frame.missing, 'tiles present are stretched, no gap').toBe(0);
    expect(held.frame.drawn).toBe(held.frame.visible);
    // still within the zoom: nothing is painted
    const during = await page.evaluate(function () {
      return new Promise(function (resolve) {
        setTimeout(function () {
          const T = FB.mapTiles;
          resolve({ paints:T.stats.groundPaints + T.stats.realmPaints, zooming:T.zooming() });
        }, 60);
      });
    });
    if (during.zooming) expect(during.paints, 'no painting while zooming').toBe(held.paints);
    // once the zoom is still, the zoom's own level is drawn and painted
    await expect.poll(async function () {
      return page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map;
        if (T.zooming()) return 'zooming';
        M.render();
        return T.stats.frame.level === T.levelFor(M.zoom) && !T.stats.frame.held ? 'sharp' : 'held';
      });
    }, { timeout:5000 }).toBe('sharp');
    const settled = await page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map;
      // before painting, missing tiles are stretched from the level drawn before
      const early = Object.assign({}, T.stats.frame);
      T.flush();
      M.render();
      return { early:early, frame:Object.assign({}, T.stats.frame), level:T.levelFor(M.zoom) };
    });
    if (settled.early.missing > 0) {
      expect(settled.early.stretched, 'missing tiles stretched from another level').toBeGreaterThan(0);
    }
    expect(settled.frame.level).toBe(settled.level);
    expect(settled.frame.missing).toBe(0);
    expect(settled.frame.drawn).toBe(settled.frame.visible);
    // a direct jump to a new level: missing tiles are stretched from the finished level
    const jump = await page.evaluate(function (center) {
      const T = FB.mapTiles, M = FB.map;
      // start from no tiles, so only the level of zoom 1.6 is finished
      T.setEnabled(false);
      T.setEnabled(true);
      M.centerOn(center, 1.6, true);
      T.flush();
      M.render();
      M.centerOn(center, 3.2, true);
      M.render();
      return { frame:Object.assign({}, T.stats.frame), from:T.levelFor(1.6), to:T.levelFor(3.2) };
    }, CENTER);
    expect(jump.to).not.toBe(jump.from);
    expect(jump.frame.missing).toBeGreaterThan(0);
    expect(jump.frame.stretched, 'every missing tile covered by another level').toBe(jump.frame.missing);
    /* an animation frame of a moving view copies roughly, then a smooth
       frame follows (at a zoom that copies with smoothing) */
    const pan = await page.evaluate(function (center) {
      const T = FB.mapTiles, M = FB.map;
      M.centerOn(center, 1.6, true);
      T.flush();
      M.render();
      return new Promise(function (resolve) {
        M.panBy(40, 0);
        M.request();
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            const rough = T.stats.frame.rough;
            setTimeout(function () {
              requestAnimationFrame(function () {
                requestAnimationFrame(function () { resolve({ rough:rough, after:T.stats.frame.rough }); });
              });
            }, 400);
          });
        });
      });
    }, CENTER);
    expect(pan.rough, 'a moving frame copies without smoothing').toBe(true);
    expect(pan.after, 'the still frame after it copies with smoothing').toBe(false);
  });
});
