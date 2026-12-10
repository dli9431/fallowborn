'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/actions.js', 'js/actions.js', 'js/mods.js', 'js/events.js',
  'js/messages.js', 'js/model.js', 'js/util.js', 'js/save.js', 'js/main.js'
]);
dependsOnRuntime(__filename, [
  'tests/e2e/fixtures/authoring/deed-routine-harbor.json',
  'tests/e2e/fixtures/authoring/deed-routine-dune.json'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/deed-routine-' + name + '.json'), 'utf8');
}

/* Starts the shared 867 household, pauses it and installs page helpers that
   run a deed on a detached copy of the campaign from a chosen RNG seed. The
   live campaign, RNG and uid counter are restored after each read. */
async function startCampaign(page, testInfo, mods) {
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const DR = window.DR = { base:JSON.stringify(FB.state), rng:FB.getRngState(), uid:FB.getUidCounter() };
    DR.action = function (id) { return FB.instants.find(function (a) { return a.id === id; }); };
    DR.copy = function (skills) {
      const s = JSON.parse(DR.base), me = s.chars[s.player.charId];
      Object.assign(me.skills, skills || {});
      Object.assign(s.player, { gold:50, prestige:40, piety:40 });
      return s;
    };
    // The first seed whose first draw passes (or fails) the given chance.
    DR.seedFor = function (chance, success) {
      for (let seed = 1; seed < 100000; seed++) {
        FB.setRngState(seed);
        if ((FB.rng() < chance) === success) return seed;
      }
      throw new Error('No seed for chance ' + chance);
    };
    DR.run = function (id, s, seed) {
      FB.setRngState(seed); FB.setUidCounter(DR.uid);
      const ran = DR.action(id).run(s);
      const out = { ran:ran, rng:FB.getRngState() };
      FB.setRngState(DR.rng); FB.setUidCounter(DR.uid);
      return out;
    };
    DR.lastNews = function (s) { const entry = s.log[s.log.length - 1]; return entry && entry.msg ? entry.msg.key : null; };
    // The expected chance from the live skill reading, which traits can modify.
    DR.expected = function (s, base, skill, perPoint) {
      return FB.clamp(base + FB.skillOf(s.chars[s.player.charId], skill) * perPoint, 0, 1);
    };
  });
}

test('mediate runs from its routine with the former outcomes and draw order', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo);
  const result = await page.evaluate(function () {
    const DR = window.DR;
    /* The former mediate handler, kept here verbatim as the reference. */
    const policy = { successBase:0.4, skillChance:0.03, trainingChance:0.6, successPrestige:3, successOpinion:3, failurePrestige:-2 };
    function former(s) {
      const me = s.chars[s.player.charId];
      if (FB.chance(FB.clamp(policy.successBase + FB.skillOf(me, 'dip') * policy.skillChance + 0, 0, 1))) {
        FB.applyEffects(s, { prestige:policy.successPrestige, popularOpinion:policy.successOpinion, skills:{ dip:FB.chance(policy.trainingChance) ? 1 : 0 } });
        FB.news(s, FB.msg('news.action.mediate_success', '🤝 Your judgment mends a feud; both houses owe you thanks.', {}));
      } else {
        FB.applyEffects(s, { prestige:policy.failurePrestige });
        FB.news(s, FB.msg('news.action.mediate_failure', '🤝 Both sides leave angrier — at each other, and at you.', {}));
      }
    }
    const cases = [];
    for (const dip of [0, 6, 14]) {
      for (const seed of [1, 7, 42, 99, 1234, 5555, 31337, 271828, 314159, 8675309]) {
        const a = DR.copy({ dip:dip }), b = DR.copy({ dip:dip });
        FB.setRngState(seed); FB.setUidCounter(DR.uid);
        former(a);
        const formerRng = FB.getRngState(), formerUid = FB.getUidCounter();
        FB.setRngState(seed); FB.setUidCounter(DR.uid);
        DR.action('mediate').run(b);
        cases.push({
          same:JSON.stringify(a) === JSON.stringify(b),
          draws:formerRng === FB.getRngState() && formerUid === FB.getUidCounter(),
          prestige:b.player.prestige - 40,
          trained:b.chars[b.player.charId].skills.dip - dip,
          news:DR.lastNews(b)
        });
      }
    }
    FB.setRngState(DR.rng); FB.setUidCounter(DR.uid);
    const probe = DR.copy({ dip:10 }), preview = DR.action('mediate').preview(probe);
    return {
      cases:cases,
      routine:!!FBDATA.deedRoutines.mediate.chance,
      policy:Object.prototype.hasOwnProperty.call(FBDATA.actionPolicies, 'mediate'),
      // The event-binding check rejects any deed whose handler keeps its own run function.
      handlerRun:FB.validateDeedEvents({ mediate:'seek_blessing' }, FBDATA.deeds).some(function (e) { return /shared event dispatch/.test(e); }),
      preview:{ chance:preview.chance, expected:DR.expected(probe, 0.4, 'dip', 0.03), notes:preview.notes }
    };
  });
  expect(result.routine).toBe(true);
  expect(result.policy).toBe(false);
  expect(result.handlerRun).toBe(false);
  for (const row of result.cases) {
    expect(row.same, JSON.stringify(row)).toBe(true);
    expect(row.draws, JSON.stringify(row)).toBe(true);
  }
  const successes = result.cases.filter(function (row) { return row.prestige === 3; });
  const failures = result.cases.filter(function (row) { return row.prestige === -2; });
  expect(successes.length + failures.length).toBe(result.cases.length);
  expect(successes.length).toBeGreaterThan(0);
  expect(failures.length).toBeGreaterThan(0);
  expect(successes.every(function (row) { return row.news === 'news.action.mediate_success'; })).toBe(true);
  expect(failures.every(function (row) { return row.news === 'news.action.mediate_failure' && row.trained === 0; })).toBe(true);
  expect(successes.map(function (row) { return row.trained; })).toContain(0);
  expect(successes.map(function (row) { return row.trained; })).toContain(1);
  expect(result.preview.chance).toBeCloseTo(result.preview.expected, 10);
  expect(result.preview.notes[0]).toMatch(/^Success chance: \d+(\.\d)?%$/);
  expect(result.preview.notes).toContain('Training on success: 60%.');
});

test('harbor import adds a chance deed with Standing and training and changes mediate numbers', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo, [fixtureText('harbor')]);
  const result = await page.evaluate(function () {
    const DR = window.DR, id = 'harbor_arbitrate';
    const shown = FB.instantStatus(FB.state, id).shown;
    const probe = DR.copy({ ste:5 }), preview = DR.action(id).preview(probe);
    const won = DR.copy({ ste:5 }), lost = DR.copy({ ste:5 });
    const priest = FB.getRole(won, 'priest', true), before = FB.standingOf(won, { kind:'character', id:priest.id });
    const winRun = DR.run(id, won, DR.seedFor(preview.chance, true));
    const loseRun = DR.run(id, lost, DR.seedFor(preview.chance, false));
    // Read the expected chance before the run: its training roll can raise Diplomacy.
    const mediate = DR.copy({ dip:0 }), mediateChance = DR.action('mediate').preview(mediate).chance;
    const mediateExpected = DR.expected(mediate, 0.9, 'dip', 0.01);
    DR.run('mediate', mediate, DR.seedFor(mediateChance, true));
    return {
      shown:shown, chance:preview.chance, expected:DR.expected(probe, 0.5, 'ste', 0.02), costs:preview.costs, notes:preview.notes,
      mediateChance:mediateChance, mediateExpected:mediateExpected,
      won:{ ran:winRun.ran, gold:won.player.gold, prestige:won.player.prestige, ste:won.chars[won.player.charId].skills.ste,
        standing:FB.standingOf(won, { kind:'character', id:priest.id }) - before, news:DR.lastNews(won) },
      lost:{ ran:loseRun.ran, gold:lost.player.gold, prestige:lost.player.prestige, ste:lost.chars[lost.player.charId].skills.ste, news:DR.lastNews(lost) },
      mediate:{ base:FBDATA.deedRoutines.mediate.chance.base, prestige:mediate.player.prestige, news:DR.lastNews(mediate) }
    };
  });
  expect(result.shown).toBe(true);
  expect(result.chance).toBeCloseTo(result.expected, 10);
  expect(result.mediateChance).toBeCloseTo(result.mediateExpected, 10);
  expect(result.costs).toEqual([{ type:'gold', amount:-2, cost:true }]);
  expect(result.notes[0]).toMatch(/^Success chance: \d+(\.\d)?%$/);
  expect(result.notes).toContain('Training on success: 100%.');
  expect(result.notes.filter(function (note) { return /^On success: /.test(note); }).length).toBeGreaterThanOrEqual(3);
  expect(result.notes.filter(function (note) { return /^On failure: /.test(note); }).length).toBe(1);
  expect(result.won).toEqual({ ran:true, gold:54, prestige:42, ste:6, standing:3, news:'news.action.harbor_arbitrate_won' });
  expect(result.lost).toEqual({ ran:true, gold:48, prestige:39, ste:5, news:'news.action.harbor_arbitrate_lost' });
  expect(result.mediate).toEqual({ base:0.9, prestige:47, news:'news.action.mediate_success' });
});

test('dune import maps the former mediate policy and queues its own event on failure', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo, [fixtureText('dune')]);
  const result = await page.evaluate(function () {
    const DR = window.DR, id = 'dune_counsel';
    const shown = FB.instantStatus(FB.state, id).shown;
    const probe = DR.copy({ int:4 }), preview = DR.action(id).preview(probe);
    const heeded = DR.copy({ int:4 }), ignored = DR.copy({ int:4 });
    const priest = FB.getRole(heeded, 'priest', true), before = FB.standingOf(heeded, { kind:'character', id:priest.id });
    DR.run(id, heeded, DR.seedFor(preview.chance, true));
    DR.run(id, ignored, DR.seedFor(preview.chance, false));
    const routine = FBDATA.deedRoutines.mediate;
    const won = DR.copy({ dip:3 }), lost = DR.copy({ dip:3 });
    DR.run('mediate', won, DR.seedFor(0.05, true));
    DR.run('mediate', lost, DR.seedFor(0.05, false));
    return {
      shown:shown, chance:preview.chance, expected:DR.expected(probe, 0.2, 'int', 0.05),
      policy:Object.prototype.hasOwnProperty.call(FBDATA.actionPolicies, 'mediate'),
      routine:[routine.chance.base, routine.chance.terms[0].perPoint, routine.success.training.chance,
        routine.success.effects.prestige, routine.success.effects.popularOpinion, routine.failure.effects.prestige],
      heeded:{ piety:heeded.player.piety, priestWarmer:FB.standingOf(heeded, { kind:'character', id:priest.id }) > before,
        queued:(heeded.eventQueue || []).some(function (item) { return item.id === 'dune_counsel_rumor'; }), news:DR.lastNews(heeded) },
      ignored:{ piety:ignored.player.piety,
        queued:(ignored.eventQueue || []).some(function (item) { return item.id === 'dune_counsel_rumor'; }), news:DR.lastNews(ignored) },
      mediate:{ won:[won.player.prestige, won.chars[won.player.charId].skills.dip], lost:[lost.player.prestige, lost.chars[lost.player.charId].skills.dip] }
    };
  });
  expect(result.shown).toBe(true);
  expect(result.chance).toBeCloseTo(result.expected, 10);
  expect(result.policy).toBe(false);
  expect(result.routine).toEqual([0.05, 0, 1, 9, 0, -7]);
  expect(result.heeded).toEqual({ piety:44, priestWarmer:true, queued:false, news:'news.action.dune_counsel_heeded' });
  expect(result.ignored).toEqual({ piety:40, queued:true, news:'news.action.dune_counsel_ignored' });
  expect(result.mediate).toEqual({ won:[49, 4], lost:[33, 3] });
});

test('malformed deed routines, legacy policies and focus operations reject before any change', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo);
  const result = await page.evaluate(function () {
    const before = JSON.stringify([FBDATA, FB.englishMessages()]), rng = FB.getRngState(), uid = FB.getUidCounter();
    const deed = { id:'e2e_chance', handler:'declarative_deed', label:'Try your luck', desc:'A test of chance.',
      order:213, group:'life', cooldownDays:0, spendsDay:false };
    const good = { chance:{ base:0.5 }, success:{ effects:{ prestige:1 } }, failure:{ effects:{ prestige:-1 } } };
    function routine(patch, omit) {
      const record = Object.assign({}, good, patch);
      if (omit) delete record[omit];
      return { deeds:[deed], deedRoutines:{ e2e_chance:record } };
    }
    const faults = {
      valid:FB.mods.validate(routine({})),
      flatAndBranch:FB.mods.validate(routine({ effects:{ piety:1 } })),
      missingFailure:FB.mods.validate(routine({}, 'failure')),
      termKind:FB.mods.validate(routine({ chance:{ base:0.5, terms:[{ kind:'flag', id:'dip', perPoint:0.01 }] } })),
      termSkill:FB.mods.validate(routine({ chance:{ base:0.5, terms:[{ kind:'skill', id:'luck', perPoint:0.01 }] } })),
      chanceBase:FB.mods.validate(routine({ chance:{ base:1.5 } })),
      standingRole:FB.mods.validate(routine({ success:{ standing:{ role:'pope', create:false, amount:2 } } })),
      trainingSkill:FB.mods.validate(routine({ success:{ training:{ skill:'luck', chance:0.5 } } })),
      branchField:FB.mods.validate(routine({ failure:{ custom:'run' } })),
      branchEvent:FB.mods.validate(routine({ failure:{ queueEvent:'no_such_event' } })),
      policyPath:FB.mods.validate(routine({ policyFields:{ odds:'chance.missing' } })),
      legacyField:FB.mods.validate({ actionPolicies:{ mediate:{ successBase:0.5, luck:1 } } }),
      legacyBounds:FB.mods.validate({ actionPolicies:{ mediate:{ successBase:2 } } }),
      legacyBoth:FB.mods.validate({ actionPolicies:{ mediate:{ successBase:0.5 } },
        deedRoutines:{ mediate:FBDATA.deedRoutines.mediate } }),
      legacyValid:FB.mods.validate({ actionPolicies:{ mediate:{ successBase:0.5 } } }),
      focusKind:FB.mods.validate({ focusRoutines:{ pray:[{ kind:'conjure', amount:1 }] } })
    };
    return {
      faults:faults,
      kinds:FB.focusRoutineOperationKinds(),
      pure:before === JSON.stringify([FBDATA, FB.englishMessages()]) && rng === FB.getRngState() && uid === FB.getUidCounter()
    };
  });
  const f = result.faults;
  expect(f.valid).toEqual([]);
  expect(f.legacyValid).toEqual([]);
  expect(f.flatAndBranch.join(' ')).toContain('deedRoutines.e2e_chance keeps its effects, events and news on its success and failure branches.');
  expect(f.missingFailure.join(' ')).toContain('deedRoutines.e2e_chance.failure needs a branch record.');
  expect(f.termKind.join(' ')).toContain('deedRoutines.e2e_chance.chance.terms[0] needs a skill modifier.');
  expect(f.termSkill.join(' ')).toContain('deedRoutines.e2e_chance.chance.terms[0] names an unknown skill.');
  expect(f.chanceBase.join(' ')).toContain('deedRoutines.e2e_chance.chance.base is out of bounds.');
  expect(f.standingRole.join(' ')).toContain('deedRoutines.e2e_chance.success.standing needs a supported role and boolean create.');
  expect(f.trainingSkill.join(' ')).toContain('deedRoutines.e2e_chance.success.training.skill is unknown.');
  expect(f.branchField.join(' ')).toContain('deedRoutines.e2e_chance.failure.custom is unsupported.');
  expect(f.branchEvent.join(' ')).toContain('deedRoutines.e2e_chance.failure.queueEvent is unknown.');
  expect(f.policyPath.join(' ')).toContain('deedRoutines.e2e_chance.policyFields.odds needs a numeric routine path.');
  expect(f.legacyField.join(' ')).toContain('actionPolicies.mediate.luck is unsupported.');
  expect(f.legacyBounds.join(' ')).toContain('deedRoutines.mediate.chance.base is out of bounds.');
  expect(f.legacyBoth.join(' ')).toContain('actionPolicies.mediate');
  expect(f.focusKind.join(' ')).toContain('focusRoutines.pray[0].kind is unknown.');
  expect(result.kinds).toEqual(expect.arrayContaining(['resource', 'research', 'health', 'countySupport',
    'followers', 'standing', 'trait', 'training']));
  expect(result.pure).toBe(true);
});
