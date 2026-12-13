'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/gatherings_east.js',
  'data/gatherings_west.js',
  'data/circus_factions.js',
  'data/tournaments.js',
  'js/tournaments.js',
  'js/agency.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startGames } = require('../support/game/tournaments');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* This file's own rows; other regions add theirs beside them. */
const PROGRAMMES = ['east_hippodrome_blues', 'east_hippodrome_greens', 'east_imperial_banquet',
  'east_slavic_summer', 'east_steppe_games', 'east_kurultai'];
const HIPPODROME = ['east_hippodrome_blues', 'east_hippodrome_greens'];

/* Every start with scheduled games. 711 keeps them off. */
const DATES = ['451', '476', '493', '568', '634', '800', '867', '1066', '1096', '1204', '1241'];
const VENUES = {
  greek:['greek'],
  slavic:['slavic', 'rus'],
  steppe:['turkic', 'khazar', 'magyar']
};

/* The East programmes each kind of venue offers in a start's opening year. */
function expected(date) {
  return {
    greek:(Number(date) <= 1204 ? HIPPODROME : []).concat('east_imperial_banquet'),
    slavic:['east_slavic_summer'],
    steppe:['east_steppe_games', 'east_kurultai']
  };
}

/* Makes the protagonist an independent ruler of each East venue in turn and
   runs every East programme open there from funding to closing. */
function runEastVenues(input) {
  const s = FB.state, T = FB.tournaments, p = s.player, id = p.charId, c = s.chars[id];
  FB.game.setPaused(true);
  Object.keys(s.realms).forEach(function (rid) { s.realms[rid].war = null; });
  s.wars = {}; s.greatHolyWar = null; s.rebellions = { groups:{}, cooldowns:{} };
  p.war = null; p.greatHolyWar = null; p.flags.with_liege_host = false; p.flags.on_campaign = false;
  p.flags.in_prison = false; p.militaryService = null; p.travel = null;
  p.tier = 6; p.liege = null; p.gold = 1000000;
  c.station = 4; c.sex = 'm';
  const counties = Object.keys(FB.world.byId).sort().filter(function (pid) {
    return !FB.world.byId[pid].wasteland && FB.settlementsOf(s, pid).length;
  });
  function county(cultures) {
    const matches = function (pid) {
      return FB.cultureLineage(FB.countyCulture(s, pid), s).some(function (culture) { return cultures.indexOf(culture) >= 0; });
    };
    if (cultures.indexOf('greek') >= 0 && matches('constantinople')) return 'constantinople';
    return cultures.reduce(function (found, culture) {
      return found || counties.filter(function (pid) {
        return FB.cultureLineage(FB.countyCulture(s, pid), s).indexOf(culture) >= 0;
      })[0];
    }, undefined) || null;
  }
  const out = { system:FB.systemAvailable(s, 'tournaments'), year:s.date.year, venues:{}, runs:{}, faults:[] };
  out.faults = T.validateData(FBDATA.tournaments, FBDATA.tournamentRules);
  let founded = false;
  Object.keys(input.venues).forEach(function (kind) {
    const pid = county(input.venues[kind]);
    if (!pid) { out.venues[kind] = null; return; }
    p.provinceId = pid; p.provs = [pid];
    if (!founded) { s.date.season = 0; s.date.day = 1; FB.foundPlayerRealm(s); founded = true; }
    s.realms.player.capital = pid; s.realms.player.liege = null;
    s.owner[pid] = 'player'; s.holder[pid] = 'player'; s.dev[pid] = 10;
    FB.invalidateRealmCache(); FB.ensureSettlementLordships(s);
    T.ensure(s);
    out.venues[kind] = { county:pid, open:input.programmes.filter(function (programme) {
      return T.programmeOpen(s, programme, { provinceId:pid, settlement:0 });
    }) };
    out.venues[kind].open.forEach(function (programme) {
      s.tournaments.starts = {}; s.tournaments.events = []; s.tournaments.summaries = []; s.tournaments.annual = [];
      delete s.tournaments.factions; delete p.circuit; s.eventQueue = [];
      c.health = 10; c.born = s.date.year - 30; c.skills.mar = 10; c.skills.dip = 10;
      T.ensure(s);
      const quote = T.quote(s, { hostId:id, provinceId:pid, settlement:0, scale:'local', programme:programme,
        startTurn:T.dates(s, id, pid)[0] });
      if (!quote.ok) { out.runs[kind + ':' + programme] = { refused:quote.reasons }; return; }
      const e = T.book(s, quote), turn = s.turn;
      const contests = Object.keys(e.contests);
      let entered = null;
      if (contests.length) {
        const entry = T.entry(s, e.id, id, 'wrestling');
        entered = entry.ok ? !!T.enter(s, entry) : entry.reasons;
      }
      for (let day = e.startTurn; day <= e.closeTurn; day++) { s.turn = day; T.tick(s); }
      s.turn = turn;
      out.runs[kind + ':' + programme] = { status:e.status, contests:contests, entered:entered,
        won:contests.every(function (track) { return !!e.contests[track].winner; }),
        factions:{ blues:T.factionStanding(s, 'blues'), greens:T.factionStanding(s, 'greens') } };
    });
  });
  return out;
}

const CONTESTS = {
  east_hippodrome_blues:['chariot_race', 'footrace', 'wrestling', 'perform'],
  east_hippodrome_greens:['chariot_race', 'footrace', 'wrestling', 'perform'],
  east_imperial_banquet:[],
  east_slavic_summer:['footrace', 'wrestling', 'perform'],
  east_steppe_games:['horse_race', 'archery', 'wrestling'],
  east_kurultai:[]
};
const FACTIONS = {
  east_hippodrome_blues:{ blues:6, greens:-3 },
  east_hippodrome_greens:{ blues:-3, greens:6 }
};

for (const date of DATES) {
  test(date + ' offers East programmes that run for a seeded host', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, date);
    const result = await page.evaluate(runEastVenues, { venues:VENUES, programmes:PROGRAMMES });
    expect(result.system).toBe(true);
    expect(result.faults).toEqual([]);
    const want = expected(date), open = {}, runs = {};
    Object.keys(result.venues).forEach(function (kind) {
      if (!result.venues[kind]) return;
      open[kind] = result.venues[kind].open;
      want[kind].forEach(function (programme) {
        runs[kind + ':' + programme] = { status:'completed', contests:CONTESTS[programme],
          entered:CONTESTS[programme].length ? true : null, won:true,
          factions:FACTIONS[programme] || { blues:0, greens:0 } };
      });
    });
    expect(result.venues.greek && result.venues.greek.county).toBe('constantinople');
    expect(open, JSON.stringify(result.venues)).toEqual(Object.keys(open).reduce(function (o, kind) {
      o[kind] = want[kind];
      return o;
    }, {}));
    expect(result.runs, JSON.stringify(result.runs)).toEqual(runs);
  });
}

test('AI courts choose East programmes by their hosting weights', async function ({ page }, testInfo) {
  const ids = await startGames(page, testInfo);
  const result = await page.evaluate(function (ids) {
    const s = FB.state, T = FB.tournaments, host = s.chars[ids.host], rng = FB.rng, culture = host.culture;
    const out = { off:FB.systems.enabledForBookmark(FB.bookmark('711'), 'tournaments'), terms:{}, picks:{}, editions:[] };
    ['greek', 'armenian', 'georgian', 'slavic', 'rus', 'turkic', 'khazar', 'magyar', 'frankish'].forEach(function (id) {
      host.culture = id;
      const terms = FB.gatheringHostingTerms(s, host.id);
      out.terms[id] = terms === FBDATA.tournamentRules.aiHosting ? null :
        { profile:terms.profile, chance:terms.chance, programmes:terms.programmes };
    });
    host.culture = culture;
    /* One draw per choice: evenly spaced rolls show each weight's share. */
    function picks(cultureId, pid, rolls) {
      const profile = FBDATA.tournamentRules.hostingProfiles[cultureId], counts = {};
      let draws = 0;
      try {
        for (let i = 0; i < rolls; i++) {
          FB.rng = function () { draws++; return (i + 0.5) / rolls; };
          const programme = FB.gatheringAiProgramme(s, { provinceId:pid, settlement:0 }, profile.programmes);
          if (programme) counts[programme] = (counts[programme] || 0) + 1;
        }
      } finally { FB.rng = rng; }
      return { counts:counts, draws:draws };
    }
    const turkic = Object.keys(FB.world.byId).sort().filter(function (pid) {
      return FB.cultureLineage(FB.countyCulture(s, pid), s).indexOf('turkic') >= 0 && FB.settlementsOf(s, pid).length;
    })[0];
    out.picks.greek = picks('east_greek_courts', 'constantinople', 8);
    out.picks.steppe = picks('east_steppe_courts', turkic, 4);
    out.picks.closed = picks('east_greek_courts', ids.home, 8);

    /* A real seasonal pass in which every able AI ruler books. */
    FBDATA.tournamentRules.aiHosting.chance = 1;
    Object.keys(s.realms).forEach(function (rid) {
      if (rid !== 'player' && s.realms[rid].treasury) {
        s.realms[rid].treasury.gold = 1000000; s.realms[rid].treasury.militaryAccrued = 0;
      }
    });
    s.tournaments.events = []; s.tournaments.starts = {}; delete s.tournaments.lastSeason;
    T.season(s);
    T.active(s).forEach(function (e) {
      if (e.hostId === ids.id) return;
      const terms = FB.gatheringHostingTerms(s, e.hostId), weights = terms.programmes || {};
      const offered = Object.keys(weights).filter(function (programme) { return T.programmeOpen(s, programme, e); });
      out.editions.push({ programme:e.programme, profile:terms.profile || null, offered:offered,
        fallback:T.defaultProgramme(s, e.hostId, e) });
    });
    return out;
  }, ids);
  expect(result.off).toBe(false);
  const greek = { profile:'east_greek_courts', chance:0.12,
    programmes:{ east_hippodrome_blues:3, east_hippodrome_greens:3, east_imperial_banquet:2 } };
  const caucasus = { profile:'east_caucasus_courts', chance:0.12, programmes:{ east_imperial_banquet:1 } };
  const slavic = { profile:'east_slavic_courts', chance:0.12, programmes:{ east_slavic_summer:1 } };
  const steppe = { profile:'east_steppe_courts', chance:0.12, programmes:{ east_steppe_games:3, east_kurultai:1 } };
  /* A Frankish court reads the West hosts profile (545d2b6f), never an East one. */
  const frankish = result.terms.frankish;
  delete result.terms.frankish;
  expect(frankish && frankish.profile, 'a Frankish court keeps its own West profile').toBe('west_frankish_hosts');
  expect(Object.keys(frankish.programmes).filter(function (id) { return id.indexOf('east_') === 0; })).toEqual([]);
  expect(result.terms).toEqual({ greek:greek, armenian:caucasus, georgian:caucasus, slavic:slavic, rus:slavic,
    turkic:steppe, khazar:steppe, magyar:steppe });
  expect(result.picks).toEqual({
    greek:{ counts:{ east_hippodrome_blues:3, east_hippodrome_greens:3, east_imperial_banquet:2 }, draws:8 },
    steppe:{ counts:{ east_steppe_games:3, east_kurultai:1 }, draws:4 },
    closed:{ counts:{}, draws:0 }
  });
  const east = result.editions.filter(function (row) { return PROGRAMMES.indexOf(row.programme) >= 0; });
  expect(east.length, JSON.stringify(result.editions)).toBeGreaterThan(0);
  result.editions.forEach(function (row) {
    if (row.offered.length) expect(row.offered, JSON.stringify(row)).toContain(row.programme);
    else expect(row.programme, JSON.stringify(row)).toBe(row.fallback);
  });
});

/* A second configuration from real JSON: a third racing party with its own
   races, which replaces the Greek courts' weights. */
const REDS_MOD = {
  name:'Gatherings East reds',
  gatheringFactions:{ reds:{ name:'Reds', standing:{ min:-20, max:20, start:1 } } },
  tournaments:{ programmes:{ reds_races:{ name:'Hippodrome races of the Reds', headline:'chariot_race', yearMax:1204 } } },
  tournamentRules:{
    programmes:{
      reds_races:{ contests:['chariot_race', 'wrestling'], priority:5, venueKinds:['city'], venueCultures:['greek'],
        outcomes:{ factions:{ reds:4, blues:-2 } } }
    },
    hostingProfiles:{
      east_greek_courts:{ cultures:['greek'], chance:0.5, programmes:{ reds_races:1 } },
      reds_steppe:{ cultures:['turkic'], priority:1, programmes:{ east_kurultai:1 } }
    }
  }
};

test('a JSON mod adds a racing party, reweights the Greek courts and outranks a profile', async function ({ page }, testInfo) {
  const ids = await startGames(page, testInfo, { open:function (target, info) {
    return openGameWithMods(target, info, [REDS_MOD]);
  } });
  const runs = await page.evaluate(runEastVenues,
    { venues:{ greek:['greek'] }, programmes:['reds_races', 'east_hippodrome_blues'] });
  const terms = await page.evaluate(function (ids) {
    const s = FB.state, host = s.chars[ids.host];
    host.culture = 'turkic';
    const steppe = FB.gatheringHostingTerms(s, host.id).profile;
    host.culture = 'greek';
    const terms = FB.gatheringHostingTerms(s, host.id);
    return { steppe:steppe, profile:terms.profile, chance:terms.chance, programmes:terms.programmes,
      chosen:FB.gatheringAiProgramme(s, { provinceId:'constantinople', settlement:0 }, terms.programmes) };
  }, ids);
  expect(runs.faults).toEqual([]);
  expect(runs.runs['greek:reds_races'], JSON.stringify(runs.runs)).toEqual({ status:'completed',
    contests:['chariot_race', 'wrestling'], entered:true, won:true, factions:{ blues:-2, greens:0 } });
  expect(runs.runs['greek:east_hippodrome_blues'].factions).toEqual({ blues:6, greens:-3 });
  expect(terms).toEqual({ steppe:'reds_steppe', profile:'east_greek_courts', chance:0.5,
    programmes:{ reds_races:1 }, chosen:'reds_races' });
});
