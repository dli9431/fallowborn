'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['index.html', 'data/actions.js', 'data/action_roles.js', 'data/economy.js',
  'js/actions.js', 'js/action_conditions.js', 'js/mods.js', 'js/schema.js', 'js/station.js',
  'js/economy.js', 'js/abbeys.js', 'js/model.js', 'js/messages.js', 'js/util.js', 'js/events.js',
  'js/market.js', 'js/treasury.js', 'data/bookmarks.js', 'data/starts.js']);
dependsOnRuntime(__filename, ['tests/e2e/fixtures/authoring/focus-common-meadow.json',
  'tests/e2e/fixtures/authoring/focus-common-ferry.json']);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { openGameWithMods } = require('../support/game/stored-mod');

/* The commoner and career focuses are data records: visibility conditions,
   presentation flags and shared work operations, chosen by ordered focus
   defaults. Each case compares them with frozen copies of the former code. */

test.describe.configure({ mode:'parallel' });

const FARMER_1066 = { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' };
const COMMON = ['study', 'play', 'rest', 'pray', 'toil', 'militia', 'work_land', 'market', 'keep_house',
  'craft_work', 'trade_run', 'keep_records', 'practice_physic', 'scholarly_work', 'drill', 'stand_guard',
  'copy_books', 'serve_church'];
// Roles with their own devotion and rest in place of Keep the faith and Rest
// and mend (data/actions.js, devotion and rest by role).
const DEVOTION_ROLES = ['church_office', 'landed_ruler', 'unlanded_gentry', 'secular_clergy', 'cloistered'];
// Roles with their own daily lists in place of the common work focuses.
const OWN_LIST_ROLES = ['following_leader', 'landless_rank_holder'];
const COMMON_WORK = ['toil', 'militia', 'work_land', 'market', 'craft_work', 'trade_run', 'drill', 'stand_guard'];
// Content ids this spec adds through its imported mods.
const MOD_IDS = ['meadow_warden', 'mow_common_meadow', 'ferry_reeve', 'keep_ferry_tolls', 'ferry_landing'];

function fixture(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/focus-common-' + name + '.json'), 'utf8');
}

/* Page helpers: stage the player's age, sex, rank, trade and situation in
   place, and run a tick on a detached copy from a chosen RNG seed. */
async function installStage(page) {
  await page.evaluate(function () {
    const s = FB.state, p = s.player, c = s.chars[p.charId];
    FB.careerOf(s, c);
    const FC = window.FC = {};
    FC.stage = function (o) {
      c.born = s.date.year - o.age;
      c.sex = o.sex;
      p.tier = o.tier;
      p.profession = o.profession;
      if (o.back) p.professionBack = o.back; else delete p.professionBack;
      c.career = Object.assign({}, c.career, { profession:o.profession, rank:o.rank, chosen:true });
      if (o.afield) p.flags.polly_1 = 1; else delete p.flags.polly_1;
      if (o.gold !== undefined) p.gold = o.gold;
      FB.actionRoles.invalidate();
    };
    FC.snapshot = function () {
      FC.base = JSON.stringify(s); FC.rng = FB.getRngState(); FC.uid = FB.getUidCounter();
    };
    FC.run = function (tick, seed) {
      const copy = JSON.parse(FC.base), me = copy.chars[copy.player.charId];
      FB.setRngState(seed); FB.setUidCounter(FC.uid);
      tick(copy);
      const last = copy.log[copy.log.length - 1];
      const out = { gold:copy.player.gold, health:me.health, ste:me.skills.ste, logs:copy.log.length,
        last:last && last.msg ? last.msg.key : null, rng:FB.getRngState() >>> 0,
        service:copy.player.householdService ? copy.player.householdService.workedDays : null };
      FB.setRngState(FC.rng); FB.setUidCounter(FC.uid);
      return out;
    };
    FC.focus = function (id) { return FB.focuses.find(function (f) { return f.id === id; }); };
    FC.rate = function () {
      const rate = FBDATA.balance.focusSkillGainRate;
      return rate === undefined ? 1 : rate;
    };
    FC.focusGold = function (st) {
      const spec = FB.careerSpecialization && FB.careerSpecialization(st, st.chars[st.player.charId]);
      return Number(spec && spec.fx && spec.fx.focusGold) || 0;
    };
  });
}

test('the shipped commoner focuses are data records with their routines and ordered defaults',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (ids) {
      const byId = {};
      FBDATA.focuses.forEach(function (row) { byId[row.id] = row; });
      return {
        faults:FB.validateActionData(),
        kinds:FB.focusRoutineOperationKinds(),
        routines:{ toil:FBDATA.focusRoutines.toil, trade_run:FBDATA.focusRoutines.trade_run },
        childhood:ids.filter(function (id) { return byId[id].childhood === true; }),
        afield:ids.filter(function (id) { return (byId[id].contexts || []).indexOf('afield') >= 0; }),
        dues:ids.filter(function (id) { return byId[id].duesNote === true; }),
        open:ids.filter(function (id) { return !byId[id].visibility; }),
        devotion:{ rest:byId.rest.visibility, pray:byId.pray.visibility },
        defaults:FBDATA.focusDefaults.map(function (row) { return row.id + ':' + row.focus; })
      };
    }, COMMON);
    expect(result.faults).toEqual([]);
    expect(result.kinds).toEqual(expect.arrayContaining(['householdService', 'serfHarvest', 'stockTrading']));
    expect(result.routines).toEqual({
      toil:[{ kind:'householdService' }, { kind:'serfHarvest', balanceRange:'serfWage', policy:'toil' }],
      trade_run:[{ kind:'stockTrading', policy:'trade_run' }]
    });
    expect(result.childhood).toEqual(['study', 'play']);
    expect(result.afield).toEqual(['rest', 'pray', 'drill']);
    expect(result.dues).toEqual(['toil', 'militia', 'keep_house']);
    // Rest and devotion stay open to everyone without a role version of their own.
    expect(result.open).toEqual([]);
    const commoner = { landlessLeader:false, rolesNone:DEVOTION_ROLES };
    expect(result.devotion).toEqual({ rest:commoner, pray:commoner });
    // Leaders of a following and landless court ranks choose their own work first.
    expect(result.defaults).toEqual(['following_command:ride_columns', 'court_rank_service:serve_lord',
      'childhood_study:study', 'afield_drill:drill', 'appointed_service:toil',
      'abbey_house:serve_church', 'see_only:shepherd_diocese', 'landed_rule:govern', 'gentry_manor:manage_manor',
      'cloister_copying:copy_books', 'clergy_service:serve_church', 'levy_practice:militia',
      'records_career:keep_records', 'physic_career:practice_physic', 'scholar_career:scholarly_work',
      'bound_fieldwork:toil', 'free_fieldwork:work_land', 'craft_bench:craft_work', 'trade_ventures:trade_run',
      'gentle_arms_lady:courtly_graces', 'arms_household:keep_house', 'arms_drill:drill',
      'gentle_noble_lady:courtly_graces', 'noble_household:keep_house', 'noble_training:train_arms']);
  });

test('every commoner focus is offered and chosen by default exactly as the former code chose',
  async function ({ page }, info) {
    await startParityGame(page, info, FARMER_1066);
    await installStage(page);
    const result = await page.evaluate(function (input) {
      const ids = input.ids, s = FB.state, FC = window.FC;
      function me(st) { return st.chars[st.player.charId]; }
      function holds(st, roles) {
        const held = FB.actionRoles(st);
        return roles.some(function (id) { return held.indexOf(id) >= 0; });
      }
      /* Later role cards replaced these focuses on purpose: gentry, rulers,
         clergy and leaders keep their own devotion and rest, and leaders of
         a following and landless court ranks their own work lists. */
      function replaced(st, id) {
        if (id === 'rest' || id === 'pray') {
          return holds(st, input.devotion) || !!(FB.mobile && FB.mobile.landlessLeader(st));
        }
        return input.work.indexOf(id) >= 0 && holds(st, input.ownList);
      }
      function adult(st) { return FB.ageOf(me(st), st.date.year) >= 16; }
      function female(st) { return me(st).sex === 'f'; }
      function afield(st) { return FB.actionConditions.afield(st); }
      function workingCareer(st) {
        const career = FB.careerOf(st, me(st));
        return FB.actionConditions.careerWorking(career) ? career : null;
      }
      function qualifiedCareer(st, profession) {
        const career = workingCareer(st);
        return !!(career && career.profession === profession);
      }
      function qualifiedRole(st, role) {
        const career = workingCareer(st);
        return !!(career && FB.professionHasRole(career.profession, role));
      }
      /* The former show callbacks, kept verbatim as the reference. */
      const FORMER = {
        study:function (s) { return !adult(s); },
        play:function (s) { return !adult(s); },
        rest:adult,
        pray:adult,
        toil:function (s) {
          const service = FB.householdServiceRecord(s);
          return adult(s) && (FB.station.isSerf(s.player, s) || service && service.status === 'active');
        },
        militia:function (s) {
          return !FB.station.isGentle(s.player, s) && adult(s) &&
            !FB.professionHasRole(s.player.profession, 'cloister') && !female(s) &&
            !qualifiedRole(s, 'arms');
        },
        work_land:function (s) {
          return FB.station.isFreeholder(s.player, s) && FB.professionHasRole(s.player.profession, 'labor');
        },
        market:function (s) { return FB.station.isFreeholder(s.player, s) && adult(s); },
        keep_house:function (s) { return female(s) && adult(s) && !FB.station.isLanded(s.player, s); },
        craft_work:function (s) {
          return FB.professionHasRole(s.player.profession, 'craft') && !FB.station.isLanded(s.player, s);
        },
        trade_run:function (s) {
          return FB.professionHasRole(s.player.profession, 'trading') && !FB.station.isLanded(s.player, s);
        },
        keep_records:function (s) {
          const career = workingCareer(s);
          return !FB.station.isLanded(s.player, s) && !!career &&
            FBDATA.actionPolicies.keep_records.professions.indexOf(career.profession) >= 0;
        },
        practice_physic:function (s) {
          return !FB.station.isLanded(s.player, s) && qualifiedCareer(s, 'physician');
        },
        scholarly_work:function (s) {
          return !FB.station.isLanded(s.player, s) && qualifiedCareer(s, 'scholar');
        },
        drill:function (s) {
          return afield(s) ||
            (!FB.station.isLanded(s.player, s) && qualifiedRole(s, 'arms') && !female(s));
        },
        stand_guard:function (s) {
          return !FB.station.isLanded(s.player, s) && qualifiedRole(s, 'arms') && !female(s);
        },
        copy_books:function (s) {
          return !!(FB.abbeyOf && FB.abbeyOf(s)) || (!FB.station.isLanded(s.player, s) &&
            FB.professionHasRole(s.player.profession, ['cloister', 'clergy']));
        },
        serve_church:function (s) {
          return !!(FB.abbeyOf && FB.abbeyOf(s)) || (!FB.station.isLanded(s.player, s) &&
            FB.professionHasRole(s.player.profession, ['cloister', 'clergy']));
        }
      };
      function formerShown(st, id) {
        const childhoodFocus = id === 'study' || id === 'play';
        const whitelist = { drill:1, rest:1, pray:1 };
        return !st.player.travel && (adult(st) || childhoodFocus) && !!FORMER[id](st) &&
          (!afield(st) || !!whitelist[id]) && !replaced(st, id);
      }
      /* The former default chain, kept verbatim as the reference. */
      function formerDefault(state) {
        const p = state.player;
        let want;
        if (adult(state) && holds(state, ['following_leader'])) want = 'ride_columns';
        else if (adult(state) && holds(state, ['landless_rank_holder']) && !FB.station.isGentle(p, state)) {
          want = 'serve_lord';
        } else if (!adult(state)) want = 'study';
        else if (afield(state)) want = 'drill';
        else if (FB.householdServiceStatus(state).workReady) want = 'toil';
        else if (FB.playerAbbeyOnly && FB.playerAbbeyOnly(state)) want = 'serve_church';
        else if (FB.playerBishopricOnly && FB.playerBishopricOnly(state)) want = 'shepherd_diocese';
        else if (FB.station.isLanded(p, state)) want = 'govern';
        else if (FB.station.isGentry(p, state)) want = 'manage_manor';
        else if (FB.professionHasRole(p.profession, 'cloister')) want = 'copy_books';
        else if (FB.professionHasRole(p.profession, 'clergy')) want = 'serve_church';
        else if (FB.professionHasRole(p.profession, 'arms') && p.professionBack) want = 'militia';
        else {
          want = ({ administration:'keep_records', physician:'practice_physic',
            scholar:'scholarly_work' })[p.profession] ||
            ({ labor: FB.station.isSerf(p, state) ? 'toil' : 'work_land', craft: 'craft_work',
              trading: 'trade_run', arms: 'drill', noble: 'train_arms'
            })[FB.professionRole(p.profession)];
          if (female(state) && (want === 'drill' || want === 'train_arms')) {
            want = FB.station.isGentle(p, state) ? 'courtly_graces' : 'keep_house';
          }
        }
        const shown = FB.listFocuses(state);
        for (const f of shown) if (f.id === want) return want;
        let fallback = null;
        for (const f of shown) {
          if (!f.declarative || f.capability !== 'fallback_focus') continue;
          if (!fallback || f.fallbackScore > fallback.fallbackScore ||
              (f.fallbackScore === fallback.fallbackScore &&
                (f.order < fallback.order || (f.order === fallback.order && f.id < fallback.id)))) {
            fallback = f;
          }
        }
        if (fallback) return fallback.id;
        for (const f of shown) if (!f.declarative) return f.id;
        return null;
      }

      const professions = ['farmer', 'craftsman', 'merchant', 'civic_clerk', 'administration', 'physician',
        'scholar', 'soldier', 'monk', 'priest', 'noble'];
      const cases = [];
      [0, 1, 2].forEach(function (tier) {
        ['m', 'f'].forEach(function (sex) {
          [10, 30].forEach(function (age) {
            professions.forEach(function (profession) {
              ['journeyman', 'apprentice'].forEach(function (rank) {
                cases.push({ tier:tier, sex:sex, age:age, profession:profession, rank:rank });
              });
            });
          });
        });
      });
      cases.push({ tier:1, sex:'f', age:20, profession:'farmer', rank:'journeyman', afield:true });
      cases.push({ tier:1, sex:'m', age:20, profession:'soldier', rank:'journeyman', afield:true });
      cases.push({ tier:1, sex:'m', age:12, profession:'farmer', rank:'apprentice', afield:true });
      cases.push({ tier:0, sex:'m', age:30, profession:'soldier', rank:'journeyman', back:'farmer' });
      cases.push({ tier:1, sex:'m', age:30, profession:'soldier', rank:'apprentice', back:'farmer' });
      cases.push({ tier:1, sex:'f', age:30, profession:'soldier', rank:'journeyman', back:'farmer' });

      const records = FBDATA.focuses.filter(function (row) { return ids.indexOf(row.id) >= 0; });
      const mismatches = [], seen = {}, defaults = {};
      let pure = true;
      cases.forEach(function (o, n) {
        FC.stage(o);
        // Reading the visibility and default conditions changes nothing.
        const before = n % 48 === 0 ? JSON.stringify(s) : null;
        records.forEach(function (row) { if (row.visibility) FB.actionConditions.met(s, row.visibility); });
        FBDATA.focusDefaults.forEach(function (row) { if (row.conditions) FB.actionConditions.met(s, row.conditions); });
        if (before !== null && before !== JSON.stringify(s)) pure = false;
        const rng = FB.getRngState() >>> 0, uid = FB.getUidCounter();
        const now = {}, chosen = FB.defaultFocus(s);
        ids.forEach(function (id) { now[id] = FB.focusStatus(s, id).shown; });
        if ((FB.getRngState() >>> 0) !== rng || FB.getUidCounter() !== uid) pure = false;
        const was = formerDefault(s);
        ids.forEach(function (id) {
          const former = formerShown(s, id);
          if (former !== now[id]) mismatches.push(JSON.stringify(o) + ' ' + id + ' ' + former + ' -> ' + now[id]);
          if (now[id]) seen[id] = 1;
        });
        if (was !== chosen) mismatches.push(JSON.stringify(o) + ' default ' + was + ' -> ' + chosen);
        defaults[chosen] = 1;
      });
      return { count:cases.length, mismatches:mismatches.slice(0, 24), seen:Object.keys(seen),
        defaults:Object.keys(defaults), pure:pure };
    }, { ids:COMMON, devotion:DEVOTION_ROLES, ownList:OWN_LIST_ROLES, work:COMMON_WORK });
    expect(result.count).toBe(270);
    expect(result.mismatches).toEqual([]);
    expect(result.pure).toBe(true);
    expect(result.seen.sort()).toEqual(COMMON.slice().sort());
    expect(result.defaults).toEqual(expect.arrayContaining(['study', 'drill', 'toil', 'manage_manor',
      'copy_books', 'serve_church', 'militia', 'keep_records', 'practice_physic', 'scholarly_work',
      'work_land', 'craft_work', 'trade_run', 'keep_house']));
  });

test('toil keeps the serf harvest, injury roll, household service work and suspension guard',
  async function ({ page }, info) {
    await startParityGame(page, info, FARMER_1066);
    await installStage(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, FC = window.FC, D = 90, focus = FC.focus('toil');
      const policy = FBDATA.actionPolicies.toil, wages = FBDATA.balance.serfWage;
      /* The former toil callbacks, kept verbatim as the reference. */
      function me(st) { return st.chars[st.player.charId]; }
      function formerTick(st) {
        const service = FB.householdServiceRecord(st);
        if (service && service.status === 'active') { FB.tickHouseholdService(st); return; }
        const base = FB.rf(FBDATA.balance.serfWage[0], FBDATA.balance.serfWage[1]);
        st.player.gold += FB.serfHarvestQuote(st, base).gold / D;
        if (FB.chance(FBDATA.actionPolicies.toil.injuryChance / D)) {
          me(st).health = Math.max(0, me(st).health - FBDATA.actionPolicies.toil.injuryHealth);
          FB.news(st, FB.msg('news.action.labor_hurts', 'The labor grinds you down.', {}));
        }
      }
      function formerGain(st) {
        const service = FB.householdServiceRecord(st);
        if (service && service.status === 'active') return { gold:FBDATA.householdServiceRoles[service.roleId].wage };
        return { gold:FB.serfHarvestQuote(st).gold };
      }
      function formerCan(st) {
        const service = FB.householdServiceRecord(st);
        if (!service || service.status !== 'active') return true;
        const status = FB.householdServiceStatus(st);
        return status.record && status.record.status === 'active' && !status.workReady
          ? status.reason || FB.T('This appointment is suspended.') : true;
      }
      function seedFor(hurt) {
        for (let seed = 1; seed < 1000000; seed++) {
          FB.setRngState(seed);
          FB.rf(wages[0], wages[1]);
          if (FB.chance(policy.injuryChance / D) === hurt) return seed;
        }
        throw new Error('No seed for the injury roll');
      }
      const injury = FB.T('Each season, injury risk: {chance}%; health lost per injury: {health}.', {
        chance:Math.round((1 - Math.pow(1 - policy.injuryChance / D, D)) * 1000) / 10, health:policy.injuryHealth });
      const dues = FB.T('Choosing another daily focus does not cancel the work or payments you owe your lord.');

      // A bound labourer harvests and may be hurt.
      FC.stage({ tier:0, sex:'m', age:30, profession:'farmer', rank:'journeyman' });
      me(s).health = 5; p.focus = 'toil';
      FC.snapshot();
      const hurtSeed = seedFor(true), safeSeed = seedFor(false);
      const rng = FB.getRngState() >>> 0, uid = FB.getUidCounter();
      const serf = {
        gain:focus.gain(s), formerGain:formerGain(s),
        notes:focus.preview(s).notes, can:FB.focusStatus(s, 'toil').can,
        desc:FB.focusDescription(s, 'toil')
      };
      serf.pure = rng === (FB.getRngState() >>> 0) && uid === FB.getUidCounter();
      serf.hurt = [FC.run(focus.tick, hurtSeed), FC.run(formerTick, hurtSeed)];
      serf.safe = [FC.run(focus.tick, safeSeed), FC.run(formerTick, safeSeed)];

      // A free household in an active appointment works it alone.
      FC.stage({ tier:1, sex:'m', age:30, profession:'farmer', rank:'journeyman' });
      const offer = FB.householdServiceStatus(s, 'helper');
      const accepted = FB.acceptHouseholdService(s, 'helper',
        { employerId:offer.patron && offer.patron.id, charId:p.charId, serial:0 });
      FC.snapshot();
      const wage = FBDATA.householdServiceRoles.helper.wage;
      const service = {
        accepted:accepted, status:FB.focusStatus(s, 'toil').can, gain:focus.gain(s), formerGain:formerGain(s),
        label:FB.focusLabel(s, 'toil') === FB.householdServiceFocusLabel(s),
        desc:FB.focusDescription(s, 'toil') === FB.T(
          'Earn {money:pay} per 90 working days. Every 90 working days brings training, patron Standing and credit for one ordinary labor duty due within 180 days. Other dues remain. Rest and other focuses keep the appointment but earn no service pay or progress.',
          { pay:wage }),
        injuryNote:focus.preview(s).notes.indexOf(injury) >= 0,
        chosen:FB.defaultFocus(s),
        tick:[FC.run(focus.tick, safeSeed), FC.run(formerTick, safeSeed)]
      };

      // A changed patron suspends the appointment: the guard gives its reason.
      const employer = p.householdService.employerId;
      p.householdService.employerId = 'no_such_patron';
      const suspended = { status:FB.focusStatus(s, 'toil'), former:formerCan(s), chosen:FB.defaultFocus(s) };
      p.householdService.employerId = employer;
      return { serf:serf, service:service, injury:injury, dues:dues, wage:wage, suspended:{
        can:suspended.status.can, reason:suspended.status.reason, former:suspended.former,
        chosen:suspended.chosen } };
    });
    const serf = result.serf;
    expect(serf.gain).toEqual(serf.formerGain);
    expect(serf.notes).toContain(result.injury);
    expect(serf.can).toBe(true);
    expect(serf.desc.endsWith(' ' + result.dues)).toBe(true);
    expect(serf.pure).toBe(true);
    expect(serf.hurt[0]).toEqual(serf.hurt[1]);
    expect(serf.hurt[0].last).toBe('news.action.labor_hurts');
    expect(serf.hurt[0].health).toBe(4);
    expect(serf.safe[0]).toEqual(serf.safe[1]);
    expect(serf.safe[0].health).toBe(5);

    const service = result.service;
    expect(service.accepted).toBe(true);
    expect(service.status).toBe(true);
    expect(service.gain).toEqual({ gold:result.wage });
    expect(service.gain).toEqual(service.formerGain);
    expect(service.label).toBe(true);
    expect(service.desc).toBe(true);
    expect(service.injuryNote).toBe(false);
    expect(service.chosen).toBe('toil');
    expect(service.tick[0]).toEqual(service.tick[1]);
    expect(service.tick[0].service).toBe(1);

    expect(result.suspended.can).toBe(false);
    expect(result.suspended.reason).toBe(result.suspended.former);
    expect(typeof result.suspended.former).toBe('string');
    expect(result.suspended.chosen).toBe('work_land');
  });

test('trading keeps its expected profit, low-stock text and Stewardship training roll',
  async function ({ page }, info) {
    await startParityGame(page, info, FARMER_1066);
    await installStage(page);
    const result = await page.evaluate(function () {
      const s = FB.state, FC = window.FC, D = 90, focus = FC.focus('trade_run');
      function me(st) { return st.chars[st.player.charId]; }
      /* The former trade callbacks, kept verbatim as the reference. */
      function formerGain(st) {
        const ste = FB.skillOf(me(st), 'ste');
        const policy = FBDATA.actionPolicies.trade_run;
        const c = policy.successBase + ste * policy.skillChance;
        let g = c * (policy.profitBase + ste / policy.profitSkillDivisor) - (1 - c) * policy.loss;
        if (st.player.gold < policy.stockThreshold) g *= policy.poorStockFactor;
        return { gold:Math.max(policy.minimum, g) + FC.focusGold(st) };
      }
      function formerTick(st) {
        st.player.gold += formerGain(st).gold / D;
        if (FB.chance(FBDATA.actionPolicies.trade_run.trainingChance * FC.rate() / D)) FB.gainSkill(me(st), 'ste', 1);
      }
      function seedFor(trained) {
        for (let seed = 1; seed < 1000000; seed++) {
          FB.setRngState(seed);
          if (FB.chance(FBDATA.actionPolicies.trade_run.trainingChance * FC.rate() / D) === trained) return seed;
        }
        throw new Error('No seed for the training roll');
      }
      const out = {};
      [['poor', 1], ['stocked', 5000]].forEach(function (row) {
        FC.stage({ tier:1, sex:'m', age:30, profession:'merchant', rank:'journeyman', gold:row[1] });
        s.player.focus = 'trade_run';
        FC.snapshot();
        const trainedSeed = seedFor(true), plainSeed = seedFor(false);
        const rng = FB.getRngState() >>> 0;
        const preview = focus.preview(s);
        out[row[0]] = {
          shown:FB.focusStatus(s, 'trade_run').shown,
          gain:focus.gain(s), formerGain:formerGain(s), desc:FB.focusDescription(s, 'trade_run'),
          training:preview.training.map(function (t) { return t.skill + ':' + t.dailyChance; }),
          expectedTraining:'ste:' + FB.clamp(FBDATA.actionPolicies.trade_run.trainingChance * FC.rate() / D, 0, 1),
          pure:rng === (FB.getRngState() >>> 0),
          trained:[FC.run(focus.tick, trainedSeed), FC.run(formerTick, trainedSeed)],
          plain:[FC.run(focus.tick, plainSeed), FC.run(formerTick, plainSeed)]
        };
      });
      return out;
    });
    ['poor', 'stocked'].forEach(function (key) {
      const row = result[key];
      expect(row.shown, key).toBe(true);
      expect(row.gain, key).toEqual(row.formerGain);
      expect(row.training, key).toEqual([row.expectedTraining]);
      expect(row.pure, key).toBe(true);
      ['gold', 'ste', 'rng', 'health'].forEach(function (field) {
        expect(row.trained[0][field], key + ' trained ' + field).toEqual(row.trained[1][field]);
        expect(row.plain[0][field], key + ' plain ' + field).toEqual(row.plain[1][field]);
      });
      expect(row.plain[0].logs, key).toBe(row.plain[1].logs);
    });
    expect(result.poor.desc).toBe('Little stock, little profit — but a start.');
    expect(result.stocked.desc).toBe('Buy low here, sell high there.');
    expect(result.poor.gain.gold).toBeLessThan(result.stocked.gain.gold);
  });

test('the meadow import moves the market to its wardens and mows the meadow by default',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixture('meadow')]);
    await startPreparedParityGame(page, FARMER_1066);
    await installStage(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, FC = window.FC, D = 90, c = s.chars[p.charId];
      function read(age) {
        FC.stage({ tier:1, sex:'m', age:age, profession:'farmer', rank:'journeyman' });
        return { roles:FB.actionRoles(s), market:FB.focusStatus(s, 'market').shown,
          meadow:FB.focusStatus(s, 'mow_common_meadow').shown, land:FB.focusStatus(s, 'work_land').shown,
          chosen:FB.defaultFocus(s) };
      }
      const warden = read(45), young = read(25);
      const focus = FC.focus('mow_common_meadow');
      const gain = focus.gain(s).gold, expectedGain = FB.serfHarvestQuote(s, 6).gold;
      const rate = FC.rate();
      // A seed whose harvest is followed by an injury and no training.
      let seed = 0, harvest = 0;
      for (let n = 1; n < 1000000 && !seed; n++) {
        FB.setRngState(n);
        const base = FB.rf(4, 8);
        if (FB.chance(0.3 / D) && !FB.chance(0.2 * rate / D)) { seed = n; harvest = base; }
      }
      FB.setRngState(seed); FB.rf(4, 8); FB.chance(0.3 / D); FB.chance(0.2 * rate / D);
      const expectedRng = FB.getRngState() >>> 0;
      c.health = 5; p.focus = 'mow_common_meadow';
      FC.snapshot();
      const ran = FC.run(focus.tick, seed);
      const goldBefore = p.gold, expectedEarned = FB.serfHarvestQuote(s, harvest).gold / D;
      FC.stage({ tier:0, sex:'m', age:30, profession:'farmer', rank:'journeyman' });
      const bound = { chosen:FB.defaultFocus(s), desc:FB.focusDescription(s, 'mow_common_meadow') };
      const row = FBDATA.focusDefaults.find(function (r) { return r.id === 'free_fieldwork'; });
      return {
        warden:warden, young:young, gain:gain, expectedGain:expectedGain,
        earned:ran.gold - goldBefore, expectedEarned:expectedEarned,
        ran:{ health:ran.health, last:ran.last, rng:ran.rng }, expectedRng:expectedRng,
        bound:bound, dues:FB.T('Choosing another daily focus does not cancel the work or payments you owe your lord.'),
        table:{ index:FBDATA.focusDefaults.indexOf(row), focus:row.focus, count:FBDATA.focusDefaults.length,
          roles:FBDATA.actionRoles.map(function (r) { return r.id; }).slice(-1) }
      };
    });
    expect(result.warden).toEqual({ roles:['free_commoner', 'meadow_warden'], market:true, meadow:true,
      land:true, chosen:'mow_common_meadow' });
    expect(result.young).toEqual({ roles:['free_commoner'], market:false, meadow:true, land:true,
      chosen:'mow_common_meadow' });
    expect(result.gain).toBeCloseTo(result.expectedGain, 10);
    expect(result.earned).toBeCloseTo(result.expectedEarned, 10);
    expect(result.ran).toEqual({ health:3, last:'news.action.labor_hurts', rng:result.expectedRng });
    expect(result.bound.chosen).toBe('toil');
    expect(result.bound.desc).toBe('Cut the village hay for a share of the crop. ' + result.dues);
    // The two command and court rank defaults lead the shipped table.
    expect(result.table).toEqual({ index:16, focus:'mow_common_meadow', count:25, roles:['meadow_warden'] });
  });

test('the ferry import gives the trading focus to its reeves and builds the toll focus from stock trading',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixture('ferry')]);
    await startPreparedParityGame(page, FARMER_1066);
    await installStage(page);
    const result = await page.evaluate(function () {
      const s = FB.state, FC = window.FC, D = 90;
      const numbers = FBDATA.focusRoutines.keep_ferry_tolls[0];
      function expected(st) {
        const ste = FB.skillOf(st.chars[st.player.charId], 'ste');
        const c = numbers.successBase + ste * numbers.skillChance;
        let g = c * (numbers.profitBase + ste / numbers.profitSkillDivisor) - (1 - c) * numbers.loss;
        if (st.player.gold < numbers.stockThreshold) g *= numbers.poorStockFactor;
        return Math.max(numbers.minimum, g) + FC.focusGold(st);
      }
      function read(profession, gold) {
        FC.stage({ tier:1, sex:'m', age:30, profession:profession, rank:'journeyman', gold:gold });
        const focus = FC.focus('keep_ferry_tolls');
        return { reeve:FB.actionRoles(s).indexOf('ferry_reeve') >= 0,
          trade:FB.focusStatus(s, 'trade_run').shown, tolls:FB.focusStatus(s, 'keep_ferry_tolls').shown,
          chosen:FB.defaultFocus(s), gain:focus.gain(s).gold, expected:expected(s),
          desc:FB.focusDescription(s, 'keep_ferry_tolls'),
          training:focus.preview(s).training.map(function (t) { return t.skill + ':' + t.dailyChance; }) };
      }
      const poor = read('civic_clerk', 2), stocked = read('civic_clerk', 500), merchant = read('merchant', 500);
      return { poor:poor, stocked:stocked, merchant:merchant,
        training:'ste:' + FB.clamp(numbers.trainingChance * FC.rate() / D, 0, 1),
        last:FBDATA.focusDefaults[FBDATA.focusDefaults.length - 1] };
    });
    expect(result.poor).toMatchObject({ reeve:true, trade:true, tolls:true, chosen:'keep_ferry_tolls',
      desc:'Little stock, little profit — but a start.', training:[result.training] });
    expect(result.poor.gain).toBeCloseTo(result.poor.expected, 10);
    expect(result.stocked).toMatchObject({ reeve:true, trade:true, tolls:true, chosen:'keep_ferry_tolls',
      desc:'Collect the crossing fees and trade at the landing.' });
    expect(result.stocked.gain).toBeCloseTo(result.stocked.expected, 10);
    expect(result.stocked.gain).toBeGreaterThan(result.poor.gain);
    expect(result.merchant).toMatchObject({ reeve:false, trade:false, tolls:false });
    expect(result.merchant.chosen).not.toBe('trade_run');
    expect(result.last).toEqual({ id:'ferry_landing', focus:'keep_ferry_tolls',
      conditions:{ rolesAny:['ferry_reeve'] } });
  });

test('malformed focus records, operations and defaults are rejected before anything changes',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (input) {
      const focus = { id:'bad_focus', handler:'declarative_focus', label:'Bad focus', desc:'Never listed.',
        order:9401, contexts:['home'] };
      function routine(steps) {
        return { name:'Malformed work', focuses:[focus], focusRoutines:{ bad_focus:steps } };
      }
      function defaults(rows) { return { name:'Malformed defaults', focusDefaults:rows }; }
      function override(row) { return { name:'Malformed focus', focuses:[row] }; }
      const cases = {
        unknownKind:[routine([{ kind:'ferryMagic' }]), 'kind is unknown'],
        policyAndNumbers:[routine([{ kind:'serfHarvest', balanceRange:'serfWage', policy:'toil', injuryChance:0.1 }]),
          'cannot be set beside a policy'],
        bothRanges:[routine([{ kind:'serfHarvest', range:[1, 2], balanceRange:'serfWage', injuryChance:0.1,
          injuryHealth:1 }]), 'exactly one of range or balanceRange'],
        reversedRange:[routine([{ kind:'serfHarvest', range:[5, 2], injuryChance:0.1, injuryHealth:1 }]),
          'exactly one of range or balanceRange'],
        unknownPolicy:[routine([{ kind:'stockTrading', policy:'no_such_policy' }]), 'names no action policy'],
        missingNumber:[routine([{ kind:'stockTrading', successBase:0.5 }]), 'outside its numeric bounds'],
        injuryBounds:[routine([{ kind:'serfHarvest', range:[1, 2], injuryChance:2, injuryHealth:1 }]),
          'outside its numeric bounds'],
        serviceField:[routine([{ kind:'householdService', amount:1 }]), 'is unsupported'],
        unknownFocus:[defaults([{ id:'bad_default', focus:'no_such_focus' }]), 'names no focus'],
        badCondition:[defaults([{ id:'bad_default', focus:'rest', conditions:{ wealthMin:5 } }]),
          'wealthMin is not recognized'],
        badRole:[defaults([{ id:'bad_default', focus:'rest', conditions:{ primaryCareerRoles:['juggling'] } }]),
          'unknown id juggling'],
        badFlag:[defaults([{ id:'bad_default', focus:'rest', conditions:{ levyService:'yes' } }]), 'must be boolean'],
        extraKey:[defaults([{ id:'bad_default', focus:'rest', label:'Rest' }]), '].label'],
        badId:[defaults([{ id:'Bad-Default', focus:'rest' }]), 'lowercase'],
        duplicate:[defaults([{ id:'dup_default', focus:'rest' }, { id:'dup_default', focus:'pray' }]),
          'repeat dup_default'],
        childhood:[override({ id:'market', childhood:'yes' }), 'childhood must be boolean'],
        dues:[override({ id:'toil', duesNote:1 }), 'duesNote must be boolean'],
        contexts:[override({ id:'rest', contexts:['sea'] }), 'unique home or afield'],
        visibility:[override({ id:'market', visibility:{ wealthMin:5 } }), 'wealthMin is not recognized'],
        reason:[override({ id:'market', visibility:{ reason:'No.', ageMin:20 } }), 'reason is not recognized'],
        handler:[override({ id:'toil', tick:'serfHarvest' }), 'tick']
      };
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
      }
      const before = snapshot(), rows = {};
      Object.keys(cases).forEach(function (id) {
        const errors = FB.mods.validate(JSON.parse(JSON.stringify(cases[id][0])));
        let applied = 'accepted';
        try { FB.mods.apply(JSON.parse(JSON.stringify(cases[id][0]))); } catch (error) { applied = error.message; }
        rows[id] = { rejected:errors.length > 0, named:errors.join(' ').indexOf(cases[id][1]) >= 0,
          applyRejected:applied !== 'accepted' };
      });
      const unchanged = before === snapshot();
      const accepted = input.fixtures.map(function (text) { return FB.mods.validate(JSON.parse(text)); });
      return { rows:rows, unchanged:unchanged, accepted:accepted, stillUnchanged:before === snapshot(),
        present:input.ids.filter(function (id) {
          return FBDATA.actionRoles.some(function (row) { return row.id === id; }) ||
            FBDATA.focuses.some(function (row) { return row.id === id; }) ||
            FBDATA.focusDefaults.some(function (row) { return row.id === id; });
        }) };
    }, { fixtures:[fixture('meadow'), fixture('ferry')], ids:MOD_IDS });
    Object.keys(result.rows).forEach(function (id) {
      expect(result.rows[id], id).toEqual({ rejected:true, named:true, applyRejected:true });
    });
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.stillUnchanged).toBe(true);
    expect(result.present).toEqual([]);
  });
