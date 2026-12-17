'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_near_east.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

test.describe.configure({ mode:'parallel' });

/* The 41 counties this region names (docs/research/place-names-near-east.md). */
const COUNTIES = ['alexandria', 'rosetta', 'fustat', 'fayyum', 'asyut', 'luxor', 'aswan', 'siwa_oasis',
  'damascus', 'homs', 'aleppo', 'hama', 'manbij', 'antioch', 'jerusalem', 'acre', 'amman', 'palmyra_district',
  'mosul', 'amida', 'edessa', 'harran', 'raqqa', 'baghdad', 'samarra', 'kufa', 'basra', 'wasit',
  'mecca', 'medina', 'yamama', 'qatif', 'sanaa', 'aden', 'shibam', 'zeila', 'muscat', 'nizwa', 'sohar',
  'najran_oasis', 'tayma_oasis'];
/* No county is left out. */
const SKIPPED = [];

/* [county, main culture, year, county name, main settlement name or null] */
const LANDMARKS = [
  ['damascus', 'roman', 451, 'Damascus', 'Damascus'],
  ['damascus', 'syriac', 476, 'Darmsuq', 'Darmsuq'],
  ['damascus', 'arabic', 711, 'Dimashq', 'Dimashq'],
  ['jerusalem', 'syriac', 493, 'Hierosolyma', 'Hierosolyma'],
  ['jerusalem', 'arabic', 800, 'Bayt al-Maqdis', 'Bayt al-Maqdis'],
  ['jerusalem', 'frankish', 1110, 'Jerusalem', 'Jerusalem'],
  ['acre', 'frankish', 1150, 'Acre', 'Saint-Jean-d’Acre'],
  ['edessa', 'armenian', 1000, 'Urha', 'Urha'],
  ['edessa', 'frankish', 1110, 'Rohais', 'Rohais'],
  ['alexandria', 'coptic', 711, 'Rakoti', 'Rakoti'],
  ['alexandria', 'arabic', 800, 'al-Iskandariya', 'al-Iskandariya'],
  ['rosetta', 'coptic', 711, 'Bolbitine', 'Bolbitine'],
  ['rosetta', 'arabic', 900, 'Rashid', 'Rashid'],
  ['siwa_oasis', 'berber', 451, 'Ammon', 'Ammon'],
  ['siwa_oasis', 'berber', 800, 'Siwa', 'Siwa'],
  /* Fustat was founded in 641 and Cairo in 969. */
  ['fustat', 'coptic', 634, 'Babylon', 'Babylon'],
  ['fustat', 'coptic', 711, null, null],
  ['fustat', 'arabic', 800, 'Fustat', 'Fustat'],
  /* Cairo is a separate site; the main settlement of every start's layout stays Fustat. */
  ['fustat', 'arabic', 1100, 'al-Qahira', 'Fustat'],
  /* Baghdad was founded in 762 beside Ctesiphon. */
  ['baghdad', 'persian', 634, 'Tisfun', 'Tisfun'],
  ['baghdad', 'arabic', 700, 'al-Madain', 'al-Madain'],
  ['baghdad', 'arabic', 800, 'Baghdad', 'Baghdad'],
  ['samarra', 'persian', 711, 'Charcha', 'Charcha'],
  ['samarra', 'arabic', 900, 'Samarra', 'Samarra'],
  ['mosul', 'syriac', 476, 'Adiabene', null],
  ['mosul', 'persian', 634, 'Budh-Ardashir', 'Budh-Ardashir'],
  ['kufa', 'syriac', 476, 'Hirta', 'Aqola'],
  ['kufa', 'arabic', 634, 'al-Hira', 'al-Hira'],
  ['kufa', 'arabic', 711, 'Kufa', 'Kufa'],
  ['basra', 'syriac', 476, 'Charax', 'Charax'],
  ['basra', 'arabic', 711, 'Basra', 'Basra'],
  ['wasit', 'persian', 634, 'Kashkar', 'Kashkar'],
  ['wasit', 'arabic', 650, 'Kaskar', 'Kaskar'],
  ['wasit', 'arabic', 711, 'Wasit', 'Wasit'],
  /* Arabia's early cultures are dated cultures, so a culture the game does not know yet opens the same name. */
  ['mecca', 'arabian_476', 451, 'Makka', 'Makka'],
  ['medina', 'arabian_476', 451, 'Yathrib', 'Yathrib'],
  ['medina', 'arabic', 634, 'Medina', 'Medina'],
  ['yamama', 'arabian_476', 568, 'Yamama', 'Hajar'],
  ['qatif', 'arabian_476', 568, 'Qatif', null],
  ['sanaa', 'south_arabian_476', 451, 'Sanaa', 'Sanaa'],
  ['aden', 'south_arabian_476', 568, 'Aden', 'Aden'],
  ['shibam', 'south_arabian_476', 476, 'Shibam', 'Shibam'],
  ['zeila', 'horn_coastal_476', 451, 'Avalites', 'Avalites'],
  ['zeila', 'arabic', 800, 'Zeila', 'Zeila'],
  ['muscat', 'arabian_476', 476, 'Cryptus Portus', 'Cryptus'],
  ['muscat', 'arabic', 800, 'Masqat', 'Masqat'],
  ['nizwa', 'arabian_476', 476, 'Nizwa', null],
  ['sohar', 'arabian_476', 451, 'Sohar', 'Sohar'],
  ['najran_oasis', 'arabian_476', 451, 'Najran', 'Najran'],
  ['tayma_oasis', 'arabian_476', 568, 'Tayma', 'Tayma']
];

test('the Egypt, Syria, Iraq and Arabia table has no faults, covers every county and repeats no name in a group', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_near_east.js')).toBe(true);
  const result = await loadRegion(page, { file:'data/place_names_near_east.js', counties:COUNTIES, skipped:SKIPPED });
  expect(result.error).toBeNull();
  expect(result.added).toEqual(COUNTIES.slice().sort());
  expect(result.faults).toEqual([]);
  expect(result.missing).toEqual([]);
  expect(result.repeated).toEqual([]);
  const shape = await page.evaluate(function (ids) {
    const table = FBDATA.placeNames, groups = FBDATA.placeNameGroups, bad = [];
    ids.forEach(function (id) {
      const row = table[id];
      if (!row || !row.names.some(function (entry) { return !!entry.group; })) bad.push(id + ' has no group entry');
      row.names.forEach(function (entry) {
        [entry.name, entry.head].forEach(function (text) {
          if (typeof text === 'string' && /[\u2013\u2014]/.test(text)) bad.push(id + ' ' + entry.id + ' has a dash');
        });
        if (entry.group && !groups[entry.group]) bad.push(id + ' ' + entry.id + ' names no group');
      });
    });
    return bad;
  }, COUNTIES);
  expect(shape).toEqual([]);
});

test('landmark counties open with the name their main culture used', async function ({ page }, info) {
  await openGame(page, info);
  const loaded = await loadRegion(page, { file:'data/place_names_near_east.js', counties:COUNTIES, skipped:SKIPPED });
  expect(loaded.error).toBeNull();
  const shown = await page.evaluate(function (rows) {
    const before = JSON.stringify(FBDATA.placeNames), rng = JSON.stringify(FB.getRngState());
    const out = rows.map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return [row[0], row[1], row[2], at ? at.name : null, at ? at.head : null];
    });
    return { out:out, pure:before === JSON.stringify(FBDATA.placeNames), rng:JSON.stringify(FB.getRngState()) === rng };
  }, LANDMARKS);
  expect(shown.out).toEqual(LANDMARKS);
  expect({ pure:shown.pure, rng:shown.rng }).toEqual({ pure:true, rng:true });
});
