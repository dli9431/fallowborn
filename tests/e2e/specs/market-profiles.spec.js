'use strict';
/* Market profiles as data: seeded 867 and 1066 market seasons with wars,
   hosts, saved shocks and player necessities keep the stocks, prices and
   flows recorded from the code before good roles, demand profiles, declared
   shocks and world endowment tables. Each of those then does its work from
   typed rows and from ordinary JSON mods. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'index.html',
  'js/market.js',
  'js/mods.js',
  'js/logistics.js',
  'js/climate.js',
  'js/title_ids.js',
  'js/weather.js',
  'js/county_resources.js',
  'data/markets.js',
  'data/market_profiles.js',
  'data/technology.js',
  'data/climate.js',
  'data/county_resources.js',
  'tests/e2e/fixtures/weather-neutral'
]));
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

test.describe.configure({ mode:'parallel' });

/* The mod that takes away weather and the effect of county resources, which
   the recorded seasons predate (weather-neutral.spec.js). */
const NEUTRAL_MOD = path.resolve(__dirname, '..', 'fixtures', 'weather-neutral', 'weather-neutral-mod.json');

const SEASONS = [
  { id:'867', code:'ECONOMY-867-aethelred_wessex_867-winchester-m-Æthelred_I' },
  { id:'1066', code:'ECONOMY-1066-william_1066-rouen-m-William_the_Bastard' }
];

/* Market fingerprints recorded from the code before this change: the saved
   market, every county's market view and the household's quotes after each
   season. Since 0df5e71f every creation step draws on its own stream, which
   moved the start uid, the generated kin, the wars and hosts, the rng and the
   market and view hashes once; the 867 household's quotes kept theirs. */
function forkRows(year, rng, uid, hosts, wars, hashes) {
  return hashes.map(function (row, season) {
    return { turn:361 + season * 90, date:[year, season, 2], rng:rng, uid:uid, hosts:hosts, wars:wars,
      market:row[0], views:row[1], home:row[2] };
  });
}
const FORK = {
  '867':forkRows(868, 2155015741, 92, 8, 5, [
    ['5bd4b671b38cea4061e69ea7a117cd85d961c2911314916077ba7b286b6a97eb',
      'f87ff1c2efb39003c40083e2f7ccb7d704d869418641911d77fa6e499ac2ead5',
      'ac61e0ecb33e634109c97f65ba14d55b4c76b6d0d393b452ce72ef83ebb30a80'],
    ['e3f6c13a33e014b1f77d91fcc0bd1454872309590a82e979ed3ff9ce9891443d',
      'fd1c6f03bf7400e09630a06744dac46c89311d406985db3210905a0762a75081',
      '48726a98de74d97ea299c60e0384acafb20a638ece0ca5baa38bafad344d8898'],
    ['8e752eca4d6be99798b61f25dd58c4aec61cf1b1a333c191278caa2adfa26ea8',
      '66abb79d07e922d8d9a5df1ab50f89b25514a47c096a3c8d7a52721a4bfcc88b',
      '93c684654d61275d18157221d2a0180463874cde8d70d3a089f7118b4ec7b03a'],
    ['b2e2995310ed7747b1abaa3ca8656c4ad69d81d60da6205fc80e960d7663778c',
      'ac4ef56aca622ae8c923a1e1af61fa8d198d6cae1fd4ee086d1b90443706589d',
      '3037df0de9209e785cdf15fd834cee5e660eeb7f806e8deb01368d32ee7bf20c']
  ]),
  '1066':forkRows(1067, 962861898, 65, 6, 4, [
    ['a86644f0129ffaf3e84a1bdd49d04d53781b2f114da81c3955cc05125219e139',
      'c8e813616a0613d8b7c6356a8704e37dcbe49567f6506c7c72fdc09366264fe1',
      '842dc3f27b628a51faf1ab935b162e569557f9e4af4dbd36e275367f4beea92b'],
    ['6dc5c4e74c6e5a6539836ab953839545fffa31f050de22b8adccd2ade966b66f',
      'fe9b54dfd5b825c5f4d2ea943288e88d25280801724a28d1cbc92df59344c08e',
      '391b6cf50f38bbab9d53708d843210046fa47b9e97cf572b938e60e5c7e29d66'],
    ['e2374b5d5df417f1ef31811378f08c10fc44180ca6bf91b8075e579275dae1ce',
      'd500dae2f8ebf247f4ec08e7d654ab69c01e2d914178b7a729b5374429675ef9',
      'c272ca2c9e527be0f96024d3395145b91f2ac2605bcbccc6bd1e535b57394162'],
    ['bbfbc79648549788e3c155df092f1db495a6e304f979c3db56035417a8ded3fe',
      'ce4f8a4360ed32203c967cd14a94abcbe7a1b2386f3153c6e94513ed8bd8e8b4',
      'ca722fc93f54e3540074b13ae36daf26a5249845afdcdb85c1cfeadbec2353da']
  ])
};

/* A whole goods table, as a mod that replaces marketGoods writes it. */
const GOODS = {
  provisions:{ name:'Provisions', icon:'🍞', order:0, role:'food', desc:'Food and ordinary drink.' },
  wares:{ name:'Wares', icon:'🧺', order:1, desc:'Cloth and vessels.' },
  materials:{ name:'Materials', icon:'⚒', order:2, desc:'Timber and metal.' },
  transport:{ name:'Transport', icon:'🐴', order:3, role:'carriage', desc:'Draft animals and carts.' },
  luxuries:{ name:'Luxuries', icon:'✨', order:4, desc:'Valued imports.' }
};

/* A second food good, a dated shock and demand by culture and faith. */
const FISH_MOD = {
  name:'Salted fish',
  marketGoods:Object.assign({}, GOODS, {
    e2e_fish:{ name:'Salted fish', icon:'🐟', order:5, role:'food', foodShare:0.25, desc:'Preserved fish.' }
  }),
  marketDemandProfiles:{
    e2e_english_cloth:{ cultures:['english'], goods:{ wares:1.5 } },
    e2e_catholic_plate:{ faiths:['catholic'], goods:{ luxuries:0.5 } }
  },
  marketShocks:{
    e2e_harvest_failure:{ name:'Harvest failure', kind:'dated', yearMin:867, yearMax:867, duration:1,
      places:['winchester', 'k_ireland'], goods:['provisions', 'e2e_fish'], production:-0.4, severe:true }
  }
};

/* A second carriage good, terrain rows, a climate shock and world
   endowments. */
const COLD_MOD = {
  name:'Downland and cold',
  marketGoods:Object.assign({}, GOODS, { wares:Object.assign({}, GOODS.wares, { role:'carriage' }) }),
  marketTerrainOutput:['farmland', 'forest', 'hills', 'mountains', 'desert', 'steppe', 'marsh', 'tundra']
    .reduce(function (rows, terrain) { rows[terrain] = { materials:2 }; return rows; }, {}),
  marketShocks:{
    e2e_cold_snap:{ name:'Cold snap', kind:'climate', climateZones:['northern_temperate', 'continental'],
      duration:2, goods:['wares'], demand:0.2 },
    e2e_dry_spell:{ name:'Dry spell', kind:'climate', climateZones:['arid'],
      duration:1, goods:['materials'], demand:0.5 }
  },
  marketEndowmentWorlds:{
    '867':{ duchies:{ wessex:['timber'] }, counties:{ london:{ add:['horse_breeding'] } } },
    '1066':{ duchies:{ wessex:['salt_trade'] } }
  }
};

/* Browser-local automation is not part of a save, so the seasons fix it.
   Events resolve with their first option. */
const AUTOMATION = {
  minor:false, major:false, war:false, all:true, style:'first',
  hosts:'manual', hostResupply:true, buySupplies:true, forceSupplies:false,
  supplyTarget:75, build:false, research:false, researchMode:'cheapest'
};

async function startRuler(page, testInfo, season) {
  await useReleasedStartRules(page);
  await openGameWithMods(page, testInfo, [fs.readFileSync(NEUTRAL_MOD, 'utf8')]);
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

/* Runs in the page. Wars raise hosts and twelve days carry the campaign over
   a season and year boundary; three more market seasons are then staged
   directly, with saved shocks, a great host and a household in want. */
function runMarketSeasons() {
  const s = FB.state, p = s.player, G = FB.game;
  G.setPaused(true);
  s.eventQueue = [];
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
  const offset = (3 * 90 + 80) - (s.date.season * 90 + s.date.day);
  s.turn += offset;
  s.date = { year:s.date.year, season:3, day:80 };
  let wars = 0;
  const playerTop = sovereign('player') || 'player';
  const playerWar = borderOf((p.provs || []).filter(land), playerTop, ['player', playerTop]);
  if (playerWar) {
    const war = FB.registerOrdinaryWar(s, 'player', { enemy:playerWar.enemy, target:playerWar.target,
      legacy:false, casus:{ type:'fabricated' } });
    FB.withOrdinaryWar(s, war.id, function () { FB.warFooting(s); });
    wars++;
  }
  const busy = ['player', playerTop].concat(playerWar ? [playerWar.enemy] : []);
  const sovereigns = Object.keys(s.realms).filter(function (id) {
    const realm = s.realms[id];
    return id !== 'player' && realm && realm.alive && !realm.liege;
  }).sort();
  for (const rid of sovereigns) {
    if (wars >= 3) break;
    if (busy.indexOf(rid) >= 0) continue;
    const border = borderOf(countiesOf(rid), rid, busy);
    if (!border) continue;
    FB.registerOrdinaryWar(s, rid, { enemy:border.enemy, target:border.target,
      legacy:false, casus:{ type:'fabricated' } });
    busy.push(rid, border.enemy);
    wars++;
  }
  for (let day = 0; day < 12; day++) G.passDay();

  const counties = Object.keys(FB.world.byId).filter(land).sort();
  function capture() {
    /* The recorded views predate the resources figure of each good. It must
       be zero here, and is counted and left out of the view. */
    let raised = 0;
    const views = counties.map(function (pid) {
      const view = FB.marketCounty(s, pid);
      Object.keys(view.goods).forEach(function (id) {
        if (view.goods[id].resources) raised++;
        delete view.goods[id].resources;
      });
      return [pid, view.goods, view.endowments.tags, view.shocks];
    });
    const source = FB.marketProvisionSource(s, p.provinceId);
    return { turn:s.turn, date:[s.date.year, s.date.season, s.date.day], rng:FB.getRngState() >>> 0,
      uid:FB.getUidCounter(), hosts:(s.armies || []).length, wars:FB.ordinaryWars(s).length, raised:raised,
      market:JSON.stringify(s.market), views:JSON.stringify(views),
      home:JSON.stringify([FB.marketHouseholdDemand(s), source, FB.marketPrice(s, p.provinceId, 'provisions')]) };
  }
  const captures = [capture()];
  const home = p.provinceId;
  FB.addMarketShock(s, { id:'fixture:harvest', provinceId:home, goodId:'provisions', production:-0.5,
    severe:true, remaining:2 });
  FB.addMarketShock(s, { id:'fixture:roads', flow:-0.2, demand:0.1, remaining:3 });
  if (s.armies.length) {
    s.armies[0].men = 30000;
    s.armies[0].at = home;
  }
  for (let step = 0; step < 3; step++) {
    s.turn += 90;
    s.date.season = (s.date.season + 1) % 4;
    if (s.date.season === 0) s.date.year++;
    FB.marketSeason(s);
    captures.push(capture());
  }
  return captures;
}

function fingerprint(capture) {
  const out = Object.assign({}, capture);
  delete out.raised;
  ['market', 'views', 'home'].forEach(function (key) {
    out[key] = crypto.createHash('sha256').update(capture[key]).digest('hex');
  });
  return out;
}

for (const season of SEASONS) {
  test(season.id + ' market seasons keep the stocks, prices and flows of the code before market profiles',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser records the fingerprints.');
      await startRuler(page, testInfo, season);
      const captures = await page.evaluate(runMarketSeasons);
      expect(captures.map(function (row) { return row.raised; }), 'goods raised by county resources')
        .toEqual([0, 0, 0, 0]);
      const fingerprints = captures.map(fingerprint);
      await testInfo.attach(season.id + '-market-fingerprints', {
        body:JSON.stringify(fingerprints), contentType:'application/json'
      });
      expect(fingerprints[0].hosts, 'hosts in the field').toBeGreaterThan(0);
      expect(fingerprints[0].wars, 'wars under way').toBeGreaterThan(0);
      expect(JSON.stringify(fingerprints)).toBe(JSON.stringify(FORK[season.id]));
    });
}

test('a demand profile shifts demand in its communities and a declared shock keeps its window',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the contract.');
    await openGame(page, testInfo);
    /* The seeded opening market holds only the default rows. */
    await keepDataSystemDefaults(page);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = 'winchester';
      FB.game.setPaused(true);
      FB.ensureMarket(s);
      const saved = JSON.stringify(s.market);
      /* One season from the same opening market under the given tables. */
      function season(tables) {
        const keep = {};
        Object.keys(tables).forEach(function (key) { keep[key] = FBDATA[key]; });
        Object.assign(FBDATA, tables);
        s.market = JSON.parse(saved);
        s.market.lastTurn = null;
        FB.marketSeason(s);
        const view = FB.marketCounty(s, pid);
        const out = { goods:view.goods, shocks:view.shocks, multipliers:FB.marketDemandMultipliers(s, pid),
          savedShocks:s.market.shocks.map(function (shock) { return shock.id; }) };
        Object.assign(FBDATA, keep);
        return out;
      }
      const communities = FB.countyCommunities(s, pid);
      const total = communities.reduce(function (sum, c) { return sum + c.count; }, 0);
      function share(test) {
        return communities.filter(test).reduce(function (sum, c) { return sum + c.count; }, 0) / total;
      }
      const year = s.date.year, quarter = s.date.season;
      const zone = FB.climateZoneOf(pid);

      const base = season({});
      const profiled = season({ marketDemandProfiles:Object.assign({}, FBDATA.marketDemandProfiles, {
        e2e_english:{ cultures:['english'], goods:{ wares:1.5 } },
        e2e_elsewhere:{ cultures:['frankish'], faiths:['sunni'], goods:{ materials:3 } },
        e2e_fast:{ faiths:['catholic'], seasons:[quarter], goods:{ luxuries:0.5 } },
        e2e_other_season:{ seasons:[(quarter + 1) % 4], goods:{ materials:2 } }
      }) });

      const shocks = {
        e2e_blight:{ name:'Test blight', kind:'dated', yearMin:year, seasons:[quarter], duration:3,
          places:['d_wessex'], goods:['wares'], production:-0.5, severe:true },
        e2e_kingdom:{ name:'Kingdom fair', kind:'seasonal', seasons:[quarter], duration:1,
          places:['k_england'], goods:['materials'], production:0.25 },
        e2e_zone:{ name:'Cold snap', kind:'climate', climateZones:[zone], seasons:[quarter],
          duration:1, demand:0.2 },
        e2e_dry:{ name:'Dry spell', kind:'climate', climateZones:['arid'], seasons:[quarter],
          duration:1, demand:0.5 },
        e2e_later:{ name:'Later dearth', kind:'dated', yearMin:year + 1, duration:1, demand:1 }
      };
      const shocked = season({ marketShocks:shocks });

      /* The window, read by date alone: offsets in seasons from the start. */
      const table = FBDATA.marketShocks, date = Object.assign({}, s.date);
      FBDATA.marketShocks = shocks;
      const calendar = [0, 1, 2, 3, 4].map(function (offset) {
        const index = year * 4 + quarter + offset;
        s.date.year = Math.floor(index / 4);
        s.date.season = index % 4;
        const rows = {};
        FB.declaredMarketShocks(s, pid).forEach(function (row) { rows[row.declared] = row.remaining; });
        return { year:s.date.year - year, rows:rows };
      });
      Object.assign(s.date, date);
      function covered(id) {
        return FB.declaredMarketShocks(s, id).map(function (row) { return row.declared; });
      }
      const foreign = FB.kingdomCounties('ireland').filter(function (id) { return !!FB.world.byId[id]; })[0];
      const places = { foreign:covered(foreign) };
      FBDATA.marketShocks = table;

      /* A world's duchy entry, named by title id, and a goods table written
         before roles. */
      const worlds = FBDATA.marketEndowmentWorlds, goods = FBDATA.marketGoods;
      const nativeTags = FB.marketEndowments(s, pid).tags;
      FBDATA.marketEndowmentWorlds = { '867':{ duchies:{ d_wessex:['timber'] } } };
      const worldTags = FB.marketEndowments(s, pid).tags;
      FBDATA.marketEndowmentWorlds = worlds;
      const declaredRoles = FB.marketGoodRoles();
      FBDATA.marketGoods = Object.keys(goods).reduce(function (table, id) {
        table[id] = Object.assign({}, goods[id]);
        delete table[id].role;
        return table;
      }, {});
      const legacyRoles = FB.marketGoodRoles();
      FBDATA.marketGoods = goods;

      return { base:base, profiled:profiled, shocked:shocked, calendar:calendar, places:places, zone:zone,
        english:share(function (c) { return FB.cultureIsA(c.culture, 'english', s); }),
        catholic:share(function (c) { return FB.faithIsA(c.religion, 'catholic', s); }),
        nativeTags:nativeTags, worldTags:worldTags, declaredRoles:declaredRoles, legacyRoles:legacyRoles };
    });

    const base = result.base.goods, profiled = result.profiled.goods, shocked = result.shocked.goods;
    expect(result.english).toBeGreaterThan(0);
    expect(result.catholic).toBeGreaterThan(0);
    expect(result.base.multipliers, 'the default row changes nothing').toBeNull();
    expect(result.base.shocks).toEqual([]);
    expect(result.profiled.multipliers.wares).toBeCloseTo(1 + result.english * 0.5, 9);
    expect(result.profiled.multipliers.luxuries).toBeCloseTo(1 - result.catholic * 0.5, 9);
    expect(result.profiled.multipliers.materials).toBe(1);
    expect(profiled.wares.demand / base.wares.demand).toBeCloseTo(1 + result.english * 0.5, 9);
    expect(profiled.luxuries.demand / base.luxuries.demand).toBeCloseTo(1 - result.catholic * 0.5, 9);
    expect(profiled.materials.demand).toBeCloseTo(base.materials.demand, 9);
    expect(profiled.wares.production).toBeCloseTo(base.wares.production, 9);

    expect(shocked.wares.production / base.wares.production).toBeCloseTo(0.5, 9);
    expect(shocked.materials.production / base.materials.production).toBeCloseTo(1.25, 9);
    expect(shocked.wares.demand / base.wares.demand).toBeCloseTo(1.2, 9);
    expect(result.shocked.shocks.map(function (row) {
      return [row.declared, row.source, row.goodId, row.remaining, row.severe];
    })).toEqual([
      ['e2e_blight', 'Test blight', 'wares', 3, true],
      ['e2e_kingdom', 'Kingdom fair', 'materials', 1, false],
      ['e2e_zone', 'Cold snap', null, 1, false]
    ]);
    expect(result.shocked.savedShocks, 'declared shocks are never saved').toEqual([]);

    expect(result.calendar.map(function (entry) { return entry.rows.e2e_blight || 0; }))
      .toEqual([3, 2, 1, 0, 0]);
    result.calendar.forEach(function (entry, offset) {
      const inSeason = offset === 0 || offset === 4;
      expect(!!entry.rows.e2e_kingdom, 'seasonal at ' + offset).toBe(inSeason);
      expect(!!entry.rows.e2e_zone, 'climate at ' + offset).toBe(inSeason);
      expect(!!entry.rows.e2e_later, 'dated next year at ' + offset).toBe(entry.year === 1);
    });
    expect(result.places.foreign).not.toContain('e2e_blight');
    expect(result.places.foreign).not.toContain('e2e_kingdom');
    // The county is outside the dry spell's zone, so that shock never reaches it.
    expect(result.zone).not.toBe('arid');
    expect(result.calendar.filter(function (entry) { return entry.rows.e2e_dry; })).toEqual([]);

    expect(result.nativeTags).not.toContain('timber');
    expect(result.worldTags).toEqual(['timber']);
    expect(result.declaredRoles).toEqual({ food:{ provisions:1 }, carriage:['transport'], staple:'provisions' });
    expect(result.legacyRoles).toEqual(result.declaredRoles);
  });

test('a JSON mod adds a second food good, a dated shock and demand by culture and faith',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the contract.');
    await useReleasedStartRules(page);
    await openGameWithMods(page, testInfo, [JSON.stringify(FISH_MOD)]);
    await keepDataSystemDefaults(page);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = 'winchester';
      FB.game.setPaused(true);
      FB.ensureMarket(s);
      const saved = JSON.stringify(s.market);
      function season(shocks) {
        const table = FBDATA.marketShocks;
        if (shocks) FBDATA.marketShocks = shocks;
        s.market = JSON.parse(saved);
        s.market.lastTurn = null;
        FB.marketSeason(s);
        const view = FB.marketCounty(s, pid);
        FBDATA.marketShocks = table;
        return view;
      }
      const communities = FB.countyCommunities(s, pid);
      const total = communities.reduce(function (sum, c) { return sum + c.count; }, 0);
      function share(test) {
        return communities.filter(test).reduce(function (sum, c) { return sum + c.count; }, 0) / total;
      }
      const out = { year:s.date.year, roles:FB.marketGoodRoles(), ids:s.market.goods.slice(),
        multipliers:FB.marketDemandMultipliers(s, pid),
        english:share(function (c) { return FB.cultureIsA(c.culture, 'english', s); }),
        catholic:share(function (c) { return FB.faithIsA(c.religion, 'catholic', s); }) };
      const shocked = season(), calm = season({});
      out.shocked = shocked.goods;
      out.calm = calm.goods;
      out.records = shocked.shocks.map(function (row) { return [row.source, row.goodId, row.production]; });
      out.london = FB.declaredMarketShocks(s, 'london').length;
      s.date.year++;
      out.nextYear = FB.declaredMarketShocks(s, pid).length;
      s.date.year--;

      /* Whichever food good comes first is the staple households eat. */
      const before = FB.marketHouseholdDemand(s), goods = FBDATA.marketGoods;
      FBDATA.marketGoods = Object.assign({}, goods,
        { e2e_fish:Object.assign({}, goods.e2e_fish, { order:-1 }) });
      const after = FB.marketHouseholdDemand(s);
      out.staple = FB.marketGoodRoles().staple;
      out.household = { before:before.provisions, provisions:after.provisions, fish:after.e2e_fish };
      FBDATA.marketGoods = goods;
      return out;
    });

    expect(result.year).toBe(867);
    expect(result.roles).toEqual({ food:{ provisions:1, e2e_fish:0.25 }, carriage:['transport'],
      staple:'provisions' });
    expect(result.ids).toContain('e2e_fish');
    const fish = result.calm.e2e_fish;
    expect(fish.civilianFood / result.calm.provisions.civilianFood).toBeCloseTo(0.25, 9);
    expect(fish.spoilage).not.toBeNull();
    expect(fish.production).toBeGreaterThan(0);
    expect(result.calm.wares.civilianFood).toBeNull();
    expect(result.calm.wares.spoilage).toBeNull();
    expect(result.english).toBeGreaterThan(0);
    expect(result.catholic).toBeGreaterThan(0);
    expect(result.multipliers.wares).toBeCloseTo(1 + result.english * 0.5, 9);
    expect(result.multipliers.luxuries).toBeCloseTo(1 - result.catholic * 0.5, 9);
    expect(result.multipliers.provisions).toBe(1);

    expect(result.shocked.provisions.production / result.calm.provisions.production).toBeCloseTo(0.6, 9);
    expect(result.shocked.e2e_fish.production / fish.production).toBeCloseTo(0.6, 9);
    expect(result.shocked.wares.production).toBeCloseTo(result.calm.wares.production, 9);
    expect(result.records).toEqual([
      ['Harvest failure', 'provisions', -0.4],
      ['Harvest failure', 'e2e_fish', -0.4]
    ]);
    expect(result.london).toBe(0);
    expect(result.nextYear).toBe(0);

    expect(result.staple).toBe('e2e_fish');
    expect(result.household.before).toBeGreaterThan(0);
    expect(result.household.provisions).toBe(0);
    expect(result.household.fish).toBeCloseTo(result.household.before, 9);
  });

test('a JSON mod adds a carriage good, terrain rows, a climate shock and world endowments',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the contract.');
    await useReleasedStartRules(page);
    await openGameWithMods(page, testInfo, [JSON.stringify(COLD_MOD)]);
    await keepDataSystemDefaults(page, { keepIds:Object.keys(COLD_MOD.marketTerrainOutput)
      .concat(Object.keys(COLD_MOD.marketEndowmentWorlds)) });
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = 'winchester';
      FB.game.setPaused(true);
      FB.ensureMarket(s);
      const saved = JSON.stringify(s.market);
      const land = Object.keys(FB.world.byId).sort().filter(function (id) { return !FB.world.byId[id].wasteland; });
      const coastal = land.filter(function (id) { return !!FB.world.byId[id].coastal; })[0];
      const inland = land.filter(function (id) { return !FB.world.byId[id].coastal; })[0];
      const zone = FB.climateZoneOf(pid);
      function season(tables) {
        const keep = {};
        Object.keys(tables).forEach(function (key) { keep[key] = FBDATA[key]; });
        Object.assign(FBDATA, tables);
        s.market = JSON.parse(saved);
        s.market.lastTurn = null;
        FB.marketSeason(s);
        const view = FB.marketCounty(s, pid);
        const out = { goods:view.goods, shocks:view.shocks.map(function (row) {
          return [row.declared, row.goodId, row.remaining];
        }), coastal:FB.marketCounty(s, coastal).goods.wares.production,
        inland:FB.marketCounty(s, inland).goods.wares.production };
        Object.assign(FBDATA, keep);
        return out;
      }
      const plainWares = Object.assign({}, FBDATA.marketGoods,
        { wares:Object.assign({}, FBDATA.marketGoods.wares) });
      delete plainWares.wares.role;
      const terrain = FB.world.byId[pid].terrain;
      const native = FB.balanceFor(s, s.owner[pid], 'marketTerrainBaseOutput')[terrain].materials;
      return {
        zone:zone, native:native, roles:FB.marketGoodRoles(),
        modded:season({}), noRows:season({ marketTerrainOutput:{} }),
        noCarriage:season({ marketGoods:plainWares }), calm:season({ marketShocks:{} }),
        winchester:FB.marketEndowments(s, pid).tags,
        london:FB.marketEndowments(s, 'london').tags,
        later:FB.marketEndowments({ start:{ id:'1066' } }, pid).tags
      };
    });

    expect(result.roles.carriage.slice().sort()).toEqual(['transport', 'wares']);
    expect(['northern_temperate', 'continental']).toContain(result.zone);
    expect(result.modded.goods.materials.production / result.noRows.goods.materials.production)
      .toBeCloseTo(2 / result.native, 9);
    expect(result.modded.goods.wares.production).toBeCloseTo(result.noRows.goods.wares.production, 9);
    expect(result.modded.coastal).toBeGreaterThan(result.noCarriage.coastal);
    expect(result.modded.inland).toBeCloseTo(result.noCarriage.inland, 9);
    expect(result.modded.shocks).toEqual([['e2e_cold_snap', 'wares', 2]]);
    expect(result.calm.shocks).toEqual([]);
    expect(result.modded.goods.wares.demand / result.calm.goods.wares.demand).toBeCloseTo(1.2, 9);
    expect(result.modded.goods.materials.demand).toBeCloseTo(result.calm.goods.materials.demand, 9);
    expect(result.winchester).toEqual(['timber']);
    expect(result.london).toContain('horse_breeding');
    expect(result.london).not.toContain('luxury_entrepot');
    expect(result.later).toContain('salt_trade');
    expect(result.later).not.toContain('timber');
  });

test('default market rows are inert and bad rows are rejected without changing the catalogue',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the contract.');
    await openGame(page, testInfo);
    /* Only the default rows: the shipped content rows have their own spec. */
    await keepDataSystemDefaults(page);
    const result = await page.evaluate(function (goods) {
      const out = { tables:{
        terrain:FBDATA.marketTerrainOutput, demand:FBDATA.marketDemandProfiles,
        shocks:FBDATA.marketShocks, worlds:FBDATA.marketEndowmentWorlds
      } };
      out.review = FBDATA.techImpactReviews.features.market_profiles.mode;
      out.faults = FB.marketContentFaults(FBDATA);
      out.marketFaults = FB.validateMarketData(FBDATA.marketGoods, FBDATA.marketEndowmentTypes,
        FBDATA.marketEndowments);
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      function mod(part) { return Object.assign({ name:'Bad market tables' }, part); }
      function table(goodId, fields) {
        const next = Object.assign({}, goods);
        next[goodId] = Object.assign({}, goods[goodId], fields);
        return mod({ marketGoods:next });
      }
      function shock(row) {
        return mod({ marketShocks:{ e2e_bad:Object.assign(
          { name:'Bad', kind:'seasonal', seasons:[0], duration:1, demand:0.1 }, row) } });
      }
      function profile(row) {
        return mod({ marketDemandProfiles:{ e2e_bad:Object.assign({ goods:{ wares:2 } }, row) } });
      }
      function world(id, row) {
        const worlds = {};
        worlds[id] = row;
        return mod({ marketEndowmentWorlds:worlds });
      }
      const cases = {
        role:[table('wares', { role:'e2e_role' }), 'role or foodShare'],
        share:[table('wares', { foodShare:1 }), 'role or foodShare'],
        shareRange:[table('provisions', { foodShare:0 }), 'role or foodShare'],
        terrainGood:[mod({ marketTerrainOutput:{ hills:{ e2e_gems:1 } } }), 'marketTerrainOutput.hills'],
        terrainTable:[mod({ marketTerrainOutput:[] }), 'marketTerrainOutput'],
        profileGood:[profile({ goods:{ e2e_gems:2 } }), 'marketDemandProfiles.e2e_bad.goods'],
        profileCulture:[profile({ cultures:['e2e_no_culture'] }), 'marketDemandProfiles.e2e_bad.cultures'],
        profileFaith:[profile({ faiths:['e2e_no_faith'] }), 'marketDemandProfiles.e2e_bad.faiths'],
        profileSeason:[profile({ seasons:[4] }), 'marketDemandProfiles.e2e_bad.seasons'],
        profileField:[profile({ e2e_extra:1 }), 'marketDemandProfiles.e2e_bad.e2e_extra'],
        shockName:[shock({ name:'' }), 'marketShocks.e2e_bad.name'],
        shockKind:[shock({ kind:'weekly' }), 'marketShocks.e2e_bad.kind'],
        shockDated:[shock({ kind:'dated' }), 'marketShocks.e2e_bad lacks'],
        shockClimate:[shock({ kind:'climate' }), 'marketShocks.e2e_bad lacks'],
        shockZone:[shock({ climateZones:['e2e_no_zone'] }), 'marketShocks.e2e_bad.climateZones'],
        shockYears:[shock({ yearMin:900, yearMax:899 }), 'marketShocks.e2e_bad.yearMax'],
        shockGood:[shock({ goods:['e2e_gems'] }), 'marketShocks.e2e_bad.goods'],
        shockRange:[shock({ production:-2 }), 'marketShocks.e2e_bad.production'],
        shockInert:[shock({ demand:0 }), 'marketShocks.e2e_bad needs'],
        shockDuration:[shock({ duration:0 }), 'marketShocks.e2e_bad.duration'],
        worldId:[world('e2e_world', {}), 'marketEndowmentWorlds.e2e_world'],
        worldType:[world('867', { duchies:{ wessex:['e2e_type'] } }),
          'marketEndowmentWorlds.867.duchies.wessex'],
        worldField:[world('867', { counties:{ london:{ e2e_extra:[] } } }),
          'marketEndowmentWorlds.867.counties.london.e2e_extra']
      };
      out.rejected = Object.keys(cases).map(function (key) {
        return [key, FB.mods.validate(cases[key][0]).join(' ').indexOf(cases[key][1]) >= 0];
      });
      out.pure = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
      return out;
    }, GOODS);

    expect(result.tables).toEqual({
      terrain:{},
      demand:{ customary_demand:{ goods:{ provisions:1, wares:1, materials:1, transport:1, luxuries:1 } } },
      shocks:{},
      worlds:{}
    });
    expect(result.review).toBe('none');
    expect(result.faults).toEqual([]);
    expect(result.marketFaults).toEqual([]);
    expect(result.rejected.filter(function (row) { return !row[1]; })).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* The role flag replaces quoted good ids, so the reviewed counts of the market
   engine must match its source. */
test('the market source quotes content ids exactly as reviewed',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser reads the data ids.');
    await openGame(page, testInfo);
    const allowlist = JSON.parse(fs.readFileSync(
      path.resolve(__dirname, '..', 'fixtures', 'engine-ids', 'content-id-allowlist.json'), 'utf8'));
    const files = ['js/market.js'];
    const counts = quotedCounts(engineSources().filter(function (source) {
      return files.indexOf(source.file) >= 0;
    }));
    const quoted = Array.from(counts.keys()).map(function (key) { return key.split('\n')[1]; });
    const owned = await page.evaluate(function (input) {
      function plain(value) {
        return !!value && Object.prototype.toString.call(value) === '[object Object]';
      }
      const ids = new Set();
      function walk(name, value, depth) {
        if (input.ignored.some(function (table) {
          return name === table || name.indexOf(table + '.') === 0;
        })) return;
        if (Array.isArray(value)) {
          value.forEach(function (row) { if (plain(row) && typeof row.id === 'string') ids.add(row.id); });
          return;
        }
        if (!plain(value)) return;
        const keys = Object.keys(value);
        if (!keys.length) return;
        if (keys.every(function (key) { return plain(value[key]); })) {
          keys.forEach(function (key) { ids.add(key); });
          return;
        }
        if (depth >= 2) return;
        keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
      }
      Object.keys(FBDATA).forEach(function (key) { walk(key, FBDATA[key], 0); });
      return input.quoted.filter(function (value) { return value.length >= 3 && ids.has(value); });
    }, { quoted:quoted, ignored:allowlist.ignoredTables.map(function (entry) { return entry.table; }) });

    const hooks = new Map(allowlist.hooks.map(function (entry) { return [entry.id, entry]; }));
    const problems = [];
    counts.forEach(function (count, key) {
      const file = key.split('\n')[0], id = key.split('\n')[1];
      if (owned.indexOf(id) < 0) return;
      const reviewed = hooks.has(id) ? hooks.get(id).uses[file] || 0 : 0;
      if (reviewed !== count) problems.push(file + ' ' + id + ': ' + count + ' (reviewed ' + reviewed + ')');
    });
    allowlist.hooks.forEach(function (entry) {
      files.forEach(function (file) {
        if (entry.uses[file] && !counts.has(file + '\n' + entry.id)) {
          problems.push(file + ' ' + entry.id + ': 0 (reviewed ' + entry.uses[file] + ')');
        }
      });
    });
    expect(problems).toEqual([]);
    expect(counts.get('js/market.js\nprovisions'), 'the two goods tables written before roles').toBe(2);
    expect(counts.has('js/market.js\ntransport')).toBe(false);
  });
