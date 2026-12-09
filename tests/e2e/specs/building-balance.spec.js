'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'index.html', 'data/map_data.js', 'data/cultures.js', 'data/technology.js',
  'data/buildings_general.js', 'data/buildings_late_antique.js', 'data/buildings_early_medieval.js',
  'data/buildings_high_medieval.js', 'data/buildings_landmarks.js',
  'data/bookmark_sources.js', 'data/bookmark_manifest.js', 'data/bookmark_476_wider.js', 'data/bookmark_493_world.js',
  'data/bookmark_634.js', 'data/government_rollout.js', 'data/islamic_rollout.js', 'data/starts_york_wessex_867.js',
  'data/bookmark_church_rulers.js', 'data/bookmark_1096_western_expeditions.js',
  'js/actions.js', 'js/building_operations.js', 'js/fortifications.js', 'js/world.js', 'js/station.js',
  'js/bookmark_sources.js', 'js/bookmark_composition.js', 'js/main.js', 'js/population.js', 'js/treasury.js'
]);

const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

/* A rough yearly gold-equivalent worth for each field a building gives. The
   weights only rank buildings against each other: they are fitted so the
   older ordinary buildings sit close together. One-time gains (development,
   people, prestige) count little, ongoing ones (tax, piety, research, levies,
   people capacity and protection) count fully, and a ruler's personal prestige
   counts as ongoing. A special effect adds a modest credit. */
const WEIGHTS = {
  tax:1, levy:0.04, retinue:0.15, archers:0.06, piety:0.8, research:6, migrationAttraction:0.6,
  populationCapacity:20, populationFamineProtection:8, populationCrisisProtection:10, communityFaithPressure:3,
  prestige:0.05, dev:0.4, pop:0.05, battle:20, edu:20, health:200
};
/* The eighteen ordinary buildings that predate the cultural files. */
const REFERENCE = ['mill', 'granary', 'bridge', 'market', 'temple', 'harbor', 'library', 'keep', 'barracks',
  'archery_butts', 'university', 'cathedral', 'guildhall', 'arsenal', 'foundry', 'windmill', 'hospital', 'exchange'];

/* The yearly AI building counters recorded by the card that taught realms to
   choose special buildings (51 buildings, before the cultural files). */
const EARLIER_COUNTERS = { siteChecks:621, priceQuotes:311, rankings:311, rankedEntries:9952 };

/* Bounds each start must keep. */
const LIMITS = {
  band:{ low:0.45, high:1.6 },          // value per gold, against the older buildings' median
  specialVersusGeneral:0.8,             // median special value per gold, against the median general building
  landmark:{ low:0.4, high:1.5 },       // landmark value, against the three best older buildings together
  pair:{ low:0.5, high:2.5 },           // the best two landmarks together, against the same three
  majorCounties:25,
  generalToward:12, specialToward:1, specialShare:0.4,
  landmarkTax:1.5, landmarkLevy:0.75,   // a standing landmark, against the base tax and levy of its holder's whole realm
  pairTax:{ low:0.2, high:1.0 }, pairLevy:0.5   // the two strongest landmarks, against their two counties' base
};

test('every general, special and landmark building keeps its cost in step with its value against the older buildings',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (input) {
      const W = input.weights;
      function worth(d, ongoing) {
        let total = 0;
        Object.keys(W).forEach(function (key) {
          const n = Number(d && d[key]);
          if (isFinite(n) && n) total += (ongoing && key === 'prestige' ? 0.5 : W[key]) * n;
        });
        const sp = d && d.special;
        if (sp && sp.kind === 'unit') total += 0.15 * (sp.men || 0);
        if (sp && sp.kind === 'school') total += 20 * (sp.edu || 0);
        if (sp && sp.kind === 'pilgrimage') total += 0.25 * (sp.goldCap || 0);
        return total;
      }
      function full(def) {
        const a = def.affinity;
        return worth(def, false) + (a ? worth(a.rulerBonus, true) + worth(a.countyBonus, false) : 0);
      }
      function median(list) {
        const a = list.slice().sort(function (x, y) { return x - y; }), m = a.length >> 1;
        return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
      }
      const missing = input.reference.filter(function (id) { return !FBDATA.buildings[id]; });
      const refValues = input.reference.filter(function (id) { return FBDATA.buildings[id]; }).map(function (id) {
        return { id:id, value:worth(FBDATA.buildings[id], false), cost:FBDATA.buildings[id].cost };
      });
      const refRatio = median(refValues.map(function (r) { return r.value / r.cost; }));
      const topThree = refValues.map(function (r) { return r.value; }).sort(function (x, y) { return y - x; })
        .slice(0, 3).reduce(function (n, v) { return n + v; }, 0);
      const out = { missing:missing, refRatio:refRatio, topThree:topThree, general:[], special:[], landmark:[] };
      const tables = { general:['general'], special:['late_antique', 'early_medieval', 'high_medieval'], landmark:['landmarks'] };
      Object.keys(tables).forEach(function (kind) {
        tables[kind].forEach(function (name) {
          Object.keys(FBDATA['buildings_' + name]).forEach(function (id) {
            const def = FBDATA.buildings[id], value = full(def);
            out[kind].push({ id:id, cost:def.cost, upkeep:def.upkeep, value:Math.round(value * 100) / 100,
              ratio:Math.round(value / def.cost * 1000) / 1000 });
          });
        });
      });
      out.generalMedian = median(out.general.map(function (r) { return r.ratio; }));
      out.specialMedian = median(out.special.map(function (r) { return r.ratio; }));
      return out;
    }, { weights:WEIGHTS, reference:REFERENCE });
    console.log('Building balance, value per gold: ' + JSON.stringify({ refRatio:result.refRatio, topThree:result.topThree,
      generalMedian:result.generalMedian, specialMedian:result.specialMedian }));
    info.annotations.push({ type:'building-balance-values', description:JSON.stringify(result) });
    expect(result.missing).toEqual([]);
    expect(result.general.length).toBeGreaterThan(0);
    expect(result.special.length).toBeGreaterThan(0);
    expect(result.landmark.length).toBeGreaterThan(0);
    const low = result.refRatio * LIMITS.band.low, high = result.refRatio * LIMITS.band.high;
    ['general', 'special'].forEach(function (kind) {
      const outliers = result[kind].filter(function (r) { return r.ratio < low || r.ratio > high; })
        .map(function (r) { return r.id + ' ' + r.ratio; });
      expect(outliers, kind + ' buildings outside ' + low.toFixed(3) + ' to ' + high.toFixed(3) + ' per gold').toEqual([]);
    });
    // Both bonuses together are at least as good as an ordinary building of the same price.
    expect(result.specialMedian).toBeGreaterThanOrEqual(result.generalMedian * LIMITS.specialVersusGeneral);
    // A landmark is worth about three of the best older buildings, and two together stay under a ceiling.
    const landmarkOutliers = result.landmark.filter(function (r) {
      return r.value < result.topThree * LIMITS.landmark.low || r.value > result.topThree * LIMITS.landmark.high;
    }).map(function (r) { return r.id + ' ' + r.value; });
    expect(landmarkOutliers, 'landmarks outside ' + (result.topThree * LIMITS.landmark.low).toFixed(1) + ' to ' +
      (result.topThree * LIMITS.landmark.high).toFixed(1)).toEqual([]);
    const best = result.landmark.map(function (r) { return r.value; }).sort(function (x, y) { return y - x; });
    const pair = best[0] + best[1];
    expect(pair, 'the two strongest landmarks together').toBeGreaterThanOrEqual(result.topThree * LIMITS.pair.low);
    expect(pair, 'the two strongest landmarks together').toBeLessThanOrEqual(result.topThree * LIMITS.pair.high);
    // Upkeep never outruns what a building returns.
    const heavy = [].concat(result.general, result.special, result.landmark).filter(function (r) {
      return r.upkeep > r.value;
    }).map(function (r) { return r.id + ' upkeep ' + r.upkeep + ' value ' + r.value; });
    expect(heavy).toEqual([]);
  });

/* One fresh world with no player: how many general and special buildings a
   typical local ruler can build now or work toward, whether each major culture
   and religion has a special building, and what the standing landmarks and the
   strongest pair of them add against a county's and a duke's own income. */
async function measureStart(page, id) {
  return page.evaluate(function (input) {
    return new Promise(function (resolve, reject) {
      const raw = FBDATA.bookmarks[input.id];
      if (!raw) { reject(new Error('Withheld ' + input.id + ': ' + JSON.stringify(FB.bookmarkRuntimeDiagnostics()))); return; }
      raw.hidden = false;
      FB.activateBookmark(input.id, null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { seed:'BUILDING-BALANCE', bookmarkId:input.id };
          if (FB.game.startObserve() === false) throw new Error('Observer start was rejected for ' + input.id);
          FB.game.setPaused(true);
          resolve(measure());
        } catch (failure) { reject(failure); }
      });
      function median(list) {
        if (!list.length) return 0;
        const a = list.slice().sort(function (x, y) { return x - y; }), m = a.length >> 1;
        return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
      }
      function measure() {
        const s = FB.state, year = s.date.year, B = FBDATA.balance || {}, rate = B.taxPerDev || 1.5;
        const general = Object.keys(FBDATA.buildings_general);
        const special = Object.keys(FBDATA.buildings_late_antique).concat(Object.keys(FBDATA.buildings_early_medieval),
          Object.keys(FBDATA.buildings_high_medieval));
        const landmarks = Object.keys(FBDATA.buildings_landmarks);
        const groups = { general:general, special:special };
        function open(def) {
          const ap = def.applicability || {};
          return (ap.yearMin === undefined || ap.yearMin <= year) && (ap.yearMax === undefined || year <= ap.yearMax);
        }
        function heldCounties(rid) {
          return FB.realmHeldCounties(s, rid).filter(function (pid) {
            const p = FB.world.byId[pid];
            return p && !p.wasteland;
          }).sort();
        }
        const rows = [], anywhere = { general:{}, special:{} };
        Object.keys(s.realms).sort().forEach(function (rid) {
          const realm = s.realms[rid];
          if (rid === 'player' || !realm || !realm.alive) return;
          const held = heldCounties(rid).slice(0, 4);
          if (!held.length) return;
          const actor = FB.settlementActor(s, rid);
          const row = { id:rid, counties:held.length, general:{ ready:0, toward:0 }, special:{ ready:0, toward:0 } };
          Object.keys(groups).forEach(function (kind) {
            groups[kind].forEach(function (bid) {
              const def = FBDATA.buildings[bid];
              if (!open(def)) return;
              let toward = false, ready = false;
              held.forEach(function (pid) {
                const pr = FB.world.byId[pid];
                if (def.coastal && !pr.coastal) return;
                if (def.terrains && def.terrains.indexOf(pr.terrain) < 0) return;
                if (!FB.buildingApplicabilityStatus(s, pid, bid, actor).ready) return;
                if (def.affinity && !FB.buildingAffinityStatus(s, pid, 0, bid, def).constructable) return;
                toward = true;
                if (!ready && FB.aiCanBuildAt(s, rid, pid, 0, bid)) ready = true;
              });
              if (toward) { row[kind].toward++; anywhere[kind][bid] = true; }
              if (ready) row[kind].ready++;
            });
          });
          rows.push(row);
        });
        function summary(kind, field) {
          const list = rows.map(function (r) { return r[kind][field]; });
          return { median:median(list), min:Math.min.apply(null, list), max:Math.max.apply(null, list) };
        }
        const typical = {
          realms:rows.length,
          generalToward:summary('general', 'toward'), generalReady:summary('general', 'ready'),
          specialToward:summary('special', 'toward'), specialReady:summary('special', 'ready'),
          specialShare:rows.filter(function (r) { return r.special.toward > 0; }).length / (rows.length || 1),
          generalOpen:general.filter(function (bid) { return open(FBDATA.buildings[bid]); }).length,
          specialOpen:special.filter(function (bid) { return open(FBDATA.buildings[bid]); }).length,
          generalSomewhere:Object.keys(anywhere.general).length, specialSomewhere:Object.keys(anywhere.special).length
        };

        // Major cultures and religions: the main residents of three or more counties.
        const cultures = {}, faiths = {};
        FB.world.provs.forEach(function (p) {
          if (p.wasteland) return;
          const c = FB.countyCulture(s, p.id), f = FB.countyReligion(s, p.id);
          if (c) cultures[c] = (cultures[c] || 0) + 1;
          if (f) faiths[f] = (faiths[f] || 0) + 1;
        });
        function covers(kind, value, openOnly) {
          return special.some(function (bid) {
            const def = FBDATA.buildings[bid], a = def.affinity, names = a && a[kind];
            if (!names || openOnly && !open(def)) return false;
            return names.some(function (n) {
              return kind === 'cultures' ? FB.cultureIsA(value, n, s) : FB.faithIsA(value, n, s);
            });
          });
        }
        const coverage = { cultures:[], faiths:[], traditions:{}, groups:{} };
        Object.keys(cultures).filter(function (c) { return cultures[c] >= 3; }).sort().forEach(function (c) {
          const family = FB.cultureGroup(c, s) || 'other', any = covers('cultures', c, false);
          coverage.cultures.push({ id:c, counties:cultures[c], family:family, any:any, open:covers('cultures', c, true) });
          const row = coverage.traditions[family] || (coverage.traditions[family] = { counties:0, covered:[], uncovered:[] });
          row.counties += cultures[c];
          row[any ? 'covered' : 'uncovered'].push(c);
        });
        Object.keys(faiths).filter(function (f) { return faiths[f] >= 3; }).sort().forEach(function (f) {
          const family = FB.faithGroup(f, s) || 'other', any = covers('faiths', f, false);
          coverage.faiths.push({ id:f, counties:faiths[f], family:family, any:any, open:covers('faiths', f, true) });
          const row = coverage.groups[family] || (coverage.groups[family] = { counties:0, covered:[], uncovered:[] });
          row.counties += faiths[f];
          row[any ? 'covered' : 'uncovered'].push(f);
        });
        function realmBase(pid) {
          const rid = s.owner[pid], held = rid && s.realms[rid] ? heldCounties(rid) : [pid];
          return { tax:held.reduce(function (n, id) { return n + FB.countyTaxBase(s, id, rate, 0); }, 0),
            levy:held.reduce(function (n, id) { return n + FB.domainCountyLevyBase(s, id); }, 0), counties:held.length };
        }

        // Landmarks that stand at the start, against their own county's base income.
        const standing = [];
        Object.keys(s.buildings).sort().forEach(function (pid) {
          (s.buildings[pid] || []).forEach(function (r) {
            const def = r && FBDATA.buildings[r.id];
            if (!def || !def.landmark || !FB.world.byId[pid]) return;
            const status = FB.buildingAffinityStatus(s, pid, r.s, r.id, def), realm = realmBase(pid);
            const taxBase = FB.countyTaxBase(s, pid, rate, 0), levyBase = FB.domainCountyLevyBase(s, pid);
            const tax = FB.buildingBonusIn(s, pid, 'tax'), levy = FB.buildingBonusIn(s, pid, 'levy') +
              FB.buildingBonusIn(s, pid, 'retinue');
            standing.push({ id:r.id, county:pid, ruined:!!r.ruined, match:status.code, tax:tax, taxBase:taxBase,
              taxRatio:taxBase ? tax / taxBase : 0, levy:levy, levyBase:levyBase, levyRatio:levyBase ? levy / levyBase : 0,
              realmCounties:realm.counties, realmTax:realm.tax, realmTaxRatio:realm.tax ? tax / realm.tax : 0,
              realmLevy:realm.levy, realmLevyRatio:realm.levy ? levy / realm.levy : 0,
              research:FB.buildingBonusIn(s, pid, 'research') });
          });
        });

        // The strongest two landmarks together, against a typical duke's own base income.
        function effect(def) {
          const cb = def.affinity && def.affinity.countyBonus || {}, out = {};
          ['tax', 'levy', 'retinue', 'research', 'piety'].forEach(function (key) {
            out[key] = (Number(def[key]) || 0) + (Number(cb[key]) || 0);
          });
          return out;
        }
        function score(e) { return e.tax + 0.04 * e.levy + 0.15 * e.retinue + 6 * e.research + 0.8 * e.piety; }
        const ranked = landmarks.filter(function (bid) { return FB.world.byId[FBDATA.buildings[bid].landmark.county]; })
          .map(function (bid) { return { id:bid, e:effect(FBDATA.buildings[bid]), county:FBDATA.buildings[bid].landmark.county }; })
          .sort(function (a, b) { return score(b.e) - score(a.e) || (a.id < b.id ? -1 : 1); });
        const pair = { ids:[ranked[0].id, ranked[1].id], tax:0, levy:0, retinue:0, research:0, piety:0,
          baseTax:FB.countyTaxBase(s, ranked[0].county, rate, 0) + FB.countyTaxBase(s, ranked[1].county, rate, 0),
          baseLevy:FB.domainCountyLevyBase(s, ranked[0].county) + FB.domainCountyLevyBase(s, ranked[1].county) };
        [ranked[0].e, ranked[1].e].forEach(function (e) {
          Object.keys(e).forEach(function (key) { pair[key] += e[key]; });
        });
        pair.taxRatio = pair.baseTax ? pair.tax / pair.baseTax : 0;
        pair.levyRatio = pair.baseLevy ? (pair.levy + pair.retinue) / pair.baseLevy : 0;
        let dukes = [], floor = 5;
        for (; floor >= 4 && !dukes.length; floor--) {
          dukes = Object.keys(s.realms).filter(function (rid) {
            const realm = s.realms[rid];
            return rid !== 'player' && realm && realm.alive && (FB.realmRank.tier(realm, s) || 0) >= floor &&
              heldCounties(rid).length >= 2;
          }).sort(function (a, b) { return heldCounties(a).length - heldCounties(b).length || (a < b ? -1 : 1); });
        }
        let duke = null;
        if (dukes.length) {
          const rid = dukes[dukes.length >> 1], held = heldCounties(rid);
          const tax = held.reduce(function (n, pid) { return n + FB.countyTaxBase(s, pid, rate, 0); }, 0);
          const levy = held.reduce(function (n, pid) { return n + FB.domainCountyLevyBase(s, pid); }, 0);
          duke = { id:rid, tier:FB.realmRank.tier(s.realms[rid], s), counties:held.length, tax:tax, levy:levy,
            pairTaxRatio:tax ? pair.tax / tax : 0, candidates:dukes.length };
        }
        return { year:year, typical:typical, coverage:coverage, standing:standing, pair:pair, duke:duke };
      }
    });
  }, { id:id });
}

function round(n) { return Math.round(n * 1000) / 1000; }

for (const id of STARTS) {
  test('the ' + id + ' start gives a typical local ruler general and special buildings, covers its major cultures and keeps landmark income reasonable',
    async function ({ page }, info) {
      await openGame(page, info);
      const r = await measureStart(page, id);
      const brief = { year:r.year, typical:r.typical, standing:r.standing.map(function (row) {
        return row.id + ' ' + row.match + (row.ruined ? ' ruined' : '') + ' tax ' + round(row.tax) + '/' + round(row.taxBase) +
          ' (realm ' + round(row.realmTax) + ' in ' + row.realmCounties + ') levy ' + round(row.levy) + '/' + round(row.levyBase) +
          ' (realm ' + round(row.realmLevy) + ') research ' + row.research;
      }), pair:r.pair, duke:r.duke, traditions:r.coverage.traditions, groups:r.coverage.groups, uncovered:{
        cultures:r.coverage.cultures.filter(function (c) { return !c.any; }).map(function (c) { return c.id + ' ' + c.counties; }),
        faiths:r.coverage.faiths.filter(function (f) { return !f.any; }).map(function (f) { return f.id + ' ' + f.counties; }),
        closedCultures:r.coverage.cultures.filter(function (c) { return c.any && !c.open; }).map(function (c) { return c.id; }),
        closedFaiths:r.coverage.faiths.filter(function (f) { return f.any && !f.open; }).map(function (f) { return f.id; })
      } };
      console.log('Building balance ' + id + ': ' + JSON.stringify(brief));
      info.annotations.push({ type:'building-balance-' + id, description:JSON.stringify(brief) });

      const t = r.typical;
      expect(t.realms, id + ' realms measured').toBeGreaterThan(4);
      expect(t.generalOpen, id + ' general buildings open').toBeGreaterThan(0);
      expect(t.generalToward.median, id + ' general buildings a typical ruler can work toward')
        .toBeGreaterThanOrEqual(LIMITS.generalToward);
      expect(t.specialToward.median, id + ' special buildings a typical ruler can work toward')
        .toBeGreaterThanOrEqual(LIMITS.specialToward);
      expect(t.specialShare, id + ' share of rulers with a special building to work toward')
        .toBeGreaterThanOrEqual(LIMITS.specialShare);
      expect(t.generalReady.max, id + ' some ruler can build a general building now').toBeGreaterThan(0);

      // Every major culture tradition and religion group has at least one special building for a culture
      // or faith living in it. Individual small cultures and faiths are reported above, not required.
      // A family counts as major when its main residents fill at least 25 counties; smaller regional
      // traditions are listed in the annotation only. The engine's catch-all tradition "other" holds unrelated
      // dated steppe-edge and frontier cultures, so it is not a tradition of its own and is not required.
      const missingTraditions = Object.keys(r.coverage.traditions).filter(function (family) {
        const row = r.coverage.traditions[family];
        return family !== 'other' && row.counties >= LIMITS.majorCounties && !row.covered.length;
      });
      const missingGroups = Object.keys(r.coverage.groups).filter(function (family) {
        const row = r.coverage.groups[family];
        return row.counties >= LIMITS.majorCounties && !row.covered.length;
      });
      expect(Object.keys(r.coverage.traditions).filter(function (family) {
        return r.coverage.traditions[family].counties >= LIMITS.majorCounties;
      }).length, id + ' major culture traditions found').toBeGreaterThanOrEqual(3);
      expect(Object.keys(r.coverage.groups).filter(function (family) {
        return r.coverage.groups[family].counties >= LIMITS.majorCounties;
      }).length, id + ' major religion groups found').toBeGreaterThanOrEqual(2);
      expect(missingTraditions, id + ' culture traditions without a special building').toEqual([]);
      expect(missingGroups, id + ' religion groups without a special building').toEqual([]);

      // Standing landmarks stay a bonus on a realm, not a second economy.
      r.standing.filter(function (row) { return !row.ruined; }).forEach(function (row) {
        expect(row.realmTaxRatio, id + ' ' + row.id + ' tax against its holder’s realm').toBeLessThanOrEqual(LIMITS.landmarkTax);
        expect(row.realmLevyRatio, id + ' ' + row.id + ' levy against its holder’s realm').toBeLessThanOrEqual(LIMITS.landmarkLevy);
      });

      // A duke who holds the two strongest landmarks on this map is strong, not unbeatable.
      expect(r.pair.taxRatio, id + ' two landmarks against the base tax of their two counties')
        .toBeGreaterThanOrEqual(LIMITS.pairTax.low);
      expect(r.pair.taxRatio, id + ' two landmarks against the base tax of their two counties')
        .toBeLessThanOrEqual(LIMITS.pairTax.high);
      expect(r.pair.levyRatio, id + ' two landmarks against the base levy of their two counties')
        .toBeLessThanOrEqual(LIMITS.pairLevy);
      expect(r.pair.research, 'two landmarks add at most four research').toBeLessThanOrEqual(4);
    });
}

/* The yearly AI building pass around one world tick in the shipped catalogue,
   with the counters the earlier card recorded. Work counts are exact; times are
   for the handoff only. */
test('the yearly AI building counters stay near the earlier card’s with the full catalogue',
  async function ({ page }, info) {
    await openGame(page, info);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      FB.game.setPaused(true);
      const s = FB.state, g = FB.game;
      Object.keys(s.realms).forEach(function (rid) {
        const account = s.realms[rid].treasury;
        if (rid !== 'player' && account) { account.gold = 20000; account.militaryAccrued = 0; }
      });
      const kinds = {};
      [['general', 'general'], ['late_antique', 'special'], ['early_medieval', 'special'], ['high_medieval', 'special'],
        ['landmarks', 'landmark']].forEach(function (pair) {
        Object.keys(FBDATA['buildings_' + pair[0]]).forEach(function (bid) { kinds[bid] = pair[1]; });
      });
      const work = { buildings:Object.keys(FBDATA.buildings).length, siteChecks:0,
        sites:{ general:0, special:0, landmark:0, older:0 }, priceQuotes:0, rankings:0, rankedEntries:0 };
      let inPass = false;
      const year = FB.aiBuildingsYear, canBuild = FB.aiCanBuildAt, quote = FB.buildCost;
      const rank = FB.aiDecisions.buildingPriorities;
      FB.aiBuildingsYear = function () {
        inPass = true;
        try { return year.apply(this, arguments); } finally { inPass = false; }
      };
      FB.aiCanBuildAt = function (state, who, pid, idx, bid) {
        if (inPass) { work.siteChecks++; work.sites[kinds[bid] || 'older']++; }
        return canBuild.apply(this, arguments);
      };
      FB.buildCost = function () {
        if (inPass) work.priceQuotes++;
        return quote.apply(this, arguments);
      };
      FB.aiDecisions.buildingPriorities = function () {
        const ranked = rank.apply(this, arguments);
        if (inPass) { work.rankings++; work.rankedEntries += ranked.length; }
        return ranked;
      };
      const day = g.passDay, frame = window.requestAnimationFrame;
      const finish = FB.ui.fastForwardFinished, coach = FB.ui.coachmarkOpen;
      FB.state.date.year++;
      const callbacks = [];
      window.requestAnimationFrame = function (fn) { callbacks.push(fn); return callbacks.length; };
      FB.ui.fastForwardFinished = function () {};
      FB.ui.coachmarkOpen = function () { return false; };
      g.passDay = function () { FB.worldTick(FB.state); return 'season'; };
      try {
        g.fastForwardTiming.enable(true);
        g.skipAhead();
        while (callbacks.length && g.fastForwarding) callbacks.shift()();
        const report = g.fastForwardTiming.last, rows = {}, counters = {};
        ['worldTick', 'World annual phase: AI buildings', 'World annual operation: aiBuildingsYear',
          'Treasury: construction reserves'].forEach(function (label) {
          const r = report.rows[label];
          if (r) rows[label] = { calls:r.calls, totalMs:Math.round(r.totalMs * 10) / 10,
            selfMs:Math.round(r.selfMs * 10) / 10, maxMs:Math.round(r.maxMs * 10) / 10 };
        });
        Object.keys(report.counters).sort().forEach(function (label) {
          if (/^(World annual|Treasury optional)/.test(label)) counters[label] = report.counters[label];
        });
        return { rows:rows, counters:counters, work:work };
      } finally {
        g.fastForwarding = false; g.paused = true; g.fastForwardTiming.enable(false);
        g.passDay = day; window.requestAnimationFrame = frame;
        FB.ui.fastForwardFinished = finish; FB.ui.coachmarkOpen = coach;
        FB.aiBuildingsYear = year; FB.aiCanBuildAt = canBuild; FB.buildCost = quote;
        FB.aiDecisions.buildingPriorities = rank;
      }
    });
    console.log('Annual AI building counters, full catalogue: ' + JSON.stringify(result));
    info.annotations.push({ type:'annual-ai-building-counters', description:JSON.stringify(result) });
    expect(result.rows.worldTick.calls).toBe(1);
    expect(result.rows['World annual phase: AI buildings'].calls).toBe(1);
    expect(result.rows['World annual operation: aiBuildingsYear'].calls).toBe(1);
    expect(result.work.rankings).toBeGreaterThan(0);
    expect(result.work.siteChecks).toBeGreaterThan(0);
    // The full catalogue costs the yearly pass a bounded multiple of what the earlier card measured.
    expect(result.work.siteChecks).toBeLessThanOrEqual(EARLIER_COUNTERS.siteChecks * 1.5);
    expect(result.work.priceQuotes).toBeLessThanOrEqual(EARLIER_COUNTERS.priceQuotes * 1.25);
    expect(result.work.rankings).toBeLessThanOrEqual(EARLIER_COUNTERS.rankings * 1.1);
    expect(result.work.rankedEntries).toBeLessThanOrEqual(EARLIER_COUNTERS.rankedEntries * 1.5);
  });
