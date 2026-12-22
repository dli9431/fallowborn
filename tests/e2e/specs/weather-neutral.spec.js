'use strict';
/* Weather-neutral replay (docs/MODDING.md, Climate zones and season kinds;
   docs/agents/testing.md, speed comparison subject forms).

   tests/e2e/fixtures/weather-neutral/weather-neutral-mod.json is an ordinary
   JSON mod that gives every shipped climate zone no weather and sets
   balance.countyResourceEffectMult to 0, supplyWinterDrainMult back to its
   pre-weather 1.5 and the AI weather hold and route weights to 0. Loaded through the stored-mod import,
   the seeded 867 and 1066 ruler seasons reproduce the fingerprints recorded
   before weather changed the game (the values below are copied from the
   committed record of that code, never read from git). The tool cases run the
   speed comparison driver with synthetic child output only. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'js/place_names.js',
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
  'js/climate.js',
  'js/weather.js',
  'js/county_resources.js',
  'data/map_data.js',
  'data/climate.js',
  'data/county_resources.js',
  'data/events_weather.js',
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
  'data/supply_traditions.js',
  'tests/e2e/fixtures/weather-neutral',
  'tests/e2e/measure/speed-comparison.js',
  'tests/e2e/measure/season-timing.js'
]));
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { comparePairs, extract, parseSubject, run } = require('../measure/speed-comparison');

test.describe.configure({ mode:'parallel' });

const MOD_FILE = path.resolve(__dirname, '..', 'fixtures', 'weather-neutral', 'weather-neutral-mod.json');

/* The ruler seasons recorded from the code before weather (the committed
   record of the shared seeded state at that revision): twelve days across the
   year boundary with the wars and hosts the staging below creates. */
const BEFORE_WEATHER = {
  '867':{
    label:'season', turn:361, date:{ year:868, season:0, day:2 },
    rng:1963192150, uid:88, hosts:5, aiHosts:4, wars:3, armiesFnv:1857858718,
    slices:{
      market:2556747844, armies:2304349584, armyLogistics:3637113241,
      treasuryAccounting:122832441, council:3448930103, realms:47361508,
      player:2871647846, fiscalCrisis:2759407169, chars:2185605022,
      owner:333448592, dev:3846711632
    },
    facts:{
      institution:'council', granted:['bath', 'dorset'], playerWar:['mercia', 'gloucester'],
      aiWars:[['abbasid', 'byzantium', 'caesarea'], ['abyssinia', 'makuria', 'soba']],
      members:[['seneschal', 'd_devon'], ['constable', 'd_kent'], ['treasurer', 'd_sussex'],
        ['almoner', 'pv_bath'], ['chamberlain', 'pv_dorset']]
    },
    passes:[['day', 350], ['day', 351], ['day', 352], ['day', 353], ['day', 354], ['day', 355],
      ['day', 356], ['day', 357], ['day', 358], ['day', 359], ['season', 360], ['day', 361]],
    stateBytes:2505260,
    sha256:'2b028da4cbb34b2ad54bdc00a7ed9d2a9f442d77aa3e603c45fb13f066c7512d'
  },
  '1066':{
    label:'season', turn:361, date:{ year:1067, season:0, day:2 },
    rng:962861898, uid:65, hosts:6, aiHosts:5, wars:4, armiesFnv:3915517787,
    slices:{
      market:2491675629, armies:1484817377, armyLogistics:3720301079,
      treasuryAccounting:1788241966, council:1996966820, realms:3595376203,
      player:599131442, fiscalCrisis:634287013, chars:636451702,
      owner:3793793656, dev:303307329
    },
    facts:{
      institution:'estates', granted:[], playerWar:['brittany_1066', 'rennes'],
      aiWars:[['abyssinia_1066', 'makuria_1066', 'soba'], ['alania_1066', 'cumans_1066', 'atil']],
      estates:true, liege:'france'
    },
    passes:[['day', 350], ['day', 351], ['day', 352], ['day', 353], ['day', 354], ['day', 355],
      ['day', 356], ['day', 357], ['day', 358], ['day', 359], ['season', 360], ['day', 361]],
    stateBytes:2764130,
    sha256:'20bc12dfd116cdbb0a531302ad538a0131177c276473976ae96683c574adb42a'
  }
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
  await openGameWithMods(page, testInfo, [fs.readFileSync(MOD_FILE, 'utf8')]);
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

/* Runs in the page. The same staging as the economy setup season: the wars,
   the institution and the date, then twelve days across the season and year
   boundary. Returns the state record. */
function runRulerSeason(institution) {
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
  return season;
}

function fingerprint(capture) {
  const out = Object.assign({}, capture);
  delete out.state;
  out.stateBytes = Buffer.byteLength(capture.state, 'utf8');
  out.sha256 = crypto.createHash('sha256').update(capture.state).digest('hex');
  return out;
}

for (const season of SEASONS) {
  test(season.id + ' ruler season with the weather-neutral mod reproduces the fingerprints from before weather',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser records the fingerprints.');
      await startRuler(page, testInfo, season);
      expect(await page.evaluate(function () {
        FB.mods.assertReady();
        const b = FBDATA.balance;
        return { mods:FB.mods.count(), mult:b.countyResourceEffectMult, winter:b.supplyWinterDrainMult,
          hold:b.aiWeatherHoldCost, route:b.aiWeatherRouteWeight };
      }), 'the neutral mod is loaded').toEqual({ mods:1, mult:0, winter:1.5, hold:0, route:0 });
      const capture = await page.evaluate(runRulerSeason, season.institution);
      const live = fingerprint(capture);
      await testInfo.attach(season.id + '-neutral-fingerprint', {
        body:JSON.stringify(live, null, 2), contentType:'application/json'
      });
      console.log('WEATHER NEUTRAL FINGERPRINT ' + season.id + ' ' + JSON.stringify(live));
      expect(live.hosts, 'hosts in the field').toBeGreaterThan(0);
      expect(live.aiHosts, 'AI hosts in the field').toBeGreaterThan(0);
      expect(live.wars, 'wars under way').toBeGreaterThan(0);
      expect(live).toEqual(BEFORE_WEATHER[season.id]);

      /* The mod removes the effects, not the counties' resources or seasons:
         no county has weather, no resource moves a market or a host, and the
         resources are still there to show. */
      const neutral = await page.evaluate(function () {
        const s = FB.state;
        const counties = Object.keys(s.owner).filter(function (pid) {
          const pr = FB.world.byId[pid];
          return !!pr && !pr.wasteland;
        }).sort();
        const out = { counties:counties.length, weather:0, day:0, costs:0, lean:0, bonus:0, relief:0,
          withResources:0 };
        counties.forEach(function (pid) {
          if (FB.weatherAt(s, pid) !== null) out.weather++;
          if (FB.dayWeatherAt(s, pid) !== null || FB.snowLiesAt(s, pid) !== null) out.day++;
          if (['marchMult', 'drainMult'].some(function (field) {
            return FB.weatherFactor(s, pid, field) !== 1 ||
              FB.weatherExpectedAt(s, pid, s.date.year, s.date.season, field) !== 1;
          }) || Object.keys(FBDATA.unitClasses).some(function (id) {
            return FB.weatherBattleFactor(s, pid, id) !== 1;
          })) out.costs++;
          if (FB.weatherLeanHarvest(s, pid)) out.lean++;
          if (Object.keys(FB.countyResourceMarketBonus(s, pid)).length) out.bonus++;
          if (FB.countyResourceRiderRelief(s, pid) !== 0) out.relief++;
          if (FB.countyResourcesAt(s, pid).length) out.withResources++;
        });
        return out;
      });
      expect(neutral.counties, 'counties checked').toBeGreaterThan(50);
      expect(neutral.weather, 'counties with weather').toBe(0);
      expect(neutral.day, 'counties with weather of the day or snow on the ground').toBe(0);
      expect(neutral.costs, 'counties whose weather changes a march, supply or a battle').toBe(0);
      expect(neutral.lean, 'counties with a lean harvest').toBe(0);
      expect(neutral.bonus, 'counties whose resources raise a market good').toBe(0);
      expect(neutral.relief, 'counties whose horses ease a host').toBe(0);
      expect(neutral.withResources, 'counties still holding resources').toBeGreaterThan(0);
    });
}

test('without the mod weather and resources act, and the resource effect share scales and is validated',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const counties = Object.keys(s.owner).filter(function (pid) {
        const pr = FB.world.byId[pid];
        return !!pr && !pr.wasteland;
      }).sort();
      let weather = 0, sample = null;
      counties.forEach(function (pid) {
        if (FB.weatherAt(s, pid) !== null) weather++;
        if (!sample && Object.keys(FB.countyResourceMarketBonus(s, pid)).length) sample = pid;
      });
      const full = sample ? FB.countyResourceMarketBonus(s, sample) : {};
      const horses = counties.filter(function (pid) { return FB.countyResourceRiderRelief(s, pid) > 0; })[0];
      const fullRelief = horses ? FB.countyResourceRiderRelief(s, horses) : 0;
      const saved = FBDATA.balance.countyResourceEffectMult;
      const scaled = {};
      [0.5, 0].forEach(function (value) {
        FBDATA.balance.countyResourceEffectMult = value;
        scaled[value] = { bonus:sample ? FB.countyResourceMarketBonus(s, sample) : {},
          relief:horses ? FB.countyResourceRiderRelief(s, horses) : 0 };
      });
      FBDATA.balance.countyResourceEffectMult = saved;
      const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
      const faults = {
        high:FB.mods.validate({ name:'Neutral high', balance:{ countyResourceEffectMult:2 } }).length > 0,
        low:FB.mods.validate({ name:'Neutral low', balance:{ countyResourceEffectMult:-0.1 } }).length > 0,
        text:FB.mods.validate({ name:'Neutral text', balance:{ countyResourceEffectMult:'0' } }).length > 0,
        zero:FB.mods.validate({ name:'Neutral zero', balance:{ countyResourceEffectMult:0 } }),
        half:FB.mods.validate({ name:'Neutral half', balance:{ countyResourceEffectMult:0.5 } })
      };
      const pure = before[0] === JSON.stringify(FBDATA) && before[1] === FB.getRngState() &&
        before[2] === FB.getUidCounter();
      return { mult:saved, weather:weather, counties:counties.length, sample:!!sample, full:full,
        horses:!!horses, fullRelief:fullRelief, scaled:scaled, faults:faults, pure:pure };
    });
    expect(result.mult, 'the shipped share').toBe(1);
    expect(result.weather, 'counties with weather').toBeGreaterThan(0);
    expect(result.sample, 'a county whose resources raise a market good').toBe(true);
    expect(result.horses, 'a county whose horses ease a host').toBe(true);
    const goods = Object.keys(result.full);
    expect(goods.length).toBeGreaterThan(0);
    goods.forEach(function (good) {
      expect(result.scaled['0.5'].bonus[good]).toBeCloseTo(result.full[good] / 2, 12);
    });
    expect(result.scaled['0'].bonus).toEqual({});
    expect(result.scaled['0.5'].relief).toBeCloseTo(result.fullRelief / 2, 12);
    expect(result.scaled['0'].relief).toBe(0);
    expect(result.faults.high, 'a share above 1 is rejected').toBe(true);
    expect(result.faults.low, 'a negative share is rejected').toBe(true);
    expect(result.faults.text, 'a share that is not a number is rejected').toBe(true);
    expect(result.faults.zero, 'a share of 0 is accepted').toEqual([]);
    expect(result.faults.half, 'a share of 0.5 is accepted').toEqual([]);
    expect(result.pure, 'validation leaves the catalogue, RNG and UIDs alone').toBe(true);
  });

/* ---- the speed comparison tool: synthetic child output only ---- */

function seasonRows(extra) {
  return [1, 2].map(function (index) {
    const base = {
      index:index, days:45, from:'season ' + index, simulationMs:90 * index, elapsedMs:100 * index,
      to:{ date:'season ' + (index + 1), turn:45 * index, rng:5 + index, uid:2 + index, dead:false,
        characters:10, realms:2, armies:1, activeWars:0, heldCounties:1, directSettlements:1,
        settlementLimit:3 }
    };
    if (extra) {
      base.to = Object.assign({}, base.to, extra.to);
      base.simulationMs = extra.simulationMs * index;
    }
    return base;
  });
}

function seasonFile(subject, commit, mods, extra) {
  const start = { id:subject, code:'MEASURE-seed', status:'ok', pageErrors:[], seasons:seasonRows(extra) };
  if (mods) start.modCount = mods;
  return { gameCommit:commit, browser:'same', cpuProfile:false, starts:[start] };
}

function syntheticSeasonRun(testInfo, name, subjectText, candidateExtra, baselineMods) {
  const baseline = 'a'.repeat(40), candidate = 'b'.repeat(40), driver = 'c'.repeat(40), calls = [];
  const output = testInfo.outputPath('comparison-' + name);
  const report = run({ quiet:true, env:{ SUBJECT:subjectText, REPEATS:'3', SEASONS:'2',
    BASELINE_GAME:path.join(output, 'baseline-game'), CANDIDATE_GAME:path.join(output, 'candidate-game'),
    COMPARISON_OUTPUT:output },
  execute:function (command, args, options) {
    if (command === 'git') return args[1].endsWith('baseline-game') ? baseline : args[1].endsWith('candidate-game') ? candidate : driver;
    const side = options.env.GAME_COMMIT === baseline ? 'baseline' : 'candidate';
    calls.push({ side:side, args:args.slice(1) });
    const only = args[args.indexOf('--only') + 1];
    const modded = args.indexOf('--mod') >= 0;
    const data = seasonFile(only, options.env.GAME_COMMIT,
      modded || (side === 'baseline' && baselineMods) ? 1 : 0, side === 'candidate' ? candidateExtra : null);
    fs.writeFileSync(args[args.indexOf('--out') + 1], JSON.stringify(data));
  } });
  return { report:report, calls:calls, output:output };
}

test('a season subject form parses to its base subject and its fixture, and unknown forms are refused',
  function () {
    const form = parseSubject('476:peroz_sasanian_476@weather-neutral');
    expect(form.base).toBe('476:peroz_sasanian_476');
    expect(form.form).toBe('weather-neutral');
    expect(form.mod).toBe(MOD_FILE);
    const mod = JSON.parse(fs.readFileSync(form.mod, 'utf8'));
    expect(Object.keys(mod).sort()).toEqual(['balance', 'climateZones', 'name']);
    expect(mod.balance).toEqual({ countyResourceEffectMult:0, supplyWinterDrainMult:1.5,
      aiWeatherHoldCost:0, aiWeatherRouteWeight:0 });
    expect(Object.keys(mod.climateZones).sort()).toEqual(
      ['arid', 'continental', 'mediterranean', 'northern_temperate', 'southern_temperate', 'steppe']);
    Object.keys(mod.climateZones).forEach(function (id) {
      expect(Object.keys(mod.climateZones[id]).sort(), id).toEqual(['name', 'seasons']);
    });
    expect(parseSubject('867:farmer')).toEqual({ subject:'867:farmer', base:'867:farmer', form:null, mod:null });
    expect(parseSubject('content').mod).toBe(null);
    expect(function () { parseSubject('867:farmer@nothing'); }).toThrow('Unknown subject form');
    expect(function () { parseSubject('content@weather-neutral'); }).toThrow('Unknown subject form');
    expect(function () { parseSubject('@weather-neutral'); }).toThrow('Unknown subject form');
    expect(function () { extract(seasonFile('867:farmer', 'x', 1), '867:farmer', 2, 0); })
      .toThrow('Unexpected mod count');
    expect(Object.keys(extract(seasonFile('867:farmer', 'x', 1), '867:farmer', 2, 1))).toHaveLength(4);
  });

test('the weather-neutral form loads the mod in the candidate only and pairs matching seasons',
  function ({}, testInfo) {
    const result = syntheticSeasonRun(testInfo, 'neutral', '867:farmer@weather-neutral', null, false);
    expect(result.report.error).toBeUndefined();
    expect(result.report.valid).toBe(true);
    expect(result.report.unmatched).toEqual([]);
    expect(result.calls).toHaveLength(6);
    result.calls.forEach(function (call) {
      expect(call.args[call.args.indexOf('--only') + 1], 'the base subject').toBe('867:farmer');
      if (call.side === 'candidate') {
        expect(call.args[call.args.indexOf('--mod') + 1]).toBe(MOD_FILE);
      } else {
        expect(call.args.indexOf('--mod'), 'the baseline runs unmodded').toBe(-1);
      }
    });
    expect(fs.readFileSync(path.join(result.output, 'summary.txt'), 'utf8')).not.toContain('UNMATCHED');

    const plain = syntheticSeasonRun(testInfo, 'plain', '867:farmer', null, false);
    expect(plain.report.valid).toBe(true);
    expect(plain.calls.every(function (call) { return call.args.indexOf('--mod') < 0; })).toBe(true);

    const wrong = syntheticSeasonRun(testInfo, 'baseline-modded', '867:farmer@weather-neutral', null, true);
    expect(wrong.report.valid).toBe(false);
    expect(wrong.report.error).toContain('Unexpected mod count');
  });

test('a season pair rejected for its workload is still reported as unmatched cost, never as a result',
  function ({}, testInfo) {
    const result = syntheticSeasonRun(testInfo, 'unmatched', '867:farmer',
      { simulationMs:180, to:{ armies:4, activeWars:2, characters:12, heldCounties:3 } }, false);
    expect(result.report.valid).toBe(false);
    expect(result.report.metrics).toEqual([]);
    expect(result.report.rejected.length).toBeGreaterThan(0);
    const season = result.report.unmatched.filter(function (row) { return row.metric === 'season-1/simulationMs'; })[0];
    expect(season.paired).toBe(false);
    expect(season.pairs).toEqual([1, 2, 3]);
    expect(season.baselineMsPerDay.median).toBeCloseTo(90 / 45, 12);
    expect(season.candidateMsPerDay.median).toBeCloseTo(180 / 45, 12);
    expect(season.baselineWorkload).toEqual({ days:45, armies:1, activeWars:0, characters:10, heldCounties:1 });
    expect(season.candidateWorkload).toEqual({ days:45, armies:4, activeWars:2, characters:12, heldCounties:3 });
    const text = fs.readFileSync(path.join(result.output, 'summary.txt'), 'utf8');
    expect(text).toContain('Valid matched comparison: false');
    expect(text).toContain('UNMATCHED (not a paired result');
    expect(text).toContain('season-1/simulationMs in pairs 1, 2, 3: baseline 2.00 ms per simulated day');
    expect(text).toContain('candidate 4.00 ms per simulated day');
    expect(text).toContain('(45 days; armies 4, wars 2, characters 12, held counties 3)');
    expect(text).toContain('REJECTED:');
  });

test('the matching rule is unchanged: a workload mismatch alone never forms a paired metric',
  function () {
    const sample = function (value, armies) {
      return { value:value, browser:'same', workload:'w' + armies,
        detail:{ days:10, armies:armies, activeWars:1, characters:5, heldCounties:2 } };
    };
    const pairs = [1, 2, 3].map(function () {
      return { baseline:{ cost:sample(100, 1) }, candidate:{ cost:sample(50, 2) } };
    });
    const result = comparePairs(pairs);
    expect(result.valid).toBe(false);
    expect(result.metrics).toEqual([]);
    expect(result.rejected).toHaveLength(3);
    expect(result.unmatched).toHaveLength(1);
    expect(result.unmatched[0].baselineMsPerDay.median).toBe(10);
    expect(result.unmatched[0].candidateMsPerDay.median).toBe(5);
    const missing = comparePairs([1, 2, 3].map(function () {
      return { baseline:{ cost:sample(100, 1) }, candidate:{} };
    }));
    expect(missing.unmatched).toEqual([]);
    const sameWork = comparePairs([1, 2, 3].map(function () {
      return { baseline:{ cost:sample(100, 1) }, candidate:{ cost:sample(50, 1) } };
    }));
    expect(sameWork.valid).toBe(true);
    expect(sameWork.unmatched).toEqual([]);
  });
