'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/ai_decisions.js', 'data/climate.js', 'data/map_data.js',
  'js/ai_decisions.js', 'js/climate.js', 'js/weather.js', 'js/armies.js',
  'js/logistics.js', 'js/wars.js', 'js/balance.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

/* AI rulers plan around weather (docs/designs/ai-decisions.md, Weather;
   docs/designs/war.md). Weather is staged per county through two climate
   zones added by a JSON mod: a county's zone is chosen by a test override
   of FB.climateZoneOf, so the derived weather, hardship, march days and
   supply use all read the ordinary tables. Each case checks a pure route
   search or one ruler's seasonal campaign choice; nothing is simulated. */

test.describe.configure({ mode:'parallel' });

async function stageWeather(page) {
  await page.evaluate(function () {
    const s = FB.state, now = s.date.season, next = (now + 1) % 4;
    function zone(name, nextKind, nextWeather) {
      const seasons = ['spring', 'summer', 'spring', 'summer'];
      const weather = [{ fair:1 }, { fair:1 }, { fair:1 }, { fair:1 }];
      seasons[now] = 'autumn';
      seasons[next] = nextKind;
      weather[next] = {}; weather[next][nextWeather] = 1;
      return { name:name, seasons:seasons, weather:weather };
    }
    /* e2e_fair: mild all year. e2e_frost: a hard frost in every season.
       e2e_hard_winter and e2e_mild_winter: today is autumn, and next
       season is a hard winter or a mild one. e2e_wet_next: next season is
       wet (march +35%) without hardship. The march and supply factors sit
       on the season kinds here and the days have none, so each cost is one
       plain product; the shipped days are covered by weather-march.spec.js
       and weather-supply.spec.js. */
    Object.keys(FBDATA.dayWeatherKinds).forEach(function (id) {
      delete FBDATA.dayWeatherKinds[id].marchMult;
      delete FBDATA.dayWeatherKinds[id].drainMult;
    });
    FBDATA.weatherKinds.hard_frost.drainMult = 1.15;
    FBDATA.weatherKinds.wet.marchMult = 1.35;
    FBDATA.weatherKinds.storms.marchMult = 1.15;
    FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:{
      e2e_fair:{ name:'Fair', seasons:['spring', 'spring', 'spring', 'spring'],
        weather:[{ fair:1 }, { fair:1 }, { fair:1 }, { fair:1 }] },
      e2e_frost:{ name:'Frost', seasons:['spring', 'spring', 'spring', 'spring'],
        weather:[{ hard_frost:1 }, { hard_frost:1 }, { hard_frost:1 }, { hard_frost:1 }] },
      e2e_hard_winter:zone('Hard winter', 'winter', 'hard_frost'),
      e2e_mild_winter:zone('Mild winter', 'mild_winter', 'fair'),
      e2e_wet_next:zone('Wet next', 'spring', 'wet')
    } })));
    const base = FB.climateZoneOf;
    window.e2eZones = { all:'e2e_fair', counties:{} };
    FB.climateZoneOf = function (pid, definition) {
      if (definition) return base(pid, definition);
      const z = window.e2eZones;
      return Object.prototype.hasOwnProperty.call(z.counties, pid) ? z.counties[pid] : z.all;
    };
    window.e2eSetZones = function (all, counties) {
      window.e2eZones = { all:all, counties:counties || {} };
      FB.weatherReset();
    };
    window.e2eSetZones('e2e_fair');
  });
}

/* Two land routes of equal days from A to D, through B or through C, with
   no other two-leg route, all four counties sharing one terrain. */
async function stageDiamond(page) {
  return page.evaluate(function () {
    const s = FB.state, world = FB.world;
    const rid = Object.keys(s.realms).sort().find(function (id) {
      return id !== 'player' && s.realms[id].alive;
    });
    function land(a, b) {
      const pa = world.byId[a], pb = world.byId[b];
      return pa && pb && !pa.wasteland && !pb.wasteland && !FB.waterCrossing(a, b);
    }
    const host = { id:'e2e_weather_host', realm:rid, men:1000, supply:100 };
    function days(a, b) { host.at = a; return FB.armyLegQuote(s, host, a, b).totalDays; }
    let found = null;
    Object.keys(world.byId).sort().some(function (a) {
      const adjA = world.adj[a] || {};
      const near = Object.keys(adjA).sort().filter(function (b) { return land(a, b); });
      return near.some(function (b) {
        return near.some(function (c) {
          if (c <= b || world.byId[b].terrain !== world.byId[c].terrain) return false;
          return Object.keys(world.adj[b] || {}).sort().some(function (d) {
            if (d === a || adjA[d] || !(world.adj[c] || {})[d] || !land(b, d) || !land(c, d)) return false;
            const common = Object.keys(adjA).filter(function (x) { return (world.adj[x] || {})[d]; });
            if (common.length !== 2) return false;
            const viaB = days(a, b) + days(b, d), viaC = days(a, c) + days(c, d);
            if (viaB !== viaC) return false;
            const blocked = [b, c, d].some(function (pid) {
              return FB.fortBlocksArmy(s, pid, host) ||
                FB.fortBlocksArmy(s, pid, { id:'e2e_player_probe', realm:'player', men:1000, at:a });
            });
            if (blocked) return false;
            host.at = a;
            const route = FB.findArmyPath(s, host, d);
            if (!route || route.blockedByFort || route.path.length !== 2 || route.totalDays !== viaB) return false;
            found = { rid:rid, a:a, b:b, c:c, d:d, days:viaB, terrain:world.byId[b].terrain };
            return true;
          });
        });
      });
    });
    if (!found) throw new Error('No equal two-route diamond in the staged map');
    window.e2eDiamond = found;
    return found;
  });
}

test('an AI host takes the drier of two equal routes; the player and a zero weight route by days',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await stageWeather(page);
    const diamond = await stageDiamond(page);
    const result = await page.evaluate(function () {
      const s = FB.state, g = window.e2eDiamond;
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      function route(realm, frost) {
        const counties = {}; counties[frost] = 'e2e_frost';
        window.e2eSetZones('e2e_fair', counties);
        const r = FB.findArmyPath(s, { id:'e2e_route_' + realm, realm:realm, men:1000, supply:100, at:g.a, from:g.a }, g.d);
        return { path:r.path, days:r.totalDays };
      }
      const out = {
        weather:(function () {
          const counties = {}; counties[g.b] = 'e2e_frost';
          window.e2eSetZones('e2e_fair', counties);
          return { b:FB.weatherAt(s, g.b), c:FB.weatherAt(s, g.c),
            hardship:FB.localSeasonHas(s, g.b, 'hardship'),
            weightB:FB.weatherSupplyWeightAt(s, g.b, s.date.year, s.date.season),
            weightC:FB.weatherSupplyWeightAt(s, g.c, s.date.year, s.date.season) };
        })(),
        ai:{ frostB:route(g.rid, g.b), frostC:route(g.rid, g.c) },
        player:{ frostB:route('player', g.b), frostC:route('player', g.c) }
      };
      FB.mods.apply({ balance:{ aiWeatherRouteWeight:0 } });
      out.zero = { frostB:route(g.rid, g.b), frostC:route(g.rid, g.c) };
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      return out;
    });
    const g = diamond;
    expect(result.weather).toEqual({ b:'hard_frost', c:'fair', hardship:true,
      weightB:expect.any(Number), weightC:1 });
    expect(result.weather.weightB).toBeCloseTo(1.15 * 1.4, 8);
    // the AI host goes round the frost, whichever side it is on
    expect(result.ai.frostB).toEqual({ path:[g.c, g.d], days:g.days });
    expect(result.ai.frostC).toEqual({ path:[g.b, g.d], days:g.days });
    // the player's host and a zero route weight keep the days-only route,
    // the same through either staging
    expect(result.player.frostB).toEqual(result.player.frostC);
    expect(result.zero.frostB).toEqual(result.zero.frostC);
    expect(result.zero.frostB.days).toBe(g.days);
    expect([g.b, g.c]).toContain(result.zero.frostB.path[0]);
    expect(result.pure).toBe(true);
  });

test('quotes and AI plans equal those of the season kind, and take the average of its days once days have effects',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await stageWeather(page);
    await stageDiamond(page);
    const result = await page.evaluate(function () {
      const s = FB.state, g = window.e2eDiamond, kinds = Object.keys(FBDATA.weatherKinds);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const zones = {};
      kinds.forEach(function (kind) {
        const chances = {}; chances[kind] = 1;
        zones['e2e_all_' + kind] = { name:kind, seasons:['spring', 'spring', 'spring', 'spring'],
          weather:[chances, chances, chances, chances] };
      });
      FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:zones })));
      const host = { id:'e2e_quote', realm:g.rid, men:1000, supply:100, at:g.a, from:g.a };
      const landDays = FB.armyMarchDays(s, g.rid, host);
      // the rules written out from given march and supply factors
      function legDays(from, to, march) {
        const terrain = FBDATA.balance.terrainMarchMult[FB.world.byId[to].terrain] || 1;
        return Math.max(1, Math.round(landDays * terrain * march * FB.landRouteUnits(from, to)));
      }
      function weight(kind, drain) {
        return drain * (FBDATA.weatherKinds[kind].hardship ? FBDATA.balance.supplyWinterDrainMult : 1);
      }
      function own(kind, field) { return FBDATA.weatherKinds[kind][field] || 1; }
      function routeCost(middle, march, supply) {
        return Math.max(1, Math.round(legDays(g.a, middle, march) * 100 *
          Math.max(0.1, 1 + FBDATA.balance.aiWeatherRouteWeight * (supply - 1)))) + legDays(middle, g.d, 1) * 100;
      }
      const out = { rows:[], days:[] };
      kinds.forEach(function (kind) {
        const march = own(kind, 'marchMult'), supply = weight(kind, own(kind, 'drainMult'));
        window.e2eSetZones('e2e_all_' + kind);
        const plan = FB.armyOrderPlan(s, host, g.d);
        let from = g.a, wanted = 0, plain = 0;
        plan.path.forEach(function (to) {
          const sea = FB.waterCrossing(from, to) ? FB.armyLegQuote(s, host, from, to).totalDays : 0;
          wanted += sea || legDays(from, to, march);
          plain += sea || legDays(from, to, 1);
          from = to;
        });
        const cost = FB.weatherForecastCost(s, g.b);
        const seen = { kind:kind, days:plan.totalDays, weatherDays:plan.weatherDays,
          leg:FB.armyLegQuote(s, host, g.a, g.b).totalDays,
          weight:FB.weatherSupplyWeightAt(s, g.b, s.date.year, s.date.season),
          cost:cost, held:FB.aiCampaignWeatherHolds(s, g.rid, g.b) };
        const only = {}; only[g.b] = 'e2e_all_' + kind;
        window.e2eSetZones('e2e_fair', only);
        seen.first = FB.findArmyPath(s, host, g.d).path[0];
        out.rows.push({ seen:seen, wanted:{ kind:kind, days:wanted, weatherDays:wanted - plain,
          leg:legDays(g.a, g.b, march), weight:supply, cost:supply * march,
          held:supply * march >= FBDATA.balance.aiWeatherHoldCost,
          // equal routes fall to the smaller id, which is b
          first:routeCost(g.b, march, supply) <= routeCost(g.c, 1, 1) ? g.b : g.c } });
      });

      /* Days with effects of their own: a wet season is 20 clear, 66 rain and
         14 storm. The quote is the same on every day, whatever today's is. */
      FBDATA.dayWeatherKinds.rain.marchMult = 3;
      FBDATA.dayWeatherKinds.clear.drainMult = 2;
      window.e2eSetZones('e2e_all_wet');
      const today = s.date.day, seenKinds = {};
      for (let day = 1; day <= 90; day += 5) {
        s.date.day = day;
        seenKinds[FB.dayWeatherAt(s, g.b)] = true;
        out.days.push([FB.armyLegQuote(s, host, g.a, g.b).totalDays,
          FB.weatherSupplyWeightAt(s, g.b, s.date.year, s.date.season), FB.weatherForecastCost(s, g.b)]);
      }
      s.date.day = today;
      out.kindsSeen = Object.keys(seenKinds).length;
      out.march = own('wet', 'marchMult') * (0.2 + 0.66 * 3 + 0.14);
      out.averageLeg = legDays(g.a, g.b, out.march);
      out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.rows.length).toBe(5);
    result.rows.forEach(function (row) { expect(row.seen).toEqual(row.wanted); });
    // the season changes both choices, so the equal rows above mean something
    expect(result.rows.some(function (row) { return row.seen.held; })).toBe(true);
    expect(result.rows.some(function (row) { return !row.seen.held; })).toBe(true);
    expect(new Set(result.rows.map(function (row) { return row.seen.first; })).size).toBe(2);
    expect(result.kindsSeen).toBeGreaterThan(1);
    result.days.forEach(function (day) {
      expect(day[0]).toBe(result.averageLeg);
      expect(day[1]).toBeCloseTo(1.2, 9);
      expect(day[2]).toBeCloseTo(1.2 * result.march, 9);
    });
    expect(result.pure).toBe(true);
  });

test('staged march ledger: AI host losses to supply before and after weather routing',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await stageWeather(page);
    await stageDiamond(page);
    const result = await page.evaluate(function () {
      const s = FB.state, g = window.e2eDiamond;
      const rate = FBDATA.balance.supplyAttritionPerDay === undefined ? 0.0025 : FBDATA.balance.supplyAttritionPerDay;
      function hostAt(pid) { return { id:'e2e_ledger', realm:g.rid, men:1000, supply:100, at:pid, from:pid }; }
      // the days-only route's middle county takes the frost
      window.e2eSetZones('e2e_fair');
      FB.mods.apply({ balance:{ aiWeatherRouteWeight:0 } });
      const plain = FB.findArmyPath(s, hostAt(g.a), g.d).path;
      const frost = plain[0], dry = frost === g.b ? g.c : g.b;
      const counties = {}; counties[frost] = 'e2e_frost';
      window.e2eSetZones('e2e_fair', counties);
      /* Walk a fixed run: march the route a leg at a time, paying each
         day's supply use (FB.armyProvisionUse) where the host is headed,
         then stand ten days at the goal. Once supply is gone the host
         loses supplyAttritionPerDay of its men each day, as in the daily
         supply phase. Supply starts just above the dry route's whole need. */
      function need(path) {
        const host = hostAt(g.a); let from = g.a, total = 0;
        path.concat([g.d, g.d]).forEach(function (to, i) {
          const legDays = i < path.length ? FB.armyLegQuote(s, host, from, to).totalDays : 5;
          for (let day = 0; day < legDays; day++) total += FB.armyProvisionUse(s, host, to);
          from = to;
        });
        return total;
      }
      const start = need([dry, g.d]) + 0.01;
      function ledger(path) {
        const host = hostAt(g.a); let from = g.a, supply = start, used = 0, lost = 0, starving = 0;
        path.concat([g.d, g.d]).forEach(function (to, i) {
          const legDays = i < path.length ? FB.armyLegQuote(s, host, from, to).totalDays : 5;
          for (let day = 0; day < legDays; day++) {
            const use = FB.armyProvisionUse(s, host, to);
            used += use; supply = Math.max(0, supply - use);
            if (supply <= 0) {
              const loss = Math.max(1, Math.round(host.men * rate));
              host.men -= loss; lost += loss; starving++;
            }
          }
          from = to;
        });
        return { path:path, supplyUsed:Math.round(used * 100) / 100, starvingDays:starving, menLost:lost };
      }
      const before = ledger(FB.findArmyPath(s, hostAt(g.a), g.d).path);
      FB.mods.apply({ balance:{ aiWeatherRouteWeight:1 } });
      const after = ledger(FB.findArmyPath(s, hostAt(g.a), g.d).path);
      return { frost:frost, dry:dry, startSupply:Math.round(start * 100) / 100, before:before, after:after };
    });
    await testInfo.attach('weather-ai-supply-ledger', { body:JSON.stringify(result, null, 2), contentType:'application/json' });
    console.log('WEATHER AI SUPPLY LEDGER ' + JSON.stringify(result));
    expect(result.before.path[0]).toBe(result.frost);
    expect(result.after.path[0]).toBe(result.dry);
    expect(result.after.supplyUsed).toBeLessThan(result.before.supplyUsed);
    expect(result.after.menLost).toBe(0);
    expect(result.before.menLost).toBeGreaterThan(0);
  });

/* One AI ruler with two lawful frontier claims in the real map
   (the staging ai-expansion-ranking.spec.js proves declares). */
async function stageFrontier(page) {
  return page.evaluate(function () {
    const s = FB.state;
    FB.ordinaryWars(s).forEach(function (w) { FB.settleOrdinaryWar(s, w.id, 'invalid'); });
    s.truces = {}; s.alliances = []; s.greatHolyWar = null;
    s.rebellions = { groups:{}, warnings:{}, cooldowns:{} };
    s.player.tier = 7; s.player.liege = null; s.player.provs = [s.player.provinceId];
    FB.foundPlayerRealm(s);
    const actors = Object.keys(s.realms).sort().filter(function (id) {
      return id !== 'player' && s.realms[id].alive && FB.realmRulerCharacterSnapshot(s, id) &&
        FB.governments.forRealm(s, id).id === 'territorial';
    }).slice(0, 3);
    if (actors.length !== 3) throw new Error('Three territorial rulers required');
    let ids;
    Object.keys(FB.world.byId).sort().some(function (home) {
      const dj = FB.dejureOf(home), adj = FB.world.adj[home] || {};
      if (!dj.duchy || !dj.kingdom) return false;
      return Object.keys(adj).sort().some(function (compact) {
        if (FB.dejureOf(compact).duchy !== dj.duchy) return false;
        return Object.keys(adj).sort().some(function (outward) {
          const other = FB.dejureOf(outward);
          if (compact <= outward || other.kingdom !== dj.kingdom || other.duchy === dj.duchy) return false;
          const extra = Object.keys(FB.world.adj[compact] || {}).sort().find(function (pid) {
            return pid !== home && pid !== outward && FB.dejureOf(pid).duchy === dj.duchy &&
              !(FB.world.adj[outward] || {})[pid];
          });
          if (!extra) return false;
          ids = { rid:actors[0], enemy:actors[1], other:actors[2], home:home, extra:extra,
            compact:compact, outward:outward };
          return true;
        });
      });
    });
    if (!ids) throw new Error('No two-claim frontier in the real map');
    Object.keys(s.owner).forEach(function (pid) { s.owner[pid] = 'player'; s.holder[pid] = 'player'; });
    actors.forEach(function (id) {
      const r = s.realms[id]; r.liege = null; r.favor = 0;
      r.rank = id === ids.rid ? 3 : 1;
      delete r.ruler.personality;
    });
    s.realms[ids.rid].capital = ids.home;
    s.realms[ids.enemy].capital = ids.compact;
    s.realms[ids.other].capital = ids.outward;
    [ids.home, ids.extra, ids.compact, ids.outward].forEach(function (pid) {
      const holder = pid === ids.compact ? ids.enemy : pid === ids.outward ? ids.other : ids.rid;
      s.holder[pid] = holder; s.owner[pid] = holder;
      s.dev[pid] = pid === ids.outward ? 30 : pid === ids.compact ? 3 : 40;
      FB.setCountySupport(s, pid, 100);
    });
    s.warLaws = {};
    Object.keys(s.realms).forEach(function (id) {
      if (id !== ids.enemy && id !== ids.other && id !== ids.rid)
        s.truces[JSON.stringify([id, ids.rid].sort())] = s.turn + 720;
    });
    FB.invalidateRealmCache();
    FB.realmRulerCharacterSnapshot(s, ids.rid).traits = [];
    FB.ensureAgency(s);
    s.agency.rulerAims[ids.rid] = { id:'secure_dynasty', generation:FB.realmRulerGeneration(s, ids.rid), sinceYear:s.date.year };
    const eager = JSON.parse(JSON.stringify(FBDATA.aiDecisionPolicies.ordinary_war));
    eager.parameters.chance = 1; eager.parameters.minimumStrengthRatio = 0; eager.parameters.aggressionAppetite = 10;
    eager.adjustments = [];
    FB.mods.apply({ aiDecisionPolicies:{ weather_willingness:eager }, balance:{ aiWarPolicy:'weather_willingness' } });
    [ids.compact, ids.outward].forEach(function (pid) {
      const cause = Object.assign({ enemy:pid === ids.compact ? ids.enemy : ids.other }, FB.territorialWarRights(s, ids.rid, pid)[0]);
      if (!cause.type || !FB.warDeclarationPreview(s, ids.rid, [cause]).valid) throw new Error('Both frontier claims must be legal');
    });
    window.e2eFrontier = ids;
    /* One campaign pass on a copy, with every county in zone `all` and
       the named counties in their own zones. */
    window.e2eCampaign = function (all, counties) {
      const other = JSON.parse(JSON.stringify(s));
      window.e2eSetZones(all, counties);
      FB.invalidateRealmCache();
      const chance = FB.governments.call(other, ids.rid, 'ai', 'goals', {}).warChance;
      FB.setRngState(73); FB.chance(chance); const considered = FB.getRngState();
      FB.setRngState(73);
      const held = { compact:FB.aiCampaignWeatherHolds(other, ids.rid, ids.compact),
        outward:FB.aiCampaignWeatherHolds(other, ids.rid, ids.outward) };
      const cost = FB.weatherForecastCost(other, ids.compact);
      const uid = FB.getUidCounter();
      FB.realmCampaignAI(other, ids.rid);
      const wars = FB.realmWars(other, ids.rid).map(function (w) { return { target:w.target, type:w.casus.type }; });
      return { wars:wars, held:held, cost:Math.round(cost * 10000) / 10000,
        heldRngOnly:FB.getRngState() === considered, uid:FB.getUidCounter() === uid };
    };
    return ids;
  });
}

test('an AI ruler holds a campaign before a hard winter and takes a claim whose season is mild',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await stageWeather(page);
    const ids = await stageFrontier(page);
    const out = await page.evaluate(function () {
      const ids = window.e2eFrontier;
      const onlyCompact = {}; onlyCompact[ids.compact] = 'e2e_hard_winter';
      return {
        mild:window.e2eCampaign('e2e_mild_winter'),
        hard:window.e2eCampaign('e2e_hard_winter'),
        split:window.e2eCampaign('e2e_mild_winter', onlyCompact),
        wet:window.e2eCampaign('e2e_wet_next'),
        limits:{ hold:FBDATA.balance.aiWeatherHoldCost, route:FBDATA.balance.aiWeatherRouteWeight },
        faults:[FB.mods.validate({ balance:{ aiWeatherHoldCost:-1 } }).length > 0,
          FB.mods.validate({ balance:{ aiWeatherRouteWeight:11 } }).length > 0,
          FB.mods.validate({ name:'ok', balance:{ aiWeatherHoldCost:2, aiWeatherRouteWeight:0.5 } }).length]
      };
    });
    expect(out.limits).toEqual({ hold:1.4, route:1 });
    expect(out.faults).toEqual([true, true, 0]);
    // a mild winter: the ruler declares on its first claim
    expect(out.mild.cost).toBe(1);
    expect(out.mild.held).toEqual({ compact:false, outward:false });
    expect(out.mild.wars).toEqual([{ target:ids.compact, type:'dejure' }]);
    // a hard winter (hardship 1.4 times a hard frost's 1.15): no campaign,
    // and only the consideration roll was drawn
    expect(out.hard.cost).toBeCloseTo(1.61, 8);
    expect(out.hard.held).toEqual({ compact:true, outward:true });
    expect(out.hard.wars).toEqual([]);
    expect(out.hard.heldRngOnly).toBe(true);
    expect(out.hard.uid).toBe(true);
    // the hard winter only at the first claim: the ruler takes the other one
    expect(out.split.held).toEqual({ compact:true, outward:false });
    expect(out.split.wars).toEqual([{ target:ids.outward, type:'dejure' }]);
    // wet ground alone (march +35%) stays under the default limit
    expect(out.wet.cost).toBeCloseTo(1.35, 8);
    expect(out.wet.wars).toEqual([{ target:ids.compact, type:'dejure' }]);
  });

test('weather planning limits vary through an imported JSON mod',
  async function ({ page }, testInfo) {
    const mod = { name:'Weather-tolerant and wet-wary AI',
      balance:{ aiWeatherHoldCost:1.3, aiWeatherRouteWeight:0 } };
    await openGameWithMods(page, testInfo, JSON.stringify(mod));
    await startDeterministicGame(page);
    await stageWeather(page);
    const ids = await stageFrontier(page);
    const out = await page.evaluate(function () {
      const wary = { wet:window.e2eCampaign('e2e_wet_next'), mild:window.e2eCampaign('e2e_mild_winter'),
        limits:{ hold:FBDATA.balance.aiWeatherHoldCost, route:FBDATA.balance.aiWeatherRouteWeight } };
      FB.mods.apply({ balance:{ aiWeatherHoldCost:0 } });
      return { wary:wary, off:window.e2eCampaign('e2e_hard_winter') };
    });
    expect(out.wary.limits).toEqual({ hold:1.3, route:0 });
    // the imported limit 1.3 holds for wet ground too
    expect(out.wary.wet.wars).toEqual([]);
    expect(out.wary.mild.wars).toEqual([{ target:ids.compact, type:'dejure' }]);
    // a zero limit turns the hold off: the old behaviour declares into a hard winter
    expect(out.off.held).toEqual({ compact:false, outward:false });
    expect(out.off.wars).toEqual([{ target:ids.compact, type:'dejure' }]);
  });
