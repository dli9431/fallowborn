'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/plots_west.js',
  'data/plots_east.js',
  'data/plots_south.js',
  'data/gatherings_west.js',
  'data/gatherings_east.js',
  'data/gatherings_south.js',
  'data/ambitions_west.js',
  'data/ambitions_east.js',
  'data/ambitions_south.js',
  'data/circus_factions.js',
  'data/events_intrigue.js',
  'data/intrigue.js',
  'data/tournaments.js',
  'data/ambitions.js',
  'js/intrigue.js',
  'js/tournaments.js',
  'js/ambitions.js',
  'js/agency.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The assembled coverage check of the court life data. Every row a regional
   file holds is validated and has its references and AI weights checked. The
   tables below then record, for the rows present when the sweep was written,
   the start dates that offer each one; a date missing from a row is an
   intended gap. */
const REGIONS = ['west', 'east', 'south'];
const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

function from(first, last, except) {
  return DATES.filter(function (date) {
    return Number(date) >= first && Number(date) <= last && (except || []).indexOf(date) < 0;
  });
}
const ALL = DATES;
/* The 711 start keeps scheduled games off, so it offers no gathering. */
const GAMES_OFF = ['711'];
function games(first, last) { return from(first, last, GAMES_OFF); }

/* Dates where some sovereign court may start the plot. The missing dates fall
   outside the row's own window. */
const PLOT_DATES = {
  west:{
    forced_tonsure:from(451, 987),
    palace_coup:from(600, 751),
    suitors_raid:from(451, 867),
    hall_burning:from(451, 1241),
    court_poisoning:ALL,
    treason_framing:ALL
  },
  east:{
    byzantine_tonsure:ALL,
    palace_guard_coup:ALL,
    byzantine_blinding:from(630, 1241),
    circus_incitement:from(451, 700),
    steppe_feast_murder:ALL,
    boyar_conspiracy:from(800, 1241)
  },
  south:{
    court_poison:from(661, 1241),
    guard_coup:from(833, 1241),
    household_succession:ALL,
    fidai_strike:from(1096, 1273),
    heresy_denunciation:from(779, 1241)
  }
};

/* Dates where a row is open but no eligible sovereign court has a target on
   the opening day. A forced tonsure needs a rival holding a claim or office,
   and a palace guard coup needs a subordinate ruler under the same sovereign;
   either can arise in play. */
const NO_OPENING_TARGET = {
  byzantine_tonsure:ALL,
  palace_guard_coup:['451', '476', '493', '1066', '1096']
};

/* Dates where some county can hold the programme. */
const PROGRAMME_DATES = {
  west:{
    west_circus_games:games(451, 549),
    west_marchfield:games(451, 987),
    west_thing:games(451, 1300),
    west_oenach:games(451, 1168),
    west_champagne_fair:games(1096, 1320),
    west_feast:games(451, 1241)
  },
  east:{
    east_hippodrome_blues:games(451, 1204),
    east_hippodrome_greens:games(451, 1204),
    east_imperial_banquet:games(451, 1241),
    /* The 451 to 568 worlds draw no county of Slavic or Rus culture. */
    east_slavic_summer:games(634, 1241),
    /* The 451 to 634 steppe counties have cultures of their own (see
       START_ONLY below), so no county there can hold either. */
    east_steppe_games:games(800, 1241),
    east_kurultai:games(800, 1241)
  },
  south:{
    chovgan_games:games(451, 1241),
    nowruz_festival:games(451, 651),
    mihragan_festival:games(451, 651),
    eid_feast:games(624, 1241),
    arab_poetry_fair:games(540, 747),
    /* No county's main culture is Coptic from the 867 start on. */
    coptic_mulid:games(451, 800),
    ethiopian_timkat:games(451, 1241)
  }
};

/* Dates where the region exists, the era fits, the year has not passed and
   history has not already made the foundation. The 711 world has its own
   duchy, kingdom and empire ids, so rows naming a later title start at 800. */
const AMBITION_DATES = {
  west:{
    gothic_toledo:from(451, 634),
    gothic_italy:from(451, 600),
    frankish_reunion:from(451, 711),
    english_overlordship:from(451, 634),
    lombard_italy:from(711, 711),
    western_empire:from(800, 867),
    leon:from(800, 867),
    alba:from(800, 867),
    irish_high_kingship:from(800, 1241),
    castile_leon:['1066', '1204'],
    guadalquivir:from(1066, 1241),
    portugal:from(1066, 1096)
  },
  east:{
    bulgar_khanate:from(451, 634),
    iberian_union:from(451, 711),
    armenian_house:from(451, 711),
    early_khaganate:from(451, 634),
    bulgarian_tsardom:from(800, 1241),
    kievan_rus:from(800, 1241),
    hungarian_crown:from(800, 867),
    polish_crown:from(800, 1241),
    serbian_crown:from(800, 1241),
    bagratid_georgia:from(800, 867),
    armenia_restored:from(800, 1241),
    great_khaganate:from(800, 1241)
  },
  south:{
    aksum_red_sea:from(451, 867),
    zagwe_lalibela:from(1066, 1241),
    makuria_dongola:ALL,
    himyar_sanaa:from(451, 634),
    moorish_carthage:from(451, 634),
    andalus_emirate:from(711, 711),
    cordoba_caliphate:from(800, 1241),
    granada_emirate:from(1066, 1204),
    aghlabid_ifriqiya:from(800, 1096),
    idrisid_maghreb:from(800, 1096),
    almohad_caliphate:from(1066, 1096),
    hafsid_tunis:from(1066, 1241),
    fatimid_egypt:from(800, 867),
    ayyubid_sultanate:from(1066, 1096),
    mamluk_egypt:from(1066, 1241),
    syrian_sultanate:from(1066, 1241),
    seljuk_sultanate:from(800, 867)
  }
};

const COURT_EVENTS = ['east_plot_faction_chant', 'east_plot_blind_beggar', 'east_plot_new_monk',
  'east_plot_guard_talk', 'east_plot_strange_cup', 'east_plot_night_oath',
  'west_shorn_claimant', 'west_mayors_men', 'west_burned_hall', 'west_cupbearer',
  'south_court_taster', 'south_guard_arrears', 'south_household_heir', 'south_mountain_dagger',
  'south_unbelief_charge'];

/* Court cultures outside the lineage a row first named: the late antique
   steppe courts are not Turkic by descent, nor the 568 Langobards Lombard. */
const KIN = {
  steppe:['turkic', 'khazar', 'magyar', 'hunnic_451', 'avar_568', 'oghuric_476', 'central_steppe_476'],
  lombard:['lombard', 'langobard_568']
};
/* Dates that must have a sovereign court of the Lombard or Langobard kind. */
const LOMBARD_DATES = ['568', '634', '711'];
/* Cultures only some starts define, with no parent culture. A plot row may
   name them, but a gathering rule may not: each world is validated against its
   own cultures, and an unknown one withholds every world. Courts of these
   cultures therefore have no regional hosting profile, an intended gap. */
const START_ONLY = ['hunnic_451', 'avar_568', 'oghuric_476', 'central_steppe_476', 'langobard_568'];

/* Runs in the page: every regional row, against the world now loaded. */
function checkRows(input) {
  const s = FB.state || null, T = FB.tournaments, D = FBDATA.tournaments, R = FBDATA.tournamentRules;
  const missing = [], unweighted = [], counts = { plots:0, programmes:0, tracks:0, ambitions:0 };
  function has(table, id) { return !!table && Object.prototype.hasOwnProperty.call(table, id); }
  function need(found, where, id) { if (!found) missing.push(where + ': ' + id); }
  function refs(table, ids, where) {
    (ids || []).forEach(function (id) { need(has(table, id), where, id); });
  }
  function faiths(ids, where) {
    (ids || []).forEach(function (id) { need(!!FB.religionOf(id, s), where, id); });
  }
  function lineage(id) { return FB.cultureLineage(id, s); }
  const eventIds = {};
  FBDATA.events.forEach(function (e) { eventIds[e.id] = (eventIds[e.id] || 0) + 1; });
  const ranking = FB.intrigueAiPlotRanking();
  const profiles = R.hostingProfiles || {};

  input.regions.forEach(function (region) {
    const plots = FBDATA['plots_' + region];
    Object.keys(plots).forEach(function (id) {
      const def = plots[id], rule = def.eligibility || {}, outcome = def.outcome || {};
      const where = 'plot ' + id;
      counts.plots++;
      need(FBDATA.plots[id] === def, where + ' join', id);
      (def.methods || []).forEach(function (method) {
        need(has(FBDATA.intrigue.methodProfiles, method.profile), where + ' method', method.profile);
      });
      if (outcome.trait) need(has(FBDATA.traits, outcome.trait), where + ' trait', outcome.trait);
      (outcome.footholds || []).forEach(function (kind) {
        need(FBDATA.intrigue.footholdKinds.indexOf(kind) >= 0, where + ' foothold', kind);
      });
      if (outcome.modifier) need(has(FBDATA.modifiers, outcome.modifier), where + ' modifier', outcome.modifier);
      refs(FBDATA.cultures, rule.cultures, where + ' culture');
      faiths(rule.faiths, where + ' faith');
      refs(FBDATA.eras, rule.eras, where + ' era');
      refs(FBDATA.governmentForms, rule.governmentForms, where + ' government');
      refs(FBDATA.systems, rule.systems, where + ' system');
      if (!(def.ai && def.ai.weight > 0 && ranking.indexOf(id) >= 0)) unweighted.push(where);
    });

    const gathering = FBDATA['gatherings_' + region];
    Object.keys(gathering.tracks).forEach(function (id) {
      counts.tracks++;
      need(has(D.tracks, id), 'activity ' + id + ' join', id);
      need(has(R.tracks, id), 'activity ' + id + ' rule', id);
    });
    Object.keys(gathering.programmes).forEach(function (id) {
      const def = gathering.programmes[id], rule = R.programmes[id], where = 'programme ' + id;
      counts.programmes++;
      need(has(D.programmes, id), where + ' join', id);
      if (!rule) { missing.push(where + ' rule: ' + id); return; }
      refs(D.tracks, rule.contests, where + ' contest');
      refs(R.tracks, rule.contests, where + ' contest rule');
      if (def.headline) need(rule.contests.indexOf(def.headline) >= 0, where + ' headline', def.headline);
      refs(FBDATA.eras, def.eras, where + ' era');
      refs(FBDATA.cultures, rule.venueCultures, where + ' venue culture');
      (rule.venueKinds || []).forEach(function (kind) {
        need(['village', 'town', 'city'].indexOf(kind) >= 0, where + ' venue kind', kind);
      });
      const out = rule.outcomes || {};
      (out.countyModifiers || []).forEach(function (mid) {
        need(has(FBDATA.modifiers, mid) && FBDATA.modifiers[mid].scope === 'county',
          where + ' county modifier', mid);
      });
      if (out.tradeGood) need(has(FBDATA.marketGoods, out.tradeGood), where + ' trade good', out.tradeGood);
      refs(FBDATA.gatheringFactions, Object.keys(out.factions || {}), where + ' faction');
      Object.keys(rule.incidents || {}).forEach(function (kind) {
        need(has(R.incidentDays, kind), where + ' incident', kind);
        const row = rule.incidents[kind];
        if (row && row.event) need(eventIds[row.event] === 1, where + ' incident event', row.event);
      });
      /* An AI court reaches the programme through a weighted profile whose
         cultures can rule one of its venues. */
      const reached = Object.keys(profiles).some(function (pid) {
        const profile = profiles[pid];
        if (!profile.programmes || !(profile.programmes[id] > 0)) return false;
        if (!rule.venueCultures || !profile.cultures) return true;
        return profile.cultures.some(function (culture) {
          return rule.venueCultures.some(function (venue) {
            return lineage(culture).indexOf(venue) >= 0 || lineage(venue).indexOf(culture) >= 0;
          });
        });
      });
      if (!reached) unweighted.push(where);
      const competitors = rule.competitors;
      if (competitors && !(competitors.places > 0 && competitors.host + competitors.invited > 0))
        unweighted.push(where + ' competitors');
    });
    Object.keys(gathering.hostingProfiles).forEach(function (id) {
      const profile = gathering.hostingProfiles[id], where = 'hosting profile ' + id;
      need(profiles[id] === profile, where + ' join', id);
      refs(D.programmes, Object.keys(profile.programmes || {}), where + ' programme');
      refs(FBDATA.cultures, profile.cultures, where + ' culture');
      refs(FBDATA.governmentForms, profile.governmentForms, where + ' government');
    });

    FBDATA['ambitions_' + region].forEach(function (row) {
      counts.ambitions++;
      need(FBDATA.historicalAmbitions.indexOf(row) >= 0, 'ambition ' + row.id + ' join', row.id);
      const terms = row.ai ? [row.ai].concat(Object.keys(row.ai.governmentForms || {}).map(function (form) {
        return row.ai.governmentForms[form];
      })) : [];
      if (!terms.length || terms.some(function (t) { return !(t.chance > 0) || !(t.cost > 0); }))
        unweighted.push('ambition ' + row.id);
    });
  });

  return {
    faults:{
      plots:FB.intriguePlotKindFaults(FBDATA.plots).concat(FB.intrigueFootholdFaults(FBDATA.intrigue)),
      gatherings:T.validateData(D, R),
      ambitions:FB.validateHistoricalAmbitions(FBDATA.historicalAmbitions),
      withheld:FB.bookmarkRuntimeDiagnostics().filter(function (row) {
        return /plots|tournament|gathering|historicalAmbitions/i.test(row.faults.join(' '));
      }),
      events:input.events.reduce(function (all, id) {
        const rows = FBDATA.events.filter(function (e) { return e.id === id; });
        return all.concat(rows.length === 1 ? FB.eventTriggerFaults(rows[0].trigger, id)
          : [id + ' appears ' + rows.length + ' times']);
      }, [])
    },
    missing:missing, unweighted:unweighted, counts:counts
  };
}

/* Runs in the page: what the started date offers from each listed row. */
function walkDate(input) {
  const s = FB.state, T = FB.tournaments, me = s.chars[s.player.charId];
  FB.game.setPaused(true);
  const courts = Object.keys(s.realms).sort().map(function (rid) {
    const realm = s.realms[rid];
    if (rid === 'player' || !realm || !realm.alive || realm.liege) return null;
    const seen = FB.realmRulerCharacterSnapshot(s, rid);
    const actor = seen && !seen.dead && (FB.materializeRealmRuler(s, rid) || s.chars[seen.id]);
    return actor && !actor.dead ? { rid:rid, id:actor.id, culture:actor.culture } : null;
  }).filter(Boolean);
  const counties = Object.keys(s.owner).filter(function (pid) {
    return !!FB.world.byId[pid] && FB.settlementsOf(s, pid).length > 0;
  }).sort();
  const era = FB.campaignEra(s), year = s.date.year;
  const out = { year:year, courts:courts.length,
    games:FB.systemEnabled(s, 'tournaments', { character:me.id }),
    plots:{}, untargeted:[], programmes:{}, ambitions:{}, kin:{}, unreached:[], broken:[] };

  /* A court of either kin reaches the rows meant for it. */
  Object.keys(input.kin).forEach(function (kind) {
    out.kin[kind] = 0;
    courts.forEach(function (court) {
      const line = [court.culture].concat(FB.cultureLineage(court.culture, s));
      if (!line.some(function (id) { return input.kin[kind].indexOf(id) >= 0; })) return;
      out.kin[kind]++;
      const weights = FB.gatheringHostingTerms(s, court.id).programmes || {};
      function hosts(id) {
        if (input.startOnly.indexOf(court.culture) < 0 && !(weights[id] > 0))
          out.unreached.push(court.rid + ' hosting ' + id);
      }
      function plots(id) {
        if (!FB.intriguePlotEligible(s, FBDATA.plots[id], court.id, court.rid))
          out.unreached.push(court.rid + ' plot ' + id);
      }
      if (kind === 'steppe') {
        hosts('east_steppe_games');
        hosts('east_kurultai');
        plots('steppe_feast_murder');
      } else {
        hosts('west_feast');
        plots('court_poisoning');
        plots('treason_framing');
        if (era !== 'high_medieval') plots('suitors_raid');
      }
    });
  });

  function regionCounties(d) {
    if (d.tier === 4) return FB.world.byId[d.region] && !FB.world.byId[d.region].wasteland ? [d.region] : [];
    if (d.tier === 5) return FB.duchyCounties(d.region);
    if (d.tier === 6) return FB.kingdomCounties(d.region);
    return FB.empireKingdoms(d.region).reduce(function (all, kid) {
      return all.concat(FB.kingdomCounties(kid));
    }, []);
  }

  input.regions.forEach(function (region) {
    out.plots[region] = Object.keys(input.plots[region]).filter(function (id) {
      const def = FBDATA.plots[id];
      const able = courts.filter(function (court) {
        return FB.intriguePlotEligible(s, def, court.id, court.rid);
      });
      if (able.length && !able.some(function (court) {
        return FB.intrigueTargetOptions(s, def, court.id, court.rid).length > 0;
      })) out.untargeted.push(id);
      return able.length > 0;
    });
    out.programmes[region] = !out.games ? [] : Object.keys(input.programmes[region]).filter(function (id) {
      return counties.some(function (pid) {
        return FB.settlementsOf(s, pid).some(function (settlement, index) {
          return T.programmeOpen(s, id, { provinceId:pid, settlement:index });
        });
      });
    });
    out.ambitions[region] = Object.keys(input.ambitions[region]).filter(function (id) {
      const d = FBDATA.historicalAmbitions.filter(function (row) { return row.id === id; })[0];
      const req = d.requirements || {};
      if (!regionCounties(d).length || (req.eras && req.eras.indexOf(era) < 0) ||
          (req.yearMax !== undefined && year > req.yearMax) || s.historicalAmbitions[id]) return false;
      /* An open row names places this world has and renders its card. */
      const site = req.holySite &&
        FBDATA.travelSites.filter(function (row) { return row.id === req.holySite; })[0];
      const landmark = req.landmark && FBDATA.buildings[req.landmark].landmark;
      [d.capital, site && site.provinceId, landmark && landmark.county].forEach(function (pid) {
        if (pid && !FB.world.byId[pid]) out.broken.push(id + ' county ' + pid);
      });
      const status = FB.historicalAmbitionStatus(s, id);
      if (!status || status.checks.some(function (check) { return !check.label; }))
        out.broken.push(id + ' card');
      return true;
    });
  });
  return out;
}

/* The listed ids a date is expected to offer. */
function offered(table, date) {
  const out = {};
  REGIONS.forEach(function (region) {
    out[region] = Object.keys(table[region]).filter(function (id) {
      return table[region][id].indexOf(date) >= 0;
    });
  });
  return out;
}

const NO_FAULTS = { plots:[], gatherings:[], ambitions:[], withheld:[], events:[] };

function expectCleanRows(result) {
  const note = JSON.stringify(result);
  expect(result.faults, note).toEqual(NO_FAULTS);
  expect(result.missing, note).toEqual([]);
  expect(result.unweighted, note).toEqual([]);
  /* At least the rows the tables below list were swept. */
  [['plots', PLOT_DATES], ['programmes', PROGRAMME_DATES], ['ambitions', AMBITION_DATES]]
    .forEach(function (pair) {
      expect(result.counts[pair[0]], note).toBeGreaterThanOrEqual(REGIONS.reduce(function (sum, region) {
        return sum + Object.keys(pair[1][region]).length;
      }, 0));
    });
}

test('every listed court life row is offered somewhere and the whole catalogue validates',
  async function ({ page }, testInfo) {
    [PLOT_DATES, PROGRAMME_DATES, AMBITION_DATES].forEach(function (table) {
      REGIONS.forEach(function (region) {
        Object.keys(table[region]).forEach(function (id) {
          expect(table[region][id].length, id).toBeGreaterThan(0);
        });
      });
    });
    await openGame(page, testInfo);
    const result = await page.evaluate(checkRows, { regions:REGIONS, events:COURT_EVENTS });
    expectCleanRows(result);
    /* The whole-catalogue checks a JSON mod meets, run with no additions. */
    expect(await page.evaluate(function () {
      return FB.mods.validate({ name:'Court life coverage sweep' });
    })).toEqual([]);
  });

DATES.forEach(function (date) {
  test('the ' + date + ' start validates the court life rows and offers its plots, ' +
    'gatherings and ambitions', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, date);
    const rows = await page.evaluate(checkRows, { regions:REGIONS, events:COURT_EVENTS });
    const result = await page.evaluate(walkDate,
      { regions:REGIONS, plots:PLOT_DATES, programmes:PROGRAMME_DATES, ambitions:AMBITION_DATES,
        kin:KIN, startOnly:START_ONLY });
    await testInfo.attach('court-life-coverage-' + date, {
      body:JSON.stringify(result, null, 2), contentType:'application/json'
    });
    const note = JSON.stringify(result);
    expectCleanRows(rows);
    expect(result.year).toBe(Number(date));
    expect(result.games, note).toBe(GAMES_OFF.indexOf(date) < 0);
    expect(result.broken, note).toEqual([]);
    REGIONS.forEach(function (region) {
      expect(result.plots[region].filter(function (id) {
        return result.untargeted.indexOf(id) < 0;
      }).length, date + ' ' + region + ' plots with a target').toBeGreaterThanOrEqual(1);
      if (result.games) {
        expect(result.programmes[region].length, date + ' ' + region + ' gatherings')
          .toBeGreaterThanOrEqual(1);
      }
      expect(result.ambitions[region].length, date + ' ' + region + ' ambitions')
        .toBeGreaterThanOrEqual(2);
    });
    expect(result.kin.steppe, date + ' steppe courts').toBeGreaterThan(0);
    if (LOMBARD_DATES.indexOf(date) >= 0)
      expect(result.kin.lombard, date + ' Lombard courts').toBeGreaterThan(0);
    expect.soft(result.unreached, date + ' courts without their rows').toEqual([]);
    expect.soft(result.plots, date + ' plots').toEqual(offered(PLOT_DATES, date));
    expect.soft(result.untargeted.slice().sort(), date + ' plots without an opening target')
      .toEqual(Object.keys(NO_OPENING_TARGET).filter(function (id) {
        return NO_OPENING_TARGET[id].indexOf(date) >= 0;
      }).sort());
    expect.soft(result.programmes, date + ' gatherings').toEqual(offered(PROGRAMME_DATES, date));
    expect.soft(result.ambitions, date + ' ambitions').toEqual(offered(AMBITION_DATES, date));
  });
});
