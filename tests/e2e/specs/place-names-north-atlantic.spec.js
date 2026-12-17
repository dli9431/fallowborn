'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_north_atlantic.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

/* The counties this region covers, and the five that have no entry. */
const COUNTIES = ['scone', 'dundee', 'aberdeen', 'elgin', 'inverness', 'edinburgh', 'stirling', 'glasgow',
  'dumbarton', 'whithorn', 'iona', 'man', 'lewis', 'ulaid', 'tir_eoghain', 'tara', 'dublin', 'kilkenny',
  'wexford', 'galway', 'tuam', 'roscommon', 'cashel', 'cork', 'limerick', 'caithness', 'orkney', 'shetland',
  'faroes', 'iceland_southwest', 'iceland_west', 'iceland_northwest', 'iceland_north', 'iceland_east',
  'iceland_south', 'iceland_central_highlands', 'iceland_west_highlands', 'iceland_southeast_highlands'];
const SKIPPED = ['iceland_south', 'iceland_central_highlands', 'iceland_west_highlands',
  'iceland_southeast_highlands'];

test('the north Atlantic table is valid, covers every county and names its landmarks', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_north_atlantic.js')).toBe(true);
  const region = await loadRegion(page, { file:'data/place_names_north_atlantic.js', counties:COUNTIES, skipped:SKIPPED });
  expect(COUNTIES).toHaveLength(38);
  expect(region.error).toBeNull();
  expect(region.faults).toEqual([]);
  expect(region.missing).toEqual([]);
  expect(region.repeated).toEqual([]);
  expect(region.added).toEqual(COUNTIES.filter(function (id) { return SKIPPED.indexOf(id) < 0; }).sort());

  const landmarks = await page.evaluate(function () {
    const names = FB.placeNames;
    const out = {};
    [['dublin', 'gaelic'], ['edinburgh', 'brythonic'], ['dumbarton', 'brythonic'], ['orkney', 'norse'],
      ['faroes', 'norse'], ['iceland_west', 'norse'], ['scone', 'latin'], ['limerick', 'norse'],
      ['caithness', 'norse'], ['lewis', 'norse']].forEach(function (row) {
      const entry = names.entryFor(row[0], row[1]);
      out[row[0] + ':' + row[1]] = entry && entry.name;
    });
    return out;
  });
  expect(landmarks).toEqual({
    'dublin:gaelic':'Baile Átha Cliath', 'edinburgh:brythonic':'Din Eidyn', 'dumbarton:brythonic':'Alt Clut',
    'orkney:norse':'Orkneyjar', 'faroes:norse':'Færeyjar', 'iceland_west:norse':'Breiðafjörður',
    'scone:latin':'Venicones', 'limerick:norse':'Hlymrekr', 'caithness:norse':'Katanes', 'lewis:norse':'Ljóðhús'
  });
});

test('counties open with the name of their main culture, and the early British ones with a period name', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:'data/place_names_north_atlantic.js', counties:COUNTIES, skipped:SKIPPED });
  const opened = await page.evaluate(function () {
    const rows = [
      ['scone', 'brezhon', 634], ['scone', 'gaelic', 711], ['dundee', 'brezhon', 568], ['dundee', 'gaelic', 1204],
      ['inverness', 'brezhon', 476], ['inverness', 'gaelic', 1096], ['edinburgh', 'brezhon', 634],
      ['edinburgh', 'english', 1096], ['dublin', 'gaelic', 1096], ['tir_eoghain', 'gaelic', 1241],
      ['orkney', 'norse', 867], ['iceland_west', 'norse', 1066], ['caithness', 'brezhon', 867],
      ['man', 'norse', 1096]
    ];
    return rows.map(function (row) { return FB.placeNames.starting(row[0], row[1], row[2]); });
  });
  expect(opened).toEqual([
    { name:'Venicones', head:'Orrea' }, { name:'Sgàin', head:'Sgàin' },
    { name:'Dundee', head:'Dundee' }, { name:'Dùn Dè', head:'Dùn Dè' },
    { name:'Decantae', head:null }, { name:'Inbhir Nis', head:'Inbhir Nis' },
    { name:'Din Eidyn', head:'Din Eidyn' }, { name:'Edinburgh', head:'Edinburgh' },
    { name:'Baile Átha Cliath', head:'Baile Átha Cliath' }, { name:'Tír Eoghain', head:null },
    { name:'Orkneyjar', head:null }, { name:'Breiðafjörður', head:null },
    null, null
  ]);
});
