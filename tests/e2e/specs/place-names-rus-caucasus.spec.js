'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_rus_caucasus.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

test.describe.configure({ mode:'parallel' });

const FILE = 'data/place_names_rus_caucasus.js';
/* The 37 counties of this region. */
const COUNTIES = ['novgorod', 'ladoga', 'pskov', 'rostov', 'suzdal', 'beloozero', 'smolensk', 'kiev', 'pereyaslavl',
  'chernigov', 'kursk', 'polotsk', 'vitebsk', 'turov', 'minsk', 'volodymyr', 'lutsk', 'etelkoz', 'atil', 'sarkel',
  'tmutarakan', 'samandar', 'derbent', 'cherson', 'bolghar', 'bilyar', 'upper_kama', 'vychegda_district',
  'onega_district', 'van', 'ani', 'kars', 'dvin', 'tbilisi', 'kutaisi', 'sukhumi', 'magas'];
/* Left out on purpose, with the reason in docs/research/place-names-rus-caucasus.md. */
const SKIPPED = ['magas', 'upper_kama', 'vychegda_district', 'onega_district'];
const NAMED = COUNTIES.filter(function (id) { return SKIPPED.indexOf(id) < 0; });
const GROUPS = ['slavic', 'norse', 'greek', 'turkic', 'arabic', 'persian', 'hungarian', 'armenian', 'georgian'];

test('the region file is valid, names or skips every county and repeats no name in a group', async function ({ page }, info) {
  await openGame(page, info);
  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, FILE)).toBe(true);
  const result = await loadRegion(page, { file:FILE, counties:COUNTIES, skipped:SKIPPED });
  expect(result.error).toBeNull();
  expect(result.added).toEqual(NAMED.slice().sort());
  expect(result.faults).toEqual([]);
  expect(result.missing).toEqual([]);
  expect(result.repeated).toEqual([]);
  /* The skipped counties have no entry, and a county belongs to one file. */
  const again = await loadRegion(page, { file:FILE, counties:COUNTIES, skipped:SKIPPED });
  expect({ error:again.error, added:again.added }).toEqual({ error:'County already has place names: novgorod', added:[] });
  const left = await page.evaluate(function (ids) {
    return ids.filter(function (id) { return Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id); });
  }, SKIPPED);
  expect(left).toEqual([]);
});

test('every entry belongs to a group this region uses and names are plain and short', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES, skipped:SKIPPED });
  const shown = await page.evaluate(function (input) {
    const out = { stray:[], marks:[], longest:0, empty:[] };
    input.ids.forEach(function (id) {
      const row = FBDATA.placeNames[id], used = {};
      if (!row.names.length) out.empty.push(id);
      row.names.forEach(function (entry) {
        if (entry.group) {
          if (input.groups.indexOf(entry.group) < 0) out.stray.push(id + ':' + entry.group);
          used[entry.group] = true;
        }
        out.longest = Math.max(out.longest, entry.name.length, (entry.head || '').length);
        [entry.name, entry.head || ''].forEach(function (text) {
          /* Etelköz keeps the accent of the Hungarian name; no other name has a mark. */
          if (/[^A-Za-z \-]/.test(text) && text !== 'Etelköz') out.marks.push(id + ':' + text);
          if (/\u2014/.test(text)) out.marks.push(id + ':' + text);
        });
      });
    });
    return out;
  }, { ids:NAMED, groups:GROUPS });
  expect(shown.empty).toEqual([]);
  expect(shown.stray).toEqual([]);
  expect(shown.marks).toEqual([]);
  expect(shown.longest).toBeLessThanOrEqual(40);
});

test('landmark names are the recorded ones', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES, skipped:SKIPPED });
  const names = await page.evaluate(function () {
    function name(county, id) {
      const entry = FB.placeNames.entry(county, id);
      return entry ? entry.name : null;
    }
    return {
      novgorod:[name('novgorod', 'slavic'), name('novgorod', 'norse')],
      ladoga:[name('ladoga', 'slavic'), name('ladoga', 'norse')],
      kiev:[name('kiev', 'slavic'), name('kiev', 'norse'), name('kiev', 'greek')],
      smolensk:[name('smolensk', 'norse'), name('smolensk', 'greek')],
      cherson:[name('cherson', 'greek'), name('cherson', 'slavic')],
      steppe:[name('sarkel', 'turkic'), name('sarkel', 'slavic'), name('derbent', 'arabic'), name('derbent', 'persian'),
        name('samandar', 'arabic'), name('atil', 'arabic')],
      caucasus:[name('dvin', 'arabic'), name('tbilisi', 'arabic'), name('sukhumi', 'georgian'), name('sukhumi', 'greek'),
        name('kars', 'georgian'), name('van', 'greek')],
      none:[name('pskov', 'norse'), name('minsk', 'norse'), name('van', 'arabic'), name('magas', 'turkic')]
    };
  });
  expect(names).toEqual({
    novgorod:['Novgorod', 'Holmgard'],
    ladoga:['Ladoga', 'Aldeigjuborg'],
    kiev:['Kiev', 'Kaenugard', 'Kioava'],
    smolensk:['Smaleskja', 'Miliniska'],
    cherson:['Cherson', 'Korsun'],
    steppe:['Sarkel', 'Belaya Vezha', 'Bab al-Abwab', 'Darband', 'Samandar', 'Itil'],
    caucasus:['Dabil', 'Tiflis', 'Tskhumi', 'Sebastopolis', 'Karsi', 'Eua'],
    none:[null, null, null, null]
  });
});

test('names age into the later name in the same language', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES, skipped:SKIPPED });
  const aged = await page.evaluate(function () {
    function at(county, entry, year) {
      const found = FB.placeNames.aged(county, entry, year);
      return found ? found.name : null;
    }
    return [
      at('minsk', 'slavic_menesk', 1241), at('minsk', 'slavic_menesk', 1500), at('minsk', 'slavic_menesk', 1501),
      at('tmutarakan', 'greek_hermonassa', 476), at('tmutarakan', 'greek_hermonassa', 650),
      at('tmutarakan', 'greek_hermonassa', 800),
      at('ani', 'armenian_shirak', 960), at('ani', 'armenian_shirak', 961),
      at('tbilisi', 'georgian_mtskheta', 522), at('tbilisi', 'georgian_mtskheta', 568)
    ];
  });
  expect(aged).toEqual(['Menesk', 'Menesk', 'Minsk', 'Hermonassa', 'Hermonassa', 'Tamatarcha', 'Shirak', 'Ani',
    'Mtskheta', 'Tbilisi']);
});

test('a county opens with the name of its main culture and the settlement name its entry gives', async function ({ page }, info) {
  await openGame(page, info);
  await loadRegion(page, { file:FILE, counties:COUNTIES, skipped:SKIPPED });
  const opened = await page.evaluate(function () {
    const rows = [
      ['novgorod', 'slavic', 800], ['novgorod', 'norse', 900], ['novgorod', 'finnic', 634], ['novgorod', 'rus', 1241],
      ['minsk', 'slavic', 800], ['minsk', 'rus', 1096],
      ['tmutarakan', 'greek', 476], ['tmutarakan', 'greek', 800], ['tmutarakan', 'khazar', 800],
      ['tmutarakan', 'rus', 1096],
      ['derbent', 'persian', 568], ['derbent', 'arabic', 800], ['derbent', 'khazar', 711],
      ['etelkoz', 'magyar', 867], ['etelkoz', 'magyar', 1241],
      ['tbilisi', 'georgian', 476], ['tbilisi', 'georgian', 568], ['tbilisi', 'arabic', 900],
      ['ani', 'armenian', 568], ['ani', 'armenian', 1066],
      ['cherson', 'greek', 476], ['cherson', 'rus', 1096],
      ['magas', 'turkic', 800], ['upper_kama', 'finnic', 634]
    ];
    return rows.map(function (row) {
      const at = FB.placeNames.starting(row[0], row[1], row[2]);
      return at && [at.name, at.head];
    });
  });
  expect(opened).toEqual([
    ['Novgorod', 'Novgorod'], ['Holmgard', 'Holmgard'], null, ['Novgorod', 'Novgorod'],
    ['Menesk', 'Menesk'], ['Menesk', 'Menesk'],
    ['Hermonassa', 'Hermonassa'], ['Tamatarcha', 'Tamatarcha'], ['Tamantarkhan', 'Tamantarkhan'],
    ['Tmutarakan', 'Tmutarakan'],
    ['Darband', 'Darband'], ['Bab al-Abwab', 'Bab al-Abwab'], null,
    null, ['Etelköz', null],
    ['Mtskheta', 'Mtskheta'], ['Tbilisi', 'Tbilisi'], ['Tiflis', 'Tiflis'],
    ['Shirak', 'Ani'], ['Ani', 'Ani'],
    ['Cherson', 'Cherson'], ['Korsun', 'Korsun'],
    null, null
  ]);
});
