'use strict';
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'index.html',
  'data/tournaments.js',
  'data/circus_factions.js',
  'data/events_tournament.js',
  'data/technology.js',
  'data/modifiers.js',
  'data/markets.js',
  'js/tournaments.js',
  'js/ui_tournaments.js',
  'js/agency.js',
  'js/mods.js'
]));
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startGames } = require('../support/game/tournaments');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

function sha(text) { return crypto.createHash('sha256').update(text).digest('hex'); }
function copy(value) { return JSON.parse(JSON.stringify(value)); }

/* Every shipped programme on one fixed scenario, captured from the engine
   before the gathering contract: the player hosts a local edition at home and
   wrestles (or performs) in it, every other contest resolves among generated
   entrants, and a foreign ruler hosts one edition without the player. */
const REPRODUCED = {
  martial:{ programme:'martial', status:'completed', entered:true,
    winners:{ melee:'games_1:melee:entrant:4', archery:'games_1:archery:entrant:3', wrestling:'games_1:wrestling:entrant:6', perform:'games_1:perform:entrant:2' },
    refunded:66, gold:-434, prestige:8, health:10, rng:434072746, uid:1563, queue:[],
    edition:'7818511ee6dffb8ad9ae31314ce613b54b959002f8917b6da56c8ee856baeb53',
    circuit:'cf6275f17c74de522ced3cc30e4abc711d3f31eefdbf09ea84ee906a94b9f26a',
    skills:'{"dip":10,"mar":10,"ste":2,"int":1,"lea":10}' },
  mounted:{ programme:'mounted', status:'completed', entered:true,
    winners:{ melee:'games_2:melee:entrant:0', archery:'games_2:archery:entrant:7', wrestling:'games_2:wrestling:entrant:3', perform:'games_2:perform:entrant:5' },
    refunded:66, gold:-434, prestige:8, health:9, rng:434072747, uid:1563, queue:[],
    edition:'ef0078c113a9872a45ff1c12a3b4d39eda21306d115d25d9a147f82620de64cf',
    circuit:'d6abf1483d9ae2ebb02c2d3a62e56f064eef7e582c8dfd07c7a1b056ec7f34fe',
    skills:'{"dip":10,"mar":10,"ste":2,"int":1,"lea":10}' },
  lists:{ programme:'lists', status:'completed', entered:true,
    winners:{ joust:'games_3:joust:entrant:0', archery:'games_3:archery:entrant:0', wrestling:'c1543', perform:'games_3:perform:entrant:5' },
    refunded:66, gold:-403, prestige:16, health:10, rng:4161145571, uid:1563, queue:[],
    edition:'7a0e0f3a1b9173f1416654b7294b0114e375861c8cf1698da2587d8edc3b815d',
    circuit:'1b65c358e025e448eede67e206bde03874ab844eb282374d1508d0577b1d0540',
    skills:'{"dip":10,"mar":11,"ste":2,"int":1,"lea":10}' },
  foot_races:{ programme:'foot_races', status:'completed', entered:true,
    winners:{ melee:'games_4:melee:entrant:0', footrace:'games_4:footrace:entrant:3', wrestling:'c1543', perform:'games_4:perform:entrant:1' },
    refunded:66, gold:-403, prestige:16, health:10, rng:2265638562, uid:1563, queue:[],
    edition:'d57e7a3ae6c4acfa6897101090dc854415c9785cae507fc6353f36a4f696f8f7',
    circuit:'066f5817d554cbd101bc3211c08d7797ebfc56e3d685412bcf366be7d0c629b3',
    skills:'{"dip":10,"mar":12,"ste":2,"int":1,"lea":10}' },
  horse_races:{ programme:'horse_races', status:'completed', entered:true,
    winners:{ horse_race:'games_5:horse_race:entrant:7', archery:'games_5:archery:entrant:3', wrestling:'c1543', perform:'games_5:perform:entrant:0' },
    refunded:66, gold:-403, prestige:16, health:10, rng:1065908420, uid:1563, queue:[],
    edition:'4aa006ce8aeef5e96e8c5d5cb164e914a549c48346a9f7f37e18f565497696d2',
    circuit:'9860262ce0629decb1c7f408caa4c7d7dcf8d028129e6549b74fcd7283c95b4d',
    skills:'{"dip":10,"mar":13,"ste":2,"int":1,"lea":10}' },
  circus_races:{ programme:'circus_races', status:'completed', entered:true,
    winners:{ chariot_race:'games_6:chariot_race:entrant:7', footrace:'games_6:footrace:entrant:7', wrestling:'c1543', perform:'games_6:perform:entrant:7' },
    refunded:66, gold:-403, prestige:16, health:10, rng:1065908421, uid:1563, queue:[],
    edition:'024a058ed50a99a2f7a3fcf03dd03efddff5e40709a4a4cbb08c3373933b3d28',
    circuit:'7d2b186d447e1ae86a569ec64193f41befc65ede4e3099ab21c207fc8b369727',
    skills:'{"dip":10,"mar":14,"ste":2,"int":1,"lea":10}' },
  martial_perform:{ programme:'martial', status:'completed', entered:true,
    winners:{ melee:'games_7:melee:entrant:0', archery:'games_7:archery:entrant:4', wrestling:'games_7:wrestling:entrant:6', perform:'games_7:perform:entrant:1' },
    refunded:66, gold:-434, prestige:8, health:10, rng:2265638815, uid:1563, queue:[],
    edition:'1ccfb275dbd306741b32acc6977e58adfe3109d6371371ab2c2df868df20c428',
    circuit:'c49c300e6cace7424b8d6855370d6da697ff332c24ab33afb691b76d5c67af52',
    skills:'{"dip":11,"mar":14,"ste":2,"int":1,"lea":10}' },
  foreign_martial:{ programme:'martial', status:'completed', entered:false,
    winners:{ melee:'games_8:melee:entrant:0', archery:'games_8:archery:entrant:5', wrestling:'games_8:wrestling:entrant:5', perform:'games_8:perform:entrant:5' },
    refunded:66, gold:0, prestige:0, health:10, rng:1065908928, uid:1563, queue:[],
    edition:'2242a48b8776f97b7e69ada3d78c663e44c74d857d57c90c41e668d1ce644304',
    circuit:'28212c53b66ebe4736321e0be892e679504a98735fd312cb2ad2dd34ce326fbc',
    skills:'{"dip":11,"mar":14,"ste":2,"int":1,"lea":10}' }
};

test('every shipped programme runs a fixed edition exactly as before', async function ({ page }, testInfo) {
  const ids = await startGames(page, testInfo, withMods([]));
  const runs = await page.evaluate(function (ids) {
    const s = FB.state, T = FB.tournaments, id = ids.id, c = s.chars[id];
    const programmes = ['martial', 'mounted', 'lists', 'foot_races', 'horse_races', 'circus_races'];
    const shown = {}, rules = {};
    /* One home venue holds every programme: lift the period, venue and
       technology gates for this scenario only, then put them back. */
    programmes.forEach(function (p) {
      shown[p] = FBDATA.tournaments.programmes[p];
      rules[p] = FBDATA.tournamentRules.programmes[p];
      const d = Object.assign({}, shown[p]), r = Object.assign({}, rules[p]);
      ['eras', 'yearMin', 'yearMax', 'requiresTech'].forEach(function (key) { delete d[key]; });
      ['venueKinds', 'venueCultures', 'capability'].forEach(function (key) { delete r[key]; });
      FBDATA.tournaments.programmes[p] = d;
      FBDATA.tournamentRules.programmes[p] = r;
    });
    function edition(spec, seed, track) {
      s.tournaments.starts = {}; s.tournaments.events = []; s.tournaments.summaries = []; s.tournaments.annual = [];
      s.eventQueue = []; delete s.player.circuit;
      c.health = 10;
      FB.setRngState(seed);
      const gold = s.player.gold, prestige = s.player.prestige;
      const q = T.quote(s, Object.assign({ settlement:0, scale:'local', startTurn:s.turn + 90 }, spec));
      if (!q.ok) throw new Error(spec.programme + ': ' + q.reasons.join(' '));
      const e = T.book(s, q);
      if (!e) throw new Error(spec.programme + ': booking was refused.');
      let entered = false;
      if (track) {
        const entry = T.entry(s, e.id, id, track);
        if (!entry.ok) throw new Error(spec.programme + ' ' + track + ': ' + entry.reasons.join(' '));
        entered = !!T.enter(s, entry);
      }
      for (let turn = e.startTurn; turn <= e.closeTurn; turn++) { s.turn = turn; T.tick(s); }
      const winners = {};
      Object.keys(e.contests).forEach(function (key) { winners[key] = e.contests[key].winner; });
      return {
        programme:e.programme, status:e.status, entered:entered, winners:winners, refunded:e.refunded,
        gold:s.player.gold - gold, prestige:s.player.prestige - prestige, health:c.health,
        rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
        queue:s.eventQueue.map(function (row) { return row.id; }),
        edition:JSON.stringify(e), circuit:JSON.stringify(s.player.circuit || null), skills:JSON.stringify(c.skills)
      };
    }
    const out = {};
    try {
      programmes.forEach(function (p, i) {
        out[p] = edition({ hostId:id, provinceId:ids.home, programme:p }, 0x5eed0100 + i, 'wrestling');
      });
      out.martial_perform = edition({ hostId:id, provinceId:ids.home, programme:'martial' }, 0x5eed0200, 'perform');
      out.foreign_martial = edition({ hostId:ids.host, provinceId:ids.venue, programme:'martial' }, 0x5eed0300, null);
    } finally {
      programmes.forEach(function (p) {
        FBDATA.tournaments.programmes[p] = shown[p];
        FBDATA.tournamentRules.programmes[p] = rules[p];
      });
    }
    return out;
  }, ids);
  const fingerprints = {};
  Object.keys(runs).forEach(function (key) {
    const run = runs[key];
    fingerprints[key] = {
      programme:run.programme, status:run.status, entered:run.entered, winners:run.winners, refunded:run.refunded,
      gold:run.gold, prestige:run.prestige, health:run.health, rng:run.rng, uid:run.uid, queue:run.queue,
      edition:sha(run.edition), circuit:sha(run.circuit), skills:run.skills
    };
  });
  await testInfo.attach('programme-fingerprints', {
    body:JSON.stringify(fingerprints, null, 2), contentType:'application/json'
  });
  expect(fingerprints, JSON.stringify(fingerprints)).toEqual(REPRODUCED);
});

/* Seeded 867 and 1066 season and year passes, staged directly as the daily
   phase guard does, measured on the engine before the gathering contract. */
const SEASON_PASSES = {
  867:[
    { name:'season', result:'season', turn:90, rng:1835272162, uid:1646, stateBytes:2155377,
      sha256:'522daa8c03d16a247926d9654d6e4c7b3f6939222432e34892db22723b95a8c5',
      tournaments:'61adaf9a1b88ef077bf7c77fa31e37f2ce8b641491c5c2b6dc03d802c1b7bafb' },
    { name:'year', result:'season', turn:360, rng:3574092963, uid:1698, stateBytes:2580465,
      sha256:'7ee1efe1d837f39851432b9211d4f98380c3f012043a03d7ead88b7ebe322fe9',
      tournaments:'1df5fbc1eacf42d95ae1123ff6aff419370c7899ff47c4b912be3bb32c024d84' }
  ],
  1066:[
    { name:'season', result:'season', turn:90, rng:2042248353, uid:1718, stateBytes:2417468,
      sha256:'d7284c3501f5ffb6b91e5e3c5a75a6043eb243a6f6bc6e6b92d5930d92905ebf',
      tournaments:'19ec7af6a3686a4de0355bc12c0950ceb9335d25e04f5ec48c51e80dff8fbfab' },
    { name:'year', result:'season', turn:360, rng:2231327826, uid:1785, stateBytes:2862812,
      sha256:'1c1118b88d03340e7d5f8fc1ee8dbae2e2b1352ff711dc5d6f9262e177fdc3eb',
      tournaments:'90bd4eb03880c1531c3472e12fcc5f66aa1b2e2f5bada39271d5018ff472a2d1' }
  ]
};
['867', '1066'].forEach(function (bookmark) {
  test('seeded ' + bookmark + ' season and year passes keep their state', async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served', 'Fingerprints were captured on one browser target.');
    const journey = FRESH_JOURNEYS.filter(function (row) { return row.id === 'fresh-' + bookmark + '-farmer'; })[0];
    /* The recorded values hold with only the data-systems default rows. */
    await openGame(page, testInfo);
    await keepDataSystemDefaults(page);
    await startPreparedParityGame(page, journey);
    expect(await dataSystemContentRows(page), 'the start kept the default rows').toEqual([]);
    const captures = await page.evaluate(function () {
      const G = FB.game, s = FB.state, year = s.date.year;
      G.setPaused(true);
      G.auto.all = true; G.auto.style = 'first';
      FB.ui.closeModal();
      const out = [];
      [
        { name:'season', turn:89, season:0, day:90, year:year },
        { name:'year', turn:359, season:3, day:90, year:year }
      ].forEach(function (stage) {
        s.turn = stage.turn;
        s.date = { year:stage.year, season:stage.season, day:stage.day };
        const result = G.passDay();
        out.push({ name:stage.name, result:result, turn:s.turn, state:JSON.stringify(s),
          tournaments:JSON.stringify(s.tournaments || null), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() });
      });
      return out;
    });
    const fingerprints = captures.map(function (capture) {
      return { name:capture.name, result:capture.result, turn:capture.turn, rng:capture.rng, uid:capture.uid,
        stateBytes:Buffer.byteLength(capture.state, 'utf8'), sha256:sha(capture.state), tournaments:sha(capture.tournaments) };
    });
    await testInfo.attach(bookmark + '-season-passes', {
      body:JSON.stringify(fingerprints, null, 2), contentType:'application/json'
    });
    expect(fingerprints, JSON.stringify(fingerprints)).toEqual(SEASON_PASSES[bookmark]);
  });
});

/* First configuration: a feast and fair. A programme without contests, its
   closing outcomes and incident schedule, a fair stall trading a named good,
   a gathering faction and an AI hosting profile for Turkic courts. */
const FEAST_MOD = {
  name:'Gatherings feast and fair',
  gatheringFactions:{
    harvest_wardens:{ name:'Harvest wardens', desc:'Keepers of the autumn fair.', standing:{ min:-10, max:10, start:2 } }
  },
  tournaments:{
    programmes:{ harvest_feast:{ name:'Harvest feast', variants:[{ name:'Feast of the steppe', cultureTraditions:['steppe'] }] } },
    tracks:{ fair_stall:{ name:'Fair stall', skill:'ste' } }
  },
  tournamentRules:{
    programmes:{
      harvest_feast:{ resolution:'none', contests:[], priority:0,
        outcomes:{ opinion:{ host:5, guests:3 }, countyModifiers:['civic_provisioning'], factions:{ harvest_wardens:7 }, tradeGood:'provisions' },
        incidents:{ offer:null, celebration:{ day:5, event:'scheduled_games_patron' } } }
    },
    tracks:{ fair_stall:{ stake:10, serf:true } },
    hostingProfiles:{
      steppe_feasts:{ cultures:['turkic'], chance:1, reserveMinimum:0, reserveIncome:0, reserveMargin:0, priority:5,
        programmes:{ harvest_feast:1 } }
    }
  }
};

/* Second configuration: a circus cup with a wagered race on a new prize
   account, a ranked race, a tactic for both, real competitors from the host
   and invited courts, and two circus factions. */
const CIRCUS_MOD = {
  name:'Gatherings circus cup',
  gatheringFactions:{
    greens:{ name:'Greens', desc:'The green circus faction.', standing:{ min:-50, max:50, start:0 } },
    blues:{ name:'Blues', standing:{ min:-50, max:50, start:5 } }
  },
  tournaments:{
    programmes:{ circus_cup:{ name:'Circus cup' } },
    tracks:{
      wager_race:{ name:'Wagered race', contest:true, male:true, skill:'mar', injury:0, severe:0 },
      ranked_race:{ name:'Ranked race', contest:true, male:true, skill:'mar', injury:0, severe:0 }
    },
    tactics:{ sprint:{ name:'Sprint', power:1, fatigue:2, risk:1 } }
  },
  tournamentRules:{
    funding:{ prizeAccounts:{ headline:0.4, archery:0.1, wrestling:0.1, perform:0.2, bank:0.2 } },
    programmes:{
      circus_cup:{ contests:['wager_race', 'ranked_race'], priority:0,
        competitors:{ host:60, invited:40, places:3, purse:true },
        outcomes:{ factions:{ greens:6, blues:-3 }, tradeGood:'luxuries' },
        incidents:{ result:{ day:4 } } }
    },
    tracks:{
      wager_race:{ resolution:'wager', prize:'bank', wager:{ stake:20, payout:3 } },
      ranked_race:{ resolution:'ranking', prize:'archery', places:[0.5, 0.3, 0.2] }
    },
    tactics:{ sprint:{ resolutions:['wager', 'ranking'] } }
  }
};

/* The row ids a JSON mod of this spec adds to the gathering tables. */
function modRowIds(mods) {
  const ids = [];
  mods.forEach(function (mod) {
    [mod.gatheringFactions, mod.tournaments && mod.tournaments.programmes,
      mod.tournaments && mod.tournaments.tracks, mod.tournamentRules && mod.tournamentRules.programmes,
      mod.tournamentRules && mod.tournamentRules.tracks,
      mod.tournamentRules && mod.tournamentRules.hostingProfiles].forEach(function (rows) {
      Object.keys(rows || {}).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    });
  });
  return ids;
}

/* These games run with only the data-systems default rows, so shipped
   gathering content (hosting profiles, factions, programmes) cannot change
   what they record; a JSON mod's own rows stay. */
function withMods(mods) {
  return { open:async function (page, testInfo) {
    if (mods.length) await openGameWithMods(page, testInfo, mods);
    else await openGame(page, testInfo);
    await keepDataSystemDefaults(page, { keepIds:modRowIds(mods) });
  } };
}

test('a JSON feast offers jobs and spectating only, applies its outcomes and incidents, and AI courts host it by profile',
  async function ({ page }, testInfo) {
    const ids = await startGames(page, testInfo, withMods([FEAST_MOD]));
    const result = await page.evaluate(function (ids) {
      const s = FB.state, T = FB.tournaments, me = s.chars[ids.id], host = s.chars[ids.host], out = {};
      function text() { return document.getElementById('gm-body').textContent; }
      // Standing changes made to characters while a run executes, in call order.
      function standingCalls(run) {
        const calls = [], adjust = FB.adjustStanding;
        FB.adjustStanding = function (state, target, amount) {
          if (target && target.kind === 'character') calls.push([target.id, amount]);
          return adjust.apply(this, arguments);
        };
        try { run(); } finally { FB.adjustStanding = adjust; }
        return calls;
      }
      s.tournaments.events = []; s.tournaments.starts = {};
      out.imported = { competitive:T.competitive('harvest_feast'), martial:T.competitive('martial'),
        resolutions:T.resolutions(), start:T.factionStanding(s, 'harvest_wardens'), listed:T.factionStandings(s).length,
        schedule:T.incidentSchedule('harvest_feast') };

      /* Labels come from data: the period and faith variants of the shipped rows. */
      const furusiyya = Object.keys(FBDATA.religions).filter(function (id) {
        const faith = FB.religionOf(id, s);
        return faith && faith.tournamentTradition === 'furusiyya';
      })[0];
      const faith = host.religion;
      host.religion = furusiyya;
      const mounted = T.programmeVariant(s, 'mounted', host.id);
      host.religion = faith;
      out.labels = { mounted:mounted, martial:T.programmeVariant(s, 'martial', me.id),
        listsOpen:FB.contentPeriodEnabled(s, FBDATA.tournaments.programmes.lists) };

      /* A Turkic court matches the profile; any other court keeps aiHosting. */
      const plain = Object.keys(FBDATA.cultures).filter(function (id) { return FB.cultureLineage(id, s).indexOf('turkic') < 0; })[0];
      host.culture = plain;
      const fallback = FB.gatheringHostingTerms(s, host.id) === FBDATA.tournamentRules.aiHosting;
      host.culture = 'turkic';
      const terms = FB.gatheringHostingTerms(s, host.id);
      out.terms = { profile:terms.profile, chance:terms.chance, reserveMinimum:terms.reserveMinimum, programmes:terms.programmes,
        fallback:fallback };

      /* The Turkic host's feast at its seat. */
      const feastSpec = { hostId:host.id, provinceId:ids.venue, settlement:0, scale:'local', programme:'harvest_feast', startTurn:s.turn + 90 };
      const feastQuote = T.quote(s, feastSpec), booked = feastQuote.ok && T.book(s, feastQuote);
      if (!booked) return Object.assign(out, { refused:feastQuote.reasons });
      out.variant = T.programmeVariant(s, 'harvest_feast', host.id);

      /* The calendar and gathering sheets read the programme from data. */
      FB.ui.showGames('upcoming');
      const calendar = text();
      FB.ui.closeModal();
      FB.ui.showTournament(booked.id);
      const sheet = text();
      FB.ui.closeModal();
      out.ui = { jobs:calendar.indexOf('Jobs and spectating only') >= 0, variant:sheet.indexOf('Feast of the steppe') >= 0,
        none:sheet.indexOf('This programme holds no competitions') >= 0, outcomes:sheet.indexOf('When the games close') >= 0,
        faction:sheet.indexOf('Harvest wardens standing') >= 0, county:sheet.indexOf('Venue county') >= 0 };

      /* Attend the AI feast as a spectator, present at the venue. */
      const contest = T.entry(s, booked.id, me.id, 'wrestling');
      const watch = T.entry(s, booked.id, me.id, 'watch');
      const entered = watch.ok && !!T.enter(s, watch);
      const prizes = Object.keys(booked.funding.prizes).reduce(function (sum, key) { return sum + booked.funding.prizes[key]; }, 0);
      let attendedCalls;
      s.player.provinceId = booked.provinceId;
      try {
        attendedCalls = standingCalls(function () {
          for (let turn = booked.startTurn; turn <= booked.closeTurn; turn++) { s.turn = turn; T.tick(s); }
        });
      } finally { s.player.provinceId = ids.home; }
      out.attended = { outside:contest.reasons.indexOf('This competition is outside the programme.') >= 0, entered:entered,
        contests:Object.keys(booked.contests).length, status:booked.status, calls:attendedCalls,
        faction:T.factionStanding(s, 'harvest_wardens'), modifier:FB.hasModifier(s, 'civic_provisioning', booked.provinceId),
        prizesReturned:booked.refunded >= prizes };

      /* Host the feast at home with a local guest and a fair stall. */
      const guest = FB.makeCharacter(s, { id:'feast_guest', name:'Feast Guest', sex:'m', culture:me.culture,
        religion:me.religion, born:s.date.year - 30, station:2 });
      guest.homeProvinceId = ids.home; guest.health = 10;
      const spec = { hostId:me.id, provinceId:ids.home, settlement:0, scale:'local', programme:'harvest_feast', startTurn:s.turn + 90 };
      FB.ui.reviewHostGames(spec, function () {});
      const review = text();
      FB.ui.closeModal();
      const homeQuote = T.quote(s, spec), e = homeQuote.ok && T.book(s, homeQuote);
      if (!e) return Object.assign(out, { hostRefused:homeQuote.reasons });
      const stall = T.entry(s, e.id, me.id, 'fair_stall'), gold = s.player.gold;
      const stallEntered = stall.ok && !!T.enter(s, stall);
      const paid = gold - s.player.gold;
      const log = [], goods = [], queue = FB.queueEvent, take = FB.marketTakeStock;
      FB.queueEvent = function (state, id, ctx) {
        if (ctx && ctx.tournamentId === e.id) log.push([state.turn - e.startTurn, id, ctx.tournamentKind]);
        return queue.apply(this, arguments);
      };
      FB.marketTakeStock = function (state, pid, good) { goods.push(good); return take.apply(this, arguments); };
      e.incidents.pending = null;
      let hostedCalls;
      try {
        hostedCalls = standingCalls(function () {
          for (let turn = e.startTurn; turn <= e.closeTurn; turn++) {
            s.turn = turn; T.tick(s);
            // The household answers each incident before the next festival day.
            const p = T.participant(e, me.id);
            if (p) p.incident = null;
            e.incidents.pending = null;
          }
        });
      } finally { FB.queueEvent = queue; FB.marketTakeStock = take; }
      const guests = (e.guests || []).slice(), award = FB.clamp(2 + e.quality, 1, 8);
      out.hosted = { contests:Object.keys(e.contests).length, stall:stallEntered, paid:paid, status:e.status,
        log:log, goods:goods, guests:guests.length, calls:hostedCalls,
        expectedCalls:guests.map(function (id) { return [id, award]; }).concat(guests.map(function (id) { return [id, 3]; })),
        modifier:FB.hasModifier(s, 'civic_provisioning', ids.home), factions:T.factionStandings(s),
        review:{ returned:review.indexOf('Prize share returned at closing') >= 0, outcomes:review.indexOf('When the games close') >= 0 },
        tradition:(FBDATA.cultures[me.culture] || {}).tradition, variant:T.programmeVariant(s, 'harvest_feast', me.id) };

      /* One seasonal AI pass: every ruling court is Turkic and the default
         chance is zero, so only the profile hosts, and it books its feast. */
      const before = T.active(s).map(function (row) { return row.id; });
      Object.keys(s.realms).forEach(function (rid) {
        const r = s.realms[rid], ruler = rid !== 'player' && r.alive && FB.realmRulerCharacterSnapshot(s, rid);
        if (!ruler || !s.chars[ruler.id] || ruler.id === me.id) return;
        s.chars[ruler.id].culture = 'turkic';
        if (r.treasury) r.treasury.gold = Math.max(Number(r.treasury.gold) || 0, 1000000);
      });
      const chance = FBDATA.tournamentRules.aiHosting.chance;
      FBDATA.tournamentRules.aiHosting.chance = 0;
      s.tournaments.lastSeason = -1;
      try { T.season(s); } finally { FBDATA.tournamentRules.aiHosting.chance = chance; }
      const seasonal = T.active(s).filter(function (row) { return before.indexOf(row.id) < 0; });
      out.season = { booked:seasonal.length,
        programmes:seasonal.map(function (row) { return row.programme; }).filter(function (id, i, all) { return all.indexOf(id) === i; }),
        contests:seasonal.reduce(function (sum, row) { return sum + Object.keys(row.contests).length; }, 0),
        turkic:seasonal.every(function (row) { return FB.cultureLineage(s.chars[row.hostId].culture, s).indexOf('turkic') >= 0; }) };
      return out;
    }, ids);

    expect(result.refused, JSON.stringify(result.refused)).toBeUndefined();
    expect(result.imported).toEqual({ competitive:false, martial:true,
      resolutions:['duel', 'team', 'score', 'ranking', 'wager', 'none'], start:2, listed:0,
      schedule:{ field:{ day:0, event:null }, security:{ day:3, event:null }, preparation:{ day:2, event:null },
        result:{ day:3, event:null }, offer:null, celebration:{ day:5, event:'scheduled_games_patron' } } });
    expect(result.labels.mounted).toBe(0);
    expect(result.labels.martial).toBe(result.labels.listsOpen ? -1 : 0);
    expect(result.terms).toEqual({ profile:'steppe_feasts', chance:1, reserveMinimum:0, programmes:{ harvest_feast:1 }, fallback:true });
    expect(result.variant).toBe(0);
    expect(result.ui).toEqual({ jobs:true, variant:true, none:true, outcomes:true, faction:true, county:true });
    expect(result.attended).toMatchObject({ outside:true, entered:true, contests:0, status:'completed', faction:9, modifier:true,
      prizesReturned:true });
    // Attending a feast whose host declares opinion.host moves that host's Standing once.
    expect(result.attended.calls).toEqual([[ids.host, 5]]);
    expect(result.hostRefused, JSON.stringify(result.hostRefused)).toBeUndefined();
    expect(result.hosted).toMatchObject({ contests:0, stall:true, paid:10, status:'completed', goods:['provisions'], modifier:true,
      factions:[{ id:'harvest_wardens', standing:10 }], review:{ returned:true, outcomes:true } });
    expect(result.hosted.log).toEqual([
      [0, 'scheduled_games_field', 'host'], [0, 'scheduled_games_rival', 'rival'],
      [2, 'scheduled_games_recruitment', 'recruitment'], [3, 'scheduled_games_security', 'host'],
      [5, 'scheduled_games_patron', 'celebration']
    ]);
    // Each eligible local guest gains the ordinary hosting Standing, then the programme's opinion.guests.
    expect(result.hosted.guests).toBeGreaterThan(0);
    expect(result.hosted.calls).toEqual(result.hosted.expectedCalls);
    expect(result.hosted.variant).toBe(result.hosted.tradition === 'steppe' ? 0 : -1);
    expect(result.season.booked, JSON.stringify(result.season)).toBeGreaterThan(0);
    expect(result.season).toMatchObject({ programmes:['harvest_feast'], contests:0, turkic:true });
  });

test('a JSON circus cup runs a wager race and a ranking with real competitors and moves circus faction standing',
  async function ({ page }, testInfo) {
    const ids = await startGames(page, testInfo, withMods([CIRCUS_MOD]));
    const result = await page.evaluate(function (ids) {
      const s = FB.state, T = FB.tournaments, me = s.chars[ids.id], host = s.chars[ids.host], year = s.date.year, out = {};
      function text() { return document.getElementById('gm-body').textContent; }
      function abstains(id) {
        const list = FB.faithValue(s, id, 'abstentions').value;
        return Array.isArray(list) && list.indexOf('gambling') >= 0;
      }
      const faiths = Object.keys(FBDATA.religions);
      if (abstains(me.religion)) me.religion = faiths.filter(function (id) { return !abstains(id); })[0];
      s.tournaments.events = []; s.tournaments.starts = {};
      const hostRealm = FB.realmIdForRulerCharacter(s, host) || ids.hostRealm, seat = FB.characterResidence(s, host);
      function courtSeat(rid) {
        const ruler = s.realms[rid] && s.realms[rid].alive && FB.realmRulerCharacterSnapshot(s, rid);
        return ruler && ruler.id !== host.id && ruler.id !== me.id ? FB.characterResidence(s, ruler) : null;
      }
      /* An invited court: another realm becomes a direct vassal of the host realm. */
      const vassal = Object.keys(s.realms).sort().filter(function (rid) {
        const at = rid !== 'player' && rid !== hostRealm && courtSeat(rid);
        return !!at && at !== seat && !!FB.world.byId[at];
      })[0];
      s.realms[vassal].liege = hostRealm;
      FB.invalidateRealmCache();
      const vassalSeat = courtSeat(vassal);
      function person(id, sex, age, at) {
        const c = FB.makeCharacter(s, { id:id, name:'Runner ' + id, sex:sex, culture:host.culture, religion:host.religion,
          born:year - age, station:2 });
        c.homeProvinceId = at; c.health = 10; c.skills.mar = 9;
        return c.id;
      }
      ['court_runner_a', 'court_runner_b', 'court_runner_c'].forEach(function (id, i) { person(id, 'm', 25 + i, seat); });
      person('vassal_runner', 'm', 26, vassalSeat);
      const barred = [person('court_lady', 'f', 25, seat), person('court_page', 'm', 10, seat), person('court_invalid', 'm', 30, seat)];
      s.chars.court_invalid.health = 2;

      const quote = T.quote(s, { hostId:host.id, provinceId:ids.venue, settlement:0, scale:'local', programme:'circus_cup', startTurn:s.turn + 90 });
      const e = quote.ok && T.book(s, quote);
      if (!e) return { refused:quote.reasons };
      // The host's seat and the seats of its liege and direct vassals.
      const seats = {}; seats[seat] = true;
      [s.realms[hostRealm].liege].concat(FB.realmDirectVassals(s, hostRealm)).forEach(function (rid) {
        const at = rid && s.realms[rid] && s.realms[rid].alive && FB.realmRulerCharacterSnapshot(s, rid);
        if (at) seats[FB.characterResidence(s, at)] = true;
      });
      const pool = Object.keys(s.chars).filter(function (id) {
        const c = s.chars[id];
        return id !== host.id && !c.dead && seats[FB.characterResidence(s, c)] && T.competitorReady(s, e, 'wager_race', id);
      });
      const named = {}, generated = {};
      Object.keys(e.contests).forEach(function (track) {
        named[track] = e.contests[track].entrants.filter(function (row) { return row.competitor; }).map(function (row) { return row.id; });
        generated[track] = e.contests[track].entrants.filter(function (row) { return !row.charId; }).length;
      });
      const all = named.wager_race.concat(named.ranked_race);
      out.field = { booked:true, wager:named.wager_race.length, ranked:named.ranked_race.length, pool:pool.length,
        generated:generated, staged:['court_runner_a', 'court_runner_b', 'court_runner_c', 'vassal_runner'].every(function (id) { return pool.indexOf(id) >= 0; }),
        fromPool:all.every(function (id) { return pool.indexOf(id) >= 0; }),
        distinct:all.filter(function (id, i) { return all.indexOf(id) === i; }).length === all.length,
        barred:barred.filter(function (id) { return all.indexOf(id) >= 0 || pool.indexOf(id) >= 0; }),
        referenced:T.referencesCharacter(s, all[0]) };
      const invited = FB.gatheringCompetitors(s, e, { contests:['ranked_race'], competitors:{ host:0, invited:100, places:2 } }).ranked_race;
      out.invited = { count:invited.length, atVassal:invited.every(function (id) { return FB.characterResidence(s, s.chars[id]) !== seat; }) };

      /* The sheets state the ranking places, the wager terms and the outcomes. */
      FB.ui.showTournament(e.id);
      const sheet = text();
      FB.ui.closeModal();
      FB.ui.showGamesActivities(e.id);
      const activities = text();
      FB.ui.closeModal();
      out.ui = { places:sheet.indexOf('Place 1') >= 0 && sheet.indexOf('Place 3') >= 0, wager:sheet.indexOf('No purse is awarded') >= 0,
        faction:sheet.indexOf('Greens standing') >= 0, outcomes:sheet.indexOf('When the games close') >= 0,
        terms:/forfeit reserve[^·]*· wager/.test(activities) };

      /* A faith that abstains from gambling keeps its member out of the wager. */
      const own = me.religion;
      me.religion = faiths.filter(abstains)[0];
      const refused = T.entry(s, e.id, me.id, 'wager_race');
      me.religion = own;
      const gold = s.player.gold, entry = T.entry(s, e.id, me.id, 'wager_race');
      const p = entry.ok && T.enter(s, entry);
      if (!p) return Object.assign(out, { entry:entry.reasons });
      out.entry = { refused:refused.reasons.indexOf('Your faith forbids wagering on games.') >= 0, wager:entry.terms.wager,
        escrow:gold - s.player.gold, sprint:!!T.roundPreview(s, e.id, me.id, 'sprint'), assist:T.roundPreview(s, e.id, me.id, 'assist'),
        scored:T.roundPreview(s, e.id, me.id, 'balanced').scored };

      // Participant incidents only: rounds, injuries and the seasonal invitation are not part of the schedule.
      const log = [], queue = FB.queueEvent;
      FB.queueEvent = function (state, id, ctx) {
        if (ctx && ctx.tournamentId === e.id && ['round', 'injury', 'invitation'].indexOf(ctx.tournamentKind) < 0) log.push([state.turn - e.startTurn, id]);
        return queue.apply(this, arguments);
      };
      s.player.provinceId = ids.venue;
      try {
        for (let turn = e.startTurn; turn <= e.closeTurn; turn++) {
          s.turn = turn; T.tick(s);
          const row = T.participant(e, me.id);
          if (row) row.incident = null;
        }
      } finally { FB.queueEvent = queue; s.player.provinceId = ids.home; }

      const wager = e.contests.wager_race, ranked = e.contests.ranked_race, purse = e.funding.prizes.archery;
      out.closed = { status:e.status, log:log, wagerWinner:!!wager.winner, rankedWinner:!!ranked.winner,
        purse:e.paid['prize:wager_race'], settled:p.wager, won:!!p.won, prizePaid:p.prizePaid || 0,
        goldDelta:s.player.gold - gold, bankWin:Math.floor(Math.min(60, e.funding.prizes.bank)),
        places:[e.paid['prize:ranked_race'], e.paid['prize:ranked_race:place2'], e.paid['prize:ranked_race:place3']],
        expectedPlaces:[Math.floor(purse * 0.5), Math.floor(purse * 0.3), Math.floor(purse * 0.2)],
        scored:all.every(function (id) { return typeof (wager.scores[id] !== undefined ? wager.scores[id] : ranked.scores[id]) === 'number'; }),
        released:T.referencesCharacter(s, all[0]), factions:T.factionStandings(s) };
      return out;
    }, ids);

    expect(result.refused, JSON.stringify(result.refused)).toBeUndefined();
    expect(result.field, JSON.stringify(result.field)).toMatchObject({ booked:true, staged:true, fromPool:true, distinct:true, barred:[], referenced:true });
    expect(result.field.wager).toBe(Math.min(3, result.field.pool));
    expect(result.field.ranked).toBe(Math.min(3, result.field.pool - result.field.wager));
    expect(result.field.generated).toEqual({ wager_race:8 - result.field.wager, ranked_race:8 - result.field.ranked });
    expect(result.invited.count).toBeGreaterThan(0);
    expect(result.invited.atVassal).toBe(true);
    expect(result.ui).toEqual({ places:true, wager:true, faction:true, outcomes:true, terms:true });
    expect(result.entry, JSON.stringify(result.entry)).toEqual({ refused:true, wager:20, escrow:20, sprint:true, assist:null, scored:true });
    expect(result.closed).toMatchObject({ status:'completed', wagerWinner:true, rankedWinner:true, purse:0, settled:0, scored:true,
      released:false, factions:[{ id:'blues', standing:2 }, { id:'greens', standing:6 }] });
    expect(result.closed.log).toEqual([
      [0, 'scheduled_games_rival'], [2, 'scheduled_games_recruitment'], [4, 'scheduled_games_result'], [6, 'scheduled_games_celebration']
    ]);
    expect(result.closed.places).toEqual(result.closed.expectedPlaces);
    if (result.closed.won) {
      expect(result.closed.prizePaid).toBe(result.closed.bankWin);
      expect(result.closed.goldDelta).toBe(result.closed.bankWin);
    } else {
      expect(result.closed.prizePaid).toBe(0);
      expect(result.closed.goldDelta).toBe(-20);
    }
  });

test('gathering fields are checked before any table changes and both configurations import',
  async function ({ page }, testInfo) {
    // Validation reads the complete prepared catalogue.
    await openGame(page, testInfo);
    function feast(change) { const mod = copy(FEAST_MOD); change(mod); return mod; }
    function circus(change) { const mod = copy(CIRCUS_MOD); change(mod); return mod; }
    function feastRule(mod) { return mod.tournamentRules.programmes.harvest_feast; }
    const cases = [
      [circus(function (m) { delete m.tournamentRules.tracks.ranked_race.places; }), 'ranked_race.places needs one to eight prize shares'],
      [circus(function (m) { m.tournamentRules.tracks.wager_race.wager.stake = 0; }), 'wager_race.wager.stake must be an integer from 1 to 1000'],
      [circus(function (m) { m.tournamentRules.tracks.wager_race.prize = 'purse_two'; }), 'wager_race needs a resolution policy and prize account'],
      [circus(function (m) { m.tournamentRules.programmes.circus_cup.competitors.places = 8; }), 'competitors.places must be an integer from 1 to 7'],
      [circus(function (m) { m.tournamentRules.tactics.sprint.resolutions = ['relay']; }), 'sprint.resolutions contains invalid or repeated references'],
      [feast(function (m) { feastRule(m).contests = ['wrestling']; }), 'harvest_feast.resolution none needs an empty contest list'],
      [feast(function (m) { feastRule(m).competitors = { host:10, places:2 }; }), 'harvest_feast.competitors needs contests'],
      [feast(function (m) { feastRule(m).outcomes.factions = { ghosts:2 }; }), 'outcomes.factions.ghosts is unsupported'],
      [feast(function (m) { feastRule(m).outcomes.countyModifiers = ['no_such_modifier']; }), 'countyModifiers needs county modifiers: no_such_modifier'],
      [feast(function (m) { feastRule(m).outcomes.tradeGood = 'no_such_good'; }), 'tradeGood is not a market good'],
      [feast(function (m) { feastRule(m).incidents.celebration.event = 'no_such_event'; }), 'incidents.celebration.event is not a known event'],
      [feast(function (m) { feastRule(m).incidents = { parade:{ day:1 } }; }), 'incidents.parade is unsupported'],
      [feast(function (m) { delete m.tournamentRules.hostingProfiles.steppe_feasts.cultures; }), 'steppe_feasts needs governmentForms or cultures'],
      [feast(function (m) { m.tournamentRules.hostingProfiles.steppe_feasts.programmes = { no_programme:1 }; }), 'programmes.no_programme is unsupported'],
      [feast(function (m) { m.gatheringFactions.harvest_wardens.standing.start = 20; }), 'harvest_wardens.standing needs min <= start <= max'],
      [feast(function (m) { m.gatheringFactions = []; }), 'gatheringFactions must be an object keyed by id'],
      [feast(function (m) { m.tournaments.programmes.harvest_feast.variants = [{ name:'Bare' }]; }), 'variants.0 needs a condition']
    ];
    const result = await page.evaluate(function (input) {
      function probe() {
        return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = probe();
      const messages = input.cases.map(function (row) { return FB.mods.validate(row[0]); });
      const valid = input.valid.map(function (mod) { return FB.mods.validate(mod); });
      return { messages:messages, valid:valid, pure:probe() === before };
    }, { cases:cases, valid:[FEAST_MOD, CIRCUS_MOD] });
    result.messages.forEach(function (errors, i) {
      expect(errors.length, cases[i][1]).toBe(1);
      expect(errors[0], cases[i][1]).toContain(cases[i][1]);
    });
    expect(result.valid).toEqual([[], []]);
    expect(result.pure).toBe(true);
  });
