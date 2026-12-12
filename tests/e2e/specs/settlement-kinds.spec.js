'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/settlement_kinds.js',
  'data/technology.js',
  'data/map_data.js',
  'js/world.js',
  'js/market.js',
  'js/mods.js',
  'js/lordships.js',
  'js/wars.js',
  'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods, installStoredMod } = require('../support/game/stored-mod');
const { installPageGuards } = require('../support/page-contract');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

function occurrences(text, needle) {
  return text.split(needle).length - 1;
}

const FARMER_867 = { bookmark:'867', scenario:'farmer', code:'PARITY-867-farmer-london-m-Parity' };
const FARMER_1066 = { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' };
/* 867 and 1066 counties carry their own settlement lists, so a layout entry
   applies only where a world's counties do not, as in 1096. */
const FARMER_1096 = { bookmark:'1096', scenario:'farmer', code:'PARITY-1096-farmer-cologne-m-Parity', home:'cologne' };

/* The fork is the engine before settlement kinds: the reserved empty table,
   the market weight region reading only the balance keys, and the empty
   mod validator stubs. */
const FORK_KINDS_FILE = [
  '/* Settlement kinds: each kind\'s routed name, rank, promotion and decline',
  '   rules, founding capacity, market weight, local folk pool, building role',
  '   affinities, eligibility and name pool. docs/designs/provinces.md (Local',
  '   life as data) gives the record shape and the default rows village, town',
  '   and city. The registry is empty and nothing reads it yet: settlement',
  '   rank, promotion, founding and naming keep their built-in rules, and the',
  '   market weights are FBDATA.balance settlementMarketWeights. Keep each',
  '   definition a literal object so the translation extractor can read it. */',
  'window.FBDATA = window.FBDATA || {};',
  '',
  'FBDATA.settlementKinds = {',
  '  /* ----- default kinds ----- */',
  '  /* ----- end default kinds ----- */',
  '',
  '  /* ----- period kinds ----- */',
  '  /* ----- end period kinds ----- */',
  '};',
  ''
].join('\n');
const FORK_MARKET_REGION = [
  '  /* ===== Local life: settlement market weight =====',
  '     Each visible settlement adds its kind\'s weight to the county\'s market',
  '     stock: balance settlementMarketWeights by kind, and',
  '     settlementMarketWeightDefault for a kind it does not list. The',
  '     settlement kinds registry (FBDATA.settlementKinds) is reserved to',
  '     supply these weights here; nothing reads it yet. Read only. */',
  '  function settlementMarketWeight(kind) {',
  '    const weights = DATA.balance.settlementMarketWeights;',
  '    return Object.prototype.hasOwnProperty.call(weights, kind)',
  '      ? weights[kind] : DATA.balance.settlementMarketWeightDefault;',
  '  }',
  '  FB.settlementMarketWeight = settlementMarketWeight;',
  '  /* ===== end settlement market weight ===== */'
].join('\n');
const FORK_MODS_REGION = [
  '  /* ===== Local life: settlement kind validator ===== */',
  '  function validateSettlementKinds(mod) {',
  '    return mod;',
  '  }',
  '  function applySettlementKinds(mod) {',
  '    return mod;',
  '  }',
  '  /* ===== end settlement kind validator ===== */'
].join('\n');
/* File, first and last line of the replaced region, the fork's region, and
   names the fork must no longer contain. */
const FORK_REGIONS = [
  ['js/market.js', '  /* ===== Local life: settlement market weight =====',
    '  /* ===== end settlement market weight ===== */', FORK_MARKET_REGION, ['FB.settlementKinds =', 'nativeSettlement']],
  ['js/mods.js', '  /* ===== Local life: settlement kind validator ===== */',
    '  /* ===== end settlement kind validator ===== */', FORK_MODS_REGION, ['SETTLEMENT_KIND_ROOTS']]
];

function forkSources() {
  const bodies = { '/data/settlement_kinds.js':FORK_KINDS_FILE };
  FORK_REGIONS.forEach(function (row) {
    const file = row[0];
    let text = source(file);
    expect(occurrences(text, row[1]), 'fork region start in ' + file).toBe(1);
    expect(occurrences(text, row[2]), 'fork region end in ' + file).toBe(1);
    const begin = text.indexOf(row[1]), end = text.indexOf(row[2]) + row[2].length;
    expect(end).toBeGreaterThan(begin);
    text = text.slice(0, begin) + row[3] + text.slice(end);
    row[4].forEach(function (needle) {
      expect(occurrences(text, needle), 'fork ' + file + ' still names ' + needle).toBe(0);
    });
    bodies['/' + file] = text;
  });
  return bodies;
}

/* Runs in the page after a seeded start. Probes every inhabited county at
   development 1 to 10, as the save is chartered and unchartered, restoring
   each staged value; then one day, the next season boundary and the next
   year boundary, both staged directly, with a state hash after each. */
async function stageSeededPasses() {
  const G = FB.game, s = FB.state;
  G.setPaused(true);
  G.auto.all = true;
  G.auto.style = 'first';
  const own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
  const states = [], captures = [];
  function capture(name, result) {
    states.push(JSON.stringify(s));
    captures.push({ name:name, result:result === undefined ? null : result, turn:s.turn,
      date:{ year:s.date.year, season:s.date.season, day:s.date.day },
      rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() });
  }
  function pass(turn, date) {
    s.turn = turn;
    s.date = date;
    return G.passDay();
  }
  async function sha(text) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(hash)).map(function (n) { return n.toString(16).padStart(2, '0'); }).join('');
  }

  capture('start');
  const ids = Object.keys(FB.world.byId).filter(function (id) { return !FB.world.byId[id].wasteland; }).sort();
  const lordships = s.settlementLordships;
  const hadVersion = !!lordships && own(lordships, 'foundingVersion');
  const version = hadVersion ? lordships.foundingVersion : undefined;
  const rows = [], kinds = {};
  [version, 0].forEach(function (founding) {
    if (lordships) lordships.foundingVersion = founding;
    for (let d = 1; d <= 10; d++) {
      ids.forEach(function (pid) {
        const had = own(s.dev, pid), saved = s.dev[pid];
        s.dev[pid] = d;
        const sites = FB.settlementsOf(s, pid);
        const info = FB.world.sitesByProv[pid];
        const ranks = info ? info.list.map(function (site) { return FB.siteKindRank(s, site); }).join('') : '';
        const growth = FB.settlementDevelopment(s, pid);
        rows.push([pid, d, founding, sites.map(function (site) { return site.kind + ':' + site.site + ':' + site.name; }).join(','),
          ranks, FB.settlementVisibleCount(s, pid), FB.settlementCapacity(s, pid),
          growth ? growth.next + ':' + growth.change + ':' + growth.remaining : ''].join('|'));
        sites.forEach(function (site) { kinds[site.kind] = (kinds[site.kind] || 0) + 1; });
        if (had) s.dev[pid] = saved;
        else delete s.dev[pid];
      });
    }
  });
  if (lordships) {
    if (hadVersion) lordships.foundingVersion = version;
    else delete lordships.foundingVersion;
  }
  const probeClean = JSON.stringify(s) === states[0];
  const weights = ['village', 'town', 'city', 'castle', 'monastery', 'lc04_unlisted'].map(FB.settlementMarketWeight);
  const registry = !!FB.settlementKinds && typeof FB.settlementKinds.worldKinds === 'function'
    ? FB.settlementKinds.worldKinds(FB.activeBookmark) : 'absent';

  capture('day', G.passDay());
  const seasonTurn = s.turn + 90 - s.date.day;
  capture('season', pass(seasonTurn, { year:s.date.year, season:s.date.season, day:90 }));
  const yearTurn = s.turn + 90 * (3 - s.date.season) + 90 - s.date.day;
  capture('year', pass(yearTurn, { year:s.date.year, season:3, day:90 }));
  for (let i = 0; i < states.length; i++) {
    captures[i].bytes = states[i].length;
    captures[i].sha256 = await sha(states[i]);
  }
  return { captures:captures, probe:{ rows:rows.length, sha256:await sha(rows.join('\n')), sample:rows.slice(0, 3),
    kinds:kinds }, probeClean:probeClean, weights:weights, registry:registry };
}

async function seededRun(browser, testInfo, journey, fork) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const guard = installPageGuards(page);
  try {
    if (fork) {
      const bodies = forkSources();
      await page.route(function (url) {
        return Object.prototype.hasOwnProperty.call(bodies, url.pathname);
      }, function (route) {
        return route.fulfill({ contentType:'application/javascript',
          body:bodies[new URL(route.request().url()).pathname] });
      });
    }
    await startParityGame(page, testInfo, journey);
    const result = await page.evaluate(stageSeededPasses);
    expect(guard.faults, (fork ? 'fork' : 'current') + ' browser contract faults').toEqual([]);
    return result;
  } finally {
    await context.close();
  }
}

async function expectForkParity(browser, testInfo, journey) {
  test.skip(!testInfo.project.name.endsWith('-served'), 'Source interception uses the served project.');
  const results = await Promise.all([false, true].map(function (fork) {
    return seededRun(browser, testInfo, journey, fork);
  }));
  const current = results[0], fork = results[1];
  // The current build reads the registry and keeps the three released kinds; the fork has none.
  expect(current.registry).toEqual(['village', 'town', 'city']);
  expect(fork.registry).toBe('absent');
  expect(current.probeClean).toBe(true);
  expect(fork.probeClean).toBe(true);
  ['village', 'town', 'city'].forEach(function (kind) {
    expect(current.probe.kinds[kind] || 0, 'probed ' + kind + ' settlements').toBeGreaterThan(0);
  });
  expect(Object.keys(current.probe.kinds).sort()).toEqual(['city', 'town', 'village']);
  expect(current.weights).toEqual([0.55, 1.25, 1.6, 0.9, 0.55, 0.55]);
  expect(current.captures.map(function (c) { return c.name; })).toEqual(['start', 'day', 'season', 'year']);
  testInfo.annotations.push({ type:'probed settlements', description:JSON.stringify(current.probe.kinds) });

  // Promotions, founding and development projections first, then weights and every state hash.
  expect(current.probe, 'settlement probe at development 1 to 10').toEqual(fork.probe);
  expect(current.weights, 'market weights').toEqual(fork.weights);
  expect(current.captures, 'state hashes').toEqual(fork.captures);
}

test('village, town and city reproduce the former 867 promotions, weights and state hashes',
  async function ({ browser }, testInfo) {
    await expectForkParity(browser, testInfo, FARMER_867);
  });

test('village, town and city reproduce the former 1066 promotions, weights and state hashes',
  async function ({ browser }, testInfo) {
    await expectForkParity(browser, testInfo, FARMER_1066);
  });

/* Runs at the title. Builds the test-world JSON mod from the live catalogue
   of the journey's world: new kinds, a village row with a name pool and
   abandonment, and the world's layout with the head site of every county the
   layout settles, except the player's home, given the new kind lc04_burh. */
function buildTestWorldMod(input) {
  const own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
  const def = FB.bookmark(input.bookmark);
  const layouts = FBDATA.settlementLayouts;
  const geography = FB.geography(FB.bookmarkGeography(def));
  const layoutId = def.settlementLayout !== undefined ? def.settlementLayout
    : own(layouts, def.id) ? def.id : geography.defaultLayout;
  const layout = JSON.parse(JSON.stringify(layouts[layoutId]));
  // A layout entry applies to a settled county without its own list that sits on its base seed.
  const seeds = {}, settled = {};
  (geography.provinces || []).forEach(function (row) { if (row && row.id) seeds[row.id] = row; });
  def.provinces.forEach(function (p) {
    const seed = p && p.id ? seeds[p.id] : null;
    if (seed && !p.wasteland && p.settlements === undefined && (p.x === undefined || p.x === seed.x) &&
        (p.y === undefined || p.y === seed.y)) settled[p.id] = true;
  });
  const candidates = Object.keys(layout).filter(function (pid) {
    return pid !== input.home && settled[pid] && Array.isArray(layout[pid]) && layout[pid].length > 0;
  }).sort();
  candidates.forEach(function (pid) { layout[pid][0].kind = 'lc04_burh'; });
  const era = FB.bookmarkEra(def);
  const tech = own(FBDATA.tech, 'plate_armor') ? 'plate_armor' : null;
  const mod = {
    name:'Settlement kinds test world',
    settlementNames:{ lc04_names:{ pre:['Ash', 'Bram', 'Cold', 'Dun'], suf:['wick', 'stead', 'ham', 'ford'] } },
    settlementKinds:{
      village:{ name:'Village', rank:0, names:'lc04_names', abandon:{ warDays:360 }, founding:[3, 5, 7, 9],
        promote:[{ slot:0, dev:4, to:'lc04_unused' }, { slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }] },
      lc04_unused:{ name:'Unused', rank:1, eligible:{ eras:['late_antique'] } },
      lc04_burh:{ name:'Burh', rank:1, marketWeight:2.5, founding:[2, 4, 6, 8, 10], folk:['craft', 'trading'],
        buildingRoles:['civic'],
        promote:[{ slot:0, dev:8, to:'lc04_port' }, { slot:0, dev:8, to:'lc04_minster' }, { slot:0, dev:9, to:'lc04_hall' }],
        decline:[{ below:3, to:'lc04_ruin' }, { devastated:true, to:'village' }, { warDays:360, to:'village' }] },
      lc04_port:{ name:'Port', rank:2, eligible:{ cultures:['lc04_nobody'] } },
      lc04_minster:{ name:'Minster', rank:2, marketWeight:3, requiresTech:tech },
      lc04_hall:{ name:'Hall', rank:2, eligible:{ eras:[era] } },
      lc04_ruin:{ name:'Ruin', rank:0, marketWeight:0 }
    },
    settlementLayouts:{}
  };
  mod.settlementLayouts[layoutId] = layout;
  return { text:JSON.stringify(mod), layoutId:layoutId, candidates:candidates, era:era, tech:tech,
    names:mod.settlementNames.lc04_names };
}

/* Runs in the test world after the seeded start. Picks a county whose head
   site is a burh and that nothing anchors beyond that head site, then stages development,
   technology, eligibility, devastation, a war and three market seasons,
   restoring each staged value. */
function stageTestWorld(built) {
  const s = FB.state, home = s.player.provinceId;
  const own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
  const kinds = FBDATA.settlementKinds;
  const compiled = built.candidates.filter(function (pid) {
    const info = FB.world.sitesByProv[pid];
    return !!info && !!info.list[0] && info.list[0].kind === 'lc04_burh';
  });
  function devAt(pid, dev, fn) {
    const had = own(s.dev, pid), saved = s.dev[pid];
    s.dev[pid] = dev;
    try { return fn(); } finally {
      if (had) s.dev[pid] = saved;
      else delete s.dev[pid];
    }
  }
  // Anchors at the head site keep only the head, which never drops out anyway.
  function headOnly(slots) {
    return slots.every(function (slot) { return (Number(slot) | 0) === 0; });
  }
  function clean(pid) {
    if (pid === home) return false;
    if (!headOnly((s.buildings && s.buildings[pid] || []).map(function (b) { return b && b.s; }))) return false;
    const lord = s.settlementLordships && s.settlementLordships.counties && s.settlementLordships.counties[pid];
    if (lord && lord.lordships && !headOnly(Object.keys(lord.lordships))) return false;
    const pop = s.population && s.population.counties && s.population.counties[pid];
    if (pop && pop.settlementCommunityProjects && !headOnly(Object.keys(pop.settlementCommunityProjects))) return false;
    if ((s.player.enterprises || []).some(function (e) { return e && e.provinceId === pid; })) return false;
    const fort = FB.fortAt ? FB.fortAt(s, pid) : null;
    if (fort && !headOnly([fort.s])) return false;
    const info = FB.world.sitesByProv[pid];
    // At development 5 the head stays a burh (no war or devastation yet) and a generated village ends the list.
    return devAt(pid, 5, function () {
      const sites = FB.settlementsOf(s, pid);
      const last = info.list[sites.length - 1];
      return sites.length > 1 && sites[0].kind === 'lc04_burh' && !last.authored &&
        sites[sites.length - 1].kind === 'village';
    });
  }
  const P = compiled.find(clean) || null;
  if (!P) return { compiled:compiled.length, P:null };
  const info = FB.world.sitesByProv[P], pr = FB.world.byId[P];
  function head() { return FB.settlementsOf(s, P)[0].kind; }
  function headAt(dev) { return devAt(P, dev, head); }
  function capacityOracle(dev) {
    const gained = [2, 4, 6, 8, 10].filter(function (level) { return dev >= level; }).length;
    return Math.min(info.list.length, Math.max(info.authored, info.legacyBase + gained));
  }
  const out = { compiled:compiled.length, P:P };
  const devs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  // Promotion, eligibility by era and culture, and decline below development 3.
  out.ladder = devs.map(headAt);
  out.ranks = devs.map(function (d) { return devAt(P, d, function () { return FB.siteKindRank(s, info.list[0]); }); });
  out.capacity = devs.map(function (d) { return devAt(P, d, function () { return FB.settlementCapacity(s, P); }); });
  out.capacityOracle = devs.map(capacityOracle);
  out.growthWithout = devAt(P, 7, function () { return FB.settlementDevelopment(s, P); });
  out.growthWithoutOracle = capacityOracle(8) > capacityOracle(7)
    ? { development:7, bookmark:pr.dev0 || 1, next:8, change:'founding_capacity', remaining:1 }
    : { development:7, bookmark:pr.dev0 || 1, next:9, change:'head_city', remaining:2 };

  // A technology the county's realm completes opens the minster step.
  const rid = FB.techRealmId(s, s.owner[P]);
  const hadTable = !!s.realmTech;
  if (!hadTable) s.realmTech = {};
  const hadRecord = own(s.realmTech, rid), record = s.realmTech[rid];
  const completed = record && Array.isArray(record.completed) ? record.completed : [];
  out.techKnownBefore = completed.indexOf(built.tech) >= 0;
  s.realmTech[rid] = Object.assign({}, record || {}, { completed:completed.concat([built.tech]) });
  try {
    out.withTech = [8, 9].map(headAt);
    out.growthWithTech = devAt(P, 7, function () { return FB.settlementDevelopment(s, P); });
  } finally {
    if (hadRecord) s.realmTech[rid] = record;
    else delete s.realmTech[rid];
    if (!hadTable) delete s.realmTech;
  }

  // Terrain, coast, culture and faith limits on the hall, then its era limit again.
  const culture = FB.countyCulture(s, P), faith = FB.countyReligion(s, P);
  out.eligibility = [
    { terrain:[pr.terrain] }, { terrain:['lc04_nowhere'] }, { coastal:!!pr.coastal }, { coastal:!pr.coastal },
    { cultures:[culture] }, { faiths:[faith] }, { faiths:['lc04_nofaith'] }
  ].map(function (eligible) {
    kinds.lc04_hall.eligible = eligible;
    FB.settlementKinds.invalidate();
    return headAt(9);
  });
  kinds.lc04_hall.eligible = { eras:[built.era] };
  FB.settlementKinds.invalidate();

  // Devastation: a severe shock declines the burh, a mild one does not.
  const market = FB.ensureMarket(s), shocks = market.shocks.slice();
  FB.addMarketShock(s, { id:'lc04_mild', source:'market_disruption', provinceId:P, severe:false, remaining:2, demand:0.1 });
  out.mildShock = headAt(5);
  FB.addMarketShock(s, { id:'lc04_raid', source:'raid_devastation', provinceId:P, severe:true, remaining:2, production:-0.5 });
  out.devastated = headAt(5);
  market.shocks = shocks;
  out.afterShock = headAt(5);

  // A war of the county's holder: 359 days keeps the burh, 360 declines it and abandons generated villages.
  const holder = s.holder && s.holder[P] || s.owner[P];
  const wars = s.wars;
  function war(days) {
    s.wars = Object.assign({}, wars, { lc04_war:{ id:'lc04_war', attacker:holder, defender:'lc04_enemy',
      startedTurn:s.turn - days, status:'active', occupations:{} } });
  }
  const peace = devAt(P, 5, function () { return FB.settlementsOf(s, P).map(function (site) { return site.kind; }); });
  let expected = peace.length;
  while (expected > 1 && !info.list[expected - 1].authored && peace[expected - 1] === 'village') expected--;
  try {
    war(359);
    out.shortWar = devAt(P, 5, function () { return [head(), FB.settlementVisibleCount(s, P)]; });
    war(360);
    out.longWar = devAt(P, 5, function () { return [head(), FB.settlementVisibleCount(s, P)]; });
  } finally {
    s.wars = wars;
  }
  out.peaceCount = peace.length;
  out.abandonedCount = expected;
  out.afterWar = devAt(P, 5, function () { return [head(), FB.settlementVisibleCount(s, P)]; });

  // Registry answers for the new kinds.
  out.weights = ['lc04_burh', 'lc04_minster', 'lc04_ruin', 'lc04_port', 'town', 'village'].map(FB.settlementMarketWeight);
  out.default = FBDATA.balance.settlementMarketWeightDefault;
  // Balance keys come first: town keeps its balance weight; village, which the
  // balance does not list and whose row declares none, takes the default.
  out.balanceWeights = ['town', 'village'].map(function (kind) {
    return own(FBDATA.balance.settlementMarketWeights, kind) ? FBDATA.balance.settlementMarketWeights[kind] : null;
  });
  out.kindRanks = ['lc04_burh', 'lc04_hall', 'lc04_ruin', 'lc04_unlisted'].map(FB.settlementKindRank);
  out.api = {
    name:FB.settlementKinds.name(s, 'lc04_burh'),
    folk:[FB.settlementKinds.folk('lc04_burh'), FB.settlementKinds.folk('town'), FB.settlementKinds.folk('lc04_ruin')],
    buildingRoles:FB.settlementKinds.buildingRoles('lc04_burh'),
    worldKinds:FB.settlementKinds.worldKinds(FB.activeBookmark)
  };

  // Generated sites are named from the lowest kind's pool, every name in a county distinct.
  const pool = {};
  built.names.pre.forEach(function (pre) { built.names.suf.forEach(function (suf) { pool[pre + suf] = true; }); });
  let poolNamed = 0, repeated = 0;
  Object.keys(FB.world.sitesByProv).forEach(function (pid) {
    const seen = {};
    FB.world.sitesByProv[pid].list.forEach(function (site) {
      if (!site.authored && pool[site.name]) poolNamed++;
      if (seen[site.name]) repeated++;
      seen[site.name] = true;
    });
  });
  out.names = { poolNamed:poolNamed, repeated:repeated, drawn:!!pool[FB.settlementName('lc04_unlisted', 12345)] };

  // Three market seasons at development 5 with the burh weighing 2.5 (as declared), 0 and 5.
  const goods = market.goods, good = goods.indexOf('wares') >= 0 ? 'wares'
    : goods.filter(function (id) { return id !== 'provisions'; })[0];
  const savedShocks = market.shocks;
  const demand = devAt(P, 5, function () {
    out.marketHead = head();
    return [2.5, 0, 5].map(function (weight) {
      kinds.lc04_burh.marketWeight = weight;
      market.shocks = [];
      market.lastTurn = null;
      FB.marketSeason(s);
      return FB.marketCounty(s, P).goods[good].demand;
    });
  });
  kinds.lc04_burh.marketWeight = 2.5;
  market.shocks = savedShocks;
  out.demand = demand;
  out.demandRatio = (demand[0] - demand[1]) / (demand[2] - demand[1]);
  return out;
}

test('a JSON mod adds kinds a layout uses, and a test kind promotes, declines, founds and weighs the market as declared',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const built = await page.evaluate(buildTestWorldMod, { bookmark:FARMER_1096.bookmark, home:FARMER_1096.home });
    expect(built.era, '1096 era').toBeTruthy();
    expect(built.tech, 'staged technology').toBe('plate_armor');
    expect(built.candidates.length).toBeGreaterThan(0);
    const detached = await page.evaluate(function (input) {
      function snapshot() {
        return JSON.stringify([FBDATA.settlementKinds, FBDATA.settlementKindWorlds, FBDATA.settlementNames,
          FBDATA.settlementLayouts[input.layoutId]]) + '|' + FB.getRngState() + '|' + FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const errors = FB.mods.validate(JSON.parse(input.text));
      return { errors:errors, pure:snapshot() === before };
    }, built);
    expect(detached).toEqual({ errors:[], pure:true });

    await installStoredMod(page, built.text);
    await startPreparedParityGame(page, FARMER_1096);
    const result = await page.evaluate(stageTestWorld, built);
    expect(result.compiled, 'layout sites compiled with the new kind').toBeGreaterThan(0);
    expect(result.P, 'a burh county that nothing anchors beyond its head site').toBeTruthy();
    testInfo.annotations.push({ type:'test county', description:result.P });

    // Decline below 3; promotions to the port and minster skipped (culture, technology); the hall at 9.
    expect(result.ladder).toEqual(['lc04_ruin', 'lc04_ruin', 'lc04_burh', 'lc04_burh', 'lc04_burh', 'lc04_burh',
      'lc04_burh', 'lc04_burh', 'lc04_hall', 'lc04_hall']);
    expect(result.ranks).toEqual([0, 0, 1, 1, 1, 1, 1, 1, 2, 2]);
    expect(result.capacity, 'founding at 2, 4, 6, 8 and 10').toEqual(result.capacityOracle);
    expect(result.growthWithout).toEqual(result.growthWithoutOracle);
    expect(result.techKnownBefore).toBe(false);
    expect(result.withTech).toEqual(['lc04_minster', 'lc04_minster']);
    expect(result.growthWithTech.next).toBe(8);
    expect(result.growthWithTech.change).toBe('head_city');
    expect(result.eligibility).toEqual(['lc04_hall', 'lc04_burh', 'lc04_hall', 'lc04_burh', 'lc04_hall', 'lc04_hall',
      'lc04_burh']);
    expect([result.mildShock, result.devastated, result.afterShock]).toEqual(['lc04_burh', 'village', 'lc04_burh']);
    expect(result.abandonedCount, 'generated villages to abandon').toBeLessThan(result.peaceCount);
    expect(result.shortWar).toEqual(['lc04_burh', result.peaceCount]);
    expect(result.longWar).toEqual(['village', result.abandonedCount]);
    expect(result.afterWar).toEqual(['lc04_burh', result.peaceCount]);

    // The burh adds its declared weight to the county's market stock.
    expect(result.marketHead).toBe('lc04_burh');
    expect(result.demand[0]).toBeGreaterThan(result.demand[1]);
    expect(result.demandRatio).toBeCloseTo(0.5, 6);
    expect(typeof result.balanceWeights[0]).toBe('number');
    expect(result.balanceWeights[1]).toBeNull();
    expect(result.weights).toEqual([2.5, 3, 0, result.default, result.balanceWeights[0], result.default]);
    expect(result.kindRanks).toEqual([1, 2, 0, 0]);
    expect(result.api).toEqual({
      name:'Burh',
      folk:[['craft', 'trading'], ['craft', 'trading', 'labor'], null],
      buildingRoles:['civic'],
      worldKinds:null
    });
    expect(result.names.poolNamed).toBeGreaterThan(0);
    expect(result.names.repeated).toBe(0);
    expect(result.names.drawn).toBe(true);
  });

/* A second, independent JSON mod loaded at boot: a burh between village and
   city that village heads reach at development 2, and a 1066 entry that
   opens one synthetic revision. */
const SECOND_MOD = {
  name:'Settlement kinds second configuration',
  settlementKinds:{
    lc04_burh:{ name:'Burh', rank:1, marketWeight:1.5, founding:[3, 5, 7, 9], promote:[{ slot:0, dev:7, to:'city' }] },
    village:{ name:'Village', rank:0, founding:[3, 5, 7, 9],
      promote:[{ slot:0, dev:2, to:'lc04_burh' }, { slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }] }
  },
  settlementKindWorlds:{
    '1066':{ kinds:['village', 'town', 'city'], revisions:{ lc04_revision:null } }
  }
};

test('a second JSON mod promotes village heads into a new kind only in worlds that use it',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify(SECOND_MOD)]);
    const result = await page.evaluate(async function () {
      function activate(id) {
        return new Promise(function (resolve, reject) {
          FB.activateBookmark(id, null, function (error) { if (error) reject(error); else resolve(); });
        });
      }
      function ladder(base, dev, opened) {
        if (base === 'city') return 'city';
        if (base === 'town') return dev >= 7 ? 'city' : 'town';
        if (base !== 'village') return null;
        if (dev >= 7) return 'city';
        if (opened) return dev >= 2 ? 'lc04_burh' : 'village';
        return dev >= 4 ? 'town' : 'village';
      }
      function survey(opened) {
        const kinds = {}, mismatches = [];
        let checked = 0, growth = null;
        Object.keys(FB.world.byId).sort().forEach(function (pid) {
          const pr = FB.world.byId[pid], info = FB.world.sitesByProv[pid];
          if (pr.wasteland || !info || !info.list.length) return;
          const dev = pr.dev0 || 1, base = info.list[0].kind;
          const live = FB.settlementsOf(null, pid)[0].kind;
          kinds[live] = (kinds[live] || 0) + 1;
          const expected = ladder(base, dev, opened);
          if (expected === null) return;
          checked++;
          if (live !== expected) mismatches.push([pid, base, dev, live, expected]);
          if (!growth && base === 'village' && dev === 1) growth = FB.settlementDevelopment(null, pid);
        });
        return {
          kinds:kinds, checked:checked, mismatches:mismatches.slice(0, 5), mismatchCount:mismatches.length,
          growth:growth && [growth.next, growth.change],
          worldKinds:FB.settlementKinds.worldKinds(FB.activeBookmark),
          burhRank:FB.settlementKindRank('lc04_burh')
        };
      }
      await activate('867');
      const released = survey(false);
      await activate('1096');
      const opened = survey(true);
      const current1066 = FB.bookmark('1066');
      return {
        released:released, opened:opened, weight:FB.settlementMarketWeight('lc04_burh'),
        revisions:[FB.settlementKinds.worldKinds({ id:'1066', revision:'lc04_revision' }),
          FB.settlementKinds.worldKinds(current1066), FB.settlementKinds.worldKinds({ id:'867', revision:'lc04_revision' })]
      };
    });
    expect(result.released.mismatches, 'former ladder in 867').toEqual([]);
    expect(result.released.mismatchCount).toBe(0);
    expect(result.released.checked).toBeGreaterThan(0);
    expect(result.released.kinds.lc04_burh).toBeUndefined();
    expect(result.released.worldKinds).toEqual(['village', 'town', 'city']);
    expect(result.released.burhRank).toBe(0);
    expect(result.opened.mismatches, 'burh ladder in 1096').toEqual([]);
    expect(result.opened.mismatchCount).toBe(0);
    expect(result.opened.kinds.lc04_burh).toBeGreaterThan(0);
    expect(result.opened.worldKinds).toBeNull();
    expect(result.opened.burhRank).toBe(1);
    if (result.opened.growth) expect(result.opened.growth).toEqual([2, 'head_town']);
    expect(result.weight).toBe(1.5);
    expect(result.revisions).toEqual([null, ['village', 'town', 'city'], ['village', 'town', 'city']]);
  });

test('malformed settlement kinds and layout kinds are rejected without changing anything',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
      function snapshot() {
        return JSON.stringify(FBDATA) + '|' + FB.getRngState() + '|' + FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const badKind = { lc04_bad:{ name:'', rank:3, extra:1, founding:[5, 3], marketWeight:-1, folk:['sorcery'],
        buildingRoles:['civic', 'civic'], names:'lc04_none', requiresTech:'lc04_none',
        eligible:{ eras:['lc04_era'], coastal:'yes', colour:1 },
        promote:[{ to:'lc04_missing', dev:0 }], decline:[{ to:'city' }], abandon:{} } };
      const kindMod = { name:'Bad kinds', settlementKinds:badKind };
      const kindMessages = FB.mods.validate(kindMod);
      let thrown = '';
      try { FB.mods.apply(kindMod); } catch (error) { thrown = error.message; }
      const allFaults = FB.settlementKinds.faults(Object.assign({}, FBDATA, {
        settlementKinds:Object.assign({}, FBDATA.settlementKinds, badKind)
      }));
      const worldMessages = FB.mods.validate({ name:'Bad worlds', settlementKindWorlds:{
        '867':{ kinds:['village', 'lc04_missing'] },
        '1066':{ kinds:['town'], revisions:[], extra:true },
        lc04_world:'all'
      } });
      const typeMessages = FB.mods.validate({ name:'Bad table', settlementKinds:[] });

      // A 1096 layout site of an unknown kind, and one of a kind the mod keeps 1096 from using.
      const def = FB.bookmark('1096');
      const layouts = FBDATA.settlementLayouts;
      const geography = FB.geography(FB.bookmarkGeography(def));
      const layoutId = def.settlementLayout !== undefined ? def.settlementLayout
        : own(layouts, def.id) ? def.id : geography.defaultLayout;
      const layout = JSON.parse(JSON.stringify(layouts[layoutId]));
      const seeds = {}, settled = {};
      (geography.provinces || []).forEach(function (row) { if (row && row.id) seeds[row.id] = row; });
      def.provinces.forEach(function (p) {
        const seed = p && p.id ? seeds[p.id] : null;
        if (seed && !p.wasteland && p.settlements === undefined && (p.x === undefined || p.x === seed.x) &&
            (p.y === undefined || p.y === seed.y)) settled[p.id] = true;
      });
      const counties = Object.keys(layout).filter(function (pid) {
        return settled[pid] && Array.isArray(layout[pid]) && layout[pid].length > 0;
      }).sort().slice(0, 2);
      let layoutMessages = null;
      if (counties.length === 2) {
        layout[counties[0]][0].kind = 'lc04_missing';
        layout[counties[1]][0].kind = 'lc04_burh';
        const layoutMod = { name:'Layout kinds', settlementKinds:{ lc04_burh:{ name:'Burh', rank:1 } },
          settlementKindWorlds:{ '1096':{ kinds:['village', 'town', 'city'] } }, settlementLayouts:{} };
        layoutMod.settlementLayouts[layoutId] = layout;
        layoutMessages = FB.mods.validate(layoutMod);
      }
      return {
        kindMessages:kindMessages, thrown:thrown, allFaults:allFaults, worldMessages:worldMessages,
        typeMessages:typeMessages, layoutMessages:layoutMessages, counties:counties,
        pure:snapshot() === before
      };
    });
    const at = 'settlementKinds.lc04_bad';
    const faults = [
      at + '.extra is not recognized.',
      at + '.name must be non-empty text.',
      at + '.rank must be 0, 1 or 2.',
      at + '.founding must list at most 8 rising whole development levels from 1 to 100.',
      at + '.marketWeight must be a number from 0 to 100.',
      at + '.folk must be a non-empty list of career roles.',
      at + '.buildingRoles must be a non-empty list of distinct building roles.',
      at + '.names must name a settlementNames pool whose pre and suf text lists make at least 16 distinct names.',
      at + '.requiresTech must name a technology.',
      at + '.eligible.colour is not recognized.',
      at + '.eligible.eras must be a non-empty list of distinct era ids.',
      at + '.eligible.coastal must be true or false.',
      at + '.promote[0].to must name a settlement kind.',
      at + '.promote[0].dev must be a whole development level from 1 to 100.',
      at + '.decline[0] needs at least one of below, devastated or warDays.',
      at + '.abandon needs at least one of below, devastated or warDays.'
    ];
    expect(result.allFaults).toEqual(faults);
    expect(result.kindMessages).toEqual(['Mod data ' + faults.slice(0, 6).join(' ')]);
    expect(result.thrown).toBe(result.kindMessages[0]);
    expect(result.worldMessages).toEqual(['Mod data ' + [
      'settlementKindWorlds.867.kinds must be a non-empty list of distinct settlement kinds.',
      'settlementKindWorlds.1066.extra is not recognized.',
      'settlementKindWorlds.1066.revisions must be an object keyed by world revision id.',
      'settlementKindWorlds.lc04_world must be an object or null.'
    ].join(' ')]);
    expect(result.typeMessages).toEqual(['Mod data settlementKinds must be an object keyed by id.']);
    expect(result.counties.length).toBe(2);
    expect(result.layoutMessages.length).toBe(1);
    expect(result.layoutMessages[0]).toContain('Bookmark 1096: province ' + result.counties[0] +
      ' settlement 0 has invalid kind lc04_missing.');
    expect(result.layoutMessages[0]).toContain('Bookmark 1096: province ' + result.counties[1] +
      ' settlement 0 has kind lc04_burh, which this world does not use.');
    expect(result.pure).toBe(true);
  });
