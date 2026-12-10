'use strict';
const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReleasedStartRules, useReviewStartRules } = require('../support/game/released-starts');
const { startHistoricalGame } = require('../support/game/historical-start');
const { startParityGame } = require('../support/game/parity');
const { openGameWithMods } = require('../support/game/stored-mod');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, ['index.html', 'css/style.css', 'data/starts_1241.js', 'data/starts_451.js',
  'data/starts_alexander_1241.js', 'data/bookmark_1241.js', 'data/bookmark_451.js', 'data/eras.js',
  'data/government_ladders.js', 'data/lexicons.js', 'data/mobile_confederations.js', 'js/station.js', 'js/model.js',
  'js/starts.js', 'js/main.js', 'js/mods.js', 'js/save.js', 'js/save_v4.js', 'js/rise_paths.js', 'js/actions.js',
  'js/agency.js', 'js/events.js', 'js/economy.js', 'js/world.js', 'js/lexicon.js', 'js/i18n.js', 'js/governments.js',
  'js/mobile_confederations.js', 'js/mobile_command.js', 'js/ui_misc.js', 'js/ui_panels.js', 'js/ui_topbar.js',
  'js/ui_modals.js']);

/* A known person may hold a rank without land: a khan or king of a
   following, a court office or a prince without his city. The rank names the
   person on every screen and counts for standing, marriage and courts. It
   brings no land or powers, never lapses and is the person's for life. */

test.describe.configure({ mode:'parallel' });

const TRADE = /\bSoldier\b|\bFarmer\b|Free herder|Next rank/;
const COMMAND = 'mongol_western_command_1241';
const BATU = 'CAMP-1241-batu_1241-volodymyr-m-Batu-standard-0-mongol_1241.tengri';
const HARBOR = 'GUARDEDPERSON-harbor_world-harbor_guarded_principal-harbor_ridge-f-Lena_Reed-standard';
const GLASSROAD = 'GLASSROAD-dune_world-dune_leader_start-dune_well-f-Sela_Vey-standard';

function fixture(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/' + name + '.json'), 'utf8');
}

async function openDate(page, info, date) {
  await useReleasedStartRules(page);
  await openGame(page, info);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#bookmarklist [data-bookmark="' + date + '"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
}

// The start card and summary name the rank, and the role under it, never a trade.
async function beginFromCard(page, id, rank, role) {
  const card = page.locator('#scenariolist [data-scenario="' + id + '"]');
  await expect(card.locator('[data-start-rank]')).toHaveText('Rank: ' + rank);
  await card.click();
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await expect(page.locator('#cg-fixed [data-start-rank]')).toHaveText(rank);
  if (role) await expect(page.locator('#cg-fixed [data-start-role]')).toHaveText(role);
  else await expect(page.locator('#cg-fixed [data-start-role]')).toHaveCount(0);
  expect(await page.locator('#cg-fixed').textContent()).not.toMatch(TRADE);
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () { FB.game.setPaused(true); });
}

// Begins a start of an imported world by its code; returns the summary's rank.
async function beginCode(page, code) {
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showScreen('title'); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await expect(page.locator('#cg-fixed [data-start-rank]')).toHaveCount(1);
  const rank = await page.locator('#cg-fixed [data-start-rank]').textContent();
  await page.evaluate(function () { FB.game.start(); FB.game.setPaused(true); });
  return rank;
}

async function beginBatu(page, info) {
  await startHistoricalGame(page, info, { bookmark:'1241', code:BATU });
  await page.evaluate(function () { FB.game.setPaused(true); });
}

// What the rank is and gives, read without changing the game. "higher"
// compares the standing with the same state without the saved rank.
function rankFacts() {
  const s = FB.state, p = s.player, before = JSON.stringify(s), rng = FB.getRngState();
  const bare = Object.assign({}, s, { player:Object.assign({}, p) });
  delete bare.player.landlessRank;
  const out = { rank:FB.station.personalRank(s), saved:p.landlessRank ? Object.assign({}, p.landlessRank) : null,
    title:FB.householdTitle(s), styled:FB.styledTitle(s), peak:FB.renderTitleSnapshot(s.peakTitleData),
    kept:[p.tier, p.profession], station:FB.playerStation(s), higher:FB.playerStation(s) > FB.playerStation(bare),
    powers:[FB.station.isLanded(p, s), FB.station.mayHoldCouncil(p, s), FB.station.sitsInEstates(p, s),
      FB.station.rulesRealm(p, s), !!(s.realms.player && s.realms.player.alive), FB.playerVassals(s).length],
    climb:FB.risePaths.climbShown(s), deeds:['seek_station', 'declare_manor', 'petition_barony'].map(function (id) {
      return FB.instantStatus(s, id).shown;
    }), dynastic:FB.station.mayArrangeDynasticMarriage(FB.station.personalSubject(s), s),
    headed:FB.mobile.headedFollowing(s) || null, charId:p.charId };
  out.pure = before === JSON.stringify(s) && rng === FB.getRngState();
  return out;
}

// The household's costs do not come from the rank, and its purse lasts the
// first season without any choice.
function purseFacts() {
  const s = FB.state, bare = Object.assign({}, s, { player:Object.assign({}, s.player) });
  delete bare.player.landlessRank;
  function costs(state) {
    return [FB.householdUpkeep(state), FB.householdStandardsUpkeep(state), FB.reliableGoldIncome(state)];
  }
  const own = costs(s);
  return { same:JSON.stringify(own) === JSON.stringify(costs(bare)), lasts:s.player.gold + own[2] >= 0 };
}

// A royal court and a royal person out of reach without the rank, and their
// reach with it: the same gate a courtship asks.
function courtFacts() {
  const s = FB.state, before = JSON.stringify(s), rng = FB.getRngState();
  const bare = Object.assign({}, s, { player:Object.assign({}, s.player) });
  delete bare.player.landlessRank;
  function blocked(target) { return !FB.rankAccessStatus(bare, target).ready; }
  const own = FB.mobile.headedFollowing(s);
  const realm = Object.keys(s.realms).map(function (id) { return { kind:'realm', id:id }; }).find(function (target) {
    const r = s.realms[target.id];
    return target.id !== 'player' && target.id !== own && r && r.alive && FB.realmRank.isRoyal(r, s) && blocked(target);
  });
  const person = Object.keys(s.chars).map(function (id) { return { kind:'character', id:id }; }).find(function (target) {
    const c = s.chars[target.id];
    return c && !c.dead && target.id !== s.player.charId && FB.stationOf(c) >= 4 && blocked(target);
  });
  function reach(target) {
    const access = target ? FB.rankAccessStatus(s, target) : null;
    return access ? [access.ready, access.mode] : null;
  }
  const out = { realm:reach(realm), person:reach(person) };
  out.pure = before === JSON.stringify(s) && rng === FB.getRngState();
  return out;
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
    const role = document.querySelector('#tab-char [data-leader-role-line]');
    return { top:text('tb-title'), self:text('tab-char'), deeds:text('tab-actions'), role:role ? role.textContent : null,
      climb:deeds.querySelectorAll('[data-climb-entry]').length,
      seek:deeds.querySelectorAll('[data-action-id="seek_station"]').length };
  });
}

// The rank names the person, with any role under it, and no trade or climb shows.
async function expectRank(page, title, role) {
  const seen = await screens(page);
  expect(seen.top).toContain(title);
  expect(seen.self).toContain(title);
  for (const where of ['top', 'self']) expect(seen[where], where).not.toMatch(TRADE);
  expect(seen.deeds).not.toContain('Next rank');
  expect([seen.climb, seen.seek, seen.role]).toEqual([0, 0, role]);
}

const NO_POWERS = [false, false, false, false, false, 0];

test('Batu begins as Khan with no land or powers, and courts and royal matches are in reach', async function ({ page }, info) {
  await openDate(page, info, '1241');
  await beginFromCard(page, 'batu_1241', 'Khan', 'Commander of Western Mongol command');
  const facts = await page.evaluate(rankFacts);
  expect(facts).toEqual({ rank:{ tier:6, realmId:COMMAND },
    saved:{ version:1, tier:6, charId:facts.charId, realmId:COMMAND }, title:'Khan', styled:'Khan', peak:'Khan',
    kept:[1, 'soldier'], station:4, higher:true, powers:NO_POWERS, climb:false, deeds:[false, false, false],
    dynastic:true, headed:COMMAND, charId:facts.charId, pure:true });
  expect(await page.evaluate(purseFacts)).toEqual({ same:true, lasts:true });
  expect(await page.evaluate(courtFacts)).toEqual({ realm:[true, 'direct'], person:[true, 'direct'], pure:true });
  await expectRank(page, 'Khan', 'Commander of Western Mongol command');

  // The character sheet names the rank, with the command as its second line.
  await page.evaluate(function () { FB.ui.showCharModal(FB.state.player.charId); });
  await expect(page.locator('#gm-body [data-personal-rank]')).toHaveText('Khan');
  await expect(page.locator('#gm-body [data-leader-role="commander"]')).toHaveText('Commander of Western Mongol command');

  // Station & home: the rank is his own and brings no powers; the purse stays separate.
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.refresh(); });
  await page.locator('[data-tab="char"]').click();
  await page.locator('#self-rank-details').click();
  await expect(page.locator('#gm-body [data-personal-rank-note]')).toContainText('Khan is your own rank for life.');
  await expect(page.locator('#gm-body [data-leader-household="commander"]')).toContainText('household purse');
  await expect(page.locator('#rank-leader-command')).toBeVisible();

  // The dynastic match finder opens for him.
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showMatchChoices(); });
  await expect(page.locator('#match-dynastic')).toBeVisible();
  await page.locator('#match-dynastic').click();
  await expect(page.locator('#finder-subject')).toBeVisible();
});

test('Koten begins as Khan and leader of his following', async function ({ page }, info) {
  await openDate(page, info, '1241');
  await beginFromCard(page, 'koten_1241', 'Khan', 'Leader of Koten’s following');
  const facts = await page.evaluate(rankFacts);
  expect(facts).toEqual({ rank:{ tier:6, realmId:'koten_following_1241' },
    saved:{ version:1, tier:6, charId:facts.charId, realmId:'koten_following_1241' }, title:'Khan', styled:'Khan',
    peak:'Khan', kept:[1, 'soldier'], station:4, higher:true, powers:NO_POWERS, climb:false,
    deeds:[false, false, false], dynastic:true, headed:'koten_following_1241', charId:facts.charId, pure:true });
  expect(await page.evaluate(purseFacts)).toEqual({ same:true, lasts:true });
  await expectRank(page, 'Khan', 'Leader of Koten’s following');
});

test('Alexander begins as Prince, and the rank ends with him when no following carries it', async function ({ page }, info) {
  await openDate(page, info, '1241');
  await beginFromCard(page, 'alexander_1241', 'Prince', null);
  const facts = await page.evaluate(rankFacts);
  expect(facts).toEqual({ rank:{ tier:5, realmId:null }, saved:{ version:1, tier:5, charId:facts.charId, realmId:null },
    title:'Prince', styled:'Prince', peak:'Prince', kept:[2, 'soldier'], station:4, higher:true, powers:NO_POWERS,
    climb:false, deeds:[false, false, false], dynastic:true, headed:null, charId:facts.charId, pure:true });
  expect(await page.evaluate(purseFacts)).toEqual({ same:true, lasts:true });
  await expectRank(page, 'Prince', null);

  // A staged son: the succession review says the rank ends with its holder.
  const outlook = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId];
    const child = FB.makeCharacter(s, { name:'Later household member', sex:'m', born:s.date.year - 16,
      culture:me.culture, religion:me.religion, station:1 });
    child.fatherId = me.id;
    (me.childrenIds = me.childrenIds || []).push(child.id);
    window.__heirId = child.id;
    return FB.heirOutlook(s, child);
  });
  expect(outlook).toEqual({ from:5, tier:2, why:'personal_rank', realmId:null });
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showHeirPick(); });
  await expect(page.locator('#gm-body')).toContainText('Prince is the holder’s own rank and ends with them. The heir is landless gentry.');

  const after = await page.evaluate(function () {
    FB.ui.closeModal();
    FB.game.die('A bounded succession fixture.');
    FB.game.succeedTo(window.__heirId);
    function read() {
      const s = FB.state, p = s.player;
      return { heir:p.charId === window.__heirId, saved:Object.prototype.hasOwnProperty.call(p, 'landlessRank'),
        rank:FB.station.personalRank(s), tier:p.tier, gentry:FB.station.isGentry(p, s),
        own:!FB.titleSnapshot(s).scenarioTitle, title:FB.householdTitle(s) };
    }
    const live = read();
    FB.save.restore(JSON.parse(FB.save.serialize()));
    return { live:live, restored:read() };
  });
  expect(after.live).toEqual({ heir:true, saved:false, rank:null, tier:2, gentry:true, own:true, title:after.live.title });
  expect(after.live.title).not.toBe('Prince');
  expect(after.restored).toEqual(after.live);
});

test('the 451 start cards name Attila King and Aetius Patrician, and Attila’s summary keeps the coalition', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function () { FBDATA.bookmarks['451'].hidden = false; FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#bookmarklist [data-bookmark="451"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
  await expect(page.locator('#scenariolist [data-scenario="attila_451"] [data-start-rank]')).toHaveText('Rank: King');
  await expect(page.locator('#scenariolist [data-scenario="aetius_451"] [data-start-rank]')).toHaveText('Rank: Patrician');
  // Ordinary starts of the same date name no rank of their own.
  await expect(page.locator('#scenariolist [data-scenario="federate_soldier_451"] [data-start-rank]')).toHaveCount(0);
  expect(await page.evaluate(function () {
    const before = JSON.stringify(FBDATA);
    const titles = ['attila_451', 'aetius_451', 'federate_soldier_451'].map(function (id) {
      return FB.startLandlessRankTitle(FBDATA.startScenarios.find(function (sc) { return sc.id === id; }));
    });
    return { titles:titles, pure:before === JSON.stringify(FBDATA) };
  })).toEqual({ titles:['King', 'Patrician', ''], pure:true });

  /* Attila's summary names the rank with the coalition under it. The next
     case begins his game. */
  await page.locator('#scenariolist [data-scenario="attila_451"]').click();
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await expect(page.locator('#cg-fixed [data-start-rank]')).toHaveText('King');
  await expect(page.locator('#cg-fixed [data-start-role="leader"]')).toHaveText('Leader of Hunnic Coalition');
  expect(await page.locator('#cg-fixed').textContent()).not.toMatch(TRADE);
});

test('Attila begins as King and leader of the coalition', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function () { FBDATA.bookmarks['451'].hidden = false; FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#bookmarklist [data-bookmark="451"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
  await beginFromCard(page, 'attila_451', 'King', 'Leader of Hunnic Coalition');
  const facts = await page.evaluate(rankFacts);
  expect(facts).toEqual({ rank:{ tier:6, realmId:'hunnic_coalition_451' },
    saved:{ version:1, tier:6, charId:facts.charId, realmId:'hunnic_coalition_451' }, title:'King', styled:'King',
    peak:'King', kept:[1, 'farmer'], station:4, higher:true, powers:NO_POWERS, climb:false,
    deeds:[false, false, false], dynastic:true, headed:'hunnic_coalition_451', charId:facts.charId, pure:true });
  expect(await page.evaluate(purseFacts)).toEqual({ same:true, lasts:true });
  await expectRank(page, 'King', 'Leader of Hunnic Coalition');
});

test('Aetius begins as Patrician, an office held without land', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'451', scenario:'aetius_451', declaredOpening:true });
  const facts = await page.evaluate(rankFacts);
  expect(facts).toEqual({ rank:{ tier:5, realmId:null }, saved:{ version:1, tier:5, charId:facts.charId, realmId:null },
    title:'Patrician', styled:'Patrician', peak:'Patrician', kept:[1, 'soldier'], station:4, higher:true,
    powers:NO_POWERS, climb:false, deeds:[false, false, false], dynastic:true, headed:null, charId:facts.charId,
    pure:true });
  expect(await page.evaluate(purseFacts)).toEqual({ same:true, lasts:true });
  await expectRank(page, 'Patrician', null);
});

test('Batu’s rank never lapses, outlasts the command and survives saves; an older save is unchanged', async function ({ page }, info) {
  await beginBatu(page, info);
  const result = await page.evaluate(function (rid) {
    const text = FB.save.serialize(), B = FBDATA.balance;
    function read() {
      const s = FB.state;
      return { rank:FB.station.personalRank(s), title:FB.styledTitle(s), station:FB.playerStation(s),
        climb:FB.risePaths.climbShown(s), seek:FB.instantStatus(s, 'seek_station').shown, tier:s.player.tier };
    }
    // A save from before the field: the same game, read as before.
    const older = JSON.parse(text);
    delete older.state.player.landlessRank;
    FB.save.restore(older);
    const pre = read();
    pre.saved = Object.prototype.hasOwnProperty.call(FB.state.player, 'landlessRank');

    // A malformed record is refused before anything changes.
    FB.save.restore(JSON.parse(text));
    const live = FB.state, kept = JSON.stringify(live), rng = FB.getRngState();
    const refused = [
      function (r) { r.extra = 1; }, function (r) { r.version = 2; }, function (r) { r.tier = 2; },
      function (r) { r.charId = ''; }, function (r) { r.realmId = 7; }
    ].map(function (change) {
      const bad = JSON.parse(text);
      change(bad.state.player.landlessRank);
      try { FB.save.restore(bad); return 'accepted'; } catch (error) { return /landlessRank/.test(error.message); }
    });
    const untouched = FB.state === live && JSON.stringify(FB.state) === kept && FB.getRngState() === rng;

    // Past the warning and the demotion windows of a hollow crown.
    const s = FB.state, p = s.player;
    FB.checkTierPromotions(s);
    [(B.titleLapseWarnDays || 180) + 1, (B.titleLapseDemoteDays || 540) + 1].forEach(function (days) {
      const turn = s.turn + days;
      s.date = FB.dateAtTurn(s, turn);
      s.turn = turn;
      FB.checkTierPromotions(s);
    });
    const lapse = read();
    lapse.stamped = p.titleLapse !== undefined;
    lapse.hollow = (s.eventQueue || []).some(function (item) { return item.id === 'hc_hollow_crown'; });
    lapse.lapsed = JSON.stringify(s.news || []).indexOf('title_lapsed') >= 0;

    // The command falls vacant: the rank stays his for life.
    FB.advanceRealmSuccession(s, rid, { cause:'death' });
    const lost = read();
    lost.headed = FB.mobile.headedFollowing(s) || null;
    FB.save.restore(JSON.parse(FB.save.serialize()));
    return { pre:pre, refused:refused, untouched:untouched, lapse:lapse, lost:lost, restored:read() };
  }, COMMAND);
  expect(result.pre).toEqual({ rank:null, title:'Commander of Western Mongol command', station:result.pre.station,
    climb:false, seek:false, tier:1, saved:false });
  expect(result.pre.station).toBeLessThan(4);
  expect(result.refused).toEqual([true, true, true, true, true]);
  expect(result.untouched).toBe(true);
  const khan = { rank:{ tier:6, realmId:COMMAND }, title:'Khan', station:4, climb:false, seek:false, tier:1 };
  expect(result.lapse).toEqual(Object.assign({ stamped:false, hollow:false, lapsed:false }, khan));
  expect(result.lost).toEqual(Object.assign({ headed:null }, khan));
  expect(result.restored).toEqual(khan);
  await page.evaluate(function () { FB.game.setPaused(true); });
  await expectRank(page, 'Khan', null);
});

test('Batu’s first county follows the ordinary rules, and a crown of his own replaces the rank', async function ({ page }, info) {
  await beginBatu(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, pid = p.provinceId;
    s.owner[pid] = 'player';
    s.holder[pid] = 'player';
    p.provs = [pid];
    p.liege = null;
    FB.setPlayerTier(s, 4, { attachLiege:false });
    FB.foundPlayerRealm(s);
    const county = { landed:FB.station.isLanded(p, s), rules:FB.station.rulesRealm(p, s),
      realm:!!(s.realms.player && s.realms.player.alive), rank:FB.station.personalRank(s), title:FB.householdTitle(s),
      station:FB.playerStation(s), seek:FB.instantStatus(s, 'seek_station').shown };
    FB.setPlayerTier(s, 6, { attachLiege:false });
    const crowned = { rank:FB.station.personalRank(s), saved:!!p.landlessRank, own:!FB.titleSnapshot(s).scenarioTitle,
      station:FB.playerStation(s), tier:p.tier };
    return { county:county, crowned:crowned };
  });
  expect(result.county).toEqual({ landed:true, rules:true, realm:true, rank:{ tier:6, realmId:COMMAND }, title:'Khan',
    station:4, seek:false });
  expect(result.crowned).toEqual({ rank:null, saved:true, own:true, station:4, tier:6 });
});

test('Batu’s heir keeps the rank only by taking over the command, also across saves', async function ({ page }, info) {
  await beginBatu(page, info);
  const outlook = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId];
    const child = FB.makeCharacter(s, { name:'Later household member', sex:'m', born:s.date.year - 21,
      culture:me.culture, religion:me.religion, station:1 });
    child.fatherId = me.id;
    (me.childrenIds = me.childrenIds || []).push(child.id);
    window.__heirId = child.id;
    window.__holderId = me.id;
    return FB.heirOutlook(s, child);
  });
  expect(outlook).toEqual({ from:6, tier:2, why:'personal_following', realmId:COMMAND });
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showHeirPick(); });
  await expect(page.locator('#gm-body')).toContainText('An heir who takes over Western Mongol command keeps it.');

  const result = await page.evaluate(function (rid) {
    FB.ui.closeModal();
    FB.game.die('A bounded succession fixture.');
    FB.game.succeedTo(window.__heirId);
    function read() {
      const s = FB.state, p = s.player;
      return { heir:p.charId === window.__heirId, rank:FB.station.personalRank(s), tier:p.tier,
        gentry:FB.station.isGentry(p, s), holder:p.landlessRank ? p.landlessRank.charId : null,
        own:!FB.titleSnapshot(s).scenarioTitle, climb:FB.risePaths.climbShown(s), title:FB.householdTitle(s) };
    }
    // An heir who does not head the command is landless gentry.
    const other = read();
    other.headed = FB.mobile.headedFollowing(FB.state) || null;
    // Taking over the command brings the rank back, and it stays after the command is lost.
    FB.mobile.installLeader(FB.state, rid, window.__heirId);
    const took = read();
    FB.advanceRealmSuccession(FB.state, rid, { cause:'death' });
    const lost = read();
    FB.save.restore(JSON.parse(FB.save.serialize()));
    return { other:other, took:took, lost:lost, restored:read(), holder:window.__holderId, heir:window.__heirId };
  }, COMMAND);
  expect(result.other).toEqual({ heir:true, rank:null, tier:2, gentry:true, holder:result.holder, own:true,
    climb:result.other.climb, title:result.other.title, headed:null });
  expect(result.other.title).not.toBe('Khan');
  const kept = { heir:true, rank:{ tier:6, realmId:COMMAND }, tier:2, gentry:true, holder:result.heir, own:false,
    climb:false, title:'Khan' };
  expect(result.took).toEqual(kept);
  expect(result.lost).toEqual(kept);
  expect(result.restored).toEqual(kept);
});

test('a start with a rank held without land must be a fixed landless person', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    function copy(id) {
      return JSON.parse(JSON.stringify(FBDATA.startScenarios.find(function (sc) { return sc.id === id; })));
    }
    function faults(id, change) {
      const sc = copy(id);
      change(sc);
      return FB.mods.validate({ name:'Landless rank review', startScenarios:[sc] }).join(' | ');
    }
    const lower = copy('koten_1241');
    lower.landlessRank = { tier:4 };
    const out = {
      batu:faults('batu_1241', function () {}),
      count:faults('koten_1241', function (sc) { sc.landlessRank = { tier:4 }; }),
      landed:faults('bela_1241', function (sc) { sc.landlessRank = { tier:7 }; }),
      ordinary:faults('hungarian_village_household_1241', function (sc) { sc.landlessRank = { tier:3 }; }),
      low:faults('koten_1241', function (sc) { sc.landlessRank.tier = 1; }),
      extra:faults('koten_1241', function (sc) { sc.landlessRank.lands = 1; }),
      title:faults('koten_1241', function (sc) { sc.landlessRank.title = ' '; }),
      titles:[FB.startLandlessRankTitle(copy('koten_1241')), FB.startLandlessRankTitle(lower),
        FB.startLandlessRankTitle(copy('bela_1241'))]
    };
    out.pure = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
    return out;
  });
  expect(result.batu).toBe('');
  expect(result.count).toBe('');
  expect(result.landed).toContain('startScenarios.bela_1241.landlessRank needs a fixed person');
  expect(result.ordinary).toContain('startScenarios.hungarian_village_household_1241.landlessRank needs a fixed person');
  expect(result.low).toContain('startScenarios.koten_1241.landlessRank tier must be 3 to 7');
  expect(result.extra).toContain('startScenarios.koten_1241.landlessRank must be an object with only tier and title.');
  expect(result.title).toContain('startScenarios.koten_1241.landlessRank title must be 1 to 40 characters.');
  // Without a title, the card uses the rank word of the person's culture and faith.
  expect(result.titles[0]).toBe('Khan');
  expect(result.titles[1]).toBeTruthy();
  expect(result.titles[2]).toBe('');
  expect(result.pure).toBe(true);
});

test('a JSON mod gives the harbor’s guarded principal a lord’s rank in her own words', async function ({ page }, info) {
  await openGameWithMods(page, info, [fixture('guarded-principal-harbor'), fixture('landless-rank-harbor')]);
  const summary = await beginCode(page, HARBOR);
  const facts = await page.evaluate(rankFacts);
  const words = await page.evaluate(function () {
    const s = FB.state;
    return { card:FB.startLandlessRankTitle(FB.campaignStart(s)), plain:FB.titleWordFor(s, 1) };
  });
  expect(facts).toEqual({ rank:{ tier:3, realmId:facts.headed },
    saved:{ version:1, tier:3, charId:facts.charId, realmId:facts.headed }, title:facts.title, styled:facts.title,
    peak:facts.title, kept:[1, 'farmer'], station:3, higher:true, powers:NO_POWERS, climb:false,
    deeds:[false, false, false], dynastic:true, headed:facts.headed, charId:facts.charId, pure:true });
  expect(summary).toBe(words.card);
  for (const word of [facts.title, words.card]) {
    expect(word).toBeTruthy();
    expect(word).not.toMatch(TRADE);
    expect(word).not.toBe(words.plain);
  }
  expect(await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    return [FB.station.personalRank(FB.state), FB.householdTitle(FB.state)];
  })).toEqual([facts.rank, facts.title]);
});

test('a JSON mod names the Glassroad leader High Chief', async function ({ page }, info) {
  await openGameWithMods(page, info, [fixture('mobile-principal-starts-glassroad'), fixture('landless-rank-glassroad')]);
  expect(await beginCode(page, GLASSROAD)).toBe('High Chief');
  const facts = await page.evaluate(rankFacts);
  expect(facts).toEqual({ rank:{ tier:6, realmId:facts.headed },
    saved:{ version:1, tier:6, charId:facts.charId, realmId:facts.headed }, title:'High Chief', styled:'High Chief',
    peak:'High Chief', kept:[1, 'farmer'], station:4, higher:true, powers:NO_POWERS, climb:false,
    deeds:[false, false, false], dynastic:true, headed:facts.headed, charId:facts.charId, pure:true });
  expect(await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    return [FB.station.personalRank(FB.state), FB.householdTitle(FB.state)];
  })).toEqual([facts.rank, 'High Chief']);
  // A coalition she heads is the line under the rank; member selection decides it.
  const role = await page.evaluate(function () {
    FB.game.setPaused(true);
    const held = FB.mobile.leaderRole(FB.state);
    return held ? FB.mobile.roleText(held) : null;
  });
  await expectRank(page, 'High Chief', role);
});
