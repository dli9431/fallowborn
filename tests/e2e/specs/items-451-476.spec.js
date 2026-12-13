'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_late_antique.js', 'data/map_data.js', 'data/markets.js',
  'js/items.js', 'js/portrait.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
// Also loads the figure files the worn and held drawings need.
const { openGameWithMods } = require('../support/figure-files');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page, so the cases can share workers.
test.describe.configure({ mode:'parallel' });

const ORDINARY = ['crossbow_brooch', 'official_belt', 'francisca', 'garnet_brooch',
  'solidus_pendant', 'steppe_whip', 'garnet_buckle_belt'];
const TREASURES = ['consular_diptych', 'silver_missorium', 'childeric_signet',
  'hun_period_diadem'];
const ROMAN = ['crossbow_brooch', 'official_belt'];
const ROMAN_TREASURES = ['consular_diptych', 'silver_missorium'];

/* One county for each kind of household. Frankish and Gothic courts rule
   counties of mostly Roman people; the northern county lies beyond the old
   frontier and the steppe county is on the lower Don. */
const COUNTIES = {
  roman:'ravenna', greek:'constantinople', frankish:'cologne', gothic:'toulouse',
  tournai:'ghent', northern:'uppsala', sirmium:'sirmium', steppe:'sarkel'
};
/* [county, the people it must have for the cases below to mean anything] */
const PEOPLES = {
  roman:'roman', greek:'greek', frankish:'roman', gothic:'roman', tournai:'roman',
  northern:'north_germanic_476', sirmium:'roman', steppe:'oghuric_476', persian:'persian'
};

/* Opens a dated start without a household and keeps its counties on the page. */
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
  await page.evaluate(function (counties) {
    window.ITEM_COUNTIES = Object.assign({}, counties, {
      persian:FB.world.provs.filter(function (province) {
        return !province.wasteland && FB.countyCulture(FB.state, province.id) === 'persian';
      }).map(function (province) { return province.id; }).sort()[0] || null
    });
  }, COUNTIES);
}

['451', '476'].forEach(function (start) {
  test(start + ' offers new goods to Roman, Germanic and steppe households only where they fit',
    async function ({ page }, testInfo) {
      await openDate(page, testInfo, start);
      const result = await page.evaluate(function (input) {
        const state = FB.state, counties = window.ITEM_COUNTIES;
        const out = { year:state.date.year, missing:[], made:{}, sold:{}, stalls:[],
          catalogue:FB.validateItemPresentation() };
        Object.keys(counties).forEach(function (key) {
          const pid = counties[key];
          if (!pid || !FB.world.byId[pid] || FB.world.byId[pid].wasteland) {
            out.missing.push(key);
            return;
          }
          const people = FB.countyCulture(state, pid), expected = input.peoples[key];
          if (people !== expected && !FB.cultureIsA(people, expected, state)) {
            out.missing.push(key + ' is ' + people);
          }
          out.made[key] = input.ordinary.filter(function (id) {
            return FB.itemAvailability(state, id, pid).ready;
          });
          out.sold[key] = input.treasures.filter(function (id) {
            return FB.itemSoldAt(state, id, pid, 'city');
          });
          /* a town stall never has a treasure */
          input.treasures.forEach(function (id) {
            if (FB.itemSoldAt(state, id, pid, 'town')) out.stalls.push(id + ' ' + key);
          });
        });
        return out;
      }, { ordinary:ORDINARY, treasures:TREASURES, peoples:PEOPLES });

      expect(result.year).toBe(Number(start));
      expect(result.missing).toEqual([]);
      expect(result.catalogue).toEqual([]);
      expect(result.stalls).toEqual([]);
      const frankish = ROMAN.concat('francisca', 'garnet_brooch');
      expect(result.made).toEqual({
        roman:ROMAN, greek:ROMAN,
        frankish:frankish, tournai:frankish,
        gothic:ROMAN.concat('garnet_brooch'),
        northern:['solidus_pendant'],
        /* Hun rule on the Danube has ended by the later start. */
        sirmium:start === '451' ? ROMAN.concat('garnet_buckle_belt') : ROMAN,
        steppe:['steppe_whip'],
        persian:[]
      });
      expect(result.sold).toEqual({
        roman:ROMAN_TREASURES, greek:ROMAN_TREASURES,
        frankish:ROMAN_TREASURES, tournai:ROMAN_TREASURES, gothic:ROMAN_TREASURES,
        northern:[],
        sirmium:ROMAN_TREASURES.concat('hun_period_diadem'),
        steppe:['hun_period_diadem'],
        persian:[]
      });
    });
});

/* [item, county, year, offered there]. A treasure is asked of a city. */
const DATES = [
  ['crossbow_brooch', 'roman', 550, true], ['crossbow_brooch', 'roman', 551, false],
  ['official_belt', 'roman', 600, true], ['official_belt', 'roman', 601, false],
  ['francisca', 'frankish', 600, true], ['francisca', 'frankish', 601, false],
  ['garnet_brooch', 'frankish', 700, true], ['garnet_brooch', 'frankish', 701, false],
  ['solidus_pendant', 'northern', 700, true], ['solidus_pendant', 'northern', 701, false],
  ['steppe_whip', 'steppe', 700, true], ['steppe_whip', 'steppe', 701, false],
  ['garnet_buckle_belt', 'sirmium', 469, true], ['garnet_buckle_belt', 'sirmium', 470, false],
  ['consular_diptych', 'roman', 600, true], ['consular_diptych', 'roman', 601, false],
  ['silver_missorium', 'greek', 600, true], ['silver_missorium', 'greek', 601, false],
  ['hun_period_diadem', 'sirmium', 600, true], ['hun_period_diadem', 'sirmium', 601, false],
  ['childeric_signet', 'tournai', 481, false], ['childeric_signet', 'tournai', 482, true],
  ['childeric_signet', 'tournai', 700, true], ['childeric_signet', 'tournai', 701, false],
  ['childeric_signet', 'roman', 482, false]
];

test('each new item stops, or starts, on its own year', async function ({ page }, testInfo) {
  await openDate(page, testInfo, '451');
  const wrong = await page.evaluate(function (rows) {
    return rows.filter(function (row) {
      FB.state.date.year = row[2];
      return FB.itemSoldAt(FB.state, row[0], window.ITEM_COUNTIES[row[1]], 'city') !== row[3];
    }).map(function (row) { return row.join(' '); });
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
      const out = { stalls:[], finds:[] };
      /* Local goods only: nearby counties would otherwise send theirs. */
      FBDATA.balance.itemTradeShare = 0;
      try {
        /* A catalogue no larger than any stall, so every made piece shows. */
        FBDATA.items = { crossbow_brooch:items.crossbow_brooch, francisca:items.francisca,
          steppe_whip:items.steppe_whip, round_shield:items.round_shield };
        [['roman', 476], ['frankish', 477], ['central_steppe_476', 478], ['roman', 867]]
          .forEach(function (row) {
            identity.culture = row[0];
            s.date.year = row[1];
            out.stalls.push(FB.shopStock(s, pid, 'town').offers.map(function (offer) {
              return FB.resolveItem(s, offer.ref).defId;
            }).sort());
          });
        FBDATA.items = { childeric_signet:items.childeric_signet };
        [[481, 'ghent'], [482, pid], [482, 'ghent']].forEach(function (row) {
          s.date.year = row[0];
          out.finds.push(FB.lootItem(s, 'famed', 'earth', row[1]));
        });
      } finally { FBDATA.items = items; }

      s.date.year = 867;
      const worn = [['crossbow_brooch', 'neck'], ['official_belt', 'waist'],
        ['francisca', 'rightHand'], ['steppe_whip', 'leftHand'],
        ['childeric_signet', 'ring'], ['hun_period_diadem', 'head'],
        ['garnet_brooch', 'neck'], ['solidus_pendant', 'neck'],
        ['consular_diptych', 'leftHand'], ['silver_missorium', 'rightHand'],
        ['garnet_buckle_belt', 'waist']];
      out.worn = worn.map(function (row) {
        const ref = row[0] === 'childeric_signet' ? row[0] : FB.grantItem(s, row[0]);
        const equipped = FB.equipItem(s, me, row[1], ref).ok;
        FB.unequipItem(s, me, row[1]);
        const gold = s.player.gold;
        FB.sellItem(s, ref);
        return equipped && s.player.gold > gold && !FB.itemOwner(s, ref);
      });
      out.fresh = input.filter(function (id) { return FB.itemAvailability(s, id, pid).ready; });
      return out;
    }, ORDINARY.concat(TREASURES));

    expect(result.stalls).toEqual([
      ['crossbow_brooch', 'round_shield'],
      ['francisca', 'round_shield'],
      ['round_shield', 'steppe_whip'],
      ['round_shield']
    ]);
    expect(result.finds).toEqual([null, null, 'childeric_signet']);
    expect(result.worn).toEqual(Array(11).fill(true));
    expect(result.fresh).toEqual([]);
  });

function trinket(name, kind, art) {
  return {
    name:name, icon:'📌', rarity:'fine', value:30, unique:false,
    slot:kind === 'whip' ? 'hand' : 'neck', fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:Object.assign({ kind:kind }, art), desc:'A piece from an imported catalogue.',
    madeIn:[{ applicability:{ cultures:['english'], yearMax:900 } }]
  };
}

const PALETTE = { metals:['#cfa843'], leathers:['#5b3822'] };
const SET = { metals:['#cfa843'], gems:['#8d1f2c'] };

test('an imported pack can use the brooch and whip drawings', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, {
    name:'Pins and whips',
    items:{
      e2e_pin:trinket('Plain Pin', 'brooch', PALETTE),
      e2e_bird:trinket('Bird Pin', 'brooch', SET),
      e2e_lash:trinket('Drover’s Lash', 'whip', PALETTE),
      e2e_blank:trinket('Blank Token', 'generic', PALETTE)
    }
  });
  await startDeterministicGame(page);

  const result = await page.evaluate(function () {
    const s = FB.state, person = s.chars[s.player.charId];
    const ids = ['e2e_pin', 'e2e_bird', 'e2e_lash', 'e2e_blank'];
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
    function figure(loadout) {
      const canvas = document.createElement('canvas');
      canvas.width = 192; canvas.height = 360;
      FB.paintPaperDoll(canvas, person, s, { loadout:loadout });
      return canvas.toDataURL();
    }
    const pictures = refs.map(picture);
    const bare = figure({}), pinned = figure({ neck:refs[0] }), birded = figure({ neck:refs[1] });
    return {
      distinct:new Set(pictures).size,
      repeated:refs.map(picture).join() === pictures.join(),
      figures:new Set([bare, pinned, birded]).size,
      pure:before === JSON.stringify(s) && rng === FB.getRngState(),
      made:ids.map(function (id) { return FB.itemAvailability(s, id).ready; }),
      catalogue:FB.validateItemPresentation()
    };
  });

  expect(result).toEqual({
    distinct:4, repeated:true, figures:3, pure:true,
    made:[true, true, true, true], catalogue:[]
  });
});
