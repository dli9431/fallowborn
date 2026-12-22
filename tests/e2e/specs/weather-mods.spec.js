'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/map_overlays.js', 'js/climate.js', 'js/schema.js', 'js/weather.js', 'js/mods.js',
  'js/events.js', 'js/map_overlays.js', 'js/map_icons.js', 'js/ui_panels.js', 'js/save.js', 'index.html'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { openGameWithMods } = require('../support/game/stored-mod');

/* The weather tables as mod keys (docs/MODDING.md, Weather tables in a mod):
   weatherKinds, dayWeatherKinds and climateEpisodes merge by id, dayWeather
   and weatherRules field by field. The shipped weather is compared with a
   second copy of its formula below, which holds the shipped numbers. */

test.describe.configure({ mode:'parallel' });

const KINDS = ['drought', 'fair', 'wet', 'storms', 'hard_frost'];
const DAYS = ['clear', 'rain', 'storm', 'snow', 'frost'];
const RULES = { frontDegrees:4, frontSeasons:2, driftDegrees:1.5,
  forecastBase:0.6, forecastPerSkill:0.03, forecastMax:0.95, forecastSkill:'ste',
  outlookStepMult:0.85 };

/* One zone for every county of the 867 world. */
function zone(weather, snowShare) {
  const row = { name:'Northern temperate', seasons:['spring', 'summer', 'autumn', 'winter'],
    weather:[weather, weather, weather, weather] };
  if (snowShare) row.snowShare = snowShare;
  return { northern_temperate:row };
}

/* A kind of season and a kind of day of its own, used by a zone and an event,
   and a shipped kind replaced whole. */
const ASH_MOD = {
  name:'Ash winds',
  weatherKinds:{
    e2e_ash:{ name:'Ash winds', harvestMult:0.7, marchMult:1.5, tint:'#8a7f78',
      days:{ clear:1, e2e_ashfall:1 } },
    fair:{ name:'Bright', harvestMult:1.1, days:{ clear:1 } }
  },
  dayWeatherKinds:{ e2e_ashfall:{ name:'Ashfall', marchMult:2, wash:'#6b625c', land:0.4, sea:0.1 } },
  climateZones:zone({ fair:1, e2e_ash:1 }),
  events:[{ id:'e2e_ash_event', title:'Grey fields', text:'Ash lies on the fields.',
    trigger:{ weatherKinds:['e2e_ash'] }, options:[{ label:'Sweep.', effects:{} }] }]
};

/* Only numbers and an episode. */
const NUMBERS_MOD = {
  name:'Slow skies',
  dayWeather:{ steps:18 },
  weatherRules:{ frontDegrees:9, frontSeasons:4, forecastBase:0.3, forecastPerSkill:0.01,
    forecastMax:0.5, forecastSkill:'lea' },
  climateEpisodes:{ e2e_dry_years:{ years:[860, 875], zones:{
    northern_temperate:[{ drought:200 }, { drought:200 }, { drought:200 }, { drought:200 }] } } }
};

/* Installs window.e2eSky: the second copy of the formula, and what the game
   says, for every county in four seasons from today. */
async function addSky(page) {
  await page.evaluate(function () {
    function hash(seed, i, j, k, salt) {
      let h = (seed ^ Math.imul(salt + 1, 0x27d4eb2d)) | 0;
      h = Math.imul(h ^ i, 0x9e3779b1); h ^= h >>> 16;
      h = Math.imul(h ^ j, 0x85ebca77); h ^= h >>> 13;
      h = Math.imul(h ^ k, 0xc2b2ae3d); h ^= h >>> 16;
      h = Math.imul(h, 0x27d4eb2d); h ^= h >>> 15;
      return (h >>> 0) / 4294967296;
    }
    function pick(ids, chances, u) {
      let total = 0, last = null;
      ids.forEach(function (id) { total += chances[id] || 0; });
      let at = u * total;
      for (let i = 0; i < ids.length; i++) {
        const w = chances[ids[i]] || 0;
        if (!(w > 0)) continue;
        last = ids[i];
        if (at < w) return last;
        at -= w;
      }
      return last;
    }
    function value(seed, X, Y, t, rules) {
      const x = (X - rules.driftDegrees * t) / rules.frontDegrees, y = Y / rules.frontDegrees;
      const z = t / rules.frontSeasons, ci = Math.floor(x), cj = Math.floor(y), ck = Math.floor(z);
      let best = Infinity, at = null;
      for (let i = ci - 1; i <= ci + 1; i++) {
        for (let j = cj - 1; j <= cj + 1; j++) {
          for (let k = ck - 1; k <= ck + 1; k++) {
            const a = i + hash(seed, i, j, k, 0) - x, b = j + hash(seed, i, j, k, 1) - y;
            const c = k + hash(seed, i, j, k, 2) - z, d = a * a + b * b + c * c;
            if (d < best) { best = d; at = [i, j, k]; }
          }
        }
      }
      return hash(seed, at[0], at[1], at[2], 3);
    }
    function seasons() {
      const d = FB.state.date, t = d.year * 4 + d.season;
      return [t, t + 1, t + 2, t + 3];
    }
    window.e2eSky = {
      wanted:function (ids, rules) {
        const seed = FB.hashSeed(FB.creationScope(FB.state, 'weather')) | 0, scale = FB.proj.scale;
        return seasons().map(function (t) {
          return FB.world.provs.map(function (pr) {
            const chances = FB.weatherChancesAt(FB.climateZoneOf(pr.id), Math.floor(t / 4), t % 4);
            return pick(ids, chances, value(seed, pr.sx / scale, pr.sy / scale, t, rules));
          }).join(',');
        });
      },
      actual:function () {
        return seasons().map(function (t) {
          return FB.world.provs.map(function (pr) {
            return FB.weatherKindAt(FB.state, pr.id, Math.floor(t / 4), t % 4);
          }).join(',');
        });
      },
      // next season's forecast with a keeper of this skill
      wantedForecast:function (ids, rules, skill) {
        const seed = FB.hashSeed(FB.creationScope(FB.state, 'weather')) | 0, t = seasons()[1];
        const accuracy = Math.min(rules.forecastMax, rules.forecastBase + rules.forecastPerSkill * skill);
        return FB.world.provs.map(function (pr) {
          const truth = FB.weatherKindAt(FB.state, pr.id, Math.floor(t / 4), t % 4);
          const others = Object.assign({}, FB.climateZone(FB.climateZoneOf(pr.id)).weather[t % 4]);
          delete others[truth];
          return hash(seed, pr.idx, t, 0, 4) < accuracy ? truth : pick(ids, others, hash(seed, pr.idx, t, 0, 5));
        }).join(',');
      },
      forecast:function (skill) {
        return FB.world.provs.map(function (pr) {
          return FB.weatherForecast(FB.state, pr.id, { skill:skill }).kind;
        }).join(',');
      },
      // the kinds of day of every county today
      today:function () {
        return FB.world.provs.map(function (pr) { return FB.dayWeatherAt(FB.state, pr.id); }).join(',');
      }
    };
  });
}

/* The weather before a save and after it is loaded again. */
async function saveAndLoad(page) {
  return page.evaluate(function () {
    const sky = window.e2eSky;
    const before = JSON.stringify([sky.actual(), sky.today(), sky.forecast(5)]);
    const text = FB.save.serialize(), old = FB.state;
    FB.save.restore(JSON.parse(text));
    FB.weatherReset();
    return { same:JSON.stringify([sky.actual(), sky.today(), sky.forecast(5)]) === before,
      loaded:FB.state !== old, stateKeys:Object.keys(JSON.parse(text).state).filter(function (key) {
        return /weather/i.test(key);
      }) };
  });
}

test('without a mod the weather and the forecasts are those of the shipped numbers, and an applied table counts at once',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await addSky(page);
    const result = await page.evaluate(function (input) {
      const sky = window.e2eSky, rng = FB.getRngState(), uid = FB.getUidCounter();
      const out = { rules:JSON.parse(JSON.stringify(FBDATA.weatherRules)), kinds:Object.keys(FBDATA.weatherKinds),
        days:Object.keys(FBDATA.dayWeatherKinds), signature:FB.mods.sig(),
        actual:sky.actual(), wanted:sky.wanted(input.kinds, input.rules),
        forecasts:[0, 7, 20].map(function (skill) {
          return sky.forecast(skill) === sky.wantedForecast(input.kinds, input.rules, skill);
        }) };
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      // a mod that names no weather table keeps its fingerprint when a shipped one changes
      const other = '{"seasonKinds":{"e2e_plain":{"name":"Plain"}}}', shipped = FBDATA.weatherRules;
      FB.mods.apply(JSON.parse(other));
      FB.mods.apply(JSON.parse(other));
      const plainMod = FB.mods.sig();
      FBDATA.weatherRules = Object.assign({}, shipped, { frontDegrees:9 });
      FB.mods.apply(JSON.parse(other));
      out.unnamed = FB.mods.sig() === plainMod;
      FBDATA.weatherRules = shipped;
      // no FB.weatherReset here: applying a mod drops what was worked out
      out.back = JSON.stringify(sky.actual()) === JSON.stringify(out.actual);
      FB.mods.apply(JSON.parse('{"weatherRules":{"frontDegrees":9}}'));
      out.named = FB.mods.sig() !== plainMod;
      const wide = Object.assign({}, input.rules, { frontDegrees:9 });
      out.wide = JSON.stringify(sky.actual()) === JSON.stringify(sky.wanted(input.kinds, wide));
      out.moved = JSON.stringify(sky.actual()) !== JSON.stringify(out.actual);
      out.kept = FBDATA.weatherRules.frontSeasons;
      FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:input.wetZone })));
      out.wet = sky.actual().join(',').split(',').every(function (kind) { return kind === 'wet'; });
      return out;
    }, { kinds:KINDS, rules:RULES, wetZone:zone({ wet:1 }) });
    expect(result.rules).toEqual(RULES);
    expect(result.kinds).toEqual(KINDS);
    expect(result.days).toEqual(DAYS);
    expect(result.signature).toBe('');
    expect(result.actual).toEqual(result.wanted);
    expect(result.forecasts).toEqual([true, true, true]);
    expect(result.unnamed).toBe(true);
    expect(result.named).toBe(true);
    expect(result.back).toBe(true);
    expect(result.wide).toBe(true);
    expect(result.moved).toBe(true);
    expect(result.kept).toBe(2);
    expect(result.wet).toBe(true);
    expect(result.pure).toBe(true);
  });

test('a JSON mod adds a kind of season and a kind of day, for a zone, an event, marches and the map',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, JSON.stringify(ASH_MOD));
    await startDeterministicGame(page);
    await addSky(page);
    const result = await page.evaluate(function (rules) {
      const s = FB.state, sky = window.e2eSky, provs = FB.world.provs;
      const kinds = Object.keys(FBDATA.weatherKinds), days = Object.keys(FBDATA.dayWeatherKinds);
      const out = { kinds:kinds, days:days, faults:FB.validateClimateData(), fair:FBDATA.weatherKinds.fair,
        rain:FBDATA.dayWeatherKinds.rain.marchMult,
        actual:JSON.stringify(sky.actual()) === JSON.stringify(sky.wanted(kinds, rules)) };
      const trigger = FB.eventById('e2e_ash_event').trigger, factors = {}, fires = {};
      provs.forEach(function (pr) {
        const season = FB.weatherAt(s, pr.id), today = FB.dayWeatherAt(s, pr.id);
        const key = season + ' ' + today, factor = FB.weatherFactor(s, pr.id, 'marchMult');
        if (factors[key] === undefined) factors[key] = factor;
        else if (Math.abs(factors[key] - factor) > 1e-9) factors[key] = 'differs';
        const passes = FB.checkTrigger(s, trigger, { locationId:pr.id });
        fires[season] = fires[season] === undefined || fires[season] === passes ? passes : 'differs';
      });
      out.factors = factors;
      out.fires = fires;
      out.expected = FB.weatherExpectedFactor('e2e_ash', 'northern_temperate', 0, 'marchMult');
      const ashen = provs.filter(function (pr) {
        return !pr.wasteland && FB.weatherAt(s, pr.id) === 'e2e_ash' && FB.dayWeatherAt(s, pr.id) === 'e2e_ashfall';
      })[0].id;
      FB.ui.selectProvince(ashen);
      out.sheet = [document.querySelector('#tab-prov [data-county-weather]').textContent.trim(),
        document.querySelector('#tab-prov [data-county-today]').textContent.trim()];
      // no row of FBDATA.mapOverlays names the kind: calm on the map, a color of its own in the view
      const O = FB.mapOverlays;
      FB.game.setPaused(true);
      O.setWeatherOn(true);
      O.finish();
      FB.map.centerOn(ashen, 4, true);
      FB.map.render();
      out.look = O.catalogFaults();
      FB.ui.setMapMode('weather');
      O.finish();
      FB.map.render();
      out.signs = O.signList().filter(function (sign) { return sign.id === 'e2e_ash'; }).length;
      function titles(rows) { return Array.prototype.map.call(document.querySelectorAll(rows), function (row) { return row.title; }); }
      out.key = titles('#map-key ul:not(.map-key-days) li');
      out.dayKey = titles('#map-key ul.map-key-days li');
      FB.ui.setMapMode('realm');
      return out;
    }, RULES);
    expect(result.faults).toEqual([]);
    // the replaced kind keeps its place, the new ones go last
    expect(result.kinds).toEqual(KINDS.concat(['e2e_ash']));
    expect(result.days).toEqual(DAYS.concat(['e2e_ashfall']));
    expect(result.fair).toEqual(ASH_MOD.weatherKinds.fair);
    expect(result.rain).toBe(1.41);
    expect(result.actual).toBe(true);
    expect(Object.keys(result.factors).sort()).toEqual(['e2e_ash clear', 'e2e_ash e2e_ashfall', 'fair clear']);
    expect(result.factors['fair clear']).toBeCloseTo(0.93, 9);
    expect(result.factors['e2e_ash clear']).toBeCloseTo(1.5 * 0.93, 9);
    expect(result.factors['e2e_ash e2e_ashfall']).toBeCloseTo(3, 9);
    expect(result.expected).toBeCloseTo(1.5 * (0.93 + 2) / 2, 9);
    expect(result.fires).toEqual({ fair:false, e2e_ash:true });
    expect(result.sheet).toEqual(['Ash winds', 'Ashfall']);
    expect(result.signs).toBe(0);
    expect(result.dayKey).toHaveLength(DAYS.length + 1);
    expect(result.dayKey).toContain('Ashfall');
    expect(result.look).toEqual([]);
    expect(result.key).toHaveLength(KINDS.length + 1);
    expect(result.key).toEqual(expect.arrayContaining(['Bright', 'Ash winds']));
    expect(await saveAndLoad(page)).toEqual({ same:true, loaded:true, stateKeys:[] });
  });

test('a JSON mod changes only the timing, the forecast and an episode',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, JSON.stringify(NUMBERS_MOD));
    await startDeterministicGame(page);
    await addSky(page);
    const result = await page.evaluate(function (input) {
      const s = FB.state, sky = window.e2eSky, date = s.date;
      const own = FB.climateZone('northern_temperate').weather[date.season];
      function step(day) { return FB.dayWeatherStep({ year:date.year, season:date.season, day:day }); }
      // a household steward for a moment: learning counts, not stewardship
      const retainers = s.player.retainers, family = s.player.familyOffices;
      const steward = s.chars[Object.keys(s.chars).sort().filter(function (id) {
        return !s.chars[id].dead && s.chars[id].id !== s.player.charId;
      })[0]], skills = steward.skills;
      steward.skills = Object.assign({}, skills, { ste:2, lea:14 });
      s.player.retainers = [{ charId:steward.id, office:'steward', pay:2, startedTurn:s.turn, unpaid:0 }];
      s.player.familyOffices = {};
      const keeper = FB.weatherKeeper(s), learning = FB.skillSnapshot(s, steward, 'lea');
      steward.skills = skills;
      s.player.retainers = retainers;
      s.player.familyOffices = family;
      return { faults:FB.validateClimateData(), kinds:Object.keys(FBDATA.weatherKinds),
        timing:JSON.parse(JSON.stringify(FBDATA.dayWeather)), rules:JSON.parse(JSON.stringify(FBDATA.weatherRules)),
        steps:[step(1) % 18, step(90) - step(1), step(5) - step(1), step(6) - step(1)],
        accuracy:[0, 10, 60].map(FB.weatherForecastAccuracy),
        keeper:[keeper.source, keeper.skill === learning && learning >= 10],
        episodes:[850, 867, 876].map(function (year) { return FB.climateEpisodesAt(year, 'northern_temperate'); }),
        drier:FB.weatherChancesAt('northern_temperate', 867, date.season).drought - (own.drought || 0),
        actual:JSON.stringify(sky.actual()) === JSON.stringify(sky.wanted(input.kinds, input.rules)),
        forecast:sky.forecast(7) === sky.wantedForecast(input.kinds, input.rules, 7) };
    }, { kinds:KINDS, rules:Object.assign({}, RULES, NUMBERS_MOD.weatherRules) });
    expect(result.faults).toEqual([]);
    expect(result.kinds).toEqual(KINDS);
    // the fields the mod does not name keep their shipped values
    expect(result.timing).toEqual({ steps:18, frontDegrees:3, frontSteps:1.5, driftDegrees:1.5, snowLiesSteps:6 });
    expect(result.rules).toEqual(Object.assign({}, RULES, NUMBERS_MOD.weatherRules));
    expect(result.steps).toEqual([0, 17, 0, 1]);
    expect(result.accuracy[0]).toBeCloseTo(0.3, 9);
    expect(result.accuracy[1]).toBeCloseTo(0.4, 9);
    expect(result.accuracy[2]).toBeCloseTo(0.5, 9);
    expect(result.keeper).toEqual(['household', true]);
    expect(result.episodes).toEqual([[], ['e2e_dry_years'], []]);
    expect(result.drier).toBe(200);
    expect(result.actual).toBe(true);
    expect(result.forecast).toBe(true);
    expect(await saveAndLoad(page)).toEqual({ same:true, loaded:true, stateKeys:[] });
  });

test('a bad weather row is refused with its name or path and changes nothing',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const before = JSON.stringify(FBDATA), signature = FB.mods.sig();
      const rng = FB.getRngState(), uid = FB.getUidCounter(), refused = {};
      function flat(row) { return { e2e_long:{ years:[860, 870], zones:row } }; }
      const four = [{ fair:1 }, { fair:1 }, { fair:1 }, { fair:1 }];
      const bad = {
        'weather kind e2e_x marchMult':{ weatherKinds:{ e2e_x:{ name:'X', marchMult:9 } } },
        'weatherKinds.e2e_x.days.hail':{ weatherKinds:{ e2e_x:{ name:'X', days:{ hail:1 } } } },
        'weatherKinds must be an object':{ weatherKinds:[] },
        'dayWeatherKinds.rain.asSnow':{ dayWeatherKinds:{ rain:{ name:'Rain', asSnow:'hail' } } },
        'dayWeatherKinds.e2e_x.wash':{ dayWeatherKinds:{ e2e_x:{ name:'X', wash:'blue' } } },
        'dayWeather.steps':{ dayWeather:{ steps:0 } },
        'dayWeather.e2e':{ dayWeather:{ e2e:1 } },
        'weatherRules.frontDegrees':{ weatherRules:{ frontDegrees:0 } },
        'weatherRules.forecastMax':{ weatherRules:{ forecastMax:1.5 } },
        'weatherRules.forecastSkill':{ weatherRules:{ forecastSkill:'luck' } },
        'weatherRules.outlookStepMult':{ weatherRules:{ outlookStepMult:1.5 } },
        'climate episode e2e_long zone nowhere':{ climateEpisodes:flat({ nowhere:four }) },
        'unknown weather kind e2e_none':{ climateEpisodes:flat({ steppe:[{ e2e_none:1 }, {}, {}, {}] }) },
        'unknown weather kind e2e_gone':{ climateZones:input.zone }
      };
      Object.keys(bad).forEach(function (path) {
        const text = JSON.stringify(bad[path]), found = FB.mods.validate(JSON.parse(text)).join(' ');
        let thrown = '';
        try { FB.mods.apply(JSON.parse(text)); } catch (error) { thrown = error.message; }
        refused[path] = [found.indexOf(path) >= 0, thrown.indexOf(path) >= 0, found];
      });
      return { refused:refused, untouched:JSON.stringify(FBDATA) === before && FB.mods.sig() === signature,
        pure:FB.getRngState() === rng && FB.getUidCounter() === uid,
        // the same kind named by an episode is fine when the same mod adds it
        together:FB.mods.validate({ weatherKinds:{ e2e_none:{ name:'None' } },
          climateEpisodes:flat({ steppe:[{ e2e_none:1 }, {}, {}, {}] }) }) };
    }, { zone:zone({ e2e_gone:1 }) });
    Object.keys(result.refused).forEach(function (path) {
      expect(result.refused[path].slice(0, 2), path + ': ' + result.refused[path][2]).toEqual([true, true]);
    });
    expect(result.untouched).toBe(true);
    expect(result.pure).toBe(true);
    expect(result.together).toEqual([]);
  });
