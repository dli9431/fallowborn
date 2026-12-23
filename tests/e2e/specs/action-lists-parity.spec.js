'use strict';
/* Baseline focus and deed lists.

   tests/e2e/fixtures/action-lists/baseline-*.json record, for every start each
   date offers and for a set of staged roles, the Daily Focus choices (label,
   whether they can be taken, the blocked reason and the seasonal preview), the
   default focus, the Deeds sections and every listed deed (label, theme and
   action-type section, whether it can be done and the blocked reason). They
   were recorded from the code before focuses and deeds moved into data.

   A change that alters a list on purpose records it in its own
   tests/e2e/fixtures/action-lists/changes-<card>.json, applied on top of the
   baseline in card order (README.md there describes the format). The 867 and
   1066 Western serf and freeholder lists are pinned: only an approved
   revision card in PINNED_REVISIONS may name them, so they are compared with
   the baseline as recorded plus those revisions.

   A difference names the date, start, role and focus or deed id. The live list
   of a differing or unrecorded start is printed to the test output on a line
   beginning ACTION_LISTS_LIVE, so an intended change can be copied into a
   changes file. A start a date newly offers is reported as an annotation and
   does not fail; a recorded start a date no longer offers fails. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/actions.js', 'data/actions.js', 'js/station.js', 'js/abbeys.js',
  'js/mobile_confederations.js', 'js/systems.js', 'js/main.js'
]);
// Declared royal courts decide a ruler's spouse and heirs, and move every seeded roll after them.
dependsOnRuntime(__filename, [
  'js/royal_settlements.js', 'js/starts.js', 'data/starts_451.js', 'data/bookmark_476_italy.js',
  'data/bookmark_476_gaul_iberia.js', 'data/bookmark_493.js', 'data/story_ruler_agendas_568.js',
  'data/story_ruler_agendas_568_east.js', 'data/bookmark_634_courts.js', 'data/bookmark_711.js',
  'data/bookmark_800_history.js', 'data/starts_york_wessex_867.js', 'data/starts_claimants_1066.js',
  'data/bookmark_1096_scaffold_a.js', 'data/bookmark_1096_scaffold_b.js', 'data/bookmark_1204_terrain.js',
  'data/starts_1241.js'
]);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
// Starts begun in one case; every start is a fresh campaign from its own code.
// A date's last case also takes any starts offered beyond its recorded ones.
const CHUNK = 8;
// Cases a date gets before its starts are recorded.
const UNRECORDED_CHUNKS = 6;
// Western counties an ordinary start prefers, in order, when the start allows one.
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];

/* Staged roles. A role with a stage begins its own start, and stage changes
   the begun player directly before any list is read. A role without one is the
   named start as begun, checked in the case that begins that start. */
const ROLES = [
  { id:'child', bookmark:'867', scenario:'farmer', stage:'child' },
  { id:'adult_heir', bookmark:'1066', scenario:'farmer', stage:'heir' },
  { id:'serf_867', bookmark:'867', scenario:'serf' },
  { id:'freeholder_867', bookmark:'867', scenario:'farmer' },
  { id:'serf_1066', bookmark:'1066', scenario:'serf' },
  { id:'freeholder_1066', bookmark:'1066', scenario:'farmer' },
  { id:'gentry', bookmark:'1066', scenario:'knight' },
  { id:'count', bookmark:'1096', scenario:'rodrigo_diaz_1096' },
  { id:'king', bookmark:'1066', scenario:'harold_1066' },
  { id:'bishop', bookmark:'1241', scenario:'konrad_cologne_1241' },
  { id:'abbey_member', bookmark:'1241', scenario:'judenta_zurich_1241' },
  { id:'following_leader', bookmark:'1241', scenario:'batu_1241' },
  { id:'court_figure', bookmark:'451', scenario:'aetius_451' }
];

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
const RESEEDED_REVISIONS = ['FX06', 'SD03'];
const PINNED_REVISIONS = ['FR16', 'UP05'].concat(RESEEDED_REVISIONS);

/* ---------- pure fixture handling (Node) ---------- */

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function plainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Every baseline file's lists, by key. A key recorded twice is a fixture error.
function loadBaseline(directory) {
  const lists = {};
  if (!fs.existsSync(directory)) return lists;
  fs.readdirSync(directory).filter(function (name) { return /^baseline-.+\.json$/.test(name); }).sort()
    .forEach(function (name) {
      const data = readJson(path.join(directory, name));
      if (data.schema !== 1 || !plainObject(data.lists)) throw new Error(name + ' must be {schema:1, lists:{...}}');
      Object.keys(data.lists).forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(lists, key)) throw new Error(name + ' repeats ' + key);
        lists[key] = data.lists[key];
      });
    });
  return lists;
}

function cardOf(name) {
  const match = /^changes-(.+)\.json$/.exec(name);
  return match ? match[1] : null;
}

// changes-<card>.json files in card order (FD9 before FD10).
function changeFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).filter(cardOf).sort(function (a, b) {
    return cardOf(a).localeCompare(cardOf(b), 'en', { numeric:true, sensitivity:'base' }) || (a < b ? -1 : a > b ? 1 : 0);
  }).map(function (name) { return path.join(directory, name); });
}

const LIST_FIELDS = ['focuses', 'deeds', 'defaultFocus', 'sections'];

/* The baseline with each changes file applied in order. A changes file names
   recorded lists only, never a pinned one. In focuses and deeds, null removes
   an id and an object replaces or adds its whole record; defaultFocus and
   sections replace the recorded value. */
function applyChanges(baseline, files, pinned) {
  const lists = JSON.parse(JSON.stringify(baseline));
  files.forEach(function (file) {
    const name = path.basename(file), data = readJson(file);
    if (data.schema !== 1 || data.card !== cardOf(name) || !plainObject(data.lists)) {
      throw new Error(name + ' must be {schema:1, card:"' + cardOf(name) + '", lists:{...}}');
    }
    Object.keys(data.lists).forEach(function (key) {
      if (pinned.indexOf(key) >= 0 && PINNED_REVISIONS.indexOf(data.card) < 0) {
        throw new Error(name + ' changes the pinned list ' + key);
      }
      if (!Object.prototype.hasOwnProperty.call(lists, key)) throw new Error(name + ' changes the unrecorded list ' + key);
      const change = data.lists[key], list = lists[key];
      if (!plainObject(change)) throw new Error(name + ' ' + key + ' must be an object');
      Object.keys(change).forEach(function (field) {
        if (LIST_FIELDS.indexOf(field) < 0) throw new Error(name + ' ' + key + ' has unknown field ' + field);
      });
      ['focuses', 'deeds'].forEach(function (field) {
        if (change[field] === undefined) return;
        if (!plainObject(change[field])) throw new Error(name + ' ' + key + ' ' + field + ' must be an object');
        Object.keys(change[field]).forEach(function (id) {
          const record = change[field][id];
          if (record === null) {
            if (!Object.prototype.hasOwnProperty.call(list[field], id)) {
              throw new Error(name + ' ' + key + ' removes ' + field + ' ' + id + ', which is not listed');
            }
            delete list[field][id];
          } else if (plainObject(record)) {
            list[field][id] = JSON.parse(JSON.stringify(record));
          } else {
            throw new Error(name + ' ' + key + ' ' + field + ' ' + id + ' must be null or a record');
          }
        });
      });
      if (change.defaultFocus !== undefined) {
        if (change.defaultFocus !== null && typeof change.defaultFocus !== 'string') {
          throw new Error(name + ' ' + key + ' defaultFocus must be an id or null');
        }
        list.defaultFocus = change.defaultFocus;
      }
      if (change.sections !== undefined) {
        if (!Array.isArray(change.sections)) throw new Error(name + ' ' + key + ' sections must be an array');
        list.sections = change.sections.slice();
      }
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

function who(key, list) {
  const meta = list && list.meta || {};
  return (meta.bookmark || '?') + ' ' + (meta.scenario || '?') + ' (' + key + ', role ' + (meta.role || '?') + ')';
}

/* One line per difference between the expected and the live list, naming the
   date, start, role and id. Meta (county, role text) is not compared. */
function compareLists(key, expected, live) {
  const out = [], name = who(key, expected);
  if (expected.defaultFocus !== live.defaultFocus) {
    out.push(name + ' default focus: expected ' + JSON.stringify(expected.defaultFocus) +
      ', live ' + JSON.stringify(live.defaultFocus));
  }
  if (canonical(expected.sections) !== canonical(live.sections)) {
    out.push(name + ' deed sections: expected ' + JSON.stringify(expected.sections) + ', live ' + JSON.stringify(live.sections));
  }
  [['focuses', 'focus'], ['deeds', 'deed']].forEach(function (pair) {
    const field = pair[0], noun = pair[1], want = expected[field] || {}, have = live[field] || {};
    Object.keys(want).concat(Object.keys(have).filter(function (id) {
      return !Object.prototype.hasOwnProperty.call(want, id);
    })).sort().forEach(function (id) {
      const a = Object.prototype.hasOwnProperty.call(want, id) ? canonical(want[id]) : null;
      const b = Object.prototype.hasOwnProperty.call(have, id) ? canonical(have[id]) : null;
      if (a === b) return;
      out.push(name + ' ' + noun + ' ' + id + ': ' + (a === null ? 'not expected, live ' + shorten(b)
        : b === null ? 'expected ' + shorten(a) + ', not listed live' : 'expected ' + shorten(a) + ', live ' + shorten(b)));
    });
  });
  return out;
}

const BASELINE = loadBaseline(DIRECTORY);
let EXPECTED = null, EXPECTED_ERROR = null;
try { EXPECTED = applyChanges(BASELINE, changeFiles(DIRECTORY), PINNED); }
catch (error) { EXPECTED_ERROR = error; }

// The expected lists without the changes files that only follow re-rolled skills.
function listsBeforeReseeding() {
  return applyChanges(BASELINE, changeFiles(DIRECTORY).filter(function (file) {
    return RESEEDED_REVISIONS.indexOf(cardOf(path.basename(file))) < 0;
  }), PINNED);
}

// The seasonal gold row of a list's market preview.
function seasonalGold(list) {
  return list.focuses.market.preview.seasonal.find(function (row) { return row.type === 'gold'; });
}

function recordedStarts(date) {
  const prefix = 'start:' + date + ':';
  return Object.keys(BASELINE).filter(function (key) { return key.indexOf(prefix) === 0; })
    .map(function (key) { return key.slice(prefix.length); }).sort();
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

/* The start code for one start of the date's current world: its fixed county,
   else a county its story is bound to, else (for an ordinary start) the first
   allowed Western county, else the first allowed county. */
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
  // The start code parser takes these starts' court identity, not the county's.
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

// Changes the begun player into a staged role before any list is read.
function stageRole(kind) {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
  if (kind === 'child') {
    c.born = s.date.year - 10;
    return FB.ageOf(c, s.date.year) === 10 ? '' : 'the player is not ten';
  }
  if (kind === 'heir') {
    // An adult of a later generation of the household.
    s.generation = 2;
    return FB.ageOf(c, s.date.year) >= 16 ? '' : 'the heir is not adult';
  }
  return 'unknown stage ' + kind;
}

/* The live lists of the begun player, read in a fixed order: focuses with
   their seasonal previews, then deeds, sections and the default focus.
   Numbers are rounded to nine decimals and object keys sorted. */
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
  return {
    meta:{ bookmark:s.start.id, scenario:s.start.scenarioId, county:p.provinceId,
      role:input.role || ('start, tier ' + p.tier + ' ' + p.profession) },
    defaultFocus:FB.defaultFocus(s) || null,
    sections:sections,
    focuses:focuses,
    deeds:deeds
  };
}

/* Gives the begun player the innate stewardship whose market preview pays the
   recorded seasonal gold, and returns it; null when no value does. */
function stageRecordedStewardship(gold) {
  const s = FB.state, c = s.chars[s.player.charId], rolled = c.skills.ste;
  for (let value = 0; value <= 30; value++) {
    c.skills.ste = value;
    const market = FB.listFocusChoices(s).find(function (status) { return status.action.id === 'market'; });
    const entry = market && market.preview.seasonal.find(function (row) { return row.type === 'gold'; });
    if (entry && Math.abs(entry.amount - gold) < 1e-6) return value;
  }
  c.skills.ste = rolled;
  return null;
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

/* Checks one live list. An unrecorded start is printed and annotated; an
   unrecorded role fails. A differing list is printed and its differences
   returned. */
function checkList(info, key, live, required) {
  if (EXPECTED_ERROR) throw EXPECTED_ERROR;
  if (!Object.prototype.hasOwnProperty.call(EXPECTED, key)) {
    console.log('ACTION_LISTS_LIVE ' + JSON.stringify({ key:key, unrecorded:true, list:live }));
    info.annotations.push({ type:'unrecorded action list', description:key });
    return required ? [key + ' is not recorded in tests/e2e/fixtures/action-lists'] : [];
  }
  const differences = compareLists(key, EXPECTED[key], live);
  if (differences.length) console.log('ACTION_LISTS_LIVE ' + JSON.stringify({ key:key, list:live }));
  return differences;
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

test.describe('recorded action lists', function () {
  test('changes files apply in card order and only approved revisions name the pinned Western serf and freeholder lists', function () {
    if (EXPECTED_ERROR) throw EXPECTED_ERROR;
    const revised = applyChanges(BASELINE, changeFiles(DIRECTORY).filter(function (file) {
      return PINNED_REVISIONS.indexOf(cardOf(path.basename(file))) >= 0;
    }), PINNED);
    for (const key of PINNED) {
      expect(BASELINE[key], key + ' is recorded').toBeTruthy();
      expect(WESTERN, key + ' was recorded in a Western county').toContain(BASELINE[key].meta.county);
      expect(canonical(EXPECTED[key]), key + ' is changed only by the approved revisions').toBe(canonical(revised[key]));
    }
    // The reseeded cards move only the Free Farmer's market gold in a pinned list.
    const before = listsBeforeReseeding();
    const farmers = ['start:867:farmer', 'start:1066:farmer', 'role:freeholder_867', 'role:freeholder_1066'];
    for (const card of RESEEDED_REVISIONS) {
      const reseeded = readJson(path.join(DIRECTORY, 'changes-' + card + '.json')).lists;
      expect(PINNED.filter(function (key) { return reseeded[key]; }), card).toEqual(farmers);
    }
    for (const key of farmers) {
      const list = JSON.parse(JSON.stringify(before[key]));
      seasonalGold(list).amount = seasonalGold(EXPECTED[key]).amount;
      expect(compareLists(key, list, EXPECTED[key]), key + ' changes only its market gold').toEqual([]);
    }
    for (const role of ROLES) expect(BASELINE['role:' + role.id], 'role ' + role.id + ' is recorded').toBeTruthy();
    for (const date of DATES) expect(recordedStarts(date).length, date + ' has recorded starts').toBeGreaterThan(0);
    expect(changeFiles(path.join(DIRECTORY, 'selftest', 'order')).map(function (file) { return path.basename(file); }))
      .toEqual(['changes-FD9.json', 'changes-FD10.json']);
    // The later card wins where two cards change the same record.
    const ordered = applyChanges(BASELINE, changeFiles(path.join(DIRECTORY, 'selftest', 'order')), PINNED);
    expect(ordered['start:1241:batu_1241'].defaultFocus).toBe('selftest_fd10');
  });

  test('a changed list is reported with its start, role and id, and a pinned list cannot be changed', function () {
    if (EXPECTED_ERROR) throw EXPECTED_ERROR;
    const altered = applyChanges(BASELINE, [path.join(DIRECTORY, 'selftest', 'changes-altered.json')], PINNED);
    const key = 'start:1241:batu_1241', live = BASELINE[key];
    expect(compareLists(key, BASELINE[key], live)).toEqual([]);
    // The test-only file removes Rest and mend from Batu's list and adds a deed he does not have.
    const differences = compareLists(key, altered[key], live);
    const name = '1241 batu_1241 (' + key + ', role ' + BASELINE[key].meta.role + ')';
    expect(differences.length, differences.join('\n')).toBe(2);
    expect(differences[0].indexOf(name + ' focus rest: not expected, live {')).toBe(0);
    expect(differences[1].indexOf(name + ' deed selftest_deed: expected {')).toBe(0);
    expect(differences[1]).toContain(', not listed live');
    expect(function () {
      applyChanges(BASELINE, [path.join(DIRECTORY, 'selftest', 'pinned', 'changes-FD99.json')], PINNED);
    }).toThrow('changes-FD99.json changes the pinned list role:serf_867');
    expect(function () {
      applyChanges(BASELINE, [path.join(DIRECTORY, 'selftest', 'unrecorded', 'changes-FD98.json')], PINNED);
    }).toThrow('changes-FD98.json changes the unrecorded list start:1241:no_such_start');
  });
});

for (const date of DATES) {
  describeSharedPage('action lists at ' + date, { boot:bootDate(date) }, function () {
    const recorded = recordedStarts(date);
    const chunks = recorded.length ? Math.ceil(recorded.length / CHUNK) : UNRECORDED_CHUNKS;
    for (let index = 0; index < chunks; index++) {
      const last = index === chunks - 1;
      test(date + ' starts ' + (index * CHUNK + 1) + (last ? ' onward' : ' to ' + ((index + 1) * CHUNK)) +
        ' keep their lists' + (index ? '' : ', and every recorded start is still offered'),
      async function ({ page }, info) {
        const offered = await page.evaluate(offeredStarts, date);
        const differences = [];
        if (!index) {
          const added = offered.filter(function (id) { return recorded.indexOf(id) < 0; });
          if (added.length) {
            console.log('ACTION_LISTS_OFFERED ' + JSON.stringify({ date:date, offered:offered, unrecorded:added }));
            info.annotations.push({ type:'unrecorded starts', description:date + ': ' + added.join(', ') });
          }
          recorded.filter(function (id) { return offered.indexOf(id) < 0; }).forEach(function (id) {
            differences.push(date + ' ' + id + ' (start:' + date + ':' + id + ') is recorded but no longer offered');
          });
        }
        const ids = offered.slice(index * CHUNK, last ? offered.length : (index + 1) * CHUNK);
        for (let i = 0; i < ids.length; i++) {
          if (i) await discardCampaign(page);
          await beginStart(page, date, ids[i]);
          const live = await page.evaluate(liveLists, {});
          differences.push.apply(differences, checkList(info, 'start:' + date + ':' + ids[i], live, false));
          // A role that is this start as begun is the same list under the role's name.
          ROLES.filter(function (role) { return !role.stage && role.bookmark === date && role.scenario === ids[i]; })
            .forEach(function (role) {
              const list = Object.assign({}, live, { meta:Object.assign({}, live.meta, { role:role.id }) });
              differences.push.apply(differences, checkList(info, 'role:' + role.id, list, Object.keys(BASELINE).length > 0));
            });
        }
        expect(differences, 'differences from the recorded lists').toEqual([]);
      });
    }

    /* The player's skills are seeded rolls that a change to world creation can
       move. At the stewardship recorded before the reseeded cards the whole
       earlier list must still hold: no yield, label or eligibility rule of a
       pinned Free Farmer moved with the rolls. */
    if (PINNED.indexOf('start:' + date + ':farmer') >= 0) {
      test(date + ' Free Farmer keeps the whole recorded list at the recorded stewardship', async function ({ page }) {
        if (EXPECTED_ERROR) throw EXPECTED_ERROR;
        const key = 'start:' + date + ':farmer', expected = listsBeforeReseeding()[key];
        const gold = seasonalGold(expected).amount;
        await beginStart(page, date, 'farmer');
        const stewardship = await page.evaluate(stageRecordedStewardship, gold);
        expect(stewardship, 'a stewardship that pays ' + gold + ' gold a season').not.toBeNull();
        expect(compareLists(key, expected, await page.evaluate(liveLists, {})),
          'differences from the recorded list at stewardship ' + stewardship).toEqual([]);
      });
    }

    for (const role of ROLES.filter(function (row) { return row.stage && row.bookmark === date; })) {
      test(date + ' staged ' + role.id + ' keeps its lists', async function ({ page }, info) {
        await beginStart(page, date, role.scenario);
        if (role.stage) expect(await page.evaluate(stageRole, role.stage), 'staging ' + role.id).toBe('');
        const live = await page.evaluate(liveLists, { role:role.id });
        // Before anything is recorded the role is only printed; the first case then fails.
        expect(checkList(info, 'role:' + role.id, live, Object.keys(BASELINE).length > 0),
          'differences from the recorded lists').toEqual([]);
      });
    }
  });
}
