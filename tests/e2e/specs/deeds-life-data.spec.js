'use strict';
/* Work and life deeds offered from data.

   Every deed in the work and life sections takes who is offered it from its
   data visibility and eligibility; a handler show or can stays only as a
   protected guard. Scheme against a rival runs from its deedRoutines record.
   These cases replay the recorded work and life deeds of several starts,
   compare staged households with the former show functions kept here
   verbatim, compare Scheme against a rival with its former handler, import
   two independent JSON mods, and reject malformed records without change. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/actions.js', 'js/actions.js', 'js/action_conditions.js', 'js/mods.js',
  'js/events.js', 'js/messages.js', 'js/station.js', 'js/travel.js', 'js/intrigue.js',
  'js/economy.js', 'js/abbeys.js', 'js/systems.js', 'js/world.js', 'js/main.js'
]);
dependsOnRuntime(__filename, [
  'tests/e2e/fixtures/action-lists/baseline-867.json',
  'tests/e2e/fixtures/action-lists/baseline-1066.json',
  'tests/e2e/fixtures/action-lists/baseline-1241.json',
  'tests/e2e/fixtures/action-lists/baseline-roles.json'
]);

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const OWNED_SECTIONS = ['work', 'life'];
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];
const BASELINE_DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');

/* The protected guards each work and life deed keeps, as docs/MODDING.md
   lists them under Protected deed guards. */
const GUARDS = {
  poach:[], scheme_rival:['visibility'], seek_match:['visibility'], propose:['visibility'],
  go_to_town:[], take_road:['visibility', 'availability'], games_calendar:[],
  travel_turn_back:['visibility', 'availability'], travel_return_cargo:['visibility', 'availability'],
  travel_marriage_residence:['visibility', 'availability'], travel_settle_here:['visibility', 'availability'],
  frontier_settle_here:['visibility', 'availability'], adopt_culture:['availability'],
  begin_plot:['visibility'], intrigue_assets:['visibility'], mediate:[], swear_friend:['visibility'],
  better_household:['availability'], livelihoods:['visibility'], petition_monopoly:['visibility', 'availability'],
  coin_credit:['visibility'], household_service:['visibility'],
  feast_followers:[], gift_followers:[], host_followers_kin:[],
  weather_ask_relief:[], weather_check_granaries:[], weather_lay_in_provisions:[]
};

/* Two independent JSON mods, imported through the ordinary stored-mod path. */
const FORD_MOD = {
  name:'Ford keepers',
  deeds:[
    { id:'mediate', visibility:{ ageMin:16 } },
    { id:'swear_friend', visibility:{ roleStanding:{ role:'friend', min:10 } } },
    { id:'ford_watch', handler:'declarative_deed', label:'Keep watch at the ford',
      desc:'Stand the night watch where the road crosses the river.', order:216, group:'life',
      cooldownDays:30, spendsDay:false,
      visibility:{ settlementsHere:true, heldCaptive:false },
      eligibility:{ reason:'The ford priest does not know you well enough.', roleStanding:{ role:'priest', min:20 } } }
  ],
  deedRoutines:{
    ford_watch:{
      chance:{ base:0.3, terms:[{ kind:'standing', role:'rival', divisor:200 }] },
      success:{ effects:{ prestige:3 }, rivalHeat:-5,
        message:{ key:'news.action.ford_watch_held', text:'You turn {name}’s men back at the ford.', role:'rival' } },
      failure:{ rivalHeat:6,
        message:{ key:'news.action.ford_watch_lost', text:'Someone crosses the ford in the night.' } }
    }
  }
};
const MARSH_MOD = {
  name:'Marsh customs',
  actionPolicies:{
    scheme_rival:{ successBase:0.6, standingDivisor:1000, successPrestige:9, successHeat:3, failureHeat:20 }
  },
  deeds:[
    { id:'go_to_town', eligibility:{ reason:'The causeway is flooded.', flagsNone:['marsh_flooded'] } },
    { id:'begin_plot', visibility:{ heldCaptive:true } },
    { id:'swear_friend', visibility:{ ageMin:16 } }
  ]
};

/* ---------- recorded lists (Node) ---------- */

function loadBaseline() {
  const lists = {};
  fs.readdirSync(BASELINE_DIRECTORY).filter(function (name) { return /^baseline-.+\.json$/.test(name); })
    .forEach(function (name) {
      const data = JSON.parse(fs.readFileSync(path.join(BASELINE_DIRECTORY, name), 'utf8'));
      Object.assign(lists, data.lists);
    });
  // A holder of a church office no longer looks for a servant's post (changes-UP04.json).
  ['start:1241:konrad_cologne_1241', 'start:1241:judenta_zurich_1241'].forEach(function (key) {
    delete lists[key].deeds.household_service;
  });
  // The closed deed Adopt a new culture names the prestige it lacks (changes-UP05.json).
  const named = JSON.parse(fs.readFileSync(path.join(BASELINE_DIRECTORY, 'changes-UP05.json'), 'utf8')).lists;
  Object.keys(named).forEach(function (key) {
    if (lists[key]) Object.assign(lists[key].deeds, named[key].deeds);
  });
  return lists;
}
const BASELINE = loadBaseline();

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ':' + canonical(value[key]);
    }).join(',') + '}';
  }
  return JSON.stringify(value === undefined ? null : value);
}

// The recorded and live work and life deeds of one list, one line per difference.
function compareOwned(key, live) {
  const recorded = BASELINE[key];
  if (!recorded) return { compared:0, differences:[key + ' is not recorded'] };
  const want = {}, have = {};
  Object.keys(recorded.deeds).forEach(function (id) {
    if (OWNED_SECTIONS.indexOf(recorded.deeds[id].section) >= 0) want[id] = recorded.deeds[id];
  });
  Object.keys(live).forEach(function (id) {
    if (OWNED_SECTIONS.indexOf(live[id].section) >= 0) have[id] = live[id];
  });
  const ids = Object.keys(want).concat(Object.keys(have).filter(function (id) { return !want[id]; })).sort();
  const differences = [];
  ids.forEach(function (id) {
    const a = want[id] ? canonical(want[id]) : null, b = have[id] ? canonical(have[id]) : null;
    if (a !== b) differences.push(key + ' deed ' + id + ': recorded ' + a + ', live ' + b);
  });
  return { compared:ids.length, differences:differences };
}

/* ---------- in-page reads ---------- */

// The parity spec's start code for one start (tests/e2e/specs/action-lists-parity.spec.js).
function startCode(input) {
  const raw = FBDATA.bookmarks[input.bookmark];
  if (!raw) throw new Error('Missing bookmark ' + input.bookmark);
  raw.hidden = false;
  const bookmark = FB.bookmark(input.bookmark);
  if (!bookmark) throw new Error('Withheld ' + input.bookmark);
  bookmark.hidden = false;
  const row = FBDATA.startScenarios.find(function (s) { return s.id === input.scenario; });
  if (!row) throw new Error('Missing start ' + input.scenario);
  row.hidden = false;
  FB.startProgression.noteTier(Math.max(3, Number(row.tier) || 1));
  const scenario = FB.startIdentity ? FB.startIdentity(row, bookmark) : row;
  const allowed = bookmark.provinces.filter(function (p) { return FB.startProvinceAllowed(scenario, bookmark, p.id); });
  const trackSet = FB.startTrackSet ? FB.startTrackSet(scenario, bookmark) : scenario;
  const locations = trackSet && trackSet.trackLocations || {};
  const storyPlaces = Object.keys(locations).reduce(function (ids, id) { return ids.concat(locations[id]); }, []);
  const special = !!(scenario.rulerRealmId || scenario.existingPerson || scenario.originalPrincipal ||
    scenario.mobilePrincipal);
  function find(id) { return allowed.find(function (p) { return p.id === id; }); }
  const county = (scenario.fixedProvinceId && find(scenario.fixedProvinceId)) ||
    allowed.find(function (p) { return storyPlaces.indexOf(p.id) >= 0; }) ||
    (!special && input.prefer.map(find).find(Boolean)) || allowed[0];
  if (!county) throw new Error('No allowed county for ' + input.scenario + ' in ' + input.bookmark);
  const declared = special ? { culture:scenario.startCulture, religion:scenario.startReligion }
    : FB.provinceCommunities(county).find(function (c) {
      return c.culture === scenario.startCulture && c.religion === scenario.startReligion;
    });
  const family = scenario.familyPresets ? Object.keys(scenario.familyPresets)[0] : 'standard';
  const name = (scenario.characterName || 'Review').replace(/-/g, '').replace(/\s+/g, '_');
  const slot = FB.startSettlementIndex ? FB.startSettlementIndex(scenario, bookmark) : 0;
  if (slot < 0) throw new Error('No home site for ' + input.scenario);
  const code = 'ACTIONLISTS-' + input.bookmark + '-' + row.id + '-' + county.id + '-' + (scenario.sex || 'm') + '-' + name;
  if (special || declared && (declared.culture !== county.culture || declared.religion !== county.religion)) {
    return code + '-' + family + '-' + slot + '-' + declared.culture + '.' + declared.religion;
  }
  if (slot > 0) return code + '-' + family + '-' + slot;
  return family === 'standard' ? code : code + '-' + family;
}

/* The listed deeds of the begun player, read as the parity spec reads them,
   after its focus list. A staged child is ten years old. */
function liveDeeds(stage) {
  const s = FB.state, p = s.player;
  // Lists are recorded without a forecast: its deeds follow seeded weather (weather-actions.spec.js).
  FB.weatherForecast = function () { return null; };
  if (stage === 'child') s.chars[p.charId].born = s.date.year - 10;
  function text(value) {
    return value === undefined || value === null || value === true || value === false ? '' : String(value);
  }
  FB.listFocusChoices(s);
  const deeds = {};
  FB.listInstants(s, { deferEligibility:true }).forEach(function (item) {
    const action = item.a, status = FB.instantStatus(s, action.id, { shown:true, deferPreview:true });
    deeds[action.id] = {
      label:text(typeof action.uiLabel === 'function' ? action.uiLabel(s)
        : FB.dataText(s, p.charId, 'action', action.id, action, 'label', {})),
      section:FB.deeds.sectionForAction(action, 'theme') || null,
      typeSection:FB.deeds.sectionForAction(action, 'action-type') || null,
      can:!!status.can, reason:text(status.reason)
    };
  });
  return deeds;
}

/* ---------- browser steps ---------- */

async function bootDate(page, info, date) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function (id) { FBDATA.bookmarks[id].hidden = false; }, date);
  await activateBookmark(page, date);
}

async function beginStart(page, date, scenario) {
  const code = await page.evaluate(startCode, { bookmark:date, scenario:scenario, prefer:WESTERN });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seed = page.locator('#ng-seed');
  await seed.fill(code);
  await expect(seed).toHaveValue(code);
  await seed.press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  const started = await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.game.uiPrefs.hideTips = true; FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    return { bookmark:FB.state.start.id, scenario:FB.state.start.scenarioId };
  });
  expect(started, code).toEqual({ bookmark:date, scenario:scenario });
}

async function discardCampaign(page) {
  await page.evaluate(function () {
    FB.game.paused = true;
    const modal = document.getElementById('genmodal');
    for (let i = 0; i < 6 && modal && !modal.classList.contains('hidden') && FB.ui.closeModalStack; i++) {
      FB.ui.closeModalStack();
    }
    FB.state = null;
    FB.game.toTitle();
  });
  await expect(page.locator('#title:not(.hidden)')).toBeVisible();
}

// Begins each start in turn and compares its work and life deeds with the record.
async function replay(page, date, rows) {
  const differences = [];
  let compared = 0;
  for (let i = 0; i < rows.length; i++) {
    if (i) await discardCampaign(page);
    await beginStart(page, date, rows[i].scenario);
    const result = compareOwned(rows[i].key, await page.evaluate(liveDeeds, rows[i].stage || null));
    compared += result.compared;
    differences.push.apply(differences, result.differences);
  }
  expect(differences, 'differences from the recorded work and life deeds').toEqual([]);
  expect(compared).toBeGreaterThan(rows.length * 3);
}

/* Starts the shared 867 household, pauses it and gives a detached copy of it a
   rival and a friend. W.copy(edit) returns a fresh copy of that household. */
async function startHousehold(page, testInfo, mods) {
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const rng = FB.getRngState(), uid = FB.getUidCounter();
    const base = JSON.parse(JSON.stringify(FB.state));
    const rival = FB.getRole(base, 'rival', true), friend = FB.getRole(base, 'notable', true);
    const priest = FB.getRole(base, 'priest', true);
    base.roles.friend = friend.id;
    Object.assign(base.player, { gold:50, prestige:40, piety:40 });
    const W = window.W = { text:JSON.stringify(base), rng:rng, uid:FB.getUidCounter(), liveUid:uid,
      rival:rival.id, friend:friend.id, priest:priest.id };
    FB.setRngState(rng); FB.setUidCounter(uid);
    W.copy = function (edit) { const s = JSON.parse(W.text); if (edit) edit(s); return s; };
    W.standing = function (s, id, value) {
      const target = { kind:'character', id:id };
      FB.adjustStanding(s, target, value - FB.standingOf(s, target), 'e2e');
    };
    W.standingOf = function (s, id) { return FB.standingOf(s, { kind:'character', id:id }); };
    W.action = function (id) { return FB.instants.find(function (a) { return a.id === id; }); };
    W.status = function (s, id) { const st = FB.instantStatus(s, id); return { shown:st.shown, can:st.can, reason:st.reason }; };
    W.landedTier = [3, 4, 5, 6, 7].find(function (tier) {
      const s = W.copy(function (x) { x.player.tier = tier; });
      return FB.station.isLanded(s.player, s);
    });
    W.captive = function (s) {
      FB.ensureIntrigue(s);
      s.intrigue.captives.push({ id:'e2e_captivity', captiveId:s.player.charId, captorId:W.rival });
    };
    // Runs a county with no settlement: its sites are set aside for the read.
    W.wilderness = function (s, read) {
      const sites = FB.world.sitesByProv, pid = s.player.provinceId, saved = sites[pid];
      delete sites[pid];
      try { return read(); } finally { sites[pid] = saved; }
    };
    W.seedFor = function (chance, success) {
      for (let seed = 1; seed < 100000; seed++) {
        FB.setRngState(seed);
        if ((FB.rng() < chance) === success) return seed;
      }
      throw new Error('No seed for chance ' + chance);
    };
    W.run = function (id, s, seed) {
      FB.setRngState(seed); FB.setUidCounter(W.uid);
      const ran = W.action(id).run(s);
      FB.setRngState(W.rng); FB.setUidCounter(W.liveUid);
      return ran;
    };
    W.lastNews = function (s) {
      const entry = s.log[s.log.length - 1];
      return entry && entry.msg ? { key:entry.msg.key, name:entry.msg.params && entry.msg.params.name || null } : null;
    };
  });
}

/* ---------- cases ---------- */

test('867 serf and freeholder keep their recorded work and life deeds', async function ({ page }, info) {
  await bootDate(page, info, '867');
  await replay(page, '867', [
    { scenario:'serf', key:'start:867:serf' },
    { scenario:'farmer', key:'start:867:farmer' }
  ]);
});

test('867 staged child keeps the recorded work and life deeds', async function ({ page }, info) {
  await bootDate(page, info, '867');
  await replay(page, '867', [{ scenario:'farmer', key:'role:child', stage:'child' }]);
});

test('1066 serf and freeholder keep their recorded work and life deeds', async function ({ page }, info) {
  await bootDate(page, info, '1066');
  await replay(page, '1066', [
    { scenario:'serf', key:'start:1066:serf' },
    { scenario:'farmer', key:'start:1066:farmer' }
  ]);
});

test('1066 gentry and king keep their recorded work and life deeds', async function ({ page }, info) {
  await bootDate(page, info, '1066');
  await replay(page, '1066', [
    { scenario:'knight', key:'start:1066:knight' },
    { scenario:'harold_1066', key:'start:1066:harold_1066' }
  ]);
});

test('1241 following leader keeps the recorded work and life deeds', async function ({ page }, info) {
  await bootDate(page, info, '1241');
  await replay(page, '1241', [{ scenario:'batu_1241', key:'start:1241:batu_1241' }]);
});

test('1241 bishop and abbey member keep their recorded work and life deeds', async function ({ page }, info) {
  await bootDate(page, info, '1241');
  await replay(page, '1241', [
    { scenario:'konrad_cologne_1241', key:'start:1241:konrad_cologne_1241' },
    { scenario:'judenta_zurich_1241', key:'start:1241:judenta_zurich_1241' }
  ]);
});

test('staged households are offered work and life deeds as the former show functions offered them', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const W = window.W;
    /* The former show functions, kept here verbatim as the reference. */
    const former = {
      poach:function (s) { return FB.station.isSerf(s.player, s); },
      go_to_town:function () { return true; },
      games_calendar:function () { return true; },
      take_road:function (s) { return !s.player.travel && FB.station.isFree(s.player, s); },
      travel_settle_here:function (s) {
        return !!(s.player.travel && s.player.travel.phase === 'arrived' &&
          FB.travelPurposeKind(s.player.travel.purpose) !== 'frontier' &&
          FB.station.isFreeUnlanded(s.player, s) &&
          !s.player.travelSettlement);
      },
      frontier_settle_here:function (s) {
        return !!(s.player.travel && FB.travelPurposeKind(s.player.travel.purpose) === 'frontier' &&
          s.player.travel.phase === 'arrived' &&
          FB.station.isFreeUnlanded(s.player, s) &&
          !s.player.travelSettlement);
      },
      adopt_culture:function () { return true; },
      begin_plot:function (s) {
        return !s.player.plot &&
          !s.player.flags.in_prison && !(FB.intrigueCaptivityOf &&
            FB.intrigueCaptivityOf(s, s.player.charId));
      },
      mediate:function (s) { return !FB.station.isLanded(s.player, s); },
      swear_friend:function (s) {
        const f = FB.getRole(s, 'friend', false);
        return !!f &&
          FB.standingOf(s, { kind:'character', id:f.id }) >= 40 &&
          !s.player.flags.sworn_friend;
      },
      better_household:function () { return true; },
      petition_monopoly:function (s) {
        return !!FB.guildMonopolyCareer(s) &&
          !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s));
      },
      scheme_rival:function (s) { return !!FB.getRole(s, 'rival'); }
    };
    const trade = Object.keys(FBDATA.travelRules).find(function (id) { return FBDATA.travelRules[id].kind === 'trade'; });
    const frontier = Object.keys(FBDATA.travelRules).find(function (id) { return FBDATA.travelRules[id].kind === 'frontier'; });
    const craft = Object.keys(FBDATA.careers).find(function (id) { return FB.professionHasRole(id, ['craft', 'trading']); });
    const parts = {
      child:function (s) { s.chars[s.player.charId].born = s.date.year - 10; },
      noRival:function (s) { delete s.roles.rival; },
      friendWarm:function (s) { W.standing(s, W.friend, 45); },
      friendCool:function (s) { W.standing(s, W.friend, 30); },
      sworn:function (s) { W.standing(s, W.friend, 45); s.player.flags.sworn_friend = true; },
      prison:function (s) { s.player.flags.in_prison = true; },
      captive:W.captive,
      plot:function (s) { s.player.plot = { id:'e2e_plot' }; },
      tradeArrived:function (s) { s.player.travel = { purpose:trade, phase:'arrived' }; },
      frontierArrived:function (s) { s.player.travel = { purpose:frontier, phase:'arrived' }; },
      onRoad:function (s) { s.player.travel = { purpose:trade, phase:'outbound' }; },
      settled:function (s) { s.player.travel = { purpose:trade, phase:'arrived' }; s.player.travelSettlement = true; },
      guildmaster:function (s) {
        const me = s.chars[s.player.charId];
        FB.careerOf(s, me);
        me.career.profession = craft; me.career.rank = 'master'; me.career.guildRank = 'guildmaster';
      }
    };
    const variants = [[], ['child'], ['noRival'], ['friendWarm'], ['friendCool'], ['sworn'], ['prison'],
      ['captive'], ['plot'], ['plot', 'captive'], ['tradeArrived'], ['frontierArrived'], ['onRoad'],
      ['settled'], ['guildmaster']];
    const tiers = [0, 1, 2, W.landedTier];
    function staged(tier, variant) {
      return W.copy(function (s) {
        s.player.tier = tier;
        variant.forEach(function (name) { parts[name](s); });
      });
    }
    function sectionOpen(s, action) {
      const id = FB.deeds.sectionForAction(action, 'theme');
      return FB.deeds.sections(s, 'theme').concat(FB.deeds.sections(s, 'action-type'))
        .some(function (section) { return section.id === id; });
    }
    const mismatches = [], seen = {}, impure = [];
    Object.keys(former).forEach(function (id) { seen[id] = { shown:0, hidden:0 }; });
    tiers.forEach(function (tier) {
      variants.forEach(function (variant) {
        // Each side reads its own copy, in the same order: a read may prepare records.
        const now = staged(tier, variant), then = staged(tier, variant);
        Object.keys(former).forEach(function (id) {
          const action = W.action(id), def = FBDATA.deeds.find(function (d) { return d.id === id; });
          const shown = !!action.show(now);
          const expected = FB.systemContentEnabled(then, def) && sectionOpen(then, action) &&
            !!former[id](then) && (id === 'better_household' ? FB.deeds.fits(then, id) : true);
          seen[id][shown ? 'shown' : 'hidden']++;
          if (shown !== expected) mismatches.push(id + ' at tier ' + tier + ' [' + variant.join(',') + ']: ' + shown + ' not ' + expected);
        });
        // The new condition reads draw nothing and change nothing.
        const s = staged(tier, variant), before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
        [{ roleStanding:{ role:'friend', min:40 } }, { roleStanding:{ role:'lord', min:-100 } },
          { settlementsHere:true }, { heldCaptive:false }].forEach(function (conditions) {
          FB.actionConditions.met(s, conditions);
        });
        if (before !== JSON.stringify(s) || rng !== FB.getRngState() || uid !== FB.getUidCounter()) {
          impure.push(tier + ' [' + variant.join(',') + ']');
        }
      });
    });
    // An intrigue record that was never prepared holds nobody and stays unprepared.
    const unprepared = W.copy(function (s) { delete s.intrigue; });
    const captiveRead = FB.actionConditions.met(unprepared, { heldCaptive:false });
    // Go into town is disabled, not hidden, in a county without a settlement.
    const town = W.copy();
    const wild = W.wilderness(town, function () {
      return { status:W.status(town, 'go_to_town'), can:W.action('go_to_town').can(town),
        formerCan:FB.settlementsOf(town, town.player.provinceId).length ? true : 'Only wilderness here.' };
    });
    // Work and life deeds a per-date action table adds are listed separately.
    const dated = {};
    Object.keys(FBDATA.datedActions || {}).forEach(function (date) {
      (FBDATA.datedActions[date].deeds || []).forEach(function (d) { dated[d.id] = 1; });
    });
    const ids = Object.keys(FBDATA.deeds.reduce(function (all, d) {
      if ((d.section === 'work' || d.section === 'life') && !dated[d.id]) all[d.id] = 1;
      return all;
    }, {})).sort();
    const datedWorkLife = FBDATA.deeds.filter(function (d) {
      return (d.section === 'work' || d.section === 'life') && !!dated[d.id];
    }).map(function (d) { return d.id; });
    const guards = {};
    ids.forEach(function (id) { guards[id] = FB.deeds.guards(id); });
    return {
      mismatches:mismatches, seen:seen, impure:impure, landedTier:W.landedTier,
      captiveRead:captiveRead, intrigueLeftUnprepared:!Object.prototype.hasOwnProperty.call(unprepared, 'intrigue'),
      wild:wild, town:W.status(W.copy(), 'go_to_town'),
      ids:ids, guards:guards, datedWorkLife:datedWorkLife,
      // The event-binding check rejects any deed whose handler keeps its own run function.
      schemeHandlerRun:FB.validateDeedEvents({ scheme_rival:'seek_blessing' }, FBDATA.deeds)
        .some(function (e) { return /shared event dispatch/.test(e); }),
      schemeRoutine:!!(FBDATA.deedRoutines.scheme_rival && FBDATA.deedRoutines.scheme_rival.chance),
      schemePolicy:Object.prototype.hasOwnProperty.call(FBDATA.actionPolicies, 'scheme_rival'),
      recurring:FB.recurringDeeds(FB.state, true).map(function (a) { return a.id; })
    };
  });
  expect(result.landedTier).toBeGreaterThan(2);
  expect(result.mismatches).toEqual([]);
  expect(result.impure).toEqual([]);
  // Every deed whose rule moved to data is seen both offered and hidden.
  ['poach', 'take_road', 'travel_settle_here', 'frontier_settle_here', 'begin_plot', 'mediate',
    'swear_friend', 'petition_monopoly', 'scheme_rival'].forEach(function (id) {
    expect(result.seen[id].shown, id + ' offered').toBeGreaterThan(0);
    expect(result.seen[id].hidden, id + ' hidden').toBeGreaterThan(0);
  });
  expect(result.captiveRead).toBe(true);
  expect(result.intrigueLeftUnprepared).toBe(true);
  expect(result.wild.status).toEqual({ shown:true, can:false, reason:'Only wilderness here.' });
  expect(result.wild.can).toBe(result.wild.formerCan);
  expect(result.town.shown).toBe(true);
  expect(result.town.can).toBe(true);
  expect(result.ids).toEqual(Object.keys(GUARDS).sort());
  expect(result.guards).toEqual(GUARDS);
  // The 451 curial quota and the 1066 runestone are period work and life deeds.
  expect(result.datedWorkLife).toEqual(expect.arrayContaining(['curial_tax_quota', 'raise_runestone']));
  expect(result.schemeHandlerRun).toBe(false);
  expect(result.schemeRoutine).toBe(true);
  expect(result.schemePolicy).toBe(false);
  expect(result.recurring).toEqual(expect.arrayContaining(['scheme_rival', 'mediate']));
});

test('scheme against a rival runs from its routine with the former outcomes and draw order', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const W = window.W;
    /* The former scheme_rival handler and its policy, kept here verbatim as the reference. */
    const policy = { successBase:0.35, skillChance:0.03, standingDivisor:500, trainingChance:0.5,
      successPrestige:4, successStanding:-10, successHeat:10, failureHeat:14, failurePrestige:-4 };
    function socialDeedChance(state) {
      const rival = FB.getRole(state, 'rival', false);
      return FB.clamp(policy.successBase + FB.skillOf(state.chars[state.player.charId], 'int') * policy.skillChance +
        (rival ? FB.standingOf(state, { kind:'character', id:rival.id }) / policy.standingDivisor : 0), 0, 1);
    }
    function former(s) {
      const r = FB.getRole(s, 'rival');
      if (FB.chance(socialDeedChance(s))) {
        FB.applyEffects(s, { prestige: policy.successPrestige, skills: { int: FB.chance(policy.trainingChance) ? 1 : 0 } });
        FB.adjustStanding(s, { kind:'character', id:r.id }, policy.successStanding,
          'deed:scheme_rival');
        FB.changeRivalHeat(s, policy.successHeat);
        FB.news(s, FB.msg('news.action.scheme_rival_success',
          'Your quiet work costs {name} dearly.', { name: r.name }));
      } else {
        FB.applyEffects(s, { prestige: policy.failurePrestige });
        FB.changeRivalHeat(s, policy.failureHeat);
        FB.news(s, FB.msg('news.action.scheme_rival_failure',
          'The scheme unravels, and fingers point at you.', {}));
      }
    }
    function household(intrigue, standing) {
      return W.copy(function (s) {
        s.chars[s.player.charId].skills.int = intrigue;
        if (standing !== null) W.standing(s, W.rival, standing);
      });
    }
    const cases = [];
    for (const intrigue of [0, 5, 12]) {
      for (const standing of [null, -60, 40]) {
        for (const seed of [1, 7, 42, 99, 1234, 31337, 271828, 8675309]) {
          const a = household(intrigue, standing), b = household(intrigue, standing);
          FB.setRngState(seed); FB.setUidCounter(W.uid);
          former(a);
          const formerRng = FB.getRngState(), formerUid = FB.getUidCounter();
          FB.setRngState(seed); FB.setUidCounter(W.uid);
          W.action('scheme_rival').run(b);
          cases.push({
            same:JSON.stringify(a) === JSON.stringify(b),
            draws:formerRng === FB.getRngState() && formerUid === FB.getUidCounter(),
            prestige:b.player.prestige - 40,
            news:W.lastNews(b)
          });
        }
      }
    }
    FB.setRngState(W.rng); FB.setUidCounter(W.liveUid);
    const probe = household(10, -60), before = JSON.stringify(probe), rng = FB.getRngState();
    const preview = W.action('scheme_rival').preview(probe);
    return {
      cases:cases,
      rivalName:W.copy().chars[W.rival].name,
      preview:{ chance:preview.chance, expected:socialDeedChance(household(10, -60)), notes:preview.notes,
        pure:before === JSON.stringify(probe) && rng === FB.getRngState() }
    };
  });
  for (const row of result.cases) {
    expect(row.same, JSON.stringify(row)).toBe(true);
    expect(row.draws, JSON.stringify(row)).toBe(true);
  }
  const successes = result.cases.filter(function (row) { return row.prestige === 4; });
  const failures = result.cases.filter(function (row) { return row.prestige === -4; });
  expect(successes.length + failures.length).toBe(result.cases.length);
  expect(successes.length).toBeGreaterThan(0);
  expect(failures.length).toBeGreaterThan(0);
  expect(successes.every(function (row) {
    return row.news.key === 'news.action.scheme_rival_success' && row.news.name === result.rivalName;
  })).toBe(true);
  expect(failures.every(function (row) { return row.news.key === 'news.action.scheme_rival_failure'; })).toBe(true);
  expect(result.preview.pure).toBe(true);
  expect(result.preview.chance).toBeCloseTo(result.preview.expected, 10);
  expect(result.preview.notes[0]).toMatch(/^Success chance: \d+(\.\d)?%$/);
  expect(result.preview.notes).toContain('On success: Rivalry heat +10');
  expect(result.preview.notes).toContain('On failure: Rivalry heat +14');
  expect(result.preview.notes).toContain('Training on success: 50%.');
});

test('ford import narrows mediate and swear friendship and adds a deed reading Standing, settlements and captivity', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo, [FORD_MOD]);
  const result = await page.evaluate(function () {
    const W = window.W, id = 'ford_watch';
    const priestWarm = function (s) { W.standing(s, W.priest, 30); };
    const out = {
      mediateLanded:W.status(W.copy(function (s) { s.player.tier = W.landedTier; }), 'mediate').shown,
      mediateChild:W.status(W.copy(function (s) { s.chars[s.player.charId].born = s.date.year - 10; }), 'mediate').shown,
      swear:[5, 15, 45].map(function (value) {
        const s = W.copy(function (x) { W.standing(x, W.friend, value); });
        return { standing:W.standingOf(s, W.friend), shown:W.status(s, 'swear_friend').shown };
      }),
      sworn:W.status(W.copy(function (s) { W.standing(s, W.friend, 45); s.player.flags.sworn_friend = true; }), 'swear_friend').shown,
      ready:W.status(W.copy(priestWarm), id),
      coolPriest:W.status(W.copy(function (s) { W.standing(s, W.priest, 0); }), id),
      noPriest:W.status(W.copy(function (s) { delete s.roles.priest; }), id),
      captive:W.status(W.copy(function (s) { priestWarm(s); W.captive(s); }), id).shown
    };
    const wild = W.copy(priestWarm);
    out.wilderness = W.wilderness(wild, function () { return W.status(wild, id).shown; });
    const rivalCold = function (s) { priestWarm(s); W.standing(s, W.rival, -40); };
    const probe = W.copy(rivalCold), preview = W.action(id).preview(probe);
    out.chance = preview.chance;
    out.expected = Math.max(0, Math.min(1, 0.3 + W.standingOf(probe, W.rival) / 200));
    out.noRivalChance = W.action(id).preview(W.copy(function (s) { priestWarm(s); delete s.roles.rival; })).chance;
    out.notes = preview.notes;
    ['held', 'lost'].forEach(function (branch) {
      const s = W.copy(rivalCold), heat = FB.rivalHeat(s);
      W.run(id, s, W.seedFor(preview.chance, branch === 'held'));
      out[branch] = { prestige:s.player.prestige - 40, heat:FB.rivalHeat(s) - heat, before:heat, news:W.lastNews(s) };
    });
    out.rivalName = W.copy().chars[W.rival].name;
    return out;
  });
  expect(result.mediateLanded).toBe(true);
  expect(result.mediateChild).toBe(false);
  result.swear.forEach(function (row) { expect(row.shown, JSON.stringify(row)).toBe(row.standing >= 10); });
  expect(result.swear.some(function (row) { return row.shown; })).toBe(true);
  expect(result.swear.some(function (row) { return !row.shown; })).toBe(true);
  expect(result.sworn).toBe(true);
  expect(result.ready).toEqual({ shown:true, can:true, reason:'' });
  expect(result.coolPriest).toEqual({ shown:true, can:false, reason:'The ford priest does not know you well enough.' });
  expect(result.noPriest).toEqual({ shown:true, can:false, reason:'The ford priest does not know you well enough.' });
  expect(result.captive).toBe(false);
  expect(result.wilderness).toBe(false);
  expect(result.chance).toBeCloseTo(result.expected, 10);
  expect(result.noRivalChance).toBeCloseTo(0.3, 10);
  expect(result.notes).toContain('On success: Rivalry heat −5');
  expect(result.notes).toContain('On failure: Rivalry heat +6');
  expect(result.held.prestige).toBe(3);
  expect(result.held.heat).toBe(Math.max(0, result.held.before - 5) - result.held.before);
  expect(result.held.news).toEqual({ key:'news.action.ford_watch_held', name:result.rivalName });
  expect(result.lost.prestige).toBe(0);
  expect(result.lost.heat).toBe(Math.min(100, result.lost.before + 6) - result.lost.before);
  expect(result.lost.news).toEqual({ key:'news.action.ford_watch_lost', name:null });
});

test('marsh import retunes scheming through the former policy keys and replaces shipped offering rules', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo, [MARSH_MOD]);
  const result = await page.evaluate(function () {
    const W = window.W, routine = FBDATA.deedRoutines.scheme_rival;
    const out = {
      policy:Object.prototype.hasOwnProperty.call(FBDATA.actionPolicies, 'scheme_rival'),
      routine:[routine.chance.base, routine.chance.terms[0].perPoint, routine.chance.terms[1].divisor,
        routine.success.training.chance, routine.success.effects.prestige, routine.success.standing.amount,
        routine.success.rivalHeat, routine.failure.rivalHeat, routine.failure.effects.prestige]
    };
    const probe = W.copy(function (s) { s.chars[s.player.charId].skills.int = 4; W.standing(s, W.rival, 50); });
    out.chance = W.action('scheme_rival').preview(probe).chance;
    out.expected = Math.max(0, Math.min(1, 0.6 + FB.skillOf(probe.chars[probe.player.charId], 'int') * 0.03 +
      W.standingOf(probe, W.rival) / 1000));
    ['won', 'lost'].forEach(function (branch) {
      const s = W.copy(function (x) { x.chars[x.player.charId].skills.int = 4; W.standing(x, W.rival, 50); });
      const heat = FB.rivalHeat(s), standing = W.standingOf(s, W.rival);
      W.run('scheme_rival', s, W.seedFor(out.chance, branch === 'won'));
      out[branch] = { prestige:s.player.prestige - 40, heat:FB.rivalHeat(s) - heat, before:heat,
        standing:W.standingOf(s, W.rival) - standing, news:W.lastNews(s) && W.lastNews(s).key };
    });
    const wild = W.copy(), flooded = W.copy(function (s) { s.player.flags.marsh_flooded = true; });
    out.wilderness = W.wilderness(wild, function () { return W.status(wild, 'go_to_town'); });
    out.flooded = W.status(flooded, 'go_to_town');
    out.plot = {
      free:W.status(W.copy(), 'begin_plot').shown,
      captive:W.status(W.copy(W.captive), 'begin_plot').shown,
      captiveInPrison:W.status(W.copy(function (s) { W.captive(s); s.player.flags.in_prison = true; }), 'begin_plot').shown,
      captiveWithPlot:W.status(W.copy(function (s) { W.captive(s); s.player.plot = { id:'e2e_plot' }; }), 'begin_plot').shown
    };
    out.oath = {
      noFriend:W.status(W.copy(function (s) { delete s.roles.friend; }), 'swear_friend').shown,
      swornCool:W.status(W.copy(function (s) { W.standing(s, W.friend, 0); s.player.flags.sworn_friend = true; }), 'swear_friend').shown
    };
    return out;
  });
  expect(result.policy).toBe(false);
  expect(result.routine).toEqual([0.6, 0.03, 1000, 0.5, 9, -10, 3, 20, -4]);
  expect(result.chance).toBeCloseTo(result.expected, 10);
  expect(result.won.prestige).toBe(9);
  expect(result.won.heat).toBe(Math.min(100, result.won.before + 3) - result.won.before);
  expect(result.won.standing).toBe(-10);
  expect(result.won.news).toBe('news.action.scheme_rival_success');
  expect(result.lost.prestige).toBe(-4);
  expect(result.lost.heat).toBe(Math.min(100, result.lost.before + 20) - result.lost.before);
  expect(result.lost.standing).toBe(0);
  expect(result.lost.news).toBe('news.action.scheme_rival_failure');
  expect(result.wilderness).toEqual({ shown:true, can:true, reason:'' });
  expect(result.flooded).toEqual({ shown:true, can:false, reason:'The causeway is flooded.' });
  expect(result.plot).toEqual({ free:false, captive:true, captiveInPrison:true, captiveWithPlot:false });
  expect(result.oath).toEqual({ noFriend:false, swornCool:true });
});

test('malformed Standing conditions, settlement and captivity flags and scheming routines reject before any change', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function () {
    const before = JSON.stringify([FBDATA, FB.englishMessages()]), rng = FB.getRngState(), uid = FB.getUidCounter();
    const deed = { id:'e2e_life', handler:'declarative_deed', label:'Test a rivalry', desc:'A test of nerve.',
      order:217, group:'life', cooldownDays:0, spendsDay:false };
    const good = { chance:{ base:0.5, terms:[{ kind:'standing', role:'rival', divisor:200 }] },
      success:{ rivalHeat:5, message:{ key:'news.action.e2e_life_won', text:'{name} yields.', role:'rival' } },
      failure:{ effects:{ prestige:-1 } } };
    function routine(patch) { return { deeds:[deed], deedRoutines:{ e2e_life:Object.assign({}, good, patch) } }; }
    function visibility(value) { return { deeds:[{ id:'mediate', visibility:value }] }; }
    function terms(term) { return routine({ chance:{ base:0.5, terms:[term] } }); }
    const v = FB.mods.validate;
    const faults = {
      valid:v(routine({})),
      validVisibility:v(visibility({ roleStanding:{ role:'rival', max:-20 }, settlementsHere:true, heldCaptive:false })),
      legacyValid:v({ actionPolicies:{ scheme_rival:{ successHeat:5, standingDivisor:250 } } }),
      termRole:v(terms({ kind:'standing', role:'pope', divisor:200 })),
      termDivisor:v(terms({ kind:'standing', role:'rival', divisor:50 })),
      termField:v(terms({ kind:'standing', role:'rival', divisor:200, perPoint:0.1 })),
      heat:v(routine({ success:{ rivalHeat:150 } })),
      messageRole:v(routine({ success:{ message:{ key:'news.action.e2e_life_won', text:'Won.', role:'pope' } } })),
      roleUnknown:v(visibility({ roleStanding:{ role:'pope', min:1 } })),
      roleBounds:v(visibility({ roleStanding:{ role:'friend' } })),
      roleExtra:v(visibility({ roleStanding:{ role:'friend', min:1, exact:3 } })),
      roleOrder:v(visibility({ roleStanding:{ role:'friend', min:20, max:10 } })),
      roleInteger:v(visibility({ roleStanding:{ role:'friend', min:1.5 } })),
      settlements:v(visibility({ settlementsHere:'yes' })),
      captive:v(visibility({ heldCaptive:1 })),
      legacyHeat:v({ actionPolicies:{ scheme_rival:{ successHeat:150 } } }),
      legacyField:v({ actionPolicies:{ scheme_rival:{ successHeat:5, luck:1 } } })
    };
    return {
      faults:faults,
      pure:before === JSON.stringify([FBDATA, FB.englishMessages()]) && rng === FB.getRngState() && uid === FB.getUidCounter()
    };
  });
  const f = result.faults;
  function joined(list) { return list.join(' '); }
  expect(f.valid).toEqual([]);
  expect(f.validVisibility).toEqual([]);
  expect(f.legacyValid).toEqual([]);
  expect(joined(f.termRole)).toContain('deedRoutines.e2e_life.chance.terms[0].role is unsupported.');
  expect(joined(f.termDivisor)).toContain('deedRoutines.e2e_life.chance.terms[0].divisor is out of bounds.');
  expect(joined(f.termField)).toContain('deedRoutines.e2e_life.chance.terms[0].perPoint is unsupported.');
  expect(joined(f.heat)).toContain('deedRoutines.e2e_life.success.rivalHeat is out of bounds.');
  expect(joined(f.messageRole)).toContain('deedRoutines.e2e_life.success.message.role is unsupported.');
  const roleShape = /roleStanding must name a role \(friend, rival, priest, lord\) with min, max or both\./;
  expect(joined(f.roleUnknown)).toMatch(roleShape);
  expect(joined(f.roleBounds)).toMatch(roleShape);
  expect(joined(f.roleExtra)).toMatch(roleShape);
  expect(joined(f.roleOrder)).toMatch(/roleStanding\.min must not exceed max\./);
  expect(joined(f.roleInteger)).toMatch(/roleStanding\.min must be an integer from -100 to 100\./);
  expect(joined(f.settlements)).toMatch(/settlementsHere must be boolean\./);
  expect(joined(f.captive)).toMatch(/heldCaptive must be boolean\./);
  expect(joined(f.legacyHeat)).toContain('deedRoutines.scheme_rival.success.rivalHeat is out of bounds.');
  expect(joined(f.legacyField)).toContain('actionPolicies.scheme_rival.luck is unsupported.');
  expect(result.pure).toBe(true);
});
