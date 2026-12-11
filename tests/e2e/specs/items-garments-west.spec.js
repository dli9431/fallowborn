'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_west.js', 'data/item_art_west.js', 'data/figure_kinds.js', 'data/map_data.js',
  'data/markets.js', 'data/counties.js', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'js/items.js', 'js/portrait.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The West cloaks, gloves, garments and armour this file covers: [id, a
   homeland county, first year, last year or null, a Christian county is
   required]. Later tasks may add more items to data/items_west.js; only
   these are checked here. */
const CLOAKS = [
  ['military_sagum', 'paris', 400, 650, false],
  ['tablion_mantle', 'firenze', 480, 800, false],
  ['frisian_cloak', 'paris', 750, 1000, false],
  ['ring_brooch_cloak', 'trondheim', 800, 1100, false],
  ['gaelic_brat', 'cork', 600, 1250, false],
  ['semicircular_mantle', 'london', 1000, 1250, false],
  ['vair_lined_mantle', 'paris', 1150, null, false],
  ['gugel', 'paris', 1300, null, false],
  ['pilgrim_cloak', 'paris', 1050, null, true]
];
const GLOVES = [
  ['falconers_glove', 'winchester', 750, null, false],
  ['liturgical_gloves', 'paris', 1000, null, true],
  ['needle_bound_mittens', 'trondheim', 800, null, false],
  ['mail_mittens', 'paris', 1150, null, false],
  ['kid_gloves', 'london', 1100, null, false],
  ['plate_gauntlets', 'paris', 1330, null, false]
];
const GARMENTS = [
  ['palermo_robe_of_honour', 'firenze', 1130, 1300, false],
  ['bliaut', 'paris', 1100, 1220, false],
  ['cotehardie', 'london', 1330, null, false],
  ['apron_dress', 'trondheim', 800, 1050, false],
  ['birka_caftan', 'trondheim', 900, 1050, false],
  ['houppelande', 'paris', 1380, null, false],
  ['pourpoint', 'london', 1340, null, false],
  ['jupon', 'london', 1340, 1420, false]
];
const ARMOUR = [
  ['late_roman_scale', 'firenze', 400, 700, false],
  ['short_byrnie', 'trondheim', 700, null, false],
  ['coat_of_plates', 'paris', 1280, null, false],
  ['plate_cuirass', 'london', 1380, null, false]
];
const ALL = CLOAKS.concat(GLOVES, GARMENTS, ARMOUR);
const IDS = ALL.map(function (row) { return row[0]; });

/* The figure kind each item names, and the slot its kind is declared for. */
const KINDS = {
  military_sagum:['pinnedCloak', 'cloak'], tablion_mantle:['tablionCloak', 'cloak'],
  frisian_cloak:['pinnedCloak', 'cloak'], ring_brooch_cloak:['pinnedCloak', 'cloak'],
  gaelic_brat:['semicircularCloak', 'cloak'], semicircular_mantle:['semicircularCloak', 'cloak'],
  vair_lined_mantle:['furMantle', 'cloak'], gugel:['cape', 'cloak'],
  pilgrim_cloak:['hoodedCloak', 'cloak'],
  falconers_glove:['hawkingGlove', 'gloves'], liturgical_gloves:['gloves', 'gloves'],
  needle_bound_mittens:['mittens', 'gloves'], mail_mittens:['mailMittens', 'gloves'],
  kid_gloves:['gloves', 'gloves'], plate_gauntlets:['gauntlets', 'gloves'],
  palermo_robe_of_honour:['robeOfHonour', 'body'], bliaut:['gown', 'body'],
  cotehardie:['gown', 'body'], apron_dress:['gown', 'body'], birka_caftan:['coat', 'body'],
  houppelande:['robe', 'body'], pourpoint:['paddedJack', 'body'], jupon:['surcoat', 'body'],
  late_roman_scale:['scale', 'body'], short_byrnie:['mail', 'body'],
  coat_of_plates:['brigandine', 'body'], plate_cuirass:['plate', 'body']
};
// Far from every West homeland and beyond any trade reach.
const AWAY = 'baghdad';

/* Opens the 867 start and leaves window.WEST helpers that each look at a
   catalogue holding only the one item asked about. */
async function openStart(page, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    function alone(id, read) {
      const all = FBDATA.items, one = {};
      one[id] = all[id];
      FBDATA.items = one;
      try { return read(); } finally { FBDATA.items = all; }
    }
    function defOf(s, ref) { return ref ? FB.resolveItem(s, ref).defId : null; }
    window.WEST = {
      // the ids a fresh town stall in pid offers
      stock:function (pid, id) {
        const s = FB.state;
        delete s.player.shopStock;
        delete s.player.shopStockHeld;
        return alone(id, function () {
          return FB.shopStock(s, pid, 'town').offers.map(function (offer) {
            return FB.resolveItem(s, offer.ref).defId;
          });
        });
      },
      // what a won battle in pid, or a find in its earth, turns up
      loot:function (pid, id, source) {
        const s = FB.state;
        return alone(id, function () { return defOf(s, FB.lootItem(s, 'fine', source, pid)); });
      },
      // what a peddler offers the household while it stays in pid
      peddler:function (pid, id) {
        const s = FB.state;
        s.player.provinceId = pid;
        return alone(id, function () {
          const offered = defOf(s, FB.offerItem(s, false));
          FB.clearItemOffer(s);
          return offered;
        });
      }
    };
  });
}

/* Each item is sold, peddled and found in its homeland from its first year,
   in no county of the world the year before, and never far from home. */
function availabilityCase(title, rows) {
  test(title, async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    const result = await page.evaluate(function (input) {
      const s = FB.state, W = window.WEST;
      const counties = FB.world.provs.filter(function (province) { return !province.wasteland; });
      return input.rows.map(function (row) {
        const id = row[0], home = row[1], first = row[2], last = row[3];
        s.date.year = first - 1;
        const before = {
          anywhere:counties.filter(function (province) {
            return FB.itemAvailability(s, id, province.id).ready;
          }).length,
          city:FB.itemSoldAt(s, id, home, 'city'),
          stock:W.stock(home, id),
          spoils:W.loot(home, id, 'spoils'),
          earth:W.loot(home, id, 'earth'),
          peddler:W.peddler(home, id)
        };
        s.date.year = first;
        const home1 = {
          city:FB.itemSoldAt(s, id, home, 'city'),
          town:FB.itemSoldAt(s, id, home, 'town'),
          stock:W.stock(home, id),
          spoils:W.loot(home, id, 'spoils'),
          peddler:W.peddler(home, id)
        };
        const away = {
          code:FB.itemAvailability(s, id, input.away).code,
          stock:W.stock(input.away, id),
          spoils:W.loot(input.away, id, 'spoils'),
          peddler:W.peddler(input.away, id)
        };
        let end = null;
        if (last !== null) {
          s.date.year = last;
          end = [FB.itemAvailability(s, id, home).code];
          s.date.year = last + 1;
          end.push(FB.itemAvailability(s, id, home).code);
        }
        let faith = null;
        if (row[4]) {
          // A faith limit follows the county's people, not its name.
          s.date.year = first;
          const identity = s.population.counties[home].identity, kept = identity.religion;
          identity.religion = 'sunni';
          faith = FB.itemSoldAt(s, id, home, 'city');
          identity.religion = kept;
        }
        return { id:id, before:before, home:home1, away:away, end:end, faith:faith };
      });
    }, { rows:rows, away:AWAY });

    // Far away the item is refused for its place, never for its date.
    result.forEach(function (seen) {
      expect(['cultures', 'countyIds'], seen.id).toContain(seen.away.code);
      delete seen.away.code;
    });
    expect(result).toEqual(rows.map(function (row) {
      const id = row[0];
      return {
        id:id,
        before:{ anywhere:0, city:false, stock:[], spoils:null, earth:null, peddler:null },
        home:{ city:true, town:true, stock:[id], spoils:id, peddler:id },
        away:{ stock:[], spoils:null, peddler:null },
        end:row[3] === null ? null : ['', 'yearMax'],
        faith:row[4] ? false : null
      };
    }));
  });
}

availabilityCase('West cloaks and mantles keep to home and years', CLOAKS);
availabilityCase('West gloves and gauntlets keep to home and years', GLOVES);
availabilityCase('West garments keep to home and years', GARMENTS);
availabilityCase('West armour keeps to home and years', ARMOUR);

test('each new West item validates, names its declared kind and equips into its slot',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    const result = await page.evaluate(function (input) {
      const s = FB.state, faults = [], me = s.player.charId;
      const catalogue = FB.validateItemPresentation();

      input.ids.forEach(function (id) {
        const def = FBDATA.items[id], want = input.kinds[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(!!def && FBDATA.items_west[id] === def, 'West file');
        if (!def) return;

        // A fine repeatable good with its own first year, so everyday gear is unchanged.
        need(def.rarity === 'fine' && def.unique === false, 'fine and repeatable');
        need(!def.eventOnly && !def.militaryMarket && !def.treasure && !def.artifact && !def.requiresTech, 'gate');
        need(Number.isInteger(def.yearMin), 'first year');
        need(def.eras === undefined, 'era used as a date');
        need(Array.isArray(def.cultures) && def.cultures.length > 0, 'homeland cultures');
        need(Number.isInteger(def.value) && def.value > 0 && !!def.marketBasket, 'price and basket');

        // Effects stay in today's ranges for a fine item.
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points >= 0 && points <= 2, 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');

        // Plain short English with the typographic apostrophe and no em dash.
        need(!/[—']/.test(JSON.stringify([def.name, def.desc])), 'punctuation');
        need(typeof def.desc === 'string' && def.desc.length > 20 && def.desc.length <= 240, 'description length');

        // It validates, in the slot its kind is declared for.
        need(FB.itemPresentationFault(def) === null, 'presentation');
        need(FB.itemSlotFault(def) === null, 'slot fault');
        need(def.slot === want[1], 'slot ' + def.slot);
        need(def.art.kind === want[0], 'art kind ' + def.art.kind);
        const record = FB.figureKinds.get(def.art.kind);
        need(!!record && record.slot === want[1], 'declared slot');
        if (want[1] === 'cloak') need(record && record.layer === 'cloak', 'cloak layer');
        if (want[1] === 'gloves') need(record && record.layer === 'gloves', 'gloves layer');
        if (want[1] === 'body') need(record && ['under', 'body', 'over'].indexOf(record.layer) >= 0, 'body layer');

        // It resolves to its declared kind as an owned piece and equips into its slot.
        s.date.year = 1500;
        const ref = FB.grantItem(s, id);
        need(!!ref, 'grant');
        if (!ref) return;
        const resolved = FB.resolveItem(s, ref);
        need(resolved.defId === id && resolved.slot === want[1] && resolved.art.kind === want[0], 'resolved kind');
        const wrong = want[1] === 'feet' ? 'neck' : 'feet';
        need(!FB.equipItem(s, me, wrong, ref).ok, 'refused in the ' + wrong + ' slot');
        const worn = FB.equipItem(s, me, want[1], ref);
        need(worn.ok === true, 'equips');
        const loadout = s.player.loadouts && s.player.loadouts[me];
        need(!!loadout && !!loadout[want[1]], 'loadout slot');
        FB.unequipItem(s, me, want[1]);

        // Painting its card never throws, and it can be sold anywhere.
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        try { FB.paintItem(canvas, s, { defId:id, quality:'plain', visualSeed:7 }); } catch (failure) {
          need(false, 'card painting ' + failure.message);
        }
        need(FB.sellItem(s, ref) === true, 'sells');
      });
      return { faults:faults, catalogue:catalogue };
    }, { ids:IDS, kinds:KINDS });

    expect(result).toEqual({ faults:[], catalogue:[] });
    expect(IDS.length).toBe(27);
  });

['451', '476', '1066', '1241'].forEach(function (start) {
  test(start + ' still validates with the new West items and keeps them out of everyday gear',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      const result = await page.evaluate(function (input) {
        return new Promise(function (resolve, reject) {
          // Hidden review dates are opened for this isolated page only.
          FBDATA.bookmarks[input.start].hidden = false;
          FB.activateBookmark(input.start, null, function (error) {
            if (error) { reject(error); return; }
            try {
              FB.game.pending = { bookmarkId:input.start, seed:'ITEMS-GARMENTS-WEST-' + input.start };
              if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
              FB.game.setPaused(true);
              const s = FB.state;
              const everyday = input.ids.filter(function (id) {
                const def = FBDATA.items[id];
                return def.rarity === 'common' || def.militaryMarket || def.eventOnly;
              });
              resolve({
                start:s.start.id,
                year:s.date.year,
                present:input.ids.filter(function (id) { return !!FBDATA.items[id]; }).length,
                everyday:everyday,
                catalogue:FB.validateItemPresentation()
              });
            } catch (failure) { reject(failure); }
          });
        });
      }, { start:start, ids:IDS });

      expect(result).toEqual({ start:start, year:Number(start), present:27, everyday:[], catalogue:[] });
    });
});
