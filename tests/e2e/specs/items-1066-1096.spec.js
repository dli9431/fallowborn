'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/counties.js', 'data/items_high_medieval.js', 'data/markets.js',
  'data/bookmarks.js', 'data/bookmark_manifest.js', 'data/bookmark_1096.js',
  'data/bookmark_1096_scaffold_a.js', 'data/bookmark_1096_scaffold_b.js',
  'data/bookmark_1096_scaffold_c.js', 'data/bookmark_1096_scaffold_d.js',
  'js/items.js', 'js/portrait.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The items of these two starts. The period file also holds later items. */
const ITEMS = [
  'canon_of_medicine', 'fatimid_ewer', 'ivory_hunting_horn', 'lewis_chessmen',
  'monomachos_crown', 'prick_spurs', 'quilted_gambeson', 'reliquary_cross', 'scallop_badge',
  'seljuk_belt', 'tizona', 'toledo_astrolabe', 'turkish_mace', 'walrus_game_pieces'
];
const TREASURES = [
  'fatimid_ewer', 'lewis_chessmen', 'monomachos_crown', 'tizona', 'toledo_astrolabe'
];

/* What a city of each household sells of the new items on the opening day.
   Everything not listed for a county is refused there. */
const HOUSEHOLDS = {
  '1066':{
    rouen:['prick_spurs', 'walrus_game_pieces'],
    london:['prick_spurs', 'walrus_game_pieces'],
    constantinople:['monomachos_crown', 'reliquary_cross'],
    isfahan:['canon_of_medicine', 'seljuk_belt', 'turkish_mace'],
    fustat:['canon_of_medicine', 'fatimid_ewer'],
    burgos:['prick_spurs', 'scallop_badge'],
    toledo:[],
    salerno:['ivory_hunting_horn', 'prick_spurs']
  },
  '1096':{
    rouen:['prick_spurs', 'walrus_game_pieces'],
    london:['prick_spurs', 'walrus_game_pieces'],
    constantinople:['monomachos_crown', 'reliquary_cross'],
    isfahan:['canon_of_medicine', 'seljuk_belt', 'turkish_mace'],
    fustat:['canon_of_medicine', 'fatimid_ewer'],
    burgos:['prick_spurs', 'scallop_badge', 'toledo_astrolabe'],
    toledo:['toledo_astrolabe'],
    salerno:['ivory_hunting_horn', 'prick_spurs']
  }
};

/* [item, county, year, sold]: both edges of every date window and a place that
   never has the item. */
const CASES = [
  ['prick_spurs', 'rouen', 999, false], ['prick_spurs', 'rouen', 1000, true],
  ['prick_spurs', 'rouen', 1350, true], ['prick_spurs', 'rouen', 1351, false],
  ['prick_spurs', 'fustat', 1066, false],
  ['ivory_hunting_horn', 'salerno', 999, false], ['ivory_hunting_horn', 'salerno', 1000, true],
  ['ivory_hunting_horn', 'salerno', 1200, true], ['ivory_hunting_horn', 'salerno', 1201, false],
  ['ivory_hunting_horn', 'roma', 1066, false],
  ['scallop_badge', 'santiago', 999, false], ['scallop_badge', 'santiago', 1000, true],
  ['scallop_badge', 'toledo', 1066, false],
  ['quilted_gambeson', 'rouen', 1149, false], ['quilted_gambeson', 'rouen', 1150, true],
  ['quilted_gambeson', 'constantinople', 1150, false],
  ['turkish_mace', 'isfahan', 999, false], ['turkish_mace', 'isfahan', 1000, true],
  ['turkish_mace', 'london', 1066, false],
  ['seljuk_belt', 'isfahan', 1039, false], ['seljuk_belt', 'isfahan', 1040, true],
  ['seljuk_belt', 'isfahan', 1200, true], ['seljuk_belt', 'isfahan', 1201, false],
  ['seljuk_belt', 'fustat', 1066, false],
  ['walrus_game_pieces', 'london', 1049, false], ['walrus_game_pieces', 'london', 1050, true],
  ['walrus_game_pieces', 'london', 1300, true], ['walrus_game_pieces', 'london', 1301, false],
  ['walrus_game_pieces', 'burgos', 1066, false],
  ['reliquary_cross', 'constantinople', 949, false], ['reliquary_cross', 'constantinople', 950, true],
  ['reliquary_cross', 'constantinople', 1200, true], ['reliquary_cross', 'constantinople', 1201, false],
  ['reliquary_cross', 'roma', 1066, false],
  ['toledo_astrolabe', 'toledo', 1066, false], ['toledo_astrolabe', 'toledo', 1067, true],
  ['toledo_astrolabe', 'london', 1067, false],
  ['fatimid_ewer', 'fustat', 974, false], ['fatimid_ewer', 'fustat', 975, true],
  ['fatimid_ewer', 'constantinople', 1066, false],
  ['monomachos_crown', 'constantinople', 1041, false], ['monomachos_crown', 'constantinople', 1042, true],
  ['monomachos_crown', 'fustat', 1066, false],
  ['canon_of_medicine', 'isfahan', 1029, false], ['canon_of_medicine', 'isfahan', 1030, true],
  ['canon_of_medicine', 'toledo', 1099, false], ['canon_of_medicine', 'toledo', 1100, true],
  ['canon_of_medicine', 'rouen', 1199, false], ['canon_of_medicine', 'rouen', 1200, true],
  ['canon_of_medicine', 'constantinople', 1200, false],
  ['lewis_chessmen', 'trondheim', 1149, false], ['lewis_chessmen', 'trondheim', 1150, true],
  ['lewis_chessmen', 'london', 1150, false],
  ['tizona', 'burgos', 1099, false], ['tizona', 'burgos', 1100, true],
  ['tizona', 'rouen', 1100, false]
];

async function observe(page, start) {
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      // Hidden review dates are opened for this isolated page only.
      FBDATA.bookmarks[id].hidden = false;
      FB.activateBookmark(id, null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { bookmarkId:id, seed:'ITEMS-' + id };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  }, start);
}

Object.keys(HOUSEHOLDS).forEach(function (start) {
  test(start + ' households are offered their own new items and no others',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      await observe(page, start);
      const result = await page.evaluate(function (input) {
        const s = FB.state;
        const out = { year:s.date.year, city:{}, town:{} };
        input.counties.forEach(function (pid) {
          ['city', 'town'].forEach(function (kind) {
            out[kind][pid] = input.items.filter(function (id) {
              return FB.itemSoldAt(s, id, pid, kind);
            });
          });
        });
        return out;
      }, { counties:Object.keys(HOUSEHOLDS[start]), items:ITEMS });

      const towns = {};
      Object.keys(HOUSEHOLDS[start]).forEach(function (pid) {
        towns[pid] = HOUSEHOLDS[start][pid].filter(function (id) { return TREASURES.indexOf(id) < 0; });
      });
      expect(result.year).toBe(Number(start));
      expect(result.city).toEqual(HOUSEHOLDS[start]);
      expect(result.town).toEqual(towns);
    });
});

test('each new item keeps to its dates and homeland', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await observe(page, '1066');
  const result = await page.evaluate(function (input) {
    const s = FB.state;
    const rows = input.cases.map(function (row) {
      s.date.year = row[2];
      return [row[0], row[1], row[2], FB.itemSoldAt(s, row[0], row[1], 'city')];
    });
    // A faith limit follows the county's people, not its name.
    function underFaith(id, pid, faith) {
      const identity = s.population.counties[pid].identity, kept = identity.religion;
      s.date.year = 1066;
      const before = FB.itemSoldAt(s, id, pid, 'city');
      identity.religion = faith;
      const after = FB.itemSoldAt(s, id, pid, 'city');
      identity.religion = kept;
      return [before, after];
    }
    return {
      rows:rows,
      faith:[
        underFaith('scallop_badge', 'santiago', 'sunni'),
        underFaith('seljuk_belt', 'isfahan', 'zoroastrian'),
        underFaith('reliquary_cross', 'constantinople', 'sunni')
      ],
      ids:input.items.filter(function (id) { return !!FBDATA.items_high_medieval[id]; }),
      // The lance found at Antioch is the Holy Lance already in the catalogue.
      legends:input.items.filter(function (id) {
        const def = FBDATA.items[id];
        return !!def.artifact || def.rarity === 'legendary';
      }),
      faults:FB.validateItemPresentation()
    };
  }, { cases:CASES, items:ITEMS });

  expect(result.rows).toEqual(CASES);
  expect(result.faith).toEqual([[true, false], [true, false], [true, false]]);
  // Every new item has both an accepted and a refused case above.
  [true, false].forEach(function (sold) {
    expect(Array.from(new Set(CASES.filter(function (row) { return row[3] === sold; })
      .map(function (row) { return row[0]; }))).sort()).toEqual(result.ids);
  });
  expect(result.legends).toEqual([]);
  expect(result.faults).toEqual([]);
});

test('a Fatimid city can sell the ewer, which stays usable far from home',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      s.date.year = 1066;
      s.player.provinceId = 'fustat';
      s.player.gold = 100000;
      FBDATA.balance.itemTreasureChance = 1;
      const offers = FB.shopStock(s, 'fustat', 'city').offers.filter(function (offer) {
        return offer.ref === 'fatimid_ewer';
      });
      const bought = !!FB.buyShopItem(s, 'fustat', 'city', 'fatimid_ewer');
      s.player.provinceId = 'london';
      s.date.year = 867;
      const owner = FB.itemOwner(s, 'fatimid_ewer');
      return {
        offered:offers.length,
        bought:bought,
        owner:owner && owner.kind,
        madeThere:FB.itemAvailability(s, 'fatimid_ewer', 'london').ready,
        name:FB.resolveItem(s, 'fatimid_ewer').def.name
      };
    });
    expect(result).toEqual({
      offered:1, bought:true, owner:'armory', madeThere:false, name:'Rock Crystal Ewer'
    });
  });

test('the new horn, ewer, spurs and mace have their own pictures', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    function picture(id) {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 96;
      FB.paintItem(canvas, FB.state, { defId:id, quality:'plain', visualSeed:7 });
      return canvas.toDataURL();
    }
    // Painting with the new part removed must give a different picture.
    function differs(id, change) {
      const def = FBDATA.items[id], art = def.art;
      const drawn = picture(id);
      def.art = Object.assign({}, art, change);
      const plain = picture(id);
      def.art = art;
      return drawn !== plain;
    }
    return {
      horn:differs('ivory_hunting_horn', { kind:'generic' }),
      ewer:differs('fatimid_ewer', { kind:'generic' }),
      spurs:differs('prick_spurs', { spurs:false }),
      mace:differs('turkish_mace', { mace:false })
    };
  });
  expect(result).toEqual({ horn:true, ewer:true, spurs:true, mace:true });
});
