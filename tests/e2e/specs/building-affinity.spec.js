'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const faithMod = require('../fixtures/authoring/building-affinity-faith.json');
const cultureMod = require('../fixtures/authoring/building-affinity-culture.json');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'data/buildings_late_antique.js', 'data/buildings_early_medieval.js', 'data/buildings_high_medieval.js', 'data/buildings_landmarks.js',
  'js/building_operations.js', 'js/building_profiles.js', 'js/fortifications.js', 'js/actions.js',
  'js/day_phases.js', 'js/armies.js', 'js/lordships.js', 'js/population.js', 'js/model.js',
  'js/mods.js', 'js/save.js', 'js/save_v4.js', 'js/ui_modals.js',
  'data/map_data.js', 'data/cultures.js', 'data/technology.js'
]);

const RULER_KEYS = ['piety', 'prestige', 'battle', 'edu', 'health'];

/* Both ordinary JSON examples are imported at boot. The household rules
   London, York and Toledo, and every identity starts unmatched: English
   residents and a household of Norse traditional belief. */
async function affinityStart(page, info) {
  await openGameWithMods(page, info, [faithMod, cultureMod]);
  await page.waitForFunction(function () {
    return window.FB && FB.game && FB.game.bootReady &&
      FBDATA.buildings.affinity_test_chapel && FBDATA.buildings.affinity_test_hall;
  });
  await startDeterministicGame(page);
  await page.evaluate(function () {
    const s = FB.state, p = s.player, home = p.provinceId;
    p.tier = 4; p.provs = [home, 'york', 'toledo']; p.gold = 10000; p.liege = null;
    for (const pid of p.provs) {
      s.owner[pid] = s.holder[pid] = 'player';
      s.dev[pid] = 8;
      s.buildings[pid] = [];
      FB.invalidateBuildingIndex(s, pid);
    }
    FB.foundPlayerRealm(s);
    for (const pid of p.provs) {
      s.population.counties[pid].identity.culture = 'english';
      s.population.counties[pid].identity.religion = 'norse_pagan';
    }
    const me = s.chars[p.charId];
    me.culture = 'english';
    me.religion = 'norse_pagan';
    FB.invalidateSettlementLordships(s);
    FB.invalidateFortIndex();
  });
}

test('both JSON examples validate, malformed affinity is refused purely, and buildings without it are unchanged',
  async function ({ page }, info) {
    await openGame(page, info);
    const validation = await page.evaluate(function (mods) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const valid = mods.map(function (mod) { return FB.mods.validate(mod); });
      const base = mods[0].buildings.affinity_test_chapel.affinity;
      function variant(change) { const a = JSON.parse(JSON.stringify(base)); change(a); return a; }
      const cases = [null, [], 'christian',
        variant(function (a) { delete a.faiths; }),
        variant(function (a) { a.faiths = []; }),
        variant(function (a) { a.faiths = ['christian', 'christian']; }),
        variant(function (a) { a.faiths = ['missing_faith']; }),
        variant(function (a) { a.cultures = ['missing_culture']; }),
        variant(function (a) { a.cultures = [7]; }),
        variant(function (a) { delete a.rulerBonus; }),
        variant(function (a) { a.countyBonus = []; }),
        variant(function (a) { a.rulerBonus.gold = 1; }),
        variant(function (a) { a.countyBonus.upkeep = 1; }),
        variant(function (a) { a.countyBonus.tax = -1; }),
        variant(function (a) { a.countyBonus.research = 3; }),
        variant(function (a) { a.rulerBonus.health = 0.5; }),
        variant(function (a) { a.extra = true; })];
      function names(errors) {
        return errors.some(function (e) { return e.indexOf('affinity_test_chapel affinity') >= 0; });
      }
      const faults = cases.map(function (affinity) {
        const candidate = JSON.parse(JSON.stringify(mods[0]));
        candidate.buildings.affinity_test_chapel.affinity = affinity;
        const table = Object.assign({}, FBDATA.buildings, candidate.buildings);
        return { detached:names(FB.mods.validate(candidate)), bundled:names(FB.validateBuildingData(table, true)) };
      });
      const nonfinite = Object.assign({}, FBDATA.buildings, { affinity_test_chapel:Object.assign({},
        mods[0].buildings.affinity_test_chapel, { affinity:variant(function (a) { a.rulerBonus.battle = Infinity; }) }) });
      const fortId = FB.fortificationBuildingId(), fortTable = Object.assign({}, FBDATA.buildings);
      fortTable[fortId] = Object.assign({}, FBDATA.buildings[fortId], { affinity:base });
      return { valid:valid, faults:faults,
        nonfinite:names(FB.validateBuildingData(nonfinite, true)),
        fort:FB.validateBuildingData(fortTable, true).some(function (e) {
          return e === 'Building ' + fortId + ' affinity cannot apply to the fortification.';
        }),
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    }, [faithMod, cultureMod]);
    expect(validation.valid).toEqual([[], []]);
    expect(validation.faults).toEqual(Array(17).fill({ detached:true, bundled:true }));
    expect(validation).toMatchObject({ nonfinite:true, fort:true, pure:true });

    await startDeterministicGame(page);
    const plain = await page.evaluate(function (keys) {
      const s = FB.state, home = s.player.provinceId;
      FB.holdingList(s); // the household's lazy holdings list predates this feature
      // Cultural special buildings and landmarks ship affinity by design (7080698a, 18d40cdd).
      // Set aside the opening landmarks, so only buildings without affinity stand.
      const cultural = {};
      ['late_antique', 'early_medieval', 'high_medieval', 'landmarks'].forEach(function (name) {
        Object.keys(FBDATA['buildings_' + name]).forEach(function (id) { cultural[id] = true; });
      });
      const olderPlain = Object.keys(FBDATA.buildings).every(function (id) {
        return cultural[id] || FBDATA.buildings[id].affinity === undefined;
      });
      Object.keys(s.buildings).forEach(function (pid) {
        s.buildings[pid] = s.buildings[pid].filter(function (r) { return !FBDATA.buildings[r.id].affinity; });
        FB.invalidateBuildingIndex(s, pid);
      });
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const ids = Object.keys(FBDATA.buildings).filter(function (id) { return !FBDATA.buildings[id].affinity; });
      const ordinary = ids.filter(function (id) {
        const d = FBDATA.buildings[id];
        return !d.fort && !d.operationProfile && !d.seasonProfile && !d.institutionProfile;
      });
      const holdings = keys.map(function (key) {
        return FB.holdingList(s).reduce(function (sum, id) {
          const d = FBDATA.holdings[id];
          return sum + (d && d.fx && d.fx[key] || 0);
        }, 0) === FB.holdingBonus(s, key);
      });
      const personal = FB.buildingRulerBonuses(s);
      FB.buildingRulerSeason(s);
      return {
        catalogue:olderPlain && ids.length > 31,
        statuses:ids.every(function (id) {
          const status = FB.buildingAffinityStatus(s, home, 0, id);
          return status.applies === false && status.constructable === true && status.code === null && status.reason === '';
        }),
        projection:ordinary.length > 10 && ordinary.every(function (id) {
          return JSON.stringify(FB.buildingOperations.effects(s, home, { s:0, id:id })) === JSON.stringify(FBDATA.buildings[id]);
        }),
        keys:Object.keys(s.buildings).every(function (pid) {
          return !Array.isArray(s.buildings[pid]) || FB.buildingOperations.affinityKey(s, pid, s.buildings[pid]) === '';
        }),
        holdings:holdings, personal:personal,
        // Matching reads each identity's lineage, never a sibling's.
        lineage:FB.cultureIsA('vandal', 'gothic', s) && FB.faithIsA('orthodox', 'christian', s) &&
          !FB.cultureIsA('english', 'gothic', s) && !FB.faithIsA('sunni', 'christian', s),
        pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
    }, RULER_KEYS);
    expect(plain).toEqual({ catalogue:true, statuses:true, projection:true, keys:true,
      holdings:[true, true, true, true, true], personal:{ piety:0, prestige:0, battle:0, edu:0, health:0 },
      lineage:true, pure:true });
  });

test('a player holder matches by faith through its parent: ruler, county, both and idle each update the result',
  async function ({ page }, info) {
    await affinityStart(page, info);
    const result = await page.evaluate(function (keys) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], pid = 'york', id = 'affinity_test_chapel';
      const identity = s.population.counties[pid].identity;
      s.buildings[pid] = [{ s:0, id:id }];
      FB.invalidateBuildingIndex(s, pid);
      const phases = FB.dayPhases.list();
      function phase(phaseId) { return phases.filter(function (row) { return row.id === phaseId; })[0]; }
      // Identity changes below are never followed by an explicit index invalidation.
      function read() {
        const status = FB.buildingAffinityStatus(s, pid, 0, id), personal = {}, held = {};
        keys.forEach(function (key) { held[key] = FB.holdingBonus(s, key); });
        const before = { prestige:p.prestige, piety:p.piety };
        phase('play.prestige').run(s, p, {});
        phase('play.piety').run(s, p, {});
        return { code:status.code, ruler:status.ruler, county:status.county, idle:status.idle,
          reason:status.reason, holder:!!status.holder && (status.holder.id === 'player' || status.holder.id === p.charId),
          tax:FB.buildingBonusIn(s, pid, 'tax'), piety:FB.buildingBonusIn(s, pid, 'piety'),
          upkeep:FB.buildingBonusIn(s, pid, 'upkeep'), personal:FB.buildingRulerBonuses(s), held:held,
          season:{ prestige:p.prestige - before.prestige, piety:p.piety - before.piety } };
      }
      const rows = {};
      me.religion = 'catholic'; identity.religion = 'catholic'; rows.both = read();
      identity.religion = 'norse_pagan'; rows.ruler = read();
      me.religion = 'norse_pagan'; identity.religion = 'orthodox'; rows.county = read();
      identity.religion = 'norse_pagan'; rows.idle = read();
      const delta = {};
      keys.forEach(function (key) { delta[key] = rows.both.held[key] - rows.idle.held[key]; });
      // A second copy in another county pays its holder's personal bonus only once.
      me.religion = 'catholic';
      s.buildings.toledo = [{ s:0, id:id }];
      FB.invalidateBuildingIndex(s, 'toledo');
      const twice = { personal:FB.buildingRulerBonuses(s).piety, toledoTax:FB.buildingBonusIn(s, 'toledo', 'tax'),
        toledoUpkeep:FB.buildingBonusIn(s, 'toledo', 'upkeep') };
      return { rows:rows, delta:delta, twice:twice, landed:FB.station.isLanded(p, s), me:me.id };
    }, RULER_KEYS);
    const full = { piety:2, prestige:1, battle:0.05, edu:0.02, health:0.004 };
    const none = { piety:0, prestige:0, battle:0, edu:0, health:0 };
    const holder = true;
    expect(result.rows.both).toMatchObject({ code:'both', ruler:true, county:true, idle:false, holder:holder,
      reason:'Its holder and the county’s residents both match.', tax:3, piety:1, upkeep:1, personal:full });
    expect(result.rows.ruler).toMatchObject({ code:'holder', ruler:true, county:false, idle:false,
      reason:'Its holder matches; the county’s residents do not.', tax:0, piety:0, upkeep:1, personal:full });
    expect(result.rows.county).toMatchObject({ code:'county', ruler:false, county:true, idle:false,
      reason:'The county’s residents match; its holder does not.', tax:3, piety:1, upkeep:1, personal:none });
    expect(result.rows.idle).toMatchObject({ code:'idle', ruler:false, county:false, idle:true,
      reason:'Idle: neither its holder nor the county’s residents share a listed culture or faith.',
      tax:0, piety:0, upkeep:0, personal:none });
    RULER_KEYS.forEach(function (key) { expect(result.delta[key], key).toBeCloseTo(full[key], 9); });
    // Seasonal piety and prestige reach the household through the existing phases.
    expect(result.rows.both.season.prestige - result.rows.idle.season.prestige).toBeCloseTo(1, 9);
    expect(result.rows.both.season.piety - result.rows.idle.season.piety).toBeCloseTo(2 + (result.landed ? 1 : 0), 9);
    expect(result.rows.ruler.season.piety - result.rows.idle.season.piety).toBeCloseTo(2, 9);
    expect(result.twice).toEqual({ personal:2, toledoTax:0, toledoUpkeep:1 });
  });

test('a baron matches by culture parent or faith, a county must fit every listed kind, and death passes the match to the holder',
  async function ({ page }, info) {
    await affinityStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = 'york', id = 'affinity_test_hall';
      const identity = s.population.counties[pid].identity;
      const baron = FB.makeCharacter(s, { name:'Affinity Baron', station:3,
        born:s.date.year - 30, culture:'english', religion:'catholic', traits:[] });
      if (!FB.assignSettlementLordship(s, pid, 1, baron.id)) throw new Error('Grant failed');
      FB.invalidateSettlementLordships(s);
      s.buildings[pid] = [{ s:1, id:id }];
      FB.invalidateBuildingIndex(s, pid);
      const actor = { kind:'character', id:baron.id };
      function read() {
        const status = FB.buildingAffinityStatus(s, pid, 1, id);
        return { code:status.code, holder:status.holder && status.holder.kind,
          culture:status.rulerMatch.culture, faith:status.rulerMatch.faith,
          tax:FB.buildingBonusAt(s, pid, 1, 'tax'), levy:FB.buildingBonusAt(s, pid, 1, 'levy'),
          upkeep:FB.buildingBonusAt(s, pid, 1, 'upkeep'),
          capacity:FB.buildingBonusIn(s, pid, 'populationCapacity'),
          baron:FB.buildingRulerBonuses(s, actor).prestige, player:FB.buildingRulerBonuses(s).prestige };
      }
      const rows = {};
      baron.culture = 'vandal'; rows.ruler = read();
      baron.culture = 'english'; identity.culture = 'vandal'; identity.religion = 'sunni'; rows.county = read();
      baron.religion = 'sunni'; rows.both = read();
      const prestige = Number(baron.prestige) || 0, piety = baron.piety, playerPrestige = s.player.prestige;
      FB.buildingRulerSeason(s);
      const season = { prestige:(Number(baron.prestige) || 0) - prestige, piety:baron.piety === piety,
        player:s.player.prestige === playerPrestige };
      baron.religion = 'catholic'; identity.culture = 'gothic'; identity.religion = 'catholic'; rows.idle = read();
      // The baron dies: the county holder now receives the effects and is matched instead.
      baron.religion = 'sunni'; identity.culture = 'english'; identity.religion = 'catholic';
      const living = read();
      baron.dead = true;
      const dead = read();
      return { rows:rows, season:season, living:living, dead:dead };
    });
    expect(result.rows.ruler).toEqual({ code:'holder', holder:'character', culture:true, faith:false,
      tax:0, levy:0, upkeep:2, capacity:0, baron:1.5, player:0 });
    expect(result.rows.county).toEqual({ code:'county', holder:'character', culture:false, faith:false,
      tax:4, levy:50, upkeep:2, capacity:0.02, baron:0, player:0 });
    expect(result.rows.both).toEqual({ code:'both', holder:'character', culture:false, faith:true,
      tax:4, levy:50, upkeep:2, capacity:0.02, baron:1.5, player:0 });
    expect(result.rows.idle).toEqual({ code:'idle', holder:'character', culture:false, faith:false,
      tax:0, levy:0, upkeep:0, capacity:0, baron:0, player:0 });
    expect(result.season).toEqual({ prestige:1.5, piety:true, player:true });
    expect(result.living).toMatchObject({ code:'holder', holder:'character', upkeep:2 });
    expect(result.dead).toMatchObject({ code:'idle', holder:'realm', upkeep:0, baron:0, player:0 });
  });

test('an AI realm ruler and its counties match, convert, die and change holder, with seasonal bonuses paid once',
  async function ({ page }, info) {
    await affinityStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, rid = 'york', id = 'affinity_test_chapel', realm = s.realms[rid];
      realm.alive = true; realm.liege = null;
      p.provs = p.provs.filter(function (pid) { return pid !== 'york' && pid !== 'toledo'; });
      for (const pid of ['york', 'toledo']) {
        s.holder[pid] = s.owner[pid] = rid;
        s.buildings[pid] = [{ s:0, id:id }];
        FB.invalidateBuildingIndex(s, pid);
      }
      FB.invalidateSettlementLordships(s);
      const ruler = FB.materializeRealmRuler(s, rid);
      if (!ruler) throw new Error('No living ruler for realm ' + rid);
      realm.religion = 'norse_pagan';
      const york = s.population.counties.york.identity, toledo = s.population.counties.toledo.identity;
      function read(pid) {
        const status = FB.buildingAffinityStatus(s, pid, 0, id);
        return { code:status.code, holder:status.holder && status.holder.id, ruler:status.rulerId === ruler.id,
          tax:FB.buildingBonusIn(s, pid, 'tax'), upkeep:FB.buildingBonusIn(s, pid, 'upkeep') };
      }
      const rows = {};
      ruler.religion = 'catholic'; york.religion = 'catholic'; toledo.religion = 'norse_pagan';
      rows.both = read('york'); rows.ruler = read('toledo');
      const personal = FB.buildingRulerBonuses(s, rid);
      const piety = Number(ruler.piety) || 0, station = Number(realm.stationPrestige) || 0;
      const player = { piety:p.piety, prestige:p.prestige };
      FB.buildingRulerSeason(s);
      const season = { piety:(Number(ruler.piety) || 0) - piety, prestige:(Number(realm.stationPrestige) || 0) - station,
        player:p.piety === player.piety && p.prestige === player.prestige };
      // Conversion of the ruler and of the county's residents.
      ruler.religion = 'norse_pagan'; york.religion = 'orthodox';
      rows.county = read('york'); rows.idle = read('toledo');
      const idlePersonal = FB.buildingRulerBonuses(s, rid);
      // The ruler dies: the realm's own faith decides until a successor rules.
      ruler.religion = 'catholic'; york.religion = 'norse_pagan';
      const living = read('york');
      ruler.dead = true;
      const dead = read('york');
      // The county passes to the household, whose faith now decides.
      ruler.dead = false;
      s.chars[p.charId].religion = 'catholic';
      s.holder.york = s.owner.york = 'player';
      p.provs.push('york');
      FB.invalidateSettlementLordships(s);
      const transferred = read('york');
      return { rows:rows, personal:personal, idlePersonal:idlePersonal, season:season,
        living:living, dead:dead, transferred:transferred };
    });
    expect(result.rows.both).toEqual({ code:'both', holder:'york', ruler:true, tax:3, upkeep:1 });
    expect(result.rows.ruler).toEqual({ code:'holder', holder:'york', ruler:true, tax:0, upkeep:1 });
    expect(result.rows.county).toEqual({ code:'county', holder:'york', ruler:true, tax:3, upkeep:1 });
    expect(result.rows.idle).toEqual({ code:'idle', holder:'york', ruler:true, tax:0, upkeep:0 });
    // Two matching copies give the AI ruler one personal bonus: its battle key, seasonal piety and station prestige.
    expect(result.personal).toEqual({ piety:2, prestige:1, battle:0.05, edu:0.02, health:0.004 });
    expect(result.idlePersonal).toEqual({ piety:0, prestige:0, battle:0, edu:0, health:0 });
    expect(result.season).toEqual({ piety:2, prestige:1, player:true });
    expect(result.living).toMatchObject({ code:'holder', ruler:true, upkeep:1 });
    expect(result.dead).toEqual({ code:'idle', holder:'york', ruler:false, tax:0, upkeep:0 });
    expect(result.transferred).toMatchObject({ code:'holder', holder:'player', ruler:false, upkeep:1 });
  });

test('player, automation, baron and AI construction need a match while repair does not, and one-time rewards stay',
  async function ({ page }, info) {
    await affinityStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], home = p.provinceId;
      const chapel = 'affinity_test_chapel', hall = 'affinity_test_hall';
      const homeIdentity = s.population.counties[home].identity;
      const out = {};
      const gold = p.gold;
      out.player = { idle:FB.canBuildAt(s, home, 0, chapel), refused:FB.build(s, home, 0, chapel) };
      out.player.charged = p.gold !== gold;
      me.religion = 'catholic';
      out.player.ruler = FB.canBuildAt(s, home, 0, chapel);
      me.religion = 'norse_pagan'; homeIdentity.religion = 'orthodox';
      out.player.county = FB.canBuildAt(s, home, 0, chapel);
      homeIdentity.religion = 'norse_pagan';

      // Development and prestige paid on completion stay when the building later idles.
      me.religion = 'sunni';
      const devBefore = s.dev[home], prestigeBefore = p.prestige;
      out.reward = { built:FB.build(s, home, 0, hall) };
      const record = s.buildings[home].filter(function (r) { return r.id === hall; })[0];
      const dev = s.dev[home], prestige = p.prestige, granted = record.devGranted;
      out.reward.paid = dev > devBefore && prestige > prestigeBefore;
      me.religion = 'norse_pagan';
      out.reward.idle = FB.buildingAffinityStatus(s, home, 0, hall).idle;
      out.reward.kept = s.dev[home] === dev && p.prestige === prestige && record.devGranted === granted;
      out.reward.upkeep = FB.buildingBonusIn(s, home, 'upkeep');
      record.ruined = true;
      FB.invalidateBuildingIndex(s, home);
      const repair = FB.repairBuildingStatus(s, home, 0, hall);
      out.repair = { ready:repair.ready, done:FB.repairBuilding(s, home, 0, hall, repair.cost),
        standing:!record.ruined, upkeep:FB.buildingBonusIn(s, home, 'upkeep') };

      // Automation: only the chapel is affordable, and only York can match.
      Object.keys(FBDATA.buildings).forEach(function (bid) {
        if (bid === chapel || FBDATA.buildings[bid].fort) return;
        FBDATA.buildings[bid] = Object.assign({}, FBDATA.buildings[bid], { cost:1e9 });
        delete FBDATA.buildings[bid].aiBuildOrder;
      });
      const income = FB.reliableGoldIncome;
      FB.reliableGoldIncome = function () { return 1000; };
      try {
        out.auto = { idle:FB.autoBuild(s) };
        s.population.counties.york.identity.religion = 'catholic';
        out.auto.matched = FB.autoBuild(s);
      } finally { FB.reliableGoldIncome = income; }
      out.auto.york = s.buildings.york.filter(function (r) { return r.id === chapel; }).length;
      out.auto.elsewhere = s.buildings[home].concat(s.buildings.toledo).filter(function (r) { return r.id === chapel; }).length;

      // A private baron builds under its own culture or faith.
      const baron = FB.makeCharacter(s, { name:'Affinity Builder', station:3,
        born:s.date.year - 30, culture:'english', religion:'catholic', traits:[] });
      if (!FB.assignSettlementLordship(s, 'york', 1, baron.id)) throw new Error('Grant failed');
      FB.invalidateSettlementLordships(s);
      const actor = { kind:'character', id:baron.id };
      out.baron = { idle:FB.aiCanBuildAt(s, actor, 'york', 1, hall) };
      baron.culture = 'vandal';
      out.baron.ruler = FB.aiCanBuildAt(s, actor, 'york', 1, hall);

      // An AI realm: idle counties and ruler build nothing; a matching ruler builds.
      const rid = 'york', realm = s.realms[rid];
      realm.alive = true; realm.liege = 'player';
      s.holder.toledo = rid; s.owner.toledo = 'player';
      p.provs = p.provs.filter(function (pid) { return pid !== 'toledo'; });
      FB.invalidateSettlementLordships(s);
      const ruler = FB.materializeRealmRuler(s, rid);
      if (!ruler) throw new Error('No living ruler for realm ' + rid);
      ruler.religion = 'norse_pagan';
      realm.religion = 'norse_pagan';
      const held = Object.keys(s.holder).filter(function (pid) { return s.holder[pid] === rid; });
      held.forEach(function (pid) {
        const rec = s.population.counties[pid];
        if (rec && rec.identity) rec.identity.religion = 'norse_pagan';
      });
      function chapels() {
        return held.reduce(function (sum, pid) {
          return sum + (s.buildings[pid] || []).filter(function (r) { return r.id === chapel; }).length;
        }, 0);
      }
      out.ai = { idle:FB.aiCanBuildAt(s, rid, 'toledo', 0, chapel) };
      s.turn++;
      Object.keys(s.realms).forEach(function (id) {
        if (s.realms[id].treasury) {
          s.realms[id].treasury.gold = id === rid ? 1e6 : 0;
          s.realms[id].treasury.militaryAccrued = 0;
        }
      });
      s.armies = []; s.greatHolyWar = null;
      // Receipts that carry the chapel's upkeep are not under test here.
      const civilianNet = FB.treasuryCivilianNet;
      FB.treasuryCivilianNet = function () { return 1000; };
      try {
        FB.aiBuildingsYear(s);
        out.ai.idleYear = chapels();
        ruler.religion = 'catholic';
        out.ai.ruler = FB.aiCanBuildAt(s, rid, 'toledo', 0, chapel);
        s.date.year++; s.turn += 360;
        FB.aiBuildingsYear(s);
        out.ai.matchedYear = chapels();
      } finally { FB.treasuryCivilianNet = civilianNet; }
      return out;
    });
    expect(result.player).toEqual({ idle:false, refused:false, charged:false, ruler:true, county:true });
    expect(result.reward).toEqual({ built:true, paid:true, idle:true, kept:true, upkeep:0 });
    expect(result.repair).toEqual({ ready:true, done:true, standing:true, upkeep:0 });
    expect(result.auto).toEqual({ idle:false, matched:true, york:1, elsewhere:0 });
    expect(result.baron).toEqual({ idle:false, ruler:true });
    expect(result.ai).toMatchObject({ idle:false, idleYear:0, ruler:true });
    expect(result.ai.matchedYear).toBeGreaterThan(0);
  });

test('saved games reload the same matches, and Building Works names the missing match first',
  async function ({ page }, info) {
    await affinityStart(page, info);
    const result = await page.evaluate(function () {
      let s = FB.state;
      const id = 'affinity_test_chapel';
      s.chars[s.player.charId].religion = 'catholic';
      s.population.counties.york.identity.religion = 'catholic';
      s.buildings.york = [{ s:0, id:id }];
      s.buildings.toledo = [{ s:0, id:id }];
      FB.invalidateBuildingIndex(s, 'york');
      FB.invalidateBuildingIndex(s, 'toledo');
      function facts(state) {
        return { york:FB.buildingAffinityStatus(state, 'york', 0, id).code,
          toledo:FB.buildingAffinityStatus(state, 'toledo', 0, id).code,
          tax:FB.buildingBonusIn(state, 'york', 'tax'), upkeep:FB.buildingBonusIn(state, 'toledo', 'upkeep'),
          personal:FB.buildingRulerBonuses(state).piety };
      }
      const before = facts(s);
      const saved = JSON.parse(FB.save.serialize());
      FB.save.restore(saved);
      s = FB.state;
      const after = facts(s);
      s.chars[s.player.charId].religion = 'norse_pagan';
      const converted = facts(s);
      return { before:before, after:after, converted:converted };
    });
    expect(result.before).toEqual({ york:'both', toledo:'holder', tax:3, upkeep:1, personal:2 });
    expect(result.after).toEqual(result.before);
    expect(result.converted).toEqual({ york:'county', toledo:'idle', tax:3, upkeep:0, personal:0 });

    await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId;
      // Loading reads each county's identity from its main residents again, so
      // London's Christian residents would match; make them unmatched here.
      s.population.counties[home].identity.religion = 'norse_pagan';
      FB.ui.showBuildings(home);
    });
    const card = page.locator('.settcard').filter({ hasText:'Affinity Test Chapel' });
    await expect(card).toContainText('Requires a holder or county residents who share a listed culture or faith.');
    await expect(page.locator('[data-bquick="affinity_test_chapel"]')).toBeDisabled();
    await page.evaluate(function () {
      const s = FB.state;
      s.chars[s.player.charId].religion = 'catholic';
      FB.ui.showBuildings(s.player.provinceId);
    });
    await expect(page.locator('[data-bquick="affinity_test_chapel"]')).toBeEnabled();
    await expect(page.locator('.settcard').filter({ hasText:'Affinity Test Chapel' }))
      .not.toContainText('Requires a holder or county residents who share a listed culture or faith.');
  });
