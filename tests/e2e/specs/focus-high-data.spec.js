'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/actions.js', 'data/action_roles.js', 'data/map_data.js', 'data/intrigue.js',
  'js/actions.js', 'js/action_conditions.js', 'js/mods.js', 'js/i18n.js', 'js/station.js',
  'js/economy.js', 'js/technology.js', 'js/intrigue.js', 'js/wars.js', 'js/world.js', 'js/util.js'
]);
dependsOnRuntime(__filename, [
  'tests/e2e/fixtures/authoring/focus-high-marches.json',
  'tests/e2e/fixtures/authoring/focus-high-academy.json'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const OWNED = ['manage_manor', 'serve_lord', 'courtly_graces', 'train_arms', 'lead_host', 'scheming',
  'shepherd_diocese', 'administer_temporalities', 'govern', 'patronize'];

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/focus-high-' + name + '.json'), 'utf8');
}

/* Starts the shared 867 household, pauses it and installs page helpers that
   stage detached copies of the campaign. The former handler code is kept
   here verbatim as the reference. Situations a short test cannot reach (a
   commissioned command, a great holy war host, a liege at war) are stubbed
   for both sides alike and restored afterwards with the RNG and uid counter. */
async function startCampaign(page, testInfo, mods) {
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const FH = window.FH = { base:JSON.stringify(FB.state), rng:FB.getRngState(), uid:FB.getUidCounter() };
    const live = JSON.parse(FH.base);
    FH.patron = live.player.liege || Object.keys(live.realms).find(function (id) {
      return id !== 'player' && live.realms[id] && live.realms[id].alive;
    });
    FH.me = function (s) { return s.chars[s.player.charId]; };
    FH.focus = function (id) { return FB.focuses.find(function (f) { return f.id === id; }); };
    FH.copy = function (skills) {
      const s = JSON.parse(FH.base), me = FH.me(s);
      me.born = s.date.year - 30;
      Object.assign(me.skills, skills || {});
      Object.assign(s.player, { gold:50, prestige:40, piety:40 });
      return s;
    };
    FH.stage = function (situation, skills) {
      const s = FH.copy(skills);
      s.player.war = situation.war ? { led:0 } : null;
      if (situation.liegeHost) { s.player.liege = FH.patron; s.player.flags.with_liege_host = 1; }
      return s;
    };
    const real = { command:FB.activeMilitaryCommand, holy:FB.playerGreatHolyWarHostActive, atWar:FB.isRealmAtWar };
    FH.situation = function (situation) {
      FB.activeMilitaryCommand = function () { return situation.command ? { patronRealmId:situation.command } : null; };
      FB.playerGreatHolyWarHostActive = function () { return !!situation.holy; };
      FB.isRealmAtWar = function (state, rid) { return !!situation.liegeAtWar && !!rid && rid === state.player.liege; };
    };
    FH.restore = function () {
      FB.activeMilitaryCommand = real.command;
      FB.playerGreatHolyWarHostActive = real.holy;
      FB.isRealmAtWar = real.atWar;
      FB.setRngState(FH.rng); FB.setUidCounter(FH.uid);
    };
    FH.rate = function () { const rate = FBDATA.balance.focusSkillGainRate; return rate === undefined ? 1 : rate; };
    FH.seedWhere = function (accept) {
      for (let seed = 1; seed < 200000; seed++) {
        FB.setRngState(seed);
        if (accept()) { FB.setRngState(FH.rng); return seed; }
      }
      throw new Error('No seed found');
    };
    // The message keys of the latest log entries.
    FH.newsKeys = function (s) {
      return (s.log || []).slice(-4).map(function (entry) { return entry && entry.msg ? entry.msg.key : null; });
    };
    FH.queue = function (s) { return (s.eventQueue || []).map(function (item) { return item.id; }); };

    /* The former private training draw and skill gain. */
    function dch(p) { return FB.chance(p / 90); }
    function skillDch(p) { return dch(p * FH.rate()); }
    function skillUp(s, key) {
      const m = FH.me(s);
      if (!FB.gainSkill(m, key, 1)) return;
      FB.news(s, FB.msg('news.action.skill_improves', {
        forms: {
          select: 'value', param: 'skill', cases: {
            dip: '📈 Your diplomacy improves ({value}).',
            mar: '📈 Your martial improves ({value}).',
            ste: '📈 Your stewardship improves ({value}).',
            int: '📈 Your intrigue improves ({value}).',
            lea: '📈 Your learning improves ({value}).',
            other: '📈 Your skill improves ({value}).'
          }
        }
      }, { skill: key, value: FB.skillOf(m, key) }));
    }
    /* The former Lead the host tick, its policy numbers as arguments. */
    FH.formerCommand = function (s, id, policy, skill) {
      if (s.player.war) s.player.war.led = (s.player.war.led || 0) + 1;
      else if (!(FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(s))) {
        const command = FB.activeMilitaryCommand && FB.activeMilitaryCommand(s);
        const patronId = command ? command.patronRealmId : s.player.liege;
        FB.adjustStanding(s, FB.political.realmReference(patronId), policy.standing / 90, 'focus:' + id);
      }
      if (skillDch(policy.trainingChance)) skillUp(s, skill);
    };
    /* The former Advance the plot tick. */
    FH.formerPlot = function (s, policy) {
      const pl = s.player.plot;
      if (!pl) return;
      const def = FBDATA.plots[pl.id];
      if (!def) { s.player.plot = null; return; }
      if (def.hostile && FB.intrigueTickPlayerPlot) {
        FB.intrigueTickPlayerPlot(s);
        if (skillDch(policy.trainingChance)) skillUp(s, 'int');
        return;
      }
      if (def.target && !FB.plotTargetValid(s, def, pl.context)) {
        const lost = FB.plotContextLabel(s, def, pl.context);
        if (def.target === 'border_county_without_dejure') {
          FB.news(s, FB.msg('news.action.plot_target_lost',
            '🕸 The plot ends: {province} is no longer a valid target.',
            { province:lost || FB.messageParam(FB.message('fx.param.the_county', {})) }));
        } else {
          FB.news(s, FB.msg('news.action.plot_semantic_target_lost',
            '🕸 The plot ends: {target} is no longer a valid target.',
            { target:lost || FB.messageParam(FB.msg('fx.param.the_intended_target', 'the intended target', {})) }));
        }
        FB.fns.plot_end(s);
        return;
      }
      pl.power += (policy.powerBase + FB.skillOf(FH.me(s), 'int') / policy.powerSkillDivisor) / 90;
      if (skillDch(policy.trainingChance)) skillUp(s, 'int');
      if (pl.sprung) return;
      if (dch(Math.min(policy.discoveryCap, policy.discoveryBase + (pl.exposure || 0) * policy.exposureFactor))) {
        pl.sprung = 1;
        const discoveredCtx = {};
        for (const key in (pl.context || {})) discoveredCtx[key] = pl.context[key];
        discoveredCtx.plotId = pl.id;
        FB.queueEvent(s, 'plot_discovered', discoveredCtx);
        return;
      }
      if (pl.power >= def.need) {
        pl.sprung = 1;
        const resolutionCtx = {};
        for (const key in (pl.context || {})) resolutionCtx[key] = pl.context[key];
        resolutionCtx.plotId = pl.id;
        FB.queueEvent(s, def.event, resolutionCtx);
      }
    };
    /* The former preview of both focuses. */
    FH.formerPreview = function (s, kind, policy, skill) {
      const daily = FB.clamp(policy.trainingChance * FH.rate() / 90, 0, 1);
      const preview = { seasonal:[], daily:[],
        training:[{ skill:skill, dailyChance:daily, seasonChance:1 - Math.pow(1 - daily, 90) }], notes:[] };
      if (kind === 'command' && !s.player.war && !(FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(s))) {
        preview.notes.push(FB.T('Patron Standing per season: {amount}.', { amount:policy.standing }));
      }
      const plot = s.player.plot, def = kind === 'plot' && plot && FBDATA.plots[plot.id];
      if (def && !def.hostile) {
        preview.notes.push(FB.T('Plot power per season: {amount}.', { amount:policy.powerBase + FB.skillOf(FH.me(s), 'int') / policy.powerSkillDivisor }));
        const chance = Math.min(policy.discoveryCap, policy.discoveryBase + (plot.exposure || 0) * policy.exposureFactor);
        preview.notes.push(FB.T('Discovery risk per season: {chance}%.', { chance:Math.round((1 - Math.pow(1 - chance / 90, 90)) * 1000) / 10 }));
      }
      return preview;
    };
    /* The former Lead the host description. */
    FH.formerHostDesc = function (s) {
      return s.player.war ? 'Command your men in the field. (steadies the host for the next field battle)'
        : (FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(s))
          ? 'Command your host in the holy war. (+martial over time)'
        : (FB.activeMilitaryCommand && FB.activeMilitaryCommand(s))
          ? (FB.risePaths.names(s)
            ? FB.T('Lead your ruler’s contingent. A field victory may win the rank of {rank}. (+Martial, +ruler Standing)', {
              rank:FB.risePaths.names(s)[3] })
            : 'Lead your ruler’s contingent. A field victory may win a barony. (+Martial, +ruler Standing)')
        : FB.T('Serve in your {term:liege}’s host. (+{term:liege} Standing)');
    };
    /* Runs the former code and the focus tick on equal copies from each seed
       and compares the whole campaign, the RNG and the uid counter. */
    FH.parity = function (id, stage, former, seeds, measure) {
      const rows = [];
      for (const seed of seeds) {
        const a = stage(), b = stage(), errors = [];
        const before = measure ? measure(stage()) : null;
        FB.setRngState(seed); FB.setUidCounter(FH.uid);
        try { former(a); } catch (e) { errors.push('former: ' + (e && e.message || e)); }
        const rng = FB.getRngState(), uid = FB.getUidCounter();
        FB.setRngState(seed); FB.setUidCounter(FH.uid);
        try { FH.focus(id).tick(b); } catch (e) { errors.push('routine: ' + (e && e.message || e)); }
        rows.push({ seed:seed, same:JSON.stringify(a) === JSON.stringify(b),
          draws:rng === FB.getRngState() && uid === FB.getUidCounter(),
          errors:errors, before:before, after:measure ? measure(b) : null });
      }
      FB.setRngState(FH.rng); FB.setUidCounter(FH.uid);
      return rows;
    };
  });
}

test('owned focuses keep no handler show, tick or description and are offered from data as before', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo);
  const result = await page.evaluate(function (owned) {
    const FH = window.FH;
    function without(id, key) {
      return FBDATA.focuses.map(function (def) {
        if (def.id !== id) return def;
        const copy = Object.assign({}, def);
        delete copy[key];
        return copy;
      });
    }
    function routinesWithout(id) {
      const table = Object.assign({}, FBDATA.focusRoutines);
      delete table[id];
      return Object.assign({}, FBDATA, { focusRoutines:table });
    }
    // The validator names a focus incomplete only when its handler has no part of its own.
    const handlers = {};
    for (const id of owned) {
      handlers[id] = {
        show:FB.validateActionData(without(id, 'visibility'), FBDATA.deeds).indexOf('focus.' + id + ' handler is incomplete.') < 0,
        tick:FB.validateActionData(FBDATA.focuses, FBDATA.deeds, routinesWithout(id)).indexOf('focus.' + id + ' handler is incomplete.') < 0,
        desc:FB.validateActionData(without(id, 'desc'), FBDATA.deeds).indexOf('focus.' + id + ' must have a description source.') < 0
      };
    }
    const data = {
      valid:FB.validateActionData(),
      visibility:owned.filter(function (id) { return !FBDATA.focuses.find(function (d) { return d.id === id; }).visibility; }),
      kinds:['lead_host', 'scheming', 'patronize'].map(function (id) { return FBDATA.focusRoutines[id][0].kind; }),
      policies:['lead_host', 'scheming'].filter(function (id) { return Object.prototype.hasOwnProperty.call(FBDATA.actionPolicies, id); }),
      registry:['fieldCommand', 'plotProgress', 'researchPatronage'].filter(function (kind) { return FB.focusRoutineOperationKinds().indexOf(kind) >= 0; })
    };

    /* The former show functions. */
    const me = FH.me;
    function adult(s) { return FB.ageOf(me(s), s.date.year) >= 16; }
    function female(s) { return me(s).sex === 'f'; }
    function qualifiedRole(s, role) {
      const career = FB.careerOf ? FB.careerOf(s, me(s)) : null;
      return !!(FB.actionConditions.careerWorking(career) && FB.professionHasRole(career.profession, role));
    }
    function bishop(s) { return !!(FB.hasBishopric && FB.hasBishopric(s, me(s))); }
    const former = {
      manage_manor:function (s) { return FB.station.isGentry(s.player, s); },
      serve_lord:function (s) { return FB.station.isGentry(s.player, s); },
      courtly_graces:function (s) { return female(s) && adult(s) && FB.station.isGentle(s.player, s); },
      train_arms:function (s) {
        return FB.station.isGentle(s.player, s) && adult(s) && !female(s) &&
          !(!FB.station.isLanded(s.player, s) && qualifiedRole(s, 'arms'));
      },
      lead_host:function (s) {
        return !!s.player.war ||
          !!(FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(s)) ||
          !!(FB.activeMilitaryCommand && FB.activeMilitaryCommand(s)) ||
          !!(s.player.flags.with_liege_host && s.player.liege && FB.isRealmAtWar(s, s.player.liege));
      },
      scheming:function (s) { return !!s.player.plot && adult(s); },
      shepherd_diocese:bishop,
      administer_temporalities:bishop,
      govern:function (s) {
        return FB.station.isLanded(s.player, s) && !(FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(s));
      },
      patronize:function (s) { return FB.station.isLanded(s.player, s) && adult(s); }
    };

    const arms = FB.roleCareer('arms');
    const situations = [{}, { war:true }, { liegeHost:true, liegeAtWar:true }, { liegeHost:true },
      { command:FH.patron }, { holy:true }];
    const shown = {}, hidden = {}, mismatches = [], pure = [];
    let checked = 0;
    try {
      // The new visibility reads nothing it changes, and draws nothing.
      for (const situation of situations.slice(0, 3)) {
        FH.situation(situation);
        const s = FH.stage(situation);
        s.player.tier = 4;
        s.player.plot = { id:'tithe_barn', power:0, context:{} };
        delete me(s).career;
        const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
        for (const id of owned) FH.focus(id).show(s);
        pure.push(before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter());
      }
      const s = FH.copy(), c = me(s), profession = s.player.profession, liege = s.player.liege;
      for (const tier of [1, 2, 3, 4, 5]) for (const sex of ['m', 'f']) for (const age of [12, 20, 30])
      for (const career of ['none', 'noneArms', 'arms', 'apprentice']) for (const plot of [null, 'tithe_barn'])
      for (const situation of situations) {
        s.player.tier = tier;
        c.sex = sex;
        c.born = s.date.year - age;
        s.player.profession = career === 'noneArms' ? arms : profession;
        if (career === 'none' || career === 'noneArms') delete c.career;
        else c.career = { profession:arms, rank:career === 'arms' ? 'journeyman' : 'apprentice', experience:0,
          startedYear:s.date.year, guildRank:'none', guildStanding:0, chosen:true };
        s.player.plot = plot ? { id:plot, power:0, context:{} } : null;
        s.player.war = situation.war ? { led:0 } : null;
        s.player.liege = situation.liegeHost ? FH.patron : liege;
        if (situation.liegeHost) s.player.flags.with_liege_host = 1;
        else delete s.player.flags.with_liege_host;
        FH.situation(situation);
        // The data visibility is read first, before the former code fills any record.
        for (const id of owned) {
          const now = !!FH.focus(id).show(s), was = !!former[id](s);
          checked++;
          if (now !== was && mismatches.length < 20) {
            mismatches.push({ id:id, now:now, was:was, tier:tier, sex:sex, age:age, career:career, plot:plot, situation:situation });
          }
          (now ? shown : hidden)[id] = true;
        }
      }
    } finally { FH.restore(); }
    return { handlers:handlers, data:data, mismatches:mismatches, checked:checked, pure:pure,
      shown:Object.keys(shown).sort(), hidden:Object.keys(hidden).sort() };
  }, OWNED);
  for (const id of OWNED) expect(result.handlers[id], id).toEqual({ show:false, tick:false, desc:false });
  expect(result.data).toEqual({ valid:[], visibility:[], kinds:['fieldCommand', 'plotProgress', 'researchPatronage'],
    policies:[], registry:['fieldCommand', 'plotProgress', 'researchPatronage'] });
  expect(result.pure).toEqual([true, true, true]);
  expect(result.checked).toBe(5 * 2 * 3 * 4 * 2 * 6 * OWNED.length);
  expect(result.mismatches).toEqual([]);
  expect(result.shown).toEqual(['courtly_graces', 'govern', 'lead_host', 'manage_manor', 'patronize',
    'scheming', 'serve_lord', 'train_arms']);
  expect(result.hidden).toEqual(OWNED.slice().sort());
});

test('Lead the host runs its field command routine with the former draws in war, holy war, command and liege service', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo);
  const result = await page.evaluate(function () {
    const FH = window.FH, policy = { standing:4, trainingChance:0.5 };
    const ref = { kind:'realm', id:FH.patron };
    const situations = { ownWar:{ war:true }, holyWar:{ holy:true }, command:{ command:FH.patron },
      liege:{ liegeHost:true, liegeAtWar:true } };
    const trainSeed = FH.seedWhere(function () { return FB.rng() < policy.trainingChance * FH.rate() / 90; });
    const seeds = [1, 42, 1234, 99991, trainSeed];
    const out = {};
    try {
      for (const name of Object.keys(situations)) {
        const situation = situations[name];
        FH.situation(situation);
        const stage = function () { return FH.stage(situation, { mar:5 }); };
        const rows = FH.parity('lead_host', stage, function (s) { FH.formerCommand(s, 'lead_host', policy, 'mar'); }, seeds,
          function (s) { return { led:s.player.war ? s.player.war.led : null, standing:FB.standingOf(s, ref), mar:FB.skillOf(FH.me(s), 'mar') }; });
        const probe = stage(), status = FB.focusStatus(probe, 'lead_host');
        out[name] = {
          rows:rows, shown:status.shown,
          preview:JSON.stringify(status.preview) === JSON.stringify(FH.formerPreview(probe, 'command', policy, 'mar')),
          notes:status.preview.notes,
          desc:FB.focusDescription(probe, 'lead_host'), formerDesc:FH.formerHostDesc(probe)
        };
      }
    } finally { FH.restore(); }
    return out;
  });
  for (const name of Object.keys(result)) {
    const row = result[name];
    expect(row.shown, name).toBe(true);
    expect(row.preview, name).toBe(true);
    expect(row.desc, name).toBe(row.formerDesc);
    for (const run of row.rows) {
      expect(run.errors, name).toEqual([]);
      expect(run.same, name + ' ' + run.seed).toBe(true);
      expect(run.draws, name + ' ' + run.seed).toBe(true);
    }
    expect(row.rows.some(function (run) { return run.after.mar === run.before.mar + 1; }), name).toBe(true);
  }
  expect(result.ownWar.rows[0].after.led).toBe(1);
  expect(result.ownWar.rows[0].after.standing).toBe(result.ownWar.rows[0].before.standing);
  expect(result.holyWar.rows[0].after.standing).toBe(result.holyWar.rows[0].before.standing);
  for (const name of ['command', 'liege']) {
    const run = result[name].rows[0];
    expect(run.after.standing - run.before.standing, name).toBeCloseTo(4 / 90, 6);
    expect(result[name].notes, name).toEqual(['Patron Standing per season: 4.']);
  }
  expect(result.ownWar.notes).toEqual([]);
  expect(result.ownWar.desc).toBe('Command your men in the field. (steadies the host for the next field battle)');
  expect(result.holyWar.desc).toBe('Command your host in the holy war. (+martial over time)');
  expect(result.command.desc).toMatch(/^Lead your ruler’s contingent\. A field victory may win /);
  expect(result.liege.desc).toMatch(/^Serve in your .+’s host\. \(\+.+ Standing\)$/);
});

test('Advance the plot runs its plot progress routine with the former draws and outcomes', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo);
  const result = await page.evaluate(function () {
    const FH = window.FH;
    const policy = { powerBase:2, powerSkillDivisor:3, trainingChance:0.25, discoveryCap:0.3, discoveryBase:0.12, exposureFactor:0.06 };
    const train = policy.trainingChance * FH.rate() / 90, discover = (policy.discoveryBase + 2 * policy.exposureFactor) / 90;
    const trainSeed = FH.seedWhere(function () { return FB.rng() < train; });
    const discoverSeed = FH.seedWhere(function () { return FB.rng() >= train && FB.rng() < discover; });
    const seeds = [1, 42, 1234, trainSeed, discoverSeed];
    const cases = {
      progress:{ id:'tithe_barn', power:1, exposure:2, context:{} },
      resolution:{ id:'tithe_barn', power:7.99, context:{} },
      sprung:{ id:'tithe_barn', power:3, sprung:1, context:{} },
      missing:{ id:'e2e_missing_plot', power:3.6, context:{} },
      claimLost:{ id:'fabricate_claim', power:2, context:{} },
      lettersLost:{ id:'diplomatic_correspondence', power:2, context:{ realmId:'e2e_missing_realm' } },
      hostile:{ id:'assassination', power:2, context:{} },
      none:null
    };
    const out = {};
    try {
      FH.situation({});
      for (const name of Object.keys(cases)) {
        const stage = function () {
          const s = FH.copy({ int:6 });
          s.player.plot = cases[name] ? JSON.parse(JSON.stringify(cases[name])) : null;
          return s;
        };
        const rows = FH.parity('scheming', stage, function (s) { FH.formerPlot(s, policy); }, seeds, function (s) {
          const pl = s.player.plot;
          return { plot:pl ? { id:pl.id, power:pl.power, sprung:pl.sprung || 0 } : null,
            queue:FH.queue(s), news:FH.newsKeys(s), int:FB.skillOf(FH.me(s), 'int') };
        });
        const probe = stage(), focus = FH.focus('scheming');
        out[name] = {
          rows:rows,
          preview:JSON.stringify(focus.preview(probe)) === JSON.stringify(FH.formerPreview(probe, 'plot', policy, 'int')),
          notes:focus.preview(probe).notes,
          desc:FB.focusDescription(probe, 'scheming')
        };
      }
    } finally { FH.restore(); }
    return out;
  });
  for (const name of Object.keys(result)) {
    for (const run of result[name].rows) {
      expect(run.errors, name).toEqual([]);
      expect(run.same, name + ' ' + run.seed).toBe(true);
      expect(run.draws, name + ' ' + run.seed).toBe(true);
    }
    expect(result[name].preview, name).toBe(true);
  }
  const progress = result.progress.rows;
  expect(progress[0].after.plot.power).toBeCloseTo(1 + (2 + progress[0].before.int / 3) / 90, 9);
  expect(progress[3].after.int).toBe(progress[3].before.int + 1);
  expect(progress[4].after.plot.sprung).toBe(1);
  expect(progress[4].after.queue).toContain('plot_discovered');
  expect(result.resolution.rows[0].after.plot.sprung).toBe(1);
  expect(result.resolution.rows[0].after.queue).toContain('plot_tithe_barn');
  expect(result.sprung.rows[0].after.queue).toEqual(result.sprung.rows[0].before.queue);
  expect(result.missing.rows[0].after.plot).toBe(null);
  expect(result.claimLost.rows[0].after.plot).toBe(null);
  expect(result.claimLost.rows[0].after.news).toContain('news.action.plot_target_lost');
  expect(result.lettersLost.rows[0].after.plot).toBe(null);
  expect(result.lettersLost.rows[0].after.news).toContain('news.action.plot_semantic_target_lost');
  expect(result.progress.notes.length).toBe(2);
  expect(result.hostile.notes).toEqual([]);
  expect(result.progress.desc).toBe('Weaving: 1/8. Patience, whispers, ink.');
  expect(result.missing.desc).toBe('Weaving: 3/?. Patience, whispers, ink.');
  expect(result.none.desc).toBe('No plot in motion.');
});

test('Patronize scholars and Cultivate the court describe their routine values purely', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo);
  const result = await page.evaluate(function () {
    const FH = window.FH, s = FH.copy();
    s.player.tier = 4;
    FH.me(s).sex = 'f';
    const record = FB.realmTechRecord(s);
    record.active = [];
    const banked = FB.focusDescription(s, 'patronize');
    const techId = Object.keys(FBDATA.tech).find(function (id) { return record.completed.indexOf(id) < 0; });
    FB.realmTechRecord(s).active = [techId];
    const named = FB.focusDescription(s, 'patronize');
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    const court = FB.focusDescription(s, 'courtly_graces');
    const pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
    return { banked:banked, named:named, court:court, pure:pure,
      tech:FB.dataText(s, s.player.charId, 'tech', techId, FBDATA.tech[techId], 'name', {}) };
  });
  expect(result.banked).toBe('Fund learned people; their work is banked until the nation begins a technology.');
  expect(result.named).toBe('Fund learned people; their work aids the national project ' + result.tech + '.');
  expect(result.court).toMatch(/^\+2 prestige and \+4 Standing with .+ per season, with a chance to train Diplomacy\.$/);
  expect(result.court).not.toContain('{');
  expect(result.pure).toBe(true);
});

test('marcher import narrows Govern the demesne to sovereigns and adds a field command focus', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo, [fixtureText('marches')]);
  const result = await page.evaluate(function () {
    const FH = window.FH, policy = { standing:7, trainingChance:0.4 }, id = 'ride_the_marches';
    const ref = { kind:'realm', id:FH.patron };
    const trainSeed = FH.seedWhere(function () { return FB.rng() < policy.trainingChance * FH.rate() / 90; });
    const out = { def:!!FH.focus(id) && FH.focus(id).declarative === true, routine:FBDATA.focusRoutines[id],
      scheming:FBDATA.focusRoutines.scheming,
      policies:['lead_host', 'scheming'].filter(function (key) { return Object.prototype.hasOwnProperty.call(FBDATA.actionPolicies, key); }) };
    try {
      for (const name of ['ownWar', 'liege', 'peace']) {
        const situation = name === 'ownWar' ? { war:true } : name === 'liege' ? { liegeHost:true, liegeAtWar:true } : {};
        FH.situation(situation);
        const stage = function () { return FH.stage(situation, { lea:4 }); };
        const probe = stage(), status = FB.focusStatus(probe, id);
        out[name] = {
          shown:status.shown,
          desc:status.shown ? FB.focusDescription(probe, id) : null,
          preview:status.shown && JSON.stringify(status.preview) === JSON.stringify(FH.formerPreview(probe, 'command', policy, 'lea')),
          rows:status.shown ? FH.parity(id, stage, function (s) { FH.formerCommand(s, id, policy, 'lea'); }, [1, 77, trainSeed],
            function (s) { return { led:s.player.war ? s.player.war.led : null, standing:FB.standingOf(s, ref), lea:FB.skillOf(FH.me(s), 'lea') }; }) : []
        };
      }
      // The legacy scheming policy now sets the plot progress routine.
      FH.situation({});
      const plotStage = function () {
        const s = FH.copy({ int:6 });
        s.player.plot = { id:'tithe_barn', power:1, exposure:2, context:{} };
        return s;
      };
      out.plot = FH.parity('scheming', plotStage, function (s) {
        FH.formerPlot(s, { powerBase:5, powerSkillDivisor:3, trainingChance:0.25, discoveryCap:0.3, discoveryBase:0.12, exposureFactor:0.06 });
      }, [1, 42], function (s) { return { power:s.player.plot ? s.player.plot.power : null, int:FB.skillOf(FH.me(s), 'int') }; });
    } finally { FH.restore(); }

    // Govern: the live campaign becomes a landed sovereign, then a vassal.
    const s = FB.state, p = s.player;
    FH.me(s).born = s.date.year - 30;
    p.tier = 4; p.liege = null; p.provs = [p.provinceId];
    FB.foundPlayerRealm(s);
    out.sovereign = { sovereign:FB.isPlayerSovereign(s), govern:FB.focusStatus(s, 'govern').shown };
    s.realms.player.liege = FH.patron;
    out.vassal = { sovereign:FB.isPlayerSovereign(s), govern:FB.focusStatus(s, 'govern').shown,
      shipped:FB.actionConditions.met(s, { station:'isLanded', churchOfficeOnly:false }) };
    out.governVisibility = FBDATA.focuses.find(function (def) { return def.id === 'govern'; }).visibility;
    return out;
  });
  expect(result.def).toBe(true);
  expect(result.routine).toEqual([{ kind:'fieldCommand', standing:7, trainingChance:0.4, skill:'lea' }]);
  expect(result.scheming).toEqual([{ kind:'plotProgress', powerBase:5, powerSkillDivisor:3, trainingChance:0.25,
    discoveryCap:0.3, discoveryBase:0.12, exposureFactor:0.06, skill:'int' }]);
  expect(result.policies).toEqual([]);
  expect(result.governVisibility).toEqual({ station:'isLanded', churchOfficeOnly:false, sovereign:true });
  expect(result.sovereign).toEqual({ sovereign:true, govern:true });
  expect(result.vassal).toEqual({ sovereign:false, govern:false, shipped:true });
  expect(result.peace.shown).toBe(false);
  for (const name of ['ownWar', 'liege']) {
    expect(result[name].shown, name).toBe(true);
    expect(result[name].preview, name).toBe(true);
    for (const run of result[name].rows) {
      expect(run.errors, name).toEqual([]);
      expect(run.same, name + ' ' + run.seed).toBe(true);
      expect(run.draws, name + ' ' + run.seed).toBe(true);
    }
    expect(result[name].rows[2].after.lea, name).toBe(result[name].rows[2].before.lea + 1);
  }
  expect(result.ownWar.desc).toBe('Ride the border ahead of your own host. (steadies the host for the next field battle)');
  expect(result.liege.desc).toBe('Ride the border for the ruler you serve. (+patron Standing, +Learning over time)');
  expect(result.ownWar.rows[0].after.led).toBe(1);
  const liege = result.liege.rows[0];
  expect(liege.after.standing - liege.before.standing).toBeCloseTo(7 / 90, 6);
  for (const run of result.plot) {
    expect(run.errors).toEqual([]);
    expect(run.same).toBe(true);
    expect(run.draws).toBe(true);
  }
  expect(result.plot[0].after.power).toBeCloseTo(1 + (5 + result.plot[0].before.int / 3) / 90, 9);
});

test('academy import moves Patronize scholars to landed rulers of 25 and adds a research patronage focus', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo, [fixtureText('academy')]);
  const result = await page.evaluate(function () {
    const FH = window.FH, id = 'endow_academy';
    function landed(age, tier) {
      const s = FH.copy({ lea:5 });
      s.player.tier = tier;
      FH.me(s).born = s.date.year - age;
      return s;
    }
    const young = landed(20, 4), elder = landed(30, 4), commoner = landed(30, 1);
    const out = {
      patronize:{ young:FB.focusStatus(young, 'patronize').shown, elder:FB.focusStatus(elder, 'patronize').shown,
        shipped:FB.actionConditions.met(young, { ageMin:16, station:'isLanded' }),
        visibility:FBDATA.focuses.find(function (def) { return def.id === 'patronize'; }).visibility },
      academy:{ young:FB.focusStatus(young, id).shown, commoner:FB.focusStatus(commoner, id).shown },
      routine:FBDATA.focusRoutines[id],
      lead:FBDATA.focusRoutines.lead_host,
      policies:['lead_host', 'scheming'].filter(function (key) { return Object.prototype.hasOwnProperty.call(FBDATA.actionPolicies, key); })
    };
    // The research yield reads the live Learning, which traits can modify.
    out.amount = 4 + Math.min(2, FB.skillOf(FH.me(young), 'lea') / 5);
    const preview = FH.focus(id).preview(young);
    out.preview = { seasonal:preview.seasonal, notes:preview.notes, research:FB.T('Research: {amount} per season', { amount:out.amount }) };
    const record = FB.realmTechRecord(young);
    record.active = [];
    out.banked = FB.focusDescription(young, id);
    let reserve = FB.realmTechRecord(young).reserve, gold = young.player.gold;
    FH.focus(id).tick(young);
    out.bankedTick = { reserve:FB.realmTechRecord(young).reserve - reserve, gold:young.player.gold - gold };
    // A technology one day of patronage cannot complete.
    const techId = Object.keys(FBDATA.tech).find(function (tech) {
      const rec = FB.realmTechRecord(young);
      return rec.completed.indexOf(tech) < 0 && (rec.progress[tech] || 0) + 1 < FB.techCost(young, tech);
    });
    FB.realmTechRecord(young).active = [techId];
    out.named = FB.focusDescription(young, id);
    out.tech = FB.dataText(young, young.player.charId, 'tech', techId, FBDATA.tech[techId], 'name', {});
    const progress = FB.realmTechRecord(young).progress[techId] || 0;
    reserve = FB.realmTechRecord(young).reserve;
    FH.focus(id).tick(young);
    out.namedTick = { progress:(FB.realmTechRecord(young).progress[techId] || 0) - progress,
      reserve:FB.realmTechRecord(young).reserve - reserve };

    // The legacy Lead the host policy now sets the field command routine.
    const policy = { standing:9, trainingChance:0.5 }, ref = { kind:'realm', id:FH.patron };
    const situation = { liegeHost:true, liegeAtWar:true };
    try {
      FH.situation(situation);
      const stage = function () { return FH.stage(situation, { mar:5 }); };
      const probe = stage();
      out.leadPreview = JSON.stringify(FH.focus('lead_host').preview(probe)) === JSON.stringify(FH.formerPreview(probe, 'command', policy, 'mar'));
      out.leadNotes = FH.focus('lead_host').preview(probe).notes;
      out.leadRows = FH.parity('lead_host', stage, function (s) { FH.formerCommand(s, 'lead_host', policy, 'mar'); }, [1, 42],
        function (s) { return { standing:FB.standingOf(s, ref) }; });
    } finally { FH.restore(); }
    return out;
  });
  expect(result.patronize).toEqual({ young:false, elder:true, shipped:true, visibility:{ ageMin:25, station:'isLanded' } });
  expect(result.academy).toEqual({ young:true, commoner:false });
  expect(result.routine).toEqual([{ kind:'researchPatronage', base:4, terms:[{ kind:'skill', id:'lea', divisor:5, cap:2 }] },
    { kind:'resource', resource:'gold', base:-5 }]);
  expect(result.lead).toEqual([{ kind:'fieldCommand', standing:9, trainingChance:0.5, skill:'mar' }]);
  expect(result.policies).toEqual([]);
  expect(result.preview.seasonal).toEqual([{ type:'gold', amount:-5, reward:true }]);
  expect(result.preview.notes).toEqual([result.preview.research]);
  expect(result.banked).toBe('Pay masters to teach; their work is banked until the nation begins a technology. (-gold)');
  expect(result.named).toBe('Pay masters to teach; their pupils hurry ' + result.tech + ' along. (-gold, +research)');
  expect(result.amount).toBeGreaterThan(4);
  expect(result.bankedTick.reserve).toBeCloseTo(result.amount / 90, 9);
  expect(result.bankedTick.gold).toBeCloseTo(-5 / 90, 9);
  expect(result.namedTick.progress).toBeCloseTo(result.amount / 90, 9);
  expect(result.namedTick.reserve).toBe(0);
  expect(result.leadPreview).toBe(true);
  expect(result.leadNotes).toEqual(['Patron Standing per season: 9.']);
  for (const run of result.leadRows) {
    expect(run.errors).toEqual([]);
    expect(run.same).toBe(true);
    expect(run.draws).toBe(true);
  }
  expect(result.leadRows[0].after.standing - result.leadRows[0].before.standing).toBeCloseTo(9 / 90, 6);
});

test('malformed field command, plot progress, patronage, legacy policies, visibility and descriptions reject before any change', async function ({ page }, testInfo) {
  await startCampaign(page, testInfo);
  const result = await page.evaluate(function () {
    const before = JSON.stringify([FBDATA, FB.englishMessages()]), rng = FB.getRngState(), uid = FB.getUidCounter();
    const focus = { id:'e2e_command', handler:'declarative_focus', label:'Hold the ford', desc:'Keep the crossing.',
      order:9301, contexts:['home'] };
    function routine(step) { return { focuses:[focus], focusRoutines:{ e2e_command:[step] } }; }
    const command = { kind:'fieldCommand', standing:4, trainingChance:0.5, skill:'mar' };
    const plot = { kind:'plotProgress', powerBase:2, powerSkillDivisor:3, trainingChance:0.25, discoveryCap:0.3,
      discoveryBase:0.12, exposureFactor:0.06, skill:'int' };
    function forms(cases) { return { forms:{ select:'value', param:'command', cases:cases } }; }
    const faults = {
      command:FB.mods.validate(routine(command)),
      plot:FB.mods.validate(routine(plot)),
      patronage:FB.mods.validate(routine({ kind:'researchPatronage', base:2 })),
      commandSkill:FB.mods.validate(routine(Object.assign({}, command, { skill:'luck' }))),
      commandStanding:FB.mods.validate(routine(Object.assign({}, command, { standing:500 }))),
      commandField:FB.mods.validate(routine(Object.assign({}, command, { morale:1 }))),
      plotCap:FB.mods.validate(routine(Object.assign({}, plot, { discoveryBase:0.5 }))),
      plotDivisor:FB.mods.validate(routine(Object.assign({}, plot, { powerSkillDivisor:0 }))),
      patronageIncome:FB.mods.validate(routine({ kind:'researchPatronage', base:2, terms:[{ kind:'income', id:'tax', factor:0.1 }] })),
      legacyField:FB.mods.validate({ actionPolicies:{ lead_host:{ morale:3 } } }),
      legacyCap:FB.mods.validate({ actionPolicies:{ scheming:{ discoveryBase:0.5 } } }),
      legacyBoth:FB.mods.validate({ actionPolicies:{ lead_host:{ standing:6 } }, focusRoutines:{ lead_host:[command] } }),
      legacyValid:FB.mods.validate({ actionPolicies:{ lead_host:{ standing:6 }, scheming:{ powerBase:3, discoveryCap:0.4 } } }),
      visibilityField:FB.mods.validate({ focuses:[{ id:'govern', visibility:{ crowned:true } }] }),
      visibilityValid:FB.mods.validate({ focuses:[{ id:'govern', visibility:{ station:'isLanded', sovereign:true } }] }),
      descOther:FB.mods.validate({ focuses:[{ id:'lead_host', desc:forms({ ownWar:'Lead your own war.' }) }] }),
      descEmpty:FB.mods.validate({ focuses:[{ id:'lead_host', desc:forms({ ownWar:'', other:'Serve in the host.' }) }] }),
      descSelect:FB.mods.validate({ focuses:[{ id:'lead_host', desc:{ forms:{ select:'gender', param:'command', cases:{ other:'Serve.' } } } }] }),
      descValid:FB.mods.validate({ focuses:[{ id:'lead_host', desc:forms({ ownWar:'Lead your own war.', other:'Serve in the host.' }) }] })
    };
    return { faults:faults,
      pure:before === JSON.stringify([FBDATA, FB.englishMessages()]) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  });
  const f = result.faults;
  for (const key of ['command', 'plot', 'patronage', 'legacyValid', 'visibilityValid', 'descValid']) expect(f[key], key).toEqual([]);
  expect(f.commandSkill.join(' ')).toContain('focusRoutines.e2e_command[0].skill names an unknown skill.');
  expect(f.commandStanding.join(' ')).toContain('focusRoutines.e2e_command[0].standing is outside its numeric bounds.');
  expect(f.commandField.join(' ')).toContain('focusRoutines.e2e_command[0].morale is unsupported.');
  expect(f.plotCap.join(' ')).toContain('focusRoutines.e2e_command[0].discoveryBase exceeds its cap.');
  expect(f.plotDivisor.join(' ')).toContain('focusRoutines.e2e_command[0].powerSkillDivisor is outside its numeric bounds.');
  expect(f.patronageIncome.join(' ')).toContain('focusRoutines.e2e_command[0] names an unsupported income source.');
  expect(f.legacyField.join(' ')).toContain('actionPolicies.lead_host.morale is unsupported.');
  expect(f.legacyCap.join(' ')).toContain('focusRoutines.scheming[0].discoveryBase exceeds its cap.');
  expect(f.legacyBoth.join(' ')).toContain('cannot be set together with focusRoutines.lead_host; set the routine.');
  expect(f.visibilityField.join(' ')).toContain('focus.govern.visibility.crowned is not recognized.');
  for (const key of ['descOther', 'descEmpty', 'descSelect']) {
    expect(f[key].join(' '), key).toContain('focus.lead_host description must be a non-empty string or a forms selector.');
  }
  expect(result.pure).toBe(true);
});
