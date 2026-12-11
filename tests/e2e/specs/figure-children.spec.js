'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/portrait.js',
  'js/portrait_anatomy.js',
  'js/portrait_figure.js',
  'js/portrait_poses.js',
  'js/ui_panels.js',
  'js/ui_modals.js',
  'js/main.js',
  'css/style.css',
  'data/figure_poses.js',
  'data/wardrobes.js',
  'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { installPageGuards } = require('../support/page-contract');

/* Children and infants: the standing figure's proportions by age for both
   sexes, the infant bundle that replaces the standing figure under the
   infant age, faces that do not move, and the equipment sheet's infant
   line. Every case opens its own page. */
test.describe.configure({ mode:'parallel' });

const AGES = [0, 1, 3, 6, 10, 14];
const CHILD_AGES = [3, 6, 10, 14];
const INFANT_LINE = 'is too young to equip gear.';

/* Page probe, installed as window.__fw18: a probe culture with no costume
   of its own, people of a given age born in the probe year, and a shot that
   paints a transparent 256 by 480 figure while counting the standing
   figure's painters and catching the body its form shading reads. */
/* The figure files load on demand, so ask for them before the probe wraps
   their painters. */
async function loadFigureFiles(page) {
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      FB.figureFiles.load(function (error) { if (error) reject(error); else resolve(); });
    });
  });
  await page.waitForFunction(function () { return !!(FB.portraitFigure && FB.portraitAnatomy); });
}

function installProbe() {
  const state = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
  const P = { state:state };
  P.setUp = function () {
    FBDATA.cultures.fw18_probe_culture = { name:'Figure Children Probe', tradition:'other', dyn:'of_place',
      appearance:{ tone:1.2, fair:.3, red:.1 }, male:['Probe'], female:['Probe'] };
    FB.invalidateCultureData();
    FB.clearPortraitCache();
  };
  P.tearDown = function () {
    delete FBDATA.cultures.fw18_probe_culture;
    FB.invalidateCultureData();
    FB.clearPortraitCache();
  };
  P.person = function (id, sex, age) {
    return { id:id, name:'Probe ' + id, sex:sex, born:867 - age, culture:'fw18_probe_culture',
      religion:'catholic', dyn:'of Probe', health:8, traits:[], station:0, role:'none' };
  };
  P.opts = function () {
    return { tier:0, profession:'none', loadout:{}, transparent:true };
  };
  P.hash = function (canvas) {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  };
  /* The leftmost and rightmost opaque pixel of one row, or null. */
  P.rowSpan = function (canvas, y) {
    const w = canvas.width;
    const data = canvas.getContext('2d').getImageData(0, y, w, 1).data;
    let left = -1, right = -1;
    for (let x = 0; x < w; x++) {
      if (data[x * 4 + 3] > 40) { if (left < 0) left = x; right = x; }
    }
    return left < 0 ? null : { left:left, right:right };
  };
  P.opaqueRowsBelow = function (canvas, y) {
    let rows = 0;
    for (let row = Math.max(0, Math.ceil(y)); row < canvas.height; row++) {
      if (P.rowSpan(canvas, row)) rows++;
    }
    return rows;
  };
  P.shot = function (c) {
    const calls = { standing:0, insets:0, infant:0 };
    let body = null, bundle = null;
    const hooks = FB.portraitShapes.figure, A = FB.portraitAnatomy, F = FB.portraitFigure;
    const previous = hooks.setHook('formShade', function (ctx, part, outline) {
      if (!body && part.view === 'figure' && part.body) {
        const b = part.body;
        body = { headH:b.headH, chinY:b.chinY, soleY:b.soleY, hipY:b.hipY, neckY:b.neckY,
          handLen:b.handLen, handW:b.handW, shoeLen:b.shoeLen, waistHalf:b.waistHalf,
          chestHalf:b.chestHalf, shoulderHalf:b.shoulderHalf };
      }
      return previous(ctx, part, outline);
    });
    const paint = F.paint, insets = F.insets, infant = A.paintInfant;
    F.paint = function () { calls.standing++; return paint.apply(F, arguments); };
    F.insets = function () { calls.insets++; return insets.apply(F, arguments); };
    A.paintInfant = function () {
      calls.infant++;
      const g = infant.apply(A, arguments);
      bundle = { top:g.top, bottom:g.bottom, w:g.w, style:g.style, foot:g.half(1) };
      return g;
    };
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 480;
    try {
      FB.clearPortraitCache();
      FB.paintPaperDoll(canvas, c, state, P.opts());
    } finally {
      hooks.setHook('formShade', previous);
      F.paint = paint; F.insets = insets; A.paintInfant = infant;
    }
    return { canvas:canvas, body:body, bundle:bundle, calls:calls };
  };
  P.bust = function (c) {
    FB.clearPortraitCache();
    const canvas = document.createElement('canvas');
    canvas.width = 96; canvas.height = 108;
    FB.paintPortrait(canvas, c, 867, Object.assign({ state:state }, P.opts()));
    return P.hash(canvas);
  };
  window.__fw18 = P;
}

/* Runs in the page, so it carries its own helpers. */
function paintAges(ages) {
  const P = window.__fw18, out = {};
  function round(value) { return Math.round(value * 1000) / 1000; }
  P.setUp();
  try {
    ['m', 'f'].forEach(function (sex) {
      ages.forEach(function (age) {
        const c = P.person('fw18-' + sex, sex, age);
        const shot = P.shot(c), again = P.shot(c);
        const b = shot.body, top = b.chinY - b.headH;
        const record = { sex:sex, age:age, calls:shot.calls,
          deterministic:P.hash(shot.canvas) === P.hash(again.canvas),
          hash:P.hash(shot.canvas),
          heads:round(1 + (b.soleY - b.chinY) / b.headH),
          legHeads:round((b.soleY - b.hipY) / b.headH),
          legShare:round((b.soleY - b.hipY) / (b.soleY - top)),
          hand:round(b.handLen / b.headH), handWide:round(b.handW / b.headH),
          foot:round(b.shoeLen / b.headH),
          round:round(b.waistHalf / b.chestHalf),
          chest:round(b.chestHalf / b.headH),
          shoulder:round(b.shoulderHalf / b.headH),
          bundle:shot.bundle };
        if (shot.bundle) {
          record.belowBundle = P.opaqueRowsBelow(shot.canvas, shot.bundle.bottom + 3);
          const span = P.rowSpan(shot.canvas, Math.floor(shot.bundle.bottom - 3));
          record.footWidth = span ? round((span.right - span.left) / shot.bundle.w) : 0;
        }
        out[sex + age] = record;
      });
    });
  } finally {
    P.tearDown();
  }
  return out;
}

test('ages 0, 1, 3, 6, 10 and 14 paint for both sexes with child proportions that grow toward the adult figure',
  async function ({ page }, testInfo) {
    const guard = installPageGuards(page);
    await openGame(page, testInfo);
    await loadFigureFiles(page);
    await page.evaluate(installProbe);
    const ages = AGES.concat([30]);
    const rows = await page.evaluate(paintAges, ages);
    ['m', 'f'].forEach(function (sex) {
      const at = function (age) { return rows[sex + age]; };
      ages.forEach(function (age) {
        expect(at(age).deterministic, sex + age + ' paints the same pixels twice').toBe(true);
      });
      /* the standing figure's height in heads: a larger head ratio, up to
         the adult's 6.2 (a little less where the card's ground caps it) */
      const heads = [3, 6, 10, 14, 30].map(function (age) { return at(age).heads; });
      [4.17, 4.39, 5.06, 5.8].forEach(function (want, i) {
        expect(Math.abs(heads[i] - want), sex + ' ' + CHILD_AGES[i] + ' heads ' + heads[i]).toBeLessThan(.12);
      });
      /* the adult's own height is capped by the card's ground, so only its
         range is pinned, not its order against a nearly grown child */
      expect(heads[4], sex + ' adult heads').toBeGreaterThan(5.5);
      expect(heads[4], sex + ' adult heads').toBeLessThan(6.26);
      /* the same figure at every age grows in every named factor */
      ['heads', 'legHeads', 'legShare', 'hand', 'handWide', 'foot', 'chest', 'shoulder'].forEach(function (key) {
        const heightKey = key === 'heads' || key === 'legHeads' || key === 'legShare';
        const series = (heightKey ? CHILD_AGES : CHILD_AGES.concat([30])).map(function (age) { return at(age)[key]; });
        for (let i = 1; i < series.length; i++) {
          expect(series[i], sex + ' ' + key + ' ' + JSON.stringify(series)).toBeGreaterThan(series[i - 1]);
        }
      });
      /* shorter limbs: a small child's legs are a smaller share of the
         figure than a grown person's */
      expect(at(3).legShare, sex + ' child legs').toBeLessThan(at(30).legShare - .05);
      /* a rounder torso: the waist is closer to the chest in width */
      const roundness = [3, 6, 10, 14, 30].map(function (age) { return at(age).round; });
      for (let i = 1; i < roundness.length; i++) {
        expect(roundness[i], sex + ' roundness ' + JSON.stringify(roundness)).toBeLessThan(roundness[i - 1]);
      }
      /* the adult figure keeps its canon: 3 heads of leg in 6.2, a little
         less where the card's ground caps its height */
      expect(at(30).legHeads, sex + ' adult legs').toBeGreaterThan(2.5);
      expect(at(30).legHeads, sex + ' adult legs').toBeLessThan(3.01);
      /* children stand: the standing figure and the hand insets paint */
      CHILD_AGES.concat([30]).forEach(function (age) {
        expect(at(age).calls, sex + age + ' standing').toEqual({ standing:1, insets:1, infant:0 });
      });
    });
    /* the sexes differ in figure at every age, and each age differs */
    ages.forEach(function (age) { expect(rows['m' + age].hash).not.toBe(rows['f' + age].hash); });
    ['m', 'f'].forEach(function (sex) {
      const hashes = ages.map(function (age) { return rows[sex + age].hash; });
      expect(new Set(hashes).size).toBe(ages.length);
    });
    expect(guard.faults).toEqual([]);
  });

test('an infant is one swaddled or carried bundle with no standing legs, feet, arms, hands or insets',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await loadFigureFiles(page);
    await page.evaluate(installProbe);
    const rows = await page.evaluate(paintAges, [0, 1, 3]);
    ['m', 'f'].forEach(function (sex) {
      [0, 1].forEach(function (age) {
        const r = rows[sex + age];
        expect(r.calls, sex + age + ' calls').toEqual({ standing:0, insets:0, infant:1 });
        expect(r.deterministic).toBe(true);
        expect(Math.abs(r.heads - 3.375), sex + age + ' heads').toBeLessThan(.12);
        expect(r.bundle.style).toBe(age === 0 ? 'swaddle' : 'sling');
        expect(r.bundle.bottom).toBeGreaterThan(r.bundle.top + 80);
        /* nothing under the bundle's foot, and a foot end narrower than
           the pair of standing feet it replaces */
        expect(r.belowBundle, sex + age + ' rows below the bundle').toBe(0);
        expect(r.footWidth, sex + age + ' foot end').toBeGreaterThan(0);
        expect(r.footWidth, sex + age + ' foot end').toBeLessThan(1.3);
      });
      expect(rows[sex + 0].hash).not.toBe(rows[sex + 1].hash);
      /* a child of three stands: legs and feet reach the ground line */
      expect(rows[sex + 3].calls).toEqual({ standing:1, insets:1, infant:0 });
      expect(rows[sex + 3].heads).toBeGreaterThan(rows[sex + 1].heads + .6);
    });
  });

test('infants and children leave the face and bust unchanged',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function (ages) {
      const P = window.__fw18, out = {};
      P.setUp();
      const bound = FB.figureChildren.infantAge;
      try {
        ['m', 'f'].forEach(function (sex) {
          ages.forEach(function (age) {
            const c = P.person('fw18-' + sex, sex, age);
            FB.figureChildren.infantAge = bound;
            const normal = P.bust(c);
            FB.figureChildren.infantAge = 0;
            const grown = P.bust(c);
            FB.figureChildren.infantAge = bound;
            out[sex + age] = { same:normal === grown, again:normal === P.bust(c) };
          });
        });
      } finally {
        FB.figureChildren.infantAge = bound;
        P.tearDown();
      }
      return { bound:bound, rows:out };
    }, AGES);
    expect(result.bound).toBe(2);
    Object.keys(result.rows).forEach(function (key) {
      expect(result.rows[key], key + ' bust').toEqual({ same:true, again:true });
    });
  });

async function openNewbornSheet(page, born) {
  await page.evaluate(function (ageYears) {
    const s = FB.state, c = s.chars[s.player.charId];
    c.born = s.date.year - ageYears;
    FB.ui.showEquipmentModal(c.id, 'close');
  }, born);
  await expect(page.locator('#genmodal .paper-sheet')).toBeVisible();
}

test('the equipment sheet shows the infant line for a newborn and none for an older child, with Details on desktop',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:1280, height:800 });
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await openNewbornSheet(page, 0);
    const card = page.locator('#genmodal [data-equip-infant]');
    await expect(card).toBeVisible();
    await expect(card).toContainText(INFANT_LINE);
    await expect(page.locator('#genmodal .equip-slot[data-equip-slot]').first()).toBeDisabled();
    const slots = await page.locator('#genmodal .equip-slot[data-equip-slot]').evaluateAll(function (nodes) {
      return nodes.map(function (node) { return node.disabled; });
    });
    expect(slots.length).toBeGreaterThan(5);
    expect(slots.every(Boolean)).toBe(true);
    await expect(page.locator('#equipment-best')).toBeDisabled();
    await expect(page.locator('#genmodal .equip-note')).toHaveCount(0);
    await expect(page.locator('#genmodal canvas.paperdoll')).toHaveCount(1);
    /* the reason sits behind the shared Details tooltip */
    await page.locator('#genmodal .equip-infant-face').hover();
    await expect(page.locator('#tooltip')).toBeVisible();
    await expect(page.locator('#tooltip')).toContainText('swaddled or carried');
    await page.mouse.move(0, 0);
    /* a child of five has no infant line and keeps its slots */
    await openNewbornSheet(page, 5);
    await expect(page.locator('#genmodal [data-equip-infant]')).toHaveCount(0);
    await expect(page.locator('#genmodal .equip-note')).toHaveCount(1);
    await expect(page.locator('#genmodal .equip-slot[data-equip-slot]').first()).toBeEnabled();
  });

test('the infant line keeps its Details disclosure on a compact layout',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:844 });
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await openNewbornSheet(page, 1);
    const card = page.locator('#genmodal [data-equip-infant]');
    await expect(card).toBeVisible();
    await expect(card).toContainText(INFANT_LINE);
    const info = card.locator('.equip-slot-info');
    await expect(info).toBeVisible();
    const box = await info.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    const details = card.locator('.equip-slot-details');
    await expect(details).toBeHidden();
    await info.click();
    await expect(info).toHaveAttribute('aria-expanded', 'true');
    await expect(details).toBeVisible();
    await expect(details).toContainText('swaddled or carried');
    await expect(details).toContainText('age 2');
    const fits = await page.evaluate(function () {
      const modal = document.querySelector('#genmodal [data-equip-infant]');
      const r = modal.getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth;
    });
    expect(fits).toBe(true);
  });
