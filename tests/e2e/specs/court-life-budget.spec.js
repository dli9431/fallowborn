'use strict';
// Performance diagnosis, not a regression gate. It times the court-life seasonal
// and yearly passes on three starts and prints the medians for comparison against
// the initial baseline (476: 148.6/77.6/1.2 ms, 867: 201.0/118.6/14.7 ms,
// 1066: 176.7/128.5/3.3 ms). The assertions only prove that every pass ran and
// was measured; no threshold is set.
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/intrigue.js', 'js/justice.js', 'js/tournaments.js', 'js/ambitions.js',
  'js/agency.js', 'js/save.js', 'js/save_v4.js', 'js/world.js', 'js/model.js', 'js/main.js',
  'js/day_phases.js', 'data/tournaments.js']);

// One late antique start, one 867 and one 1066 start.
const STARTS = [{ id:'476', label:'late antique' }, { id:'867', label:'867' }, { id:'1066', label:'1066' }];

for (const start of STARTS) {
  test('court life baseline timing on the ' + start.label + ' start', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, start.id);
    const result = await page.evaluate(function () {
      const REPEATS = 7, BATCH = 20, BUDGET_MS = 22000, began = performance.now();
      FB.game.setPaused(true);
      const baseline = JSON.parse(FB.save.serialize());
      const median = function (values) {
        const sorted = values.slice().sort(function (a, b) { return a - b; });
        const mid = sorted.length >> 1;
        return sorted.length ? (sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2) : null;
      };
      const round = function (n) { return n === null ? null : Math.round(n * 1000) / 1000; };
      const passes = {
        intrigueYearly:{
          available:function () { return typeof FB.intrigueAgencyYearly === 'function'; },
          reset:function () {},
          run:function (s) { FB.intrigueAgencyYearly(s); },
          note:function (s) { const i = FB.ensureIntrigue(s); return { aiSchemes:i ? i.aiSchemes.length : -1 }; }
        },
        tournamentSeason:{
          available:function (s) { return !!FB.tournaments && FB.systemAvailable(s, 'tournaments'); },
          reset:function (s) { FB.tournaments.ensure(s).lastSeason = null; },
          run:function (s) { FB.tournaments.season(s); },
          note:function (s) {
            const r = FB.tournaments.ensure(s);
            return { ran:r.lastSeason === Math.floor(s.turn / 90) };
          }
        },
        ambitionsSeason:{
          available:function () { return typeof FB.historicalAmbitionsSeason === 'function'; },
          reset:function (s) { FB.ensureHistoricalAmbitions(s); s.historicalAmbitionSeason = null; },
          run:function (s) { FB.historicalAmbitionsSeason(s); },
          note:function (s) {
            return { records:Object.keys(s.historicalAmbitions || {}).length,
              ran:s.historicalAmbitionSeason !== null && s.historicalAmbitionSeason !== undefined };
          }
        }
      };
      const names = Object.keys(passes);
      const single = {}, batch = {}, notes = {}, skipped = {};
      names.forEach(function (name) { single[name] = []; batch[name] = []; });
      let completed = 0;
      // Repeat 0 warms code paths and is not counted. Each counted repeat restores
      // the same saved state first, so every sample starts from identical work.
      for (let repeat = 0; repeat <= REPEATS; repeat++) {
        if (repeat > 2 && performance.now() - began > BUDGET_MS) break;
        FB.save.restore(JSON.parse(JSON.stringify(baseline)));
        FB.game.setPaused(true);
        const s = FB.state;
        names.forEach(function (name) {
          const pass = passes[name];
          if (!pass.available(s)) { skipped[name] = true; return; }
          pass.reset(s);
          const t0 = performance.now();
          pass.run(s);
          const elapsed = performance.now() - t0;
          if (repeat === 0) return;
          single[name].push(elapsed);
          notes[name] = pass.note(s);
        });
        if (repeat > 0) completed++;
      }
      // Sub-resolution passes also get a mean per call from a short batch, with
      // the pass's own once-a-season guard reopened before each call.
      const s = FB.state;
      names.forEach(function (name) {
        const pass = passes[name];
        if (!pass.available(s)) return;
        const t0 = performance.now();
        for (let i = 0; i < BATCH; i++) { pass.reset(s); pass.run(s); }
        batch[name].push((performance.now() - t0) / BATCH);
      });
      const timings = {};
      names.forEach(function (name) {
        timings[name] = { samples:single[name].length, medianMs:round(median(single[name])),
          minMs:round(single[name].length ? Math.min.apply(null, single[name]) : null),
          maxMs:round(single[name].length ? Math.max.apply(null, single[name]) : null),
          batchMeanMs:round(batch[name].length ? batch[name][0] : null), note:notes[name] || null };
      });
      return { start:FB.state.start.id, date:FB.state.date, repeats:completed, skipped:skipped,
        workload:{ characters:Object.keys(s.chars || {}).length, realms:Object.keys(s.realms || {}).length },
        timings:timings, elapsedMs:round(performance.now() - began) };
    });
    const line = JSON.stringify(result);
    console.log('COURT_LIFE_BASELINE ' + line);
    testInfo.annotations.push({ type:'court life baseline ' + start.id, description:line });
    await testInfo.attach('court-life-baseline-' + start.id + '.json', { contentType:'application/json',
      body:Buffer.from(JSON.stringify(result, null, 2)) });
    expect(result.start).toBe(start.id);
    expect(result.repeats).toBeGreaterThanOrEqual(3);
    for (const name of ['intrigueYearly', 'ambitionsSeason']) {
      expect(result.skipped[name]).toBeUndefined();
      expect(result.timings[name].samples).toBe(result.repeats);
      expect(result.timings[name].medianMs).toBeGreaterThanOrEqual(0);
    }
    // T.season only runs where the tournaments system is available in the start.
    if (!result.skipped.tournamentSeason) {
      expect(result.timings.tournamentSeason.samples).toBe(result.repeats);
      expect(result.timings.tournamentSeason.note.ran).toBe(true);
    }
  });
}
