'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/county_resources.js', 'data/climate.js', 'data/markets.js', 'data/units.js',
  'js/county_resources.js', 'js/climate.js', 'js/weather.js', 'js/market.js',
  'js/logistics.js', 'js/armies.js', 'js/mods.js', 'js/world.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* County resources feed production and markets (docs/MODDING.md, County
   resources; docs/designs/markets.md, Production, distribution, and shocks).
   A resource adds its level times its kind's market bonus to the county's
   seasonal output of the matching goods, scaled by the county's weather, and
   horses ease the provisions of mounted men. The 867 cases stage the home
   county's resources through the bookmark's countyResources record, parsed
   from JSON text, and its weather through a real JSON mod of its climate
   zone's chances. Each market case runs one market season from the same
   saved market; nothing else is simulated. */

test.describe.configure({ mode:'parallel' });

async function begin867(page, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    /* One weather kind in every season for the home county's zone, through
       the JSON mod path of the zone's chances. */
    window.e2eStageWeather = function (kind) {
      const zoneId = FB.climateZoneOf(FB.state.player.provinceId), zones = {};
      const zone = JSON.parse(JSON.stringify(FBDATA.climateZones[zoneId]));
      const row = {}; row[kind] = 1;
      zone.weather = [row, row, row, row];
      zones[zoneId] = zone;
      FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:zones })));
      FB.weatherReset();
      if (FB.weatherAt(FB.state, FB.state.player.provinceId) !== kind) {
        throw new Error('Fixture weather staging failed for ' + kind);
      }
    };
    /* The home county's whole resource record, from JSON text: every kind
       at 0 (removing derived ones) except the levels given. */
    window.e2eStageResources = function (levels) {
      const pid = FB.state.player.provinceId, record = {};
      FB.countyResourceIds().forEach(function (id) { record[id] = 0; });
      Object.assign(record, levels);
      const provinces = {}; provinces[pid] = record;
      FB.activeBookmark.countyResources = JSON.parse(JSON.stringify({ provinces:provinces }));
    };
    /* One market season from a saved market, with no household enterprise
       output, returning the home county's view. */
    window.e2eSeason = function (saved) {
      const s = FB.state;
      s.market = JSON.parse(saved);
      s.market.lastTurn = null;
      FB.marketSeason(s);
      return FB.marketCounty(s, s.player.provinceId).goods;
    };
  });
}

test('shipped resource effects are valid and each bad effect field is reported without changes',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
      function faultsOf(edit) {
        const table = JSON.parse(JSON.stringify(FBDATA.countyResources));
        edit(table.kinds);
        return FB.validateCountyResourceData(table).join('|');
      }
      const kinds = FBDATA.countyResources.kinds;
      const out = {
        faults:FB.validateCountyResourceData(),
        shipped:['grain', 'timber', 'wool', 'horses', 'salt', 'iron', 'wine', 'fish'].map(function (id) {
          return [id, kinds[id].market, kinds[id].weather || null, kinds[id].riders || 0];
        }),
        marketShape:faultsOf(function (k) { k.grain.market = 0.1; }),
        marketId:faultsOf(function (k) { k.grain.market = { Bad:0.1 }; }),
        marketRange:faultsOf(function (k) { k.iron.market = { materials:1.5 }; }),
        marketNegative:faultsOf(function (k) { k.iron.market = { materials:-0.1 }; }),
        weather:faultsOf(function (k) { k.fish.weather = 'tide'; }),
        riders:faultsOf(function (k) { k.horses.riders = 0.4; }),
        extra:faultsOf(function (k) { k.salt.price = 2; }),
        unknownGood:faultsOf(function (k) { k.salt.market = { e2e_spice:0.1 }; })
      };
      // A good the market table lacks is valid data and ignored at runtime.
      out.after = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
      out.before = before;
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.shipped).toEqual([
      ['grain', { provisions:0.04 }, 'harvest', 0],
      ['timber', { materials:0.05 }, null, 0],
      ['wool', { wares:0.05 }, 'grazing', 0],
      ['horses', { transport:0.06 }, 'grazing', 0.15],
      ['salt', { provisions:0.02, wares:0.02 }, null, 0],
      ['iron', { materials:0.06 }, null, 0],
      ['wine', { luxuries:0.06, provisions:0.01 }, 'harvest', 0],
      ['fish', { provisions:0.04 }, 'sea', 0]
    ]);
    expect(result.marketShape).toContain('county resource grain market must map market good ids to bonuses');
    expect(result.marketId).toContain('county resource grain market names Bad, not a snake_case good id');
    expect(result.marketRange).toContain('county resource iron gives materials a market bonus outside 0 to 1');
    expect(result.marketNegative).toContain('county resource iron gives materials a market bonus outside 0 to 1');
    expect(result.weather).toContain('county resource fish weather must be one of harvest, grazing, sea');
    expect(result.riders).toContain('county resource horses riders must be from 0 to');
    expect(result.extra).toContain('county resource salt has unknown field price');
    expect(result.unknownGood).toBe('');
    expect(result.after).toEqual(result.before);
  });

test('resources raise only their matching goods by level, and reading them draws nothing',
  async function ({ page }, testInfo) {
    await begin867(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      FB.game.setPaused(true);
      s.player.enterprises = []; s.player.enterpriseLabor = [];
      window.e2eStageWeather('storms');
      FB.ensureMarket(s);
      const saved = JSON.stringify(s.market);
      const out = { terrain:FB.world.byId[pid].terrain, views:{}, bonus:{} };
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      try {
        [['none', {}], ['grain1', { grain:1 }], ['grain3', { grain:3 }],
          ['iron2', { iron:2 }], ['salt3', { salt:3 }]].forEach(function (pair) {
          window.e2eStageResources(pair[1]);
          out.bonus[pair[0]] = FB.countyResourceMarketBonus(s, pid);
          out.resources = out.resources || {};
          out.resources[pair[0]] = FB.countyResourcesAt(s, pid);
        });
        out.readsDrawNothing = FB.getRngState() === rng && FB.getUidCounter() === uid;
        [['none', {}], ['grain1', { grain:1 }], ['grain3', { grain:3 }],
          ['iron2', { iron:2 }], ['salt3', { salt:3 }]].forEach(function (pair) {
          window.e2eStageResources(pair[1]);
          out.views[pair[0]] = window.e2eSeason(saved);
        });
      } finally {
        delete FB.activeBookmark.countyResources;
      }
      return out;
    });
    expect(result.resources.none).toEqual([]);
    expect(result.resources.grain3).toEqual([{ id:'grain', level:3 }]);
    expect(result.readsDrawNothing).toBe(true);
    // storms leave harvestMult and grazing at 1, so the bonus is level times the table's
    expect(result.bonus.none).toEqual({});
    expect(result.bonus.grain1.provisions).toBeCloseTo(0.04, 12);
    expect(result.bonus.grain3.provisions).toBeCloseTo(0.12, 12);
    expect(result.bonus.iron2.materials).toBeCloseTo(0.12, 12);
    expect(result.bonus.salt3.provisions).toBeCloseTo(0.06, 12);
    expect(result.bonus.salt3.wares).toBeCloseTo(0.06, 12);

    const v = result.views;
    const goods = Object.keys(v.none);
    expect(goods).toEqual(expect.arrayContaining(['provisions', 'wares', 'materials', 'transport', 'luxuries']));
    goods.forEach(function (id) { expect(v.none[id].resources, id).toBe(0); });
    expect(v.grain3.provisions.resources).toBeCloseTo(0.12, 12);
    expect(v.iron2.materials.resources).toBeCloseTo(0.12, 12);
    // output is linear in the level, and every other good is untouched
    const p0 = v.none.provisions.production, p1 = v.grain1.provisions.production;
    const p3 = v.grain3.provisions.production;
    expect(p1).toBeGreaterThan(p0);
    expect(p3 - p0).toBeCloseTo(3 * (p1 - p0), 6);
    goods.filter(function (id) { return id !== 'provisions'; }).forEach(function (id) {
      expect(v.grain3[id].production, 'grain leaves ' + id).toBeCloseTo(v.none[id].production, 9);
    });
    expect(v.iron2.materials.production).toBeGreaterThan(v.none.materials.production);
    goods.filter(function (id) { return id !== 'materials'; }).forEach(function (id) {
      expect(v.iron2[id].production, 'iron leaves ' + id).toBeCloseTo(v.none[id].production, 9);
    });
    // salt feeds two goods
    expect(v.salt3.provisions.production).toBeGreaterThan(v.none.provisions.production);
    expect(v.salt3.wares.production).toBeGreaterThan(v.none.wares.production);
    expect(v.salt3.materials.production).toBeCloseTo(v.none.materials.production, 9);
    // resources change no demand
    goods.forEach(function (id) {
      expect(v.grain3[id].demand, 'demand of ' + id).toBeCloseTo(v.none[id].demand, 9);
    });
  });

test('weather scales grain, wool, horses and fish bonuses, and timber ignores it',
  async function ({ page }, testInfo) {
    await begin867(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      FB.game.setPaused(true);
      s.player.enterprises = []; s.player.enterpriseLabor = [];
      FB.ensureMarket(s);
      const saved = JSON.stringify(s.market);
      const out = { scale:{}, bonus:{}, gain:{} };
      try {
        ['storms', 'fair', 'drought', 'hard_frost', 'wet'].forEach(function (kind) {
          window.e2eStageWeather(kind);
          out.scale[kind] = {};
          ['grain', 'wine', 'wool', 'horses', 'fish', 'timber', 'iron'].forEach(function (id) {
            out.scale[kind][id] = FB.countyResourceWeather(s, pid, id);
          });
          window.e2eStageResources({ grain:3, wool:2, horses:1, fish:2, timber:3 });
          out.bonus[kind] = FB.countyResourceMarketBonus(s, pid);
          const withGrain = window.e2eSeason(saved).provisions.production;
          window.e2eStageResources({});
          out.gain[kind] = withGrain - window.e2eSeason(saved).provisions.production;
        });
      } finally {
        delete FB.activeBookmark.countyResources;
      }
      return out;
    });
    const k = function (kind, id) { return result.scale[kind][id]; };
    // harvest: harvestMult; grazing: grazing siteCapacity; sea: one less seaRisk
    expect(k('storms', 'grain')).toBe(1);
    expect(k('fair', 'grain')).toBeCloseTo(1.05, 12);
    expect(k('drought', 'grain')).toBeCloseTo(0.75, 12);
    expect(k('drought', 'wine')).toBeCloseTo(0.75, 12);
    expect(k('wet', 'grain')).toBeCloseTo(0.85, 12);
    expect(k('drought', 'wool')).toBeCloseTo(0.6, 12);
    expect(k('hard_frost', 'horses')).toBeCloseTo(0.5, 12);
    expect(k('wet', 'wool')).toBe(1);
    expect(k('storms', 'fish')).toBeCloseTo(0.8, 12);
    expect(k('drought', 'fish')).toBe(1);
    ['storms', 'fair', 'drought', 'hard_frost', 'wet'].forEach(function (kind) {
      expect(k(kind, 'timber'), kind + ' timber').toBe(1);
      expect(k(kind, 'iron'), kind + ' iron').toBe(1);
    });
    // the bonus per good follows the scale of each resource feeding it
    const b = result.bonus;
    expect(b.drought.provisions).toBeCloseTo(3 * 0.04 * 0.75 + 2 * 0.04, 12);
    expect(b.storms.provisions).toBeCloseTo(3 * 0.04 + 2 * 0.04 * 0.8, 12);
    expect(b.drought.wares).toBeCloseTo(2 * 0.05 * 0.6, 12);
    expect(b.hard_frost.transport).toBeCloseTo(0.06 * 0.5, 12);
    ['storms', 'drought', 'hard_frost'].forEach(function (kind) {
      expect(b[kind].materials, kind + ' timber').toBeCloseTo(3 * 0.05, 12);
    });
    // the season's extra provisions follow the same bonus, weather by weather
    const unit = result.gain.storms / b.storms.provisions;
    expect(unit).toBeGreaterThan(0);
    ['fair', 'drought', 'hard_frost', 'wet'].forEach(function (kind) {
      expect(result.gain[kind] / b[kind].provisions, kind).toBeCloseTo(unit, 6);
    });
    expect(result.gain.drought).toBeLessThan(result.gain.fair);
  });

test('resource output is conserved through market flow and horses ease mounted men only',
  async function ({ page }, testInfo) {
    await begin867(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      FB.game.setPaused(true);
      s.player.enterprises = []; s.player.enterpriseLabor = [];
      window.e2eStageWeather('storms');
      const out = {};
      try {
        /* Conservation: every county holds ample stock so no county is
           emptied, then one season runs with rich resources at home. */
        window.e2eStageResources({ grain:3, iron:3, horses:3, wine:3 });
        const market = FB.ensureMarket(s);
        Object.keys(market.counties).forEach(function (id) {
          market.counties[id][0] = market.counties[id][0].map(function (stock) { return stock + 100000; });
        });
        const ids = market.goods, before = {}, after = {}, change = {}, imports = {}, exports = {};
        ids.forEach(function (id, g) {
          before[id] = 0; after[id] = 0; change[id] = 0; imports[id] = 0; exports[id] = 0;
          Object.keys(market.counties).forEach(function (c) { before[id] += market.counties[c][0][g]; });
        });
        window.e2eSeason(JSON.stringify(market));
        Object.keys(s.market.counties).forEach(function (c) {
          const view = FB.marketCounty(s, c).goods;
          ids.forEach(function (id, g) {
            after[id] += s.market.counties[c][0][g];
            change[id] += view[id].production - view[id].demand - (view[id].spoilage || 0);
            imports[id] += view[id].imports;
            exports[id] += view[id].exports;
          });
        });
        out.counties = Object.keys(s.market.counties).length;
        out.home = FB.marketCounty(s, pid).goods;
        out.conservation = ids.map(function (id) {
          return { id:id, error:Math.abs(after[id] - before[id] - change[id]),
            flow:Math.abs(imports[id] - exports[id]), moved:exports[id] };
        });

        /* Horses: a host of riders and foot drawing on the county. */
        const cavalry = FB.unitRoleClass('cavalry'), foot = FB.unitRoleClass('levy_infantry');
        function host(units) {
          let men = 0;
          Object.keys(units).forEach(function (id) { men += units[id]; });
          return { id:'e2e_riders', realm:s.owner[pid], at:pid, men:men, units:units, warId:null };
        }
        const mixedUnits = {}; mixedUnits[cavalry] = 500; mixedUnits[foot] = 1000;
        const footUnits = {}; footUnits[foot] = 1500;
        function use(levels, units) {
          window.e2eStageResources(levels);
          return FB.armyProvisionUse(s, host(units), pid);
        }
        const rng = FB.getRngState(), uid = FB.getUidCounter();
        out.relief = {};
        out.mixed = { none:use({}, mixedUnits), horses3:use({ horses:3 }, mixedUnits) };
        out.relief.storms = FB.countyResourceRiderRelief(s, pid);
        out.foot = { none:use({}, footUnits), horses3:use({ horses:3 }, footUnits) };
        out.grain = use({ grain:3 }, mixedUnits);
        window.e2eStageWeather('drought');
        out.mixed.droughtNone = use({}, mixedUnits);
        out.mixed.drought = use({ horses:3 }, mixedUnits);
        out.relief.drought = FB.countyResourceRiderRelief(s, pid);
        out.drawsNothing = FB.getRngState() === rng && FB.getUidCounter() === uid;
        out.classes = [cavalry, foot];
      } finally {
        delete FB.activeBookmark.countyResources;
      }
      return out;
    });
    expect(result.counties).toBeGreaterThan(1);
    expect(result.home.provisions.resources).toBeCloseTo(0.12 + 0.03, 12);
    expect(result.home.materials.resources).toBeCloseTo(0.18, 12);
    expect(result.home.transport.resources).toBeCloseTo(0.18, 12);
    expect(result.home.luxuries.resources).toBeCloseTo(0.18, 12);
    result.conservation.forEach(function (row) {
      // flow moves stock without making or losing any
      expect(row.flow, row.id + ' flow').toBeLessThan(1e-6 * Math.max(1, row.moved));
      // stock changes by production less demand and spoilage, within tenth rounding per county
      expect(row.error, row.id + ' stock').toBeLessThanOrEqual(result.counties * 0.05 + 1e-3);
    });
    expect(result.classes[0]).toBeTruthy();
    expect(result.classes[1]).toBeTruthy();
    // riders are one quarter of the host's mouths (500 riders count twice among 1500 men)
    expect(result.relief.storms).toBeCloseTo(0.45, 12);
    expect(result.mixed.horses3 / result.mixed.none).toBeCloseTo(1 - 0.45 * 500 / 2000, 9);
    expect(result.relief.drought).toBeCloseTo(0.45 * 0.6, 12);
    expect(result.mixed.drought / result.mixed.droughtNone).toBeCloseTo(1 - 0.27 * 500 / 2000, 9);
    // foot need no horses, and other resources do not feed riders
    expect(result.foot.horses3).toBeCloseTo(result.foot.none, 12);
    expect(result.grain).toBeCloseTo(result.mixed.none, 12);
    expect(result.drawsNothing).toBe(true);
  });
