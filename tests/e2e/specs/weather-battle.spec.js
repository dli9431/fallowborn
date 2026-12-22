'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/units.js', 'data/map_data.js', 'js/climate.js',
  'js/weather.js', 'js/armies.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { startWarSafety } = require('../support/game/war-safety');

/* A battle is fought in the weather of its own day (docs/designs/war.md,
   Terrain and supply both bite at the point of battle). Two hosts stand in the
   player's home county, in one kind of day that holds all season or through
   changing days. Only the army tick runs, never a whole game day. */

test.describe.configure({ mode:'parallel' });

async function stageBattle(page, testInfo) {
  const ids = await startWarSafety(page, testInfo);
  await page.evaluate(function (ids) {
    const s = FB.state, home = ids.home, zone = FB.climateZoneOf(home);
    // summer: no hardship of its own and, in this zone, no snow
    s.date.season = 1; s.date.day = 1;
    window.e2eBattle = {
      home:home,
      // one weather kind in every season; days, when given, are its only chances
      weather:function (kind, days) {
        const row = {}; row[kind] = 1;
        const zones = {}; zones[zone] = { name:'Staged', seasons:['spring', 'summer', 'autumn', 'winter'],
          weather:[row, row, row, row] };
        FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:zones })));
        if (days) FBDATA.weatherKinds[kind].days = days;
        FB.weatherReset();
      },
      host:function (id, realm, units) {
        const men = Object.keys(units).reduce(function (n, key) { return n + units[key]; }, 0);
        return { id:id, realm:realm, warId:s.player.war.id, men:men, size:men, units:units,
          at:home, from:home, moveLeft:0, path:[], goal:null, supply:100 };
      },
      enemy:ids.enemy
    };
  }, ids);
}

test('each unit class fights by the kind of day, and a class without a factor does not change',
  async function ({ page }, testInfo) {
    await stageBattle(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eBattle, s = FB.state, classes = Object.keys(FBDATA.unitClasses);
      const rng = FB.getRngState(), uid = FB.getUidCounter(), power = {}, planned = {}, roles = {};
      classes.forEach(function (id) { roles[id] = FBDATA.unitClasses[id].role; });
      Object.keys(FBDATA.dayWeatherKinds).forEach(function (kind) {
        const only = {}; only[kind] = 1;
        X.weather('fair', only);
        power[kind] = {}; planned[kind] = {};
        classes.forEach(function (id) {
          const units = {}; units[id] = 800;
          const host = X.host('probe', 'player', units);
          power[kind][id] = ['attack', 'defense', null].map(function (role) {
            return FB.armyBattlePower(s, host, X.home, role);
          });
          // a season of this kind of day alone: the average is that day
          planned[kind][id] = FB.armyBattlePower(s, host, X.home, 'attack', true);
        });
      });
      return { power:power, planned:planned, roles:roles,
        pure:FB.getRngState() === rng && FB.getUidCounter() === uid };
    });
    const wet = { cavalry:0.85, horse_archer:0.85, missile:0.9 };
    const wanted = { clear:{}, rain:wet, storm:{ horse_archer:0.85, missile:0.7 }, snow:wet, frost:{} };
    expect(Object.keys(result.power).sort()).toEqual(Object.keys(wanted).sort());
    expect(result.roles).toMatchObject({ levy:'levy_infantry', arch:'missile', cav:'cavalry', horsearcher:'horse_archer' });
    Object.keys(wanted).forEach(function (kind) {
      Object.keys(result.roles).forEach(function (id) {
        const factor = wanted[kind][result.roles[id]] || 1;
        result.power[kind][id].forEach(function (value, i) {
          expect(value / result.power.clear[id][i], kind + ' ' + id).toBeCloseTo(factor, 9);
        });
        expect(result.planned[kind][id], kind + ' ' + id).toBeCloseTo(result.power[kind][id][0], 6);
      });
    });
    expect(result.pure).toBe(true);
  });

test('the same two hosts fight a battle that archers win on a clear day and lose in a storm',
  async function ({ page }, testInfo) {
    await stageBattle(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eBattle, s = FB.state;
      // no luck, no home ground, and no road short enough to leave in a day
      FB.rf = function () { return 1; };
      FB.chance = function () { return false; };
      FB.armyMarchDays = function () { return 8; };
      function level() {
        FBDATA.balance.terrainDefenseBonus = {};
        FBDATA.balance.warWinsToTakeProvince = 99;
        FBDATA.balance.aiMultiHostStrength = Infinity;
      }
      function hosts(foes) {
        return [X.host('archers', 'player', { arch:1000 }), X.host('levies', X.enemy, { levy:foes })];
      }
      X.weather('fair', { clear:1 });
      level();
      // enough levies to stand between the archers of a clear day and of a storm
      const even = hosts(1000);
      const foes = Math.round(1000 * 0.85 * FB.armyBattlePower(s, even[0], X.home, 'attack') /
        FB.armyBattlePower(s, even[1], X.home, 'attack'));
      const out = { foes:foes, fights:{} };
      ['clear', 'storm', 'frost'].forEach(function (kind) {
        const only = {}; only[kind] = 1;
        X.weather('fair', only);
        level();
        Object.assign(s.player.war, { wins:0, losses:0, strength:1, led:0, rested:0 });
        s.eventQueue = []; s.armyDetachmentDown = {}; s.armyCohorts = {};
        Object.keys(s.realms).forEach(function (id) { s.armyDown[id] = s.turn; });
        s.armies = hosts(foes);
        FB.armyTick(s);
        function left(id) {
          return s.armies.filter(function (host) { return host.id === id; })[0] || { men:0, broken:s.turn };
        }
        const archers = left('archers'), levies = left('levies');
        out.fights[kind] = { archersBeaten:archers.broken === s.turn, leviesBeaten:levies.broken === s.turn,
          archers:archers.men, levies:levies.men };
      });
      return out;
    });
    expect(result.foes).toBeGreaterThan(0);
    expect(result.fights.clear).toMatchObject({ archersBeaten:false, leviesBeaten:true });
    expect(result.fights.storm).toMatchObject({ archersBeaten:true, leviesBeaten:false });
    expect(result.fights.storm.archers).toBeLessThan(result.fights.clear.archers);
    // frost changes nothing in a battle
    expect(result.fights.frost).toEqual(result.fights.clear);
  });

test('orders weigh a fight by the average weather of the season, the same on every day of it',
  async function ({ page }, testInfo) {
    await stageBattle(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eBattle, s = FB.state;
      const archers = X.host('archers', 'player', { arch:1000 });
      const levies = X.host('levies', X.enemy, { levy:1000 });
      s.armies = [archers, levies];
      X.weather('fair', { clear:1 });
      const attack = FB.armyBattlePower(s, archers, X.home, 'attack');
      const defense = FB.armyBattlePower(s, levies, X.home, 'defense') / 1000;
      // archers average 0.85 between clear days (1) and storms (0.7)
      X.weather('fair', { clear:1, storm:1 });
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const today = {}, planned = [], weak = [], strong = [];
      function pursue(share) {
        // a pursuit asks for 1.1 times the defenders' strength
        levies.men = levies.size = levies.units.levy = Math.round(attack * share / (defense * 1.1));
        return FB.armyCanPursue(s, archers, X.home);
      }
      for (let day = 1; day <= 90; day += 2) {
        s.date.day = day;
        today[FB.dayWeatherAt(s, X.home)] = FB.armyBattlePower(s, archers, X.home, 'attack') / attack;
        planned.push(FB.armyBattlePower(s, archers, X.home, 'attack', true) / attack);
        weak.push(pursue(0.8));
        strong.push(pursue(0.9));
      }
      return { today:today, planned:planned, weak:weak, strong:strong,
        pure:FB.getRngState() === rng && FB.getUidCounter() === uid };
    });
    expect(Object.keys(result.today).sort()).toEqual(['clear', 'storm']);
    expect(result.today.clear).toBeCloseTo(1, 9);
    expect(result.today.storm).toBeCloseTo(0.7, 9);
    result.planned.forEach(function (value) { expect(value).toBeCloseTo(0.85, 9); });
    // neither a storm calls the pursuit off nor a clear day starts one
    expect(result.weak.every(Boolean)).toBe(true);
    expect(result.strong.some(Boolean)).toBe(false);
    expect(result.pure).toBe(true);
  });

test('the average battle factors of every season stay within 5 percent of their former values',
  async function ({ page }, testInfo) {
    await stageBattle(page, testInfo);
    const result = await page.evaluate(function () {
      const wanted = {
        drought:{}, fair:{}, hard_frost:{},
        wet:{ cav:0.9, camel:0.9, horsearcher:0.9, arch:0.9, crossbow:0.9 },
        storms:{ horsearcher:0.9, arch:0.85, crossbow:0.85 }
      }, off = [];
      Object.keys(wanted).forEach(function (kind) {
        Object.keys(FBDATA.climateZones).forEach(function (zone) {
          for (let season = 0; season < 4; season++) {
            Object.keys(FBDATA.unitClasses).forEach(function (id) {
              const value = FB.weatherExpectedFactor(kind, zone, season, 'battleFactors', id);
              if (!(Math.abs(value / (wanted[kind][id] || 1) - 1) <= 0.05)) off.push([kind, zone, season, id, value]);
            });
          }
        });
      });
      return { off:off, kinds:Object.keys(FBDATA.weatherKinds).sort(), faults:FB.weatherDataFaults() };
    });
    expect(result.off).toEqual([]);
    expect(result.kinds).toEqual(['drought', 'fair', 'hard_frost', 'storms', 'wet']);
    expect(result.faults).toEqual([]);
  });
