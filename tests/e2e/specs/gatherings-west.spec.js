'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/gatherings_west.js',
  'data/tournaments.js',
  'data/modifiers.js',
  'data/markets.js',
  'data/events_tournament.js',
  'js/tournaments.js',
  'js/agency.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { startDeterministicGame } = require('../support/game/start');

test.describe.configure({ mode:'parallel' });

/* The ids this file of rows adds. Other regions add their own rows to the
   same tables, so these cases never read a whole table. */
const PROGRAMMES = ['west_circus_games', 'west_marchfield', 'west_thing', 'west_oenach',
  'west_champagne_fair', 'west_feast'];
const PROFILES = ['west_frankish_hosts', 'west_norse_hosts', 'west_gaelic_hosts',
  'west_latin_hosts', 'west_northern_hosts'];

const EARLY = ['west_circus_games', 'west_marchfield', 'west_thing', 'west_oenach', 'west_feast'];
const MIDDLE = ['west_marchfield', 'west_thing', 'west_oenach', 'west_feast'];
/* West programmes some western venue can hold at each date with games. */
const DATES = {
  451:EARLY, 476:EARLY, 493:EARLY,
  568:MIDDLE, 634:MIDDLE, 800:MIDDLE, 867:MIDDLE,
  1066:['west_thing', 'west_oenach', 'west_feast'],
  1096:['west_thing', 'west_oenach', 'west_champagne_fair', 'west_feast'],
  1204:['west_thing', 'west_champagne_fair', 'west_feast'],
  1241:['west_thing', 'west_champagne_fair', 'west_feast']
};

test('the West gathering rows validate and never become a default programme', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (input) {
    const D = FBDATA.tournaments, R = FBDATA.tournamentRules;
    return {
      faults:FB.tournaments.validateData(D, R),
      programmes:input.programmes.map(function (id) {
        return [!!D.programmes[id], R.programmes[id] && R.programmes[id].priority];
      }),
      track:[!!D.tracks.horse_fight, R.tracks.horse_fight && R.tracks.horse_fight.resolution],
      profiles:input.profiles.map(function (id) { return !!R.hostingProfiles[id]; })
    };
  }, { programmes:PROGRAMMES, profiles:PROFILES });
  expect(result.faults).toEqual([]);
  expect(result.programmes).toEqual(PROGRAMMES.map(function () { return [true, 0]; }));
  expect(result.track).toEqual([true, 'duel']);
  expect(result.profiles).toEqual(PROFILES.map(function () { return true; }));
});

/* Runs inside the page and plays one part of a date in a fresh campaign.
   'hosts': AI hosts book their seasons. 'editions': the player is staged as
   the host of one venue for each West programme open at this date and every
   edition runs to its close. 'draws': the weighted choice of each profile. */
function playDate(input) {
  const s = FB.state, T = FB.tournaments, p = s.player, c = s.chars[p.charId];
  const R = FBDATA.tournamentRules;
  FB.game.setPaused(true);
  Object.keys(s.realms).forEach(function (rid) { s.realms[rid].war = null; });
  s.wars = {}; s.greatHolyWar = null; s.rebellions = { groups:{}, cooldowns:{} };
  s.eventQueue = []; s.date.season = 0; s.date.day = 1;
  T.ensure(s);

  function open(programme, venue) {
    return T.programmeOpen(s, programme, venue);
  }
  function listed(weights, venue) {
    return Object.keys(weights).filter(function (id) { return weights[id] > 0 && open(id, venue); }).sort();
  }

  /* AI hosting: with money to spend and every roll succeeding, each group
     books once a season. A date may have a single western host with funds, so
     up to eight seeded seasons give the weights enough choices to show. A date
     with many western hosts stops after the season that shows enough. */
  Object.keys(s.realms).forEach(function (rid) {
    const r = s.realms[rid];
    if (rid !== 'player' && r.alive && r.treasury) { r.treasury.gold = 1000000; r.treasury.militaryAccrued = 0; }
  });
  const chance = R.aiHosting.chance;
  R.aiHosting.chance = 1;
  const ai = [];
  function enoughHosts() {
    const western = ai.filter(function (row) { return /^west_/.test(row.profile); });
    return western.length >= 12 && western.some(function (row) { return /^west_/.test(row.programme); });
  }
  let seasons = 0;
  for (let season = 0; input.part === 'hosts' && season < 8 && !enoughHosts(); season++) {
    seasons++;
    s.tournaments.events = []; s.tournaments.starts = {}; s.eventQueue = [];
    FB.setRngState(0x5eed0800 + season);
    delete s.tournaments.lastSeason;
    T.season(s);
    T.active(s).filter(function (e) { return e.hostId !== p.charId; }).forEach(function (e) {
      const terms = FB.gatheringHostingTerms(s, e.hostId), venue = { provinceId:e.provinceId, settlement:e.settlement };
      ai.push({ profile:terms.profile || '', programme:e.programme,
        listed:terms.programmes ? listed(terms.programmes, venue) : [] });
    });
  }
  R.aiHosting.chance = chance;
  s.tournaments.events = []; s.tournaments.starts = {}; s.eventQueue = [];

  p.war = null; p.greatHolyWar = null; p.militaryService = null; p.travel = null;
  p.flags.with_liege_host = false; p.flags.on_campaign = false; p.flags.in_prison = false;
  p.tier = 6; p.liege = null; p.gold = 1000000;
  c.station = 4; c.sex = 'm'; c.health = 10; c.born = s.date.year - 30;
  c.skills.mar = 10; c.skills.dip = 10; c.skills.lea = 10; c.skills.ste = 10;
  if (!s.realms.player) FB.foundPlayerRealm(s);
  s.realms.player.liege = null;

  function claim(pid) {
    p.provinceId = pid; p.provs = [pid]; s.realms.player.capital = pid;
    s.owner[pid] = 'player'; s.holder[pid] = 'player'; s.dev[pid] = 10;
    FB.invalidateRealmCache(); FB.ensureSettlementLordships(s);
  }
  const counties = Object.keys(FB.world.byId).sort();
  /* The first county whose settlement can hold the programme and whose
     owner, once it is the player, may book it. */
  function venueFor(programme) {
    let refused = [];
    for (let i = 0; i < counties.length; i++) {
      const pid = counties[i];
      if (!s.owner[pid]) continue;
      const sites = FB.settlementsOf(s, pid);
      for (let n = 0; n < sites.length; n++) {
        if (!open(programme, { provinceId:pid, settlement:n })) continue;
        // A quote reads the whole campaign, so a county without a date is passed over first.
        const dates = T.dates(s, p.charId, pid);
        if (!dates.length) { refused = ['no open date']; continue; }
        claim(pid);
        const q = T.quote(s, { hostId:p.charId, provinceId:pid, settlement:n, scale:'local',
          programme:programme, startTurn:dates[0] });
        if (q.ok) return { quote:q, venue:{ provinceId:pid, settlement:n } };
        refused = q.reasons;
      }
    }
    return { refused:refused };
  }

  const editions = {};
  if (input.part === 'editions') input.programmes.forEach(function (programme, index) {
    s.tournaments.events = []; s.tournaments.starts = {}; s.tournaments.summaries = [];
    s.tournaments.annual = []; s.eventQueue = []; c.health = 10;
    const found = venueFor(programme);
    if (!found.quote) { if (found.refused.length) editions[programme] = { refused:found.refused }; return; }
    const venue = found.venue;
    FB.setRngState(0x5eed0900 + index);
    const byDefault = T.defaultProgramme(s, p.charId, venue);
    const e = T.book(s, found.quote);
    if (!e) { editions[programme] = { refused:['booking'] }; return; }
    const track = FBDATA.tournaments.programmes[programme].headline || R.spectatorTrack;
    const entry = T.entry(s, e.id, p.charId, track);
    const entered = entry.ok && !!T.enter(s, entry);
    const modifiers = T.outcomes(programme).countyModifiers;
    for (let turn = e.startTurn; turn <= e.closeTurn; turn++) { s.turn = turn; T.tick(s); }
    editions[programme] = {
      status:e.status, entered:entered, reasons:entry.reasons || [], byDefault:byDefault,
      contests:Object.keys(e.contests),
      unresolved:Object.keys(e.contests).filter(function (key) {
        return e.contests[key].round !== 3 || !e.contests[key].winner;
      }),
      after:modifiers.map(function (id) { return FB.hasModifier(s, id, venue.provinceId); })
    };
  });

  /* Weighted choice: each West profile draws only the listed programmes the
     venue can hold, in proportion to their weights. */
  const draws = {};
  const culture = c.culture;
  if (input.part === 'draws') input.profiles.forEach(function (id) {
    const profile = R.hostingProfiles[id];
    let venue = null;
    for (let i = 0; i < counties.length && !venue; i++) {
      const pid = counties[i];
      if (FB.cultureLineage(FB.countyCulture(s, pid), s).indexOf(profile.cultures[0]) < 0) continue;
      const sites = FB.settlementsOf(s, pid);
      for (let n = 0; n < sites.length && !venue; n++) {
        if (input.programmes.some(function (programme) {
          return profile.programmes[programme] > 0 && open(programme, { provinceId:pid, settlement:n });
        })) venue = { provinceId:pid, settlement:n };
      }
    }
    if (!venue) return;
    c.culture = profile.cultures[0];
    const terms = FB.gatheringHostingTerms(s, p.charId);
    const names = terms.programmes ? listed(terms.programmes, venue) : [];
    const counts = {};
    const total = names.reduce(function (sum, name) { return sum + terms.programmes[name]; }, 0);
    FB.setRngState(0x5eed0a00);
    for (let k = 0; k < 2000 && names.length; k++) {
      const pick = FB.gatheringAiProgramme(s, venue, terms.programmes);
      counts[pick] = (counts[pick] || 0) + 1;
    }
    c.culture = culture;
    draws[id] = { profile:terms.profile, listed:names, drawn:Object.keys(counts).sort(),
      worst:names.reduce(function (worst, name) {
        return Math.max(worst, Math.abs((counts[name] || 0) / 2000 - terms.programmes[name] / total));
      }, 0) };
  });
  return { system:FB.systemEnabled(s, 'tournaments'), seasons:seasons, ai:ai, editions:editions, draws:draws };
}

const CONTESTS = {
  west_circus_games:['chariot_race', 'footrace', 'perform'],
  west_marchfield:[],
  west_thing:['horse_fight', 'wrestling', 'perform'],
  west_oenach:['horse_race', 'footrace', 'wrestling', 'perform'],
  west_champagne_fair:[],
  west_feast:[]
};
const MODIFIERS = {
  west_circus_games:['public_distribution'],
  west_marchfield:['muster_burden'],
  west_thing:['civic_guarantees'],
  west_oenach:['civic_guarantees'],
  west_champagne_fair:['roads_patrolled'],
  west_feast:[]
};

async function playPart(page, testInfo, date, part) {
  test.skip(testInfo.project.name !== 'chromium-served', 'One served browser covers the date sweep.');
  await beginBookmark(page, testInfo, date);
  const result = await page.evaluate(playDate, { part:part, programmes:PROGRAMMES, profiles:PROFILES });
  await testInfo.attach(date + '-west-gatherings-' + part, {
    body:JSON.stringify(result, null, 2), contentType:'application/json'
  });
  expect(result.system).toBe(true);
  return result;
}

Object.keys(DATES).forEach(function (date) {
  test(date + ' offers its West programmes and runs each on a seeded host',
    async function ({ page }, testInfo) {
      const result = await playPart(page, testInfo, date, 'editions');
      expect(Object.keys(result.editions).sort()).toEqual(DATES[date].slice().sort());
      DATES[date].forEach(function (programme) {
        const run = result.editions[programme];
        expect(run.refused, programme).toBeUndefined();
        expect(run.byDefault, programme + ' is chosen, never the default').not.toMatch(/^west_/);
        expect({ status:run.status, entered:run.entered, reasons:run.reasons, unresolved:run.unresolved }, programme)
          .toEqual({ status:'completed', entered:true, reasons:[], unresolved:[] });
        expect(run.contests, programme).toEqual(CONTESTS[programme]);
        expect(run.after, programme + ' closing county modifiers')
          .toEqual(MODIFIERS[programme].map(function () { return true; }));
      });
    });

  test(date + ' AI hosts with a West profile book its programmes',
    async function ({ page }, testInfo) {
      const result = await playPart(page, testInfo, date, 'hosts');
      /* Every AI host a West profile matches booked one of its listed
         programmes, and the season reached West programmes. */
      const western = result.ai.filter(function (row) { return /^west_/.test(row.profile); });
      expect(western.length, 'western AI hosts').toBeGreaterThan(0);
      expect(western.filter(function (row) {
        return row.listed.length && row.listed.indexOf(row.programme) < 0;
      })).toEqual([]);
      expect(western.filter(function (row) { return /^west_/.test(row.programme); }).length,
        JSON.stringify(western)).toBeGreaterThan(0);
    });

  test(date + ' West hosting profiles draw their programmes by weight',
    async function ({ page }, testInfo) {
      const result = await playPart(page, testInfo, date, 'draws');
      expect(Object.keys(result.draws).length, 'profiles with a venue').toBeGreaterThan(0);
      Object.keys(result.draws).forEach(function (id) {
        const draw = result.draws[id];
        expect(draw.profile, id).toBe(id);
        expect(draw.drawn, id).toEqual(draw.listed);
        expect(draw.worst, id).toBeLessThan(0.05);
      });
    });
});

test('a JSON mod replaces a West hosting profile and AI choice follows it', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, {
    name:'Frankish hall feasts',
    tournamentRules:{ hostingProfiles:{
      west_frankish_hosts:{ cultures:['frankish'], priority:10, programmes:{ west_feast:1 } }
    } }
  });
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, c = s.chars[s.player.charId], venue = { provinceId:s.player.provinceId, settlement:0 };
    FB.game.setPaused(true);
    c.culture = 'frankish';
    const terms = FB.gatheringHostingTerms(s, c.id);
    const county = FB.countyCulture;
    const drawn = {};
    try {
      FB.countyCulture = function () { return 'frankish'; };
      for (let k = 0; k < 50; k++) drawn[FB.gatheringAiProgramme(s, venue, terms.programmes)] = true;
    } finally { FB.countyCulture = county; }
    return { profile:terms.profile, programmes:terms.programmes, drawn:Object.keys(drawn),
      faults:FB.tournaments.validateData(FBDATA.tournaments, FBDATA.tournamentRules) };
  });
  expect(result).toEqual({ profile:'west_frankish_hosts', programmes:{ west_feast:1 }, drawn:['west_feast'], faults:[] });
});
