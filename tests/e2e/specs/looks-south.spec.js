'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_styles.js',
  'js/model.js',
  'js/mods.js',
  'js/world.js',
  'data/looks.js',
  'data/looks_south.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

/* The cultures this file's data covers: the middle_eastern and african
   traditions with the Moorish and Chorasmian children. */
const SOUTH = ['arabic', 'persian', 'chorasmian', 'syriac', 'berber', 'moorish', 'andalusi',
  'coptic', 'nubian', 'abyssinian'];
const BOOKMARK_YEARS = [451, 476, 493, 568, 634, 711, 800, 867, 1066, 1096, 1204, 1241];

/* A real JSON mod: a second configuration that replaces the Coptic record
   whole and borrows Nubian beards through lookFrom. */
const copticMod = JSON.parse(JSON.stringify({
  name:'South look probe',
  lookCultures:{
    coptic:{ lookFrom:['nubian'], profiles:[
      { basis:{ from:'coptic', year:600, reason:'Probe: a shaved-head look for the import test.' },
        yearMin:700, typical:1, hairStyles:{ m:['shavedHead'] } }
    ] }
  }
}));

/* Shared page helpers, installed as window.__south in each page. */
function installHelpers() {
  const preview = function (year) {
    return { start:{ id:'867' }, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, sex, age, year, culture, religion) {
    return { id:id, name:'South ' + id, sex:sex, born:year - age, culture:culture, religion:religion,
      dyn:'of South', health:8, traits:[], station:0, role:'none' };
  };
  const opts = function () {
    return { loadout:{}, tier:0, profession:'none' };
  };
  const look = function (c, year) {
    const state = preview(year);
    const spec = FB.characterLook(c, year, state, opts());
    const explained = FB.periodLooks.explain(c, year, state, opts());
    return { hairStyle:spec.hairStyle, beardKind:spec.beardKind, beardCut:spec.beardCut,
      fields:explained.fields || {}, typical:explained.typical || {}, tradition:explained.tradition };
  };
  const covering = function (record, year) {
    return (record && Array.isArray(record.profiles) ? record.profiles : []).filter(function (p) {
      return (typeof p.yearMin !== 'number' || year >= p.yearMin) &&
        (typeof p.yearMax !== 'number' || year <= p.yearMax);
    });
  };
  const tableIds = function (table) {
    return Array.isArray(table) ? table.slice() : Object.keys(table || {});
  };
  window.__south = { preview:preview, person:person, opts:opts, look:look, covering:covering,
    tableIds:tableIds };
}

test('every South culture wears its own dated profile at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const S = window.__south;
      const shipped = FB.bookmarks(true).map(function (b) { return b.date && b.date.year; })
        .filter(function (year) { return typeof year === 'number'; });
      const roots = ['looks', 'lookCultures', 'lookTraditions', 'lookFaiths', 'looks_south'];
      const before = JSON.stringify(roots.map(function (key) { return FBDATA[key]; }));
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const years = input.years.concat(shipped.filter(function (year) {
        return input.years.indexOf(year) < 0;
      })).sort(function (a, b) { return a - b; });
      const out = { faults:FB.periodLooks.faults(FBDATA), problems:[], traditions:{}, bases:{},
        shipped:shipped.length, years:years.length, men:0, women:0, own:0, banned:[] };
      input.south.forEach(function (id) {
        const record = FBDATA.lookCultures[id];
        if (!FB.cultureExists(id, null)) out.problems.push(id + ': culture missing');
        if (!record || record !== FBDATA.looks_south[id]) {
          out.problems.push(id + ': not joined from looks_south');
          return;
        }
        out.traditions[id] = FB.cultureGroup(id, null);
        record.profiles.forEach(function (profile, i) {
          const basis = profile.basis;
          const ok = basis === 'attested' || (basis && typeof basis === 'object' &&
            !!FBDATA.cultures[basis.from] && typeof basis.year === 'number' &&
            typeof basis.reason === 'string' && basis.reason.length > 0);
          if (!ok) out.problems.push(id + '.' + i + ': basis');
          const kind = basis === 'attested' ? 'attested' : 'approximated';
          out.bases[kind] = (out.bases[kind] || 0) + 1;
        });
        years.forEach(function (year) {
          const own = S.covering(record, year);
          if (own.length !== 1) {
            out.problems.push(id + '@' + year + ': ' + own.length + ' covering profiles');
            return;
          }
          const profile = own[0];
          if (!profile.hairStyles || !profile.hairStyles.m || !profile.hairStyles.f ||
              !profile.beardKinds || !profile.beardKinds.m || !profile.beardCuts || !profile.beardCuts.m) {
            out.problems.push(id + '@' + year + ': profile leaves a grooming field to another period');
          }
          const hits = { hairStyles:0, hairStylesF:0, beardKinds:0, beardCuts:0 };
          function check(field, info, tag) {
            if (!info) { out.problems.push(tag + ' ' + field + ': unresolved'); return false; }
            if (info.varied) {
              if (info.link !== 'traditionPool' || info.owner !== out.traditions[id]) {
                out.problems.push(tag + ' ' + field + ': pool ' + info.link + ':' + info.owner);
              }
              return false;
            }
            if (info.link !== 'sameDate' || info.owner !== id || info.yearMin !== profile.yearMin ||
                info.yearMax !== profile.yearMax) {
              out.problems.push(tag + ' ' + field + ': ' + info.link + ':' + info.owner);
              return false;
            }
            return true;
          }
          for (let i = 0; i < 10; i++) {
            const man = S.look(S.person('cover-' + id + '-' + year + '-m' + i, 'm', 22 + i * 2, year, id,
              'miaphysite'), year);
            out.men++;
            const tag = id + '@' + year + ' m' + i;
            if (check('hairStyles', man.fields.hairStyles, tag)) hits.hairStyles++;
            if (check('beardKinds', man.fields.beardKinds, tag)) hits.beardKinds++;
            if (check('beardCuts', man.fields.beardCuts, tag)) hits.beardCuts++;
            if (JSON.stringify(man.typical.hairStyles) !== JSON.stringify(profile.hairStyles.m) ||
                JSON.stringify(man.typical.beardCuts) !== JSON.stringify(profile.beardCuts.m)) {
              out.problems.push(tag + ': typical tables are not the profile');
            }
            if (['goatee', 'chops', 'bareGoatee', 'bareChops'].indexOf(man.beardCut) >= 0) {
              out.banned.push(tag + ':' + man.beardCut);
            }
          }
          for (let i = 0; i < 8; i++) {
            const woman = S.look(S.person('cover-' + id + '-' + year + '-f' + i, 'f', 20 + i * 3, year, id,
              'miaphysite'), year);
            out.women++;
            if (check('hairStyles', woman.fields.hairStyles, id + '@' + year + ' f' + i)) hits.hairStylesF++;
          }
          Object.keys(hits).forEach(function (field) {
            if (!hits[field]) out.problems.push(id + '@' + year + ': no subject wore the own ' + field);
            else out.own++;
          });
        });
      });
      out.pure = JSON.stringify(roots.map(function (key) { return FBDATA[key]; })) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    }, { south:SOUTH, years:BOOKMARK_YEARS });
    expect(result.faults).toEqual([]);
    expect(result.problems).toEqual([]);
    expect(result.banned).toEqual([]);
    expect(result.traditions).toEqual({
      arabic:'middle_eastern', persian:'middle_eastern', chorasmian:'middle_eastern',
      syriac:'middle_eastern', berber:'middle_eastern', moorish:'middle_eastern',
      andalusi:'middle_eastern', coptic:'african', nubian:'african', abyssinian:'african'
    });
    expect(result.shipped).toBeGreaterThan(0);
    expect(result.years).toBeGreaterThanOrEqual(BOOKMARK_YEARS.length);
    expect(result.bases.attested).toBeGreaterThan(5);
    expect(result.bases.approximated).toBeGreaterThan(5);
    expect(result.own).toBe(SOUTH.length * result.years * 4);
    expect(result.men).toBe(SOUTH.length * result.years * 10);
    expect(result.women).toBe(SOUTH.length * result.years * 8);
    expect(result.pure).toBe(true);
  });

test('a sampled South court wears its typical look near the data weight',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const S = window.__south;
      const typical = FBDATA.looks.typical;
      const courts = [
        { culture:'arabic', year:867, religion:'east_syriac' },
        { culture:'persian', year:568, religion:'zoroastrian' },
        { culture:'abyssinian', year:1204, religion:'miaphysite' }
      ];
      const out = { typical:typical, courts:{}, problems:[] };
      courts.forEach(function (court) {
        const profile = S.covering(FBDATA.lookCultures[court.culture], court.year)[0];
        const allowed = S.tableIds(profile.hairStyles.m);
        const tradition = FB.cultureGroup(court.culture, null);
        let kept = 0;
        const count = 300;
        for (let i = 0; i < count; i++) {
          const man = S.look(S.person('court-' + court.culture + '-' + i, 'm', 20 + i % 20, court.year,
            court.culture, court.religion), court.year);
          const info = man.fields.hairStyles;
          if (info.varied) {
            if (info.link !== 'traditionPool' || info.owner !== tradition) {
              out.problems.push(court.culture + ' ' + i + ': pool ' + info.link + ':' + info.owner);
            }
            continue;
          }
          kept++;
          if (allowed.indexOf(man.hairStyle) < 0) {
            out.problems.push(court.culture + ' ' + i + ': typical man wears ' + man.hairStyle);
          }
        }
        out.courts[court.culture] = kept / count;
      });
      return out;
    });
    expect(result.problems).toEqual([]);
    expect(result.typical).toBeGreaterThan(0);
    expect(result.typical).toBeLessThan(1);
    Object.keys(result.courts).forEach(function (culture) {
      expect(Math.abs(result.courts[culture] - result.typical), culture).toBeLessThan(.08);
    });
  });

test('pre-Islamic looks give way to the Islamic beard floor from conversion onward',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const S = window.__south;
      const allowed = FBDATA.religions.muslim.properties.attire.beard.cuts;
      function men(label, culture, year, religion) {
        const rows = [];
        for (let i = 0; i < 160; i++) {
          rows.push(S.look(S.person('faith-' + label + '-' + i, 'm', 22 + i % 18, year, culture, religion), year));
        }
        return rows;
      }
      function summary(rows) {
        const kinds = {}, cuts = {};
        let outside = 0, ownPeriod = 0;
        rows.forEach(function (row) {
          kinds[row.beardKind] = (kinds[row.beardKind] || 0) + 1;
          cuts[row.beardCut] = (cuts[row.beardCut] || 0) + 1;
          if (allowed.indexOf(row.beardCut) < 0) outside++;
          const info = row.fields.beardKinds;
          if (info && !info.varied) ownPeriod++;
        });
        return { kinds:kinds, cuts:cuts, outside:outside, ownPeriod:ownPeriod,
          beardless:(kinds.none || 0) + (kinds.stubble || 0) };
      }
      function periods(rows) {
        return rows.map(function (row) {
          const info = row.fields.beardKinds;
          return info.varied ? 'pool' : info.owner + ':' + (info.yearMin === undefined ? '' : info.yearMin) +
            '-' + (info.yearMax === undefined ? '' : info.yearMax);
        }).filter(function (k, i, all) { return all.indexOf(k) === i; }).sort();
      }
      const arab568 = men('arab568', 'arabic', 568, 'miaphysite');
      const arab711 = men('arab711', 'arabic', 711, 'sunni');
      const arab800 = men('arab800', 'arabic', 800, 'sunni');
      const arabChristian800 = men('arabc800', 'arabic', 800, 'east_syriac');
      const persian568 = men('per568', 'persian', 568, 'zoroastrian');
      const persian800 = men('per800', 'persian', 800, 'sunni');
      const s = {
        arab568:summary(arab568), arab711:summary(arab711), arab800:summary(arab800),
        arabChristian800:summary(arabChristian800), persian568:summary(persian568),
        persian800:summary(persian800)
      };
      const persianCuts = s.persian568.cuts;
      const topPersian = Object.keys(persianCuts).sort(function (a, b) {
        return persianCuts[b] - persianCuts[a];
      })[0];
      return {
        s:s, topPersian:topPersian,
        periods:{ arab568:periods(arab568), arab711:periods(arab711), persian800:periods(persian800) },
        muslimFloor:[arab711, arab800, persian800].every(function (rows) {
          return rows.every(function (row) {
            return (row.beardKind === 'full' || row.beardKind === 'long') && allowed.indexOf(row.beardCut) >= 0;
          });
        })
      };
    });
    /* Before Islam: some Arab men go beardless or stubbled and wear the
       period's curled and pointed cuts; Persian men mostly wear the curled
       Sasanian beard. */
    expect(result.s.arab568.beardless).toBeGreaterThan(0);
    expect(result.s.arab568.outside).toBeGreaterThan(0);
    expect(result.periods.arab568).toEqual(['arabic:-633', 'pool']);
    expect(result.topPersian).toBe('curledBeard');
    expect(result.s.persian568.outside).toBeGreaterThan(40);
    /* From conversion: the culture's later period still sets the tables, and
       the muslim faith attire keeps every Muslim man at a full or long beard
       with an allowed cut. */
    expect(result.periods.arab711).toEqual(['arabic:634-749', 'pool']);
    expect(result.periods.persian800).toEqual(['persian:651-999', 'pool']);
    expect(result.muslimFloor).toBe(true);
    expect(result.s.arab711.ownPeriod).toBeGreaterThan(100);
    /* The same culture and year outside Islam keeps the culture's own cuts. */
    expect(result.s.arabChristian800.outside).toBeGreaterThan(0);
    expect(result.s.arab800.outside).toBe(0);
  });

test('an imported JSON mod replaces a South culture record whole',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [copticMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const S = window.__south;
      const out = { faults:FB.periodLooks.faults(FBDATA), coptic800:{}, coptic568:{}, beards:{}, nubian:{},
        problems:[] };
      function count(into, key) { into[key] = (into[key] || 0) + 1; }
      for (let i = 0; i < 40; i++) {
        const late = S.look(S.person('mod-coptic-800-' + i, 'm', 24 + i % 16, 800, 'coptic', 'miaphysite'), 800);
        count(out.coptic800, late.hairStyle + ':' + late.fields.hairStyles.link + ':' + late.fields.hairStyles.owner);
        const beard = late.fields.beardKinds;
        count(out.beards, beard.link + ':' + beard.owner);
        const early = S.look(S.person('mod-coptic-568-' + i, 'm', 24 + i % 16, 568, 'coptic', 'miaphysite'), 568);
        count(out.coptic568, early.hairStyle + ':' + early.fields.hairStyles.link);
        const nubian = S.look(S.person('mod-nubian-800-' + i, 'm', 24 + i % 16, 800, 'nubian', 'miaphysite'), 800);
        const info = nubian.fields.hairStyles;
        count(out.nubian, info.varied ? 'pool' : info.link + ':' + info.owner + ':' + info.yearMin);
      }
      out.otherSouth = ['arabic', 'persian', 'nubian', 'abyssinian'].every(function (id) {
        return FBDATA.lookCultures[id] && FBDATA.lookCultures[id].profiles.length >= 2;
      });
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.coptic800).toEqual({ 'shavedHead:sameDate:coptic':40 });
    /* The built-in late antique Coptic profile is gone: 568 reaches the
       mod's later profile. */
    expect(result.coptic568).toEqual({ 'shavedHead:laterDate':40 });
    expect(Object.keys(result.beards).every(function (k) {
      return k === 'lookFrom:nubian' || k === 'traditionPool:african';
    })).toBe(true);
    expect(result.beards['lookFrom:nubian']).toBeGreaterThan(20);
    expect(Object.keys(result.nubian).every(function (k) {
      return k === 'sameDate:nubian:543' || k === 'pool';
    })).toBe(true);
    expect(result.nubian['sameDate:nubian:543']).toBeGreaterThan(20);
    expect(result.otherSouth).toBe(true);
  });
