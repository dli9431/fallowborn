'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_england_wales.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

test.describe.configure({ mode:'parallel' });

const FILE = 'data/place_names_england_wales.js';
/* The 39 counties of this region, each with an entry. */
const COUNTIES = ['winchester', 'salisbury', 'dorset', 'bath', 'exeter', 'cornwall', 'canterbury', 'rochester',
  'chichester', 'lewes', 'london', 'colchester', 'tamworth', 'derby', 'nottingham', 'leicester', 'gloucester',
  'worcester', 'warwick', 'chester', 'shrewsbury', 'northampton', 'bedford', 'norwich', 'ipswich', 'cambridge',
  'lincoln', 'stamford', 'york', 'scarborough', 'bamburgh', 'durham', 'carlisle', 'lancaster', 'gwynedd', 'powys',
  'cardigan', 'carmarthen', 'cardiff'];

test('the region file is valid, names every county and repeats no name in a group', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, FILE)).toBe(true);
  const result = await loadRegion(page, { file:FILE, counties:COUNTIES });
  expect(result.error).toBeNull();
  expect(result.added).toEqual(COUNTIES.slice().sort());
  expect(result.faults).toEqual([]);
  expect(result.missing).toEqual([]);
  expect(result.repeated).toEqual([]);
  /* A county belongs to one file, so loading it again is refused. */
  const again = await loadRegion(page, { file:FILE, counties:COUNTIES });
  expect({ error:again.error, added:again.added }).toEqual({ error:'County already has place names: winchester', added:[] });
});

test('every county has a name its own people used, in the groups this region uses', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES });
  const shown = await page.evaluate(function (ids) {
    const groups = ['latin', 'brythonic', 'english', 'norse', 'gallo_romance'];
    const out = { stray:[], noLocal:[], noOpening:[], longest:0, marks:[] };
    ids.forEach(function (id) {
      const row = FBDATA.placeNames[id], used = {};
      row.names.forEach(function (entry) {
        if (groups.indexOf(entry.group) < 0) out.stray.push(id + ':' + entry.group);
        used[entry.group] = true;
        out.longest = Math.max(out.longest, entry.name.length, (entry.head || '').length);
        if (/[^A-Za-z ]/.test(entry.name) || /[^A-Za-z ]/.test(entry.head || '')) out.marks.push(id + ':' + entry.name);
      });
      if (!used.english && !used.brythonic) out.noLocal.push(id);
      /* A county with no Latin entry needs a British main culture's own name to open with. */
      if (!row.openBefore && !used.brythonic) out.noOpening.push(id);
    });
    return out;
  }, COUNTIES);
  expect(shown.stray).toEqual([]);
  expect(shown.noLocal).toEqual([]);
  expect(shown.noOpening).toEqual([]);
  expect(shown.marks).toEqual([]);
  expect(shown.longest).toBeLessThanOrEqual(40);
});

test('landmark names are the recorded ones', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES });
  const names = await page.evaluate(function () {
    function name(county, id) {
      const entry = FB.placeNames.entry(county, id);
      return entry ? entry.name : null;
    }
    return {
      york:['latin', 'brythonic', 'english', 'norse', 'gallo_romance'].map(function (id) { return name('york', id); }),
      london:['latin', 'brythonic', 'english', 'norse', 'gallo_romance'].map(function (id) { return name('london', id); }),
      lincoln:['latin', 'english', 'gallo_romance'].map(function (id) { return name('lincoln', id); }),
      scarborough:['latin', 'english', 'norse'].map(function (id) { return name('scarborough', id); }),
      wales:[name('cardiff', 'brythonic'), name('carmarthen', 'brythonic'), name('cardigan', 'brythonic'),
        name('gwynedd', 'brythonic'), name('powys', 'brythonic'), name('cornwall', 'brythonic')],
      gloucester:[name('gloucester', 'brythonic'), name('worcester', 'brythonic'), name('canterbury', 'brythonic')],
      kept:[name('canterbury', 'latin'), name('bath', 'latin'), name('worcester', 'latin'), name('lewes', 'latin')],
      none:[name('salisbury', 'brythonic'), name('norwich', 'norse'), name('powys', 'english'), name('gwynedd', 'english')]
    };
  });
  expect(names).toEqual({
    york:['Eboracum', 'Caer Efrawc', 'York', 'Jorvik', 'Everwic'],
    london:['Londinium', 'Caer Lundain', 'London', 'Lundunir', 'Lundres'],
    lincoln:['Lindum', 'Lincoln', 'Nincole'],
    scarborough:['Gabrantovices', 'Scarborough', 'Skardaborg'],
    wales:['Caerdyf', 'Caer Myrdin', 'Ceredigion', 'Gwynedd', 'Powys', 'Kernow'],
    gloucester:['Caer Loyw', 'Caer Wrangon', 'Caer Gaint'],
    kept:['Durovernum', 'Aquae Sulis', 'Dobunni', 'Anderida'],
    none:[null, null, null, null]
  });
});

test('a county opens with the name of its main culture and the settlement name its entry gives', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES });
  const opened = await page.evaluate(function () {
    const rows = [
      ['york', 'hispano_roman', 476], ['york', 'brezhon', 476], ['york', 'english', 476], ['york', 'english', 699],
      ['york', 'english', 867], ['york', 'norse', 900], ['york', 'frankish', 1100],
      ['worcester', 'hispano_roman', 476], ['worcester', 'english', 1096],
      ['cardigan', 'brezhon', 1096], ['cardigan', 'english', 1204], ['gwynedd', 'brezhon', 1096],
      ['gwynedd', 'hispano_roman', 476], ['cornwall', 'brezhon', 800], ['cornwall', 'english', 1096],
      ['london', 'norse', 1000], ['salisbury', 'brezhon', 476], ['salisbury', 'brezhon', 634],
      ['powys', 'brezhon', 800], ['powys', 'english', 1096]
    ];
    return rows.map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return at && [at.name, at.head];
    });
  });
  expect(opened).toEqual([
    ['Eboracum', 'Eboracum'], ['Caer Efrawc', 'Caer Efrawc'], ['Eboracum', 'Eboracum'], ['York', 'York'],
    ['York', 'York'], ['Jorvik', 'Jorvik'], ['Everwic', 'Everwic'],
    ['Dobunni', 'Vertis'], ['Worcester', 'Worcester'],
    ['Ceredigion', 'Aberteifi'], ['Cardigan', 'Cardigan'], ['Gwynedd', null],
    ['Venedotia', 'Seguntium'], ['Kernow', 'Kernow'], ['Cornwall', 'Cornwall'],
    ['Lundunir', 'Lundunir'], ['Sorviodunum', 'Sorviodunum'], ['Sorviodunum', 'Sorviodunum'],
    ['Powys', 'Powys'], null
  ]);
});
