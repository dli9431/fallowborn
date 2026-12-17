'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_persia.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { loadRegion } = require('../support/game/place-names');
const { loadedAtStartup } = require('../support/game/place-names');

/* The counties this region names, and those it leaves out because no group
   that ruled them has a recorded name (docs/research/place-names-persia.md). */
const NAMED = ['rayy', 'qazvin', 'hamadan', 'isfahan', 'qom', 'tabriz', 'ardabil', 'shiraz', 'istakhr', 'kerman',
  'bam', 'hormuz', 'merv', 'nishapur', 'herat', 'ghor', 'balkh', 'termez', 'zaranj', 'bust', 'kandahar', 'ghazni',
  'kabul', 'bamiyan', 'bukhara', 'samarkand', 'usrushana', 'chach', 'amol', 'gorgan', 'tiz', 'panjgur', 'qusdar',
  'mansura', 'debal', 'central_iran_oases', 'eastern_iran_oases', 'sarakhs_oasis', 'kath_district',
  'gurganj_district'];
const SKIPPED = ['rasht', 'shebar_valley', 'gomal_valley', 'thar_margin', 'nurata_foothills', 'lower_syr_darya',
  'sarysu_corridor'];

/* Worlds whose rows declare the counties that only they list. */
const DATES = ['451', '568', '800', '1096', '1241'];

/* [county, culture, year, county name, main settlement name] */
const LANDMARKS = [
  ['hamadan', 'persian', 476, 'Hamadan', 'Hamadan'],
  ['hamadan', 'arabic', 867, 'Hamadhan', 'Hamadhan'],
  ['hamadan', 'greek', 476, 'Ecbatana', 'Ecbatana'],
  ['isfahan', 'persian', 476, 'Spahan', 'Spahan'],
  ['isfahan', 'persian', 649, 'Spahan', 'Spahan'],
  ['isfahan', 'persian', 711, 'Isfahan', 'Isfahan'],
  ['isfahan', 'arabic', 1096, 'Isbahan', 'Isbahan'],
  ['nishapur', 'persian', 568, 'Abarshahr', 'Nev-Shapur'],
  ['nishapur', 'persian', 800, 'Abarshahr', 'Nev-Shapur'],
  ['nishapur', 'persian', 867, 'Nishapur', 'Nishapur'],
  ['nishapur', 'arabic', 867, 'Naysabur', 'Naysabur'],
  ['merv', 'persian', 1096, 'Merv', 'Merv'],
  ['merv', 'arabic', 1096, 'Marw al-Shahijan', 'Marw al-Shahijan'],
  ['chach', 'persian', 711, 'Chach', 'Chach'],
  ['chach', 'arabic', 867, 'Shash', 'Shash'],
  ['chach', 'turkic', 568, 'Chach', 'Chach'],
  ['chach', 'turkic', 1000, 'Chach', 'Chach'],
  ['chach', 'turkic', 1066, 'Tashkent', 'Tashkent'],
  ['qazvin', 'persian', 476, 'Shad Shapur', 'Shad Shapur'],
  ['qazvin', 'persian', 711, 'Qazvin', 'Qazvin'],
  ['shiraz', 'persian', 476, 'Pars', 'Seraz'],
  ['shiraz', 'persian', 867, 'Shiraz', 'Shiraz'],
  ['kerman', 'persian', 476, 'Kirman', 'Veh Ardashir'],
  ['kerman', 'persian', 1096, 'Kerman', 'Kerman'],
  ['kerman', 'arabic', 800, 'Kirman', 'Bardasir'],
  ['rayy', 'persian', 800, 'Ray', 'Ray'],
  ['rayy', 'arabic', 800, 'Rayy', 'Rayy'],
  ['rayy', 'greek', 476, 'Rhagai', 'Rhagai'],
  ['debal', 'arabic', 800, 'Daybul', 'Daybul'],
  ['debal', 'greek', 476, 'Patalene', 'Barbarikon'],
  ['panjgur', 'arabic', 1096, 'Fannazbur', 'Fannazbur'],
  ['kandahar', 'greek', 476, 'Arachosia', 'Alexandria in Arachosia'],
  ['usrushana', 'persian', 800, 'Usrushana', 'Bunjikat'],
  ['gurganj_district', 'chorasmian', 1204, 'Gurganj', 'Gurganj'],
  ['gurganj_district', 'arabic', 1204, 'Jurjaniyah', 'Jurjaniyah']
];

test('the Persia, Central Asia and Sindh names are valid, complete and right for landmark places', async function ({ page }, info) {
  await openTitle(page, info);
  await page.evaluate(function (dates) {
    /* Each world declares the counties only it lists, so load them in turn. */
    return dates.reduce(function (chain, id) {
      return chain.then(function () {
        return new Promise(function (resolve, reject) {
          FB.bookmarkSources.loadDates([id], function (error) {
            if (error) { reject(error); return; }
            FB.bookmarkSources.prepareSetup(id);
            FB.configureReligions();
            FB.configureCultures();
            resolve();
          });
        });
      });
    }, Promise.resolve());
  }, DATES);

  /* index.html loads the file, so its counties are named from the start. */
  expect(await loadedAtStartup(page, 'data/place_names_persia.js')).toBe(true);
  const region = await loadRegion(page, { file:'data/place_names_persia.js', counties:NAMED.concat(SKIPPED), skipped:SKIPPED });
  expect(region.error).toBeNull();
  expect(region.added).toEqual(NAMED.slice().sort());
  expect(region.faults).toEqual([]);
  expect(region.missing).toEqual([]);
  expect(region.repeated).toEqual([]);

  const result = await page.evaluate(function (input) {
    const table = FBDATA.placeNames, names = FB.placeNames;
    const shown = input.landmarks.map(function (row) {
      const at = names.starting(row[0], row[1], row[2]);
      return at && [at.name, at.head];
    });
    const longest = Object.keys(table).reduce(function (max, id) {
      return table[id].names.reduce(function (inner, entry) {
        return Math.max(inner, entry.name.length, (entry.head || '').length);
      }, max);
    }, 0);
    return {
      shown:shown,
      skippedNamed:input.skipped.filter(function (id) { return Object.prototype.hasOwnProperty.call(table, id); }),
      everyCountyHasAName:input.named.every(function (id) { return table[id] && table[id].names.length > 0; }),
      longest:longest
    };
  }, { landmarks:LANDMARKS, skipped:SKIPPED, named:NAMED });

  expect(result.skippedNamed).toEqual([]);
  expect(result.everyCountyHasAName).toBe(true);
  expect(result.longest).toBeLessThanOrEqual(40);
  LANDMARKS.forEach(function (row, index) {
    expect(result.shown[index], row.slice(0, 3).join(' ')).toEqual([row[3], row[4]]);
  });
});
