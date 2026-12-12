'use strict';
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/plots_east.js',
  'data/events_intrigue.js',
  'data/intrigue.js',
  'data/traits.js',
  'js/intrigue.js',
  'js/agency.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startParityGame } = require('../support/game/parity');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The ids this file's content adds, in table order. */
const PLOTS = ['byzantine_tonsure', 'palace_guard_coup', 'byzantine_blinding',
  'circus_incitement', 'steppe_feast_murder', 'boyar_conspiracy'];
const EVENTS = ['east_plot_faction_chant', 'east_plot_blind_beggar', 'east_plot_new_monk',
  'east_plot_guard_talk', 'east_plot_strange_cup', 'east_plot_night_oath'];
const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const PLOTTERS = [
  ['greek', 'chalcedonian'], ['greek', 'slavic_pagan'], ['rus', 'orthodox'],
  ['slavic', 'slavic_pagan'], ['slavic', 'catholic'], ['turkic', 'tengri'], ['frankish', 'catholic']
];

/* The windows and cultures the rows are meant to have, stated apart from them. */
function expectedPlots(culture, faith, year) {
  const out = [];
  if (culture === 'greek') {
    if (faith === 'chalcedonian') out.push('byzantine_tonsure');
    out.push('palace_guard_coup');
    if (year >= 630) out.push('byzantine_blinding');
    if (year <= 700) out.push('circus_incitement');
  }
  if (culture === 'turkic') out.push('steppe_feast_murder');
  if ((culture === 'rus' || culture === 'slavic') && faith !== 'catholic' && year >= 800) {
    out.push('boyar_conspiracy');
  }
  return out;
}

function expectedEvents(culture, faith, year) {
  const plots = expectedPlots(culture, faith, year);
  const byPlot = {
    east_plot_faction_chant:'circus_incitement', east_plot_blind_beggar:'byzantine_blinding',
    east_plot_new_monk:'byzantine_tonsure', east_plot_guard_talk:'palace_guard_coup',
    east_plot_strange_cup:'steppe_feast_murder', east_plot_night_oath:'boyar_conspiracy'
  };
  return EVENTS.filter(function (id) { return plots.indexOf(byPlot[id]) >= 0; });
}

test('the East rows and their court events validate and join the shared tables',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      return {
        staged:Object.keys(FBDATA.plots_east),
        joined:input.plots.every(function (id) { return FBDATA.plots[id] === FBDATA.plots_east[id]; }),
        faults:FB.intriguePlotKindFaults(FBDATA.plots),
        kinds:input.plots.map(function (id) {
          const kind = FB.intriguePlotKind(id);
          return [id, kind.outcome.kind, kind.weight];
        }),
        events:input.events.map(function (id) {
          const rows = FBDATA.events.filter(function (e) { return e.id === id; });
          return rows.length === 1 && rows[0].pack === 'intrigue'
            ? FB.eventTriggerFaults(rows[0].trigger, id) : ['missing ' + id];
        })
      };
    }, { plots:PLOTS, events:EVENTS });
    expect(result.staged).toEqual(PLOTS);
    expect(result.joined).toBe(true);
    expect(result.faults).toEqual([]);
    expect(result.kinds).toEqual([
      ['byzantine_tonsure', 'foothold', 58], ['palace_guard_coup', 'deposition', 56],
      ['byzantine_blinding', 'trait', 54], ['circus_incitement', 'disgrace', 52],
      ['steppe_feast_murder', 'death', 55], ['boyar_conspiracy', 'deposition', 56]
    ]);
    expect(result.events).toEqual(EVENTS.map(function () { return []; }));
  });

/* One date: synthetic plotters of each culture, the protagonist given that
   culture, and every sovereign court the date actually has. */
function walkDate(input) {
  const s = FB.state, year = s.date.year, me = s.chars[s.player.charId];
  FB.game.setPaused(true);
  FB.seedRng(20261211);
  me.traits = [];
  function mine(ids) {
    return input.plots.filter(function (id) { return ids.indexOf(id) >= 0; });
  }
  function eligible(actorId, rid) {
    return input.plots.filter(function (id) {
      return FB.intriguePlotEligible(s, FBDATA.plots[id], actorId, rid);
    });
  }
  const home = s.player.provinceId;
  const claimant = FB.makeCharacter(s, { name:'Claimant', sex:'m', culture:me.culture,
    religion:me.religion, born:year - 30, station:2, traitsN:0 });
  claimant.traits = [];
  claimant.homeProvinceId = home;
  claimant.claimId = 'probe_claim';
  const liege = FB.realmRulerCharacterSnapshot(s, FB.playerRealmId(s));

  const own = { culture:me.culture, religion:me.religion };
  const plotters = input.plotters.map(function (row) {
    const actor = FB.makeCharacter(s, { name:'Plotter', sex:'m', culture:row[0],
      religion:row[1], born:year - 30, station:2, traitsN:0 });
    me.culture = row[0];
    me.religion = row[1];
    const offered = [];
    [claimant.id, liege && liege.id].forEach(function (targetId) {
      FB.intrigueSchemesForTarget(s, targetId).forEach(function (option) { offered.push(option.id); });
    });
    const events = input.events.filter(function (id) {
      const trigger = Object.assign({}, FB.eventById(id).trigger);
      delete trigger.tierMin;
      delete trigger.isVassal;
      return FB.checkTrigger(s, trigger);
    });
    return { culture:row[0], faith:row[1], eligible:eligible(actor.id), offered:mine(offered),
      events:events };
  });
  me.culture = own.culture;
  me.religion = own.religion;

  const offering = {}, wrong = [];
  input.plots.forEach(function (id) { offering[id] = 0; });
  Object.keys(s.realms).sort().forEach(function (rid) {
    const realm = s.realms[rid];
    if (rid === 'player' || !realm || !realm.alive || realm.liege) return;
    const actor = FB.realmRulerCharacterSnapshot(s, rid);
    if (!actor) return;
    const order = mine(FB.aiPlotOrder(s, rid, actor));
    order.forEach(function (id) { offering[id]++; });
    const lineage = function (ids, id, ancestors) {
      return [id].concat(ancestors).some(function (value) { return ids.indexOf(value) >= 0; });
    };
    const due = input.plots.filter(function (id) {
      const rule = FBDATA.plots[id].eligibility;
      return lineage(rule.cultures, actor.culture, FB.cultureLineage(actor.culture, s)) &&
        (!rule.faiths || lineage(rule.faiths, actor.religion, FB.faithLineage(actor.religion, s))) &&
        (rule.yearMin === undefined || year >= rule.yearMin) &&
        (rule.yearMax === undefined || year <= rule.yearMax);
    });
    if (order.join() !== due.join()) {
      wrong.push([rid, actor.culture, actor.religion, order.join(), due.join()]);
    }
  });
  return { year:year, faults:FB.intriguePlotKindFaults(FBDATA.plots), liege:!!liege,
    plotters:plotters, offering:offering, wrong:wrong };
}

DATES.forEach(function (date) {
  test('the ' + date + ' courts are offered each East plot only in its window and culture',
    async function ({ page }, testInfo) {
      await beginBookmark(page, testInfo, date);
      const result = await page.evaluate(walkDate,
        { plots:PLOTS, events:EVENTS, plotters:PLOTTERS });
      await testInfo.attach('east-courts-' + date, {
        body:JSON.stringify(result, null, 2), contentType:'application/json'
      });
      const year = Number(date);
      expect(result.year).toBe(year);
      expect(result.faults).toEqual([]);
      expect(result.liege).toBe(true);
      expect(result.plotters).toEqual(PLOTTERS.map(function (row) {
        const plots = expectedPlots(row[0], row[1], year);
        return { culture:row[0], faith:row[1], eligible:plots, offered:plots,
          events:expectedEvents(row[0], row[1], year) };
      }));
      expect(result.wrong).toEqual([]);
      const open = [].concat(expectedPlots('greek', 'chalcedonian', year),
        expectedPlots('turkic', 'tengri', year), expectedPlots('rus', 'orthodox', year));
      const held = PLOTS.filter(function (id) { return result.offering[id] > 0; });
      expect(held, JSON.stringify(result.offering)).toEqual(PLOTS.filter(function (id) {
        return open.indexOf(id) >= 0;
      }));
    });
});

/* One AI ruler per plan takes the ordinary yearly pass with every other ruler
   on cooldown, and the scheme it starts is then resolved as a success. The
   staged ruler has no aim of their own, since a peaceable aim keeps a ruler
   from scheming at all. */
function playAiSchemes(plans) {
  const s = FB.state, intrigue = FB.ensureIntrigue(s);
  FB.game.setPaused(true);
  function ruler(rid) {
    const realm = s.realms[rid];
    return rid !== 'player' && realm && realm.alive ? FB.realmRulerCharacterSnapshot(s, rid) : null;
  }
  const sovereigns = Object.keys(s.realms).sort().filter(function (rid) {
    return ruler(rid) && !s.realms[rid].liege;
  });
  function hasVassalRuler(rid) {
    return Object.keys(s.realms).some(function (id) {
      return s.realms[id].liege === rid && !!ruler(id);
    });
  }
  const used = {};
  return plans.map(function (plan) {
    Object.keys(s.chars).forEach(function (id) {
      delete s.chars[id].claimId;
      delete s.chars[id].claimRealmId;
      delete s.chars[id].restorationRight;
    });
    const fits = sovereigns.filter(function (rid) {
      return !used[rid] && rid !== FB.playerRealmId(s) && hasVassalRuler(rid) === plan.vassals;
    });
    const rid = fits.indexOf(plan.realm) >= 0 ? plan.realm : fits[0];
    if (!rid) return { id:plan.id, missing:'court' };
    used[rid] = true;
    const actor = ruler(rid);
    actor.culture = plan.culture;
    actor.religion = plan.faith;
    actor.traits = ['deceitful'];
    delete s.agency.rulerAims[rid];
    if (plan.claimant) {
      const pid = Object.keys(s.owner).sort().filter(function (id) {
        return FB.topRealm(s, s.owner[id]) === rid;
      })[0];
      const claimant = FB.makeCharacter(s, { name:'Claimant', sex:'m', culture:plan.culture,
        religion:plan.faith, born:s.date.year - 30, station:2, traitsN:0 });
      claimant.traits = [];
      claimant.homeProvinceId = pid;
      claimant.claimRealmId = rid;
    }
    const order = FB.aiPlotOrder(s, rid, actor);
    let scheme = null;
    for (let seed = 1; seed <= 60 && !scheme; seed++) {
      FB.seedRng(seed);
      intrigue.aiSchemes.length = 0;
      intrigue.startYear = null;
      sovereigns.forEach(function (other) {
        intrigue.cooldowns[ruler(other) ? ruler(other).id : other] = s.date.year + 50;
      });
      delete intrigue.cooldowns[actor.id];
      FB.intrigueAgencyYearly(s);
      scheme = intrigue.aiSchemes.filter(function (row) { return row.actorId === actor.id; })[0] || null;
    }
    if (!scheme) return { id:plan.id, missing:'scheme', court:rid, order:order };
    const target = s.chars[scheme.context.characterId];
    target.prestige = 100;
    const targetRealm = scheme.context.realmId || null;
    const held = !!target.claimRealmId;
    intrigue.aiSchemes.length = 0;
    const success = FB.resolveIntrigueScheme(s, {
      id:scheme.schemeId, context:scheme.context, methodId:scheme.methodId,
      actorId:scheme.actorId, actorRealmId:scheme.actorRealmId,
      power:FBDATA.plots[scheme.schemeId].need, accomplice:scheme.accomplice
    }, { playerActor:false, success:true, exposed:true });
    return { id:plan.id, started:scheme.schemeId, success:success,
      dead:!!target.dead, maimed:target.traits.indexOf('maimed') >= 0,
      claimLost:held && !target.claimRealmId,
      deposed:!!targetRealm && FB.realmIdForRulerCharacter(s, target) !== targetRealm,
      prestige:target.prestige };
  });
}

function outcome(id, changed) {
  return Object.assign({ id:id, started:id, success:true, dead:false, maimed:false,
    claimLost:false, deposed:false, prestige:100 }, changed);
}

test('a seeded AI scheme of each 1066 East kind starts from the yearly pass and resolves',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '1066');
    const result = await page.evaluate(playAiSchemes, [
      { id:'byzantine_tonsure', culture:'greek', faith:'orthodox', vassals:false, claimant:true },
      { id:'byzantine_blinding', culture:'greek', faith:'orthodox', vassals:false },
      { id:'steppe_feast_murder', culture:'turkic', faith:'tengri', vassals:false },
      { id:'boyar_conspiracy', culture:'rus', faith:'orthodox', vassals:true, realm:'kiev_1066' },
      { id:'palace_guard_coup', culture:'greek', faith:'orthodox', vassals:true }
    ]);
    expect(result).toEqual([
      outcome('byzantine_tonsure', { claimLost:true }),
      outcome('byzantine_blinding', { maimed:true }),
      outcome('steppe_feast_murder', { dead:true }),
      outcome('boyar_conspiracy', { deposed:true }),
      outcome('palace_guard_coup', { deposed:true })
    ]);
  });

test('a seeded AI scheme rouses a circus faction while the factions still count',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '568');
    const result = await page.evaluate(playAiSchemes, [
      { id:'circus_incitement', culture:'greek', faith:'chalcedonian', vassals:false }
    ]);
    expect(result).toEqual([outcome('circus_incitement', { prestige:60 })]);
  });

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function fingerprint(run) {
  run.stateBytes = Buffer.byteLength(run.state, 'utf8');
  run.sha256 = sha256(run.state);
  delete run.state;
  return run;
}

/* Removes this content from the loaded page, leaving the engine and every
   other row as they are. */
function dropEast(input) {
  input.plots.forEach(function (id) { delete FBDATA.plots[id]; });
  FBDATA.events = FBDATA.events.filter(function (e) { return input.events.indexOf(e.id) < 0; });
  FB.invalidateEventIndex();
}

/* The season and year passes of the daily-phase guards, staged directly. */
function playBoundaries() {
  const G = FB.game, s = FB.state, year = s.date.year;
  G.setPaused(true);
  G.auto.all = true;
  G.auto.style = 'first';
  FB.ui.closeModal();
  return [
    { name:'season', turn:89, season:0 },
    { name:'year', turn:359, season:3 }
  ].map(function (stage) {
    s.turn = stage.turn;
    s.date = { year:year, season:stage.season, day:90 };
    const result = G.passDay();
    return { name:stage.name, result:result, turn:s.turn, date:s.date,
      state:JSON.stringify(s), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
      schemes:FB.ensureIntrigue(s).aiSchemes.map(function (row) {
        return [row.schemeId, row.actorId];
      }) };
  });
}

['867', '1066'].forEach(function (bookmark) {
  test('the ' + bookmark + ' season pass is unchanged by the East content and the year pass is recorded',
    async function ({ page }, testInfo) {
      const journey = FRESH_JOURNEYS.filter(function (row) {
        return row.id === 'fresh-' + bookmark + '-farmer';
      })[0];
      const runs = {};
      for (const name of ['with', 'without']) {
        await startParityGame(page, testInfo, journey);
        if (name === 'without') await page.evaluate(dropEast, { plots:PLOTS, events:EVENTS });
        runs[name] = (await page.evaluate(playBoundaries)).map(fingerprint);
      }
      console.log('EAST-FINGERPRINT ' + bookmark + ' ' + JSON.stringify(runs));
      expect(runs.with[0]).toEqual(runs.without[0]);
      runs.without[1].schemes.forEach(function (row) {
        expect(PLOTS).not.toContain(row[0]);
      });
    });
});

/* Three yearly AI scheme passes, each followed by four seasons, as the plot
   kind guard plays them. */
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
      started.push([row.schemeId, row.actorId, row.context.characterId || row.context.pid,
        row.methodId, !!row.accomplice, !!row.playerFacing]);
    });
    for (let q = 0; q < 4; q++) {
      s.turn += 90;
      FB.intrigueSeason(s);
    }
  }
  return { started:started, schemes:FB.ensureIntrigue(s).aiSchemes.length,
    state:JSON.stringify(s), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() };
}

test('three seeded 867 yearly passes use East plots only at East courts',
  async function ({ page }, testInfo) {
    const runs = {}, actors = {};
    for (const name of ['with', 'without']) {
      await openGame(page, testInfo);
      await startDeterministicGame(page);
      if (name === 'without') await page.evaluate(dropEast, { plots:PLOTS, events:EVENTS });
      runs[name] = fingerprint(await page.evaluate(playAiYears));
      if (name === 'with') {
        Object.assign(actors, await page.evaluate(function (rows) {
          return rows.reduce(function (out, row) {
            const c = FB.state.chars[row[1]];
            out[row[1]] = c ? c.culture : null;
            return out;
          }, {});
        }, runs.with.started));
      }
    }
    console.log('EAST-AI-YEARS ' + JSON.stringify(runs));
    runs.with.started.forEach(function (row) {
      if (PLOTS.indexOf(row[0]) < 0) return;
      expect(['greek', 'rus', 'slavic', 'turkic', 'khazar', 'magyar'],
        row.join()).toContain(actors[row[1]]);
    });
    runs.without.started.forEach(function (row) { expect(PLOTS).not.toContain(row[0]); });
  });
