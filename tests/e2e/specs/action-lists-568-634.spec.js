'use strict';
/* Focuses and deeds for the 568 and 634 starts.

   data/actions_568.js words the late antique work of each faith and culture
   family (540 to 680) and adds a saint's shrine; data/actions_634.js adds the
   early Muslim community, its common work, its share in the campaigns and the
   Roman court's wartime hearings. Their events are in
   data/events_actions_568.js and data/events_actions_634.js, and the list
   changes over the FD20 baseline in
   tests/e2e/fixtures/action-lists/changes-FD13.json.

   The list cases begin every recorded 568 and 634 start from the same start
   code the action-lists parity spec uses and compare its live Daily Focus and
   Deeds lists with the baseline after every changes file, so this spec proves
   the changes file too. A differing list is printed on a line beginning
   ACTION_LISTS_LIVE. Every list must also keep the date rule: an income or
   support focus, a rest and a devotion (a child studies and plays instead),
   and no focus of another role. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { openGameWithMods } = require('../support/game/stored-mod');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/actions.js', 'js/action_conditions.js', 'js/mods.js', 'js/events.js',
  'js/model.js', 'js/station.js', 'js/technology.js',
  'data/actions.js', 'data/action_roles.js', 'data/cultures.js', 'data/technology.js',
  'data/actions_568.js', 'data/actions_634.js',
  'data/events_actions_568.js', 'data/events_actions_634.js',
  'data/bookmark_568.js', 'data/bookmark_568_identities.js',
  'data/bookmark_634.js', 'data/bookmark_634_identities.js',
  'data/starts_568.js', 'data/starts_568_ravenna.js', 'data/starts_rulers_568.js',
  'data/starts_rulers_568_east.js', 'data/starts_634_ordinary.js', 'data/starts_634_rulers.js',
  'data/starts_634_medina.js', 'data/starts_634_damascus.js', 'data/starts_634_frontier.js',
  'data/starts_634_ctesiphon.js'
]);
// Declared royal courts decide a ruler's spouse and heirs, and move every seeded roll after them.
dependsOnRuntime(__filename, [
  'js/royal_settlements.js', 'data/story_ruler_agendas_568.js', 'data/story_ruler_agendas_568_east.js',
  'data/bookmark_634_courts.js'
]);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
const DATES = ['568', '634'];
// Starts begun in one list case, each a fresh campaign from its own code.
const CHUNK = 5;
// Western counties an ordinary start prefers, in order, as in the parity spec.
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];

// The records this card adds.
const ADDED_FOCUSES = ['community_work_634'];
const ADDED_DEEDS = ['saint_shrine_568', 'campaign_supplies_634'];
const ADDED_EVENTS = ['saint_shrine_568', 'frankish_pleas_568', 'roman_petitions_568',
  'persian_audience_568', 'campaign_supplies_634', 'mosque_judgment_634', 'wartime_petitions_634'];
const ADDED_REVIEWS = ['saint_shrine_visit_568', 'community_work_634', 'campaign_supplies_634'];
// The variants this card adds, by record, in their declared order.
const ADDED_VARIANTS = {
  focuses:{
    study:['zoroastrian_lessons_568'],
    pray:['caucasian_church_568', 'homoian_prayers_568', 'latin_office_568', 'liturgy_vigils_568',
      'monks_faithful_568', 'church_of_east_568', 'prayers_fire_568', 'sabbath_568', 'old_gods_568',
      'community_prayer_634'],
    rest:['public_baths_568'],
    work_land:['canal_fields_568', 'nile_fields_568', 'palm_gardens_568', 'olives_grain_568'],
    market:['suq_568', 'bazaar_568'],
    militia:['kin_arms_568', 'village_archers_568', 'war_band_568', 'spear_shield_568', 'town_walls_568'],
    drill:['numerus_drill_568'],
    stand_guard:['numerus_post_568', 'frontier_fort_568'],
    manage_manor:['dehqan_villages_568', 'roman_estate_568', 'frankish_villa_568', 'groves_herds_568'],
    serve_lord:['patron_house_568', 'great_house_568', 'chief_council_568'],
    gentry_devotion:['household_fire_568', 'household_mosque_634'],
    gentry_hunt:['saddle_hunt_568'],
    govern:['frankish_justice_568', 'roman_officials_568', 'great_houses_568', 'dukes_warriors_568',
      'community_council_634'],
    patronize:['poets_clerics_568', 'scholars_lawyers_568', 'sages_translators_568', 'reciters_learning_634'],
    ruler_devotion:['saints_churches_568', 'people_churches_568', 'feasts_in_state_568', 'sacred_fires_568',
      'lead_prayer_634'],
    ruler_hunt:['walled_park_568', 'great_forests_568', 'hawk_hound_568'],
    train_arms:['spear_axe_568', 'roman_cavalry_568', 'persian_cavalry_568', 'sword_lance_568'],
    clergy_devotion:['recite_avesta_568', 'night_office_568', 'sing_office_568', 'study_law_568',
      'recite_quran_634'],
    clergy_retreat:['hermit_cell_568']
  },
  deeds:{
    give_alms:['fire_offerings_568', 'tzedakah_568', 'sadaqa_634'],
    hold_court:['frankish_pleas_568', 'roman_petitions_568', 'persian_audience_568', 'mosque_judgment_634',
      'wartime_petitions_634']
  }
};

/* The date rule, by focus id. */
const INCOME = ['work_land', 'craft_work', 'market', 'toil', 'trade_run', 'keep_house', 'keep_records',
  'practice_physic', 'scholarly_work', 'drill', 'stand_guard', 'govern', 'manage_manor', 'serve_lord',
  'administer_temporalities', 'shepherd_diocese', 'serve_church', 'copy_books', 'community_work_634'];
const REST = ['rest', 'ruler_hunt', 'gentry_hunt', 'clergy_retreat', 'camp_rest'];
const DEVOTION = ['pray', 'ruler_devotion', 'gentry_devotion', 'clergy_devotion', 'leader_devotion'];
const CHILDHOOD = ['study', 'play'];
const COMMONER_ONLY = ['pray', 'rest', 'toil', 'militia', 'work_land', 'market', 'craft_work', 'trade_run',
  'community_work_634'];
const RULER_ONLY = ['govern', 'patronize', 'ruler_devotion', 'ruler_hunt'];

function dateRuleFaults(key, list) {
  const ids = Object.keys(list.focuses || {}).sort();
  const has = function (set) { return ids.some(function (id) { return set.indexOf(id) >= 0; }); };
  if (ids.length && ids.every(function (id) { return CHILDHOOD.indexOf(id) >= 0; })) {
    return ids.join() === 'play,study' ? [] : [key + ' child list is ' + ids.join(', ')];
  }
  const out = [];
  if (!has(INCOME)) out.push(key + ' has no income or support focus: ' + ids.join(', '));
  if (!has(REST)) out.push(key + ' has no rest focus: ' + ids.join(', '));
  if (!has(DEVOTION)) out.push(key + ' has no devotion focus: ' + ids.join(', '));
  const other = ids.indexOf('govern') >= 0 ? COMMONER_ONLY : RULER_ONLY;
  const wrong = ids.filter(function (id) { return other.indexOf(id) >= 0; });
  if (wrong.length) out.push(key + ' sees another role’s focus: ' + wrong.join(', '));
  return out;
}

/* ---------- the recorded lists (Node) ---------- */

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

// Every changes file in card order, applied as the parity spec applies them.
function expectedLists(baseline) {
  const lists = JSON.parse(JSON.stringify(baseline));
  fs.readdirSync(DIRECTORY).filter(cardOf).sort(function (a, b) {
    return cardOf(a).localeCompare(cardOf(b), 'en', { numeric:true, sensitivity:'base' }) || (a < b ? -1 : a > b ? 1 : 0);
  }).forEach(function (name) {
    const data = readJson(path.join(DIRECTORY, name));
    Object.keys(data.lists).forEach(function (key) {
      const change = data.lists[key], list = lists[key];
      if (!list) throw new Error(name + ' changes the unrecorded list ' + key);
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
  if (expected.defaultFocus !== live.defaultFocus) {
    out.push(key + ' default focus: expected ' + JSON.stringify(expected.defaultFocus) + ', live ' + JSON.stringify(live.defaultFocus));
  }
  if (canonical(expected.sections) !== canonical(live.sections)) {
    out.push(key + ' deed sections: expected ' + JSON.stringify(expected.sections) + ', live ' + JSON.stringify(live.sections));
  }
  ['focuses', 'deeds'].forEach(function (field) {
    const want = expected[field] || {}, have = live[field] || {};
    Object.keys(want).concat(Object.keys(have).filter(function (id) { return !(id in want); })).sort()
      .forEach(function (id) {
        const a = id in want ? canonical(want[id]) : null, b = id in have ? canonical(have[id]) : null;
        if (a !== b) out.push(key + ' ' + field + ' ' + id + ': expected ' + a + ', live ' + b);
      });
  });
  return out;
}

const BASELINE = loadBaseline();
const EXPECTED = expectedLists(BASELINE);
const CHANGES = readJson(path.join(DIRECTORY, 'changes-FD13.json'));

function recordedStarts(date) {
  const prefix = 'start:' + date + ':';
  return Object.keys(BASELINE).filter(function (key) { return key.indexOf(prefix) === 0; })
    .map(function (key) { return key.slice(prefix.length); }).sort();
}

/* ---------- in-page reads, as in the parity spec ---------- */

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
      role:'start, tier ' + p.tier + ' ' + p.profession },
    defaultFocus:FB.defaultFocus(s) || null,
    sections:FB.deeds.sections(s, 'theme').map(function (section) { return section.id; }),
    focuses:focuses,
    deeds:deeds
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

// The resolved variant ids of a begun player, read purely.
function variantFacts(ids) {
  const s = FB.state;
  const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
  const out = { focus:{}, deed:{}, labels:{} };
  ids.focus.forEach(function (id) {
    const variant = FB.actionVariant(s, 'focus', id);
    out.focus[id] = variant ? variant.id : null;
    out.labels[id] = FB.focusLabel(s, id);
    FB.focusDescription(s, id);
  });
  ids.deed.forEach(function (id) {
    const variant = FB.actionVariant(s, 'deed', id);
    out.deed[id] = variant ? variant.id : null;
  });
  out.pure = before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) &&
    uid === FB.getUidCounter();
  return out;
}

/* ---------- cases ---------- */

test('the changes file names only 568 and 634 starts, and every recorded start there keeps the date rule',
  function () {
    expect(CHANGES.schema).toBe(1);
    expect(CHANGES.card).toBe('FD13');
    Object.keys(CHANGES.lists).forEach(function (key) {
      expect(/^start:(568|634):/.test(key), key).toBe(true);
      expect(BASELINE[key], key + ' is recorded').toBeTruthy();
    });
    const faults = [];
    const added = {};
    DATES.forEach(function (date) {
      const starts = recordedStarts(date);
      expect(starts.length, date + ' has recorded starts').toBeGreaterThan(0);
      starts.forEach(function (id) {
        const key = 'start:' + date + ':' + id, list = EXPECTED[key];
        faults.push.apply(faults, dateRuleFaults(key, list));
        ADDED_FOCUSES.concat(ADDED_DEEDS).forEach(function (record) {
          if (list.focuses[record] || list.deeds[record]) (added[record] = added[record] || []).push(id);
        });
      });
    });
    expect(faults).toEqual([]);
    // The new records reach the households they were written for.
    expect(added).toEqual({
      community_work_634:['medina_household_634'],
      campaign_supplies_634:['medina_household_634'],
      saint_shrine_568:['chilperic_568', 'colonus_568', 'guntram_568', 'justin_568', 'ravenna_household_568',
        'sigebert_568', 'colonus_634', 'ctesiphon_household_634', 'damascus_household_634',
        'frontier_household_634', 'heraclius_634']
    });
  });

for (const date of DATES) {
  describeSharedPage('568 and 634 action lists at ' + date, { boot:bootDate(date) }, function () {
    const recorded = recordedStarts(date);
    const chunks = Math.ceil(recorded.length / CHUNK);
    for (let index = 0; index < chunks; index++) {
      const ids = recorded.slice(index * CHUNK, (index + 1) * CHUNK);
      test(date + ' starts ' + ids.join(', ') + ' show their recorded lists and keep the date rule',
        async function ({ page }) {
          const differences = [];
          for (let i = 0; i < ids.length; i++) {
            if (i) await discardCampaign(page);
            await beginStart(page, date, ids[i]);
            const key = 'start:' + date + ':' + ids[i];
            const live = await page.evaluate(liveLists);
            const found = compareLists(key, EXPECTED[key], live);
            if (found.length) console.log('ACTION_LISTS_LIVE ' + JSON.stringify({ key:key, list:live }));
            differences.push.apply(differences, found);
            differences.push.apply(differences, dateRuleFaults(key, live));
          }
          expect(differences, 'differences from the recorded lists').toEqual([]);
        });
    }

    if (date === '568') {
      test('the shipped catalogue holds this card’s records, variants, events and reviews', async function ({ page }) {
        const result = await page.evaluate(function (input) {
          function record(table, id) { return table.find(function (row) { return row && row.id === id; }) || null; }
          const order = {}, windows = [];
          ['focuses', 'deeds'].forEach(function (table) {
            Object.keys(input.variants[table]).forEach(function (id) {
              const mine = input.variants[table][id];
              const row = record(FBDATA[table], id);
              const variants = row && row.variants || [];
              order[table + '.' + id] = variants.map(function (v) { return v.id; })
                .filter(function (v) { return mine.indexOf(v) >= 0; });
              variants.filter(function (v) { return mine.indexOf(v.id) >= 0; }).forEach(function (v) {
                const sel = v.selector || {};
                if (!(sel.yearMin >= 540 && sel.yearMax <= 680 && sel.yearMin <= sel.yearMax)) windows.push(table + '.' + id + '.' + v.id);
              });
            });
          });
          const reviews = {};
          input.reviews.forEach(function (id) {
            const row = FBDATA.techImpactReviews.features[id];
            reviews[id] = row ? row.mode : null;
          });
          const pattern = new RegExp(input.ids.join('|'));
          return {
            order:order, windows:windows,
            focuses:input.focuses.map(function (id) { return !!record(FBDATA.focuses, id); }),
            deeds:input.deeds.map(function (id) { return !!record(FBDATA.deeds, id); }),
            events:input.events.map(function (id) { return !!FB.eventById(id); }),
            routine:!!FBDATA.focusRoutines.community_work_634,
            reviews:reviews,
            actionFaults:FB.validateActionData().filter(function (fault) { return /_568|_634|datedActions/.test(fault); }),
            techFaults:FB.validateTechnologyData().filter(function (fault) { return pattern.test(fault); }),
            shipped:FB.builtinActionVariant('focuses', 'pray', 'community_prayer_634') &&
              FB.builtinActionVariant('deeds', 'hold_court', 'frankish_pleas_568')
          };
        }, { variants:ADDED_VARIANTS, focuses:ADDED_FOCUSES, deeds:ADDED_DEEDS, events:ADDED_EVENTS,
          reviews:ADDED_REVIEWS, ids:ADDED_REVIEWS.concat(ADDED_EVENTS) });
        const order = {};
        ['focuses', 'deeds'].forEach(function (table) {
          Object.keys(ADDED_VARIANTS[table]).forEach(function (id) { order[table + '.' + id] = ADDED_VARIANTS[table][id]; });
        });
        expect(result.order).toEqual(order);
        expect(result.windows, 'every variant keeps to the years 540 to 680').toEqual([]);
        expect(result.focuses).toEqual(ADDED_FOCUSES.map(function () { return true; }));
        expect(result.deeds).toEqual(ADDED_DEEDS.map(function () { return true; }));
        expect(result.events).toEqual(ADDED_EVENTS.map(function () { return true; }));
        expect(result.routine).toBe(true);
        expect(result.reviews).toEqual({ saint_shrine_visit_568:'none', community_work_634:'none', campaign_supplies_634:'none' });
        expect(result.actionFaults).toEqual([]);
        expect(result.techFaults).toEqual([]);
        expect(result.shipped).toBe(true);
      });

      test('a Ravenna household keeps late Roman wording and the saint’s shrine opens its scene and pays as chosen',
        async function ({ page }) {
          await beginStart(page, '568', 'ravenna_household_568');
          const result = await page.evaluate(function (facts) {
            const read = new Function('return (' + facts + ')')();
            const s = FB.state, p = s.player;
            const variants = read({ focus:['pray', 'rest', 'militia', 'craft_work', 'market'], deed:['give_alms', 'saint_shrine_568'] });
            const status = FB.instantStatus(s, 'saint_shrine_568');
            const shown = status.shown, can = status.can, preview = status.preview;
            const queued = (s.eventQueue || []).length;
            status.action.run(s);
            const item = (s.eventQueue || [])[queued] || null;
            const ev = FB.eventById('saint_shrine_568');
            p.gold = 20;
            const gold = p.gold, piety = p.piety;
            const resolved = FB.resolveEventOption(s, ev, ev.options[1], item ? item.ctx : {});
            return { variants:variants, shown:shown, can:can,
              queuePreview:preview && preview.queueEvent, queued:item ? item.id : null,
              resolved:resolved !== false, paid:gold - p.gold, pious:p.piety > piety };
          }, variantFacts.toString());
          expect(result.variants).toMatchObject({
            focus:{ pray:'latin_office_568', rest:'public_baths_568', militia:'town_walls_568', craft_work:null, market:null },
            deed:{ give_alms:null, saint_shrine_568:null },
            labels:{ pray:'🙏 Keep the office and the feasts', rest:'🛁 Rest and visit the baths',
              militia:'🛡 Drill to hold the walls', craft_work:'🔨 Work the bench' },
            pure:true
          });
          expect(result).toMatchObject({ shown:true, can:true, queuePreview:'saint_shrine_568',
            queued:'saint_shrine_568', resolved:true, paid:4, pious:true });
        });
    }

    if (date === '634') {
      test('a Medina household prays with the community, works for it and helps equip the campaigns',
        async function ({ page }) {
          await beginStart(page, '634', 'medina_household_634');
          const result = await page.evaluate(function (facts) {
            const read = new Function('return (' + facts + ')')();
            const s = FB.state, p = s.player;
            const variants = read({ focus:['pray', 'work_land', 'market', 'militia', 'rest', 'community_work_634'],
              deed:['give_alms', 'hold_court'] });
            const work = FB.focusStatus(s, 'community_work_634');
            const seasonal = {};
            (work.preview.seasonal || []).forEach(function (row) { seasonal[row.type] = row.amount; });
            // One day of the work: its tick is the season's preview spread over the season.
            p.focus = 'community_work_634';
            const piety = p.piety, prestige = p.prestige, county = FB.countySupportBase(s, p.provinceId);
            FB.tickFocus(s);
            const tick = { piety:(p.piety - piety) * 90, prestige:(p.prestige - prestige) * 90,
              county:(FB.countySupportBase(s, p.provinceId) - county) * 90 };
            const deed = FB.instantStatus(s, 'campaign_supplies_634');
            const queued = (s.eventQueue || []).length;
            deed.action.run(s);
            const item = (s.eventQueue || [])[queued] || null;
            const ev = FB.eventById('campaign_supplies_634');
            p.gold = 30;
            const gold = p.gold, before = { piety:p.piety, prestige:p.prestige };
            const resolved = FB.resolveEventOption(s, ev, ev.options[0], item ? item.ctx : {});
            return { variants:variants, work:{ shown:work.shown, can:work.can, seasonal:seasonal,
              notes:work.preview.notes, training:(work.preview.training || []).map(function (row) { return row.skill; }) },
              tick:tick, deed:{ shown:deed.shown, can:deed.can, queued:item ? item.id : null, resolved:resolved !== false,
                paid:gold - p.gold, pious:p.piety > before.piety, renowned:p.prestige > before.prestige },
              court:FB.instantStatus(s, 'hold_court').shown };
          }, variantFacts.toString());
          expect(result.variants).toMatchObject({
            focus:{ pray:'community_prayer_634', work_land:'palm_gardens_568', market:'suq_568', militia:'kin_arms_568',
              rest:null, community_work_634:null },
            deed:{ give_alms:'sadaqa_634' },
            labels:{ pray:'🕌 Pray with the community', work_land:'🌴 Tend the palms and the fields',
              community_work_634:'🤲 Work for the community', rest:'🛌 Rest and mend' },
            pure:true
          });
          expect(result.work).toEqual({ shown:true, can:true, seasonal:{ piety:2, prestige:1 },
            notes:['County support: 2 per season'], training:['dip'] });
          expect(result.tick.piety).toBeCloseTo(2, 6);
          expect(result.tick.prestige).toBeCloseTo(1, 6);
          expect(result.tick.county).toBeCloseTo(2, 6);
          expect(result.deed).toEqual({ shown:true, can:true, queued:'campaign_supplies_634', resolved:true,
            paid:20, pious:true, renowned:true });
          expect(result.court).toBe(false);
        });

      test('the caliph’s court judges in the mosque, and each family’s wording keeps to its own years',
        async function ({ page }) {
          await beginStart(page, '634', 'umar_634');
          const result = await page.evaluate(function (facts) {
            const read = new Function('return (' + facts + ')')();
            const s = FB.state, c = s.chars[s.player.charId];
            const ids = { focus:['govern', 'patronize', 'ruler_devotion', 'ruler_hunt', 'train_arms'],
              deed:['hold_court', 'give_alms'] };
            const caliph = read(ids);
            const offered = { community:FB.focusStatus(s, 'community_work_634').shown,
              campaign:FB.instantStatus(s, 'campaign_supplies_634').shown };
            const status = FB.instantStatus(s, 'hold_court');
            const queued = (s.eventQueue || []).length;
            status.action.run(s);
            const item = (s.eventQueue || [])[queued] || null;
            const year = s.date.year, culture = c.culture, religion = c.religion;
            s.date.year = 681;
            const late = read(ids);
            s.date.year = 600; c.culture = 'greek'; c.religion = 'chalcedonian';
            const roman600 = read(ids);
            s.date.year = 650;
            const roman650 = read(ids);
            s.date.year = 600; c.culture = 'persian'; c.religion = 'zoroastrian';
            const persian = read(ids);
            s.date.year = year; c.culture = culture; c.religion = religion;
            return { caliph:caliph, offered:offered, queued:item ? item.id : null,
              late:late, roman600:roman600, roman650:roman650, persian:persian };
          }, variantFacts.toString());
          expect(result.caliph).toMatchObject({
            focus:{ govern:'community_council_634', patronize:'reciters_learning_634', ruler_devotion:'lead_prayer_634',
              ruler_hunt:'hawk_hound_568', train_arms:'sword_lance_568' },
            deed:{ hold_court:'mosque_judgment_634', give_alms:'sadaqa_634' },
            labels:{ govern:'🏛 Sit with the community', ruler_devotion:'🕌 Lead the community’s prayer' },
            pure:true
          });
          expect(result.offered).toEqual({ community:false, campaign:false });
          expect(result.queued).toBe('mosque_judgment_634');
          expect(result.late).toMatchObject({
            focus:{ govern:null, patronize:null, ruler_devotion:null, ruler_hunt:null, train_arms:null },
            deed:{ hold_court:null, give_alms:null }, pure:true });
          expect(result.roman600).toMatchObject({
            focus:{ govern:'roman_officials_568', ruler_devotion:'feasts_in_state_568', train_arms:'roman_cavalry_568' },
            deed:{ hold_court:'roman_petitions_568', give_alms:null }, pure:true });
          expect(result.roman650.deed.hold_court).toBe('wartime_petitions_634');
          expect(result.persian).toMatchObject({
            focus:{ govern:'great_houses_568', ruler_devotion:'sacred_fires_568', ruler_hunt:'walled_park_568' },
            deed:{ hold_court:'persian_audience_568', give_alms:'fire_offerings_568' }, pure:true });
        });
    }
  });
}

/* A real JSON mod: the new declarative focus, restated as the complete record
   a mod must give for a declarative id, takes a variant of its own whose
   numbers replace the shipped routine; a variant appended to a shipped record
   comes after the shipped ones, and a shipped variant id cannot be replaced. */
const WELL_MOD = JSON.stringify({
  name:'Well diggers',
  focuses:[
    { id:'community_work_634', handler:'declarative_focus', label:'🤲 Work for the community', order:63410,
      desc:'Help dig and clean the wells, carry food to the poor and keep the night watch.',
      contexts:['home'], art:'carrying',
      visibility:{ ageMin:16, yearMin:622, yearMax:680, faithAncestorsAny:['muslim'],
        rolesAny:['free_commoner'], rolesNone:['following_leader', 'landless_rank_holder'] },
      variants:[
        { id:'well_diggers', selector:{ bookmarksAny:['634'] }, label:'⛏ Dig the wells',
          desc:'Dig and line a new well for the quarter. (+3 piety a season)',
          routine:[{ kind:'resource', resource:'piety', base:3 }, { kind:'countySupport', amount:4 }] }
      ] },
    { id:'pray', variants:[
      { id:'night_prayer', selector:{ bookmarksAny:['634'] }, label:'🌙 Keep the night prayer' }
    ] }
  ]
});

test('an imported mod varies the community work and appends to a shipped record, but cannot replace a shipped variant',
  async function ({ page }, info) {
    await useReviewStartRules(page);
    await openGameWithMods(page, info, [WELL_MOD]);
    await page.evaluate(function () { FBDATA.bookmarks['634'].hidden = false; });
    await activateBookmark(page, '634');
    await beginStart(page, '634', 'medina_household_634');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      const pray = FBDATA.focuses.find(function (row) { return row.id === 'pray'; });
      const work = FB.focusStatus(s, 'community_work_634');
      const seasonal = {};
      (work.preview.seasonal || []).forEach(function (row) { seasonal[row.type] = row.amount; });
      p.focus = 'community_work_634';
      const piety = p.piety, county = FB.countySupportBase(s, p.provinceId);
      FB.tickFocus(s);
      const tick = { piety:(p.piety - piety) * 90, county:(FB.countySupportBase(s, p.provinceId) - county) * 90 };
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
      }
      const replace = { name:'Replace a shipped prayer', focuses:[{ id:'pray', variants:[
        { id:'community_prayer_634', selector:{ bookmarksAny:['634'] }, label:'🌙 Pray alone' }] }] };
      const before = snapshot();
      const errors = FB.mods.validate(JSON.parse(JSON.stringify(replace)));
      let applied = 'accepted';
      try { FB.mods.apply(JSON.parse(JSON.stringify(replace))); } catch (error) { applied = error.message; }
      const prayIds = pray.variants.map(function (row) { return row.id; });
      return {
        prayOrder:prayIds,
        shippedFirst:prayIds.slice(0, -1).every(function (id) { return FB.builtinActionVariant('focuses', 'pray', id); }),
        prayVariant:FB.actionVariant(s, 'focus', 'pray').id,
        work:{ variant:FB.actionVariant(s, 'focus', 'community_work_634').id, label:FB.focusLabel(s, 'community_work_634'),
          seasonal:seasonal, notes:work.preview.notes },
        tick:tick,
        rejected:errors.join(' '), applyRejected:applied !== 'accepted', unchanged:before === snapshot(),
        builtin:FB.builtinActionVariant('focuses', 'pray', 'night_prayer')
      };
    });
    // Other dates ship their own prayer variants; the import comes after every shipped one.
    expect(result.prayOrder[result.prayOrder.length - 1]).toBe('night_prayer');
    expect(result.prayOrder.indexOf('community_prayer_634')).toBeGreaterThanOrEqual(0);
    expect(result.shippedFirst).toBe(true);
    // The shipped variant is declared first, so it still applies.
    expect(result.prayVariant).toBe('community_prayer_634');
    expect(result.work).toEqual({ variant:'well_diggers', label:'⛏ Dig the wells', seasonal:{ piety:3 },
      notes:['County support: 4 per season'] });
    expect(result.tick.piety).toBeCloseTo(3, 6);
    expect(result.tick.county).toBeCloseTo(4, 6);
    expect(result.rejected).toContain('cannot replace the built-in variant community_prayer_634');
    expect(result.applyRejected).toBe(true);
    expect(result.unchanged).toBe(true);
    expect(result.builtin).toBe(false);
  });
