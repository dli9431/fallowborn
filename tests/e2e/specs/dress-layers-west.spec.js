'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_garments.js',
  'js/station.js',
  'js/mods.js',
  'js/model.js',
  'data/eras.js',
  'data/figure_kinds.js',
  'data/looks.js',
  'data/looks_west.js',
  'data/wardrobes.js',
  'data/wardrobes_west.js',
  'data/cultures.js',
  'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

/* Fixed lists, so regional data added elsewhere does not change what this
   spec checks. */
const WEST = ['roman', 'italian', 'lombard', 'iberian', 'basque', 'occitan', 'gothic', 'vandal',
  'burgundian', 'suevic', 'rugian', 'frankish', 'german', 'norman', 'ashkenazi', 'english', 'norse',
  'gaelic', 'brezhon'];
const BOOKMARKS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const WARDROBES = ['west_late_roman', 'west_germanic_migration', 'west_romance_early', 'west_romance_high',
  'west_early_medieval', 'west_high_medieval', 'west_norse', 'west_celtic', 'west_ashkenazi'];

/* The five characters of the card plus the serf woman of the owner's review
   (Ada), a commoner boy and a noble girl. station is the opts tier: 0 serf,
   1 freeholder, 3 the first noble rank. */
const PERSONAS = {
  cw:{ sex:'f', age:28, tier:1 },
  sw:{ sex:'f', age:16, tier:0 },
  cm:{ sex:'m', age:30, tier:1 },
  nw:{ sex:'f', age:32, tier:3 },
  nm:{ sex:'m', age:34, tier:3 },
  girl:{ sex:'f', age:8, tier:1 },
  boy:{ sex:'m', age:8, tier:1 },
  ngirl:{ sex:'f', age:8, tier:3 }
};

/* Expected body kind | under | over | cloak for each persona in each
   wardrobe; '-' is an empty layer. The two noble ranks differ by ladder:
   L is the feudal one (rank 3 is a landed baron), G the late antique one
   (rank 3 is gentle but not landed, used until 649). The body kind is the
   declared figure kind when the wardrobe names one, else the built-in
   garment. */
const COMMON = {
  cw:'gown|undertunic|-|hoodedCloak',
  sw:'gown|undertunic|-|-',
  cm:'tunic|undertunic|-|hoodedCloak',
  girl:'gown|-|-|-',
  boy:'tunic|-|-|-'
};
function merge(base, extra) { return Object.assign({}, base, extra); }
const PINNED = { cw:'gown|undertunic|-|pinnedCloak', cm:'tunic|undertunic|-|pinnedCloak' };
const EXPECTED = {
  west_late_roman:{
    all:merge(COMMON, { cm:'lateTunic|undertunic|-|hoodedCloak', boy:'lateTunic|-|-|-' }),
    L:{ nw:'dalmatica|undertunic|-|semicircularCloak', nm:'chlamys|undertunic|-|-',
      ngirl:'gown|undertunic|-|semicircularCloak' },
    G:{ nw:'dalmatica|undertunic|-|semicircularCloak', nm:'lateCivil|undertunic|-|pinnedCloak',
      ngirl:'gown|undertunic|-|semicircularCloak' }
  },
  west_germanic_migration:{
    all:merge(COMMON, { cw:'apronDress|undertunic|-|pinnedCloak', sw:'apronDress|undertunic|-|-',
      cm:'lateTunic|undertunic|-|pinnedCloak', boy:'lateTunic|-|-|-' }),
    L:{ nw:'apronDress|undertunic|-|pinnedCloak', nm:'lateMantle|undertunic|-|-',
      ngirl:'gown|undertunic|-|pinnedCloak' },
    G:{ nw:'apronDress|undertunic|-|pinnedCloak', nm:'lateTunic|undertunic|-|pinnedCloak',
      ngirl:'gown|undertunic|-|pinnedCloak' }
  },
  west_romance_early:{
    all:merge(COMMON, {}),
    L:{ nw:'dalmatica|undertunic|-|semicircularCloak', nm:'lateMantle|undertunic|-|-',
      ngirl:'gown|undertunic|-|semicircularCloak' },
    G:{ nw:'gown|undertunic|-|semicircularCloak', nm:'tunic|undertunic|-|pinnedCloak',
      ngirl:'gown|undertunic|-|semicircularCloak' }
  },
  west_romance_high:{
    all:merge(COMMON, {}),
    L:{ nw:'gown|undertunic|surcoat|semicircularCloak', nm:'cote|undertunic|surcoat|semicircularCloak',
      ngirl:'gown|undertunic|-|semicircularCloak' }
  },
  west_early_medieval:{
    all:merge(COMMON, {}),
    L:{ nw:'gown|undertunic|-|semicircularCloak', nm:'cote|undertunic|-|semicircularCloak',
      ngirl:'gown|undertunic|-|semicircularCloak' },
    G:{ nw:'gown|undertunic|-|pinnedCloak', nm:'cote|undertunic|-|pinnedCloak',
      ngirl:'gown|undertunic|-|pinnedCloak' }
  },
  west_high_medieval:{
    all:merge(COMMON, {}),
    L:{ nw:'gown|undertunic|surcoat|semicircularCloak', nm:'cote|undertunic|surcoat|semicircularCloak',
      ngirl:'gown|undertunic|-|semicircularCloak' }
  },
  west_norse:{
    all:merge(COMMON, { cw:'apronDress|undertunic|-|pinnedCloak', sw:'apronDress|undertunic|-|-',
      cm:PINNED.cm }),
    L:{ nw:'apronDress|undertunic|-|pinnedCloak', nm:'cote|undertunic|-|pinnedCloak',
      ngirl:'gown|undertunic|-|pinnedCloak' },
    G:{ nw:'apronDress|undertunic|-|pinnedCloak', nm:'tunic|undertunic|-|pinnedCloak',
      ngirl:'gown|undertunic|-|pinnedCloak' }
  },
  west_celtic:{
    all:merge(COMMON, { cw:PINNED.cw, cm:PINNED.cm }),
    L:{ nw:'gown|undertunic|-|pinnedCloak', nm:'lateMantle|undertunic|-|-', ngirl:'gown|undertunic|-|pinnedCloak' },
    G:{ nw:'gown|undertunic|-|pinnedCloak', nm:'lateMantle|undertunic|-|-', ngirl:'gown|undertunic|-|pinnedCloak' }
  },
  west_ashkenazi:{
    all:merge(COMMON, {}),
    L:{ nw:'gown|undertunic|-|semicircularCloak', nm:'cote|undertunic|-|semicircularCloak',
      ngirl:'gown|undertunic|-|semicircularCloak' },
    G:{ nw:'gown|undertunic|-|semicircularCloak', nm:'cote|undertunic|-|semicircularCloak',
      ngirl:'gown|undertunic|-|semicircularCloak' }
  }
};
/* The head coverings an adult woman may wear in the West wardrobes: a
   crespine is the net of a woman of rank. */
const COVERINGS = ['veil', 'maphorion', 'kerchief', 'wimple', 'crespine'];
const INPUT = { west:WEST, wardrobes:WARDROBES, bookmarks:BOOKMARKS, personas:PERSONAS,
  expected:EXPECTED, coverings:COVERINGS };

/* Shared page helpers, installed as window.__layers in each page. */
function installHelpers(input) {
  const own = Object.prototype.hasOwnProperty;
  const preview = function (bookmarkId, year) {
    return { start:{ id:String(bookmarkId) }, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, sex, age, year, culture) {
    return { id:id, name:'Layers ' + id, sex:sex, born:year - age, culture:culture,
      religion:culture === 'ashkenazi' ? 'jewish' : 'catholic',
      dyn:'of Dress', health:8, traits:[], station:3, role:'none' };
  };
  /* Only the base and West wardrobes, so other regions' data cannot move
     what this spec checks. */
  const isolate = function () {
    const saved = FBDATA.wardrobes;
    const wardrobes = {};
    Object.keys(saved).forEach(function (id) {
      const w = saved[id];
      if (input.wardrobes.indexOf(id) >= 0 || !Array.isArray(w.dresses)) wardrobes[id] = w;
    });
    FBDATA.wardrobes = wardrobes;
    return function () { FBDATA.wardrobes = saved; };
  };
  /* The resolved dress of one persona: wardrobe, the body kind and the
     under, over and cloak kinds, plus the head covering. */
  const resolve = function (id, key, culture, year, state) {
    const p = input.personas[key];
    const c = person(id + '-' + key, p.sex, p.age, year, culture);
    const look = FB.characterLook(c, year, state, { loadout:{}, tier:p.tier, profession:'none' });
    const layers = look.layers || {};
    const kinds = ['under', 'over', 'cloak'].map(function (layer) {
      return layers[layer] ? layers[layer].kind : '-';
    });
    return { wardrobe:look.wardrobe, head:look.headwear, landed:!!FB.station.isLanded(look, null),
      gentle:!!FB.station.isGentle(look, null), layers:layers,
      text:[look.cloth.figureKind || look.cloth.kind].concat(kinds).join('|') };
  };
  /* The expected text of a persona in a wardrobe at a rank. */
  const expectedText = function (wardrobe, key, landed) {
    const row = input.expected[wardrobe];
    if (!row) return null;
    if (own.call(row.all, key)) return row.all[key];
    const rank = row[landed ? 'L' : 'G'];
    return rank && own.call(rank, key) ? rank[key] : null;
  };
  window.__layers = { preview:preview, person:person, isolate:isolate, resolve:resolve,
    expectedText:expectedText };
}

/* One slice of the West cultures at every bookmark: each persona resolves
   to its wardrobe's expected kinds and layers, twice the same, and for a
   second identity of the same persona. */
async function checkGrid(page, testInfo, cultures) {
  await openGame(page, testInfo);
  await page.evaluate(installHelpers, INPUT);
  const result = await page.evaluate(function (args) {
    const input = args.input, L = window.__layers;
    const before = JSON.stringify(FBDATA.wardrobes);
    const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
    const restore = L.isolate();
    const out = { checked:0, wrong:[], unstable:[], covers:[], declared:[], seen:{} };
    try {
      args.cultures.forEach(function (culture) {
        input.bookmarks.forEach(function (bookmarkId) {
          const year = Number(bookmarkId), state = L.preview(bookmarkId, year);
          Object.keys(input.personas).forEach(function (key) {
            const id = 'grid-' + culture + '-' + year;
            const first = L.resolve(id, key, culture, year, state);
            const again = L.resolve(id, key, culture, year, state);
            const other = L.resolve(id + '-b', key, culture, year, state);
            const label = culture + '@' + year + ' ' + key;
            out.checked++;
            out.seen[first.wardrobe] = (out.seen[first.wardrobe] || 0) + 1;
            if (!first.gentle && (key === 'nw' || key === 'nm' || key === 'ngirl')) {
              out.wrong.push(label + ' is not gentle');
            }
            const expected = L.expectedText(first.wardrobe, key, first.landed);
            if (first.text !== expected) {
              out.wrong.push(label + ' ' + first.wardrobe + (first.landed ? ' L ' : ' G ') + first.text +
                ' expected ' + expected);
            }
            if (JSON.stringify(first) !== JSON.stringify(again) || other.text !== first.text) {
              out.unstable.push(label + ' ' + first.text + ' / ' + again.text + ' / ' + other.text);
            }
            if ((key === 'cw' || key === 'sw' || key === 'nw') && input.coverings.indexOf(first.head) < 0) {
              out.covers.push(label + ' ' + first.head);
            }
            ['under', 'over', 'cloak'].forEach(function (layer) {
              const row = first.layers[layer];
              const record = row ? FB.figureKinds.get(row.kind) : null;
              if (row && (!record || record.layer !== layer)) out.declared.push(label + ' ' + layer + ' ' + row.kind);
            });
          });
        });
      });
    } finally {
      restore();
    }
    out.pure = JSON.stringify(FBDATA.wardrobes) === before &&
      JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
    return out;
  }, { input:INPUT, cultures:cultures });
  expect(result.checked).toBe(cultures.length * BOOKMARKS.length * Object.keys(PERSONAS).length);
  expect(result.wrong.slice(0, 12)).toEqual([]);
  expect(result.unstable.slice(0, 12)).toEqual([]);
  expect(result.covers.slice(0, 12)).toEqual([]);
  expect(result.declared).toEqual([]);
  expect(result.pure).toBe(true);
  return result.seen;
}

test('first half of the West cultures dress each persona with expected kinds and layers at every bookmark',
  async function ({ page }, testInfo) {
    await checkGrid(page, testInfo, WEST.slice(0, 10));
  });

test('second half of the West cultures dress each persona with expected kinds and layers at every bookmark',
  async function ({ page }, testInfo) {
    await checkGrid(page, testInfo, WEST.slice(10));
  });

test('the audit puts women in gowns with head coverings, and layers rise with station',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, INPUT);
    const result = await page.evaluate(function (input) {
      const L = window.__layers;
      const before = JSON.stringify(FBDATA.wardrobes);
      const restore = L.isolate();
      const out = { faults:[], ada:null, men:null, layered:{}, wardrobes:{}, emptyLists:[] };
      try {
        const pattern = new RegExp('\\b(' + input.wardrobes.join('|') + ')\\b');
        out.faults = FB.validateWardrobeData().concat(FB.periodDress.faults(FBDATA)).filter(function (f) {
          return pattern.test(f);
        });
        /* Ada: a sixteen year old Anglo-Saxon serf woman in 867. */
        const state = L.preview('867', 867);
        const adaLook = FB.characterLook(L.person('ada', 'f', 16, 867, 'english'), 867, state,
          { loadout:{}, tier:0, profession:'none' });
        out.ada = { wardrobe:adaLook.wardrobe, body:adaLook.cloth.figureKind || adaLook.cloth.kind,
          under:adaLook.layers && adaLook.layers.under ? adaLook.layers.under.kind : '-',
          cloak:adaLook.layers && adaLook.layers.cloak ? adaLook.layers.cloak.kind : '-',
          head:adaLook.headwear, covering:input.coverings.indexOf(adaLook.headwear) >= 0 };
        const man = FB.characterLook(L.person('ada-man', 'm', 16, 867, 'english'), 867, state,
          { loadout:{}, tier:0, profession:'none' });
        out.men = { body:man.cloth.figureKind || man.cloth.kind, layers:Object.keys(man.layers || {}) };
        /* A noble reads as more dressed than a serf in every wardrobe, with
           no items: more layers for the noble woman and for the noble man. */
        input.wardrobes.forEach(function (id) {
          const w = FBDATA.wardrobes_west[id];
          ['under', 'over', 'cloak'].forEach(function (layer) {
            if (layer !== 'over' && (!Array.isArray(w[layer]) || !w[layer].length)) out.emptyLists.push(id + '.' + layer);
          });
          const row = input.expected[id];
          const count = function (text) { return text.split('|').slice(1).filter(function (x) { return x !== '-'; }).length; };
          const noble = row.L || row.G;
          out.wardrobes[id] = { serfWoman:count(row.all.sw), noblewoman:count(noble.nw),
            nobleman:count(noble.nm), girl:count(row.all.girl), nobleGirl:count(noble.ngirl) };
        });
        /* The layers of one wardrobe are the ones the portrait resolves. */
        const english = L.resolve('probe', 'nw', 'english', 867, state);
        out.layered = { wardrobe:english.wardrobe, text:english.text };
      } finally {
        restore();
      }
      out.pure = JSON.stringify(FBDATA.wardrobes) === before;
      return out;
    }, INPUT);
    expect(result.faults).toEqual([]);
    expect(result.emptyLists).toEqual([]);
    expect(result.ada).toEqual({ wardrobe:'west_early_medieval', body:'gown', under:'undertunic', cloak:'-',
      head:result.ada.head, covering:true });
    expect(result.men.body).toBe('tunic');
    expect(result.men.layers).toEqual([]);
    Object.keys(result.wardrobes).forEach(function (id) {
      const row = result.wardrobes[id];
      expect(row.noblewoman, id + ' noble woman').toBeGreaterThan(row.serfWoman);
      expect(row.nobleman, id + ' noble man').toBeGreaterThanOrEqual(1);
      expect(row.nobleGirl, id + ' noble girl').toBeGreaterThan(row.girl);
    });
    expect(result.layered.wardrobe).toBe('west_early_medieval');
    expect(result.layered.text).toBe('gown|undertunic|-|semicircularCloak');
    expect(result.pure).toBe(true);
  });

/* A real JSON mod replaces one shipped West wardrobe with its own gown,
   under, over and cloak rules; the other West wardrobes stay shipped. */
const layerMod = {
  name:'West layers probe',
  wardrobes:{
    west_norse:{
      garments:[
        { female:true, child:false, garment:'longTunic', color:[90, 60, 40] },
        { child:true, garment:'gown', color:[100, 70, 50] },
        { garment:'paddedJack', color:[60, 70, 80] }
      ],
      trim:[{ color:[200, 40, 40] }],
      fur:[{ color:[40, 40, 40] }],
      headwear:[{ female:true, child:false, headwear:'wimple' }],
      chain:[],
      under:[{ female:true, kind:'undertunic', color:[250, 250, 240] }],
      over:[{ female:true, child:false, kind:'surcoat', color:[20, 60, 20] }],
      cloak:[{ child:false, kind:'furMantle', color:[70, 20, 20] }],
      dresses:[{ culture:'norse', yearMin:700, yearMax:1099,
        basis:{ from:'norse', year:867, reason:'Probe: Norse of the Viking age take a long tunic and a fur mantle.' } }]
    }
  }
};

test('a JSON mod replaces one West wardrobe with its own gown, under, over and cloak rules',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [layerMod]);
    await page.evaluate(installHelpers, INPUT);
    const result = await page.evaluate(function (input) {
      const L = window.__layers;
      const restore = L.isolate();
      const out = {};
      try {
        out.replaced = FBDATA.wardrobes.west_norse !== FBDATA.wardrobes_west.west_norse;
        const pattern = new RegExp('\\b(' + input.wardrobes.join('|') + ')\\b');
        out.faults = FB.validateWardrobeData().concat(FB.periodDress.faults(FBDATA)).filter(function (f) {
          return pattern.test(f);
        });
        const state = L.preview('867', 867);
        out.norseWoman = L.resolve('mod', 'cw', 'norse', 867, state);
        out.norseNoblewoman = L.resolve('mod', 'nw', 'norse', 867, state).text;
        out.norseMan = L.resolve('mod', 'cm', 'norse', 867, state).text;
        out.norseGirl = L.resolve('mod', 'girl', 'norse', 867, state).text;
        out.englishWoman = L.resolve('mod', 'cw', 'english', 867, state).text;
        out.norse1241 = L.resolve('mod', 'cw', 'norse', 1241, L.preview('1241', 1241)).text;
      } finally {
        restore();
      }
      return out;
    }, INPUT);
    expect(result.replaced).toBe(true);
    expect(result.faults).toEqual([]);
    expect(result.norseWoman.wardrobe).toBe('west_norse');
    expect(result.norseWoman.text).toBe('longTunic|undertunic|surcoat|furMantle');
    expect(result.norseWoman.head).toBe('wimple');
    expect(result.norseNoblewoman).toBe('longTunic|undertunic|surcoat|furMantle');
    expect(result.norseMan).toBe('paddedJack|-|-|furMantle');
    expect(result.norseGirl).toBe('gown|undertunic|-|-');
    expect(result.englishWoman).toBe('gown|undertunic|-|hoodedCloak');
    expect(result.norse1241).toBe('gown|undertunic|-|hoodedCloak');
  });
