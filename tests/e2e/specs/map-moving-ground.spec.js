'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/mapview.js', 'js/map_tiles.js', 'js/map_overlays.js', 'js/map_icons.js']);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { CAMPAIGN_CODE } = require('../support/game/map-performance');

/* The moving ground (js/mapview.js): while the view pans, the backdrop, the
   pen strokes and the county borders are kept in one picture and only what the
   pan uncovered is drawn. A frame drawn from it shows what a frame drawn whole
   shows, whatever changed since the picture was begun. */
test.skip(function ({ browserName }) { return browserName !== 'chromium'; }, 'Compares canvas pixels; Chromium only.');
test.use({ viewport:{ width:900, height:640 }, deviceScaleFactor:1 });

/* Leaves the ground alone on the canvas and adds the helpers to the page. */
function prepare() {
  const M = FB.map, T = FB.mapTiles, ctx = M.ctx;
  FB.game.setPaused(true);
  M.select(null);
  FB.world.sitesRender = null;
  FB.mapLabels.draw = function () {};
  FB.mapOverlays.over = function () {};
  FB.renderArmies = null;
  M.playerProv = null;
  const H = window.groundCheck = {};
  // one frame of a moving view, drawn now
  H.frame = function (keep) {
    if (M._raf) { cancelAnimationFrame(M._raf); M._raf = null; }
    M.keepGround = keep; M.inFrame = true;
    try { M.render(); } finally { M.inFrame = false; M.keepGround = true; }
    // the first frame of a new ground is drawn directly; its picture is completed now
    if (keep) M.finishGround();
  };
  H.pixels = function () { return ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data; };
  /* The share of pixels that differ by more than the rounding of one blend.
     near: a pixel may also equal a neighbor of its own, since an unsmoothed
     copy takes either of two where a sample lies exactly between them. */
  H.differing = function (a, b, near) {
    const row = M.canvas.width * 4, around = near ? [-4, 4, -row, row, -row - 4, 4 - row, row - 4, row + 4] : [];
    function off(k, q) {
      return !(q >= 0 && q < b.length) || Math.abs(a[k] - b[q]) > 12 || Math.abs(a[k + 1] - b[q + 1]) > 12 ||
        Math.abs(a[k + 2] - b[q + 2]) > 12;
    }
    let n = 0;
    for (let k = 0; k < a.length; k += 4) {
      if (off(k, k) && around.every(function (d) { return off(k, k + d); })) n++;
    }
    return n * 4 / a.length;
  };
  H.whole = function () { // this view, reached by a move and drawn whole
    const x = M.viewX, y = M.viewY;
    M.viewX += 3 / M.zoom; H.frame(false);
    M.viewX = x; M.viewY = y; H.frame(false);
    return H.pixels();
  };
  H.show = function (simple, zoom) {
    T.setEnabled(!simple);
    M.centerOn('ravenna', zoom, true);
    M.zoomedAt = 0;
    if (!simple) T.flush();
    FB.mapOverlays.finish();
    if (!simple) T.flush();
    M.render();
  };
}

test('a pan drawn from the kept ground shows what whole frames show', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(async function () {
    const M = FB.map, T = FB.mapTiles, H = window.groundCheck, g = M.groundStats, rows = [];
    const steps = [[40, 0], [0, 36], [-64, 25], [31, -80], [60, 40], [120, 90], [-7, 3]];
    M.request = function () {}; // the frames are drawn here alone
    for (const row of [[false, 7], [false, 14], [true, 1.2], [true, 7], [true, 14]]) {
      H.show(row[0], row[1]);
      const x = M.viewX, y = M.viewY, frames = [];
      async function pan(keep, each) {
        M.viewX = x; M.viewY = y; M.render();
        for (let i = 0; i < steps.length; i++) {
          M.panBy(steps[i][0], steps[i][1]); H.frame(keep); each(i);
          await new Promise(function (resolve) { setTimeout(resolve, 5); }); // what is painted between frames
        }
      }
      await pan(false, function () { frames.push(H.pixels()); });
      const before = [g.frames, g.whole, g.ahead];
      let most = 0;
      await pan(true, function (i) { most = Math.max(most, H.differing(H.pixels(), frames[i], true)); });
      rows.push({ view:row.join(' '), kept:g.frames - before[0], whole:g.whole - before[1], ahead:g.ahead - before[2], most:most,
        strokes:FB.mapOverlays.stats.strokes, margin:M.groundBytes() > M.canvas.width * M.canvas.height * 4, spare:T.capBytes() - T.usedBytes() });
    }
    return rows;
  });
  result.forEach(function (row) {
    expect(row.kept, row.view + ': frames from the kept ground').toBe(6);
    expect(row.whole, row.view + ': drawn whole once').toBe(1);
    expect(row.margin, row.view + ': the picture has a margin').toBe(true);
    expect(row.ahead, row.view + ': strips painted between frames').toBeGreaterThan(2);
    expect(row.most, row.view + ': largest share of differing pixels').toBeLessThan(0.004);
    expect(row.spare, row.view + ': bytes left under the cap').toBeGreaterThanOrEqual(0);
  });
  expect(result[1].strokes, 'strokes were part of the comparison').toBeGreaterThan(0);
});

test('changes between two frames of a pan reach the kept ground', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(function () {
    const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, H = window.groundCheck, d = FB.state.date;
    const season = d.season, owner = M.ownerOf, holder = M.holderOf;
    const changes = {
      'weather off':[function () { O.setWeatherOn(false); }, function () { O.setWeatherOn(true); }],
      'weather view':[function () { O.setView('weather'); }, function () { O.setView(null); }],
      'next season':[function () { d.season = (season + 1) % 4; }, function () { d.season = season; }],
      'new owner':[function () {
        M.ownerOf = function () { return 'player'; };
        M.holderOf = M.ownerOf;
        M.buildBase();
      }, function () { M.ownerOf = owner; M.holderOf = holder; M.buildBase(); }],
      'lost canvases':[function () {
        M.groundCanvases().forEach(function (canvas) { canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); });
        M.hilite.dispatchEvent(new Event('contextlost'));
      }, function () {}]
    };
    const rows = [];
    [[false, 8, ['weather off', 'new owner']], [false, 14, ['next season', 'new owner', 'lost canvases']],
      [true, 14, Object.keys(changes)]].forEach(function (view) {
      H.show(view[0], view[1]);
      view[2].forEach(function (name) {
        M.panBy(30, 20); H.frame(true);
        M.panBy(30, 20); H.frame(true);
        const old = H.pixels();
        changes[name][0]();
        O.frame(); O.finish();
        if (!view[0]) T.flush();
        M.panBy(-30, -20); H.frame(true); // the first view again, then the second
        M.panBy(30, 20); H.frame(true);
        const now = H.pixels(), whole = H.whole();
        rows.push({ name:name + (view[0] ? ' in Simple at ' : ' in Full at ') + view[1], off:H.differing(now, whole),
          changed:H.differing(old, whole) });
        changes[name][1]();
        O.frame(); O.finish();
        if (!view[0]) T.flush();
      });
    });
    return rows;
  });
  result.forEach(function (row) {
    expect(row.off, row.name + ': share of pixels still showing the old ground').toBeLessThan(0.004);
    if (!/^lost/.test(row.name)) expect(row.changed, row.name + ' changes the map').toBeGreaterThan(0.004);
  });
});

test('a resting view keeps its ground exactly and repaints what changed', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(function () {
    const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, H = window.groundCheck, g = M.groundStats;
    const d = FB.state.date, season = d.season, rows = [];
    function compare(name) {
      H.frame(true);
      const kept = H.pixels();
      H.frame(false);
      rows.push({ name:name, off:H.differing(kept, H.pixels()) });
      for (let i = 0; i < 2; i++) H.frame(true); // the kept ground again
    }
    [[false, 1.2], [false, 5], [false, 14], [true, 1.2], [true, 4], [true, 14]].forEach(function (view) {
      const name = (view[0] ? 'Simple at ' : 'Full at ') + view[1];
      H.show(view[0], view[1]);
      const before = [g.frames, g.whole];
      for (let i = 0; i < 4; i++) H.frame(true);
      rows.push({ name:name, kept:g.frames - before[0], whole:g.whole - before[1] });
      compare(name + ' unchanged');
      d.season = (season + 1) % 4;
      O.frame(); O.finish();
      if (!view[0]) T.flush();
      for (let i = 0; i < 12; i++) H.frame(true); // the changed tiles come in over a few frames
      compare(name + ' in another season');
      d.season = season;
      O.frame(); O.finish();
      if (!view[0]) T.flush();
    });
    return rows;
  });
  result.forEach(function (row) {
    if (row.off !== undefined) expect(row.off, row.name).toBeLessThan(0.0005);
    else {
      expect(row.kept, row.name + ': resting frames from the kept ground').toBeGreaterThan(1);
      expect(row.whole, row.name + ': drawn whole at most once').toBeLessThan(2);
    }
  });
});

test('a new season comes into a resting Full view without a frame drawn whole', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(function () {
    const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, H = window.groundCheck, g = M.groundStats;
    const d = FB.state.date, season = d.season;
    return [null, 'weather'].map(function (view) {
      O.setView(view);
      H.show(false, 14);
      for (let i = 0; i < 4; i++) H.frame(true);
      const old = H.pixels(), before = [g.frames, g.whole, T.stats.realmPaints];
      d.season = (season + 1) % 4;
      O.frame(); O.finish();
      for (let i = 0; i < 3; i++) H.frame(true); // the Weather view's tiles still have to be painted
      T.flush();
      for (let i = 0; i < 3; i++) H.frame(true);
      const kept = g.frames - before[0], whole = g.whole - before[1], tiles = T.stats.realmPaints - before[2], now = H.pixels();
      H.frame(false); // drawn whole at rest, as smooth as the kept picture
      const all = H.pixels();
      d.season = season;
      O.frame(); O.finish(); T.flush();
      return { view:view, kept:kept, whole:whole, tiles:tiles, changed:H.differing(old, all) > 0.004, off:H.differing(now, all) };
    });
  });
  result.forEach(function (row) {
    expect([row.kept, row.whole, row.changed], (row.view || 'realm') + ' view').toEqual([6, 0, true]);
    // the wash lies over the tiles; only the county colors of the Weather view are in them
    expect(row.tiles > 0, (row.view || 'realm') + ' view paints tiles again').toBe(row.view === 'weather');
    expect(row.off, (row.view || 'realm') + ' view in the new season').toBeLessThan(0.0005);
  });
});

test('a ground is painted in tasks between frames drawn directly', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(async function () {
    const M = FB.map, H = window.groundCheck, g = M.groundStats, rows = [];
    M.request = function () {};
    M.finishGround = function () {}; // the tasks alone
    for (const simple of [false, true]) {
      H.show(simple, 14);
      M.panBy(6, 4);
      const before = [g.frames, g.whole];
      H.frame(true);
      const first = g.frames - before[0], at = g.whole - before[1];
      let frames = 1;
      for (; frames < 200 && g.frames === before[0]; frames++) {
        await new Promise(function (resolve) { setTimeout(resolve, 5); });
        M.panBy(2, 1); H.frame(true);
      }
      const kept = H.pixels();
      rows.push({ first:first, at:at, frames:g.frames - before[0], whole:g.whole - before[1], off:H.differing(kept, H.whole(), true) });
    }
    return rows;
  });
  result.forEach(function (row) {
    expect([row.first, row.at], 'the first frame waits for no picture').toEqual([0, 0]);
    expect([row.frames, row.whole], 'a later one is drawn from it').toEqual([1, 1]);
    expect(row.off).toBeLessThan(0.004);
  });
});

test('counties that change hands show at once in the Simple picture', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(function () {
    const M = FB.map, O = FB.mapOverlays, H = window.groundCheck, owner = M.ownerOf, holder = M.holderOf;
    const center = FB.world.byId.ravenna, painted = O.basePainted, rows = [];
    let cells = 0, parts = true;
    O.basePainted = function (rects) {
      if (rects) rects.forEach(function (q) { cells += q[2] * q[3]; }); else parts = false;
      painted(rects);
    };
    [1.2, 14].forEach(function (zoom) {
      [false, true].forEach(function (many) {
        H.show(true, zoom);
        H.frame(false);
        const old = H.pixels(), copies = O.stats.backdrops;
        let reach = 0;
        const taken = function (id) {
          const p = FB.world.byId[id];
          return id === 'ravenna' || (!!p && Math.hypot(p.cx - center.cx, p.cy - center.cy) < reach);
        };
        M.ownerOf = function (id) { return taken(id) ? 'player' : owner(id); };
        M.holderOf = function (id) { return taken(id) ? 'player' : holder(id); };
        cells = 0; parts = true;
        M.buildBase();
        // more and more counties, until they are more than a frame paints into the copy
        while (many && parts && cells < 300000 && reach < 1000) { reach += 40; M.buildBase(); }
        const inParts = parts;
        H.frame(false);
        const first = H.pixels(), waited = O.stats.backdrops === copies, pending = O.pending();
        M.render(); // outside an animation frame the copy is brought up to date
        const done = H.pixels(), copied = O.stats.backdrops - copies;
        O.finish();
        M.forgetPainted(); M.buildBase(); M.render(); // the same picture painted whole
        const whole = H.pixels();
        M.ownerOf = owner; M.holderOf = holder;
        M.buildBase(); M.render();
        rows.push({ few:!many, parts:inParts, waited:waited, pending:pending, copied:copied, changed:H.differing(old, done) > 0,
          off:H.differing(first, done), whole:H.differing(first, whole) });
      });
    });
    O.basePainted = painted;
    return rows;
  });
  result.forEach(function (row) {
    // a few counties are painted into the copy by the frame that shows them, and nothing is left to do
    expect(row).toEqual({ few:row.few, parts:true, waited:!row.few, pending:!row.few, copied:1, changed:true,
      off:expect.any(Number), whole:expect.any(Number) });
    expect(row.off).toBeLessThan(0.0005);
    expect(row.whole).toBeLessThan(0.0005);
  });
});

test('county colors painted in steps are the colors painted at once', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  const result = await page.evaluate(function () {
    const M = FB.map, colorOf = M.colorOf, W = FB.world.W, H = FB.world.H, out = [];
    FB.game.setPaused(true);
    FB.mapTiles.setEnabled(false);
    M.render();
    function images() {
      return [M.baseCtx, M.baseFlatCtx].map(function (c) { return new Uint32Array(c.getImageData(0, 0, W, H).data.buffer); });
    }
    function differing(a, b) {
      let n = 0;
      a.forEach(function (image, i) { for (let k = 0; k < image.length; k++) if (image[k] !== b[i][k]) n++; });
      return n;
    }
    function inSteps(name) {
      const old = images(), steps = M.recolorSteps();
      let count = 0;
      while (steps.length) { steps.shift()(); count++; }
      const now = images();
      M.forgetPainted();
      M.buildBase();
      out.push({ name:name, steps:count, changed:differing(old, now), off:differing(now, images()) });
    }
    M.colorOf = function () { return '#2060a0'; };
    inSteps('every realm');
    M.colorOf = function (id) { return id === 'player' || id === M.ownerOf('ravenna') ? '#a02060' : '#2060a0'; };
    inSteps('one realm');
    // painted from elsewhere between two steps: the rest is dropped
    M.colorOf = colorOf;
    const steps = M.recolorSteps();
    steps.shift()();
    M.forgetPainted();
    M.buildBase();
    const whole = images();
    let count = 0;
    while (steps.length) { steps.shift()(); count++; }
    out.push({ name:'overtaken', steps:count, off:differing(whole, images()) });
    return out;
  });
  expect(result.map(function (row) { return row.off; })).toEqual([0, 0, 0]);
  expect(result[0].steps).toBeGreaterThan(3);
  expect(result[0].changed).toBeGreaterThan(result[1].changed);
  expect(result[1].changed).toBeGreaterThan(0);
  expect(result[2].steps).toBe(1);
});

test('the kept ground follows a pan in whole pixels and a rest is drawn exactly', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(async function () {
    const M = FB.map, H = window.groundCheck, g = M.groundStats;
    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    H.show(true, 14);
    const bytes = FB.mapTiles.retainedBytes(), before = g.frames;
    for (let i = 0; i < 5; i++) { M.panBy(10.3, 4.4); H.frame(true); }
    const moving = H.pixels(), kept = g.frames - before;
    await wait(600);
    const rest = H.pixels();
    M.render();
    return { kept:kept, grown:FB.mapTiles.retainedBytes() - bytes, moving:H.differing(moving, H.pixels()), rest:H.differing(rest, H.pixels()) };
  });
  expect(result.kept).toBe(4);
  expect(result.grown, 'the margin is given back with the kept ground').toBe(0);
  expect(result.rest).toBe(0);
  expect(result.moving, 'between pixels the picture is off by less than one').toBeLessThan(0.2);
});

test('a repaint of the resting ground is pending until it is painted', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(async function () {
    const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, H = window.groundCheck, g = M.groundStats, rows = [];
    const finish = M.finishGround, d = FB.state.date;
    function note(name) { rows.push([name, M.groundPending()]); }
    H.show(false, 14);
    for (let i = 0; i < 4; i++) H.frame(true);
    note('at rest');
    M.request = function () {};
    M.finishGround = function () {}; // the tasks alone
    d.season = (d.season + 1) % 4;
    O.frame(); O.finish(); T.flush();
    const before = g.late;
    H.frame(true);
    note('the frame of the new season');
    for (let i = 0; i < 400 && M.groundPending(); i++) await new Promise(function (resolve) { setTimeout(resolve, 5); });
    note('after its tasks');
    const late = g.late - before;
    H.frame(true);
    const kept = H.pixels();
    H.frame(false);
    const off = H.differing(kept, H.pixels());
    M.panBy(6, 4); H.frame(false); H.frame(true); H.frame(true); H.frame(true);
    note('a new picture');
    finish();
    note('finished');
    return { rows:rows, late:late, off:off };
  });
  expect(result.rows).toEqual([['at rest', false], ['the frame of the new season', true], ['after its tasks', false],
    ['a new picture', true], ['finished', false]]);
  expect(result.late).toBeGreaterThan(0);
  expect(result.off).toBeLessThan(0.0005);
});

/* The memory cap of a dense phone holds the tiles of the view and around it, or
   the margin of a pan. Frames, tasks and rests come here as in play. */
test.describe('on a phone short of memory', function () {
  test.use({ viewport:{ width:390, height:844 }, deviceScaleFactor:3, hasTouch:true });

  test('Simple keeps a ground at close zoom only', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(prepare);
    const result = await page.evaluate(function () {
      const M = FB.map, H = window.groundCheck, g = M.groundStats;
      M.request = function () {}; // the frames are drawn here alone
      return [1.2, 4, 14].map(function (zoom) {
        H.show(true, zoom);
        const before = g.frames;
        let bytes = 0;
        for (let i = 0; i < 5; i++) { M.panBy(12, 6); H.frame(true); bytes = Math.max(bytes, M.groundBytes()); }
        const moving = g.frames - before;
        for (let i = 0; i < 5; i++) { H.frame(true); bytes = Math.max(bytes, M.groundBytes()); }
        return { zoom:zoom, moving:moving > 0, resting:g.frames - before > moving, bytes:bytes > 0 };
      });
    });
    expect(result).toEqual([{ zoom:1.2, moving:false, resting:false, bytes:false },
      { zoom:4, moving:false, resting:false, bytes:false }, { zoom:14, moving:true, resting:true, bytes:true }]);
  });

  test('Full holds the weather in its tiles, and a new season lays it into them again', async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    await page.evaluate(prepare);
    const result = await page.evaluate(function () {
      const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, H = window.groundCheck, d = FB.state.date, season = d.season;
      M.request = function () {}; // the frames are drawn here alone
      H.show(false, 4);
      const ground = T.stats.groundPaints, realm = T.stats.realmPaints;
      let most = 0;
      for (let i = 1; i <= 4; i++) {
        d.season = (season + i) % 4;
        O.frame(); O.finish(); T.flush();
        H.frame(true); H.frame(true); H.frame(true);
        const kept = H.pixels();
        H.frame(false);
        most = Math.max(most, H.differing(kept, H.pixels()));
      }
      return { tiled:T.active(), carries:T.carriesWash(), ground:T.stats.groundPaints - ground,
        relaid:T.stats.realmPaints > realm, off:most };
    });
    expect(result).toEqual({ tiled:true, carries:true, ground:0, relaid:true, off:expect.any(Number) });
    expect(result.off).toBeLessThan(0.0005);
  });

  test('a pan that came to rest gives its margin back, and a conquest then paints no ground again',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      const result = await page.evaluate(async function () {
        const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, s = FB.state, w = FB.world, out = { pans:[], changes:[] };
        function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
        // nothing under way for a while, without asking for a frame
        async function quiet() {
          const t0 = performance.now();
          let since = t0;
          while (performance.now() - since < 500 && performance.now() - t0 < 12000) {
            await new Promise(function (resolve) { setTimeout(resolve, 20); });
            if (M._raf || !T.idle() || O.pending() || M.groundPending()) since = performance.now();
          }
          return performance.now() - since >= 500;
        }
        function now() {
          return { tiles:T.tileCount(), ground:T.stats.groundPaints, evictions:T.stats.evictions, sheet:M.groundBytes(),
            within:T.retainedBytes() <= T.capBytes() };
        }
        FB.game.setPaused(true);
        T.setEnabled(true);
        M.centerOn('ravenna', 4, true);
        M.request(); await frame();
        out.settled = [await quiet()];
        out.screen = M.canvas.width * M.canvas.height * 4;
        out.start = now();
        // a short pan over the same tiles, and one on to others
        for (const step of [12, 60]) {
          const before = now();
          let sheet = 0;
          // there and back, so that the same tiles are wanted again
          for (let i = 0; i < 24; i++) {
            M.panBy(i < 12 ? step : -step, 0);
            await frame();
            await new Promise(function (resolve) { setTimeout(resolve, 0); });
            sheet = Math.max(sheet, M.groundBytes());
          }
          out.settled.push(await quiet());
          const after = now();
          out.pans.push({ sheet:sheet, dropped:after.evictions - before.evictions, painted:after.ground - before.ground, after:after });
        }
        const from = s.owner.ravenna, c = w.byId.ravenna;
        const moved = w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id] === from; })
          .sort(function (a, b) { return Math.hypot(a.cx - c.cx, a.cy - c.cy) - Math.hypot(b.cx - c.cx, b.cy - c.cy); })
          .slice(0, 12).map(function (p) { return p.id; });
        const other = Object.keys(s.realms).sort().find(function (id) {
          return id !== from && s.realms[id].alive && w.provs.some(function (p) { return s.owner[p.id] === id; });
        });
        for (const owner of [other, from]) {
          const before = now(), realm = T.stats.realmPaints;
          moved.forEach(function (id) { s.owner[id] = owner; });
          FB.ui.mapDirty();
          out.settled.push(await quiet());
          const after = now();
          out.changes.push({ dropped:after.evictions - before.evictions, painted:after.ground - before.ground,
            realm:T.stats.realmPaints - realm, after:after });
        }
        return out;
      });
      const seen = JSON.stringify(result);
      expect(result.settled, seen).toEqual([true, true, true, true, true]);
      expect(result.start.within, seen).toBe(true);
      expect(result.start.sheet, seen).toBeLessThanOrEqual(result.screen);
      result.pans.forEach(function (pan) {
        expect(pan.sheet, 'the pan had its margin ' + seen).toBeGreaterThan(result.screen);
        expect(pan.after.sheet, 'at rest the margin is given back ' + seen).toBeLessThanOrEqual(result.screen);
        expect(pan.after.tiles, 'with all the tiles around the view ' + seen).toBeGreaterThanOrEqual(result.start.tiles);
        expect(pan.after.within, seen).toBe(true);
      });
      expect([result.pans[0].dropped, result.pans[0].painted], 'a short pan costs no tile ' + seen).toEqual([0, 0]);
      result.changes.forEach(function (change) {
        expect([change.dropped, change.painted], 'a conquest drops no tile and paints no ground ' + seen).toEqual([0, 0]);
        expect(change.realm, seen).toBeGreaterThan(0);
        expect(change.after.sheet, seen).toBeLessThanOrEqual(result.screen);
      });
    });
});
