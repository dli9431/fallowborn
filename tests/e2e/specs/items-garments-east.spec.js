'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_east.js', 'data/item_art_east.js', 'data/map_data.js', 'data/markets.js',
  'data/counties.js', 'data/cultures.js', 'data/technology.js', 'data/bookmarks.js',
  'data/bookmark_manifest.js', 'data/figure_kinds.js',
  'js/items.js', 'js/technology.js', 'js/portrait.js', 'js/portrait_item_art.js',
  'js/portrait_body_kinds.js', 'js/portrait_armour.js', 'js/portrait_cloaks.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

/* [item, homeland county in 867, county of another people, first year, last
   year or null, art kind, technologies the making county's realm must know].
   The 867 county table gives each homeland county its people. These are the
   East worn garments this task adds, and no others: later tasks add their
   own to the same file. */
const ROWS = [
  ['byzantine_chlamys_tablion', 'constantinople', 'kiev', 450, null, 'tablionCloak', []],
  ['byzantine_sagion', 'constantinople', 'kiev', 450, null, 'pinnedCloak', []],
  ['georgian_court_mantle', 'tbilisi', 'dvin', 1100, null, 'semicircularCloak', []],
  ['rus_korzno', 'kiev', 'constantinople', 1000, null, 'pinnedCloak', []],
  ['rus_sable_mantle', 'kiev', 'constantinople', 950, null, 'furMantle', []],
  ['steppe_felt_cloak', 'sarkel', 'kiev', 450, null, 'hoodedCloak', []],
  ['baltic_spiral_mantle', 'riga', 'constantinople', 800, 1300, 'pinnedCloak', []],
  ['byzantine_manikellia', 'constantinople', 'kiev', 600, null, 'gauntlets', ['scale_lamellar']],
  ['steppe_falconer_glove', 'etelkoz', 'constantinople', 700, null, 'hawkingGlove', []],
  ['northern_fur_mittens', 'turku', 'constantinople', 800, null, 'mittens', []],
  ['byzantine_skaramangion', 'constantinople', 'kiev', 700, null, 'ridingCoat', []],
  ['byzantine_divitision', 'constantinople', 'kiev', 701, null, 'robeOfHonour', []],
  ['steppe_kaftan', 'sarkel', 'kiev', 550, null, 'ridingCoat', []],
  ['khazar_silk_kaftan', 'sarkel', 'kiev', 700, 1000, 'coat', []],
  ['rus_kaftan', 'kiev', 'constantinople', 900, null, 'coat', []],
  ['slavic_embroidered_shirt', 'kiev', 'constantinople', 900, null, 'undertunic', []],
  ['georgian_court_gown', 'tbilisi', 'dvin', 1100, null, 'gown', []],
  ['finnic_wool_dress', 'turku', 'constantinople', 800, 1300, 'gown', []],
  ['byzantine_kavadion', 'constantinople', 'kiev', 600, null, 'paddedJack', []],
  ['byzantine_lorikion', 'constantinople', 'kiev', 600, null, 'mail', ['mail_hauberks']],
  ['byzantine_klibanion', 'constantinople', 'kiev', 900, null, 'lamellar', ['scale_lamellar']],
  ['caucasian_mail_coat', 'dvin', 'constantinople', 1000, null, 'mail', ['mail_hauberks']],
  ['steppe_lamellar_coat', 'sarkel', 'kiev', 570, null, 'lamellar', ['scale_lamellar']],
  ['slavic_scale_shirt', 'kiev', 'constantinople', 950, null, 'scale', ['scale_lamellar']],
  ['rus_mail_shirt', 'kiev', 'constantinople', 950, null, 'mail', ['mail_hauberks']]
];
const ITEMS = ROWS.map(function (row) { return row[0]; });
const CULTURES = {
  constantinople:'greek', kiev:'slavic', dvin:'armenian', tbilisi:'georgian', sarkel:'khazar',
  etelkoz:'magyar', riga:'baltic', turku:'finnic'
};
/* The slot each piece is worn in. */
const CLOAKS = ITEMS.slice(0, 7), GLOVES = ITEMS.slice(7, 10), BODY = ITEMS.slice(10);
/* The equipment slots the catalogue authors, for the everyday-gear check. */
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
          FB.game.pending = { bookmarkId:id, seed:'ITEMS-GARMENTS-EAST-' + id };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  }, start);
}

/* The new definitions sit once each in the labelled block of the East file. */
function checkLabelledBlock() {
  const text = fs.readFileSync(path.join(gameRoot, 'data', 'items_east.js'), 'utf8').replace(/\r\n/g, '\n');
  const open = text.indexOf('/* ----- Figures and garments: East worn garments ----- */');
  const close = text.indexOf('/* ----- end east worn garments ----- */');
  const tableEnd = text.indexOf('\n};', text.indexOf('FBDATA.items_east = {'));
  expect(open).toBeGreaterThan(0);
  expect(close).toBeGreaterThan(open);
  expect(close).toBeLessThan(tableEnd);
  const block = text.slice(open, close);
  // Every new definition is a literal object inside the block, once, and nowhere else.
  ITEMS.forEach(function (id) {
    expect(block.split('\n  ' + id + ': {').length, id + ' once in the block').toBe(2);
    expect(text.split('\n  ' + id + ': {').length, id + ' once in the file').toBe(2);
  });
  // Plain strings only: no template literals and no em dashes.
  expect(block).not.toMatch(/`/);
  expect(block).not.toMatch(/—/);
}

test('each East worn garment reaches homeland shops, peddlers and loot in its years and nowhere before',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    const result = await page.evaluate(function (input) {
      const s = FB.state;
      const opening = s.date.year;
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
      function know(record, techs) {
        techs.forEach(function (id) {
          if (record.completed.indexOf(id) < 0) record.completed.push(id);
        });
      }
      return input.rows.map(function (row) {
        const id = row[0], home = row[1], away = row[2], first = row[3], last = row[4], techs = row[6];
        // The making county's realm knows the craft, except where the case removes it.
        const holder = FB.settlementCountyHolder(s, home) || s.owner[home];
        const record = FB.realmTechRecord(s, holder), kept = record.completed.slice();
        know(record, techs);
        try {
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
          // Without the craft the homeland county does not make the piece.
          let locked = null;
          if (techs.length) {
            record.completed = kept.filter(function (known) { return techs.indexOf(known) < 0; });
            locked = at(first, function () { return shops(id, home); });
          }
          return {
            id:id, home:FB.countyCulture(s, home), away:FB.countyCulture(s, away),
            early:early, elsewhere:elsewhere, late:late, inYears:inYears, locked:locked
          };
        } finally { record.completed = kept; }
      });
    }, { rows:ROWS });

    expect(result).toEqual(ROWS.map(function (row) {
      const gone = { shops:[false, false], peddler:'none', loot:false };
      return {
        id:row[0], home:CULTURES[row[1]], away:CULTURES[row[2]],
        early:gone,
        elsewhere:{ shops:[false, false], loot:false },
        late:row[4] === null ? null : gone,
        inYears:{ shops:[true, true], peddler:'made', loot:true },
        locked:row[6].length ? [false, false] : null
      };
    }));
  });

test('the East worn garments follow the item contract and name declared kinds with painters',
  async function ({ page }, testInfo) {
    checkLabelledBlock();
    await openStart(page, testInfo);
    const result = await page.evaluate(function (input) {
      const s = FB.state, faults = [];
      const layers = { under:'body', body:'body', over:'body' };
      input.rows.forEach(function (row) {
        const id = row[0], def = FBDATA.items[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(!!def && FBDATA.items_east[id] === def, 'joined from the East file');
        if (!def) return;
        const kind = FB.figureKinds.get(row[5]);
        need(def.art && def.art.kind === row[5], 'declared art kind');
        need(!!kind, 'kind is declared');
        if (kind) {
          // A cloak or gloves kind is worn in its own slot; a body kind in the body slot.
          need(def.slot === kind.slot, 'slot ' + def.slot + ' matches kind slot ' + kind.slot);
          need(input.cloaks.indexOf(id) >= 0 ? kind.layer === 'cloak' : true, 'cloak layer');
          need(input.gloves.indexOf(id) >= 0 ? kind.layer === 'gloves' : true, 'gloves layer');
          need(input.body.indexOf(id) >= 0 ? kind.layer in layers : true, 'body layer');
        }
        need(FB.itemSlotFault(def) === null, 'slot fault ' + FB.itemSlotFault(def));
        // Common pieces are military gear, so the everyday pool is unchanged.
        need(def.rarity !== 'common' || def.militaryMarket === true, 'not everyday gear');
        need(!def.eventOnly && !def.artifact && !def.treasure && def.unique === false, 'ordinary source');
        need(def.rarity === 'common' || def.rarity === 'fine', 'rarity');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points <= { common:1, fine:2 }[def.rarity], 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');
        need(def.yearMin === row[3], 'first year ' + def.yearMin);
        need(def.yearMax === (row[4] === null ? undefined : row[4]), 'last year');
        need(!def.madeIn && Array.isArray(def.cultures) && def.cultures.length > 0, 'plain culture scope');
        need(!!def.marketBasket && Object.keys(def.marketBasket).length > 0, 'market basket');
        need(!/[—']/.test(JSON.stringify([def.name, def.desc])), 'punctuation');
        need(typeof def.desc === 'string' && def.desc.length > 40, 'description');
        need((def.requiresTech === undefined ? [] : [def.requiresTech]).join() === row[6].join(), 'technology');
        // Each requirement is a real technology reviewed as a hard gate with a fallback.
        row[6].forEach(function (tech) {
          const review = FBDATA.techImpactReviews.features['equipment_' + id];
          need(!!FBDATA.tech[tech], 'technology ' + tech + ' exists');
          need(!!review && review.mode === 'hard' && review.tech.join() === tech &&
            typeof review.fallback === 'string' && review.fallback.length > 0, 'hard review');
        });
        if (!row[6].length) {
          need(!FBDATA.techImpactReviews.features['equipment_' + id], 'no review for an ungated piece');
        }
        // The shapes the wearer is painted with are registered for the kind.
        const tables = { cloak:'cloak', gloves:'gloves' };
        const table = kind && tables[kind.layer] ? tables[kind.layer] : 'bodyKind';
        need(!!FB.portraitShapes.figure.get(table, row[5]), 'figure painter in ' + table);
        // Armour is made for adults.
        if (input.body.indexOf(id) >= 0 && kind && kind.layer === 'over') need(def.ageMin >= 12, 'armour age');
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
      // Item pictures: body and armour kinds paint their own icon, not the generic emblem.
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
      const generic = input.body.filter(function (id) {
        const art = FBDATA.items[id].art;
        return picture(id) === picture(id, Object.assign({}, art, { kind:'generic' }));
      });
      // No art profile patches a new item or sets another kind for its art kind.
      const patched = [];
      Object.keys(FBDATA.itemArtProfiles).forEach(function (profileId) {
        const profile = FBDATA.itemArtProfiles[profileId];
        input.rows.forEach(function (row) {
          if (profile.items && profile.items[row[0]]) patched.push(profileId + ':' + row[0]);
          if (profile.kinds && profile.kinds[row[5]] && profile.kinds[row[5]].kind !== undefined) {
            patched.push(profileId + ':kind:' + row[5]);
          }
        });
      });
      const noneReview = FBDATA.techImpactReviews.features.equipment_east_worn_garments;
      return {
        faults:faults,
        validation:FB.validateItemPresentation().filter(function (message) {
          return input.rows.some(function (row) { return message.indexOf(row[0]) >= 0; });
        }),
        uncovered:uncovered,
        generic:generic,
        patched:patched,
        noneReview:noneReview ? noneReview.mode : null,
        kept:['byzantine_composite_bow', 'armenian_red_cloak', 'khakhuli_triptych'].every(function (id) {
          return FBDATA.items_east[id] === FBDATA.items[id];
        })
      };
    }, { rows:ROWS, slots:SLOTS, cloaks:CLOAKS, gloves:GLOVES, body:BODY });

    expect(result.faults).toEqual([]);
    expect(result.validation).toEqual([]);
    expect(result.uncovered).toEqual([]);
    expect(result.generic).toEqual([]);
    expect(result.patched).toEqual([]);
    expect(result.noneReview).toBe('none');
    expect(result.kept).toBe(true);
  });

test('each East worn garment equips into its slot, refuses the others and resolves to its declared kind',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    const result = await page.evaluate(function (rows) {
      const s = FB.state, head = s.chars[s.player.charId];
      FB.unequipItem(s, head.id, 'body');
      const out = [];
      rows.forEach(function (row, n) {
        const id = row[0], def = FBDATA.items[id];
        const ref = FB.grantItem(s, id, { quality:'plain', visualSeed:900 + n });
        const resolved = FB.resolveItem(s, ref);
        const wrong = ['head', 'neck', 'cloak', 'body', 'waist', 'gloves', 'feet', 'rightHand', 'ring']
          .filter(function (slot) { return slot !== def.slot; })
          .map(function (slot) { return FB.canEquipItem(s, head.id, slot, ref).code; });
        const worn = FB.equipItem(s, head.id, def.slot, ref);
        const loadout = FB.loadoutOf(s, head.id);
        const kind = FB.figureKinds.get(resolved.def.art.kind);
        out.push({
          id:id, defId:resolved.defId, slot:resolved.slot, ok:worn.ok === true,
          worn:loadout[def.slot] === ref, assigned:FB.itemAssignment(s, ref) !== null,
          refused:wrong.every(function (code) { return code === 'slot'; }),
          kind:resolved.def.art.kind, kindSlot:kind && kind.slot
        });
        FB.unequipItem(s, head.id, def.slot);
      });
      return out;
    }, ROWS);

    expect(result).toEqual(ROWS.map(function (row) {
      const slot = CLOAKS.indexOf(row[0]) >= 0 ? 'cloak' : GLOVES.indexOf(row[0]) >= 0 ? 'gloves' : 'body';
      return {
        id:row[0], defId:row[0], slot:slot, ok:true, worn:true, assigned:true, refused:true,
        kind:row[5], kindSlot:slot
      };
    }));
  });

['451', '1241'].forEach(function (start) {
  test(start + ' accepts the East worn garments, keeps everyday gear and offers only what is made by then',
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
        // Where the opening day offers a piece, its own people make it.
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
      if (start === '451') {
        // Nothing dated after 451 is made on the opening day.
        const later = ROWS.filter(function (row) { return row[3] > 451; }).map(function (row) { return row[0]; });
        later.forEach(function (id) { expect(result.sold[id], id).toBe(0); });
        expect(result.sold.byzantine_chlamys_tablion).toBeGreaterThan(0);
      } else {
        // 1241 is past the last year of the Khazar silk kaftan.
        expect(result.sold.khazar_silk_kaftan).toBe(0);
      }
    });
});
