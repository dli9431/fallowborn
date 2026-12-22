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
/* Frames of one pan with weather or resources, a little more than a full
   circle; each arm has two, so as many samples as the pan above. */
const OVERLAY_ROUND = 15;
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
  /* The share of each frame's render spent copying the backdrop (the tile
     path's draw) and drawing names, to tell them from the rest. */
  const parts = { tiles:0, labels:0 };
  const tileApi = FB.mapTiles, labelApi = FB.mapLabels;
  const originalTileDraw = tileApi && tileApi.draw, originalLabelDraw = labelApi && labelApi.draw;
  function timed(original, key) {
    return function () {
      const t0 = performance.now();
      try { return original.apply(this, arguments); }
      finally { parts[key] += performance.now() - t0; }
    };
  }
  if (originalTileDraw) tileApi.draw = timed(originalTileDraw, 'tiles');
  if (originalLabelDraw) labelApi.draw = timed(originalLabelDraw, 'labels');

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

  /* The tile path paints in its own tasks (a worker, or main-thread slices);
     wait until the tiles in view and around it are finished. */
  async function tilesIdle() {
    const T = FB.mapTiles, t0 = performance.now();
    M.request();
    await nextFrame();
    while (!T.idle() && performance.now() - t0 < 30000) await sleep(20);
    const settled = T.idle();
    if (!settled) out.notes.push('tiles were still painting after 30 s');
    M.request(); await nextFrame(); await nextFrame();
    return settled;
  }

  async function settleAtZoom() {
    if (input.zoom === null) { M.fitView(); M.request(); }
    else M.centerOn(input.center, input.zoom, true);
    await nextFrame(); await nextFrame();
    // the tile path starts each phase from finished tiles in view and around it
    if (input.tiles) await tilesIdle();
  }

  async function framePhase(count, act) {
    await settleAtZoom();
    if (input.tiles) FB.mapTiles.stats.sliceMaxMs = 0;
    const watcher = observeLongTasks();
    const frameMs = [], renderMs = [], tileDrawMs = [], labelMs = [], roughFrames = [];
    const slicesBefore = input.tiles ? FB.mapTiles.stats.slices : 0;
    let last = await nextFrame();
    const callsBefore = renderLog.calls;
    for (let i = 0; i < count; i++) {
      renderLog.sum = 0; parts.tiles = 0; parts.labels = 0;
      act(i);
      const stamp = await nextFrame();
      frameMs.push(round(stamp - last)); renderMs.push(round(renderLog.sum));
      tileDrawMs.push(round(parts.tiles)); labelMs.push(round(parts.labels));
      if (input.tiles) roughFrames.push(!!(FB.mapTiles.stats.frame && FB.mapTiles.stats.frame.rough));
      last = stamp;
    }
    const longTasks = await watcher.stop();
    return { frameMs:frameMs, renderMs:renderMs, renders:renderLog.calls - callsBefore,
      tileDrawMs:tileDrawMs, labelMs:labelMs,
      roughFrames:roughFrames.filter(Boolean).length,
      tileSlices:input.tiles ? FB.mapTiles.stats.slices - slicesBefore : null,
      longTasks:longTasks, tileSliceMaxMs:input.tiles ? round(FB.mapTiles.stats.sliceMaxMs) : null };
  }

  /* Diagnostic only, after the timed phases and outside frame timing: the
     same pan steps rendered at once, to split a pan render into the backdrop
     copy, label fitting, label painting (the names drawn again from the kept
     layout on a scratch canvas) and the rest, and at settlement zooms the
     render without the settlement layer. Nothing here feeds the timed
     samples above. */
  async function splitPhase(count, act) {
    await settleAtZoom();
    const out2 = { renderMs:[], tileDrawMs:[], labelMs:[], labelPaintMs:[], labelFitMs:[], otherMs:[],
      noSitesRenderMs:[], reused:0 };
    if (!labelApi || !originalLabelDraw) return out2;
    const scratch = document.createElement('canvas');
    scratch.width = M.canvas.width; scratch.height = M.canvas.height;
    const sctx = scratch.getContext('2d');
    const timedLabels = labelApi.draw;
    let args = null;
    labelApi.draw = function (ctx, sx, sy, z, titles) {
      args = [sctx, sx, sy, z, titles];
      return timedLabels.apply(this, arguments);
    };
    const sites = M.SITE_Z_MID !== undefined && M.zoom >= M.SITE_Z_MID && FB.world.sitesRender;
    try {
      for (let i = 0; i < count; i++) {
        act(i);
        renderLog.sum = 0; parts.tiles = 0; parts.labels = 0; args = null;
        M.render();
        const render = renderLog.sum, tiles = parts.tiles, labels = parts.labels;
        out2.renderMs.push(round(render)); out2.tileDrawMs.push(round(tiles)); out2.labelMs.push(round(labels));
        out2.otherMs.push(round(render - tiles - labels));
        if (args) {
          const reusedBefore = labelApi.stats.reusedFrames;
          const t0 = performance.now();
          originalLabelDraw.apply(labelApi, args);
          const paint = performance.now() - t0;
          if (labelApi.stats.reusedFrames > reusedBefore) {
            out2.reused++;
            out2.labelPaintMs.push(round(paint));
            out2.labelFitMs.push(round(Math.max(0, labels - paint)));
          }
        }
        if (sites) {
          FB.world.sitesRender = null;
          renderLog.sum = 0;
          try { M.render(); } finally { FB.world.sitesRender = sites; }
          out2.noSitesRenderMs.push(round(renderLog.sum));
        }
      }
    } finally {
      labelApi.draw = timedLabels;
      scratch.width = 0; scratch.height = 0;
    }
    M.request(); await nextFrame();
    return out2;
  }

  try {
    if (!M.canvas || !FB.world || !s || !UI || typeof UI.mapDirty !== 'function') throw new Error('The map is not ready');
    FB.game.setPaused(true);
    if (input.tiles) FB.mapTiles.setEnabled(true);
    const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
    const panStep = function (i) {
      M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
    };
    out.pan = await framePhase(input.samples.pan, panStep);
    out.zoomFrames = await framePhase(input.samples.zoom, function (i) {
      if (i % 2 === 0) M.zoomIn(); else M.zoomOut();
    });
    out.panSplit = await splitPhase(input.samples.pan, panStep);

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
    if (input.tiles) await tilesIdle();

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
    if (M.groundCanvases) M.groundCanvases().forEach(function (canvas) { add('keptGround', canvas); });
    Object.keys(M.dejureBorderCache || {}).forEach(function (mode) {
      if (M.dejureBorderCache[mode]) add('dejureBorderCache.' + mode + '.canvas', M.dejureBorderCache[mode].canvas);
    });
    // the weather wash, pen strokes and icon sheets (js/map_overlays.js)
    if (FB.mapOverlays) FB.mapOverlays.canvases().forEach(function (row) { add(row.name, row.canvas); });
    if (input.tiles) {
      FB.mapTiles.canvases().forEach(function (row) { add(row.name, row.canvas); });
      const T = FB.mapTiles;
      out.tiles = { enabled:T.active(), phone:T.isPhone(), density:T.density(), level:T.levelFor(M.zoom),
        tileCount:T.tileCount(), tileBytes:T.tileBytes(), retainedBytes:T.retainedBytes(), capBytes:T.capBytes(),
        groundPaints:T.stats.groundPaints, realmPaints:T.stats.realmPaints, evictions:T.stats.evictions,
        capBlocked:T.stats.capBlocked,
        paintMode:T.paintMode(), workerPaints:T.stats.workerPaints, bandPaints:T.stats.bandPaints,
        workerFailures:T.stats.workerFailures, slices:T.stats.slices,
        sliceMaxMs:{ pan:out.pan.tileSliceMaxMs, zoom:out.zoomFrames.tileSliceMaxMs },
        prepareMs:T.stats.prepareMs === null ? null : round(T.stats.prepareMs), prepareWhere:T.stats.prepareWhere,
        lookupBytes:T.lookupBytes(), usedBytes:T.usedBytes() };
    }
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
    if (originalTileDraw) tileApi.draw = originalTileDraw;
    if (originalLabelDraw) labelApi.draw = originalLabelDraw;
  }
  return out;
}

/* options.tiles turns the map tile path (js/map_tiles.js) on for the whole
   measurement; each phase then starts from finished tiles. */
async function measureMap(page, zoomKey, options) {
  const zoom = ZOOMS[zoomKey].zoom;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
  try {
    return await page.evaluate(measureInPage, { zoom:zoom, center:CENTER_COUNTY, samples:SAMPLES,
      stagedCounties:STAGED_COUNTIES, cpu:CPU_THROTTLE, tiles:!!(options && options.tiles) });
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
    await cdp.detach();
  }
}

/* Map name labels, measured at the zooms that show realm names. Runs in the
   page. input = { zooms:[null or zoom], center, samples }. For each zoom it
   records the realm name position search after an ownership-style
   invalidation, the label share of each pan frame, the searches run while
   panning (expected none), stationary frame reuse and the drawn labels by
   kind. It wraps FB.mapLabels.draw and FB.map.render only while measuring. */
async function measureLabelsInPage(input) {
  const M = FB.map, labels = FB.mapLabels;
  const originalDraw = labels.draw, originalRender = M.render;
  const log = { draw:0, render:0 };
  function nextFrame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  function round(value) { return Math.round(value * 100) / 100; }
  labels.draw = function () {
    const t0 = performance.now();
    try { return originalDraw.apply(this, arguments); } finally { log.draw += performance.now() - t0; }
  };
  M.render = function () {
    const t0 = performance.now();
    try { return originalRender.apply(this, arguments); } finally { log.render += performance.now() - t0; }
  };
  const out = [];
  try {
    FB.game.setPaused(true);
    for (const zoom of input.zooms) {
      if (zoom === null) M.fitView(); else M.centerOn(input.center, zoom, true);
      M.request(); await nextFrame(); labels.flush(); M.request(); await nextFrame();
      const band = labels.bandOf(M.zoom, M.dpr);
      const searchMs = [];
      for (let i = 0; i < input.samples.search; i++) {
        labels.invalidate();
        labels.realmLayout(band);
        const t0 = performance.now();
        labels.flush();
        searchMs.push(round(performance.now() - t0));
        M.request(); await nextFrame();
      }
      const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
      const panLabelMs = [], panRenderMs = [], panFrameMs = [];
      const searchesBefore = labels.stats.placements;
      let last = await nextFrame();
      for (let i = 0; i < input.samples.pan; i++) {
        log.draw = 0; log.render = 0;
        M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
        const stamp = await nextFrame();
        panLabelMs.push(round(log.draw)); panRenderMs.push(round(log.render)); panFrameMs.push(round(stamp - last));
        last = stamp;
      }
      const searchesWhilePanning = labels.stats.placements - searchesBefore;
      const reusedBefore = labels.stats.reusedFrames;
      for (let i = 0; i < input.samples.still; i++) M.render();
      const kinds = {};
      Object.keys(labels.KIND).forEach(function (name) {
        kinds[name] = labels.drawn.filter(function (label) { return label.kind === labels.KIND[name]; }).length;
      });
      out.push({ zoom:zoom, mapZoom:round(M.zoom), band:band, realmNamesPlaced:(labels.realmLayout(band) || { labels:[] }).labels.length,
        searchMs:searchMs, panLabelMs:panLabelMs, panRenderMs:panRenderMs, panFrameMs:panFrameMs,
        searchesWhilePanning:searchesWhilePanning, stillFrames:input.samples.still,
        stillFramesReused:labels.stats.reusedFrames - reusedBefore, drawnByKind:kinds });
    }
  } finally {
    labels.draw = originalDraw; M.render = originalRender;
  }
  return out;
}

const LABEL_ZOOMS = { far:null, middle:4 };
const LABEL_SAMPLES = { search:7, pan:30, still:10 };

async function measureLabels(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
  try {
    return await page.evaluate(measureLabelsInPage, { center:CENTER_COUNTY, samples:LABEL_SAMPLES,
      zooms:Object.keys(LABEL_ZOOMS).map(function (key) { return LABEL_ZOOMS[key]; }) });
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
    await cdp.detach();
  }
}

function buildLabelReport(raw, context) {
  const keys = Object.keys(LABEL_ZOOMS), zooms = {};
  raw.forEach(function (row, i) {
    zooms[keys[i]] = { mapZoom:row.mapZoom, band:row.band, realmNamesPlaced:row.realmNamesPlaced,
      drawnByKind:row.drawnByKind, searchesWhilePanning:row.searchesWhilePanning,
      stillFrames:row.stillFrames, stillFramesReused:row.stillFramesReused,
      measures:{
        realmSearchMs:{ samples:row.searchMs, summary:summarize(row.searchMs) },
        panLabelMs:{ samples:row.panLabelMs, summary:summarize(row.panLabelMs) },
        panRenderMs:{ samples:row.panRenderMs, summary:summarize(row.panRenderMs) },
        panFrameMs:{ samples:row.panFrameMs, summary:summarize(row.panFrameMs) }
      } };
  });
  return { project:context.project, profile:context.profile, viewport:context.viewport, ratio:context.ratio,
    cpuThrottle:CPU_THROTTLE, campaign:CAMPAIGN_CODE, center:CENTER_COUNTY, samplesRequested:LABEL_SAMPLES,
    zooms:zooms };
}

/* Presence of every figure, plus the label contract that panning reuses the
   searched positions and a still frame reuses the whole layout. */
function assertLabelsRecorded(report) {
  Object.keys(LABEL_ZOOMS).forEach(function (key) {
    const row = report.zooms[key];
    expect(row, key + ' label figures').toBeTruthy();
    finite(row.measures.realmSearchMs.samples, LABEL_SAMPLES.search, key + ' realm name search');
    finite(row.measures.panLabelMs.samples, LABEL_SAMPLES.pan, key + ' pan labels');
    finite(row.measures.panRenderMs.samples, LABEL_SAMPLES.pan, key + ' pan render');
    finite(row.measures.panFrameMs.samples, LABEL_SAMPLES.pan, key + ' pan frame');
    // a whole-world phone view may have no room for any realm name
    if (key !== 'far') expect(row.realmNamesPlaced, key + ' realm names placed').toBeGreaterThan(0);
    expect(row.searchesWhilePanning, key + ' searches while panning').toBe(0);
    expect(row.stillFramesReused, key + ' still frames reused').toBe(LABEL_SAMPLES.still);
  });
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
    tiles:raw.tiles || null,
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
    /* where the render time of a pan or zoom frame goes: the backdrop copy
       and the names; with tiles, frames copied without smoothing while the
       view moved and the painting tasks that ran during the phase */
    frameParts:{
      pan:{ tileDrawMs:summarize(raw.pan.tileDrawMs || []), labelMs:summarize(raw.pan.labelMs || []),
        // the frame interval beyond the render's own script time: browser raster, compositing and other tasks
        deliveryMs:summarize(raw.pan.frameMs.map(function (f, i) { return round2(f - raw.pan.renderMs[i]); })),
        roughFrames:raw.pan.roughFrames, tileSlices:raw.pan.tileSlices },
      // the same pan steps outside frame timing (diagnostic): see splitPhase
      panSplit:raw.panSplit ? { renderMs:summarize(raw.panSplit.renderMs), tileDrawMs:summarize(raw.panSplit.tileDrawMs),
        labelMs:summarize(raw.panSplit.labelMs), labelFitMs:summarize(raw.panSplit.labelFitMs),
        labelPaintMs:summarize(raw.panSplit.labelPaintMs), otherMs:summarize(raw.panSplit.otherMs),
        noSitesRenderMs:summarize(raw.panSplit.noSitesRenderMs), reused:raw.panSplit.reused } : null,
      zoom:{ tileDrawMs:summarize(raw.zoomFrames.tileDrawMs || []), labelMs:summarize(raw.zoomFrames.labelMs || []),
        roughFrames:raw.zoomFrames.roughFrames, tileSlices:raw.zoomFrames.tileSlices }
    },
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

/* Weather and resources on the map (js/map_overlays.js): the same pan with the
   weather layer off, with it on, and in the Resources view with it on, taken
   there and back in one campaign so the three share a runner's speed. Then the
   season changes in the Realm view, in the Weather view and without the
   layer. Installed in the
   page as window.e2eOverlays and driven by measureOverlays, which throttles
   the CPU only while something is measured. input = { zoom, center, frames,
   simple }; simple measures the Simple map detail instead of map tiles. */
function installOverlayMeasure(input) {
  const M = FB.map, O = FB.mapOverlays, T = FB.mapTiles, s = FB.state, originalRender = M.render;
  function nextFrame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function round(value) { return Math.round(value * 100) / 100; }
  let renderMs = 0, renderMaxMs = 0;
  M.render = function () {
    const t0 = performance.now();
    try { return originalRender.apply(this, arguments); }
    finally {
      const ms = performance.now() - t0;
      renderMs += ms; renderMaxMs = Math.max(renderMaxMs, ms);
    }
  };
  const supported = !!(window.PerformanceObserver && PerformanceObserver.supportedEntryTypes &&
    PerformanceObserver.supportedEntryTypes.indexOf('longtask') >= 0);
  const entries = [];
  let observer = null;
  if (supported) {
    observer = new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (entry) { entries.push(entry); });
    });
    observer.observe({ type:'longtask' });
  }
  async function longTasks(act) {
    await sleep(150);
    const from = performance.now();
    await act();
    const to = performance.now();
    await sleep(150);
    return entries.filter(function (entry) { return entry.startTime + entry.duration >= from && entry.startTime <= to; })
      .map(function (entry) { return round(entry.duration); });
  }
  // read before the last frames: each frame lists the tiles the cap holds back once more
  async function idle(phase) {
    const t0 = performance.now();
    function left() { return performance.now() - t0 < 30000; }
    function unfinished() { return !T.idle() || O.pending(); }
    M.request();
    await nextFrame(); await nextFrame();
    while (unfinished() && left()) await sleep(20);
    if (unfinished()) out.unsettled.push(phase + (O.pending() ? ' weather' : ' tiles'));
    M.request(); await nextFrame(); await nextFrame();
    const tilesEnd = performance.now();
    /* A frame may still ask for tiles in the new colors, and the kept ground
       (js/mapview.js) is painted in tasks of its own after them. All of it is
       finished once a few more frames painted nothing. Tiles the cap holds
       back are asked for in every frame and not painted. */
    function painted() {
      return [T.stats.realmPaints, T.stats.groundPaints, M.groundStats.late, M.groundStats.whole].join();
    }
    let before;
    do {
      before = painted();
      for (let i = 0; i < 3; i++) { M.request(); await nextFrame(); }
      while ((unfinished() || M.groundPending()) && left()) await sleep(20);
    } while (painted() !== before && left());
    if (unfinished() || M.groundPending() || painted() !== before) out.unsettled.push(phase + ' ground');
    return tilesEnd;
  }
  const arms = {
    off:function () { O.setWeatherOn(false); FB.ui.setMapMode('realm'); },
    on:function () { O.setWeatherOn(true); FB.ui.setMapMode('realm'); },
    resources:function () { O.setWeatherOn(true); FB.ui.setMapMode('resources'); }
  };
  const out = { arms:{}, seasons:[], unsettled:[], longTasksSupported:supported };
  const year = s.date.year, season = s.date.season;
  FB.game.setPaused(true);
  T.setEnabled(!input.simple);
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height);
  window.e2eOverlays = {
    // choose an arm and wait for its finished tiles
    prepare:async function (name) {
      if (name === 'weather') { O.setWeatherOn(true); FB.ui.setMapMode('weather'); } else arms[name]();
      if (input.zoom === null) M.fitView(); else M.centerOn(input.center, input.zoom, true);
      await idle(name);
    },
    pan:async function (name) {
      const arm = out.arms[name] = out.arms[name] ||
        { frameMs:[], renderMs:[], longTasksMs:[], paints:0, slices:0, recolors:0 };
      const before = { paints:O.stats.paints, slices:O.stats.slices, recolors:O.stats.recolors };
      arm.longTasksMs = arm.longTasksMs.concat(await longTasks(async function () {
        let last = await nextFrame();
        for (let i = 0; i < input.frames; i++) {
          renderMs = 0;
          M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
          const stamp = await nextFrame();
          arm.frameMs.push(round(stamp - last)); arm.renderMs.push(round(renderMs));
          last = stamp;
        }
      }));
      arm.paints += O.stats.paints - before.paints;
      arm.slices += O.stats.slices - before.slices;
      arm.recolors += O.stats.recolors - before.recolors;
      arm.drawn = { signs:O.stats.signs, icons:O.stats.icons };
      const rows = O.canvases().map(function (row) {
        return { name:row.name, bytes:row.canvas.width * row.canvas.height * 4 };
      });
      arm.bytes = { retained:T.retainedBytes(), cap:T.capBytes(), overlays:O.bytes(), rows:rows };
    },
    // twelve frames of a view that rests and changes nothing, for comparison with a season
    still:async function (view) {
      renderMaxMs = 0;
      const tasks = await longTasks(async function () {
        for (let i = 0; i < 12; i++) { M.request(); await nextFrame(); }
      });
      out.still = { view:view, longTasksMs:tasks, renderMs:round(renderMaxMs) };
    },
    /* the next season, followed until its weather, every tile and the kept
       ground are finished; ground says what was painted into that one, how long
       it went on after the tiles, and which of the long tasks began then.
       tilesAdded are those of the painted tiles that lie out of view and were
       not kept before: the cap leaves room for the ring around the view by what
       the weather's own canvases take, which changes with the weather */
    season:async function (view) {
      const paints = O.stats.paints, realmPaints = T.stats.realmPaints, t0 = performance.now();
      const kept = T.canvases().map(function (row) { return row.canvas; });
      const late = M.groundStats.late, whole = M.groundStats.whole;
      let tilesEnd = 0, end = 0;
      O.stats.slowestSlice = 0; T.stats.sliceMaxMs = 0; renderMaxMs = 0;
      const tasks = await longTasks(async function () {
        s.date.season++;
        if (s.date.season > 3) { s.date.season = 0; s.date.year++; }
        tilesEnd = await idle('season in ' + view);
        end = performance.now();
      });
      const ground = { late:M.groundStats.late - late, whole:M.groundStats.whole - whole, afterMs:round(end - tilesEnd),
        longTasksMs:entries.filter(function (entry) { return entry.startTime > tilesEnd && entry.startTime <= end; })
          .map(function (entry) { return round(entry.duration); }) };
      const inView = T.visibleKeys().map(function (key) { return 'mapTiles.' + key + '.view'; });
      const added = T.canvases().filter(function (row) {
        return /^mapTiles\..*\.view$/.test(row.name) && kept.indexOf(row.canvas) < 0 && inView.indexOf(row.name) < 0;
      }).length;
      out.seasons.push({ view:view, longTasksMs:tasks, ground:ground, paints:O.stats.paints - paints,
        tiles:T.stats.realmPaints - realmPaints, tilesAdded:added, weatherSliceMs:round(O.stats.slowestSlice),
        tileSliceMs:round(T.stats.sliceMaxMs), renderMs:round(renderMaxMs), wallMs:round(performance.now() - t0) });
    },
    close:function () {
      M.render = originalRender;
      s.date.year = year; s.date.season = season;
      if (observer) observer.disconnect();
      arms.on();
      delete window.e2eOverlays;
      return out;
    }
  };
}

async function measureOverlays(page, zoomKey, simple) {
  const cdp = await page.context().newCDPSession(page);
  function throttle(rate) { return cdp.send('Emulation.setCPUThrottlingRate', { rate:rate }); }
  async function measured(method, name) {
    await throttle(CPU_THROTTLE);
    await page.evaluate(function (call) { return window.e2eOverlays[call[0]](call[1]); }, [method, name]);
    await throttle(1);
  }
  function prepare(name) { return page.evaluate(function (arm) { return window.e2eOverlays.prepare(arm); }, name); }
  try {
    await page.evaluate(installOverlayMeasure, { zoom:ZOOMS[zoomKey].zoom, center:CENTER_COUNTY, frames:OVERLAY_ROUND,
      simple:!!simple });
    // there and back, so that no arm runs later than another on average; an
    // arm that follows itself, here and before the seasons, has its tiles
    for (const name of ['on', 'resources', 'off', 'off', 'resources', 'on']) {
      await prepare(name);
      await measured('pan', name);
    }
    for (const name of ['on', 'weather', 'off']) {
      await prepare(name);
      if (name === 'on') await measured('still', name);
      await measured('season', name);
    }
    const raw = await page.evaluate(function () { return window.e2eOverlays.close(); });
    Object.keys(raw.arms).forEach(function (name) {
      raw.arms[name].frameSummary = summarize(raw.arms[name].frameMs);
      raw.arms[name].renderSummary = summarize(raw.arms[name].renderMs);
    });
    return raw;
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 });
    await cdp.detach();
  }
}

module.exports = { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, SAMPLES, OVERLAY_ROUND, measureMap, buildReport,
  assertRecorded, measureOverlays, summarize };
module.exports.measureLabels = measureLabels;
module.exports.buildLabelReport = buildLabelReport;
module.exports.assertLabelsRecorded = assertLabelsRecorded;
