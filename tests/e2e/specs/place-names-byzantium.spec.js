'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_byzantium.js',
  'data/cultures.js',
  'data/counties.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

/* The counties the region file names, and the ones it leaves out with a reason
   in docs/research/place-names-byzantium.md. */
const NAMED = ['constantinople', 'adrianople', 'thessaloniki', 'serres', 'larissa', 'sparta', 'ioannina', 'dyrrachion',
  'candia', 'nicosia', 'nicaea', 'dorylaion', 'ancyra', 'amorion', 'smyrna', 'ephesos', 'attaleia', 'ikonion',
  'caesarea', 'sebasteia', 'trebizond', 'tarsos', 'adana', 'pliska', 'silistra', 'vidin', 'serdica', 'philippopolis',
  'skopje', 'ohrid', 'ras', 'kotor', 'bosna', 'knin', 'split', 'zadar', 'zagreb', 'sisak'];
const SKIPPED = ['athens', 'thebes', 'korinth', 'sinope', 'sardis'];

test('the Byzantium and Balkans table has no faults, covers its counties and repeats no name in a group', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_byzantium.js')).toBe(true);
  const result = await loadRegion(page, {
    file:'data/place_names_byzantium.js', counties:NAMED.concat(SKIPPED), skipped:SKIPPED
  });
  expect(result).toEqual({ error:null, added:NAMED.slice().sort(), faults:[], missing:[], repeated:[] });
  expect(NAMED.length + SKIPPED.length).toBe(43);
});

test('landmark names open each start with the name of its main culture', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:'data/place_names_byzantium.js', counties:NAMED, skipped:[] });
  const result = await page.evaluate(function () {
    const names = FB.placeNames;
    function at(county, culture, year) {
      const row = names.starting(county, culture, year);
      return row && [row.name, row.head];
    }
    return {
      constantinople:[at('constantinople', 'greek', 1000), at('constantinople', 'arabic', 1000),
        at('constantinople', 'slavic', 1000), at('constantinople', 'norse', 1000)],
      thessaloniki:[at('thessaloniki', 'slavic', 1000), at('thessaloniki', 'arabic', 1000)],
      konya:[at('ikonion', 'greek', 1000), at('ikonion', 'turkic', 1100), at('ikonion', 'roman', 476)],
      // Gortyna until the Arab capital of 826, then Chandax for Greeks and Rabd al-Khandaq for the Emirate.
      candia:[at('candia', 'greek', 800), at('candia', 'greek', 867), at('candia', 'arabic', 900),
        at('candia', 'italian', 1241)],
      ohrid:[at('ohrid', 'greek', 800), at('ohrid', 'greek', 1000), at('ohrid', 'slavic', 1000)],
      sofia:[at('serdica', 'roman', 476), at('serdica', 'slavic', 1096), at('serdica', 'slavic', 1400)],
      split:[at('split', 'roman', 476), at('split', 'roman', 711), at('split', 'italian', 800), at('split', 'slavic', 1096)],
      zadar:[at('zadar', 'italian', 800), at('zadar', 'frankish', 1202), at('zadar', 'arabic', 1150)]
    };
  });
  expect(result.constantinople).toEqual([['Constantinople', 'Constantinople'], ['Qustantiniyya', 'Qustantiniyya'],
    ['Tsarigrad', 'Tsarigrad'], ['Miklagard', 'Miklagard']]);
  expect(result.thessaloniki).toEqual([['Solun', 'Solun'], ['Salunik', 'Salunik']]);
  expect(result.konya.map(function (row) { return row && row[0]; })).toEqual(['Ikonion', 'Konya', 'Iconium']);
  expect(result.candia.map(function (row) { return row && row[0]; }))
    .toEqual(['Gortyna', 'Chandax', 'Rabd al-Khandaq', 'Candia']);
  expect(result.ohrid.map(function (row) { return row && row[0]; })).toEqual(['Lychnidos', 'Achrida', 'Ohrid']);
  expect(result.sofia.map(function (row) { return row && row[0]; })).toEqual(['Serdica', 'Sredets', 'Sofia']);
  expect(result.split.map(function (row) { return row && row[0]; })).toEqual(['Salona', 'Spalatum', 'Spalato', 'Split']);
  expect(result.zadar.map(function (row) { return row && row[0]; })).toEqual(['Zara', 'Jadres', 'Jadara']);
});

test('Ioannina and Ras open with their Roman names before the Slavic and Byzantine ones are recorded', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:'data/place_names_byzantium.js', counties:NAMED, skipped:[] });
  const result = await page.evaluate(function () {
    const names = FB.placeNames;
    function at(county, culture, year) {
      const row = names.starting(county, culture, year);
      return row && [row.name, row.head];
    }
    return {
      // Ioannina is first recorded in 879: a Greek county opens with the Roman region before, and keeps its own name after.
      ioannina:[at('ioannina', 'greek', 476), at('ioannina', 'greek', 800), at('ioannina', 'greek', 1066)],
      // Ras opens Roman in the early starts, whatever its main culture, and Slavic from 711.
      ras:[at('ras', 'roman', 451), at('ras', 'greek', 634), at('ras', 'slavic', 711), at('ras', 'slavic', 1096)],
      bosna:[at('bosna', 'roman', 568), at('bosna', 'slavic', 711)],
      unlisted:[at('athens', 'greek', 800), at('thebes', 'greek', 800)]
    };
  });
  expect(result.ioannina).toEqual([['Epirus', 'Dodona'], ['Epirus', 'Dodona'], null]);
  expect(result.ras).toEqual([['Dardania', 'Arsa'], ['Dardania', 'Arsa'], ['Raška', 'Raška'], ['Raška', 'Raška']]);
  expect(result.bosna).toEqual([['Hedum', 'Aquae Sulphurae'], ['Bosna', 'Bosna']]);
  expect(result.unlisted).toEqual([null, null]);
});
