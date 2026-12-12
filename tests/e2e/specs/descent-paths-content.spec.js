'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/descent_paths.js',
  'data/events_common.js',
  'data/events_war.js',
  'data/intrigue.js',
  'data/cultures.js',
  'data/political_institutions.js',
  'data/mobile_confederations.js',
  'js/authority.js',
  'js/justice.js',
  'js/station.js',
  'js/world.js',
  'js/economy.js',
  'js/events.js',
  'js/wars.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Descent paths by legal tradition and government (docs/designs/descent.md,
   Descent paths): every tradition and government form in every start's data
   resolves its path for each step or keeps the default on purpose, and
   seeded player cases take their tradition's fall. */

const STEPS = ['lapse', 'submission', 'attainder', 'distraint', 'devastation', 'land_loss'];

/* The traditions with rows, by the steps they change. */
const TRADITION_PATHS = {
  muslim:{ attainder:'rd11_muslim_attainder', distraint:'rd11_muslim_distraint' },
  byzantine:{ lapse:'rd11_byzantine_lapse', land_loss:'rd11_byzantine_land_loss' },
  late_roman:{ attainder:'rd11_late_roman_attainder', distraint:'rd11_late_roman_distraint' }
};
/* Customary law changes the fall of Norse and Slavic houses only. */
const CUSTOM_PATHS = { submission:'rd11_custom_submission', attainder:'rd11_custom_attainder' };
const CUSTOM_CULTURES = ['norse', 'slavic', 'rus'];
/* Traditions that keep every default on purpose (customary is above: it
   keeps them too outside the Norse and Slavic cultures). */
const DEFAULT_TRADITIONS = ['latin', 'gothic_custom', 'vandal_custom', 'mauro_roman', 'euric_code_476',
  'basque_custom_476', 'burgundian_custom', 'suevic_custom', 'frankish_custom', 'armorican_custom',
  'alamannic_custom', 'british_custom_476', 'saxon_custom_476', 'sasanian_custom_476', 'sasanian_civil_634'];

/* The government forms with rows, by the steps they change. */
const FORM_PATHS = {
  mobile_confederation:{ submission:'rd11_mobile_submission' },
  hosted_following:{ submission:'rd11_mobile_submission' },
  expedition_command:{ submission:'rd11_mobile_submission' },
  roman_civic:{ distraint:'rd11_roman_civic_distraint' }
};
const DEFAULT_FORMS = ['elective_monarchy', 'lineage_kingship', 'administrative_monarchy', 'territorial',
  'regnum', 'federate_polity', 'assembly_polity', 'aristocratic_monarchy', 'city_republic',
  'ecclesiastical_principality', 'medinan_selection_634', 'medinan_selection_pf_634'];

/* Steppe houses, by the law they follow; Latin law keeps homage. */
const STEPPE_CULTURES = ['turkic', 'magyar', 'khazar'];
const STEPPE_PATHS = {
  customary:{ submission:'rd11_steppe_clientage' },
  muslim:{ submission:'rd11_steppe_tribute', attainder:'rd11_muslim_attainder',
    distraint:'rd11_muslim_distraint' },
  latin:{}
};

const EVENTS = ['rd11_confiscation', 'rd11_tax_farm_revoked', 'rd11_cloister_deposition', 'rd11_byzantine_exile',
  'rd11_proscription', 'rd11_colonate_sentence', 'rd11_outlawry', 'rd11_clientage_offer',
  'rd11_steppe_tribute_offer', 'rd11_wergild_offer'];

/* Each step's row id, the default where the listed paths name none. */
function expected(paths) {
  const out = {};
  STEPS.forEach(function (step) { out[step] = paths[step] || 'default_' + step; });
  return out;
}

/* Runs in the page: activates one third of the start worlds in turn and
   resolves every tradition and government form in each through
   FB.descentPathFor, naming the person's facts directly. */
function resolveWorlds(input) {
  const ids = Object.keys(FBDATA.bookmarks).sort().filter(function (id, i) {
    return i % input.groups === input.group;
  });
  function activate(id) {
    return new Promise(function (resolve, reject) {
      FB.activateBookmark(id, null, function (error) { if (error) reject(error); else resolve(); });
    });
  }
  function resolve(formId, legalId, culture) {
    const context = FB.station.context, justice = FB.justiceTradition;
    const state = { chars:{ probe:{ id:'probe', culture:culture } } };
    FB.station.context = function () { return { formId:formId, era:null }; };
    FB.justiceTradition = function () { return { id:legalId }; };
    try {
      const out = {};
      input.steps.forEach(function (step) { out[step] = FB.descentPathFor(state, step, 'probe').id; });
      return out;
    } finally {
      FB.station.context = context;
      FB.justiceTradition = justice;
    }
  }
  function world(id) {
    const out = { id:id, faults:FB.descent.catalogFaults(FBDATA), traditions:{}, forms:{}, custom:{}, steppe:{},
      missingEvents:input.events.filter(function (eventId) {
        return !FBDATA.events.some(function (ev) { return ev.id === eventId; });
      }) };
    Object.keys(FBDATA.legalTraditions).forEach(function (legalId) {
      out.traditions[legalId] = resolve('territorial', legalId, 'frankish');
    });
    Object.keys(FBDATA.governmentForms).forEach(function (formId) {
      out.forms[formId] = resolve(formId, 'latin', 'frankish');
    });
    input.customCultures.forEach(function (culture) {
      out.custom[culture] = resolve('regnum', 'customary', culture);
    });
    input.steppeCultures.forEach(function (culture) {
      out.steppe[culture] = {};
      input.steppeLaws.forEach(function (legalId) {
        out.steppe[culture][legalId] = resolve('regnum', legalId, culture);
      });
    });
    return out;
  }
  const results = [];
  return ids.reduce(function (chain, id) {
    return chain.then(function () { return activate(id); }).then(function () { results.push(world(id)); });
  }, Promise.resolve()).then(function () { return results; });
}

const GROUPS = 3;
for (let group = 0; group < GROUPS; group++) {
  test('every tradition and government form resolves or keeps the default on purpose, start group ' + (group + 1),
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      const worlds = await page.evaluate(resolveWorlds, { group:group, groups:GROUPS, steps:STEPS, events:EVENTS,
        customCultures:CUSTOM_CULTURES, steppeCultures:STEPPE_CULTURES, steppeLaws:Object.keys(STEPPE_PATHS) });
      expect(worlds.length).toBeGreaterThan(0);
      for (const world of worlds) {
        expect(world.faults, world.id).toEqual([]);
        expect(world.missingEvents, world.id).toEqual([]);
        const traditions = Object.keys(world.traditions), forms = Object.keys(world.forms);
        expect(traditions, world.id).toEqual(expect.arrayContaining(['muslim', 'byzantine', 'late_roman', 'customary']));
        expect(forms, world.id).toEqual(expect.arrayContaining(Object.keys(FORM_PATHS)));
        for (const id of traditions) {
          const listed = id === 'customary' || DEFAULT_TRADITIONS.indexOf(id) >= 0 || !!TRADITION_PATHS[id];
          expect(listed, world.id + ': legal tradition ' + id + ' has a path or is a listed fallback').toBe(true);
          expect(world.traditions[id], world.id + ' ' + id).toEqual(expected(TRADITION_PATHS[id] || {}));
        }
        for (const id of forms) {
          expect(!!FORM_PATHS[id] || DEFAULT_FORMS.indexOf(id) >= 0,
            world.id + ': government form ' + id + ' has a path or is a listed fallback').toBe(true);
          expect(world.forms[id], world.id + ' ' + id).toEqual(expected(FORM_PATHS[id] || {}));
        }
        for (const culture of CUSTOM_CULTURES) {
          expect(world.custom[culture], world.id + ' customary ' + culture).toEqual(expected(CUSTOM_PATHS));
        }
        for (const culture of STEPPE_CULTURES) {
          for (const law of Object.keys(STEPPE_PATHS)) {
            expect(world.steppe[culture][law], world.id + ' steppe ' + culture + ' ' + law)
              .toEqual(expected(STEPPE_PATHS[law]));
          }
        }
      }
    });
}

/* Page helpers, as window.__rd11: a reset count at home with a chosen faith,
   culture and government, stub realms and queue reads. */
async function installHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.observe = false;
    window.__rd11 = {
      person:function (s, religion, culture) {
        const me = s.chars[s.player.charId];
        me.religion = religion;
        me.culture = culture;
      },
      govern:function (s, rid, record) {
        s.authority.governments[rid] = Object.assign({ sinceTurn:s.turn }, record);
        FB.governments.invalidate();
      },
      reset:function (s) {
        const p = s.player, me = s.chars[p.charId], homeId = p.provinceId;
        p.dead = false;
        p.tier = 4;
        p.liege = null;
        p.provs = [homeId];
        p.travel = null;
        p.war = null;
        p.greatHolyWar = null;
        p.gold = 100;
        p.prestige = 100;
        p.flags = {};
        p.holdings = [];
        p.landPlots = [];
        delete p.riseHerds;
        delete me.bishopric;
        delete me.restorationRight;
        delete p.titleLapse;
        FB.setCountySupport(s, homeId, 30);
        s.greatHolyWar = null;
        s.armies = [];
        s.eventQueue = [];
        for (const rid in s.realms) if (s.realms[rid]) s.realms[rid].war = null;
        s.owner[homeId] = 'player';
        s.holder[homeId] = 'player';
        s.dev[homeId] = 8;
        FB.foundPlayerRealm(s);
        s.realms.player.rank = 1;
        s.realms.player.liege = null;
        s.realms.player.capital = homeId;
        FB.invalidateRealmCache();
        return homeId;
      },
      realm:function (s, id, name, rank, capital) {
        const me = s.chars[s.player.charId];
        s.realms[id] = { id:id, name:name, color:'#7a3f35', capital:capital, aggression:0, rank:rank,
          liege:null, alive:true, favor:0, religion:me.religion,
          ruler:{ name:name + ' Ruler', sex:'m', culture:me.culture, age:40, mar:7, trait:'ambitious', generation:1 } };
      },
      /* A much stronger king presses a defensive war home. */
      pressedWar:function (s, homeId) {
        window.__rd11.realm(s, 'rd11_great_king', 'Great Kingdom', 3, homeId);
        const settled = FB.world.provs.filter(function (province) {
          return !province.wasteland && province.id !== homeId;
        });
        for (let i = 0; i < 6; i++) {
          s.owner[settled[i].id] = 'rd11_great_king';
          s.holder[settled[i].id] = 'rd11_great_king';
          s.dev[settled[i].id] = 12;
        }
        FB.invalidateRealmCache();
        FB.registerOrdinaryWar(s, 'player', { enemy:'rd11_great_king', target:null, wins:0, losses:0, seasons:2,
          defending:true, casus:{ type:'conquest' }, enemySiege:2 });
      },
      vassal:function (s, homeId) {
        window.__rd11.realm(s, 'rd11_liege', 'High Duchy', 2, homeId);
        s.player.liege = 'rd11_liege';
        s.owner[homeId] = 'rd11_liege';
        s.realms.player.liege = 'rd11_liege';
        FB.invalidateRealmCache();
      },
      loan:function (s, id, face) {
        FB.ensureEconomy(s).loans.push({ id:id, kind:'merchant', defaultKind:'revenue', status:'default',
          face:face, dueTurn:s.turn, defaultTurn:s.turn - 100, arrears:1 });
      },
      defaults:function (s) {
        return FB.financeActiveLoans(s).filter(function (loan) { return loan.status === 'default'; }).length;
      },
      ids:function (s) {
        return (s.eventQueue || []).map(function (item) { return item.id; });
      },
      law:function (s) { return FB.justiceTradition(s, s.player.charId).id; }
    };
  });
}

async function startCases(page, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  await installHelpers(page);
}

test('an Islamic court confiscates on attainder and takes back the farm for debt', async function ({ page }, testInfo) {
  await startCases(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, H = window.__rd11, out = {};
    H.person(s, 'sunni', 'arabic');

    // A defaulted debt: the farm goes back whole in place of bailiffs and bondage.
    const rid = FB.station.rulerRealm(s);
    H.govern(s, rid, { formId:'regnum' });
    out.distraintLaw = H.law(s);
    out.distraintPath = FB.descentPathFor(s, 'distraint', p.charId).id;
    p.tier = 1;
    p.travel = null;
    p.flags = { debt_distraint:1 };
    p.gold = 101;
    p.holdings = ['hearth_garden', 'pack_mule'];
    p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
    s.eventQueue = [];
    H.loan(s, 9201, 300);
    FB.fns.distraint_seize(s);
    out.distraint = { tier:p.tier, gold:p.gold, holdings:p.holdings.length, plots:p.landPlots.length,
      defaults:H.defaults(s), events:H.ids(s) };

    // Attainder: the fief is lost and the household's goods are written down.
    const homeId = H.reset(s);
    H.govern(s, 'player', { formId:'regnum' });
    H.vassal(s, homeId);
    out.attainderPath = FB.descentPathFor(s, 'attainder', p.charId).id;
    p.holdings = ['hearth_garden'];
    p.landPlots = [{ provinceId:homeId, settlement:0 }];
    FB.fns.attainder_yield(s);
    out.attainder = { provs:p.provs.length, gold:p.gold, prestige:p.prestige, holdings:p.holdings.length,
      plots:p.landPlots.length, confiscated:H.ids(s).indexOf('rd11_confiscation') >= 0 };
    return out;
  });
  expect(result).toEqual({
    distraintLaw:'muslim', distraintPath:'rd11_muslim_distraint',
    distraint:{ tier:1, gold:76, holdings:0, plots:1, defaults:0, events:['rd11_tax_farm_revoked'] },
    attainderPath:'rd11_muslim_attainder',
    attainder:{ provs:0, gold:50, prestige:40, holdings:0, plots:0, confiscated:true }
  });
});

test('Byzantine law offers a deposed house the cloister and sends a landless one into exile',
  async function ({ page }, testInfo) {
    await startCases(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, B = FBDATA.balance, H = window.__rd11, out = {};
      H.person(s, 'orthodox', 'greek');

      let homeId = H.reset(s);
      p.tier = 6;
      FB.foundPlayerRealm(s);
      s.realms.player.rank = 3;
      H.govern(s, 'player', { formId:'regnum' });
      out.law = H.law(s);
      out.lapsePath = FB.descentPathFor(s, 'lapse', p.charId).id;
      FB.checkTierPromotions(s);
      s.turn += (B.titleLapseWarnDays || 180) + 1;
      FB.checkTierPromotions(s);
      const warned = H.ids(s).indexOf('hc_hollow_crown') >= 0;
      s.turn += (B.titleLapseDemoteDays || 540) + 1;
      FB.checkTierPromotions(s);
      out.lapse = { warned:warned, tier:p.tier,
        cloister:H.ids(s).indexOf('rd11_cloister_deposition') >= 0 };

      homeId = H.reset(s);
      H.govern(s, 'player', { formId:'regnum' });
      out.landPath = FB.descentPathFor(s, 'land_loss', p.charId).id;
      FB.loseAllLand(s, {});
      out.exile = { tier:p.tier, prestige:p.prestige, provs:p.provs.length, moved:p.provinceId !== homeId,
        sentence:H.ids(s).indexOf('rd11_byzantine_exile') >= 0 };
      return out;
    });
    expect(result).toEqual({
      law:'byzantine', lapsePath:'rd11_byzantine_lapse', lapse:{ warned:true, tier:5, cloister:true },
      landPath:'rd11_byzantine_land_loss', exile:{ tier:2, prestige:40, provs:0, moved:true, sentence:true }
    });
  });

test('Norse customary law closes a war with wergild and outlaws a felon', async function ({ page }, testInfo) {
  await startCases(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, H = window.__rd11, out = {};
    H.person(s, 'norse_pagan', 'norse');

    let homeId = H.reset(s);
    H.govern(s, 'player', { formId:'regnum' });
    out.law = H.law(s);
    out.submissionPath = FB.descentPathFor(s, 'submission', p.charId).id;
    H.pressedWar(s, homeId);
    FB.maybeOfferSubmission(s);
    out.offer = H.ids(s);
    out.preview = FB.eventImpactAdapters.war_submit.preview(s, {}).map(function (impact) {
      return [impact.type, impact.amount || 0];
    });
    FB.fns.war_submit(s);
    out.wergild = { warOver:p.war === null, liege:p.liege || null, owner:s.owner[homeId], gold:p.gold,
      prestige:p.prestige };

    homeId = H.reset(s);
    H.govern(s, 'player', { formId:'regnum' });
    H.vassal(s, homeId);
    out.attainderPath = FB.descentPathFor(s, 'attainder', p.charId).id;
    FB.fns.attainder_yield(s);
    out.outlawry = { provs:p.provs.length, gold:p.gold, moved:p.provinceId !== homeId,
      judged:H.ids(s).indexOf('rd11_outlawry') >= 0 };
    return out;
  });
  expect(result).toEqual({
    law:'customary', submissionPath:'rd11_custom_submission', offer:['rd11_wergild_offer'],
    preview:[['gold', -45], ['prestige', -8], ['system', 0]],
    wergild:{ warOver:true, liege:null, owner:'player', gold:55, prestige:92 },
    attainderPath:'rd11_custom_attainder', outlawry:{ provs:0, gold:100, moved:true, judged:true }
  });
});

test('late Roman government binds debtors as coloni, and late Roman law proscribes a felon',
  async function ({ page }, testInfo) {
    await startCases(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, H = window.__rd11, out = {};

      // A commoner under late Roman civic government.
      const rid = FB.station.rulerRealm(s);
      H.govern(s, rid, { formId:'roman_civic' });
      out.distraintPath = FB.descentPathFor(s, 'distraint', p.charId).id;
      p.tier = 1;
      p.travel = null;
      p.flags = { debt_distraint:1 };
      p.holdings = [];
      p.landPlots = [];
      s.eventQueue = [];
      H.loan(s, 9301, 60);
      FB.fns.distraint_seize(s);
      out.claim = H.ids(s);
      FB.fns.bondage_submit(s);
      out.colonate = { tier:p.tier, defaults:H.defaults(s) };

      // A ruler whose court applies late Roman law.
      const homeId = H.reset(s);
      H.govern(s, 'player', { formId:'regnum', legalIdentityId:'late_roman' });
      H.vassal(s, homeId);
      out.law = H.law(s);
      out.attainderPath = FB.descentPathFor(s, 'attainder', p.charId).id;
      FB.fns.attainder_yield(s);
      out.proscription = { provs:p.provs.length, prestige:p.prestige, moved:p.provinceId !== homeId,
        posted:H.ids(s).indexOf('rd11_proscription') >= 0 };
      return out;
    });
    expect(result).toEqual({
      distraintPath:'rd11_roman_civic_distraint', claim:['rd11_colonate_sentence'],
      colonate:{ tier:0, defaults:0 },
      law:'late_roman', attainderPath:'rd11_late_roman_attainder',
      proscription:{ provs:0, prestige:20, moved:true, posted:true }
    });
  });

test('a customary-law steppe house enters clientage and a Muslim one pays tribute',
  async function ({ page }, testInfo) {
    await startCases(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, H = window.__rd11;
      function submit(religion) {
        H.person(s, religion, 'turkic');
        const homeId = H.reset(s);
        H.govern(s, 'player', { formId:'regnum' });
        const law = H.law(s), path = FB.descentPathFor(s, 'submission', p.charId).id;
        H.pressedWar(s, homeId);
        FB.maybeOfferSubmission(s);
        const offer = H.ids(s);
        FB.fns.war_submit(s);
        return { law:law, path:path, offer:offer, warOver:p.war === null, liege:p.liege || null,
          owner:s.owner[homeId], gold:p.gold, prestige:p.prestige };
      }
      return { clientage:submit('tengri'), tribute:submit('sunni') };
    });
    expect(result).toEqual({
      clientage:{ law:'customary', path:'rd11_steppe_clientage', offer:['rd11_clientage_offer'], warOver:true,
        liege:null, owner:'player', gold:100, prestige:85 },
      tribute:{ law:'muslim', path:'rd11_steppe_tribute', offer:['rd11_steppe_tribute_offer'], warOver:true,
        liege:null, owner:'player', gold:40, prestige:95 }
    });
  });
