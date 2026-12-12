'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/rebellions.js', 'js/institutions.js', 'js/armies.js',
  'js/court_change.js', 'js/modifiers.js', 'js/fortifications.js', 'js/world.js',
  'js/justice.js', 'js/economy.js', 'js/wars.js', 'js/stories.js',
  'js/story_polity_foundation.js', 'js/mods.js', 'js/main.js',
  'data/modifiers.js', 'data/map_data.js', 'data/political_institutions.js',
  'data/revolt_kinds.js', 'data/uprisings.js', 'data/breakaway_profiles.js',
  'data/descent_paths.js', 'data/captivity_profiles.js']);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

/* Performance diagnosis, not a regression gate. It times the county revolt
   code on three starts that carry active revolts and prints the medians so a
   later budget run can compare them on the same runner type. Nothing here
   asserts a machine-dependent duration; only the staging and the sample counts
   are checked, and the numbers are attached as JSON and logged as one RD01 line. */
const REPEATS = 7;
const SCAN_CALLS = 20;
const DAILY_CALLS = 200;
const QUIET_CALLS = 200;
const SAMPLE_DAYS = 30;
const REVOLT_REALMS = 6;

const STARTS = [
  { label:'867', bookmark:'867', scenario:'york_household_867' },
  { label:'1066', bookmark:'1066', scenario:'thegn_household_1066' },
  { label:'476 late antique', bookmark:'476', scenario:undefined }
];

async function measureStart(page, start) {
  return page.evaluate(function (input) {
    const s = FB.state;
    const now = function () { return performance.now(); };
    const median = function (values) {
      const sorted = values.slice().sort(function (a, b) { return a - b; });
      const mid = sorted.length >> 1;
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    };
    const round = function (value) { return Math.round(value * 1000) / 1000; };
    // Stage one armed revolt in each of several distinct non-player realms.
    if (!s.countySupport) s.countySupport = {};
    s.rebellions = { groups:{}, warnings:{}, cooldowns:{} };
    const staged = {}; let started = 0;
    Object.keys(s.owner).sort().forEach(function (pid) {
      if (started >= input.realms || !FB.world.byId[pid] || FB.world.byId[pid].wasteland) return;
      const holder = s.holder[pid] || s.owner[pid], realm = s.realms[holder];
      if (!realm || !realm.alive || realm.rebelFaction || holder === 'player' || staged[s.owner[pid]]) return;
      FB.setCountySupport(s, pid, -100);
      if (FB.startOpenRevolt(s, pid)) { staged[s.owner[pid]] = pid; started++; }
    });
    const saved = s.rebellions;
    const groups = Object.keys(saved.groups).length;
    const hosts = s.armies.filter(function (a) { return a.rebellionId && a.men > 0; }).length;
    const counties = Object.keys(s.owner).length;
    const rebelCounties = Object.keys(saved.groups).reduce(function (sum, id) {
      return sum + Object.keys(saved.groups[id].counties).length;
    }, 0);
    // A fixed turn keeps every repeat on identical state: no siege pulse is due.
    const batch = function (calls, fn) {
      const t0 = now();
      for (let i = 0; i < calls; i++) fn();
      return (now() - t0) / calls;
    };
    const scanDay = function () { saved.warnings = {}; saved.nextScan = s.turn; FB.rebellionsDay(s); };
    const quietDay = function () { saved.nextScan = s.turn + 100000; FB.rebellionsDay(s); };
    const afterArmies = function () { FB.rebellionsAfterArmies(s); };
    batch(2, scanDay); batch(20, quietDay); batch(20, afterArmies); // warm-up, discarded
    const scan = [], quiet = [], daily = [];
    for (let r = 0; r < input.repeats; r++) {
      scan.push(batch(input.scanCalls, scanDay));
      quiet.push(batch(input.quietCalls, quietDay));
      daily.push(batch(input.dailyCalls, afterArmies));
    }
    const fixed = { scanDayMs:round(median(scan)), quietDayMs:round(median(quiet)),
      monthlyScanOnlyMs:round(Math.max(0, median(scan) - median(quiet))),
      afterArmiesMs:round(median(daily)),
      repeats:{ scanDay:scan.map(round), quietDay:quiet.map(round), afterArmies:daily.map(round) } };
    // Fixed-length real day sequence through the ordinary daily path.
    saved.warnings = {}; saved.nextScan = s.turn;
    const dayCalls = [], afterCalls = [], day = FB.rebellionsDay, after = FB.rebellionsAfterArmies;
    FB.rebellionsDay = function (state) {
      const t0 = now();
      try { return day.apply(this, arguments); } finally { dayCalls.push(now() - t0); }
    };
    FB.rebellionsAfterArmies = function (state) {
      const t0 = now();
      try { return after.apply(this, arguments); } finally { afterCalls.push(now() - t0); }
    };
    let daysRun = 0;
    const startTurn = s.turn, wall0 = now();
    try {
      while (daysRun < input.days && !s.player.dead) { FB.game.passDay({ deferUi:true }); daysRun++; }
    } finally { FB.rebellionsDay = day; FB.rebellionsAfterArmies = after; }
    const wallMs = now() - wall0;
    const sum = function (values) { return values.reduce(function (a, b) { return a + b; }, 0); };
    const sequence = { daysRun:daysRun, turns:s.turn - startTurn, wallMs:round(wallMs),
      rebellionsDay:{ calls:dayCalls.length, medianMs:round(median(dayCalls)), maxMs:round(Math.max.apply(null, dayCalls)),
        totalMs:round(sum(dayCalls)), firstMs:round(dayCalls[0]) },
      afterArmies:{ calls:afterCalls.length, medianMs:round(median(afterCalls)), maxMs:round(Math.max.apply(null, afterCalls)),
        totalMs:round(sum(afterCalls)) },
      groupsAtEnd:Object.keys(s.rebellions.groups).length };
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    const navDomContentLoadedMs = nav ? round(nav.domContentLoadedEventEnd) : null;
    const realmIds = Object.keys(s.realms).filter(function (id) {
      return s.realms[id] && s.realms[id].alive && !s.realms[id].rebelFaction;
    });
    const breakawayMs = round(batch(100, function () {
      for (let i = 0; i < realmIds.length; i++) FB.breakawayProfileFor(s, realmIds[i]);
    }) / Math.max(1, realmIds.length));
    const descentMs = round(batch(200, function () {
      FB.descentPathFor(s, 'distraint', s.player.charId);
      FB.descentPathFor(s, 'submission', s.player.charId);
      FB.descentPathFor(s, 'attainder', s.player.charId);
    }) / 3);
    const captivityRealm = realmIds[0] || 'player';
    const captivityMs = round(batch(200, function () {
      FB.captivityProfileFor(s, captivityRealm, s.player.charId);
    }));
    const countyIds = Object.keys(s.owner).sort();
    const supportSweepMs = round(batch(input.scanCalls, function () {
      for (let i = 0; i < countyIds.length; i++) FB.countyPopularSupport(s, countyIds[i]);
    }));
    const ambitionBonusSweepMs = typeof FB.historicalAmbitionBonus === 'function'
      ? round(batch(input.scanCalls, function () {
          for (let i = 0; i < countyIds.length; i++) FB.historicalAmbitionBonus(s, countyIds[i], 'commonVoice');
        }))
      : null;
    return { label:input.label, counties:counties, groups:groups, hosts:hosts, rebelCounties:rebelCounties,
      date:s.date, navDomContentLoadedMs:navDomContentLoadedMs,
      profiles:{ realmCount:realmIds.length, breakawayPerRealmMs:breakawayMs,
        descentPerCallMs:descentMs, captivityPerCallMs:captivityMs,
        supportSweepMs:supportSweepMs, ambitionBonusSweepMs:ambitionBonusSweepMs },
      fixed:fixed, sequence:sequence };
  }, { label:start.label, realms:REVOLT_REALMS, repeats:REPEATS, scanCalls:SCAN_CALLS, dailyCalls:DAILY_CALLS,
    quietCalls:QUIET_CALLS, days:SAMPLE_DAYS });
}

for (const start of STARTS) {
  test('revolt scan and daily rebellion cost baseline: ' + start.label, async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, start.bookmark, start.scenario);
    const result = await measureStart(page, start);
    const text = JSON.stringify(result);
    console.log('RD01 ' + text);
    testInfo.annotations.push({ type:'RD01 ' + start.label, description:text });
    await testInfo.attach('revolt-budget-' + start.bookmark + '.json',
      { body:Buffer.from(JSON.stringify(result, null, 2), 'utf8'), contentType:'application/json' });
    expect(result.groups).toBeGreaterThanOrEqual(3);
    expect(result.hosts).toBeGreaterThanOrEqual(result.groups);
    expect(result.fixed.repeats.afterArmies).toHaveLength(REPEATS);
    expect(result.sequence.afterArmies.calls).toBeGreaterThan(0);
    expect(result.sequence.afterArmies.calls).toBeLessThanOrEqual(result.sequence.daysRun);
    expect(result.sequence.daysRun).toBeGreaterThan(0);
    expect(result.profiles.realmCount).toBeGreaterThan(0);
  });
}
