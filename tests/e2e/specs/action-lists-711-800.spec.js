'use strict';
/* Daily focuses and deeds for 711 and 800.

   data/actions_711.js and data/actions_800.js word existing focuses and deeds
   for the culture families and faiths of their dates (the Umayyad and Abbasid
   lands, the Gothic kingdom and its Hispano-Roman households, Francia and the
   Carolingian empire, the Lombards, Byzantium, the English kingdoms, Persia,
   Egypt, the steppe and the Slavs), and 800 adds copying orders for scholar
   households, the missus's circuit for Frankish counts and the oath of
   fidelity.

   Every start each date offers is begun from the start code the action-lists
   parity spec uses. For each start the spec checks:
   - its Daily Focus ids and default focus, listed here;
   - at least one income or support focus, one rest and one devotion, and no
     focus of a role the player does not hold;
   - the variant ids and labels, and the added focuses and deeds, this card
     shows it, listed here;
   - the whole list (focuses with labels and previews, deeds with sections,
     labels and blocked reasons, sections and the default focus) against
     tests/e2e/fixtures/action-lists with every changes file applied, which
     checks changes-FD14.json. A difference prints the live list on a line
     beginning ACTION_LISTS_LIVE.
   Further cases check that the dated tables validate and name only their own
   date, read the culture family and faith variants on staged households
   purely, check that a variant's preview is what one day pays, begin the
   Baghdad copyist on copying orders and a Frankish count on the missus's
   circuit and the oath of fidelity, and import a real JSON mod that appends
   its own variant to the copying orders. */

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
  'index.html', 'js/actions.js', 'js/action_conditions.js', 'js/mods.js', 'js/model.js',
  'data/actions.js', 'data/action_roles.js', 'data/actions_711.js', 'data/actions_800.js',
  'data/events_actions_711.js', 'data/events_actions_800.js', 'data/cultures.js', 'data/technology.js',
  'data/starts.js', 'data/starts_crossing_711.js', 'data/starts_rulers_711.js',
  'data/starts_rulers_800.js', 'data/starts_courts_800.js', 'data/story_households_711.js',
  'data/story_households_baghdad_800.js'
]);
// Declared royal courts decide a ruler's spouse and heirs, and move every seeded roll after them.
dependsOnRuntime(__filename, [
  'js/royal_settlements.js', 'data/bookmark_800_history.js'
]);
dependsOnRuntime(__filename, ['data/bookmark_711.js', 'data/bookmark_711_identities.js', 'data/bookmark_800.js']);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
// Starts begun in one case.
const CHUNK = 7;
// Western counties an ordinary start prefers, in order, as in the parity spec.
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];

/* The Daily Focus ids and default focus of every start the two dates offer.
   Ordinary starts begin in London, an English county at both dates. */
const RULER = ['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'];
const CRAFT = ['craft_work', 'market', 'militia', 'pray', 'rest'];
const FARM = ['market', 'militia', 'pray', 'rest', 'work_land'];
const ARMS = ['drill', 'market', 'pray', 'rest', 'stand_guard'];
const GENTRY = ['gentry_devotion', 'gentry_hunt', 'manage_manor', 'serve_lord', 'train_arms'];
const CLOISTER = ['clergy_devotion', 'clergy_retreat', 'copy_books', 'market', 'serve_church'];
const SERF = ['militia', 'pray', 'rest', 'toil'];
function list(focuses, defaultFocus) { return { focuses:focuses, defaultFocus:defaultFocus }; }
const STARTS = {
  '711':{
    apprentice:list(CRAFT, 'craft_work'),
    baron:list(RULER, 'govern'),
    crossing_soldier_711:list(ARMS, 'drill'),
    farmer:list(FARM, 'work_land'),
    knight:list(GENTRY, 'manage_manor'),
    monk:list(CLOISTER, 'copy_books'),
    roderic_711:list(RULER, 'govern'),
    serf:list(SERF, 'toil'),
    soldier:list(ARMS, 'drill'),
    tariq_711:list(RULER, 'govern'),
    toledo_household_711:list(CRAFT, 'craft_work')
  },
  '800':{
    aachen_household_800:list(FARM, 'work_land'),
    apprentice:list(CRAFT, 'craft_work'),
    baghdad_copyist_800:list(['copy_commissions', 'market', 'militia', 'pray', 'rest'], 'copy_commissions'),
    baron:list(RULER, 'govern'),
    charlemagne_800:list(RULER, 'govern'),
    farmer:list(FARM, 'work_land'),
    harun_800:list(RULER, 'govern'),
    irene_800:list(['courtly_graces', 'govern', 'patronize', 'ruler_devotion', 'ruler_hunt'], 'govern'),
    knight:list(GENTRY, 'manage_manor'),
    louis_800:list(RULER, 'govern'),
    monk:list(CLOISTER, 'copy_books'),
    serf:list(SERF, 'toil'),
    soldier:list(ARMS, 'drill')
  }
};

/* What this card shows each start: for a varied focus or deed its variant id
   and label, for an added one null and its label. A start not named here
   shows none. */
const SADAQA_711 = ['sadaqa_711', '🤲 Give sadaqa'];
const SADAQA_800 = ['sadaqa_800', '🤲 Give sadaqa'];
const FYRD_711 = ['fyrd_711', '🛡 Train for the fyrd'];
const FYRD_800 = ['fyrd_800', '🛡 Train for the fyrd'];
const CAROLINGIAN_RULER = { focuses:{ govern:['capitularies_800', '🏛 Hold court by the capitularies'],
  patronize:['schools_800', '📜 Endow schools and scholars'] } };
const SEEN = {
  'start:711:apprentice':{ focuses:{ militia:FYRD_711 } },
  'start:711:baron':{ focuses:{ govern:['moot_711', '🏛 Hold the moot'] } },
  'start:711:crossing_soldier_711':{ focuses:{
    drill:['jund_711', '⚔ Drill with the jund'],
    market:['suq_711', '⚖ Trade in the suq'],
    stand_guard:['frontier_watch_711', '🏰 Keep the frontier watch'] }, deeds:{ give_alms:SADAQA_711 } },
  'start:711:farmer':{ focuses:{ militia:FYRD_711, work_land:['hide_711', '🌾 Work your hide'] } },
  'start:711:monk':{ focuses:{ copy_books:['gospel_books_711', '✒ Copy and illuminate gospels'] } },
  'start:711:roderic_711':{ focuses:{ govern:['book_of_judgments_711', '🏛 Judge by the Book of Judgments'] } },
  'start:711:tariq_711':{ focuses:{
    govern:['diwan_rolls_711', '🏛 Keep the diwan’s rolls'],
    patronize:['reciters_711', '📜 Support reciters and scholars'],
    ruler_devotion:['friday_prayer_711', '🕌 Lead the Friday prayer'] }, deeds:{ give_alms:SADAQA_711 } },
  'start:711:toledo_household_711':{ focuses:{
    craft_work:['church_and_court_711', '🔨 Work for church and court'],
    militia:['host_law_711', '🛡 Answer the call to the host'] } },
  'start:800:aachen_household_800':{ focuses:{
    militia:['host_summons_800', '🛡 Ready yourself for the host'],
    work_land:['mansus_800', '🌾 Work your mansus'] },
  deeds:{ oath_of_fidelity:[null, '🤝 Swear the oath of fidelity'] } },
  'start:800:apprentice':{ focuses:{ militia:FYRD_800 } },
  'start:800:baghdad_copyist_800':{ focuses:{
    copy_commissions:['book_market_800', '✒ Copy for the booksellers'],
    market:['suq_800', '⚖ Trade in the suq'],
    militia:['frontier_volunteers_800', '🛡 Train with the frontier volunteers'] }, deeds:{ give_alms:SADAQA_800 } },
  'start:800:baron':{ focuses:{ govern:['moot_800', '🏛 Hold the moot'] } },
  'start:800:charlemagne_800':CAROLINGIAN_RULER,
  'start:800:farmer':{ focuses:{ militia:FYRD_800, work_land:['hide_800', '🌾 Work your hide'] } },
  'start:800:harun_800':{ focuses:{
    govern:['diwans_800', '🏛 Govern through the diwans'],
    patronize:['translators_800', '📜 Fund translators and scholars'],
    ruler_devotion:['friday_prayer_800', '🕌 Lead the Friday prayer'] }, deeds:{ give_alms:SADAQA_800 } },
  'start:800:irene_800':{ focuses:{
    courtly_graces:['palace_ceremonial_800', '🕊 Keep the palace ceremonial'],
    govern:['registers_800', '🏛 Keep the registers and hear petitions'] } },
  'start:800:louis_800':CAROLINGIAN_RULER,
  'start:800:monk':{ focuses:{ copy_books:['gospel_books_800', '✒ Copy and illuminate gospels'] } }
};

// The records, variants and technology reviews each date adds.
const ADDED = {
  '711':{ focuses:[], deeds:[], focusVariants:{
    work_land:['herds_711', 'nile_flood_711', 'qanat_fields_711', 'watered_fields_711', 'hide_711', 'forest_fields_711'],
    militia:['frontier_volunteers_711', 'fyrd_711', 'march_field_711', 'arimanni_711', 'theme_muster_711', 'host_law_711'],
    market:['bazaar_711', 'suq_711'],
    craft_work:['church_and_court_711', 'market_workshop_711'],
    drill:['jund_711', 'bandon_711'],
    stand_guard:['frontier_watch_711', 'kastron_711'],
    keep_records:['diwan_registers_711'],
    copy_books:['gospel_books_711'],
    manage_manor:['dehqan_estate_711'],
    serve_lord:['majlis_711', 'commendation_711'],
    govern:['diwan_rolls_711', 'book_of_judgments_711', 'mallus_711', 'rothari_edict_711', 'registers_711', 'moot_711'],
    patronize:['reciters_711'],
    ruler_devotion:['friday_prayer_711']
  }, deedVariants:{ give_alms:['sadaqa_711', 'tzedakah_711'] }, reviews:[] },
  '800':{ focuses:['copy_commissions', 'missi_duties'], deeds:['oath_of_fidelity'], focusVariants:{
    work_land:['herds_800', 'nile_flood_800', 'qanat_fields_800', 'watered_fields_800', 'mansus_800', 'hide_800', 'forest_fields_800'],
    militia:['frontier_volunteers_800', 'host_summons_800', 'fyrd_800', 'theme_muster_800'],
    market:['bazaar_800', 'suq_800'],
    craft_work:['market_workshop_800'],
    drill:['jund_800', 'scara_800', 'bandon_800'],
    stand_guard:['ribat_800', 'kastron_800'],
    keep_records:['diwan_registers_800', 'charters_800', 'tax_registers_800'],
    scholarly_work:['translation_800', 'correct_texts_800'],
    copy_books:['minuscule_800', 'gospel_books_800'],
    manage_manor:['dehqan_estate_800', 'villa_800'],
    serve_lord:['majlis_800', 'vassal_800'],
    courtly_graces:['palace_ceremonial_800'],
    govern:['diwans_800', 'capitularies_800', 'registers_800', 'moot_800'],
    patronize:['translators_800', 'schools_800'],
    ruler_devotion:['friday_prayer_800']
  }, deedVariants:{ give_alms:['sadaqa_800', 'tzedakah_800'] },
  reviews:['period_800_copying_orders', 'period_800_missi_duties', 'period_800_oath_of_fidelity'] }
};
const CARD_RECORDS = ['copy_commissions', 'missi_duties', 'oath_of_fidelity'];

/* The roles whose work each focus is. A shown focus must belong to a role the
   player holds; lead_host, scheming and lead_followers follow the situation. */
const COMMONER = ['bound', 'free_commoner'];
const CHURCH = ['church_office', 'secular_clergy', 'cloistered'];
const GENTLE = ['unlanded_gentry', 'landed_ruler', 'landless_rank_holder'];
const OWNERS = {
  pray:COMMONER, rest:COMMONER, toil:['bound'], militia:COMMONER, drill:COMMONER, stand_guard:COMMONER,
  work_land:['free_commoner'], market:['free_commoner'], craft_work:['free_commoner'],
  trade_run:['free_commoner'], keep_records:['free_commoner'], practice_physic:['free_commoner'],
  scholarly_work:['free_commoner'], copy_commissions:['free_commoner'], keep_house:COMMONER.concat(['unlanded_gentry']),
  copy_books:CHURCH, serve_church:CHURCH, clergy_devotion:CHURCH, clergy_retreat:CHURCH,
  shepherd_diocese:['church_office'], administer_temporalities:['church_office'],
  manage_manor:['unlanded_gentry'], serve_lord:['unlanded_gentry', 'landless_rank_holder'],
  gentry_devotion:['unlanded_gentry'], gentry_hunt:['unlanded_gentry'],
  train_arms:GENTLE, courtly_graces:GENTLE,
  govern:['landed_ruler'], patronize:['landed_ruler'], ruler_devotion:['landed_ruler'],
  ruler_hunt:['landed_ruler'], missi_duties:['landed_ruler']
};
const SITUATIONAL = ['lead_host', 'scheming', 'lead_followers'];
const DEVOTIONS = ['pray', 'ruler_devotion', 'gentry_devotion', 'clergy_devotion', 'leader_devotion'];
const RESTS = ['rest', 'ruler_hunt', 'gentry_hunt', 'clergy_retreat', 'camp_rest'];

/* ---------- recorded lists, read as action-lists-parity.spec.js reads them ---------- */

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function plainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function loadBaseline() {
  const lists = {};
  fs.readdirSync(DIRECTORY).filter(function (name) { return /^baseline-.+\.json$/.test(name); }).sort()
    .forEach(function (name) { Object.assign(lists, readJson(path.join(DIRECTORY, name)).lists); });
  return lists;
}

function cardOf(name) {
  const match = /^changes-(.+)\.json$/.exec(name);
  return match ? match[1] : null;
}

// The baseline with every changes file applied in card order.
function expectedLists() {
  const lists = JSON.parse(JSON.stringify(loadBaseline()));
  fs.readdirSync(DIRECTORY).filter(cardOf).sort(function (a, b) {
    return cardOf(a).localeCompare(cardOf(b), 'en', { numeric:true, sensitivity:'base' }) || (a < b ? -1 : a > b ? 1 : 0);
  }).forEach(function (name) {
    const data = readJson(path.join(DIRECTORY, name));
    Object.keys(data.lists).forEach(function (key) {
      const change = data.lists[key], recorded = lists[key];
      if (!recorded) throw new Error(name + ' changes the unrecorded list ' + key);
      ['focuses', 'deeds'].forEach(function (field) {
        Object.keys(change[field] || {}).forEach(function (id) {
          if (change[field][id] === null) delete recorded[field][id];
          else recorded[field][id] = JSON.parse(JSON.stringify(change[field][id]));
        });
      });
      if (change.defaultFocus !== undefined) recorded.defaultFocus = change.defaultFocus;
      if (change.sections !== undefined) recorded.sections = change.sections.slice();
    });
  });
  return lists;
}

const EXPECTED = expectedLists();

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

// One line per difference, naming the start and the focus or deed id.
function compareLists(key, expected, live) {
  const out = [];
  if (!expected) return [key + ' is not recorded in tests/e2e/fixtures/action-lists'];
  if (expected.defaultFocus !== live.defaultFocus) {
    out.push(key + ' default focus: expected ' + JSON.stringify(expected.defaultFocus) +
      ', live ' + JSON.stringify(live.defaultFocus));
  }
  if (canonical(expected.sections) !== canonical(live.sections)) {
    out.push(key + ' deed sections: expected ' + JSON.stringify(expected.sections) + ', live ' + JSON.stringify(live.sections));
  }
  [['focuses', 'focus'], ['deeds', 'deed']].forEach(function (pair) {
    const want = expected[pair[0]] || {}, have = live[pair[0]] || {};
    Object.keys(want).concat(Object.keys(have).filter(function (id) {
      return !Object.prototype.hasOwnProperty.call(want, id);
    })).sort().forEach(function (id) {
      const a = Object.prototype.hasOwnProperty.call(want, id) ? canonical(want[id]) : null;
      const b = Object.prototype.hasOwnProperty.call(have, id) ? canonical(have[id]) : null;
      if (a !== b) out.push(key + ' ' + pair[1] + ' ' + id + ': expected ' + a + ', live ' + b);
    });
  });
  return out;
}

/* The date rule for one begun start: at least one income or support focus
   besides rest and devotion, exactly one rest and one devotion, and every
   focus the work of a role the player holds. */
function ruleFaults(key, live) {
  const faults = [], ids = Object.keys(live.focuses);
  const devotions = ids.filter(function (id) { return DEVOTIONS.indexOf(id) >= 0; });
  const rests = ids.filter(function (id) { return RESTS.indexOf(id) >= 0; });
  if (devotions.length !== 1) faults.push(key + ' devotions: [' + devotions.join(', ') + ']');
  if (rests.length !== 1) faults.push(key + ' rests: [' + rests.join(', ') + ']');
  const earning = ids.filter(function (id) {
    if (DEVOTIONS.indexOf(id) >= 0 || RESTS.indexOf(id) >= 0) return false;
    const preview = live.focuses[id].preview || {};
    return (preview.seasonal || []).some(function (row) { return row.type === 'gold' && row.amount > 0; }) ||
      (preview.notes || []).some(function (note) { return /Standing|support/.test(note); });
  });
  if (!earning.length) faults.push(key + ' has no income or support focus');
  ids.forEach(function (id) {
    if (SITUATIONAL.indexOf(id) >= 0) return;
    const owners = OWNERS[id];
    if (!owners) faults.push(key + ' focus ' + id + ' has no recorded owner role');
    else if (!owners.some(function (role) { return live.roles.indexOf(role) >= 0; })) {
      faults.push(key + ' focus ' + id + ' is the work of ' + owners.join('/') + ', not of ' + live.roles.join('/'));
    }
  });
  return faults;
}

// The variant id and label this card shows, by focus and deed id.
function seenFaults(key, live) {
  const want = SEEN[key] || {}, faults = [];
  ['focuses', 'deeds'].forEach(function (field) {
    const expected = want[field] || {}, have = live.seen[field];
    Object.keys(expected).concat(Object.keys(have)).filter(function (id, i, all) {
      return all.indexOf(id) === i;
    }).sort().forEach(function (id) {
      const a = JSON.stringify(expected[id] || null), b = JSON.stringify(have[id] || null);
      if (a !== b) faults.push(key + ' ' + field + ' ' + id + ': expected ' + a + ', live ' + b);
    });
  });
  return faults;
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

/* The parity spec's start code: the start's fixed county, else a county its
   story is bound to, else (for an ordinary start) the first allowed preferred
   county, else the first allowed county. */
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

/* The begun player's lists in the parity spec's form, with the roles held and
   the variants and added records of this card shown. */
function liveLists(input) {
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
  function ours(kind, id) {
    const variant = FB.actionVariant(s, kind, id);
    if (variant && new RegExp('_' + input.date + '$').test(variant.id)) return variant.id;
    return input.records.indexOf(id) >= 0 ? null : undefined;
  }
  const focuses = {}, seen = { focuses:{}, deeds:{} };
  FB.listFocusChoices(s).forEach(function (status) {
    const focus = status.action, label = text(FB.focusLabel(s, focus));
    focuses[focus.id] = { label:label, can:!!status.can, reason:text(status.reason), preview:preview(status.preview) };
    const variant = ours('focus', focus.id);
    if (variant !== undefined) seen.focuses[focus.id] = [variant, label];
  });
  const deeds = {};
  FB.listInstants(s, { deferEligibility:true }).forEach(function (item) {
    const action = item.a, status = FB.instantStatus(s, action.id, { shown:true, deferPreview:true });
    const label = text(typeof action.uiLabel === 'function' ? action.uiLabel(s)
      : FB.dataText(s, p.charId, 'action', action.id, action, 'label', {}));
    deeds[action.id] = {
      label:label,
      section:FB.deeds.sectionForAction(action, 'theme') || null,
      typeSection:FB.deeds.sectionForAction(action, 'action-type') || null,
      can:!!status.can, reason:text(status.reason)
    };
    const variant = ours('deed', action.id);
    if (variant !== undefined) seen.deeds[action.id] = [variant, label];
  });
  return {
    meta:{ bookmark:s.start.id, scenario:s.start.scenarioId, county:p.provinceId,
      culture:s.chars[p.charId].culture, faith:s.chars[p.charId].religion },
    roles:FB.actionRoles(s),
    defaultFocus:FB.defaultFocus(s) || null,
    sections:FB.deeds.sections(s, 'theme').map(function (section) { return section.id; }),
    focuses:focuses,
    deeds:deeds,
    seen:seen
  };
}

/* Stages each case's culture, faith and start date on the begun player and
   reads the named focuses and deeds: the resolved variant, label and Play
   scene, and a focus preview's seasonal gold and daily training chances. The
   reads of each case change nothing; the player is restored after. */
function variantFacts(input) {
  const s = FB.state, c = s.chars[s.player.charId];
  const own = { culture:c.culture, faith:c.religion, start:s.start.id };
  function round(value) { return Math.round(value * 1e9) / 1e9; }
  function focusRow(id) {
    const variant = FB.actionVariant(s, 'focus', id), status = FB.focusStatus(s, id);
    const preview = status.preview || {};
    return { variant:variant ? variant.id : null, label:FB.focusLabel(s, id), art:FB.focusVariantArt(s, id),
      gold:round((preview.seasonal || []).filter(function (row) { return row.type === 'gold'; })
        .reduce(function (sum, row) { return sum + row.amount; }, 0)),
      training:(preview.training || []).map(function (row) { return row.skill + ' ' + round(row.dailyChance); }) };
  }
  function deedRow(id) {
    const action = FB.instants.find(function (row) { return row.id === id; });
    const variant = FB.actionVariant(s, 'deed', id);
    return { variant:variant ? variant.id : null,
      label:typeof action.uiLabel === 'function' ? action.uiLabel(s)
        : FB.dataText(s, s.player.charId, 'action', id, action, 'label', {}) };
  }
  const cases = input.cases.map(function (row) {
    c.culture = row.culture || own.culture;
    c.religion = row.faith || own.faith;
    s.start.id = row.start || own.start;
    const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
    const result = { focuses:{}, deeds:{} };
    (row.focuses || []).forEach(function (id) { result.focuses[id] = focusRow(id); });
    (row.deeds || []).forEach(function (id) { result.deeds[id] = deedRow(id); });
    result.pure = before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) && uid === FB.getUidCounter();
    return result;
  });
  c.culture = own.culture;
  c.religion = own.faith;
  s.start.id = own.start;
  return { own:own, cases:cases, pure:cases.every(function (row) { return row.pure; }) };
}

/* One day of a focus, under a staged culture and faith if given: its preview's
   seasonal amount of a resource against what the day pays, scaled to a
   season. */
function focusDay(input) {
  const s = FB.state, c = s.chars[s.player.charId];
  if (input.culture) c.culture = input.culture;
  if (input.faith) c.religion = input.faith;
  const status = FB.focusStatus(s, input.focus);
  const preview = ((status.preview || {}).seasonal || []).filter(function (row) { return row.type === input.resource; })
    .reduce(function (sum, row) { return sum + row.amount; }, 0);
  const variant = FB.actionVariant(s, 'focus', input.focus);
  s.player.focus = input.focus;
  const start = s.player[input.resource];
  FB.tickFocus(s);
  return { shown:status.shown, can:status.can, focus:s.player.focus, variant:variant ? variant.id : null,
    label:FB.focusLabel(s, input.focus), preview:preview, day:(s.player[input.resource] - start) * 90 };
}

/* ---------- browser steps ---------- */

async function beginStart(page, date, scenario, prefer) {
  const code = await page.evaluate(startCode, { bookmark:date, scenario:scenario, prefer:prefer || WESTERN });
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

/* ---------- cases ---------- */

for (const date of ['711', '800']) {
  describeSharedPage('focuses and deeds at ' + date, { boot:bootDate(date) }, function () {
    test(date + ' adds only its own records, variants and reviews, all naming its date, and every catalogue validates',
      async function ({ page }) {
        const result = await page.evaluate(function (input) {
          const table = FBDATA.datedActions[input.date];
          function ids(rows) { return rows.map(function (row) { return row.id; }); }
          function variantIds(byId) {
            const out = {};
            Object.keys(byId).forEach(function (id) { out[id] = ids(byId[id]); });
            return out;
          }
          const dates = [];
          ['focusVariants', 'deedVariants'].forEach(function (field) {
            Object.keys(table[field]).forEach(function (id) {
              table[field][id].forEach(function (variant) { dates.push(variant.selector.bookmarksAny); });
            });
          });
          table.focuses.concat(table.deeds).forEach(function (row) {
            dates.push(row.visibility.bookmarksAny);
            (row.variants || []).forEach(function (variant) { dates.push(variant.selector.bookmarksAny); });
          });
          return {
            focuses:ids(table.focuses), deeds:ids(table.deeds),
            focusVariants:variantIds(table.focusVariants), deedVariants:variantIds(table.deedVariants),
            routines:Object.keys(table.focusRoutines).concat(Object.keys(table.deedRoutines)).sort(),
            events:Object.keys(table.deedEvents),
            dated:dates.every(function (row) { return JSON.stringify(row) === JSON.stringify([input.date]); }),
            reviews:input.reviews.map(function (id) {
              const review = FBDATA.techImpactReviews.features[id];
              return review ? review.mode : null;
            }),
            faults:FB.validateActionData()
          };
        }, { date:date, reviews:ADDED[date].reviews });
        expect(result.faults).toEqual([]);
        expect(result.focuses).toEqual(ADDED[date].focuses);
        expect(result.deeds).toEqual(ADDED[date].deeds);
        expect(result.focusVariants).toEqual(ADDED[date].focusVariants);
        expect(result.deedVariants).toEqual(ADDED[date].deedVariants);
        expect(result.routines).toEqual(ADDED[date].focuses.concat(ADDED[date].deeds).sort());
        expect(result.events).toEqual([]);
        expect(result.dated, 'every record and variant names its own date').toBe(true);
        expect(result.reviews).toEqual(ADDED[date].reviews.map(function () { return 'none'; }));
      });

    const ids = Object.keys(STARTS[date]).sort();
    const chunks = Math.ceil(ids.length / CHUNK);
    for (let index = 0; index < chunks; index++) {
      const part = ids.slice(index * CHUNK, (index + 1) * CHUNK);
      test(date + ' starts ' + part.join(', ') + ' show their focuses and deeds and keep the date rule',
        async function ({ page }) {
          if (!index) expect(await page.evaluate(offeredStarts, date), 'the starts ' + date + ' offers').toEqual(ids);
          const lists = {}, want = {}, differences = [], faults = [];
          for (let i = 0; i < part.length; i++) {
            if (i) await discardCampaign(page);
            await beginStart(page, date, part[i]);
            const key = 'start:' + date + ':' + part[i];
            const live = await page.evaluate(liveLists, { date:date, records:CARD_RECORDS });
            lists[part[i]] = list(Object.keys(live.focuses).sort(), live.defaultFocus);
            want[part[i]] = STARTS[date][part[i]];
            const found = compareLists(key, EXPECTED[key], live);
            if (found.length) console.log('ACTION_LISTS_LIVE ' + JSON.stringify({ key:key, list:live }));
            differences.push.apply(differences, found);
            faults.push.apply(faults, ruleFaults(key, live).concat(seenFaults(key, live)));
          }
          expect(lists, 'focus ids and default focus by start').toEqual(want);
          expect(faults, 'the date rule and this card’s variants').toEqual([]);
          expect(differences, 'differences from the recorded lists').toEqual([]);
        });
    }
  });
}

describeSharedPage('711 culture families', { boot:bootDate('711') }, function () {
  test('a 711 soldier and farmer read their culture family and faith variants, and only at 711',
    async function ({ page }) {
      await beginStart(page, '711', 'soldier');
      const soldier = await page.evaluate(variantFacts, { cases:[
        { culture:'greek', faith:'orthodox', focuses:['drill', 'stand_guard', 'market'] },
        { culture:'persian', faith:'zoroastrian', focuses:['drill', 'market'] },
        { culture:'arabic', faith:'sunni', focuses:['drill', 'stand_guard', 'market'], deeds:['give_alms'] },
        { culture:'arabic', faith:'sunni', start:'867', focuses:['drill', 'market'], deeds:['give_alms'] },
        { culture:'english', faith:'catholic', focuses:['drill'], deeds:['give_alms'] }
      ] });
      expect(soldier.pure).toBe(true);
      expect(soldier.cases[0].focuses).toMatchObject({
        drill:{ variant:'bandon_711', label:'⚔ Drill with your bandon', gold:1 },
        stand_guard:{ variant:'kastron_711', label:'🏰 Garrison the kastron' },
        market:{ variant:null, label:'⚖ Haggle at market' } });
      expect(soldier.cases[1].focuses).toMatchObject({
        drill:{ variant:null, label:'⚔ Drill at arms' },
        market:{ variant:'bazaar_711', label:'⚖ Trade in the bazaar' } });
      expect(soldier.cases[2].focuses).toMatchObject({
        drill:{ variant:'jund_711', label:'⚔ Drill with the jund', gold:1.5 },
        stand_guard:{ variant:'frontier_watch_711', label:'🏰 Keep the frontier watch' },
        market:{ variant:'suq_711', label:'⚖ Trade in the suq' } });
      expect(soldier.cases[2].deeds.give_alms).toEqual({ variant:'sadaqa_711', label:'🤲 Give sadaqa' });
      /* The same household in a campaign begun at another date takes none of
         the 711 variants; that date's own variants, if any, are its card's. */
      [soldier.cases[3].focuses.drill, soldier.cases[3].focuses.market, soldier.cases[3].deeds.give_alms]
        .forEach(function (row) { expect(row.variant || '').not.toMatch(/_711$/); });
      expect(soldier.cases[4].focuses.drill).toMatchObject({ variant:null, label:'⚔ Drill at arms' });
      expect(soldier.cases[4].deeds.give_alms.variant).toBe(null);

      // The jund's stipend: the preview is what one day pays, scaled to a season.
      const jund = await page.evaluate(focusDay, { culture:'arabic', faith:'sunni', focus:'drill', resource:'gold' });
      expect(jund).toMatchObject({ shown:true, can:true, focus:'drill', variant:'jund_711', label:'⚔ Drill with the jund',
        preview:1.5 });
      expect(jund.day).toBeCloseTo(jund.preview, 6);

      await discardCampaign(page);
      await beginStart(page, '711', 'farmer');
      const farmer = await page.evaluate(variantFacts, { cases:[
        { culture:'turkic', faith:'tengri', focuses:['work_land', 'militia'] },
        { culture:'coptic', faith:'miaphysite', focuses:['work_land'] },
        { culture:'persian', faith:'zoroastrian', focuses:['work_land', 'market'] },
        { culture:'berber', faith:'sunni', focuses:['work_land', 'militia', 'market'] },
        { culture:'slavic', faith:'slavic_pagan', focuses:['work_land'] },
        { culture:'frankish', faith:'catholic', focuses:['work_land', 'militia'] },
        { culture:'lombard', faith:'catholic', focuses:['militia'] },
        { culture:'gothic', faith:'catholic', focuses:['militia'] },
        { culture:'english', faith:'catholic', focuses:['work_land', 'militia'] }
      ] });
      expect(farmer.pure).toBe(true);
      expect(farmer.own.culture).toBe('english');
      expect(farmer.cases[0].focuses.work_land).toMatchObject({ variant:'herds_711', label:'🐎 Tend the herds',
        art:'herding', training:['mar 0.002083333'] });
      expect(farmer.cases[0].focuses.militia.variant).toBe(null);
      expect(farmer.cases[1].focuses.work_land).toMatchObject({ variant:'nile_flood_711', art:'irrigation' });
      expect(farmer.cases[2].focuses).toMatchObject({ work_land:{ variant:'qanat_fields_711', art:'irrigation' },
        market:{ variant:'bazaar_711' } });
      expect(farmer.cases[3].focuses).toMatchObject({ work_land:{ variant:'watered_fields_711', art:'irrigation' },
        militia:{ variant:'frontier_volunteers_711', label:'🛡 Train with the frontier volunteers' },
        market:{ variant:'suq_711' } });
      expect(farmer.cases[4].focuses.work_land).toMatchObject({ variant:'forest_fields_711', art:'woodland' });
      // Frankish fields keep the base work at 711; the 800 mansus is not theirs yet.
      expect(farmer.cases[5].focuses).toMatchObject({ work_land:{ variant:null, label:'🌾 Work your land' },
        militia:{ variant:'march_field_711', label:'🛡 Ready yourself for the March Field' } });
      expect(farmer.cases[6].focuses.militia).toMatchObject({ variant:'arimanni_711', label:'🛡 Train with the arimanni' });
      expect(farmer.cases[7].focuses.militia).toMatchObject({ variant:'host_law_711', label:'🛡 Answer the call to the host' });
      expect(farmer.cases[8].focuses).toMatchObject({ work_land:{ variant:'hide_711', label:'🌾 Work your hide' },
        militia:{ variant:'fyrd_711', label:'🛡 Train for the fyrd' } });
      // Every herd, field and plot variant pays the free wage of the base record.
      const wage = farmer.cases[8].focuses.work_land.gold;
      expect(wage).toBeGreaterThan(0);
      for (let i = 0; i < 6; i++) expect(farmer.cases[i].focuses.work_land.gold, 'case ' + i).toBe(wage);
    });
});

describeSharedPage('800 copying orders, missi and the oath', { boot:bootDate('800') }, function () {
  test('the Baghdad copyist takes copying orders by default, and one day pays the preview',
    async function ({ page }) {
      await beginStart(page, '800', 'baghdad_copyist_800');
      const facts = await page.evaluate(variantFacts, { cases:[
        { focuses:['copy_commissions', 'market', 'militia'], deeds:['give_alms'] },
        { culture:'persian', focuses:['copy_commissions', 'market'] },
        { culture:'greek', faith:'orthodox', focuses:['copy_commissions'], deeds:['give_alms'] }
      ] });
      expect(facts.pure).toBe(true);
      expect(facts.own).toMatchObject({ culture:'arabic', faith:'sunni' });
      expect(facts.cases[0].focuses).toMatchObject({
        copy_commissions:{ variant:'book_market_800', label:'✒ Copy for the booksellers', art:'writing',
          training:['lea 0.002916667'] },
        market:{ variant:'suq_800', label:'⚖ Trade in the suq' },
        militia:{ variant:'frontier_volunteers_800' } });
      expect(facts.cases[0].focuses.copy_commissions.gold).toBeGreaterThan(0);
      expect(facts.cases[0].deeds.give_alms).toEqual({ variant:'sadaqa_800', label:'🤲 Give sadaqa' });
      expect(facts.cases[1].focuses).toMatchObject({ copy_commissions:{ variant:'book_market_800' },
        market:{ variant:'bazaar_800' } });
      expect(facts.cases[2].focuses.copy_commissions).toMatchObject({ variant:null, label:'✒ Take copying orders',
        art:'writing' });
      expect(facts.cases[2].deeds.give_alms.variant).toBe(null);

      // The scholar's own work waits for a license; copying orders are the fallback.
      const opening = await page.evaluate(function () {
        const s = FB.state;
        const licensed = FB.focusStatus(s, 'scholarly_work').shown;
        FB.validateFocus(s);
        return { licensed:licensed, defaultFocus:FB.defaultFocus(s), focus:s.player.focus };
      });
      expect(opening).toEqual({ licensed:false, defaultFocus:'copy_commissions', focus:'copy_commissions' });
      const day = await page.evaluate(focusDay, { focus:'copy_commissions', resource:'gold' });
      expect(day).toMatchObject({ shown:true, can:true, focus:'copy_commissions', variant:'book_market_800',
        label:'✒ Copy for the booksellers' });
      expect(day.preview).toBeGreaterThan(0);
      expect(day.day).toBeCloseTo(day.preview, 6);
    });

  test('a Frankish count may ride as the emperor’s missus and swears the oath of fidelity once',
    async function ({ page }) {
      await beginStart(page, '800', 'baron', ['paris', 'aachen']);
      const count = await page.evaluate(function () {
        const s = FB.state, c = s.chars[s.player.charId];
        const status = FB.focusStatus(s, 'missi_duties'), oath = FB.instantStatus(s, 'oath_of_fidelity');
        const preview = status.preview || {};
        return { culture:c.culture, age:FB.ageOf(c, s.date.year), roles:FB.actionRoles(s), defaultFocus:FB.defaultFocus(s),
          govern:FB.focusLabel(s, 'govern'),
          missi:{ shown:status.shown, can:status.can, label:FB.focusLabel(s, 'missi_duties'),
            art:FB.focusVariantArt(s, 'missi_duties'), notes:preview.notes || [], seasonal:preview.seasonal || [],
            training:(preview.training || []).map(function (row) { return row.skill; }) },
          oath:{ shown:oath.shown, can:oath.can, label:typeof oath.action.uiLabel === 'function' ? oath.action.uiLabel(s)
            : FB.dataText(s, s.player.charId, 'action', 'oath_of_fidelity', oath.action, 'label', {}) } };
      });
      expect(count).toMatchObject({ culture:'frankish', defaultFocus:'govern', govern:'🏛 Hold court by the capitularies',
        missi:{ shown:true, can:true, label:'📯 Ride as the emperor’s missus', art:'govern', training:['dip'],
          seasonal:[{ type:'prestige', amount:2 }] },
        oath:{ shown:true, can:true, label:'🤝 Swear the oath of fidelity' } });
      // An ordinary start begins at sixteen, old enough for the circuit.
      expect(count.age).toBeGreaterThanOrEqual(16);
      expect(count.roles).toContain('landed_ruler');
      expect(count.missi.notes.join(' ')).toMatch(/Standing/);

      const day = await page.evaluate(focusDay, { focus:'missi_duties', resource:'prestige' });
      expect(day).toMatchObject({ shown:true, can:true, focus:'missi_duties', preview:2 });
      expect(day.day).toBeCloseTo(day.preview, 6);

      const sworn = await page.evaluate(function () {
        const s = FB.state, p = s.player, c = s.chars[p.charId];
        const prestige = p.prestige, original = FB.game.passDay;
        let passed = 0;
        // The day's simulation is held back for this one deed.
        FB.game.passDay = function () { passed++; s.turn++; };
        try { FB.runInstant(s, 'oath_of_fidelity'); }
        finally { FB.game.passDay = original; }
        const after = FB.instantStatus(s, 'oath_of_fidelity');
        // Another culture's count is not the emperor's envoy and holds his own court.
        c.culture = 'english';
        const english = { missi:FB.focusStatus(s, 'missi_duties').shown, govern:FB.focusLabel(s, 'govern') };
        c.culture = 'frankish';
        return { passed:passed, gained:p.prestige - prestige, flag:!!p.flags.oath_of_fidelity_800,
          shownAfter:after.shown, english:english };
      });
      expect(sworn).toEqual({ passed:1, gained:2, flag:true, shownAfter:false,
        english:{ missi:false, govern:'🏛 Hold the moot' } });
    });

  test('an 800 farmer and monk read the Carolingian, English, Andalusi and steppe variants',
    async function ({ page }) {
      await beginStart(page, '800', 'farmer');
      const farmer = await page.evaluate(variantFacts, { cases:[
        { culture:'frankish', faith:'catholic', focuses:['work_land', 'militia'] },
        { culture:'occitan', faith:'catholic', focuses:['work_land'] },
        { culture:'magyar', faith:'tengri', focuses:['work_land'] },
        { culture:'andalusi', faith:'sunni', focuses:['work_land', 'militia', 'market'] },
        { culture:'english', faith:'catholic', focuses:['work_land', 'militia'] },
        { culture:'english', faith:'catholic', start:'711', focuses:['work_land'] }
      ] });
      expect(farmer.pure).toBe(true);
      expect(farmer.cases[0].focuses).toMatchObject({ work_land:{ variant:'mansus_800', label:'🌾 Work your mansus' },
        militia:{ variant:'host_summons_800', label:'🛡 Ready yourself for the host' } });
      expect(farmer.cases[1].focuses.work_land.variant).toBe('mansus_800');
      expect(farmer.cases[2].focuses.work_land).toMatchObject({ variant:'herds_800', art:'herding',
        training:['mar 0.002083333'] });
      expect(farmer.cases[3].focuses).toMatchObject({ work_land:{ variant:'watered_fields_800' },
        militia:{ variant:'frontier_volunteers_800' }, market:{ variant:'suq_800' } });
      expect(farmer.cases[4].focuses).toMatchObject({ work_land:{ variant:'hide_800' }, militia:{ variant:'fyrd_800' } });
      // A variant of one date applies to campaigns begun at that date only.
      expect(farmer.cases[5].focuses.work_land.variant).toBe('hide_711');

      await discardCampaign(page);
      await beginStart(page, '800', 'monk');
      const monk = await page.evaluate(variantFacts, { cases:[
        { culture:'frankish', faith:'catholic', focuses:['copy_books'] },
        { culture:'gaelic', faith:'catholic', focuses:['copy_books'] },
        { culture:'greek', faith:'orthodox', focuses:['copy_books'] }
      ] });
      expect(monk.pure).toBe(true);
      expect(monk.cases.map(function (row) { return row.focuses.copy_books.label; })).toEqual([
        '✒ Copy in the new minuscule', '✒ Copy and illuminate gospels', '✒ Copy manuscripts']);
    });
});

test('an imported JSON mod restates the copying orders and appends its own variant after the shipped one',
  async function ({ page }, info) {
    const mod = { name:'Monastery copying orders', focuses:[{ id:'copy_commissions', handler:'declarative_focus',
      capability:'fallback_focus', fallbackScore:100, label:'✒ Take copying orders', order:8001,
      desc:'Copy and check texts for paying customers, a quire at a time. (+gold, +Learning over time)',
      contexts:['home'], vocational:'scholar', art:'writing',
      visibility:{ bookmarksAny:['800'], professions:['scholar'], notStation:'isLanded',
        rolesNone:['following_leader', 'landless_rank_holder'] },
      variants:[{ id:'monastery_orders', selector:{ bookmarksAny:['800'], culturesAny:['greek'] },
        label:'✒ Copy for the monasteries', desc:'Copy service books for the monasteries of the capital.',
        routine:[{ kind:'resource', resource:'gold', base:3 }, { kind:'training', chance:0.35, skill:'lea' }] }] }] };
    await useReviewStartRules(page);
    await openGameWithMods(page, info, [JSON.stringify(mod)]);
    await startPreparedParityGame(page, { bookmark:'800', scenario:'baghdad_copyist_800', declaredOpening:true });
    const order = await page.evaluate(function () {
      const record = FBDATA.focuses.find(function (row) { return row.id === 'copy_commissions'; });
      return record.variants.map(function (row) { return row.id; });
    });
    expect(order).toEqual(['book_market_800', 'monastery_orders']);
    const facts = await page.evaluate(variantFacts, { cases:[
      { focuses:['copy_commissions'] },
      { culture:'greek', faith:'orthodox', focuses:['copy_commissions'] }
    ] });
    expect(facts.pure).toBe(true);
    expect(facts.cases[0].focuses.copy_commissions).toMatchObject({ variant:'book_market_800',
      label:'✒ Copy for the booksellers' });
    expect(facts.cases[1].focuses.copy_commissions).toMatchObject({ variant:'monastery_orders',
      label:'✒ Copy for the monasteries', art:'writing', training:['lea 0.002916667'] });
    const day = await page.evaluate(focusDay, { culture:'greek', faith:'orthodox', focus:'copy_commissions', resource:'gold' });
    expect(day).toMatchObject({ shown:true, can:true, focus:'copy_commissions', variant:'monastery_orders' });
    expect(day.preview).toBeGreaterThan(0);
    expect(day.day).toBeCloseTo(day.preview, 6);
  });
