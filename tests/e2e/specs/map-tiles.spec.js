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

/* Map tiles (js/map_tiles.js) behind their internal switch: with it on, the
   tiles fill the view at three zooms, a frame only copies finished tiles,
   eviction holds the memory cap while panning, a missing tile shows the
   simple base, phones paint at ratio 2 without the world-sized base and flat
   images, and with it off the map draws exactly as before. One fixed 476
   campaign; the game is paused so frames are still. */

const CENTER = 'ravenna';
const ZOOMS = { far:null, middle:4, close:14 };

/* Runs in the page: put the view at a zoom (null fits the world). */
function viewAt(input) {
  const M = FB.map;
  FB.game.setPaused(true);
  if (input.zoom === null) M.fitView(); else M.centerOn(input.center, input.zoom, true);
  if (input.zoom === null) M.request();
  return { zoom:M.zoom, width:M.canvas.width, height:M.canvas.height };
}

/* Runs in the page: a still frame after the label search has settled, its
   pixels hashed, and a grid of samples inside the world's screen rectangle. */
function stillFrame() {
  const M = FB.map, w = FB.world;
  if (FB.mapLabels) FB.mapLabels.flush();
  M.render();
  const el = M.canvas, data = M.ctx.getImageData(0, 0, el.width, el.height).data;
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) { hash ^= data[i]; hash = Math.imul(hash, 16777619); }
  const x0 = Math.max(0, Math.ceil((0 - M.viewX) * M.zoom)), y0 = Math.max(0, Math.ceil((0 - M.viewY) * M.zoom));
  const x1 = Math.min(el.width - 1, Math.floor((w.W - M.viewX) * M.zoom) - 1);
  const y1 = Math.min(el.height - 1, Math.floor((w.H - M.viewY) * M.zoom) - 1);
  const samples = [];
  for (let j = 0; j < 24; j++) {
    for (let i = 0; i < 24; i++) {
      const x = Math.round(x0 + (x1 - x0) * (i + 0.5) / 24), y = Math.round(y0 + (y1 - y0) * (j + 0.5) / 24);
      const o = (y * el.width + x) * 4;
      samples.push([data[o], data[o + 1], data[o + 2]]);
    }
  }
  return { hash:hash >>> 0, samples:samples, voidColor:FB.hexToRgb(FB.mapLook.current().seaVoid) };
}

function sameColor(a, b, tolerance) {
  return Math.abs(a[0] - b[0]) <= tolerance && Math.abs(a[1] - b[1]) <= tolerance &&
    Math.abs(a[2] - b[2]) <= tolerance;
}

test.describe('map tiles on desktop', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('tiles fill the view at three zooms and a frame only copies finished tiles', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    const levels = [];
    for (const key of Object.keys(ZOOMS)) {
      await page.evaluate(viewAt, { zoom:ZOOMS[key], center:CENTER });
      const off = await page.evaluate(stillFrame);
      const result = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map;
        // the plain ground: the two layers together must give the old renderer's colors
        T.configure({ painter:false });
        T.setEnabled(true);
        const painted = T.flush();
        const before = T.stats.groundPaints + T.stats.realmPaints;
        if (FB.mapLabels) FB.mapLabels.flush();
        M.render();
        const frame = Object.assign({}, T.stats.frame);
        // a small pan stays inside the painted ring: the frame copies tiles only
        M.panBy(Math.round(M.canvas.width / 10), Math.round(M.canvas.height / 10));
        M.render();
        const panFrame = Object.assign({}, T.stats.frame);
        const paintsInFrames = T.stats.groundPaints + T.stats.realmPaints - before;
        M.panBy(-Math.round(M.canvas.width / 10), -Math.round(M.canvas.height / 10));
        const level = T.levelFor(M.zoom);
        const rects = T.visibleKeys().map(function (k) { return T.tileRect(k); });
        return { painted:painted, frame:frame, panFrame:panFrame, paintsInFrames:paintsInFrames, level:level,
          sizes:rects.map(function (r) { return r ? [r.w, r.h, r.s] : null; }),
          retained:T.retainedBytes(), cap:T.capBytes() };
      });
      const on = await page.evaluate(stillFrame);
      levels.push(result.level);
      expect(result.painted, key + ' tiles painted').toBeGreaterThan(0);
      expect(result.frame.visible, key + ' visible tiles').toBeGreaterThan(0);
      expect(result.frame.drawn, key + ' every visible tile drawn').toBe(result.frame.visible);
      expect(result.frame.missing, key + ' no missing tile').toBe(0);
      expect(result.panFrame.missing, key + ' no missing tile after a small pan').toBe(0);
      expect(result.paintsInFrames, key + ' frames paint nothing').toBe(0);
      result.sizes.forEach(function (size) {
        expect(size, key + ' tile record').toBeTruthy();
        expect(size[0]).toBeLessThanOrEqual(256);
        expect(size[1]).toBeLessThanOrEqual(256);
        expect(size[2]).toBe(result.level);
      });
      expect(result.retained, key + ' within the desktop cap').toBeLessThanOrEqual(result.cap);
      expect(result.cap).toBe(96000000);
      // no hole, and the two layers together give the old renderer's colors
      let close = 0;
      on.samples.forEach(function (color, i) {
        expect(sameColor(color, on.voidColor, 0), key + ' sample ' + i + ' is not a hole').toBe(false);
        if (sameColor(color, off.samples[i], 16)) close++;
      });
      expect(close / on.samples.length, key + ' share of samples matching the old renderer').toBeGreaterThanOrEqual(0.85);
      await page.evaluate(function () { FB.mapTiles.setEnabled(false); });
      await page.evaluate(function () { FB.mapTiles.configure({ painter:null }); });
    }
    expect(levels[0]).toBeLessThan(levels[1]);
    expect(levels[1]).toBeLessThan(levels[2]);
  });

  test('a pan inside the same tile bounds reuses the tile plan and still finds a missing tile', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:4, center:CENTER });
    const result = await page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map;
      T.setEnabled(true);
      T.flush();
      M.render();
      const span = T.TILE / T.levelFor(M.zoom);
      // move to just inside the top left of a tile, so a small pan keeps the tile bounds
      M.viewX = Math.floor(M.viewX / span) * span + 1;
      M.viewY = Math.floor(M.viewY / span) * span + 1;
      M.render();
      const keys = T.visibleKeys();
      const layouts = T.stats.planLayouts, reuses = T.stats.planReuses;
      M.viewX += 0.5; M.viewY += 0.5;
      M.render();
      const same = { layouts:T.stats.planLayouts - layouts, reuses:T.stats.planReuses - reuses,
        keys:T.visibleKeys(), frame:Object.assign({}, T.stats.frame) };
      // readiness is checked on every frame: a dropped tile shows as missing on a reused plan
      T.drop(keys[0]);
      M.viewX += 0.5;
      M.render();
      const dropped = { frame:Object.assign({}, T.stats.frame), reuses:T.stats.planReuses - reuses,
        has:T.has(keys[0]) };
      T.flush();
      M.render();
      const refilled = Object.assign({}, T.stats.frame);
      // a pan across a tile edge lays the tiles out again
      const before = T.stats.planLayouts;
      M.viewX += span;
      M.render();
      const crossed = { layouts:T.stats.planLayouts - before, keys:T.visibleKeys() };
      T.setEnabled(false);
      return { keys:keys, same:same, dropped:dropped, refilled:refilled, crossed:crossed };
    });
    expect(result.same.layouts).toBe(0);
    expect(result.same.reuses).toBe(1);
    expect(result.same.keys).toEqual(result.keys);
    expect(result.same.frame.missing).toBe(0);
    expect(result.same.frame.drawn).toBe(result.same.frame.visible);
    expect(result.dropped.reuses).toBe(2);
    expect(result.dropped.has).toBe(false);
    expect(result.dropped.frame.missing, 'the dropped tile is missing on a reused plan').toBe(1);
    expect(result.refilled.missing).toBe(0);
    expect(result.crossed.layouts).toBe(1);
    expect(result.crossed.keys).not.toEqual(result.keys);
  });

  test('eviction holds the memory cap while panning', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:4, center:CENTER });
    const result = await page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map;
      T.setEnabled(true);
      T.flush();
      M.render();
      const tileOf = 256 * 256 * 4 * 2;
      // the cap counts the ground painter's lookup data with the canvases
      const fixed = T.usedBytes() - T.tileBytes();
      const screen = M.canvas.width * M.canvas.height * 4;
      const span = 256 / T.levelFor(M.zoom);
      const mostVisible = (Math.ceil(M.canvas.width / M.zoom / span) + 1) *
        (Math.ceil(M.canvas.height / M.zoom / span) + 1);
      // room for any view and two more tiles, far less than a whole level
      const cap = fixed + screen + (mostVisible + 2) * tileOf;
      T.configure({ capBytes:cap });
      const steps = [];
      const evictionsBefore = T.stats.evictions;
      for (let i = 0; i < 12; i++) {
        M.panBy(Math.round(M.canvas.width * (i < 6 ? 0.7 : -0.7)), Math.round(M.canvas.height * (i % 2 ? -0.4 : 0.4)));
        T.flush();
        M.render();
        steps.push({ retained:T.usedBytes(), missing:T.stats.frame.missing, tiles:T.tileCount() });
      }
      const evictions = T.stats.evictions - evictionsBefore;
      // a cap that cannot hold the view: the tiles that do not fit show the simple base
      T.configure({ capBytes:fixed + screen + 4 * tileOf });
      T.flush();
      M.render();
      const tight = { retained:T.usedBytes(), cap:T.capBytes(), frame:Object.assign({}, T.stats.frame),
        blocked:T.stats.capBlocked };
      T.configure({ capBytes:null });
      return { cap:cap, steps:steps, evictions:evictions, tight:tight, restoredCap:T.capBytes() };
    });
    result.steps.forEach(function (step, i) {
      expect(step.retained, 'pan ' + i + ' retained bytes').toBeLessThanOrEqual(result.cap);
      expect(step.missing, 'pan ' + i + ' missing tiles').toBe(0);
    });
    expect(result.evictions).toBeGreaterThan(0);
    expect(result.tight.retained).toBeLessThanOrEqual(result.tight.cap);
    expect(result.tight.frame.missing).toBeGreaterThan(0);
    expect(result.tight.frame.simple).toBe(result.tight.frame.missing);
    expect(result.tight.blocked).toBeGreaterThan(0);
    expect(result.restoredCap).toBe(96000000);
  });

  test('a missing tile shows the simple base', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:4, center:CENTER });
    const result = await page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map, ctx = M.ctx;
      function read(points) {
        return points.map(function (p) { return Array.prototype.slice.call(ctx.getImageData(p[0], p[1], 1, 1).data, 0, 3); });
      }
      T.setEnabled(true);
      T.flush();
      if (FB.mapLabels) FB.mapLabels.flush();
      M.render();
      // a visible tile wholly inside the canvas
      const z = M.zoom, sx = M.viewX, sy = M.viewY;
      const key = T.visibleKeys().find(function (k) {
        const r = T.tileRect(k);
        return r && (r.x0 - sx) * z >= 0 && (r.y0 - sy) * z >= 0 &&
          (r.x0 + r.cw - sx) * z <= M.canvas.width && (r.y0 + r.ch - sy) * z <= M.canvas.height;
      });
      const r = T.tileRect(key), points = [];
      // world cell centres inside the tile, away from its edges
      for (let j = 1; j < 8; j++) {
        for (let i = 1; i < 8; i++) {
          const wx = Math.floor(r.x0 + r.cw * i / 8) + 0.5, wy = Math.floor(r.y0 + r.ch * j / 8) + 0.5;
          points.push([Math.floor((wx - sx) * z), Math.floor((wy - sy) * z)]);
        }
      }
      T.drop(key);
      M.render();   // reads below run before any painting task
      const frame = Object.assign({}, T.stats.frame);
      const missing = read(points);
      const stillMissing = !T.has(key);
      // desktop keeps no world-sized base or flat image while tiles are on
      const worldSizes = [M.base, M.baseFlat].map(function (c) { return [c.width, c.height]; });
      T.setEnabled(false);
      if (FB.mapLabels) FB.mapLabels.flush();
      M.render();
      const old = read(points);
      return { key:key, frame:frame, missing:missing, old:old, stillMissing:stillMissing, worldSizes:worldSizes,
        restored:[M.base, M.baseFlat].map(function (c) { return [c.width, c.height]; }),
        world:[FB.world.W, FB.world.H], voidColor:FB.hexToRgb(FB.mapLook.current().seaVoid) };
    });
    expect(result.key).toBeTruthy();
    expect(result.stillMissing).toBe(true);
    expect(result.frame.missing).toBe(1);
    expect(result.frame.simple).toBe(1);
    expect(result.worldSizes).toEqual([[0, 0], [0, 0]]);
    expect(result.restored).toEqual([result.world, result.world]);
    // the half-resolution simple base: each county's flat color, near the old base image
    let close = 0;
    result.missing.forEach(function (color, i) {
      expect(sameColor(color, result.voidColor, 0), 'point ' + i + ' is not a hole').toBe(false);
      if (sameColor(color, result.old[i], 24)) close++;
    });
    expect(close / result.missing.length, 'share of points near the base image').toBeGreaterThanOrEqual(0.6);
  });

  test('a frame copies one image per tile, laid from the ground and the realm layer', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:4, center:CENTER });
    const result = await page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map, ctx = M.ctx;
      T.setEnabled(true);
      T.flush();
      M.render();
      const visible = T.stats.frame.visible;
      // count the images the backdrop copies onto the visible canvas (labels and markers are not drawn here)
      let copies = 0;
      const draw = ctx.drawImage;
      ctx.drawImage = function () { copies++; return draw.apply(this, arguments); };
      try { T.draw(ctx, M.viewX, M.viewY, M.zoom, 0); }
      finally { ctx.drawImage = draw; }
      const frame = Object.assign({}, T.stats.frame);
      // each tile keeps its ground and its view; the realm layer canvas is shared
      const names = T.canvases().map(function (row) { return row.name; });
      const perTile = names.filter(function (n) { return /^mapTiles\.\d/.test(n); });
      const shared = names.filter(function (n) { return n === 'mapTiles.realmLayer'; }).length;
      // an ownership change lays new realm layers over the ground already painted
      const groundsBefore = T.stats.groundPaints;
      M.buildBase();
      T.flush();
      M.render();
      const after = Object.assign({}, T.stats.frame);
      const groundRepaints = T.stats.groundPaints - groundsBefore;
      T.setEnabled(false);
      return { visible:visible, copies:copies, frame:frame, shared:shared, after:after, groundRepaints:groundRepaints,
        views:perTile.filter(function (n) { return /\.view$/.test(n); }).length,
        grounds:perTile.filter(function (n) { return /\.ground$/.test(n); }).length };
    });
    expect(result.frame.missing).toBe(0);
    expect(result.frame.drawn).toBe(result.visible);
    expect(result.copies, 'one copy per visible tile').toBe(result.frame.drawn);
    expect(result.views).toBe(result.grounds);
    expect(result.views).toBeGreaterThan(0);
    expect(result.shared).toBe(1);
    expect(result.after.missing).toBe(0);
    expect(result.groundRepaints, 'an ownership change paints no ground').toBe(0);
  });

  test('the painted ground fills the view at three zooms and frames only copy tiles', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    for (const key of Object.keys(ZOOMS)) {
      await page.evaluate(viewAt, { zoom:ZOOMS[key], center:CENTER });
      const result = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map;
        T.setEnabled(true);
        const painted = T.flush();
        const before = T.stats.groundPaints + T.stats.realmPaints;
        M.render();
        M.panBy(Math.round(M.canvas.width / 10), Math.round(M.canvas.height / 10));
        M.render();
        const frame = Object.assign({}, T.stats.frame);
        M.panBy(-Math.round(M.canvas.width / 10), -Math.round(M.canvas.height / 10));
        return { painted:painted, painter:T.painterActive(), frame:frame,
          paintsInFrames:T.stats.groundPaints + T.stats.realmPaints - before,
          used:T.usedBytes(), cap:T.capBytes() };
      });
      const on = await page.evaluate(stillFrame);
      await page.evaluate(function () { FB.mapTiles.setEnabled(false); });
      expect(result.painter, key + ' ground painter active').toBe(true);
      expect(result.painted, key + ' tiles painted').toBeGreaterThan(0);
      expect(result.frame.missing, key + ' no missing tile after a small pan').toBe(0);
      expect(result.paintsInFrames, key + ' frames paint nothing').toBe(0);
      expect(result.used, key + ' within the desktop cap').toBeLessThanOrEqual(result.cap);
      on.samples.forEach(function (color, i) {
        expect(sameColor(color, on.voidColor, 0), key + ' sample ' + i + ' is not a hole').toBe(false);
      });
    }
  });

  test('the ground painter gives the same pixels for the same tile twice and changes no world data',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      await page.evaluate(viewAt, { zoom:4, center:CENTER });
      const rows = await page.evaluate(function (center) {
        const T = FB.mapTiles, P = FB.mapPaint, w = FB.world, home = w.byId[center];
        function hash(data) {
          let h = 2166136261;
          for (let i = 0; i < data.length; i++) { h ^= data[i]; h = Math.imul(h, 16777619); }
          return h >>> 0;
        }
        const gridBefore = hash(new Uint8Array(w.grid.buffer, w.grid.byteOffset, w.grid.byteLength));
        const rngBefore = JSON.stringify(FB.getRngState()), uidBefore = FB.getUidCounter();
        T.setEnabled(true);
        T.flush();
        const tables = T.groundTables();
        const out = [];
        T.LEVELS.forEach(function (s) {
          const span = 256 / s, tx = Math.floor(home.cx / span), ty = Math.floor(home.cy / span);
          const first = T.paintTile(s, false, tx, ty);
          const tileA = hash(T.groundPixels(first.key));
          // another tile in between reuses the painter's scratch space
          T.paintTile(s, false, tx + 1, ty);
          const second = T.paintTile(s, false, tx, ty);
          const tileB = hash(T.groundPixels(second.key));
          const req = T.paintRequestOf(first.key);
          const a = new Uint8ClampedArray(req.w * req.h * 4), b = new Uint8ClampedArray(req.w * req.h * 4);
          P.paintGround(tables, req, a, req.w);
          P.paintGround(tables, { s:s, x0:req.x0, y0:req.y0 + span, w:req.w, h:req.h, ratio:req.ratio }, b, req.w);
          P.paintGround(tables, req, b, req.w);
          const colors = {};
          for (let i = 0; i < a.length; i += 4) colors[a[i] + ',' + a[i + 1] + ',' + a[i + 2]] = true;
          out.push({ s:s, key:first.key, painter:first.painter, tileA:tileA, tileB:tileB, directA:hash(a),
            directB:hash(b), colors:Object.keys(colors).length, size:[req.w, req.h] });
        });
        T.setEnabled(false);
        return { rows:out, gridSame:hash(new Uint8Array(w.grid.buffer, w.grid.byteOffset, w.grid.byteLength)) === gridBefore,
          rngSame:JSON.stringify(FB.getRngState()) === rngBefore, uidSame:FB.getUidCounter() === uidBefore };
      }, CENTER);
      expect(rows.rows.length).toBe(4);
      rows.rows.forEach(function (row) {
        expect(row.painter, row.key + ' painted by the ground painter').toBe(true);
        expect(row.tileB, row.key + ' tile painted twice').toBe(row.tileA);
        expect(row.directB, row.key + ' painter called twice').toBe(row.directA);
        expect(row.directA, row.key + ' tile holds the painter pixels').toBe(row.tileA);
        expect(row.colors, row.key + ' a painted tile is not flat').toBeGreaterThan(50);
      });
      expect(rows.gridSame, 'world grid unchanged').toBe(true);
      expect(rows.rngSame, 'random state unchanged').toBe(true);
      expect(rows.uidSame, 'uid counter unchanged').toBe(true);
    });

  test('the ground lookup data is single bytes or half resolution and counts against the cap',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      await page.evaluate(viewAt, { zoom:4, center:CENTER });
      const result = await page.evaluate(function () {
        const T = FB.mapTiles, P = FB.mapPaint, w = FB.world;
        const dataBefore = JSON.stringify(FBDATA.mapGround);
        T.setEnabled(true);
        T.flush();
        const t = T.groundTables();
        const arrays = { tint:t.tint, mountains:t.mountains, hills:t.hills, sea:t.sea };
        const kinds = {}, lengths = {};
        Object.keys(arrays).forEach(function (k) {
          kinds[k] = Object.prototype.toString.call(arrays[k]);
          lengths[k] = arrays[k].length;
        });
        const sum = t.tint.byteLength + t.mountains.byteLength + t.hills.byteLength + t.sea.byteLength +
          t.rivers.pts.byteLength + t.rivers.starts.byteLength + t.rivers.boxes.byteLength;
        const out = { W:w.W, H:w.H, kinds:kinds, lengths:lengths, bytes:t.bytes, sum:sum,
          lookup:T.lookupBytes(), scratch:P.SCRATCH_BYTES, used:T.usedBytes(), retained:T.retainedBytes(),
          cap:T.capBytes(), faults:P.catalogFaults(FBDATA.mapGround) };
        // a broken table is rejected and the tile path keeps the plain ground
        const broken = JSON.parse(dataBefore);
        broken.sea.deepTo = 1;
        broken.relief.light = 'white';
        broken.extra = {};
        out.brokenFaults = P.catalogFaults(broken);
        const kept = FBDATA.mapGround;
        FBDATA.mapGround = broken;
        T.configure({ painter:false });
        T.configure({ painter:true });
        out.brokenPainter = T.painterActive();
        out.brokenLookup = T.lookupBytes();
        FBDATA.mapGround = kept;
        T.configure({ painter:false });
        T.configure({ painter:null });
        out.restoredPainter = T.painterActive();
        T.setEnabled(false);
        out.offLookup = T.lookupBytes();
        out.dataSame = JSON.stringify(FBDATA.mapGround) === dataBefore;
        return out;
      });
      const half = Math.ceil(result.W / 2) * Math.ceil(result.H / 2);
      Object.keys(result.kinds).forEach(function (k) {
        expect(result.kinds[k], k + ' is single bytes').toBe('[object Uint8Array]');
      });
      expect(result.lengths.sea, 'sea distance at full resolution').toBe(result.W * result.H);
      expect(result.lengths.tint, 'terrain tint at half resolution').toBe(half * 3);
      expect(result.lengths.mountains, 'mountain share at half resolution').toBe(half);
      expect(result.lengths.hills, 'hill share at half resolution').toBe(half);
      expect(result.bytes).toBe(result.sum);
      // under 3 bytes per world cell, against 36 for nine decimal fields
      expect(result.bytes).toBeLessThan(result.W * result.H * 3);
      expect(result.lookup).toBeGreaterThanOrEqual(result.bytes + result.scratch);
      expect(result.used - result.retained, 'the cap counts the lookup data').toBe(result.lookup);
      expect(result.used).toBeLessThanOrEqual(result.cap);
      expect(result.faults).toEqual([]);
      expect(result.brokenFaults.length).toBeGreaterThanOrEqual(3);
      expect(result.brokenPainter).toBe(false);
      expect(result.brokenLookup).toBe(0);
      expect(result.restoredPainter).toBe(true);
      expect(result.offLookup).toBe(0);
      expect(result.dataSame).toBe(true);
    });

  test('coast pixels fall on the land side of the land mask', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:4, center:CENTER });
    const rows = await page.evaluate(function (center) {
      const T = FB.mapTiles, P = FB.mapPaint, w = FB.world, W = w.W, grid = w.grid, home = w.byId[center];
      const C = P.CLASS;
      T.setEnabled(true);
      T.flush();
      const tables = T.groundTables(), out = [];
      T.LEVELS.forEach(function (s) {
        const span = 256 / s, row = { s:s, pixels:0, coast:0, coastOnSea:0, seaOnLand:0, landOnSea:0,
          edges:0, edgesWithoutCoast:0, coastLight:0, landLight:0, landCount:0 };
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const tx = Math.floor(home.cx / span) + dx, ty = Math.floor(home.cy / span) + dy;
            const painted = T.paintTile(s, false, tx, ty);
            if (!painted) continue;
            const req = T.paintRequestOf(painted.key), n = req.w * req.h;
            const classes = new Uint8Array(n), px = new Uint8ClampedArray(n * 4);
            P.paintGround(tables, Object.assign({ classes:classes }, req), px, req.w);
            const land = new Uint8Array(n);
            for (let y = 0; y < req.h; y++) {
              const wy = req.y0 + (y + 0.5) / s;
              for (let x = 0; x < req.w; x++) {
                const wx = req.x0 + (x + 0.5) / s, i = y * req.w + x, c = classes[i];
                // land or sea of the drawn map: the county grid moved by the shared edge shift
                const isLand = P.drawnCell(grid, W, w.H, wx, wy) !== 0;
                land[i] = isLand ? 1 : 0;
                row.pixels++;
                if (c === C.coast) {
                  row.coast++;
                  if (!isLand) row.coastOnSea++;
                  row.coastLight += px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2];
                }
                if ((c === C.sea || c === C.shore) && isLand) row.seaOnLand++;
                if ((c === C.land || c === C.river) && !isLand) row.landOnSea++;
                if (c === C.land) { row.landLight += px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]; row.landCount++; }
              }
            }
            // every land pixel that touches a sea pixel across a cell edge is coast
            for (let y = 0; y < req.h; y++) {
              for (let x = 0; x < req.w; x++) {
                const i = y * req.w + x;
                [[1, 0], [0, 1]].forEach(function (d) {
                  const nx = x + d[0], ny = y + d[1];
                  if (nx >= req.w || ny >= req.h) return;
                  const j = ny * req.w + nx;
                  if (land[i] === land[j]) return;
                  row.edges++;
                  const k = land[i] ? i : j;
                  if (classes[k] !== C.coast && classes[k] !== C.river) row.edgesWithoutCoast++;
                });
              }
            }
          }
        }
        out.push(row);
      });
      T.setEnabled(false);
      return out;
    }, CENTER);
    expect(rows.length).toBe(4);
    rows.forEach(function (row) {
      const label = 'level ' + row.s;
      expect(row.edges, label + ' tiles hold a coast').toBeGreaterThan(0);
      expect(row.coast, label + ' coast pixels painted').toBeGreaterThan(0);
      expect(row.coastOnSea, label + ' coast pixels on sea cells').toBe(0);
      expect(row.seaOnLand, label + ' sea pixels on land cells').toBe(0);
      expect(row.landOnSea, label + ' land pixels on sea cells').toBe(0);
      expect(row.edgesWithoutCoast, label + ' land pixels at the shore without the coast line').toBe(0);
      expect(row.coastLight / row.coast, label + ' the coast line is darker than open land')
        .toBeLessThan(row.landLight / row.landCount);
    });
  });

  test('with the switch off the map draws exactly as before', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    for (const zoom of [null, 4, 14]) {
      await page.evaluate(viewAt, { zoom:zoom, center:CENTER });
      const fresh = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map;
        return { enabled:T.enabled, active:T.active(), canvases:T.canvases().length, tiles:T.tileCount(),
          sizes:[M.base, M.baseFlat, M.hilite].map(function (c) { return [c.width, c.height]; }),
          world:[FB.world.W, FB.world.H] };
      });
      expect(fresh.enabled).toBe(false);
      expect(fresh.active).toBe(false);
      expect(fresh.canvases).toBe(0);
      expect(fresh.tiles).toBe(0);
      fresh.sizes.forEach(function (size) { expect(size).toEqual(fresh.world); });
      const first = await page.evaluate(stillFrame);
      const again = await page.evaluate(stillFrame);
      expect(again.hash, 'two still frames agree').toBe(first.hash);
      await page.evaluate(function () {
        FB.mapTiles.setEnabled(true);
        FB.mapTiles.flush();
        FB.map.render();
        FB.mapTiles.setEnabled(false);
      });
      const after = await page.evaluate(stillFrame);
      const state = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map;
        return { canvases:T.canvases().length, tiles:T.tileCount(),
          sizes:[M.base, M.baseFlat, M.hilite].map(function (c) { return [c.width, c.height]; }) };
      });
      expect(after.hash, 'zoom ' + zoom + ' frame after the switch was turned off').toBe(first.hash);
      expect(state.canvases).toBe(0);
      expect(state.tiles).toBe(0);
      state.sizes.forEach(function (size) { expect(size).toEqual(fresh.world); });
    }
  });
});

test.describe('map tiles on a phone', function () {
  test.use({ viewport:{ width:390, height:844 }, deviceScaleFactor:3, hasTouch:true });

  test('phones paint tiles at ratio 2, drop the world images and keep the phone cap', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    const rows = [];
    for (const key of Object.keys(ZOOMS)) {
      await page.evaluate(viewAt, { zoom:ZOOMS[key], center:CENTER });
      rows.push(Object.assign({ key:key }, await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map;
        T.setEnabled(true);
        T.flush();
        M.render();
        const frame = Object.assign({}, T.stats.frame);
        const level = T.levelFor(M.zoom);
        const out = { phone:T.isPhone(), dpr:M.dpr, density:T.density(), cap:T.capBytes(), level:level,
          zoom:M.zoom, frame:frame,
          worldSizes:[M.base, M.baseFlat].map(function (c) { return [c.width, c.height]; }),
          steps:[] };
        for (let i = 0; i < 8; i++) {
          M.panBy(Math.round(M.canvas.width * (i % 2 ? -0.7 : 0.7)), Math.round(M.canvas.height * 0.4));
          T.flush();
          M.render();
          out.steps.push({ retained:T.retainedBytes(), missing:T.stats.frame.missing });
        }
        // a missing tile shows the half-resolution simple base, not a hole
        const k = T.visibleKeys()[0];
        T.drop(k);
        M.render();
        out.dropped = Object.assign({}, T.stats.frame);
        out.painter = T.painterActive();
        out.lookup = T.lookupBytes();
        out.used = T.usedBytes();
        T.setEnabled(false);
        out.restored = [M.base, M.baseFlat].map(function (c) { return [c.width, c.height]; });
        out.world = [FB.world.W, FB.world.H];
        return out;
      })));
    }
    rows.forEach(function (row) {
      expect(row.phone, row.key + ' phone profile').toBe(true);
      expect(row.dpr).toBe(3);
      expect(row.density).toBeCloseTo(2 / 3, 5);
      expect(row.cap).toBe(32000000);
      // tile pixels per canvas pixel stay near the ratio-2 density (level 1 is the floor)
      if (row.level > 1) {
        expect(row.level / row.zoom, row.key + ' tile density').toBeLessThanOrEqual(2 / 3 * Math.SQRT2 + 1e-6);
      }
      expect(row.frame.missing, row.key + ' tiles fill the view').toBe(0);
      expect(row.worldSizes).toEqual([[0, 0], [0, 0]]);
      row.steps.forEach(function (step, i) {
        expect(step.retained, row.key + ' pan ' + i + ' within the phone cap').toBeLessThanOrEqual(row.cap);
        expect(step.missing, row.key + ' pan ' + i + ' missing tiles').toBe(0);
      });
      expect(row.dropped.missing).toBe(1);
      expect(row.dropped.simple).toBe(1);
      // the ground painter's lookup data counts against the phone cap too
      expect(row.painter, row.key + ' ground painter active').toBe(true);
      expect(row.lookup).toBeGreaterThan(0);
      expect(row.used, row.key + ' canvases and lookup data within the phone cap').toBeLessThanOrEqual(row.cap);
      expect(row.restored).toEqual([row.world, row.world]);
    });
  });
});

/* Runs in the page: helpers for the phone far composite. backdrop draws one
   moving frame's backdrop as an animation frame draws it (the view a step
   away first, then the view itself inside an animation frame) into a
   scratch canvas, so the tile path alone is compared, without names, the
   home flag or markers. compare counts differing pixels of two backdrops,
   undrawn pixels of the first, and the worst share of differing pixels in
   one column or row inside the world (a seam). aligned moves a view so the
   composite's offset is a whole number of pixels, where the composite and
   the tile copies place every tile alike. */
function installCompositeHelpers() {
  const T = FB.mapTiles, M = FB.map;
  window.composite = {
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
    compare:function (a, b, sx, sy) {
      const el = M.canvas, w = FB.world, z = M.zoom, W = el.width, H = el.height;
      const x0 = Math.max(0, Math.round((0 - sx) * z)), x1 = Math.min(W, Math.round((w.W - sx) * z));
      const y0 = Math.max(0, Math.round((0 - sy) * z)), y1 = Math.min(H, Math.round((w.H - sy) * z));
      const cols = new Uint32Array(W), rows = new Uint32Array(H);
      let differ = 0, holes = 0;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const o = (y * W + x) * 4;
          if (a[o + 3] !== 255) holes++;
          if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2] || a[o + 3] !== b[o + 3]) {
            differ++;
            if (x >= x0 && x < x1 && y >= y0 && y < y1) { cols[x]++; rows[y]++; }
          }
        }
      }
      let worstCol = 0, worstRow = 0;
      for (let x = x0; x < x1; x++) worstCol = Math.max(worstCol, cols[x] / Math.max(1, y1 - y0));
      for (let y = y0; y < y1; y++) worstRow = Math.max(worstRow, rows[y] / Math.max(1, x1 - x0));
      return { differ:differ, share:differ / (W * H), holes:holes, worstCol:worstCol, worstRow:worstRow,
        world:[x0, y0, x1, y1] };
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
    /* the composite and the tile copies of one moving frame at a view,
       compared; the reference frame is drawn as a zooming frame, which copies
       the tiles in the same way and leaves the composite as it is */
    against:function (sx, sy) {
      const zoomedAt = M.zoomedAt;
      M.zoomedAt = performance.now();
      let plain = null;
      try { plain = window.composite.backdrop(sx, sy); } finally { M.zoomedAt = zoomedAt; }
      const builds = T.stats.composite.builds;
      const on = window.composite.backdrop(sx, sy);
      return { plain:plain.frame, on:on.frame, built:T.stats.composite.builds - builds,
        cmp:window.composite.compare(on.data, plain.data, sx, sy) };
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

/* A seam or a misplaced map edge shows as a column or row of differing
   pixels; a few scattered pixels may differ in raster. */
function expectSameBackdrop(cmp, label) {
  expect(cmp.holes, label + ': no undrawn pixel').toBe(0);
  expect(cmp.share, label + ': share of pixels differing from the tile copies').toBeLessThanOrEqual(0.002);
  expect(cmp.worstCol, label + ': worst column inside the world (a seam)').toBeLessThanOrEqual(0.25);
  expect(cmp.worstRow, label + ': worst row inside the world (a seam)').toBeLessThanOrEqual(0.25);
}

test.describe('map tiles phone far composite', function () {
  test.use({ viewport:{ width:390, height:844 }, deviceScaleFactor:3, hasTouch:true });

  /* worker: tiles on and painted as in play, by the worker and the painting
     slices, so the main thread holds no whole lookup tables and the memory
     is what the phone cap meets in play (T.flush and T.paintTile build those
     tables on the main thread). off: tiles left off for the test. */
  async function startComposite(page, testInfo, mode) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:null, center:CENTER });
    await page.evaluate(installCompositeHelpers);
    await page.evaluate(installConquestHelpers);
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
        const afterFirst = C.counters();
        // a whole-pixel pan inside the same tile bounds copies the same composite at its new place
        const b = [a[0] + 58 / z, a[1]];
        const second = C.against(b[0], b[1]);
        // a pan by a fraction of a pixel: the composite at the nearest whole pixel, never a hole
        const draws = T.stats.composite.draws, builds = T.stats.composite.builds;
        const odd = C.backdrop(a[0] + 0.37 / z, a[1]);
        const oddOut = { frame:odd.frame, holes:C.holes(odd.data), builds:T.stats.composite.builds - builds,
          draws:T.stats.composite.draws - draws };
        const after = C.counters();
        return { z:z, first:first, second:second, odd:oddOut, before:before, afterFirst:afterFirst, after:after,
          expectBytes:Math.round(FB.world.W * z) * Math.round(FB.world.H * z) * 4 };
      });
      await testInfo.attach('composite-reuse.json', { contentType:'application/json', body:Buffer.from(JSON.stringify(r)) });
      // the tile copies are the reference: a rough moving frame with every tile in view
      expect(r.first.plain.composite).toBe(false);
      expect(r.first.plain.rough).toBe(true);
      expect(r.first.plain.missing).toBe(0);
      expect(r.first.on.composite, 'a moving phone far frame copies the composite').toBe(true);
      expect(r.first.on.built).toBe(true);
      expect(r.first.built).toBe(1);
      expectSameBackdrop(r.first.cmp, 'first composite frame');
      // reused, not drawn again, at a new whole-pixel place, still equal to the tiles
      expect(r.second.on.composite).toBe(true);
      expect(r.second.on.built).toBe(false);
      expect(r.second.built, 'a pan inside the bounds draws no new composite').toBe(0);
      expectSameBackdrop(r.second.cmp, 'reused composite frame');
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
      const r = await page.evaluate(function () {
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
        const stillOn = (function () {
          if (FB.mapLabels) FB.mapLabels.flush();
          M.render();
          const frame = Object.assign({}, T.stats.frame);
          const d = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
          let h = 2166136261;
          for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
          return { frame:frame, hash:h >>> 0 };
        })();
        T.configure({ composite:false });
        const stillOff = (function () {
          if (FB.mapLabels) FB.mapLabels.flush();
          M.render();
          const d = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
          let h = 2166136261;
          for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
          return { hash:h >>> 0 };
        })();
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
        M.centerOn(FB.world.byId.ravenna.id, 4, true);
        T.flush();
        const middle = C.backdrop(M.viewX, M.viewY);
        const middleAfter = C.counters();
        return { first:first, crossed:crossed, inside:inside, back:back, bytesBack:bytes,
          stillOn:stillOn, stillOff:stillOff, zoomed:zoomed,
          settled:{ frame:settled.frame, holes:C.holes(settled.data) }, zoomBefore:zoomBefore, zoomAfter:zoomAfter,
          middle:{ level:T.levelFor(M.zoom), frame:middle.frame, holes:C.holes(middle.data) }, middleAfter:middleAfter,
          worldBytes:Math.round(FB.world.W * z) * Math.round(FB.world.H * z) * 4 };
      });
      await testInfo.attach('composite-bounds-zoom.json', { contentType:'application/json', body:Buffer.from(JSON.stringify(r)) });
      expect(r.first.on.composite).toBe(true);
      expect(r.crossed.on.composite).toBe(true);
      expect(r.crossed.built, 'crossing a tile row draws a new composite').toBe(1);
      expectSameBackdrop(r.crossed.cmp, 'after crossing tile bounds');
      expect(r.inside.built).toBe(0);
      expectSameBackdrop(r.inside.cmp, 'inside the new bounds');
      expect(r.back.built, 'crossing back draws it again').toBe(1);
      expectSameBackdrop(r.back.cmp, 'back in the first bounds');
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
      await testInfo.attach('composite-cold-repaint.json', { contentType:'application/json', body:Buffer.from(JSON.stringify(r)) });
      expect(r.cold.frame.composite, 'cold tiles are not composited').toBe(false);
      expect(r.cold.frame.missing).toBeGreaterThan(0);
      expect(r.cold.frame.simple).toBe(r.cold.frame.missing);
      expect(r.cold.holes).toBe(0);
      expect(r.cold.counters.builds).toBe(0);
      expect(r.cold.counters.bytes, 'no composite is made from unfinished tiles').toBe(0);
      expect(r.warm.on.composite).toBe(true);
      expectSameBackdrop(r.warm.cmp, 'once painted');
      expect(r.dropped.frame.composite, 'a dropped tile sends the frame back to the tiles').toBe(false);
      expect(r.dropped.frame.missing).toBe(1);
      expect(r.dropped.frame.simple).toBe(1);
      expect(r.dropped.holes).toBe(0);
      expect(r.refilled.on.composite).toBe(true);
      expect(r.refilled.built).toBe(1);
      expectSameBackdrop(r.refilled.cmp, 'after the tile was painted again');
      expect(r.repainted.built, 'a repaint at the same key draws the composite again').toBe(1);
      expectSameBackdrop(r.repainted.cmp, 'after a repaint at the same key');
      expect(r.again.built).toBe(0);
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
      await testInfo.attach('composite-conquest.json', { contentType:'application/json', body:Buffer.from(JSON.stringify(r)) });
      expect(r.before.on.composite).toBe(true);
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
      expect(r.painted.on.composite).toBe(true);
      expect(r.buildsSince, 'the composite was drawn again from the repainted tiles').toBeGreaterThanOrEqual(1);
      expectSameBackdrop(r.painted.cmp, 'after the conquered tiles were painted');
      expect(r.counters.used).toBeLessThanOrEqual(r.counters.cap);
    });

  test('names, selections and markers are drawn over the composite, and a tap picks the county under it',
    async function ({ page }, testInfo) {
      await startComposite(page, testInfo, 'worker');
      const r = await page.evaluate(async function () {
        const T = FB.mapTiles, M = FB.map, C = window.composite;
        // the overlays still drawn on every frame: count their calls during composite frames
        const calls = { labels:0, armies:0, travel:0 };
        const L = FB.mapLabels, labelDraw = L && L.draw, armies = FB.renderArmies, travel = FB.renderTravel;
        if (labelDraw) L.draw = function () { calls.labels++; return labelDraw.apply(this, arguments); };
        if (armies) FB.renderArmies = function () { calls.armies++; return armies.apply(this, arguments); };
        if (travel) FB.renderTravel = function () { calls.travel++; return travel.apply(this, arguments); };
        let frames = [];
        let selection = null;
        try {
          frames.push(await C.pan(58, 0));
          frames.push(await C.pan(-58, 0));
          const plain = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
          // a selection made while paused shows on the next moving frame at the same view
          const id = FB.world.byId.ravenna.id, b = FB.provinceBounds(id);
          M.selectProvince(id);
          frames.push(await C.pan(58, 0));
          frames.push(await C.pan(-58, 0));
          const selected = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
          const z = M.zoom, W = M.canvas.width;
          const x0 = Math.max(0, Math.floor((b.minX - 2 - M.viewX) * z)), x1 = Math.min(W, Math.ceil((b.maxX + 3 - M.viewX) * z));
          const y0 = Math.max(0, Math.floor((b.minY - 2 - M.viewY) * z)), y1 = Math.min(M.canvas.height, Math.ceil((b.maxY + 3 - M.viewY) * z));
          let differ = 0, inBox = 0;
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const o = (y * W + x) * 4;
              inBox++;
              if (plain[o] !== selected[o] || plain[o + 1] !== selected[o + 1] || plain[o + 2] !== selected[o + 2]) differ++;
            }
          }
          selection = { differ:differ, inBox:inBox };
          M.selectProvince(null);
        } finally {
          if (labelDraw) L.draw = labelDraw;
          if (armies) FB.renderArmies = armies;
          if (travel) FB.renderTravel = travel;
        }
        return { frames:frames, calls:calls, selection:selection, armies:!!armies, travel:!!travel };
      });
      expect(r.frames.every(function (f) { return f.composite; }), 'every pan frame copied the composite').toBe(true);
      expect(r.calls.labels, 'names drawn on every composite frame').toBeGreaterThanOrEqual(r.frames.length);
      if (r.armies) expect(r.calls.armies).toBeGreaterThanOrEqual(r.frames.length);
      if (r.travel) expect(r.calls.travel).toBeGreaterThanOrEqual(r.frames.length);
      expect(r.selection.inBox).toBeGreaterThan(0);
      expect(r.selection.differ, 'the paused selection is drawn on the composite frame').toBeGreaterThan(0);

      // a tap after a composite frame: no toast or control within the touch contact, the county under it
      const tap = await page.evaluate(async function () {
        const T = FB.mapTiles, M = FB.map, C = window.composite, w = FB.world;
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
      await testInfo.attach('composite-memory.json', { contentType:'application/json', body:Buffer.from(JSON.stringify(r)) });
      expect(r.made.on.composite).toBe(true);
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
      expect(r.back.on.composite, 'with the cap back the composite returns').toBe(true);
      expectSameBackdrop(r.back.cmp, 'after the cap came back');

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
      await testInfo.attach('composite-resize-release.json', { contentType:'application/json', body:Buffer.from(JSON.stringify(resized)) });
      expect(resized.canvas[1], 'the map canvas was resized').not.toBe(r.canvasHeight);
      expect(resized.idle).toBe(true);
      expect(resized.idleAgain).toBe(true);
      expect(resized.cmp.plain.missing).toBe(0);
      if (resized.cmp.on.composite) expectSameBackdrop(resized.cmp.cmp, 'after a resize');
      else expect(resized.cmp.cmp.holes).toBe(0);
      expect(resized.counters.used).toBeLessThanOrEqual(resized.counters.cap);
      expect(resized.off.bytes, 'tiles off frees the composite').toBe(0);
      expect(resized.off.listed).toBe(false);
      expect(resized.again.on.composite).toBe(true);
      expect(resized.world.bytes, 'a new map frees the composite').toBe(0);
      expect(resized.world.listed).toBe(false);
    });
});

test.describe('map tiles composite on desktop', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('desktop moving frames keep copying the tiles', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:null, center:CENTER });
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

/* Tile paint time with the ground painter (js/map_paint.js), at the sizes
   of the map performance diagnostic: the 3 by 3 tiles around Ravenna at
   each tile level (1, 2, 4 and 8 tile pixels per world cell), both layers
   timed apart, and the time to build the ground lookup tables, without
   throttling and with Chromium CPU throttling. Recorded and attached as
   JSON; no assertion is about speed. */
const { PROFILES, CPU_THROTTLE, summarize } = require('../support/game/map-performance');

/* Runs in the page. */
function tilePaintTimes(input) {
  const T = FB.mapTiles, M = FB.map, home = FB.world.byId[input.center];
  FB.game.setPaused(true);
  T.setEnabled(true);
  // the main thread's own tables and whole-tile cost, as the sliced path has them
  T.configure({ worker:false });
  // build the lookup tables again under this throttle
  T.configure({ painter:false });
  T.configure({ painter:true });
  const out = { prepareMs:T.stats.prepareMs, painter:T.painterActive(), phone:T.isPhone(),
    ratio:M.dpr * T.density(), lookupBytes:T.lookupBytes(), levels:{} };
  T.LEVELS.forEach(function (s) {
    const span = 256 / s, cx = Math.floor(home.cx / span), cy = Math.floor(home.cy / span), rows = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const r = T.paintTile(s, false, cx + dx, cy + dy);
        if (r) rows.push({ key:r.key, groundMs:r.groundMs, realmMs:r.realmMs, painter:r.painter });
      }
    }
    out.levels[s] = rows;
  });
  T.configure({ worker:null });
  T.setEnabled(false);
  return out;
}

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe('ground tile paint time, ' + profileKey + ' ' + profile.width + ' by ' + profile.height +
    ' at ratio ' + profile.ratio, function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    test('records the time to paint one tile at each level, unthrottled and CPU throttled ' + CPU_THROTTLE + 'x',
      async function ({ page, browserName }, testInfo) {
        test.skip(browserName !== 'chromium', 'CPU throttling is a Chromium feature.');
        await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
        const runs = {};
        for (const rate of [1, CPU_THROTTLE]) {
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate:rate });
          try {
            runs[rate] = await page.evaluate(tilePaintTimes, { center:CENTER });
          } finally {
            await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
            await cdp.detach();
          }
        }
        const report = { project:testInfo.project.name, profile:profileKey,
          viewport:{ width:profile.width, height:profile.height }, ratio:profile.ratio, campaign:CAMPAIGN_CODE,
          center:CENTER, runs:{} };
        Object.keys(runs).forEach(function (rate) {
          const run = runs[rate], levels = {};
          Object.keys(run.levels).forEach(function (s) {
            const rows = run.levels[s];
            levels[s] = {
              ground:summarize(rows.map(function (r) { return r.groundMs; })),
              realm:summarize(rows.map(function (r) { return r.realmMs; })),
              both:summarize(rows.map(function (r) { return r.groundMs + r.realmMs; })),
              samples:rows
            };
          });
          report.runs[rate] = { cpuThrottle:Number(rate), prepareMs:run.prepareMs, painter:run.painter,
            phone:run.phone, tileRatio:run.ratio, lookupBytes:run.lookupBytes, levels:levels };
        });
        await testInfo.attach('map-tile-paint-' + profileKey + '.json', { contentType:'application/json',
          body:Buffer.from(JSON.stringify(report, null, 2)) });
        const digest = { project:report.project, profile:profileKey, runs:{} };
        Object.keys(report.runs).forEach(function (rate) {
          const run = report.runs[rate];
          const row = { prepareMs:run.prepareMs, lookupBytes:run.lookupBytes, ground:{}, realm:{} };
          Object.keys(run.levels).forEach(function (s) {
            row.ground[s] = { median:run.levels[s].ground.median, p95:run.levels[s].ground.p95 };
            row.realm[s] = { median:run.levels[s].realm.median, p95:run.levels[s].realm.p95 };
          });
          digest.runs[rate] = row;
        });
        testInfo.annotations.push({ type:'map-tile-paint', description:JSON.stringify(digest) });
        console.log('map-tile-paint ' + JSON.stringify(digest));
        [1, CPU_THROTTLE].forEach(function (rate) {
          const run = report.runs[rate];
          expect(run, 'run at throttle ' + rate).toBeTruthy();
          expect(run.painter).toBe(true);
          expect(run.phone).toBe(profileKey === 'phone');
          expect(Number.isFinite(run.prepareMs)).toBe(true);
          expect(run.lookupBytes).toBeGreaterThan(0);
          [1, 2, 4, 8].forEach(function (s) {
            const level = run.levels[s];
            expect(level && level.samples.length, 'tiles painted at level ' + s).toBeGreaterThan(0);
            level.samples.forEach(function (r) {
              expect(r.painter).toBe(true);
              expect(Number.isFinite(r.groundMs) && r.groundMs >= 0).toBe(true);
              expect(Number.isFinite(r.realmMs) && r.realmMs >= 0).toBe(true);
            });
          });
        });
      });
  });
});

/* Painting off the main thread: a worker started from a Blob paints the
   ground layers and returns raw pixels; a browser that refuses the worker
   paints them on the main thread in bands of rows. Both give exactly the
   pixels of a whole tile painted on the main thread, and the bands keep
   every painting task under 50 ms with Chromium CPU throttling. */

/* Runs in the page: the tile path's paint state, then, after every wanted
   tile is painted (or limitMs passed), the frame and the counters, and the
   ground pixels of up to input.compare visible tiles hashed next to a whole
   tile painted on the main thread from the same request. */
async function paintAndCompare(input) {
  const T = FB.mapTiles, P = FB.mapPaint, M = FB.map;
  function hash(data) {
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) { h ^= data[i]; h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  async function idle() {
    const t0 = performance.now();
    M.request();
    await new Promise(function (resolve) { requestAnimationFrame(resolve); });
    while (!T.idle() && performance.now() - t0 < input.limitMs) await sleep(20);
    return T.idle();
  }
  FB.game.setPaused(true);
  if (input.zoom === null) M.fitView(); else M.centerOn(input.center, input.zoom, true);
  if (input.enable) T.setEnabled(true);
  M.request();
  const out = { mode:T.paintMode() };
  if (input.firstFrame) {
    // before any painting task: every visible tile shows the simple base
    M.render();
    out.firstFrame = Object.assign({}, T.stats.frame);
  }
  out.settled = await idle();
  if (FB.mapLabels) FB.mapLabels.flush();
  M.render();
  out.frame = Object.assign({}, T.stats.frame);
  out.stats = { workerPaints:T.stats.workerPaints, bandPaints:T.stats.bandPaints,
    groundPaints:T.stats.groundPaints, workerFailures:T.stats.workerFailures,
    prepareWhere:T.stats.prepareWhere };
  out.lookup = T.lookupBytes();
  out.cut = T.usedBytes() - T.retainedBytes();
  const tables = T.groundTables();
  out.lookupWithMainTables = T.lookupBytes();
  out.rows = T.visibleKeys().slice(0, input.compare).map(function (key) {
    const req = T.paintRequestOf(key), px = new Uint8ClampedArray(req.w * req.h * 4);
    P.paintGround(tables, req, px, req.w);
    return { key:key, tile:hash(T.groundPixels(key)), whole:hash(px), size:[req.w, req.h] };
  });
  return out;
}

test.describe('map tile painting off the main thread', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('a worker started from a Blob paints the ground layers with the main thread pixels',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      await page.evaluate(viewAt, { zoom:4, center:CENTER });
      const result = await page.evaluate(paintAndCompare,
        { zoom:4, center:CENTER, compare:6, limitMs:30000, firstFrame:true, enable:true });
      const off = await page.evaluate(function () {
        const T = FB.mapTiles;
        T.setEnabled(false);
        return { mode:T.paintMode(), lookup:T.lookupBytes(), canvases:T.canvases().length };
      });
      expect(result.mode).toBe('worker');
      // the lookup tables are built in the worker; until they arrive the simple base fills the view
      expect(result.firstFrame.visible).toBeGreaterThan(0);
      expect(result.firstFrame.missing).toBe(result.firstFrame.visible);
      expect(result.firstFrame.simple).toBe(result.firstFrame.missing);
      expect(result.settled, 'every wanted tile painted').toBe(true);
      expect(result.frame.missing).toBe(0);
      expect(result.stats.prepareWhere).toBe('worker');
      expect(result.stats.workerFailures).toBe(0);
      expect(result.stats.workerPaints).toBeGreaterThan(0);
      // no ground layer was painted on the main thread
      expect(result.stats.bandPaints).toBe(0);
      expect(result.stats.groundPaints).toBe(result.stats.workerPaints);
      // the worker's copy of the lookup data counts against the cap, the main thread's whole tables add to it
      expect(result.cut, 'the cap counts the lookup data').toBe(result.lookup);
      expect(result.lookupWithMainTables).toBeGreaterThan(result.lookup);
      expect(result.rows.length).toBe(6);
      result.rows.forEach(function (row) {
        expect(row.tile, row.key + ' worker pixels equal a whole main-thread tile').toBe(row.whole);
      });
      expect(off).toEqual({ mode:null, lookup:0, canvases:0 });
    });

  test('a browser that refuses the worker paints the ground in main-thread bands with whole-tile pixels',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      await page.evaluate(viewAt, { zoom:4, center:CENTER });
      const refused = await page.evaluate(function () {
        const T = FB.mapTiles, Original = window.Worker;
        window.Worker = function () { throw new Error('Workers are disabled here'); };
        try { T.setEnabled(true); }
        finally { window.Worker = Original; }
        return { mode:T.paintMode(), failures:T.stats.workerFailures, prepareWhere:T.stats.prepareWhere,
          painter:T.painterActive() };
      });
      const levels = [];
      for (const key of Object.keys(ZOOMS)) {
        levels.push(Object.assign({ key:key }, await page.evaluate(paintAndCompare,
          { zoom:ZOOMS[key], center:CENTER, compare:3, limitMs:30000, firstFrame:false })));
      }
      // the worker is tried again on request
      await page.evaluate(function () { FB.mapTiles.configure({ worker:null }); });
      const again = await page.evaluate(paintAndCompare,
        { zoom:4, center:CENTER, compare:2, limitMs:30000, firstFrame:false });
      await page.evaluate(function () { FB.mapTiles.setEnabled(false); });
      expect(refused).toEqual({ mode:'sliced', failures:1, prepareWhere:'main', painter:true });
      const levelsSeen = {};
      levels.forEach(function (level) {
        expect(level.mode, level.key + ' paint mode').toBe('sliced');
        expect(level.settled, level.key + ' every wanted tile painted').toBe(true);
        expect(level.frame.missing, level.key + ' no missing tile').toBe(0);
        expect(level.stats.workerPaints).toBe(0);
        expect(level.stats.bandPaints, level.key + ' ground painted in bands').toBeGreaterThan(0);
        expect(level.rows.length).toBeGreaterThan(0);
        level.rows.forEach(function (row) {
          levelsSeen[row.key.split(/[gf]/)[0]] = true;
          expect(row.tile, level.key + ' ' + row.key + ' bands equal the whole tile').toBe(row.whole);
        });
      });
      // the far, middle and close zooms cover the levels with both sample steps (1 and 2 pixels)
      expect(Object.keys(levelsSeen).length).toBe(3);
      expect(levelsSeen['8'], 'level 8 (2-pixel sample step) compared').toBe(true);
      expect(again.mode).toBe('worker');
      expect(again.settled).toBe(true);
      expect(again.stats.workerPaints).toBeGreaterThan(0);
      again.rows.forEach(function (row) {
        expect(row.tile, 'retried worker ' + row.key).toBe(row.whole);
      });
    });
});

/* Runs in the page: paint the view at one zoom in main-thread bands, with
   the tables already built, recording every painting task's length and the
   long tasks seen meanwhile. */
async function slicedTasks(input) {
  const T = FB.mapTiles, M = FB.map;
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  const longTasks = [];
  let observer = null;
  if (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes &&
      PerformanceObserver.supportedEntryTypes.indexOf('longtask') >= 0) {
    observer = new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (entry) { longTasks.push(Math.round(entry.duration * 100) / 100); });
    });
    observer.observe({ type:'longtask' });
  }
  const before = { slices:T.stats.slices, bands:T.stats.bandPaints, realms:T.stats.realmPaints };
  T.stats.sliceMaxMs = 0;
  if (input.zoom === null) M.fitView(); else M.centerOn(input.center, input.zoom, true);
  // the tiles in view are painted afresh, even if an earlier task left them
  M.render();
  T.visibleKeys().forEach(function (key) { T.drop(key); });
  M.request();
  const t0 = performance.now();
  await new Promise(function (resolve) { requestAnimationFrame(resolve); });
  while (!T.idle() && performance.now() - t0 < input.limitMs) await sleep(20);
  const settled = T.idle(), wallMs = performance.now() - t0;
  await sleep(150);
  if (observer) { observer.takeRecords().forEach(function (entry) { longTasks.push(Math.round(entry.duration * 100) / 100); }); observer.disconnect(); }
  M.render();
  return { mode:T.paintMode(), settled:settled, level:T.levelFor(M.zoom), wallMs:Math.round(wallMs),
    sliceMaxMs:Math.round(T.stats.sliceMaxMs * 100) / 100, slices:T.stats.slices - before.slices,
    bands:T.stats.bandPaints - before.bands, realms:T.stats.realmPaints - before.realms,
    missing:T.stats.frame.missing, longTasks:longTasks, observed:!!observer };
}

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe('main-thread tile bands, ' + profileKey + ' ' + profile.width + ' by ' + profile.height +
    ' at ratio ' + profile.ratio, function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    test('keep every painting task under 50 ms at three zooms, CPU throttled ' + CPU_THROTTLE + 'x',
      async function ({ page, browserName }, testInfo) {
        test.skip(browserName !== 'chromium', 'CPU throttling is a Chromium feature.');
        await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
        // the sliced path with its tables built (one task, before the measurement)
        await page.evaluate(function (center) {
          const T = FB.mapTiles;
          FB.game.setPaused(true);
          FB.map.centerOn(center, 14, true);
          T.setEnabled(true);
          T.configure({ worker:false });
        }, CENTER);
        const rows = [];
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
        try {
          for (const key of ['far', 'middle', 'close']) {
            rows.push(Object.assign({ key:key }, await page.evaluate(slicedTasks,
              { zoom:ZOOMS[key], center:CENTER, limitMs:12000 })));
          }
        } finally {
          await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
          await cdp.detach();
        }
        await page.evaluate(function () { FB.mapTiles.setEnabled(false); });
        const report = { project:testInfo.project.name, profile:profileKey, cpuThrottle:CPU_THROTTLE, rows:rows };
        await testInfo.attach('map-tile-slices-' + profileKey + '.json', { contentType:'application/json',
          body:Buffer.from(JSON.stringify(report, null, 2)) });
        const digest = { profile:profileKey, rows:rows.map(function (r) {
          return { zoom:r.key, level:r.level, sliceMaxMs:r.sliceMaxMs, slices:r.slices, bands:r.bands,
            wallMs:r.wallMs, longTasks:r.longTasks };
        }) };
        testInfo.annotations.push({ type:'map-tile-slices', description:JSON.stringify(digest) });
        console.log('map-tile-slices ' + JSON.stringify(digest));
        rows.forEach(function (row) {
          expect(row.mode, row.key + ' paint mode').toBe('sliced');
          expect(row.settled, row.key + ' every wanted tile painted').toBe(true);
          expect(row.missing, row.key + ' no missing tile').toBe(0);
          expect(row.bands, row.key + ' ground layers painted in bands').toBeGreaterThan(0);
          expect(row.sliceMaxMs, row.key + ' longest painting task').toBeLessThan(50);
        });
      });
  });
});

/* Conquest: an ownership change paints the realm layer again only for the
   tiles that touch a changed county, laid over the ground they already have,
   and shows the new colors at once from the simple base. The plain ground
   (painter off) keeps every layer synchronous, so the cases compare the
   partial repaint with a whole fresh paint of every tile. Fast-forward
   defers the rebuild and the painting tasks until it ends. */

/* Runs in the page: install the helpers the conquest cases share. */
function installConquestHelpers() {
  const T = FB.mapTiles, M = FB.map, w = FB.world, s = FB.state;
  window.conquest = {
    // a hash of the view image of every finished tile, by tile key
    hashes:function () {
      const out = {};
      T.canvases().forEach(function (row) {
        const m = /^mapTiles\.(.+)\.view$/.exec(row.name);
        if (!m) return;
        const c = row.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let h = 2166136261;
        for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
        out[m[1]] = h >>> 0;
      });
      return out;
    },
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
    // the tiles whose cells, with one cell beyond them, hold a county of the list
    touching:function (keys, ids) {
      const set = {};
      ids.forEach(function (id) { set[w.byId[id].idx + 1] = true; });
      return keys.filter(function (key) {
        const r = T.tileRect(key);
        for (let y = Math.max(0, r.y0 - 1); y <= Math.min(w.H - 1, r.y0 + r.ch); y++) {
          for (let x = Math.max(0, r.x0 - 1); x <= Math.min(w.W - 1, r.x0 + r.cw); x++) {
            if (set[w.grid[y * w.W + x]]) return true;
          }
        }
        return false;
      });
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
    // paint every tile again from scratch and give the hashes of the whole paints
    repaintAll:function (keys) {
      keys.forEach(function (key) {
        const m = /^(\d+)([gf]):(\d+):(\d+)$/.exec(key);
        T.paintTile(+m[1], m[2] === 'f', +m[3], +m[4]);
      });
      return window.conquest.hashes();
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

function sameKeys(a, b) { return JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort()); }

test.describe('map tiles after a conquest', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  async function startConquest(page, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(viewAt, { zoom:4, center:CENTER });
    await page.evaluate(installConquestHelpers);
    return page.evaluate(function (center) {
      const T = FB.mapTiles, M = FB.map;
      T.configure({ painter:false });
      T.setEnabled(true);
      const pick = window.conquest.pick(center, 3);
      M.centerOn(pick.moved[0], 4, true);
      T.flush();
      return { pick:pick, tiles:Object.keys(window.conquest.hashes()).length };
    }, CENTER);
  }

  test('an ownership change paints again only the tiles that touch changed counties', async function ({ page }, testInfo) {
    const start = await startConquest(page, testInfo);
    expect(start.tiles).toBeGreaterThan(8);
    expect(start.pick.moved.length).toBe(3);
    expect(start.pick.other).toBeTruthy();
    const result = await page.evaluate(function (pick) {
      const T = FB.mapTiles, M = FB.map, C = window.conquest;
      const keys = Object.keys(C.hashes());
      const hashesBefore = C.hashes();
      // a rebuild that changes nothing paints nothing
      const realmsBefore = T.stats.realmPaints;
      M.buildBase();
      const idleChange = Object.assign({}, T.stats.change);
      const idleStale = keys.filter(function (k) { return !T.has(k); });
      T.flush();
      const idlePaints = T.stats.realmPaints - realmsBefore;

      const oldColor = C.colorOf(pick.moved[0]);
      C.give(pick.moved, pick.other);
      const realms = T.stats.realmPaints;
      M.buildBase();
      const change = Object.assign({}, T.stats.change);
      const stale = keys.filter(function (k) { return !T.has(k); });
      const expected = C.touching(keys, pick.moved);
      // the tiles that do not touch keep their image, untouched
      const afterChange = C.hashes();
      const untouchedSame = keys.every(function (k) { return stale.indexOf(k) >= 0 || afterChange[k] === hashesBefore[k]; });
      // the new colors at once, from the simple base
      if (FB.mapLabels) FB.mapLabels.flush();
      M.render();
      const frame = Object.assign({}, T.stats.frame);
      const visibleStale = T.visibleKeys().filter(function (k) { return stale.indexOf(k) >= 0; });
      const newColor = C.colorOf(pick.moved[0]);
      const points = C.points(pick.moved[0]);
      const pixels = points.map(function (p) {
        return Array.prototype.slice.call(M.ctx.getImageData(p[0], p[1], 1, 1).data, 0, 3);
      });
      // then the painting tasks, nearest first, lay the realm layer again
      const painted = T.flush();
      const flushRealm = T.stats.realmPaints - realms;
      const afterPaint = C.hashes();
      const whole = C.repaintAll(keys);
      return { keys:keys, stale:stale, expected:expected, idleChange:idleChange, idleStale:idleStale, idlePaints:idlePaints,
        change:change, untouchedSame:untouchedSame, frame:frame, visibleStale:visibleStale,
        oldColor:oldColor, newColor:newColor, pixels:pixels, painted:painted,
        flushRealm:flushRealm,
        sameAsWhole:keys.every(function (k) { return afterPaint[k] === whole[k]; }),
        changedTiles:keys.filter(function (k) { return afterPaint[k] !== hashesBefore[k]; }) };
    }, start.pick);
    // no change, no painting
    expect(result.idleChange.counties).toBe(0);
    expect(result.idleChange.kept).toBe(result.keys.length);
    expect(result.idleStale).toEqual([]);
    expect(result.idlePaints).toBe(0);
    // only the touching tiles are stale, and they are a part of the tiles
    expect(result.change.counties).toBe(3);
    expect(result.stale.length).toBeGreaterThan(0);
    expect(result.stale.length).toBeLessThan(result.keys.length);
    expect(sameKeys(result.stale, result.expected)).toBe(true);
    expect(result.change.stale).toBe(result.stale.length);
    expect(result.change.kept).toBe(result.keys.length - result.stale.length);
    expect(result.untouchedSame).toBe(true);
    // the new colors are on screen at once, from the simple base, on the touched tiles only
    expect(result.visibleStale.length).toBeGreaterThan(0);
    expect(result.frame.missing).toBe(result.visibleStale.length);
    expect(result.frame.simple).toBe(result.frame.missing);
    expect(sameColor(result.oldColor, result.newColor, 0), 'the county changed color').toBe(false);
    expect(result.pixels.length).toBeGreaterThan(0);
    let right = 0;
    result.pixels.forEach(function (color) { if (sameColor(color, result.newColor, 4)) right++; });
    expect(right / result.pixels.length, 'share of county pixels in the new color').toBeGreaterThanOrEqual(0.6);
    // the painting tasks paint exactly the stale tiles and no ground
    expect(result.flushRealm).toBe(result.stale.length);
    expect(result.painted).toBe(result.stale.length);
    // the partial repaint gives the pixels of a whole fresh paint, and some tile changed
    expect(result.sameAsWhole).toBe(true);
    expect(result.changedTiles.length).toBeGreaterThan(0);
    result.changedTiles.forEach(function (key) { expect(result.stale, key + ' was repainted').toContain(key); });
  });

  test('a conquest leaves the ground alone and the frames match the old renderer', async function ({ page }, testInfo) {
    const start = await startConquest(page, testInfo);
    const staged = await page.evaluate(function (pick) {
      const T = FB.mapTiles, M = FB.map, C = window.conquest;
      const grounds = T.stats.groundPaints;
      C.give(pick.moved, pick.other);
      M.buildBase();
      T.flush();
      return { groundPaints:T.stats.groundPaints - grounds };
    }, start.pick);
    expect(staged.groundPaints, 'an ownership change paints no ground').toBe(0);
    await page.evaluate(function () { if (FB.mapLabels) FB.mapLabels.flush(); });
    const on = await page.evaluate(stillFrame);
    await page.evaluate(function () { FB.mapTiles.setEnabled(false); });
    const off = await page.evaluate(stillFrame);
    let close = 0;
    on.samples.forEach(function (color, i) {
      expect(sameColor(color, on.voidColor, 0), 'sample ' + i + ' is not a hole').toBe(false);
      if (sameColor(color, off.samples[i], 16)) close++;
    });
    expect(close / on.samples.length, 'share of samples matching the old renderer after the conquest')
      .toBeGreaterThanOrEqual(0.85);
    await page.evaluate(function () { FB.mapTiles.configure({ painter:null }); });
  });

  test('changes that arrive before the painting is done are joined', async function ({ page }, testInfo) {
    const start = await startConquest(page, testInfo);
    const result = await page.evaluate(function (pick) {
      const T = FB.mapTiles, M = FB.map, C = window.conquest;
      const keys = Object.keys(C.hashes());
      const first = [pick.moved[0]], second = pick.moved.slice(1);
      C.give(first, pick.other);
      M.buildBase();
      const afterFirst = keys.filter(function (k) { return !T.has(k); });
      C.give(second, pick.other);
      M.buildBase();
      const afterSecond = keys.filter(function (k) { return !T.has(k); });
      // the first county goes back before any tile was painted
      C.give(first, pick.from);
      M.buildBase();
      const afterBack = keys.filter(function (k) { return !T.has(k); });
      const painted = T.flush();
      const settled = keys.every(function (k) { return T.has(k); });
      const afterPaint = C.hashes();
      const whole = C.repaintAll(keys);
      return { keys:keys, afterFirst:afterFirst, afterSecond:afterSecond, afterBack:afterBack, painted:painted,
        settled:settled, first:C.touching(keys, first), union:C.touching(keys, pick.moved),
        sameAsWhole:keys.every(function (k) { return afterPaint[k] === whole[k]; }) };
    }, start.pick);
    expect(sameKeys(result.afterFirst, result.first)).toBe(true);
    // a tile that waits for an earlier change keeps waiting; the new counties add theirs
    expect(sameKeys(result.afterSecond, result.union)).toBe(true);
    expect(sameKeys(result.afterBack, result.union)).toBe(true);
    expect(result.painted).toBe(result.union.length);
    expect(result.settled).toBe(true);
    expect(result.sameAsWhole).toBe(true);
  });

  test('fast-forward defers the map rebuild and the painting until it ends', async function ({ page }, testInfo) {
    const start = await startConquest(page, testInfo);
    const result = await page.evaluate(async function (pick) {
      const T = FB.mapTiles, M = FB.map, C = window.conquest;
      const keys = Object.keys(C.hashes());
      function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
      const out = {};
      try {
        // the map refresh is deferred by the game's own rule, and joins every change of the run
        FB.game.fastForwarding = true;
        const changeBefore = T.stats.change;
        C.give(pick.moved.slice(0, 2), pick.other);
        FB.ui.mapDirty();
        C.give(pick.moved.slice(2), pick.other);
        FB.ui.mapDirty();
        await C.frames(3);
        await sleep(100);
        out.refreshed = T.stats.change !== changeBefore;
        out.readyDuring = keys.every(function (k) { return T.has(k); });
        FB.game.fastForwarding = false;
        // read the tiles at the moment of the rebuild, before any painting task runs
        const rebuild = M.buildBase;
        M.buildBase = function () {
          rebuild.apply(this, arguments);
          out.afterEnd = Object.assign({}, T.stats.change);
          out.staleAtEnd = keys.filter(function (k) { return !T.has(k); }).length;
        };
        try {
          FB.ui.mapDirty();
          await C.frames(2);
        } finally { M.buildBase = rebuild; }
        out.expectedAtEnd = C.touching(keys, pick.moved).length;
        out.idle = await C.idle(20000);
        out.settled = keys.every(function (k) { return T.has(k); });

        // the painting tasks wait too: a change made during the run is painted after it
        FB.game.fastForwarding = true;
        const paints = T.stats.realmPaints, slices = T.stats.slices;
        C.give(pick.moved, pick.from);
        T.ownershipChanged();
        M.render();
        out.missingDuring = T.stats.frame.missing;
        await sleep(250);
        out.paintsDuring = T.stats.realmPaints - paints;
        out.slicesDuring = T.stats.slices - slices;
        out.staleDuring = keys.filter(function (k) { return !T.has(k); }).length;
        FB.game.fastForwarding = false;
        M.request();
        await C.frames(2);
        out.idleAfter = await C.idle(20000);
        out.paintsAfter = T.stats.realmPaints - paints;
        out.settledAfter = keys.every(function (k) { return T.has(k); });
        out.expectedAfter = C.touching(keys, pick.moved).length;
      } finally { FB.game.fastForwarding = false; }
      return out;
    }, start.pick);
    expect(result.refreshed, 'no rebuild during the fast-forward').toBe(false);
    expect(result.readyDuring).toBe(true);
    // one comparison after it ends, with all three counties
    expect(result.afterEnd.counties).toBe(3);
    expect(result.staleAtEnd).toBeGreaterThan(0);
    expect(result.staleAtEnd).toBe(result.expectedAtEnd);
    expect(result.idle).toBe(true);
    expect(result.settled).toBe(true);
    expect(result.missingDuring).toBeGreaterThan(0);
    expect(result.paintsDuring, 'no tile painted during the fast-forward').toBe(0);
    expect(result.slicesDuring).toBe(0);
    expect(result.staleDuring).toBe(result.expectedAfter);
    expect(result.idleAfter).toBe(true);
    expect(result.settledAfter).toBe(true);
    expect(result.paintsAfter).toBe(result.expectedAfter);
    await page.evaluate(function () { FB.mapTiles.configure({ painter:null }); FB.mapTiles.setEnabled(false); });
  });
});

/* Runs in the page: installs window.boundsFaults, which gives the county
   boxes the tile path holds that differ from a fresh read of the grid, and
   how many it holds. */
function installBoundsFaults() {
  window.boundsFaults = function () {
    const T = FB.mapTiles, w = FB.world, n = w.provs.length;
    const want = [];
    for (let i = 0; i < n; i++) want.push([w.W, -1, w.H, -1]);
    for (let y = 0; y < w.H; y++) {
      for (let x = 0; x < w.W; x++) {
        const v = w.grid[y * w.W + x];
        if (!v) continue;
        const b = want[v - 1];
        if (x < b[0]) b[0] = x;
        if (x > b[1]) b[1] = x;
        if (y < b[2]) b[2] = y;
        if (y > b[3]) b[3] = y;
      }
    }
    let held = 0, faults = 0;
    for (let i = 0; i < n; i++) {
      const box = T.countyBox(i);
      if (!box) continue;
      held++;
      if (box.join() !== want[i].join()) faults++;
    }
    return { held:held, counties:n, faults:faults };
  };
  return true;
}

test.describe('map tile county bounds', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('county bounds are read before the first conquest, in the worker or in idle slices, and a conquest reads no grid',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      await page.evaluate(viewAt, { zoom:4, center:CENTER });
      await page.evaluate(installConquestHelpers);
      await page.evaluate(installBoundsFaults);
      const result = await page.evaluate(async function (center) {
        const T = FB.mapTiles, M = FB.map, w = FB.world, C = window.conquest, boundsFaults = window.boundsFaults;
        const pick = C.pick(center, 3);
        // a conquest and its put-back, and whether either read the grid itself
        function conquer() {
          const reads = T.stats.boundsChangeReads;
          C.give(pick.moved, pick.other);
          M.buildBase();
          const change = Object.assign({}, T.stats.change);
          C.give(pick.moved, pick.from);
          M.buildBase();
          return { change:change, changeReads:T.stats.boundsChangeReads - reads };
        }
        // one way of reading the bounds, from a world whose outlines have not read them
        async function run(worker) {
          T.setEnabled(false);
          T.configure({ worker:worker });
          delete w._provinceBoundsReady;
          T.stats.sliceMaxMs = 0;
          T.setEnabled(true);
          M.centerOn(pick.moved[0], 4, true);
          const out = { idle:await C.idle(30000), mode:T.paintMode(), where:T.stats.boundsWhere,
            outlines:!!w._provinceBoundsReady, sliceMaxMs:T.stats.sliceMaxMs };
          out.boxes = boundsFaults();
          out.conquest = conquer();
          return out;
        }
        const out = { moved:pick.moved.length, other:!!pick.other };
        try {
          out.worker = await run(null);
          out.sliced = await run(false);
          // a change before the worker has answered reads the rest itself; the late reply is dropped
          T.setEnabled(false);
          T.configure({ worker:null });
          delete w._provinceBoundsReady;
          T.setEnabled(true);
          const reads = T.stats.boundsChangeReads;
          C.give(pick.moved, pick.other);
          M.buildBase();
          out.early = { ready:T.boundsReady(), counties:T.stats.change && T.stats.change.counties,
            changeReads:T.stats.boundsChangeReads - reads, where:T.stats.boundsWhere,
            outlines:!!w._provinceBoundsReady };
          C.give(pick.moved, pick.from);
          M.buildBase();
          out.early.idle = await C.idle(30000);
          out.early.whereAfter = T.stats.boundsWhere;
          out.early.boxes = boundsFaults();
        } finally {
          T.configure({ worker:null });
          T.setEnabled(false);
        }
        return out;
      }, CENTER);
      expect(result.moved).toBe(3);
      expect(result.other).toBe(true);
      [['worker', result.worker, 'worker'], ['sliced', result.sliced, 'slices']].forEach(function (row) {
        const name = row[0], run = row[1];
        expect(run.mode, name + ' paint mode').toBe(name);
        expect(run.idle, name + ' settled with the bounds read').toBe(true);
        // read by the tile path's own way, unless the map's outlines had read the same boxes meanwhile
        if (run.outlines) expect([row[2], 'outlines'], name).toContain(run.where);
        else expect(run.where, name + ' read by').toBe(row[2]);
        expect(run.boxes.held, name + ' every county has a box').toBe(run.boxes.counties);
        expect(run.boxes.faults, name + ' boxes match the grid').toBe(0);
        expect(run.sliceMaxMs, name + ' longest painting task').toBeLessThan(50);
        expect(run.conquest.change.counties, name + ' conquest compared').toBe(3);
        expect(run.conquest.change.stale, name + ' conquest touched tiles').toBeGreaterThan(0);
        expect(run.conquest.change.kept, name + ' conquest kept tiles').toBeGreaterThan(0);
        expect(run.conquest.changeReads, name + ' a conquest reads no grid').toBe(0);
      });
      // the early change has its bounds at once and still compares only the moved counties
      expect(result.early.ready).toBe(true);
      expect(result.early.counties).toBe(3);
      if (!result.early.outlines) {
        expect(result.early.changeReads).toBe(1);
        expect(result.early.where).toBe('change');
        expect(result.early.whereAfter, 'the worker reply after the change is dropped').toBe('change');
      }
      expect(result.early.idle).toBe(true);
      expect(result.early.boxes.faults).toBe(0);
      expect(result.early.boxes.held).toBe(result.early.boxes.counties);
    });
});
