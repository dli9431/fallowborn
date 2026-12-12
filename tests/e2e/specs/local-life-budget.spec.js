'use strict';
/* Local life baseline (performance diagnosis, not a regression gate).

   Times the paths the local-life plan touches, on three starts, with repeats:
   modBonus on the tax, levy and market keys, modifierTick (steady state and
   after a modifier change), settlementsOf over every county, and one season's
   treasury and market passes. The cases assert only that the measurement ran
   and every pass ran; there is no machine-dependent threshold. Each
   case prints one "LC01 {json}" line, attaches the same JSON and records it as
   an annotation, so a later run on the assembled branch compares medians under
   the same conditions. The nightly season timing job supplies the whole-season
   medians of every start. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/modifiers.js', 'js/rebellions.js', 'js/world.js', 'js/market.js',
  'js/treasury.js', 'js/civic_transactions.js', 'js/story_opening_goals.js', 'js/localfolk.js',
  'data/modifiers.js']);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

const STARTS = ['867', '1066', '1204'];

async function measure(page, id) {
  return page.evaluate(function (bookmarkId) {
    const s = FB.state;
    const REPEATS = 7;
    function median(list) {
      const sorted = list.slice().sort(function (a, b) { return a - b; });
      const mid = sorted.length >> 1;
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }
    function round(value) { return Math.round(value * 1000) / 1000; }
    // Samples are milliseconds for one run of fn; the summary is per call.
    function summarize(samples, calls) {
      const perCall = samples.map(function (ms) { return ms * 1000 / calls; });
      return { calls:calls, repeats:samples.length, medianMs:round(median(samples)),
        minMs:round(Math.min.apply(null, samples)), maxMs:round(Math.max.apply(null, samples)),
        medianMicrosPerCall:round(median(perCall)) };
    }
    function repeat(fn, calls) {
      const samples = [];
      fn(); // warm the code and any lazy index outside the samples
      for (let r = 0; r < REPEATS; r++) {
        const t0 = performance.now(); fn(); samples.push(performance.now() - t0);
      }
      return summarize(samples, calls);
    }
    const allIds = Object.keys(FB.world.byId);
    const pids = allIds.filter(function (pid) { return !FB.world.byId[pid].wasteland; });
    const keys = ['tax', 'levy', 'marketProduction', 'marketProvisions', 'marketFlow'];
    const LOOPS = 20;
    function modBonusSweep(keyList) {
      let sink = 0;
      for (let loop = 0; loop < LOOPS; loop++) {
        for (let i = 0; i < pids.length; i++) {
          for (let k = 0; k < keyList.length; k++) sink += FB.modBonus(s, keyList[k], pids[i]);
        }
      }
      return sink;
    }
    const out = { bookmark:bookmarkId, date:s.date, turn:s.turn, counties:allIds.length,
      playableCounties:pids.length, modBonus:{}, settlementsOf:null, modifierTick:{},
      treasurySeason:null, marketSeason:null, errors:[] };
    const modifierRecords = function () {
      let n = 0;
      pids.forEach(function (pid) { n += FB.countyModifierRecords(s, pid).length; });
      return n;
    };
    out.modifierRecordsBefore = modifierRecords();

    // modBonus, natural state, every key on the tax, levy and market paths.
    keys.forEach(function (key) {
      out.modBonus[key] = repeat(function () { modBonusSweep([key]); }, pids.length * LOOPS);
    });
    out.modBonus.allKeys = repeat(function () { modBonusSweep(keys); }, pids.length * LOOPS * keys.length);

    // settlementsOf over every county, wastelands included.
    let settlements = 0;
    allIds.forEach(function (pid) { settlements += FB.settlementsOf(s, pid).length; });
    out.settlementsOfSettlements = settlements;
    out.settlementsOf = repeat(function () {
      let sink = 0;
      for (let loop = 0; loop < LOOPS; loop++) {
        for (let i = 0; i < allIds.length; i++) sink += FB.settlementsOf(s, allIds[i]).length;
      }
      return sink;
    }, allIds.length * LOOPS);

    // modifierTick: the cached daily skip, then the full scan after a change.
    FB.modifierTick(s);
    const TICKS = 200;
    out.modifierTick.cached = repeat(function () {
      for (let i = 0; i < TICKS; i++) FB.modifierTick(s);
    }, TICKS);

    // One season's treasury and market passes, natural state. A pass is
    // guarded against running twice in one season, so each repeat clears that
    // guard first; repeated settlement drifts the balances slightly, which
    // leaves the pass workload unchanged.
    const period = Math.floor(s.turn / 90);
    function treasuryPass() {
      if (s.treasuryAccounting) s.treasuryAccounting.lastSettledSeason = period - 1;
      return FB.treasurySeason(s);
    }
    function marketPass() {
      const market = FB.ensureMarket(s);
      if (market) market.lastTurn = null;
      return FB.marketSeason(s);
    }
    try {
      treasuryPass(); // initializes treasury accounting on a first call
      const settled = treasuryPass();
      out.treasurySeason = repeat(treasuryPass, 1);
      out.treasurySeason.settled = settled !== false;
    } catch (error) { out.errors.push('treasurySeason: ' + error.message); }
    try {
      const ran = marketPass();
      out.marketSeason = repeat(marketPass, 1);
      out.marketSeason.ran = ran !== false;
    } catch (error) { out.errors.push('marketSeason: ' + error.message); }

    // Loaded state: a county modifier on a third of the playable counties,
    // measured the same way, so the cost of carrying records is visible.
    const loadedIds = ['institutional_resistance', 'granaries_opened', 'public_distribution'];
    let added = 0;
    pids.forEach(function (pid, index) {
      if (index % 3 !== 0) return;
      if (FB.addModifier(s, loadedIds[(index / 3) % loadedIds.length], pid)) added++;
    });
    out.modifiersAdded = added;
    out.modifierRecordsAfter = modifierRecords();
    out.modBonus.loadedAllKeys = repeat(function () { modBonusSweep(keys); },
      pids.length * LOOPS * keys.length);
    const mutateIds = pids.slice(0, 20);
    out.modifierTick.afterChange = repeat(function () {
      for (let i = 0; i < mutateIds.length; i++) {
        FB.addModifier(s, 'public_distribution', mutateIds[i]);
        FB.modifierTick(s);
      }
    }, mutateIds.length);
    out.modifierTick.afterChange.includesAddModifier = true;
    return out;
  }, id);
}

for (const id of STARTS) {
  test('local life baseline timings on the ' + id + ' start', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, id);
    const result = await measure(page, id);
    const text = JSON.stringify(result);
    console.log('LC01 ' + text);
    testInfo.annotations.push({ type:'lc01-' + id, description:text });
    await testInfo.attach('lc01-' + id + '.json', { body:Buffer.from(text), contentType:'application/json' });
    expect(result.errors).toEqual([]);
    expect(result.playableCounties).toBeGreaterThan(10);
    expect(result.settlementsOfSettlements).toBeGreaterThan(0);
    expect(result.modifiersAdded).toBeGreaterThan(0);
    [result.modBonus.allKeys, result.modBonus.loadedAllKeys, result.settlementsOf,
      result.modifierTick.cached, result.modifierTick.afterChange, result.treasurySeason,
      result.marketSeason].forEach(function (row) {
      expect(row).not.toBeNull();
      expect(Number.isFinite(row.medianMs)).toBe(true);
    });
  });
}
