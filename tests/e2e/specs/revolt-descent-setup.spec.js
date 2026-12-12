'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/map_data.js',
  'data/intrigue.js',
  'data/political_institutions.js',
  'data/revolt_kinds.js',
  'data/uprisings.js',
  'data/breakaway_profiles.js',
  'data/descent_paths.js',
  'data/captivity_profiles.js',
  'js/balance.js',
  'js/modifiers.js',
  'js/rebellions.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { unlockStartTier } = require('../support/game/start');

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}
function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/* Each new data file, the table it declares and its labelled blocks in order. */
const DATA_FILES = [
  { file:'data/revolt_kinds.js', table:'revoltKinds',
    blocks:['Default revolt kind', 'West revolt kinds', 'East revolt kinds', 'South revolt kinds'] },
  { file:'data/uprisings.js', table:'historicalUprisings',
    blocks:['West uprisings', 'East uprisings', 'South uprisings'] },
  { file:'data/breakaway_profiles.js', table:'breakawayProfiles',
    blocks:['Default breakaway profile', 'Breakaway profiles by government form'] },
  { file:'data/descent_paths.js', table:'descentPaths',
    blocks:['Default descent paths', 'Descent paths by tradition and government'] },
  { file:'data/captivity_profiles.js', table:'captivityProfiles',
    blocks:['Default captivity profile', 'Captivity profiles by legal tradition'] }
];

/* The armed revolt numbers that were literals in js/rebellions.js, with the
   values those literals had. */
const MOVED_KEYS = {
  revoltDiscoverySupport:-20, revoltRecoverySupport:-10,
  revoltWarningDays:90, revoltActiveDays:180, revoltCooldownDays:720,
  revoltScanDays:30, revoltResponseDelayDays:30, revoltSiegePulseDays:30,
  revoltSeveritySupport:-20, revoltSeverityStep:20, revoltSeverityPenalty:0.05,
  revoltNegotiationBase:0.3, revoltNegotiationDiplomacy:0.04, revoltNegotiationCap:0.9,
  revoltSuppressionBase:0.65, revoltChanceFloor:0.1,
  revoltSuppressionSupport:-20, revoltSuppressionFailedSupport:-30,
  revoltAiExpenseDays:360, revoltAiConcessionExpenseFactor:1.5, revoltAiExpenseMaxDays:3600,
  revoltIndependentRank:1, revoltIndependentMultiCountyRank:2, revoltIndependentAggression:0.5
};
/* Keys js/rebellions.js and the commons uprising already read, unchanged. */
const EARLIER_KEYS = {
  revoltArmedSupport:-50, revoltConcessionGold:180, revoltNegotiationGold:120,
  revoltSuppressionGold:150, revoltGoldShare:0.2, revoltPrestigeShare:0.1,
  commonsUprisingCooldownDays:1080
};

/* js/rebellions.js as it was before its numbers became balance keys, rebuilt
   from the current file. Each pair is [current text, earlier text]; the
   rebuilt file must hash to the earlier file exactly. */
const EARLIER_REBELLIONS_SHA256 = '3f691cdefb4f345520be19d9d8ca66274d6d4655cebc10e86259611c32ed18d5';
const REBELLION_PATCHES = [
  ["  /* ===== Revolts and descent: revolt balance =====\n     Every revolt number is a balance key read through FB.balanceFor, so the\n     era, government form, bookmark and mod layers can retune it: for the\n     county's holder when it decides a warning, a threshold or talks, and for\n     the revolt's target realm when it times or ends an armed revolt. The\n     fallback is the key's shipped value. */\n  function balance(state, realmId, key, fallback) {\n    var value = Number(FB.balanceFor(state, realmId, key));\n    return isFinite(value) ? value : fallback;\n  }\n  function countyRealm(state, pid) { return state.holder[pid] || state.owner[pid]; }\n  /* ===== end revolt balance ===== */\n",
   "  function balance(key, fallback) {\n    var value = Number(FBDATA.balance[key]);\n    return isFinite(value) ? value : fallback;\n  }\n"],
  ["    var rid = countyRealm(state, pid);\n    return 1 + Math.max(0, balance(state, rid, 'revoltSeveritySupport', -20) - FB.countyPopularSupport(state, pid)) /\n      balance(state, rid, 'revoltSeverityStep', 20);\n",
   "    return 1 + Math.max(0, -FB.countyPopularSupport(state, pid) - 20) / 20;\n"],
  ["    var player = !rulerId || rulerId === 'player', rid = player ? 'player' : rulerId;\n    var ruler = player ? state.chars[state.player.charId] : FB.realmRulerCharacterSnapshot(state, rulerId);\n    var dip = ruler ? FB.skillOf(ruler, 'dip') : 0;\n    var goldShare = player ? Math.ceil(Math.max(0, state.player.gold) * balance(state, rid, 'revoltGoldShare', 0.2)) : 0;\n    var prestige = player ? Math.ceil(Math.max(0, state.player.prestige) * balance(state, rid, 'revoltPrestigeShare', 0.1)) : 0;\n    var penalty = balance(state, rid, 'revoltSeverityPenalty', 0.05), floor = balance(state, rid, 'revoltChanceFloor', 0.1);\n    var suppression = balance(state, rid, 'revoltSuppressionBase', 0.65);\n    return { counties:counties, units:units, severity:severity, prestige:prestige,\n      concede:Math.ceil(balance(state, rid, 'revoltConcessionGold', 180) * units) + goldShare,\n      negotiate:Math.ceil(balance(state, rid, 'revoltNegotiationGold', 120) * units) + goldShare,\n      suppress:Math.ceil(balance(state, rid, 'revoltSuppressionGold', 150) * units) + goldShare,\n      negotiationChance:FB.clamp(balance(state, rid, 'revoltNegotiationBase', 0.30) +\n        dip * balance(state, rid, 'revoltNegotiationDiplomacy', 0.04) - penalty * (severity - 1),\n        floor, balance(state, rid, 'revoltNegotiationCap', 0.9)),\n      suppressionChance:FB.clamp(suppression - penalty * (severity - 1), floor, suppression) };\n",
   "    var player = !rulerId || rulerId === 'player';\n    var ruler = player ? state.chars[state.player.charId] : FB.realmRulerCharacterSnapshot(state, rulerId);\n    var dip = ruler ? FB.skillOf(ruler, 'dip') : 0;\n    var goldShare = player ? Math.ceil(Math.max(0, state.player.gold) * balance('revoltGoldShare', 0.2)) : 0;\n    var prestige = player ? Math.ceil(Math.max(0, state.player.prestige) * balance('revoltPrestigeShare', 0.1)) : 0;\n    return { counties:counties, units:units, severity:severity, prestige:prestige,\n      concede:Math.ceil(balance('revoltConcessionGold', 180) * units) + goldShare,\n      negotiate:Math.ceil(balance('revoltNegotiationGold', 120) * units) + goldShare,\n      suppress:Math.ceil(balance('revoltSuppressionGold', 150) * units) + goldShare,\n      negotiationChance:FB.clamp(0.30 + dip * 0.04 - 0.05 * (severity - 1), 0.1, 0.9),\n      suppressionChance:FB.clamp(0.65 - 0.05 * (severity - 1), 0.1, 0.65) };\n"],
  ["    var rid = countyRealm(state, pid);\n    var days = Math.ceil(balance(state, rid, 'revoltAiExpenseDays', 360) * supportUnits(state, pid) *\n      (action === 'concede' ? balance(state, rid, 'revoltAiConcessionExpenseFactor', 1.5) : 1));\n    FB.addModifier(state, 'uprising_response_cost', pid, { silent:true });\n    var record = FB.countyModifierRecords(state, pid).filter(function (r) { return r.id === 'uprising_response_cost'; })[0];\n    if (record) record.endTurn = state.turn + Math.min(balance(state, rid, 'revoltAiExpenseMaxDays', 3600), days);\n",
   "    var days = Math.ceil(360 * supportUnits(state, pid) * (action === 'concede' ? 1.5 : 1));\n    FB.addModifier(state, 'uprising_response_cost', pid, { silent:true });\n    var record = FB.countyModifierRecords(state, pid).filter(function (r) { return r.id === 'uprising_response_cost'; })[0];\n    if (record) record.endTurn = state.turn + Math.min(3600, days);\n"],
  ["        if (action === 'suppress') out.push({ type:'commonVoice', amount:balance(state, 'player', 'revoltSuppressionSupport', -20) });\n",
   "        if (action === 'suppress') out.push({ type:'commonVoice', amount:-20 });\n"],
  ["    var cooldown = balance(state, group.target, 'revoltCooldownDays', 720);\n    Object.keys(group.counties).forEach(function (pid) {\n      FB.removeModifier(state, 'commons_uprising', pid, { notice:false });\n      saved.cooldowns[pid] = state.turn + cooldown;\n",
   "    Object.keys(group.counties).forEach(function (pid) {\n      FB.removeModifier(state, 'commons_uprising', pid, { notice:false });\n      saved.cooldowns[pid] = state.turn + 720;\n"],
  ["      state.collectiveDemands.uprisingCooldownUntil = state.turn + cooldown;\n",
   "      state.collectiveDemands.uprisingCooldownUntil = state.turn + 720;\n"],
  ["    counties.forEach(function (pid) { FB.adjustCountySupport(state, pid, balance(state, 'player', 'revoltSuppressionSupport', -20)); });\n",
   "    counties.forEach(function (pid) { FB.adjustCountySupport(state, pid, -20); });\n"],
  ["    responseCounties(state, ctx).forEach(function (pid) {\n      FB.adjustCountySupport(state, pid, balance(state, 'player', 'revoltSuppressionFailedSupport', -30));\n    });\n",
   "    responseCounties(state, ctx).forEach(function (pid) { FB.adjustCountySupport(state, pid, -30); });\n"],
  ["      return FB.eventImpactAdapters.commons_uprising_endure.preview(state, ctx).concat([{ type:'commonVoice',\n        amount:balance(state, 'player', 'revoltSuppressionFailedSupport', -30) }]);\n",
   "      return FB.eventImpactAdapters.commons_uprising_endure.preview(state, ctx).concat([{ type:'commonVoice', amount:-30 }]);\n"],
  ["      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn,\n        dueTurn:state.turn + balance(state, group.target, 'revoltActiveDays', 180) };\n",
   "      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn, dueTurn:state.turn + 180 };\n"],
  ["  /* ===== Revolts and descent: revolt kinds =====\n     FBDATA.revoltKinds (data/revolt_kinds.js) is read here, through\n     FB.revoltKind and FB.startRevolt; docs/designs/war.md (Revolts and\n     descent as data) gives the record shape and the default kind,\n     commons_tax. Nothing reads the table yet: every revolt below is\n     today's commons revolt. */\n  /* ===== end revolt kinds ===== */\n\n  /* ===== Revolts and descent: historical uprisings =====\n     The yearly pass over FBDATA.historicalUprisings (data/uprisings.js)\n     belongs here; it starts each uprising through FB.startRevolt and saves\n     the ids that fired. Nothing reads the table yet. */\n  /* ===== end historical uprisings ===== */\n\n  FB.startOpenRevolt = function (state, pid) {\n    if (!FB.world.byId[pid] || FB.countyPopularSupport(state, pid) >\n        balance(state, countyRealm(state, pid), 'revoltArmedSupport', -50)) return null;\n",
   "  FB.startOpenRevolt = function (state, pid) {\n    if (!FB.world.byId[pid] || FB.countyPopularSupport(state, pid) > balance('revoltArmedSupport', -50)) return null;\n"],
  ["      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn,\n        dueTurn:state.turn + balance(state, target, 'revoltActiveDays', 180) };\n",
   "      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn, dueTurn:state.turn + 180 };\n"],
  ["          row.countyStates[county] = { phase:'active', joinedTurn:state.turn,\n            dueTurn:state.turn + balance(state, target, 'revoltActiveDays', 180) };\n",
   "          row.countyStates[county] = { phase:'active', joinedTurn:state.turn, dueTurn:state.turn + 180 };\n"],
  ["        rank:component.length > 1 ? balance(state, group.target, 'revoltIndependentMultiCountyRank', 2) :\n          balance(state, group.target, 'revoltIndependentRank', 1),\n        color:'#a96f42', aggression:balance(state, group.target, 'revoltIndependentAggression', 0.5),\n",
   "        rank:component.length > 1 ? 2 : 1, color:'#a96f42', aggression:0.5,\n"],
  ["          if (record.nextPulse === undefined) record.nextPulse = state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30);\n          if (state.turn >= record.nextPulse) {\n            var siege = FB.advanceFortSiegePulse(state, pid, record, { hosts:rebels });\n            record.nextPulse = state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30);\n",
   "          if (record.nextPulse === undefined) record.nextPulse = state.turn + 30;\n          if (state.turn >= record.nextPulse) {\n            var siege = FB.advanceFortSiegePulse(state, pid, record, { hosts:rebels });\n            record.nextPulse = state.turn + 30;\n"],
  ["          if (!record.recovery) record.recovery = { progress:0,\n            nextPulse:state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30) };\n          if (state.turn >= record.recovery.nextPulse) {\n            var recovered = FB.advanceFortSiegePulse(state, pid, record.recovery, { hosts:others });\n            record.recovery.nextPulse = state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30);\n",
   "          if (!record.recovery) record.recovery = { progress:0, nextPulse:state.turn + 30 };\n          if (state.turn >= record.recovery.nextPulse) {\n            var recovered = FB.advanceFortSiegePulse(state, pid, record.recovery, { hosts:others });\n            record.recovery.nextPulse = state.turn + 30;\n"],
  ["      if (entry && entry.phase === 'active' && FB.countyPopularSupport(state, pid) <=\n          balance(state, countyRealm(state, pid), 'revoltArmedSupport', -50) && !FB.countyInOpenRevolt(state, pid)) FB.startOpenRevolt(state, pid);\n",
   "      if (entry && entry.phase === 'active' && FB.countyPopularSupport(state, pid) <= balance('revoltArmedSupport', -50) && !FB.countyInOpenRevolt(state, pid)) FB.startOpenRevolt(state, pid);\n"],
  ["      saved.nextScan = state.turn + balance(state, null, 'revoltScanDays', 30);\n      // Each holder's discovery threshold is read once per scan.\n      var discovery = Object.create(null);\n",
   "      saved.nextScan = state.turn + 30;\n"],
  ["            FB.countyPopularSupport(state, pid) > (holder in discovery ? discovery[holder] :\n              (discovery[holder] = balance(state, holder, 'revoltDiscoverySupport', -20)))) return;\n        saved.warnings[pid] = { holder:holder, startedTurn:state.turn,\n          dueTurn:state.turn + balance(state, holder, 'revoltWarningDays', 90), phase:'warning' };\n",
   "            FB.countyPopularSupport(state, pid) > -20) return;\n        saved.warnings[pid] = { holder:holder, startedTurn:state.turn, dueTurn:state.turn + 90, phase:'warning' };\n"],
  ["        if (!county.mustered && state.turn >= county.joinedTurn + balance(state, group.target, 'revoltWarningDays', 90) &&\n            FB.countyPopularSupport(state, pid) <= balance(state, countyRealm(state, pid), 'revoltArmedSupport', -50)) join(state, group, pid, true);\n      });\n      if (group.target === 'player' || group.responseAttempted ||\n          state.turn < group.startedTurn + balance(state, group.target, 'revoltResponseDelayDays', 30)) return;\n",
   "        if (!county.mustered && state.turn >= county.joinedTurn + 90 && FB.countyPopularSupport(state, pid) <= balance('revoltArmedSupport', -50)) join(state, group, pid, true);\n      });\n      if (group.target === 'player' || group.responseAttempted || state.turn < group.startedTurn + 30) return;\n"],
  ["        counties.forEach(function (pid) {\n          FB.adjustCountySupport(state, pid, success ? balance(state, group.target, 'revoltSuppressionSupport', -20) :\n            balance(state, group.target, 'revoltSuppressionFailedSupport', -30));\n        });\n",
   "        counties.forEach(function (pid) { FB.adjustCountySupport(state, pid, success ? -20 : -30); });\n"],
  ["    saved.nextResponse = state.turn + balance(state, null, 'revoltScanDays', 30);\n",
   "    saved.nextResponse = state.turn + 30;\n"],
  ["      if (FB.hasModifier(state, 'uprising_settlement', pid) || (warning.phase === 'warning' &&\n          FB.countyPopularSupport(state, pid) > balance(state, holder, 'revoltRecoverySupport', -10))) {\n        delete saved.warnings[pid]; return;\n      }\n      if (!warning.attempted && state.turn >= warning.startedTurn + balance(state, holder, 'revoltResponseDelayDays', 30)) {\n",
   "      if (FB.hasModifier(state, 'uprising_settlement', pid) || (warning.phase === 'warning' && FB.countyPopularSupport(state, pid) > -10)) {\n        delete saved.warnings[pid]; return;\n      }\n      if (!warning.attempted && state.turn >= warning.startedTurn + 30) {\n"],
  ["      if (warning.phase === 'active' && FB.countyPopularSupport(state, pid) <= balance(state, holder, 'revoltArmedSupport', -50) &&\n          !FB.countyInOpenRevolt(state, pid)) FB.startOpenRevolt(state, pid);\n      if (state.turn < warning.dueTurn) return;\n      if (warning.phase === 'warning') {\n        warning.phase = 'active'; warning.dueTurn = state.turn + balance(state, holder, 'revoltActiveDays', 180);\n        FB.addModifier(state, 'commons_uprising', pid, { silent:true });\n        if (FB.countyPopularSupport(state, pid) <= balance(state, holder, 'revoltArmedSupport', -50)) FB.startOpenRevolt(state, pid);\n      } else if (!FB.countyInOpenRevolt(state, pid)) {\n        FB.removeModifier(state, 'commons_uprising', pid, { notice:false });\n        saved.cooldowns[pid] = state.turn + balance(state, holder, 'revoltCooldownDays', 720); delete saved.warnings[pid];\n",
   "      if (warning.phase === 'active' && FB.countyPopularSupport(state, pid) <= balance('revoltArmedSupport', -50) && !FB.countyInOpenRevolt(state, pid)) FB.startOpenRevolt(state, pid);\n      if (state.turn < warning.dueTurn) return;\n      if (warning.phase === 'warning') {\n        warning.phase = 'active'; warning.dueTurn = state.turn + 180;\n        FB.addModifier(state, 'commons_uprising', pid, { silent:true });\n        if (FB.countyPopularSupport(state, pid) <= balance('revoltArmedSupport', -50)) FB.startOpenRevolt(state, pid);\n      } else if (!FB.countyInOpenRevolt(state, pid)) {\n        FB.removeModifier(state, 'commons_uprising', pid, { notice:false });\n        saved.cooldowns[pid] = state.turn + 720; delete saved.warnings[pid];\n"]
];

/* The earlier js/rebellions.js, or null once a later change to the file
   leaves this rebuild without its anchors. */
function earlierRebellions() {
  let text = source('js/rebellions.js');
  for (const pair of REBELLION_PATCHES) {
    if (text.split(pair[0]).length !== 2) return null;
    text = text.split(pair[0]).join(pair[1]);
  }
  return sha256(text) === EARLIER_REBELLIONS_SHA256 ? text : null;
}
const EARLIER_REBELLIONS = earlierRebellions();

/* data/map_data.js without the revolts and descent balance block. */
function withoutRevoltBalance(text) {
  const begin = '  /* ----- Revolts and descent: armed revolt timing and odds -----';
  const end = '  /* ----- end revolts and descent balance ----- */\n';
  const from = text.indexOf(begin), to = text.indexOf(end);
  if (from < 0 || to < from || text.indexOf(begin, from + 1) >= 0) return null;
  return text.slice(0, from) + text.slice(to + end.length);
}

/* Serve the page the sources as they were before this setup: the earlier
   js/rebellions.js, the balance table without the moved keys, and none of
   the five new tables. The other engine files only gained comments, and
   mod validators that run for mods alone and change nothing. */
async function serveEarlierSources(page) {
  const mapData = withoutRevoltBalance(source('data/map_data.js'));
  expect(mapData, 'the revolt balance block can be taken out').not.toBeNull();
  expect(mapData.indexOf('revoltCooldownDays')).toBe(-1);
  function script(body) {
    return function (route) { return route.fulfill({ contentType:'application/javascript', body:body }); };
  }
  await page.route('**/js/rebellions.js', script(EARLIER_REBELLIONS));
  await page.route('**/data/map_data.js', script(mapData));
  for (const row of DATA_FILES) await page.route('**/' + row.file, script(''));
}

/* The ordinary seed path, for a start code of either released date. */
async function startSeeded(page, code) {
  await unlockStartTier(page, 3);
  const fullStartButton = page.locator('#btn-choose-beginning');
  if (await fullStartButton.isVisible()) await fullStartButton.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seedInput = page.locator('#ng-seed');
  await seedInput.fill(code);
  await expect(seedInput).toHaveValue(code);
  await seedInput.press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  await expect(page.getByRole('button', { name:'Begin', exact:true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await expect.poll(function () {
    return page.evaluate(function (wanted) {
      return !!(FB.state && FB.state.seed === wanted && FB.state.player && FB.state.chars[FB.state.player.charId]);
    }, code);
  }).toBe(true);
  const bookmark = await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true;
    FB.game.auto.style = 'first';
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.ui && FB.ui.coachmarkReset) FB.ui.coachmarkReset();
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    return FB.state.start.id;
  });
  expect(bookmark).toBe(code.split('-')[1]);
}

/* Set a county's popular support, not just its stored base. Runs in the page. */
function setPopularSupport(pid, value) {
  const s = FB.state;
  FB.setCountySupport(s, pid, value - (FB.countyPopularSupport(s, pid) - FB.countySupportBase(s, pid)));
  return FB.countyPopularSupport(s, pid);
}

/* AI-held counties an armed revolt or a warning may reach, in id order.
   Runs in the page. */
function revoltCounties() {
  const s = FB.state;
  FB.ensureRebellions(s);
  const saved = s.rebellions;
  return Object.keys(s.owner).sort().filter(function (pid) {
    const holder = s.holder[pid] || s.owner[pid], realm = holder && s.realms[holder];
    return !!FB.world.byId[pid] && !!realm && realm.alive && !realm.rebelFaction && holder !== 'player' &&
      FB.liegeChain(s, holder).indexOf('player') < 0 && !FB.countyInOpenRevolt(s, pid) &&
      !((saved.cooldowns[pid] || 0) > s.turn) && !saved.warnings[pid] &&
      !FB.hasModifier(s, 'uprising_settlement', pid) && !FB.hasPrivilege(s, 'confirmed_custom', pid);
  });
}

/* Make the two page helpers above callable as window.__revoltSetup. */
async function installPageHelpers(page) {
  await page.evaluate(function (sources) {
    window.__revoltSetup = {
      counties:new Function('return (' + sources.counties + ');')(),
      support:new Function('return (' + sources.support + ');')()
    };
  }, { counties:revoltCounties.toString(), support:setPopularSupport.toString() });
}

test('every revolt and descent data file loads in index order and registers its table',
  async function ({ page }, testInfo) {
    const html = source('index.html');
    const order = [];
    html.replace(/<script src="([^"?]+)"[^>]*><\/script>/g, function (match, src) {
      order.push(src);
      return match;
    });
    function at(file) {
      const first = order.indexOf(file);
      expect(first, file + ' has a script tag').toBeGreaterThanOrEqual(0);
      expect(order.lastIndexOf(file), file + ' loads once').toBe(first);
      return first;
    }
    const traditions = at('data/intrigue.js'), governments = at('data/political_institutions.js');
    const firstEngine = at('js/data_check.js');
    expect(traditions).toBeLessThan(governments);
    DATA_FILES.forEach(function (row, i) {
      expect(at(row.file), row.file).toBeGreaterThan(i ? at(DATA_FILES[i - 1].file) : governments);
      expect(at(row.file), row.file).toBeLessThan(firstEngine);
    });

    /* Each block is inside its table literal, in order, and closed before the
       next one opens. */
    DATA_FILES.forEach(function (row) {
      const text = source(row.file);
      const anchor = 'FBDATA.' + row.table + ' = {';
      expect(text.split(anchor).length, row.file + ' declares its table once').toBe(2);
      let after = text.indexOf(anchor);
      row.blocks.forEach(function (label) {
        const open = '/* ----- ' + label + ' ----- */';
        expect(text.split(open).length, row.file + ' block ' + label).toBe(2);
        const start = text.indexOf(open);
        expect(start, row.file + ' block order ' + label).toBeGreaterThan(after);
        const close = text.indexOf('/* ----- end ', start);
        expect(close, row.file + ' block end ' + label).toBeGreaterThan(start);
        after = close;
      });
      expect(text.indexOf('};', after), row.file + ' closes its table after the blocks').toBeGreaterThan(after);
    });

    await openTitle(page, testInfo);
    const loaded = await page.evaluate(function (rows) {
      function plain(value) {
        return !!value && Object.prototype.toString.call(value) === '[object Object]';
      }
      /* The page guards fail the case if any of these scripts did not load. */
      const scripts = Array.prototype.map.call(document.querySelectorAll('script[src]'), function (node) {
        return node.getAttribute('src').split('?')[0];
      });
      return rows.map(function (row) {
        return { file:row.file, table:plain(FBDATA[row.table]), script:scripts.indexOf(row.file) >= 0 };
      });
    }, DATA_FILES);
    expect(loaded).toEqual(DATA_FILES.map(function (row) {
      return { file:row.file, table:true, script:true };
    }));
  });

test('moved revolt numbers keep their earlier values in every shipped balance layer',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const keys = Object.keys(input.moved).concat(Object.keys(input.earlier));
      function layered(table) {
        return !!table && keys.some(function (key) { return Object.prototype.hasOwnProperty.call(table, key); });
      }
      const values = {}, read = {};
      keys.forEach(function (key) {
        values[key] = FBDATA.balance[key];
        read[key] = FB.balanceFor(null, null, key);
      });
      return {
        values:values, read:read,
        forms:Object.keys(FBDATA.governmentForms).filter(function (id) {
          return layered(FBDATA.governmentForms[id] && FBDATA.governmentForms[id].balance);
        }),
        eras:Object.keys(FBDATA.eras).filter(function (id) { return layered(FBDATA.eras[id] && FBDATA.eras[id].balance); }),
        bookmarks:['867', '1066'].filter(function (id) { return layered(FB.bookmark(id) && FB.bookmark(id).balance); }),
        problems:FB.balanceLayers.problems({ revoltWarningDays:'ninety' }).map(function (p) { return p.kind + ':' + p.key; })
      };
    }, { moved:MOVED_KEYS, earlier:EARLIER_KEYS });
    const expected = Object.assign({}, MOVED_KEYS, EARLIER_KEYS);
    expect(result.values).toEqual(expected);
    expect(result.read).toEqual(expected);
    expect(result.forms, 'no government form retunes a revolt key').toEqual([]);
    expect(result.eras, 'no era retunes a revolt key').toEqual([]);
    expect(result.bookmarks, 'neither released world retunes a revolt key').toEqual([]);
    expect(result.problems).toEqual(['number:revoltWarningDays']);
  });

test('a JSON mod retunes the moved revolt keys and the engine reads them through FB.balanceFor',
  async function ({ page }, testInfo) {
    const mod = { name:'Revolt tuning', balance:{ revoltWarningDays:120, revoltSuppressionBase:0.5 } };
    await openGameWithMods(page, testInfo, [JSON.stringify(mod)]);
    const admission = await page.evaluate(function () {
      function snapshot() {
        return { data:JSON.stringify(FBDATA), rng:FB.getRngState(), uid:FB.getUidCounter() };
      }
      const before = snapshot();
      const accepted = FB.mods.validate({ name:'Revolt pace', balance:{ revoltCooldownDays:900 } });
      const refused = FB.mods.validate({ name:'Bad revolt pace', balance:{ revoltScanDays:'monthly' } });
      const after = snapshot();
      return {
        accepted:accepted, refused:refused.join(' '),
        pure:before.data === after.data && before.rng === after.rng && before.uid === after.uid,
        modKeys:FB.balanceLayers.active().modKeys,
        values:{ warning:FBDATA.balance.revoltWarningDays, suppression:FBDATA.balance.revoltSuppressionBase,
          cooldown:FBDATA.balance.revoltCooldownDays }
      };
    });
    expect(admission.accepted).toEqual([]);
    expect(admission.refused).toContain('revoltScanDays');
    expect(admission.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    expect(admission.modKeys).toEqual(expect.arrayContaining(['revoltWarningDays', 'revoltSuppressionBase']));
    expect(admission.values).toEqual({ warning:120, suppression:0.5, cooldown:720 });

    await startSeeded(page, 'REVOLTS-867-farmer-london-f-Ada');
    await installPageHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = window.__revoltSetup.counties()[0];
      const holder = s.holder[pid] || s.owner[pid];
      const support = window.__revoltSetup.support(pid, -40);
      s.rebellions.nextScan = s.turn;
      FB.rebellionsDay(s);
      const warning = s.rebellions.warnings[pid];
      const terms = FB.revoltResponseTerms(s, [pid], holder);
      return {
        support:support,
        read:FB.balanceFor(s, holder, 'revoltWarningDays'),
        warningDays:warning ? warning.dueTurn - warning.startedTurn : null,
        severity:terms.severity, suppressionChance:terms.suppressionChance
      };
    });
    expect(result.support).toBe(-40);
    expect(result.read).toBe(120);
    expect(result.warningDays, 'the scan opens the warning with the mod value').toBe(120);
    const penalty = 0.05 * (result.severity - 1);
    expect(result.suppressionChance).toBeCloseTo(Math.max(0.1, Math.min(0.5, 0.5 - penalty)), 12);
    expect(result.suppressionChance).not.toBeCloseTo(Math.max(0.1, Math.min(0.65, 0.65 - penalty)), 6);
  });

test('a government form balance layer retunes revolt discovery for its own realms only',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startSeeded(page, 'REVOLTS-867-farmer-london-f-Ada');
    await installPageHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, counties = window.__revoltSetup.counties();
      function formOf(pid) {
        const government = FB.political.government(s, { kind:'realm', id:s.holder[pid] || s.owner[pid] });
        return government && government.formId;
      }
      const pid = counties.filter(function (id) { return !!formOf(id); })[0];
      const formId = formOf(pid), holder = s.holder[pid] || s.owner[pid];
      const other = counties.filter(function (id) { return formOf(id) && formOf(id) !== formId; })[0] || null;
      const form = FBDATA.governmentForms[formId];
      form.balance = Object.assign({}, form.balance, { revoltDiscoverySupport:-5 });
      const support = window.__revoltSetup.support(pid, -10);
      const otherSupport = other ? window.__revoltSetup.support(other, -10) : null;
      s.rebellions.nextScan = s.turn;
      FB.rebellionsDay(s);
      const warning = s.rebellions.warnings[pid];
      return {
        support:support,
        layered:FB.balanceFor(s, holder, 'revoltDiscoverySupport'),
        global:FB.balanceFor(s, null, 'revoltDiscoverySupport'),
        warned:!!warning, warningDays:warning ? warning.dueTurn - warning.startedTurn : null,
        other:other ? { support:otherSupport,
          read:FB.balanceFor(s, s.holder[other] || s.owner[other], 'revoltDiscoverySupport'),
          warned:!!s.rebellions.warnings[other] } : null
      };
    });
    testInfo.annotations.push({ type:'other form county', description:result.other ? 'checked' : 'none in this start' });
    expect(result.support).toBe(-10);
    expect(result.layered).toBe(-5);
    expect(result.global).toBe(-20);
    expect(result.warned, 'support -10 is a grievance under the form layer').toBe(true);
    expect(result.warningDays).toBe(90);
    if (result.other) expect(result.other).toEqual({ support:-10, read:-20, warned:false });
  });

/* One season of a seeded start with staged grievances: one armed revolt from
   the first day, two counties that warn and may rise at the warning's end,
   two that warn and are offered talks, and one below the grievance line.
   Runs in the page. */
function playRevoltSeason() {
  const s = FB.state, counties = window.__revoltSetup.counties();
  if (counties.length < 12) throw new Error('Too few AI counties to stage revolts: ' + counties.length);
  const picks = [0, 1, 2, 3, 4, 5].map(function (i) { return counties[Math.floor(i * counties.length / 6)]; });
  const staged = [-90, -70, -70, -30, -30, -15].map(function (support, i) {
    return window.__revoltSetup.support(picks[i], support);
  });
  const armed = !!FB.startOpenRevolt(s, picks[0]);
  s.rebellions.nextScan = s.turn;
  s.rebellions.nextResponse = s.turn;
  const target = s.turn + 90;
  for (let attempts = 0; attempts < 120 && FB.state.turn < target && !FB.state.player.dead; attempts++) {
    FB.game.passDay({ deferUi:true });
  }
  const end = FB.state;
  const out = { state:JSON.stringify(end), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
    turn:end.turn, target:target, dead:!!end.player.dead, picks:picks, staged:staged, armed:armed };
  /* Read after the state is captured: modifier queries may tidy their lists. */
  const saved = end.rebellions;
  out.touched = picks.slice(1, 5).filter(function (pid) {
    return !!(saved.warnings[pid] || saved.cooldowns[pid] !== undefined || FB.countyInOpenRevolt(end, pid) ||
      FB.hasModifier(end, 'uprising_settlement', pid) || FB.hasModifier(end, 'uprising_response_cost', pid));
  }).length;
  out.sources = { tables:!!FBDATA.revoltKinds, balanceKey:'revoltCooldownDays' in FBDATA.balance,
    currentCode:FB.startOpenRevolt.toString().indexOf('countyRealm') >= 0 };
  return out;
}

async function seededSeason(page, testInfo, code, earlier) {
  if (earlier) await serveEarlierSources(page);
  await openGame(page, testInfo);
  await startSeeded(page, code);
  await installPageHelpers(page);
  const run = await page.evaluate(playRevoltSeason);
  run.sha256 = sha256(run.state);
  run.stateBytes = Buffer.byteLength(run.state, 'utf8');
  delete run.state;
  await testInfo.attach((earlier ? 'earlier' : 'current') + '-season', {
    body:JSON.stringify(run, null, 2), contentType:'application/json'
  });
  expect(run.turn, 'the whole season passed').toBe(run.target);
  expect(run.dead).toBe(false);
  expect(run.staged, 'the staged popular support').toEqual([-90, -70, -70, -30, -30, -15]);
  expect(run.armed, 'the staged armed revolt started').toBe(true);
  expect(run.touched, 'the staged grievances reached the revolt rules').toBeGreaterThanOrEqual(2);
  expect(run.sources).toEqual(earlier ? { tables:false, balanceKey:false, currentCode:false }
    : { tables:true, balanceKey:true, currentCode:true });
  delete run.sources;
  return run;
}

const SEASONS = { '867':'REVOLTS-867-farmer-london-f-Ada', '1066':'REVOLTS-1066-farmer-london-f-Ada' };
const seasons = {};
Object.keys(SEASONS).forEach(function (bookmark) {
  test.describe.serial(bookmark + ' seeded revolt season', function () {
    test(bookmark + ' season under the earlier revolt sources', async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
      test.skip(!EARLIER_REBELLIONS, 'js/rebellions.js has changed past this rebuild; a later revolt contract owns its parity proof.');
      seasons[bookmark] = await seededSeason(page, testInfo, SEASONS[bookmark], true);
    });
    test(bookmark + ' season under the current sources has the identical state hash', async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
      test.skip(!EARLIER_REBELLIONS, 'js/rebellions.js has changed past this rebuild; a later revolt contract owns its parity proof.');
      expect(seasons[bookmark], 'the earlier season ran first').toBeTruthy();
      const current = await seededSeason(page, testInfo, SEASONS[bookmark], false);
      expect(current).toEqual(seasons[bookmark]);
    });
  });
});
