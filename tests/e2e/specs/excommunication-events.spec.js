'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_faith_life.js', 'data/events_household_life.js', 'data/economy.js', 'data/cultures.js',
  'data/eras.js', 'data/systems.js', 'data/lexicons.js', 'data/papacy.js', 'data/bookmarks.js',
  'data/bookmark_476.js', 'data/bookmark_711.js', 'data/bookmark_800.js', 'data/bookmark_1096.js',
  'data/bookmark_1204.js', 'data/bookmark_1241.js', 'js/events.js', 'js/papacy.js', 'js/economy.js',
  'js/lexicon.js', 'js/systems.js', 'js/station.js', 'js/model.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const MARKET = 'excommunicate_market';
const SERVANTS = 'excommunicate_servants';
const VISITOR = 'excommunicate_night_visitor';
const RIVAL = 'excommunicate_rival';
const OATHS = 'excommunicate_oaths';
const ROAD = 'excommunicate_road_back';
const IDS = [MARKET, SERVANTS, VISITOR, RIVAL, OATHS, ROAD];
const COMMONER = [MARKET, VISITOR, ROAD];
const CODE_867 = 'PERIOD-867-farmer-london-m-Period';

// The events whose period, systems and trigger pass now, without rolling chances.
function eligible(ids) {
  const s = FB.state;
  return ids.filter(function (id) {
    const ev = FB.eventById(id);
    return FB.eventPeriodEnabled(s, ev) && FB.systemContentEnabled(s, ev) &&
      FB.checkTrigger(s, ev.trigger, {});
  });
}

// An adult lay Latin Christian household with no sentence.
function layCatholic() {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
  FB.game.setPaused(true);
  c.religion = 'catholic';
  c.born = s.date.year - 30;
  p.tier = 1;
  p.profession = 'farmer';
  ['bishop', 'abbot', 'cardinal', 'pope'].forEach(function (flag) { delete p.flags[flag]; });
}

// Sentences the player through the ordinary papal action.
function excommunicate() {
  const s = FB.state, c = s.chars[s.player.charId], papacy = FB.ensurePapacy(s);
  const obedienceId = FB.papalObedienceForCharacter(s, c);
  const obedience = papacy.obediences[obedienceId];
  obedience.authority = 100;
  obedience.piety = 1000;
  return !!FB.papalExcommunicate(s, c, obedienceId, true);
}

function setTier(tier) { FB.state.player.tier = tier; }

test('each event needs a live sentence and no choice lifts it', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'867', code:CODE_867 });
  await page.evaluate(layCatholic);

  const authored = await page.evaluate(function (ids) {
    return ids.map(function (id) {
      const ev = FB.eventById(id);
      return { pack:ev.pack, systems:ev.systems, custom:ev.trigger.custom,
        reader:ev.trigger.state !== undefined, twin:!!FB.eventById(id + '_medieval') };
    });
  }, IDS);
  expect(authored).toEqual(IDS.map(function () {
    return { pack:'medieval_life', systems:['papacy', 'excommunication'],
      custom:'lay_player_excommunicated', reader:false, twin:false };
  }));

  await page.evaluate(function () { FB.getRole(FB.state, 'rival', true); });
  for (const tier of [1, 2, 4]) {
    await page.evaluate(setTier, tier);
    expect(await page.evaluate(eligible, IDS), 'unsentenced tier ' + tier).toEqual([]);
  }
  // The trait alone is not a recorded sentence.
  await page.evaluate(function () {
    const c = FB.state.chars[FB.state.player.charId];
    FB.addTrait(c, 'excommunicated');
  });
  expect(await page.evaluate(eligible, IDS)).toEqual([]);

  expect(await page.evaluate(excommunicate)).toBe(true);
  const stations = [
    [0, [MARKET, VISITOR, RIVAL, ROAD]],
    [1, [MARKET, VISITOR, RIVAL, ROAD]],
    [2, [MARKET, SERVANTS, VISITOR, RIVAL, ROAD]],
    [4, [SERVANTS, VISITOR, RIVAL, OATHS, ROAD]]
  ];
  for (const station of stations) {
    await page.evaluate(setTier, station[0]);
    expect(await page.evaluate(eligible, IDS), 'tier ' + station[0]).toEqual(station[1]);
  }

  // The rival event needs a rival.
  await page.evaluate(function () {
    FB.state.player.tier = 1;
    delete FB.state.roles.rival;
  });
  expect(await page.evaluate(eligible, IDS)).toEqual(COMMONER);
  await page.evaluate(function () { FB.getRole(FB.state, 'rival', true); });

  // Clergy, vowed religious, children and other faiths are not served.
  for (const flag of ['bishop', 'abbot', 'cardinal', 'pope']) {
    await page.evaluate(function (name) { FB.state.player.flags[name] = 1; }, flag);
    expect(await page.evaluate(eligible, IDS), flag).toEqual([]);
    await page.evaluate(function (name) { delete FB.state.player.flags[name]; }, flag);
  }
  for (const profession of ['monk', 'priest']) {
    await page.evaluate(function (name) { FB.state.player.profession = name; }, profession);
    expect(await page.evaluate(eligible, IDS), profession).toEqual([]);
  }
  // A lord's former calling does not make the lord a cleric.
  await page.evaluate(setTier, 4);
  expect(await page.evaluate(eligible, IDS)).toContain(OATHS);
  await page.evaluate(function () {
    const s = FB.state;
    s.player.profession = 'farmer';
    s.chars[s.player.charId].born = s.date.year - 12;
  });
  expect(await page.evaluate(eligible, IDS)).toEqual([]);
  await page.evaluate(function () {
    const s = FB.state, c = s.chars[s.player.charId];
    c.born = s.date.year - 30;
    c.religion = 'sunni';
  });
  expect(await page.evaluate(eligible, IDS)).toEqual([]);
  await page.evaluate(function () { FB.state.chars[FB.state.player.charId].religion = 'catholic'; });

  const texts = await page.evaluate(function (ids) {
    const s = FB.state;
    return ids.map(function (id) {
      return FB.eventText(s, s.player.charId, FB.eventById(id), 'text', {});
    });
  }, [VISITOR, ROAD]);
  expect(texts[0]).toContain('clergy');
  expect(texts[1]).toContain('Pope');
  expect(texts.join(' ')).not.toContain('{');

  // One certain choice for each event.
  const resolved = await page.evaluate(function (input) {
    const s = FB.state;
    return input.ids.map(function (id, index) {
      const ev = FB.eventById(id);
      s.player.gold = 100;
      s.player.piety = 100;
      s.player.prestige = 100;
      const done = !!FB.resolveEventOption(s, ev, ev.options[input.choices[index]],
        FB.eventContextFor(s, ev, {}), { automated:true });
      return { done:done, gold:Math.sign(s.player.gold - 100),
        piety:Math.sign(s.player.piety - 100), prestige:Math.sign(s.player.prestige - 100) };
    });
  }, { ids:IDS, choices:[0, 2, 1, 2, 0, 0] });
  expect(resolved).toEqual([
    { done:true, gold:-1, piety:0, prestige:0 },
    { done:true, gold:0, piety:1, prestige:-1 },
    { done:true, gold:0, piety:1, prestige:-1 },
    { done:true, gold:0, piety:1, prestige:-1 },
    { done:true, gold:-1, piety:0, prestige:1 },
    { done:true, gold:0, piety:1, prestige:-1 }
  ]);

  // Every choice leaves the sentence for the papacy rules to lift.
  const sanction = await page.evaluate(function (ids) {
    const s = FB.state, c = s.chars[s.player.charId];
    function snapshot() {
      return JSON.stringify([FB.playerExcommunicatedBy(s),
        FB.ensurePapacy(s).grounds[c.id] || [], c.traits.indexOf('excommunicated') >= 0]);
    }
    const before = snapshot();
    const unresolved = [];
    ids.forEach(function (id) {
      const ev = FB.eventById(id);
      ev.options.forEach(function (option, index) {
        s.player.gold = 100;
        if (!FB.resolveEventOption(s, ev, option, FB.eventContextFor(s, ev, {}),
          { automated:true })) unresolved.push(id + ':' + index);
      });
    });
    return { unresolved:unresolved, unchanged:before === snapshot(),
      live:!!FB.playerExcommunicatedBy(s) };
  }, IDS);
  expect(sanction).toEqual({ unresolved:[], unchanged:true, live:true });

  const absolved = await page.evaluate(function () {
    const s = FB.state;
    s.player.war = null;
    s.player.gold = 1000;
    s.player.piety = 1000;
    return FB.papalAbsolve(s, s.player.charId);
  });
  expect(absolved).toBe(true);
  expect(await page.evaluate(eligible, IDS)).toEqual([]);
});

for (const bookmark of ['711', '800', '1066', '1096', '1204', '1241']) {
  test('a sentenced household in ' + bookmark + ' receives the events', async function ({ page }, info) {
    await beginBookmark(page, info, bookmark);
    await page.evaluate(layCatholic);
    await page.evaluate(function () { delete FB.state.roles.rival; });
    expect(await page.evaluate(eligible, IDS)).toEqual([]);
    expect(await page.evaluate(excommunicate)).toBe(true);
    expect(await page.evaluate(eligible, IDS)).toEqual(COMMONER);
  });
}

test('late antiquity keeps the events closed', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'cleric_476', declaredOpening:true });
  await page.evaluate(layCatholic);
  await page.evaluate(function () {
    FB.addTrait(FB.state.chars[FB.state.player.charId], 'excommunicated');
  });
  expect(await page.evaluate(eligible, IDS)).toEqual([]);
});

test('a JSON mod event can use the same lay sentence condition', async function ({ page }, info) {
  const id = 'mod_excommunicate_pilgrim_road';
  const mod = { name:'Penitent road', events:[
    { id:id, pack:'medieval_life', systems:['papacy', 'excommunication'], title:'The Penitent Road',
      trigger:{ custom:'lay_player_excommunicated', pietyMin:20, chance:0.1 }, weight:3,
      text:'A long road is offered to you as a penance.',
      options:[
        { label:'Set out.', effects:{ piety:5 } },
        { label:'Stay at home.', effects:{ prestige:-2 } }
      ] }
  ] };
  await openGameWithMods(page, info, JSON.stringify(mod));
  expect(await page.evaluate(function (candidate) { return FB.mods.validate(candidate); }, mod)).toEqual([]);
  await startPreparedParityGame(page, { unhide:true, bookmark:'867', code:CODE_867 });
  await page.evaluate(layCatholic);
  await page.evaluate(function () { FB.state.player.piety = 50; });
  expect(await page.evaluate(eligible, [id])).toEqual([]);
  expect(await page.evaluate(excommunicate)).toBe(true);
  await page.evaluate(function () { FB.state.player.piety = 50; });
  expect(await page.evaluate(eligible, [id])).toEqual([id]);
  await page.evaluate(function () { FB.state.player.piety = 0; });
  expect(await page.evaluate(eligible, [id])).toEqual([]);
});
