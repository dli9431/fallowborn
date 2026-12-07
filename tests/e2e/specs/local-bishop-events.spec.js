'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_faith_life.js', 'data/events_household_life.js', 'data/events_paths.js',
  'data/economy.js', 'data/cultures.js', 'data/systems.js', 'data/eras.js', 'data/starts.js',
  'data/bookmark_711.js', 'js/events.js', 'js/systems.js', 'js/economy.js', 'js/model.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');

const LATE = ['bishop_local_sanctuary', 'bishop_local_misconduct', 'bishop_local_clergy_resistance',
  'bishop_local_dues_dispute', 'bishop_local_doubtful_relic'];
const MEDIEVAL = LATE.map(function (id) { return id + '_medieval'; });
const PAPAL = ['bishop_sanctuary', 'bishop_clergy_misconduct', 'bishop_chapter_resistance',
  'bishop_tithe_dispute', 'bishop_doubtful_relic'];
// One certain choice for each event, in the order of the lists above.
const CHOICES = [0, 2, 2, 2, 2];
const NONE = [false, false, false, false, false];
const ALL = [true, true, true, true, true];

// Evaluates one list of events against the live campaign without rolling chances.
function eligibility(ids) {
  const s = FB.state;
  return ids.map(function (id) {
    const ev = FB.eventById(id);
    return FB.eventPeriodEnabled(s, ev) && FB.systemContentEnabled(s, ev) &&
      FB.checkTrigger(s, ev.trigger, {});
  });
}

function resolveChoices(input) {
  const s = FB.state;
  s.player.gold = 100;
  return input.ids.map(function (id, index) {
    const ev = FB.eventById(id), ctx = FB.eventContextFor(s, ev, {});
    s.player.piety = 100;
    const gold = s.player.gold;
    const resolved = !!FB.resolveEventOption(s, ev, ev.options[input.choices[index]], ctx, { automated:true });
    return { resolved:resolved, piety:s.player.piety > 100, gold:s.player.gold - gold };
  });
}

const RESOLVED = [
  { resolved:true, piety:true, gold:0 },
  { resolved:true, piety:true, gold:0 },
  { resolved:true, piety:true, gold:-10 },
  { resolved:true, piety:true, gold:0 },
  { resolved:true, piety:true, gold:0 }
];

test('a late antique bishop earned through the clerical path receives the local events', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'cleric_476', declaredOpening:true });

  const before = await page.evaluate(eligibility, LATE);
  const promotion = await page.evaluate(function () {
    const s = FB.state, c = s.chars[s.player.charId];
    c.sex = 'm';
    c.born = s.date.year - 40;
    c.skills.lea = 20;
    FB.setCareer(s, c, 'priest', 'master');
    FB.careerOf(s, c).experience = 20;
    c.religiousRanks = Object.assign({}, c.religiousRanks, { late_antique_clerical:2 });
    s.player.piety = 400;
    s.player.prestige = 400;
    const advanced = FB.takeReligiousStep(s, c);
    return { advanced:advanced, flag:!!s.player.flags.bishop,
      papal:!!FB.faithValue(s, c.religion, 'systems.papacy').value };
  });
  expect(before).toEqual(NONE);
  expect(promotion).toEqual({ advanced:true, flag:true, papal:false });
  expect(await page.evaluate(eligibility, LATE)).toEqual(ALL);
  expect(await page.evaluate(eligibility, MEDIEVAL)).toEqual(NONE);
  expect(await page.evaluate(eligibility, PAPAL)).toEqual(NONE);

  const poor = await page.evaluate(function () {
    const s = FB.state, ev = FB.eventById('bishop_local_clergy_resistance');
    s.player.gold = 0;
    return FB.eventOptionStatus(s, ev, ev.options[2], {}).ready;
  });
  expect(poor).toBe(false);
  expect(await page.evaluate(resolveChoices, { ids:LATE, choices:CHOICES })).toEqual(RESOLVED);

  // A faith with the papacy leaves the local set even where the see system stays on.
  const papalFaith = await page.evaluate(function () {
    const s = FB.state;
    s.chars[s.player.charId].religion = 'catholic';
    return FB.systemEnabled(s, 'episcopal_sees');
  });
  expect(papalFaith).toBe(true);
  expect(await page.evaluate(eligibility, LATE)).toEqual(NONE);
});

test('in 711 each bishop receives either the local or the papal events, never both', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'711', scenario:'toledo_household_711', declaredOpening:true });
  await page.evaluate(function () {
    const s = FB.state;
    s.chars[s.player.charId].religion = 'chalcedonian';
    delete s.player.flags.bishop;
  });
  expect(await page.evaluate(eligibility, MEDIEVAL)).toEqual(NONE);

  await page.evaluate(function () { FB.state.player.flags.bishop = 1; });
  expect(await page.evaluate(eligibility, MEDIEVAL)).toEqual(ALL);
  expect(await page.evaluate(eligibility, LATE)).toEqual(NONE);
  expect(await page.evaluate(eligibility, PAPAL)).toEqual(NONE);
  expect(await page.evaluate(resolveChoices, { ids:MEDIEVAL, choices:CHOICES })).toEqual(RESOLVED);

  // Resolving started cooldowns, but eligibility reads only the authored trigger.
  await page.evaluate(function () {
    const s = FB.state;
    s.chars[s.player.charId].religion = 'catholic';
  });
  expect(await page.evaluate(eligibility, MEDIEVAL)).toEqual(NONE);
  expect(await page.evaluate(eligibility, PAPAL)).toEqual(ALL);
});

test('the medieval copies share their wording and stay closed without local sees', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'867', code:'PERIOD-867-farmer-london-m-Period' });
  const result = await page.evaluate(function (ids) {
    const s = FB.state;
    s.chars[s.player.charId].religion = 'orthodox';
    s.player.flags.bishop = 1;
    function shared(id) {
      const copy = JSON.parse(JSON.stringify(FB.eventById(id)));
      delete copy.id;
      delete copy.pack;
      return JSON.stringify(copy);
    }
    return {
      sees:FB.systemEnabled(s, 'episcopal_sees'),
      same:ids.late.map(function (id, i) { return shared(id) === shared(ids.medieval[i]); }),
      packs:ids.late.concat(ids.medieval).map(function (id) { return FB.eventById(id).pack; })
    };
  }, { late:LATE, medieval:MEDIEVAL });
  expect(result.sees).toBe(false);
  expect(result.same).toEqual(ALL);
  expect(result.packs).toEqual(LATE.map(function () { return 'late_life'; })
    .concat(MEDIEVAL.map(function () { return 'medieval_life'; })));
  expect(await page.evaluate(eligibility, MEDIEVAL)).toEqual(NONE);
});
