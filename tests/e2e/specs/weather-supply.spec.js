'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/map_data.js', 'js/climate.js', 'js/weather.js',
  'js/logistics.js', 'js/armies.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { startWarSafety } = require('../support/game/war-safety');

/* A host eats by the weather of each day (docs/designs/war.md, supply). The
   player's host stands in its home county, in one kind of day that holds all
   season or through the changing days of a hard frost. No game day runs; the
   daily provisioning of the one host is called directly. */

test.describe.configure({ mode:'parallel' });

async function stageSupply(page, testInfo) {
  await startWarSafety(page, testInfo);
  await page.evaluate(function () {
    const s = FB.state, host = FB.playerHost(s), zone = FB.climateZoneOf(host.at);
    host.men = host.size = 1000; host.units = { levy:1000 };
    host.path = []; host.goal = null; host.moveLeft = 0;
    s.armies = [host];
    // summer: no hardship of its own and, in this zone, no snow
    s.date.season = 1; s.date.day = 1;
    FB.game.auto.forceSupplies = false; FB.game.auto.buySupplies = true;
    window.e2eSupply = {
      host:host,
      // one weather kind in every season; days, when given, are its only chances
      weather:function (kind, days) {
        const row = {}; row[kind] = 1;
        const zones = {}; zones[zone] = { name:'Staged', seasons:['spring', 'summer', 'autumn', 'winter'],
          weather:[row, row, row, row] };
        FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:zones })));
        if (days) FBDATA.weatherKinds[kind].days = days;
        FB.weatherReset();
      },
      // other days for a weather kind already staged; loading a mod takes seconds
      days:function (kind, day) {
        FBDATA.weatherKinds[kind].days = {};
        FBDATA.weatherKinds[kind].days[day] = 1;
        FB.weatherReset();
      }
    };
  });
}

test('a host uses more on days of frost and snow, and a drought counts on every day',
  async function ({ page }, testInfo) {
    await stageSupply(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eSupply, s = FB.state, host = X.host, kinds = Object.keys(FBDATA.dayWeatherKinds);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const out = { fair:{}, drought:{}, average:{}, lost:{} };
      X.weather('drought');
      kinds.forEach(function (kind) {
        X.days('drought', kind);
        out.drought[kind] = FB.armyProvisionUse(s, host);
      });
      X.weather('fair');
      kinds.forEach(function (kind) {
        X.days('fair', kind);
        out.fair[kind] = FB.armyProvisionUse(s, host);
        // a season of this kind of day alone: the average is that day
        out.average[kind] = FB.armyProvisionUseExpected(s, host);
      });
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      // what the day takes from the carried reserve
      FB.game.auto.buySupplies = false;
      kinds.forEach(function (kind) {
        X.days('fair', kind);
        host.supply = 50; s.turn++;
        FB.provisionArmy(s, host);
        const depot = host.provisioning.depot;
        out.lost[kind] = 50 + (depot ? depot.points : 0) - host.supply;
      });
      return out;
    });
    const clear = result.fair.clear;
    expect(clear).toBeGreaterThan(0);
    const wanted = { clear:1, rain:1, storm:1, snow:1.08, frost:1.3 };
    expect(Object.keys(result.fair).sort()).toEqual(Object.keys(wanted).sort());
    Object.keys(wanted).forEach(function (kind) {
      expect(result.fair[kind] / clear, kind).toBeCloseTo(wanted[kind], 9);
      expect(result.average[kind], kind).toBeCloseTo(result.fair[kind], 9);
      expect(result.drought[kind] / clear, kind).toBeCloseTo(1.1 * wanted[kind], 9);
      expect(result.lost[kind], kind).toBeCloseTo(result.fair[kind], 6);
    });
    expect(result.pure).toBe(true);
  });

test('estimates of supply reckon with the season and are the same on every day of it',
  async function ({ page }, testInfo) {
    await stageSupply(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eSupply, s = FB.state, host = X.host;
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      function estimates() {
        return {
          // the use of one more season, without the first refill
          season:FB.armyProvisionCommitment(s, host, 2) - FB.armyProvisionCommitment(s, host, 1),
          player:FB.playerProvisionEstimate(s),
          stop:FB.armyProvisionQuote(s, host, host.at, undefined, true).use
        };
      }
      X.weather('fair', { clear:1 });
      const clear = estimates(), clearDay = FB.armyProvisionUse(s, host);
      X.weather('hard_frost');
      const uses = {}, quotes = [], rows = [];
      for (let day = 1; day <= 90; day += 5) {
        s.date.day = day;
        const kind = FB.dayWeatherAt(s, host.at), use = FB.armyProvisionUse(s, host);
        uses[kind] = use / clearDay;
        quotes.push(FB.armyProvisionQuote(s, host).use === use);
        rows.push(estimates());
      }
      return { clear:clear, uses:uses, quotes:quotes, rows:rows, hardship:FBDATA.balance.supplyWinterDrainMult,
        kinds:FBDATA.dayWeatherKinds, pure:FB.getRngState() === rng && FB.getUidCounter() === uid };
    });
    // the days differ, and today's quote follows them
    expect(Object.keys(result.uses).length).toBeGreaterThan(1);
    Object.keys(result.uses).forEach(function (kind) {
      expect(result.uses[kind], kind).toBeCloseTo(result.hardship * (result.kinds[kind].drainMult || 1), 9);
    });
    expect(result.quotes.every(Boolean)).toBe(true);
    // a hard frost is 44 days of frost in 100, and no snow falls in summer
    const average = result.hardship * (0.56 + 0.44 * 1.3);
    result.rows.forEach(function (row) {
      ['season', 'player', 'stop'].forEach(function (field) {
        expect(result.clear[field], field).toBeGreaterThan(0);
        expect(row[field], field).toBe(result.rows[0][field]);
        expect(row[field] / result.clear[field], field).toBeCloseTo(average, 9);
      });
    });
    expect(result.pure).toBe(true);
  });

test('the average supply use of every season stays within 5 percent of its former factor',
  async function ({ page }, testInfo) {
    await stageSupply(page, testInfo);
    const result = await page.evaluate(function () {
      const wanted = { drought:1.1, fair:1, wet:1, storms:1, hard_frost:1.15 }, off = [];
      Object.keys(wanted).forEach(function (kind) {
        Object.keys(FBDATA.climateZones).forEach(function (zone) {
          for (let season = 0; season < 4; season++) {
            const value = FB.weatherExpectedFactor(kind, zone, season, 'drainMult');
            if (!(Math.abs(value / wanted[kind] - 1) <= 0.05)) off.push([kind, zone, season, value]);
          }
        });
      });
      return { off:off, kinds:Object.keys(FBDATA.weatherKinds).sort(), faults:FB.weatherDataFaults() };
    });
    expect(result.off).toEqual([]);
    expect(result.kinds).toEqual(['drought', 'fair', 'hard_frost', 'storms', 'wet']);
    expect(result.faults).toEqual([]);
  });
