'use strict';
const fs = require('fs');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/map_labels.js', 'js/map_tiles.js', 'js/map_paint.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, summarize } = require('../support/game/map-performance');

/* Opt-in diagnostic (FB_MAP_DIAG=1), never acceptance evidence: where the
   time of a pan frame goes, for the same campaign, sizes, zooms, CPU
   throttling and pan steps as map-performance.spec.js. Per case, in order:
   1. the canvas and graphics backend;
   2. unprofiled pan frames (the time between frames and the JS render);
   3. a short Chromium trace of more pan frames, summarised per thread, with
      the events inside every main thread task over 50 ms;
   4. the same pan steps rendered at once with the canvas flushed after the
      backdrop, the layers up to the labels (borders, focus and
      settlements), the labels and the overlays, so the drawing commands of
      each part are rasterized on their own; at settlement zooms also
      without the settlement layer. Reading pixels back can move a canvas
      to software drawing, so this runs last.
   FB_MAP_DIAG_CASES limits the cases (for example "phone:far desktop:far"),
   FB_MAP_DIAG_TILES is on, off or both (default both). The trace is written
   beside the test results. */
test.skip(process.env.FB_MAP_DIAG !== '1', 'Set FB_MAP_DIAG=1 to diagnose map frames.');

const FRAMES = 30;
const CASES = (process.env.FB_MAP_DIAG_CASES || '').split(/\s+/).filter(Boolean);
const TILES = process.env.FB_MAP_DIAG_TILES || 'both';
const TRACE_CATEGORIES = ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame', 'blink', 'cc', 'gpu', 'viz', 'v8', 'v8.gc'];

/* Runs in the page: put the view at the case's zoom and wait for the tiles. */
async function prepare(input) {
  const M = FB.map;
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  FB.game.setPaused(true);
  if (input.tiles) FB.mapTiles.setEnabled(true);
  if (input.zoom === null) { M.fitView(); M.request(); } else M.centerOn(input.center, input.zoom, true);
  await frame(); await frame();
  let settled = true;
  if (input.tiles) {
    const t0 = performance.now();
    M.request(); await frame();
    while (!FB.mapTiles.idle() && performance.now() - t0 < 30000) await sleep(20);
    settled = FB.mapTiles.idle();
  }
  M.request(); await frame(); await frame();
  let renderer = null;
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : (gl ? 'webgl without renderer info' : 'no webgl');
  } catch (e) { renderer = 'webgl error'; }
  return { settled:settled, renderer:renderer, cores:navigator.hardwareConcurrency, dpr:M.dpr,
    canvas:[M.canvas.width, M.canvas.height], zoom:Math.round(M.zoom * 1000) / 1000,
    level:input.tiles ? FB.mapTiles.levelFor(M.zoom) : null, userAgent:navigator.userAgent };
}

/* Runs in the page: pan frames as map-performance pans, timed per frame. */
async function panFrames(input) {
  const M = FB.map;
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
  const original = M.render;
  let sum = 0;
  M.render = function () {
    const t0 = performance.now();
    try { return original.apply(this, arguments); } finally { sum += performance.now() - t0; }
  };
  const frameMs = [], renderMs = [];
  // frames drawn from the phone far composite and frames that drew it again (absent before it)
  const T = FB.mapTiles, composite = { frames:[], built:[], buildMs:[] };
  const tileWork = function () {
    return T && T.active() ? { groundPaints:T.stats.groundPaints, realmPaints:T.stats.realmPaints,
      evictions:T.stats.evictions } : null;
  };
  const before = tileWork();
  try {
    let last = await frame();
    for (let i = 0; i < input.count; i++) {
      sum = 0;
      M.panBy(Math.round(Math.cos((input.from + i) * 0.5) * step), Math.round(Math.sin((input.from + i) * 0.5) * step));
      const stamp = await frame();
      frameMs.push(stamp - last); renderMs.push(sum);
      const f = T && T.active() ? T.stats.frame : null;
      if (f && f.composite) composite.frames.push(i);
      if (f && f.built) { composite.built.push(i); composite.buildMs.push(T.stats.composite.buildMs); }
      last = stamp;
    }
  } finally { M.render = original; }
  const after = tileWork();
  return { frameMs:frameMs, renderMs:renderMs,
    composite:T && T.stats.composite ? Object.assign(composite, { bytes:T.stats.composite.bytes }) : null,
    tileWork:before && after ? { groundPaints:after.groundPaints - before.groundPaints,
      realmPaints:after.realmPaints - before.realmPaints, evictions:after.evictions - before.evictions } : null };
}

/* Runs in the page: the pan steps rendered at once, the canvas flushed
   between parts. Each render is drawn as an animation frame draws it (the
   rough tile copy while moving). */
function rasterParts(input) {
  const M = FB.map, ctx = M.ctx, T = FB.mapTiles, L = FB.mapLabels;
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
  function flush() { const t0 = performance.now(); ctx.getImageData(0, 0, 1, 1); return performance.now() - t0; }
  const out = { backdropJs:[], backdropRaster:[], middleJs:[], middleRaster:[], labelsJs:[], labelsRaster:[],
    overlaysJs:[], overlaysRaster:[], wholeJs:[], wholeRaster:[], noSitesMiddleRaster:[] };
  const tileDraw = T ? T.draw : null, labelDraw = L ? L.draw : null;
  let marks = null;
  if (tileDraw && T.active()) {
    T.draw = function () {
      const r = tileDraw.apply(this, arguments);
      marks.backdropEnd = performance.now(); marks.backdropRaster = flush(); marks.middleStart = performance.now();
      return r;
    };
  }
  if (labelDraw) {
    L.draw = function () {
      marks.middleEnd = performance.now(); marks.middleRaster = flush(); marks.labelsStart = performance.now();
      const r = labelDraw.apply(this, arguments);
      marks.labelsEnd = performance.now(); marks.labelsRaster = flush(); marks.overlaysStart = performance.now();
      return r;
    };
  }
  const sites = FB.world.sitesRender;
  const sitesShown = M.SITE_Z_MID !== undefined && M.zoom >= M.SITE_Z_MID;
  const inFrame = M.inFrame;
  function render(noSites) {
    M.inFrame = true;
    if (noSites) FB.world.sitesRender = null;
    try { M.render(); } finally { M.inFrame = inFrame; FB.world.sitesRender = sites; }
  }
  try {
    for (let i = 0; i < input.count; i++) {
      M.panBy(Math.round(Math.cos((input.from + i) * 0.5) * step), Math.round(Math.sin((input.from + i) * 0.5) * step));
      flush();
      marks = { start:performance.now(), middleStart:null };
      render(false);
      const end = performance.now(), overlaysRaster = flush();
      const middleStart = marks.middleStart === null ? marks.start : marks.middleStart;
      if (marks.backdropEnd) {
        out.backdropJs.push(marks.backdropEnd - marks.start); out.backdropRaster.push(marks.backdropRaster);
      }
      if (marks.middleEnd) {
        out.middleJs.push(marks.middleEnd - middleStart); out.middleRaster.push(marks.middleRaster);
        out.labelsJs.push(marks.labelsEnd - marks.labelsStart); out.labelsRaster.push(marks.labelsRaster);
        out.overlaysJs.push(end - marks.overlaysStart); out.overlaysRaster.push(overlaysRaster);
      }
      if (sitesShown && sites) {
        flush();
        marks = { start:performance.now(), middleStart:null };
        render(true);
        flush();
        if (marks.middleEnd) out.noSitesMiddleRaster.push(marks.middleRaster);
      }
    }
    // the whole frame's commands, rasterized together as the browser does at the end of a frame
    if (T) T.draw = tileDraw;
    if (L) L.draw = labelDraw;
    for (let i = 0; i < input.count; i++) {
      M.panBy(Math.round(Math.cos((input.from + i) * 0.5) * step), Math.round(Math.sin((input.from + i) * 0.5) * step));
      flush();
      const t0 = performance.now();
      render(false);
      out.wholeJs.push(performance.now() - t0); out.wholeRaster.push(flush());
    }
  } finally {
    if (T) T.draw = tileDraw;
    if (L) L.draw = labelDraw;
    M.inFrame = inFrame;
  }
  return out;
}

/* The trace's complete events per thread: total and longest time per event
   name, and for every main thread task over 50 ms the events inside it. */
function summarizeTrace(events) {
  const threads = {};
  events.forEach(function (e) {
    if (e.ph === 'M' && e.name === 'thread_name') threads[e.pid + ':' + e.tid] = e.args && e.args.name;
  });
  const spans = [], open = {};
  events.forEach(function (e) {
    const key = e.pid + ':' + e.tid;
    if (e.ph === 'X' && typeof e.dur === 'number') spans.push({ key:key, name:e.name, ts:e.ts, dur:e.dur });
    else if (e.ph === 'B') (open[key] = open[key] || []).push(e);
    else if (e.ph === 'E' && open[key] && open[key].length) {
      const b = open[key].pop();
      spans.push({ key:key, name:b.name, ts:b.ts, dur:e.ts - b.ts });
    }
  });
  const byThread = {};
  spans.forEach(function (s) {
    const thread = threads[s.key] || s.key;
    const names = byThread[thread] = byThread[thread] || {};
    const row = names[s.name] = names[s.name] || { count:0, totalMs:0, maxMs:0 };
    row.count++; row.totalMs += s.dur / 1000; row.maxMs = Math.max(row.maxMs, s.dur / 1000);
  });
  const perThread = {};
  Object.keys(byThread).forEach(function (thread) {
    perThread[thread] = Object.keys(byThread[thread]).map(function (name) {
      const row = byThread[thread][name];
      return { name:name, count:row.count, totalMs:Math.round(row.totalMs * 10) / 10, maxMs:Math.round(row.maxMs * 10) / 10 };
    }).sort(function (a, b) { return b.totalMs - a.totalMs; }).slice(0, 25);
  });
  const mainKey = Object.keys(threads).find(function (key) { return threads[key] === 'CrRendererMain'; });
  const longTasks = spans.filter(function (s) {
    return s.key === mainKey && s.name === 'RunTask' && s.dur > 50000;
  }).map(function (task) {
    const inside = spans.filter(function (s) {
      return s.key === mainKey && s !== task && s.ts >= task.ts && s.ts + s.dur <= task.ts + task.dur;
    }).sort(function (a, b) { return b.dur - a.dur; }).slice(0, 12)
      .map(function (s) { return s.name + ' ' + Math.round(s.dur / 100) / 10; });
    return { ms:Math.round(task.dur / 100) / 10, inside:inside };
  });
  const mainTasks = spans.filter(function (s) { return s.key === mainKey && s.name === 'RunTask'; });
  return { threads:Object.keys(byThread).length, perThread:perThread, longTasks:longTasks,
    mainTaskMs:Math.round(mainTasks.reduce(function (a, s) { return a + s.dur; }, 0) / 100) / 10 };
}

function rounded(stats) {
  return stats ? { median:stats.median, p95:stats.p95, samples:stats.samples } : null;
}

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  Object.keys(ZOOMS).forEach(function (zoomKey) {
    [true, false].forEach(function (tiles) {
      const name = profileKey + ':' + zoomKey;
      test.describe(profileKey + ' ' + zoomKey + ' zoom, map tiles ' + (tiles ? 'on' : 'off'), function () {
        test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
          hasTouch:profileKey === 'phone' });
        test('where the time of a pan frame goes, CPU throttled ' + CPU_THROTTLE + 'x', async function ({ page }, testInfo) {
          test.skip(testInfo.project.name !== 'chromium-served', 'Traces come from Chromium.');
          test.skip(CASES.length > 0 && CASES.indexOf(name) < 0, 'Case not selected.');
          test.skip(TILES !== 'both' && (TILES === 'on') !== tiles, 'Tile path not selected.');
          test.setTimeout(240000);
          await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
          const cdp = await page.context().newCDPSession(page);
          const report = { case:name, tiles:tiles, cpuThrottle:CPU_THROTTLE };
          try {
            report.setup = await page.evaluate(prepare, { tiles:tiles, zoom:ZOOMS[zoomKey].zoom, center:'ravenna' });
            await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
            const frames = await page.evaluate(panFrames, { count:FRAMES, from:0 });
            report.frames = {
              frameMs:rounded(summarize(frames.frameMs)), renderMs:rounded(summarize(frames.renderMs)),
              deliveryMs:rounded(summarize(frames.frameMs.map(function (f, i) { return f - frames.renderMs[i]; }))),
              composite:frames.composite, tileWork:frames.tileWork
            };
            const events = [];
            cdp.on('Tracing.dataCollected', function (data) { data.value.forEach(function (e) { events.push(e); }); });
            const complete = new Promise(function (resolve) { cdp.once('Tracing.tracingComplete', resolve); });
            await cdp.send('Tracing.start', { transferMode:'ReportEvents',
              traceConfig:{ recordMode:'recordAsMuchAsPossible', includedCategories:TRACE_CATEGORIES, excludedCategories:['*'] } });
            const traced = await page.evaluate(panFrames, { count:FRAMES, from:FRAMES });
            await cdp.send('Tracing.end');
            await complete;
            report.tracedFrames = { frameMs:rounded(summarize(traced.frameMs)), renderMs:rounded(summarize(traced.renderMs)),
              composite:traced.composite, tileWork:traced.tileWork };
            report.trace = summarizeTrace(events);
            const file = testInfo.outputPath('map-trace-' + profileKey + '-' + zoomKey + '-' + (tiles ? 'on' : 'off') + '.json');
            fs.writeFileSync(file, JSON.stringify({ traceEvents:events }));
            const parts = await page.evaluate(rasterParts, { count:FRAMES, from:2 * FRAMES });
            report.parts = {};
            Object.keys(parts).forEach(function (key) { report.parts[key] = rounded(summarize(parts[key])); });
          } finally {
            await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 }).catch(function () {});
            await cdp.detach().catch(function () {});
          }
          await testInfo.attach('map-frame-diagnostic.json', { contentType:'application/json',
            body:Buffer.from(JSON.stringify(report, null, 2)) });
          console.log('map-frame-diagnostic ' + JSON.stringify(report));
          expect(report.setup.settled, 'tiles finished before the frames').toBe(true);
          expect(report.frames.frameMs).toBeTruthy();
        });
      });
    });
  });
});
