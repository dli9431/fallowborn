'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_central_europe.js',
  'data/cultures.js',
  'js/place_names.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

test.describe.configure({ mode:'parallel' });

/* The 50 counties of this region. Every one has an entry, so none is skipped. */
const COUNTIES = [
  'wurzburg', 'nurnberg', 'bamberg', 'frankfurt', 'mainz', 'worms', 'koblenz', 'augsburg', 'ulm', 'konstanz',
  'zurich', 'freiburg', 'munich', 'regensburg', 'passau', 'salzburg', 'wien', 'linz', 'klagenfurt', 'graz',
  'hamburg', 'hannover', 'braunschweig', 'magdeburg', 'erfurt', 'leipzig', 'meissen', 'veligrad', 'olomouc',
  'brno', 'nitra', 'bratislava', 'praha', 'plzen', 'budejovice', 'poznan', 'gniezno', 'plock', 'krakow',
  'wroclaw', 'gdansk', 'szczecin', 'mecklenburg', 'lubeck', 'szekesfehervar', 'moson', 'sirmium', 'osijek',
  'gyula', 'cluj'
];
const SKIPPED = [];
const FILE = 'data/place_names_central_europe.js';

test('the region file loads cleanly and names every assigned county once per group', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, FILE)).toBe(true);
  const result = await loadRegion(page, { file:FILE, counties:COUNTIES, skipped:SKIPPED });
  expect(result.error).toBeNull();
  expect(result.faults).toEqual([]);
  expect(result.missing).toEqual([]);
  expect(result.repeated).toEqual([]);
  expect(result.added).toEqual(COUNTIES.slice().sort());
});

test('every entry has a plain name, a known group and a Latin base name', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES });
  const result = await page.evaluate(function (ids) {
    const bad = [], noLatin = [], badOpen = [];
    ids.forEach(function (id) {
      const row = FBDATA.placeNames[id];
      row.names.forEach(function (entry) {
        const plain = entry.name.length > 0 && entry.name.length <= 40 && entry.name.indexOf('\u2014') < 0 &&
          entry.name === entry.name.trim();
        if (!plain || !FBDATA.placeNameGroups[entry.group]) bad.push(id + ':' + entry.id);
        if (entry.id !== entry.group) bad.push(id + ':id');
      });
      if (!row.names.some(function (entry) { return entry.group === 'latin'; })) noLatin.push(id);
      if (!row.openBefore || row.openBefore.year !== 750 || row.openBefore.entry !== 'latin') badOpen.push(id);
    });
    return { bad:bad, noLatin:noLatin, badOpen:badOpen };
  }, COUNTIES);
  expect(result).toEqual({ bad:[], noLatin:[], badOpen:[] });
});

test('landmark counties open with the names their ruling culture used', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES });
  const names = await page.evaluate(function () {
    const before = JSON.stringify(FBDATA.placeNames);
    const rows = [
      ['wien', 'roman', 476], ['wien', 'german', 711], ['wien', 'german', 867],
      ['frankfurt', 'roman', 476], ['frankfurt', 'german', 867],
      ['nurnberg', 'roman', 476], ['nurnberg', 'german', 1066],
      ['bratislava', 'slavic', 867], ['bratislava', 'german', 1241], ['bratislava', 'magyar', 1096],
      ['bratislava', 'magyar', 894], ['gdansk', 'slavic', 1096], ['gdansk', 'german', 1241],
      ['sirmium', 'greek', 1066], ['sirmium', 'roman', 476], ['cluj', 'magyar', 1204], ['cluj', 'german', 1241],
      ['gyula', 'slavic', 867], ['lubeck', 'slavic', 1066], ['lubeck', 'german', 1241],
      ['regensburg', 'frankish', 800], ['no_such_county', 'german', 867]
    ];
    const shown = rows.map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return at && [at.name, at.head];
    });
    return { shown:shown, pure:before === JSON.stringify(FBDATA.placeNames) };
  });
  expect(names).toEqual({
    shown:[
      ['Vindobona', 'Vindobona'], ['Vindobona', 'Vindobona'], ['Wien', 'Wien'],
      ['Bucinobantes', 'Nida'], ['Frankfurt', 'Frankfurt'],
      ['Raetovarii', null], ['Nürnberg', 'Nürnberg'],
      ['Bratislava', 'Bratislava'], ['Pressburg', 'Pressburg'], ['Pozsony', 'Pozsony'],
      null, ['Gdańsk', 'Gdańsk'], ['Danzig', 'Danzig'],
      ['Sirmion', 'Sirmion'], ['Sirmium', 'Sirmium'], ['Kolozsvár', 'Kolozsvár'], ['Klausenburg', 'Klausenburg'],
      ['Belgrad', 'Belgrad'], ['Liubice', 'Liubice'], ['Lübeck', 'Lübeck'],
      null, null
    ],
    pure:true
  });
});

test('the main settlement of a county named for a people takes its own name', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES });
  const heads = await page.evaluate(function () {
    return ['nurnberg', 'bamberg', 'nitra', 'poznan'].map(function (id) {
      return FBDATA.placeNames[id].names.map(function (entry) {
        return entry.group + ':' + entry.name + ':' + FB.placeNames.headName(id, entry.id);
      });
    });
  });
  expect(heads).toEqual([
    ['latin:Raetovarii:null', 'german:Nürnberg:Nürnberg'],
    ['latin:Armalausi:null', 'german:Bamberg:Bamberg'],
    ['latin:Granua:null', 'slavic:Nitra:Nitra', 'german:Neutra:Neutra', 'hungarian:Nyitra:Nyitra'],
    ['latin:Lugii:null', 'slavic:Poznań:Poznań', 'german:Posen:Posen']
  ]);
});
