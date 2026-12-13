'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_court_travel.js', 'js/government_powers.js', 'js/government_warband.js',
  'js/rise_followers.js', 'js/actions.js', 'js/lordships.js', 'js/treasury.js', 'js/population.js', 'js/market.js',
  'js/modifiers.js', 'js/rebellions.js', 'js/events.js', 'js/world.js', 'js/day_phases.js', 'js/main.js',
  'js/mods.js', 'js/save.js', 'js/save_v4.js', 'js/ui_modals.js', 'js/ui_panels.js', 'data/government_powers.js',
  'data/taxes_west.js', 'data/actions_568.js', 'data/events_actions_568.js',
  'data/actions.js', 'data/events_noble.js', 'data/political_institutions.js', 'data/starts_rulers_568.js',
  'data/bookmark_568.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixture(name) {
  return JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-court-travel-' + name + '.json'), 'utf8'));
}

/* Chilperic I of 568 is a sovereign Frankish king, so a bundled row lets his
   court travel. CT.begin() starts again from the same save in spring, with
   known royal counties: CT.chain[i] is i + 1 counties from the capital and
   CT.side is another neighbor of it. */
async function beginKing(page, testInfo, mods) {
  await useReleasedStartRules(page);
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  await page.evaluate(function () { FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill('FRANK568-568-chilperic_568-laon-m-Chilperic_I-standard');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#cg-name')).toHaveValue('Chilperic I');
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const original = FB.save.serialize(), CT = window.CT = {};
    CT.begin = function () {
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      const s = FB.state, capital = s.realms.player.capital;
      s.chars[s.player.charId].born = s.date.year - 45;
      s.eventQueue = [];
      s.player.gold = 5000;
      s.player.prestige = 100;
      s.date.season = 0;
      s.date.day = 1;
      // The nearest county at each distance, joined to the one before it.
      const far = {}, before = {}, queue = [capital];
      far[capital] = 0;
      while (queue.length) {
        const at = queue.shift();
        Object.keys(FB.world.adj[at]).sort().forEach(function (near) {
          const pr = FB.world.byId[near];
          if (far[near] !== undefined || !pr || pr.wasteland || !s.owner[near] || FB.landRouteUnits(at, near) !== 1) return;
          far[near] = far[at] + 1;
          before[near] = at;
          if (far[near] < 5) queue.push(near);
        });
      }
      let step = Object.keys(far).filter(function (pid) { return far[pid] === 5; }).sort()[0];
      CT.chain = [];
      while (step !== capital) { CT.chain.unshift(step); step = before[step]; }
      CT.side = Object.keys(far).filter(function (pid) { return far[pid] === 1 && pid !== CT.chain[0]; }).sort()[0];
      CT.chain.concat(CT.side).forEach(function (pid) {
        if (FB.realmHeldCounties(s, 'player').indexOf(pid) < 0) FB.transferProvince(s, pid, 'player');
        FB.invalidateRealmCache();
        CT.calm(pid);
      });
      return s;
    };
    CT.price = function (pid, price) {
      const market = FB.ensureMarket(FB.state);
      market.counties[pid][1][market.goods.indexOf('provisions')] = price;
    };
    CT.people = function (pid, percent) {
      FB.countyPopulation(FB.state, pid);
      FB.state.population.counties[pid].count = Math.max(1000, Math.round(FB.countyPopulationBaseline(FB.state, pid) * percent / 100));
    };
    CT.calm = function (pid) {
      CT.price(pid, 1);
      CT.people(pid, 100);
      FB.setCountySupport(FB.state, pid, 0);
    };
    CT.band = function (count) {
      delete FB.state.player.riseFollowers;
      if (count) FB.riseFollowers.apply(FB.state, { count:count });
    };
    // The end of a season: the calendar turns, then the real season step runs.
    CT.end = function () {
      const s = FB.state;
      s.turn += 90;
      s.date.day = 1;
      if (++s.date.season > 3) { s.date.season = 0; s.date.year++; }
      FB.dayPhases.list().filter(function (phase) { return phase.id === 'play.retainers'; })[0].run(s, s.player);
    };
    // A neighbor without a lord, and an ordinary war with them.
    CT.neighbor = function () {
      const s = FB.state;
      let found = null;
      FB.realmTerritory(s, 'player').some(function (pid) {
        found = Object.keys(FB.world.adj[pid]).filter(function (near) {
          const rid = s.owner[near];
          return rid && rid !== 'player' && s.realms[rid] && s.realms[rid].alive && !s.realms[rid].liege;
        })[0] || null;
        return !!found;
      });
      return { target:found, enemy:s.owner[found] };
    };
    CT.war = function () {
      const s = FB.state, foe = CT.neighbor();
      for (const id in s.realms) s.realms[id].war = null;
      s.player.war = { enemy:foe.enemy, target:foe.target, wins:0, losses:0, seasons:4, strength:1, defending:false,
        casus:{ type:'fabricated' } };
      s.armies = [];
      s.truces = {};
      FB.warFooting(s);
      s.eventQueue = [];
      return FB.realmWars(s, 'player')[0];
    };
    CT.support = function (pid) { return FB.countySupportBase(FB.state, pid); };
    CT.told = function (key) {
      return FB.state.log.filter(function (entry) { return entry.msg && entry.msg.key === 'news.court.' + key; }).length;
    };
    CT.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
  });
}

test('the bundled rows are valid and bad mod numbers are refused', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (mods) {
    const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
    function refused(change) {
      const mod = JSON.parse(JSON.stringify(mods[0]));
      change(mod.governmentPowers.hill_travelling_court.numbers);
      return FB.mods.validate(mod).length > 0;
    }
    return { faults:FB.governmentPowers.faults(FBDATA.governmentPowers),
      good:[FB.mods.validate(mods[0]), FB.mods.validate(mods[1])],
      rows:['early_travelling_court', 'celtic_travelling_court'].map(function (id) { return FBDATA.governmentPowers[id].power; }),
      accepted:[
        refused(function (n) { n.reach.winter = 21; }), refused(function (n) { delete n.reach.spring; }),
        refused(function (n) { n.rest = 0; }), refused(function (n) { n.food = -1; }),
        refused(function (n) { n.poor.price = 0.5; }), refused(function (n) { n.poor.people = 101; }),
        refused(function (n) { n.matters.payment.share = 0; }), refused(function (n) { delete n.matters.dispute; }),
        refused(function (n) { n.bonus = 5; })
      ].indexOf(false),
      review:FBDATA.techImpactReviews.features.travelling_courts.mode,
      pure:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
  }, [fixture('hills'), fixture('hearth')]);
  expect(result).toEqual({ faults:[], good:[[], []], rows:['travelling_court', 'travelling_court'], accepted:-1,
    review:'none', pure:true });
});

test('a season’s move gives up the county’s tax for food and wins support', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {}, s = CT.begin(), pid = CT.chain[0];
    CT.band(0);
    const before = FB.playerTaxParts(s), seat = [s.realms.player.capital, s.player.provinceId, s.player.travel || null];
    out.never = [before.hostId === undefined, s.player.courtTravel === undefined];
    // Every county's tax and the vassals' dues together are the whole income.
    const whole = FB.realmHeldCounties(s, 'player').reduce(function (sum, held) { return sum + C.exchange(s, held, before).tax; }, 0) +
      FB.playerVassals(s).reduce(function (sum, rid) { return sum + FB.vassalTaxContribution(s, rid); }, 0);
    out.whole = whole - before.total;
    // The Frankish census and tolls make the typed take differ from the customary assessment.
    out.typed = Math.abs(before.rents - before.customary) > 0.01;
    const quote = CT.quietly(function () { return C.quote(s, pid); });
    CT.quietly(function () { return C.choices(s); });
    out.pure = [quote.pure, CT.quietly(function () { return C.view(s); }).pure, CT.quietly(function () { return C.choices(s); }).pure];
    out.change = quote.value.welcome.change;
    const x = quote.value.exchange;
    out.moved = C.move(s, pid).ok;
    const after = FB.playerTaxParts(s);
    out.trade = after.total - (before.total - x.tax + x.food);
    out.lines = [after.hostId === pid, after.hostTax === -x.tax, after.hostFood === x.food, x.tax > 0, x.food > 0, x.food <= x.worth * 0.75 + 0.001];
    // This king holds far too much himself, so little of the county's worth reaches him as tax.
    out.worth = [x.worth > x.tax, x.worth >= 2];
    const lines = FB.incomeBreakdown(s).gold.lines;
    out.shown = ['while it feeds your court', 'Food for your court from'].map(function (text) {
      const line = lines.filter(function (row) { return row.label.indexOf(text) >= 0; })[0];
      return line && line.amount;
    }).map(function (amount, i) { return amount === (i ? x.food : -x.tax); });
    out.seat = JSON.stringify(seat) === JSON.stringify([s.realms.player.capital, s.player.provinceId, s.player.travel || null]);
    out.again = C.quote(s, CT.side).blocker;
    out.here = C.quote(s, pid).blocker;

    // A rich county gives no more than is eaten. Warriors eat too.
    s.dev[pid] = 80;
    const alone = C.exchange(s, pid, FB.playerTaxParts(s));
    CT.band(40);
    const fed = C.exchange(s, pid, FB.playerTaxParts(s));
    out.eaten = [alone.food < alone.worth * 0.75,fed.food - alone.food - FB.riseFollowers.seasonCost(s), fed.tax - alone.tax];

    CT.end();
    out.season = [CT.support(pid), CT.told('fed'), C.host(s) === pid];
    out.home = [C.move(s, null).ok, C.host(s), FB.playerTaxParts(s).hostId === undefined];
    // Going home is a move too.
    out.out = C.quote(s, CT.side).blocker;
    return out;
  });
  expect(result.never).toEqual([true, true]);
  expect(result.whole).toBeCloseTo(0, 5);
  expect(result.typed).toBe(true);
  expect(result.pure).toEqual([true, true, true]);
  expect(result.change).toBe(4);
  expect(result.moved).toBe(true);
  expect(result.trade).toBeCloseTo(0, 5);
  expect(result.lines).toEqual([true, true, true, true, true, true]);
  expect(result.worth).toEqual([true, true]);
  expect(result.shown).toEqual([true, true]);
  expect(result.seat).toBe(true);
  expect(result.again).toBe('Your court already moved this season.');
  expect(result.here).toBe('Your court is here now.');
  expect(result.eaten[0]).toBe(true);
  expect(result.eaten[1]).toBeCloseTo(0, 5);
  expect(result.eaten[2]).toBeCloseTo(0, 5);
  expect(result.season).toEqual([4, 1, true]);
  expect(result.home).toEqual([true, null, true]);
  expect(result.out).toBe('Your court already moved this season.');
});

test('a hungry or ruined county is a bad host and a long stay costs support', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {};
    let s = CT.begin(), pid = CT.chain[0];
    CT.band(100);
    // A small county, so the court could always eat more.
    s.dev[pid] = 1;
    const good = C.quote(s, pid).exchange;
    CT.price(pid, 1.6);
    let q = C.quote(s, pid);
    out.hungry = [q.ok, q.welcome.hungry, q.welcome.ruined, q.welcome.change, q.exchange.food / good.food];
    C.move(s, pid);
    out.payment = C.quoteMatter(s, 'payment').blocker;
    CT.end();
    out.after = [CT.support(pid), CT.told('poor')];

    s = CT.begin();
    pid = CT.chain[0];
    CT.people(pid, 50);
    q = C.quote(s, pid);
    out.ruined = [q.ok, q.welcome.hungry, q.welcome.ruined, q.welcome.change];

    // First a good stay, then too long a stay, then too long in a hungry county.
    s = CT.begin();
    pid = CT.chain[0];
    C.move(s, pid);
    CT.end();
    out.first = [CT.support(pid), C.view(s).welcome.change];
    CT.end();
    out.second = [CT.support(pid), CT.told('tired')];
    CT.price(pid, 1.6);
    out.both = C.view(s).welcome.change;

    // A short trip home does not give the county its rest. A long one does.
    CT.price(pid, 1);
    C.move(s, null);
    CT.end();
    out.soon = C.quote(s, pid).welcome.tired;
    CT.end();
    out.rested = C.quote(s, pid).welcome.tired;
    return out;
  });
  expect(result.hungry.slice(0, 4)).toEqual([true, true, false, -8]);
  expect(result.hungry[4]).toBeLessThan(1);
  expect(result.payment).toBe('People here have nothing to pay with.');
  expect(result.after).toEqual([-8, 1]);
  expect(result.ruined).toEqual([true, false, true, -8]);
  expect(result.first).toEqual([4, -6]);
  expect(result.second).toEqual([-2, 1]);
  expect(result.both).toBe(-14);
  expect(result.soon).toBe(true);
  expect(result.rested).toBe(false);
});

test('distance, season and fighting limit how far the court can move', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {}, s = CT.begin();
    function open() { return CT.chain.map(function (pid) { return C.quote(s, pid).ok; }); }
    out.spring = open();
    s.date.season = 1;
    out.summer = open();
    s.date.season = 3;
    out.winter = open();
    out.far = C.quote(s, CT.chain[1]).blocker;
    out.capital = C.quote(s, s.realms.player.capital).blocker;
    out.foreign = C.quote(s, CT.neighbor().target).blocker;

    s.chars[s.player.charId].born = s.date.year - 10;
    out.child = C.quote(s, CT.chain[0]).blocker;
    s.chars[s.player.charId].born = s.date.year - 45;

    // Nothing but fighting lies between the capital and the second county.
    s.date.season = 0;
    const war = CT.war();
    FB.realmTerritory(s, 'player').forEach(function (pid) {
      if (pid !== s.realms.player.capital && pid !== CT.chain[1])
        war.occupations[pid] = { progress:0, occupied:true, homeRealm:'player' };
    });
    out.war = [C.quote(s, CT.chain[0]).blocker, C.quote(s, CT.chain[1]).blocker];
    return out;
  });
  expect(result.spring).toEqual([true, true, true, false, false]);
  expect(result.summer).toEqual([true, true, true, true, false]);
  expect(result.winter).toEqual([true, false, false, false, false]);
  expect(result.far).toBe('Too far for this season, or no safe road.');
  expect(result.capital).toBe('You must hold this county yourself, and it must not be your capital.');
  expect(result.foreign).toBe('You must hold this county yourself, and it must not be your capital.');
  expect(result.war).toEqual(['There is fighting in this county.', 'Too far for this season, or no safe road.']);
  expect(result.child).toBe('You must be at least 16 years old.');
});

test('the plan for the year repeats by itself and leaves out a bad host', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {}, s = CT.begin(), one = CT.chain[0], two = CT.side;
    function where() { return C.host(s) === one ? 'one' : C.host(s) === two ? 'two' : C.host(s); }
    out.pure = CT.quietly(function () { return C.quotePlan(s, 1, one); }).pure;
    out.set = [C.setPlan(s, 1, one).ok, C.setPlan(s, 3, two).ok, C.setPlan(s, 3, two).blocker];
    out.far = C.quotePlan(s, 3, CT.chain[4]).blocker;
    out.twice = [C.quotePlan(s, 1, one).change, C.quotePlan(s, 2, one).change];
    out.start = where();
    out.years = [];
    for (let i = 0; i < 8; i++) { CT.end(); out.years.push(where()); }
    out.support = [CT.support(one), CT.support(two)];

    // Spring of the third year. A hungry county is left out for that season.
    CT.price(one, 1.6);
    CT.end();
    out.hungry = [where(), CT.told('skip_poor')];
    CT.price(one, 1);
    // A move by hand holds until the plan's next season.
    out.hand = [C.move(s, one).ok, where()];
    CT.end();
    out.back = where();
    CT.end();
    out.winter = where();

    // Ending the plan ends the travel.
    C.move(s, null);
    out.cleared = [C.clearPlan(s), C.plan(s).some(Boolean)];
    CT.end();
    CT.end();
    out.still = where();
    return out;
  });
  expect(result.pure).toBe(true);
  expect(result.set).toEqual([true, true, 'This is your plan now.']);
  expect(result.far).toBe('Too far from where the court is the season before.');
  expect(result.twice).toEqual([4, -6]);
  expect(result.start).toBe(null);
  expect(result.years).toEqual(['one', null, 'two', null, 'one', null, 'two', null]);
  expect(result.support).toEqual([8, 8]);
  expect(result.hungry).toEqual([null, 1]);
  expect(result.hand).toEqual([true, 'one']);
  expect(result.back).toBe(null);
  expect(result.winter).toBe('two');
  expect(result.cleared).toEqual([true, false]);
  expect(result.still).toBe(null);
});

test('the court goes home when its county is attacked, lost or given away', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {};
    function tour() {
      const s = CT.begin();
      C.move(s, CT.chain[0]);
      return s;
    }
    let s = tour();
    const war = CT.war();
    // A war elsewhere leaves the court alone. A siege does not, and the
    // county's tax follows the ordinary rules at once.
    out.elsewhere = C.host(s) === CT.chain[0];
    war.occupations[CT.chain[0]] = { progress:5, occupied:false, homeRealm:'player' };
    out.siege = [C.host(s), FB.playerTaxParts(s).hostId === undefined];
    FB.game.afterEvents({ deferUi:true });
    out.fled = [s.player.courtTravel.at === undefined, s.player.prestige, CT.told('war')];
    CT.end();
    out.unfed = [CT.support(CT.chain[0]), CT.told('fed'), CT.told('poor')];

    s = tour();
    FB.transferProvince(s, CT.chain[0], CT.neighbor().enemy);
    FB.invalidateRealmCache();
    out.lost = C.host(s);
    const prestige = s.player.prestige;
    C.notice(s);
    out.taken = [s.player.prestige - prestige, CT.told('taken')];

    s = tour();
    FB.makeVassalRealm(s, { id:'court_lord', name:'Court Lord', liege:'player', capital:CT.chain[0] });
    s.holder[CT.chain[0]] = 'court_lord';
    s.player.provs = s.player.provs.filter(function (pid) { return pid !== CT.chain[0]; });
    FB.invalidateRealmCache();
    C.notice(s);
    out.given = [C.host(s), s.player.prestige, CT.told('given')];

    // A captured king's court waits at home, plan or no plan.
    s = tour();
    C.setPlan(s, 1, CT.side);
    s.player.flags.in_prison = 1;
    C.notice(s);
    out.captive = [C.host(s), s.player.prestige, CT.told('captive'), C.quote(s, CT.side).blocker];
    CT.end();
    out.waits = [C.host(s), C.plan(s)[1] === CT.side];
    return out;
  });
  expect(result.elsewhere).toBe(true);
  expect(result.siege).toEqual([null, true]);
  expect(result.fled).toEqual([true, 85, 1]);
  expect(result.unfed).toEqual([0, 0, 0]);
  expect(result.lost).toBe(null);
  expect(result.taken).toEqual([-15, 1]);
  expect(result.given).toEqual([null, 100, 1]);
  expect(result.captive).toEqual([null, 100, 1, 'You are a prisoner.']);
  expect(result.waits).toEqual([null, true]);
});

test('the king holds court there and settles one local matter', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {};
    let s = CT.begin();
    function bench() {
      s.eventQueue = [];
      FB.instantStatus(s, 'hold_court').action.run(s);
      return s.eventQueue[0];
    }
    out.home = [C.quoteMatter(s, 'dispute').blocker, bench().ctx.locationId === s.player.provinceId];
    ['dispute', 'official', 'payment'].forEach(function (kind) {
      s = CT.begin();
      const pid = CT.chain[0];
      C.move(s, pid);
      const quote = CT.quietly(function () { return C.quoteMatter(s, kind); }), gold = s.player.gold, prestige = s.player.prestige;
      const done = C.settle(s, kind).ok;
      out[kind] = { pure:quote.pure, done:done, support:CT.support(pid), prestige:s.player.prestige - prestige,
        paid:s.player.gold - gold === quote.value.gain - quote.value.cost, cost:quote.value.cost, gain:quote.value.gain > 0,
        again:C.quoteMatter(s, 'dispute').blocker };
    });
    const item = bench();
    out.there = [item.id, item.ctx.locationId === CT.chain[0]];
    const before = CT.support(CT.chain[0]);
    FB.applyEffects(s, { popularOpinion:-5 }, item.ctx);
    out.heard = CT.support(CT.chain[0]) - before;

    // Another county has its own matter. The king has to be there, with money.
    CT.end();
    C.move(s, CT.side);
    out.next = C.quoteMatter(s, 'dispute').ok;
    s.player.gold = 5;
    out.poor = C.quoteMatter(s, 'official').ok;
    s.player.travel = {};
    out.away = C.quoteMatter(s, 'dispute').blocker;
    s.player.travel = null;
    return out;
  });
  const settled = { pure:true, done:true, paid:true, again:'You already settled a matter here. Ready in 270 days.' };
  expect(result.home).toEqual(['Your court is at home.', true]);
  expect(result.dispute).toEqual(Object.assign({ support:3, prestige:5, cost:0, gain:false }, settled));
  expect(result.official).toEqual(Object.assign({ support:6, prestige:0, cost:20, gain:false }, settled));
  expect(result.payment).toEqual(Object.assign({ support:-4, prestige:0, cost:0, gain:true }, settled));
  // A Frankish king of 568 hears pleas in his own court's event (d9fe7543).
  expect(result.there).toEqual(['frankish_pleas_568', true]);
  expect(result.heard).toBe(-5);
  expect(result.next).toBe(true);
  expect(result.poor).toBe(false);
  expect(result.away).toBe('You must be at your court.');
});

test('a save in the middle of a tour goes on where it stopped', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {};
    let s = CT.begin();
    C.move(s, CT.chain[0]);
    C.setPlan(s, 1, CT.side);
    C.settle(s, 'dispute');
    const saved = JSON.stringify(s.player.courtTravel), total = FB.playerTaxParts(s).total;
    FB.save.restore(JSON.parse(FB.save.serialize()));
    s = FB.state;
    out.same = [JSON.stringify(s.player.courtTravel) === saved, FB.playerTaxParts(s).total - total, C.host(s) === CT.chain[0]];
    CT.end();
    out.goes = [C.host(s) === CT.side, CT.support(CT.chain[0])];

    // A king who never travels saves nothing.
    s = CT.begin();
    CT.end();
    FB.game.afterEvents({ deferUi:true });
    out.never = s.player.courtTravel === undefined;

    // A damaged record reads as a court at home.
    out.damaged = ['x', { at:'nowhere', plan:5, counties:[] }, { at:7, plan:['nowhere', null], counties:{ laon:3 } }].map(function (record) {
      s.player.courtTravel = record;
      const host = C.host(s), taxed = FB.playerTaxParts(s).hostId === undefined;
      CT.end();
      return [host, taxed, s.player.courtTravel === undefined];
    });
    return out;
  });
  expect(result.same[0]).toBe(true);
  expect(result.same[1]).toBeCloseTo(0, 5);
  expect(result.same[2]).toBe(true);
  expect(result.goes).toEqual([true, 7]);
  expect(result.never).toBe(true);
  expect(result.damaged).toEqual([[null, true, true], [null, true, true], [null, true, true]]);
});

test('a ruler without the power keeps the old rules and the royal progress', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {}, event = FB.eventById('royal_progress');
    let s = CT.begin();
    function fires() {
      return FB.checkTrigger(s, Object.assign({}, event.trigger, { societalRoles:[FB.societalRole(s)] }), {});
    }
    out.roles = event.trigger.societalRoles;
    out.king = [!!C.terms(s), fires()];
    C.move(s, CT.chain[0]);
    // The bundled rows end with the year 1000.
    s.date.year = 1001;
    s.chars[s.player.charId].born = 960;
    out.later = [C.terms(s), fires(), C.host(s), FB.playerTaxParts(s).hostId === undefined, C.quote(s, CT.side).blocker,
      C.setPlan(s, 1, CT.side).ok, FB.ui.showTravellingCourt()];
    C.season(s);
    out.ended = [s.player.courtTravel === undefined, CT.told('power')];

    // A king under another ruler does not travel with the court either.
    s = CT.begin();
    s.player.liege = Object.keys(s.realms).filter(function (rid) { return rid !== 'player' && s.realms[rid].alive && !s.realms[rid].liege; })[0];
    out.vassal = [C.terms(s), fires()];
    return out;
  });
  expect(result.roles).toEqual(['crowned']);
  expect(result.king).toEqual([true, false]);
  expect(result.later).toEqual([null, true, null, true, 'Your court does not travel.', false, false]);
  expect(result.ended).toEqual([true, 1]);
  expect(result.vassal).toEqual([null, true]);
});

test('two JSON mods change how far the court goes and what a visit does', async function ({ page }, testInfo) {
  await beginKing(page, testInfo, [fixture('hearth'), fixture('hills')]);
  const result = await page.evaluate(function () {
    const C = FB.courtTravel, out = {};
    function read() {
      const s = CT.begin();
      if (out.hearth) s.chars[s.player.charId].culture = 'german';
      const reach = CT.chain.map(function (pid) { return C.quote(s, pid).ok; }).lastIndexOf(true) + 1;
      C.move(s, CT.chain[0]);
      const official = C.quoteMatter(s, 'official');
      CT.end();
      const first = CT.support(CT.chain[0]);
      const next = C.view(s).welcome.change;
      CT.war().occupations[CT.chain[0]] = { progress:0, occupied:true, homeRealm:'player' };
      C.notice(s);
      return [reach, official.cost, official.support, first, next, 100 - s.player.prestige];
    }
    out.hearth = read();
    out.hills = read();
    return out;
  });
  expect(result.hearth).toEqual([1, 0, 5, 10, 10, 0]);
  expect(result.hills).toEqual([2, 60, 12, 2, -3, 40]);
});

test('the king moves the court, settles a matter and plans the year from reviewed screens', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const place = await page.evaluate(function () {
    CT.begin();
    FB.ui.showRankDetails();
    return { one:CT.chain[0], two:CT.side, far:CT.chain[4], name:FB.L(FB.world.byId[CT.chain[0]].name) };
  });
  await page.locator('#rank-court-travel').click();
  const sheet = page.locator('[data-court-travel-sheet]');
  await expect(sheet.locator('[data-court-travel]')).toContainText('At home');
  await sheet.locator('#court-move').click();
  const far = sheet.locator('[data-division-decision="move-' + place.far + '"]');
  await expect(far).toBeDisabled();
  await expect(far).toContainText('Too far for this season');
  const near = sheet.locator('[data-division-decision="move-' + place.one + '"]');
  await expect(near).toContainText('Support +4');
  await near.click();
  await expect(page.locator('#gm-body')).toContainText('Tax this county does not pay');
  await page.evaluate(function () { FB.ui.backModal(); });
  await expect(near).toBeFocused();
  expect(await page.evaluate(function () { return FB.courtTravel.host(FB.state); })).toBe(null);
  await near.click();
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(near).toContainText('Your court is here now.');

  await page.evaluate(function () {
    FB.ui.closeModal();
    FB.ui.showTravellingCourt();
  });
  await expect(sheet.locator('[data-court-travel]')).toContainText(place.name);
  await expect(sheet.locator('#court-hold')).toBeEnabled();
  await sheet.locator('[data-division-decision="official"]').click();
  await expect(page.locator('#gm-body')).toContainText('Popular support there');
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(sheet.locator('[data-division-decision="dispute"]')).toBeDisabled();

  await sheet.locator('#court-plan-2').click();
  await sheet.locator('[data-division-decision="plan-' + place.two + '"]').click();
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(sheet.locator('[data-division-decision="plan-' + place.two + '"]')).toBeDisabled();
  await page.evaluate(function () { FB.ui.backModal(); });
  await expect(sheet.locator('#court-plan-2')).toBeFocused();
  expect(await page.evaluate(function () {
    return [FB.courtTravel.host(FB.state) === CT.chain[0], FB.courtTravel.plan(FB.state)[2] === CT.side, CT.support(CT.chain[0])];
  })).toEqual([true, true, 6]);

  await sheet.locator('[data-division-decision="home"]').click();
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(sheet.locator('[data-court-travel]')).toContainText('At home');
});
