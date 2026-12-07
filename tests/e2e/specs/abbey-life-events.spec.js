'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_faith_life.js', 'data/events_household_life.js', 'data/economy.js', 'data/cultures.js',
  'data/eras.js', 'data/systems.js', 'data/lexicons.js', 'data/map_data.js', 'data/bookmark_476.js',
  'data/bookmark_711.js', 'js/abbeys.js', 'js/economy.js', 'js/events.js', 'js/lexicon.js',
  'js/climate.js', 'js/systems.js', 'js/model.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');

test.describe.configure({ mode:'parallel' });

const IDS = ['abbey_rule_slack', 'abbey_disputed_election', 'abbey_hungry_winter',
  'abbey_patron_lodging', 'abbey_patron_kin', 'abbey_runaway'];
const NONE = IDS.map(function () { return false; });
const ALL = IDS.map(function () { return true; });
const WITHOUT_WINTER = IDS.map(function (id) { return id !== 'abbey_hungry_winter'; });
// One certain choice for each event, in the order of the list above.
const CHOICES = [0, 2, 1, 2, 2, 2];
const RESOLVED = [
  { resolved:true, gold:0, piety:1, prestige:0 },
  { resolved:true, gold:0, piety:1, prestige:-1 },
  { resolved:true, gold:0, piety:1, prestige:0 },
  { resolved:true, gold:0, piety:1, prestige:-1 },
  { resolved:true, gold:0, piety:1, prestige:-1 },
  { resolved:true, gold:0, piety:-1, prestige:0 }
];

// Evaluates the events against the live campaign without rolling chances.
function eligibility(ids) {
  const s = FB.state;
  return ids.map(function (id) {
    const ev = FB.eventById(id);
    return FB.eventPeriodEnabled(s, ev) && FB.systemContentEnabled(s, ev) &&
      FB.checkTrigger(s, ev.trigger, {});
  });
}

// Moves the calendar to a season that is, or is not, a winter in the home county.
function setSeason(winter) {
  const s = FB.state, kinds = ['winter', 'mild_winter', 'cool_season'];
  for (let season = 0; season < 4; season++) {
    s.date.season = season;
    if ((kinds.indexOf(FB.localSeason(s, s.player.provinceId)) >= 0) === winter) return true;
  }
  return false;
}

function resolveChoices(input) {
  const s = FB.state;
  return input.ids.map(function (id, index) {
    const ev = FB.eventById(id);
    s.player.gold = 100;
    s.player.piety = 100;
    s.player.prestige = 100;
    const resolved = !!FB.resolveEventOption(s, ev, ev.options[input.choices[index]],
      FB.eventContextFor(s, ev, {}), { automated:true });
    return { resolved:resolved, gold:s.player.gold - 100,
      piety:Math.sign(s.player.piety - 100), prestige:Math.sign(s.player.prestige - 100) };
  });
}

function eventTexts(sex) {
  const s = FB.state;
  s.chars[s.player.charId].sex = sex;
  return ['abbey_rule_slack', 'abbey_disputed_election', 'abbey_runaway'].map(function (id) {
    return FB.eventText(s, s.player.charId, FB.eventById(id), 'text', {});
  });
}

test('a head earned through the monastic path receives the house events', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'711', scenario:'toledo_household_711', declaredOpening:true });
  await page.evaluate(function () {
    const s = FB.state, c = s.chars[s.player.charId];
    c.religion = 'chalcedonian';
    c.sex = 'm';
    c.born = s.date.year - 40;
    c.skills.lea = 20;
  });
  expect(await page.evaluate(setSeason, true)).toBe(true);
  expect(await page.evaluate(eligibility, IDS)).toEqual(NONE);

  const promotion = await page.evaluate(function () {
    const s = FB.state, c = s.chars[s.player.charId];
    FB.setCareer(s, c, 'monk', 'master');
    FB.careerOf(s, c).experience = 20;
    c.religiousRanks = Object.assign({}, c.religiousRanks, { late_antique_monastic:1 });
    s.player.piety = 400;
    s.player.prestige = 400;
    const advanced = FB.takeReligiousStep(s, c);
    return { advanced:advanced, flag:!!s.player.flags.abbot };
  });
  expect(promotion).toEqual({ advanced:true, flag:true });
  expect(await page.evaluate(eligibility, IDS)).toEqual(ALL);

  expect(await page.evaluate(setSeason, false)).toBe(true);
  expect(await page.evaluate(eligibility, IDS)).toEqual(WITHOUT_WINTER);
  await page.evaluate(setSeason, true);

  // The community is named for the head's own sex.
  const monks = await page.evaluate(eventTexts, 'm');
  const nuns = await page.evaluate(eventTexts, 'f');
  expect(monks[0]).toContain('monks');
  expect(monks[2]).toContain('monks');
  expect(nuns[0]).toContain('nuns');
  expect(nuns[2]).toContain('nuns');
  expect(monks[1]).toContain('bishop');
  expect(monks.concat(nuns).join(' ')).not.toContain('{');

  // Higher office takes the head away from the house.
  await page.evaluate(function () { FB.state.player.flags.bishop = 1; });
  expect(await page.evaluate(eligibility, IDS)).toEqual(NONE);
  await page.evaluate(function () {
    delete FB.state.player.flags.bishop;
    FB.state.player.flags.pope = 1;
  });
  expect(await page.evaluate(eligibility, IDS)).toEqual(NONE);
  await page.evaluate(function () { delete FB.state.player.flags.pope; });

  // Every faith with a monastic path is served, and a faith without one is not.
  const byFaith = await page.evaluate(function (input) {
    const s = FB.state, c = s.chars[s.player.charId];
    const out = {};
    input.faiths.forEach(function (faith) {
      c.religion = faith;
      out[faith] = input.ids.every(function (id) {
        return FB.checkTrigger(s, FB.eventById(id).trigger, {});
      });
    });
    c.religion = 'chalcedonian';
    return out;
  }, { ids:IDS, faiths:['catholic', 'nicene', 'homoian', 'chalcedonian', 'miaphysite', 'east_syriac',
    'germanic_pagan', 'rabbanite'] });
  expect(byFaith).toEqual({ catholic:true, nicene:true, homoian:true, chalcedonian:true,
    miaphysite:true, east_syriac:true, germanic_pagan:false, rabbanite:false });

  const poor = await page.evaluate(function () {
    const s = FB.state, ev = FB.eventById('abbey_hungry_winter');
    s.player.gold = 0;
    return ev.options.map(function (option) { return FB.eventOptionStatus(s, ev, option, {}).ready; });
  });
  expect(poor).toEqual([false, true, true]);
  expect(await page.evaluate(resolveChoices, { ids:IDS, choices:CHOICES })).toEqual(RESOLVED);
});

test('an elected abbess receives the events and a fresh household does not', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'867', code:'PERIOD-867-farmer-london-m-Period' });
  expect(await page.evaluate(setSeason, true)).toBe(true);
  expect(await page.evaluate(eligibility, IDS)).toEqual(NONE);

  const elected = await page.evaluate(function () {
    const s = FB.state, p = s.player, c = s.chars[p.charId];
    FB.game.setPaused(true);
    p.tier = 2; p.provs = []; p.piety = 300; p.prestige = 300;
    p.profession = 'monk'; p.professionBack = null;
    c.sex = 'f'; c.religion = 'catholic'; c.station = 2;
    c.born = s.date.year - 40; c.spouseId = null; c.betrothedId = null;
    c.skills.lea = 15; c.traits = []; delete c.unfree;
    c.career = { profession:'monk', rank:'master', experience:12,
      startedYear:s.date.year - 12, chosen:true, guildRank:'none', guildStanding:0 };
    c.religiousRanks = { catholic_monastic:2 };
    for (const id in s.chars) {
      if (s.chars[id].spouseId === c.id) s.chars[id].spouseId = null;
      if (s.chars[id].betrothedId === c.id) s.chars[id].betrothedId = null;
    }
    FB.touchFamily();
    FB.realmRulerCharacter(s, s.owner[p.provinceId]);
    const chance = FB.chance;
    FB.chance = function () { return true; };
    try { FB.seekAbbeyAppointment(s, null, c); }
    finally { FB.chance = chance; }
    return { office:!!FB.abbeyOf(s), flag:!!p.flags.abbot };
  });
  expect(elected).toEqual({ office:true, flag:true });
  expect(await page.evaluate(eligibility, IDS)).toEqual(ALL);

  const authored = await page.evaluate(function (ids) {
    return ids.map(function (id) {
      const ev = FB.eventById(id);
      return { pack:ev.pack, systems:ev.systems, reader:ev.trigger.state !== undefined };
    });
  }, IDS);
  expect(authored).toEqual(IDS.map(function () {
    return { pack:'medieval_life', systems:['abbeys'], reader:false };
  }));
});

test('late antiquity keeps the house events closed', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'cleric_476', declaredOpening:true });
  await page.evaluate(function () { FB.state.player.flags.abbot = 1; });
  expect(await page.evaluate(setSeason, true)).toBe(true);
  expect(await page.evaluate(eligibility, IDS)).toEqual(NONE);
});
