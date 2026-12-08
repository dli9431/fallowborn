'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_insular.js', 'data/events_rise_insular.js', 'data/economy.js', 'data/cultures.js',
  'data/eras.js', 'data/government_ladders.js', 'data/political_institutions.js',
  'js/rise_paths.js', 'js/rise_freedom.js', 'js/rise_followers.js', 'js/rise_herds.js', 'js/station.js',
  'js/progression.js', 'js/actions.js', 'js/events.js', 'js/lordships.js', 'js/lexicon.js', 'js/main.js',
  'js/mods.js', 'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const PATHS = ['anglo_saxon', 'english_after_conquest', 'gaelic', 'brythonic'];
const EVENTS = {
  rise_anglo_saxon:['rise_anglo_five_hides', 'rise_anglo_sea_crossing', 'rise_anglo_shire_army',
    'rise_anglo_court_errand', 'rise_anglo_church_door'],
  rise_after_conquest:['rise_conquest_new_lords', 'rise_conquest_buy_back', 'rise_conquest_inquest',
    'rise_conquest_lords_war'],
  rise_gaelic:['rise_gaelic_client', 'rise_gaelic_cattle_raid', 'rise_gaelic_poets', 'rise_gaelic_judge',
    'rise_gaelic_three_generations'],
  rise_brythonic:['rise_briton_shares', 'rise_briton_blood_price', 'rise_briton_war_band', 'rise_briton_poet',
    'rise_briton_smith']
};

/* Page helpers. IN.head stages an adult head of one rank, sex, culture and
   year whose family has held its rank for a generation. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const IN = window.IN = {};
    IN.head = function (tier, options) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], want = options || {};
      if (want.year) s.date.year = want.year;
      me.born = s.date.year - 40;
      if (want.culture) me.culture = want.culture;
      if (want.sex) me.sex = want.sex;
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:2000, prestige:1000, piety:300, travel:null, cooldowns:{} });
      me.station = tier;
      if (tier) delete me.unfree;
      IN.established();
      return s;
    };
    IN.established = function () {
      const p = FB.state.player;
      p.lineDepth = Math.max(1, p.lineDepth || 1);
      p.freeholderGeneration = p.lineDepth - 1;
      p.gentryGeneration = p.lineDepth - 1;
    };
    /* A bound household with a lord, ready to ask for freedom. */
    IN.bound = function (options) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], want = options || {};
      if (want.culture) me.culture = want.culture;
      if (want.sex) me.sex = want.sex;
      me.born = s.date.year - 30;
      p.travel = null;
      delete p.flags.in_prison;
      if (p.tier !== 0) FB.setPlayerTier(s, 0, { tenureFormationReason:'rank_change' });
      FB.parentsOf(s, me).concat(FB.siblingsOf(s, me)).forEach(function (c) { c.station = 0; c.unfree = true; });
      FB.ensureSerfTenure(s, 'new_game');
      FB.getRole(s, 'lord', true);
      const lord = { kind:'character', id:FB.freedomCurrentLord(s).id };
      FB.adjustStanding(s, lord, 90 - FB.standingOf(s, lord), 'test:rise_insular');
      p.gold = 2000;
      s.eventQueue = [];
      return s;
    };
    IN.work = function (profession, years) {
      const s = FB.state;
      s.player.profession = profession;
      s.chars[s.player.charId].career = { profession:profession, experience:years };
    };
    IN.learning = function (value) {
      const c = FB.state.chars[FB.state.player.charId];
      c.skills.lea = (c.skills.lea || 0) + value - FB.skillOf(c, 'lea');
    };
    IN.plots = function (count) {
      const p = FB.state.player;
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    IN.followers = function (count, loyalty) {
      const s = FB.state;
      s.player.riseFollowers = { count:count, loyalty:loyalty, gifts:0, faith:s.chars[s.player.charId].religion,
        court:{ realm:null, faith:null } };
    };
    IN.favor = function (value) {
      const s = FB.state, who = { kind:'character', id:FB.getRole(s, 'lord', true).id };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_insular');
    };
    // Room for one more settlement in the household's county.
    IN.room = function () {
      const s = FB.state, pid = s.player.provinceId;
      FB.rememberSettlementSites(s, pid);
      s.dev[pid] = 9;
    };
    IN.quote = function (route, riseRoute) {
      return FB.rankElevationStatus(FB.state, null, { route:route, riseRoute:riseRoute });
    };
    IN.claim = function (status) {
      return FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true });
    };
    IN.names = function () {
      return [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(FB.state, rank); });
    };
    IN.routes = function () {
      return FB.risePaths.climb(FB.state).routes.map(function (row) { return row.id; });
    };
    IN.path = function () {
      return FB.risePaths.idFor(FB.state, FB.state.chars[FB.state.player.charId]);
    };
    IN.heir = function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 20, culture:me.culture,
        religion:me.religion, fatherId:me.id, dyn:me.dyn, traitsN:0, station:1 });
      c.health = 8;
      me.childrenIds.push(c.id);
      FB.touchFamily();
      return c;
    };
  });
}

/* The shared fixture is a free woman farming at London in 867. */
async function start(page, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  await installTools(page);
}

test('each insular people has its own path, with a women’s route at every step', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (ids) {
    function id(year, culture) {
      return FB.risePaths.idFor({ start:{ era:'early_medieval' }, date:{ year:year } }, { culture:culture, religion:'catholic' });
    }
    const table = {};
    ids.forEach(function (key) { table[key] = FBDATA.risePaths[key]; });
    // Soldiers and priests are men, so a route asking only for those is closed to women.
    function women(route) {
      const need = route.requires;
      return !!route.rule || need.sex !== 'm' &&
        (!need.roles || need.roles.some(function (role) { return role !== 'arms' && role !== 'clergy'; }));
    }
    const closed = [];
    ids.forEach(function (key) {
      Object.keys(table[key].steps).forEach(function (rank) {
        const routes = table[key].steps[rank].routes;
        if (!Object.keys(routes).some(function (route) { return women(routes[route]); })) closed.push(key + ' ' + rank);
      });
    });
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const faults = FB.mods.validate({ name:'Insular paths', risePaths:JSON.parse(JSON.stringify(table)) });
    return {
      english:[id(867, 'english'), id(1066, 'english'), id(1067, 'english'), id(1400, 'english')],
      gaelic:[id(500, 'gaelic'), id(1400, 'gaelic')],
      britons:[id(500, 'brezhon'), id(1400, 'brezhon')],
      neighbors:['frankish', 'norse', 'norman', 'greek', 'occitan'].filter(function (culture) {
        return ids.indexOf(id(867, culture)) >= 0 || ids.indexOf(id(1100, culture)) >= 0;
      }),
      closed:closed,
      // A route may not ask for more plots together than one settlement can hold.
      unreachable:ids.filter(function (key) {
        return Object.keys(table[key].steps).some(function (rank) {
          const routes = table[key].steps[rank].routes;
          return Object.keys(routes).some(function (route) {
            return ((routes[route].requires || {}).plots || 0) > FBDATA.balance.landPlotMaxSettlement;
          });
        });
      }),
      stepsWithoutAChoice:ids.filter(function (key) {
        const first = table[key].steps[1].routes;
        return Object.keys(first).length < 2;
      }),
      faults:faults,
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter(),
      review:FBDATA.techImpactReviews.features.rise_insular.mode,
      technology:FB.validateTechnologyData(true).filter(function (row) { return row.indexOf('rise_insular') >= 0; })
    };
  }, PATHS);
  expect(result).toEqual({
    english:['anglo_saxon', 'anglo_saxon', 'english_after_conquest', 'english_after_conquest'],
    gaelic:['gaelic', 'gaelic'], britons:['brythonic', 'brythonic'], neighbors:[], closed:[], unreachable:[],
    stepsWithoutAChoice:[], faults:[], pure:true, review:'none', technology:[]
  });
});

test('the early British and Saxon peoples of 476 take their parent culture’s path', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startPreparedParityGame(page, FRESH_JOURNEYS.find(function (row) { return row.scenario === 'curialis_476'; }));
  await installTools(page);
  const result = await page.evaluate(function () {
    const s = IN.head(1, { culture:'saxon_476', sex:'m' }), me = s.chars[s.player.charId], out = {};
    out.saxon = [IN.path(), IN.names()];
    me.culture = 'brittonic';
    out.briton = IN.path();
    me.culture = 'pictish_476';
    out.north = IN.path();
    return out;
  });
  expect(result).toEqual({
    saxon:['anglo_saxon', ['Bondman', 'Ceorl', 'Thegn', 'King’s Thegn']], briton:'brythonic', north:'brythonic'
  });
});

test('an Anglo-Saxon bondwoman buys freedom, holds land into a new generation and becomes a great lady',
  async function ({ page }, testInfo) {
    await start(page, testInfo);
    const result = await page.evaluate(function () {
      const s = IN.bound(), p = s.player, out = {};
      out.path = IN.path();
      out.names = IN.names();
      out.bound = IN.routes();
      out.flight = FB.eventText(s, p.charId, FB.eventById('flee_serfdom'), 'text', { confidantKind:'other' });
      out.freed = [!!FB.resolveSerfFreedom(s, { route:'purchase' }, {}), p.tier];

      Object.assign(p, { gold:2000, prestige:1000, travel:null });
      IN.room();
      IN.favor(100);
      IN.plots(5);
      p.freeholderGeneration = p.lineDepth;
      const early = IN.quote('manor');
      out.early = [early.ready, early.reason];
      IN.established();
      out.free = IN.routes();
      out.manor = [IN.claim(IN.quote('manor')), p.tier];

      IN.established();
      out.thegn = IN.routes();
      const barony = IN.quote('barony');
      out.barony = [barony.ready, barony.reason, IN.claim(barony), p.tier, FB.landedBaron(s), FB.titleWordFor(s, 3)];
      const heir = IN.heir();
      out.heir = FB.heirOutlook(s, heir).tier;
      return out;
    });
    expect(result.path).toBe('anglo_saxon');
    expect(result.names).toEqual(['Bondwoman', 'Ceorl', 'Landed Lady', 'Great Lady']);
    expect(result.bound).toEqual(expect.arrayContaining(['purchase', 'manumission', 'masters_will', 'freed_client']));
    // The charter towns of a year and a day belong to a later England.
    expect(result.flight).toContain('nobody knows your household');
    expect(result.flight).not.toContain('a year and a day');
    expect(result.freed).toEqual([true, 1]);
    expect(result.early[0]).toBe(false);
    expect(result.early[1]).toContain('later generation');
    expect(result.free).toEqual(['service', 'sea_trade', 'manor']);
    expect(result.manor).toEqual([true, 2]);
    expect(result.thegn).toEqual(['kings_service', 'great_household', 'barony', 'founding']);
    expect(result.barony).toEqual([true, '', true, 3, true, 'Great Lady']);
    expect(result.heir).toBe(3);
  });

test('an Anglo-Saxon man becomes a thegn by trade over the sea and a king’s thegn by service',
  async function ({ page }, testInfo) {
    await start(page, testInfo);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize();
      const s = IN.head(1, { sex:'m' }), p = s.player, out = {};
      IN.room();
      IN.work('merchant', 5);
      p.enterprises = [{ uid:1, type:'market_stall_business', workers:[] }];
      const short = IN.quote('standing', 'sea_trade');
      out.short = [short.ready, short.reason];
      IN.work('merchant', 9);
      const trade = IN.quote('standing', 'sea_trade');
      out.trade = [trade.ready, trade.reason, trade.cost, IN.claim(trade), p.tier, FB.titleWordFor(s, p.tier)];

      p.enterprises = [];
      IN.established();
      IN.favor(70);
      Object.assign(p, { gold:2000, prestige:1000 });
      p.riseBattles = { charId:p.charId, won:2 };
      const service = IN.quote('standing', 'kings_service');
      out.service = [service.ready, service.reason, IN.claim(service), p.tier, FB.landedBaron(s), FB.titleWordFor(s, p.tier)];

      /* Where the ruler gives no settlements, a great household still leads to
         rank 3. The save from before the grant holds no settlement. */
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      const other = IN.head(2, { sex:'f' }).player;
      other.formId = 'lineage_kingship';
      IN.plots(5);
      const house = IN.quote('standing', 'great_household');
      out.house = [house.ready, house.reason, IN.claim(house), other.tier, other.riseReward && other.riseReward.id];
      delete other.formId;
      return out;
    });
    expect(result.short[0]).toBe(false);
    expect(result.short[1]).toContain('9 completed years');
    expect(result.trade).toEqual([true, '', { gold:200, prestige:40, piety:0 }, true, 2, 'Thegn']);
    expect(result.service).toEqual([true, '', true, 3, true, 'King’s Thegn']);
    expect(result.house).toEqual([true, '', true, 3, 'notable']);
  });

test('after 1066 an Anglo-Saxon household keeps its rank and follows the Western next step',
  async function ({ page }, testInfo) {
    await start(page, testInfo);
    const result = await page.evaluate(function () {
      const s = IN.head(1, { year:1066, sex:'m' }), p = s.player, out = {};
      IN.room();
      IN.favor(100);
      out.ceorl = [IN.path(), FB.titleWordFor(s, 1), IN.routes()];
      IN.head(2);
      out.thegn = [FB.titleWordFor(s, 2), FB.risePaths.climb(s).title, IN.routes()];
      p.riseBattles = { charId:p.charId, won:2 };
      const old = IN.quote('standing', 'kings_service');
      const context = FB.rankElevationContext(s, old);
      s.date.year = 1067;
      out.stale = [old.ready, FB.claimRankElevation(s, context, { combinedResult:true }), p.tier];
      out.after = [IN.path(), p.tier, FB.titleWordFor(s, 2), FB.risePaths.climb(s).title, IN.routes()];
      p.tier = 1;
      out.freeholder = IN.routes();
      out.flight = FB.eventText(s, p.charId, FB.eventById('flee_serfdom'), 'text', { confidantKind:'other' });
      p.tier = 2;
      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.kept = [FB.state.player.tier, IN.path()];
      return out;
    });
    expect(result.ceorl).toEqual(['anglo_saxon', 'Ceorl', ['service', 'sea_trade', 'manor']]);
    expect(result.thegn).toEqual(['Thegn', 'King’s Thegn', ['kings_service', 'great_household', 'barony', 'founding']]);
    expect(result.stale).toEqual([true, false, 2]);
    expect(result.after).toEqual(['english_after_conquest', 2, 'Gentry', 'Baron', ['barony', 'founding']]);
    expect(result.freeholder).toEqual(['service', 'manor']);
    expect(result.flight).toContain('a year and a day');
    expect(result.kept).toEqual([2, 'english_after_conquest']);
  });

test('a Gaelic house climbs from bound tenant to a lordship of clients who take its cattle',
  async function ({ page }, testInfo) {
    await start(page, testInfo);
    const result = await page.evaluate(function () {
      const s = IN.bound({ culture:'gaelic', sex:'m' }), p = s.player, out = {};
      out.path = IN.path();
      out.names = IN.names();
      out.bound = [IN.routes(), FB.riseFollowers.terms(s)];
      out.freed = [!!FB.resolveSerfFreedom(s, { route:'purchase' }, {}), p.tier];

      Object.assign(p, { gold:2000, prestige:1000, travel:null });
      p.riseHerds = { stock:{ cattle:9 }, young:{} };
      const few = IN.quote('standing', 'cattle');
      out.few = [few.ready, few.reason];
      out.free = IN.routes();
      p.riseHerds = { stock:{ cattle:10 }, young:{} };
      out.cattle = [IN.claim(IN.quote('standing', 'cattle')), p.tier, FB.titleWordFor(s, 2)];

      IN.established();
      Object.assign(p, { gold:2000, prestige:1000 });
      p.riseHerds = { stock:{ cattle:20 }, young:{} };
      IN.followers(7, 60);
      out.short = IN.quote('standing', 'clients').reason;
      IN.followers(8, 60);
      const lord = IN.quote('standing', 'clients');
      out.lord = [lord.ready, lord.reason, IN.claim(lord), p.tier, p.riseReward && p.riseReward.id,
        FB.landedBaron(s), FB.station.maySeekCounty(p, s), FB.titleWordFor(s, 3)];
      const heir = IN.heir();
      out.heir = [FB.heirOutlook(s, heir).tier, FB.riseHerds.total(s)];
      return out;
    });
    expect(result.path).toBe('gaelic');
    expect(result.names).toEqual(['Bound Tenant', 'Cattle Farmer', 'Man of Means', 'Lord']);
    expect(result.bound[0]).toEqual(expect.arrayContaining(['purchase', 'manumission', 'freed_client']));
    expect(result.bound[1]).toBeNull();
    expect(result.freed).toEqual([true, 1]);
    expect(result.few[0]).toBe(false);
    expect(result.few[1]).toContain('Cattle in your herds: 10 (now 9)');
    expect(result.free).toEqual(['cattle', 'learning', 'church']);
    expect(result.cattle).toEqual([true, 2, 'Man of Means']);
    expect(result.short).toContain('Followers: 8 (now 7)');
    expect(result.lord).toEqual([true, '', true, 3, 'followers', false, true, 'Lord']);
    expect(result.heir).toEqual([3, 20]);
  });

test('a Gaelic woman rises by learning, and her house keeps the rank', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = IN.head(1, { culture:'gaelic' }), p = s.player, out = {};
    IN.work('scholar', 6);
    IN.learning(9);
    const pupil = IN.quote('standing', 'learning');
    out.pupil = [pupil.ready, pupil.reason, IN.claim(pupil), p.tier, FB.titleWordFor(s, 2)];
    Object.assign(p, { gold:2000, prestige:1000 });
    IN.work('scholar', 12);
    IN.learning(13);
    p.gentryGeneration = p.lineDepth;
    out.early = IN.quote('standing', 'master_poet_or_judge').reason;
    IN.established();
    const master = IN.quote('standing', 'master_poet_or_judge');
    out.master = [master.ready, master.reason, IN.claim(master), p.tier, FB.titleWordFor(s, 3)];
    out.heir = FB.heirOutlook(s, IN.heir()).tier;
    return out;
  });
  expect(result.pupil).toEqual([true, '', true, 2, 'Woman of Means']);
  expect(result.early).toContain('later generation');
  expect(result.master).toEqual([true, '', true, 3, 'Lady']);
  expect(result.heir).toBe(3);
});

test('a British bondman learns a free art or serves in the war band, and the heir receives the lordship',
  async function ({ page }, testInfo) {
    await start(page, testInfo);
    const result = await page.evaluate(function () {
      const s = IN.bound({ culture:'brezhon', sex:'m' }), p = s.player, out = {};
      out.path = IN.path();
      out.names = IN.names();
      out.art = FB.risePaths.climb(s).routes.filter(function (row) { return row.id === 'earned_service'; })
        .map(function (row) { return row.name; });
      out.freed = [!!FB.resolveSerfFreedom(s, { route:'purchase' }, {}), p.tier];

      Object.assign(p, { gold:2000, prestige:1000, travel:null });
      IN.favor(70);
      IN.work('soldier', 2);
      out.untried = IN.quote('standing', 'war_band').reason;
      p.riseBattles = { charId:p.charId, won:1 };
      const band = IN.quote('standing', 'war_band');
      out.band = [band.ready, band.reason, IN.claim(band), p.tier];

      Object.assign(p, { gold:2000, prestige:1000 });
      IN.favor(70);
      IN.work('soldier', 8);
      p.riseBattles = { charId:p.charId, won:4 };
      IN.followers(6, 60);
      const captain = IN.quote('standing', 'war_captain');
      out.captain = [captain.ready, captain.reason, IN.claim(captain), p.tier, p.riseReward && p.riseReward.id];

      const heir = IN.heir();
      out.promised = FB.heirOutlook(s, heir).tier;
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      out.passed = [FB.game.succeedTo(heir.id), p.charId === heir.id, p.tier, FB.titleWordFor(s, 3)];
      return out;
    });
    expect(result.path).toBe('brythonic');
    expect(result.names).toEqual(['Bondman', 'Free Kinsman', 'Landed Kinsman', 'Lord']);
    expect(result.art).toEqual(['Learn a free art']);
    expect(result.freed).toEqual([true, 1]);
    expect(result.untried).toContain('Battles won in service: 1 (now 0)');
    expect(result.band).toEqual([true, '', true, 2]);
    expect(result.captain).toEqual([true, '', true, 3, 'followers']);
    expect(result.promised).toBe(3);
    expect(result.passed).toEqual([true, true, 3, 'Lord']);
  });

test('a British woman cannot head a kindred but rises by land and a great household', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = IN.head(1, { culture:'brezhon' }), p = s.player, out = {};
    IN.plots(3);
    const land = IN.quote('standing', 'family_land');
    out.land = [land.ready, land.reason, IN.claim(land), p.tier, FB.titleWordFor(s, 2)];
    IN.established();
    Object.assign(p, { gold:2000, prestige:1000 });
    IN.followers(8, 60);
    const kin = IN.quote('standing', 'kin_head');
    out.kin = [kin.ready, kin.reason, p.tier];
    IN.plots(5);
    const house = IN.quote('standing', 'great_household');
    out.house = [house.ready, house.reason, IN.claim(house), p.tier, FB.titleWordFor(s, 3)];
    return out;
  });
  expect(result.land).toEqual([true, '', true, 2, 'Landed Kinswoman']);
  expect(result.kin[0]).toBe(false);
  expect(result.kin[1]).toContain('A man as head of the household');
  expect(result.kin[2]).toBe(2);
  expect(result.house).toEqual([true, '', true, 3, 'Lady']);
});

test('each path’s events keep to its own people and years', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function (packs) {
    const s = IN.head(1), me = s.chars[s.player.charId], out = { packed:{}, open:{}, people:{} };
    const events = [];
    Object.keys(packs).forEach(function (pack) {
      out.packed[pack] = FBDATA.events.filter(function (ev) { return ev.pack === pack; }).map(function (ev) { return ev.id; });
      out.packed[pack].forEach(function (id) { events.push(FB.eventById(id)); });
    });
    [1066, 1067].forEach(function (year) {
      s.date.year = year;
      out.open[year] = Object.keys(packs).filter(function (pack) {
        return packs[pack].some(function (id) { return FB.eventPeriodEnabled(s, FB.eventById(id)); });
      });
    });
    ['english', 'gaelic', 'brezhon', 'frankish'].forEach(function (culture) {
      me.culture = culture;
      out.people[culture] = Object.keys(packs).filter(function (pack) {
        return packs[pack].some(function (id) {
          return FB.checkTrigger(s, { cultureLineage:FB.eventById(id).trigger.cultureLineage }, {});
        });
      });
    });
    out.faults = FB.validateEventChances(FBDATA.eventChances, events);
    events.forEach(function (ev) {
      out.faults = out.faults.concat(FB.validateEventStateConditions(ev), FB.validateEventPeriod(ev, FBDATA.eventPacks) || []);
    });
    // Wins in these war events count toward the routes that ask for battles.
    out.battles = events.filter(function (ev) {
      return ev.wartime && ev.options[0].chance === 'war_battle';
    }).map(function (ev) { return ev.id; });
    return out;
  }, EVENTS);
  expect(result.packed).toEqual(EVENTS);
  expect(result.open[1066]).toEqual(['rise_anglo_saxon', 'rise_gaelic', 'rise_brythonic']);
  expect(result.open[1067]).toEqual(['rise_after_conquest', 'rise_gaelic', 'rise_brythonic']);
  expect(result.people).toEqual({
    english:['rise_anglo_saxon', 'rise_after_conquest'], gaelic:['rise_gaelic'], brezhon:['rise_brythonic'], frankish:[]
  });
  expect(result.faults).toEqual([]);
  expect(result.battles).toEqual(['rise_anglo_shire_army', 'rise_conquest_lords_war', 'rise_briton_war_band']);
});
