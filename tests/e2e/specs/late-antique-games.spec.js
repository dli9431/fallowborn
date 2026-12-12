'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/tournaments.js', 'data/events_tournament.js', 'data/eras.js', 'data/lexicons.js',
  'data/cultures.js', 'data/technology.js', 'data/systems.js', 'data/bookmark_451.js', 'data/bookmark_476.js',
  'data/bookmark_493.js', 'data/bookmark_568.js', 'data/bookmark_634.js', 'data/bookmark_711.js',
  'js/tournaments.js', 'js/ui_tournaments.js', 'js/lexicon.js', 'js/i18n.js', 'js/systems.js', 'js/events.js',
  'js/population.js', 'js/model.js', 'js/station.js', 'js/world.js', 'js/travel.js', 'js/mods.js', 'js/main.js'
]);
dependsOnRuntime(__filename, ['data/gatherings_west.js', 'data/gatherings_east.js',
  'data/gatherings_south.js', 'js/agency.js']);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startParityGame } = require('../support/game/parity');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every worded screen below must avoid these.
const MEDIEVAL = /joust|herald|knight|melee|tourn|furusiyya|\bgentry\b|\blists\b/i;

/* Regional gathering programmes the hosting form lists after the five shared
   ones, in table order. The form keeps those a venue cannot hold, disabled.
   West: Marchfield to 987, Thing to 1300, Óenach to 1168, feast at any date.
   East: hippodrome 451 to 1204; the rest at any date. South: Nowruz and
   Mihragan to 651, Eid from 624, poetry fair 540 to 747; the rest at any date. */
const WEST = ['Marchfield assembly', 'Thing gathering', 'Óenach fair', 'Court feast'];
const EAST = ['Hippodrome races of the Blues', 'Hippodrome races of the Greens', 'Banquet in the imperial manner',
  'Slavic summer festival', 'Steppe games', 'Kurultai'];
const SASANIAN = ['Polo and open games', 'Nowruz festival', 'Mihragan festival'];
const CHURCHES = ['Coptic saint’s mulid', 'Timkat festival'];

/* Stages a peaceful ruler at the start's own county, beside one independent
   ruler elsewhere who can pay for games. */
async function stageRuler(page) {
  return page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, p = s.player, c = s.chars[p.charId];
    Object.keys(s.realms).forEach(function (rid) { s.realms[rid].war = null; });
    s.wars = {}; s.greatHolyWar = null; s.rebellions = { groups:{}, cooldowns:{} };
    p.war = null; p.greatHolyWar = null; p.militaryService = null; p.travel = null;
    p.flags.with_liege_host = false; p.flags.on_campaign = false; p.flags.in_prison = false;
    p.tier = 6; p.provs = [p.provinceId]; p.liege = null; p.gold = 1000000;
    c.station = 4; c.sex = 'm'; c.health = 10; c.born = s.date.year - 30;
    c.skills.mar = 10; c.skills.dip = 10; c.skills.lea = 10;
    s.date.season = 0; s.date.day = 1;
    FB.foundPlayerRealm(s);
    s.realms.player.capital = p.provinceId; s.realms.player.liege = null;
    s.owner[p.provinceId] = 'player'; s.holder[p.provinceId] = 'player'; s.dev[p.provinceId] = 10;
    FB.invalidateRealmCache(); FB.ensureSettlementLordships(s);
    FB.tournaments.ensure(s); s.eventQueue = [];
    const home = FB.tournaments.capacity(s, p.provinceId, 'local').kingdom;
    const hostRealm = Object.keys(s.realms).sort().find(function (rid) {
      const r = s.realms[rid], person = FB.realmRulerCharacterSnapshot(s, rid);
      if (rid === 'player' || !r.alive || r.liege || !r.capital || !person || !s.chars[person.id] ||
          FB.ageOf(person, s.date.year) < 16 || !FB.settlementsOf(s, r.capital).length) return false;
      const route = FB.travelRoute(p.provinceId, r.capital);
      return route && route.length >= 2 && route.length <= 20 &&
        FB.tournaments.capacity(s, r.capital, 'local').kingdom !== home &&
        FB.tournaments.dates(s, person.id, r.capital).length > 0 &&
        FB.settlementConstructionAuthority(s, r.capital, 0, rid).direct;
    });
    if (!hostRealm) throw new Error('This world needs a nearby independent host.');
    const host = s.chars[FB.realmRulerCharacterSnapshot(s, hostRealm).id];
    s.realms[hostRealm].treasury.gold = 1000000; s.realms[hostRealm].treasury.militaryAccrued = 0;
    host.health = 10;
    return { home:p.provinceId, id:p.charId, host:host.id, hostRealm:hostRealm, venue:s.realms[hostRealm].capital };
  });
}

// Each tag becomes a space, so neighbouring labels never join into a new word.
function words(html) { return html.replace(/<[^>]*>/g, ' '); }

async function sheet(page) {
  return words(await page.evaluate(function () { return document.getElementById('genmodal').innerHTML; }));
}

test('games open in every late antique start, stay closed in 711 and keep their place in medieval starts',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    expect(await page.evaluate(function () {
      const open = {};
      ['451','476','493','568','634','711','867','1066'].forEach(function (id) {
        open[id] = FB.systems.enabledForBookmark(FB.bookmark(id), 'tournaments');
      });
      return { open:open, era:FBDATA.eras.late_antique.systems.enable.indexOf('tournaments') >= 0,
        review:FBDATA.techImpactReviews.features.late_antique_games.mode,
        faults:FB.tournaments.validateData(FBDATA.tournaments, FBDATA.tournamentRules) };
    })).toEqual({
      open:{ 451:true, 476:true, 493:true, 568:true, 634:true, 711:false, 867:true, 1066:true },
      era:true, review:'none', faults:[]
    });
  });

for (const row of [
  { bookmark:'476', programme:'circus_races', headline:'chariot_race',
    // Circus games are late antique, to 549.
    regional:['Circus games and largesse'].concat(WEST, EAST, SASANIAN, CHURCHES),
    start:function (page, info) {
      return startParityGame(page, info, { bookmark:'476',
        code:'PERIOD-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian' });
    } },
  { bookmark:'634', programme:'horse_races', headline:'horse_race',
    regional:WEST.concat(EAST, SASANIAN, ['Eid feast', 'Arabian poetry fair'], CHURCHES),
    start:function (page, info) { return beginBookmark(page, info, '634', 'frontier_household_634'); } }
]) {
  test(row.bookmark + ' hosts games from the calendar in period words', async function ({ page }, testInfo) {
    await row.start(page, testInfo);
    const ids = await stageRuler(page);
    await page.evaluate(function () { FB.ui.showHostGames(); });
    const programmes = page.locator('#games-programmes');
    await expect(programmes).toHaveValue(row.programme);
    expect(await programmes.locator('option').allTextContents()).toEqual(['Martial games', 'Mounted martial games',
      'Foot races and mock battles', 'Horse races and open contests', 'Circus races and shows'].concat(row.regional));
    expect(await sheet(page)).not.toMatch(MEDIEVAL);
    await page.locator('#games-review').click();
    await expect(page.locator('#games-fund')).toBeVisible();
    expect(await sheet(page)).not.toMatch(MEDIEVAL);
    await page.locator('#games-fund').click();
    const booked = await page.evaluate(function (ids) {
      const s = FB.state, e = FB.tournaments.active(s).find(function (e) { return e.hostId === ids.id; });
      FB.ui.showTournament(e.id);
      return { id:e.id, programme:e.programme, contests:Object.keys(e.contests) };
    }, ids);
    expect(booked.programme).toBe(row.programme);
    expect(booked.contests[0]).toBe(row.headline);
    expect(await sheet(page)).not.toMatch(MEDIEVAL);

    // A race needs rank and training, not battle equipment.
    const entry = await page.evaluate(function (input) {
      const s = FB.state, T = FB.tournaments, bonus = FB.itemBonusReadOnly;
      try {
        FB.itemBonusReadOnly = function () { return 0; };
        const ready = T.entry(s, input.event, input.id, input.track).reasons;
        const tier = s.player.tier;
        s.player.tier = 1;
        const humble = T.entry(s, input.event, input.id, input.track).reasons;
        s.player.tier = tier;
        return { ready:ready, humble:humble.find(function (reason) { return reason.indexOf('Elite entry') === 0; }) };
      } finally { FB.itemBonusReadOnly = bonus; }
    }, { event:booked.id, id:ids.id, track:row.headline });
    expect(entry).toEqual({ ready:[],
      humble:'Elite entry requires Curialis rank, or Soldiering training, Martial 8 and an open victory or 40 Standing with this host.' });
  });

  test(row.bookmark + ' travels to a foreign ruler’s games and competes', async function ({ page }, testInfo) {
    await row.start(page, testInfo);
    const ids = await stageRuler(page);
    const event = await page.evaluate(function (ids) {
      const s = FB.state, T = FB.tournaments, venue = { provinceId:ids.venue, settlement:0 };
      const q = T.quote(s, { hostId:ids.host, provinceId:ids.venue, settlement:0, scale:'local',
        programme:T.defaultProgramme(s, ids.host, venue), startTurn:T.dates(s, ids.host, ids.venue)[0] });
      if (!q.ok) throw new Error(q.reasons.join(' '));
      const e = T.book(s, q);
      FB.ui.showGamesTravel(e.id);
      return { id:e.id, programme:e.programme };
    }, ids);
    expect(['foot_races', 'horse_races', 'circus_races']).toContain(event.programme);
    await expect(page.locator('#genmodal')).toContainText('Journey to the games');
    expect(await sheet(page)).not.toMatch(MEDIEVAL);
    const result = await page.evaluate(function (input) {
      const s = FB.state, T = FB.tournaments, e = T.get(s, input.event), id = s.player.charId;
      FB.ui.closeModal();
      const departed = T.depart(s, T.travelQuote(s, e.id));
      s.player.travel.phase = 'arrived'; s.player.travel.currentId = e.provinceId; s.player.travel.remainingRoute = [];
      s.turn = e.startTurn; e.status = 'running';
      FB.ui.showGamesActivities(e.id);
      const activities = document.getElementById('genmodal').innerHTML;
      FB.ui.closeModal();
      const track = e.contests.footrace ? 'footrace' : 'archery';
      const entered = !!T.enter(s, T.entry(s, e.id, id, track));
      s.turn = e.startTurn + 1; s.eventQueue = [];
      const ev = FB.eventById('scheduled_games_round');
      const ctx = { tournamentId:e.id, tournamentCharId:id, tournamentTrack:track, tournamentRound:0,
        locationId:e.provinceId, tournamentKind:'round', venue:T.venueName(s, e) };
      const resolved = !!FB.resolveEventOption(s, ev, ev.options[0], ctx);
      return { departed:departed, activities:activities, entered:entered, resolved:resolved,
        round:e.contests[track].round, stale:FB.eventOptionStatus(s, ev, ev.options[3], ctx).ready };
    }, { event:event.id });
    expect(words(result.activities)).toContain('Foot race');
    expect(words(result.activities)).not.toMatch(MEDIEVAL);
    expect(result).toMatchObject({ departed:true, entered:true, resolved:true, round:1, stale:false });
  });
}

test('476 reads every games event in period words for each faith branch', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'476',
    code:'PERIOD-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian' });
  const result = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], faith = me.religion, lines = [], closed = [];
    s.player.gold = 500;
    const ctx = { lord:'Odoacer', venue:'Ravenna', tournamentHost:'Odoacer', roundNumber:1, injuryRisk:1, severeRisk:0.1 };
    const pack = FBDATA.events.filter(function (ev) { return ev.pack === 'tournament'; });
    [faith, 'sunni', 'norse_pagan'].forEach(function (id) {
      me.religion = id;
      pack.forEach(function (ev) {
        if (!FB.eventPeriodEnabled(s, ev)) closed.push(ev.id);
        function read(path, value) { if (value !== undefined) lines.push(FB.eventText(s, me.id, ev, path, ctx)); }
        read('title', ev.title); read('text', ev.text); read('desc', ev.desc);
        ev.options.forEach(function (o, i) {
          const at = 'options.' + i + '.';
          read(at + 'label', o.label); read(at + 'desc', o.desc);
          ['success', 'failure'].forEach(function (key) { if (o[key]) read(at + key + '.text', o[key].text); });
        });
      });
    });
    const invitation = FB.eventById('tournament_invitation');
    function ready() {
      return invitation.options.map(function (o) { return FB.eventOptionStatus(s, invitation, o, ctx).visible; });
    }
    me.religion = faith; const wagering = ready();
    me.religion = 'sunni'; const abstaining = ready();
    me.religion = faith;
    const text = FB.eventText(s, me.id, invitation, 'text', ctx);
    const gold = s.player.gold, chance = FB.chance;
    let fought;
    try {
      FB.chance = function () { return true; };
      fought = !!FB.resolveEventOption(s, invitation, invitation.options[1], FB.eventContextFor(s, invitation, {}));
    } finally { FB.chance = chance; }
    return { lines:lines, closed:closed, wagering:wagering, abstaining:abstaining, text:text,
      fought:fought, won:s.player.gold - gold };
  });
  expect(result.closed).toEqual([]);
  expect(result.lines.filter(function (line) { return MEDIEVAL.test(line); })).toEqual([]);
  expect(result.text).toBe('Word runs ahead of the criers: Romulus Augustulus will hold games while the roads are dry, with races, wrestling, a mock battle and a purse for the winner. Every ambitious young man in the province means to be there. Will you go?');
  // The lance contest is hidden; a wager or a gift follows the faith's abstentions.
  expect(result.wagering).toEqual([false, true, true, false, true, true]);
  expect(result.abstaining).toEqual([false, true, false, true, true, true]);
  expect({ fought:result.fought, won:result.won }).toEqual({ fought:true, won:8 });
});

test('476 circus races need a city that kept a circus, and AI hosts choose period games',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, { bookmark:'476',
      code:'PERIOD-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian' });
    const ids = await stageRuler(page);
    const result = await page.evaluate(function (ids) {
      const s = FB.state, T = FB.tournaments, venue = { provinceId:ids.home, settlement:0 };
      const spec = { hostId:ids.id, provinceId:ids.home, settlement:0, scale:'local', programme:'circus_races',
        startTurn:T.dates(s, ids.id, ids.home)[0] };
      const city = T.quote(s, spec).ok, culture = FB.countyCulture;
      let gothic, reasons, options;
      try {
        FB.countyCulture = function () { return 'gothic'; };
        gothic = T.defaultProgramme(s, ids.id, venue);
        reasons = T.quote(s, spec).reasons;
        FB.ui.showHostGames();
        const select = document.getElementById('games-programmes');
        options = { value:select.value, blocked:Array.from(select.options).filter(function (o) { return o.disabled; })
          .map(function (o) { return o.value; }) };
        FB.ui.closeModal();
      } finally { FB.countyCulture = culture; }
      const rng = FB.rng;
      try {
        FB.rng = function () { return 0; };
        delete s.tournaments.lastSeason;
        T.season(s);
      } finally { FB.rng = rng; }
      const programmes = {};
      T.active(s).forEach(function (e) { if (e.hostId !== ids.id) programmes[e.programme] = true; });
      return { city:city, gothic:gothic, reasons:reasons, options:options, programmes:Object.keys(programmes) };
    }, ids);
    expect(result).toMatchObject({ city:true, gothic:'foot_races',
      reasons:['This settlement cannot hold the chosen programme.'],
      // A Gothic county holds none of these; the court feast it can hold stays open.
      options:{ value:'foot_races', blocked:['circus_races', 'west_circus_games', 'west_marchfield',
        'west_thing', 'west_oenach', 'east_hippodrome_blues', 'east_hippodrome_greens', 'east_imperial_banquet',
        'east_slavic_summer', 'east_steppe_games', 'east_kurultai', 'chovgan_games', 'nowruz_festival',
        'mihragan_festival', 'coptic_mulid', 'ethiopian_timkat'] } });
    expect(result.programmes.length).toBeGreaterThan(0);
    const periodGames = ['foot_races', 'horse_races', 'circus_races'];
    expect(result.programmes.filter(function (id) { return periodGames.indexOf(id) < 0; })).toEqual([]);
  });

test('a JSON mod adds its own place-bound race without battle equipment', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, {
    name:'River races',
    tournaments:{
      programmes:{ boat_races:{ name:'Boat races', headline:'boat_race' } },
      tracks:{ boat_race:{ name:'Boat race', contest:true, elite:true, male:true, skill:'mar', injury:0.02, severe:0.001 } }
    },
    tournamentRules:{
      programmes:{ boat_races:{ contests:['boat_race', 'wrestling'], priority:90,
        venueKinds:['village', 'town', 'city'], venueCultures:['english'] } },
      tracks:{ boat_race:{ resolution:'score', prize:'headline', equipment:false } }
    }
  });
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, T = FB.tournaments, culture = FB.countyCulture;
    const venue = { provinceId:s.player.provinceId, settlement:0 };
    function choose(id) {
      FB.countyCulture = function () { return id; };
      return T.defaultProgramme(s, s.player.charId, venue);
    }
    function faults(change) {
      const rules = JSON.parse(JSON.stringify(FBDATA.tournamentRules));
      change(rules);
      return T.validateData(FBDATA.tournaments, rules);
    }
    try {
      return { english:choose('english'), greek:choose('greek'),
        culture:faults(function (r) { r.programmes.boat_races.venueCultures = ['no_such_culture']; }),
        kind:faults(function (r) { r.programmes.boat_races.venueKinds = ['harbour']; }),
        equipment:faults(function (r) { r.tracks.wrestling.equipment = false; }) };
    } finally { FB.countyCulture = culture; }
  });
  expect(result).toEqual({ english:'boat_races', greek:'martial',
    culture:['tournamentRules.programmes.boat_races.venueCultures contains invalid or repeated references.'],
    kind:['tournamentRules.programmes.boat_races.venueKinds contains invalid or repeated references.'],
    equipment:['tournamentRules.tracks.wrestling.equipment applies only to an elite contest.'] });
});
