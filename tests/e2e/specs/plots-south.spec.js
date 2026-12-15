'use strict';
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'data/plots_south.js',
  'data/events_intrigue.js',
  'data/intrigue.js',
  'js/intrigue.js',
  'js/justice.js',
  'js/agency.js',
  'js/events.js'
]));
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

/* The rows and events this file adds. Other regions add their own. */
const SOUTH = ['court_poison', 'guard_coup', 'household_succession', 'fidai_strike',
  'heresy_denunciation'];
const EVENTS = ['south_court_taster', 'south_guard_arrears', 'south_household_heir',
  'south_mountain_dagger', 'south_unbelief_charge'];
/* Cases that compare AI choices or seeded values load the data-systems
   default rows, with or without these rows, so later content rows elsewhere
   do not move them. */
const WITH_SOUTH = { keepSources:['plots_south'] };
const CORE = ['arabic', 'persian', 'turkic', 'berber', 'andalusi'];
const WINDOWS = {
  court_poison:{ yearMin:661, yearMax:null, muslim:true, cultures:CORE },
  guard_coup:{ yearMin:833, yearMax:null, muslim:true, cultures:CORE },
  household_succession:{ yearMin:null, yearMax:null, muslim:false,
    cultures:CORE.concat(['coptic', 'nubian', 'abyssinian']) },
  fidai_strike:{ yearMin:1096, yearMax:1273, muslim:true,
    cultures:['arabic', 'persian', 'turkic', 'syriac'] },
  heresy_denunciation:{ yearMin:779, yearMax:null, muslim:true, cultures:CORE }
};

test('the South rows validate, join Islamic homicide law and carry their court events',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (input) {
      const s = FB.state;
      const rows = {};
      input.ids.forEach(function (id) { rows[id] = FBDATA.plots[id]; });
      const kinds = {};
      input.ids.forEach(function (id) {
        const kind = FB.intriguePlotKind(id);
        kinds[id] = [kind.outcome.kind, kind.severity.failed, kind.severity.successful,
          kind.violent, kind.warning, kind.onePerTarget, kind.weight];
      });
      const profiles = [];
      input.ids.forEach(function (id) {
        rows[id].methods.forEach(function (method) {
          if (!FBDATA.intrigue.methodProfiles[method.profile]) profiles.push(id + '.' + method.id);
        });
      });
      const law = FBDATA.legalTraditions.muslim.justification.sentences;

      /* A proven court poisoning is answerable like any other killing: with
         the accused in custody, nothing bars blood money or retaliation. */
      const rid = Object.keys(s.realms).sort().filter(function (key) {
        const c = key !== 'player' && FB.realmRulerCharacterSnapshot(s, key);
        return c && !s.realms[key].liege && FB.faithLineage(c.religion, s).indexOf('muslim') >= 0;
      })[0];
      const actor = FB.realmRulerCharacterSnapshot(s, rid);
      const sentences = {};
      ['assassination', 'court_poison', 'fidai_strike', 'guard_coup'].forEach(function (id) {
        const target = FB.makeCharacter(s, { name:'Accused ' + id, sex:'m', culture:actor.culture,
          religion:actor.religion, born:s.date.year - 30, station:2, traitsN:0 });
        const offense = FB.justiceRecordOffense(s, actor.id, target.id, id, 'redhanded', true, actor.id);
        const custody = FB.captureIntrigue(s, actor.id, target.id, 'judicial', rid);
        sentences[id] = offense && custody ? ['diya', 'qisas'].map(function (sentence) {
          return FB.justicePunishmentProjection(s, actor.id, target.id, sentence, offense.id).blocker;
        }) : null;
      });

      const events = input.events.map(function (id) {
        const ev = FBDATA.events.filter(function (row) { return row.id === id; })[0];
        return ev ? [id, ev.pack, FB.eventTriggerFaults(ev.trigger, 'events.' + id + '.trigger'),
          ev.options.some(function (option) { return !option.require; })] : [id, null];
      });
      return { faults:FB.intriguePlotKindFaults(rows), kinds:kinds, profiles:profiles,
        diya:law.diya.offenseKinds.slice(), qisas:law.qisas.offenseKinds.slice(),
        sentences:sentences, events:events };
    }, { ids:SOUTH, events:EVENTS });

    expect(result.faults).toEqual([]);
    expect(result.profiles).toEqual([]);
    expect(result.kinds).toEqual({
      court_poison:['death', 3, 4, true, true, true, 55],
      guard_coup:['deposition', 3, 3, true, false, true, 35],
      household_succession:['exile', 1, 2, false, false, false, 25],
      fidai_strike:['death', 3, 4, true, true, true, 60],
      heresy_denunciation:['disgrace', 1, 2, false, false, false, 15]
    });
    ['assassination', 'court_poison', 'fidai_strike'].forEach(function (id) {
      expect(result.diya).toContain(id);
      expect(result.qisas).toContain(id);
      expect(result.sentences[id], id).toEqual([null, null]);
    });
    expect(result.sentences.guard_coup).toEqual(['regional', 'regional']);
    expect(result.events).toEqual(EVENTS.map(function (id) { return [id, 'intrigue', [], true]; }));
  });

test('each South plot and its court event open only in their years, cultures and faiths',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (input) {
      const s = FB.state, me = s.chars[s.player.charId];
      FB.game.setPaused(true);
      me.traits = [];
      s.player.gold = 500;
      const home = FB.world.byId[s.player.provinceId];
      const target = FB.makeCharacter(s, { name:'Court Rival', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 30, station:2, traitsN:0 });
      target.traits = [];
      const plotter = FB.makeCharacter(s, { name:'Probe Plotter', sex:'m', culture:'arabic',
        religion:'sunni', born:s.date.year - 30, station:2, traitsN:0 });
      function eligible(id, year, culture, faith) {
        s.date.year = year;
        plotter.culture = culture;
        plotter.religion = faith;
        return FB.intriguePlotEligible(s, FBDATA.plots[id], plotter.id);
      }
      const failures = [], cultures = input.cultures;
      input.ids.forEach(function (id) {
        const window = input.windows[id];
        const year = window.yearMin || 1100;
        function expectAt(expected, y, culture, faith) {
          if (eligible(id, y, culture, faith) !== expected) {
            failures.push([id, y, culture, faith, expected]);
          }
        }
        cultures.forEach(function (culture) {
          expectAt(window.cultures.indexOf(culture) >= 0, year, culture, 'sunni');
        });
        /* A child culture and a branch of Islam follow their parents. */
        expectAt(window.cultures.indexOf('berber') >= 0, year, 'moorish', 'sunni');
        expectAt(window.cultures.indexOf('arabic') >= 0, year, 'arabic', 'shia');
        expectAt(!window.muslim, year, 'arabic', 'catholic');
        if (window.yearMin) {
          expectAt(false, window.yearMin - 1, 'arabic', 'sunni');
          expectAt(true, window.yearMin, 'arabic', 'sunni');
        } else {
          expectAt(true, 476, 'arabic', 'pagan');
        }
        if (window.yearMax) {
          expectAt(true, window.yearMax, 'arabic', 'sunni');
          expectAt(false, window.yearMax + 1, 'arabic', 'sunni');
        } else {
          expectAt(true, 1500, 'arabic', 'sunni');
        }
      });

      /* The protagonist's own offers and starts follow the same windows. */
      s.date.year = 867;
      const context = FB.intrigueTargetOptions(s, FBDATA.plots.assassination).filter(function (row) {
        return row.characterId === target.id;
      })[0].context;
      function offered(year, culture, faith) {
        s.date.year = year;
        me.born = year - 30;
        me.culture = culture;
        me.religion = faith;
        return FB.intrigueSchemesForTarget(s, target.id).map(function (option) { return option.id; })
          .filter(function (id) { return input.ids.indexOf(id) >= 0; });
      }
      const culture = me.culture, faith = me.religion;
      const offers = {
        english:offered(1100, culture, faith),
        early:offered(700, 'arabic', 'sunni'),
        late:offered(1100, 'arabic', 'sunni')
      };
      s.date.year = 700;
      me.born = 670;
      offers.fidaiBegunEarly = FB.beginIntriguePlot(s, 'fidai_strike', context, 'careful');
      s.date.year = 1100;
      me.born = 1070;
      offers.fidaiBegun =FB.beginIntriguePlot(s, 'fidai_strike', context, 'careful');
      offers.plot = s.player.plot && s.player.plot.id;
      FB.abandonIntriguePlot(s);

      /* Court events: the same years and peoples, for a lord with children. */
      me.childrenIds = (me.childrenIds || []).concat([FB.makeCharacter(s, { name:'Probe Son',
        sex:'m', culture:'arabic', religion:'sunni', born:s.date.year - 6, station:2,
        traitsN:0 }).id]);
      s.player.tier = 4;
      function open(year, c, f) {
        s.date.year = year;
        me.culture = c;
        me.religion = f;
        me.born = year - 30;
        return input.events.filter(function (id) {
          const ev = FBDATA.events.filter(function (row) { return row.id === id; })[0];
          const trigger = Object.assign({}, ev.trigger);
          delete trigger.chance;
          return FB.checkTrigger(s, trigger);
        });
      }
      const events = {
        english:open(1100, culture, faith),
        early:open(700, 'arabic', 'sunni'),
        middle:open(900, 'persian', 'sunni'),
        late:open(1100, 'turkic', 'sunni'),
        western:open(1100, 'berber', 'sunni'),
        coptic:open(900, 'coptic', 'miaphysite')
      };
      s.player.tier = 1;
      events.commoner = open(1100, 'arabic', 'sunni');
      return { failures:failures, offers:offers, events:events };
    }, { ids:SOUTH, windows:WINDOWS, events:EVENTS,
      cultures:CORE.concat(['syriac', 'coptic', 'nubian', 'abyssinian', 'frankish', 'greek', 'english']) });

    expect(result.failures).toEqual([]);
    expect(result.offers).toEqual({
      english:[],
      early:['court_poison', 'household_succession'],
      late:['court_poison', 'household_succession', 'fidai_strike', 'heresy_denunciation'],
      fidaiBegunEarly:false, fidaiBegun:true, plot:'fidai_strike'
    });
    expect(result.events).toEqual({
      english:[],
      early:['south_court_taster', 'south_household_heir'],
      middle:['south_court_taster', 'south_guard_arrears', 'south_household_heir',
        'south_unbelief_charge'],
      late:EVENTS,
      western:['south_court_taster', 'south_guard_arrears', 'south_household_heir',
        'south_unbelief_charge'],
      coptic:['south_household_heir'],
      commoner:[]
    });
  });

test('AI courts of the South take their weighted plots and other courts do not',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await keepDataSystemDefaults(page, WITH_SOUTH);
    await startDeterministicGame(page);
    expect(await dataSystemContentRows(page, WITH_SOUTH)).toEqual([]);
    const result =await page.evaluate(function (ids) {
      const s = FB.state, year = s.date.year;
      FB.game.setPaused(true);
      FB.seedRng(8670303);
      const courts = Object.keys(s.realms).sort().map(function (rid) {
        const c = rid !== 'player' && s.realms[rid].alive && !s.realms[rid].liege &&
          FB.realmRulerCharacterSnapshot(s, rid);
        return c ? { rid:rid, actor:c } : null;
      }).filter(Boolean);
      function muslim(c) { return FB.faithLineage(c.religion, s).indexOf('muslim') >= 0; }
      function order(culture, faith, y) {
        s.date.year = y;
        const actor = courts[0].actor, keep = [actor.culture, actor.religion, actor.traits];
        actor.culture = culture;
        actor.religion = faith;
        actor.traits = [];
        const out = FB.aiPlotOrder(s, courts[0].rid, actor).filter(function (id) {
          return id === 'assassination' || ids.indexOf(id) >= 0;
        });
        actor.culture = keep[0];
        actor.religion = keep[1];
        actor.traits = keep[2];
        return out;
      }
      const orders = {
        arab:order('arabic', 'sunni', 867),
        arabLater:order('arabic', 'sunni', 1100),
        berberLater:order('berber', 'sunni', 1100),
        english:order('english', 'catholic', 1100)
      };

      /* Yearly passes with every non-Muslim ruler resting. */
      const started = [];
      for (let y = 0; y < 3; y++) {
        s.date.year = year + y;
        const intrigue = FB.ensureIntrigue(s);
        intrigue.aiSchemes.length = 0;
        courts.forEach(function (court) {
          court.actor.traits = [];
          intrigue.cooldowns[court.actor.id] = muslim(court.actor) ? 0 : year + 100;
        });
        FB.intrigueAgencyYearly(s);
        intrigue.aiSchemes.forEach(function (row) {
          const actor = s.chars[row.actorId];
          started.push({ id:row.schemeId,
            eligible:FB.intriguePlotEligible(s, FBDATA.plots.court_poison, actor.id, row.actorRealmId) });
        });
      }
      return { orders:orders, started:started };
    }, SOUTH);

    expect(result.orders).toEqual({
      arab:['court_poison', 'assassination', 'guard_coup', 'household_succession',
        'heresy_denunciation'],
      arabLater:['fidai_strike', 'court_poison', 'assassination', 'guard_coup',
        'household_succession', 'heresy_denunciation'],
      berberLater:['court_poison', 'assassination', 'guard_coup', 'household_succession',
        'heresy_denunciation'],
      english:['assassination']
    });
    const eligible = result.started.filter(function (row) { return row.eligible; });
    expect(eligible.length).toBeGreaterThan(0);
    eligible.forEach(function (row) { expect(row.id).toBe('court_poison'); });
    result.started.filter(function (row) { return !row.eligible; }).forEach(function (row) {
      expect(SOUTH).not.toContain(row.id);
    });
  });

test('a seeded AI scheme of each South kind resolves its outcome in the season pass',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (ids) {
      const s = FB.state;
      FB.game.setPaused(true);
      FB.seedRng(8670404);
      s.date.year = 1100;
      /* Certain, unnoticed attempts, so each outcome rule runs. */
      FBDATA.intrigue.schemeOdds.successMin = 1;
      FBDATA.intrigue.schemeOdds.successMax = 1;
      FBDATA.intrigue.schemeOdds.exposureMin = 0;
      FBDATA.intrigue.schemeOdds.exposureMax = 0;
      function household(id) {
        return id === s.player.charId ||
          !!(FB.isHouseholdCharacter && FB.isHouseholdCharacter(s, id));
      }
      function pick(id) {
        const def = FBDATA.plots[id];
        const realms = Object.keys(s.realms).sort();
        for (let i = 0; i < realms.length; i++) {
          const rid = realms[i], realm = s.realms[rid];
          if (rid === 'player' || !realm.alive || realm.liege) continue;
          const actor = FB.realmRulerCharacterSnapshot(s, rid);
          if (!actor || actor.dead) continue;
          const options = FB.intrigueTargetOptions(s, def, actor.id, rid).filter(function (row) {
            if (household(row.characterId)) return false;
            if (id !== 'heresy_denunciation') return true;
            const held = row.context.realmId && s.realms[row.context.realmId];
            return !!(held && held.liege);
          });
          if (options.length) return { rid:rid, actor:actor, context:options[0].context };
        }
        return null;
      }
      const out = {};
      ids.forEach(function (id) {
        const chosen = pick(id);
        if (!chosen) { out[id] = { missing:true }; return; }
        const def = FBDATA.plots[id], target = s.chars[chosen.context.characterId];
        const held = chosen.context.realmId ? s.realms[chosen.context.realmId] : null;
        if (id === 'heresy_denunciation') { held.stationPrestige = 100; held.favor = 50; }
        const intrigue = FB.ensureIntrigue(s);
        intrigue.aiSchemes.length = 0;
        intrigue.aiSchemes.push({ recordId:'ai-probe-' + id, schemeId:id, actorId:chosen.actor.id,
          actorRealmId:chosen.rid,
          actorGeneration:FB.realmRulerGeneration ? FB.realmRulerGeneration(s, chosen.rid) :
            s.realms[chosen.rid].ruler.generation,
          context:JSON.parse(JSON.stringify(chosen.context)), methodId:def.methods[0].id,
          power:def.need, startedTurn:s.turn, accomplice:null, playerFacing:false,
          warningStatus:null });
        s.turn += 90;
        FB.intrigueSeason(s);
        const home = FB.characterResidence(s, target);
        const seat = chosen.context.realmId &&
          FB.realmRulerCharacterSnapshot(s, chosen.context.realmId);
        out[id] = {
          left:FB.ensureIntrigue(s).aiSchemes.length,
          dead:!!target.dead,
          deposed:!!held && !target.dead && (!seat || seat.id !== target.id),
          exiled:!!(s.justice && s.justice.exiles && s.justice.exiles[target.id]) &&
            FB.topRealm(s, s.owner[home]) !== chosen.context.targetSovereign,
          prestige:id === 'heresy_denunciation' ? held.stationPrestige : null,
          favor:id === 'heresy_denunciation' ? held.favor : null
        };
      });
      return out;
    }, SOUTH);

    const none = { left:0, dead:false, deposed:false, exiled:false, prestige:null, favor:null };
    expect(result).toEqual({
      court_poison:Object.assign({}, none, { dead:true }),
      guard_coup:Object.assign({}, none, { deposed:true }),
      household_succession:Object.assign({}, none, { exiled:true }),
      fidai_strike:Object.assign({}, none, { dead:true }),
      heresy_denunciation:Object.assign({}, none, { prestige:40, favor:35 })
    });
  });

/* Each start date's courts whose ruler is of the South, and the South plots
   open to at least one of them with a target. */
const ALWAYS = ['household_succession'];
const DATES = {
  '451':ALWAYS, '476':ALWAYS, '493':ALWAYS, '568':ALWAYS, '634':ALWAYS,
  '711':['court_poison', 'household_succession'],
  '800':['court_poison', 'household_succession', 'heresy_denunciation'],
  '867':['court_poison', 'guard_coup', 'household_succession', 'heresy_denunciation'],
  '1066':['court_poison', 'guard_coup', 'household_succession', 'heresy_denunciation'],
  '1096':SOUTH, '1204':SOUTH, '1241':SOUTH
};

Object.keys(DATES).forEach(function (bookmark) {
  test('the ' + bookmark + ' South courts are offered exactly their period plots',
    async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'Every start date is walked on one browser target.');
      await beginBookmark(page, testInfo, bookmark);
      const result = await page.evaluate(function (input) {
        const s = FB.state, year = s.date.year;
        FB.game.setPaused(true);
        function intersects(list, lineage, own) {
          return list.indexOf(own) >= 0 || lineage.some(function (id) { return list.indexOf(id) >= 0; });
        }
        const rows = {};
        input.ids.forEach(function (id) { rows[id] = FBDATA.plots[id]; });
        const courts = [], mismatches = [], found = {}, cultures = {};
        Object.keys(s.realms).sort().forEach(function (rid) {
          const c = rid !== 'player' && s.realms[rid].alive && FB.realmRulerCharacterSnapshot(s, rid);
          if (!c) return;
          const lineage = FB.cultureLineage(c.culture, s);
          if (!intersects(input.windows.household_succession.cultures, lineage, c.culture)) return;
          const muslim = intersects(['muslim'], FB.faithLineage(c.religion, s), c.religion);
          courts.push({ rid:rid, actor:c, muslim:muslim });
          cultures[c.culture] = true;
          input.ids.forEach(function (id) {
            const window = input.windows[id];
            const expected = intersects(window.cultures, lineage, c.culture) &&
              (!window.muslim || muslim) && (!window.yearMin || year >= window.yearMin) &&
              (!window.yearMax || year <= window.yearMax);
            const actual = FB.intriguePlotEligible(s, FBDATA.plots[id], c.id, rid);
            if (actual !== expected) mismatches.push([id, rid, c.culture, c.religion, expected]);
          });
        });
        /* Independent courts first: they are the AI plotters. */
        courts.sort(function (a, b) {
          return (s.realms[a.rid].liege ? 1 : 0) - (s.realms[b.rid].liege ? 1 : 0);
        });
        input.ids.forEach(function (id) {
          let tried = 0;
          for (let i = 0; i < courts.length && !found[id]; i++) {
            if (!FB.intriguePlotEligible(s, FBDATA.plots[id], courts[i].actor.id, courts[i].rid)) continue;
            if (FB.intrigueTargetOptions(s, FBDATA.plots[id], courts[i].actor.id, courts[i].rid).length) {
              found[id] = courts[i].rid;
            }
            if (++tried >= 40) break;
          }
        });
        return { year:year, faults:FB.intriguePlotKindFaults(rows), courts:courts.length,
          muslim:courts.filter(function (court) { return court.muslim; }).length,
          cultures:Object.keys(cultures).sort(), mismatches:mismatches, found:found,
          offered:input.ids.filter(function (id) { return !!found[id]; }) };
      }, { ids:SOUTH, windows:WINDOWS });
      await testInfo.attach(bookmark + '-south-courts', {
        body:JSON.stringify(result, null, 2), contentType:'application/json'
      });
      expect(result.faults).toEqual([]);
      expect(result.mismatches).toEqual([]);
      expect(result.offered, JSON.stringify(result)).toEqual(DATES[bookmark]);
    });
});

/* The three seeded yearly AI passes of plot-kinds.spec.js, run with and
   without the South rows. Only Muslim courts change which killing they start. */
function playAiYears() {
  const s = FB.state, year = s.date.year, started = [];
  FB.game.setPaused(true);
  FB.seedRng(8670101);
  for (let y = 0; y < 3; y++) {
    s.date.year = year + y;
    const before = FB.ensureIntrigue(s).aiSchemes.map(function (row) { return row.recordId; });
    FB.intrigueAgencyYearly(s);
    FB.ensureIntrigue(s).aiSchemes.forEach(function (row) {
      if (before.indexOf(row.recordId) >= 0) return;
      const actor = s.chars[row.actorId];
      started.push({ scheme:[row.schemeId, row.actorId, row.context.characterId || row.context.pid,
        row.methodId, !!row.accomplice, !!row.playerFacing],
      muslim:FB.faithLineage(actor.religion, s).indexOf('muslim') >= 0 });
    });
    for (let q = 0; q < 4; q++) {
      s.turn += 90;
      FB.intrigueSeason(s);
    }
  }
  return { started:started, state:JSON.stringify(s), rng:FB.getRngState() >>> 0,
    uid:FB.getUidCounter() };
}

test('the seeded 867 AI years change only which killing a Muslim court starts',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served', 'The fingerprints are compared on one browser target.');
    async function run(withRows) {
      const rows = withRows ? WITH_SOUTH : undefined;
      await openGame(page, testInfo);
      await keepDataSystemDefaults(page, rows);
      await startDeterministicGame(page);
      expect(await dataSystemContentRows(page, rows)).toEqual([]);
      return page.evaluate(playAiYears);
    }
    const without = await run(false);
    const withRows = await run(true);
    function fingerprint(result) {
      return { rng:result.rng, uid:result.uid, stateBytes:Buffer.byteLength(result.state, 'utf8'),
        sha256:crypto.createHash('sha256').update(result.state).digest('hex') };
    }
    await testInfo.attach('south-ai-years', {
      body:JSON.stringify({ without:fingerprint(without), withRows:fingerprint(withRows),
        started:withRows.started }, null, 2),
      contentType:'application/json'
    });
    const changed = withRows.started.filter(function (row) { return row.scheme[0] === 'court_poison'; });
    expect(changed.length).toBeGreaterThan(0);
    changed.forEach(function (row) { expect(row.muslim).toBe(true); });
    expect(withRows.started.map(function (row) {
      const scheme = row.scheme.slice();
      if (scheme[0] === 'court_poison') scheme[0] = 'assassination';
      return scheme;
    })).toEqual(without.started.map(function (row) { return row.scheme; }));
    expect([withRows.rng, withRows.uid]).toEqual([without.rng, without.uid]);
  });

/* The seeded season and year passes plot-kinds.spec.js pins, measured with
   the South rows and with them removed. In the 1066 year pass one Muslim court
   starts court_poison in place of assassination: the same draws and ids. The
   declared 867 Wessex and York courts and 1066 royal courts moved the start
   uid and the generated kin, so the 867 year pass no longer draws a Muslim
   court scheme and keeps one state with and without the South rows. */
const PASSES = {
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
      sha256:'1c1118b88d03340e7d5f8fc1ee8dbae2e2b1352ff711dc5d6f9262e177fdc3eb',
      withRows:{ stateBytes:2862811,
        sha256:'94b9763a17411033d7ddb345d35b426dc6babf86568dc78b29c5f0e443b595a5',
        south:['court_poison'] } }
  ]
};

Object.keys(PASSES).forEach(function (bookmark) {
  [true, false].forEach(function (withRows) {
    test('seeded ' + bookmark + ' season and year passes ' + (withRows ? 'with' : 'without') +
      ' the South rows', async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'The fingerprints were measured on one browser target.');
      const journey = FRESH_JOURNEYS.filter(function (row) { return row.id === 'fresh-' + bookmark + '-farmer'; })[0];
      const rows = withRows ? WITH_SOUTH : undefined;
      await openGame(page, testInfo);
      await keepDataSystemDefaults(page, rows);
      await startPreparedParityGame(page, journey);
      expect(await dataSystemContentRows(page, rows), 'the start kept these rows').toEqual([]);
      const captures =await page.evaluate(function (input) {
        const G = FB.game, s = FB.state, year = s.date.year;
        G.setPaused(true);
        G.auto.all = true; G.auto.style = 'first';
        FB.ui.closeModal();
        return [
          { name:'season', turn:89, season:0 },
          { name:'year', turn:359, season:3 }
        ].map(function (stage) {
          s.turn = stage.turn;
          s.date = { year:year, season:stage.season, day:90 };
          G.passDay();
          const text = JSON.stringify(s);
          return { name:stage.name, state:text, rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
            south:input.ids.filter(function (id) { return text.indexOf('"' + id + '"') >= 0; }) };
        });
      }, { ids:SOUTH });
      const measured = captures.map(function (run) {
        return { name:run.name, rng:run.rng, uid:run.uid,
          stateBytes:Buffer.byteLength(run.state, 'utf8'),
          sha256:crypto.createHash('sha256').update(run.state).digest('hex'), south:run.south };
      });
      expect(measured).toEqual(PASSES[bookmark].map(function (row) {
        const expected = Object.assign({ south:[] }, row, withRows ? row.withRows : null);
        delete expected.withRows;
        return expected;
      }));
    });
  });
});
