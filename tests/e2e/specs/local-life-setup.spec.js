'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/map_data.js',
  'data/modifiers.js',
  'data/modifiers_conditional.js',
  'data/fx_keys.js',
  'data/settlement_kinds.js',
  'data/local_folk.js',
  'data/local_folk_west.js',
  'data/local_folk_east.js',
  'data/local_folk_south.js',
  'data/economy.js',
  'js/balance.js',
  'js/modifiers.js',
  'js/localfolk.js',
  'js/market.js',
  'js/mods.js',
  'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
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

/* The new data files, each after the data it extends and before the data
   load check, with the tables it declares and the labelled blocks it holds. */
const DATA_FILES = [
  { file:'data/settlement_kinds.js', after:'data/settlements_real.js', tables:['settlementKinds'],
    blocks:['default kinds', 'period kinds'] },
  { file:'data/modifiers_conditional.js', after:'data/modifiers.js', tables:['modifiers_conditional'],
    blocks:['conditional modifier contract rows', 'conditional modifier content'] },
  { file:'data/fx_keys.js', after:'data/modifiers_conditional.js', tables:['fxKeys'],
    blocks:['registered effect keys'] },
  { file:'data/local_folk.js', after:'data/events_settlements.js',
    tables:['localFolkProfiles', 'localFolkVenues'], blocks:['default profile', 'default venues'] },
  { file:'data/local_folk_west.js', after:'data/local_folk.js',
    tables:['localFolkProfiles_west', 'localFolkVenues_west'], blocks:['West profiles', 'West venues'] },
  { file:'data/local_folk_east.js', after:'data/local_folk_west.js',
    tables:['localFolkProfiles_east', 'localFolkVenues_east'], blocks:['East profiles', 'East venues'] },
  { file:'data/local_folk_south.js', after:'data/local_folk_east.js',
    tables:['localFolkProfiles_south', 'localFolkVenues_south'], blocks:['South profiles', 'South venues'] }
];
/* Staging tables and the shared table each joins. */
const JOINS = [
  ['modifiers_conditional', 'modifiers'],
  ['localFolkProfiles_west', 'localFolkProfiles'], ['localFolkVenues_west', 'localFolkVenues'],
  ['localFolkProfiles_east', 'localFolkProfiles'], ['localFolkVenues_east', 'localFolkVenues'],
  ['localFolkProfiles_south', 'localFolkProfiles'], ['localFolkVenues_south', 'localFolkVenues']
];
const REGIONAL = [
  { id:'west', file:'data/local_folk_west.js', label:'West' },
  { id:'east', file:'data/local_folk_east.js', label:'East' },
  { id:'south', file:'data/local_folk_south.js', label:'South' }
];

/* Labelled engine regions: the opening label and the closing line. */
const REGIONS = [
  ['js/modifiers.js', '/* ===== Local life: conditional modifiers =====', '/* ===== end conditional modifiers ===== */'],
  ['js/localfolk.js', '/* ===== Local life: local folk profiles =====', '/* ===== end local folk profiles ===== */'],
  ['js/market.js', '/* ===== Local life: settlement market weight =====', '/* ===== end settlement market weight ===== */'],
  ['js/balance.js', '/* ===== Local life as data: balance key checks =====',
    '/* ===== end local life balance key checks ===== */'],
  ['js/mods.js', '/* ===== Local life as data: validators =====', '/* ===== end local life validators ===== */'],
  ['js/mods.js', '/* ===== Local life: conditional modifier and effect key validator ===== */',
    '/* ===== end conditional modifier and effect key validator ===== */'],
  ['js/mods.js', '/* ===== Local life: local folk profile and venue validator ===== */',
    '/* ===== end local folk profile and venue validator ===== */'],
  ['js/mods.js', '/* ===== Local life: settlement kind validator ===== */',
    '/* ===== end settlement kind validator ===== */']
];

/* The moved constants and the values the engine held before the move. */
const MOVED = {
  countySupportYearlyRetention:0.85,
  localFolkHouseholds:3,
  localFolkFamilyHouseholds:2,
  localFolkSettlementSlots:3,
  localFolkHouseholdAges:{ head:[24, 50], spouseOffset:[-6, 5], spouse:[20, 48], childMax:15, parentAtBirth:17,
    sibling:[18, 48] },
  localFolkHouseholdSizes:{ children:[1, 2], siblings:[1, 2] },
  localFolkAdultAge:16,
  localFolkProfessionPools:{ village:['labor', 'labor', 'craft'], town:['craft', 'trading', 'labor'],
    city:['trading', 'craft', 'learned'] },
  localFolkUnfreeLabourChance:0.6,
  localFolkTraderStationChance:{ city:0.25 },
  localFolkActivityCooldownDays:30,
  settlementMarketWeights:{ city:1.6, town:1.25, castle:0.9 },
  settlementMarketWeightDefault:0.55
};

/* A real JSON mod overriding every moved constant. */
const LOCAL_LIFE_MOD = {
  name:'Local life balance probe',
  balance:{
    countySupportYearlyRetention:0.5,
    localFolkHouseholds:4,
    localFolkFamilyHouseholds:1,
    localFolkSettlementSlots:1,
    localFolkHouseholdAges:{ head:[30, 30], spouseOffset:[2, 2], spouse:[20, 48], childMax:5, parentAtBirth:17,
      sibling:[25, 25] },
    localFolkHouseholdSizes:{ children:[2, 2], siblings:[2, 2] },
    localFolkAdultAge:14,
    localFolkProfessionPools:{ village:['labor'], town:['trading'], city:['trading'] },
    localFolkUnfreeLabourChance:1,
    localFolkTraderStationChance:{ town:1, city:1 },
    localFolkActivityCooldownDays:45,
    settlementMarketWeights:{ city:2, town:1.5, monastery:0.75 },
    settlementMarketWeightDefault:0.25
  }
};

/* The fork's runtime files, rebuilt from the current ones by reverting this
   change: each { cut:[first, last] } removes an added block, first and last
   included, and each [current, fork] pair restores a literal. Every anchor
   must occur exactly once. The new data files are served empty. */
const FORK_REVERTS = {
  'data/map_data.js':[
    { cut:['  /* Local life as data (docs/MODDING.md). Yearly county support',
      'settlementMarketWeightDefault: 0.55, // market stock each settlement adds by kind\n'] }
  ],
  'js/modifiers.js':[
    { cut:['  /* Each New Year every county keeps balance countySupportYearlyRetention',
      'of its base support, rounded toward zero. */\n'] },
    ['    const retention = FBDATA.balance.countySupportYearlyRetention;\n' +
      '    for (const pid in state.countySupport) state.countySupport[pid] = Math.sign(state.countySupport[pid]) * ' +
      'Math.floor(Math.abs(state.countySupport[pid]) * retention);',
    '    for (const pid in state.countySupport) state.countySupport[pid] = Math.sign(state.countySupport[pid]) * ' +
      'Math.floor(Math.abs(state.countySupport[pid]) * 0.85);'],
    { cut:['  /* ===== Local life: conditional modifiers =====', '/* ===== end conditional modifiers ===== */\n\n'] }
  ],
  'js/market.js':[
    { cut:['  /* ===== Local life: settlement market weight =====',
      '/* ===== end settlement market weight ===== */\n\n'] },
    ['      settlementWeight += settlementMarketWeight(sites[i].kind);',
      "      settlementWeight += sites[i].kind === 'city' ? 1.6 :\n" +
      "        sites[i].kind === 'town' ? 1.25 :\n" +
      "        sites[i].kind === 'castle' ? 0.9 : 0.55;"]
  ],
  'js/localfolk.js':[
    ["  'use strict';\n\n  const VENUES",
      "  'use strict';\n\n  const HOUSEHOLD_TARGET = 3;\n  const ACTIVITY_COOLDOWN = 30;\n  const VENUES"],
    { cut:['  /* ===== Local life: local folk profiles =====', '/* ===== end local folk profiles ===== */\n\n'] },
    ['  /* Local households follow the default career of each role in the pool,\n' +
      '     in turn; a settlement kind without a pool uses the village pool. */',
    '  /* Local households follow the default career of each role in the pool. */'],
    ['    const pools = folkTables().localFolkProfessionPools;\n' +
      '    const pool = own(pools, kind) ? pools[kind] : pools.village;',
    '    const pools = {\n' +
      "      village:['labor', 'labor', 'craft'],\n" +
      "      town:['craft', 'trading', 'labor'],\n" +
      "      city:['trading', 'craft', 'learned']\n" +
      '    };\n' +
      '    const pool = pools[kind] || pools.village;'],
    ['    const tables = folkTables();\n' +
      "    if (FB.professionHasRole(profession, 'labor')) {\n" +
      '      return FB.chance(tables.localFolkUnfreeLabourChance) ? 0 : 1;\n' +
      '    }\n' +
      '    const traders = tables.localFolkTraderStationChance;\n' +
      "    if (FB.professionHasRole(profession, 'trading') && own(traders, kind) &&\n" +
      '        FB.chance(traders[kind])) {',
    "    if (FB.professionHasRole(profession, 'labor')) return FB.chance(0.6) ? 0 : 1;\n" +
      "    if (FB.professionHasRole(profession, 'trading') && kind === 'city' && FB.chance(0.25)) {"],
    ['      FB.ageOf(c, state.date.year) >= folkTables().localFolkAdultAge);',
      '      FB.ageOf(c, state.date.year) >= 16);'],
    ['    const tables = folkTables();\n' +
      '    const ages = tables.localFolkHouseholdAges;\n' +
      '    const sizes = tables.localFolkHouseholdSizes;\n' +
      '    const settlements = FB.settlementsOf(state, pid);\n' +
      '    const settlementIndex = householdIndex % Math.max(1,\n' +
      '      Math.min(tables.localFolkSettlementSlots, settlements.length));',
    '    const settlements = FB.settlementsOf(state, pid);\n' +
      '    const settlementIndex = householdIndex % Math.max(1,\n' +
      '      Math.min(3, settlements.length));'],
    ['      if (householdIndex < tables.localFolkFamilyHouseholds) {\n' +
      '        const fatherAge = FB.ri(ages.head[0], ages.head[1]);\n' +
      '        const motherAge = FB.clamp(fatherAge +\n' +
      '          FB.ri(ages.spouseOffset[0], ages.spouseOffset[1]),\n' +
      '          ages.spouse[0], ages.spouse[1]);',
    '      if (householdIndex < 2) {\n' +
      '        const fatherAge = FB.ri(24, 50);\n' +
      '        const motherAge = FB.clamp(fatherAge + FB.ri(-6, 5), 20, 48);'],
    ['        const childCount = FB.ri(sizes.children[0], sizes.children[1]);\n' +
      '        const oldest = Math.max(0, Math.min(ages.childMax,\n' +
      '          Math.min(fatherAge, motherAge) - ages.parentAtBirth));',
    '        const childCount = FB.ri(1, 2);\n' +
      '        const oldest = Math.max(0, Math.min(15,\n' +
      '          Math.min(fatherAge, motherAge) - 17));'],
    ['        const adultCount = FB.ri(sizes.siblings[0], sizes.siblings[1]);',
      '        const adultCount = FB.ri(1, 2);'],
    ['            born:state.date.year - FB.ri(ages.sibling[0], ages.sibling[1]),',
      '            born:state.date.year - FB.ri(18, 48),'],
    ['    const target = folkTables().localFolkHouseholds;\n' +
      '    while (county.households.length < target) {',
    '    while (county.households.length < HOUSEHOLD_TARGET) {'],
    ['    const adultAge = folkTables().localFolkAdultAge;\n', ''],
    ['              FB.ageOf(c, state.date.year) < adultAge) continue;',
      '              FB.ageOf(c, state.date.year) < 16) continue;'],
    ['    const cooldown = folkTables().localFolkActivityCooldownDays;\n' +
      '    const remaining = lastTurn === null ? 0 : Math.max(0,\n' +
      '      cooldown - (state.turn - lastTurn));',
    '    const remaining = lastTurn === null ? 0 : Math.max(0,\n' +
      '      ACTIVITY_COOLDOWN - (state.turn - lastTurn));'],
    ['      remaining:remaining, cooldown:cooldown,', '      remaining:remaining, cooldown:ACTIVITY_COOLDOWN,']
  ]
};
/* After the reverts no fork file reads a moved key. */
const FORK_ABSENT = {
  'data/map_data.js':['countySupportYearlyRetention', 'localFolk', 'settlementMarketWeight'],
  'js/modifiers.js':['countySupportYearlyRetention', 'Local life'],
  'js/market.js':['settlementMarketWeight', 'Local life'],
  'js/localfolk.js':['folkTables', 'localFolk' + 'Households', 'Local life']
};

function forkSources() {
  const bodies = {};
  Object.keys(FORK_REVERTS).forEach(function (file) {
    let text = source(file);
    FORK_REVERTS[file].forEach(function (revert) {
      if (Array.isArray(revert)) {
        expect(occurrences(text, revert[0]), 'fork anchor in ' + file + ': ' + revert[0]).toBe(1);
        text = text.split(revert[0]).join(revert[1]);
        return;
      }
      const first = revert.cut[0], last = revert.cut[1];
      expect(occurrences(text, first), 'fork block start in ' + file + ': ' + first).toBe(1);
      const begin = text.indexOf(first), end = text.indexOf(last, begin);
      expect(end, 'fork block end in ' + file + ': ' + last).toBeGreaterThan(begin);
      text = text.slice(0, begin) + text.slice(end + last.length);
    });
    FORK_ABSENT[file].forEach(function (needle) {
      expect(occurrences(text, needle), 'fork ' + file + ' still names ' + needle).toBe(0);
    });
    bodies['/' + file] = text;
  });
  DATA_FILES.forEach(function (row) { bodies['/' + row.file] = ''; });
  return bodies;
}

/* Runs in the page after a seeded start: the start, local folk of sample
   counties of each head settlement kind, then one day, the next season
   boundary and the next year boundary, both staged directly. Game work is
   synchronous; the state hashes are taken afterwards. */
async function stageSeededPasses(support) {
  const G = FB.game, s = FB.state, home = s.player.provinceId;
  const start = { turn:s.turn, year:s.date.year, season:s.date.season, day:s.date.day };
  G.setPaused(true);
  G.auto.all = true;
  G.auto.style = 'first';
  const states = [], captures = [];
  function folk(pid) {
    const county = s.localFolk && s.localFolk[pid];
    if (!county) return null;
    return county.households.map(function (household) {
      return { id:household.id, settlement:household.settlement, members:household.memberIds.map(function (id) {
        const c = s.chars[id];
        return c ? [c.id, c.name, c.dyn, c.sex, c.born, c.station, !!c.unfree, c.culture, c.religion,
          c.career && c.career.profession, c.career && c.career.rank, c.localFolk && c.localFolk.role] : null;
      }) };
    });
  }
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
  capture('start');
  const homeFolk = folk(home);
  const ids = Object.keys(FB.world.byId).filter(function (id) { return !FB.world.byId[id].wasteland; }).sort();
  const wanted = ['village', 'town', 'city', 'other'], samples = {};
  for (let i = 0; i < ids.length && Object.keys(samples).length < wanted.length; i++) {
    if (ids[i] === home) continue;
    const sites = FB.settlementsOf(s, ids[i]);
    const kind = sites[0] && sites[0].kind || 'village';
    const key = wanted.indexOf(kind) >= 0 ? kind : 'other';
    if (!samples[key]) samples[key] = ids[i];
  }
  const sampleKinds = Object.keys(samples).sort();
  sampleKinds.forEach(function (kind) { FB.localFolkEnsure(s, samples[kind]); });
  const sampleFolk = {};
  sampleKinds.forEach(function (kind) { sampleFolk[kind] = folk(samples[kind]); });
  capture('folk');
  capture('day', G.passDay());
  const seasonTurn = s.turn + 90 - s.date.day;
  capture('season', pass(seasonTurn, { year:s.date.year, season:s.date.season, day:90 }));
  const supported = ids.slice(0, support.length);
  supported.forEach(function (pid, i) { FB.setCountySupport(s, pid, support[i]); });
  const yearly = FB.countySupportYear;
  let observed = null;
  FB.countySupportYear = function (state) {
    const before = supported.map(function (pid) { return FB.countySupportBase(state, pid); });
    const result = yearly.apply(this, arguments);
    observed = { before:before, after:supported.map(function (pid) { return FB.countySupportBase(state, pid); }) };
    return result;
  };
  const yearTurn = s.turn + 90 * (3 - s.date.season) + 90 - s.date.day;
  const yearDate = { year:s.date.year, season:3, day:90 };
  let yearResult;
  try {
    yearResult = pass(yearTurn, yearDate);
  } finally {
    FB.countySupportYear = yearly;
  }
  capture('year', yearResult);
  const yearFolk = folk(home);

  async function sha(text) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(hash)).map(function (n) { return n.toString(16).padStart(2, '0'); }).join('');
  }
  for (let i = 0; i < states.length; i++) {
    captures[i].bytes = states[i].length;
    captures[i].sha256 = await sha(states[i]);
  }
  return { start:start, seasonTurn:seasonTurn, yearTurn:yearTurn, captures:captures, homeFolk:homeFolk,
    sampleKinds:sampleKinds, sampleFolk:sampleFolk, yearFolk:yearFolk, support:observed };
}

const STAGED_SUPPORT = [37, -23, 55, -81, 12, 100];

async function seededCaptures(browser, testInfo, journey, fork) {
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
    const result = await page.evaluate(stageSeededPasses, STAGED_SUPPORT);
    result.tables = await page.evaluate(function () {
      return ['fxKeys', 'settlementKinds', 'localFolkProfiles', 'localFolkVenues'].filter(function (name) {
        return Object.prototype.hasOwnProperty.call(FBDATA, name);
      });
    });
    expect(guard.faults, (fork ? 'fork' : 'current') + ' browser contract faults').toEqual([]);
    return result;
  } finally {
    await context.close();
  }
}

async function expectForkParity(browser, testInfo, journey) {
  test.skip(!testInfo.project.name.endsWith('-served'), 'Source interception uses the served project.');
  const results = await Promise.all([false, true].map(function (fork) {
    return seededCaptures(browser, testInfo, journey, fork);
  }));
  const current = results[0], fork = results[1];
  // The fork serves none of the new tables; the current build declares them.
  expect(fork.tables).toEqual([]);
  expect(current.tables).toEqual(['fxKeys', 'settlementKinds', 'localFolkProfiles', 'localFolkVenues']);
  delete current.tables;
  delete fork.tables;

  const captured = current.captures;
  expect(captured.map(function (c) { return c.name; })).toEqual(['start', 'folk', 'day', 'season', 'year']);
  expect(captured[2].turn).toBe(current.start.turn + 1);
  expect([captured[3].turn, captured[3].date.day]).toEqual([current.seasonTurn + 1, 1]);
  expect([captured[4].turn, captured[4].date]).toEqual([current.yearTurn + 1,
    { year:captured[3].date.year + 1, season:0, day:1 }]);
  expect(current.homeFolk.length).toBe(3);
  expect(current.sampleKinds).toEqual(expect.arrayContaining(['town', 'village']));
  expect(current.support.before.filter(function (value) { return value !== 0; }).length).toBeGreaterThan(0);
  expect(current.support.after).toEqual(current.support.before.map(function (value) {
    return Math.sign(value) * Math.floor(Math.abs(value) * 0.85);
  }));
  testInfo.annotations.push({ type:'sample counties', description:current.sampleKinds.join(', ') });

  // Readable parts first, then every state hash, RNG and uid position.
  expect(current.homeFolk, 'home county households').toEqual(fork.homeFolk);
  expect(current.sampleFolk, 'sample county households').toEqual(fork.sampleFolk);
  expect(current.support, 'yearly county support').toEqual(fork.support);
  expect(current.yearFolk, 'home county households after the year').toEqual(fork.yearFolk);
  expect(current.captures, 'state hashes').toEqual(fork.captures);
}

test('every new local life file loads in order, declares its table and joins its rows',
  async function ({ page }, testInfo) {
    const html = source('index.html');
    const scripts = [];
    html.replace(/<script src="([^"]+)" defer><\/script>/g, function (match, src) { scripts.push(src); return match; });
    const check = scripts.indexOf('js/data_check.js');
    expect(check).toBeGreaterThan(0);
    DATA_FILES.forEach(function (row) {
      expect(occurrences(html, '<script src="' + row.file + '" defer></script>'), row.file).toBe(1);
      expect(scripts.indexOf(row.file), row.file + ' after ' + row.after).toBeGreaterThan(scripts.indexOf(row.after));
      expect(scripts.indexOf(row.file), row.file + ' before the data load check').toBeLessThan(check);
      const text = source(row.file);
      row.blocks.forEach(function (block) {
        expect(occurrences(text, '/* ----- ' + block + ' ----- */'), row.file + ': ' + block).toBe(1);
        expect(occurrences(text, '/* ----- end ' + block + ' ----- */'), row.file + ': end ' + block).toBe(1);
      });
    });
    REGIONS.forEach(function (region) {
      const text = source(region[0]);
      expect(occurrences(text, region[1]), region[0] + ': ' + region[1]).toBe(1);
      expect(occurrences(text, region[2]), region[0] + ': ' + region[2]).toBe(1);
      expect(text.indexOf(region[1])).toBeLessThan(text.indexOf(region[2]));
    });

    function withRow(text, marker, row) {
      expect(occurrences(text, marker), 'block marker ' + marker).toBe(1);
      return text.split(marker).join(marker + '\n  ' + row);
    }
    const input = {
      declaring:['data/local_folk.js', 'data/fx_keys.js', 'data/settlement_kinds.js'].map(function (file) {
        return { file:file, text:source(file), tables:DATA_FILES.find(function (row) { return row.file === file; }).tables };
      }),
      conditional:withRow(source('data/modifiers_conditional.js'),
        '/* ----- conditional modifier contract rows ----- */',
        "local_life_probe:{ name:'Local life probe', icon:'?', scope:'county', fx:{} },"),
      regions:REGIONAL.map(function (region) {
        let text = withRow(source(region.file), '/* ----- ' + region.label + ' profiles ----- */',
          'probe_profile_' + region.id + ":{ kinds:['village'] },");
        text = withRow(text, '/* ----- ' + region.label + ' venues ----- */',
          'probe_venue_' + region.id + ":{ event:'local_folk_commons' },");
        return { id:region.id, label:region.label, text:text,
          profile:'probe_profile_' + region.id, venue:'probe_venue_' + region.id };
      }),
      tables:DATA_FILES.reduce(function (all, row) { return all.concat(row.tables); }, []),
      joins:JOINS
    };

    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      function plain(value) { return !!value && Object.prototype.toString.call(value) === '[object Object]'; }
      function run(text, data) {
        new Function('window', 'FBDATA', text)({ FBDATA:data }, data);
        return data;
      }
      function thrown(text, data) {
        try { run(text, data); return ''; } catch (error) { return error.message; }
      }
      function table(id) { const out = {}; out[id] = {}; return out; }
      const live = {
        faults:window.FB_DATA_FAULTS,
        tables:input.tables.filter(function (name) { return !plain(FBDATA[name]); }),
        unjoined:input.joins.filter(function (pair) {
          return Object.keys(FBDATA[pair[0]]).some(function (id) { return FBDATA[pair[1]][id] !== FBDATA[pair[0]][id]; });
        })
      };
      const declaring = input.declaring.map(function (row) {
        const data = run(row.text, {});
        return [row.file, row.tables.filter(function (name) { return !plain(data[name]); })];
      });
      const base = { kept_modifier:{ name:'Kept' } };
      const joined = run(input.conditional, { modifiers:base });
      const missing = {};
      const conditional = {
        keys:Object.keys(joined.modifiers).sort(),
        same:joined.modifiers.local_life_probe === joined.modifiers_conditional.local_life_probe,
        duplicate:thrown(input.conditional, { modifiers:table('local_life_probe') }),
        missingBase:thrown(input.conditional, missing),
        createdBase:Object.prototype.hasOwnProperty.call(missing, 'modifiers')
      };
      const regions = input.regions.map(function (region) {
        const data = run(region.text, { localFolkProfiles:{ kept_profile:{} }, localFolkVenues:{} });
        return {
          profiles:Object.keys(data.localFolkProfiles).sort(),
          venues:Object.keys(data.localFolkVenues).sort(),
          same:data.localFolkProfiles[region.profile] === data['localFolkProfiles_' + region.id][region.profile] &&
            data.localFolkVenues[region.venue] === data['localFolkVenues_' + region.id][region.venue],
          duplicateProfile:thrown(region.text, { localFolkProfiles:table(region.profile), localFolkVenues:{} }),
          duplicateVenue:thrown(region.text, { localFolkProfiles:{}, localFolkVenues:table(region.venue) })
        };
      });
      return { live:live, declaring:declaring, conditional:conditional, regions:regions };
    }, input);

    expect(result.live).toEqual({ faults:[], tables:[], unjoined:[] });
    expect(result.declaring).toEqual(input.declaring.map(function (row) { return [row.file, []]; }));
    expect(result.conditional).toEqual({
      keys:['kept_modifier', 'local_life_probe'], same:true,
      duplicate:'Duplicate conditional modifier: local_life_probe', missingBase:'', createdBase:false
    });
    expect(result.regions).toEqual(REGIONAL.map(function (region) {
      return {
        profiles:['kept_profile', 'probe_profile_' + region.id], venues:['probe_venue_' + region.id], same:true,
        duplicateProfile:'Duplicate ' + region.label + ' local folk profile: probe_profile_' + region.id,
        duplicateVenue:'Duplicate ' + region.label + ' local folk venue: probe_venue_' + region.id
      };
    }));
  });

test('the moved local life constants keep their former values and pass their own checks',
  async function ({ page }, testInfo) {
    // The engine no longer holds the moved literals.
    const localfolk = source('js/localfolk.js'), market = source('js/market.js'), modifiers = source('js/modifiers.js');
    ['HOUSEHOLD_TARGET', 'ACTIVITY_COOLDOWN', "['labor', 'labor', 'craft']", 'FB.chance(0.6)', 'FB.chance(0.25)',
      'FB.ri(24, 50)', 'FB.ri(18, 48)', '< 16) continue;'].forEach(function (literal) {
      expect(occurrences(localfolk, literal), 'js/localfolk.js: ' + literal).toBe(0);
    });
    expect(occurrences(market, "=== 'castle' ? 0.9")).toBe(0);
    expect(occurrences(modifiers, '* 0.85)')).toBe(0);

    await openGame(page, testInfo);
    const result = await page.evaluate(function (keys) {
      const values = {};
      keys.forEach(function (key) { values[key] = FBDATA.balance[key]; });
      return {
        values:values,
        problems:FB.balanceLayers.problems(values),
        weights:['city', 'town', 'castle', 'village', 'monastery'].map(FB.settlementMarketWeight)
      };
    }, Object.keys(MOVED));
    expect(result.values).toEqual(MOVED);
    expect(result.problems).toEqual([]);
    expect(result.weights).toEqual([1.6, 1.25, 0.9, 0.55, 0.55]);
  });

test('a JSON mod overrides every moved local life constant', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, [JSON.stringify(LOCAL_LIFE_MOD)]);
  await startPreparedParityGame(page, FARMER_867);
  const result = await page.evaluate(function (keys) {
    const s = FB.state, home = s.player.provinceId, year = s.date.year;
    const values = {};
    keys.forEach(function (key) { values[key] = FBDATA.balance[key]; });
    function headKind(pid) {
      const sites = FB.settlementsOf(s, pid);
      return sites[0] && sites[0].kind || 'village';
    }
    function trades(kind) { return kind === 'town' || kind === 'city'; }
    function folk(pid) {
      return s.localFolk[pid].households.map(function (household) {
        return household.memberIds.map(function (id) {
          const c = s.chars[id];
          return { role:c.localFolk.role, age:year - c.born, sex:c.sex, station:c.station, unfree:!!c.unfree,
            work:FB.professionRole(c.career.profession), rank:c.career.rank, settlement:household.settlement };
        });
      });
    }
    // A second county whose head trades when the home county's does not, or the reverse.
    const ids = Object.keys(FB.world.byId).filter(function (id) {
      return id !== home && !FB.world.byId[id].wasteland;
    }).sort();
    const homeKind = headKind(home);
    const other = ids.find(function (id) { return trades(headKind(id)) !== trades(homeKind); });
    FB.localFolkEnsure(s, other);
    const counties = [
      { kind:homeKind, households:folk(home) },
      { kind:headKind(other), households:folk(other) }
    ];

    FB.setCountySupport(s, home, 50);
    FB.setCountySupport(s, other, -33);
    FB.countySupportYear(s);
    const support = [FB.countySupportBase(s, home), FB.countySupportBase(s, other)];

    const resident = s.localFolk[home].households[1].memberIds[0];
    if (!s.player.localActivityTurns) s.player.localActivityTurns = {};
    s.player.localActivityTurns[resident] = s.turn - 10;
    const status = FB.localFolkActivityStatus(s, resident, 'commons');

    const children = s.localFolk[home].households[0].memberIds.map(function (id) { return s.chars[id]; })
      .filter(function (c) { return c.localFolk.role === 'child'; });
    children[0].born = year - 14;
    children[1].born = year - 13;
    FB.localFolkYear(s);
    return {
      values:values, counties:counties, support:support,
      activity:{ cooldown:status.cooldown, remaining:status.remaining },
      promoted:children.map(function (c) { return [c.localFolk.role, c.career.rank, c.career.chosen]; }),
      weights:['city', 'town', 'castle', 'village', 'monastery'].map(FB.settlementMarketWeight)
    };
  }, Object.keys(MOVED));

  expect(result.values).toEqual(LOCAL_LIFE_MOD.balance);
  expect(result.weights).toEqual([2, 1.5, 0.25, 0.25, 0.75]);
  expect(result.support).toEqual([25, -16]);
  expect(result.activity).toEqual({ cooldown:45, remaining:35 });
  expect(result.promoted).toEqual([['adult', 'journeyman', true], ['child', 'unassigned', false]]);
  expect(result.counties.map(function (county) {
    return county.kind === 'town' || county.kind === 'city';
  }).sort()).toEqual([false, true]);
  result.counties.forEach(function (county) {
    const work = county.kind === 'town' || county.kind === 'city' ? 'trading' : 'labor';
    const station = work === 'trading' ? 2 : 0;
    const households = county.households;
    expect(households.length, county.kind).toBe(4);
    const family = households[0];
    expect(family.length, county.kind + ' family').toBe(4);
    expect(family.slice(0, 2).map(function (m) { return [m.role, m.sex, m.age, m.work, m.station, m.unfree, m.rank]; }))
      .toEqual([['adult', 'm', 30, work, station, station === 0, 'journeyman'],
        ['adult', 'f', 32, work, station, station === 0, 'journeyman']]);
    family.slice(2).forEach(function (child) {
      expect(child.role).toBe('child');
      expect(child.age).toBeGreaterThanOrEqual(0);
      expect(child.age).toBeLessThanOrEqual(5);
      expect([child.work, child.station, child.unfree, child.rank]).toEqual(['labor', station, station === 0, 'unassigned']);
    });
    households.slice(1).forEach(function (household) {
      expect(household.map(function (m) { return [m.role, m.age, m.work, m.station, m.unfree, m.rank]; }))
        .toEqual([['sibling', 25, work, station, station === 0, 'journeyman'],
          ['sibling', 25, work, station, station === 0, 'journeyman']]);
    });
    households.forEach(function (household) {
      household.forEach(function (member) { expect(member.settlement).toBe(0); });
    });
  });
});

test('malformed local life balance values are rejected by every layer without changing anything',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      function snapshot() {
        return JSON.stringify(FBDATA) + '|' + FB.getRngState() + '|' + FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const bad = { name:'Malformed local life', balance:{
        countySupportYearlyRetention:1.5,
        localFolkHouseholds:2.5,
        localFolkHouseholdAges:{ head:[50, 24], spouseOffset:[-6, 5], spouse:[20, 48], childMax:15, parentAtBirth:17,
          sibling:[18, 48] },
        localFolkHouseholdSizes:{ children:[1, 2] },
        localFolkProfessionPools:{ town:['craft'] },
        localFolkTraderStationChance:{ City:0.5 },
        settlementMarketWeights:{ city:-1 }
      } };
      const messages = FB.mods.validate(bad);
      let thrown = '';
      try { FB.mods.apply(bad); } catch (error) { thrown = error.message; }
      const single = [
        { name:'Unknown role', balance:{ localFolkProfessionPools:{ village:['labor', 'sorcery'] } } },
        { name:'Wrong type', balance:{ localFolkHouseholdAges:[24, 50] } },
        { name:'Reserved', fxKeys:{} },
        { name:'Reserved', localFolkProfiles:{} },
        { name:'Reserved', localFolkVenues:{} },
        { name:'Reserved', settlementKinds:{} }
      ].map(function (mod) { return FB.mods.validate(mod); });
      return {
        messages:messages, thrown:thrown, single:single,
        era:FB.balanceLayers.validate({ localFolkHouseholds:13 }, 'Era probe'),
        pure:snapshot() === before
      };
    });
    expect(result.messages.length).toBe(1);
    expect(result.thrown).toBe(result.messages[0]);
    [
      'Balance key countySupportYearlyRetention must be a number from 0 to 1.',
      'Balance key localFolkHouseholds must be a whole number from 0 to 12.',
      'Balance key localFolkHouseholdAges.head must be a [fewest, most] pair of whole numbers from 0 to 120.',
      'Balance key localFolkHouseholdSizes must have exactly the fields children, siblings.',
      'Balance key localFolkProfessionPools must map settlement kind ids, village included, to lists of career roles.',
      'Balance key localFolkTraderStationChance must map settlement kind ids to numbers from 0 to 1.',
      'Balance key settlementMarketWeights must map settlement kind ids to numbers from 0 to 100.'
    ].forEach(function (fault) { expect(result.messages[0]).toContain(fault); });
    expect(result.single[0]).toEqual([expect.stringContaining(
      'Balance key localFolkProfessionPools must map settlement kind ids, village included, to lists of career roles.')]);
    expect(result.single[1]).toEqual([expect.stringContaining('localFolkHouseholdAges must keep the type of its default.')]);
    ['fxKeys', 'localFolkProfiles', 'localFolkVenues', 'settlementKinds'].forEach(function (key, i) {
      expect(result.single[i + 2]).toEqual(['Mod data ' + key + ' is not a supported top-level mod key.']);
    });
    expect(result.era).toEqual(['Era probe: Balance key localFolkHouseholds must be a whole number from 0 to 12.']);
    expect(result.pure).toBe(true);
  });

test('seeded 867 start, season and year give the fork state hashes and the same home county households',
  async function ({ browser }, testInfo) {
    await expectForkParity(browser, testInfo, FARMER_867);
  });

test('seeded 1066 start, season and year give the fork state hashes and the same home county households',
  async function ({ browser }, testInfo) {
    await expectForkParity(browser, testInfo, FARMER_1066);
  });
