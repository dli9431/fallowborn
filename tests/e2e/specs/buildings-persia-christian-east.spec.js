'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'index.html', 'data/technology.js', 'data/map_data.js', 'data/cultures.js', 'data/units.js',
  'data/buildings_late_antique.js',
  'js/model.js', 'js/technology.js', 'js/actions.js', 'js/fortifications.js', 'js/world.js',
  'js/lordships.js', 'js/population.js', 'js/treasury.js', 'js/building_operations.js'
]);

/* The seven Persian, Caucasian, Syriac, Jewish, Egyptian and Ethiopian special
   buildings this file adds, with the technology each needs, the effect kind it
   carries and the culture and faith that match its affinity. Syriac School
   lists both a culture and faiths, so its county needs both. */
const IDS = {
  fire_temple:{ tech:'lime_mortar', faith:'zoroastrian', kind:'pilgrimage' },
  dehqan_estate:{ tech:'cavalry_saddles', culture:'persian', kind:'unit' },
  syriac_school:{ tech:'manuscript_codex', culture:'syriac', faith:'east_syriac', kind:'school' },
  jewish_academy:{ tech:'written_law', faith:'jewish', kind:'school' },
  caucasian_domed_church:{ tech:'lime_mortar', culture:'georgian' },
  aksumite_church:{ tech:'lime_mortar', culture:'abyssinian' },
  pilgrim_martyrium:{ tech:'lime_mortar', culture:'coptic', kind:'pilgrimage' }
};
/* The upkeep each building charges while it works. */
const UPKEEP = { fire_temple:2, dehqan_estate:2, syriac_school:2, jewish_academy:2, caucasian_domed_church:2,
  aksumite_church:1, pilgrim_martyrium:2 };
const UNMATCHED = { culture:'frankish', faith:'norse_pagan' };
const BASE_ONLY_UPKEEP = ['tax', 'dev', 'pop', 'prestige', 'piety', 'research', 'levy', 'retinue', 'archers',
  'defense', 'siege', 'populationCapacity', 'populationFamineProtection', 'populationCrisisProtection',
  'migrationAttraction', 'communityFaithPressure'];

async function prepareLord(page) {
  await startDeterministicGame(page);
  await page.evaluate(function () {
    const s = FB.state, p = s.player;
    p.tier = 4; p.provs = [p.provinceId, 'york']; p.gold = 100000; p.liege = null;
    for (const pid of p.provs) {
      s.owner[pid] = s.holder[pid] = 'player'; s.dev[pid] = 8;
      s.buildings[pid] = [];
      FB.invalidateBuildingIndex(s, pid);
    }
    FB.foundPlayerRealm(s);
    for (const pid of p.provs) {
      FB.rememberSettlementSites(s, pid);
      for (let slot = 1; slot < FB.settlementVisibleCount(s, pid); slot++) {
        if (!FB.assignSettlementLordship(s, pid, slot, p.charId)) throw new Error('Site grant failed');
      }
    }
    FB.invalidateSettlementLordships(s); FB.invalidateFortIndex();
    s.wars = {}; s.armies = []; s.greatHolyWar = null;
    FB.game.setPaused(true);
  });
}

test('the seven Persian, Caucasian, Syriac, Jewish, Egyptian and Ethiopian buildings are valid special buildings with a hard review each',
  async function ({ page }, info) {
    await openGame(page, info);
    const r = await page.evaluate(function (args) {
      const ids = args.ids, upkeepOnly = args.upkeepOnly, faults = [];
      Object.keys(ids).forEach(function (id) {
        const def = FBDATA.buildings[id], table = FBDATA.buildings_late_antique[id];
        const fault = function (text) { faults.push(id + ': ' + text); };
        if (!def || !table) { fault('missing'); return; }
        if (def.requiresTech !== ids[id].tech || !FBDATA.tech[ids[id].tech]) fault('technology');
        if (def.cost < 60 || def.cost > 180) fault('cost');
        if (typeof def.upkeep !== 'number' || def.upkeep < 1) fault('upkeep');
        if (def.maxCounty !== 1) fault('one per county');
        if (!FB.BUILDING_ROLES[def.role] || def.role === 'unassigned' || def.fort || def.landmark) fault('role');
        upkeepOnly.forEach(function (key) { if (def[key] !== undefined) fault('base field ' + key); });
        const a = def.affinity;
        if (!a || FB.buildingAffinityFaults(a).length) fault('affinity');
        else {
          if (!Object.keys(a.rulerBonus).length || !Object.keys(a.countyBonus).length) fault('bonuses');
          if ((a.rulerBonus.research || 0) !== 0 || (a.countyBonus.research || 0) > 1) fault('research');
          if (!a.cultures && !a.faiths) fault('identity');
        }
        if (ids[id].kind) {
          if (!def.special || def.special.kind !== ids[id].kind) fault('special kind');
        } else if (def.special !== undefined) fault('unexpected special');
        if (def.special !== undefined && FB.buildingSpecialFaults(def.special).length) fault('special');
        if (def.applicability && (def.applicability.eras || def.applicability.countyIds)) fault('applicability');
        const review = FBDATA.techImpactReviews.features['building_' + id];
        if (!review || review.mode !== 'hard' || review.tech.join() !== ids[id].tech || !review.fallback) fault('review');
        const text = [def.name, def.desc].join(' ');
        if (/[—`']/.test(text) || text.indexOf('${') >= 0) fault('text');
      });
      return { faults:faults, owned:Object.keys(FBDATA.buildings_late_antique).sort(),
        buildingErrors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true) };
    }, { ids:IDS, upkeepOnly:BASE_ONLY_UPKEEP });
    expect(r.faults).toEqual([]);
    expect(r.owned).toEqual(expect.arrayContaining(Object.keys(IDS)));
    expect(r.buildingErrors).toEqual([]);
    expect(r.techErrors).toEqual([]);
  });

test('Persian, Zoroastrian, Armenian, Georgian, Syriac, Jewish, Coptic and Abyssinian rulers have buildings of their own across the starts',
  async function ({ page }, info) {
    await openGame(page, info);
    const r = await page.evaluate(function (ids) {
      const out = {};
      [451, 476, 493, 568, 634, 711].forEach(function (year) {
        const open = Object.keys(ids).filter(function (id) {
          const scope = FBDATA.buildings[id].applicability || {};
          return (scope.yearMin === undefined || scope.yearMin <= year) &&
            (scope.yearMax === undefined || scope.yearMax >= year);
        });
        const row = {};
        ['persian', 'armenian', 'georgian', 'syriac', 'coptic', 'abyssinian'].forEach(function (culture) {
          row[culture] = open.filter(function (id) {
            return (FBDATA.buildings[id].affinity.cultures || []).indexOf(culture) >= 0;
          }).sort();
        });
        ['zoroastrian', 'jewish', 'east_syriac', 'miaphysite'].forEach(function (faith) {
          row[faith] = open.filter(function (id) {
            return (FBDATA.buildings[id].affinity.faiths || []).indexOf(faith) >= 0;
          }).sort();
        });
        out[year] = row;
      });
      return out;
    }, IDS);
    [451, 476, 493, 568, 634, 711].forEach(function (year) {
      const caucasian = year >= 480 ? ['caucasian_domed_church'] : [];
      expect(r[year].persian, String(year)).toEqual(['dehqan_estate']);
      expect(r[year].zoroastrian, String(year)).toEqual(['fire_temple']);
      expect(r[year].armenian, String(year)).toEqual(caucasian);
      expect(r[year].georgian, String(year)).toEqual(caucasian);
      expect(r[year].syriac, String(year)).toEqual(['syriac_school']);
      expect(r[year].east_syriac, String(year)).toEqual(['syriac_school']);
      expect(r[year].miaphysite, String(year)).toEqual(['syriac_school']);
      expect(r[year].jewish, String(year)).toEqual(['jewish_academy']);
      expect(r[year].coptic, String(year)).toEqual(['pilgrim_martyrium']);
      expect(r[year].abyssinian, String(year)).toEqual(['aksumite_church']);
    });
  });

test('each building is raised with its technology and refuses a missing technology, low development, no match, an early year or a second copy',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareLord(page);
    const r = await page.evaluate(function (args) {
      const s = FB.state, pid = 'york', me = s.chars[s.player.charId], knowledge = FB.realmTechRecord(s);
      const identity = s.population.counties[pid].identity, out = {};
      knowledge.active = []; knowledge.progress = {}; knowledge.priorities = {};
      s.date.year = 568;
      function identify(info, matched) {
        const culture = matched && info.culture ? info.culture : args.unmatched.culture;
        const faith = matched && info.faith ? info.faith : args.unmatched.faith;
        me.culture = culture; me.religion = faith;
        identity.culture = culture; identity.religion = faith;
      }
      Object.keys(args.ids).forEach(function (id) {
        const info = args.ids[id], def = FBDATA.buildings[id], row = {};
        const scope = def.applicability || {};
        s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid); s.dev[pid] = 8;
        identify(info, true);
        knowledge.completed = [];
        const gold = s.player.gold;
        row.noTech = FB.canBuildAt(s, pid, 0, id) || !!FB.build(s, pid, 0, id) ||
          s.player.gold !== gold || FB.builtIn(s, pid).length !== 0;
        knowledge.completed = [info.tech];
        s.dev[pid] = def.devMin - 1;
        row.lowDev = FB.canBuildAt(s, pid, 0, id);
        s.dev[pid] = 8;
        identify(info, false);
        row.noMatch = FB.canBuildAt(s, pid, 0, id) || !!FB.build(s, pid, 0, id) || FB.builtIn(s, pid).length !== 0;
        row.noMatchCode = FB.buildingAffinityStatus(s, pid, 0, id).code;
        identify(info, true);
        if (scope.yearMin !== undefined) {
          s.date.year = scope.yearMin - 1;
          row.early = FB.canBuildAt(s, pid, 0, id);
          s.date.year = scope.yearMin;
          row.firstYear = FB.canBuildAt(s, pid, 0, id);
          s.date.year = 568;
        } else { row.early = false; row.firstYear = true; }
        row.can = FB.canBuildAt(s, pid, 0, id);
        const cost = FB.buildCost(s, pid, id), before = s.player.gold;
        row.built = !!FB.build(s, pid, 0, id);
        row.spent = Math.abs(before - s.player.gold - cost) < 1e-6;
        const standing = FB.builtIn(s, pid).filter(function (b) { return b.id === id; });
        row.standing = standing.length;
        const effects = standing.length ? FB.buildingOperations.effects(s, pid, standing[0]) : {};
        row.upkeep = effects.upkeep === def.upkeep;
        row.limit = FB.canBuildAt(s, pid, 1, id);
        row.again = FB.canBuildAt(s, pid, 0, id);
        out[id] = row;
      });
      return out;
    }, { ids:IDS, unmatched:UNMATCHED });
    Object.keys(IDS).forEach(function (id) {
      const want = { noTech:false, lowDev:false, noMatch:false, noMatchCode:'idle', early:false, firstYear:true,
        can:true, built:true, spent:true, standing:1, upkeep:true, limit:false, again:false };
      expect(r[id], id).toEqual(want);
    });
  });

test('each building works for its ruler, its county, both, and neither (idle)',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareLord(page);
    const r = await page.evaluate(function (args) {
      const s = FB.state, pid = 'york', me = s.chars[s.player.charId], out = {};
      const identity = s.population.counties[pid].identity;
      s.date.year = 568;
      function identify(info, ruler, county) {
        const match = { culture:info.culture || args.unmatched.culture, faith:info.faith || args.unmatched.faith };
        const other = { culture:args.unmatched.culture, faith:args.unmatched.faith };
        me.culture = ruler ? match.culture : other.culture; me.religion = ruler ? match.faith : other.faith;
        identity.culture = county ? match.culture : other.culture; identity.religion = county ? match.faith : other.faith;
      }
      function read(id, def) {
        const e = FB.buildingOperations.effects(s, pid, { s:0, id:id });
        const county = def.affinity.countyBonus, fields = {};
        Object.keys(county).forEach(function (key) { fields[key] = Number(e[key]) || 0; });
        return { code:FB.buildingAffinityStatus(s, pid, 0, id).code, fields:fields, upkeep:e.upkeep,
          ruler:e.rulerBonus ? JSON.stringify(e.rulerBonus) : null, special:!!e.special };
      }
      Object.keys(args.ids).forEach(function (id) {
        const info = args.ids[id], def = FBDATA.buildings[id], rows = {};
        s.buildings[pid] = [{ s:0, id:id }]; FB.invalidateBuildingIndex(s, pid);
        identify(info, true, true); rows.both = read(id, def);
        identify(info, true, false); rows.ruler = read(id, def);
        identify(info, false, true); rows.county = read(id, def);
        identify(info, false, false); rows.idle = read(id, def);
        rows.ruler_json = JSON.stringify(def.affinity.rulerBonus);
        rows.county_bonus = JSON.parse(JSON.stringify(def.affinity.countyBonus));
        rows.has_special = !!def.special;
        out[id] = rows;
      });
      return out;
    }, { ids:IDS, unmatched:UNMATCHED });
    Object.keys(IDS).forEach(function (id) {
      const def = r[id], county = {}, zero = {}, ruler = def.ruler_json;
      const bonus = def.county_bonus, special = def.has_special;
      Object.keys(bonus).forEach(function (key) { county[key] = bonus[key]; zero[key] = 0; });
      expect(def.both, id).toEqual({ code:'both', fields:county, upkeep:UPKEEP[id], ruler:ruler, special:special });
      expect(def.ruler, id).toEqual({ code:'holder', fields:zero, upkeep:UPKEEP[id], ruler:ruler, special:special });
      expect(def.county, id).toEqual({ code:'county', fields:county, upkeep:UPKEEP[id], ruler:null, special:special });
      expect(def.idle, id).toEqual({ code:'idle', fields:zero, upkeep:0, ruler:null, special:false });
    });
  });
