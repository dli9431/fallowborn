'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'css/style.css',
  'js/main.js',
  'js/ui_topbar.js',
  'js/ui_panels.js',
  'js/stories.js',
  'js/story_opening_goals.js',
  'js/actions.js',
  'data/starts.js',
  'data/events_tutorial.js',
  'data/bookmark_manifest.js',
  'data/bookmark_634.js',
  'data/starts_634_medina.js',
  'data/start_ambitions_634.js',
  'data/story_opening_goals_634.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle, openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

const SERF_CODE = 'GOALLINE-867-serf-london-f-Ada';

/* The current goal line as the player sees it. */
async function goalLine(page) {
  return page.evaluate(function () {
    const el = document.getElementById('goal-line');
    return {
      hidden:el.hidden,
      kind:el.getAttribute('data-goal-kind'),
      text:el.textContent.trim(),
      label:el.getAttribute('aria-label') || ''
    };
  });
}

async function refresh(page) {
  await page.evaluate(function () { FB.ui.refresh(); });
  await page.evaluate(function () {
    return new Promise(function (resolve) { requestAnimationFrame(function () { resolve(); }); });
  });
}

/* Start a serf from a start code, with the tutorial off. */
async function startSerf(page) {
  await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(SERF_CODE);
  await page.locator('#ng-seed').press('Enter');
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.uiPrefs.hideTips = true;
    if (FB.ui.coachmarkReset) FB.ui.coachmarkReset();
    delete FB.state.player.flags.tutorial;
  });
  await refresh(page);
}

test('the goal line shows the next First steps step, then the next rank, and goes to each',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page, { keepTutorial:true });
    await page.evaluate(function () { FB.game.setPaused(true); });
    await refresh(page);

    const first = await goalLine(page);
    expect(first.hidden).toBe(false);
    expect(first.kind).toBe('checklist');
    expect(first.text).toMatch(/^🧭\s*Next: \S/);
    expect(first.label).toMatch(/^Current goal: Next: /);

    await page.locator('#goal-line').click();
    await expect(page.locator('#tutorial-guidance')).toBeVisible();

    // With First steps finished, the free farmer's goal is the next rank.
    await page.evaluate(function () {
      FB.state.player.flags.tut_track_first_steps = 1;
    });
    await refresh(page);
    const rank = await goalLine(page);
    expect(rank.hidden).toBe(false);
    expect(rank.kind).toBe('rank');
    expect(rank.text).toMatch(/Next rank: \S/);

    // The rank goal opens Deeds at its next-step hint.
    await page.locator('#goal-line').click();
    await expect(page.locator('#tab-actions')).toBeVisible();
    await expect(page.locator('#tab-actions .path-hint').first()).toBeVisible();

    // Observer mode shows no goal.
    expect(await page.evaluate(function () {
      FB.game.observe = true;
      const observing = FB.ui.currentGoal(FB.state);
      FB.game.observe = false;
      return observing;
    })).toBe(null);
  });

test('a serf sees the freedom price against the purse, and the line follows the purse',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startSerf(page);

    const before = await page.evaluate(function () {
      return { goal:FB.ui.currentGoal(FB.state), serf:FB.station.isSerf(FB.state.player, FB.state),
        price:FB.freedomPurchasePrice(FB.state) };
    });
    expect(before.serf).toBe(true);
    expect(before.goal.kind).toBe('rank');
    expect(before.goal.text).toBe('Buy your freedom');
    const line = await goalLine(page);
    expect(line.kind).toBe('rank');
    expect(line.text).toContain('Buy your freedom');
    expect(line.text).toContain(' of ');

    await page.evaluate(function () { FB.state.player.gold += 7; });
    await refresh(page);
    const after = await goalLine(page);
    expect(after.text).not.toBe(line.text);
    expect(after.text).toContain('Buy your freedom');

    await page.locator('#goal-line').click();
    expect(await page.evaluate(function () {
      const deed = document.querySelector('[data-action-id="review_serf_tenure"], [data-action-id="review_colonate"]');
      const hint = document.querySelector('#tab-actions .path-hint');
      return !!(deed && deed.getClientRects().length) || !!(hint && hint.getClientRects().length);
    })).toBe(true);
  });

test('Disable guide hints removes the goal line together with the hint it leads to',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.setPaused(true); });
    await refresh(page);
    const goal = page.locator('#goal-line'), hint = page.locator('#tab-actions .path-hint');
    await expect(goal).toBeVisible();
    await expect(hint).toHaveCount(1);

    async function setHidden(hidden) {
      await page.evaluate(function (value) { FB.game.uiPrefs.hideBeginnerHints = value; }, hidden);
      await refresh(page);
    }
    await setHidden(true);
    await expect(goal).toBeHidden();
    await expect(hint).toHaveCount(0);
    expect(await page.evaluate(function () {
      return { kind:FB.ui.currentGoalKind(FB.state), room:document.body.classList.contains('has-goal-line') };
    })).toEqual({ kind:'none', room:false });

    await setHidden(false);
    await expect(goal).toBeVisible();
    await expect(goal).toContainText('Next rank: ');
    await expect(hint).toHaveCount(1);
  });

test('an opening profile goal leads the line and opens its story sheet',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await beginBookmarkFromTitle(page, '634', 'medina_household_634');
    await page.evaluate(function () {
      FB.game.setPaused(true);
      FB.game.uiPrefs.hideTips = true;
      // The shared bookmark start turns guide hints off, which hides the goal.
      FB.game.uiPrefs.hideBeginnerHints = false;
      if (FB.ui.coachmarkReset) FB.ui.coachmarkReset();
      delete FB.state.player.flags.tutorial;
    });
    await refresh(page);

    const goal =await page.evaluate(function () { return FB.openingGoals.current(FB.state); });
    expect(goal).not.toBe(null);
    expect(goal.storyId).toBe('opening_medina_634');
    const line = await goalLine(page);
    expect(line.kind).toBe('opening');
    expect(line.text).toContain(goal.name);

    await page.locator('#goal-line').click();
    await expect(page.locator('#genmodal')).not.toHaveClass(/hidden/);
    expect(await page.evaluate(function () {
      return FB.stories.get('opening_medina_634').title(FB.state,
        FB.stories.record(FB.state, 'opening_medina_634'));
    })).toBeTruthy();
    expect(await page.evaluate(function () { return FB.openingGoals.completed(FB.state); })).toBe(0);
  });

test('following the goal line counts in telemetry, and checkpoints carry the goal source',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.setPaused(true); });
    await refresh(page);

    // A real click is the player's own input, which opens the counting window.
    await page.locator('#goal-line').click();
    const checkpoint = await page.evaluate(function () {
      const realNow = Date.now;
      const now = Date.now() + 1000;
      Date.now = function () { return now; };
      window.dispatchEvent(new Event('pagehide'));
      Date.now = realNow;
      return window.__telemetryEvents.filter(function (event) {
        return event.name === 'active-play-checkpoint';
      }).pop();
    });
    expect(checkpoint).toBeTruthy();
    expect(checkpoint.data.use_goal).toBe(1);
    expect(checkpoint.data.goal_kind).toBe('rank');
    expect(checkpoint.data.goals_done).toBe(0);
    expect(checkpoint.data.entry_id).toMatch(/^[0-9a-f]{16}$/);
  });

test('on a phone the goal line sits above Play in the bottom bar and both stay visible',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:844 });
    await openTitle(page, testInfo);
    await startDeterministicGame(page, { keepTutorial:true });
    await page.evaluate(function () { FB.game.setPaused(true); });
    await refresh(page);

    await expect(page.locator('#goal-line')).toBeVisible();
    await expect(page.locator('#btn-endturn')).toBeVisible();
    const boxes = await page.evaluate(function () {
      const goal = document.getElementById('goal-line').getBoundingClientRect();
      const play = document.getElementById('btn-endturn').getBoundingClientRect();
      return { goalBottom:goal.bottom, playTop:play.top, goalHeight:goal.height,
        playBottom:play.bottom, viewport:window.innerHeight,
        bodyClass:document.body.classList.contains('has-goal-line') };
    });
    expect(boxes.goalBottom).toBeLessThanOrEqual(boxes.playTop);
    expect(boxes.goalHeight).toBeGreaterThanOrEqual(44);
    expect(boxes.playBottom).toBeLessThanOrEqual(boxes.viewport);
    expect(boxes.bodyClass).toBe(true);
  });
