'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_late_antique.js', 'data/map_data.js', 'data/markets.js',
  'data/bookmark_493.js', 'data/bookmark_493_world.js', 'data/bookmark_568_identities.js',
  'data/bookmark_568_scaffold_b.js', 'js/items.js', 'js/portrait.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
// Also loads the figure files the worn and held drawings need.
const { openGameWithMods } = require('../support/figure-files');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page, so the cases can share workers.
test.describe.configure({ mode:'parallel' });

const ORDINARY = ['eagle_brooch', 's_brooch', 'gold_foil_cross', 'avar_belt',
  'silk_tunic', 'gold_bracteate', 'crested_helmet'];
const TREASURES = ['codex_argenteus', 'juliana_herbal', 'purple_gospels', 'justin_cross'];

/* Ostrogothic seats, Byzantine cities, Lombard counties in Pannonia and Italy,
   the Avar court, a Scandinavian county and two places that get nothing. */
const COUNTIES = ['ravenna', 'pavia', 'constantinople', 'antioch', 'roma', 'moson',
  'friuli', 'gyula', 'uppsala', 'toulouse', 'cologne'];

function nothing() {
  const out = {};
  COUNTIES.forEach(function (pid) { out[pid] = []; });
  return out;
}

/* The people each county must have for the cases to mean what they say, the
   goods made there on the first day and the treasures a city there may sell. */
const STARTS = {
  '493':{
    peoples:{ ravenna:'roman', constantinople:'greek', uppsala:'norse' },
    made:Object.assign(nothing(), {
      ravenna:['eagle_brooch'], pavia:['eagle_brooch'], uppsala:['gold_bracteate']
    }),
    /* the books are not yet written and the cross not yet given */
    sold:nothing()
  },
  '568':{
    peoples:{ ravenna:'roman', constantinople:'greek', antioch:'syriac', moson:'roman',
      gyula:'gepid', uppsala:'norse' },
    made:Object.assign(nothing(), {
      constantinople:['silk_tunic'], moson:['s_brooch', 'avar_belt'],
      gyula:['avar_belt'], uppsala:['crested_helmet']
    }),
    sold:Object.assign(nothing(), {
      ravenna:['codex_argenteus'], pavia:['codex_argenteus'],
      constantinople:['juliana_herbal', 'purple_gospels', 'justin_cross'],
      antioch:['purple_gospels'], roma:['justin_cross']
    })
  }
};

/* Opens a dated start without a household. */
async function openDate(page, testInfo, start) {
  await openGame(page, testInfo);
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      // Hidden review dates are opened for this isolated page only.
      FBDATA.bookmarks[id].hidden = false;
      FB.activateBookmark(id, null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { bookmarkId:id, seed:'ITEMS-' + id };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  }, start);
}

Object.keys(STARTS).forEach(function (start) {
  test(start + ' offers each new item only to the households it fits',
    async function ({ page }, testInfo) {
      await openDate(page, testInfo, start);
      const result = await page.evaluate(function (input) {
        const state = FB.state;
        const out = { year:state.date.year, wrongPeople:[], made:{}, sold:{}, stalls:[],
          catalogue:FB.validateItemPresentation() };
        Object.keys(input.peoples).forEach(function (pid) {
          const people = FB.countyCulture(state, pid), expected = input.peoples[pid];
          if (people !== expected && !FB.cultureIsA(people, expected, state)) {
            out.wrongPeople.push(pid + ' is ' + people);
          }
        });
        input.counties.forEach(function (pid) {
          out.made[pid] = input.ordinary.filter(function (id) {
            return FB.itemAvailability(state, id, pid).ready;
          });
          out.sold[pid] = input.treasures.filter(function (id) {
            return FB.itemSoldAt(state, id, pid, 'city');
          });
          /* a town stall never has a treasure */
          input.treasures.forEach(function (id) {
            if (FB.itemSoldAt(state, id, pid, 'town')) out.stalls.push(id + ' ' + pid);
          });
        });
        return out;
      }, { ordinary:ORDINARY, treasures:TREASURES, counties:COUNTIES,
        peoples:STARTS[start].peoples });

      expect(result.year).toBe(Number(start));
      expect(result.wrongPeople).toEqual([]);
      expect(result.catalogue).toEqual([]);
      expect(result.stalls).toEqual([]);
      expect(result.made).toEqual(STARTS[start].made);
      expect(result.sold).toEqual(STARTS[start].sold);
    });
});

/* [item, county, first year, last year]. A treasure is asked of a city. */
const DATES = [
  ['eagle_brooch', 'ravenna', 489, 553],
  ['codex_argenteus', 'ravenna', 500, 600],
  ['s_brooch', 'moson', 510, 568],
  ['s_brooch', 'friuli', 569, 650],
  ['gold_foil_cross', 'friuli', 569, 700],
  ['avar_belt', 'gyula', 568, 700],
  ['silk_tunic', 'constantinople', 553, 700],
  ['juliana_herbal', 'constantinople', 512, 600],
  ['purple_gospels', 'antioch', 500, 600],
  ['justin_cross', 'roma', 568, 600],
  ['gold_bracteate', 'uppsala', null, 560],
  ['crested_helmet', 'uppsala', 550, 700]
];

test('each new item starts and stops on its own years', async function ({ page }, testInfo) {
  await openDate(page, testInfo, '568');
  const wrong = await page.evaluate(function (rows) {
    const out = [];
    rows.forEach(function (row) {
      const checks = [[row[3], true], [row[3] + 1, false]];
      if (row[2] !== null) checks.push([row[2] - 1, false], [row[2], true]);
      checks.forEach(function (check) {
        FB.state.date.year = check[0];
        if (FB.itemSoldAt(FB.state, row[0], row[1], 'city') !== check[1]) {
          out.push(row[0] + ' ' + row[1] + ' ' + check[0]);
        }
      });
    });
    return out;
  }, DATES);
  expect(wrong).toEqual([]);
});

test('stalls and finds hand out the new items, and owned ones outlast their years',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function (input) {
      const s = FB.state, me = s.player.charId, pid = s.player.provinceId;
      const identity = s.population.counties[pid].identity;
      const items = FBDATA.items;
      const out = { stalls:[], finds:[], faults:[] };
      /* Local goods only: nearby counties would otherwise send theirs. */
      FBDATA.balance.itemTradeShare = 0;
      try {
        /* A catalogue no larger than any stall, so every made piece shows. */
        FBDATA.items = { silk_tunic:items.silk_tunic, gold_bracteate:items.gold_bracteate,
          crested_helmet:items.crested_helmet, round_shield:items.round_shield };
        /* the northern people of the earlier starts count as Scandinavian too */
        [['greek', 568], ['norse', 493], ['norse', 569], ['greek', 867],
          ['north_germanic_476', 476]].forEach(function (row) {
          identity.culture = row[0];
          s.date.year = row[1];
          out.stalls.push(FB.shopStock(s, pid, 'town').offers.map(function (offer) {
            return FB.resolveItem(s, offer.ref).defId;
          }).sort());
        });
        FBDATA.items = { juliana_herbal:items.juliana_herbal };
        [[511, 'constantinople'], [512, pid], [512, 'constantinople']].forEach(function (row) {
          s.date.year = row[0];
          out.finds.push(FB.lootItem(s, 'famed', 'earth', row[1]));
        });
      } finally { FBDATA.items = items; }

      input.ordinary.concat(input.treasures).forEach(function (id) {
        const def = items[id], treasure = input.treasures.indexOf(id) >= 0;
        function need(ok, rule) { if (!ok) out.faults.push(id + ': ' + rule); }
        need(FBDATA.items_late_antique[id] === def, 'period file');
        need(def.rarity === (treasure ? 'famed' : 'fine'), 'rarity');
        need(treasure ? def.unique === true && !!def.treasure
          : def.unique === false && !def.treasure, 'kind');
        need(!def.eventOnly && !def.requiresTech && !def.artifact, 'gate');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points <= (treasure ? 3 : 2), 'skill points');
        need((def.fx.battle || 0) <= (items.spangenhelm.fx.battle || 0), 'battle');
      });

      s.date.year = 867;
      const worn = [['eagle_brooch', 'neck'], ['s_brooch', 'neck'], ['gold_foil_cross', 'neck'],
        ['avar_belt', 'waist'], ['silk_tunic', 'body'], ['gold_bracteate', 'neck'],
        ['crested_helmet', 'head'], ['codex_argenteus', 'leftHand'],
        ['juliana_herbal', 'rightHand'], ['purple_gospels', 'leftHand'],
        ['justin_cross', 'rightHand']];
      out.worn = worn.map(function (row) {
        /* the herbal was already found above */
        const ref = FB.itemOwner(s, row[0]) ? row[0] : FB.grantItem(s, row[0]);
        const equipped = FB.equipItem(s, me, row[1], ref).ok;
        FB.unequipItem(s, me, row[1]);
        const gold = s.player.gold;
        FB.sellItem(s, ref);
        return equipped && s.player.gold > gold && !FB.itemOwner(s, ref);
      });
      out.fresh = [];
      ['constantinople', 'roma', 'ravenna', 'friuli', 'uppsala'].forEach(function (county) {
        input.ordinary.concat(input.treasures).forEach(function (id) {
          if (FB.itemSoldAt(s, id, county, 'city')) out.fresh.push(id + ' ' + county);
        });
      });
      return out;
    }, { ordinary:ORDINARY, treasures:TREASURES });

    expect(result.faults).toEqual([]);
    expect(result.stalls).toEqual([
      ['round_shield', 'silk_tunic'],
      ['gold_bracteate', 'round_shield'],
      ['crested_helmet', 'round_shield'],
      ['round_shield'],
      ['gold_bracteate', 'round_shield']
    ]);
    expect(result.finds).toEqual([null, null, 'juliana_herbal']);
    expect(result.worn).toEqual(Array(11).fill(true));
    expect(result.fresh).toEqual([]);
  });

function piece(name, kind, art) {
  return {
    name:name, icon:'📌', rarity:'fine', value:30, unique:false, slot:'neck',
    fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:Object.assign({ kind:kind, metals:['#cfa843'], gems:['#8d1f2c'] }, art),
    desc:'A piece from an imported catalogue.',
    madeIn:[{ applicability:{ cultures:['english'], yearMax:900 } }]
  };
}

test('an imported pack can use the bird brooch and flat cross drawings',
  async function ({ page }, testInfo) {
    const plain = piece('Plain Foil Cross', 'pendant', { cross:true });
    delete plain.art.gems;
    await openGameWithMods(page, testInfo, {
      name:'Birds and crosses',
      items:{
        e2e_ring_pin:piece('Ring Pin', 'brooch', {}),
        e2e_bird_pin:piece('Bird Pin', 'brooch', { bird:true }),
        e2e_disc:piece('Disc Pendant', 'pendant', {}),
        e2e_set_cross:piece('Set Cross', 'pendant', { cross:true }),
        e2e_foil_cross:plain
      }
    });
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state, person = s.chars[s.player.charId];
      const ids = ['e2e_ring_pin', 'e2e_bird_pin', 'e2e_disc', 'e2e_set_cross', 'e2e_foil_cross'];
      const refs = ids.map(function (id) {
        return FB.grantItem(s, id, { quality:'plain', visualSeed:17 });
      });
      const before = JSON.stringify(s), rng = FB.getRngState();
      function picture(ref) {
        const canvas = document.createElement('canvas');
        canvas.width = 96; canvas.height = 96;
        FB.paintItem(canvas, s, ref);
        return canvas.toDataURL();
      }
      function figure(ref) {
        const canvas = document.createElement('canvas');
        canvas.width = 192; canvas.height = 360;
        FB.paintPaperDoll(canvas, person, s, { loadout:{ neck:ref } });
        return canvas.toDataURL();
      }
      const pictures = refs.map(picture);
      return {
        distinct:new Set(pictures).size,
        repeated:refs.map(picture).join() === pictures.join(),
        figures:new Set(refs.map(figure)).size,
        pure:before === JSON.stringify(s) && rng === FB.getRngState(),
        made:ids.map(function (id) { return FB.itemAvailability(s, id).ready; }),
        catalogue:FB.validateItemPresentation()
      };
    });

    expect(result).toEqual({
      distinct:5, repeated:true, figures:5, pure:true,
      made:[true, true, true, true, true], catalogue:[]
    });
  });
