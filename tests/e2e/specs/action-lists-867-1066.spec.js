'use strict';
/* Focuses and deeds for 867 and 1066 by role and culture family.

   data/actions_867.js and data/actions_1066.js word, picture and price the
   shared daily focuses and deeds for the culture families on each date's map,
   and add one deed each: Commission an icon (Orthodox, 867) and Raise a
   runestone (Norse, 1066). Latin Christian commoners keep the base records,
   so the Western serf and freeholder lists do not change.

   Every start the two dates offer is begun and checked against
   - the fixed focus and deed id lists below;
   - the date-card rule: an income focus, a rest, a devotion, and no focus
     that belongs to another role;
   - the recorded lists in tests/e2e/fixtures/action-lists with every
     changes file applied, changes-FD15.json included. The pinned Western serf
     and freeholder lists are compared with the baseline as recorded plus the
     approved revision cards in PINNED_REVISIONS. A
     differing list is printed on a line beginning ACTION_LISTS_LIVE.
   Staged households then take each family's culture and faith in place, to
   show its wording and the numbers a few variants change, and a JSON mod
   layers its own variant after the shipped ones. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { startPreparedParityGame } = require('../support/game/parity');
const { openGameWithMods } = require('../support/game/stored-mod');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html',
  'js/actions.js',
  'js/action_conditions.js',
  'js/mods.js',
  'js/station.js',
  'data/actions.js',
  'data/action_roles.js',
  'data/actions_867.js',
  'data/actions_1066.js',
  'data/events_actions_867.js',
  'data/events_actions_1066.js',
  'data/cultures.js',
  'data/bookmarks.js',
  'data/starts.js',
  'data/starts_york_wessex_867.js',
  'data/starts_claimants_1066.js',
  'data/starts_slave_soldier.js'
]);
// Declared royal courts decide a ruler's spouse and heirs, and move every seeded roll after them.
dependsOnRuntime(__filename, [
  'js/royal_settlements.js'
]);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
const DATES = ['867', '1066'];
const CHUNK = 6;
// Western counties an ordinary start prefers, in order, when the start allows one.
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];
// The 867 and 1066 Western serf and freeholder lists change only through an
// approved revision card.
const PINNED = [
  'start:867:serf', 'start:867:farmer', 'start:1066:serf', 'start:1066:farmer',
  'role:serf_867', 'role:freeholder_867', 'role:serf_1066', 'role:freeholder_1066'
];
// FR16: shared ruler-grouped deeds (technology, abbeys, papacy, holy war) sit
// in Personal decisions for unlanded and unfree characters, and the unfree are
// not offered Abbeys and patronage.
// FX06: the Free Farmer's market gold follows the stewardship rolled after the
// declared 867 and 1066 royal courts; nothing else in a pinned list moved.
// SD03: the same market gold at the stewardship rolled since each creation step
// draws on its own stream; nothing else in a pinned list moved.
// UP05: the closed deed Adopt a new culture gives the prestige it lacks instead
// of one culture's maternal custom; nothing else in a pinned list moved.
const PINNED_REVISIONS = ['FR16', 'FX06', 'SD03', 'UP05'];
// Recorded roles that are a 867 or 1066 start as begun.
const ROLES = [
  { id:'serf_867', bookmark:'867', scenario:'serf' },
  { id:'freeholder_867', bookmark:'867', scenario:'farmer' },
  { id:'serf_1066', bookmark:'1066', scenario:'serf' },
  { id:'freeholder_1066', bookmark:'1066', scenario:'farmer' },
  { id:'gentry', bookmark:'1066', scenario:'knight' },
  { id:'king', bookmark:'1066', scenario:'harold_1066' }
];

/* The focus and deed ids every start of the two dates lists, deeds that
   cannot be done included. */
const EXPECTED_IDS = {
  '867':{
    aethelred_wessex_867:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land claim_higher_title coin_credit convert_faith debase_coinage declare_war demand_taxes foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly historical_ambitions hold_court hold_feast host_games papacy retire revoke_county seek_blessing seek_match send_envoy squeeze_taxes swear_fealty take_road west_levy_church_tithe' },
    apprentice:{ focuses:'craft_work market militia pray rest',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road' },
    baron:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land coin_credit convert_faith county_challenge declare_independence declare_war games_calendar give_alms go_to_town governance grant_monopoly hold_court hold_feast host_games livelihoods papacy pay_homage petition_liege retire seek_blessing seek_match squeeze_taxes take_road' },
    farmer:{ focuses:'market militia pray rest work_land',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road' },
    guard_recruit_867:{ focuses:'drill pray rest stand_guard toil',
      deeds:'adopt_culture attend_auction begin_plot better_household convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate poach retire review_serf_tenure seek_blessing' },
    halfdan_york_867:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
      deeds:'adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land claim_higher_title coin_credit convert_faith debase_coinage declare_war feast_followers foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly historical_ambitions hold_court hold_feast host_followers_kin host_games raid_expedition retire seek_blessing seek_match send_envoy squeeze_taxes swear_fealty take_road west_levy_leidang' },
    knight:{ focuses:'gentry_devotion gentry_hunt manage_manor serve_lord train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith found_settlement games_calendar give_alms go_to_town household_service livelihoods mediate petition_barony retire seek_blessing seek_castellany seek_match seek_station take_road' },
    monk:{ focuses:'clergy_devotion clergy_retreat copy_books market serve_church',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate papacy retire seek_blessing seek_station take_road' },
    serf:{ focuses:'militia pray rest toil',
      deeds:'adopt_culture attend_auction begin_plot better_household convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate poach retire review_serf_tenure seek_blessing seek_match' },
    soldier:{ focuses:'drill market pray rest stand_guard',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road' },
    york_household_867:{ focuses:'craft_work market militia pray rest',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road' }
  },
  '1066':{
    apprentice:{ focuses:'craft_work market militia pray rest',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road' },
    baron:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land coin_credit convert_faith county_challenge declare_independence declare_war games_calendar give_alms go_to_town governance grant_monopoly hold_court hold_feast host_games livelihoods papacy pay_homage petition_liege retire seek_blessing seek_match squeeze_taxes take_road' },
    farmer:{ focuses:'market militia pray rest work_land',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road' },
    guard_recruit_1066:{ focuses:'drill pray rest stand_guard toil',
      deeds:'adopt_culture attend_auction begin_plot better_household convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate poach retire review_serf_tenure seek_blessing' },
    harald_1066:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land claim_higher_title coin_credit convert_faith debase_coinage declare_war demand_taxes feast_followers foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly historical_ambitions hold_court hold_feast host_followers_kin host_games papacy raid_expedition raise_runestone retire revoke_county seek_blessing send_envoy settle_waste squeeze_taxes swear_fealty take_road west_levy_church_tithe west_levy_leidang' },
    harold_1066:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land claim_higher_title coin_credit convert_faith debase_coinage declare_war demand_taxes foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly historical_ambitions hold_court hold_feast host_games papacy retire revoke_county seek_blessing send_envoy squeeze_taxes swear_fealty take_road west_levy_church_tithe west_levy_heregeld' },
    knight:{ focuses:'gentry_devotion gentry_hunt manage_manor serve_lord train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith found_settlement games_calendar give_alms go_to_town household_service livelihoods mediate petition_barony retire seek_blessing seek_castellany seek_match seek_station take_road' },
    monk:{ focuses:'clergy_devotion clergy_retreat copy_books market serve_church',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate papacy retire seek_blessing seek_station take_road' },
    serf:{ focuses:'militia pray rest toil',
      deeds:'adopt_culture attend_auction begin_plot better_household convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate poach retire review_serf_tenure seek_blessing seek_match' },
    soldier:{ focuses:'drill market pray rest stand_guard',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road' },
    thegn_household_1066:{ focuses:'gentry_devotion gentry_hunt manage_manor serve_lord train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith found_settlement games_calendar give_alms go_to_town household_service livelihoods mediate petition_barony retire seek_blessing seek_castellany seek_station take_road' },
    william_1066:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
      deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_county buy_land claim_higher_title coin_credit convert_faith declare_independence declare_war found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly historical_ambitions hold_court hold_feast host_games papacy pay_homage petition_county petition_liege retire seek_blessing squeeze_taxes swear_fealty take_road west_levy_church_tithe' }
  }
};

/* ---------- the date-card rule ---------- */

const REST = ['rest', 'ruler_hunt', 'gentry_hunt', 'clergy_retreat', 'camp_rest'];
const DEVOTION = ['pray', 'ruler_devotion', 'gentry_devotion', 'clergy_devotion', 'leader_devotion'];
// Work and rites of one kind of household, and the roles that must not be offered them.
const NOT_FOR = [
  { ids:['pray', 'rest'],
    roles:['landed_ruler', 'unlanded_gentry', 'church_office', 'secular_clergy', 'cloistered', 'following_leader'] },
  { ids:['toil', 'militia', 'work_land', 'market', 'craft_work', 'trade_run', 'drill', 'stand_guard'],
    roles:['landed_ruler', 'unlanded_gentry', 'following_leader', 'landless_rank_holder'] }
];
// Work and rites only one kind of household is offered.
const ONLY_FOR = [
  { ids:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt'], roles:['landed_ruler'] },
  { ids:['manage_manor', 'gentry_devotion', 'gentry_hunt'], roles:['unlanded_gentry'] },
  { ids:['clergy_devotion', 'clergy_retreat', 'copy_books', 'serve_church'],
    roles:['church_office', 'secular_clergy', 'cloistered'] },
  { ids:['ride_columns', 'hold_council', 'hunt_with_guard', 'leader_devotion', 'camp_rest'], roles:['following_leader'] },
  { ids:['study', 'play'], roles:['underage'] }
];

// Faults of one live list against the date-card rule, each naming the start.
function ruleFaults(name, live) {
  const out = [], ids = Object.keys(live.focuses), roles = live.roles;
  function holds(list) { return list.some(function (role) { return roles.indexOf(role) >= 0; }); }
  const income = ids.some(function (id) {
    const preview = live.focuses[id].preview;
    return !!preview && (preview.seasonal || []).some(function (row) { return row.type === 'gold' && row.amount > 0; });
  });
  if (!income) out.push(name + ' has no focus that earns income');
  if (!ids.some(function (id) { return REST.indexOf(id) >= 0; })) out.push(name + ' has no rest');
  if (!ids.some(function (id) { return DEVOTION.indexOf(id) >= 0; })) out.push(name + ' has no devotion');
  ids.forEach(function (id) {
    NOT_FOR.forEach(function (rule) {
      if (rule.ids.indexOf(id) >= 0 && holds(rule.roles)) out.push(name + ' with roles ' + roles.join(',') + ' is offered ' + id);
    });
    ONLY_FOR.forEach(function (rule) {
      if (rule.ids.indexOf(id) >= 0 && !holds(rule.roles)) out.push(name + ' with roles ' + roles.join(',') + ' is offered ' + id);
    });
  });
  return out;
}

/* ---------- recorded lists (Node) ---------- */

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function plainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function loadBaseline() {
  const lists = {};
  fs.readdirSync(DIRECTORY).filter(function (name) { return /^baseline-.+\.json$/.test(name); }).sort()
    .forEach(function (name) {
      const data = readJson(path.join(DIRECTORY, name));
      Object.keys(data.lists).forEach(function (key) { lists[key] = data.lists[key]; });
    });
  return lists;
}

function cardOf(name) {
  const match = /^changes-(.+)\.json$/.exec(name);
  return match ? match[1] : null;
}

// changes-<card>.json files in card order (FD9 before FD10).
function changeFiles() {
  return fs.readdirSync(DIRECTORY).filter(cardOf).sort(function (a, b) {
    return cardOf(a).localeCompare(cardOf(b), 'en', { numeric:true, sensitivity:'base' }) || (a < b ? -1 : a > b ? 1 : 0);
  }).map(function (name) { return path.join(DIRECTORY, name); });
}

/* The baseline with every changes file applied in card order. null removes
   an id; a record replaces or adds it; only an approved revision card may name
   a pinned list. */
function applyChanges(baseline, files) {
  const lists = JSON.parse(JSON.stringify(baseline));
  files.forEach(function (file) {
    const name = path.basename(file), data = readJson(file);
    if (data.schema !== 1 || data.card !== cardOf(name) || !plainObject(data.lists)) throw new Error(name + ' is malformed');
    Object.keys(data.lists).forEach(function (key) {
      if (PINNED.indexOf(key) >= 0 && PINNED_REVISIONS.indexOf(data.card) < 0) {
        throw new Error(name + ' changes the pinned list ' + key);
      }
      if (!Object.prototype.hasOwnProperty.call(lists, key)) throw new Error(name + ' changes the unrecorded list ' + key);
      const change = data.lists[key], list = lists[key];
      ['focuses', 'deeds'].forEach(function (field) {
        Object.keys(change[field] || {}).forEach(function (id) {
          if (change[field][id] === null) delete list[field][id];
          else list[field][id] = JSON.parse(JSON.stringify(change[field][id]));
        });
      });
      if (change.defaultFocus !== undefined) list.defaultFocus = change.defaultFocus;
      if (change.sections !== undefined) list.sections = change.sections.slice();
    });
  });
  return lists;
}

// JSON with object keys sorted, so record comparison ignores key order.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (plainObject(value)) {
    return '{' + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ':' + canonical(value[key]);
    }).join(',') + '}';
  }
  return JSON.stringify(value === undefined ? null : value);
}

function shorten(text) {
  return text.length > 400 ? text.slice(0, 400) + '…' : text;
}

// One line per difference, naming the list and the focus or deed id.
function compareLists(key, expected, live) {
  const out = [];
  if (expected.defaultFocus !== live.defaultFocus) {
    out.push(key + ' default focus: expected ' + JSON.stringify(expected.defaultFocus) + ', live ' + JSON.stringify(live.defaultFocus));
  }
  if (canonical(expected.sections) !== canonical(live.sections)) {
    out.push(key + ' deed sections: expected ' + JSON.stringify(expected.sections) + ', live ' + JSON.stringify(live.sections));
  }
  [['focuses', 'focus'], ['deeds', 'deed']].forEach(function (pair) {
    const field = pair[0], noun = pair[1], want = expected[field] || {}, have = live[field] || {};
    Object.keys(want).concat(Object.keys(have).filter(function (id) {
      return !Object.prototype.hasOwnProperty.call(want, id);
    })).sort().forEach(function (id) {
      const a = Object.prototype.hasOwnProperty.call(want, id) ? canonical(want[id]) : null;
      const b = Object.prototype.hasOwnProperty.call(have, id) ? canonical(have[id]) : null;
      if (a === b) return;
      out.push(key + ' ' + noun + ' ' + id + ': ' + (a === null ? 'not expected, live ' + shorten(b)
        : b === null ? 'expected ' + shorten(a) + ', not listed live' : 'expected ' + shorten(a) + ', live ' + shorten(b)));
    });
  });
  return out;
}

const BASELINE = loadBaseline();
let EXPECTED = null, EXPECTED_ERROR = null;
try { EXPECTED = applyChanges(BASELINE, changeFiles()); }
catch (error) { EXPECTED_ERROR = error; }

// The recorded list a live list must equal; pinned lists as first recorded
// plus their approved revisions.
function checkRecorded(key, live) {
  if (EXPECTED_ERROR) throw EXPECTED_ERROR;
  if (!Object.prototype.hasOwnProperty.call(EXPECTED, key)) return [key + ' is not recorded'];
  const differences = compareLists(key, EXPECTED[key], live);
  if (differences.length) console.log('ACTION_LISTS_LIVE ' + JSON.stringify({ key:key, list:live }));
  return differences;
}

function idList(text) {
  return text.split(' ').sort();
}

/* ---------- in-page reads ---------- */

// Every start the date's current world offers, by id.
function offeredStarts(date) {
  const bookmark = FB.bookmark(date);
  if (!bookmark) throw new Error('Withheld ' + date + ': ' + JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
  const seen = {};
  return FBDATA.startScenarios.filter(function (row) {
    if (!row || !row.id || seen[row.id]) return false;
    if (row.bookmarkIds && row.bookmarkIds.length && row.bookmarkIds.indexOf(date) < 0) return false;
    if (row.eras && row.eras.indexOf(bookmark.era) < 0) return false;
    if (bookmark.starts && bookmark.starts.indexOf(row.id) < 0) return false;
    const identity = FB.startIdentity ? FB.startIdentity(row, bookmark) : row;
    if (!identity || !FB.startRuntimeReport(identity, bookmark).available) return false;
    if (!bookmark.provinces.some(function (p) { return FB.startProvinceAllowed(identity, bookmark, p.id); })) return false;
    seen[row.id] = true;
    return true;
  }).map(function (row) { return row.id; }).sort();
}

/* The start code for one start: its fixed county, else a county its story is
   bound to, else (for an ordinary start) the first allowed Western county,
   else the first allowed county, as the recorded lists were begun. */
function startCode(input) {
  const raw = FBDATA.bookmarks[input.bookmark];
  if (!raw) throw new Error('Missing bookmark ' + input.bookmark);
  raw.hidden = false;
  const bookmark = FB.bookmark(input.bookmark);
  if (!bookmark) throw new Error('Withheld ' + input.bookmark + ': ' + JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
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

/* The begun player's lists in the recorded shape, with the roles the player
   holds. Numbers are rounded to nine decimals and object keys sorted. */
function liveLists() {
  const s = FB.state, p = s.player;
  // Lists are recorded without a forecast: its deeds follow seeded weather (weather-actions.spec.js).
  FB.weatherForecast = function () { return null; };
  function plain(value) {
    if (typeof value === 'number') return isFinite(value) ? Math.round(value * 1e9) / 1e9 : String(value);
    if (Array.isArray(value)) return value.map(plain);
    if (value && typeof value === 'object') {
      const out = {};
      Object.keys(value).sort().forEach(function (key) {
        if (value[key] !== undefined && typeof value[key] !== 'function') out[key] = plain(value[key]);
      });
      return out;
    }
    return value === undefined ? null : value;
  }
  function text(value) {
    return value === undefined || value === null || value === true || value === false ? '' : String(value);
  }
  function preview(value) {
    if (!value) return null;
    try { return plain(JSON.parse(JSON.stringify(value))); }
    catch (error) { return 'unserializable: ' + error.message; }
  }
  const focuses = {};
  FB.listFocusChoices(s).forEach(function (status) {
    const focus = status.action;
    focuses[focus.id] = { label:text(FB.focusLabel(s, focus)), can:!!status.can, reason:text(status.reason),
      preview:preview(status.preview) };
  });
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
  return {
    meta:{ bookmark:s.start.id, scenario:s.start.scenarioId, county:p.provinceId,
      culture:s.chars[p.charId].culture, religion:s.chars[p.charId].religion },
    roles:FB.actionRoles(s),
    defaultFocus:FB.defaultFocus(s) || null,
    sections:FB.deeds.sections(s, 'theme').map(function (section) { return section.id; }),
    focuses:focuses,
    deeds:deeds
  };
}

/* Each family's labels for the begun player, read purely: the player takes
   the family's culture and faith, then their own back. input.child first
   makes the player ten years old. */
function familyFacts(input) {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
  if (input.child) {
    c.born = s.date.year - 10;
    FB.actionRoles.invalidate();
  }
  const home = { culture:c.culture, religion:c.religion };
  function text(value) { return value === undefined || value === null ? '' : String(value); }
  function read() {
    const focuses = {}, previews = {}, art = {}, deeds = {};
    FB.listFocusChoices(s).forEach(function (status) {
      const id = status.action.id;
      focuses[id] = text(FB.focusLabel(s, status.action));
      previews[id] = status.preview ? JSON.parse(JSON.stringify(status.preview)) : null;
      art[id] = FB.focusVariantArt(s, id);
    });
    FB.listInstants(s, { deferEligibility:true }).forEach(function (item) {
      const action = item.a;
      if (input.deeds.indexOf(action.id) < 0) return;
      deeds[action.id] = text(typeof action.uiLabel === 'function' ? action.uiLabel(s)
        : FB.dataText(s, p.charId, 'action', action.id, action, 'label', {}));
    });
    return { focuses:focuses, previews:previews, art:art, deeds:deeds };
  }
  // A first read at home, so the purity check compares only the family reads.
  read();
  const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
  const rows = input.families.map(function (family) {
    c.culture = family.culture;
    c.religion = family.religion;
    return read();
  });
  c.culture = home.culture;
  c.religion = home.religion;
  const back = read();
  return { home:home, rows:rows, back:back,
    pure:before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) && uid === FB.getUidCounter() };
}

/* One day of a focus for a household of the given culture and faith, scaled
   to a season, with the focus's preview. The campaign is discarded after. */
function tickFacts(input) {
  const s = FB.state, c = s.chars[s.player.charId];
  c.culture = input.culture;
  c.religion = input.religion;
  const status = FB.focusStatus(s, input.focus), variant = FB.actionVariant(s, 'focus', input.focus);
  s.player.focus = input.focus;
  const before = { piety:s.player.piety, prestige:s.player.prestige };
  FB.tickFocus(s);
  return { variant:variant ? variant.id : null, shown:status.shown, focus:s.player.focus,
    preview:JSON.parse(JSON.stringify(status.preview)),
    piety:(s.player.piety - before.piety) * 90, prestige:(s.player.prestige - before.prestige) * 90 };
}

/* ---------- browser steps ---------- */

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
  const chargen = page.locator('#chargen:not(.hidden)');
  const rejection = page.locator('#ng-seed-err').filter({ hasText:/\S/ });
  await expect(chargen.or(rejection)).toBeVisible({ timeout:30 * 1000 });
  if (!(await chargen.isVisible())) throw new Error('Start code ' + code + ' rejected: ' + (await rejection.innerText()).trim());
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

// Ends the begun campaign without saving and returns to the title.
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

function bootDate(date) {
  return async function (page, info) {
    await useReviewStartRules(page);
    await openGame(page, info);
    await page.evaluate(function (id) {
      if (!FBDATA.bookmarks[id]) throw new Error('Missing bookmark ' + id);
      FBDATA.bookmarks[id].hidden = false;
    }, date);
    await activateBookmark(page, date);
  };
}

/* Checks each family row of familyFacts against its expected labels. A focus
   or deed expected as null must not be listed; art names a Play scene. */
function expectFamilies(facts, families) {
  expect(facts.pure, 'reading the families changes nothing').toBe(true);
  families.forEach(function (family, i) {
    const row = facts.rows[i], name = family.culture + '/' + family.religion;
    Object.keys(family.focuses || {}).forEach(function (id) {
      expect(row.focuses[id] === undefined ? null : row.focuses[id], name + ' focus ' + id).toBe(family.focuses[id]);
    });
    Object.keys(family.deeds || {}).forEach(function (id) {
      expect(row.deeds[id] === undefined ? null : row.deeds[id], name + ' deed ' + id).toBe(family.deeds[id]);
    });
    Object.keys(family.art || {}).forEach(function (id) {
      expect(row.art[id], name + ' scene ' + id).toBe(family.art[id]);
    });
  });
}

function training(preview, skill) {
  return (preview.training || []).find(function (row) { return row.skill === skill; });
}

function seasonal(preview, type) {
  return (preview.seasonal || []).filter(function (row) { return row.type === type; })
    .reduce(function (sum, row) { return sum + row.amount; }, 0);
}

/* ---------- staged families ---------- */

const BASE = {
  pray:'🙏 Keep the faith', rest:'🛌 Rest and mend', work_land:'🌾 Work your land', market:'⚖ Haggle at market',
  militia:'🛡 Practice with the levy', study:'📖 Study', govern:'🏛 Govern the demesne',
  ruler_devotion:'👑 Keep the court’s devotions', ruler_hunt:'🦅 Hunt with the court', train_arms:'⚔ Train at arms',
  patronize:'📜 Patronize scholars', manage_manor:'🏡 Manage the manor', serve_lord:'🤝 Attend the lord’s hall',
  gentry_devotion:'🕯 Lead the household’s prayers', gentry_hunt:'🦌 Ride to the hunt', give_alms:'🕯 Give alms'
};
const SHIELD_WALL = '🛡 Train for the shield wall';
const ICON = '☦ Commission an icon';
const RUNESTONE = '🪨 Raise a runestone';
const COMMONER_DEEDS = ['give_alms', 'commission_icon', 'raise_runestone'];

const FAMILIES = {
  '867':{
    commoner:[
      { culture:'andalusi', religion:'sunni', focuses:{ pray:'☪ Keep the five prayers', rest:'🛁 Rest and visit the baths',
        work_land:'🌾 Tend your irrigated fields', market:'⚖ Trade in the suq', militia:'🏹 Practice with the bow' },
      deeds:{ give_alms:'☪ Give sadaqa', commission_icon:null }, art:{ work_land:'irrigation' } },
      { culture:'norse', religion:'norse_pagan', focuses:{ pray:'🔥 Make offerings to the gods', rest:'🔥 Rest by the long fire',
        work_land:'🌾 Work the farmstead', market:BASE.market, militia:'🛡 Practice with spear and shield' },
      deeds:{ give_alms:BASE.give_alms, raise_runestone:null } },
      { culture:'greek', religion:'orthodox', focuses:{ pray:'☦ Pray before the icons', rest:BASE.rest,
        work_land:BASE.work_land, militia:'🛡 Drill with the theme' }, deeds:{ commission_icon:ICON } },
      { culture:'magyar', religion:'tengri', focuses:{ pray:'🔥 Honor Tengri and the ancestors', work_land:'🐎 Tend the herds',
        militia:'🏹 Practice archery from the saddle' }, art:{ work_land:'herding' } },
      { culture:'khazar', religion:'jewish', focuses:{ pray:'✡ Keep the prayers and the Sabbath', work_land:'🐎 Tend the herds' },
        deeds:{ give_alms:'✡ Give tzedakah' } },
      { culture:'armenian', religion:'eastern', focuses:{ pray:'✝ Keep the fasts and the hours' } },
      { culture:'slavic', religion:'slavic_pagan', focuses:{ pray:'🔥 Honor the old gods', rest:BASE.rest } },
      { culture:'persian', religion:'zoroastrian', focuses:{ pray:'🔥 Pray before the fire',
        rest:'🛁 Rest and visit the baths', work_land:'🌾 Tend your irrigated fields' } }
    ],
    child:[
      { culture:'arabic', religion:'sunni', focuses:{ study:'📖 Learn at the kuttab' } },
      { culture:'khazar', religion:'jewish', focuses:{ study:'📖 Learn Torah and your letters' } },
      { culture:'greek', religion:'orthodox', focuses:{ study:'📖 Learn your letters from the psalms' } },
      { culture:'norse', religion:'norse_pagan', focuses:{ study:'📖 Learn the lore of your kin' } },
      { culture:'frankish', religion:'catholic', focuses:{ study:BASE.study } }
    ],
    monk:[
      { culture:'arabic', religion:'sunni', focuses:{ clergy_devotion:'☪ Keep the prayers and study the law',
        serve_church:'☪ Serve the faithful', market:'⚖ Sell the house’s surplus' } },
      { culture:'khazar', religion:'jewish', focuses:{ clergy_devotion:'✡ Keep the prayers and study Torah',
        serve_church:'✡ Serve the faithful' } }
    ],
    ruler:[
      { culture:'norse', religion:'norse_pagan', focuses:{ govern:'🏛 Preside at the thing', ruler_devotion:'🔥 Lead the blót',
        ruler_hunt:'🦅 Hunt with your sworn men', train_arms:'🪓 Train with axe and shield',
        patronize:'📜 Reward skalds and learned men' } },
      { culture:'arabic', religion:'sunni', focuses:{ govern:'🏛 Hold audience and audit the diwan',
        ruler_devotion:'☪ Attend the Friday prayer in state', ruler_hunt:'🦅 Hunt with falcons and hounds',
        train_arms:'🐎 Train in horsemanship and arms', patronize:'📜 Patronize scholars and poets' },
      deeds:{ give_alms:'☪ Give sadaqa' } },
      { culture:'turkic', religion:'tengri', focuses:{ govern:'⛺ Take counsel with the clan chiefs',
        ruler_devotion:'🔥 Lead the sacrifices', ruler_hunt:'🏹 Lead a ring hunt', train_arms:'🏹 Train at mounted archery',
        patronize:BASE.patronize } },
      { culture:'greek', religion:'orthodox', focuses:{ govern:'🏛 Audit the officials and hear petitions',
        ruler_devotion:'☦ Walk in the feast-day processions', ruler_hunt:BASE.ruler_hunt,
        train_arms:'🐎 Train with lance and bow' }, deeds:{ commission_icon:ICON } },
      { culture:'khazar', religion:'jewish', focuses:{ ruler_devotion:'✡ Keep the festivals in state',
        govern:'⛺ Take counsel with the clan chiefs' } },
      { culture:'frankish', religion:'catholic', focuses:{ govern:BASE.govern, ruler_devotion:BASE.ruler_devotion,
        ruler_hunt:BASE.ruler_hunt, train_arms:BASE.train_arms, patronize:BASE.patronize },
      deeds:{ give_alms:BASE.give_alms, commission_icon:null } }
    ],
    gentry:[
      { culture:'arabic', religion:'sunni', focuses:{ manage_manor:'🏡 Oversee your estates',
        serve_lord:'🤝 Attend your lord’s majlis', gentry_devotion:'☪ Lead the household’s prayers',
        gentry_hunt:'🦅 Hunt with falcon and hound', train_arms:'🐎 Train in horsemanship and arms' } },
      { culture:'norse', religion:'norse_pagan', focuses:{ manage_manor:'🏡 Run the great farm',
        gentry_devotion:'🔥 Lead the household’s offerings', train_arms:'🪓 Train with axe and shield',
        serve_lord:BASE.serve_lord } },
      { culture:'greek', religion:'orthodox', focuses:{ manage_manor:'🏡 Oversee the estate',
        gentry_devotion:'☦ Lead the household’s prayers', train_arms:'🐎 Train with lance and bow' } },
      { culture:'turkic', religion:'tengri', focuses:{ gentry_hunt:'🏹 Hunt from the saddle',
        gentry_devotion:'🔥 Lead the household’s offerings', train_arms:'🏹 Train at mounted archery' } },
      { culture:'khazar', religion:'jewish', focuses:{ gentry_devotion:'✡ Lead the household’s prayers' } },
      { culture:'english', religion:'catholic', focuses:{ train_arms:SHIELD_WALL, manage_manor:BASE.manage_manor,
        gentry_devotion:BASE.gentry_devotion, gentry_hunt:BASE.gentry_hunt } }
    ]
  },
  '1066':{
    commoner:[
      { culture:'andalusi', religion:'sunni', focuses:{ pray:'☪ Keep the five prayers', rest:'🛁 Rest and visit the baths',
        work_land:'🌾 Tend your irrigated fields', market:'⚖ Trade in the suq', militia:'🏹 Practice with the bow' },
      deeds:{ give_alms:'☪ Give sadaqa', raise_runestone:null }, art:{ work_land:'irrigation' } },
      { culture:'norse', religion:'catholic', focuses:{ pray:BASE.pray, rest:'🔥 Rest by the long fire',
        work_land:'🌾 Work the farmstead', militia:'⛵ Train for the ship levy' }, deeds:{ raise_runestone:RUNESTONE } },
      { culture:'norse', religion:'norse_pagan', focuses:{ pray:'🔥 Make offerings to the gods' },
        deeds:{ raise_runestone:RUNESTONE } },
      { culture:'rus', religion:'orthodox', focuses:{ pray:'☦ Pray before the icons', rest:'🛁 Steam in the bathhouse',
        work_land:'🌾 Clear and sow the forest fields', militia:'🛡 Drill with the town thousand' },
      deeds:{ commission_icon:null } },
      { culture:'greek', religion:'orthodox', focuses:{ militia:'🛡 Drill with the provincial levy', work_land:BASE.work_land } },
      { culture:'turkic', religion:'tengri', focuses:{ pray:'🔥 Honor Tengri and the ancestors', work_land:'🐎 Tend the herds',
        militia:'🏹 Practice archery from the saddle' }, art:{ work_land:'herding' } },
      { culture:'magyar', religion:'catholic', focuses:{ pray:BASE.pray, rest:BASE.rest, work_land:BASE.work_land,
        market:BASE.market, militia:BASE.militia } },
      { culture:'coptic', religion:'eastern', focuses:{ pray:'✝ Keep the fasts and the hours',
        rest:'🛁 Rest and visit the baths', work_land:'🌾 Tend your irrigated fields' } },
      { culture:'ashkenazi', religion:'jewish', focuses:{ pray:'✡ Keep the prayers and the Sabbath' },
        deeds:{ give_alms:'✡ Give tzedakah' } },
      { culture:'finnic', religion:'baltic_pagan', focuses:{ pray:'🔥 Honor the old gods',
        work_land:'🌾 Clear and sow the forest fields' } }
    ],
    child:[
      { culture:'arabic', religion:'shia', focuses:{ study:'📖 Learn at the kuttab' } },
      { culture:'ashkenazi', religion:'jewish', focuses:{ study:'📖 Learn Torah and your letters' } },
      { culture:'rus', religion:'orthodox', focuses:{ study:'📖 Learn your letters from the psalms' } },
      { culture:'norse', religion:'catholic', focuses:{ study:'📖 Learn the lore of your kin' } },
      { culture:'english', religion:'catholic', focuses:{ study:BASE.study } }
    ],
    monk:[
      { culture:'arabic', religion:'shia', focuses:{ clergy_devotion:'☪ Keep the prayers and study the law',
        serve_church:'☪ Serve the faithful', market:'⚖ Sell the house’s surplus' } },
      { culture:'ashkenazi', religion:'jewish', focuses:{ clergy_devotion:'✡ Keep the prayers and study Torah' } }
    ],
    ruler:[
      { culture:'norse', religion:'catholic', focuses:{ govern:'🏛 Preside at the thing', ruler_devotion:BASE.ruler_devotion,
        ruler_hunt:'🦅 Hunt with the hird', train_arms:'🪓 Train with axe and shield',
        patronize:'📜 Reward skalds and learned men' }, deeds:{ raise_runestone:RUNESTONE } },
      { culture:'rus', religion:'orthodox', focuses:{ govern:'🛷 Make the rounds of your lands',
        ruler_devotion:'☦ Walk in the feast-day processions', ruler_hunt:'🐻 Hunt aurochs and bear',
        train_arms:'⚔ Train with the retinue' } },
      { culture:'turkic', religion:'sunni', focuses:{ govern:'⛺ Take counsel with the clan chiefs',
        ruler_devotion:'☪ Attend the Friday prayer in state', ruler_hunt:'🏹 Lead a ring hunt',
        train_arms:'🏹 Train at mounted archery', patronize:'📜 Patronize scholars and poets' } },
      { culture:'norman', religion:'catholic', focuses:{ train_arms:'🐎 Train with horse and lance', govern:BASE.govern } },
      { culture:'norse', religion:'norse_pagan', focuses:{ ruler_devotion:'🔥 Lead the blót' } },
      { culture:'magyar', religion:'catholic', focuses:{ govern:BASE.govern, ruler_hunt:BASE.ruler_hunt,
        train_arms:BASE.train_arms } }
    ],
    gentry:[
      { culture:'rus', religion:'orthodox', focuses:{ manage_manor:'🏡 Oversee your villages',
        serve_lord:'🤝 Serve in the prince’s retinue', gentry_devotion:'☦ Lead the household’s prayers',
        train_arms:'⚔ Train with the retinue' } },
      { culture:'arabic', religion:'shia', focuses:{ manage_manor:'🏡 Oversee your estates',
        serve_lord:'🤝 Attend your lord’s majlis', gentry_devotion:'☪ Lead the household’s prayers',
        gentry_hunt:'🦅 Hunt with falcon and hound' } },
      { culture:'norse', religion:'catholic', focuses:{ manage_manor:'🏡 Run the great farm',
        gentry_devotion:BASE.gentry_devotion, train_arms:'🪓 Train with axe and shield' } },
      { culture:'norman', religion:'catholic', focuses:{ train_arms:'🐎 Train with horse and lance',
        manage_manor:BASE.manage_manor } },
      { culture:'english', religion:'catholic', focuses:{ train_arms:SHIELD_WALL, serve_lord:BASE.serve_lord } }
    ]
  }
};

/* ---------- cases ---------- */

test('the fixed lists match the recorded lists, and changes-FD15.json names only 867 and 1066 lists', function () {
  if (EXPECTED_ERROR) throw EXPECTED_ERROR;
  const own = readJson(path.join(DIRECTORY, 'changes-FD15.json'));
  expect(own.card).toBe('FD15');
  Object.keys(own.lists).forEach(function (key) {
    expect(PINNED, key + ' is not pinned').not.toContain(key);
    expect(/^start:(867|1066):/.test(key) || ['role:gentry', 'role:king'].indexOf(key) >= 0, key).toBe(true);
  });
  const revised = applyChanges(BASELINE, changeFiles().filter(function (file) {
    return PINNED_REVISIONS.indexOf(cardOf(path.basename(file))) >= 0;
  }));
  for (const key of PINNED) {
    expect(canonical(EXPECTED[key]), key + ' is changed only by the approved revisions').toBe(canonical(revised[key]));
  }
  for (const date of DATES) {
    const recorded = Object.keys(BASELINE).filter(function (key) { return key.indexOf('start:' + date + ':') === 0; })
      .map(function (key) { return key.slice(('start:' + date + ':').length); }).sort();
    expect(Object.keys(EXPECTED_IDS[date]).sort(), date + ' starts').toEqual(recorded);
    recorded.forEach(function (id) {
      const list = EXPECTED['start:' + date + ':' + id];
      expect(Object.keys(list.focuses).sort(), date + ' ' + id + ' focuses').toEqual(idList(EXPECTED_IDS[date][id].focuses));
      expect(Object.keys(list.deeds).sort(), date + ' ' + id + ' deeds').toEqual(idList(EXPECTED_IDS[date][id].deeds));
    });
  }
});

for (const date of DATES) {
  describeSharedPage('867 and 1066 action lists at ' + date, { boot:bootDate(date) }, function () {
    const starts = Object.keys(EXPECTED_IDS[date]).sort();
    const chunks = Math.ceil(starts.length / CHUNK);
    for (let index = 0; index < chunks; index++) {
      const last = index === chunks - 1;
      test(date + ' starts ' + (index * CHUNK + 1) + (last ? ' onward' : ' to ' + ((index + 1) * CHUNK)) +
        ' list their own focuses and deeds' + (index ? '' : ', and every listed start is offered'),
      async function ({ page }, info) {
        const offered = await page.evaluate(offeredStarts, date);
        const faults = [];
        let ids = starts.slice(index * CHUNK, (index + 1) * CHUNK);
        if (!index) {
          starts.filter(function (id) { return offered.indexOf(id) < 0; }).forEach(function (id) {
            faults.push(date + ' ' + id + ' is listed but no longer offered');
          });
        }
        // A start the date newly offers is checked against the rule only, in the last case.
        const added = offered.filter(function (id) { return starts.indexOf(id) < 0; });
        if (last && added.length) {
          info.annotations.push({ type:'unlisted starts', description:date + ': ' + added.join(', ') });
          ids = ids.concat(added);
        }
        ids = ids.filter(function (id) { return offered.indexOf(id) >= 0; });
        for (let i = 0; i < ids.length; i++) {
          if (i) await discardCampaign(page);
          await beginStart(page, date, ids[i]);
          const live = await page.evaluate(liveLists);
          const key = 'start:' + date + ':' + ids[i];
          faults.push.apply(faults, ruleFaults(key, live));
          if (starts.indexOf(ids[i]) < 0) continue;
          const want = EXPECTED_IDS[date][ids[i]];
          if (canonical(Object.keys(live.focuses).sort()) !== canonical(idList(want.focuses))) {
            faults.push(key + ' focuses: expected ' + want.focuses + ', live ' + Object.keys(live.focuses).sort().join(' '));
          }
          if (canonical(Object.keys(live.deeds).sort()) !== canonical(idList(want.deeds))) {
            faults.push(key + ' deeds: expected ' + want.deeds + ', live ' + Object.keys(live.deeds).sort().join(' '));
          }
          const recorded = { defaultFocus:live.defaultFocus, sections:live.sections, focuses:live.focuses, deeds:live.deeds };
          faults.push.apply(faults, checkRecorded(key, recorded));
          // A recorded role that is this start as begun has the same list.
          ROLES.filter(function (role) { return role.bookmark === date && role.scenario === ids[i]; }).forEach(function (role) {
            faults.push.apply(faults, checkRecorded('role:' + role.id, recorded));
          });
        }
        expect(faults, 'differences from the expected lists').toEqual([]);
      });
    }

    test(date + ' commoner, child and religious households take their family’s wording', async function ({ page }) {
      const families = FAMILIES[date];
      await beginStart(page, date, 'farmer');
      const farmer = await page.evaluate(familyFacts, { families:families.commoner, deeds:COMMONER_DEEDS });
      expectFamilies(farmer, families.commoner);
      // Back home the London freeholder's list is the recorded Western list.
      const pinned = BASELINE['start:' + date + ':farmer'];
      Object.keys(pinned.focuses).forEach(function (id) {
        expect(farmer.back.focuses[id], 'home focus ' + id).toBe(pinned.focuses[id].label);
      });
      expect(farmer.back.deeds.give_alms).toBe(pinned.deeds.give_alms.label);
      // Steppe households train harder at the levy than the base practice.
      const steppe = families.commoner.findIndex(function (row) {
        return row.focuses.militia === '🏹 Practice archery from the saddle';
      });
      expect(training(farmer.rows[steppe].previews.militia, 'mar').dailyChance)
        .toBeCloseTo(training(farmer.back.previews.militia, 'mar').dailyChance * 7 / 6, 9);

      const child = await page.evaluate(familyFacts, { families:families.child, deeds:[], child:true });
      expectFamilies(child, families.child);

      await discardCampaign(page);
      await beginStart(page, date, 'monk');
      const monk = await page.evaluate(familyFacts, { families:families.monk, deeds:[] });
      expectFamilies(monk, families.monk);
      // Muslim and Jewish clergy have no bishop to court: no Standing note.
      expect(monk.rows[0].previews.clergy_devotion.notes).toEqual([]);
      expect(monk.back.previews.clergy_devotion.notes.length).toBe(1);
      expect(seasonal(monk.rows[0].previews.clergy_devotion, 'piety'))
        .toBeCloseTo(seasonal(monk.back.previews.clergy_devotion, 'piety'), 9);
      expect(monk.back.focuses.market).toBe('⚖ Sell the house’s surplus');
    });

    test(date + ' landed rulers and gentry take their family’s wording and numbers', async function ({ page }) {
      const families = FAMILIES[date];
      await beginStart(page, date, 'baron');
      const ruler = await page.evaluate(familyFacts, { families:families.ruler, deeds:COMMONER_DEEDS });
      expectFamilies(ruler, families.ruler);
      // English rulers of these dates train for the shield wall.
      expect(ruler.back.focuses.train_arms).toBe(SHIELD_WALL);
      // The steppe ring hunt trains Martial twice as fast as a court hunt.
      const ring = families.ruler.findIndex(function (row) { return row.focuses.ruler_hunt === '🏹 Lead a ring hunt'; });
      expect(training(ruler.rows[ring].previews.ruler_hunt, 'mar').dailyChance)
        .toBeCloseTo(training(ruler.back.previews.ruler_hunt, 'mar').dailyChance * 2, 9);
      // A pagan ruler's rites trade the Standing step for prestige; one day pays what the preview shows.
      const rites = await page.evaluate(tickFacts, { culture:'norse', religion:'norse_pagan', focus:'ruler_devotion' });
      expect(rites.variant).toBe('norse_blot_' + date);
      expect(rites.shown).toBe(true);
      expect(rites.focus).toBe('ruler_devotion');
      expect(rites.preview.notes).toEqual([]);
      expect(seasonal(rites.preview, 'prestige')).toBe(2);
      expect(rites.piety).toBeCloseTo(seasonal(rites.preview, 'piety'), 6);
      expect(rites.prestige).toBeCloseTo(2, 6);

      await discardCampaign(page);
      await beginStart(page, date, 'knight');
      const gentry = await page.evaluate(familyFacts, { families:families.gentry, deeds:[] });
      expectFamilies(gentry, families.gentry);
    });
  });
}

test('a JSON mod layers its own variant after the shipped ones and cannot replace a shipped variant',
  async function ({ page }, info) {
    const mod = {
      name:'Holy wells',
      focuses:[{ id:'pray', variants:[{ id:'holy_well_1066', selector:{ bookmarksAny:['1066'], culturesAny:['gaelic'] },
        label:'☘ Pray at the holy well', desc:'Leave a prayer and a token at the well of the local saint. (+piety)' }] }]
    };
    await openGameWithMods(page, info, [JSON.stringify(mod)]);
    const rejected = await page.evaluate(function () {
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
      }
      const before = snapshot();
      const focus = FB.mods.validate(JSON.parse(JSON.stringify({ name:'Replace a shipped prayer',
        focuses:[{ id:'pray', variants:[{ id:'islamic_prayers_1066', selector:{ bookmarksAny:['1066'] }, label:'Replaced' }] }] })));
      const deed = FB.mods.validate(JSON.parse(JSON.stringify({ name:'Replace a shipped alms',
        deeds:[{ id:'give_alms', variants:[{ id:'sadaqa_867', selector:{ bookmarksAny:['867'] }, label:'Replaced' }] }] })));
      return { focus:focus.join(' '), deed:deed.join(' '), unchanged:before === snapshot(),
        shipped:FB.builtinActionVariant('focuses', 'pray', 'islamic_prayers_1066') &&
          FB.builtinActionVariant('deeds', 'give_alms', 'sadaqa_867'),
        modShipped:FB.builtinActionVariant('focuses', 'pray', 'holy_well_1066') };
    });
    expect(rejected.focus).toContain('cannot replace the built-in variant islamic_prayers_1066');
    expect(rejected.deed).toContain('cannot replace the built-in variant sadaqa_867');
    expect(rejected.unchanged).toBe(true);
    expect(rejected.shipped).toBe(true);
    expect(rejected.modShipped).toBe(false);

    await startPreparedParityGame(page, { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' });
    const result = await page.evaluate(function () {
      const s = FB.state, c = s.chars[s.player.charId];
      const ids = FBDATA.focuses.find(function (row) { return row.id === 'pray'; }).variants.map(function (row) { return row.id; });
      function read(culture, religion) {
        c.culture = culture;
        c.religion = religion;
        const variant = FB.actionVariant(s, 'focus', 'pray');
        return { variant:variant ? variant.id : null, label:FB.focusLabel(s, 'pray') };
      }
      const home = { culture:c.culture, religion:c.religion };
      const out = { ids:ids, gaelic:read('gaelic', 'catholic'), norse:read('norse', 'norse_pagan'),
        home:read(home.culture, home.religion) };
      return out;
    });
    const shipped = ['jewish_prayers_1066', 'islamic_prayers_1066', 'orthodox_icons_1066', 'eastern_fasts_1066',
      'norse_offerings_1066', 'old_gods_1066', 'tengri_offerings_1066'];
    expect(result.ids.filter(function (id) { return shipped.indexOf(id) >= 0 || id === 'holy_well_1066'; }))
      .toEqual(shipped.concat(['holy_well_1066']));
    expect(result.ids[result.ids.length - 1]).toBe('holy_well_1066');
    expect(result.gaelic).toEqual({ variant:'holy_well_1066', label:'☘ Pray at the holy well' });
    expect(result.norse).toEqual({ variant:'norse_offerings_1066', label:'🔥 Make offerings to the gods' });
    expect(result.home).toEqual({ variant:null, label:'🙏 Keep the faith' });
  });
