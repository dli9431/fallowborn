'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'js/intrigue.js',
  'js/justice.js',
  'js/agency.js',
  'js/mods.js',
  'js/wars.js',
  'data/intrigue.js',
  'data/technology.js',
  'data/captivity_profiles.js',
  'data/traits.js'
]));
const { test, expect } = require('../support/fixture');
const { installPageGuards } = require('../support/page-contract');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const DEFAULT_PLOTS = ['assassination', 'abduction', 'blackmail', 'fabricated_charge', 'sabotage'];
const BLINDING_TEXT = fs.readFileSync(path.join(__dirname,
  '../fixtures/intrigue-legal-policy/plot-kinds-blinding.json'), 'utf8');
// The blinding mod's own plot rows, kept beside the default rows.
const BLINDING_PLOTS = Object.keys(JSON.parse(BLINDING_TEXT).plots || {});

function measured(plot, success, actor, target, dead, captive, leverage, hearing, offenses, rng) {
  return { plot:plot, success:success, result:success, actor:actor, target:target,
    dead:dead, captive:captive, leverage:leverage, hearingSeverity:hearing,
    offenseSeverity:offenses, sentence:null, rng:rng, uid:1563 };
}
function measuredByPlayer(plot, target, dead, captive, leverage, hearing, offenses, rng) {
  return Object.assign({ player:true },
    measured(plot, true, 'c1543', target, dead, captive, leverage, hearing, offenses, rng));
}

/* Values measured in CI with the engine as it was before plot rows declared
   their own outcomes, severities, limits and AI weights (base 01d7a3ab), by
   these same staged scenarios. The whole-state hash of the plot scenarios is
   compared with the same scenario on the plot data in its older shape
   (olderPlotSources), so changes elsewhere in the saved state do not move
   it; the season and year passes keep the hashes the other court life
   specs share. The 867 Wessex and York courts (a5d721e7, a7898e86) and the
   1066 royal courts (ca08c77d, 580b2a16) are declared, so those realms no
   longer draw the generator's uid slots and child counts: the start uid, the
   player's character id and the 867 and 1066 pass fingerprints moved with
   them, as did Abyssinia's generated kin. a3bb8314's activation markers added their bytes to every played
   state. */
const ABBASID = 'ro_abbasid_g1_ruler', ABYSSINIA = 'ro_abyssinia_g1_ruler';
const TODAY = {
  plots:{
    rows:[
      measured('assassination', true, ABBASID, 'ro_c_shibam_g1_child2', true, false, false, 4, [3], 1660003433),
      measured('abduction', true, ABBASID, 'ro_d_aden_g1_child0', false, true, false, 3, [2], 3299745655),
      measured('blackmail', true, ABBASID, 'ro_c_sirte_g1_consort', false, false, true, 2, [1], 644520581),
      measured('fabricated_charge', true, ABBASID, 'ro_c_sirte_g1_ruler', false, false, true, 3, [2], 2284262803),
      measured('sabotage', true, ABBASID, 'amol', false, false, true, 1, [1], 1460603542),
      measured('assassination', false, ABBASID, 'ro_d_aden_g1_child0', false, true, true, 4, [3, 3], 636944281),
      measured('abduction', false, ABYSSINIA, 'ro_abyssinia_g1_consort', false, false, false, 3, [], 4108252316),
      measured('blackmail', false, ABYSSINIA, 'ro_abyssinia_g1_consort', false, false, false, 2, [], 3284593055),
      measured('fabricated_charge', false, ABBASID, 'ro_c_sirte_g1_ruler', false, false, true, 3, [2, 2], 2460933794),
      measured('sabotage', false, ABBASID, 'amol', false, false, false, 1, [1, 1], 1637274533),
      measuredByPlayer('assassination', 'lf_london_1_0', true, false, false, 4, [], 813615272),
      measuredByPlayer('abduction', 'ro_c_warwick_g1_child1', false, true, false, 3, [2], 4284923307),
      measuredByPlayer('blackmail', 'ro_mercia_g1_consort', false, false, true, 2, [1], 1821521824),
      measuredByPlayer('fabricated_charge', 'ro_d_essex_g1_ruler', false, false, true, 3, [2], 997862563),
      measuredByPlayer('sabotage', 'bath', false, false, true, 1, [1], 174203302)
    ],
    rng:174203302, uid:1563
  },
  ai:{
    started:[
      ['assassination', 'ro_byzantium_g1_ruler', 'ro_byzantium_g1_child1', 'careful', true, false],
      ['assassination', 'ro_chernigov_g1_ruler', 'ro_chernigov_g1_child0', 'forceful', false, false],
      ['assassination', 'ro_croatia_g1_ruler', 'ro_c_sisak_g1_child1', 'careful', false, false],
      ['assassination', 'ro_dublin_g1_ruler', 'ro_dublin_g1_consort', 'forceful', false, false],
      ['assassination', 'ro_asturias_g1_ruler', 'ro_c_santander_g1_child2', 'forceful', true, false],
      ['assassination', 'ro_crete_g1_ruler', 'ro_crete_g1_child2', 'bought', true, false]
    ],
    schemes:0, rng:2490554981, uid:1563
  },
  parity:{
    '867':[
      { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 },
        rng:1835272162, uid:1646, stateBytes:2155377,
        sha256:'522daa8c03d16a247926d9654d6e4c7b3f6939222432e34892db22723b95a8c5' },
      { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 },
        rng:3574092963, uid:1698, stateBytes:2580465,
        sha256:'7ee1efe1d837f39851432b9211d4f98380c3f012043a03d7ead88b7ebe322fe9' }
    ],
    '1066':[
      { name:'season', result:'season', turn:90, date:{ year:1066, season:1, day:1 },
        rng:2042248353, uid:1718, stateBytes:2417468,
        sha256:'d7284c3501f5ffb6b91e5e3c5a75a6043eb243a6f6bc6e6b92d5930d92905ebf' },
      { name:'year', result:'season', turn:360, date:{ year:1067, season:0, day:1 },
        rng:2231327826, uid:1785, stateBytes:2862812,
        sha256:'1c1118b88d03340e7d5f8fc1ee8dbae2e2b1352ff711dc5d6f9262e177fdc3eb' }
    ]
  }
};

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function fingerprint(run) {
  run.stateBytes = Buffer.byteLength(run.state, 'utf8');
  run.sha256 = sha256(run.state);
  delete run.state;
  return run;
}

/* Fixed scenarios: each default plot, aimed by the first independent AI ruler
   (sorted realm ids) at its first target outside the protagonist's household,
   resolved as a success and as a failure, always exposed, followed by a season
   of justice so arrests and sentences run; then each plot by the protagonist.
   Runs inside the page. */
function playDefaultPlots(plotIds) {
  const s = FB.state;
  FB.game.setPaused(true);
  FB.seedRng(20261211);
  function household(id) {
    return id === s.player.charId || !!(FB.isHouseholdCharacter && FB.isHouseholdCharacter(s, id));
  }
  function pick(def) {
    const ids = Object.keys(s.realms).sort();
    for (let i = 0; i < ids.length; i++) {
      const rid = ids[i], realm = s.realms[rid];
      if (rid === 'player' || !realm || !realm.alive || realm.liege) continue;
      const actor = FB.realmRulerCharacterSnapshot(s, rid);
      if (!actor || actor.dead || !s.chars[actor.id] || FB.intrigueCaptivityOf(s, actor.id) ||
          FB.justiceCustodyOf(s, actor.id)) continue;
      const options = FB.intrigueTargetOptions(s, def, actor.id, rid).filter(function (option) {
        return !option.context.characterId || !household(option.context.characterId);
      });
      if (options.length) return { rid:rid, actorId:actor.id, context:options[0].context };
    }
    return null;
  }
  function observe(id, success, actorId, context, result) {
    const target = context.characterId && s.chars[context.characterId];
    const j = s.justice || {};
    return { plot:id, success:success, result:result, actor:actorId,
      target:context.characterId || context.pid || null,
      dead:!!(target && target.dead),
      captive:!!(target && FB.intrigueCaptivityOf(s, target.id)),
      leverage:!!FB.intrigueLeverageOf(s, actorId),
      hearingSeverity:FB.intrigueOffenseSeverity(s, id, context, success),
      offenseSeverity:(j.offenses || []).filter(function (o) {
        return o.kind === id && o.accusedId === actorId;
      }).map(function (o) { return o.severity; }),
      sentence:j.last ? j.last.sentence : null,
      rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() };
  }
  const rows = [];
  [true, false].forEach(function (success) {
    plotIds.forEach(function (id) {
      const def = FBDATA.plots[id], chosen = pick(def);
      if (!chosen) { rows.push({ plot:id, success:success, missing:true }); return; }
      const result = FB.resolveIntrigueScheme(s, {
        id:id, context:chosen.context, methodId:def.methods[0].id,
        actorId:chosen.actorId, actorRealmId:chosen.rid, power:def.need, accomplice:null
      }, { playerActor:false, success:success, exposed:true });
      s.turn += 90;
      FB.justiceSeason(s);
      rows.push(observe(id, success, chosen.actorId, chosen.context, result));
    });
  });
  plotIds.forEach(function (id) {
    const def = FBDATA.plots[id], options = FB.intrigueTargetOptions(s, def).filter(function (option) {
      return !option.context.characterId || !household(option.context.characterId);
    });
    if (!options.length) { rows.push({ plot:id, player:true, missing:true }); return; }
    const result = FB.resolveIntrigueScheme(s, {
      id:id, context:options[0].context, methodId:def.methods[0].id, power:def.need, accomplice:null
    }, { playerActor:true, success:true, exposed:true });
    s.turn += 90;
    FB.justiceSeason(s);
    rows.push(Object.assign({ player:true }, observe(id, true, s.player.charId, options[0].context, result)));
  });
  return { rows:rows, state:JSON.stringify(s), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() };
}

/* Three yearly AI scheme passes, each followed by four seasons. */
function playAiYears() {
  const s = FB.state, year = s.date.year, started = [];
  FB.game.setPaused(true);
  FB.seedRng(8670101);
  for (let y = 0; y < 3; y++) {
    s.date.year = year + y;
    const before = FB.ensureIntrigue(s).aiSchemes.map(function (row) { return row.recordId; });
    FB.intrigueAgencyYearly(s);
    FB.ensureIntrigue(s).aiSchemes.forEach(function (row) {
      if (before.indexOf(row.recordId) >= 0) return;
      started.push([row.schemeId, row.actorId, row.context.characterId || row.context.pid,
        row.methodId, !!row.accomplice, !!row.playerFacing]);
    });
    for (let q = 0; q < 4; q++) {
      s.turn += 90;
      FB.intrigueSeason(s);
    }
  }
  return { started:started, schemes:FB.ensureIntrigue(s).aiSchemes.length,
    state:JSON.stringify(s), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() };
}

const gameRoot = path.resolve(__dirname, '..', '..', '..');
function shippedSource(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* The shipped plot data rewritten to the shape it had before rows declared
   their kinds: string outcomes, no severity, flags, limits or weights, and no
   plot kind review. With otherConstants the foothold constants also hold
   other values. */
function olderPlotSources(otherConstants) {
  let intrigue = shippedSource('data/intrigue.js'), technology = shippedSource('data/technology.js');
  const rows = [
    ["outcome:{ kind:'death' }", "outcome:'death'"],
    ["outcome:{ kind:'captive' }", "outcome:'captive'"],
    ["outcome:{ kind:'leverage' }", "outcome:'leverage'"],
    ["outcome:{ kind:'foothold', favorLoss:25, standingLoss:25 }", "outcome:'foothold'"],
    ["outcome:{ kind:'countyModifier', modifier:'covert_sabotage' }", "outcome:'covert_sabotage'"]
  ];
  if (otherConstants) {
    rows.push(["footholdKinds:['restoration', 'office', 'council', 'landed', 'claim'],\n  footholdFavorLoss:25",
      "footholdKinds:['claim', 'landed', 'council', 'office', 'restoration'],\n  footholdFavorLoss:40"]);
  }
  rows.forEach(function (row) {
    expect(intrigue.split(row[0]).length, row[0]).toBe(2);
    intrigue = intrigue.replace(row[0], row[1]);
  });
  const fields = /\n {2}\],\n {2}severity:[^;]*?ai:\{ weight:\d+ \}\n\};/g;
  expect((intrigue.match(fields) || []).length).toBe(5);
  intrigue = intrigue.replace(fields, '\n  ]\n};');
  const review = /\n {6}\/\* ----- Court life as data: plot kind review ----- \*\/[\s\S]*?\/\* ----- end court life plot kind review ----- \*\//;
  expect(review.test(technology)).toBe(true);
  technology = technology.replace(review, '');
  return { 'data/intrigue.js':intrigue, 'data/technology.js':technology };
}

async function serveSources(page, sources) {
  for (const file of Object.keys(sources)) {
    await page.route('**/' + file, function (route) {
      return route.fulfill({ contentType:'application/javascript', body:sources[file] });
    });
  }
}

/* One load on the shipped sources and one, in a second browser context, on the
   plot data in its older shape. Both loads run side by side, so the pair
   costs about one boot. */
async function shippedAndOlder(page, browser, otherConstants, load) {
  const context = await browser.newContext({ viewport:{ width:1280, height:800 }, locale:'en-US', timezoneId:'UTC' });
  try {
    const older = await context.newPage(), guard = installPageGuards(older);
    await serveSources(older, olderPlotSources(otherConstants));
    const results = await Promise.all([load(page), load(older)]);
    expect(guard.faults, 'older shape page').toEqual([]);
    return { shipped:results[0], older:results[1] };
  } finally {
    await context.close();
  }
}

/* One staged scenario from the same seeded start on both shapes. */
async function playShippedAndOlder(page, browser, testInfo, play, arg) {
  const runs = await shippedAndOlder(page, browser, false, async function (target) {
    await openGame(target, testInfo);
    /* Today's values hold with only the data-systems default rows. */
    await keepDataSystemDefaults(target);
    await startDeterministicGame(target);
    const outcome = await target.evaluate(function () { return FBDATA.plots.assassination.outcome; });
    return { outcome:outcome, run:fingerprint(await target.evaluate(play, arg)) };
  });
  expect([runs.shipped.outcome, runs.older.outcome]).toEqual([{ kind:'death' }, 'death']);
  return { shipped:runs.shipped.run, older:runs.older.run };
}

function withoutState(run) {
  const out = Object.assign({}, run);
  delete out.stateBytes;
  delete out.sha256;
  return out;
}

test('the five default plots reproduce today’s outcomes and sentences on fixed scenarios',
  async function ({ page, browser }, testInfo) {
    const runs = await playShippedAndOlder(page, browser, testInfo, playDefaultPlots, DEFAULT_PLOTS);
    await testInfo.attach('default-plots', { body:JSON.stringify(runs, null, 2), contentType:'application/json' });
    expect(runs.shipped.rows.filter(function (row) { return row.missing; })).toEqual([]);
    expect(withoutState(runs.shipped)).toEqual(TODAY.plots);
    expect(runs.older).toEqual(runs.shipped);
  });

test('AI scheme choice and seasonal resolution reproduce today’s yearly passes',
  async function ({ page, browser }, testInfo) {
    const runs = await playShippedAndOlder(page, browser, testInfo, playAiYears);
    await testInfo.attach('ai-years', { body:JSON.stringify(runs, null, 2), contentType:'application/json' });
    expect(runs.shipped.started.length).toBeGreaterThan(0);
    expect(withoutState(runs.shipped)).toEqual(TODAY.ai);
    expect(runs.older).toEqual(runs.shipped);
  });

/* Older stacks: an intrigue tuning and a whole hostile row in the former shape. */
const OLDER_MODS = [
  { name:'Older intrigue tuning', intrigue:{ leverageDays:540, captiveRansoms:[6, 12, 24, 48, 96] } },
  { name:'Older sabotage row', plots:{ sabotage:{
    name:'Sabotage', icon:'🔥', need:10,
    desc:'Damage a county at home or immediately across a sovereign border.',
    hostile:true, scope:'county_or_adjacent_foreign_border', offense:'sabotage',
    target:'intrigue_county', accomplice:true, outcome:'covert_sabotage', baseChance:0.4,
    methods:[
      { id:'careful', name:'Corrupt Stores', profile:'careful' },
      { id:'bought', name:'Bribe Workers', profile:'bought_access' },
      { id:'forceful', name:'Night Arson', profile:'forceful' }
    ]
  } } }
];

/* A stack that authors a plot kind field: one shipped row in the newer shape
   with its own AI weight. */
const AUTHORED_MODS = [
  { name:'Authored blackmail weight', plots:{ blackmail:{
    name:'Blackmail', icon:'✉', need:12,
    desc:'Gather exact leverage over a person with something to lose.',
    hostile:true, scope:'character_same_sovereign', offense:'blackmail',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'leverage' }, baseChance:0.35,
    methods:[
      { id:'careful', name:'Stolen Letters', profile:'careful' },
      { id:'bought', name:'Bribed Servant', profile:'bought_access' },
      { id:'forceful', name:'Close Surveillance', profile:'forceful' }
    ],
    severity:{ failed:1, successful:1 }, ai:{ weight:25 }
  } } }
];

function readSignature() {
  FB.mods.assertReady();
  const plots = FBDATA.plots;
  return { count:FB.mods.count(), signature:FB.mods.sig(),
    shape:[plots.assassination.outcome, plots.fabricated_charge.outcome, plots.abduction.severity || null,
      FBDATA.intrigue.footholdFavorLoss, !!FBDATA.techImpactReviews.features.plot_kinds] };
}

/* The stack's signature on the shipped catalogue and on the same catalogue
   with the plot data in its older shape and other foothold constants. */
function signaturesOf(page, browser, testInfo, mods) {
  return shippedAndOlder(page, browser, true, async function (target) {
    await openGameWithMods(target, testInfo, mods);
    return target.evaluate(readSignature);
  });
}

/* The plot kind fields, the foothold constants and the plot kind review stay
   out of an older stack's signature: the shipped catalogue and the same
   catalogue in the older shape give that stack one signature. */
test('an older mod stack keeps its signature whether or not plot rows declare their kinds',
  async function ({ page, browser }, testInfo) {
    const runs = await signaturesOf(page, browser, testInfo, OLDER_MODS);
    const shipped = runs.shipped, older = runs.older;
    const sabotage = await page.evaluate(function () { return FB.intriguePlotKind('sabotage'); });
    expect(shipped.count).toBe(2);
    expect(older.count).toBe(2);
    expect(shipped.shape).toEqual([{ kind:'death' }, { kind:'foothold', favorLoss:25, standingLoss:25 },
      { failed:2, successful:2 }, 25, true]);
    expect(older.shape).toEqual(['death', 'foothold', null, 40, false]);
    expect(shipped.signature).toMatch(/^effective-1-/);
    expect(older.signature).toBe(shipped.signature);
    expect(sabotage).toEqual({ id:'sabotage',
      outcome:{ kind:'countyModifier', modifier:'covert_sabotage' },
      severity:{ failed:1, successful:1 }, violent:true, warning:false, onePerTarget:false, weight:10 });
  });

test('a mod stack that authors a plot kind field binds the plot rows to its signature',
  async function ({ page, browser }, testInfo) {
    const runs = await signaturesOf(page, browser, testInfo, AUTHORED_MODS);
    const shipped = runs.shipped, older = runs.older;
    expect([shipped.count, older.count]).toEqual([1, 1]);
    expect(older.shape).toEqual(['death', 'foothold', null, 40, false]);
    expect(shipped.signature).toMatch(/^effective-1-/);
    expect(older.signature).not.toBe(shipped.signature);
  });

/* Seeded starts pass a season boundary and a year boundary, staged directly
   as the daily-phase guard does, and fingerprint the complete state. */
['867', '1066'].forEach(function (bookmark) {
  test('seeded ' + bookmark + ' season and year passes keep today’s state hashes',
    async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'The fingerprints were measured on one browser target.');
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
      const fingerprints = captures.map(fingerprint);
      await testInfo.attach(bookmark + '-fingerprints', {
        body:JSON.stringify(fingerprints, null, 2), contentType:'application/json'
      });
      expect(fingerprints).toEqual(TODAY.parity[bookmark]);
    });
});

/* A JSON mod imports a hostile plot with a new outcome: the target is
   blinded. The protagonist starts and resolves it; then the first
   independent AI ruler succeeds against one target and fails against
   another, and justice records both at the row's severities. */
function playBlinding() {
  const s = FB.state, me = s.chars[s.player.charId], def = FBDATA.plots.blinding;
  FB.game.setPaused(true);
  FB.seedRng(20261212);
  me.traits = [];
  s.player.gold = 500;
  const home = FB.world.byId[s.player.provinceId];
  const target = FB.makeCharacter(s, { name:'Marked Rival', sex:'m', culture:home.culture,
    religion:home.religion, born:s.date.year - 30, station:2, traitsN:0 });
  target.traits = [];
  function offered(id) {
    return FB.intrigueSchemesForTarget(s, id).map(function (option) { return option.id; });
  }
  function household(id) {
    return id === s.player.charId || !!(FB.isHouseholdCharacter && FB.isHouseholdCharacter(s, id));
  }
  const option = FB.intrigueTargetOptions(s, def).filter(function (row) {
    return row.characterId === target.id;
  })[0];
  const context = option ? option.context : null;
  const out = {
    kind:FB.intriguePlotKind('blinding'),
    offeredBefore:offered(target.id).indexOf('blinding') >= 0,
    hearing:context ? [FB.intrigueOffenseSeverity(s, 'blinding', context, false),
      FB.intrigueOffenseSeverity(s, 'blinding', context, true)] : null
  };
  out.begun = !!context && FB.beginIntriguePlot(s, 'blinding', context, 'careful');
  out.plotId = s.player.plot ? s.player.plot.id : null;
  out.abandoned = FB.abandonIntriguePlot(s);
  me.conduct = { schemes:0, deceit:0, cruelty:0 };
  out.success = !!context && FB.resolveIntrigueScheme(s, { id:'blinding', context:context,
    methodId:'careful', power:def.need, accomplice:null },
  { playerActor:true, success:true, exposed:false });
  out.blinded = target.traits.indexOf('blinded') >= 0;
  out.cruelty = me.conduct.cruelty;
  out.offeredAfter = offered(target.id).indexOf('blinding') >= 0;
  out.stillValid = !!context && FB.intrigueTargetValid(s, def, context);

  let ai = null;
  const ids = Object.keys(s.realms).sort();
  for (let i = 0; i < ids.length && !ai; i++) {
    const rid = ids[i], realm = s.realms[rid];
    if (rid === 'player' || !realm || !realm.alive || realm.liege) continue;
    const actor = FB.realmRulerCharacterSnapshot(s, rid);
    if (!actor || actor.dead || !s.chars[actor.id] || FB.intrigueCaptivityOf(s, actor.id) ||
        FB.justiceCustodyOf(s, actor.id)) continue;
    const options = FB.intrigueTargetOptions(s, def, actor.id, rid).filter(function (row) {
      return !household(row.characterId);
    });
    if (options.length >= 4) ai = { rid:rid, actorId:actor.id, options:options };
  }
  out.aiFound = !!ai;
  out.attempts = [];
  if (ai) {
    let cursor = 0;
    [true, false].forEach(function (success) {
      while (cursor < ai.options.length && cursor < 16) {
        const chosen = ai.options[cursor++], victim = s.chars[chosen.characterId];
        const scheme = { id:'blinding', context:chosen.context, methodId:'careful',
          actorId:ai.actorId, actorRealmId:ai.rid, power:def.need, accomplice:null };
        const result = FB.resolveIntrigueScheme(s, scheme,
          { playerActor:false, success:success, exposed:false });
        const recorded = FB.intrigueAutoSentence(s, scheme, 'material', success);
        out.attempts.push({ success:success, result:result,
          blinded:victim.traits.indexOf('blinded') >= 0, recorded:recorded });
        if (recorded) break;
      }
    });
    out.offenses = ((s.justice || {}).offenses || []).filter(function (o) {
      return o.kind === 'blinding' && o.accusedId === ai.actorId;
    }).map(function (o) { return [o.successful, o.severity]; });
  }
  return out;
}

test('a hostile plot imported from a JSON mod blinds its target and is judged at its row’s severity',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, BLINDING_TEXT);
    await startDeterministicGame(page);
    const result = await page.evaluate(playBlinding);
    expect(result.kind).toEqual({ id:'blinding', outcome:{ kind:'trait', trait:'blinded' },
      severity:{ failed:2, successful:3 }, violent:true, warning:true, onePerTarget:true, weight:35 });
    expect(result).toMatchObject({ offeredBefore:true, hearing:[2, 3], begun:true, plotId:'blinding',
      abandoned:true, success:true, blinded:true, cruelty:1, offeredAfter:false, stillValid:false,
      aiFound:true });
    expect(result.attempts.length).toBeGreaterThan(1);
    result.attempts.forEach(function (attempt) {
      expect(attempt.result).toBe(attempt.success);
      expect(attempt.blinded).toBe(attempt.success);
    });
    expect(result.offenses).toEqual([[true, 3], [false, 2]]);
  });

/* Eligibility gates starting a plot: an era-gated plot is unavailable
   outside its eras and a dated one before its year, for the protagonist
   and in AI order; a plot already under way continues. */
function playEras() {
  const s = FB.state, me = s.chars[s.player.charId], year = s.date.year;
  FB.game.setPaused(true);
  FB.seedRng(20261214);
  me.traits = [];
  s.player.gold = 500;
  const home = FB.world.byId[s.player.provinceId];
  const target = FB.makeCharacter(s, { name:'Watched Rival', sex:'m', culture:home.culture,
    religion:home.religion, born:s.date.year - 30, station:2, traitsN:0 });
  target.traits = [];
  const ids = ['blinding', 'old_rite_blinding', 'late_blinding'];
  function view() {
    const offered = FB.intrigueSchemesForTarget(s, target.id).map(function (option) { return option.id; });
    return ids.map(function (id) {
      return [id, FB.intriguePlotEligible(s, FBDATA.plots[id], me.id),
        FB.intrigueTargetOptions(s, FBDATA.plots[id]).length > 0, offered.indexOf(id) >= 0];
    });
  }
  const rid = Object.keys(s.realms).sort().filter(function (id) {
    const realm = s.realms[id];
    return id !== 'player' && realm && realm.alive && !realm.liege &&
      !!FB.realmRulerCharacterSnapshot(s, id);
  })[0];
  const actor = Object.assign({}, FB.realmRulerCharacterSnapshot(s, rid), { traits:[] });
  const context = FB.intrigueTargetOptions(s, FBDATA.plots.blinding).filter(function (option) {
    return option.characterId === target.id;
  })[0].context;
  const gold = s.player.gold;
  const out = { era:FB.campaignEra(s), year:year, ranking:FB.intrigueAiPlotRanking() };
  out.early = view();
  out.aiEarly = FB.aiPlotOrder(s, rid, actor);
  out.oldRiteBegun = FB.beginIntriguePlot(s, 'old_rite_blinding', context, 'careful');
  out.lateBegunEarly = FB.beginIntriguePlot(s, 'late_blinding', context, 'careful');
  out.goldKept = s.player.gold === gold && !s.player.plot;
  s.date.year = 1000;
  out.late = view();
  out.aiLate = FB.aiPlotOrder(s, rid, actor);
  out.lateBegun = FB.beginIntriguePlot(s, 'late_blinding', context, 'careful');
  s.date.year = year;
  out.restored = view();
  const plot = s.player.plot;
  out.underWay = { id:plot ? plot.id : null,
    eligible:FB.intriguePlotEligible(s, FBDATA.plots.late_blinding, me.id),
    valid:!!plot && FB.intrigueTargetValid(s, FBDATA.plots.late_blinding, plot.context) };
  FB.intrigueTickPlayerPlot(s);
  out.afterTick = s.player.plot ? s.player.plot.id : null;
  return out;
}

test('a plot gated to an era or a year is unavailable outside it', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, BLINDING_TEXT);
  await keepDataSystemDefaults(page, { keepIds:BLINDING_PLOTS });
  await startDeterministicGame(page);
  const result = await page.evaluate(playEras);
  const gated = [
    ['blinding', true, true, true],
    ['old_rite_blinding', false, false, false],
    ['late_blinding', false, false, false]
  ];
  expect(result).toMatchObject({ era:'early_medieval', year:867 });
  expect(result.ranking).toEqual(['late_blinding', 'old_rite_blinding', 'assassination', 'abduction',
    'blinding', 'blackmail', 'fabricated_charge', 'sabotage']);
  expect(result.early).toEqual(gated);
  expect(result.aiEarly).toEqual(['assassination', 'abduction', 'blinding', 'blackmail',
    'fabricated_charge', 'sabotage']);
  expect(result).toMatchObject({ oldRiteBegun:false, lateBegunEarly:false, goldKept:true });
  expect(result.late).toEqual([
    ['blinding', true, true, true],
    ['old_rite_blinding', false, false, false],
    ['late_blinding', true, true, true]
  ]);
  expect(result.aiLate).toEqual(['late_blinding', 'assassination', 'abduction', 'blinding', 'blackmail',
    'fabricated_charge', 'sabotage']);
  expect(result.lateBegun).toBe(true);
  expect(result.restored).toEqual(gated);
  expect(result.underWay).toEqual({ id:'late_blinding', eligible:false, valid:true });
  expect(result.afterTick).toBe('late_blinding');
});

/* A second configuration as a stored mod object: court reprisals with
   disgrace, exile, deposition, opinion and narrowed foothold outcomes, the
   foothold kinds reordered without claims, and captivity profiles for the
   captor courts' legal traditions. */
const RANSOMS = [7, 14, 28, 56, 112];
function reprisal(name, outcome, extra) {
  return Object.assign({
    name:name, icon:'🎭', need:10, desc:'A reprisal at court.',
    hostile:true, scope:'character_same_sovereign', offense:'court_reprisal',
    target:'intrigue_character', accomplice:true, outcome:outcome, baseChance:0.35,
    methods:[
      { id:'careful', name:'Whispered Word', profile:'careful' },
      { id:'bought', name:'Bought Witness', profile:'bought_access' }
    ],
    severity:{ failed:1, successful:2 }, ai:{ weight:0 }
  }, extra || {});
}
const COURT_REPRISALS = {
  name:'Court reprisals',
  intrigue:{ footholdKinds:['office', 'council', 'landed', 'restoration'], aiStartsPerYear:4, maxAiSchemes:12 },
  captivityProfiles:['latin', 'byzantine', 'muslim', 'customary', 'late_roman', 'gothic_custom']
    .reduce(function (rows, id) { rows[id] = { ransomByTier:RANSOMS.slice() }; return rows; }, {}),
  plots:{
    court_disgrace:reprisal('Court Disgrace', { kind:'disgrace', prestige:40, legitimacy:10 },
      { ai:{ weight:900 } }),
    court_exile:reprisal('Court Exile', { kind:'exile' }),
    court_deposition:reprisal('Court Deposition', { kind:'deposition', claimant:'heir' },
      { severity:{ failed:3, successful:3 } }),
    whisper_campaign:reprisal('Whisper Campaign', { kind:'opinion', change:-30 }),
    seat_charge:reprisal('Seat Charge', { kind:'foothold', footholds:['council', 'office'],
      favorLoss:10, standingLoss:15 })
  }
};
const PLAYER_ONLY = ['court_exile', 'court_deposition', 'whisper_campaign', 'seat_charge'];

/* The court reprisals mod drops the claim foothold kind, which a shipped
   regional plot row names, and a stored mod is checked at boot, before
   keepDataSystemDefaults can run. So its pages load the regional plot files
   with their content blocks empty (only the default plot rows), then keep
   the default rows of the other tables and the mod's own rows. */
async function openReprisalsWithDefaultRows(page, testInfo) {
  for (const region of ['West', 'East', 'South']) {
    const file = 'data/plots_' + region.toLowerCase() + '.js', text = shippedSource(file);
    const open = '/* ----- Court life as data: ' + region + ' plots ----- */';
    const close = '/* ----- end ' + region.toLowerCase() + ' plots ----- */';
    const start = text.indexOf(open), end = text.indexOf(close);
    expect(start >= 0 && end > start, file + ' keeps its plot block').toBe(true);
    const body = text.slice(0, start + open.length) + '\n  ' + text.slice(end);
    await page.route('**/' + file, function (route) {
      return route.fulfill({ contentType:'application/javascript', body:body });
    });
  }
  await openGameWithMods(page, testInfo, COURT_REPRISALS);
  await keepDataSystemDefaults(page, { keepIds:Object.keys(COURT_REPRISALS.plots)
    .concat(Object.keys(COURT_REPRISALS.captivityProfiles)) });
}

/* AI order: plain, with the highest-priority trait order, then two yearly
   passes under the mod's weights and two more after reweighting. A start
   other than the top plot is only allowed when the plotter had no open
   target for it. */
function playAiWeights() {
  const s = FB.state, year = s.date.year;
  FB.game.setPaused(true);
  FB.seedRng(8670102);
  function household(id) {
    return id === s.player.charId || !!(FB.isHouseholdCharacter && FB.isHouseholdCharacter(s, id));
  }
  const rid = Object.keys(s.realms).sort().filter(function (id) {
    const realm = s.realms[id];
    return id !== 'player' && realm && realm.alive && !realm.liege &&
      !!FB.realmRulerCharacterSnapshot(s, id);
  })[0];
  const ruler = FB.realmRulerCharacterSnapshot(s, rid);
  const out = {
    plain:FB.aiPlotOrder(s, rid, Object.assign({}, ruler, { traits:[] })),
    greedy:FB.aiPlotOrder(s, rid, Object.assign({}, ruler, { traits:['greedy'] }))
  };
  Object.keys(FBDATA.traitMechanics).forEach(function (id) {
    if (FBDATA.traitMechanics[id]) delete FBDATA.traitMechanics[id].schemeOrder;
  });
  function openTargets(plotId, actorId, realmId) {
    return FB.intrigueTargetOptions(s, FBDATA.plots[plotId], actorId, realmId).filter(function (option) {
      return !option.characterId || !household(option.characterId);
    }).length;
  }
  function passes(first, from) {
    const started = [];
    for (let y = 0; y < 2; y++) {
      s.date.year = from + y;
      const before = FB.ensureIntrigue(s).aiSchemes.map(function (row) { return row.recordId; });
      FB.intrigueAgencyYearly(s);
      FB.ensureIntrigue(s).aiSchemes.forEach(function (row) {
        if (before.indexOf(row.recordId) >= 0) return;
        started.push([row.schemeId, row.schemeId === first ||
          openTargets(first, row.actorId, row.actorRealmId) === 0]);
      });
    }
    return started;
  }
  out.weighted = passes('court_disgrace', year);
  FBDATA.plots.court_disgrace.ai.weight = 0;
  FBDATA.plots.sabotage.ai.weight = 500;
  const intrigue = FB.ensureIntrigue(s);
  intrigue.aiSchemes = [];
  intrigue.cooldowns = {};
  out.ranking = FB.intrigueAiPlotRanking();
  out.reweighted = passes('sabotage', year + 2);
  s.date.year = year;
  return out;
}

test('AI scheme choice follows the plot rows’ weights', async function ({ page }, testInfo) {
  await openReprisalsWithDefaultRows(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(playAiWeights);
  expect(result.plain).toEqual(['court_disgrace', 'assassination', 'abduction', 'blackmail',
    'fabricated_charge', 'sabotage']);
  expect(result.greedy).toEqual(['blackmail', 'sabotage', 'fabricated_charge', 'abduction',
    'assassination', 'court_disgrace']);
  expect(result.ranking).toEqual(['sabotage', 'assassination', 'abduction', 'blackmail',
    'fabricated_charge']);
  [['weighted', 'court_disgrace'], ['reweighted', 'sabotage']].forEach(function (row) {
    const started = result[row[0]];
    expect(started.length).toBeGreaterThan(0);
    expect(started.filter(function (start) { return start[0] === row[1]; }).length).toBeGreaterThan(0);
    expect(started.filter(function (start) { return !start[1]; })).toEqual([]);
    expect(started.filter(function (start) { return PLAYER_ONLY.indexOf(start[0]) >= 0; })).toEqual([]);
  });
  expect(result.reweighted.filter(function (start) { return start[0] === 'court_disgrace'; })).toEqual([]);
});

/* Each newer outcome kind on a fixed target: exile, opinion, the foothold
   kinds a charge may strike, disgrace, deposition in favour of the heir,
   and a seizure held under the captor court's captivity profile. */
function playOutcomes(ransoms) {
  const s = FB.state, me = s.chars[s.player.charId];
  FB.game.setPaused(true);
  FB.seedRng(20261213);
  me.traits = [];
  s.player.gold = 500;
  const home = FB.world.byId[s.player.provinceId];
  function person(name) {
    const c = FB.makeCharacter(s, { name:name, sex:'m', culture:home.culture,
      religion:home.religion, born:s.date.year - 30, station:2, traitsN:0 });
    c.traits = [];
    return c;
  }
  function household(id) {
    return id === s.player.charId || !!(FB.isHouseholdCharacter && FB.isHouseholdCharacter(s, id));
  }
  function contextFor(plotId, c) {
    const option = FB.intrigueTargetOptions(s, FBDATA.plots[plotId]).filter(function (row) {
      return row.characterId === c.id;
    })[0];
    return option ? option.context : null;
  }
  function offered(c) {
    return FB.intrigueSchemesForTarget(s, c.id).map(function (option) { return option.id; });
  }
  function byPlayer(plotId, context) {
    return !!context && FB.resolveIntrigueScheme(s, { id:plotId, context:context, methodId:'careful',
      power:FBDATA.plots[plotId].need, accomplice:null },
    { playerActor:true, success:true, exposed:false });
  }
  function byRuler(plotId, ai, option) {
    return FB.resolveIntrigueScheme(s, { id:plotId, context:option.context, methodId:'careful',
      actorId:ai.actorId, actorRealmId:ai.rid, power:FBDATA.plots[plotId].need, accomplice:null },
    { playerActor:false, success:true, exposed:false });
  }
  function ruler(plotId, accept) {
    const ids = Object.keys(s.realms).sort();
    for (let i = 0; i < ids.length; i++) {
      const rid = ids[i], realm = s.realms[rid];
      if (rid === 'player' || !realm || !realm.alive || realm.liege) continue;
      const actor = FB.realmRulerCharacterSnapshot(s, rid);
      if (!actor || actor.dead || !s.chars[actor.id] || FB.intrigueCaptivityOf(s, actor.id) ||
          FB.justiceCustodyOf(s, actor.id)) continue;
      const ai = { rid:rid, actorId:actor.id };
      const options = FB.intrigueTargetOptions(s, FBDATA.plots[plotId], actor.id, rid)
        .filter(function (option) {
          return !household(option.characterId) && accept(option, ai);
        });
      if (options.length) { ai.options = options; return ai; }
    }
    return null;
  }
  const out = { kinds:['court_disgrace', 'court_exile', 'court_deposition', 'whisper_campaign',
    'seat_charge'].map(function (id) { return FB.intriguePlotKind(id); }) };

  const exiled = person('Exiled Courtier');
  const exileOptions = FB.intrigueTargetOptions(s, FBDATA.plots.court_exile);
  const exileResult = byPlayer('court_exile', contextFor('court_exile', exiled));
  const exile = s.justice && s.justice.exiles && s.justice.exiles[exiled.id];
  out.exile = { rulersOffered:exileOptions.filter(function (option) {
    return option.group === 'rulers';
  }).length, success:exileResult, recorded:!!exile,
  home:!!exile && exiled.homeProvinceId === exile.destination,
  outside:!!exile && exile.counties.indexOf(exile.destination) < 0,
  days:exile ? exile.endTurn - s.turn : null };

  const rival = person('Whispered Rival');
  rival.opinion = 10;
  const reference = { kind:'character', id:rival.id };
  const standing = FB.standingOf(s, reference);
  out.opinion = { success:byPlayer('whisper_campaign', contextFor('whisper_campaign', rival)),
    change:FB.standingOf(s, reference) - standing };

  const claimant = person('Quiet Claimant');
  claimant.claimRealmId = FB.playerRealmId(s);
  out.claim = { before:offered(claimant).filter(function (id) {
    return id === 'fabricated_charge' || id === 'seat_charge';
  }) };
  FBDATA.intrigue.footholdKinds.push('claim');
  const claimContext = contextFor('fabricated_charge', claimant);
  out.claim.after = offered(claimant).filter(function (id) {
    return id === 'fabricated_charge' || id === 'seat_charge';
  });
  out.claim.kind = claimContext && claimContext.foothold ? claimContext.foothold.kind : null;
  out.claim.struck = byPlayer('fabricated_charge', claimContext) && !claimant.claimRealmId;
  const heir = person('Restoration Heir');
  heir.restorationRight = { realmId:FB.playerRealmId(s), createdTurn:s.turn };
  out.restoration = offered(heir).filter(function (id) {
    return id === 'fabricated_charge' || id === 'seat_charge';
  });

  const disgraceActor = ruler('court_disgrace', function (option) {
    const realm = option.group === 'rulers' && s.realms[option.context.realmId];
    return !!(realm && realm.liege);
  });
  if (disgraceActor) {
    const option = disgraceActor.options[0], realm = s.realms[option.context.realmId];
    realm.stationPrestige = 100;
    realm.favor = 0;
    out.disgrace = { success:byRuler('court_disgrace', disgraceActor, option),
      prestige:realm.stationPrestige, favor:realm.favor,
      alive:!s.chars[option.characterId].dead };
  }

  /* Some courts' succession refuses an abdication; the plot then fails and
     the next target is tried, across courts in sorted order. */
  out.deposition = { attempts:0 };
  const tried = {};
  while (!out.deposition.success && out.deposition.attempts < 40) {
    const deposer = ruler('court_deposition', function (option) {
      return !tried[option.characterId];
    });
    if (!deposer) break;
    const option = deposer.options[0], rid = option.context.realmId;
    tried[option.characterId] = true;
    out.deposition.attempts++;
    if (!byRuler('court_deposition', deposer, option)) continue;
    const successor = FB.realmRulerCharacterSnapshot(s, rid);
    out.deposition = { attempts:out.deposition.attempts, success:true,
      replaced:!!successor && successor.id !== option.characterId,
      deposedAlive:!s.chars[option.characterId].dead };
  }

  const captor = ruler('abduction', function (option, ai) {
    const terms = FB.captivityProfileFor(s, ai.rid, option.characterId);
    return !!terms && terms.id !== 'default';
  });
  if (captor) {
    const option = captor.options[0], captive = s.chars[option.characterId];
    const terms = FB.captivityProfileFor(s, captor.rid, captive.id);
    const station = Math.floor(FB.clamp(Number(FB.stationOf(captive)) || 0, 0, 4));
    const success = byRuler('abduction', captor, option);
    const record = FB.intrigueCaptivityOf(s, captive.id);
    out.captive = { success:success, profileId:record ? record.profileId : null,
      expectedProfileId:terms.id, ransom:record ? record.demand.amount : null,
      expectedRansom:ransoms[station] };
  }
  return out;
}

test('exile, opinion, foothold kinds, disgrace, deposition and captivity apply from rows',
  async function ({ page }, testInfo) {
    await openReprisalsWithDefaultRows(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(playOutcomes, RANSOMS);
    expect(result.kinds).toEqual([
      { id:'court_disgrace', outcome:{ kind:'disgrace', prestige:40, legitimacy:10 },
        severity:{ failed:1, successful:2 }, violent:false, warning:false, onePerTarget:false, weight:900 },
      { id:'court_exile', outcome:{ kind:'exile' },
        severity:{ failed:1, successful:2 }, violent:false, warning:false, onePerTarget:false, weight:0 },
      { id:'court_deposition', outcome:{ kind:'deposition', claimant:'heir' },
        severity:{ failed:3, successful:3 }, violent:false, warning:false, onePerTarget:false, weight:0 },
      { id:'whisper_campaign', outcome:{ kind:'opinion', change:-30 },
        severity:{ failed:1, successful:2 }, violent:false, warning:false, onePerTarget:false, weight:0 },
      { id:'seat_charge', outcome:{ kind:'foothold', footholds:['council', 'office'], favorLoss:10, standingLoss:15 },
        severity:{ failed:1, successful:2 }, violent:false, warning:false, onePerTarget:false, weight:0 }
    ]);
    expect(result.exile).toEqual({ rulersOffered:0, success:true, recorded:true, home:true,
      outside:true, days:1800 });
    expect(result.opinion).toEqual({ success:true, change:-30 });
    expect(result.claim).toEqual({ before:[], after:['fabricated_charge'], kind:'claim', struck:true });
    expect(result.restoration).toEqual(['fabricated_charge']);
    expect(result.disgrace).toEqual({ success:true, prestige:60, favor:-10, alive:true });
    expect(result.deposition).toMatchObject({ success:true, replaced:true, deposedAlive:true });
    expect(result.captive).toBeTruthy();
    expect(result.captive.success).toBe(true);
    expect(result.captive.profileId).not.toBe('default');
    expect(result.captive.profileId).toBe(result.captive.expectedProfileId);
    expect(result.captive.ransom).toBe(result.captive.expectedRansom);
  });

/* Pure validation of hostile rows and foothold kinds: the default rows,
   the two configurations and rejected candidates, none of which changes
   the catalogue, the seeded stream or the installed mods. Then rows in the
   older shape read their kind's former defaults. */
function validatePlotKinds(valid) {
  const template = {
    name:'Probe', icon:'🕯', need:12, desc:'A probe plot.',
    hostile:true, scope:'character_same_sovereign', offense:'probe',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'trait', trait:'maimed' }, baseChance:0.3,
    methods:[{ id:'careful', name:'Quiet Word', profile:'careful' }],
    severity:{ failed:1, successful:2 }, ai:{ weight:5 },
    eligibility:{ eras:['early_medieval'], yearMin:700, yearMax:1100, cultures:['frankish'],
      faiths:['catholic'], governmentForms:['territorial'], systems:['tournaments'] }
  };
  function probe(changes, extra) {
    const row = Object.assign({}, template, changes);
    return Object.assign({ name:'Probe plot' }, { plots:{ probe:row } }, extra || {});
  }
  const cases = [
    ['plots.probe.outcome.kind', probe({ outcome:{ kind:'curse' } })],
    ['plots.probe.outcome.trait', probe({ outcome:{ kind:'trait', trait:'no_such_trait' } })],
    ['plots.probe.outcome.extra', probe({ outcome:{ kind:'death', extra:1 } })],
    ['plots.probe.outcome.change', probe({ outcome:{ kind:'opinion', change:0 } })],
    ['plots.probe.outcome', probe({ outcome:{ kind:'disgrace' } })],
    ['plots.probe.target', probe({ outcome:{ kind:'countyModifier', modifier:'covert_sabotage' } })],
    ['plots.probe.outcome.footholds[0]', probe({ outcome:{ kind:'foothold', footholds:['claim'] } },
      { intrigue:{ footholdKinds:['office', 'council'] } })],
    ['plots.probe.severity.failed', probe({ severity:{ failed:0, successful:2 } })],
    ['plots.probe.severity.failed', probe({ outcome:'death', severity:{ failed:5, successful:3 } })],
    ['plots.probe.ai.weight', probe({ ai:{ weight:-1 } })],
    ['plots.probe.methods', probe({ methods:[] })],
    ['plots.probe.eligibility', probe({ eligibility:{} })],
    ['plots.probe.eligibility', probe({ eligibility:{ eras:['bronze_age'] } })],
    ['plots.probe.eligibility', probe({ eligibility:{ yearMin:1100, yearMax:1000 } })],
    ['plots.probe.eligibility.governmentForms[0]', probe({ eligibility:{ governmentForms:['no_such_form'] } })],
    ['plots.probe.eligibility.systems[0]', probe({ eligibility:{ systems:['no_such_system'] } })],
    ['intrigue.footholdKinds[0]', { name:'Probe foothold kinds', intrigue:{ footholdKinds:['manor'] } }]
  ];
  const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
  const count = FB.mods.count();
  const out = {
    plotFaults:FB.intriguePlotKindFaults(FBDATA.plots),
    footholdFaults:FB.intrigueFootholdFaults(FBDATA.intrigue),
    hostile:FB.intrigueHostilePlotIds(),
    ranking:FB.intrigueAiPlotRanking(),
    review:FBDATA.techImpactReviews.features.plot_kinds.mode,
    defaults:['assassination', 'abduction', 'blackmail', 'fabricated_charge', 'sabotage']
      .map(function (id) { return FB.intriguePlotKind(id); }),
    valid:[probe({})].concat(valid).map(function (mod) { return FB.mods.validate(mod); }),
    rejected:cases.map(function (row) { return [row[0], FB.mods.validate(row[1])]; })
  };
  out.pure = JSON.stringify(FBDATA) === before && FB.getRngState() === rng &&
    FB.getUidCounter() === uid && FB.mods.count() === count;
  const legacy = {
    legacy_seizure:{ hostile:true, target:'intrigue_character', outcome:'captive', need:10,
      methods:[{ id:'careful', profile:'careful' }] },
    legacy_charge:{ hostile:true, target:'intrigue_character', outcome:'foothold', need:10,
      methods:[{ id:'careful', profile:'careful' }] },
    legacy_arson:{ hostile:true, target:'intrigue_county', outcome:'covert_sabotage', need:10,
      methods:[{ id:'careful', profile:'careful' }] },
    legacy_unknown:{ hostile:true, target:'intrigue_character', outcome:'curse', need:10,
      methods:[{ id:'careful', profile:'careful' }] }
  };
  Object.assign(FBDATA.plots, legacy);
  out.legacy = Object.keys(legacy).map(function (id) { return FB.intriguePlotKind(id); });
  out.legacyRanking = FB.intrigueAiPlotRanking();
  out.legacyFaults = FB.intriguePlotKindFaults(FBDATA.plots);
  Object.keys(legacy).forEach(function (id) { delete FBDATA.plots[id]; });
  return out;
}

test('plot rows and foothold kinds validate purely and older rows keep their kind’s defaults',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    /* The default rows: shipped regional plots have their own specs. */
    await keepDataSystemDefaults(page);
    const result = await page.evaluate(validatePlotKinds, [JSON.parse(BLINDING_TEXT), COURT_REPRISALS]);
    expect(result).toMatchObject({ plotFaults:[], footholdFaults:[], hostile:DEFAULT_PLOTS,
      ranking:DEFAULT_PLOTS, review:'none', pure:true });
    expect(result.defaults).toEqual([
      { id:'assassination', outcome:{ kind:'death' }, severity:{ failed:3, successful:4 },
        violent:true, warning:true, onePerTarget:true, weight:50 },
      { id:'abduction', outcome:{ kind:'captive' }, severity:{ failed:2, successful:2 },
        violent:true, warning:true, onePerTarget:true, weight:40 },
      { id:'blackmail', outcome:{ kind:'leverage' }, severity:{ failed:1, successful:1 },
        violent:false, warning:false, onePerTarget:false, weight:30 },
      { id:'fabricated_charge', outcome:{ kind:'foothold', favorLoss:25, standingLoss:25 },
        severity:{ failed:2, successful:2 }, violent:false, warning:false, onePerTarget:false, weight:20 },
      { id:'sabotage', outcome:{ kind:'countyModifier', modifier:'covert_sabotage' },
        severity:{ failed:1, successful:1 }, violent:true, warning:false, onePerTarget:false, weight:10 }
    ]);
    expect(result.valid).toEqual([[], [], []]);
    result.rejected.forEach(function (row) {
      expect(row[1].length, row[0]).toBe(1);
      expect(row[1][0].endsWith('at ' + row[0] + '.'), row[1][0]).toBe(true);
    });
    expect(result.legacy).toEqual([
      { id:'legacy_seizure', outcome:{ kind:'captive' }, severity:{ failed:2, successful:2 },
        violent:true, warning:true, onePerTarget:true, weight:40 },
      { id:'legacy_charge', outcome:{ kind:'foothold', favorLoss:25, standingLoss:25 },
        severity:{ failed:2, successful:2 }, violent:false, warning:false, onePerTarget:false, weight:20 },
      { id:'legacy_arson', outcome:{ kind:'countyModifier', modifier:'covert_sabotage' },
        severity:{ failed:1, successful:1 }, violent:true, warning:false, onePerTarget:false, weight:10 },
      { id:'legacy_unknown', outcome:null, severity:{ failed:1, successful:1 },
        violent:false, warning:false, onePerTarget:false, weight:1 }
    ]);
    expect(result.legacyRanking).toEqual(['assassination', 'abduction', 'legacy_seizure', 'blackmail',
      'fabricated_charge', 'legacy_charge', 'sabotage', 'legacy_arson', 'legacy_unknown']);
    expect(result.legacyFaults).toEqual([]);
  });
