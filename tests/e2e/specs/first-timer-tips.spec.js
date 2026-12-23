'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/main.js',
  'js/events.js',
  'js/model.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'js/ui_topbar.js',
  'js/save.js',
  'data/map_data.js',
  'data/economy.js',
  'data/actions.js',
  'data/events_peasant.js',
  'data/events_common.js',
  'js/actions.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const {
  START_CODE, startDeterministicGame, unlockStartTier
} = require('../support/game/start');
const { openMenu, waitForUiRefresh } = require('../support/game/ui');

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
});

async function startFirstCampaign(page) {
  await unlockStartTier(page, 1);
  await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(START_CODE);
  await page.getByRole('button', { name:/Use this seed/ }).click();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#game:not(.hidden)')).toBeVisible();
}

/* Lowers the protagonist's shown health by two and lets the top bar see it. */
async function loseHealth(page) {
  await page.evaluate(function () {
    const me = FB.state.chars[FB.state.player.charId];
    me.health = Math.max(1, Math.round(me.health) - 2);
    FB.ui.refresh();
  });
  await waitForUiRefresh(page);
}

async function finishFirstDeedLesson(page) {
  const deed = page.locator('.coachmark', { hasText:'as your first deed' });
  await expect(deed).toBeVisible();
  await expect(page.locator('#tab-actions [data-action-id="go_to_town"]'))
    .toHaveClass(/coachmark-lit/);
  await deed.getByRole('button', { name:'Got it', exact:true }).click();
}

async function finishOpeningMapTour(page) {
  const map = page.locator('.coachmark', { hasText:'map is yours to explore' });
  await expect(map).toBeVisible();
  await expect(page.locator('#mapwrap')).toHaveClass(/coachmark-lit/);
  await map.getByRole('button', { name:'Got it', exact:true }).click();
  const home = page.locator('.coachmark', { hasText:'Use Home to recenter' });
  await expect(home).toBeVisible();
  await home.getByRole('button', { name:'Got it', exact:true }).click();
  const filters = page.locator('.coachmark', { hasText:'Open Map filters' });
  await expect(filters).toBeVisible();
  await filters.getByRole('button', { name:'Got it', exact:true }).click();
}

async function finishOpeningHandoff(page, skipSelf) {
  await page.evaluate(function (skipSelfTip) {
    const flags = FB.state.player.flags;
    const seen = FB.game.uiPrefs.tipsSeen;
    flags.tut_deed = 1;
    flags.tut_unpause = 1;
    flags.tut_event = 1;
    flags.tut_poach = 1;
    seen['first-poach'] = 1;
    seen['family-guidance'] = 1;
    if (skipSelfTip) seen['area-self'] = 1;
    FB.tutorialCheck(FB.state);
  }, !!skipSelf);
}

for (const width of [1280, 390]) {
  test('the health warning waits for the first real health loss at ' + width + 'px',
    async function ({ page }, testInfo) {
      await page.setViewportSize({ width:width, height:844 });
      await startFirstCampaign(page);
      const warning = page.locator('.coachmark', { hasText:'Low health greatly increases' });
      // The game opens on the first deed, not on a warning about death.
      await expect(page.locator('.coachmark')).toContainText('as your first deed');
      await expect(warning).toHaveCount(0);
      await page.locator('.coachmark', { hasText:'as your first deed' })
        .getByRole('button', { name:'Got it', exact:true }).click();
      await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
        .getByRole('button', { name:'Got it', exact:true }).click();
      await expect(page.locator('.coachmark')).toHaveCount(0);

      // A refresh without a loss teaches nothing.
      await page.evaluate(function () { FB.ui.refresh(); });
      await waitForUiRefresh(page);
      await expect(warning).toHaveCount(0);

      await loseHealth(page);
      await expect(warning).toContainText('chance of dying');
      await expect(warning).toContainText('Rest and mend under Daily Focus in Deeds');
      await expect(page.locator('#tb-health')).toHaveClass(/coachmark-lit/);
      await expect(page.locator('.coachmark')).toHaveCount(1);
      await warning.getByRole('button', { name:'Got it', exact:true }).click();
      await expect(page.locator('.coachmark')).toHaveCount(0);
      const learned = await page.evaluate(function () {
        return { memory:FB.game.uiPrefs.tipsSeen['health-warning'],
          stored:(JSON.parse(localStorage.getItem('fb_ui') || '{}').tipsSeen || {})
            ['health-warning'] };
      });
      expect(learned.memory).toBe(1);
      if (testInfo.project.name.endsWith('-served')) expect(learned.stored).toBe(1);

      // Later losses never repeat it.
      await loseHealth(page);
      await expect(warning).toHaveCount(0);
    });
}

test('the first deed prompt is saved only after acknowledgement',
  async function ({ page }, testInfo) {
    await startFirstCampaign(page);
    const coach = page.locator('.coachmark', { hasText:'as your first deed' });
    await expect(coach).toBeVisible();
    await expect(coach).toContainText('Try Go into town');
    await expect(page.locator('[data-action-group="work"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#tab-actions [data-action-id="go_to_town"]'))
      .toHaveClass(/coachmark-lit/);
    await expect(page.locator('.coachmark', { hasText:'map is yours to explore' }))
      .toHaveCount(0);

    expect(await page.evaluate(function () {
      return !!FB.game.uiPrefs.tipsSeen['first-deed'];
    })).toBe(false);

    // A screen reset releases an unread tip instead of consuming it.
    expect(await page.evaluate(function () {
      FB.ui.coachmarkReset();
      return FB.ui.resumeFirstPlayerTip();
    })).toBe(true);
    await expect(coach).toBeVisible();
    expect(await page.evaluate(function () {
      return !!FB.game.uiPrefs.tipsSeen['first-deed'];
    })).toBe(false);

    await coach.getByRole('button', { name:'Got it', exact:true }).click();
    const flow = page.locator('.coachmark', { hasText:'choose your Daily Focus' });
    await expect(flow).toBeVisible();
    await expect(page.locator('#tab-actions .focused[data-focus-id]')).toHaveClass(/coachmark-lit/);
    const learned = await page.evaluate(function () {
      return {
        memory:FB.game.uiPrefs.tipsSeen['first-deed'],
        stored:(JSON.parse(localStorage.getItem('fb_ui') || '{}').tipsSeen || {})
          ['first-deed'],
        map:!!FB.game.uiPrefs.tipsSeen['map-controls'],
        repeats:FB.ui.resumeFirstPlayerTip()
      };
    });
    expect(learned.map).toBe(false);
    expect(learned.memory).toBe(1);
    expect(learned.repeats).toBe(false);
    if (testInfo.project.name.endsWith('-served')) expect(learned.stored).toBe(1);
  });

test('the health warning does not direct a child to an adult focus',
  async function ({ page }) {
    await startFirstCampaign(page);
    await page.evaluate(function () {
      const s = FB.state;
      FB.ui.coachmarkReset();
      s.chars[s.player.charId].born = s.date.year - 12;
    });
    await loseHealth(page);
    await expect(page.locator('.coachmark')).toContainText('Low health greatly increases');
    await expect(page.locator('.coachmark')).not.toContainText('Rest and mend');
  });

test('the first outing opens on the home settlement and keeps the full list one tap away',
  async function ({ page }) {
    await startFirstCampaign(page);
    const deed = page.locator('#tab-actions [data-action-id="go_to_town"]');
    await expect(deed).toHaveClass(/coachmark-lit/);
    const before = await page.evaluate(function () {
      const s = FB.state;
      const list = FB.settlementsOf(s, s.player.provinceId);
      const home = typeof s.player.homeSettlement === 'number' ? s.player.homeSettlement : 0;
      return { turn:s.turn, count:list.length, home:(list[home] || list[0]).name };
    });
    await deed.click();
    // One tap reaches the decision: the activities, not the list of places.
    await expect(page.locator('[data-settlement-option]').first()).toBeVisible();
    await expect(page.locator('[data-visit]')).toHaveCount(0);
    await expect(page.locator('#gm-body')).toContainText('Spends one day.');
    expect(await page.evaluate(function () {
      return { turn:FB.state.turn, deed:!!FB.state.player.flags.tut_deed };
    })).toEqual({ turn:before.turn, deed:false });
    const elsewhere = page.locator('[data-outing-elsewhere]');
    if (before.count > 1) {
      await elsewhere.click();
      await expect(page.locator('#gm-title')).toHaveText('Where To?');
      await expect(page.locator('[data-visit]')).toHaveCount(before.count);
      await page.locator('[data-visit]').filter({ hasText:before.home }).first().click();
      await expect(page.locator('[data-settlement-option]').first()).toBeVisible();
      // The list's own activities do not offer the list again.
      await expect(elsewhere).toHaveCount(0);
    } else {
      await expect(elsewhere).toHaveCount(0);
    }
    await page.locator('[data-settlement-option]:not([disabled])').first().click();
    await expect.poll(function () {
      return page.evaluate(function () { return !!FB.state.player.flags.tut_deed; });
    }).toBe(true);
    expect(await page.evaluate(function () { return FB.state.turn; }))
      .toBe(before.turn + 1);

    // Later outings choose a place first, as before.
    await page.evaluate(function () {
      FB.ui.coachmarkReset();
      delete FB.state.player.cooldowns.go_to_town;
      FB.ui.showSettlements();
    });
    await expect(page.locator('#gm-title')).toHaveText('Where To?');
    await expect(page.locator('[data-visit]')).toHaveCount(before.count);
  });

test('an unread first prompt returns after reload and Continue',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'The reload storage contract belongs to the served origin.');
    await startFirstCampaign(page);
    await expect(page.locator('.coachmark', { hasText:'as your first deed' }))
      .toBeVisible();
    expect(await page.evaluate(function () {
      return !!FB.game.uiPrefs.tipsSeen['first-deed'];
    })).toBe(false);

    await page.reload({ waitUntil:'domcontentloaded' });
    await expect(page.locator('#title:not(.hidden)')).toBeVisible();
    await page.locator('#btn-continue').click();
    await expect(page.locator('#game:not(.hidden)')).toBeVisible();
    // The health lesson was never part of the opening.
    expect(await page.evaluate(function () {
      return FB.game.uiPrefs.tipsSeen['health-warning'];
    })).toBeUndefined();
    await expect(page.locator('.coachmark', { hasText:'as your first deed' }))
      .toBeVisible();
    await expect(page.locator('#tab-actions [data-action-id="go_to_town"]'))
      .toHaveClass(/coachmark-lit/);
  });

for (const width of [1280, 390]) {
  test('the Deeds lesson hands the player to the Daily Focus, then Play, at ' + width + 'px',
    async function ({ page }) {
      await page.setViewportSize({ width:width, height:844 });
      await startFirstCampaign(page);
      await finishFirstDeedLesson(page);
      const flow = page.locator('.coachmark', { hasText:'choose your Daily Focus' });
      await expect(flow).toBeVisible();
      await expect(flow).toContainText('Then press Play to let the days flow');
      const current = page.locator('#tab-actions .focused[data-focus-id]');
      await expect(current).toHaveClass(/coachmark-lit/);
      const box = await current.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      const play = page.locator('#btn-endturn');
      await expect(play).not.toHaveClass(/nudge/);
      expect(await page.evaluate(function () {
        return !!FB.game.uiPrefs.tipsSeen['first-focus'];
      })).toBe(false);

      // Choosing the lit current focus is the lesson; Play then carries the dot.
      await current.click();
      await expect(flow).toHaveCount(0);
      expect(await page.evaluate(function () {
        return { focus:!!FB.state.player.flags.tut_focus,
          learned:FB.game.uiPrefs.tipsSeen['first-focus'], paused:FB.game.paused };
      })).toEqual({ focus:true, learned:1, paused:true });
      await expect(play).toHaveClass(/nudge/);

      // With the deed done the goal line, right above Play, names the Play step.
      await page.evaluate(function () {
        FB.noteDeedCompleted(FB.state, 'go_to_town');
        FB.ui.refresh();
      });
      await waitForUiRefresh(page);
      await expect(page.locator('#goal-line')).toContainText('Next: Press Play to let the days flow');
      await expect(page.locator('#tutorial-guidance li.done')).toHaveCount(2);

      await play.click();
      await expect(play).not.toHaveClass(/nudge/);
      expect(await page.evaluate(function () {
        const unpaused = !!FB.state.player.flags.tut_unpause;
        FB.game.setPaused(true);
        return unpaused;
      })).toBe(true);
    });
}

test('the focus lesson skips a profile that learned the former Play lesson',
  async function ({ page }) {
    await startFirstCampaign(page);
    expect(await page.evaluate(function () {
      FB.ui.coachmarkReset();
      FB.game.uiPrefs.tipsSeen['first-deed'] = 1;
      FB.game.uiPrefs.tipsSeen['first-time-flow'] = 1;
      return FB.ui.maybeFirstTimeFlowTip();
    })).toBe(false);
    await expect(page.locator('.coachmark')).toHaveCount(0);
    // The checklist still asks for the focus, and the goal line opens it.
    await page.evaluate(function () {
      FB.noteDeedCompleted(FB.state, 'go_to_town');
      FB.ui.refresh();
    });
    await waitForUiRefresh(page);
    await expect(page.locator('#goal-line')).toContainText('Next: Choose your Daily Focus');
    await page.locator('#goal-line').click();
    await expect(page.locator('#tab-actions .focused[data-focus-id]')).toBeInViewport();
  });

test('the first result leads through desperate measures and back to Family & legacy',
  async function ({ page }) {
    await startFirstCampaign(page);
    await finishFirstDeedLesson(page);
    await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
      .getByRole('button', { name:'Got it', exact:true }).click();

    await page.evaluate(function () {
      const state = FB.state;
      FB.setPlayerTier(state, 0, { tenureFormationReason:'rank_change' });
      const flags = state.player.flags;
      flags.tut_deed = 1;
      flags.tut_unpause = 1;
      flags.tut_event = 1;
      flags.hint_serf_tenure = 1;
      FB.tutorialCheck(state);
      FB.ui.refresh();
    });

    // No result lesson: the map tour follows First steps directly.
    await expect(page.locator('.coachmark', {
      hasText:'Your choice changed the story'
    })).toHaveCount(0);
    await finishOpeningMapTour(page);

    const poach = page.locator('.coachmark', {
      hasText:'try Desperate measures'
    });
    await expect(poach).toBeVisible();
    await expect(page.locator('[data-action-group="work"]'))
      .toHaveAttribute('aria-expanded', 'true');
    const poachButton = page.locator('[data-action-id="poach"]');
    await expect(poachButton).toHaveClass(/coachmark-lit/);
    await poachButton.click();
    await expect(page.locator('[data-serf-hostile-deed]')).toHaveCount(4);
    await page.locator('[data-serf-hostile-deed]').first().click();
    await expect.poll(function () {
      return page.evaluate(function () {
        return !!FB.state.player.flags.tut_poach;
      });
    }).toBe(true);

    const family = page.locator('.coachmark', {
      hasText:'guidance at the top now has Family & legacy tasks'
    });
    await expect(family).toBeVisible();
    await expect(page.locator('#tab-actions')).toHaveClass(/active/);
    await expect(page.locator('#tutorial-guidance'))
      .toHaveAttribute('data-tutorial-track', 'family_legacy');
    await expect(page.locator('#tutorial-guidance')).toHaveClass(/coachmark-lit/);
    await expect(page.locator('#tutorial-guidance'))
      .toContainText('Meet your household in the Kin tab');
    await family.getByRole('button', { name:'Got it', exact:true }).click();
    await expect(page.locator('.coachmark', {
      hasText:'Self shows your character'
    })).toBeVisible();
  });

test('the map sequence follows First steps and Making a living waits for Family & legacy',
  async function ({ page }) {
    await startFirstCampaign(page);
    await finishFirstDeedLesson(page);
    await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
      .getByRole('button', { name:'Got it', exact:true }).click();
    await finishOpeningHandoff(page, false);
    await finishOpeningMapTour(page);
    const self = page.locator('.coachmark', {
      hasText:'Self shows your character'
    });
    await expect(self).toBeVisible();
    await expect(page.locator('#lefttabs .tab[data-tab="char"]'))
      .toHaveClass(/coachmark-lit/);
    await self.getByRole('button', { name:'Got it', exact:true }).click();
    await page.evaluate(function () {
      FB.ui.coachmarkReset();
      FB.game.uiPrefs.tipsSeen['area-kin'] = 1;
    });
    expect(await page.evaluate(function () {
      return FB.tutorialStatus(FB.state).track.id;
    })).toBe('family_legacy');
    await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      /* This journey exercises the serf branch even when the deterministic
         start seed changes station or carries legacy land. */
      FB.setPlayerTier(s, 0, { tenureFormationReason:'rank_change' });
      FB.ensureSerfTenure(s, 'rank_change');
      s.player.landPlots = [];
      s.player.landPlotMigration = 1;
      s.player.flags.tut_kin_tab = 1;
      if (!me.spouseId) {
        const spouse = FB.makeCharacter(s, {
          name:'Spec Spouse', sex:me.sex === 'f' ? 'm' : 'f',
          culture:me.culture, religion:me.religion,
          born:s.date.year - 20, traitsN:0
        });
        me.spouseId = spouse.id;
        spouse.spouseId = me.id;
      }
      me.childrenIds.push('spec_child');
      FB.tutorialCheck(s);
    });

    const enterprise = page.locator('.coachmark', {
      hasText:'Work, training & enterprises'
    });
    await expect(enterprise).toBeVisible();
    await expect(page.locator('#tab-actions')).toHaveClass(/active/);
    await expect(page.locator('[data-action-group="work"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-action-id="livelihoods"]'))
      .toHaveClass(/coachmark-lit/);
    expect(await page.evaluate(function () {
      FB.ui.coachmarkReset();
      return FB.ui.resumeFirstPlayerTip();
    })).toBe(true);
    // The fixture just changed a free start into a serf. Resuming correctly
    // introduces that new tenure before returning to the unread enterprise tip.
    const tenure = page.locator('.coachmark', {
      hasText:'Rank & Realm contains your station, home, lord'
    });
    await expect(tenure).toBeVisible();
    await tenure.getByRole('button', { name:'Got it', exact:true }).click();
    expect(await page.evaluate(function () {
      return { tenure:!!FB.state.player.flags.hint_serf_tenure,
        enterprise:!!FB.game.uiPrefs.tipsSeen['making-enterprise'] };
    })).toEqual({ tenure:true, enterprise:false });
    await expect(enterprise).toBeVisible();
    await enterprise.getByRole('button', { name:'Got it', exact:true }).click();
    await expect(page.locator('.coachmark')).toHaveCount(0);
    await page.evaluate(function () {
      const s = FB.state;
      const type = Object.keys(FBDATA.enterprises)[0];
      s.player.enterpriseMigration = 1;
      s.player.enterprises = [{
        uid:'spec_enterprise', type:type, provinceId:s.player.provinceId,
        settlement:0, workerId:null
      }];
      FB.tutorialCheck(s);
    });

    const land = page.locator('.coachmark', { hasText:'Land comes after freedom' });
    await expect(land).toBeVisible();
    await expect(page.locator('[data-action-group="realm"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-action-id="review_serf_tenure"]'))
      .toHaveClass(/coachmark-lit/);
    await land.getByRole('button', { name:'Got it', exact:true }).click();
    await expect(page.locator('.coachmark')).toHaveCount(0);
    expect(await page.evaluate(function () {
      const seen = FB.game.uiPrefs.tipsSeen;
      return {
        map:seen['map-controls'],
        home:seen['map-home'],
        filters:seen['map-filters'],
        enterprise:seen['making-enterprise'],
        land:seen['making-land']
      };
    })).toEqual({ map:1, home:1, filters:1, enterprise:1, land:1 });
  });

test('compact layouts teach the map after First steps and Self through the portrait',
  async function ({ page }) {
    await page.setViewportSize({ width:768, height:900 });
    await startFirstCampaign(page);
    await finishFirstDeedLesson(page);
    await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
      .getByRole('button', { name:'Got it', exact:true }).click();
    await finishOpeningHandoff(page, false);
    await finishOpeningMapTour(page);

    const self = page.locator('.coachmark', {
      hasText:'Tap your portrait to open Self'
    });
    await expect(self).toBeVisible();
    await expect(page.locator('#tb-portrait')).toHaveClass(/coachmark-lit/);
    await expect(page.locator('#lefttabs')).not.toBeVisible();
    await page.locator('#tb-portrait').click();
    await expect(page.locator('body')).toHaveClass(/showself/);
    await expect(self).toHaveCount(0);
    await expect(page.locator('.coachmark', { hasText:'map is yours to explore' }))
      .toHaveCount(0);
  });

test('the Kin lesson leads through finding a match and proposing marriage',
  async function ({ page }) {
    await startFirstCampaign(page);
    await finishFirstDeedLesson(page);
    await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
      .getByRole('button', { name:'Got it', exact:true }).click();

    await page.locator('#lefttabs .tab[data-tab="family"]').click();
    await expect(page.locator('.coachmark')).toHaveCount(0);
    expect(await page.evaluate(function () {
      return !!FB.state.player.flags.tut_seen_kin_tab;
    })).toBe(false);

    await finishOpeningHandoff(page, true);
    expect(await page.evaluate(function () {
      return { resumed:FB.ui.resumeFamilyLegacyTips(),
        learned:!!FB.game.uiPrefs.tipsSeen['area-kin'] };
    })).toEqual({ resumed:false, learned:false });
    await finishOpeningMapTour(page);

    const kin = page.locator('.coachmark', {
      hasText:'Kin is your household and dynasty'
    });
    await expect(kin).toBeVisible();
    await kin.getByRole('button', { name:'Got it', exact:true }).click();

    const match = page.locator('.coachmark', {
      hasText:'use Seek a match'
    });
    await expect(match).toBeVisible();
    await expect(page.locator('#tab-actions')).toHaveClass(/active/);
    await expect(page.locator('[data-action-group="life"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-action-id="seek_match"]'))
      .toHaveClass(/coachmark-lit/);
    await match.getByRole('button', { name:'Got it', exact:true }).click();

    const courtshipSetup = await page.evaluate(function () {
      const s = FB.state;
      const candidates = FB.spawnSuitor(s);
      const suitor = candidates[1] || candidates[0];
      FB.pickSuitor(s, suitor.id);
      const began = FB.beginCourtship(s, suitor);
      const days = FB.socialAttentionDaysToThreshold(s, suitor, true);
      FB.ui.refresh();
      return { began:began, days:days,
        assigned:FB.socialAttentionStatus(s, suitor).assigned };
    });
    expect(courtshipSetup.began).toBe(true);
    expect(courtshipSetup).toMatchObject({assigned:true});
    expect(courtshipSetup.days).toBeGreaterThan(0);
    const courtship = page.locator('.coachmark', {
      hasText:'person under Courting'
    });
    await expect(courtship).toBeVisible();
    await expect(courtship).toContainText(
      'about ' + courtshipSetup.days + ' days before you can propose marriage');
    await expect(page.locator('#lefttabs .tab[data-tab="family"]'))
      .toHaveClass(/coachmark-lit/);
    await expect(page.locator('#timebtns')).not.toHaveClass(/coachmark-lit/);
    await courtship.getByRole('button', { name:'Got it', exact:true }).click();

    await page.evaluate(function () {
      const s = FB.state;
      s.player.gold = 100000;
      FB.adjustStanding(s, { kind:'character', id:s.player.courtingId },
        100, 'spec:family-guidance');
      FB.ui.refresh();
    });
    const proposal = page.locator('.coachmark', {
      hasText:'use Propose marriage'
    });
    await expect(proposal).toBeVisible();
    await expect(page.locator('[data-action-group="life"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-action-id="propose"]'))
      .toHaveClass(/coachmark-lit/);
  });

test('an established marriage silently skips Family & legacy guidance',
  async function ({ page }) {
    await startFirstCampaign(page);
    await finishFirstDeedLesson(page);
    await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
      .getByRole('button', { name:'Got it', exact:true }).click();

    await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'norse_pagan';
      const spouse = FB.makeCharacter(s, {
        sex:me.sex === 'm' ? 'f' : 'm',
        culture:me.culture,
        religion:me.religion,
        born:me.born,
        role:'spouse'
      });
      me.spouseId = spouse.id;
      spouse.spouseId = me.id;
      s.roles.spouse = spouse.id;
      FB.ui.refresh();
    });
    await page.locator('#lefttabs .tab[data-tab="family"]').click();
    await expect(page.locator('.coachmark')).toHaveCount(0);

    await finishOpeningHandoff(page, true);
    await finishOpeningMapTour(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const flags = s.player.flags;
      return {
        track:FB.tutorialStatus(s).track.id,
        established:!!flags.tut_family_established,
        familyComplete:!!flags.tut_track_family_legacy,
        checked:[flags.tut_seen_kin_tab, flags.tut_seen_wed,
          flags.tut_seen_heir],
        legacyEvents:s.eventQueue.filter(function (event) {
          return event.id === 'tut_legacy';
        }).length
      };
    });
    expect(result).toEqual({
      track:'making_a_living',
      established:true,
      familyComplete:true,
      checked:[1, 1, 1],
      legacyEvents:0
    });

    const enterprise = page.locator('.coachmark', {
      hasText:'Work, training & enterprises'
    });
    await expect(enterprise).toBeVisible();
    await enterprise.getByRole('button', { name:'Got it', exact:true }).click();
    await page.locator('#lefttabs .tab[data-tab="family"]').click();
    await expect(page.locator('.coachmark')).toHaveCount(0);
  });

test('coachmarks retire hover tooltips and keep their controls clickable',
  async function ({ page }) {
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.ui.revealDeedAction('livelihoods'); });
    const deed = page.locator('[data-action-id="livelihoods"]');
    const tooltip = page.locator('#tooltip');
    await deed.hover();
    await expect(tooltip).toBeVisible();
    expect(await page.evaluate(function () {
      FB.game.uiPrefs.hideTips = false;
      return FB.ui.maybeTip('spec-tooltip-lesson', 'Inspect the highlighted deed.',
        '#tab-actions [data-action-id="livelihoods"]', { noNext:true });
    })).toBe(true);
    await expect(tooltip).toBeHidden();
    // Pointer and keyboard focus must not bring a tooltip back over the lesson.
    await page.mouse.move(0, 0);
    await deed.hover();
    await expect(tooltip).toBeHidden();
    await deed.focus();
    await expect(tooltip).toBeHidden();
    await page.locator('.coachmark').getByRole('button', { name:'Got it', exact:true }).click();
    await expect(page.locator('.coachmark')).toHaveCount(0);
    await deed.hover();
    await expect(tooltip).toBeVisible();
  });

test('the land lesson points a freeholder directly at the land market deed',
  async function ({ page }) {
    await startDeterministicGame(page);
    expect(await page.evaluate(function () {
      const s = FB.state;
      FB.game.uiPrefs.hideTips = false;
      s.player.tier = 1;
      s.player.gold = 100;
      FB.ui.refresh();
      return FB.ui.maybeMakingLandTip();
    })).toBe(true);
    const land = page.locator('.coachmark', {
      hasText:'use Buy a plot of land'
    });
    await expect(land).toBeVisible();
    await expect(page.locator('[data-action-id="buy_land"]'))
      .toHaveClass(/coachmark-lit/);
    await expect(land).not.toContainText('Buy your freedom');
  });

test('secondary areas teach themselves only when opened', async function ({ page }) {
  await startFirstCampaign(page);
  await finishFirstDeedLesson(page);
  await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
    .getByRole('button', { name:'Got it', exact:true }).click();
  await expect(page.locator('.coachmark')).toHaveCount(0);
  expect(await page.evaluate(function () {
    return {
      land:!!FB.game.uiPrefs.tipsSeen['area-land'],
      network:!!FB.game.uiPrefs.tipsSeen['area-network'],
      chronicle:!!FB.game.uiPrefs.tipsSeen['area-chronicle']
    };
  })).toEqual({ land:false, network:false, chronicle:false });

  await page.locator('#sidetabs .tab[data-tab="prov"]').click();
  const coach = page.locator('.coachmark', { hasText:'Land looks closely' });
  await expect(coach).toBeVisible();
  await expect(page.getByRole('button', { name:'Next', exact:true })).toHaveCount(0);
  await expect(page.getByRole('button', { name:'Back', exact:true })).toHaveCount(0);
  await coach.getByRole('button', { name:'Got it', exact:true }).click();
  expect(await page.evaluate(function () {
    return !!FB.game.uiPrefs.tipsSeen['area-land'];
  })).toBe(true);
});

test('Stop tips is available in place and clears queued first-time lessons',
  async function ({ page }) {
    await startFirstCampaign(page);
    const coach = page.locator('.coachmark');
    await expect(coach.getByRole('button', { name:'Stop tips', exact:true }))
      .toBeVisible();
    await page.evaluate(function () {
      FB.ui.maybeTip('queued-after-first', 'Queued lesson', '#timebtns', {
        noNext:true
      });
    });
    await coach.getByRole('button', { name:'Stop tips', exact:true }).click();
    await expect(page.locator('.coachmark')).toHaveCount(0);
    expect(await page.evaluate(function () {
      return {
        disabled:FB.game.uiPrefs.hideTips,
        later:FB.ui.maybeTip('later-lesson', 'Later lesson', '#timebtns')
      };
    })).toEqual({ disabled:true, later:false });
  });

test('a coachmark points, survives refresh, and stills running days',
  async function ({ page }) {
    await startFirstCampaign(page);
    await finishFirstDeedLesson(page);
    await page.locator('.coachmark', { hasText:'choose your Daily Focus' })
      .getByRole('button', { name:'Got it', exact:true }).click();
    await page.evaluate(function () {
      FB.game.uiPrefs.hideTips = false;
      FB.game.setPaused(false);
      FB.ui.maybeTip('spec-time-lesson', 'Synthetic time lesson', '#timebtns', {
        noNext:true
      });
    });
    const coach = page.locator('.coachmark', { hasText:'Synthetic time lesson' });
    await expect(coach).toBeVisible();
    await expect(page.locator('#timebtns')).toHaveClass(/coachmark-lit/);
    expect(await page.evaluate(function () { return FB.game.paused; })).toBe(true);

    await page.evaluate(function () { FB.ui.refresh(); });
    await waitForUiRefresh(page);
    await expect(coach).toBeVisible();
    const held = await page.evaluate(function () {
      const turn = FB.state.turn;
      FB.game.skipAhead();
      return { days:FB.state.turn - turn, fastForwarding:FB.game.fastForwarding };
    });
    expect(held).toEqual({ days:0, fastForwarding:false });

    const used = await page.evaluate(function () {
      document.getElementById('btn-skip').click();
      return {
        coachmark:FB.ui.coachmarkOpen(),
        fastForwarding:FB.game.fastForwarding
      };
    });
    expect(used).toEqual({ coachmark:false, fastForwarding:true });
  });

test('desktop panel coachmarks place their cards over the map',
  async function ({ page }) {
    await startDeterministicGame(page);
    await page.setViewportSize({ width:1280, height:800 });
    await page.evaluate(function () {
      FB.ui.coachmarkReset();
      FB.ui.coachmark('Synthetic left-panel lesson', '#tab-char', {
        noNext:true
      });
    });
    const coach = page.locator('.coachmark');
    await expect(coach).toHaveClass(/over-map/);
    await expect(coach).toHaveClass(/arrow-left/);
    const leftPlacement = await page.evaluate(function () {
      const card = document.querySelector('.coachmark').getBoundingClientRect();
      const map = document.querySelector('#mapwrap').getBoundingClientRect();
      return {
        insideLeft:card.left >= map.left,
        insideRight:card.right <= map.right,
        insideTop:card.top >= map.top,
        insideBottom:card.bottom <= map.bottom
      };
    });
    expect(leftPlacement).toEqual({
      insideLeft:true, insideRight:true, insideTop:true, insideBottom:true
    });
    await coach.getByRole('button', { name:'Got it', exact:true }).click();

    await page.evaluate(function () {
      FB.ui.coachmark('Synthetic right-panel lesson',
        '#sidetabs .tab[data-tab="actions"]', { noNext:true });
    });
    await expect(coach).toHaveClass(/over-map/);
    await expect(coach).toHaveClass(/arrow-right/);
    const rightPlacement = await page.evaluate(function () {
      const card = document.querySelector('.coachmark').getBoundingClientRect();
      const map = document.querySelector('#mapwrap').getBoundingClientRect();
      return card.left >= map.left && card.right <= map.right &&
        card.top >= map.top && card.bottom <= map.bottom;
    });
    expect(rightPlacement).toBe(true);
  });

test('a lesson waits out an open dialog', async function ({ page }) {
  await startDeterministicGame(page);
  await page.evaluate(function () { FB.game.uiPrefs.hideTips = false; });
  await openMenu(page);
  expect(await page.evaluate(function () {
    return FB.ui.maybeTip('spec-dialog-lesson', 'Synthetic waiting lesson',
      '#sidetabs .tab[data-tab="prov"]', { noNext:true });
  })).toBe(true);
  await page.evaluate(function () { FB.ui.refresh(); });
  await waitForUiRefresh(page);
  await expect(page.locator('.coachmark')).toHaveCount(0);

  await page.evaluate(function () { FB.ui.closeModal(); });
  await expect(page.locator('.coachmark', { hasText:'Synthetic waiting lesson' }))
    .toBeVisible();
});

test('a hidden drawer target falls back to the portrait on phones',
  async function ({ page }) {
    await startDeterministicGame(page);
    await page.setViewportSize({ width:390, height:844 });
    expect(await page.evaluate(function () {
      FB.game.uiPrefs.hideTips = false;
      return FB.ui.maybeTip('spec-self-lesson', 'Synthetic Self lesson',
        '#lefttabs .tab[data-tab="char"]', { noNext:true });
    })).toBe(true);
    await expect(page.locator('#tb-portrait')).toHaveClass(/coachmark-lit/);
    await expect(page.locator('#lefttabs .tab[data-tab="char"]'))
      .not.toHaveClass(/coachmark-lit/);
    await page.setViewportSize({ width:1280, height:844 });
    await expect(page.locator('#lefttabs .tab[data-tab="char"]'))
      .toHaveClass(/coachmark-lit/);
    await expect(page.locator('#tb-portrait')).not.toHaveClass(/coachmark-lit/);
    await expect(page.locator('.coachmark')).toHaveClass(/over-map/);
    await page.setViewportSize({ width:390, height:844 });
    await expect(page.locator('#tb-portrait')).toHaveClass(/coachmark-lit/);
    await expect(page.locator('.coachmark')).not.toHaveClass(/over-map|noarrow/);
    await page.locator('#tb-portrait').click();
    await expect(page.locator('body')).toHaveClass(/showself/);
    expect(await page.evaluate(function () {
      return !!FB.game.uiPrefs.tipsSeen['spec-self-lesson'];
    })).toBe(true);
  });

test('Settings keeps both guidance switches as persistent opt-outs',
  async function ({ page }) {
    await startDeterministicGame(page);
    await page.evaluate(function () {
      FB.game.uiPrefs.hideTips = false;
      FB.game.saveUiPrefs();
    });
    await page.locator('#btn-menu').click();
    await page.locator('#m-settings').click();
    await page.locator('#settings-tab-notices').click();
    const hideTips = page.getByRole('checkbox', {
      name:/Disable first-time tips/
    });
    const guideHints = page.getByRole('checkbox', {
      name:/Disable guide hints/
    });
    await expect(hideTips).not.toBeChecked();
    await expect(page.locator('label.autorow', { has: hideTips }))
      .toContainText('guide-hints switch above');
    await hideTips.check();
    await expect.poll(function () {
      return page.evaluate(function () {
        const stored = JSON.parse(localStorage.getItem('fb_ui') || '{}');
        return { memory:FB.game.uiPrefs.hideTips, stored:stored.hideTips };
      });
    }).toEqual({ memory:true, stored:true });
    await expect(guideHints).not.toBeChecked();
  });

test('a situational tip fires at its moment and never twice',
  async function ({ page }) {
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.uiPrefs.hideTips = false; });
    const bought = await page.evaluate(function () {
      FB.state.player.gold = 100000;
      const available = FB.landAvailable(FB.state);
      if (!available.length) return false;
      const settlement = available[0].settlement;
      return FB.buyLandPlot(FB.state, settlement) &&
        FB.buyLandPlot(FB.state, settlement);
    });
    expect(bought).toBe(true);
    const coach = page.locator('.coachmark', { hasText:'first plot of land' });
    await expect(coach).toBeVisible();
    await expect(page.locator('#sidetabs .tab[data-tab="prov"]'))
      .toHaveClass(/coachmark-lit/);
    await coach.getByRole('button', { name:'Got it', exact:true }).click();
    expect(await page.evaluate(function () {
      return FB.ui.tipDue('first-plot');
    })).toBe(false);
  });

test('the first deed lesson follows Go into town under either Deeds grouping',
  async function ({ page }) {
    await page.evaluate(function () {
      FB.game.uiPrefs.groupDeedsByActionType = true;
      FB.game.saveUiPrefs();
    });
    await startFirstCampaign(page);
    const coach = page.locator('.coachmark', { hasText:'as your first deed' });
    const town = page.locator('#tab-actions [data-action-id="go_to_town"]');
    await expect(coach).toBeVisible();
    // Personal decisions starts collapsed; the lesson opens it.
    await expect(page.locator('[data-action-group="personal"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(town).toHaveClass(/coachmark-lit/);

    // Switching to thematic sections moves Go into town into Work & Wealth.
    await page.evaluate(function () { FB.ui.showSettings(); });
    await page.getByRole('checkbox', { name:'Group Deeds by action type' })
      .uncheck();
    await page.evaluate(function () { FB.ui.closeModal(); });
    await expect(coach).toBeVisible();
    await expect(page.locator('[data-action-group="work"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(town).toHaveClass(/coachmark-lit/);

    // A lesson queued behind a dialog reopens a section collapsed meanwhile.
    await page.evaluate(function () {
      FB.ui.coachmarkReset();
      FB.ui.showSettings();
      FB.ui.resumeFirstPlayerTip();
      document.querySelector('[data-action-group="work"]').click();
    });
    await expect(page.locator('[data-action-group="work"]'))
      .toHaveAttribute('aria-expanded', 'false');
    await expect(coach).toHaveCount(0);
    await page.evaluate(function () { FB.ui.closeModal(); });
    await expect(coach).toBeVisible();
    await expect(page.locator('[data-action-group="work"]'))
      .toHaveAttribute('aria-expanded', 'true');
    await expect(town).toHaveClass(/coachmark-lit/);
  });

test('the first deed lesson falls back to the Deeds tab when Go into town is unavailable',
  async function ({ page }) {
    await startFirstCampaign(page);
    await expect(page.locator('.coachmark', { hasText:'as your first deed' }))
      .toBeVisible();
    expect(await page.evaluate(function () {
      const s = FB.state;
      FB.ui.coachmarkReset();
      s.player.cooldowns = s.player.cooldowns || {};
      s.player.cooldowns.go_to_town = s.turn;
      return {
        usable:FB.instantStatus(s, 'go_to_town').can,
        shown:FB.ui.resumeFirstPlayerTip()
      };
    })).toEqual({ usable:false, shown:true });
    await expect(page.locator('.coachmark', { hasText:'Begin in Deeds' }))
      .toBeVisible();
    await expect(page.locator('#sidetabs .tab[data-tab="actions"]'))
      .toHaveClass(/coachmark-lit/);
    await expect(page.locator('.coachmark', { hasText:'map is yours to explore' }))
      .toHaveCount(0);
  });
