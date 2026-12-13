'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/counties.js', 'data/items_high_medieval.js', 'data/markets.js',
  'data/technology.js', 'data/events_artifacts.js', 'data/bookmarks.js',
  'data/bookmark_manifest.js', 'data/bookmark_1204.js', 'data/bookmark_1241.js',
  'data/bookmark_1241_scaffold_a.js', 'data/bookmark_1241_scaffold_b.js',
  'data/bookmark_1241_scaffold_c.js', 'data/bookmark_1241_scaffold_d.js',
  'data/travel.js', 'js/items.js', 'js/travel.js', 'js/portrait.js'
]);

const { test, expect } = require('../support/fixture');
// Also loads the figure files the worn pictures need.
const { openGame } = require('../support/figure-files');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The shop goods of this period whose only limits are dates and places. The
   crossbow also needs a technology and the legend is never sold, so both are
   checked apart. */
const GOODS = [
  'armorial_surcoat', 'blacas_ewer', 'bronze_aquamanile', 'compass_needle', 'great_helm',
  'inlaid_pen_box', 'jazari_devices', 'limoges_casket', 'mongol_deel', 'mongol_lamellar',
  'mongol_paiza', 'paris_picture_bible', 'rus_kolt', 'sack_reliquary', 'steatite_icon',
  'szczerbiec'
];
const TREASURES = [
  'blacas_ewer', 'jazari_devices', 'mongol_paiza', 'paris_picture_bible', 'sack_reliquary',
  'szczerbiec'
];

/* What a city in each household's land sells of these goods on the opening day.
   Everything not listed for a county is refused there. Paris is western,
   Constantinople Latin, Nicaea Byzantine, Damascus and Fustat Ayyubid, Kiev and
   Novgorod Rus, and Volodymyr and Sarkel are where the Mongols stand. */
const HOUSEHOLDS = {
  '1204':{
    paris:['armorial_surcoat', 'compass_needle', 'great_helm'],
    limoges:['armorial_surcoat', 'compass_needle', 'great_helm', 'limoges_casket'],
    venezia:['armorial_surcoat', 'compass_needle', 'great_helm', 'sack_reliquary'],
    constantinople:['sack_reliquary', 'steatite_icon'],
    nicaea:['steatite_icon'],
    damascus:['inlaid_pen_box'],
    fustat:['inlaid_pen_box'],
    mosul:['inlaid_pen_box'],
    kiev:['rus_kolt'],
    novgorod:['rus_kolt'],
    volodymyr:['rus_kolt'],
    sarkel:[],
    krakow:[]
  },
  '1241':{
    paris:['armorial_surcoat', 'compass_needle', 'great_helm'],
    limoges:['armorial_surcoat', 'compass_needle', 'great_helm', 'limoges_casket'],
    venezia:['armorial_surcoat', 'compass_needle', 'great_helm', 'sack_reliquary'],
    constantinople:['sack_reliquary', 'steatite_icon'],
    nicaea:['steatite_icon'],
    damascus:['compass_needle', 'inlaid_pen_box'],
    fustat:['compass_needle', 'inlaid_pen_box'],
    mosul:['blacas_ewer', 'compass_needle', 'inlaid_pen_box', 'jazari_devices'],
    kiev:['mongol_deel', 'mongol_lamellar', 'mongol_paiza', 'rus_kolt'],
    novgorod:['rus_kolt'],
    volodymyr:['mongol_deel', 'mongol_lamellar', 'mongol_paiza', 'rus_kolt'],
    sarkel:['mongol_deel', 'mongol_lamellar', 'mongol_paiza'],
    krakow:['szczerbiec']
  }
};

/* [item, county, year, sold]: both edges of every date window and a place that
   never has the item. */
const CASES = [
  ['great_helm', 'paris', 1199, false], ['great_helm', 'paris', 1200, true],
  ['great_helm', 'paris', 1350, true], ['great_helm', 'paris', 1351, false],
  ['great_helm', 'constantinople', 1241, false],
  ['armorial_surcoat', 'paris', 1199, false], ['armorial_surcoat', 'paris', 1200, true],
  ['armorial_surcoat', 'paris', 1400, true], ['armorial_surcoat', 'paris', 1401, false],
  ['armorial_surcoat', 'kiev', 1241, false],
  ['mongol_lamellar', 'kiev', 1236, false], ['mongol_lamellar', 'kiev', 1237, true],
  ['mongol_lamellar', 'novgorod', 1241, false],
  ['mongol_deel', 'volodymyr', 1236, false], ['mongol_deel', 'volodymyr', 1237, true],
  ['mongol_deel', 'paris', 1241, false],
  ['limoges_casket', 'limoges', 1179, false], ['limoges_casket', 'limoges', 1180, true],
  ['limoges_casket', 'limoges', 1350, true], ['limoges_casket', 'limoges', 1351, false],
  ['limoges_casket', 'paris', 1241, false],
  ['bronze_aquamanile', 'braunschweig', 1149, false], ['bronze_aquamanile', 'braunschweig', 1150, true],
  ['bronze_aquamanile', 'braunschweig', 1400, true], ['bronze_aquamanile', 'braunschweig', 1401, false],
  ['bronze_aquamanile', 'paris', 1241, false],
  ['compass_needle', 'venezia', 1189, false], ['compass_needle', 'venezia', 1190, true],
  ['compass_needle', 'damascus', 1231, false], ['compass_needle', 'damascus', 1232, true],
  ['compass_needle', 'kiev', 1241, false],
  ['steatite_icon', 'nicaea', 1099, false], ['steatite_icon', 'nicaea', 1100, true],
  ['steatite_icon', 'nicaea', 1350, true], ['steatite_icon', 'nicaea', 1351, false],
  ['steatite_icon', 'paris', 1241, false],
  ['inlaid_pen_box', 'fustat', 1199, false], ['inlaid_pen_box', 'fustat', 1200, true],
  ['inlaid_pen_box', 'fustat', 1350, true], ['inlaid_pen_box', 'fustat', 1351, false],
  ['inlaid_pen_box', 'constantinople', 1241, false],
  ['rus_kolt', 'kiev', 1099, false], ['rus_kolt', 'kiev', 1100, true],
  ['rus_kolt', 'kiev', 1250, true], ['rus_kolt', 'kiev', 1251, false],
  ['rus_kolt', 'krakow', 1241, false],
  ['mongol_paiza', 'kiev', 1236, false], ['mongol_paiza', 'kiev', 1237, true],
  ['mongol_paiza', 'paris', 1241, false],
  ['blacas_ewer', 'mosul', 1231, false], ['blacas_ewer', 'mosul', 1232, true],
  ['blacas_ewer', 'damascus', 1241, false],
  ['jazari_devices', 'mosul', 1205, false], ['jazari_devices', 'mosul', 1206, true],
  ['jazari_devices', 'fustat', 1241, false],
  ['paris_picture_bible', 'paris', 1243, false], ['paris_picture_bible', 'paris', 1244, true],
  ['paris_picture_bible', 'london', 1244, false],
  ['sack_reliquary', 'constantinople', 1203, false], ['sack_reliquary', 'constantinople', 1204, true],
  ['sack_reliquary', 'nicaea', 1241, false],
  ['szczerbiec', 'krakow', 1225, false], ['szczerbiec', 'krakow', 1226, true],
  ['szczerbiec', 'kiev', 1241, false]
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
            out[kind][pid] = input.goods.filter(function (id) {
              return FB.itemSoldAt(s, id, pid, kind);
            });
          });
        });
        return out;
      }, { counties:Object.keys(HOUSEHOLDS[start]), goods:GOODS });

      const towns = {};
      Object.keys(HOUSEHOLDS[start]).forEach(function (pid) {
        towns[pid] = HOUSEHOLDS[start][pid].filter(function (id) { return TREASURES.indexOf(id) < 0; });
      });
      expect(result.year).toBe(Number(start));
      expect(result.city).toEqual(HOUSEHOLDS[start]);
      expect(result.town).toEqual(towns);
    });
});

test('each new item keeps to its dates, homeland, faith and technology',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await observe(page, '1241');
    const result = await page.evaluate(function (cases) {
      const s = FB.state;
      const rows = cases.map(function (row) {
        s.date.year = row[2];
        return [row[0], row[1], row[2], FB.itemSoldAt(s, row[0], row[1], 'city')];
      });
      s.date.year = 1241;
      // A faith limit follows the county's people, not its name.
      function underFaith(id, pid, faith) {
        const identity = s.population.counties[pid].identity, kept = identity.religion;
        const before = FB.itemSoldAt(s, id, pid, 'city');
        identity.religion = faith;
        const after = FB.itemSoldAt(s, id, pid, 'city');
        identity.religion = kept;
        return [before, after];
      }
      const faith = [
        underFaith('steatite_icon', 'nicaea', 'sunni'),
        underFaith('inlaid_pen_box', 'damascus', 'orthodox'),
        underFaith('rus_kolt', 'kiev', 'sunni')
      ];
      // The crossbow is made wherever the realm has learned it.
      const natural = FB.itemSoldAt(s, 'war_crossbow', 'paris', 'city');
      function crossbows(known, year) {
        s.date.year = year;
        Object.keys(s.realmTech).forEach(function (rid) {
          const record = s.realmTech[rid];
          record.completed = record.completed.filter(function (id) { return id !== 'crossbows'; });
          if (known) record.completed.push('crossbows');
        });
        return FB.itemAvailability(s, 'war_crossbow', 'paris').code || 'sold';
      }
      const crossbow = [crossbows(true, 1099), crossbows(true, 1100), crossbows(false, 1241)];
      s.date.year = 1241;
      // The casket is made at Limoges and carried to other markets.
      const carried = FB.itemMarket(s, 'paris', 'town', ['limoges_casket']).limoges_casket;
      return {
        rows:rows, faith:faith, natural:natural, crossbow:crossbow,
        carriedFrom:carried && carried.from,
        faults:FB.validateItemPresentation()
      };
    }, CASES);

    expect(result.rows).toEqual(CASES);
    expect(result.faith).toEqual([[true, false], [true, false], [true, false]]);
    expect(result.natural).toBe(true);
    expect(result.crossbow).toEqual(['yearMin', 'sold', 'tech']);
    expect(result.carriedFrom).toBe('limoges');
    expect(result.faults).toEqual([]);
    // Every dated good has both an accepted and a refused case above.
    [true, false].forEach(function (sold) {
      expect(Array.from(new Set(CASES.filter(function (row) { return row[3] === sold; })
        .map(function (row) { return row[0]; }))).sort()).toEqual(GOODS);
    });
  });

test('the Crown of Thorns is heard of only while Constantinople holds it',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      function eligible(pid, faith, year) {
        s.player.provinceId = pid;
        me.religion = faith;
        s.date.year = year;
        return FB.artifactEligible(s, 'crown_of_thorns');
      }
      const out = {
        years:[1203, 1204, 1238, 1239].map(function (year) {
          return eligible('constantinople', 'catholic', year);
        }),
        orthodox:eligible('constantinople', 'orthodox', 1220),
        muslim:eligible('constantinople', 'sunni', 1220),
        paris:eligible('paris', 'catholic', 1241),
        rumored:false
      };
      // Far from home the rumor names the city, and only while the crown is there.
      out.afar = [1220, 1239].map(function (year) {
        eligible('paris', 'catholic', year);
        return FB.artifactDistantContexts(s).filter(function (context) {
          return context.artifact === 'crown_of_thorns';
        }).map(function (context) { return context.destinationId; });
      });
      eligible('constantinople', 'catholic', 1220);
      out.rumored = FB.artifactRumorContexts(s).some(function (context) {
        return context.artifact === 'crown_of_thorns';
      });
      out.claimed = FB.fns.artifact_grant(s, { artifact:'crown_of_thorns' });
      s.date.year = 1241;
      out.kept = FB.artifactStatus(s, 'crown_of_thorns');
      out.again = FB.artifactEligible(s, 'crown_of_thorns');
      return out;
    });
    expect(result).toEqual({
      years:[false, true, true, false], orthodox:true, muslim:false, paris:false,
      afar:[['constantinople'], []], rumored:true, claimed:true, kept:'held', again:false
    });
  });

test('a Rus city can sell the paiza, which stays owned far from home',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      s.date.year = 1241;
      s.player.provinceId = 'kiev';
      s.player.gold = 100000;
      FBDATA.balance.itemTreasureChance = 1;
      const offers = FB.shopStock(s, 'kiev', 'city').offers.filter(function (offer) {
        return offer.ref === 'mongol_paiza';
      });
      const bought = !!FB.buyShopItem(s, 'kiev', 'city', 'mongol_paiza');
      s.player.provinceId = 'london';
      s.date.year = 867;
      const owner = FB.itemOwner(s, 'mongol_paiza');
      return {
        offered:offers.length,
        bought:bought,
        owner:owner && owner.kind,
        madeThere:FB.itemAvailability(s, 'mongol_paiza', 'london').ready,
        name:FB.resolveItem(s, 'mongol_paiza').def.name
      };
    });
    expect(result).toEqual({ offered:1, bought:true, owner:'armory', madeThere:false, name:'Paiza' });
  });

test('the new helm, crossbow, vessel and pendants have their own pictures',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      function picture(id) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        FB.paintItem(canvas, s, { defId:id, quality:'plain', visualSeed:7 });
        return canvas.toDataURL();
      }
      function wornIn(slot) {
        return function (id) {
          const canvas = document.createElement('canvas');
          canvas.width = 192;
          canvas.height = 360;
          const loadout = {};
          loadout[slot] = { ref:'figure-' + id, defId:id, visualSeed:7, quality:'plain', motif:'fixture' };
          FB.clearPortraitCache();
          FB.paintPaperDoll(canvas, me, s, { loadout:loadout });
          return canvas.toDataURL();
        };
      }
      // Painting with the new part removed must give a different picture.
      function differs(id, change, paint) {
        const def = FBDATA.items[id], art = def.art;
        const drawn = paint(id);
        def.art = Object.assign({}, art, change);
        const plain = paint(id);
        def.art = art;
        return drawn !== plain;
      }
      return {
        helm:differs('great_helm', { great:false }, picture),
        crossbow:differs('war_crossbow', { kind:'generic' }, picture),
        aquamanile:differs('bronze_aquamanile', { beast:false }, picture),
        kolts:differs('rus_kolt', { temples:false }, picture),
        paiza:differs('mongol_paiza', { tablet:false }, picture),
        wreath:differs('crown_of_thorns', { wreath:false }, picture),
        // The worn figure keeps the same parts and colours.
        wornHelm:differs('great_helm', { great:false }, wornIn('head')),
        wornKolts:differs('rus_kolt', { temples:false }, wornIn('head')),
        wornPaiza:differs('mongol_paiza', { tablet:false }, wornIn('neck')),
        wornWreath:differs('crown_of_thorns', { wreath:false }, wornIn('neck')),
        wornAquamanile:differs('bronze_aquamanile', { beast:false }, wornIn('rightHand')),
        wornEwerColour:differs('blacas_ewer', { stones:['#285e83'] }, wornIn('rightHand')),
        wornMace:differs('turkish_mace', { mace:false }, wornIn('rightHand'))
      };
    });
    expect(result).toEqual({
      helm:true, crossbow:true, aquamanile:true, kolts:true, paiza:true, wreath:true,
      wornHelm:true, wornKolts:true, wornPaiza:true, wornWreath:true, wornAquamanile:true,
      wornEwerColour:true, wornMace:true
    });
  });
