'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'js/fortifications.js', 'js/building_operations.js', 'js/actions.js',
  'js/technology.js', 'js/model.js',
  'data/buildings_early_medieval.js', 'data/technology.js',
  'data/map_data.js', 'data/cultures.js'
]);

/* The seven Norse, insular and Frankish buildings this card adds. The list is
   fixed so later cards that add to the same file do not change this spec.
   faiths is the listed faith set, matchFaith a real faith that satisfies it,
   and year a date inside the building's window. */
const EXPECT = {
  hof:{ role:'worship', cost:80, upkeep:1, yearMin:700, yearMax:1100, year:900, tech:['cooperage'],
    cultures:['norse'], faiths:['norse_pagan'], matchFaith:'norse_pagan',
    ruler:{ prestige:0.5, piety:0.5 }, county:{ tax:2, piety:1 }, special:'gathering' },
  thing_site:{ role:'civic', cost:70, upkeep:1, yearMin:700, year:900, tech:['spear_shield_drill'],
    cultures:['norse'], ruler:{ prestige:1 }, county:{ levy:40, tax:2 } },
  royal_vill:{ role:'civic', cost:100, upkeep:2, yearMin:600, year:867, tech:['written_law'],
    cultures:['english'], ruler:{ prestige:1 }, county:{ tax:4, levy:20 } },
  oenach_ground:{ role:'civic', cost:75, upkeep:1, yearMin:600, year:867, tech:['weights_measures'],
    cultures:['gaelic'], ruler:{ prestige:1 }, county:{ tax:3, migrationAttraction:1 }, special:'gathering' },
  round_tower:{ role:'worship', cost:120, upkeep:1, yearMin:900, yearMax:1200, year:1000, tech:['lime_mortar'],
    cultures:['gaelic'], faiths:['christian'], matchFaith:'catholic',
    ruler:{ piety:1, prestige:0.5 }, county:{ piety:2, populationCrisisProtection:0.05 } },
  palace_school:{ role:'scholarship', cost:140, upkeep:2, yearMin:780, year:867, tech:['classical_grammar'],
    cultures:['frankish'], ruler:{ prestige:0.5 }, county:{ research:0.5 }, special:'school' },
  pfalz_palace:{ role:'civic', cost:170, upkeep:3, yearMin:790, year:867, tech:['lime_mortar', 'bureaucratic_offices'],
    cultures:['frankish', 'german'], ruler:{ prestige:1.5 }, county:{ tax:5, retinue:15 } }
};
const IDS = Object.keys(EXPECT);
const RULER_KEYS = ['piety', 'prestige', 'battle', 'edu', 'health'];

test('the seven buildings are valid special buildings with hard technology reviews, and each culture has one in 800, 867 and 1066',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (expect) {
      const ids = Object.keys(expect), reviews = FBDATA.techImpactReviews.features, rows = {};
      ids.forEach(function (id) {
        const def = FBDATA.buildings[id], review = reviews['building_' + id];
        rows[id] = def && {
          registered:JSON.stringify(def) === JSON.stringify(FBDATA.buildings_early_medieval[id]),
          role:def.role, cost:def.cost, upkeep:def.upkeep, maxCounty:def.maxCounty, fort:!!def.fort,
          yearMin:def.applicability && def.applicability.yearMin, yearMax:def.applicability && def.applicability.yearMax,
          scoped:Object.keys(def.applicability || {}).sort(),
          tech:def.requiresTech, cultures:def.affinity.cultures, faiths:def.affinity.faiths || null,
          ruler:def.affinity.rulerBonus, county:def.affinity.countyBonus,
          special:def.special ? def.special.kind : null,
          techKnown:def.requiresTech.every(function (t) {
            return !!FBDATA.tech[t] && FBDATA.tech[t].history.attested[0] <= 800;
          }),
          review:review && { mode:review.mode, tech:review.tech, named:!!review.fallback && review.fallback.length > 0 },
          noFortEffect:['defense', 'siege', 'siegeDelay', 'garrison'].every(function (key) { return def[key] === undefined; }),
          baseOnlyUpkeep:Object.keys(def).filter(function (key) {
            return ['tax', 'levy', 'retinue', 'archers', 'piety', 'prestige', 'research'].indexOf(key) >= 0;
          }),
          noEmDash:!/—/.test(JSON.stringify(def))
        };
      });
      // A culture's ruler is offered a building when it lists the culture and its dates cover the year.
      const cover = {};
      [800, 867, 1066].forEach(function (year) {
        cover[year] = {};
        ['norse', 'english', 'gaelic', 'frankish'].forEach(function (culture) {
          cover[year][culture] = ids.filter(function (id) {
            const def = FBDATA.buildings[id], scope = def.applicability;
            return def.affinity.cultures.some(function (c) { return FB.cultureIsA(culture, c); }) &&
              scope.yearMin <= year && (scope.yearMax === undefined || year <= scope.yearMax);
          });
        });
      });
      return { rows:rows, cover:cover, errors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true),
        cultures:['norse', 'english', 'gaelic', 'frankish', 'german'].map(function (c) { return !!FBDATA.cultures[c]; }),
        faiths:['norse_pagan', 'christian', 'catholic'].map(function (f) { return !!FBDATA.religions[f]; }),
        lineage:FB.faithIsA('catholic', 'christian') };
    }, EXPECT);
    expect(result.errors).toEqual([]);
    expect(result.techErrors).toEqual([]);
    IDS.forEach(function (id) {
      const exp = EXPECT[id], row = result.rows[id];
      expect(row, id).toMatchObject({ registered:true, role:exp.role, cost:exp.cost, upkeep:exp.upkeep, maxCounty:1,
        fort:false, yearMin:exp.yearMin, tech:exp.tech, cultures:exp.cultures, faiths:exp.faiths || null,
        ruler:exp.ruler, county:exp.county, special:exp.special || null, techKnown:true, noFortEffect:true,
        baseOnlyUpkeep:[], noEmDash:true, review:{ mode:'hard', tech:exp.tech, named:true } });
      expect(row.yearMax, id).toBe(exp.yearMax);
      expect(row.scoped, id).toEqual(exp.yearMax ? ['yearMax', 'yearMin'] : ['yearMin']);
      // Special buildings cost 60 to 180.
      expect(row.cost, id).toBeGreaterThanOrEqual(60);
      expect(row.cost, id).toBeLessThanOrEqual(180);
    });
    expect(result.cultures).toEqual([true, true, true, true, true]);
    expect(result.faiths).toEqual([true, true, true]);
    expect(result.lineage).toBe(true);
    // Norse, Anglo-Saxon, Gaelic and Frankish rulers each have something in 800 and 867.
    [800, 867].forEach(function (year) {
      expect(result.cover[year].norse.length, 'norse ' + year).toBeGreaterThan(0);
      expect(result.cover[year].english.length, 'english ' + year).toBeGreaterThan(0);
      expect(result.cover[year].gaelic.length, 'gaelic ' + year).toBeGreaterThan(0);
      expect(result.cover[year].frankish.length, 'frankish ' + year).toBeGreaterThan(0);
    });
    expect(result.cover[800].norse).toEqual(['hof', 'thing_site']);
    expect(result.cover[800].english).toEqual(['royal_vill']);
    expect(result.cover[800].gaelic).toEqual(['oenach_ground']);
    expect(result.cover[800].frankish).toEqual(['palace_school', 'pfalz_palace']);
    expect(result.cover[867].gaelic).toEqual(['oenach_ground']);
    // The round tower opens about 900, and the hof closes after the conversion of the north.
    expect(result.cover[1066].gaelic).toEqual(['oenach_ground', 'round_tower']);
    expect(result.cover[1066].norse).toEqual(['hof', 'thing_site']);
  });

test('the gathering and school effects are well formed and valid', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const out = {};
    ['hof', 'oenach_ground', 'palace_school'].forEach(function (id) {
      const special = FBDATA.buildings[id].special;
      out[id] = { faults:FB.buildingSpecialFaults(special), kind:special.kind, form:special.form || null,
        choices:special.choices ? special.choices.length : 0, edu:special.edu || null };
    });
    return out;
  });
  expect(result.hof).toEqual({ faults:[], kind:'gathering', form:'feast', choices:3, edu:null });
  expect(result.oenach_ground).toEqual({ faults:[], kind:'gathering', form:'games', choices:3, edu:null });
  expect(result.palace_school).toEqual({ faults:[], kind:'school', form:null, choices:0, edu:0.08 });
});

/* One household that rules its home, York and Toledo, with each building
   built, matched and idled in turn. */
async function exercise(page, info, ids) {
  await openGame(page, info);
  await startDeterministicGame(page);
  return page.evaluate(function (args) {
    const expect = args.expect, s = FB.state, p = s.player, home = p.provinceId, me = s.chars[p.charId];
    const staged = [home, 'york', 'toledo'];
    p.tier = 4; p.provs = staged.slice(); p.gold = 100000; p.liege = null;
    staged.forEach(function (pid) {
      s.owner[pid] = s.holder[pid] = 'player';
      s.dev[pid] = 8;
      s.buildings[pid] = [];
      FB.invalidateBuildingIndex(s, pid);
    });
    FB.foundPlayerRealm(s);
    FB.invalidateSettlementLordships(s);
    FB.invalidateFortIndex();
    const completed = FB.realmTechRecord(s, 'player').completed;
    function setTech(list, on) {
      list.forEach(function (id) {
        const at = completed.indexOf(id);
        if (on && at < 0) completed.push(id);
        if (!on && at >= 0) completed.splice(at, 1);
      });
      FB.invalidateTechBonuses();
    }
    const out = {};
    args.ids.forEach(function (id) {
      const exp = expect[id], def = FBDATA.buildings[id], pid = 'york', identity = s.population.counties[pid].identity;
      // U and UF match nothing any of these buildings list.
      const C = exp.cultures[0], F = exp.matchFaith || 'sunni', U = 'arabic', UF = 'sunni';
      function set(rc, rf, cc, cf) {
        me.culture = rc; me.religion = rf; identity.culture = cc; identity.religion = cf;
      }
      function place(rows) {
        s.buildings[pid] = rows;
        FB.invalidateBuildingIndex(s, pid);
      }
      function read() {
        const status = FB.buildingAffinityStatus(s, pid, 0, id), county = {};
        Object.keys(exp.county).forEach(function (key) { county[key] = FB.buildingBonusIn(s, pid, key); });
        return { code:status.code, county:county, upkeep:FB.buildingBonusIn(s, pid, 'upkeep'),
          personal:FB.buildingRulerBonuses(s), can:FB.canBuildAt(s, pid, 0, id) };
      }
      function sites() {
        return FB.buildingSpecialSites(s, exp.special).filter(function (row) { return row.buildingId === id; }).length;
      }
      const row = out[id] = {};
      setTech(exp.tech, true);
      s.date.year = exp.year;
      place([]);

      // Cannot build: idle, missing technology, before its date and, if it ends, after.
      set(U, UF, U, UF); row.cannotIdle = read();
      set(C, F, C, F);
      setTech(exp.tech, false);
      row.cannotTech = { can:FB.canBuildAt(s, pid, 0, id), met:FB.techRequirementMet(s, def.requiresTech, 'player') };
      setTech(exp.tech, true);
      s.date.year = exp.yearMin - 1;
      row.cannotYear = { can:FB.canBuildAt(s, pid, 0, id), code:FB.buildingApplicabilityStatus(s, pid, id).code };
      if (exp.yearMax) {
        s.date.year = exp.yearMax + 1;
        row.cannotLate = { can:FB.canBuildAt(s, pid, 0, id), code:FB.buildingApplicabilityStatus(s, pid, id).code };
      }
      s.date.year = exp.year;

      // Can build: a matching holder alone, matching residents alone, or both.
      set(C, UF, U, UF); row.canRuler = FB.canBuildAt(s, pid, 0, id);
      set(U, UF, C, F); row.canCounty = FB.canBuildAt(s, pid, 0, id);
      set(C, F, C, F); row.canBoth = FB.canBuildAt(s, pid, 0, id);
      row.built = !!FB.build(s, pid, 0, id);
      row.recorded = s.buildings[pid].filter(function (r) { return r.id === id; }).length;
      row.canSecond = FB.canBuildAt(s, pid, 0, id);

      // The standing building under each match.
      set(U, UF, U, UF); row.idle = read(); row.sites = { idle:sites() };
      set(C, UF, U, UF); row.ruler = read(); row.sites.ruler = sites();
      set(U, UF, C, F); row.county = read(); row.sites.county = sites();
      set(U, UF, C, UF); row.countyCultureOnly = read();
      set(C, F, C, F); row.both = read(); row.sites.both = sites();
      if (exp.faiths) {
        set(U, F, U, UF); row.rulerFaith = read();
        set(U, UF, U, F); row.countyFaithOnly = read();
      }
      row.cultures = exp.cultures.map(function (culture) {
        set(U, UF, culture, F);
        return FB.buildingAffinityStatus(s, pid, 0, id).code;
      });
      place([]);
    });
    return out;
  }, { expect:EXPECT, ids:ids });
}

function zeros(keys) {
  const out = {};
  keys.forEach(function (key) { out[key] = 0; });
  return out;
}

function checkBuilding(id, row) {
  const exp = EXPECT[id], none = zeros(Object.keys(exp.county)), full = zeros(RULER_KEYS);
  Object.keys(exp.ruler).forEach(function (key) { full[key] = exp.ruler[key]; });
  const quiet = zeros(RULER_KEYS);
  function close(actual, wanted, label) {
    Object.keys(wanted).forEach(function (key) { expect(actual[key], label + ' ' + key).toBeCloseTo(wanted[key], 9); });
  }
  expect(row.cannotIdle, id).toMatchObject({ code:'idle', can:false });
  expect(row.cannotTech, id).toEqual({ can:false, met:false });
  expect(row.cannotYear, id).toEqual({ can:false, code:'yearMin' });
  if (exp.yearMax) expect(row.cannotLate, id).toEqual({ can:false, code:'yearMax' });
  expect(row.canRuler, id).toBe(true);
  expect(row.canCounty, id).toBe(true);
  expect(row.canBoth, id).toBe(true);
  expect(row.built, id).toBe(true);
  expect(row.recorded, id).toBe(1);
  expect(row.canSecond, id).toBe(false);

  // Idle: no effects and no upkeep. Ruler only: the smaller personal bonus.
  // County only: the bigger county bonus. Both: both.
  const cases = [['idle', 'idle', none, quiet, 0], ['ruler', 'holder', none, full, exp.upkeep],
    ['county', 'county', exp.county, quiet, exp.upkeep], ['both', 'both', exp.county, full, exp.upkeep]];
  if (exp.faiths) {
    // A county needs every listed kind: culture alone or faith alone leaves it idle.
    cases.push(['countyCultureOnly', 'idle', none, quiet, 0], ['countyFaithOnly', 'idle', none, quiet, 0],
      ['rulerFaith', 'holder', none, full, exp.upkeep]);
  } else {
    // A culture-only building is a county match on the residents' culture alone.
    cases.push(['countyCultureOnly', 'county', exp.county, quiet, exp.upkeep]);
  }
  cases.forEach(function (c) {
    const r = row[c[0]];
    expect(r.code, id + ' ' + c[0]).toBe(c[1]);
    close(r.county, c[2], id + ' ' + c[0] + ' county');
    close(r.personal, c[3], id + ' ' + c[0] + ' personal');
    expect(r.upkeep, id + ' ' + c[0] + ' upkeep').toBeCloseTo(c[4], 9);
  });
  // Each listed culture with matching residents is a county match.
  expect(row.cultures, id).toEqual(exp.cultures.map(function () { return 'county'; }));
  if (exp.special) {
    // The special works whenever the building is active, by either match.
    expect(row.sites, id).toEqual({ idle:0, ruler:1, county:1, both:1 });
  }
}

test('hof and thing site build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await exercise(page, info, ['hof', 'thing_site']);
    checkBuilding('hof', result.hof);
    checkBuilding('thing_site', result.thing_site);
  });

test('royal vill and oenach ground build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await exercise(page, info, ['royal_vill', 'oenach_ground']);
    checkBuilding('royal_vill', result.royal_vill);
    checkBuilding('oenach_ground', result.oenach_ground);
  });

test('round tower, palace school and pfalz palace build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await exercise(page, info, ['round_tower', 'palace_school', 'pfalz_palace']);
    checkBuilding('round_tower', result.round_tower);
    checkBuilding('palace_school', result.palace_school);
    checkBuilding('pfalz_palace', result.pfalz_palace);
  });
