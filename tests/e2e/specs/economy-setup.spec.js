'use strict';
/* Economy as data: shared setup. The new council and Estates, tax, market and
   supply files load and join their tables; the constants moved into
   FBDATA.balance keep today's values, are read through FB.balanceFor and
   follow a JSON mod and a government form; and seeded 867 and 1066 seasons
   with wars and hosts in the field keep the fingerprints recorded from the
   code before the move. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'index.html',
  'js/balance.js',
  'js/council.js',
  'js/parliament.js',
  'js/actions.js',
  'js/government_revenue.js',
  'js/treasury.js',
  'js/fiscal.js',
  'js/market.js',
  'js/logistics.js',
  'js/armies.js',
  'js/mods.js',
  'data/map_data.js',
  'data/markets.js',
  'data/systems.js',
  'data/institution_rules.js',
  'data/councils_west.js',
  'data/councils_east.js',
  'data/councils_south.js',
  'data/tax_sources.js',
  'data/taxes_west.js',
  'data/taxes_east.js',
  'data/taxes_south.js',
  'data/market_profiles.js',
  'data/supply_traditions.js'
]));
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* The new files in load order: the tables each declares, and the regional
   tables each joins into a shared one. */
const ECONOMY_FILES = [
  { file:'data/institution_rules.js',
    tables:['institutionRules', 'institutionEffects', 'periodCouncils', 'periodAssemblies'], joins:[] },
  { file:'data/councils_west.js', tables:[],
    joins:[['councils_west', 'periodCouncils'], ['assemblies_west', 'periodAssemblies']] },
  { file:'data/councils_east.js', tables:[],
    joins:[['councils_east', 'periodCouncils'], ['assemblies_east', 'periodAssemblies']] },
  { file:'data/councils_south.js', tables:[],
    joins:[['councils_south', 'periodCouncils'], ['assemblies_south', 'periodAssemblies']] },
  { file:'data/tax_sources.js', tables:['taxSources', 'extraordinaryLevies'], joins:[] },
  { file:'data/taxes_west.js', tables:[],
    joins:[['taxes_west', 'taxSources'], ['levies_west', 'extraordinaryLevies']] },
  { file:'data/taxes_east.js', tables:[],
    joins:[['taxes_east', 'taxSources'], ['levies_east', 'extraordinaryLevies']] },
  { file:'data/taxes_south.js', tables:[],
    joins:[['taxes_south', 'taxSources'], ['levies_south', 'extraordinaryLevies']] },
  { file:'data/market_profiles.js',
    tables:['marketTerrainOutput', 'marketDemandProfiles', 'marketShocks'], joins:[] },
  { file:'data/supply_traditions.js', tables:['supplyTraditions', 'supplyDepots'], joins:[] }
];

/* Every moved constant with the value the engine used before the move, by
   the engine file that now reads it through FB.balanceFor. */
const MOVED = {
  'js/council.js':{
    councilAuthorityStart:60, councilAuthorityRest:50, councilAuthorityYearlyFall:2,
    councilAuthorityYearlyRise:1, councilSeatEffectiveAbove:-50, councilSchemerStandingAtMost:-1,
    councilSycophantStandingFrom:20, councilCharterStandingBelow:-5, councilAppointStanding:10,
    councilAppointReplacedStanding:-8, councilAppointAuthority:-2, councilDismissStanding:-15,
    councilDismissAuthority:4, councilFlatterKindStanding:8, councilFlatterColdStanding:-8,
    councilFlatterColdAuthority:2, councilPetGrantStanding:12, councilPetDenyStanding:-8,
    councilSeatDemandYesStanding:5, councilSeatDemandYesAuthority:-1, councilSeatDemandNoStanding:-12,
    councilSeatDemandNoAuthority:2, councilSchemePunishStanding:-10, councilSchemePunishAuthority:3,
    councilSchemeMercyStanding:12, councilSchemeFestStanding:-10, councilCharterSealAuthority:-25,
    councilCharterSealStanding:15, councilDefyHoldAuthority:5, councilDefyHoldStanding:-5,
    councilDefyFailStanding:-25, councilGiftTakeGold:20, councilGiftTakeStanding:5,
    councilGiftWaveStanding:-3, councilFeudSideStanding:10, councilFeudMembers:3,
    councilFeudPeaceStanding:8, councilFeudFailStanding:-6, councilPlotExposeStanding:-10,
    councilPlotExposeAuthority:3, councilPlotMercyStanding:12, councilPlotMercyAuthority:-6,
    councilPlotManufacturePrestige:5, councilPlotFailureStanding:-10, councilPlotFailureAuthority:6,
    councilPlotDiscoveryStanding:-6, councilPlotDiscoveryAuthority:4,
    councilMarketConcessionAuthority:-3, councilMarketConcessionStanding:5,
    councilMarketPrerogativeAuthority:4, councilMarketPrerogativeStanding:8,
    councilTollRefusalAuthority:2, councilTollRefusalStanding:-5,
    councilMusterImposeAuthority:3, councilMusterImposeStanding:6,
    councilMusterConcedeAuthority:-4, councilMusterConcedeStanding:-6,
    councilMusterSupplyAuthority:-1, councilMusterSupplyStanding:2,
    councilDomainPrepareAuthority:-4, councilDomainPrepareStanding:3,
    councilDomainCustomAuthority:-2, councilDomainCustomStanding:1,
    councilDomainRefuseAuthority:4, councilDomainRefuseStanding:-5,
    councilSanctuaryConfirmAuthority:-3, councilSanctuaryConfirmStanding:6,
    councilSanctuaryTaxAuthority:3, councilSanctuaryTaxStanding:-8,
    councilSanctuaryReliefAuthority:-1, councilSanctuaryReliefStanding:4,
    councilWarChestGold:10, councilWarChestAuthority:-6, councilWarChestStanding:-5
  },
  'js/parliament.js':{
    parliamentVoteBase:0.30, parliamentVoteRankByTier:[0, 0, 0, 0.05, 0.12, 0.20],
    parliamentVoteDiplomacyPer:0.02, parliamentVotePrestigeDivisor:1200,
    parliamentVoteStandingDivisor:400, parliamentVoteEvidence:0.15, parliamentVoteMin:0.1,
    parliamentVoteMax:0.85, parliamentMotionDays:90, parliamentScutageAidRise:0.02,
    parliamentAidHikeRebuffStanding:-12, parliamentRedressWonStanding:-5,
    parliamentRedressLostStanding:-8, parliamentTradeRedressStanding:-5,
    parliamentScutagePassStanding:5, parliamentSubsidyPayStanding:12,
    parliamentPlotEvidencePrestige:5, parliamentPlotReliefStanding:-12,
    parliamentPlotFailureStanding:-12
  },
  'js/actions.js':{ castellanyRent:6 },
  'js/treasury.js':{
    hostUpkeepPricedGoods:['materials', 'transport', 'wares', 'luxuries'],
    hostUpkeepBaseBasket:{ materials:0.25, transport:0.2 }
  },
  'js/fiscal.js':{
    fiscalCrisisRevocationCustoms:['vassal_reclaim', 'vassal_refuse'],
    fiscalCrisisRecruitCustoms:['war_mercs', 'ghw_recruit_mercenaries', 'ghw_recruit_knights',
      'ghw_recruit_adventurers']
  },
  'js/market.js':{
    marketTerrainBaseOutput:{
      farmland:{ provisions:1.20, wares:0.34, materials:0.34, transport:0.36, luxuries:0.10 },
      forest:{ provisions:0.76, wares:0.34, materials:1.12, transport:0.68, luxuries:0.07 },
      hills:{ provisions:0.84, wares:0.43, materials:0.83, transport:0.80, luxuries:0.09 },
      mountains:{ provisions:0.54, wares:0.29, materials:0.93, transport:0.79, luxuries:0.07 },
      desert:{ provisions:0.34, wares:0.24, materials:0.34, transport:0.81, luxuries:0.11 },
      steppe:{ provisions:0.74, wares:0.25, materials:0.34, transport:1.22, luxuries:0.05 },
      marsh:{ provisions:0.79, wares:0.30, materials:0.64, transport:0.46, luxuries:0.05 },
      tundra:{ provisions:0.44, wares:0.24, materials:0.74, transport:0.55, luxuries:0.04 }
    },
    marketTerrainFallback:'hills', marketTerrainGoodFallback:0.1,
    marketDemandRatios:{ wares:0.28, materials:0.22, transport:0.18 },
    marketLuxuryDemandBase:0.045, marketLuxuryDemandPerDev:0.006, marketLuxuryDemandCap:0.075,
    marketDemandFallbackRatio:0.1, marketBuildingOutputStep:0.012, marketTradeTechWeight:0.35,
    marketCoastalProvisions:0.08, marketCoastalTransport:0.05, marketDevOutputBase:0.86,
    marketDevOutputStep:0.025, marketWarShockProduction:-0.25, marketWarShockDemand:0.12,
    marketWarShockFlow:-0.35, marketWarShockSeasons:2, marketCrisisRatio:0.25,
    marketPriceSmoothing:0.5
  },
  'js/logistics.js':{
    supplyAITarget:85, supplyPlayerTargetFallback:75, supplyTargetMin:25, supplyTargetMax:100,
    supplyRegionalDepth:2, supplyDuesHolderShare:0.8, supplyDuesSovereignShare:0.2,
    supplyRequisitionBurdenCap:0.35, supplyRequisitionSevereBurden:0.2,
    supplyRequisitionShockSeasons:2, supplyRequisitionLossFactor:40, supplyRequisitionLossCap:2,
    supplyForcedStandingCeiling:-25, supplyResupplySearchLimit:60
  }
};
const DEFAULTS = Object.assign.apply(null, [{}].concat(Object.keys(MOVED).map(function (file) {
  return MOVED[file];
})));
const WHOLE_NUMBER_KEYS = ['councilFeudMembers', 'parliamentMotionDays', 'marketWarShockSeasons',
  'supplyRegionalDepth', 'supplyRequisitionShockSeasons', 'supplyResupplySearchLimit'];

/* Two independent JSON mods. The first rewrites every moved key: numbers
   halve (whole-number keys round), tables halve each value, the priced goods
   drop luxuries, the custom lists reverse and the fallback terrain becomes
   forest. The second names a few keys and leaves the rest at today's
   values. */
function halved(key, value) {
  if (typeof value === 'number') {
    return WHOLE_NUMBER_KEYS.indexOf(key) >= 0 ? Math.max(1, Math.round(value / 2)) : value / 2;
  }
  if (Array.isArray(value)) {
    return typeof value[0] === 'number' ? value.map(function (n) { return n / 2; })
      : key === 'hostUpkeepPricedGoods' ? value.slice(0, -1) : value.slice().reverse();
  }
  if (typeof value === 'string') return 'forest';
  const out = {};
  Object.keys(value).forEach(function (id) { out[id] = halved(id, value[id]); });
  return out;
}
const MOD_CONFIGS = [
  { name:'Economy setup: every key halved', balance:(function () {
    const out = {};
    Object.keys(DEFAULTS).forEach(function (key) { out[key] = halved(key, DEFAULTS[key]); });
    return out;
  })() },
  { name:'Economy setup: a few keys', balance:{
    councilAuthorityStart:40, parliamentVoteRankByTier:[0, 0, 0, 0.1, 0.2, 0.3, 0.4],
    hostUpkeepBaseBasket:{ wares:0.5 }, marketTerrainFallback:'farmland',
    marketDemandRatios:{ wares:0.3 }, supplyAITarget:90, supplyRegionalDepth:0
  } }
];

test('every new economy file loads in order and joins its table',
  async function ({ page }, testInfo) {
    const order = [];
    source('index.html').replace(/<script src="([^"?]+)"[^>]*><\/script>/g, function (match, src) {
      order.push(src);
      return match;
    });
    function at(file) {
      const first = order.indexOf(file);
      expect(first, file + ' has a script tag').toBeGreaterThanOrEqual(0);
      expect(order.lastIndexOf(file), file + ' loads once').toBe(first);
      return first;
    }
    /* The run loads after the tables it extends, as one unbroken block in
       its own order; other data runs may sit between it and the political
       institutions file. */
    const start = at(ECONOMY_FILES[0].file);
    ['data/map_data.js', 'data/markets.js', 'data/systems.js',
      'data/political_institutions.js'].forEach(function (file) {
      expect(start, ECONOMY_FILES[0].file + ' loads after ' + file).toBeGreaterThan(at(file));
    });
    ECONOMY_FILES.forEach(function (row, i) {
      expect(at(row.file), row.file + ' follows the run before it').toBe(start + i);
    });
    expect(at('js/data_check.js')).toBeGreaterThan(start + ECONOMY_FILES.length - 1);

    await openTitle(page, testInfo);
    const loaded = await page.evaluate(function (files) {
      function plain(value) {
        return !!value && Object.prototype.toString.call(value) === '[object Object]';
      }
      const out = {};
      files.forEach(function (row) {
        row.tables.forEach(function (name) {
          out[name] = plain(FBDATA[name]) ? Object.keys(FBDATA[name]).length : 'missing';
        });
        row.joins.forEach(function (pair) {
          out[pair[0]] = plain(FBDATA[pair[0]]) && Object.keys(FBDATA[pair[0]]).every(function (id) {
            return FBDATA[pair[1]][id] === FBDATA[pair[0]][id];
          }) ? Object.keys(FBDATA[pair[0]]).length : 'missing';
        });
      });
      out.institutionAvailability = plain(FBDATA.institutionAvailability)
        ? Object.keys(FBDATA.institutionAvailability).length : 'missing';
      return out;
    }, ECONOMY_FILES);
    /* Content cards ship rows into these tables, so each table has to load
       and each regional table has to join its shared one; the counts are
       whatever ships. */
    const joined = { institutionAvailability:'number' }, kinds = {};
    ECONOMY_FILES.forEach(function (row) {
      row.tables.forEach(function (name) { joined[name] = 'number'; });
      row.joins.forEach(function (pair) { joined[pair[0]] = 'number'; });
    });
    Object.keys(loaded).forEach(function (name) { kinds[name] = typeof loaded[name]; });
    expect(kinds, 'every table loads and every regional table joins: ' + JSON.stringify(loaded))
      .toEqual(joined);
    /* The protected default rows always ship. */
    expect(await page.evaluate(function () {
      return [FBDATA.institutionRules.customary_council, FBDATA.institutionRules.customary_estates,
        FBDATA.taxSources.customary_revenue, FBDATA.marketDemandProfiles.customary_demand,
        FBDATA.supplyTraditions.customary_supply].map(function (row) {
        return !!row && Object.prototype.toString.call(row) === '[object Object]';
      });
    }), 'the protected default rows are present').toEqual([true, true, true, true, true]);

    /* Each regional file run detached: a probe entry joins its shared table
       beside an existing one, and an id the shared table already holds is
       rejected. */
    const rows = [];
    ECONOMY_FILES.forEach(function (row) {
      row.joins.forEach(function (pair) {
        rows.push({ file:row.file, table:pair[0], target:pair[1], targets:row.joins.map(function (p) {
          return p[1];
        }), text:source(row.file) });
      });
    });
    const joins = await page.evaluate(function (input) {
      return input.map(function (row) {
        const anchor = 'FBDATA.' + row.table + ' = {';
        if (row.text.split(anchor).length !== 2) return { table:row.table, anchor:false };
        const text = row.text.split(anchor).join(anchor + ' probe_join_entry:{ probe:true },');
        function run(seed) {
          /* The shipped regional rows also add levy deeds and technology
             reviews, so the detached run carries those tables too. */
          const data = { deeds:[], deedRoutines:{}, techImpactReviews:{ features:{} } };
          row.targets.forEach(function (name) { data[name] = {}; });
          Object.assign(data[row.target], seed);
          new Function('window', 'FBDATA', text)({ FBDATA:data }, data);
          return data;
        }
        const joined = run({ existing_entry:{ kept:true } });
        let duplicate = '';
        try { run({ probe_join_entry:{ earlier:true } }); } catch (error) { duplicate = error.message; }
        return {
          table:row.table, anchor:true,
          joined:joined[row.target].probe_join_entry === joined[row.table].probe_join_entry &&
            joined[row.target].probe_join_entry.probe === true &&
            joined[row.target].existing_entry.kept === true,
          duplicate:/probe_join_entry/.test(duplicate)
        };
      });
    }, rows);
    expect(joins).toEqual(rows.map(function (row) {
      return { table:row.table, anchor:true, joined:true, duplicate:true };
    }));
  });

test('every moved economy constant keeps today’s value and is read through FB.balanceFor',
  async function ({ page }, testInfo) {
    /* The council and Estates now read most of their Standing and authority
       amounts through the motion and agenda effect rows of
       data/institution_rules.js, which name the balance key the engine
       reads; the in-page check below reads every key through
       FB.balanceFor. */
    const effectRows = source('data/institution_rules.js');
    const READ_THROUGH = { 'js/council.js':effectRows, 'js/parliament.js':effectRows };
    Object.keys(MOVED).forEach(function (file) {
      const text = source(file), rows = READ_THROUGH[file] || '';
      Object.keys(MOVED[file]).forEach(function (key) {
        const quoted = '\'' + key + '\'';
        expect(text.indexOf(quoted) >= 0 || rows.indexOf(quoted) >= 0,
          file + ' reads ' + key).toBe(true);
      });
    });
    expect(source('js/market.js').indexOf('TERRAIN_OUTPUT'), 'the engine terrain table is gone').toBe(-1);

    await openTitle(page, testInfo);
    const read = await page.evaluate(function (keys) {
      const out = { table:{}, balanceFor:{}, faults:null };
      keys.forEach(function (key) {
        out.table[key] = FBDATA.balance[key];
        out.balanceFor[key] = FB.balanceFor(null, 'player', key);
      });
      out.faults = [].concat(FB.institutionBalanceFaults(FBDATA.balance),
        FB.revenueBalanceFaults(FBDATA.balance, FBDATA.marketGoods),
        FB.marketProfileBalanceFaults(FBDATA.balance, FBDATA.marketGoods),
        FB.supplyBalanceFaults(FBDATA.balance));
      return out;
    }, Object.keys(DEFAULTS));
    expect(read).toEqual({ table:DEFAULTS, balanceFor:DEFAULTS, faults:[] });
  });

for (const config of MOD_CONFIGS) {
  test('a JSON mod tunes the moved economy keys through FB.balanceFor: ' + config.name,
    async function ({ page }, testInfo) {
      const mod = { name:config.name, balance:config.balance };
      await openGameWithMods(page, testInfo, mod);
      const expected = Object.assign({}, DEFAULTS, config.balance);
      const read = await page.evaluate(function (input) {
        const out = { table:{}, balanceFor:{}, realm:{} };
        input.keys.forEach(function (key) {
          out.table[key] = FBDATA.balance[key];
          out.balanceFor[key] = FB.balanceFor(null, 'player', key);
          out.realm[key] = FB.balanceFor(null, 'economy_probe_realm', key);
        });
        out.modKeys = input.modKeys.filter(function (key) {
          return FB.balanceLayers.active().modKeys.indexOf(key) >= 0;
        });
        out.aiTarget = FB.armyProvisionTarget({ realm:'economy_probe_realm' }, null);
        out.crownAuthority = FB.effectiveCrownAuthority({});
        out.voteRanks = FB.balanceFor(null, 'player', 'parliamentVoteRankByTier').length;
        out.rejected = {
          range:FB.mods.validate({ name:'Bad supply', balance:{ supplyTargetMin:120 } }).length > 0,
          order:FB.mods.validate({ name:'Bad vote', balance:{ parliamentVoteMin:0.95 } }).length > 0,
          goods:FB.mods.validate({ name:'Bad goods', balance:{ hostUpkeepPricedGoods:['economy_no_good'] } }).length > 0,
          terrain:FB.mods.validate({ name:'Bad terrain', balance:{ marketTerrainFallback:'economy_no_terrain' } }).length > 0,
          type:FB.mods.validate({ name:'Bad type', balance:{ castellanyRent:'six' } }).length > 0
        };
        out.accepted = FB.mods.validate({ name:'Good', balance:{ supplyTargetMin:30, castellanyRent:7 } });
        return out;
      }, { keys:Object.keys(DEFAULTS), modKeys:Object.keys(config.balance) });
      expect(read.table).toEqual(expected);
      expect(read.balanceFor).toEqual(expected);
      expect(read.realm).toEqual(expected);
      expect(read.modKeys).toEqual(Object.keys(config.balance));
      expect(read.aiTarget).toBe(Math.min(expected.supplyTargetMax,
        Math.max(expected.supplyTargetMin, expected.supplyAITarget)));
      expect(read.crownAuthority).toBe(expected.councilAuthorityStart);
      expect(read.voteRanks).toBe(expected.parliamentVoteRankByTier.length);
      expect(read.rejected).toEqual({ range:true, order:true, goods:true, terrain:true, type:true });
      expect(read.accepted).toEqual([]);
    });
}

/* Fingerprints recorded from the code before the constants moved into data.
   A seeded season must reproduce every value. */
const PASSES = [['day', 350], ['day', 351], ['day', 352], ['day', 353], ['day', 354], ['day', 355],
  ['day', 356], ['day', 357], ['day', 358], ['day', 359], ['season', 360], ['day', 361]];
function forkSlices(market, armies, armyLogistics, treasuryAccounting, council, realms, player,
  fiscalCrisis, chars, owner, dev) {
  return { market:market, armies:armies, armyLogistics:armyLogistics,
    treasuryAccounting:treasuryAccounting, council:council, realms:realms, player:player,
    fiscalCrisis:fiscalCrisis, chars:chars, owner:owner, dev:dev };
}
const FORK = {
  '867':[
    { label:'season', turn:361, date:{ year:868, season:0, day:2 }, rng:2781691202, uid:1662,
      hosts:7, aiHosts:6, wars:5, armiesFnv:1945246399,
      slices:forkSlices(3226289993, 3731164769, 3637113241, 122832441, 3448930103, 3396850467,
        550559406, 2759407169, 2202203336, 868625020, 3846711632),
      facts:{ institution:'council', granted:['bath', 'dorset'], playerWar:['mercia', 'gloucester'],
        aiWars:[['abbasid', 'byzantium', 'caesarea'], ['abyssinia', 'makuria', 'soba']],
        members:[['seneschal', 'd_devon'], ['constable', 'd_kent'], ['treasurer', 'd_sussex'],
          ['almoner', 'pv_bath'], ['chamberlain', 'pv_dorset']] },
      passes:PASSES, stateBytes:2543823,
      sha256:'7d7a49d0a36738aa649b7e0424fca79110cb18412854bc6c671d721cc511d6ad' },
    { label:'institutions', turn:361, date:{ year:868, season:0, day:2 }, rng:3917480148, uid:1662,
      hosts:7, aiHosts:6, wars:5, armiesFnv:1945246399,
      slices:forkSlices(3226289993, 3731164769, 3637113241, 122832441, 2805146083, 1944948665,
        2200303505, 2759407169, 573306308, 868625020, 3846711632),
      calls:'062e2be369122f5faf10cfcb5def1ae4c16c8ad0debbc874ee15e7447b376f0a', stateBytes:2545391,
      sha256:'2088821af5fe059d0e0f19c9ef6d8ffe0fd94b19503b05f441f2da50e0b7967e' }
  ],
  '1066':[
    { label:'season', turn:361, date:{ year:1067, season:0, day:2 }, rng:254348522, uid:1703,
      hosts:5, aiHosts:4, wars:3, armiesFnv:3037553307,
      slices:forkSlices(547614838, 1810746176, 3720301079, 1788241966, 1996966820, 4012170910,
        3400310430, 634287013, 1118452230, 3793793656, 303307329),
      facts:{ institution:'estates', granted:[], playerWar:['brittany_1066', 'rennes'],
        aiWars:[['abyssinia_1066', 'makuria_1066', 'soba'], ['alania_1066', 'cumans_1066', 'atil']],
        estates:true, liege:'france' },
      passes:PASSES, stateBytes:2769645,
      sha256:'0646ba4c39460b91dfffc49c763f361ece310a272cc7c487742afc87122f0a75' },
    { label:'institutions', turn:361, date:{ year:1067, season:0, day:2 }, rng:3917480148, uid:1703,
      hosts:5, aiHosts:4, wars:3, armiesFnv:3037553307,
      slices:forkSlices(547614838, 1810746176, 3720301079, 1788241966, 1996966820, 49081530,
        1588244435, 634287013, 962501140, 3793793656, 303307329),
      calls:'8441c22b735f38972f3717df3af68ac43276477d4f85b1cf9b24876e0ceacf87', stateBytes:2776560,
      sha256:'11e6365c5418c47f398134949ac3e52b9c6fabc45388983b80e493b1c9489559' }
  ]
};

/* Two real ruler openings: a crowned king who seats a council, and a duke who
   sits in his liege's Estates. Both go to war beside two AI wars. */
const SEASONS = [
  { id:'867', institution:'council', code:'ECONOMY-867-aethelred_wessex_867-winchester-m-Æthelred_I' },
  { id:'1066', institution:'estates', code:'ECONOMY-1066-william_1066-rouen-m-William_the_Bastard' }
];

/* Browser-local automation is not part of a save, so the seasons fix it.
   Events resolve with their first option. */
const AUTOMATION = {
  minor:false, major:false, war:false, all:true, style:'first',
  hosts:'manual', hostResupply:true, buySupplies:true, forceSupplies:false,
  supplyTarget:75, build:false, research:false, researchMode:'cheapest'
};

async function startRuler(page, testInfo, season) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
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

/* Runs in the page. Stages the wars, the institution and the date, passes
   twelve days across the season and year boundary, then exercises every
   council or Estates effect. Each step returns plain facts. */
function runEconomySeason(institution) {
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
  function call(fn) {
    try { return plain(fn()); } catch (error) { return { error:String(error && error.message || error) }; }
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

  /* The window begins on day 80 of the last season, keeping the start's
     offset between turn and date. */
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

  const calls = {};
  calls.taxParts = call(function () { return FB.playerTaxParts(s); });
  calls.fiscal = call(function () { return FB.fiscalCrisisQuote(s); });
  calls.crownAuthority = call(function () { return FB.effectiveCrownAuthority(s); });
  if (institution === 'council') {
    ['council_has_members', 'council_has_schemer', 'council_has_sycophant', 'council_charter_due',
      'council_scheme_ripe', 'council_scheme_watched', 'council_has_unseated',
      'council_market_charter_due', 'council_muster_due', 'council_domain_pressure_due',
      'council_sanctuary_due'].forEach(function (id) {
      calls[id] = call(function () { return FB.fns[id](s); });
    });
    calls.summaryBefore = call(function () { return FB.councilSummary(s); });
    ['council_flatter_kind', 'council_flatter_cold', 'council_pet_grant', 'council_pet_deny',
      'council_seat_demand_yes', 'council_seat_demand_no', 'council_scheme_punish',
      'council_scheme_mercy', 'council_scheme_fest', 'council_gift_take', 'council_gift_wave',
      'council_feud_side', 'council_feud_peace', 'council_feud_fail', 'council_market_concession',
      'council_market_prerogative', 'council_toll_refusal', 'council_muster_impose',
      'council_muster_concede', 'council_muster_supply', 'council_domain_prepare',
      'council_domain_custom', 'council_domain_refuse', 'council_sanctuary_confirm',
      'council_sanctuary_tax', 'council_sanctuary_relief', 'council_war_chest',
      'plot_council_failure', 'plot_council_discovery', 'council_defy_hold',
      'council_charter_seal', 'council_defy_fail'].forEach(function (id) {
      calls[id] = call(function () { return FB.fns[id](s, {}); });
      calls[id + ':authority'] = s.council ? s.council.authority : null;
    });
    calls.yearly = call(function () { FB.councilYearly(s); return s.council && s.council.authority; });
    const seated = FB.councilMembers(s)[0];
    if (seated) {
      calls.dismiss = call(function () { return FB.councilDismiss(s, seated.seat.id); });
      calls.appoint = call(function () { return FB.councilAppoint(s, seated.seat.id, seated.rid); });
    }
    calls.summaryAfter = call(function () { return FB.councilSummary(s); });
  } else {
    calls.voteBefore = call(function () { return FB.parliamentVoteBreakdown(s); });
    calls.redressVote = call(function () { return FB.parliamentVoteBreakdown(s, true); });
    calls.summaryBefore = call(function () { return FB.parliamentSummary(s); });
    calls.candidates = call(function () { return FB.parliamentSessionCandidates(s); });
    ['parliament_redress_possible', 'parliament_aid_can_rise', 'parliament_scutage_possible',
      'parliament_gate_emergency_subsidy', 'parliament_gate_levy_relief'].forEach(function (id) {
      calls[id] = call(function () { return FB.fns[id](s); });
    });
    ['parliament_aid_up', 'parliament_aid_hike_rebuff', 'parliament_redress_lost',
      'parliament_trade_redress', 'parliament_scutage_pass', 'parliament_subsidy_pay',
      'parliament_redress_won', 'parliament_levy_relief_won', 'parliament_aid_up',
      'parliament_aid_up', 'parliament_aid_up', 'parliament_trade_redress',
      'parliament_trade_redress', 'parliament_trade_redress', 'parliament_trade_redress',
      'parliament_trade_redress', 'plot_obligation_failure'].forEach(function (id, i) {
      calls[i + ':' + id] = call(function () { return FB.fns[id](s, {}); });
      calls[i + ':' + id + ':aid'] = call(function () { return FB.parliamentAid(s); });
    });
    calls.yearly = call(function () { FB.parliamentYearly(s); return s.eventQueue.length; });
    calls.voteAfter = call(function () { return FB.parliamentVoteBreakdown(s); });
    calls.summaryAfter = call(function () { return FB.parliamentSummary(s); });
  }
  calls.taxPartsAfter = call(function () { return FB.playerTaxParts(s); });
  const institutions = record('institutions');
  institutions.calls = JSON.stringify(calls);
  return [season, institutions];
}

function fingerprint(capture) {
  const out = Object.assign({}, capture);
  delete out.state;
  out.stateBytes = Buffer.byteLength(capture.state, 'utf8');
  out.sha256 = crypto.createHash('sha256').update(capture.state).digest('hex');
  if (capture.calls !== undefined) {
    out.calls = crypto.createHash('sha256').update(capture.calls).digest('hex');
  }
  return out;
}

for (const season of SEASONS) {
  test(season.id + ' season with wars and hosts in the field keeps its fingerprints',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser records the fingerprints.');
      await startRuler(page, testInfo, season);
      const captures = await page.evaluate(runEconomySeason, season.institution);
      const fingerprints = captures.map(fingerprint);
      await testInfo.attach(season.id + '-economy-fingerprints', {
        body:JSON.stringify(fingerprints, null, 2), contentType:'application/json'
      });
      console.log('ECONOMY FINGERPRINTS ' + season.id + ' ' + JSON.stringify(fingerprints));
      expect(fingerprints[0].hosts, 'hosts in the field').toBeGreaterThan(0);
      expect(fingerprints[0].aiHosts, 'AI hosts in the field').toBeGreaterThan(0);
      expect(fingerprints[0].wars, 'wars under way').toBeGreaterThan(0);
      expect(fingerprints).toEqual(FORK[season.id]);

      /* A government form's balance reaches the moved keys through
         FB.balanceFor for its own realms only, and the council or Estates
         follow it; removing it restores today's reads. */
      const layered = await page.evaluate(function (input) {
        const s = FB.state, forms = FBDATA.governmentForms;
        const keys = Object.keys(input.overrides);
        function formOf(rid) { return FB.political.governmentFormId(s, { kind:'realm', id:rid }); }
        const touched = [formOf('player')];
        if (s.player.liege && touched.indexOf(formOf(s.player.liege)) < 0) touched.push(formOf(s.player.liege));
        const other = Object.keys(s.realms).sort().filter(function (rid) {
          return rid !== 'player' && s.realms[rid].alive && touched.indexOf(formOf(rid)) < 0;
        })[0];
        const kin = Object.keys(s.realms).sort().filter(function (rid) {
          return rid !== 'player' && s.realms[rid].alive && formOf(rid) === touched[0];
        })[0];
        function effectiveSeats() {
          const summary = FB.councilSummary(s);
          return summary ? {
            seated:summary.seats.filter(function (seat) { return !!seat.holderId; }).length,
            effective:summary.seats.filter(function (seat) { return seat.effective; }).length,
            sycophants:summary.sycophantIds.length
          } : null;
        }
        function read() {
          return {
            player:keys.map(function (key) { return FB.balanceFor(s, 'player', key); }),
            other:keys.map(function (key) { return FB.balanceFor(s, other, key); }),
            kinTarget:kin ? FB.armyProvisionTarget({ realm:kin }, s) : null,
            seats:input.institution === 'council' ? effectiveSeats() : null,
            voteBase:input.institution === 'estates' ? FB.parliamentVoteBreakdown(s).base : null
          };
        }
        const before = read();
        const saved = touched.map(function (id) {
          return { id:id, had:Object.prototype.hasOwnProperty.call(forms[id], 'balance'), balance:forms[id].balance };
        });
        let during;
        try {
          touched.forEach(function (id) {
            forms[id].balance = Object.assign({}, forms[id].balance || {}, input.overrides);
          });
          during = read();
        } finally {
          saved.forEach(function (entry) {
            if (entry.had) forms[entry.id].balance = entry.balance;
            else delete forms[entry.id].balance;
          });
        }
        return { other:!!other, kin:!!kin, before:before, during:during, after:read() };
      }, { institution:season.institution, overrides:{ supplyAITarget:40, marketCrisisRatio:0.5,
        castellanyRent:9, councilSeatEffectiveAbove:1000, councilSycophantStandingFrom:-1000,
        parliamentVoteBase:0.5 } });
      const today = [85, 0.25, 6, -50, 20, 0.30];
      expect(layered.other, 'a realm of another government form').toBe(true);
      expect(layered.before.player).toEqual(today);
      expect(layered.during.player).toEqual([40, 0.5, 9, 1000, -1000, 0.5]);
      expect(layered.during.other).toEqual(today);
      expect(layered.after).toEqual(layered.before);
      if (layered.kin) {
        expect(layered.before.kinTarget).toBe(85);
        expect(layered.during.kinTarget).toBe(40);
      }
      if (season.institution === 'council') {
        expect(layered.during.seats.seated, 'officers sit on the council').toBeGreaterThan(0);
        expect(layered.during.seats.effective).toBe(0);
        expect(layered.during.seats.sycophants).toBe(layered.during.seats.seated);
      } else {
        expect(layered.before.voteBase).toBe(0.30);
        expect(layered.during.voteBase).toBe(0.5);
      }
    });
}
