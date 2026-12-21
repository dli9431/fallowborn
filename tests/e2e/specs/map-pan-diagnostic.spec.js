'use strict';
const fs = require('fs');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
// js/map_overlays.js is left out: a baseline from before weather lacks it
dependsOnRuntime(__filename, ['js/mapview.js', 'js/map_tiles.js']);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE } = require('../support/game/map-performance');

/* Opt-in diagnostic (FB_MAP_PAN=1), never acceptance evidence: where a pan of
   the desktop map loses screen refreshes. Every frame lists when the browser
   began it, the map's render and the copy of the kept ground in it, how long
   the main thread went on with the frame afterwards, and the map's own tasks
   beside it, told apart by what they do. A revision with a kept ground runs
   five ways in one campaign, there and back: as it is (A), with the tasks that
   build a new picture of the ground held back until the pan is over (B),
   without the strips painted ahead of the pan (H), without the kept ground
   (G) and without it and the weather (W). One from before runs as it is. Fast pans move as the pans of
   map-performance.spec.js do, slow ones a quarter as far; a first pan is a
   fast one after a short zoom away and back, so its ground is new.
   The last pans read the canvas back, so that what was drawn under the names
   and the rest are painted at once and can be timed; that may change how the
   browser draws, so it comes last.
   Playwright's own recording films the page, so it is off here unless
   FB_MAP_PAN_TRACE=1 asks for it as in the other specs. */
test.skip(process.env.FB_MAP_PAN !== '1', 'Set FB_MAP_PAN=1 to follow the frames of a desktop pan.');
test.use({ viewport:{ width:PROFILES.desktop.width, height:PROFILES.desktop.height },
  deviceScaleFactor:PROFILES.desktop.ratio, trace:process.env.FB_MAP_PAN_TRACE === '1' ? 'retain-on-failure' : 'off' });

/* Runs in the page. */
async function followPans(input) {
  const M = FB.map, T = FB.mapTiles, O = FB.mapOverlays, L = FB.mapLabels, FRAMES = 30;
  const clock = function () { return performance.now(); };
  const round = function (value) { return Math.round(value * 100) / 100; };
  const plainTimeout = window.setTimeout.bind(window);
  const sleep = function (ms) { return new Promise(function (resolve) { plainTimeout(resolve, ms); }); };
  const frame = function () {
    return new Promise(function (resolve) { requestAnimationFrame(function (stamp) { resolve([stamp, clock()]); }); });
  };
  let now = null, tasks = null, way = 'A', readBack = false, heldBack = [];

  /* ---- one frame's render, and the ground copied in it ---- */
  function flush() { const from = clock(); M.ctx.getImageData(0, 0, 1, 1); return clock() - from; }
  const render = M.render, names = L.draw, copy = M.ctx.drawImage;
  M.render = function () {
    if (!now) return render.apply(this, arguments);
    if (readBack) flush();
    now.pieces = M.groundCanvases ? M.groundCanvases() : [];
    const from = clock();
    try { return render.apply(this, arguments); } finally {
      now.render = [from, clock()];
      if (readBack) now.restRaster = flush();
    }
  };
  L.draw = function () {
    if (now && readBack) now.groundRaster = flush();
    return names.apply(this, arguments);
  };
  M.ctx.drawImage = function (source) {
    if (!now || !now.pieces || now.pieces.indexOf(source) < 0) return copy.apply(this, arguments);
    const from = clock();
    try { return copy.apply(this, arguments); } finally { now.copyMs += clock() - from; now.copies++; }
  };

  /* ---- the map's own tasks between the frames ---- */
  const KINDS = [['ahead', 'paintAhead'], ['build', 'buildGround'], ['late', 'catchUp'], ['margin', 'marginTimer'],
    ['tiles', 'feedWorker'], ['weather', 'seasonSteps'], ['weather', 'job.steps']];
  function kindOf(act) {
    const text = Function.prototype.toString.call(act), row = KINDS.find(function (kind) { return text.indexOf(kind[1]) >= 0; });
    return row ? row[0] : 'other';
  }
  window.setTimeout = function (act, ms) {
    if (typeof act !== 'function') return plainTimeout.apply(null, arguments);
    const args = Array.prototype.slice.call(arguments, 2), kind = kindOf(act);
    return plainTimeout(function () {
      const from = clock(), z = M.zoom;
      if (kind === 'build' && way === 'B' && tasks) { heldBack.push(act); return; }
      // without strips ahead: the task finds another zoom and leaves them to the frames
      if (kind === 'ahead' && way === 'H') M.zoom = NaN;
      try { act.apply(null, args); } finally {
        if (kind === 'ahead' && way === 'H') M.zoom = z;
        if (tasks) tasks.push([kind, from, clock()]);
      }
    }, ms);
  };
  const long = [];
  new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (entry) { long.push([entry.startTime, entry.duration]); });
  }).observe({ type:'longtask' });

  function busy() { return !T.idle() || !!(O && O.pending()) || !!(M.groundPending && M.groundPending()); }
  const unsettled = [];
  async function rest(label, factor) {
    if (input.zoom === null) M.fitView(); else M.centerOn(input.center, input.zoom, true);
    if (factor) M.centerOn(input.center, M.zoom * factor, true);
    M.request(); await frame(); await frame();
    let quiet = 0;
    for (const from = clock(); quiet < 5 && clock() - from < 20000;) { quiet = busy() ? 0 : quiet + 1; await sleep(20); }
    if (quiet < 5) unsettled.push(label);
    await sleep(120);
  }
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height), rows = [];
  async function pan(pace) {
    // near enough to stay at the same level of tiles
    if (pace === 'first') await rest(way + ' away', 1.15);
    await rest(way + ' ' + pace);
    const share = pace === 'slow' ? 0.25 : 1, out = { way:way, pace:pace, readBack:readBack, at:round(clock()), frames:[] };
    const stats = function () { return Object.assign({}, M.groundStats || {}); };
    const before = stats(), channel = new MessageChannel(), began = clock();
    let free = null;
    channel.port1.onmessage = function () { if (free) { free.free = clock(); free = null; } };
    tasks = [];
    const kept = [];
    let at = await frame();
    for (let i = 0; i < FRAMES; i++) {
      const row = now = { stamp:at[0], began:at[1], copyMs:0, copies:0, parts:(M.groundStats || {}).parts || 0 };
      M.panBy(Math.round(Math.cos(i * 0.5) * step * share), Math.round(Math.sin(i * 0.5) * step * share));
      at = await frame();
      // the frame asked for above has just been drawn; what follows is painting and handing it over
      row.end = at; row.after = clock(); free = row;
      row.parts = ((M.groundStats || {}).parts || 0) - row.parts;
      channel.port2.postMessage(0);
      kept.push(row);
    }
    now = null;
    await frame(); await sleep(60);
    const all = tasks;
    tasks = null;
    heldBack.splice(0).forEach(function (act) { act(); });
    channel.port1.close();
    /* Each row runs from one frame time to the next: ms, the refreshes missed
       in it, the render at its end, its copy, how long the main thread went on
       after the frame before (paint), and the tasks that began in it. */
    out.frames = kept.map(function (row, i) {
      const from = row.stamp, to = row.end[0], ran = {};
      all.forEach(function (task) {
        if (task[1] < row.began || task[1] >= row.end[1]) return;
        const sum = ran[task[0]] = ran[task[0]] || [0, 0];
        sum[0]++; sum[1] = round(sum[1] + task[2] - task[1]);
      });
      const previous = kept[i - 1];
      let paint = null;
      if (previous && previous.free) {
        paint = previous.free - previous.after;
        // a task that came before the message is counted as a task
        all.forEach(function (task) { if (task[1] >= previous.after && task[2] <= previous.free) paint -= task[2] - task[1]; });
      }
      return { ms:round(to - from), missed:Math.max(0, Math.round((to - from) / input.refresh) - 1),
        render:row.render ? round(row.render[1] - row.render[0]) : null, copy:round(row.copyMs), copies:row.copies, parts:row.parts,
        late:row.render ? round(row.render[0] - to) : null, paint:paint === null ? null : round(paint), tasks:ran,
        groundRaster:row.groundRaster === undefined ? null : round(row.groundRaster),
        restRaster:row.restRaster === undefined ? null : round(row.restRaster) };
    });
    const after = stats();
    out.ground = {};
    Object.keys(after).forEach(function (key) { out.ground[key] = after[key] - before[key]; });
    out.kept = M.groundBytes ? M.groundBytes() : 0;
    out.tasks = all.map(function (task) { return [task[0], round(task[1] - began), round(task[2] - task[1])]; });
    await sleep(120);
    out.long = long.filter(function (entry) { return entry[0] >= began; }).map(function (entry) { return round(entry[1]); });
    rows.push(out);
  }
  FB.game.setPaused(true);
  if (FB.selectArmy) FB.selectArmy(null);
  if (T.active() !== input.tiles) T.setEnabled(input.tiles);
  M.select(null);
  const ways = M.groundCanvases ? ['A', 'B', 'H', 'G', 'W', 'W', 'G', 'H', 'B', 'A'] : ['A', 'A', 'A', 'A'];
  async function choose(next) {
    way = next;
    if (M.groundCanvases) M.keepGround = way !== 'G' && way !== 'W';
    if (O) O.setWeatherOn(way !== 'W');
  }
  for (const next of ways) {
    await choose(next);
    for (const pace of ['first', 'fast', 'slow', 'first', 'fast', 'first']) await pan(pace);
  }
  readBack = true;
  for (const next of M.groundCanvases ? ['A', 'G', 'W'] : ['A']) { await choose(next); await pan('fast'); await pan('slow'); }
  let renderer = null;
  try {
    const gl = document.createElement('canvas').getContext('webgl'), info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'none';
  } catch (error) { renderer = 'none'; }
  return { rows:rows, unsettled:unsettled, tiles:T.active(), zoom:M.zoom, canvas:[M.canvas.width, M.canvas.height],
    renderer:renderer, cores:navigator.hardwareConcurrency, used:T.usedBytes(), cap:T.capBytes() };
}

['simple', 'full'].forEach(function (detail) {
  Object.keys(ZOOMS).forEach(function (zoomKey) {
    test('frames of a desktop pan, ' + detail + ' map at ' + zoomKey + ' zoom', async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'Measured in Chromium.');
      test.setTimeout(330000);
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      const cdp = await page.context().newCDPSession(page);
      let report;
      try {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
        report = await page.evaluate(followPans, { tiles:detail === 'full', zoom:ZOOMS[zoomKey].zoom, center:'ravenna',
          refresh:1000 / 60 });
      } finally {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 }).catch(function () {});
        await cdp.detach().catch(function () {});
      }
      fs.writeFileSync(testInfo.outputPath('map-pan-' + detail + '-' + zoomKey + '.json'), JSON.stringify(report));
      expect(report.tiles).toBe(detail === 'full');
      expect(report.unsettled, 'the map finished before each pan').toEqual([]);
      report.rows.forEach(function (row) {
        expect(row.frames.length, row.way + ' ' + row.pace).toBe(30);
        expect(row.frames.every(function (one) { return one.render !== null; }), row.way + ' ' + row.pace + ' drew every frame').toBe(true);
      });
    });
  });
});
