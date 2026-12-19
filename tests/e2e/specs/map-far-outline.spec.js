'use strict';
const fs = require('fs');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/armies.js', 'js/map_tiles.js', 'js/map_paint.js'
]);
const { test, expect } = require('../support/fixture');
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE, PROFILES, CPU_THROTTLE, summarize } = require('../support/game/map-performance');

/* Opt-in diagnostic (FB_MAP_OUTLINE=1), never acceptance evidence: how much
   of the far zoom frame the outlines around counties with troops take. Below
   zoom 1.35 js/armies.js strokes the outline of every such county twice, and
   FB.provinceOutline returns another path when map tiles are on. Each arm
   draws the same views of the same campaign in its own page:
     S   the map without tiles, as it is
     F   the map with tiles, as it is
     FO  tiles, with the outline paths of the map without tiles
     FC  tiles, with the same drawn edges chained into closed loops
     FN  tiles, without these outlines
     SD  no tiles, with the outline paths of the map with tiles
     SN  no tiles, without these outlines
   Only the path handed to the army overlay changes, in the page; hosts, names,
   terrain and every other layer draw as usual, and no game file changes.

   Laps of 30 steps, in this order: far, far again, far zoom steps, middle,
   close, far after both, far with no host, far with hosts in 30 counties.
   Frame samples are never traced. Arm F ends with the stroke cost of each kind
   of path on a canvas of its own and with still images of each kind. */
test.skip(process.env.FB_MAP_OUTLINE !== '1', 'Set FB_MAP_OUTLINE=1 to compare the troop county outlines.');

const FRAMES = 30, HOST_COUNTIES = 30, CENTER = 'ravenna';
const ARMS = {
  S:'no tiles as it is',
  F:'tiles as it is',
  FO:'tiles with the plain outline paths',
  FC:'tiles with chained drawn edges',
  FN:'tiles without outlines',
  SD:'no tiles with the drawn outline paths',
  SN:'no tiles without outlines'
};
const LAPS = [
  { name:'far1', view:'far' }, { name:'far2', view:'far' }, { name:'farZoom', view:'far', act:'zoom' },
  { name:'middle', view:'middle' }, { name:'close', view:'close' }, { name:'far3', view:'far' },
  { name:'farQuiet', view:'far', hosts:'none' }, { name:'farHosts', view:'far', hosts:'many' }
];

/* Runs in the page: the shared tools, the hosts of each workload and the arm. */
async function prepareArm(input) {
  const M = FB.map, T = FB.mapTiles, s = FB.state, w = FB.world, arm = input.arm;
  const P = window.outlineProbe = { arm:arm, calls:0, strokes:0 };
  P.frame = function () { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); };
  P.sleep = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };
  P.settle = async function () {
    M.request(); await P.frame(); await P.frame();
    const t0 = performance.now();
    while (!T.idle() && performance.now() - t0 < 30000) await P.sleep(20);
    if (FB.mapLabels) FB.mapLabels.flush();
    M.request(); await P.frame(); await P.frame();
    await P.sleep(600);
    M.request(); await P.frame(); await P.frame();
    return T.idle();
  };
  P.camera = function (view) {
    if (view === 'far') M.fitView();
    else M.centerOn(input.center, view === 'middle' ? 4 : 14, true);
  };
  FB.game.setPaused(true);
  FB.selectArmy(null);

  // the hosts the campaign starts with, none, and one in each of many counties
  const seen = {}, order = [input.center];
  seen[input.center] = true;
  for (let i = 0; i < order.length && order.length < input.counties; i++) {
    Object.keys(w.adj[order[i]] || {}).sort().forEach(function (id) {
      const pr = w.byId[id];
      if (!seen[id] && pr && !pr.wasteland && order.length < input.counties) { seen[id] = true; order.push(id); }
    });
  }
  const realms = Object.keys(s.realms).sort().filter(function (id) { return id !== 'player' && s.realms[id].alive; });
  P.hosts = { start:s.armies, none:[], many:order.map(function (pid, i) {
    const men = [150, 450, 1200, 800][i % 4];
    return { id:'outline-host-' + i, realm:realms[i % 3], at:pid, from:pid, men:men, size:men,
      units:{ levy:men }, path:[], moveLeft:0, supply:100 };
  }) };
  const counties = {};
  P.hosts.start.concat(P.hosts.many).forEach(function (a) { counties[a.at] = true; });
  P.counties = Object.keys(counties);
  P.startCounties = P.hosts.start.map(function (a) { return a.at; })
    .filter(function (id, i, all) { return all.indexOf(id) === i; });

  const original = P.original = FB.provinceOutline;
  P.gather = function (source) {
    const paths = {};
    P.counties.forEach(function (pid) { paths[pid] = source(pid); });
    return paths;
  };
  let paths = null;
  if (arm === 'FO') paths = P.gather(original);
  if (arm.charAt(0) === 'F' || arm === 'SD') T.setEnabled(true);
  P.camera('far');
  let settled = await P.settle();
  if (arm === 'SD') {
    paths = P.gather(original);
    T.setEnabled(false);
    settled = await P.settle() && settled;
  }
  if (arm === 'FC') paths = P.gather(FB.provinceShape);
  const none = arm.charAt(1) === 'N';
  P.use = function (pick) {
    FB.provinceOutline = function (pid) { P.calls++; return pick(pid); };
  };
  P.use(none ? function () { return null; } : paths ? function (pid) { return paths[pid] || null; } : original);
  settled = await P.settle() && settled;
  return { settled:settled, tiles:T.active(), canvas:[M.canvas.width, M.canvas.height], dpr:M.dpr, farZoom:M.zoom,
    world:[w.W, w.H], cores:navigator.hardwareConcurrency, selected:M.selected, dejure:M.dejureBorderMode,
    startHosts:P.hosts.start.length, startCounties:P.startCounties, manyCounties:P.hosts.many.length,
    tileBytes:T.active() ? T.usedBytes() : 0 };
}

/* Runs in the page: bring one lap's view and hosts to rest. */
async function restLap(lap) {
  const P = window.outlineProbe;
  FB.state.armies = P.hosts[lap.hosts || 'start'];
  P.camera(lap.view);
  return P.settle();
}

/* Runs in the page: one timed lap. The strokes drawn to the map are counted
   in one more frame after it, so nothing is wrapped while it is timed except
   the render and the outline lookup. */
async function timeLap(input) {
  const M = FB.map, T = FB.mapTiles, P = window.outlineProbe;
  const step = 0.05 * Math.min(M.canvas.width, M.canvas.height), render = M.render;
  const round = function (value) { return Math.round(value * 100) / 100; };
  let sum = 0, renders = 0;
  M.render = function () {
    const t0 = performance.now();
    try { return render.apply(this, arguments); } finally { sum += performance.now() - t0; renders++; }
  };
  const tasks = [];
  const observer = new PerformanceObserver(function (list) {
    list.getEntries().forEach(function (entry) { tasks.push(entry.duration); });
  });
  observer.observe({ type:'longtask' });
  const work = function () {
    const t = T.stats;
    return [t.slices, t.groundPaints, t.realmPaints, t.workerPaints, t.bandPaints, t.evictions, t.capBlocked];
  };
  const before = work(), frameMs = [], renderMs = [];
  const zoom = M.zoom;
  P.calls = 0;
  try {
    let last = await P.frame();
    for (let i = 0; i < input.count; i++) {
      sum = 0;
      if (input.lap.act === 'zoom') { if (i % 2 === 0) M.zoomIn(); else M.zoomOut(); }
      else M.panBy(Math.round(Math.cos(i * 0.5) * step), Math.round(Math.sin(i * 0.5) * step));
      const stamp = await P.frame();
      frameMs.push(round(stamp - last)); renderMs.push(round(sum));
      last = stamp;
    }
  } finally { M.render = render; }
  const after = work(), calls = P.calls;
  await P.sleep(150);
  observer.takeRecords().forEach(function (entry) { tasks.push(entry.duration); });
  observer.disconnect();
  let strokes = 0;
  const ctx = M.ctx;
  ctx.stroke = function () { strokes++; return CanvasRenderingContext2D.prototype.stroke.apply(ctx, arguments); };
  try { M.render(); } finally { delete ctx.stroke; }
  return { zoom:zoom, frameMs:frameMs, renderMs:renderMs, renders:renders, longTasks:tasks.map(round),
    outlineCalls:calls, strokes:strokes, tiles:T.active(),
    work:after.map(function (value, i) { return value - before[i]; }) };
}

/* Runs in the page after every lap of arm F: what each kind of path holds,
   what building and stroking it costs, and how the map looks with it. */
async function inspectPaths(input) {
  const M = FB.map, T = FB.mapTiles, P = window.outlineProbe, w = FB.world;
  const round = function (value) { return Math.round(value * 100) / 100; };
  const proto = Path2D.prototype, moveTo = proto.moveTo, lineTo = proto.lineTo;
  FB.state.armies = P.hosts.start;
  function build(source) {
    P.counties.forEach(function (pid) {
      const pr = w.byId[pid];
      pr._outline = null; pr._drawnOutline = null; pr._drawnShape = null;
    });
    const t0 = performance.now(), paths = P.gather(source), buildMs = performance.now() - t0;
    // built once more with the calls counted
    P.counties.forEach(function (pid) {
      const pr = w.byId[pid];
      pr._outline = null; pr._drawnOutline = null; pr._drawnShape = null;
    });
    const counts = {};
    let moves = 0, lines = 0;
    proto.moveTo = function () { moves++; return moveTo.apply(this, arguments); };
    proto.lineTo = function () { lines++; return lineTo.apply(this, arguments); };
    try {
      P.counties.forEach(function (pid) { moves = 0; lines = 0; source(pid); counts[pid] = [moves, lines]; });
    } finally { proto.moveTo = moveTo; proto.lineTo = lineTo; }
    return { paths:paths, buildMs:buildMs, counts:counts };
  }
  const kinds = {};
  T.setEnabled(false);
  await P.settle();
  kinds.plain = build(P.original);
  T.setEnabled(true);
  P.camera('far');
  const settled = await P.settle();
  kinds.drawn = build(P.original);
  kinds.chained = build(FB.provinceShape);

  const out = { settled:settled, kinds:{}, stroke:{}, images:{} };
  const total = function (counts, list, at) {
    return list.reduce(function (sum, pid) { return sum + counts[pid][at]; }, 0);
  };
  const many = P.hosts.many.map(function (a) { return a.at; });
  Object.keys(kinds).forEach(function (key) {
    const k = kinds[key];
    out.kinds[key] = { buildMs:round(k.buildMs), counties:P.counties.length,
      start:{ moves:total(k.counts, P.startCounties, 0), lines:total(k.counts, P.startCounties, 1) },
      many:{ moves:total(k.counts, many, 0), lines:total(k.counts, many, 1) } };
  });

  // stroke cost: the overlay's two strokes per county, then one pixel read to make them happen
  const canvas = document.createElement('canvas');
  canvas.width = M.canvas.width; canvas.height = M.canvas.height;
  const ctx = canvas.getContext('2d'), z = M.zoom, dpr = M.dpr, sx = M.viewX, sy = M.viewY;
  function strokeAll(paths, list) {
    const t0 = performance.now();
    ctx.fillStyle = '#123456';
    ctx.fillRect(0, 0, 1, 1);
    if (paths) {
      ctx.save();
      ctx.scale(z, z); ctx.translate(-sx, -sy);
      ctx.lineCap = 'square'; ctx.lineJoin = 'round';
      list.forEach(function (pid) {
        ctx.strokeStyle = 'rgba(10,15,20,0.75)'; ctx.lineWidth = 3.6 * dpr / z; ctx.stroke(paths[pid]);
        ctx.strokeStyle = '#3fae4a'; ctx.lineWidth = 2.0 * dpr / z; ctx.stroke(paths[pid]);
      });
      ctx.restore();
    }
    ctx.getImageData(0, 0, 1, 1);
    return round(performance.now() - t0);
  }
  [['start', P.startCounties], ['many', many]].forEach(function (set) {
    const rows = { nothing:[], plain:[], drawn:[], chained:[] };
    for (let i = 0; i < input.repeats + 2; i++) {
      Object.keys(rows).forEach(function (key) {
        const ms = strokeAll(key === 'nothing' ? null : kinds[key].paths, set[1]);
        if (i > 1) rows[key].push(ms);
      });
    }
    out.stroke[set[0]] = rows;
  });
  canvas.width = 0; canvas.height = 0;

  // the same still frame with each kind, fitted and just below the overlay's limit
  const views = { fitted:function () { M.fitView(); }, near:function () { M.centerOn(input.center, 1.3, true); } };
  for (const view of Object.keys(views)) {
    views[view]();
    await P.settle();
    const row = out.images[view] = { zoom:M.zoom, png:{}, against:{} };
    let drawn = null;
    ['drawn', 'plain', 'chained'].forEach(function (key) {
      P.use(function (pid) { return kinds[key].paths[pid] || null; });
      M.render();
      const data = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
      row.png[key] = M.canvas.toDataURL('image/png');
      if (!drawn) { drawn = data; return; }
      let over16 = 0, over64 = 0, max = 0;
      for (let i = 0; i < data.length; i += 4) {
        const d = Math.max(Math.abs(data[i] - drawn[i]), Math.abs(data[i + 1] - drawn[i + 1]),
          Math.abs(data[i + 2] - drawn[i + 2]));
        if (d > 16) over16++;
        if (d > 64) over64++;
        if (d > max) max = d;
      }
      row.against[key] = { pixels:data.length / 4, over16:over16, over64:over64, max:max };
    });
  }
  return out;
}

Object.keys(PROFILES).forEach(function (profileKey) {
  const profile = PROFILES[profileKey];
  test.describe(profileKey + ' troop county outlines', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });
    Object.keys(ARMS).forEach(function (arm) {
      test('outline arm ' + arm + ': ' + ARMS[arm], async function ({ page }, testInfo) {
        test.skip(testInfo.project.name !== 'chromium-served', 'Measured in Chromium.');
        test.setTimeout(300000);
        const report = { profile:profileKey, arm:arm, order:process.env.FB_MAP_OUTLINE_ORDER || null,
          cpuThrottle:CPU_THROTTLE, campaign:CAMPAIGN_CODE, laps:{} };
        await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
        const cdp = await page.context().newCDPSession(page);
        try {
          report.setup = await page.evaluate(prepareArm, { arm:arm, center:CENTER, counties:HOST_COUNTIES });
          await cdp.send('Emulation.setCPUThrottlingRate', { rate:CPU_THROTTLE });
          for (const lap of LAPS) {
            const settled = await page.evaluate(restLap, lap);
            await cdp.send('HeapProfiler.collectGarbage');
            const row = await page.evaluate(timeLap, { count:FRAMES, lap:lap });
            row.settled = settled;
            row.frame = summarize(row.frameMs); row.render = summarize(row.renderMs);
            report.laps[lap.name] = row;
          }
          if (arm === 'F') {
            report.inspect = await page.evaluate(inspectPaths, { repeats:15, center:CENTER });
            Object.keys(report.inspect.images).forEach(function (view) {
              const png = report.inspect.images[view].png;
              Object.keys(png).forEach(function (key) {
                fs.writeFileSync(testInfo.outputPath('outline-' + profileKey + '-' + view + '-' + key + '.png'),
                  Buffer.from(png[key].split(',')[1], 'base64'));
              });
              delete report.inspect.images[view].png;
            });
            Object.keys(report.inspect.stroke).forEach(function (set) {
              const rows = report.inspect.stroke[set];
              Object.keys(rows).forEach(function (key) { rows[key] = { samples:rows[key], summary:summarize(rows[key]) }; });
            });
          }
        } finally {
          await cdp.send('Emulation.setCPUThrottlingRate', { rate:1 }).catch(function () {});
          await cdp.detach().catch(function () {});
          fs.writeFileSync(testInfo.outputPath('outline-' + profileKey + '-' + arm + '.json'), JSON.stringify(report, null, 2));
          const digest = { profile:profileKey, arm:arm, order:report.order, setup:report.setup, laps:{}, inspect:report.inspect };
          Object.keys(report.laps).forEach(function (name) {
            const row = report.laps[name];
            digest.laps[name] = { zoom:row.zoom, frame:[row.frame.median, row.frame.p95, row.frame.mean],
              render:[row.render.median, row.render.p95], longTasks:row.longTasks.length,
              calls:row.outlineCalls, strokes:row.strokes, work:row.work };
          });
          console.log('map-outline-arm ' + JSON.stringify(digest));
        }
        expect(report.setup.settled, 'tiles finished').toBe(true);
        expect(report.setup.tiles).toBe(arm.charAt(0) === 'F');
        expect(report.setup.startCounties.length, 'counties with troops at the start').toBeGreaterThan(0);
        LAPS.forEach(function (lap) {
          const row = report.laps[lap.name];
          expect(row.frameMs.length).toBe(FRAMES);
          expect(row.tiles).toBe(arm.charAt(0) === 'F');
          expect(row.settled, lap.name + ' at rest').toBe(true);
          if (lap.hosts === 'none' || (row.zoom >= 1.35 && lap.act !== 'zoom')) {
            expect(row.outlineCalls, lap.name + ' asks for no outline').toBe(0);
          } else if (row.zoom < 1.35) expect(row.outlineCalls, lap.name + ' asks for outlines').toBeGreaterThan(0);
        });
      });
    });
  });
});
