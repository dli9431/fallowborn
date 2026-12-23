'use strict';
/* Focuses and deeds for the 1241 world.

   data/actions_1241.js words the same daily work for the peoples of 1241 (the
   Mongol command, the baptized Cumans, Turkic guard recruits, the Rus, the
   Magyar crown, Silesia, the Empire and the religious houses), adds a focus
   for a Cuman khan pleading his people's cause at court, and sends a Mongol
   leader's Seek a blessing to the shamans (data/events_actions_1241.js).

   Every playable 1241 start is begun from its own start code. Each start's
   focus and deed ids are listed below; each has one devotion and one rest of
   its own role, at least one focus that earns income or support, and only the
   variants named here. Each live list also equals the recorded baseline with
   every tests/e2e/fixtures/action-lists/changes-<card>.json applied, so
   changes-FD17.json is checked against the game. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/actions_1241.js', 'data/events_actions_1241.js', 'data/actions.js',
  'data/action_roles.js', 'data/technology.js', 'js/action_conditions.js', 'js/actions.js',
  'js/mods.js', 'js/station.js', 'js/abbeys.js', 'js/mobile_confederations.js', 'js/systems.js',
  'js/main.js', 'data/starts_1241.js', 'data/starts_alexander_1241.js', 'data/starts_frederick_1241.js',
  'data/starts_kyiv_refugees_1241.js', 'data/starts_novgorod_1241.js', 'data/starts_silesia_1241.js',
  'data/starts_church_rulers.js', 'data/starts_slave_soldier.js', 'data/bookmark_1241.js',
  'data/bookmark_1241_operations.js'
]);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
const DATE = '1241';
// Starts begun in one case; every start is a fresh campaign from its own code.
const CHUNK = 7;
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];

/* Every playable 1241 start: its focus and deed ids, and the variant each
   varied focus or deed resolves to (any other listed focus or deed has none). */
const STARTS = {
  alexander_1241:{ focuses:'courtly_graces gentry_devotion gentry_hunt manage_manor serve_lord train_arms',
    deeds:'adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith found_settlement games_calendar give_alms go_to_town mediate retire seek_blessing seek_castellany take_road',
    variants:{ train_arms:'rus_druzhina_1241', serve_lord:'rus_prince_court_1241' } },
  apprentice:{ focuses:'craft_work market militia pray rest',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road',
    variants:{} },
  baron:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land coin_credit convert_faith county_challenge declare_independence declare_war games_calendar give_alms go_to_town governance grant_monopoly hold_court hold_feast host_games livelihoods papacy pay_homage petition_liege retire seek_blessing seek_match squeeze_taxes take_road',
    variants:{} },
  batu_1241:{ focuses:'camp_rest hold_council hunt_with_guard lead_host leader_devotion ride_columns',
    deeds:'adopt_culture adopt_tech attend_auction begin_plot coin_credit convert_faith feast_followers games_calendar give_alms go_to_town host_followers_kin mediate mobile_coalition retire seek_blessing seek_match take_road',
    variants:{ leader_devotion:'steppe_heaven_1241', camp_rest:'steppe_ordu_1241', lead_host:'steppe_tumens_1241',
      ride_columns:'command_scene', hold_council:'council_scene', hunt_with_guard:'hunt_scene',
      'deed:seek_blessing':'steppe_shamans_1241' } },
  bela_1241:{ focuses:'govern lead_host patronize ruler_devotion ruler_hunt train_arms',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land claim_higher_title coin_credit convert_faith debase_coinage declare_war demand_taxes feast_followers foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly hire_mercs historical_ambitions hold_court hold_feast host_followers_kin host_games mobile_coalition muster_host papacy raid_expedition retire seek_blessing send_envoy squeeze_taxes take_road',
    variants:{ ruler_devotion:'magyar_holy_kings_1241' } },
  farmer:{ focuses:'market militia pray rest work_land',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road',
    variants:{} },
  frederick_1241:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land coin_credit convert_faith debase_coinage declare_war demand_taxes foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly historical_ambitions hold_court hold_feast host_games papacy retire revoke_county seek_blessing send_envoy squeeze_taxes swear_fealty take_road west_levy_church_tithe',
    variants:{ govern:'imperial_land_peace_1241' } },
  guard_recruit_1241:{ focuses:'drill pray rest stand_guard toil',
    deeds:'adopt_culture attend_auction begin_plot better_household convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate poach retire review_serf_tenure seek_blessing',
    variants:{ drill:'turkic_horse_archery_1241' } },
  henry_pious_1241:{ focuses:'govern lead_host patronize ruler_devotion ruler_hunt train_arms',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land claim_higher_title coin_credit convert_faith declare_war demand_taxes foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly hire_mercs historical_ambitions hold_court hold_feast host_games muster_host papacy retire seek_blessing send_envoy squeeze_taxes take_road',
    variants:{ govern:'german_law_settlement_1241' } },
  hungarian_village_household_1241:{ focuses:'market militia pray rest work_land',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor feast_followers games_calendar give_alms go_to_town host_followers_kin household_service livelihoods mediate mobile_coalition retire seek_blessing seek_match seek_station take_road',
    variants:{ pray:'magyar_deliverance_1241' } },
  judenta_zurich_1241:{ focuses:'clergy_devotion clergy_retreat copy_books courtly_graces keep_house serve_church',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith ecclesiastical_government games_calendar give_alms go_to_town household_service livelihoods mediate papacy retire seek_blessing take_road',
    variants:{ keep_house:'convent_stores_1241' } },
  knight:{ focuses:'gentry_devotion gentry_hunt manage_manor serve_lord train_arms',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith found_settlement games_calendar give_alms go_to_town household_service livelihoods mediate petition_barony retire seek_blessing seek_castellany seek_match take_road',
    variants:{} },
  konrad_cologne_1241:{ focuses:'clergy_devotion clergy_retreat copy_books serve_church train_arms',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith ecclesiastical_government games_calendar give_alms go_to_town household_service livelihoods mediate papacy retire seek_blessing take_road',
    variants:{ train_arms:'prelate_knights_1241' } },
  koten_1241:{ focuses:'camp_rest hold_council hunt_with_guard leader_devotion plead_at_court ride_columns',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot coin_credit convert_faith feast_followers games_calendar give_alms go_to_town host_followers_kin mediate mobile_coalition retire seek_blessing seek_match take_road',
    variants:{ leader_devotion:'cuman_baptism_1241', ride_columns:'command_scene', hold_council:'council_scene',
      hunt_with_guard:'hunt_scene' } },
  kyiv_refugee_household_1241:{ focuses:'craft_work market militia pray rest',
    deeds:'adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate mobile_coalition retire seek_blessing seek_station take_road',
    variants:{ militia:'rus_town_thousand_1241' } },
  monk:{ focuses:'clergy_devotion clergy_retreat copy_books market serve_church',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate papacy retire seek_blessing seek_station take_road',
    variants:{ market:'house_produce_1241' } },
  novgorod_household_1241:{ focuses:'craft_work market militia pray rest',
    deeds:'adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road',
    variants:{ militia:'rus_town_thousand_1241' } },
  serf:{ focuses:'militia pray rest toil',
    deeds:'adopt_culture attend_auction begin_plot better_household convert_faith games_calendar give_alms go_to_town household_service livelihoods mediate poach retire review_serf_tenure seek_blessing seek_match',
    variants:{} },
  soldier:{ focuses:'drill market pray rest stand_guard',
    deeds:'abbeys adopt_culture adopt_tech attend_auction begin_plot better_household buy_land coin_credit convert_faith declare_manor games_calendar give_alms go_to_town household_service livelihoods mediate retire seek_blessing seek_match seek_station take_road',
    variants:{} },
  yaroslav_1241:{ focuses:'govern patronize ruler_devotion ruler_hunt train_arms',
    deeds:'adopt_culture adopt_tech attend_auction begin_plot better_household build buy_land claim_higher_title coin_credit convert_faith debase_coinage declare_war demand_taxes foreign_policy found_settlement games_calendar give_alms go_to_town governance grant_land grant_monopoly historical_ambitions hold_court hold_feast host_games levy_east_tribute_round retire revoke_county seek_blessing send_envoy settle_waste squeeze_taxes swear_fealty take_road',
    variants:{ govern:'rus_rebuilding_1241', train_arms:'rus_druzhina_1241' } }
};
const START_IDS = Object.keys(STARTS).sort();

// Staged roles recorded as a 1241 start as begun.
const ROLE_LISTS = { batu_1241:'role:following_leader', konrad_cologne_1241:'role:bishop',
  judenta_zurich_1241:'role:abbey_member' };

// Each role's own devotion and rest; a start has exactly one of each.
const DEVOTIONS = ['pray', 'gentry_devotion', 'ruler_devotion', 'clergy_devotion', 'leader_devotion'];
const RESTS = ['rest', 'gentry_hunt', 'ruler_hunt', 'clergy_retreat', 'camp_rest'];

/* The 1241 table's own content: variant ids by record, the added focus, the
   event and the technology reviews. */
const OWN_FOCUS_VARIANTS = {
  leader_devotion:['steppe_heaven_1241', 'cuman_baptism_1241'],
  camp_rest:['steppe_ordu_1241'],
  lead_host:['steppe_tumens_1241'],
  drill:['turkic_horse_archery_1241'],
  govern:['rus_rebuilding_1241', 'german_law_settlement_1241', 'imperial_land_peace_1241'],
  ruler_devotion:['magyar_holy_kings_1241'],
  train_arms:['prelate_knights_1241', 'rus_druzhina_1241'],
  serve_lord:['rus_prince_court_1241'],
  market:['house_produce_1241'],
  keep_house:['convent_stores_1241'],
  militia:['rus_town_thousand_1241'],
  pray:['magyar_deliverance_1241']
};
const OWN_DEED_VARIANTS = { seek_blessing:['steppe_shamans_1241'] };
const OWN_FOCUSES = ['plead_at_court'];
const OWN_EVENTS = ['steppe_shamans_1241'];
const OWN_REVIEWS = ['plead_at_court', 'period_1241_action_variants'];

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

/* The 1241 start lists and the staged roles begun as 1241 starts, from the
   baseline with every changes file applied in card order (FD9 before FD10). */
function expectedLists() {
  const lists = {};
  ['baseline-' + DATE + '.json', 'baseline-roles.json'].forEach(function (name) {
    const data = readJson(path.join(DIRECTORY, name));
    Object.keys(data.lists).forEach(function (key) { lists[key] = data.lists[key]; });
  });
  fs.readdirSync(DIRECTORY).filter(cardOf).sort(function (a, b) {
    return cardOf(a).localeCompare(cardOf(b), 'en', { numeric:true, sensitivity:'base' }) || (a < b ? -1 : a > b ? 1 : 0);
  }).forEach(function (name) {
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

const EXPECTED = expectedLists();
const FD17_CHANGES = readJson(path.join(DIRECTORY, 'changes-FD17.json'));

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

// One line per difference between a recorded and a live list.
function compareLists(key, expected, live) {
  const out = [];
  if (expected.defaultFocus !== live.defaultFocus) {
    out.push(key + ' default focus: expected ' + expected.defaultFocus + ', live ' + live.defaultFocus);
  }
  if (canonical(expected.sections) !== canonical(live.sections)) {
    out.push(key + ' deed sections: expected ' + JSON.stringify(expected.sections) + ', live ' + JSON.stringify(live.sections));
  }
  ['focuses', 'deeds'].forEach(function (field) {
    const want = expected[field] || {}, have = live[field] || {};
    Object.keys(want).concat(Object.keys(have)).filter(function (id, i, all) { return all.indexOf(id) === i; })
      .sort().forEach(function (id) {
        const a = Object.prototype.hasOwnProperty.call(want, id) ? canonical(want[id]) : null;
        const b = Object.prototype.hasOwnProperty.call(have, id) ? canonical(have[id]) : null;
        if (a !== b) out.push(key + ' ' + field + ' ' + id + ': expected ' + a + ', live ' + b);
      });
  });
  return out;
}

function ids(text) {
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
  const storyPlaces = Object.keys(locations).reduce(function (all, id) { return all.concat(locations[id]); }, []);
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
  // The code seeds the campaign, so it is the recorded lists' own code.
  const code = 'ACTIONLISTS-' + input.bookmark + '-' + row.id + '-' + county.id + '-' + (scenario.sex || 'm') + '-' + name;
  if (special || declared && (declared.culture !== county.culture || declared.religion !== county.religion)) {
    return code + '-' + family + '-' + slot + '-' + declared.culture + '.' + declared.religion;
  }
  if (slot > 0) return code + '-' + family + '-' + slot;
  return family === 'standard' ? code : code + '-' + family;
}

/* The begun player's lists in the recorded form, the variant each listed
   focus or deed resolves to, and the player's roles. */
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
  const focuses = {}, variants = {};
  FB.listFocusChoices(s).forEach(function (status) {
    const focus = status.action;
    focuses[focus.id] = { label:text(FB.focusLabel(s, focus)), can:!!status.can, reason:text(status.reason),
      preview:preview(status.preview) };
    const variant = FB.actionVariant(s, 'focus', focus.id);
    if (variant) variants[focus.id] = variant.id;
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
    const variant = FB.actionVariant(s, 'deed', action.id);
    if (variant) variants['deed:' + action.id] = variant.id;
  });
  return {
    list:{
      meta:{ bookmark:s.start.id, scenario:s.start.scenarioId, county:p.provinceId },
      defaultFocus:FB.defaultFocus(s) || null,
      sections:FB.deeds.sections(s, 'theme').map(function (section) { return section.id; }),
      focuses:focuses,
      deeds:deeds
    },
    variants:variants,
    roles:FB.actionRoles(s),
    culture:s.chars[p.charId].culture,
    faith:s.chars[p.charId].religion
  };
}

/* Start-specific proofs that read or run the 1241 work directly. Each
   returns plain facts; the begun campaign is discarded afterwards. */
function startFacts(scenario) {
  const s = FB.state;
  if (scenario === 'koten_1241') {
    // The plea names and moves the Standing of the liege, else the lord of the land.
    const focus = FB.listFocusChoices(s).map(function (status) { return status.action; })
      .find(function (action) { return action.id === 'plead_at_court'; });
    const lord = FB.getRole(s, 'lord', false);
    const target = s.player.liege ? FB.political.realmReference(s.player.liege)
      : lord ? { kind:'character', id:lord.id } : null;
    const recipient = target && (target.kind === 'realm' ? s.realms[target.id] : s.chars[target.id]);
    const desc = FB.focusDescription(s, focus);
    const before = target ? FB.standingOf(s, target) : null;
    for (let day = 0; day < 90; day++) focus.tick(s);
    return { recipient:recipient ? recipient.name : null, desc:desc, before:before,
      after:target ? FB.standingOf(s, target) : null,
      blessing:FB.actionVariant(s, 'deed', 'seek_blessing') };
  }
  if (scenario === 'batu_1241') {
    // Seek a blessing opens the shamans' event in place of the temple's.
    const deed = FB.listInstants(s, { deferEligibility:true }).map(function (item) { return item.a; })
      .find(function (action) { return action.id === 'seek_blessing'; });
    const before = (s.eventQueue || []).length;
    deed.run(s);
    const queued = (s.eventQueue || []).slice(before).map(function (item) { return item.id; });
    return { queued:queued, desc:typeof deed.desc === 'function' ? deed.desc(s) : deed.desc,
      art:FB.focusVariantArt(s, 'leader_devotion') };
  }
  if (scenario === 'yaroslav_1241' || scenario === 'hungarian_village_household_1241') {
    // A variant held to the invasion years gives way to the base record after them.
    const id = scenario === 'yaroslav_1241' ? 'govern' : 'pray';
    const year = s.date.year, out = {};
    [1242, 1243, 1250, 1251].forEach(function (y) {
      s.date.year = y;
      const variant = FB.actionVariant(s, 'focus', id);
      out[y] = variant ? variant.id : null;
    });
    s.date.year = year;
    return out;
  }
  return null;
}

/* ---------- browser steps ---------- */

async function beginStart(page, scenario) {
  const code = await page.evaluate(startCode, { bookmark:DATE, scenario:scenario, prefer:WESTERN });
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
  expect(started, code).toEqual({ bookmark:DATE, scenario:scenario });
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

async function bootDate(page, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function (id) {
    if (!FBDATA.bookmarks[id]) throw new Error('Missing bookmark ' + id);
    FBDATA.bookmarks[id].hidden = false;
  }, DATE);
  await activateBookmark(page, DATE);
}

// The checks every begun start must pass, as lines naming the start.
function startProblems(scenario, live) {
  const want = STARTS[scenario], list = live.list, problems = [];
  const focusIds = Object.keys(list.focuses).sort(), deedIds = Object.keys(list.deeds).sort();
  if (focusIds.join(' ') !== ids(want.focuses).join(' ')) {
    problems.push(scenario + ' focuses: expected ' + ids(want.focuses).join(' ') + ', live ' + focusIds.join(' '));
  }
  if (deedIds.join(' ') !== ids(want.deeds).join(' ')) {
    problems.push(scenario + ' deeds: expected ' + ids(want.deeds).join(' ') + ', live ' + deedIds.join(' '));
  }
  if (canonical(live.variants) !== canonical(want.variants)) {
    problems.push(scenario + ' variants: expected ' + canonical(want.variants) + ', live ' + canonical(live.variants));
  }
  // One devotion and one rest of the player's own role, and work that earns.
  const devotions = focusIds.filter(function (id) { return DEVOTIONS.indexOf(id) >= 0; });
  const rests = focusIds.filter(function (id) { return RESTS.indexOf(id) >= 0; });
  if (devotions.length !== 1) problems.push(scenario + ' devotions: ' + devotions.join(' '));
  if (rests.length !== 1) problems.push(scenario + ' rests: ' + rests.join(' '));
  rests.forEach(function (id) {
    const daily = (list.focuses[id].preview || {}).daily || [];
    if (!daily.some(function (row) { return row.type === 'health' && row.amount > 0; })) {
      problems.push(scenario + ' rest ' + id + ' restores no health');
    }
  });
  const earning = focusIds.filter(function (id) {
    const record = list.focuses[id], preview = record.preview || {};
    const gold = (preview.seasonal || []).some(function (row) { return row.type === 'gold' && row.amount > 0; });
    const support = (preview.notes || []).some(function (note) {
      return /Standing with|County support|loyalty/i.test(note) && !/does not apply/.test(note);
    });
    return record.can && (gold || support);
  });
  if (!earning.length) problems.push(scenario + ' has no focus that earns income or support');
  // The live list equals the recorded baseline with every changes file applied.
  const keys = ['start:' + DATE + ':' + scenario].concat(ROLE_LISTS[scenario] ? [ROLE_LISTS[scenario]] : []);
  keys.forEach(function (key) {
    if (!EXPECTED[key]) problems.push(key + ' is not recorded');
    else problems.push.apply(problems, compareLists(key, EXPECTED[key], list));
  });
  return problems;
}

/* ---------- cases ---------- */

test.describe('the 1241 dated action table', function () {
  test('adds only its own variants, focus, event and reviews, each held to 1241, and keeps its shipped variants',
    async function ({ page }, info) {
      await openGame(page, info);
      const result = await page.evaluate(function (input) {
        function variantIds(records, own) {
          const out = {};
          Object.keys(own).forEach(function (id) {
            const record = records.find(function (row) { return row.id === id; });
            out[id] = (record && record.variants || []).map(function (variant) { return variant.id; })
              .filter(function (variantId) { return own[id].indexOf(variantId) >= 0; });
          });
          return out;
        }
        const table = FBDATA.datedActions['1241'];
        const selectors = [];
        ['focusVariants', 'deedVariants'].forEach(function (field) {
          Object.keys(table[field]).forEach(function (id) {
            table[field][id].forEach(function (variant) {
              selectors.push({ id:variant.id, bookmarks:variant.selector.bookmarksAny || null });
            });
          });
        });
        table.focuses.concat(table.deeds).forEach(function (record) {
          selectors.push({ id:record.id, bookmarks:record.visibility && record.visibility.bookmarksAny || null });
        });
        const events = input.events.map(function (id) {
          const ev = FBDATA.events.find(function (row) { return row.id === id; });
          return ev ? { id:id, bookmarkIds:ev.bookmarkIds, never:!!(ev.trigger && ev.trigger.never),
            options:ev.options.length } : { id:id, missing:true };
        });
        /* A mod may add its own variant to a built-in focus after the shipped
           1241 ones but cannot replace one. */
        function snapshot() {
          return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
        }
        const before = snapshot();
        const replace = FB.mods.validate({ name:'Burned land', focuses:[{ id:'govern', variants:[
          { id:'rus_rebuilding_1241', selector:{ bookmarksAny:['1241'] }, label:'🏛 Count the ashes' }] }] });
        const append = FB.mods.validate({ name:'County assizes', focuses:[{ id:'govern', variants:[
          { id:'county_assizes', selector:{ bookmarksAny:['1241'] }, label:'🏛 Hold the county assizes' }] }] });
        return {
          faults:FB.validateActionData(),
          tableFocuses:table.focuses.map(function (row) { return row.id; }),
          tableDeeds:table.deeds.map(function (row) { return row.id; }),
          focusVariants:variantIds(FBDATA.focuses, input.focusVariants),
          deedVariants:variantIds(FBDATA.deeds, input.deedVariants),
          shipped:Object.keys(input.focusVariants).every(function (id) {
            return input.focusVariants[id].every(function (variantId) {
              return FB.builtinActionVariant('focuses', id, variantId);
            });
          }) && FB.builtinActionVariant('deeds', 'seek_blessing', 'steppe_shamans_1241'),
          added:input.focuses.map(function (id) {
            const record = FBDATA.focuses.find(function (row) { return row.id === id; });
            return { id:id, handler:record && record.handler, routine:(FBDATA.focusRoutines[id] || [])
              .map(function (step) { return step.kind; }), art:record && record.art };
          }),
          selectors:selectors,
          events:events,
          reviews:input.reviews.map(function (id) {
            const review = FBDATA.techImpactReviews.features[id];
            return review ? review.mode : 'missing';
          }),
          replace:replace.join(' '),
          append:append,
          pure:before === snapshot()
        };
      }, { focusVariants:OWN_FOCUS_VARIANTS, deedVariants:OWN_DEED_VARIANTS, focuses:OWN_FOCUSES,
        events:OWN_EVENTS, reviews:OWN_REVIEWS });
      expect(result.faults).toEqual([]);
      expect(result.tableFocuses).toEqual(OWN_FOCUSES);
      expect(result.tableDeeds).toEqual([]);
      expect(result.focusVariants).toEqual(OWN_FOCUS_VARIANTS);
      expect(result.deedVariants).toEqual(OWN_DEED_VARIANTS);
      expect(result.shipped).toBe(true);
      expect(result.added).toEqual([{ id:'plead_at_court', handler:'declarative_focus',
        routine:['standing', 'training'], art:'court' }]);
      for (const row of result.selectors) expect(row.bookmarks, row.id).toEqual(['1241']);
      expect(result.events).toEqual([{ id:'steppe_shamans_1241', bookmarkIds:['1241'], never:true, options:4 }]);
      expect(result.reviews).toEqual(['none', 'none']);
      expect.soft(result.replace).toContain('cannot replace the built-in variant rus_rebuilding_1241');
      expect.soft(result.append).toEqual([]);
      expect.soft(result.pure).toBe(true);
      // The recorded changes name only 1241 lists.
      for (const key of Object.keys(FD17_CHANGES.lists)) {
        expect(key.indexOf('start:1241:') === 0 || Object.values(ROLE_LISTS).indexOf(key) >= 0, key).toBe(true);
      }
    });
});

describeSharedPage('action lists of the 1241 starts', { boot:bootDate }, function () {
  const chunks = Math.ceil(START_IDS.length / CHUNK);
  for (let index = 0; index < chunks; index++) {
    const ids1241 = START_IDS.slice(index * CHUNK, (index + 1) * CHUNK);
    test('1241 starts ' + ids1241[0] + ' to ' + ids1241[ids1241.length - 1] +
      ' list their own role’s focuses and deeds' + (index ? '' : ', and every playable start is listed'),
    async function ({ page }) {
      const problems = [], facts = {};
      if (!index) expect(await page.evaluate(offeredStarts, DATE)).toEqual(START_IDS);
      for (let i = 0; i < ids1241.length; i++) {
        if (i) await discardCampaign(page);
        await beginStart(page, ids1241[i]);
        const live = await page.evaluate(liveLists);
        const found = startProblems(ids1241[i], live);
        if (found.length) {
          console.log('ACTION_LISTS_1241_LIVE ' + JSON.stringify({ scenario:ids1241[i], roles:live.roles,
            culture:live.culture, faith:live.faith, variants:live.variants, list:live.list }));
        }
        problems.push.apply(problems, found);
        facts[ids1241[i]] = await page.evaluate(startFacts, ids1241[i]);
      }
      // Soft checks, so one run reports every list and start proof that differs.
      expect.soft(problems, 'differences from the expected 1241 lists').toEqual([]);
      if (facts.koten_1241) {
        const koten = facts.koten_1241;
        expect.soft(koten.recipient, 'Koten has a liege or a lord of the land').toBeTruthy();
        expect.soft(koten.desc).toContain('+5 Standing with ' + koten.recipient + ' per season');
        expect.soft(koten.after - koten.before, 'Standing gained in a season')
          .toBeCloseTo(Math.min(5, 100 - koten.before), 3);
        expect.soft(koten.blessing).toBe(null);
      }
      if (facts.batu_1241) {
        expect.soft(facts.batu_1241).toEqual({ queued:['steppe_shamans_1241'],
          desc:'Bring an offering to the shamans and ask them to read the will of Eternal Heaven.', art:'prayer' });
      }
      if (facts.yaroslav_1241) {
        expect.soft(facts.yaroslav_1241).toEqual({ 1242:'rus_rebuilding_1241', 1243:'rus_rebuilding_1241',
          1250:'rus_rebuilding_1241', 1251:null });
      }
      if (facts.hungarian_village_household_1241) {
        expect.soft(facts.hungarian_village_household_1241).toEqual({ 1242:'magyar_deliverance_1241', 1243:null,
          1250:null, 1251:null });
      }
    });
  }
});
