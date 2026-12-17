'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_africa.js',
  'data/cultures.js',
  'data/bookmark_451_scaffold_b.js',
  'data/bookmark_451_scaffold_d.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

test.describe.configure({ mode:'parallel' });

const REGION = 'data/place_names_africa.js';

/* The counties this region file names. */
const ADDED = [
  'aghmat', 'algiers', 'awjila_oasis', 'axum', 'barqa', 'constantine', 'dongola', 'draa_oases', 'fes',
  'garama', 'ghadames_oasis', 'kairouan', 'lalibela', 'oran', 'qasr_ibrim', 'sale', 'sijilmasa', 'sirte', 'soba',
  'tahert', 'tangier', 'tlemcen', 'tripoli', 'tunis'
];

/* The Sahelian counties: their peoples belong to no name group yet. */
const SKIPPED = ['jenne_district', 'gao_district', 'chad_lakeshore', 'kumbi_district', 'timbuktu_district'];

/* Counties only the worlds of the early starts declare. */
const WORLD_ONLY = ['draa_oases', 'garama', 'ghadames_oasis', 'awjila_oasis', 'qasr_ibrim'];

const ASSIGNED = ADDED.concat(SKIPPED);

/* [county, main culture, year, county name, main settlement name] */
const LANDMARKS = [
  ['tunis', 'roman', 476, 'Carthage', 'Carthage'],
  ['tunis', 'berber', 867, 'Tunis', 'Tunis'],
  ['kairouan', 'roman', 634, 'Byzacena', 'Sufetula'],
  ['kairouan', 'berber', 800, 'Kairouan', 'Kairouan'],
  ['tripoli', 'roman', 476, 'Oea', 'Oea'],
  ['tripoli', 'arabic', 867, 'Tarabulus al-Gharb', 'Tarabulus al-Gharb'],
  ['fes', 'moorish', 476, 'Volubilis', 'Volubilis'],
  ['fes', 'berber', 711, 'Walili', 'Walili'],
  ['fes', 'berber', 800, 'Fes', 'Fes'],
  ['tahert', 'moorish', 476, 'Bavares', 'Columnata'],
  ['tahert', 'berber', 711, 'Tingartia', 'Tingartia'],
  ['tahert', 'berber', 800, 'Tahert', 'Tahert'],
  ['algiers', 'roman', 568, 'Icosium', 'Icosium'],
  ['algiers', 'berber', 867, 'Icosium', 'Icosium'],
  ['algiers', 'berber', 1096, 'Jazair Bani Mazghanna', 'Jazair Bani Mazghanna'],
  ['constantine', 'moorish', 568, 'Constantina', 'Constantina'],
  ['constantine', 'berber', 1096, 'Qusantina', 'Qusantina'],
  ['sijilmasa', 'berber', 476, 'Ger', 'Ger'],
  ['sijilmasa', 'berber', 634, 'Tafilalt', 'Tafilalt'],
  ['sijilmasa', 'berber', 800, 'Sijilmasa', 'Sijilmasa'],
  ['sale', 'berber', 568, 'Sala', 'Sala'],
  ['sale', 'berber', 867, 'Salé', 'Salé'],
  ['barqa', 'greek', 634, 'Berenice', null],
  ['ghadames_oasis', 'berber', 476, 'Cidamus', 'Cidamus'],
  ['ghadames_oasis', 'berber', 1066, 'Ghadamis', 'Ghadamis'],
  ['dongola', 'nubian', 476, 'Makouria', 'Tungul'],
  ['dongola', 'nubian', 800, 'Tungul', 'Tungul'],
  ['qasr_ibrim', 'nubian', 634, 'Primis', 'Primis'],
  ['qasr_ibrim', 'nubian', 867, 'Silmi', 'Silmi'],
  ['soba', 'nubian', 568, 'Alodia', 'Alwa'],
  ['axum', 'abyssinian', 1066, 'Axum', 'Axum']
];

/* Main cultures that keep the name their world gives: no entry, no opening
   entry that reaches their year. */
const UNCHANGED = [
  ['barqa', 'coptic', 711],
  ['soba', 'nubian', 800],
  ['gao_district', 'sahelian_476', 1066],
  ['kumbi_district', 'soninke_1066', 1096]
];

async function openStart(page, info, id) {
  await openTitle(page, info);
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      FB.bookmarkSources.loadDates([id], function (error) {
        if (error) { reject(error); return; }
        FB.bookmarkSources.prepareSetup(id);
        FB.configureReligions();
        FB.configureCultures();
        resolve();
      });
    });
  }, id);
}

test('the africa region file has no faults and names or skips every assigned county', async function ({ page }, info) {
  await openStart(page, info, '451');
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, REGION)).toBe(true);
  const result = await loadRegion(page, { file:REGION, counties:ASSIGNED, skipped:SKIPPED });
  expect(result.error).toBeNull();
  expect(result.added).toEqual(ADDED.slice().sort());
  expect(result.missing).toEqual([]);
  expect(result.repeated).toEqual([]);
  // A county only the early worlds declare is checked against the world itself below.
  const rest = result.faults.filter(function (message) {
    return !WORLD_ONLY.some(function (id) { return message.indexOf('placeNames.' + id) >= 0; });
  });
  expect(rest).toEqual([]);
});

test('the counties only the early worlds declare exist in the 451 world', async function ({ page }, info) {
  await openStart(page, info, '451');
  const known = await page.evaluate(async function (ids) {
    await new Promise(function (resolve, reject) {
      FB.activateBookmark('451', null, function (error) { if (error) reject(error); else resolve(); });
    });
    return ids.map(function (id) { return FB.world.byId[id] ? id : null; });
  }, WORLD_ONLY);
  expect(known).toEqual(WORLD_ONLY);
});

test('landmark counties open with the name their ruling culture used', async function ({ page }, info) {
  await openTitle(page, info);
  await loadRegion(page, { file:REGION, counties:ASSIGNED, skipped:SKIPPED });
  const shown = await page.evaluate(function (rows) {
    return rows.map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return at ? [at.name, at.head] : null;
    });
  }, LANDMARKS);
  expect(shown).toEqual(LANDMARKS.map(function (row) {
    return [row[3], row[4]];
  }));
});

test('a county whose people have no name of their own keeps the name its world gives it', async function ({ page }, info) {
  await openTitle(page, info);
  await loadRegion(page, { file:REGION, counties:ASSIGNED, skipped:SKIPPED });
  const shown = await page.evaluate(function (rows) {
    return rows.map(function (row) { return FB.placeNames.starting(row[0], row[1], row[2]); });
  }, UNCHANGED);
  expect(shown).toEqual(UNCHANGED.map(function () { return null; }));
});

test('every entry uses a shipped group and the old names age on their founding years', async function ({ page }, info) {
  await openTitle(page, info);
  await loadRegion(page, { file:REGION, counties:ASSIGNED, skipped:SKIPPED });
  const aged = await page.evaluate(function () {
    function at(county, id, year) {
      const entry = FB.placeNames.aged(county, id, year);
      return entry ? entry.name : null;
    }
    return [
      at('fes', 'arabic_walili', 788), at('fes', 'arabic_walili', 789),
      at('sijilmasa', 'arabic_tafilalt', 756), at('sijilmasa', 'arabic_tafilalt', 757),
      at('algiers', 'arabic_icosium', 971), at('algiers', 'arabic_icosium', 972),
      at('tahert', 'arabic_tingartia', 760), at('tahert', 'arabic_tingartia', 761),
      at('dongola', 'nubian_early', 700), at('dongola', 'nubian_early', 701),
      at('qasr_ibrim', 'nubian_early', 700), at('qasr_ibrim', 'nubian_early', 701)
    ];
  });
  expect(aged).toEqual([
    'Walili', 'Fes', 'Tafilalt', 'Sijilmasa', 'Icosium', 'Jazair Bani Mazghanna',
    'Tingartia', 'Tahert', 'Makouria', 'Tungul', 'Primis', 'Silmi'
  ]);
});
