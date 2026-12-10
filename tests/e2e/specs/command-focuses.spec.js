'use strict';
/* Command focuses for leaders of a following.

   ride_columns, hold_council and hunt_with_guard are offered to every
   following_leader and run command routine operations: hostReadiness,
   memberSupport, superiorStanding and captainLoyalty. Their list records are
   tests/e2e/fixtures/action-lists/changes-FD21.json, checked here against the
   live Daily Focus list of each start that heads a following. A season of a
   focus is its own daily tick ninety times, the turn advancing with it; the
   rest of the daily loop is not under test. Two imported JSON mods add command
   focuses to two fictional followings: one commanded by a living superior
   without member support, one that tracks member support without a commission. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReviewStartRules } = require('../support/game/released-starts');
const { waitForUiRefresh } = require('../support/game/ui');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/actions.js', 'data/actions.js', 'data/action_roles.js', 'data/technology.js',
  'js/armies.js', 'js/mobile_confederations.js', 'js/mobile_columns.js', 'js/mobile_command.js',
  'js/mobile_guard.js', 'js/mods.js', 'js/ui_panels.js', 'js/station.js', 'js/main.js'
]);

const FIXTURES = path.join(__dirname, '..', 'fixtures');
const CHANGES = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'action-lists', 'changes-FD21.json'), 'utf8'));
const COMMAND = ['ride_columns', 'hold_council', 'hunt_with_guard'];
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];
function fixtureText(name) {
  return fs.readFileSync(path.join(FIXTURES, 'authoring', name), 'utf8');
}

/* ---------- in-page reads ---------- */

// The start code the action-lists parity spec uses for one start of the current world.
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
  if (!county) throw new Error('No allowed county for ' + input.scenario);
  const declared = special ? { culture:scenario.startCulture, religion:scenario.startReligion }
    : FB.provinceCommunities(county).find(function (c) {
      return c.culture === scenario.startCulture && c.religion === scenario.startReligion;
    });
  const family = scenario.familyPresets ? Object.keys(scenario.familyPresets)[0] : 'standard';
  const name = (scenario.characterName || 'Review').replace(/-/g, '').replace(/\s+/g, '_');
  const slot = FB.startSettlementIndex ? FB.startSettlementIndex(scenario, bookmark) : 0;
  if (slot < 0) throw new Error('No home site for ' + input.scenario);
  const code = 'COMMANDFOCUS-' + input.bookmark + '-' + row.id + '-' + county.id + '-' + (scenario.sex || 'm') + '-' + name;
  if (special || declared && (declared.culture !== county.culture || declared.religion !== county.religion)) {
    return code + '-' + family + '-' + slot + '-' + declared.culture + '.' + declared.religion;
  }
  if (slot > 0) return code + '-' + family + '-' + slot;
  return family === 'standard' ? code : code + '-' + family;
}

/* The listed focus ids and the action-lists records of the named focuses:
   label, can, reason and the seasonal preview rounded to nine decimals. */
function focusRecords(ids) {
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
  const listed = [], records = {};
  FB.listFocusChoices(s).forEach(function (status) {
    const focus = status.action;
    listed.push(focus.id);
    if (ids.indexOf(focus.id) < 0) return;
    records[focus.id] = { label:text(FB.focusLabel(s, focus)), can:!!status.can, reason:text(status.reason),
      preview:status.preview ? plain(JSON.parse(JSON.stringify(status.preview))) : null };
  });
  return { listed:listed.sort(), records:records };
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

/* The live command focus records of one begun start equal its
   changes-FD21.json records. A difference prints the live records. */
async function expectRecorded(page, keys) {
  const live = await page.evaluate(focusRecords, COMMAND);
  for (const key of keys) {
    const want = CHANGES.lists[key].focuses;
    if (JSON.stringify(sortKeys(live.records)) !== JSON.stringify(sortKeys(want))) {
      console.log('COMMAND_FOCUS_LIVE ' + JSON.stringify({ key:key, records:live.records }));
    }
    expect(live.records, key + ' command focus records').toEqual(want);
  }
  return live;
}
// A copy with object keys sorted, so the printed comparison ignores key order.
function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).sort().forEach(function (key) { out[key] = sortKeys(value[key]); });
    return out;
  }
  return value;
}

/* ---------- recorded lists and a season of each command effect ---------- */

describeSharedPage('command focuses at 1241', { boot:bootDate('1241') }, function () {
  test('Batu lists the three command focuses as recorded, and their details state which command effects apply', async function ({ page }) {
    await beginStart(page, '1241', 'batu_1241');
    const live = await expectRecorded(page, ['start:1241:batu_1241', 'role:following_leader']);
    expect(live.listed).toEqual(expect.arrayContaining(COMMAND));
    await page.evaluate(function () { FB.ui.showTab('actions'); FB.ui.refresh(); });
    await waitForUiRefresh(page);
    const council = page.locator('[data-focus-id="hold_council"]');
    const details = page.locator('[aria-controls="focus-details-hold_council"]');
    await expect(council).toContainText('⛺ Hold council with the commanders');
    await expect(page.locator('[data-focus-id="ride_columns"]')).toContainText('🐎 Ride among the columns and camps');
    await expect(page.locator('[data-focus-id="hunt_with_guard"]')).toContainText('🏹 Hunt and train with the guard');
    await details.evaluate(function (button) { button.click(); });
    await expect(details).toHaveAttribute('aria-expanded', 'true');
    for (const note of CHANGES.lists['start:1241:batu_1241'].focuses.hold_council.preview.notes) {
      await expect(page.locator('#focus-details-hold_council')).toContainText(note);
    }
  });

  test('Koten lists the command focuses while his guard suspends every command effect', async function ({ page }) {
    await beginStart(page, '1241', 'koten_1241');
    const live = await expectRecorded(page, ['start:1241:koten_1241']);
    expect(live.listed).toEqual(expect.arrayContaining(COMMAND));
    const facts = await page.evaluate(function () {
      const s = FB.state, rid = FB.mobile.headedFollowing(s);
      return { heads:!!rid, leader:FB.mobile.leader(s, rid), guarded:FB.characterGuarded(s, s.player.charId) };
    });
    expect(facts).toEqual({ heads:true, leader:null, guarded:true });
  });

  test('a season riding among the columns readies Batu’s hosts for battle on his following’s own wars', async function ({ page }) {
    await beginStart(page, '1241', 'batu_1241');
    const out = await page.evaluate(function () {
      const s = FB.state, rid = FB.mobile.headedFollowing(s), wars = FB.realmWars(s, rid);
      const host = s.armies.find(function (a) { return a.realm === rid && a.mobileFollowing && a.warId && a.men > 0; });
      const others = Object.keys(s.wars || {}).map(function (id) { return s.wars[id]; }).filter(function (w) {
        return wars.indexOf(w) < 0;
      });
      const otherLed = JSON.stringify(others.map(function (w) { return w.led || 0; }));
      // Reading readiness changes nothing.
      const snapshot = JSON.stringify(s), read = FB.followingHostReadiness(s, rid), pure = snapshot === JSON.stringify(s);
      const before = { led:wars.map(function (w) { return w.led || 0; }), power:FB.armyBattlePower(s, host), read:read };
      FB.setFocus(s, 'ride_columns');
      for (let day = 0; day < 90; day++) { FB.tickFocus(s); s.turn++; }
      return { focus:s.player.focus, pure:pure, wars:wars.length, before:before,
        led:wars.map(function (w) { return w.led; }), read:FB.followingHostReadiness(s, rid),
        ratio:FB.armyBattlePower(s, host) / before.power, others:JSON.stringify(others.map(function (w) { return w.led || 0; })) === otherLed,
        notes:FB.focusStatus(s, 'ride_columns').preview.notes };
    });
    expect(out.focus).toBe('ride_columns');
    expect(out.pure).toBe(true);
    expect(out.wars).toBe(3);
    expect(out.before.led).toEqual([0, 0, 0]);
    expect(out.before.read).toMatchObject({ wars:3, days:0, bonus:0, fullDays:90, fullBonus:0.1 });
    expect(out.before.read.hosts).toBeGreaterThan(0);
    expect(out.led).toEqual([90, 90, 90]);
    expect(out.read).toMatchObject({ wars:3, days:90, fullDays:90 });
    expect(out.read.bonus).toBeCloseTo(0.1, 9);
    expect(out.ratio).toBeCloseTo(1.1, 9);
    expect(out.others).toBe(true);
    expect(out.notes).toEqual(['Host readiness: each day at war adds to your hosts’ next field battle, up to +10% battle power after 90 days. Now: +10%.']);
  });

  test('a season of council raises each of Batu’s captains’ loyalty through three councils', async function ({ page }) {
    await beginStart(page, '1241', 'batu_1241');
    const out = await page.evaluate(function () {
      const s = FB.state, M = FB.mobile, rid = M.headedFollowing(s);
      const columns = M.row(s, rid).columns.entries.map(function (c) { return c.id; }).filter(function (id) {
        return !!M.captainLoyalty(s, rid, id);
      });
      const before = columns.map(function (id) { return M.captainLoyalty(s, rid, id).value; });
      FB.setFocus(s, 'hold_council');
      for (let day = 0; day < 90; day++) { FB.tickFocus(s); s.turn++; }
      return { focus:s.player.focus, before:before, council:M.councilSupportMembers(s, rid),
        after:columns.map(function (id) { return M.captainLoyalty(s, rid, id).value; }),
        reasons:columns.map(function (id) {
          return M.captainLoyalty(s, rid, id).reasons.filter(function (r) { return r.cause === 'command_focus'; });
        }) };
    });
    expect(out.focus).toBe('hold_council');
    expect(out.council).toBeNull();
    expect(out.before.length).toBeGreaterThan(0);
    out.before.forEach(function (value, i) {
      expect(out.after[i]).toBeCloseTo(Math.min(100, value + 6), 9);
      expect(out.reasons[i]).toEqual([{ cause:'command_focus', turn:29, amount:2 },
        { cause:'command_focus', turn:59, amount:2 }, { cause:'command_focus', turn:89, amount:2 }]);
    });
  });
});

describeSharedPage('command focuses at 451', { boot:bootDate('451') }, function () {
  test('Attila lists the command focuses and a season of council raises his members’ support', async function ({ page }) {
    await beginStart(page, '451', 'attila_451');
    await expectRecorded(page, ['start:451:attila_451']);
    const out = await page.evaluate(function () {
      const s = FB.state, M = FB.mobile, rid = M.headedFollowing(s), council = M.councilSupportMembers(s, rid);
      const support = function () {
        return M.row(s, rid).members.map(function (m) { return { id:m.id, council:council.indexOf(m.id) >= 0, support:m.support }; });
      };
      const before = support();
      FB.setFocus(s, 'hold_council');
      for (let day = 0; day < 90; day++) { FB.tickFocus(s); s.turn++; }
      return { focus:s.player.focus, before:before, after:support(),
        own:M.row(s, rid).members.filter(function (m) { return m.principal.id === s.player.charId; }).map(function (m) { return m.id; }) };
    });
    expect(out.focus).toBe('hold_council');
    expect(out.before.filter(function (m) { return m.council; }).length).toBeGreaterThan(0);
    out.before.forEach(function (m, i) {
      expect(out.after[i].id).toBe(m.id);
      if (m.council) expect(out.after[i].support).toBeCloseTo(Math.min(100, m.support + 6), 6);
      else expect(out.after[i].support).toBe(m.support);
      if (out.own.indexOf(m.id) >= 0) expect(m.council).toBe(false);
    });
  });
});

describeSharedPage('command focuses at 476', { boot:bootDate('476') }, function () {
  test('the 476 following leaders list the command focuses as recorded', async function ({ page }) {
    const starts = ['oghur_leader_476', 'pontic_leader_476', 'saragur_leader_476'];
    for (let i = 0; i < starts.length; i++) {
      if (i) await discardCampaign(page);
      await beginStart(page, '476', starts[i]);
      await expectRecorded(page, ['start:476:' + starts[i]]);
    }
  });
});

describeSharedPage('command focuses at 1204', { boot:bootDate('1204') }, function () {
  test('the Qipchaq following leader lists the command focuses as recorded', async function ({ page }) {
    await beginStart(page, '1204', 'qipchaq_leader_1204');
    await expectRecorded(page, ['start:1204:qipchaq_leader_1204']);
  });
});

/* ---------- validation and two imported fictional followings ---------- */

test.describe('command operations in JSON mods', function () {
  test.describe.configure({ mode:'parallel' });

  test('command operations validate purely, refuse bad records and carry technology reviews', async function ({ page }, info) {
    await openGame(page, info);
    const out = await page.evaluate(function (sources) {
      const before = JSON.stringify(FBDATA), sig = FB.mods.sig();
      function review(text, edit) {
        const mod = JSON.parse(text);
        if (edit) edit(mod);
        return FB.mods.validate(mod).join(' ');
      }
      const dune = sources.dune, glass = sources.glass;
      const out = {
        valid:[review(dune), review(glass)],
        shipped:FB.validateFocusRoutines(FBDATA.focusRoutines, FBDATA.focuses),
        kinds:['hostReadiness', 'memberSupport', 'superiorStanding', 'captainLoyalty'].filter(function (kind) {
          return FB.focusRoutineOperationKinds().indexOf(kind) >= 0;
        }),
        refused:{
          tooMuch:review(dune, function (mod) { mod.focusRoutines.dune_send_reports[0].amount = 101; }),
          noAmount:review(glass, function (mod) { delete mod.focusRoutines.glassroad_share_water[0].amount; }),
          readinessField:review(dune, function (mod) { mod.focusRoutines.dune_send_reports[1].amount = 3; }),
          textAmount:review(glass, function (mod) { mod.focusRoutines.glassroad_petition_patron[0].amount = '3'; }),
          unknownKind:review(dune, function (mod) { mod.focusRoutines.dune_hear_households[0].kind = 'commandMagic'; })
        },
        reviews:['command_focus_readiness', 'command_focus_council', 'command_focus_guard'].map(function (id) {
          const row = FBDATA.techImpactReviews.features[id];
          return row && row.mode;
        }),
        techErrors:FB.validateTechnologyData(true).filter(function (row) { return row.indexOf('command_focus') >= 0; })
      };
      out.same = before === JSON.stringify(FBDATA) && sig === FB.mods.sig();
      return out;
    }, { dune:fixtureText('command-focus-dune.json'), glass:fixtureText('command-focus-glassroad.json') });
    expect(out.valid).toEqual(['', '']);
    expect(out.shipped).toEqual([]);
    expect(out.kinds).toEqual(['hostReadiness', 'memberSupport', 'superiorStanding', 'captainLoyalty']);
    expect(out.refused.tooMuch).toContain('focusRoutines.dune_send_reports[0].amount is outside its numeric bounds.');
    expect(out.refused.noAmount).toContain('focusRoutines.glassroad_share_water[0].amount is outside its numeric bounds.');
    expect(out.refused.readinessField).toContain('focusRoutines.dune_send_reports[1].amount is unsupported.');
    expect(out.refused.textAmount).toContain('focusRoutines.glassroad_petition_patron[0].amount is outside its numeric bounds.');
    expect(out.refused.unknownKind).toContain('focusRoutines.dune_hear_households[0].kind is unknown.');
    expect(out.reviews).toEqual(['none', 'none', 'none']);
    expect(out.techErrors).toEqual([]);
    expect(out.same).toBe(true);
  });

  test('an imported command focus raises Standing with a commanded following’s superior, and a support focus stays hidden', async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('expedition-command-dune.json'), fixtureText('command-focus-dune.json')]);
    await page.waitForFunction(function () { return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks.dune_world; });
    await beginWithCode(page, 'COMMANDFOCUS-dune_world-dune_command_start-dune_well-f-Sela_Vey-standard');
    const out = await page.evaluate(function (focusRecordsSource) {
      const s = FB.state, M = FB.mobile, rid = M.headedFollowing(s), issuer = M.commandIssuer(s, rid);
      const superior = s.chars[issuer.characterId], target = { kind:'character', id:superior.id };
      const lists = new Function('return (' + focusRecordsSource + ')')()(['hold_council']);
      const before = FB.standingOf(s, target);
      const hidden = FB.focusStatus(s, 'dune_hear_households').shown;
      FB.setFocus(s, 'dune_send_reports');
      for (let day = 0; day < 90; day++) { FB.tickFocus(s); s.turn++; }
      return { commanded:M.leader(s, rid) === s.chars[s.player.charId], name:superior.name, listed:lists.listed,
        hidden:hidden, notes:lists.records.hold_council.preview.notes, focus:s.player.focus,
        gain:FB.standingOf(s, target) - before, council:M.councilSupportMembers(s, rid) };
    }, focusRecords.toString());
    expect(out.commanded).toBe(true);
    expect(out.listed).toEqual(expect.arrayContaining(COMMAND.concat(['dune_send_reports'])));
    expect(out.listed).not.toContain('dune_hear_households');
    expect(out.hidden).toBe(false);
    expect(out.council).toBeNull();
    expect(out.notes).toEqual(['Member support does not apply: your following does not track it.',
      'Standing with ' + out.name + ', who issued your commission: 4 per season',
      'Captains’ loyalty does not apply: no captain commands a column of your following.']);
    expect(out.focus).toBe('dune_send_reports');
    expect(out.gain).toBeCloseTo(8, 6);
  });

  test('an imported support focus raises member support in a fictional following that tracks it, and a superior focus stays hidden', async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('mobile-cohesion-glassroad.json'), fixtureText('command-focus-glassroad.json')]);
    await page.waitForFunction(function () { return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks.dune_world; });
    await beginWithCode(page, 'COMMANDFOCUS-dune_world-dune_leader_start-dune_well-f-Sela_Vey-standard');
    const out = await page.evaluate(function (focusRecordsSource) {
      const s = FB.state, M = FB.mobile, rid = M.headedFollowing(s), council = M.councilSupportMembers(s, rid);
      const lists = new Function('return (' + focusRecordsSource + ')')()(['hold_council']);
      const support = function () {
        return M.row(s, rid).members.map(function (m) { return { id:m.id, council:council.indexOf(m.id) >= 0, support:m.support }; });
      };
      const before = support();
      const hidden = FB.focusStatus(s, 'glassroad_petition_patron').shown;
      FB.setFocus(s, 'glassroad_share_water');
      for (let day = 0; day < 90; day++) { FB.tickFocus(s); s.turn++; }
      return { listed:lists.listed, hidden:hidden, notes:lists.records.hold_council.preview.notes,
        focus:s.player.focus, before:before, after:support(), commission:M.commandSnapshot(s, rid) };
    }, focusRecords.toString());
    expect(out.listed).toEqual(expect.arrayContaining(COMMAND.concat(['glassroad_share_water'])));
    expect(out.listed).not.toContain('glassroad_petition_patron');
    expect(out.hidden).toBe(false);
    expect(out.commission).toBeNull();
    expect(out.notes).toEqual(['Support of your following’s members: 6 per season',
      'Standing with a superior does not apply: no one commissioned your following.',
      'Captains’ loyalty does not apply: no captain commands a column of your following.']);
    expect(out.focus).toBe('glassroad_share_water');
    expect(out.before.filter(function (m) { return m.council; }).length).toBeGreaterThan(0);
    out.before.forEach(function (m, i) {
      expect(out.after[i].id).toBe(m.id);
      if (m.council) expect(out.after[i].support).toBeCloseTo(Math.min(100, m.support + 9), 6);
      else expect(out.after[i].support).toBe(m.support);
    });
  });
});
