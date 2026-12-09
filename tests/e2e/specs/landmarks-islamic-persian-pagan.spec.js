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

/* The landmarks this card adds, with the county, first year, technologies and
   the culture and faith that match each one. Later cards add more landmarks to
   the same table, so every check below reads only these ids. The Lighthouse of
   Alexandria lists no match, so it has no culture or faith here. */
const IDS = {
  dome_of_the_rock:{ county:'jerusalem', year:691, tech:['lime_mortar', 'geometry', 'glassblowing'],
    culture:'arabic', faith:'sunni' },
  great_mosque_damascus:{ county:'damascus', year:706, tech:['lime_mortar', 'geometry', 'glassblowing'],
    culture:'arabic', faith:'sunni' },
  great_mosque_kairouan:{ county:'kairouan', year:670, tech:['lime_mortar', 'geometry', 'glazed_pottery'],
    culture:'berber', faith:'sunni' },
  great_mosque_cordoba:{ county:'cordoba', year:785, tech:['lime_mortar', 'geometry', 'stone_sawing'],
    culture:'andalusi', faith:'sunni' },
  great_mosque_samarra:{ county:'samarra', year:848, tech:['lime_mortar', 'geometry', 'glassblowing'],
    culture:'arabic', faith:'sunni' },
  al_azhar:{ county:'fustat', year:970, tech:['lime_mortar', 'geometry', 'paper_scholarship'],
    culture:'arabic', faith:'sunni' },
  al_qarawiyyin:{ county:'fes', year:859, tech:['lime_mortar', 'geometry', 'paper_making'],
    culture:'berber', faith:'sunni' },
  arch_of_ctesiphon:{ county:'baghdad', year:540, tech:['lime_mortar', 'geometry'],
    culture:'persian', faith:'zoroastrian' },
  adur_gushnasp:{ county:'tabriz', year:450, tech:['lime_mortar', 'geometry'],
    culture:'persian', faith:'zoroastrian' },
  pharos_of_alexandria:{ county:'alexandria', year:-280, tech:['lime_mortar', 'geometry', 'harbor_works'],
    culture:null, faith:null },
  uppsala_temple:{ county:'uppsala', year:600, tech:['bloomery_iron', 'lost_wax_casting'],
    culture:'norse', faith:'norse_pagan' }
};
const OPEN = 'pharos_of_alexandria';
const MATCHED = Object.keys(IDS).filter(function (id) { return id !== OPEN; });
// Neither the ruler nor the county of any matched landmark here uses this pair.
const OTHER = { culture:'italian', faith:'catholic' };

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

test('each landmark is valid, has dated real-county data, a hard review and its bonuses, and no sacred place is buildable',
  async function ({ page }, info) {
    await openGame(page, info);
    await startDeterministicGame(page);
    const r = await page.evaluate(function (args) {
      const ids = args.ids, open = args.open, faults = [], reviews = FBDATA.techImpactReviews.features;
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
        if (!def.role || !FB.BUILDING_ROLES[def.role]) fault('role');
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
        if (id === open) {
          if (a) fault('the lighthouse needs no culture or faith');
          if (!(def.tax > 0)) fault('the lighthouse bonus is a base field');
        } else {
          if (!a || !((a.faiths && a.faiths.length) || (a.cultures && a.cultures.length))) fault('match');
          else if (!a.rulerBonus || !a.countyBonus || !Object.keys(a.rulerBonus).length || !Object.keys(a.countyBonus).length)
            fault('both bonuses');
          else if (sum(a.countyBonus) <= sum(a.rulerBonus)) fault('county bonus is not the bigger one');
          if (a && a.faiths && a.faiths.indexOf('catholic') >= 0) fault('a Christian faith in a non-Christian landmark');
          if ((def.research || 0) + ((a && a.countyBonus && a.countyBonus.research) || 0) > 2) fault('research');
          if (FB.buildingAffinityFaults(a || {}).length) fault('affinity validator');
        }
        if (FB.buildingLandmarkFaults(def.landmark, def).length) fault('landmark validator');
        const text = [def.name, def.desc].join(' ');
        if (/[—`']/.test(text) || text.indexOf('${') >= 0) fault('text');
      });
      // The Kaaba and the Prophet's Mosque are never buildings.
      const sacred = Object.keys(FBDATA.buildings).filter(function (id) {
        const def = FBDATA.buildings[id], name = typeof def.name === 'string' ? def.name : def.name && def.name.default;
        return /kaaba|prophet|masjid_al/i.test(id + ' ' + (name || ''));
      });
      return { faults:faults, sacred:sacred, owned:Object.keys(FBDATA.buildings_landmarks),
        buildingErrors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true) };
    }, { ids:IDS, open:OPEN });
    expect(r.faults).toEqual([]);
    expect(r.sacred).toEqual([]);
    expect(r.owned).toEqual(expect.arrayContaining(Object.keys(IDS)));
    expect(r.buildingErrors).toEqual([]);
    expect(r.techErrors).toEqual([]);
  });

test('each landmark can be built by a Duke and refuses a missing technology, early year, low development, low rank, wrong county and second copy',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareDuke(page);
    const r = await page.evaluate(function (args) {
      const ids = args.ids, other = args.other;
      const s = FB.state, p = s.player, me = s.chars[p.charId], tech = FB.realmTechRecord(s), out = {};
      function setIdentity(pid, culture, faith) {
        const identity = s.population.counties[pid].identity;
        identity.culture = culture; identity.religion = faith;
        me.culture = culture; me.religion = faith;
      }
      Object.keys(ids).forEach(function (id) {
        const def = FBDATA.buildings[id], pid = ids[id].county, row = {};
        // A start-of-play year that every landmark can be tested in.
        const open = Math.max(def.applicability.yearMin, 326);
        const reset = function () { s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid); };
        reset();
        setIdentity(pid, ids[id].culture || other.culture, ids[id].faith || other.faith);
        p.tier = 5; s.dev[pid] = 9; s.date.year = open;
        tech.completed = ids[id].tech.slice(); tech.active = []; tech.progress = {}; tech.priorities = {};
        FB.invalidateTechBonuses();
        row.ready = FB.buildingLandmarkStatus(s, pid, 0, id).ready;
        row.can = FB.canBuildAt(s, pid, 0, id);
        tech.completed = ids[id].tech.slice(1); FB.invalidateTechBonuses();
        row.noTech = FB.canBuildAt(s, pid, 0, id);
        tech.completed = ids[id].tech.slice(); FB.invalidateTechBonuses();
        s.date.year = def.applicability.yearMin - 1;
        row.early = FB.buildingApplicabilityStatus(s, pid, id).ready;
        s.date.year = open;
        s.dev[pid] = def.devMin - 1;
        row.lowDev = FB.canBuildAt(s, pid, 0, id);
        s.dev[pid] = 9;
        p.tier = 4;
        row.lowRank = FB.buildingLandmarkStatus(s, pid, 0, id).code;
        p.tier = 5;
        // Name another landmark's county as the wrong place.
        const wrong = Object.keys(ids).map(function (k) { return ids[k].county; })
          .filter(function (county) { return county !== pid; })[0];
        row.wrongCounty = FB.buildingLandmarkStatus(s, wrong, 0, id).code;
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
    }, { ids:IDS, other:OTHER });
    Object.keys(IDS).forEach(function (id) {
      expect(r[id], id).toEqual({ ready:true, can:true, noTech:false, early:false, lowDev:false,
        lowRank:'rank', wrongCounty:'county', built:true, spent:true, standing:1, copy:'copy', again:false });
    });
  });

test('each matched landmark needs both matches to be built and gives its bonuses for ruler only, county only, both and neither',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareDuke(page);
    const r = await page.evaluate(function (args) {
      const ids = args.ids, other = args.other;
      const s = FB.state, p = s.player, me = s.chars[p.charId], tech = FB.realmTechRecord(s), out = {};
      function setCounty(pid, culture, faith) {
        const identity = s.population.counties[pid].identity;
        identity.culture = culture; identity.religion = faith;
      }
      function setRuler(culture, faith) { me.culture = culture; me.religion = faith; }
      function near(a, b) { return Math.abs((a || 0) - (b || 0)) < 1e-9; }
      args.list.forEach(function (id) {
        const def = FBDATA.buildings[id], a = def.affinity, pid = ids[id].county, row = {};
        const culture = ids[id].culture, faith = ids[id].faith;
        s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid);
        p.tier = 5; s.dev[pid] = 9; s.date.year = Math.max(def.applicability.yearMin, 326);
        tech.completed = ids[id].tech.slice(); tech.active = []; tech.progress = {}; tech.priorities = {};
        FB.invalidateTechBonuses();
        const modes = {
          both:[true, true], ruler:[true, false], county:[false, true], neither:[false, false]
        };
        function apply(mode) {
          setRuler(modes[mode][0] ? culture : other.culture, modes[mode][0] ? faith : other.faith);
          setCounty(pid, modes[mode][1] ? culture : other.culture, modes[mode][1] ? faith : other.faith);
        }
        // Before building: only both matches make the landmark constructable.
        row.status = {};
        Object.keys(modes).forEach(function (mode) {
          apply(mode);
          const status = FB.buildingLandmarkStatus(s, pid, 0, id);
          row.status[mode] = { ready:status.ready, code:status.code, can:FB.canBuildAt(s, pid, 0, id) };
        });
        apply('both');
        row.built = !!FB.build(s, pid, 0, id);
        const record = FB.builtIn(s, pid).filter(function (b) { return b.id === id; })[0];
        row.effects = {};
        Object.keys(modes).forEach(function (mode) {
          apply(mode);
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
    }, { ids:IDS, other:OTHER, list:MATCHED });
    MATCHED.forEach(function (id) {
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

test('the Lighthouse of Alexandria is built and works for any holder and any county residents',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareDuke(page);
    const r = await page.evaluate(function (args) {
      const want = args.ids[args.open], pid = want.county;
      const s = FB.state, p = s.player, me = s.chars[p.charId], tech = FB.realmTechRecord(s);
      const def = FBDATA.buildings[args.open], out = { status:[], effects:[] };
      s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid);
      p.tier = 5; s.dev[pid] = 9; s.date.year = 451;
      tech.completed = want.tech.slice(); tech.active = []; tech.progress = {}; tech.priorities = {};
      FB.invalidateTechBonuses();
      [['italian', 'catholic'], ['norse', 'norse_pagan'], ['persian', 'zoroastrian']].forEach(function (pair) {
        me.culture = pair[0]; me.religion = pair[1];
        const identity = s.population.counties[pid].identity;
        identity.culture = pair[0]; identity.religion = pair[1];
        const status = FB.buildingLandmarkStatus(s, pid, 0, args.open);
        out.status.push({ ready:status.ready, match:status.match, can:FB.canBuildAt(s, pid, 0, args.open) });
      });
      out.built = !!FB.build(s, pid, 0, args.open);
      const record = FB.builtIn(s, pid).filter(function (b) { return b.id === args.open; })[0];
      [['italian', 'catholic'], ['arabic', 'sunni']].forEach(function (pair) {
        me.culture = pair[0]; me.religion = pair[1];
        const identity = s.population.counties[pid].identity;
        identity.culture = pair[0]; identity.religion = pair[1];
        FB.invalidateBuildingIndex(s, pid);
        const e = FB.buildingOperations.effects(s, pid, record);
        out.effects.push({ tax:e.tax, migration:e.migrationAttraction, upkeep:e.upkeep,
          affinity:e.affinityStatus === undefined, ruler:e.rulerBonus === undefined });
      });
      out.def = { tax:def.tax, migration:def.migrationAttraction, upkeep:def.upkeep };
      s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid);
      return out;
    }, { ids:IDS, open:OPEN });
    expect(r.status).toEqual([
      { ready:true, match:null, can:true }, { ready:true, match:null, can:true }, { ready:true, match:null, can:true }
    ]);
    expect(r.built).toBe(true);
    const same = { tax:r.def.tax, migration:r.def.migration, upkeep:r.def.upkeep, affinity:true, ruler:true };
    expect(r.effects).toEqual([same, same]);
  });
