'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'index.html', 'data/buildings_landmarks.js', 'data/technology.js', 'data/counties.js', 'data/cultures.js',
  'data/map_data.js', 'data/settlements.js', 'js/fortifications.js', 'js/actions.js',
  'js/building_operations.js', 'js/station.js', 'js/lordships.js', 'js/model.js',
  'js/population.js', 'js/technology.js', 'js/treasury.js', 'js/world.js'
]);

/* The landmarks this card adds, with the county, first year and technologies
   each one needs. Later cards add more landmarks to the same table, so every
   check below reads only these ids. */
const IDS = {
  old_st_peters:{ county:'roma', year:326, tech:['lime_mortar', 'geometry'] },
  san_vitale:{ county:'ravenna', year:526, tech:['lime_mortar', 'geometry', 'glassblowing'] },
  palatine_chapel:{ county:'aachen', year:792, tech:['lime_mortar', 'geometry', 'lost_wax_casting'] },
  santiago_cathedral:{ county:'santiago', year:1075, tech:['lime_mortar', 'geometry', 'stone_sawing'] },
  st_marks_basilica:{ county:'venezia', year:1063, tech:['lime_mortar', 'geometry', 'glassblowing'] },
  cluny_abbey:{ county:'macon', year:1088, tech:['lime_mortar', 'geometry', 'scriptoria'] },
  pisa_cathedral:{ county:'pisa', year:1063, tech:['lime_mortar', 'geometry', 'stone_sawing'] },
  westminster_abbey:{ county:'london', year:1050, tech:['lime_mortar', 'geometry', 'bell_casting'] },
  durham_cathedral:{ county:'durham', year:1093, tech:['lime_mortar', 'geometry', 'ribbed_vaulting'] },
  notre_dame_paris:{ county:'paris', year:1163, tech:['lime_mortar', 'geometry', 'ribbed_vaulting', 'bell_casting'] }
};

/* The household becomes a Duke holding every landmark county with ample gold. */
async function prepareDuke(page) {
  await startDeterministicGame(page);
  await page.evaluate(function (ids) {
    const s = FB.state, p = s.player, home = p.provinceId;
    const counties = Object.keys(ids).map(function (id) { return ids[id].county; });
    p.tier = 5; p.provs = [home].concat(counties); p.gold = 1000000; p.liege = null;
    if (p.flags) delete p.flags.mason_visit;
    p.provs.forEach(function (pid) {
      s.owner[pid] = s.holder[pid] = 'player';
      s.dev[pid] = 9;
      s.buildings[pid] = [];
      FB.invalidateBuildingIndex(s, pid);
    });
    FB.foundPlayerRealm(s);
    p.provs.forEach(function (pid) {
      FB.rememberSettlementSites(s, pid);
      for (let slot = 1; slot < FB.settlementVisibleCount(s, pid); slot++) {
        FB.assignSettlementLordship(s, pid, slot, p.charId);
      }
    });
    FB.invalidateSettlementLordships(s); FB.invalidateFortIndex();
    s.wars = {}; s.armies = []; s.greatHolyWar = null;
    FB.game.setPaused(true);
  }, IDS);
}

test('each Latin West landmark is valid, has dated real-county data, a hard review and two bonuses',
  async function ({ page }, info) {
    await openGame(page, info);
    await startDeterministicGame(page);
    const r = await page.evaluate(function (ids) {
      const faults = [], reviews = FBDATA.techImpactReviews.features;
      const provinces = {};
      FBDATA.provinces.forEach(function (row) { provinces[row.id] = true; });
      function sum(bonus) {
        return Object.keys(bonus).reduce(function (t, k) { return t + bonus[k]; }, 0);
      }
      Object.keys(ids).forEach(function (id) {
        const want = ids[id], def = FBDATA.buildings[id], table = FBDATA.buildings_landmarks[id];
        const fault = function (text) { faults.push(id + ': ' + text); };
        if (!def || !table) { fault('missing'); return; }
        if (JSON.stringify(def) !== JSON.stringify(table) || def === table) fault('registration');
        if (def.role !== 'worship' || !FB.BUILDING_ROLES[def.role]) fault('role');
        if (def.cost < 500 || def.cost > 1200) fault('cost');
        if (typeof def.upkeep !== 'number' || def.upkeep <= 0) fault('upkeep');
        if (def.maxCounty !== 1) fault('one of a kind');
        if (!def.landmark || def.landmark.county !== want.county || def.landmark.tierMin < 5) fault('landmark');
        if (!provinces[want.county] || !FB.world.byId[want.county]) fault('county is not on the map');
        if (def.aiBuildOrder !== undefined) fault('landmarks cannot declare an AI order');
        if (!def.applicability || def.applicability.yearMin !== want.year ||
            def.applicability.yearMax !== undefined || Object.keys(def.applicability).length !== 1) fault('dates');
        if (!def.devMin || def.devMin < 5) fault('development');
        if (def.requiresTech.join() !== want.tech.join()) fault('technologies');
        want.tech.forEach(function (tech) { if (!FBDATA.tech[tech]) fault('unknown technology ' + tech); });
        const review = reviews['building_' + id];
        if (!review || review.mode !== 'hard' || review.tech.join() !== want.tech.join() || !review.fallback) fault('review');
        const a = def.affinity;
        if (!a || !a.faiths || !a.faiths.length) fault('faith match');
        else if (!a.rulerBonus || !a.countyBonus || !Object.keys(a.rulerBonus).length || !Object.keys(a.countyBonus).length)
          fault('both bonuses');
        else if (sum(a.countyBonus) <= sum(a.rulerBonus)) fault('county bonus is not the bigger one');
        if ((def.research || 0) + ((a && a.countyBonus && a.countyBonus.research) || 0) > 2) fault('research');
        if (FB.buildingAffinityFaults(a || {}).length || FB.buildingLandmarkFaults(def.landmark, def).length) fault('validator');
        const text = [def.name, def.desc].join(' ');
        if (/[—`']/.test(text) || text.indexOf('${') >= 0) fault('text');
      });
      return { faults:faults, owned:Object.keys(FBDATA.buildings_landmarks),
        buildingErrors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true) };
    }, IDS);
    expect(r.faults).toEqual([]);
    expect(r.owned).toEqual(expect.arrayContaining(Object.keys(IDS)));
    expect(r.buildingErrors).toEqual([]);
    expect(r.techErrors).toEqual([]);
  });

test('each landmark can be built with a matching Duke and refuses a missing technology, early year, low development, low rank, wrong county and second copy',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareDuke(page);
    const r = await page.evaluate(function (ids) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], home = p.provinceId, tech = FB.realmTechRecord(s), out = {};
      function setIdentity(pid, culture, faith) {
        const identity = s.population.counties[pid].identity;
        identity.culture = culture; identity.religion = faith;
        me.culture = culture; me.religion = faith;
      }
      Object.keys(ids).forEach(function (id) {
        const def = FBDATA.buildings[id], pid = ids[id].county, row = {}, a = def.affinity;
        const reset = function () { s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid); };
        reset();
        setIdentity(pid, a.cultures ? a.cultures[0] : 'italian', a.faiths[0]);
        p.tier = 5; s.dev[pid] = 9; s.date.year = def.applicability.yearMin;
        tech.completed = ids[id].tech.slice(); tech.active = []; tech.progress = {}; tech.priorities = {};
        FB.invalidateTechBonuses();
        row.ready = FB.buildingLandmarkStatus(s, pid, 0, id).ready;
        row.can = FB.canBuildAt(s, pid, 0, id);
        tech.completed = ids[id].tech.slice(1); FB.invalidateTechBonuses();
        row.noTech = FB.canBuildAt(s, pid, 0, id);
        tech.completed = ids[id].tech.slice(); FB.invalidateTechBonuses();
        s.date.year = def.applicability.yearMin - 1;
        row.early = FB.canBuildAt(s, pid, 0, id);
        s.date.year = def.applicability.yearMin;
        s.dev[pid] = def.devMin - 1;
        row.lowDev = FB.canBuildAt(s, pid, 0, id);
        s.dev[pid] = 9;
        p.tier = 4;
        row.lowRank = FB.buildingLandmarkStatus(s, pid, 0, id).code;
        p.tier = 5;
        // The household's own county is london, so name another landmark's county.
        const other = Object.keys(ids).map(function (k) { return ids[k].county; })
          .filter(function (county) { return county !== pid; })[0];
        row.wrongCounty = FB.buildingLandmarkStatus(s, other, 0, id).code;
        const cost = FB.buildCost(s, pid, id), gold = p.gold;
        row.built = !!FB.build(s, pid, 0, id);
        row.spent = Math.abs(gold - p.gold - cost) < 1e-6;
        row.standing = FB.builtIn(s, pid).filter(function (b) { return b.id === id && !b.ruined; }).length;
        row.copy = FB.buildingLandmarkStatus(s, pid, 0, id).code;
        row.again = FB.canBuildAt(s, pid, 0, id);
        out[id] = row;
        reset();
      });
      return out;
    }, IDS);
    Object.keys(IDS).forEach(function (id) {
      expect(r[id], id).toEqual({ ready:true, can:true, noTech:false, early:false, lowDev:false,
        lowRank:'rank', wrongCounty:'county', built:true, spent:true, standing:1, copy:'copy', again:false });
    });
  });

test('each landmark needs both matches to be built and gives its bonuses for ruler only, county only, both and neither',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareDuke(page);
    const r = await page.evaluate(function (ids) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], tech = FB.realmTechRecord(s), out = {};
      function setCounty(pid, culture, faith) {
        const identity = s.population.counties[pid].identity;
        identity.culture = culture; identity.religion = faith;
      }
      function setRuler(culture, faith) { me.culture = culture; me.religion = faith; }
      function near(a, b) { return Math.abs((a || 0) - (b || 0)) < 1e-9; }
      Object.keys(ids).forEach(function (id) {
        const def = FBDATA.buildings[id], a = def.affinity, pid = ids[id].county, row = {};
        const culture = a.cultures ? a.cultures[0] : 'italian', faith = a.faiths[0];
        s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid);
        p.tier = 5; s.dev[pid] = 9; s.date.year = def.applicability.yearMin;
        tech.completed = ids[id].tech.slice(); tech.active = []; tech.progress = {}; tech.priorities = {};
        FB.invalidateTechBonuses();
        const modes = {
          both:[true, true], ruler:[true, false], county:[false, true], neither:[false, false]
        };
        // Before building: only both matches make the landmark constructable.
        row.status = {};
        Object.keys(modes).forEach(function (mode) {
          setRuler(modes[mode][0] ? culture : 'arabic', modes[mode][0] ? faith : 'sunni');
          setCounty(pid, modes[mode][1] ? culture : 'arabic', modes[mode][1] ? faith : 'sunni');
          const status = FB.buildingLandmarkStatus(s, pid, 0, id);
          row.status[mode] = { ready:status.ready, code:status.code, can:FB.canBuildAt(s, pid, 0, id) };
        });
        setRuler(culture, faith); setCounty(pid, culture, faith);
        row.built = !!FB.build(s, pid, 0, id);
        const record = FB.builtIn(s, pid).filter(function (b) { return b.id === id; })[0];
        row.effects = {};
        Object.keys(modes).forEach(function (mode) {
          setRuler(modes[mode][0] ? culture : 'arabic', modes[mode][0] ? faith : 'sunni');
          setCounty(pid, modes[mode][1] ? culture : 'arabic', modes[mode][1] ? faith : 'sunni');
          FB.invalidateBuildingIndex(s, pid);
          const e = FB.buildingOperations.effects(s, pid, record), bonus = a.countyBonus;
          const idle = !modes[mode][0] && !modes[mode][1];
          row.effects[mode] = {
            code:e.affinityStatus && e.affinityStatus.code,
            upkeep:near(e.upkeep, idle ? 0 : def.upkeep),
            county:Object.keys(bonus).every(function (k) {
              return near(e[k], idle ? 0 : (def[k] || 0) + (modes[mode][1] ? bonus[k] : 0));
            }),
            ruler:modes[mode][0] ? JSON.stringify(e.rulerBonus) === JSON.stringify(a.rulerBonus) : e.rulerBonus === undefined
          };
        });
        out[id] = row;
        s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid);
      });
      return out;
    }, IDS);
    Object.keys(IDS).forEach(function (id) {
      expect(r[id].status, id).toEqual({
        both:{ ready:true, code:null, can:true },
        ruler:{ ready:false, code:'affinity', can:false },
        county:{ ready:false, code:'affinity', can:false },
        neither:{ ready:false, code:'affinity', can:false }
      });
      expect(r[id].built, id).toBe(true);
      expect(r[id].effects, id).toEqual({
        both:{ code:'both', upkeep:true, county:true, ruler:true },
        ruler:{ code:'holder', upkeep:true, county:true, ruler:true },
        county:{ code:'county', upkeep:true, county:true, ruler:true },
        neither:{ code:'idle', upkeep:true, county:true, ruler:true }
      });
    });
  });
