'use strict';
const fs = require('fs');
const zlib = require('zlib');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/map_labels.js', 'js/map_tiles.js', 'js/map_paint.js'
]);
const { test, expect } = require('../support/fixture');
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE, PROFILES, CPU_THROTTLE, summarize } = require('../support/game/map-performance');

/* Opt-in diagnostic (FB_MAP_FAR=1), never acceptance evidence: which way of
   presenting the whole world on a phone reaches the frame rate of the map
   without tiles. Five arms draw the same pan of the same campaign, each in
   its own page:
     O  the map without tiles, as it is
     T  the map with tiles, as it is
     R  finished tiles kept, but the backdrop is one world-sized image with
        the pixels of the map without tiles, drawn as that map draws it
     P  as R, with the pixels of the 25 finished far tiles
     C  finished tiles kept, the backdrop one screen-sized image drawn from
        the tiles and copied pixel for pixel
   R, P and C replace FB.mapTiles.draw in the page; no game file changes.
   Names, markers and every other layer draw as usual in all arms.

   Per arm: prepare everything, one untimed lap, then one timed lap of 30 pan
   steps without a trace (the figures to compare), then a traced lap that
   counts the canvas commits, then a short lap with the drawing library's own
   trace events. The draw path and the images are checked last, because
   reading pixels back can change how a canvas is kept. */
test.skip(process.env.FB_MAP_FAR !== '1', 'Set FB_MAP_FAR=1 to compare the phone far presentations.');

const FRAMES = 30, SKIA_FRAMES = 10;
const COMMIT = 'Canvas2DResourceProviderSharedImage::ProduceCanvasResource';
const BASE_CATEGORIES = ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame', 'blink', 'blink.user_timing', 'cc', 'gpu', 'viz', 'v8', 'v8.gc'];
const SKIA_CATEGORIES = ['disabled-by-default-skia', 'disabled-by-default-skia.gpu',
  'disabled-by-default-skia.shaders', 'disabled-by-default-gpu.service'];
const ARMS = {
  O:'the map without tiles',
  T:'the map with tiles',
  R:'tiles kept, one world image of the plain map',
  P:'tiles kept, one world image of the painted tiles',
  C:'tiles kept, one screen-sized image of the painted tiles'
};

/* Runs in the page: put the arm in place and finish every preparation. */
async function prepareArm(input) {
  const M = FB.map, T = FB.mapTiles, w = FB.world, arm = input.arm;
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  const far = window.farArm = { arm:arm, source:null, pixels:null, name:null, draws:0 };
  FB.game.setPaused(true);
  M.fitView(); M.request();
  await frame(); await frame();
  let plain = null;
  if (arm === 'R') plain = M.baseCtx.getImageData(0, 0, w.W, w.H);
  let settled = true;
  if (arm !== 'O') {
    T.setEnabled(true);
    M.fitView(); M.request(); await frame();
    const t0 = performance.now();
    while (!T.idle() && performance.now() - t0 < 30000) await sleep(20);
    settled = T.idle();
    M.request(); await frame(); await frame();
  }
  const views = [];
  if (arm !== 'O') {
    T.canvases().forEach(function (row) {
      const m = /^mapTiles\.1g:(\d+):(\d+)\.view$/.exec(row.name);
      if (m) views.push({ x:+m[1] * T.TILE, y:+m[2] * T.TILE, canvas:row.canvas });
    });
  }
  far.views = views.length;
  function newCanvas(width, height) {
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    return c;
  }
  if (arm === 'R' || arm === 'P') {
    if (arm === 'P') {
      // gathered on another canvas, so no tile and not the source is read back
      const gather = newCanvas(w.W, w.H), g = gather.getContext('2d');
      g.imageSmoothingEnabled = false;
      views.forEach(function (v) { g.drawImage(v.canvas, v.x, v.y); });
      plain = g.getImageData(0, 0, w.W, w.H);
      gather.width = 0; gather.height = 0;
    }
    far.source = newCanvas(w.W, w.H);
    far.source.getContext('2d').putImageData(plain, 0, 0);
    far.pixels = plain;
    T.draw = function (ctx, sx, sy, z) {
      far.draws++;
      const el = M.canvas;
      ctx.fillStyle = FB.mapLook.current().seaVoid;
      ctx.fillRect(0, 0, el.width, el.height);
      ctx.save();
      ctx.scale(z, z);
      ctx.translate(-sx, -sy);
      ctx.drawImage(far.source, 0, 0);
      ctx.restore();
    };
  } else if (arm === 'C') {
    const z = M.zoom;
    far.source = newCanvas(Math.round(w.W * z), Math.round(w.H * z));
    const c = far.source.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, far.source.width, far.source.height);
    views.forEach(function (v) {
      const X0 = Math.round(v.x * z), Y0 = Math.round(v.y * z);
      const X1 = Math.round((v.x + v.canvas.width) * z), Y1 = Math.round((v.y + v.canvas.height) * z);
      c.drawImage(v.canvas, 0, 0, v.canvas.width, v.canvas.height, X0, Y0, X1 - X0, Y1 - Y0);
    });
    T.draw = function (ctx, sx, sy, zoom) {
      far.draws++;
      const el = M.canvas;
      ctx.fillStyle = FB.mapLook.current().seaVoid;
      ctx.fillRect(0, 0, el.width, el.height);
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(far.source, Math.round((0 - sx) * zoom), Math.round((0 - sy) * zoom));
      ctx.imageSmoothingEnabled = smooth;
    };
  }
  M.fitView(); M.request();
  await frame(); await frame();
  let renderer = null;
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : (gl ? 'webgl without renderer info' : 'no webgl');
  } catch (e) { renderer = 'webgl error'; }
  return { settled:settled, views:views.length, renderer:renderer, cores:navigator.hardwareConcurrency, dpr:M.dpr,
    canvas:[M.canvas.width, M.canvas.height], zoom:M.zoom, world:[w.W, w.H], selected:M.selected,
    dejure:M.dejureBorderMode, source:far.source ? [far.source.width, far.source.height] : null };
}

/* Runs in the page: the camera back at the start, at rest, names settled. */
async function resetCamera() {
  const M = FB.map;
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  M.fitView();
  if (FB.mapLabels) FB.mapLabels.flush();
  M.request();
  await frame(); await frame();
  await new Promise(function (resolve) { setTimeout(resolve, 600); });
  M.request();
  await frame(); await frame();
}

/* Runs in the page: one lap of the pan of map-performance.spec.js. */
async function panLap(input) {
  const M = FB.map, T = FB.mapTiles;
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
  const original = M.render;
  let sum = 0, renders = 0;
  M.render = function () {
    if (input.marks) performance.mark('far-frame');
    const t0 = performance.now();
    try { return original.apply(this, arguments); } finally { sum += performance.now() - t0; renders++; }
  };
  const tasks = [];
  const observer = new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (entry) { tasks.push(entry.duration); });
  });
  if (!input.marks) observer.observe({ type:'longtask' });
  const work = function () {
    const s = T.stats;
    return { slices:s.slices, groundPaints:s.groundPaints, realmPaints:s.realmPaints, workerPaints:s.workerPaints,
      bandPaints:s.bandPaints, evictions:s.evictions, capBlocked:s.capBlocked };
  };
  const before = work(), drawsBefore = window.farArm.draws;
  const frameMs = [], renderMs = [], tiles = [];
  try {
    let last = await frame();
    for (let i = 0; i < input.count; i++) {
      sum = 0;
      M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
      const stamp = await frame();
      frameMs.push(Math.round((stamp - last) * 100) / 100); renderMs.push(Math.round(sum * 100) / 100);
      if (window.farArm.arm === 'T') tiles.push([T.stats.frame.drawn, T.stats.frame.missing, T.stats.frame.rough ? 1 : 0]);
      last = stamp;
    }
  } finally { M.render = original; }
  const after = work(), delta = {};
  Object.keys(after).forEach(function (key) { delta[key] = after[key] - before[key]; });
  if (!input.marks) {
    await new Promise(function (resolve) { setTimeout(resolve, 150); });
    observer.takeRecords().forEach(function (entry) { tasks.push(entry.duration); });
    observer.disconnect();
  }
  return { frameMs:frameMs, renderMs:renderMs, renders:renders, longTasks:tasks, work:delta,
    replacedDraws:window.farArm.draws - drawsBefore, tileFrames:tiles };
}

/* Runs in the page, after every timed lap: what the arm holds, the calls one
   moving frame makes, and the images behind them. */
async function inspectArm() {
  const M = FB.map, T = FB.mapTiles, far = window.farArm, ctx = M.ctx, w = FB.world;
  function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  const named = [];
  function add(name, canvas) {
    if (canvas instanceof HTMLCanvasElement) named.push({ name:name, canvas:canvas });
  }
  ['base', 'baseFlat', 'hilite', 'canvas'].forEach(function (key) { add(key, M[key]); });
  if (far.source) add('armSource', far.source);
  T.canvases().forEach(function (row) { add(row.name, row.canvas); });
  const out = { held:{ canvases:named.filter(function (row) { return row.canvas.width > 0; }).length, bytes:0,
    tileCount:T.tileCount(), tileBytes:T.tileBytes(), lookupBytes:T.active() ? T.lookupBytes() : 0,
    usedBytes:T.usedBytes(), paintMode:T.paintMode(), workerFailures:T.stats.workerFailures,
    domCanvases:document.querySelectorAll('canvas').length } };
  named.forEach(function (row) { out.held.bytes += row.canvas.width * row.canvas.height * 4; });
  const calls = [];
  ctx.drawImage = function (image) {
    const row = named.find(function (item) { return item.canvas === image; }), m = ctx.getTransform();
    calls.push({ source:row ? row.name : 'other', size:[image.width, image.height], args:arguments.length - 1,
      at:[arguments[1], arguments[2]], scale:m.a, move:[m.e, m.f], smooth:ctx.imageSmoothingEnabled });
    return CanvasRenderingContext2D.prototype.drawImage.apply(ctx, arguments);
  };
  ctx.fillRect = function (x, y, width, height) {
    if (width === M.canvas.width && height === M.canvas.height) {
      calls.push({ fill:ctx.fillStyle, alpha:ctx.globalAlpha, over:ctx.globalCompositeOperation });
    }
    return CanvasRenderingContext2D.prototype.fillRect.apply(ctx, arguments);
  };
  // the render was asked for first, so it has run when this frame arrives
  try { M.panBy(40, 0); await frame(); } finally { delete ctx.drawImage; delete ctx.fillRect; }
  const backdrop = calls.filter(function (c) { return c.fill || c.source !== 'other'; });
  out.path = { calls:backdrop.slice(0, 4), count:backdrop.length, other:calls.length - backdrop.length,
    sources:backdrop.filter(function (c) { return c.source; }).map(function (c) { return c.source; }) };
  function hash(data) {
    let h = 2166136261;
    for (let i = 0; i < data.length; i++) { h ^= data[i]; h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // one still frame at the fitted view: O and R must match
  M.fitView();
  if (FB.mapLabels) FB.mapLabels.flush();
  M.render();
  out.stillHash = hash(ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data);
  if (far.arm === 'O') out.sourceHash = hash(M.baseCtx.getImageData(0, 0, w.W, w.H).data);
  if (far.source) {
    const data = far.source.getContext('2d').getImageData(0, 0, far.source.width, far.source.height).data;
    out.sourceHash = hash(data);
    out.sourceKept = far.pixels ? hash(far.pixels.data) === out.sourceHash : null;
    let clear = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) clear++;
    out.sourceClearPixels = clear;
  }
  return out;
}

async function traceLap(cdp, page, count, categories, file) {
  const complete = new Promise(function (resolve) { cdp.once('Tracing.tracingComplete', resolve); });
  await cdp.send('Tracing.start', { transferMode:'ReturnAsStream',
    traceConfig:{ recordMode:'recordAsMuchAsPossible', includedCategories:categories, excludedCategories:['*'] } });
  const lap = await page.evaluate(panLap, { count:count, marks:true });
  await cdp.send('Tracing.end');
  const done = await complete;
  const parts = [];
  for (;;) {
    const chunk = await cdp.send('IO.read', { handle:done.stream, size:8 << 20 });
    parts.push(chunk.base64Encoded ? Buffer.from(chunk.data, 'base64') : Buffer.from(chunk.data, 'utf8'));
    if (chunk.eof) break;
  }
  await cdp.send('IO.close', { handle:done.stream });
  const body = Buffer.concat(parts);
  fs.writeFileSync(file + '.gz', zlib.gzipSync(body));
  let trace;
  // a trace too large to read here stays in the file
  try { trace = summarizeFrames(JSON.parse(body.toString('utf8')).traceEvents, count); }
  catch (error) { trace = { error:String(error && error.message || error).slice(0, 200) }; }
  return { lap:lap, trace:trace, bytes:body.length, dataLoss:!!done.dataLossOccurred };
}

function ms(us) { return Math.round(us / 10) / 100; }

/* The page's main thread cut at each frame's mark: the canvas commits of
   every frame, the longest events beside them, and what runs inside the
   commits when the trace shows it. */
function summarizeFrames(events, count) {
  const marks = events.filter(function (e) { return e.name === 'far-frame' && /user_timing/.test(e.cat || ''); })
    .sort(function (a, b) { return a.ts - b.ts; });
  if (!marks.length) return { marks:0 };
  const threads = {};
  events.forEach(function (e) { if (e.ph === 'M' && e.name === 'thread_name') threads[e.pid + ':' + e.tid] = e.args && e.args.name; });
  const main = Object.keys(threads).find(function (key) {
    return threads[key] === 'CrRendererMain' && key.split(':')[0] === String(marks[0].pid);
  }) || marks[0].pid + ':' + marks[0].tid;
  const spans = [], open = {};
  events.forEach(function (e) {
    const key = e.pid + ':' + e.tid;
    if (e.ph === 'X' && typeof e.dur === 'number') spans.push({ key:key, name:e.name, ts:e.ts, dur:e.dur, args:e.args });
    else if (e.ph === 'B') (open[key] = open[key] || []).push(e);
    else if (e.ph === 'E' && open[key] && open[key].length) {
      const b = open[key].pop();
      spans.push({ key:key, name:b.name, ts:b.ts, dur:e.ts - b.ts, args:b.args });
    }
  });
  const first = marks[0].ts, last = marks[marks.length - 1].ts;
  const commits = spans.filter(function (s) { return s.key === main && s.name === COMMIT; });
  const frames = marks.map(function (mark, i) {
    const end = i + 1 < marks.length ? marks[i + 1].ts : mark.ts + 200000;
    const own = commits.filter(function (s) { return s.ts >= mark.ts && s.ts < end; });
    return { commits:own.length, commitMs:ms(own.reduce(function (a, s) { return a + s.dur; }, 0)),
      each:own.map(function (s) { return ms(s.dur); }) };
  });
  const table = function (list) {
    const rows = {};
    list.forEach(function (s) {
      const row = rows[s.name] = rows[s.name] || { name:s.name, count:0, total:0, max:0 };
      row.count++; row.total += s.dur; row.max = Math.max(row.max, s.dur);
    });
    return Object.keys(rows).map(function (name) {
      const row = rows[name];
      return { name:name, count:row.count, perFrameMs:ms(row.total / count), maxMs:ms(row.max) };
    }).sort(function (a, b) { return b.perFrameMs - a.perFrameMs; });
  };
  const during = spans.filter(function (s) { return s.ts >= first && s.ts <= last + 200000; });
  const perThread = {};
  during.forEach(function (s) {
    const name = (threads[s.key] || s.key) + (s.key === main ? ' (page)' : '');
    (perThread[name] = perThread[name] || []).push(s);
  });
  const threadRows = {};
  Object.keys(perThread).forEach(function (name) { threadRows[name] = table(perThread[name]).slice(0, 14); });
  const inside = during.filter(function (s) {
    return s.key === main && s.name !== COMMIT && commits.some(function (c) {
      return s.ts >= c.ts && s.ts + s.dur <= c.ts + c.dur;
    });
  });
  const args = {};
  commits.forEach(function (c) { const text = JSON.stringify(c.args || {}); args[text] = (args[text] || 0) + 1; });
  const perFrame = frames.map(function (f) { return f.commitMs; });
  return { marks:marks.length, commitCount:commits.length, perFrame:frames, commitMs:summarize(perFrame),
    commitsPerFrame:summarize(frames.map(function (f) { return f.commits; })),
    commitArgs:Object.keys(args).slice(0, 8).map(function (text) { return { args:text.slice(0, 300), count:args[text] }; }),
    insideCommit:table(inside).slice(0, 25), threads:threadRows };
}

test.describe('phone far presentation', function () {
  const profile = PROFILES.phone;
  test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio, hasTouch:true });
  Object.keys(ARMS).forEach(function (arm) {
    test('far arm ' + arm + ': ' + ARMS[arm], async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'Measured in Chromium.');
      test.setTimeout(300000);
      const report = { arm:arm, pass:process.env.FB_MAP_FAR_PASS || null, order:process.env.FB_MAP_FAR_ORDER || null,
        cpuThrottle:CPU_THROTTLE };
      const root = await page.context().browser().newBrowserCDPSession();
      try {
        const info = await root.send('SystemInfo.getInfo');
        report.gpu = { features:info.gpu.featureStatus, device:(info.gpu.devices || [])[0] || null };
      } catch (error) { report.gpu = { error:String(error.message || error).slice(0, 200) }; }
      await root.detach();
      await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
      const cdp = await page.context().newCDPSession(page);
      try {
        report.setup = await page.evaluate(prepareArm, { arm:arm });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
        await page.evaluate(panLap, { count:FRAMES, marks:false });
        await cdp.send('HeapProfiler.collectGarbage');
        await page.evaluate(resetCamera);
        const timed = await page.evaluate(panLap, { count:FRAMES, marks:false });
        report.timed = { frameMs:timed.frameMs, renderMs:timed.renderMs, longTasks:timed.longTasks, renders:timed.renders,
          work:timed.work, replacedDraws:timed.replacedDraws, tileFrames:timed.tileFrames,
          frame:summarize(timed.frameMs), render:summarize(timed.renderMs) };
        await page.evaluate(resetCamera);
        const traced = await traceLap(cdp, page, FRAMES, BASE_CATEGORIES, testInfo.outputPath('far-trace-' + arm + '.json'));
        report.traced = { frame:summarize(traced.lap.frameMs), render:summarize(traced.lap.renderMs), bytes:traced.bytes,
          dataLoss:traced.dataLoss, trace:traced.trace };
        await page.evaluate(resetCamera);
        const skia = await traceLap(cdp, page, SKIA_FRAMES, BASE_CATEGORIES.concat(SKIA_CATEGORIES),
          testInfo.outputPath('far-trace-skia-' + arm + '.json'));
        report.skia = { frame:summarize(skia.lap.frameMs), bytes:skia.bytes, dataLoss:skia.dataLoss,
          trace:skia.trace };
        report.inspect = await page.evaluate(inspectArm);
      } finally {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 }).catch(function () {});
        await cdp.detach().catch(function () {});
        fs.writeFileSync(testInfo.outputPath('far-arm-' + arm + '.json'), JSON.stringify(report, null, 2));
        console.log('map-far-arm ' + JSON.stringify({ arm:arm, pass:report.pass, order:report.order, setup:report.setup,
          timed:report.timed && { frame:report.timed.frame, render:report.timed.render, longTasks:report.timed.longTasks,
            work:report.timed.work },
          commit:report.traced && report.traced.trace.commitMs, inspect:report.inspect }));
      }
      expect(report.setup.settled, 'tiles finished').toBe(true);
      expect(report.setup.selected).toBeFalsy();
      expect(report.setup.dejure).toBeFalsy();
      expect(report.timed.frameMs.length).toBe(FRAMES);
      Object.keys(report.timed.work).forEach(function (key) {
        expect(report.timed.work[key], key + ' during the timed lap').toBe(0);
      });
      const path = report.inspect.path;
      if (arm !== 'O') {
        expect(report.setup.views, 'finished far tiles').toBe(25);
        expect(report.inspect.held.workerFailures).toBe(0);
        expect(report.inspect.held.tileCount).toBe(25);
      }
      if (arm === 'T') {
        expect(path.sources.length).toBeGreaterThan(1);
        path.sources.forEach(function (name) { expect(name).toMatch(/^mapTiles\.1g:\d+:\d+\.view$/); });
        report.timed.tileFrames.forEach(function (row) { expect(row[1], 'missing tiles').toBe(0); });
      } else {
        expect(path.sources).toEqual([arm === 'O' ? 'base' : 'armSource']);
        expect(path.calls[0].fill, 'the whole canvas is filled first').toBeTruthy();
        expect(path.calls[1].smooth).toBe(arm !== 'C');
      }
      if (arm !== 'O' && arm !== 'T') {
        expect(report.timed.replacedDraws).toBe(report.timed.renders);
        expect(report.inspect.sourceClearPixels, 'every source pixel is opaque').toBe(0);
        if (arm !== 'C') expect(report.inspect.sourceKept, 'the source holds the prepared pixels').toBe(true);
      }
    });
  });
});
