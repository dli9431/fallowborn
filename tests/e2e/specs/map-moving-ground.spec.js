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
  };
  H.pixels = function () { return ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data; };
  // the share of pixels that differ by more than the rounding of one blend
  H.differing = function (a, b) {
    let n = 0;
    for (let k = 0; k < a.length; k += 4) {
      if (Math.abs(a[k] - b[k]) > 12 || Math.abs(a[k + 1] - b[k + 1]) > 12 || Math.abs(a[k + 2] - b[k + 2]) > 12) n++;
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
  const result = await page.evaluate(function () {
    const M = FB.map, H = window.groundCheck, g = M.groundStats;
    const steps = [[40, 0], [0, 36], [-64, 25], [31, -80], [120, 90], [-7, 3]];
    return [[false, 1.2], [false, 5], [false, 7], [false, 14], [true, 7], [true, 14]].map(function (row) {
      H.show(row[0], row[1]);
      const x = M.viewX, y = M.viewY, frames = [];
      function pan(keep, each) {
        M.viewX = x; M.viewY = y; M.render();
        steps.forEach(function (step, i) { M.panBy(step[0], step[1]); H.frame(keep); each(i); });
      }
      pan(false, function () { frames.push(H.pixels()); });
      const before = [g.frames, g.whole];
      let most = 0;
      pan(true, function (i) { most = Math.max(most, H.differing(H.pixels(), frames[i])); });
      return { view:row.join(' '), kept:g.frames - before[0], whole:g.whole - before[1], most:most,
        strokes:FB.mapOverlays.stats.strokes, shared:M.countyBorderCanvas.width === M.canvas.width };
    });
  });
  result.forEach(function (row) {
    expect(row.kept, row.view + ': frames from the kept ground').toBe(6);
    expect(row.whole, row.view + ': drawn whole once').toBe(1);
    expect(row.most, row.view + ': largest share of differing pixels').toBeLessThan(0.004);
    expect(row.shared).toBe(true);
  });
  expect(result[3].strokes, 'strokes were part of the comparison').toBeGreaterThan(0);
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
        const c = M.countyBorderCanvas.getContext('2d');
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, c.canvas.width, c.canvas.height);
        M.hilite.dispatchEvent(new Event('contextlost'));
      }, function () {}]
    };
    const rows = [];
    [[false, 5, ['weather off', 'new owner']], [false, 14, ['next season', 'new owner', 'lost canvases']],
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

test('the kept ground follows a pan in whole pixels and a rest is drawn exactly', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  await page.evaluate(prepare);
  const result = await page.evaluate(async function () {
    const M = FB.map, H = window.groundCheck, g = M.groundStats;
    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    H.show(true, 14);
    const bytes = FB.mapTiles.retainedBytes(), before = g.frames;
    for (let i = 0; i < 5; i++) { M.panBy(10.3, 4.4); H.frame(true); }
    const moving = H.pixels(), panBytes = FB.mapTiles.retainedBytes(), kept = g.frames - before;
    await wait(600);
    const rest = H.pixels();
    M.render();
    return { kept:kept, grown:panBytes - bytes, moving:H.differing(moving, H.pixels()), rest:H.differing(rest, H.pixels()) };
  });
  expect(result.kept).toBe(5);
  expect(result.grown, 'no canvas beyond the border picture').toBe(0);
  expect(result.rest).toBe(0);
  expect(result.moving, 'between pixels the picture is off by less than one').toBeLessThan(0.2);
});
