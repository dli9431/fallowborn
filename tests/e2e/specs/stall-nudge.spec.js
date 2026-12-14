'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'css/style.css',
  'js/main.js',
  'js/ui_misc.js',
  'js/ui_panels.js',
  'js/ui_topbar.js',
  'js/actions.js',
  'js/events.js',
  'data/actions.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Hosted telemetry, captured in the page instead of sent. Installed on the
   title so the play entry (and its reach counters) begins with the game. */
async function captureTelemetry(page) {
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
}

async function hintEvents(page, name) {
  return page.evaluate(function (wanted) {
    return window.__telemetryEvents.filter(function (event) {
      return event.name === wanted && event.data.hint_kind === 'nudge';
    }).map(function (event) { return event.data; });
  }, name);
}

/* A fresh free farmer with tips on (as for a new player), paused, with no
   lesson on screen. Only the named shipped rules stay in the table. */
async function startNudgeable(page, ruleIds) {
  await startDeterministicGame(page);
  await page.evaluate(function (ids) {
    const prefs = FB.game.uiPrefs;
    prefs.hideTips = false;
    prefs.hideBeginnerHints = false;
    prefs.tipsGrandfathered = false;
    FB.game.setPaused(true);
    FB.ui.coachmarkReset();
    if (ids) {
      FBDATA.stallNudges = FBDATA.stallNudges.filter(function (rule) {
        return ids.indexOf(rule.id) >= 0;
      });
    }
  }, ruleIds || null);
  // The player's own key input: nudges wait for one in the loaded campaign.
  await page.keyboard.press('Shift');
}

/* Runs nudge ticks (five seconds of visible time each) until one shows.
   Returns how many ticks it took, or 0 if none showed within the limit. */
async function ticksUntilNudge(page, limit) {
  return page.evaluate(function (max) {
    for (let i = 1; i <= max; i++) {
      if (FB.ui.stallNudgeTick()) return i;
    }
    return 0;
  }, limit);
}

test('a paused, idle campaign points at Play once, and following it counts',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await captureTelemetry(page);
    await startNudgeable(page, ['press_play']);

    // 45 seconds of paused idling on a clear screen: nine ticks, or eight
    // if the page's own timer ticked once since the key press.
    const ticks = await ticksUntilNudge(page, 12);
    expect(ticks).toBeGreaterThanOrEqual(8);
    expect(ticks).toBeLessThanOrEqual(9);
    const coach = page.locator('.coachmark');
    await expect(coach).toHaveCount(1);
    await expect(coach).toContainText('Time is paused. Press Play');
    await expect(coach.getByRole('button', { name:'Got it' })).toBeVisible();
    await expect(coach.getByRole('button', { name:'Stop tips' })).toBeVisible();
    await expect(page.locator('#btn-endturn')).toHaveClass(/coachmark-lit/);

    const shown = await hintEvents(page, 'hint-shown');
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ hint_id:'nudge-press_play', hint_kind:'nudge',
      nudge_id:'press_play', nudge_trigger:'paused' });

    // Using the lit control follows the nudge and closes it.
    await page.locator('#btn-endturn').click();
    await expect(coach).toHaveCount(0);
    expect(await page.evaluate(function () { return FB.game.paused; })).toBe(false);
    const used = await hintEvents(page, 'hint-interacted');
    expect(used).toHaveLength(1);
    expect(used[0].nudge_id).toBe('press_play');

    const checkpoint = await page.evaluate(function () {
      FB.game.setPaused(true);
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
    expect(checkpoint.data.nudge_seen).toBe(1);
    expect(checkpoint.data.nudge_used).toBe(1);

    // Each rule shows once per loaded campaign.
    expect(await ticksUntilNudge(page, 60)).toBe(0);
    await expect(coach).toHaveCount(0);
  });

test('input restarts the idle count, and the guide-hints switch silences nudges',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startNudgeable(page, ['press_play']);

    expect(await ticksUntilNudge(page, 7)).toBe(0);
    await page.keyboard.press('Shift');
    const ticks = await ticksUntilNudge(page, 12);
    expect(ticks).toBeGreaterThanOrEqual(8);
    await expect(page.locator('.coachmark')).toHaveCount(1);

    // Got it closes it; with guide hints off nothing more shows.
    await page.locator('.coachmark').getByRole('button', { name:'Got it' }).click();
    await expect(page.locator('.coachmark')).toHaveCount(0);
    await page.evaluate(function () {
      FB.game.uiPrefs.hideBeginnerHints = true;
      FBDATA.stallNudges = [{ id:'press_play_again', stall:'paused', play:true,
        text:'Press Play.' }];
    });
    expect(await ticksUntilNudge(page, 60)).toBe(0);
    await expect(page.locator('.coachmark')).toHaveCount(0);
  });

test('on a phone, low health points at the rest focus in Deeds, and choosing it follows the nudge',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:844 });
    await openTitle(page, testInfo);
    await startNudgeable(page);
    const staged = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      me.health = 30;
      if (s.player.focus === 'rest') s.player.focus = FB.defaultFocus(s);
      return { focus:s.player.focus, rest:FB.focusStatus(s, 'rest').can };
    });
    expect(staged.rest).toBe(true);
    expect(staged.focus).not.toBe('rest');

    expect(await ticksUntilNudge(page, 12)).toBeGreaterThan(0);
    const coach = page.locator('.coachmark');
    await expect(coach).toContainText('Your health is low');
    const rest = page.locator('#tab-actions [data-focus-id="rest"]');
    await expect(rest).toBeVisible();
    await expect(rest).toHaveClass(/coachmark-lit/);
    const box = await rest.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);

    await rest.click();
    await expect(coach).toHaveCount(0);
    expect(await page.evaluate(function () { return FB.state.player.focus; })).toBe('rest');
  });

test('a long run of days with no deed or focus chosen gets a drift nudge; choosing one restarts the count',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await captureTelemetry(page);
    await startNudgeable(page, ['press_play', 'rest_when_hurt']);
    const result = await page.evaluate(function () {
      const s = FB.state, G = FB.game;
      s.chars[s.player.charId].health = 30;
      if (s.player.focus === 'rest') s.player.focus = FB.defaultFocus(s);
      FB.ui.stallNudgeTick(); // the campaign's nudge memory starts at this turn
      /* Stage the days directly, with time running only for the checks. */
      G.paused = false;
      s.turn += 200;
      FB.game.noteDeedUse(null); // a deed run or focus chosen just now
      const afterDeed = FB.ui.stallNudgeTick();
      s.turn += 200;
      const drift = FB.ui.stallNudgeTick();
      const pausedByLesson = G.paused;
      G.paused = true;
      return { afterDeed:afterDeed, drift:drift, pausedByLesson:pausedByLesson };
    });
    expect(result.afterDeed).toBe(false);
    expect(result.drift).toBe(true);
    // A lesson holds the days while it is read.
    expect(result.pausedByLesson).toBe(true);
    await expect(page.locator('.coachmark')).toContainText('Your health is low');
    const shown = await hintEvents(page, 'hint-shown');
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ hint_id:'nudge-rest_when_hurt', nudge_trigger:'drift' });
  });

test('the rule table is read in order and only usable targets qualify',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startNudgeable(page);
    const picks = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const before = { rng:FB.getRngState(), uid:FB.getUidCounter(), turn:s.turn };
      function pick(stall) {
        const found = FB.ui.stallNudgeFor(s, stall);
        return found ? found.rule.id : null;
      }
      me.health = 90;
      const healthy = pick('paused');
      me.health = 30;
      const hurt = pick('paused');
      s.player.focus = 'rest';
      const resting = pick('paused');
      const rules = FBDATA.stallNudges;
      const throwing = {};
      Object.defineProperty(throwing, 'tierMin', { enumerable:true,
        get:function () { throw new Error('A malformed modded rule.'); } });
      FBDATA.stallNudges = [{ id:'never_rule', when:{ never:true }, play:true, text:'x' },
        { id:'throwing_rule', when:throwing, play:true, text:'x' },
        { id:'unknown_deed', deed:'no_such_deed', text:'x' },
        { id:'play_only', stall:'paused', play:true, text:'x' }];
      const fallback = pick('paused'), driftFallback = pick('drift');
      FBDATA.stallNudges = rules;
      const after = { rng:FB.getRngState(), uid:FB.getUidCounter(), turn:s.turn };
      return { healthy:healthy, hurt:hurt, resting:resting,
        fallback:fallback, driftFallback:driftFallback, before:before, after:after };
    });
    expect(picks.hurt).toBe('rest_when_hurt');
    expect(picks.healthy).not.toBe('rest_when_hurt');
    expect(picks.resting).not.toBe('rest_when_hurt');
    expect(picks.fallback).toBe('play_only');
    expect(picks.driftFallback).toBe(null);
    // Picking a rule consumes no randomness and creates nothing.
    expect(picks.after).toEqual(picks.before);
  });
