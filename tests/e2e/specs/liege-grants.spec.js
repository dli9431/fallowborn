'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/modifiers.js',
  'data/actions.js',
  'data/events_noble.js',
  'data/map_data.js',
  'data/lexicons.js',
  'data/systems.js',
  'data/cultures.js',
  'data/bookmark_476.js',
  'data/bookmark_476_italy.js',
  'js/actions.js',
  'js/events.js',
  'js/lexicon.js',
  'js/systems.js',
  'js/politics.js',
  'js/lordships.js',
  'js/world.js',
  'js/ui_modals.js'
]);

/* Feudal patronage from the liege (docs/designs/realms.md): the petition for
   title grants land inside the realm — never the liege's seat, never his last
   directly held county — and only the crown can recognize a ducal claim. A duke's
   man who gains a duchy majority keeps the land as a claim without the style,
   and a duke kneeling to a mere duke lapses back a rung. Exercised at the
   engine level in a fresh deterministic context. */

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { startParityGame } = require('../support/game/parity');
const { evaluatePackLiterals, loadEventPack } = require('../support/event-text');
const nobleLiteralFixture = require('../fixtures/event-literals/noble.json');

async function startGame(page, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  // helpers live in the page: evaluate callbacks cannot close over Node scope
  await page.evaluate(function () {
    window.LG = {
      /* shared reset: a clean, paused, landed count with no liege and no
         wars, seated on a mainland home with 2+ non-wasteland neighbors so
         grant candidates can exist */
      resetCount: function (s) {
        var p = s.player;
        var homeId = p.provinceId;
        function good(pid) {
          var n = 0;
          for (var nb in (FB.world.adj[pid] || {})) {
            if (!FB.world.byId[nb].wasteland) n++;
          }
          return n >= 2;
        }
        if (!good(homeId)) {
          for (var pid in s.owner) {
            if (!FB.world.byId[pid].wasteland && good(pid)) {
              homeId = pid;
              break;
            }
          }
        }
        FB.game.setPaused(true);
        FB.game.observe = false;
        p.dead = false;
        p.tier = 4;
        p.liege = null;
        p.provinceId = homeId;
        p.provs = [homeId];
        p.travel = null;
        p.war = null;
        p.greatHolyWar = null;
        p.gold = 100;
        p.prestige = 500;
        p.piety = 0;
        FB.setCountySupport(FB.state, p.provinceId, 30);
        p.flags = {};
        delete p.titleLapse;
        delete p.liegeGrants;
        s.greatHolyWar = null;
        s.armies = [];
        for (var rid in s.realms) {
          if (s.realms[rid]) s.realms[rid].war = null;
        }
        s.owner[homeId] = 'player';
        s.holder[homeId] = 'player';
        FB.foundPlayerRealm(s);
        s.realms.player.rank = 1;
        s.realms.player.liege = null;
        s.realms.player.capital = homeId;
        FB.invalidateRealmCache();
        return homeId;
      },
      makeRealm: function (s, id, name, rank, liege, capital, religion, culture) {
        s.realms[id] = {
          id:id,
          name:name,
          color:'#7a3f35',
          capital:capital,
          aggression:0,
          rank:rank,
          liege:liege,
          alive:true,
          favor:0,
          religion:religion,
          ruler:{
            name:name + ' Ruler',
            sex:'m',
            culture:culture,
            age:40,
            mar:7,
            trait:'ambitious',
            generation:1
          }
        };
      },
      /* a two-county duchy that does not contain the given county */
      smallDuchy: function (s, excludePid) {
        for (var did in FBDATA.duchies) {
          var cs = FB.duchyCounties(did);
          if (cs.length === 2 && cs.indexOf(excludePid) < 0) return did;
        }
        return null;
      },
      giveToPlayer: function (s, pid, sovereignId) {
        s.owner[pid] = sovereignId;
        s.holder[pid] = 'player';
        if (s.player.provs.indexOf(pid) < 0) s.player.provs.push(pid);
      },
      swearTo: function (s, rid) {
        s.player.liege = rid;
        s.realms.player.liege = rid;
        FB.invalidateRealmCache();
      },
      neighbors: function (s, pid) {
        var out = [];
        for (var nb in (FB.world.adj[pid] || {})) {
          if (!FB.world.byId[nb].wasteland) out.push(nb);
        }
        return out;
      },
      deed: function (id) {
        for (var i = 0; i < FB.instants.length; i++) {
          if (FB.instants[i].id === id) return FB.instants[i];
        }
        return null;
      }
    };
  });
}

test('a duke’s man who gains a duchy majority keeps the land but not the style',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var out = {};
      var homeId = LG.resetCount(s);
      LG.makeRealm(s, 'lg_duke', 'Test Duchy', 2, null, homeId,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_duke');
      var did = LG.smallDuchy(s, homeId);
      out.duchyFound = !!did;
      var cs = did ? FB.duchyCounties(did) : [];
      for (var i = 0; i < cs.length; i++) LG.giveToPlayer(s, cs[i], 'lg_duke');
      FB.invalidateRealmCache();
      out.holdsMajority = !!FB.playerDuchy(s);

      FB.checkTierPromotions(s);
      out.tier = p.tier;
      out.liege = p.liege;
      out.realmLiege = s.realms.player.liege;
      out.rank = s.realms.player.rank;
      out.claimHint = !!(p.flags && p.flags.duchy_claim_hint);

      // the claim survives until the crown or independence: still a count
      FB.checkTierPromotions(s);
      out.stillTier = p.tier;
      return out;
    });

    expect(result).toEqual({
      duchyFound: true,
      holdsMajority: true,
      tier: 4,
      liege: 'lg_duke',
      realmLiege: 'lg_duke',
      rank: 1,
      claimHint: true,
      stillTier: 4
    });
  });

test('a king’s vassal qualifies for Duke but must fund the explicit claim',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var out = {};
      var homeId = LG.resetCount(s);
      LG.makeRealm(s, 'lg_king', 'Test Kingdom', 3, null, homeId,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_king');
      var did = LG.smallDuchy(s, homeId);
      out.duchyFound = !!did;
      var cs = did ? FB.duchyCounties(did) : [];
      for (var i = 0; i < cs.length; i++) LG.giveToPlayer(s, cs[i], 'lg_king');
      FB.invalidateRealmCache();

      FB.checkTierPromotions(s);
      out.tierBeforeClaim = p.tier;
      out.liege = p.liege;
      out.realmLiege = s.realms.player.liege;
      out.rankBeforeClaim = s.realms.player.rank;
      out.claimHint = !!(p.flags && p.flags.duchy_claim_hint);
      out.ownerKept = cs.length > 0 &&
        cs.every(function (pid) { return s.owner[pid] === 'lg_king'; });
      var status = FB.rankElevationStatus(s);
      out.eligible = status.eligible;
      out.targetTier = status.targetTier;
      out.cost = status.cost;
      p.gold = status.cost.gold;
      p.prestige = status.cost.prestige;
      var queued = FB.queueRankElevationOffer(s, 'higher');
      out.claimed = !!queued && FB.claimRankElevation(s, queued.ctx);
      out.tierAfterClaim = p.tier;
      out.rankAfterClaim = s.realms.player.rank;
      out.resourcesAfterClaim = {
        gold:p.gold, prestige:p.prestige, piety:p.piety
      };
      return out;
    });

    expect(result).toEqual({
      duchyFound: true,
      tierBeforeClaim: 4,
      liege: 'lg_king',
      realmLiege: 'lg_king',
      rankBeforeClaim: 1,
      claimHint: false,
      ownerKept: true,
      eligible:true,
      targetTier:5,
      cost:{ gold:1500, prestige:600, piety:0 },
      claimed:true,
      tierAfterClaim:5,
      rankAfterClaim:2,
      resourcesAfterClaim:{ gold:0, prestige:0, piety:0 }
    });
  });

test('an independent count with a duchy majority waits for a claim',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var out = {};
      var homeId = LG.resetCount(s);
      var did = LG.smallDuchy(s, homeId);
      out.duchyFound = !!did;
      var cs = did ? FB.duchyCounties(did) : [];
      for (var i = 0; i < cs.length; i++) LG.giveToPlayer(s, cs[i], 'player');
      FB.invalidateRealmCache();

      FB.checkTierPromotions(s);
      out.tier = p.tier;
      out.liege = p.liege;
      out.claimHint = !!(p.flags && p.flags.duchy_claim_hint);
      var status = FB.rankElevationStatus(s);
      out.eligible = status.eligible;
      out.targetTier = status.targetTier;
      return out;
    });

    expect(result).toEqual({
      duchyFound: true,
      tier: 4,
      liege: null,
      claimHint: false,
      eligible:true,
      targetTier:5
    });
  });

test('a duke kneeling to a mere duke lapses back to count',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var out = {};
      var B = FBDATA.balance;
      var homeId = LG.resetCount(s);
      LG.makeRealm(s, 'lg_duke', 'Test Duchy', 2, null, homeId,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_duke');
      p.tier = 5;
      FB.foundPlayerRealm(s);
      s.realms.player.rank = 2;
      s.realms.player.liege = 'lg_duke';
      var did = LG.smallDuchy(s, homeId);
      out.duchyFound = !!did;
      var cs = did ? FB.duchyCounties(did) : [];
      for (var i = 0; i < cs.length; i++) LG.giveToPlayer(s, cs[i], 'lg_duke');
      FB.invalidateRealmCache();

      FB.checkTierPromotions(s);
      out.stamped = !!p.titleLapse && p.titleLapse.tier === 5;

      s.turn += (B.titleLapseDemoteDays || 540) + 1;
      FB.checkTierPromotions(s);
      out.fallenTier = p.tier;
      out.lapseCleared = !p.titleLapse;
      out.liegeKept = p.liege;
      out.rank = s.realms.player.rank;

      // the land remains, the style stays out of reach: stable as a count
      FB.checkTierPromotions(s);
      out.stillTier = p.tier;
      return out;
    });

    expect(result).toEqual({
      duchyFound: true,
      stamped: true,
      fallenTier: 4,
      lapseCleared: true,
      liegeKept: 'lg_duke',
      rank: 1,
      stillTier: 4
    });
  });

test('a duke sworn to a king keeps his style (no lapse under the crown)',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var out = {};
      var homeId = LG.resetCount(s);
      LG.makeRealm(s, 'lg_king', 'Test Kingdom', 3, null, homeId,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_king');
      p.tier = 5;
      FB.foundPlayerRealm(s);
      s.realms.player.rank = 2;
      s.realms.player.liege = 'lg_king';
      var did = LG.smallDuchy(s, homeId);
      out.duchyFound = !!did;
      var cs = did ? FB.duchyCounties(did) : [];
      for (var i = 0; i < cs.length; i++) LG.giveToPlayer(s, cs[i], 'lg_king');
      FB.invalidateRealmCache();

      FB.checkTierPromotions(s);
      out.noLapse = !p.titleLapse;
      out.tier = p.tier;
      return out;
    });

    expect(result).toEqual({
      duchyFound: true,
      noLapse: true,
      tier: 5
    });
  });

test('grant candidates exclude the liege’s seat and his last county',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var me = s.chars[s.player.charId];
      var out = {};
      var homeId = LG.resetCount(s);
      LG.makeRealm(s, 'lg_duke', 'Test Duchy', 2, null, null,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_duke');
      var nbs = LG.neighbors(s, homeId);
      out.twoNeighbors = nbs.length >= 2;
      var a = nbs[0], b = nbs[1];
      s.owner[a] = 'lg_duke';
      s.holder[a] = 'lg_duke';
      s.owner[b] = 'lg_duke';
      s.holder[b] = 'lg_duke';
      s.realms.lg_duke.capital = a;
      FB.invalidateRealmCache();

      // two counties in hand, one of them his seat: only the other is giftable
      var cands = FB.liegeGrantCandidates(s);
      out.onlyNonCapital = cands.length === 1 && cands[0] === b;

      // one county in hand: nothing at all — he would give his power base away
      s.holder[b] = 'player';
      s.player.provs.push(b);
      FB.invalidateRealmCache();
      out.emptyWhenOneLeft = FB.liegeGrantCandidates(s).length === 0;
      return out;
    });

    expect(result).toEqual({
      twoNeighbors: true,
      onlyNonCapital: true,
      emptyWhenOneLeft: true
    });
  });

test('grantByLiege grants a county inside the realm and keeps the liege',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var out = {};
      var homeId = LG.resetCount(s);
      LG.makeRealm(s, 'lg_duke', 'Test Duchy', 2, null, null,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_duke');
      var nbs = LG.neighbors(s, homeId);
      out.twoNeighbors = nbs.length >= 2;
      var a = nbs[0], b = nbs[1];
      s.owner[a] = 'lg_duke';
      s.holder[a] = 'lg_duke';
      s.owner[b] = 'lg_duke';
      s.holder[b] = 'lg_duke';
      s.realms.lg_duke.capital = a;
      FB.invalidateRealmCache();

      // b is the only candidate (a is his seat), so the pick is deterministic
      FB.grantByLiege(s);
      out.gotCounty = p.provs.indexOf(b) >= 0;
      out.holderFlipped = s.holder[b] === 'player';
      out.liegeKept = p.liege === 'lg_duke';
      out.realmLiegeKept = s.realms.player.liege === 'lg_duke';
      out.ownerKept = s.owner[b] === 'lg_duke';
      out.dukeKeepsSeat = s.holder[a] === 'lg_duke' &&
        !!s.realms.lg_duke.alive;
      out.grantCounted = (p.liegeGrants || 0) === 1;
      out.tierStayed = p.tier === 4;
      return out;
    });

    expect(result).toEqual({
      twoNeighbors: true,
      gotCounty: true,
      holderFlipped: true,
      liegeKept: true,
      realmLiegeKept: true,
      ownerKept: true,
      dukeKeepsSeat: true,
      grantCounted: true,
      tierStayed: true
    });
  });

test('a generated local lord cannot grant a county title',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var homeId = LG.resetCount(s);
      p.tier = 3;
      p.provs = [];
      s.realms.player.rank = 0;
      p.liege = 'lg_story_lord';
      s.realms.player.liege = 'lg_story_lord';
      s.chars.lg_story_lord = {
        id:'lg_story_lord', name:'Lord of Galway', sex:'m', born:s.date.year - 40,
        culture:me.culture, religion:me.religion, dead:false, role:'lord'
      };
      s.owner[homeId] = 'lg_story_lord';
      s.holder[homeId] = 'lg_story_lord';
      FB.invalidateRealmCache();

      var blocked = FB.rankElevationStatus(
        s, null, { route:'county' }).reason;
      var rejected = FB.grantByLiege(s);
      var afterStoryLord = {
        rejected:rejected === false,
        reason:blocked,
        tier:p.tier,
        holder:s.holder[homeId],
        provs:p.provs.slice()
      };

      LG.makeRealm(s, 'lg_duke', 'Test Duchy', 2, null, null,
        me.religion, me.culture);
      LG.makeRealm(s, 'lg_count', 'County of Galway', 1, 'lg_duke', homeId,
        me.religion, me.culture);
      p.liege = 'lg_count';
      s.realms.player.liege = 'lg_count';
      s.owner[homeId] = 'lg_duke';
      s.holder[homeId] = 'lg_count';
      FB.setRealmRulerStanding(s, 'lg_count', 100);
      p.gold = 800;
      p.prestige = 400;
      FB.invalidateRealmCache();
      var titledCanGrant = FB.rankElevationStatus(
        s, null, { route:'county' }).ready;
      var offer = FB.queueRankElevationOffer(s, 'county');
      var granted = !!offer && FB.claimRankElevation(s, offer.ctx);

      return {
        blocked:afterStoryLord,
        titledCanGrant:titledCanGrant,
        granted:granted,
        tier:p.tier,
        holder:s.holder[homeId],
        liege:p.liege,
        gold:p.gold,
        prestige:p.prestige
      };
    });

    expect(result).toEqual({
      blocked:{
        rejected:true,
        reason:'No higher ruler can grant a county. Their seat, last personal county and vassals’ counties are protected.',
        tier:3,
        holder:'lg_story_lord',
        provs:[]
      },
      titledCanGrant:false,
      granted:false,
      tier:3,
      holder:'lg_count',
      liege:'lg_count',
      gold:800,
      prestige:400
    });
  });

test('the petition deed explains itself when the liege has nothing to give',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var me = s.chars[s.player.charId];
      var out = {};
      var homeId = LG.resetCount(s);
      LG.makeRealm(s, 'lg_duke', 'Test Duchy', 2, null, null,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_duke');
      FB.setRealmRulerStanding(s, 'lg_duke', 100);
      var deed = LG.deed('petition_liege');
      out.deedFound = !!deed;
      if (!deed) return out;

      // standing and prestige suffice, but the duke holds no land in his gift
      out.noGiftReason = typeof deed.can(s) === 'string';
      out.descHintsCrown = deed.desc(s).indexOf('crown') >= 0;

      // land in hand (one county not his seat): the deed opens
      var nbs = LG.neighbors(s, homeId);
      out.twoNeighbors = nbs.length >= 2;
      var a = nbs[0], b = nbs[1];
      s.owner[a] = 'lg_duke';
      s.holder[a] = 'lg_duke';
      s.owner[b] = 'lg_duke';
      s.holder[b] = 'lg_duke';
      s.realms.lg_duke.capital = a;
      FB.invalidateRealmCache();
      out.canWhenGiftable = deed.can(s) === true;

      // a king liege gets the full ask (lands and style)
      LG.makeRealm(s, 'lg_king', 'Test Kingdom', 3, null, null,
        me.religion, me.culture);
      LG.swearTo(s, 'lg_king');
      FB.setRealmRulerStanding(s, 'lg_king', 100);
      out.descUnderKing = deed.desc(s).indexOf('higher style') >= 0;
      return out;
    });

    expect(result).toEqual({
      deedFound: true,
      noGiftReason: true,
      descHintsCrown: true,
      twoNeighbors: true,
      canWhenGiftable: true,
      descUnderKing: true
    });
  });

test('476 roman_civic rulers are never offered vassal_demand or feudal hierarchy events while live noble events adapt',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, {
      bookmark:'476', code:'NOBLE-476-curialis_476-ravenna-m-Marcus'
    });
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      const homeId = p.provinceId;
      FB.game.setPaused(true);
      p.tier = 4;
      p.provs = [homeId];
      p.liege = null;
      p.gold = 100;
      p.flags = {};
      s.owner[homeId] = 'player';
      s.holder[homeId] = 'player';
      FB.foundPlayerRealm(s);
      s.realms.player.rank = 1;
      s.realms.player.liege = null;
      s.realms.player.capital = homeId;
      s.authority.governments.player = Object.assign({}, s.authority.governments.player, {
        formId:'roman_civic'
      });
      // Stage a synthetic subordinate realm so even isLiege:true cannot bypass feudal_service.
      s.realms.civic_sub = {
        id:'civic_sub', name:'Subordinate', color:'#7a3f35', capital:homeId,
        aggression:0, rank:1, liege:'player', alive:true, favor:0,
        religion:me.religion,
        ruler:{ name:'Sub', sex:'m', culture:me.culture, age:35, mar:5, trait:'ambitious', generation:1 }
      };
      FB.invalidateRealmCache();

      const gov = FB.eventViewerGovernment(s);
      const feudalEnabled = FB.systemEnabled(s, 'feudal_service');
      const feudalIds = [
        'vassal_tenure_renewal', 'vassal_demand', 'liege_summons', 'title_request',
        'county_petition', 'independence_offer', 'liege_tax', 'liege_appeal',
        'vassal_petition', 'vassal_feud', 'vassal_tax_refusal', 'vassal_revoke',
        'vassal_revolt', 'attainder_summons', 'attainder_sentence'
      ];
      const feudalBlocked = feudalIds.every(function (id) {
        const ev = FB.eventById(id);
        return ev && !FB.systemContentEnabled(s, ev) && FB.queueEvent(s, id, {}) === null;
      });

      const allEvents = FBDATA.events;
      const demand = Object.assign({}, FB.eventById('vassal_demand'), {
        trigger:Object.assign({}, FB.eventById('vassal_demand').trigger, { chance:1 })
      });
      FBDATA.events = [demand];
      FB.invalidateEventIndex();
      let pickedDemand = 0;
      for (let i = 0; i < 12; i++) {
        s.eventQueue = [];
        s.slotDays = [s.date.day];
        if (FB.pickDailyEvents(s).some(function (ev) { return ev.id === 'vassal_demand'; })) {
          pickedDemand++;
        }
      }
      FBDATA.events = allEvents;
      FB.invalidateEventIndex();

      const liveIds = ['hold_court_event', 'court_feast', 'df_revolt', 'reeve_false_ledgers', 'poacher_before_bench'];
      const liveEnabled = liveIds.every(function (id) {
        return FB.systemContentEnabled(s, FB.eventById(id));
      });
      // df_revolt stays live across eras; only option 2 requires feudal_service.
      p.liege = 'civic_sub';
      const revolt = FB.eventById('df_revolt');
      const revoltOp0 = FB.eventOptionStatus(s, revolt, revolt.options[0], {});
      const revoltOp2 = FB.eventOptionStatus(s, revolt, revolt.options[2], {});
      p.liege = null;

      return {
        govId:gov && gov.id,
        feudalEnabled:feudalEnabled,
        feudalBlocked:feudalBlocked,
        pickedDemand:pickedDemand,
        liveEnabled:liveEnabled,
        revoltOp0Visible:revoltOp0.visible,
        revoltOp2Visible:revoltOp2.visible,
        revoltOp2Locked:!!revoltOp2.systemLocked,
        adaptedFeast:FB.eventText(s, p.charId, FB.eventById('court_feast'), 'text', {}),
        adaptedBacklash:FB.eventText(s, p.charId, FB.eventById('cultural_backlash'), 'options.1.desc', {}),
        adaptedLedgers:FB.eventText(s, p.charId, FB.eventById('reeve_false_ledgers'), 'options.0.label', {})
      };
    });

    expect(result.govId).toBe('roman_civic');
    expect(result.feudalEnabled).toBe(false);
    expect(result.feudalBlocked).toBe(true);
    expect(result.pickedDemand).toBe(0);
    expect(result.liveEnabled).toBe(true);
    expect(result.revoltOp0Visible).toBe(true);
    expect(result.revoltOp2Visible).toBe(false);
    expect(result.revoltOp2Locked).toBe(true);
    expect(result.adaptedFeast).toContain('subordinates');
    expect(result.adaptedFeast).not.toContain('vassals');
    expect(result.adaptedBacklash).toContain('civitas');
    expect(result.adaptedLedgers).toContain('estate');
  });

test('867 noble hierarchy gates, faith abstentions, papal immunity and English term parity hold',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      const homeId = LG.resetCount(s);
      me.religion = 'catholic';
      p.gold = 100;

      // vassal_demand requires isLiege:true in 867 as well as feudal_service.
      const demand = FB.eventById('vassal_demand');
      const demandWithoutVassal = FB.checkTrigger(s, demand.trigger);
      LG.makeRealm(s, 'lg_vassal', 'Test Barony', 1, 'player', homeId, me.religion, me.culture);
      FB.invalidateRealmCache();
      const demandWithVassal = FB.systemContentEnabled(s, demand) && FB.checkTrigger(s, demand.trigger);

      // liege_summons op3 requires papacy and a non-null faith head.
      const summons = FB.eventById('liege_summons');
      p.flags.bishop = 1;
      const catholicImmunity = FB.eventOptionStatus(s, summons, summons.options[3], {}).visible;
      const catholicImmunityDesc = FB.eventText(s, p.charId, summons, 'options.3.desc', {});
      me.religion = 'orthodox';
      const orthodoxImmunity = FB.eventOptionStatus(s, summons, summons.options[3], {}).visible;
      // A branch that drops the office also loses the papal system, so neither gate admits it.
      const headlessId = FB.createFaith(s, {
        id:'e2e_headless_papacy', name:'Headless Papal Test', parent:'catholic',
        relationToParent:'in_fold', properties:{ head:null }
      });
      me.religion = 'e2e_headless_papacy';
      const headlessPapacySystemEnabled = FB.systemEnabled(s, 'papacy');
      const headlessPapacyImmunity = FB.eventOptionStatus(s, summons, summons.options[3], {}).visible;
      delete p.flags.bishop;

      // court_feast op2/op3 split on abstentions:'alcohol' without dropping Zoroastrian or Samaritan.
      const feast = FB.eventById('court_feast');
      const feastByFaith = {};
      ['catholic', 'norse_pagan', 'jewish', 'zoroastrian', 'samaritan', 'sunni'].forEach(function (faithId) {
        me.religion = faithId;
        feastByFaith[faithId] = [
          FB.eventOptionStatus(s, feast, feast.options[2], {}).visible,
          FB.eventOptionStatus(s, feast, feast.options[3], {}).visible
        ];
      });

      // Exact 867 Catholic English text parity across converted noble events.
      me.religion = 'catholic';
      function txt(id, path, ctx) {
        return FB.eventText(s, p.charId, FB.eventById(id), path, ctx || {});
      }
      const parity = {
        renewalDesc:txt('vassal_tenure_renewal', 'options.1.desc'),
        holdCourtText:txt('hold_court_event', 'text'),
        holdCourtOp2:txt('hold_court_event', 'options.2.label'),
        backlashOp1:txt('cultural_backlash', 'options.1.desc'),
        demandTitle:txt('vassal_demand', 'title'),
        demandFail:txt('vassal_demand', 'options.2.failure.text'),
        feastDefault:txt('court_feast', 'text'),
        builderDefault:txt('build_opportunity', 'text'),
        churchOp0:txt('church_relations', 'options.0.desc'),
        summonsTitle:txt('liege_summons', 'title'),
        summonsText:txt('liege_summons', 'text'),
        summonsOp2Label:txt('liege_summons', 'options.2.label'),
        summonsOp2Desc:txt('liege_summons', 'options.2.desc'),
        titleReqTitle:txt('title_request', 'title'),
        countyPetText:txt('county_petition', 'text', { pid:homeId }),
        indepOp1:txt('independence_offer', 'options.1.label'),
        liegeTaxTitle:txt('liege_tax', 'title'),
        liegeTaxText:txt('liege_tax', 'text', { liege:'Wessex' }),
        appealTitle:txt('liege_appeal', 'title'),
        appealFail:txt('liege_appeal', 'options.0.failure.text'),
        reeveTitle:txt('reeve_false_ledgers', 'title'),
        reeveOp0:txt('reeve_false_ledgers', 'options.0.label'),
        poacherOp1:txt('poacher_before_bench', 'options.1.desc'),
        callingPriest:txt('former_calling_petition', 'text', { formerProfession:'priest' }),
        callingNoble:txt('former_calling_petition', 'text', { formerProfession:'noble' }),
        vassalPetTitle:txt('vassal_petition', 'title'),
        vassalFeudTitle:txt('vassal_feud', 'title'),
        vassalTaxText:txt('vassal_tax_refusal', 'text'),
        vassalRevokeTitle:txt('vassal_revoke', 'title'),
        vassalRevoltTitle:txt('vassal_revolt', 'title'),
        hollowCrownText:txt('hc_hollow_crown', 'text'),
        attainderSummonsText:txt('attainder_summons', 'text'),
        attainderSentenceText:txt('attainder_sentence', 'text'),
        attainderLog:txt('attainder_sentence', 'options.0.effects.log'),
        dfMurmursText:txt('df_murmurs', 'text', { province:'London' }),
        dfMurmursOp0:txt('df_murmurs', 'options.0.label'),
        dfLeagueText:txt('df_league', 'text'),
        dfRevoltOp2:txt('df_revolt', 'options.2.label'),
        dfClaimText:txt('df_claim_declared', 'text')
      };

      // Noble pack metadata, trigger keys, system declarations and 867 period membership stay valid.
      const nobleEvents = FBDATA.events.filter(function (ev) { return ev.pack === 'noble'; });
      const nobleFaults = [];
      nobleEvents.forEach(function (ev) {
        const pf = FB.validateEventPeriod(ev, FBDATA.eventPacks);
        if (pf) nobleFaults.push(ev.id + ': ' + pf);
        if (!FB.eventPeriodEnabled(s, ev)) nobleFaults.push(ev.id + ': disabled in 867');
        nobleFaults.push.apply(nobleFaults, FB.validateEventStateConditions(ev));
        [ev.trigger].concat((ev.options || []).map(function (o) { return o.require; })).forEach(function (c) {
          Object.keys(c || {}).forEach(function (k) {
            if (FB.EVENT_TRIGGER_KEYS.indexOf(k) < 0) nobleFaults.push(ev.id + ': unlisted trigger key ' + k);
          });
        });
      });
      const systemFaults = FB.systems.validateCatalogs();

      return {
        demandWithoutVassal:demandWithoutVassal,
        demandWithVassal:demandWithVassal,
        catholicImmunity:catholicImmunity,
        catholicImmunityDesc:catholicImmunityDesc,
        orthodoxImmunity:orthodoxImmunity,
        headlessId:headlessId,
        headlessPapacySystemEnabled:headlessPapacySystemEnabled,
        headlessPapacyImmunity:headlessPapacyImmunity,
        feastByFaith:feastByFaith,
        money:{ m8:FB.money(8), m15:FB.money(15), m20:FB.money(20) },
        nobleFaults:nobleFaults,
        countyName:FB.world.byId[homeId].name,
        systemFaults:systemFaults,
        parity:parity
      };
    });

    const literalScan = evaluatePackLiterals('noble', loadEventPack('noble'), nobleLiteralFixture);
    expect(literalScan.problems).toEqual([]);
    expect(literalScan.counts).toEqual({});
    expect(result.nobleFaults).toEqual([]);
    expect(result.systemFaults).toEqual([]);

    expect(result.demandWithoutVassal).toBe(false);
    expect(result.demandWithVassal).toBe(true);
    expect(result.catholicImmunity).toBe(true);
    expect(result.catholicImmunityDesc).toBe(
      'Appeal to the church’s liberties; gain piety and Standing with the Pope, but deeply offend the liege.'
    );
    expect(result.orthodoxImmunity).toBe(false);
    expect(result.headlessId).toBe('e2e_headless_papacy');
    expect(result.headlessPapacySystemEnabled).toBe(false);
    expect(result.headlessPapacyImmunity).toBe(false);
    expect(result.feastByFaith).toEqual({
      catholic:[true, false],
      norse_pagan:[true, false],
      jewish:[true, false],
      zoroastrian:[true, false],
      samaritan:[true, false],
      sunni:[false, true]
    });
    expect(result.parity).toEqual({
      renewalDesc:'The fiefs will revert to your hand when the remaining ninety days end.',
      holdCourtText:'Court day. Two farmers claim one cow; a widow begs relief of taxes; a merchant accuses your reeve of taking bribes.',
      holdCourtOp2:'Let the reeve sort it out.',
      backlashOp1:'A concession to ancestral tradition may calm the county.',
      demandTitle:'A Baron Grows Bold',
      demandFail:'You make an enemy for life, and other vassals mutter.',
      feastDefault:'Your hall blazes with candles. Neighbors, vassals, and rivals eat your meat and drink your mead — and measure you all the while.',
      builderDefault:'A wandering master mason, church-trained and road-worn, offers to oversee your works before moving on to richer courts.',
      churchOp0:'Dry priests preach kindly of their patrons.',
      summonsTitle:'The Liege’s Banner Call',
      summonsText:'A herald in your liege’s colors: war is declared, and your banner is called to muster with all your strength.',
      summonsOp2Label:'Pay scutage, by the estates’ charter. (' + result.money.m8 + ')',
      summonsOp2Desc:'The estates voted silver for service — the liege must take the coin.',
      titleReqTitle:'A Word With the Liege',
      countyPetText:'You kneel before your liege with a recital of the lord of ' + result.countyName + '’s failures — some real, some invented — and humbly suggest the fief would serve the realm better in your hand.',
      indepOp1:'Report the plotters to the liege.',
      liegeTaxTitle:'The Liege’s Aid',
      liegeTaxText:'Collectors arrive from Wessex with tallies and wax: the lord calls an extraordinary aid upon all his vassals — your chest included.',
      appealTitle:'An Appeal Above Your Liege',
      appealFail:'“I do not poach another man’s vassals.” Worse — a letter about your visit rides back to your liege.',
      reeveTitle:'The Reeve’s Two Tallies',
      reeveOp0:'Audit every holding.',
      poacherOp1:'Let the offense repay the demesne.',
      callingPriest:'Clergy from a small parish ask their former fellow servant for books, lamps, and burial cloth.',
      callingNoble:'Young household knights ask for a proper yard, mounts, and masters of arms.',
      vassalPetTitle:'A Vassal’s Suit',
      vassalFeudTitle:'Knives Between Vassals',
      vassalTaxText:'The season’s tallies come in — and one of your vassals has sent, instead of silver, a letter of excuses as long as your arm.',
      vassalRevokeTitle:'Revocation of a Fief',
      vassalRevoltTitle:'A Vassal Renounces You',
      hollowCrownText:'Envoys bring it back from every court you once outshone: in their chanceries your scribes are corrected, in their halls your heralds are made to wait. The letters still style you as of old — but fewer mouths do, and the land no longer answers for it. A great style without its substance is only noise.',
      attainderSummonsText:'Two of your liege’s serjeants wait in the yard with a sealed writ: you are called to answer for felony — service refused, aid denied, the oath stretched past breaking. The escort’s patience is as short as the court’s: come willingly, or be brought.',
      attainderSentenceText:'The judgment comes under seal and proclamation: for felony proven, your fief is forfeit to the lord who gave it. His officers are already riding to take seizin of the towers. What a court has taken with parchment, only iron can argue back.',
      attainderLog:'Fief attainted and yielded to the liege.',
      dfMurmursText:'The reeves report it carefully, eyes down: the villages are sullen, the tax carts need armed escorts, and an old song about kinder lords is sung again in the taverns of London.',
      dfMurmursOp0:'Feast and gift the worst parishes. (' + result.money.m15 + ')',
      dfLeagueText:'It is no longer songs. Headmen from a dozen villages meet in barns, and a disgraced captain drills them at night. Your bailiff names it plainly: a league, sworn against your house.',
      dfRevoltOp2:'Beg your liege’s aid. (' + result.money.m20 + ')',
      dfClaimText:'It is done openly now: someone publishes a claim to everything you hold — a worm-eaten genealogy, a bought witness, and promises to every malcontent in the county, with foreign coin behind all of it. Men begin choosing which side to kneel to.'
    });
  });
