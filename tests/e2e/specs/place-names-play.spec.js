'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/map_data.js',
  'data/technology.js',
  'js/place_names.js',
  'js/balance.js',
  'js/day_phases.js',
  'js/mapview.js',
  'js/authority.js',
  'js/main.js',
  'js/world.js',
  'js/save.js',
  'js/save_v4.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle, prepareGameContent } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { useSimpleMap } = require('../support/game/map-detail');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');
const waitsMod = require('../fixtures/authoring/place-names-waits.json');
const ageingMod = require('../fixtures/authoring/place-names-ageing.json');

test.describe.configure({ mode:'parallel' });

/* Helpers inside the page. A long wait is staged by moving the day its clock
   began; days() runs the registered phase alone, a few days at a time. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.ui.closeModal();
    const phase = FB.dayPhases.list().filter(function (p) { return p.id === 'world.placeNames'; })[0];
    window.PLACES = {
      phase:phase,
      /* Every county each day, so a case can name the exact day. */
      everyDay:function () { FBDATA.balance.placeNameChecksPerDay = 1000; },
      days:function (count) {
        for (let i = 0; i < count; i++) { FB.state.turn++; phase.run(FB.state, FB.state.player, {}); }
      },
      rule:function (county, realm) { FB.state.owner[county] = realm; },
      /* The wait of this many years ends on the second day from now. */
      nearlyDone:function (county, years) { FB.state.placeNames[county].since = FB.state.turn + 2 - years * 360; },
      shown:function (county) {
        return [FB.world.byId[county].name, FB.settlementDisplayName(FB.state, county, 0)];
      },
      row:function (county) {
        const rows = FB.state.placeNames;
        return rows && rows[county] ? JSON.parse(JSON.stringify(rows[county])) : null;
      },
      group:function (realm) {
        return FB.placeNames.groupOf(FB.political.governingIdentity(FB.state, realm).eliteCultureId,
          FB.state, FB.state.date.year);
      }
    };
  });
}
async function startPlay(page, info) {
  await openTitle(page, info);
  await startDeterministicGame(page);
  await addHelpers(page);
}

test('a lasting new ruler’s name takes over after 25 years, and realm names and old lines stay', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES, rng = FB.getRngState(), uid = FB.getUidCounter();
    function kept() {
      return JSON.stringify([s.chronicle, s.log, Object.keys(s.realms).map(function (id) { return s.realms[id].name; }),
        Object.keys(s.chars).map(function (id) { return s.chars[id].dyn; })]);
    }
    const shared = JSON.stringify([FBDATA.provinces, FBDATA.placeNames, FBDATA.bookmarks['867']]);
    const before = kept(), out = { groups:[P.group('asturias'), P.group('cordoba')], open:P.shown('toledo') };
    P.everyDay();
    P.rule('toledo', 'asturias');
    P.days(1);
    out.clock = P.row('toledo');
    out.turn = s.turn;
    P.nearlyDone('toledo', 25);
    P.days(1);
    out.dayBefore = P.shown('toledo');
    P.days(1);
    out.after = P.shown('toledo');
    out.record = P.row('toledo');
    P.days(1);
    out.still = P.row('toledo');
    out.kept = kept() === before;
    out.shared = shared === JSON.stringify([FBDATA.provinces, FBDATA.placeNames, FBDATA.bookmarks['867']]);
    out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
    return out;
  });
  expect(result).toEqual({ groups:['iberian_romance', 'arabic'], open:['Tulaytula', 'Tulaytula'],
    clock:{ group:'iberian_romance', since:result.turn }, turn:result.turn,
    dayBefore:['Tulaytula', 'Tulaytula'], after:['Toledo', 'Toledo'], record:{ entry:'romance' }, still:{ entry:'romance' },
    kept:true, shared:true, pure:true });
});

test('the wait is five years where the local people share the ruler’s name group', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES, out = {};
    P.everyDay();
    s.placeNames = { toledo:{ entry:'romance' } };
    FB.placeNames.adopt(s);
    out.staged = P.shown('toledo');
    out.people = FB.placeNames.groupOf(FB.countyCulture(s, 'toledo'), s, s.date.year);
    P.rule('toledo', 'cordoba');
    P.days(1);
    out.clock = P.row('toledo').group;
    P.nearlyDone('toledo', 5);
    P.days(1);
    out.dayBefore = P.shown('toledo');
    P.days(1);
    out.after = P.shown('toledo');
    // Back at its starting name, the record keeps only the name it left.
    out.record = P.row('toledo');
    return out;
  });
  expect(result).toEqual({ staged:['Toledo', 'Toledo'], people:'arabic', clock:'arabic',
    dayBefore:['Toledo', 'Toledo'], after:['Tulaytula', 'Tulaytula'], record:{ former:['romance'] } });
});

test('a ruler with no name of its own for the county leaves the name and stops the clock', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const P = window.PLACES, out = { frankish:P.group('west_francia') };
    P.everyDay();
    out.open = [P.shown('urgell'), P.shown('toledo')];
    P.rule('urgell', 'cordoba');       // no Arabic name is recorded for Urgell
    P.rule('toledo', 'asturias');
    P.days(1);
    out.clocks = [P.row('urgell'), P.row('toledo').group];
    P.nearlyDone('toledo', 25);
    P.rule('toledo', 'west_francia');  // the table has no Frankish name for Toledo
    P.days(3);
    out.rows = [P.row('urgell'), P.row('toledo')];
    out.after = [P.shown('urgell'), P.shown('toledo')];
    return out;
  });
  expect(result).toEqual({ frankish:'gallo_romance', open:[['Urgell', 'Urgell'], ['Tulaytula', 'Tulaytula']],
    clocks:[null, 'iberian_romance'], rows:[null, null],
    after:[['Urgell', 'Urgell'], ['Tulaytula', 'Tulaytula']] });
});

test('losing a county restarts the wait, and a new sovereign of the same group does not', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES, out = {};
    const navarre = FB.topRealm(s, s.owner.pamplona);
    out.second = [navarre !== 'asturias', P.group(navarre)];
    P.everyDay();
    P.rule('toledo', 'asturias');
    P.days(1);
    P.nearlyDone('toledo', 25);
    P.rule('toledo', 'cordoba');
    P.days(1);
    out.lost = P.row('toledo');
    P.rule('toledo', 'asturias');
    P.days(1);
    out.retaken = P.row('toledo').since === s.turn;
    P.days(1);
    out.kept = P.shown('toledo');
    P.nearlyDone('toledo', 25);
    const since = P.row('toledo').since;
    P.rule('toledo', navarre);
    P.days(1);
    out.runs = P.row('toledo').since === since;
    P.days(1);
    out.after = P.shown('toledo');
    return out;
  });
  expect(result).toEqual({ second:[true, 'iberian_romance'], lost:null, retaken:true, kept:['Tulaytula', 'Tulaytula'],
    runs:true, after:['Toledo', 'Toledo'] });
});

test('a settlement name the player typed stays when the county changes its name', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES;
    P.everyDay();
    s.settlementNames = {};
    s.settlementNames[FB.world.sitesByProv.toledo.list[0].site] = 'Ada’s Rest';
    P.rule('toledo', 'asturias');
    P.days(1);
    P.nearlyDone('toledo', 25);
    P.days(2);
    return { shown:P.shown('toledo'), listed:FB.settlementsOf(s, 'toledo')[0].name };
  });
  expect(result).toEqual({ shown:['Toledo', 'Ada’s Rest'], listed:'Ada’s Rest' });
});

test('each day checks two counties in turn and no boundary phase does the work', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES, rng = FB.getRngState(), uid = FB.getUidCounter();
    function size() { return Object.keys(s.placeNames).length; }
    /* The start's own counties that the table names; it names some this start lacks. */
    const ids = FB.world.provs.filter(function (pr) {
      return !pr.wasteland && Object.prototype.hasOwnProperty.call(FBDATA.placeNames, pr.id);
    }).map(function (pr) { return pr.id; });
    const out = { fresh:s.placeNames === undefined };
    ids.forEach(function (id) { P.rule(id, 'asturias'); });
    // The first day starts every clock together.
    P.days(1);
    const first = JSON.parse(JSON.stringify(s.placeNames));
    out.firstDay = Object.keys(first).length > 20 &&
      Object.keys(first).every(function (id) { return first[id].since === s.turn; });
    // With the record there but empty, the turns fill it two at a time.
    s.placeNames = {};
    const grown = [];
    for (let i = 0; i < Math.ceil(ids.length / 2); i++) {
      const before = size();
      P.days(1);
      grown.push(size() - before);
    }
    out.most = Math.max.apply(null, grown);
    out.all = JSON.stringify(Object.keys(s.placeNames).sort()) === JSON.stringify(Object.keys(first).sort());
    out.phase = [P.phase.cadence, P.phase.mode, P.phase.order];
    out.pure = FB.getRngState() === rng && FB.getUidCounter() === uid;
    out.review = FBDATA.techImpactReviews.features.place_names.mode;
    return out;
  });
  expect(result).toEqual({ fresh:true, firstDay:true, most:2, all:true,
    phase:['daily', 'both', 295], pure:true, review:'none' });
});

test('labels redraw once for a day’s changes and once after a fast-forward burst', async function ({ page }, info) {
  await startPlay(page, info);
  // Full detail also draws a frame for each tile it finishes, which would count here
  await useSimpleMap(page);
  const result = await page.evaluate(async function () {
    const P = window.PLACES, M = FB.map, render = M.render, G = FB.game;
    let drawn = 0, searches = 0;
    /* Frames drawn since the last count, less the one that shows a finished
       search for realm name positions, which runs in a task of its own. */
    function redraws() {
      const deferred = FB.mapLabels.stats.deferred, count = drawn - (deferred - searches);
      drawn = 0; searches = deferred;
      return count;
    }
    function frames(count) {
      return new Promise(function (resolve) {
        function next() { if (count-- <= 0) resolve(); else requestAnimationFrame(next); }
        next();
      });
    }
    const counties = ['toledo', 'sevilla', 'cordoba'];
    P.everyDay();
    counties.forEach(function (id) { P.rule(id, 'asturias'); });
    P.days(1);
    await frames(6);
    M.render = function () { drawn++; return render.apply(this, arguments); };
    const out = {};
    try {
      redraws();
      await frames(4);
      out.idle = redraws();
      P.nearlyDone('toledo', 25); P.nearlyDone('sevilla', 25);
      P.days(2);
      await frames(4);
      out.day = redraws();
      out.names = counties.map(function (id) { return FB.world.byId[id].name; });
      counties.forEach(function (id) { P.rule(id, 'cordoba'); });
      P.rule('cordoba', 'asturias');
      P.days(1);
      await frames(4);
      redraws();
      G.fastForwarding = true;
      P.nearlyDone('cordoba', 25); P.days(2);
      await frames(2);
      P.nearlyDone('toledo', 5); P.days(2);
      await frames(2);
      P.nearlyDone('sevilla', 5); P.days(2);
      await frames(2);
      out.during = redraws();
      G.fastForwarding = false;
      M.flushFastForwardRender();
      await frames(4);
      out.burst = redraws();
      out.later = counties.map(function (id) { return FB.world.byId[id].name; });
    } finally { G.fastForwarding = false; M.render = render; }
    return out;
  });
  expect(result).toEqual({ idle:0, day:1, names:['Toledo', 'Sevilla', 'Qurtuba'], during:0, burst:1,
    later:['Tulaytula', 'Ishbiliya', 'Córdoba'] });
});

test('normal speed and fast-forward give the same names, record and random state', async function ({ page }, info) {
  await openGame(page, info);
  await startDeterministicGame(page);
  const text = await page.evaluate(function () {
    FB.game.setPaused(true); FB.ui.closeModal();
    FB.state.placeNames = { toledo:{ entry:'romance' }, sevilla:{ entry:'romance' } };
    return FB.save.serialize();
  });
  const runs = [];
  for (const fast of [false, true]) {
    await restoreBookmark(page, text);
    runs.push(await page.evaluate(function (fast) {
      const G = FB.game, s = FB.state, target = s.turn + 45;
      const opened = [FB.world.byId.toledo.name, FB.world.byId.sevilla.name];
      FB.ui.closeModal();
      /* The whole map takes about 250 days at two checks a day; the highest
         accepted rate reaches every county within the 45 days. */
      FBDATA.balance.placeNameChecksPerDay = 50;
      /* Arabic rulers and people: the shared wait ends some days from now. */
      s.placeNames.toledo = { entry:'romance', group:'arabic', since:s.turn + 8 - 1800 };
      s.placeNames.sevilla = { entry:'romance', group:'arabic', since:s.turn + 12 - 1800 };
      G.fastForwarding = fast;
      try {
        for (let i = 0; i < 90 && s.turn < target; i++) G.passDay(fast ? { liveTick:true, deferUi:true } : { liveTick:true });
      } finally { G.fastForwarding = false; }
      return { opened:opened, reached:s.turn === target, rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
        record:JSON.stringify(s.placeNames),
        names:FB.world.provs.filter(function (pr) {
          return Object.prototype.hasOwnProperty.call(FBDATA.placeNames, pr.id);
        }).map(function (pr) { return pr.name; }),
        changed:[FB.world.byId.toledo.name, FB.world.byId.sevilla.name] };
    }, fast));
  }
  expect(runs[0].opened).toEqual(['Toledo', 'Sevilla']);
  expect(runs[0].changed).toEqual(['Tulaytula', 'Ishbiliya']);
  expect(runs[0].reached).toBe(true);
  expect(runs[1]).toEqual(runs[0]);
});

test('a save keeps names and clocks without any name text, and reload shows them', async function ({ page }, info) {
  await openGame(page, info);
  await startDeterministicGame(page);
  await addHelpers(page);
  const before = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES;
    P.days(1);
    s.placeNames = { toledo:{ entry:'romance' }, sevilla:{ group:'iberian_romance', since:s.turn },
      granada:{ entry:'romance', group:'arabic', since:s.turn } };
    FB.placeNames.adopt(s);
    const text = FB.save.serialize();
    return { text:text, rows:s.placeNames, saved:JSON.stringify(JSON.parse(text).state.placeNames),
      shown:[P.shown('toledo'), P.shown('sevilla'), P.shown('granada')] };
  });
  expect(before.shown).toEqual([['Toledo', 'Toledo'], ['Ishbiliya', 'Ishbiliya'], ['Granada', 'Granada']]);
  expect(before.saved).not.toMatch(/Toledo|Granada|Ishbiliya/);
  await restoreBookmark(page, before.text);
  const after = await page.evaluate(function () {
    const P = window.PLACES;
    return { rows:FB.state.placeNames, shown:[P.shown('toledo'), P.shown('sevilla'), P.shown('granada')] };
  });
  expect(after).toEqual({ rows:before.rows, shown:before.shown });
});

test('a save from before the record shows its starting names and starts its clocks', async function ({ page }, info) {
  await openGame(page, info);
  await startDeterministicGame(page);
  await addHelpers(page);
  const old = await page.evaluate(function () {
    const saved = JSON.parse(FB.save.serialize());
    delete saved.state.placeNames;
    return { text:JSON.stringify(saved), names:FB.world.provs.map(function (pr) { return pr.name; }) };
  });
  await restoreBookmark(page, old.text);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES, out = { names:FB.world.provs.map(function (pr) { return pr.name; }),
      absent:s.placeNames === undefined };
    P.rule('toledo', 'asturias');
    P.days(1);
    out.clock = P.row('toledo').since === s.turn;
    out.together = Object.keys(s.placeNames).every(function (id) { return s.placeNames[id].since === s.turn; });
    return out;
  });
  expect(result).toEqual({ names:old.names, absent:true, clock:true, together:true });
});

test('a save naming a removed entry, group or county falls back to the starting name', async function ({ page }, info) {
  await openGame(page, info);
  await startDeterministicGame(page);
  await addHelpers(page);
  const text = await page.evaluate(function () {
    const s = FB.state;
    s.placeNames = {
      toledo:{ entry:'no_such_entry' },
      sevilla:{ entry:'romance', group:'no_such_group', since:0 },
      cordoba:{ entry:'no_such_entry', group:'iberian_romance', since:0 },
      granada:{ entry:'romance', group:'arabic', since:s.turn + 5000 },
      valencia:'romance',
      no_such_county:{ entry:'romance' }
    };
    return FB.save.serialize();
  });
  await restoreBookmark(page, text);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES;
    const out = { rows:JSON.parse(JSON.stringify(s.placeNames)), warnings:FB.save.lastRestoreWarnings.length,
      shown:['toledo', 'sevilla', 'cordoba', 'granada', 'valencia'].map(function (id) { return P.shown(id)[0]; }) };
    s.placeNames = ['romance'];
    FB.placeNames.adopt(s);
    out.list = [s.placeNames === undefined, P.shown('sevilla')[0]];
    return out;
  });
  expect(result).toEqual({
    rows:{ sevilla:{ entry:'romance' }, cordoba:{ group:'iberian_romance', since:0 }, granada:{ entry:'romance' } },
    warnings:0, shown:['Tulaytula', 'Sevilla', 'Qurtuba', 'Granada', 'Balansiya'], list:[true, 'Ishbiliya'] });
});

test('names do not leak between two saves, a fresh world or the shared definitions', async function ({ page }, info) {
  await openGame(page, info);
  await startDeterministicGame(page);
  await addHelpers(page);
  const saves = await page.evaluate(function () {
    const s = FB.state, plain = FB.save.serialize();
    s.placeNames = { toledo:{ entry:'romance' }, santiago:{ entry:'arabic' } };
    const first = FB.save.serialize();
    s.placeNames = { sevilla:{ entry:'romance' } };
    return { plain:plain, first:first, second:FB.save.serialize(), shared:JSON.stringify(FB.activeBookmark.provinces) };
  });
  function names() {
    return page.evaluate(function () {
      return ['toledo', 'santiago', 'sevilla'].map(function (id) { return window.PLACES.shown(id).join('/'); });
    });
  }
  const start = ['Tulaytula/Tulaytula', 'Santiago/Santiago de Compostela', 'Ishbiliya/Ishbiliya'];
  await restoreBookmark(page, saves.first);
  expect(await names()).toEqual(['Toledo/Toledo', 'Shant Yaqub/Shant Yaqub', start[2]]);
  await restoreBookmark(page, saves.second);
  expect(await names()).toEqual([start[0], start[1], 'Sevilla/Sevilla']);
  await restoreBookmark(page, saves.plain);
  expect(await names()).toEqual(start);
  await restoreBookmark(page, saves.first);
  // The map a new game chooses its birthplace on is the same cached world.
  const bound = await page.evaluate(async function () {
    await new Promise(function (resolve, reject) {
      FB.activateBookmark(FB.state.start.id, null, function (error) { if (error) reject(error); else resolve(); },
        { revision:FB.state.start.revision, geography:FB.state.start.geography });
    });
    return JSON.stringify(FB.activeBookmark.provinces);
  });
  expect(await names()).toEqual(start);
  expect(bound).toBe(saves.shared);
});

test('a running campaign keeps its names when the rest of the content is prepared', async function ({ page }, info) {
  await startPlay(page, info);
  await page.evaluate(function () {
    FB.state.placeNames = { toledo:{ entry:'romance' } };
    FB.placeNames.adopt(FB.state);
  });
  await prepareGameContent(page);
  expect(await page.evaluate(function () {
    return { ready:FB.game.contentReady, shown:window.PLACES.shown('toledo'), row:window.PLACES.row('toledo') };
  })).toEqual({ ready:true, shown:['Toledo', 'Toledo'], row:{ entry:'romance' } });
});

test('a JSON mod tunes the waits and its own names change in play', async function ({ page }, info) {
  await openGameWithMods(page, info, [JSON.stringify(waitsMod)]);
  await startDeterministicGame(page);
  await addHelpers(page);
  const result = await page.evaluate(function () {
    const P = window.PLACES, B = FBDATA.balance;
    const out = { waits:[B.placeNameTakeoverYears, B.placeNameSharedYears, B.placeNameChecksPerDay],
      open:P.shown('london'), norse:P.group('denmark') };
    P.everyDay();
    P.rule('london', 'denmark');
    P.days(1);
    P.nearlyDone('london', 3);
    P.days(1);
    out.dayBefore = P.shown('london');
    P.days(1);
    out.after = P.shown('london');
    P.rule('london', 'wessex');
    P.days(1);
    P.nearlyDone('london', 1);
    P.days(2);
    out.back = [P.shown('london'), P.row('london')];
    return out;
  });
  expect(result).toEqual({ waits:[3, 1, 50], open:['Lundenburh', 'Lundenburh'], norse:'norse', dayBefore:['Lundenburh', 'Lundenburh'],
    after:['Lundunir', 'Lundunaborg'], back:[['Lundenburh', 'Lundenburh'], { former:['norse'] }] });
});

test('a name marked to age changes in its year whoever rules, and back on reload', async function ({ page }, info) {
  await openGameWithMods(page, info, [JSON.stringify(ageingMod)]);
  await startDeterministicGame(page);
  await addHelpers(page);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES, out = { open:P.shown('london') };
    P.days(1);
    out.first = [P.shown('london')[0], P.row('london')];
    P.everyDay();
    s.date.year = 886; P.days(1);
    out.last = P.shown('london')[0];
    s.date.year = 887; P.days(1);
    out.aged = [P.shown('london'), P.row('london')];
    FB.placeNames.adopt(null);
    out.reset = P.shown('london');
    FB.placeNames.adopt(s);
    out.again = P.shown('london');
    return out;
  });
  expect(result.open[0]).toBe('Lundenwic');
  expect(result).toEqual({ open:result.open, first:['Lundenwic', null], last:'Lundenwic',
    aged:[['Lundenburh', 'Lunden'], { entry:'burh' }], reset:result.open, again:['Lundenburh', 'Lunden'] });
});

test('the balance keys keep to their ranges', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    function faults(balance) { return FB.mods.validate({ name:'Tuned', balance:balance }); }
    const B = FBDATA.balance;
    return { shipped:[B.placeNameTakeoverYears, B.placeNameSharedYears, B.placeNameChecksPerDay],
      good:faults({ placeNameTakeoverYears:500, placeNameSharedYears:1, placeNameChecksPerDay:50 }),
      bad:[{ placeNameTakeoverYears:0 }, { placeNameTakeoverYears:501 }, { placeNameSharedYears:2.5 },
        { placeNameChecksPerDay:51 }, { placeNameChecksPerDay:0 }, { placeNameSharedYears:'5' }].map(function (row) {
        return faults(row).length > 0;
      }),
      message:faults({ placeNameTakeoverYears:0 }).join(' ') };
  });
  expect(result.shipped).toEqual([25, 5, 2]);
  expect(result.good).toEqual([]);
  expect(result.bad).toEqual([true, true, true, true, true, true]);
  expect(result.message).toContain('placeNameTakeoverYears must be a whole number from 1 to 500');
});

test('the record stays small with every county of the world changed', async function ({ page }, info) {
  await startPlay(page, info);
  const size = await page.evaluate(function () {
    const s = FB.state, table = FBDATA.placeNames;
    s.placeNames = {};
    const before = FB.save.serialize().length, shipped = Object.keys(table).length;
    function measure(ids, entry) {
      s.placeNames = {};
      ids.forEach(function (id) { s.placeNames[id] = { entry:entry, group:'iberian_romance', since:123456 }; });
      return FB.save.serialize().length - before;
    }
    const settled = FB.world.provs.filter(function (pr) { return !pr.wasteland; }).map(function (pr) { return pr.id; });
    /* Longest ordinary ids, with a renamed county and a running clock in every row. */
    const out = { save:before, shipped:shipped, shippedBytes:measure(Object.keys(table), 'arabic_shantabariyya'),
      settled:settled.length, settledBytes:measure(settled, 'arabic_shantabariyya') };
    s.placeNames = {};
    return out;
  });
  console.log('PLACE_NAMES_SIZE ' + JSON.stringify(size));
  await info.attach('place-names-size.json', { contentType:'application/json', body:Buffer.from(JSON.stringify(size)) });
  expect(size.settled).toBeGreaterThan(400);
  expect(size.settledBytes).toBeLessThan(110 * size.settled);
  expect(size.settledBytes).toBeLessThan(size.save * 0.05);
});
