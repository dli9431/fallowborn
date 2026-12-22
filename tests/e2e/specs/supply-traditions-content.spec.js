'use strict';
/* Authored supply traditions and depots (data/supply_traditions.js). Each
   world resolves its hosts to the tradition its identities declare, and the
   rows still validate beside a JSON mod there. A seeded 867 campaign of
   three traditions then drains and resupplies hosts by the declared shares,
   and each depot row refills from its own building role. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/supply_traditions.js',
  'data/cultures.js',
  'data/government_rollout.js',
  'data/climate.js',
  'data/county_resources.js',
  'js/county_resources.js',
  'js/logistics.js',
  'js/weather.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The rows this content adds. */
const TRADITIONS = ['steppe_pasture', 'tengri_pasture', 'islamic_frontier_depots', 'military_annona',
  'norse_raid_foraging', 'arab_raid_foraging', 'frankish_carts', 'latin_sea_supply'];
const DEPOTS = ['annona_granaries', 'frontier_arsenals', 'sea_convoys'];

const MUSLIM = ['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi', 'imami_pre_occultation',
  'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204', 'ismaili_tayyibi_1204'];

/* Each world and the traditions its realms must include. */
const WORLDS = [
  { id:'867', resolves:['steppe_pasture', 'islamic_frontier_depots', 'military_annona',
    'norse_raid_foraging', 'arab_raid_foraging', 'frankish_carts'],
    realms:{ byzantium:'military_annona', abbasid:'islamic_frontier_depots' } },
  /* The late antique steppe peoples carry identities that exist in their own
     worlds alone, so the sky-worship row is checked where the Mongols ride. */
  { id:'451', resolves:['military_annona'], realms:{} },
  { id:'1066', resolves:['steppe_pasture', 'military_annona', 'norse_raid_foraging', 'frankish_carts',
    'latin_sea_supply'], realms:{} },
  { id:'1096', resolves:['latin_sea_supply', 'frankish_carts', 'military_annona'], realms:{} },
  { id:'1241', resolves:['tengri_pasture', 'steppe_pasture'],
    realms:{ mongol_western_command_1241:'tengri_pasture' } }
];

/* Runs in the page: the tradition of a host of every sovereign realm, with
   the identities the rows select on. */
function resolveRealms() {
  const s = FB.state;
  FB.game.setPaused(true);
  const at = Object.keys(FB.world.byId).filter(function (pid) { return !FB.world.byId[pid].wasteland; }).sort()[0];
  return Object.keys(s.realms).filter(function (rid) {
    const realm = s.realms[rid];
    return rid !== 'player' && realm && realm.alive && !realm.liege;
  }).sort().map(function (rid) {
    const government = FB.governments.forRealm(s, rid);
    return { realm:rid, culture:FB.realmCultureId(s, rid), faith:FB.realmReligionId(s, rid),
      form:government ? government.id : null,
      tradition:FB.armySupplyTradition(s, { id:'e2e_probe_' + rid, realm:rid, men:1000, at:at,
        units:{ levy:1000 }, supply:30 }) };
  });
}

/* The declared selectors in priority order, written out independently of the
   engine's compiled rows. */
function declared(row) {
  if (['magyar', 'turkic', 'khazar'].indexOf(row.culture) >= 0) return 'steppe_pasture';
  if (row.faith === 'tengri') return 'tengri_pasture';
  if (MUSLIM.indexOf(row.faith) >= 0 && row.form === 'administrative_monarchy') return 'islamic_frontier_depots';
  if (row.culture === 'roman' || row.culture === 'greek') return 'military_annona';
  if (row.culture === 'norse') return 'norse_raid_foraging';
  if (['arabic', 'berber', 'andalusi'].indexOf(row.culture) >= 0) return 'arab_raid_foraging';
  if (row.culture === 'frankish' || row.culture === 'german') return 'frankish_carts';
  if (['norman', 'italian', 'occitan'].indexOf(row.culture) >= 0 && row.faith === 'catholic')
    return 'latin_sea_supply';
  return 'customary_supply';
}

for (const world of WORLDS) {
  test('the ' + world.id + ' world resolves each host to the tradition its identities declare',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks resolution.');
      await beginBookmark(page, testInfo, world.id);
      const rows = await page.evaluate(resolveRealms);
      const checks = await page.evaluate(function (ids) {
        return {
          faults:FB.supplyTraditionFaults(FBDATA),
          missing:ids.traditions.filter(function (id) { return !FBDATA.supplyTraditions[id]; })
            .concat(ids.depots.filter(function (id) { return !FBDATA.supplyDepots[id]; })),
          mod:FB.mods.validate({ name:'Supply content neighbour',
            supplyTraditions:{ e2e_marches:{ cultures:['english'], drainMultiplier:1.1 } } })
        };
      }, { traditions:TRADITIONS, depots:DEPOTS });
      /* The handoff record of which opening hosts a row reaches. */
      const reached = {};
      rows.forEach(function (row) {
        if (row.tradition === 'customary_supply') return;
        (reached[row.tradition] = reached[row.tradition] || []).push(row.realm);
      });
      console.log('SUPPLY CONTENT ' + world.id + ' ' + JSON.stringify(reached));
      console.log('SUPPLY DEPOTS ' + world.id + ' ' + JSON.stringify(await page.evaluate(function () {
        const s = FB.state, out = { food_store:0, garrison:0, port:0 };
        Object.keys(s.buildings || {}).forEach(function (pid) {
          (s.buildings[pid] || []).forEach(function (record) {
            const role = FB.buildingRole(record.id);
            if (Object.prototype.hasOwnProperty.call(out, role)) out[role]++;
          });
        });
        return out;
      })));
      expect(checks.faults).toEqual([]);
      expect(checks.missing).toEqual([]);
      expect(checks.mod).toEqual([]);

      const wrong = rows.filter(function (row) { return row.tradition !== declared(row); });
      expect(wrong).toEqual([]);
      const found = rows.map(function (row) { return row.tradition; });
      for (const id of world.resolves) {
        expect(found, id + ' has a host in ' + world.id).toContain(id);
      }
      for (const rid of Object.keys(world.realms)) {
        const row = rows.filter(function (r) { return r.realm === rid; })[0];
        expect(row && row.tradition, rid).toBe(world.realms[rid]);
      }
    });
}

test('a seeded campaign of three traditions drains and resupplies hosts as declared',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
    await beginBookmark(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, B = FBDATA.balance;
      FB.game.setPaused(true);
      s.eventQueue = [];
      function land(pid) { const pr = FB.world.byId[pid]; return !!pr && !pr.wasteland; }
      function holderOf(pid) { return (s.holder || {})[pid] || (s.owner || {})[pid] || null; }
      function topOf(pid) { const holder = holderOf(pid); return holder ? FB.topRealm(s, holder) : null; }
      const market = FB.ensureMarket(s), good = market.goods.indexOf('provisions');
      const counties = Object.keys(FB.world.byId).filter(function (pid) {
        return land(pid) && market.counties[pid];
      }).sort();
      const realms = Object.keys(s.realms).filter(function (rid) {
        const r = s.realms[rid];
        return rid !== 'player' && r && r.alive && !r.liege;
      }).sort();
      function fill(pid) { market.counties[pid][0][good] = Math.max(market.counties[pid][0][good], 1000000); }
      function mounted(units) { return units.horsearcher || 0; }
      function host(id, rid, at, units) {
        let men = 0;
        Object.keys(units).forEach(function (key) { men += units[key]; });
        return { id:id, realm:rid, men:men, at:at, units:units, supply:40 };
      }
      /* The daily use every row starts from: base drain, terrain, a hard
         season, the weather of the day and supply technology. */
      function customaryUse(army) {
        const pr = FB.world.byId[army.at];
        return B.supplyDrainBase * (B.supplyDrainTerrain[pr.terrain] || 1) *
          (FB.localSeasonHas(s, army.at, 'hardship') ? B.supplyWinterDrainMult : 1) *
          FB.weatherFactor(s, army.at, 'drainMult') *
          Math.max(0.1, 1 - FB.techBonus(s, 'supply', army.realm));
      }
      function declaredShare(army, tradition) {
        if (tradition === 'military_annona') return 0.9;
        if (tradition !== 'steppe_pasture' || FB.world.byId[army.at].terrain !== 'steppe') return 1;
        const kind = FB.localSeason(s, army.at);
        const forage = kind === 'spring' || kind === 'summer' ? 0.2 : kind === 'winter' ? 0 : 0.1;
        const riders = mounted(army.units) / (army.men + mounted(army.units));
        // the county's horses ease the mounted men on top of the pasture
        return (1 - forage) * (1 - 0.8 * riders) * (1 - FB.countyResourceRiderRelief(s, army.at) * riders);
      }

      /* The Byzantine host stands in its own county and the Khazar host on
         its own steppe. */
      const home = counties.filter(function (pid) { return topOf(pid) === 'byzantium'; })[0];
      const khazars = realms.filter(function (rid) {
        return FB.realmCultureId(s, rid) === 'khazar' && counties.some(function (pid) {
          return FB.world.byId[pid].terrain === 'steppe' && topOf(pid) === rid;
        });
      })[0];
      const grass = counties.filter(function (pid) {
        return FB.world.byId[pid].terrain === 'steppe' && topOf(pid) === khazars;
      })[0];
      /* The Norse host stands on unfortified ground of an enemy. */
      const norse = realms.filter(function (rid) { return FB.realmCultureId(s, rid) === 'norse'; })[0];
      const target = counties.filter(function (pid) {
        const top = topOf(pid);
        return top && top !== norse && top !== 'byzantium' && top !== khazars && s.realms[top] &&
          s.realms[top].alive && !FB.fortAt(s, pid);
      })[0];
      const found = [!!home, !!khazars && !!grass, !!norse && !!target];
      FB.registerOrdinaryWar(s, norse, { enemy:topOf(target), target:target, legacy:false,
        casus:{ type:'fabricated' } });

      const hosts = [
        host('e2e_annona', 'byzantium', home, { levy:1000 }),
        host('e2e_steppe', khazars, grass, { levy:500, horsearcher:500 }),
        host('e2e_norse', norse, target, { levy:1000 })
      ];
      const traditions = hosts.map(function (a) { return FB.armySupplyTradition(s, a); });
      const support = [];
      const adjust = FB.adjustCountySupport;
      const days = [];
      for (let day = 0; day < 8; day++) {
        s.turn++;
        hosts.forEach(function (army, i) {
          fill(army.at);
          const use = FB.armyProvisionUse(s, army);
          const before = army.supply;
          if (army.id === 'e2e_norse') {
            FB.adjustCountySupport = function (state, pid, delta) {
              support.push(delta);
              return adjust.apply(this, arguments);
            };
          }
          FB.provisionArmy(s, army);
          FB.adjustCountySupport = adjust;
          const p = army.provisioning;
          const perPoint = (army.men + mounted(army.units)) / B.armyProvisionMenPerUnit / 90 / B.supplyDrainBase;
          days.push({ host:army.id, use:use, expectedUse:customaryUse(army) * declaredShare(army, traditions[i]),
            mode:p.mode, gained:p.units / perPoint, change:army.supply - before,
            expectedChange:FB.clamp(before + p.net + (p.depot ? p.depot.points : 0), 0, 100) - before,
            raided:(p.raided || 0) / perPoint });
        });
      }
      return { found:found, traditions:traditions, days:days, support:support.length };
    });
    expect(result.found).toEqual([true, true, true]);
    expect(result.traditions).toEqual(['military_annona', 'steppe_pasture', 'norse_raid_foraging']);
    expect(result.days).toHaveLength(24);
    for (const day of result.days) {
      expect(day.use, day.host + ' use').toBeCloseTo(day.expectedUse, 6);
      expect(day.use, day.host + ' drains').toBeGreaterThan(0);
      expect(day.gained, day.host + ' resupplies').toBeGreaterThan(0);
      expect(day.change, day.host + ' supply change').toBeCloseTo(day.expectedChange, 6);
      if (day.host === 'e2e_norse') {
        expect(day.mode).toBe('requisition');
        expect(day.raided, 'raid foraging takes 0.35 of the use beyond loading').toBeCloseTo(0.35 * day.use, 6);
      } else {
        expect(day.mode).toBe('purchase');
        expect(day.raided).toBe(0);
      }
    }
    expect(result.support, 'requisition costs popular support').toBeGreaterThan(0);
  });

test('each depot row refills a host from its own building role at its declared capacity',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the depots.');
    await beginBookmark(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state;
      FB.game.setPaused(true);
      function land(pid) { const pr = FB.world.byId[pid]; return !!pr && !pr.wasteland; }
      function topOf(pid) {
        const holder = (s.holder || {})[pid] || (s.owner || {})[pid];
        return holder ? FB.topRealm(s, holder) : null;
      }
      const market = FB.ensureMarket(s), good = market.goods.indexOf('provisions');
      const buildings = Object.keys(FBDATA.buildings).sort();
      const roles = ['food_store', 'garrison', 'port'];
      const depotBuildings = buildings.filter(function (id) { return roles.indexOf(FB.buildingRole(id)) >= 0; });
      /* A county with no depot building of its own or one overland step
         away, so the staged building is the only depot in range. */
      function bare(pid) {
        return [pid].concat(Object.keys(FB.world.adj[pid] || {})).every(function (n) {
          return depotBuildings.every(function (id) { return !FB.hasBuildingIn(s, n, id); });
        });
      }
      const used = {};
      return roles.map(function (role) {
        const pid = Object.keys(FB.world.byId).sort().filter(function (id) {
          const top = topOf(id);
          return land(id) && market.counties[id] && !used[id] && top && top !== 'player' && s.realms[top] &&
            s.realms[top].alive && bare(id) && !(FB.countyOccupiedOrBesieged && FB.countyOccupiedOrBesieged(s, id));
        })[0];
        used[pid] = true;
        const building = buildings.filter(function (id) { return FB.buildingRole(id) === role; })[0];
        const army = { id:'e2e_depot_' + role, realm:topOf(pid), men:1000, at:pid, units:{ levy:1000 }, supply:30 };
        market.counties[pid][0][good] = Math.max(market.counties[pid][0][good], 1000000);
        s.turn++;
        FB.provisionArmy(s, army);
        const without = army.provisioning.depot || null;
        s.buildings[pid] = (s.buildings[pid] || []).concat([{ s:0, id:building }]);
        s.turn++;
        army.supply = 30;
        FB.provisionArmy(s, army);
        const depot = army.provisioning.depot || null;
        const out = { role:role, without:without, id:depot && depot.id, here:!!depot && depot.pid === pid,
          points:depot && depot.points,
          change:army.supply - 30, net:army.provisioning.net };
        /* The staged building must not serve the next row's county. */
        s.buildings[pid] = s.buildings[pid].slice(0, -1);
        return out;
      });
    });
    const expected = { food_store:['annona_granaries', 1], garrison:['frontier_arsenals', 0.6],
      port:['sea_convoys', 1] };
    expect(result).toHaveLength(3);
    for (const row of result) {
      expect(row.without, row.role + ' county has no depot before').toBeNull();
      expect(row.id, row.role).toBe(expected[row.role][0]);
      expect(row.here).toBe(true);
      expect(row.points).toBeCloseTo(expected[row.role][1], 6);
      expect(row.change).toBeCloseTo(row.net + row.points, 6);
    }
  });
