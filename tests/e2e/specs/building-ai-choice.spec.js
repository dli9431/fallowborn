'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'js/actions.js', 'js/world.js', 'js/ai_decisions.js', 'js/lordships.js', 'js/fortifications.js',
  'js/building_operations.js', 'js/building_profiles.js', 'js/home_authority.js', 'js/station.js',
  'js/treasury.js', 'js/population.js', 'js/model.js', 'js/main.js', 'js/mods.js', 'js/save.js',
  'js/save_v4.js', 'js/day_phases.js', 'js/civic_transactions.js',
  'data/ai_decisions.js', 'data/map_data.js', 'data/cultures.js'
]);

/* An ordinary JSON mod imported at boot. Three special buildings carry
   explicit AI orders ahead of every shipped building: a shrine for Christian
   holders or counties, a cheaper hall for Norse ones and a still cheaper idol
   for Zoroastrian ones. A well for Christian holders or counties declares no
   AI order. Two landmarks stand in York and Scarborough. */
const FIT_MOD = {
  name:'AI building fit example',
  buildings:{
    ai_fit_test_shrine:{
      role:'worship', name:'AI Fit Test Shrine', icon:'S',
      desc:'A test shrine that works for a Christian holder or a Christian county.',
      cost:60, upkeep:1, maxCounty:1, aiBuildOrder:-1000,
      affinity:{ faiths:['christian'], rulerBonus:{ piety:1 }, countyBonus:{ tax:3, piety:1 } }
    },
    ai_fit_test_hall:{
      role:'civic', name:'AI Fit Test Hall', icon:'H',
      desc:'A test hall that works for a Norse holder or a Norse county.',
      cost:45, upkeep:1, maxCounty:1, aiBuildOrder:-1100,
      affinity:{ cultures:['norse'], rulerBonus:{ prestige:1 }, countyBonus:{ tax:3 } }
    },
    ai_fit_test_idol:{
      role:'worship', name:'AI Fit Test Idol', icon:'I',
      desc:'A test idol that works for a Zoroastrian holder or a Zoroastrian county.',
      cost:30, upkeep:1, maxCounty:1, aiBuildOrder:-1200,
      affinity:{ faiths:['zoroastrian'], rulerBonus:{ piety:1 }, countyBonus:{ piety:2 } }
    },
    ai_fit_test_well:{
      role:'civic', name:'AI Fit Test Well', icon:'W',
      desc:'A test well with no AI order that works for a Christian holder or a Christian county.',
      cost:50, upkeep:1, maxCounty:1,
      affinity:{ faiths:['christian'], rulerBonus:{}, countyBonus:{ populationCapacity:0.02 } }
    },
    ai_fit_test_minster:{
      role:'worship', name:'AI Fit Test Minster', icon:'M',
      desc:'A test landmark that only York can hold, for a Christian holder and county.',
      cost:600, upkeep:6, dev:1, maxCounty:1,
      landmark:{ county:'york', tierMin:5 },
      affinity:{ faiths:['christian'], rulerBonus:{ piety:3 }, countyBonus:{ tax:8, piety:2 } }
    },
    ai_fit_test_tower:{
      role:'civic', name:'AI Fit Test Tower', icon:'T',
      desc:'A test landmark that only Scarborough can hold, for a Christian holder and county.',
      cost:700, upkeep:6, maxCounty:1,
      landmark:{ county:'scarborough', tierMin:5 },
      affinity:{ faiths:['christian'], rulerBonus:{ prestige:3 }, countyBonus:{ tax:9 } }
    }
  }
};

/* A second, generated JSON mod of 100 test buildings for the annual
   workload: 40 general buildings without an AI order, 30 special buildings
   for real cultures and faiths (half with an AI order), 20 special buildings
   whose dated faith ids no start defines, so they match no ruler or county
   (half with an AI order), and 10 landmarks. */
function workloadMod() {
  const faiths = ['christian', 'catholic', 'orthodox', 'muslim', 'sunni', 'shia', 'norse_pagan',
    'slavic_pagan', 'pagan', 'jewish', 'zoroastrian', 'tengri', 'miaphysite', 'chalcedonian', 'germanic_pagan'];
  const cultures = ['english', 'frankish', 'greek', 'persian', 'norse', 'german', 'italian', 'rus'];
  const roles = ['industry', 'food_store', 'marketplace', 'civic', 'care', 'scholarship'];
  const counties = ['york', 'toledo', 'cordoba', 'paris', 'roma', 'aachen', 'constantinople', 'kiev',
    'damascus', 'baghdad'];
  const buildings = {};
  function id(kind, i) { return 'ai_load_' + kind + '_' + (i < 10 ? '0' : '') + i; }
  for (let i = 0; i < 40; i++) {
    buildings[id('general', i)] = { role:roles[i % roles.length], name:'AI Load General ' + i, icon:'G',
      desc:'A test general building for the annual workload.', cost:40 + i, upkeep:1, maxCounty:1, tax:1 };
  }
  for (let i = 0; i < 30; i++) {
    const affinity = { rulerBonus:{ piety:1 }, countyBonus:{ tax:2 + i % 3 } };
    if (i % 3 === 2) affinity.cultures = [cultures[i % cultures.length]];
    else affinity.faiths = [faiths[i % faiths.length]];
    const def = { role:roles[i % roles.length], name:'AI Load Special ' + i, icon:'S',
      desc:'A test special building for the annual workload.', cost:60 + i * 4, upkeep:1, maxCounty:1,
      affinity:affinity };
    if (i % 2 === 0) def.aiBuildOrder = 5 + i;
    buildings[id('special', i)] = def;
  }
  for (let i = 0; i < 20; i++) {
    const def = { role:roles[i % roles.length], name:'AI Load Unmatched ' + i, icon:'U',
      desc:'A test special building that no ruler or county matches.', cost:60 + i * 5, upkeep:1, maxCounty:1,
      affinity:{ faiths:['ai_load_absent_' + (9000 + i)], rulerBonus:{ piety:1 }, countyBonus:{ tax:3 } } };
    if (i % 2 === 0) def.aiBuildOrder = 1 + i;
    buildings[id('unmatched', i)] = def;
  }
  for (let i = 0; i < 10; i++) {
    buildings[id('landmark', i)] = { role:'worship', name:'AI Load Landmark ' + i, icon:'L',
      desc:'A test landmark for the annual workload.', cost:500 + i * 70, upkeep:5, maxCounty:1,
      landmark:{ county:counties[i], tierMin:5 },
      affinity:{ faiths:[i % 2 ? 'muslim' : 'christian'], rulerBonus:{ piety:2 }, countyBonus:{ tax:6 } } };
  }
  return { name:'AI building workload example', buildings:buildings };
}

/* The household lords London. The Kingdom of Jórvík, an AI realm, holds
   York (its capital) and Scarborough with empty building ledgers. Its ruler
   is Norse by culture and belief. All three counties keep the English,
   Catholic main residents they open with in 867, which a reload restores.
   Only Jórvík has funds, so the yearly pass does its work alone. */
async function fitStart(page, info) {
  await openGameWithMods(page, info, [FIT_MOD]);
  await page.waitForFunction(function () {
    return window.FB && FB.game && FB.game.bootReady && FBDATA.buildings.ai_fit_test_shrine &&
      FBDATA.buildings.ai_fit_test_tower;
  });
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, p = s.player, home = p.provinceId, rid = 'york', realm = s.realms[rid];
    p.tier = 4; p.provs = [home]; p.gold = 100000; p.liege = null;
    if (p.flags) delete p.flags.mason_visit;
    s.owner[home] = s.holder[home] = 'player';
    s.dev[home] = 8;
    s.buildings[home] = [];
    FB.foundPlayerRealm(s);
    realm.alive = true; realm.liege = null; realm.capital = 'york';
    for (const pid of ['york', 'scarborough']) {
      s.owner[pid] = s.holder[pid] = rid;
      s.dev[pid] = 8;
      s.buildings[pid] = [];
    }
    for (const pid of [home, 'york', 'scarborough']) {
      s.population.counties[pid].identity.culture = 'english';
      s.population.counties[pid].identity.religion = 'catholic';
      FB.invalidateBuildingIndex(s, pid);
    }
    const me = s.chars[p.charId];
    me.culture = 'norse'; me.religion = 'norse_pagan';
    const ruler = FB.materializeRealmRuler(s, rid);
    if (!ruler) throw new Error('No living ruler for realm ' + rid);
    ruler.culture = 'norse'; ruler.religion = 'norse_pagan';
    realm.religion = 'norse_pagan';
    Object.keys(s.realms).forEach(function (id) {
      const account = s.realms[id].treasury;
      if (account) { account.gold = id === rid ? 1e6 : 0; account.militaryAccrued = 0; }
    });
    s.armies = []; s.greatHolyWar = null;
    FB.invalidateRealmCache();
    FB.invalidateSettlementLordships(s);
    FB.invalidateFortIndex();
  });
}

test('AI realms, barons and automation choose fitting special buildings, prefer county matches and never build idle ones',
  async function ({ page }, info) {
    await fitStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, home = p.provinceId, rid = 'york';
      const shrine = 'ai_fit_test_shrine', hall = 'ai_fit_test_hall', idol = 'ai_fit_test_idol', well = 'ai_fit_test_well';
      const tests = [shrine, hall, idol, well];
      const out = { statuses:{} };
      tests.forEach(function (id) {
        const status = FB.buildingAffinityStatus(s, 'york', 0, id);
        out.statuses[id] = { code:status.code, can:FB.aiCanBuildAt(s, rid, 'york', 0, id) };
      });

      // The baron builder's investment ranking keeps its order but puts a holder-only building last.
      const ordinary = Object.keys(FBDATA.buildings).filter(function (id) {
        const d = FBDATA.buildings[id];
        return typeof d.aiBuildOrder === 'number' && !d.affinity && !d.landmark && !d.fort;
      }).sort()[0];
      out.ranked = FB.aiDecisions.buildingPriorities(s, rid, 'york', [hall, shrine, ordinary].map(function (id, i) {
        return { id:id, pid:'york', order:FBDATA.buildings[id].aiBuildOrder, profileId:null, index:i };
      })).map(function (entry) { return entry.id === ordinary ? 'ordinary' : entry.id; });

      // A private baron in York, English and Norse in belief, under the shared gate.
      const baron = FB.makeCharacter(s, { name:'Fit Test Baron', station:3,
        born:s.date.year - 30, culture:'english', religion:'norse_pagan', traits:[] });
      if (!FB.assignSettlementLordship(s, 'york', 1, baron.id)) throw new Error('Grant failed');
      FB.invalidateSettlementLordships(s);
      const actor = { kind:'character', id:baron.id };
      out.baron = {};
      tests.forEach(function (id) { out.baron[id] = FB.aiCanBuildAt(s, actor, 'york', 1, id); });

      // Four yearly passes for Jórvík. From the second, only the test buildings are affordable.
      const canBuild = FB.aiCanBuildAt, buildCost = FB.buildCost, civilianNet = FB.treasuryCivilianNet;
      const siteChecks = {};
      let costly = false;
      FB.aiCanBuildAt = function (state, who, pid, idx, id) {
        siteChecks[id] = (siteChecks[id] || 0) + 1;
        return canBuild.apply(this, arguments);
      };
      FB.buildCost = function (state, pid, id) {
        const quote = buildCost.apply(this, arguments);
        return costly && tests.indexOf(id) < 0 ? 1e9 : quote;
      };
      // Receipts that carry the upkeep are not under test here.
      FB.treasuryCivilianNet = function () { return 1000; };
      function ids(pid) { return (s.buildings[pid] || []).map(function (r) { return r.id; }); }
      function idolsAnywhere() {
        return Object.keys(s.buildings).reduce(function (sum, pid) {
          return sum + (s.buildings[pid] || []).filter(function (r) { return r.id === idol; }).length;
        }, 0);
      }
      out.years = [];
      try {
        for (let year = 0; year < 4; year++) {
          costly = year > 0;
          s.date.year++; s.turn += 360;
          const before = ids('york').length;
          FB.aiBuildingsYear(s);
          out.years.push(ids('york').slice(before));
        }
        out.idolSiteChecks = siteChecks[idol] || 0;
        out.idolsAnywhere = idolsAnywhere();

        // Automation in the household's English, Catholic county, with a Norse, Norse-believing lord.
        costly = true;
        const income = FB.reliableGoldIncome;
        FB.reliableGoldIncome = function () { return 1000; };
        out.auto = [];
        try {
          for (let step = 0; step < 4; step++) {
            const before = ids(home).length;
            out.auto.push({ built:FB.autoBuild(s), ids:ids(home).slice(before) });
          }
        } finally { FB.reliableGoldIncome = income; }
        out.autoIdol = FB.canBuildAt(s, home, 0, idol);
      } finally {
        FB.aiCanBuildAt = canBuild; FB.buildCost = buildCost; FB.treasuryCivilianNet = civilianNet;
      }
      return out;
    });
    // The shrine matches the county, the hall only the ruler, the idol neither, the well the county.
    expect(result.statuses).toEqual({
      ai_fit_test_shrine:{ code:'county', can:true },
      ai_fit_test_hall:{ code:'holder', can:true },
      ai_fit_test_idol:{ code:'idle', can:false },
      ai_fit_test_well:{ code:'county', can:true }
    });
    expect(result.ranked).toEqual(['ai_fit_test_shrine', 'ordinary', 'ai_fit_test_hall']);
    expect(result.baron).toEqual({ ai_fit_test_shrine:true, ai_fit_test_hall:false,
      ai_fit_test_idol:false, ai_fit_test_well:true });
    // Year 1: the county match wins over a holder-only hall and an idle idol, each ordered earlier.
    // Year 2: the well joins without an AI order. Year 3: the hall, once nothing else is affordable.
    expect(result.years).toEqual([['ai_fit_test_shrine'], ['ai_fit_test_well'], ['ai_fit_test_hall'], []]);
    // The idle idol was left out before any site check and was never built.
    expect(result.idolSiteChecks).toBe(0);
    expect(result.idolsAnywhere).toBe(0);
    expect(result.auto).toEqual([
      { built:true, ids:['ai_fit_test_well'] },
      { built:true, ids:['ai_fit_test_shrine'] },
      { built:true, ids:['ai_fit_test_hall'] },
      { built:false, ids:[] }
    ]);
    expect(result.autoIdol).toBe(false);
  });

test('a wealthy Duke-rank AI realm buys one landmark it qualifies for every twenty years, the same way from the same state',
  async function ({ page }, info) {
    await fitStart(page, info);
    const result = await page.evaluate(function () {
      const rid = 'york', minster = 'ai_fit_test_minster', tower = 'ai_fit_test_tower';
      let s = FB.state;
      const ruler = FB.materializeRealmRuler(s, rid);
      ruler.religion = 'catholic';
      const saved = FB.save.serialize();
      const out = { refused:{} };
      const civilianNet = FB.treasuryCivilianNet, balanceFor = FB.balanceFor, buildCost = FB.buildCost;
      // Receipts that carry the upkeep are not under test here.
      FB.treasuryCivilianNet = function () { return 1000; };
      function landmarks() {
        return FB.buildingWorldCount(s, minster) + FB.buildingWorldCount(s, tower);
      }
      function news() {
        return s.log.filter(function (e) { return e.msg && e.msg.key === 'news.world.landmark_completed'; })
          .map(function (e) { return { building:e.msg.params.building.id, builder:!!e.msg.params.builder }; });
      }
      function pass() { s.date.year++; s.turn += 360; FB.aiBuildingsYear(s, {}); }
      try {
        // Refusals, with the ordinary pass held back so only the landmark step can spend.
        FB.balanceFor = function (state, realmId, key) {
          return key === 'aiMaxBuildingsPerYear' ? 0 : balanceFor.apply(this, arguments);
        };
        const realm = s.realms[rid], account = realm.treasury, rank = realm.rank;
        realm.rank = 1;
        pass();
        out.refused.rank = { count:landmarks(), gold:account.gold };
        realm.rank = rank;
        ruler.religion = 'norse_pagan';
        pass();
        out.refused.holder = { count:landmarks(), aiStatus:FB.buildingLandmarkStatus(s, 'york', 0, minster, rid).code };
        ruler.religion = 'catholic';
        const price = FB.buildCost(s, 'york', minster, rid);
        account.gold = price + 1;
        pass();
        out.refused.reserves = { count:landmarks(), gold:account.gold === price + 1, ready:FB.aiCanBuildAt(s, rid, 'york', 0, minster) };
        FB.balanceFor = balanceFor;

        // The same saved state twice: year one, the next year, nineteen and twenty years on.
        function run() {
          FB.save.restore(JSON.parse(saved));
          s = FB.state;
          const start = { rng:FB.getRngState(), uid:FB.getUidCounter(),
            price:FB.buildCost(s, 'york', minster, rid) };
          const first = s.date.year + 1, rows = [];
          function row() {
            const r = s.realms[rid];
            rows.push({ year:s.date.year - first, york:s.buildings.york.map(function (b) { return b.id; }).sort(),
              scarborough:s.buildings.scarborough.map(function (b) { return b.id; }).sort(),
              landmarkYear:r.landmarkYear === undefined ? null : r.landmarkYear - first,
              gold:Math.round(r.treasury.gold), news:news() });
          }
          pass(); row();
          pass(); row();
          s.date.year = first + 18; pass(); row();
          pass(); row();
          return { start:start, rows:rows, end:{ rng:FB.getRngState(), uid:FB.getUidCounter() } };
        }
        out.first = run();
        out.second = run();
        // A reload keeps the realm's landmark year.
        const year = s.realms[rid].landmarkYear;
        FB.save.restore(JSON.parse(FB.save.serialize()));
        s = FB.state;
        out.reload = { kept:s.realms[rid].landmarkYear === year, count:landmarks() };

        // Automation never buys a landmark, even the only affordable choice of a Duke household.
        FB.save.restore(JSON.parse(saved));
        s = FB.state;
        const p = s.player;
        p.tier = 5; p.provs.push('scarborough');
        s.owner.scarborough = s.holder.scarborough = 'player';
        s.chars[p.charId].religion = 'catholic';
        FB.invalidateRealmCache();
        FB.invalidateSettlementLordships(s);
        FB.invalidateBuildingIndex(s, 'scarborough');
        FB.buildCost = function (state, pid, id) {
          const quote = buildCost.apply(this, arguments);
          return id === tower ? quote : 1e9;
        };
        const income = FB.reliableGoldIncome;
        FB.reliableGoldIncome = function () { return 1000; };
        try {
          out.automation = { ready:FB.canBuildAt(s, 'scarborough', 0, tower), built:FB.autoBuild(s),
            towers:FB.buildingWorldCount(s, tower) };
        } finally { FB.reliableGoldIncome = income; }
      } finally {
        FB.treasuryCivilianNet = civilianNet; FB.balanceFor = balanceFor; FB.buildCost = buildCost;
      }
      return out;
    });
    expect(result.refused.rank).toEqual({ count:0, gold:1e6 });
    expect(result.refused.holder).toEqual({ count:0, aiStatus:'affinity' });
    // The price alone is affordable, but buying would break the normal reserves.
    expect(result.refused.reserves).toEqual({ count:0, gold:true, ready:true });

    const rows = result.first.rows;
    // Year one: the minster (first by id) in York, recorded once in the Chronicle with its builder.
    expect(rows[0].york).toContain('ai_fit_test_minster');
    expect(rows[0].scarborough).not.toContain('ai_fit_test_tower');
    expect(rows[0].landmarkYear).toBe(0);
    expect(rows[0].news).toEqual([{ building:'ai_fit_test_minster', builder:true }]);
    expect(1e6 - rows[0].gold).toBeGreaterThanOrEqual(result.first.start.price - 1);
    // The next year and nineteen years on: no second landmark.
    for (const row of [rows[1], rows[2]]) {
      expect(row.scarborough).not.toContain('ai_fit_test_tower');
      expect(row.landmarkYear).toBe(0);
      expect(row.news).toHaveLength(1);
    }
    expect(rows[2].year).toBe(19);
    // Twenty years on: the tower.
    expect(rows[3].year).toBe(20);
    expect(rows[3].scarborough).toContain('ai_fit_test_tower');
    expect(rows[3].landmarkYear).toBe(20);
    expect(rows[3].news).toEqual([{ building:'ai_fit_test_minster', builder:true },
      { building:'ai_fit_test_tower', builder:true }]);
    // The same saved state and seed gives the same buildings, treasury, Chronicle, numbers and ids.
    expect(result.second).toEqual(result.first);
    expect(result.reload).toEqual({ kept:true, count:2 });
    expect(result.automation).toEqual({ ready:true, built:false, towers:0 });
  });

/* A skip may wait between the realms and purchases of the yearly building pass
   and between the realms of the accounts read for it. The pass and the public
   distributions after it are run as the world's year runs them, first whole and
   then piece by piece: once with purchases and a landmark, once with no money,
   when the accounts of the pass are handed on. */
test('a building year done realm by realm ends like one done at once', async function ({ page }, info) {
  await fitStart(page, info);
  const result = await page.evaluate(function () {
    const york = 'york', ruler = FB.materializeRealmRuler(FB.state, york);
    ruler.religion = 'catholic'; // so that the realm may hold the minster
    const saved = FB.save.serialize(), civilianNet = FB.treasuryCivilianNet;
    function count(s) {
      return Object.keys(s.buildings).reduce(function (sum, pid) { return sum + (s.buildings[pid] || []).length; }, 0);
    }
    function run(inPieces, rich) {
      FB.save.restore(JSON.parse(saved));
      const s = FB.state;
      Object.keys(s.realms).sort().filter(function (rid) {
        return rid !== 'player' && s.realms[rid].alive && s.realms[rid].treasury;
      }).forEach(function (rid, index) {
        s.realms[rid].treasury.gold = !rich ? 0 : rid === york ? 1e6 : index < 12 ? 5000 : 0;
      });
      s.date.year++; s.turn += 360;
      const realms = Object.keys(FB.treasurySnapshot(s).rows).length, first = count(s), budget = {};
      let calls = 0, most = 0;
      function drive(step) {
        const steps = FB.dayPhases.inPieces(!inPieces, step), start = calls;
        for (let done = false; !done && calls - start < 5000;) {
          const before = count(s);
          done = steps.next().done;
          calls++; most = Math.max(most, count(s) - before);
        }
        return calls - start;
      }
      const building = drive(function (work) { return FB.aiBuildingsYear(s, budget, work); });
      const built = count(s) - first, kept = !!budget.snapshot;
      const surplus = drive(function (work) { return FB.treasurySurplusYear(s, budget.snapshot, work); });
      return { realms:realms, building:building, surplus:surplus, most:most, built:built, kept:kept,
        minster:FB.buildingWorldCount(s, 'ai_fit_test_minster'),
        shared:Object.keys(s.realms).filter(function (rid) {
          const account = s.realms[rid].treasury;
          return account && account.lastDistribution && account.lastDistribution.turn === s.turn;
        }).length,
        end:JSON.stringify(s) + FB.getRngState() + ':' + FB.getUidCounter() };
    }
    function compare(rich) {
      const whole = run(false, rich), pieces = run(true, rich), same = whole.end === pieces.end;
      delete whole.end; delete pieces.end;
      return { whole:whole, pieces:pieces, same:same };
    }
    // Receipts that carry the upkeep are not under test here.
    FB.treasuryCivilianNet = function () { return 1000; };
    try { return { rich:compare(true), poor:compare(false) }; }
    finally { FB.treasuryCivilianNet = civilianNet; }
  });
  const rich = result.rich, poor = result.poor;
  expect(rich.same).toBe(true);
  expect(rich.whole).toMatchObject({ building:1, surplus:1, minster:1, kept:false });
  expect(rich.pieces.realms).toBeGreaterThan(1);
  expect(rich.pieces.building).toBeGreaterThan(rich.pieces.realms);
  // Purchases make the distributions read the accounts again, also in pieces.
  expect(rich.pieces.surplus).toBeGreaterThan(rich.pieces.realms);
  expect(rich.pieces.built).toBeGreaterThan(2);
  expect(rich.pieces.shared).toBeGreaterThan(0);
  expect(rich.pieces).toMatchObject({ most:1, built:rich.whole.built, minster:1, kept:false, shared:rich.whole.shared });
  expect(poor.same).toBe(true);
  expect(poor.whole).toMatchObject({ building:1, surplus:1, built:0, kept:true });
  expect(poor.pieces).toMatchObject({ surplus:1, built:0, kept:true });
  expect(poor.pieces.building).toBeGreaterThan(poor.pieces.realms);
});

/* The existing annual profiler, around one yearly world tick in which every
   AI realm can afford a purchase. Work counts are exact; times are reported
   for the handoff only. */
for (const load of [false, true]) {
  test('annual AI building counters ' + (load
    ? 'with 100 test buildings skip what cannot fit before any site check'
    : 'for the shipped catalogue'), async function ({ page }, info) {
    if (load) {
      await openGameWithMods(page, info, [workloadMod()]);
      await page.waitForFunction(function () {
        return window.FB && FB.game && FB.game.bootReady && FBDATA.buildings.ai_load_landmark_09;
      });
    } else await openGame(page, info);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      FB.game.setPaused(true);
      const s = FB.state, g = FB.game;
      Object.keys(s.realms).forEach(function (rid) {
        const account = s.realms[rid].treasury;
        if (rid !== 'player' && account) { account.gold = 20000; account.militaryAccrued = 0; }
      });
      const work = { buildings:Object.keys(FBDATA.buildings).length, siteChecks:0,
        sites:{ general:0, special:0, unmatched:0, landmark:0 }, priceQuotes:0, rankings:0, rankedEntries:0 };
      let inPass = false;
      const year = FB.aiBuildingsYear, canBuild = FB.aiCanBuildAt, quote = FB.buildCost;
      const rank = FB.aiDecisions.buildingPriorities;
      FB.aiBuildingsYear = function () {
        inPass = true;
        try { return year.apply(this, arguments); } finally { inPass = false; }
      };
      FB.aiCanBuildAt = function (state, who, pid, idx, id) {
        if (inPass) {
          work.siteChecks++;
          const group = /^ai_load_([a-z]+)_/.exec(id);
          if (group) work.sites[group[1]]++;
        }
        return canBuild.apply(this, arguments);
      };
      FB.buildCost = function () {
        if (inPass) work.priceQuotes++;
        return quote.apply(this, arguments);
      };
      FB.aiDecisions.buildingPriorities = function () {
        const ranked = rank.apply(this, arguments);
        if (inPass) { work.rankings++; work.rankedEntries += ranked.length; }
        return ranked;
      };
      const day = g.passDay, frame = window.requestAnimationFrame;
      const finish = FB.ui.fastForwardFinished, coach = FB.ui.coachmarkOpen;
      FB.state.date.year++;
      const callbacks = [];
      window.requestAnimationFrame = function (fn) { callbacks.push(fn); return callbacks.length; };
      FB.ui.fastForwardFinished = function () {};
      FB.ui.coachmarkOpen = function () { return false; };
      g.passDay = function () { FB.worldTick(FB.state); return 'season'; };
      try {
        g.fastForwardTiming.enable(true);
        g.skipAhead();
        while (callbacks.length && g.fastForwarding) callbacks.shift()();
        const report = g.fastForwardTiming.last, rows = {}, counters = {};
        ['worldTick', 'World annual phase: AI buildings', 'World annual operation: aiBuildingsYear',
          'Treasury: construction reserves'].forEach(function (label) {
          const r = report.rows[label];
          if (r) rows[label] = { calls:r.calls, totalMs:Math.round(r.totalMs * 10) / 10,
            selfMs:Math.round(r.selfMs * 10) / 10, maxMs:Math.round(r.maxMs * 10) / 10 };
        });
        Object.keys(report.counters).sort().forEach(function (label) {
          if (/^(World annual|Treasury optional)/.test(label)) counters[label] = report.counters[label];
        });
        return { rows:rows, counters:counters, work:work };
      } finally {
        g.fastForwarding = false; g.paused = true; g.fastForwardTiming.enable(false);
        g.passDay = day; window.requestAnimationFrame = frame;
        FB.ui.fastForwardFinished = finish; FB.ui.coachmarkOpen = coach;
        FB.aiBuildingsYear = year; FB.aiCanBuildAt = canBuild; FB.buildCost = quote;
        FB.aiDecisions.buildingPriorities = rank;
      }
    });
    const label = load ? 'with 100 test buildings' : 'shipped catalogue';
    console.log('Annual AI building counters, ' + label + ': ' + JSON.stringify(result));
    info.annotations.push({ type:'annual-ai-building-counters', description:label + ' ' + JSON.stringify(result) });
    expect(result.rows.worldTick.calls).toBe(1);
    expect(result.rows['World annual phase: AI buildings'].calls).toBe(1);
    expect(result.rows['World annual operation: aiBuildingsYear'].calls).toBe(1);
    expect(result.work.rankings).toBeGreaterThan(0);
    expect(result.work.siteChecks).toBeGreaterThan(0);
    if (load) {
      // General buildings without an AI order and special buildings nobody matches cost no site check.
      expect(result.work.sites.general).toBe(0);
      expect(result.work.sites.unmatched).toBe(0);
      expect(result.counters['World annual: AI special buildings skipped by realm']).toBeGreaterThan(0);
      expect(result.counters['World annual: AI special building candidates']).toBeGreaterThan(0);
    }
  });
}
