'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js',
  'data/markets.js',
  'data/counties.js',
  'js/economy.js',
  'js/items.js',
  'js/market.js',
  'js/mods.js',
  'js/travel.js',
  'js/ui_modals.js',
  'data/economy.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

/* Peddler stock bands: FB.offerItem (the peddler's full table) rolls a rarity
   class from the customer's station band — each peddlerWealthShift purse
   threshold crossed shops one band higher — then picks inside the class, so
   class odds survive collection of the unique definitions. The market's
   offer_gear path stays a flat ordinary-gear draw. The specs below sample the
   seeded stream rather than stubbing the RNG; bounds are loose because the
   exact counts are deterministic. */

test('bands the peddler’s full-table stock by station and purse',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const counts = await page.evaluate(function () {
      const s = FB.state;
      function sample(runs) {
        const tally = { common:0, fine:0, famed:0 };
        for (let i = 0; i < runs; i++) {
          FB.clearItemOffer(s);
          s.eventQueue.length = 0;
          FB.offerItem(s, false);
          tally[FBDATA.items[s.player.itemOffer.id].rarity]++;
        }
        FB.clearItemOffer(s);
        s.eventQueue.length = 0;
        return tally;
      }
      const out = {};
      s.player.tier = 0;
      s.player.gold = 0;
      out.serf = sample(200);
      s.player.tier = 6;
      out.crowned = sample(200);
      /* a serf purse past both wealth thresholds shops the gentry band */
      s.player.tier = 0;
      s.player.gold = 1000;
      out.richSerf = sample(200);
      return out;
    });

    /* serf band 48/4/1: common dominates, famed is the rare aspirational
       glimpse — no more luxury stock for a serf than the data allows */
    expect(counts.serf.common).toBeGreaterThanOrEqual(150);
    expect(counts.serf.fine).toBeLessThanOrEqual(40);
    expect(counts.serf.famed).toBeLessThanOrEqual(12);
    expect(counts.serf.famed).toBeGreaterThanOrEqual(0);

    /* crowned band 2/7/6: heirlooms are the stock, ordinary gear the
       exception — no more mundane stock for a rich house */
    expect(counts.crowned.famed).toBeGreaterThan(counts.crowned.common);
    expect(counts.crowned.fine).toBeGreaterThan(counts.crowned.common);
    expect(counts.crowned.common).toBeLessThanOrEqual(80);

    /* gentry band 10/12/2: fine goods lead once the purse says so */
    expect(counts.richSerf.fine).toBeGreaterThanOrEqual(60);
    expect(counts.richSerf.fine).toBeGreaterThan(counts.serf.fine);
  });

test('keeps famed stock after the unique heirlooms are exhausted',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const counts = await page.evaluate(function () {
      const s = FB.state;
      function sample(runs) {
        const tally = { common:0, fine:0, famed:0 };
        for (let i = 0; i < runs; i++) {
          FB.clearItemOffer(s);
          s.eventQueue.length = 0;
          FB.offerItem(s, false);
          tally[FBDATA.items[s.player.itemOffer.id].rarity]++;
        }
        FB.clearItemOffer(s);
        s.eventQueue.length = 0;
        return tally;
      }
      s.player.tier = 6;
      s.player.gold = 0;
      const out = {};
      /* Depleting authored uniques must not shrink the class odds: famed
         ordinary equipment remains valid stock for a wealthy household. */
      FB.grantItem(s, 'hero_sword');
      FB.grantItem(s, 'crown_of_old');
      out.depleted = sample(200);
      for (const id in FBDATA.items) {
        const def = FBDATA.items[id];
        if (def.rarity === 'famed' && def.unique && !def.eventOnly) {
          FB.grantItem(s, id);
        }
      }
      /* London makes no famed ordinary piece in 867, so the class is truly
         exhausted there and the other classes still sell. */
      out.spent = sample(200);
      /* A silk-weaving county still has famed ordinary stock. */
      s.population.counties[s.player.provinceId].identity.culture = 'greek';
      out.exhausted = sample(200);
      return out;
    });

    expect(counts.depleted.famed).toBeGreaterThanOrEqual(40);
    expect(counts.spent.famed).toBe(0);
    expect(counts.spent.common + counts.spent.fine).toBe(200);
    expect(counts.exhausted.famed).toBeGreaterThanOrEqual(40);
  });

test('labels the rare aspirational offer and still sells it',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      s.player.tier = 0;
      s.player.gold = 0;
      const seen = {};
      for (let i = 0; i < 500 && (!seen.common || !seen.aspirational); i++) {
        FB.clearItemOffer(s);
        s.eventQueue.length = 0;
        FB.offerItem(s, false);
        const rarity = FBDATA.items[s.player.itemOffer.id].rarity;
        const cls = s.eventQueue[s.eventQueue.length - 1].ctx.offerClass;
        if (rarity === 'common') seen.common = cls;
        else seen.aspirational = cls;
      }
      /* whatever the last offer is, an affordable purse can still buy it:
         bands condition stock, not the purchase flow */
      s.player.gold = 10000;
      const offer = s.player.itemOffer;
      const price = offer.price;
      const ref = offer.ref;
      const bought = FB.buyItemOffer(s);
      const purchase = {
        bought:bought,
        goldAfter:s.player.gold,
        expectedGold:10000 - price,
        owned:!!FB.itemOwner(s, ref),
        cleared:!s.player.itemOffer
      };
      /* the market gear draw stays flat ordinary stock without a class label */
      s.eventQueue.length = 0;
      FB.offerItem(s, true);
      const gear = {
        ordinary:FBDATA.items[s.player.itemOffer.id].unique === false,
        offerClass:s.eventQueue[s.eventQueue.length - 1].ctx.offerClass
      };
      FB.clearItemOffer(s);
      s.eventQueue.length = 0;
      return { seen:seen, purchase:purchase, gear:gear };
    });

    expect(result.seen.common).toBe('other');
    expect(result.seen.aspirational).toBe('aspirational');
    expect(result.purchase.bought).toBeTruthy();
    expect(result.purchase.goldAfter).toBe(result.purchase.expectedGold);
    expect(result.purchase.owned).toBe(true);
    expect(result.purchase.cleared).toBe(true);
    expect(result.gear.ordinary).toBe(true);
    expect(result.gear.offerClass).toBeUndefined();
  });

test('never packs a regional treasure, even in its own region',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state, id = 'damascene_blade';
      const items = FBDATA.items;
      s.player.tier = 6;
      s.player.provinceId = 'damascus';
      try {
        FBDATA.items = { damascene_blade:items[id] };
        return {
          peddled:FB.offerItem(s, false),
          townSells:FB.itemSoldAt(s, id, 'damascus', 'town'),
          citySells:FB.itemSoldAt(s, id, 'damascus', 'city')
        };
      } finally {
        FBDATA.items = items;
      }
    });

    expect(result).toEqual({ peddled:null, townSells:false, citySells:true });
  });

function placedCloak(name, county, extra) {
  return Object.assign({
    name:name, icon:'🧥', rarity:'common', value:40, unique:false, slot:'body',
    fx:{ ste:1 }, qualityFx:{ ste:1 }, art:{ kind:'jack', cloths:['#76664a'], threads:['#b49a69'] },
    desc:'A cloak of waxed wool.', madeIn:[{ applicability:{ countyIds:[county] } }]
  }, extra);
}

const PLACED = {
  name:'Placed peddler goods',
  items:{
    e2e_london_cloak:placedCloak('London Cloak', 'london'),
    e2e_parish_cloak:placedCloak('Parish Cloak', 'london', { trade:'none' }),
    e2e_roman_cloak:placedCloak('Roman Cloak', 'roma')
  }
};

test('carries what the visited county makes or gets by trade, dearer for the road',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, PLACED);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state, all = FBDATA.items, few = {};
      const near = Object.keys(FB.world.adj.london).sort().filter(function (id) {
        return !FB.world.byId[id].wasteland;
      })[0];
      ['e2e_london_cloak', 'e2e_parish_cloak', 'e2e_roman_cloak'].forEach(function (id) {
        few[id] = all[id];
      });
      const location = FB.travelLocation;
      function visit(pid) {
        const seen = {};
        FB.travelLocation = function () { return FB.world.byId[pid]; };
        for (let i = 0; i < 30; i++) {
          FB.clearItemOffer(s);
          s.eventQueue.length = 0;
          if (!FB.offerItem(s, false)) continue;
          const offer = s.player.itemOffer;
          const item = FB.resolveItem(s, offer.ref);
          const quote = FB.marketCostQuote(s, item.value, item.def.marketBasket, pid, 'up');
          const steps = offer.from ? 1 : 0;
          seen[offer.id] = {
            from:offer.from || '',
            priced:offer.price === Math.ceil(quote * (1 + FBDATA.balance.itemTradeMarkup * steps))
          };
        }
        FB.clearItemOffer(s);
        s.eventQueue.length = 0;
        return seen;
      }
      s.wars = {};
      FBDATA.items = few;
      try {
        return { london:visit('london'), near:visit(near), far:visit('baghdad') };
      } finally {
        FBDATA.items = all;
        FB.travelLocation = location;
      }
    });

    expect(result).toEqual({
      london:{
        e2e_london_cloak:{ from:'', priced:true },
        e2e_parish_cloak:{ from:'', priced:true }
      },
      near:{ e2e_london_cloak:{ from:'london', priced:true } },
      far:{}
    });
  });
