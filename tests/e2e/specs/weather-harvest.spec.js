'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/economy.js', 'data/events_peasant.js', 'data/buildings_general.js',
  'js/climate.js', 'js/weather.js', 'js/economy.js', 'js/market.js', 'js/population.js',
  'js/events.js', 'js/site_resources.js', 'js/production_economy.js', 'js/mods.js', 'js/world.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

/* Weather in harvest, food and herds (docs/designs/production.md,
   docs/designs/markets.md, docs/designs/site-resources.md; docs/MODDING.md,
   weather kinds). The 867 cases stage each climate zone's weather through a
   real JSON mod of its chances; the site resource case edits the tables in
   place on the fictional upland import. Each case checks one effect: farming
   yield, the lean harvest shock only in counties that had a bad season,
   building famine protection, and grazing and water capacity. Nothing is
   simulated; reads draw nothing. */

test.describe.configure({ mode:'parallel' });

async function begin867(page, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    /* One kind per calendar season for each named zone, through the JSON
       mod path of the zones' chances. The zone keeps its other fields. */
    window.e2eStageWeather = function (byZone, template) {
      const zones = {};
      Object.keys(byZone).forEach(function (id) {
        const zone = JSON.parse(JSON.stringify(FBDATA.climateZones[id] || FBDATA.climateZones[template]));
        zone.weather = byZone[id].map(function (kind) { const row = {}; row[kind] = 1; return row; });
        zones[id] = zone;
      });
      FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:zones })));
      FB.weatherReset();
    };
    /* The 867 geography gives every county one zone. The unaffected side is
       another market county assigned, through the geography's per-county
       climate override, to a second staged zone. */
    window.e2eOtherCounty = function (home) {
      const market = FB.ensureMarket(FB.state);
      return Object.keys(market.counties).filter(function (id) { return id !== home; }).sort().pop();
    };
    window.e2eAssignZone = function (pid, zoneId) {
      const climate = FB.activeGeography.climate;
      climate.provinces = Object.assign({}, climate.provinces || {});
      climate.provinces[pid] = zoneId;
      FB.weatherReset();
      if (FB.climateZoneOf(pid) !== zoneId) throw new Error('Fixture zone assignment failed for ' + pid);
    };
  });
}

test('farming enterprise yield follows its county weather and other enterprises ignore it',
  async function ({ page }, testInfo) {
    await begin867(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId, zone = FB.climateZoneOf(pid);
      s.player.gold = 10000; s.player.enterpriseMigration = 1;
      s.player.enterprises = []; s.player.enterpriseLabor = [];
      const e = { uid:'weather_field', type:'field_strip', provinceId:pid, settlement:0, workerId:null };
      s.player.enterprises.push(e);
      if (!FB.hireEnterpriseWorker(s, e.uid)) throw new Error('Fixture hire failed: ' + FB.canHireEnterpriseWorker(s, e.uid));
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const out = { zone:zone, weather:{}, yield:{}, scratch:{} };
      ['fair', 'drought', 'wet', 'hard_frost'].forEach(function (kind) {
        const staged = {}; staged[zone] = [kind, kind, kind, kind];
        window.e2eStageWeather(staged);
        out.weather[kind] = FB.weatherAt(s, pid);
        out.yield[kind] = FB.enterpriseYield(s, e);
        out.scratch[kind] = FB.enterprisePhysicalYield(JSON.parse(JSON.stringify(s)), e);
      });
      out.farming = ['field_strip', 'orchard_business', 'press_business', 'fishing_boat_business',
        'workshop_business'].map(function (type) { return FB.enterpriseFarming(type); });
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.weather).toEqual({ fair:'fair', drought:'drought', wet:'wet', hard_frost:'hard_frost' });
    expect(result.yield.fair).toBeGreaterThan(0);
    const base = result.yield.fair / 1.05;
    expect(result.yield.drought).toBeCloseTo(base * 0.75, 8);
    expect(result.yield.wet).toBeCloseTo(base * 0.85, 8);
    expect(result.yield.hard_frost).toBeCloseTo(base * 0.9, 8);
    // the producer harvest reads the same yield on a scratch copy
    expect(result.scratch).toEqual(result.yield);
    expect(result.farming).toEqual([true, true, false, false, false]);
    expect(result.pure).toBe(true);
  });

test('a lean harvest shock takes hold only in a county whose season was bad, whatever the roll',
  async function ({ page }, testInfo) {
    await begin867(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId, other = window.e2eOtherCounty(home);
      const homeZone = FB.climateZoneOf(home), otherZone = 'e2e_other_zone';
      const ev = FB.eventById('harvest');
      function stage(homeKinds, otherKinds) {
        const staged = {}; staged[homeZone] = homeKinds; staged[otherZone] = otherKinds;
        window.e2eStageWeather(staged, homeZone);
        window.e2eAssignZone(other, otherZone);
      }
      function shock(pid, id) {
        return { id:id, source:'lean_harvest', provinceId:pid, goodId:'provisions',
          production:-0.30, flow:-0.12, severe:true, seasons:8 };
      }
      function previewMarket() {
        const preview = FB.previewEventOption(s, ev, ev.options[0], {});
        const out = {};
        preview.sections.forEach(function (section) {
          out[section.id] = section.impacts.filter(function (x) { return x.type === 'market'; }).length;
        });
        return out;
      }
      FB.ensureMarket(s);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const out = { other:other, zones:homeZone !== otherZone,
        branches:[ev.options[0].success.effects.marketShock, ev.options[0].failure.effects.marketShock] };
      // home has a drought all year, the other county fair weather
      stage(['drought', 'drought', 'drought', 'drought'], ['fair', 'fair', 'fair', 'fair']);
      out.lean = { home:FB.weatherLeanHarvest(s, home), other:FB.weatherLeanHarvest(s, other) };
      const before = s.market.shocks.length;
      out.homeShock = FB.addMarketShock(s, shock(home, 'lean_harvest:home'));
      out.otherShock = FB.addMarketShock(s, shock(other, 'lean_harvest:other'));
      out.pressure = FB.addPricePressure(s, 0.05, 2, 'lean_harvest');
      out.added = s.market.shocks.slice(before).map(function (x) { return x.provinceId; });
      out.otherShocks = s.market.shocks.filter(function (x) {
        return x.provinceId === other && x.source === 'lean_harvest';
      }).length + (FB.leanHarvestShock(s, shock(other, 'lean_harvest:probe')) === null ? 0 : 1);
      out.previewBad = previewMarket();
      // the season before today was bad: still a lean harvest
      stage(['fair', 'fair', 'fair', 'drought'], ['fair', 'fair', 'fair', 'fair']);
      out.season = s.date.season;
      out.previous = FB.weatherLeanHarvest(s, home);
      // a good year: no lean harvest, whatever the roll
      stage(['fair', 'fair', 'fair', 'fair'], ['drought', 'drought', 'drought', 'drought']);
      const length = s.market.shocks.length;
      out.good = { home:FB.weatherLeanHarvest(s, home), other:FB.weatherLeanHarvest(s, other),
        shock:FB.addMarketShock(s, shock(home, 'lean_harvest:good')),
        pressure:FB.addPricePressure(s, 0.05, 2, 'lean_harvest'), length:s.market.shocks.length - length,
        pestilence:!!FB.addMarketShock(s, { id:'pestilence:test', source:'pestilence', provinceId:home,
          production:-0.18, seasons:2 }) };
      out.previewGood = previewMarket();
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.other).toBeTruthy();
    expect(result.zones).toBe(true);
    // both outcomes of the harvest event carry the same shock; the weather decides
    expect(result.branches[0]).toEqual(result.branches[1]);
    expect(result.lean).toEqual({ home:0.75, other:null });
    expect(result.homeShock).toMatchObject({ source:'lean_harvest', goodId:'provisions', severe:true, remaining:8 });
    expect(result.otherShock).toBe(false);
    expect(result.pressure).toBeTruthy();
    expect(result.added.length).toBe(2);
    expect(result.added.indexOf(result.other)).toBe(-1);
    expect(result.otherShocks).toBe(0);
    expect(result.previewBad).toMatchObject({ success:1, failure:1 });
    expect(result.season).toBe(0);
    expect(result.previous).toBe(0.75);
    expect(result.good).toMatchObject({ home:null, other:0.75, shock:false, pressure:false, length:0, pestilence:true });
    expect(result.previewGood).toMatchObject({ success:0, failure:0 });
    expect(result.pure).toBe(true);
  });

test('building famine protection softens a weather lean harvest',
  async function ({ page }, testInfo) {
    await begin867(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId, zone = FB.climateZoneOf(home);
      const staged = {}; staged[zone] = ['drought', 'drought', 'drought', 'drought'];
      window.e2eStageWeather(staged);
      const request = { id:'lean_harvest:famine', source:'lean_harvest', provinceId:home, goodId:'provisions',
        production:-0.30, flow:-0.12, severe:true, seasons:8 };
      const before = FB.countyBuildingFamineProtection(s, home);
      const bare = FB.leanHarvestShock(s, request);
      s.buildings = s.buildings || {};
      s.buildings[home] = (s.buildings[home] || []).concat([{ s:0, id:'dovecote' }]);
      FB.invalidateBuildingIndex(s, home);
      const protection = FB.countyBuildingFamineProtection(s, home);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const applied = FB.addMarketShock(s, request);
      return { before:before, protection:protection, bare:bare, applied:applied,
        unchanged:request.production === -0.30, pure:FB.getRngState() === rng && FB.getUidCounter() === uid };
    });
    expect(result.protection).toBeGreaterThan(result.before);
    expect(result.bare.production).toBeCloseTo(-0.30 * (1 - result.before), 10);
    expect(result.applied.production).toBeCloseTo(-0.30 * (1 - result.protection), 10);
    expect(result.applied.flow).toBeCloseTo(-0.12 * (1 - result.protection), 10);
    expect(result.applied.production).toBeGreaterThan(result.bare.production);
    expect(result.applied).toMatchObject({ source:'lean_harvest', severe:true, remaining:8 });
    expect(result.unchanged).toBe(true);
    expect(result.pure).toBe(true);
  });

test('grazing and water capacity follow the weather and conserve claims within a period',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fs.readFileSync(path.resolve(__dirname,
      '../fixtures/authoring/site-resources-upland.json'), 'utf8'));
    await page.waitForFunction(function () { return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks.resource_upland; });
    await beginBookmarkFromTitle(page, 'resource_upland', 'resource_upland_household');
    const result = await page.evaluate(function () {
      const s = FB.state, R = FB.siteResources, zones = FBDATA.climateZones;
      /* Every zone has one kind all year, edited in place. */
      function stage(kind) {
        Object.keys(zones).forEach(function (id) {
          zones[id].weather = [0, 1, 2, 3].map(function () { const row = {}; row[kind] = 1; return row; });
        });
        FB.weatherReset();
      }
      function row(id) { return R.snapshot(s).find(function (x) { return x.id === id; }); }
      const p = R.compile(FB.campaignBookmark(s)), roof = p.sources.find(function (a) { return a.id === 'upland_roof'; });
      const actor = FB.settlementHolder(s, roof.countyId, roof.slot);
      function reserve(amount) {
        return R.commit(s, R.quote(s, { operation:'reserve', sourceId:'upland_roof', actor:actor, amount:amount }));
      }
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const out = { capacity:{}, weather:{} };
      ['fair', 'drought', 'wet', 'hard_frost'].forEach(function (kind) {
        stage(kind);
        out.weather[kind] = FB.weatherAt(s, 'resource_fold');
        out.capacity[kind] = { fold:row('upland_fold').capacity, foldAvailable:row('upland_fold').available,
          roof:row('upland_roof').capacity, tank:row('upland_tank').capacity };
      });
      out.readsPure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      // a drought period conserves its smaller capacity exactly
      stage('drought');
      out.over = R.quote(s, { operation:'reserve', sourceId:'upland_roof', actor:actor, amount:2 }).allowed;
      out.claim = reserve(1);
      out.full = reserve(1);
      out.droughtRow = row('upland_roof');
      // a claim taken in fair weather stays valid when the weather is staged lower
      stage('fair');
      out.fairClaim = reserve(2);
      stage('hard_frost');
      out.valid = R.validate(s);
      out.frostRow = row('upland_roof');
      out.saved = JSON.parse(JSON.stringify(s.siteResources.sources.upland_roof));
      return out;
    });
    expect(result.weather).toEqual({ fair:'fair', drought:'drought', wet:'wet', hard_frost:'hard_frost' });
    // profiles: pasture 4 grazing places, catchment 3 water units, tank 8
    expect(result.capacity.fair).toEqual({ fold:4, foldAvailable:4, roof:3, tank:8 });
    expect(result.capacity.drought).toEqual({ fold:2, foldAvailable:2, roof:1, tank:8 });
    expect(result.capacity.wet).toEqual({ fold:4, foldAvailable:4, roof:3, tank:8 });
    expect(result.capacity.hard_frost).toEqual({ fold:2, foldAvailable:2, roof:2, tank:8 });
    expect(result.readsPure).toBe(true);
    expect(result.over).toBe(false);
    expect(typeof result.claim).toBe('number');
    expect(result.full).toBe(false);
    expect(result.droughtRow).toMatchObject({ capacity:1, reserved:1, available:0 });
    expect(typeof result.fairClaim).toBe('number');
    expect(result.valid).toBe(true);
    expect(result.frostRow).toMatchObject({ capacity:2, reserved:3, available:0 });
    expect(result.saved.reservations.map(function (c) { return c.amount; })).toEqual([1, 2]);
  });
