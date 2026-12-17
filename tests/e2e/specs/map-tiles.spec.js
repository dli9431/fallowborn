'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_tiles.js', 'js/mapview.js', 'js/map_labels.js', 'js/ui_misc.js', 'js/util.js',
  'data/map_look.js', 'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js'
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
    }
    expect(levels[0]).toBeLessThan(levels[1]);
    expect(levels[1]).toBeLessThan(levels[2]);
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
      const fixed = T.retainedBytes() - T.tileBytes();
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
        steps.push({ retained:T.retainedBytes(), missing:T.stats.frame.missing, tiles:T.tileCount() });
      }
      const evictions = T.stats.evictions - evictionsBefore;
      // a cap that cannot hold the view: the tiles that do not fit show the simple base
      T.configure({ capBytes:fixed + screen + 4 * tileOf });
      T.flush();
      M.render();
      const tight = { retained:T.retainedBytes(), cap:T.capBytes(), frame:Object.assign({}, T.stats.frame),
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
      T.setEnabled(false);
      if (FB.mapLabels) FB.mapLabels.flush();
      M.render();
      const old = read(points);
      return { key:key, frame:frame, missing:missing, old:old, stillMissing:stillMissing,
        voidColor:FB.hexToRgb(FB.mapLook.current().seaVoid) };
    });
    expect(result.key).toBeTruthy();
    expect(result.stillMissing).toBe(true);
    expect(result.frame.missing).toBe(1);
    expect(result.frame.simple).toBe(1);
    result.missing.forEach(function (color, i) {
      expect(sameColor(color, result.voidColor, 0), 'point ' + i + ' is not a hole').toBe(false);
      expect(color, 'point ' + i + ' shows the base image').toEqual(result.old[i]);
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
      expect(row.restored).toEqual([row.world, row.world]);
    });
  });
});
