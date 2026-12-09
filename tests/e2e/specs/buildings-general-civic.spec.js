'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/technology.js', 'data/map_data.js', 'data/buildings_general.js',
  'js/technology.js', 'js/actions.js', 'js/fortifications.js', 'js/world.js',
  'js/lordships.js', 'js/population.js', 'js/treasury.js', 'js/building_operations.js'
]);

/* The ten trade, law and war buildings this file adds, with the technology each needs. */
const IDS = {
  fairground:'annual_fairs', weigh_house:'weights_measures', toll_house:'market_tolls',
  river_landing:'river_landings', paved_causeway:'paved_causeways', courthouse:'written_law',
  record_office:'land_registers', riding_yard:'cavalry_saddles', siege_workshop:'siege_engineering',
  physic_garden:'herbals'
};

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

test('the ten trade, law and war buildings are valid general buildings with a hard review each',
  async function ({ page }, info) {
    await openGame(page, info);
    const r = await page.evaluate(function (ids) {
      const faults = [];
      Object.keys(ids).forEach(function (id) {
        const def = FBDATA.buildings[id], table = FBDATA.buildings_general[id];
        const fault = function (text) { faults.push(id + ': ' + text); };
        if (!def || !table) { fault('missing'); return; }
        if (def.requiresTech !== ids[id] || !FBDATA.tech[ids[id]]) fault('technology');
        if (def.cost < 35 || def.cost > 120) fault('cost');
        if (typeof def.upkeep !== 'number') fault('upkeep');
        if (!FB.BUILDING_ROLES[def.role] || def.role === 'unassigned' || def.fort) fault('role');
        if (def.applicability && (def.applicability.cultures || def.applicability.religions || def.applicability.eras))
          fault('applicability');
        if (def.affinity !== undefined) fault('affinity');
        const review = FBDATA.techImpactReviews.features['building_' + id];
        if (!review || review.mode !== 'hard' || review.tech.join() !== ids[id] || !review.fallback) fault('review');
        const text = [def.name, def.desc].join(' ');
        if (/[—`']/.test(text) || text.indexOf('${') >= 0) fault('text');
      });
      return { faults:faults, owned:Object.keys(FBDATA.buildings_general).sort(),
        buildingErrors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true) };
    }, IDS);
    expect(r.faults).toEqual([]);
    expect(r.owned).toEqual(expect.arrayContaining(Object.keys(IDS)));
    expect(r.buildingErrors).toEqual([]);
    expect(r.techErrors).toEqual([]);
  });

test('each building can be raised with its technology and refuses a missing technology, wrong site or low development',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareLord(page);
    const r = await page.evaluate(function (ids) {
      const s = FB.state, pid = 'york', pr = FB.world.byId[pid], knowledge = FB.realmTechRecord(s);
      const originalTerrain = pr.terrain, out = {};
      knowledge.active = []; knowledge.progress = {}; knowledge.priorities = {};
      Object.keys(ids).forEach(function (id) {
        const def = FBDATA.buildings[id], row = {};
        const reset = function () { s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid); };
        reset(); s.dev[pid] = 8;
        pr.terrain = def.terrains ? def.terrains[0] : 'farmland';
        knowledge.completed = [];
        const gold = s.player.gold;
        row.noTech = FB.canBuildAt(s, pid, 0, id) || FB.build(s, pid, 0, id) ||
          s.player.gold !== gold || FB.builtIn(s, pid).length !== 0;
        knowledge.completed = [ids[id]];
        if (def.terrains) {
          pr.terrain = 'desert';
          row.wrongSite = FB.canBuildAt(s, pid, 0, id);
          pr.terrain = def.terrains[0];
        } else row.wrongSite = false;
        if (def.devMin) {
          s.dev[pid] = def.devMin - 1;
          row.lowDev = FB.canBuildAt(s, pid, 0, id);
          s.dev[pid] = 8;
        } else row.lowDev = false;
        row.can = FB.canBuildAt(s, pid, 0, id);
        const cost = FB.buildCost(s, pid, id), before = s.player.gold;
        row.built = !!FB.build(s, pid, 0, id);
        row.spent = Math.abs(before - s.player.gold - cost) < 1e-6;
        const standing = FB.builtIn(s, pid).filter(function (b) { return b.id === id; });
        row.standing = standing.length;
        const effects = standing.length ? FB.buildingOperations.effects(s, pid, standing[0]) : {};
        row.effects = (effects.tax || 0) === (def.tax || 0) && (effects.upkeep || 0) === def.upkeep;
        row.limit = def.maxCounty === 1 ? FB.canBuildAt(s, pid, 1, id) : false;
        row.again = FB.canBuildAt(s, pid, 0, id);
        out[id] = row;
      });
      pr.terrain = originalTerrain;
      return out;
    }, IDS);
    Object.keys(IDS).forEach(function (id) {
      expect(r[id], id).toEqual({ noTech:false, wrongSite:false, lowDev:false, can:true, built:true,
        spent:true, standing:1, effects:true, limit:false, again:false });
    });
  });

test('every start date has a trade, law or war building to raise or research toward',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareLord(page);
    const r = await page.evaluate(function (ids) {
      const s = FB.state, byYear = {};
      [451, 476, 867, 1066, 1096, 1204, 1241].forEach(function (year) {
        byYear[year] = Object.keys(ids).filter(function (id) {
          const span = FB.techHistoricalWindow(s, ids[id]);
          return span && span.attested[0] <= year;
        }).length;
      });
      return byYear;
    }, IDS);
    Object.keys(r).forEach(function (year) { expect(r[year], year).toBeGreaterThan(0); });
  });
