'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_faith_life.js', 'data/events_household_life.js', 'data/cultures.js', 'data/eras.js',
  'data/systems.js', 'data/lexicons.js', 'data/map_data.js', 'data/units.js', 'data/bookmarks.js',
  'data/bookmark_476.js', 'data/bookmark_800.js', 'data/bookmark_1096.js', 'data/bookmark_1204.js',
  'data/bookmark_1241.js', 'js/events.js', 'js/holywar.js', 'js/armies.js', 'js/world.js',
  'js/fiscal.js', 'js/lexicon.js', 'js/systems.js', 'js/model.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const JIHAD = ['ghw_jihad_volunteers', 'ghw_jihad_equipping_gifts'];
const SACRED = ['ghw_sacred_farm_spears', 'ghw_sacred_warbands'];
const OTHER = ['ghw_other_faithful_arms', 'ghw_other_hired_blades'];
const IDS = JIHAD.concat(SACRED, OTHER);
// One player faith for each holy war tradition, and the events it opens.
const FAITHS = [['sunni', JIHAD], ['norse_pagan', SACRED], ['zoroastrian', OTHER], ['catholic', []]];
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

// An adult sovereign with money and no holy war.
function sovereign() {
  const s = FB.state, p = s.player, c = s.chars[p.charId];
  FB.game.setPaused(true);
  c.born = s.date.year - 30;
  p.liege = null;
  p.tier = 6;
  p.provs = [p.provinceId];
  s.owner[p.provinceId] = 'player';
  s.holder[p.provinceId] = 'player';
  FB.foundPlayerRealm(s);
  s.realms.player.liege = null;
  p.gold = 100;
}

function setFaith(faith) {
  const s = FB.state;
  s.chars[s.player.charId].religion = faith;
}

// A live campaign that the player must answer in the field. Recruiting redraws
// the map, so the record carries the target fields that the markers read.
function raise() {
  const s = FB.state;
  s.greatHolyWar = { id:'ghw_9001', phase:'active', callingReligion:'catholic',
    callerRealm:'papacy', leaderRealm:'papacy', targetKingdom:'syria',
    holyCounties:[], objectiveCounties:[], occupations:{}, contribution:{},
    calledTurn:s.turn - 180, launchTurn:s.turn - 1, launchedTurn:s.turn - 1,
    deadlineTurn:s.turn + 2880, resolve:100, result:null, settlement:null,
    participants:{ attackers:[],
      defenders:[{ realm:'player', mandatory:true, sovereign:true }] } };
  s.armies = (s.armies || []).filter(function (a) { return a.realm !== 'player'; });
  s.armies.push({ id:'variety_host', realm:'player', at:s.player.provinceId,
    men:500, size:500 });
}

async function eligibleByFaith(page) {
  const out = [];
  for (const row of FAITHS) {
    await page.evaluate(setFaith, row[0]);
    out.push([row[0], await page.evaluate(eligible, IDS)]);
  }
  return out;
}

const CLOSED = FAITHS.map(function (row) { return [row[0], []]; });

test('each event needs a field host in a live call and its own tradition', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'867', code:CODE_867 });
  await page.evaluate(sovereign);

  const authored = await page.evaluate(function (ids) {
    return ids.map(function (id) {
      const ev = FB.eventById(id);
      return { pack:ev.pack, systems:ev.systems, custom:ev.trigger.custom, wartime:ev.wartime,
        reader:ev.trigger.state !== undefined, choices:ev.options.length >= 2 };
    });
  }, IDS);
  expect(authored).toEqual(IDS.map(function () {
    return { pack:'medieval_life', systems:['great_holy_wars'], custom:'ghw_has_field_host',
      wartime:true, reader:false, choices:true };
  }));

  // No campaign.
  expect(await eligibleByFaith(page)).toEqual(CLOSED);

  await page.evaluate(raise);
  expect(await page.evaluate(function () { return FB.atWarPersonally(FB.state); })).toBe(true);
  expect(await eligibleByFaith(page)).toEqual(FAITHS);

  // The call is still gathering.
  await page.evaluate(function () { FB.state.greatHolyWar.phase = 'preparation'; });
  expect(await eligibleByFaith(page)).toEqual(CLOSED);
  await page.evaluate(function () { FB.state.greatHolyWar.phase = 'active'; });

  // No host in the field.
  await page.evaluate(function () {
    FB.state.armies = FB.state.armies.filter(function (a) { return a.realm !== 'player'; });
  });
  expect(await eligibleByFaith(page)).toEqual(CLOSED);

  // A vassal does not lead a field host.
  await page.evaluate(raise);
  await page.evaluate(function () { FB.state.realms.player.liege = 'papacy'; });
  expect(await eligibleByFaith(page)).toEqual(CLOSED);
  await page.evaluate(function () { FB.state.realms.player.liege = null; });

  // The two offers that are only about money need some.
  await page.evaluate(function () { FB.state.player.gold = 0; });
  await page.evaluate(setFaith, 'norse_pagan');
  expect(await page.evaluate(eligible, IDS)).toEqual([SACRED[0]]);
  await page.evaluate(setFaith, 'zoroastrian');
  expect(await page.evaluate(eligible, IDS)).toEqual([OTHER[0]]);
});

test('choices reinforce the host or trade the men for other gains', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'867', code:CODE_867 });
  await page.evaluate(sovereign);
  await page.evaluate(raise);

  const rows = [
    { id:JIHAD[0], faith:'sunni', option:0, men:120, gold:0, piety:0 },
    { id:JIHAD[0], faith:'sunni', option:1, men:0, gold:-1, piety:1 },
    { id:JIHAD[1], faith:'sunni', option:0, men:75, gold:-1, piety:0 },
    { id:JIHAD[1], faith:'sunni', option:1, men:0, gold:1, piety:-1 },
    { id:SACRED[0], faith:'norse_pagan', option:0, men:120, gold:0, piety:0 },
    { id:SACRED[1], faith:'norse_pagan', option:1, men:100, gold:-1, piety:0 },
    { id:SACRED[1], faith:'norse_pagan', option:2, men:0, gold:-1, piety:1 },
    { id:OTHER[0], faith:'zoroastrian', option:0, men:120, gold:0, piety:0 },
    { id:OTHER[1], faith:'zoroastrian', option:0, men:150, gold:-1, piety:-1 },
    { id:OTHER[1], faith:'zoroastrian', option:2, men:0, gold:0, piety:1 }
  ];
  const results = await page.evaluate(function (input) {
    const s = FB.state;
    return input.map(function (row) {
      const ev = FB.eventById(row.id);
      s.chars[s.player.charId].religion = row.faith;
      s.player.gold = 100;
      s.player.piety = 100;
      const before = FB.playerHost(s).men;
      const done = !!FB.resolveEventOption(s, ev, ev.options[row.option],
        FB.eventContextFor(s, ev, {}), { automated:true });
      const host = FB.playerHost(s);
      return { id:row.id, faith:row.faith, option:row.option, done:done,
        men:host.men - before, size:host.size - host.men,
        gold:Math.sign(s.player.gold - 100), piety:Math.sign(s.player.piety - 100) };
    });
  }, rows);
  expect(results).toEqual(rows.map(function (row) {
    return Object.assign({ done:true, size:0 }, row);
  }));

  const texts = await page.evaluate(function (input) {
    const s = FB.state;
    return input.map(function (pair) {
      s.chars[s.player.charId].religion = pair[1];
      const ev = FB.eventById(pair[0]);
      const parts = [FB.eventText(s, s.player.charId, ev, 'title', {}),
        FB.eventText(s, s.player.charId, ev, 'text', {})];
      ev.options.forEach(function (option, index) {
        parts.push(FB.eventText(s, s.player.charId, ev, 'options.' + index + '.label', {}));
        parts.push(FB.eventText(s, s.player.charId, ev, 'options.' + index + '.desc', {}));
      });
      return parts.join(' ');
    });
  }, [[JIHAD[0], 'sunni'], [JIHAD[1], 'sunni'], [SACRED[0], 'norse_pagan'],
    [SACRED[1], 'norse_pagan'], [OTHER[0], 'zoroastrian'], [OTHER[1], 'zoroastrian']]);
  expect(texts.join(' ')).not.toMatch(/\{|\}/);
  expect(texts[2]).toContain('sworn by the gods to defend the shrines');
  expect(texts[4]).toContain('from one fire temple to the next');
  expect(texts[5]).toContain('mobeds');
});

for (const bookmark of ['800', '1066', '1096', '1204', '1241']) {
  test('a live call in ' + bookmark + ' opens the events by tradition', async function ({ page }, info) {
    await beginBookmark(page, info, bookmark);
    await page.evaluate(sovereign);
    expect(await eligibleByFaith(page)).toEqual(CLOSED);
    await page.evaluate(raise);
    expect(await eligibleByFaith(page)).toEqual(FAITHS);
  });
}

test('late antiquity keeps the events closed', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'cleric_476', declaredOpening:true });
  await page.evaluate(sovereign);
  await page.evaluate(raise);
  expect(await eligibleByFaith(page)).toEqual(CLOSED);
});

test('a JSON mod offer can use the same host and tradition conditions', async function ({ page }, info) {
  const id = 'mod_sacred_smiths';
  const mod = { name:'Smiths of the sacred war', events:[
    { id:id, pack:'medieval_life', systems:['great_holy_wars'], title:'The Smiths Arrive',
      trigger:{ custom:'ghw_has_field_host', faithProps:{ holyWarTradition:'sacred' },
        prestigeMin:20, chance:0.1 }, wartime:true, weight:3,
      text:'Smiths bring their kin to your camp.',
      options:[
        { label:'Arm them.', effects:{ custom:'ghw_recruit_volunteers' } },
        { label:'Keep them at the forge.', effects:{ prestige:2 } }
      ] }
  ] };
  await openGameWithMods(page, info, JSON.stringify(mod));
  expect(await page.evaluate(function (candidate) { return FB.mods.validate(candidate); }, mod)).toEqual([]);
  await startPreparedParityGame(page, { unhide:true, bookmark:'867', code:CODE_867 });
  await page.evaluate(sovereign);
  await page.evaluate(setFaith, 'norse_pagan');
  await page.evaluate(function () { FB.state.player.prestige = 50; });
  expect(await page.evaluate(eligible, [id])).toEqual([]);
  await page.evaluate(raise);
  expect(await page.evaluate(eligible, [id])).toEqual([id]);
  const gained = await page.evaluate(function (eventId) {
    const s = FB.state, ev = FB.eventById(eventId), before = FB.playerHost(s).men;
    FB.resolveEventOption(s, ev, ev.options[0], FB.eventContextFor(s, ev, {}), { automated:true });
    return FB.playerHost(s).men - before;
  }, id);
  expect(gained).toBe(120);
  await page.evaluate(setFaith, 'sunni');
  expect(await page.evaluate(eligible, [id])).toEqual([]);
});
