'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/map_data.js',
  'data/modifiers.js',
  'data/policies.js',
  'data/political_institutions.js',
  'data/revolt_kinds.js',
  'data/technology.js',
  'js/balance.js',
  'js/fortifications.js',
  'js/institutions.js',
  'js/modifiers.js',
  'js/mods.js',
  'js/rebellions.js',
  'js/save.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { unlockStartTier } = require('../support/game/start');

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}
function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/* The runtime files as they were before revolt kinds were read, rebuilt from
   the current files. A marked region, when given, is put back whole; then
   each [current, earlier] pair, found exactly once, is put back. Every
   rebuild must hash to the earlier file exactly. */
const EARLIER_SOURCES = [
  {
    "file": "js/rebellions.js",
    "sha256": "816f0b1b9db5129a1e8a6ca90e9a489ac4e447b90e193b9fa9ebb265514793c3",
    "region": {
      "begin": "  /* ===== Revolts and descent: revolt kinds =====",
      "end": "  /* ===== end revolt kinds ===== */\n",
      "earlier": "  /* ===== Revolts and descent: revolt kinds =====\n     FBDATA.revoltKinds (data/revolt_kinds.js) is read here, through\n     FB.revoltKind and FB.startRevolt; docs/designs/war.md (Revolts and\n     descent as data) gives the record shape and the default kind,\n     commons_tax. Nothing reads the table yet: every revolt below is\n     today's commons revolt. */\n  /* ===== end revolt kinds ===== */\n"
    },
    "patches": [
      ["  FB.msg('news.rebellion.installed', 'The rebel counties of {counties} pass to {realm}, whose ruler pressed the claim.');\n  FB.msg('news.rebellion.granted', 'The rebels of {counties} win their demand from {realm}.');\n  /* A revolt's news reads its kind's own text for the moment when the kind\n     has some, otherwise the shared message. source is the revolt record or\n     the compiled kind. */\n  function notice(state, key, params, source) {\n    var kind = source && kindOf(source);\n    FB.news(state, FB.message(kind && kind.news[key] || 'news.rebellion.' + key, params));\n",
       "  function notice(state, key, params) {\n    FB.news(state, FB.message('news.rebellion.' + key, params));\n"],
      ["  /* kindId names the revolt kind whose response costs and odds apply; left\n     out, the player's terms read the commons uprising's kind and an AI\n     ruler's the default kind. */\n  FB.revoltResponseTerms = function (state, counties, rulerId, kindId) {\n",
       "  FB.revoltResponseTerms = function (state, counties, rulerId) {\n"],
      ["    var options = kindOf(kindId !== undefined ? kindId : player ? playerUprising(state) : null).player;\n",
       ""],
      ["    var talks = optionChance(options.negotiate), force = optionChance(options.suppress);\n",
       ""],
      ["      concede:Math.ceil(balance(state, rid, 'revoltConcessionGold', 180) * units * optionCost(options.concede)) + goldShare,\n      negotiate:Math.ceil(balance(state, rid, 'revoltNegotiationGold', 120) * units * optionCost(options.negotiate)) + goldShare,\n      suppress:Math.ceil(balance(state, rid, 'revoltSuppressionGold', 150) * units * optionCost(options.suppress)) + goldShare,\n",
       "      concede:Math.ceil(balance(state, rid, 'revoltConcessionGold', 180) * units) + goldShare,\n      negotiate:Math.ceil(balance(state, rid, 'revoltNegotiationGold', 120) * units) + goldShare,\n      suppress:Math.ceil(balance(state, rid, 'revoltSuppressionGold', 150) * units) + goldShare,\n"],
      ["        dip * balance(state, rid, 'revoltNegotiationDiplomacy', 0.04) - penalty * (severity - 1) + talks,\n",
       "        dip * balance(state, rid, 'revoltNegotiationDiplomacy', 0.04) - penalty * (severity - 1),\n"],
      ["      suppressionChance:FB.clamp(suppression - penalty * (severity - 1) + force, floor, suppression + Math.max(0, force)) };\n",
       "      suppressionChance:FB.clamp(suppression - penalty * (severity - 1), floor, suppression) };\n"],
      ["    if (action && !kindOf(playerUprising(state)).player[action]) {\n      // The uprising's kind does not offer this answer.\n      result.visible = false;\n      result.ready = false;\n      return result;\n    }\n",
       ""],
      ["  /* quiet leaves out the ending notice when a victory has already\n     announced it. */\n  function finish(state, group, reason, quiet) {\n    var saved = store(state), kind = kindOf(group), defeat = reason === 'defeat';\n    if (defeat && kind.defeatSupport) Object.keys(group.counties).forEach(function (pid) {\n      FB.adjustCountySupport(state, pid, kind.defeatSupport);\n    });\n",
       "  function finish(state, group, reason) {\n    var saved = store(state);\n"],
      ["    var cooldown = defeat && kind.defeatCooldown !== null ? kind.defeatCooldown :\n      kindNumber(state, group.target, kind, 'cooldownDays', 'revoltCooldownDays', 720);\n",
       "    var cooldown = balance(state, group.target, 'revoltCooldownDays', 720);\n"],
      ["    if (!quiet) notice(state, 'ended', { county:Object.keys(group.counties).map(countyName).join(', '), reason:reason }, group);\n",
       "    notice(state, 'ended', { county:Object.keys(group.counties).map(countyName).join(', '), reason:reason });\n"],
      ["  function join(state, group, pid, muster, silent) {\n",
       "  function join(state, group, pid, muster) {\n"],
      ["    var county = group.counties[pid], kind = kindOf(group);\n",
       "    var county = group.counties[pid];\n"],
      ["      if (!silent) notice(state, 'muster', {\n        county:countyName(pid), men:men, realm:FB.realmNameParam(state, state.realms[group.target]) }, group);\n",
       "      notice(state, 'muster', {\n        county:countyName(pid), men:men, realm:FB.realmNameParam(state, state.realms[group.target]) });\n"],
      ["    // A tax grievance is also a strike on collection and muster.\n    if (kind.taxBurden) {\n      FB.addModifier(state, 'commons_uprising', pid, { silent:true });\n      var effect = FB.countyModifierRecords(state, pid).filter(function (r) { return r.id === 'commons_uprising'; })[0];\n      if (effect) delete effect.endTurn;\n    }\n",
       "    FB.addModifier(state, 'commons_uprising', pid, { silent:true });\n    var effect = FB.countyModifierRecords(state, pid).filter(function (r) { return r.id === 'commons_uprising'; })[0];\n    if (effect) delete effect.endTurn;\n"],
      ["        dueTurn:state.turn + kindNumber(state, group.target, kind, 'activeDays', 'revoltActiveDays', 180) };\n",
       "        dueTurn:state.turn + balance(state, group.target, 'revoltActiveDays', 180) };\n"],
      ["  /* The default kind's entry: a commons revolt in one county. */\n  FB.startOpenRevolt = function (state, pid) { return openRevolt(state, pid, kindsCompiled().fallback, null); };\n  function openRevolt(state, pid, kind, extra) {\n",
       "  FB.startOpenRevolt = function (state, pid) {\n"],
      ["        kindNumber(state, countyRealm(state, pid), kind, 'musterSupport', 'revoltArmedSupport', -50)) return null;\n    var saved = store(state), target = targetOf(state, pid), claimant = extra && extra.claimantId || null;\n",
       "        balance(state, countyRealm(state, pid), 'revoltArmedSupport', -50)) return null;\n    var saved = store(state), target = targetOf(state, pid);\n"],
      ["    var group = Object.keys(saved.groups).map(function (id) { return saved.groups[id]; }).filter(function (row) {\n      return row.target === target && kindOf(row) === kind && (row.claimantId || null) === claimant;\n    })[0];\n",
       "    var group = Object.keys(saved.groups).map(function (id) { return saved.groups[id]; }).filter(function (row) { return row.target === target; })[0];\n"],
      ["      if (kind.id !== DEFAULT_KIND) group.kind = kind.id;\n      if (extra && extra.leaderId) group.leaderId = extra.leaderId;\n      if (claimant) group.claimantId = claimant;\n      if (extra && extra.uprisingId) group.uprisingId = extra.uprisingId;\n",
       ""],
      ["        name:countyName(pid), capital:pid, color:kind.color,\n        religion:templateFaith(state, group, kind, pid) || FB.world.byId[pid].religion,\n",
       "        name:countyName(pid), capital:pid, color:'#a94032', religion:FB.world.byId[pid].religion,\n"],
      ["      var culture = templateCulture(state, group, kind, pid);\n      if (culture) state.realms[faction].culture = state.realms[faction].ruler.culture = culture;\n",
       ""],
      ["    join(state, group, pid, true, extra && extra.silent);\n",
       "    join(state, group, pid, true);\n"],
      ["    // The commons uprising row follows a revolt of its own kind; only a\n    // privilege demand opens one for the player.\n    var current = state.collectiveDemands && state.collectiveDemands.uprising;\n    var row = current && kindOf(current) === kind ? current : null;\n    if (!current && kind.privilege && target === 'player' && FB.station.rulesRealm(state.player, state)) {\n",
       "    var row = state.collectiveDemands && state.collectiveDemands.uprising;\n    if (!row && target === 'player' && FB.station.rulesRealm(state.player, state)) {\n"],
      ["        privilegeId:kind.privilege, countyIds:[pid], visitedCountyIds:[pid], countyStates:{},\n",
       "        privilegeId:'tax_concession', countyIds:[pid], visitedCountyIds:[pid], countyStates:{},\n"],
      ["      if (kind.id !== DEFAULT_KIND) row.kind = kind.id;\n      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn,\n        dueTurn:state.turn + kindNumber(state, target, kind, 'activeDays', 'revoltActiveDays', 180) };\n    }\n",
       "      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn,\n        dueTurn:state.turn + balance(state, target, 'revoltActiveDays', 180) };\n    }\n"],
      ["            dueTurn:state.turn + kindNumber(state, target, kind, 'activeDays', 'revoltActiveDays', 180) };\n",
       "            dueTurn:state.turn + balance(state, target, 'revoltActiveDays', 180) };\n"],
      ["    return group;\n  }\n  FB.rebellionWarringRealms = function (state, warring) {\n",
       "    return group;\n  };\n  FB.rebellionWarringRealms = function (state, warring) {\n"],
      ["  /* The realm a claimant already rules, when it can take the won counties:\n     a living AI realm other than the one the rebels fought. */\n  function claimantRealm(state, group) {\n    var claimant = person(state, group.claimantId), rid = claimant && FB.realmIdForRulerCharacter(state, claimant);\n    var realm = rid && state.realms[rid];\n    return realm && realm.alive && !realm.rebelFaction && rid !== group.target ? rid : null;\n  }\n  /* A generated ruler of the template's culture, drawn as a generated\n     realm's ruler is. */\n  function templateRuler(state, culture) {\n    var year = state.date && state.date.year, age = FB.ri(20, 55);\n    return { name:FB.randomName(culture, 'm', null, state), sex:'m', culture:culture,\n      born:year === undefined ? undefined : year - age, age:age, mar:FB.ri(2, 14),\n      trait:FB.pick(FBDATA.rulerTraits), generation:1 };\n  }\n  /* The rebels hold every county they joined. A grant outcome wins the\n     kind's victory demand and leaves the counties with their holder. A land\n     outcome founds a linked story polity, passes the counties to a claimant\n     who rules a realm, or makes them independent under the kind's rebel\n     realm template. */\n",
       ""],
      ["    var kind = kindOf(group), outcome = kind.victoryOutcome;\n    if (outcome.grant) {\n      var won = Object.keys(group.counties);\n      won.forEach(function (pid) { settlement(state, pid); outcome.grant(state, group.target, kind.victory, pid, group); });\n      notice(state, 'granted', { counties:won.map(countyName).join(', '),\n        realm:FB.realmNameParam(state, state.realms[group.target]) }, group);\n      finish(state, group, 'concession', true);\n      return;\n    }\n    var claimRealm = outcome.claimant ? claimantRealm(state, group) : null;\n",
       ""],
      ["        notice(state, 'independence', { counties:component.map(countyName).join(', ') }, group);\n        continue;\n      }\n      if (claimRealm) {\n        component.forEach(function (pid) { FB.transferProvince(state, pid, claimRealm); });\n        notice(state, 'installed', { counties:component.map(countyName).join(', '),\n          realm:FB.realmNameParam(state, state.realms[claimRealm]) }, group);\n",
       "        notice(state, 'independence', { counties:component.map(countyName).join(', ') });\n"],
      ["        color:kind.independentColor, aggression:balance(state, group.target, 'revoltIndependentAggression', 0.5),\n        religion:templateFaith(state, group, kind, capital) ||\n          (FB.countyReligion ? FB.countyReligion(state, capital) : FB.world.byId[capital].religion),\n",
       "        color:'#a96f42', aggression:balance(state, group.target, 'revoltIndependentAggression', 0.5),\n        religion:FB.countyReligion ? FB.countyReligion(state, capital) : FB.world.byId[capital].religion,\n"],
      ["      // A template culture gives the new ruler that culture; without one the\n      // ruler takes the capital's, as before.\n      var culture = templateCulture(state, group, kind, capital);\n      if (culture) state.realms[id].ruler = templateRuler(state, culture);\n",
       ""],
      ["      if (kind.template.government) {\n        FB.invalidateRealmCache();\n        FB.authoritySetGovernment(state, id, kind.template.government);\n      }\n",
       ""],
      ["      // The new polity uses its capital's proper name and the normal rank label.\n      notice(state, 'independence', { counties:component.map(countyName).join(', ') }, group);\n    }\n",
       "      // The new polity uses its capital's proper name and the normal rank label.\n      notice(state, 'independence', { counties:component.map(countyName).join(', ') });\n    }\n"],
      ["    finish(state, group, 'independence', !!claimRealm);\n",
       "    finish(state, group, 'independence');\n"],
      ["              var kind = kindOf(group);\n              notice(state, 'occupied', { county:countyName(pid) }, kind);\n              // The kind's spread rule: neighbours of the same ruler below its\n              // support line join unarmed, sharing any faith or culture grievance.\n              if (kind.spreadAdjacent) Object.keys(FB.world.adj[pid] || {}).sort().forEach(function (neighbor) {\n",
       "              notice(state, 'occupied', { county:countyName(pid) });\n              Object.keys(FB.world.adj[pid] || {}).sort().forEach(function (neighbor) {\n"],
      ["                    FB.countyPopularSupport(state, neighbor) < kind.spreadSupport && !FB.hasModifier(state, 'uprising_settlement', neighbor) &&\n                    (!kind.mismatch || kind.mismatch(state, countyRealm(state, neighbor), neighbor))) join(state, group, neighbor, false);\n",
       "                    FB.countyPopularSupport(state, neighbor) < 0 && !FB.hasModifier(state, 'uprising_settlement', neighbor)) join(state, group, neighbor, false);\n"],
      ["      normalizeKind(group);\n      if (group.leaderId !== undefined && typeof group.leaderId !== 'string') delete group.leaderId;\n      if (group.claimantId !== undefined && typeof group.claimantId !== 'string') delete group.claimantId;\n      if (group.uprisingId !== undefined && typeof group.uprisingId !== 'string') delete group.uprisingId;\n",
       ""],
      ["      else normalizeKind(row);\n",
       ""],
      ["      var entry = row.countyStates && row.countyStates[pid], kind = kindOf(row);\n",
       "      var entry = row.countyStates && row.countyStates[pid];\n"],
      ["          kindNumber(state, countyRealm(state, pid), kind, 'musterSupport', 'revoltArmedSupport', -50) &&\n          !FB.countyInOpenRevolt(state, pid)) openRevolt(state, pid, kind, null);\n",
       "          balance(state, countyRealm(state, pid), 'revoltArmedSupport', -50) && !FB.countyInOpenRevolt(state, pid)) FB.startOpenRevolt(state, pid);\n"],
      ["      // Each holder's discovery threshold and eligibility are read once per\n      // scan. Other kinds are offered each county first, in id order; the\n      // default kind takes what is left.\n      var discovery = Object.create(null), eligible = Object.create(null), kinds = kindsCompiled();\n      var threshold = function (kind, holder) {\n        var key = kind.id + '\\n' + holder;\n        return key in discovery ? discovery[key] :\n          (discovery[key] = kindNumber(state, holder, kind, 'discoverySupport', 'revoltDiscoverySupport', -20));\n      };\n      var raised = function (kind, holder, pid) {\n        return grievanceHolds(state, kind, holder, pid, eligible) && FB.countyPopularSupport(state, pid) <= threshold(kind, holder);\n      };\n",
       "      // Each holder's discovery threshold is read once per scan.\n      var discovery = Object.create(null);\n"],
      ["            FB.hasModifier(state, 'uprising_settlement', pid)) return;\n        var kind = null;\n        for (var i = 0; i < kinds.scan.length && !kind; i++) if (raised(kinds.scan[i], holder, pid)) kind = kinds.scan[i];\n        if (!kind && kinds.fallback.scan && raised(kinds.fallback, holder, pid)) kind = kinds.fallback;\n        if (!kind) return;\n",
       "            FB.hasModifier(state, 'uprising_settlement', pid) || FB.hasPrivilege(state, 'confirmed_custom', pid) ||\n            FB.countyPopularSupport(state, pid) > (holder in discovery ? discovery[holder] :\n              (discovery[holder] = balance(state, holder, 'revoltDiscoverySupport', -20)))) return;\n"],
      ["          dueTurn:state.turn + kindNumber(state, holder, kind, 'warningDays', 'revoltWarningDays', 90), phase:'warning' };\n        if (kind.id !== DEFAULT_KIND) saved.warnings[pid].kind = kind.id;\n        notice(state, 'warning', { county:countyName(pid) }, kind);\n",
       "          dueTurn:state.turn + balance(state, holder, 'revoltWarningDays', 90), phase:'warning' };\n        notice(state, 'warning', { county:countyName(pid) });\n"],
      ["      var group = saved.groups[id], kind = kindOf(group);\n",
       "      var group = saved.groups[id];\n"],
      ["        if (!county.mustered && state.turn >= county.joinedTurn + kindNumber(state, group.target, kind, 'warningDays', 'revoltWarningDays', 90) &&\n            FB.countyPopularSupport(state, pid) <= kindNumber(state, countyRealm(state, pid), kind, 'musterSupport', 'revoltArmedSupport', -50)) join(state, group, pid, true);\n",
       "        if (!county.mustered && state.turn >= county.joinedTurn + balance(state, group.target, 'revoltWarningDays', 90) &&\n            FB.countyPopularSupport(state, pid) <= balance(state, countyRealm(state, pid), 'revoltArmedSupport', -50)) join(state, group, pid, true);\n"],
      ["      // The holder answers once, drawn from the kind's weights: talks,\n      // concession or force.\n      var counties = Object.keys(group.counties), quote = FB.revoltResponseTerms(state, counties, group.target, kind.id);\n      var choice = aiChoice(kind);\n      if (!choice) return;\n      var negotiate = choice.negotiate, concede = choice.concede;\n      counties.forEach(function (pid) { aiExpense(state, pid, negotiate ? 'negotiate' : concede ? 'concede' : 'suppress'); });\n      var success = concede || FB.chance(negotiate ? quote.negotiationChance : quote.suppressionChance);\n      if ((negotiate || concede) && success) {\n        counties.forEach(function (pid) { settlement(state, pid); grantDemand(state, group.target, kind, pid, group); });\n",
       "      var counties = Object.keys(group.counties), quote = FB.revoltResponseTerms(state, counties, group.target);\n      var negotiate = FB.chance(0.5);\n      counties.forEach(function (pid) { aiExpense(state, pid, negotiate ? 'negotiate' : 'suppress'); });\n      var success = FB.chance(negotiate ? quote.negotiationChance : quote.suppressionChance);\n      if (negotiate && success) {\n        counties.forEach(function (pid) { settlement(state, pid); FB.addModifier(state, 'tax_concession', pid, { silent:true }); });\n"],
      ["      } else if (!negotiate && !concede) {\n",
       "      } else if (!negotiate) {\n"],
      ["      var warning = saved.warnings[pid], holder = state.holder[pid] || state.owner[pid], kind = kindOf(warning);\n",
       "      var warning = saved.warnings[pid], holder = state.holder[pid] || state.owner[pid];\n"],
      ["          FB.countyPopularSupport(state, pid) > kindNumber(state, holder, kind, 'recoverySupport', 'revoltRecoverySupport', -10))) {\n",
       "          FB.countyPopularSupport(state, pid) > balance(state, holder, 'revoltRecoverySupport', -10))) {\n"],
      ["        // Talks before the rising, unless the kind gives them no weight.\n        if (kind.ai.negotiate > 0) {\n          var quote = FB.revoltResponseTerms(state, [pid], holder, kind.id);\n          aiExpense(state, pid, 'negotiate');\n          if (FB.chance(quote.negotiationChance)) {\n            settlement(state, pid); grantDemand(state, holder, kind, pid, null);\n            delete saved.warnings[pid];\n            notice(state, 'ai_settlement', { county:countyName(pid) }, kind);\n            return;\n          }\n",
       "        var quote = FB.revoltResponseTerms(state, [pid], holder);\n        aiExpense(state, pid, 'negotiate');\n        if (FB.chance(quote.negotiationChance)) {\n          settlement(state, pid); FB.addModifier(state, 'tax_concession', pid, { silent:true });\n          delete saved.warnings[pid];\n          notice(state, 'ai_settlement', { county:countyName(pid) });\n          return;\n"],
      ["      var muster = kindNumber(state, holder, kind, 'musterSupport', 'revoltArmedSupport', -50);\n      if (warning.phase === 'active' && FB.countyPopularSupport(state, pid) <= muster &&\n          !FB.countyInOpenRevolt(state, pid)) openRevolt(state, pid, kind, null);\n",
       "      if (warning.phase === 'active' && FB.countyPopularSupport(state, pid) <= balance(state, holder, 'revoltArmedSupport', -50) &&\n          !FB.countyInOpenRevolt(state, pid)) FB.startOpenRevolt(state, pid);\n"],
      ["        warning.phase = 'active'; warning.dueTurn = state.turn + kindNumber(state, holder, kind, 'activeDays', 'revoltActiveDays', 180);\n        if (kind.taxBurden) FB.addModifier(state, 'commons_uprising', pid, { silent:true });\n        if (FB.countyPopularSupport(state, pid) <= muster) openRevolt(state, pid, kind, null);\n",
       "        warning.phase = 'active'; warning.dueTurn = state.turn + balance(state, holder, 'revoltActiveDays', 180);\n        FB.addModifier(state, 'commons_uprising', pid, { silent:true });\n        if (FB.countyPopularSupport(state, pid) <= balance(state, holder, 'revoltArmedSupport', -50)) FB.startOpenRevolt(state, pid);\n"],
      ["        saved.cooldowns[pid] = state.turn + kindNumber(state, holder, kind, 'cooldownDays', 'revoltCooldownDays', 720); delete saved.warnings[pid];\n",
       "        saved.cooldowns[pid] = state.turn + balance(state, holder, 'revoltCooldownDays', 720); delete saved.warnings[pid];\n"]
    ]
  },
  {
    "file": "js/institutions.js",
    "sha256": "3abe5c86a92fdaa76a81021418f89df7b8c1c043d3305b8be59164ab519f9480",
    "patches": [
      ["      if (FB.normalizeRevoltKind) FB.normalizeRevoltKind(row);\n",
       ""],
      ["      warningDays:uprisingWarningDays(row),\n",
       "      warningDays:uprisingBalance('commonsUprisingWarningDays', 90),\n"],
      ["        days:entry.phase === 'petition' ? uprisingWarningDays(row)\n",
       "        days:entry.phase === 'petition' ? uprisingBalance('commonsUprisingWarningDays', 90)\n"],
      ["      days:row.stage === 'petition' ? uprisingWarningDays(row)\n",
       "      days:row.stage === 'petition' ? uprisingBalance('commonsUprisingWarningDays', 90)\n"],
      ["     The commons uprising reads its revolt kind (FBDATA.revoltKinds) through\n     js/rebellions.js. A petition takes the first other kind, in id order,\n     that demands the petitioned privilege and has its grievance in the\n     county; otherwise the default kind, which the row stores by leaving\n     `kind` out. The kind names the event queued at each moment, with the\n     shared event as fallback, its warning days and the terms of local\n     talks. docs/designs/war.md (Revolt kinds) gives the shape. */\n  function uprisingEvent(row, moment, fallback) {\n    return FB.revoltKindEvent ? FB.revoltKindEvent(row, moment, fallback) : fallback;\n  }\n  function uprisingWarningDays(row) {\n    var days = FB.revoltKindWarningDays ? FB.revoltKindWarningDays(row) : null;\n    return days === null ? uprisingBalance('commonsUprisingWarningDays', 90) : days;\n  }\n",
       "     The commons uprising reads its revolt kind (FBDATA.revoltKinds, default\n     commons_tax) here, where the incident record is made; docs/designs/war.md\n     (Revolts and descent as data) gives the shape. Nothing reads it yet. */\n"],
      ["    var kind = FB.revoltKindForDemand ? FB.revoltKindForDemand(state, 'player', pending.scopeId, pending.privilegeId) : null;\n    if (kind) row.kind = kind;\n",
       ""],
      ["    FB.queueEvent(state, uprisingEvent(row, 'warning', 'commons_uprising_warning'), uprisingContext(state, row));\n",
       "    FB.queueEvent(state, 'commons_uprising_warning', uprisingContext(state, row));\n"],
      ["    var quote = FB.revoltResponseTerms && FB.revoltResponseTerms(state, counties, rid, FB.revoltKindOf(row));\n",
       "    var quote = FB.revoltResponseTerms && FB.revoltResponseTerms(state, counties, rid);\n"],
      ["    if (row.stage === 'petition') queue(uprisingEvent(row, 'warning', 'commons_uprising_warning'));\n    if (row.stage === 'active') queue(uprisingEvent(row, 'begins', 'commons_uprising_begins'));\n",
       "    if (row.stage === 'petition') queue('commons_uprising_warning');\n    if (row.stage === 'active') queue('commons_uprising_begins');\n"],
      ["      if (row.countyStates[pid].phase === 'petition') queue(uprisingEvent(row, 'spread', 'commons_uprising_spread'), pid);\n",
       "      if (row.countyStates[pid].phase === 'petition') queue('commons_uprising_spread', pid);\n"],
      ["    row.dueTurn = state.turn + uprisingWarningDays(row);\n",
       "    row.dueTurn = state.turn + uprisingBalance('commonsUprisingWarningDays', 90);\n"],
      ["    entry.dueTurn = state.turn + uprisingWarningDays(row);\n",
       "    entry.dueTurn = state.turn + uprisingBalance('commonsUprisingWarningDays', 90);\n"],
      ["  function realmPolicyRoyal(def) {\n    return !!def && typeof def === 'object' && !Array.isArray(def) &&\n      def.institution === 'crown' &&\n      Array.isArray(def.levels) && def.levels.length > 0;\n  }\n\n",
       ""],
      ["      if (!realmPolicyRoyal(def)) continue;\n",
       "      if (!def || typeof def !== 'object' || Array.isArray(def) ||\n          def.institution !== 'crown' ||\n          !Array.isArray(def.levels) || !def.levels.length) continue;\n"],
      ["\n  /* A royal policy whose level this store keeps (`states:'levels'`); the\n     war laws keep theirs in state.warLaws (js/wars.js). */\n  function realmPolicyStored(def) {\n    return realmPolicyRoyal(def) && def.states === 'levels';\n  }\n\n  /* Catalogue reads for revolt kinds (js/rebellions.js), taken from the\n     policy table being validated: a staged mod catalogue or FBDATA. A won\n     law names a level of a stored royal policy; a won county modifier must\n     not be one this upkeep owns, since the sync below removes it from every\n     county the proclaimed level does not cover. */\n  FB.realmPolicyRoyalLevel = function (policies, policyId, levelId) {\n    var def = typeof policyId === 'string' && own(policies, policyId) ?\n      policies[policyId] : null;\n    return realmPolicyStored(def) ? realmPolicyLevelDef(def, levelId) : null;\n  };\n  FB.realmPolicyOwnsModifier = function (policies, modifierId) {\n    for (var id in policies || {}) {\n      if (!own(policies, id) || !realmPolicyRoyal(policies[id])) continue;\n      var levels = policies[id].levels;\n      for (var i = 0; i < levels.length; i++) {\n        if (levels[i] && levels[i].modifier === modifierId) return true;\n      }\n    }\n    return false;\n  };\n",
       ""],
      ["    return true;\n  };\n\n  /* A level the crown must concede: a revolt won for a law. The policy moves\n     to the level with no cost, readiness or enactment effects (the revolt's\n     own notice reports it), and its county effects follow at once. Returns\n     false for a policy or level the realm does not keep. */\n  FB.realmPolicyDecree = function (state, policyId, levelId) {\n    var entries = realmPolicyEntryList(state), def = null;\n    for (var i = 0; i < entries.length; i++) {\n      if (entries[i].id === policyId) def = entries[i].def;\n    }\n    if (!realmPolicyStored(def) || !realmPolicyLevelDef(def, levelId)) return false;\n    var store = repairRealmPolicies(state);\n    if (store[policyId] && store[policyId].level === levelId) return true;\n    store[policyId] = {\n      level:levelId, setTurn:state.turn, setYear:state.date.year\n    };\n    FB.realmPolicySync(state);\n",
       ""]
    ]
  },
  {
    "file": "js/mods.js",
    "sha256": "2665dfbfe27d4e2957128357a39b03d0d2204e162d05413d6b77ed34e3c16c42",
    "region": {
      "begin": "  /* ===== Revolts and descent: revolt kind validator =====",
      "end": "  /* ===== end revolt kind validator ===== */\n",
      "earlier": "  /* ===== Revolts and descent: revolt kind validator ===== */\n  function validateRevoltKinds(mod) {\n    return mod;\n  }\n  function applyRevoltKinds(mod) {\n    return mod;\n  }\n  /* ===== end revolt kind validator ===== */\n"
    },
    "patches": [
      ["     captivity profiles. Revolt kinds are a mod key; the other four tables\n     are not yet, so a mod naming one is still refused as unsupported. */\n",
       "     captivity profiles. They are currently inert: none of these tables is a\n     mod key yet, so a mod naming one is still refused as unsupported. */\n"]
    ]
  },
  {
    "file": "data/revolt_kinds.js",
    "sha256": "29f1fa9e5df1b00e56c54bbb966e99a89c27fd81be7a7706e212f4c16aa0f33b",
    "patches": [
      ["   kind id. The default kind is commons_tax, the commons revolt over tax\n   privileges. js/rebellions.js compiles the table (FB.revoltKind); the\n   commons uprising of js/institutions.js reads the same rows.\n   docs/designs/war.md (Revolt kinds) gives the record shape and\n   docs/MODDING.md (Revolt kinds) the fields a mod may set. Omitted thresholds\n   read the revolt balance keys of data/map_data.js. */\n",
       "   kind id. The default kind is commons_tax, today's commons revolt over tax\n   privileges. docs/designs/war.md (Revolts and descent as data) gives the\n   record shape. The table loads empty; nothing reads it yet. */\n"],
      ["  commons_tax:{\n    name:'Commons revolt',\n    desc:'The commons of a county refuse the tax burden and demand a remission. Pressed hard enough, they take up arms.',\n    grievance:{ support:'county', demand:{ kind:'privilege', id:'tax_concession' }, mismatch:null,\n      taxBurden:true, exempt:['confirmed_custom'] },\n    eligibility:{},\n    spread:{ adjacent:true, support:0 },\n    rebelRealm:{ government:null, culture:null, faith:null, color:'#a94032', independentColor:'#a96f42' },\n    victory:{ kind:'independence' },\n    defeat:{ supportChange:0 },\n    responses:{\n      player:[ { id:'concede', cost:1 }, { id:'negotiate', cost:1, chance:0 }, { id:'suppress', cost:1, chance:0 } ],\n      ai:{ negotiate:1, suppress:1, concede:0 }\n    },\n    events:{}\n  },\n",
       ""]
    ]
  },
  {
    "file": "data/technology.js",
    "sha256": "6fd22e8457b508b7eb5fc2ef60a15076a2de5c28b5a91f7895a0441f72637535",
    "patches": [
      ["      revolt_kinds:{\n        mode:'none',\n        rationale:'A revolt kind describes why and how subjects rise against a holder: their grievance, demands, rebel realm and the answers open to each side. Revolts are consequences of rule, not researched capabilities, so no kind waits on technology; the commons revolt over tax keeps its earlier terms.'\n      },\n",
       ""]
    ]
  }
];

function rebuildEarlier(row) {
  let text = source(row.file);
  if (row.region) {
    const from = text.indexOf(row.region.begin);
    const to = from < 0 ? -1 : text.indexOf(row.region.end, from);
    if (from < 0 || to < 0 || text.indexOf(row.region.begin, from + 1) >= 0) return null;
    text = text.slice(0, from) + row.region.earlier + text.slice(to + row.region.end.length);
  }
  for (const pair of row.patches) {
    if (text.split(pair[0]).length !== 2) return null;
    text = text.split(pair[0]).join(pair[1]);
  }
  return sha256(text) === row.sha256 ? text : null;
}
const EARLIER = EARLIER_SOURCES.map(function (row) { return { file:row.file, text:rebuildEarlier(row) }; });
const EARLIER_READY = EARLIER.every(function (row) { return row.text !== null; });

/* Serve the page the earlier sources: the engine before it read revolt
   kinds, the empty kind table and the technology reviews without the revolt
   kind review. Every other file is current. */
async function serveEarlierSources(page) {
  for (const row of EARLIER) {
    const body = row.text;
    await page.route('**/' + row.file, function (route) {
      return route.fulfill({ contentType:'application/javascript; charset=utf-8', body:body });
    });
  }
}

/* The documented JSON mod of docs/MODDING.md (Revolt kinds): a religious
   revolt that wins toleration and a revolt that installs a claimant. */
const KINDS_MOD = {
  name:'Revolts of faith and claim',
  modifiers:{
    granted_worship:{
      name:'Granted Worship', icon:'🕊', scope:'county',
      desc:'The holder has conceded this county’s worship to the rebels.',
      fx:{ unrest:-0.05, commonVoice:2 }
    }
  },
  revoltKinds:{
    faith_toleration:{
      name:'Rising for toleration',
      desc:'A county of another faith rises to keep its worship.',
      grievance:{ support:'county', mismatch:'faith',
        demand:{ kind:'toleration', id:'granted_worship' } },
      discoverySupport:-10,
      warningDays:60,
      spread:{ adjacent:true, support:-10 },
      rebelRealm:{ culture:'county', faith:'county', color:'#4a6fa5', independentColor:'#3f5f8f' },
      victory:{ kind:'toleration', id:'granted_worship' },
      defeat:{ supportChange:-10, cooldownDays:1080 },
      responses:{
        player:[{ id:'concede', cost:0.5 }, { id:'negotiate', chance:0.1 }],
        ai:{ negotiate:3, suppress:1 }
      },
      news:{ warning:'The faithful of {county} demand the right to keep their worship.' }
    },
    claimant_rising:{
      name:'Rising for a claimant',
      grievance:{ support:'county', demand:{ kind:'claimant' } },
      rebelRealm:{ government:'lineage_kingship', culture:'claimant', faith:'claimant' },
      victory:{ kind:'claimant' },
      responses:{ ai:{ negotiate:0, suppress:1 } },
      news:{ installed:'The counties of {counties} pass to {realm}, the claimant’s realm.' }
    }
  }
};

/* The JSON example under docs/MODDING.md, Revolt kinds. */
function documentedMod() {
  const text = source('docs/MODDING.md');
  const at = text.indexOf('\n### Revolt kinds\n');
  const open = text.indexOf('```json\n', at);
  const close = text.indexOf('\n```', open + 8);
  expect(at, 'MODDING.md has a Revolt kinds section').toBeGreaterThanOrEqual(0);
  expect(open, 'the section has a JSON example').toBeGreaterThan(at);
  return text.slice(open + 8, close);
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

/* Run fn while collecting the message keys of the news it reports. Runs in
   the page. */
function newsDuring(fn) {
  const keys = [], report = FB.news;
  FB.news = function (state, value) {
    if (value && typeof value === 'object' && typeof value.key === 'string') keys.push(value.key);
    return report.apply(this, arguments);
  };
  try { fn(); } finally { FB.news = report; }
  return keys;
}

/* Make the page helpers above callable as window.__revoltKinds. */
async function installPageHelpers(page) {
  await page.evaluate(function (sources) {
    window.__revoltKinds = {
      counties:new Function('return (' + sources.counties + ');')(),
      support:new Function('return (' + sources.support + ');')(),
      news:new Function('return (' + sources.news + ');')()
    };
  }, { counties:revoltCounties.toString(), support:setPopularSupport.toString(), news:newsDuring.toString() });
}

/* Every revolt kind the game ships: the default commons_tax and the
   historical, western, eastern and southern kinds. */
const SHIPPED_KINDS = [
  'bagaudae', 'commons_tax', 'commune_rising', 'east_ancestral_custom',
  'east_army_proclamation', 'east_boyar_rising', 'east_faction_riot',
  'east_highland_princes', 'east_native_rising', 'east_old_rites', 'east_steppe_clans',
  'east_town_assembly', 'folk_rising', 'heretic_rising', 'jarl_rising',
  'magnate_rising', 'south_alid_rising', 'south_andalusi_rising', 'south_army_mutiny',
  'south_berber_rising', 'south_homeland_rising', 'south_kharijite_rising',
  'south_nile_rising', 'south_persian_rising', 'south_syrian_rising',
  'south_teaching_rising', 'south_zanj_rising'
];

test('the shipped default revolt kind is valid and stands for every record without a kind',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const ids = Object.keys(FBDATA.revoltKinds).sort();
      const faults = [];
      ids.forEach(function (id) { faults.push.apply(faults, FB.revoltKindFaults(id, FBDATA.revoltKinds[id], FBDATA)); });
      const row = FBDATA.revoltKinds.commons_tax;
      return {
        ids:ids, faults:faults, fallback:FB.revoltKindDefault(),
        read:[FB.revoltKindOf({}), FB.revoltKindOf({ kind:'no_such_kind' }), FB.revoltKindOf(null), FB.revoltKindOf({ kind:7 })],
        unknownRow:FB.revoltKind('no_such_kind') === row,
        demand:row.grievance.demand, exempt:row.grievance.exempt, taxBurden:row.grievance.taxBurden,
        ai:row.responses.ai, colors:[row.rebelRealm.color, row.rebelRealm.independentColor],
        numbers:['warningDays', 'activeDays', 'discoverySupport', 'musterSupport', 'recoverySupport', 'cooldownDays']
          .filter(function (key) { return Object.prototype.hasOwnProperty.call(row, key); }),
        review:FBDATA.techImpactReviews.features.revolt_kinds.mode,
        outcomes:FB.revoltKindOutcomes().sort(), sources:FB.revoltKindSources().sort(),
        mismatches:FB.revoltKindMismatches().sort()
      };
    });
    expect(result.ids).toEqual(SHIPPED_KINDS);
    expect(result.faults).toEqual([]);
    expect(result.fallback).toBe('commons_tax');
    expect(result.read).toEqual(['commons_tax', 'commons_tax', 'commons_tax', 'commons_tax']);
    expect(result.unknownRow, 'an unknown kind reads as the default row').toBe(true);
    expect(result.demand).toEqual({ kind:'privilege', id:'tax_concession' });
    expect(result.exempt).toEqual(['confirmed_custom']);
    expect(result.taxBurden).toBe(true);
    expect(result.ai).toEqual({ negotiate:1, suppress:1, concede:0 });
    expect(result.colors).toEqual(['#a94032', '#a96f42']);
    expect(result.numbers, 'the default kind reads every number from the balance keys').toEqual([]);
    expect(result.review).toBe('none');
    expect(result.outcomes).toEqual(['claimant', 'independence', 'law', 'office', 'privilege', 'toleration']);
    expect(result.sources).toEqual(['claimant', 'county', 'leader']);
    expect(result.mismatches).toEqual(['culture', 'faith']);
  });

/* One season of a seeded start with staged revolts of the default kind: an
   armed revolt in a quiet county one siege step from winning, a second
   armed revolt against another owner that the AI answers, two counties that
   warn and may rise and two that warn and are offered talks. Runs in the
   page. */
function playKindSeason() {
  const s = FB.state, help = window.__revoltKinds, counties = help.counties();
  if (counties.length < 12) throw new Error('Too few AI counties to stage revolts: ' + counties.length);
  function near(pid) { return [pid].concat(Object.keys(FB.world.adj[pid] || {}).sort()); }
  const first = counties.filter(function (pid) {
    const around = near(pid);
    return !(s.armies || []).some(function (a) { return a.men > 0 && around.indexOf(a.at) >= 0; });
  })[0];
  if (!first) throw new Error('No AI county without a host at or beside it.');
  const owner = s.owner[first];
  /* Its neighbours of the same owner stay above the spread line, so the
     county is the whole revolt and its siege wins it. */
  near(first).slice(1).forEach(function (pid) {
    if (s.owner[pid] === owner && FB.countyPopularSupport(s, pid) < 0) help.support(pid, 5);
  });
  const rest = counties.filter(function (pid) { return near(first).indexOf(pid) < 0; });
  const second = rest.filter(function (pid) { return s.owner[pid] !== owner; })[0];
  if (!second) throw new Error('No AI county under another owner.');
  const others = rest.filter(function (pid) { return pid !== second; });
  const picks = [first, second].concat([1, 2, 3, 4].map(function (i) {
    return others[Math.floor(i * others.length / 5)];
  }));
  const staged = picks.map(function (pid, i) { return help.support(pid, [-90, -90, -70, -70, -30, -30][i]); });
  let won = null, answered = null, target = s.turn + 90;
  const keys = help.news(function () {
    won = FB.startOpenRevolt(s, first);
    answered = FB.startOpenRevolt(s, second);
    const record = won && won.counties[first];
    if (record) {
      record.fortLevel = 0;
      record.progress = FB.fortSiegeStatus(s, first, { fortLevel:0 }, []).required - 1;
      record.nextPulse = s.turn;
    }
    s.rebellions.nextScan = s.turn;
    s.rebellions.nextResponse = s.turn;
    for (let attempts = 0; attempts < 120 && FB.state.turn < target && !FB.state.player.dead; attempts++) {
      FB.game.passDay({ deferUi:true });
    }
  });
  const end = FB.state;
  const news = {};
  keys.forEach(function (key) {
    if (key.indexOf('news.rebellion.') === 0) news[key.slice(15)] = (news[key.slice(15)] || 0) + 1;
  });
  return {
    state:JSON.stringify(end), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
    turn:end.turn, target:target, dead:!!end.player.dead, picks:picks, staged:staged,
    armed:[!!won, !!answered, !!won && won !== answered],
    won:end.owner[first] !== owner, news:news,
    sources:{ kinds:!!(FBDATA.revoltKinds && FBDATA.revoltKinds.commons_tax),
      engine:typeof FB.revoltKindFaults === 'function', decree:typeof FB.realmPolicyDecree === 'function' }
  };
}

async function kindSeason(page, testInfo, code, earlier) {
  if (earlier) await serveEarlierSources(page);
  await openGame(page, testInfo);
  await startSeeded(page, code);
  await installPageHelpers(page);
  const run = await page.evaluate(playKindSeason);
  run.sha256 = sha256(run.state);
  run.stateBytes = Buffer.byteLength(run.state, 'utf8');
  delete run.state;
  await testInfo.attach((earlier ? 'earlier' : 'current') + '-season', {
    body:JSON.stringify(run, null, 2), contentType:'application/json'
  });
  expect(run.turn, 'the whole season passed').toBe(run.target);
  expect(run.dead).toBe(false);
  expect(run.staged, 'the staged popular support').toEqual([-90, -90, -70, -70, -30, -30]);
  expect(run.armed, 'two separate armed revolts started').toEqual([true, true, true]);
  expect(run.news.warning || 0, 'the scan warned the staged counties').toBeGreaterThanOrEqual(2);
  expect(run.news.muster || 0, 'both armed revolts mustered').toBeGreaterThanOrEqual(2);
  expect(run.news.occupied || 0, 'the rebels took the county by siege').toBeGreaterThanOrEqual(1);
  expect(run.news.independence || 0, 'the won county became independent').toBeGreaterThanOrEqual(1);
  expect(run.won, 'the won county left its owner').toBe(true);
  expect(run.sources).toEqual(earlier ? { kinds:false, engine:false, decree:false }
    : { kinds:true, engine:true, decree:true });
  delete run.sources;
  return run;
}

const SEASONS = { '867':'REVOLTS-867-farmer-london-f-Ada', '1066':'REVOLTS-1066-farmer-london-f-Ada' };
const seasons = {};
Object.keys(SEASONS).forEach(function (bookmark) {
  test.describe.serial(bookmark + ' commons revolt season under revolt kinds', function () {
    test(bookmark + ' season under the sources before revolt kinds', async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
      test.skip(!EARLIER_READY, 'A runtime file has changed past this rebuild; a later revolt contract owns its parity proof.');
      seasons[bookmark] = await kindSeason(page, testInfo, SEASONS[bookmark], true);
    });
    test(bookmark + ' season with the commons_tax kind has the identical state hash', async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
      test.skip(!EARLIER_READY, 'A runtime file has changed past this rebuild; a later revolt contract owns its parity proof.');
      expect(seasons[bookmark], 'the earlier season ran first').toBeTruthy();
      const current = await kindSeason(page, testInfo, SEASONS[bookmark], false);
      expect(current).toEqual(seasons[bookmark]);
    });
  });
});

test('a JSON mod religious revolt warns, rises with its template and wins toleration',
  async function ({ page }, testInfo) {
    const text = documentedMod();
    expect(JSON.parse(text), 'the documented example is the mod under test').toEqual(KINDS_MOD);
    await openGameWithMods(page, testInfo, [text]);
    const admission = await page.evaluate(function () {
      function snapshot() {
        return { data:JSON.stringify(FBDATA), rng:FB.getRngState(), uid:FB.getUidCounter() };
      }
      function mod(id, row) {
        const kinds = {};
        kinds[id] = row;
        return { name:'Revolt kind variant ' + id, revoltKinds:kinds };
      }
      function asking(demand) { return { name:'Variant', grievance:{ support:'county', demand:demand } }; }
      const before = snapshot();
      const accepted = FB.mods.validate(mod('law_rising', asking({ kind:'law', id:'religious_tolerance', level:'tolerated_minorities' })));
      const refused = {
        unknown_modifier:mod('unknown_modifier', asking({ kind:'toleration', id:'no_such_modifier' })),
        royal_modifier:mod('royal_modifier', asking({ kind:'toleration', id:'tolerated_minorities' })),
        war_law:mod('war_law', asking({ kind:'law', id:'internal_peace', level:'prohibited' })),
        odd_field:mod('odd_field', { name:'Odd', mood:1 }),
        bad_answer:mod('bad_answer', { name:'Bribe', responses:{ player:[{ id:'bribe' }] } }),
        bad_era:mod('bad_era', { name:'Era', eligibility:{ eras:['no_such_era'] } }),
        commons_tax:{ name:'Revolt kind removal', revoltKinds:{ commons_tax:null } }
      };
      const messages = {};
      Object.keys(refused).forEach(function (id) { messages[id] = FB.mods.validate(refused[id]).join(' '); });
      const after = snapshot();
      return {
        accepted:accepted, messages:messages,
        pure:before.data === after.data && before.rng === after.rng && before.uid === after.uid,
        loaded:[FB.revoltKind('faith_toleration').name, FB.revoltKind('claimant_rising').name],
        modifier:FBDATA.modifiers.granted_worship && FBDATA.modifiers.granted_worship.scope
      };
    });
    expect(admission.accepted).toEqual([]);
    Object.keys(admission.messages).forEach(function (id) {
      expect(admission.messages[id], id + ' is refused').toContain(id);
    });
    expect(admission.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    expect(admission.loaded).toEqual(['Rising for toleration', 'Rising for a claimant']);
    expect(admission.modifier).toBe('county');

    await startSeeded(page, 'REVOLTS-867-farmer-london-f-Ada');
    await installPageHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, help = window.__revoltKinds, counties = help.counties();
      function holderOf(pid) { return s.holder[pid] || s.owner[pid]; }
      const faiths = Object.keys(FBDATA.religions).sort().filter(function (id) { return FB.faithExists(id, s); });
      /* A county without the grievance whose holder is then given a faith
         outside the county's fold. */
      let pid = null, faith = null;
      for (const id of counties) {
        const theirs = FB.countyReligion(s, id);
        const other = theirs && faiths.filter(function (f) { return f !== theirs && !FB.faithInFold(s, f, theirs); })[0];
        if (other && !FB.revoltKindEligible(s, 'faith_toleration', holderOf(id), id)) { pid = id; faith = other; break; }
      }
      if (!pid) throw new Error('No county to stage a faith grievance.');
      const holder = holderOf(pid);
      s.realms[holder].religion = faith;
      const eligible = FB.revoltKindEligible(s, 'faith_toleration', holder, pid);
      const control = counties.filter(function (id) {
        return holderOf(id) !== holder && !FB.revoltKindEligible(s, 'faith_toleration', holderOf(id), id);
      })[0];
      const support = [help.support(pid, -15), help.support(control, -15)];
      s.rebellions.nextScan = s.turn;
      const scanNews = help.news(function () { FB.rebellionsDay(s); });
      const warning = s.rebellions.warnings[pid] || null;
      const warned = warning ? { kind:warning.kind, of:FB.revoltKindOf(warning),
        days:warning.dueTurn - warning.startedTurn, phase:warning.phase } : null;
      const controlWarned = !!s.rebellions.warnings[control];

      delete s.rebellions.warnings[pid];
      help.support(pid, -60);
      const group = FB.startRevolt(s, 'faith_toleration', [pid]);
      const faction = group && s.realms[group.faction];
      const armed = group ? { kind:group.kind, of:FB.revoltKindOf(group), color:faction.color,
        religion:faction.religion, culture:faction.culture || null,
        countyReligion:FB.countyReligion(s, pid), countyCulture:FB.countyCulture(s, pid),
        host:s.armies.some(function (a) { return a.rebellionId === group.id && a.at === pid && a.men > 0; }) } : null;

      Object.keys(group.counties).forEach(function (id) { group.counties[id].occupied = true; });
      const victoryNews = help.news(function () { FB.rebellionsAfterArmies(s); });
      const won = { open:!!FB.rebellionById(s, group.id), granted:FB.hasModifier(s, 'granted_worship', pid),
        settled:FB.hasModifier(s, 'uprising_settlement', pid), holder:holderOf(pid) === holder,
        faction:!!s.realms[group.faction], hosts:s.armies.some(function (a) { return a.rebellionId === group.id; }) };

      /* A won law moves a stored royal policy; a war law is not one. */
      const stored = FB.realmPolicyList(s).some(function (entry) { return entry.id === 'religious_tolerance'; });
      const decree = FB.realmPolicyDecree(s, 'religious_tolerance', 'tolerated_minorities');
      const law = { stored:stored, decree:decree, level:FB.realmPolicyLevelId(s, 'religious_tolerance'),
        warLaw:FB.realmPolicyDecree(s, 'internal_peace', 'prohibited') };
      return { eligible:eligible, support:support, scanNews:scanNews, warned:warned,
        controlWarned:controlWarned, armed:armed, victoryNews:victoryNews, won:won, law:law };
    });
    expect(result.eligible, 'a holder of another fold gives the county a faith grievance').toBe(true);
    expect(result.support).toEqual([-15, -15]);
    expect(result.warned, 'the religious kind warns at its own threshold').toEqual({
      kind:'faith_toleration', of:'faith_toleration', days:60, phase:'warning' });
    expect(result.scanNews).toContain('news.revolt_kind.faith_toleration.warning');
    expect(result.controlWarned, 'a county without the grievance does not warn').toBe(false);
    expect(result.armed).not.toBeNull();
    expect(result.armed.kind).toBe('faith_toleration');
    expect(result.armed.of).toBe('faith_toleration');
    expect(result.armed.color).toBe('#4a6fa5');
    expect(result.armed.religion, 'the rebels keep the county faith').toBe(result.armed.countyReligion);
    if (result.armed.countyCulture) expect(result.armed.culture).toBe(result.armed.countyCulture);
    expect(result.armed.host).toBe(true);
    expect(result.victoryNews).toContain('news.rebellion.granted');
    expect(result.victoryNews).not.toContain('news.rebellion.independence');
    expect(result.won).toEqual({ open:false, granted:true, settled:true, holder:true, faction:false, hosts:false });
    expect(result.law.warLaw, 'a war law is not decreed through the royal policy store').toBe(false);
    expect(result.law.decree).toBe(result.law.stored);
    if (result.law.stored) expect(result.law.level).toBe('tolerated_minorities');
  });

test('a JSON mod claimant revolt needs a claimant and installs one',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify(KINDS_MOD)]);
    await startSeeded(page, 'REVOLTS-867-farmer-london-f-Ada');
    await installPageHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, help = window.__revoltKinds, counties = help.counties();
      const pid = counties[0], owner = s.owner[pid];
      help.support(pid, -60);
      const without = FB.startRevolt(s, 'claimant_rising', [pid]);
      /* The monthly scan has no claimant to offer, so it opens another kind. */
      s.rebellions.nextScan = s.turn;
      FB.rebellionsDay(s);
      const scanned = s.rebellions.warnings[pid] ? FB.revoltKindOf(s.rebellions.warnings[pid]) : null;
      delete s.rebellions.warnings[pid];

      /* A claimant who rules another realm takes the won county into it. */
      let ruler = null, rid = null;
      const realms = Object.keys(s.realms).sort().filter(function (id) {
        const r = s.realms[id];
        return r && r.alive && !r.rebelFaction && id !== 'player' && id !== owner;
      });
      for (const id of realms) {
        const c = FB.materializeRealmRuler(s, id);
        if (c && !c.dead && FB.realmIdForRulerCharacter(s, c.id) === id) { ruler = c; rid = id; break; }
      }
      if (!ruler) throw new Error('No ruling claimant.');
      const group = FB.startRevolt(s, 'claimant_rising', [pid], { claimantId:ruler.id });
      const faction = group && s.realms[group.faction];
      const raised = group ? { kind:group.kind, claimant:group.claimantId, culture:faction.culture || null,
        religion:faction.religion } : null;
      Object.keys(group.counties).forEach(function (id) { group.counties[id].occupied = true; });
      const installedNews = help.news(function () { FB.rebellionsAfterArmies(s); });
      const installed = { owner:s.owner[pid] === rid, open:!!FB.rebellionById(s, group.id) };

      /* A claimant who rules nothing heads a new realm of the template. */
      const pid2 = counties.filter(function (id) {
        return id !== pid && s.owner[id] !== owner && s.owner[id] !== rid;
      })[0];
      const owner2 = s.owner[pid2];
      help.support(pid2, -60);
      /* Prefer a claimant of another culture than the county's, so the new
         realm's culture shows where it came from. */
      let claimantId = null;
      for (const id of Object.keys(s.chars).sort()) {
        const c = s.chars[id];
        if (id === s.player.charId || !c || c.dead || typeof c.culture !== 'string' || typeof c.religion !== 'string' ||
            !FB.faithExists(c.religion, s) || FB.realmIdForRulerCharacter(s, id)) continue;
        if (!claimantId) claimantId = id;
        if (c.culture !== FB.countyCulture(s, pid2)) { claimantId = id; break; }
      }
      if (!claimantId) throw new Error('No claimant without a realm.');
      const claimant = s.chars[claimantId];
      const group2 = FB.startRevolt(s, 'claimant_rising', [pid2], { claimantId:claimantId });
      Object.keys(group2.counties).forEach(function (id) { group2.counties[id].occupied = true; });
      const freeNews = help.news(function () { FB.rebellionsAfterArmies(s); });
      const realmId = s.owner[pid2], realm = s.realms[realmId];
      const government = realm && FB.political.government(s, { kind:'realm', id:realmId });
      return {
        without:without, scanned:scanned, ruler:{ culture:ruler.culture, religion:ruler.religion },
        raised:raised, installedNews:installedNews, installed:installed,
        free:{ changed:realmId !== owner2, generated:realmId.indexOf('free_') === 0,
          form:government ? government.formId : null, religion:realm.religion,
          culture:FB.realmCultureId(s, realmId), claimant:{ culture:claimant.culture, religion:claimant.religion },
          open:!!FB.rebellionById(s, group2.id) },
        freeNews:freeNews
      };
    });
    expect(result.without, 'a claimant kind does not start without a claimant').toBeNull();
    expect(result.scanned, 'the scan warns the county').toBeTruthy();
    expect(result.scanned, 'the scan never opens a claimant kind').not.toBe('claimant_rising');
    expect(result.raised).toEqual({ kind:'claimant_rising', claimant:expect.any(String),
      culture:result.ruler.culture, religion:result.ruler.religion });
    expect(result.installedNews).toContain('news.revolt_kind.claimant_rising.installed');
    expect(result.installed).toEqual({ owner:true, open:false });
    expect(result.free.changed).toBe(true);
    expect(result.free.generated).toBe(true);
    expect(result.free.form).toBe('lineage_kingship');
    expect(result.free.religion).toBe(result.free.claimant.religion);
    expect(result.free.culture).toBe(result.free.claimant.culture);
    expect(result.free.open).toBe(false);
    expect(result.freeNews).toContain('news.rebellion.independence');
  });

test('AI holders answer revolts with one draw from the kind weights',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startSeeded(page, 'REVOLTS-867-farmer-london-f-Ada');
    await installPageHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, help = window.__revoltKinds, counties = help.counties();
      const rows = {
        weights_talks:{ name:'Talks first', grievance:{ support:'county' },
          responses:{ ai:{ negotiate:3, suppress:1 } } },
        weights_force:{ name:'Force only', grievance:{ support:'county' },
          responses:{ ai:{ negotiate:0, suppress:1 } } },
        weights_concede:{ name:'Concession', grievance:{ support:'county',
          demand:{ kind:'privilege', id:'tax_concession' } }, responses:{ ai:{ negotiate:0, suppress:0, concede:1 } } }
      };
      const faults = [];
      Object.keys(rows).forEach(function (id) {
        faults.push.apply(faults, FB.revoltKindFaults(id, rows[id], FBDATA));
        FBDATA.revoltKinds[id] = rows[id];
      });
      FB.revoltKindsChanged();
      const saved = s.rebellions, rng = FB.rng;
      saved.nextScan = s.turn + 1000;
      saved.nextResponse = s.turn + 1000;
      /* One daily pass with the draws taken from the queue, then 0.99. */
      function answer(queue) {
        let draws = 0;
        FB.rng = function () { draws++; return queue.length ? queue.shift() : 0.99; };
        try { FB.rebellionsDay(s); } finally { FB.rng = rng; }
        return draws;
      }
      const picks = [0, 1, 2, 3, 4, 5].map(function (i) { return counties[Math.floor(i * counties.length / 6)]; });
      const out = { faults:faults };
      [['talks', 'weights_talks', [0.6, 0.99]], ['commons', null, [0.6, 0.99]],
        ['force', 'weights_force', [0.1, 0.99]], ['concede', 'weights_concede', [0.6]]].forEach(function (row, i) {
        const pid = picks[i];
        help.support(pid, -55);
        const group = row[1] ? FB.startRevolt(s, row[1], [pid]) : FB.startOpenRevolt(s, pid);
        if (!group) throw new Error('No ' + row[0] + ' revolt started.');
        group.startedTurn = s.turn - 30;
        const before = FB.countySupportBase(s, pid);
        const draws = answer(row[2].slice());
        out[row[0]] = { kind:FB.revoltKindOf(group), draws:draws, open:!!FB.rebellionById(s, group.id),
          attempted:!!group.responseAttempted, before:before, after:FB.countySupportBase(s, pid),
          expense:FB.hasModifier(s, 'uprising_response_cost', pid), settled:FB.hasModifier(s, 'uprising_settlement', pid),
          concession:FB.hasModifier(s, 'tax_concession', pid) };
      });

      /* Talks over a warning run only for a kind that weighs them. */
      Object.keys(saved.warnings).forEach(function (pid) { delete saved.warnings[pid]; });
      const quiet = picks[4], talked = picks[5];
      [quiet, talked].forEach(function (pid) {
        help.support(pid, -30);
        saved.warnings[pid] = { holder:s.holder[pid] || s.owner[pid], startedTurn:s.turn - 30,
          dueTurn:s.turn + 60, phase:'warning' };
      });
      saved.warnings[quiet].kind = 'weights_force';
      saved.nextResponse = s.turn;
      const draws = answer([0.99]);
      function warned(pid) {
        const w = saved.warnings[pid];
        return w ? { kind:FB.revoltKindOf(w), attempted:!!w.attempted,
          expense:FB.hasModifier(s, 'uprising_response_cost', pid) } : null;
      }
      out.warnings = { draws:draws, quiet:warned(quiet), talked:warned(talked) };
      return out;
    });
    expect(result.faults).toEqual([]);
    function suppressedFailed(row) { return Math.max(-100, row.before - 30); }
    expect(result.talks, 'weights 3:1 and a roll of 0.6 open talks, which fail without a support change')
      .toMatchObject({ kind:'weights_talks', draws:2, open:true, attempted:true, expense:true, settled:false });
    expect(result.talks.after).toBe(result.talks.before);
    expect(result.commons, 'the default weights 1:1 and a roll of 0.6 choose force, which fails')
      .toMatchObject({ kind:'commons_tax', draws:2, open:true, attempted:true, expense:true, settled:false });
    expect(result.commons.after).toBe(suppressedFailed(result.commons));
    expect(result.force, 'weights 0:1 choose force even on a low roll')
      .toMatchObject({ kind:'weights_force', draws:2, open:true, attempted:true, expense:true, settled:false });
    expect(result.force.after).toBe(suppressedFailed(result.force));
    expect(result.concede, 'a concession needs no second draw and grants the demand')
      .toMatchObject({ kind:'weights_concede', draws:1, open:false, attempted:true, expense:true,
        settled:true, concession:true });
    expect(result.concede.after).toBe(result.concede.before);
    expect(result.warnings).toEqual({ draws:1,
      quiet:{ kind:'weights_force', attempted:true, expense:false },
      talked:{ kind:'commons_tax', attempted:true, expense:true } });
  });

test('a saved revolt without a known kind restores as commons_tax',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startSeeded(page, 'REVOLTS-867-farmer-london-f-Ada');
    await installPageHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, help = window.__revoltKinds, counties = help.counties();
      const first = counties[0];
      const second = counties.filter(function (pid) { return s.owner[pid] !== s.owner[first]; })[0];
      const warned = counties.filter(function (pid) { return pid !== first && pid !== second; }).slice(0, 2);
      [first, second].forEach(function (pid) { help.support(pid, -60); });
      const a = FB.startOpenRevolt(s, first), b = FB.startOpenRevolt(s, second);
      warned.forEach(function (pid) {
        help.support(pid, -30);
        s.rebellions.warnings[pid] = { holder:s.holder[pid] || s.owner[pid], startedTurn:s.turn,
          dueTurn:s.turn + 90, phase:'warning' };
      });
      /* The save of an earlier version: no kind on any record, then a kind
         the catalogue no longer has, the default id written out and a
         malformed id. */
      const data = JSON.parse(FB.save.serialize());
      const saved = data.state.rebellions;
      const plain = !Object.prototype.hasOwnProperty.call(saved.groups[a.id], 'kind') &&
        !Object.prototype.hasOwnProperty.call(saved.warnings[warned[0]], 'kind');
      saved.groups[b.id].kind = 'vanished_kind';
      saved.warnings[warned[0]].kind = 'commons_tax';
      saved.warnings[warned[1]].kind = 7;
      FB.save.restore(data);
      const restored = FB.state.rebellions;
      function read(record) {
        return record ? { kind:FB.revoltKindOf(record), field:Object.prototype.hasOwnProperty.call(record, 'kind') } : null;
      }
      return { plain:plain, a:read(restored.groups[a.id]), b:read(restored.groups[b.id]),
        c:read(restored.warnings[warned[0]]), d:read(restored.warnings[warned[1]]),
        hosts:FB.state.armies.filter(function (host) { return host.rebellionId === b.id; }).length };
    });
    expect(result.plain, 'default records are saved without a kind').toBe(true);
    const plain = { kind:'commons_tax', field:false };
    expect({ a:result.a, b:result.b, c:result.c, d:result.d }).toEqual({ a:plain, b:plain, c:plain, d:plain });
    expect(result.hosts, 'the restored revolt keeps its host').toBe(1);
  });
