'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/items_early_medieval.js', 'data/markets.js', 'data/counties.js',
  'data/settlements.js', 'js/items.js', 'js/portrait.js', 'js/mods.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
// Also loads the figure files the worn and held drawings need.
const { openGameWithMods } = require('../support/figure-files');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const GOODS = ['oval_brooches', 'silver_arm_ring', 'thor_hammer_pendant', 'english_disc_brooch',
  'moravian_globe_buttons', 'steppe_sabre', 'magyar_sabretache', 'byzantine_enamel_cross',
  'cordoban_silk_sash'];
const TREASURES = ['alfred_jewel', 'mughira_pyxis', 'paris_psalter', 'hiddensee_gold',
  'wenceslas_helmet'];

/* Opens the 867 start and leaves window.PERIOD.stock(county, kind, id), the ids
   a fresh stall there offers when the catalogue holds only that item. */
async function openStart(page, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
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
  });
}

test('867 Norse, English, Moravian, Magyar, Byzantine and Andalusi counties sell new goods',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    // item, a county that makes it, a county that does not, and why not
    const rows = [
      ['oval_brooches', 'roskilde', 'roma', 'cultures'],
      ['silver_arm_ring', 'hedeby', 'cordoba', 'cultures'],
      ['thor_hammer_pendant', 'uppsala', 'winchester', 'cultures'],
      ['english_disc_brooch', 'winchester', 'roma', 'cultures'],
      ['moravian_globe_buttons', 'veligrad', 'kiev', 'kingdoms'],
      ['steppe_sabre', 'etelkoz', 'paris', 'cultures'],
      ['byzantine_enamel_cross', 'constantinople', 'winchester', 'cultures'],
      ['cordoban_silk_sash', 'cordoba', 'baghdad', 'cultures']
    ];
    const result = await page.evaluate(function (input) {
      const s = FB.state;
      const opening = s.date.year;
      const sales = input.map(function (row) {
        const id = row[0];
        return {
          id:id,
          made:FB.itemAvailability(s, id, row[1]).ready,
          away:FB.itemAvailability(s, id, row[2]).code,
          sold:window.PERIOD.stock(row[1], 'town', id),
          unsold:window.PERIOD.stock(row[2], 'town', id)
        };
      });
      const identity = s.population.counties.uppsala.identity, faith = identity.religion;
      identity.religion = 'catholic';
      const convert = FB.itemAvailability(s, 'thor_hammer_pendant', 'uppsala').code;
      identity.religion = faith;
      return {
        opening:opening, sales:sales, convert:convert,
        // The plated pouch is a piece of the following generation.
        pouch:FB.itemAvailability(s, 'magyar_sabretache', 'etelkoz').code
      };
    }, rows);
    expect(result).toEqual({
      opening:867,
      sales:rows.map(function (row) {
        return { id:row[0], made:true, away:row[3], sold:[row[0]], unsold:[] };
      }),
      convert:'religionGroups', pouch:'yearMin'
    });
    expect(rows.map(function (row) { return row[0]; }).concat('magyar_sabretache').sort())
      .toEqual(GOODS.slice().sort());

    const dates = await page.evaluate(function () {
      const s = FB.state;
      function code(id, pid, year) {
        s.date.year = year;
        return FB.itemAvailability(s, id, pid).code;
      }
      return {
        windows:[
          ['oval_brooches', 'roskilde', 800, 1000], ['silver_arm_ring', 'hedeby', 800, 1050],
          ['thor_hammer_pendant', 'uppsala', 800, 1100],
          ['english_disc_brooch', 'winchester', 800, 950],
          ['moravian_globe_buttons', 'veligrad', 800, 950],
          ['steppe_sabre', 'etelkoz', 700, 1100], ['magyar_sabretache', 'etelkoz', 895, 1000],
          ['byzantine_enamel_cross', 'constantinople', 843, 1200]
        ].map(function (row) {
          return [row[0], code(row[0], row[1], row[2] - 1), code(row[0], row[1], row[2]),
            code(row[0], row[1], row[3]), code(row[0], row[1], row[3] + 1)];
        }),
        sash:[code('cordoban_silk_sash', 'cordoba', 821), code('cordoban_silk_sash', 'cordoba', 822)]
      };
    });
    dates.windows.forEach(function (row) {
      expect(row.slice(1), row[0]).toEqual(['yearMin', '', '', 'yearMax']);
    });
    expect(dates.sash).toEqual(['yearMin', '']);
  });

test('the new treasures turn up only at home, from their own year',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    // treasure, home county, county elsewhere, first year, needs a Christian county
    const rows = [
      ['alfred_jewel', 'winchester', 'london', 871, false],
      ['mughira_pyxis', 'cordoba', 'sevilla', 968, false],
      ['paris_psalter', 'constantinople', 'nicaea', 950, true],
      ['hiddensee_gold', 'hedeby', 'winchester', 970, false],
      ['wenceslas_helmet', 'praha', 'veligrad', 935, true]
    ];
    const result = await page.evaluate(function (input) {
      const s = FB.state;
      FBDATA.balance.itemTreasureChance = 1;
      const sales = input.map(function (row) {
        const id = row[0], home = row[1], year = row[3];
        const identity = s.population.counties[home].identity;
        // Praha opens pagan; the saint's helmet waits for a Christian town.
        if (row[4] && !FB.faithIsA(identity.religion, 'christian', s)) identity.religion = 'catholic';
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
      // Where no city stands yet, the piece can still come to hand as a find.
      const finds = input.filter(function (row) {
        return row[0] === 'hiddensee_gold' || row[0] === 'wenceslas_helmet';
      }).map(function (row) {
        const id = row[0], all = FBDATA.items, one = {};
        s.date.year = row[3];
        one[id] = all[id];
        FBDATA.items = one;
        try {
          FB.lootItem(s, 'famed', 'spoils', row[2]);
          const away = !!FB.itemOwner(s, id);
          FB.lootItem(s, 'famed', 'spoils', row[1]);
          return [id, away, !!FB.itemOwner(s, id)];
        } finally { FBDATA.items = all; }
      });
      return {
        sales:sales, finds:finds,
        cities:['winchester', 'cordoba', 'constantinople'].map(function (pid) {
          return FB.countyMarketKind(s, pid);
        })
      };
    }, rows);
    expect(result).toEqual({
      sales:rows.map(function (row) {
        return { id:row[0], city:[row[0]], town:[], away:[], otherFaith:!row[4], early:false };
      }),
      finds:[['hiddensee_gold', false, true], ['wenceslas_helmet', false, true]],
      cities:['city', 'city', 'city']
    });
    expect(rows.map(function (row) { return row[0]; }).sort()).toEqual(TREASURES.slice().sort());
  });

test('the 867 pieces keep to the ordinary item rules and stay usable far from home',
  async function ({ page }, testInfo) {
    await openStart(page, testInfo);
    const result = await page.evaluate(function (input) {
      const s = FB.state, faults = [];
      input.goods.concat(input.treasures).forEach(function (id) {
        const def = FBDATA.items[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(FBDATA.items_early_medieval[id] === def, 'period file');
        need(!def.eventOnly && !def.militaryMarket && !def.requiresTech && !def.artifact, 'gate');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points <= (def.rarity === 'fine' ? 2 : 3), 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');
        // Repeatable goods stay fine and treasures famed and single.
        need(input.treasures.indexOf(id) >= 0
          ? def.rarity === 'famed' && def.unique === true && !!def.treasure
          : def.rarity === 'fine' && def.unique === false && !def.treasure, 'kind');
      });

      s.date.year = 1300;
      const me = s.player.charId;
      const worn = [['silver_arm_ring', 'ring'], ['magyar_sabretache', 'waist'],
        ['wenceslas_helmet', 'head'], ['oval_brooches', 'neck'],
        ['steppe_sabre', 'rightHand'], ['paris_psalter', 'leftHand']].map(function (row) {
        const ref = FB.grantItem(s, row[0]);
        // London sells none of them: wrong years, culture or treasure home.
        return { ref:ref, slot:row[1], offered:FB.itemSoldAt(s, row[0], 'london', 'city'),
          equipped:FB.equipItem(s, me, row[1], ref).ok };
      });
      const learning = FB.itemBonusReadOnly(s, 'lea', me);
      const sold = worn.map(function (row) {
        FB.unequipItem(s, me, row.slot);
        return FB.sellItem(s, row.ref);
      });
      return {
        faults:faults,
        equipped:worn.map(function (row) { return row.equipped; }),
        soldHere:worn.map(function (row) { return row.offered; }),
        learning:learning, sold:sold,
        catalogue:FB.validateItemPresentation()
      };
    }, { goods:GOODS, treasures:TREASURES });
    const six = function (value) { return [value, value, value, value, value, value]; };
    expect(result).toEqual({
      faults:[], equipped:six(true), soldHere:six(false), learning:1, sold:six(true),
      catalogue:[]
    });
  });

function drawn(name, slot, art) {
  return { name:name, icon:'⭕', rarity:'fine', value:40, slot:slot, fx:{ dip:1 }, art:art,
    desc:'A piece made to be looked at.' };
}

// the art detail each imported piece turns on, and the slot that shows it
const DETAILS = [
  ['e2e_curve', 'rightHand', 'curve', { kind:'sword', metals:['#c4cacb'] }],
  ['e2e_pair', 'neck', 'oval', { kind:'brooch', metals:['#b08a48'], gems:['#2f5e83'] }],
  ['e2e_plate', 'neck', 'disc', { kind:'brooch', metals:['#c9ced0'], gems:['#2b2b30'] }],
  ['e2e_maul', 'neck', 'hammer', { kind:'pendant', metals:['#c3c8c6'] }],
  ['e2e_rood', 'neck', 'cross', { kind:'pendant', metals:['#d6b044'], gems:['#285e83'] }],
  ['e2e_beads', 'neck', 'globes', { kind:'pendant', metals:['#d1ad47'] }],
  ['e2e_tear', 'neck', 'drop', { kind:'pendant', metals:['#d6b044'], gems:['#2f6a58'] }],
  ['e2e_band', 'ring', 'arm', { kind:'ring', metals:['#c9ced0'] }],
  ['e2e_purse', 'waist', 'pouch', { kind:'belt', leathers:['#4a3021'], metals:['#c9ced0'] }],
  ['e2e_box', 'rightHand', 'lid', { kind:'vessel', metals:['#e8dcc0'], trims:['#9b8459'] }],
  ['e2e_club', 'rightHand', 'mace', { kind:'axe', metals:['#9b7b42'], woods:['#6b4a2b'] }]
];

const ART_MOD = { name:'Marsh craft', items:{} };
DETAILS.forEach(function (row) {
  const art = Object.assign({}, row[3]);
  art[row[2]] = true;
  ART_MOD.items[row[0]] = drawn('Marsh ' + row[2], row[1] === 'rightHand' ? 'hand' : row[1], art);
});
ART_MOD.items.e2e_token = Object.assign(drawn('Marsh Token', 'neck', { kind:'pendant' }), {
  madeIn:[{ applicability:{ cultures:['english'], religionGroups:['christian'], yearMin:850 } }],
  trade:'none'
});
ART_MOD.items.e2e_hoard = Object.assign(drawn('Marsh Hoard', 'neck', { kind:'brooch' }), {
  unique:true, yearMin:860, treasure:{ countyIds:['london'] }
});

test('an imported item can use the new art details and place limits',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, ART_MOD);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (input) {
      const s = FB.state, me = s.player.charId;
      function picture(ref) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        FB.paintItem(canvas, s, ref);
        return canvas.toDataURL();
      }
      function figure() {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 360;
        FB.paintPaperDoll(canvas, s.chars[me], s);
        return canvas.toDataURL();
      }
      /* The pouch hangs from the belt at the hip, where the layers dressed
         over the waist (regional over-garments, cloaks and sleeves) may
         cover it on the whole figure, so its row compares the figure's
         waist layer painted alone. */
      function waistLayer(ref) {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 360;
        FB.portraitShapes.preview(canvas, { frame:'figure', layer:'waist', slot:'waist',
          item:FB.itemSnapshot(s, ref), spec:{ sex:'m', age:30, year:867, culture:'english' } });
        return canvas.toDataURL();
      }
      const details = input.details.map(function (row) {
        const id = row[0], slot = row[1], key = row[2];
        const ref = FB.grantItem(s, id), def = FBDATA.items[id], art = def.art;
        const plain = Object.assign({}, art);
        delete plain[key];
        FB.equipItem(s, me, slot, ref);
        const worn = key === 'pouch' ? function () { return waistLayer(ref); } : figure;
        const before = [picture(ref), worn()];
        def.art = plain;
        const after = [picture(ref), worn()];
        def.art = art;
        FB.unequipItem(s, me, slot);
        return [key, before[0] !== after[0], before[1] !== after[1]];
      });
      return {
        valid:FB.mods.validate(input.mod),
        details:details,
        token:[FB.itemAvailability(s, 'e2e_token', 'london').code,
          FB.itemAvailability(s, 'e2e_token', 'paris').code],
        hoard:[FB.itemSoldAt(s, 'e2e_hoard', 'london', 'city'),
          FB.itemSoldAt(s, 'e2e_hoard', 'paris', 'city')]
      };
    }, { mod:ART_MOD, details:DETAILS });
    expect(result).toEqual({
      valid:[],
      details:DETAILS.map(function (row) { return [row[2], true, true]; }),
      token:['', 'cultures'], hoard:[true, false]
    });
  });
