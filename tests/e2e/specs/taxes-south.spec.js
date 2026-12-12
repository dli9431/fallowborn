'use strict';
/* Economy as data: the South tax sources and extraordinary levies. Every
   date's realms are read for the period sources their faith and culture
   admit: the Sasanian land and poll taxes, Aksumite tribute, and the
   caliphal kharaj, ushr, zakat and jizya. In 867 and 1066 every realm's
   total stays its customary revenue and the period's taxes are
   extraordinary levies. A seeded season in 711 collects by source, a JSON mod
   retunes a South row, and a Muslim king at war collects a levy by its
   deed. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/tax_sources.js',
  'data/taxes_south.js',
  'js/treasury.js',
  'js/actions.js',
  'js/action_conditions.js',
  'js/government_revenue.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { activateBookmark } = require('../support/shared-page');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

const SASANIAN = ['south_sasanian_land_tax', 'south_sasanian_poll_tax'];
const AKSUMITE = ['south_aksumite_tribute', 'south_aksumite_dues'];
const JIZYA = ['jewish', 'catholic', 'eastern', 'orthodox', 'miaphysite', 'zoroastrian']
  .map(function (faith) { return 'south_caliphal_jizya_' + faith; });
const CALIPHAL = ['south_caliphal_kharaj', 'south_caliphal_ushr'].concat(JIZYA);
const ZAKAT = ['south_caliphal_zakat', 'south_umayyad_zakat'];
const SOURCES = SASANIAN.concat(AKSUMITE, CALIPHAL, ZAKAT);
const LEVIES = ['south_advance_kharaj', 'south_zakat_ushr_call', 'south_iqta_call',
  'south_fatimid_iqta_call', 'south_ethiopian_tribute_round'];
const DEEDS = ['levy_south_advance_kharaj', 'levy_south_zakat_ushr', 'levy_south_iqta',
  'levy_south_fatimid_iqta', 'levy_south_tribute_round'];

/* What each date's South realms must collect by source (some line above
   zero) and which levies some realm of the date must be able to raise. */
const ANCIENT = { groups:['sasanian', 'aksumite'], levies:['south_ethiopian_tribute_round'] };
const SHARED = ['south_advance_kharaj', 'south_zakat_ushr_call', 'south_ethiopian_tribute_round'];
const HIGH = SHARED.concat(['south_iqta_call']);
const DATES = {
  '451':ANCIENT, '476':ANCIENT, '493':ANCIENT, '568':ANCIENT,
  '634':{ groups:['sasanian', 'aksumite', 'caliphal'], levies:['south_ethiopian_tribute_round'] },
  '711':{ groups:['caliphal'], levies:SHARED },
  '800':{ groups:[], levies:SHARED },
  '867':{ released:true, groups:[], levies:SHARED },
  '1066':{ released:true, groups:[], levies:HIGH.concat(['south_fatimid_iqta_call']) },
  '1096':{ groups:[], levies:HIGH.concat(['south_fatimid_iqta_call']) },
  '1204':{ groups:[], levies:HIGH },
  '1241':{ groups:[], levies:HIGH }
};

test('the South rows and levy deeds validate with the composed catalogue',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the contract.');
    await openGame(page, testInfo);
    const result = await page.evaluate(function (ids) {
      return {
        sources:Object.keys(FBDATA.taxes_south),
        levies:Object.keys(FBDATA.levies_south),
        joined:ids.sources.every(function (id) { return FBDATA.taxSources[id] === FBDATA.taxes_south[id]; }) &&
          ids.levies.every(function (id) {
            return FBDATA.extraordinaryLevies[id] === FBDATA.levies_south[id];
          }),
        taxFaults:FB.taxSourceFaults(FBDATA),
        actionFaults:FB.validateActionData(),
        routines:ids.deeds.map(function (id) {
          const routine = FBDATA.deedRoutines[id];
          return routine ? [routine.operation, routine.extraordinaryLevy] : null;
        })
      };
    }, { sources:SOURCES, levies:LEVIES, deeds:DEEDS });
    expect(result.sources.slice().sort()).toEqual(SOURCES.slice().sort());
    expect(result.levies).toEqual(LEVIES);
    expect(result.joined).toBe(true);
    expect(result.taxFaults).toEqual([]);
    expect(result.actionFaults).toEqual([]);
    expect(result.routines).toEqual(LEVIES.map(function (id) { return ['extraordinary_levy', id]; }));
  });

/* Runs in the page on an observed world of one start: every living realm's
   South lines against what its faith and culture call for. */
function walkDate(input) {
  FB.game.pending = { bookmarkId:input.date, seed:'TAXSOUTH' + input.date };
  FB.game.startObserve();
  FB.game.setPaused(true);
  const s = FB.state, era = FB.campaignEra(s);
  // A levy quote needs the realm's treasury to receive it.
  if (!s.treasuryAccounting) FB.treasuryInitialize(s);
  const out = { bookmark:s.start.id, groups:{}, levies:{}, problems:[] };
  const zoroastrian = ['zoroastrian', 'zoroastrian_sasanian_476',
    'zoroastrian_sasanian_scaffold_451', 'zoroastrian_sasanian_634'];
  function expected(faith, culture) {
    let ids = [];
    if (era === 'late_antique' && culture === 'persian' && zoroastrian.indexOf(faith) >= 0)
      ids = ids.concat(input.sasanian);
    if (era === 'late_antique' && (culture === 'aksumite_476' || culture === 'abyssinian'))
      ids = ids.concat(input.aksumite);
    if (faith === 'early_islam_634' || faith === 'medinan_court_634')
      ids = ids.concat(input.caliphal, 'south_caliphal_zakat');
    if (faith === 'umayyad_sunni_711') ids = ids.concat(input.caliphal, 'south_umayyad_zakat');
    return ids;
  }
  try {
    Object.keys(s.realms).sort().forEach(function (rid) {
      const realm = s.realms[rid];
      if (rid === 'player' || !realm.alive || !realm.ruler ||
          !FB.realmHeldCounties(s, rid).length) return;
      const faith = FB.realmReligionId(s, rid), culture = FB.realmCultureId(s, rid);
      const form = FB.governments.forRealm(s, rid).id;
      const customary = FB.settlementActorFiscal(s, rid, {}).tax;
      const revenue = FB.taxSourceRevenue(s, rid, customary);
      const south = revenue.lines.filter(function (line) { return line.id.indexOf('south_') === 0; });
      const got = south.map(function (line) { return line.id; }).sort();
      const want = expected(faith, culture).sort();
      const who = rid + ' ' + faith + ' ' + culture + ' ' + form;
      if (JSON.stringify(got) !== JSON.stringify(want))
        out.problems.push(who + ' wanted [' + want + '] got [' + got + ']');
      if (input.released && (got.length || revenue.total !== customary || revenue.tributeOut !== 0))
        out.problems.push(who + ' changed its total ' + customary + ' to ' + revenue.total);
      south.forEach(function (line) {
        if (line.amount > 0) out.groups[line.id.split('_')[1]] = true;
      });
      input.levyIds.forEach(function (id) {
        const quote = FB.extraordinaryLevyQuote(s, rid, id);
        if (quote.days > 0 && !quote.reason && quote.amount > 0) out.levies[id] = true;
      });
    });
  } finally {
    FB.state = null;
    FB.game.toTitle();
  }
  return out;
}

async function openDate(page, date) {
  await page.evaluate(function (id) { FBDATA.bookmarks[id].hidden = false; }, date);
  await activateBookmark(page, date);
}

[['451', '476'], ['493', '568'], ['634', '711'], ['800', '867'], ['1066', '1096'],
  ['1204', '1241']].forEach(function (dates) {
  test('South realms resolve their period taxes in ' + dates.join(' and '),
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser walks the worlds.');
      await openGame(page, testInfo);
      const problems = [];
      for (const date of dates) {
        await openDate(page, date);
        const result = await page.evaluate(walkDate, { date:date, released:!!DATES[date].released,
          sasanian:SASANIAN, aksumite:AKSUMITE, caliphal:CALIPHAL, levyIds:LEVIES });
        if (result.bookmark !== date) problems.push(date + ' began ' + result.bookmark);
        result.problems.forEach(function (text) { problems.push(date + ' ' + text); });
        DATES[date].groups.forEach(function (group) {
          if (!result.groups[group]) problems.push(date + ' collects nothing from ' + group);
        });
        DATES[date].levies.forEach(function (id) {
          if (!result.levies[id]) problems.push(date + ' has no realm able to raise ' + id);
        });
      }
      expect(problems).toEqual([]);
    });
});

test('a seeded season in 711 collects the Umayyad tax by source',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the season.');
    await openGame(page, testInfo);
    await openDate(page, '711');
    const result = await page.evaluate(function () {
      FB.game.pending = { bookmarkId:'711', seed:'TAXSOUTHSEASON' };
      FB.game.startObserve();
      FB.game.setPaused(true);
      const s = FB.state;
      if (!s.treasuryAccounting) FB.treasuryInitialize(s);
      /* Stage the last days of the season rather than playing it through: the
         calendar and the turn count reach the boundary on the same day. */
      s.turn = Math.floor(s.turn / 90) * 90 + 87;
      s.date = { year:s.date.year, season:s.date.season, day:88 };
      const period = Math.floor(s.turn / 90), calls = [];
      const call = FB.governments.call;
      FB.governments.call = function (state, rid, group, hook, args) {
        if (rid === 'umayyad_711' && hook === 'realmIncome') calls.push({ turn:state.turn,
          tax:args.tax, customary:FB.settlementActorFiscal(state, rid, {}).tax,
          counties:FB.realmHeldCounties(state, rid).length,
          sources:JSON.parse(JSON.stringify(args.sources)) });
        return call.apply(this, arguments);
      };
      try {
        for (let i = 0; i < 6 && s.treasuryAccounting.lastSettledSeason === period; i++)
          FB.game.passDay();
      } finally {
        FB.governments.call = call;
      }
      const season = calls.filter(function (row) { return Math.floor(row.turn / 90) > period; })[0];
      return { turn:s.turn, settled:s.treasuryAccounting.lastSettledSeason, period:period + 1,
        season:season || null };
    });
    expect(result.settled, 'settled by turn ' + result.turn).toBe(result.period);
    expect(result.season, 'the settlement assessed the Umayyad realm').not.toBeNull();
    const amounts = {};
    let total = 0;
    result.season.sources.forEach(function (line) {
      amounts[line.id] = line.amount;
      total += line.amount;
    });
    expect(Object.keys(amounts).sort())
      .toEqual(['customary_revenue', 'south_umayyad_zakat'].concat(CALIPHAL).sort());
    expect(amounts.customary_revenue).toBeCloseTo(result.season.customary, 6);
    expect(result.season.counties).toBeGreaterThan(0);
    expect(amounts.south_caliphal_kharaj).toBeCloseTo(result.season.counties * 0.8 * 0.9, 6);
    expect(amounts.south_caliphal_ushr).toBeCloseTo(result.season.counties * 0.25, 6);
    expect(amounts.south_umayyad_zakat).toBeGreaterThan(0);
    expect(JIZYA.some(function (id) { return amounts[id] > 0; }), 'some jizya').toBe(true);
    expect(result.season.tax).toBeCloseTo(total, 6);
  });

/* Ordinary JSON mod: the caliphal kharaj assessed more heavily and a levy of
   its own on the Umayyad court. */
const HEAVY_KHARAJ = JSON.stringify({
  name:'South taxes: heavier kharaj',
  taxSources:{
    south_caliphal_kharaj:{ name:'Kharaj land tax', basis:'land', rate:2,
      eligibility:{ faiths:['early_islam_634', 'medinan_court_634', 'umayyad_sunni_711'] } }
  },
  extraordinaryLevies:{
    e2e_canal_levy:{ name:'Canal levy', days:30, yield:0.1,
      eligibility:{ faiths:['umayyad_sunni_711'], eras:['early_medieval'] } }
  }
});

test('a JSON mod replaces a South row and adds a levy beside it',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the import.');
    await openGameWithMods(page, testInfo, [HEAVY_KHARAJ]);
    await openDate(page, '711');
    const result = await page.evaluate(function () {
      FB.game.pending = { bookmarkId:'711', seed:'TAXSOUTHMOD' };
      FB.game.startObserve();
      FB.game.setPaused(true);
      const s = FB.state, customary = FB.settlementActorFiscal(s, 'umayyad_711', {}).tax;
      const lines = FB.taxSourceRevenue(s, 'umayyad_711', customary).lines;
      const kharaj = lines.filter(function (line) { return line.id === 'south_caliphal_kharaj'; })[0];
      return { faults:FB.taxSourceFaults(FBDATA),
        counties:FB.realmHeldCounties(s, 'umayyad_711').length,
        kharaj:kharaj ? kharaj.amount : null,
        others:lines.filter(function (line) { return line.id.indexOf('south_') === 0; }).length,
        levy:FB.extraordinaryLevyQuote(s, 'umayyad_711', 'e2e_canal_levy').days };
    });
    expect(result.faults).toEqual([]);
    expect(result.counties).toBeGreaterThan(0);
    expect(result.kharaj).toBeCloseTo(result.counties * 2, 6);
    expect(result.others).toBe(CALIPHAL.length + 1);
    expect(result.levy).toBe(30);
  });

test('a Muslim king at war collects a levy by its deed without changing his yearly total',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
    await beginBookmark(page, testInfo, '867');
    const result = await page.evaluate(function (deeds) {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      s.eventQueue = [];
      /* An Arab Muslim king on the era's ordinary government. */
      p.tier = 6;
      p.liege = null;
      p.provs = [p.provinceId];
      me.culture = 'arabic';
      me.religion = 'sunni';
      FB.foundPlayerRealm(s);
      FB.invalidateRealmCache();
      FB.councilEnsure(s);
      function offered() {
        return deeds.filter(function (id) { return FB.deeds.offered(s, id); });
      }
      const out = { atPeace:offered() };
      const enemy = Object.keys(s.realms).sort().filter(function (rid) {
        return rid !== 'player' && s.realms[rid].alive && !s.realms[rid].liege;
      })[0];
      const war = FB.registerOrdinaryWar(s, 'player', { enemy:enemy, target:s.realms[enemy].capital,
        legacy:false, casus:{ type:'fabricated' } });
      FB.withOrdinaryWar(s, war.id, function () { FB.warFooting(s); });
      out.war = !!p.war;
      out.atWar = offered();
      function purse() { return FB.treasurySeparated(s, 'player') ? s.realms.player.treasury : p; }
      function total() {
        return FB.taxSourceRevenue(s, 'player', FB.settlementActorFiscal(s, 'player', {}).tax);
      }
      const before = total(), gold = purse().gold;
      const deed = FB.instants.find(function (row) { return row.id === 'levy_south_advance_kharaj'; });
      out.can = deed.can(s);
      out.ran = deed.run(s);
      out.gold = purse().gold - gold;
      out.expected = Math.ceil(before.total);
      out.lines = before.lines.map(function (line) { return line.id; });
      out.again = FB.extraordinaryLevyQuote(s, 'player', 'south_advance_kharaj').reason;
      me.religion = 'catholic';
      s.realms.player.religion = 'catholic';
      out.christian = offered();
      return out;
    }, DEEDS);
    expect(result.atPeace).toEqual([]);
    expect(result.war).toBe(true);
    expect(result.atWar).toEqual(['levy_south_advance_kharaj', 'levy_south_zakat_ushr']);
    expect(result.can).toBe(true);
    expect(result.gold).toBe(result.expected);
    expect(result.gold).toBeGreaterThan(0);
    expect(result.lines).toEqual(['customary_revenue']);
    expect(result.again).toBeTruthy();
    expect(result.christian).toEqual([]);
  });
