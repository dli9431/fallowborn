'use strict';
/* Economy baseline diagnostic (performance diagnosis, not a behaviour gate).

   Times the hot economy paths on three dated starts that carry wars and several
   hosts in the field: a late antique start (476), 867 and 1066. Each case starts
   a fresh campaign, stages ordinary wars between the largest unattached realms
   with two hosts each (one at home, one in the enemy's land), then repeats each
   measured pass for a stable median:
     - the daily supply pass of the army tick, per host-day, read from the
       profiler's own "Army phase: supply" row and "Workload: host-days" counter;
     - FB.marketSeason, forced to re-run by clearing its once-per-turn marker;
     - the treasury seasonal pass, forced to re-run by clearing its settled period;
     - FB.playerTaxParts.
   It changes no runtime file and asserts only that the staging reached real work
   (wars, hosts, samples). The numbers are printed on one "EC01 baseline" line per
   start and attached as JSON, for comparison by the later measured-budget card on
   the same CI runner type. Nightly season medians come from the nightly
   season-timing report (tests/e2e/measure/season-timing.js), not from this spec.

   Measured budget: each case also compares its medians with the recorded
   baseline medians below (same spec, same repeats, same CI runner type) and
   prints one "Economy budget" line per start with the ratio, the run's own
   noise (interquartile range over the median) and whether the metric is within
   max(1.05, 1 + noise) of its baseline. The comparison is reported, not
   asserted: single CI runs are too noisy for a hard timing gate. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/armies.js', 'js/logistics.js', 'js/market.js', 'js/treasury.js', 'js/actions.js', 'js/wars.js',
  'js/main.js', 'js/day_phases.js', 'js/civic_transactions.js', 'js/story_opening_goals.js',
  'js/station.js', 'js/modifiers.js', 'js/economy.js', 'data/economy.js', 'data/markets.js',
  'js/fiscal.js', 'js/government_revenue.js', 'data/supply_traditions.js', 'data/tax_sources.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame, FRESH_JOURNEYS } = require('../support/game/parity');

// Every start boots its own campaign in a fresh page.
test.describe.configure({ mode:'parallel' });

const STARTS = [
  { label:'late antique 476', bookmark:'476', scenario:'federate_476' },
  { label:'867', bookmark:'867', scenario:'baron' },
  { label:'1066', bookmark:'1066', scenario:'baron' }
];
const REPEATS = { supply:5, supplyDays:6, season:9, tax:12, taxBatch:5, fineBatch:100 };
/* Baseline medians in ms, recorded by this spec before the economy data
   systems landed (https://github.com/dli9431/fallowborn/actions/runs/48912664392). */
const BASELINE = {
  '476':  { supplyPerHostDay:0.075, marketSeason:9.6,  treasurySeason:90.8, playerTaxParts:0.29 },
  '867':  { supplyPerHostDay:0.106, marketSeason:13.6, treasurySeason:52.7, playerTaxParts:0.16 },
  '1066': { supplyPerHostDay:0.078, marketSeason:8.0,  treasurySeason:44.2, playerTaxParts:0.17 }
};
const BUDGET_RATIO = 1.05;

function budgetRow(base, current) {
  if (!current || current.median === null || !base) return { base:base, median:null, ratio:null, noise:null, within:null };
  const ratio = current.median / base;
  const noise = current.median > 0 && current.q3 !== null ? (current.q3 - current.q1) / current.median : 0;
  const limit = Math.max(BUDGET_RATIO, 1 + noise);
  const r = function (n) { return Math.round(n * 1000) / 1000; };
  return { base:base, median:current.median, ratio:r(ratio), noise:r(noise), limit:r(limit), within:ratio <= limit };
}

for (const start of STARTS) {
  test('economy baseline: ' + start.label, async function ({ page }, testInfo) {
    const journey = FRESH_JOURNEYS.find(function (row) {
      return row.bookmark === start.bookmark && row.scenario === start.scenario;
    });
    expect(journey, 'Parity journey for ' + start.label).toBeTruthy();
    await startParityGame(page, testInfo, journey);

    const result = await page.evaluate(function (opts) {
      const s = FB.state;
      const now = function () { return performance.now(); };
      function median(values) {
        if (!values.length) return null;
        const sorted = values.slice().sort(function (a, b) { return a - b; });
        const mid = sorted.length >> 1;
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      }
      function round(n) { return n === null || n === undefined ? null : Math.round(n * 1000) / 1000; }
      function stats(values) {
        return { n:values.length, median:round(median(values)),
          min:values.length ? round(Math.min.apply(null, values)) : null,
          max:values.length ? round(Math.max.apply(null, values)) : null,
          q1:quartile(values, 0.25), q3:quartile(values, 0.75) };
      }
      function quartile(values, at) {
        if (!values.length) return null;
        const sorted = values.slice().sort(function (a, b) { return a - b; });
        const pos = (sorted.length - 1) * at, lo = Math.floor(pos), hi = Math.ceil(pos);
        return round(sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo));
      }
      const errors = [];
      function note(where, error) {
        if (errors.length < 8) errors.push(where + ': ' + String(error && error.message || error));
      }

      /* Stage ordinary wars between the largest unattached realms. */
      const owned = Object.create(null);
      Object.keys(s.owner).forEach(function (pid) {
        const rid = s.owner[pid];
        if (rid) (owned[rid] || (owned[rid] = [])).push(pid);
      });
      const candidates = Object.keys(s.realms).filter(function (id) {
        const r = s.realms[id];
        return id !== 'player' && r.alive && !r.liege && !r.nonTerritorial && r.capital &&
          s.owner[r.capital] === id && owned[id] && owned[id].length;
      }).sort(function (a, b) {
        return owned[b].length - owned[a].length || (a < b ? -1 : a > b ? 1 : 0);
      }).slice(0, 8);
      if (FB.treasuryInitialize && !s.treasuryAccounting) FB.treasuryInitialize(s);
      candidates.forEach(function (id) {
        const row = s.realms[id].treasury;
        if (row) { row.gold = 1000000; row.recoverUntil = 0; }
      });
      const wars = [];
      for (let i = 0; i + 1 < candidates.length; i += 2) {
        const a = candidates[i], b = candidates[i + 1];
        const war = FB.registerOrdinaryWar(s, a, { enemy:b, target:s.realms[b].capital,
          legacy:false, casus:{ type:'aggression' } });
        if (war) wars.push({ war:war, a:a, b:b });
      }
      function foreignCounty(inRealm) {
        const list = owned[inRealm].filter(function (pid) { return pid !== s.realms[inRealm].capital; });
        return list.length ? list[0] : s.realms[inRealm].capital;
      }
      function stageHosts() {
        const hosts = [];
        let n = 0;
        function host(realm, at, war) {
          const men = 1200;
          hosts.push({ id:'ec01_host_' + (++n), realm:realm, at:at, from:at, warId:war.id,
            men:men, size:men, units:{ levy:men, arch:0, cav:0, ret:0, mercs:0 },
            path:[], moveLeft:0, goal:null, supply:100 });
        }
        wars.forEach(function (row) {
          host(row.a, s.realms[row.a].capital, row.war);
          host(row.b, s.realms[row.b].capital, row.war);
          host(row.a, foreignCounty(row.b), row.war);
          host(row.b, foreignCounty(row.a), row.war);
        });
        s.armies = hosts; s.armyDown = {}; s.armyDetachmentDown = {};
        return hosts.length;
      }

      /* Profiler stand-in with the same enter/leave/count contract as the game's
         fast-forward profiler, scoped to this function and always restored. */
      const rows = Object.create(null), counters = Object.create(null), stack = [];
      const timer = {
        enter:function (label) {
          const entry = { label:label, started:now(), children:0 };
          stack.push(entry);
          return entry;
        },
        leave:function (entry) {
          const elapsed = now() - entry.started;
          stack.pop();
          if (stack.length) stack[stack.length - 1].children += elapsed;
          const row = rows[entry.label] || (rows[entry.label] = { calls:0, totalMs:0, selfMs:0 });
          row.calls++; row.totalMs += elapsed; row.selfMs += elapsed - entry.children;
        },
        repeat:function () {},
        count:function (label, amount) { counters[label] = (counters[label] || 0) + (amount === undefined ? 1 : amount); }
      };
      const prior = FB.game._fastForwardTiming;
      const supplyPerHost = [], supplyPhaseDay = [], armyTickDay = [];
      let stagedHosts = 0, hostDays = 0, supplyMs = 0, endHosts = 0, endMen = 0;
      FB.game._fastForwardTiming = timer;
      try {
        for (let r = 0; r < opts.supply; r++) {
          stagedHosts = stageHosts();
          for (let d = 0; d < opts.supplyDays; d++) {
            s.turn++;
            const beforeMs = rows['Army phase: supply'] ? rows['Army phase: supply'].totalMs : 0;
            const beforeDays = counters['Workload: host-days'] || 0;
            const t0 = now();
            try { FB.armyTick(s); } catch (error) { note('armyTick', error); }
            const total = now() - t0;
            const phaseMs = (rows['Army phase: supply'] ? rows['Army phase: supply'].totalMs : 0) - beforeMs;
            const days = (counters['Workload: host-days'] || 0) - beforeDays;
            if (days > 0) {
              supplyPerHost.push(phaseMs / days); supplyPhaseDay.push(phaseMs); armyTickDay.push(total);
              hostDays += days; supplyMs += phaseMs;
            }
          }
        }
        endHosts = s.armies.length;
        endMen = s.armies.reduce(function (n, h) { return n + (h.men || 0); }, 0);
      } finally {
        if (prior === undefined) delete FB.game._fastForwardTiming; else FB.game._fastForwardTiming = prior;
      }

      /* One seasonal pass is idempotent per turn or period, so each repeat clears
         that marker first. State drifts slightly between repeats; the work does not. */
      const market = FB.ensureMarket(s);
      const marketMs = [];
      for (let r = 0; r < opts.season; r++) {
        if (!market) break;
        market.lastTurn = null;
        const t0 = now();
        try { FB.marketSeason(s); } catch (error) { note('marketSeason', error); }
        const elapsed = now() - t0;
        if (market.lastTurn === s.turn) marketMs.push(elapsed);
      }
      const landed = !!(FB.station && FB.station.isLanded && FB.station.isLanded(s.player, s));
      const treasuryMs = [];
      if (!s.treasuryAccounting && FB.treasuryInitialize) FB.treasuryInitialize(s);
      for (let r = 0; r < opts.season; r++) {
        if (!s.treasuryAccounting) break;
        s.treasuryAccounting.lastSettledSeason = null;
        let parts = null;
        try { parts = landed ? FB.playerTaxParts(s) : null; } catch (error) { note('playerTaxParts for treasury', error); }
        const t0 = now();
        let settled = false;
        try { settled = FB.treasurySeason(s, parts); } catch (error) { note('treasurySeason', error); }
        const elapsed = now() - t0;
        if (settled) treasuryMs.push(elapsed);
      }
      const taxMs = [];
      let taxTotal = null;
      for (let r = 0; r < opts.tax; r++) {
        const t0 = now();
        try {
          for (let k = 0; k < opts.taxBatch; k++) taxTotal = FB.playerTaxParts(s).total;
          taxMs.push((now() - t0) / opts.taxBatch);
        } catch (error) { note('playerTaxParts', error); break; }
      }
      /* The baseline tax figure sits near the timer's resolution, so the same
         call is also timed in larger batches, beside the typed tax source pass
         it now includes (FB.taxSourceRevenue with the call's shared settlement
         context) and the customary settlement assessment it starts from. */
      const fine = { tax:[], typed:[], customary:[] };
      let typedLines = null;
      if (FB.taxSourceRevenue && FB.settlementActorFiscal) {
        try {
          const context = {};
          const customary = FB.settlementActorFiscal(s, 'player', context).tax;
          typedLines = FB.taxSourceRevenue(s, 'player', customary, context).lines.map(function (line) { return line.id; });
          for (let r = 0; r < opts.tax; r++) {
            let t0 = now();
            for (let k = 0; k < opts.fineBatch; k++) FB.playerTaxParts(s);
            fine.tax.push((now() - t0) / opts.fineBatch);
            t0 = now();
            for (let k = 0; k < opts.fineBatch; k++) FB.taxSourceRevenue(s, 'player', customary, context);
            fine.typed.push((now() - t0) / opts.fineBatch);
            t0 = now();
            for (let k = 0; k < opts.fineBatch; k++) FB.settlementActorFiscal(s, 'player', {});
            fine.customary.push((now() - t0) / opts.fineBatch);
          }
        } catch (error) { note('fine tax timing', error); }
      }

      return {
        workload:{ realms:Object.keys(s.realms).length, wars:wars.length, stagedHosts:stagedHosts,
          endHosts:endHosts, endMen:endMen, landed:landed, taxTotal:taxTotal,
          counties:Object.keys(s.owner).length, characters:Object.keys(s.chars).length },
        supply:{ perHostDayMs:stats(supplyPerHost), phasePerDayMs:stats(supplyPhaseDay),
          armyTickDayMs:stats(armyTickDay), hostDays:hostDays,
          aggregatePerHostDayMs:hostDays ? round(supplyMs / hostDays) : null },
        marketSeasonMs:stats(marketMs), treasurySeasonMs:stats(treasuryMs), playerTaxPartsMs:stats(taxMs),
        fineTax:{ batch:opts.fineBatch, playerTaxPartsMs:stats(fine.tax), taxSourceRevenueMs:stats(fine.typed),
          settlementActorFiscalMs:stats(fine.customary), typedLines:typedLines },
        errors:errors
      };
    }, REPEATS);

    const summary = { start:start.label, bookmark:start.bookmark, scenario:start.scenario,
      repeats:REPEATS, result:result };
    console.log('EC01 baseline ' + JSON.stringify(summary));
    await testInfo.attach('economy-baseline-' + start.bookmark + '.json', {
      body:Buffer.from(JSON.stringify(summary, null, 2), 'utf8'), contentType:'application/json'
    });
    const base = BASELINE[start.bookmark];
    const budget = { start:start.label, limitRatio:BUDGET_RATIO,
      supplyPerHostDay:budgetRow(base.supplyPerHostDay, result.supply.perHostDayMs),
      marketSeason:budgetRow(base.marketSeason, result.marketSeasonMs),
      treasurySeason:budgetRow(base.treasurySeason, result.treasurySeasonMs),
      playerTaxParts:budgetRow(base.playerTaxParts, result.playerTaxPartsMs),
      fineTax:{ playerTaxParts:result.fineTax.playerTaxPartsMs.median,
        taxSourceRevenue:result.fineTax.taxSourceRevenueMs.median,
        settlementActorFiscal:result.fineTax.settlementActorFiscalMs.median,
        typedShare:result.fineTax.playerTaxPartsMs.median && result.fineTax.taxSourceRevenueMs.median !== null
          ? Math.round(result.fineTax.taxSourceRevenueMs.median / result.fineTax.playerTaxPartsMs.median * 1000) / 1000 : null } };
    console.log('Economy budget ' + JSON.stringify(budget));
    testInfo.annotations.push({ type:'economy-budget', description:JSON.stringify(budget) });

    expect(result.workload.wars, 'Staged wars').toBeGreaterThan(0);
    expect(result.workload.stagedHosts, 'Staged hosts').toBeGreaterThanOrEqual(4);
    expect(result.supply.hostDays, 'Host-days in the supply pass').toBeGreaterThan(0);
    expect(result.supply.perHostDayMs.n, 'Supply samples').toBeGreaterThan(0);
    expect(result.marketSeasonMs.n, 'marketSeason samples').toBeGreaterThan(0);
    expect(result.treasurySeasonMs.n, 'Treasury seasonal samples').toBeGreaterThan(0);
    expect(result.playerTaxPartsMs.n, 'playerTaxParts samples').toBeGreaterThan(0);
  });
}
