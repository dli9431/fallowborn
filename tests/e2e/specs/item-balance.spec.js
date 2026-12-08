'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/items_late_antique.js', 'data/items_early_medieval.js',
  'data/items_high_medieval.js', 'data/markets.js', 'data/travel.js',
  'data/events_artifacts.js', 'data/counties.js', 'data/bookmarks.js',
  'data/bookmark_manifest.js', 'js/items.js', 'js/market.js', 'js/travel.js', 'js/actions.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

// Every case boots its own page, so the starting dates can share workers.
test.describe.configure({ mode:'parallel' });

const SLOTS = ['head', 'neck', 'body', 'waist', 'feet', 'hand', 'ring'];
const RARITIES = ['common', 'fine', 'famed'];
const ROLLS = 150;

/* One ordinary county for each start: the first of its candidates that has a
   town for its best market and is no trading entrepot. Where a date leaves all
   of them to villages, the nearest such town to the first candidate serves. */
const STARTS = {
  '451':['troyes', 'sens', 'auxerre', 'chartres'],
  '476':['verona', 'spoleto', 'lucca', 'salerno'],
  '493':['bourges', 'poitiers', 'auxerre', 'sens'],
  '568':['spoleto', 'verona', 'salerno', 'lucca'],
  '634':['homs', 'adana', 'hamadan', 'mosul'],
  '711':['merida', 'burgos', 'zamora', 'clermont'],
  '800':['metz', 'dijon', 'amiens', 'erfurt'],
  '867':['lincoln', 'leicester', 'gloucester', 'worcester'],
  '1066':['gloucester', 'lincoln', 'worcester', 'leicester'],
  '1096':['bourges', 'poitiers', 'limoges', 'troyes'],
  '1204':['amiens', 'caen', 'le_mans', 'dijon'],
  '1241':['erfurt', 'limoges', 'chernigov', 'krakow']
};
/* The great markets are always measured, with every fourth other county. */
const HUBS = ['constantinople', 'baghdad', 'cordoba', 'roma', 'fustat', 'damascus', 'london',
  'paris', 'venezia', 'novgorod'];

function measure(input) {
  return new Promise(function (resolve, reject) {
    // Hidden review dates are opened for this isolated page only.
    FBDATA.bookmarks[input.start].hidden = false;
    FB.activateBookmark(input.start, null, function (error) {
      if (error) { reject(error); return; }
      try {
        FB.game.pending = { bookmarkId:input.start, seed:'ITEM-BALANCE-' + input.start };
        if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
        FB.game.setPaused(true);
        const state = FB.state;
        const balance = FBDATA.balance;
        const all = Object.keys(FBDATA.items).filter(function (id) { return !FBDATA.items[id].eventOnly; });
        const ordinary = all.filter(function (id) { return FBDATA.items[id].unique === false; });
        const everyday = ordinary.filter(function (id) {
          return FBDATA.items[id].rarity === 'common' && !FBDATA.items[id].militaryMarket;
        });

        function entrepot(pid) {
          const row = FBDATA.marketEndowments.counties[pid];
          return !!row && (row.add || []).indexOf('luxury_entrepot') >= 0;
        }
        function ordinaryTown(pid) {
          return !!FB.world.byId[pid] && FB.countyMarketKind(state, pid) === 'town' && !entrepot(pid);
        }
        function nearestTown(from) {
          function distance(province) {
            return Math.pow(province.sx - from.sx, 2) + Math.pow(province.sy - from.sy, 2);
          }
          const near = FB.world.provs.filter(function (province) {
            return !province.wasteland && ordinaryTown(province.id);
          }).sort(function (a, b) { return distance(a) - distance(b) || (a.id < b.id ? -1 : 1); })[0];
          return near && near.id;
        }
        const county = input.candidates.find(ordinaryTown) ||
          nearestTown(FB.world.byId[input.candidates[0]]);
        if (!county) throw new Error('This date has no ordinary town.');
        state.player.provinceId = county;

        /* What a shop of this kind can draw from: its county's own goods and
           those trade brings. */
        function shopPool(pid, kind) {
          const local = [], away = [];
          ordinary.forEach(function (id) {
            (FB.itemAvailability(state, id, pid).ready ? local : away).push(id);
          });
          const imports = FB.itemImports(state, pid, kind, away);
          return { local:local, imports:imports, imported:Object.keys(imports) };
        }
        function tally(ids) {
          const out = {};
          input.slots.forEach(function (slot) {
            out[slot] = input.rarities.map(function (rarity) {
              return ids.filter(function (id) {
                return FBDATA.items[id].slot === slot && FBDATA.items[id].rarity === rarity;
              }).length;
            });
          });
          return out;
        }
        function rarityShare(ids, rarity) {
          if (!ids.length) return 0;
          return ids.filter(function (id) { return FBDATA.items[id].rarity === rarity; }).length / ids.length;
        }
        /* The expected share of one rarity on a stall, taking imports at the
           most the trade share allows. */
        function expectedShare(pool, rarity) {
          const total = pool.local.length + pool.imported.length;
          const from = total ? Math.min(balance.itemTradeShare, pool.imported.length / total) : 0;
          return (1 - from) * rarityShare(pool.local, rarity) + from * rarityShare(pool.imported, rarity);
        }

        /* Many restocks through the real seeded shop. */
        function roll(kind) {
          const offers = { common:0, fine:0, famed:0 };
          let total = 0, imported = 0, markup = 0, treasures = 0, cheapest = 0, withEveryday = 0;
          for (let i = 0; i < input.rolls; i++) {
            delete state.player.shopStock;
            delete state.player.shopStockHeld;
            const stock = FB.shopStock(state, county, kind);
            let low = Infinity, plain = false;
            stock.offers.forEach(function (offer) {
              const item = FB.resolveItem(state, offer.ref);
              total++;
              offers[item.def.rarity]++;
              low = Math.min(low, offer.price);
              if (everyday.indexOf(item.defId) >= 0) plain = true;
              if (!item.ordinary) treasures++;
              if (offer.from) imported++;
            });
            cheapest += low;
            if (plain) withEveryday++;
            stock.offers.forEach(function (offer) { delete state.itemInstances[offer.ref]; });
          }
          delete state.player.shopStock;
          return {
            offers:total / input.rolls,
            common:offers.common / total,
            fine:offers.fine / total,
            famed:offers.famed / total,
            imported:imported / total,
            treasureStocks:treasures / input.rolls,
            cheapestOffer:cheapest / input.rolls,
            everydayStocks:withEveryday / input.rolls
          };
        }

        const town = shopPool(county, 'town');
        const city = shopPool(county, 'city');
        function steps(pool) {
          const list = pool.imported.map(function (id) { return pool.imports[id].steps; });
          return {
            goods:list.length,
            mean:list.length ? list.reduce(function (a, b) { return a + b; }, 0) / list.length : 0,
            max:list.length ? Math.max.apply(null, list) : 0
          };
        }
        const peddler = Object.keys(FB.itemMarket(state, county, 'town', all));

        /* The cheapest plain everyday piece for each slot, at a stall. */
        const prices = {};
        let dearest = 0;
        input.slots.forEach(function (slot) {
          const asked = everyday.filter(function (id) {
            return FBDATA.items[id].slot === slot && town.local.indexOf(id) >= 0;
          }).map(function (id) { return FB.itemPriceAt(state, id, county); });
          prices[slot] = asked.length ? Math.min.apply(null, asked) : null;
          dearest = Math.max.apply(null, [dearest].concat(asked));
        });

        const markets = FB.world.provs.filter(function (province) {
          return !province.wasteland && FB.countyMarketKind(state, province.id);
        }).map(function (province) { return province.id; }).sort().filter(function (pid, index) {
          return index % 4 === 0 || input.hubs.indexOf(pid) >= 0;
        });
        const outnumbered = [];
        let lowest = { share:1, county:null };
        markets.forEach(function (pid) {
          const pool = shopPool(pid, FB.countyMarketKind(state, pid));
          const common = expectedShare(pool, 'common');
          if (common <= expectedShare(pool, 'fine') || common <= expectedShare(pool, 'famed')) {
            outnumbered.push(pid);
          }
          if (common < lowest.share) lowest = { share:common, county:pid };
        });

        const cities = FB.world.provs.filter(function (province) {
          return !province.wasteland && FB.countyMarketKind(state, province.id) === 'city';
        });
        const treasureIds = all.filter(function (id) { return !!FBDATA.items[id].treasure; });
        const onSale = treasureIds.filter(function (id) {
          return cities.some(function (province) { return FB.itemSoldAt(state, id, province.id, 'city'); });
        });
        const rumor = FBDATA.events.find(function (event) { return event.id === 'artifact_rumor'; });

        resolve({
          start:state.start.id,
          county:county,
          serfSeason:FB.serfHarvestQuote(state).gold,
          freeSeason:(balance.freeWage[0] + balance.freeWage[1]) / 2,
          town:{ local:tally(town.local), imported:tally(town.imported), trade:steps(town), rolls:roll('town') },
          city:{ local:tally(city.local), imported:tally(city.imported), trade:steps(city), rolls:roll('city') },
          peddler:tally(peddler),
          prices:prices,
          dearestEveryday:dearest,
          markets:{ measured:markets.length, outnumbered:outnumbered, lowest:lowest },
          treasures:{ cities:cities.length, onSale:onSale.length, chance:balance.itemTreasureChance },
          journey:[3, 6, 12].map(function (legs) { return FB.travelCost('buying_journey', legs, null); }),
          rumor:{ chance:rumor.trigger.chance, weight:rumor.weight, cooldown:rumor.cooldown },
          markup:balance.itemTradeMarkup
        });
      } catch (failure) { reject(failure); }
    });
  });
}

/* The handoff numbers, as plain lines in the run output. */
function report(result) {
  function percent(value) { return Math.round(value * 100) + '%'; }
  function slots(table) {
    return SLOTS.map(function (slot) { return slot + ' ' + table[slot].join('/'); }).join(', ');
  }
  function shop(kind) {
    const row = result[kind], rolls = row.rolls;
    return [
      '  ' + kind + ' local c/f/m: ' + slots(row.local),
      '  ' + kind + ' imported c/f/m: ' + slots(row.imported) + ' (goods ' + row.trade.goods +
        ', mean steps ' + row.trade.mean.toFixed(1) + ', max ' + row.trade.max + ')',
      '  ' + kind + ' offers ' + rolls.offers.toFixed(1) + ': common ' + percent(rolls.common) +
        ', fine ' + percent(rolls.fine) + ', famed ' + percent(rolls.famed) + ', imported ' +
        percent(rolls.imported) + ', treasure stocks ' + percent(rolls.treasureStocks) +
        ', stocks with everyday gear ' + percent(rolls.everydayStocks) +
        ', mean cheapest offer ' + rolls.cheapestOffer.toFixed(1)
    ];
  }
  return ['[item-balance ' + result.start + '] county ' + result.county]
    .concat(shop('town'), shop('city'), [
      '  peddler pool c/f/m: ' + slots(result.peddler),
      '  everyday cheapest by slot: ' + SLOTS.map(function (slot) {
        return slot + ' ' + result.prices[slot];
      }).join(', ') + '; dearest everyday ' + result.dearestEveryday + '; season income serf ' +
        result.serfSeason.toFixed(2) + ', freeholder ' + result.freeSeason,
      '  markets measured ' + result.markets.measured + ', lowest common share ' +
        percent(result.markets.lowest.share) + ' in ' + result.markets.lowest.county,
      '  treasures on sale ' + result.treasures.onSale + ' across ' + result.treasures.cities +
        ' cities, chance ' + result.treasures.chance + '; markup ' + result.markup +
        '; buying journey 3/6/12 legs ' + result.journey.join('/') + '; rumor chance ' +
        result.rumor.chance + ' weight ' + result.rumor.weight + ' cooldown ' + result.rumor.cooldown
    ]).join('\n');
}

Object.keys(STARTS).forEach(function (start) {
  test(start + ' keeps every slot, common offers first and everyday gear affordable',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      const result = await page.evaluate(measure,
        { start:start, candidates:STARTS[start], hubs:HUBS, slots:SLOTS, rarities:RARITIES, rolls:ROLLS });
      const text = report(result);
      console.log(text);
      await testInfo.attach('item-balance-' + start, { body:text, contentType:'text/plain' });

      expect(result.start).toBe(start);
      SLOTS.forEach(function (slot) {
        expect(result.town.local[slot][0], slot + ' common goods').toBeGreaterThan(0);
        expect(result.prices[slot], slot + ' everyday price').not.toBeNull();
        // About fifteen seasons of a serf's harvest, or nine of a freeholder's wage.
        expect(result.prices[slot], slot + ' everyday price').toBeLessThanOrEqual(30);
      });
      ['town', 'city'].forEach(function (kind) {
        const rolls = result[kind].rolls;
        expect(rolls.common, kind + ' common against fine').toBeGreaterThan(rolls.fine);
        expect(rolls.common, kind + ' common against famed').toBeGreaterThan(rolls.famed);
        // Nearly every stall of the season holds something ordinary folk use.
        expect(rolls.everydayStocks, kind + ' stocks with everyday gear').toBeGreaterThan(0.95);
      });
      expect(result.markets.measured).toBeGreaterThan(0);
      expect(result.markets.outnumbered).toEqual([]);
    });
});
