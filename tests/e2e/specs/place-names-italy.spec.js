'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_italy.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

test.describe.configure({ mode:'parallel' });

/* The counties this region names. A fixed list, so a county another card adds
   to the table never changes this spec. */
const COUNTIES = [
  'torino', 'aosta', 'genoa', 'milano', 'pavia', 'brescia', 'verona', 'trento', 'padova', 'venezia',
  'aquileia', 'friuli', 'parma', 'modena', 'bologna', 'ravenna', 'firenze', 'pisa', 'siena', 'lucca',
  'spoleto', 'perugia', 'ancona', 'roma', 'viterbo', 'benevento', 'capua', 'salerno', 'bari', 'taranto',
  'foggia', 'brindisi', 'reggio', 'cosenza', 'palermo', 'messina', 'siracusa', 'cagliari', 'sassari', 'ajaccio'
];

/* Every county has an entry; none is skipped. */
const SKIPPED = [];

/* [county, culture, year, county name, main settlement name] */
const LANDMARKS = [
  ['torino', 'roman', 451, 'Augusta Taurinorum', 'Augusta Taurinorum'],
  ['pavia', 'roman', 476, 'Ticinum', 'Ticinum'],
  ['pavia', 'roman', 634, 'Papia', 'Papia'],
  ['pavia', 'lombard', 711, 'Papia', 'Papia'],
  ['pavia', 'italian', 1066, 'Pavia', 'Pavia'],
  ['milano', 'lombard', 711, 'Mediolanum', 'Mediolanum'],
  ['milano', 'german', 1100, 'Mailand', 'Mailand'],
  ['milano', 'italian', 1096, 'Milano', 'Milano'],
  ['verona', 'german', 1100, 'Welsch-Bern', 'Welsch-Bern'],
  ['venezia', 'roman', 634, 'Altinum', 'Altinum'],
  ['venezia', 'italian', 1204, 'Venezia', 'Venezia'],
  ['roma', 'italian', 867, 'Roma', 'Roma'],
  ['foggia', 'roman', 476, 'Arpi', 'Luceria'],
  ['foggia', 'italian', 1096, 'Foggia', 'Foggia'],
  ['ajaccio', 'roman', 476, 'Corsica', 'Aleria'],
  ['palermo', 'greek', 800, 'Panormos', 'Panormos'],
  ['palermo', 'arabic', 900, 'Balarm', 'Balarm'],
  ['reggio', 'greek', 1096, 'Rhegion', 'Rhegion'],
  ['siracusa', 'greek', 800, 'Syrakousai', 'Syrakousai'],
  ['brindisi', 'greek', 1096, 'Brentesion', 'Brentesion']
];

/* Worlds before 750, with no group for their Lombard and Italian cultures,
   name nothing for these two, and keep what their world gives them. */
const NO_OPENING = [
  ['venezia', 'italian', 711],
  ['viterbo', 'italian', 711],
  ['foggia', 'lombard', 711]
];

test('the Italy table loads without faults, covers every county and repeats no name', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_italy.js')).toBe(true);
  const result = await loadRegion(page, { file:'data/place_names_italy.js', counties:COUNTIES, skipped:SKIPPED });
  expect(result.error).toBe(null);
  expect(result.faults).toEqual([]);
  expect(result.missing).toEqual([]);
  expect(result.repeated).toEqual([]);
  // Other cards add their own counties; only this region's own are checked.
  expect(result.added.filter(function (id) { return COUNTIES.indexOf(id) >= 0; })).toEqual(COUNTIES.slice().sort());
  expect(result.added.length).toBeGreaterThanOrEqual(COUNTIES.length);
});

test('landmark counties open with the names their main cultures used', async function ({ page }, info) {
  await openGame(page, info);
  const loaded = await loadRegion(page, { file:'data/place_names_italy.js', counties:COUNTIES });
  expect(loaded.error).toBe(null);
  const result = await page.evaluate(function (input) {
    const shown = input.landmarks.map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return [row[0], row[1], row[2], at ? at.name : null, at ? at.head : null];
    });
    const none = input.none.map(function (row) { return FB.placeNames.starting(row[0], row[1], row[2]); });
    return { shown:shown, none:none };
  }, { landmarks:LANDMARKS, none:NO_OPENING });
  expect(result.shown).toEqual(LANDMARKS);
  expect(result.none).toEqual([null, null, null]);
});

test('every county names its latin and italian entries and keeps its table pure', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:'data/place_names_italy.js', counties:COUNTIES });
  const result = await page.evaluate(function (ids) {
    const before = JSON.stringify(FBDATA.placeNames), rng = FB.getRngState();
    const missing = [];
    ids.forEach(function (id) {
      ['latin', 'italian'].forEach(function (group) {
        const entry = FB.placeNames.entryFor(id, group);
        if (!entry || !entry.name) missing.push(id + ':' + group);
      });
    });
    const long = [];
    ids.forEach(function (id) {
      FBDATA.placeNames[id].names.forEach(function (entry) {
        if (entry.name.length > 40 || /—|[\u0300-\u036f]/.test(entry.name)) long.push(id + ':' + entry.id);
      });
    });
    return { missing:missing, long:long, pure:before === JSON.stringify(FBDATA.placeNames),
      rng:JSON.stringify(rng) === JSON.stringify(FB.getRngState()) };
  }, COUNTIES);
  expect(result).toEqual({ missing:[], long:[], pure:true, rng:true });
});
