'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/settlement_kinds.js',
  'data/bookmark_settlement_kinds.js',
  'data/bookmark_manifest.js',
  'data/bookmark_476_gaul_iberia.js',
  'data/bookmark_476_dalmatia_east.js',
  'data/bookmark_476_outer.js',
  'data/bookmark_476_wider.js',
  'data/bookmark_493_world.js',
  'data/bookmark_568_scaffold_a.js',
  'data/bookmark_568_scaffold_b.js',
  'data/bookmark_568_scaffold_c.js',
  'data/bookmark_568_scaffold_d.js',
  'data/bookmark_634_scaffold_a.js',
  'data/bookmark_634_scaffold_b.js',
  'data/bookmark_634_scaffold_c.js',
  'data/bookmark_634_scaffold_d.js',
  'data/bookmark_711.js',
  'data/bookmark_1096_scaffold_a.js',
  'data/bookmark_1096_scaffold_b.js',
  'data/bookmark_1096_scaffold_c.js',
  'data/bookmark_1096_scaffold_d.js',
  'data/bookmark_1241_scaffold_a.js',
  'data/bookmark_1241_scaffold_b.js',
  'data/bookmark_1241_scaffold_c.js',
  'data/bookmark_1241_scaffold_d.js',
  'js/bookmark_sources.js',
  'js/market.js',
  'js/world.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, prepareGameContent } = require('../support/game/navigation');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

const KINDS = ['civitas', 'castrum', 'minster', 'stronghold', 'harbor', 'emporium', 'burh', 'ribat',
  'madina', 'encampment'];
const RELEASED_KINDS = ['village', 'town', 'city'];

/* The sites this content tags, by the worlds that may carry them. */
const LATE = ['476', '493', '568', '634'];
const TAGS = [
  { worlds:LATE, sites:{
    civitas:'rodez_476 andautonia_476 carlisle_493 leicester_493 canterbury_493 carmarthen_493 chichester_493 lincoln_493',
    castrum:'burnum_476 passau_493 chester_493 salisbury_493 qasr_ibrim_493',
    minster:'whithorn_493',
    harbor:'muscat_493 zeila_493 hormuz_outer_476',
    encampment:'atil_493 sarysu_corridor_wider_476'
  } },
  { worlds:['568', '634'], sites:{ minster:'iona_493', burh:'bamburgh_493' } },
  { worlds:['634'], sites:{ emporium:'ipswich_493', madina:'mecca_493' } },
  { worlds:['711'], sites:{
    civitas:'lugo_711 astorga_711 guadalajara_711 sens_711 bourges_711 vienne_711 trier_711 strasbourg_711 augsburg_711',
    castrum:'chester_711 passau_711 dijon_711 carcassonne_711',
    minster:'iona_711 whithorn_711 salzburg_711 st_quentin_711',
    stronghold:'dumbarton_711 derbent_711 bam_711',
    harbor:'boulogne_711 brindisi_711 acre_711 aden_711 muscat_711 sohar_711 debal_711',
    emporium:'ipswich_711 london_711 ribe_711',
    burh:'bamburgh_711 tamworth_711',
    madina:'homs_711 harran_711 raqqa_711 amman_711 qom_711 zaranj_711',
    encampment:'etelkoz_711 bolghar_711'
  } },
  { worlds:['1096', '1241'], sites:{
    minster:'geo_sankt_gallen_2658822 geo_fecamp_3018794 geo_saint_mihiel_2977948 geo_saint_die_des_vosges_2980827 geo_sankt_polten_2766429 geo_saint_andrews_2638864',
    stronghold:'warwick_head bamburgh luxembourg_head geo_alnwick_2657438 geo_chateaudun_3026285 geo_chateau_thierry_3026194 geo_coburg_2939951 geo_marburg_an_der_lahn_2873759 geo_ravensburg_2849802 geo_burghausen_2941279 geo_montemor_o_novo_2265888 geo_hisn_mansur_325330 geo_qal_at_bishah_103369',
    harbor:'geo_saint_malo_2978640 geo_porto_2735943 geo_porto_torres_3170069 geo_berwick_upon_tweed_2655819 geo_bizerte_2472706 oran_head',
    ribat:'geo_sousse_2464915 sale geo_arzew_2506385',
    madina:'homs_head harran_head raqqa_head amman_head qom_head manbij_head'
  } }
];

/* Runs in the page: each listed site's authored kind in the current revision
   of every listed world, from its province rows or its layout. */
function authoredKinds(worlds) {
  return worlds.map(function (id) {
    const world = FB.bookmark(id);
    if (!world) return { id:id, missing:FB.bookmarkRuntimeDiagnostics() };
    const layoutId = world.settlementLayout !== undefined ? world.settlementLayout : world.id;
    const layout = (layoutId && FBDATA.settlementLayouts[layoutId]) || {};
    const sites = {}, used = {};
    world.provinces.forEach(function (province) {
      const list = province.settlements || layout[province.id] || [];
      list.forEach(function (row) {
        sites[row.site] = row.kind;
        used[row.kind] = true;
      });
    });
    return { id:id, sites:sites, used:Object.keys(used).sort(), errors:FB.validateBookmark(world) };
  });
}

/* Every site of the groups that name these worlds is found with its kind in
   one of them, and is nowhere left as another kind. */
function checkGroups(found, ids) {
  const problems = [];
  let checked = 0;
  TAGS.forEach(function (group) {
    const worlds = found.filter(function (world) { return group.worlds.indexOf(world.id) >= 0; });
    if (!worlds.length || !group.worlds.every(function (id) { return ids.indexOf(id) >= 0; })) return;
    Object.keys(group.sites).forEach(function (kind) {
      group.sites[kind].split(' ').forEach(function (site) {
        const present = worlds.filter(function (world) { return world.sites[site] !== undefined; });
        checked++;
        if (!present.length) problems.push(site + ' is in none of ' + group.worlds.join(', '));
        present.forEach(function (world) {
          if (world.sites[site] !== kind) problems.push(site + ' in ' + world.id + ' is ' + world.sites[site] + ', not ' + kind);
        });
      });
    });
  });
  return { problems:problems, checked:checked };
}

async function loadWorlds(page, testInfo, ids) {
  await openGame(page, testInfo);
  await prepareGameContent(page);
  return page.evaluate(authoredKinds, ids);
}

test('the late antique worlds validate with their tagged sites and the released worlds keep three kinds',
  async function ({ page }, testInfo) {
    const found = await loadWorlds(page, testInfo, LATE.concat(['867', '1066']));
    found.forEach(function (world) {
      expect(world.missing, world.id).toBeUndefined();
      expect(world.errors, world.id).toEqual([]);
    });
    const result = checkGroups(found, LATE);
    expect(result.problems).toEqual([]);
    expect(result.checked).toBeGreaterThan(0);
    found.filter(function (world) { return world.id === '867' || world.id === '1066'; }).forEach(function (world) {
      expect(world.used.filter(function (kind) { return RELEASED_KINDS.indexOf(kind) < 0; }), world.id).toEqual([]);
    });

    const rows = await page.evaluate(function (kinds) {
      return {
        faults:FB.settlementKinds.faults(FBDATA),
        rows:kinds.map(function (id) {
          const row = FBDATA.settlementKinds[id];
          return { id:id, rank:row.rank, promote:row.promote, founding:row.founding };
        })
      };
    }, KINDS);
    expect(rows.faults).toEqual([]);
    // A rank 0 kind keeps the village's own steps; a rank 1 kind reaches city where a village reached town.
    rows.rows.forEach(function (row) {
      expect(row.founding, row.id).toEqual([3, 5, 7, 9]);
      if (row.rank === 0) {
        expect(row.promote, row.id).toContainEqual({ slot:0, dev:4, to:'town' });
        expect(row.promote, row.id).toContainEqual({ slot:1, dev:6, to:'town' });
      } else {
        expect(row.rank, row.id).toBe(1);
        expect(row.promote, row.id).toEqual([{ slot:0, dev:4, to:'city' }]);
      }
    });
  });

test('the 711, 1096 and 1241 worlds validate and every period kind is used by a layout',
  async function ({ page }, testInfo) {
    const found = await loadWorlds(page, testInfo, ['711', '1096', '1241']);
    found.forEach(function (world) {
      expect(world.missing, world.id).toBeUndefined();
      expect(world.errors, world.id).toEqual([]);
    });
    const result = checkGroups(found, ['711', '1096', '1241']);
    expect(result.problems).toEqual([]);
    expect(result.checked).toBeGreaterThan(0);
    const used = {};
    found.forEach(function (world) {
      world.used.forEach(function (kind) { used[kind] = true; });
    });
    expect(KINDS.filter(function (kind) { return !used[kind]; })).toEqual([]);
  });

/* Runs in the page after a seeded 711 start. Stages development, devastation,
   war, county culture and county faith on tagged counties and restores each. */
function stage711(sites) {
  const G = FB.game, s = FB.state;
  G.setPaused(true);
  const own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
  const where = {};
  Object.keys(FB.world.sitesByProv).forEach(function (pid) {
    FB.world.sitesByProv[pid].list.forEach(function (row) { where[row.site] = { pid:pid, index:row.index }; });
  });
  function devAt(pid, dev, fn) {
    const had = own(s.dev, pid), saved = s.dev[pid];
    s.dev[pid] = dev;
    try { return fn(); } finally {
      if (had) s.dev[pid] = saved;
      else delete s.dev[pid];
    }
  }
  function kindAt(site, dev) {
    const at = where[site];
    return devAt(at.pid, dev, function () { return FB.settlementsOf(s, at.pid)[at.index].kind; });
  }
  function ladder(site) { return [1, 2, 3, 4, 5, 6, 7].map(function (dev) { return kindAt(site, dev); }); }
  function devastated(site, fn) {
    const market = FB.ensureMarket(s), shocks = market.shocks.slice();
    FB.addMarketShock(s, { id:'lc09_raid', source:'raid_devastation', provinceId:where[site].pid,
      severe:true, remaining:2, production:-0.5 });
    try { return fn(); } finally { market.shocks = shocks; }
  }
  function atWar(site, days, fn) {
    const pid = where[site].pid, wars = s.wars;
    const holder = s.holder && s.holder[pid] || s.owner[pid];
    s.wars = Object.assign({}, wars, { lc09_war:{ id:'lc09_war', attacker:holder, defender:'lc09_enemy',
      startedTurn:s.turn - days, status:'active', occupations:{} } });
    try { return fn(); } finally { s.wars = wars; }
  }
  function identity(site, change, fn) {
    const pid = where[site].pid, counties = s.population.counties;
    const had = own(counties, pid), saved = counties[pid];
    const record = Object.assign({}, saved || {});
    record.identity = Object.assign({ culture:FB.countyCulture(s, pid), religion:FB.countyReligion(s, pid) },
      record.identity || {}, change);
    counties[pid] = record;
    try {
      return { culture:FB.countyCulture(s, pid), faith:FB.countyReligion(s, pid), result:fn() };
    } finally {
      if (had) counties[pid] = saved;
      else delete counties[pid];
    }
  }

  const missing = sites.filter(function (site) { return !where[site]; });
  if (missing.length) return { missing:missing };

  // Services read town and city by id: a tagged site never offers less than the village did.
  const level = function (kind) { return kind === 'city' ? 2 : kind === 'town' ? 1 : 0; };
  const village = function (index, dev) {
    if (index === 0) return dev >= 7 ? 2 : dev >= 4 ? 1 : 0;
    return index === 1 && dev >= 6 ? 1 : 0;
  };
  const worse = [];
  sites.forEach(function (site) {
    const at = where[site];
    for (let dev = 1; dev <= 8; dev++) {
      if (devAt(at.pid, dev, function () { return FB.settlementVisibleCount(s, at.pid); }) <= at.index) continue;
      const kind = kindAt(site, dev);
      if (level(kind) < village(at.index, dev)) worse.push([site, dev, kind]);
    }
  });

  const out = {
    missing:[],
    worse:worse,
    ladders:{
      civitas:ladder('lugo_711'),
      westernCastrum:ladder('dijon_711'),
      englishCastrum:ladder('chester_711'),
      minster:ladder('whithorn_711'),
      stronghold:ladder('dumbarton_711'),
      northernHarbor:ladder('boulogne_711'),
      harbor:ladder('brindisi_711'),
      emporium:ladder('ipswich_711'),
      burh:ladder('bamburgh_711'),
      madina:ladder('homs_711'),
      encampment:ladder('etelkoz_711')
    },
    ranks:['lugo_711', 'dijon_711', 'ipswich_711', 'homs_711', 'etelkoz_711'].map(function (site) {
      return FB.settlementKindRank(kindAt(site, 2));
    })
  };
  out.civitas = {
    devastated:devastated('lugo_711', function () { return [kindAt('lugo_711', 2), kindAt('lugo_711', 4)]; }),
    shortWar:atWar('lugo_711', 359, function () { return kindAt('lugo_711', 2); }),
    longWar:atWar('lugo_711', 360, function () { return kindAt('lugo_711', 2); }),
    east:identity('lugo_711', { culture:'greek' }, function () {
      return devastated('lugo_711', function () { return kindAt('lugo_711', 2); });
    }),
    after:kindAt('lugo_711', 2)
  };
  out.emporium = {
    devastated:devastated('ipswich_711', function () { return kindAt('ipswich_711', 2); }),
    longWar:atWar('ipswich_711', 360, function () { return kindAt('ipswich_711', 2); }),
    grown:devastated('boulogne_711', function () { return kindAt('boulogne_711', 3); }),
    after:kindAt('ipswich_711', 2)
  };
  out.muslimCamp = identity('etelkoz_711', { religion:'umayyad_sunni_711' }, function () {
    return [2, 3, 4].map(function (dev) { return kindAt('etelkoz_711', dev); });
  });

  // A day of the seeded game keeps a promoted site: the kind follows development.
  const lugo = where.lugo_711;
  s.dev[lugo.pid] = 4;
  const turn = s.turn;
  G.auto.all = true;
  G.auto.style = 'first';
  G.passDay();
  out.played = { days:s.turn - turn, kind:FB.settlementsOf(s, lugo.pid)[lugo.index].kind,
    development:FB.settlementDevelopment(s, where.dijon_711.pid) };
  return out;
}

function repeat(entries) {
  return entries.reduce(function (all, entry) {
    for (let i = 0; i < entry[1]; i++) all.push(entry[0]);
    return all;
  }, []);
}

test('a seeded 711 game promotes and declines the period kinds as declared', async function ({ page }, testInfo) {
  await beginBookmark(page, testInfo, '711');
  const sites = TAGS.filter(function (group) { return group.worlds.indexOf('711') >= 0; })
    .reduce(function (all, group) {
      return Object.keys(group.sites).reduce(function (list, kind) {
        return list.concat(group.sites[kind].split(' '));
      }, all);
    }, []);
  const result = await page.evaluate(stage711, sites);
  expect(result.missing).toEqual([]);
  expect(result.worse).toEqual([]);
  // Development 1 to 7.
  expect(result.ladders).toEqual({
    civitas:repeat([['civitas', 3], ['city', 4]]),
    westernCastrum:repeat([['castrum', 3], ['town', 3], ['city', 1]]),
    englishCastrum:repeat([['castrum', 2], ['burh', 1], ['city', 4]]),
    minster:repeat([['minster', 3], ['town', 3], ['city', 1]]),
    stronghold:repeat([['stronghold', 3], ['town', 3], ['city', 1]]),
    northernHarbor:repeat([['harbor', 2], ['emporium', 1], ['city', 4]]),
    harbor:repeat([['harbor', 3], ['town', 3], ['city', 1]]),
    emporium:repeat([['emporium', 3], ['city', 4]]),
    burh:repeat([['burh', 3], ['city', 4]]),
    madina:repeat([['madina', 3], ['city', 4]]),
    encampment:repeat([['encampment', 3], ['town', 3], ['city', 1]])
  });
  expect(result.ranks).toEqual([1, 0, 1, 1, 0]);
  expect(result.civitas).toEqual({
    devastated:['castrum', 'city'],
    shortWar:'civitas',
    longWar:'castrum',
    east:{ culture:'greek', faith:'catholic', result:'civitas' },
    after:'civitas'
  });
  expect(result.emporium).toEqual({ devastated:'harbor', longWar:'harbor', grown:'harbor', after:'emporium' });
  expect(result.muslimCamp.faith).toBe('umayyad_sunni_711');
  expect(result.muslimCamp.result).toEqual(['encampment', 'madina', 'city']);
  expect(result.played.days).toBe(1);
  expect(result.played.kind).toBe('city');
  expect(result.played.development.change).toBeTruthy();
});
