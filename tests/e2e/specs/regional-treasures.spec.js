'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/items.js',
  'js/economy.js',
  'js/market.js',
  'js/mods.js',
  'js/ui_modals.js',
  'data/map_data.js',
  'data/markets.js',
  'data/technology.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

/* Regional treasures: a unique item may carry a `treasure` applicability
   scope. Only a city inside it sells it (one slot of the seasonal stock, by
   balance.itemTreasureChance) or auctions it, and only finds inside it turn it
   up. Peddlers and trade never carry it. Otherwise it follows the ordinary
   unique item rules. */

function seal(name, scope) {
  return {
    name:name, icon:'💍', rarity:'fine', value:60, slot:'ring', fx:{ dip:1 },
    art:{ kind:'ring', metals:['#d1ad47'] }, desc:'A seal ring with a local device.',
    treasure:scope
  };
}

const SEALS = {
  name:'River seals',
  balance:{ itemTreasureChance:1 },
  items:{
    e2e_thames_seal:seal('Thames Seal', { countyIds:['london', 'paris'] }),
    e2e_tiber_seal:seal('Tiber Seal', { kingdoms:['italy'] })
  }
};

test('an imported treasure is sold once, only by a city inside its scope',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, SEALS);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const ids = ['e2e_thames_seal', 'e2e_tiber_seal', 'damascene_blade', 'cipher_disk'];
      const id = 'e2e_thames_seal';
      function stock(pid, kind) { return FB.shopStock(FB.state, pid, kind || 'city'); }
      function listed(pid, kind) {
        return stock(pid, kind).offers.map(function (offer) { return offer.ref; })
          .filter(function (ref) { return ids.indexOf(ref) >= 0; });
      }
      /* a later date is a new season for every stall */
      function nextSeason() { FB.state.date.year++; }
      const out = { home:FB.state.player.provinceId };
      out.town = listed('london', 'town');
      out.london = listed('london');
      const sizes = FBDATA.balance.shopStockSize.city;
      const count = stock('london').offers.length;
      out.oneOfTheSlots = count >= sizes[0] &&
        count <= sizes[1] + FBDATA.balance.shopStockTechBonus;
      out.sameSeasonElsewhere = listed('paris');
      out.otherRegion = listed('roma');
      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.restored = listed('london');
      const offer = stock('london').offers.filter(function (o) { return o.ref === id; })[0];
      FB.state.player.gold = 1000;
      out.bought = FB.buyShopItem(FB.state, 'london', 'city', id);
      out.paid = 1000 - FB.state.player.gold === offer.price && offer.price > 0;
      out.owner = FB.itemOwner(FB.state, id).kind;
      out.afterBuy = listed('london');
      nextSeason();
      out.whileOwned = listed('london').concat(listed('paris'));
      out.sold = FB.sellItem(FB.state, id);
      nextSeason();
      out.afterSale = listed('paris');
      /* come by another way, it leaves the stall that was showing it */
      FB.grantItem(FB.state, id);
      out.comeBy = listed('paris');
      FB.destroyItem(FB.state, id);
      nextSeason();
      out.afterLoss = listed('london');
      return out;
    });

    expect(result).toEqual({
      home:'london', town:[], london:['e2e_thames_seal'], oneOfTheSlots:true,
      sameSeasonElsewhere:[], otherRegion:['e2e_tiber_seal'],
      restored:['e2e_thames_seal'], bought:'e2e_thames_seal', paid:true,
      owner:'armory', afterBuy:[], whileOwned:[], sold:true,
      afterSale:['e2e_thames_seal'], comeBy:[], afterLoss:['e2e_thames_seal']
    });
  });

test('the shipped blade is bought in Syria, not every season, and kept anywhere',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state, id = 'damascene_blade';
      function has(pid, kind) {
        return FB.shopStock(s, pid, kind).offers.some(function (o) { return o.ref === id; });
      }
      let shown = 0, away = 0, town = 0;
      for (let i = 0; i < 40; i++) {
        s.date.year = 868 + Math.floor(i / 4);
        s.date.season = i % 4;
        if (has('london', 'city')) away++;
        if (has('damascus', 'town')) town++;
        if (has('damascus', 'city')) shown++;
      }
      while (!has('damascus', 'city') && s.date.year < 920) s.date.year++;
      s.player.gold = 1000;
      const bought = FB.buyShopItem(s, 'damascus', 'city', id);
      const owned = FB.itemOwner(s, id).kind;
      const worn = FB.equipItem(s, s.player.charId, 'rightHand', id).ok;
      FB.unequipItem(s, s.player.charId, 'rightHand');
      const sellable = FB.shopSellables(s).some(function (entry) { return entry.ref === id; });
      function disk(pid, year) {
        s.date.year = year;
        return FB.itemSoldAt(s, 'cipher_disk', pid, 'city');
      }
      return {
        sometimes:shown > 0 && shown < 40, away:away, town:town,
        bought:bought, owned:owned, worn:worn, sellable:sellable,
        disk:[disk('roma', 1466), disk('roma', 1467), disk('london', 1467)],
        catalogue:FB.validateItemPresentation(),
        review:FBDATA.techImpactReviews.features.regional_treasures.mode
      };
    });

    expect(result).toEqual({
      sometimes:true, away:0, town:0, bought:'damascene_blade', owned:'armory',
      worn:true, sellable:true, disk:[false, true, false], catalogue:[], review:'none'
    });
  });

test('a find turns a treasure up only inside its scope, and trade never carries it',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state, id = 'damascene_blade';
      const items = FBDATA.items;
      try {
        FBDATA.items = { damascene_blade:items[id] };
        s.wars = {};
        const foundAway = FB.lootItem(s, 'fine', 'plunder', 'london');
        const foundThere = FB.lootItem(s, 'fine', 'plunder', 'damascus');
        const beside = Object.keys(FB.world.adj.damascus).filter(function (pid) {
          return !FB.world.byId[pid].wasteland;
        });
        return {
          foundAway:foundAway, foundThere:foundThere, beside:beside.length > 0,
          brought:beside.filter(function (pid) {
            return Object.keys(FB.itemImports(s, pid, 'city', [id])).length;
          }),
          offeredOutside:beside.filter(function (pid) {
            return FB.dejureOf(pid).kingdom !== 'syria' &&
              Object.keys(FB.itemMarket(s, pid, 'city', [id])).length;
          })
        };
      } finally {
        FBDATA.items = items;
      }
    });

    expect(result).toEqual({
      foundAway:null, foundThere:'damascene_blade', beside:true, brought:[],
      offeredOutside:[]
    });
  });

test('bundled and imported treasure scopes and their odds are checked',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);

    const result = await page.evaluate(function (mod) {
      const before = JSON.stringify(FBDATA.items), rng = FB.getRngState();
      function faults(patch) {
        const candidate = JSON.parse(JSON.stringify(mod));
        Object.assign(candidate.items.e2e_thames_seal, patch);
        const imported = FB.mods.validate(candidate).join(' ');
        FBDATA.items.e2e_bundled = Object.assign({}, FBDATA.items.damascene_blade, patch);
        const bundled = FB.validateItemPresentation().join(' ');
        delete FBDATA.items.e2e_bundled;
        return imported.indexOf('treasure') >= 0 && bundled.indexOf('treasure') >= 0;
      }
      const rejected = [
        { treasure:null }, { treasure:[] }, { treasure:{} }, { treasure:{ unknown:true } },
        { treasure:{ kingdoms:['missing_kingdom'] } }, { treasure:{ countyIds:[] } },
        { treasure:{ yearMin:901, yearMax:900 } }, { unique:false }, { eventOnly:true },
        { trade:2 }
      ];
      return {
        valid:FB.mods.validate(mod),
        accepted:rejected.filter(function (patch) { return !faults(patch); }),
        odds:[2, -0.1, 'often'].map(function (value) {
          const candidate = JSON.parse(JSON.stringify(mod));
          candidate.balance.itemTreasureChance = value;
          return FB.mods.validate(candidate).join(' ').indexOf('itemTreasureChance') >= 0;
        }),
        pure:before === JSON.stringify(FBDATA.items) && rng === FB.getRngState()
      };
    }, SEALS);

    expect(result).toEqual({ valid:[], accepted:[], odds:[true, true, true], pure:true });
  });
