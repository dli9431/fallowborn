'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_styles.js',
  'js/mods.js',
  'js/model.js',
  'data/looks.js',
  'data/looks_east.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The East culture records this card authors. Other regional files add
   their own cultures, so the spec checks this list, not the whole table. */
const EAST_CULTURES = ['armenian', 'baltic', 'finnic', 'georgian', 'greek', 'khazar', 'magyar',
  'rus', 'sami', 'slavic', 'turkic'];
const EAST_TRADITIONS = ['byzantine_caucasian', 'slavic_baltic', 'steppe', 'uralic'];
const BOOKMARK_YEARS = [451, 476, 493, 568, 634, 711, 800, 867, 1066, 1096, 1204, 1241];

/* A second, independent configuration through a real JSON import: a Rus
   record that replaces the shipped one whole. */
const rusMod = JSON.parse(JSON.stringify({
  name:'East looks probe',
  lookCultures:{
    rus:{ profiles:[
      { basis:{ from:'rus', year:1000, reason:'A probe look for the import test.' }, typical:1,
        hairStyles:{ m:['shavedHead'], f:['earCoils'] },
        beardKinds:{ m:['long'] }, beardCuts:{ m:['flowingBeard'] } }
    ] }
  }
}));

/* Shared page helpers, installed as window.__east in each page. */
function installHelpers() {
  const preview = function (year) {
    return { start:{ id:'867' }, date:{ year:year, season:0, day:1 } };
  };
  /* Adults 20 to 39, below the painter's ageing rules. */
  const person = function (id, sex, year, culture, religion, n) {
    return { id:id, name:'East ' + id, sex:sex, born:year - (20 + (n || 0) % 20), culture:culture,
      religion:religion, dyn:'of Looks', health:8, traits:[], station:0, role:'none' };
  };
  const opts = function (profession) {
    return { loadout:{}, tier:0, profession:profession || 'none' };
  };
  const explain = function (c, year, state, profession) {
    return FB.periodLooks.explain(c, year, state || preview(year), opts(profession));
  };
  const look = function (c, year, state, profession) {
    return FB.characterLook(c, year, state || preview(year), opts(profession));
  };
  const men = function (label, culture, religion, year, count, profession) {
    const rows = [];
    for (let i = 0; i < count; i++) {
      rows.push(look(person(label + '-' + i, 'm', year, culture, religion, i), year, null, profession));
    }
    return rows;
  };
  const share = function (rows, test) {
    return rows.filter(test).length / Math.max(1, rows.length);
  };
  const roots = function () {
    return JSON.stringify(['looks', 'lookCultures', 'lookTraditions', 'lookFaiths', 'looks_east']
      .map(function (key) { return FBDATA[key]; })) + '|' + JSON.stringify(FB.getRngState()) + '|' +
      FB.getUidCounter();
  };
  const basisOk = function (basis) {
    if (basis === 'attested') return true;
    return !!basis && typeof basis.from === 'string' && typeof basis.year === 'number' &&
      typeof basis.reason === 'string' && basis.reason.length > 0 &&
      (FB.cultureExists(basis.from, null) || !!(FBDATA.cultureTraditions || {})[basis.from]);
  };
  window.__east = { preview:preview, person:person, opts:opts, explain:explain, look:look, men:men,
    share:share, roots:roots, basisOk:basisOk };
}

test('every East culture resolves a dated profile of its own with a basis at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const E = window.__east;
      const before = E.roots();
      const out = { faults:FB.periodLooks.faults(FBDATA), missing:[], joined:[], chainFaults:[],
        resolveFaults:[], uncovered:[], checked:0, resolved:0 };
      input.cultures.forEach(function (id) {
        if (!Object.prototype.hasOwnProperty.call(FBDATA.looks_east, id)) out.missing.push(id);
        else if (FBDATA.lookCultures[id] !== FBDATA.looks_east[id]) out.joined.push(id);
      });
      input.cultures.forEach(function (id) {
        input.years.forEach(function (year) {
          const state = E.preview(year);
          const first = FB.periodLooks.chain(state, id, '', year).culture[0];
          const p = first && first.profile;
          out.checked++;
          if (!first || first.link !== 'sameDate' || first.owner !== id || !E.basisOk(p.basis) ||
              !p.hairStyles || !p.hairStyles.m || !p.hairStyles.f || !p.beardKinds || !p.beardKinds.m ||
              !p.beardCuts || !p.beardCuts.m) {
            out.chainFaults.push(id + '@' + year);
          }
          /* A typical man and woman read every grooming field from that profile. */
          ['m', 'f'].forEach(function (sex) {
            for (let n = 0; n < 30; n++) {
              const c = E.person('cover-' + id + '-' + year + '-' + sex + '-' + n, sex, year, id, 'orthodox', n);
              const why = E.explain(c, year, state);
              if (!why.applied || why.varied) continue;
              const fields = sex === 'm' ? ['hairStyles', 'beardKinds', 'beardCuts'] : ['hairStyles'];
              fields.forEach(function (field) {
                const f = why.fields[field];
                if (!f || f.link !== 'sameDate' || f.owner !== id) {
                  out.resolveFaults.push(id + '@' + year + ':' + sex + ':' + field + ':' + (f && f.link));
                }
              });
              out.resolved++;
              return;
            }
            out.resolveFaults.push(id + '@' + year + ':' + sex + ':no typical subject');
          });
        });
      });
      /* The steppe tradition record covers every bookmark year with one
         dated profile carrying a basis. */
      out.tradition = { joined:FBDATA.lookTraditions.steppe === FBDATA.looks_east_traditions.steppe,
        ids:Object.keys(FBDATA.looks_east_traditions).sort(), gaps:[] };
      input.years.forEach(function (year) {
        const hits = FBDATA.looks_east_traditions.steppe.profiles.filter(function (p) {
          return (p.yearMin === undefined || year >= p.yearMin) && (p.yearMax === undefined || year <= p.yearMax);
        });
        if (hits.length !== 1 || !E.basisOk(hits[0].basis) || !hits[0].hairStyles.m || !hits[0].hairStyles.f ||
            !hits[0].beardKinds.m || !hits[0].beardCuts.m) out.tradition.gaps.push(year);
      });
      /* Every culture of the four East traditions reaches an East record
         through itself, a parent or its tradition. */
      Object.keys(FBDATA.cultures).forEach(function (id) {
        if (!FB.cultureExists(id, null)) return;
        const tradition = FB.cultureGroup(id, null);
        if (input.traditions.indexOf(tradition) < 0) return;
        const lineage = FB.cultureLineage(id, null);
        if (!lineage.some(function (link) { return !!FBDATA.lookCultures[link]; }) &&
            !FBDATA.lookTraditions[tradition]) out.uncovered.push(id);
      });
      out.pure = E.roots() === before;
      return out;
    }, { cultures:EAST_CULTURES, years:BOOKMARK_YEARS, traditions:EAST_TRADITIONS });
    expect(result.faults).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.joined).toEqual([]);
    expect(result.checked).toBe(EAST_CULTURES.length * BOOKMARK_YEARS.length);
    expect(result.chainFaults).toEqual([]);
    expect(result.resolveFaults).toEqual([]);
    expect(result.resolved).toBe(EAST_CULTURES.length * BOOKMARK_YEARS.length * 2);
    expect(result.tradition).toEqual({ joined:true, ids:['steppe'], gaps:[] });
    expect(result.uncovered).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('East grooming follows the period starting points and faith customs',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const E = window.__east, n = 80;
      const before = E.roots();
      function kindIn(list) { return function (row) { return list.indexOf(row.beardKind) >= 0; }; }
      function hairIn(list) { return function (row) { return list.indexOf(row.hairStyle) >= 0; }; }
      function cutIs(cut) { return function (row) { return row.beardCut === cut; }; }
      const greek476 = E.men('greek476', 'greek', 'chalcedonian', 476, n);
      const greek867 = E.men('greek867', 'greek', 'orthodox', 867, n);
      const greek1096 = E.men('greek1096', 'greek', 'orthodox', 1096, n);
      const rus950 = E.men('rus950', 'rus', 'slavic_pagan', 950, n);
      const rus1096 = E.men('rus1096', 'rus', 'orthodox', 1096, n);
      const slavic800 = E.men('slavic800', 'slavic', 'slavic_pagan', 800, n);
      const magyar800 = E.men('magyar800', 'magyar', 'tengri', 800, n);
      const magyar1241 = E.men('magyar1241', 'magyar', 'catholic', 1241, n);
      const turkic1241 = E.men('turkic1241', 'turkic', 'tengri', 1241, n);
      const turkicMuslim = E.men('turkicMuslim', 'turkic', 'sunni', 1096, n);
      const armenian1066 = E.men('armenian1066', 'armenian', 'miaphysite', 1066, n);
      const all = [greek476, greek867, greek1096, rus950, rus1096, slavic800, magyar800, magyar1241,
        turkic1241, armenian1066].reduce(function (a, b) { return a.concat(b); }, []);
      /* The Greek priests of the clergy rule spec, with and without the rules. */
      const priest = FB.roleCareer('clergy');
      const priests = E.men('greek-priest', 'greek', 'orthodox', 867, 24, priest);
      const shipped = FBDATA.looks.faithRules;
      let freePriests;
      FBDATA.looks.faithRules = [];
      try { freePriests = E.men('greek-priest', 'greek', 'orthodox', 867, 24, priest); }
      finally { FBDATA.looks.faithRules = shipped; }
      const out = {
        greek476Shaven:E.share(greek476, kindIn(['none', 'stubble'])),
        greek476Cropped:E.share(greek476, hairIn(['crop', 'shortFringe'])),
        greek867Bearded:E.share(greek867, kindIn(['full', 'long'])),
        greek1096Bearded:E.share(greek1096, kindIn(['full', 'long'])),
        greek1096LongHair:E.share(greek1096, hairIn(['partedLoose', 'longLoose'])),
        rus950Forelock:E.share(rus950, hairIn(['forelock'])),
        rus950Moustache:E.share(rus950, cutIs('moustacheLong')),
        rus1096Bearded:E.share(rus1096, kindIn(['full', 'long'])),
        slavic800Moustache:E.share(slavic800, cutIs('moustacheLong')),
        slavic800Bearded:E.share(slavic800, kindIn(['short', 'full', 'long'])),
        magyar800Steppe:E.share(magyar800, hairIn(['steppeBraids', 'shavedHead', 'forelock'])),
        magyar1241Steppe:E.share(magyar1241, hairIn(['steppeBraids', 'shavedHead', 'forelock'])),
        turkic1241Mongol:E.share(turkic1241, hairIn(['forelock', 'steppeBraids'])),
        turkicMuslimFloor:E.share(turkicMuslim, kindIn(['full', 'long'])),
        turkicMuslimCuts:E.share(turkicMuslim, function (row) {
          return ['full', 'square', 'spade', 'forked'].indexOf(row.beardCut) >= 0;
        }),
        armenianBearded:E.share(armenian1066, kindIn(['full', 'long'])),
        banned:all.filter(function (row) {
          return ['goatee', 'chops', 'bareGoatee', 'bareChops'].indexOf(row.beardCut) >= 0;
        }).length,
        priestsFull:E.share(priests, kindIn(['full', 'long'])),
        freePriestsBelowFull:freePriests.some(function (row) {
          return row.beardKind !== 'full' && row.beardKind !== 'long';
        })
      };
      out.pure = E.roots() === before;
      return out;
    });
    /* Typical tables hold about 80 percent; the rest vary within the tradition. */
    expect(result.greek476Shaven).toBeGreaterThan(.45);
    expect(result.greek476Cropped).toBeGreaterThan(.6);
    expect(result.greek867Bearded).toBeGreaterThan(.6);
    expect(result.greek1096Bearded).toBeGreaterThan(.65);
    expect(result.greek1096LongHair).toBeGreaterThan(.55);
    expect(result.rus950Forelock).toBeGreaterThan(.1);
    expect(result.rus950Moustache).toBeGreaterThan(.25);
    expect(result.rus1096Bearded).toBeGreaterThan(.55);
    expect(result.slavic800Moustache).toBeGreaterThan(.15);
    expect(result.slavic800Bearded).toBeGreaterThan(.8);
    expect(result.magyar800Steppe).toBeGreaterThan(.5);
    expect(result.magyar1241Steppe).toBeLessThan(.35);
    expect(result.turkic1241Mongol).toBeGreaterThan(.55);
    expect(result.turkicMuslimFloor).toBe(1);
    expect(result.turkicMuslimCuts).toBe(1);
    expect(result.armenianBearded).toBeGreaterThan(.6);
    expect(result.banned).toBe(0);
    expect(result.priestsFull).toBe(1);
    expect(result.freePriestsBelowFull).toBe(true);
    expect(result.pure).toBe(true);
  });

test('a sampled East court wears its typical look near the data weight',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const E = window.__east, count = 400;
      const before = E.roots();
      const courts = [
        { culture:'greek', faith:'orthodox', year:1096 }, { culture:'rus', faith:'orthodox', year:1241 },
        { culture:'turkic', faith:'tengri', year:800 }, { culture:'armenian', faith:'miaphysite', year:634 },
        { culture:'georgian', faith:'orthodox', year:1204 }, { culture:'slavic', faith:'slavic_pagan', year:711 },
        { culture:'magyar', faith:'catholic', year:1066 }, { culture:'khazar', faith:'tengri', year:711 },
        { culture:'baltic', faith:'slavic_pagan', year:1204 }, { culture:'finnic', faith:'slavic_pagan', year:867 },
        { culture:'sami', faith:'slavic_pagan', year:493 }
      ];
      const out = { weight:FBDATA.looks.typical, shares:{}, wrongVaried:[], wrongTypical:[], total:0 };
      courts.forEach(function (court) {
        const state = E.preview(court.year);
        let typical = 0;
        for (let i = 0; i < count; i++) {
          const sex = i % 3 === 2 ? 'f' : 'm';
          const c = E.person('court-' + court.culture + '-' + i, sex, court.year, court.culture, court.faith, i);
          const why = E.explain(c, court.year, state);
          const hair = why.fields && why.fields.hairStyles;
          out.total++;
          if (!why.varied) {
            typical++;
            if (!hair || hair.link !== 'sameDate' || hair.owner !== court.culture) {
              out.wrongTypical.push(c.id + ':' + (hair && hair.link));
            }
          } else if (!hair || hair.link !== 'traditionPool' || hair.owner !== FB.cultureGroup(court.culture, null)) {
            out.wrongVaried.push(c.id + ':' + (hair && hair.link));
          }
        }
        out.shares[court.culture] = typical / count;
      });
      out.pure = E.roots() === before;
      return out;
    });
    expect(result.weight).toBe(.8);
    expect(result.total).toBe(11 * 400);
    expect(Object.keys(result.shares).length).toBe(11);
    Object.keys(result.shares).forEach(function (culture) {
      expect(Math.abs(result.shares[culture] - result.weight), culture + ' ' + result.shares[culture])
        .toBeLessThan(.08);
    });
    expect(result.wrongTypical).toEqual([]);
    expect(result.wrongVaried).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* A start's own cultures and characters, read from the live campaign: the
   first link of each start-only culture named, and the grooming source of
   every living East character. */
async function liveEastLooks(page, startCultures, faith) {
  await page.evaluate(installHelpers);
  return page.evaluate(function (input) {
    const E = window.__east, state = FB.state, year = state.date.year;
    const before = E.roots();
    const out = { year:year, exists:{}, first:{}, east:0, general:[] };
    input.cultures.forEach(function (id) {
      const chain = FB.periodLooks.chain(state, id, input.faith, year).culture;
      out.exists[id] = FB.cultureExists(id, state);
      out.first[id] = chain[0] ? [chain[0].link, chain[0].owner] : null;
    });
    Object.keys(state.chars).forEach(function (id) {
      const c = state.chars[id];
      if (!c || typeof c.culture !== 'string' ||
          input.traditions.indexOf(FB.cultureGroup(c.culture, state)) < 0) return;
      const why = E.explain(c, year, state);
      if (!why.applied) return;
      out.east++;
      const hair = why.fields.hairStyles;
      if (!hair || ['sameDate', 'parentCulture', 'traditionProfile', 'traditionPool'].indexOf(hair.link) < 0) {
        out.general.push(id + ':' + c.culture + ':' + (hair && hair.link));
      }
    });
    out.pure = E.roots() === before;
    return out;
  }, { cultures:startCultures, faith:faith, traditions:EAST_TRADITIONS });
}

test('the 476 start dresses Isaurians, steppe followings and East characters from East profiles',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '476');
    const result = await liveEastLooks(page, ['isaurian', 'oghuric_476', 'central_steppe_476'], 'chalcedonian');
    expect(result.year).toBe(476);
    expect(result.exists).toEqual({ isaurian:true, oghuric_476:true, central_steppe_476:true });
    expect(result.first).toEqual({ isaurian:['parentCulture', 'greek'],
      oghuric_476:['traditionProfile', 'steppe'], central_steppe_476:['traditionProfile', 'steppe'] });
    expect(result.east).toBeGreaterThan(0);
    expect(result.general).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('the 1204 start dresses the Khitan court and East characters from East profiles',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '1204');
    const result = await liveEastLooks(page, ['khitan_court_1204'], 'tengri');
    expect(result.year).toBe(1204);
    expect(result.exists).toEqual({ khitan_court_1204:true });
    expect(result.first).toEqual({ khitan_court_1204:['parentCulture', 'turkic'] });
    expect(result.east).toBeGreaterThan(0);
    expect(result.general).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('an imported JSON record replaces one East culture and leaves the others',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [rusMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const E = window.__east, year = 1096, state = E.preview(year);
      const out = { faults:FB.periodLooks.faults(FBDATA), shippedKept:FBDATA.looks_east.rus !== FBDATA.lookCultures.rus,
        hair:{}, cuts:{}, kinds:{}, women:{}, others:[] };
      for (let i = 0; i < 24; i++) {
        const man = E.look(E.person('mod-rus-m-' + i, 'm', year, 'rus', 'orthodox', i), year, state);
        const woman = E.look(E.person('mod-rus-f-' + i, 'f', year, 'rus', 'orthodox', i), year, state);
        out.hair[man.hairStyle] = (out.hair[man.hairStyle] || 0) + 1;
        out.cuts[man.beardCut] = (out.cuts[man.beardCut] || 0) + 1;
        out.kinds[man.beardKind] = (out.kinds[man.beardKind] || 0) + 1;
        out.women[woman.hairStyle] = (out.women[woman.hairStyle] || 0) + 1;
      }
      input.cultures.forEach(function (id) {
        if (id === 'rus') return;
        const first = FB.periodLooks.chain(state, id, '', year).culture[0];
        if (FBDATA.lookCultures[id] !== FBDATA.looks_east[id] || !first || first.link !== 'sameDate' ||
            first.owner !== id) out.others.push(id);
      });
      return out;
    }, { cultures:EAST_CULTURES });
    expect(result.faults).toEqual([]);
    expect(result.shippedKept).toBe(true);
    expect(result.hair).toEqual({ shavedHead:24 });
    expect(result.cuts).toEqual({ flowingBeard:24 });
    expect(result.kinds).toEqual({ long:24 });
    expect(result.women).toEqual({ earCoils:24 });
    expect(result.others).toEqual([]);
  });
