'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_faith_life.js', 'data/events_household_life.js', 'data/religious_activities.js',
  'data/religious_institutions.js', 'data/cultures.js', 'data/lexicons.js', 'data/systems.js',
  'data/eras.js', 'data/government_rollout.js', 'data/islamic_rollout.js',
  'data/bookmark_476_wider.js', 'data/bookmark_476_wider_identities.js', 'data/bookmark_634.js',
  'data/bookmark_634_identities.js', 'data/bookmark_711_terrain.js', 'data/bookmark_711_identities.js',
  'data/bookmark_800_expansion.js', 'data/bookmark_1204_terrain.js', 'js/events.js', 'js/schema.js',
  'js/model.js', 'js/lexicon.js', 'js/religious_activities.js', 'js/religious_institutions.js',
  'js/abbeys.js', 'js/bookmark_sources.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { openGame } = require('../support/game/navigation');
const fixture = require('../fixtures/event-packs/faith_life.json');

test.describe.configure({ mode:'parallel' });

const ALL_IDS = ['practice_zoroastrian_hearth', 'practice_zoroastrian_feast', 'practice_zoroastrian_study',
  'practice_jewish_study', 'practice_jewish_sabbath', 'practice_jewish_captives',
  'practice_buddhist_observance', 'practice_buddhist_study', 'practice_hindu_supplies',
  'practice_hindu_guest', 'practice_hindu_guest_later', 'practice_jain_nightfall',
  'practice_early_islam_fast'];
const CODE_476 = 'RELIGION476-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian';

function closed(ids) { return ids.map(function () { return false; }); }

// Evaluates one list of events against the live campaign without rolling chances.
function eligibility(ids) {
  const s = FB.state;
  return ids.map(function (id) {
    const ev = FB.eventById(id);
    return FB.eventPeriodEnabled(s, ev) && FB.systemContentEnabled(s, ev) &&
      FB.checkTrigger(s, ev.trigger, {});
  });
}

// An adult, free and funded household head of the given faith.
function practitioner(input) {
  const s = FB.state, c = s.chars[s.player.charId];
  FB.game.setPaused(true);
  c.religion = input.religion;
  c.born = s.date.year - 30;
  c.health = 8;
  delete c.religiousActivity;
  delete c.religiousActivityHistory;
  if (input.provinceId) s.player.provinceId = input.provinceId;
  s.player.travel = null;
  s.player.gold = 100;
  s.player.piety = 100;
  s.player.prestige = 100;
}

// Resolves one certain choice and reports what it did.
function resolveChoice(input) {
  const s = FB.state, ev = FB.eventById(input.id), c = s.chars[s.player.charId];
  const gold = s.player.gold, piety = s.player.piety;
  const resolved = !!FB.resolveEventOption(s, ev, ev.options[input.option],
    FB.eventContextFor(s, ev, {}), { automated:true });
  return { resolved:resolved, gold:s.player.gold - gold, piety:Math.sign(s.player.piety - piety),
    activity:c.religiousActivity ? c.religiousActivity.activityId : null };
}

function outcome(gold, piety, activity) {
  return { resolved:true, gold:gold, piety:piety, activity:activity || null };
}

// Evaluates the shared fixture rows on cloned state and checks that reading writes nothing.
function evaluateRows(rows) {
  const original = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
  return rows.map(function (row) {
    return row.cases.map(function (example) {
      const state = JSON.parse(original);
      (example.patches || []).forEach(function (patch) {
        let target = state;
        patch.path.slice(0, -1).forEach(function (key) { target = target[key]; });
        target[patch.path[patch.path.length - 1]] = JSON.parse(JSON.stringify(patch.value));
      });
      const ev = FB.eventById(row.eventId), before = JSON.stringify(state);
      const actual = FB.eventPeriodEnabled(state, ev) && FB.checkTrigger(state, ev.trigger, {});
      return { actual:actual, pure:before === JSON.stringify(state) &&
        original === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    });
  });
}

async function expectRows(page, ids) {
  const rows = ids.map(function (id) {
    return fixture.rows.filter(function (row) { return row.eventId === id; })[0];
  });
  expect(await page.evaluate(evaluateRows, rows)).toEqual(rows.map(function (row) {
    return row.cases.map(function (example) { return { actual:example.expected, pure:true }; });
  }));
}

test('every practice declaration is valid, concept gated and period placed', async function ({ page }, info) {
  await openGame(page, info);
  // Every date validates the whole event list, so a condition that names a record only
  // some dates carry would silently drop the other dates.
  expect(await page.evaluate(function () {
    const missing = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241']
      .filter(function (id) { return !FB.bookmark(id); });
    return { missing:missing, faults:FB.bookmarkRuntimeDiagnostics().filter(function (row) {
      return missing.indexOf(row.bookmarkId) >= 0;
    }) };
  })).toEqual({ missing:[], faults:[] });
  expect(await page.evaluate(function (ids) {
    return ids.reduce(function (faults, id) {
      const ev = FB.eventById(id);
      if (!ev) return faults.concat(id + ': missing');
      if (ev.options.length < 2) faults.push(id + ': options');
      if (ev.pack !== 'late_life' && ev.pack !== 'later_life') faults.push(id + ': pack');
      if (FB.validateEventPeriod(ev, FBDATA.eventPacks)) faults.push(id + ': period');
      if (!ev.trigger.faithProps ||
          ev.trigger.faithProps['religiousPaths.professions.priest'] !== null) faults.push(id + ': faith gate');
      if (ev.pack === 'later_life' && !ev.trigger.state && !ev.trigger.yearMin)
        faults.push(id + ': neither read nor dated');
      return faults.concat(FB.validateEventStateConditions(ev));
    }, []);
  }, ALL_IDS)).toEqual([]);
});

test('476 households keep their own practice and review their activities', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', code:CODE_476 });
  const ids = ['practice_zoroastrian_hearth', 'practice_jewish_study', 'practice_buddhist_observance'];
  await expectRows(page, ['practice_zoroastrian_hearth', 'practice_buddhist_observance']);
  expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(closed(ALL_IDS));

  await page.evaluate(practitioner, { religion:'zoroastrian_sasanian_476' });
  expect(await page.evaluate(eligibility, ids)).toEqual([true, false, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_zoroastrian_hearth', option:0 }))
    .toEqual(outcome(0, 0, 'zoroastrian_household_fire_observance'));
  expect(await page.evaluate(eligibility, ids)).toEqual([false, false, false]);

  await page.evaluate(practitioner, { religion:'jewish' });
  expect(await page.evaluate(eligibility, ids)).toEqual([false, true, false]);
  expect(await page.evaluate(function () {
    const s = FB.state;
    return FB.eventText(s, s.player.charId, FB.eventById('practice_jewish_study'), 'text', {});
  })).toContain('in the synagogue');
  expect(await page.evaluate(resolveChoice, { id:'practice_jewish_study', option:1 }))
    .toEqual(outcome(2, -1));

  await page.evaluate(practitioner, { religion:'buddhist_476' });
  expect(await page.evaluate(eligibility, ids)).toEqual([false, false, true]);
  expect(await page.evaluate(resolveChoice, { id:'practice_buddhist_observance', option:2 }))
    .toEqual(outcome(-3, 1));
});

test('634 keeps early Muslim, Zoroastrian and Hindu household duties', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'634', code:'PACK-634-craftsman_634-damascus-m-Reader' });
  const ids = ['practice_early_islam_fast', 'practice_zoroastrian_feast', 'practice_hindu_guest',
    'practice_hindu_guest_later'];

  await page.evaluate(practitioner, { religion:'early_islam_634' });
  expect(await page.evaluate(eligibility, ids)).toEqual([true, false, false, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_early_islam_fast', option:1 }))
    .toEqual(outcome(0, 1));

  // A later Muslim profile declares a mosque career, so the early community event closes.
  await page.evaluate(practitioner, { religion:'sunni' });
  expect(await page.evaluate(eligibility, ids)).toEqual(closed(ids));

  await page.evaluate(practitioner, { religion:'zoroastrian_sasanian_634' });
  expect(await page.evaluate(eligibility, ids)).toEqual([false, true, false, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_zoroastrian_feast', option:0 }))
    .toEqual(outcome(-6, 1));

  await page.evaluate(practitioner, { religion:'brahmanical_476' });
  expect(await page.evaluate(eligibility, ids)).toEqual([false, false, true, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_hindu_guest', option:0 }))
    .toEqual(outcome(-3, 1));
});

test('800 Zoroastrian study needs the declared district', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'800', code:'HOUSEHOLD-800-farmer-london-m-Review' });
  const ids = ['practice_zoroastrian_study'];
  await expectRows(page, ids);

  await page.evaluate(practitioner, { religion:'zoroastrian' });
  expect(await page.evaluate(eligibility, ids)).toEqual([false]);
  await page.evaluate(practitioner, { religion:'zoroastrian', provinceId:'istakhr' });
  expect(await page.evaluate(eligibility, ids)).toEqual([true]);
  expect(await page.evaluate(resolveChoice, { id:'practice_zoroastrian_study', option:0 }))
    .toEqual(outcome(0, 0, 'zoroastrian_household_learning_800'));
});

test('1204 Jewish and Jain households have dated practice', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1204', code:'REVIEW-1204-baron-roma-m-Reader' });
  const ids = ['practice_jewish_sabbath', 'practice_jewish_captives', 'practice_jain_nightfall',
    'practice_jewish_study'];
  expect(await page.evaluate(eligibility, ids)).toEqual(closed(ids));

  await page.evaluate(practitioner, { religion:'jewish' });
  expect(await page.evaluate(eligibility, ids)).toEqual([true, true, false, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_jewish_sabbath', option:1 }))
    .toEqual(outcome(3, -1));
  expect(await page.evaluate(resolveChoice, { id:'practice_jewish_captives', option:0 }))
    .toEqual(outcome(-10, 1));
  await page.evaluate(function () { FB.state.date.year = 1095; });
  expect(await page.evaluate(eligibility, ['practice_jewish_captives'])).toEqual([false]);
  await page.evaluate(function () { FB.state.date.year = 1204; });

  // No shipped opening has a Jain household; the faith is staged to check the gate.
  await page.evaluate(practitioner, { religion:'jain' });
  expect(await page.evaluate(eligibility, ids)).toEqual([false, false, true, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_jain_nightfall', option:1 }))
    .toEqual(outcome(0, 1));
  await page.evaluate(function () { FB.state.date.year = 1203; });
  expect(await page.evaluate(eligibility, ['practice_jain_nightfall'])).toEqual([false]);
});

test('711 Buddhist study is read from the household activity', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'711', code:'LAYHOUSE-711-farmer-ghazni-f-Pema-established' });
  const ids = ['practice_buddhist_study', 'practice_buddhist_observance'];
  await expectRows(page, ['practice_buddhist_study']);

  await page.evaluate(practitioner, { religion:'buddhist_711' });
  expect(await page.evaluate(eligibility, ids)).toEqual([true, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_buddhist_study', option:0 }))
    .toEqual(outcome(0, 0, 'buddhist_household_study_711'));
  expect(await page.evaluate(eligibility, ids)).toEqual([false, false]);
});

test('an empty Hindu service fund asks for a gift and closes once supplied', async function ({ page }, info) {
  const code = 'INDUSTRADITIONS-711-farmer-mansura-m-Review-established';
  await startHistoricalGame(page, info, { bookmark:'711', revision:'hindu_service_v2_governments_v2', code:code });
  const ids = ['practice_hindu_supplies', 'practice_hindu_guest_later', 'practice_hindu_guest'];

  await page.evaluate(practitioner, { religion:'hindu_711', provinceId:'mansura' });
  expect(await page.evaluate(eligibility, ids)).toEqual([false, true, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_hindu_guest_later', option:2 }))
    .toEqual(outcome(0, -1));

  await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId];
    s.player.manor = null;
    s.player.landPlots = [{ provinceId:'mansura', settlement:0 }, { provinceId:'mansura', settlement:0 }];
    s.player.landPlotMigration = 1;
    FB.setPlayerTier(s, 1, { stationFarewell:false });
    const quote = FB.religiousPatronageQuote(s, 'brahmanabad_lay_support_711', me.id, 'foundation',
      { land:{ provinceId:'mansura', settlement:0, count:2 } });
    if (!quote || !quote.allowed || !FB.religiousPatronageApply(s, quote))
      throw new Error('Lay foundation failed: ' + (quote && quote.reason));
  });
  expect(await page.evaluate(eligibility, ids)).toEqual([true, true, false]);
  expect(await page.evaluate(resolveChoice, { id:'practice_hindu_supplies', option:0 }))
    .toEqual(outcome(-2, 0));
  expect(await page.evaluate(function () {
    return FB.state.abbeys.houses.filter(function (h) {
      return h.activityInstitutionId === 'brahmanabad_ritual_support_711';
    })[0].restrictedFunds.ritual_supplies;
  })).toBe(2);
  expect(await page.evaluate(eligibility, ['practice_hindu_supplies'])).toEqual([false]);
});

test('the patched Hindu fund row reads the same service', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'711',
    code:'INDUSTRADITIONS-711-farmer-mansura-m-Review-established' });
  await expectRows(page, ['practice_hindu_supplies']);
});

for (const start of ['867', '1066']) {
  test(start + ' keeps every practice event closed', async function ({ page }, info) {
    await startHistoricalGame(page, info, { bookmark:start, code:'PERIOD-' + start + '-farmer-london-m-Period' });
    expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(closed(ALL_IDS));
    for (const religion of ['jewish', 'zoroastrian']) {
      await page.evaluate(practitioner, { religion:religion });
      expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(closed(ALL_IDS));
    }
  });
}
