'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_france_north.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

test.describe.configure({ mode:'parallel' });

/* The counties this region names, as a fixed list: another region's counties
   are not this spec's business. */
const COUNTIES = ['paris', 'chartres', 'sens', 'orleans', 'rouen', 'caen', 'evreux', 'bayeux', 'angers', 'tours',
  'le_mans', 'blois', 'bourges', 'reims', 'troyes', 'chalons', 'amiens', 'st_quentin', 'laon', 'bruges', 'ghent',
  'boulogne', 'arras', 'rennes', 'nantes', 'vannes', 'quimper', 'st_brieuc', 'metz', 'verdun', 'nancy', 'strasbourg',
  'basel', 'aachen', 'trier', 'luxembourg', 'liege', 'cologne', 'utrecht', 'amsterdam', 'groningen', 'bremen'];
const SKIPPED = [];

/* Load the region into a fresh game. A later load order may already hold it,
   so its counties are cleared first. */
async function openRegion(page, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_france_north.js')).toBe(true);
  await page.evaluate(function (ids) {
    ids.forEach(function (id) { delete FBDATA.placeNames[id]; });
  }, COUNTIES);
  return loadRegion(page, { file:'data/place_names_france_north.js', counties:COUNTIES, skipped:SKIPPED });
}

test('the northern France table has no faults, covers its 42 counties and repeats no name in a group', async function ({ page }, info) {
  const result = await openRegion(page, info);
  expect(COUNTIES).toHaveLength(42);
  expect({ error:result.error, faults:result.faults, missing:result.missing, repeated:result.repeated })
    .toEqual({ error:null, faults:[], missing:[], repeated:[] });
  expect(result.added).toEqual(COUNTIES.slice().sort());
});

test('each county names the Latin entry the 476 world uses and has an opening entry', async function ({ page }, info) {
  await openRegion(page, info);
  const result = await page.evaluate(function (ids) {
    return ids.map(function (id) {
      const row = FBDATA.placeNames[id], latin = FB.placeNames.entry(id, 'latin');
      return {
        id:id, head:row.head === true,
        latin:!!latin && latin.group === 'latin',
        open:!!row.openBefore && FB.placeNames.entry(id, row.openBefore.entry) === latin,
        groups:row.names.map(function (entry) { return entry.group; }).sort().join(',')
      };
    }).filter(function (row) { return !row.head || !row.latin || !row.open; });
  }, COUNTIES);
  expect(result).toEqual([]);
});

test('landmark counties open with the name their ruling culture used', async function ({ page }, info) {
  await openRegion(page, info);
  const shown = await page.evaluate(function () {
    const rows = [
      ['paris', 'gallo_roman', 476], ['paris', 'frankish', 711], ['paris', 'frankish', 800],
      ['caen', 'gallo_roman', 634], ['caen', 'norman', 1096],
      ['rennes', 'brezhon', 867], ['quimper', 'brezhon', 1096], ['quimper', 'frankish', 1096],
      ['cologne', 'german', 867], ['ghent', 'german', 1096], ['ghent', 'english', 1300],
      ['liege', 'german', 1096], ['liege', 'frankish', 1096],
      ['aachen', 'frankish', 711], ['aachen', 'frankish', 800], ['aachen', 'german', 1096],
      ['groningen', 'roman', 476], ['bremen', 'roman', 476], ['nancy', 'roman', 476]
    ];
    const before = JSON.stringify(FBDATA.placeNames), rng = FB.getRngState();
    const out = rows.map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return row.join(' ') + ': ' + (at ? at.name + ' / ' + at.head : 'none');
    });
    return { out:out, pure:before === JSON.stringify(FBDATA.placeNames) && rng === FB.getRngState() };
  });
  expect(shown.pure).toBe(true);
  expect(shown.out).toEqual([
    'paris gallo_roman 476: Parisii / Parisii',
    'paris frankish 711: Parisii / Parisii',
    'paris frankish 800: Paris / Paris',
    'caen gallo_roman 634: Viducasses / Aregenua',
    'caen norman 1096: Caen / Caen',
    'rennes brezhon 867: Roazhon / Roazhon',
    'quimper brezhon 1096: Kemper / Kemper',
    'quimper frankish 1096: Quimper / Quimper',
    'cologne german 867: Köln / Köln',
    'ghent german 1096: Gent / Gent',
    'ghent english 1300: Ghent / Ghent',
    'liege german 1096: Lüttich / Lüttich',
    'liege frankish 1096: Liège / Liège',
    'aachen frankish 711: Aquae Granni / Aquae Granni',
    /* A Frankish county in the German-speaking Rhineland keeps the name it has. */
    'aachen frankish 800: none',
    'aachen german 1096: Aachen / Aachen',
    'groningen roman 476: Frisii / Ezinge',
    'bremen roman 476: Angrivarii / Fabiranum',
    'nancy roman 476: Leuci / Tullum'
  ]);
});
