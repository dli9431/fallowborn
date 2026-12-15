'use strict';
/* Every start check and balance.

   Every start each date offers is begun from the start code the action-lists
   parity spec uses, and its Daily Focus list is checked against the rule
   every date card shares, read from the player's live role set:
   - a child is offered only childhood focuses, and an adult none;
   - an adult has at least one income or support focus, and exactly one
     devotion and one rest, the version of the role they hold (commoner,
     gentry, landed ruler, clergy or a leader of a following without land);
   - no focus belongs to a role the player does not hold, and leaders of a
     following and holders of a rank without land see no commoner work;
   - the default focus is offered;
   - every variant the list resolves names its date (a bookmark or a year
     range) unless it reads roles alone, and a date's own focus names it;
   - every seasonal yield and training chance of every listed focus lies in
     the band FBDATA.actionRoleYieldBands (data/action_roles.js) declares for
     a role the player holds.
   Each case prints the yields it saw by role on an ACTION_ROLE_YIELDS line.

   Staged roles change a begun start directly before the list is read: a
   child, an adult heir, a gentry promotion, a landed ruler, a bishop and a
   leader who loses the following, on representative starts of different
   dates and culture families. Attila's role set is read as begun and after
   his following disperses. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/actions.js', 'js/action_conditions.js', 'js/station.js', 'js/mobile_confederations.js',
  'js/main.js', 'data/actions.js', 'data/action_roles.js',
  'data/actions_451.js', 'data/actions_476.js', 'data/actions_493.js', 'data/actions_568.js',
  'data/actions_634.js', 'data/actions_711.js', 'data/actions_800.js', 'data/actions_867.js',
  'data/actions_1066.js', 'data/actions_1096.js', 'data/actions_1204.js', 'data/actions_1241.js'
]);
// Declared royal courts decide a ruler's spouse and heirs, and move every seeded roll after them.
dependsOnRuntime(__filename, [
  'js/royal_settlements.js', 'js/starts.js'
]);

const DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');
const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
// Starts begun in one case; a date's last case also takes starts offered beyond the recorded ones.
const CHUNK = 8;
// Western counties an ordinary start prefers, in order, when the start allows one.
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];

/* ---------- the date-card rule ---------- */

const CLERGY = ['church_office', 'secular_clergy', 'cloistered'];
// Devotion and rest by role version.
const VERSIONS = {
  commoner:{ devotion:'pray', rest:'rest' },
  gentry:{ devotion:'gentry_devotion', rest:'gentry_hunt' },
  ruler:{ devotion:'ruler_devotion', rest:'ruler_hunt' },
  clergy:{ devotion:'clergy_devotion', rest:'clergy_retreat' },
  camp:{ devotion:'leader_devotion', rest:'camp_rest' }
};
const DEVOTIONS = Object.keys(VERSIONS).map(function (key) { return VERSIONS[key].devotion; });
const RESTS = Object.keys(VERSIONS).map(function (key) { return VERSIONS[key].rest; });
/* The roles a focus belongs to: the player must hold one of them. Courtly
   graces and Train at arms follow gentle rank, so clergy and religious of
   gentle birth keep them (a nun of a noble house at court; the Church's
   castles as the role version of Train at arms). */
const ROLE_OF = {
  study:['underage'], play:['underage'],
  gentry_devotion:['unlanded_gentry'], gentry_hunt:['unlanded_gentry'], manage_manor:['unlanded_gentry'],
  ruler_devotion:['landed_ruler'], ruler_hunt:['landed_ruler'], govern:['landed_ruler'],
  missi_duties:['landed_ruler'], patronize:['landed_ruler', 'church_office'],
  clergy_devotion:CLERGY, clergy_retreat:CLERGY, copy_books:CLERGY, serve_church:CLERGY,
  shepherd_diocese:['church_office'], administer_temporalities:['church_office'],
  leader_devotion:['following_leader'], camp_rest:['following_leader'], ride_columns:['following_leader'],
  hold_council:['following_leader'], hunt_with_guard:['following_leader'], plead_at_court:['following_leader'],
  serve_lord:['unlanded_gentry', 'landless_rank_holder'],
  courtly_graces:['unlanded_gentry', 'landed_ruler', 'landless_rank_holder'].concat(CLERGY),
  train_arms:['unlanded_gentry', 'landed_ruler', 'landless_rank_holder'].concat(CLERGY)
};
// Commoner work no leader of a following or holder of a rank without land sees.
const COMMONER_WORK = ['toil', 'militia', 'work_land', 'market', 'craft_work', 'trade_run', 'drill', 'stand_guard',
  'merchant_council', 'community_work_634', 'copy_commissions'];
const NOT_COMMONER = ['following_leader', 'landless_rank_holder'];
// Focuses open to any household that qualifies, and focuses that follow a war, a plot or sworn followers.
const OPEN = ['keep_house', 'keep_records', 'practice_physic', 'scholarly_work', 'lead_host', 'scheming',
  'lead_followers'];
const INCOME_OR_SUPPORT = ['toil', 'work_land', 'market', 'keep_house', 'craft_work', 'trade_run', 'keep_records',
  'practice_physic', 'scholarly_work', 'drill', 'stand_guard', 'merchant_council', 'community_work_634',
  'copy_commissions', 'copy_books', 'serve_church', 'shepherd_diocese', 'administer_temporalities',
  'manage_manor', 'serve_lord', 'courtly_graces', 'govern', 'missi_duties', 'ride_columns', 'hold_council',
  'plead_at_court'];
const COMMAND = ['ride_columns', 'hold_council', 'hunt_with_guard'];
const RESOURCES = ['gold', 'piety', 'prestige'];
const EPSILON = 1e-9;

function holds(facts, role) { return facts.roles.indexOf(role) >= 0; }

// The devotion and rest version the player's roles give, in the audience order the data uses.
function versionOf(facts) {
  if (facts.landlessLeader) return 'camp';
  if (holds(facts, 'church_office') ||
      (holds(facts, 'secular_clergy') || holds(facts, 'cloistered')) && !holds(facts, 'landed_ruler')) return 'clergy';
  if (holds(facts, 'landed_ruler')) return 'ruler';
  if (holds(facts, 'unlanded_gentry')) return 'gentry';
  return 'commoner';
}

function nameOf(facts) {
  return facts.bookmark + ' ' + facts.scenario + (facts.stage ? ' staged ' + facts.stage : '') +
    ' [' + facts.roles.join(', ') + ']';
}

// Whether a selector or visibility record names the date: its bookmark, era or a year range holding its year.
function datedFor(scope, facts) {
  if (!scope) return false;
  if (scope.bookmarksAny) return scope.bookmarksAny.indexOf(facts.bookmark) >= 0;
  if (scope.erasAny) return scope.erasAny.indexOf(facts.era) >= 0;
  if (scope.yearMin !== null || scope.yearMax !== null) {
    return (scope.yearMin === null || facts.year >= scope.yearMin) &&
      (scope.yearMax === null || facts.year <= scope.yearMax);
  }
  return false;
}

function roleOnly(scope) {
  return !!scope && scope.keys.length > 0 && scope.keys.every(function (key) {
    return key === 'rolesAny' || key === 'rolesNone';
  });
}

// The bands that apply to the player: those of every held role, or only those marked alone.
function applicableBands(facts, bands) {
  const held = bands.filter(function (band) { return holds(facts, band.role); });
  const alone = held.filter(function (band) { return band.alone; });
  return alone.length ? alone : held;
}

function inRange(range, value) {
  return Array.isArray(range) && value >= range[0] - EPSILON && value <= range[1] + EPSILON;
}

/* Every way the list breaks the date-card rule or its yield bands, one line
   each, naming the date, start, stage, roles and focus. */
function listProblems(facts, bands) {
  const out = [], name = nameOf(facts), ids = facts.focuses.map(function (focus) { return focus.id; });
  if (!ids.length) out.push(name + ' is offered no Daily Focus');
  if (ids.indexOf(facts.defaultFocus) < 0) out.push(name + ' default focus ' + facts.defaultFocus + ' is not offered');
  if (holds(facts, 'underage')) {
    facts.focuses.filter(function (focus) { return !focus.childhood; }).forEach(function (focus) {
      out.push(name + ' child is offered the adult focus ' + focus.id);
    });
  } else {
    facts.focuses.filter(function (focus) { return focus.childhood; }).forEach(function (focus) {
      out.push(name + ' adult is offered the childhood focus ' + focus.id);
    });
    const version = VERSIONS[versionOf(facts)];
    const devotions = ids.filter(function (id) { return DEVOTIONS.indexOf(id) >= 0; });
    const rests = ids.filter(function (id) { return RESTS.indexOf(id) >= 0; });
    if (devotions.join() !== version.devotion) {
      out.push(name + ' devotion: expected ' + version.devotion + ', offered ' + (devotions.join(', ') || 'none'));
    }
    if (rests.join() !== version.rest) {
      out.push(name + ' rest: expected ' + version.rest + ', offered ' + (rests.join(', ') || 'none'));
    }
    if (!ids.some(function (id) { return INCOME_OR_SUPPORT.indexOf(id) >= 0; })) {
      out.push(name + ' has no income or support focus among ' + ids.join(', '));
    }
  }
  facts.focuses.forEach(function (focus) {
    const id = focus.id;
    // Devotion and rest are checked by version above.
    if (ROLE_OF[id] && DEVOTIONS.indexOf(id) < 0 && RESTS.indexOf(id) < 0 &&
        !ROLE_OF[id].some(function (role) { return holds(facts, role); })) {
      out.push(name + ' is offered ' + id + ', which belongs to ' + ROLE_OF[id].join(' or '));
    }
    if (COMMONER_WORK.indexOf(id) >= 0) {
      NOT_COMMONER.filter(function (role) { return holds(facts, role); }).forEach(function (role) {
        out.push(name + ' is offered the commoner work ' + id + ' as ' + role);
      });
    }
    if (focus.variant && !roleOnly(focus.variant.selector) && !datedFor(focus.variant.selector, facts)) {
      out.push(name + ' ' + id + ' resolves variant ' + focus.variant.id + ', whose selector names no date');
    }
    if (focus.dated && !datedFor(focus.visibility, facts)) {
      out.push(name + ' is offered ' + id + ' of ' + focus.dated + ', whose visibility does not name this date');
    }
  });
  const apply = applicableBands(facts, bands);
  facts.focuses.forEach(function (focus) {
    const label = focus.id + (focus.variant ? ' (variant ' + focus.variant.id + ')' : '');
    focus.seasonal.forEach(function (entry) {
      if (apply.some(function (band) { return inRange(band.seasonal && band.seasonal[entry.type], entry.amount); })) return;
      out.push(name + ' ' + label + ' pays ' + entry.amount + ' ' + entry.type + ' a season, outside ' +
        (apply.map(function (band) {
          return band.role + ' ' + JSON.stringify(band.seasonal && band.seasonal[entry.type] || null);
        }).join(', ') || 'any band'));
    });
    focus.training.forEach(function (entry) {
      if (apply.some(function (band) { return inRange(band.training, entry.chance); })) return;
      out.push(name + ' ' + label + ' trains ' + entry.skill + ' at ' + entry.chance + ' a season, outside ' +
        (apply.map(function (band) { return band.role + ' ' + JSON.stringify(band.training || null); })
          .join(', ') || 'any band'));
    });
  });
  return out;
}

// Focus ids the rule does not classify; reported, not failed, so later content can be added.
function unclassified(facts) {
  return facts.focuses.map(function (focus) { return focus.id; }).filter(function (id) {
    return !ROLE_OF[id] && COMMONER_WORK.indexOf(id) < 0 && OPEN.indexOf(id) < 0 &&
      DEVOTIONS.indexOf(id) < 0 && RESTS.indexOf(id) < 0;
  });
}

/* Seasonal yields by held role: for each resource, and training, the
   lowest and highest amount and the focus that pays the highest. */
function addYields(summary, facts) {
  facts.roles.forEach(function (role) {
    const row = summary[role] = summary[role] || {};
    facts.focuses.forEach(function (focus) {
      const entries = focus.seasonal.map(function (entry) { return { key:entry.type, value:entry.amount }; })
        .concat(focus.training.map(function (entry) { return { key:'training', value:entry.chance }; }));
      entries.forEach(function (entry) {
        const cell = row[entry.key];
        const value = Math.round(entry.value * 1000) / 1000;
        if (!cell) row[entry.key] = [value, value, focus.id];
        else {
          cell[0] = Math.min(cell[0], value);
          if (value > cell[1]) { cell[1] = value; cell[2] = focus.id; }
        }
      });
    });
  });
  return summary;
}

function recordedStarts(date) {
  const file = path.join(DIRECTORY, 'baseline-' + date + '.json');
  const lists = JSON.parse(fs.readFileSync(file, 'utf8')).lists, prefix = 'start:' + date + ':';
  return Object.keys(lists).filter(function (key) { return key.indexOf(prefix) === 0; });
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

/* The begun player's role set and Daily Focus list, with each focus's
   seasonal preview, resolved variant and date scope, and the yield bands.
   Reads only. */
function readPlayer(stage) {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
  FB.actionRoles.invalidate();
  const defs = {}, dated = {};
  FBDATA.focuses.forEach(function (def) { defs[def.id] = def; });
  Object.keys(FBDATA.datedActions || {}).forEach(function (date) {
    (FBDATA.datedActions[date].focuses || []).forEach(function (def) { dated[def.id] = date; });
  });
  function scope(record) {
    if (!record) return null;
    return { keys:Object.keys(record).sort(), bookmarksAny:record.bookmarksAny || null,
      erasAny:record.erasAny || null,
      yearMin:typeof record.yearMin === 'number' ? record.yearMin : null,
      yearMax:typeof record.yearMax === 'number' ? record.yearMax : null };
  }
  const bookmark = FB.bookmark(s.start.id) || {};
  const focuses = FB.listFocusChoices(s).map(function (status) {
    const id = status.action.id, def = defs[id] || {}, preview = status.preview || {};
    const variant = FB.actionVariant(s, 'focus', id);
    return {
      id:id, childhood:!!def.childhood, can:!!status.can,
      seasonal:(preview.seasonal || []).map(function (entry) { return { type:entry.type, amount:Number(entry.amount) }; }),
      training:(preview.training || []).map(function (entry) {
        return { skill:entry.skill, chance:Number(entry.seasonChance) };
      }),
      variant:variant ? { id:variant.id, selector:scope(variant.selector) } : null,
      dated:dated[id] || null, visibility:scope(def.visibility)
    };
  });
  return {
    bookmark:s.start.id, scenario:s.start.scenarioId, stage:stage || '', era:bookmark.era || null,
    year:s.date.year, age:FB.ageOf(c, s.date.year), roles:FB.actionRoles(s).slice(),
    landlessLeader:!!FB.mobile.landlessLeader(s), headed:FB.mobile.headedFollowing(s) || null,
    defaultFocus:FB.defaultFocus(s) || null, focuses:focuses,
    bands:JSON.parse(JSON.stringify(FBDATA.actionRoleYieldBands || []))
  };
}

/* Changes the begun player into a staged role. Returns '' or why staging failed. */
function stageRole(kind) {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
  if (kind === 'child') {
    c.born = s.date.year - 10;
    FB.actionRoles.invalidate();
    return FB.ageOf(c, s.date.year) === 10 ? '' : 'the player is not ten';
  }
  if (kind === 'heir') {
    // An adult of a later generation of the household.
    s.generation = 2;
    FB.actionRoles.invalidate();
    return FB.ageOf(c, s.date.year) >= 16 ? '' : 'the heir is not adult';
  }
  if (kind === 'gentry') {
    p.tier = 2;
    FB.actionRoles.invalidate();
    return FB.station.isGentry(p, s) ? '' : 'tier 2 is not gentry';
  }
  if (kind === 'bishop') {
    // A monk who holds the see of the county he lives in.
    p.profession = 'monk';
    c.career = { profession:'monk', rank:'master', chosen:true, experience:12,
      startedYear:s.date.year - 12, guildRank:'none', guildStanding:0 };
    c.religion = 'catholic';
    c.bishopric = { seeProvinceId:p.provinceId, appointedTurn:s.turn, previousTier:1,
      appointerKind:'legacy', appointerId:null, investiturePolicy:'canonical' };
    FB.actionRoles.invalidate();
    return '';
  }
  if (kind === 'lost_following') {
    // The following disperses: the player neither heads it nor belongs to it.
    const rid = FB.mobile.headedFollowing(s);
    if (!rid) return 'the player heads no following';
    s.authority.governments[rid].mobile.status = 'dispersed';
    FB.actionRoles.invalidate();
    return FB.mobile.headedFollowing(s) ? 'the following is still headed' : '';
  }
  return 'unknown stage ' + kind;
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

// Checks one read list, notes unclassified focuses and adds its yields to the case summary.
function checkFacts(info, facts, summary) {
  const extra = unclassified(facts);
  if (extra.length) {
    info.annotations.push({ type:'unclassified focuses', description:nameOf(facts) + ': ' + extra.join(', ') });
  }
  addYields(summary, facts);
  return listProblems(facts, facts.bands);
}

function printYields(title, summary) {
  console.log('ACTION_ROLE_YIELDS ' + JSON.stringify({ case:title, roles:summary }));
}

/* ---------- staged roles ---------- */

const STAGED = [
  { id:'child', bookmark:'634', scenario:'medina_household_634', stage:'child',
    roles:{ all:['underage'] } },
  { id:'adult_heir', bookmark:'1241', scenario:'kyiv_refugee_household_1241', stage:'heir',
    roles:{ none:['underage'] } },
  { id:'gentry_promotion', bookmark:'800', scenario:'aachen_household_800', stage:'gentry',
    roles:{ all:['unlanded_gentry'], none:['landed_ruler'] }, version:'gentry', offered:['manage_manor'],
    absent:['pray', 'rest', 'work_land', 'market'] },
  { id:'landed_ruler', bookmark:'476', scenario:'odoacer_476', stage:'',
    roles:{ all:['landed_ruler'], none:CLERGY }, version:'ruler', offered:['govern'] },
  { id:'bishop', bookmark:'1096', scenario:'monk', stage:'bishop',
    roles:{ all:['church_office', 'cloistered'] }, version:'clergy', offered:['shepherd_diocese'] },
  { id:'lost_following', bookmark:'1241', scenario:'batu_1241', stage:'lost_following',
    roles:{ none:['following_leader'] }, absent:COMMAND }
];

/* ---------- cases ---------- */

test('the yield bands cover every role once, and every shipped variant and dated focus names its date',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function () {
      const roles = FBDATA.actionRoles.map(function (row) { return row.id; });
      const bands = FBDATA.actionRoleYieldBands || [];
      const faults = [];
      bands.forEach(function (band, i) {
        const where = 'actionRoleYieldBands[' + i + '] ' + band.role;
        if (roles.indexOf(band.role) < 0) faults.push(where + ' names no role');
        if (bands.filter(function (other) { return other.role === band.role; }).length !== 1) {
          faults.push(where + ' is declared more than once');
        }
        const ranges = Object.keys(band.seasonal || {}).map(function (key) { return [key, band.seasonal[key]]; })
          .concat([['training', band.training]]);
        ranges.forEach(function (pair) {
          const range = pair[1];
          if (!Array.isArray(range) || range.length !== 2 || typeof range[0] !== 'number' ||
              typeof range[1] !== 'number' || range[0] > range[1]) {
            faults.push(where + ' ' + pair[0] + ' is not a [min, max] range');
          }
        });
        ['gold', 'piety', 'prestige'].forEach(function (key) {
          if (!band.seasonal || !band.seasonal[key]) faults.push(where + ' declares no ' + key + ' band');
        });
      });
      roles.forEach(function (id) {
        if (!bands.some(function (band) { return band.role === id; })) faults.push('role ' + id + ' has no yield band');
      });
      // A dated table's variants and records name their own date: its bookmark or a year range holding it.
      const undated = [];
      function names(record, date) {
        if (!record) return false;
        if (record.bookmarksAny) return record.bookmarksAny.indexOf(date) >= 0;
        const year = Number(date);
        return (typeof record.yearMin === 'number' || typeof record.yearMax === 'number') &&
          (typeof record.yearMin !== 'number' || year >= record.yearMin) &&
          (typeof record.yearMax !== 'number' || year <= record.yearMax);
      }
      Object.keys(FBDATA.datedActions || {}).forEach(function (date) {
        const table = FBDATA.datedActions[date];
        ['focusVariants', 'deedVariants'].forEach(function (field) {
          Object.keys(table[field] || {}).forEach(function (id) {
            table[field][id].forEach(function (variant) {
              if (!names(variant.selector, date)) undated.push(date + ' ' + field + ' ' + id + ' ' + variant.id);
            });
          });
        });
        ['focuses', 'deeds'].forEach(function (field) {
          (table[field] || []).forEach(function (record) {
            if (!names(record.visibility, date)) undated.push(date + ' ' + field + ' ' + record.id);
            (record.variants || []).forEach(function (variant) {
              if (!names(variant.selector, date)) undated.push(date + ' ' + field + ' ' + record.id + ' ' + variant.id);
            });
          });
        });
      });
      // Variants of the shared records that no dated table owns read roles alone.
      const owned = {};
      Object.keys(FBDATA.datedActions || {}).forEach(function (date) {
        const table = FBDATA.datedActions[date];
        Object.keys(table.focusVariants || {}).forEach(function (id) {
          table.focusVariants[id].forEach(function (variant) { owned[id + ' ' + variant.id] = 1; });
        });
        (table.focuses || []).forEach(function (record) {
          (record.variants || []).forEach(function (variant) { owned[record.id + ' ' + variant.id] = 1; });
        });
      });
      const shared = [];
      FBDATA.focuses.forEach(function (record) {
        (record.variants || []).forEach(function (variant) {
          if (owned[record.id + ' ' + variant.id]) return;
          const keys = Object.keys(variant.selector || {});
          if (!keys.length || keys.some(function (key) { return key !== 'rolesAny' && key !== 'rolesNone'; })) {
            shared.push(record.id + ' ' + variant.id + ' ' + JSON.stringify(variant.selector));
          }
        });
      });
      return { faults:faults, undated:undated, shared:shared, actionFaults:FB.validateActionData() };
    });
    expect(result.faults, 'yield band table').toEqual([]);
    expect(result.undated, 'dated records and variants that do not name their date').toEqual([]);
    expect(result.shared, 'shared variants that read more than roles').toEqual([]);
    expect(result.actionFaults).toEqual([]);
  });

for (const date of DATES) {
  describeSharedPage('every start at ' + date, { boot:bootDate(date) }, function () {
    const recorded = recordedStarts(date);
    const chunks = Math.max(1, Math.ceil(recorded.length / CHUNK));
    for (let index = 0; index < chunks; index++) {
      const last = index === chunks - 1;
      const title = date + ' starts ' + (index * CHUNK + 1) + (last ? ' onward' : ' to ' + ((index + 1) * CHUNK)) +
        ' fit the date-card rule and their roles’ yield bands';
      test(title, async function ({ page }, info) {
        const offered = await page.evaluate(offeredStarts, date);
        const problems = [], summary = {};
        if (!index) {
          const missing = recorded.map(function (key) { return key.split(':')[2]; }).filter(function (id) {
            return offered.indexOf(id) < 0;
          });
          missing.forEach(function (id) { problems.push(date + ' ' + id + ' was recorded but is no longer offered'); });
        }
        const ids = offered.slice(index * CHUNK, last ? offered.length : (index + 1) * CHUNK);
        for (let i = 0; i < ids.length; i++) {
          if (i) await discardCampaign(page);
          await beginStart(page, date, ids[i]);
          const facts = await page.evaluate(readPlayer, '');
          problems.push.apply(problems, checkFacts(info, facts, summary));
        }
        printYields(title, summary);
        expect(problems, 'starts that break the date-card rule or a yield band').toEqual([]);
      });
    }

    for (const role of STAGED.filter(function (row) { return row.bookmark === date; })) {
      test(date + ' staged ' + role.id + ' (' + role.scenario + ') fits its role', async function ({ page }, info) {
        await beginStart(page, date, role.scenario);
        if (role.stage) expect(await page.evaluate(stageRole, role.stage), 'staging ' + role.id).toBe('');
        const facts = await page.evaluate(readPlayer, role.id);
        const summary = {}, problems = checkFacts(info, facts, summary);
        printYields(date + ' staged ' + role.id, summary);
        const ids = facts.focuses.map(function (focus) { return focus.id; });
        (role.roles.all || []).forEach(function (id) { expect(facts.roles, nameOf(facts)).toContain(id); });
        (role.roles.none || []).forEach(function (id) { expect(facts.roles, nameOf(facts)).not.toContain(id); });
        if (role.version) expect(versionOf(facts), nameOf(facts)).toBe(role.version);
        (role.offered || []).forEach(function (id) { expect(ids, nameOf(facts)).toContain(id); });
        (role.absent || []).forEach(function (id) { expect(ids, nameOf(facts)).not.toContain(id); });
        expect(problems, 'the staged list breaks the date-card rule or a yield band').toEqual([]);
      });
    }

    if (date === '451') {
      test('451 Attila leads his following with a leader’s list, and keeps a fitting list when it disperses',
        async function ({ page }, info) {
          await beginStart(page, date, 'attila_451');
          const leading = await page.evaluate(readPlayer, 'attila');
          expect(leading.roles, nameOf(leading)).toContain('following_leader');
          ['underage', 'bound', 'landed_ruler', 'unlanded_gentry', 'church_office'].forEach(function (id) {
            expect(leading.roles, nameOf(leading)).not.toContain(id);
          });
          expect(leading.landlessLeader, nameOf(leading)).toBe(true);
          expect(leading.headed, nameOf(leading)).toBeTruthy();
          const led = leading.focuses.map(function (focus) { return focus.id; });
          COMMAND.forEach(function (id) { expect(led, nameOf(leading)).toContain(id); });
          COMMONER_WORK.forEach(function (id) { expect(led, nameOf(leading)).not.toContain(id); });
          const summary = {}, problems = checkFacts(info, leading, summary);
          expect(problems, 'Attila’s list as begun').toEqual([]);

          expect(await page.evaluate(stageRole, 'lost_following'), 'staging the lost following').toBe('');
          const dispersed = await page.evaluate(readPlayer, 'attila_lost_following');
          expect(dispersed.roles, nameOf(dispersed)).not.toContain('following_leader');
          expect(dispersed.landlessLeader, nameOf(dispersed)).toBe(false);
          const left = dispersed.focuses.map(function (focus) { return focus.id; });
          COMMAND.forEach(function (id) { expect(left, nameOf(dispersed)).not.toContain(id); });
          expect(checkFacts(info, dispersed, summary), 'Attila’s list after the following disperses').toEqual([]);
          printYields('451 Attila', summary);
          console.log('ACTION_ROLE_SETS ' + JSON.stringify({ attila:leading.roles, dispersed:dispersed.roles }));
        });
    }
  });
}
