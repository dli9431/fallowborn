'use strict';
/* Daily focuses and deeds for 1096 and 1204.

   data/actions_1096.js and data/actions_1204.js word existing focuses and
   deeds for the culture families and roles of their dates (the crusading
   Latin West, the Byzantine courts, the Seljuk and other Turkic lords and
   their guards, the Fatimid, Ayyubid and Khwarazmian lands, the Qipchaq camp,
   Armenian lords, Italian trading cities and the Jewish communities), and add
   the merchants’ council focus for Italian merchant households. Each variant
   keeps the work and the numbers of the record it varies.

   Every start each date offers is begun from the start code the action-lists
   parity spec uses. For each start the spec checks:
   - its Daily Focus ids, listed here;
   - at least one income or support focus, one rest and one devotion, and no
     focus of another role (FD16 role versions named below are allowed);
   - the labels and variant ids FD16 authors, listed here;
   - the whole list (focuses with labels and previews, deeds with sections,
     labels and blocked reasons, sections and the default focus) against
     tests/e2e/fixtures/action-lists with every changes file applied, which
     checks changes-FD16.json. A difference prints the live record in full.
   Further cases check that the dated tables validate, that a mod cannot
   replace a shipped variant, that a real JSON mod appends its own variant
   after them, and that the selectors read the player's date, culture and
   faith purely. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReviewStartRules } = require('../support/game/released-starts');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/actions.js', 'js/action_conditions.js', 'js/mods.js', 'js/technology.js',
  'data/actions.js', 'data/action_roles.js', 'data/actions_1096.js', 'data/actions_1204.js',
  'data/cultures.js', 'data/technology.js', 'js/station.js', 'js/mobile_confederations.js',
  'js/systems.js', 'js/main.js'
]);
// Declared royal courts decide a ruler's spouse and heirs, and move every seeded roll after them.
dependsOnRuntime(__filename, [
  'js/royal_settlements.js', 'data/bookmark_1096_scaffold_a.js', 'data/bookmark_1096_scaffold_b.js',
  'data/bookmark_1204_terrain.js'
]);
dependsOnRuntime(__filename, ['data/bookmark_1096.js', 'data/bookmark_1204.js']);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];
// Starts begun in one case.
const CHUNK = 6;

/* The Daily Focus ids of every start the two dates offer. */
const FOCUS_IDS = {
  '1096':{
    alexios_1096:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    apprentice:['craft_work', 'market', 'militia', 'pray', 'rest'],
    baron:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    bohemond_1096:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    farmer:['market', 'militia', 'pray', 'rest', 'work_land'],
    godfrey_1096:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    guard_recruit_1096:['drill', 'pray', 'rest', 'stand_guard', 'toil'],
    kilij_arslan_1096:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    knight:['gentry_devotion', 'gentry_hunt', 'manage_manor', 'serve_lord', 'train_arms'],
    mainz_jewish_household_1096:['craft_work', 'market', 'militia', 'pray', 'rest'],
    matilda_1096:['courtly_graces', 'govern', 'patronize', 'ruler_devotion', 'ruler_hunt'],
    monk:['clergy_devotion', 'clergy_retreat', 'copy_books', 'market', 'serve_church'],
    pilgrim_household_1096:['craft_work', 'market', 'militia', 'pray', 'rest'],
    raymond_1096:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    rodrigo_diaz_1096:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    serf:['militia', 'pray', 'rest', 'toil'],
    soldier:['drill', 'market', 'pray', 'rest', 'stand_guard'],
    yaghi_siyan_1096:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms']
  },
  '1204':{
    apprentice:['craft_work', 'market', 'militia', 'pray', 'rest'],
    baldwin_1204:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    baron:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    constantinople_household_1204:['craft_work', 'market', 'militia', 'pray', 'rest'],
    constantinople_merchant_household_1204:['market', 'merchant_council', 'militia', 'pray', 'rest', 'trade_run'],
    farmer:['market', 'militia', 'pray', 'rest', 'work_land'],
    guard_recruit_1204:['drill', 'pray', 'rest', 'stand_guard', 'toil'],
    innocent_1204:['clergy_devotion', 'clergy_retreat', 'copy_books', 'serve_church', 'train_arms'],
    knight:['gentry_devotion', 'gentry_hunt', 'manage_manor', 'serve_lord', 'train_arms'],
    laskaris_1204:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    monk:['clergy_devotion', 'clergy_retreat', 'copy_books', 'market', 'serve_church'],
    muhammad_1204:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
    qipchaq_leader_1204:['camp_rest', 'hold_council', 'hunt_with_guard', 'leader_devotion', 'ride_columns'],
    serf:['militia', 'pray', 'rest', 'toil'],
    siwa_delegate_1204:['market', 'militia', 'pray', 'rest', 'work_land'],
    soldier:['drill', 'market', 'pray', 'rest', 'stand_guard']
  }
};

/* The variant id and label each start shows for the focuses and deeds FD16
   varies. A start not named here shows no FD16 variant. */
const TAKE_CROSS_1096 = ['take_cross_1096', '✝ Take the cross…'];
const GRIEVANCES = function (date) { return ['grievances_' + date, '⚖ Sit for the court of grievances']; };
const SEEN = {
  'start:1096:alexios_1096':{ focuses:{
    govern:['logothetes_1096', '📜 Hear the logothetes’ reports'],
    ruler_devotion:['imperial_liturgy_1096', '☦ Stand in state at the liturgy'],
    ruler_hunt:['archontes_hunt_1096', '🦅 Hunt with the archontes'] } },
  'start:1096:kilij_arslan_1096':{ focuses:{
    govern:['diwan_1096', '📜 Sit in the diwan'],
    ruler_devotion:['friday_prayer_1096', '🕌 Ride to the Friday prayer'],
    ruler_hunt:['steppe_hunt_1096', '🏹 Hunt with bow and falcon'] }, deeds:{ hold_court:GRIEVANCES('1096') } },
  'start:1096:yaghi_siyan_1096':{ focuses:{
    govern:['diwan_1096', '📜 Sit in the diwan'],
    ruler_devotion:['friday_prayer_1096', '🕌 Ride to the Friday prayer'],
    ruler_hunt:['steppe_hunt_1096', '🏹 Hunt with bow and falcon'] }, deeds:{ hold_court:GRIEVANCES('1096') } },
  'start:1096:guard_recruit_1096':{ focuses:{
    drill:['bow_and_horse_1096', '🏹 Train with bow and horse'],
    stand_guard:['citadel_watch_1096', '🏰 Keep watch at the citadel'] } },
  'start:1096:knight':{ focuses:{ gentry_devotion:['cross_vow_1096', '✝ Weigh the vow of the cross'] },
    deeds:{ join_great_holy_war:TAKE_CROSS_1096 } },
  'start:1096:mainz_jewish_household_1096':{ focuses:{ rest:['sabbath_rest_1096', '🕯 Keep the Sabbath’s rest'] } },
  'start:1096:monk':{ focuses:{ market:['cellarer_1096', '🧺 Sell the house’s surplus'] },
    deeds:{ join_great_holy_war:TAKE_CROSS_1096 } },
  'start:1204:laskaris_1204':{ focuses:{
    govern:['offices_in_exile_1204', '📜 Keep the old offices of state'],
    ruler_devotion:['imperial_liturgy_1204', '☦ Stand in state at the liturgy'],
    ruler_hunt:['archontes_hunt_1204', '🦅 Hunt with the archontes'] } },
  'start:1204:muhammad_1204':{ focuses:{
    govern:['diwan_1204', '📜 Sit in the diwan'],
    ruler_devotion:['friday_prayer_1204', '🕌 Ride to the Friday prayer'] }, deeds:{ hold_court:GRIEVANCES('1204') } },
  'start:1204:innocent_1204':{ focuses:{ train_arms:['church_castles_1204', '🏰 Inspect the Church’s castles'] } },
  'start:1204:constantinople_household_1204':{ focuses:{ craft_work:['guild_rules_1204', '🔨 Work by the guild’s old rules'] } },
  'start:1204:constantinople_merchant_household_1204':{ focuses:{ trade_run:['sea_ventures_1204', '⛵ Send goods by sea'] } },
  'start:1204:guard_recruit_1204':{ focuses:{
    drill:['bow_and_horse_1204', '🏹 Train with bow and horse'],
    stand_guard:['citadel_watch_1204', '🏰 Keep watch at the citadel'] } },
  'start:1204:qipchaq_leader_1204':{ focuses:{
    leader_devotion:['ancestor_stones_1204', '🗿 Honor the ancestors’ stones'],
    camp_rest:['pasture_camp_1204', '🐑 Rest at the pasture camp'] } },
  'start:1204:siwa_delegate_1204':{ focuses:{
    market:['suq_1204', '⚖ Bargain in the suq'],
    work_land:['watered_fields_1204', '🌾 Water and work your fields'] } },
  'start:1204:monk':{ focuses:{ market:['cellarer_1204', '🧺 Sell the house’s surplus'] } }
};
['apprentice', 'baron', 'bohemond_1096', 'farmer', 'godfrey_1096', 'matilda_1096', 'pilgrim_household_1096',
  'raymond_1096', 'rodrigo_diaz_1096', 'soldier'].forEach(function (id) {
  SEEN['start:1096:' + id] = { deeds:{ join_great_holy_war:TAKE_CROSS_1096 } };
});

/* Every variant the two dated tables ship, by record, in declared order. */
const SHIPPED = {
  focuses:{
    govern:['logothetes_1096', 'diwan_1096', 'offices_in_exile_1204', 'diwan_1204'],
    ruler_devotion:['armenian_monasteries_1096', 'imperial_liturgy_1096', 'friday_prayer_1096',
      'armenian_monasteries_1204', 'imperial_liturgy_1204', 'friday_prayer_1204'],
    ruler_hunt:['archontes_hunt_1096', 'steppe_hunt_1096', 'archontes_hunt_1204', 'steppe_hunt_1204'],
    gentry_devotion:['icon_prayers_1096', 'cross_vow_1096', 'icon_prayers_1204'],
    train_arms:['church_castles_1096', 'church_castles_1204'],
    rest:['sabbath_rest_1096', 'sabbath_rest_1204'],
    market:['cellarer_1096', 'suq_1096', 'cellarer_1204', 'suq_1204'],
    work_land:['watered_fields_1096', 'watered_fields_1204'],
    craft_work:['guild_rules_1096', 'guild_rules_1204', 'guild_statutes_1204'],
    trade_run:['sea_ventures_1096', 'sea_ventures_1204'],
    drill:['bow_and_horse_1096', 'bow_and_horse_1204'],
    stand_guard:['citadel_watch_1096', 'citadel_watch_1204'],
    leader_devotion:['ancestor_stones_1204'],
    camp_rest:['pasture_camp_1204']
  },
  deeds:{
    join_great_holy_war:['take_cross_1096', 'take_cross_1204'],
    hold_court:['grievances_1096', 'grievances_1204']
  }
};
const SHIPPED_IDS = [].concat.apply([], ['focuses', 'deeds'].map(function (kind) {
  return Object.keys(SHIPPED[kind]).reduce(function (all, id) { return all.concat(SHIPPED[kind][id]); }, []);
}));

/* Who may see which focus. lead_host, scheming and lead_followers follow a war,
   a plot or sworn followers and are not checked. */
const COMMONER_WORK = ['toil', 'militia', 'work_land', 'market', 'keep_house', 'craft_work', 'trade_run',
  'keep_records', 'practice_physic', 'scholarly_work', 'drill', 'stand_guard', 'merchant_council'];
const CLASS_FOCUSES = {
  commoner:COMMONER_WORK.concat(['pray', 'rest']),
  gentry:['manage_manor', 'serve_lord', 'courtly_graces', 'train_arms', 'gentry_devotion', 'gentry_hunt'],
  ruler:['govern', 'patronize', 'courtly_graces', 'train_arms', 'ruler_devotion', 'ruler_hunt'],
  church:['copy_books', 'serve_church', 'shepherd_diocese', 'administer_temporalities',
    'clergy_devotion', 'clergy_retreat'],
  leader:['ride_columns', 'hold_council', 'hunt_with_guard', 'leader_devotion', 'camp_rest']
};
// Another role's focus is allowed only in the role version FD16 gives it.
const ROLE_VERSIONS = {
  church:{ market:'🧺 Sell the house’s surplus', train_arms:'🏰 Inspect the Church’s castles' }
};
const SITUATIONAL = ['lead_host', 'scheming', 'lead_followers'];
const INCOME_OR_SUPPORT = ['toil', 'work_land', 'market', 'keep_house', 'craft_work', 'trade_run', 'keep_records',
  'practice_physic', 'scholarly_work', 'drill', 'stand_guard', 'merchant_council', 'serve_church',
  'shepherd_diocese', 'administer_temporalities', 'manage_manor', 'serve_lord', 'courtly_graces', 'govern',
  'ride_columns', 'hold_council'];
const RESTS = ['rest', 'gentry_hunt', 'ruler_hunt', 'clergy_retreat', 'camp_rest'];
const DEVOTIONS = ['pray', 'gentry_devotion', 'ruler_devotion', 'clergy_devotion', 'leader_devotion'];

/* ---------- recorded lists (Node) ---------- */

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function plainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function cardOf(name) {
  const match = /^changes-(.+)\.json$/.exec(name);
  return match ? match[1] : null;
}

// The recorded lists of both dates and the staged count, every changes file applied in card order.
function expectedLists() {
  const lists = {};
  ['baseline-1096.json', 'baseline-1204.json', 'baseline-roles.json'].forEach(function (name) {
    Object.assign(lists, readJson(path.join(DIRECTORY, name)).lists);
  });
  fs.readdirSync(DIRECTORY).filter(cardOf).sort(function (a, b) {
    return cardOf(a).localeCompare(cardOf(b), 'en', { numeric:true, sensitivity:'base' }) || (a < b ? -1 : a > b ? 1 : 0);
  }).forEach(function (name) {
    const data = readJson(path.join(DIRECTORY, name)).lists;
    Object.keys(data).forEach(function (key) {
      const list = lists[key], change = data[key];
      if (!list) return;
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
const EXPECTED = expectedLists();
const FD16_CHANGES = readJson(path.join(DIRECTORY, 'changes-FD16.json'));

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

/* One line per difference from the recorded list, with the live record in full
   so an intended change can be copied into changes-FD16.json. */
function compareLists(key, expected, live) {
  const out = [];
  if (!expected) return [key + ' is not recorded'];
  if (expected.defaultFocus !== live.defaultFocus) {
    out.push(key + ' default focus: expected ' + JSON.stringify(expected.defaultFocus) + ', live ' + JSON.stringify(live.defaultFocus));
  }
  if (canonical(expected.sections) !== canonical(live.sections)) {
    out.push(key + ' sections: live ' + JSON.stringify(live.sections));
  }
  ['focuses', 'deeds'].forEach(function (field) {
    const want = expected[field] || {}, have = live[field] || {};
    Object.keys(want).concat(Object.keys(have).filter(function (id) { return !want[id]; })).sort().forEach(function (id) {
      const a = want[id] ? canonical(want[id]) : null, b = have[id] ? canonical(have[id]) : null;
      if (a !== b) out.push(key + ' ' + field + ' ' + id + ': expected ' + a + ', live ' + b);
    });
  });
  return out;
}

/* The role checks of one live list: the class of household, then the rest,
   devotion and income or support it keeps and any focus of another role. */
function roleFaults(key, live) {
  const ids = Object.keys(live.focuses), out = [];
  const roles = live.roles;
  const kind = roles.indexOf('following_leader') >= 0 ? 'leader'
    : roles.indexOf('church_office') >= 0 ? 'church'
      : roles.indexOf('landed_ruler') >= 0 ? 'ruler'
        : roles.indexOf('secular_clergy') >= 0 || roles.indexOf('cloistered') >= 0 ? 'church'
          : roles.indexOf('unlanded_gentry') >= 0 ? 'gentry' : 'commoner';
  function some(list) { return ids.some(function (id) { return list.indexOf(id) >= 0; }); }
  if (!some(INCOME_OR_SUPPORT)) out.push(key + ' (' + kind + ') has no income or support focus');
  if (!some(RESTS)) out.push(key + ' (' + kind + ') has no rest');
  if (!some(DEVOTIONS)) out.push(key + ' (' + kind + ') has no devotion');
  ids.forEach(function (id) {
    if (SITUATIONAL.indexOf(id) >= 0 || CLASS_FOCUSES[kind].indexOf(id) >= 0) return;
    const version = ROLE_VERSIONS[kind] && ROLE_VERSIONS[kind][id];
    if (version && live.focuses[id].label === version) return;
    out.push(key + ' (' + kind + ') lists ' + id + ' (' + live.focuses[id].label + '), a focus of another role');
  });
  return out;
}

// The FD16 labels and variant ids of one live list; no other FD16 variant shows.
function variantFaults(key, live) {
  const seen = SEEN[key] || {}, out = [];
  ['focuses', 'deeds'].forEach(function (field) {
    const want = seen[field] || {};
    Object.keys(want).forEach(function (id) {
      const record = live[field][id];
      if (!record) { out.push(key + ' does not list ' + id); return; }
      if (record.label !== want[id][1]) out.push(key + ' ' + id + ' label ' + JSON.stringify(record.label));
      if (live.variants[field][id] !== want[id][0]) out.push(key + ' ' + id + ' variant ' + live.variants[field][id]);
    });
    Object.keys(live.variants[field]).forEach(function (id) {
      if (!want[id] && SHIPPED_IDS.indexOf(live.variants[field][id]) >= 0) {
        out.push(key + ' ' + id + ' unexpectedly shows ' + live.variants[field][id]);
      }
    });
  });
  return out;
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

/* The start code the action-lists parity spec uses for one start: its fixed
   county, else a county its story is bound to, else (for an ordinary start)
   the first allowed Western county, else the first allowed county. */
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

/* The live lists of the begun player in the parity spec's shape, with the
   player's roles, culture and faith and the variant each listed focus and
   deed resolves to. */
function liveLists() {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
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
  function variantId(kind, id) {
    const variant = FB.actionVariant(s, kind, id);
    return variant ? variant.id : null;
  }
  const focuses = {}, deeds = {}, variants = { focuses:{}, deeds:{} };
  FB.listFocusChoices(s).forEach(function (status) {
    const focus = status.action;
    focuses[focus.id] = { label:text(FB.focusLabel(s, focus)), can:!!status.can, reason:text(status.reason),
      preview:preview(status.preview) };
    const id = variantId('focus', focus.id);
    if (id) variants.focuses[focus.id] = id;
  });
  FB.listInstants(s, { deferEligibility:true }).forEach(function (item) {
    const action = item.a, status = FB.instantStatus(s, action.id, { shown:true, deferPreview:true });
    deeds[action.id] = {
      label:text(typeof action.uiLabel === 'function' ? action.uiLabel(s)
        : FB.dataText(s, p.charId, 'action', action.id, action, 'label', {})),
      section:FB.deeds.sectionForAction(action, 'theme') || null,
      typeSection:FB.deeds.sectionForAction(action, 'action-type') || null,
      can:!!status.can, reason:text(status.reason)
    };
    const id = variantId('deed', action.id);
    if (id) variants.deeds[action.id] = id;
  });
  return {
    defaultFocus:FB.defaultFocus(s) || null,
    sections:FB.deeds.sections(s, 'theme').map(function (section) { return section.id; }),
    focuses:focuses,
    deeds:deeds,
    variants:variants,
    roles:FB.actionRoles(s).slice().sort(),
    culture:c.culture,
    faith:c.religion
  };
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

async function bootBookmark(page, info, date) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function (id) {
    if (!FBDATA.bookmarks[id]) throw new Error('Missing bookmark ' + id);
    FBDATA.bookmarks[id].hidden = false;
  }, date);
  await activateBookmark(page, date);
}

function bootDate(date) {
  return function (page, info) { return bootBookmark(page, info, date); };
}

/* ---------- cases ---------- */

test('changes-FD16.json records exactly the FD16 labels of 1096 and 1204 lists', function () {
  const keys = Object.keys(FD16_CHANGES.lists).sort();
  expect(FD16_CHANGES).toMatchObject({ schema:1, card:'FD16' });
  // Rodrigo Diaz as begun is the parity spec's staged count, with the same changes.
  expect(keys).toEqual(Object.keys(SEEN).concat(['role:count']).sort());
  keys.forEach(function (key) {
    const change = FD16_CHANGES.lists[key], seen = SEEN[key === 'role:count' ? 'start:1096:rodrigo_diaz_1096' : key];
    expect(Object.keys(change).sort(), key).toEqual(Object.keys(seen).sort());
    Object.keys(seen).forEach(function (field) {
      const ids = Object.keys(change[field]).filter(function (id) { return id !== 'merchant_council'; }).sort();
      expect(ids, key + ' ' + field).toEqual(Object.keys(seen[field]).sort());
      ids.forEach(function (id) {
        expect(change[field][id].label, key + ' ' + id).toBe(seen[field][id][1]);
      });
    });
  });
  // The new focus is listed for the Italian merchant household of 1204 only.
  expect(FD16_CHANGES.lists['start:1204:constantinople_merchant_household_1204'].focuses.merchant_council)
    .toEqual({ can:true, label:'⚖ Sit on the merchants’ council', reason:'',
      preview:{ daily:[], notes:['County support: 1 per season'],
        seasonal:[{ amount:2, reward:true, type:'prestige' }],
        training:[{ dailyChance:0.002916667, seasonChance:0.231168584, skill:'dip' }] } });
});

test('the 1096 and 1204 tables validate, name their own date and keep their shipped variants',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (input) {
      const records = { focuses:FBDATA.focuses, deeds:FBDATA.deeds };
      const order = {}, dates = [], builtin = [];
      ['focuses', 'deeds'].forEach(function (kind) {
        order[kind] = {};
        Object.keys(input.shipped[kind]).forEach(function (id) {
          const record = records[kind].find(function (row) { return row.id === id; });
          const mine = (record.variants || []).filter(function (variant) {
            return input.ids.indexOf(variant.id) >= 0;
          });
          order[kind][id] = mine.map(function (variant) { return variant.id; });
          mine.forEach(function (variant) {
            const date = variant.id.slice(-4);
            if (JSON.stringify(variant.selector.bookmarksAny) !== JSON.stringify([date])) dates.push(variant.id);
            if (!FB.builtinActionVariant(kind, id, variant.id)) builtin.push(variant.id);
          });
        });
      });
      const council = FBDATA.focuses.find(function (row) { return row.id === 'merchant_council'; });
      const tables = {};
      ['1096', '1204'].forEach(function (date) {
        const table = FBDATA.datedActions[date];
        tables[date] = { focuses:table.focuses.map(function (row) { return row.id; }),
          deeds:table.deeds.length, focusVariants:Object.keys(table.focusVariants).sort(),
          deedVariants:Object.keys(table.deedVariants).sort(), focusRoutines:Object.keys(table.focusRoutines),
          deedRoutines:Object.keys(table.deedRoutines).length, deedEvents:Object.keys(table.deedEvents).length };
      });
      const faults = FB.validateActionData();
      const technology = FB.validateTechnologyData(true).filter(function (error) {
        return error.indexOf('merchant_council') >= 0;
      });
      // A mod may not replace a shipped variant; neither the check nor the refused import changes anything.
      const shadow = { name:'Shadow diwan', focuses:[{ id:'govern', variants:[{ id:'diwan_1096',
        selector:{ bookmarksAny:['1096'] }, label:'📜 Hold the shadow diwan' }] }] };
      function snapshot() {
        return { data:JSON.stringify(FBDATA), rng:JSON.stringify(FB.getRngState()), uid:FB.getUidCounter(),
          sig:FB.mods.sig() };
      }
      function same(a, b) {
        return { data:a.data === b.data, rng:a.rng === b.rng, uid:a.uid === b.uid, sig:a.sig === b.sig };
      }
      const before = snapshot();
      const refused = FB.mods.validate(JSON.parse(JSON.stringify(shadow)));
      const validated = snapshot();
      let applied = 'accepted';
      try { FB.mods.apply(JSON.parse(JSON.stringify(shadow))); } catch (error) { applied = error.message; }
      const after = snapshot();
      return {
        faults:faults, technology:technology,
        review:FBDATA.techImpactReviews.features.merchant_council.mode,
        order:order, dates:dates, builtin:builtin, tables:tables,
        council:{ visibility:council.visibility, contexts:council.contexts, art:council.art, order:council.order,
          handler:council.handler, routine:FBDATA.focusRoutines.merchant_council },
        refused:refused.join(' '), applied:applied,
        unchanged:{ validate:same(before, validated), apply:same(validated, after) }
      };
    }, { shipped:SHIPPED, ids:SHIPPED_IDS });
    expect(result.faults).toEqual([]);
    expect(result.technology).toEqual([]);
    expect(result.review).toBe('none');
    expect(result.order).toEqual(SHIPPED);
    expect(result.dates, 'variants naming another date').toEqual([]);
    expect(result.builtin, 'variants not protected as shipped').toEqual([]);
    expect(result.tables['1096']).toEqual({ focuses:['merchant_council'], deeds:0,
      focusVariants:['craft_work', 'drill', 'gentry_devotion', 'govern', 'market', 'rest', 'ruler_devotion',
        'ruler_hunt', 'stand_guard', 'trade_run', 'train_arms', 'work_land'],
      deedVariants:['hold_court', 'join_great_holy_war'], focusRoutines:['merchant_council'],
      deedRoutines:0, deedEvents:0 });
    expect(result.tables['1204']).toEqual({ focuses:[], deeds:0,
      focusVariants:['camp_rest', 'craft_work', 'drill', 'gentry_devotion', 'govern', 'leader_devotion', 'market',
        'rest', 'ruler_devotion', 'ruler_hunt', 'stand_guard', 'trade_run', 'train_arms', 'work_land'],
      deedVariants:['hold_court', 'join_great_holy_war'], focusRoutines:[], deedRoutines:0, deedEvents:0 });
    expect(result.council).toEqual({
      visibility:{ bookmarksAny:['1096', '1204'], culturesAny:['italian'], careerRoles:['trading'],
        notStation:'isLanded', rolesNone:['following_leader', 'landless_rank_holder'] },
      contexts:['home'], art:'hall', order:10961, handler:'declarative_focus',
      routine:[{ kind:'resource', resource:'prestige', base:2 }, { kind:'countySupport', amount:1 },
        { kind:'training', chance:0.35, skill:'dip' }]
    });
    expect(result.refused).toContain('cannot replace the built-in variant diwan_1096');
    expect(result.applied).toContain('cannot replace the built-in variant diwan_1096');
    const same = { data:true, rng:true, uid:true, sig:true };
    expect(result.unchanged).toEqual({ validate:same, apply:same });
  });

test('a JSON mod appends its own variant after the shipped 1096 variants of Govern the demesne',
  async function ({ page }, info) {
    const mod = JSON.stringify({ name:'Lotharingian chancery', focuses:[{ id:'govern', variants:[{
      id:'lotharingian_chancery', selector:{ bookmarksAny:['1096'], culturesAny:['frankish'] },
      label:'📜 Seal charters in the chancery',
      desc:'Have your chaplains draw up and seal charters for your vassals and churches. (+revenue, +standing)' }] }] });
    await useReviewStartRules(page);
    await openGameWithMods(page, info, [mod]);
    await page.evaluate(function () { FBDATA.bookmarks['1096'].hidden = false; });
    await activateBookmark(page, '1096');
    await beginStart(page, '1096', 'godfrey_1096');
    const result = await page.evaluate(function (live) {
      const s = FB.state, read = new Function('return (' + live + ')')();
      const govern = FBDATA.focuses.find(function (row) { return row.id === 'govern'; });
      const lists = read();
      return { ids:govern.variants.map(function (row) { return row.id; }), culture:lists.culture,
        govern:lists.focuses.govern, variant:lists.variants.focuses.govern,
        desc:FB.focusDescription(s, 'govern'), devotion:lists.focuses.ruler_devotion.label };
    }, liveLists.toString());
    expect(result.culture).toBe('frankish');
    // Other dates ship their own Govern variants; the import comes after every shipped one, ours in order.
    expect(result.ids[result.ids.length - 1]).toBe('lotharingian_chancery');
    expect(result.ids.filter(function (id) {
      return SHIPPED.focuses.govern.indexOf(id) >= 0 || id === 'lotharingian_chancery';
    })).toEqual(SHIPPED.focuses.govern.concat(['lotharingian_chancery']));
    expect(result.variant).toBe('lotharingian_chancery');
    expect(result.govern.label).toBe('📜 Seal charters in the chancery');
    expect(result.desc).toBe('Have your chaplains draw up and seal charters for your vassals and churches. (+revenue, +standing)');
    // The work and its preview stay those of the recorded list.
    expect(canonical(result.govern.preview)).toBe(canonical(EXPECTED['start:1096:godfrey_1096'].focuses.govern.preview));
    expect(result.devotion).toBe('👑 Keep the court’s devotions');
  });

for (const date of ['1096', '1204']) {
  describeSharedPage('focuses and deeds at ' + date, { boot:bootDate(date) }, function () {
    const starts = Object.keys(FOCUS_IDS[date]).sort();
    const chunks = Math.ceil(starts.length / CHUNK);
    for (let index = 0; index < chunks; index++) {
      const ids = starts.slice(index * CHUNK, (index + 1) * CHUNK);
      test(date + ' starts ' + (index * CHUNK + 1) + ' to ' + (index * CHUNK + ids.length) +
        ' keep a role’s own focuses, the FD16 wording and their recorded lists', async function ({ page }) {
        if (!index) expect(await page.evaluate(offeredStarts, date), date + ' offered starts').toEqual(starts);
        const faults = [];
        for (let i = 0; i < ids.length; i++) {
          if (i) await discardCampaign(page);
          await beginStart(page, date, ids[i]);
          const live = await page.evaluate(liveLists);
          const key = 'start:' + date + ':' + ids[i];
          const listed = Object.keys(live.focuses).sort();
          if (JSON.stringify(listed) !== JSON.stringify(FOCUS_IDS[date][ids[i]])) {
            faults.push(key + ' lists ' + JSON.stringify(listed) + ' (' + live.culture + ', ' + live.faith + ', ' + live.roles.join(' ') + ')');
          }
          faults.push.apply(faults, roleFaults(key, live));
          faults.push.apply(faults, variantFaults(key, live));
          faults.push.apply(faults, compareLists(key, EXPECTED[key], live));
          // Rodrigo Diaz as begun is the staged count of the parity spec.
          if (key === 'start:1096:rodrigo_diaz_1096') faults.push.apply(faults, compareLists('role:count', EXPECTED['role:count'], live));
        }
        expect(faults, 'differences from the FD16 lists').toEqual([]);
      });
    }
  });
}

describeSharedPage('selectors at 1096', { boot:bootDate('1096') }, function () {
  test('variants follow the player’s faith, culture and date and reading them changes nothing',
    async function ({ page }) {
      await beginStart(page, '1096', 'apprentice');
      const result = await page.evaluate(function () {
        const s = FB.state, c = s.chars[s.player.charId], out = {};
        function read() {
          const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
          function variant(kind, id) { const v = FB.actionVariant(s, kind, id); return v ? v.id : null; }
          const facts = {
            market:FB.focusLabel(s, 'market'), marketVariant:variant('focus', 'market'),
            rest:FB.focusLabel(s, 'rest'), craft:FB.focusLabel(s, 'craft_work'),
            cross:variant('deed', 'join_great_holy_war'),
            council:FB.focusStatus(s, 'merchant_council').shown
          };
          facts.pure = before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) && uid === FB.getUidCounter();
          return facts;
        }
        // The probes are put back before the page's next refresh reads the start's world revision.
        const religion = c.religion, culture = c.culture, start = s.start.id;
        try {
          out.latin = read();
          c.religion = 'sunni';
          out.muslim = read();
          c.religion = 'jewish';
          out.jewish = read();
          c.religion = 'catholic';
          c.culture = 'greek';
          out.greek = read();
          c.culture = 'italian';
          out.italian = read();
          // The same Muslim household at another date keeps the base wording.
          c.religion = 'sunni';
          s.start.id = '1066';
          out.otherDate = read();
        } finally {
          c.religion = religion;
          c.culture = culture;
          s.start.id = start;
        }
        out.start = start;
        return out;
      });
      expect(result.start).toBe('1096');
      expect(result.latin).toEqual({ market:'⚖ Haggle at market', marketVariant:null, rest:'🛌 Rest and mend',
        craft:'🔨 Work the bench', cross:'take_cross_1096', council:false, pure:true });
      expect(result.muslim).toEqual({ market:'⚖ Bargain in the suq', marketVariant:'suq_1096', rest:'🛌 Rest and mend',
        craft:'🔨 Work the bench', cross:null, council:false, pure:true });
      expect(result.jewish).toMatchObject({ market:'⚖ Haggle at market', rest:'🕯 Keep the Sabbath’s rest', cross:null, pure:true });
      expect(result.greek).toMatchObject({ craft:'🔨 Work by the guild’s rules', cross:'take_cross_1096', pure:true });
      // A craft household is not a merchant: the council stays hidden for an Italian craftsman.
      expect(result.italian).toMatchObject({ craft:'🔨 Work the bench', council:false, pure:true });
      expect(result.otherDate).toEqual({ market:'⚖ Haggle at market', marketVariant:null, rest:'🛌 Rest and mend',
        craft:'🔨 Work the bench', cross:null, council:false, pure:true });
    });
});

describeSharedPage('the merchants’ council at 1204', { boot:bootDate('1204') }, function () {
  test('an Italian merchant household sits on the council; its preview matches a day’s work',
    async function ({ page }) {
      await beginStart(page, '1204', 'constantinople_merchant_household_1204');
      const result = await page.evaluate(function () {
        const s = FB.state, p = s.player, c = s.chars[p.charId];
        const status = FB.focusStatus(s, 'merchant_council');
        const facts = { culture:c.culture, shown:status.shown, can:status.can,
          desc:FB.focusDescription(s, 'merchant_council'),
          seasonal:status.preview.seasonal, notes:status.preview.notes };
        p.focus = 'merchant_council';
        const prestige = p.prestige;
        FB.tickFocus(s);
        facts.focus = p.focus;
        facts.tick = (p.prestige - prestige) * 90;
        // The probes are put back before the page's next refresh reads the start's world revision.
        const culture = c.culture, start = s.start.id;
        try {
          c.culture = 'greek';
          facts.greek = { council:FB.focusStatus(s, 'merchant_council').shown, trade:FB.focusLabel(s, 'trade_run') };
          c.culture = 'italian';
          s.start.id = '1241';
          facts.otherDate = { council:FB.focusStatus(s, 'merchant_council').shown, trade:FB.focusLabel(s, 'trade_run') };
        } finally {
          c.culture = culture;
          s.start.id = start;
        }
        return facts;
      });
      expect(result).toMatchObject({ culture:'italian', shown:true, can:true, focus:'merchant_council',
        desc:'Meet with the leading merchants of your city to settle disputes, assess dues and speak for the trade before its rulers. (+prestige, +county support, +Diplomacy over time)',
        seasonal:[{ type:'prestige', amount:2, reward:true }], notes:['County support: 1 per season'] });
      expect(result.tick).toBeCloseTo(2, 6);
      expect(result.greek).toEqual({ council:false, trade:'🐫 Run trade ventures' });
      expect(result.otherDate).toEqual({ council:false, trade:'🐫 Run trade ventures' });
    });
});
