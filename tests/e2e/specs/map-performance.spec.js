'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/ui_misc.js', 'js/main.js', 'js/world.js', 'js/siteart.js',
  'js/armies.js',
  'data/map_look.js',
  'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js',
  'js/map_labels.js',
  'js/map_tiles.js',
  'js/map_paint.js'
]);
const { test, expect } = require('../support/fixture');
/* Every case opens its own fresh campaign, so the cases may run in separate
   shards; CI runs one worker per shard, so no two measurements share a CPU. */
test.describe.configure({ mode:'parallel' });
const { startHistoricalGame } = require('../support/game/historical-start');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, measureMap, buildReport, assertRecorded } =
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
