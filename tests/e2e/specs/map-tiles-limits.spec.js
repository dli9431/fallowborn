'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_tiles.js', 'js/mapview.js', 'js/map_paint.js', 'js/map_overlays.js',
  'js/map_icons.js', 'js/util.js',
  'data/map_look.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Full map detail at its limits: a memory cap that passes the quick screen
   estimate but cannot hold the tiles a view really needs, and a device pixel
   ratio that changes under a painted map. A map that has settled either
   covers its whole view within the cap or shows Simple, and a map whose
   ratio changed is the map a fresh start at that ratio paints. Every case
   needs a page of its own: they resize the window, shrink the cap, stop the
   worker or replace the page's pixel ratio. */

/* Runs in the page: helpers kept on window for the cases below. */
function installHelpers() {
  const M = FB.map, T = FB.mapTiles, TILE = T.TILE, TILE_BYTES = TILE * TILE * 4 * 2;
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  function hash(data) {
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) { h ^= data[i]; h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const H = window.limitProbe = {
    changes:0, idle:false,
    view:function (z, x, y) { M.zoom = z; M.viewX = x; M.viewY = y; },
    /* Wait until nothing is left to paint and draw; a frame may still ask
       for other tiles or give up, so this is repeated a few times. */
    settle:async function () {
      const t0 = performance.now();
      for (let round = 0; round < 4; round++) {
        M.request();
        await frame();
        while (!T.idle() && performance.now() - t0 < 40000) await sleep(20);
        // read before the frame, which may still ask for other tiles or give up
        H.idle = T.idle();
        M.render();
        if (!T.active() || (H.idle && !T.stats.frame.missing)) break;
      }
      return H.state();
    },
    state:function () {
      const f = T.stats.frame, on = T.active();
      const tiles = T.canvases().filter(function (row) { return /^mapTiles\.\d/.test(row.name); });
      return { full:on, reason:T.fallback(), detail:T.detail(), saved:FB.game.uiPrefs.mapDetail,
        idle:H.idle, level:on ? f.level : null, missing:on ? f.missing : null,
        visible:on ? f.visible : null, withinCap:!on || T.usedBytes() <= T.capBytes(),
        counted:T.tileBytes() === tiles.reduce(function (sum, row) {
          return sum + row.canvas.width * row.canvas.height * 4;
        }, 0),
        tiles:tiles.length, world:M.base.width === FB.world.W && M.base.height === FB.world.H,
        mode:T.paintMode(), changes:H.changes };
    },
    /* What the cap counts beside the tiles, with the close-zoom border
       cache reserved at one screen as the tile path reserves it. */
    fixed:function () {
      const border = M.countyBorderCanvas, screen = M.canvas.width * M.canvas.height * 4;
      const held = (border ? border.width * border.height * 4 : 0) + M.groundBytes();
      return T.usedBytes() - T.tileBytes() - held + Math.max(held, screen);
    },
    /* Bytes of the tiles that a view touches at a level. */
    need:function (z, x, y, s) {
      const W = FB.world.W, HH = FB.world.H, span = TILE / s;
      let total = 0;
      for (let ty = Math.max(0, Math.floor(y / span)); ty * span < HH && ty * span <= y + M.canvas.height / z; ty++) {
        for (let tx = Math.max(0, Math.floor(x / span)); tx * span < W && tx * span <= x + M.canvas.width / z; tx++) {
          total += Math.min(span, W - tx * span) * s * Math.min(span, HH - ty * span) * s * 8;
        }
      }
      return total;
    },
    /* The least room that passes the quick estimate: the fewest tiles that
       cover the canvas at 1 / sqrt(2) tile pixels per canvas pixel. */
    estimate:function () {
      return Math.ceil(M.canvas.width * Math.SQRT1_2 / TILE) * Math.ceil(M.canvas.height * Math.SQRT1_2 / TILE) *
        TILE_BYTES;
    },
    /* The view inside the world that touches the most tile bytes. */
    worst:function (z, s) {
      const vw = M.canvas.width / z, vh = M.canvas.height / z;
      let best = null;
      for (let y = 4; y + vh < FB.world.H && y < 256; y += 12) {
        for (let x = 4; x + vw < FB.world.W && x < 256; x += 12) {
          const bytes = H.need(z, x, y, s);
          if (!best || bytes > best.bytes) best = { x:x, y:y, bytes:bytes };
        }
      }
      return best;
    },
    /* Full started over with the whole cap. */
    fresh:async function (z, x, y) {
      T.configure({ capBytes:null });
      T.setEnabled(false);
      H.view(z, x, y);
      T.setEnabled(true);
      await H.settle();
      H.changes = 0;
      return H.state();
    },
    /* The page's device pixel ratio, as a browser zoom or another screen changes it. */
    ratio:function (value) {
      Object.defineProperty(window, 'devicePixelRatio', { configurable:true, get:function () { return value; } });
      window.dispatchEvent(new Event('resize'));
    },
    /* The painted tiles of the view: the ratio asked for, and hashes of the
       ground and of the view with the realm layer over it. */
    tiles:function () {
      const views = {}, out = {};
      T.canvases().forEach(function (row) { views[row.name] = row.canvas; });
      T.visibleKeys().forEach(function (key) {
        const c = views['mapTiles.' + key + '.view'], px = T.groundPixels(key);
        out[key] = { ratio:T.paintRequestOf(key) && T.paintRequestOf(key).ratio, ground:px && hash(px),
          view:c && hash(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) };
      });
      return out;
    },
    camera:function () {
      return { zoom:M.zoom, x:M.viewX, y:M.viewY, selected:M.selected,
        detail:T.detail(), saved:FB.game.uiPrefs.mapDetail };
    }
  };
  T.onChange = function () { H.changes++; };
  FB.game.setPaused(true);
}

/* The caps below are set to the byte, so the weather signs stand still: a loop
   made after the bytes were counted would take room of its own. moving: the
   signs move as in play. */
async function open(page, testInfo, worker, moving) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(installHelpers);
  await page.evaluate(function (how) {
    FB.mapIcons.setMotionOn(how.moving);
    FB.mapTiles.configure({ worker:how.worker });
    FB.mapTiles.setDetail('full');
  }, { worker:worker, moving:!!moving });
}

const FULL = { full:true, reason:null, idle:true, missing:0, withinCap:true, counted:true };
const SIMPLE = { full:false, reason:'memory', detail:'full', saved:'full', tiles:0, world:true, withinCap:true,
  counted:true };

[{ name:'the worker', worker:true, mode:'worker' }, { name:'the main thread', worker:false, mode:'sliced' }]
  .forEach(function (painter) {
    test.describe('map tiles at the memory cap, painted by ' + painter.name, function () {
      test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

      test('a settled map covers its view within the cap or shows Simple', async function ({ page }, testInfo) {
        await open(page, testInfo, painter.worker);
        const rows = await page.evaluate(async function () {
          const M = FB.map, T = FB.mapTiles, H = window.limitProbe, out = {};
          async function under(z, x, y, room) {
            const start = await H.fresh(z, x, y);
            const cap = H.fixed() + room;
            T.configure({ capBytes:cap });
            const end = await H.settle();
            return { start:start, end:end };
          }
          // the lowest level, where no coarser one is left
          const low = 1.41, at = H.worst(low, 1), room = H.estimate();
          out.low = { estimate:room, aligned:H.need(low, 0, 0, 1), needed:at.bytes };
          out.alignedView = await under(low, 0, 0, room);
          out.misaligned = await under(low, at.x, at.y, room);
          out.oneByteShort = await under(low, at.x, at.y, at.bytes - 1);
          out.exactFit = await under(low, at.x, at.y, at.bytes);
          // the whole world in view
          M.fitView();
          const far = { z:M.zoom, x:M.viewX, y:M.viewY };
          out.worldLevel = T.levelFor(far.z);
          out.world = await under(far.z, far.x, far.y, H.need(far.z, far.x, far.y, 1) - 1);
          // a closer zoom whose own level and the next coarser one are both too large
          const near = 2.85, off = H.worst(near, 2);
          out.near = { estimate:room, next:off.bytes, coarsest:H.worst(near, 1).bytes };
          out.coarser = await under(near, off.x, off.y, room);
          return out;
        });
        // the conditions of the cases: more than the estimate, yet the estimate passes
        expect(rows.low.aligned).toBeLessThanOrEqual(rows.low.estimate);
        expect(rows.low.needed).toBeGreaterThan(rows.low.estimate);
        expect(rows.worldLevel).toBe(1);
        expect(rows.near.next).toBeGreaterThan(rows.near.estimate);
        expect(rows.near.coarsest).toBeLessThanOrEqual(rows.near.estimate);
        ['alignedView', 'misaligned', 'oneByteShort', 'exactFit', 'world', 'coarser'].forEach(function (key) {
          expect(rows[key].start, key + ' with the whole cap')
            .toMatchObject(Object.assign({ mode:painter.mode, changes:0 }, FULL));
        });
        const ends = {};
        ['alignedView', 'misaligned', 'oneByteShort', 'exactFit', 'world', 'coarser'].forEach(function (key) {
          const end = rows[key].end;
          ends[key] = { full:end.full, reason:end.reason, missing:end.missing, level:end.level };
        });
        expect(ends).toEqual({
          // the ring around the view does not fit, which is no reason to give up
          alignedView:{ full:true, reason:null, missing:0, level:1 },
          misaligned:{ full:false, reason:'memory', missing:null, level:null },
          oneByteShort:{ full:false, reason:'memory', missing:null, level:null },
          exactFit:{ full:true, reason:null, missing:0, level:1 },
          world:{ full:false, reason:'memory', missing:null, level:null },
          coarser:{ full:true, reason:null, missing:0, level:1 }
        });
        ['alignedView', 'exactFit', 'coarser'].forEach(function (key) {
          expect(rows[key].end, key).toMatchObject(Object.assign({ changes:0 }, FULL));
        });
        ['misaligned', 'oneByteShort', 'world'].forEach(function (key) {
          expect(rows[key].end, key).toMatchObject(Object.assign({ changes:1 }, SIMPLE));
        });
      });

      test('a resting map stays finished when the ring, new borders or a smaller cap leave too little room',
        async function ({ page }, testInfo) {
          await open(page, testInfo, painter.worker);
          const rows = await page.evaluate(async function () {
            const M = FB.map, T = FB.mapTiles, H = window.limitProbe, z = 2.85, out = {};
            const TILE_BYTES = T.TILE * T.TILE * 8, el = M.canvas;
            // bytes of the tiles one screen may need at a level, wherever it lies on them
            function most(s) {
              return (Math.ceil(el.width / z * s / T.TILE) + 1) * (Math.ceil(el.height / z * s / T.TILE) + 1) * TILE_BYTES;
            }
            /* Whether the map is done right after each of a few frames, and
               what those frames dropped, were refused or painted. */
            function still() {
              const t = T.stats, before = [t.evictions, t.capBlocked, t.groundPaints + t.realmPaints + (t.workerPaints || 0)];
              const idle = [], missing = [];
              for (let i = 0; i < 6; i++) { M.render(); idle.push(T.idle()); missing.push(t.frame.missing); }
              return { idle:idle, missing:missing, level:t.frame.level, withinCap:T.usedBytes() <= T.capBytes(),
                extra:[t.evictions, t.capBlocked, t.groundPaints + t.realmPaints + (t.workerPaints || 0)]
                  .map(function (n, i) { return n - before[i]; }) };
            }
            // the first moment the map says it is done, with no frame asked for here
            async function firstIdle() {
              const t0 = performance.now();
              while (!T.idle() && performance.now() - t0 < 20000) await new Promise(function (resolve) { setTimeout(resolve, 10); });
              return still();
            }
            // the kept ground takes room of its own as it comes and goes
            M.keepGround = false;
            const x = FB.world.W / 2, y = FB.world.H / 2;
            out.start = await H.fresh(z, x, y);

            // room for the view at its own level and for a part of the ring
            T.configure({ capBytes:H.fixed() + most(4) + TILE_BYTES / 2 });
            await H.settle();
            out.ring = still();
            const spots = T.visibleKeys().map(function (key) { return key.split(':').map(Number); });
            const span = function (at) {
              const list = spots.map(function (spot) { return spot[at]; });
              return Math.max.apply(null, list) - Math.min.apply(null, list) + 1;
            };
            out.around = { held:T.tileCount(), whole:(span(1) + 2) * (span(2) + 2), visible:spots.length };

            // the border image of a de jure view, as large as the screen
            M.setDejureBorders('duchy');
            M.render();
            out.first = { level:T.stats.frame.level, idle:T.idle() };
            out.borders = await firstIdle();
            const image = M.dejureBorderCache.duchy.canvas;
            out.borders.image = image.width === el.width && image.height === el.height;

            // a cap that drops tiles in view: not done until a frame has asked for others
            T.configure({ capBytes:H.fixed() + most(1) });
            out.dropped = T.idle();
            out.smaller = await firstIdle();
            M.keepGround = true;
            return out;
          });
          const rest = { idle:[true, true, true, true, true, true], missing:[0, 0, 0, 0, 0, 0], extra:[0, 0, 0], withinCap:true };
          expect(rows.start).toMatchObject(Object.assign({ level:4 }, FULL));
          expect(rows.ring, 'frames that leave out a ring tile without room').toEqual(Object.assign({ level:4 }, rest));
          expect(rows.around.held).toBeGreaterThanOrEqual(rows.around.visible);
          expect(rows.around.held).toBeLessThan(rows.around.whole);
          expect(rows.first, 'the first frame already leaves room for the borders').toEqual({ level:2, idle:false });
          expect(rows.borders, 'beside the borders').toEqual(Object.assign({ level:2, image:true }, rest));
          expect(rows.dropped, 'done while a tile in view is missing').toBe(false);
          expect(rows.smaller, 'under the smaller cap').toEqual(Object.assign({ level:1 }, rest));
        });

      test('Simple stays until the window is small enough, then Full comes back once', async function ({ page }, testInfo) {
        await open(page, testInfo, painter.worker);
        const short = await page.evaluate(async function () {
          const M = FB.map, T = FB.mapTiles, H = window.limitProbe, z = 1.41, at = H.worst(z, 1);
          await H.fresh(z, at.x, at.y);
          T.configure({ capBytes:H.fixed() + H.estimate() });
          const fallen = await H.settle();
          // the same size is not tried again, and a still map draws no more frames
          M.resize();
          await H.settle();
          const render = M.render;
          let frames = 0;
          M.render = function () { frames++; return render.apply(this, arguments); };
          await new Promise(function (resolve) { setTimeout(resolve, 600); });
          M.render = render;
          const out = { fallen:fallen, after:H.state(), frames:frames };
          // Full chosen anew under the same cap: the lookup tables may arrive
          // after the first frame, and the map still gives up by itself
          T.setDetail('simple');
          H.changes = 0;
          T.setDetail('full');
          const t0 = performance.now();
          while (!T.fallback() && performance.now() - t0 < 20000) {
            await new Promise(function (resolve) { setTimeout(resolve, 50); });
          }
          out.unaided = T.fallback();
          out.anew = await H.settle();
          H.changes = 1;
          return out;
        });
        expect(short.unaided).toBe('memory');
        // told of the choice and of the fallback
        expect(short.anew).toMatchObject(Object.assign({ changes:2 }, SIMPLE));
        expect(short.fallen).toMatchObject(Object.assign({ changes:1 }, SIMPLE));
        expect(short.after).toMatchObject(Object.assign({ changes:1 }, SIMPLE));
        expect(short.frames, 'frames drawn by a settled map').toBeLessThanOrEqual(2);

        // a little smaller still needs as many tiles: no attempt that would fail again
        await page.setViewportSize({ width:1276, height:798 });
        const slightly = await page.evaluate(function () { return window.limitProbe.settle(); });
        expect(slightly).toMatchObject(Object.assign({ changes:1 }, SIMPLE));

        await page.setViewportSize({ width:960, height:560 });
        const back = await page.evaluate(async function () {
          const H = window.limitProbe, M = FB.map, first = await H.settle(), pans = [];
          for (let i = 0; i < 4; i++) {
            H.view(M.zoom, M.viewX + (i % 2 ? -61 : 97), M.viewY + (i < 2 ? 53 : -71));
            pans.push(await H.settle());
          }
          return { first:first, pans:pans };
        });
        expect(back.first).toMatchObject(Object.assign({ changes:2, saved:'full', mode:painter.mode }, FULL));
        back.pans.forEach(function (pan, i) {
          expect(pan, 'pan ' + i).toMatchObject(Object.assign({ changes:2 }, FULL));
        });
      });
    });

    test.describe('a changed pixel ratio, painted by ' + painter.name, function () {
      test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

      test('repaints the ground as a fresh map at that ratio, work under way included',
        async function ({ page }, testInfo) {
          await open(page, testInfo, painter.worker);
          const result = await page.evaluate(async function () {
            const M = FB.map, T = FB.mapTiles, H = window.limitProbe, out = {};
            const z = 4, pr = FB.world.byId[FB.state.player.provinceId];
            const x = pr.cx - M.canvas.width / z / 2, y = pr.cy - M.canvas.height / z / 2;
            H.ratio(1);
            M.selected = pr.id;
            out.start = await H.fresh(z, x, y);
            const one = H.tiles();
            out.camera = H.camera();
            // the same ratio and size, then a smaller window: nothing is painted again
            let paints = T.stats.groundPaints;
            H.ratio(1);
            await H.settle();
            out.sameRatioPaints = T.stats.groundPaints - paints;
            // a settled map
            H.ratio(1.5);
            out.settled = await H.settle();
            out.cameraAfter = H.camera();
            const changed = H.tiles();
            await H.fresh(z, x, y);
            const fresh = H.tiles();
            // ground still being painted at the old ratio when it changes
            H.ratio(1);
            await H.fresh(z, x, y);
            out.back = H.tiles();
            T.visibleKeys().forEach(T.drop);
            paints = T.stats.groundPaints;
            const t0 = performance.now();
            M.request();
            while (T.stats.groundPaints === paints && performance.now() - t0 < 20000) {
              await new Promise(function (resolve) { setTimeout(resolve, 0); });
            }
            out.busy = !T.idle();
            H.ratio(1.5);
            out.during = await H.settle();
            const inFlight = H.tiles();
            out.one = one; out.changed = changed; out.fresh = fresh; out.inFlight = inFlight;
            return out;
          });
          expect(result.start).toMatchObject(Object.assign({ mode:painter.mode }, FULL));
          expect(result.sameRatioPaints, 'ground painted by a resize at the same ratio').toBe(0);
          expect(result.settled).toMatchObject(Object.assign({ mode:painter.mode }, FULL));
          expect(result.cameraAfter).toEqual(result.camera);
          expect(result.busy, 'the ratio changed while tiles were painted').toBe(true);
          expect(result.during).toMatchObject(FULL);
          const keys = Object.keys(result.fresh);
          expect(keys.length).toBeGreaterThan(Object.keys(result.one).length / 2);
          // the ratio matters here: the same tiles differ between the two ratios
          const shared = keys.filter(function (key) { return !!result.one[key]; });
          expect(shared.some(function (key) { return result.one[key].ground !== result.fresh[key].ground; })).toBe(true);
          keys.forEach(function (key) { expect(result.fresh[key].ratio, key).toBe(1.5); });
          expect(result.changed, 'a settled map whose ratio changed').toEqual(result.fresh);
          expect(result.inFlight, 'a map whose ratio changed while it was painted').toEqual(result.fresh);
          expect(result.back, 'back at the first ratio').toEqual(result.one);
        });
    });
  });

test.describe('a changed pixel ratio on a phone', function () {
  test.use({ viewport:{ width:390, height:844 }, deviceScaleFactor:2, hasTouch:true });

  test('keeps its tiles above the phone density cap and repaints them below it', async function ({ page }, testInfo) {
    await open(page, testInfo, true, true);
    const result = await page.evaluate(async function () {
      const M = FB.map, T = FB.mapTiles, H = window.limitProbe, out = { kept:[] };
      // at this zoom every ratio below draws the same level
      const z = 5, pr = FB.world.byId[FB.state.player.provinceId];
      const x = pr.cx - M.canvas.width / z / 2, y = pr.cy - M.canvas.height / z / 2;
      H.ratio(2);
      out.start = await H.fresh(z, x, y);
      out.phone = T.isPhone(); out.cap = T.capBytes();
      const keys = T.visibleKeys();
      [2.75, 2.625, 3].forEach(function (ratio) {
        H.ratio(ratio);
        M.render();
        out.kept.push({ ratio:ratio, dpr:M.dpr, level:T.stats.frame.level,
          all:keys.every(function (key) { return T.has(key) && T.paintRequestOf(key).ratio === 2; }) });
      });
      out.above = await H.settle();
      H.ratio(1.5);
      out.below = await H.settle();
      const changed = H.tiles();
      out.camera = H.camera();
      await H.fresh(z, x, y);
      out.changed = changed; out.fresh = H.tiles();
      // the weather layer was on throughout: it costs no ratio a level
      FB.mapOverlays.finish();
      H.ratio(3);
      out.weather = await H.settle();
      out.overlay = FB.mapOverlays.bytes();
      return out;
    });
    expect(result.phone).toBe(true);
    expect(result.cap).toBe(32000000);
    expect(result.overlay).toBeGreaterThan(0);
    expect(result.weather).toMatchObject(FULL);
    expect(result.weather.level).toBe(result.start.level);
    expect(result.start).toMatchObject(FULL);
    expect(result.kept).toEqual([2.75, 2.625, 3].map(function (ratio) {
      return { ratio:ratio, dpr:ratio, level:result.start.level, all:true };
    }));
    expect(result.above).toMatchObject(FULL);
    expect(result.below).toMatchObject(FULL);
    expect(result.camera).toMatchObject({ zoom:5, detail:'full', saved:'full' });
    Object.keys(result.fresh).forEach(function (key) { expect(result.fresh[key].ratio, key).toBe(1.5); });
    expect(result.changed).toEqual(result.fresh);
  });
});

test.describe('moving weather signs on a dense phone', function () {
  test.use({ viewport:{ width:390, height:844 }, deviceScaleFactor:3, hasTouch:true });

  test('take only the memory that leaves the map as sharp, and make way for it', async function ({ page }, testInfo) {
    await open(page, testInfo, true, true);
    const result = await page.evaluate(async function () {
      const M = FB.map, T = FB.mapTiles, I = FB.mapIcons, H = window.limitProbe, out = {};
      const z = 5, pr = FB.world.byId[FB.state.player.provinceId], clock = Date.now;
      const ctx = document.createElement('canvas').getContext('2d'), list = [];
      ['snow', 'wet', 'storms', 'hard_frost', 'drought', 'fair'].forEach(function (id) {
        list.push([id, 96], [id, 95]);
      });
      // ask for every loop at one moment, some seconds from now
      function ask(later) {
        const at = clock() + later;
        Date.now = function () { return at; };
        try { return list.map(function (one) { return I.drawLoop(ctx, one[0], 0, one[1], true); }); }
        finally { Date.now = clock; }
      }
      function totals() {
        return { within:T.usedBytes() <= T.capBytes(), all:T.retainedBytes() + T.lookupBytes(), loops:I.loopBytes() };
      }
      FB.mapOverlays.finish();
      out.start = await H.fresh(z, pr.cx - M.canvas.width / z / 2, pr.cy - M.canvas.height / z / 2);
      out.phone = T.isPhone();
      out.asked = ask(0);
      out.level = T.levelFor(z);
      out.full = totals();
      out.settled = await H.settle();
      // a loop no sign has used for a while gives its room to another
      const refused = list[out.asked.indexOf(-1)], at = clock() + 60000;
      Date.now = function () { return at; };
      try { out.later = refused && I.drawLoop(ctx, refused[0], 0, refused[1], true); }
      finally { Date.now = clock; }
      out.laterTotals = totals();
      // Simple has no tiles to spare the memory for
      T.setEnabled(false);
      out.simple = ask(120000);
      out.simpleLoops = I.loopBytes();
      // back on Full, the loops of Simple make way before a coarser level is taken
      T.setEnabled(true);
      out.back = await H.settle();
      out.backTotals = totals();
      return out;
    });
    expect(result.phone).toBe(true);
    expect(result.start).toMatchObject(FULL);
    expect(result.asked.filter(function (made) { return made > 0; }).length, 'loops made').toBeGreaterThan(0);
    expect(result.asked, 'a loop without room').toContain(-1);
    expect(result.level).toBe(result.start.level);
    expect(result.settled).toMatchObject(Object.assign({ level:result.start.level }, FULL));
    expect(result.later, 'made in place of an unused one').toBe(2);
    [result.full, result.laterTotals, result.backTotals].forEach(function (row) {
      expect(row.within).toBe(true);
      expect(row.all).toBeLessThanOrEqual(34000000);
    });
    expect(result.simple).not.toContain(-1);
    expect(result.back).toMatchObject(Object.assign({ level:result.start.level }, FULL));
    expect(result.backTotals.loops).toBeLessThan(result.simpleLoops);
  });
});
