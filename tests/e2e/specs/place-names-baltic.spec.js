'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_baltic.js',
  'data/cultures.js',
  'js/place_names.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

/* The counties this region was assigned, and the one it leaves out. */
const COUNTIES = ['agder', 'stavanger', 'bergen', 'oslo', 'tonsberg', 'trondheim', 'halogaland', 'uppsala', 'birka',
  'skara', 'vaxjo', 'kalmar', 'visby', 'norrland', 'arhus', 'viborg', 'hedeby', 'ribe', 'roskilde', 'lund', 'sambia',
  'natangia', 'samogitia', 'vilnius', 'riga', 'jersika', 'tallinn', 'tartu', 'turku', 'hame', 'savo', 'kexholm',
  'torne_district'];
const SKIPPED = ['torne_district'];

test('the Baltic region table has no faults, covers its counties and repeats no name in a group', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_baltic.js')).toBe(true);
  const result = await loadRegion(page, { file:'data/place_names_baltic.js', counties:COUNTIES, skipped:SKIPPED });
  expect(result.error).toBeNull();
  expect(result.faults).toEqual([]);
  expect(result.missing).toEqual([]);
  expect(result.repeated).toEqual([]);
  expect(result.added).toEqual(COUNTIES.filter(function (id) { return SKIPPED.indexOf(id) < 0; }).sort());
});

test('landmark names follow the ruling culture and the year', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:'data/place_names_baltic.js', counties:COUNTIES, skipped:SKIPPED });
  const names = await page.evaluate(function () {
    return [
      ['trondheim', 'norse', 867], ['trondheim', 'norse', 1066], ['trondheim', 'norse', 1241],
      ['tallinn', 'finnic', 1241], ['tallinn', 'norse', 1100], ['tallinn', 'norse', 1241],
      ['tallinn', 'german', 1241], ['tallinn', 'slavic', 1241],
      ['tartu', 'german', 1241], ['tartu', 'rus', 1100], ['turku', 'norse', 1241], ['turku', 'finnic', 476],
      ['kexholm', 'finnic', 1096], ['kexholm', 'norse', 1241], ['kexholm', 'rus', 1241],
      ['samogitia', 'baltic', 476], ['sambia', 'german', 1241], ['vilnius', 'slavic', 1241],
      ['oslo', 'norse', 700], ['sambia', 'baltic', 1241], ['torne_district', 'finnic', 1096]
    ].map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return at && [at.name, at.head];
    });
  });
  expect(names).toEqual([
    ['Trondheim', 'Trondheim'], ['Nidaros', 'Nidaros'], ['Nidaros', 'Nidaros'],
    ['Tallinn', 'Tallinn'], ['Lyndanisse', 'Lyndanisse'], ['Reval', 'Reval'],
    ['Reval', 'Reval'], ['Kolyvan', 'Kolyvan'],
    ['Dorpat', 'Dorpat'], ['Yuryev', 'Yuryev'], ['Åbo', 'Åbo'], ['Turku', 'Turku'],
    ['Käkisalmi', 'Käkisalmi'], ['Kexholm', 'Kexholm'], ['Korela', 'Korela'],
    ['Žemaitija', null], ['Samland', null], ['Wilno', 'Wilno'],
    null, null, null
  ]);
});
