'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'js/fortifications.js', 'js/building_operations.js', 'js/actions.js', 'js/armies.js', 'js/lordships.js',
  'js/technology.js', 'js/model.js',
  'data/buildings_early_medieval.js', 'data/technology.js', 'data/units.js',
  'data/map_data.js', 'data/cultures.js',
  'data/bookmark_451_identities.js'
]);

/* The six Slavic, Baltic, Finnic and steppe buildings this card adds. The list
   is fixed so later cards that add to the same file do not change this spec.
   cultures and faiths are the listed sets, matchFaith a real faith that
   satisfies faiths, and year a date inside the building's window. */
const EXPECT = {
  slavic_sanctuary:{ role:'worship', cost:85, upkeep:1, yearMin:700, yearMax:1200, year:900, tech:['bloomery_iron'],
    cultures:['slavic', 'rus'], faiths:['slavic_pagan'], matchFaith:'slavic_pagan',
    ruler:{ prestige:0.5, piety:0.5 }, county:{ tax:2, piety:1 }, special:'gathering' },
  sacred_grove:{ role:'worship', cost:80, upkeep:1, yearMin:800, year:900, tech:['pack_saddles'],
    cultures:['baltic'], faiths:['baltic_pagan'], matchFaith:'baltic_pagan',
    ruler:{ piety:1, prestige:0.5 }, county:{ piety:1, tax:1 }, special:'pilgrimage' },
  northern_bathhouse:{ role:'care', cost:60, upkeep:1, yearMin:800, year:900, tech:['cooperage'],
    cultures:['slavic', 'rus', 'finnic'],
    ruler:{ health:0.004 }, county:{ populationCrisisProtection:0.06, populationCapacity:0.02 } },
  royal_horse_herd:{ role:'training', cost:100, upkeep:2, yearMin:400, year:867, tech:['cavalry_saddles'],
    cultures:['magyar', 'turkic', 'khazar', 'hunnic_451', 'avar_568', 'oghuric_476', 'central_steppe_476'],
    ruler:{ prestige:0.5, battle:0.02 }, county:{ levy:40 }, special:'unit', unit:{ unitClass:'horsearcher', men:15 } },
  sacred_mound:{ role:'worship', cost:75, upkeep:1, yearMin:400, year:867, tech:['iron_weaponry'],
    faiths:['tengri', 'steppe_traditional_476', 'hunnic_court_practices_451'], matchFaith:'tengri',
    ruler:{ piety:1, prestige:0.5 }, county:{ piety:1, levy:30 } },
  fur_trading_post:{ role:'marketplace', cost:90, upkeep:1, yearMin:800, year:900, tech:['weights_measures'],
    cultures:['rus', 'finnic', 'sami', 'turkic'], terrains:['forest', 'tundra'],
    ruler:{ prestige:1 }, county:{ tax:4, migrationAttraction:1 } }
};
const IDS = Object.keys(EXPECT);
const RULER_KEYS = ['piety', 'prestige', 'battle', 'edu', 'health'];

test('the six buildings are valid special buildings with hard technology reviews, and each people has one in 451, 800, 867 and 1066',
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
          tech:def.requiresTech, cultures:def.affinity.cultures || null, faiths:def.affinity.faiths || null,
          ruler:def.affinity.rulerBonus, county:def.affinity.countyBonus, terrains:def.terrains || null,
          special:def.special ? def.special.kind : null,
          techKnown:def.requiresTech.every(function (t) {
            return !!FBDATA.tech[t] && FBDATA.tech[t].history.attested[0] <= 451;
          }),
          review:review && { mode:review.mode, tech:review.tech, named:!!review.fallback && review.fallback.length > 0 },
          noFortEffect:['defense', 'siege', 'siegeDelay', 'garrison'].every(function (key) { return def[key] === undefined; }),
          baseOnlyUpkeep:Object.keys(def).filter(function (key) {
            return ['tax', 'levy', 'retinue', 'archers', 'piety', 'prestige', 'research'].indexOf(key) >= 0;
          }),
          noEmDash:!/—/.test(JSON.stringify(def))
        };
      });
      // A people's ruler is offered a building when it lists the culture or faith and its dates cover the year.
      const cover = {};
      [451, 800, 867, 1066].forEach(function (year) {
        cover[year] = {};
        ['slavic', 'rus', 'baltic', 'finnic', 'sami', 'turkic', 'magyar', 'khazar'].forEach(function (culture) {
          cover[year][culture] = ids.filter(function (id) {
            const def = FBDATA.buildings[id], scope = def.applicability;
            return (def.affinity.cultures || []).some(function (c) { return FB.cultureIsA(culture, c); }) &&
              scope.yearMin <= year && (scope.yearMax === undefined || year <= scope.yearMax);
          });
        });
        cover[year].tengri = ids.filter(function (id) {
          const def = FBDATA.buildings[id], scope = def.applicability;
          return (def.affinity.faiths || []).some(function (f) { return FB.faithIsA('tengri', f); }) &&
            scope.yearMin <= year && (scope.yearMax === undefined || year <= scope.yearMax);
        });
      });
      const unitClass = FBDATA.unitClasses.horsearcher;
      return { rows:rows, cover:cover, errors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true),
        cultures:['slavic', 'rus', 'baltic', 'finnic', 'sami', 'turkic', 'magyar', 'khazar'].map(function (c) { return !!FBDATA.cultures[c]; }),
        faiths:['slavic_pagan', 'baltic_pagan', 'tengri'].map(function (f) { return !!FBDATA.religions[f]; }),
        unitReady:!!unitClass && !unitClass.hired };
    }, EXPECT);
    expect(result.errors).toEqual([]);
    expect(result.techErrors).toEqual([]);
    IDS.forEach(function (id) {
      const exp = EXPECT[id], row = result.rows[id];
      expect(row, id).toMatchObject({ registered:true, role:exp.role, cost:exp.cost, upkeep:exp.upkeep, maxCounty:1,
        fort:false, yearMin:exp.yearMin, tech:exp.tech, cultures:exp.cultures || null, faiths:exp.faiths || null,
        ruler:exp.ruler, county:exp.county, terrains:exp.terrains || null, special:exp.special || null,
        techKnown:true, noFortEffect:true, baseOnlyUpkeep:[], noEmDash:true,
        review:{ mode:'hard', tech:exp.tech, named:true } });
      expect(row.yearMax, id).toBe(exp.yearMax);
      expect(row.scoped, id).toEqual(exp.yearMax ? ['yearMax', 'yearMin'] : ['yearMin']);
      // Special buildings cost 60 to 180.
      expect(row.cost, id).toBeGreaterThanOrEqual(60);
      expect(row.cost, id).toBeLessThanOrEqual(180);
    });
    expect(result.cultures).toEqual([true, true, true, true, true, true, true, true]);
    expect(result.faiths).toEqual([true, true, true]);
    expect(result.unitReady).toBe(true);
    // Slavic, Rus, Baltic, Finnic and Sami rulers each have something in 800, 867 and 1066.
    [800, 867, 1066].forEach(function (year) {
      expect(result.cover[year].slavic, 'slavic ' + year).toEqual(['slavic_sanctuary', 'northern_bathhouse']);
      expect(result.cover[year].rus, 'rus ' + year).toEqual(['slavic_sanctuary', 'northern_bathhouse', 'fur_trading_post']);
      expect(result.cover[year].baltic, 'baltic ' + year).toEqual(['sacred_grove']);
      expect(result.cover[year].finnic, 'finnic ' + year).toEqual(['northern_bathhouse', 'fur_trading_post']);
      expect(result.cover[year].sami, 'sami ' + year).toEqual(['fur_trading_post']);
      expect(result.cover[year].turkic, 'turkic ' + year).toEqual(['royal_horse_herd', 'fur_trading_post']);
      expect(result.cover[year].magyar, 'magyar ' + year).toEqual(['royal_horse_herd']);
      expect(result.cover[year].khazar, 'khazar ' + year).toEqual(['royal_horse_herd']);
      expect(result.cover[year].tengri, 'tengri ' + year).toEqual(['sacred_mound']);
    });
    // The steppe buildings already work in 451, and the others wait for their dates.
    expect(result.cover[451].turkic).toEqual(['royal_horse_herd']);
    expect(result.cover[451].tengri).toEqual(['sacred_mound']);
    expect(result.cover[451].slavic).toEqual([]);
    expect(result.cover[451].baltic).toEqual([]);
    expect(result.cover[451].finnic).toEqual([]);
  });

test('the gathering, pilgrimage and unit effects are well formed and valid', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const out = {};
    ['slavic_sanctuary', 'sacred_grove', 'royal_horse_herd'].forEach(function (id) {
      const special = FBDATA.buildings[id].special;
      out[id] = { faults:FB.buildingSpecialFaults(special), kind:special.kind, form:special.form || null,
        choices:special.choices ? special.choices.length : 0, faiths:special.faiths || null,
        unitClass:special.unitClass || null, men:special.men || null };
    });
    return out;
  });
  expect(result.slavic_sanctuary).toMatchObject({ faults:[], kind:'gathering', form:'rite', choices:3 });
  expect(result.sacred_grove).toMatchObject({ faults:[], kind:'pilgrimage', faiths:['baltic_pagan'] });
  expect(result.royal_horse_herd).toMatchObject({ faults:[], kind:'unit', unitClass:'horsearcher', men:15 });
});

/* One household that rules its home and, in the ordinary start, York, Toledo
   and a forest county, with each building built, matched and idled in turn.
   In the 451 start it rules only its home, and the dated steppe ids are the
   ones that start declares. */
async function exercise(page, ids, dated) {
  return page.evaluate(function (args) {
    const expect = args.expect, dated = args.dated, s = FB.state, p = s.player, home = p.provinceId, me = s.chars[p.charId];
    const forest = Object.keys(FB.world.byId).filter(function (pid) {
      const pr = FB.world.byId[pid];
      return pr && !pr.wasteland && pr.terrain === 'forest' && [home, 'york', 'toledo'].indexOf(pid) < 0;
    })[0];
    if (!dated && !forest) throw new Error('No forest county to stage');
    const staged = dated ? [home] : [home, 'york', 'toledo', forest];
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
    // A culture and faith no building here lists, that this start declares.
    function unmatched(table, candidates, listed) {
      return candidates.filter(function (id) {
        return table[id] && !listed.some(function (l) { return FB.cultureIsA(id, l) || FB.faithIsA(id, l); });
      })[0];
    }
    const out = {};
    args.ids.forEach(function (id) {
      const exp = expect[id], def = FBDATA.buildings[id];
      const pid = dated ? home : exp.terrains ? forest : 'york', identity = s.population.counties[pid].identity;
      const declared = exp.cultures ? exp.cultures.filter(function (c) { return !!FBDATA.cultures[c]; }) : [];
      if (dated) {
        // The dated ids are declared by this start alone, so each has to be present.
        out[id + '_declared'] = (exp.cultures || []).concat(exp.faiths || []).filter(function (c) {
          return !!FBDATA.cultures[c] || !!FBDATA.religions[c];
        });
      }
      const C = declared[0], F = exp.matchFaith;
      const U = unmatched(FBDATA.cultures, ['arabic', 'persian', 'frankish', 'roman', 'gothic'], exp.cultures || []);
      const UF = unmatched(FBDATA.religions, ['sunni', 'zoroastrian', 'nicene', 'catholic', 'homoian'], exp.faiths || []);
      const hasC = !!exp.cultures, hasF = !!exp.faiths;
      function set(rc, rf, cc, cf) {
        me.culture = rc; me.religion = rf; identity.culture = cc; identity.religion = cf;
      }
      // The ruler matches on either kind, so one listed kind is enough.
      function rulerOnly() { if (hasC) set(C, UF, U, UF); else set(U, F, U, UF); }
      function countyOnly() { set(U, UF, hasC ? C : U, hasF ? F : UF); }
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
      const siteKind = exp.special === 'gathering' || exp.special === 'pilgrimage';
      function sites() {
        return siteKind ? FB.buildingSpecialSites(s, exp.special).filter(function (row) { return row.buildingId === id; }).length : 0;
      }
      function units() {
        return FB.buildingSpecialUnits(s, 'player').filter(function (u) { return u.buildingId === id; })
          .map(function (u) { return { unitClass:u.unitClass, men:u.men }; });
      }
      const row = out[id] = {};
      const year = dated ? 451 : exp.year;
      setTech(exp.tech, true);
      s.date.year = year;
      place([]);

      // Cannot build: idle, missing technology, before its date and, if it ends, after.
      set(U, UF, U, UF); row.cannotIdle = read();
      set(C || U, F || UF, C || U, F || UF);
      setTech(exp.tech, false);
      row.cannotTech = { can:FB.canBuildAt(s, pid, 0, id), met:FB.techRequirementMet(s, def.requiresTech, 'player') };
      setTech(exp.tech, true);
      s.date.year = exp.yearMin - 1;
      row.cannotYear = { can:FB.canBuildAt(s, pid, 0, id), code:FB.buildingApplicabilityStatus(s, pid, id).code };
      if (exp.yearMax) {
        s.date.year = exp.yearMax + 1;
        row.cannotLate = { can:FB.canBuildAt(s, pid, 0, id), code:FB.buildingApplicabilityStatus(s, pid, id).code };
      }
      s.date.year = year;
      if (exp.terrains && !dated) {
        const bare = ['york', 'toledo'].filter(function (other) {
          return exp.terrains.indexOf(FB.world.byId[other].terrain) < 0;
        })[0];
        if (!bare) throw new Error('No county off ' + exp.terrains.join(', '));
        const other = s.population.counties[bare].identity;
        other.culture = C; other.religion = F || UF;
        set(C, F || UF, C, F || UF);
        row.cannotTerrain = FB.canBuildAt(s, bare, 0, id);
      }

      // Can build: a matching holder alone, matching residents alone, or both.
      rulerOnly(); row.canRuler = FB.canBuildAt(s, pid, 0, id);
      countyOnly(); row.canCounty = FB.canBuildAt(s, pid, 0, id);
      set(C || U, F || UF, C || U, F || UF); row.canBoth = FB.canBuildAt(s, pid, 0, id);
      row.built = !!FB.build(s, pid, 0, id);
      row.recorded = s.buildings[pid].filter(function (r) { return r.id === id; }).length;
      row.canSecond = FB.canBuildAt(s, pid, 0, id);

      // The standing building under each match.
      set(U, UF, U, UF); row.idle = read(); row.sites = { idle:sites() };
      rulerOnly(); row.ruler = read(); row.sites.ruler = sites();
      countyOnly(); row.county = read(); row.sites.county = sites();
      set(C || U, F || UF, C || U, F || UF); row.both = read(); row.sites.both = sites();
      if (hasC && hasF) {
        set(U, UF, C, UF); row.countyCultureOnly = read();
        set(U, UF, U, F); row.countyFaithOnly = read();
        set(U, F, U, UF); row.rulerFaith = read();
      }
      if (exp.unit && !dated) {
        row.units = {};
        set(U, UF, U, UF); row.units.idle = units();
        rulerOnly(); row.units.ruler = units();
        countyOnly(); row.units.county = units();
        set(C || U, F || UF, C || U, F || UF); row.units.both = units();
      }
      // Each listed id that this start declares, with matching residents, is a county match.
      row.cultures = declared.map(function (culture) {
        set(U, UF, culture, hasF ? F : UF);
        return FB.buildingAffinityStatus(s, pid, 0, id).code;
      });
      row.declared = declared;
      if (!hasC) {
        row.faiths = exp.faiths.filter(function (faith) { return !!FBDATA.religions[faith]; }).map(function (faith) {
          set(U, UF, U, faith);
          return FB.buildingAffinityStatus(s, pid, 0, id).code;
        });
      }
      place([]);
    });
    return out;
  }, { expect:EXPECT, ids:ids, dated:!!dated });
}

function zeros(keys) {
  const out = {};
  keys.forEach(function (key) { out[key] = 0; });
  return out;
}

function checkBuilding(id, row, dated) {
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
  if (exp.terrains && !dated) expect(row.cannotTerrain, id).toBe(false);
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
  if (exp.cultures && exp.faiths) {
    // A county needs every listed kind: culture alone or faith alone leaves it idle.
    cases.push(['countyCultureOnly', 'idle', none, quiet, 0], ['countyFaithOnly', 'idle', none, quiet, 0],
      ['rulerFaith', 'holder', none, full, exp.upkeep]);
  }
  cases.forEach(function (c) {
    const r = row[c[0]];
    expect(r.code, id + ' ' + c[0]).toBe(c[1]);
    close(r.county, c[2], id + ' ' + c[0] + ' county');
    close(r.personal, c[3], id + ' ' + c[0] + ' personal');
    expect(r.upkeep, id + ' ' + c[0] + ' upkeep').toBeCloseTo(c[4], 9);
  });
  // Each listed culture or faith this start declares, with matching residents, is a county match.
  if (exp.cultures) {
    expect(row.declared.length, id).toBeGreaterThan(0);
    expect(row.cultures, id).toEqual(row.declared.map(function () { return 'county'; }));
  } else {
    expect(row.faiths.length, id).toBeGreaterThan(0);
    expect(row.faiths, id).toEqual(row.faiths.map(function () { return 'county'; }));
  }
  if (exp.special === 'gathering' || exp.special === 'pilgrimage') {
    // The special works whenever the building is active, by either match.
    expect(row.sites, id).toEqual({ idle:0, ruler:1, county:1, both:1 });
  }
  if (exp.unit && !dated) {
    expect(row.units, id).toEqual({ idle:[], ruler:[exp.unit], county:[exp.unit], both:[exp.unit] });
  }
}

async function ordinary(page, info, ids) {
  await openGame(page, info);
  await startDeterministicGame(page);
  return exercise(page, ids, false);
}

test('slavic sanctuary and sacred grove build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await ordinary(page, info, ['slavic_sanctuary', 'sacred_grove']);
    checkBuilding('slavic_sanctuary', result.slavic_sanctuary);
    checkBuilding('sacred_grove', result.sacred_grove);
  });

test('northern bathhouse and fur trading post build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await ordinary(page, info, ['northern_bathhouse', 'fur_trading_post']);
    checkBuilding('northern_bathhouse', result.northern_bathhouse);
    checkBuilding('fur_trading_post', result.fur_trading_post);
  });

test('royal horse herd and sacred mound build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await ordinary(page, info, ['royal_horse_herd', 'sacred_mound']);
    checkBuilding('royal_horse_herd', result.royal_horse_herd);
    checkBuilding('sacred_mound', result.sacred_mound);
  });

test('in the 451 start the horse herd and sacred mound work for the dated Hunnic and Oghuric peoples',
  async function ({ page }, info) {
    await beginBookmark(page, info, '451', 'farmer_451');
    const result = await exercise(page, ['royal_horse_herd', 'sacred_mound'], true);
    // The dated ids are real in this start and unreachable from the ordinary one.
    expect(result.royal_horse_herd_declared).toEqual(expect.arrayContaining(['hunnic_451', 'oghuric_476']));
    expect(result.sacred_mound_declared).toEqual(expect.arrayContaining(['hunnic_court_practices_451', 'steppe_traditional_476']));
    expect(result.royal_horse_herd.declared).toEqual(expect.arrayContaining(['hunnic_451', 'oghuric_476']));
    checkBuilding('royal_horse_herd', result.royal_horse_herd, true);
    checkBuilding('sacred_mound', result.sacred_mound, true);
  });
