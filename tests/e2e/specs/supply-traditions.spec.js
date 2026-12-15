'use strict';
/* Economy as data: supply traditions, depots and supply trains. Seeded 867
   and 1066 seasons with wars and hosts in the field keep the fingerprints
   recorded from the code before supply traditions existed, with every host
   provisioning under the default row. Two independent JSON mods then add
   rows: a steppe tradition for horse archers with pasture and forage and a
   granary depot in one; a supply train class, an English drain tradition
   and a raiding levy tradition in the other. Bad rows are rejected without
   changing anything. */
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'index.html',
  'data/supply_traditions.js',
  'data/fx_keys.js',
  'data/units.js',
  'data/technology.js',
  'data/map_data.js',
  'js/balance.js',
  'js/armies.js',
  'js/logistics.js',
  'js/market.js',
  'js/mods.js',
  'js/day_phases.js'
]));
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');

test.describe.configure({ mode:'parallel' });

/* The ids this contract adds to the base catalogue. */
const NEW_IDS = {
  supplyTraditions:['customary_supply'],
  supplyDepots:[],
  techImpactReviews:['supply_traditions', 'supply_depots', 'supply_trains'],
  balance:['supplyDevastationDevLoss', 'supplyDevastationProductionShock', 'supplyDevastationDemandShock',
    'supplyDevastationFlowShock', 'supplyDevastationShockSeasons']
};

/* Fingerprints recorded from the code before supply traditions existed (the
   economy-setup season record). */
const PASSES = [['day', 350], ['day', 351], ['day', 352], ['day', 353], ['day', 354], ['day', 355],
  ['day', 356], ['day', 357], ['day', 358], ['day', 359], ['season', 360], ['day', 361]];
function forkSlices(market, armies, armyLogistics, treasuryAccounting, council, realms, player,
  fiscalCrisis, chars, owner, dev) {
  return { market:market, armies:armies, armyLogistics:armyLogistics,
    treasuryAccounting:treasuryAccounting, council:council, realms:realms, player:player,
    fiscalCrisis:fiscalCrisis, chars:chars, owner:owner, dev:dev };
}
const FORK = {
  '867':{ label:'season', turn:361, date:{ year:868, season:0, day:2 }, rng:2781691202, uid:1662,
    hosts:7, aiHosts:6, wars:5, armiesFnv:1945246399,
    slices:forkSlices(3226289993, 3731164769, 3637113241, 122832441, 3448930103, 3396850467,
      550559406, 2759407169, 2202203336, 868625020, 3846711632),
    facts:{ institution:'council', granted:['bath', 'dorset'], playerWar:['mercia', 'gloucester'],
      aiWars:[['abbasid', 'byzantium', 'caesarea'], ['abyssinia', 'makuria', 'soba']],
      members:[['seneschal', 'd_devon'], ['constable', 'd_kent'], ['treasurer', 'd_sussex'],
        ['almoner', 'pv_bath'], ['chamberlain', 'pv_dorset']] },
    passes:PASSES, stateBytes:2543823,
    sha256:'7d7a49d0a36738aa649b7e0424fca79110cb18412854bc6c671d721cc511d6ad' },
  '1066':{ label:'season', turn:361, date:{ year:1067, season:0, day:2 }, rng:254348522, uid:1703,
    hosts:5, aiHosts:4, wars:3, armiesFnv:3037553307,
    slices:forkSlices(547614838, 1810746176, 3720301079, 1788241966, 1996966820, 4012170910,
      3400310430, 634287013, 1118452230, 3793793656, 303307329),
    facts:{ institution:'estates', granted:[], playerWar:['brittany_1066', 'rennes'],
      aiWars:[['abyssinia_1066', 'makuria_1066', 'soba'], ['alania_1066', 'cumans_1066', 'atil']],
      estates:true, liege:'france' },
    passes:PASSES, stateBytes:2769645,
    sha256:'0646ba4c39460b91dfffc49c763f361ece310a272cc7c487742afc87122f0a75' }
};

/* A crowned king who seats a council, and a duke who sits in his liege's
   Estates. */
const SEASONS = [
  { id:'867', institution:'council', code:'ECONOMY-867-aethelred_wessex_867-winchester-m-Æthelred_I' },
  { id:'1066', institution:'estates', code:'ECONOMY-1066-william_1066-rouen-m-William_the_Bastard' }
];

/* Browser-local automation is not part of a save, so the seasons fix it. */
const AUTOMATION = {
  minor:false, major:false, war:false, all:true, style:'first',
  hosts:'manual', hostResupply:true, buySupplies:true, forceSupplies:false,
  supplyTarget:75, build:false, research:false, researchMode:'cheapest'
};

/* Ordinary JSON mod: horse archers graze and forage on the steppe, and a
   standing food store is a depot that refills hosts two steps away. */
const STEPPE = JSON.stringify({
  name:'Supply traditions: steppe riders',
  supplyTraditions:{
    e2e_steppe_riders:{ unitRoles:['horse_archer'], priority:5, drainMultiplier:0.9,
      pasture:{ terrains:['steppe'], mountedShare:0.8 }, forage:{ steppe:{ any:0.1 } } }
  },
  supplyDepots:{
    e2e_granary:{ buildingRole:'food_store', capacity:4, range:2 }
  }
});

/* Ordinary JSON mod: supply wagons, a heavier English drain and levy hosts
   that raid for food and requisition harshly. */
const WAGONS = JSON.stringify({
  name:'Supply traditions: wagons and raiders',
  unitClasses:{
    e2e_wagons:{ role:'supply_train', name:'Supply wagons', icon:'🛒', quality:0.5,
      upkeepPer100:1, casualtyOrder:0, supplyDays:50 }
  },
  supplyTraditions:{
    e2e_english_marches:{ cultures:['english'], priority:10, drainMultiplier:1.2 },
    e2e_raiding_levies:{ unitRoles:['levy_infantry'], raidForage:{ share:0.5, devastationChance:1 },
      requisition:{ support:2, standing:0.5 } }
  }
});

async function startRuler(page, testInfo, season, mods) {
  await useReleasedStartRules(page);
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  /* The recorded values hold with only the data-systems default rows. */
  await keepDataSystemDefaults(page);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(season.code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  expect(await page.evaluate(function (automation) {
    FB.game.setPaused(true);
    Object.keys(automation).forEach(function (key) { FB.game.auto[key] = automation[key]; });
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.ui && FB.ui.coachmarkReset) FB.ui.coachmarkReset();
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    return { bookmark:FB.state.start.id, seed:FB.state.seed };
  }, AUTOMATION)).toEqual({ bookmark:season.id, seed:season.code });
  expect(await dataSystemContentRows(page), 'the start kept the default rows').toEqual([]);
}

/* Runs in the page. Stages the economy-setup season exactly (wars, the
   institution, the date), passes twelve days across the season and year
   boundary and records it; then reads the tradition of every host. */
function runSupplySeason(institution) {
  const s = FB.state, p = s.player, G = FB.game;
  G.setPaused(true);
  s.eventQueue = [];
  function fnv(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash >>> 0;
  }
  function plain(value) {
    return value === undefined ? null : JSON.parse(JSON.stringify(value));
  }
  function land(pid) { const pr = FB.world.byId[pid]; return !!pr && !pr.wasteland; }
  function sovereign(rid) { return rid ? FB.topRealm(s, rid) : null; }
  function topOf(pid) { const owner = s.owner && s.owner[pid]; return owner ? sovereign(owner) : null; }
  function countiesOf(rid) {
    return Object.keys(s.owner).filter(function (pid) { return land(pid) && topOf(pid) === rid; }).sort();
  }
  function borderOf(counties, rid, exclude) {
    for (const pid of counties.slice().sort()) {
      for (const next of Object.keys(FB.world.adj[pid] || {}).sort()) {
        if (!land(next) || FB.waterCrossing(pid, next)) continue;
        const other = topOf(next);
        if (!other || other === rid || exclude.indexOf(other) >= 0) continue;
        if (s.realms[other] && s.realms[other].alive) return { enemy:other, target:next };
      }
    }
    return null;
  }
  function record(label) {
    const armies = (s.armies || []).map(function (a) {
      return [a.id, a.realm, a.at, a.men, Math.round((Number(a.supply) || 0) * 1000) / 1000];
    }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    const slices = {};
    ['market', 'armies', 'armyLogistics', 'treasuryAccounting', 'council', 'realms', 'player',
      'fiscalCrisis', 'chars', 'owner', 'dev'].forEach(function (key) {
      slices[key] = fnv(JSON.stringify(s[key] === undefined ? null : s[key]));
    });
    return { label:label, turn:s.turn, date:plain(s.date), rng:FB.getRngState() >>> 0,
      uid:FB.getUidCounter(), hosts:armies.length,
      aiHosts:armies.filter(function (a) { return a[1] !== 'player'; }).length,
      wars:FB.ordinaryWars(s).length, armiesFnv:fnv(JSON.stringify(armies)), slices:slices,
      state:JSON.stringify(s) };
  }

  const offset = (3 * 90 + 80) - (s.date.season * 90 + s.date.day);
  s.turn += offset;
  s.date = { year:s.date.year, season:3, day:80 };

  const facts = { institution:institution, granted:[], playerWar:null, aiWars:[] };
  if (institution === 'council') {
    const own = (p.provs || []).filter(function (pid) {
      return land(pid) && pid !== p.provinceId;
    }).sort();
    for (const pid of own.slice(-3)) {
      if (p.provs.length > 2 && FB.grantCounty(s, pid)) facts.granted.push(pid);
    }
    FB.councilEnsure(s);
    facts.members = FB.councilMembers(s).map(function (m) { return [m.seat.id, m.rid]; });
    s.fiscalCrisis = { basis:40, stage:2, since:s.turn - 200, lowSince:null, active:true,
      recovering:false, lastSeason:Math.floor(s.turn / 90), nextChange:s.turn + 400,
      settlement:null, nextSettlement:0 };
    if (FB.invalidateFiscalSupport) FB.invalidateFiscalSupport();
  } else {
    FB.parliamentEnsure(s);
    facts.estates = !!FB.parliamentActive(s);
    facts.liege = p.liege || null;
  }

  const playerTop = sovereign('player') || 'player';
  const playerWar = borderOf((p.provs || []).filter(land), playerTop, ['player', playerTop]);
  if (playerWar) {
    const war = FB.registerOrdinaryWar(s, 'player', { enemy:playerWar.enemy, target:playerWar.target,
      legacy:false, casus:{ type:'fabricated' } });
    FB.withOrdinaryWar(s, war.id, function () { FB.warFooting(s); });
    facts.playerWar = [playerWar.enemy, playerWar.target];
  }
  const busy = ['player', playerTop].concat(playerWar ? [playerWar.enemy] : []);
  const sovereigns = Object.keys(s.realms).filter(function (id) {
    const realm = s.realms[id];
    return id !== 'player' && realm && realm.alive && !realm.liege;
  }).sort();
  for (const rid of sovereigns) {
    if (facts.aiWars.length >= 2) break;
    if (busy.indexOf(rid) >= 0) continue;
    const border = borderOf(countiesOf(rid), rid, busy);
    if (!border) continue;
    FB.registerOrdinaryWar(s, rid, { enemy:border.enemy, target:border.target,
      legacy:false, casus:{ type:'fabricated' } });
    busy.push(rid, border.enemy);
    facts.aiWars.push([rid, border.enemy, border.target]);
  }

  const passes = [];
  for (let day = 0; day < 12; day++) {
    const result = G.passDay();
    passes.push([result === undefined ? null : result, s.turn]);
  }
  const season = record('season');
  season.facts = plain(facts);
  season.passes = passes;

  /* Read after the record: every host provisions under the default row. */
  const traditions = (s.armies || []).map(function (a) { return FB.armySupplyTradition(s, a); });
  return { season:season, traditions:traditions,
    cacheHidden:(s.armies || []).every(function (a) { return Object.keys(a).indexOf('supplyTraditionCache') < 0; }) };
}

function fingerprint(capture) {
  const out = Object.assign({}, capture);
  delete out.state;
  out.stateBytes = Buffer.byteLength(capture.state, 'utf8');
  out.sha256 = crypto.createHash('sha256').update(capture.state).digest('hex');
  return out;
}

for (const season of SEASONS) {
  test(season.id + ' season keeps the fork supply and state fingerprints under the default tradition',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser records the fingerprints.');
      await startRuler(page, testInfo, season);
      const result = await page.evaluate(runSupplySeason, season.institution);
      const print = fingerprint(result.season);
      console.log('SUPPLY TRADITION FINGERPRINT ' + season.id + ' ' + JSON.stringify(print));
      expect(print.hosts, 'hosts in the field').toBeGreaterThan(0);
      expect(print.wars, 'wars under way').toBeGreaterThan(0);
      expect(print).toEqual(FORK[season.id]);
      expect(result.traditions.length).toBe(print.hosts);
      expect(result.traditions.every(function (id) { return id === 'customary_supply'; })).toBe(true);
      expect(result.cacheHidden).toBe(true);
    });
}

test('base catalogue carries only the default tradition and a valid supply contract, and bad rows reject purely',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the contract.');
    await openGame(page, testInfo);
    /* Only the default rows: the shipped content rows have their own spec. */
    await keepDataSystemDefaults(page);
    const result = await page.evaluate(function (ids) {
      const out = {};
      out.traditions = Object.keys(FBDATA.supplyTraditions);
      out.depots = Object.keys(FBDATA.supplyDepots);
      out.defaultRow = FBDATA.supplyTraditions.customary_supply;
      out.reviews = ids.techImpactReviews.map(function (id) {
        const review = FBDATA.techImpactReviews.features[id];
        return review ? review.mode : null;
      });
      out.balance = ids.balance.map(function (key) { return FBDATA.balance[key]; });
      out.supplyUse = FBDATA.fxKeys.supplyUse;
      out.trainRole = FB.UNIT_ROLES.supply_train;
      out.baseFaults = FB.supplyTraditionFaults(FBDATA);
      out.balanceFaults = FB.supplyBalanceFaults(FBDATA.balance);
      out.unitFaults = FB.validateUnitClassRoles(FBDATA.unitClasses, true);

      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      function tradition(row) { return { name:'Bad supply', supplyTraditions:{ e2e_bad:row } }; }
      function depot(row) { return { name:'Bad supply', supplyDepots:{ e2e_bad:row } }; }
      const cases = {
        culture:tradition({ cultures:['e2e_no_culture'] }),
        faith:tradition({ faiths:['e2e_no_faith'] }),
        form:tradition({ governmentForms:['e2e_no_form'] }),
        role:tradition({ unitRoles:['e2e_no_role'] }),
        field:tradition({ e2e_extra:1 }),
        priority:tradition({ priority:1.5 }),
        drain:tradition({ drainMultiplier:9 }),
        forageShare:tradition({ forage:{ steppe:{ any:1 } } }),
        forageSeason:tradition({ forage:{ steppe:{ e2e_no_season:0.2 } } }),
        pasture:tradition({ pasture:{ terrains:['steppe'] } }),
        raid:tradition({ raidForage:{ share:0.5, devastationChance:2 } }),
        requisition:tradition({ requisition:{ support:-1 } }),
        defaultSelector:{ name:'Bad supply', supplyTraditions:{ customary_supply:{ cultures:['english'] } } },
        id:{ name:'Bad supply', supplyTraditions:{ 'Bad-Id':{ drainMultiplier:1 } } },
        table:{ name:'Bad supply', supplyTraditions:[] },
        depotRole:depot({ buildingRole:'e2e_no_role', capacity:2, range:1 }),
        depotRange:depot({ buildingRole:'food_store', capacity:2, range:9 }),
        depotCapacity:depot({ buildingRole:'food_store', capacity:0, range:1 }),
        trainDays:{ name:'Bad supply', unitClasses:{ e2e_cart:{ role:'levy_infantry', name:'Carts', icon:'🛒',
          quality:0.5, upkeepPer100:1, casualtyOrder:0, supplyDays:30 } } },
        devastation:{ name:'Bad supply', balance:{ supplyDevastationShockSeasons:0 } }
      };
      out.rejected = {};
      Object.keys(cases).forEach(function (key) { out.rejected[key] = FB.mods.validate(cases[key]); });
      out.accepted = FB.mods.validate({
        name:'Good supply',
        supplyTraditions:{
          customary_supply:{ drainMultiplier:1.1 },
          e2e_good:{ faiths:['catholic'], governmentForms:['territorial'], priority:2,
            forage:{ farmland:{ summer:0.2, any:0.05 } }, requisition:{ devastation:0.1 } }
        },
        supplyDepots:{ e2e_good:{ buildingRole:'food_store', capacity:3, range:1 } }
      });
      out.pure = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
      return out;
    }, NEW_IDS);
    expect(result.traditions).toEqual(NEW_IDS.supplyTraditions);
    expect(result.depots).toEqual(NEW_IDS.supplyDepots);
    expect(result.defaultRow).toEqual({ drainMultiplier:1 });
    expect(result.reviews).toEqual(['none', 'none', 'none']);
    expect(result.balance).toEqual([1, -0.2, 0.15, -0.25, 4]);
    expect(result.supplyUse).toEqual({ scopes:['campaign'], unit:'fraction', consumer:'js/logistics.js' });
    expect(result.trainRole).toEqual({ train:true });
    expect(result.baseFaults).toEqual([]);
    expect(result.balanceFaults).toEqual([]);
    expect(result.unitFaults).toEqual([]);
    for (const key of Object.keys(result.rejected)) {
      expect(result.rejected[key].length, key + ' is rejected').toBeGreaterThan(0);
    }
    expect(result.rejected.culture.join(' ')).toMatch(/supplyTraditions\.e2e_bad\.cultures/);
    expect(result.rejected.defaultSelector.join(' ')).toMatch(/customary_supply covers every host/);
    expect(result.rejected.depotRole.join(' ')).toMatch(/supplyDepots\.e2e_bad\.buildingRole/);
    expect(result.rejected.trainDays.join(' ')).toMatch(/supplyDays/);
    expect(result.accepted).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('a JSON steppe tradition lets horse archers drain less on steppe, and a JSON depot refills hosts in range',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the steppe mod.');
    await startRuler(page, testInfo, SEASONS[0], [STEPPE]);
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      FB.game.setPaused(true);
      function land(pid) { const pr = FB.world.byId[pid]; return !!pr && !pr.wasteland; }
      function holderTop(pid) {
        const holder = (s.holder || {})[pid] || (s.owner || {})[pid];
        return holder ? FB.topRealm(s, holder) : null;
      }
      out.loaded = Object.keys(FBDATA.supplyTraditions).sort();
      const pids = Object.keys(FB.world.byId).filter(land).sort();
      const steppe = pids.filter(function (pid) {
        const top = holderTop(pid);
        return FB.world.byId[pid].terrain === 'steppe' && top && top !== 'player' && s.realms[top] && s.realms[top].alive;
      })[0];
      out.steppe = !!steppe;
      const rid = holderTop(steppe);
      function host(id, at, units) {
        let men = 0;
        Object.keys(units).forEach(function (key) { men += units[key]; });
        return { id:id, realm:rid, men:men, at:at, units:units, supply:30 };
      }
      const riders = host('e2e_riders', steppe, { horsearcher:1000 });
      const levies = host('e2e_levies', steppe, { levy:1000 });
      out.traditions = [FB.armySupplyTradition(s, riders), FB.armySupplyTradition(s, levies)];
      out.cacheHidden = Object.keys(riders).indexOf('supplyTraditionCache') < 0;
      /* All mounted: half the mouths are horses, 0.8 of them graze; the
         riders forage 0.1 and drain 0.9. */
      out.steppeRatio = FB.armyProvisionUse(s, riders, steppe, 0) / FB.armyProvisionUse(s, levies, steppe, 0);
      const farm = pids.filter(function (pid) { return FB.world.byId[pid].terrain === 'farmland'; })[0];
      out.farmRatio = FB.armyProvisionUse(s, riders, farm, 0) / FB.armyProvisionUse(s, levies, farm, 0);

      /* A depot: a food store in an AI sovereign's own county, a host one
         overland step away and one far beyond the range. */
      const stores = Object.keys(FBDATA.buildings).sort().filter(function (id) {
        return FB.buildingRole(id) === 'food_store';
      });
      const store = stores[0];
      /* Sovereigns that already hold a food store would have depots of
         their own; the staged depot must be the only one. */
      const stocked = {};
      Object.keys(s.buildings || {}).forEach(function (pid) {
        if (stores.some(function (id) { return FB.hasBuildingIn(s, pid, id); })) stocked[holderTop(pid)] = true;
      });
      const market = FB.ensureMarket(s), at = market.goods.indexOf('provisions');
      let depotPid = null, near = null, far = null, owner = null;
      for (const pid of pids) {
        const top = holderTop(pid);
        if (!top || top === 'player' || stocked[top] || !s.realms[top] || !s.realms[top].alive ||
            !market.counties[pid]) continue;
        if (FB.countyOccupiedOrBesieged && FB.countyOccupiedOrBesieged(s, pid)) continue;
        const next = Object.keys(FB.world.adj[pid] || {}).sort().filter(function (n) {
          return land(n) && !FB.waterCrossing(pid, n) && market.counties[n];
        })[0];
        if (!next) continue;
        const seen = {}, queue = [[pid, 0]];
        seen[pid] = true;
        let distant = null;
        for (let i = 0; i < queue.length && !distant; i++) {
          if (queue[i][1] >= 5) { distant = queue[i][0]; break; }
          Object.keys(FB.world.adj[queue[i][0]] || {}).sort().forEach(function (n) {
            if (!seen[n] && land(n) && !FB.waterCrossing(queue[i][0], n)) { seen[n] = true; queue.push([n, queue[i][1] + 1]); }
          });
        }
        if (!distant || !market.counties[distant]) continue;
        depotPid = pid; near = next; far = distant; owner = top;
        break;
      }
      out.depotFound = !!(store && depotPid);
      s.buildings[depotPid] = (s.buildings[depotPid] || []).concat([{ s:0, id:store }]);
      out.standing = FB.hasBuildingIn(s, depotPid, store);
      market.counties[depotPid][0][at] = Math.max(market.counties[depotPid][0][at], 100000);
      function depotHost(id, pid) {
        return { id:id, realm:owner, men:1000, at:pid, units:{ levy:1000 }, supply:30 };
      }
      const nearHost = depotHost('e2e_near', near), farHost = depotHost('e2e_far', far);
      FB.provisionArmy(s, nearHost);
      FB.provisionArmy(s, farHost);
      out.near = nearHost.provisioning.depot || null;
      out.far = farHost.provisioning.depot || null;
      out.depotPid = depotPid;
      return out;
    });
    expect(result.loaded).toEqual(['customary_supply', 'e2e_steppe_riders']);
    expect(result.steppe, 'an AI-held steppe county').toBe(true);
    expect(result.traditions).toEqual(['e2e_steppe_riders', 'customary_supply']);
    expect(result.cacheHidden).toBe(true);
    expect(result.steppeRatio).toBeCloseTo(0.9 * 0.9 * (1 - 0.8 * 0.5), 6);
    expect(result.farmRatio).toBeCloseTo(0.9, 6);
    expect(result.depotFound).toBe(true);
    expect(result.standing).toBe(true);
    expect(result.near, 'the near host is refilled from the depot').not.toBeNull();
    expect(result.near.id).toBe('e2e_granary');
    expect(result.near.pid).toBe(result.depotPid);
    expect(result.near.points).toBeGreaterThan(0);
    expect(result.near.points).toBeLessThanOrEqual(4 + 1e-9);
    expect(result.far, 'a host beyond the range gets nothing').toBeNull();
  });

test('a JSON supply train extends a host’s days, and JSON culture and raiding traditions apply',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the wagon mod.');
    await startRuler(page, testInfo, SEASONS[0], [WAGONS]);
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      FB.game.setPaused(true);
      function land(pid) { const pr = FB.world.byId[pid]; return !!pr && !pr.wasteland; }
      function holderOf(pid) { return (s.holder || {})[pid] || (s.owner || {})[pid] || null; }
      out.loaded = Object.keys(FBDATA.supplyTraditions).sort();
      out.wagonRole = FB.unitClassRole('e2e_wagons');
      const pids = Object.keys(FB.world.byId).filter(land).sort();
      const alive = Object.keys(s.realms).filter(function (rid) {
        const r = s.realms[rid];
        return rid !== 'player' && r && r.alive && !r.liege;
      }).sort();
      const english = alive.filter(function (rid) { return FB.realmCultureId(s, rid) === 'english'; })[0];
      const other = alive.filter(function (rid) {
        const culture = FB.realmCultureId(s, rid);
        return culture && culture !== 'english';
      })[0];
      out.realms = [!!english, !!other];
      const farm = pids.filter(function (pid) { return FB.world.byId[pid].terrain === 'farmland'; })[0];
      function host(id, rid, at, units) {
        let men = 0;
        Object.keys(units).forEach(function (key) { men += units[key]; });
        return { id:id, realm:rid, men:men, at:at, units:units, supply:30 };
      }
      const plainHost = host('e2e_plain', other, farm, { levy:1000 });
      const trainHost = host('e2e_train', other, farm, { levy:900, e2e_wagons:100 });
      const englishHost = host('e2e_english', english, farm, { levy:1000 });
      out.traditions = [plainHost, trainHost, englishHost].map(function (a) { return FB.armySupplyTradition(s, a); });
      const use0 = FB.armyProvisionUse(s, plainHost, farm, 0);
      const use1 = FB.armyProvisionUse(s, trainHost, farm, 0);
      out.days = [100 / use0, 100 / use1];
      out.englishRatio = FB.armyProvisionUse(s, englishHost, farm, 0) / use0;

      /* Raid foraging: a levy host of a realm at war in a county its enemy
         holds directly strips stock and devastates it (chance 1). */
      let raid = null;
      for (const rid of alive) {
        if (rid === english || FB.realmCultureId(s, rid) === 'english') continue;
        for (const enemy of alive) {
          if (enemy === rid) continue;
          const target = pids.filter(function (pid) {
            return holderOf(pid) === enemy && FB.ensureMarket(s).counties[pid] && !FB.fortAt(s, pid);
          })[0];
          if (target) { raid = { rid:rid, enemy:enemy, target:target }; break; }
        }
        if (raid) break;
      }
      out.raidFound = !!raid;
      FB.registerOrdinaryWar(s, raid.rid, { enemy:raid.enemy, target:raid.target, legacy:false,
        casus:{ type:'fabricated' } });
      out.hostile = FB.armiesHostile(s, { realm:raid.rid }, { realm:raid.enemy });
      const market = FB.ensureMarket(s), at = market.goods.indexOf('provisions');
      market.counties[raid.target][0][at] = Math.max(market.counties[raid.target][0][at], 100000);
      s.dev[raid.target] = Math.max(3, s.dev[raid.target] || 0);
      const devBefore = s.dev[raid.target];
      const raider = host('e2e_raider', raid.rid, raid.target, { levy:1000 });
      out.raidTradition = FB.armySupplyTradition(s, raider);
      FB.provisionArmy(s, raider);
      out.raid = { mode:raider.provisioning.mode, raided:raider.provisioning.raided || 0,
        devastated:raider.provisioning.devastated || null, target:raid.target,
        devLoss:devBefore - s.dev[raid.target],
        shock:market.shocks.filter(function (shock) {
          return shock.id === 'supply_devastation:' + raid.target;
        }).map(function (shock) {
          return { source:shock.source, severe:shock.severe, remaining:shock.remaining };
        }) };
      return out;
    });
    expect(result.loaded).toEqual(['customary_supply', 'e2e_english_marches', 'e2e_raiding_levies']);
    expect(result.wagonRole).toBe('supply_train');
    expect(result.realms).toEqual([true, true]);
    expect(result.traditions).toEqual(['e2e_raiding_levies', 'e2e_raiding_levies', 'e2e_english_marches']);
    /* 100 wagon men carrying 50 days in a host of 1000: five more days. */
    expect(result.days[1] - result.days[0]).toBeCloseTo(5, 6);
    expect(result.englishRatio).toBeCloseTo(1.2, 6);
    expect(result.raidFound).toBe(true);
    expect(result.hostile).toBe(true);
    expect(result.raidTradition).toBe('e2e_raiding_levies');
    expect(result.raid.mode).toBe('requisition');
    expect(result.raid.raided).toBeGreaterThan(0);
    expect(result.raid.devastated).toBe(result.raid.target);
    expect(result.raid.devLoss).toBe(1);
    expect(result.raid.shock).toEqual([{ source:'army_devastation', severe:true, remaining:4 }]);
  });
