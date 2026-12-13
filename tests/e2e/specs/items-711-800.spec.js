'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/items_early_medieval.js', 'data/markets.js', 'data/counties.js',
  'data/bookmarks.js', 'data/bookmark_manifest.js', 'data/bookmark_711.js', 'data/bookmark_800.js',
  'js/items.js', 'js/portrait.js', 'js/mods.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
// Also loads the figure files the worn and held drawings need.
const { openGameWithMods } = require('../support/figure-files');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const GOODS = ['ulfberht_sword', 'winged_spear', 'frankish_spurs', 'khazar_belt',
  'irish_ring_brooch', 'cordovan_shoes', 'abbasid_lustre_dish', 'paper_notebook'];
const TREASURES = ['lindisfarne_gospels', 'tara_brooch', 'tassilo_chalice',
  'godescalc_evangelistary', 'khwarizmi_tables', 'kindi_treatise'];

/* Opens one start and leaves window.PERIOD.stock(county, kind, id), the ids a
   fresh stall there offers when the catalogue holds only that item. */
async function openStart(page, testInfo, start) {
  await openGame(page, testInfo);
  await page.evaluate(function (bookmark) {
    return new Promise(function (resolve, reject) {
      // A hidden review date is opened for this isolated page only.
      FBDATA.bookmarks[bookmark].hidden = false;
      FB.activateBookmark(bookmark, null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { bookmarkId:bookmark, seed:'ITEMS-' + bookmark };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          window.PERIOD = {
            stock:function (pid, kind, id) {
              const s = FB.state, all = FBDATA.items, one = {};
              one[id] = all[id];
              delete s.player.shopStock;
              delete s.player.shopStockHeld;
              FBDATA.items = one;
              try {
                return FB.shopStock(s, pid, kind).offers.map(function (offer) {
                  return FB.resolveItem(s, offer.ref).defId;
                });
              } finally { FBDATA.items = all; }
            }
          };
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  }, start);
}

test('800 Frankish, Irish, Andalusi, Abbasid and steppe counties each sell their own new goods',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo, '800');
    // item, a county that makes it, a county that does not, and why not
    const rows = [
      ['ulfberht_sword', 'aachen', 'baghdad', 'cultures'],
      ['winged_spear', 'regensburg', 'cordoba', 'cultures'],
      ['frankish_spurs', 'aachen', 'tara', 'cultures'],
      ['irish_ring_brooch', 'tara', 'york', 'cultures'],
      ['cordovan_shoes', 'cordoba', 'aachen', 'cultures'],
      ['abbasid_lustre_dish', 'basra', 'damascus', 'countyIds'],
      ['paper_notebook', 'baghdad', 'aachen', 'cultures'],
      ['khazar_belt', 'atil', 'aachen', 'cultures']
    ];
    const result = await page.evaluate(function (input) {
      const s = FB.state;
      s.date.year = 800;
      return input.map(function (row) {
        const id = row[0];
        return {
          id:id,
          made:FB.itemAvailability(s, id, row[1]).ready,
          away:FB.itemAvailability(s, id, row[2]).code,
          sold:window.PERIOD.stock(row[1], 'town', id),
          unsold:window.PERIOD.stock(row[2], 'town', id)
        };
      });
    }, rows);
    expect(result).toEqual(rows.map(function (row) {
      return { id:row[0], made:true, away:row[3], sold:[row[0]], unsold:[] };
    }));
    expect(rows.map(function (row) { return row[0]; }).sort()).toEqual(GOODS.slice().sort());

    const dates = await page.evaluate(function () {
      const s = FB.state;
      function code(id, pid, year) {
        s.date.year = year;
        return FB.itemAvailability(s, id, pid).code;
      }
      return {
        windows:[
          ['ulfberht_sword', 'aachen', 800, 1100], ['winged_spear', 'regensburg', 750, 1000],
          ['frankish_spurs', 'aachen', 700, 1000], ['khazar_belt', 'atil', 700, 1000],
          ['irish_ring_brooch', 'tara', 700, 900], ['abbasid_lustre_dish', 'basra', 800, 1000]
        ].map(function (row) {
          return [row[0], code(row[0], row[1], row[2] - 1), code(row[0], row[1], row[2]),
            code(row[0], row[1], row[3]), code(row[0], row[1], row[3] + 1)];
        }),
        shoes:[code('cordovan_shoes', 'cordoba', 755), code('cordovan_shoes', 'cordoba', 756)],
        // Paper reaches al-Andalus much later than Iraq.
        paper:[code('paper_notebook', 'baghdad', 794), code('paper_notebook', 'baghdad', 795),
          code('paper_notebook', 'cordoba', 1149), code('paper_notebook', 'cordoba', 1150)]
      };
    });
    dates.windows.forEach(function (row) {
      expect(row.slice(1), row[0]).toEqual(['yearMin', '', '', 'yearMax']);
    });
    expect(dates.shoes).toEqual(['yearMin', '']);
    expect(dates.paper).toEqual(['yearMin', '', 'yearMin', '']);
  });

test('800 treasures are sold only by a city of their home, from their own year',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo, '800');
    // treasure, home county, county elsewhere, first year, needs a Christian county
    const rows = [
      ['lindisfarne_gospels', 'york', 'london', 721, true],
      ['tara_brooch', 'tara', 'london', 700, false],
      ['tassilo_chalice', 'regensburg', 'paris', 780, true],
      ['godescalc_evangelistary', 'toulouse', 'paris', 783, true],
      ['godescalc_evangelistary', 'aachen', 'roma', 783, true],
      ['khwarizmi_tables', 'baghdad', 'basra', 820, false],
      ['kindi_treatise', 'baghdad', 'damascus', 850, false]
    ];
    const result = await page.evaluate(function (input) {
      const s = FB.state;
      FBDATA.balance.itemTreasureChance = 1;
      return input.map(function (row) {
        const id = row[0], home = row[1], year = row[3];
        const identity = s.population.counties[home].identity;
        const faith = identity.religion;
        s.date.year = year;
        const out = {
          id:id,
          city:window.PERIOD.stock(home, 'city', id),
          town:window.PERIOD.stock(home, 'town', id),
          away:window.PERIOD.stock(row[2], 'city', id)
        };
        identity.religion = 'tengri';
        out.otherFaith = FB.itemSoldAt(s, id, home, 'city');
        identity.religion = faith;
        s.date.year = year - 1;
        out.early = FB.itemSoldAt(s, id, home, 'city');
        return out;
      });
    }, rows);
    expect(result).toEqual(rows.map(function (row) {
      return { id:row[0], city:[row[0]], town:[], away:[], otherFaith:!row[4], early:false };
    }));
    expect(Array.from(new Set(rows.map(function (row) { return row[0]; }))).sort())
      .toEqual(TREASURES.slice().sort());
  });

test('a 711 campaign gets each new piece only once its years arrive',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo, '711');
    const result = await page.evaluate(function () {
      const s = FB.state;
      function sold(id, pid) { return FB.itemSoldAt(s, id, pid, 'city'); }
      const opening = s.date.year;
      const now = [sold('frankish_spurs', 'aachen'), sold('khazar_belt', 'atil'),
        sold('irish_ring_brooch', 'tara'), sold('tara_brooch', 'tara')];
      const waiting = [['ulfberht_sword', 'aachen'], ['winged_spear', 'regensburg'],
        ['abbasid_lustre_dish', 'basra'], ['paper_notebook', 'baghdad'],
        ['lindisfarne_gospels', 'york']];
      const before = waiting.map(function (row) { return sold(row[0], row[1]); });
      s.date.year = 821;
      return {
        opening:opening, now:now, before:before,
        after:waiting.map(function (row) { return sold(row[0], row[1]); }),
        // The conquest alone does not make Córdoba Andalusi.
        shoes:FB.itemAvailability(s, 'cordovan_shoes', 'cordoba').code
      };
    });
    expect(result).toEqual({
      opening:711, now:[true, true, true, true],
      before:[false, false, false, false, false],
      after:[true, true, true, true, true], shoes:'cultures'
    });
  });

test('the new pieces keep to the ordinary item rules and stay usable far from home',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (input) {
      const s = FB.state, faults = [];
      input.goods.concat(input.treasures).forEach(function (id) {
        const def = FBDATA.items[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(FBDATA.items_early_medieval[id] === def, 'period file');
        need(def.rarity === 'fine' || def.rarity === 'famed', 'rarity');
        need(!def.eventOnly && !def.militaryMarket && !def.requiresTech && !def.artifact, 'gate');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points <= (def.rarity === 'fine' ? 2 : 3), 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');
        need(input.treasures.indexOf(id) >= 0
          ? def.unique === true && !!def.treasure : def.unique === false && !def.treasure, 'kind');
        // A famed ordinary piece would change what a great household is offered.
        need(def.unique === true || def.rarity === 'fine', 'repeatable rarity');
      });
      const strayed = [];
      input.treasures.forEach(function (id) {
        ['london', 'paris', 'roma', 'damascus'].forEach(function (pid) {
          [867, 920].forEach(function (year) {
            s.date.year = year;
            if (FB.itemSoldAt(s, id, pid, 'city')) strayed.push(id + ' in ' + pid);
          });
        });
      });

      s.date.year = 1300;
      const me = s.player.charId;
      const worn = [['ulfberht_sword', 'rightHand'], ['kindi_treatise', 'leftHand'],
        ['tara_brooch', 'neck'], ['cordovan_shoes', 'feet']].map(function (row) {
        const ref = FB.grantItem(s, row[0]);
        // London sells none of them: wrong years, culture or treasure home.
        return { ref:ref, slot:row[1], offered:FB.itemSoldAt(s, row[0], 'london', 'city'),
          equipped:FB.equipItem(s, me, row[1], ref).ok };
      });
      const intrigue = FB.itemBonusReadOnly(s, 'int', me);
      const sold = worn.map(function (row) {
        FB.unequipItem(s, me, row.slot);
        return FB.sellItem(s, row.ref);
      });
      const cipher = FBDATA.items.cipher_disk, treatise = FBDATA.items.kindi_treatise;
      return {
        faults:faults, strayed:strayed,
        equipped:worn.map(function (row) { return row.equipped; }),
        soldHere:worn.map(function (row) { return row.offered; }),
        intrigue:intrigue, sold:sold,
        replacesDisk:JSON.stringify(treatise.fx) === JSON.stringify(cipher.fx) &&
          treatise.value === cipher.value && treatise.rarity === cipher.rarity,
        catalogue:FB.validateItemPresentation()
      };
    }, { goods:GOODS, treasures:TREASURES });
    expect(result).toEqual({
      faults:[], strayed:[], equipped:[true, true, true, true],
      soldHere:[false, false, false, false], intrigue:2, sold:[true, true, true, true],
      replacesDisk:true, catalogue:[]
    });
  });

function drawn(name, slot, art) {
  return { name:name, icon:'⭕', rarity:'fine', value:40, slot:slot, fx:{ dip:1 }, art:art,
    desc:'A piece made to be looked at.' };
}

const ART_MOD = {
  name:'Brooches and vessels',
  items:{
    e2e_pin:drawn('Marsh Pin', 'neck', { kind:'brooch', metals:['#c9a94f'], gems:['#2f5e83'] }),
    e2e_bowl:drawn('Marsh Bowl', 'hand', { kind:'vessel', metals:['#8aa05a'], trims:['#33241a'] }),
    e2e_cup:drawn('Marsh Cup', 'hand', { kind:'vessel', metals:['#b9bfc2'], trims:['#7a2f35'], stem:true }),
    e2e_boar_spear:drawn('Boar Spear', 'hand', { kind:'spear', metals:['#c4cacb'], woods:['#6b4a2e'], wings:true }),
    e2e_goad_shoes:drawn('Goad Shoes', 'feet', { kind:'boots', leathers:['#4a3021'], metals:['#d8dcd8'], spurs:true })
  }
};

test('an imported item can use the brooch and vessel art and its details',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, ART_MOD);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (mod) {
      const s = FB.state, me = s.player.charId;
      const refs = {};
      Object.keys(mod.items).forEach(function (id) { refs[id] = FB.grantItem(s, id); });
      function picture(id) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        FB.paintItem(canvas, s, refs[id]);
        return canvas.toDataURL();
      }
      function figure() {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 360;
        FB.paintPaperDoll(canvas, s.chars[me], s);
        return canvas.toDataURL();
      }
      /* act() with one art field of the item changed, then put back */
      function altered(id, key, value, act) {
        const def = FBDATA.items[id], art = def.art;
        def.art = Object.assign({}, art);
        if (value === undefined) delete def.art[key];
        else def.art[key] = value;
        try { return act(); } finally { def.art = art; }
      }
      function changes(id, key, value) {
        const before = picture(id);
        return before !== altered(id, key, value, function () { return picture(id); });
      }
      function onFigure(id, slot, key) {
        FB.equipItem(s, me, slot, refs[id]);
        const before = figure();
        const differs = before !== altered(id, key, undefined, figure);
        FB.unequipItem(s, me, slot);
        return differs;
      }
      const bare = figure();
      FB.equipItem(s, me, 'neck', refs.e2e_pin);
      const worn = figure() !== bare;
      FB.unequipItem(s, me, 'neck');
      return {
        valid:FB.mods.validate(mod),
        // An unknown kind draws the plain token.
        brooch:changes('e2e_pin', 'kind', 'e2e_unknown'),
        vessel:changes('e2e_bowl', 'kind', 'e2e_unknown'),
        stem:changes('e2e_cup', 'stem'),
        wings:changes('e2e_boar_spear', 'wings'),
        spurs:changes('e2e_goad_shoes', 'spurs'),
        worn:worn,
        heldStem:onFigure('e2e_cup', 'rightHand', 'stem'),
        heldWings:onFigure('e2e_boar_spear', 'rightHand', 'wings')
      };
    }, ART_MOD);
    expect(result).toEqual({
      valid:[], brooch:true, vessel:true, stem:true, wings:true, spurs:true,
      worn:true, heldStem:true, heldWings:true
    });
  });
