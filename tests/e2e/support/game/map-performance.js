'use strict';

/* Map performance diagnostic: the page-side measuring loop, the sample
   statistics and the report shape used by map-performance.spec.js. Only that
   spec imports this leaf module. It times the real map from outside: it wraps
   FB.map.render and FB.map.buildBase for the length of one measurement and
   restores them, and the game carries no measuring code for it. */

const { expect } = require('../fixture');

/* The fixed campaign: a 476 Ravenna start. The seed text only fixes the
   generated person; the map, owners and realms come from the 476 world. */
const CAMPAIGN_CODE = 'MAPPERF-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian';
/* The county every zoom is centred on and the pan starts from. */
const CENTER_COUNTY = 'ravenna';

/* Zoom is world raster pixels to canvas pixels (FB.map.zoom). Far is the
   fitted whole-world view; middle is the crisp raster band with county
   labels; close is the settlement emblem band (SITE_Z_DETAIL is 12) where
   the flat backdrop and the vector county borders replace the raster. */
const ZOOMS = {
  far:{ zoom:null, band:'whole world fitted to the canvas' },
  middle:{ zoom:4, band:'raster band below the settlement layer' },
  close:{ zoom:14, band:'flat backdrop, vector borders and settlement emblems' }
};
const PROFILES = {
  desktop:{ width:1920, height:1200, ratio:1 },
  phone:{ width:390, height:844, ratio:3 }
};
/* Chromium CPU throttling: the page runs this many times slower. */
const CPU_THROTTLE = 4;
const SAMPLES = { pan:30, zoom:30, build:7, first:7 };
/* Counties moved to another realm for each staged ownership change. */
const STAGED_COUNTIES = 12;

function round2(value) { return Math.round(value * 100) / 100; }

function quantile(sortedValues, q) {
  if (!sortedValues.length) return null;
  const at = (sortedValues.length - 1) * q, low = Math.floor(at), high = Math.ceil(at);
  return round2(sortedValues[low] + (sortedValues[high] - sortedValues[low]) * (at - low));
}

/* Every sample is kept next to its summary; the spread is given as the range
   and the interquartile range, so a runner's noise can be told from a change. */
function summarize(values) {
  const list = values.slice().sort(function (a, b) { return a - b; });
  if (!list.length) return { samples:0 };
  let total = 0;
  list.forEach(function (value) { total += value; });
  const q1 = quantile(list, 0.25), q3 = quantile(list, 0.75);
  return { samples:list.length, min:round2(list[0]), median:quantile(list, 0.5),
    mean:round2(total / list.length), p95:quantile(list, 0.95), max:round2(list[list.length - 1]),
    range:round2(list[list.length - 1] - list[0]), q1:q1, q3:q3, iqr:round2(q3 - q1) };
}

/* Runs in the page. input = { zoom, center, samples, stagedCounties, cpu }. */
async function measureInPage(input) {
  const M = FB.map, UI = FB.ui, s = FB.state;
  const originalRender = M.render, originalBuild = M.buildBase;
  const renderLog = { calls:0, sum:0, onRender:null };
  const builds = [];
  const out = { notes:[] };

  function nextFrame() {
    return new Promise(function (resolve) { requestAnimationFrame(resolve); });
  }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function round(value) { return Math.round(value * 100) / 100; }

  M.render = function () {
    const t0 = performance.now();
    try { return originalRender.apply(this, arguments); }
    finally {
      const t1 = performance.now();
      renderLog.calls++; renderLog.sum += t1 - t0;
      if (renderLog.onRender) renderLog.onRender(t1, t1 - t0);
    }
  };
  M.buildBase = function () {
    const t0 = performance.now();
    try { return originalBuild.apply(this, arguments); }
    finally { builds.push(performance.now() - t0); }
  };

  function observeLongTasks() {
    const entries = [];
    let observer = null, supported = false;
    try {
      supported = !!(window.PerformanceObserver && PerformanceObserver.supportedEntryTypes &&
        PerformanceObserver.supportedEntryTypes.indexOf('longtask') >= 0);
      if (supported) {
        observer = new PerformanceObserver(function (list) {
          list.getEntries().forEach(function (entry) { entries.push(entry); });
        });
        observer.observe({ type:'longtask' });
      }
    } catch (error) { supported = false; observer = null; }
    return {
      supported:supported,
      stop:async function () {
        // Long task entries are delivered after the task ends.
        await sleep(150);
        if (observer) { observer.takeRecords().forEach(function (entry) { entries.push(entry); }); observer.disconnect(); }
        return { supported:supported, durationsMs:entries.map(function (entry) { return round(entry.duration); }) };
      }
    };
  }

  async function settleAtZoom() {
    if (input.zoom === null) { M.fitView(); M.request(); }
    else M.centerOn(input.center, input.zoom, true);
    await nextFrame(); await nextFrame();
  }

  async function framePhase(count, act) {
    await settleAtZoom();
    const watcher = observeLongTasks();
    const frameMs = [], renderMs = [];
    let last = await nextFrame();
    const callsBefore = renderLog.calls;
    for (let i = 0; i < count; i++) {
      renderLog.sum = 0;
      act(i);
      const stamp = await nextFrame();
      frameMs.push(round(stamp - last)); renderMs.push(round(renderLog.sum));
      last = stamp;
    }
    return { frameMs:frameMs, renderMs:renderMs, renders:renderLog.calls - callsBefore,
      longTasks:await watcher.stop() };
  }

  try {
    if (!M.canvas || !FB.world || !s || !UI || typeof UI.mapDirty !== 'function') throw new Error('The map is not ready');
    FB.game.setPaused(true);
    const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
    out.pan = await framePhase(input.samples.pan, function (i) {
      M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
    });
    out.zoomFrames = await framePhase(input.samples.zoom, function (i) {
      if (i % 2 === 0) M.zoomIn(); else M.zoomOut();
    });

    // Staged ownership change: move a fixed set of counties between two realms.
    await settleAtZoom();
    const from = s.owner[input.center];
    const ownedBy = function (realm) {
      return FB.world.provs.filter(function (p) { return !p.wasteland && s.owner[p.id] === realm; })
        .map(function (p) { return p.id; });
    };
    const moved = ownedBy(from).slice(0, input.stagedCounties);
    const other = Object.keys(s.realms).sort().find(function (id) {
      return id !== from && s.realms[id].alive && ownedBy(id).length > 0;
    });
    if (!moved.length || !other) throw new Error('No staged ownership change is available');
    const originalHolder = {};
    moved.forEach(function (id) { originalHolder[id] = s.holder ? s.holder[id] : undefined; });
    const buildMs = [], firstFrameMs = [], buildCalls = [];
    const buildWatcher = observeLongTasks();
    try {
      for (let i = 0; i < input.samples.build; i++) {
        const target = i % 2 === 0 ? other : from;
        moved.forEach(function (id) { s.owner[id] = target; if (s.holder) s.holder[id] = target; });
        const before = builds.length;
        renderLog.sum = 0;
        UI.mapDirty();
        await nextFrame();
        buildCalls.push(builds.length - before);
        buildMs.push(round(builds.length > before ? builds[builds.length - 1] : -1));
        renderLog.sum = 0;
        await nextFrame();
        firstFrameMs.push(round(renderLog.sum));
      }
    } finally {
      moved.forEach(function (id) { s.owner[id] = from; if (s.holder) s.holder[id] = originalHolder[id]; });
    }
    out.build = { buildMs:buildMs, firstFrameMs:firstFrameMs, buildCalls:buildCalls,
      countiesMoved:moved.length, from:from, to:other, longTasks:await buildWatcher.stop() };
    UI.mapDirty(); await nextFrame(); await nextFrame();

    // Retained map canvases at this zoom, after the phases above filled the caches.
    const seen = [], rows = [];
    function add(name, canvas) {
      if (!(canvas instanceof HTMLCanvasElement) || seen.indexOf(canvas) >= 0) return;
      seen.push(canvas);
      rows.push({ name:name, width:canvas.width, height:canvas.height,
        bytes:canvas.width * canvas.height * 4, visible:canvas === M.canvas });
    }
    Object.keys(M).forEach(function (key) { add(key, M[key]); });
    if (M.countyBorderCache) add('countyBorderCache.canvas', M.countyBorderCache.canvas);
    Object.keys(M.dejureBorderCache || {}).forEach(function (mode) {
      if (M.dejureBorderCache[mode]) add('dejureBorderCache.' + mode + '.canvas', M.dejureBorderCache[mode].canvas);
    });
    out.canvases = rows;

    // Time to first map: rebind the world, rebuild the base and draw the first frame.
    const firstMapMs = [], firstWatcher = observeLongTasks();
    for (let i = 0; i < input.samples.first; i++) {
      const before = builds.length;
      firstMapMs.push(await new Promise(function (resolve) {
        const t0 = performance.now();
        const guard = setTimeout(function () { renderLog.onRender = null; resolve(-1); }, 15000);
        renderLog.onRender = function (end) {
          if (builds.length <= before) return;
          renderLog.onRender = null; clearTimeout(guard); resolve(round(end - t0));
        };
        UI.mapDirty(); M.useWorld();
        if (input.zoom !== null) M.centerOn(input.center, input.zoom, true);
      }));
      await nextFrame();
    }
    out.firstMap = { firstMapMs:firstMapMs, longTasks:await firstWatcher.stop() };

    out.view = { dpr:M.dpr, devicePixelRatio:window.devicePixelRatio,
      canvasWidth:M.canvas.width, canvasHeight:M.canvas.height, zoom:round(M.zoom),
      minZoom:round(M.minZoom), worldWidth:FB.world.W, worldHeight:FB.world.H,
      counties:FB.world.provs.length };
  } finally {
    M.render = originalRender; M.buildBase = originalBuild; renderLog.onRender = null;
  }
  return out;
}

async function measureMap(page, zoomKey) {
  const zoom = ZOOMS[zoomKey].zoom;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
  try {
    return await page.evaluate(measureInPage, { zoom:zoom, center:CENTER_COUNTY, samples:SAMPLES,
      stagedCounties:STAGED_COUNTIES, cpu:CPU_THROTTLE });
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
    await cdp.detach();
  }
}

function finite(values, count, label) {
  expect(values.length, label + ' sample count').toBe(count);
  values.forEach(function (value) {
    expect(Number.isFinite(value) && value >= 0, label + ' recorded ' + value).toBe(true);
  });
}

/* The measures every case records. Only presence is asserted, never speed. */
function buildReport(raw, context) {
  const canvases = raw.canvases, retained = canvases.filter(function (row) { return !row.visible; });
  const sum = function (rows) { return rows.reduce(function (total, row) { return total + row.bytes; }, 0); };
  const lt = function (phase) {
    return { supported:phase.longTasks.supported, count:phase.longTasks.durationsMs.length,
      durationsMs:phase.longTasks.durationsMs, summary:summarize(phase.longTasks.durationsMs) };
  };
  return {
    project:context.project, profile:context.profile, viewport:context.viewport, ratio:context.ratio,
    cpuThrottle:CPU_THROTTLE, zoomBand:context.zoomKey, zoomBandNote:ZOOMS[context.zoomKey].band,
    campaign:CAMPAIGN_CODE, center:CENTER_COUNTY, view:raw.view,
    samplesRequested:SAMPLES, stagedOwnershipChange:{ counties:raw.build.countiesMoved,
      from:raw.build.from, to:raw.build.to },
    measures:{
      panFrameMs:{ samples:raw.pan.frameMs, summary:summarize(raw.pan.frameMs) },
      panRenderMs:{ samples:raw.pan.renderMs, summary:summarize(raw.pan.renderMs) },
      zoomFrameMs:{ samples:raw.zoomFrames.frameMs, summary:summarize(raw.zoomFrames.frameMs) },
      zoomRenderMs:{ samples:raw.zoomFrames.renderMs, summary:summarize(raw.zoomFrames.renderMs) },
      buildBaseMs:{ samples:raw.build.buildMs, summary:summarize(raw.build.buildMs) },
      firstFrameAfterOwnershipMs:{ samples:raw.build.firstFrameMs, summary:summarize(raw.build.firstFrameMs) },
      firstMapMs:{ samples:raw.firstMap.firstMapMs, summary:summarize(raw.firstMap.firstMapMs),
        note:'sample 0 follows the first frames of the session and carries cold caches' }
    },
    longTasks:{ pan:lt(raw.pan), zoom:lt(raw.zoomFrames), buildBase:lt(raw.build), firstMap:lt(raw.firstMap) },
    canvases:{ list:canvases, retainedBytes:sum(retained), visibleBytes:sum(canvases.filter(function (row) { return row.visible; })),
      totalBytes:sum(canvases) }
  };
}

function assertRecorded(report) {
  const m = report.measures;
  finite(m.panFrameMs.samples, SAMPLES.pan, 'pan frame');
  finite(m.panRenderMs.samples, SAMPLES.pan, 'pan render');
  finite(m.zoomFrameMs.samples, SAMPLES.zoom, 'zoom frame');
  finite(m.zoomRenderMs.samples, SAMPLES.zoom, 'zoom render');
  finite(m.buildBaseMs.samples, SAMPLES.build, 'buildBase');
  finite(m.firstFrameAfterOwnershipMs.samples, SAMPLES.build, 'first frame after ownership change');
  finite(m.firstMapMs.samples, SAMPLES.first, 'first map');
  Object.keys(report.longTasks).forEach(function (key) {
    expect(report.longTasks[key].supported, 'long task observer in ' + key).toBe(true);
    expect(Array.isArray(report.longTasks[key].durationsMs), 'long task list in ' + key).toBe(true);
  });
  const names = report.canvases.list.map(function (row) { return row.name; });
  expect(names).toEqual(expect.arrayContaining(['canvas', 'base', 'baseFlat', 'hilite']));
  expect(report.canvases.totalBytes).toBeGreaterThan(0);
  expect(report.canvases.retainedBytes).toBeGreaterThan(0);
  expect(report.view.devicePixelRatio).toBe(report.ratio);
  expect(report.stagedOwnershipChange.counties).toBeGreaterThan(0);
}

module.exports = { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, SAMPLES, measureMap, buildReport,
  assertRecorded, summarize };
