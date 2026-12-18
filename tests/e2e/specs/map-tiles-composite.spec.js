'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_tiles.js', 'js/mapview.js', 'js/map_labels.js', 'js/ui_misc.js', 'js/util.js',
  'data/map_look.js', 'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js',
  'js/map_paint.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { CAMPAIGN_CODE } = require('../support/game/map-performance');

/* The phone far composite (js/map_tiles.js, drawComposite): on a phone at the
   far tile level a moving frame copies one image of the finished tiles
   instead of one per tile. The cases check its pixels against the ordinary
   tile copies, its reuse and redrawing, cold, dropped, repainted and
   conquered tiles, the overlays and taps over it, and its memory. One fixed
   476 campaign; the game is paused so frames are still. */

const CENTER = 'ravenna';

/* Runs in the page: pause and fit the world in the view. */
function fitView() {
  const M = FB.map;
  FB.game.setPaused(true);
  M.fitView();
  M.request();
  return { zoom:M.zoom, width:M.canvas.width, height:M.canvas.height };
}

function sameColor(a, b, tolerance) {
  return Math.abs(a[0] - b[0]) <= tolerance && Math.abs(a[1] - b[1]) <= tolerance &&
    Math.abs(a[2] - b[2]) <= tolerance;
}

/* Runs in the page: the tile work helpers the cases share (a change of owner,
   the flat colors of the simple base, and waiting for the painting tasks). */
function installTileWorkHelpers() {
  const T = FB.mapTiles, M = FB.map, w = FB.world, s = FB.state;
  window.conquest = {
    // counties of the center county's realm nearest to it, and another living realm
    pick:function (center, count) {
      const from = s.owner[center], c = w.byId[center];
      const moved = w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id] === from; })
        .sort(function (a, b) {
          return Math.hypot(a.cx - c.cx, a.cy - c.cy) - Math.hypot(b.cx - c.cx, b.cy - c.cy);
        }).slice(0, count).map(function (p) { return p.id; });
      const other = Object.keys(s.realms).sort().find(function (id) {
        return id !== from && s.realms[id].alive && w.provs.some(function (p) { return s.owner[p.id] === id; });
      });
      return { from:from, other:other, moved:moved };
    },
    give:function (ids, realm) {
      ids.forEach(function (id) { s.owner[id] = realm; if (s.holder) s.holder[id] = realm; });
    },
    // the flat color the simple base gives a county now
    colorOf:function (id) {
      const look = FB.mapLook.current(true), L = M.countyLayers(M.ownerHolderKeys()[0], look), i = w.byId[id].idx;
      return L.realms[i] ? FB.mix(L.realms[i], L.tints[i], 1 - L.weights[i]) : L.tints[i];
    },
    // screen points inside one county, away from its borders
    points:function (id) {
      const idx = w.byId[id].idx + 1, b = FB.provinceBounds(id), out = [];
      if (!b) return out;
      for (let y = b.minY + 2; y <= b.maxY - 2; y += 3) {
        for (let x = b.minX + 2; x <= b.maxX - 2; x += 3) {
          let inside = true;
          for (let dy = -2; dy <= 2 && inside; dy += 2) {
            for (let dx = -2; dx <= 2; dx += 2) {
              if (w.grid[(y + dy) * w.W + x + dx] !== idx) { inside = false; break; }
            }
          }
          if (!inside) continue;
          const sx = Math.floor((x + 0.5 - M.viewX) * M.zoom), sy = Math.floor((y + 0.5 - M.viewY) * M.zoom);
          if (sx >= 0 && sy >= 0 && sx < M.canvas.width && sy < M.canvas.height) out.push([sx, sy]);
        }
      }
      return out;
    },
    frames:async function (count) {
      for (let i = 0; i < count; i++) await new Promise(function (resolve) { requestAnimationFrame(resolve); });
    },
    idle:async function (limitMs) {
      const t0 = performance.now();
      M.request();
      await window.conquest.frames(1);
      while (!T.idle() && performance.now() - t0 < limitMs) await new Promise(function (r) { setTimeout(r, 20); });
      return T.idle();
    }
  };
  return true;
}

/* Runs in the page: draw and compare moving frames with and without the
   composite. */
function installCompositeHelpers() {
  const T = FB.mapTiles, M = FB.map;
  const C = window.composite = {
    // the backdrop of one moving frame at a view, drawn into a scratch canvas
    backdrop:function (sx, sy) {
      const el = M.canvas, c = document.createElement('canvas');
      c.width = el.width; c.height = el.height;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      T.draw(ctx, sx + 7 / M.zoom, sy, M.zoom, 0);
      ctx.imageSmoothingEnabled = true;
      const inFrame = M.inFrame;
      M.inFrame = true;
      try { T.draw(ctx, sx, sy, M.zoom, 0); } finally { M.inFrame = inFrame; }
      const frame = Object.assign({}, T.stats.frame);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      c.width = 0; c.height = 0;
      return { frame:frame, data:data };
    },
    // the screen columns and rows of the tile edges at a view, rounded as the tile copies round them
    edges:function (sx, sy) {
      const z = M.zoom, w = FB.world, span = T.TILE / T.levelFor(z), cols = [], rows = [];
      for (let i = 0; ; i++) {
        const x = Math.min(i * span, w.W);
        cols.push(Math.round((x - sx) * z));
        if (x >= w.W) break;
      }
      for (let j = 0; ; j++) {
        const y = Math.min(j * span, w.H);
        rows.push(Math.round((y - sy) * z));
        if (y >= w.H) break;
      }
      return { cols:cols, rows:rows };
    },
    /* Frame a, of the view at sx, sy, against frame b moved by dx, dy whole
       pixels (pixel x, y of a against pixel x - dx, y - dy of b). Each
       differing pixel is undrawn (missing), the color of a neighbouring pixel
       of b (a sample one pixel over: displaced) or another color (wrong);
       onEdge counts those on either side of a tile edge of a. The columns
       and rows with most differences are given with their place from the
       world's left or top edge and from the nearest tile edge. */
    compare:function (a, b, sx, sy, dx, dy) {
      dx = dx || 0; dy = dy || 0;
      const el = M.canvas, w = FB.world, z = M.zoom, W = el.width, H = el.height;
      const x0 = Math.max(0, Math.round((0 - sx) * z)), x1 = Math.min(W, Math.round((w.W - sx) * z));
      const y0 = Math.max(0, Math.round((0 - sy) * z)), y1 = Math.min(H, Math.round((w.H - sy) * z));
      const rx0 = Math.max(0, dx), rx1 = Math.min(W, W + dx), ry0 = Math.max(0, dy), ry1 = Math.min(H, H + dy);
      const e = C.edges(sx, sy), edgeCol = new Uint8Array(W), edgeRow = new Uint8Array(H);
      e.cols.forEach(function (x) { if (x - 1 >= 0 && x - 1 < W) edgeCol[x - 1] = 1; if (x >= 0 && x < W) edgeCol[x] = 1; });
      e.rows.forEach(function (y) { if (y - 1 >= 0 && y - 1 < H) edgeRow[y - 1] = 1; if (y >= 0 && y < H) edgeRow[y] = 1; });
      const same = function (o, q) {
        return a[o] === b[q] && a[o + 1] === b[q + 1] && a[o + 2] === b[q + 2] && a[o + 3] === b[q + 3];
      };
      const cols = new Uint32Array(W), rows = new Uint32Array(H);
      let differ = 0, holes = 0, missing = 0, displaced = 0, wrong = 0, onEdge = 0;
      const wrongAt = [];
      for (let o = 3; o < a.length; o += 4) if (a[o] !== 255) holes++;
      for (let y = ry0; y < ry1; y++) {
        for (let x = rx0; x < rx1; x++) {
          const o = (y * W + x) * 4, bx = x - dx, by = y - dy, q = (by * W + bx) * 4;
          if (same(o, q)) continue;
          differ++;
          if (x >= x0 && x < x1 && y >= y0 && y < y1) { cols[x]++; rows[y]++; }
          if (edgeCol[x] || edgeRow[y]) onEdge++;
          if (a[o + 3] !== 255) { missing++; continue; }
          if ((bx > 0 && same(o, q - 4)) || (bx < W - 1 && same(o, q + 4)) ||
              (by > 0 && same(o, q - W * 4)) || (by < H - 1 && same(o, q + W * 4))) {
            displaced++;
            continue;
          }
          wrong++;
          if (wrongAt.length < 12) {
            wrongAt.push({ x:x, y:y, a:[a[o], a[o + 1], a[o + 2], a[o + 3]], b:[b[q], b[q + 1], b[q + 2], b[q + 3]] });
          }
        }
      }
      let worstCol = 0, worstRow = 0;
      for (let x = x0; x < x1; x++) worstCol = Math.max(worstCol, cols[x] / Math.max(1, y1 - y0));
      for (let y = y0; y < y1; y++) worstRow = Math.max(worstRow, rows[y] / Math.max(1, x1 - x0));
      // a seam: a column or row beside a tile edge differing over more than a quarter of the world
      const seams = [];
      for (let x = x0; x < x1; x++) {
        const share = cols[x] / Math.max(1, y1 - y0);
        if (edgeCol[x] && share > 0.25) seams.push({ col:x, share:share });
      }
      for (let y = y0; y < y1; y++) {
        const share = rows[y] / Math.max(1, x1 - x0);
        if (edgeRow[y] && share > 0.25) seams.push({ row:y, share:share });
      }
      const top = function (counts, from, to, length, start, edges) {
        const list = [];
        for (let i = from; i < to; i++) if (counts[i]) list.push(i);
        list.sort(function (p, q) { return counts[q] - counts[p] || p - q; });
        return list.slice(0, 6).map(function (i) {
          let near = edges[0];
          edges.forEach(function (v) { if (Math.abs(i - v) < Math.abs(i - near)) near = v; });
          return { at:i, n:counts[i], share:counts[i] / Math.max(1, length), fromWorld:i - start, fromEdge:i - near };
        });
      };
      return { differ:differ, share:differ / (W * H), holes:holes, worstCol:worstCol, worstRow:worstRow,
        world:[x0, y0, x1, y1], shift:[dx, dy], missing:missing, displaced:displaced, wrong:wrong, onEdge:onEdge,
        seams:seams,
        wrongAt:wrongAt, cols:top(cols, x0, x1, y1 - y0, x0, e.cols), rows:top(rows, y0, y1, x1 - x0, y0, e.rows),
        edges:e };
    },
    /* The composite frame's differences from the tile copies at its screen
       place (on against plain), pixel by pixel against those of the control,
       the ordinary tile copies with the composite's pixel geometry (local,
       moved by dx, dy whole pixels) against the same tile copies: a pixel
       differs in both with the same color (matched), only in the composite
       frame, only in the control, in both with another color, or in the
       composite frame where the control has no pixel (outside). */
    explain:function (on, plain, local, dx, dy) {
      const el = M.canvas, W = el.width, H = el.height;
      const differs = function (a, o, b, q) {
        return a[o] !== b[q] || a[o + 1] !== b[q + 1] || a[o + 2] !== b[q + 2] || a[o + 3] !== b[q + 3];
      };
      let matched = 0, onlyComposite = 0, onlyControl = 0, otherColor = 0, outside = 0;
      const at = [];
      const note = function (kind, x, y, o, q) {
        if (at.length >= 12) return;
        at.push({ kind:kind, x:x, y:y, on:[on[o], on[o + 1], on[o + 2], on[o + 3]],
          plain:[plain[o], plain[o + 1], plain[o + 2], plain[o + 3]],
          control:q === null ? null : [local[q], local[q + 1], local[q + 2], local[q + 3]] });
      };
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const o = (y * W + x) * 4, bx = x - dx, by = y - dy;
          const dOn = differs(on, o, plain, o);
          if (bx < 0 || bx >= W || by < 0 || by >= H) {
            if (dOn) { outside++; note('outside', x, y, o, null); }
            continue;
          }
          const q = (by * W + bx) * 4, dControl = differs(local, q, plain, o);
          if (dOn && dControl) {
            if (differs(on, o, local, q)) { otherColor++; note('otherColor', x, y, o, q); } else matched++;
          } else if (dOn) { onlyComposite++; note('onlyComposite', x, y, o, q); }
          else if (dControl) { onlyControl++; note('onlyControl', x, y, o, q); }
        }
      }
      return { matched:matched, onlyComposite:onlyComposite, onlyControl:onlyControl, otherColor:otherColor,
        outside:outside, at:at };
    },
    // undrawn pixels only
    holes:function (a) {
      let holes = 0;
      for (let o = 3; o < a.length; o += 4) if (a[o] !== 255) holes++;
      return holes;
    },
    aligned:function (sx, sy) {
      const z = M.zoom, span = T.TILE / T.levelFor(z);
      const ox = Math.max(0, Math.floor(sx / span)) * span, oy = Math.max(0, Math.floor(sy / span)) * span;
      return [ox - Math.round((ox - sx) * z) / z, oy - Math.round((oy - sy) * z) / z];
    },
    // start without a composite (an animation frame between two steps of a test may have made one)
    fresh:function () {
      T.configure({ composite:false });
      T.configure({ composite:true });
    },
    // a zooming frame copies the tiles in the same way and leaves the composite as it is
    tiles:function (sx, sy) {
      const zoomedAt = M.zoomedAt;
      M.zoomedAt = performance.now();
      try { return C.backdrop(sx, sy); } finally { M.zoomedAt = zoomedAt; }
    },
    /* The composite frame at a view against two frames of tile copies:
       cmp, the tile copies with the composite's own pixel geometry (the view
       at the composite's world origin, moved by the same whole pixels the
       composite is moved), which a pixel-for-pixel copy of the composite must
       equal; screen, the tile copies at the frame's own screen place; and
       control, the tile copies at the screen place against those at the
       composite's geometry, the same two places without the composite. */
    against:function (sx, sy) {
      const z = M.zoom;
      const plain = C.tiles(sx, sy);
      const builds = T.stats.composite.builds;
      const on = C.backdrop(sx, sy);
      const out = { plain:plain.frame, on:on.frame, built:T.stats.composite.builds - builds,
        screen:C.compare(on.data, plain.data, sx, sy) };
      out.cmp = out.screen;
      if (on.frame.composite) {
        const ox = T.stats.composite.ox, oy = T.stats.composite.oy;
        const shift = [Math.round((ox - sx) * z), Math.round((oy - sy) * z)];
        const local = C.tiles(ox, oy);
        out.origin = [ox, oy];
        out.shift = shift;
        out.local = local.frame;
        out.cmp = C.compare(on.data, local.data, sx, sy, shift[0], shift[1]);
        out.control = C.compare(plain.data, local.data, sx, sy, shift[0], shift[1]);
        out.explained = C.explain(on.data, plain.data, local.data, shift[0], shift[1]);
      }
      return out;
    },
    counters:function () {
      const s = T.stats;
      return { groundPaints:s.groundPaints, realmPaints:s.realmPaints, evictions:s.evictions, capBlocked:s.capBlocked,
        builds:s.composite.builds, draws:s.composite.draws, misfits:s.composite.misfits,
        releases:s.composite.releases, bytes:s.composite.bytes, used:T.usedBytes(), retained:T.retainedBytes(),
        cap:T.capBytes(), listed:T.canvases().some(function (row) { return row.name === 'mapTiles.composite'; }) };
    },
    // one real animation frame after a pan
    pan:async function (dx, dy) {
      M.panBy(dx, dy);
      await new Promise(function (resolve) { requestAnimationFrame(resolve); });
      return Object.assign({}, T.stats.frame);
    }
  };
  return true;
}

// the composite equals the tile copies drawn with its own pixel geometry
function expectSameBackdrop(cmp, label) {
  expect(cmp.holes, label + ': no undrawn pixel').toBe(0);
  expect(cmp.share, label + ': share of pixels differing from the tile copies').toBeLessThanOrEqual(0.002);
  expect(cmp.worstCol, label + ': worst column inside the world (a seam)').toBeLessThanOrEqual(0.25);
  expect(cmp.worstRow, label + ': worst row inside the world (a seam)').toBeLessThanOrEqual(0.25);
}

/* Against the tile copies at the frame's own screen place: no undrawn pixel,
   and every differing pixel is one where the ordinary tile copies moved by
   the same whole pixels differ too, with the composite frame showing exactly
   their color; no other pixel differs, in or out of the control's reach.
   Beside that, no line of differences along a tile edge (a seam). */
function expectScreenExplained(result, label) {
  const screen = result.screen, x = result.explained;
  expect(screen.holes, label + ': no undrawn pixel').toBe(0);
  expect(screen.missing, label + ': no undrawn pixel inside the world').toBe(0);
  expect(x.onlyComposite, label + ': pixels differing on the composite frame only, not on the moved tile copies').toBe(0);
  expect(x.onlyControl, label + ': pixels differing on the moved tile copies only, not on the composite frame').toBe(0);
  expect(x.otherColor, label + ': differing pixels in another color than the moved tile copies').toBe(0);
  expect(x.outside, label + ': differing pixels beyond the moved tile copies').toBe(0);
  expect(x.matched, label + ': every screen difference matched').toBe(screen.differ);
  expect(screen.seams, label + ': a line of differences along a tile edge (a seam)').toEqual([]);
}

function expectComposite(result, label) {
  expect(result.on.composite, label + ': the composite was copied').toBe(true);
  expectSameBackdrop(result.cmp, label);
  expectScreenExplained(result, label);
}

async function attach(testInfo, name, body) {
  await testInfo.attach(name, { contentType:'application/json', body:Buffer.from(JSON.stringify(body)) });
}

test.describe.configure({ mode:'parallel' });

test.describe('map tiles phone far composite', function () {
  test.use({ viewport:{ width:390, height:844 }, deviceScaleFactor:3, hasTouch:true });

  /* worker: tiles on and painted as in play, by the worker and the painting
     slices, so the main thread holds no whole lookup tables and the memory
     is what the phone cap meets in play (T.flush and T.paintTile build those
     tables on the main thread). off: tiles left off for the test. */
  async function startComposite(page, testInfo, mode) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(fitView);
    await page.evaluate(installCompositeHelpers);
    await page.evaluate(installTileWorkHelpers);
    if (mode === 'worker') {
      const idle = await page.evaluate(async function () {
        FB.mapTiles.setEnabled(true);
        return window.conquest.idle(30000);
      });
      expect(idle, 'tiles finished by the worker and the painting slices').toBe(true);
    }
    return page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map;
      return { zoom:M.zoom, level:T.levelFor(M.zoom), phone:T.isPhone(), canvas:[M.canvas.width, M.canvas.height],
        world:[FB.world.W, FB.world.H], visible:T.visibleKeys().length, paintMode:T.paintMode() };
    });
  }

  test('a moving frame copies one composite, reused inside the tile bounds, with the pixels of the tile copies',
    async function ({ page }, testInfo) {
      const start = await startComposite(page, testInfo, 'worker');
      expect(start.phone).toBe(true);
      expect(start.paintMode).toBe('worker');
      expect(start.level, 'the fitted phone zoom is the far level').toBe(1);
      const r = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map, C = window.composite, z = M.zoom;
        C.fresh();
        const before = C.counters();
        const a = C.aligned(M.viewX, M.viewY);
        const first = C.against(a[0], a[1]);
        // a whole-pixel pan inside the same tile bounds copies the same composite at its new place
        const b = [a[0] + 58 / z, a[1]];
        const second = C.against(b[0], b[1]);
        // a pan by a fraction of a pixel: the composite at the nearest whole pixel, never a hole
        const draws = T.stats.composite.draws, builds = T.stats.composite.builds;
        const odd = C.backdrop(a[0] + 0.37 / z, a[1]);
        const oddOut = { frame:odd.frame, holes:C.holes(odd.data), builds:T.stats.composite.builds - builds,
          draws:T.stats.composite.draws - draws };
        const after = C.counters();
        return { z:z, first:first, second:second, odd:oddOut, before:before, after:after,
          expectBytes:Math.round(FB.world.W * z) * Math.round(FB.world.H * z) * 4 };
      });
      await attach(testInfo, 'composite-reuse.json', r);
      // the tile copies are the reference: a rough moving frame with every tile in view
      expect(r.first.plain.composite).toBe(false);
      expect(r.first.plain.rough).toBe(true);
      expect(r.first.plain.missing).toBe(0);
      expect(r.first.on.built).toBe(true);
      expect(r.first.built).toBe(1);
      expectComposite(r.first, 'first composite frame');
      // reused, not drawn again, at a new whole-pixel place, still equal to the tiles
      expect(r.second.on.built).toBe(false);
      expect(r.second.built, 'a pan inside the bounds draws no new composite').toBe(0);
      expectComposite(r.second, 'reused composite frame');
      expect(r.odd.frame.composite).toBe(true);
      expect(r.odd.builds).toBe(0);
      expect(r.odd.draws).toBe(1);
      expect(r.odd.holes, 'a fractional pan leaves no hole').toBe(0);
      // the whole world at the frame's zoom, counted against the cap, and no tile work or eviction from it
      expect(r.after.bytes).toBe(r.expectBytes);
      expect(r.after.listed).toBe(true);
      expect(r.after.used).toBeLessThanOrEqual(r.after.cap);
      expect(r.after.retained - r.before.retained, 'the composite is in the retained bytes').toBe(r.expectBytes);
      expect(r.after.evictions - r.before.evictions).toBe(0);
      expect(r.after.capBlocked - r.before.capBlocked).toBe(0);
      expect(r.after.groundPaints - r.before.groundPaints, 'no tile is painted for the composite').toBe(0);
      expect(r.after.realmPaints - r.before.realmPaints).toBe(0);
      expect(r.after.misfits).toBe(0);
    });

  test('the composite is drawn again on crossing tile bounds, and zoom, closer levels and still frames copy the tiles',
    async function ({ page }, testInfo) {
      await startComposite(page, testInfo, 'worker');
      const r = await page.evaluate(function (center) {
        const T = FB.mapTiles, M = FB.map, C = window.composite, z = M.zoom, span = T.TILE / T.levelFor(z);
        C.fresh();
        const a = C.aligned(M.viewX, M.viewY);
        const first = C.against(a[0], a[1]);
        // the view moved down past a tile row: other tile bounds, a new composite
        const down = C.aligned(a[0], span + 40);
        const crossed = C.against(down[0], down[1]);
        const inside = C.against(down[0] + 29 / z, down[1] + 11 / z);
        const back = C.against(a[0], a[1]);
        const bytes = T.stats.composite.bytes;
        // a still frame (a direct render) copies the tiles with smoothing, the same with or without the composite
        M.viewX = a[0]; M.viewY = a[1];
        const hashFrame = function () {
          if (FB.mapLabels) FB.mapLabels.flush();
          M.render();
          const frame = Object.assign({}, T.stats.frame);
          const d = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
          let h = 2166136261;
          for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
          return { frame:frame, hash:h >>> 0 };
        };
        const stillOn = hashFrame();
        T.configure({ composite:false });
        const stillOff = hashFrame();
        T.configure({ composite:true });
        // while zooming the frame keeps copying tiles; once the zoom is still a moving frame tries the composite again
        const zoomBefore = C.counters();
        M.zoomIn();
        const zooming = C.backdrop(M.viewX, M.viewY);
        const zoomed = { zoom:M.zoom, level:T.levelFor(M.zoom), frame:zooming.frame, holes:C.holes(zooming.data) };
        M.zoomedAt = -1e9;
        T.flush();
        const settled = C.backdrop(M.viewX, M.viewY);
        const zoomAfter = C.counters();
        // a closer level frees the composite
        M.centerOn(FB.world.byId[center].id, 4, true);
        T.flush();
        const middle = C.backdrop(M.viewX, M.viewY);
        const middleAfter = C.counters();
        return { first:first, crossed:crossed, inside:inside, back:back, bytesBack:bytes,
          stillOn:stillOn, stillOff:{ hash:stillOff.hash }, zoomed:zoomed,
          settled:{ frame:settled.frame, holes:C.holes(settled.data) }, zoomBefore:zoomBefore, zoomAfter:zoomAfter,
          middle:{ level:T.levelFor(M.zoom), frame:middle.frame, holes:C.holes(middle.data) }, middleAfter:middleAfter,
          worldBytes:Math.round(FB.world.W * z) * Math.round(FB.world.H * z) * 4 };
      }, CENTER);
      await attach(testInfo, 'composite-bounds-zoom.json', r);
      expectComposite(r.first, 'first composite frame');
      expect(r.crossed.built, 'crossing a tile row draws a new composite').toBe(1);
      expectComposite(r.crossed, 'after crossing tile bounds');
      expect(r.inside.built).toBe(0);
      expectComposite(r.inside, 'inside the new bounds');
      expect(r.back.built, 'crossing back draws it again').toBe(1);
      expectComposite(r.back, 'back in the first bounds');
      expect(r.bytesBack).toBe(r.worldBytes);
      // still frames are the tile copies with smoothing, untouched by the composite
      expect(r.stillOn.frame.rough).toBe(false);
      expect(r.stillOn.frame.composite).toBe(false);
      expect(r.stillOn.frame.missing).toBe(0);
      expect(r.stillOn.hash, 'a still frame is the same with the composite on or off').toBe(r.stillOff.hash);
      // zooming: tiles, no hole
      expect(r.zoomed.level).toBe(1);
      expect(r.zoomed.frame.composite).toBe(false);
      expect(r.zoomed.holes).toBe(0);
      // the settled zoom draws a new composite only where it fits; either way no hole and no eviction
      expect(r.settled.holes).toBe(0);
      if (r.settled.frame.composite) {
        expect(r.zoomAfter.builds - r.zoomBefore.builds).toBe(1);
        expect(r.zoomAfter.bytes).toBeGreaterThan(0);
      } else {
        expect(r.zoomAfter.misfits - r.zoomBefore.misfits, 'a composite that does not fit is refused').toBeGreaterThan(0);
        expect(r.zoomAfter.bytes).toBe(0);
        expect(r.settled.frame.missing).toBe(0);
      }
      expect(r.zoomAfter.used).toBeLessThanOrEqual(r.zoomAfter.cap);
      expect(r.zoomAfter.evictions - r.zoomBefore.evictions).toBe(0);
      // the middle zoom: a closer level, tiles only, composite freed
      expect(r.middle.level).toBeGreaterThan(1);
      expect(r.middle.frame.composite).toBe(false);
      expect(r.middle.frame.rough).toBe(true);
      expect(r.middle.holes).toBe(0);
      expect(r.middleAfter.bytes).toBe(0);
      expect(r.middleAfter.listed).toBe(false);
    });

  test('cold, dropped and repainted tiles: the composite only shows finished tiles and follows a repaint at the same key',
    async function ({ page }, testInfo) {
      await startComposite(page, testInfo, 'off');
      const r = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map, C = window.composite;
        /* T.flush and T.paintTile paint here at once and keep the whole lookup
           tables on the main thread; a larger test cap leaves the composite room
           beside them (the phone cap itself is tested with the worker) */
        T.configure({ capBytes:48000000 });
        // cold: tiles switched on in this task, so no painting task has run yet: the simple base, no composite made
        T.setEnabled(true);
        const a = C.aligned(M.viewX, M.viewY);
        const cold = C.backdrop(a[0], a[1]);
        const coldOut = { frame:cold.frame, holes:C.holes(cold.data), counters:C.counters() };
        T.flush();
        const warm = C.against(a[0], a[1]);
        // a dropped tile in view: the tile copies with the simple base in its place
        const keys = T.visibleKeys(), key = keys[Math.floor(keys.length / 2)];
        T.drop(key);
        const dropped = C.backdrop(a[0], a[1]);
        const droppedOut = { frame:dropped.frame, holes:C.holes(dropped.data) };
        T.flush();
        const refilled = C.against(a[0], a[1]);
        // the same tile painted again at the same key: a new composite from it
        const m = /^(\d+)([gf]):(\d+):(\d+)$/.exec(key);
        T.paintTile(+m[1], m[2] === 'f', +m[3], +m[4]);
        const repainted = C.against(a[0], a[1]);
        const again = C.against(a[0], a[1]);
        return { key:key, cold:coldOut, warm:warm, dropped:droppedOut, refilled:refilled, repainted:repainted, again:again };
      });
      await attach(testInfo, 'composite-cold-repaint.json', r);
      expect(r.cold.frame.composite, 'cold tiles are not composited').toBe(false);
      expect(r.cold.frame.missing).toBeGreaterThan(0);
      expect(r.cold.frame.simple).toBe(r.cold.frame.missing);
      expect(r.cold.holes).toBe(0);
      expect(r.cold.counters.builds).toBe(0);
      expect(r.cold.counters.bytes, 'no composite is made from unfinished tiles').toBe(0);
      expectComposite(r.warm, 'once painted');
      expect(r.dropped.frame.composite, 'a dropped tile sends the frame back to the tiles').toBe(false);
      expect(r.dropped.frame.missing).toBe(1);
      expect(r.dropped.frame.simple).toBe(1);
      expect(r.dropped.holes).toBe(0);
      expect(r.refilled.built).toBe(1);
      expectComposite(r.refilled, 'after the tile was painted again');
      expect(r.repainted.built, 'a repaint at the same key draws the composite again').toBe(1);
      expectComposite(r.repainted, 'after a repaint at the same key');
      expect(r.again.built).toBe(0);
      expectComposite(r.again, 'the repainted composite reused');
    });

  test('after an ownership change no moving frame shows the old colors, and the repainted tiles come back in the composite',
    async function ({ page }, testInfo) {
      await startComposite(page, testInfo, 'worker');
      const r = await page.evaluate(async function (center) {
        const T = FB.mapTiles, M = FB.map, C = window.composite, Q = window.conquest;
        C.fresh();
        const a = C.aligned(M.viewX, M.viewY);
        const before = C.against(a[0], a[1]);
        const pick = Q.pick(center, 3);
        const oldColor = Q.colorOf(pick.moved[0]);
        Q.give(pick.moved, pick.other);
        M.buildBase();
        const change = Object.assign({}, T.stats.change);
        // at once: the touched tiles are copied from the simple base in the new colors, not from the composite
        const at = C.backdrop(a[0], a[1]);
        M.viewX = a[0]; M.viewY = a[1];
        const newColor = Q.colorOf(pick.moved[0]);
        const points = [];
        pick.moved.forEach(function (id) { Q.points(id).forEach(function (p) { points.push(p); }); });
        const W = M.canvas.width;
        const pixels = points.map(function (p) { const o = (p[1] * W + p[0]) * 4; return [at.data[o], at.data[o + 1], at.data[o + 2]]; });
        const colors = pick.moved.map(function (id) { return Q.colorOf(id); });
        const atOut = { frame:at.frame, holes:C.holes(at.data) };
        // the frames that follow keep the tiles until the touched tiles are painted again
        const still = C.backdrop(a[0] + 58 / M.zoom, a[1]);
        const stillOut = { frame:still.frame };
        const buildsBefore = T.stats.composite.builds;
        // the painting tasks lay the realm layer of the touched tiles again, at the same keys
        const idle = await Q.idle(30000);
        const painted = C.against(a[0], a[1]);
        return { pick:pick, change:change, oldColor:oldColor, newColor:newColor, colors:colors, points:points.length,
          pixels:pixels, before:before, at:atOut, still:stillOut, idle:idle, painted:painted,
          buildsSince:T.stats.composite.builds - buildsBefore, counters:C.counters() };
      }, CENTER);
      await attach(testInfo, 'composite-conquest.json', r);
      expectComposite(r.before, 'before the change');
      expect(r.change.counties).toBe(3);
      expect(r.at.frame.composite, 'the first moving frame after the change does not copy the old composite').toBe(false);
      expect(r.at.frame.missing, 'touched tiles in view').toBeGreaterThan(0);
      expect(r.at.frame.simple).toBe(r.at.frame.missing);
      expect(r.at.holes).toBe(0);
      expect(r.still.frame.composite).toBe(false);
      expect(sameColor(r.oldColor, r.newColor, 0), 'the counties changed color').toBe(false);
      // the backdrop alone (no flag, names or markers): the conquered counties in their new flat colors
      expect(r.points).toBeGreaterThan(0);
      let right = 0;
      r.pixels.forEach(function (color) {
        if (r.colors.some(function (c) { return sameColor(color, c, 4); })) right++;
      });
      expect(right / r.pixels.length, 'share of conquered county pixels in the new colors at once').toBeGreaterThanOrEqual(0.6);
      // once painted, a new composite with the new tiles (an animation frame may have drawn it first), equal to their copies
      expect(r.idle).toBe(true);
      expect(r.painted.plain.missing).toBe(0);
      expect(r.buildsSince, 'the composite was drawn again from the repainted tiles').toBeGreaterThanOrEqual(1);
      expectComposite(r.painted, 'after the conquered tiles were painted');
      expect(r.counters.used).toBeLessThanOrEqual(r.counters.cap);
    });

  test('names, selections and markers are drawn over the composite, and a tap picks the county under it',
    async function ({ page }, testInfo) {
      await startComposite(page, testInfo, 'worker');
      const r = await page.evaluate(async function (center) {
        const T = FB.mapTiles, M = FB.map, C = window.composite, w = FB.world;
        const W = M.canvas.width, H = M.canvas.height, z = M.zoom;
        const before = { selected:M.selected || null, group:!!M.focusGroupActive };
        // the overlays still drawn on every frame: count their calls
        const calls = { labels:0, armies:0, travel:0 };
        const L = FB.mapLabels, labelDraw = L && L.draw, armies = FB.renderArmies, travel = FB.renderTravel;
        if (labelDraw) L.draw = function () { calls.labels++; return labelDraw.apply(this, arguments); };
        if (armies) FB.renderArmies = function () { calls.armies++; return armies.apply(this, arguments); };
        if (travel) FB.renderTravel = function () { calls.travel++; return travel.apply(this, arguments); };
        const boxOf = function (id) {
          const b = FB.provinceBounds(id);
          return [Math.floor((b.minX - 2 - M.viewX) * z), Math.floor((b.minY - 2 - M.viewY) * z),
            Math.ceil((b.maxX + 3 - M.viewX) * z), Math.ceil((b.maxY + 3 - M.viewY) * z)];
        };
        /* a selection made while paused, shown by the next moving frames at
           the same view: the pixels of the county's box that it changes, with
           the composite off (the tile copies) or on */
        const selection = async function (id, composite) {
          T.configure({ composite:composite });
          M.selectProvince(null);
          const frames = [await C.pan(58, 0), await C.pan(-58, 0)];
          const plain = M.ctx.getImageData(0, 0, W, H).data;
          M.selectProvince(id);
          frames.push(await C.pan(58, 0));
          frames.push(await C.pan(-58, 0));
          const shown = M.ctx.getImageData(0, 0, W, H).data;
          M.selectProvince(null);
          const box = boxOf(id), changed = [];
          for (let y = Math.max(0, box[1]); y < Math.min(H, box[3]); y++) {
            for (let x = Math.max(0, box[0]); x < Math.min(W, box[2]); x++) {
              const o = (y * W + x) * 4;
              if (plain[o] !== shown[o] || plain[o + 1] !== shown[o + 1] || plain[o + 2] !== shown[o + 2]) changed.push(o);
            }
          }
          return { id:id, box:box, frames:frames.map(function (f) { return { composite:f.composite, rough:f.rough }; }),
            differ:changed.length, changed:changed, shown:shown };
        };
        const strip = function (s) { return { id:s.id, box:s.box, frames:s.frames, differ:s.differ }; };
        let out = null;
        try {
          // the county of the earlier test, on both paths
          const ravennaTiles = await selection(center, false);
          const ravennaComposite = await selection(center, true);
          /* an unobstructed county: the largest counties wholly in view whose
             selection the tile copies show, tried in order */
          const area = function (id) { const b = boxOf(id); return (b[2] - b[0]) * (b[3] - b[1]); };
          const candidates = w.provs.filter(function (p) {
            if (p.wasteland || p.id === center || p.id === before.selected || !FB.provinceBounds(p.id)) return false;
            const b = boxOf(p.id);
            return b[0] >= 8 && b[1] >= 8 && b[2] <= W - 8 && b[3] <= H - 8;
          }).map(function (p) { return p.id; })
            .sort(function (a, b) { return area(b) - area(a) || (a < b ? -1 : 1); }).slice(0, 6);
          const tried = [];
          let chosen = null;
          for (const id of candidates) {
            const tiles = await selection(id, false);
            tried.push(strip(tiles));
            if (tiles.differ > 0) { chosen = { tiles:tiles }; break; }
          }
          if (chosen) {
            chosen.composite = await selection(chosen.tiles.id, true);
            // the selection's pixels on the tile copies, the same on the composite frame
            let agree = 0;
            chosen.tiles.changed.forEach(function (o) {
              const a = chosen.tiles.shown, b = chosen.composite.shown;
              if (a[o] === b[o] && a[o + 1] === b[o + 1] && a[o + 2] === b[o + 2]) agree++;
            });
            chosen = { tiles:strip(chosen.tiles), composite:strip(chosen.composite), agree:agree };
          }
          out = { before:before, ravenna:{ tiles:strip(ravennaTiles), composite:strip(ravennaComposite) },
            candidates:candidates, tried:tried, chosen:chosen };
        } finally {
          T.configure({ composite:true });
          if (labelDraw) L.draw = labelDraw;
          if (armies) FB.renderArmies = armies;
          if (travel) FB.renderTravel = travel;
        }
        out.calls = calls;
        out.armies = !!armies;
        out.travel = !!travel;
        return out;
      }, CENTER);
      await attach(testInfo, 'composite-overlays.json', r);
      const compositeFrames = r.ravenna.composite.frames.concat(r.chosen ? r.chosen.composite.frames : []);
      const tileFrames = r.ravenna.tiles.frames.concat(r.chosen ? r.chosen.tiles.frames : []);
      expect(compositeFrames.every(function (f) { return f.composite; }), 'every pan frame copied the composite').toBe(true);
      expect(tileFrames.every(function (f) { return !f.composite && f.rough; }), 'with it off every pan frame copied the tiles').toBe(true);
      // every pan of every selection run, the tried counties included (the chosen one is the last tried)
      const frameCount = compositeFrames.length + r.ravenna.tiles.frames.length +
        r.tried.reduce(function (sum, row) { return sum + row.frames.length; }, 0);
      expect(r.calls.labels, 'names drawn on every frame').toBeGreaterThanOrEqual(frameCount);
      if (r.armies) expect(r.calls.armies).toBeGreaterThanOrEqual(frameCount);
      if (r.travel) expect(r.calls.travel).toBeGreaterThanOrEqual(frameCount);
      // an unobstructed county, its selection shown by the tile copies, is shown over the composite too
      expect(r.chosen, 'a county wholly in view whose selection the tile copies show').toBeTruthy();
      expect(r.chosen.tiles.differ).toBeGreaterThan(0);
      expect(r.chosen.composite.differ, 'the paused selection is drawn on the composite frame').toBeGreaterThan(0);
      // the county of the earlier test: shown over the composite wherever the tile copies show it
      if (r.ravenna.tiles.differ > 0) expect(r.ravenna.composite.differ).toBeGreaterThan(0);

      // a tap after a composite frame: no toast or control within the touch contact, the county under it
      const tap = await page.evaluate(async function () {
        const T = FB.mapTiles, M = FB.map, C = window.composite;
        document.querySelectorAll('#toasts .toast').forEach(function (el) { el.remove(); });
        const frame = await C.pan(29, 0);
        const rect = M.canvas.getBoundingClientRect();
        const clear = function (cx, cy) {
          for (let dy = -8; dy <= 8; dy += 4) {
            for (let dx = -8; dx <= 8; dx += 4) {
              if (document.elementFromPoint(cx + dx, cy + dy) !== M.canvas) return false;
            }
          }
          return true;
        };
        let found = null;
        for (let gy = rect.top + 20; gy < rect.bottom - 20 && !found; gy += 6) {
          for (let gx = rect.left + 20; gx < rect.right - 20 && !found; gx += 6) {
            if (!clear(gx, gy)) continue;
            const wx = M.viewX + (gx - rect.left) * M.dpr / M.zoom, wy = M.viewY + (gy - rect.top) * M.dpr / M.zoom;
            const pr = M.countyAt(wx, wy);
            if (!pr || pr.wasteland) continue;
            // the same county four device pixels around, so the tap is inside it
            const r2 = 4 / M.zoom;
            const same = [[r2, 0], [-r2, 0], [0, r2], [0, -r2]].every(function (d) {
              const q = M.countyAt(wx + d[0], wy + d[1]);
              return q && q.id === pr.id;
            });
            if (same) found = { cx:gx, cy:gy, id:pr.id };
          }
        }
        const record = window.compositeTaps = [];
        const original = M.onTap;
        M.onTap = function (pr) { record.push(pr ? pr.id : null); };
        window.compositeTapRestore = function () { M.onTap = original; };
        return { frame:frame, found:found, composite:T.stats.frame.composite };
      });
      expect(tap.frame.composite).toBe(true);
      expect(tap.found, 'a county point with a clear touch contact').toBeTruthy();
      await page.touchscreen.tap(tap.found.cx, tap.found.cy);
      const tapped = await page.evaluate(function () {
        const out = window.compositeTaps.slice();
        window.compositeTapRestore();
        return out;
      });
      expect(tapped, 'one tap, on the county drawn under it').toEqual([tap.found.id]);
    });

  test('the composite holds the cap, yields to tiles, follows a resize and is freed with the tiles and on a new map',
    async function ({ page }, testInfo) {
      await startComposite(page, testInfo, 'worker');
      const r = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map, C = window.composite;
        C.fresh();
        const a = C.aligned(M.viewX, M.viewY);
        const made = C.against(a[0], a[1]);
        const held = C.counters();
        // one byte short of the cap with the composite and the border reserve: the cap check frees
        // the composite before any tile, and no composite is made while it does not fit
        const reserve = M.canvas.width * M.canvas.height * 4;
        T.configure({ capBytes:held.used + reserve - 1 });
        const yielded = C.counters();
        const refused = C.backdrop(a[0], a[1]);
        const refusedOut = { frame:refused.frame, holes:C.holes(refused.data), counters:C.counters() };
        T.configure({ capBytes:null });
        const back = C.against(a[0], a[1]);
        return { made:made, held:held, yielded:yielded, refused:refusedOut, back:back, reserve:reserve,
          canvasHeight:M.canvas.height };
      });
      await attach(testInfo, 'composite-memory.json', r);
      expectComposite(r.made, 'first composite frame');
      expect(r.held.bytes).toBeGreaterThan(0);
      expect(r.held.used).toBeLessThanOrEqual(r.held.cap);
      expect(r.yielded.bytes, 'the composite is freed first').toBe(0);
      expect(r.yielded.releases - r.held.releases).toBe(1);
      expect(r.yielded.evictions - r.held.evictions, 'no tile is evicted while the composite can go').toBe(0);
      expect(r.refused.frame.composite).toBe(false);
      expect(r.refused.frame.missing).toBe(0);
      expect(r.refused.holes).toBe(0);
      expect(r.refused.counters.misfits - r.held.misfits).toBeGreaterThan(0);
      expect(r.refused.counters.bytes).toBe(0);
      expect(r.refused.counters.evictions - r.held.evictions).toBe(0);
      expectComposite(r.back, 'after the cap came back');

      // a resize: the next moving frame copies tiles or a composite for the new size, within the cap
      await page.setViewportSize({ width:390, height:700 });
      await page.waitForFunction(function (h) { return FB.map.canvas.height !== h; }, r.canvasHeight, { timeout:5000 })
        .catch(function () {});
      const resized = await page.evaluate(async function () {
        const T = FB.mapTiles, M = FB.map, C = window.composite, Q = window.conquest;
        const idle = await Q.idle(30000);
        const a = C.aligned(M.viewX, M.viewY);
        const cmp = C.against(a[0], a[1]);
        const counters = C.counters();
        // tiles off frees the composite; on again it starts over once the tiles are painted; a new map frees it too
        T.setEnabled(false);
        const off = C.counters();
        T.setEnabled(true);
        const idleAgain = await Q.idle(30000);
        const again = C.against(a[0], a[1]);
        M.useWorld();
        const world = C.counters();
        return { canvas:[M.canvas.width, M.canvas.height], idle:idle, idleAgain:idleAgain, cmp:cmp, counters:counters,
          off:off, again:again, world:world };
      });
      await attach(testInfo, 'composite-resize-release.json', resized);
      expect(resized.canvas[1], 'the map canvas was resized').not.toBe(r.canvasHeight);
      expect(resized.idle).toBe(true);
      expect(resized.idleAgain).toBe(true);
      expect(resized.cmp.plain.missing).toBe(0);
      if (resized.cmp.on.composite) expectComposite(resized.cmp, 'after a resize');
      else expect(resized.cmp.screen.holes).toBe(0);
      expect(resized.counters.used).toBeLessThanOrEqual(resized.counters.cap);
      expect(resized.off.bytes, 'tiles off frees the composite').toBe(0);
      expect(resized.off.listed).toBe(false);
      expectComposite(resized.again, 'tiles on again');
      expect(resized.world.bytes, 'a new map frees the composite').toBe(0);
      expect(resized.world.listed).toBe(false);
    });
});

test.describe('map tiles composite on desktop', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('desktop moving frames keep copying the tiles', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(fitView);
    await page.evaluate(installCompositeHelpers);
    const r = await page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map, C = window.composite;
      T.setEnabled(true);
      T.flush();
      const moving = C.backdrop(M.viewX, M.viewY);
      return { phone:T.isPhone(), level:T.levelFor(M.zoom), frame:moving.frame, holes:C.holes(moving.data), counters:C.counters() };
    });
    expect(r.phone).toBe(false);
    expect(r.frame.rough).toBe(true);
    expect(r.frame.composite).toBe(false);
    expect(r.frame.missing).toBe(0);
    expect(r.holes).toBe(0);
    expect(r.counters.builds).toBe(0);
    expect(r.counters.bytes).toBe(0);
  });
});
