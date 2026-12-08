'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/markets.js', 'data/technology.js', 'data/counties.js',
  'js/items.js', 'js/balance.js', 'js/market.js', 'js/technology.js', 'js/lordships.js',
  'js/world.js', 'js/wars.js', 'js/mods.js', 'js/save.js', 'js/ui_modals.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function londonItem(name, extra) {
  return Object.assign({
    name:name, icon:'🧥', rarity:'common', value:40, unique:false, slot:'body',
    fx:{ ste:1 }, qualityFx:{ ste:1 }, art:{ kind:'jack', cloths:['#76664a'], threads:['#b49a69'] },
    desc:'A cloak of waxed wool.', madeIn:[{ applicability:{ countyIds:['london'] } }]
  }, extra);
}

/* Three London goods: one with the ordinary reach, one that never leaves its
   makers and one that travels five counties to any shop. */
const GOODS = {
  name:'Three traded goods',
  items:{
    e2e_marsh_cloak:londonItem('Marsh Cloak'),
    e2e_parish_cloak:londonItem('Parish Cloak', { trade:'none' }),
    e2e_court_cloak:londonItem('Court Cloak', { trade:5 })
  }
};

/* A second mod changes the rules instead: towns get nothing on their own
   account and one technology opens trade for cities. */
const RULES = {
  name:'Closed towns',
  items:{
    e2e_marsh_cloak:londonItem('Marsh Cloak'),
    e2e_court_cloak:londonItem('Court Cloak', { trade:2 })
  },
  balance:{
    itemTradeReach:{ town:{ base:0 }, city:{ base:0, port:0, tech:{ plate_armor:2 } } },
    itemTradeMarkup:0.5
  }
};

/* Page helpers. at(n) is the first foreign inland county n steps from London,
   with its realm's trade technologies cleared. stock() restocks one shop from
   a small catalogue: three everyday pieces and the named goods. */
async function prepare(page) {
  await startDeterministicGame(page);
  await page.evaluate(function () {
    const realm = function (pid) { return FB.techRealmId(FB.state, FB.settlementCountyHolder(FB.state, pid)); };
    FB.state.wars = {}; // each case starts from peace
    window.TRADE = {
      realm:realm,
      at:function (steps) {
        const seen = { london:true };
        let ring = ['london'];
        for (let i = 0; i < steps; i++) {
          const next = [];
          ring.forEach(function (from) {
            Object.keys(FB.world.adj[from]).forEach(function (to) {
              if (seen[to] || FB.world.byId[to].wasteland) return;
              seen[to] = true;
              next.push(to);
            });
          });
          ring = next.sort();
        }
        const pid = ring.find(function (id) {
          return !FB.world.byId[id].coastal && FB.settlementCountyHolder(FB.state, id) &&
            realm(id) !== realm('london');
        });
        const record = FB.realmTechRecord(FB.state, realm(pid));
        record.completed = record.completed.filter(function (id) {
          return ['urban_markets', 'trade_houses', 'plate_armor'].indexOf(id) < 0;
        });
        return pid;
      },
      stock:function (pid, kind, goods) {
        const all = FBDATA.items, few = {};
        ['padded_jack', 'ash_spear', 'round_shield'].concat(goods).forEach(function (id) { few[id] = all[id]; });
        delete FB.state.player.shopStock;
        FBDATA.items = few;
        try {
          return FB.shopStock(FB.state, pid, kind).offers.map(function (offer) {
            const item = FB.resolveItem(FB.state, offer.ref);
            return Object.assign({ id:item.defId, value:item.value, basket:item.def.marketBasket }, offer);
          });
        } finally { FBDATA.items = all; }
      },
      from:function (pid, kind, id) {
        const found = FB.itemImports(FB.state, pid, kind, [id])[id];
        return found ? [found.from, found.steps] : null;
      }
    };
  });
}

test('a city stocks a nearby good at a higher price, a town out of reach does not and war stops it',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, GOODS);
    await prepare(page);
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.TRADE, id = 'e2e_marsh_cloak', pid = T.at(2);
      function cloak(kind) {
        return T.stock(pid, kind, [id]).find(function (offer) { return offer.id === id; }) || null;
      }
      const out = { local:T.stock('london', 'town', [id]).filter(function (offer) {
        return offer.id === id && !offer.from;
      }).length };
      const state = JSON.stringify(s), rng = FB.getRngState();
      FB.itemImports(s, pid, 'city', Object.keys(FBDATA.items));
      out.pure = state === JSON.stringify(s) && rng === FB.getRngState();
      out.town = cloak('town');
      FB.registerOrdinaryWar(s, T.realm(pid), { enemy:T.realm('london'), target:'london' });
      out.war = cloak('city');
      out.warLocal = s.player.shopStock.offers.length;
      s.wars = {};
      const offer = cloak('city');
      const quote = FB.marketCostQuote(s, offer.value, offer.basket, pid, 'up') * FBDATA.balance.shopPriceRatio;
      out.city = { from:offer.from, exact:offer.price === Math.ceil(quote * (1 + FBDATA.balance.itemTradeMarkup * 2)),
        dearer:offer.price > Math.ceil(quote) };
      out.others = s.player.shopStock.offers.filter(function (row) { return row.ref !== offer.ref; })
        .map(function (row) { return Object.keys(row).sort().join(); });
      /* An open stock outlives a new war and a save. */
      FB.registerOrdinaryWar(s, T.realm(pid), { enemy:T.realm('london'), target:'london' });
      FB.save.restore(JSON.parse(FB.save.serialize()));
      const kept = FB.shopStock(FB.state, pid, 'city').offers.find(function (row) { return row.ref === offer.ref; });
      out.saved = kept && kept.from === 'london' && kept.price === offer.price;
      FB.state.player.gold = offer.price;
      out.pid = pid;
      out.ref = offer.ref;
      out.name = FB.world.byId.london.name;
      FB.ui.showItemShop(pid, 'city');
      return out;
    });
    expect(result).toMatchObject({ local:1, pure:true, town:null, war:null, warLocal:3,
      city:{ from:'london', exact:true, dearer:true },
      others:['price,ref', 'price,ref', 'price,ref'], saved:true });

    /* Only the imported card names an origin. */
    await expect(page.locator('#genmodal .shop-origin')).toHaveCount(1);
    const card = page.locator('.shop-buy[data-shop-ref="' + result.ref + '"]');
    await expect(card.locator('.shop-origin'))
      .toHaveText('Brought from ' + result.name + '. The price includes carriage.');
    await card.click();
    await expect(page.locator('#genmodal .shop-origin')).toHaveCount(0);
    expect(await page.evaluate(function (ref) {
      return [FB.itemOwner(FB.state, ref).kind, FB.state.player.gold];
    }, result.ref)).toEqual(['armory', 0]);
  });

test('reach grows with the city, the coast and the local realm’s trade technology',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, GOODS);
    await prepare(page);
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.TRADE, id = 'e2e_marsh_cloak', near = T.at(2), far = T.at(4);
      function row() { return [T.from(near, 'town', id), T.from(near, 'city', id), T.from(far, 'town', id), T.from(far, 'city', id)]; }
      const out = { base:row() };
      FB.world.byId[near].coastal = true;
      out.port = T.from(near, 'town', id);
      FB.world.byId[near].coastal = false;
      /* The player's own sovereign learning it does not help a foreign shop. */
      FB.realmTechRecord(s, T.realm('london')).completed.push('urban_markets', 'trade_houses');
      out.playerKnows = row();
      FB.realmTechRecord(s, T.realm(near)).completed.push('urban_markets');
      out.markets = T.from(near, 'town', id);
      const record = FB.realmTechRecord(s, T.realm(far));
      record.completed = record.completed.filter(function (tech) { return tech !== 'urban_markets'; })
        .concat(['trade_houses']);
      out.houses = [T.from(far, 'town', id), T.from(far, 'city', id)];
      /* An item's own reach replaces the shop's; none keeps it at home. */
      out.own = [T.from(far, 'town', 'e2e_court_cloak'), T.from(T.at(6), 'city', 'e2e_court_cloak')];
      out.none = T.from(near, 'city', 'e2e_parish_cloak');
      out.village = T.from(near, 'village', 'e2e_court_cloak');
      out.home = T.from('london', 'city', id);
      out.review = FBDATA.techImpactReviews.features.item_trade_reach;
      return out;
    });
    expect(result.base).toEqual([null, ['london', 2], null, null]);
    expect(result.port).toEqual(['london', 2]);
    expect(result.playerKnows).toEqual(result.base);
    expect(result.markets).toEqual(['london', 2]);
    expect(result.houses).toEqual([null, ['london', 4]]);
    expect(result.own).toEqual([['london', 4], null]);
    expect(result.none).toBeNull();
    expect(result.village).toBeNull();
    expect(result.home).toBeNull();
    expect(result.review).toMatchObject({ mode:'soft', tech:['urban_markets', 'trade_houses'] });
  });

test('a vassal at war with its own lord keeps trading with its own counties',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, GOODS);
    await prepare(page);
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.TRADE, id = 'e2e_marsh_cloak', pid = T.at(2);
      const lord = T.realm('london'), vassal = T.realm(pid);
      s.holder[pid] = vassal;
      s.holder.london = lord;
      s.realms[vassal].liege = lord;
      const out = { peace:T.from(pid, 'city', id) };
      FB.registerOrdinaryWar(s, vassal, { enemy:lord, target:'london' });
      out.lord = T.from(pid, 'city', id);
      s.holder.london = vassal;
      out.own = T.from(pid, 'city', id);
      /* A loyal county buys from the lord's land, not from the rebel's. */
      s.holder[pid] = lord;
      out.rebel = T.from(pid, 'city', id);
      s.holder.london = lord;
      out.loyal = T.from(pid, 'city', id);
      return out;
    });
    expect(result).toEqual({ peace:['london', 2], lord:null, own:['london', 2], rebel:null, loyal:['london', 2] });
  });

test('imports fill only part of the ordinary catalogue’s stock and come from real makers',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await prepare(page);
    const result = await page.evaluate(function () {
      const s = FB.state, sizes = FBDATA.balance.shopStockSize, share = FBDATA.balance.itemTradeShare;
      const out = { size:true, most:0, makers:true, closed:0 };
      /* Every neighbor of London makes the bow, plate and mail it lacks. */
      s.date.year = 1400;
      Object.keys(FB.world.adj.london).forEach(function (pid) {
        s.population.counties[pid].identity.culture = 'magyar';
        const record = FB.realmTechRecord(s, FB.settlementCountyHolder(s, pid));
        Object.keys(FBDATA.tech).forEach(function (id) {
          if (record.completed.indexOf(id) < 0) record.completed.push(id);
        });
      });
      s.population.counties.london.identity.culture = 'english';
      const away = Object.keys(FBDATA.items).filter(function (id) {
        return !FB.itemAvailability(s, id, 'london').ready;
      });
      out.reachable = Object.keys(FB.itemImports(s, 'london', 'city', away)).length;
      FBDATA.balance.shopStockSize = { town:[6, 6], city:[6, 6] };
      const bonus = FBDATA.balance.shopStockTechBonus;
      FBDATA.balance.shopStockTechBonus = 0;
      function restock() {
        delete s.player.shopStock;
        const offers = FB.shopStock(s, 'london', 'city').offers;
        if (offers.length !== 6) out.size = false;
        return offers.filter(function (offer) { return offer.from; });
      }
      try {
        for (let i = 0; i < 40; i++) {
          const imported = restock();
          out.most = Math.max(out.most, imported.length);
          imported.forEach(function (offer) {
            const id = FB.resolveItem(s, offer.ref).defId;
            if (FB.itemAvailability(s, id, 'london').ready ||
                !FB.itemAvailability(s, id, offer.from).ready) out.makers = false;
          });
        }
        FBDATA.balance.itemTradeShare = 0;
        for (let i = 0; i < 10; i++) out.closed += restock().length;
      } finally {
        FBDATA.balance.shopStockSize = sizes;
        FBDATA.balance.shopStockTechBonus = bonus;
        FBDATA.balance.itemTradeShare = share;
      }
      return out;
    });
    expect(result.reachable).toBeGreaterThan(0);
    expect(result.size).toBe(true);
    expect(result.most).toBeGreaterThan(0);
    expect(result.most).toBeLessThanOrEqual(2);
    expect(result.makers).toBe(true);
    expect(result.closed).toBe(0);
  });

test('a JSON mod changes the reach table and malformed trade rules are rejected',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, RULES);
    await prepare(page);
    const result = await page.evaluate(function (mod) {
      const s = FB.state, T = window.TRADE, pid = T.at(2);
      const out = {
        closed:[T.from(pid, 'town', 'e2e_marsh_cloak'), T.from(pid, 'city', 'e2e_marsh_cloak')],
        own:T.from(pid, 'town', 'e2e_court_cloak')
      };
      FB.realmTechRecord(s, T.realm(pid)).completed.push('plate_armor');
      out.open = [T.from(pid, 'town', 'e2e_marsh_cloak'), T.from(pid, 'city', 'e2e_marsh_cloak')];
      const offer = T.stock(pid, 'city', ['e2e_marsh_cloak']).find(function (row) { return row.from; });
      out.price = offer.price === Math.ceil(FB.marketCostQuote(s, offer.value, offer.basket, pid, 'up') *
        FBDATA.balance.shopPriceRatio * 2);
      const before = JSON.stringify([FBDATA.items, FBDATA.balance]), rng = FB.getRngState();
      function rejected(change) {
        const candidate = JSON.parse(JSON.stringify(mod));
        change(candidate);
        return FB.mods.validate(candidate).join(' ');
      }
      out.valid = FB.mods.validate(mod);
      out.trade = [null, 0, 13, 1.5, -1, '3', 'all', true, [], {}].map(function (value) {
        return rejected(function (c) { c.items.e2e_marsh_cloak.trade = value; }).indexOf('trade must be') >= 0;
      });
      out.tables = [null, [], 3, {}, { town:{ base:1 } }, { town:{ base:1 }, city:{ base:1 }, village:{ base:1 } },
        { town:{}, city:{ base:1 } }, { town:{ base:-1 }, city:{ base:1 } }, { town:{ base:1 }, city:{ base:99 } },
        { town:{ base:1, port:0.5 }, city:{ base:1 } }, { town:{ base:1, river:1 }, city:{ base:1 } },
        { town:{ base:1, tech:[] }, city:{ base:1 } }, { town:{ base:1, tech:{ missing_tech:1 } }, city:{ base:1 } },
        { town:{ base:1, tech:{ plate_armor:'1' } }, city:{ base:1 } }
      ].map(function (table) {
        return rejected(function (c) { c.balance.itemTradeReach = table; }).indexOf('itemTradeReach') >= 0;
      });
      out.bundled = FB.validateItemPresentation();
      out.pure = before === JSON.stringify([FBDATA.items, FBDATA.balance]) && rng === FB.getRngState();
      return out;
    }, RULES);
    expect(result.closed).toEqual([null, null]);
    expect(result.own).toEqual(['london', 2]);
    expect(result.open).toEqual([null, ['london', 2]]);
    expect(result.price).toBe(true);
    expect(result.valid).toEqual([]);
    expect(result.trade).toEqual(Array(10).fill(true));
    expect(result.tables).toEqual(Array(14).fill(true));
    expect(result.bundled).toEqual([]);
    expect(result.pure).toBe(true);
  });
