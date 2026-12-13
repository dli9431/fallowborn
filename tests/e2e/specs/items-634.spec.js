'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_late_antique.js', 'data/map_data.js', 'data/markets.js',
  'data/bookmark_634.js', 'data/bookmark_634_scaffold_a.js',
  'data/bookmark_634_scaffold_b.js', 'data/bookmark_634_scaffold_c.js',
  'data/bookmark_634_scaffold_d.js', 'js/items.js', 'js/portrait.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
// Also loads the figure files the worn and held drawings need.
const { openGameWithMods } = require('../support/figure-files');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page, so the cases can share workers.
test.describe.configure({ mode:'parallel' });

const ORDINARY = ['sasanian_silver_plate', 'persian_riding_coat', 'arab_straight_sword',
  'coptic_tunic', 'garnet_cabochon_pendant', 'visigothic_buckle'];
const TREASURES = ['david_plates', 'khosrow_cup', 'crested_mask_helmet',
  'visigothic_votive_crown'];

/* Byzantine, Persian, Arabian, English and Visigothic counties, then places
   that get nothing: Syria, Rome, Frankish Aquitaine and the Saxons who stayed
   on the continent. The value is the people the county must have. */
const PEOPLES = {
  constantinople:'greek', nicosia:'greek', alexandria:'greek', fustat:'coptic',
  baghdad:'persian', isfahan:'persian',
  medina:'arabic', mecca:'arabian_476', sanaa:'south_arabian_476',
  canterbury:'saxon_476', ipswich:'saxon_476', winchester:'brittonic',
  toledo:'hispano_roman', narbonne:'gallo_roman',
  damascus:'syriac', roma:'roman', toulouse:'gallo_roman', hamburg:'saxon_476'
};
const COUNTIES = Object.keys(PEOPLES);

function byCounty(rows) {
  const out = {};
  COUNTIES.forEach(function (pid) { out[pid] = rows[pid] || []; });
  return out;
}

const PERSIAN = ['sasanian_silver_plate', 'persian_riding_coat'];
const ENGLISH = ['garnet_cabochon_pendant'];

/* Opens 634 without a household. */
async function open634(page, testInfo) {
  await openGame(page, testInfo);
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      // Hidden review dates are opened for this isolated page only.
      FBDATA.bookmarks['634'].hidden = false;
      FB.activateBookmark('634', null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { bookmarkId:'634', seed:'ITEMS-634' };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  });
}

test('634 offers each new item only to the households it fits', async function ({ page }, testInfo) {
  await open634(page, testInfo);
  const result = await page.evaluate(function (input) {
    const state = FB.state;
    const out = { year:state.date.year, wrongPeople:[], made:{}, sold:{}, stalls:[],
      catalogue:FB.validateItemPresentation() };
    input.counties.forEach(function (pid) {
      const people = FB.countyCulture(state, pid);
      if (people !== input.peoples[pid]) out.wrongPeople.push(pid + ' is ' + people);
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

    /* the church offering and the biblical plates stay among Christians */
    out.otherFaith = [['toledo', 'visigothic_votive_crown'],
      ['constantinople', 'david_plates']].map(function (row) {
      const identity = state.population.counties[row[0]].identity;
      const faith = identity.religion;
      identity.religion = 'early_islam_634';
      const sold = FB.itemSoldAt(state, row[1], row[0], 'city');
      identity.religion = faith;
      return [sold, FB.itemSoldAt(state, row[1], row[0], 'city')];
    });
    return out;
  }, { ordinary:ORDINARY, treasures:TREASURES, counties:COUNTIES, peoples:PEOPLES });

  expect(result.year).toBe(634);
  expect(result.wrongPeople).toEqual([]);
  expect(result.catalogue).toEqual([]);
  expect(result.stalls).toEqual([]);
  expect(result.made).toEqual(byCounty({
    alexandria:['coptic_tunic'], fustat:['coptic_tunic'],
    baghdad:PERSIAN, isfahan:PERSIAN,
    medina:['arab_straight_sword'], mecca:['arab_straight_sword'],
    sanaa:['arab_straight_sword'],
    canterbury:ENGLISH, ipswich:ENGLISH, winchester:ENGLISH,
    toledo:['visigothic_buckle'], narbonne:['visigothic_buckle']
  }));
  expect(result.sold).toEqual(byCounty({
    constantinople:['david_plates'], nicosia:['david_plates'],
    baghdad:['khosrow_cup'],
    canterbury:['crested_mask_helmet'], ipswich:['crested_mask_helmet'],
    winchester:['crested_mask_helmet'],
    toledo:['visigothic_votive_crown']
  }));
  expect(result.otherFaith).toEqual([[false, true], [false, true]]);
});

/* [item, county, first year, last year]. A treasure is asked of a city. */
const DATES = [
  ['sasanian_silver_plate', 'baghdad', null, 700],
  ['persian_riding_coat', 'isfahan', null, 700],
  ['arab_straight_sword', 'medina', 600, 700],
  ['coptic_tunic', 'fustat', null, 700],
  ['coptic_tunic', 'alexandria', null, 700],
  ['garnet_cabochon_pendant', 'ipswich', 630, 700],
  ['visigothic_buckle', 'toledo', 600, 700],
  ['david_plates', 'constantinople', 630, 700],
  ['khosrow_cup', 'baghdad', 628, 700],
  ['crested_mask_helmet', 'ipswich', 575, 700],
  ['visigothic_votive_crown', 'toledo', 621, 700]
];

test('each new item starts and stops on its own years', async function ({ page }, testInfo) {
  await open634(page, testInfo);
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
        FBDATA.items = { sasanian_silver_plate:items.sasanian_silver_plate,
          arab_straight_sword:items.arab_straight_sword, coptic_tunic:items.coptic_tunic,
          round_shield:items.round_shield };
        [['persian', 634], ['arabic', 634], ['coptic', 634], ['english', 634],
          ['persian', 867]].forEach(function (row) {
          identity.culture = row[0];
          s.date.year = row[1];
          /* one season's stock is kept, so each household gets a new one */
          delete s.player.shopStock;
          out.stalls.push(FB.shopStock(s, pid, 'town').offers.map(function (offer) {
            return FB.resolveItem(s, offer.ref).defId;
          }).sort());
        });
        FBDATA.items = { khosrow_cup:items.khosrow_cup };
        [[627, 'baghdad'], [634, pid], [634, 'baghdad']].forEach(function (row) {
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
      /* the early sword stays below the crucible steel that follows it */
      out.swordBelowSteel = items.arab_straight_sword.fx.battle < items.crucible_sword.fx.battle &&
        items.arab_straight_sword.value < items.crucible_sword.value;

      s.date.year = 867;
      const worn = [['sasanian_silver_plate', 'leftHand'], ['persian_riding_coat', 'body'],
        ['arab_straight_sword', 'rightHand'], ['coptic_tunic', 'body'],
        ['garnet_cabochon_pendant', 'neck'], ['visigothic_buckle', 'waist'],
        ['david_plates', 'leftHand'], ['khosrow_cup', 'rightHand'],
        ['crested_mask_helmet', 'head'], ['visigothic_votive_crown', 'leftHand']];
      out.worn = worn.map(function (row) {
        /* the cup was already found above */
        const ref = FB.itemOwner(s, row[0]) ? row[0] : FB.grantItem(s, row[0]);
        const equipped = FB.equipItem(s, me, row[1], ref).ok;
        FB.unequipItem(s, me, row[1]);
        const gold = s.player.gold;
        FB.sellItem(s, ref);
        return equipped && s.player.gold > gold && !FB.itemOwner(s, ref);
      });
      out.fresh = [];
      ['constantinople', 'baghdad', 'medina', 'canterbury', 'toledo'].forEach(function (county) {
        input.ordinary.concat(input.treasures).forEach(function (id) {
          if (FB.itemSoldAt(s, id, county, 'city')) out.fresh.push(id + ' ' + county);
        });
      });
      return out;
    }, { ordinary:ORDINARY, treasures:TREASURES });

    expect(result.faults).toEqual([]);
    expect(result.swordBelowSteel).toBe(true);
    expect(result.stalls).toEqual([
      ['round_shield', 'sasanian_silver_plate'],
      ['arab_straight_sword', 'round_shield'],
      ['coptic_tunic', 'round_shield'],
      ['round_shield'],
      ['round_shield']
    ]);
    expect(result.finds).toEqual([null, null, 'khosrow_cup']);
    expect(result.worn).toEqual(Array(10).fill(true));
    expect(result.fresh).toEqual([]);
  });

function piece(slot, kind, art) {
  return {
    name:'Imported ' + kind, icon:'📌', rarity:'fine', value:30, unique:false, slot:slot,
    fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:Object.assign({ kind:kind, metals:['#cfa843'], trims:['#7a2f2a'] }, art),
    desc:'A piece from an imported catalogue.',
    madeIn:[{ applicability:{ cultures:['english'], yearMax:900 } }]
  };
}

test('an imported pack can use the new mask, plate, crown, garment and pendant drawings',
  async function ({ page }, testInfo) {
    /* each pair differs only by the drawing field under test */
    const pairs = [
      [piece('head', 'ridgeHelm', {}), piece('head', 'ridgeHelm', { mask:true })],
      [piece('hand', 'crown', {}), piece('hand', 'crown', { hung:true })],
      [piece('hand', 'vessel', {}), piece('hand', 'vessel', { face:true })],
      [piece('hand', 'vessel', { face:true }),
        piece('hand', 'vessel', { face:true, gems:['#8d1f2c', '#e8e6da'] })],
      [piece('body', 'jack', {}), piece('body', 'jack', { bands:true })],
      [piece('body', 'jack', {}), piece('body', 'jack', { lapped:true })],
      [piece('neck', 'pendant', {}), piece('neck', 'pendant', { cabochon:true })]
    ];
    const items = {};
    pairs.forEach(function (pair, index) {
      items['e2e_plain_' + index] = pair[0];
      items['e2e_variant_' + index] = pair[1];
    });
    await openGameWithMods(page, testInfo, { name:'Seventh century drawings', items:items });
    await startDeterministicGame(page);

    const result = await page.evaluate(function (count) {
      const s = FB.state, person = s.chars[s.player.charId];
      const refs = [];
      for (let i = 0; i < count; i++) {
        refs.push(['e2e_plain_' + i, 'e2e_variant_' + i].map(function (id) {
          return FB.grantItem(s, id, { quality:'plain', visualSeed:17 });
        }));
      }
      const before = JSON.stringify(s), rng = FB.getRngState();
      function picture(ref) {
        const canvas = document.createElement('canvas');
        canvas.width = 96; canvas.height = 96;
        FB.paintItem(canvas, s, ref);
        return canvas.toDataURL();
      }
      function figure(slot, ref) {
        const canvas = document.createElement('canvas');
        canvas.width = 192; canvas.height = 360;
        const loadout = {};
        loadout[slot] = ref;
        FB.paintPaperDoll(canvas, person, s, { loadout:loadout });
        return canvas.toDataURL();
      }
      return {
        drawn:refs.map(function (pair) { return picture(pair[0]) !== picture(pair[1]); }),
        repeated:refs.every(function (pair) { return picture(pair[1]) === picture(pair[1]); }),
        maskWorn:figure('head', refs[0][0]) !== figure('head', refs[0][1]),
        pendantWorn:figure('neck', refs[6][0]) !== figure('neck', refs[6][1]),
        /* the hung crown and both face-on plates, shown beside the figure */
        held:[1, 2, 3].map(function (i) {
          return figure('rightHand', refs[i][0]) !== figure('rightHand', refs[i][1]);
        }),
        pure:before === JSON.stringify(s) && rng === FB.getRngState(),
        catalogue:FB.validateItemPresentation()
      };
    }, pairs.length);

    expect(result).toEqual({
      drawn:Array(7).fill(true), repeated:true, maskWorn:true, pendantWorn:true,
      held:[true, true, true], pure:true, catalogue:[]
    });
  });
