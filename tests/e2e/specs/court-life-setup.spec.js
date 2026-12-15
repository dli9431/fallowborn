'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'index.html',
  'js/schema.js',
  'js/intrigue.js',
  'js/justice.js',
  'js/tournaments.js',
  'js/ui_tournaments.js',
  'js/ambitions.js',
  'js/modifiers.js',
  'js/agency.js',
  'js/mods.js',
  'data/intrigue.js',
  'data/tournaments.js',
  'data/ambitions.js',
  'data/plots_west.js',
  'data/plots_east.js',
  'data/plots_south.js',
  'data/gatherings_west.js',
  'data/gatherings_east.js',
  'data/gatherings_south.js',
  'data/ambitions_west.js',
  'data/ambitions_east.js',
  'data/ambitions_south.js',
  'data/circus_factions.js'
]));
const { test, expect } = require('../support/fixture');
const { openTitle, openGame, prepareGameContent } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* The new regional files, each run directly after the file it extends. */
const FILE_RUNS = [
  { after:'data/ambitions.js',
    files:['data/ambitions_west.js', 'data/ambitions_east.js', 'data/ambitions_south.js'] },
  { after:'data/intrigue.js',
    files:['data/plots_west.js', 'data/plots_east.js', 'data/plots_south.js'] },
  { after:'data/tournaments.js',
    files:['data/gatherings_west.js', 'data/gatherings_east.js', 'data/gatherings_south.js',
      'data/circus_factions.js'] }
];
const REGIONS = [['West', 'west'], ['East', 'east'], ['South', 'south']];

/* Labelled engine regions: [file, bar, label]. A region opens with
   '/* <bar> Court life as data: <label> <bar>' and closes with
   '/* <bar> end court life <label> <bar> *\/'. */
const ENGINE_REGIONS = [
  ['js/intrigue.js', '=====', 'plot kinds'],
  ['js/intrigue.js', '=====', 'scheme constants'],
  ['js/justice.js', '=====', 'plot kinds'],
  ['js/tournaments.js', '=====', 'gathering constants'],
  ['js/tournaments.js', '=====', 'gatherings'],
  ['js/ui_tournaments.js', '=====', 'gatherings'],
  ['js/ambitions.js', '=====', 'historical ambitions'],
  ['js/modifiers.js', '=====', 'historical ambitions'],
  ['js/agency.js', '=====', 'AI use'],
  ['js/agency.js', '-----', 'AI plot choice'],
  ['js/agency.js', '-----', 'AI gatherings'],
  ['js/agency.js', '-----', 'AI ambition pursuit'],
  ['js/mods.js', '=====', 'validators'],
  ['js/mods.js', '-----', 'plot kind validators'],
  ['js/mods.js', '-----', 'gathering validators'],
  ['js/mods.js', '-----', 'historical ambition validators'],
  ['data/intrigue.js', '-----', 'scheme constants'],
  ['data/tournaments.js', '-----', 'gathering constants']
];

/* Labelled data blocks in the new files: [file, opening label, closing label]. */
const DATA_BLOCKS = [];
REGIONS.forEach(function (row) {
  const name = row[0], id = row[1];
  DATA_BLOCKS.push(['data/plots_' + id + '.js', name + ' plots', 'end ' + id + ' plots']);
  [['gathering programmes'], ['gathering activities'], ['programme rules'], ['activity rules']].forEach(function (block) {
    DATA_BLOCKS.push(['data/gatherings_' + id + '.js', name + ' ' + block[0], 'end ' + id + ' ' + block[0]]);
  });
  DATA_BLOCKS.push(['data/ambitions_' + id + '.js', name + ' ambitions', 'end ' + id + ' ambitions']);
});
DATA_BLOCKS.push(['data/circus_factions.js', 'gathering factions', 'end gathering factions']);

function blockMarker(label) {
  return '/* ----- Court life as data: ' + label + ' ----- */';
}

/* Today's values of every moved constant, written down independently of the
   data files: the literals js/intrigue.js and js/tournaments.js fixed before. */
const INTRIGUE_TODAY = {
  schemeOdds:{
    baseChance:0.25, actorIntrigue:0.035, targetIntrigue:0.02, standingDivisor:500,
    accompliceBase:0.05, accompliceIntrigue:0.01, accompliceMax:0.10,
    successMin:0.05, successMax:0.90,
    progressBase:2, progressSkillDivisor:3, progressDays:90, sameResidenceProgress:1.25,
    exposureBase:12, compelledExposure:10, exposureMin:0, exposureMax:95,
    paidAccompliceCost:10
  },
  aiAccompliceChance:0.40,
  aiSeasonProgressDays:90,
  captiveEscape:{ base:0.08, captiveIntrigue:0.01, captorIntrigue:0.005, min:0.03, max:0.25 },
  sacredOffense:{ pietyLoss:20, papalSeverity:3 },
  maxAiSchemes:6,
  aiStartsPerYear:2,
  aiPlayerFacingPerYear:1
};
const TOURNAMENT_TODAY = {
  aiHosting:{ chance:0.12, reserveMinimum:500, reserveIncome:4, reserveMargin:500 },
  funding:{ prizeShare:0.5, servicesShare:0.3,
    prizeAccounts:{ headline:0.5, archery:0.125, wrestling:0.125, perform:0.25 } },
  staff:{ wageUnit:4, dailyShare:0.6, days:7 },
  power:{ healthPivot:7, entrantHealth:0.3, characterHealth:0.4, fatigue:0.65,
    gearMax:3, gearBattle:20, gearSponsored:1 },
  odds:{ base:0.5, spread:24, min:0.08, max:0.92, injuryMax:0.6, injuryFatigue:10 },
  fees:{ min:2, max:25, fundingDivisor:500 },
  incidentDays:{ field:0, security:3, preparation:2, result:3, offer:4, celebration:6 }
};

/* Seeded 867 and 1066 state fingerprints of the fork this setup started
   from (87e13087), captured in CI with the same staged passes as below
   before any constant moved. A later content change that alters these
   starts updates them: the declared 867 Wessex and York courts (a5d721e7,
   a7898e86) and 1066 royal courts (ca08c77d, 580b2a16) moved the uid, rng
   and state hashes, and the activation markers (a3bb8314) added their
   bytes to every played state. */
const FORK_FINGERPRINTS = {
  '867':[
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:1835272162, uid:1646,
      stateBytes:2155377, sha256:'522daa8c03d16a247926d9654d6e4c7b3f6939222432e34892db22723b95a8c5' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:3574092963, uid:1698,
      stateBytes:2580465, sha256:'7ee1efe1d837f39851432b9211d4f98380c3f012043a03d7ead88b7ebe322fe9' }
  ],
  '1066':[
    { name:'season', result:'season', turn:90, date:{ year:1066, season:1, day:1 }, rng:2042248353, uid:1718,
      stateBytes:2417468, sha256:'d7284c3501f5ffb6b91e5e3c5a75a6043eb243a6f6bc6e6b92d5930d92905ebf' },
    { name:'year', result:'season', turn:360, date:{ year:1067, season:0, day:1 }, rng:2231327826, uid:1785,
      stateBytes:2862812, sha256:'1c1118b88d03340e7d5f8fc1ee8dbae2e2b1352ff711dc5d6f9262e177fdc3eb' }
  ]
};

function copy(value) { return JSON.parse(JSON.stringify(value)); }

test('every court life file loads after the file it extends, joins its table and keeps its labelled regions',
  async function ({ page }, testInfo) {
    const html = source('index.html');
    const order = [];
    html.replace(/<script src="([^"?]+)"[^>]*><\/script>/g, function (match, src) {
      order.push(src);
      return match;
    });
    function at(file) {
      const first = order.indexOf(file);
      expect(first, file + ' has a script tag').toBeGreaterThanOrEqual(0);
      expect(order.lastIndexOf(file), file + ' loads once').toBe(first);
      return first;
    }
    FILE_RUNS.forEach(function (run) {
      const base = at(run.after);
      run.files.forEach(function (file, i) {
        expect(at(file), file + ' follows ' + run.after + ' directly').toBe(base + 1 + i);
      });
    });
    ENGINE_REGIONS.forEach(function (row) {
      const text = source(row[0]);
      const open = '/* ' + row[1] + ' Court life as data: ' + row[2] + ' ' + row[1];
      const close = '/* ' + row[1] + ' end court life ' + row[2] + ' ' + row[1] + ' */';
      expect(text.split(open).length, row[0] + ' region ' + row[2]).toBe(2);
      expect(text.split(close).length, row[0] + ' region end ' + row[2]).toBe(2);
      expect(text.indexOf(close), row[0] + ' region order ' + row[2]).toBeGreaterThan(text.indexOf(open));
    });
    DATA_BLOCKS.forEach(function (row) {
      const text = source(row[0]);
      const open = blockMarker(row[1]), close = '/* ----- ' + row[2] + ' ----- */';
      expect(text.split(open).length, row[0] + ' block ' + row[1]).toBe(2);
      expect(text.split(close).length, row[0] + ' block end ' + row[1]).toBe(2);
      expect(text.indexOf(close)).toBeGreaterThan(text.indexOf(open));
    });

    await openTitle(page, testInfo);
    const files = {};
    FILE_RUNS.forEach(function (run) {
      run.files.forEach(function (file) { files[file] = source(file); });
    });
    const result = await page.evaluate(function (input) {
      function plain(value) {
        return !!value && Object.prototype.toString.call(value) === '[object Object]';
      }
      function empty(value) { return plain(value) && Object.keys(value).length === 0; }
      function run(text, data) {
        new Function('window', 'FBDATA', text)({ FBDATA:data }, data);
        return data;
      }
      function attempt(text, data) {
        try { run(text, data); return ''; } catch (error) { return String(error && error.message || error); }
      }
      function inject(text, label, rows) {
        const marker = '/* ----- Court life as data: ' + label + ' ----- */';
        if (text.split(marker).length !== 2) throw new Error('Missing block ' + label);
        return text.replace(marker, marker + '\n' + rows);
      }
      const scripts = Array.prototype.map.call(document.querySelectorAll('script[src]'), function (node) {
        return node.getAttribute('src').split('?')[0];
      });
      const out = { loaded:{}, live:{}, plots:{}, gatherings:{}, ambitions:{}, factions:null };
      Object.keys(input.files).forEach(function (file) { out.loaded[file] = scripts.indexOf(file) >= 0; });
      input.regions.forEach(function (row) {
        const name = row[0], id = row[1];
        const plotsFile = input.files['data/plots_' + id + '.js'];
        const gatherFile = input.files['data/gatherings_' + id + '.js'];
        const ambitionFile = input.files['data/ambitions_' + id + '.js'];
        const gathering = FBDATA['gatherings_' + id];
        /* Content cards ship rows into the staging tables; each still has
           its shape, and the gathering tables may add hosting profiles. */
        const gatheringKeys = plain(gathering) ? Object.keys(gathering).join(',') : '';
        out.live[id] = {
          plots:plain(FBDATA['plots_' + id]),
          gatherings:plain(gathering) && gathering.region === name &&
            (gatheringKeys === 'region,programmes,tracks,programmeRules,trackRules' ||
              gatheringKeys === 'region,programmes,tracks,programmeRules,trackRules,hostingProfiles') &&
            ['programmes', 'tracks', 'programmeRules', 'trackRules'].every(function (key) { return plain(gathering[key]); }),
          ambitions:Array.isArray(FBDATA['ambitions_' + id])
        };
        out.shippedAmbitions = out.shippedAmbitions || {};
        out.shippedAmbitions[id] = Array.isArray(FBDATA['ambitions_' + id])
          ? FBDATA['ambitions_' + id].map(function (row) { return row.id; }) : [];

        /* Plots join FBDATA.plots; an existing id stops loading and replaces nothing. */
        const existingPlot = { name:'Existing' };
        const joined = run(inject(plotsFile, name + ' plots', "probe_plot:{ name:'Probe' },"),
          { plots:{ existing_plot:existingPlot } });
        const kept = { name:'Kept' }, refused = { plots:{ existing_plot:kept } };
        out.plots[id] = {
          roots:Object.keys(joined).sort().join(','),
          joined:joined.plots.probe_plot === joined['plots_' + id].probe_plot && joined.plots.existing_plot === existingPlot,
          duplicate:attempt(inject(plotsFile, name + ' plots', "existing_plot:{ name:'Copy' },"), refused),
          kept:refused.plots.existing_plot === kept
        };

        /* Gatherings join four tables, and check all four before joining any. */
        function gatheringTables() {
          return {
            tournaments:{ programmes:{ martial:{ name:'Martial' } }, tracks:{ melee:{ name:'Melee' } } },
            tournamentRules:{ programmes:{ martial:{ contests:['melee'] } }, tracks:{ melee:{ resolution:'team' } } }
          };
        }
        let text = inject(gatherFile, name + ' gathering programmes', "probe_feast:{ name:'Probe feast' },");
        text = inject(text, name + ' gathering activities', "probe_dance:{ name:'Probe dance' },");
        text = inject(text, name + ' programme rules', 'probe_feast:{ contests:[] },');
        text = inject(text, name + ' activity rules', 'probe_dance:{},');
        const together = run(text, gatheringTables()), staged = together['gatherings_' + id];
        let clash = inject(gatherFile, name + ' gathering programmes', "probe_feast:{ name:'Probe feast' },");
        clash = inject(clash, name + ' activity rules', 'melee:{},');
        const atomic = gatheringTables();
        out.gatherings[id] = {
          roots:Object.keys(together).sort().join(','),
          joined:together.tournaments.programmes.probe_feast === staged.programmes.probe_feast &&
            together.tournaments.tracks.probe_dance === staged.tracks.probe_dance &&
            together.tournamentRules.programmes.probe_feast === staged.programmeRules.probe_feast &&
            together.tournamentRules.tracks.probe_dance === staged.trackRules.probe_dance &&
            !!together.tournaments.programmes.martial && !!together.tournamentRules.tracks.melee,
          duplicate:attempt(clash, atomic),
          atomic:Object.keys(atomic.tournaments.programmes).join(',') === 'martial' &&
            atomic.tournamentRules.tracks.melee.resolution === 'team'
        };

        /* Ambitions append in order; an existing id appends nothing. */
        const list = run(inject(ambitionFile, name + ' ambitions', "{ id:'probe_ambition' },"),
          { historicalAmbitions:[{ id:'normandy' }] });
        const unchanged = { historicalAmbitions:[{ id:'normandy' }] };
        out.ambitions[id] = {
          roots:Object.keys(list).sort().join(','),
          ids:list.historicalAmbitions.map(function (row) { return row.id; }).join(','),
          joined:list.historicalAmbitions[1] === list['ambitions_' + id][0],
          duplicate:attempt(inject(ambitionFile, name + ' ambitions', "{ id:'probe_ambition' },\n{ id:'normandy' },"), unchanged),
          repeated:attempt(inject(ambitionFile, name + ' ambitions', "{ id:'probe_ambition' },\n{ id:'probe_ambition' },"),
            { historicalAmbitions:[] }),
          atomic:unchanged.historicalAmbitions.length === 1
        };
      });
      const factionsFile = input.files['data/circus_factions.js'];
      const factions = run(inject(factionsFile, 'gathering factions', "probe_faction:{ name:'Probe' },"), {});
      /* The shipped factions follow the probe at the top of the block. */
      out.factions = {
        live:plain(FBDATA.gatheringFactions),
        roots:Object.keys(run(factionsFile, {})).join(','),
        declared:Object.keys(factions).join(',') + ':' + Object.keys(factions.gatheringFactions).join(',')
      };
      out.shippedFactions = plain(FBDATA.gatheringFactions) ? Object.keys(FBDATA.gatheringFactions) : [];
      return out;
    }, { files:files, regions:REGIONS });

    const loaded = {};
    Object.keys(files).forEach(function (file) { loaded[file] = true; });
    expect(result.loaded).toEqual(loaded);
    REGIONS.forEach(function (row) {
      const name = row[0], id = row[1];
      expect(result.live[id], id + ' staging tables keep their shape').toEqual({ plots:true, gatherings:true, ambitions:true });
      expect(result.plots[id]).toEqual({
        roots:'plots,plots_' + id, joined:true,
        duplicate:'Duplicate ' + name + ' plot: existing_plot', kept:true
      });
      expect(result.gatherings[id]).toEqual({
        roots:'gatherings_' + id + ',tournamentRules,tournaments', joined:true,
        duplicate:'Duplicate ' + name + ' activity rule: melee', atomic:true
      });
      expect(result.ambitions[id]).toEqual({
        roots:'ambitions_' + id + ',historicalAmbitions',
        ids:['normandy', 'probe_ambition'].concat(result.shippedAmbitions[id]).join(','), joined:true,
        duplicate:'Duplicate ' + name + ' ambition: normandy',
        repeated:'Duplicate ' + name + ' ambition: probe_ambition', atomic:true
      });
    });
    expect(result.factions).toEqual({
      live:true, roots:'gatheringFactions',
      declared:'gatheringFactions:' + ['probe_faction'].concat(result.shippedFactions).join(',')
    });
  });

test('every moved constant keeps today’s value and the shared funding split is unchanged',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    const result = await page.evaluate(function (input) {
      const intrigue = {}, rules = {};
      Object.keys(input.intrigue).forEach(function (key) { intrigue[key] = FBDATA.intrigue[key]; });
      Object.keys(input.tournament).forEach(function (key) { rules[key] = FBDATA.tournamentRules[key]; });
      /* The former fixed funding formula, for every scale and a spread of incomes. */
      const funding = [];
      Object.keys(FBDATA.tournaments.scales).forEach(function (scale) {
        const d = FBDATA.tournaments.scales[scale];
        [0, 137, 1000, 4321, 12345, 99999].forEach(function (reference) {
          const total = Math.ceil(Math.max(d.minimum, d.multiplier * Math.max(0, reference)) / 25) * 25;
          const prize = Math.floor(total / 2), services = Math.floor(total * 0.3);
          const prizes = { headline:Math.floor(prize / 2), archery:Math.floor(prize / 8),
            wrestling:Math.floor(prize / 8), perform:Math.floor(prize / 4) };
          const sum = prizes.headline + prizes.archery + prizes.wrestling + prizes.perform;
          const former = { total:total, prizes:prizes, services:services, preparation:total - sum - services };
          funding.push(JSON.stringify(FB.tournaments.funding(scale, reference)) === JSON.stringify(former));
        });
      });
      return {
        intrigue:JSON.parse(JSON.stringify(intrigue)),
        rules:JSON.parse(JSON.stringify(rules)),
        groups:FB.tournaments.constantGroups(),
        poolMaximum:FB.intriguePoolLimitMaximum(),
        intrigueFaults:FB.intrigueConstantFaults(FBDATA.intrigue),
        tournamentFaults:FB.tournaments.validateData(FBDATA.tournaments, FBDATA.tournamentRules),
        funding:funding
      };
    }, { intrigue:INTRIGUE_TODAY, tournament:TOURNAMENT_TODAY });
    expect(result.intrigue).toEqual(INTRIGUE_TODAY);
    expect(result.rules).toEqual(TOURNAMENT_TODAY);
    expect(result.groups).toEqual(Object.keys(TOURNAMENT_TODAY));
    expect(result.poolMaximum).toEqual({ maxAiSchemes:24, aiStartsPerYear:12, aiPlayerFacingPerYear:12 });
    expect(result.intrigueFaults).toEqual([]);
    expect(result.tournamentFaults).toEqual([]);
    expect(result.funding.length).toBeGreaterThan(0);
    expect(result.funding.every(Boolean)).toBe(true);
  });

/* First configuration: a scheme-minded JSON mod. Unnamed fields of each
   group keep today's values, and the shared preview reads the new ones. */
const SCHEME_MOD = {
  name:'Court life scheme constants',
  intrigue:{
    schemeOdds:{ progressDays:45, exposureBase:20 },
    sacredOffense:{ pietyLoss:30 },
    aiStartsPerYear:5
  },
  tournamentRules:{ fees:{ max:40 } }
};

test('a JSON mod overrides scheme constants field by field and the shared preview reads them',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [SCHEME_MOD]);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (today) {
      const s = FB.state, me = s.chars[s.player.charId];
      me.traits = [];
      me.skills.int = 10;
      const home = FB.world.byId[s.player.provinceId];
      const target = FB.makeCharacter(s, {
        name:'Court Life Target', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 30, station:3, traitsN:0
      });
      target.traits = [];
      const option = FB.intrigueTargetOptions(s, FBDATA.plots.assassination).filter(function (row) {
        return row.characterId === target.id;
      })[0];
      const modded = FB.intriguePreview(s, 'assassination', option.context, 'careful');
      const live = FBDATA.intrigue.schemeOdds;
      let base;
      FBDATA.intrigue.schemeOdds = today.schemeOdds;
      try { base = FB.intriguePreview(s, 'assassination', option.context, 'careful'); }
      finally { FBDATA.intrigue.schemeOdds = live; }
      const intrigue = FB.ensureIntrigue(s);
      intrigue.startsThisYear = 4;
      FB.ensureIntrigue(s);
      return {
        schemeOdds:JSON.parse(JSON.stringify(FBDATA.intrigue.schemeOdds)),
        sacredOffense:JSON.parse(JSON.stringify(FBDATA.intrigue.sacredOffense)),
        captiveEscape:JSON.parse(JSON.stringify(FBDATA.intrigue.captiveEscape)),
        aiStartsPerYear:FBDATA.intrigue.aiStartsPerYear,
        fees:JSON.parse(JSON.stringify(FBDATA.tournamentRules.fees)),
        odds:JSON.parse(JSON.stringify(FBDATA.tournamentRules.odds)),
        progress:[base.dailyProgress, modded.dailyProgress],
        exposure:[base.exposure, modded.exposure],
        success:[base.success, modded.success],
        startsThisYear:FB.ensureIntrigue(s).startsThisYear,
        signature:FB.mods.sig()
      };
    }, { schemeOdds:INTRIGUE_TODAY.schemeOdds });
    expect(result.schemeOdds).toEqual(Object.assign(copy(INTRIGUE_TODAY.schemeOdds), { progressDays:45, exposureBase:20 }));
    expect(result.sacredOffense).toEqual({ pietyLoss:30, papalSeverity:3 });
    expect(result.captiveEscape).toEqual(INTRIGUE_TODAY.captiveEscape);
    expect(result.aiStartsPerYear).toBe(5);
    expect(result.fees).toEqual({ min:2, max:40, fundingDivisor:500 });
    expect(result.odds).toEqual(TOURNAMENT_TODAY.odds);
    expect(result.progress[1]).toBeCloseTo(result.progress[0] * 2, 12);
    expect(result.exposure).toEqual([8, 16]);
    expect(result.success[1]).toBe(result.success[0]);
    // The former engine capped yearly AI starts at two; the configured limit is now the cap.
    expect(result.startsThisYear).toBe(4);
    expect(result.signature).toMatch(/^effective-1-/);
  });

/* Second configuration: a gathering-minded JSON mod with a different shape. */
const GATHERING_MOD = {
  name:'Court life gathering constants',
  tournamentRules:{
    funding:{ servicesShare:0.2 },
    odds:{ spread:30, min:0.1 }
  },
  intrigue:{
    captiveEscape:{ base:0.1 },
    aiAccompliceChance:0.25
  }
};

test('a second JSON mod overrides gathering constants field by field and the funding split reads them',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [GATHERING_MOD]);
    const result = await page.evaluate(function () {
      return {
        funding:JSON.parse(JSON.stringify(FBDATA.tournamentRules.funding)),
        odds:JSON.parse(JSON.stringify(FBDATA.tournamentRules.odds)),
        aiHosting:JSON.parse(JSON.stringify(FBDATA.tournamentRules.aiHosting)),
        captiveEscape:JSON.parse(JSON.stringify(FBDATA.intrigue.captiveEscape)),
        schemeOdds:JSON.parse(JSON.stringify(FBDATA.intrigue.schemeOdds)),
        aiAccompliceChance:FBDATA.intrigue.aiAccompliceChance,
        split:FB.tournaments.funding('local', 10000),
        faults:FB.tournaments.validateData(FBDATA.tournaments, FBDATA.tournamentRules)
      };
    });
    expect(result.funding).toEqual(Object.assign(copy(TOURNAMENT_TODAY.funding), { servicesShare:0.2 }));
    expect(result.odds).toEqual(Object.assign(copy(TOURNAMENT_TODAY.odds), { spread:30, min:0.1 }));
    expect(result.aiHosting).toEqual(TOURNAMENT_TODAY.aiHosting);
    expect(result.captiveEscape).toEqual(Object.assign(copy(INTRIGUE_TODAY.captiveEscape), { base:0.1 }));
    expect(result.schemeOdds).toEqual(INTRIGUE_TODAY.schemeOdds);
    expect(result.aiAccompliceChance).toBe(0.25);
    // Today's split of the same 20000 budget gives services 6000 and preparation 4000.
    expect(result.split).toEqual({ total:20000,
      prizes:{ headline:5000, archery:1250, wrestling:1250, perform:2500 }, services:4000, preparation:6000 });
    expect(result.faults).toEqual([]);
  });

test('invalid constant groups reject the whole import without changing any data',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const cases = [
      [{ intrigue:{ schemeOdds:{ successMin:0.95 } } }, 'Invalid data at intrigue.schemeOdds.'],
      [{ intrigue:{ schemeOdds:{ baseChanse:0.3 } } }, 'Invalid data at intrigue.schemeOdds.baseChanse.'],
      [{ intrigue:{ sacredOffense:{ papalSeverity:2.5 } } }, 'Invalid data at intrigue.sacredOffense.papalSeverity.'],
      [{ intrigue:{ captiveEscape:{ min:0.3 } } }, 'Invalid data at intrigue.captiveEscape.'],
      [{ intrigue:{ aiAccompliceChance:1.5 } }, 'Invalid data at intrigue.aiAccompliceChance.'],
      [{ intrigue:{ schemeOdds:'often' } }, 'Invalid data at intrigue.schemeOdds.'],
      [{ intrigue:{ maxAiSchemes:25 } }, 'intrigue.maxAiSchemes must be an integer from 0 to 24.'],
      [{ tournamentRules:{ funding:{ prizeShare:0.8 } } }, 'Invalid data at tournamentRules.funding.'],
      [{ tournamentRules:{ funding:{ prizeAccounts:{ headline:1 } } } }, 'Invalid data at tournamentRules.funding.prizeAccounts.'],
      [{ tournamentRules:{ odds:{ min:0.95 } } }, 'Invalid data at tournamentRules.odds.'],
      [{ tournamentRules:{ incidentDays:{ result:2.5 } } }, 'Invalid data at tournamentRules.incidentDays.result.'],
      [{ tournamentRules:{ staff:{ days:0 } } }, 'Invalid data at tournamentRules.staff.days.'],
      [{ tournamentRules:{ power:{ reach:2 } } }, 'Invalid data at tournamentRules.power.reach.'],
      [{ tournamentRules:{ aiHosting:'often' } }, 'Invalid data at tournamentRules.aiHosting.']
    ];
    const result = await page.evaluate(function (rows) {
      function probe() {
        return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter() +
          '|' + FB.mods.count();
      }
      const before = probe();
      const messages = rows.map(function (row) {
        return FB.mods.validate(Object.assign({ name:'Court life rejection' }, row[0]));
      });
      const valid = FB.mods.validate({ name:'Court life acceptance',
        intrigue:{ schemeOdds:{ successMin:0.1 } }, tournamentRules:{ fees:{ min:0 } } });
      return { messages:messages, valid:valid, pure:probe() === before };
    }, cases);
    result.messages.forEach(function (errors, i) {
      expect(errors.length, JSON.stringify(cases[i][0])).toBe(1);
      expect(errors[0], JSON.stringify(cases[i][0])).toContain(cases[i][1]);
    });
    expect(result.valid).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* A copy of the shipped data with one moved value of each root changed. */
function changedConstantSources() {
  const intrigue = source('data/intrigue.js'), rules = source('data/tournaments.js');
  const odds = 'schemeOdds:{\n    baseChance:0.25,', hosting = 'aiHosting:{ chance:0.12,';
  expect(intrigue.split(odds).length).toBe(2);
  expect(rules.split(hosting).length).toBe(2);
  return {
    'data/intrigue.js':intrigue.replace(odds, 'schemeOdds:{\n    baseChance:0.3,'),
    'data/tournaments.js':rules.replace(hosting, 'aiHosting:{ chance:0.2,')
  };
}

async function serveSources(page, sources) {
  for (const file of Object.keys(sources)) {
    await page.route('**/' + file, function (route) {
      return route.fulfill({ contentType:'application/javascript', body:sources[file] });
    });
  }
}

async function reloadGame(page) {
  await page.reload({ waitUntil:'domcontentloaded' });
  await prepareGameContent(page);
  return page.evaluate(function () {
    FB.mods.assertReady();
    return { count:FB.mods.count(), signature:FB.mods.sig(), baseChance:FBDATA.intrigue.schemeOdds.baseChance,
      hosting:FBDATA.tournamentRules.aiHosting.chance };
  });
}

test('an older mod stack keeps its signature whatever the moved constants hold',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [{
      name:'Court life older stack',
      intrigue:{ maxAiSchemes:4 },
      tournamentRules:{ defaultScale:'regional' }
    }]);
    const shipped = await page.evaluate(function () { return FB.mods.sig(); });
    await serveSources(page, changedConstantSources());
    const changed = await reloadGame(page);
    expect(changed.count).toBe(1);
    expect([changed.baseChance, changed.hosting]).toEqual([0.3, 0.2]);
    expect(shipped).toMatch(/^effective-1-/);
    expect(changed.signature).toBe(shipped);
  });

test('a mod stack that authors a moved constant binds the whole group to its signature',
  async function ({ page }, testInfo) {
    const authored = { name:'Court life authored stack',
      intrigue:{ schemeOdds:{ progressDays:60 } }, tournamentRules:{ odds:{ spread:30 } } };
    await openGameWithMods(page, testInfo, [authored]);
    const shipped = await page.evaluate(function () { return FB.mods.sig(); });
    await serveSources(page, changedConstantSources());
    const changed = await reloadGame(page);
    expect(changed.count).toBe(1);
    expect([changed.baseChance, changed.hosting]).toEqual([0.3, 0.2]);
    expect(shipped).toMatch(/^effective-1-/);
    expect(changed.signature).not.toBe(shipped);
  });

/* Seeded starts pass a season boundary and a year boundary, staged directly
   as the daily-phase guard does, and fingerprint the complete state. */
['867', '1066'].forEach(function (bookmark) {
  test('seeded ' + bookmark + ' season and year passes match the fork’s state hashes',
    async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'The fork fingerprints were captured on one browser target.');
      const journey = FRESH_JOURNEYS.filter(function (row) { return row.id === 'fresh-' + bookmark + '-farmer'; })[0];
      /* The recorded values hold with only the data-systems default rows. */
      await openGame(page, testInfo);
      await keepDataSystemDefaults(page);
      await startPreparedParityGame(page, journey);
      expect(await dataSystemContentRows(page), 'the start kept the default rows').toEqual([]);
      const captures = await page.evaluate(function () {
        const G = FB.game, s = FB.state, year = s.date.year;
        G.setPaused(true);
        G.auto.all = true; G.auto.style = 'first';
        FB.ui.closeModal();
        const out = [];
        [
          { name:'season', turn:89, season:0, day:90, year:year },
          { name:'year', turn:359, season:3, day:90, year:year }
        ].forEach(function (stage) {
          s.turn = stage.turn;
          s.date = { year:stage.year, season:stage.season, day:stage.day };
          const result = G.passDay();
          out.push({ name:stage.name, result:result, turn:s.turn, date:s.date,
            state:JSON.stringify(s), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() });
        });
        return out;
      });
      const fingerprints = captures.map(function (capture) {
        const state = capture.state;
        delete capture.state;
        capture.stateBytes = Buffer.byteLength(state, 'utf8');
        capture.sha256 = crypto.createHash('sha256').update(state).digest('hex');
        return capture;
      });
      await testInfo.attach(bookmark + '-fingerprints', {
        body:JSON.stringify(fingerprints, null, 2), contentType:'application/json'
      });
      expect(fingerprints.map(function (f) { return [f.result, f.turn]; }))
        .toEqual([['season', 90], ['season', 360]]);
      expect(fingerprints, JSON.stringify(fingerprints)).toEqual(FORK_FINGERPRINTS[bookmark]);
    });
});
