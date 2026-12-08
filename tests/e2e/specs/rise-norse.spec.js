'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_norse.js', 'data/events_rise_norse.js', 'data/lexicons.js', 'data/economy.js', 'data/eras.js',
  'data/cultures.js', 'data/starts.js', 'js/rise_paths.js', 'js/rise_followers.js', 'js/rise_freedom.js', 'js/lexicon.js',
  'js/progression.js', 'js/station.js', 'js/events.js', 'js/actions.js', 'js/main.js', 'js/lordships.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const PATHS = ['norse_early_halls', 'norse_old_custom', 'norse_kings_men', 'norse_horse_service'];
const EVENTS = ['rise_norse_evening_work', 'rise_norse_raiders', 'rise_norse_ship_share', 'rise_norse_new_land',
  'rise_norse_assembly', 'rise_norse_hall_seat', 'rise_norse_great_farm', 'rise_norse_kings_messenger'];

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
    const RN = window.RN = { me:me, names:FB.risePaths.names(s), path:function () { return FB.risePaths.idFor(s, me); } };
    s.eventQueue = [];
    me.born = s.date.year - 30;
    RN.skill = function (c, key, value) { c.skills[key] = (c.skills[key] || 0) + value - FB.skillOf(c, key); };
    RN.stand = function (role, value) {
      const target = { kind:'character', id:FB.getRole(s, role, true).id };
      FB.adjustStanding(s, target, value - FB.standingOf(s, target), 'test:rise_norse');
    };
    // Answer an event with a certain result where it has a chance.
    RN.answer = function (id, index) {
      const ev = FB.eventById(id);
      FB.namedChance = function () { return 1; };
      try {
        return !!FB.resolveEventOption(s, ev, ev.options[index], FB.eventContext(s, { protagonistId:p.charId }));
      } finally { FB.namedChance = odds; }
    };
    RN.fight = function () {
      const ev = FB.eventById('first_battle');
      return RN.answer('first_battle', ev.options.findIndex(function (row) { return row.chance === 'battle'; }));
    };
    RN.work = function (profession, years) {
      Object.assign(FB.careerOf(s, me), { profession:profession, rank:'journeyman', chosen:true, experience:years });
      p.profession = profession;
    };
    RN.plots = function (count) {
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    RN.quote = function (route) { return FB.rankElevationStatus(s, null, { route:'standing', riseRoute:route }); };
    // Claim one route and tell what it cost and gave.
    RN.claim = function (route) {
      const q = RN.quote(route), gold = p.gold;
      const done = FB.claimRankElevation(s, FB.rankElevationContext(s, q), { combinedResult:true });
      return [q.riseRoute, q.ready, q.reason, !!done, p.tier, gold - p.gold, FB.titleWordFor(s, p.tier)];
    };
    RN.heir = function (skill) {
      const c = FB.makeCharacter(s, { name:'Heir ' + skill, sex:'f', born:s.date.year - 25, culture:me.culture,
        religion:me.religion, fatherId:me.sex === 'm' ? me.id : null, motherId:me.sex === 'f' ? me.id : null,
        dyn:me.dyn, traitsN:0, station:p.tier });
      me.childrenIds.push(c.id);
      FB.touchFamily();
      RN.skill(c, 'mar', skill); RN.skill(c, 'dip', skill);
      const out = FB.heirOutlook(s, c);
      return [out.tier, out.why];
    };
  });
}

test('religion and year choose between the Norse paths and neighbors get none', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (input) {
    const out = { thin:[], closedToWomen:[], events:[] };
    function id(culture, religion, year) { return FB.risePaths.idFor({ date:{ year:year } }, { culture:culture, religion:religion }); }
    out.chosen = [id('norse', 'germanic_pagan', 493), id('norse', 'norse_pagan', 749), id('norse', 'norse_pagan', 750),
      id('norse', 'norse_pagan', 1400), id('norse', 'catholic', 867), id('norse', 'catholic', 1279),
      id('norse', 'catholic', 1280), id('norse', 'orthodox', 1450)];
    out.child = id('north_germanic_476', 'germanic_pagan', 476);
    out.neighbors = [id('frankish', 'catholic', 867), id('frankish', 'norse_pagan', 867), id('slavic', 'slavic_pagan', 867),
      id('sami', 'norse_pagan', 867), id('norse', 'sunni', 867)].filter(function (found) {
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
    });
    out.faults = FB.risePaths.catalogFaults(FBDATA, authored);
    input.events.forEach(function (eventId) {
      const ev = FB.eventById(eventId);
      out.events = out.events.concat(!ev ? [eventId] : FB.eventTriggerFaults(ev.trigger, eventId, { data:FBDATA }),
        ev ? FB.riseFollowers.eventFaults(ev) : []);
    });
    return out;
  }, { paths:PATHS, events:EVENTS });
  expect(result).toEqual({ thin:[], closedToWomen:[], events:[], faults:[], neighbors:[], child:'norse_early_halls',
    chosen:['norse_early_halls', 'norse_early_halls', 'norse_old_custom', 'norse_old_custom', 'norse_kings_men',
      'norse_kings_men', 'norse_horse_service', 'norse_horse_service'] });
});

test('a thrall of 867 becomes a chief by war, and an heir must keep the followers', async function ({ page }, testInfo) {
  await begin(page, testInfo, 'RISENORSE-867-serf-ribe-m-Toki-established');
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = { start:[RN.me.culture, RN.me.religion, p.tier, RN.path()], names:RN.names };
    const founder = p.charId;
    RN.stand('lord', 10);
    out.early = FB.riseFreedom.status(s, 'brave_act').ready;
    RN.answer('rise_norse_raiders', 0);
    const free = FB.riseFreedom.status(s, 'brave_act');
    out.freed = [free.ready, !!FB.riseFreedom.ask(s, 'brave_act', { quote:free.quote }), p.tier];
    Object.assign(p, { gold:100, prestige:60 });
    RN.work('soldier', 1);
    RN.stand('lord', 30);
    out.untried = RN.quote('hall').reason;
    RN.fight();
    out.hall = RN.claim('hall');
    Object.assign(p, { gold:100, prestige:60 });
    RN.fight(); RN.fight();
    out.alone = RN.quote('warband').reason;
    // The won battles already brought two followers.
    FB.riseFollowers.apply(s, { count:10, loyalty:20 });
    // One long war is not enough.
    out.hasty = RN.quote('warband').reason;
    RN.work('soldier', 10);
    out.chief = RN.claim('warband');
    out.lordship = [FB.risePaths.landless(s), FB.directSettlements(s).length, p.charId === founder, p.lineDepth || 0];
    out.heirs = [RN.heir(14), RN.heir(0)];
    // A change of religion changes the next step and the words, never the rank.
    RN.me.religion = 'catholic';
    out.converted = [p.tier, RN.path(), FB.titleWordFor(s, 3)];
    return out;
  });
  expect(result.start).toEqual(['norse', 'norse_pagan', 0, 'norse_old_custom']);
  expect(result.names).toEqual(['Thrall', 'Karl', 'Huscarl', 'Hersir']);
  expect(result.early).toBe(false);
  expect(result.freed).toEqual([true, true, 1]);
  expect(result.untried).toContain('Battles won in service: 1 (now 0)');
  expect(result.hall).toEqual(['hall', true, '', true, 2, 20, 'Huscarl']);
  expect(result.alone).toContain('Followers: 12 (now 2)');
  expect(result.hasty).toContain('10 completed years in qualifying work');
  expect(result.chief).toEqual(['warband', true, '', true, 3, 60, 'Hersir']);
  expect(result.lordship.slice(0, 3)).toEqual(['followers', 0, true]);
  expect(result.heirs).toEqual([[3, 'followers_stay'], [2, 'followers_leave']]);
  expect(result.converted).toEqual([3, 'norse_kings_men', 'Landed Man']);
});

for (const climb of [
  { by:'trade', sex:'m', name:'Toki', routes:['voyages', 'trading_ship'], words:['Huscarl', 'Hersir'], costs:[40, 150] },
  { by:'trade', sex:'f', name:'Thora', routes:['voyages', 'trading_ship'], words:['Great Householder', 'Lady'], costs:[40, 150] },
  { by:'land', sex:'f', name:'Thora', routes:['great_farm', 'new_land'], words:['Great Householder', 'Lady'], costs:[30, 80] }
]) {
  test('a thrall of 867 (' + climb.sex + ') becomes a chief by ' + climb.by + ' in one life', async function ({ page }, testInfo) {
    await begin(page, testInfo, 'RISENORSE-867-serf-ribe-' + climb.sex + '-' + climb.name + '-established');
    const result = await page.evaluate(function (climb) {
      const s = FB.state, p = s.player, founder = p.charId, out = {}, trade = climb.by === 'trade';
      RN.stand('lord', 30);
      p.gold = 1000;
      const ale = FB.riseFreedom.status(s, 'freed_client');
      out.ale = [FB.riseFreedom.name(s, 'freed_client'), ale.reason,
        !!FB.riseFreedom.ask(s, 'freed_client', { quote:ale.quote }), p.tier, 1000 - p.gold === ale.price, !!FB.riseFreedom.tie(s)];
      Object.assign(p, { gold:trade ? 120 : 60, prestige:60 });
      if (trade) RN.work('merchant', 3); else RN.plots(3);
      out.second = RN.claim(climb.routes[0]);
      Object.assign(p, { gold:300, prestige:60 });
      if (trade) RN.work('merchant', 8); else RN.plots(5);
      out.alone = RN.quote(climb.routes[1]).ready;
      FB.riseFollowers.apply(s, { count:6, loyalty:10 });
      out.third = RN.claim(climb.routes[1]);
      out.end = [p.charId === founder, RN.me.sex, FB.risePaths.landless(s)];
      // The assembly speaks through men.
      out.assembly = FBDATA.risePaths.norse_old_custom.steps[2].routes.assembly.requires.sex;
      return out;
    }, climb);
    expect(result.ale).toEqual(['Hold a freedom ale', '', true, 1, true, true]);
    expect(result.second).toEqual([climb.routes[0], true, '', true, 2, climb.costs[0], climb.words[0]]);
    expect(result.alone).toBe(false);
    expect(result.third).toEqual([climb.routes[1], true, '', true, 3, climb.costs[1], climb.words[1]]);
    expect(result.end).toEqual([true, climb.sex, 'followers']);
    expect(result.assembly).toBe('m');
  });
}

test('a Christian king gives a sworn man an estate and a pagan ruler does not', async function ({ page }, testInfo) {
  await begin(page, testInfo, 'RISENORSE-1066-farmer-ribe-m-Toki-established');
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = { path:RN.path(), names:RN.names };
    FB.setPlayerTier(s, 2);
    // Room for a second settlement in the household's county.
    s.dev[p.provinceId] = 8;
    FB.rememberSettlementSites(s, p.provinceId);
    Object.assign(p, { gold:200, prestige:100 });
    RN.work('soldier', 10);
    RN.stand('lord', 60);
    RN.fight(); RN.fight();
    FB.riseFollowers.apply(s, { count:6, loyalty:10 });
    const realm = s.realms[FB.risePaths.ruler(s).id], faith = realm.religion;
    realm.religion = 'norse_pagan';
    const closed = FB.risePaths.climb(s).routes.filter(function (row) { return row.id === 'kings_man'; })[0];
    out.closed = [closed.closed, closed.checks[0].text];
    realm.religion = faith;
    out.claim = RN.claim('kings_man');
    out.estate = [FB.directSettlements(s).length, FB.risePaths.landless(s)];
    out.heir = RN.heir(0);
    return out;
  });
  expect(result.path).toBe('norse_kings_men');
  expect(result.names).toEqual(['Thrall', 'Farmer', 'Sworn Man', 'Landed Man']);
  expect(result.closed[0]).toBe(true);
  expect(result.closed[1]).toContain('A ruler who follows:');
  expect(result.claim).toEqual(['kings_man', true, '', true, 3, 80, 'Landed Man']);
  expect(result.estate).toEqual([1, null]);
  // Land stays with the family even when nobody follows the heir.
  expect(result.heir[0]).toBe(3);
});
