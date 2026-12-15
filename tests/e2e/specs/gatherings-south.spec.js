'use strict';
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'index.html',
  'data/gatherings_south.js',
  'data/tournaments.js',
  'data/cultures.js',
  'data/modifiers.js',
  'data/markets.js',
  'data/bookmark_476_wider_identities.js',
  'js/tournaments.js',
  'js/agency.js'
]));
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');
const { openGame } = require('../support/game/navigation');

test.describe.configure({ mode:'parallel' });

/* The content this file added, listed so another region's rows never join
   these assertions. */
const SOUTH = {
  programmes:['chovgan_games', 'nowruz_festival', 'mihragan_festival', 'eid_feast',
    'arab_poetry_fair', 'coptic_mulid', 'ethiopian_timkat'],
  tracks:['chovgan', 'verse_contest'],
  profiles:['south_persian_courts', 'south_arab_courts', 'south_berber_courts',
    'south_coptic_courts', 'south_ethiopian_courts']
};

const EARLY = ['chovgan_games', 'nowruz_festival', 'mihragan_festival', 'coptic_mulid', 'ethiopian_timkat'];
const LATER = ['chovgan_games', 'eid_feast', 'coptic_mulid', 'ethiopian_timkat'];
/* Every start with the tournaments system on, and the South programmes whose
   period is open there. 711 keeps the system off. */
const DATES = {
  '451':EARLY,
  '476':EARLY,
  '493':EARLY,
  '568':['chovgan_games', 'nowruz_festival', 'mihragan_festival', 'arab_poetry_fair',
    'coptic_mulid', 'ethiopian_timkat'],
  '634':SOUTH.programmes,
  '800':LATER,
  '867':LATER,
  '1066':LATER,
  '1096':LATER,
  '1204':LATER,
  '1241':LATER
};

const CONTESTS = {
  chovgan_games:['chovgan', 'archery', 'wrestling', 'perform'],
  nowruz_festival:['chovgan', 'archery', 'perform'],
  mihragan_festival:[],
  eid_feast:[],
  arab_poetry_fair:['verse_contest', 'horse_race', 'archery', 'wrestling'],
  coptic_mulid:[],
  ethiopian_timkat:[]
};
/* In period but with no venue: from 867 on, no county's main culture is
   Coptic, so no settlement can hold the mulid. */
const NO_VENUE = {
  '867':['coptic_mulid'],
  '1066':['coptic_mulid'],
  '1096':['coptic_mulid'],
  '1204':['coptic_mulid'],
  '1241':['coptic_mulid']
};
/* Programmes whose close leaves a county modifier at the venue. */
const PROVIDES = ['nowruz_festival', 'mihragan_festival', 'eid_feast', 'coptic_mulid', 'ethiopian_timkat'];

/* Stages the protagonist as a peaceful ruler of each supporting county in turn,
   books the programme there and runs the edition to its close. */
function hostEveryProgramme(ids) {
  const s = FB.state, T = FB.tournaments, D = FBDATA.tournaments, p = s.player, me = s.chars[p.charId];
  FB.game.setPaused(true);
  Object.keys(s.realms).forEach(function (rid) { s.realms[rid].war = null; });
  s.wars = {}; s.greatHolyWar = null; s.rebellions = { groups:{}, cooldowns:{} };
  p.war = null; p.greatHolyWar = null; p.militaryService = null; p.travel = null;
  p.flags.with_liege_host = false; p.flags.on_campaign = false; p.flags.in_prison = false;
  p.tier = 6; p.liege = null; p.gold = 1000000;
  me.station = 4; me.sex = 'm'; me.health = 10; me.born = s.date.year - 30;
  me.skills.mar = 10; me.skills.dip = 10; me.skills.lea = 10;
  s.date.season = 0; s.date.day = 1;

  function stage(pid) {
    p.provinceId = pid; p.provs = [pid];
    if (!s.realms.player) FB.foundPlayerRealm(s);
    s.realms.player.capital = pid; s.realms.player.liege = null;
    s.owner[pid] = 'player'; s.holder[pid] = 'player';
    FB.invalidateRealmCache(); FB.ensureSettlementLordships(s);
    T.ensure(s); s.eventQueue = [];
    delete s.tournaments.starts[me.id];
  }
  const out = {
    enabled:FB.systemEnabled(s, 'tournaments', { character:me.id }),
    faults:T.validateData(D, FBDATA.tournamentRules),
    open:ids.filter(function (id) { return FB.contentPeriodEnabled(s, D.programmes[id]); }),
    editions:[], unhosted:[]
  };
  const counties = Object.keys(s.owner).filter(function (pid) {
    return FB.world.byId[pid] && FB.settlementsOf(s, pid).length;
  }).sort();
  out.open.forEach(function (programme) {
    const supported = counties.filter(function (pid) {
      return T.venueSupports(s, programme, { provinceId:pid, settlement:0 });
    });
    const refusals = [];
    let quote = null, venue = null;
    for (let i = 0; i < supported.length && i < 6 && !quote; i++) {
      stage(supported[i]);
      const dates = T.dates(s, me.id, supported[i]);
      const q = dates.length && T.quote(s, { hostId:me.id, provinceId:supported[i], settlement:0,
        scale:'local', programme:programme, startTurn:dates[0] });
      if (q && q.ok) { quote = q; venue = supported[i]; }
      else refusals.push(supported[i] + ': ' + (q ? q.reasons.join(' ') : 'no date'));
    }
    if (!quote) {
      out.unhosted.push({ programme:programme, supported:supported.length, refusals:refusals });
      return;
    }
    const added = [], add = FB.addModifier;
    const e = T.book(s, quote);
    const entrants = Object.keys(e.contests).map(function (track) { return e.contests[track].entrants.length; });
    FB.addModifier = function (state, id, pid) {
      added.push([id, pid]);
      return add.apply(this, arguments);
    };
    try {
      for (let turn = e.startTurn; turn <= e.closeTurn; turn++) {
        s.turn = turn; T.tick(s);
        e.incidents.pending = null; s.eventQueue = [];
      }
    } finally { FB.addModifier = add; }
    out.editions.push({ programme:programme, venue:venue, culture:FB.countyCulture(s, venue),
      status:e.status, contests:Object.keys(e.contests), entrants:entrants,
      rounds:Object.keys(e.contests).map(function (track) { return e.contests[track].round; }),
      modifiers:added.map(function (row) { return row[0] + (row[1] === venue ? '' : '@' + row[1]); }) });
  });
  return out;
}

Object.keys(DATES).forEach(function (bookmark) {
  test(bookmark + ' offers its South programmes and runs each on a seeded host', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, bookmark);
    const result = await page.evaluate(hostEveryProgramme, SOUTH.programmes);
    await testInfo.attach(bookmark + '-south-editions', {
      body:JSON.stringify(result, null, 2), contentType:'application/json'
    });
    const note = JSON.stringify(result);
    const without = NO_VENUE[bookmark] || [];
    expect(result.enabled).toBe(true);
    expect(result.faults).toEqual([]);
    expect(result.open).toEqual(DATES[bookmark]);
    expect(result.unhosted, note).toEqual(without.map(function (id) {
      return { programme:id, supported:0, refusals:[] };
    }));
    expect(result.editions.map(function (row) {
      return { programme:row.programme, status:row.status, contests:row.contests,
        entrants:row.entrants, rounds:row.rounds, modifiers:row.modifiers };
    }), note).toEqual(DATES[bookmark].filter(function (id) {
      return without.indexOf(id) < 0;
    }).map(function (id) {
      return { programme:id, status:'completed', contests:CONTESTS[id],
        entrants:CONTESTS[id].map(function () { return 8; }),
        rounds:CONTESTS[id].map(function () { return 3; }),
        modifiers:PROVIDES.indexOf(id) >= 0 ? ['public_distribution'] : [] };
    }));
  });
});

test('AI courts of the South draw by their profile weights and book what the date allows',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '634');
    const result = await page.evaluate(function (input) {
      const s = FB.state, T = FB.tournaments, rules = FBDATA.tournamentRules;
      FB.game.setPaused(true);
      const rulers = Object.keys(s.realms).sort().map(function (rid) {
        const r = s.realms[rid], snapshot = rid !== 'player' && r.alive && FB.realmRulerCharacterSnapshot(s, rid);
        return snapshot && s.chars[snapshot.id] ? { rid:rid, id:snapshot.id } : null;
      }).filter(Boolean);

      /* Each culture, with the lineages under it, reaches its own profile. */
      const probe = s.chars[rulers[0].id], culture = probe.culture, matched = {};
      ['persian', 'chorasmian', 'arabic', 'andalusi', 'berber', 'moorish', 'coptic', 'abyssinian',
        'aksumite_476', 'arabian_476', 'frankish'].filter(function (id) {
        return !!FBDATA.cultures[id];
      }).forEach(function (id) {
        probe.culture = id;
        const terms = FB.gatheringHostingTerms(s, probe.id);
        matched[id] = terms === rules.aiHosting ? null : terms.profile;
      });
      probe.culture = culture;

      /* The weighted draw over what each culture's county can hold now. */
      const counties = Object.keys(s.owner).filter(function (pid) {
        return FB.world.byId[pid] && FB.settlementsOf(s, pid).length;
      }).sort();
      function drawn(profile) {
        const row = rules.hostingProfiles[profile], weights = row.programmes;
        const county = counties.filter(function (pid) {
          return FB.cultureLineage(FB.countyCulture(s, pid), s).indexOf(row.cultures[0]) >= 0;
        })[0];
        const venue = { provinceId:county, settlement:0 };
        const open = Object.keys(weights).filter(function (id) { return T.programmeOpen(s, id, venue); }).sort();
        const total = open.reduce(function (sum, id) { return sum + weights[id]; }, 0);
        const counts = {}, draws = 4000;
        for (let i = 0; i < draws; i++) {
          const id = FB.gatheringAiProgramme(s, venue, weights);
          counts[id] = (counts[id] || 0) + 1;
        }
        const drift = Object.keys(counts).reduce(function (worst, id) {
          return Math.max(worst, Math.abs(counts[id] / draws - (open.indexOf(id) >= 0 ? weights[id] / total : 0)));
        }, 0);
        return { open:open, drawn:Object.keys(counts).sort(), drift:drift };
      }
      const draws = {};
      input.profiles.forEach(function (id) { draws[id] = drawn(id); });
      const year = s.date.year;
      s.date.year = 867;
      const later = drawn('south_persian_courts');
      s.date.year = year;

      /* One seasonal pass in which every able court hosts. */
      Object.keys(s.realms).forEach(function (rid) {
        const r = s.realms[rid];
        r.war = null;
        if (r.treasury) { r.treasury.gold = 1000000; r.treasury.militaryAccrued = 0; }
      });
      s.wars = {}; s.greatHolyWar = null; s.rebellions = { groups:{}, cooldowns:{} };
      T.ensure(s);
      delete s.tournaments.lastSeason;
      const before = T.active(s).map(function (e) { return e.id; });
      const chance = rules.aiHosting.chance;
      rules.aiHosting.chance = 1;
      try { T.season(s); } finally { rules.aiHosting.chance = chance; }
      const booked = T.active(s).filter(function (e) {
        return before.indexOf(e.id) < 0 && e.hostId !== s.player.charId;
      }).map(function (e) {
        const terms = FB.gatheringHostingTerms(s, e.hostId), weights = terms.programmes;
        const open = weights ? Object.keys(weights).filter(function (id) {
          return weights[id] > 0 && T.programmeOpen(s, id, e);
        }) : [];
        return { profile:terms.profile || null, programme:e.programme,
          allowed:open.length ? open.indexOf(e.programme) >= 0 : e.programme === T.defaultProgramme(s, e.hostId, e) };
      });
      return { matched:matched, draws:draws, later:later, booked:booked };
    }, { profiles:SOUTH.profiles });
    await testInfo.attach('south-ai-hosting', {
      body:JSON.stringify(result, null, 2), contentType:'application/json'
    });
    const note = JSON.stringify(result);

    const expected = { persian:'south_persian_courts', chorasmian:'south_persian_courts',
      arabic:'south_arab_courts', andalusi:'south_arab_courts', berber:'south_berber_courts',
      moorish:'south_berber_courts', coptic:'south_coptic_courts', abyssinian:'south_ethiopian_courts',
      aksumite_476:'south_ethiopian_courts', arabian_476:'south_arab_courts', frankish:null };
    Object.keys(result.matched).forEach(function (id) {
      /* Another region's shipped profile may host the Franks; no South
         profile does. */
      if (id === 'frankish') expect(SOUTH.profiles, id).not.toContain(result.matched[id]);
      else expect(result.matched[id], id).toBe(expected[id]);
    });
    ['persian', 'arabic', 'berber', 'coptic', 'abyssinian', 'frankish'].forEach(function (id) {
      expect(Object.keys(result.matched), note).toContain(id);
    });

    SOUTH.profiles.forEach(function (id) {
      expect(result.draws[id].drawn, note).toEqual(result.draws[id].open);
      expect(result.draws[id].drift, note).toBeLessThan(0.03);
    });
    expect(result.draws.south_persian_courts.open, note).toEqual(
      ['chovgan_games', 'eid_feast', 'mihragan_festival', 'mounted', 'nowruz_festival']);
    expect(result.draws.south_arab_courts.open, note).toEqual(
      ['arab_poetry_fair', 'chovgan_games', 'eid_feast', 'horse_races', 'mounted']);
    expect(result.draws.south_coptic_courts.open, note).toContain('coptic_mulid');
    expect(result.draws.south_ethiopian_courts.open, note).toContain('ethiopian_timkat');
    /* The Sasanian festivals leave the draw once their period closes. */
    expect(result.later.drawn, note).toEqual(['chovgan_games', 'eid_feast', 'mounted']);

    const south = result.booked.filter(function (row) { return SOUTH.profiles.indexOf(row.profile) >= 0; });
    expect(south.filter(function (row) { return !row.allowed; }), note).toEqual([]);
    expect(south.some(function (row) { return SOUTH.programmes.indexOf(row.programme) >= 0; }), note).toBe(true);
  });

/* The seeded 867 and 1066 season and year passes of the court life setup,
   staged the same way. These rows are additive: with them both starts keep
   the fingerprints that setup recorded. */
const FINGERPRINTS = {
  '867':[
    { name:'season', rng:1835272162, uid:1646, stateBytes:2155377,
      sha256:'522daa8c03d16a247926d9654d6e4c7b3f6939222432e34892db22723b95a8c5' },
    { name:'year', rng:3574092963, uid:1698, stateBytes:2580465,
      sha256:'7ee1efe1d837f39851432b9211d4f98380c3f012043a03d7ead88b7ebe322fe9' }
  ],
  '1066':[
    { name:'season', rng:2042248353, uid:1718, stateBytes:2417468,
      sha256:'d7284c3501f5ffb6b91e5e3c5a75a6043eb243a6f6bc6e6b92d5930d92905ebf' },
    { name:'year', rng:2231327826, uid:1785, stateBytes:2862812,
      sha256:'1c1118b88d03340e7d5f8fc1ee8dbae2e2b1352ff711dc5d6f9262e177fdc3eb' }
  ]
};

['867', '1066'].forEach(function (bookmark) {
  test('seeded ' + bookmark + ' passes keep their fingerprints with the South gatherings',
    async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'Fingerprints were captured on one browser target.');
      const journey = FRESH_JOURNEYS.filter(function (row) { return row.id === 'fresh-' + bookmark + '-farmer'; })[0];
      /* The recorded values hold with only the data-systems default rows; the
         South gatherings stay, since this case proves them additive. */
      await openGame(page, testInfo);
      await keepDataSystemDefaults(page, { keepSources:['gatherings_south'] });
      await startPreparedParityGame(page, journey);
      expect(await dataSystemContentRows(page, { keepSources:['gatherings_south'] }),
        'the start kept the default rows').toEqual([]);
      const captures = await page.evaluate(function (ids) {
        const G = FB.game, s = FB.state, year = s.date.year;
        const loaded = ids.filter(function (id) { return !!FBDATA.tournaments.programmes[id]; });
        G.setPaused(true);
        G.auto.all = true; G.auto.style = 'first';
        FB.ui.closeModal();
        return { loaded:loaded, passes:[
          { name:'season', turn:89, season:0 },
          { name:'year', turn:359, season:3 }
        ].map(function (stage) {
          s.turn = stage.turn;
          s.date = { year:year, season:stage.season, day:90 };
          G.passDay();
          return { name:stage.name, state:JSON.stringify(s), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() };
        }) };
      }, SOUTH.programmes);
      expect(captures.loaded).toEqual(SOUTH.programmes);
      const fingerprints = captures.passes.map(function (capture) {
        return { name:capture.name, rng:capture.rng, uid:capture.uid,
          stateBytes:Buffer.byteLength(capture.state, 'utf8'),
          sha256:crypto.createHash('sha256').update(capture.state).digest('hex') };
      });
      expect(fingerprints, JSON.stringify(fingerprints)).toEqual(FINGERPRINTS[bookmark]);
    });
});
