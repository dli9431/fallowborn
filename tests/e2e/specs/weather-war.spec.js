'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/map_data.js', 'data/units.js', 'data/geographies.js',
  'js/climate.js', 'js/weather.js', 'js/armies.js', 'js/logistics.js',
  'js/tournaments.js', 'js/balance.js', 'js/mods.js', 'js/world.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Weather in war and supply (docs/designs/war.md; docs/MODDING.md, Climate
   zones and season kinds). Each case stages the weather of the 867 start's
   northern_temperate counties, once through a real JSON mod of the zone's
   chances and once by editing the tables in place, then checks that march
   days, battle quality per unit class, daily supply use and scheduled game
   dates follow it. Nothing is simulated; every read is pure. */

test.describe.configure({ mode:'parallel' });

test.beforeEach(async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    /* One kind per calendar season for every northern_temperate county,
       through the JSON mod path the zone's chances use. */
    window.e2eStageWeather = function (seasons) {
      const text = JSON.stringify({ climateZones:{ northern_temperate:{
        name:'Northern temperate', seasons:['spring', 'summer', 'autumn', 'winter'],
        weather:seasons.map(function (kind) { const row = {}; row[kind] = 1; return row; })
      } } });
      FB.mods.apply(JSON.parse(text));
      FB.weatherReset();
    };
  });
});

test('march days into a county follow its weather',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      const nb = Object.keys(FB.world.adj[pid] || {}).filter(function (id) {
        const pr = FB.world.byId[id];
        return pr && !pr.wasteland && !FB.waterCrossing(pid, id);
      }).sort()[0];
      const army = { realm:'player', men:500, at:pid };
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const terrain = FBDATA.balance.terrainMarchMult[FB.world.byId[nb].terrain] || 1;
      const base = FB.armyMarchDays(s, 'player', army) * terrain * FB.landRouteUnits(pid, nb);
      const out = { nb:nb, base:base, days:{}, weather:{} };
      ['fair', 'wet', 'storms'].forEach(function (kind) {
        window.e2eStageWeather([kind, kind, kind, kind]);
        out.weather[kind] = FB.weatherAt(s, nb);
        out.days[kind] = FB.armyLegQuote(s, army, pid, nb).totalDays;
        out.route = out.route || {};
        out.route[kind] = FB.armyLegQuote(JSON.parse(JSON.stringify(s)), army, pid, nb).totalDays;
      });
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.nb).toBeTruthy();
    expect(result.weather).toEqual({ fair:'fair', wet:'wet', storms:'storms' });
    // the average of each season's days: clear 0.93, rain (or snow) 1.41, storm 1.2
    expect(result.days.fair).toBe(Math.max(1, Math.round(result.base * (0.74 * 0.93 + 0.21 * 1.41 + 0.05 * 1.2))));
    expect(result.days.wet).toBe(Math.max(1, Math.round(result.base * (0.2 * 0.93 + 0.66 * 1.41 + 0.14 * 1.2))));
    expect(result.days.storms).toBe(Math.max(1, Math.round(result.base * (0.3 * 0.93 + 0.28 * 1.41 + 0.42 * 1.2))));
    expect(result.days.wet).toBeGreaterThan(result.days.fair);
    // a scratch copy of the state reads the same weather
    expect(result.route).toEqual(result.days);
    expect(result.pure).toBe(true);
  });

test('battle quality per unit class follows the weather where the battle is joined',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      function host(units) {
        let men = 0;
        Object.keys(units).forEach(function (key) { men += units[key]; });
        return { realm:'player', men:men, supply:100, units:units, at:pid };
      }
      const hosts = {
        cav:host({ cav:800 }), arch:host({ arch:800 }), levy:host({ levy:800 }),
        crossbow:host({ crossbow:800 }), horsearcher:host({ horsearcher:800 })
      };
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const power = {};
      /* A season's own factors, as a table may set them; the shipped ones sit
         on the days and are covered by weather-battle.spec.js. */
      Object.keys(FBDATA.dayWeatherKinds).forEach(function (id) {
        delete FBDATA.dayWeatherKinds[id].battleFactors;
      });
      FBDATA.weatherKinds.wet.battleFactors = { cavalry:0.9, horse_archer:0.9, missile:0.9 };
      FBDATA.weatherKinds.storms.battleFactors = { missile:0.85, horse_archer:0.9 };
      ['fair', 'wet', 'storms'].forEach(function (kind) {
        window.e2eStageWeather([kind, kind, kind, kind]);
        power[kind] = {};
        Object.keys(hosts).forEach(function (id) {
          power[kind][id] = {
            neutral:FB.armyBattlePower(s, hosts[id], pid),
            attack:FB.armyBattlePower(s, hosts[id], pid, 'attack'),
            defense:FB.armyBattlePower(s, hosts[id], pid, 'defense'),
            nowhere:FB.armyBattlePower(s, hosts[id], null)
          };
        });
      });
      return { power:power, pure:FB.getRngState() === rng && FB.getUidCounter() === uid };
    });
    const p = result.power;
    function ratio(kind, id, field) { return p[kind][id][field] / p.fair[id][field]; }
    ['neutral', 'attack', 'defense'].forEach(function (field) {
      // wet ground: cavalry, horse archers and missile troops (by role) at 0.9
      expect(ratio('wet', 'cav', field)).toBeCloseTo(0.9, 8);
      expect(ratio('wet', 'arch', field)).toBeCloseTo(0.9, 8);
      expect(ratio('wet', 'crossbow', field)).toBeCloseTo(0.9, 8);
      expect(ratio('wet', 'horsearcher', field)).toBeCloseTo(0.9, 8);
      expect(ratio('wet', 'levy', field)).toBeCloseTo(1, 8);
      // storms: missile troops 0.85, horse archers 0.9, cavalry untouched
      expect(ratio('storms', 'arch', field)).toBeCloseTo(0.85, 8);
      expect(ratio('storms', 'crossbow', field)).toBeCloseTo(0.85, 8);
      expect(ratio('storms', 'horsearcher', field)).toBeCloseTo(0.9, 8);
      expect(ratio('storms', 'cav', field)).toBeCloseTo(1, 8);
    });
    // a battle without a place reads no weather
    expect(ratio('wet', 'cav', 'nowhere')).toBeCloseTo(1, 8);
    expect(result.pure).toBe(true);
  });

test('daily supply use and hardship follow the weather, and winter is not counted twice',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      const host = { realm:'player', men:1000, units:{ levy:1000 }, at:pid, supply:50 };
      const savedDate = Object.assign({}, s.date);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      function sample(season) {
        s.date.season = season;
        return { use:FB.armyProvisionUse(s, host), hardship:FB.localSeasonHas(s, pid, 'hardship') };
      }
      const out = {};
      /* The season's part alone; what the days add is in weather-supply.spec.js. */
      Object.keys(FBDATA.dayWeatherKinds).forEach(function (id) {
        delete FBDATA.dayWeatherKinds[id].drainMult;
      });
      try {
        // JSON mod: one kind across the year
        ['fair', 'drought', 'hard_frost'].forEach(function (kind) {
          window.e2eStageWeather([kind, kind, kind, kind]);
          out[kind] = { summer:sample(1), winter:sample(3) };
        });
        // Tables edited in place: a thaw clears winter's hardship.
        FBDATA.weatherKinds = Object.assign({}, FBDATA.weatherKinds,
          { e2e_thaw:{ name:'Thaw', hardship:false } });
        FBDATA.climateZones.northern_temperate.weather =
          [{ fair:1 }, { fair:1 }, { fair:1 }, { e2e_thaw:1 }];
        FB.weatherReset();
        out.thaw = { winter:sample(3), faults:FB.weatherDataFaults() };
      } finally {
        s.date = savedDate;
      }
      const L = FB.balanceLayers;
      out.mult = FBDATA.balance.supplyWinterDrainMult;
      out.rangeLow = L.validate({ supplyWinterDrainMult:0.5 }, 'Mod').join(' | ');
      out.rangeHigh = L.validate({ supplyWinterDrainMult:5 }, 'Mod').join(' | ');
      out.rangeGood = L.validate({ supplyWinterDrainMult:1.2 }, 'Mod');
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      return out;
    });
    const fair = result.fair.summer.use;
    expect(fair).toBeGreaterThan(0);
    expect(result.mult).toBe(1.4);
    expect(result.fair.summer.hardship).toBe(false);
    expect(result.fair.winter.hardship).toBe(true);
    expect(result.fair.winter.use / fair).toBeCloseTo(1.4, 8);
    // drought multiplies the drain without hardship
    expect(result.drought.summer.hardship).toBe(false);
    expect(result.drought.summer.use / fair).toBeCloseTo(1.1, 8);
    expect(result.drought.winter.use / fair).toBeCloseTo(1.1 * 1.4, 8);
    // a hard frost brings hardship to any season, once; its own drain is on its days
    expect(result.hard_frost.summer.hardship).toBe(true);
    expect(result.hard_frost.summer.use / fair).toBeCloseTo(1.4, 8);
    expect(result.hard_frost.winter.use / fair).toBeCloseTo(1.4, 8);
    // a weather kind that clears hardship lifts winter's extra drain
    expect(result.thaw.faults).toEqual([]);
    expect(result.thaw.winter.hardship).toBe(false);
    expect(result.thaw.winter.use / fair).toBeCloseTo(1, 8);
    expect(result.rangeLow).toContain('supplyWinterDrainMult must be a number from 1 to 4');
    expect(result.rangeHigh).toContain('supplyWinterDrainMult must be a number from 1 to 4');
    expect(result.rangeGood).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('scheduled game dates follow the venue’s weather in the season they fall in',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId, id = s.player.charId, T = FB.tournaments;
      const savedDate = Object.assign({}, s.date);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      function seasons(turns) {
        const out = {};
        turns.forEach(function (turn) { out[T.date(s, turn).season] = true; });
        return Object.keys(out).map(Number).sort();
      }
      function dateReason(turn) {
        const q = T.quote(s, { hostId:id, provinceId:pid, settlement:0, scale:'local',
          programme:'martial', startTurn:turn });
        return q.reasons.some(function (reason) { return reason.indexOf('60 to 180') >= 0; });
      }
      const out = {};
      try {
        // spring day 1: the notice window covers late spring, summer and early autumn
        s.date = { year:savedDate.year, season:0, day:1 };
        window.e2eStageWeather(['fair', 'fair', 'fair', 'fair']);
        out.fair = { seasons:seasons(T.dates(s, id, pid)), summer:dateReason(s.turn + 100) };
        window.e2eStageWeather(['fair', 'storms', 'fair', 'fair']);
        out.stormySummer = { seasons:seasons(T.dates(s, id, pid)), summer:dateReason(s.turn + 100),
          spring:dateReason(s.turn + 70), hasFair:FB.localSeasonHas(s, pid, 'fairWeather') };
        window.e2eStageWeather(['hard_frost', 'fair', 'fair', 'fair']);
        out.frostySpring = { seasons:seasons(T.dates(s, id, pid)),
          hasFair:FB.localSeasonHas(s, pid, 'fairWeather') };
        // Tables edited in place: a fine autumn opens the games.
        FBDATA.weatherKinds = Object.assign({}, FBDATA.weatherKinds,
          { e2e_fine:{ name:'Fine', fairWeather:true } });
        FBDATA.climateZones.northern_temperate.weather =
          [{ fair:1 }, { fair:1 }, { e2e_fine:1 }, { fair:1 }];
        FB.weatherReset();
        out.fineAutumn = { seasons:seasons(T.dates(s, id, pid)), autumn:dateReason(s.turn + 180) };
      } finally {
        s.date = savedDate;
      }
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.fair.seasons).toEqual([0, 1]);
    expect(result.fair.summer).toBe(false);
    expect(result.stormySummer.seasons).toEqual([0]);
    expect(result.stormySummer.summer).toBe(true);
    expect(result.stormySummer.spring).toBe(false);
    expect(result.stormySummer.hasFair).toBe(true);
    expect(result.frostySpring.seasons).toEqual([1]);
    expect(result.frostySpring.hasFair).toBe(false);
    expect(result.fineAutumn.seasons).toEqual([0, 1, 2]);
    expect(result.fineAutumn.autumn).toBe(false);
    expect(result.pure).toBe(true);
  });

test('the shipped weather of the 867 home county is recorded for the date-pinning specs',
  async function ({ page }, testInfo) {
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId, rows = [];
      for (let t = 0; t < 8; t++) {
        const year = s.date.year + Math.floor((s.date.season + t) / 4), season = (s.date.season + t) % 4;
        rows.push([year, season, FB.weatherKindAt(s, pid, year, season),
          FB.seasonHasOn(s, pid, year, season, 'fairWeather'),
          FB.seasonHasOn(s, pid, year, season, 'hardship')]);
      }
      return { pid:pid, date:s.date, rows:rows };
    });
    const line = 'HOME WEATHER ' + JSON.stringify(result);
    console.log(line);
    testInfo.annotations.push({ type:'home-weather', description:line });
    expect(result.rows.length).toBe(8);
    result.rows.forEach(function (row) { expect(row[2]).not.toBe(null); });
  });
