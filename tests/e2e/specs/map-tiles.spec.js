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

/* Runs in the page: probes for the phone far pan surface of js/mapview.js,
   kept on window.glideProbe. Needs window.conquest. */
function installGlideProbe() {
  const M = FB.map, T = FB.mapTiles, C = window.conquest, mapCanvas = M.canvas;
  const G = { mapDraws:0, otherDraws:0 };
  const draw = T.draw;
  // which canvas each tile draw lands on: the map canvas or the pan surface
  T.draw = function (ctx) {
    if (ctx.canvas === mapCanvas) G.mapDraws++; else G.otherDraws++;
    return draw.apply(this, arguments);
  };
  G.restore = function () { T.draw = draw; };
  G.stats = function () { return Object.assign({ mapDraws:G.mapDraws, otherDraws:G.otherDraws }, M.glideStats); };
  G.step = function () { return Math.round(Math.min(M.canvas.width, M.canvas.height) * 0.05); };
  // one pan step drawn in an animation frame
  G.pan = async function (dx, dy) { M.panBy(dx, dy); await C.frames(1); };
  function rgb(text) { return (/(\d+)\D+(\d+)\D+(\d+)/.exec(text) || []).slice(1, 4).map(Number); }
  /* The state of one frame: whether the surface is shown, how far (in
     device pixels) the surface's world point under three screen points is
     from the map's, whether the void layer covers the whole map area, and
     whether taps and the controls still reach what is under the layer. */
  G.check = function () {
    const V = M.glideView(), c = M.glideCanvas(), dpr = M.dpr, z = M.zoom;
    const out = { active:M.glideActive(), bytes:M.glideBytes(), used:T.usedBytes(), cap:T.capBytes(),
      mapBytes:M.canvas.width * M.canvas.height * 4 };
    const mapRect = M.canvas.getBoundingClientRect();
    if (!V || !c) return out;
    out.layerShown = V.clip.style.display === 'block';
    // no pointer lands on the layer: taps go to whatever is under it
    let caught = 0;
    for (let j = 1; j < 8; j++) {
      for (let i = 1; i < 4; i++) {
        const hit = document.elementFromPoint(mapRect.left + mapRect.width * i / 4, mapRect.top + mapRect.height * j / 8);
        if (hit && V.clip.contains(hit)) caught++;
      }
    }
    out.passesPointers = caught === 0;
    // right after the map canvas, so the positioned controls that follow paint over it
    const hud = document.getElementById('maphud');
    out.belowControls = V.clip.previousElementSibling === M.canvas &&
      (!hud || !!(V.clip.compareDocumentPosition(hud) & Node.DOCUMENT_POSITION_FOLLOWING));
    const gr = c.getBoundingClientRect();
    let err = 0;
    [[0.25, 0.3], [0.5, 0.5], [0.75, 0.7]].forEach(function (f) {
      const cx = mapRect.left + mapRect.width * f[0], cy = mapRect.top + mapRect.height * f[1];
      const mapX = M.viewX + (cx - mapRect.left) * dpr / z, mapY = M.viewY + (cy - mapRect.top) * dpr / z;
      const surfX = V.x + (V.rx0 + (cx - gr.left) * dpr) / V.z, surfY = V.y + (V.ry0 + (cy - gr.top) * dpr) / V.z;
      err = Math.max(err, Math.abs(mapX - surfX) * z, Math.abs(mapY - surfY) * z);
    });
    out.alignErr = err;
    const clip = V.clip.getBoundingClientRect(), box = V.box.getBoundingClientRect();
    out.clipOnMap = Math.abs(clip.left - mapRect.left) < 0.5 && Math.abs(clip.top - mapRect.top) < 0.5 &&
      Math.abs(clip.width - mapRect.width) < 0.5 && Math.abs(clip.height - mapRect.height) < 0.5;
    out.covered = box.left <= clip.left + 0.5 && box.top <= clip.top + 0.5 &&
      box.right >= clip.right - 0.5 && box.bottom >= clip.bottom - 0.5;
    out.voidColor = rgb(getComputedStyle(V.box).backgroundColor).join() ===
      FB.hexToRgb(FB.mapLook.current().seaVoid).slice(0, 3).join();
    out.ariaHidden = V.clip.getAttribute('aria-hidden') === 'true';
    return out;
  };
  /* Pixels of the shown surface, and of the map canvas, at world points. */
  G.surfacePixels = function (points) {
    const V = M.glideView(), c = M.glideCanvas();
    if (!V || !c) return [];
    const ctx = c.getContext('2d');
    return points.map(function (p) {
      const gx = Math.floor((p[0] - V.x) * V.z - V.rx0), gy = Math.floor((p[1] - V.y) * V.z - V.ry0);
      return Array.prototype.slice.call(ctx.getImageData(gx, gy, 1, 1).data, 0, 3);
    });
  };
  G.mapPixels = function (points) {
    return points.map(function (p) {
      const sx = Math.floor((p[0] - M.viewX) * M.zoom), sy = Math.floor((p[1] - M.viewY) * M.zoom);
      return Array.prototype.slice.call(M.ctx.getImageData(sx, sy, 1, 1).data, 0, 3);
    });
  };
  window.glideProbe = G;
  return true;
}

/* The phone far view with tiles on and finished, and the surface's timers
   long enough that only a test step ends it. */
async function startPhoneGlide(page, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(installConquestHelpers);
  const setup = await page.evaluate(async function () {
    const T = FB.mapTiles, M = FB.map;
    FB.game.setPaused(true);
    T.setEnabled(true);
    M.fitView();
    M.glideTimes.settle = 60000; M.glideTimes.refresh = 60000;
    const idle = await window.conquest.idle(30000);
    M.render();
    return { idle:idle, zoom:M.zoom, phone:T.isPhone() };
  });
  expect(setup.phone).toBe(true);
  expect(setup.idle).toBe(true);
  expect(setup.zoom).toBeLessThanOrEqual(1);
  await page.evaluate(installGlideProbe);
}

test.describe('phone far pan surface', function () {
  test.use({ viewport:{ width:390, height:844 }, deviceScaleFactor:3, hasTouch:true });

  test('a phone far pan moves one drawn surface, aligned over the map, and draws it again past its padding',
    async function ({ page }, testInfo) {
      await startPhoneGlide(page, testInfo);

      /* a circular pan, then runs to the map's left edge and across to its
         right edge, frame by frame, with the layer's padding narrowed to a
         tenth of the view so the run across passes it (at far zoom the view
         only moves across, by less than the usual half-view padding) */
      const pan = await page.evaluate(async function () {
        const G = window.glideProbe, M = FB.map, T = FB.mapTiles, step = G.step(), frames = [];
        function since(a) {
          const b = G.stats(), out = {};
          Object.keys(b).forEach(function (k) { out[k] = b[k] - a[k]; });
          return out;
        }
        let s = G.stats();
        for (let i = 0; i < 16; i++) {
          await G.pan(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
          frames.push(G.check());
        }
        const circle = since(s);
        M.glidePad = 0.1;
        M.render();
        const idle = T.idle(), zoom = M.zoom;
        s = G.stats();
        for (let i = 0; i < 6; i++) {
          await G.pan(-step * 3, 0);
          frames.push(G.check());
        }
        const left = since(s);
        s = G.stats();
        const across = [];
        let startX = null;
        // what the surface shows stays the same, so only the padding can draw it again
        const paintsBefore = T.stats.groundPaints + T.stats.realmPaints + T.stats.evictions;
        for (let i = 0; i < 30; i++) {
          const x = FB.map.viewX;
          await G.pan(step, 0);
          frames.push(G.check());
          across.push(FB.map.viewX !== x);
          if (startX === null) startX = FB.map.viewX;
        }
        // how far the view went after the frame that drew the surface, in device pixels
        const travel = (FB.map.viewX - startX) * FB.map.zoom;
        const padX = Math.round(M.canvas.width * M.glidePad);
        M.glidePad = 0.5;
        return { frames:frames, circle:circle, left:left, across:since(s), moved:across.filter(Boolean).length,
          travel:travel, padX:padX, idle:idle, zoom:zoom,
          paints:T.stats.groundPaints + T.stats.realmPaints + T.stats.evictions - paintsBefore };
      });
      expect(pan.circle.starts, 'the circular pan starts one surface').toBe(1);
      expect(pan.circle.draws, 'and draws it once').toBe(1);
      expect(pan.circle.moves, 'every later frame only moves it').toBe(15);
      expect(pan.circle.mapDraws, 'no frame draws the map canvas').toBe(0);
      // the run stops at the left edge: the first still frame ends the surface and draws the map canvas
      expect(pan.left.ends, 'the surface ends where the view stops').toBe(1);
      expect(pan.left.mapDraws).toBeGreaterThan(0);
      // across the map the view passes the surface's padding, so it is drawn again on the way
      expect(pan.idle).toBe(true);
      expect(pan.zoom).toBeLessThanOrEqual(1);
      expect(pan.travel, 'the run across passes the padding').toBeGreaterThan(pan.padX);
      expect(pan.paints, 'no tile painted during the run across').toBe(0);
      expect(pan.across.starts).toBe(1);
      expect(pan.across.draws, 'drawn again past the padding').toBeGreaterThanOrEqual(2);
      expect(pan.moved).toBeLessThan(30);
      expect(pan.across.mapDraws, 'only frames after the view stopped draw the map canvas').toBe(30 - pan.moved);
      pan.frames.forEach(function (f, i) {
        const label = 'pan frame ' + i;
        if (!f.active) return;
        expect(f.layerShown, label + ' layer shown').toBe(true);
        expect(f.passesPointers, label + ' pointers pass through the layer').toBe(true);
        expect(f.belowControls, label + ' layer below the map controls').toBe(true);
        expect(f.ariaHidden, label + ' layer hidden from assistive technology').toBe(true);
        expect(f.alignErr, label + ' surface aligned with the view').toBeLessThan(0.75);
        expect(f.clipOnMap, label + ' layer over the map canvas').toBe(true);
        expect(f.covered, label + ' void layer covers the map area').toBe(true);
        expect(f.voidColor, label + ' void layer color').toBe(true);
        expect(f.bytes, label + ' surface counted').toBeGreaterThan(0);
        expect(f.used, label + ' surface and map canvas within the used bytes').toBeGreaterThanOrEqual(f.bytes + f.mapBytes);
        expect(f.used, label + ' within the phone cap').toBeLessThanOrEqual(f.cap);
      });

    });

  /* An ownership change while the surface is shown, sampled at the same
     world points inside the conquered counties on the surface and in exact
     renders of the map canvas: before the change, at once after it, and once
     the touched tiles are painted again. The exact renders are taken three
     ways: as a moving frame draws (the surface's own drawing mode), in full
     as a still frame draws, and without the realm names, so the political
     color is read where no name covers it. Every stage is collected before
     any assertion, and the assertions are soft, so one failure shows every
     other result too. */
  test('an ownership change shows on the phone pan surface at once and once painted, as the exact map shows it',
    async function ({ page }, testInfo) {
      await startPhoneGlide(page, testInfo);
      const r = await page.evaluate(async function (center) {
        const G = window.glideProbe, C = window.conquest, M = FB.map, T = FB.mapTiles, w = FB.world;
        const P = FB.mapPaint, s = FB.state, out = {};
        async function start() { await G.pan(G.step(), 0); await G.pan(-G.step(), 0); return M.glideActive(); }
        /* The map canvas drawn exactly at the points: as a moving frame draws
           (tiles copied without smoothing, as on the surface), as a still
           frame draws, and plain: the counties alone, without the names, the
           home flag, the selection and the markers drawn over them. */
        function exact(points) {
          const on = M.glideOn, inFrame = M.inFrame, home = M.playerProv, selected = M.selected, L = FB.mapLabels;
          const over = { labels:L && L.draw, armies:FB.renderArmies, travel:FB.renderTravel, war:FB.renderGreatHolyWar };
          function restore() {
            if (L) L.draw = over.labels;
            FB.renderArmies = over.armies; FB.renderTravel = over.travel; FB.renderGreatHolyWar = over.war;
            M.playerProv = home; M.selected = selected;
          }
          M.glideOn = false;
          try {
            M.inFrame = true; M.render();
            const rough = G.mapPixels(points), roughFrame = Object.assign({}, T.stats.frame);
            M.inFrame = false; M.render();
            const full = G.mapPixels(points), frame = Object.assign({}, T.stats.frame);
            const none = function () {};
            if (L) L.draw = none;
            FB.renderArmies = over.armies && none; FB.renderTravel = over.travel && none;
            FB.renderGreatHolyWar = over.war && none;
            M.playerProv = null; M.selected = null;
            M.render();
            const plain = G.mapPixels(points);
            restore();
            M.render();
            return { rough:rough, full:full, plain:plain, roughFrame:roughFrame, frame:frame };
          } finally {
            restore();
            M.inFrame = inFrame; M.glideOn = on;
          }
        }
        function low(points) {
          const row = T.canvases().filter(function (x) { return x.name === 'mapTiles.simpleBase'; })[0];
          if (!row) return null;
          const ctx = row.canvas.getContext('2d');
          return points.map(function (p) {
            return Array.prototype.slice.call(ctx.getImageData(Math.floor(p[0] / 2), Math.floor(p[1] / 2), 1, 1).data, 0, 3);
          });
        }
        // the flat color the simple base gives each county now (as buildLow mixes it)
        function flat(indices) {
          const L = M.countyLayers(M.ownerHolderKeys()[0], FB.mapLook.current(true));
          return indices.map(function (i) {
            let col = L.realms[i] ? FB.mix(L.realms[i], L.tints[i], 1 - L.weights[i]) : L.tints[i];
            if (L.muted[i]) col = FB.mix(col, M.mutedTone.color, M.mutedTone.strength);
            return col.map(Math.round);
          });
        }
        const pick = C.pick(center, 3);
        // the living sovereign realm holding land whose color is farthest from the conquered realm's
        const fromColor = s.realms[pick.from] && s.realms[pick.from].color;
        const from = FB.hexToRgb(fromColor || '#777777');
        let other = pick.other, far = -1;
        Object.keys(s.realms).sort().forEach(function (id) {
          const x = s.realms[id];
          if (id === pick.from || !x.alive || x.liege || !x.color) return;
          if (!w.provs.some(function (p) { return s.owner[p.id] === id; })) return;
          const c = FB.hexToRgb(x.color), d = Math.abs(c[0] - from[0]) + Math.abs(c[1] - from[1]) + Math.abs(c[2] - from[2]);
          if (d > far) { far = d; other = id; }
        });
        out.pick = { from:pick.from, other:other, moved:pick.moved, fromColor:fromColor,
          otherColor:s.realms[other] && s.realms[other].color, selected:M.selected || null,
          focusGroup:!!M.focusGroupActive, player:s.owner[M.playerProv] || null };
        // points inside the conquered counties, each with the county it belongs to
        out.active0 = await start();
        // up to 14 points spread evenly over each conquered county
        const points = [], idxs = [];
        pick.moved.forEach(function (id) {
          const idx = w.byId[id].idx, list = C.points(id), n = Math.min(14, list.length);
          for (let k = 0; k < n; k++) {
            const p = list[Math.floor(k * list.length / n)];
            points.push([M.viewX + (p[0] + 0.5) / M.zoom, M.viewY + (p[1] + 0.5) / M.zoom]);
            idxs.push(idx);
          }
        });
        out.points = points;
        out.perCounty = pick.moved.map(function (id) { return C.points(id).length; });
        out.drawnIn = out.points.map(function (p, i) { return P.drawnCell(w.grid, w.W, w.H, p[0], p[1]) === idxs[i] + 1; });
        // the points under the player's home flag, which no change of owner alters
        const home = M.playerProv && w.byId[M.playerProv];
        const flag = home ? M.homeFlagBox((home.cx - M.viewX) * M.zoom, (home.cy - M.viewY) * M.zoom, M.dpr) : null;
        out.home = M.playerProv || null;
        out.underFlag = flag ? out.points.filter(function (p) {
          const x = (p[0] - M.viewX) * M.zoom, y = (p[1] - M.viewY) * M.zoom;
          return x >= flag[0] && x <= flag[2] && y >= flag[1] && y <= flag[3];
        }).length : 0;
        out.flatBefore = flat(idxs);
        // before the change
        out.s0 = G.surfacePixels(out.points);
        out.e0 = exact(out.points);
        // the change, with the surface shown
        out.active1 = await start();
        const d0 = M.glideStats.draws;
        C.give(pick.moved, other);
        M.buildBase();
        const paints0 = T.stats.realmPaints + T.stats.groundPaints;
        out.change = Object.assign({}, T.stats.change);
        out.owners = pick.moved.map(function (id) { return M.ownerOf ? M.ownerOf(id) : null; });
        out.flatAfter = flat(idxs);
        await G.pan(G.step(), 0);
        out.redraws1 = M.glideStats.draws - d0;
        out.s1 = G.surfacePixels(out.points);
        out.view1 = M.glideView() ? { x:M.glideView().x, rx0:M.glideView().rx0, z:M.glideView().z } : null;
        out.e1 = exact(out.points);
        out.low1 = low(out.points);
        // the touched tiles painted again while the pan goes on
        out.active2 = await start();
        /* each frame after a tile was painted, with the surface shown
           before and after it, draws the surface again */
        const t0 = performance.now();
        let back = false;
        out.paintFrames = 0; out.paintFramesMissed = 0;
        while (!T.idle() && performance.now() - t0 < 20000) {
          const p = T.stats.realmPaints + T.stats.groundPaints, d = M.glideStats.draws, was = M.glideActive();
          await G.pan(back ? -2 : 2, 0);
          back = !back;
          if (!was || !M.glideActive() || T.stats.realmPaints + T.stats.groundPaints === p) continue;
          out.paintFrames++;
          if (M.glideStats.draws === d) out.paintFramesMissed++;
        }
        await G.pan(G.step(), 0);
        out.paints = T.stats.realmPaints + T.stats.groundPaints - paints0;
        const d2 = M.glideStats.draws;
        await G.pan(-G.step(), 0);
        out.redrawsWhenCurrent = M.glideStats.draws - d2;
        out.idle = T.idle();
        out.s2 = G.surfacePixels(out.points);
        out.e2 = exact(out.points);
        // realm names searched again after a frame: the finished search draws the surface again
        const L = FB.mapLabels;
        /* every step of this stage records the surface's own decisions (start,
           redraw with its cause, end with its cause) and the inputs around it */
        out.namesTrace = [];
        function note(step) {
          out.namesTrace.push({ step:step, log:M.glideLog.splice(0), active:M.glideActive(),
            draws:M.glideStats.draws, starts:M.glideStats.starts, ends:M.glideStats.ends,
            labelRevision:L.revision, placements:L.stats.placements, deferred:L.stats.deferred,
            groundPaints:T.stats.groundPaints, realmPaints:T.stats.realmPaints, evictions:T.stats.evictions,
            used:T.usedBytes(), cap:T.capBytes(), idle:T.idle(), viewX:M.viewX });
        }
        M.glideLog.length = 0;
        out.active3 = await start();
        note('start');
        L.invalidate();
        note('invalidate');
        let d = M.glideStats.draws;
        await G.pan(G.step(), 0);
        out.namesStale = M.glideStats.draws - d;
        note('stale pan');
        /* the search waits for a task after the frame; run it now, between
           two pan frames (waiting for it would let its own still frame end
           the surface) */
        const placed = L.stats.placements;
        out.namesPending = L.flush();
        out.namesPlaced = L.stats.placements - placed;
        note('flush');
        d = M.glideStats.draws;
        await G.pan(-G.step(), 0);
        out.namesRedraw = M.glideStats.draws - d;
        note('placed pan');
        d = M.glideStats.draws;
        await G.pan(G.step(), 0);
        out.namesAfter = M.glideStats.draws - d;
        out.active4 = M.glideActive();
        note('after pan');
        // three more pans, recorded only, to show whether redraws keep coming
        for (let i = 0; i < 3; i++) {
          await G.pan(i % 2 ? G.step() : -G.step(), 0);
          note('later pan ' + i);
        }
        return out;
      }, CENTER);
      const show = function (list) { return JSON.stringify((list || []).slice(0, 12)); };
      function share(a, b, tolerance, same) {
        if (!a || !b || !a.length) return 0;
        let n = 0;
        a.forEach(function (color, i) { if (sameColor(color, b[i], tolerance) === same) n++; });
        return n / a.length;
      }
      /* the surface is drawn as a moving frame of the map, or in full when
         its tiles' view did not move since their last draw: each point
         matches the exact map drawn one of the two ways */
      function asMap(surface, e) {
        if (!surface || !surface.length) return 0;
        let n = 0;
        surface.forEach(function (color, i) {
          if (sameColor(color, e.rough[i], 16) || sameColor(color, e.full[i], 16)) n++;
        });
        return n / surface.length;
      }
      const soft = expect.soft;
      // the sampled points lie in the conquered counties
      soft(r.points.length, 'points sampled').toBeGreaterThanOrEqual(8);
      soft(r.drawnIn.filter(Boolean).length, 'points drawn inside their county').toBe(r.points.length);
      soft(r.active0 && r.active1 && r.active2, 'the surface shown at each stage').toBe(true);
      // reference: the ordinary renderer changes the political color at once, from the simple base
      soft(r.change.counties, 'counties changed: ' + JSON.stringify(r.pick) + ' owners ' + JSON.stringify(r.owners)).toBe(3);
      soft(r.change.stale, 'tiles touched').toBeGreaterThan(0);
      soft(share(r.flatAfter, r.flatBefore, 24, false), 'expected county colors differ: ' + show(r.flatBefore) + ' ' +
        show(r.flatAfter)).toBe(1);
      soft(share(r.e1.plain, r.e0.plain, 8, false), 'counties alone on the exact map changed at once (' + r.underFlag +
        ' points under the home flag of ' + r.home + '): ' + show(r.e0.plain) + ' ' + show(r.e1.plain))
        .toBeGreaterThanOrEqual(0.9);
      soft(share(r.e1.plain, r.flatAfter, 6, true), 'counties alone on the exact map in the new flat colors: ' +
        show(r.e1.plain) + ' ' + show(r.flatAfter) + ' frame ' + JSON.stringify(r.e1.frame)).toBeGreaterThanOrEqual(0.9);
      soft(share(r.low1, r.flatAfter, 6, true), 'simple base in the new colors: ' + show(r.low1)).toBeGreaterThanOrEqual(0.9);
      // the surface: drawn again at once, showing what a moving frame of the map shows
      soft(r.redraws1, 'the change draws the surface again').toBe(1);
      soft(asMap(r.s0, r.e0), 'surface before the change as the map: ' + show(r.s0) + ' ' +
        show(r.e0.rough) + ' ' + show(r.e0.full)).toBeGreaterThanOrEqual(0.9);
      soft(asMap(r.s1, r.e1), 'surface at once as the map: ' + show(r.s1) + ' ' + show(r.e1.rough) + ' ' +
        show(r.e1.full) + ' view ' + JSON.stringify(r.view1)).toBeGreaterThanOrEqual(0.9);
      soft(share(r.s1, r.s0, 8, false), 'surface changed at once: ' + show(r.s0) + ' ' + show(r.s1))
        .toBeGreaterThanOrEqual(Math.min(share(r.e1.rough, r.e0.rough, 8, false), share(r.e1.full, r.e0.full, 8, false)) - 0.05);
      // painting the touched tiles draws the surface again until it is current, then it only moves
      soft(r.idle, 'tiles painted').toBe(true);
      soft(r.paints, 'tiles painted again').toBeGreaterThan(0);
      soft(r.paintFramesMissed, 'every frame after a tile was painted draws the surface again (of ' + r.paintFrames +
        ' such frames)').toBe(0);
      soft(r.redrawsWhenCurrent, 'a current surface only moves').toBe(0);
      soft(asMap(r.s2, r.e2), 'painted surface as the map: ' + show(r.s2) + ' ' + show(r.e2.rough) + ' ' +
        show(r.e2.full)).toBeGreaterThanOrEqual(0.9);
      // names marked stale draw the surface again, and so does their finished search, once each
      soft(r.active3 && r.active4, 'the surface shown around the name search').toBe(true);
      soft(r.namesStale, 'stale names draw the surface again').toBe(1);
      soft(r.namesPending, 'the name search waits after the frame').toBe(true);
      soft(r.namesPlaced, 'the name search placed the names').toBeGreaterThan(0);
      soft(r.namesRedraw, 'the placed names draw the surface again').toBe(1);
      soft(r.namesAfter, 'then the surface only moves: ' + JSON.stringify(r.namesTrace)).toBe(0);
      // every sample in the report, with the share the realm names cover
      testInfo.annotations.push({ type:'glide-conquest', description:JSON.stringify({
        labelled:share(r.e1.full, r.e1.plain, 8, false), roughVsFull:share(r.e2.rough, r.e2.full, 16, false),
        samples:r }) });
    });

  /* The tap reaches the map canvas through the shown surface. Every pointer,
     touch and click event of the tap is recorded with its target, the
     element at its point, and the map's pointer state before and after the
     canvas handlers, with the toasts on screen and the elements around the
     point just before the tap, so a lost tap shows where it went. A second
     tap, recorded only, goes to a point with no other element within 8 css
     pixels. */
  test('a tap while the phone pan surface is shown picks the county drawn under it', async function ({ page }, testInfo) {
      await startPhoneGlide(page, testInfo);
      await page.evaluate(function () {
        const M = FB.map, rec = window.glideTapRecord = { events:[], taps:[] };
        function name(el) {
          if (!el || !el.tagName) return null;
          const owner = el.closest && el.closest('[id]');
          return el.tagName + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ?
            '.' + el.className.slice(0, 40) : '') + (owner && owner !== el ? ' in #' + owner.id : '');
        }
        rec.name = name;
        ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'gotpointercapture', 'lostpointercapture',
          'touchstart', 'touchend', 'touchcancel', 'click'].forEach(function (type) {
          window.addEventListener(type, function (e) {
            const t = e.touches || e.changedTouches ? (e.changedTouches || e.touches)[0] : e;
            rec.events.push({ type:type, phase:'capture', target:name(e.target), pointerType:e.pointerType || null,
              pointerId:e.pointerId === undefined ? null : e.pointerId, x:t ? t.clientX : null, y:t ? t.clientY : null,
              width:e.width || (t && t.radiusX ? t.radiusX * 2 : null),
              under:t ? name(document.elementFromPoint(t.clientX, t.clientY)) : null,
              pointers:Object.keys(M.pointers), moved:M.moved, glide:M.glideActive(), at:Math.round(performance.now()) });
          }, true);
          window.addEventListener(type, function (e) {
            rec.events.push({ type:type, phase:'bubble', pointers:Object.keys(M.pointers), moved:M.moved,
              glide:M.glideActive(), prevented:e.defaultPrevented });
          }, false);
        });
        const original = M.onTap;
        M.onTap = function (pr, gx, gy, site) {
          rec.taps.push({ id:pr ? pr.id : null, active:M.glideActive(), site:!!site, log:M.glideLog.slice(-3) });
        };
        rec.restore = function () { M.onTap = original; };
        return true;
      });
      const tap = await page.evaluate(async function () {
        const G = window.glideProbe;
        await G.pan(G.step(), 0);
        await G.pan(-G.step(), 0);
        const M = FB.map, w = FB.world, P = FB.mapPaint, rect = M.canvas.getBoundingClientRect(), z = M.zoom;
        // what the pointer reaches at the map's center, recorded
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        window.glideCenterHit = window.glideTapRecord.name(hit);
        for (let j = 1; j < 40; j++) {
          for (let i = 2; i < 19; i++) {
            const X = Math.round(M.canvas.width * i / 20), Y = Math.round(M.canvas.height * j / 40);
            const wx = M.viewX + X / z, wy = M.viewY + Y / z, v = P.drawnCell(w.grid, w.W, w.H, wx, wy);
            if (!v) continue;
            let same = true;
            for (let k = 0; k < 8 && same; k++) {
              const a = k * Math.PI / 4;
              if (P.drawnCell(w.grid, w.W, w.H, wx + 6 / z * Math.cos(a), wy + 6 / z * Math.sin(a)) !== v) same = false;
            }
            if (!same) continue;
            // a point no other page element covers; the surface shown over it lets the pointer through
            if (document.elementFromPoint(rect.left + X / M.dpr, rect.top + Y / M.dpr) !== M.canvas) continue;
            return { active:M.glideActive(), cx:rect.left + X / M.dpr, cy:rect.top + Y / M.dpr, id:w.provs[v - 1].id };
          }
        }
        return { active:M.glideActive(), cx:null };
      });
      expect(tap.active).toBe(true);
      expect(tap.cx).not.toBeNull();
      // the page around the point just before the tap
      function around(point) {
        const rec = window.glideTapRecord, out = { at:{}, toasts:[] };
        [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-3, 0], [3, 0], [0, -3], [0, 3], [-8, 0], [8, 0], [0, -8], [0, 8]]
          .forEach(function (d) { out.at[d.join()] = rec.name(document.elementFromPoint(point.x + d[0], point.y + d[1])); });
        document.querySelectorAll('#toasts .toast').forEach(function (el) {
          const r = el.getBoundingClientRect();
          out.toasts.push({ left:r.left, top:r.top, right:r.right, bottom:r.bottom, text:el.textContent.slice(0, 40) });
        });
        out.glide = FB.map.glideActive();
        rec.events.length = 0; rec.taps.length = 0; FB.map.glideLog.length = 0;
        return out;
      }
      function result() {
        const rec = window.glideTapRecord, M = FB.map;
        return { events:rec.events.slice(), taps:rec.taps.slice(), log:M.glideLog.slice(), active:M.glideActive(),
          bytes:M.glideBytes(), shown:document.querySelector('#map + div').style.display, centerHit:window.glideCenterHit,
          pointers:Object.keys(M.pointers) };
      }
      const before = await page.evaluate(around, { x:tap.cx, y:tap.cy });
      await page.touchscreen.tap(tap.cx, tap.cy);
      const tapped = await page.evaluate(result);
      /* a second tap, recorded only: the surface shown again, then a point
         of one county with only the map canvas within 8 css pixels */
      const clear = await page.evaluate(async function () {
        const G = window.glideProbe, M = FB.map, w = FB.world, P = FB.mapPaint, z = M.zoom;
        await G.pan(G.step(), 0);
        await G.pan(-G.step(), 0);
        const rect = M.canvas.getBoundingClientRect();
        for (let j = 2; j < 39; j++) {
          for (let i = 2; i < 19; i++) {
            const X = Math.round(M.canvas.width * i / 20), Y = Math.round(M.canvas.height * j / 40);
            const v = P.drawnCell(w.grid, w.W, w.H, M.viewX + X / z, M.viewY + Y / z);
            if (!v) continue;
            const cx = rect.left + X / M.dpr, cy = rect.top + Y / M.dpr;
            let ok = true;
            for (let dy = -8; dy <= 8 && ok; dy += 4) {
              for (let dx = -8; dx <= 8 && ok; dx += 4) {
                if (document.elementFromPoint(cx + dx, cy + dy) !== M.canvas) ok = false;
                else if (P.drawnCell(w.grid, w.W, w.H, M.viewX + (X + dx * M.dpr) / z, M.viewY + (Y + dy * M.dpr) / z) !== v) ok = false;
              }
            }
            if (ok) return { active:M.glideActive(), cx:cx, cy:cy, id:w.provs[v - 1].id };
          }
        }
        return { active:M.glideActive(), cx:null };
      });
      let second = null;
      if (clear.cx !== null) {
        const beforeClear = await page.evaluate(around, { x:clear.cx, y:clear.cy });
        await page.touchscreen.tap(clear.cx, clear.cy);
        second = { tap:clear, before:beforeClear, after:await page.evaluate(result) };
      }
      await page.evaluate(function () { window.glideTapRecord.restore(); });
      testInfo.annotations.push({ type:'glide-tap', description:JSON.stringify({ tap:tap, before:before, tapped:tapped,
        second:second }) });
      expect(tapped.taps.length, 'one tap: ' + JSON.stringify({ before:before, events:tapped.events, log:tapped.log,
        second:second && { tap:second.tap, taps:second.after.taps, events:second.after.events.length } })).toBe(1);
      expect(tapped.taps[0].id, 'the tap picks the county drawn under it').toBe(tap.id);
      expect(tapped.taps[0].active, 'the map canvas is drawn before the tap is read').toBe(false);
      expect(tapped.active).toBe(false);
      expect(tapped.bytes, 'the surface is freed').toBe(0);
      expect(tapped.shown).toBe('none');
    });

  test('a zoom, the tile map switched off, a full cap and middle zoom each end or skip the phone pan surface',
    async function ({ page }, testInfo) {
      await startPhoneGlide(page, testInfo);
      const ends = await page.evaluate(async function () {
        const G = window.glideProbe, M = FB.map, T = FB.mapTiles, out = {};
        async function started() { await G.pan(G.step(), 0); await G.pan(-G.step(), 0); return M.glideActive(); }
        out.beforeZoom = await started();
        let s = G.stats();
        M.zoomIn();
        await window.conquest.frames(1);
        out.zoom = { active:M.glideActive(), bytes:M.glideBytes(), mapDraws:G.stats().mapDraws - s.mapDraws,
          zoom:M.zoom };
        M.fitView();
        await window.conquest.frames(2);
        out.beforeOff = await started();
        T.setEnabled(false);
        await window.conquest.frames(1);
        out.off = { active:M.glideActive(), bytes:M.glideBytes() };
        T.setEnabled(true);
        await window.conquest.idle(30000);
        // no room under the cap: the map canvas is drawn every frame instead
        M.render();
        T.configure({ capBytes:T.usedBytes() + 1000 });
        s = G.stats();
        for (let i = 0; i < 4; i++) await G.pan(G.step(), G.step());
        const t = G.stats();
        out.misfit = { active:M.glideActive(), misfits:t.misfits - s.misfits, starts:t.starts - s.starts,
          mapDraws:t.mapDraws - s.mapDraws, bytes:M.glideBytes() };
        T.configure({ capBytes:null });
        // middle zoom pans draw the map canvas
        M.centerOn('ravenna', 4, true);
        await window.conquest.idle(30000);
        s = G.stats();
        for (let i = 0; i < 4; i++) await G.pan(G.step(), 0);
        const u = G.stats();
        out.middle = { starts:u.starts - s.starts, mapDraws:u.mapDraws - s.mapDraws };
        return out;
      });
      expect(ends.beforeZoom).toBe(true);
      expect(ends.zoom.active, 'a zoom ends the surface').toBe(false);
      expect(ends.zoom.bytes).toBe(0);
      expect(ends.zoom.mapDraws, 'the zoom frame draws the map canvas').toBe(1);
      expect(ends.zoom.zoom).toBeLessThanOrEqual(1);
      expect(ends.beforeOff).toBe(true);
      expect(ends.off.active, 'the tile map switched off ends the surface').toBe(false);
      expect(ends.off.bytes).toBe(0);
      expect(ends.misfit.misfits, 'a surface over the cap is not drawn').toBeGreaterThan(0);
      expect(ends.misfit.starts).toBe(0);
      expect(ends.misfit.active).toBe(false);
      expect(ends.misfit.bytes).toBe(0);
      expect(ends.misfit.mapDraws, 'each frame draws the map canvas instead').toBe(4);
      expect(ends.middle.starts, 'no surface at middle zoom').toBe(0);
      expect(ends.middle.mapDraws).toBe(4);
    });

  test('a resize ends the phone pan surface', async function ({ page }, testInfo) {
    await startPhoneGlide(page, testInfo);
    const before = await page.evaluate(async function () {
      const G = window.glideProbe, M = FB.map;
      await G.pan(G.step(), 0);
      await G.pan(-G.step(), 0);
      return { active:M.glideActive(), height:M.canvas.height };
    });
    expect(before.active).toBe(true);
    await page.setViewportSize({ width:390, height:700 });
    const resized = await page.evaluate(async function () {
      const M = FB.map;
      await window.conquest.frames(3);
      return { active:M.glideActive(), bytes:M.glideBytes(), height:M.canvas.height,
        display:document.querySelector('#map + div').style.display };
    });
    expect(resized.height, 'the map canvas resized').not.toBe(before.height);
    expect(resized.active, 'a resize ends the surface').toBe(false);
    expect(resized.bytes).toBe(0);
    expect(resized.display).toBe('none');
  });

  test('at rest the phone pan surface ends and the map canvas shows the exact render', async function ({ page }, testInfo) {
      await startPhoneGlide(page, testInfo);
      const rest = await page.evaluate(async function () {
        const G = window.glideProbe, M = FB.map, T = FB.mapTiles;
        M.glideTimes.settle = 100;
        await window.conquest.idle(30000);
        await G.pan(G.step(), 0);
        await G.pan(G.step(), 0);
        const active = M.glideActive(), s = G.stats();
        await new Promise(function (r) { setTimeout(r, 1200); });
        await window.conquest.frames(2);
        const t = G.stats();
        if (FB.mapLabels) FB.mapLabels.flush();
        M.request();
        await window.conquest.frames(2);
        function hash() {
          const d = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
          let h = 2166136261;
          for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
          return h >>> 0;
        }
        const shown = hash(), rough = !!(T.stats.frame && T.stats.frame.rough);
        M.render();
        const exact = hash();
        G.restore();
        M.glideTimes.settle = 150; M.glideTimes.refresh = 250;
        return { active:active, after:M.glideActive(), ends:t.ends - s.ends, mapDraws:t.mapDraws - s.mapDraws,
          bytes:M.glideBytes(), shown:shown, exact:exact, rough:rough,
          display:document.querySelector('#map + div').style.display };
      });
      expect(rest.active).toBe(true);
      expect(rest.after, 'the surface ends at rest').toBe(false);
      expect(rest.ends).toBe(1);
      expect(rest.mapDraws, 'the map canvas is drawn at rest').toBeGreaterThan(0);
      expect(rest.bytes).toBe(0);
      expect(rest.display).toBe('none');
      expect(rest.rough, 'the still map is drawn in full').toBe(false);
      expect(rest.shown, 'the still map canvas is the exact render').toBe(rest.exact);
    });
});

test.describe('pan surface off the phone', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('a desktop far pan draws the map canvas every frame', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(installConquestHelpers);
    await page.evaluate(async function () {
      FB.game.setPaused(true);
      FB.mapTiles.setEnabled(true);
      FB.map.fitView();
      await window.conquest.idle(30000);
      return true;
    });
    await page.evaluate(installGlideProbe);
    const result = await page.evaluate(async function () {
      const G = window.glideProbe, s = G.stats(), step = G.step();
      for (let i = 0; i < 6; i++) await G.pan(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
      const t = G.stats();
      G.restore();
      return { zoom:FB.map.zoom, starts:t.starts - s.starts, mapDraws:t.mapDraws - s.mapDraws, bytes:FB.map.glideBytes() };
    });
    expect(result.zoom).toBeLessThanOrEqual(1);
    expect(result.starts).toBe(0);
    expect(result.mapDraws).toBe(6);
    expect(result.bytes).toBe(0);
  });
});
