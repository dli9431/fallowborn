'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/items.js',
  'js/market.js',
  'js/technology.js',
  'js/ui_modals.js',
  'css/style.css',
  'data/map_data.js',
  'data/markets.js',
  'data/technology.js',
  'data/events_common.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* The market stall shop: town/city settlement visits open a small seasonal
   stock of materialized ordinary gear (FB.shopStock), rerolled through the
   seeded RNG only when the season, county, or settlement kind changes, with
   orphaned unsold instances discarded on reroll. Buying deducts the quoted
   price and moves the exact instance to the armory; selling reuses the flat
   itemSellRatio through FB.sellItem and excludes worn or pledged gear. The
   urban_markets technology widens the stock without gating it. The modal lays
   buy and sell panes side by side on wide layouts; on mobile/tablet widths a
   Buy/Sell tab pair toggles the visible pane and transactions re-render
   without flipping it. */

test('keeps one seasonal stock per county and kind, then rerolls cleanly',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      const first = FB.shopStock(s, pid, 'town');
      const again = FB.shopStock(s, pid, 'town');
      const sameRecord = again === first;
      const firstRefs = first.offers.map(function (o) { return o.ref; });
      const sizes = FBDATA.balance.shopStockSize;
      const withinBand = first.offers.length >= sizes.town[0] &&
        first.offers.length <= sizes.town[1];
      /* every offer is a materialized ordinary instance with a positive
         integer price */
      const wellFormed = first.offers.every(function (o) {
        const item = FB.resolveItem(s, o.ref);
        return item && item.ordinary && item.quality &&
          Number.isInteger(o.price) && o.price >= 1;
      });
      /* a different settlement kind is a different shop */
      const city = FB.shopStock(s, pid, 'city');
      const cityDiffers = city !== first;
      /* a new season rerolls and discards orphaned unsold instances */
      s.date.season = (s.date.season + 1) % 4;
      const second = FB.shopStock(s, pid, 'town');
      const orphansGone = firstRefs.every(function (ref) {
        return !s.itemInstances[ref];
      });
      return {
        sameRecord:sameRecord,
        hasOffers:first.offers.length > 0,
        withinBand:withinBand,
        wellFormed:wellFormed,
        cityDiffers:cityDiffers,
        rerolled:second !== first,
        orphansGone:orphansGone
      };
    });

    expect(result.sameRecord).toBe(true);
    expect(result.hasOffers).toBe(true);
    expect(result.withinBand).toBe(true);
    expect(result.wellFormed).toBe(true);
    expect(result.cityDiffers).toBe(true);
    expect(result.rerolled).toBe(true);
    expect(result.orphansGone).toBe(true);
  });

test('looking at another market never rerolls a stall within the season',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const home = FB.state.player.provinceId;
      const shops = [[home, 'town'], [home, 'city'], ['paris', 'town']];
      function offers() {
        return shops.map(function (shop) {
          return JSON.stringify(FB.shopStock(FB.state, shop[0], shop[1]).offers);
        });
      }
      /* The generator keeps its state as a signed integer while a restored
         save sets it unsigned; both name the same position, so states are
         compared unsigned. */
      function rngNow() { return FB.getRngState() >>> 0; }
      const first = offers();
      const rng = rngNow();
      const again = offers();
      /* Each phase is read on its own, so a draw names where it happened:
         looking again, restoring the save or looking after the restore. */
      const drawn = { again:rng !== rngNow() };
      const saved = rngNow();
      /* Any draw during the restore is recorded with the calls that made
         it, so a failure names the repair that drew. */
      const restoreDraws = [], rngOf = FB.rng;
      FB.rng = function () {
        if (restoreDraws.length < 3) {
          restoreDraws.push(String(new Error().stack).split('\n').slice(2, 8).map(function (line) {
            return line.trim().replace(/https?:\/\/[^/]+\//, '').replace(/file:\/\/\S*?\/(js|data)\//, '$1/');
          }).join(' < '));
        }
        return rngOf.apply(this, arguments);
      };
      try { FB.save.restore(JSON.parse(FB.save.serialize())); } finally { FB.rng = rngOf; }
      drawn.restore = saved !== rngNow();
      const restored = rngNow();
      const loaded = offers();
      drawn.loaded = restored !== rngNow();
      const drew = rng !== rngNow();
      const refs = [];
      first.forEach(function (text) {
        JSON.parse(text).forEach(function (offer) { refs.push(offer.ref); });
      });
      FB.state.date.season = (FB.state.date.season + 1) % 4;
      const next = FB.shopStock(FB.state, home, 'town');
      return {
        same:JSON.stringify(again) === JSON.stringify(first),
        saved:JSON.stringify(loaded) === JSON.stringify(first),
        drew:drew,
        drawn:drawn,
        restoreDraws:restoreDraws,
        held:FB.state.player.shopStockHeld === undefined,
        kept:refs.filter(function (ref) { return FB.state.itemInstances[ref]; }).length,
        fresh:next.offers.every(function (offer) { return refs.indexOf(offer.ref) < 0; })
      };
    });

    expect(result.restoreDraws).toEqual([]);
    expect(result.drawn).toEqual({ again:false, restore:false, loaded:false });
    expect(result).toEqual({ same:true, saved:true, drew:false,
      drawn:{ again:false, restore:false, loaded:false }, restoreDraws:[], held:true, kept:0, fresh:true });
  });

test('buys an offer into the armory at exactly its quoted price',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      s.player.gold = 5000;
      const stock = FB.shopStock(s, pid, 'town');
      const offer = stock.offers[0];
      const out = {
        bought:FB.buyShopItem(s, pid, 'town', offer.ref) === offer.ref,
        goldExact:s.player.gold === 5000 - offer.price,
        owned:FB.itemOwner(s, offer.ref) &&
          FB.itemOwner(s, offer.ref).kind === 'armory',
        removed:stock.offers.every(function (o) { return o.ref !== offer.ref; })
      };
      /* a purse short of the price is refused and the offer stays */
      if (stock.offers.length) {
        const next = stock.offers[0];
        s.player.gold = next.price - 1;
        out.poorRefused = FB.buyShopItem(s, pid, 'town', next.ref) === null &&
          stock.offers[0].ref === next.ref;
      }
      return out;
    });

    expect(result.bought).toBe(true);
    expect(result.goldExact).toBe(true);
    expect(result.owned).toBe(true);
    expect(result.removed).toBe(true);
    if (result.poorRefused !== undefined) expect(result.poorRefused).toBe(true);
  });

test('the sell counter skips worn gear and sells at the flat ratio',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.player.charId;
      const ref = FB.grantItem(s, 'bearded_axe', { quality:'well' });
      const item = FB.resolveItem(s, ref);
      const expected = Math.round(item.value * FBDATA.balance.itemSellRatio);
      const listed = FB.shopSellables(s).filter(function (e) {
        return e.ref === ref;
      });
      const listedPrice = listed.length === 1 ? listed[0].price : null;
      /* equipping takes it off the counter */
      FB.equipItem(s, me, 'rightHand', ref);
      const equippedHidden = FB.shopSellables(s).every(function (e) {
        return e.ref !== ref;
      });
      /* back in the armory, the sale pays the flat ratio and no more */
      FB.unequipItem(s, me, 'rightHand');
      s.player.gold = 100;
      FB.sellItem(s, ref);
      return {
        listedPrice:listedPrice,
        expected:expected,
        equippedHidden:equippedHidden,
        goldAfter:s.player.gold,
        sold:FB.itemOwner(s, ref) === null
      };
    });

    expect(result.listedPrice).toBe(result.expected);
    expect(result.equippedHidden).toBe(true);
    expect(result.sold).toBe(true);
    expect(result.goldAfter).toBe(100 + result.expected);
  });

test('urban_markets widens the stock without gating the baseline shop',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      /* pin the size range so the technology bonus is exact */
      const oldSizes = FBDATA.balance.shopStockSize;
      FBDATA.balance.shopStockSize = { town:[5, 5], city:[5, 5] };
      const oldHasCapability = FB.hasCapability;
      try {
        FB.hasCapability = function () { return false; };
        delete s.player.shopStock;
        const baseline = FB.shopStock(s, pid, 'town').offers.length;
        FB.hasCapability = function (st, id) { return id === 'permanent_markets'; };
        delete s.player.shopStock;
        const widened = FB.shopStock(s, pid, 'town').offers.length;
        return {
          baseline:baseline,
          widened:widened,
          bonus:FBDATA.balance.shopStockTechBonus,
          granted:FB.capabilityTechIds('permanent_markets')
        };
      } finally {
        FB.hasCapability = oldHasCapability;
        FBDATA.balance.shopStockSize = oldSizes;
      }
    });

    expect(result.baseline).toBe(5);
    expect(result.widened).toBe(5 + result.bonus);
    expect(result.granted).toEqual(['urban_markets']);
  });

test('the shop modal lists every offer and sells through the UI',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const setup = await page.evaluate(function () {
      const s = FB.state;
      s.player.gold = 10000;
      FB.ui.deferItemShopOpen(s.player.provinceId, 'town');
      return {
        offers:s.player.shopStock.offers.length,
        firstPrice:s.player.shopStock.offers[0].price
      };
    });

    await expect(page.locator('#genmodal')).toBeVisible();
    await expect(page.locator('.shop-buy')).toHaveCount(setup.offers);

    await page.locator('.shop-buy').first().click();
    const after = await page.evaluate(function () {
      const s = FB.state;
      return {
        gold:s.player.gold,
        remaining:s.player.shopStock.offers.length,
        armory:s.player.items.length
      };
    });
    expect(after.gold).toBe(10000 - setup.firstPrice);
    expect(after.remaining).toBe(setup.offers - 1);
    expect(after.armory).toBeGreaterThan(0);
  });

test('the shop names the nearest places that make a missing regional piece',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      /* Paris makes the bow; the home county does not. */
      s.population.counties.paris.identity.culture = 'magyar';
      FB.realmTechRecord(s, FB.settlementCountyHolder(s, 'paris')).completed.push('composite_bow');
      const bow = FB.itemAvailability(s, 'steppe_bow', pid, 3);
      const plate = FB.itemAvailability(s, 'knights_plate', pid, 3);
      FB.ui.showItemShop(pid, 'town');
      return {
        ready:bow.ready, first:bow.where[0], plate:plate.where,
        names:bow.where.map(function (id) { return FB.world.byId[id].name; }).join(', ')
      };
    });

    expect(result.ready).toBe(false);
    expect(result.first).toBe('paris');
    /* nobody makes plate yet, so no place is offered */
    expect(result.plate).toEqual([]);
    const summary = page.locator('#genmodal summary', { hasText:'Regional arms and armor' });
    await summary.click();
    const list = summary.locator('..');
    await expect(list.locator('p', { hasText:'Steppe Composite Bow' }))
      .toContainText('Nearest places that make it: ' + result.names + '.');
    await expect(list.locator('p', { hasText:'Plate Armor' }).first())
      .not.toContainText('Nearest places');
  });

test('a dated piece reaches the stalls only in its own years',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      const items = FBDATA.items;
      /* A two-piece catalogue is smaller than any stall, so all made goods show. */
      function stocked(year) {
        s.date.year = year;
        return FB.shopStock(s, pid, 'town').offers.map(function (offer) {
          return FB.resolveItem(s, offer.ref).defId;
        }).sort();
      }
      try {
        FBDATA.items = { kite_shield:items.kite_shield, round_shield:items.round_shield };
        return [stocked(867), stocked(1066), stocked(1300)];
      } finally { FBDATA.items = items; }
    });

    expect(result).toEqual([['round_shield'], ['kite_shield', 'round_shield'], ['round_shield']]);
  });

test('the regional list says when traders may bring a missing piece',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const maker = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      /* In peace, a neighbor makes the bow; the home county does not. */
      s.wars = {};
      const next = Object.keys(FB.world.adj[pid]).sort().find(function (id) {
        return !FB.world.byId[id].wasteland && FB.settlementCountyHolder(s, id);
      });
      s.population.counties[next].identity.culture = 'magyar';
      FB.realmTechRecord(s, FB.settlementCountyHolder(s, next)).completed.push('composite_bow');
      FB.ui.showItemShop(pid, 'town');
      return FB.world.byId[next].name;
    });

    const summary = page.locator('#genmodal summary', { hasText:'Regional arms and armor' });
    await summary.click();
    const list = summary.locator('..');
    await expect(list.locator('p', { hasText:'Steppe Composite Bow' }))
      .toContainText('Traders may bring it from ' + maker + '.');
    await expect(list.locator('p', { hasText:'Plate Armor' }).first())
      .not.toContainText('Traders may bring it');
  });

test('a regional treasure is marked on the stall and leaves it once bought',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    await page.evaluate(function () {
      FBDATA.balance.itemTreasureChance = 1;
      FB.state.player.gold = 1000;
      FB.ui.showItemShop('damascus', 'city');
    });

    const card = page.locator('#genmodal .shop-buy[data-shop-ref="damascene_blade"]');
    await expect(card.locator('.shop-treasure'))
      .toHaveText('A treasure of this region. There is only one.');
    await expect(page.locator('#genmodal .shop-treasure')).toHaveCount(1);
    await card.click();
    await expect(card).toHaveCount(0);
    expect(await page.evaluate(function () {
      return FB.itemOwner(FB.state, 'damascene_blade').kind;
    })).toBe('armory');
  });

test('the shop modal shows buy and sell side by side on wide layouts',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    await page.evaluate(function () {
      const s = FB.state;
      s.player.gold = 10000;
      FB.ui.deferItemShopOpen(s.player.provinceId, 'town');
    });

    await expect(page.locator('#genmodal')).toBeVisible();
    await expect(page.locator('.shop-tabs')).toBeHidden();
    const buyPane = page.locator('.shop-pane[data-shop-pane="buy"]');
    const sellPane = page.locator('.shop-pane[data-shop-pane="sell"]');
    await expect(buyPane).toBeVisible();
    await expect(sellPane).toBeVisible();
    const buyBox = await buyPane.boundingBox();
    const sellBox = await sellPane.boundingBox();
    expect(buyBox).toBeTruthy();
    expect(sellBox).toBeTruthy();
    /* side by side, buy left of sell — not stacked */
    expect(buyBox.x + buyBox.width).toBeLessThanOrEqual(sellBox.x + 1);
    expect(Math.abs(buyBox.y - sellBox.y)).toBeLessThan(40);
  });

test('the shop modal toggles buy and sell behind tabs on mobile widths',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:844 });
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    await page.evaluate(function () {
      const s = FB.state;
      s.player.gold = 10000;
      FB.ui.deferItemShopOpen(s.player.provinceId, 'town');
    });

    await expect(page.locator('#genmodal')).toBeVisible();
    const buyTab = page.locator('.shop-tab[data-shop-pane="buy"]');
    const sellTab = page.locator('.shop-tab[data-shop-pane="sell"]');
    const buyPane = page.locator('.shop-pane[data-shop-pane="buy"]');
    const sellPane = page.locator('.shop-pane[data-shop-pane="sell"]');
    await expect(buyTab).toBeVisible();
    await expect(sellTab).toBeVisible();
    await expect(buyPane).toBeVisible();
    await expect(sellPane).toBeHidden();
    await expect(buyTab).toHaveAttribute('aria-pressed', 'true');
    await expect(sellTab).toHaveAttribute('aria-pressed', 'false');

    await sellTab.click();
    await expect(buyPane).toBeHidden();
    await expect(sellPane).toBeVisible();
    await expect(sellTab).toHaveAttribute('aria-pressed', 'true');

    /* a sale re-renders the modal without flipping back to the buy pane */
    await page.evaluate(function () {
      FB.grantItem(FB.state, 'bearded_axe', { quality:'well' });
      FB.ui.showItemShop(FB.state.player.provinceId, 'town', 'sell');
    });
    const sellButtons = page.locator('.shop-sell');
    await expect(sellButtons.first()).toBeVisible();
    const sellCount = await sellButtons.count();
    await sellButtons.first().click();
    await expect(page.locator('.shop-sell')).toHaveCount(sellCount - 1);
    await expect(buyPane).toBeHidden();
    await expect(sellPane).toBeVisible();

    await buyTab.click();
    await expect(buyPane).toBeVisible();
    await expect(sellPane).toBeHidden();
  });
