'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_west.js', 'data/map_data.js', 'data/markets.js', 'data/counties.js',
  'data/bookmarks.js', 'data/bookmark_manifest.js',
  'js/items.js', 'js/portrait.js', 'js/portrait_item_art.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { gameRoot } = require('../support/source-literals');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The West items this file adds: [id, a homeland county, first year, last
   year or null, a Christian county is required]. Later tasks may add more
   items to data/items_west.js; only these are checked here. */
const ITEMS = [
  ['angon', 'paris', 450, 700, false],
  ['claw_beaker', 'cologne', 450, 700, false],
  ['square_headed_brooch', 'canterbury', 480, 600, false],
  ['hanging_bowl', 'gwynedd', 450, 700, false],
  ['inlaid_plate_buckle', 'cologne', 600, 720, false],
  ['northern_drinking_horn', 'trondheim', 450, 1100, false],
  ['house_shrine', 'york', 650, 900, true],
  ['trefoil_brooch', 'trondheim', 850, 1000, false],
  ['twisted_neck_ring', 'trondheim', 850, 1050, false],
  ['long_seax', 'winchester', 850, 1050, false],
  ['spectacle_helmet', 'trondheim', 900, 1050, false],
  ['irish_axe', 'cork', 1100, null, false],
  ['welsh_elm_bow', 'gwynedd', 1150, null, false],
  ['azcona', 'burgos', 1200, null, false],
  ['canterbury_ampulla', 'canterbury', 1171, null, true],
  ['paternoster_beads', 'paris', 1250, null, true],
  ['maple_mazer', 'london', 1300, null, false],
  ['archaic_maiolica_jug', 'firenze', 1250, null, false],
  ['house_wedding_ring', 'mainz', 1300, null, false],
  ['festival_prayer_book', 'worms', 1250, null, false]
];
const IDS = ITEMS.map(function (row) { return row[0]; });
// Far from every West homeland and beyond any trade reach.
const AWAY = 'baghdad';

const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const SLOTS = ['head', 'neck', 'body', 'waist', 'feet', 'hand', 'ring'];

/* The kinds the built-in item painter draws, read from its branches. */
function builtInArtKinds() {
  const source = fs.readFileSync(path.join(gameRoot, 'js/portrait.js'), 'utf8');
  const from = source.indexOf('function drawItemArt(');
  const to = source.indexOf('PORTRAIT V2 START', from);
  expect(from).toBeGreaterThan(-1);
  expect(to).toBeGreaterThan(from);
  const kinds = source.slice(from, to).match(/kind === '[A-Za-z_]+'/g) || [];
  return Array.from(new Set(kinds.map(function (match) { return match.split('\'')[1]; })));
}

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

availabilityCase('West arms and jewellery of the fifth to eleventh centuries keep to home and years',
  ITEMS.slice(0, 11));
availabilityCase('West goods of the twelfth century and later keep to home and years',
  ITEMS.slice(11));

test('the West items keep the ordinary item rules, draw their own pictures and stay usable far from home',
  async function ({ page }, testInfo) {
    const builtIn = builtInArtKinds();
    await openStart(page, testInfo);
    const result = await page.evaluate(function (input) {
      const s = FB.state, faults = [];
      input.ids.forEach(function (id) {
        const def = FBDATA.items[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(!!def && FBDATA.items_west[id] === def, 'West file');
        if (!def) return;
        // Fine repeatable goods, so the everyday gear of every start is unchanged.
        need(def.rarity === 'fine' && def.unique === false, 'fine and repeatable');
        need(!def.eventOnly && !def.militaryMarket && !def.treasure && !def.artifact && !def.requiresTech, 'gate');
        need(Number.isInteger(def.yearMin), 'first year');
        need(def.eras === undefined, 'era used as a date');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points >= 0 && points <= 2, 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');
        need(Number.isInteger(def.value) && def.value > 0 && !!def.marketBasket, 'price and basket');
        // Plain short English with the typographic apostrophe and no em dash.
        need(!/[—']/.test(JSON.stringify([def.name, def.desc])), 'punctuation');
        need(input.builtIn.indexOf(def.art.kind) >= 0 ||
          !!(FB.portraitShapes && FB.portraitShapes.get('itemArt', def.art.kind)), 'art kind');
      });

      function picture(id) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        FB.paintItem(canvas, s, { defId:id, quality:'plain', visualSeed:7 });
        return canvas.toDataURL();
      }
      // Painting with the generic emblem in place of the kind gives another picture.
      const generic = input.ids.filter(function (id) {
        const def = FBDATA.items[id], art = def.art;
        const drawn = picture(id);
        def.art = Object.assign({}, art, { kind:'generic' });
        const plain = picture(id);
        def.art = art;
        return drawn === plain;
      });

      // Long after every last year and far from every home, owned pieces still work.
      s.date.year = 1500;
      const me = s.player.charId;
      const usable = input.ids.filter(function (id) {
        const def = FBDATA.items[id];
        const slot = def.slot === 'hand' ? 'rightHand' : def.slot;
        const ref = FB.grantItem(s, id);
        const worn = !!ref && FB.equipItem(s, me, slot, ref).ok;
        if (worn) FB.unequipItem(s, me, slot);
        return !(worn && FB.sellItem(s, ref) && !FB.itemSoldAt(s, id, input.away, 'city'));
      });
      return { faults:faults, generic:generic, unusable:usable, catalogue:FB.validateItemPresentation() };
    }, { ids:IDS, builtIn:builtIn, away:AWAY });

    expect(result).toEqual({ faults:[], generic:[], unusable:[], catalogue:[] });
    expect(IDS.length).toBeLessThanOrEqual(20);
  });

STARTS.forEach(function (start) {
  test(start + ' still has plain everyday gear for every slot in every county', async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      return new Promise(function (resolve, reject) {
        // Hidden review dates are opened for this isolated page only.
        FBDATA.bookmarks[input.start].hidden = false;
        FB.activateBookmark(input.start, null, function (error) {
          if (error) { reject(error); return; }
          try {
            FB.game.pending = { bookmarkId:input.start, seed:'ITEMS-WEST-' + input.start };
            if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
            FB.game.setPaused(true);
            const s = FB.state;
            const everyday = Object.keys(FBDATA.items).filter(function (id) {
              const def = FBDATA.items[id];
              return def.rarity === 'common' && def.unique === false && !def.militaryMarket && !def.eventOnly;
            });
            const missing = [];
            FB.world.provs.forEach(function (province) {
              if (province.wasteland) return;
              input.slots.forEach(function (slot) {
                const kept = everyday.some(function (id) {
                  return FBDATA.items[id].slot === slot && FB.itemAvailability(s, id, province.id).ready;
                });
                if (!kept && missing.length < 10) missing.push(slot + ' in ' + province.id);
              });
            });
            resolve({
              start:s.start.id,
              year:s.date.year,
              west:input.ids.filter(function (id) { return everyday.indexOf(id) >= 0; }),
              missing:missing
            });
          } catch (failure) { reject(failure); }
        });
      });
    }, { start:start, slots:SLOTS, ids:IDS });

    expect(result.start).toBe(start);
    expect(result.year).toBe(Number(start));
    expect(result.west).toEqual([]);
    expect(result.missing).toEqual([]);
  });
});
