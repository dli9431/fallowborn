'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'js/fortifications.js', 'js/building_operations.js', 'js/actions.js', 'js/armies.js', 'js/lordships.js',
  'js/technology.js', 'js/model.js',
  'data/buildings_early_medieval.js', 'data/technology.js', 'data/units.js',
  'data/map_data.js', 'data/cultures.js'
]);

/* The six early Islamic world buildings this card adds. The list is fixed so
   later cards that add to the same file do not change this spec. */
const EXPECT = {
  garrison_quarter:{ role:'garrison', cost:90, upkeep:1, yearMin:634, tech:['fortified_camps'],
    cultures:['arabic'], ruler:{ prestige:0.5, battle:0.02 }, county:{ levy:60, retinue:10 } },
  caravanserai:{ role:'marketplace', cost:100, upkeep:2, yearMin:800, tech:['caravanserais'],
    cultures:['persian', 'arabic'], ruler:{ prestige:1 }, county:{ tax:5, migrationAttraction:1 } },
  ribat:{ role:'training', cost:70, upkeep:1, yearMin:750, tech:['fortified_camps'],
    cultures:['berber', 'andalusi'], ruler:{ piety:1, battle:0.02 }, county:{ levy:30, piety:1 } },
  tiraz_workshop:{ role:'industry', cost:110, upkeep:2, yearMin:700, tech:['horizontal_loom'],
    cultures:['arabic', 'andalusi', 'persian'], ruler:{ prestige:1.5 }, county:{ tax:5 } },
  noria_gardens:{ role:'food_store', cost:80, upkeep:1, yearMin:700, tech:['water_lifting_devices'],
    cultures:['andalusi', 'arabic', 'berber'], ruler:{ prestige:0.5, health:0.004 },
    county:{ tax:2, populationCapacity:0.07, populationFamineProtection:0.1 }, terrain:'farmland' },
  ghulam_barracks:{ role:'garrison', cost:160, upkeep:3, yearMin:830, tech:['mounted_archery', 'diwan_administration'],
    cultures:['arabic', 'persian', 'turkic'], ruler:{ prestige:1, battle:0.03 }, county:{ retinue:25 },
    unit:{ unitClass:'horsearcher', men:20 } }
};
const IDS = Object.keys(EXPECT);
const RULER_KEYS = ['piety', 'prestige', 'battle', 'edu', 'health'];

test('the six buildings are valid special buildings with hard technology reviews, and each Muslim culture has one',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (expect) {
      const ids = Object.keys(expect), reviews = FBDATA.techImpactReviews.features, rows = {};
      ids.forEach(function (id) {
        const def = FBDATA.buildings[id], exp = expect[id], review = reviews['building_' + id];
        rows[id] = def && {
          registered:JSON.stringify(def) === JSON.stringify(FBDATA.buildings_early_medieval[id]),
          role:def.role, cost:def.cost, upkeep:def.upkeep, maxCounty:def.maxCounty, fort:!!def.fort,
          yearMin:def.applicability && def.applicability.yearMin, scoped:Object.keys(def.applicability || {}),
          tech:def.requiresTech, cultures:def.affinity.cultures, faiths:def.affinity.faiths,
          ruler:def.affinity.rulerBonus, county:def.affinity.countyBonus,
          unit:def.special || null, terrain:def.terrains ? def.terrains[0] : null,
          review:review && { mode:review.mode, tech:review.tech, named:!!review.fallback && review.fallback.length > 0 },
          noFortEffect:['defense', 'siege', 'siegeDelay', 'garrison'].every(function (key) { return def[key] === undefined; }),
          baseOnlyUpkeep:Object.keys(def).filter(function (key) {
            return ['tax', 'levy', 'retinue', 'archers', 'piety', 'prestige', 'research'].indexOf(key) >= 0;
          })
        };
      });
      const cover = {};
      ['arabic', 'persian', 'berber', 'andalusi'].forEach(function (culture) {
        cover[culture] = ids.filter(function (id) {
          const a = FBDATA.buildings[id].affinity;
          return a.cultures.indexOf(culture) >= 0 && a.faiths.indexOf('muslim') >= 0;
        });
      });
      return { rows:rows, cover:cover, errors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true),
        cultures:['arabic', 'persian', 'berber', 'andalusi', 'turkic'].map(function (c) { return !!FBDATA.cultures[c]; }) };
    }, EXPECT);
    expect(result.errors).toEqual([]);
    expect(result.techErrors).toEqual([]);
    IDS.forEach(function (id) {
      const exp = EXPECT[id], row = result.rows[id];
      expect(row, id).toMatchObject({ registered:true, role:exp.role, cost:exp.cost, upkeep:exp.upkeep, maxCounty:1,
        fort:false, yearMin:exp.yearMin, scoped:['yearMin'], tech:exp.tech, cultures:exp.cultures, faiths:['muslim'],
        ruler:exp.ruler, county:exp.county, terrain:exp.terrain || null, noFortEffect:true, baseOnlyUpkeep:[],
        review:{ mode:'hard', tech:exp.tech, named:true } });
      expect(row.unit, id).toEqual(exp.unit ? Object.assign({ kind:'unit' }, exp.unit) : null);
    });
    // Arab, Persian, Berber and Andalusi Muslim rulers each have something.
    expect(result.cover.arabic).toEqual(['garrison_quarter', 'caravanserai', 'tiraz_workshop', 'noria_gardens', 'ghulam_barracks']);
    expect(result.cover.persian).toEqual(['caravanserai', 'tiraz_workshop', 'ghulam_barracks']);
    expect(result.cover.berber).toEqual(['ribat', 'noria_gardens']);
    expect(result.cover.andalusi).toEqual(['ribat', 'tiraz_workshop', 'noria_gardens']);
    expect(result.cultures).toEqual([true, true, true, true, true]);
  });

/* One household that rules its home, York, Toledo and a farmland county,
   with each building built, matched and idled in turn. */
async function exercise(page, info, ids) {
  await openGame(page, info);
  await startDeterministicGame(page);
  return page.evaluate(function (args) {
    const expect = args.expect, s = FB.state, p = s.player, home = p.provinceId, me = s.chars[p.charId];
    const farm = Object.keys(FB.world.byId).filter(function (pid) {
      const pr = FB.world.byId[pid];
      return pr && !pr.wasteland && pr.terrain === 'farmland' && [home, 'york', 'toledo'].indexOf(pid) < 0;
    })[0];
    if (!farm) throw new Error('No farmland county to stage');
    const staged = [home, 'york', 'toledo', farm];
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
      const exp = expect[id], def = FBDATA.buildings[id];
      const pid = exp.terrain ? farm : 'york', identity = s.population.counties[pid].identity;
      const C = exp.cultures[0], F = 'sunni', U = 'english', UF = 'norse_pagan';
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
      const row = out[id] = {};
      setTech(exp.tech, true);
      s.date.year = Math.max(s.date.year, 867);
      place([]);

      // Cannot build: idle, missing technology, before its date and, for gardens, off farmland.
      set(U, UF, U, UF); row.cannotIdle = read();
      set(C, F, C, F);
      setTech(exp.tech, false);
      row.cannotTech = { can:FB.canBuildAt(s, pid, 0, id), met:FB.techRequirementMet(s, def.requiresTech, 'player') };
      setTech(exp.tech, true);
      const year = s.date.year;
      s.date.year = exp.yearMin - 1;
      row.cannotYear = { can:FB.canBuildAt(s, pid, 0, id), code:FB.buildingApplicabilityStatus(s, pid, id).code };
      s.date.year = year;
      if (exp.terrain) {
        const bare = [home, 'york', 'toledo'].filter(function (other) { return FB.world.byId[other].terrain !== exp.terrain; })[0];
        if (!bare) throw new Error('No county off ' + exp.terrain);
        const other = s.population.counties[bare].identity;
        other.culture = C; other.religion = F;
        row.cannotTerrain = FB.canBuildAt(s, bare, 0, id);
      }

      // Can build: a matching holder alone, matching residents alone, or both.
      set(C, UF, U, UF); row.canRuler = FB.canBuildAt(s, pid, 0, id);
      set(U, UF, C, F); row.canCounty = FB.canBuildAt(s, pid, 0, id);
      set(C, F, C, F); row.canBoth = FB.canBuildAt(s, pid, 0, id);
      row.built = !!FB.build(s, pid, 0, id);
      row.recorded = s.buildings[pid].filter(function (r) { return r.id === id; }).length;
      row.canSecond = FB.canBuildAt(s, pid, 0, id);

      // The standing building under each match.
      set(U, UF, U, UF); row.idle = read();
      set(C, UF, U, UF); row.ruler = read();
      set(U, F, U, UF); row.rulerFaith = read();
      set(U, UF, C, F); row.county = read();
      set(U, UF, C, UF); row.countyHalf = read();
      set(U, UF, U, F); row.countyFaithOnly = read();
      set(C, F, C, F); row.both = read();
      row.cultures = exp.cultures.map(function (culture) {
        set(U, UF, culture, F);
        return FB.buildingAffinityStatus(s, pid, 0, id).code;
      });
      if (exp.unit) {
        function units() {
          return FB.buildingSpecialUnits(s, 'player').filter(function (u) { return u.buildingId === id; })
            .map(function (u) { return { unitClass:u.unitClass, men:u.men }; });
        }
        row.units = {};
        set(U, UF, U, UF); row.units.idle = units();
        set(C, UF, U, UF); row.units.ruler = units();
        set(U, UF, C, F); row.units.county = units();
        set(C, F, C, F); row.units.both = units();
      }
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
  if (exp.terrain) expect(row.cannotTerrain, id).toBe(false);
  expect(row.canRuler, id).toBe(true);
  expect(row.canCounty, id).toBe(true);
  expect(row.canBoth, id).toBe(true);
  expect(row.built, id).toBe(true);
  expect(row.recorded, id).toBe(1);
  expect(row.canSecond, id).toBe(false);

  // Idle: no effects and no upkeep. Ruler only: the smaller personal bonus.
  // County only: the bigger county bonus. Both: both.
  [['idle', 'idle', none, quiet, 0], ['ruler', 'holder', none, full, exp.upkeep],
    ['rulerFaith', 'holder', none, full, exp.upkeep], ['county', 'county', exp.county, quiet, exp.upkeep],
    ['countyHalf', 'idle', none, quiet, 0], ['countyFaithOnly', 'idle', none, quiet, 0],
    ['both', 'both', exp.county, full, exp.upkeep]].forEach(function (c) {
    const r = row[c[0]];
    expect(r.code, id + ' ' + c[0]).toBe(c[1]);
    close(r.county, c[2], id + ' ' + c[0] + ' county');
    close(r.personal, c[3], id + ' ' + c[0] + ' personal');
    expect(r.upkeep, id + ' ' + c[0] + ' upkeep').toBeCloseTo(c[4], 9);
  });
  // Each listed culture with Muslim residents is a county match.
  expect(row.cultures, id).toEqual(exp.cultures.map(function () { return 'county'; }));
  if (exp.unit) {
    // The men join the host whenever the building is active, by either match.
    expect(row.units, id).toEqual({ idle:[], ruler:[exp.unit], county:[exp.unit], both:[exp.unit] });
  }
}

test('garrison quarter and caravanserai build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await exercise(page, info, ['garrison_quarter', 'caravanserai']);
    checkBuilding('garrison_quarter', result.garrison_quarter);
    checkBuilding('caravanserai', result.caravanserai);
  });

test('ribat and tiraz workshop build, match and idle by ruler and county',
  async function ({ page }, info) {
    const result = await exercise(page, info, ['ribat', 'tiraz_workshop']);
    checkBuilding('ribat', result.ribat);
    checkBuilding('tiraz_workshop', result.tiraz_workshop);
  });

test('noria gardens need farmland and ghulam barracks add horse archers only while they work',
  async function ({ page }, info) {
    const result = await exercise(page, info, ['noria_gardens', 'ghulam_barracks']);
    checkBuilding('noria_gardens', result.noria_gardens);
    checkBuilding('ghulam_barracks', result.ghulam_barracks);
  });
