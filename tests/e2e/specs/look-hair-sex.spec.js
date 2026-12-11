'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/mods.js',
  'data/looks.js',
  'data/looks_west.js',
  'data/looks_east.js',
  'data/looks_south.js',
  'js/portrait_styles.js',
  'data/cultures.js',
  'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

const openMod = require('../fixtures/authoring/looks-hair-sex-open.json');
const wavesMod = require('../fixtures/authoring/looks-hair-sex-waves.json');

test.describe.configure({ mode:'parallel' });

/* Generates a fixed roster of adults in two starts and compares each
   resolved look with the same resolver's look when no hair sex table is in
   force, against the table in force. The roster covers shipped cultures with
   regional profiles and a staged culture with no look record, which wears
   the general profile and its newer cuts. */
function survey() {
  const roots = ['looks', 'lookCultures', 'lookTraditions', 'lookFaiths'];
  const before = JSON.stringify(roots.map(function (key) { return FBDATA[key]; }));
  const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
  const table = FBDATA.looks.hairSex || {};
  const plain = 'hair_sex_plain';
  FBDATA.cultures[plain] = { name:'Hair Sex Plain', tradition:'other', dyn:'of_place',
    appearance:{ tone:1, fair:.2, red:.05 }, male:['Probe'], female:['Probe'] };
  FB.invalidateCultureData();
  function eligible(style, sex) {
    return !Object.prototype.hasOwnProperty.call(table, style) || table[style].indexOf(sex) >= 0;
  }
  function preview(year, era) {
    const start = { id:'867' };
    if (era) start.era = era;
    return { start:start, date:{ year:year, season:0, day:1 } };
  }
  function look(c, year, state) {
    const spec = FB.characterLook(c, year, state, { loadout:{}, tier:0, profession:'none' });
    return { hairStyle:spec.hairStyle, beardKind:spec.beardKind, beardCut:spec.beardCut,
      beardAmount:spec.beardAmount };
  }
  function key(c, year, state) {
    return FB.characterVisualKey(state, c, { year:year, loadout:{}, tier:0, profession:'none' });
  }
  /* The resolver with an empty hair sex table: every style open to both
     sexes. The table is swapped in place so the key order is unchanged. */
  function unrestricted(fn) {
    const saved = FBDATA.looks.hairSex;
    FBDATA.looks.hairSex = {};
    try { return fn(); } finally { FBDATA.looks.hairSex = saved; }
  }
  const groups = [
    { year:867, era:null, cultures:['english', 'german', 'frankish', 'norse'], count:80 },
    { year:476, era:'late_antique', cultures:['vandal', 'roman'], count:80 },
    { year:867, era:null, cultures:[plain], count:240 },
    { year:476, era:'late_antique', cultures:[plain], count:240 }
  ];
  const out = { faults:FB.periodLooks.faults(FBDATA), compared:0, general:0, ineligible:[], keptMismatch:[],
    changed:{ m:0, f:0 }, changedKeysSame:0, styles:{ m:{}, f:{} }, unrestrictedStyles:{ m:{}, f:{} } };
  try {
    groups.forEach(function (group) {
      const state = preview(group.year, group.era);
      group.cultures.forEach(function (culture) {
        for (let i = 0; i < group.count; i++) {
          const sex = i % 2 ? 'f' : 'm';
          const age = 18 + (i * 7) % 53;
          const c = { id:'hair-sex-' + culture + '-' + group.year + '-' + i, name:'Hair ' + i, sex:sex,
            born:group.year - age, culture:culture, religion:'catholic', dyn:'of Looks', health:8,
            traits:[], station:0, role:'none' };
          const resolved = look(c, group.year, state);
          const open = unrestricted(function () { return look(c, group.year, state); });
          out.compared++;
          if (culture === plain) {
            const field = FB.periodLooks.explain(c, group.year, state,
              { loadout:{}, tier:0, profession:'none' }).fields.hairStyles;
            if (field && field.link === 'generalProfile') out.general++;
          }
          out.styles[sex][resolved.hairStyle] = (out.styles[sex][resolved.hairStyle] || 0) + 1;
          out.unrestrictedStyles[sex][open.hairStyle] = (out.unrestrictedStyles[sex][open.hairStyle] || 0) + 1;
          if (!eligible(resolved.hairStyle, sex)) out.ineligible.push(c.id + ':' + resolved.hairStyle);
          if (eligible(open.hairStyle, sex)) {
            if (JSON.stringify(resolved) !== JSON.stringify(open)) {
              out.keptMismatch.push({ id:c.id, resolved:resolved, unrestricted:open });
            }
          } else {
            out.changed[sex]++;
            if (resolved.hairStyle === open.hairStyle ||
                key(c, group.year, state) === unrestricted(function () { return key(c, group.year, state); })) {
              out.changedKeysSame++;
            }
          }
        }
      });
    });
  } finally {
    delete FBDATA.cultures[plain];
    FB.invalidateCultureData();
  }
  out.pure = JSON.stringify(roots.map(function (key) { return FBDATA[key]; })) === before &&
    JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid &&
    !Object.prototype.hasOwnProperty.call(FBDATA.cultures, plain);
  return out;
}

function count(tally, styles) {
  return styles.reduce(function (sum, style) { return sum + (tally[style] || 0); }, 0);
}

test('generated men never draw a women-only newer cut and eligible faces keep their look',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const table = await page.evaluate(function () { return FBDATA.looks.hairSex; });
    expect(table.crownBraid).toEqual(['f']);
    expect(table.shoulderWaves).toEqual(['f']);
    expect(table.bowl).toEqual(['m']);
    expect(table.sweptBack).toEqual(['m']);
    expect(table.tiedBack).toEqual(['m', 'f']);
    const result = await page.evaluate(survey);
    expect(result.faults).toEqual([]);
    expect(result.compared).toBe(6 * 80 + 2 * 240);
    expect(result.general).toBeGreaterThan(0);
    expect(result.ineligible).toEqual([]);
    expect(result.keptMismatch).toEqual([]);
    expect(count(result.styles.m, ['crownBraid', 'shoulderWaves', 'braids', 'bun'])).toBe(0);
    expect(count(result.styles.f, ['bowl', 'sweptBack', 'crop', 'receding', 'bald'])).toBe(0);
    /* Without the table some men draw a crown braid or shoulder waves; with
       it they draw again from the men's newer cuts. */
    expect(count(result.unrestrictedStyles.m, ['crownBraid', 'shoulderWaves'])).toBeGreaterThan(0);
    expect(result.changed.m).toBeGreaterThan(0);
    expect(result.changed.f).toBeGreaterThan(0);
    expect(result.changed.m + result.changed.f).toBeLessThan(result.compared * .15);
    expect(result.changedKeysSame).toBe(0);
    expect(count(result.styles.m, ['bowl', 'sweptBack', 'tiedBack'])).toBeGreaterThan(0);
    expect(count(result.styles.f, ['shoulderWaves', 'tiedBack', 'crownBraid'])).toBeGreaterThan(0);
    expect(result.pure).toBe(true);
  });

test('an imported mod opening every style to both sexes restores the unrestricted draw',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [openMod]);
    const result = await page.evaluate(function () {
      return { installed:FB.mods.count(), table:FBDATA.looks.hairSex };
    });
    expect(result.installed).toBe(1);
    expect(result.table).toEqual(openMod.looks.hairSex);
    const out = await page.evaluate(survey);
    expect(out.faults).toEqual([]);
    expect(out.ineligible).toEqual([]);
    expect(out.keptMismatch).toEqual([]);
    expect(out.changed).toEqual({ m:0, f:0 });
    expect(count(out.styles.m, ['crownBraid', 'shoulderWaves'])).toBeGreaterThan(0);
    expect(out.pure).toBe(true);
  });

test('an imported mod letting men wear shoulder waves keeps its other limits and bad tables are rejected',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [wavesMod]);
    const installed = await page.evaluate(function () {
      return { installed:FB.mods.count(), table:FBDATA.looks.hairSex };
    });
    expect(installed.installed).toBe(1);
    expect(installed.table).toEqual(wavesMod.looks.hairSex);
    const out = await page.evaluate(survey);
    expect(out.faults).toEqual([]);
    expect(out.ineligible).toEqual([]);
    expect(out.keptMismatch).toEqual([]);
    expect(out.styles.m.shoulderWaves || 0).toBeGreaterThan(0);
    expect(count(out.styles.m, ['crownBraid', 'tiedBack'])).toBe(0);
    expect(out.styles.f.bowl || 0).toBe(0);
    expect(out.styles.f.sweptBack || 0).toBeGreaterThan(0);
    expect(out.changed.m).toBeGreaterThan(0);
    expect(out.pure).toBe(true);

    const rejected = await page.evaluate(function () {
      const roots = ['looks', 'lookCultures', 'lookTraditions', 'lookFaiths'];
      function snapshot() {
        return JSON.stringify(roots.map(function (key) { return FBDATA[key]; })) + '|' +
          JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const rows = [
        [{ looks:{ hairSex:{ probeNoSuchHair:['m'] } } }, /hairSex\.probeNoSuchHair is not a hair style the painter draws/],
        [{ looks:{ hairSex:{ crownBraid:['x'] } } }, /hairSex\.crownBraid must list the sexes that wear it/],
        [{ looks:{ hairSex:{ crownBraid:[] } } }, /hairSex\.crownBraid must list the sexes that wear it/],
        [{ looks:{ hairSex:{ crownBraid:['f', 'f'] } } }, /hairSex\.crownBraid must list the sexes that wear it/],
        [{ looks:{ hairSex:['crownBraid'] } }, /hairSex must be an object keyed by hair style/]
      ];
      const out = rows.map(function (row) {
        const messages = FB.mods.validate(row[0]);
        let thrown = '';
        try { FB.mods.apply(row[0]); } catch (error) { thrown = error.message; }
        return { matched:messages.length === 1 && row[1].test(messages[0]),
          applyRejected:!!thrown && row[1].test(thrown), message:messages[0] || '' };
      });
      return { rows:out, unchanged:snapshot() === before };
    });
    rejected.rows.forEach(function (row) {
      expect(row, row.message).toEqual({ matched:true, applyRejected:true, message:row.message });
    });
    expect(rejected.unchanged).toBe(true);
  });
