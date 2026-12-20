'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/ui_misc.js', 'js/main.js', 'js/world.js', 'js/siteart.js',
  'js/armies.js',
  'data/map_look.js',
  'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js',
  'js/map_labels.js',
  'js/map_tiles.js',
  'js/map_paint.js',
  'js/map_overlays.js', 'js/map_icons.js', 'data/map_overlays.js'
]);
const { test, expect } = require('../support/fixture');
/* Every case opens its own fresh campaign, so the cases may run in separate
   shards. An ordinary run gives each shard two workers, so two cases can
   share a runner's CPU and their timings are not acceptance evidence. Speed
   is measured with one worker per runner: tests.yml mode=map-pairs, which
   alternates two revisions on one runner, or workers=1. */
test.describe.configure({ mode:'parallel' });
const { startHistoricalGame } = require('../support/game/historical-start');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, measureMap, buildReport, assertRecorded, measureOverlays } =
  require('../support/game/map-performance');
const { measureLabels, buildLabelReport, assertLabelsRecorded } = require('../support/game/map-performance');

/* Map performance baseline: a diagnostic that opens a fixed 476 campaign and
   records, at far, middle and close zoom, pan and zoom frame times, buildBase
   time after a staged ownership change, time to first map, long tasks and the
   bytes held by every map canvas. It runs at a desktop size (1920 by 1200,
   ratio 1) and a phone size (390 by 844, ratio 3) with Chromium CPU
   throttling, one case per size and zoom so that each case starts a fresh
   campaign inside its own time limit.

   It records numbers and never fails on a slow runner: the assertions only
   check that every figure was recorded. Every sample is kept next to its
   median, 95th percentile and spread, and attached as JSON (and logged as one
   line) for the owner to copy into the map limits. Timing comes from
   Chromium: other engines skip. */
test.skip(function ({ browserName }) { return browserName !== 'chromium'; },
  'The map baseline is measured in Chromium.');

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' ' + profile.width + ' by ' + profile.height + ' at ratio ' + profile.ratio, function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    Object.keys(ZOOMS).forEach(function (zoomKey) {
      test('records map timings and canvas bytes at ' + zoomKey + ' zoom, CPU throttled ' + CPU_THROTTLE + 'x',
        async function ({ page }, testInfo) {
          await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
          const raw = await measureMap(page, zoomKey);
          const report = buildReport(raw, { project:testInfo.project.name, profile:profileKey,
            viewport:{ width:profile.width, height:profile.height }, ratio:profile.ratio, zoomKey:zoomKey });
          const name = 'map-performance-' + profileKey + '-' + zoomKey;
          await testInfo.attach(name + '.json', { contentType:'application/json',
            body:Buffer.from(JSON.stringify(report, null, 2)) });
          const digest = { project:report.project, profile:profileKey, zoom:zoomKey, ratio:profile.ratio,
            cpuThrottle:CPU_THROTTLE, retainedBytes:report.canvases.retainedBytes,
            totalBytes:report.canvases.totalBytes, longTasks:{}, summary:{} };
          Object.keys(report.measures).forEach(function (key) { digest.summary[key] = report.measures[key].summary; });
          Object.keys(report.longTasks).forEach(function (key) {
            digest.longTasks[key] = { count:report.longTasks[key].count, summary:report.longTasks[key].summary };
          });
          digest.frameParts = report.frameParts;
          testInfo.annotations.push({ type:'map-performance', description:JSON.stringify(digest) });
          console.log('map-performance ' + JSON.stringify(digest));
          assertRecorded(report);
        });
    });

    /* Map name labels at the zooms that show realm names: the realm name
       position search after an invalidation, the label share of each pan
       frame, and the reuse of searched positions while panning and of the
       whole layout on still frames. */
    test('records map label search and pan label timings, CPU throttled ' + CPU_THROTTLE + 'x',
      async function ({ page }, testInfo) {
        await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
        const raw = await measureLabels(page);
        const report = buildLabelReport(raw, { project:testInfo.project.name, profile:profileKey,
          viewport:{ width:profile.width, height:profile.height }, ratio:profile.ratio });
        const name = 'map-performance-labels-' + profileKey;
        await testInfo.attach(name + '.json', { contentType:'application/json',
          body:Buffer.from(JSON.stringify(report, null, 2)) });
        const digest = { project:report.project, profile:profileKey, ratio:profile.ratio, cpuThrottle:CPU_THROTTLE,
          zooms:{} };
        Object.keys(report.zooms).forEach(function (key) {
          const row = report.zooms[key], summary = {};
          Object.keys(row.measures).forEach(function (measure) { summary[measure] = row.measures[measure].summary; });
          digest.zooms[key] = { mapZoom:row.mapZoom, band:row.band, realmNamesPlaced:row.realmNamesPlaced,
            drawnByKind:row.drawnByKind, searchesWhilePanning:row.searchesWhilePanning,
            stillFramesReused:row.stillFramesReused, summary:summary };
        });
        testInfo.annotations.push({ type:'map-performance-labels', description:JSON.stringify(digest) });
        console.log('map-performance-labels ' + JSON.stringify(digest));
        assertLabelsRecorded(report);
      });
  });
});

/* The same measurement with many hosts in view: forty hosts of every side
   stand in the centre county and the counties around it, so the host markers
   (shield images copied from a small cache, strength tags and badges) are in
   every frame at far, middle and close zoom. The figures compare with the
   cases above, which have no host staged. */
const MANY_HOSTS_PER_COUNTY = 4;
const MANY_HOSTS_COUNTIES = 10;

async function stageManyHosts(page) {
  return page.evaluate(function (input) {
    FB.game.setPaused(true);
    const s = FB.state, world = FB.world;
    // counties reached from the centre by adjacency, nearest first
    const seen = {}, order = [];
    seen[input.center] = true; order.push(input.center);
    for (let i = 0; i < order.length && order.length < input.counties; i++) {
      Object.keys(world.adj[order[i]] || {}).sort().forEach(function (id) {
        const pr = world.byId[id];
        if (!seen[id] && pr && !pr.wasteland && order.length < input.counties) {
          seen[id] = true; order.push(id);
        }
      });
    }
    const realms = Object.keys(s.realms).sort().filter(function (id) {
      return id !== 'player' && s.realms[id].alive;
    });
    s.player.war = { enemy:realms[0], target:input.center, wins:0, losses:0, seasons:0,
      defending:false, strength:1 };
    const sides = ['player', realms[0], realms[1], realms[2]];
    const armies = [];
    order.forEach(function (pid, ci) {
      for (let k = 0; k < input.perCounty; k++) {
        const men = [150, 450, 1200, 800][(ci + k) % 4];
        const riders = (ci + k) % 3 === 0;
        armies.push({ id:'perf-host-' + armies.length, realm:sides[k % sides.length], at:pid, from:pid,
          men:men, size:men, units:riders ? { cav:men } : { levy:men },
          path:[], moveLeft:0, supply:100 });
      }
    });
    s.armies = armies;
    FB.selectArmy(null);
    FB.map.request();
    return { hosts:armies.length, counties:order.length };
  }, { center:CENTER_COUNTY_ID, counties:MANY_HOSTS_COUNTIES, perCounty:MANY_HOSTS_PER_COUNTY });
}
const CENTER_COUNTY_ID = 'ravenna';

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' ' + profile.width + ' by ' + profile.height + ' at ratio ' + profile.ratio +
    ', many hosts in view', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    Object.keys(ZOOMS).forEach(function (zoomKey) {
      test('records map timings with many hosts in view at ' + zoomKey + ' zoom, CPU throttled ' + CPU_THROTTLE + 'x',
        async function ({ page }, testInfo) {
          await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
          const staged = await stageManyHosts(page);
          expect(staged.hosts).toBe(MANY_HOSTS_PER_COUNTY * staged.counties);
          expect(staged.hosts).toBeGreaterThanOrEqual(20);
          const raw = await measureMap(page, zoomKey);
          const report = buildReport(raw, { project:testInfo.project.name, profile:profileKey,
            viewport:{ width:profile.width, height:profile.height }, ratio:profile.ratio, zoomKey:zoomKey });
          const name = 'map-performance-hosts-' + profileKey + '-' + zoomKey;
          await testInfo.attach(name + '.json', { contentType:'application/json',
            body:Buffer.from(JSON.stringify(report, null, 2)) });
          const digest = { project:report.project, profile:profileKey, zoom:zoomKey, ratio:profile.ratio,
            cpuThrottle:CPU_THROTTLE, hosts:staged.hosts, retainedBytes:report.canvases.retainedBytes,
            totalBytes:report.canvases.totalBytes, longTasks:{}, summary:{} };
          Object.keys(report.measures).forEach(function (key) { digest.summary[key] = report.measures[key].summary; });
          Object.keys(report.longTasks).forEach(function (key) {
            digest.longTasks[key] = { count:report.longTasks[key].count, summary:report.longTasks[key].summary };
          });
          testInfo.annotations.push({ type:'map-performance-hosts', description:JSON.stringify(digest) });
          console.log('map-performance-hosts ' + JSON.stringify(digest));
          assertRecorded(report);
        });
    });
  });
});

/* The map look (data/map_look.js) is baked into the existing base and flat
   images: rebuilding the base creates no canvas, the three world canvases
   keep their size, and frames reuse one compiled palette. */
test.describe('map look adds no canvas and no per-frame palette work', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });
  test('buildBase creates no canvas and render reuses the compiled palette',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      const result = await page.evaluate(function () {
        const M = FB.map, w = FB.world;
        const before = FB.mapLook.current();
        let created = 0;
        const original = document.createElement;
        document.createElement = function (name) {
          if (String(name).toLowerCase() === 'canvas') created++;
          return original.apply(document, arguments);
        };
        try { M.buildBase(); } finally { document.createElement = original; }
        const rebuilt = FB.mapLook.current();
        M.render();
        const afterRender = FB.mapLook.current();
        M.render();
        return {
          created:created,
          sizes:[M.base, M.baseFlat, M.hilite].map(function (c) { return [c.width, c.height]; }),
          world:[w.W, w.H],
          reusedByFrames:rebuilt === afterRender && afterRender === FB.mapLook.current()
        };
      });
      expect(result.created).toBe(0);
      result.sizes.forEach(function (size) { expect(size).toEqual(result.world); });
      expect(result.reusedByFrames).toBe(true);
    });
});

/* The same measurement with the map tile path (js/map_tiles.js) switched on:
   each phase starts from finished tiles, panning copies tiles and the
   missing ones are painted in separate tasks. The canvas rows add every
   tile layer, and the report gives the tile counts and the memory cap. */
Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' ' + profile.width + ' by ' + profile.height + ' at ratio ' + profile.ratio +
    ', map tiles on', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    Object.keys(ZOOMS).forEach(function (zoomKey) {
      test('records map timings and canvas bytes with map tiles at ' + zoomKey + ' zoom, CPU throttled ' +
        CPU_THROTTLE + 'x', async function ({ page }, testInfo) {
        await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
        const raw = await measureMap(page, zoomKey, { tiles:true });
        const report = buildReport(raw, { project:testInfo.project.name, profile:profileKey,
          viewport:{ width:profile.width, height:profile.height }, ratio:profile.ratio, zoomKey:zoomKey });
        const name = 'map-performance-tiles-' + profileKey + '-' + zoomKey;
        await testInfo.attach(name + '.json', { contentType:'application/json',
          body:Buffer.from(JSON.stringify(report, null, 2)) });
        const digest = { project:report.project, profile:profileKey, zoom:zoomKey, ratio:profile.ratio,
          cpuThrottle:CPU_THROTTLE, tiles:report.tiles, retainedBytes:report.canvases.retainedBytes,
          totalBytes:report.canvases.totalBytes, longTasks:{}, summary:{} };
        Object.keys(report.measures).forEach(function (key) { digest.summary[key] = report.measures[key].summary; });
        Object.keys(report.longTasks).forEach(function (key) {
          digest.longTasks[key] = { count:report.longTasks[key].count, summary:report.longTasks[key].summary };
        });
        // where pan and zoom frames spend their time: tile copies, labels, rough frames, painting slices
        digest.frameParts = report.frameParts;
        testInfo.annotations.push({ type:'map-performance-tiles', description:JSON.stringify(digest) });
        console.log('map-performance-tiles ' + JSON.stringify(digest));
        assertRecorded(report);
        expect(report.tiles.enabled).toBe(true);
        expect(report.tiles.phone).toBe(profileKey === 'phone');
        expect(report.tiles.capBytes).toBe(profileKey === 'phone' ? 32000000 : 96000000);
        expect(report.tiles.tileCount).toBeGreaterThan(0);
        expect(report.tiles.retainedBytes).toBeLessThanOrEqual(report.tiles.capBytes);
        expect(report.canvases.totalBytes).toBe(report.tiles.retainedBytes);
        // the ground layers come from the tile worker; the main thread paints realm layers in bands
        expect(report.tiles.paintMode).toBe('worker');
        expect(report.tiles.workerFailures).toBe(0);
        expect(report.tiles.workerPaints).toBeGreaterThan(0);
      });
    });
  });
});

/* Weather and resources on the map (js/map_overlays.js): the same pan with the
   weather layer off, on, and on over the Resources view, in turn in one
   campaign, then two season changes each in the Realm and Weather views. The timings are
   recorded for comparison; the assertions pin the behavior: a moving view
   prepares and recolors nothing, each season is painted once, and the
   overlay canvases count toward the map cap. */
Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' ' + profile.width + ' by ' + profile.height + ' at ratio ' + profile.ratio +
    ', weather and resources', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    Object.keys(ZOOMS).forEach(function (zoomKey) {
      test('records pans with the weather layer off, on and over resources at ' + zoomKey + ' zoom, CPU throttled ' +
        CPU_THROTTLE + 'x', async function ({ page }, testInfo) {
        await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
        const raw = await measureOverlays(page, zoomKey);
        const name = 'map-performance-overlays-' + profileKey + '-' + zoomKey;
        await testInfo.attach(name + '.json', { contentType:'application/json',
          body:Buffer.from(JSON.stringify(raw, null, 2)) });
        const digest = { project:testInfo.project.name, profile:profileKey, zoom:zoomKey, ratio:profile.ratio,
          cpuThrottle:CPU_THROTTLE, arms:{}, seasons:raw.seasons };
        Object.keys(raw.arms).forEach(function (key) {
          const arm = raw.arms[key];
          digest.arms[key] = { render:arm.renderSummary, frame:arm.frameSummary, longTasksMs:arm.longTasksMs,
            paints:arm.paints, slices:arm.slices, recolors:arm.recolors, drawn:arm.drawn, bytes:arm.bytes };
        });
        testInfo.annotations.push({ type:'map-performance-overlays', description:JSON.stringify(digest) });
        console.log('map-performance-overlays ' + JSON.stringify(digest));

        expect(raw.unsettled, 'tiles and weather finished before each phase').toEqual([]);
        expect(raw.longTasksSupported).toBe(true);
        expect(Object.keys(raw.arms)).toEqual(['off', 'on', 'resources']);
        Object.keys(raw.arms).forEach(function (key) {
          const arm = raw.arms[key];
          expect(arm.renderMs.length, key).toBe(60);
          expect([arm.paints, arm.slices, arm.recolors], key + ' prepared nothing while panning').toEqual([0, 0, 0]);
          expect(arm.bytes.retained, key).toBeLessThanOrEqual(arm.bytes.cap);
          expect(arm.bytes.rows.reduce(function (total, row) { return total + row.bytes; }, 0), key)
            .toBe(arm.bytes.overlays);
        });
        expect([raw.arms.off.drawn.strokes, raw.arms.off.drawn.signs]).toEqual([0, 0]);
        expect(raw.arms.resources.drawn.icons).toBeGreaterThan(0);
        expect(raw.seasons.map(function (row) { return [row.view, row.paints]; }), 'one paint for each season')
          .toEqual([['on', 1], ['on', 1], ['weather', 1], ['weather', 1]]);
      });
    });
  });
});

/* Conquest with the map tile path on: after each staged ownership change
   (counties of the center realm moved to another realm and back) the realm
   layer is painted again only for the tiles that touch them, and no main
   thread task, the rebuild, the first frames or a painting slice, passes
   50 ms. Each change is followed until every tile in view and around it is
   finished. The numbers are recorded and attached; the assertions pin the
   behavior: no ground painted, only touched tiles painted, no long task. */
const { summarize } = require('../support/game/map-performance');
const CONQUEST_SAMPLES = 5, CONQUEST_COUNTIES = 12;

/* Runs in the page. input = { zoom, center, samples, counties }. */
async function conquestInPage(input) {
  const T = FB.mapTiles, M = FB.map, UI = FB.ui, s = FB.state, w = FB.world;
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  function round(value) { return Math.round(value * 100) / 100; }
  const supported = !!(window.PerformanceObserver && PerformanceObserver.supportedEntryTypes &&
    PerformanceObserver.supportedEntryTypes.indexOf('longtask') >= 0);
  const entries = [];
  let observer = null;
  if (supported) {
    observer = new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (entry) { entries.push({ at:entry.startTime, ms:entry.duration }); });
    });
    observer.observe({ type:'longtask' });
  }
  /* long animation frames, where the browser has them: which scripts ran in
     a frame and when its rendering began, to name what a long task held */
  const loafs = [];
  let loafObserver = null;
  const keepLoaf = function (entry) {
    loafs.push({ at:entry.startTime, ms:entry.duration, renderStart:entry.renderStart,
      styleAndLayoutStart:entry.styleAndLayoutStart, blocking:entry.blockingDuration,
      scripts:(entry.scripts || []).map(function (script) {
        return { invoker:script.invoker, type:script.invokerType, fn:script.sourceFunctionName,
          file:String(script.sourceURL || '').split('/').pop(), char:script.sourceCharPosition,
          at:script.startTime, ms:script.duration, layoutMs:script.forcedStyleAndLayoutDuration,
          pauseMs:script.pauseDuration };
      }) });
  };
  if (supported && PerformanceObserver.supportedEntryTypes.indexOf('long-animation-frame') >= 0) {
    loafObserver = new PerformanceObserver(function (list) { list.getEntries().forEach(keepLoaf); });
    loafObserver.observe({ type:'long-animation-frame' });
  }
  const builds = [], renders = [];
  // when each rebuild and render ran, to tell what a long task overlapped
  const buildSpans = [], renderSpans = [];
  const originalRender = M.render, originalBuild = M.buildBase;
  M.render = function () {
    const t0 = performance.now();
    try { return originalRender.apply(this, arguments); } finally {
      const t1 = performance.now();
      renders.push(t1 - t0); renderSpans.push([t0, t1]);
    }
  };
  M.buildBase = function () {
    const t0 = performance.now();
    try { return originalBuild.apply(this, arguments); } finally {
      const t1 = performance.now();
      builds.push(t1 - t0); buildSpans.push([t0, t1]);
    }
  };
  const out = { supported:supported, samples:[], notes:[] };
  try {
    FB.game.setPaused(true);
    T.setEnabled(true);
    M.centerOn(input.center, input.zoom, true);
    M.request();
    await frame();
    let t0 = performance.now();
    while (!T.idle() && performance.now() - t0 < 25000) await sleep(20);
    out.startedIdle = T.idle();
    M.request(); await frame(); await frame();

    const from = s.owner[input.center], c = w.byId[input.center];
    const moved = w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id] === from; })
      .sort(function (a, b) {
        return Math.hypot(a.cx - c.cx, a.cy - c.cy) - Math.hypot(b.cx - c.cx, b.cy - c.cy);
      }).slice(0, input.counties).map(function (p) { return p.id; });
    const other = Object.keys(s.realms).sort().find(function (id) {
      return id !== from && s.realms[id].alive && w.provs.some(function (p) { return s.owner[p.id] === id; });
    });
    if (!moved.length || !other) throw new Error('No staged ownership change is available');
    const held = {};
    moved.forEach(function (id) { held[id] = s.holder ? s.holder[id] : undefined; });
    out.tileCount = T.tileCount();
    /* the county bounds are read before the first change, so no sample reads
       the grid itself (null on a revision older than that read, measured
       through this spec in matched pairs) */
    out.bounds = typeof T.stats.boundsChangeReads !== 'number' ? null :
      { where:T.stats.boundsWhere, ms:T.stats.boundsMs === null ? null : round(T.stats.boundsMs),
        readsBefore:T.stats.boundsChangeReads };
    try {
      for (let i = 0; i < input.samples; i++) {
        const target = i % 2 === 0 ? other : from;
        const before = { ground:T.stats.groundPaints, realm:T.stats.realmPaints, builds:builds.length };
        renders.length = 0;
        T.stats.sliceMaxMs = 0;
        moved.forEach(function (id) { s.owner[id] = target; if (s.holder) s.holder[id] = target; });
        const start = performance.now();
        UI.mapDirty();
        let visibleMs = null, idleMs = null, change = null, renderMark = 0;
        while (performance.now() - start < 25000) {
          await frame();
          if (builds.length === before.builds) continue;
          if (!change) { change = Object.assign({}, T.stats.change); renderMark = renders.length; }
          // the tiles to paint are wanted by the first frame drawn after the rebuild
          if (renders.length <= renderMark) continue;
          if (visibleMs === null && T.visibleKeys().every(function (key) { return T.has(key); })) {
            visibleMs = performance.now() - start;
          }
          if (T.idle()) { idleMs = performance.now() - start; break; }
        }
        out.samples.push({ start:start, end:performance.now(),
          buildAt:buildSpans[before.builds] ? round(buildSpans[before.builds][0] - start) : null,
          buildMs:round(builds[before.builds] === undefined ? -1 : builds[before.builds]),
          renderMaxMs:round(renders.reduce(function (a, b) { return Math.max(a, b); }, 0)),
          sliceMaxMs:round(T.stats.sliceMaxMs), visibleMs:visibleMs === null ? null : round(visibleMs),
          idleMs:idleMs === null ? null : round(idleMs), change:change,
          groundPaints:T.stats.groundPaints - before.ground, realmPaints:T.stats.realmPaints - before.realm });
      }
    } finally {
      moved.forEach(function (id) { s.owner[id] = from; if (s.holder) s.holder[id] = held[id]; });
    }
    if (out.bounds) out.bounds.changeReads = T.stats.boundsChangeReads - out.bounds.readsBefore;
    // putting the counties back is one more ownership change; it is followed and reported, not sampled
    const cleanupStart = performance.now();
    UI.mapDirty(); await frame(); await frame();
    t0 = performance.now();
    while (!T.idle() && performance.now() - t0 < 25000) await sleep(20);
    const cleanupEnd = performance.now();
    // long task entries are delivered after the task ends
    await sleep(200);
    if (observer) { observer.takeRecords().forEach(function (entry) { entries.push({ at:entry.startTime, ms:entry.duration }); }); observer.disconnect(); }
    if (loafObserver) { loafObserver.takeRecords().forEach(keepLoaf); loafObserver.disconnect(); }
    out.loafSupported = !!loafObserver;
    const overlaps = function (spans, e) {
      return spans.some(function (span) { return span[0] < e.at + e.ms && span[1] > e.at; });
    };
    /* The rule's windows are unchanged: a sample from its change until 50 ms
       after it settled. Samples follow each other at once, so those windows
       overlap; each long task is listed once, under the sample whose change
       came last before it, with its start, what it overlapped, and whether
       it fell after the last sample, in the put-back change. */
    const first = out.samples.length ? out.samples[0].start : cleanupStart;
    out.longTaskEntries = [];
    entries.forEach(function (e) {
      const ruled = out.samples.some(function (sample) { return e.at >= sample.start && e.at <= sample.end + 50; });
      let index = -1;
      out.samples.forEach(function (sample, i) { if (e.at >= sample.start) index = i; });
      if (!ruled && !(e.at >= cleanupStart && e.at <= cleanupEnd + 50)) return;
      // the long animation frames over the task, times from the first sample's change
      const frames = loafs.filter(function (f) { return f.at < e.at + e.ms && f.at + f.ms > e.at; })
        .map(function (f) {
          return { at:round(f.at - first), ms:round(f.ms), blocking:round(f.blocking || 0),
            renderAt:f.renderStart ? round(f.renderStart - first) : null,
            layoutAt:f.styleAndLayoutStart ? round(f.styleAndLayoutStart - first) : null,
            scripts:f.scripts.map(function (s) {
              return { invoker:s.invoker, type:s.type, fn:s.fn, file:s.file, char:s.char, at:round(s.at - first),
                ms:round(s.ms), layoutMs:round(s.layoutMs || 0), pauseMs:round(s.pauseMs || 0) };
            }) };
        });
      out.longTaskEntries.push({ at:round(e.at - first), ms:round(e.ms), sample:index, ruled:ruled,
        cleanup:e.at >= cleanupStart, build:overlaps(buildSpans, e), render:overlaps(renderSpans, e),
        frames:frames });
    });
    out.samples.forEach(function (sample) {
      sample.longTasks = entries.filter(function (e) { return e.at >= sample.start && e.at <= sample.end + 50; })
        .map(function (e) { return round(e.ms); });
    });
    out.cleanup = { ms:round(cleanupEnd - cleanupStart),
      longTasks:entries.filter(function (e) { return e.at >= cleanupStart && e.at <= cleanupEnd + 50; })
        .map(function (e) { return round(e.ms); }) };
    out.countiesMoved = moved.length;
    out.view = { dpr:M.dpr, canvasWidth:M.canvas.width, canvasHeight:M.canvas.height, zoom:round(M.zoom),
      level:T.levelFor(M.zoom) };
  } finally {
    M.render = originalRender; M.buildBase = originalBuild;
  }
  return out;
}

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' ' + profile.width + ' by ' + profile.height + ' at ratio ' + profile.ratio +
    ', map tiles on, conquest', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    test('a conquest repaints only the touched tiles with no long task, CPU throttled ' + CPU_THROTTLE + 'x',
      async function ({ page }, testInfo) {
        await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
        let raw;
        try {
          raw = await page.evaluate(conquestInPage, { zoom:ZOOMS.middle.zoom, center:CENTER_COUNTY_ID,
            samples:CONQUEST_SAMPLES, counties:CONQUEST_COUNTIES });
        } finally {
          await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
          await cdp.detach();
        }
        // every long task inside a sample's window, each listed once
        const longTasks = raw.longTaskEntries.filter(function (e) { return e.ruled; }).map(function (e) { return e.ms; });
        const report = { project:testInfo.project.name, profile:profileKey, cpuThrottle:CPU_THROTTLE,
          counties:raw.countiesMoved, tileCount:raw.tileCount, view:raw.view, longTaskObserver:raw.supported,
          buildMs:summarize(raw.samples.map(function (sample) { return sample.buildMs; })),
          renderMaxMs:summarize(raw.samples.map(function (sample) { return sample.renderMaxMs; })),
          sliceMaxMs:summarize(raw.samples.map(function (sample) { return sample.sliceMaxMs; })),
          visibleMs:summarize(raw.samples.map(function (sample) { return sample.visibleMs; })
            .filter(function (value) { return value !== null; })),
          idleMs:summarize(raw.samples.map(function (sample) { return sample.idleMs; })
            .filter(function (value) { return value !== null; })),
          longTasks:longTasks, longTaskEntries:raw.longTaskEntries, cleanup:raw.cleanup, bounds:raw.bounds,
          samples:raw.samples };
        await testInfo.attach('map-conquest-tiles-' + profileKey + '.json', { contentType:'application/json',
          body:Buffer.from(JSON.stringify(report, null, 2)) });
        const digest = { profile:profileKey, tileCount:raw.tileCount, counties:raw.countiesMoved,
          buildMs:report.buildMs, sliceMaxMs:report.sliceMaxMs, renderMaxMs:report.renderMaxMs,
          visibleMs:report.visibleMs, idleMs:report.idleMs, longTasks:longTasks,
          longTaskEntries:raw.longTaskEntries, cleanup:raw.cleanup, bounds:raw.bounds,
          builds:raw.samples.map(function (sample) { return [sample.buildAt, sample.buildMs]; }),
          touched:raw.samples.map(function (sample) { return sample.change && sample.change.stale; }),
          kept:raw.samples.map(function (sample) { return sample.change && sample.change.kept; }) };
        testInfo.annotations.push({ type:'map-conquest-tiles', description:JSON.stringify(digest) });
        console.log('map-conquest-tiles ' + JSON.stringify(digest));

        expect(raw.startedIdle, 'tiles finished before the change').toBe(true);
        expect(raw.tileCount).toBeGreaterThan(0);
        expect(raw.samples.length).toBe(CONQUEST_SAMPLES);
        if (raw.bounds) {
          expect(raw.bounds.where, 'county bounds read before the first change').not.toBeNull();
          expect(raw.bounds.changeReads, 'no conquest reads the grid for county bounds').toBe(0);
        }
        raw.samples.forEach(function (sample, i) {
          expect(sample.buildMs, 'sample ' + i + ' rebuilt the map').toBeGreaterThanOrEqual(0);
          expect(sample.idleMs, 'sample ' + i + ' finished painting').not.toBeNull();
          expect(sample.change.counties, 'sample ' + i + ' changed counties').toBe(raw.countiesMoved);
          expect(sample.change.stale, 'sample ' + i + ' touched tiles').toBeGreaterThan(0);
          expect(sample.change.kept + sample.change.stale, 'sample ' + i + ' every tile accounted').toBe(raw.tileCount);
          expect(sample.groundPaints, 'sample ' + i + ' paints no ground').toBe(0);
          expect(sample.realmPaints, 'sample ' + i + ' paints only touched tiles').toBeLessThanOrEqual(sample.change.stale);
          expect(sample.realmPaints, 'sample ' + i + ' paints the touched tiles in view').toBeGreaterThan(0);
          expect(sample.sliceMaxMs, 'sample ' + i + ' longest painting task').toBeLessThan(50);
        });
        if (raw.supported) expect(longTasks, 'main thread tasks over 50 ms after a conquest').toEqual([]);
      });
  });
});
