'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReleasedStartRules, useReviewStartRules } = require('../support/game/released-starts');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, ['index.html', 'css/style.css', 'data/starts.js', 'data/starts_451.js',
  'data/starts_1241.js', 'data/bookmark_451.js', 'data/bookmark_451_governments.js', 'data/bookmark_1241.js',
  'data/bookmark_1241_operations.js', 'data/mobile_confederations.js', 'data/actions.js',
  'js/main.js', 'js/model.js', 'js/station.js', 'js/rise_paths.js', 'js/governments.js', 'js/messages.js',
  'js/i18n.js', 'js/mobile_confederations.js', 'js/mobile_command.js', 'js/actions.js', 'js/save.js',
  'js/save_v4.js', 'js/ui_misc.js', 'js/ui_mobile.js', 'js/ui_panels.js', 'js/ui_topbar.js', 'js/ui_modals.js',
  'js/starts.js']);

/* The head of a following without land is shown by that role. The household
   keeps its private rank, trade and purse, and the climb returns once the
   headship ends. */

test.describe.configure({ mode:'parallel' });

const TRADE = /\bSoldier\b|\bFarmer\b|Free herder|Next rank/;
const COMMAND = 'mongol_western_command_1241';

async function openDate(page, info, date) {
  await useReleasedStartRules(page);
  await openGame(page, info);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#bookmarklist [data-bookmark="' + date + '"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
}

// Begins a fixed-identity start after checking the role in its summary. The
// start's rank held without land is removed first, so these cases keep the
// head of a following who has no such rank (landless-rank.spec.js covers it).
async function beginFromCard(page, id, role) {
  await page.evaluate(function (sid) {
    delete FBDATA.startScenarios.find(function (sc) { return sc.id === sid; }).landlessRank;
  }, id);
  await page.locator('#scenariolist [data-scenario="' + id + '"]').click();
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await expect(page.locator('#cg-fixed [data-start-role]')).toHaveText(role);
  expect(await page.locator('#cg-fixed').textContent()).not.toMatch(TRADE);
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () { FB.game.setPaused(true); });
}

// The text of the top bar, Self and every Deeds section, all opened.
async function screens(page) {
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.refresh(); });
  await page.locator('[data-tab="char"]').click();
  await page.locator('[data-tab="actions"]').click();
  const closed = page.locator('#tab-actions [data-action-group][aria-expanded="false"]');
  for (let i = 0; i < 40 && await closed.count(); i++) await closed.first().click();
  return page.evaluate(function () {
    function text(id) { return document.getElementById(id).textContent; }
    const deeds = document.getElementById('tab-actions');
    return { top:text('tb-title'), self:text('tab-char'), deeds:text('tab-actions'),
      climb:deeds.querySelectorAll('[data-climb-entry]').length,
      seek:deeds.querySelectorAll('[data-action-id="seek_station"]').length };
  });
}

// The opening news as the Chronicle renders it.
function openingNews() {
  const s = FB.state;
  return (s.news || []).concat(FB.chronicleEntries(s)).map(function (entry) {
    return FB.newsText(entry, s);
  }).filter(function (text) { return text.indexOf('The chronicle of') >= 0; });
}

// Shows a leader's role and no trade, climb or next rank anywhere.
async function expectLeader(page, role) {
  const seen = await screens(page);
  expect(seen.top).toContain(role);
  for (const where of ['top', 'self', 'deeds']) expect(seen[where], where).not.toMatch(TRADE);
  expect([seen.climb, seen.seek]).toEqual([0, 0]);
  const news = await page.evaluate(openingNews);
  expect(news.length).toBeGreaterThan(0);
  for (const line of news) expect(line).not.toMatch(/[{}]/);
  return news;
}

test('Batu is shown as commander and his household climb waits for land', async function ({ page }, info) {
  await openDate(page, info, '1241');
  await beginFromCard(page, 'batu_1241', 'Commander of Western Mongol command');
  const facts = await page.evaluate(function (rid) {
    const s = FB.state, p = s.player, before = JSON.stringify(s), rng = FB.getRngState();
    const out = { headed:FB.mobile.headedFollowing(s), role:FB.mobile.leaderRole(s), title:FB.styledTitle(s),
      climbing:FB.risePaths.climbing(s), shown:FB.risePaths.climbShown(s), seek:FB.instantStatus(s, 'seek_station').shown,
      kept:[p.tier, p.profession, p.gold], peak:FB.renderTitleSnapshot(s.peakTitleData) === FB.householdTitle(s),
      start:FB.mobile.startRole(FBDATA.startScenarios.find(function (sc) { return sc.id === 'batu_1241'; }),
        FB.campaignBookmark(s)) };
    out.pure = before === JSON.stringify(s) && rng === FB.getRngState();
    out.realm = rid;
    return out;
  }, COMMAND);
  expect(facts).toEqual({ headed:COMMAND, role:{ realmId:COMMAND, kind:'commander', name:'Western Mongol command' },
    title:'Commander of Western Mongol command', climbing:true, shown:false, seek:false, kept:[1, 'soldier', 20],
    peak:true, start:{ realmId:COMMAND, kind:'commander', name:'Western Mongol command' }, pure:true, realm:COMMAND });
  const news = await expectLeader(page, 'Commander of Western Mongol command');
  expect(news[0]).toContain('The chronicle of Batu begins in');

  // The character sheet names the role in place of the station.
  await page.evaluate(function () { FB.ui.showCharModal(FB.state.player.charId); });
  await expect(page.locator('#gm-body [data-leader-role="commander"]')).toHaveText('Commander of Western Mongol command');

  // Station & home names the private rank and opens the command sheet; Back returns.
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.refresh(); });
  await page.locator('[data-tab="char"]').click();
  await page.locator('#self-rank-details').click();
  const household = await page.evaluate(function () { return FB.householdTitle(FB.state); });
  await expect(page.locator('#gm-body [data-leader-household="commander"]')).toContainText(household);
  await expect(page.locator('#gm-body [data-leader-household="commander"]')).toContainText('household purse');
  await expect(page.locator('#gm-body [data-leader-rise]')).toContainText('winning land or being granted it');
  await page.locator('#rank-leader-command').click();
  await expect(page.locator('#gm-body [data-mobile-overview]')).toBeVisible();
  await page.locator('#genmodal [data-modal-nav="back"]').click();
  await expect(page.locator('#rank-leader-command')).toBeVisible();
});

test('Batu at phone and desktop size keeps the role and its details inside the screen', async function ({ page }, info) {
  await openDate(page, info, '1241');
  await beginFromCard(page, 'batu_1241', 'Commander of Western Mongol command');
  for (const size of [{ width:390, height:844 }, { width:1280, height:800 }]) {
    await page.setViewportSize(size);
    // A phone shows the Self panel behind its own tab bar; open the sheet the rank link opens.
    expect(await page.evaluate(function () {
      FB.ui.closeModal(); FB.ui.refresh();
      const rank = document.getElementById('self-rank-details').textContent;
      FB.ui.showRankDetails();
      return rank;
    }), String(size.width)).toBe('Commander of Western Mongol command');
    const link = page.locator('#rank-leader-command');
    await expect(link).toBeVisible();
    const fit = await page.evaluate(function () {
      const body = document.getElementById('gm-body'), button = document.getElementById('rank-leader-command');
      return { body:body.scrollWidth - body.clientWidth, page:document.documentElement.scrollWidth - window.innerWidth,
        target:button.getBoundingClientRect().height >= 44 };
    });
    expect(fit.body, String(size.width)).toBeLessThanOrEqual(0);
    expect(fit.page, String(size.width)).toBeLessThanOrEqual(0);
    expect(fit.target, String(size.width)).toBe(true);
  }
});

test('the climb and the trade return when Batu no longer heads the command, across saves', async function ({ page }, info) {
  await openDate(page, info, '1241');
  await beginFromCard(page, 'batu_1241', 'Commander of Western Mongol command');
  const staged = await page.evaluate(function (rid) {
    const s = FB.state, p = s.player, M = FB.mobile, row = M.row(s, rid);
    function read(state) {
      return { headed:M.headedFollowing(state), role:!!M.leaderRole(state), shown:FB.risePaths.climbShown(state),
        trade:FB.styledTitle(state) === FB.householdTitle(state) };
    }
    // Another principal of the same command, and an outsider, keep their climb.
    function as(charId) { return read(Object.assign({}, s, { player:Object.assign({}, p, { charId:charId }) })); }
    const others = { subordinate:as(FB.bookmarkActor(s, 'subutai_1241').id) };
    // An ordinary Mongol soldier household: the same person once the command is over.
    const status = row.status;
    row.status = 'settled';
    others.household = read(s);
    others.householdLeader = M.landlessLeader(s);
    row.status = status;
    // Custody keeps the headship.
    const guarded = FB.characterGuarded;
    FB.characterGuarded = function (state, cid) { return cid === p.charId || guarded.apply(FB, arguments); };
    others.guarded = read(s);
    FB.characterGuarded = guarded;
    window.__leadSave = FB.save.serialize();
    // Losing the headship: the command falls vacant and Batu stays one of its principals.
    FB.advanceRealmSuccession(s, rid, { cause:'death' });
    others.lost = read(s);
    others.principal = M.landlessLeader(s);
    others.valid = M.validate(s);
    others.kept = [p.tier, p.profession, p.gold];
    window.__lostSave = FB.save.serialize();
    return others;
  }, COMMAND);
  const climbing = { headed:null, role:false, shown:true, trade:true };
  expect(staged).toEqual({ subordinate:climbing, household:climbing, householdLeader:false,
    guarded:{ headed:COMMAND, role:true, shown:false, trade:false }, lost:climbing, principal:true, valid:true,
    kept:[1, 'soldier', 20] });

  // The lost headship shows the trade, the climb, its next rank and the elevation deed again.
  let seen = await screens(page);
  const household = await page.evaluate(function () { return FB.householdTitle(FB.state); });
  expect(seen.top).toContain(household);
  expect(seen.top).not.toContain('Commander of');
  expect(seen.climb).toBe(1);
  expect(seen.seek).toBe(1);
  expect(seen.deeds).toContain('Next rank');

  // A save from each side restores the same case.
  const restored = await page.evaluate(function (rid) {
    function read() {
      const s = FB.state;
      return { headed:FB.mobile.headedFollowing(s), shown:FB.risePaths.climbShown(s), title:FB.styledTitle(s),
        kept:[s.player.tier, s.player.profession, s.player.gold] };
    }
    FB.save.restore(JSON.parse(window.__leadSave));
    const lead = read();
    FB.save.restore(JSON.parse(window.__lostSave));
    return { lead:lead, lost:read(), household:FB.householdTitle(FB.state), realm:rid };
  }, COMMAND);
  expect(restored.lead).toEqual({ headed:COMMAND, shown:false, title:'Commander of Western Mongol command',
    kept:[1, 'soldier', 20] });
  expect(restored.lost).toEqual({ headed:null, shown:true, title:restored.household, kept:[1, 'soldier', 20] });
  await page.evaluate(function () { FB.game.setPaused(true); });
  seen = await screens(page);
  expect(seen.top).toContain(restored.household);
  expect(seen.climb).toBe(1);
  await page.evaluate(function () { FB.save.restore(JSON.parse(window.__leadSave)); FB.game.setPaused(true); });
  await expectLeader(page, 'Commander of Western Mongol command');
});

test('Koten under guard is shown as the leader of his following', async function ({ page }, info) {
  await openDate(page, info, '1241');
  await beginFromCard(page, 'koten_1241', 'Leader of Koten’s following');
  const facts = await page.evaluate(function () {
    const s = FB.state, role = FB.mobile.leaderRole(s);
    return { guarded:FB.characterGuarded(s, s.player.charId), kind:role && role.kind, shown:FB.risePaths.climbShown(s),
      kept:[s.player.tier, s.player.profession] };
  });
  expect(facts).toEqual({ guarded:true, kind:'leader', shown:false, kept:[1, 'soldier'] });
  const news = await expectLeader(page, 'Leader of Koten’s following');
  expect(news[0]).toContain('The chronicle of Koten begins in');
});

// The summary and the pure reads; the next case begins his game.
test('Attila’s start summary names him leader of the coalition', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function () { FBDATA.bookmarks['451'].hidden = false; FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill('CAMP-451-attila_451-sirmium-m-Attila-standard-0-hunnic_451.hunnic_court_practices_451');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await expect(page.locator('#cg-fixed [data-start-role="leader"]')).toHaveText('Leader of Hunnic Coalition');
  expect(await page.locator('#cg-fixed').textContent()).not.toMatch(TRADE);
  expect(await page.evaluate(function () {
    const sc = FBDATA.startScenarios.find(function (row) { return row.id === 'attila_451'; });
    const before = JSON.stringify(FBDATA), head = FB.mobile.startRole(sc, FB.activeBookmark);
    // The same start as a principal who is not the head names no role.
    const member = FB.mobile.startRole(Object.assign({}, sc, { mobilePrincipal:{ realmId:sc.mobilePrincipal.realmId,
      memberId:'gothic_contingent' } }), FB.activeBookmark);
    return { head:head && FB.mobile.roleText(head), member:member, pure:before === JSON.stringify(FBDATA),
      kept:[sc.tier, sc.profession] };
  })).toEqual({ head:'Leader of Hunnic Coalition', member:null, pure:true, kept:[1, 'farmer'] });
  // A start without a family name uses a whole sentence of its own, readable
  // before any campaign registers the original key.
  expect(await page.evaluate(function () {
    return FB.renderMessage(FB.message('news.life.chronicle_begins_named', { name:'Ada', province:'Sirmium', year:451 }));
  })).toBe('📖 The chronicle of Ada begins in Sirmium, 451 AD.');
});

test('Attila is shown as the leader of the coalition in his begun game', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function () { FBDATA.bookmarks['451'].hidden = false; FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#bookmarklist [data-bookmark="451"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
  await beginFromCard(page, 'attila_451', 'Leader of Hunnic Coalition');
  const facts = await page.evaluate(function () {
    const s = FB.state, before = JSON.stringify(s), rng = FB.getRngState();
    const out = { start:s.start.scenarioId, role:FB.mobile.leaderRole(s), headed:FB.mobile.headedFollowing(s),
      shown:FB.risePaths.climbShown(s), kept:[s.player.tier, s.player.profession] };
    out.pure = before === JSON.stringify(s) && rng === FB.getRngState();
    return out;
  });
  expect(facts).toEqual({ start:'attila_451', role:{ realmId:'hunnic_coalition_451', kind:'leader', name:'Hunnic Coalition' },
    headed:'hunnic_coalition_451', shown:false, kept:[1, 'farmer'], pure:true });
  const news = await expectLeader(page, 'Leader of Hunnic Coalition');
  expect(news[0]).toContain('The chronicle of Attila begins in');
});
