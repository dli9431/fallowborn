'use strict';
/* Realm and war deeds read who is offered them from data visibility, keep only
   protected guards in their handlers, and run their simple transactions from
   deed routines that name a registered engine operation.

   The former show, can and run functions of these deeds are kept below as the
   reference. Each start compares them with the data-driven deeds on the live
   campaign and on detached copies with a few plausible changes, and checks
   that the reads draw nothing and change nothing. Two ordinary JSON mods then
   widen, narrow and reprice converted deeds within their guards and use the
   new condition fields and measured blocked reasons. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/actions.js', 'js/actions.js', 'js/action_conditions.js', 'js/mods.js',
  'js/station.js', 'js/progression.js', 'js/lordships.js', 'js/mobile_confederations.js',
  'js/government_assembly.js', 'js/i18n.js', 'js/lexicon.js', 'js/systems.js', 'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const BARON_1066 = { bookmark:'1066', code:'DEEDS-1066-baron-london-f-Ada' };
const WILLIAM_1066 = { bookmark:'1066', scenario:'william_1066', declaredOpening:true };
const BELA_1241 = { bookmark:'1241', scenario:'bela_1241', declaredOpening:true };

// Converted deeds whose handlers keep a protected guard.
const GUARDED = [
  'host_games', 'review_serf_tenure', 'review_colonate', 'buy_land', 'seek_station',
  'review_industry_hearings', 'bring_council_motion', 'seek_castellany', 'hold_court',
  'squeeze_taxes', 'grant_monopoly', 'build', 'county_challenge', 'county_recognition',
  'claim_higher_title', 'petition_county', 'buy_county', 'settle_waste', 'muster_host',
  'declare_war', 'raid_expedition', 'declare_independence', 'pay_homage', 'appeal_lord',
  'swear_fealty', 'grant_land', 'revoke_county', 'debase_coinage', 'historical_ambitions',
  'great_holy_war_status', 'great_holy_war_settlement', 'send_envoy', 'foreign_policy'
];
// Converted deeds offered by their guard or operation alone, without data visibility.
const WITHOUT_VISIBILITY = [
  'retire', 'review_colonate', 'review_industry_hearings', 'bring_council_motion',
  'seek_castellany', 'renew_castellany', 'resign_castellany', 'seek_field_command', 'build',
  'raid_expedition', 'abandon_claim', 'grant_land', 'great_holy_war_status',
  'great_holy_war_settlement'
];
const OPERATIONS = {
  hire_mercs:'mercenary_company', demand_taxes:'extraordinary_taxes',
  renew_castellany:'castellan_renewal', resign_castellany:'castellan_resignation',
  seek_field_command:'contingent_command', demuster_host:'host_demobilization',
  abandon_claim:'claim_renunciation'
};

/* Ordinary JSON mod: widens and narrows converted deeds within their guards,
   reprices hire_mercs and adds a deed that runs the mercenary operation. */
const BORDER_WARDENS = JSON.stringify({
  name:'Border wardens',
  deeds:[
    { id:'hire_mercs', visibility:{ flagsNone:['e2e_wardens_disbanded'] } },
    { id:'send_envoy', visibility:{ flagsAll:['e2e_envoy_ready'] } },
    { id:'e2e_warden_levy', handler:'declarative_deed', label:'Hire border wardens',
      desc:'Take a company of wardens into your pay while the war lasts.',
      order:4801, group:'war', cooldownDays:30, spendsDay:false,
      visibility:{ station:'rulesRealm' } }
  ],
  deedRoutines:{
    hire_mercs:{ costs:{ gold:40 }, operation:'mercenary_company' },
    e2e_warden_levy:{ costs:{ gold:5, prestige:2 }, operation:'mercenary_company' }
  }
});

/* Ordinary JSON mod: the new condition fields and measured blocked reasons on
   a replaced built-in record and on a new deed. */
const EXILE_COURT = JSON.stringify({
  name:'Exile court',
  deeds:[
    { id:'buy_county', eligibility:{
      reason:'Only a {term:liege} who trusts you sells land (Standing {liegeStandingMin}+, now {liegeStanding}).',
      liegeStandingMin:-40 } },
    { id:'declare_war', visibility:{ churchOfficeOnly:false, restorationRight:false } },
    { id:'e2e_rally_exiles', handler:'declarative_deed', label:'Rally the exiles',
      desc:'Call the banished to your banner.', order:4802, group:'war',
      cooldownDays:0, spendsDay:false,
      visibility:{ anyOf:[{ restorationRight:true },
        { landlessCountyRoute:false, riseRewardByStanding:false }] },
      eligibility:{
        reason:'Exiles follow renown: {prestigeMin} prestige and Standing {liegeStandingMin} with your {term:liege} (now {prestige} and {liegeStanding}).',
        prestigeMin:150, liegeStandingMin:10 } }
  ],
  deedRoutines:{ e2e_rally_exiles:{ effects:{ prestige:-20 } } }
});

/* Installs window.REALM in the page: the former handler functions and a
   comparison of them with the data-driven deeds. */
function installReference() {
  const R = window.REALM = {};
  R.SKIP = { skip:true };
  R.SHORT = { short:true };
  R.SHOW = {
    attend_auction:function (s) {
      return !!(FB.auctionOf && FB.auctionOf(s)) ||
        !(s.player.flags && s.player.flags.in_prison);
    },
    host_games:function (s) { return FB.station.isLanded(s.player, s); },
    retire:function () { return true; },
    review_serf_tenure:function (s) {
      return FB.station.isSerf(s.player, s) && !!(FB.activeSerfTenure &&
        FB.activeSerfTenure(s)) && !FB.colonateTenure(s);
    },
    review_colonate:function (s) { return !!FB.colonateTenure(s); },
    // The former private canBuyFreeholdLand.
    buy_land:function (s) {
      return FB.station.isFree(s.player, s) && !FB.riseHerds.replacesPlots(s);
    },
    seek_station:function (s) {
      return FB.risePaths.offersRecognition(s) && FB.station.next(s.player, s) !== null &&
        !(FB.mobile && FB.mobile.leaderRole(s)) && !FB.station.personalRank(s);
    },
    declare_manor:function (s) {
      return FB.station.isFreeholder(s.player, s) && !FB.standingProgression(s) &&
        !FB.station.personalRank(s);
    },
    found_settlement:function (s) {
      return (FB.station.isGentry(s.player, s) && !FB.standingProgression(s)) ||
        FB.station.rulesRealm(s.player, s) || !!FB.activeSettlementFounding(s);
    },
    petition_barony:function (s) {
      return FB.station.isGentry(s.player, s) && !FB.standingProgression(s) &&
        !FB.station.personalRank(s);
    },
    review_industry_hearings:function (s) {
      return !!(s.industryLaws && s.industryLaws.votes && s.industryLaws.votes.length) ||
        !!(FB.industryLaws && FB.industryLaws.hasHistory(s));
    },
    bring_council_motion:function (s) {
      return !!FB.localCouncilOf(s) || !!(s.industryLaws &&
        (s.industryLaws.votes || []).some(function (v) { return v.consumer === 'town'; }));
    },
    seek_castellany:function (s) { return FB.castellanAppointmentStatus(s, 'term').visible; },
    renew_castellany:function (s) { return FB.castellanRenewalStatus(s).visible; },
    resign_castellany:function (s) { return !!FB.castellanyOf(s); },
    seek_field_command:function (s) {
      const status = FB.militaryCommandStatus(s);
      return status.visible && !status.active;
    },
    hold_court:function (s) {
      return FB.station.isLanded(s.player, s) &&
        !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s));
    },
    squeeze_taxes:function (s) {
      return FB.station.isLanded(s.player, s) &&
        !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s));
    },
    grant_monopoly:function (s) {
      return FB.station.isLanded(s.player, s) &&
        !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s));
    },
    build:function (s) { return FB.buildingCounties(s).length > 0; },
    adopt_tech:function (s) { return FB.techUiRelevant(s); },
    county_challenge:function (s) { return FB.landedBaron(s); },
    county_recognition:function (s) {
      return FB.station.rulesRealm(s.player, s) && !!s.player.liege &&
        Object.keys(s.settlementLordships.disputedCounties || {}).some(function (pid) {
          return FB.settlementCountyHolder(s, pid) === 'player';
        });
    },
    petition_liege:function (s) {
      if (FB.landlessCountyRoute(s)) return true;
      if (s.player.riseReward && FB.station.usesStanding(s.player, s)) return false;
      return FB.station.isLanded(s.player, s) && !FB.station.isRoyal(s.player, s) &&
        (FB.station.isBaron(s.player, s) || !!s.player.liege) &&
        !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s));
    },
    claim_higher_title:function (s) {
      return FB.station.rulesRealm(s.player, s) && !FB.station.isImperial(s.player, s) &&
        !FB.standingProgression(s);
    },
    petition_county:function (s) { return FB.station.rulesRealm(s.player, s) && !!s.player.liege; },
    buy_county:function (s) { return FB.station.rulesRealm(s.player, s) && !!s.player.liege; },
    settle_waste:function (s) {
      return FB.station.rulesRealm(s.player, s) && FB.wastelandCandidates(s).length > 0;
    },
    muster_host:function (s) {
      return !!s.player.war || !!(FB.playerGreatHolyWarHostActive &&
        FB.playerGreatHolyWarHostActive(s));
    },
    demuster_host:function (s) {
      if (!s.player.war) return false;
      if (FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(s)) return false;
      return !!(FB.playerHost && FB.playerHost(s));
    },
    hire_mercs:function (s) { return !!s.player.war; },
    declare_war:function (s) {
      const me = s.chars[s.player.charId];
      return !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s)) &&
        (FB.station.isLanded(s.player, s) || !!(me && me.restorationRight));
    },
    raid_expedition:function (s) {
      return FB.canOrganizeRaid ? FB.canOrganizeRaid(s) :
        (FB.canRaid ? FB.canRaid(s) : false);
    },
    abandon_claim:function (s) { return !!FB.fabricatedClaimOf(s); },
    declare_independence:function (s) {
      return FB.station.isLanded(s.player, s) && !!s.player.liege &&
        !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s));
    },
    pay_homage:function (s) {
      return FB.station.isLanded(s.player, s) && !!s.player.liege && !s.player.war;
    },
    appeal_lord:function (s) {
      return FB.station.rulesRealm(s.player, s) && !!s.player.liege && !s.player.war &&
        FB.liegeChain(s, s.player.liege).length >= 2;
    },
    swear_fealty:function (s) {
      return FB.station.holdsCounty(s.player, s) && s.player.provs && s.player.provs.length &&
        !s.player.war;
    },
    grant_land:function (s) {
      if (!s.realms.player || !s.realms.player.alive) return false;
      return (s.player.provs && s.player.provs.length >= 2) ||
        FB.playerSettlementGrantSites(s).length > 0;
    },
    demand_taxes:function (s) { return FB.playerVassals(s).length >= 1; },
    revoke_county:function (s) { return FB.playerVassals(s).length >= 1 && !s.player.war; },
    debase_coinage:function (s) { return FB.station.isRoyal(s.player, s) && !s.player.liege; },
    historical_ambitions:function (s) { return FB.station.rulesRealm(s.player, s); },
    great_holy_war_status:function (s) { return !!s.greatHolyWar; },
    great_holy_war_settlement:function (s) {
      return !!(FB.greatHolyWarSettlementNeedsPlayer &&
        FB.greatHolyWarSettlementNeedsPlayer(s));
    },
    send_envoy:function (s) { return FB.station.rulesRealm(s.player, s) && FB.isPlayerSovereign(s); },
    foreign_policy:function (s) { return FB.station.rulesRealm(s.player, s) && FB.isPlayerSovereign(s); }
  };
  R.IDS = Object.keys(R.SHOW);
  /* Former can functions of the deeds whose blocked reasons moved into data
     or a routine operation. SKIP marks a branch the engine keeps unchanged;
     SHORT marks the short purse, now worded by the shared routine cost. */
  R.CAN = {
    buy_land:function () { return true; },
    declare_war:function () { return true; },
    buy_county:function (s) {
      const standing = FB.standingOf(s, { kind:'realm', id:s.player.liege });
      if (standing < 20) {
        return FB.T('Your {term:liege} must at least tolerate you (Standing 20+, now {current}).',
          { current:Math.round(standing) });
      }
      return true;
    },
    declare_independence:function (s) {
      const sovereign = FB.topRealm(s, s.player.liege);
      if (FB.truceExpiry(s, 'player', sovereign)) return FB.truceText(s, 'player', sovereign);
      if (sovereign && FB.ordinaryWarBetween(s, 'player', sovereign)) return R.SKIP;
      return s.player.prestige >= 200 ? true
        : FB.T('You need at least 200 prestige to rally men to your banner (now {current}).',
          { current:Math.round(s.player.prestige) });
    },
    hire_mercs:function (s) {
      if (FB.fiscalRestriction && FB.fiscalRestriction(s)) return FB.fiscalRestriction(s);
      return s.player.gold >= 15 ? true : R.SHORT;
    },
    demand_taxes:function (s) {
      if (FB.fiscalRestriction && FB.fiscalRestriction(s)) return FB.fiscalRestriction(s);
      if (FB.councilNeedsConsent && FB.councilNeedsConsent(s)) {
        return FB.T('Your council will not suffer it — {term:crown_authority} is too weak ({authority}/100). Win their support, or let the crown’s rights mend with time.',
          { authority:Math.round(FB.effectiveCrownAuthority(s)) });
      }
      return true;
    },
    renew_castellany:function (s) {
      const status = FB.castellanRenewalStatus(s);
      return status.ready ? true : status.reason;
    },
    seek_field_command:function (s) {
      const status = FB.militaryCommandStatus(s);
      return status.ready ? true : status.reason;
    }
  };
  R.VARIANTS = {
    prison:function (s) { s.player.flags = s.player.flags || {}; s.player.flags.in_prison = 1; },
    peace:function (s) { R.endWars(s); },
    liegeless:function (s) { s.player.liege = null; },
    restoration:function (s) { s.chars[s.player.charId].restorationRight = true; },
    riseReward:function (s) {
      s.player.riseReward = { id:'settlement', charId:s.player.charId, turn:s.turn };
    },
    wealthy:function (s) { s.player.gold = 5000; s.player.prestige = 900; },
    poor:function (s) { s.player.gold = 0; s.player.prestige = 0; },
    fractional:function (s) { s.player.gold = 14.5; s.player.prestige = 199.6; }
  };
  R.action = function (id) { return FB.instants.find(function (a) { return a.id === id; }); };
  R.read = function (fn) {
    try { return fn(); } catch (error) { return 'throws: ' + error.message; }
  };
  /* A detached campaign from saved text, changed by patch first. The
     player's ordinary war and generated realm names are accessors bound per
     campaign, so they are bound again here as a loaded save binds them. */
  R.detach = function (text, patch) {
    const s = JSON.parse(text);
    if (patch) patch(s);
    FB.ensureWars(s);
    Object.keys(s.realms).forEach(function (rid) {
      const realm = s.realms[rid];
      if (realm && realm.nameStyle) FB.bindRealmName(s, realm);
    });
    return s;
  };
  // Ends the player's ordinary wars in saved text, before the war accessor is bound.
  R.endWars = function (s) {
    Object.keys(s.wars || {}).forEach(function (id) {
      const w = s.wars[id];
      if (w && w.status === 'active' && (w.attacker === 'player' || w.defender === 'player')) {
        w.status = 'ended';
      }
    });
  };
  // Detached copies of the paused campaign, which these reads never change.
  R.copy = function (patch) {
    return R.detach(R.base || (R.base = JSON.stringify(FB.state)), patch);
  };
  R.withStanding = function (value, fn) {
    const real = FB.standingOf;
    FB.standingOf = function () { return value; };
    try { return fn(); } finally { FB.standingOf = real; }
  };
  /* Compares former and current offers and blocked reasons on the live
     campaign and on copies changed by the named variants. */
  R.compare = function (names) {
    const live = FB.state, base = JSON.stringify(live);
    const rng = FB.getRngState(), uid = FB.getUidCounter();
    const mismatches = [], offered = {}, compared = {};
    names.forEach(function (name) {
      const s = name === 'live' ? live : R.detach(base, R.VARIANTS[name]);
      R.IDS.forEach(function (id) {
        const former = R.read(function () { return !!R.SHOW[id](s); });
        const now = R.read(function () { return FB.deeds.offered(s, id); });
        if (former !== now) mismatches.push(name + ' ' + id + ' offered: former ' + former + ', now ' + now);
        if (now === true) offered[id] = 1;
        const action = R.action(id);
        if (!R.CAN[id] || now !== true || R.read(function () { return !!action.show(s); }) !== true) return;
        const before = R.read(function () { return R.CAN[id](s); });
        if (before === R.SKIP) return;
        const after = R.read(function () { return action.can(s); });
        compared[id] = 1;
        const same = before === R.SHORT ? typeof after === 'string' && after.length > 0 : before === after;
        if (!same) {
          mismatches.push(name + ' ' + id + ' can: former ' + JSON.stringify(before === R.SHORT ? 'short purse' : before) +
            ', now ' + JSON.stringify(after));
        }
      });
    });
    return {
      mismatches:mismatches, offered:Object.keys(offered).sort(), compared:Object.keys(compared).sort(),
      pure:base === JSON.stringify(live) && rng === FB.getRngState() && uid === FB.getUidCounter()
    };
  };
}

const ALL_VARIANTS = ['live', 'prison', 'peace', 'liegeless', 'restoration', 'riseReward',
  'wealthy', 'poor', 'fractional'];

async function compareStart(page) {
  await page.evaluate(installReference);
  return page.evaluate(function (names) { return window.REALM.compare(names); }, ALL_VARIANTS);
}

function expectSame(result) {
  expect(result.mismatches).toEqual([]);
  expect(result.pure).toBe(true);
}

test('the household is offered and blocked as before and handlers keep only protected guards',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.setPaused(true); });
    const result = await compareStart(page);
    expectSame(result);
    expect(result.offered).toEqual(expect.arrayContaining(['retire', 'seek_station', 'declare_manor']));
    expect(result.compared).toContain('buy_land');
    const parts = await page.evaluate(function () {
      const R = window.REALM, out = {};
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      R.IDS.forEach(function (id) {
        const def = FBDATA.deeds.find(function (row) { return row.id === id; });
        out[id] = { parts:FB.deeds.handlerParts(id), section:def && def.section,
          visibility:!!(def && def.visibility) };
      });
      return { deeds:out, kinds:FB.deedRoutineOperationKinds(),
        pure:rng === FB.getRngState() && uid === FB.getUidCounter() };
    });
    expect(parts.pure).toBe(true);
    expect(parts.kinds).toEqual(expect.arrayContaining(Object.keys(OPERATIONS).map(function (id) {
      return OPERATIONS[id];
    })));
    const ids = Object.keys(parts.deeds);
    expect(ids.length).toBe(47);
    for (const id of ids) {
      const row = parts.deeds[id], p = row.parts;
      expect(['realm', 'war'], id).toContain(row.section);
      expect(p, id).not.toBeNull();
      expect(p.show, id + ' keeps no show function').toBe(false);
      expect(p.guard, id + ' guard').toBe(GUARDED.indexOf(id) >= 0);
      expect(row.visibility, id + ' data visibility').toBe(WITHOUT_VISIBILITY.indexOf(id) < 0);
      expect(p.operation, id + ' operation').toBe(OPERATIONS[id] || null);
      if (OPERATIONS[id]) expect(p.run, id + ' runs from its routine').toBe(false);
    }
    expect(parts.deeds.squeeze_taxes.parts.run).toBe(false);
    expect(parts.deeds.hold_court.parts).toEqual(expect.objectContaining({ run:false, event:true }));
    expect(parts.deeds.attend_auction.parts.inUse).toBe(true);
    expect(parts.deeds.found_settlement.parts.inUse).toBe(true);
  });

test('a vassal baron is offered and blocked as before', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, BARON_1066);
  const result = await compareStart(page);
  expectSame(result);
  expect(result.offered).toEqual(expect.arrayContaining(['county_challenge', 'petition_liege',
    'pay_homage', 'declare_independence', 'declare_war']));
  expect(result.compared).toEqual(expect.arrayContaining(['declare_independence', 'declare_war']));
});

test('a vassal duke keeps the Standing and prestige reasons with their current values',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, WILLIAM_1066);
    const result = await compareStart(page);
    expectSame(result);
    expect(result.offered).toEqual(expect.arrayContaining(['buy_county', 'petition_county',
      'declare_independence', 'pay_homage']));
    const measured = await page.evaluate(function () {
      const R = window.REALM, out = {};
      [19.6, 20, -37.5, 64].forEach(function (standing) {
        out[standing] = R.withStanding(standing, function () {
          return R.compare(['live', 'poor', 'fractional', 'wealthy']);
        });
      });
      const s = R.copy();
      s.player.prestige = 120.4;
      out.reasons = R.withStanding(-12.4, function () {
        return { buy:R.action('buy_county').can(s), independence:R.action('declare_independence').can(s) };
      });
      return out;
    });
    for (const standing of ['19.6', '20', '-37.5', '64']) {
      expectSame(measured[standing]);
      expect(measured[standing].compared).toEqual(expect.arrayContaining(['buy_county', 'declare_independence']));
    }
    expect(measured.reasons.buy).toMatch(/ must at least tolerate you \(Standing 20\+, now -12\)\.$/);
    expect(measured.reasons.independence).toBe(
      'You need at least 200 prestige to rally men to your banner (now 120).');
  });

test('a king at war is offered and blocked as before and operation routines keep outcomes and draws',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, BELA_1241);
    const result = await compareStart(page);
    expectSame(result);
    expect(result.offered).toEqual(expect.arrayContaining(['hire_mercs', 'muster_host',
      'demand_taxes', 'debase_coinage', 'send_envoy', 'declare_war']));
    expect(result.compared).toEqual(expect.arrayContaining(['hire_mercs', 'demand_taxes']));
    const runs = await page.evaluate(function () {
      const R = window.REALM, rng = FB.getRngState(), uid = FB.getUidCounter();
      /* The former run functions, kept here verbatim as the reference. */
      const former = {
        hire_mercs:function (s) {
          if (FB.fiscalRestriction && FB.fiscalRestriction(s)) return;
          const w = s.player.war;
          if (!w || s.player.gold < 15) return;
          s.player.gold -= 15;
          FB.fns.war_mercs(s);
        },
        demand_taxes:function (s) { FB.demandTaxes(s); }
      };
      const cases = [];
      for (const id of ['hire_mercs', 'demand_taxes']) {
        for (const seed of [3, 77, 4242, 99991]) {
          const a = R.copy(), b = R.copy();
          a.player.gold = b.player.gold = 500;
          const start = JSON.stringify(a);
          FB.setRngState(seed); FB.setUidCounter(uid);
          former[id](a);
          const formerRng = FB.getRngState(), formerUid = FB.getUidCounter();
          FB.setRngState(seed); FB.setUidCounter(uid);
          const ran = R.action(id).run(b);
          cases.push({ id:id, seed:seed, ran:ran, changed:JSON.stringify(a) !== start,
            same:JSON.stringify(a) === JSON.stringify(b),
            draws:formerRng === FB.getRngState() && formerUid === FB.getUidCounter() });
        }
      }
      FB.setRngState(rng); FB.setUidCounter(uid);
      const short = R.copy();
      short.player.gold = 10;
      const preview = R.action('hire_mercs').preview(R.copy());
      const blocked = R.copy();
      blocked.player.gold = 10;
      const before = JSON.stringify(blocked);
      const refused = R.action('hire_mercs').run(blocked);
      return { cases:cases, shortReason:R.action('hire_mercs').can(short), costs:preview && preview.costs,
        refused:refused, untouched:before === JSON.stringify(blocked),
        pure:rng === FB.getRngState() && uid === FB.getUidCounter() };
    });
    for (const row of runs.cases) {
      expect(row, JSON.stringify(row)).toEqual(expect.objectContaining({ ran:true, same:true, draws:true }));
      // Every vassal may be exempt from extraordinary taxes; a company always joins.
      if (row.id === 'hire_mercs') expect(row.changed, JSON.stringify(row)).toBe(true);
    }
    expect(typeof runs.shortReason).toBe('string');
    expect(runs.shortReason).toMatch(/15/);
    expect(runs.costs).toEqual(expect.arrayContaining([expect.objectContaining({ type:'gold', amount:-15 })]));
    expect(runs.refused).toBe(false);
    expect(runs.untouched).toBe(true);
    expect(runs.pure).toBe(true);
  });

test('border wardens import widens and narrows deeds within their guards and adds a mercenary deed',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [BORDER_WARDENS]);
    await startPreparedParityGame(page, BELA_1241);
    await page.evaluate(installReference);
    const result = await page.evaluate(function () {
      const R = window.REALM, action = R.action, copy = R.copy;
      const rng = FB.getRngState(), uid = FB.getUidCounter(), live = FB.state, base = JSON.stringify(live);
      function view(s, id) { return { suits:FB.deeds.suits(s, id), offered:FB.deeds.offered(s, id) }; }
      const peace = copy(R.endWars);
      const disbanded = copy(function (s) { s.player.flags = s.player.flags || {}; s.player.flags.e2e_wardens_disbanded = 1; });
      const envoy = copy(function (s) { s.player.flags = s.player.flags || {}; s.player.flags.e2e_envoy_ready = 1; });
      const reads = {
        liveMercs:view(live, 'hire_mercs'), peaceMercs:view(peace, 'hire_mercs'),
        disbandedMercs:view(disbanded, 'hire_mercs'),
        liveLevy:view(live, 'e2e_warden_levy'), peaceLevy:view(peace, 'e2e_warden_levy'),
        liveEnvoy:view(live, 'send_envoy'), readyEnvoy:view(envoy, 'send_envoy'),
        levyCosts:action('e2e_warden_levy').preview(copy()).costs,
        pure:base === JSON.stringify(live) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
      function run(id, gold, prestige, patch) {
        const s = copy(function (c) { c.player.gold = gold; c.player.prestige = prestige; if (patch) patch(c); });
        const companies = s.player.war ? s.player.war.mercCos || 0 : null;
        const can = action(id).can(s);
        const ran = action(id).run(s);
        const entry = s.log[s.log.length - 1];
        return { can:can, ran:ran, gold:s.player.gold, prestige:s.player.prestige,
          companies:s.player.war ? (s.player.war.mercCos || 0) - companies : null,
          news:entry && entry.msg ? entry.msg.key : null };
      }
      const runs = {
        levy:run('e2e_warden_levy', 100, 50),
        mercs:run('hire_mercs', 100, 50),
        shortMercs:run('hire_mercs', 30, 50),
        peaceLevy:run('e2e_warden_levy', 100, 50, R.endWars)
      };
      FB.setRngState(rng); FB.setUidCounter(uid);
      return { reads:reads, runs:runs, routine:FBDATA.deedRoutines.hire_mercs };
    });
    const r = result.reads;
    expect(r.pure).toBe(true);
    expect(r.liveMercs).toEqual({ suits:true, offered:true });
    // The replaced visibility no longer asks for a war; the operation's guard still does.
    expect(r.peaceMercs).toEqual({ suits:true, offered:false });
    expect(r.disbandedMercs).toEqual({ suits:false, offered:false });
    expect(r.liveLevy).toEqual({ suits:true, offered:true });
    expect(r.peaceLevy).toEqual({ suits:true, offered:false });
    expect(r.liveEnvoy).toEqual({ suits:false, offered:false });
    expect(r.readyEnvoy).toEqual({ suits:true, offered:true });
    expect(r.levyCosts).toEqual(expect.arrayContaining([
      expect.objectContaining({ type:'gold', amount:-5 }),
      expect.objectContaining({ type:'prestige', amount:-2 })]));
    expect(result.routine).toEqual({ costs:{ gold:40 }, operation:'mercenary_company' });
    expect(result.runs.levy).toEqual({ can:true, ran:true, gold:95, prestige:48, companies:1,
      news:'news.war.mercenaries_join' });
    expect(result.runs.mercs).toEqual(expect.objectContaining({ can:true, ran:true, gold:60, prestige:50, companies:1 }));
    expect(typeof result.runs.shortMercs.can).toBe('string');
    expect(result.runs.shortMercs).toEqual(expect.objectContaining({ ran:false, gold:30, companies:0 }));
    expect(result.runs.peaceLevy).toEqual(expect.objectContaining({ ran:false, gold:100, prestige:50 }));
  });

test('exile court import uses the new condition fields and measured reasons',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [EXILE_COURT]);
    await startPreparedParityGame(page, WILLIAM_1066);
    await page.evaluate(installReference);
    const result = await page.evaluate(function () {
      const R = window.REALM, action = R.action, copy = R.copy, withStanding = R.withStanding;
      const rng = FB.getRngState(), uid = FB.getUidCounter(), live = FB.state, base = JSON.stringify(live);
      const restored = copy(function (s) { s.chars[s.player.charId].restorationRight = true; });
      const humble = copy(function (s) { s.player.prestige = 100.4; });
      const renowned = copy(function (s) { s.player.prestige = 200; });
      const reads = {
        warLive:FB.deeds.offered(live, 'declare_war'), warRestored:FB.deeds.offered(restored, 'declare_war'),
        rallyLive:FB.deeds.offered(live, 'e2e_rally_exiles'),
        rallyRestored:FB.deeds.offered(restored, 'e2e_rally_exiles'),
        buyLive:withStanding(0, function () { return action('buy_county').can(copy()); }),
        buyDistrusted:withStanding(-55.4, function () { return action('buy_county').can(copy()); }),
        rallyHumble:withStanding(0, function () { return action('e2e_rally_exiles').can(humble); }),
        rallyUnfavored:withStanding(4.6, function () { return action('e2e_rally_exiles').can(renowned); }),
        rallyReady:withStanding(12, function () { return action('e2e_rally_exiles').can(renowned); }),
        pure:base === JSON.stringify(live) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
      const ran = withStanding(12, function () { return action('e2e_rally_exiles').run(renowned); });
      FB.setRngState(rng); FB.setUidCounter(uid);
      return { reads:reads, ran:ran, prestige:renowned.player.prestige,
        eligibility:FBDATA.deeds.find(function (d) { return d.id === 'buy_county'; }).eligibility };
    });
    const r = result.reads;
    expect(r.pure).toBe(true);
    expect(r.warLive).toBe(true);
    expect(r.warRestored).toBe(false);
    expect(r.rallyLive).toBe(true);
    expect(r.rallyRestored).toBe(true);
    expect(r.buyLive).toBe(true);
    expect(r.buyDistrusted).toMatch(/^Only a \S+ who trusts you sells land \(Standing -40\+, now -55\)\.$/);
    expect(r.rallyHumble).toMatch(/^Exiles follow renown: 150 prestige and Standing 10 with your \S+ \(now 100 and 0\)\.$/);
    expect(r.rallyUnfavored).toMatch(/^Exiles follow renown: 150 prestige and Standing 10 with your \S+ \(now 200 and 5\)\.$/);
    expect(r.rallyReady).toBe(true);
    expect(result.ran).toBe(true);
    expect(result.prestige).toBe(180);
    expect(result.eligibility.liegeStandingMin).toBe(-40);
  });

test('malformed operations, condition fields and reasons reject before any change',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (mods) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const chance = { chance:{ base:0.5 }, success:{ effects:{ gold:1 } }, failure:{ effects:{ gold:-1 } } };
      function routine(id, record) { const table = {}; table[id] = record; return { deedRoutines:table }; }
      function deed(record) { return { deeds:[record] }; }
      const faults = {
        wardens:FB.mods.validate(JSON.parse(mods[0])),
        exiles:FB.mods.validate(JSON.parse(mods[1])),
        unknownOperation:FB.mods.validate(routine('hire_mercs', { costs:{ gold:15 }, operation:'conjure' })),
        numericOperation:FB.mods.validate(routine('hire_mercs', { operation:7 })),
        operationAndEffects:FB.mods.validate(routine('hire_mercs', { operation:'mercenary_company', effects:{ gold:1 } })),
        chanceOperation:FB.mods.validate(routine('hire_mercs', Object.assign({ operation:'mercenary_company' }, chance))),
        handlerRun:FB.mods.validate(routine('declare_war', { operation:'mercenary_company' })),
        standingBounds:FB.mods.validate(deed({ id:'buy_county', eligibility:{ reason:'Too cold.', liegeStandingMin:300 } })),
        prestigeBounds:FB.mods.validate(deed({ id:'declare_independence', eligibility:{ reason:'Too humble.', prestigeMin:-1 } })),
        flagType:FB.mods.validate(deed({ id:'declare_war', visibility:{ restorationRight:'yes' } })),
        nestedFlag:FB.mods.validate(deed({ id:'petition_liege', visibility:{ anyOf:[{ riseRewardByStanding:1 }] } })),
        routeFlag:FB.mods.validate(deed({ id:'petition_liege', visibility:{ landlessCountyRoute:null } })),
        reasonMissing:FB.mods.validate(deed({ id:'buy_county', eligibility:{ liegeStandingMin:20 } })),
        visibilityReason:FB.mods.validate(deed({ id:'send_envoy', visibility:{ reason:'Envoys only.', sovereign:true } }))
      };
      return { faults:faults,
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    }, [BORDER_WARDENS, EXILE_COURT]);
    const f = result.faults;
    expect(f.wardens).toEqual([]);
    expect(f.exiles).toEqual([]);
    expect(f.unknownOperation.join(' ')).toContain('deedRoutines.hire_mercs.operation is unknown.');
    expect(f.numericOperation.join(' ')).toContain('deedRoutines.hire_mercs.operation is unknown.');
    expect(f.operationAndEffects.join(' ')).toContain(
      'deedRoutines.hire_mercs needs exactly one effects record, queueEvent or operation.');
    expect(f.chanceOperation.join(' ')).toContain(
      'deedRoutines.hire_mercs keeps its effects, events and news on its success and failure branches.');
    expect(f.handlerRun.join(' ')).toContain('deedRoutines.declare_war needs an action with shared transaction dispatch.');
    expect(f.standingBounds.join(' ')).toContain('buy_county.eligibility.liegeStandingMin must be an integer from -100 to 100.');
    expect(f.prestigeBounds.join(' ')).toContain('declare_independence.eligibility.prestigeMin must be an integer from 0 to 100000.');
    expect(f.flagType.join(' ')).toContain('declare_war.visibility.restorationRight must be boolean.');
    expect(f.nestedFlag.join(' ')).toContain('petition_liege.visibility.anyOf[0].riseRewardByStanding must be boolean.');
    expect(f.routeFlag.join(' ')).toContain('petition_liege.visibility.landlessCountyRoute must be boolean.');
    expect(f.reasonMissing.join(' ')).toContain('buy_county.eligibility.reason must be a non-empty string.');
    expect(f.visibilityReason.join(' ')).toContain('send_envoy.visibility.reason is not recognized.');
    expect(result.pure).toBe(true);
  });
