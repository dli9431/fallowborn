'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/cultures.js', 'data/eras.js',
  'js/items.js', 'js/population.js', 'js/model.js', 'js/fortifications.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Dated pieces of the older catalogue are made only in their own years and
   homelands: [item, county culture, year, made, county faith]. */
const ROWS = [
  ['falchion', 'frankish', 1199, false], ['falchion', 'frankish', 1200, true],
  ['falchion', 'greek', 1200, false],
  ['war_hammer', 'english', 1349, false], ['war_hammer', 'english', 1350, true],
  ['war_hammer', 'persian', 1350, false],
  ['kite_shield', 'norman', 974, false], ['kite_shield', 'norman', 975, true],
  ['kite_shield', 'greek', 1250, true], ['kite_shield', 'norman', 1251, false],
  ['kite_shield', 'persian', 1066, false],
  ['kettle_helm', 'german', 1174, false], ['kettle_helm', 'german', 1175, true],
  ['kettle_helm', 'greek', 1175, true], ['kettle_helm', 'arabic', 1204, false],
  ['dane_axe', 'norse', 974, false], ['dane_axe', 'norse', 975, true],
  ['dane_axe', 'english', 1300, true], ['dane_axe', 'english', 1301, false],
  ['dane_axe', 'frankish', 1066, false],
  ['book_of_hours', 'frankish', 1239, false], ['book_of_hours', 'frankish', 1240, true],
  ['book_of_hours', 'greek', 1240, false], ['book_of_hours', 'iberian', 1240, false, 'sunni'],
  ['astrolabe', 'greek', 476, true],
  ['astrolabe', 'arabic', 799, false], ['astrolabe', 'arabic', 800, true],
  ['astrolabe', 'frankish', 999, false], ['astrolabe', 'frankish', 1000, true],
  ['astrolabe', 'finnic', 1241, false],
  ['silk_sash', 'persian', 451, true],
  ['silk_sash', 'arabic', 699, false], ['silk_sash', 'arabic', 700, true],
  ['silk_sash', 'english', 867, false],
  ['spangenhelm', 'frankish', 700, true], ['spangenhelm', 'frankish', 701, false],
  ['torc', 'norse', 1100, true], ['torc', 'norse', 1101, false],
  ['cipher_disk', 'italian', 1466, false], ['cipher_disk', 'italian', 1467, true]
];

test('dated pieces follow the year and homeland in a campaign of any era',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (rows) {
      const s = FB.state, pid = s.player.provinceId;
      const identity = s.population.counties[pid].identity;
      const unstaged = [];
      function made(row) {
        identity.culture = row[1];
        identity.religion = row[4] || 'catholic';
        s.date.year = row[2];
        if (FB.countyCulture(s, pid) !== row[1] ||
            row[4] && FB.countyReligion(s, pid) !== row[4]) unstaged.push(row.join(' '));
        return FB.itemAvailability(s, row[0], pid).ready;
      }
      const wrong = {};
      /* The stamped era never changes, so it must not stand in for a date. */
      ['early_medieval', 'late_antique', 'high_medieval'].forEach(function (era) {
        s.start.era = era;
        wrong[era] = rows.filter(function (row) { return made(row) !== row[3]; })
          .map(function (row) { return row.join(' '); });
      });
      identity.culture = 'english';
      s.date.year = 867;
      return {
        wrong:wrong,
        unstaged:unstaged,
        disk:FB.itemAvailability(s, 'cipher_disk', pid).reason,
        silk:FB.itemAvailability(s, 'silk_sash', pid).reason,
        catalogue:FB.validateItemPresentation()
      };
    }, ROWS);

    expect(result.unstaged).toEqual([]);
    expect(result.wrong).toEqual({ early_medieval:[], late_antique:[], high_medieval:[] });
    expect(result.disk).toBe('Available from 1467.');
    expect(result.silk).toBe('Not made in this region.');
    expect(result.catalogue).toEqual([]);
  });

test('owned copies stay wearable and sellable outside their making dates',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.player.charId;
      const ids = ['cipher_disk', 'falchion', 'spangenhelm'];
      const refs = ids.map(function (id) { return FB.grantItem(s, id, { quality:'plain' }); });
      const made = ids.map(function (id) { return FB.itemAvailability(s, id).ready; });
      const equipped = [FB.equipItem(s, me, 'rightHand', refs[1]).ok,
        FB.equipItem(s, me, 'head', refs[2]).ok,
        FB.equipItem(s, me, 'leftHand', refs[0]).ok];
      const owned = refs.map(function (ref) { return FB.itemOwner(s, ref).kind; });
      FB.unequipItem(s, me, 'leftHand');
      const gold = s.player.gold;
      FB.sellItem(s, refs[0]);
      return { disk:refs[0], made:made, equipped:equipped, owned:owned,
        paid:s.player.gold > gold, sold:!FB.itemOwner(s, refs[0]) };
    });

    expect(result.disk).toBe('cipher_disk');
    expect(result.made).toEqual([false, false, false]);
    expect(result.equipped).toEqual([true, true, true]);
    expect(result.owned).toEqual(['armory', 'armory', 'armory']);
    expect(result.paid).toBe(true);
    expect(result.sold).toBe(true);
  });
