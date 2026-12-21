'use strict';
const fs = require('fs');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
// js/map_overlays.js is left out: a baseline from before weather lacks it
dependsOnRuntime(__filename, ['js/mapview.js', 'js/map_tiles.js']);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { CAMPAIGN_CODE, ZOOMS, CPU_THROTTLE } = require('../support/game/map-performance');

/* Opt-in diagnostic (FB_MAP_STEPS=1), never acceptance evidence: where the
   time of a pan, a tap and an ownership change goes on a phone, with and
   without a selected county. A revision with weather on the map runs four ways
   in one campaign, there and back: as it is (A), without the kept ground (G),
   without weather (W) and without either (N). One from before runs as it is.
   Every step lists the self time of each part of the map's work, the work done
   in timers beside the frames, and what the map still had to do before it. */
test.skip(process.env.FB_MAP_STEPS !== '1', 'Set FB_MAP_STEPS=1 to follow single steps of the map.');
test.use({ viewport:{ width:393, height:790 }, deviceScaleFactor:2.75, hasTouch:true });

/* Runs in the page. */
async function followSteps(input) {
  const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, s = FB.state, w = FB.world;
  const clock = function () { return performance.now(); };
  const round = function (value) { return Math.round(value * 100) / 100; };
  const frame = function () { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); };
  const plainTimeout = window.setTimeout.bind(window);
  const sleep = function (ms) { return new Promise(function (resolve) { plainTimeout(resolve, ms); }); };
  let own = {}, calls = {};
  const stack = [];
  function timed(name, act, self, args) {
    const row = { from:clock(), inner:0 };
    stack.push(row);
    try { return act.apply(self, args); } finally {
      const ms = clock() - row.from;
      stack.pop();
      own[name] = (own[name] || 0) + ms - row.inner;
      calls[name] = (calls[name] || 0) + 1;
      if (stack.length) stack[stack.length - 1].inner += ms;
    }
  }
  function wrap(target, method, name) {
    const act = target && target[method];
    if (typeof act === 'function') target[method] = function () { return timed(name, act, this, arguments); };
  }
  wrap(M, 'render', 'frame'); wrap(M, 'select', 'select'); wrap(M, 'buildBase', 'buildBase');
  wrap(T, 'draw', 'tiles'); wrap(T, 'drawPart', 'tilePart'); wrap(T, 'changedBoxes', 'tileChanges');
  wrap(O, 'frame', 'season'); wrap(O, 'backdrop', 'washed'); wrap(O, 'patch', 'washPatch'); wrap(O, 'under', 'strokes');
  wrap(O, 'placeIcons', 'placeIcons'); wrap(O, 'over', 'signs'); wrap(M, 'settleCanvas', 'settleCanvas');
  wrap(FB.mapLabels, 'draw', 'labels'); wrap(FB, 'renderArmies', 'armies');
  // the map's own tasks between frames: tiles, weather, the kept ground
  window.setTimeout = function (act, ms) {
    if (typeof act !== 'function') return plainTimeout.apply(null, arguments);
    const args = Array.prototype.slice.call(arguments, 2);
    return plainTimeout(function () { timed('timers', act, null, args); }, ms);
  };
  const pending = function () {
    const list = [];
    if (T.active() && !T.idle()) list.push('tiles');
    if (O && O.pending()) list.push('weather');
    if (M.groundPending && M.groundPending()) list.push('ground');
    return list.join(' ');
  };
  const unsettled = [];
  // as the phone page waits, but for a fixed time in all, so that each step begins alike
  async function rest(label) {
    M.request();
    const from = clock();
    await frame();
    const first = pending();
    let waited = 0;
    while (pending() && clock() - from < 20000) await sleep(10);
    waited = clock() - from;
    if (pending()) unsettled.push(label + ': ' + pending());
    await sleep(Math.max(0, 200 - waited));
    return { waited:round(waited), pending:first };
  }
  const land = w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id]; });
  const owned = function (id) { return land.filter(function (p) { return s.owner[p.id] === id; }); };
  const home = s.owner[input.center], realms = Object.keys(s.realms).sort().filter(function (id) {
    return s.realms[id].alive && id !== home && id !== 'player' && owned(id).length;
  });
  const other = realms[0], groupOf = FB.ui._shared.mapGroupOf;
  const large = realms.reduce(function (best, id) { return owned(id).length > owned(best).length ? id : best; }, other);
  const ids = function (list) { return list.slice(0, 12).map(function (p) { return p.id; }); };
  const inside = ids(owned(home)), away = ids(land.filter(function (p) {
    return [home, other, 'player'].indexOf(s.owner[p.id]) < 0;
  }));
  const taps = [input.center, owned(large)[0].id], owner = Object.assign({}, s.owner), holder = Object.assign({}, s.holder);
  function change(set, i) {
    set.forEach(function (id) {
      s.owner[id] = i % 2 ? owner[id] : other;
      if (s.holder) s.holder[id] = i % 2 ? holder[id] : other;
    });
    FB.ui.mapDirty();
  }
  function camera() {
    if (input.zoom === null) M.fitView(); else M.centerOn(input.center, input.zoom, true);
  }
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
  const pan = function (i) { M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step)); };
  const ways = O ? ['A', 'G', 'W', 'N', 'N', 'W', 'G', 'A'] : ['A', 'A', 'A', 'A'];
  FB.game.setPaused(true);
  if (FB.selectArmy) FB.selectArmy(null);
  T.setEnabled(input.tiles);
  const rows = [];
  async function series(way, action, count, frames, paced, act) {
    camera();
    await rest(way + ' ' + action);
    const out = { way:way, action:action, steps:[] };
    let last = await frame();
    for (let i = 0; i < count; i++) {
      let before = null;
      if (paced && i) { before = await rest(way + ' ' + action); last = await frame(); }
      own = {}; calls = {};
      act(i);
      let now = last;
      for (let n = 0; n < frames; n++) now = await frame();
      const parts = {};
      Object.keys(own).forEach(function (key) { parts[key] = [round(own[key]), calls[key]]; });
      out.steps.push({ ms:round(now - last), parts:parts, before:before, ground:M.groundBytes ? M.groundBytes() : 0 });
      last = now;
    }
    out.evictions = T.stats.evictions;
    rows.push(out);
  }
  for (const way of ways) {
    if (O) { M.keepGround = way === 'A' || way === 'W'; O.setWeatherOn(way === 'A' || way === 'G'); }
    M.select(null);
    await series(way, 'pan', 30, 1, false, pan);
    await series(way, 'change', 6, 3, true, function (i) { change(inside, i); });
    await series(way, 'rapid', 8, 2, false, function (i) { change(inside, i); });
    await series(way, 'tap', 8, 2, true, function (i) { M.select(taps[i % 2], groupOf); });
    M.select(input.center, groupOf);
    await series(way, 'pan selected', 30, 1, false, pan);
    await series(way, 'change selected', 6, 3, true, function (i) { change(inside, i); });
    await series(way, 'rapid selected', 8, 2, false, function (i) { change(away, i); });
  }
  return { rows:rows, unsettled:unsettled, canvas:[M.canvas.width, M.canvas.height], zoom:M.zoom, tiles:T.active(),
    weather:!!O, used:T.usedBytes(), cap:T.capBytes(), restored:land.every(function (p) { return s.owner[p.id] === owner[p.id]; }) };
}

['simple', 'full'].forEach(function (detail) {
  Object.keys(ZOOMS).forEach(function (zoomKey) {
    test('map steps on a phone, ' + detail + ' map at ' + zoomKey + ' zoom', async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'Measured in Chromium.');
      test.setTimeout(330000);
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      const cdp = await page.context().newCDPSession(page);
      let report;
      try {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
        report = await page.evaluate(followSteps, { tiles:detail === 'full', zoom:ZOOMS[zoomKey].zoom, center:'ravenna' });
      } finally {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 }).catch(function () {});
        await cdp.detach().catch(function () {});
      }
      fs.writeFileSync(testInfo.outputPath('map-steps-' + detail + '-' + zoomKey + '.json'), JSON.stringify(report));
      expect(report.tiles).toBe(detail === 'full');
      expect(report.restored, 'the owners are as before').toBe(true);
      expect(report.unsettled, 'the map finished before each step').toEqual([]);
      expect(report.rows.length).toBe(report.weather ? 56 : 28);
    });
  });
});
