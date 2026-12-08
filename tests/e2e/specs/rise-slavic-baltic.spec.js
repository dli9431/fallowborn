'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_slavic_baltic.js', 'data/events_rise_slavic_baltic.js', 'data/lexicons.js', 'data/economy.js',
  'data/eras.js', 'data/cultures.js', 'data/bookmarks.js', 'data/starts.js', 'js/rise_paths.js', 'js/rise_followers.js',
  'js/rise_freedom.js', 'js/lexicon.js', 'js/progression.js', 'js/station.js', 'js/events.js', 'js/actions.js', 'js/main.js',
  'js/lordships.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const PATHS = ['slavic_old_custom', 'rus_old_custom', 'slavic_princes_men', 'slavic_estates_towns', 'rus_boyar_service',
  'baltic_hillforts', 'finnic_hunting_grounds', 'baltic_finnic_christian'];
const EVENTS = ['rise_east_set_years', 'rise_slavic_baltic_raiders', 'rise_east_commune_fine', 'rise_east_winter_round',
  'rise_east_river_boats', 'rise_east_town_bench', 'rise_north_fort_work', 'rise_north_winter_pelts',
  'rise_north_hill_wall', 'rise_north_elders', 'rise_north_young_hunters'];

/* Begin a real household from its start code, then add page helpers. */
async function begin(page, testInfo, code) {
  await openGame(page, testInfo);
  await page.evaluate(function () { FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, p = s.player, me = s.chars[p.charId], odds = FB.namedChance;
    const RS = window.RS = { me:me, names:FB.risePaths.names(s), path:function () { return FB.risePaths.idFor(s, me); } };
    s.eventQueue = [];
    me.born = s.date.year - 30;
    RS.start = function () { return [me.culture, me.religion, p.tier, RS.path()]; };
    RS.skill = function (c, key, value) { c.skills[key] = (c.skills[key] || 0) + value - FB.skillOf(c, key); };
    RS.stand = function (role, value) {
      const target = { kind:'character', id:FB.getRole(s, role, true).id };
      FB.adjustStanding(s, target, value - FB.standingOf(s, target), 'test:rise_slavic_baltic');
    };
    // Answer an event with a certain result where it has a chance.
    RS.answer = function (id, index) {
      const ev = FB.eventById(id);
      FB.namedChance = function () { return 1; };
      try {
        return !!FB.resolveEventOption(s, ev, ev.options[index], FB.eventContext(s, { protagonistId:p.charId }));
      } finally { FB.namedChance = odds; }
    };
    RS.fight = function () {
      const ev = FB.eventById('first_battle');
      return RS.answer('first_battle', ev.options.findIndex(function (row) { return row.chance === 'battle'; }));
    };
    RS.work = function (profession, years) {
      Object.assign(FB.careerOf(s, me), { profession:profession, rank:'journeyman', chosen:true, experience:years });
      p.profession = profession;
    };
    RS.plots = function (count) {
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    // Room for one more settlement in the household's county.
    RS.room = function () {
      s.dev[p.provinceId] = 8;
      FB.rememberSettlementSites(s, p.provinceId);
    };
    RS.quote = function (route) { return FB.rankElevationStatus(s, null, { route:'standing', riseRoute:route }); };
    // Claim one route and tell what it cost and gave.
    RS.claim = function (route) {
      const q = RS.quote(route), gold = p.gold;
      const done = FB.claimRankElevation(s, FB.rankElevationContext(s, q), { combinedResult:true });
      return [q.riseRoute, q.ready, q.reason, !!done, p.tier, gold - p.gold, FB.titleWordFor(s, p.tier)];
    };
    RS.heir = function (skill) {
      const c = FB.makeCharacter(s, { name:'Heir ' + skill, sex:'f', born:s.date.year - 25, culture:me.culture,
        religion:me.religion, fatherId:me.sex === 'm' ? me.id : null, motherId:me.sex === 'f' ? me.id : null,
        dyn:me.dyn, traitsN:0, station:p.tier });
      me.childrenIds.push(c.id);
      FB.touchFamily();
      RS.skill(c, 'mar', skill); RS.skill(c, 'dip', skill);
      const out = FB.heirOutlook(s, c);
      return [out.tier, out.why];
    };
  });
}

test('culture, religion and year choose the path, neighbors get none, and every path is complete', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (input) {
    const out = { thin:[], closedToWomen:[], events:[], eventCounts:[] };
    function id(culture, religion, year) { return FB.risePaths.idFor({ date:{ year:year } }, { culture:culture, religion:religion }); }
    out.chosen = [id('slavic', 'slavic_pagan', 867), id('rus', 'slavic_pagan', 867), id('slavic', 'catholic', 1199),
      id('slavic', 'orthodox', 1200), id('rus', 'orthodox', 988), id('rus', 'orthodox', 1450),
      id('baltic', 'baltic_pagan', 1066), id('finnic', 'baltic_pagan', 1066), id('finnic', 'finnic_traditional_476', 476),
      id('baltic', 'catholic', 1400), id('finnic', 'orthodox', 1300)];
    out.neighbors = [id('sami', 'norse_pagan', 867), id('german', 'catholic', 1066), id('magyar', 'tengri', 867),
      id('slavic', 'sunni', 1400), id('norse', 'slavic_pagan', 867)].filter(function (found) {
      return input.paths.indexOf(found) >= 0;
    });
    const authored = {};
    input.paths.forEach(function (pathId) {
      const path = authored[pathId] = FBDATA.risePaths[pathId];
      [1, 2].forEach(function (rank) {
        const routes = Object.keys(path.steps[rank].routes).map(function (key) { return path.steps[rank].routes[key]; });
        if (routes.length < 2) out.thin.push(pathId + rank);
        if (!routes.some(function (row) {
          return row.requires && row.requires.sex !== 'm' && !row.requires.battles && !row.requires.laterGeneration;
        })) out.closedToWomen.push(pathId + rank);
      });
      if (Object.keys(path.freedom.routes).length < 2) out.thin.push(pathId + 0);
      // Each path can meet 4 to 8 of these events in its first and last years.
      const rule = path.selector, culture = rule.cultures[0], faith = rule.faiths[0];
      [rule.yearMin || 867, rule.yearMax || 1300].forEach(function (year) {
        const count = input.events.filter(function (eventId) {
          const wanted = FB.eventById(eventId).trigger;
          return wanted.cultureLineage.indexOf(culture) >= 0 && wanted.religionGroups.indexOf(faith) >= 0 &&
            (wanted.yearMin === undefined || year >= wanted.yearMin) &&
            (wanted.yearMax === undefined || year <= wanted.yearMax) && (!wanted.followers || !!path.followers) &&
            (!wanted.freedomRoutes || !!path.freedom.routes[wanted.freedomRoutes[0]]);
        }).length;
        if (count < 4 || count > 8) out.eventCounts.push([pathId, year, count]);
      });
    });
    out.faults = FB.risePaths.catalogFaults(FBDATA, authored);
    input.events.forEach(function (eventId) {
      const ev = FB.eventById(eventId);
      out.events = out.events.concat(!ev ? [eventId] : FB.eventTriggerFaults(ev.trigger, eventId, { data:FBDATA }),
        ev ? FB.riseFollowers.eventFaults(ev) : []);
    });
    return out;
  }, { paths:PATHS, events:EVENTS });
  expect(result).toEqual({ thin:[], closedToWomen:[], events:[], eventCounts:[], faults:[], neighbors:[],
    chosen:['slavic_old_custom', 'rus_old_custom', 'slavic_princes_men', 'slavic_estates_towns', 'rus_boyar_service',
      'rus_boyar_service', 'baltic_hillforts', 'finnic_hunting_grounds', 'finnic_hunting_grounds',
      'baltic_finnic_christian', 'baltic_finnic_christian'] });
});

test('pagans without titles of their own read neutral names and no Balt is a thrall or a jarl', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function () {
    const out = { forbidden:[] };
    function ladder(culture, faith, sex) {
      return [0, 1, 2, 3, 4, 5, 6, 7].map(function (tier) {
        return FB.lexicon.rank(null, tier, { culture:culture, faith:faith, sex:sex, viewer:null }).word;
      });
    }
    out.men = ladder('turkic', 'tengri', 'm');
    out.women = ladder('sami', 'norse_pagan', 'f');
    ['baltic_pagan', 'norse_pagan', 'slavic_pagan', 'pagan', 'catholic'].forEach(function (faith) {
      ['m', 'f'].forEach(function (sex) {
        ladder('baltic', faith, sex).forEach(function (word) {
          if (word === 'Thrall' || word === 'Jarl') out.forbidden.push([faith, sex, word]);
        });
      });
    });
    out.errors = FB.lexicon.validate();
    return out;
  });
  expect(result).toEqual({ forbidden:[], errors:[],
    men:['Bondsman', 'Free Householder', 'Notable', 'Chief', 'Great Chief', 'High Chief', 'King', 'High King'],
    women:['Bondswoman', 'Free Householder', 'Notable', 'Chief', 'Great Chief', 'High Chief', 'Queen', 'High Queen'] });
});

test('a Lithuanian captive becomes a fort chief by war, and an heir must keep the followers', async function ({ page }, testInfo) {
  await begin(page, testInfo, 'RISESLAV-1066-serf-vilnius-m-Vytas-established');
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = { start:RS.start(), names:RS.names };
    RS.stand('lord', 10);
    out.early = FB.riseFreedom.status(s, 'brave_act').ready;
    RS.answer('rise_slavic_baltic_raiders', 0);
    const free = FB.riseFreedom.status(s, 'brave_act');
    out.freed = [FB.riseFreedom.name(s, 'brave_act'), free.ready,
      !!FB.riseFreedom.ask(s, 'brave_act', { quote:free.quote }), p.tier];
    Object.assign(p, { gold:100, prestige:60 });
    RS.stand('lord', 30);
    out.untried = RS.quote('raids').reason;
    RS.fight();
    out.elder = RS.claim('raids');
    Object.assign(p, { gold:100, prestige:60 });
    RS.fight(); RS.fight();
    out.alone = RS.quote('war_band').reason;
    FB.riseFollowers.apply(s, { count:10, loyalty:20 });
    RS.work('soldier', 10);
    out.chief = RS.claim('war_band');
    out.lordship = [FB.risePaths.landless(s), FB.directSettlements(s).length];
    Object.assign(p.riseFollowers, { count:12, loyalty:60, gifts:0 });
    out.heirs = [RS.heir(14), RS.heir(0)];
    return out;
  });
  expect(result.start).toEqual(['baltic', 'baltic_pagan', 0, 'baltic_hillforts']);
  expect(result.names).toEqual(['Bondsman', 'Free Farmer', 'Elder', 'Fort Chief']);
  expect(result.early).toBe(false);
  expect(result.freed).toEqual(['Defend the fort', true, true, 1]);
  expect(result.untried).toContain('Battles won in service: 1 (now 0)');
  expect(result.elder).toEqual(['raids', true, '', true, 2, 20, 'Elder']);
  expect(result.alone).toContain('Followers: 10 (now');
  expect(result.chief).toEqual(['war_band', true, '', true, 3, 60, 'Fort Chief']);
  expect(result.lordship).toEqual(['followers', 0]);
  expect(result.heirs).toEqual([[3, 'followers_stay'], [2, 'followers_leave']]);
});

test('a Slav serves out a set time, rises by trade as a woman and passes the rank on', async function ({ page }, testInfo) {
  await begin(page, testInfo, 'RISESLAV-867-serf-novgorod-f-Mira-established');
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = { start:RS.start(), names:RS.names };
    RS.stand('lord', 10);
    const term = FB.riseFreedom.status(s, 'earned_service');
    out.term = [FB.riseFreedom.name(s, 'earned_service'), term.reason, term.terms.serviceDays,
      !!FB.riseFreedom.ask(s, 'earned_service', { quote:term.quote }), p.tier];
    // Stage the end of the agreed years instead of living through them.
    p.freedomAgreements.active[0].endTurn = s.turn;
    FB.resolveSerfFreedom(s, { route:'earned_service', agreement:true }, {});
    out.freed = p.tier;
    Object.assign(p, { gold:130, prestige:60 });
    RS.work('merchant', 3);
    out.elder = RS.quote('elder').reason;
    out.second = RS.claim('trade');
    Object.assign(p, { gold:330, prestige:60 });
    RS.work('merchant', 13);
    out.alone = RS.quote('trade').ready;
    FB.riseFollowers.apply(s, { count:4, loyalty:10 });
    out.third = RS.claim('trade');
    out.end = [RS.me.sex, FB.risePaths.landless(s)];
    out.heir = RS.heir(0);
    return out;
  });
  expect(result.start).toEqual(['slavic', 'slavic_pagan', 0, 'slavic_old_custom']);
  expect(result.names).toEqual(['Bound Worker', 'Commune Member', 'Great Householder', 'Lady']);
  expect(result.term).toEqual(['Serve out your years', '', 1440, true, 0]);
  expect(result.freed).toBe(1);
  expect(result.elder).toContain('A man as head of the household');
  expect(result.second).toEqual(['trade', true, '', true, 2, 35, 'Great Householder']);
  expect(result.alone).toBe(false);
  expect(result.third).toEqual(['trade', true, '', true, 3, 160, 'Lady']);
  expect(result.end).toEqual(['f', 'followers']);
  expect(result.heir).toEqual([3, 'rank_passes']);
});

test('a Christian Rus woman gains a patrimony that stays with the family', async function ({ page }, testInfo) {
  await begin(page, testInfo, 'RISESLAV-1066-farmer-novgorod-f-Olga-established');
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = { start:RS.start(), names:RS.names };
    RS.room();
    Object.assign(p, { gold:100, prestige:60 });
    RS.plots(4);
    out.second = RS.claim('fields');
    Object.assign(p, { gold:250, prestige:150 });
    RS.plots(5);
    RS.stand('lord', 20);
    out.unknown = RS.quote('patrimony').reason;
    RS.stand('lord', 40);
    out.third = RS.claim('patrimony');
    out.estate = [FB.directSettlements(s).length, FB.risePaths.landless(s)];
    out.heir = RS.heir(0)[0];
    return out;
  });
  expect(result.start).toEqual(['rus', 'orthodox', 1, 'rus_boyar_service']);
  expect(result.names).toEqual(['Bound Worker', 'Commoner', 'Great Householder', 'Boyarynya']);
  expect(result.second).toEqual(['fields', true, '', true, 2, 40, 'Great Householder']);
  expect(result.unknown).toContain('35 Standing with your lord');
  expect(result.third).toEqual(['patrimony', true, '', true, 3, 180, 'Boyarynya']);
  expect(result.estate).toEqual([1, null]);
  expect(result.heir).toBe(3);
});

test('a Polish household’s routes change with the century and a Finnish one keeps forest work', async function ({ page }, testInfo) {
  await begin(page, testInfo, 'RISESLAV-1066-farmer-krakow-m-Mieszko-established');
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = RS.me, out = { start:RS.start() };
    function routes() {
      return FB.risePaths.routes(s).routes.map(function (row) { return row.id; });
    }
    out.early = routes();
    s.date.year = 1250;
    me.born = s.date.year - 30;
    out.later = [RS.path(), p.tier, routes()];
    FB.setPlayerTier(s, 2);
    out.office = FBDATA.risePaths.slavic_estates_towns.steps[2].routes.town_office.requires.sex;
    out.upper = [routes(), FB.titleWordFor(s, 2)];
    // A Finnish household of the old religion keeps its own words and ways.
    FB.setPlayerTier(s, 1);
    Object.assign(me, { culture:'finnic', religion:'baltic_pagan' });
    out.finnic = [RS.path(), FB.risePaths.names(s), routes()];
    Object.assign(p, { gold:100, prestige:60 });
    RS.work('farmer', 5);
    out.forest = RS.claim('forest_work');
    return out;
  });
  expect(result.start).toEqual(['slavic', 'catholic', 1, 'slavic_princes_men']);
  expect(result.early).toEqual(['retinue', 'market', 'fields', 'village_head']);
  expect(result.later).toEqual(['slavic_estates_towns', 1, ['horse', 'town_trade', 'fields', 'village_head']]);
  expect(result.office).toBe('m');
  expect(result.upper).toEqual([['knight_service', 'town_office', 'town_trade', 'estate', 'settlement'], 'Notable']);
  expect(result.finnic).toEqual(['finnic_hunting_grounds',
    ['Bondsman', 'Free Householder', 'Elder', 'Chief'], ['forest_work', 'furs', 'clearing', 'elder']]);
  expect(result.forest).toEqual(['forest_work', true, '', true, 2, 25, 'Elder']);
});
