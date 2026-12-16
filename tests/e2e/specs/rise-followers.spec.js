'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/government_warband.js',
  'index.html', 'js/rise_followers.js', 'js/rise_paths.js', 'js/progression.js', 'js/station.js', 'js/main.js',
  'js/events.js', 'js/actions.js', 'js/armies.js', 'js/economy.js', 'js/world.js', 'js/day_phases.js', 'js/market.js',
  'js/mods.js', 'js/schema.js', 'js/save.js', 'js/ui_misc.js', 'js/ui_panels.js', 'js/ui_modals.js',
  'data/actions.js', 'data/map_data.js', 'data/eras.js', 'data/events_rise_followers.js', 'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-followers-' + name + '.json'), 'utf8');
}

/* A household on one of two mod paths: the hall path of the frankish culture or
   the camp path of the norse culture. Heirs share it. The head leads with
   skill 6, which neither raises nor lowers loyalty. */
async function startHousehold(page, testInfo) {
  await openGameWithMods(page, testInfo, [fixtureText('hall'), fixtureText('camp')]);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const original = FB.save.serialize(), odds = FB.namedChance;
    const RF = window.RF = { original:original };
    RF.skill = function (c, value) {
      ['mar', 'dip'].forEach(function (key) { c.skills[key] = (c.skills[key] || 0) + value - FB.skillOf(c, key); });
    };
    RF.begin = function (pathId, tier, count, loyalty) {
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      me.born = s.date.year - 45;
      RF.culture = me.culture;
      if (pathId) me.culture = { hall_followers:'frankish', camp_followers:'norse' }[pathId];
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:1000, prestige:500, piety:500, travel:null, liege:null, war:null,
        retainers:[], cooldowns:{}, lineDepth:1, freeholderGeneration:0, gentryGeneration:0 });
      me.station = tier;
      if (tier) delete me.unfree; else me.unfree = true;
      RF.skill(me, 6);
      if (count) RF.band(count, loyalty);
      return s;
    };
    RF.band = function (count, loyalty, gifts) {
      const p = FB.state.player;
      delete p.riseFollowers;
      FB.riseFollowers.apply(FB.state, { count:count, loyalty:loyalty - FBDATA.balance.followerStart, gifts:gifts || 0 });
    };
    RF.heir = function (age, skill) {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = FB.makeCharacter(s, { name:age < 16 ? 'Young' : 'Adult', sex:'m', born:s.date.year - age, culture:me.culture,
        religion:me.religion, motherId:me.id, dyn:me.dyn, traitsN:0, station:s.player.tier });
      c.health = 8;
      me.childrenIds.push(c.id);
      FB.touchFamily();
      RF.skill(c, skill);
      return c;
    };
    RF.now = function () {
      const tally = FB.riseFollowers.tally(FB.state);
      return [tally.count, tally.loyalty];
    };
    // The real season step, without passing the days before it.
    RF.season = function () {
      const s = FB.state;
      FB.dayPhases.list().filter(function (phase) { return phase.id === 'play.retainers'; })[0].run(s, s.player);
      return RF.now();
    };
    RF.told = function (key) {
      return FB.state.log.filter(function (entry) { return entry.msg && entry.msg.key === 'news.followers.' + key; }).length;
    };
    RF.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
    // Answer an event with a certain result where it has a chance.
    RF.answer = function (id, index, chance) {
      const s = FB.state, ev = FB.eventById(id);
      FB.namedChance = function () { return chance; };
      try {
        return !!FB.resolveEventOption(s, ev, ev.options[index], FB.eventContext(s, { protagonistId:s.player.charId }));
      } finally { FB.namedChance = odds; }
    };
    RF.shown = function () {
      return ['feast_followers', 'gift_followers', 'host_followers_kin', 'camp_call'].filter(function (id) {
        return FB.instantStatus(FB.state, id).shown;
      }).concat(['lead_followers', 'camp_watch'].filter(function (id) { return FB.focusStatus(FB.state, id).shown; }));
    };
    /* Hand the house over and report what was promised and what came. */
    RF.pass = function (heir) {
      const s = FB.state, p = s.player;
      FB.game.die('A staged death.');
      const promised = RF.quietly(function () {
        return { outlook:FB.riseFollowers.outlook(s, heir), rank:FB.heirOutlook(s, heir) };
      });
      FB.ui.closeModal();
      const done = FB.game.succeedTo(heir.id), lost = p.riseFollowers && p.riseFollowers.lost;
      return { done:done, pure:promised.pure, share:promised.value.outlook.share, why:promised.value.rank.why,
        kept:promised.value.rank.tier === p.tier && promised.value.outlook.staying === RF.now()[0],
        tier:p.tier, count:RF.now()[0], lost:lost ? lost.count : 0 };
    };
  });
}

test('only free households of a path with followers have them, and older saves load without a record',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {}, F = FB.riseFollowers;
      out.oldSave = RF.original.indexOf('riseFollowers');
      let s = RF.begin(null, 2);
      out.noPath = [F.terms(s), RF.shown(), F.meets(s, { min:0 }), RF.season(), 'riseFollowers' in s.player];
      F.apply(s, { count:5, loyalty:5 });
      F.fight(s, true);
      out.refused = 'riseFollowers' in s.player;
      s = RF.begin('hall_followers', 0);
      out.bound = [F.terms(s), RF.shown()];
      s = RF.begin('hall_followers', 1);
      out.hall = [F.terms(s).cap, RF.shown(), RF.quietly(function () { RF.shown(); F.seasonCost(s); F.warMen(s); }).pure,
        'riseFollowers' in s.player];
      RF.band(3, 50);
      out.hallBand = RF.shown();
      s = RF.begin('camp_followers', 1, 3, 50);
      out.camp = [F.terms(s).cap, RF.shown()];
      // The record comes back from a save unchanged.
      const kept = JSON.stringify(s.player.riseFollowers);
      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.saved = JSON.stringify(FB.state.player.riseFollowers) === kept;
      // Damaged records count as no followers.
      out.damaged = [null, 'many', [], { count:-2, loyalty:5 }, { count:3 }, { count:2.5, loyalty:50 }].map(function (bad) {
        s = RF.begin('hall_followers', 1);
        s.player.riseFollowers = bad;
        return RF.season().join() + ('riseFollowers' in s.player);
      });
      // A household that leaves the path keeps its rank and loses followers slowly.
      s = RF.begin('hall_followers', 2, 10, 60);
      s.chars[s.player.charId].culture = RF.culture;
      const gold = s.player.gold;
      out.left = [RF.season(), RF.season(), RF.told('no_place'), s.player.tier, s.player.gold === gold, F.warMen(s)];
      return out;
    });
    const deeds = ['feast_followers', 'host_followers_kin'];
    expect(result.oldSave).toBe(-1);
    expect(result.noPath).toEqual([null, [], false, [0, 0], false]);
    expect(result.refused).toBe(false);
    expect(result.bound).toEqual([null, []]);
    expect(result.hall).toEqual([12, deeds.concat('camp_call'), true, false]);
    expect(result.hallBand).toEqual(['feast_followers', 'gift_followers', 'host_followers_kin', 'camp_call',
      'lead_followers', 'camp_watch']);
    expect(result.camp).toEqual([40, result.hallBand]);
    expect(result.saved).toBe(true);
    expect(result.damaged).toEqual(Array(6).fill('0,0false'));
    expect(result.left).toEqual([[7, 60], [5, 60], 2, 2, true, 0]);
  });

test('follower deeds and focuses say whose custom they are and what followers do for the rank held',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {};
      function context(pathId, tier, count) {
        const s = RF.begin(pathId, tier, count, 50);
        const read = RF.quietly(function () { return FB.ui.followersContext(s); });
        if (!read.pure) throw new Error('Reading the context changed the campaign.');
        return read.value;
      }
      out.none = context(null, 1);
      out.bound = context('hall_followers', 0);
      out.farmer = context('hall_followers', 1);
      out.guest = context('hall_followers', 2);
      out.rider = context('camp_followers', 1);
      // A path that asks for a faith names it, and a step may wait for an heir.
      const hall = FBDATA.risePaths.hall_followers, me = FB.state.chars[FB.state.player.charId];
      hall.selector.faiths = [me.religion];
      hall.steps[1].routes.table.requires.laterGeneration = true;
      out.faithful = context('hall_followers', 1);
      delete hall.selector.faiths;
      delete hall.steps[1].routes.table.requires.laterGeneration;
      // On screen the line stays while a deed waits for its next use.
      const s = RF.begin('hall_followers', 1, 3, 50);
      s.player.cooldowns.host_followers_kin = s.turn;
      out.waiting = FB.instantStatus(s, 'host_followers_kin').can;
      FB.ui.revealDeedAction('host_followers_kin');
      out.text = FB.ui.followersContext(s);
      out.shown = ['host_followers_kin', 'feast_followers', 'mediate'].map(function (id) {
        const details = document.getElementById('deed-details-' + id);
        const line = details && details.querySelector('[data-followers-context]');
        return details ? line ? line.textContent : 'no line' : 'not listed';
      });
      const focus = document.querySelector('[data-focus-id="lead_followers"]');
      const note = focus && focus.parentNode.querySelector('[data-followers-context]');
      out.focus = note && note.textContent;
      out.alms = FB.instantStatus(s, 'give_alms').action.desc(s);
      return out;
    });
    expect(result.none).toBe('');
    expect(result.bound).toBe('');
    expect(result.farmer).toMatch(/^By .+ custom, a free household may keep sworn followers\. /);
    expect(result.farmer).toMatch(/rise from Hall farm\w+ to Hall guest\. A way that relies on them needs at least 5 followers\.$/);
    expect(result.guest).toMatch(/rise from Hall guest to Hall l\w+\. A way that relies on them needs at least 8 followers\./);
    expect(result.guest).toMatch(/Your heir stays Hall guest only if at least 4 followers stay\.$/);
    expect(result.rider).not.toContain('rise from');
    expect(result.rider).toContain('Up to 20 of them go to war with your household.');
    expect(result.faithful).toMatch(/a free household of your faith \(.+\) may keep sworn followers\./);
    expect(result.faithful).toContain('Only an heir of a later generation can take that step.');
    expect(result.waiting).toBe(false);
    expect(result.shown).toEqual([result.text, result.text, 'no line']);
    expect(result.focus).toBe(result.text);
    // The price is in the costs, so the words do not repeat it.
    expect(result.alms).toMatch(/^Bread and coin for the poor at the .+ gate\.$/);
  });

test('feasts, guests, gifts, battles and raids win followers up to the limit of the path',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {}, passDay = FB.game.passDay;
      let days = 0, s = RF.begin('hall_followers', 2), p = s.player;
      FB.game.passDay = function () { days++; };
      function deed(id) {
        const shown = RF.quietly(function () {
          return FB.instantStatus(s, id).action.preview(s).effects.map(function (row) { return row.type + ' ' + row.amount; });
        });
        const gold = p.gold;
        FB.runInstant(s, id);
        return [shown.value.join(), shown.pure, RF.now(), p.gold - gold, FB.instantStatus(s, id).can];
      }
      out.feast = deed('feast_followers');
      out.kin = deed('host_followers_kin');
      out.gifts = deed('gift_followers');
      out.remembered = p.riseFollowers.gifts;
      out.days = days;
      RF.band(11, 60);
      p.cooldowns = {};
      out.full = deed('host_followers_kin');
      FB.game.passDay = passDay;

      // A won battle brings people once a day. A lost one costs loyalty only.
      const enemy = Object.keys(s.realms).sort().find(function (rid) { return rid !== 'player' && s.realms[rid].capital; });
      RF.band(4, 60);
      p.war = { enemy:enemy, target:s.realms[enemy].capital, wins:0, losses:0, seasons:0 };
      function battle(outcome) { FB.recordPlayerBattle(s, { outcome:outcome }); return RF.now(); }
      out.battles = [battle('win'), battle('win'), battle('loss')];
      s.turn++;
      out.defeat = [battle('loss'), RF.told('defeat')];
      // Only a king's warriors fall with the host and wait for gifts.
      RF.band(10, 60);
      s.turn += 400;
      FB.recordPlayerBattle(s, { outcome:'win', playerBefore:100, playerAfter:10 });
      out.household = [RF.now(), RF.told('fallen'), FB.riseFollowers.seasonChange(s, true), 'gifted' in p.riseFollowers,
        FB.kingsWarband.view(s), ['household', 'king', 'any'].map(function (of) { return FB.riseFollowers.meets(s, { min:1, of:of }); })];
      p.war = null;

      // The result of a raid is staged. The raid itself is the shared one.
      const muster = FB.raidMuster, spoils = FB.calculateRaidSpoils, target = Object.keys(FB.world.adj[p.provinceId])[0];
      function raid(success) {
        RF.band(4, 60);
        s.turn++;
        FB.raidMuster = function () { return 100; };
        FB.calculateRaidSpoils = function () {
          return { targetPid:target, originPid:p.provinceId, strategy:'sack', success:success, route:[], marchSkirmishes:[],
            raiderMen:100, survivingMen:100, garrisonMen:10, gold:0, prestige:0, goods:{}, popLoss:0, captives:0,
            ruinedBuildings:[], devLoss:false, casualties:0, wounded:false };
        };
        try { FB.executeRaid(s, target, 'sack', p.charId, 'settle'); }
        finally { FB.raidMuster = muster; FB.calculateRaidSpoils = spoils; }
        return RF.now();
      }
      out.raids = [raid(true), raid(false)];
      // The first followers may come after a victory.
      delete p.riseFollowers;
      s.turn++;
      FB.riseFollowers.fight(s, false);
      out.none = 'riseFollowers' in p;
      FB.riseFollowers.fight(s, true);
      out.first = RF.now();
      return out;
    });
    expect(result.feast).toEqual(['followers 1,followerLoyalty 10', true, [1, 60], -10, false]);
    expect(result.kin).toEqual(['followers 3,followerLoyalty 2', true, [4, 62], -8, false]);
    expect(result.gifts).toEqual(['followerLoyalty 12', true, [4, 74], -20, false]);
    expect(result.remembered).toBe(10);
    expect(result.days).toBe(3);
    expect(result.full).toEqual(['followers 1,followerLoyalty 2', true, [12, 62], -8, false]);
    expect(result.battles).toEqual([[6, 66], [6, 66], [6, 66]]);
    expect(result.defeat).toEqual([[6, 58], 1]);
    expect(result.household).toEqual([[12, 66], 0, -2, false, null, [true, false, true]]);
    expect(result.raids).toEqual([[7, 66], [4, 52]]);
    expect(result.none).toBe(false);
    expect(result.first).toEqual([2, 56]);
  });

test('followers are fed each season, and leave a house that is poor, badly led or not trusted',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {}, F = FB.riseFollowers;
      let s = RF.begin('camp_followers', 2, 10, 60);
      out.campCost = F.seasonCost(s);
      s = RF.begin('hall_followers', 2, 5, 60);
      out.smallCost = F.seasonCost(s);
      RF.band(10, 60);
      out.cost = F.seasonCost(s);
      out.line = FB.incomeBreakdown(s).gold.lines.filter(function (row) { return row.label === 'Food and lodging for your followers'; })
        .map(function (row) { return row.amount; });
      out.fed = RF.season();
      out.paid = 1000 - s.player.gold;
      function season(skill, gold, count, loyalty) {
        s = RF.begin('hall_followers', 2, count, loyalty);
        RF.skill(s.chars[s.player.charId], skill);
        s.player.gold = gold;
        const promised = F.seasonChange(s, gold > 0);
        return [RF.season(), promised, RF.told('unpaid'), RF.told('left')];
      }
      out.wellLed = season(12, 100, 10, 60);
      out.badlyLed = season(0, 100, 10, 60);
      out.unpaid = season(6, 0, 10, 60);
      out.purse = s.player.gold;
      out.low = season(6, 100, 10, 20);
      out.empty = season(6, 0, 10, 10);
      out.last = season(6, 0, 1, 0);
      out.record = 'riseFollowers' in s.player;
      // Gifts are forgotten over the years.
      s = RF.begin('hall_followers', 2);
      RF.band(10, 60, 10);
      RF.season();
      out.gifts = s.player.riseFollowers.gifts;

      // A season of their company, day by day.
      out.focus = ['lead_followers', 'camp_watch'].map(function (id) {
        s = RF.begin('hall_followers', 2, 10, 50);
        FB.setFocus(s, id);
        for (let day = 0; day < 90; day++) FB.tickFocus(s);
        return [s.player.focus, Math.round(s.player.riseFollowers.loyalty * 100) / 100,
          FB.focusStatus(s, id).preview.notes.indexOf('Loyalty of your followers: ' + (id === 'camp_watch' ? 9 : 6) + ' per season') >= 0];
      });
      return out;
    });
    expect(result.cost).toBeGreaterThan(0);
    expect(result.cost).toBeCloseTo(result.smallCost * 2, 5);
    expect(result.cost).toBeCloseTo(result.campCost * 2, 5);
    expect(result.line).toEqual([-result.cost]);
    expect(result.fed).toEqual([10, 58]);
    expect(result.paid).toBeCloseTo(result.cost, 5);
    expect(result.wellLed).toEqual([[10, 61], 1, 0, 0]);
    expect(result.badlyLed).toEqual([[10, 55], -5, 0, 0]);
    expect(result.unpaid).toEqual([[10, 43], -17, 1, 0]);
    expect(result.purse).toBe(0);
    expect(result.low).toEqual([[8, 18], -2, 0, 1]);
    expect(result.empty).toEqual([[5, 0], -17, 1, 1]);
    expect(result.last).toEqual([[0, 0], -17, 1, 1]);
    expect(result.record).toBe(false);
    expect(result.gifts).toBe(8);
    expect(result.focus).toEqual([['lead_followers', 56, true], ['camp_watch', 59, true]]);
  });

test('followers go to war as household men up to the cap of the path', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    // Papal policy also changes the strength of household men. Leave it out here.
    FB.papacyRealmStrengthMultiplier = function () { return 1; };
    function muster(pathId, count) {
      const s = RF.begin(pathId, 2), men = FB.playerLevy(s);
      if (count) RF.band(count, 60);
      const rows = FB.playerCompositionBreakdown(s).entries.filter(function (row) { return row.kind === 'followers'; });
      return { men:FB.riseFollowers.warMen(s), rows:rows.map(function (row) { return row.amount; }),
        known:rows.every(function (row) { return !!FBDATA.unitClasses[row.unit]; }), more:FB.playerLevy(s) - men };
    }
    return [muster('hall_followers', 0), muster('hall_followers', 3), muster('hall_followers', 12), muster('camp_followers', 30)];
  });
  expect(result).toEqual([{ men:0, rows:[], known:true, more:0 }, { men:3, rows:[3], known:true, more:3 },
    { men:5, rows:[5], known:true, more:5 }, { men:20, rows:[20], known:true, more:20 }]);
});

test('a mod path can ask for followers and their loyalty at each step', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const s = RF.begin('hall_followers', 1), p = s.player, out = {};
    function quote() { return FB.rankElevationStatus(s, null, { route:'standing' }); }
    function read() { const status = quote(); return [status.ready, status.routes[0].missing]; }
    function claim(status) {
      const done = FB.claimRankElevation(s, FB.rankElevationContext(s, status));
      FB.ui.closeModal();
      return !!done;
    }
    out.none = read();
    RF.band(4, 60);
    out.few = read();
    RF.band(5, 39);
    out.doubting = read();
    out.refused = [claim(quote()), p.tier];
    RF.band(5, 40);
    out.ready = [read(), RF.quietly(quote).pure];
    // A quote taken before followers left no longer counts.
    const old = quote();
    RF.band(4, 40);
    out.stale = [claim(old), p.tier];
    RF.band(5, 40);
    out.gentle = [claim(quote()), p.tier, p.gold, RF.now()];
    out.second = read();
    RF.band(8, 30);
    out.lord = [claim(quote()), p.tier, p.riseReward && p.riseReward.id, p.gold, RF.now()];
    return out;
  });
  const text = function (count, loyalty) {
    return 'Followers: 5 (now ' + count + '), with loyalty 40 or more (now ' + loyalty + ')';
  };
  expect(result.none).toEqual([false, text(0, 0)]);
  expect(result.few).toEqual([false, text(4, 60)]);
  expect(result.doubting).toEqual([false, text(5, 39)]);
  expect(result.refused).toEqual([false, 1]);
  expect(result.ready).toEqual([[true, ''], true]);
  expect(result.stale).toEqual([false, 1]);
  expect(result.gentle).toEqual([true, 2, 990, [5, 40]]);
  expect(result.second).toEqual([false, 'Followers: 8 (now 5)']);
  expect(result.lord).toEqual([true, 3, 'followers', 970, [8, 30]]);
});

test('a change of religion in the household or at court moves loyalty by the shown amount and never empties it',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const F = FB.riseFollowers, out = {};
      function begin(loyalty) {
        const s = RF.begin('hall_followers', 2, 10, loyalty);
        s.player.prestige = s.player.piety = 5000;
        return s;
      }
      function look() { FB.game.afterEvents(); FB.ui.closeModal(); return RF.now(); }
      FB.conversionTargetEncountered = function () { return true; };
      out.household = [60, 18, 6].map(function (loyalty) {
        const s = begin(loyalty), shown = F.conversionLoss(s);
        const done = FB.applyConversion(s, 'faith', 'norse_pagan', 'household');
        return [done !== false, shown, look(), look(), RF.told('converted'), s.player.tier];
      });
      function court(loyalty, change) {
        const s = begin(loyalty), realm = FB.station.rulerRealm(s), before = look();
        change(s, s.realms[realm]);
        return [before[1], look(), look(), s.player.tier];
      }
      function leaves(s, realm) { realm.religion = 'norse_pagan'; }
      out.court = [60, 12].map(function (loyalty) { return court(loyalty, leaves); });
      out.told = RF.told('court_changed');
      // The court comes to share the religion of the household.
      out.shared = court(60, function (s, realm) {
        realm.religion = 'norse_pagan';
        FB.riseFollowers.notice(s);
        realm.religion = s.chars[s.player.charId].religion;
      });
      // Another ruler with another religion is not a change at the same court.
      out.moved = court(60, function (s) {
        s.player.riseFollowers.court = { realm:'another_realm', faith:'norse_pagan' };
      });
      return out;
    });
    expect(result.household).toEqual([[true, 15, [10, 45], [10, 45], 1, 2], [true, 8, [10, 10], [10, 10], 1, 2],
      [true, 0, [10, 6], [10, 6], 0, 2]]);
    expect(result.court).toEqual([[60, [10, 52], [10, 52], 2], [12, [10, 10], [10, 10], 2]]);
    expect(result.told).toBe(1);
    expect(result.shared).toEqual([60, [10, 60], [10, 60], 2]);
    expect(result.moved).toEqual([60, [10, 60], [10, 60], 2]);
  });

test('an heir keeps followers by skill, age, gifts and the loyalty left', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    function pass(tier, age, skill, loyalty, gifts) {
      RF.begin('hall_followers', tier);
      RF.band(12, loyalty, gifts);
      return RF.pass(RF.heir(age, skill));
    }
    return { able:pass(2, 25, 10, 60, 0), weak:pass(2, 25, 0, 60, 0), gifts:pass(2, 25, 0, 60, 20),
      distrusted:pass(2, 25, 10, 30, 0), youth:pass(2, 18, 10, 60, 0), child:pass(2, 8, 6, 60, 0),
      lord:pass(3, 25, 10, 60, 0), greatLord:pass(3, 25, 16, 70, 0) };
  });
  function row(share, tier, count, lost) {
    return { done:true, pure:true, kept:true, share:share, tier:tier, count:count, lost:lost,
      why:tier === 2 && share < 43 || tier === 1 ? 'followers_leave' : 'followers_stay' };
  }
  expect(result.able).toEqual(row(43, 2, 5, 0));
  expect(result.weak).toEqual(row(23, 1, 3, 0));
  expect(result.gifts).toEqual(row(43, 2, 5, 0));
  expect(result.distrusted).toEqual(row(13, 1, 2, 0));
  expect(result.youth).toEqual(Object.assign(row(33, 2, 4, 0), { why:'followers_stay' }));
  // Only an heir who is too young may ask them again later.
  expect(result.child).toEqual(row(5, 1, 1, 11));
  // Rank 3 of this path needs six followers.
  expect(result.lord).toEqual(Object.assign(row(43, 2, 5, 0), { why:'followers_leave' }));
  expect(result.greatLord).toEqual(row(65, 3, 8, 0));
});

test('an heir who comes of age gets one chance to win the old followers and the lost rank back',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {}, id = 'rise_followers_return';
      function asked() { return FB.state.eventQueue.filter(function (item) { return item.id === id; }).length; }
      function grow(tier, setup) {
        let s = RF.begin('hall_followers', tier);
        RF.band(12, 60);
        if (tier === 3) s.player.riseReward = { id:'followers', charId:s.player.charId, turn:s.turn };
        const young = RF.heir(8, 6), passed = RF.pass(young), counts = [asked()];
        s.eventQueue = [];
        young.born = s.date.year - 12;
        RF.season();
        counts.push(asked());
        // The memory of the lost followers is saved.
        FB.save.restore(JSON.parse(FB.save.serialize()));
        FB.game.setPaused(true);
        s = FB.state;
        s.chars[s.player.charId].born = s.date.year - 16;
        RF.season();
        counts.push(asked());
        RF.season();
        counts.push(asked());
        if (setup) setup(s);
        return [passed.tier, passed.lost, counts.join()];
      }
      function answer(tier, index, chance, setup) {
        const before = grow(tier, setup), p = FB.state.player, gold = p.gold;
        const done = RF.answer(id, index, chance), spent = gold - p.gold, count = RF.now()[0];
        const again = RF.answer(id, index, chance);
        FB.state.eventQueue = [];
        RF.season();
        return { before:before, done:done, again:again || asked() > 0, tier:p.tier, count:count, spent:spent,
          lost:!!(p.riseFollowers && p.riseFollowers.lost), told:[RF.told('returned'), RF.told('rank_back')],
          reward:p.riseReward ? p.riseReward.id : null };
      }
      out.gifts = answer(2, 0, 1);
      out.won = answer(2, 1, 1);
      out.failed = answer(2, 1, 0);
      out.released = answer(2, 2, 1);
      out.roseAlready = answer(2, 0, 1, function (s) { FB.setPlayerTier(s, 2); });
      out.lord = answer(3, 0, 1);
      return out;
    });
    const back = { before:[1, 11, '0,0,1,1'], done:true, again:false, tier:2, count:12, spent:30, lost:false,
      told:[1, 1], reward:null };
    const alone = Object.assign({}, back, { tier:1, count:1, spent:0, told:[0, 0] });
    expect(result.gifts).toEqual(back);
    expect(result.won).toEqual(Object.assign({}, back, { spent:0 }));
    expect(result.failed).toEqual(alone);
    expect(result.released).toEqual(alone);
    expect(result.roseAlready).toEqual(Object.assign({}, back, { told:[1, 0] }));
    expect(result.lord).toEqual(Object.assign({}, back, { before:[2, 11, '0,0,1,1'], tier:3, reward:'followers' }));
  });

test('mod events and Deeds can read and change followers', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const out = {}, skirmish = FB.eventById('camp_skirmish'), restless = FB.eventById('rise_followers_restless');
    function fires(ev) { return FB.checkTrigger(FB.state, ev.trigger, FB.eventContext(FB.state)); }
    out.fires = [[5, 50], [4, 50], [5, 49], [5, 39]].map(function (band) {
      RF.begin('camp_followers', 2, band[0], band[1]);
      return [fires(skirmish), fires(restless)];
    });
    let s = RF.begin('camp_followers', 2, 10, 60);
    // A fight in an event and the battle it stands for count once.
    out.won = [RF.answer('camp_skirmish', 0, 1), RF.now()];
    FB.riseFollowers.fight(s, true);
    out.once = RF.now();
    s.turn++;
    out.lost = [RF.answer('camp_skirmish', 0, 0), RF.now()];
    out.preview = FB.previewEventOption(s, skirmish, skirmish.options[1], {}).sections.reduce(function (rows, section) {
      return rows.concat(section.impacts);
    }, []).map(function (row) { return row.type + ' ' + row.amount; }).join();
    out.turned = [RF.answer('camp_skirmish', 1, 1), RF.now()];
    const prestige = s.player.prestige;
    FB.runInstant(s, 'camp_call');
    out.call = [RF.now(), s.player.prestige - prestige];
    RF.band(31, 60);
    out.enough = FB.instantStatus(s, 'camp_call').shown;
    return out;
  });
  expect(result.fires).toEqual([[true, false], [false, false], [false, false], [false, true]]);
  expect(result.won).toEqual([true, [12, 66]]);
  expect(result.once).toEqual([12, 66]);
  expect(result.lost).toEqual([true, [12, 58]]);
  expect(result.preview).toBe('followers -2,followerLoyalty -5');
  expect(result.turned).toEqual([true, [10, 53]]);
  expect(result.call).toEqual([[16, 57], -5]);
  expect(result.enough).toBe(false);
});

test('the household, heir and conversion screens show followers and what changes them',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const ids = await page.evaluate(function () {
      const s = RF.begin('hall_followers', 2, 10, 60);
      s.player.prestige = s.player.piety = 5000;
      const heir = RF.heir(25, 10);
      FB.ui.showTab('network', { history:false });
      FB.ui.refresh();
      return { heir:heir.id, cost:FB.money(FB.riseFollowers.seasonCost(s)) };
    });
    const summary = page.locator('[data-list-section="household"] .network-household-summary');
    await expect(summary.locator('.kv').filter({ hasText:'Sworn followers' })).toContainText('10 of 12');
    await expect(summary.locator('.kv').filter({ hasText:'Loyalty of your followers' })).toContainText('60 of 100');
    await expect(summary.locator('.kv').filter({ hasText:'food and lodging each season' })).toContainText(ids.cost);
    await expect(summary.locator('.kv').filter({ hasText:'Followers who go to war with you' })).toContainText('5');
    await expect(summary).toContainText('Loyalty changes by -2 each season while they are fed, and by -17 if they are not.');

    await page.evaluate(function () { FB.ui.showHeirPick(); });
    await expect(page.locator('[data-namedheir="' + ids.heir + '"]')).toContainText(
      'Rank as head: Hall guest. Enough followers will stay with Adult. Followers who would stay: 4 of 10. ' +
      'This rank needs 4. That is 43%: loyalty 60, change of head -25, skill +8, age 0, gifts 0.');

    await page.evaluate(function () {
      FB.ui.closeModal();
      FB.conversionTargetEncountered = function () { return true; };
      FB.ui.showConversionPicker('faith', 'household');
    });
    await page.locator('[data-conv-select="norse_pagan"]').click();
    await expect(page.locator('#gm-body')).toContainText('Your sworn followers lose 15 loyalty.');

    await page.evaluate(function () {
      FB.ui.closeModal();
      RF.begin(null, 2);
      FB.ui.showTab('network', { history:false });
      FB.ui.refresh();
    });
    await expect(summary).toHaveCount(1);
    await expect(summary).not.toContainText('ollowers');
  });

test('malformed follower data is refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (sources) {
    const before = JSON.stringify(FBDATA), sig = FB.mods.sig(), out = { accepted:[] };
    function review(name, edit) {
      const mod = JSON.parse(sources[name]);
      edit(mod);
      return FB.mods.validate(mod).join(' ');
    }
    out.valid = [review('hall', function () {}), review('camp', function () {})];
    function path(edit) {
      return function (mod) { const row = mod.risePaths.hall_followers; edit(row.followers, row); };
    }
    const changes = { hall:{
      noRoom:path(function (f) { f.cap = 0; }),
      tooMany:path(function (f) { f.cap = 201; }),
      warAboveCap:path(function (f) { f.war = 13; }),
      warMissing:path(function (f) { delete f.war; }),
      upkeepBelowZero:path(function (f) { f.upkeep = -1; }),
      stayOfCommoner:path(function (f) { f.stay = { 1:2 }; }),
      stayAboveCap:path(function (f) { f.stay[2] = 13; }),
      stayEmpty:path(function (f) { f.stay = {}; }),
      unknownField:path(function (f) { f.price = 5; }),
      routeAboveCap:path(function (f, row) { row.steps[1].routes.table.requires.followers.count = 13; }),
      routeWithoutCount:path(function (f, row) { delete row.steps[1].routes.table.requires.followers.count; }),
      routeLoyalty:path(function (f, row) { row.steps[1].routes.table.requires.followers.loyalty = 101; }),
      routeOfBound:path(function (f, row) { row.steps[0] = { routes:{ band:{ requires:{ followers:{ count:1 } },
        cost:{ gold:0, prestige:0, piety:0 } } } }; }),
      routeWithoutFollowers:path(function (f, row) { delete row.followers; })
    }, camp:{
      emptyTrigger:function (mod) { mod.events[0].trigger.followers = {}; },
      triggerLoyalty:function (mod) { mod.events[0].trigger.followers.loyaltyMin = 101; },
      triggerOf:function (mod) { mod.events[0].trigger.followers.of = 'queen'; },
      halfFollower:function (mod) { mod.events[0].options[1].effects.followers.count = 1.5; },
      unknownEffect:function (mod) { mod.events[0].options[0].success.effects.followers = { gold:1 }; },
      textBack:function (mod) { mod.events[0].options[0].failure.effects.followers = { back:'yes' }; },
      deedCondition:function (mod) { mod.deeds[0].visibility.followers = { most:3 }; },
      deedEffect:function (mod) { mod.deedRoutines.camp_call.effects.followers.loyalty = 101; },
      focusCondition:function (mod) { mod.focuses[0].visibility.followers = 2; },
      focusAmount:function (mod) { mod.focusRoutines.camp_watch[0].amount = 500; }
    } };
    Object.keys(changes).forEach(function (name) {
      Object.keys(changes[name]).forEach(function (id) { if (!review(name, changes[name][id])) out.accepted.push(id); });
    });
    out.same = before === JSON.stringify(FBDATA) && sig === FB.mods.sig();
    out.review = [FBDATA.techImpactReviews.features.sworn_followers.mode, FB.validateTechnologyData(true).filter(function (row) {
      return row.indexOf('sworn_followers') >= 0;
    })];
    return out;
  }, { hall:fixtureText('hall'), camp:fixtureText('camp') });
  expect(result).toEqual({ accepted:[], valid:['', ''], same:true, review:['none', []] });
});
