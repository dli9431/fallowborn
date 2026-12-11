'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_garments.js',
  'js/mods.js',
  'js/model.js',
  'js/station.js',
  'data/wardrobes.js',
  'data/wardrobes_east.js',
  'data/figure_kinds.js',
  'data/looks.js',
  'data/looks_east.js',
  'data/cultures.js',
  'data/eras.js',
  'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

/* East dress for the whole household: the women, the children and the
   under, over and cloak layers of the East wardrobes, at every bookmark.
   A commoner woman, a commoner man, a noble woman, a noble man and a child
   resolve to the expected declared kinds and layers, deterministically.
   Painting the layers belongs to the figure gallery spec. Other regional
   files add their own wardrobes, so the spec names the ids listed here and
   never loops over whole tables. Every state is staged directly; no daily
   simulation runs. */
const EAST_CULTURES = ['armenian', 'baltic', 'finnic', 'georgian', 'greek', 'khazar', 'magyar',
  'rus', 'sami', 'slavic', 'turkic'];
const YEARS_EARLY = [451, 476, 493, 568, 634, 711];
const YEARS_LATE = [800, 867, 1066, 1096, 1204, 1241];
const EAST_WARDROBES = ['east_baltic', 'east_byzantine_komnenian', 'east_byzantine_middle',
  'east_caucasus_bagratid', 'east_caucasus_early', 'east_finnic', 'east_magyar_kingdom',
  'east_roman_greek', 'east_rus_varangian', 'east_sami', 'east_slavic_early', 'east_slavic_high',
  'east_steppe_early', 'east_steppe_late'];

/* A culture and year each wardrobe dresses, for the samples. */
const SAMPLE = {
  east_roman_greek:['greek', 476], east_byzantine_middle:['greek', 867],
  east_byzantine_komnenian:['greek', 1096], east_caucasus_early:['armenian', 634],
  east_caucasus_bagratid:['armenian', 1066], east_slavic_early:['slavic', 800],
  east_slavic_high:['slavic', 1096], east_rus_varangian:['rus', 867],
  east_steppe_early:['turkic', 800], east_steppe_late:['turkic', 1204],
  east_magyar_kingdom:['magyar', 1096], east_baltic:['baltic', 867],
  east_finnic:['finnic', 867], east_sami:['sami', 867]
};

/* What each wardrobe dresses, by the garment (a declared kind or the
   built-in shape) and the layers of: a commoner man (m), a commoner woman
   (w), a landed man (M) and landed woman (W) of the same station, a boy and
   a girl of the people, and a gentle boy (B) and girl (G). cloakM and
   cloakW are the landed man's and woman's cloak kinds, overW the landed
   woman's over kind, and common the one cloak kind the people wear, rolled
   per person. girlHead is the headwear of the gentle girl. */
const EXPECT = {
  east_roman_greek:{ m:'lateTunic', w:'gown', M:'chlamys', W:'dalmatica', boy:'tunic', girl:'gown',
    B:'dalmatic', G:'gown', cloakM:'', cloakW:'', overW:'', common:'hoodedCloak', girlHead:'fillet' },
  east_byzantine_middle:{ m:'tunic', w:'gown', M:'chlamys', W:'dalmatica', boy:'tunic', girl:'gown',
    B:'dalmatic', G:'gown', cloakM:'', cloakW:'', overW:'', common:'hoodedCloak', girlHead:'fillet' },
  east_byzantine_komnenian:{ m:'tunic', w:'gown', M:'caftan', W:'dalmatica', boy:'tunic', girl:'gown',
    B:'dalmatic', G:'gown', cloakM:'semicircularCloak', cloakW:'', overW:'', common:'hoodedCloak',
    girlHead:'fillet' },
  east_caucasus_early:{ m:'tunic', w:'robe', M:'qaba', W:'robe', boy:'tunic', girl:'gown',
    B:'coat', G:'gown', cloakM:'semicircularCloak', cloakW:'', overW:'', common:'hoodedCloak',
    girlHead:'fillet' },
  east_caucasus_bagratid:{ m:'tunic', w:'robe', M:'qaba', W:'dalmatica', boy:'tunic', girl:'gown',
    B:'coat', G:'gown', cloakM:'semicircularCloak', cloakW:'', overW:'', common:'hoodedCloak',
    girlHead:'fillet' },
  east_slavic_early:{ m:'tunic', w:'gown', M:'caftan', W:'gown', boy:'tunic', girl:'gown',
    B:'coat', G:'gown', cloakM:'pinnedCloak', cloakW:'pinnedCloak', overW:'', common:'hoodedCloak',
    girlHead:'fillet' },
  east_slavic_high:{ m:'tunic', w:'gown', M:'caftan', W:'dalmatica', boy:'tunic', girl:'gown',
    B:'coat', G:'gown', cloakM:'pinnedCloak', cloakW:'pinnedCloak', overW:'', common:'hoodedCloak',
    girlHead:'fillet' },
  east_rus_varangian:{ m:'tunic', w:'apronDress', M:'chlamys', W:'apronDress', boy:'tunic',
    girl:'gown', B:'coat', G:'gown', cloakM:'', cloakW:'pinnedCloak', overW:'', common:'pinnedCloak',
    girlHead:'none' },
  east_steppe_early:{ m:'caftan', w:'wrapCoat', M:'caftan', W:'caftan', boy:'ridingCoat',
    girl:'wrapCoat', B:'ridingCoat', G:'wrapCoat', cloakM:'cape', cloakW:'cape', overW:'',
    common:'hoodedCloak', girlHead:'none' },
  east_steppe_late:{ m:'caftan', w:'wrapCoat', M:'qaba', W:'qaba', boy:'ridingCoat',
    girl:'wrapCoat', B:'ridingCoat', G:'wrapCoat', cloakM:'cape', cloakW:'cape', overW:'',
    common:'hoodedCloak', girlHead:'none' },
  east_magyar_kingdom:{ m:'tunic', w:'gown', M:'court', W:'court', boy:'tunic', girl:'gown',
    B:'coat', G:'gown', cloakM:'semicircularCloak', cloakW:'semicircularCloak', overW:'surcoat',
    common:'hoodedCloak', girlHead:'none' },
  east_baltic:{ m:'tunic', w:'robe', M:'chlamys', W:'robe', boy:'tunic', girl:'gown',
    B:'tunic', G:'gown', cloakM:'', cloakW:'pinnedCloak', overW:'', common:'pinnedCloak',
    girlHead:'none' },
  east_finnic:{ m:'tunic', w:'apronDress', M:'chlamys', W:'apronDress', boy:'tunic', girl:'gown',
    B:'tunic', G:'gown', cloakM:'', cloakW:'pinnedCloak', overW:'', common:'pinnedCloak',
    girlHead:'none' },
  east_sami:{ m:'tunic', w:'coat', M:'tunic', W:'coat', boy:'tunic', girl:'coat',
    B:'tunic', G:'coat', cloakM:'hoodedCloak', cloakW:'hoodedCloak', overW:'', common:'hoodedCloak',
    girlHead:'none' }
};

/* A second, independent configuration through a real JSON import: one East
   wardrobe replaced whole by id, with different women's, children's and
   layer rules. */
const layersMod = JSON.parse(JSON.stringify({
  name:'East layers probe',
  wardrobes:{
    east_rus_varangian:{
      dresses:[{ culture:'rus', yearMax:987,
        basis:{ from:'rus', year:950, reason:'A probe dress for the layers import test.' } }],
      garments:[
        { child:true, garment:'ridingCoat', color:[120, 90, 60] },
        { female:true, garment:'wrapCoat', color:[130, 100, 80] },
        { station:'isLanded', garment:'robeOfHonour', color:[110, 40, 60] },
        { garment:'coat', color:[100, 90, 70] }
      ],
      under:[{ female:true, kind:'undertunic', color:[240, 236, 220] }],
      over:[{ station:'isLanded', kind:'burnous', color:[60, 60, 90] }],
      cloak:[
        { station:'isLanded', kind:'furMantle', color:[200, 190, 170] },
        { female:false, kind:'cape', color:[90, 80, 70] }
      ],
      trim:[{ color:[120, 40, 40] }],
      fur:[{ color:[90, 70, 50] }],
      headwear:[
        { child:true, headwear:'fillet' },
        { female:true, minAge:22, headwear:'kerchief' },
        { headwear:'cap' }
      ]
    }
  }
}));

/* Shared page helpers, installed as window.__eastLayers in each page. */
function installHelpers(input) {
  const E = { faith:input.faith };
  E.era = function (year) {
    return year < 600 ? 'late_antique' : year < 1066 ? 'early_medieval' : 'high_medieval';
  };
  /* A read-only campaign state for a year: no realms, so no foreign court. */
  E.preview = function (year) {
    return { start:{ id:'867', era:E.era(year) }, date:{ year:year, season:0, day:1 },
      chars:{}, itemInstances:{}, player:null };
  };
  E.person = function (id, sex, age, year, culture, religion) {
    return { id:id, name:'East ' + id, sex:sex, born:year - age, culture:culture,
      religion:religion || E.faith, dyn:'of Dress', health:8, traits:[], station:0, role:'none' };
  };
  E.opts = function (tier) {
    return { loadout:{}, tier:tier || 0, profession:'none' };
  };
  E.look = function (id, sex, age, year, culture, tier, religion) {
    const c = E.person(id, sex, age, year, culture, religion);
    const spec = FB.characterLook(c, year, E.preview(year), E.opts(tier));
    const layers = spec.layers || {};
    function layer(name) { return layers[name] ? layers[name].kind : ''; }
    return { garment:spec.cloth.figureKind || spec.cloth.kind, headwear:spec.headwear,
      under:layer('under'), over:layer('over'), cloak:layer('cloak'),
      layerKeys:Object.keys(layers).sort().join(','),
      underColor:layers.under ? layers.under.raw.join(',') : '',
      overColor:layers.over ? layers.over.raw.join(',') : '',
      cloakColor:layers.cloak ? layers.cloak.raw.join(',') : '',
      landed:!!FB.station.isLanded(spec, null), royal:!!FB.station.isRoyal(spec, null),
      imperial:!!FB.station.isImperial(spec, null), rulesRealm:!!FB.station.rulesRealm(spec, null) };
  };
  E.wardrobeOf = function (id, sex, age, year, culture, tier) {
    const c = E.person(id, sex, age, year, culture);
    const why = FB.periodDress.explain(c, year, E.preview(year), E.opts(tier));
    return why.parts ? why.parts.garments.wardrobe : '';
  };
  /* The first rank of 4, 3, 5 or 2 that holds land without ruling a realm
     or an empire, so the noble rows do not depend on one ladder. */
  E.nobleTier = function (year, culture) {
    const tiers = [4, 3, 5, 2];
    for (let i = 0; i < tiers.length; i++) {
      const probe = E.look('probe-' + tiers[i], 'm', 30, year, culture, tiers[i]);
      if (probe.landed && !probe.royal && !probe.imperial) return tiers[i];
    }
    return -1;
  };
  E.roots = function () {
    return JSON.stringify([FBDATA.wardrobes, FBDATA.figureKinds]) + '|' +
      JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  window.__eastLayers = E;
}
const HELPER_INPUT = { faith:'tengri' };

test('every East wardrobe declares women, children and under, over and cloak rules with declared kinds',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, HELPER_INPUT);
    const result = await page.evaluate(function (input) {
      const E = window.__eastLayers;
      const before = E.roots();
      const banned = ['tunic', 'lateTunic', 'lateMilitary', 'gambeson', 'doublet', 'cote', 'cassock'];
      const out = { faults:FB.validateWardrobeData(), wardrobeIds:Object.keys(FBDATA.wardrobes_east).sort(),
        problems:[] };
      input.wardrobes.forEach(function (id) {
        const w = FBDATA.wardrobes_east[id];
        if (!w) { out.problems.push(id + ' missing'); return; }
        ['under', 'cloak'].forEach(function (layer) {
          if (!Array.isArray(w[layer]) || !w[layer].length) out.problems.push(id + ' lacks ' + layer);
        });
        ['under', 'over', 'cloak'].forEach(function (layer) {
          (w[layer] || []).forEach(function (rule) {
            const record = FB.figureKinds.get(rule.kind);
            if (!record || record.layer !== layer) out.problems.push(id + ' ' + layer + ' kind ' + rule.kind);
            if (rule.child !== false) out.problems.push(id + ' ' + layer + ' rule for children');
          });
        });
        const garments = w.garments;
        const children = garments.filter(function (rule) { return rule.child === true; });
        const girls = children.filter(function (rule) { return rule.female === true; });
        if (children.length < 4 || girls.length < 2) out.problems.push(id + ' children rules ' + children.length);
        /* Children precede the rank rules, so a gentle heir never wears court dress. */
        const firstAdult = garments.findIndex(function (rule) {
          return rule.station === 'isImperial' || rule.station === 'isRoyal' || rule.child === undefined &&
            rule.female === true;
        });
        const lastChild = garments.map(function (rule) { return rule.child === true; }).lastIndexOf(true);
        if (firstAdult >= 0 && lastChild > firstAdult) out.problems.push(id + ' children after adults');
        /* Women never wear a man's knee-length tunic. */
        garments.forEach(function (rule) {
          if (rule.female === true && rule.child !== true && banned.indexOf(rule.garment) >= 0) {
            out.problems.push(id + ' woman in ' + rule.garment);
          }
        });
        /* Women's head coverings begin at 22 years. */
        w.headwear.forEach(function (rule) {
          if (rule.female === true && rule.child !== true && rule.headwear === 'veil' &&
              rule.minAge === undefined && rule.roll === undefined) out.problems.push(id + ' bare veil rule');
        });
      });
      out.pure = E.roots() === before;
      return out;
    }, { wardrobes:EAST_WARDROBES });
    expect(result.faults).toEqual([]);
    expect(result.wardrobeIds).toEqual(EAST_WARDROBES);
    expect(result.problems).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* The wardrobes the eleven cultures reach at each half's bookmarks. */
const SEEN_EARLY = ['east_baltic', 'east_byzantine_middle', 'east_caucasus_early', 'east_finnic',
  'east_roman_greek', 'east_rus_varangian', 'east_sami', 'east_slavic_early', 'east_steppe_early'];
const SEEN_LATE = EAST_WARDROBES.filter(function (id) { return id !== 'east_roman_greek'; });

[['early', YEARS_EARLY, SEEN_EARLY], ['late', YEARS_LATE, SEEN_LATE]].forEach(function (half) {
  test('East commoner and noble women, men and children resolve to their kinds and layers at the ' +
    half[0] + ' bookmarks',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, HELPER_INPUT);
    const result = await page.evaluate(function (input) {
      const E = window.__eastLayers, expectTable = input.expect;
      const before = E.roots();
      const out = { faults:[], checked:0, wardrobes:{} };
      function want(label, got, expected) {
        if (got !== expected) out.faults.push(label + ': ' + got + ' not ' + expected);
      }
      function cloakWithin(label, got, allowed) {
        if (got !== '' && got !== allowed) out.faults.push(label + ': cloak ' + got + ' not ' + allowed);
      }
      function resolve(culture, year) {
        const noble = E.nobleTier(year, culture);
        const label = culture + '@' + year;
        if (noble < 0) { out.faults.push(label + ': no noble rank'); return null; }
        const who = {
          m:E.look('m-' + label, 'm', 30, year, culture, 0),
          w:E.look('w-' + label, 'f', 30, year, culture, 0),
          M:E.look('M-' + label, 'm', 30, year, culture, noble),
          W:E.look('W-' + label, 'f', 30, year, culture, noble),
          boy:E.look('boy-' + label, 'm', 8, year, culture, 0),
          girl:E.look('girl-' + label, 'f', 8, year, culture, 0),
          B:E.look('B-' + label, 'm', 8, year, culture, noble),
          G:E.look('G-' + label, 'f', 8, year, culture, noble)
        };
        who.wardrobe = E.wardrobeOf('m-' + label, 'm', 30, year, culture, 0);
        who.noble = noble;
        return who;
      }
      input.cultures.forEach(function (culture) {
        input.years.forEach(function (year) {
          const label = culture + '@' + year;
          const who = resolve(culture, year);
          if (!who) return;
          out.checked++;
          const ex = expectTable[who.wardrobe];
          if (!ex) { out.faults.push(label + ': wardrobe ' + who.wardrobe); return; }
          out.wardrobes[who.wardrobe] = true;
          ['m', 'w', 'M', 'W', 'boy', 'girl', 'B', 'G'].forEach(function (key) {
            want(label + ':' + key + ' garment', who[key].garment, ex[key]);
          });
          /* Layers: the women's chemise, the gentle's undertunic, the rank cloak. */
          want(label + ':m under', who.m.under, '');
          want(label + ':w under', who.w.under, 'undertunic');
          want(label + ':M under', who.M.under, 'undertunic');
          want(label + ':W under', who.W.under, 'undertunic');
          want(label + ':m over', who.m.over, '');
          want(label + ':w over', who.w.over, '');
          want(label + ':M over', who.M.over, '');
          want(label + ':W over', who.W.over, ex.overW);
          want(label + ':M cloak', who.M.cloak, ex.cloakM);
          want(label + ':W cloak', who.W.cloak, ex.cloakW);
          cloakWithin(label + ':m', who.m.cloak, ex.common);
          cloakWithin(label + ':w', who.w.cloak, ex.common);
          ['boy', 'girl', 'B', 'G'].forEach(function (key) {
            want(label + ':' + key + ' layers', who[key].layerKeys, '');
          });
          /* A woman of the people is never dressed as her man. */
          if (who.w.garment === who.m.garment && who.wardrobe !== 'east_steppe_early' &&
              who.wardrobe !== 'east_steppe_late') {
            out.faults.push(label + ': woman wears ' + who.w.garment + ' like the man');
          }
          /* The same people resolve the same twice. */
          const again = resolve(culture, year);
          if (JSON.stringify(again) !== JSON.stringify(who)) out.faults.push(label + ': not deterministic');
        });
      });
      out.seen = Object.keys(out.wardrobes).sort();
      out.pure = E.roots() === before;
      return out;
    }, { cultures:EAST_CULTURES, years:half[1], expect:EXPECT });
    expect(result.faults).toEqual([]);
    expect(result.checked).toBe(EAST_CULTURES.length * half[1].length);
    expect(result.seen).toEqual(half[2]);
    expect(result.pure).toBe(true);
  });
});

test('East head coverings follow age, children go bareheaded and the Byzantine court hats resolve',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, HELPER_INPUT);
    const result = await page.evaluate(function (input) {
      const E = window.__eastLayers;
      const before = E.roots();
      const out = { faults:[], sampled:0, reached:[], cloaks:[] };
      Object.keys(input.sample).sort().forEach(function (wid) {
        const culture = input.sample[wid][0], year = input.sample[wid][1];
        const label = wid + ' ' + culture + '@' + year;
        const ex = input.expect[wid];
        if (E.wardrobeOf('s-' + wid, 'm', 30, year, culture, 0) !== wid) {
          out.faults.push(label + ': wrong wardrobe');
          return;
        }
        out.reached.push(wid);
        out.sampled++;
        const noble = E.nobleTier(year, culture);
        /* Women of 22 and over are covered, at every rank. */
        [0, noble].forEach(function (tier) {
          [22, 30, 55].forEach(function (age) {
            const look = E.look('matron-' + wid + '-' + tier + '-' + age, 'f', age, year, culture, tier);
            if (!look.headwear || look.headwear === 'none') {
              out.faults.push(label + ': woman of ' + age + ' at rank ' + tier + ' bareheaded');
            }
          });
        });
        /* Children of the people are bareheaded; a gentle girl wears the wardrobe's own band. */
        ['m', 'f'].forEach(function (sex) {
          [4, 12].forEach(function (age) {
            const look = E.look('child-' + wid + '-' + sex + age, sex, age, year, culture, 0);
            if (look.headwear !== 'none') out.faults.push(label + ': child ' + sex + age + ' in ' + look.headwear);
          });
        });
        const girl = E.look('girl-' + wid, 'f', 8, year, culture, noble);
        if (ex.girlHead === 'fillet' && girl.headwear !== 'fillet') {
          out.faults.push(label + ': gentle girl in ' + girl.headwear);
        }
        /* Girls under 22 wear no matron's covering in the Byzantine, Caucasian and Slavic wardrobes. */
        if (ex.girlHead === 'fillet') {
          [16, 19].forEach(function (age) {
            const look = E.look('maiden-' + wid + '-' + age, 'f', age, year, culture, 0);
            if (look.headwear !== 'none' && look.headwear !== 'fillet') {
              out.faults.push(label + ': maiden of ' + age + ' in ' + look.headwear);
            }
          });
        }
        /* The commoner cloak varies by person and stays within the wardrobe's kind. */
        ['m', 'f'].forEach(function (sex) {
          let wearing = 0, bare = 0;
          for (let i = 0; i < 40; i++) {
            const look = E.look('cloak-' + wid + '-' + sex + '-' + i, sex, 30, year, culture, 0);
            if (look.cloak === ex.common) wearing++;
            else if (look.cloak === '') bare++;
            else out.faults.push(label + ': cloak ' + look.cloak + ' for ' + sex);
          }
          out.cloaks.push(wid + ':' + sex + ':' + (wearing > 0) + ':' + (bare > 0));
        });
      });
      /* The kamelaukion is the imperial headdress and the skaranikon the
         brimmed court hat, as the imperial crown and the cap. */
      const emperor867 = E.look('emp-867', 'm', 40, 867, 'greek', 7);
      const emperor1096 = E.look('emp-1096', 'm', 40, 1096, 'greek', 7);
      const empress1204 = E.look('empress-1204', 'f', 40, 1204, 'georgian', 7);
      out.emperor867 = emperor867.imperial;
      out.imperial = [emperor867, emperor1096, empress1204].filter(function (look) {
        return look.imperial;
      }).map(function (look) { return look.headwear; });
      [1096, 1204, 1241].forEach(function (year) {
        ['greek', 'georgian'].forEach(function (culture) {
          const noble = E.nobleTier(year, culture);
          const lord = E.look('lord-' + year + culture, 'm', 40, year, culture, noble);
          const expected = lord.rulesRealm ? 'circlet' : 'cap';
          if (lord.headwear !== expected) out.faults.push(culture + '@' + year + ': lord in ' + lord.headwear);
        });
      });
      const earlier = E.look('lord-867', 'm', 40, 867, 'greek', E.nobleTier(867, 'greek'));
      out.earlierLord = earlier.headwear !== 'cap';
      /* The same faith cover still wins over the wardrobe's own rules. */
      const orthodox = E.look('orthodox-867', 'f', 30, 867, 'greek', 0, 'orthodox');
      out.orthodox = !!orthodox.headwear && orthodox.headwear !== 'none';
      out.pure = E.roots() === before;
      return out;
    }, { sample:SAMPLE, expect:EXPECT });
    expect(result.faults).toEqual([]);
    expect(result.sampled).toBe(EAST_WARDROBES.length);
    expect(result.reached.sort()).toEqual(EAST_WARDROBES);
    /* Every wardrobe has both cloaked and uncloaked people among men and, but for
       the Baltic women's shawl, among women. */
    result.cloaks.forEach(function (row) {
      const parts = row.split(':');
      const always = parts[0] === 'east_baltic' && parts[1] === 'f';
      expect(row, row).toBe(parts[0] + ':' + parts[1] + ':true:' + (always ? 'false' : 'true'));
    });
    expect(result.emperor867).toBe(true);
    result.imperial.forEach(function (headwear) { expect(headwear).toBe('imperial'); });
    expect(result.earlierLord).toBe(true);
    expect(result.orthodox).toBe(true);
    expect(result.pure).toBe(true);
  });

test('an imported JSON mod gives one East wardrobe different women, children and layers',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [layersMod]);
    await page.evaluate(installHelpers, HELPER_INPUT);
    const result = await page.evaluate(function () {
      const E = window.__eastLayers;
      const before = E.roots();
      const noble = E.nobleTier(950, 'rus');
      const out = {
        installed:FB.mods.count(), faults:FB.validateWardrobeData(), noble:noble >= 0,
        woman:E.look('mod-w', 'f', 30, 950, 'rus', 0, 'slavic_pagan'),
        man:E.look('mod-m', 'm', 30, 950, 'rus', 0, 'slavic_pagan'),
        landedMan:E.look('mod-M', 'm', 30, 950, 'rus', noble, 'slavic_pagan'),
        landedWoman:E.look('mod-W', 'f', 30, 950, 'rus', noble, 'slavic_pagan'),
        boy:E.look('mod-b', 'm', 8, 950, 'rus', 0, 'slavic_pagan'),
        girl:E.look('mod-g', 'f', 8, 950, 'rus', 0, 'slavic_pagan'),
        slavicWoman:E.look('mod-sw', 'f', 30, 950, 'slavic', 0, 'slavic_pagan'),
        slavicMan:E.look('mod-sm', 'm', 30, 950, 'slavic', 0, 'slavic_pagan')
      };
      out.again = JSON.stringify(E.look('mod-w', 'f', 30, 950, 'rus', 0, 'slavic_pagan')) ===
        JSON.stringify(out.woman);
      out.pure = E.roots() === before;
      return out;
    });
    expect(result.installed).toBe(1);
    expect(result.faults).toEqual([]);
    expect(result.noble).toBe(true);
    expect(result.woman).toMatchObject({ garment:'wrapCoat', headwear:'kerchief', under:'undertunic',
      underColor:'240,236,220', over:'', cloak:'' });
    expect(result.man).toMatchObject({ garment:'coat', headwear:'cap', under:'', over:'', cloak:'cape',
      cloakColor:'90,80,70' });
    expect(result.landedMan).toMatchObject({ garment:'robeOfHonour', over:'burnous', overColor:'60,60,90',
      cloak:'furMantle', cloakColor:'200,190,170', under:'' });
    expect(result.landedWoman).toMatchObject({ garment:'wrapCoat', over:'burnous', cloak:'furMantle',
      under:'undertunic' });
    expect(result.boy).toMatchObject({ garment:'ridingCoat', headwear:'fillet', under:'', cloak:'cape' });
    expect(result.girl).toMatchObject({ garment:'ridingCoat', headwear:'fillet', under:'undertunic', cloak:'' });
    /* The other Slavic wardrobe keeps its own women and men. */
    expect(result.slavicWoman).toMatchObject({ garment:'gown', under:'undertunic' });
    expect(result.slavicMan.garment).toBe('tunic');
    expect(result.again).toBe(true);
    expect(result.pure).toBe(true);
  });
