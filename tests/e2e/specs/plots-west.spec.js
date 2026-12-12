'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/plots_west.js',
  'data/events_intrigue.js',
  'data/intrigue.js',
  'js/intrigue.js',
  'js/agency.js',
  'js/events.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The West rows this file covers, in table order. */
const WEST_IDS = ['forced_tonsure', 'palace_coup', 'suitors_raid', 'hall_burning',
  'court_poisoning', 'treason_framing'];
const LATIN = ['roman', 'gothic', 'frankish', 'german', 'english', 'norman', 'italian',
  'lombard', 'occitan', 'iberian'];
const RAIDING_HOUSES = ['frankish', 'gothic', 'lombard', 'english', 'gaelic', 'brezhon', 'norse'];
const EARLY = ['late_antique', 'early_medieval'];
const WINDOWS = {
  forced_tonsure:{ cultures:['frankish'], eras:EARLY, yearMin:451, yearMax:987, weight:55 },
  palace_coup:{ cultures:['frankish'], eras:EARLY, yearMin:600, yearMax:751, weight:65 },
  suitors_raid:{ cultures:RAIDING_HOUSES, eras:EARLY, weight:42 },
  hall_burning:{ cultures:['norse'], yearMax:1300, weight:55 },
  court_poisoning:{ cultures:LATIN, weight:45 },
  treason_framing:{ cultures:LATIN, weight:35 }
};

/* West plots a plotter of this culture lineage may start, in AI order. */
function westExpected(lineage, era, year) {
  return WEST_IDS.filter(function (id) {
    const row = WINDOWS[id];
    return lineage.some(function (culture) { return row.cultures.indexOf(culture) >= 0; }) &&
      (!row.eras || row.eras.indexOf(era) >= 0) &&
      (row.yearMin === undefined || year >= row.yearMin) &&
      (row.yearMax === undefined || year <= row.yearMax);
  }).sort(function (a, b) {
    return WINDOWS[b].weight - WINDOWS[a].weight || WEST_IDS.indexOf(a) - WEST_IDS.indexOf(b);
  });
}

test('West rows validate and open only in their window and culture', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  const cases = [
    ['frankish', 'late_antique', 450], ['frankish', 'late_antique', 451],
    ['frankish', 'late_antique', 599], ['frankish', 'late_antique', 600],
    ['frankish', 'early_medieval', 751], ['frankish', 'early_medieval', 752],
    ['frankish', 'early_medieval', 987], ['frankish', 'early_medieval', 988],
    ['frankish', 'high_medieval', 700], ['norse', 'early_medieval', 867],
    ['norse', 'high_medieval', 1300], ['norse', 'high_medieval', 1301],
    ['vandal', 'late_antique', 476], ['english', 'early_medieval', 867],
    ['gaelic', 'early_medieval', 800], ['gaelic', 'high_medieval', 1096],
    ['german', 'high_medieval', 1096], ['greek', 'early_medieval', 867],
    ['arabic', 'early_medieval', 711]
  ];
  const result = await page.evaluate(function (input) {
    const s = FB.state, me = s.chars[s.player.charId];
    FB.game.setPaused(true);
    const before = { culture:me.culture, era:s.start.era, year:s.date.year, tier:s.player.tier };
    const events = ['west_shorn_claimant', 'west_mayors_men', 'west_burned_hall', 'west_cupbearer']
      .map(function (id) { return FB.eventById(id); });
    const out = {
      faults:FB.intriguePlotKindFaults(FBDATA.plots),
      rows:input.ids.map(function (id) {
        const kind = FB.intriguePlotKind(id);
        return [id, kind.outcome.kind, kind.weight, FBDATA.plots[id].methods.length];
      }),
      eventFaults:events.map(function (ev) { return FB.validateEventStateConditions(ev, {}); }),
      packs:events.map(function (ev) { return ev.pack; }),
      cases:input.cases.map(function (row) {
        me.culture = row[0]; s.start.era = row[1]; s.date.year = row[2];
        return { lineage:FB.cultureLineage(row[0], s), open:input.ids.filter(function (id) {
          return FB.intriguePlotEligible(s, FBDATA.plots[id], me.id);
        }) };
      })
    };
    function open(culture, year, tier) {
      me.culture = culture; s.date.year = year; s.player.tier = tier; s.start.era = before.era;
      return events.filter(function (ev) { return FB.checkTrigger(s, ev.trigger); })
        .map(function (ev) { return ev.id; });
    }
    out.events = [open('frankish', 700, 4), open('frankish', 867, 4), open('frankish', 1066, 4),
      open('norse', 867, 4), open('english', 867, 4), open('arabic', 867, 4),
      open('frankish', 700, 1)];
    me.culture = before.culture; s.start.era = before.era; s.date.year = before.year;
    s.player.tier = before.tier;
    return out;
  }, { cases:cases, ids:WEST_IDS });
  expect(result.faults).toEqual([]);
  expect(result.rows).toEqual([
    ['forced_tonsure', 'exile', 55, 3], ['palace_coup', 'deposition', 65, 3],
    ['suitors_raid', 'captive', 42, 3], ['hall_burning', 'death', 55, 3],
    ['court_poisoning', 'death', 45, 3], ['treason_framing', 'disgrace', 35, 3]
  ]);
  expect(result.eventFaults).toEqual([[], [], [], []]);
  expect(result.packs).toEqual(['intrigue', 'intrigue', 'intrigue', 'intrigue']);
  cases.forEach(function (row, i) {
    const got = result.cases[i];
    expect(got.open.slice().sort(), row.join(' '))
      .toEqual(westExpected(got.lineage, row[1], row[2]).sort());
  });
  /* The windows as dated statements, so the table above cannot drift with the rows. */
  expect(result.cases[3].open).toEqual(['forced_tonsure', 'palace_coup', 'suitors_raid',
    'court_poisoning', 'treason_framing']);
  expect(result.cases[5].open).toEqual(['forced_tonsure', 'suitors_raid', 'court_poisoning',
    'treason_framing']);
  expect(result.cases[9].open).toEqual(['suitors_raid', 'hall_burning']);
  expect(result.cases[11].open).toEqual([]);
  expect(result.cases[17].open).toEqual([]);
  expect(result.events).toEqual([
    ['west_shorn_claimant', 'west_mayors_men', 'west_cupbearer'],
    ['west_shorn_claimant', 'west_cupbearer'],
    ['west_cupbearer'],
    ['west_burned_hall'],
    ['west_cupbearer'],
    [],
    []
  ]);
});

/* Every independent West court of one start: the AI order it would be given,
   and which rows offer it a target. */
function walkCourts(input) {
  const s = FB.state, courts = [];
  FB.game.setPaused(true);
  Object.keys(s.realms).sort().forEach(function (rid) {
    const realm = s.realms[rid];
    if (rid === 'player' || !realm || !realm.alive || realm.liege) return;
    const seen = FB.realmRulerCharacterSnapshot(s, rid);
    if (!seen || seen.dead) return;
    const lineage = FB.cultureLineage(seen.culture, s);
    if (!lineage.some(function (id) { return input.cultures.indexOf(id) >= 0; })) return;
    const actor = FB.materializeRealmRuler(s, rid) || s.chars[seen.id];
    if (!actor || actor.dead) return;
    const policy = FB.aiDecisions.resolve(s, rid, 'intrigue').definition;
    courts.push({ rid:rid, lineage:lineage, policy:!!policy.schemeOrder,
      order:FB.aiPlotOrder(s, rid, Object.assign({}, actor, { traits:[] })).filter(function (id) {
        return input.ids.indexOf(id) >= 0;
      }),
      offered:input.ids.filter(function (id) {
        return FB.intrigueTargetOptions(s, FBDATA.plots[id], actor.id, rid).length > 0;
      }) });
  });
  return { era:FB.campaignEra(s), year:s.date.year,
    faults:FB.intriguePlotKindFaults(FBDATA.plots), courts:courts };
}

[['451', 'late_antique'], ['476', 'late_antique'], ['493', 'late_antique'],
  ['568', 'late_antique'], ['634', 'late_antique'], ['711', 'early_medieval'],
  ['800', 'early_medieval'], ['867', 'early_medieval'], ['1066', 'high_medieval'],
  ['1096', 'high_medieval'], ['1204', 'high_medieval'], ['1241', 'high_medieval']
].forEach(function (start) {
  test(start[0] + ' West courts are offered their period plots and no others',
    async function ({ page }, testInfo) {
      await beginBookmark(page, testInfo, start[0]);
      const cultures = Array.from(new Set(LATIN.concat(RAIDING_HOUSES)));
      const result = await page.evaluate(walkCourts, { cultures:cultures, ids:WEST_IDS });
      await testInfo.attach('west-courts-' + start[0], {
        body:JSON.stringify(result), contentType:'application/json'
      });
      expect(result.faults).toEqual([]);
      expect(result).toMatchObject({ era:start[1], year:Number(start[0]) });
      expect(result.courts.length).toBeGreaterThan(0);
      const expectedSomewhere = {}, offeredSomewhere = {};
      result.courts.forEach(function (court) {
        const expected = westExpected(court.lineage, result.era, result.year);
        if (!court.policy) expect(court.order, court.rid).toEqual(expected);
        expect(court.offered.filter(function (id) { return expected.indexOf(id) < 0; }), court.rid)
          .toEqual([]);
        expected.forEach(function (id) { expectedSomewhere[id] = true; });
        court.offered.forEach(function (id) { offeredSomewhere[id] = true; });
      });
      /* A coup needs a subordinate ruler who already exists as a person, so
         it is proved by the staged court below. */
      expect(Object.keys(offeredSomewhere).filter(function (id) { return id !== 'palace_coup'; }).sort())
        .toEqual(Object.keys(expectedSomewhere).filter(function (id) { return id !== 'palace_coup'; }).sort());
    });
});

/* For each plot: a court of the culture, the yearly AI pass under seeds until
   that ruler starts a scheme, then one season resolves it. The ruler's
   temperament (traits, aim and the chance to scheme at all) is staged, so a
   peaceable one still plots. Every other ruler is held out of the pass as a
   captive would be, so none of them takes the year's starts. A plot the AI
   order ranks below assassination is weighted to the top for the pass. A
   succession may refuse an abdication, so a coup that fails that way is aimed
   at the next ruler. */
function playSchemes(plots) {
  const s = FB.state, year = s.date.year;
  FB.game.setPaused(true);
  const odds = FBDATA.intrigue.schemeOdds;
  odds.successMin = 1; odds.successMax = 1; odds.exposureMin = 0; odds.exposureMax = 0;
  FBDATA.intrigue.aiAccompliceChance = 0;
  /* No scheme aims at the protagonist's household, so none waits on a warning. */
  FBDATA.intrigue.aiPlayerFacingPerYear = 0;
  const temperament = FB.aiDecisions.parameters(s, null, 'intrigue');
  temperament.chanceRate = 1; temperament.maximumChance = 1; temperament.minimumWeight = 0;
  const refused = {};
  const targetOptions = FB.intrigueTargetOptions;
  FB.intrigueTargetOptions = function () {
    return targetOptions.apply(this, arguments).filter(function (option) {
      return !refused[option.context.characterId];
    });
  };
  function independent() {
    return Object.keys(s.realms).sort().filter(function (rid) {
      const realm = s.realms[rid];
      return rid !== 'player' && realm && realm.alive && !realm.liege;
    });
  }
  function stage(plot, rid, actor) {
    if (plot.id === 'palace_coup') {
      return Object.keys(s.realms).sort().filter(function (id) {
        const realm = s.realms[id];
        return id !== 'player' && realm && realm.alive && realm.liege === rid &&
          !!FB.materializeRealmRuler(s, id);
      }).length > 0;
    }
    const pid = Object.keys(s.owner).sort().filter(function (id) { return s.owner[id] === rid; })[0];
    if (!pid) return false;
    const county = FB.world.byId[pid];
    const courtier = FB.makeCharacter(s, { name:'Staged Courtier', sex:'m', culture:actor.culture,
      religion:county.religion, born:year - 30, station:2, traitsN:0 });
    courtier.homeProvinceId = pid;
    return true;
  }
  function start(rid, actor) {
    const captive = FB.intrigueRealmRulerCaptive;
    for (let seed = 1; seed <= 60; seed++) {
      const intrigue = FB.ensureIntrigue(s);
      intrigue.aiSchemes = [];
      intrigue.cooldowns = {};
      intrigue.startYear = null;
      /* A keep-the-peace aim holds its ruler back from scheming. */
      if (s.agency && s.agency.rulerAims) delete s.agency.rulerAims[rid];
      FB.seedRng(seed);
      FB.intrigueRealmRulerCaptive = function (state, id) { return id !== rid; };
      try {
        FB.intrigueAgencyYearly(s);
      } finally {
        FB.intrigueRealmRulerCaptive = captive;
      }
      const scheme = FB.ensureIntrigue(s).aiSchemes[0];
      if (scheme) return scheme.actorId === actor.id ? scheme : null;
    }
    return null;
  }
  function resolve(scheme, actor) {
    const target = s.chars[scheme.context.characterId];
    const ruling = FB.realmIdForRulerCharacter(s, target);
    const realm = ruling && s.realms[ruling];
    if (realm) { realm.stationPrestige = 200; if (realm.liege) realm.favor = 50; }
    else target.prestige = 200;
    scheme.power = FBDATA.plots[scheme.schemeId].need;
    FB.seedRng(20261215);
    FB.intrigueSeason(s);
    const captivity = FB.intrigueCaptivityOf(s, target.id);
    const home = FB.characterResidence(s, target);
    const exile = s.justice && s.justice.exiles && s.justice.exiles[target.id];
    const successor = ruling ? FB.realmRulerCharacterSnapshot(s, ruling) : null;
    return { target:target.id,
      running:FB.ensureIntrigue(s).aiSchemes.length,
      dead:!!target.dead,
      captor:captivity ? captivity.captorId === actor.id : false,
      exiled:!!exile && exile.counties.indexOf(home) < 0,
      deposed:!!successor && successor.id !== target.id,
      prestige:realm ? realm.stationPrestige : target.prestige,
      favor:realm && realm.liege ? realm.favor : null };
  }
  const results = plots.map(function (plot) {
    const def = FBDATA.plots[plot.id], weight = def.ai.weight;
    if (plot.boost) def.ai.weight = 900;
    const out = { plot:plot.id, tried:[] };
    const ids = independent();
    for (let i = 0; i < ids.length && !out.started; i++) {
      const rid = ids[i], seen = FB.realmRulerCharacterSnapshot(s, rid);
      if (!seen || seen.dead ||
          FB.cultureLineage(seen.culture, s).indexOf(plot.culture) < 0) continue;
      const actor = FB.materializeRealmRuler(s, rid) || s.chars[seen.id];
      if (!actor || actor.dead || FB.aiDecisions.resolve(s, rid, 'intrigue').definition.schemeOrder) continue;
      actor.traits = [];
      if (!stage(plot, rid, actor)) continue;
      const order = FB.aiPlotOrder(s, rid, actor);
      for (let attempt = 0; attempt < 6 && !out.started; attempt++) {
        const scheme = start(rid, actor);
        if (!scheme || scheme.schemeId !== plot.id) {
          out.tried.push([rid, scheme ? scheme.schemeId : null,
            FB.ensureIntrigue(s).startsThisYear, order.filter(function (id) {
              return FB.intrigueTargetOptions(s, FBDATA.plots[id], actor.id, rid).length > 0;
            })]);
          break;
        }
        const after = resolve(scheme, actor);
        if (plot.id === 'palace_coup' && !after.deposed) {
          refused[after.target] = true;
          out.tried.push([rid, after.target]);
          continue;
        }
        Object.assign(out, { started:true, first:order[0], after:after });
      }
    }
    def.ai.weight = weight;
    return out;
  });
  FB.intrigueTargetOptions = targetOptions;
  return results;
}

/* Each row started and resolved, keyed by plot id. */
async function frankishSchemes(page, testInfo, plots) {
  await beginBookmark(page, testInfo, '711');
  const result = await page.evaluate(playSchemes, plots.map(function (row) {
    return { id:row[0], culture:'frankish', boost:row[1] };
  }));
  await testInfo.attach('west-schemes', {
    body:JSON.stringify(result, null, 2), contentType:'application/json'
  });
  const byId = {};
  result.forEach(function (row) {
    expect(row.started, row.plot + ' ' + JSON.stringify(row)).toBe(true);
    expect(row.after.running, row.plot).toBe(0);
    byId[row.plot] = row;
  });
  return byId;
}

test('a seeded AI coup, tonsure and suitor’s raid resolve their outcomes at 711',
  async function ({ page }, testInfo) {
    const byId = await frankishSchemes(page, testInfo,
      [['palace_coup', false], ['forced_tonsure', true], ['suitors_raid', true]]);
    /* A coup outranks assassination for a Frankish court by its own weight. */
    expect(byId.palace_coup.first).toBe('palace_coup');
    expect(byId.palace_coup.after).toMatchObject({ deposed:true, dead:false });
    expect(byId.forced_tonsure.after).toMatchObject({ exiled:true, dead:false });
    expect(byId.suitors_raid.after).toMatchObject({ captor:true, dead:false });
  });

test('a seeded AI poisoning and treason framing resolve their outcomes at 711',
  async function ({ page }, testInfo) {
    const byId = await frankishSchemes(page, testInfo,
      [['court_poisoning', true], ['treason_framing', true]]);
    expect(byId.court_poisoning.after).toMatchObject({ dead:true });
    expect(byId.treason_framing.after).toMatchObject({ prestige:140, dead:false });
    if (byId.treason_framing.after.favor !== null) expect(byId.treason_framing.after.favor).toBe(20);
  });

test('a seeded AI hall burning resolves at 867', async function ({ page }, testInfo) {
  await beginBookmark(page, testInfo, '867');
  const result = await page.evaluate(playSchemes, [{ id:'hall_burning', culture:'norse' }]);
  expect(result[0].started, JSON.stringify(result[0])).toBe(true);
  /* Its own weight puts it first for a Norse court. */
  expect(result[0].first).toBe('hall_burning');
  expect(result[0].after).toMatchObject({ running:0, dead:true });
});
