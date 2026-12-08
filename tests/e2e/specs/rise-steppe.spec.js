'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_steppe.js', 'data/events_rise_steppe.js', 'js/rise_paths.js', 'js/rise_herds.js',
  'js/rise_followers.js', 'js/rise_freedom.js', 'js/progression.js', 'js/station.js', 'js/lexicon.js',
  'js/actions.js', 'js/events.js', 'js/main.js', 'js/mobile_confederations.js', 'data/economy.js', 'data/eras.js',
  'data/government_ladders.js', 'data/mobile_confederations.js', 'data/lexicons.js', 'data/map_data.js',
  'data/cultures.js', 'data/bookmarks.js', 'data/starts_451.js', 'data/starts_1241.js',
  'data/bookmark_451_identities.js', 'data/bookmark_451_governments.js', 'data/bookmark_476_wider_identities.js',
  'data/bookmark_568_identities.js', 'data/bookmark_1241_scaffold_a.js', 'data/bookmark_1241_operations.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

// The paths this file owns, in the order they are tried.
const PATHS = ['steppe_court_riders', 'steppe_river_herders', 'steppe_magyar_estate', 'steppe_magyar_camp',
  'steppe_turkic_grant', 'steppe_mongol_camp', 'steppe_khazar_household', 'steppe_turkic_camp'];
const EVENTS = ['rise_steppe_captive_rides', 'rise_steppe_lost_mare', 'rise_steppe_winter_pasture',
  'rise_steppe_mares_milk', 'rise_steppe_spoils', 'rise_steppe_widows_camp', 'rise_steppe_castle_offer',
  'rise_steppe_grant_talk'];

/* An ordinary household, put into a steppe home with staged facts. */
async function begin(page, testInfo, bookmark, scenario) {
  await beginBookmark(page, testInfo, bookmark, scenario);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = false;
    const ST = window.ST = {}, odds = FB.namedChance;
    ST.live = function (culture, faith, county, liege) {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      me.culture = culture;
      me.religion = faith;
      me.born = s.date.year - 45;
      me.health = 8;
      s.eventQueue = [];
      ['lord', 'steward', 'priest', 'notable'].forEach(function (role) { delete s.roles[role]; });
      Object.assign(p, { home:county, provinceId:county, homeSettlement:0, settlement:0, liege:liege || null,
        travel:null, war:null, gold:5000, prestige:500, piety:100, cooldowns:{}, holdings:[], landPlots:[],
        landPlotMigration:1, enterprises:[] });
      delete p.riseHerds;
      delete p.riseFollowers;
      delete p.riseBattles;
      delete p.riseReward;
      return s;
    };
    /* Bound at the new home. A start that is already bound carries the dues of
       its old county, which a moved household keeps until the new year. */
    ST.bind = function () {
      const s = FB.state, p = s.player;
      FB.setPlayerTier(s, 0, { formTenure:false });
      delete p.tenure;
      delete p.tenureTransition;
      const tenure = FB.ensureSerfTenure(s, 'rank_change');
      s.eventQueue = [];
      FB.getRole(s, 'lord', true);
      return tenure && tenure.provinceId;
    };
    // Six years with the herds, and a lord who thinks well of the household.
    ST.serve = function () {
      const s = FB.state, lord = FB.getRole(s, 'lord', true), ref = { kind:'character', id:lord.id };
      const career = FB.careerOf(s, s.chars[s.player.charId]);
      career.profession = 'farmer';
      career.experience = 6;
      FB.adjustStanding(s, ref, 25 - FB.standingOf(s, ref), 'test:rise_steppe');
    };
    ST.won = function (count) { FB.state.player.riseBattles = { charId:FB.state.player.charId, won:count }; };
    ST.band = function (count, loyalty) {
      delete FB.state.player.riseFollowers;
      FB.riseFollowers.apply(FB.state, { count:count, loyalty:loyalty - FBDATA.balance.followerStart });
    };
    ST.quote = function (route) { return FB.rankElevationStatus(FB.state, null, { route:'standing', riseRoute:route }); };
    ST.missing = function (route) {
      return ST.quote().routes.filter(function (row) { return row.id === route; })[0].missing;
    };
    /* Take one route: the reason it is refused, then the facts, then the claim. */
    ST.rise = function (route, prepare) {
      const s = FB.state, p = s.player, before = [ST.missing(route)];
      prepare();
      const quote = ST.quote(route);
      const done = !!FB.claimRankElevation(s, FB.rankElevationContext(s, quote), { combinedResult:true });
      FB.ui.closeModal();
      return before.concat(done ? p.tier : quote.reason);
    };
    ST.noLand = function () {
      const s = FB.state;
      return [s.player.landPlots.length, FB.riseHerds.replacesPlots(s), FB.buyLandPlot(s, 0), FB.directSettlements(s).length];
    };
    ST.answer = function (id, index, chance) {
      const s = FB.state, ev = FB.eventById(id);
      FB.namedChance = function () { return chance; };
      try {
        return !!FB.resolveEventOption(s, ev, ev.options[index], FB.eventContext(s, { protagonistId:s.player.charId }));
      } finally { FB.namedChance = odds; }
    };
    /* Hand the house to a grown child who leads this well. */
    ST.pass = function (skill) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], options = { name:'Heir', sex:'m',
        born:s.date.year - 25, culture:me.culture, religion:me.religion, dyn:me.dyn, traitsN:0, station:p.tier };
      options[me.sex === 'f' ? 'motherId' : 'fatherId'] = me.id;
      const heir = FB.makeCharacter(s, options);
      heir.health = 8;
      me.childrenIds.push(heir.id);
      FB.touchFamily();
      ['mar', 'dip'].forEach(function (key) { heir.skills[key] = (heir.skills[key] || 0) + skill - FB.skillOf(heir, key); });
      const herds = JSON.stringify(FB.riseHerds.tally(s));
      FB.game.die('A staged death.');
      const told = FB.heirOutlook(s, heir);
      FB.ui.closeModal();
      const done = FB.game.succeedTo(heir.id);
      FB.ui.closeModal();
      return { done:!!done, why:told.why, promised:told.tier, tier:p.tier, followers:FB.riseFollowers.tally(s).count,
        herds:herds === JSON.stringify(FB.riseHerds.tally(s)), plots:p.landPlots.length };
    };
  });
}

/* The followers stay with an able heir and leave the next, weaker one. */
const HEIRS = {
  able:{ done:true, why:'followers_stay', promised:3, tier:3, followers:8, herds:true, plots:0 },
  weak:{ done:true, why:'followers_leave', promised:2, tier:2, followers:2, herds:true, plots:0 }
};

test('steppe peoples take their own path by culture, religion and year, and neighbors do not',
  async function ({ page }, testInfo) {
    await begin(page, testInfo, '867');
    const result = await page.evaluate(function (paths) {
      const s = FB.state, out = { ids:{}, faults:[], shape:[] };
      function idOf(year, culture, faith) {
        s.date.year = year;
        return FB.risePaths.idFor(s, { culture:culture, religion:faith });
      }
      [[451, 'hunnic_451', 'hunnic_court_practices_451'], [1300, 'hunnic_451', 'catholic'], [568, 'avar_568', 'tengri'],
        [476, 'oghuric_476', 'steppe_traditional_476'], [476, 'central_steppe_476', 'steppe_traditional_476'],
        [867, 'magyar', 'tengri'], [1000, 'magyar', 'catholic'], [1001, 'magyar', 'catholic'], [1241, 'magyar', 'tengri'],
        [945, 'turkic', 'sunni'], [946, 'turkic', 'sunni'], [1241, 'turkic', 'tengri'], [1241, 'turkic', 'catholic'],
        [1241, 'mongol_1241', 'tengri'], [1300, 'mongol_1241', 'sunni'], [867, 'khazar', 'jewish']
      ].forEach(function (row) { out.ids[row.join(' ')] = idOf(row[0], row[1], row[2]); });
      out.neighbors = [idOf(867, 'frankish', 'catholic'), idOf(867, 'slavic', 'slavic_pagan'), idOf(867, 'rus', 'norse_pagan'),
        idOf(1096, 'arabic', 'sunni'), idOf(1241, 'german', 'catholic')].filter(function (id) { return paths.indexOf(id) >= 0; });
      s.date.year = 867;
      const own = {};
      paths.forEach(function (id) { own[id] = FBDATA.risePaths[id]; });
      out.faults = FB.risePaths.catalogFaults(FBDATA, own);
      // Each step has two routes, and one that a woman may take.
      paths.forEach(function (id) {
        const path = own[id];
        if (!path.freedom || path.inheritance[3] !== 'followers') out.shape.push(id);
        [0, 1, 2].forEach(function (rank) {
          const routes = path.steps[rank].routes, ids = Object.keys(routes);
          const women = ids.filter(function (key) {
            const need = routes[key].requires || {};
            return !routes[key].rule && !routes[key].ruler && need.sex !== 'm' && !(need.roles && need.roles.indexOf('arms') >= 0);
          });
          if (ids.length < 2 || !women.length) out.shape.push(id + ' ' + rank);
        });
      });
      return out;
    }, PATHS);
    expect(result.faults).toEqual([]);
    expect(result.shape).toEqual([]);
    expect(result.neighbors).toEqual([]);
    expect(result.ids).toEqual({
      '451 hunnic_451 hunnic_court_practices_451':'steppe_court_riders',
      '1300 hunnic_451 catholic':'steppe_court_riders',
      '568 avar_568 tengri':'steppe_court_riders',
      '476 oghuric_476 steppe_traditional_476':'steppe_river_herders',
      '476 central_steppe_476 steppe_traditional_476':'steppe_river_herders',
      '867 magyar tengri':'steppe_magyar_camp',
      '1000 magyar catholic':'steppe_magyar_camp',
      '1001 magyar catholic':'steppe_magyar_estate',
      '1241 magyar tengri':'steppe_magyar_camp',
      '945 turkic sunni':'steppe_turkic_camp',
      '946 turkic sunni':'steppe_turkic_grant',
      '1241 turkic tengri':'steppe_turkic_camp',
      '1241 turkic catholic':'steppe_turkic_camp',
      '1241 mongol_1241 tengri':'steppe_mongol_camp',
      '1300 mongol_1241 sunni':'steppe_turkic_grant',
      '867 khazar jewish':'steppe_khazar_household'
    });
  });

test('a 451 Hunnic captive rises in the coalition by war and never becomes its leader', async function ({ page }, testInfo) {
  await begin(page, testInfo, '451', 'federate_soldier_451');
  const result = await page.evaluate(function () {
    const rid = 'hunnic_coalition_451', out = {};
    const s = ST.live('hunnic_451', 'hunnic_court_practices_451', 'sirmium', rid), p = s.player;
    function coalition() {
      return JSON.stringify([FB.mobile.leader(s, rid).id, FB.mobile.members(s, rid), s.owner, s.holder,
        s.authority.appointments, s.authority.governments]);
    }
    ST.bind();
    out.start = [p.tier, FB.station.context(p, s).formId, FB.risePaths.idFor(s, s.chars[p.charId])];
    // The real event gives the first victory and its spoils.
    out.free = ST.rise('war_spoils', function () { ST.answer('rise_steppe_captive_rides', 0, 1); });
    out.land = ST.noLand();
    const before = coalition();
    out.companion = ST.rise('companion', function () { ST.won(2); FB.riseHerds.buy(s, 'horses', 3); });
    out.lord = ST.rise('war_leader', function () {
      ST.won(4);
      ST.band(12, 80);
      FB.careerOf(s, s.chars[p.charId]).experience = 10;
    });
    out.kept = [before === coalition(), FB.mobile.leader(s, rid).id === p.charId, !!s.realms.player];
    out.lordship = [FB.risePaths.landless(s), FB.station.rulesRealm(p, s), FB.station.holdsCounty(p, s)];
    const climb = FB.risePaths.climb(s);
    out.answer = climb.routes.length > 0 || climb.note.length > 0;
    out.landAfter = ST.noLand();
    out.able = ST.pass(12);
    ST.band(12, 40);
    out.weak = ST.pass(6);
    return out;
  });
  expect(result.start).toEqual([0, 'mobile_confederation', 'steppe_court_riders']);
  expect(result.free).toEqual(['Battles won in service: 1 (now 0)', 1]);
  expect(result.land).toEqual([0, true, false, 0]);
  expect(result.companion).toEqual(['Battles won in service: 2 (now 1)', 2]);
  expect(result.lord[1]).toBe(3);
  expect(result.kept).toEqual([true, false, false]);
  expect(result.lordship).toEqual(['followers', false, false]);
  expect(result.answer).toBe(true);
  expect(result.landAfter).toEqual([0, true, false, 0]);
  expect(result.able).toEqual(HEIRS.able);
  expect(result.weak).toEqual(HEIRS.weak);
});

for (const row of [
  { name:'an 867 Magyar', bookmark:'867', culture:'magyar', county:'etelkoz', path:'steppe_magyar_camp', sheep:26 },
  { name:'a 1241 Cuman', bookmark:'1241', scenario:'hungarian_village_household_1241', culture:'turkic', county:'sarkel',
    path:'steppe_turkic_camp', sheep:21 }
]) test(row.name + ' household rises from bound herder to head of a camp without buying land',
  async function ({ page }, testInfo) {
    await begin(page, testInfo, row.bookmark, row.scenario);
    const result = await page.evaluate(function (row) {
      const out = {}, s = ST.live(row.culture, 'tengri', row.county), p = s.player;
      ST.bind();
      out.start = [p.tier, FB.risePaths.idFor(s, s.chars[p.charId])];
      out.free = ST.rise('herd_work', ST.serve)[1];
      out.land = ST.noLand();
      out.owner = ST.rise('herd_wealth', function () {
        FB.riseHerds.buy(s, 'sheep', row.sheep);
        FB.riseHerds.buy(s, 'horses', 4);
      });
      out.lord = ST.rise('great_camp', function () {
        FB.riseHerds.buy(s, 'sheep', 60 - FB.riseHerds.total(s));
        ST.band(12, 80);
      });
      out.lordship = FB.risePaths.landless(s);
      out.names = FB.risePaths.names(s);
      out.landAfter = ST.noLand();
      out.able = ST.pass(12);
      ST.band(12, 40);
      out.weak = ST.pass(6);
      return out;
    }, row);
    expect(result.start).toEqual([0, row.path]);
    expect(result.free).toBe(1);
    expect(result.land).toEqual([0, true, false, 0]);
    expect(result.owner).toEqual(['Animals in your herds: ' + (row.sheep + 4) + ' (now 0)', 2]);
    expect(result.lord).toEqual(['Followers: 10 (now 0), with loyalty 50 or more (now 0)', 3]);
    expect(result.lordship).toBe('followers');
    expect(result.names[3]).toBe('Head of a camp');
    expect(result.landAfter).toEqual([0, true, false, 0]);
    expect(result.able).toEqual(HEIRS.able);
    expect(result.weak).toEqual(HEIRS.weak);
  });

test('a woman rises by her herds and her people, and a man may not take her route', async function ({ page }, testInfo) {
  await begin(page, testInfo, '867');
  const result = await page.evaluate(function () {
    const out = {}, s = ST.live('magyar', 'tengri', 'etelkoz'), p = s.player, me = s.chars[p.charId];
    me.sex = 'f';
    ST.bind();
    out.free = ST.rise('herd_work', ST.serve)[1];
    out.keeper = ST.rise('herd_wealth', function () { FB.riseHerds.buy(s, 'cattle', 30); })[1];
    FB.riseHerds.buy(s, 'sheep', 25);
    ST.band(8, 60);
    me.sex = 'm';
    out.man = [ST.missing('camp_lady'), ST.quote('camp_lady').ready];
    me.sex = 'f';
    out.lady = ST.rise('camp_lady', function () {});
    out.name = FB.risePaths.names(s)[3];
    return out;
  });
  expect(result.free).toBe(1);
  expect(result.keeper).toBe(2);
  expect(result.man).toEqual(['A woman as head of the household', false]);
  expect(result.lady).toEqual(['', 3]);
  expect(result.name).toBe('Lady of a camp');
});

test('a Christian court opens land to Magyars and a Muslim ruler may grant it to Turks', async function ({ page }, testInfo) {
  await begin(page, testInfo, '867');
  const result = await page.evaluate(function () {
    const out = {}, s = ST.live('magyar', 'tengri', 'etelkoz'), p = s.player, me = s.chars[p.charId];
    const ruler = s.realms[FB.station.rulerRealm(s)];
    function read(tier, route, faith) {
      p.tier = tier;
      me.station = tier;
      ruler.religion = faith;
      const row = FB.risePaths.routes(s).routes.filter(function (item) { return item.id === route; })[0];
      return [row.open, FB.riseHerds.replacesPlots(s), FB.instantStatus(s, 'buy_land').shown];
    }
    out.court = ruler.religion;
    out.old = read(1, 'estate', 'tengri');
    out.christian = read(1, 'estate', 'catholic');
    out.settlement = [read(2, 'settlement', 'tengri')[0], read(2, 'settlement', 'catholic')[0]];
    // The herds still count under the new court.
    p.tier = me.station = 1;
    out.herds = ST.quote().routes.map(function (row) { return row.id; });
    me.culture = 'turkic';
    me.religion = 'sunni';
    s.date.year = 1096;
    out.grant = [read(2, 'land_grant', 'tengri')[0], read(2, 'land_grant', 'sunni')[0]];
    out.path = FB.risePaths.idFor(s, me);
    return out;
  });
  expect(result.court).toBe('tengri');
  expect(result.old).toEqual([false, true, false]);
  expect(result.christian).toEqual([true, false, true]);
  expect(result.settlement).toEqual([false, true]);
  expect(result.herds).toEqual(['herd_wealth', 'clan_warrior', 'estate']);
  expect(result.grant).toEqual([false, true]);
  expect(result.path).toBe('steppe_turkic_grant');
});

test('steppe events reach steppe households, and courage in a raid can free a captive', async function ({ page }, testInfo) {
  await begin(page, testInfo, '867');
  const result = await page.evaluate(function (ids) {
    const out = { faults:[], unresolved:[] }, s = ST.live('magyar', 'tengri', 'etelkoz'), p = s.player, me = s.chars[p.charId];
    function fits(id) {
      const trigger = Object.assign({}, FB.eventById(id).trigger);
      // War and the season are ordinary conditions, so this case leaves them out.
      delete trigger.realmAtWar;
      delete trigger.seasonKinds;
      return FB.checkTrigger(s, trigger, {});
    }
    ids.forEach(function (id) {
      const ev = FB.eventById(id);
      if (ev.pack !== 'rise_steppe') out.faults.push(id);
      out.faults = out.faults.concat(FB.validateEventStateConditions(ev, { data:FBDATA }));
    });
    out.dues = ST.bind();
    out.bound = ids.filter(fits);
    out.flight = FB.eventText(s, p.charId, FB.eventById('flee_serfdom'), 'text', { confidantKind:'other' });
    const lord = { kind:'character', id:FB.getRole(s, 'lord', true).id };
    FB.adjustStanding(s, lord, 10 - FB.standingOf(s, lord), 'test:rise_steppe');
    out.before = FB.riseFreedom.status(s, 'brave_act').reason;
    ST.answer('rise_steppe_captive_rides', 0, 1);
    const status = FB.riseFreedom.status(s, 'brave_act');
    out.brave = [status.ready, status.reason, FB.risePaths.battlesWon(s, me),
      !!FB.riseFreedom.ask(s, 'brave_act', { quote:status.quote }), p.tier];
    FB.ui.closeModal();
    ST.band(4, 50);
    out.free = ids.filter(fits);
    ids.slice(2).forEach(function (id) {
      FB.eventById(id).options.forEach(function (option, index) {
        [1, 0].forEach(function (chance) {
          ST.band(4, 50);
          p.gold = 500;
          me.health = 8;
          if (!ST.answer(id, index, chance)) out.unresolved.push(id + ' ' + index);
        });
      });
    });
    ST.band(4, 50);
    ST.answer('rise_steppe_spoils', 0, 1);
    out.gift = FB.riseFollowers.tally(s);
    me.culture = 'frankish';
    me.religion = 'catholic';
    out.neighbor = ids.filter(fits);
    return out;
  }, EVENTS);
  expect(result.faults).toEqual([]);
  expect(result.unresolved).toEqual([]);
  expect(result.dues).toBe('etelkoz');
  expect(result.bound).toEqual(['rise_steppe_captive_rides', 'rise_steppe_lost_mare']);
  expect(result.flight).toContain('Another clan is breaking camp before dawn.');
  expect(result.before).toBe('You have not yet done anything brave that your lord remembers.');
  expect(result.brave).toEqual([true, '', 1, true, 1]);
  expect(result.free).toEqual(['rise_steppe_winter_pasture', 'rise_steppe_mares_milk', 'rise_steppe_spoils',
    'rise_steppe_widows_camp']);
  expect(result.gift).toEqual({ count:4, loyalty:60 });
  expect(result.neighbor).toEqual([]);
});
