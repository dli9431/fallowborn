'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/main.js',
  'js/model.js',
  'js/station.js',
  'js/items.js',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_styles.js',
  'js/portrait_garments.js',
  'js/portrait_item_art.js',
  'js/portrait_anatomy.js',
  'js/portrait_poses.js',
  'js/portrait_figure.js',
  'js/portrait_body_kinds.js',
  'js/portrait_armour.js',
  'js/portrait_cloaks.js',
  'js/portrait_finish.js',
  'js/portrait_carry.js',
  'data/cultures.js',
  'data/eras.js',
  'data/map_data.js',
  'data/looks.js',
  'data/looks_east.js',
  'data/looks_south.js',
  'data/looks_west.js',
  'data/wardrobes.js',
  'data/wardrobes_east.js',
  'data/wardrobes_south.js',
  'data/wardrobes_west.js',
  'data/item_art_east.js',
  'data/item_art_south.js',
  'data/item_art_west.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, targetUrl } = require('../support/game/navigation');
const { installPageGuards } = require('../support/page-contract');

/* Figure and bust paint budget: a diagnostic that measures the cost of a
   cold figure paint, a cold bust paint and boot to the title screen at
   device pixel ratios 1 and 2, and writes the medians to the report as
   annotations (and to the test output) so later appearance work can be
   compared with this workload. Its assertions check that every sample
   measured what it claims: the requested ratio, one cold render per paint
   from a cleared cache, painted pixels, the same workload every round and a
   boot without browser faults. It also holds each median to a budget (LIMIT
   below), as a multiple of a fixed calibration drawing timed in the same
   run, so that a slower or faster runner does not decide the result.
   After the timed rounds it reports a stage diagnostic (measureStages
   below) that ranks where a figure's paint cost lies, held to no limit.

   The cases run in order in one worker so that no two samples compete for
   the processor. Timing comes from Chromium: other engines skip. */
test.skip(function ({ browserName }) { return browserName !== 'chromium'; },
  'The paint budget baseline is measured in Chromium.');

/* The fixed character set: regions, sexes, ages, ranks and loadouts that
   exercise garments, headwear, grooming and held item art in three eras.
   Ids are content ids every start defines. */
const CHARACTERS = [
  { key:'frankish-knight', sex:'m', age:34, year:867, culture:'frankish', religion:'catholic', tier:3,
    loadout:{ body:'knightly_mail', head:'nasal_helm', rightHand:'pattern_welded_sword', leftHand:'kite_shield' } },
  { key:'frankish-lady', sex:'f', age:28, year:867, culture:'frankish', religion:'catholic', tier:2, loadout:{} },
  { key:'english-freeman', sex:'m', age:45, year:867, culture:'english', religion:'catholic', tier:0,
    loadout:{ body:'padded_jack', rightHand:'keen_seax', waist:'leather_belt', feet:'turnshoe_boots' } },
  { key:'norse-raider', sex:'m', age:30, year:867, culture:'norse', religion:'norse_pagan', tier:1,
    loadout:{ leftHand:'round_shield', head:'mail_coif' } },
  { key:'greek-matron', sex:'f', age:40, year:867, culture:'greek', religion:'orthodox', tier:4,
    loadout:{ neck:'devotional_pendant' } },
  { key:'rus-retainer', sex:'m', age:25, year:867, culture:'rus', religion:'slavic_pagan', tier:2,
    loadout:{ body:'lamellar_cuirass', rightHand:'steppe_bow' } },
  { key:'arabic-elder', sex:'m', age:58, year:867, culture:'arabic', religion:'sunni', tier:3, loadout:{} },
  { key:'magyar-rider', sex:'m', age:22, year:867, culture:'magyar', religion:'tengri', tier:1,
    loadout:{ rightHand:'steppe_bow', head:'mail_coif' } },
  { key:'frankish-girl', sex:'f', age:9, year:867, culture:'frankish', religion:'catholic', tier:2, loadout:{} },
  { key:'late-antique-greek', sex:'m', age:38, year:476, culture:'greek', religion:'orthodox', tier:4, loadout:{} },
  { key:'high-medieval-knight', sex:'m', age:36, year:1204, culture:'frankish', religion:'catholic', tier:3,
    loadout:{ body:'knightly_mail', head:'nasal_helm', rightHand:'pattern_welded_sword', leftHand:'kite_shield' } },
  { key:'high-medieval-woman', sex:'f', age:31, year:1204, culture:'english', religion:'catholic', tier:1, loadout:{} }
];
/* Paint rounds after one discarded warm-up round, and boots after one
   discarded warm-up boot. */
const PAINT_ROUNDS = 9;
/* Limits, as multiples of the calibration median from the same run. They
   were set from three runs of this spec (chromium-served, GitHub Actions)
   on runners whose calibration took 9.0 to 12.7 ms at DPR 1, where the
   highest ratios were: figure 1.085 (DPR 1) and 1.539 (DPR 2), bust 0.347
   and 0.323, boot to title 204.2 and 134.9, boot script time 97.9 and
   63.2. The figure limit leaves half as much again as room for more
   figure detail; the bust and boot limits leave a quarter for the spread
   between runners. The first recorded medians, before the figures and
   garments batch, were a 3.75 ms figure and 2.55 ms bust at DPR 1. */
const LIMIT = {
  1:{ figure:1.65, bust:0.45, title:255, script:122 },
  2:{ figure:2.35, bust:0.42, title:169, script:79 }
};
const BOOT_SAMPLES = 5;
const DPRS = [1, 2];

function round2(value) { return Math.round(value * 100) / 100; }
function round4(value) { return Math.round(value * 10000) / 10000; }
function sorted(values) { return values.slice().sort(function (a, b) { return a - b; }); }
function quantile(values, q) {
  const list = sorted(values);
  if (!list.length) return null;
  const at = (list.length - 1) * q, low = Math.floor(at), high = Math.ceil(at);
  return round2(list[low] + (list[high] - list[low]) * (at - low));
}
function summary(values) {
  const list = sorted(values);
  return { samples:list.length, medianMs:quantile(list, 0.5), p90Ms:quantile(list, 0.9),
    minMs:round2(list[0]), maxMs:round2(list[list.length - 1]) };
}

function report(testInfo, type, figures) {
  const row = Object.assign({ project:testInfo.project.name }, figures);
  testInfo.annotations.push({ type:type, description:JSON.stringify(row) });
  console.log('figure-paint-budget ' + type + ' ' + JSON.stringify(row));
}

/* Runs in the page: a fixed drawing that never changes with the game,
   timed the same way as a paint (fresh canvas, one-pixel read at the end).
   Paint and boot times are held as multiples of its median from the same
   run, so a slower or faster runner moves both and the ratio stays put.
   It builds curved outlines in script and fills them with gradients and
   strokes, the same kind of work a figure paint does. Do not change it:
   the recorded ratios below are measured against this exact workload.
   Installed in the page as window.__fbPaintCalibration. */
function installCalibration() {
  window.__fbPaintCalibration = function (width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const started = performance.now();
    const ctx = canvas.getContext('2d');
    const side = Math.min(width, height);
    for (let i = 0; i < 120; i++) {
      const cx = width * (0.15 + 0.7 * ((i * 37) % 101) / 100);
      const cy = height * (0.1 + 0.8 * ((i * 53) % 103) / 102);
      const r = side * (0.04 + 0.12 * ((i * 17) % 11) / 10);
      const shade = 40 + (i * 29) % 160;
      const gradient = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      gradient.addColorStop(0, 'rgba(' + shade + ',' + (220 - shade) + ',90,0.85)');
      gradient.addColorStop(1, 'rgba(30,' + shade + ',' + (240 - shade) + ',0.6)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      let last = null;
      for (let k = 0; k <= 16; k++) {
        const a = k / 16 * Math.PI * 2;
        const w = r * (0.7 + 0.3 * Math.sin(a * 3 + i));
        const point = [cx + Math.cos(a) * w, cy + Math.sin(a) * w * 1.3];
        if (!last) ctx.moveTo(point[0], point[1]);
        else ctx.bezierCurveTo(last[0] + w * 0.2, last[1] - w * 0.1, point[0] - w * 0.1, point[1] + w * 0.2,
          point[0], point[1]);
        last = point;
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1 + i % 3;
      ctx.strokeStyle = 'rgba(40,30,20,0.6)';
      ctx.stroke();
    }
    canvas.getContext('2d').getImageData(width >> 1, height >> 2, 1, 1);
    return performance.now() - started;
  };
}

/* Calibration drawings per boot, timed in the booted page after the title. */
const BOOT_CALIBRATIONS = 12;

/* Runs in the page: builds the sitters (character, state and options) for
   the fixed character set. Installed as window.__fbPaintSitters. */
function installSitters() {
  window.__fbPaintSitters = function (characters) {
    function era(year) { return year < 600 ? 'late_antique' : year < 1066 ? 'early_medieval' : 'high_medieval'; }
    return characters.map(function (row, index) {
      const state = { start:{ id:'867', era:era(row.year) }, date:{ year:row.year, season:0, day:1 },
        chars:{}, itemInstances:{}, player:null };
      const c = { id:'paint-budget-' + row.key, name:'Sitter ' + row.key, sex:row.sex, born:row.year - row.age,
        culture:row.culture, religion:row.religion, dyn:'of Sitters', health:8, traits:[], station:row.tier,
        role:'none' };
      const loadout = {};
      Object.keys(row.loadout).forEach(function (slot, n) {
        loadout[slot] = { defId:row.loadout[slot], quality:'plain', visualSeed:31 + index * 7 + n };
      });
      state.chars[c.id] = c;
      return { key:row.key, c:c, state:state, opts:{ tier:row.tier, profession:'none', loadout:loadout } };
    });
  };
}

/* Stage rounds after one discarded warm-up round. */
const STAGE_ROUNDS = 5;
/* The canvas calls the stage diagnostic counts. */
const COUNTED_CALLS = ['save', 'clip', 'fill', 'stroke', 'fillRect', 'drawImage', 'createLinearGradient',
  'createRadialGradient', 'createPattern', 'beginPath', 'moveTo', 'lineTo', 'bezierCurveTo',
  'quadraticCurveTo', 'arc', 'ellipse'];

/* Runs in the page, after the timed rounds and apart from them: a
   diagnostic that splits each character's cold figure paint by stage, to
   show where a figure's paint cost lies. It wraps the figure body painter
   so the body paints one layer at a time (the pipeline's own single-layer
   view), makes the canvas finish its work after each layer with a
   one-pixel read, and times each layer, the figure state the painter
   builds on every call (timed alone with a layer name that paints
   nothing) and the rest of the paint (head, neck, inset panels and the
   copy to the target) as the whole paint less the body. Each layer's time
   still includes one state build. The extra reads add work, so the stage
   times sum to more than a plain paint: they rank the stages and are held
   to no limit. One further untimed round counts the canvas calls each
   stage makes, and one plain paint per character checks the staged paint
   draws the same figure. Restores the painter and the canvas methods. */
function measureStages(input) {
  const F = FB.portraitFigure, original = F.paint, P = CanvasRenderingContext2D.prototype;
  const dpr = FB.portraitDpr, size = [Math.round(192 * dpr), Math.round(360 * dpr)];
  const layers = F.layers.filter(function (layer) { return layer !== 'neck' && layer !== 'insets'; });
  const sitters = window.__fbPaintSitters(input.characters);
  let timing = null, bucket = 'outside', counts = null;
  const saved = {};
  function digest(canvas) {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 0;
    for (let i = 0; i < data.length; i++) hash = (hash * 31 + data[i]) | 0;
    return hash;
  }
  function paint(sitter) {
    const canvas = document.createElement('canvas');
    canvas.width = size[0]; canvas.height = size[1];
    FB.clearPortraitCache();
    const started = performance.now();
    FB.paintPaperDoll(canvas, sitter.c, sitter.state, sitter.opts);
    canvas.getContext('2d').getImageData(size[0] >> 1, size[1] >> 2, 1, 1);
    return { ms:performance.now() - started, canvas:canvas };
  }
  F.paint = function (ctx, scaffold, descriptor, q, view) {
    if (view || descriptor.previewView || !timing) return original.apply(this, arguments);
    const self = this;
    function flush() { ctx.getImageData(0, 0, 1, 1); }
    flush();
    bucket = 'state';
    let started = performance.now();
    original.call(self, ctx, scaffold, descriptor, q, { layer:'(state only)' });
    flush();
    timing.state = performance.now() - started;
    let fig = null;
    layers.forEach(function (layer) {
      bucket = layer;
      started = performance.now();
      fig = original.call(self, ctx, scaffold, descriptor, q, { layer:layer });
      flush();
      timing[layer] = performance.now() - started;
    });
    bucket = 'outside';
    return fig;
  };
  const out = { dpr:dpr, layers:layers, rows:{}, calls:{}, same:{}, restored:false };
  try {
    sitters.forEach(function (sitter) {
      const plain = digest(paint(sitter).canvas);
      const rows = [];
      for (let round = 0; round <= input.rounds; round++) {
        timing = {};
        const whole = paint(sitter);
        let body = timing.state;
        layers.forEach(function (layer) { body += timing[layer]; });
        timing.outside = whole.ms - body;
        timing.total = whole.ms;
        if (round === 0) out.same[sitter.key] = digest(whole.canvas) === plain;
        else rows.push(timing);
      }
      out.rows[sitter.key] = rows;
    });
    counts = {};
    input.counted.forEach(function (name) {
      saved[name] = P[name];
      P[name] = function () {
        const row = counts[bucket] || (counts[bucket] = {});
        row[name] = (row[name] || 0) + 1;
        return saved[name].apply(this, arguments);
      };
    });
    sitters.forEach(function (sitter) {
      timing = {};
      bucket = 'outside';
      paint(sitter);
    });
    out.calls = counts;
  } finally {
    Object.keys(saved).forEach(function (name) { P[name] = saved[name]; });
    F.paint = original;
    timing = null;
    FB.clearPortraitCache();
  }
  out.restored = F.paint === original && input.counted.every(function (name) {
    return !saved[name] || P[name] === saved[name];
  });
  return out;
}

/* Runs in the page: paints every character as a cold bust and a cold
   figure, clearing the portrait cache before each paint, and times each
   paint through a one-pixel read that makes the canvas finish its work.
   One calibration drawing runs beside each character's pair of paints. */
function measurePaints(input) {
  const dpr = FB.portraitDpr;
  const bustSize = [Math.round(96 * dpr), Math.round(108 * dpr)];
  const figureSize = [Math.round(192 * dpr), Math.round(360 * dpr)];
  const sitters = window.__fbPaintSitters(input.characters);
  function paint(sitter, kind) {
    const size = kind === 'figure' ? figureSize : bustSize;
    const canvas = document.createElement('canvas');
    canvas.width = size[0]; canvas.height = size[1];
    FB.clearPortraitCache();
    const started = performance.now();
    if (kind === 'figure') FB.paintPaperDoll(canvas, sitter.c, sitter.state, sitter.opts);
    else FB.paintPortrait(canvas, sitter.c, sitter.state.date.year, Object.assign({ state:sitter.state }, sitter.opts));
    const pixel = canvas.getContext('2d').getImageData(size[0] >> 1, size[1] >> 2, 1, 1).data;
    const ms = performance.now() - started;
    return { ms:ms, cold:FB.portraitCacheStats().coldRenders,
      pixel:[pixel[0], pixel[1], pixel[2], pixel[3]].join(',') };
  }
  const out = { dpr:dpr, bustSize:bustSize, figureSize:figureSize, rounds:[], calibration:[], faults:[] };
  for (let round = 0; round <= input.rounds; round++) {
    const rows = {}, calibration = [];
    sitters.forEach(function (sitter, index) {
      /* Alternate which kind goes first so neither always follows the other. */
      const order = (round + index) % 2 ? ['figure', 'bust'] : ['bust', 'figure'];
      const row = {};
      order.forEach(function (kind) { row[kind] = paint(sitter, kind); });
      calibration.push(window.__fbPaintCalibration(figureSize[0], figureSize[1]));
      rows[sitter.key] = row;
    });
    out.rounds.push(rows);
    out.calibration.push(calibration);
  }
  FB.clearPortraitCache();
  return out;
}

/* Installed before the document loads: reports the moment the title shell
   is ready (the boot class leaves the document and bootReady is set, in the
   same task) through the exposed binding. */
function observeTitle() {
  if (window.top !== window) return;
  let sent = false;
  const observer = new MutationObserver(function () {
    const root = document.documentElement;
    if (sent || !root || root.classList.contains('boot-loading') ||
      !(window.FB && FB.game && FB.game.bootReady)) return;
    sent = true;
    observer.disconnect();
    window.__fbPaintBudgetTitle(performance.now());
  });
  observer.observe(document, { attributes:true, attributeFilter:['class'], subtree:true });
}

/* One boot in a fresh context: wall time from navigation start to the
   title, and the renderer's script and task time read from Chromium's
   Performance metrics at that moment. */
async function measureBoot(browser, testInfo, dpr) {
  const context = await browser.newContext({ deviceScaleFactor:dpr });
  try {
    const page = await context.newPage();
    const guard = installPageGuards(page);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    let settle;
    const titled = new Promise(function (resolve, reject) { settle = { resolve:resolve, reject:reject }; });
    await page.exposeBinding('__fbPaintBudgetTitle', function (source, titleMs) {
      return cdp.send('Performance.getMetrics').then(function (result) {
        const metrics = {};
        result.metrics.forEach(function (row) { metrics[row.name] = row.value; });
        settle.resolve({ titleMs:titleMs, scriptMs:metrics.ScriptDuration * 1000,
          taskMs:metrics.TaskDuration * 1000 });
      }, settle.reject);
    });
    await page.addInitScript(observeTitle);
    await page.goto(targetUrl(testInfo), { waitUntil:'domcontentloaded' });
    const sample = await titled;
    expect(await page.evaluate(function () { return [FB.portraitDpr, !!FB.game.bootReady]; })).toEqual([dpr, true]);
    await page.evaluate(installCalibration);
    sample.calibrationMs = await page.evaluate(function (input) {
      const out = [];
      for (let i = 0; i < input.count; i++) out.push(window.__fbPaintCalibration(192 * input.dpr, 360 * input.dpr));
      return out;
    }, { count:BOOT_CALIBRATIONS, dpr:dpr });
    expect(guard.faults, 'browser contract faults').toEqual([]);
    return sample;
  } finally {
    await context.close();
  }
}

for (const dpr of DPRS) {
  test.describe('at device pixel ratio ' + dpr, function () {
    test.use({ deviceScaleFactor:dpr });

    test('cold figure and bust paint of the fixed character set at DPR ' + dpr,
      async function ({ page }, testInfo) {
        await openGame(page, testInfo);
        /* The figure-only painter files load on the first figure paint; load
           them first so every timed paint is a real cold render. */
        const figureFiles = await page.evaluate(function () {
          return new Promise(function (resolve) {
            FB.figureFiles.load(function (error) { resolve([!error, FB.figureFiles.ready()]); });
          });
        });
        expect(figureFiles, 'figure files loaded').toEqual([true, true]);
        await page.evaluate(installCalibration);
        await page.evaluate(installSitters);
        const result = await page.evaluate(measurePaints, { characters:CHARACTERS, rounds:PAINT_ROUNDS });
        expect(result.dpr).toBe(dpr);
        expect(result.bustSize).toEqual([96 * dpr, 108 * dpr]);
        expect(result.figureSize).toEqual([192 * dpr, 360 * dpr]);
        expect(result.rounds.length).toBe(PAINT_ROUNDS + 1);
        const samples = { figure:[], bust:[] }, first = { figure:[], bust:[] }, perCharacter = {};
        CHARACTERS.forEach(function (row) {
          const reference = result.rounds[0][row.key];
          perCharacter[row.key] = { figure:[], bust:[] };
          ['figure', 'bust'].forEach(function (kind) {
            /* Painted, not blank, and every paint a single cold render. */
            expect(reference[kind].pixel, row.key + ' ' + kind + ' painted').not.toBe('0,0,0,0');
            result.rounds.forEach(function (rows, round) {
              const paint = rows[row.key][kind];
              expect(paint.cold, row.key + ' ' + kind + ' round ' + round + ' cold').toBe(1);
              expect(paint.pixel, row.key + ' ' + kind + ' round ' + round + ' same workload')
                .toBe(reference[kind].pixel);
              expect(paint.ms, row.key + ' ' + kind + ' round ' + round + ' timed').toBeGreaterThanOrEqual(0);
              if (round === 0) { first[kind].push(paint.ms); return; }
              samples[kind].push(paint.ms);
              perCharacter[row.key][kind].push(paint.ms);
            });
          });
        });
        /* The warm-up round's calibration drawings are discarded with its paints. */
        const calibration = [].concat.apply([], result.calibration.slice(1));
        expect(calibration.length, 'calibration drawings').toBe(PAINT_ROUNDS * CHARACTERS.length);
        const calibrationMs = quantile(calibration, 0.5);
        expect(calibrationMs, 'calibration drawing timed').toBeGreaterThan(0);
        report(testInfo, 'calibration-paint-dpr' + dpr, Object.assign({ dpr:dpr, canvas:result.figureSize },
          summary(calibration)));
        const ratio = {};
        ['figure', 'bust'].forEach(function (kind) {
          ratio[kind] = round4(quantile(samples[kind], 0.5) / calibrationMs);
          const byCharacter = {};
          CHARACTERS.forEach(function (row) { byCharacter[row.key] = quantile(perCharacter[row.key][kind], 0.5); });
          report(testInfo, 'cold-' + kind + '-paint-dpr' + dpr, Object.assign({ dpr:dpr,
            canvas:kind === 'figure' ? result.figureSize : result.bustSize, characters:CHARACTERS.length,
            rounds:PAINT_ROUNDS }, summary(samples[kind]), {
            firstPassMedianMs:quantile(first[kind], 0.5),
            firstPaintMs:round2(first[kind][0]),
            characterMedianMs:byCharacter
          }, { calibrationMs:calibrationMs, calibrationRatio:ratio[kind], limitRatio:LIMIT[dpr][kind],
            limitMs:round2(LIMIT[dpr][kind] * calibrationMs) }));
        });

        /* The stage diagnostic, after the timed rounds so it cannot move them. */
        const stages = await page.evaluate(measureStages, { characters:CHARACTERS, rounds:STAGE_ROUNDS,
          counted:COUNTED_CALLS });
        expect(stages.restored, 'stage diagnostic restored the painter and canvas methods').toBe(true);
        const names = ['state'].concat(stages.layers, ['outside', 'total']);
        const stageMedianMs = {}, characterStageMs = {};
        names.forEach(function (name) {
          const all = [];
          CHARACTERS.forEach(function (row) {
            const rows = stages.rows[row.key];
            expect(rows.length, row.key + ' stage rounds').toBe(STAGE_ROUNDS);
            const values = rows.map(function (timing) { return timing[name]; });
            values.forEach(function (value) {
              expect(Number.isFinite(value), row.key + ' ' + name + ' timed').toBe(true);
            });
            (characterStageMs[row.key] = characterStageMs[row.key] || {})[name] = quantile(values, 0.5);
            all.push.apply(all, values);
          });
          stageMedianMs[name] = quantile(all, 0.5);
        });
        const stageShare = {};
        names.slice(0, -1).forEach(function (name) {
          stageShare[name] = round4(stageMedianMs[name] / stageMedianMs.total);
        });
        report(testInfo, 'figure-stages-dpr' + dpr, { dpr:dpr, characters:CHARACTERS.length,
          rounds:STAGE_ROUNDS, calibrationMs:calibrationMs, stageMedianMs:stageMedianMs, stageShare:stageShare,
          samePixels:stages.same, characterStageMs:characterStageMs, calls:stages.calls });

        expect(ratio.figure, 'cold figure paint median against the calibration drawing')
          .toBeLessThanOrEqual(LIMIT[dpr].figure);
        expect(ratio.bust, 'cold bust paint median against the calibration drawing')
          .toBeLessThanOrEqual(LIMIT[dpr].bust);
      });

    test('boot to title script time at DPR ' + dpr, async function ({ browser }, testInfo) {
      const warm = await measureBoot(browser, testInfo, dpr);
      const boots = [];
      for (let i = 0; i < BOOT_SAMPLES; i++) boots.push(await measureBoot(browser, testInfo, dpr));
      boots.forEach(function (boot, i) {
        expect(boot.titleMs, 'boot ' + i + ' title time').toBeGreaterThan(0);
        expect(boot.scriptMs, 'boot ' + i + ' script time').toBeGreaterThan(0);
        expect(boot.taskMs, 'boot ' + i + ' task time').toBeGreaterThanOrEqual(boot.scriptMs);
      });
      function pick(name) { return boots.map(function (boot) { return boot[name]; }); }
      const calibration = [].concat.apply([], pick('calibrationMs'));
      expect(calibration.length, 'boot calibration drawings').toBe(BOOT_SAMPLES * BOOT_CALIBRATIONS);
      const calibrationMs = quantile(calibration, 0.5);
      expect(calibrationMs, 'boot calibration drawing timed').toBeGreaterThan(0);
      const titleRatio = round4(quantile(pick('titleMs'), 0.5) / calibrationMs);
      const scriptRatio = round4(quantile(pick('scriptMs'), 0.5) / calibrationMs);
      report(testInfo, 'boot-to-title-dpr' + dpr, {
        calibrationMs:summary(calibration), titleRatio:titleRatio, scriptRatio:scriptRatio,
        limitTitleRatio:LIMIT[dpr].title, limitScriptRatio:LIMIT[dpr].script,
        dpr:dpr, boots:BOOT_SAMPLES,
        titleMs:summary(pick('titleMs')),
        scriptMs:summary(pick('scriptMs')),
        taskMs:summary(pick('taskMs')),
        warmUp:{ titleMs:round2(warm.titleMs), scriptMs:round2(warm.scriptMs), taskMs:round2(warm.taskMs) }
      });
      expect(titleRatio, 'boot to title median against the calibration drawing')
        .toBeLessThanOrEqual(LIMIT[dpr].title);
      expect(scriptRatio, 'boot script median against the calibration drawing')
        .toBeLessThanOrEqual(LIMIT[dpr].script);
    });
  });
}
