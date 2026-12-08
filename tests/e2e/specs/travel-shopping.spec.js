'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/markets.js', 'data/travel.js', 'data/events_common.js',
  'js/items.js', 'js/travel.js', 'js/market.js', 'js/mods.js', 'js/save.js',
  'js/ui_modals.js', 'js/ui_panels.js'
]);

const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

/* Shopping during a destination stay: the town and city markets there open the
   ordinary shop screen with that county's goods and prices for one day, and
   close when the traveler leaves. Each county keeps its own seasonal stock. */

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function localCloak(name, county) {
  return {
    name:name, icon:'🧥', rarity:'common', value:40, unique:false, slot:'body',
    fx:{ ste:1 }, qualityFx:{ ste:1 }, art:{ kind:'jack', cloths:['#76664a'], threads:['#b49a69'] },
    desc:'A cloak of waxed wool.', madeIn:[{ applicability:{ countyIds:[county] } }],
    trade:'none'
  };
}

/* A town destination and a city destination with a good of their own each.
   Stalls wide enough to show every local good. */
const GOODS = {
  name:'Pilgrim market goods',
  items:{
    e2e_roman_cloak:localCloak('Roman Cloak', 'roma'),
    e2e_judean_cloak:localCloak('Judean Cloak', 'jerusalem')
  },
  balance:{ shopStockSize:{ town:[200, 200], city:[200, 200] } }
};

/* Page helpers. The road is staged: arrive() ends the outward leg at once and
   goHome() ends the stay and the way back. Neither passes a day. */
async function prepare(page, testInfo) {
  await openGameWithMods(page, testInfo, GOODS);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    /* A visit day delivers its outing alone, with no unrelated daily story. */
    FB.pickDailyEvents = function (s) {
      const outing = (s.eventQueue || []).filter(function (item) {
        return item.ctx && item.ctx.outingOption !== undefined;
      });
      s.eventQueue = [];
      return outing;
    };
    window.ROAD = {
      depart:function (destination) {
        const s = FB.state;
        s.player.gold = 5000;
        if (!FB.travelStart(s, 'pilgrimage', destination, null)) {
          throw new Error('No pilgrimage to ' + destination);
        }
        s.eventQueue = [];
      },
      arrive:function () {
        const s = FB.state, t = s.player.travel;
        t.currentId = t.destinationId;
        t.remainingRoute = [];
        FB.travelTick(s);
        s.eventQueue = [];
        FB.ui.refresh();
      },
      turnBack:function () {
        const s = FB.state, t = s.player.travel;
        t.completed = true;
        t.stayStartTurn = s.turn - 400;
        FB.travelTurnBack(s);
        s.eventQueue = [];
        if (!s.player.travel || s.player.travel.phase !== 'return') {
          throw new Error('The traveler did not turn back');
        }
      },
      finish:function () {
        const s = FB.state;
        s.player.travel.remainingRoute = [];
        FB.travelTick(s);
        s.eventQueue = [];
        FB.ui.refresh();
      },
      goods:function (stock) {
        return stock.offers.map(function (offer) { return FB.resolveItem(FB.state, offer.ref).defId; });
      },
      refs:function (stock) {
        return stock.offers.map(function (offer) { return offer.ref; });
      }
    };
  });
}

async function openSection(page, id) {
  const toggle = page.locator('#tab-actions [data-action-group="' + id + '"]');
  await expect(toggle).toBeVisible();
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
}

test('a traveler buys abroad, keeps the purchase through a save and shops at home again',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const before = await page.evaluate(function () {
      const s = FB.state;
      const spare = FB.grantItem(s, 'bearded_axe', { quality:'plain' });
      window.ROAD.depart('roma');
      const road = FB.travelMarket(s);
      window.ROAD.arrive();
      return {
        spare:spare, road:road, turn:s.turn, home:s.player.provinceId,
        homeMakes:FB.itemAvailability(s, 'e2e_roman_cloak', s.player.provinceId).ready
      };
    });
    expect(before).toMatchObject({ road:null, home:'london', homeMakes:false });

    await openSection(page, 'work');
    await page.locator('#tab-actions [data-travel-market="roma"]').click();
    await page.locator('#genmodal [data-visit]').first().click();
    /* Only the stalls are offered away from home. */
    await expect(page.locator('#genmodal [data-settlement-option]')).toHaveCount(1);
    await expect(page.locator('#genmodal .decision-cost')).toHaveText('Spends one day.');
    await page.locator('#genmodal [data-settlement-option]').click();

    const cloak = page.locator('#genmodal .shop-buy', { hasText:'Roman Cloak' });
    await expect(cloak).toBeVisible();
    const open = await page.evaluate(function () {
      const s = FB.state, stock = s.player.shopStock;
      const offer = stock.offers.find(function (row) {
        return FB.resolveItem(s, row.ref).defId === 'e2e_roman_cloak';
      });
      const item = FB.resolveItem(s, offer.ref);
      const quote = FB.marketCostQuote(s, item.value, item.def.marketBasket, 'roma', 'up');
      return {
        turn:s.turn, pid:stock.pid, kind:stock.kind, ref:offer.ref, price:offer.price,
        local:offer.price === Math.max(1, Math.ceil(quote * FBDATA.balance.shopPriceRatio)),
        gold:s.player.gold
      };
    });
    expect(open).toMatchObject({ turn:before.turn + 1, pid:'roma', local:true });

    await cloak.click();
    await expect(cloak).toHaveCount(0);
    await page.locator('#genmodal .shop-sell[data-sell-ref="' + before.spare + '"]').click();
    await expect(page.locator('#genmodal .shop-sell[data-sell-ref="' + before.spare + '"]')).toHaveCount(0);
    const traded = await page.evaluate(function (spare) {
      const s = FB.state;
      return { gold:s.player.gold, spare:FB.itemOwner(s, spare), refs:window.ROAD.refs(s.player.shopStock) };
    }, before.spare);
    expect(traded.spare).toBeNull();
    expect(traded.gold).toBeGreaterThan(open.gold - open.price);
    await page.locator('#genmodal #gm-cancel').click();

    const loaded = await page.evaluate(function (bought) {
      FB.save.restore(JSON.parse(FB.save.serialize()));
      const s = FB.state, rng = FB.getRngState();
      const stock = FB.shopStock(s, 'roma', bought.kind);
      return {
        owner:FB.itemOwner(s, bought.ref).kind,
        item:FB.resolveItem(s, bought.ref).defId,
        market:FB.travelMarket(s).pid,
        refs:window.ROAD.refs(stock),
        drew:rng !== FB.getRngState()
      };
    }, open);
    expect(loaded).toEqual({ owner:'armory', item:'e2e_roman_cloak', market:'roma',
      refs:traded.refs, drew:false });

    const back = await page.evaluate(function (kind) {
      const s = FB.state;
      window.ROAD.turnBack();
      window.ROAD.finish();
      const gold = s.player.gold;
      const next = FB.shopStock(s, 'roma', kind).offers[0].ref;
      FB.ui.showItemShop('roma', kind);
      return {
        travel:s.player.travel,
        refused:FB.buyShopItem(s, 'roma', kind, next) === null && s.player.gold === gold,
        hidden:document.getElementById('genmodal').classList.contains('hidden')
      };
    }, open.kind);
    expect(back).toEqual({ travel:null, refused:true, hidden:true });
    await expect(page.locator('#tab-actions [data-travel-market]')).toHaveCount(0);

    await openSection(page, 'work');
    await page.locator('#tab-actions [data-action-id="go_to_town"]').click();
    await page.locator('#genmodal [data-visit][data-kind="town"]').first().click();
    await page.locator('#genmodal [data-settlement-option]', { hasText:'Browse the market stalls.' }).click();
    await expect(page.locator('#genmodal .shop-buy').first()).toBeVisible();
    await expect(page.locator('#genmodal .shop-buy', { hasText:'Roman Cloak' })).toHaveCount(0);
    const count = await page.locator('#genmodal .shop-buy').count();
    await page.locator('#genmodal .shop-buy').first().click();
    await expect(page.locator('#genmodal .shop-buy')).toHaveCount(count - 1);
    expect(await page.evaluate(function () { return FB.state.player.shopStock.pid; })).toBe('london');
  });

test('a destination stall closes on departure and neither stall rerolls in a season',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, R = window.ROAD, out = {};
      const home = FB.shopStock(s, 'london', 'town');
      const homeRefs = R.refs(home).join();
      function visit() {
        return FB.fns.open_item_shop(s, { marketCounty:'jerusalem' }, { id:'visit_city' });
      }

      R.depart('jerusalem');
      out.road = [FB.travelMarket(s), FB.shopOpen(s, 'london'), FB.shopOpen(s, 'jerusalem'), visit()];
      R.arrive();
      out.market = FB.travelMarket(s).pid;
      out.stay = [FB.shopOpen(s, 'london'), FB.shopOpen(s, 'jerusalem')];
      out.opened = visit();
      FB.ui.closeModal();
      const abroad = s.player.shopStock;
      const abroadRefs = R.refs(abroad).join();
      out.local = R.goods(abroad).filter(function (id) { return id.indexOf('e2e_') === 0; });
      const rng = FB.getRngState();
      out.sameHome = R.refs(FB.shopStock(s, 'london', 'town')).join() === homeRefs;
      out.sameAbroad = R.refs(FB.shopStock(s, 'jerusalem', 'city')).join() === abroadRefs;
      out.drew = rng !== FB.getRngState();

      R.turnBack();
      const gold = s.player.gold, ref = abroad.offers[0].ref;
      out.left = [FB.travelMarket(s), FB.shopOpen(s, 'jerusalem'), visit(),
        FB.buyShopItem(s, 'jerusalem', 'city', ref), s.player.gold === gold];
      R.finish();
      out.returned = [FB.shopOpen(s, 'jerusalem'), visit(),
        FB.buyShopItem(s, 'jerusalem', 'city', ref), s.player.gold === gold];

      /* A serf at home still trades at the home stall. */
      s.player.tier = 0;
      const offer = FB.shopStock(s, 'london', 'town').offers[0];
      out.serfStock = R.refs(s.player.shopStock).join() === homeRefs;
      out.serfBuys = FB.buyShopItem(s, 'london', 'town', offer.ref) === offer.ref;

      /* The next season drops every unsold stall, abroad included. */
      s.date.season = (s.date.season + 1) % 4;
      FB.shopStock(s, 'london', 'town');
      out.dropped = !s.itemInstances[ref] && s.player.shopStockHeld === undefined;
      return out;
    });

    expect(result).toEqual({
      road:[null, false, false, false],
      market:'jerusalem',
      stay:[false, true],
      opened:true,
      local:['e2e_judean_cloak'],
      sameHome:true,
      sameAbroad:true,
      drew:false,
      left:[null, false, false, null, true],
      returned:[false, false, null, true],
      serfStock:true,
      serfBuys:true,
      dropped:true
    });
  });

test('a stay in a county with only villages offers no market',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, R = window.ROAD;
      /* Santiago is still a village at this start. */
      R.depart('santiago');
      R.arrive();
      FB.ui.showSettlements();
      return {
        phase:s.player.travel.phase,
        kinds:FB.settlementsOf(s, 'santiago').filter(function (place) {
          return place.kind !== 'village';
        }).length,
        market:FB.travelMarket(s),
        open:FB.shopOpen(s, 'santiago'),
        visit:FB.fns.open_item_shop(s, {}, { id:'visit_town' }),
        hidden:document.getElementById('genmodal').classList.contains('hidden')
      };
    });

    expect(result).toEqual({ phase:'arrived', kinds:0, market:null, open:false,
      visit:false, hidden:true });
    await expect(page.locator('#tab-actions [data-travel-market]')).toHaveCount(0);
  });
