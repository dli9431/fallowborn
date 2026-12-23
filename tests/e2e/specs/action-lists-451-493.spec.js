'use strict';
/* Daily focuses and deeds of every playable start of 451, 476 and 493.

   STARTS below lists the expected focus ids, default focus, period deeds and
   period variants of every start, and each start is checked for an income or
   support focus, a rest, a devotion and no focus that belongs to another role.
   The records tests/e2e/fixtures/action-lists/changes-FD12.json names for a
   start (this date card's period wording and deeds) must equal the live
   records whole. Any other difference from the action-lists baseline with
   every changes-<card>.json applied belongs to the card that recorded it and
   to action-lists-parity.spec.js; it is printed and annotated here. The two
   period deeds queue their events, and their choices pay what they say. Each
   start is a fresh campaign from its own start code. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/actions.js', 'js/action_conditions.js', 'js/events.js', 'js/technology.js',
  'data/actions.js', 'data/action_roles.js', 'data/technology.js',
  'data/actions_451.js', 'data/actions_476.js', 'data/actions_493.js',
  'data/events_actions_451.js', 'data/events_actions_476.js', 'data/events_actions_493.js',
  'data/starts.js', 'data/starts_451.js', 'data/starts_clovis_493.js', 'data/starts_imperial_officer.js',
  'data/starts_mobile_leaders.js', 'data/mobile_confederations.js', 'data/bookmark_476_wider.js'
]);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
const DATES = ['451', '476', '493'];
// Starts begun in one case; every start is a fresh campaign from its own code.
const CHUNK = 6;
// Western counties an ordinary start prefers, in order, when the start allows one.
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];
// The 867 and 1066 Western serf and freeholder lists never change.
const PINNED = [
  'start:867:serf', 'start:867:farmer', 'start:1066:serf', 'start:1066:farmer',
  'role:serf_867', 'role:freeholder_867', 'role:serf_1066', 'role:freeholder_1066'
];

// The deeds and focus variants this date card adds.
const PERIOD_DEEDS = ['curial_tax_quota', 'federate_muster'];
const PERIOD_VARIANTS = ['federate_watch_451', 'curia_seat_451', 'praetorium_476', 'federate_host_476',
  'regnal_fire_476', 'royal_paradise_476', 'royal_round_493'];

const FARMER = { focuses:['market', 'militia', 'pray', 'rest', 'work_land'], defaultFocus:'work_land' };
const COLONUS = { focuses:['militia', 'pray', 'rest', 'toil'], defaultFocus:'toil' };
const CRAFTSMAN = { focuses:['craft_work', 'market', 'militia', 'pray', 'rest'], defaultFocus:'craft_work' };
const CLERIC = { focuses:['clergy_devotion', 'clergy_retreat', 'copy_books', 'market', 'serve_church'],
  defaultFocus:'copy_books' };
const SOLDIER = { focuses:['drill', 'market', 'pray', 'rest', 'stand_guard'], defaultFocus:'drill' };
const LEADER = { focuses:['camp_rest', 'hold_council', 'hunt_with_guard', 'leader_devotion', 'ride_columns'],
  defaultFocus:'ride_columns' };
const RULER = { focuses:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'], defaultFocus:'govern' };
const CURIALIS = { focuses:['gentry_devotion', 'gentry_hunt', 'keep_records', 'manage_manor', 'serve_lord', 'train_arms'],
  defaultFocus:'manage_manor', deeds:['curial_tax_quota'], variants:{ serve_lord:'curia_seat_451' } };
const FEDERATE = Object.assign({}, SOLDIER, { deeds:['federate_muster'], variants:{ stand_guard:'federate_watch_451' } });

/* Every playable start of each date: its focus ids and default focus, the
   period deeds it is offered and the period variant each focus resolves to. */
const STARTS = {
  '451': {
    aetius_451:{ focuses:['courtly_graces', 'pray', 'rest', 'serve_lord', 'train_arms'], defaultFocus:'serve_lord' },
    attila_451:LEADER,
    farmer_451:FARMER,
    federate_soldier_451:FEDERATE,
    gallic_colonus_451:COLONUS,
    gallic_curialis_451:CURIALIS
  },
  '476': {
    cleric_476:CLERIC,
    colonus_476:COLONUS,
    court_service_household_476:SOLDIER,
    craftsman_476:CRAFTSMAN,
    curialis_476:CURIALIS,
    farmer_476:FARMER,
    federate_476:FEDERATE,
    mobile_household_476:FARMER,
    nepos_476:Object.assign({}, RULER, { variants:{ govern:'praetorium_476' } }),
    odoacer_476:Object.assign({}, RULER, { variants:{ govern:'federate_host_476' } }),
    oghur_leader_476:LEADER,
    peroz_sasanian_476:Object.assign({}, RULER, {
      variants:{ ruler_devotion:'regnal_fire_476', ruler_hunt:'royal_paradise_476' } }),
    pontic_leader_476:LEADER,
    saragur_leader_476:LEADER,
    syagrius_476:Object.assign({}, RULER, { variants:{ govern:'praetorium_476' } })
  },
  '493': {
    cleric_493:CLERIC,
    clovis_493:Object.assign({}, RULER, { variants:{ govern:'royal_round_493' } }),
    colonus_493:COLONUS,
    craftsman_493:CRAFTSMAN,
    curialis_493:CURIALIS,
    farmer_493:FARMER
  }
};

/* What each focus does for the card's done-when check: at least one income or
   support focus, one rest and one devotion. */
const INCOME_OR_SUPPORT = ['work_land', 'market', 'toil', 'craft_work', 'trade_run', 'keep_house', 'keep_records',
  'practice_physic', 'scholarly_work', 'stand_guard', 'copy_books', 'serve_church', 'manage_manor', 'serve_lord',
  'courtly_graces', 'govern', 'shepherd_diocese', 'administer_temporalities', 'hold_council'];
const REST = ['rest', 'gentry_hunt', 'ruler_hunt', 'clergy_retreat', 'camp_rest'];
const DEVOTION = ['pray', 'gentry_devotion', 'ruler_devotion', 'clergy_devotion', 'leader_devotion'];

/* The roles a focus belongs to. A listed focus whose roles the player holds
   none of belongs to another role, as does a commoner's devotion, rest or
   work offered to a role that keeps its own. */
const CLERGY = ['church_office', 'secular_clergy', 'cloistered'];
const ROLE_OF = {
  gentry_devotion:['unlanded_gentry'], gentry_hunt:['unlanded_gentry'], manage_manor:['unlanded_gentry'],
  ruler_devotion:['landed_ruler'], ruler_hunt:['landed_ruler'], govern:['landed_ruler'], patronize:['landed_ruler'],
  clergy_devotion:CLERGY, clergy_retreat:CLERGY, copy_books:CLERGY, serve_church:CLERGY,
  leader_devotion:['following_leader'], camp_rest:['following_leader'], ride_columns:['following_leader'],
  hold_council:['following_leader'], hunt_with_guard:['following_leader'],
  serve_lord:['unlanded_gentry', 'landless_rank_holder'],
  courtly_graces:['unlanded_gentry', 'landed_ruler', 'landless_rank_holder'],
  train_arms:['unlanded_gentry', 'landed_ruler', 'landless_rank_holder']
};
const NOT_ROLE_OF = {
  pray:['church_office', 'landed_ruler', 'unlanded_gentry', 'secular_clergy', 'cloistered', 'following_leader'],
  rest:['church_office', 'landed_ruler', 'unlanded_gentry', 'secular_clergy', 'cloistered', 'following_leader']
};
['market', 'drill', 'stand_guard', 'work_land', 'militia', 'toil', 'craft_work', 'trade_run'].forEach(function (id) {
  NOT_ROLE_OF[id] = ['following_leader', 'landless_rank_holder'];
});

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

// The baseline lists of these dates.
function loadBaseline() {
  const lists = {};
  DATES.forEach(function (date) {
    const data = readJson(path.join(DIRECTORY, 'baseline-' + date + '.json'));
    Object.keys(data.lists).forEach(function (key) { lists[key] = data.lists[key]; });
  });
  return lists;
}

// changes-<card>.json files in card order (FD9 before FD10).
function changeFiles() {
  return fs.readdirSync(DIRECTORY).filter(cardOf).sort(function (a, b) {
    return cardOf(a).localeCompare(cardOf(b), 'en', { numeric:true, sensitivity:'base' }) || (a < b ? -1 : a > b ? 1 : 0);
  });
}

/* The baseline with each changes file applied in order, for these dates'
   lists only. null removes a listed id, a record replaces or adds it, and
   defaultFocus and sections replace the recorded value. */
function applyChanges(baseline, names) {
  const lists = JSON.parse(JSON.stringify(baseline));
  names.forEach(function (name) {
    const data = readJson(path.join(DIRECTORY, name));
    Object.keys(data.lists).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(lists, key)) return;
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
  return text.length > 400 ? text.slice(0, 400) + '...' : text;
}

/* One line per difference between the recorded and the live list, naming the
   start and the focus or deed id. */
function compareLists(name, expected, live) {
  const out = [];
  if (expected.defaultFocus !== live.defaultFocus) {
    out.push(name + ' default focus: recorded ' + JSON.stringify(expected.defaultFocus) +
      ', live ' + JSON.stringify(live.defaultFocus));
  }
  if (canonical(expected.sections) !== canonical(live.sections)) {
    out.push(name + ' deed sections: recorded ' + JSON.stringify(expected.sections) + ', live ' + JSON.stringify(live.sections));
  }
  [['focuses', 'focus'], ['deeds', 'deed']].forEach(function (pair) {
    const field = pair[0], noun = pair[1], want = expected[field] || {}, have = live[field] || {};
    Object.keys(want).concat(Object.keys(have).filter(function (id) {
      return !Object.prototype.hasOwnProperty.call(want, id);
    })).sort().forEach(function (id) {
      const a = Object.prototype.hasOwnProperty.call(want, id) ? canonical(want[id]) : null;
      const b = Object.prototype.hasOwnProperty.call(have, id) ? canonical(have[id]) : null;
      if (a === b) return;
      out.push(name + ' ' + noun + ' ' + id + ': ' + (a === null ? 'not recorded, live ' + shorten(b)
        : b === null ? 'recorded ' + shorten(a) + ', not listed live' : 'recorded ' + shorten(a) + ', live ' + shorten(b)));
    });
  });
  return out;
}

const BASELINE = loadBaseline();
const RECORDED = applyChanges(BASELINE, changeFiles());
// The records this date card changes, by list.
const OWN = readJson(path.join(DIRECTORY, 'changes-FD12.json')).lists;
// The records a later card replaces belong to that card and the recorded lists.
const LATER = {};
changeFiles().slice(changeFiles().indexOf('changes-FD12.json') + 1).forEach(function (name) {
  const lists = readJson(path.join(DIRECTORY, name)).lists;
  Object.keys(lists).forEach(function (key) {
    ['focuses', 'deeds'].forEach(function (field) {
      Object.keys(lists[key][field] || {}).forEach(function (id) {
        LATER[key + ' ' + field + ' ' + id] = name;
      });
    });
  });
});

/* The records changes-FD12.json names for one list and no later card
   replaces, compared whole with the live records. */
function ownRecordProblems(name, key, live) {
  const out = [], own = OWN[key] || {};
  [['focuses', 'focus'], ['deeds', 'deed']].forEach(function (pair) {
    Object.keys(own[pair[0]] || {}).forEach(function (id) {
      if (LATER[key + ' ' + pair[0] + ' ' + id]) return;
      const want = own[pair[0]][id], have = live[pair[0]][id];
      if (want === null ? have !== undefined : canonical(want) !== canonical(have === undefined ? null : have)) {
        out.push(name + ' ' + pair[1] + ' ' + id + ': recorded in changes-FD12.json ' + shorten(canonical(want)) +
          ', live ' + shorten(canonical(have === undefined ? null : have)));
      }
    });
  });
  return out;
}

/* Everything one start must show: the expected focus ids, default focus,
   period deeds and variants, this card's recorded records, the done-when
   focuses, no focus of another role, and pure variant reads. Other
   differences from the recorded lists belong to the cards that recorded them
   and to the action-lists parity spec; they are returned as notes. */
function startProblems(date, id, live) {
  const key = 'start:' + date + ':' + id, name = date + ' ' + id, want = STARTS[date][id], out = [];
  const notes = RECORDED[key] ? compareLists(name, RECORDED[key], live) : [name + ' is not recorded in the action-lists baseline'];
  out.push.apply(out, ownRecordProblems(name, key, live));
  const focuses = Object.keys(live.focuses).sort();
  if (canonical(focuses) !== canonical(want.focuses)) {
    out.push(name + ' focuses: expected ' + JSON.stringify(want.focuses) + ', live ' + JSON.stringify(focuses));
  }
  if (live.defaultFocus !== want.defaultFocus) {
    out.push(name + ' default focus: expected ' + want.defaultFocus + ', live ' + live.defaultFocus);
  }
  const deeds = PERIOD_DEEDS.filter(function (deed) { return Object.prototype.hasOwnProperty.call(live.deeds, deed); });
  if (canonical(deeds) !== canonical(want.deeds || [])) {
    out.push(name + ' period deeds: expected ' + JSON.stringify(want.deeds || []) + ', live ' + JSON.stringify(deeds));
  }
  PERIOD_DEEDS.forEach(function (deed) {
    const record = live.deeds[deed];
    if (record && !(record.can && record.reason === '')) out.push(name + ' ' + deed + ' is listed but blocked: ' + record.reason);
  });
  if (canonical(live.variants) !== canonical(want.variants || {})) {
    out.push(name + ' period variants: expected ' + JSON.stringify(want.variants || {}) + ', live ' + JSON.stringify(live.variants));
  }
  [['an income or support focus', INCOME_OR_SUPPORT], ['a rest', REST], ['a devotion', DEVOTION]].forEach(function (pair) {
    if (!focuses.some(function (focus) { return pair[1].indexOf(focus) >= 0; })) out.push(name + ' lists no ' + pair[0]);
  });
  focuses.forEach(function (focus) {
    const own = ROLE_OF[focus], other = NOT_ROLE_OF[focus];
    if (own && !own.some(function (role) { return live.roles.indexOf(role) >= 0; })) {
      out.push(name + ' lists ' + focus + ', which belongs to ' + own.join(' or ') + ', with roles ' + live.roles.join(', '));
    }
    if (other && other.some(function (role) { return live.roles.indexOf(role) >= 0; })) {
      out.push(name + ' lists ' + focus + ' with roles ' + live.roles.join(', ') + ' that keep their own');
    }
  });
  if (!live.pure) out.push(name + ' variant reads changed the campaign, the random stream or the id counter');
  return { problems:out, notes:notes };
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

/* The start code for one start of the date's current world, as the
   action-lists parity spec builds it: its fixed county, else a county its
   story is bound to, else (for an ordinary start) the first allowed Western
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

/* The begun player's lists as the action-lists parity spec reads them, with
   the player's roles and the period variant each listed focus resolves to.
   The variant reads are checked to leave the campaign, the random stream and
   the id counter untouched. */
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
  const sections = FB.deeds.sections(s, 'theme').map(function (section) { return section.id; });
  const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
  const variants = {};
  Object.keys(focuses).forEach(function (id) {
    const variant = FB.actionVariant(s, 'focus', id);
    if (!variant || input.variants.indexOf(variant.id) < 0) return;
    variants[id] = variant.id;
    FB.focusLabel(s, id);
    FB.focusDescription(s, id);
  });
  return {
    defaultFocus:FB.defaultFocus(s) || null,
    sections:sections,
    focuses:focuses,
    deeds:deeds,
    roles:FB.actionRoles(s).slice().sort(),
    variants:variants,
    pure:before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) && uid === FB.getUidCounter()
  };
}

/* Runs a period deed with the day's simulation held back, then reads the
   queued event and the visibility of its choices with plenty of gold and with
   too little. The day pass is replaced only for this one call. */
function runPeriodDeed(input) {
  const s = FB.state, p = s.player;
  const status = FB.instantStatus(s, input.deed);
  const turn = s.turn, queued = (s.eventQueue || []).length;
  const original = FB.game.passDay;
  let passed = 0;
  FB.game.passDay = function () { passed++; s.turn++; };
  try { FB.runInstant(s, input.deed); }
  finally { FB.game.passDay = original; }
  const item = s.eventQueue[s.eventQueue.length - 1];
  const again = FB.instantStatus(s, input.deed);
  const ev = FB.eventById(input.deed);
  function visible(gold) {
    p.gold = gold;
    return ev.options.map(function (option) { return !!FB.eventOptionStatus(s, ev, option, item.ctx).visible; });
  }
  const rich = visible(50), poor = visible(input.poorGold);
  p.gold = 50;
  const prestige = p.prestige;
  FB.resolveEventOption(s, ev, ev.options[input.option], item.ctx);
  return {
    shown:status.shown, can:status.can, passed:passed, added:s.eventQueue.length - queued, queued:item.id,
    cooldown:p.cooldowns[input.deed] === turn, again:again.can, rich:rich, poor:poor,
    gold:p.gold - 50, prestige:p.prestige - prestige
  };
}

/* ---------- browser steps ---------- */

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

/* ---------- cases ---------- */

test.describe('451, 476 and 493 recorded lists', function () {
  test('the expected focus ids agree with the recorded lists, and changes-FD12.json changes only these dates', function () {
    const data = readJson(path.join(DIRECTORY, 'changes-FD12.json'));
    expect(data.schema).toBe(1);
    expect(data.card).toBe('FD12');
    const keys = Object.keys(data.lists);
    for (const key of keys) {
      expect(PINNED, key).not.toContain(key);
      expect(Object.prototype.hasOwnProperty.call(BASELINE, key), key + ' is a recorded list').toBe(true);
    }
    const problems = [];
    DATES.forEach(function (date) {
      const recorded = Object.keys(BASELINE).filter(function (key) { return key.indexOf('start:' + date + ':') === 0; })
        .map(function (key) { return key.slice(('start:' + date + ':').length); }).sort();
      if (canonical(recorded) !== canonical(Object.keys(STARTS[date]).sort())) {
        problems.push(date + ' recorded starts ' + JSON.stringify(recorded) + ', listed ' + JSON.stringify(Object.keys(STARTS[date]).sort()));
      }
      Object.keys(STARTS[date]).forEach(function (id) {
        const want = STARTS[date][id], list = RECORDED['start:' + date + ':' + id];
        if (!list) return;
        const focuses = Object.keys(list.focuses).sort();
        if (canonical(focuses) !== canonical(want.focuses)) problems.push(date + ' ' + id + ' records focuses ' + JSON.stringify(focuses));
        if (list.defaultFocus !== want.defaultFocus) problems.push(date + ' ' + id + ' records default ' + list.defaultFocus);
        const deeds = PERIOD_DEEDS.filter(function (deed) { return Object.prototype.hasOwnProperty.call(list.deeds, deed); });
        if (canonical(deeds) !== canonical(want.deeds || [])) problems.push(date + ' ' + id + ' records period deeds ' + JSON.stringify(deeds));
      });
    });
    expect(problems).toEqual([]);
  });
});

for (const date of DATES) {
  describeSharedPage('action lists of every ' + date + ' start', { boot:bootDate(date) }, function () {
    const ids = Object.keys(STARTS[date]).sort();
    const chunks = Math.ceil(ids.length / CHUNK);
    const size = Math.ceil(ids.length / chunks);
    for (let index = 0; index < chunks; index++) {
      const slice = ids.slice(index * size, (index + 1) * size);
      test(date + ' starts ' + slice[0] + ' to ' + slice[slice.length - 1] + ' list their expected focuses, period deeds and' +
        ' variants, with an income or support focus, a rest, a devotion and no focus of another role' +
        (index ? '' : '; every start is still offered'),
      async function ({ page }, info) {
        const problems = [];
        if (!index) {
          const offered = await page.evaluate(offeredStarts, date);
          offered.filter(function (id) { return ids.indexOf(id) < 0; }).forEach(function (id) {
            info.annotations.push({ type:'unlisted start', description:date + ': ' + id });
          });
          ids.filter(function (id) { return offered.indexOf(id) < 0; }).forEach(function (id) {
            problems.push(date + ' ' + id + ' is listed but no longer offered');
          });
        }
        for (let i = 0; i < slice.length; i++) {
          if (i) await discardCampaign(page);
          await beginStart(page, date, slice[i]);
          const live = await page.evaluate(liveLists, { variants:PERIOD_VARIANTS });
          const found = startProblems(date, slice[i], live);
          if (found.problems.length || found.notes.length) {
            console.log('ACTION_LISTS_LIVE ' + JSON.stringify({ key:'start:' + date + ':' + slice[i], list:live }));
          }
          found.notes.forEach(function (note) {
            console.log('ACTION_LISTS_RECORDED_DIFFERENCE ' + note);
            info.annotations.push({ type:'recorded list difference', description:note });
          });
          problems.push.apply(problems, found.problems);
        }
        expect(problems, 'differences from the expected lists').toEqual([]);
      });
    }

    if (date === '451') {
      test('the dated tables validate, the ledger reviews both period deeds and their events exist', async function ({ page }) {
        const result = await page.evaluate(function (input) {
          function mine(list) {
            return list.filter(function (fault) {
              return input.ids.some(function (id) { return String(fault).indexOf(id) >= 0; });
            });
          }
          // One list read from the 451, 476 and 493 dated tables.
          function dated(read) {
            const out = [];
            ['451', '476', '493'].forEach(function (date) { out.push.apply(out, read(FBDATA.datedActions[date])); });
            return out;
          }
          return {
            deeds:dated(function (table) { return table.deeds.map(function (row) { return row.id; }); }),
            variants:dated(function (table) {
              return Object.keys(table.focusVariants).reduce(function (ids, id) {
                return ids.concat(table.focusVariants[id].map(function (row) { return id + ':' + row.id; }));
              }, []);
            }),
            // The whole catalogue: js/actions.js refuses to load with any fault.
            actionFaults:FB.validateActionData(),
            technologyFaults:mine(FB.validateTechnologyData(true)),
            reviews:input.deeds.map(function (id) {
              const review = FBDATA.techImpactReviews.features[id];
              return review ? review.mode : null;
            }),
            events:input.deeds.map(function (id) {
              const ev = FB.eventById(id);
              return ev ? ev.options.length : 0;
            })
          };
        }, { ids:PERIOD_DEEDS.concat(PERIOD_VARIANTS), deeds:PERIOD_DEEDS });
        expect(result.deeds).toEqual(expect.arrayContaining(PERIOD_DEEDS));
        expect(result.variants).toEqual(expect.arrayContaining(['stand_guard:federate_watch_451', 'serve_lord:curia_seat_451',
          'govern:praetorium_476', 'govern:federate_host_476', 'ruler_devotion:regnal_fire_476',
          'ruler_hunt:royal_paradise_476', 'govern:royal_round_493']));
        expect(result.actionFaults).toEqual([]);
        expect(result.technologyFaults).toEqual([]);
        expect(result.reviews).toEqual(['none', 'none']);
        expect(result.events).toEqual([3, 3]);
      });
    }

    if (date === '476') {
      test('a federate soldier of 476 answers the muster through its event and gains prestige by turning out', async function ({ page }) {
        await beginStart(page, '476', 'federate_476');
        const result = await page.evaluate(runPeriodDeed, { deed:'federate_muster', option:0, poorGold:4 });
        expect(result).toEqual({ shown:true, can:true, passed:1, added:1, queued:'federate_muster', cooldown:true,
          again:false, rich:[true, true, true], poor:[true, false, true], gold:0, prestige:result.prestige });
        expect(result.prestige).toBeGreaterThan(0);
      });
    }

    if (date === '493') {
      test('a curialis of 493 collects the tax quota through its event and pays a shortfall from the household purse', async function ({ page }) {
        await beginStart(page, '493', 'curialis_493');
        const result = await page.evaluate(runPeriodDeed, { deed:'curial_tax_quota', option:1, poorGold:11 });
        expect(result).toEqual({ shown:true, can:true, passed:1, added:1, queued:'curial_tax_quota', cooldown:true,
          again:false, rich:[true, true, true], poor:[true, false, true], gold:-12, prestige:result.prestige });
        expect(result.prestige).toBeGreaterThan(0);
      });
    }
  });
}
