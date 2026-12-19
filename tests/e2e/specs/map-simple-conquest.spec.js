'use strict';
const fs = require('fs');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/map_tiles.js', 'js/map_labels.js', 'js/ui_misc.js',
  'data/map_look.js', 'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
/* Every case opens its own fresh campaign. */
test.describe.configure({ mode:'parallel' });
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, summarize } = require('../support/game/map-performance');

/* Ownership changes on the map without tiles (js/mapview.js, FB.map.buildBase),
   the renderer behind the plain map and every fallback. */
test.skip(function ({ browserName }) { return browserName !== 'chromium'; },
  'The map timings are measured in Chromium.');

const CENTER = 'ravenna', COUNTIES = 12, SETTLE_MS = 300;

/* Runs in the page. Every step changes owners, asks for the map refresh the
   game uses (FB.ui.mapDirty) and follows it through the rebuild and the first
   frame drawn after it. The steps, by kind:
     redraw     a frame alone, no refresh (what a frame costs by itself)
     first      the first conquest of the session
     later      the same counties conquered again
     restore    the counties given back to their first owner and holders
     noop       a refresh with nothing changed
     scattered  as many counties spread over the whole world
     selected   the first counties again, with the center county selected
     large      every second county of the world
   No pixel is read back before the last timed step. */
async function simpleConquestInPage(input) {
  const M = FB.map, UI = FB.ui, s = FB.state, w = FB.world;
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  function round(value) { return Math.round(value * 100) / 100; }
  const supported = !!(window.PerformanceObserver && PerformanceObserver.supportedEntryTypes &&
    PerformanceObserver.supportedEntryTypes.indexOf('longtask') >= 0);
  const entries = [];
  function keep(entry) { entries.push({ at:entry.startTime, ms:entry.duration }); }
  let observer = null;
  if (supported) {
    observer = new PerformanceObserver(function (list) { list.getEntries().forEach(keep); });
    observer.observe({ type:'longtask' });
  }
  const builds = [], renders = [];
  const originalRender = M.render, originalBuild = M.buildBase;
  function timed(original, log) {
    return function () {
      const t0 = performance.now();
      try { return original.apply(this, arguments); }
      finally { log.push({ at:t0, ms:performance.now() - t0 }); }
    };
  }
  M.render = timed(originalRender, renders);
  M.buildBase = timed(originalBuild, builds);
  const out = { supported:supported, steps:[] };

  const land = w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id]; });
  const from = s.owner[input.center], c = w.byId[input.center];
  const near = land.filter(function (p) { return s.owner[p.id] === from; }).sort(function (a, b) {
    return Math.hypot(a.cx - c.cx, a.cy - c.cy) - Math.hypot(b.cx - c.cx, b.cy - c.cy);
  }).slice(0, input.counties).map(function (p) { return p.id; });
  const other = Object.keys(s.realms).sort().find(function (id) {
    return id !== from && id !== 'player' && s.realms[id].alive && s.realms[id].color !== s.realms[from].color &&
      land.some(function (p) { return s.owner[p.id] === id; });
  });
  if (near.length !== input.counties || !other) throw new Error('No staged ownership change is available');
  const open = land.filter(function (p) { return s.owner[p.id] !== other; });
  const scattered = [];
  for (let i = 0; i < input.counties; i++) scattered.push(open[Math.floor((i + 0.5) * open.length / input.counties)].id);
  const large = open.filter(function (p, i) { return i % 2 === 0; }).map(function (p) { return p.id; });
  const owner = {}, holder = {};
  land.forEach(function (p) { owner[p.id] = s.owner[p.id]; holder[p.id] = s.holder ? s.holder[p.id] : undefined; });
  function give(ids) { ids.forEach(function (id) { s.owner[id] = other; if (s.holder) s.holder[id] = other; }); }
  function back(ids) { ids.forEach(function (id) { s.owner[id] = owner[id]; if (s.holder) s.holder[id] = holder[id]; }); }
  function table() {
    const keys = M.ownerHolderKeys();
    return keys[0].map(function (own, i) { return own + '|' + keys[1][i]; });
  }

  async function step(kind, ids, act) {
    const before = table();
    if (act) act(ids);
    const mark = { builds:builds.length, renders:renders.length };
    const start = performance.now();
    if (kind === 'redraw') M.request(); else UI.mapDirty();
    let drawn = null;
    while (performance.now() - start < 15000) {
      await frame();
      if (kind !== 'redraw' && builds.length === mark.builds) continue;
      const since = kind === 'redraw' ? start : builds[mark.builds].at;
      drawn = renders.slice(mark.renders).find(function (r) { return r.at >= since; }) || null;
      if (drawn) break;
    }
    const end = performance.now();
    // the label search and the long task entries follow the frame
    await sleep(input.settleMs);
    const after = table();
    out.steps.push({ kind:kind, start:start, end:end, until:performance.now(),
      builds:builds.length - mark.builds,
      buildMs:builds.length > mark.builds ? round(builds[mark.builds].ms) : null,
      firstFrameMs:drawn ? round(drawn.ms) : null, shownMs:round(end - start),
      asked:ids.length, changed:after.filter(function (key, i) { return key !== before[i]; }).length });
  }

  try {
    FB.game.setPaused(true);
    if (FB.mapTiles && FB.mapTiles.active()) throw new Error('Map tiles are on');
    if (input.zoom === null) { M.fitView(); M.request(); } else M.centerOn(input.center, input.zoom, true);
    await frame(); await frame(); await sleep(600);
    for (let i = 0; i < 3; i++) await step('redraw', [], null);
    for (let i = 0; i < 4; i++) {
      await step(i ? 'later' : 'first', near, give);
      await step('restore', near, back);
    }
    for (let i = 0; i < 3; i++) await step('noop', [], null);
    for (let i = 0; i < 2; i++) {
      await step('scattered', scattered, give);
      await step('scattered', scattered, back);
    }
    M.selected = input.center;
    await step('settle', [], null);
    await step('selected', near, give);
    await step('selected', near, back);
    M.selected = null;
    await step('settle', [], null);
    await step('large', large, give);
    await step('large', large, back);
    await sleep(200);
    if (observer) { observer.takeRecords().forEach(keep); observer.disconnect(); observer = null; }
    out.steps.forEach(function (row) {
      row.longTasks = entries.filter(function (e) { return e.at >= row.start - 1 && e.at < row.until; }).map(function (e) {
        const over = function (list) {
          return list.some(function (r) { return r.at < e.at + e.ms && r.at + r.ms > e.at; });
        };
        return { ms:round(e.ms), after:round(e.at - row.start), build:over(builds), render:over(renders) };
      });
    });
    // after the timing: the conquest is really on both images
    give(near); UI.mapDirty(); await frame(); await frame();
    const look = FB.mapLook.current(true), L = M.countyLayers(M.ownerHolderKeys()[0], look);
    out.pixels = near.map(function (id) {
      const p = w.byId[id], i = p.idx, x = Math.round(p.cx), y = Math.round(p.cy);
      if (w.grid[y * w.W + x] !== i + 1) return null;
      const flat = FB.mix(L.realms[i], L.tints[i], 1 - L.weights[i]);
      const got = M.baseFlatCtx.getImageData(x, y, 1, 1).data;
      return { id:id, expected:flat, got:[got[0], got[1], got[2]] };
    }).filter(Boolean);
    back(near); UI.mapDirty(); await frame(); await frame();
    out.staged = { from:from, to:other, fromColor:s.realms[from].color, toColor:s.realms[other].color,
      near:near, scattered:scattered, large:large.length, land:land.length };
    out.retainedBytes = [M.canvas, M.base, M.baseFlat, M.hilite, M.countyBorderCache && M.countyBorderCache.canvas]
      .reduce(function (total, canvas) { return total + (canvas ? canvas.width * canvas.height * 4 : 0); }, 0);
    out.view = { dpr:M.dpr, canvasWidth:M.canvas.width, canvasHeight:M.canvas.height, zoom:round(M.zoom) };
  } finally {
    if (observer) observer.disconnect();
    land.forEach(function (p) { s.owner[p.id] = owner[p.id]; if (s.holder) s.holder[p.id] = holder[p.id]; });
    M.render = originalRender; M.buildBase = originalBuild;
  }
  return out;
}

const KINDS = ['redraw', 'first', 'later', 'restore', 'noop', 'scattered', 'selected', 'large'];

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' ' + profile.width + ' by ' + profile.height + ' at ratio ' + profile.ratio +
    ', map tiles off', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    /* Records numbers and never a speed: the assertions check that every
       staged county changed at every step, so no rebuild timed here is an
       empty one. Every sample is attached and logged as one line. */
    Object.keys(ZOOMS).forEach(function (zoomKey) {
      test('records ownership changes at ' + zoomKey + ' zoom, CPU throttled ' + CPU_THROTTLE + 'x',
        async function ({ page }, testInfo) {
          await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
          let raw;
          try {
            raw = await page.evaluate(simpleConquestInPage, { zoom:ZOOMS[zoomKey].zoom, center:CENTER,
              counties:COUNTIES, settleMs:SETTLE_MS });
          } finally {
            await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
            await cdp.detach();
          }
          const digest = { profile:profileKey, zoom:zoomKey, cpuThrottle:CPU_THROTTLE, view:raw.view,
            retainedBytes:raw.retainedBytes, from:raw.staged.from, to:raw.staged.to, kinds:{} };
          KINDS.forEach(function (kind) {
            const rows = raw.steps.filter(function (row) { return row.kind === kind; });
            const values = function (key) { return rows.map(function (row) { return row[key]; }); };
            digest.kinds[kind] = { buildMs:values('buildMs'), firstFrameMs:values('firstFrameMs'),
              changed:values('changed'),
              build:kind === 'redraw' ? null : summarize(values('buildMs')),
              longTasks:rows.map(function (row) {
                return row.longTasks.map(function (t) {
                  return t.ms + (t.build ? ' build' : '') + (t.render ? ' render' : '');
                });
              }) };
          });
          const name = 'map-simple-conquest-' + profileKey + '-' + zoomKey + '.json', file = testInfo.outputPath(name);
          fs.writeFileSync(file, JSON.stringify({ digest:digest, raw:raw }, null, 2));
          await testInfo.attach(name, { contentType:'application/json', path:file });
          console.log('map-simple-conquest ' + JSON.stringify(digest));

          expect(raw.supported, 'long task observer').toBe(true);
          expect(raw.staged.fromColor).not.toBe(raw.staged.toColor);
          raw.steps.forEach(function (row, i) {
            const name = 'step ' + i + ' ' + row.kind;
            expect(row.firstFrameMs, name + ' was drawn').not.toBeNull();
            expect(row.builds, name + ' rebuilds').toBe(row.kind === 'redraw' ? 0 : 1);
            expect(row.changed, name + ' changed every staged county').toBe(row.asked);
          });
          expect(raw.pixels.length).toBeGreaterThan(0);
          // a river may run over a county's center
          const shown = raw.pixels.filter(function (p) { return p.got.join() === p.expected.join(); });
          expect(shown.length * 2, 'counties showing the new color, of ' + raw.pixels.length)
            .toBeGreaterThan(raw.pixels.length);
        });
    });
  });
});
