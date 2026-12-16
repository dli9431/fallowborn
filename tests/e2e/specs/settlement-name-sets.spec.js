'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/world.js',
  'data/cultures.js',
  'data/bookmark_manifest.js',
  'data/bookmark_476_wider_identities.js',
  'data/bookmark_1066_inhabited.js'
]);

/* Generated settlement names come from FBDATA.settlementNames. A settled
   culture with no set of its own or an ancestor's silently takes the shared
   default, which once gave late antique Italy English village names. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

test('every culture settled in a bundled date has a usable settlement name set',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const sets = FBDATA.settlementNames, uncovered = {}, small = [];
      let checked = 0;
      Object.keys(FBDATA.bookmarks).forEach(function (id) {
        FB.bookmarkRevisions(id).forEach(function (bookmark) {
          bookmark.provinces.forEach(function (province) {
            if (province.wasteland || !province.culture) return;
            checked++;
            const covered = [province.culture].concat(FB.cultureLineage(province.culture))
              .some(function (culture) { return !!sets[culture]; });
            if (!covered) uncovered[id + ':' + province.culture] = 1;
          });
        });
      });
      Object.keys(sets).forEach(function (id) {
        const names = {};
        sets[id].pre.forEach(function (pre) {
          sets[id].suf.forEach(function (suf) { names[pre + suf] = 1; });
        });
        /* Eight slots per county must find eight different names. */
        if (Object.keys(names).length < 16) small.push(id);
      });
      return { checked:checked, uncovered:Object.keys(uncovered).sort(), small:small };
    });
    expect(result.checked).toBeGreaterThan(0);
    expect(result.uncovered).toEqual([]);
    expect(result.small).toEqual([]);
  });

test('generated names in the 476 Roman counties are Latin and distinct within a county',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        FB.activateBookmark('476', null, function (error) {
          if (error) { reject(error); return; }
          const endings = {
            roman:/(anum|ana|anis|anae)$/,
            gallo_roman:/(acum|omagus|oialum|odurum|obriga|oritum|odunum)$/,
            hispano_roman:/(ana|obriga|anum|anis|anae)$/
          };
          const seen = { roman:0, gallo_roman:0, hispano_roman:0 }, foreign = [], repeated = [];
          FB.world.provs.forEach(function (province) {
            const ending = endings[province.culture];
            if (province.wasteland || !ending) return;
            const names = {};
            FB.world.sitesByProv[province.id].list.forEach(function (site) {
              if (names[site.name]) repeated.push(province.id + ':' + site.name);
              names[site.name] = 1;
              if (site.site.indexOf('generated__') !== 0) return;
              seen[province.culture]++;
              if (!ending.test(site.name)) foreign.push(province.id + ':' + site.name);
            });
          });
          resolve({ seen:seen, foreign:foreign, repeated:repeated });
        });
      });
    });
    expect(result.seen.roman).toBeGreaterThan(0);
    expect(result.seen.gallo_roman).toBeGreaterThan(0);
    expect(result.seen.hispano_roman).toBeGreaterThan(0);
    expect(result.foreign).toEqual([]);
    expect(result.repeated).toEqual([]);
  });
