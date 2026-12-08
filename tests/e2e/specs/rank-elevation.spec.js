'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js',
  'data/events_agency.js',
  'data/events_artifacts.js',
  'data/events_common.js',
  'data/events_council.js',
  'data/events_intrigue.js',
  'data/events_lifepaths.js',
  'data/events_noble.js',
  'data/events_parliament.js',
  'data/events_paths.js',
  'data/events_peasant.js',
  'data/events_politics.js',
  'data/events_settlements.js',
  'data/events_tournament.js',
  'data/events_travel.js',
  'data/events_tutorial.js',
  'data/events_war.js',
  'data/events_world.js',
  'data/map_data.js',
  'css/style.css',
  'js/actions.js', 'js/lordships.js', 'js/population.js', 'js/technology.js',
  'js/rise_paths.js', 'js/station.js', 'js/progression.js',
  'js/events.js',
  'js/main.js',
  'js/model.js',
  'js/world.js',
  'js/ui_modals.js',
  'js/ui_panels.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    // These cases test the ordinary ranks: a Frankish household has no rise path in 867.
    FB.state.chars[FB.state.player.charId].culture = 'frankish';
    FB.state.dev[FB.state.player.provinceId] = 8;
    FB.rememberSettlementSites(FB.state, FB.state.player.provinceId);
  });
});

test('first-generation Freeholder review explains the generation gate and cannot charge', async function ({ page }) {
  await page.evaluate(function () {
    const s = FB.state, p = s.player;
    p.gold = 10000; p.prestige = 1000; p.travel = null;
    p.landPlots = []; p.landPlotMigration = 1;
    for (let i = 0; i < FBDATA.balance.manorPlotRequirement; i++) {
      p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    }
    window.generationGateBefore = JSON.stringify([p.gold, p.prestige, s.turn]);
    FB.runInstant(s, 'declare_manor');
  });
  const sheet = page.locator('[data-rank-elevation-sheet="manor"]');
  await expect(sheet).toContainText('later generation');
  await expect(page.locator('#rank-elevation-confirm')).toHaveAttribute('aria-disabled', 'true');
  await page.locator('#rank-elevation-confirm').focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(function () {
    const s = FB.state, p = s.player;
    return p.tier === 1 && window.generationGateBefore === JSON.stringify([p.gold, p.prestige, s.turn]);
  })).toBe(true);
});

test('manor review lists every requirement as met or not met', async function ({ page }) {
  await page.evaluate(function () {
    const s = FB.state, p = s.player;
    p.tier = 1; p.freeholderGeneration = 0; p.travel = null;
    p.gold = FBDATA.balance.rankElevationGoldByTier[2];
    // Enough to pay the 100 prestige cost, short of the qualifying threshold.
    p.prestige = FBDATA.balance.manorPrestige - 1;
    p.landPlots = []; p.landPlotMigration = 1;
    for (let i = 0; i < FBDATA.balance.manorPlotRequirement; i++) {
      p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    }
    FB.ui.showRankElevation('manor');
  });
  const rows = page.locator('[data-rank-requirement]');
  await expect(rows).toHaveCount(6);
  for (const id of ['generation', 'adult', 'home', 'plots', 'gold']) {
    await expect(page.locator('[data-rank-requirement="' + id + '"]'))
      .toHaveAttribute('data-met', 'true');
  }
  const prestige = page.locator('[data-rank-requirement="prestige"]');
  await expect(prestige).toHaveAttribute('data-met', 'false');
  await expect(prestige).toContainText('At least 150 prestige (now 149)');
  await expect(prestige).toContainText('Not met');
  await expect(page.locator('#rank-elevation-confirm')).toHaveAttribute('aria-disabled', 'true');

  // Several unmet conditions are all shown at once, not only the first.
  await page.evaluate(function () {
    const p = FB.state.player;
    p.gold = 0;
    p.landPlots.pop();
    FB.ui.showRankElevation('manor');
  });
  for (const id of ['plots', 'prestige', 'gold']) {
    await expect(page.locator('[data-rank-requirement="' + id + '"]'))
      .toHaveAttribute('data-met', 'false');
  }
});

test('per-rung prices and multi-rank claims use the complete crossed cost',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const rows = [];
      for (let tier = 2; tier <= 7; tier++) {
        rows.push(FB.rankElevationCost(s, tier - 1, tier));
      }
      return {
        rows:rows,
        countToKing:FB.rankElevationCost(s, 4, 6),
        countToEmperor:FB.rankElevationCost(s, 4, 7),
        emperorToEmperor:FB.rankElevationCost(s, 7, 7)
      };
    });

    expect(result.rows).toEqual([
      { gold:200, prestige:100, piety:0 },
      { gold:500, prestige:250, piety:0 },
      { gold:800, prestige:400, piety:0 },
      { gold:1500, prestige:600, piety:0 },
      { gold:3000, prestige:1000, piety:300 },
      { gold:6000, prestige:1500, piety:600 }
    ]);
    expect(result.countToKing).toEqual({
      gold:4500, prestige:1600, piety:300
    });
    expect(result.countToEmperor).toEqual({
      gold:10500, prestige:3100, piety:900
    });
    expect(result.emperorToEmperor).toEqual({ gold:0, prestige:0, piety:0 });
  });

test('a household without a rise path keeps the ordinary quote and context fields',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      p.tier = 1; p.travel = null;
      const before = JSON.stringify(s), rng = FB.getRngState();
      const status = FB.rankElevationStatus(s, null, { route:'manor' });
      const ctx = FB.rankElevationContext(s, status);
      return { path:FB.risePaths.idFor(s, s.chars[p.charId]), step:FB.risePaths.step(s),
        pure:before === JSON.stringify(s) && rng === FB.getRngState(),
        standing:FB.standingElevationStatus(s), landless:FB.landlessCountyRoute(s),
        route:FB.station.promotion(p, s), status:Object.keys(status), ctx:Object.keys(ctx) };
    });
    expect(result.path).toBeNull();
    expect(result.step).toBeNull();
    expect(result.pure).toBe(true);
    expect(result.standing).toBeNull();
    expect(result.landless).toBe(false);
    expect(result.route).toEqual({ route:'manor', next:2 });
    expect(result.status).toEqual(['visible', 'eligible', 'ready', 'reason', 'route', 'fromTier', 'targetTier',
      'region', 'titleData', 'cost', 'site', 'settlementGrant', 'liegeId', 'grantorId']);
    expect(result.ctx).not.toContain('riseRoute');
  });

test('opening a rank review is free and confirmation spends the day and cost',
  async function ({ page }) {
    const setup = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      const requirement = FBDATA.balance.manorPlotRequirement;
      p.tier = 1;
      p.freeholderGeneration = 0; // This price/confirmation case uses an established freehold.
      p.gold = 200;
      p.prestige = FBDATA.balance.manorPrestige;
      p.piety = 0;
      p.manor = null;
      p.landPlots = [];
      p.landPlotMigration = 1;
      for (let i = 0; i < requirement; i++) {
        p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
      }
      s.eventQueue = [];
      const before = {
        turn:s.turn, gold:p.gold, prestige:p.prestige, piety:p.piety,
        tier:p.tier
      };
      const status = FB.rankElevationStatus(s, null, { route:'manor' });
      FB.runInstant(s, 'declare_manor');
      return {
        before:before,
        targetTitle:FB.renderTitleSnapshot(status.titleData),
        afterOpen:{
          turn:s.turn, gold:p.gold, prestige:p.prestige, piety:p.piety,
          tier:p.tier, manor:p.manor
        },
        modalOpen:!document.getElementById('genmodal').classList.contains('hidden')
      };
    });

    expect(setup.afterOpen).toEqual({
      turn:setup.before.turn,
      gold:setup.before.gold,
      prestige:setup.before.prestige,
      piety:setup.before.piety,
      tier:1,
      manor:null
    });
    expect(setup.modalOpen).toBe(true);
    await expect(page.locator('[data-rank-transition]')).toContainText(
      'Freeholder');
    await expect(page.locator('[data-rank-transition]')).toContainText(
      setup.targetTitle);
    await expect(page.locator('[data-rank-elevation-sheet]')).toContainText(
      'Benefits');
    await expect(page.locator('#rank-elevation-confirm'))
      .not.toHaveAttribute('aria-disabled', 'true');

    await page.locator('#rank-elevation-confirm').click();
    const result = await page.evaluate(function () {
      const s = FB.state;
      return {
        turn:s.turn,
        gold:s.player.gold,
        prestige:s.player.prestige,
        piety:s.player.piety,
        tier:s.player.tier,
        manor:s.player.manor
      };
    });
    expect(result).toEqual({
      turn:setup.before.turn + 1,
      gold:0,
      prestige:setup.before.prestige - 100,
      piety:0,
      tier:2,
      manor:{ provinceId:expect.any(String), settlement:0 }
    });
  });

test('rank launchers defer every eligibility scan until their sheet opens',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      FB.setPlayerTier(s, 0, { tenureFormationReason:'rank_change' });
      FB.ensureSerfTenure(s, 'rank_launcher_test');
      const originalRankStatus = FB.rankElevationStatus;
      const originalPetitionStatus = FB.freedomPetitionStatus;
      const originalPurchaseStatus = FB.freedomPurchaseStatus;
      const originalPurchaseQuote = FB.freedomPurchaseQuote;
      const calls = { rank:0, petition:0, purchase:0, quote:0 };
      FB.rankElevationStatus = function () {
        calls.rank++;
        return originalRankStatus.apply(FB, arguments);
      };
      FB.freedomPetitionStatus = function () {
        calls.petition++;
        return originalPetitionStatus.apply(FB, arguments);
      };
      FB.freedomPurchaseStatus = function () {
        calls.purchase++;
        return originalPurchaseStatus.apply(FB, arguments);
      };
      FB.freedomPurchaseQuote = function () {
        calls.quote++;
        return originalPurchaseQuote.apply(FB, arguments);
      };
      const ranks = [
        { tier:0, ids:['review_serf_tenure'] },
        { tier:1, ids:['declare_manor'] },
        { tier:2, ids:['petition_barony'] },
        { tier:3, ids:['petition_liege'] },
        { tier:4, ids:['claim_higher_title'] }
      ];
      const launcherStatuses = [];
      const travelLaunchers = [];
      for (let i = 0; i < ranks.length; i++) {
        p.tier = ranks[i].tier;
        for (let j = 0; j < ranks[i].ids.length; j++) {
          const status = FB.instantStatus(s, ranks[i].ids[j]);
          launcherStatuses.push({
            id:ranks[i].ids[j], shown:status.shown, can:status.can,
            desc:status.action.desc(s)
          });
        }
      }
      p.travel = { phase:'outbound' };
      for (let i = 0; i < ranks.length; i++) {
        p.tier = ranks[i].tier;
        const listed = FB.listInstants(s, { deferEligibility:true }).map(
          function (item) { return item.a.id; });
        for (let j = 0; j < ranks[i].ids.length; j++) {
          travelLaunchers.push(listed.indexOf(ranks[i].ids[j]) >= 0);
        }
      }
      p.travel = null;
      const beforeOpen = {
        rank:calls.rank, petition:calls.petition,
        purchase:calls.purchase, quote:calls.quote
      };
      p.tier = 4;
      FB.runInstant(s, 'claim_higher_title');
      const afterOpen = {
        rank:calls.rank, petition:calls.petition,
        purchase:calls.purchase, quote:calls.quote
      };
      FB.rankElevationStatus = originalRankStatus;
      FB.freedomPetitionStatus = originalPetitionStatus;
      FB.freedomPurchaseStatus = originalPurchaseStatus;
      FB.freedomPurchaseQuote = originalPurchaseQuote;
      return {
        launcherStatuses:launcherStatuses,
        travelLaunchers:travelLaunchers,
        beforeOpen:beforeOpen,
        afterOpen:afterOpen,
        sheet:!!document.querySelector('[data-rank-elevation-sheet="higher"]')
      };
    });

    expect(result.launcherStatuses).toEqual([
      { id:'review_serf_tenure', shown:true, can:true,
        desc:'Review your station, home, current lord, and lawful routes to freedom.' },
      { id:'declare_manor', shown:true, can:true,
        desc:'Review recognition from Freeholder to Gentry.' },
      { id:'petition_barony', shown:true, can:true,
        desc:'Review a petition from Gentry to Baron.' },
      { id:'petition_liege', shown:true, can:true,
        desc:'Review a petition from Baron to Count.' },
      { id:'claim_higher_title', shown:true, can:true,
        desc:'Review the next supported noble dignity.' }
    ]);
    expect(result.beforeOpen).toEqual({
      rank:0, petition:0, purchase:0, quote:0
    });
    expect(result.travelLaunchers).toEqual([
      true, true, true, true, true
    ]);
    expect(result.afterOpen.rank).toBeGreaterThan(0);
    expect(result.afterOpen.petition).toBe(0);
    expect(result.afterOpen.purchase).toBe(0);
    expect(result.afterOpen.quote).toBe(0);
    expect(result.sheet).toBe(true);
  });

test('an active title lapse wakes hierarchy repair only at its deadline',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      const original = FB.checkTierPromotions;
      const since = s.turn;
      let calls = 0;
      p.tier = 5;
      p.titleLapse = { tier:5, since:since };
      FB.checkTierPromotions = function () { calls++; };
      FB.game.afterEvents({ forcePromotionCheck:true, deferUi:true });
      const initial = calls;
      for (let day = 1; day <= 20; day++) {
        s.turn = since + day;
        FB.game.afterEvents({ deferUi:true });
      }
      const betweenDeadlines = calls;
      s.turn = since + (FBDATA.balance.titleLapseWarnDays || 180);
      FB.game.afterEvents({ deferUi:true });
      const onDeadline = calls;
      p.titleLapse.warned = 1;
      s.turn++;
      FB.game.afterEvents({ deferUi:true });
      const afterWarning = calls;
      s.turn = since + (FBDATA.balance.titleLapseDemoteDays || 540);
      FB.game.afterEvents({ deferUi:true });
      const onDemotionDeadline = calls;
      FB.checkTierPromotions = original;
      delete p.titleLapse;
      return {
        initial:initial,
        betweenDeadlines:betweenDeadlines,
        onDeadline:onDeadline,
        afterWarning:afterWarning,
        onDemotionDeadline:onDemotionDeadline
      };
    });

    expect(result).toEqual({
      initial:1,
      betweenDeadlines:1,
      onDeadline:2,
      afterWarning:2,
      onDemotionDeadline:3
    });
  });

test('a stale or unaffordable offer cannot partially charge the household',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      const requirement = FBDATA.balance.manorPlotRequirement;
      p.tier = 1;
      p.freeholderGeneration = 0;
      p.gold = 200;
      p.prestige = FBDATA.balance.manorPrestige;
      p.piety = 0;
      p.manor = null;
      p.landPlots = [];
      p.landPlotMigration = 1;
      for (let i = 0; i < requirement; i++) {
        p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
      }
      s.eventQueue = [];
      const offer = FB.queueRankElevationOffer(s, 'manor');
      const event = FB.eventById('rank_elevation_offer');
      p.gold = 199;
      const status = FB.eventOptionStatus(
        s, event, event.options[0], offer.ctx);
      const before = {
        gold:p.gold, prestige:p.prestige, piety:p.piety, tier:p.tier,
        manor:p.manor
      };
      const rejected = FB.resolveEventOption(
        s, event, event.options[0], offer.ctx);
      const withdrew = !!FB.resolveEventOption(
        s, event, event.options[1], offer.ctx);
      return {
        visible:status.visible,
        ready:status.ready,
        reason:status.reason,
        rejected:rejected === false,
        withdrew:withdrew,
        before:before,
        after:{
          gold:p.gold, prestige:p.prestige, piety:p.piety, tier:p.tier,
          manor:p.manor
        }
      };
    });

    expect(result.visible).toBe(true);
    expect(result.ready).toBe(false);
    expect(result.reason).toContain('200');
    expect(result.rejected).toBe(true);
    expect(result.withdrew).toBe(true);
    expect(result.after).toEqual(result.before);
  });

test('Governance opens a concise rank review with a focusable blocked confirm',
  async function ({ page }) {
    const setup = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      let duchyId = null;
      for (const did in FBDATA.duchies) {
        if (FB.duchyCounties(did).length === 2) {
          duchyId = did;
          break;
        }
      }
      const counties = FB.duchyCounties(duchyId);
      p.tier = 4;
      p.liege = null;
      p.provinceId = counties[0];
      p.provs = counties.slice();
      p.gold = 0;
      p.prestige = 0;
      p.piety = 0;
      for (let i = 0; i < counties.length; i++) {
        s.owner[counties[i]] = 'player';
        s.holder[counties[i]] = 'player';
      }
      FB.foundPlayerRealm(s);
      s.realms.player.liege = null;
      FB.invalidateRealmCache();
      const status = FB.rankElevationStatus(s);
      const originalRankStatus = FB.rankElevationStatus;
      let governanceRankChecks = 0;
      FB.rankElevationStatus = function () {
        governanceRankChecks++;
        return originalRankStatus.apply(FB, arguments);
      };
      FB.ui.showGovernance('domain');
      FB.rankElevationStatus = originalRankStatus;
      return {
        eligible:status.eligible,
        costText:FB.T('{money:gold}', { gold:status.cost.gold }) + ' · ' +
          FB.T('{prestige} prestige', { prestige:status.cost.prestige }),
        reason:status.reason,
        governanceRankChecks:governanceRankChecks
      };
    });

    expect(setup.eligible).toBe(true);
    expect(setup.governanceRankChecks).toBe(0);
    const button = page.locator(
      '#governance-domain [data-governance-action="claim_higher_title"]');
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(button).toContainText('Review higher dignity');
    await button.click();

    const sheet = page.locator('[data-rank-elevation-sheet="higher"]');
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText(setup.costText);
    await expect(sheet).toContainText('Benefits');
    await expect(sheet).toContainText(setup.reason);
    await expect(page.locator('#rank-elevation-confirm'))
      .toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#rank-elevation-confirm'))
      .toHaveAttribute('aria-describedby', 'rank-elevation-confirm-details');
    await expect(page.locator('#genmodal .gm-footer .btn').nth(0))
      .toHaveText('Back');
    await expect(page.locator('#genmodal .gm-footer .btn').nth(1))
      .toHaveText('Close');
    await expect(page.locator('.modal-body-actions #rank-elevation-confirm')).toBeVisible();
    const heading = page.getByRole('heading', {
      name:'Rank elevation', exact:true
    });
    await heading.hover();
    await expect(page.locator('#tooltip')).toContainText(
      'Eligibility is calculated when this sheet opens');
    await expect(page.locator('#rank-elevation-guide')).toHaveAttribute(
      'data-modal-guide', 'roles');

    await page.setViewportSize({ width:390, height:700 });
    const titleInfo = page.locator('.modal-title-info');
    await expect(titleInfo).toBeVisible();
    await titleInfo.click();
    await expect(page.locator('#gm-title-details')).toBeVisible();
    await expect(page.locator('#gm-title-details')).toContainText(
      'Opening or closing it spends no day or resources');
  });

test('restoring a lost dignity pays the full rung again',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      let duchyId = null;
      for (const did in FBDATA.duchies) {
        if (FB.duchyCounties(did).length === 2) {
          duchyId = did;
          break;
        }
      }
      const counties = FB.duchyCounties(duchyId);
      p.tier = 4;
      p.liege = null;
      p.provinceId = counties[0];
      p.provs = counties.slice();
      for (let i = 0; i < counties.length; i++) {
        s.owner[counties[i]] = 'player';
        s.holder[counties[i]] = 'player';
      }
      FB.foundPlayerRealm(s);
      s.realms.player.liege = null;
      FB.invalidateRealmCache();

      p.gold = 1500;
      p.prestige = 600;
      p.piety = 0;
      const first = FB.queueRankElevationOffer(s, 'higher');
      const firstClaim = !!first && FB.claimRankElevation(s, first.ctx);
      const firstAfter = {
        tier:p.tier, gold:p.gold, prestige:p.prestige, piety:p.piety
      };

      FB.setPlayerTier(s, 4, { attachLiege:false });
      FB.foundPlayerRealm(s);
      p.gold = 1500;
      p.prestige = 600;
      const restoredStatus = FB.rankElevationStatus(s);
      const second = FB.queueRankElevationOffer(s, 'higher');
      const secondClaim = !!second && FB.claimRankElevation(s, second.ctx);
      return {
        firstClaim:firstClaim,
        firstAfter:firstAfter,
        restoredCost:restoredStatus.cost,
        secondClaim:secondClaim,
        secondAfter:{
          tier:p.tier, gold:p.gold, prestige:p.prestige, piety:p.piety
        }
      };
    });

    expect(result).toEqual({
      firstClaim:true,
      firstAfter:{ tier:5, gold:0, prestige:0, piety:0 },
      restoredCost:{ gold:1500, prestige:600, piety:0 },
      secondClaim:true,
      secondAfter:{ tier:5, gold:0, prestige:0, piety:0 }
    });
  });

test('barony review separates all eligibility requirements from the price even when blocked',
  async function ({ page }) {
    await page.evaluate(function () {
      const s = FB.state, p = s.player;
      p.tier = 2;
      p.lineDepth = 1;
      p.gentryGeneration = 1;
      p.gold = 500;
      p.prestige = 250;
      const lord = FB.getRole(s, 'lord', true);
      FB.adjustStanding(s, { kind:'character', id:lord.id },
        0 - FB.standingOf(s, { kind:'character', id:lord.id }),
        'test:barony_requirements');
      FB.runInstant(s, 'petition_barony');
    });
    const sheet = page.locator('[data-rank-elevation-sheet="barony"]');
    await expect(sheet).toContainText(
      'An established gentle house, at least 400 prestige, and at least 60 Standing with your lord.');
    await expect(sheet).toContainText('Cost if granted');
    await expect(sheet).toContainText('250 prestige');
    await expect(page.locator('#rank-elevation-confirm'))
      .toHaveAttribute('aria-disabled', 'true');

    await expect(sheet.locator('[data-rank-elevation-status]')).toBeVisible();
    await page.locator('#rank-elevation-cancel').click();
    await page.evaluate(function () {
      const s = FB.state, p = s.player;
      // Use the established-house scenario baseline. Raising the saved
      // depth alone cannot turn the founding character into a descendant.
      p.gentryGeneration = 0;
      p.prestige = 400;
      const lord = FB.getRole(s, 'lord', true);
      FB.adjustStanding(s, { kind:'character', id:lord.id },
        60 - FB.standingOf(s, { kind:'character', id:lord.id }),
        'test:barony_requirements_ready');
      FB.runInstant(s, 'petition_barony');
    });
    await expect(sheet).toContainText(
      'An established gentle house, at least 400 prestige, and at least 60 Standing with your lord.');
    await expect(sheet).toContainText('Cost if granted');
    await expect(sheet).toContainText('250 prestige');
    await expect(page.locator('#rank-elevation-confirm'))
      .not.toHaveAttribute('aria-disabled', 'true');
    await expect(sheet.locator('[data-rank-elevation-status]')).toHaveCount(0);
    await expect(sheet).not.toContainText('Ready to confirm.');
  });

test('an accepted petitioned barony charges its rank resources',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      p.tier = 2;
      p.lineDepth = Math.max(1, p.lineDepth || 1);
      p.gentryGeneration = p.lineDepth - 1;
      p.gold = 500;
      p.prestige = 400;
      p.piety = 0;
      p.liegeGrants = 0;
      const lord = FB.getRole(s, 'lord', true);
      FB.adjustStanding(s, { kind:'character', id:lord.id },
        100 - FB.standingOf(s, { kind:'character', id:lord.id }),
        'test:rank_elevation');
      const offer = FB.queueRankElevationOffer(s, 'barony');
      const claimed = !!offer && FB.claimRankElevation(s, offer.ctx);
      return {
        claimed:claimed,
        tier:p.tier,
        gold:p.gold,
        prestige:p.prestige,
        piety:p.piety,
        grants:p.liegeGrants
      };
    });

    expect(result).toEqual({
      claimed:true,
      tier:3,
      gold:0,
      prestige:150,
      piety:0,
      grants:1
    });
  });

test('a refused barony petition keeps its investiture and starts its cooldown',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      p.tier = 2;
      p.lineDepth = Math.max(1, p.lineDepth || 1);
      p.gentryGeneration = p.lineDepth - 1;
      p.gold = 500;
      p.prestige = 400;
      p.piety = 0;
      const lord = FB.getRole(s, 'lord', true);
      FB.adjustStanding(s, { kind:'character', id:lord.id },
        100 - FB.standingOf(s, { kind:'character', id:lord.id }),
        'test:rank_elevation_refusal');
      const standingBefore = FB.standingOf(s, {
        kind:'character', id:lord.id
      });
      const chance = FB.chance;
      FB.chance = function () { return false; };
      const attempt = FB.attemptRankElevation(s, 'barony');
      FB.chance = chance;
      const afterStatus = FB.rankElevationStatus(
        s, null, { route:'barony' });
      const launcherAfter = FB.instantStatus(s, 'petition_barony');
      const refusedTurn = p.cooldowns.petition_barony;
      const waits = [1, 359, 360].map(function (days) {
        p.cooldowns.petition_barony = s.turn - days;
        return FB.rankElevationStatus(s, null, { route:'barony' }).reason;
      });
      p.cooldowns.petition_barony = refusedTurn;
      return {
        waits:waits,
        attempted:attempt.attempted,
        claimed:attempt.claimed,
        tier:p.tier,
        gold:p.gold,
        prestige:p.prestige,
        standingLoss:standingBefore - FB.standingOf(s, {
          kind:'character', id:lord.id
        }),
        cooldown:p.cooldowns.petition_barony,
        turn:s.turn,
        readyAfter:afterStatus.ready,
        reasonAfter:afterStatus.reason,
        launcherAfter:launcherAfter.shown && launcherAfter.can,
        queue:(s.eventQueue || []).map(function (item) { return item.id; })
      };
    });

    expect(result).toEqual({
      waits:['You may try again in 359 days.', 'You may try again in 1 days.', ''],
      attempted:true,
      claimed:false,
      tier:2,
      gold:500,
      prestige:400,
      standingLoss:5,
      cooldown:result.turn,
      turn:result.turn,
      readyAfter:false,
      reasonAfter:'You may try again in 360 days.',
      launcherAfter:true,
      queue:expect.arrayContaining(['rank_elevation_refused'])
    });
  });

test('legacy event promotions are retired and inheritance cannot bypass rank review',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const p = s.player;
      const retired = [
        'knighted', 'made_abbot', 'made_qadi', 'chief_qadi',
        'grant_of_barony'
      ];
      const directTierEvents = [];
      function hasTierEffect(option) {
        const effects = [option.effects,
          option.success && option.success.effects,
          option.failure && option.failure.effects];
        return effects.some(function (fx) {
          return !!(fx && (fx.tierSet !== undefined || fx.tierUp));
        });
      }
      FBDATA.events.forEach(function (event) {
        if ((event.options || []).some(hasTierEffect)) {
          directTierEvents.push(event.id);
        }
      });
      p.tier = 1;
      p.gold = 100;
      const beforeGold = p.gold;
      FB.fns.claim_won(s, { lateName:'a noble spouse', lateStation:4 });
      const independenceOffer = FB.eventById('independence_offer');
      return {
        retired:retired.filter(function (id) { return !!FB.eventById(id); }),
        directTierEvents:directTierEvents.sort(),
        independenceOfferTierMin:independenceOffer.trigger.tierMin,
        tierAfterInheritance:p.tier,
        inheritancePaid:p.gold > beforeGold
      };
    });

    expect(result).toEqual({
      retired:[],
      directTierEvents:[],
      independenceOfferTierMin:4,
      tierAfterInheritance:1,
      inheritancePaid:true
    });
  });


test('accepting a higher dignity shows Baron investiture immediately, exactly once', async function ({ page }) {
  await page.evaluate(function () {
    const s = FB.state, p = s.player;
    FB.game.setPaused(true);
    FB.game.uiPrefs.autoResumeAfterEvents = false;
    FB.game.auto.all = false;
    FB.game.auto.major = false;
    p.tier = 2;
    p.lineDepth = Math.max(1, p.lineDepth || 1);
    p.gentryGeneration = p.lineDepth - 1;
    p.gold = 500;
    p.prestige = 400;
    p.piety = 0;
    p.liegeGrants = 0;
    const lord = FB.getRole(s, 'lord', true);
    FB.adjustStanding(s, { kind:'character', id:lord.id },
      100 - FB.standingOf(s, { kind:'character', id:lord.id }), 'test:rank_result');
    s.eventQueue = [];
    const offer = FB.queueRankElevationOffer(s, 'barony');
    s.eventQueue = [];
    FB.ui.runEvents([offer]);
  });
  await expect.poll(function () { return page.evaluate(function () { return FB.ui.eventInputGuarded(); }); }).toBe(false);
  await page.locator('#ev-options .evopt').first().click();
  await expect(page.locator('#ev-title')).toHaveText('Investiture Complete');
  const granted = await page.evaluate(function () {
    return { tier:FB.state.player.tier, gold:FB.state.player.gold,
      queued:FB.state.eventQueue.filter(function (item) { return item.id === 'rank_elevation_result'; }).length };
  });
  expect(granted).toEqual({ tier:3, gold:0, queued:0 });
  await expect.poll(function () { return page.evaluate(function () { return FB.ui.eventInputGuarded(); }); }).toBe(false);
  await page.locator('#ev-options .evopt').first().click();
  await expect(page.locator('#eventmodal')).toBeHidden();
  expect(await page.evaluate(function () { return FB.state.player.gold; })).toBe(0);
});
