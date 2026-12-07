'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_faith_life.js', 'data/events_household_life.js', 'data/systems.js', 'data/eras.js',
  'data/cultures.js', 'data/map_data.js', 'data/bookmark_451.js', 'data/bookmark_476.js',
  'data/bookmark_476_italy.js', 'data/bookmark_634.js', 'js/religion.js', 'js/events.js',
  'js/schema.js', 'js/systems.js', 'js/station.js', 'js/model.js', 'js/authority.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

const CODE_476 = 'RELIGION476-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian';
const RULER = ['council_leave_requested', 'council_canons_presented', 'council_rival_hearing'];
const BISHOP = ['synod_summons_bishop', 'synod_church_steward'];
const HOUSEHOLD = ['synod_lodgers', 'synod_kin_marriage'];
const COMMUNIONS = ['synod_condemns_homoians', 'synod_upholds_chalcedon'];
const DATED = ['chalcedon_summons_451', 'chalcedon_definition_news'];
const ALL_IDS = RULER.concat(BISHOP, HOUSEHOLD, COMMUNIONS, DATED);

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

test('a ruler is asked for a synod, then lives with the council they really convened', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'476', code:CODE_476 });
  await page.evaluate(function () { FB.state.player.tier = 1; });
  expect(await page.evaluate(eligibility, RULER)).toEqual([false, false, false]);

  await page.evaluate(playerCourt);
  expect(await page.evaluate(eligibility, RULER)).toEqual([true, false, false]);
  expect(await page.evaluate(resolveChoice, { id:'council_leave_requested', option:0 }))
    .toEqual({ resolved:true, gold:-15, piety:1 });

  const convened = await page.evaluate(function () {
    const s = FB.state;
    s.player.gold = 1000;
    return !!FB.conveneChurchCouncil(s, FB.churchCouncilQuote(s, 'player', 'nicene'));
  });
  expect(convened).toBe(true);
  // A Homoian ruler has given Nicene bishops a hearing.
  expect(await page.evaluate(eligibility, RULER)).toEqual([false, false, true]);
  expect(await page.evaluate(resolveChoice, { id:'council_rival_hearing', option:1 }))
    .toEqual({ resolved:true, gold:-20, piety:1 });

  await page.evaluate(identity, { religion:'nicene' });
  expect(await page.evaluate(eligibility, RULER)).toEqual([false, true, false]);
  expect(await page.evaluate(resolveChoice, { id:'council_canons_presented', option:1 }))
    .toEqual({ resolved:true, gold:0, piety:1 });

  // The council stops being recent when the next one may be called.
  await page.evaluate(function () { FB.state.turn += FBDATA.balance.churchCouncilCooldown; });
  expect(await page.evaluate(eligibility, RULER)).toEqual([true, false, false]);

  const faults = await page.evaluate(function () {
    return [{}, { sameCommunion:true }, { sameCommunion:'yes' }, { other:true }].map(function (args) {
      return FB.eventStateReaders.faults([{ reader:'recent_church_council', args:args }], 'state').length > 0;
    });
  });
  expect(faults).toEqual([false, false, true, true]);
});

test('every council declaration is valid and its condition rows pass without writing', async function ({ page }, info) {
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

  const rows = require('../fixtures/event-packs/faith_life.json').rows
    .filter(function (row) { return RULER.indexOf(row.eventId) >= 0; });
  expect(rows.map(function (row) { return row.eventId; })).toEqual(RULER);
  expect(rows.every(function (row) { return row.bookmark === '476' && row.code === CODE_476; })).toBe(true);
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

test('bishops and lay households meet the synod from their own side', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'476', code:CODE_476 });
  await page.evaluate(function () { FB.state.player.tier = 1; });

  await page.evaluate(identity, { religion:'nicene' });
  expect(await page.evaluate(eligibility, BISHOP)).toEqual([false, false]);
  expect(await page.evaluate(eligibility, HOUSEHOLD)).toEqual([true, true]);
  expect(await page.evaluate(eligibility, COMMUNIONS)).toEqual([false, false]);
  expect(await page.evaluate(resolveChoice, { id:'synod_lodgers', option:1 }))
    .toEqual({ resolved:true, gold:-3, piety:1 });
  expect(await page.evaluate(resolveChoice, { id:'synod_kin_marriage', option:0 }))
    .toEqual({ resolved:true, gold:0, piety:1 });

  await page.evaluate(identity, { religion:'homoian' });
  expect(await page.evaluate(eligibility, COMMUNIONS)).toEqual([true, false]);
  expect(await page.evaluate(resolveChoice, { id:'synod_condemns_homoians', option:0 }))
    .toEqual({ resolved:true, gold:0, piety:1 });

  await page.evaluate(identity, { religion:'miaphysite' });
  expect(await page.evaluate(eligibility, COMMUNIONS)).toEqual([false, true]);
  expect(await page.evaluate(resolveChoice, { id:'synod_upholds_chalcedon', option:0 }))
    .toEqual({ resolved:true, gold:0, piety:1 });

  await page.evaluate(identity, { religion:'nicene', bishop:true });
  expect(await page.evaluate(eligibility, BISHOP)).toEqual([true, true]);
  expect(await page.evaluate(eligibility, HOUSEHOLD)).toEqual([false, false]);
  expect(await page.evaluate(resolveChoice, { id:'synod_summons_bishop', option:0 }))
    .toEqual({ resolved:true, gold:-8, piety:1 });
  expect(await page.evaluate(resolveChoice, { id:'synod_church_steward', option:1 }))
    .toEqual({ resolved:true, gold:5, piety:-1 });

  // Both sides of the gate close with the institution itself.
  await page.evaluate(function () { FB.bookmark('476').systems.disable.push('church_councils'); });
  expect(await page.evaluate(eligibility, BISHOP)).toEqual([false, false]);
});

test('Chalcedon reaches bishops and households only in its own years', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'451', code:'PACK-451-farmer_451-constantinople-m-Reader' });
  function setDate(date) {
    FB.state.date.year = date.year;
    FB.state.date.season = date.season;
  }
  await page.evaluate(identity, { religion:'nicene', bishop:true });
  expect(await page.evaluate(eligibility, DATED)).toEqual([false, false]);

  await page.evaluate(setDate, { year:451, season:1 });
  expect(await page.evaluate(eligibility, DATED)).toEqual([true, false]);
  await page.evaluate(identity, { religion:'homoian', bishop:true });
  expect(await page.evaluate(eligibility, DATED)).toEqual([false, false]);
  await page.evaluate(identity, { religion:'east_syriac', bishop:true });
  expect(await page.evaluate(eligibility, DATED)).toEqual([false, false]);
  await page.evaluate(identity, { religion:'nicene', bishop:true });
  expect(await page.evaluate(resolveChoice, { id:'chalcedon_summons_451', option:0 }))
    .toEqual({ resolved:true, gold:-15, piety:1 });

  await page.evaluate(identity, { religion:'miaphysite' });
  expect(await page.evaluate(eligibility, ['synod_upholds_chalcedon'])).toEqual([false]);

  await page.evaluate(setDate, { year:452, season:1 });
  expect(await page.evaluate(eligibility, ['synod_upholds_chalcedon'])).toEqual([true]);
  await page.evaluate(identity, { religion:'nicene' });
  expect(await page.evaluate(eligibility, DATED)).toEqual([false, true]);
  expect(await page.evaluate(resolveChoice, { id:'chalcedon_definition_news', option:0 }))
    .toEqual({ resolved:true, gold:0, piety:1 });

  await page.evaluate(setDate, { year:456, season:1 });
  expect(await page.evaluate(eligibility, DATED)).toEqual([false, false]);
});

test('634 without local sees keeps every council event closed', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'634', code:'PACK-634-craftsman_634-damascus-m-Reader' });
  await page.evaluate(identity, { religion:'miaphysite' });
  expect(await page.evaluate(function () { return FB.systemEnabled(FB.state, 'episcopal_sees'); })).toBe(false);
  expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(ALL_IDS.map(function () { return false; }));
});

test('medieval campaigns keep every council event closed', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'867', code:'PERIOD-867-farmer-london-m-Period' });
  await page.evaluate(identity, { religion:'orthodox', bishop:true });
  expect(await page.evaluate(eligibility, ALL_IDS)).toEqual(ALL_IDS.map(function () { return false; }));
});

test('an imported pack reads the recent council through the same condition', async function ({ page }, info) {
  const reads = { state:[{ reader:'recent_church_council', args:{ sameCommunion:false } }] };
  const mod = {
    name:'Fictional synod report',
    eventPacks:{ fictional_synod:{ eras:['late_antique'] } },
    events:[{ id:'fictional_synod_report', pack:'fictional_synod', systems:['church_councils'],
      title:'A synod report', text:'A fictional messenger describes the meeting.', trigger:reads,
      options:[{ label:'Listen', require:reads, effects:{ gold:1 } }] }]
  };
  await openGameWithMods(page, info, JSON.stringify(mod));
  expect(await page.evaluate(function (input) { return FB.mods.validate(input); }, mod)).toEqual([]);
  await startPreparedParityGame(page, { bookmark:'476', code:CODE_476 });
  await page.evaluate(playerCourt);
  expect(await page.evaluate(eligibility, ['fictional_synod_report'])).toEqual([false]);
  const result = await page.evaluate(function () {
    const s = FB.state, ev = FB.eventById('fictional_synod_report');
    FB.conveneChurchCouncil(s, FB.churchCouncilQuote(s, 'player', 'nicene'));
    const before = JSON.stringify(s), rng = FB.getRngState();
    const ready = FB.eventOptionStatus(s, ev, ev.options[0], {}).ready;
    return { ready:ready, pure:before === JSON.stringify(s) && rng === FB.getRngState() };
  });
  expect(result).toEqual({ ready:true, pure:true });
  expect(await page.evaluate(eligibility, ['fictional_synod_report'])).toEqual([true]);
});
