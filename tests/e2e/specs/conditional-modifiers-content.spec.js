'use strict';
/* Conditional modifier content. Every start each date offers begins a fresh
   world, the rows are evaluated in each of the four calendar seasons, and
   every playable county is compared with what the row is meant to describe,
   written here from the game's public readers rather than from the row data:
   each row must be present where its circumstance holds and nowhere else.
   The first start of each date also stages the dated plague and shrine years
   and a war. The seeds are fixed. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/modifiers.js',
  'data/modifiers_conditional.js',
  'data/fx_keys.js',
  'data/travel.js',
  'data/climate.js',
  'data/settlement_kinds.js',
  'js/modifiers.js',
  'js/starts.js',
  'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { activateBookmark } = require('../support/shared-page');

test.describe.configure({ mode:'parallel' });

const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
// Each date's starts are shared between this many cases.
const PARTS = 2;

/* Holy site, pilgrimage season kinds and the years its row is active. */
const SHRINES = {
  roma:['pilgrim_roma', ['spring', 'summer', 'dry_summer']],
  santiago:['pilgrim_santiago', ['summer', 'dry_summer'], [830, 9999]],
  jerusalem:['pilgrim_jerusalem_christian', ['spring']],
  constantinople:['pilgrim_constantinople', ['spring', 'summer', 'dry_summer']],
  mecca:['pilgrim_mecca', ['spring', 'autumn']],
  medina:['pilgrim_medina', ['spring', 'autumn'], [622, 9999]],
  uppsala:['pilgrim_uppsala', ['spring', 'summer'], [0, 1100]],
  kiev:['pilgrim_kiev', ['spring', 'summer'], [0, 988]],
  novgorod:['pilgrim_novgorod', ['spring', 'summer'], [0, 990]],
  plock:['pilgrim_plock', ['spring', 'summer'], [0, 966]],
  vilnius:['pilgrim_vilnius', ['spring', 'summer'], [0, 1386]],
  sambia:['pilgrim_sambia', ['spring', 'summer'], [0, 1283]],
  bolghar:['pilgrim_bolghar', ['spring', 'summer'], [0, 922]],
  etelkoz:['pilgrim_etelkoz', ['spring', 'summer'], [0, 1000]],
  sarkel:['pilgrim_sarkel', ['spring', 'summer'], [0, 965]]
};
const PLAGUES = {
  local_plague_first:[541, 544],
  local_plague_return:[558, 561],
  local_plague_later:[664, 666],
  local_plague_black_death:[1347, 1352]
};
// The condition each row's records name as their source.
const SOURCES = Object.assign({
  local_religious_tension:'holderDiffers',
  local_frontier_march:'holderDiffers',
  local_steppe_raiding:'terrain',
  local_plague_first:'years',
  local_plague_return:'years',
  local_plague_later:'years',
  local_plague_black_death:'years',
  local_drought:'climate',
  local_fair_season:'settlementKind',
  local_war_devastation:'war',
  local_winter_isolation:'seasonKind'
}, Object.keys(SHRINES).reduce(function (out, key) {
  out['local_pilgrimage_' + key] = 'near';
  return out;
}, {}));
const CONTENT = Object.keys(SOURCES).sort();

// Staged years on both sides of every window.
const YEARS = [540, 541, 544, 545, 557, 558, 561, 562, 621, 622, 663, 664, 666, 667, 829, 830, 922, 923,
  965, 966, 967, 988, 989, 990, 991, 1000, 1001, 1100, 1101, 1283, 1284, 1346, 1347, 1352, 1353, 1386, 1387];

// The bounds of the effects the game's other county modifiers use.
const FX_RANGES = {
  tax:[-0.35, 0.08], levy:[-0.35, 0.15], marketProduction:[-0.15, 0.18], marketProvisions:[-0.15, 0.15],
  marketFlow:[-0.20, 0.15], commonVoice:[-12, 10], unrest:[-0.20, 0.40], famine:[-0.30, 0.30],
  populationGrowth:[-0.50, 0.50]
};

/* ---------- in-page steps ---------- */

// Every start the date's current world offers, by id.
function offeredStarts(date) {
  FBDATA.bookmarks[date].hidden = false;
  const bookmark = FB.bookmark(date);
  if (!bookmark) throw new Error('Withheld ' + date + ': ' + JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
  const seen = {};
  return FBDATA.startScenarios.filter(function (row) {
    if (!row || !row.id || seen[row.id]) return false;
    if (row.bookmarkIds && row.bookmarkIds.length && row.bookmarkIds.indexOf(date) < 0) return false;
    if (row.eras && row.eras.indexOf(bookmark.era) < 0) return false;
    if (bookmark.starts && bookmark.starts.indexOf(row.id) < 0) return false;
    const identity = FB.startIdentity(row, bookmark);
    if (!identity || !FB.startRuntimeReport(identity, bookmark).available) return false;
    if (!bookmark.provinces.some(function (p) { return FB.startProvinceAllowed(identity, bookmark, p.id); })) return false;
    seen[row.id] = true;
    return true;
  }).map(function (row) { return row.id; }).sort();
}

/* Begins one start's fresh world through the game's own start, with the
   choices a start code would pre-fill. */
function beginStart(input) {
  const bookmark = FB.bookmark(input.date);
  bookmark.hidden = false;
  const row = FBDATA.startScenarios.find(function (s) { return s.id === input.scenario; });
  row.hidden = false;
  FB.startProgression.noteTier(Math.max(3, Number(row.tier) || 1));
  const scenario = FB.startIdentity(row, bookmark);
  const allowed = bookmark.provinces.filter(function (p) { return FB.startProvinceAllowed(scenario, bookmark, p.id); });
  const trackSet = FB.startTrackSet ? FB.startTrackSet(scenario, bookmark) : scenario;
  const locations = trackSet && trackSet.trackLocations || {};
  const storyPlaces = Object.keys(locations).reduce(function (ids, id) { return ids.concat(locations[id]); }, []);
  const county = allowed.find(function (p) { return p.id === scenario.fixedProvinceId; }) ||
    allowed.find(function (p) { return storyPlaces.indexOf(p.id) >= 0; }) || allowed[0];
  const special = !!(scenario.rulerRealmId || scenario.existingPerson || scenario.originalPrincipal ||
    scenario.mobilePrincipal);
  const declared = special ? null : FB.provinceCommunities(county).find(function (c) {
    return c.culture === scenario.startCulture && c.religion === scenario.startReligion;
  });
  const slot = FB.startSettlementIndex ? FB.startSettlementIndex(scenario, bookmark) : 0;
  FB.game.pending = {
    seed:'CONDITIONAL-CONTENT-' + input.date + '-' + row.id,
    bookmarkId:input.date,
    scenario:row,
    provinceId:county.id,
    communityProvinceId:county.id,
    sex:scenario.sex || 'm',
    name:scenario.characterName || 'Review',
    familyPreset:scenario.familyPresets ? Object.keys(scenario.familyPresets)[0] : 'standard',
    settlementIdx:slot,
    culture:special ? scenario.startCulture : declared ? declared.culture : county.culture,
    religion:special ? scenario.startReligion : declared ? declared.religion : county.religion
  };
  const result = FB.game.start();
  if (result === false || !FB.state || FB.state.start.scenarioId !== row.id) {
    throw new Error('Start ' + input.date + ' ' + row.id + ' was rejected.');
  }
  FB.game.setPaused(true);
  FB.ui.closeModal();
}

/* Evaluates the rows in each stage and compares every playable county with
   the circumstance the row describes. Returns the mismatches and the rows
   that attached somewhere. */
function walkWorld(input) {
  const s = FB.state;
  const counties = FB.world.provs.filter(function (p) { return !p.wasteland; }).map(function (p) { return p.id; });
  const playable = {};
  counties.forEach(function (pid) { playable[pid] = true; });
  const near = {};
  Object.keys(input.shrines).forEach(function (key) {
    const site = FBDATA.travelSites.find(function (row) { return row.id === input.shrines[key][0]; });
    if (!site || site.purpose !== 'pilgrimage') throw new Error('No pilgrimage site for ' + key);
    const out = {};
    if (playable[site.provinceId]) {
      out[site.provinceId] = true;
      Object.keys(FB.world.adj[site.provinceId] || {}).forEach(function (pid) {
        if (playable[pid]) out[pid] = true;
      });
    }
    near[key] = out;
  });
  function within(range, value) { return value >= range[0] && value <= range[1]; }
  function holderCulture(rid) {
    if (rid === 'player') return s.chars[s.player.charId].culture;
    const realm = rid && s.realms[rid];
    return realm && realm.ruler && realm.ruler.culture || null;
  }
  function expectedRows(pid, atWar) {
    const rid = s.holder && s.holder[pid] || s.owner[pid] || null;
    const year = s.date.year, season = FB.localSeason(s, pid);
    const terrain = FB.world.byId[pid].terrain, zone = FB.climateZoneOf(pid);
    const dev = Number(s.dev[pid]) || 0;
    const faith = rid && FB.realmReligionId(s, rid), localFaith = FB.countyReligion(s, pid);
    const culture = holderCulture(rid), localCulture = FB.countyCulture(s, pid);
    const sizes = FB.countyCommunities(s, pid).map(function (c) { return c.count; })
      .sort(function (a, b) { return b - a; });
    const total = sizes.reduce(function (sum, n) { return sum + n; }, 0);
    const minority = total && sizes[1] ? sizes[1] / total : 0;
    const sites = FB.settlementsOf(s, pid);
    const out = [];
    if (faith && localFaith && faith !== localFaith && within([0.1, 0.5], minority)) out.push('local_religious_tension');
    if (culture && localCulture && culture !== localCulture && dev <= 2) out.push('local_frontier_march');
    if (terrain === 'steppe') out.push('local_steppe_raiding');
    Object.keys(input.plagues).forEach(function (id) {
      if (within(input.plagues[id], year) && dev >= 2) out.push(id);
    });
    if (zone === 'arid' && season === 'hot_dry') out.push('local_drought');
    Object.keys(input.shrines).forEach(function (key) {
      const shrine = input.shrines[key];
      if (near[key][pid] && shrine[1].indexOf(season) >= 0 && (!shrine[2] || within(shrine[2], year))) {
        out.push('local_pilgrimage_' + key);
      }
    });
    if (season === 'autumn' && sites.length && (sites[0].kind === 'town' || sites[0].kind === 'city')) {
      out.push('local_fair_season');
    }
    if (atWar[pid]) out.push('local_war_devastation');
    if (season === 'winter' && dev <= 2 &&
        ['northern_temperate', 'continental', 'steppe'].indexOf(zone) >= 0 &&
        ['hills', 'mountains', 'forest', 'marsh', 'tundra'].indexOf(terrain) >= 0) {
      out.push('local_winter_isolation');
    }
    return out;
  }
  const content = {};
  input.content.forEach(function (id) { content[id] = true; });
  const mismatches = [], attached = {};
  function compare(stage) {
    FB.evaluateConditionalModifiers(s);
    const atWar = {};
    FB.ordinaryWars(s).forEach(function (war) {
      (war.objectives || []).forEach(function (objective) { atWar[objective.target] = true; });
      Object.keys(war.occupations || {}).forEach(function (pid) {
        if (war.occupations[pid] && war.occupations[pid].occupied) atWar[pid] = true;
      });
    });
    counties.forEach(function (pid) {
      const records = (s.modifiers.county[pid] || []).filter(function (r) { return content[r.id]; });
      const actual = records.map(function (r) { return r.id + ':' + r.sourceCondition; }).sort().join(' ');
      const expected = expectedRows(pid, atWar).map(function (id) { return id + ':' + input.sources[id]; })
        .sort().join(' ');
      records.forEach(function (r) { attached[r.id] = true; });
      if (actual !== expected && mismatches.length < 8) {
        mismatches.push({ start:s.start.scenarioId, stage:stage, county:pid, expected:expected, actual:actual });
      }
    });
  }
  const opening = { year:s.date.year, season:s.date.season };
  const openingRecords = counties.reduce(function (sum, pid) {
    return sum + (s.modifiers.county[pid] || []).filter(function (r) { return content[r.id]; }).length;
  }, 0);
  for (let season = 0; season < 4; season++) {
    s.date.season = season;
    compare('season ' + season);
  }
  if (input.staged) {
    input.years.forEach(function (year) {
      s.date.year = year;
      s.date.season = 0;
      compare('year ' + year);
    });
    // The hot dry and summer kinds also fall inside some windows.
    s.date.year = opening.year;
    s.date.season = 1;
    const tops = Object.keys(s.realms).sort().filter(function (rid) {
      const realm = s.realms[rid];
      return rid !== 'player' && realm && realm.alive && !realm.liege && !FB.isRealmAtWar(s, rid);
    });
    let war = null;
    for (let a = 0; a < tops.length && !war; a++) {
      for (let d = 0; d < tops.length && !war; d++) {
        if (a === d) continue;
        const target = counties.find(function (pid) { return (s.holder && s.holder[pid] || s.owner[pid]) === tops[d]; });
        if (target) war = FB.registerOrdinaryWar(s, tops[a], { enemy:tops[d], target:target });
      }
    }
    if (!war) throw new Error('No war could be staged in ' + s.start.id);
    compare('war');
  }
  return { mismatches:mismatches, openingRecords:openingRecords, attached:Object.keys(attached).sort() };
}

/* ---------- cases ---------- */

test('every conditional content row validates, compiles and stays within the shipped effect ranges',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const rows = input.content.map(function (id) { return FBDATA.modifiers_conditional[id]; });
      const outside = [];
      input.content.forEach(function (id) {
        const def = FBDATA.modifiers_conditional[id];
        if (!def) return;
        Object.keys(def.fx).forEach(function (key) {
          const range = input.ranges[key];
          if (!range || def.fx[key] < range[0] || def.fx[key] > range[1]) outside.push(id + '.' + key);
        });
      });
      const index = FB.conditionalModifierIndex().rows.map(function (row) { return row.id; });
      return {
        missing:input.content.filter(function (id) { return index.indexOf(id) < 0; }),
        unjoined:input.content.filter(function (id) { return FBDATA.modifiers[id] !== FBDATA.modifiers_conditional[id]; }),
        shapes:rows.filter(function (def) {
          return !def || def.scope !== 'county' || !def.name || !def.desc || !def.icon;
        }).length,
        faults:FB.modifierCatalogFaults(),
        outside:outside,
        dates:Object.keys(FBDATA.bookmarks).sort()
      };
    }, { content:CONTENT, ranges:FX_RANGES });
    expect(result).toEqual({
      missing:[], unjoined:[], shapes:0, faults:[], outside:[], dates:DATES.slice().sort()
    });
  });

DATES.forEach(function (date) {
  for (let part = 0; part < PARTS; part++) {
    test(date + ' fresh worlds carry each row where it belongs and nowhere else (part ' + (part + 1) + ')',
      async function ({ page }, testInfo) {
        await useReviewStartRules(page);
        await openGame(page, testInfo);
        await activateBookmark(page, date);
        const starts = await page.evaluate(offeredStarts, date);
        expect(starts.length, date + ' offers starts').toBeGreaterThan(0);
        expect(await page.evaluate(function (id) { return FB.validateBookmark(FB.bookmark(id)); }, date)).toEqual([]);
        const walked = [];
        for (let i = part; i < starts.length; i += PARTS) {
          await page.evaluate(beginStart, { date:date, scenario:starts[i] });
          const staged = i === 0;
          const result = await page.evaluate(walkWorld, {
            content:CONTENT, sources:SOURCES, shrines:SHRINES, plagues:PLAGUES, years:YEARS, staged:staged
          });
          expect(result.mismatches, date + ' ' + starts[i]).toEqual([]);
          // A fresh world holds no conditional record before its first evaluation.
          expect(result.openingRecords, date + ' ' + starts[i]).toBe(0);
          if (staged) {
            // 867 has no authored climate zones, so only the dry-season row stays away.
            if (date === '867') expect(result.attached).toEqual(CONTENT.filter(function (id) {
              return id !== 'local_drought';
            }));
            if (date === '451') expect(result.attached).toContain('local_drought');
          }
          walked.push(starts[i]);
        }
        await testInfo.attach(date + '-starts-' + (part + 1), {
          body:JSON.stringify(walked), contentType:'application/json'
        });
      });
  }
});
