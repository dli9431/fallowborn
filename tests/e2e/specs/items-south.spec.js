'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_south.js', 'data/map_data.js', 'data/markets.js', 'data/counties.js',
  'data/cultures.js', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'data/bookmark_634.js', 'js/items.js', 'js/portrait.js', 'js/portrait_item_art.js',
  'data/figure_kinds.js', 'js/portrait_cloaks.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The South pieces this file adds. Other tasks may add more to the table. */
const IDS = [
  'yemeni_sword', 'maghrebi_hide_shield', 'highland_hide_shield', 'tiraz_robe',
  'berber_burnous', 'prayer_beads', 'fatimid_crescent_pendant', 'bronze_neck_cross',
  'lion_incense_burner', 'nishapur_inscribed_bowl', 'nubian_painted_bowl'
];
const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const SLOTS = ['head', 'neck', 'cloak', 'body', 'waist', 'feet', 'hand', 'ring'];

/* Leaves window.SOUTH with the three ways a fresh piece reaches the player:
   a town stall, a find and a peddler. Each runs with only one item in the
   catalogue and returns its id, or nothing. */
async function installSources(page) {
  await page.evaluate(function () {
    function alone(id, run) {
      const all = FBDATA.items, one = {};
      one[id] = all[id];
      FBDATA.items = one;
      try { return run(FB.state); } finally { FBDATA.items = all; }
    }
    window.SOUTH = {
      stock:function (pid, id) {
        return alone(id, function (s) {
          delete s.player.shopStock;
          delete s.player.shopStockHeld;
          return FB.shopStock(s, pid, 'town').offers.map(function (offer) {
            return FB.resolveItem(s, offer.ref).defId;
          });
        });
      },
      loot:function (pid, id) {
        return alone(id, function (s) {
          const ref = FB.lootItem(s, 'fine', 'plunder', pid);
          return ref ? FB.resolveItem(s, ref).defId : null;
        });
      },
      peddle:function (pid, id) {
        const location = FB.travelLocation;
        FB.travelLocation = function () { return FB.world.byId[pid]; };
        try {
          return alone(id, function (s) {
            FB.clearItemOffer(s);
            s.eventQueue.length = 0;
            const ref = FB.offerItem(s, false);
            const out = ref ? FB.resolveItem(s, ref).defId : null;
            FB.clearItemOffer(s);
            s.eventQueue.length = 0;
            return out;
          });
        } finally { FB.travelLocation = location; }
      },
      /* Stall, find and peddler at pid in year. */
      all:function (pid, id, year) {
        FB.state.date.year = year;
        return [window.SOUTH.stock(pid, id), window.SOUTH.loot(pid, id), window.SOUTH.peddle(pid, id)];
      }
    };
  });
}

async function observe(page, start) {
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      // Hidden review dates are opened for this isolated page only.
      FBDATA.bookmarks[id].hidden = false;
      FB.activateBookmark(id, null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { bookmarkId:id, seed:'ITEMS-SOUTH-' + id };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  }, start);
}

/* [item, home county in 867, a year it is made there, a year it is not made
   there or null, a county elsewhere and why it does not make the item] */
const HOMES = [
  ['yemeni_sword', 'sanaa', 867, 1001, 'damascus', 'kingdoms'],
  ['maghrebi_hide_shield', 'fes', 1050, 1049, 'cordoba', 'cultures'],
  ['highland_hide_shield', 'axum', 867, null, 'dongola', 'cultures'],
  ['tiraz_robe', 'baghdad', 867, 699, 'dongola', 'cultures'],
  ['berber_burnous', 'kairouan', 867, null, 'cordoba', 'cultures'],
  ['prayer_beads', 'isfahan', 867, 849, 'axum', 'cultures'],
  ['fatimid_crescent_pendant', 'fustat', 969, 968, 'baghdad', 'kingdoms'],
  ['lion_incense_burner', 'isfahan', 1040, 1039, 'baghdad', 'cultures'],
  ['nishapur_inscribed_bowl', 'nishapur', 900, 899, 'isfahan', 'kingdoms'],
  ['nubian_painted_bowl', 'dongola', 867, 799, 'axum', 'cultures']
];

/* [item, home county, first year, last year]; null where there is no limit. */
const WINDOWS = [
  ['yemeni_sword', 'sanaa', null, 1000],
  ['maghrebi_hide_shield', 'fes', 1050, null],
  ['tiraz_robe', 'baghdad', 700, 1200],
  ['prayer_beads', 'isfahan', 850, null],
  ['fatimid_crescent_pendant', 'fustat', 969, 1171],
  ['lion_incense_burner', 'isfahan', 1040, 1250],
  ['nishapur_inscribed_bowl', 'nishapur', 900, 1050],
  ['nubian_painted_bowl', 'dongola', 800, 1200]
];

test('867 homelands stock, yield and peddle their own South pieces in their years only',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.setPaused(true); });
    await installSources(page);
    const result = await page.evaluate(function (input) {
      const s = FB.state, opening = s.date.year;
      const people = {};
      input.homes.forEach(function (row) {
        people[row[1]] = FB.countyCulture(s, row[1]);
      });
      const homes = input.homes.map(function (row) {
        const id = row[0], home = row[1];
        const out = {
          id:id,
          home:window.SOUTH.all(home, id, row[2]),
          london:window.SOUTH.all('london', id, row[2]),
          away:FB.itemAvailability(s, id, row[4]).code
        };
        out.closed = row[3] === null ? null : window.SOUTH.all(home, id, row[3]);
        return out;
      });
      function code(id, pid, year) {
        if (year === null) return null;
        s.date.year = year;
        return FB.itemAvailability(s, id, pid).code;
      }
      const windows = input.windows.map(function (row) {
        const first = row[2], last = row[3];
        return [row[0],
          code(row[0], row[1], first === null ? null : first - 1), code(row[0], row[1], first),
          code(row[0], row[1], last), code(row[0], row[1], last === null ? null : last + 1)];
      });
      // A faith limit follows the county's people.
      function underFaith(id, pid) {
        const identity = s.population.counties[pid].identity, kept = identity.religion;
        s.date.year = 900;
        const before = FB.itemAvailability(s, id, pid).code;
        identity.religion = 'zoroastrian';
        const after = FB.itemAvailability(s, id, pid).code;
        identity.religion = kept;
        return [before, after];
      }
      const faith = [underFaith('prayer_beads', 'isfahan'), underFaith('tiraz_robe', 'baghdad')];
      /* No Coptic county stands in 867, so Fustat is staged as one to show
         the cross through all three sources; the 634 case uses real homes. */
      const identity = s.population.counties.fustat.identity;
      const kept = { culture:identity.culture, religion:identity.religion };
      identity.culture = 'coptic';
      identity.religion = 'miaphysite';
      const staged = {
        last:window.SOUTH.all('fustat', 'bronze_neck_cross', 750),
        after:window.SOUTH.all('fustat', 'bronze_neck_cross', 751)
      };
      identity.culture = kept.culture;
      identity.religion = kept.religion;
      s.date.year = opening;
      return { opening:opening, people:people, homes:homes, windows:windows, faith:faith, staged:staged };
    }, { homes:HOMES, windows:WINDOWS });

    expect(result.opening).toBe(867);
    expect(result.people).toEqual({
      sanaa:'arabic', fes:'berber', axum:'abyssinian', baghdad:'arabic', kairouan:'berber',
      isfahan:'persian', fustat:'arabic', nishapur:'persian', dongola:'nubian'
    });
    result.homes.forEach(function (row, index) {
      const id = row.id;
      expect(row.home, id + ' at home').toEqual([[id], id, id]);
      expect(row.london, id + ' in London').toEqual([[], null, null]);
      expect(row.away, id + ' elsewhere').toBe(HOMES[index][5]);
      if (HOMES[index][3] !== null) {
        expect(row.closed, id + ' out of its years').toEqual([[], null, null]);
      }
    });
    // Codes one year before, at the first year, at the last year and one after.
    result.windows.forEach(function (row, index) {
      const first = WINDOWS[index][2] !== null, last = WINDOWS[index][3] !== null;
      expect(row.slice(1), row[0]).toEqual([
        first ? 'yearMin' : null, first ? '' : null, last ? '' : null, last ? 'yearMax' : null
      ]);
    });
    expect(result.staged).toEqual({
      last:[['bronze_neck_cross'], 'bronze_neck_cross', 'bronze_neck_cross'],
      after:[[], null, null]
    });
    expect(result.faith).toEqual([['', 'religionGroups'], ['', 'religionGroups']]);
    // Every new piece but the bronze cross, which the 634 case covers.
    expect(HOMES.map(function (row) { return row[0]; }).concat('bronze_neck_cross').sort())
      .toEqual(IDS.slice().sort());
  });

test('634 Coptic and Syriac Christians make the bronze cross until 750',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await observe(page, '634');
    await installSources(page);
    const result = await page.evaluate(function () {
      const s = FB.state, id = 'bronze_neck_cross', opening = s.date.year;
      const people = ['fustat', 'damascus', 'baghdad'].map(function (pid) {
        return FB.countyCulture(s, pid);
      });
      // An observed start has no household to visit, so stalls and finds only.
      function sources(pid, year) {
        s.date.year = year;
        return [window.SOUTH.stock(pid, id), window.SOUTH.loot(pid, id)];
      }
      const out = {
        opening:opening,
        people:people,
        fustat:sources('fustat', opening),
        damascus:sources('damascus', opening),
        baghdad:sources('baghdad', opening),
        away:FB.itemAvailability(s, id, 'baghdad').code,
        last:sources('fustat', 750),
        after:sources('fustat', 751),
        afterCode:FB.itemAvailability(s, id, 'fustat').code
      };
      s.date.year = opening;
      const identity = s.population.counties.fustat.identity, kept = identity.religion;
      out.christian = FB.faithIsA(kept, 'christian', s);
      identity.religion = 'sunni';
      out.convert = FB.itemAvailability(s, id, 'fustat').code;
      identity.religion = kept;
      return out;
    });
    expect(result).toEqual({
      opening:634,
      people:['coptic', 'syriac', 'persian'],
      fustat:[['bronze_neck_cross'], 'bronze_neck_cross'],
      damascus:[['bronze_neck_cross'], 'bronze_neck_cross'],
      baghdad:[[], null],
      away:'cultures',
      last:[['bronze_neck_cross'], 'bronze_neck_cross'],
      after:[[], null],
      afterCode:'yearMax',
      christian:true,
      convert:'religionGroups'
    });
  });

STARTS.forEach(function (start) {
  test(start + ' keeps everyday gear in every county and no South piece before its years',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      await observe(page, start);
      const result = await page.evaluate(function (input) {
        const s = FB.state, opening = s.date.year;
        const everyday = Object.keys(FBDATA.items).filter(function (id) {
          const def = FBDATA.items[id];
          return def.rarity === 'common' && def.unique === false && !def.militaryMarket && !def.eventOnly;
        });
        const counties = FB.world.provs.filter(function (province) { return !province.wasteland; });
        const bare = [];
        counties.forEach(function (province) {
          input.slots.forEach(function (slot) {
            const ready = everyday.some(function (id) {
              return FBDATA.items[id].slot === slot && FB.itemAvailability(s, id, province.id).ready;
            });
            if (!ready && bare.length < 10) bare.push(province.id + ' ' + slot);
          });
        });
        // Pieces whose first year is still ahead are made nowhere yet.
        const ahead = input.ids.filter(function (id) {
          const def = FBDATA.items[id];
          return def.yearMin > opening || !!def.madeIn && def.madeIn.every(function (way) {
            return !!way.applicability && way.applicability.yearMin > opening;
          });
        });
        const early = [];
        ahead.forEach(function (id) {
          counties.forEach(function (province) {
            if (FB.itemSoldAt(s, id, province.id, 'city') || FB.itemSoldAt(s, id, province.id, 'town')) {
              early.push(id + ' in ' + province.id);
            }
          });
        });
        return {
          start:s.start.id, counties:counties.length, everyday:everyday.length,
          common:input.ids.filter(function (id) { return FBDATA.items[id].rarity === 'common'; }),
          bare:bare, ahead:ahead.length, early:early
        };
      }, { ids:IDS, slots:SLOTS });
      expect(result.start).toBe(start);
      expect(result.counties).toBeGreaterThan(0);
      expect(result.everyday).toBeGreaterThan(0);
      expect(result.common).toEqual([]);
      expect(result.bare).toEqual([]);
      expect(result.early).toEqual([]);
      if (Number(start) < 700) expect(result.ahead).toBeGreaterThan(0);
    });
});

test('the South pieces keep the item rules, draw their own pictures and stay usable anywhere',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (ids) {
      const s = FB.state, me = s.player.charId, faults = [];
      FB.game.setPaused(true);
      ids.forEach(function (id) {
        const def = FBDATA.items[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(!!def && FBDATA.items_south[id] === def, 'South file');
        if (!def) return;
        need(def.rarity === 'fine' && def.unique === false && !def.treasure, 'repeatable fine piece');
        need(!def.eventOnly && !def.requiresTech && !def.artifact && def.eras === undefined, 'gate');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points <= 2, 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');
        need(!!def.marketBasket && Object.keys(def.marketBasket).length > 0, 'market basket');
        need(!/[—']/.test(JSON.stringify([def.name, def.desc])), 'punctuation');
        need(FB.portraitShapes.known('itemArt', def.art.kind) ||
          !!FB.figureKinds.get(def.art.kind) ||
          ['sword', 'jack', 'pendant', 'vessel'].indexOf(def.art.kind) >= 0, 'art kind');
      });
      /* A cloak names a declared cloak kind, which has no item-card painter:
         the figure's cloak table draws it on the wearer instead. */
      function cloakKind(id) {
        const record = FB.figureKinds.get(FBDATA.items[id].art.kind);
        return !!record && record.slot === 'cloak';
      }
      const cloaks = ids.filter(cloakKind).map(function (id) {
        const def = FBDATA.items[id];
        return [id, def.slot, !!FB.portraitShapes.figure.get('cloak', def.art.kind)];
      });

      function picture(id) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        FB.paintItem(canvas, s, { defId:id, quality:'plain', visualSeed:7 });
        return canvas.toDataURL();
      }
      // Each piece draws something other than the generic emblem.
      const generic = ids.filter(function (id) {
        if (cloakKind(id)) return false;
        const def = FBDATA.items[id], art = def.art;
        const drawn = picture(id);
        def.art = Object.assign({}, art, { kind:'generic' });
        const plain = picture(id);
        def.art = art;
        return drawn === plain;
      });
      const registered = ['maghrebi_hide_shield', 'highland_hide_shield', 'prayer_beads',
        'fatimid_crescent_pendant'].map(function (id) {
        return !!FB.portraitShapes.get('itemArt', FBDATA.items[id].art.kind);
      });

      // Owned pieces are worn and sold in London long after their making ends.
      s.date.year = 1300;
      const slots = { hand:'rightHand', body:'body', neck:'neck', cloak:'cloak' };
      const worn = ids.map(function (id) {
        const ref = FB.grantItem(s, id), slot = slots[FBDATA.items[id].slot];
        const row = { offered:FB.itemSoldAt(s, id, 'london', 'city'), equipped:FB.equipItem(s, me, slot, ref).ok };
        FB.unequipItem(s, me, slot);
        row.sold = FB.sellItem(s, ref);
        return row;
      });
      return {
        faults:faults, generic:generic, cloaks:cloaks, registered:registered, worn:worn,
        catalogue:FB.validateItemPresentation()
      };
    }, IDS);
    expect(result.faults).toEqual([]);
    expect(result.generic).toEqual([]);
    expect(result.cloaks).toEqual([['berber_burnous', 'cloak', true]]);
    expect(result.registered).toEqual([true, true, true, true]);
    result.worn.forEach(function (row, index) {
      expect(row, IDS[index]).toEqual({ offered:false, equipped:true, sold:true });
    });
    expect(result.catalogue).toEqual([]);
  });
