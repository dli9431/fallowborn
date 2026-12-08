'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/rise_herds.js', 'js/rise_paths.js', 'js/progression.js', 'js/station.js', 'js/main.js',
  'js/events.js', 'js/actions.js', 'js/economy.js', 'js/world.js', 'js/day_phases.js', 'js/market.js',
  'js/climate.js', 'js/mods.js', 'js/schema.js', 'js/save.js', 'js/ui_misc.js', 'js/ui_panels.js',
  'js/ui_modals.js', 'data/economy.js', 'data/map_data.js', 'data/climate.js', 'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-herds-' + name + '.json'), 'utf8');
}

/* A household on one of three mod paths: camp herds without plots (norse),
   camp herds with the ordinary next step (german) or hill herds beside plots
   (frankish). A household on no path keeps its own culture. */
async function startHousehold(page, testInfo) {
  await openGameWithMods(page, testInfo, [fixtureText('camp'), fixtureText('hill')]);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const original = FB.save.serialize(), chance = FB.chance;
    const RH = window.RH = { original:original };
    RH.begin = function (pathId, tier) {
      FB.chance = chance;
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      me.born = s.date.year - 45;
      RH.culture = me.culture;
      if (pathId) me.culture = { camp_herds:'norse', dune_herds:'german', hill_herds:'frankish' }[pathId];
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:1000, prestige:500, piety:500, travel:null, liege:null, war:null,
        retainers:[], cooldowns:{}, lineDepth:1, freeholderGeneration:0, gentryGeneration:0,
        holdings:[], landPlots:[], landPlotMigration:1, enterprises:[] });
      delete p.riseHerds;
      me.station = tier;
      if (tier) delete me.unfree; else me.unfree = true;
      return s;
    };
    RH.herd = function (stock) {
      delete FB.state.player.riseHerds;
      Object.keys(stock).forEach(function (id) { FB.riseHerds.add(FB.state, id, stock[id]); });
    };
    RH.now = function () { return FB.riseHerds.tally(FB.state).kinds; };
    RH.phase = function (id) {
      FB.dayPhases.list().filter(function (phase) { return phase.id === id; })[0].run(FB.state, FB.state.player);
    };
    // The real season step for the calendar season that has just ended.
    RH.season = function (ended) {
      FB.state.date.season = (ended + 1) % 4;
      RH.phase('play.privateIncome');
      return RH.now();
    };
    // Every possible bad season comes, or none does.
    RH.weather = function (comes) {
      const asked = [];
      FB.chance = function (p) { asked.push(p); return comes; };
      return asked;
    };
    RH.calm = function () { FB.chance = chance; };
    RH.told = function (key) {
      return FB.state.log.filter(function (entry) { return entry.msg && entry.msg.key === 'news.herds.' + key; })
        .map(function (entry) { return entry.msg.params.count; });
    };
    RH.quote = function (value, id, rounding) {
      return FB.marketCostQuote(FB.state, value, FBDATA.herdKinds[id].marketBasket, FB.state.player.provinceId, rounding);
    };
    RH.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
  });
}

test('a herding household lives for a season from its animals with no plots', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const s = RH.begin('camp_herds', 1), p = s.player, H = FB.riseHerds, out = {};
    out.empty = ['riseHerds' in p, H.total(s), H.income(s)];
    RH.herd({ sheep:40 });
    p.gold = 0;
    const income = H.income(s), upkeep = FB.householdUpkeep(s);
    out.market = Math.abs(income - RH.quote(40 * FBDATA.herdKinds.sheep.yield, 'sheep')) < 1e-9;
    out.lives = [income > upkeep, upkeep > 0];
    const other = FB.holdingBonus(s, 'gold') + FB.itemBonus(s, 'gold') + FB.positionBonus(s, 'gold');
    out.lines = JSON.stringify(FB.incomeBreakdown(s)).indexOf('Herds: Sheep and goats') >= 0;
    out.budget = FB.playerCivilianBudget(s).receipts >= income;
    RH.season(0);
    out.paid = Math.abs(p.gold - income - other) < 1e-9;
    RH.phase('play.necessities');
    out.fed = p.gold > 0;
    out.plots = [p.landPlots.length, H.replacesPlots(s), FB.instantStatus(s, 'buy_land').shown,
      FB.landAvailable(s).length, FB.buyLandPlot(s, 0)];
    // A plot the family already owns stays and still yields.
    p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
    out.kept = [FB.landYield(s) > 0, p.landPlots.length];
    return out;
  });
  expect(result.empty).toEqual([false, 0, 0]);
  expect(result.market).toBe(true);
  expect(result.lives).toEqual([true, true]);
  expect([result.lines, result.budget, result.paid, result.fed]).toEqual([true, true, true, true]);
  expect(result.plots).toEqual([0, true, false, 0, false]);
  expect(result.kept).toEqual([true, 1]);
});

test('households on land-owning paths and on herd paths with plots keep buying land', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const H = FB.riseHerds, out = {};
    function land(s) {
      return [H.replacesPlots(s), FB.instantStatus(s, 'buy_land').shown, FB.landAvailable(s).length > 0];
    }
    let s = RH.begin(null, 1);
    out.none = [H.terms(s), land(s), 'riseHerds' in s.player];
    const gold = s.player.gold;
    const other = FB.holdingBonus(s, 'gold') + FB.itemBonus(s, 'gold') + FB.positionBonus(s, 'gold');
    const asked = RH.weather(true);
    RH.season(3);
    out.unchanged = [asked.length, Math.abs(s.player.gold - gold - other) < 1e-9, 'riseHerds' in s.player];
    RH.calm();
    s = RH.begin('hill_herds', 1);
    out.hill = [H.terms(s).cap, land(s), FB.buyLandPlot(s, 0), s.player.landPlots.length];
    // While the next rank is won with a manor, plots stay on sale.
    s = RH.begin('dune_herds', 1);
    out.manor = [FB.risePaths.nextNeedsPlots(s), land(s)];
    s = RH.begin('dune_herds', 2);
    out.later = [FB.risePaths.nextNeedsPlots(s), land(s)];
    s = RH.begin('camp_herds', 0);
    out.bound = [H.terms(s), H.replacesPlots(s)];
    return out;
  });
  expect(result.none).toEqual([null, [false, true, true], false]);
  expect(result.unchanged).toEqual([0, true, false]);
  expect(result.hill).toEqual([10, [false, true, true], true, 1]);
  expect(result.manor).toEqual([true, [false, true, true]]);
  expect(result.later).toEqual([false, [true, false, false]]);
  expect(result.bound).toEqual([null, false]);
});

test('a bad winter and a drought cost animals by the rule the screen shows', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const s = RH.begin('camp_herds', 1), p = s.player, H = FB.riseHerds, out = {};
    RH.herd({ sheep:20, horses:6, reindeer:5 });
    out.county = [FB.climateZoneOf(p.provinceId), FB.seasonKindAt(p.provinceId, 1), FB.seasonKindAt(p.provinceId, 3)];
    out.rules = RH.quietly(function () {
      return H.perils(s).map(function (row) { return [row.id, row.chance, row.cold]; });
    });
    // The chance of the county's climate zone replaces the plain chance.
    const winter = FBDATA.herdPerils.herd_hard_winter;
    out.zone = [H.chanceAt({ chance:0.1, zones:{ northern_temperate:0.4 } }, p.provinceId),
      H.chanceAt(winter, p.provinceId)];

    let asked = RH.weather(false);
    out.mild = [RH.season(3), asked.slice()];
    asked = RH.weather(true);
    const gold = p.gold, before = H.income(s);
    const other = FB.holdingBonus(s, 'gold') + FB.itemBonus(s, 'gold') + FB.positionBonus(s, 'gold');
    out.hard = [RH.season(3), asked.slice(), RH.told('cold')];
    // The herds pay for the season they lived before the losses.
    out.paidFirst = Math.abs(p.gold - gold - before - other) < 1e-9;
    asked = RH.weather(true);
    out.dry = [RH.season(1), asked.slice(), RH.told('dry')];
    asked = RH.weather(true);
    out.autumn = [RH.season(2), asked.length];
    RH.calm();
    return out;
  });
  expect(result.county).toEqual(['northern_temperate', 'summer', 'winter']);
  expect(result.rules).toEqual({ pure:true, value:[['herd_hard_winter', 0.15, true],
    ['herd_drought', 0.05, false], ['herd_deep_snow', 0.5, true]] });
  expect(result.zone).toEqual([0.4, 0.15]);
  expect(result.mild).toEqual([{ sheep:20, horses:6, reindeer:5 }, [0.15, 0.5]]);
  // 20% of 20 sheep and 10% of 6 horses, then half of 5 reindeer, rounded up.
  expect(result.hard).toEqual([{ sheep:16, horses:5, reindeer:2 }, [0.15, 0.5], [5, 3]]);
  expect(result.paidFirst).toBe(true);
  expect(result.dry).toEqual([{ sheep:13, horses:4, reindeer:2 }, [0.05], [4]]);
  expect(result.autumn).toEqual([{ sheep:13, horses:4, reindeer:2 }, 0]);
});

test('herds breed in spring up to the limit and stop breeding off the path', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const s = RH.begin('camp_herds', 1), p = s.player, H = FB.riseHerds, out = {};
    RH.herd({ sheep:20, horses:1 });
    out.due = RH.quietly(function () {
      return H.births(s).map(function (row) { return [row.id, row.count]; });
    });
    out.first = [RH.season(0), RH.told('born')];
    // The part of a lamb already earned counts the next spring.
    out.second = RH.season(0);
    p.riseHerds = { stock:{ sheep:57 }, young:{} };
    out.limit = [RH.season(0), RH.season(0)];
    p.riseHerds = { stock:{ sheep:20 }, young:{} };
    s.chars[p.charId].culture = RH.culture;
    const gold = p.gold;
    out.off = [H.terms(s), H.births(s), RH.season(0), p.gold > gold, H.buyStatus(s, 'sheep', 1).reason,
      H.sell(s, 'sheep', 1), RH.now()];
    return out;
  });
  expect(result.due).toEqual({ pure:true, value:[['sheep', 2]] });
  expect(result.first).toEqual([{ sheep:22, horses:1 }, [2]]);
  expect(result.second).toEqual({ sheep:25, horses:1 });
  expect(result.limit).toEqual([{ sheep:60 }, { sheep:60 }]);
  expect(result.off).toEqual([null, [], { sheep:20 }, true, 'Your household does not keep these animals.',
    true, { sheep:19 }]);
});

test('animals are traded at market prices, saved, and move with the household', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    let s = RH.begin('camp_herds', 1), p = s.player;
    const H = FB.riseHerds, out = {};
    const cost = RH.quote(5 * 12, 'sheep', 'up'), price = Math.floor(RH.quote(2 * 12 * 0.75, 'sheep'));
    out.quoted = RH.quietly(function () {
      return [H.buyStatus(s, 'sheep', 5), H.sellStatus(s, 'sheep', 2)];
    });
    out.expected = [cost, price];
    out.bought = [H.buy(s, 'sheep', 5), p.gold, RH.now(), RH.told('bought')];
    out.sold = [H.sell(s, 'sheep', 2), p.gold - out.bought[1], RH.now(), RH.told('sold')];
    out.tooMany = [H.sell(s, 'sheep', 4), H.sellStatus(s, 'sheep', 4).reason];
    function refusal(id, number) {
      const gold = p.gold, done = H.buy(s, id, number);
      return done || p.gold !== gold ? 'bought' : H.buyStatus(s, id, number).reason;
    }
    out.refusals = [refusal('cattle', 1), refusal('sheep', 58)];
    p.gold = 0;
    out.refusals.push(refusal('sheep', 1));
    p.gold = 1000;
    p.travel = { destinationId:p.provinceId };
    out.refusals.push(refusal('sheep', 1), H.sellStatus(s, 'sheep', 1).reason);
    p.travel = null;
    s.chars[p.charId].born = s.date.year - 10;
    out.refusals.push(refusal('sheep', 1));

    // Older saves have no record, and the record comes back unchanged.
    out.oldSave = RH.original.indexOf('riseHerds');
    s = RH.begin('camp_herds', 1);
    RH.herd({ sheep:7, reindeer:2 });
    const kept = JSON.stringify(s.player.riseHerds);
    FB.save.restore(JSON.parse(FB.save.serialize()));
    out.saved = JSON.stringify(FB.state.player.riseHerds) === kept;
    // Damaged records count as no animals.
    out.damaged = [null, 'many', [], { stock:'x' }, { stock:{ sheep:-2 } }, { stock:{ sheep:2.5 } },
      { stock:{ yak:3 } }].map(function (bad) {
      s = RH.begin('camp_herds', 1);
      s.player.riseHerds = bad;
      RH.season(3);
      return H.total(s) + H.income(s);
    });

    s = RH.begin('camp_herds', 1);
    p = s.player;
    RH.herd({ sheep:9 });
    const home = p.provinceId;
    FB.movePlayerRandom(s);
    out.moved = [p.provinceId !== home, RH.now(), Math.abs(H.income(s) - RH.quote(9 * 0.3, 'sheep')) < 1e-9];
    return out;
  });
  expect(result.quoted.pure).toBe(true);
  expect(result.quoted.value[0]).toEqual({ ok:true, reason:'', cost:result.expected[0] });
  expect(result.quoted.value[1].value).toBe(result.expected[1]);
  expect(result.bought).toEqual([true, 1000 - result.expected[0], { sheep:5 }, [5]]);
  expect(result.sold[0]).toBe(true);
  expect(result.sold[1]).toBeCloseTo(result.expected[1], 9);
  expect(result.sold.slice(2)).toEqual([{ sheep:3 }, [2]]);
  expect(result.tooMany).toEqual([false, 'You do not have that many.']);
  expect(result.refusals).toEqual(['Your household does not keep these animals.', 'Your household can keep 60 animals.',
    'You cannot pay for these animals.', 'Return home before you trade animals.', 'Return home before you trade animals.',
    'The head of the household must be an adult to trade.']);
  expect(result.oldSave).toBe(-1);
  expect(result.saved).toBe(true);
  expect(result.damaged).toEqual(Array(7).fill(0));
  expect(result.moved).toEqual([true, { sheep:9 }, true]);
});

test('raiders, bailiffs and captors take animals', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    let s = RH.begin('camp_herds', 1), p = s.player;
    const H = FB.riseHerds, out = {}, hostile = FB.hostileHostAtHome, pick = FB.pick;
    // The burning of the home county, through the real season step.
    RH.herd({ sheep:20, horses:6 });
    p.flags = {};
    FB.hostileHostAtHome = function () { return true; };
    RH.weather(false);
    RH.phase('play.devastation');
    out.spared = RH.now();
    RH.weather(true);
    RH.phase('play.devastation');
    out.burned = RH.now();
    RH.phase('play.devastation');
    out.again = RH.now();
    FB.hostileHostAtHome = function () { return false; };
    RH.phase('play.devastation');
    out.faded = [RH.now(), RH.told('raided')];
    FB.hostileHostAtHome = hostile;

    // A realm's raid takes animals only when it strikes the home county.
    RH.weather(false);
    const real = H.duringRaid;
    let watched = 0;
    H.duringRaid = function (state, run) { watched++; return real(state, run); };
    const rid = Object.keys(s.realms).sort().find(function (id) { return id !== 'player' && s.realms[id].alive; });
    FB.aiRaidTick(s, rid, s.realms[rid], FBDATA.balance, true);
    H.duringRaid = real;
    out.watched = watched;
    function raid(pid) {
      return H.duringRaid(s, function () {
        FB.addMarketShock(s, { pid:pid, source:'raid_devastation', production:-0.25, seasons:4 });
        return 'ran';
      });
    }
    RH.herd({ sheep:10 });
    const away = Object.keys(FB.world.adj[p.provinceId]).find(function (id) { return !FB.world.byId[id].wasteland; });
    out.elsewhere = [raid(away), RH.now()];
    out.athome = [raid(p.provinceId), RH.now()];
    RH.calm();

    // Plunder may fall on the herds.
    s = RH.begin('camp_herds', 1);
    RH.herd({ sheep:10 });
    FB.pick = function (list) { return list.indexOf('herd') >= 0 ? 'herd' : pick(list); };
    FB.fns.raid_plunder(s);
    FB.pick = pick;
    out.plunder = RH.now();

    // Bailiffs take the cheapest animals, up to the debt, before any plot.
    s = RH.begin('camp_herds', 1);
    p = s.player;
    RH.herd({ sheep:30, horses:2 });
    p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
    FB.ensureEconomy(s).loans.push({ id:9001, kind:'merchant', defaultKind:'revenue', status:'default',
      face:60, dueTurn:s.turn, defaultTurn:s.turn - 100, arrears:1 });
    const due = FB.financeDefaultDue(s), taken = Math.ceil(due / 12);
    const writ = FB.eventById('distraint_writ');
    const preview = FB.previewEventOption(s, writ, writ.options[1], {});
    out.preview = preview.sections.length ? preview.sections[0].impacts.filter(function (row) {
      return row.type === 'herdAnimals';
    }).map(function (row) { return FB.eventImpactText(s, row); }) : JSON.stringify(preview);
    out.canYield = FB.fns.distraint_can_yield(s);
    FB.fns.distraint_seize(s);
    out.seized = [taken > 0 && taken < 30, RH.now().sheep === 30 - taken, RH.now().horses, p.landPlots.length,
      FB.financeDefaultDue(s) < 0.01];
    out.taken = taken;

    // Captives are not left their animals.
    s = RH.begin('camp_herds', 1);
    RH.herd({ sheep:10 });
    const valid = FB.fns.historic_raid_context_valid;
    FB.fns.historic_raid_context_valid = function () { return true; };
    FB.fns.raid_enslave(s, { destinationId:away });
    FB.fns.historic_raid_context_valid = valid;
    out.captive = ['riseHerds' in s.player, s.player.tier];
    return out;
  });
  expect(result.spared).toEqual({ sheep:20, horses:6 });
  // 20% of the sheep and 30% of the horses, rounded up, at each burning.
  expect(result.burned).toEqual({ sheep:16, horses:4 });
  expect(result.again).toEqual({ sheep:12, horses:2 });
  expect(result.faded).toEqual([{ sheep:12, horses:2 }, [6, 6]]);
  expect(result.watched).toBe(1);
  expect(result.elsewhere).toEqual(['ran', { sheep:10 }]);
  expect(result.athome).toEqual(['ran', { sheep:8 }]);
  expect(result.plunder).toEqual({ sheep:8 });
  expect(result.preview).toEqual(['Animals in your herds -' + result.taken]);
  expect(result.canYield).toBe(true);
  expect(result.seized).toEqual([true, true, 2, 1, true]);
  expect(result.captive).toEqual([false, 0]);
});

test('a mod path asks for animals at each step and a woman may meet it', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    let s = RH.begin('camp_herds', 1), p = s.player;
    const out = {};
    s.chars[p.charId].sex = 'f';
    function quote() { return FB.rankElevationStatus(s, null, { route:'standing' }); }
    function missing() { return quote().routes.map(function (row) { return row.missing; }); }
    function claim() {
      const done = FB.claimRankElevation(s, FB.rankElevationContext(s, quote()));
      FB.ui.closeModal();
      return !!done;
    }
    out.none = [quote().ready, missing()];
    out.refused = [claim(), p.tier];
    RH.herd({ horses:6 });
    out.ready = [quote().ready, RH.quietly(quote).pure];
    out.owner = [claim(), p.tier, RH.now()];
    out.next = [quote().ready, missing()];
    RH.herd({ sheep:34, horses:6 });
    out.chief = [claim(), p.tier, p.riseReward && p.riseReward.id, RH.now()];
    // The hill path asks for cattle and a plot together.
    s = RH.begin('hill_herds', 1);
    p = s.player;
    RH.herd({ cattle:4 });
    out.hill = missing();
    p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
    out.hillReady = quote().ready;
    return out;
  });
  expect(result.none).toEqual([false, ['Animals in your herds: 20 (now 0)', 'Horses in your herds: 6 (now 0)']]);
  expect(result.refused).toEqual([false, 1]);
  expect(result.ready).toEqual([true, true]);
  expect(result.owner).toEqual([true, 2, { horses:6 }]);
  expect(result.next).toEqual([false, ['Animals in your herds: 40 (now 6)']]);
  expect(result.chief).toEqual([true, 3, 'followers', { sheep:34, horses:6 }]);
  expect(result.hill).toEqual(['1 plots in one settlement (most now: 0)']);
  expect(result.hillReady).toBe(true);
});

test('the Land tab shows the herds and trades them, and an heir receives them', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const heirId = await page.evaluate(function () {
    const s = RH.begin('camp_herds', 1), p = s.player, me = s.chars[p.charId];
    RH.herd({ sheep:20 });
    const heir = FB.makeCharacter(s, { name:'Adult', sex:'f', born:s.date.year - 25, culture:me.culture,
      religion:me.religion, motherId:me.id, dyn:me.dyn, traitsN:0, station:p.tier });
    heir.health = 8;
    me.childrenIds.push(heir.id);
    FB.touchFamily();
    FB.map.selected = null;
    FB.ui.showTab('prov', { history:false });
    FB.ui.refresh();
    return heir.id;
  });
  const section = page.locator('[data-family-herds]');
  await expect(section).toBeVisible();
  await expect(section).toContainText('Family herds');
  await expect(section).toContainText('20 of 60');
  await expect(section).toContainText('Hard winter: 15% chance each season of this kind here: Winter. It kills ' +
    'Sheep and goats 20%, Horses 10%, Reindeer 0%.');
  await expect(section).toContainText('Raiders in this county drive off Sheep and goats 20%, Horses 30%, Reindeer 10%.');
  await expect(section).toContainText('Young born at the next birth season: 2.');
  await expect(section).toContainText('Your household keeps herds instead of buying land plots.');

  await section.getByRole('button', { name:'Buy or sell animals' }).click();
  const market = page.locator('[data-herd-market]');
  await expect(market).toBeVisible();
  const buy = market.locator('[data-herd-kind="sheep"][data-herd-buy="1"][data-herd-number="5"]');
  await buy.focus();
  await page.keyboard.press('Enter');
  await expect(market).toContainText('Sheep and goats: 25');
  await expect(buy).toBeFocused();
  await expect(market.locator('[data-herd-kind="horses"][data-herd-buy="0"][data-herd-number="1"]'))
    .toContainText('You do not have that many.');

  await page.evaluate(function () {
    FB.ui.closeModal();
    FB.game.die('A staged death.');
  });
  await expect(page.locator('[data-heir="' + heirId + '"]'))
    .toContainText('Animals in the family herds that pass on: 25.');
  const after = await page.evaluate(function (id) {
    FB.ui.closeModal();
    const done = FB.game.succeedTo(id);
    return [done, FB.state.player.charId === id, RH.now()];
  }, heirId);
  expect(after).toEqual([true, true, { sheep:25 }]);
});

test('malformed herd data is refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (sources) {
    const before = JSON.stringify(FBDATA), sig = FB.mods.sig(), rng = FB.getRngState(), out = { accepted:[] };
    function review(name, edit) {
      const mod = JSON.parse(sources[name]);
      edit(mod);
      return FB.mods.validate(mod).join(' ');
    }
    out.valid = [review('camp', function () {}), review('hill', function () {})];
    function herds(edit) {
      return function (mod) { const row = mod.risePaths.hill_herds; edit(row.herds, row); };
    }
    function kind(edit) { return function (mod) { edit(mod.herdKinds.reindeer); }; }
    function peril(edit) { return function (mod) { edit(mod.herdPerils.herd_deep_snow); }; }
    const changes = { hill:{
      noRoom:herds(function (h) { h.cap = 0; }),
      noKinds:herds(function (h) { h.kinds = []; }),
      unknownKind:herds(function (h) { h.kinds = ['yak']; }),
      plotsFalse:herds(function (h) { h.landPlots = false; }),
      unknownField:herds(function (h) { h.upkeep = 1; }),
      plotRouteWithoutPlots:herds(function (h) { delete h.landPlots; }),
      routeAboveCap:herds(function (h, row) { row.steps[1].routes.byre.requires.herds.count = 11; }),
      routeOtherKind:herds(function (h, row) { row.steps[1].routes.byre.requires.herds.kind = 'sheep'; }),
      routeWithoutHerds:herds(function (h, row) { delete row.herds; }),
      routeOfBound:herds(function (h, row) { row.steps[0] = { routes:{ band:{ requires:{ herds:{ count:1 } },
        cost:{ gold:0, prestige:0, piety:0 } } } }; })
    }, camp:{
      freeAnimal:kind(function (k) { k.price = 0; }),
      nameMissing:kind(function (k) { delete k.name; }),
      lossAboveAll:kind(function (k) { k.raidLoss = 1.5; }),
      unknownPeril:kind(function (k) { k.losses = { flood:0.1 }; }),
      unknownGood:kind(function (k) { k.marketBasket = { amber:1 }; }),
      unknownBirthSeason:kind(function (k) { k.breedSeasons = ['monsoon']; }),
      unknownCause:peril(function (p) { p.cause = 'flood'; }),
      unknownSeason:peril(function (p) { p.seasonKinds = ['monsoon']; }),
      unknownZone:peril(function (p) { p.zones = { ocean:0.1 }; }),
      sureTwice:peril(function (p) { p.chance = 2; }),
      listKinds:function (mod) { mod.herdKinds = []; }
    } };
    Object.keys(changes).forEach(function (name) {
      Object.keys(changes[name]).forEach(function (id) { if (!review(name, changes[name][id])) out.accepted.push(id); });
    });
    out.same = before === JSON.stringify(FBDATA) && sig === FB.mods.sig() && rng === FB.getRngState();
    out.bundled = FB.riseHerds.catalogFaults(FBDATA);
    out.review = [FBDATA.techImpactReviews.features.family_herds.mode, FB.validateTechnologyData(true).filter(function (row) {
      return row.indexOf('family_herds') >= 0;
    })];
    return out;
  }, { camp:fixtureText('camp'), hill:fixtureText('hill') });
  expect(result).toEqual({ accepted:[], valid:['', ''], same:true, bundled:[], review:['none', []] });
});
