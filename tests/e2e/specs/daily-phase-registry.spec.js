'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { openTitle, openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { scanSource } = require('../support/source-literals');

dependsOnRuntime(__filename, [
  'js/place_names.js',
  'index.html', 'js/main.js', 'js/day_phases.js', 'js/systems.js', 'js/util.js',
  'js/events.js', 'js/intrigue.js', 'js/world.js', 'js/fiscal.js', 'js/save.js', 'js/save_v4.js',
  'js/ui_misc.js', 'js/music.js', 'js/model.js', 'js/modifiers.js', 'js/authority.js'
]);
const root = path.resolve(__dirname, '../../..');

test('registered phase order, cadence and mode match the documented list',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    const doc = fs.readFileSync(path.join(root, 'docs/designs/time.md'), 'utf8');
    const rows = Array.from(doc.matchAll(/^\| (\d+) \| `([^`]+)` \| `(daily|seasonBoundary|newYear)` \| `(play|observe|both)` \|$/gm))
      .map(function (m) { return { order:Number(m[1]), id:m[2], cadence:m[3], mode:m[4] }; });
    expect(rows.length).toBe(127);
    expect(await page.evaluate(function () {
      return FB.dayPhases.list().map(function (p) {
        if (!(p.condition === null || typeof p.condition === 'function') || typeof p.run !== 'function') {
          throw new Error('Missing phase condition or implementation: ' + p.id);
        }
        return { order:p.order, id:p.id, cadence:p.cadence, mode:p.mode };
      });
    })).toEqual(rows);
  });

test('registration is ordered, detached and pure; cadence, mode, conditions and stop control dispatch',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    expect(await page.evaluate(function () {
      const D = FB.dayPhases, before = JSON.stringify(FBDATA);
      const state = FB.state, observing = FB.game.observe, rng = FB.getRngState(), uid = FB.getUidCounter();
      const original = D.list(), firstId = original[0].id;
      original[0].id = 'changed'; original[0].order = -100;
      const detached = D.list()[0].id === firstId && D.list()[0].order === 10;
      let trace = [];
      function phase(id, order, cadence, mode, condition, run) {
        return { id:id, order:order, cadence:cadence, mode:mode, condition:condition,
          run:run || function () { trace.push(id); } };
      }
      const declaration = phase('test.daily', 1, 'daily', 'both', null);
      D.register(phase('test.year', 4, 'newYear', 'both', null));
      D.register(declaration);
      declaration.order = -1; declaration.run = function () { throw new Error('Aliased declaration.'); };
      D.register(phase('test.season', 3, 'seasonBoundary', 'both', null));
      D.register(phase('test.play', 2, 'daily', 'play', null));
      D.register(phase('test.observe', 2.1, 'daily', 'observe', null));
      D.register(phase('test.unavailable', 2.2, 'daily', 'both', function () { return false; }));
      D.register(phase('test.stop', 9, 'daily', 'both', null, function (s, p, c) { c.stop(undefined); }));
      D.register(phase('test.unreachable', 9.5, 'daily', 'both', null));
      const count = D.list().length;
      let rejected = 0;
      [
        phase('test.daily', 5, 'daily', 'both', null),
        phase('test.duplicateOrder', 1, 'daily', 'both', null),
        phase('test.badCadence', 5, 'weekly', 'both', null),
        phase('test.badMode', 5, 'daily', 'unknown', null),
        phase('test.badCondition', 5, 'daily', 'both', true),
        Object.assign(phase('test.badRun', 5, 'daily', 'both', null), { run:null }),
        phase('test.badOrder', Infinity, 'daily', 'both', null)
      ].forEach(function (p) { try { D.register(p); } catch (error) { rejected++; } });
      const pure = FB.state === state && JSON.stringify(FBDATA) === before &&
        FB.getRngState() === rng && FB.getUidCounter() === uid;
      // Boundary setup is test-local and runs before all production phases.
      D.register(phase('test.boundaries', 0, 'daily', 'both', null, function (s, p, c) {
        c.seasonBoundary = s.testSeason; c.newYear = s.testYear;
      }));
      const runs = [];
      [false, true].forEach(function (observe) {
        FB.game.observe = observe;
        [
          { testSeason:false, testYear:false },
          { testSeason:true, testYear:false },
          { testSeason:true, testYear:true }
        ].forEach(function (boundary) {
          FB.state = Object.assign({ player:{} }, boundary);
          trace = [];
          const result = D.run();
          runs.push({ trace:trace, blocked:result === undefined });
        });
      });
      FB.state = state;
      FB.game.observe = observing;
      return { detached:detached, rejected:rejected, atomic:D.list().length === count + 1,
        pure:pure, runs:runs };
    })).toEqual({
      detached:true, rejected:7, atomic:true, pure:true,
      runs:[
        { trace:['test.daily', 'test.play'], blocked:true },
        { trace:['test.daily', 'test.play', 'test.season'], blocked:true },
        { trace:['test.daily', 'test.play', 'test.season', 'test.year'], blocked:true },
        { trace:['test.daily', 'test.observe'], blocked:true },
        { trace:['test.daily', 'test.observe', 'test.season'], blocked:true },
        { trace:['test.daily', 'test.observe', 'test.season', 'test.year'], blocked:true }
      ]
    });
  });

test('a day done phase by phase matches a whole day and names one read token only inside phases',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    const whole = ['open', 'prepare', 'ready', 'open', 'prepare', 'ready', 'stop', 'nested', 'stop'];
    expect(await page.evaluate(function () {
      const D = FB.dayPhases, state = FB.state, outer = FB.dayRead;
      let trace = [], reads = [];
      function phase(id, order, cadence, condition, run) {
        D.register({ id:'test.' + id, order:order, cadence:cadence, mode:'both',
          condition:condition && function (s) { reads.push(FB.dayRead); return condition(s); },
          run:function (s, p, c) { reads.push(FB.dayRead); if (run) run(s, c); trace.push(id); } });
      }
      phase('open', 1, 'daily', null, function (s, c) {
        c.seasonBoundary = true;
        if (s.registerLate) { s.registerLate = false; phase('late', 2.5, 'daily', null); }
      });
      phase('prepare', 2, 'daily', null, function (s) { s.ready = true; });
      // Only true because the phase before it has already run.
      phase('ready', 3, 'seasonBoundary', function (s) { return s.ready; });
      phase('nested', 4, 'daily', function (s) { return !s.nested; }, function (s) { s.nested = true; D.run(); });
      phase('fail', 5, 'daily', function (s) { return s.fail; }, function () { throw new Error('Phase failed.'); });
      phase('stop', 6, 'daily', null, function (s, c) { c.stop('done'); });
      phase('unreachable', 7, 'daily', null);
      function begin(extra) {
        trace = []; reads = [];
        FB.state = Object.assign({ player:{} }, extra);
      }
      function oneToken() { return reads.every(function (read) { return read && read === reads[0]; }); }
      try {
        FB.dayRead = null;
        begin();
        const run = { result:D.run(), trace:trace, oneToken:oneToken(), restored:FB.dayRead === null };
        const runToken = reads[0];

        begin({ nested:true });
        const partial = D.start();
        D.step(partial);
        const rest = { before:trace.slice(), result:D.finish(partial), trace:trace };

        begin({ nested:true, fail:true });
        const failing = D.start();
        let thrown = false;
        try { D.finish(failing); } catch (error) { thrown = error.message === 'Phase failed.'; }
        const failed = { thrown:thrown, restored:FB.dayRead === null, more:D.step(failing), trace:trace };

        begin({ registerLate:true });
        const day = D.start(), idle = trace.length === 0 && FB.dayRead === null, steps = [];
        // Whether the next phase in line is seasonal, asked without its condition.
        let asked = false;
        function seasonalNext() {
          const before = reads.length, answer = D.seasonalNext(day);
          asked = asked || reads.length !== before;
          return answer;
        }
        const seasonal = [seasonalNext()];
        let more = true, restored = true;
        while (more) {
          more = D.step(day);
          restored = restored && FB.dayRead === null;
          steps.push(trace.length);
          seasonal.push(seasonalNext());
        }
        const stepped = { idle:idle, steps:steps, seasonal:seasonal, asked:asked, restored:restored, oneToken:oneToken(),
          ownToken:reads[0] !== runToken, again:D.step(day), result:D.finish(day), trace:trace };
        return { run:run, rest:rest, failed:failed, stepped:stepped };
      } finally { FB.state = state; FB.dayRead = outer; }
    })).toEqual({
      run:{ result:'done', trace:whole, oneToken:true, restored:true },
      rest:{ before:['open'], result:'done', trace:['open', 'prepare', 'ready', 'stop'] },
      failed:{ thrown:true, restored:true, more:false, trace:['open', 'prepare', 'ready'] },
      // The late phase joins only the nested day, which starts after it registers.
      stepped:{ idle:true, steps:[1, 2, 3, 9, 10], seasonal:[false, false, true, false, false, false], asked:false, restored:true, oneToken:true, ownToken:true,
        again:false, result:'done',
        trace:['open', 'prepare', 'ready', 'open', 'prepare', 'late', 'ready', 'stop', 'nested', 'stop'] }
    });
  });

test('a long phase goes on piece by piece without being asked again, and only when the day allows it',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    expect(await page.evaluate(function () {
      const D = FB.dayPhases, state = FB.state;
      let trace = [], asked = 0, failAt = 0;
      function add(id, order, cadence, condition, run) {
        D.register({ id:'test.' + id, order:order, cadence:cadence, mode:'both', condition:condition, run:run });
      }
      add('open', 1, 'daily', null, function (s, p, c) { c.seasonBoundary = c.newYear = true; trace.push('open'); });
      add('long', 2, 'newYear', function () { asked++; return true; }, function (s, p, c) {
        s.pieces = (s.pieces || 0) + 1;
        if (s.pieces === failAt) throw new Error('Piece failed.');
        trace.push('long ' + s.pieces);
        c.unfinished = c.inPieces && s.pieces < 3;
      });
      add('stop', 3, 'daily', null, function (s, p, c) { trace.push('stop'); c.stop('done'); });
      function begin() { trace = []; asked = 0; FB.state = { player:{} }; }
      try {
        begin();
        const whole = { result:D.run(), trace:trace, asked:asked };

        begin();
        const day = D.start(undefined, undefined, true), seasonal = [];
        while (D.step(day)) seasonal.push(D.seasonalNext(day));
        const pieces = { result:D.finish(day), trace:trace, asked:asked, seasonal:seasonal };

        begin();
        const rest = D.start(undefined, undefined, true);
        D.step(rest); D.step(rest);
        const finished = { before:trace.slice(), result:D.finish(rest), trace:trace };

        begin(); failAt = 2;
        const failing = D.start(undefined, undefined, true);
        let thrown = false;
        try { D.finish(failing); } catch (error) { thrown = error.message === 'Piece failed.'; }
        const failed = { thrown:thrown, more:D.step(failing), trace:trace };
        return { whole:whole, pieces:pieces, finished:finished, failed:failed };
      } finally { FB.state = state; }
    })).toEqual({
      whole:{ result:'done', trace:['open', 'long 1', 'stop'], asked:1 },
      pieces:{ result:'done', trace:['open', 'long 1', 'long 2', 'long 3', 'stop'], asked:1,
        seasonal:[true, true, true, false] },
      finished:{ before:['open', 'long 1'], result:'done', trace:['open', 'long 1', 'long 2', 'long 3', 'stop'] },
      failed:{ thrown:true, more:false, trace:['open', 'long 1'] }
    });
  });

test('a day left open is finished before anything outside acts on the campaign or stores it',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(async function () {
      const G = FB.game, s = FB.state, D = FB.dayPhases;
      const opts = { liveTick:true, deferUi:true }, always = function () { return true; };
      const rows = {}, seen = [];
      G.auto.all = true;
      s.eventQueue = []; s.slotDays = [];
      G.setPaused(true); FB.ui.closeModal();
      // Late in every day, before its events can end it: counts the days completed.
      let ended = 0, fail = false;
      D.register({ id:'test.ended', order:1165, cadence:'daily', mode:'play', condition:null,
        run:function () {
          seen.push(G.dayOpen());
          if (fail) { fail = false; throw new Error('Phase failed.'); }
          G.finishOpenDay(); // no effect from inside a phase
          ended++;
        } });
      function leaveOpen() {
        // Past calendar.advance, so that half a day is visible in the date.
        const turn = s.turn;
        let calls = 0;
        while (s.turn === turn && calls++ < 200) {
          if (G.passDay(opts, always) !== 'open') throw new Error('The day did not stay open.');
        }
        if (!G.dayOpen()) throw new Error('No open day.');
        return { turn:s.turn, ended:ended };
      }
      function settled(name, before, days) {
        rows[name] = !G.dayOpen() && ended === before.ended + days && s.turn === before.turn + days - 1;
      }
      function freeOfInput() {
        return new Promise(function (resolve) { setTimeout(function () { setTimeout(function () {
          setTimeout(resolve, 20); }, 20); }, 20); });
      }

      const stepped = leaveOpen();
      let calls = 0, last = 'open';
      while (last === 'open' && calls++ < 200) last = G.passDay(opts, always);
      settled('goes on', stepped, 1);
      rows.result = last;

      const actions = {
        pause:function () { G.setPaused(true); },
        serialize:function () { FB.save.serialize(); },
        autosave:function () { FB.save.autosave(); }
      };
      for (const name of Object.keys(actions)) {
        const before = leaveOpen();
        actions[name]();
        settled(name, before, 1);
        // The result still reaches the caller that left the day open.
        rows[name + ' result'] = G.passDay(opts, always) === 'day' && ended === before.ended + 1;
      }
      const other = leaveOpen();
      G.passDay({ skipFocus:true, deferUi:true });
      settled('another day', other, 2);
      G.passDay(opts, always);

      const inputs = { pointerdown:new Event('pointerdown', { bubbles:true }),
        keydown:new KeyboardEvent('keydown', { key:'Shift', bubbles:true }) };
      for (const name of Object.keys(inputs)) {
        const before = leaveOpen();
        document.body.dispatchEvent(inputs[name]);
        settled(name, before, 1);
        const held = G.passDay(opts, always) === 'open' && !G.dayOpen() && ended === before.ended + 1;
        await freeOfInput();
        rows[name + ' holds'] = held && G.passDay(opts, always) === 'day' && ended === before.ended + 1;
      }
      // F held down during the skip it started; without one it would begin a skip.
      const repeated = leaveOpen();
      G.fastForwarding = true;
      try { document.body.dispatchEvent(new KeyboardEvent('keydown', { key:'f', repeat:true, bubbles:true })); }
      finally { G.fastForwarding = false; }
      rows['repeated F'] = G.dayOpen();
      G.finishOpenDay();
      settled('finish', repeated, 1);
      G.passDay(opts, always);

      leaveOpen();
      fail = true; G.paused = false;
      let thrown = '';
      try { FB.save.autosave(); } catch (error) { thrown = error.message; }
      rows.failure = thrown === 'Phase failed.' && !G.dayOpen() && G.paused;

      leaveOpen();
      FB.state = null;
      rows['other campaign'] = !G.dayOpen();
      FB.state = s;
      G.finishOpenDay();
      rows['closed to its own phases'] = seen.every(function (open) { return !open; });
      return rows;
    });
    expect(result).toEqual({
      'goes on':true, result:'day', pause:true, 'pause result':true, serialize:true,
      'serialize result':true, autosave:true, 'autosave result':true, 'another day':true,
      pointerdown:true, 'pointerdown holds':true, keydown:true, 'keydown holds':true,
      'repeated F':true, finish:true, failure:true, 'other campaign':true,
      'closed to its own phases':true
    });
  });

test('preflight blockers stop before focus, date, RNG, UID or campaign mutation',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    expect(await page.evaluate(function () {
      const G = FB.game, s = FB.state, cases = [];
      G.setPaused(true); FB.ui.closeModal();
      function blocked(name, setup, opts) {
        const undo = [];
        function patch(object, key, value) {
          const original = object[key];
          undo.push(function () { object[key] = original; }); object[key] = value;
        }
        setup(patch);
        const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
        try {
          const result = G.passDay(opts);
          cases.push({ name:name, blocked:result === undefined, unchanged:JSON.stringify(FB.state) === before,
            rng:FB.getRngState() === rng, uid:FB.getUidCounter() === uid });
        } finally { undo.reverse().forEach(function (restore) { restore(); }); }
      }
      function noPublicDecisions(patch) {
        patch(FB, 'papacyPendingDecision', function () { return null; });
        patch(FB, 'greatHolyWarSettlementNeedsPlayer', function () { return false; });
      }
      blocked('no state', function (patch) { patch(FB, 'state', null); });
      blocked('dead player', function (patch) { patch(s.player, 'dead', true); });
      blocked('events busy', function (patch) { patch(FB.ui, 'eventsBusy', function () { return true; }); });
      blocked('travel picker', function (patch) { patch(FB.ui, 'travelPickerOpen', function () { return true; }); });
      let papalShown = 0, holyShown = 0, pauses = 0, commits = 0;
      blocked('papal decision', function (patch) {
        patch(FB, 'systemAvailable', function () { return true; });
        patch(FB, 'papacyPendingDecision', function () { return { id:'pending' }; });
        patch(G, 'setPaused', function (value) { if (value) pauses++; });
        patch(FB.ui, 'showPapacy', function () { papalShown++; });
      });
      blocked('holy war settlement', function (patch) {
        noPublicDecisions(patch);
        patch(FB, 'greatHolyWarSettlementNeedsPlayer', function () { return true; });
        patch(G, 'setPaused', function (value) { if (value) pauses++; });
        patch(FB.ui, 'showGreatHolyWarSettlement', function () { holyShown++; });
      });
      blocked('rejected production', function (patch) {
        noPublicDecisions(patch);
        patch(FB.production, 'commitDay', function () { commits++; return false; });
      }, { skipFocus:true, productionAction:{} });
      blocked('conflicting actions', function (patch) {
        noPublicDecisions(patch);
        patch(FB.production, 'commitDay', function () { commits++; return true; });
      }, { skipFocus:true, productionAction:{}, householdAction:{} });
      blocked('rejected household', function (patch) {
        noPublicDecisions(patch);
        patch(FB.householdStories, 'commitDay', function () { commits++; return false; });
      }, { skipFocus:true, householdAction:{} });
      blocked('observer action', function (patch) {
        noPublicDecisions(patch); patch(G, 'observe', true);
        patch(FB.production, 'commitDay', function () { commits++; return true; });
      }, { skipFocus:true, productionAction:{} });
      return { cases:cases, papalShown:papalShown, holyShown:holyShown, pauses:pauses, commits:commits };
    })).toEqual({
      cases:['no state', 'dead player', 'events busy', 'travel picker', 'papal decision',
        'holy war settlement', 'rejected production', 'conflicting actions', 'rejected household', 'observer action']
        .map(function (name) { return { name:name, blocked:true, unchanged:true, rng:true, uid:true }; }),
      papalShown:1, holyShown:1, pauses:2, commits:2
    });
  });

['intrigue', 'yearly life'].forEach(function (cause) {
  test(cause + ' death stops all remaining phases at its existing boundary',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      await startDeterministicGame(page);
      const result = await page.evaluate(function (cause) {
        const G = FB.game, s = FB.state, calls = [];
        G.setPaused(true); G.auto.all = true; FB.ui.closeModal();
        s.turn = cause === 'intrigue' ? 89 : 359;
        s.date = { year:867, season:cause === 'intrigue' ? 0 : 3, day:90 };
        if (cause === 'yearly life') s.chars[s.player.charId].born = 760; // guaranteed ordinary age mortality
        const undo = [];
        function observe(object, key, label) {
          const original = object[key];
          object[key] = function () { calls.push(label); return original.apply(this, arguments); };
          undo.push(function () { object[key] = original; });
        }
        observe(FB, 'marketSeason', 'market');
        observe(FB, 'fiscalDay', 'fiscalDay');
        observe(FB, 'armyTick', 'armies');
        observe(FB, 'pickDailyEvents', 'events');
        const autosave = FB.save.autosave;
        FB.save.autosave = function () { calls.push(s.player.dead ? 'dead save' : 'living save'); return autosave.apply(this, arguments); };
        const intrigue = FB.intrigueSeason;
        if (cause === 'intrigue') FB.intrigueSeason = function () { s.player.dead = true; calls.push('intrigue death'); };
        try { return { result:G.passDay(), dead:s.player.dead, turn:s.turn, calls:calls }; }
        finally {
          FB.intrigueSeason = intrigue; FB.save.autosave = autosave;
          undo.reverse().forEach(function (restore) { restore(); });
        }
      }, cause);
      // fiscalSeason settles fiscalDay internally before the living autosave.
      // A later top-level fiscalDay, army or event call would add another entry.
      expect(result).toEqual({ result:'dead', dead:true, turn:cause === 'intrigue' ? 90 : 360,
        calls:cause === 'intrigue' ? ['intrigue death'] : ['market', 'fiscalDay', 'living save'] });
    });
});

/* A skip may wait after each death of the year. The registered phase is run as
   the dispatcher runs it, first whole and then piece by piece. */
test('a yearly life done death by death ends like one done at once, also when the protagonist dies',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const G = FB.game, D = FB.dayPhases, runDay = D.run, kill = FB.killChar, support = FB.countySupportYear;
      const phase = D.list().find(function (row) { return row.id === 'play.yearlyLife'; });
      G.setPaused(true); FB.ui.closeModal();
      // The year end is a private helper of the clock, handed to every day.
      let helpers = null;
      D.run = function (opts, given) { helpers = given; };
      try { G.passDay({}); } finally { D.run = runDay; }
      const first = FB.state, me = first.chars[first.player.charId], elders = [];
      for (let i = 0; i < 40; i++) {
        elders.push(FB.makeCharacter(first, { sex:i % 2 ? 'f' : 'm', culture:me.culture,
          religion:me.religion, born:784, traits:[] }).id);
      }
      me.born = 840; me.health = 8;
      first.turn = 360; first.date = { year:868, season:0, day:1 };
      const saved = FB.save.serialize();
      function run(inPieces, old) {
        FB.save.restore(JSON.parse(saved));
        const s = FB.state, context = { game:G, helpers:helpers, inPieces:inPieces, unfinished:false,
          annualContext:null, work:null };
        let calls = 0, killed = 0, most = 0, drift = [];
        if (old) s.chars[s.player.charId].born = 760; // guaranteed ordinary age mortality
        FB.killChar = function () { killed++; return kill.apply(FB, arguments); };
        FB.countySupportYear = function () { drift.push(killed); return support.apply(FB, arguments); };
        let before = 0;
        do {
          context.unfinished = false; before = killed;
          phase.run(s, s.player, context);
          calls++; most = Math.max(most, killed - before);
        } while (context.unfinished && calls < 5000);
        return { calls:calls, killed:killed, most:most, drift:drift, dead:!!s.player.dead,
          gone:elders.filter(function (id) { return s.chars[id].dead; }).length,
          state:JSON.stringify(s), rng:FB.getRngState(), uid:FB.getUidCounter() };
      }
      function same(a, b) { return a.state === b.state && a.rng === b.rng && a.uid === b.uid; }
      try {
        const whole = run(false), pieces = run(true), oldWhole = run(false, true), oldPieces = run(true, true);
        return { whole:whole.calls, pieces:pieces.calls, killed:[whole.killed, pieces.killed], gone:pieces.gone,
          most:pieces.most, drift:[whole.drift, pieces.drift], dead:[whole.dead, pieces.dead],
          same:same(whole, pieces), oldDead:[oldWhole.dead, oldPieces.dead],
          oldKilled:[oldWhole.killed, oldPieces.killed], oldDrift:[oldWhole.drift, oldPieces.drift],
          oldSame:same(oldWhole, oldPieces) };
      } finally { FB.killChar = kill; FB.countySupportYear = support; }
    });
    expect(result.whole).toBe(1);
    expect(result.gone).toBeGreaterThan(2);
    expect(result.pieces).toBeGreaterThan(result.gone);
    expect(result.killed[0]).toBe(result.killed[1]);
    // The yearly drift comes once, after the last death.
    expect(result.drift).toEqual([[result.killed[0]], [result.killed[0]]]);
    expect(result).toMatchObject({ most:1, dead:[false, false], same:true,
      oldDead:[true, true], oldKilled:[0, 0], oldDrift:[[], []], oldSame:true });
  });

test('manual deeds, recurring deeds and travel keep the existing focus branches',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    expect(await page.evaluate(function () {
      const G = FB.game, s = FB.state, calls = [];
      G.setPaused(true); FB.ui.closeModal();
      const tick = FB.tickFocus, validate = FB.validateFocus, completed = FB.noteDeedCompleted;
      const recurring = FB.autoRecurringDeed;
      const travel = s.player.travel, auto = G.auto;
      FB.tickFocus = function () { calls.push('tick'); };
      FB.validateFocus = function () { calls.push('validate'); };
      FB.noteDeedCompleted = function () { calls.push('completed'); };
      FB.autoRecurringDeed = function () { calls.push('recurring'); return true; };
      // Stop immediately after focus, before social work or calendar advancement.
      FB.dayPhases.register({ id:'test.afterFocus', order:125, cadence:'daily', mode:'both',
        condition:null, run:function (s, p, c) { c.stop('probe'); } });
      try {
        G.auto = null;
        G.passDay();
        G.passDay({ skipFocus:true });
        G.auto = { recurringDeeds:{} };
        G.passDay();
        G.auto = null; s.player.travel = {};
        G.passDay();
        return calls;
      } finally {
        FB.tickFocus = tick; FB.validateFocus = validate; FB.noteDeedCompleted = completed;
        FB.autoRecurringDeed = recurring; s.player.travel = travel; G.auto = auto;
      }
    })).toEqual(['tick', 'completed', 'validate', 'recurring', 'validate']);
  });

test('refresh options and visible, autoresolved and empty event batches keep one completion path',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    expect(await page.evaluate(function () {
      const G = FB.game, results = [], calls = [];
      G.setPaused(true); FB.ui.closeModal();
      const pick = FB.pickDailyEvents, run = FB.ui.runEvents, after = G.afterEvents, refresh = FB.ui.refresh;
      const observing = G.observe;
      let events = [{}], visible = true;
      FB.pickDailyEvents = function () { calls.push('pick'); return events; };
      FB.ui.runEvents = function (batch, opts) { calls.push('events:' + opts.syncRulers); return visible; };
      G.afterEvents = function (opts) { calls.push('after:' + opts.syncRulers + ':' + opts.liveTick + ':' + opts.deferUi); };
      FB.ui.refresh = function (opts) { calls.push(opts && opts.liveTick ? 'refresh:live' : 'refresh:ordinary'); };
      function pass(opts) {
        calls.length = 0;
        results.push({ result:G.passDay(opts), calls:calls.slice() });
      }
      try {
        pass({ liveTick:true });
        visible = false;
        pass();
        events = [];
        pass({ liveTick:true, deferUi:true });
        G.observe = true;
        pass({ liveTick:true });
        pass({ deferUi:true });
        return results;
      } finally {
        FB.pickDailyEvents = pick; FB.ui.runEvents = run; G.afterEvents = after; FB.ui.refresh = refresh;
        G.observe = observing;
      }
    })).toEqual([
      { result:'event', calls:['pick', 'refresh:live', 'events:false'] },
      { result:'day', calls:['pick', 'refresh:ordinary', 'events:false'] },
      { result:'day', calls:['pick', 'after:false:true:true'] },
      { result:'day', calls:['refresh:live'] },
      { result:'day', calls:[] }
    ]);
  });

test('scheduler extraction preserves exact reviewed quoted-id counts in both engine files', function () {
  const entries = JSON.parse(fs.readFileSync(path.join(root,
    'tests/e2e/fixtures/engine-ids/content-id-allowlist.json'), 'utf8')).hooks;
  ['js/main.js', 'js/day_phases.js'].forEach(function (file) {
    const counts = new Map();
    scanSource(fs.readFileSync(path.join(root, file), 'utf8')).literals.forEach(function (row) {
      counts.set(row.value, (counts.get(row.value) || 0) + 1);
    });
    entries.forEach(function (entry) {
      expect(counts.get(entry.id) || 0, file + ': ' + entry.id).toBe((entry.uses || {})[file] || 0);
    });
  });
});
