'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/ui_misc.js', 'js/main.js', 'js/world.js', 'js/siteart.js',
  'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js',
  'js/map_labels.js'
]);
const { test, expect } = require('../support/fixture');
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
