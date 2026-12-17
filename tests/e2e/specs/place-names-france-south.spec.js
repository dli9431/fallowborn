'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_france_south.js',
  'data/cultures.js',
  'js/place_names.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

/* The thirty counties this region names. Every one has an entry; none is skipped. */
const COUNTIES = ['bordeaux', 'agen', 'perigueux', 'poitiers', 'angouleme', 'limoges', 'toulouse', 'albi',
  'cahors', 'rodez', 'clermont', 'le_puy', 'bayonne', 'auch', 'narbonne', 'beziers', 'carcassonne', 'dijon',
  'besancon', 'auxerre', 'lyon', 'macon', 'vienne', 'arles', 'marseille', 'avignon', 'nice', 'geneva',
  'chambery', 'grenoble'];

test('the Southern France table is valid, names all thirty counties and repeats no name in a group', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_france_south.js')).toBe(true);
  const result = await loadRegion(page, { file:'data/place_names_france_south.js', counties:COUNTIES, skipped:[] });
  expect(result).toEqual({ error:null, added:COUNTIES.slice().sort(), faults:[], missing:[], repeated:[] });
});

test('landmark names follow the culture that rules, the start year and the opening rule', async function ({ page }, info) {
  await openGame(page, info);
  const loaded = await loadRegion(page, { file:'data/place_names_france_south.js', counties:COUNTIES, skipped:[] });
  expect(loaded.error).toBeNull();
  const names = await page.evaluate(function () {
    /* [county, culture, year] */
    const cases = [
      ['narbonne', 'gallo_roman', 476], ['narbonne', 'andalusi', 800], ['carcassonne', 'arabic', 800],
      ['toulouse', 'occitan', 867], ['toulouse', 'occitan', 711],
      ['clermont', 'gallo_roman', 476], ['clermont', 'frankish', 867], ['le_puy', 'gallo_roman', 451],
      ['lyon', 'frankish', 711], ['lyon', 'frankish', 867], ['bayonne', 'basque', 711],
      ['geneva', 'german', 1066], ['geneva', 'frankish', 1066], ['poitiers', 'frankish', 1204]
    ];
    return cases.map(function (c) {
      const at = FB.placeNames.starting(c[0], c[1], c[2]);
      return at && [at.name, at.head];
    });
  });
  expect(names).toEqual([
    ['Narbo', 'Narbo'], ['Arbuna', 'Arbuna'], ['Qarqashuna', 'Qarqashuna'],
    ['Toulouse', 'Toulouse'], null,
    ['Arverni', 'Augustonemetum'], ['Clermont', 'Clermont'], ['Anicium', 'Anicium'],
    ['Lugdunum', 'Lugdunum'], ['Lyon', 'Lyon'], ['Lapurdum', 'Lapurdum'],
    ['Genf', 'Genf'], ['Genève', 'Genève'], ['Poitiers', 'Poitiers']
  ]);
});
