'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_faith_life.js', 'data/events_household_life.js', 'data/systems.js', 'data/eras.js',
  'data/cultures.js', 'data/lexicons.js', 'data/political_institutions.js', 'data/map_data.js',
  'data/bookmark_476.js', 'data/bookmark_476_italy.js', 'data/bookmark_634.js', 'js/religion.js',
  'js/events.js', 'js/schema.js', 'js/systems.js', 'js/station.js', 'js/model.js', 'js/actions.js',
  'js/world.js', 'js/treasury.js', 'js/authority.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

const CODE_476 = 'RELIGION476-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian';
const COURT = ['conversion_court_follows', 'conversion_court_old_leaders',
  'conversion_court_new_clergy', 'conversion_court_holdout'];
const HOUSEHOLD = ['conversion_household_asked', 'conversion_household_clergy_need',
  'conversion_household_new_faces'];
const BISHOP = ['conversion_bishop_instruction', 'conversion_bishop_out_of_favor'];
const ALL_IDS = COURT.concat(HOUSEHOLD, BISHOP);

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

// Resolves one certain choice and reports what it did to the household.
function resolveChoice(input) {
  const s = FB.state, ev = FB.eventById(input.id);
  s.player.gold = 100;
  s.player.piety = 100;
  const resolved = !!FB.resolveEventOption(s, ev, ev.options[input.option],
    FB.eventContextFor(s, ev, {}), { automated:true });
  return { resolved:resolved, gold:s.player.gold - 100, piety:Math.sign(s.player.piety - 100) };
}

function identity(input) {
  const s = FB.state;
  s.chars[s.player.charId].religion = input.religion;
  if (input.bishop) s.player.flags.bishop = 1;
  else delete s.player.flags.bishop;
}

function eventText(id) {
  const s = FB.state;
  return FB.eventText(s, s.player.charId, FB.eventById(id), 'text', {});
}

function playerCourt() {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
  c.born = s.date.year - 30; c.religion = 'homoian';
  p.tier = 4; p.gold = 1000; p.piety = 2000; p.prestige = 2000;
  p.provs = ['ravenna', 'roma', 'milano']; p.liege = null;
  s.realms.player = { id:'player', name:'Test Court', alive:true, rank:1,
    capital:'ravenna', religion:'homoian', ruler:{ generation:1 } };
  p.provs.forEach(function (pid) { s.owner[pid] = 'player'; s.holder[pid] = 'player'; });
  FB.invalidateRealmCache();
  FB.authoritySetIdentity(s, 'player', { eliteCultureId:'gothic', eliteFaithId:'homoian',
    legalIdentityId:'gothic_custom', tolerance:'preference', taxation:'equal', justicePolicy:'personal' });
}

// A Homoian household in Ravenna, below an adult, funded Homoian court in Italy.
function commonHousehold() {
  const s = FB.state, ruler = FB.realmRulerCharacterSnapshot(s, 'italy');
  ruler.born = s.date.year - 30;
  ruler.religion = 'homoian';
  s.realms.italy.religion = 'homoian';
  s.realms.italy.ruler.born = ruler.born;
  s.authority.governments.italy.eliteFaithId = 'homoian';
  FB.treasuryTransfer(s, null, 'italy', 500);
  s.player.tier = 1;
  s.player.liege = null;
  delete s.realms.player;
  s.chars[s.player.charId].religion = 'homoian';
  FB.invalidateRealmCache();
}

test('the converting ruler faces the court only while the change is recent', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'476', code:CODE_476 });
  await page.evaluate(playerCourt);
  expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(closed(ALL_IDS));

  expect(await page.evaluate(function () {
    return FB.applyConversion(FB.state, 'faith', 'nicene', 'realm');
  })).toBe(true);
  expect(await page.evaluate(eligibility, COURT)).toEqual([true, true, true, true]);
  expect(await page.evaluate(eligibility, HOUSEHOLD.concat(BISHOP)))
    .toEqual(closed(HOUSEHOLD.concat(BISHOP)));

  expect(await page.evaluate(resolveChoice, { id:'conversion_court_follows', option:0 }))
    .toEqual({ resolved:true, gold:-20, piety:1 });
  expect(await page.evaluate(resolveChoice, { id:'conversion_court_old_leaders', option:1 }))
    .toEqual({ resolved:true, gold:15, piety:1 });
  expect(await page.evaluate(resolveChoice, { id:'conversion_court_new_clergy', option:0 }))
    .toEqual({ resolved:true, gold:-30, piety:1 });
  expect(await page.evaluate(resolveChoice, { id:'conversion_court_holdout', option:1 }))
    .toEqual({ resolved:true, gold:-10, piety:1 });

  await page.evaluate(function () { FB.state.turn += FBDATA.balance.faithConversionHouseholdCooldown; });
  expect(await page.evaluate(eligibility, COURT)).toEqual(closed(COURT));
});

test('households and bishops answer an AI court that changed faith', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'476', code:CODE_476 });
  await page.evaluate(commonHousehold);
  expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(closed(ALL_IDS));

  expect(await page.evaluate(function () {
    const s = FB.state, quote = FB.rulerFaithConversionStatus(s, 'italy', 'nicene');
    return { reason:quote.reason, applied:FB.applyRulerFaithConversion(s, 'italy', 'nicene', quote) };
  })).toEqual({ reason:'', applied:true });
  expect(await page.evaluate(eligibility, COURT)).toEqual(closed(COURT));
  expect(await page.evaluate(eligibility, HOUSEHOLD)).toEqual([true, true, false]);
  expect(await page.evaluate(eligibility, BISHOP)).toEqual([false, false]);
  expect(await page.evaluate(eventText, 'conversion_household_asked'))
    .toContain('still be seen at your own church');
  expect(await page.evaluate(resolveChoice, { id:'conversion_household_asked', option:0 }))
    .toEqual({ resolved:true, gold:0, piety:1 });
  expect(await page.evaluate(resolveChoice, { id:'conversion_household_clergy_need', option:0 }))
    .toEqual({ resolved:true, gold:-5, piety:1 });

  await page.evaluate(identity, { religion:'germanic_pagan' });
  expect(await page.evaluate(eligibility, HOUSEHOLD)).toEqual([true, true, false]);
  expect(await page.evaluate(eventText, 'conversion_household_asked')).toContain('your offerings');

  await page.evaluate(identity, { religion:'sunni' });
  expect(await page.evaluate(eventText, 'conversion_household_asked')).toContain('keeping the prayers');

  await page.evaluate(identity, { religion:'homoian', bishop:true });
  expect(await page.evaluate(eligibility, HOUSEHOLD)).toEqual([false, false, false]);
  expect(await page.evaluate(eligibility, BISHOP)).toEqual([false, true]);
  expect(await page.evaluate(resolveChoice, { id:'conversion_bishop_out_of_favor', option:0 }))
    .toEqual({ resolved:true, gold:0, piety:1 });

  await page.evaluate(identity, { religion:'nicene', bishop:true });
  expect(await page.evaluate(eligibility, BISHOP)).toEqual([true, false]);
  expect(await page.evaluate(resolveChoice, { id:'conversion_bishop_instruction', option:2 }))
    .toEqual({ resolved:true, gold:-10, piety:1 });

  await page.evaluate(identity, { religion:'nicene' });
  expect(await page.evaluate(eligibility, HOUSEHOLD)).toEqual([false, false, true]);
  expect(await page.evaluate(eventText, 'conversion_household_new_faces')).toContain('your confession');
  expect(await page.evaluate(resolveChoice, { id:'conversion_household_new_faces', option:1 }))
    .toEqual({ resolved:true, gold:0, piety:1 });

  // A successor is not the ruler who converted.
  await page.evaluate(function () {
    const ruler = FB.state.realms.italy.ruler;
    ruler.generation = FB.realmRulerGeneration(FB.state, 'italy') + 1;
  });
  expect(await page.evaluate(eligibility, HOUSEHOLD)).toEqual([false, false, false]);
});

test('every declaration is valid and its condition arguments are typed', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'476', code:CODE_476 });
  const declared = await page.evaluate(function (ids) {
    return ids.reduce(function (faults, id) {
      const ev = FB.eventById(id);
      if (ev.options.length < 2) faults.push(id + ': options');
      if (!!FB.validateEventPeriod(ev, FBDATA.eventPacks)) faults.push(id + ': period');
      return faults.concat(FB.validateEventStateConditions(ev));
    }, []);
  }, ALL_IDS);
  expect(declared).toEqual([]);

  const faults = await page.evaluate(function () {
    return [{ ruler:'player' }, { ruler:'overlord', shared:false }, {}, { ruler:'italy' },
      { ruler:'player', shared:'yes' }, { ruler:'player', other:true }].map(function (args) {
      return FB.eventStateReaders.faults([{ reader:'recent_ruler_conversion', args:args }], 'state').length > 0;
    });
  });
  expect(faults).toEqual([false, false, true, true, true, true]);

  // The shared fixture rows read cloned state and write nothing.
  const rows = require('../fixtures/event-packs/faith_life.json').rows
    .filter(function (row) { return ALL_IDS.indexOf(row.eventId) >= 0; });
  expect(rows.map(function (row) { return row.eventId; })).toEqual(ALL_IDS);
  const results = await page.evaluate(function (rows) {
    const original = JSON.stringify(FB.state), rng = FB.getRngState();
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
        return actual === example.expected && before === JSON.stringify(state) &&
          original === JSON.stringify(FB.state) && rng === FB.getRngState();
      });
    });
  }, rows);
  expect(results).toEqual(rows.map(function (row) { return row.cases.map(function () { return true; }); }));
});

test('634 stays quiet until a conversion is recorded', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'634', code:'PACK-634-craftsman_634-damascus-m-Reader' });
  await page.evaluate(identity, { religion:'sunni' });
  expect(await page.evaluate(function () {
    return FB.systemEnabled(FB.state, 'ruler_conversion');
  })).toBe(true);
  expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(closed(ALL_IDS));
});

test('medieval campaigns keep every conversion event closed', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'867', code:'PERIOD-867-farmer-london-m-Period' });
  expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(closed(ALL_IDS));
});

test('an imported pack reads the same recorded conversion', async function ({ page }, info) {
  const reads = { state:[{ reader:'recent_ruler_conversion', args:{ ruler:'player' } }] };
  const mod = {
    name:'Fictional court chronicle',
    eventPacks:{ fictional_conversion:{ eras:['late_antique'] } },
    events:[{ id:'fictional_conversion_chronicle', pack:'fictional_conversion', systems:['ruler_conversion'],
      title:'A court chronicle', text:'A fictional scribe records the change.', trigger:reads,
      options:[{ label:'Read it', require:reads, effects:{ gold:1 } }] }]
  };
  await openGameWithMods(page, info, JSON.stringify(mod));
  expect(await page.evaluate(function (input) { return FB.mods.validate(input); }, mod)).toEqual([]);
  await startPreparedParityGame(page, { bookmark:'476', code:CODE_476 });
  await page.evaluate(playerCourt);
  expect(await page.evaluate(eligibility, ['fictional_conversion_chronicle'])).toEqual([false]);
  const result = await page.evaluate(function () {
    const s = FB.state, ev = FB.eventById('fictional_conversion_chronicle');
    FB.applyConversion(s, 'faith', 'nicene', 'realm');
    const before = JSON.stringify(s), rng = FB.getRngState();
    const ready = FB.eventOptionStatus(s, ev, ev.options[0], {}).ready;
    return { ready:ready, pure:before === JSON.stringify(s) && rng === FB.getRngState() };
  });
  expect(result).toEqual({ ready:true, pure:true });
  expect(await page.evaluate(eligibility, ['fictional_conversion_chronicle'])).toEqual([true]);
});
