'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_east.js', 'data/map_data.js', 'data/markets.js', 'data/counties.js',
  'data/cultures.js', 'data/technology.js', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'js/items.js', 'js/technology.js', 'js/portrait.js', 'js/portrait_item_art.js',
  'data/figure_kinds.js', 'js/portrait_cloaks.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The items this file adds, and no others: later regional tasks add their own. */
const ITEMS = [
  'byzantine_marriage_ring', 'byzantine_iron_mace', 'byzantine_composite_bow',
  'armenian_red_cloak', 'georgian_silver_icon', 'slavic_temple_rings', 'slavic_lunnitsa',
  'rus_pointed_helmet', 'khazar_battle_axe', 'birch_bark_quiver', 'magyar_braid_discs',
  'baltic_neck_ring', 'finnic_penannular_brooch', 'finnic_duck_pendant',
  'etchmiadzin_gospels', 'khakhuli_triptych'
];
const TREASURES = ['etchmiadzin_gospels', 'khakhuli_triptych'];
/* The East cloaks, gloves, garments and armour added to the same file
   later (d1e85a02); their own spec covers their contract, and this list
   keeps the file's whole list exact. */
const EAST_DRESS = [
  'byzantine_chlamys_tablion', 'byzantine_sagion', 'georgian_court_mantle', 'rus_korzno',
  'rus_sable_mantle', 'steppe_felt_cloak', 'baltic_spiral_mantle', 'byzantine_manikellia',
  'steppe_falconer_glove', 'northern_fur_mittens', 'byzantine_skaramangion', 'byzantine_divitision',
  'steppe_kaftan', 'khazar_silk_kaftan', 'rus_kaftan', 'slavic_embroidered_shirt',
  'georgian_court_gown', 'finnic_wool_dress', 'byzantine_kavadion', 'byzantine_lorikion',
  'byzantine_klibanion', 'caucasian_mail_coat', 'steppe_lamellar_coat', 'slavic_scale_shirt',
  'rus_mail_shirt'
];

/* [item, homeland county in 867, county of another people, first year, last
   year or null]. The 867 county table gives each homeland county its people
   and faith. */
const HOMES = [
  ['byzantine_marriage_ring', 'constantinople', 'kiev', 550, 700],
  ['byzantine_iron_mace', 'constantinople', 'kiev', 950, 1250],
  ['byzantine_composite_bow', 'constantinople', 'kiev', 550, null],
  ['armenian_red_cloak', 'dvin', 'tbilisi', 750, 1250],
  ['georgian_silver_icon', 'tbilisi', 'dvin', 950, 1250],
  ['slavic_temple_rings', 'kiev', 'constantinople', 900, 1250],
  ['slavic_lunnitsa', 'kiev', 'constantinople', 900, 1250],
  ['rus_pointed_helmet', 'kiev', 'praha', 950, 1250],
  ['khazar_battle_axe', 'sarkel', 'kiev', 700, 1000],
  ['birch_bark_quiver', 'etelkoz', 'kiev', 700, 1250],
  ['magyar_braid_discs', 'etelkoz', 'sarkel', 895, 1000],
  ['baltic_neck_ring', 'riga', 'turku', 600, 1300],
  ['finnic_penannular_brooch', 'turku', 'riga', 800, 1300],
  ['finnic_duck_pendant', 'turku', 'riga', 950, 1250],
  ['etchmiadzin_gospels', 'ani', 'constantinople', 989, null],
  ['khakhuli_triptych', 'tbilisi', 'ani', 1125, null]
];

/* The equipment slots the catalogue authors. */
const SLOTS = ['head', 'neck', 'cloak', 'body', 'waist', 'feet', 'hand', 'ring'];

async function openStart(page, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () { FB.game.setPaused(true); });
}

async function observe(page, start) {
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      // Hidden review dates are opened for this isolated page only.
      FBDATA.bookmarks[id].hidden = false;
      FB.activateBookmark(id, null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { bookmarkId:id, seed:'ITEMS-EAST-' + id };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  }, start);
}

test('each East item reaches homeland shops, peddlers and loot in its years and nowhere before',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    const result = await page.evaluate(function (rows) {
      const s = FB.state;
      const opening = s.date.year;
      // The bow is made only where the county's realm knows the craft.
      const byzantium = FB.settlementCountyHolder(s, 'constantinople') || s.owner.constantinople;
      const record = FB.realmTechRecord(s, byzantium);
      if (record.completed.indexOf('composite_bow') < 0) record.completed.push('composite_bow');

      function shops(id, pid) {
        return [FB.itemSoldAt(s, id, pid, 'city'), FB.itemSoldAt(s, id, pid, 'town')];
      }
      // A peddler's pack holds what the county makes and what trade brings it.
      function peddler(id, pid) {
        const goods = FB.itemMarket(s, pid, 'town', [id]);
        return Object.prototype.hasOwnProperty.call(goods, id) ? goods[id] === null ? 'made' : 'traded' : 'none';
      }
      // A find comes from what the county makes, here from a one-item catalogue.
      function loot(id, pid) {
        const all = FBDATA.items, one = {};
        one[id] = all[id];
        FBDATA.items = one;
        try { return !!FB.lootItem(s, all[id].rarity, 'spoils', pid); }
        finally { FBDATA.items = all; }
      }
      function at(year, fn) {
        s.date.year = year;
        try { return fn(); } finally { s.date.year = opening; }
      }
      const out = rows.map(function (row) {
        const id = row[0], home = row[1], away = row[2], first = row[3], last = row[4];
        const early = at(first - 1, function () {
          return { shops:shops(id, home), peddler:peddler(id, home), loot:loot(id, home) };
        });
        const elsewhere = at(first, function () {
          return { shops:shops(id, away), loot:loot(id, away) };
        });
        const late = last === null ? null : at(last + 1, function () {
          return { shops:shops(id, home), peddler:peddler(id, home), loot:loot(id, home) };
        });
        const inYears = at(first, function () {
          return { shops:shops(id, home), peddler:peddler(id, home), loot:loot(id, home) };
        });
        return {
          id:id, home:FB.countyCulture(s, home), away:FB.countyCulture(s, away),
          early:early, elsewhere:elsewhere, late:late, inYears:inYears
        };
      });
      // The bow keeps to its craft: without it Constantinople does not make one.
      const bow = at(1000, function () {
        record.completed = record.completed.filter(function (known) { return known !== 'composite_bow'; });
        const locked = FB.itemSoldAt(s, 'byzantine_composite_bow', 'constantinople', 'city');
        record.completed.push('composite_bow');
        return [locked, FB.itemSoldAt(s, 'byzantine_composite_bow', 'constantinople', 'city')];
      });
      // Faith limits follow the county's people.
      function underFaith(id, pid, year, faith) {
        const identity = s.population.counties[pid].identity, kept = identity.religion;
        return at(year, function () {
          identity.religion = faith;
          try { return FB.itemSoldAt(s, id, pid, 'city'); } finally { identity.religion = kept; }
        });
      }
      return {
        rows:out, bow:bow,
        faith:[
          underFaith('georgian_silver_icon', 'tbilisi', 1000, 'sunni'),
          underFaith('byzantine_marriage_ring', 'constantinople', 600, 'sunni'),
          underFaith('etchmiadzin_gospels', 'ani', 1000, 'sunni')
        ]
      };
    }, HOMES);

    const cultures = {
      constantinople:'greek', kiev:'slavic', dvin:'armenian', tbilisi:'georgian', praha:'slavic',
      sarkel:'khazar', etelkoz:'magyar', riga:'baltic', turku:'finnic', ani:'armenian'
    };
    expect(result.rows).toEqual(HOMES.map(function (row) {
      const treasure = TREASURES.indexOf(row[0]) >= 0;
      const gone = { shops:[false, false], peddler:'none', loot:false };
      return {
        id:row[0], home:cultures[row[1]], away:cultures[row[2]],
        early:gone,
        elsewhere:{ shops:[false, false], loot:false },
        late:row[4] === null ? null : gone,
        // A treasure is sold only by a city and never carried by peddlers.
        inYears:{ shops:[true, !treasure], peddler:treasure ? 'none' : 'made', loot:true }
      };
    }));
    expect(result.bow).toEqual([false, true]);
    expect(result.faith).toEqual([false, false, false]);
    expect(HOMES.map(function (row) { return row[0]; })).toEqual(ITEMS);
  });

test('the East items follow the item contract and keep everyday gear unchanged',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    const result = await page.evaluate(function (input) {
      const s = FB.state, faults = [];
      input.items.forEach(function (id) {
        const def = FBDATA.items[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(!!def && FBDATA.items_east[id] === def, 'joined from the East file');
        if (!def) return;
        // Common pieces are military gear, so the everyday pool is unchanged.
        need(def.rarity !== 'common' || def.militaryMarket === true, 'not everyday gear');
        need(!def.eventOnly && !def.artifact && def.rarity !== 'legendary', 'ordinary source');
        need(input.slots.indexOf(def.slot) >= 0, 'slot');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points <= { common:1, fine:2, famed:3 }[def.rarity], 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');
        need(def.unique === (input.treasures.indexOf(id) >= 0), 'unique only for treasures');
        need(!def.treasure === (input.treasures.indexOf(id) < 0), 'treasure scope');
        need(def.yearMin !== undefined || (def.madeIn || []).every(function (way) {
          return way.applicability && way.applicability.yearMin !== undefined;
        }), 'first year');
        need(!!def.marketBasket && Object.keys(def.marketBasket).length > 0, 'market basket');
        need(!/[—']/.test(JSON.stringify([def.name, def.desc])), 'punctuation');
      });
      const everyday = Object.keys(FBDATA.items).filter(function (id) {
        const def = FBDATA.items[id];
        return def.rarity === 'common' && def.unique === false && !def.militaryMarket && !def.eventOnly;
      });
      const uncovered = input.slots.filter(function (slot) {
        return !FB.world.provs.every(function (province) {
          return province.wasteland || everyday.some(function (id) {
            return FBDATA.items[id].slot === slot && FB.itemAvailability(s, id, province.id).ready;
          });
        });
      });
      // Each piece paints its own kind, not the generic emblem.
      function picture(id, art) {
        const def = FBDATA.items[id], kept = def.art;
        def.art = art || kept;
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 96;
          canvas.height = 96;
          FB.paintItem(canvas, s, { defId:id, quality:'plain', visualSeed:7 });
          return canvas.toDataURL();
        } finally { def.art = kept; }
      }
      /* A cloak names a declared cloak kind, which has no item-card painter:
         the figure's cloak table draws it on the wearer instead. */
      function cloakKind(id) {
        const record = FB.figureKinds.get(FBDATA.items[id].art.kind);
        return !!record && record.slot === 'cloak';
      }
      const generic = input.items.filter(function (id) {
        if (cloakKind(id)) return false;
        const art = FBDATA.items[id].art;
        return picture(id) === picture(id, Object.assign({}, art, { kind:'generic' }));
      });
      const cloaks = input.items.filter(cloakKind).map(function (id) {
        const def = FBDATA.items[id];
        return [id, def.slot, !!FB.portraitShapes.figure.get('cloak', def.art.kind)];
      });
      const review = FBDATA.techImpactReviews.features.equipment_byzantine_composite_bow;
      return {
        ids:Object.keys(FBDATA.items_east).sort(),
        faults:faults,
        validation:FB.validateItemPresentation().filter(function (message) {
          return input.items.some(function (id) { return message.indexOf(id) >= 0; });
        }),
        uncovered:uncovered,
        generic:generic,
        cloaks:cloaks,
        review:review && [review.mode, review.tech]
      };
    }, { items:ITEMS, treasures:TREASURES, slots:SLOTS });

    expect(result.ids).toEqual(ITEMS.concat(EAST_DRESS).sort());
    expect(result.faults).toEqual([]);
    expect(result.validation).toEqual([]);
    expect(result.uncovered).toEqual([]);
    expect(result.generic).toEqual([]);
    expect(result.cloaks).toEqual([['armenian_red_cloak', 'cloak', true]]);
    expect(result.review).toEqual(['hard', ['composite_bow']]);
  });

['451', '1241'].forEach(function (start) {
  test(start + ' accepts the East items and keeps everyday gear for every slot in every county',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      await observe(page, start);
      const result = await page.evaluate(function (input) {
        const s = FB.state;
        const everyday = Object.keys(FBDATA.items).filter(function (id) {
          const def = FBDATA.items[id];
          return def.rarity === 'common' && def.unique === false && !def.militaryMarket && !def.eventOnly;
        });
        const uncovered = input.slots.filter(function (slot) {
          return !FB.world.provs.every(function (province) {
            return province.wasteland || everyday.some(function (id) {
              return FBDATA.items[id].slot === slot && FB.itemAvailability(s, id, province.id).ready;
            });
          });
        });
        // Where the opening day offers an East piece, it is made by its own people.
        const sold = {};
        input.items.forEach(function (id) {
          sold[id] = FB.world.provs.filter(function (province) {
            return !province.wasteland && FB.itemSoldAt(s, id, province.id, 'city');
          }).length;
        });
        return {
          start:s.start.id, year:s.date.year,
          joined:input.items.every(function (id) { return FBDATA.items[id] === FBDATA.items_east[id]; }),
          // A scope naming a culture this start lacks would reject the start.
          validation:FB.validateItemPresentation().filter(function (message) {
            return input.items.some(function (id) { return message.indexOf(id) >= 0; });
          }),
          uncovered:uncovered,
          sold:sold
        };
      }, { items:ITEMS, slots:SLOTS });

      expect(result.start).toBe(start);
      expect(result.joined).toBe(true);
      expect(result.validation).toEqual([]);
      expect(result.uncovered).toEqual([]);
      // In 451 no East piece is made yet; the marriage ring and the bow start in 550.
      if (start === '451') {
        expect(Object.keys(result.sold).filter(function (id) { return result.sold[id] > 0; })).toEqual([]);
      } else {
        // 1241 is past the last year of the axe and the braid discs.
        expect(result.sold.khazar_battle_axe).toBe(0);
        expect(result.sold.magyar_braid_discs).toBe(0);
        expect(result.sold.byzantine_marriage_ring).toBe(0);
      }
    });
});
