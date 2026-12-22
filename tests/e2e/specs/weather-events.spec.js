'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/events_weather.js', 'js/climate.js', 'js/weather.js',
  'js/events.js', 'js/mods.js', 'js/world.js', 'index.html'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { openGameWithMods } = require('../support/game/stored-mod');

/* Weather events and long climate episodes (docs/designs/events.md, Weather
   events; docs/MODDING.md, Climate zones and season kinds). The weatherKinds
   trigger passes only under the named weather of the event's county; a
   long climate episode (FBDATA.climateEpisodes) changes a zone's chances in
   its years and zones only. The 867 world has one climate zone, so the
   staged cases split its counties between two zones the way weather-ai.spec.js
   does, with a test override of FB.climateZoneOf. Weather is derived: every
   case also checks that reading it draws nothing. */

test.describe.configure({ mode:'parallel' });

/* An ordinary JSON mod: four climate zones that always bring one weather kind,
   and an event for hard frost or storms. */
function stillZone(name, kind) {
  const chances = {};
  chances[kind] = 1;
  return { name:name, seasons:['spring', 'summer', 'autumn', 'winter'],
    weather:[chances, chances, chances, chances] };
}
const WEATHER_MOD = {
  name:'Weather conditions',
  climateZones:{
    e2e_still:stillZone('Still', 'fair'), e2e_rainy:stillZone('Rainy', 'wet'),
    e2e_icy:stillZone('Icy', 'hard_frost'), e2e_parched:stillZone('Parched', 'drought')
  },
  events:[{ id:'e2e_weather_mod', title:'Black ice', text:'The pond has frozen.',
    trigger:{ weatherKinds:['hard_frost', 'storms'] }, options:[{ label:'Skate.', effects:{} }] }]
};

const WEATHER_EVENTS = ['weather_river_flood', 'weather_frozen_river', 'weather_murrain',
  'weather_drought_wells', 'weather_storm_coast', 'weather_good_year',
  'weather_first_snow', 'weather_snowed_road', 'weather_storm_camp'];
const EPISODES = ['dust_veil_cold', 'late_antique_cold'];

test('the shipped episodes and weather events are valid, and the schema rejects bad rows',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      function copy() { return JSON.parse(JSON.stringify(FBDATA.climateEpisodes)); }
      function faults(edit) {
        const table = copy();
        edit(table);
        return FB.weatherDataFaults(undefined, undefined, table).join(' | ');
      }
      const row = 'dust_veil_cold';
      const rejected = {
        zone:faults(function (t) { t[row].zones.nowhere = t[row].zones.steppe; }),
        kind:faults(function (t) { t[row].zones.steppe[0].blizzard = 3; }),
        number:faults(function (t) { t[row].zones.steppe[1].fair = 'many'; }),
        range:faults(function (t) { t[row].zones.steppe[1].fair = 2000000; }),
        seasons:faults(function (t) { t[row].zones.steppe.pop(); }),
        shape:faults(function (t) { t[row].zones.steppe[2] = [1]; }),
        reversed:faults(function (t) { t[row].years = [550, 536]; }),
        fraction:faults(function (t) { t[row].years = [536.5, 550]; }),
        long:faults(function (t) { t[row].years = [1, 3000]; }),
        field:faults(function (t) { t[row].note = 'x'; }),
        empty:faults(function (t) { t[row].zones = {}; }),
        id:faults(function (t) { t.Bad_Id = t[row]; })
      };
      const events = input.events.map(function (id) {
        const ev = FB.eventById(id);
        return ev ? {
          id:id, pack:ev.pack,
          bound:!!(ev.trigger.weatherKinds || ev.trigger.dayWeather),
          known:(ev.trigger.weatherKinds || []).every(function (kind) {
            return Object.prototype.hasOwnProperty.call(FBDATA.weatherKinds, kind);
          }),
          faults:FB.validateEventStateConditions(ev), options:ev.options.length
        } : { id:id, missing:true };
      });
      return {
        shipped:FB.weatherDataFaults(undefined, undefined, FBDATA.climateEpisodes),
        climate:FB.validateClimateData(),
        own:input.episodes.map(function (id) {
          const e = FBDATA.climateEpisodes[id];
          return e ? { id:id, years:e.years, zones:Object.keys(e.zones).sort() } : { id:id, missing:true };
        }),
        rejected:rejected, events:events,
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
    }, { events:WEATHER_EVENTS, episodes:EPISODES });
    expect(result.shipped).toEqual([]);
    expect(result.climate).toEqual([]);
    expect(result.own).toEqual([
      { id:'dust_veil_cold', years:[536, 550], zones:['continental', 'mediterranean', 'northern_temperate', 'steppe'] },
      { id:'late_antique_cold', years:[551, 660], zones:['continental', 'northern_temperate', 'steppe'] }
    ]);
    expect(result.rejected.zone).toContain('zone nowhere is not a known climate zone');
    expect(result.rejected.kind).toContain('names unknown weather kind blizzard');
    expect(result.rejected.number).toContain('change of fair must be a number');
    expect(result.rejected.range).toContain('change of fair must be a number');
    expect(result.rejected.seasons).toContain('zone steppe needs four seasons of chance changes');
    expect(result.rejected.shape).toContain('season 2 must map weather kinds to numbers');
    expect(result.rejected.reversed).toContain('years must be two whole years');
    expect(result.rejected.fraction).toContain('years must be two whole years');
    expect(result.rejected.long).toContain('years must be two whole years');
    expect(result.rejected.field).toContain('has unknown field note');
    expect(result.rejected.empty).toContain('needs zones');
    expect(result.rejected.id).toContain('needs a snake_case id');
    result.events.forEach(function (row) {
      expect(row.missing, row.id).toBeUndefined();
      expect(row.pack, row.id).toBe('weather');
      expect(row.bound, row.id).toBe(true);
      expect(row.known, row.id).toBe(true);
      expect(row.faults, row.id).toEqual([]);
      expect(row.options, row.id).toBeGreaterThanOrEqual(3);
    });
    expect(result.pure).toBe(true);
  });

test('an episode changes chances only in its years and zones',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const rng = FB.getRngState();
      const kindsOf = function (chances) {
        const out = {};
        Object.keys(chances || {}).forEach(function (kind) { if (chances[kind] > 0) out[kind] = chances[kind]; });
        return out;
      };
      const at = function (zone, year, season) { return FB.weatherChancesAt(zone, year, season); };
      const base = function (zone, season) { return kindsOf(FBDATA.climateZones[zone].weather[season]); };
      const zones = Object.keys(FBDATA.climateZones);
      // Outside an episode's years, or in a zone it does not name, the zone's own table stands.
      const unchanged = [], changed = [];
      zones.forEach(function (zone) {
        for (let year = 420; year <= 700; year++) {
          const covering = FB.climateEpisodesAt(year, zone);
          for (let season = 0; season < 4; season++) {
            const same = JSON.stringify(kindsOf(at(zone, year, season))) === JSON.stringify(base(zone, season));
            if (covering.length === 0 && !same) unchanged.push(zone + ' ' + year + ' ' + season);
            if (covering.length > 0 && same) changed.push(zone + ' ' + year + ' ' + season);
          }
        }
      });
      const covers = {};
      [451, 476, 493, 535, 536, 540, 550, 551, 568, 600, 634, 660, 661, 711, 867].forEach(function (year) {
        covers[year] = FB.climateEpisodesAt(year);
      });
      return {
        unchanged:unchanged, changed:changed, covers:covers,
        arid:FB.climateEpisodesAt(540, 'arid'), southern:FB.climateEpisodesAt(540, 'southern_temperate'),
        steppe:FB.climateEpisodesAt(540, 'steppe'), medLate:FB.climateEpisodesAt(600, 'mediterranean'),
        winter535:kindsOf(at('northern_temperate', 535, 3)), winter536:kindsOf(at('northern_temperate', 536, 3)),
        winter550:kindsOf(at('northern_temperate', 550, 3)), winter551:kindsOf(at('northern_temperate', 551, 3)),
        winter660:kindsOf(at('northern_temperate', 660, 3)), winter661:kindsOf(at('northern_temperate', 661, 3)),
        medSummer:kindsOf(at('mediterranean', 540, 1)), medSummer600:kindsOf(at('mediterranean', 600, 1)),
        aridSummer:kindsOf(at('arid', 540, 1)), aridBase:base('arid', 1),
        steppeSpring:kindsOf(at('steppe', 545, 0)),
        spring0:kindsOf(at('northern_temperate', 540.9, 0)), unknownZone:at('nowhere', 540, 0),
        base:base('northern_temperate', 3), medBase:base('mediterranean', 1),
        ownTableUntouched:JSON.stringify(FBDATA.climateZones.northern_temperate.weather[3]),
        rng:FB.getRngState() === rng
      };
    });
    expect(result.unchanged).toEqual([]);
    expect(result.changed).toEqual([]);
    // Years: 536 to 550 the dust veil, 551 to 660 the long cold, none outside.
    expect(result.covers[451]).toEqual([]);
    expect(result.covers[476]).toEqual([]);
    expect(result.covers[493]).toEqual([]);
    expect(result.covers[535]).toEqual([]);
    expect(result.covers[536]).toEqual(['dust_veil_cold']);
    expect(result.covers[540]).toEqual(['dust_veil_cold']);
    expect(result.covers[550]).toEqual(['dust_veil_cold']);
    expect(result.covers[551]).toEqual(['late_antique_cold']);
    expect(result.covers[568]).toEqual(['late_antique_cold']);
    expect(result.covers[600]).toEqual(['late_antique_cold']);
    expect(result.covers[634]).toEqual(['late_antique_cold']);
    expect(result.covers[660]).toEqual(['late_antique_cold']);
    expect(result.covers[661]).toEqual([]);
    expect(result.covers[711]).toEqual([]);
    expect(result.covers[867]).toEqual([]);
    // Zones: the arid and southern zones are not named; the Mediterranean only in the dust veil.
    expect(result.arid).toEqual([]);
    expect(result.southern).toEqual([]);
    expect(result.steppe).toEqual(['dust_veil_cold']);
    expect(result.medLate).toEqual([]);
    // Chances, exactly: a winter in northern_temperate is fair 45, wet 20, storms 15, hard frost 20.
    expect(result.base).toEqual({ fair:45, wet:20, storms:15, hard_frost:20 });
    expect(result.winter535).toEqual(result.base);
    expect(result.winter536).toEqual({ fair:35, wet:20, storms:15, hard_frost:30 });
    expect(result.winter550).toEqual({ fair:35, wet:20, storms:15, hard_frost:30 });
    expect(result.winter551).toEqual({ fair:42, wet:20, storms:15, hard_frost:23 });
    expect(result.winter660).toEqual({ fair:42, wet:20, storms:15, hard_frost:23 });
    expect(result.winter661).toEqual(result.base);
    expect(result.medBase).toEqual({ drought:25, fair:70, storms:5 });
    expect(result.medSummer).toEqual({ drought:31, fair:60, storms:5, hard_frost:4 });
    expect(result.medSummer600).toEqual(result.medBase);
    expect(result.aridSummer).toEqual(result.aridBase);
    expect(result.steppeSpring).toEqual({ drought:15, fair:45, wet:20, storms:5, hard_frost:15 });
    expect(result.spring0).toEqual({ drought:5, fair:45, wet:30, storms:5, hard_frost:13 });
    expect(result.unknownZone).toBeNull();
    expect(JSON.parse(result.ownTableUntouched)).toEqual(result.base);
    expect(result.rng).toBe(true);
  });

test('a staged episode moves the derived weather only in its years and zones, in two configurations',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, provs = FB.world.provs, rng = FB.getRngState();
      // Even counties are northern_temperate, odd counties continental.
      const base = FB.climateZoneOf;
      FB.climateZoneOf = function (pid, definition) {
        if (definition) return base(pid, definition);
        return FB.world.byId[pid].idx % 2 === 0 ? 'northern_temperate' : 'continental';
      };
      FB.weatherReset();
      function table(year, season) {
        return provs.map(function (pr) { return FB.weatherKindAt(s, pr.id, year, season); });
      }
      function snapshot() {
        const out = {};
        for (let year = 898; year <= 907; year++) {
          for (let season = 0; season < 4; season++) out[year + ':' + season] = table(year, season);
        }
        return out;
      }
      const original = snapshot();
      function zoneOf(n) { return provs[n].idx % 2 === 0 ? 'northern_temperate' : 'continental'; }
      function stage(episodes) {
        FBDATA.climateEpisodes = episodes;
        FB.weatherReset();
        return { faults:FB.weatherDataFaults(undefined, undefined, episodes), after:snapshot() };
      }
      function compare(after, rule) {
        const out = { moved:0, frozen:0, stray:[] };
        Object.keys(after).forEach(function (key) {
          const parts = key.split(':'), year = Number(parts[0]), season = Number(parts[1]);
          after[key].forEach(function (kind, n) {
            const forced = rule(zoneOf(n), year, season);
            if (forced) {
              out.frozen++;
              if (kind !== forced) out.stray.push(key + ' ' + n + ' is ' + kind + ' not ' + forced);
              if (original[key][n] !== forced) out.moved++;
            } else if (kind !== original[key][n]) {
              out.stray.push(key + ' ' + n + ' moved from ' + original[key][n] + ' to ' + kind);
            }
          });
        });
        return out;
      }
      // Configuration A: continental winters of 900 and 901 become hard frosts, nothing else.
      const a = stage({ e2e_freeze:{ years:[900, 901], zones:{ continental:[{}, {}, {}, { hard_frost:1000000 }] } } });
      const resultA = compare(a.after, function (zone, year, season) {
        return zone === 'continental' && (year === 900 || year === 901) && season === 3 ? 'hard_frost' : null;
      });
      // Configuration B: northern autumn 905 becomes drought, with another zone, season and year.
      // A second episode names a zone no county has, so it moves nothing here.
      const b = stage({
        e2e_dry:{ years:[905, 905], zones:{ northern_temperate:[{}, {}, { drought:1000000 }, {}] } },
        e2e_unused:{ years:[899, 899], zones:{ steppe:[{ fair:-1000 }, {}, {}, {}] } } });
      const resultB = compare(b.after, function (zone, year, season) {
        return zone === 'northern_temperate' && year === 905 && season === 2 ? 'drought' : null;
      });
      // A shift that takes every chance away leaves the zone's own chances.
      const c = stage({ e2e_void:{ years:[900, 900],
        zones:{ continental:[{ drought:-1000000, fair:-1000000, wet:-1000000, storms:-1000000, hard_frost:-1000000 }, {}, {}, {}] } } });
      const resultC = compare(c.after, function () { return null; });
      return { a:{ faults:a.faults, out:resultA }, b:{ faults:b.faults, out:resultB },
        c:{ faults:c.faults, out:resultC }, rng:FB.getRngState() === rng };
    });
    expect(result.a.faults).toEqual([]);
    expect(result.a.out.stray).toEqual([]);
    // Four winters' worth is two years of about half the counties; some were not frosts before.
    expect(result.a.out.frozen).toBeGreaterThan(200);
    expect(result.a.out.moved).toBeGreaterThan(20);
    expect(result.b.faults).toEqual([]);
    expect(result.b.out.stray).toEqual([]);
    expect(result.b.out.frozen).toBeGreaterThan(100);
    expect(result.b.out.moved).toBeGreaterThan(20);
    expect(result.c.faults).toEqual([]);
    expect(result.c.out.stray).toEqual([]);
    expect(result.rng).toBe(true);
  });

test('the shipped cold makes hard frosts likelier in its years and not in the years around them',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, provs = FB.world.provs, rng = FB.getRngState();
      function frostShare(first, last, season) {
        let frost = 0, total = 0;
        for (let year = first; year <= last; year++) {
          provs.forEach(function (pr) {
            const kind = FB.weatherKindAt(s, pr.id, year, season);
            if (!kind) return;
            total++;
            if (kind === 'hard_frost') frost++;
          });
        }
        return { share:frost / total, total:total };
      }
      return {
        zone:FB.climateZoneOf(provs[0].id),
        before:frostShare(521, 535, 3), during:frostShare(536, 550, 3), after:frostShare(551, 565, 3),
        afterLate:frostShare(661, 675, 3),
        duringSummer:frostShare(536, 550, 1), beforeSummer:frostShare(521, 535, 1),
        rng:FB.getRngState() === rng
      };
    });
    expect(result.zone).toBe('northern_temperate');
    expect(result.before.total).toBeGreaterThan(3000);
    // Winter hard frosts: about 20% usually, 30% in the dust veil, 23% after it.
    expect(result.during.share).toBeGreaterThan(result.before.share);
    expect(result.during.share).toBeGreaterThan(result.afterLate.share);
    // Summers have no hard frost at all outside the cold, and some inside it.
    expect(result.beforeSummer.share).toBe(0);
    expect(result.duringSummer.share).toBeGreaterThan(0.03);
    expect(result.rng).toBe(true);
  });

test('a weatherKinds condition fires only under its weather, in the event county, shipped and from a JSON mod',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, JSON.stringify(WEATHER_MOD));
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, rng = FB.getRngState(), uid = FB.getUidCounter();
      const home = s.player.provinceId;
      const other = FB.world.provs.filter(function (pr) { return pr.id !== home; })[0].id;
      const base = FB.climateZoneOf;
      window.e2eZones = { home:'e2e_still', other:'e2e_still' };
      FB.climateZoneOf = function (pid, definition) {
        if (definition) return base(pid, definition);
        return pid === home ? window.e2eZones.home : window.e2eZones.other;
      };
      function pass(trigger, locationId) {
        return FB.checkTrigger(s, trigger, locationId ? { locationId:locationId } : {});
      }
      function under(homeZone, otherZone) {
        window.e2eZones = { home:homeZone, other:otherZone };
        FB.weatherReset();
        const row = { weather:FB.weatherAt(s, home), otherWeather:FB.weatherAt(s, other) };
        ['drought', 'fair', 'wet', 'storms', 'hard_frost'].forEach(function (kind) {
          row[kind] = pass({ weatherKinds:[kind] });
        });
        row.either = pass({ weatherKinds:['wet', 'hard_frost'] });
        row.none = pass({ weatherKinds:['storms', 'fair'] });
        row.elsewhere = pass({ weatherKinds:['wet'] }, other);
        row.mod = pass(FB.eventById('e2e_weather_mod').trigger);
        // The shipped events, with the tier and chance gates of a household removed, and
        // the day the frozen river needs, which has a test of its own below.
        row.shipped = {};
        ['weather_drought_wells', 'weather_frozen_river'].forEach(function (id) {
          const trigger = Object.assign({}, FB.eventById(id).trigger);
          delete trigger.chance;
          delete trigger.tierMax;
          delete trigger.dayWeather;
          row.shipped[id] = pass(trigger);
        });
        return row;
      }
      const out = {};
      s.date.season = 1;
      out.stillSummer = under('e2e_still', 'e2e_rainy');
      out.parchedSummer = under('e2e_parched', 'e2e_rainy');
      s.date.season = 3;
      out.icyWinter = under('e2e_icy', 'e2e_still');
      out.stillWinter = under('e2e_still', 'e2e_icy');
      out.rainyWinter = under('e2e_rainy', 'e2e_rainy');
      // A county with no weather never passes.
      const savedZone = FBDATA.climateZones.e2e_still.weather;
      delete FBDATA.climateZones.e2e_still.weather;
      window.e2eZones = { home:'e2e_still', other:'e2e_still' };
      FB.weatherReset();
      out.noWeather = { weather:FB.weatherAt(s, home), pass:pass({ weatherKinds:['fair', 'wet', 'storms', 'drought', 'hard_frost'] }) };
      FBDATA.climateZones.e2e_still.weather = savedZone;
      // Faults of the condition, shipped vocabulary.
      out.faults = {
        unknown:FB.eventTriggerFaults({ weatherKinds:['nonesuch'] }, 'events.x.trigger', { data:FBDATA }, false),
        empty:FB.eventTriggerFaults({ weatherKinds:[] }, 'events.x.trigger', { data:FBDATA }, false),
        text:FB.eventTriggerFaults({ weatherKinds:'wet' }, 'events.x.trigger', { data:FBDATA }, false),
        repeated:FB.eventTriggerFaults({ weatherKinds:['wet', 'wet'] }, 'events.x.option', { data:FBDATA }, true),
        good:FB.eventTriggerFaults({ weatherKinds:['wet', 'fair'] }, 'events.x.trigger', { data:FBDATA }, false)
      };
      out.modRejected = FB.mods.validate({ events:[{ id:'e2e_weather_bad', title:'x', text:'y',
        trigger:{ weatherKinds:['blizzard'] }, options:[{ label:'z', effects:{} }] }] }).join(' | ');
      out.keyListed = FB.EVENT_TRIGGER_KEYS.indexOf('weatherKinds') >= 0;
      out.pure = rng === FB.getRngState() && uid === FB.getUidCounter();
      return out;
    });
    const KINDS = ['drought', 'fair', 'wet', 'storms', 'hard_frost'];
    function onlyUnder(row, expected) {
      KINDS.forEach(function (kind) { expect(row[kind], row.weather + ' ' + kind).toBe(kind === expected); });
    }
    onlyUnder(result.stillSummer, 'fair');
    expect(result.stillSummer.either).toBe(false);
    expect(result.stillSummer.none).toBe(true);
    // The event county decides: home is fair, the other county is wet.
    expect(result.stillSummer.otherWeather).toBe('wet');
    expect(result.stillSummer.elsewhere).toBe(true);
    expect(result.stillSummer.mod).toBe(false);
    expect(result.stillSummer.shipped).toEqual({ weather_drought_wells:false, weather_frozen_river:false });
    onlyUnder(result.parchedSummer, 'drought');
    expect(result.parchedSummer.shipped).toEqual({ weather_drought_wells:true, weather_frozen_river:false });
    onlyUnder(result.icyWinter, 'hard_frost');
    expect(result.icyWinter.either).toBe(true);
    expect(result.icyWinter.none).toBe(false);
    expect(result.icyWinter.elsewhere).toBe(false);
    expect(result.icyWinter.mod).toBe(true);
    expect(result.icyWinter.shipped).toEqual({ weather_drought_wells:false, weather_frozen_river:true });
    onlyUnder(result.stillWinter, 'fair');
    expect(result.stillWinter.mod).toBe(false);
    expect(result.stillWinter.shipped).toEqual({ weather_drought_wells:false, weather_frozen_river:false });
    onlyUnder(result.rainyWinter, 'wet');
    expect(result.rainyWinter.either).toBe(true);
    expect(result.rainyWinter.mod).toBe(false);
    expect(result.noWeather).toEqual({ weather:null, pass:false });
    expect(result.faults.unknown.join(' ')).toContain('weatherKinds names an unknown weather kind: nonesuch.');
    expect(result.faults.empty.join(' ')).toContain('weatherKinds must be a nonempty list of unique ids.');
    expect(result.faults.text.join(' ')).toContain('weatherKinds must be a nonempty list of unique ids.');
    expect(result.faults.repeated.join(' ')).toContain('weatherKinds must be a nonempty list of unique ids.');
    expect(result.faults.good).toEqual([]);
    expect(result.modRejected).toContain('names an unknown weather kind: blizzard.');
    expect(result.keyListed).toBe(true);
    expect(result.pure).toBe(true);
  });

/* An ordinary JSON mod for the weather of the day: seasons of one kind of day
   each, one that changes between rain and clear days, and a kind of day of its
   own that lies on the ground like snow. No zone has a snowShare, so two clear
   steps thaw what lies. */
const DAY_ZONE_SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const DAY_MOD = {
  name:'Days of weather',
  dayWeatherKinds:{ e2e_ashfall:{ name:'Ashfall', wash:'#6b625c', land:0.4, sea:0.1,
    lying:{ land:0.3, sea:0 } } },
  weatherKinds:{
    e2e_ash:{ name:'Ash', days:{ e2e_ashfall:1 } },
    e2e_clear:{ name:'Clear', days:{ clear:1 } },
    e2e_snow:{ name:'Snow', days:{ snow:1 } },
    e2e_frost:{ name:'Frost', days:{ frost:1 } },
    e2e_mixed:{ name:'Mixed', days:{ clear:1, rain:1 } },
    e2e_no_days:{ name:'No days' }
  },
  climateZones:{
    e2e_year:{ name:'Year', seasons:DAY_ZONE_SEASONS,
      weather:[{ e2e_ash:1 }, { e2e_clear:1 }, { e2e_snow:1 }, { e2e_frost:1 }] },
    e2e_mixed_zone:{ name:'Mixed', seasons:DAY_ZONE_SEASONS,
      weather:[{ e2e_mixed:1 }, { e2e_mixed:1 }, { e2e_mixed:1 }, { e2e_mixed:1 }] },
    e2e_dayless:{ name:'Dayless', seasons:DAY_ZONE_SEASONS,
      weather:[{ e2e_no_days:1 }, { e2e_no_days:1 }, { e2e_no_days:1 }, { e2e_no_days:1 }] },
    e2e_none:{ name:'None', seasons:DAY_ZONE_SEASONS }
  },
  events:[{ id:'e2e_day_mod', title:'Grey ground', text:'Ash covers the yard.',
    trigger:{ dayWeather:['storm', 'lying:e2e_ashfall'] }, options:[{ label:'Sweep.', effects:{},
      require:{ dayWeather:['clear'] } }, { label:'Wait.', effects:{} }] }]
};

test('a dayWeather condition passes only on its day or while its kind lies, shipped and from a JSON mod',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, JSON.stringify(DAY_MOD));
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, rng = FB.getRngState(), uid = FB.getUidCounter();
      const home = s.player.provinceId;
      const other = FB.world.provs.filter(function (pr) { return pr.id !== home; })[0].id;
      const base = FB.climateZoneOf, kinds = Object.keys(FBDATA.dayWeatherKinds);
      const zones = { home:'e2e_year', other:'e2e_mixed_zone' };
      FB.climateZoneOf = function (pid, definition) {
        if (definition) return base(pid, definition);
        return pid === home ? zones.home : zones.other;
      };
      FB.weatherReset();
      function pass(trigger, locationId) {
        return FB.checkTrigger(s, trigger, locationId ? { locationId:locationId } : {});
      }
      // every single value that passes at home on a date
      function on(season, day) {
        s.date.season = season; s.date.day = day;
        const ev = FB.eventById('e2e_day_mod');
        return { passes:kinds.concat(kinds.map(function (kind) { return 'lying:' + kind; }))
          .filter(function (id) { return pass({ dayWeather:[id] }); }),
        either:pass({ dayWeather:['frost', 'lying:snow'] }),
        mod:pass(ev.trigger), option:pass(ev.options[0].require) };
      }
      const out = { kinds:kinds };
      out.ashfall = on(0, 45);
      out.afterAsh = on(1, 1);
      out.thawed = on(1, 45);
      out.snowfall = on(2, 45);
      out.afterSnow = on(3, 1);
      out.forgotten = on(3, 45);
      // through a season of changing days, in the county of the event
      const days = { rain:0, clear:0, wrong:[] };
      s.date.season = 1;
      for (let day = 1; day <= 90; day++) {
        s.date.day = day;
        const today = FB.dayWeatherAt(s, other);
        days[today]++;
        ['rain', 'clear', 'storm'].forEach(function (kind) {
          if (pass({ dayWeather:[kind] }, other) !== (kind === today)) days.wrong.push(day + ' ' + kind);
        });
        // the season's condition does not follow the day, and both must hold
        if (!pass({ weatherKinds:['e2e_mixed'] }, other)) days.wrong.push(day + ' season');
        if (pass({ weatherKinds:['e2e_mixed'], dayWeather:['rain'] }, other) !== (today === 'rain') ||
            pass({ weatherKinds:['fair'], dayWeather:['rain', 'clear'] }, other)) days.wrong.push(day + ' both');
      }
      out.days = days;
      // a season without days, and a zone without weather
      ['e2e_dayless', 'e2e_none'].forEach(function (zone) {
        zones.home = zone;
        FB.weatherReset();
        out[zone] = on(2, 45).passes;
      });
      function faults(value, option) {
        return FB.eventTriggerFaults({ dayWeather:value }, 'events.x.trigger', { data:FBDATA }, !!option);
      }
      out.faults = { unknown:faults(['rain', 'hail']), lying:faults(['lying:hail']), prefix:faults(['lying:']),
        season:faults(['wet']), empty:faults([]), text:faults('rain'), repeated:faults(['rain', 'rain'], true),
        good:faults(['rain', 'lying:snow', 'lying:clear']), option:faults(['lying:snow'], true) };
      out.modRejected = FB.mods.validate({ events:[{ id:'e2e_day_bad', title:'x', text:'y', trigger:{},
        options:[{ label:'z', effects:{}, require:{ dayWeather:['lying:hail'] } }] }] }).join(' | ');
      out.keyListed = FB.EVENT_TRIGGER_KEYS.indexOf('dayWeather') >= 0;
      out.pure = rng === FB.getRngState() && uid === FB.getUidCounter();
      return out;
    });
    expect(result.kinds).toEqual(['clear', 'rain', 'storm', 'snow', 'frost', 'e2e_ashfall']);
    // What lies counts from the day it falls, on other days until the thaw.
    expect(result.ashfall).toEqual({ passes:['e2e_ashfall', 'lying:e2e_ashfall'],
      either:false, mod:true, option:false });
    expect(result.afterAsh).toEqual({ passes:['clear', 'lying:e2e_ashfall'],
      either:false, mod:true, option:true });
    expect(result.thawed).toEqual({ passes:['clear'], either:false, mod:false, option:true });
    expect(result.snowfall).toEqual({ passes:['snow', 'lying:snow'], either:true, mod:false, option:false });
    expect(result.afterSnow).toEqual({ passes:['frost', 'lying:snow'], either:true, mod:false, option:false });
    expect(result.forgotten).toEqual({ passes:['frost'], either:true, mod:false, option:false });
    expect(result.days.wrong).toEqual([]);
    expect(result.days.rain).toBeGreaterThan(0);
    expect(result.days.clear).toBeGreaterThan(0);
    expect(result.e2e_dayless).toEqual([]);
    expect(result.e2e_none).toEqual([]);
    expect(result.faults.unknown).toEqual(['events.x.trigger.dayWeather names an unknown kind of day: hail.']);
    expect(result.faults.lying).toEqual(['events.x.trigger.dayWeather names an unknown kind of day: lying:hail.']);
    expect(result.faults.prefix).toEqual(['events.x.trigger.dayWeather names an unknown kind of day: lying:.']);
    expect(result.faults.season).toEqual(['events.x.trigger.dayWeather names an unknown kind of day: wet.']);
    ['empty', 'text', 'repeated'].forEach(function (key) {
      expect(result.faults[key], key).toEqual(['events.x.trigger.dayWeather must be a nonempty list of unique ids.']);
    });
    expect(result.faults.good).toEqual([]);
    expect(result.faults.option).toEqual([]);
    expect(result.modRejected).toContain(
      'events.e2e_day_bad.options[0].require.dayWeather names an unknown kind of day: lying:hail.');
    expect(result.keyListed).toBe(true);
    expect(result.pure).toBe(true);
  });

/* An ordinary JSON mod: zones that always have the season weather the flood, the
   frozen river and the storm need. Half their rain falls as snow, so every kind
   of day that their season can bring comes up. */
function sameSeasons(name, kind) {
  return Object.assign(stillZone(name, kind), { snowShare:[0.5, 0.5, 0.5, 0.5] });
}
const DAY_EVENT_MOD = {
  name:'Seasons for the day events',
  climateZones:{
    e2e_always_wet:sameSeasons('Always wet', 'wet'),
    e2e_always_frost:sameSeasons('Always frost', 'hard_frost'),
    e2e_always_storms:sameSeasons('Always storms', 'storms')
  }
};
/* before is the chance each event had when any day of its season would do. */
const DAY_EVENTS = [
  { id:'weather_river_flood', zone:'e2e_always_wet', season:0, days:['rain', 'storm'],
    others:['clear', 'snow'], before:0.35 },
  { id:'weather_frozen_river', zone:'e2e_always_frost', season:3, days:['frost', 'snow'],
    others:['clear', 'rain'], before:0.35 },
  { id:'weather_storm_coast', zone:'e2e_always_storms', season:2, days:['storm'],
    others:['clear', 'rain', 'snow'], before:0.4 }
];

test('the flood, the frozen river and the coastal storm fire only on their day, about as often as before',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, JSON.stringify(DAY_EVENT_MOD));
    await startDeterministicGame(page);
    const result = await page.evaluate(function (rows) {
      const s = FB.state, rng = FB.getRngState(), uid = FB.getUidCounter();
      const base = FB.climateZoneOf, year = s.date.year, zones = Object.keys(FBDATA.climateZones);
      let forced = null;
      FB.climateZoneOf = function (pid, definition) {
        return definition ? base(pid, definition) : forced;
      };
      const out = { events:{} };
      rows.forEach(function (row) {
        const trigger = FB.eventById(row.id).trigger;
        const place = FB.world.provs.filter(function (pr) {
          return !pr.wasteland && (!trigger.terrains || trigger.terrains.indexOf(pr.terrain) >= 0) &&
            (!trigger.coastal || pr.coastal);
        })[0].id;
        const seen = { chance:trigger.chance, passed:{}, refused:{}, rates:{} };
        forced = row.zone;
        FB.weatherReset();
        // the whole trigger of the household, day by day through the same season of eight years
        for (let n = 0; n < 8; n++) {
          for (let day = 1; day <= 90; day++) {
            s.date = { year:year + n, season:row.season, day:day };
            const table = FB.checkTrigger(s, trigger, { locationId:place }) ? seen.passed : seen.refused;
            const today = FB.dayWeatherAt(s, place);
            table[today] = (table[today] || 0) + 1;
          }
        }
        /* For each shipped zone, how often the event comes up on an event day of
           a year, now and before the day counted, by the tables. */
        zones.filter(function (id) { return id.indexOf('e2e_') !== 0; }).forEach(function (id) {
          const zone = FBDATA.climateZones[id];
          let now = 0, before = 0;
          for (let season = 0; season < 4; season++) {
            if (trigger.seasonKinds && trigger.seasonKinds.indexOf(zone.seasons[season]) < 0) continue;
            const chances = zone.weather[season], snow = zone.snowShare[season];
            let all = 0;
            Object.keys(chances).forEach(function (kind) { all += chances[kind]; });
            trigger.weatherKinds.forEach(function (kind) {
              const days = FBDATA.weatherKinds[kind].days, share = (chances[kind] || 0) / all;
              let total = 0, fits = 0;
              Object.keys(days).forEach(function (day) {
                const asSnow = FBDATA.dayWeatherKinds[day].asSnow, turned = asSnow ? snow : 0;
                total += days[day];
                if (trigger.dayWeather.indexOf(day) >= 0) fits += days[day] * (1 - turned);
                if (asSnow && trigger.dayWeather.indexOf(asSnow) >= 0) fits += days[day] * turned;
              });
              now += share * trigger.chance * fits / total;
              before += share * row.before;
            });
          }
          if (before > 0) seen.rates[id] = now / before;
        });
        out.events[row.id] = seen;
      });
      out.pure = rng === FB.getRngState() && uid === FB.getUidCounter();
      return out;
    }, DAY_EVENTS);
    DAY_EVENTS.forEach(function (row) {
      const seen = result.events[row.id];
      row.days.forEach(function (kind) {
        expect(seen.passed[kind], row.id + ' on a day of ' + kind).toBeGreaterThan(0);
        expect(seen.refused[kind], row.id + ' refused on a day of ' + kind).toBeUndefined();
      });
      row.others.forEach(function (kind) {
        expect(seen.refused[kind], row.id + ' refused on a day of ' + kind).toBeGreaterThan(0);
      });
      expect(Object.keys(seen.passed).sort(), row.id).toEqual(row.days.slice().sort());
      // The chance is fitted to the northern temperate zone; the others may lie further off.
      expect(seen.chance, row.id).toBeLessThanOrEqual(1);
      expect(Math.abs(seen.rates.northern_temperate - 1), row.id + ' in northern_temperate').toBeLessThan(0.02);
      Object.keys(seen.rates).forEach(function (zone) {
        expect(Math.abs(seen.rates[zone] - 1), row.id + ' in ' + zone).toBeLessThan(0.25);
      });
    });
    expect(result.pure).toBe(true);
  });

/* An ordinary JSON mod: two zones of wet seasons, one where half the rain falls
   as snow and one where it never snows. */
const SNOW_EVENT_MOD = {
  name:'Snowy and snowless',
  climateZones:{
    e2e_snowy:sameSeasons('Snowy', 'wet'),
    e2e_snowless:stillZone('Snowless', 'wet')
  }
};
/* What each choice changes: gold, prestige, piety and health, for a choice
   without a roll or for its success and its failure. cost is the gold without
   which the choice is not offered. */
const SNOW_EVENT_CHOICES = {
  weather_first_snow:[
    { none:[1, 0, 0, -1] },
    { cost:1, none:[-1, 1, 2, 0] },
    { success:[2, 0, 0, 0], failure:[0, 0, 0, -1] }],
  weather_snowed_road:[
    { none:[0, 2, 0, -1] },
    { cost:1, none:[-1, 1, 1, 0] },
    { success:[3, 0, 0, 0], failure:[0, 0, 0, -2] }],
  weather_storm_camp:[
    { cost:1, none:[-1, 2, 1, 0] },
    { success:[3, 1, 0, 0], failure:[0, 0, 0, -2] },
    { none:[0, -1, 0, 0] }]
};

test('the first deep snow, the snowed road and the storm over a camp fire on their day and do what they say',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, JSON.stringify(SNOW_EVENT_MOD));
    await startDeterministicGame(page);
    const result = await page.evaluate(function (choices) {
      const s = FB.state, home = s.player.provinceId, year = s.date.year;
      const base = FB.climateZoneOf, ids = Object.keys(choices), start = Object.assign({}, s.date);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      let forced = null;
      FB.climateZoneOf = function (pid, definition) {
        return definition ? base(pid, definition) : forced;
      };
      const out = { days:{}, choices:{} };
      // the whole trigger, day by day through one season kind of six years
      function walk(zone, season) {
        const seen = { passed:{}, wrong:[] };
        forced = zone;
        FB.weatherReset();
        ids.forEach(function (id) { seen.passed[id] = 0; });
        for (let n = 0; n < 6; n++) {
          for (let day = 1; day <= 90; day++) {
            s.date = { year:year + n, season:season, day:day };
            const today = FB.dayWeatherAt(s, home), winter = season === 3;
            const fits = {
              weather_first_snow:today === 'snow' && (winter || season === 2),
              weather_snowed_road:FB.snowLiesAt(s, home) === 'snow' && winter,
              weather_storm_camp:today === 'storm'
            };
            ids.forEach(function (id) {
              const passes = FB.checkTrigger(s, FB.eventById(id).trigger, {});
              if (passes) seen.passed[id]++;
              if (passes !== fits[id]) seen.wrong.push(id + ' ' + n + ' ' + day + ' ' + today);
            });
          }
        }
        return seen;
      }
      out.days.winter = walk('e2e_snowy', 3);
      out.days.autumn = walk('e2e_snowy', 2);
      out.days.spring = walk('e2e_snowy', 0);
      out.days.snowless = walk('e2e_snowless', 3);
      out.pure = rng === FB.getRngState() && uid === FB.getUidCounter();
      FB.climateZoneOf = base;
      FB.weatherReset();
      s.date = start;
      // every choice, and both ends of every roll
      const p = s.player, me = s.chars[p.charId], chance = FB.chance;
      function purse(gold) {
        p.gold = gold; p.prestige = 20; p.piety = 20; me.health = 8;
      }
      ids.forEach(function (id) {
        const ev = FB.eventById(id);
        out.choices[id] = ev.options.map(function (option) {
          const row = { offered:{}, text:!!(option.label && option.desc) };
          [0, 1].forEach(function (gold) {
            purse(gold);
            row.offered[gold] = !option.require || FB.checkTrigger(s, option.require, {});
          });
          (option.chance === undefined ? ['none'] : ['success', 'failure']).forEach(function (roll) {
            purse(20);
            FB.chance = function () { return roll === 'success'; };
            let receipt;
            try { receipt = FB.resolveEventOption(s, ev, option, FB.eventContext(s, {})); }
            finally { FB.chance = chance; }
            row[roll] = [p.gold - 20, p.prestige - 20, p.piety - 20, me.health - 8];
            row[roll + 'Result'] = receipt && receipt.result;
          });
          return row;
        });
      });
      return out;
    }, SNOW_EVENT_CHOICES);
    ['winter', 'autumn', 'spring', 'snowless'].forEach(function (key) {
      expect(result.days[key].wrong, key).toEqual([]);
      expect(result.days[key].passed.weather_storm_camp, key).toBeGreaterThan(0);
    });
    expect(result.days.winter.passed.weather_first_snow).toBeGreaterThan(0);
    // Snow lies on more days than it falls.
    expect(result.days.winter.passed.weather_snowed_road)
      .toBeGreaterThan(result.days.winter.passed.weather_first_snow);
    expect(result.days.autumn.passed.weather_first_snow).toBeGreaterThan(0);
    expect(result.days.autumn.passed.weather_snowed_road).toBe(0);
    expect(result.days.spring.passed.weather_first_snow).toBe(0);
    expect(result.days.snowless.passed.weather_first_snow).toBe(0);
    expect(result.days.snowless.passed.weather_snowed_road).toBe(0);
    expect(result.pure).toBe(true);
    Object.keys(SNOW_EVENT_CHOICES).forEach(function (id) {
      expect(result.choices[id].length, id).toBe(SNOW_EVENT_CHOICES[id].length);
      SNOW_EVENT_CHOICES[id].forEach(function (expected, n) {
        const row = result.choices[id][n], where = id + ' choice ' + n;
        expect(row.text, where).toBe(true);
        expect(row.offered, where).toEqual({ 0:!expected.cost, 1:true });
        ['none', 'success', 'failure'].forEach(function (roll) {
          expect(row[roll], where + ' ' + roll).toEqual(expected[roll]);
          if (expected[roll]) expect(row[roll + 'Result'], where + ' ' + roll).toBe(roll);
        });
      });
    });
  });
