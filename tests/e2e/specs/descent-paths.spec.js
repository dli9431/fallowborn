'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/descent_paths.js',
  'data/technology.js',
  'data/political_institutions.js',
  'data/events_war.js',
  'data/events_common.js',
  'data/events_noble.js',
  'data/events_world.js',
  'js/station.js',
  'js/rise_herds.js',
  'js/world.js',
  'js/economy.js',
  'js/events.js',
  'js/wars.js',
  'js/mods.js',
  'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { unlockStartTier, startDeterministicGame } = require('../support/game/start');

/* Descent paths (docs/designs/descent.md, Descent paths): the six default
   rows reproduce the title lapse, submission, attainder, distraint,
   devastation and loss of all land on fixed scenarios, and two paths imported
   from a JSON mod (clientage in place of homage, tax-farm forfeiture in place
   of the bailiffs) apply to their government forms with their events. */

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}
function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/* The protected default rows, one per step. */
const DEFAULT_ROWS = {
  default_lapse:'lapse',
  default_submission:'submission',
  default_attainder:'attainder',
  default_distraint:'distraint',
  default_devastation:'devastation',
  default_land_loss:'land_loss'
};
/* The shipped rows for other traditions and governments, whose behaviour
   descent-paths-content.spec.js covers. */
const TRADITION_ROWS = [
  'rd11_byzantine_land_loss', 'rd11_byzantine_lapse', 'rd11_custom_attainder',
  'rd11_custom_submission', 'rd11_late_roman_attainder', 'rd11_late_roman_distraint',
  'rd11_mobile_submission', 'rd11_muslim_attainder', 'rd11_muslim_distraint',
  'rd11_roman_civic_distraint', 'rd11_steppe_clientage', 'rd11_steppe_tribute'
];
const SHIPPED_ROWS = Object.keys(DEFAULT_ROWS).concat(TRADITION_ROWS).sort();

/* The sources as they were before the descent paths were read, rebuilt from
   the current files. Each span runs from its start anchor (unique in the
   file) to the next end anchor and is replaced by the earlier text; each
   rebuilt file must hash to the earlier file exactly. */
const EARLIER_SHA256 = {
  'js/wars.js':'4384d9b787df1684ecd3580613d0435b5f54056798433b48913c79f75527625b',
  'js/economy.js':'c25c101d42c41b5260daf88aded6832de18909b65c5fe6f004d3655ae69f6f14',
  'js/main.js':'0d9c955941dd7f8680cbca18bb7946bd700239b5e42abe33798a04f5f200dee2',
  'js/mods.js':'2665dfbfe27d4e2957128357a39b03d0d2204e162d05413d6b77ed34e3c16c42',
  'data/technology.js':'6fd22e8457b508b7eb5fc2ef60a15076a2de5c28b5a91f7895a0441f72637535',
  'data/descent_paths.js':'6a9e386225ab55e2c2ed77443888573349580180af40e139cd54a30713e8a79a'
};
const EARLIER_DESCENT_PATHS = [
  '/* Descent paths: how a house falls at each step of the way down (title',
  '   lapse, submission, attainder, distraint, devastation and loss of all',
  '   land), keyed by permanent path id, with one default row per step.',
  '   docs/designs/descent.md (Revolts and descent as data) gives the record',
  '   shape. The table loads empty; nothing reads it yet. */',
  'window.FBDATA = window.FBDATA || {};',
  '',
  'FBDATA.descentPaths = {',
  '  /* ----- Default descent paths ----- */',
  '  /* ----- end default descent paths ----- */',
  '',
  '  /* ----- Descent paths by tradition and government ----- */',
  '  /* ----- end descent paths by tradition and government ----- */',
  '};',
  ''
].join('\n');
const EARLIER_SPANS = [
  { file:'js/wars.js', start:'  /* ===== Revolts and descent: descent steps =====\n',
    end:'  const outcome = FB.warOutcome;\n', earlier:[
      '  /* ===== Revolts and descent: descent steps =====',
      '     FB.descentPathFor reads FBDATA.descentPaths (data/descent_paths.js) for',
      '     the descent steps of js/world.js: submission (FB.maybeOfferSubmission,',
      '     called below), attainder (the attainder_* handlers in FB.fns),',
      '     devastation (FB.devastationSeason), loss of all land (FB.loseAllLand)',
      '     and the title lapse (FB.checkTierPromotions). Distraint has its own',
      '     region in js/economy.js. docs/designs/descent.md (Revolts and descent as',
      '     data) gives the shape. Nothing reads it yet. */',
      '  /* ===== end descent steps ===== */',
      ''] },
  { file:'js/economy.js', start:'  /* ===== Revolts and descent: distraint descent path =====\n',
    end:'  function defaultedLoans(state) {\n', earlier:[
      '  /* ===== Revolts and descent: distraint descent path =====',
      '     The distraint step reads its descent path (FBDATA.descentPaths, default',
      '     row default_distraint) here: the seizure order and the last-claim event',
      '     by station in FB.fns.distraint_seize. docs/designs/descent.md (Revolts',
      '     and descent as data) gives the shape. Nothing reads it yet. */',
      '  /* ===== end distraint descent path ===== */',
      ''] },
  { file:'js/economy.js', start:'  /* Each kind of asset the bailiffs may take',
    end:'    let remaining = value;\n', earlier:[
      '  /* take one asset — the cheapest holding, else animals up to the sum owed,',
      '     else one land plot — against the open defaults; returns the gold value',
      '     applied, 0 when nothing is left */',
      '  function seizeOneAsset(state) {',
      '    const holdings = FB.holdingList(state);',
      '    const plots = FB.landPlots(state);',
      '    let value = 0;',
      '    if (holdings.length) {',
      '      let bestId = null, bestCost = Infinity;',
      '      for (const id of holdings) {',
      '        const def = FBDATA.holdings[id];',
      '        const cost = def && def.cost ? def.cost : 20;',
      '        if (cost < bestCost) { bestCost = cost; bestId = id; }',
      '      }',
      '      holdings.splice(holdings.indexOf(bestId), 1);',
      '      value = bestCost;',
      '      FB.news(state, FB.msg(\'news.finance.distraint_holding\',',
      '        \'⚖ The bailiffs take {asset} against the debt.\',',
      '        { asset: FB.dataParam(\'holding\', bestId) }));',
      '    } else if (FB.riseHerds.total(state)) {',
      '      value = FB.riseHerds.seize(state, totalDefaultDue(state));',
      '    } else if (plots.length) {',
      '      plots.splice(0, 1);',
      '      value = FB.landPlotCost ? FB.landPlotCost() : 120;',
      '      FB.news(state, FB.msg(\'news.finance.distraint_plot\',',
      '        \'⚖ The bailiffs mark off a family plot against the debt.\', {}));',
      '    } else {',
      '      return 0;',
      '    }',
      ''] },
  { file:'js/economy.js', start:'  FB.fns.distraint_can_yield = function (state) {\n',
    end:'  /* the sentence served: ', earlier:[
      '  FB.fns.distraint_can_yield = function (state) {',
      '    return FB.holdingList(state).length > 0 || FB.landPlots(state).length > 0 ||',
      '      FB.riseHerds.total(state) > 0;',
      '  };',
      '  /* the voluntary version: one asset handed over quietly, no writ served */',
      '  FB.fns.distraint_yield_one = function (state) {',
      '    if (!FB.fns.distraint_can_yield(state)) return;',
      '    seizeOneAsset(state);',
      '    if (totalDefaultDue(state) <= 0.01) {',
      '      FB.news(state, FB.msg(\'news.finance.distraint_cleared\',',
      '        \'⚖ The distraint is satisfied; what is left is yours again.\', {}));',
      '    }',
      '  };',
      ''] },
  { file:'js/economy.js', start:'  FB.fns.distraint_seize = function (state) {\n',
    end:'  /* flight preserves freedom and tier', earlier:[
      '  FB.fns.distraint_seize = function (state) {',
      '    const p = state.player;',
      '    delete p.flags.debt_distraint;',
      '    let guard = 0;',
      '    while (totalDefaultDue(state) > 0.01 && guard++ < 50) {',
      '      if (!seizeOneAsset(state)) break;',
      '    }',
      '    if (totalDefaultDue(state) <= 0.01) {',
      '      FB.news(state, FB.msg(\'news.finance.distraint_cleared\',',
      '        \'⚖ The distraint is satisfied; what is left is yours again.\', {}));',
      '    } else {',
      '      const eventId = FB.station.isGentry(p, state) ? \'manor_forfeit\' :',
      '        (FB.station.isFreeholder(p, state) ? \'bondage_sentence\' : \'debt_labor_sentence\');',
      '      FB.queueEvent(state, eventId, {});',
      '    }',
      '  };',
      '  /* One settlement handler, three station-specific scenes: manor forfeiture,',
      '     enserfment, or extraordinary labor at the serf floor. */',
      '  FB.fns.bondage_submit = function (state) {',
      '    const p = state.player;',
      '    for (const loan of defaultedLoans(state)) { loan.status = \'settled\'; loan.face = 0; }',
      '    delete p.flags.debt_distraint;',
      '    if (FB.station.isGentry(p, state)) {',
      '      p.manor = null;',
      '      FB.setPlayerTier(state, 1);',
      '      const rank = FB.risePaths.title(state, 1);',
      '      FB.news(state, rank ? FB.msg(\'news.economy.bondage_land\',',
      '        \'⛓ Your recognized land passes to the creditor. The debt is cleared, and the family falls to the rank of {rank}.\', { rank:rank })',
      '        : FB.msg(\'news.economy.bondage_gentry\',',
      '          \'⛓ The {term:manor} passes to the creditor. The debt is extinguished, and the family falls to freeholder.\', {}));',
      '    } else if (FB.station.isFreeholder(p, state)) {',
      '      FB.setPlayerTier(state, 0, { tenureFormationReason: \'debt_bondage\' });',
      '      FB.news(state, FB.msg(\'news.economy.bondage\',',
      '        \'⛓ The court binds your family to the land for the debt. You are the lord’s now, body and plow.\', {}));',
      '    } else {',
      '      p.prestige = Math.max(0, p.prestige - 5);',
      '      FB.news(state, FB.msg(\'news.economy.bondage_serf\',',
      '        \'⛓ Extraordinary labor in the lord’s fields clears the debt without changing the family’s station.\', {}));',
      '    }',
      '  };',
      ''] },
  { file:'js/main.js', start:'    if (!isFinite(Number(lapse.since))) return true;\n',
    end:'  function checkPromotionsWhenChanged(s, force) {\n', earlier:[
      '    if (!isFinite(Number(lapse.since))) return true;',
      '    const B = FBDATA.balance;',
      '    const days = s.turn - lapse.since;',
      '    if (days >= (B.titleLapseDemoteDays || 540)) return true;',
      '    return !lapse.warned && days >= (B.titleLapseWarnDays || 180);',
      '  }',
      '',
      ''] },
  { file:'js/mods.js', start:'  /* Revolts and descent. validateBeforeApply calls validateRevoltsAndDescent',
    end:'  function validateRevoltsAndDescent(mod) {\n', earlier:[
      '  /* Revolts and descent. validateBeforeApply calls validateRevoltsAndDescent',
      '     after figures and garments; M.apply calls applyRevoltsAndDescent after',
      '     the mod balance layer. Each labelled region below owns one table: revolt',
      '     kinds, historical uprisings, breakaway profiles, descent paths and',
      '     captivity profiles. They are currently inert: none of these tables is a',
      '     mod key yet, so a mod naming one is still refused as unsupported. */',
      ''] },
  { file:'js/mods.js', start:'  /* ===== Revolts and descent: descent path validator =====',
    end:'  /* ===== Revolts and descent: captivity profile validator =====', earlier:[
      '  /* ===== Revolts and descent: descent path validator ===== */',
      '  function validateDescentPaths(mod) {',
      '    return mod;',
      '  }',
      '  function applyDescentPaths(mod) {',
      '    return mod;',
      '  }',
      '  /* ===== end descent path validator ===== */',
      '',
      ''] },
  { file:'data/technology.js', start:'      descent_paths:{\n',
    end:'      /* ----- end revolts and descent reviews ----- */', earlier:[] }
];

/* The earlier files by name, or null once a later change to any of them
   leaves this rebuild without its anchors. */
function earlierSources() {
  const out = { 'data/descent_paths.js':EARLIER_DESCENT_PATHS };
  for (const span of EARLIER_SPANS) {
    let text = Object.prototype.hasOwnProperty.call(out, span.file) ? out[span.file] : source(span.file);
    const from = text.indexOf(span.start);
    if (from < 0 || text.indexOf(span.start, from + 1) >= 0) return null;
    const to = text.indexOf(span.end, from);
    if (to < 0) return null;
    text = text.slice(0, from) + span.earlier.join('\n') + text.slice(to);
    out[span.file] = text;
  }
  for (const file of Object.keys(EARLIER_SHA256)) {
    if (sha256(out[file]) !== EARLIER_SHA256[file]) return null;
  }
  return out;
}
const EARLIER = earlierSources();

async function serveEarlierSources(page) {
  for (const file of Object.keys(EARLIER)) {
    const body = EARLIER[file];
    await page.route('**/' + file, function (route) {
      return route.fulfill({ contentType:'application/javascript', body:body });
    });
  }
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

/* Page helpers, as window.__descentPaths: a clean, paused, independent count
   at home, a stub realm, defaulted loans and queue reads. */
async function installHelpers(page) {
  await page.evaluate(function () {
    window.__descentPaths = {
      resetLanded:function (s) {
        var p = s.player, me = s.chars[p.charId], homeId = p.provinceId;
        FB.game.setPaused(true);
        FB.game.observe = false;
        p.dead = false;
        p.tier = 4;
        p.liege = null;
        p.provs = [homeId];
        p.travel = null;
        p.war = null;
        p.greatHolyWar = null;
        p.gold = 100;
        p.prestige = 100;
        FB.setCountySupport(s, homeId, 30);
        p.flags = {};
        delete me.bishopric;
        delete me.restorationRight;
        delete p.titleLapse;
        s.greatHolyWar = null;
        s.armies = [];
        for (var rid in s.realms) {
          if (s.realms[rid]) s.realms[rid].war = null;
        }
        s.owner[homeId] = 'player';
        s.holder[homeId] = 'player';
        s.dev[homeId] = 8;
        FB.foundPlayerRealm(s);
        s.realms.player.rank = 1;
        s.realms.player.liege = null;
        s.realms.player.capital = homeId;
        FB.invalidateRealmCache();
        return homeId;
      },
      makeRealm:function (s, id, name, rank, liege, capital) {
        var me = s.chars[s.player.charId];
        s.realms[id] = { id:id, name:name, color:'#7a3f35', capital:capital, aggression:0, rank:rank,
          liege:liege, alive:true, favor:0, religion:me.religion,
          ruler:{ name:name + ' Ruler', sex:'m', culture:me.culture, age:40, mar:7, trait:'ambitious', generation:1 } };
      },
      /* Six settled counties of strength 12 for a greater realm. */
      endow:function (s, id, homeId) {
        var settled = FB.world.provs.filter(function (province) {
          return !province.wasteland && province.id !== homeId;
        });
        for (var i = 0; i < 6; i++) {
          s.owner[settled[i].id] = id;
          s.holder[settled[i].id] = id;
          s.dev[settled[i].id] = 12;
        }
        FB.invalidateRealmCache();
      },
      defaultedLoan:function (s, id, face, defaultTurn) {
        FB.ensureEconomy(s).loans.push({ id:id, kind:'merchant', defaultKind:'revenue', status:'default',
          face:face, dueTurn:s.turn, defaultTurn:defaultTurn, arrears:1 });
      },
      defaults:function (s) {
        return FB.financeActiveLoans(s).filter(function (loan) { return loan.status === 'default'; }).length;
      },
      ids:function (s) {
        return (s.eventQueue || []).map(function (item) { return item.id; });
      },
      queued:function (s, id) {
        return window.__descentPaths.ids(s).indexOf(id) >= 0;
      }
    };
  });
}

/* The six steps in one game, in an order that needs no reset of the
   commoner start: devastation and distraint on the household's own parish,
   then the lapse, submission, attainder and loss of all land of a reset
   count. Runs in the page; returns the facts and the final state. */
function playDescentSteps() {
  var s = FB.state, p = s.player, B = FBDATA.balance, H = window.__descentPaths, out = {};
  FB.game.setPaused(true);
  FB.game.observe = false;
  s.eventQueue = [];

  // Devastation: two burnings, then the lord's wall.
  var homeId = p.provinceId, sovereignId = s.owner[homeId];
  var hadChance = Object.prototype.hasOwnProperty.call(B, 'devastationChance'), oldChance = B.devastationChance;
  p.tier = 1;
  p.travel = null;
  p.flags = {};
  p.gold = 10;
  H.makeRealm(s, 'dp_raid_realm', 'Raid Host', 3, null, homeId);
  var raid = FB.registerOrdinaryWar(s, 'dp_raid_realm', { enemy:sovereignId });
  s.armies = [{ realm:'dp_raid_realm', warId:raid.id, at:homeId, men:120 }];
  s.greatHolyWar = null;
  B.devastationChance = 1;
  FB.devastationSeason(s);
  var burned = p.flags.home_burned === 1, raiders = H.queued(s, 'devastation_raiders');
  FB.devastationSeason(s);
  var burnedTwice = p.flags.home_burned2 === 1, bargain = H.queued(s, 'devastation_protection');
  FB.fns.devastation_commend(s);
  out.devastation = { sovereign:!!sovereignId && sovereignId !== 'player', burned:burned, raiders:raiders,
    burnedTwice:burnedTwice, bargain:bargain, tier:p.tier, protectedByLord:p.flags.lord_protection === 1 };
  if (hadChance) B.devastationChance = oldChance;
  else delete B.devastationChance;
  s.armies = [];
  s.eventQueue = [];

  // Distraint: the grace window, the bailiffs, then each station's last claim.
  p.tier = 1;
  p.flags = {};
  p.prestige = 20;
  H.defaultedLoan(s, 9001, 30, s.turn - 10);
  var graceSafe = !FB.fns.finance_in_default(s), graceDays = FB.financeDistraintDaysRemaining(s);
  H.defaultedLoan(s, 9002, 50, s.turn - 100);
  var writDue = FB.fns.finance_in_default(s);
  p.holdings = ['hearth_garden', 'pack_mule'];
  p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
  FB.fns.distraint_seize(s);
  var seized = { holdings:p.holdings.length, plots:p.landPlots.length, defaults:H.defaults(s),
    claim:H.queued(s, 'bondage_sentence') };
  H.defaultedLoan(s, 9003, 60, s.turn - 100);
  FB.fns.distraint_seize(s);
  var freeholderClaim = H.queued(s, 'bondage_sentence');
  FB.fns.bondage_submit(s);
  var freeholderFall = p.tier, cleared = H.defaults(s);
  s.eventQueue = [];
  p.tier = 2;
  p.manor = { provinceId:p.provinceId, settlement:0 };
  H.defaultedLoan(s, 9004, 40, s.turn - 100);
  FB.fns.distraint_seize(s);
  var gentryClaim = H.queued(s, 'manor_forfeit');
  FB.fns.bondage_submit(s);
  var gentryFall = p.tier, manorGone = p.manor === null;
  s.eventQueue = [];
  p.tier = 0;
  var prestigeBefore = p.prestige;
  H.defaultedLoan(s, 9005, 20, s.turn - 100);
  FB.fns.distraint_seize(s);
  var laborClaim = H.queued(s, 'debt_labor_sentence');
  FB.fns.bondage_submit(s);
  out.distraint = { graceSafe:graceSafe, graceDays:graceDays, writDue:writDue, seized:seized,
    freeholderClaim:freeholderClaim, freeholderFall:freeholderFall, cleared:cleared,
    gentryClaim:gentryClaim, gentryFall:gentryFall, manorGone:manorGone,
    laborClaim:laborClaim, serfFloor:p.tier, laborCost:prestigeBefore - p.prestige };
  s.eventQueue = [];

  // Title lapse: a crown without its kingdom warns, is defied, then falls.
  homeId = H.resetLanded(s);
  p.tier = 6;
  FB.foundPlayerRealm(s);
  s.realms.player.rank = 3;
  H.makeRealm(s, 'dp_lapse_vassal', 'Vassal Duchy', 2, 'player', homeId);
  FB.checkTierPromotions(s);
  var lapse = { stamped:!!p.titleLapse && p.titleLapse.tier === 6, warnedEarly:H.queued(s, 'hc_hollow_crown') };
  s.turn += (B.titleLapseWarnDays || 180) + 1;
  FB.checkTierPromotions(s);
  lapse.warned = !!(p.titleLapse && p.titleLapse.warned);
  lapse.warning = H.ids(s).filter(function (id) { return id === 'hc_hollow_crown'; }).length;
  FB.fns.hc_defy(s);
  lapse.defied = !!p.titleLapse && p.titleLapse.since === s.turn && !p.titleLapse.warned;
  s.turn += (B.titleLapseDemoteDays || 540) + 1;
  FB.checkTierPromotions(s);
  lapse.fallenTier = p.tier;
  lapse.prestige = p.prestige;
  lapse.realmRank = s.realms.player.rank;
  lapse.vassalLoosed = s.realms.dp_lapse_vassal.liege === null;
  lapse.cleared = !p.titleLapse;
  FB.checkTierPromotions(s);
  lapse.restamped = !!p.titleLapse && p.titleLapse.tier === 5;
  s.turn += (B.titleLapseDemoteDays || 540) + 1;
  FB.checkTierPromotions(s);
  lapse.fallenAgain = p.tier;
  lapse.countStamped = !!p.titleLapse;
  out.lapse = lapse;
  s.eventQueue = [];

  // Submission: a much stronger king presses the war home; the count kneels.
  homeId = H.resetLanded(s);
  H.makeRealm(s, 'dp_great_king', 'Great Kingdom', 3, null, homeId);
  H.endow(s, 'dp_great_king', homeId);
  FB.registerOrdinaryWar(s, 'player', { enemy:'dp_great_king', target:null, wins:0, losses:0, seasons:2,
    defending:true, casus:{ type:'conquest' }, enemySiege:2 });
  var submission = { eligible:FB.submissionOfferEligible(s) };
  FB.maybeOfferSubmission(s);
  FB.maybeOfferSubmission(s);
  submission.offers = H.ids(s).filter(function (id) { return id === 'war_submission_offer'; }).length;
  submission.valid = FB.fns.war_submission_valid(s);
  FB.fns.war_submit(s);
  submission.warOver = p.war === null;
  submission.liege = p.liege;
  submission.landsKept = p.provs.length === 1 && s.holder[homeId] === 'player';
  submission.owner = s.owner[homeId];
  submission.prestige = p.prestige;
  FB.checkTierPromotions(s);
  submission.tier = p.tier;
  out.submission = submission;
  s.eventQueue = [];

  // Attainder: a felon vassal yields the fief.
  homeId = H.resetLanded(s);
  H.makeRealm(s, 'dp_attainder_liege', 'High Duchy', 2, null, homeId);
  p.liege = 'dp_attainder_liege';
  s.owner[homeId] = 'dp_attainder_liege';
  s.realms.player.liege = 'dp_attainder_liege';
  FB.adjustStanding(s, { kind:'realm', id:'dp_attainder_liege' }, -100, 'test');
  p.flags.felony_mark = 1;
  FB.invalidateRealmCache();
  var attainder = { risk:FB.fns.attainder_risk(s) };
  p.flags.felony_doom = 1;
  FB.fns.attainder_yield(s);
  attainder.tier = p.tier;
  attainder.provs = p.provs.length;
  attainder.owner = s.owner[homeId];
  attainder.holder = s.holder[homeId];
  attainder.liegeGone = p.liege === null;
  attainder.marksCleared = !p.flags.felony_mark && !p.flags.felony_doom;
  out.attainder = attainder;
  s.eventQueue = [];

  // Loss of all land: cast down in place, then cast down in flight.
  homeId = H.resetLanded(s);
  p.flags.df_unrest = 1;
  p.flags.df_doom = 1;
  FB.loseAllLand(s, {});
  out.landLoss = { tier:p.tier, prestige:p.prestige, slideCleared:!p.flags.df_unrest && !p.flags.df_doom,
    provs:p.provs.length, realmDead:!(s.realms.player && s.realms.player.alive), liegeGone:p.liege === null };
  s.turn += 1;
  homeId = H.resetLanded(s);
  FB.loseAllLand(s, { flee:true });
  out.fled = { tier:p.tier, prestige:p.prestige };

  return {
    facts:out, state:JSON.stringify(FB.state), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
    sources:{ rows:Object.keys(FBDATA.descentPaths || {}).length, reader:typeof FB.descentPathFor === 'function' }
  };
}

/* Today's results of the six steps on the 867 start. */
const EXPECTED_867 = {
  devastation:{ sovereign:true, burned:true, raiders:true, burnedTwice:true, bargain:true, tier:0, protectedByLord:true },
  distraint:{ graceSafe:true, graceDays:80, writDue:true, seized:{ holdings:0, plots:0, defaults:0, claim:false },
    freeholderClaim:true, freeholderFall:0, cleared:0, gentryClaim:true, gentryFall:1, manorGone:true,
    laborClaim:true, serfFloor:0, laborCost:5 },
  lapse:{ stamped:true, warnedEarly:false, warned:true, warning:1, defied:true, fallenTier:5, prestige:60,
    realmRank:2, vassalLoosed:true, cleared:true, restamped:true, fallenAgain:4, countStamped:false },
  submission:{ eligible:true, offers:1, valid:true, warOver:true, liege:'dp_great_king', landsKept:true,
    owner:'dp_great_king', prestige:85, tier:4 },
  attainder:{ risk:true, tier:2, provs:0, owner:'dp_attainder_liege', holder:'dp_attainder_liege',
    liegeGone:true, marksCleared:true },
  landLoss:{ tier:2, prestige:40, slideCleared:true, provs:0, realmDead:true, liegeGone:true },
  fled:{ tier:2, prestige:60 }
};

async function runSteps(page, testInfo, code, earlier) {
  if (earlier) await serveEarlierSources(page);
  await openGame(page, testInfo);
  await startSeeded(page, code);
  await installHelpers(page);
  const run = await page.evaluate(playDescentSteps);
  run.sha256 = sha256(run.state);
  run.stateBytes = Buffer.byteLength(run.state, 'utf8');
  delete run.state;
  await testInfo.attach((earlier ? 'earlier' : 'current') + '-descent-steps', {
    body:JSON.stringify(run, null, 2), contentType:'application/json'
  });
  expect(run.sources).toEqual(earlier ? { rows:0, reader:false } : { rows:SHIPPED_ROWS.length, reader:true });
  delete run.sources;
  return run;
}

test('the six default descent paths are the protected rows and pass their own check',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (rows) {
      const steps = Object.keys(rows).map(function (id) { return rows[id]; });
      return {
        steps:Object.keys(rows).map(function (id) {
          const row = FBDATA.descentPaths[id];
          return row ? row.step : null;
        }),
        known:FB.descent.steps(),
        faults:FB.descent.catalogFaults(FBDATA),
        resolved:steps.map(function (step) {
          const row = FB.descentPathFor(FB.state || null, step, null);
          return row ? row.id : null;
        }),
        unknown:FB.descentPathFor(FB.state || null, 'exile', null),
        window:FB.descentLapseWindow(null),
        balance:{ warn:FBDATA.balance.titleLapseWarnDays || 180, demote:FBDATA.balance.titleLapseDemoteDays || 540 },
        review:FBDATA.techImpactReviews.features.descent_paths.mode
      };
    }, DEFAULT_ROWS);
    expect(result.steps).toEqual(Object.keys(DEFAULT_ROWS).map(function (id) { return DEFAULT_ROWS[id]; }));
    expect(result.known).toEqual(['lapse', 'submission', 'attainder', 'distraint', 'devastation', 'land_loss']);
    expect(result.faults).toEqual([]);
    expect(result.resolved).toEqual(Object.keys(DEFAULT_ROWS));
    expect(result.unknown).toBeNull();
    expect(result.window).toEqual({ warnDays:result.balance.warn, demoteDays:result.balance.demote });
    expect(result.review).toBe('none');
  });

test('the descent path validator refuses malformed rows without touching the catalogue',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    /* Each refused mod holds at most six faults, all of which the message
       names. */
    const refused = [
      { mod:{ name:'Descent rows without a place', descentPaths:{
        test_bad_step:{ step:'exile', match:{ governments:['regnum'] } },
        default_lapse:{ step:'lapse', match:{ governments:['regnum'] } },
        test_everyone:{ step:'attainder' },
        test_wrong_fall:{ step:'devastation', match:{ governments:['regnum'] }, alternative:{ kind:'clientage' } },
        test_unknown_event:{ step:'land_loss', match:{ governments:['regnum'] }, events:{ fall:'test_no_such_event' } }
      } }, messages:[
        'descentPaths.test_bad_step.step must be one of',
        'descentPaths.default_lapse.match is not allowed on a default row',
        'descentPaths.test_everyone.match is required',
        'descentPaths.test_wrong_fall.alternative.kind must be one of',
        'descentPaths.test_unknown_event.events.fall must name a known event'
      ] },
      { mod:{ name:'Descent rows out of range', descentPaths:{
        test_unknown_form:{ step:'lapse', match:{ governments:['test_no_such_form'] } },
        test_two_rungs:{ step:'land_loss', match:{ governments:['regnum'] }, ladder:{ rankDown:1 } },
        test_window:{ step:'lapse', match:{ governments:['regnum'] }, trigger:{ warnDays:600, demoteDays:540 } },
        test_last_claim:{ step:'distraint', match:{ governments:['regnum'] },
          events:{ lastClaim:[{ station:'isGentry', event:'manor_forfeit' }] } },
        test_forfeit:{ step:'attainder', match:{ eras:['test_no_such_era'] },
          alternative:{ kind:'tax_farm_forfeiture', coinShare:2 } }
      } }, messages:[
        'descentPaths.test_unknown_form.match.governments names unknown test_no_such_form',
        'descentPaths.test_two_rungs.ladder must be one of station, risePathStep',
        'descentPaths.test_window.trigger.warnDays must be below demoteDays',
        'descentPaths.test_last_claim.events.lastClaim.0 is the last claim for everyone else',
        'descentPaths.test_forfeit.match.eras names unknown test_no_such_era',
        'descentPaths.test_forfeit.alternative.coinShare must be a number from 0 to 1'
      ] },
      { mod:{ name:'Descent table', descentPaths:[] }, messages:['descentPaths'] }
    ];
    const accepted = { name:'Court exile', descentPaths:{
      test_court_exile:{ step:'attainder', match:{ cultures:['frankish'] }, alternative:{ kind:'court_exile' } }
    } };
    const result = await page.evaluate(function (input) {
      function snapshot() {
        return { data:JSON.stringify(FBDATA), rng:FB.getRngState(), uid:FB.getUidCounter() };
      }
      const before = snapshot();
      const messages = input.refused.map(function (entry) { return FB.mods.validate(entry.mod).join(' '); });
      const accepted = FB.mods.validate(input.accepted);
      const after = snapshot();
      return {
        messages:messages, accepted:accepted,
        pure:before.data === after.data && before.rng === after.rng && before.uid === after.uid,
        rows:Object.keys(FBDATA.descentPaths).sort()
      };
    }, { refused:refused, accepted:accepted });
    refused.forEach(function (entry, i) {
      entry.messages.forEach(function (message) {
        expect(result.messages[i], entry.mod.name).toContain(message);
      });
    });
    expect(result.accepted).toEqual([]);
    expect(result.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    expect(result.rows).toEqual(SHIPPED_ROWS);
  });

const SEASONS = { '867':'DESCENT-867-farmer-london-f-Ada', '1066':'DESCENT-1066-farmer-london-f-Ada' };
const runs = {};
Object.keys(SEASONS).forEach(function (bookmark) {
  test.describe.serial(bookmark + ' descent steps on the default paths', function () {
    test(bookmark + ' descent steps under the earlier sources', async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
      test.skip(!EARLIER, 'A later change to these sources has moved past this rebuild; a later contract owns its parity proof.');
      runs[bookmark] = await runSteps(page, testInfo, SEASONS[bookmark], true);
      if (bookmark === '867') expect(runs[bookmark].facts).toEqual(EXPECTED_867);
    });
    test(bookmark + ' descent steps on the default paths give the same results and state hash',
      async function ({ page }, testInfo) {
        const served = testInfo.project.name.endsWith('-served');
        test.skip(bookmark !== '867' && !served, 'The 1066 run is a parity check on the served origin.');
        const current = await runSteps(page, testInfo, SEASONS[bookmark], false);
        if (bookmark === '867') expect(current.facts).toEqual(EXPECTED_867);
        if (served && EARLIER) {
          expect(runs[bookmark], 'the earlier run ran first').toBeTruthy();
          expect(current).toEqual(runs[bookmark]);
        }
      });
  });
});

/* Two paths from one JSON mod: clientage in place of homage for a regnum,
   and tax-farm forfeiture in place of the bailiffs under an administrative
   monarchy, each with its own events. */
const MOD = {
  name:'Descent path examples',
  events:[
    { id:'test_clientage_offer', title:'Terms of Clientage', trigger:{ never:true }, wartime:true, warStatus:true,
      contextValidator:'war_submission_valid',
      text:'The victor’s envoy offers peace: no oaths, only a client’s respect.',
      options:[
        { label:'Accept clientage.', confirm:'war_end', effects:{ custom:'war_submit' } },
        { label:'Fight on.', effects:{} }
      ] },
    { id:'test_clientage_sworn', title:'A Client House', trigger:{ never:true },
      text:'The house keeps its banner, and owes the victor its respect.',
      options:[{ label:'So be it.', effects:{} }] },
    { id:'test_tax_farm_forfeited', title:'The Farm Revoked', trigger:{ never:true },
      text:'The treasury takes back the farm of the revenues.',
      options:[{ label:'So be it.', effects:{} }] }
  ],
  descentPaths:{
    test_regnum_clientage:{
      step:'submission',
      match:{ governments:['regnum'] },
      events:{ offer:'test_clientage_offer', fall:'test_clientage_sworn' },
      consequences:{ flags:{ set:['test_client_house'] } },
      alternative:{ kind:'clientage', prestigeCost:12 }
    },
    test_public_tax_farm:{
      step:'distraint',
      match:{ governments:['administrative_monarchy'] },
      events:{ fall:'test_tax_farm_forfeited' },
      consequences:{ prestigeMultiplier:0.5, flags:{ set:['test_farm_forfeit'] } },
      alternative:{ kind:'tax_farm_forfeiture', assets:['holdings', 'herds'], coinShare:0.5 }
    }
  }
};

/* Runs in the page: the tax farm on the household's own parish, then
   clientage for a reset count. */
function playModPaths() {
  var s = FB.state, p = s.player, H = window.__descentPaths, govs = s.authority.governments, out = {};
  FB.game.setPaused(true);
  FB.game.observe = false;
  s.eventQueue = [];

  // Tax-farm forfeiture under the household's administrative monarchy.
  var rid = FB.station.rulerRealm(s), saved = govs[rid];
  govs[rid] = Object.assign({}, saved || {}, { formId:'administrative_monarchy', sinceTurn:s.turn });
  FB.governments.invalidate();
  var farm = FB.descentPathFor(s, 'distraint', p.charId), base = FBDATA.descentPaths.default_distraint;
  out.farmPath = farm ? farm.id : null;
  out.farmInherits = !!farm && JSON.stringify(farm.events.lastClaim) === JSON.stringify(base.events.lastClaim) &&
    JSON.stringify(farm.consequences.seizureOrder) === JSON.stringify(base.consequences.seizureOrder);
  p.travel = null;
  p.flags = { debt_distraint:1 };
  p.prestige = 40;
  p.gold = 101;
  p.holdings = ['hearth_garden', 'pack_mule'];
  p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
  var herd = Object.keys(FBDATA.herdKinds || {})[0];
  if (herd) FB.riseHerds.add(s, herd, 4);
  out.herdsBefore = !herd || FB.riseHerds.total(s) === 4;
  var tier = p.tier;
  H.defaultedLoan(s, 9101, 300, s.turn - 100);
  FB.fns.distraint_seize(s);
  out.farm = { holdings:p.holdings.length, plots:p.landPlots.length, herds:FB.riseHerds.total(s), gold:p.gold,
    tierKept:p.tier === tier, prestige:p.prestige, flag:p.flags.test_farm_forfeit === 1,
    writ:!!p.flags.debt_distraint, defaults:H.defaults(s) };
  out.farmEvents = H.ids(s);
  if (saved) govs[rid] = saved;
  else delete govs[rid];
  FB.governments.invalidate();
  out.farmAfter = FB.descentPathFor(s, 'distraint', p.charId).id;
  s.eventQueue = [];

  // Clientage under the count's own regnum.
  var homeId = H.resetLanded(s);
  govs.player = { formId:'regnum', sinceTurn:s.turn };
  FB.governments.invalidate();
  out.clientPath = FB.descentPathFor(s, 'submission', p.charId).id;
  H.makeRealm(s, 'dp_great_king', 'Great Kingdom', 3, null, homeId);
  H.endow(s, 'dp_great_king', homeId);
  FB.registerOrdinaryWar(s, 'player', { enemy:'dp_great_king', target:null, wins:0, losses:0, seasons:2,
    defending:true, casus:{ type:'conquest' }, enemySiege:2 });
  out.eligible = FB.submissionOfferEligible(s);
  FB.maybeOfferSubmission(s);
  out.offerEvents = H.ids(s);
  out.preview = FB.eventImpactAdapters.war_submit.preview(s, {});
  FB.fns.war_submit(s);
  out.client = { warOver:p.war === null, liege:p.liege, owner:s.owner[homeId], holder:s.holder[homeId],
    provs:p.provs.length, prestige:p.prestige, tier:p.tier, flag:p.flags.test_client_house === 1,
    realmLiege:s.realms.player.liege || null };
  out.clientEvents = H.ids(s);
  govs.player = { formId:'territorial', sinceTurn:s.turn };
  FB.governments.invalidate();
  out.ordinaryPath = FB.descentPathFor(s, 'submission', p.charId).id;
  return out;
}

test('clientage and tax-farm forfeiture from a JSON mod apply to their governments with their events',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify(MOD)]);
    const loaded = await page.evaluate(function () {
      return {
        rows:['test_regnum_clientage', 'test_public_tax_farm'].map(function (id) {
          return FBDATA.descentPaths[id] ? FBDATA.descentPaths[id].step : null;
        }),
        faults:FB.descent.catalogFaults(FBDATA)
      };
    });
    expect(loaded).toEqual({ rows:['submission', 'distraint'], faults:[] });
    await startDeterministicGame(page);
    await installHelpers(page);
    const result = await page.evaluate(playModPaths);
    await testInfo.attach('mod-descent-paths', { body:JSON.stringify(result, null, 2), contentType:'application/json' });

    expect(result.farmPath).toBe('test_public_tax_farm');
    expect(result.farmInherits, 'the matched row keeps the default last claims and seizure order').toBe(true);
    expect(result.herdsBefore).toBe(true);
    expect(result.farm).toEqual({ holdings:0, plots:1, herds:0, gold:51, tierKept:true, prestige:20,
      flag:true, writ:false, defaults:0 });
    expect(result.farmEvents).toContain('test_tax_farm_forfeited');
    ['manor_forfeit', 'bondage_sentence', 'debt_labor_sentence'].forEach(function (id) {
      expect(result.farmEvents).not.toContain(id);
    });
    expect(result.farmAfter, 'another government keeps the default path').toBe('default_distraint');

    expect(result.clientPath).toBe('test_regnum_clientage');
    expect(result.eligible).toBe(true);
    expect(result.offerEvents).toContain('test_clientage_offer');
    expect(result.offerEvents).not.toContain('war_submission_offer');
    expect(result.preview).toEqual([
      { type:'prestige', amount:-12 },
      { type:'system', system:'war', action:'ended', preview:true }
    ]);
    expect(result.client).toEqual({ warOver:true, liege:null, owner:'player', holder:'player', provs:1,
      prestige:88, tier:4, flag:true, realmLiege:null });
    expect(result.clientEvents).toContain('test_clientage_sworn');
    expect(result.ordinaryPath, 'another government keeps the default path').toBe('default_submission');
  });
