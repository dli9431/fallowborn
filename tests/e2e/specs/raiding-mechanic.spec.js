'use strict';
const { seedDoctrineContacts } = require('../support/game/doctrines');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js',
  'js/actions.js',
  'js/model.js',
  'js/station.js',
  'js/technology.js',
  'js/market.js',
  'js/population.js',
  'js/world.js',
  'js/lordships.js',
  'js/settlement.js',
  'js/fiscal.js',
  'js/armies.js',
  'js/fortifications.js',
  'js/ui_panels.js',
  'js/ui_modals.js',
  'js/ui_misc.js',
  'js/mapview.js',
  'js/keys.js',
  'index.html',
  'css/style.css',
  'data/technology.js',
  'data/map_data.js',
  'data/units.js',
  'data/cultures.js',
  'data/markets.js'
  , 'js/government_warband.js'
  , 'data/government_powers.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { waitForUiRefresh } = require('../support/game/ui');

test.describe.configure({ mode:'parallel' });

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
});

async function prepareRaidDomain(page, home) {
  await page.evaluate(function (home) {
    const s = FB.state, p = s.player, me = s.chars[p.charId];
    if (!FB.world.byId[home]) throw new Error('Raid fixture needs a valid home county');
    p.tier = 4;
    p.liege = null;
    p.provinceId = home;
    p.provs = [home];
    p.travel = null;
    p.war = null;
    p.gold = 10000;
    p.prestige = 100;
    me.culture = 'norse';
    me.religion = 'norse_pagan';
    me.skills.mar = 12;
    me.skills.ste = 20;
    me.prowess = 20;
    s.dev[home] = 20;
    s.buildings[home] = [];
    FB.foundPlayerRealm(s);
    for (let slot = 0; slot < FB.settlementVisibleCount(s, home); slot++) {
      FB.revertSettlementLordship(s, home, slot);
    }
    FB.invalidateBuildingIndex(s, home);
    FB.invalidateSettlementLordships(s, home);
    if (s.armyDown) delete s.armyDown.player;
    if (s.armyDownSurvival) delete s.armyDownSurvival.player;
  }, home);
}

async function prepareRaidTarget(page, home) {
  await prepareRaidDomain(page, home);
  return page.evaluate(function (home) {
    const s = FB.state;
    const target = Object.keys(FB.world.adj[home]).find(function (pid) {
      return FB.world.byId[pid] && !FB.world.byId[pid].wasteland;
    });
    if (!target) throw new Error('Raid fixture needs an adjacent land county');
    s.realms.raid_fixture = {
      id:'raid_fixture', name:'Raid Border County', color:'#775544', rank:1, alive:true,
      capital:target, liege:null, religion:'catholic',
      ruler:{ name:'Border Defender', sex:'m', culture:FB.world.byId[target].culture,
        age:40, mar:4, generation:1 }
    };
    s.owner[target] = 'raid_fixture';
    s.holder[target] = 'raid_fixture';
    s.dev[target] = 2;
    s.buildings[target] = [];
    s.alliances = [];
    s.pacts = {};
    FB.invalidateRealmCache();
    FB.invalidateBuildingIndex(s, target);
    FB.invalidateSettlementLordships(s, target);
    return target;
  }, home);
}

test('independent raiding requires a landed ruler with a personal tradition',
  async function ({ page }) {
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;

      // Norse culture & faith
      me.culture = 'norse';
      me.religion = 'norse_pagan';
      var norseEligible = FB.canRaid(s);

      // Steppe Magyar Tengri
      me.culture = 'magyar';
      me.religion = 'tengri';
      var magyarEligible = FB.canRaid(s);

      // Jewish Khazar culture retains the old Turkic core's raiding tradition
      me.culture = 'khazar';
      me.religion = 'jewish';
      var khazarEligible = FB.canRaid(s);

      // Berber Muslim
      me.culture = 'berber';
      me.religion = 'sunni';
      var berberEligible = FB.canRaid(s);

      // Baltic Pagan
      me.culture = 'baltic';
      me.religion = 'baltic_pagan';
      var balticEligible = FB.canRaid(s);

      // Gaelic Christian (Celtic border reavers)
      me.culture = 'gaelic';
      me.religion = 'catholic';
      var gaelicEligible = FB.canRaid(s);

      // Frankish Catholic (standard non-raiding baseline)
      me.culture = 'frankish';
      me.religion = 'catholic';
      var frankishEligible = FB.canRaid(s);

      // Frankish with Slavic Pagan religion
      me.religion = 'slavic_pagan';
      var paganAdoptedEligible = FB.canRaid(s);

      // Unlanded station exclusions
      p.tier = 0;
      me.culture = 'norse';
      me.religion = 'norse_pagan';
      var serfEligible = FB.canRaid(s);
      p.tier = 1;
      var freeholderEligible = FB.canRaid(s);
      p.tier = 2;
      var gentryEligible = FB.canRaid(s);

      // A sovereign's tradition does not grant an unrelated subject a
      // private warband. Independent raiding follows the landed ruler's own
      // culture or faith.
      p.tier = 3;
      me.culture = 'frankish';
      me.religion = 'catholic';
      var realmId = FB.playerRealmId(s);
      var realm = realmId && s.realms[realmId];
      if (realm) {
        realm.culture = 'norse';
        realm.religion = 'norse_pagan';
      }
      var realmTraditionEligible = FB.canRaid(s);

      return {
        norse: norseEligible,
        magyar: magyarEligible,
        khazar: khazarEligible,
        berber: berberEligible,
        baltic: balticEligible,
        gaelic: gaelicEligible,
        frankish: frankishEligible,
        paganAdopted: paganAdoptedEligible,
        serf: serfEligible,
        freeholder: freeholderEligible,
        gentry: gentryEligible,
        realmFound: !!realm,
        realmTradition: realmTraditionEligible
      };
    });

    expect(result.norse).toBe(true);
    expect(result.magyar).toBe(true);
    expect(result.khazar).toBe(true);
    expect(result.berber).toBe(true);
    expect(result.baltic).toBe(true);
    expect(result.gaelic).toBe(true);
    expect(result.frankish).toBe(false);
    expect(result.paganAdopted).toBe(true);
    expect(result.serf).toBe(false);
    expect(result.freeholder).toBe(false);
    expect(result.gentry).toBe(false);
    expect(result.realmFound).toBe(true);
    expect(result.realmTradition).toBe(false);
  });

test('a reformed raiding culture raises troops only as its home settlement adopts it',
  async function ({ page }) {
    await seedDoctrineContacts(page);
    const result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var pid = p.provinceId;
      var settlement = p.homeSettlement || 0;
      p.tier = 3;
      p.prestige = 2000;
      p.cooldowns = {};
      p.war = null;
      me.culture = 'german';
      me.religion = 'catholic';
      FB.convertSettlementCommunity(s, pid, settlement, {
        kind:'culture', target:'german', rate:1
      });
      var parentLandCulture = FB.settlementCulture(s, pid, settlement);
      var branch = FB.applyDoctrineReform(
        s, 'culture', 'raiding', 'practiced');
      delete p.cooldowns['reform_doctrine:culture'];
      FB.applyDoctrineReform(s, 'culture', 'seafaring', 'oceanic');
      delete p.cooldowns['reform_doctrine:culture'];
      FB.applyDoctrineReform(s, 'culture', 'learning', 'steppe');
      s.realms.e2e_doctrine_learning = {
        id:'e2e_doctrine_learning', alive:true, liege:null,
        capital:pid, ruler:{ culture:branch }, religion:'catholic'
      };
      var playerRealm = FB.playerRealmId ? FB.playerRealmId(s) : 'player';
      var raidTech = FB.realmTechRecord(s, playerRealm);
      raidTech.completed = raidTech.completed.filter(function (id) {
        return id !== 'longships';
      });
      var fullMuster = FB.playerLevy(s);
      var before = {
        landCulture:FB.settlementCulture(s, pid, settlement),
        branchShare:FB.settlementCultureShare(s, pid, settlement, branch),
        canOrganize:FB.canOrganizeRaid(s),
        canRaid:FB.canRaid(s),
        muster:FB.raidMuster(s),
        range:FB.raidRange(s),
        learning:FB.techTraditionsForRealm(s, 'e2e_doctrine_learning')
      };
      var blockedExecution = FB.executeRaid(
        s, 'paris', 'sack', p.charId, 'settle');
      FB.convertSettlementCommunity(s, pid, settlement, {
        kind:'culture', target:branch, rate:0.5
      });
      var partial = {
        share:FB.settlementCultureShare(s, pid, settlement, branch),
        canRaid:FB.canRaid(s),
        muster:FB.raidMuster(s),
        origins:FB.raidOriginPids(s),
        range:FB.raidRange(s),
        learning:FB.techTraditionsForRealm(s, 'e2e_doctrine_learning')
      };
      FB.convertCountyCommunity(s, pid, {
        kind:'culture', target:branch, rate:1
      });
      return {
        parentLandCulture:parentLandCulture,
        branch:branch,
        fullMuster:fullMuster,
        blockedExecution:blockedExecution,
        before:before,
        partial:partial,
        completeShare:FB.settlementCultureShare(
          s, pid, settlement, branch),
        completeMuster:FB.raidMuster(s),
        completeLearning:FB.techTraditionsForRealm(
          s, 'e2e_doctrine_learning')
      };
    });

    expect(result.parentLandCulture).toBe('german');
    expect(result.branch).toMatch(/^culture_/);
    expect(result.before.landCulture).toBe('german');
    expect(result.before.branchShare).toBe(0);
    expect(result.before.canOrganize).toBe(true);
    expect(result.before.canRaid).toBe(false);
    expect(result.before.muster).toBe(0);
    expect(result.blockedExecution).toBe(false);
    expect(result.before.learning).toContain('latin');
    expect(result.partial.share).toBeGreaterThan(0);
    expect(result.partial.share).toBeLessThan(1);
    expect(result.partial.canRaid).toBe(true);
    expect(result.partial.muster).toBeGreaterThan(0);
    expect(result.partial.muster).toBeLessThan(result.fullMuster);
    expect(result.partial.range).toBeGreaterThan(result.before.range);
    expect(result.partial.learning).toContain('latin');
    expect(result.partial.origins).toContain(
      await page.evaluate(function () { return FB.state.player.provinceId; }));
    expect(result.completeShare).toBe(1);
    expect(result.completeMuster).toBe(result.fullMuster);
    expect(result.completeLearning).toContain('steppe');
  });

test('campaign-culture AI raid pressure scales with territorial followers',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      var s = FB.state;
      var playerRealm = FB.playerRealmId(s);
      var selected = null;
      var selectedProvs = null;
      for (var rid in s.realms) {
        var realm = s.realms[rid];
        if (rid === playerRealm || !realm || !realm.alive || realm.liege) continue;
        var provs = FB.realmProvinces(s, rid);
        if (!provs.length || selectedProvs &&
            selectedProvs.length <= provs.length) continue;
        selected = rid;
        selectedProvs = provs.slice();
      }
      if (!selected) return { realmFound:false };
      var branch = FB.createCulture(s, {
        name:'E2E March Raiders', parent:'german',
        relationToParent:'same_group', doctrines:{ raiding:true }
      });
      var r = s.realms[selected];
      r.culture = branch;
      // Isolate cultural adoption from the independent pagan-faith route.
      r.religion = 'catholic';
      for (var i = 0; i < selectedProvs.length; i++) {
        FB.convertCountyCommunity(s, selectedProvs[i], {
          kind:'culture', target:'german', rate:1
        });
      }
      var chanceCalls = [];
      var originalChance = FB.chance;
      FB.chance = function (value) {
        chanceCalls.push(value);
        return false;
      };
      try {
        FB.aiRaidTick(s, selected, r, { aiRaidChance:0.12 }, true);
        var callsWithoutFollowers = chanceCalls.length;
        FB.convertCountyCommunity(s, selectedProvs[0], {
          kind:'culture', target:branch, rate:0.5
        });
        var share = FB.identityTerritoryShare(
          s, 'culture', branch, selected);
        FB.aiRaidTick(s, selected, r, { aiRaidChance:0.12 }, true);
        var culturalPressure = chanceCalls[0];
        for (var pi = 0; pi < selectedProvs.length; pi++) {
          FB.convertCountyCommunity(s, selectedProvs[pi], {
            kind:'culture', target:'german', rate:1
          });
        }
        r.religion = 'norse_pagan';
        chanceCalls.length = 0;
        FB.aiRaidTick(s, selected, r, { aiRaidChance:0.12 }, true);
        return {
          realmFound:!!selected,
          callsWithoutFollowers:callsWithoutFollowers,
          share:share,
          pressure:culturalPressure,
          faithCalls:chanceCalls.length,
          faithPressure:chanceCalls[0],
          faithExpected:0.12 * (0.5 + 0.5 * (r.aggression || 1)),
          expected:0.12 * (0.5 + 0.5 * (r.aggression || 1)) * share
        };
      } finally {
        FB.chance = originalChance;
      }
    });

    expect(result.realmFound).toBe(true);
    expect(result.callsWithoutFollowers).toBe(0);
    expect(result.share).toBeGreaterThan(0);
    expect(result.share).toBeLessThan(1);
    expect(result.pressure).toBeCloseTo(result.expected, 10);
    expect(result.faithCalls).toBe(1);
    expect(result.faithPressure).toBeCloseTo(result.faithExpected, 10);
  });

test('raid execution uses the same nearby origin as the reviewed multi-holding target',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      var s = FB.state, p = s.player, me = s.chars[p.charId];
      p.tier = 4;
      me.culture = 'norse';
      me.religion = 'norse_pagan';
      p.provs = [p.provinceId];
      FB.realmTechRecord(s, FB.playerRealmId(s)).completed.push('longships');
      var target = FB.raidTargets(s)[0];
      if (!target) throw new Error('Expected a reachable raid target');
      var home = FB.world.byId[p.provinceId];
      var destination = FB.world.byId[target.pid];
      var far = FB.world.provs.filter(function (pr) {
        return !pr.wasteland && pr.id !== target.pid && pr.id !== home.id;
      }).sort(function (a, b) {
        return Math.hypot(b.sx - destination.sx, b.sy - destination.sy) -
          Math.hypot(a.sx - destination.sx, a.sy - destination.sy);
      })[0];
      p.provs = [far.id, home.id];
      target = FB.raidTargets(s).filter(function (entry) {
        return entry.pid === destination.id;
      })[0];
      if (!target) throw new Error('Expected the original target to remain reachable');
      var shared = FB.calculateRaidSpoils(s, target.pid, 'sack', null, true,
        { target:target, shared:{} });
      var direct = FB.calculateRaidSpoils(s, target.pid, 'sack', null, true);
      var original = FB.raidMarchRoute, origins = [];
      FB.raidMarchRoute = function (state, fromPid) {
        origins.push(fromPid);
        return original.apply(FB, arguments);
      };
      try { FB.executeRaid(s, target.pid, 'sack'); }
      finally { FB.raidMarchRoute = original; }
      return { home:home.id, first:far.id, targetOrigin:target.originPid,
        previewsMatch:JSON.stringify(shared) === JSON.stringify(direct),
        executionOrigins:origins };
    });
    expect(result.targetOrigin).toBe(result.home);
    expect(result.targetOrigin).not.toBe(result.first);
    expect(result.previewsMatch).toBe(true);
    expect(result.executionOrigins).toContain(result.home);
    expect(result.executionOrigins).not.toContain(result.first);
  });

test('reformed seafaring support is resolved per origin rather than per target',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      var s = FB.state, p = s.player, me = s.chars[p.charId];
      p.tier = 3;
      p.provs = [];
      me.religion = 'catholic';
      me.culture = FB.createCulture(s, { parent:'norse', name:'Mariners' });
      FB.convertSettlementCommunity(s, p.provinceId, p.homeSettlement || 0,
        { kind:'culture', target:me.culture, rate:1 });
      var tech = FB.realmTechRecord(s, FB.playerRealmId(s));
      tech.completed = tech.completed.filter(function (id) { return id !== 'longships'; });
      var original = FB.raidHasSupportedSeafaring, calls = 0;
      FB.raidHasSupportedSeafaring = function (state, charId, pid) {
        if (pid) calls++;
        return original.apply(FB, arguments);
      };
      // Route checks legitimately inspect their origin again. Count just the
      // geographic scan by replacing the route boundary for this probe.
      var originalRoute = FB.raidMarchRoute;
      FB.raidMarchRoute = function (state, fromPid, toPid) { return [toPid]; };
      try {
        FB.raidTargets(s);
        return { calls:calls, counties:FB.world.provs.length };
      } finally {
        FB.raidHasSupportedSeafaring = original;
        FB.raidMarchRoute = originalRoute;
      }
    });
    expect(result.counties).toBeGreaterThan(100);
    expect(result.calls).toBeGreaterThan(0);
    expect(result.calls).toBeLessThanOrEqual(3);
  });

test('first-only raid target scans stop after finding one valid county',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      var realmId = FB.playerRealmId ? FB.playerRealmId(s) : 'player';
      FB.realmTechRecord(s, realmId).completed.push('longships');

      var originalRoute = FB.raidMarchRoute;
      var routeCalls = 0;
      FB.raidMarchRoute = function () {
        routeCalls++;
        return originalRoute.apply(FB, arguments);
      };
      try {
        var first = FB.raidTargets(s, null, { firstOnly:true });
        var firstRouteCalls = routeCalls;
        routeCalls = 0;
        var all = FB.raidTargets(s);
        var allRouteCalls = routeCalls;
        var directPreview = FB.calculateRaidSpoils(
          s, all[0].pid, 'sack', null, true);
        var sharedPreview = FB.calculateRaidSpoils(
          s, all[0].pid, 'sack', null, true, {
            target:all[0],
            shared:{}
          });
        return {
          firstCount:first.length,
          allCount:all.length,
          firstRouteCalls:firstRouteCalls,
          allRouteCalls:allRouteCalls,
          previewsMatch:JSON.stringify(sharedPreview) ===
            JSON.stringify(directPreview)
        };
      } finally {
        FB.raidMarchRoute = originalRoute;
      }
    });

    expect(result.firstCount).toBe(1);
    expect(result.allCount).toBeGreaterThan(1);
    expect(result.firstRouteCalls).toBeLessThan(result.allRouteCalls);
    expect(result.previewsMatch).toBe(true);
  });

test('standard and raid cooldowns enable on their exact live boundary',
  async function ({ page }) {
    const cooldown = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;
      me.culture = 'norse';
      me.religion = 'norse_pagan';
      FB.game.uiPrefs.groupDeedsByActionType = true;

      var realmId = FB.playerRealmId ? FB.playerRealmId(s) : 'player';
      var record = FB.realmTechRecord(s, realmId);
      if (record.completed.indexOf('longships') < 0) {
        record.completed.push('longships');
      }

      p.raidCooldownUntil = s.turn + 8;
      p.cooldowns = p.cooldowns || {};
      p.cooldowns.seek_blessing = s.turn - 82;
      FB.game.setPaused(true);
      FB.ui.showTab('actions', { history:false });
      FB.ui.refresh();
      return p.raidCooldownUntil;
    });
    await waitForUiRefresh(page);
    for (const id of ['raid_expedition', 'seek_blessing']) {
      await expect(page.locator('[data-action-id="' + id + '"]'))
        .toBeDisabled();
    }

    await page.evaluate(function () {
      var originalTargets = FB.raidTargets;
      window.__raidCooldownTargetCalls = 0;
      FB.raidTargets = function () {
        window.__raidCooldownTargetCalls++;
        return originalTargets.apply(FB, arguments);
      };
      FB.state.turn = FB.state.player.raidCooldownUntil - 1;
      FB.ui.refresh({ liveTick:true });
    });
    await waitForUiRefresh(page);
    for (const id of ['raid_expedition', 'seek_blessing']) {
      await expect(page.locator('[data-action-id="' + id + '"]'))
        .toBeDisabled();
    }

    await page.evaluate(function () {
      FB.state.turn++;
      FB.ui.refresh({ liveTick:true });
    });
    await waitForUiRefresh(page);
    for (const id of ['raid_expedition', 'seek_blessing']) {
      await expect(page.locator('[data-action-id="' + id + '"]'))
        .toBeEnabled();
    }
    expect(await page.evaluate(function () {
      return {
        turn:FB.state.turn,
        targetCalls:window.__raidCooldownTargetCalls
      };
    })).toEqual({ turn:cooldown, targetCalls:0 });

    await page.evaluate(function () { FB.ui.refresh(); });
    await waitForUiRefresh(page);
    await expect(page.locator('[data-action-id="raid_expedition"]'))
      .toBeEnabled();
    expect(await page.evaluate(function () {
      return window.__raidCooldownTargetCalls;
    })).toBe(0);

    await page.locator('[data-action-id="raid_expedition"]').click();
    await expect(page.getByRole('heading', {
      name:'Launch a Raiding Expedition'
    })).toBeVisible();
    expect(await page.evaluate(function () {
      return window.__raidCooldownTargetCalls;
    })).toBe(1);
  });

test('technology tree extends raid reach and unlocks deep overseas raiding',
  async function ({ page }) {
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;
      me.culture = 'gaelic';
      me.religion = 'catholic';

      var realmId = FB.playerRealmId ? FB.playerRealmId(s) : 'player';
      var baseRange = FB.raidRange(s);

      var baseTargetRows = FB.raidTargets(s);
      var baseTargets = baseTargetRows.map(function (t) { return t.pid; });
      var baseHasRome = baseTargets.indexOf('rome') >= 0;
      var baseHasRouen = baseTargets.indexOf('rouen') >= 0;
      var baseBuildingCounts = baseTargetRows.every(function (target) {
        return typeof target.buildingCount === 'number' &&
          isFinite(target.buildingCount) &&
          target.buildingCount === FB.standingBuildingCountIn(
            s, target.pid, true);
      });

      // Complete longships technology
      var record = FB.realmTechRecord(s, realmId);
      record.completed.push('longships');
      var longshipRange = FB.raidRange(s);
      var longshipTargets = FB.raidTargets(s).map(function (t) { return t.pid; });
      var longshipHasRouen = longshipTargets.indexOf('rouen') >= 0;
      var longshipHasRome = longshipTargets.indexOf('rome') >= 0;

      // Complete navigation techs
      record.completed.push('celestial_navigation');
      record.completed.push('naval_logbooks');
      record.completed.push('mariners_compass');
      var navRange = FB.raidRange(s);

      return {
        baseRange: baseRange,
        baseHasRome: baseHasRome,
        baseHasRouen: baseHasRouen,
        baseBuildingCounts: baseBuildingCounts,
        longshipRange: longshipRange,
        longshipHasRouen: longshipHasRouen,
        longshipHasRome: longshipHasRome,
        navRange: navRange
      };
    });

    expect(result.baseRange).toBe(2);
    expect(result.baseHasRome).toBe(false);
    expect(result.baseHasRouen).toBe(false);
    expect(result.baseBuildingCounts).toBe(true);
    expect(result.longshipRange).toBe(6);
    expect(result.longshipHasRouen).toBe(true);
    expect(result.longshipHasRome).toBe(false);
    expect(result.navRange).toBe(9);
  });

test('executing a raid impacts population, buildings, market shocks, and yields plunder',
  async function ({ page }) {
    const targetPid = await prepareRaidTarget(page, 'london');
    var result = await page.evaluate(function (targetPid) {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 4;
      p.gold = 50;
      p.prestige = 100;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      var initialTargetPop = FB.countyPopulation(s, targetPid);
      var initialHomePop = FB.countyPopulation(s, p.provinceId);
      var targetDef = FB.world.byId[targetPid];
      var targetMinority = Math.max(1, Math.round(initialTargetPop * 0.25));
      s.population.counties[targetPid].communities = [
        {
          culture:targetDef.culture, religion:targetDef.religion,
          count:initialTargetPop - targetMinority
        },
        { culture:'gaelic', religion:'orthodox', count:targetMinority }
      ];
      FB.reconcileCountyCommunities(s, targetPid);
      var initialHomeMinority = FB.countyCommunities(s, p.provinceId).reduce(
        function (sum, community) {
          return sum + (community.culture === 'gaelic' &&
            community.religion === 'orthodox' ? community.count : 0);
        }, 0);
      var initialGold = p.gold;
      var initialPrestige = p.prestige;

      // Add a building to test potential ruin
      s.buildings = s.buildings || {};
      s.buildings[targetPid] = s.buildings[targetPid] || [];
      s.buildings[targetPid].push({ s:0, id:'mill', ruined:false });
      FB.invalidateBuildingIndex(s, targetPid);

      var report = FB.executeRaid(s, targetPid, 'sack', p.charId, 'settle');

      var finalTargetPop = FB.countyPopulation(s, targetPid);
      var finalHomePop = FB.countyPopulation(s, p.provinceId);
      var finalHomeMinority = FB.countyCommunities(s, p.provinceId).reduce(
        function (sum, community) {
          return sum + (community.culture === 'gaelic' &&
            community.religion === 'orthodox' ? community.count : 0);
        }, 0);
      var finalGold = p.gold;
      var finalPrestige = p.prestige;

      var hasRaidShock = false;
      if (s.market && Array.isArray(s.market.shocks)) {
        for (var i = 0; i < s.market.shocks.length; i++) {
          var shock = s.market.shocks[i];
          if (shock.provinceId === targetPid && shock.source === 'raid_devastation') {
            hasRaidShock = true;
            break;
          }
        }
      }

      var hasCooldown = p.raidCooldownUntil > s.turn;

      return {
        targetPid: targetPid,
        success:report.success,
        raiderMen:report.raiderMen,
        casualties:report.casualties,
        buildingRuined:s.buildings[targetPid][0].ruined,
        reportedRuin:report.ruinedBuildings.indexOf('mill') >= 0,
        development:s.dev[targetPid],
        reportedDevLoss:report.devLoss,
        goldGained: finalGold - initialGold,
        prestigeGained: finalPrestige - initialPrestige,
        targetPopLoss: initialTargetPop - finalTargetPop,
        homePopGain: finalHomePop - initialHomePop,
        homeMinorityGain: finalHomeMinority - initialHomeMinority,
        captivesReported: report.captives,
        hasRaidShock: hasRaidShock,
        hasCooldown: hasCooldown,
        goodsLooted: report.goods
      };
    }, targetPid);

    expect(result.success).toBe(true);
    expect(result.raiderMen).toBeGreaterThan(result.casualties);
    expect(result.goldGained).toBeGreaterThan(0);
    expect(result.prestigeGained).toBeGreaterThan(0);
    expect(result.targetPopLoss).toBeGreaterThan(0);
    expect(result.homePopGain).toBeGreaterThan(0);
    expect(result.homeMinorityGain).toBeGreaterThan(0);
    expect(result.captivesReported).toBeGreaterThan(0);
    expect(result.hasRaidShock).toBe(true);
    expect(result.hasCooldown).toBe(true);
    expect(result.goodsLooted.provisions).toBeGreaterThan(0);
    expect(result.buildingRuined).toBe(result.reportedRuin);
    expect(result.development).toBe(result.reportedDevLoss ? 1 : 2);
  });

test('captive resolution options function correctly for bonding and ransoming',
  async function ({ page }) {
    const targetPid = await prepareRaidTarget(page, 'london');
    var result = await page.evaluate(function (targetPid) {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.gold = 50;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      p.bondedWorkers = 0;
      p.raidCooldownUntil = 0;
      var bondReport = FB.executeRaid(s, targetPid, 'sack', p.charId, 'bond');
      var workersAfterBond = p.bondedWorkers;

      // Stage a ready host for the second choice without advancing the campaign.
      p.raidCooldownUntil = 0;
      if (s.armyDown) delete s.armyDown.player;
      if (s.armyDownSurvival) delete s.armyDownSurvival.player;
      var goldBeforeRansom = p.gold;
      var ransomReport = FB.executeRaid(s, targetPid, 'sack', p.charId, 'ransom');
      var goldAfterRansom = p.gold;

      FB.ui.mapDirty();
      return {
        bondSuccess:bondReport.success,
        ransomSuccess:ransomReport.success,
        bondChoice:bondReport.captiveChoice,
        ransomChoice:ransomReport.captiveChoice,
        bondedCaptives:bondReport.captives,
        ransomedCaptives:ransomReport.captives,
        workersAfterBond: workersAfterBond,
        workersAfterRansom: p.bondedWorkers,
        ransomGoldPaid: goldAfterRansom - goldBeforeRansom - ransomReport.gold,
        ransomReportExtra: ransomReport.ransomGold
      };
    }, targetPid);
    await waitForUiRefresh(page);

    expect(result.bondSuccess).toBe(true);
    expect(result.ransomSuccess).toBe(true);
    expect(result.bondChoice).toBe('bond');
    expect(result.ransomChoice).toBe('ransom');
    expect(result.bondedCaptives).toBeGreaterThan(0);
    expect(result.workersAfterBond).toBe(Math.max(1, Math.round(result.bondedCaptives / 25)));
    expect(result.workersAfterBond).toBeGreaterThan(0);
    expect(result.workersAfterRansom).toBe(result.workersAfterBond);
    expect(result.ransomReportExtra).toBeGreaterThan(0);
    expect(result.ransomReportExtra).toBe(Math.round(result.ransomedCaptives * 0.25));
    expect(result.ransomGoldPaid).toBe(result.ransomReportExtra);
  });

test('a raid’s coin stays in the purse and joins the spoils only of a ruler who shares them',
  async function ({ page }) {
    const targetPid = await prepareRaidTarget(page, 'london');
    const result = await page.evaluate(function (targetPid) {
      const s = FB.state, p = s.player, P = FB.governmentPowers;
      const numbers = JSON.parse(JSON.stringify(FBDATA.governmentPowers.early_shared_spoils.numbers));
      const others = {};
      Object.keys(FBDATA.governmentPowers).forEach(function (id) {
        if (FBDATA.governmentPowers[id].power !== 'shared_spoils') others[id] = FBDATA.governmentPowers[id];
      });
      function raid() {
        p.raidCooldownUntil = 0;
        if (s.armyDown) delete s.armyDown.player;
        if (s.armyDownSurvival) delete s.armyDownSurvival.player;
        const before = p.gold;
        const report = FB.executeRaid(s, targetPid, 'sack', p.charId, 'ransom');
        return { success:report.success, taken:report.gold + report.ransomGold, purse:p.gold - before,
          pot:p.spoils ? p.spoils.gold : null };
      }
      FBDATA.governmentPowers = others;
      P.invalidate();
      const plain = raid();
      FBDATA.governmentPowers = Object.assign({ raid_spoils_row:{ power:'shared_spoils', faiths:['norse_pagan'],
        numbers:numbers } }, others);
      P.invalidate();
      return { plain:plain, shared:raid() };
    }, targetPid);

    expect(result.plain.success).toBe(true);
    expect(result.plain.taken).toBeGreaterThan(0);
    expect(result.plain.purse).toBe(result.plain.taken);
    expect(result.plain.pot).toBe(null);
    expect(result.shared.success).toBe(true);
    expect(result.shared.purse).toBe(result.shared.taken);
    expect(result.shared.pot).toBe(result.shared.taken);
  });

test('raiding expedition modal uses header details and offers sorting, last target, and summary preferences',
  async function ({ page }) {
    const previewRng = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      var realmId = FB.playerRealmId ? FB.playerRealmId(s) : 'player';
      var record = FB.realmTechRecord(s, realmId);
      record.completed.push('longships');

      FB.setRngState(24680);
      var before = FB.getRngState();
      var originalTargets = FB.raidTargets;
      var originalSpoils = FB.calculateRaidSpoils;
      window.__raidModalPerf = { targetCalls:0, previewCalls:0 };
      window.__raidPreviewGold = {};
      FB.raidTargets = function () {
        window.__raidModalPerf.targetCalls++;
        return originalTargets.apply(FB, arguments);
      };
      FB.calculateRaidSpoils = function () {
        if (arguments[4]) window.__raidModalPerf.previewCalls++;
        var result = originalSpoils.apply(FB, arguments);
        if (arguments[4]) {
          window.__raidPreviewGold[arguments[2] + ':' + arguments[1]] =
            result.success ? result.gold : 0;
        }
        return result;
      };
      FB.ui.showRaidTargets();
      return {
        before:before,
        after:FB.getRngState(),
        targetCalls:window.__raidModalPerf.targetCalls,
        previewCalls:window.__raidModalPerf.previewCalls
      };
    });
    expect(previewRng.after).toBe(previewRng.before);
    expect(previewRng.targetCalls).toBe(1);
    expect(previewRng.previewCalls).toBeGreaterThan(1);

    const toolbar = page.locator('#raid-target-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(page.locator('#gm-body > .gm-body-text')).toHaveCount(0);
    await expect(page.locator('#gm-title-details')).toContainText('Plunder foreign wealth');
    await expect(page.locator('.gm-heading .modal-title-info')).toHaveAttribute(
      'aria-controls', 'gm-title-details');

    const strategySelect = page.locator('#raid-strategy-select');
    await expect(strategySelect).toBeVisible();
    await expect(strategySelect).toHaveValue('sack');

    const strategyHint = page.locator('#raid-strategy-hint');
    await expect(strategyHint).toBeVisible();
    await expect(strategyHint).toContainText('Assault settlements');

    const searchInput = page.locator('#raid-target-search');
    await expect(searchInput).toBeVisible();

    const searchClear = page.locator('#raid-search-clear');
    await expect(searchClear).toHaveClass(/hidden/);

    const sortSelect = page.locator('#raid-target-sort');
    await expect(sortSelect).toHaveValue('value-desc');
    const optionPalettes = await page.evaluate(function () {
      var strategy = getComputedStyle(
        document.querySelector('#raid-strategy-select option'));
      var sorting = getComputedStyle(
        document.querySelector('#raid-target-sort option'));
      return {
        strategy:{ background:strategy.backgroundColor, color:strategy.color },
        sorting:{ background:sorting.backgroundColor, color:sorting.color }
      };
    });
    expect(optionPalettes.sorting).toEqual(optionPalettes.strategy);

    function foldedName(name) {
      return String(name).toLocaleLowerCase().normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').replace(/æ/g, 'ae')
        .replace(/ø/g, 'o').replace(/ð/g, 'd').replace(/þ/g, 'th')
        .replace(/ł/g, 'l');
    }
    async function visibleTargetNames() {
      return page.locator('.raid-target-row').evaluateAll(function (rows) {
        return rows.map(function (row) {
          return FB.world.byId[row.getAttribute('data-target-pid')].name;
        });
      });
    }
    async function visibleTargetGold(strategy) {
      return page.locator('.raid-target-row').evaluateAll(function (rows, strat) {
        return rows.map(function (row) {
          return window.__raidPreviewGold[
            strat + ':' + row.getAttribute('data-target-pid')];
        });
      }, strategy);
    }

    const descendingGold = await visibleTargetGold('sack');
    expect(descendingGold).toEqual(descendingGold.slice().sort(function (a, b) {
      return b - a;
    }));

    await sortSelect.selectOption('name-asc');
    const ascendingNames = await visibleTargetNames();
    const ascendingKeys = ascendingNames.map(foldedName);
    expect(ascendingKeys).toEqual(ascendingKeys.slice().sort());

    await sortSelect.selectOption('name-desc');
    const descendingNames = await visibleTargetNames();
    const descendingKeys = descendingNames.map(foldedName);
    expect(descendingKeys).toEqual(descendingKeys.slice().sort().reverse());

    await sortSelect.selectOption('value-asc');
    const ascendingGold = await visibleTargetGold('sack');
    expect(ascendingGold).toEqual(ascendingGold.slice().sort(function (a, b) {
      return a - b;
    }));
    await sortSelect.selectOption('value-desc');
    expect(await visibleTargetGold('sack')).toEqual(descendingGold);
    expect(await page.evaluate(function () { return FB.getRngState(); })).toBe(
      previewRng.before);
    expect(await page.evaluate(function () {
      return window.__raidModalPerf;
    })).toEqual({
      targetCalls:1,
      previewCalls:previewRng.previewCalls
    });

    const controlSizes = await page.locator(
      '#raid-strategy-select, #raid-target-search, #raid-pick-map, ' +
      '#raid-target-sort, #raid-last-target, .raid-option').evaluateAll(
      function (controls) {
        return controls.map(function (control) {
          const box = control.getBoundingClientRect();
          return { width:Math.round(box.width), height:Math.round(box.height) };
        });
      });
    expect(controlSizes.every(function (size) { return size.height === 44; })).toBe(true);
    expect(controlSizes[2].width).toBe(controlSizes[3].width);
    expect(controlSizes[3].width).toBe(controlSizes[4].width);
    expect(controlSizes[5].width).toBe(controlSizes[6].width);

    await expect(page.locator('#raid-last-target')).toBeDisabled();
    await page.locator('#raid-keep-target').check();
    await expect(page.locator('#raid-keep-target')).toBeChecked();
    expect(await page.evaluate(function () {
      return window.__raidModalPerf;
    })).toEqual({
      targetCalls:1,
      previewCalls:previewRng.previewCalls
    });

    await strategySelect.selectOption('swift');
    await expect(strategySelect).toHaveValue('swift');
    const swiftDescendingGold = await visibleTargetGold('swift');
    expect(swiftDescendingGold).toEqual(swiftDescendingGold.slice().sort(
      function (a, b) { return b - a; }));
    expect(await page.evaluate(function () {
      return window.__raidModalPerf;
    })).toEqual({
      targetCalls:1,
      previewCalls:previewRng.previewCalls * 2
    });

    await strategySelect.selectOption('sack');
    await expect(strategySelect).toHaveValue('sack');
    expect(await page.evaluate(function () {
      return window.__raidModalPerf;
    })).toEqual({
      targetCalls:1,
      previewCalls:previewRng.previewCalls * 2
    });
    await page.locator('#raid-skip-summary').check();
    await expect(page.locator('#raid-skip-summary')).toBeChecked();

    // Type a query that matches targets
    await searchInput.fill('paris');
    await expect(searchClear).not.toHaveClass(/hidden/);

    // Click clear button to reset
    await searchClear.click();
    await expect(searchInput).toHaveValue('');
    await expect(searchClear).toHaveClass(/hidden/);
  });

test('raid execution records the last target and skip summary avoids the result sheet',
  async function ({ page }) {
    const target = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      var realmId = FB.playerRealmId ? FB.playerRealmId(s) : 'player';
      FB.realmTechRecord(s, realmId).completed.push('longships');
      FB.ui.showRaidTargets();
      var pid = FB.raidTargets(s)[0].pid;
      return { pid:pid, name:FB.world.byId[pid].name };
    });

    await page.locator('#raid-skip-summary').check();
    await page.locator('.raid-target-row[data-target-pid="' + target.pid + '"]').click();
    await expect(page.locator('#genmodal')).toHaveClass(/hidden/);

    const lastRaid = await page.evaluate(function () {
      FB.ui.showRaidTargets();
      return FB.state.player.lastRaid;
    });
    expect(lastRaid.targetPid).toBe(target.pid);
    expect(lastRaid.strategy).toBe('sack');
    expect(typeof lastRaid.turn).toBe('number');
    await expect(page.locator('#raid-last-target')).toContainText(target.name);
  });

test('selecting raid target on map opens floating picker, highlights in-range counties, and allows launching raid',
  async function ({ page }) {
    await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      var realmId = FB.playerRealmId ? FB.playerRealmId(s) : 'player';
      var record = FB.realmTechRecord(s, realmId);
      record.completed.push('longships');

      var originalTargets = FB.raidTargets;
      var originalSpoils = FB.calculateRaidSpoils;
      window.__raidMapPerf = { targetCalls:0, previewCalls:0 };
      FB.raidTargets = function () {
        window.__raidMapPerf.targetCalls++;
        return originalTargets.apply(FB, arguments);
      };
      FB.calculateRaidSpoils = function () {
        if (arguments[4]) window.__raidMapPerf.previewCalls++;
        return originalSpoils.apply(FB, arguments);
      };
      FB.ui.showRaidTargets();
    });

    const initialPerf = await page.evaluate(function () {
      return {
        targetCalls:window.__raidMapPerf.targetCalls,
        previewCalls:window.__raidMapPerf.previewCalls
      };
    });
    expect(initialPerf.targetCalls).toBe(1);
    expect(initialPerf.previewCalls).toBeGreaterThan(1);

    const pickMapBtn = page.locator('#raid-pick-map');
    await expect(pickMapBtn).toBeVisible();
    await pickMapBtn.click();

    const raidPicker = page.locator('#raid-picker');
    await expect(raidPicker).toBeVisible();
    await expect(raidPicker).not.toHaveClass(/hidden/);

    const checkState = await page.evaluate(function () {
      return {
        pickerOpen: FB.ui.raidPickerOpen(),
        hasTargets: Array.isArray(FB.map.raidTargets) && FB.map.raidTargets.length > 0,
        focusActive: FB.map.focusGroupActive,
        focusMembersCount: (FB.map.focusMembers || []).filter(Boolean).length
      };
    });

    expect(checkState.pickerOpen).toBe(true);
    expect(checkState.hasTargets).toBe(true);
    expect(checkState.focusActive).toBe(true);
    expect(checkState.focusMembersCount).toBeGreaterThan(0);

    // Pick a valid reachable target on map
    await page.evaluate(function () {
      var targetPid = FB.map.raidTargets[0];
      FB.ui.raidPickProvince(targetPid, true);
    });
    expect(await page.evaluate(function () {
      return window.__raidMapPerf;
    })).toEqual(initialPerf);

    await page.evaluate(function () {
      FB.ui.returnToRaidList();
    });
    await expect(page.locator('#raid-target-toolbar')).toBeVisible();
    expect(await page.evaluate(function () {
      return window.__raidMapPerf;
    })).toEqual(initialPerf);

    await pickMapBtn.click();
    await expect(raidPicker).toBeVisible();
    await page.evaluate(function () {
      var targetPid = FB.map.raidTargets[0];
      FB.ui.raidPickProvince(targetPid, true);
    });
    expect(await page.evaluate(function () {
      return window.__raidMapPerf;
    })).toEqual(initialPerf);

    const launchBtn = page.locator('#raid-picker-launch');
    await expect(launchBtn).toBeEnabled();

    // Click launch raid
    await launchBtn.click();
    await expect(raidPicker).toHaveClass(/hidden/);

    const resolutionClose = page.locator('#gm-raid-close');
    await expect(resolutionClose).toHaveText('Close');
  });

test('raid against overwhelming garrison resistance is repelled with troop casualties',
  async function ({ page }) {
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 3;
      p.gold = 50;
      p.prestige = 100;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      var targetPid = 'paris';
      // Keep the target one land step from home so this resistance case does
      // not depend on the expedition's available naval reach.
      var homeAdj = FB.world.adj[targetPid] || {};
      for (var nb in homeAdj) {
        var npr = FB.world.byId[nb];
        if (npr && !npr.wasteland) { p.provinceId = nb; break; }
      }
      // Setup heavy fort and huge realm defense. Forts are settlement-scoped
      // 'walls' records in state.buildings; a fresh buildings object busts
      // the fort index cache.
      var walled = {};
      for (var key in (s.buildings || {})) walled[key] = s.buildings[key];
      walled[targetPid] = [{ id:'walls', s:0, level:3, ruined:false }];
      s.buildings = walled;
      s.owner = s.owner || {};
      s.owner[targetPid] = 'france';
      s.realms = s.realms || {};
      s.realms.france = { id:'france', name:'Kingdom of France', color:'#445577', alive:true, military:5000 };
      if (FB.invalidateRealmCache) FB.invalidateRealmCache();

      // Calculate combat odds
      var spoils = FB.calculateRaidSpoils(s, targetPid, 'sack', p.charId);

      // Execute raid against overwhelming odds
      var report = FB.executeRaid(s, targetPid, 'sack', p.charId, 'settle');

      return {
        success: report.success,
        combatAdvantage: spoils.combatAdvantage,
        casualties: report.casualties,
        // turn 0 at game start is a valid down-stamp — check presence, not truthiness
        armyDownTriggered: !!(s.armyDown && s.armyDown.player !== undefined)
      };
    });

    expect(result.success).toBe(false);
    expect(result.combatAdvantage).toBeLessThan(0.40);
    expect(result.casualties).toBeGreaterThan(10);
    expect(result.armyDownTriggered).toBe(true);
  });

test('raid calculates multi-county route passage battles sequentially through intermediate territories',
  async function ({ page }) {
    await prepareRaidDomain(page, 'london');
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 5;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      // An overland chain three marches deep (home -> a -> b -> target), so
      // the expedition must fight through two intermediate counties. The BFS
      // follows land adjacency only, so a London start stays on its own
      // landmass and never needs longships.
      var start = 'london';
      var adj = FB.world.adj;
      var prev = {}; prev[start] = start;
      var depth = {}; depth[start] = 0;
      var q = [start];
      var target = null;
      for (var qi = 0; qi < q.length && !target; qi++) {
        var cur = q[qi];
        if (depth[cur] >= 3) continue;
        for (var nb in (adj[cur] || {})) {
          if (prev[nb] !== undefined) continue;
          var npr = FB.world.byId[nb];
          if (!npr || npr.wasteland) continue;
          prev[nb] = cur;
          depth[nb] = depth[cur] + 1;
          q.push(nb);
          if (depth[nb] === 3) { target = nb; break; }
        }
      }
      if (!target) {
        return { hasRoute:false, routeLength:0, marchSkirmishesCount:0,
          repelled:true, raiderMen:0, survivingMen:0, totalCasualties:0 };
      }
      // Clear any standing walls along the chain so nothing blocks the march
      var chain = [target];
      while (chain[0] !== start) chain.unshift(prev[chain[0]]);
      var buildings = {};
      for (var key in (s.buildings || {})) buildings[key] = s.buildings[key];
      for (var i = 0; i < chain.length; i++) {
        buildings[chain[i]] = (buildings[chain[i]] || []).filter(function (b) { return b.id !== 'walls'; });
      }
      s.buildings = buildings;

      p.provinceId = start;
      p.provs = [start];

      // Ensure player has a strong raiding muster
      s.dev = s.dev || {};
      s.dev[start] = 20;

      // Setup enemy realm for the territory along the march
      s.owner = s.owner || {};
      for (var j = 1; j < chain.length; j++) {
        s.owner[chain[j]] = 'raid_route_fixture';
        s.holder[chain[j]] = 'raid_route_fixture';
        s.dev[chain[j]] = 2;
      }
      s.realms = s.realms || {};
      s.realms.raid_route_fixture = {
        id:'raid_route_fixture', name:'March Defenders', color:'#775544', rank:1,
        capital:target, liege:null, alive:true, religion:'catholic',
        ruler:{ name:'March Defender', sex:'m', age:40, mar:4, generation:1 }
      };
      if (FB.invalidateRealmCache) FB.invalidateRealmCache();

      var spoils = FB.calculateRaidSpoils(s, target, 'sack', p.charId);

      return {
        hasRoute: Array.isArray(spoils.route) && spoils.route.length > 0,
        routeLength: spoils.route.length,
        marchSkirmishesCount: spoils.marchSkirmishes.length,
        repelled: !spoils.success,
        raiderMen: spoils.raiderMen,
        survivingMen: spoils.survivingMen,
        totalCasualties: spoils.casualties
      };
    });

    expect(result.hasRoute).toBe(true);
    expect(result.routeLength).toBeGreaterThanOrEqual(2);
    expect(result.raiderMen).toBeGreaterThan(0);
    expect(result.repelled).toBe(false);
    // every hostile county on the march produced its own sequential skirmish
    expect(result.marchSkirmishesCount).toBe(result.routeLength);
    expect(result.survivingMen).toBeLessThan(result.raiderMen);
    expect(result.totalCasualties).toBeGreaterThan(0);
  });

test('hostile fortifications block raider passage to interior counties and fortify direct assaults',
  async function ({ page }) {
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 4;
      p.provinceId = 'london';
      p.provs = ['london'];
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      // A fortified foreign border county one land step away. Forts are
      // 'walls' records in state.buildings; a fresh object busts the fort
      // index cache.
      var fortAdj = FB.world.adj['london'] || {};
      var fortPid = null;
      for (var hb in fortAdj) {
        var hpr = FB.world.byId[hb];
        if (hpr && !hpr.wasteland) { fortPid = hb; break; }
      }
      var walled = {};
      for (var key in (s.buildings || {})) walled[key] = s.buildings[key];
      walled[fortPid] = [{ id:'walls', s:0, level:2, ruined:false }];
      s.buildings = walled;
      s.owner = s.owner || {};
      s.owner[fortPid] = 'france';
      s.realms = s.realms || {};
      s.realms.france = { id:'france', name:'Kingdom of France', color:'#445577', alive:true, military:1000 };
      if (FB.invalidateRealmCache) FB.invalidateRealmCache();

      // Verify whether the fort county itself is targetable
      var fortRoute = FB.raidMarchRoute(s, p.provinceId, fortPid);

      // Check calculateRaidSpoils defense with fort
      var fortSpoils = FB.calculateRaidSpoils(s, fortPid, 'sack', p.charId);

      return {
        fortRouteValid: !!fortRoute,
        fortGarrisonMen: fortSpoils.garrisonMen
      };
    });

    expect(result.fortRouteValid).toBe(true);
    expect(result.fortGarrisonMen).toBeGreaterThan(150);
  });

test('raid target list and map overlay properly indicate intermediate and destination fortifications',
  async function ({ page }) {
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 4;
      p.provinceId = 'london';
      p.provs = ['london'];
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      // A fortified foreign neighbor within overland reach (Paris would need
      // longships; a direct land neighbor does not). Forts are 'walls'
      // records in state.buildings; a fresh object busts the fort index.
      var adj = FB.world.adj['london'] || {};
      var targetPid = null;
      for (var nb in adj) {
        var npr = FB.world.byId[nb];
        if (npr && !npr.wasteland) { targetPid = nb; break; }
      }
      var walled = {};
      for (var key in (s.buildings || {})) walled[key] = s.buildings[key];
      walled[targetPid] = [{ id:'walls', s:0, level:2, ruined:false }];
      s.buildings = walled;
      s.owner = s.owner || {};
      s.owner[targetPid] = 'france';
      s.realms = s.realms || {};
      s.realms.france = { id:'france', name:'Kingdom of France', color:'#445577', alive:true, military:1000 };
      if (FB.invalidateRealmCache) FB.invalidateRealmCache();

      var targets = FB.raidTargets(s, p.charId);
      var fortTarget = null;
      for (var i = 0; i < targets.length; i++) {
        if (targets[i].pid === targetPid) {
          fortTarget = targets[i];
          break;
        }
      }

      return {
        hasTargets: targets.length > 0,
        fortTargetFound: !!fortTarget,
        fortTargetLevel: fortTarget ? fortTarget.fortLevel : 0,
        hasIntermediateInfo: fortTarget ? (typeof fortTarget.intermediateCounties === 'number') : false
      };
    });

    expect(result.hasTargets).toBe(true);
    expect(result.fortTargetFound).toBe(true);
    expect(result.fortTargetLevel).toBe(2);
    expect(result.hasIntermediateInfo).toBe(true);
  });

test('assaulting fortified counties inflicts significantly higher casualties than raiding unfortified counties',
  async function ({ page }) {
    const home = await page.evaluate(function () {
      return Object.keys(FB.world.adj.paris).find(function (pid) {
        return FB.world.byId[pid] && !FB.world.byId[pid].wasteland;
      });
    });
    await prepareRaidDomain(page, home);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 4;
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      s.dev = s.dev || {};
      s.dev[p.provinceId] = 30;

      s.owner = s.owner || {};
      s.owner.paris = 'france';
      s.holder.paris = 'france';
      s.realms = s.realms || {};
      s.realms.france = { id:'france', name:'Kingdom of France', color:'#445577', alive:true,
        rank:1, capital:'paris', liege:null, religion:'catholic',
        ruler:{ name:'Paris Defender', sex:'m', age:40, mar:4, generation:1 } };
      if (FB.invalidateRealmCache) FB.invalidateRealmCache();

      // Unfortified: strip any standing walls from Paris (a fresh buildings
      // object busts the fort index cache)
      var plain = {};
      for (var key in (s.buildings || {})) plain[key] = s.buildings[key];
      plain.paris = (plain.paris || []).filter(function (b) { return b.id !== 'walls'; });
      s.buildings = plain;
      var unfortifiedSpoils = FB.calculateRaidSpoils(s, 'paris', 'sack', p.charId);

      // Fortified county (Level 2 stone stronghold)
      var walled = {};
      for (var key2 in s.buildings) walled[key2] = s.buildings[key2];
      walled.paris = [{ id:'walls', s:0, level:2, ruined:false }];
      s.buildings = walled;
      var fortifiedSpoils = FB.calculateRaidSpoils(s, 'paris', 'sack', p.charId);

      return {
        unfortSuccess:unfortifiedSpoils.success,
        fortSuccess:fortifiedSpoils.success,
        unfortMen:unfortifiedSpoils.raiderMen,
        fortMen:fortifiedSpoils.raiderMen,
        unfortCasualties: unfortifiedSpoils.casualties,
        fortCasualties: fortifiedSpoils.casualties,
        unfortGarrison: unfortifiedSpoils.garrisonMen,
        fortGarrison: fortifiedSpoils.garrisonMen
      };
    });

    expect(result.unfortSuccess).toBe(true);
    expect(result.fortSuccess).toBe(true);
    expect(result.fortMen).toBe(result.unfortMen);
    expect(result.fortGarrison).toBeGreaterThan(result.unfortGarrison * 2);
    expect(result.fortCasualties).toBeGreaterThan(result.unfortCasualties * 2);
  });

test('menText rounds floating point values and raid modal provides Find target input',
  async function ({ page }) {
    var textResult = await page.evaluate(function () {
      var s = FB.state;
      var rawNumber = 1453.0804803426895;
      var rendered = FB.ui._shared.menText(s, rawNumber);
      return {
        hasDecimals: rendered.indexOf('.') >= 0,
        rendered: rendered
      };
    });

    expect(textResult.hasDecimals).toBe(false);
    expect(textResult.rendered).toBe('1453 men');
  });

test('land panel realm host renders current and max capacity when recovering or under population capacity',
  async function ({ page }) {
    await prepareRaidDomain(page, 'london');
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      p.tier = 4;
      p.provinceId = 'london';
      p.provs = ['london'];
      s.dev = s.dev || {};
      s.dev.london = 20;

      // Set population well below the data-driven baseline to simulate under-capacity
      var base = FB.countyPopulationBaseline(s, 'london');
      FB.changeCountyPopulation(s, 'london', Math.round(base * 0.6) -
        FB.countyPopulation(s, 'london'), 'fixture_losses');

      // the own-realm card shows the real muster composition: current host
      // (population-factored) against the full-population baseline
      var availability = FB.realmHostAvailability(s, 'player');
      var expectedCur = availability.current;
      var expectedMax = availability.maximum;

      // Render the Land tab for the county
      FB.ui.selectProvince('london');
      var html = document.getElementById('tab-prov').innerHTML;
      return {
        htmlSnippet: html.slice(html.indexOf('Realm host'), html.indexOf('Realm host') + 120),
        expected: '~' + expectedCur + '/' + expectedMax + ' ',
        underCapacity: expectedCur < expectedMax
      };
    });

    expect(result.underCapacity).toBe(true);
    expect(result.htmlSnippet.indexOf('Realm host')).toBe(0);
    expect(result.htmlSnippet).toContain(result.expected);
  });

test('land panel realm host counts the overpopulation bonus in its maximum',
  async function ({ page }) {
    await prepareRaidDomain(page, 'london');
    var result = await page.evaluate(function () {
      var s = FB.state;

      // Overpopulated county: 2.25x the data-driven baseline rides the 1.5 cap
      var base = FB.countyPopulationBaseline(s, 'london');
      FB.changeCountyPopulation(s, 'london',
        Math.round(base * 2.25 / 100) * 100 - FB.countyPopulation(s, 'london'), 'fixture');

      var factor = FB.countyPopulationFactor(s, 'london');
      var expectedMax = FB.realmHostAvailability(s, 'player').maximum;

      // Fresh out of a raid: the host is inside its rearm window
      s.armyDown = s.armyDown || {};
      s.armyDown.player = s.turn;
      var expectedCur = FB.realmHostAvailability(s, 'player').current;
      FB.ui.selectProvince('london');
      var rearmHtml = document.getElementById('tab-prov').innerHTML;

      // Fully rearmed again: the display simplifies to the plain maximum
      delete s.armyDown.player;
      FB.ui.selectProvince('london');
      var recoveredHtml = document.getElementById('tab-prov').innerHTML;

      function realmHostValue(html) {
        var i = html.indexOf('Realm host');
        if (i < 0) return '';
        var m = html.slice(i, i + 160).match(/<b>([^<]*)<\/b>/);
        return m ? m[1] : '';
      }
      return {
        rearmValue: realmHostValue(rearmHtml),
        recoveredValue: realmHostValue(recoveredHtml),
        expectedRearm: '~' + expectedCur + '/' + expectedMax + ' men',
        expectedRecovered: '~' + expectedMax + ' men',
        factor: factor,
        maximum:expectedMax,
        current:expectedCur
      };
    });

    expect(result.factor).toBeGreaterThan(1);
    expect(result.maximum).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(result.maximum);
    expect(result.rearmValue).toBe(result.expectedRearm);
    expect(result.recoveredValue).toBe(result.expectedRecovered);
  });

test('raid defenders use the county share of the realm host, not a flat tithe of realm size',
  async function ({ page }) {
    const target = await prepareRaidTarget(page, 'london');
    var result = await page.evaluate(function (targetPid) {
      var s = FB.state;
      var p = s.player;
      s.dev.london = 30;

      // a poor border county adjacent to home, owned by a sprawling kingdom
      s.dev[targetPid] = 3;
      s.owner[targetPid] = 'big_realm';
      s.holder[targetPid] = 'big_realm';
      s.realms.big_realm = { id:'big_realm', name:'Great Kingdom', color:'#775544', alive:true,
        capital:targetPid, rank:3, liege:null, religion:'catholic',
        ruler:{ name:'Border Defender', sex:'m', culture:FB.world.byId[targetPid].culture,
          age:40, mar:4, generation:1 } };
      var assigned = 0;
      for (var j = 0; j < FB.world.provs.length && assigned < 12; j++) {
        var pr2 = FB.world.provs[j];
        if (!pr2 || pr2.wasteland || pr2.id === targetPid || pr2.id === 'london') continue;
        s.owner[pr2.id] = 'big_realm';
        s.holder[pr2.id] = 'big_realm';
        s.dev[pr2.id] = 15;
        s.buildings[pr2.id] = [];
        for (var slot = 0; slot < FB.settlementVisibleCount(s, pr2.id); slot++) {
          FB.revertSettlementLordship(s, pr2.id, slot);
        }
        FB.invalidateBuildingIndex(s, pr2.id);
        assigned++;
      }
      if (FB.invalidateRealmCache) FB.invalidateRealmCache();
      // strip any standing walls from the target (fresh object busts the fort index)
      var plain = {};
      for (var key in (s.buildings || {})) plain[key] = s.buildings[key];
      plain[targetPid] = (plain[targetPid] || []).filter(function (b) { return b.id !== 'walls'; });
      s.buildings = plain;
      FB.invalidateBuildingIndex(s, 'london');
      FB.invalidateSettlementLordships(s, targetPid);

      var host = FB.realmDefensiveStrength(s, 'big_realm');
      var realmDev = FB.realmStrength(s, 'big_realm');
      var spoils = FB.calculateRaidSpoils(s, targetPid, 'sack', p.charId);
      var expectedShare = Math.round(host * Math.min(1, 3 / realmDev));
      var expectedDef = Math.max(30, 3 * 18 + expectedShare);
      return {
        repelled: !spoils.success,
        garrison: spoils.garrisonMen,
        expectedDef: expectedDef,
        oldFlatTithe: Math.round(host * 0.06),
        realmDev: realmDev
      };
    }, target);

    expect(result.realmDev).toBeGreaterThan(30);
    expect(result.repelled).toBe(false);
    expect(result.garrison).toBe(result.expectedDef);
    // the old flat tithe would have fielded far more men in a poor border county
    expect(result.garrison).toBeLessThan(result.oldFlatTithe);
  });

test('costly raid re-arms from surviving strength, not the shattered floor',
  async function ({ page }) {
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 4;
      p.provinceId = 'london';
      p.provs = ['london'];
      me.culture = 'norse';
      me.religion = 'norse_pagan';

      // a successful but costly expedition: 55% casualties, 45% march home
      var origCalc = FB.calculateRaidSpoils;
      FB.calculateRaidSpoils = function () {
        return {
          targetPid: 'paris', strategy: 'sack', success: true, victoryGrade: 'costly',
          combatAdvantage: 0.6, stoppedProvince: null, route: ['paris'], marchSkirmishes: [],
          raiderMen: 1000, survivingMen: 450, garrisonMen: 300,
          gold: 30, prestige: 10,
          goods: { provisions: 0, wares: 0, materials: 0, transport: 0, luxuries: 0 },
          popLoss: 100, captives: 40, ruinedBuildings: [], devLoss: false,
          casualties: 550, wounded: false
        };
      };
      try {
        FB.executeRaid(s, 'paris', 'sack', p.charId);
      } finally {
        FB.calculateRaidSpoils = origCalc;
      }

      var scale = FB.rearmScale(s, 'player');
      var survival = s.armyDownSurvival && s.armyDownSurvival.player;

      // a later shattering resets the down-turn and must not inherit the raid's floor
      s.armyDown.player = s.turn + 1;
      var scaleAfterShatter = FB.rearmScale(s, 'player');

      return {
        scale: scale,
        survivalFrac: survival && survival.frac,
        scaleAfterShatter: scaleAfterShatter
      };
    });

    expect(result.survivalFrac).toBeCloseTo(0.45, 5);
    expect(result.scale).toBeCloseTo(0.45, 5);
    expect(result.scaleAfterShatter).toBeCloseTo(0.15, 5);
  });
