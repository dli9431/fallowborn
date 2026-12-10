'use strict';
/* Daily Focus lists of leaders of a following and landless court figures.

   Leaders of a following (role following_leader) and holders of a rank
   without land (landless_rank_holder) see no commoner work focus. Leaders keep
   the command focuses and are offered Lead the host while their following has
   a host to lead; a rank held without land and no following gets the court
   list. The recorded lists are the action-lists baseline with every
   tests/e2e/fixtures/action-lists/changes-<card>.json applied in card order,
   checked here for the focuses and the default focus of each start that
   changes. A leader who loses the following gets the list of their rank back.
   Two imported JSON mods move a commoner focus back into the list of two
   fictional leaders. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReviewStartRules } = require('../support/game/released-starts');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/actions.js', 'js/action_conditions.js', 'data/actions.js', 'data/action_roles.js',
  'js/armies.js', 'js/mobile_confederations.js', 'js/station.js', 'js/mods.js', 'js/main.js',
  'js/rise_followers.js', 'data/starts_1241.js', 'data/starts_451.js', 'data/starts_alexander_1241.js',
  'data/starts_mobile_leaders.js'
]);

const FIXTURES = path.join(__dirname, '..', 'fixtures');
const LISTS = path.join(FIXTURES, 'action-lists');
const COMMAND = ['ride_columns', 'hold_council', 'hunt_with_guard'];
const COMMONER = ['market', 'drill', 'stand_guard', 'work_land', 'militia', 'toil', 'craft_work', 'trade_run'];
const COURT = ['serve_lord', 'train_arms', 'courtly_graces'];
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];
function fixtureText(name) {
  return fs.readFileSync(path.join(FIXTURES, 'authoring', name), 'utf8');
}

/* ---------- recorded lists ---------- */

// The baseline focuses and default focus of each list, with every changes file applied in card order.
const RECORDED = (function () {
  const lists = {};
  fs.readdirSync(LISTS).filter(function (name) { return /^baseline-.+\.json$/.test(name); }).sort()
    .forEach(function (name) {
      const data = JSON.parse(fs.readFileSync(path.join(LISTS, name), 'utf8')).lists;
      Object.keys(data).forEach(function (key) {
        lists[key] = { focuses:Object.assign({}, data[key].focuses), defaultFocus:data[key].defaultFocus };
      });
    });
  function card(name) {
    const match = /^changes-FD(\d+)\.json$/.exec(name);
    return match ? Number(match[1]) : null;
  }
  fs.readdirSync(LISTS).filter(function (name) { return card(name) !== null; })
    .sort(function (a, b) { return card(a) - card(b); })
    .forEach(function (name) {
      const changes = JSON.parse(fs.readFileSync(path.join(LISTS, name), 'utf8')).lists;
      Object.keys(changes).forEach(function (key) {
        const list = lists[key], change = changes[key];
        Object.keys(change.focuses || {}).forEach(function (id) {
          if (change.focuses[id] === null) delete list.focuses[id];
          else list.focuses[id] = change.focuses[id];
        });
        if (change.defaultFocus !== undefined) list.defaultFocus = change.defaultFocus;
      });
    });
  return lists;
})();

/* ---------- in-page reads ---------- */

// The start code the action-lists parity spec uses for one start of the current world.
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
  if (!county) throw new Error('No allowed county for ' + input.scenario);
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

/* The begun player's Daily Focus records as the action-lists spec reads them
   (label, can, reason and the seasonal preview rounded to nine decimals), the
   default focus and the player's roles. */
function liveFocusLists() {
  const s = FB.state;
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
  const focuses = {};
  FB.listFocusChoices(s).forEach(function (status) {
    const focus = status.action;
    focuses[focus.id] = { label:text(FB.focusLabel(s, focus)), can:!!status.can, reason:text(status.reason),
      preview:status.preview ? plain(JSON.parse(JSON.stringify(status.preview))) : null };
  });
  return { focuses:focuses, defaultFocus:FB.defaultFocus(s) || null, roles:FB.actionRoles(s).slice().sort() };
}

/* The player loses the following: it disperses, so the player neither heads
   it nor belongs to it. The role set is read again at once. */
function loseFollowing() {
  const s = FB.state, rid = FB.mobile.headedFollowing(s);
  s.authority.governments[rid].mobile.status = 'dispersed';
  return { rid:rid, heads:FB.mobile.headedFollowing(s), leader:FB.mobile.landlessLeader(s),
    rank:FB.station.personalRank(s) };
}

/* ---------- browser steps ---------- */

function bootDate(date) {
  return async function (page, info) {
    await useReviewStartRules(page);
    await openGame(page, info);
    await page.evaluate(function (id) { FBDATA.bookmarks[id].hidden = false; }, date);
    await activateBookmark(page, date);
  };
}

async function beginWithCode(page, code) {
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seed = page.locator('#ng-seed');
  await seed.fill(code);
  await seed.press('Enter');
  const chargen = page.locator('#chargen:not(.hidden)');
  const rejection = page.locator('#ng-seed-err').filter({ hasText:/\S/ });
  await expect(chargen.or(rejection)).toBeVisible({ timeout:30 * 1000 });
  if (!(await chargen.isVisible())) throw new Error('Start code ' + code + ' rejected: ' + (await rejection.innerText()).trim());
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.game.uiPrefs.hideTips = true; FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
  });
}

async function beginStart(page, date, scenario) {
  await beginWithCode(page, await page.evaluate(startCode, { bookmark:date, scenario:scenario, prefer:WESTERN }));
  expect(await page.evaluate(function () { return [FB.state.start.id, FB.state.start.scenarioId]; })).toEqual([date, scenario]);
}

async function discardCampaign(page) {
  await page.evaluate(function () {
    FB.game.paused = true;
    const modal = document.getElementById('genmodal');
    for (let i = 0; i < 6 && modal && !modal.classList.contains('hidden') && FB.ui.closeModalStack; i++) FB.ui.closeModalStack();
    FB.state = null;
    FB.game.toTitle();
  });
  await expect(page.locator('#title:not(.hidden)')).toBeVisible();
}

/* The live focuses and default focus of the begun start equal its recorded
   list under each key. A difference prints the live list. */
async function expectRecorded(page, keys) {
  const live = await page.evaluate(liveFocusLists);
  for (const key of keys) {
    const want = RECORDED[key];
    expect(want, key + ' is recorded').toBeTruthy();
    if (JSON.stringify(sortKeys(live.focuses)) !== JSON.stringify(sortKeys(want.focuses)) ||
        live.defaultFocus !== want.defaultFocus) {
      console.log('LEADER_LISTS_LIVE ' + JSON.stringify({ key:key, defaultFocus:live.defaultFocus, focuses:live.focuses }));
    }
    expect(live.focuses, key + ' focuses').toEqual(want.focuses);
    expect(live.defaultFocus, key + ' default focus').toBe(want.defaultFocus);
  }
  return live;
}
function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).sort().forEach(function (key) { out[key] = sortKeys(value[key]); });
    return out;
  }
  return value;
}
function listed(live) { return Object.keys(live.focuses).sort(); }
function expectLeaderList(live, label) {
  for (const id of COMMONER) expect(listed(live), label + ' lists no ' + id).not.toContain(id);
  expect(listed(live), label + ' keeps the command focuses').toEqual(expect.arrayContaining(COMMAND));
}

/* ---------- 1241 ---------- */

describeSharedPage('leader lists at 1241', { boot:bootDate('1241') }, function () {
  test('Batu sees no commoner work, keeps the command focuses and leads his following’s host at war', async function ({ page }) {
    await beginStart(page, '1241', 'batu_1241');
    const live = await expectRecorded(page, ['start:1241:batu_1241', 'role:following_leader']);
    expectLeaderList(live, 'Batu');
    expect(live.roles).toEqual(['following_leader', 'free_commoner', 'landless_rank_holder']);
    for (const id of COURT) expect(listed(live), 'Batu lists no ' + id).not.toContain(id);
    const out = await page.evaluate(function () {
      const s = FB.state, rid = FB.mobile.headedFollowing(s), wars = FB.realmWars(s, rid);
      const snapshot = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const status = FB.focusStatus(s, 'lead_host'), inField = FB.followingInField(s, rid);
      const pure = snapshot === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
      const desc = FB.focusDescription(s, 'lead_host');
      // Keep your followers company stays hidden for a leader even with sworn followers.
      const meets = FB.riseFollowers.meets;
      let company;
      try {
        FB.riseFollowers.meets = function () { return true; };
        company = FB.focusStatus(s, 'lead_followers').shown;
      } finally { FB.riseFollowers.meets = meets; }
      const before = wars.map(function (w) { return w.led || 0; });
      FB.setFocus(s, 'lead_host');
      for (let day = 0; day < 90; day++) { FB.tickFocus(s); s.turn++; }
      return { shown:status.shown, can:status.can, inField:inField, pure:pure, desc:desc, company:company,
        wars:wars.length, before:before, led:wars.map(function (w) { return w.led; }), focus:s.player.focus,
        read:FB.followingHostReadiness(s, rid) };
    });
    expect(out.shown).toBe(true);
    expect(out.can).toBe(true);
    expect(out.inField).toBe(true);
    expect(out.pure).toBe(true);
    expect(out.desc).toBe('Command your men in the field. (steadies the host for the next field battle)');
    expect(out.company).toBe(false);
    expect(out.wars).toBe(3);
    expect(out.before).toEqual([0, 0, 0]);
    expect(out.focus).toBe('lead_host');
    expect(out.led).toEqual([90, 90, 90]);
    expect(out.read).toMatchObject({ wars:3, days:90 });
    expect(out.read.bonus).toBeCloseTo(0.1, 9);
  });

  test('Batu, having lost his following, gets the court list of his rank held without land back', async function ({ page }) {
    await beginStart(page, '1241', 'batu_1241');
    const out = await page.evaluate(function (source) {
      const read = new Function('return (' + source.read + ')')();
      const s = FB.state, p = s.player;
      const focus = p.focus;
      const lost = (new Function('return (' + source.lose + ')')())();
      const after = read();
      p.focusBack = null;
      FB.validateFocus(s);
      const meets = FB.riseFollowers.meets;
      let company;
      try {
        FB.riseFollowers.meets = function () { return true; };
        company = FB.focusStatus(s, 'lead_followers').shown;
      } finally { FB.riseFollowers.meets = meets; }
      return { focus:focus, lost:lost, after:after, validated:p.focus, company:company };
    }, { read:liveFocusLists.toString(), lose:loseFollowing.toString() });
    expect(out.focus).toBe('ride_columns');
    expect(out.lost.heads).toBeNull();
    expect(out.lost.leader).toBe(false);
    expect(out.lost.rank).toMatchObject({ tier:6 });
    expect(out.after.roles).toEqual(['free_commoner', 'landless_rank_holder']);
    const ids = listed(out.after);
    for (const id of COMMAND.concat(['lead_host', 'leader_devotion', 'camp_rest'])) expect(ids, 'no ' + id).not.toContain(id);
    for (const id of COMMONER) expect(ids, 'no ' + id).not.toContain(id);
    expect(ids).toEqual(expect.arrayContaining(COURT.concat(['pray', 'rest'])));
    expect(out.after.focuses.serve_lord).toEqual(RECORDED['start:451:aetius_451'].focuses.serve_lord);
    expect(out.after.defaultFocus).toBe('serve_lord');
    expect(out.validated).toBe('serve_lord');
    expect(out.company).toBe(true);
  });

  test('Koten keeps the command focuses without commoner work, and his guard leaves no host to lead', async function ({ page }) {
    await beginStart(page, '1241', 'koten_1241');
    const live = await expectRecorded(page, ['start:1241:koten_1241']);
    expectLeaderList(live, 'Koten');
    expect(listed(live)).not.toContain('lead_host');
    const facts = await page.evaluate(function () {
      const s = FB.state, rid = FB.mobile.headedFollowing(s);
      return { heads:!!rid, leader:FB.mobile.leader(s, rid), shown:FB.focusStatus(s, 'lead_host').shown };
    });
    expect(facts).toEqual({ heads:true, leader:null, shown:false });
  });

  test('Alexander sees the court list of a prince without Drill at arms or Stand garrison duty, and keeps the manor', async function ({ page }) {
    await beginStart(page, '1241', 'alexander_1241');
    const live = await expectRecorded(page, ['start:1241:alexander_1241']);
    expect(live.roles).toEqual(['court_figure', 'landless_rank_holder', 'unlanded_gentry']);
    expect(listed(live)).not.toContain('drill');
    expect(listed(live)).not.toContain('stand_guard');
    expect(listed(live)).toEqual(expect.arrayContaining(COURT.concat(['manage_manor'])));
    expect(live.defaultFocus).toBe('manage_manor');
  });
});

/* ---------- 451 ---------- */

describeSharedPage('leader lists at 451', { boot:bootDate('451') }, function () {
  test('Attila sees no commoner work and is not offered Lead the host while his coalition is at peace', async function ({ page }) {
    await beginStart(page, '451', 'attila_451');
    const live = await expectRecorded(page, ['start:451:attila_451']);
    expectLeaderList(live, 'Attila');
    expect(listed(live)).not.toContain('lead_host');
    const facts = await page.evaluate(function () {
      const s = FB.state, rid = FB.mobile.headedFollowing(s), read = FB.followingHostReadiness(s, rid);
      return { hosts:read.hosts > 0, wars:read.wars, inField:FB.followingInField(s, rid) };
    });
    expect(facts).toEqual({ hosts:true, wars:0, inField:false });
  });

  test('Aetius sees the court list without Drill at arms, Stand garrison duty or market', async function ({ page }) {
    await beginStart(page, '451', 'aetius_451');
    const live = await expectRecorded(page, ['start:451:aetius_451', 'role:court_figure']);
    expect(live.roles).toEqual(['court_figure', 'free_commoner', 'landless_rank_holder']);
    for (const id of COMMONER) expect(listed(live), 'Aetius lists no ' + id).not.toContain(id);
    expect(listed(live)).toEqual(expect.arrayContaining(COURT));
    expect(listed(live)).not.toContain('manage_manor');
    expect(live.defaultFocus).toBe('serve_lord');
  });
});

/* ---------- 476 and 1204 ---------- */

describeSharedPage('leader lists at 476', { boot:bootDate('476') }, function () {
  test('the 476 following leaders see no commoner work', async function ({ page }) {
    const starts = ['oghur_leader_476', 'pontic_leader_476', 'saragur_leader_476'];
    for (let i = 0; i < starts.length; i++) {
      if (i) await discardCampaign(page);
      await beginStart(page, '476', starts[i]);
      expectLeaderList(await expectRecorded(page, ['start:476:' + starts[i]]), starts[i]);
    }
  });

  test('a 476 leader without a rank who loses the following gets the ordinary freeholder list back', async function ({ page }) {
    await beginStart(page, '476', 'oghur_leader_476');
    const out = await page.evaluate(function (source) {
      const read = new Function('return (' + source.read + ')')();
      const s = FB.state, p = s.player;
      const focus = p.focus;
      const lost = (new Function('return (' + source.lose + ')')())();
      const after = read();
      p.focusBack = null;
      FB.validateFocus(s);
      return { focus:focus, lost:lost, after:after, validated:p.focus };
    }, { read:liveFocusLists.toString(), lose:loseFollowing.toString() });
    expect(out.focus).toBe('ride_columns');
    expect(out.lost).toMatchObject({ heads:null, leader:false, rank:null });
    expect(out.after.roles).toEqual(['free_commoner']);
    const ids = listed(out.after);
    for (const id of COMMAND.concat(['leader_devotion', 'camp_rest'])) expect(ids, 'no ' + id).not.toContain(id);
    expect(ids).toEqual(expect.arrayContaining(['market', 'militia', 'work_land', 'pray', 'rest']));
    const was = RECORDED['start:1066:farmer'].focuses;
    for (const id of ['market', 'militia', 'work_land']) expect(out.after.focuses[id].label, id).toBe(was[id].label);
    expect(out.after.defaultFocus).toBe('work_land');
    expect(out.validated).toBe('work_land');
  });
});

describeSharedPage('leader lists at 1204', { boot:bootDate('1204') }, function () {
  test('the Qipchaq following leader sees no commoner work', async function ({ page }) {
    await beginStart(page, '1204', 'qipchaq_leader_1204');
    expectLeaderList(await expectRecorded(page, ['start:1204:qipchaq_leader_1204']), 'Qipchaq leader');
  });
});

/* ---------- two imported fictional leaders ---------- */

test.describe('leader lists in JSON mods', function () {
  test.describe.configure({ mode:'parallel' });

  test('the shipped narrowing validates and malformed mods are refused without changes', async function ({ page }, info) {
    await openGame(page, info);
    const out = await page.evaluate(function (sources) {
      const before = JSON.stringify(FBDATA), sig = FB.mods.sig(), rng = FB.getRngState(), uid = FB.getUidCounter();
      function review(text, edit) {
        const mod = JSON.parse(text);
        if (edit) edit(mod);
        return FB.mods.validate(mod).join(' ');
      }
      const out = {
        shipped:FB.validateActionData(),
        defaults:FB.validateFocusDefaults(FBDATA.focusDefaults, FBDATA.focuses),
        records:['following_command', 'court_rank_service'].map(function (id) {
          return FBDATA.focusDefaults.find(function (row) { return row.id === id; }) || null;
        }),
        valid:[review(sources.market), review(sources.fields)],
        unknownRole:review(sources.market, function (mod) { mod.focuses[0].visibility.rolesNone = ['no_such_role']; }),
        unknownFocus:review(sources.fields, function (mod) { mod.focusDefaults[0].focus = 'no_such_focus'; }),
        nestedAnyOf:review(sources.fields, function (mod) {
          mod.focuses[0].visibility.anyOf[1].anyOf = [{ headsFollowing:'any' }];
        })
      };
      out.same = before === JSON.stringify(FBDATA) && sig === FB.mods.sig() &&
        rng === FB.getRngState() && uid === FB.getUidCounter();
      return out;
    }, { market:fixtureText('leader-lists-dune-market.json'), fields:fixtureText('leader-lists-glassroad-fields.json') });
    expect(out.shipped).toEqual([]);
    expect(out.defaults).toEqual([]);
    expect(out.records).toEqual([
      { id:'following_command', focus:'ride_columns', conditions:{ ageMin:16, rolesAny:['following_leader'] } },
      { id:'court_rank_service', focus:'serve_lord',
        conditions:{ ageMin:16, rolesAny:['landless_rank_holder'], notStation:'isGentle' } }
    ]);
    expect(out.valid).toEqual(['', '']);
    expect(out.unknownRole).toContain('rolesNone references unknown id no_such_role');
    expect(out.unknownFocus).toContain('names no focus');
    expect(out.nestedAnyOf).toContain('anyOf must not appear inside anyOf');
    expect(out.same).toBe(true);
  });

  test('an imported mod moves Haggle at market back into a fictional commander’s list', async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('expedition-command-dune.json'), fixtureText('leader-lists-dune-market.json')]);
    await page.waitForFunction(function () { return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks.dune_world; });
    await beginWithCode(page, 'LEADERLISTS-dune_world-dune_command_start-dune_well-f-Sela_Vey-standard');
    const out = await page.evaluate(liveFocusLists);
    expect(out.roles).toContain('following_leader');
    expect(out.roles).not.toContain('landless_rank_holder');
    expect(listed(out)).toEqual(expect.arrayContaining(['market'].concat(COMMAND)));
    expect(out.focuses.market).toMatchObject({ can:true, label:'⚖ Haggle at market' });
    expect(listed(out)).not.toContain('work_land');
    expect(out.defaultFocus).toBe('ride_columns');
  });

  test('an imported mod moves Work your land back into a fictional coalition leader’s list and makes it the default', async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('mobile-cohesion-glassroad.json'), fixtureText('leader-lists-glassroad-fields.json')]);
    await page.waitForFunction(function () { return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks.dune_world; });
    await beginWithCode(page, 'LEADERLISTS-dune_world-dune_leader_start-dune_well-f-Sela_Vey-standard');
    const out = await page.evaluate(function (source) {
      const live = new Function('return (' + source + ')')()();
      const s = FB.state;
      live.heads = FB.actionConditions.met(s, { headsFollowing:'coalition' });
      s.player.focus = null;
      s.player.focusBack = null;
      FB.validateFocus(s);
      live.focus = s.player.focus;
      return live;
    }, liveFocusLists.toString());
    expect(out.heads).toBe(true);
    expect(out.roles).toContain('following_leader');
    expect(listed(out)).toEqual(expect.arrayContaining(['work_land'].concat(COMMAND)));
    expect(out.focuses.work_land).toMatchObject({ can:true, label:'🌾 Work your land' });
    expect(listed(out)).not.toContain('market');
    expect(out.defaultFocus).toBe('work_land');
    expect(out.focus).toBe('work_land');
  });
});
