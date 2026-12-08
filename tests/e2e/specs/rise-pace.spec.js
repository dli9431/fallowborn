'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/rise_paths.js', 'js/rise_freedom.js', 'js/rise_herds.js', 'js/rise_followers.js', 'js/progression.js',
  'js/station.js', 'js/economy.js', 'js/actions.js', 'js/armies.js', 'js/lordships.js', 'js/main.js', 'js/events.js',
  'data/rise_west.js', 'data/rise_norse.js', 'data/rise_insular.js', 'data/rise_slavic_baltic.js', 'data/rise_steppe.js',
  'data/rise_islamic.js', 'data/rise_byzantine.js', 'data/rise_persia_caucasus.js', 'data/rise_africa.js',
  'data/rise_slave_soldiers.js', 'data/economy.js', 'data/eras.js', 'data/map_data.js', 'data/units.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, prepareGameContent } = require('../support/game/navigation');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { startHistoricalGame } = require('../support/game/historical-start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* What one good working life brings in a year. gold is a working couple's
   surplus by the head's work, a soldier wins one battle in battleYears, and
   Standing grows faster for a soldier and for a household of rank 2. These are
   review figures for comparing paths, not rules of the game. */
const RATES = {
  gold:{ trading:34, craft:30, labor:24, learned:24, civic:24, arms:22, clergy:12, cloister:12 },
  boundGold:9, battleYears:3.3, prestige:8, standing:6, soldierStanding:10, priestStanding:8, notableStanding:20,
  followers:5, followerGold:20, skillStart:6, venture:70
};

/* Page helper. RP.plans(id) lists every pair of routes from freedom to rank 3
   that one life can finish, quickest first, with the years, the money spent on
   costs and property, and the prestige paid. */
function install(rates) {
  const RP = window.RP = {}, B = FBDATA.balance;
  RP.bound = function (path) {
    const ways = path.freedom && path.freedom.routes || {}, zero = path.steps[0] && path.steps[0].routes || {};
    let best = B.freedomCost / rates.boundGold;
    Object.keys(ways).forEach(function (id) {
      const base = FBDATA.freedomRoutes.filter(function (row) { return row.route === id; })[0];
      const terms = Object.assign({}, base.terms, ways[id].terms), trust = (terms.minStanding || 0) / rates.standing;
      if (id === 'earned_service') best = Math.min(best, terms.serviceDays / 360 + trust);
      if (id === 'masters_gift') best = Math.min(best, trust + 1);
      if (id === 'freed_client') best = Math.min(best, Math.max(terms.priceFactor * B.freedomCost / rates.boundGold, trust));
    });
    Object.keys(zero).forEach(function (id) {
      const need = zero[id].requires;
      if (need && !need.battles) best = Math.min(best,
        Math.max(need.years || 0, (need.patron ? need.patron.standing : 0) / rates.standing));
    });
    return best;
  };
  RP.life = function (path, pair, role, bound) {
    const herd = {}, rise = [];
    let gold = 10, prestige = 0, plots = 0, ventures = 0, men = 0, spent = 0, honor = 0;
    function pay(amount) { gold -= amount; spent += amount; }
    for (let year = 0; year <= 60; year++) {
      if (year) {
        gold += rates.gold[role] + plots * B.landPlotYield * 4 + ventures * 10 - men * B.followerUpkeep * 4;
        prestige += rates.prestige;
        Object.keys(herd).forEach(function (kind) {
          gold += herd[kind] * FBDATA.herdKinds[kind].yield * 4;
          if (herd[kind] > 1) herd[kind] *= 1 + FBDATA.herdKinds[kind].breed * 0.7;
        });
      }
      let hired = false;
      while (rise.length < 2) {
        const need = pair[rise.length].requires, cost = pair[rise.length].cost, kind = need.herds && need.herds.kind || 'sheep';
        while (need.herds && (herd[kind] || 0) < need.herds.count && gold >= FBDATA.herdKinds[kind].price) {
          pay(FBDATA.herdKinds[kind].price);
          herd[kind] = (herd[kind] || 0) + 1;
        }
        while (plots < (need.plots || 0) && gold >= B.landPlotCost) { pay(B.landPlotCost); plots++; }
        while (need.enterprises && ventures < need.enterprises.count && gold >= rates.venture) { pay(rates.venture); ventures++; }
        if (need.followers && men < need.followers.count && !hired && gold >= rates.followerGold) {
          pay(rates.followerGold);
          men = Math.min(men + rates.followers, need.followers.count);
          hired = true;
        }
        const animals = need.herds && need.herds.kind ? herd[kind] || 0
          : Object.keys(herd).reduce(function (sum, id) { return sum + herd[id]; }, 0);
        const rate = role === 'arms' ? rates.soldierStanding
          : need.patron && need.patron.role === 'priest' ? rates.priestStanding : rates.standing;
        const trust = rise.length ? rise[0] * rate + (year - rise[0]) * rates.notableStanding : year * rate;
        if (year < Math.max(need.years || 0, bound) || plots < (need.plots || 0) ||
            need.enterprises && ventures < need.enterprises.count || need.followers && men < need.followers.count ||
            need.herds && animals < need.herds.count || (need.battles || 0) * rates.battleYears > year + 0.01 ||
            Math.max(need.standing || 0, need.patron ? need.patron.standing : 0) > trust ||
            Math.max(need.learning || 0, need.martial || 0) - rates.skillStart > year ||
            gold < Math.max(need.wealth || 0, cost.gold) || prestige < Math.max(need.prestige || 0, cost.prestige)) break;
        pay(cost.gold);
        prestige -= cost.prestige;
        honor += cost.prestige;
        rise.push(year);
      }
      if (rise.length === 2) return { rise:rise, gold:Math.round(spent), prestige:honor };
    }
    return null;
  };
  RP.plans = function (id) {
    const path = FBDATA.risePaths[id], out = [];
    if (!path.steps || !path.steps[1] || !path.steps[2]) return out;
    // A bound soldier's years of service already count.
    const bound = RP.bound(path), serves = !!path.boundCareer;
    Object.keys(path.steps[1].routes).forEach(function (a) {
      Object.keys(path.steps[2].routes).forEach(function (b) {
        const pair = [path.steps[1].routes[a], path.steps[2].routes[b]];
        if (pair.some(function (row) {
          return row.rule || row.requires.laterGeneration || row.requires.office || row.requires.religiousRank;
        })) return;
        Object.keys(rates.gold).forEach(function (role) {
          if (serves && role !== 'arms' || pair.some(function (row) {
            return row.requires.roles && row.requires.roles.indexOf(role) < 0 || row.requires.battles && role !== 'arms';
          })) return;
          const life = RP.life(path, pair, role, serves ? bound : 0);
          const man = role === 'arms' || role === 'clergy' || pair.some(function (row) { return row.requires.sex === 'm'; });
          const woman = pair.some(function (row) { return row.requires.sex === 'f'; });
          if (life && !(man && woman)) out.push(Object.assign(life, { first:a, second:b, role:role,
            sex:man ? 'm' : woman ? 'f' : null, years:Math.round((life.rise[1] + (serves ? 0 : bound)) * 10) / 10 }));
        });
      });
    });
    return out.sort(function (a, b) { return a.years - b.years || a.gold - b.gold; });
  };
}

/* Page helper. Puts the household into another home and gives it exactly what
   one route asks for. */
function installStage() {
  const s = FB.state, p = s.player, RP = window.RP;
  FB.game.setPaused(true);
  FB.game.auto.all = false;
  RP.me = function () { return FB.state.chars[FB.state.player.charId]; };
  RP.live = function (county, culture, religion, sex, career) {
    const s = FB.state, p = s.player;
    Object.assign(RP.me(), { culture:culture, religion:religion, sex:sex, born:s.date.year - 45, health:8 });
    // Some paths belong to one kind of work.
    FB.careerOf(s, RP.me()).profession = p.profession = career;
    s.eventQueue = [];
    ['lord', 'steward', 'priest', 'notable'].forEach(function (role) { delete s.roles[role]; });
    Object.assign(p, { home:county, provinceId:county, homeSettlement:0, settlement:0, liege:null, travel:null, war:null,
      cooldowns:{}, holdings:[], landPlots:[], landPlotMigration:1, enterprises:[] });
    ['riseHerds', 'riseFollowers', 'riseBattles', 'riseReward'].forEach(function (key) { delete p[key]; });
  };
  RP.career = function (role, sex) {
    const s = FB.state;
    return Object.keys(FBDATA.careers).filter(function (id) {
      const career = FBDATA.careers[id];
      return career.role === role && !(career.maleOnly && sex === 'f') && (career.tierMin || 0) <= 1 &&
        FB.contentPeriodEnabled(s, career);
    })[0] || null;
  };
  RP.give = function (def, career) {
    const s = FB.state, p = s.player, me = RP.me(), need = def.requires;
    Object.assign(FB.careerOf(s, me), { profession:career, rank:'journeyman', chosen:true, experience:need.years || 0 });
    p.profession = career;
    p.riseBattles = { charId:me.id, won:need.battles || 0 };
    for (let i = p.landPlots.length; i < (need.plots || 0); i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    if (need.enterprises) for (let i = p.enterprises.length; i < need.enterprises.count; i++) p.enterprises.push({ uid:i + 1,
      type:need.enterprises.types ? need.enterprises.types[0] : 'field_strip', provinceId:p.provinceId, settlement:0, level:0, workers:[] });
    if (need.herds) {
      const kind = need.herds.kind || 'sheep', tally = FB.riseHerds.tally(s);
      FB.riseHerds.add(s, kind, need.herds.count - (need.herds.kind ? tally.kinds[kind] || 0 : tally.total));
    }
    if (need.followers) {
      delete p.riseFollowers;
      FB.riseFollowers.apply(s, { count:need.followers.count,
        loyalty:(need.followers.loyalty || 50) - FBDATA.balance.followerStart });
    }
    [['lea', need.learning], ['mar', need.martial]].forEach(function (row) {
      if (row[1]) me.skills[row[0]] = (me.skills[row[0]] || 0) + Math.ceil(row[1] - FB.skillOf(me, row[0]));
    });
    if (need.patron) {
      const who = { kind:'character', id:FB.getRole(s, need.patron.role, true).id };
      FB.adjustStanding(s, who, need.patron.standing - FB.standingOf(s, who), 'test:rise_pace');
    }
    if (need.standing) {
      const realm = { kind:'realm', id:FB.station.rulerRealm(s) };
      FB.adjustStanding(s, realm, need.standing - FB.standingOf(s, realm), 'test:rise_pace');
    }
    Object.assign(p, { gold:Math.max(need.wealth || 0, def.cost.gold), prestige:Math.max(need.prestige || 0, def.cost.prestige),
      piety:def.cost.piety });
  };
  // What one claim paid, or the reason it was refused.
  RP.claim = function (route) {
    const s = FB.state, p = s.player, before = [p.gold, p.prestige], rank = p.tier;
    const quote = FB.rankElevationStatus(s, null, { route:'standing', riseRoute:route });
    if (!quote.ready || quote.riseRoute !== route) return quote.reason || quote.riseRoute;
    const done = FB.claimRankElevation(s, FB.rankElevationContext(s, quote), { combinedResult:true });
    FB.ui.closeModal();
    return done && p.tier === rank + 1 ? { gold:before[0] - p.gold, prestige:before[1] - p.prestige } : 'not claimed';
  };
  delete p.flags.tutorial;
}

const FAST = /^(norse|steppe|byzantine)(_|$)/;
const GUARD = /^guard_soldier/;
// The Western ladder and its neighbors ask for an heir on the way.
const WESTERN = ['western', 'english_after_conquest', 'anglo_saxon', 'gaelic'];

test('only slave-soldiers reach rank 3 sooner than a long working life, and the Western way still needs heirs',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await prepareGameContent(page);
    await page.evaluate(install, RATES);
    const rows = await page.evaluate(function () {
      return Object.keys(FBDATA.risePaths).map(function (id) {
        const plans = RP.plans(id), path = FBDATA.risePaths[id];
        return { id:id, bound:path.steps ? Math.round(RP.bound(path) * 10) / 10 : null, best:plans[0] || null,
          woman:plans.filter(function (plan) { return plan.sex !== 'm'; })[0] || null };
      });
    });
    function told(plan) {
      return plan ? [plan.years, plan.first + '+' + plan.second, plan.role, plan.gold + 'g', plan.prestige + 'p'].join(' ') : 'needs an heir';
    }
    console.log('RISE-PACE ' + JSON.stringify(rows.map(function (row) {
      return [row.id, row.bound, told(row.best), told(row.woman)];
    })));
    const quick = rows.filter(function (row) { return row.best; });
    const outside = function (list, least, most) {
      return list.filter(function (row) { return row.best.years < least || row.best.years > most; })
        .map(function (row) { return row.id + ' ' + row.best.years; });
    };
    expect(outside(quick.filter(function (row) { return GUARD.test(row.id); }), 12, 20)).toEqual([]);
    expect(outside(quick.filter(function (row) { return FAST.test(row.id); }), 16.5, 30)).toEqual([]);
    expect(outside(quick.filter(function (row) { return !GUARD.test(row.id); }), 16.5, 60)).toEqual([]);
    expect(rows.filter(function (row) { return (FAST.test(row.id) || GUARD.test(row.id)) && !row.best; })).toEqual([]);
    expect(rows.filter(function (row) { return FAST.test(row.id) && !row.woman; })).toEqual([]);
    expect(rows.filter(function (row) { return WESTERN.includes(row.id) && row.best; })).toEqual([]);
  });

/* The quickest way of each path that a people of the start can follow under its
   own ruler. The household holds exactly what the routes ask for. */
for (const row of [
  { start:'568', paths:['byzantine_late_roman', 'norse_early_halls', 'steppe_river_herders'] },
  { start:'867', paths:['byzantine', 'norse_old_custom', 'slavic_old_custom', 'steppe_magyar_camp'] },
  { start:'1204', paths:['norse_kings_men', 'rus_boyar_service', 'slavic_estates_towns', 'steppe_turkic_camp'] }
]) test('the quickest way of each path at ' + row.start + ' takes a commoner to rank 3 for the listed price',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, row.start);
    await page.evaluate(install, RATES);
    await page.evaluate(installStage);
    const result = await page.evaluate(function () {
      const out = { done:{}, failed:[], unruled:[] }, saved = FB.save.serialize();
      const homes = {};
      Object.keys(FB.world.byId).forEach(function (county) {
        const at = FB.world.byId[county], s = FB.state;
        if (at.wasteland || !(s.holder[county] || s.owner[county])) return;
        const path = FB.risePaths.idFor(s, { culture:at.culture, religion:at.religion });
        if (path) (homes[path] = homes[path] || []).push(county);
      });
      // Whether this home's ruler opens both routes of a plan.
      function suits(path, county, plan, sex, career) {
        const at = FB.world.byId[county];
        RP.live(county, at.culture, at.religion, sex, career);
        return [plan.first, plan.second].every(function (id, i) {
          FB.setPlayerTier(FB.state, i + 1);
          const step = FB.risePaths.routes(FB.state);
          return step && step.pathId === path && step.routes.some(function (item) { return item.id === id && item.open; });
        });
      }
      Object.keys(homes).forEach(function (path) {
        const refused = [];
        let journey = null;
        RP.plans(path).slice(0, 24).some(function (plan) {
          const sex = plan.sex || 'f', career = RP.career(plan.role, sex);
          if (!career) return false;
          return homes[path].slice(0, 12).some(function (county) {
            if (!suits(path, county, plan, sex, career)) return false;
            const s = FB.state, steps = FBDATA.risePaths[path].steps;
            FB.setPlayerTier(s, 1);
            s.dev[county] = Math.max(8, s.dev[county] || 0);
            FB.rememberSettlementSites(s, county);
            const paid = [plan.first, plan.second].map(function (id, i) {
              RP.give(steps[i + 1].routes[id], career);
              return RP.claim(id);
            });
            const listed = [plan.first, plan.second].every(function (id, i) {
              const cost = steps[i + 1].routes[id].cost;
              return paid[i].gold === cost.gold && paid[i].prestige === cost.prestige;
            });
            if (listed && s.player.tier === 3) journey = [plan.first, plan.second, career, sex, plan.years,
              FB.risePaths.landless(s) || 'settlement'].join(' ');
            else refused.push([county, plan.first, plan.second, JSON.stringify(paid)].join(' '));
            // A granted settlement must not reach the next household.
            if (FB.directSettlements(s).length) {
              FB.save.restore(JSON.parse(saved));
              FB.game.setPaused(true);
            }
            return true;
          }) && !!journey;
        });
        if (journey) out.done[path] = journey;
        else if (refused.length) out.failed.push(path + ': ' + refused[0]);
        else out.unruled.push(path);
      });
      return out;
    });
    console.log('RISE-JOURNEYS ' + row.start + ' ' + JSON.stringify(result));
    expect(result.failed).toEqual([]);
    expect(Object.keys(result.done)).toEqual(expect.arrayContaining(row.paths));
  });

test('sworn followers are few and cost far more than hired troops', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEPACE-867-farmer-ribe-m-Toki-established' });
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, B = FBDATA.balance, out = {};
    FB.game.setPaused(true);
    out.large = Object.keys(FBDATA.risePaths).filter(function (id) {
      const band = FBDATA.risePaths[id].followers;
      return band && (band.war > 30 || band.war * 4 > B.baronyRetinue);
    });
    out.dearest = Math.max.apply(null, Object.keys(FBDATA.unitClasses).map(function (id) {
      return FBDATA.unitClasses[id].upkeepPer100 || 0;
    }));
    out.follower = B.followerUpkeep * 100;
    FB.setPlayerTier(s, 2);
    const before = [FB.positionBonus(s, 'retinue'), FB.reliableGoldIncome(s)];
    FB.riseFollowers.apply(s, { count:20, loyalty:30 });
    out.terms = FBDATA.risePaths[FB.risePaths.idFor(s, s.chars[p.charId])].followers;
    out.men = FB.positionBonus(s, 'retinue') - before[0];
    out.upkeep = Math.round((before[1] - FB.reliableGoldIncome(s)) * 100) / 100;
    return out;
  });
  expect(result.large).toEqual([]);
  // Each man eats all year, at war or not. Troops are paid by the hundred.
  expect(result.follower).toBeGreaterThan(result.dearest * 5);
  expect(result.men).toBe(result.terms.war);
  expect(result.men).toBeLessThan(20);
  // Their food follows local prices.
  expect(result.upkeep).toBeGreaterThan(20 * result.dearest * 5 / 100);
});

test('an emir of the guard leads men in one life, but no land, lordship or rank passes to his heir for free',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'1204',
      code:'RISEGUARD-1204-guard_recruit_1204-fustat-m-Aytakin-standard-0-turkic.tengri' });
    await page.evaluate(install, RATES);
    await page.evaluate(installStage);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = RP.me(), out = {};
      s.eventQueue = [];
      Object.assign(me, { religion:'sunni', born:s.date.year - 32, health:8 });
      FB.setPlayerTier(s, 1);
      FB.setPlayerTier(s, 2);
      const path = out.path = FB.risePaths.idFor(s, me), steps = FBDATA.risePaths[path].steps;
      // An officer who has fought and saved his lord still gets no army to win land with.
      Object.assign(p.flags, { seen_battle:1, lords_favor:1 });
      out.officer = [FB.militaryCommandStatus(s).visible, FB.risePaths.climb(s).routes.map(function (row) { return row.kind; })
        .filter(function (kind) { return kind !== 'standing'; })];
      RP.give(steps[2].routes.comrades, 'soldier');
      out.claim = RP.claim('comrades');
      out.strong = [p.tier, FB.risePaths.landless(s), FB.riseFollowers.warMen(s) > 0, FB.station.has(p, 'mayCommand', s)];
      const charter = FB.settlementFoundingEligibility(s, p.provinceId), county = FB.risePaths.climb(s).routes;
      out.land = [FB.directSettlements(s).length, !!(charter && charter.ready), county.map(function (row) { return row.id + ':' + row.met; })];
      out.price = FB.rankElevationCost(s, 3, 4).gold > 0;
      const heir = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 18, culture:me.culture, religion:me.religion,
        fatherId:me.id, dyn:me.dyn, traitsN:0, traits:[], station:1 });
      heir.health = 8;
      me.childrenIds.push(heir.id);
      FB.touchFamily();
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      out.heir = [!!FB.game.succeedTo(heir.id), p.tier, !!p.riseReward, /^guard_soldier/.test(FB.risePaths.idFor(s, heir) || ''),
        FB.directSettlements(s).length];
      return out;
    });
    expect(result.path).toBe('guard_soldier_muslim');
    expect(result.officer).toEqual([false, []]);
    expect(result.claim).toEqual({ gold:expect.any(Number), prestige:expect.any(Number) });
    expect(result.strong).toEqual([3, 'followers', true, true]);
    expect(result.land).toEqual([0, false, ['county:false']]);
    expect(result.price).toBe(true);
    expect(result.heir).toEqual([true, 1, false, false, 0]);
  });

test('a long war brings a soldier fights every few years, so rank 3 by war also asks for years or a great name',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEWAR-867-farmer-ribe-m-Toki-established' });
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], atWar = FB.isRealmAtWar, out = { years:60, fights:0 };
      FB.game.setPaused(true);
      out.hasty = [];
      Object.keys(FBDATA.risePaths).forEach(function (id) {
        const step = (FBDATA.risePaths[id].steps || {})[2];
        Object.keys(step ? step.routes : {}).forEach(function (route) {
          const def = step.routes[route], need = def.requires;
          if (need && need.battles && !need.laterGeneration && !(need.years >= 6) && !(def.cost.prestige >= 150)) out.hasty.push(id + ' ' + route);
        });
      });
      // Six separate decades of war, one event draw for each usual event day. No event is answered.
      me.born = s.date.year - 30;
      Object.assign(FB.careerOf(s, me), { profession:'soldier', rank:'journeyman', chosen:true, experience:6 });
      p.profession = 'soldier';
      p.flags.seen_battle = 1;
      FB.isRealmAtWar = function () { return true; };
      try {
        for (let draw = 0; draw < 6 * 52; draw++) {
          if (draw % 52 === 0) Object.assign(p, { cooldowns:{}, fired:{} });
          s.turn += 69;
          s.eventQueue = [];
          s.slotDays = [s.date.day];
          const item = FB.pickDailyEvents(s)[0], ev = item && FB.eventById(item.id);
          if (!ev) continue;
          p.cooldowns[ev.id] = s.turn;
          if (ev.once) p.fired[ev.id] = 1;
          if (ev.wartime && ev.options.some(function (row) { return row.chance === 'battle' || row.chance === 'war_battle'; })) out.fights++;
        }
      } finally { FB.isRealmAtWar = atWar; }
      out.odds = FB.namedChance(s, 'battle', FB.eventContextFor(s, FB.eventById('first_battle'), {}));
      return out;
    });
    console.log('RISE-WAR ' + JSON.stringify(result));
    expect(result.hasty).toEqual([]);
    // Wars come and go, so the review rate is slower than a war without end.
    expect(result.fights * result.odds / result.years).toBeGreaterThan(1 / RATES.battleYears);
  });
