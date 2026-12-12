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
  'data/modifiers.js', 'data/modifiers_conditional.js', 'data/fx_keys.js', 'data/settlement_kinds.js',
  'data/local_folk.js']);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

const STARTS = ['867', '1066', '1204'];

/* Baseline medians from LC01 before local-life, court-life, revolt and economy
   data systems landed (https://github.com/dli9431/fallowborn/actions/runs/48912407696). */
const BASELINE = {
  '867': {
    modBonusTaxUs:0.241, modBonusLevyUs:0.199, modBonusMarketProductionUs:0.073,
    modBonusAllKeysUs:0.124, modBonusLoadedAllKeysUs:0.256, settlementsOfUs:0.422,
    treasurySeasonMs:29.1, marketSeasonMs:8.3
  },
  '1066': {
    modBonusTaxUs:0.346, modBonusLevyUs:0.294, modBonusMarketProductionUs:0.073,
    modBonusAllKeysUs:0.201, modBonusLoadedAllKeysUs:0.229, settlementsOfUs:0.643,
    treasurySeasonMs:31.6, marketSeasonMs:5.0
  },
  '1204': {
    modBonusTaxUs:0.265, modBonusLevyUs:0.224, modBonusMarketProductionUs:0.081,
    modBonusAllKeysUs:0.151, modBonusLoadedAllKeysUs:0.263, settlementsOfUs:0.655,
    treasurySeasonMs:46.6, marketSeasonMs:7.8
  }
};
const BUDGET_RATIO = 1.05;

function budgetRow(base, current, field) {
  const value = current ? current[field] : null;
  if (value === null || value === undefined || !base) {
    return { base:base, value:null, ratio:null, noise:null, limit:null, within:null };
  }
  const ratio = value / base;
  const noise = current.medianMs > 0 && current.q3Ms !== null && current.q1Ms !== null
    ? (current.q3Ms - current.q1Ms) / current.medianMs : 0;
  const limit = Math.max(BUDGET_RATIO, 1 + noise);
  const r = function (n) { return Math.round(n * 1000) / 1000; };
  return { base:base, value:value, ratio:r(ratio), noise:r(noise), limit:r(limit), within:ratio <= limit };
}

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
    function quartile(list, at) {
      const sorted = list.slice().sort(function (a, b) { return a - b; });
      const pos = (sorted.length - 1) * at, lo = Math.floor(pos), hi = Math.ceil(pos);
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
    }
    // Samples are milliseconds for one run of fn; the summary is per call.
    function summarize(samples, calls) {
      const perCall = samples.map(function (ms) { return ms * 1000 / calls; });
      return { calls:calls, repeats:samples.length, medianMs:round(median(samples)),
        minMs:round(Math.min.apply(null, samples)), maxMs:round(Math.max.apply(null, samples)),
        q1Ms:round(quartile(samples, 0.25)), q3Ms:round(quartile(samples, 0.75)),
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
      conditionalModifierSeason:null, treasurySeason:null, marketSeason:null,
      navDomContentLoadedMs:null, errors:[] };
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav) out.navDomContentLoadedMs = round(nav.domContentLoadedEventEnd);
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
    if (s.date) {
      const origDay = s.date.day;
      s.date.day = 2;
      try {
        out.modifierTick.watchDay = repeat(function () {
          for (let i = 0; i < TICKS; i++) FB.modifierTick(s);
        }, TICKS);
      } finally { s.date.day = origDay; }
    }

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
    if (typeof FB.conditionalModifierSeason === 'function') {
      const origTurn = s.turn;
      let toggle = 0;
      try {
        out.conditionalModifierSeason = repeat(function () {
          toggle = 1 - toggle;
          s.turn = origTurn + toggle;
          return FB.conditionalModifierSeason(s);
        }, 1);
      } catch (error) {
        out.errors.push('conditionalModifierSeason: ' + error.message);
      } finally { s.turn = origTurn; }
    }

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
    const base = BASELINE[id];
    const budget = {
      bookmark:id, limitRatio:BUDGET_RATIO,
      modBonusTax:budgetRow(base.modBonusTaxUs, result.modBonus.tax, 'medianMicrosPerCall'),
      modBonusLevy:budgetRow(base.modBonusLevyUs, result.modBonus.levy, 'medianMicrosPerCall'),
      modBonusMarketProduction:budgetRow(base.modBonusMarketProductionUs, result.modBonus.marketProduction, 'medianMicrosPerCall'),
      modBonusAllKeys:budgetRow(base.modBonusAllKeysUs, result.modBonus.allKeys, 'medianMicrosPerCall'),
      modBonusLoadedAllKeys:budgetRow(base.modBonusLoadedAllKeysUs, result.modBonus.loadedAllKeys, 'medianMicrosPerCall'),
      settlementsOf:budgetRow(base.settlementsOfUs, result.settlementsOf, 'medianMicrosPerCall'),
      treasurySeason:budgetRow(base.treasurySeasonMs, result.treasurySeason, 'medianMs'),
      marketSeason:budgetRow(base.marketSeasonMs, result.marketSeason, 'medianMs'),
      conditionalModifierSeasonMs:result.conditionalModifierSeason ? result.conditionalModifierSeason.medianMs : null,
      modifierTickWatchDayUs:result.modifierTick.watchDay ? result.modifierTick.watchDay.medianMicrosPerCall : null,
      navDomContentLoadedMs:result.navDomContentLoadedMs
    };
    console.log('Local life budget ' + JSON.stringify(budget));
    testInfo.annotations.push({ type:'local-life-budget-' + id, description:JSON.stringify(budget) });
    expect(result.errors).toEqual([]);
    expect(result.playableCounties).toBeGreaterThan(10);
    expect(result.settlementsOfSettlements).toBeGreaterThan(0);
    expect(result.modifiersAdded).toBeGreaterThan(0);
    [result.modBonus.allKeys, result.modBonus.loadedAllKeys, result.settlementsOf,
      result.modifierTick.cached, result.modifierTick.watchDay, result.modifierTick.afterChange,
      result.conditionalModifierSeason, result.treasurySeason, result.marketSeason].forEach(function (row) {
      expect(row).not.toBeNull();
      expect(Number.isFinite(row.medianMs)).toBe(true);
    });
  });
}
