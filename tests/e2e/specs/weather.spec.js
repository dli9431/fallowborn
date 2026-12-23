'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/geographies.js', 'data/counties.js', 'data/units.js',
  'js/climate.js', 'js/schema.js', 'js/weather.js', 'js/util.js', 'js/world.js',
  'js/mods.js', 'js/save.js', 'js/ui_panels.js', 'index.html'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Regional weather (docs/designs/time.md, Weather): each county has one
   weather kind per season, derived from the world seed, the season and
   the county's seed point, never saved and drawn from no random stream.
   No rule reads it yet. */

const SHIPPED_KINDS = ['drought', 'fair', 'wet', 'storms', 'hard_frost'];

test.describe.configure({ mode:'parallel' });

test('shipped weather data is valid and the schema rejects bad rows',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (shipped) {
      const kinds = { fair:{ name:'Fair' }, wet:{ name:'Wet' } };
      function zone(weather) {
        return { z:{ name:'Zone', seasons:['spring', 'summer', 'autumn', 'winter'], weather:weather } };
      }
      const good = [{ fair:1 }, { wet:1 }, { fair:1, wet:1 }, { fair:0, wet:2 }];
      function faults(kindTable, weather) {
        return FB.weatherDataFaults(kindTable, zone(weather)).join(' | ');
      }
      const before = JSON.stringify(FBDATA);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const modFault = FB.mods.validate({ climateZones:{ e2e_monsoon_belt:{ name:'Monsoon belt',
        seasons:['spring', 'summer', 'autumn', 'winter'],
        weather:[{ monsoon:1 }, { fair:1 }, { fair:1 }, { fair:1 }] } } });
      let applied = '';
      try {
        FB.mods.apply({ climateZones:{ e2e_short_weather:{ name:'Short weather',
          seasons:['spring', 'summer', 'autumn', 'winter'], weather:[{ fair:1 }] } } });
      } catch (error) { applied = error.message; }
      return {
        shipped:FB.validateClimateData(),
        weatherShipped:FB.weatherDataFaults(),
        kindIds:Object.keys(FBDATA.weatherKinds).filter(function (id) {
          return shipped.indexOf(id) >= 0;
        }),
        zonesWithWeather:Object.keys(FBDATA.climateZones).filter(function (id) {
          return Array.isArray(FBDATA.climateZones[id].weather);
        }),
        good:faults(kinds, good),
        unknownKind:faults(kinds, [{ fair:1, hail:1 }, { wet:1 }, { fair:1 }, { fair:1 }]),
        shortSeasons:faults(kinds, [{ fair:1 }, { wet:1 }, { fair:1 }]),
        zeroTotal:faults(kinds, [{ fair:0, wet:0 }, { wet:1 }, { fair:1 }, { fair:1 }]),
        negative:faults(kinds, [{ fair:-1, wet:2 }, { wet:1 }, { fair:1 }, { fair:1 }]),
        notObject:faults(kinds, ['fair', { wet:1 }, { fair:1 }, { fair:1 }]),
        noName:faults({ fair:{} }, good),
        unknownField:faults({ fair:{ name:'Fair', harvest:2 }, wet:{ name:'Wet' } }, good),
        badMult:faults({ fair:{ name:'Fair', harvestMult:0, marchMult:5 }, wet:{ name:'Wet' } }, good),
        badFlag:faults({ fair:{ name:'Fair', hardship:'yes' }, wet:{ name:'Wet' } }, good),
        badSea:faults({ fair:{ name:'Fair', seaRisk:2 }, wet:{ name:'Wet' } }, good),
        badTint:faults({ fair:{ name:'Fair', tint:'red' }, wet:{ name:'Wet' } }, good),
        badSite:faults({ fair:{ name:'Fair', siteCapacity:{ snow:1 } }, wet:{ name:'Wet' } }, good),
        badBattle:faults({ fair:{ name:'Fair', battleFactors:{ cav:-1 } }, wet:{ name:'Wet' } }, good),
        fullEffects:faults({ fair:{ name:'Fair', hardship:false, fairWeather:true, harvestMult:1.1,
          marchMult:1, drainMult:0.9, battleFactors:{ cav:1.1 }, siteCapacity:{ water:0, grazing:2 },
          seaRisk:0, tint:'#a0b0c0' }, wet:{ name:'Wet' } }, good),
        modFault:modFault.join(' | '),
        applied:applied,
        pure:JSON.stringify(FBDATA) === before && FB.getRngState() === rng && FB.getUidCounter() === uid
      };
    }, SHIPPED_KINDS);
    expect(result.shipped).toEqual([]);
    expect(result.weatherShipped).toEqual([]);
    expect(result.kindIds).toEqual(SHIPPED_KINDS);
    expect(result.zonesWithWeather).toEqual(expect.arrayContaining([
      'northern_temperate', 'mediterranean', 'arid', 'continental', 'steppe', 'southern_temperate'
    ]));
    expect(result.good).toBe('');
    expect(result.fullEffects).toBe('');
    expect(result.unknownKind).toContain('unknown weather kind hail');
    expect(result.shortSeasons).toContain('needs four seasons of chances');
    expect(result.zeroTotal).toContain('needs a chance above 0');
    expect(result.negative).toContain('chance of fair must be a number');
    expect(result.notObject).toContain('must map weather kinds to chances');
    expect(result.noName).toContain('weather kind fair needs a name');
    expect(result.unknownField).toContain('unknown field harvest');
    expect(result.badMult).toContain('harvestMult must be a number above 0');
    expect(result.badMult).toContain('marchMult must be a number above 0');
    expect(result.badFlag).toContain('hardship must be true or false');
    expect(result.badSea).toContain('seaRisk must be a number from 0 to 1');
    expect(result.badTint).toContain('tint must be a #rrggbb colour');
    expect(result.badSite).toContain('siteCapacity must map water, grazing or launching');
    expect(result.badBattle).toContain('battleFactors must map battle classes');
    expect(result.modFault).toContain('unknown weather kind monsoon');
    expect(result.applied).toContain('needs four seasons of chances');
    expect(result.pure).toBe(true);
  });

test('the tables of the weather of the day are valid, bad rows are refused with their path, and a zone needs no snow share',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      function copy(value) { return JSON.parse(JSON.stringify(value)); }
      function faults(edit) {
        const t = { kinds:copy(FBDATA.dayWeatherKinds), timing:copy(FBDATA.dayWeather),
          weather:copy(FBDATA.weatherKinds), zones:copy(FBDATA.climateZones) };
        edit(t);
        return FB.dayWeatherFaults(t.kinds, t.timing, t.weather, t.zones);
      }
      function zone(name, snowShare) {
        const row = { name:name, seasons:['spring', 'summer', 'autumn', 'winter'],
          weather:[{ fair:1 }, { fair:1 }, { fair:1 }, { wet:1 }] };
        if (snowShare) row.snowShare = snowShare;
        return row;
      }
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const refused = {
        'dayWeather.steps':faults(function (t) { t.timing.steps = 2.5; }),
        'dayWeather.frontDegrees':faults(function (t) { t.timing.frontDegrees = 0; }),
        'dayWeather.snowLiesSteps':faults(function (t) { delete t.timing.snowLiesSteps; }),
        'dayWeather.fronts':faults(function (t) { t.timing.fronts = 3; }),
        'dayWeatherKinds.rain.name':faults(function (t) { t.kinds.rain.name = ''; }),
        'dayWeatherKinds.rain.wash':faults(function (t) { t.kinds.rain.wash = 'blue'; }),
        'dayWeatherKinds.rain.land':faults(function (t) { t.kinds.rain.land = 2; }),
        'dayWeatherKinds.clear':faults(function (t) { t.kinds.clear.land = 0.2; }),
        'dayWeatherKinds.rain.asSnow':faults(function (t) { t.kinds.rain.asSnow = 'hail'; }),
        'dayWeatherKinds.frost.asSnow':faults(function (t) { t.kinds.frost.asSnow = 'frost'; }),
        'dayWeatherKinds.storm.asSnow':faults(function (t) { t.kinds.storm.asSnow = 'rain'; }),
        'dayWeatherKinds.snow.lying.sea':faults(function (t) { delete t.kinds.snow.lying.sea; }),
        'dayWeatherKinds.snow.lying.drainMult':faults(function (t) { t.kinds.snow.lying.drainMult = 5; }),
        'dayWeatherKinds.clear.thaw.steps':faults(function (t) { t.kinds.clear.thaw.steps = 0; }),
        'dayWeatherKinds.storm.marchMult':faults(function (t) { t.kinds.storm.marchMult = 0; }),
        'dayWeatherKinds.storm.battleFactors.missile':faults(function (t) {
          t.kinds.storm.battleFactors = { missile:5 };
        }),
        'dayWeatherKinds.storm.harvestMult':faults(function (t) { t.kinds.storm.harvestMult = 1; }),
        'weatherKinds.wet.days.hail':faults(function (t) { t.weather.wet.days.hail = 1; }),
        'weatherKinds.wet.days.rain':faults(function (t) { t.weather.wet.days.rain = -1; }),
        'weatherKinds.wet.days':faults(function (t) { t.weather.wet.days = { rain:0 }; }),
        'climateZones.steppe.snowShare':faults(function (t) { t.zones.steppe.snowShare = [0, 0, 1]; }),
        'climateZones.steppe.snowShare[3]':faults(function (t) { t.zones.steppe.snowShare[3] = 1.5; })
      };
      const accepted = {
        shipped:faults(function () {}),
        effects:faults(function (t) {
          t.kinds.rain.marchMult = 1.4; t.kinds.frost.drainMult = 1.2;
          t.kinds.storm.battleFactors = { missile:0.8 };
          t.kinds.snow.lying.marchMult = 1.2; t.kinds.snow.lying.battleFactors = { cavalry:0.9 };
        }),
        noSnowShare:faults(function (t) { delete t.zones.steppe.snowShare; }),
        noDays:faults(function (t) { delete t.weather.wet.days; })
      };
      const badMod = FB.mods.validate(copy({ climateZones:{ e2e_cold:zone('Cold', [0, 0, 0, 2]) } })).join(' | ');
      const pure = JSON.stringify(FBDATA) === before && FB.getRngState() === rng && FB.getUidCounter() === uid;
      // real JSON imports: a zone that names no snow share and one that does
      FB.mods.apply(copy({ climateZones:{ e2e_plain:zone('Plain'), e2e_snowy:zone('Snowy', [0, 0, 0, 1]) } }));
      return { refused:refused, accepted:accepted, badMod:badMod, pure:pure,
        plain:FBDATA.climateZones.e2e_plain.snowShare === undefined,
        snowy:FBDATA.climateZones.e2e_snowy.snowShare, after:FB.validateClimateData() };
    });
    Object.keys(result.refused).forEach(function (path) {
      expect(result.refused[path], path).toEqual(['Invalid data at ' + path + '.']);
    });
    expect(result.accepted).toEqual({ shipped:[], effects:[], noSnowShare:[], noDays:[] });
    expect(result.badMod).toContain('climateZones.e2e_cold.snowShare[3]');
    expect(result.pure).toBe(true);
    expect(result.plain).toBe(true);
    expect(result.snowy).toEqual([0, 0, 0, 1]);
    expect(result.after).toEqual([]);
  });

test('weather is derived from the seed, survives save and load, and adds nothing to the save',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      function snapshot(s) {
        return FB.world.provs.map(function (pr) {
          const forecast = FB.weatherForecast(s, pr.id);
          return [pr.id, FB.weatherAt(s, pr.id), forecast ? forecast.kind : null];
        });
      }
      FB.save.serialize();
      const savedText = FB.save.serialize();
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const oldState = FB.state;
      FB.weatherReset();
      const first = snapshot(FB.state);
      const pid = FB.state.player.provinceId;
      const summers = [];
      for (let year = FB.state.date.year; year < FB.state.date.year + 20; year++) {
        summers.push(FB.weatherKindAt(FB.state, pid, year, 1));
      }
      const afterText = FB.save.serialize();
      const drawsUnchanged = FB.getRngState() === rng && FB.getUidCounter() === uid;

      // Rebuild cost of one season, averaged over several rebuilds.
      const counties = FB.world.provs.length, runs = 5;
      let total = 0;
      for (let i = 0; i < runs; i++) {
        FB.weatherReset();
        const started = performance.now();
        FB.weatherAt(FB.state, pid);
        total += performance.now() - started;
      }

      FB.save.restore(JSON.parse(savedText));
      const restoredState = FB.state;
      const restored = snapshot(FB.state);

      const seed = FB.state.seed, parts = String(seed).split('-');
      parts[0] = parts[0] === 'WEATHERB' ? 'WEATHERC' : 'WEATHERB';
      let other;
      try {
        FB.state.seed = parts.join('-');
        other = snapshot(FB.state);
      } finally {
        FB.state.seed = seed;
      }
      const sameAgain = snapshot(FB.state);
      const differing = first.filter(function (row, i) {
        return row[1] !== other[i][1] || row[2] !== other[i][2];
      }).length;
      const saved = JSON.parse(savedText);
      return {
        counties:counties, withWeather:first.filter(function (row) { return row[1]; }).length,
        withForecast:first.filter(function (row) { return row[2]; }).length,
        kinds:first.map(function (row) { return row[1]; }).filter(function (kind, i, list) {
          return kind && list.indexOf(kind) === i;
        }),
        summers:summers.filter(function (kind, i) { return summers.indexOf(kind) === i; }),
        saveUnchanged:savedText === afterText, drawsUnchanged:drawsUnchanged,
        stateKeys:Object.keys(saved.state).filter(function (key) { return /weather/i.test(key); }),
        newState:restoredState !== oldState,
        restoredSame:JSON.stringify(restored) === JSON.stringify(first),
        sameAgain:JSON.stringify(sameAgain) === JSON.stringify(first),
        differing:differing,
        rebuildMs:total / runs,
        sheetWeather:(function () {
          FB.ui.selectProvince(pid);
          const weather = document.querySelector('#tab-prov [data-county-weather="' + pid + '"]');
          const forecast = document.querySelector('#tab-prov [data-county-forecast="' + pid + '"]');
          const label = weather && weather.closest('.land-kv').querySelector('span').textContent.trim();
          const next = FB.weatherForecast(FB.state, pid);
          return {
            label:label,
            weather:weather ? weather.textContent.trim() : null,
            expected:FB.weatherKindName(FB.state, FB.weatherAt(FB.state, pid)),
            forecastLabel:forecast && forecast.closest('.land-kv').querySelector('span').textContent.trim(),
            forecast:forecast ? forecast.textContent.trim() : null,
            expectedForecast:FB.seasonKindName(FB.state, FB.seasonKindAt(pid, next.season)) + ': ' +
              FB.weatherKindName(FB.state, next.kind)
          };
        })()
      };
    });
    const line = 'weather season rebuild: ' + result.rebuildMs.toFixed(2) + ' ms for ' +
      result.counties + ' counties';
    console.log(line);
    testInfo.annotations.push({ type:'weather-rebuild', description:line });
    expect(result.withWeather).toBe(result.counties);
    expect(result.withForecast).toBe(result.counties);
    expect(result.kinds.length).toBeGreaterThan(1);
    expect(result.summers.length).toBeGreaterThan(1);
    expect(result.saveUnchanged).toBe(true);
    expect(result.drawsUnchanged).toBe(true);
    expect(result.stateKeys).toEqual([]);
    expect(result.newState).toBe(true);
    expect(result.restoredSame).toBe(true);
    expect(result.sameAgain).toBe(true);
    expect(result.differing).toBeGreaterThan(result.counties / 5);
    expect(result.sheetWeather.label).toBe('Weather this season');
    expect(result.sheetWeather.weather).toBe(result.sheetWeather.expected);
    expect(result.sheetWeather.forecastLabel).toBe('Forecast');
    expect(result.sheetWeather.forecast).toBe(result.sheetWeather.expectedForecast);
  });

test('the weather of the day is the same after a load and after a skip, draws nothing and adds nothing to the save',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const start = { year:FB.state.date.year, season:FB.state.date.season };
      function on(day, later) {
        const t = start.year * 4 + start.season + (later || 0);
        return { year:Math.floor(t / 4), season:t % 4, day:day };
      }
      // A scratch state at another date, so no day is simulated.
      function read(date) {
        const s = Object.assign({}, FB.state, { date:date });
        return FB.world.provs.map(function (pr) { return FB.dayWeatherAt(s, pr.id); }).join(',');
      }
      FB.save.serialize();
      const savedText = FB.save.serialize();
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      FB.weatherReset();
      const walked = [], steps = [];
      for (let day = 1; day <= 90; day++) {
        walked.push(read(on(day)));
        steps.push(FB.dayWeatherStep(on(day)));
      }
      const nextSeason = read(on(1, 1));
      const again = read(on(1));
      // A skip reads only the day it lands on.
      FB.weatherReset();
      const skippedSeason = read(on(1, 1));
      FB.weatherReset();
      const skippedDay = read(on(60));
      const drawsUnchanged = FB.getRngState() === rng && FB.getUidCounter() === uid;
      const saveUnchanged = FB.save.serialize() === savedText;

      const oldState = FB.state;
      FB.save.restore(JSON.parse(savedText));
      const loaded = read(on(60));

      const seed = FB.state.seed, parts = String(seed).split('-');
      parts[0] = parts[0] === 'WEATHERB' ? 'WEATHERC' : 'WEATHERB';
      let other;
      try {
        FB.state.seed = parts.join('-');
        other = read(on(60));
      } finally {
        FB.state.seed = seed;
      }
      const first = walked[59].split(','), second = other.split(',');
      return {
        counties:first.length,
        withWeather:first.filter(function (kind) { return !!kind; }).length,
        differing:first.filter(function (kind, i) { return kind !== second[i]; }).length,
        distinctSteps:steps.filter(function (step, i) { return steps.indexOf(step) === i; }).length,
        rising:steps.every(function (step, i) {
          return i === 0 || step === steps[i - 1] || step === steps[i - 1] + 1;
        }),
        seasonStartsStep:FB.dayWeatherStep(on(1, 1)) === steps[89] + 1,
        sameInStep:steps.every(function (step, i) {
          return i === 0 || step !== steps[i - 1] || walked[i] === walked[i - 1];
        }),
        moves:walked.some(function (row) { return row !== walked[0]; }),
        again:again === walked[0], skippedDay:skippedDay === walked[59],
        skippedSeason:skippedSeason === nextSeason,
        newState:FB.state !== oldState, loaded:loaded === walked[59],
        drawsUnchanged:drawsUnchanged, saveUnchanged:saveUnchanged,
        stateKeys:Object.keys(JSON.parse(savedText).state).filter(function (key) { return /weather/i.test(key); })
      };
    });
    expect(result.withWeather).toBe(result.counties);
    expect(result.differing).toBeGreaterThan(result.counties / 5);
    expect(result.distinctSteps).toBe(36);
    expect(result.rising).toBe(true);
    expect(result.seasonStartsStep).toBe(true);
    expect(result.sameInStep).toBe(true);
    expect(result.moves).toBe(true);
    expect(result.again).toBe(true);
    expect(result.skippedDay).toBe(true);
    expect(result.skippedSeason).toBe(true);
    expect(result.newState).toBe(true);
    expect(result.loaded).toBe(true);
    expect(result.drawsUnchanged).toBe(true);
    expect(result.saveUnchanged).toBe(true);
    expect(result.stateKeys).toEqual([]);
  });

test('kinds of day come up as often as their odds, change about once a week, and follow a JSON mod',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, provs = FB.world.provs;
      const perSeason = FBDATA.dayWeather.steps, year0 = s.date.year;
      /* Seen and expected shares over whole years of steps, read without
         simulating a day. The expected share follows the weather kind each
         county has in each season. */
      function survey(years) {
        const seen = {}, wanted = {}, last = [];
        let total = 0, pairs = 0, changes = 0, none = 0, ms = 0;
        function add(table, id, value) { if (value > 0) table[id] = (table[id] || 0) + value; }
        for (let t = year0 * 4; t < (year0 + years) * 4; t++) {
          const season = t % 4;
          provs.forEach(function (pr) {
            const kind = FB.weatherKind(FB.weatherKindAt(s, pr.id, Math.floor(t / 4), season));
            if (!kind || !kind.days) return;
            const zone = FB.climateZone(FB.climateZoneOf(pr.id));
            const snow = zone.snowShare ? zone.snowShare[season] : 0;
            let sum = 0;
            Object.keys(kind.days).forEach(function (id) { sum += kind.days[id]; });
            Object.keys(kind.days).forEach(function (id) {
              const share = kind.days[id] / sum * perSeason, asSnow = FBDATA.dayWeatherKinds[id].asSnow;
              add(wanted, id, asSnow ? share * (1 - snow) : share);
              if (asSnow) add(wanted, asSnow, share * snow);
            });
          });
          for (let step = t * perSeason; step < (t + 1) * perSeason; step++) {
            const started = performance.now();
            FB.dayWeatherKindAt(s, provs[0].id, step);
            ms += performance.now() - started;
            for (let n = 0; n < provs.length; n++) {
              const kind = FB.dayWeatherKindAt(s, provs[n].id, step);
              if (!kind) { none++; continue; }
              seen[kind] = (seen[kind] || 0) + 1;
              total++;
              if (last[n]) { pairs++; if (last[n] !== kind) changes++; }
              last[n] = kind;
            }
          }
        }
        [seen, wanted].forEach(function (table) {
          Object.keys(table).forEach(function (id) { table[id] /= total; });
        });
        return { seen:seen, wanted:wanted, none:none, total:total,
          stepMs:ms / (years * 4 * perSeason),
          perWeek:pairs ? changes / pairs * perSeason * 7 / 90 : 0 };
      }
      function season(index) {
        const seen = {};
        for (let step = 0; step < perSeason; step++) {
          provs.forEach(function (pr) {
            seen[FB.dayWeatherKindAt(s, pr.id, (year0 * 4 + index) * perSeason + step)] = true;
          });
        }
        return Object.keys(seen).sort();
      }
      const shipped = survey(4);
      const rng = FB.getRngState();
      function zone(fields) {
        // a real JSON import replaces the zone every county of this start has
        FB.mods.apply(JSON.parse('{"climateZones":{"northern_temperate":{"name":"Northern temperate",' +
          '"seasons":["spring","summer","autumn","winter"]' + fields + '}}}'));
        FB.weatherReset();
      }
      const wet = ',"weather":[{"wet":1},{"wet":1},{"hard_frost":1},{"drought":1}]';
      zone(wet + ',"snowShare":[1,0,0,0]');
      const allSnow = season(0), noSnow = season(1), frost = season(2);
      zone(wet);
      const withoutShare = season(0);
      zone('');
      const without = survey(1), today = FB.dayWeatherAt(s, provs[0].id);
      return { shipped:shipped, allSnow:allSnow, noSnow:noSnow, frost:frost, withoutShare:withoutShare,
        withoutTotal:without.total, withoutNone:without.none, today:today,
        counties:provs.length, perYear:4 * perSeason, rng:FB.getRngState() === rng };
    });
    const line = 'weather of the day: ' + result.shipped.stepMs.toFixed(2) + ' ms a step for ' +
      result.counties + ' counties, ' + result.shipped.perWeek.toFixed(2) + ' changes a week';
    console.log(line);
    testInfo.annotations.push({ type:'day-weather-step', description:line });
    expect(result.shipped.none).toBe(0);
    expect(Object.keys(result.shipped.seen).sort()).toEqual(['clear', 'frost', 'rain', 'snow', 'storm']);
    Object.keys(result.shipped.wanted).forEach(function (kind) {
      expect(Math.abs((result.shipped.seen[kind] || 0) - result.shipped.wanted[kind]),
        kind + ' ' + JSON.stringify(result.shipped)).toBeLessThan(0.03);
    });
    expect(result.shipped.perWeek).toBeGreaterThan(0.8);
    expect(result.shipped.perWeek).toBeLessThan(1.3);
    expect(result.allSnow).toEqual(['clear', 'snow', 'storm']);
    expect(result.noSnow).toEqual(['clear', 'rain', 'storm']);
    expect(result.frost).toEqual(['clear', 'frost', 'rain', 'storm']);
    expect(result.withoutShare).toEqual(['clear', 'rain', 'storm']);
    // a zone without weather has no weather of the day
    expect(result.withoutTotal).toBe(0);
    expect(result.withoutNone).toBe(result.counties * result.perYear);
    expect(result.today).toBe(null);
    expect(result.rng).toBe(true);
  });

test('snow lies until a thaw, and a loaded game agrees across a season and a year',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const provs = FB.world.provs, perSeason = FBDATA.dayWeather.steps, back = FBDATA.dayWeather.snowLiesSteps;
      const year0 = FB.state.date.year;
      // A scratch state on the first day of a step, so no day is simulated.
      function on(step) {
        const t = Math.floor(step / perSeason);
        return Object.assign({}, FB.state, { date:{ year:Math.floor(t / 4), season:t % 4,
          day:Math.ceil((step - t * perSeason) * 90 / perSeason) + 1 } });
      }
      function lies(step) {
        const s = on(step);
        return provs.map(function (pr) { return FB.snowLiesAt(s, pr.id); });
      }
      function days(step) {
        const s = on(step);
        return provs.map(function (pr) { return FB.dayWeatherAt(s, pr.id); });
      }
      FB.save.serialize();
      const savedText = FB.save.serialize();
      const rng = FB.getRngState(), uid = FB.getUidCounter();

      // Two years from spring to spring, step by step as a running game reads them.
      const first = year0 * 4 * perSeason, last = first + 8 * perSeason + back;
      const kinds = {}, ground = {};
      const dated = FB.dayWeatherStep(on(first + 1).date) === first + 1 &&
        FB.dayWeatherStep(on(first + perSeason - 1).date) === first + perSeason - 1;
      FB.weatherReset();
      for (let step = first; step <= last; step++) { kinds[step] = days(step); ground[step] = lies(step); }

      const cases = { snow:0, rain:0, storm:0, frost:0, oneClear:0, coldClear:0, mildClear:0, forgotten:0 };
      const wrong = [];
      function check(name, holds) {
        cases[name]++;
        if (!holds && wrong.length < 5) wrong.push(name);
      }
      for (let step = first + back; step <= last; step++) {
        const season = Math.floor(step / perSeason) % 4;
        provs.forEach(function (pr, n) {
          const today = kinds[step][n], before = kinds[step - 1][n], earlier = kinds[step - 2][n];
          const now = ground[step][n];
          const share = FB.climateZone(FB.climateZoneOf(pr.id)).snowShare[season];
          let fell = false;
          for (let k = 0; k <= back; k++) if (kinds[step - k][n] === 'snow') fell = true;
          if (!fell) check('forgotten', now === null);
          if (today === 'snow') check('snow', now === 'snow');
          if (today === 'rain') check('rain', now === null);
          if (today === 'storm') check('storm', now === null);
          if (today === 'frost' && before === 'snow') check('frost', now === 'snow');
          if (today === 'clear' && before === 'snow') check('oneClear', now === 'snow');
          if (today === 'clear' && before === 'clear' && earlier === 'snow') {
            if (share < 0.35) check('mildClear', now === null);
            else check('coldClear', now === 'snow');
          }
        });
      }

      // Around each turn of a season, two of them the turn of a year.
      const turns = [];
      for (let t = 1; t <= 8; t++) {
        for (let k = 0; k < back; k++) turns.push(first + t * perSeason + k);
      }
      const fresh = turns.filter(function (step) {
        FB.weatherReset();
        return lies(step).join() !== ground[step].join();
      });
      const acrossYear = ground[first + 4 * perSeason].some(function (kind, n) {
        return kind === 'snow' && kinds[first + 4 * perSeason][n] !== 'snow';
      });
      const drawsUnchanged = FB.getRngState() === rng && FB.getUidCounter() === uid;
      const saveUnchanged = FB.save.serialize() === savedText;
      const oldState = FB.state;
      FB.save.restore(JSON.parse(savedText));
      FB.weatherReset();
      const loaded = lies(first + 4 * perSeason).join() === ground[first + 4 * perSeason].join();
      const newState = FB.state !== oldState;

      // a real JSON import: the same zone without a snow share has no snow to lie
      FB.mods.apply(JSON.parse('{"climateZones":{"northern_temperate":{"name":"Northern temperate",' +
        '"seasons":["spring","summer","autumn","winter"],' +
        '"weather":[{"wet":1},{"wet":1},{"wet":1},{"wet":1}]}}}'));
      FB.weatherReset();
      const bare = lies(first + 4 * perSeason).every(function (kind) { return kind === null; });
      return { dated:dated, cases:cases, wrong:wrong, fresh:fresh, acrossYear:acrossYear, loaded:loaded,
        newState:newState, drawsUnchanged:drawsUnchanged, saveUnchanged:saveUnchanged, bare:bare };
    });
    expect(result.dated).toBe(true);
    expect(result.wrong).toEqual([]);
    Object.keys(result.cases).forEach(function (name) {
      expect(result.cases[name], name).toBeGreaterThan(0);
    });
    expect(result.fresh).toEqual([]);
    expect(result.acrossYear).toBe(true);
    expect(result.newState).toBe(true);
    expect(result.loaded).toBe(true);
    expect(result.drawsUnchanged).toBe(true);
    expect(result.saveUnchanged).toBe(true);
    expect(result.bare).toBe(true);
  });

test('the county sheet names today’s weather, follows its step and the season while days pass, and shows none without weather',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const staged = await page.evaluate(function () {
      const perSeason = FBDATA.dayWeather.steps, winter = { year:FB.state.date.year, season:3 };
      function day(step) { return Math.ceil(step * 90 / perSeason) + 1; }
      function on(step) {
        return Object.assign({}, FB.state, { date:Object.assign({}, winter, { day:day(step) }) });
      }
      FB.game.setPaused(true);
      // a winter day on which snow lies under another kind of day, after a different day
      let found = null;
      for (let step = 1; step < perSeason && !found; step++) {
        const s = on(step), before = on(step - 1);
        FB.world.provs.some(function (pr) {
          const kind = FB.dayWeatherAt(s, pr.id), lies = FB.snowLiesAt(s, pr.id);
          if (pr.wasteland || !lies || lies === kind ||
              FB.dayWeatherText(s, pr.id) === FB.dayWeatherText(before, pr.id)) return false;
          found = { pid:pr.id, before:FB.dayWeatherText(before, pr.id), beforeDay:day(step - 1),
            after:FBDATA.dayWeatherKinds[kind].name + ' · Snow on the ground', afterDay:day(step) };
          return true;
        });
      }
      if (!found) return null;
      Object.assign(FB.state.date, winter, { day:found.beforeDay });
      FB.ui.selectProvince(found.pid);
      // The pause asked for an ordinary refresh; let it be drawn before the ticks.
      return new Promise(function (resolve) {
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          const rows = document.querySelector('#tab-prov [data-county-season-rows="' + found.pid + '"]');
          window.__weatherRows = { rows:rows, season:rows.querySelector('[data-county-weather-card]'), reads:0 };
          const text = FB.dayWeatherText;
          FB.dayWeatherText = function (state, id) { window.__weatherRows.reads++; return text(state, id); };
          resolve(found);
        }); });
      });
    });
    expect(staged).not.toBeNull();
    const tab = page.locator('#tab-prov');
    const today = tab.locator('[data-county-today="' + staged.pid + '"]');
    await expect(today).toHaveText(staged.before);
    await expect(tab.locator('.land-kv').filter({ has:page.locator('[data-county-today]') }).locator('span').first())
      .toHaveText('Weather today');

    // The refresh is drawn in the next frame; the second frame is after it.
    async function liveTick(date) {
      return page.evaluate(function (next) {
        Object.assign(FB.state.date, next);
        const rng = FB.getRngState(), reads = window.__weatherRows.reads;
        FB.ui.refresh({ liveTick:true });
        return new Promise(function (resolve) {
          requestAnimationFrame(function () { requestAnimationFrame(function () {
            const shown = window.__weatherRows;
            resolve({ reads:shown.reads - reads, pure:FB.getRngState() === rng,
              kept:document.contains(shown.rows), seasonKept:document.contains(shown.season) });
          }); });
        });
      }, date);
    }
    // a new step changes the text and nothing else, the next day in it reads nothing
    expect(await liveTick({ day:staged.afterDay })).toEqual({ reads:1, pure:true, kept:true, seasonKept:true });
    await expect(today).toHaveText(staged.after);
    // its Details follow, and every shipped kind of day changes the march
    const effects = await page.evaluate(function (pid) {
      return FB.dayWeatherEffectsText(FB.state, pid);
    }, staged.pid);
    expect(effects).toContain('march ');
    await expect(tab.locator('[data-county-today-details="' + staged.pid + '"]')).toContainText(staged.after);
    await expect(tab.locator('[data-county-today-effects="' + staged.pid + '"]')).toHaveText(effects);
    expect(await liveTick({ day:staged.afterDay + 1 })).toEqual({ reads:0, pure:true, kept:true, seasonKept:true });
    await expect(today).toHaveText(staged.after);

    // a new season brings all the rows up to date and keeps open Details
    const info = tab.locator('[data-county-weather-card="' + staged.pid + '"] .settcard-info');
    await info.dispatchEvent('click');
    await expect(info).toHaveAttribute('aria-expanded', 'true');
    const turned = await liveTick({ year:await page.evaluate(function () { return FB.state.date.year + 1; }),
      season:0, day:1 });
    expect(turned).toEqual({ reads:1, pure:true, kept:true, seasonKept:false });
    const expected = await page.evaluate(function (pid) {
      return { today:FB.dayWeatherText(FB.state, pid), season:FB.weatherText(FB.state, pid),
        forecast:FB.weatherForecastText(FB.state, pid), local:FB.localSeasonText(FB.state, pid) };
    }, staged.pid);
    await expect(today).toHaveText(expected.today);
    await expect(tab.locator('[data-county-weather="' + staged.pid + '"]')).toHaveText(expected.season);
    await expect(tab.locator('[data-county-forecast="' + staged.pid + '"]')).toHaveText(expected.forecast);
    await expect(tab.locator('[data-county-season-rows]')).toContainText(expected.local);
    await expect(info).toHaveAttribute('aria-expanded', 'true');
    await expect(tab.locator('[data-county-weather-details="' + staged.pid + '"]')).not.toHaveClass(/hidden/);

    // a real JSON import: a climate zone without weather leaves the rows out
    await page.evaluate(function (pid) {
      const id = FB.climateZoneOf(pid), zones = {};
      zones[id] = { name:'Still air', seasons:FB.climateZone(id).seasons };
      FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:zones })));
      FB.weatherReset();
      FB.ui.selectProvince(pid);
    }, staged.pid);
    await expect(tab.locator('[data-county-season-rows]')).toContainText('Still air');
    await expect(tab.locator('[data-county-today], [data-county-weather], [data-county-forecast]')).toHaveCount(0);
  });

test('the expected factor is the season factor without day effects and the average of the days with them',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, provs = FB.world.provs, perSeason = FBDATA.dayWeather.steps;
      const zones = Object.keys(FBDATA.climateZones), weather = Object.keys(FBDATA.weatherKinds);
      const classes = Object.keys(FBDATA.unitClasses);
      // the battle factor a record gives a class: by its id, else by its role
      function battle(record, id) {
        const factors = record.battleFactors || {}, role = FBDATA.unitClasses[id].role;
        return factors[id] !== undefined ? factors[id] : factors[role] !== undefined ? factors[role] : 1;
      }
      const table = FBDATA.dayWeatherKinds, unequal = [];
      // the shipped days are covered by weather-march, weather-supply and weather-battle.spec.js
      Object.keys(table).forEach(function (id) {
        delete table[id].marchMult; delete table[id].drainMult; delete table[id].battleFactors;
      });
      delete table.snow.lying.marchMult;
      FB.weatherReset();
      weather.forEach(function (kind) {
        zones.forEach(function (zone) {
          for (let season = 0; season < 4; season++) {
            ['marchMult', 'drainMult', 'harvestMult'].forEach(function (field) {
              const own = FBDATA.weatherKinds[kind][field];
              if (FB.weatherExpectedFactor(kind, zone, season, field) !== (own === undefined ? 1 : own)) {
                unequal.push([kind, zone, season, field].join(' '));
              }
            });
            classes.forEach(function (id) {
              if (FB.weatherExpectedFactor(kind, zone, season, 'battleFactors', id) !==
                  battle(FBDATA.weatherKinds[kind], id)) unequal.push([kind, zone, season, id].join(' '));
            });
          }
        });
      });
      const none = FB.weatherExpectedFactor('no_such_kind', zones[0], 0, 'marchMult');

      const rng = FB.getRngState();
      FBDATA.weatherKinds.wet.marchMult = 1.35;
      table.clear.marchMult = 0.8;
      table.rain.marchMult = 1.5;
      table.snow.marchMult = 1.6;
      table.snow.lying.marchMult = 1.5;
      table.storm.battleFactors = { missile:0.5 };
      FB.weatherReset();
      const missile = classes.filter(function (id) { return FBDATA.unitClasses[id].role === 'missile'; })[0];
      // fair days are 74 clear, 21 rain and 5 storm; no snow falls in summer
      const summer = FB.weatherExpectedFactor('fair', 'northern_temperate', 1, 'marchMult');
      const summerWet = FB.weatherExpectedFactor('wet', 'northern_temperate', 1, 'marchMult');
      const shot = FB.weatherExpectedFactor('fair', 'northern_temperate', 1, 'battleFactors', missile);

      // Winters of eight years, day by day on the map, against the average.
      let seen = 0, wanted = 0, count = 0, lying = 0;
      for (let year = s.date.year; year < s.date.year + 8; year++) {
        const first = (year * 4 + 3) * perSeason;
        for (let step = first + FBDATA.dayWeather.snowLiesSteps; step < first + perSeason; step++) {
          const day = Math.ceil((step - first) * 90 / perSeason) + 1;
          const at = Object.assign({}, s, { date:{ year:year, season:3, day:day } });
          provs.forEach(function (pr) {
            const kind = FB.weatherAt(at, pr.id), today = FB.dayWeatherAt(at, pr.id);
            const ground = FB.snowLiesAt(at, pr.id);
            const own = FBDATA.weatherKinds[kind].marchMult || 1;
            const covered = ground && ground !== today;
            if (covered) lying++;
            seen += own * (table[today].marchMult || 1) * (covered ? table[ground].lying.marchMult : 1);
            wanted += FB.weatherExpectedFactor(kind, FB.climateZoneOf(pr.id), 3, 'marchMult');
            count++;
          });
        }
      }
      return { unequal:unequal, none:none, summer:summer, summerWet:summerWet, shot:shot,
        seen:seen / count, wanted:wanted / count, lying:lying / count, rng:FB.getRngState() === rng };
    });
    expect(result.unequal).toEqual([]);
    expect(result.none).toBe(1);
    expect(result.summer).toBeCloseTo(0.74 * 0.8 + 0.21 * 1.5 + 0.05, 9);
    expect(result.summerWet).toBeCloseTo(1.35 * (0.2 * 0.8 + 0.66 * 1.5 + 0.14), 9);
    expect(result.shot).toBeCloseTo(0.95 + 0.05 * 0.5, 9);
    expect(result.lying).toBeGreaterThan(0.05);
    expect(Math.abs(result.seen - result.wanted), JSON.stringify(result)).toBeLessThan(0.04);
    expect(result.rng).toBe(true);
  });

test('neighbouring counties share weather more often than distant ones',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, provs = FB.world.provs, scale = FB.proj.scale;
      let near = 0, nearSame = 0, far = 0, farSame = 0;
      const year0 = s.date.year;
      for (let step = 0; step < 8; step++) {
        const year = year0 + Math.floor(step / 4), season = step % 4;
        for (let n = 0; n < provs.length; n++) {
          const pr = provs[n], kind = FB.weatherKindAt(s, pr.id, year, season);
          const adj = FB.world.adj[pr.id] || {};
          Object.keys(adj).forEach(function (other) {
            if (other <= pr.id || !FB.world.byId[other]) return;
            near++;
            if (FB.weatherKindAt(s, other, year, season) === kind) nearSame++;
          });
          const distant = provs[(n + Math.floor(provs.length / 2)) % provs.length];
          const dx = (distant.sx - pr.sx) / scale, dy = (distant.sy - pr.sy) / scale;
          if (dx * dx + dy * dy > 400) {
            far++;
            if (FB.weatherKindAt(s, distant.id, year, season) === kind) farSame++;
          }
        }
      }
      return { near:near, far:far, nearRate:nearSame / near, farRate:farSame / far };
    });
    expect(result.near).toBeGreaterThan(500);
    expect(result.far).toBeGreaterThan(500);
    expect(result.nearRate).toBeGreaterThan(result.farRate + 0.15);
  });

test('weather chances follow the zone table, shipped and from a JSON mod',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, provs = FB.world.provs;
      function frequencies(season, years) {
        const counts = {}, zones = {};
        let total = 0;
        for (let year = s.date.year; year < s.date.year + years; year++) {
          for (let n = 0; n < provs.length; n++) {
            const kind = FB.weatherKindAt(s, provs[n].id, year, season);
            if (!kind) continue;
            zones[FB.climateZoneOf(provs[n].id)] = true;
            counts[kind] = (counts[kind] || 0) + 1;
            total++;
          }
        }
        const share = {};
        Object.keys(counts).forEach(function (kind) { share[kind] = counts[kind] / total; });
        return { share:share, zones:Object.keys(zones), total:total };
      }
      function expected(zoneId, season) {
        const chances = FBDATA.climateZones[zoneId].weather[season];
        let total = 0;
        Object.keys(chances).forEach(function (kind) { total += chances[kind]; });
        const out = {};
        Object.keys(chances).forEach(function (kind) { if (chances[kind] > 0) out[kind] = chances[kind] / total; });
        return out;
      }
      const shipped = [];
      for (let season = 0; season < 4; season++) {
        const seen = frequencies(season, 30);
        shipped.push({ zones:seen.zones, seen:seen.share,
          expected:expected('northern_temperate', season) });
      }
      // A real JSON import replaces the zone's chances.
      const text = '{"climateZones":{"northern_temperate":{"name":"Northern temperate",' +
        '"seasons":["spring","summer","autumn","winter"],"weather":[' +
        '{"drought":1},{"wet":1,"storms":0},{"hard_frost":3,"fair":1},{"fair":1,"wet":1}]}}}';
      const rng = FB.getRngState();
      FB.mods.apply(JSON.parse(text));
      FB.weatherReset();
      const modded = [];
      for (let season = 0; season < 4; season++) {
        modded.push({ seen:frequencies(season, 30).share, expected:expected('northern_temperate', season) });
      }
      return { shipped:shipped, modded:modded, rng:FB.getRngState() === rng };
    });
    function close(seen, expectedShares, tolerance) {
      const kinds = Object.keys(seen).concat(Object.keys(expectedShares));
      kinds.forEach(function (kind) {
        expect(Math.abs((seen[kind] || 0) - (expectedShares[kind] || 0)),
          kind + ' ' + JSON.stringify(seen) + ' vs ' + JSON.stringify(expectedShares))
          .toBeLessThan(tolerance);
      });
    }
    result.shipped.forEach(function (row) {
      expect(row.zones).toEqual(['northern_temperate']);
      // Kinds a season lists no chance for never come up.
      Object.keys(row.seen).forEach(function (kind) { expect(row.expected[kind]).toBeGreaterThan(0); });
      close(row.seen, row.expected, 0.07);
    });
    expect(result.modded[0].seen).toEqual({ drought:1 });
    expect(result.modded[1].seen).toEqual({ wet:1 });
    close(result.modded[2].seen, { hard_frost:0.75, fair:0.25 }, 0.08);
    close(result.modded[3].seen, { fair:0.5, wet:0.5 }, 0.08);
    expect(result.rng).toBe(true);
  });
