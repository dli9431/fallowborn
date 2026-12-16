'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/rise_paths.js', 'js/station.js', 'js/progression.js', 'js/actions.js', 'js/events.js',
  'js/lordships.js', 'js/governments.js', 'js/model.js', 'js/armies.js', 'js/wars.js', 'js/authority.js',
  'js/mods.js', 'js/schema.js', 'js/save.js', 'js/stories.js', 'js/story_track.js', 'js/ui_modals.js',
  'js/ui_panels.js', 'data/eras.js', 'data/story_instances.js', 'data/story_courts_476.js',
  'data/political_institutions.js', 'data/civic_profiles.js', 'data/assembly_polities.js',
  'data/mobile_confederations.js', 'data/ecclesiastical_profiles.js', 'data/aristocratic_courts.js',
  'data/bookmark_634_courts.js', 'data/economy.js', 'data/actions.js', 'data/technology.js',
  'data/events_paths.js', 'css/style.css'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-steps-' + name + '.json'), 'utf8');
}

/* Page helpers. A path is chosen by a household flag, so one campaign can
   compare a household with and without it. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const RS = window.RS = {};
    RS.follow = function (id) {
      const flags = FB.state.player.flags;
      ['hall_example', 'ordinary_example', 'court_example', 'proof_example'].forEach(function (key) { delete flags[key]; });
      if (id) flags[id] = 1;
    };
    RS.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      read();
      return before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter();
    };
    RS.plots = function (count) {
      const p = FB.state.player;
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    RS.standing = function (target, value) {
      FB.adjustStanding(FB.state, target, value - FB.standingOf(FB.state, target), 'test:rise_steps');
    };
    RS.person = function (id) { return { kind:'character', id:id }; };
    // Room for a second settlement in the household's county.
    RS.settle = function () {
      const s = FB.state, pid = s.player.provinceId;
      s.dev[pid] = 8;
      FB.rememberSettlementSites(s, pid);
    };
    RS.household = function (tier, gold, prestige, piety) {
      const p = FB.state.player;
      Object.assign(p, { tier:tier, gold:gold, prestige:prestige, piety:piety, travel:null, cooldowns:{} });
      p.lineDepth = Math.max(1, p.lineDepth || 1);
      p.freeholderGeneration = p.lineDepth - 1;
      p.gentryGeneration = p.lineDepth - 1;
    };
    RS.quote = function (route, riseRoute) {
      return FB.rankElevationStatus(FB.state, null, { route:route || 'standing', riseRoute:riseRoute });
    };
    RS.claim = function (status) {
      return FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true });
    };
    RS.purse = function () {
      const p = FB.state.player;
      return [p.tier, p.gold, p.prestige, p.piety];
    };
    RS.shown = function () {
      return ['seek_station', 'declare_manor', 'found_settlement', 'petition_barony', 'petition_liege',
        'county_challenge'].filter(function (id) { return FB.instantStatus(FB.state, id).shown; });
    };
    // Everything about a quote except the rank names, which belong to the path.
    RS.terms = function (status) {
      const copy = JSON.parse(JSON.stringify(status));
      delete copy.titleData;
      return copy;
    };
  });
}

test('a path that keeps the ordinary rules gives the ordinary quotes, costs and claims',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function () {
      // A Frankish household has no bundled rise path in 867.
      FB.state.chars[FB.state.player.charId].culture = 'frankish';
      const original = FB.save.serialize();
      function journey(flag) {
        FB.save.restore(JSON.parse(original));
        FB.game.setPaused(true);
        RS.follow(flag);
        RS.settle();
        const s = FB.state, p = s.player, out = {}, steps = [];
        function note(name) {
          const step = FB.risePaths.step(s);
          steps.push(step ? step.kinds.join() : null);
          out[name] = { shown:RS.shown(), next:FB.station.next(p, s), usesStanding:FB.station.usesStanding(p, s),
            route:FB.station.promotion(p, s).route, prices:[1, 2, 3, 4].map(function (tier) {
              return FB.rankElevationCost(s, tier, tier + 1);
            }) };
        }
        const lord = FB.getRole(s, 'lord', true);
        RS.standing(RS.person(lord.id), 100);
        RS.household(0, 1000, 500, 0);
        note('bound');
        RS.household(1, 1000, 500, 0);
        note('free');
        RS.plots(1);
        out.refused = RS.terms(RS.quote('manor'));
        RS.plots(FBDATA.balance.manorPlotRequirement);
        out.requirements = FB.manorRequirements(s);
        const manor = RS.quote('manor');
        out.manor = RS.terms(manor);
        out.manorClaimed = [RS.claim(manor), RS.purse(), p.manor];
        RS.household(2, 1000, 500, 0);
        note('gentle');
        out.founding = FB.settlementFoundingEligibility(s, p.provinceId);
        const barony = RS.quote('barony');
        out.barony = RS.terms(barony);
        out.baronyClaimed = [RS.claim(barony), RS.purse(), p.liege, FB.directSettlements(s).length,
          FB.station.isBaron(p, s), FB.station.isLanded(p, s), FB.station.mayCommand(p, s), p.riseReward === undefined];
        note('lord');
        out.county = RS.terms(RS.quote('county'));
        return { out:out, steps:steps };
      }
      const plain = journey(null), path = journey('ordinary_example');
      return { plain:plain.out, path:path.out, plainSteps:plain.steps, pathSteps:path.steps };
    });
    expect(result.plainSteps).toEqual([null, null, null, null]);
    expect(result.pathSteps).toEqual(['freedom', 'manor', 'barony', null]);
    expect(result.path).toEqual(result.plain);
    expect(result.plain.manor.ready).toBe(true);
    expect(result.plain.manor.cost).toEqual({ gold:200, prestige:100, piety:0 });
    expect(result.plain.manorClaimed.slice(0, 2)).toEqual([true, [2, 800, 400, 0]]);
    expect(result.plain.barony.cost).toEqual({ gold:500, prestige:250, piety:0 });
    expect(result.plain.baronyClaimed.slice(0, 2)).toEqual([true, [3, 500, 250, 0]]);
    expect(result.plain.baronyClaimed.slice(3)).toEqual([1, true, true, true, true]);
    expect(result.plain.county.cost).toEqual({ gold:800, prestige:400, piety:0 });
    expect(result.plain.lord.shown).toEqual(['petition_liege', 'county_challenge']);
  });

test('a late antique household keeps its quotes until a ruler gives settlements, then may become a baron',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await startPreparedParityGame(page, FRESH_JOURNEYS.find(function (j) { return j.scenario === 'curialis_476'; }));
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, out = {};
      RS.settle();
      function ladderQuotes() {
        return [1, 2, 3].map(function (tier) {
          RS.household(tier, 1000, 500, 0);
          return RS.terms(RS.quote());
        });
      }
      out.form = FB.station.context(p, s).formId;
      const plain = ladderQuotes();
      RS.follow('ordinary_example');
      out.same = JSON.stringify(ladderQuotes()) === JSON.stringify(plain);
      out.costs = plain.map(function (q) { return q.cost; });
      RS.household(1, 1000, 500, 0);
      out.closed = FB.risePaths.step(s);

      out.changed = FB.authoritySetGovernment(s, FB.station.rulerRealm(s), 'regnum');
      const lord = FB.getRole(s, 'lord', true);
      RS.standing(RS.person(lord.id), 100);
      RS.plots(FBDATA.balance.manorPlotRequirement);
      const manor = RS.quote('manor');
      out.manor = [manor.ready, manor.reason, manor.cost, RS.claim(manor), RS.purse()];
      RS.household(2, 1000, 500, 0);
      out.charterPrice = FB.settlementFoundingEligibility(s, p.provinceId).gold;
      const barony = RS.quote('barony');
      out.barony = [barony.ready, barony.reason, barony.cost, RS.claim(barony), RS.purse()];
      function lordship() {
        const state = FB.state, me = state.player;
        return { reward:me.riseReward && me.riseReward.id, baron:FB.station.isBaron(me, state),
          landed:FB.station.isLanded(me, state), command:FB.station.mayCommand(me, state),
          held:FB.directSettlements(state).length, shown:RS.shown(), county:RS.quote().cost };
      }
      out.lordship = lordship();
      // A later ruler, faith or path takes nothing away.
      FB.save.restore(JSON.parse(FB.save.serialize()));
      RS.follow(null);
      out.kept = lordship();
      return out;
    });
    expect(result.closed).toBeNull();
    expect(result.same).toBe(true);
    expect(result.costs).toEqual({
      federate_polity:[{ gold:20, prestige:10, piety:0 }, { gold:40, prestige:20, piety:0 }, { gold:100, prestige:40, piety:0 }],
      roman_civic:[{ gold:30, prestige:10, piety:0 }, { gold:50, prestige:20, piety:0 }, { gold:100, prestige:40, piety:0 }]
    }[result.form]);
    expect(result.changed).toBe(true);
    expect(result.manor).toEqual([true, '', { gold:200, prestige:100, piety:0 }, true, [2, 800, 400, 0]]);
    expect(result.charterPrice).toBe(500);
    expect(result.barony).toEqual([true, '', { gold:500, prestige:250, piety:0 }, true, [3, 500, 250, 0]]);
    expect(result.lordship).toEqual({ reward:'settlement', baron:true, landed:true, command:false, held:1,
      shown:['seek_station', 'county_challenge'], county:{ gold:100, prestige:40, piety:0 } });
    expect(result.kept).toEqual(result.lordship);
  });

test('the civic mandate story charges the recognition cost of the household’s own route',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await startPreparedParityGame(page, FRESH_JOURNEYS.find(function (j) { return j.scenario === 'curialis_476'; }));
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize();
      return [null, 'hall_example'].map(function (flag) {
        FB.save.restore(JSON.parse(original));
        FB.game.setPaused(true);
        RS.follow(flag);
        const s = FB.state, p = s.player;
        Object.assign(p, { gold:200, prestige:100, piety:10 });
        const q = FB.stories.quote(s, 'curialis_track_476', 'serve_council');
        return { allowed:q.allowed, applied:FB.stories.apply(s, 'curialis_track_476', 'serve_council', q),
          purse:RS.purse(), lordship:FB.risePaths.landless(s) };
      });
    });
    // Both households also pay the story's registration fee of 10. Ravenna's
    // Roman civic government asks 50 coin itself and leads no followers.
    expect(result).toEqual([
      { allowed:true, applied:true, purse:[3, 140, 80, 10], lordship:null },
      { allowed:true, applied:true, purse:[3, 130, 75, 5], lordship:'notable' }
    ]);
  });

test('a JSON mod path reaches rank 3 under five governments and takes no land or leadership',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await startPreparedParityGame(page, FRESH_JOURNEYS.find(function (j) {
      return j.scenario === 'constantinople_household_1204';
    }));
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      ['territorial', 'city_republic', 'assembly_polity', 'mobile_confederation', 'ecclesiastical_principality']
        .forEach(function (form) {
          FB.save.restore(JSON.parse(original));
          FB.game.setPaused(true);
          const s = FB.state, p = s.player;
          p.liege = null;
          const first = p.provinceId;
          const home = Object.keys(s.owner).sort().find(function (pid) {
            p.provinceId = pid;
            return !!FB.world.sitesByProv[pid] && FB.station.context(p, s).formId === form;
          });
          if (!home) {
            // A confederation owns no county, so its households follow its leader.
            p.provinceId = first;
            p.liege = Object.keys(s.realms).sort().find(function (rid) {
              const row = s.authority.governments[rid];
              return s.realms[rid].alive && !!row && row.formId === form;
            }) || null;
          }
          p.homeSettlement = 0;
          RS.follow('hall_example');
          RS.household(1, 500, 200, 20);
          RS.plots(2);
          const before = JSON.stringify([s.owner, s.holder, s.authority.appointments, s.authority.governments]);
          const rose = RS.claim(RS.quote('standing', 'household'));
          p.gentryGeneration = p.lineDepth;
          const second = RS.quote(), ctx = FB.rankElevationContext(s, second);
          // Any change to the household after the review refuses the old quote.
          p.gold -= 1;
          const stale = FB.claimRankElevation(s, ctx, { combinedResult:true }), unpaid = RS.purse();
          p.gold += 1;
          const claimed = FB.claimRankElevation(s, ctx, { combinedResult:true });
          out[form] = { form:FB.station.context(p, s).formId, county:!!home, rose:rose, stale:stale,
            unpaid:unpaid, claimed:claimed, purse:RS.purse(), reward:second.reward,
            lordship:FB.risePaths.landless(s), landed:FB.station.isLanded(p, s), baron:FB.station.isBaron(p, s),
            command:FB.station.mayCommand(p, s), held:FB.directSettlements(s).length,
            seeks:FB.station.maySeekCounty(p, s) === !!FB.station.promotion(p, s),
            kept:before === JSON.stringify([s.owner, s.holder, s.authority.appointments, s.authority.governments]) };
        });
      return out;
    });
    function outcome(form, county, reward, command) {
      return { form:form, county:county, rose:true, stale:false, unpaid:[2, 469, 190, 20], claimed:true,
        purse:[3, 410, 165, 15], reward:reward, lordship:reward, landed:false, baron:false, command:command, held:0, seeks:true, kept:true };
    }
    expect(result).toEqual({
      territorial:outcome('territorial', true, 'followers', true),
      city_republic:outcome('city_republic', true, 'notable', false),
      assembly_polity:outcome('assembly_polity', true, 'followers', false),
      mobile_confederation:outcome('mobile_confederation', false, 'followers', false),
      ecclesiastical_principality:outcome('ecclesiastical_principality', true, 'notable', false)
    });
  });

test('every path requirement reads the household and names what is missing without changing it',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('court'));
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      RS.follow('proof_example');
      RS.household(1, 100, 100, 100);
      p.freeholderGeneration = p.lineDepth;
      p.enterprises = []; me.religiousRanks = {};
      RS.plots(1);
      const steward = FB.getRole(s, 'steward', true);
      RS.standing(RS.person(steward.id), 0);
      function unmet() {
        return RS.quote().routes.filter(function (row) { return row.missing; }).map(function (row) { return row.id; });
      }
      out.pure = RS.quietly(function () { RS.quote(); FB.risePaths.step(s); RS.shown(); });
      out.start = unmet();
      out.texts = RS.quote().routes.map(function (row) { return row.missing; });
      out.chosen = RS.quote().riseRoute;
      out.gained = {};
      function gain(id, change) {
        const before = unmet();
        change();
        const after = unmet();
        out.gained[id] = before.filter(function (row) { return after.indexOf(row) < 0; });
      }
      gain('land', function () { RS.plots(2); });
      gain('heir', function () { p.freeholderGeneration = p.lineDepth - 1; });
      gain('battle', function () { p.riseBattles = { charId:p.charId, won:1 }; });
      gain('friend', function () { RS.standing(RS.person(steward.id), 25); });
      gain('book', function () { me.skills.lea = 60; });
      gain('church', function () { me.religiousRanks = { catholic_lay:2 }; });
      gain('trade', function () { p.enterprises = [{ uid:1, type:'field_strip', workers:[] }]; });
      out.end = unmet();
      // Another person's battle and a lost faith no longer count. The change of
      // faith also lowers the steward's Standing below what the route asks.
      p.riseBattles = { charId:'e2e_parent', won:3 };
      me.religion = 'sunni';
      out.lost = unmet();
      return out;
    });
    expect(result.pure).toBe(true);
    expect(result.start).toEqual(['land', 'heir', 'battle', 'friend', 'book', 'church', 'trade', 'man']);
    expect(result.chosen).toBe('woman');
    expect(result.texts[0]).toBe('2 plots in one settlement (most now: 1)');
    expect(result.texts[2]).toBe('Battles won in service: 1 (now 0)');
    expect(result.texts[3]).toBe('25 Standing with your lord’s steward (now 0)');
    expect(result.texts[5]).toBe('Religious rank: Pilgrim');
    expect(result.texts[6]).toBe('Enterprises owned: 1 (now 0). Any of: Leased Field');
    expect(result.texts[8]).toBe('A man as head of the household');
    expect(result.gained).toEqual({ land:['land'], heir:['heir'], battle:['battle'], friend:['friend'],
      book:['book'], church:['church'], trade:['trade'] });
    expect(result.end).toEqual(['man']);
    expect(result.lost).toEqual(['battle', 'friend', 'church', 'man']);
  });

test('a wartime fight won in an event and a victory in command count as battles won in service',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('court'));
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], pid = p.provinceId, out = {};
      const odds = FB.namedChance;
      function won() { return FB.risePaths.battlesWon(s, me); }
      // Resolve the event's battle option with a certain result.
      function fight(id, chance) {
        const ev = FB.eventById(id), option = ev.options.find(function (row) { return row.chance === 'battle'; });
        FB.namedChance = function () { return chance; };
        try { return !!FB.resolveEventOption(s, ev, option, FB.eventContext(s)); } finally { FB.namedChance = odds; }
      }
      p.travel = null;
      p.profession = 'soldier';
      out.lost = [fight('first_battle', 0), won()];
      // A melee for a prize is no battle in service.
      out.peace = [fight('melee_games', 1), won()];
      out.unsaved = p.riseBattles === undefined;
      out.fought = [fight('first_battle', 1), won()];
      out.saved = JSON.stringify(p.riseBattles) === JSON.stringify({ charId:p.charId, won:1 });

      const home = s.holder[pid] || s.owner[pid], served = FB.topRealm(s, home);
      const enemy = Object.keys(s.realms).sort().find(function (rid) {
        return rid !== 'player' && rid !== served && s.realms[rid].alive && !s.realms[rid].liege && s.realms[rid].capital;
      });
      FB.setPlayerTier(s, 2);
      FB.registerOrdinaryWar(s, served, { enemy:enemy, target:s.realms[enemy].capital, legacy:false,
        casus:{ type:'border' } });
      function host(id, realm, men) {
        return { id:id, realm:realm, men:men, size:men, units:{ levy:men, arch:0, cav:0, ret:0, mercs:0 },
          at:pid, from:pid, moveLeft:0, path:[], goal:null, supply:100 };
      }
      s.armyDown = {}; s.armyDetachmentDown = {}; s.armyCohorts = {};
      s.armies = [host('e2e_served', served, 5000), host('e2e_enemy', enemy, 60)];
      p.militaryCommand = { charId:p.charId, patronRealmId:home, sovereignRealmId:served,
        hostId:'e2e_served', startedTurn:s.turn };
      out.command = !!FB.activeMilitaryCommand(s);
      FB.armyTick(s);
      out.commanded = won();

      // Without a path that asks for battles no further fight is saved.
      const paths = FBDATA.risePaths;
      FBDATA.risePaths = {};
      try { out.unasked = [fight('first_battle', 1), won()]; } finally { FBDATA.risePaths = paths; }
      return out;
    });
    expect(result).toEqual({ lost:[true, 0], peace:[true, 0], unsaved:true, fought:[true, 1], saved:true,
      command:true, commanded:2, unasked:[true, 2] });
  });

test('a changed household, ruler or path refuses a reviewed recognition without payment',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixtureText('hall'), fixtureText('court')]);
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = { refused:{} };
      function review(change) {
        FB.save.restore(JSON.parse(original));
        FB.game.setPaused(true);
        RS.follow('hall_example');
        RS.household(1, 100, 100, 10);
        RS.plots(2);
        const s = FB.state, ctx = FB.rankElevationContext(s, RS.quote('standing', 'household'));
        change(s, s.player);
        const before = RS.purse(), claimed = FB.claimRankElevation(s, ctx, { combinedResult:true });
        return [claimed, JSON.stringify(before) === JSON.stringify(RS.purse())];
      }
      out.refused.plots = review(function (s, p) { p.landPlots.pop(); });
      out.refused.coin = review(function (s, p) { p.gold += 1; });
      out.refused.path = review(function () { RS.follow(null); });
      out.refused.otherPath = review(function () { RS.follow('proof_example'); });
      out.refused.government = review(function (s) {
        FB.authoritySetGovernment(s, FB.station.rulerRealm(s), 'example_crown');
      });
      out.refused.route = review(function () { FBDATA.risePaths.hall_example.steps[1].routes.household.cost.gold = 31; });
      FBDATA.risePaths.hall_example.steps[1].routes.household.cost.gold = 30;
      out.unchanged = review(function () {});
      out.purse = RS.purse();
      return out;
    });
    Object.keys(result.refused).forEach(function (id) {
      expect(result.refused[id], id).toEqual([false, true]);
    });
    expect(result.unchanged[0]).toBe(true);
    expect(result.purse).toEqual([2, 70, 90, 10]);
  });

test('a path uses the first lordship its government gives, and closed routes leave the ordinary step',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('court'));
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      function begin(tier) {
        FB.save.restore(JSON.parse(original));
        FB.game.setPaused(true);
        RS.follow('court_example');
        RS.settle();
        RS.household(tier, 600, 300, 0);
        const lord = FB.getRole(FB.state, 'lord', true);
        RS.standing(RS.person(lord.id), 60);
        return FB.state;
      }
      let s = begin(1), p = s.player;
      out.closed = { step:FB.risePaths.step(s), route:FB.station.promotion(p, s).route, shown:RS.shown() };
      s.realms[FB.station.rulerRealm(s)].religion = 'sunni';
      out.opened = { route:FB.station.promotion(p, s).route, shown:RS.shown(), ready:RS.quote().ready,
        manor:RS.quote('manor').visible };

      // A territorial ruler gives a settlement beside the ordinary barony.
      s = begin(2); p = s.player;
      const charter = RS.quote('barony'), post = RS.quote();
      out.settlement = { shown:RS.shown(), barony:charter.cost, reward:post.reward, cost:post.cost, reason:post.reason,
        claimed:RS.claim(post), purse:RS.purse(), held:FB.directSettlements(s).length,
        landed:FB.station.isLanded(p, s), saved:p.riseReward === undefined, liege:p.liege === s.holder[p.provinceId] };

      // A modded government gives only a post or followers.
      s = begin(2); p = s.player;
      FB.authoritySetGovernment(s, FB.station.rulerRealm(s), 'example_crown');
      const office = RS.quote();
      out.office = { shown:RS.shown(), reward:office.reward,
        charter:office.routes.filter(function (row) { return row.id === 'charter'; })[0].open,
        claimed:RS.claim(office), lordship:FB.risePaths.landless(s), landed:FB.station.isLanded(p, s),
        command:FB.station.mayCommand(p, s), held:FB.directSettlements(s).length };
      FB.save.restore(JSON.parse(FB.save.serialize()));
      s = FB.state; p = s.player;
      out.restored = FB.risePaths.landless(s);
      // The post was personal, so an heir is a local notable.
      const holder = p.riseReward.charId;
      p.riseReward.charId = 'e2e_parent';
      out.heir = FB.risePaths.landless(s);
      p.riseReward.charId = holder;
      // A settlement that comes to the household makes it a landed lord.
      FB.assignSettlementLordship(s, p.provinceId, 1, p.charId);
      FB.settlementLordshipsPlayerSuccession(s, 'e2e_parent', p.charId);
      out.landedLater = { tier:p.tier, baron:FB.landedBaron(s), saved:p.riseReward === undefined };
      return out;
    });
    expect(result.closed).toEqual({ step:null, route:'manor', shown:['declare_manor'] });
    expect(result.opened).toEqual({ route:'standing', shown:['seek_station'], ready:true, manor:false });
    expect(result.settlement).toEqual({ shown:['seek_station', 'found_settlement', 'petition_barony'],
      barony:{ gold:500, prestige:250, piety:0 }, reward:'settlement', cost:{ gold:70, prestige:30, piety:0 }, reason:'',
      claimed:true, purse:[3, 530, 270, 0], held:1, landed:true, saved:true, liege:true });
    expect(result.office).toEqual({ shown:['seek_station'], reward:'office', charter:false, claimed:true,
      lordship:'office', landed:false, command:false, held:0 });
    expect(result.restored).toBe('office');
    expect(result.heir).toBe('notable');
    expect(result.landedLater).toEqual({ tier:3, baron:true, saved:true });
  });

test('a lord without land seeks a county at the ordinary prestige, Standing and cost',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, pid = p.provinceId, out = {};
      RS.follow('hall_example');
      RS.household(2, 200, 100, 10);
      out.rose = [RS.claim(RS.quote()), FB.risePaths.landless(s)];
      // A king above the household's count with one county to spare.
      const countId = FB.settlementCountyHolder(s, pid);
      const kingId = Object.keys(s.realms).sort().find(function (rid) {
        return rid !== countId && s.realms[rid].alive && s.realms[rid].rank >= 2 &&
          FB.realmRulerCharacterSnapshot(s, rid);
      });
      s.realms[countId].rank = 1; s.realms[countId].liege = kingId; s.realms[kingId].liege = null;
      const lands = Object.keys(s.owner).sort().filter(function (id) {
        return id !== pid && FB.world.sitesByProv[id];
      }).slice(0, 2);
      s.realms[kingId].capital = lands[0];
      lands.forEach(function (id) { s.holder[id] = kingId; s.owner[id] = kingId; });
      s.owner[pid] = kingId;
      FB.invalidateSettlementLordships(s);
      function ask(prestige, standing) {
        p.gold = 800; p.prestige = prestige;
        FB.setRealmRulerStanding(s, kingId, standing);
        const q = FB.rankElevationStatus(s, null, { route:'county', county:lands[1] });
        return [q.visible, q.ready, q.reason];
      }
      out.shown = RS.shown();
      out.prestige = ask(399, 100);
      out.standing = ask(400, 64);
      out.ready = ask(400, 65);
      const q = FB.rankElevationStatus(s, null, { route:'county', county:lands[1] });
      out.cost = q.cost;
      out.claimed = RS.claim(q);
      out.after = { tier:p.tier, gold:p.gold, prestige:p.prestige, saved:p.riseReward === undefined,
        holds:s.holder[lands[1]] === 'player', landed:FB.station.isLanded(p, s) };
      return out;
    });
    expect(result.rose).toEqual([true, 'followers']);
    expect(result.shown).toEqual(['petition_liege']);
    expect(result.prestige).toEqual([true, false, 'You need at least 400 prestige (now 399).']);
    expect(result.standing).toEqual([true, false, 'You need 65 Standing with the granting ruler (now 64).']);
    expect(result.ready).toEqual([true, true, '']);
    expect(result.cost).toEqual({ gold:800, prestige:400, piety:0 });
    expect(result.claimed).toBe(true);
    expect(result.after).toEqual({ tier:4, gold:0, prestige:0, saved:true, holds:true, landed:true });
  });

test('a bound household may take a path route to freedom beside the ordinary ways',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      FB.setPlayerTier(s, 0);
      RS.follow('hall_example');
      Object.assign(p, { gold:20, prestige:0, piety:0, travel:null });
      const lord = FB.getRole(s, 'lord', true);
      RS.standing(RS.person(lord.id), 9);
      const low = RS.quote();
      out.low = [low.ready, low.reason];
      RS.standing(RS.person(lord.id), 10);
      const q = RS.quote();
      out.kinds = FB.risePaths.step(s).kinds;
      out.bound = me.unfree === true;
      out.claimed = [RS.claim(q), RS.purse(), me.unfree === undefined, FB.station.isFree(p, s)];
      return out;
    });
    expect(result.low).toEqual([false, 'Still needed: 10 Standing with your lord (now 9)']);
    expect(result.kinds).toEqual(['freedom', 'standing']);
    expect(result.bound).toBe(true);
    expect(result.claimed).toEqual([true, [1, 15, 0, 0], true, true]);
  });

test('the recognition sheet and the next step hint show every route, its cost and what is missing',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await startDeterministicGame(page);
    await installTools(page);
    await page.evaluate(function () {
      RS.follow('hall_example');
      RS.household(1, 100, 100, 10);
      RS.plots(1);
      FB.ui.refresh();
    });
    const hint = page.locator('#tab-actions [data-rise-hint]');
    await expect(hint).toContainText('Next rank: Hall farmer');
    await expect(hint.locator('[data-rise-route]')).toHaveCount(3);
    await expect(hint.locator('[data-rise-route="household"]')).toContainText(
      'Still needed: 2 plots in one settlement (most now: 1)');
    await expect(hint.locator('[data-rise-route="fame"]')).toContainText('Ready: seek recognition in Deeds.');
    // The list markers have room inside the card, here and in any list
    // without its own indent. The checklist draws its own marks, flush left.
    await expect(hint.locator('ul')).toHaveCSS('padding-left', '20px');
    expect(await page.evaluate(function () {
      return ['warnote', 'ccmeta', 'settcard-details', 'tutorial-card'].map(function (name) {
        const box = document.createElement('div');
        box.className = name;
        box.innerHTML = '<ul><li>One</li></ul>';
        document.getElementById('tab-actions').appendChild(box);
        const indent = getComputedStyle(box.firstChild).paddingLeft;
        box.remove();
        return indent;
      });
    })).toEqual(['20px', '20px', '20px', '0px']);

    const before = await page.evaluate(function () {
      RS.plots(2);
      const state = JSON.stringify(RS.purse());
      FB.runInstant(FB.state, 'seek_station');
      return state;
    });
    const sheet = page.locator('[data-rank-elevation-sheet="standing"]');
    await expect(sheet.locator('[data-rise-route]')).toHaveCount(3);
    await expect(sheet.locator('[data-rise-route="household"]')).toContainText('This route is shown below.');
    await expect(sheet.locator('[data-rise-route="household"] [data-met="true"]')).toHaveCount(2);
    await expect(sheet.locator('[data-rise-choose="estate"]')).toBeVisible();
    await sheet.locator('[data-rise-choose="fame"]').click();
    await expect(sheet.locator('[data-rise-route="fame"]')).toContainText('This route is shown below.');
    await expect(sheet.locator('[data-rise-choose="household"]')).toBeFocused();
    expect(await page.evaluate(function () { return JSON.stringify(RS.purse()); })).toBe(before);
    await page.locator('#rank-elevation-confirm').click();
    await expect.poll(function () {
      return page.evaluate(function () { return [FB.state.player.tier, FB.state.player.prestige < 100]; });
    }).toEqual([2, true]);

    await page.evaluate(function () {
      FB.ui.closeModal();
      RS.household(2, 200, 100, 10);
      RS.claim(RS.quote());
      FB.ui.refresh();
    });
    await expect(page.locator('#tab-actions [data-rise-lordship="followers"]')).toContainText(
      'You need 65 Standing with them and 400 prestige.');
  });

test('malformed steps and lordship lists are refused and every bundled government has a list',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (texts) {
      const hall = JSON.parse(texts[0]).risePaths, court = JSON.parse(texts[1]), out = { accepted:[], forms:{} };
      function faults(table) { return FB.risePaths.catalogFaults(FBDATA, table); }
      out.valid = faults(hall).concat(faults({ proof_example:court.risePaths.proof_example }));
      const changes = {
        unknownRank:function (d) { d.steps[3] = d.steps[1]; },
        noRoutes:function (d) { d.steps[1].routes = {}; },
        wrongRule:function (d) { d.steps[1].routes.estate.rule = 'barony'; },
        ruleWithCost:function (d) { d.steps[1].routes.estate.cost = { gold:1, prestige:0, piety:0 }; },
        noCost:function (d) { delete d.steps[1].routes.fame.cost; },
        negativeCost:function (d) { d.steps[1].routes.fame.cost.gold = -1; },
        noRequirement:function (d) { d.steps[1].routes.fame.requires = {}; },
        unknownRequirement:function (d) { d.steps[1].routes.fame.requires.height = 2; },
        boundHeir:function (d) { d.steps[0].routes.oath.requires.laterGeneration = true; },
        unknownPatron:function (d) { d.steps[0].routes.oath.requires.patron.role = 'miller'; },
        unknownFaith:function (d) { d.steps[1].routes.fame.ruler = { faiths:['no_such_faith'] }; },
        unknownGovernment:function (d) { d.steps[1].routes.fame.ruler = { governments:['no_such_form'] }; },
        unknownReligiousRank:function (d) { d.steps[1].routes.fame.requires.religiousRank = { catholic_lay:'no_such_rank' }; },
        unknownEnterprise:function (d) { d.steps[1].routes.fame.requires.enterprises = { count:1, types:['no_such_trade'] }; },
        rewardTooEarly:function (d) { d.steps[1].rewards = ['notable']; },
        noReward:function (d) { delete d.steps[2].rewards; },
        unknownReward:function (d) { d.steps[2].rewards = ['crown']; },
        repeatedReward:function (d) { d.steps[2].rewards = ['notable', 'notable']; }
      };
      Object.keys(changes).forEach(function (id) {
        const copy = JSON.parse(JSON.stringify(hall));
        changes[id](copy.hall_example);
        if (!faults(copy).length) out.accepted.push(id);
      });
      const forms = FBDATA.governmentForms, republic = forms.city_republic;
      out.baseline = FB.governments.validate();
      out.unlisted = Object.keys(forms).filter(function (id) { return !FBDATA.riseRewards[id]; });
      [['settlement'], ['office'], ['followers'], []].forEach(function (list) {
        forms.city_republic = Object.assign({}, republic, { riseRewards:list });
        out.forms[list.join() || 'empty'] = FB.governments.validate();
      });
      forms.city_republic = republic;
      out.review = FBDATA.techImpactReviews.features.rise_path_steps.mode;
      return out;
    }, [fixtureText('hall'), fixtureText('court')]);
    expect(result.valid).toEqual([]);
    expect(result.accepted).toEqual([]);
    expect(result.baseline).toEqual([]);
    expect(result.unlisted).toEqual([]);
    const refused = ['Invalid lordship list for government city_republic.'];
    expect(result.forms).toEqual({ settlement:refused, office:refused, followers:[], empty:refused });
    expect(result.review).toBe('none');
  });
