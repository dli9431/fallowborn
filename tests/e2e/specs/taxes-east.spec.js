'use strict';
/* Economy as data: the East tax sources and levies. Every row validates; on
   each start date every realm resolves the sources and levies its culture,
   faith, government form and era call for, and the 867 and 1066 worlds keep
   their customary totals; a seeded late antique season collects by source; a
   crowned Byzantine emperor takes up a levy through its deed; the settled
   Mongol command takes tribute from a submitted prince; and two JSON mods
   replace and add East rows. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/tax_sources.js',
  'data/taxes_east.js',
  'data/actions.js',
  'js/treasury.js',
  'js/actions.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules, useReviewStartRules } = require('../support/game/released-starts');
const { beginBookmark, beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

/* Every case boots its own page and begins its own campaign. */
test.describe.configure({ mode:'parallel' });

/* The East ids this block of content ships, in table order. Other regions
   add their own. */
const SOURCES = ['east_hearth_tax', 'east_synone', 'east_steppe_tribute', 'east_slavic_tribute',
  'east_mongol_tribute'];
const LEVIES = ['east_kapnikon_levy', 'east_synone_levy', 'east_rus_tribute_round', 'east_bulgar_tribute',
  'east_steppe_levy'];
const DEEDS = { levy_east_kapnikon:'east_kapnikon_levy', levy_east_synone:'east_synone_levy',
  levy_east_tribute_round:'east_rus_tribute_round', levy_east_bulgar_tribute:'east_bulgar_tribute',
  levy_east_steppe_tribute:'east_steppe_levy' };

const LATE_GREEK = { sources:['east_hearth_tax', 'east_synone'], levies:[] };
const LATE_STEPPE = { sources:['east_steppe_tribute', 'east_slavic_tribute'], levies:[] };
const GREEK = { sources:[], levies:['east_kapnikon_levy', 'east_synone_levy'] };
const RUS = { sources:[], levies:['east_rus_tribute_round'] };
const BULGAR = { sources:[], levies:['east_bulgar_tribute'] };
const STEPPE = { sources:[], levies:['east_steppe_levy'] };

/* Realms each date must reach by name. */
const DATES = {
  '451':{ east_451:LATE_GREEK },
  '476':{ byzantium:LATE_GREEK },
  '493':{ east_493:LATE_GREEK },
  '568':{ east_568:LATE_GREEK, avars_568:LATE_STEPPE },
  '634':{ byzantium_634:LATE_GREEK, avars_634:LATE_STEPPE },
  '711':{ byzantium_711:GREEK, khazars_711:STEPPE },
  '800':{ byzantium:GREEK },
  '867':{ byzantium:GREEK, bulgaria:BULGAR, rus_kiev:RUS, rus_novgorod:RUS, magyars:STEPPE,
    khazaria:STEPPE },
  '1066':{ byzantium_1066:GREEK, kiev_1066:RUS, cumans_1066:STEPPE },
  '1096':{ byzantium_1096:GREEK },
  '1204':{ nicaea_1204:GREEK },
  '1241':{ nicaea_1241:GREEK, vladimir_1241:RUS,
    mongol_western_command_1241:{ sources:['east_mongol_tribute'], levies:[] } }
};

test('every East tax source, levy and levy deed validates', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (input) {
    const out = { faults:FB.taxSourceFaults(FBDATA), actions:FB.validateActionData(), missing:[],
      routines:{}, listed:[] };
    const candidate = { name:'East tax rows', taxSources:{}, extraordinaryLevies:{} };
    input.sources.forEach(function (id) {
      if (FBDATA.taxSources[id] !== FBDATA.taxes_east[id] || !FBDATA.taxSources[id]) out.missing.push(id);
      else candidate.taxSources[id] = FBDATA.taxSources[id];
    });
    input.levies.forEach(function (id) {
      if (FBDATA.extraordinaryLevies[id] !== FBDATA.levies_east[id] || !FBDATA.extraordinaryLevies[id])
        out.missing.push(id);
      else candidate.extraordinaryLevies[id] = FBDATA.extraordinaryLevies[id];
    });
    input.deeds.forEach(function (id) {
      const routine = FBDATA.deedRoutines[id];
      out.routines[id] = routine && routine.operation === 'extraordinary_levy' ? routine.extraordinaryLevy : null;
      if (FB.instants.some(function (deed) { return deed.id === id; })) out.listed.push(id);
    });
    /* A standing source charges no popular support; only a levy does. */
    out.charged = input.sources.filter(function (id) {
      const row = FBDATA.taxSources[id];
      return !row || !!row.support || !!row.standing;
    });
    const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
    out.imported = FB.mods.validate(JSON.parse(JSON.stringify(candidate)));
    out.pure = JSON.stringify([JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()]) ===
      JSON.stringify(before);
    out.review = FBDATA.techImpactReviews.features.east_period_taxes;
    return out;
  }, { sources:SOURCES, levies:LEVIES, deeds:Object.keys(DEEDS) });
  expect(result.missing).toEqual([]);
  expect(result.faults).toEqual([]);
  expect(result.actions).toEqual([]);
  expect(result.imported).toEqual([]);
  expect(result.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
  expect(result.routines).toEqual(DEEDS);
  expect(result.listed).toEqual(Object.keys(DEEDS));
  expect(result.charged).toEqual([]);
  expect(result.review.mode).toBe('none');
});

/* Runs in the page on a fresh campaign: every living realm's East sources and
   levies against what its identity and date call for. */
function walkDate(input) {
  const s = FB.state, era = FB.campaignEra(s), late = era === 'late_antique';
  const released = s.start.id === '867' || s.start.id === '1066';
  const out = { bookmark:s.start.id, era:era, problems:[], changed:[], named:{}, collecting:0, offered:0,
    checked:0 };
  const rng = FB.getRngState(), uid = FB.getUidCounter();

  function expected(culture, faith, form) {
    const sources = [], levies = [];
    const sky = faith === 'tengri';
    if (late && culture === 'greek') sources.push('east_hearth_tax', 'east_synone');
    if (late && (sky || faith === 'steppe_traditional_476'))
      sources.push('east_steppe_tribute', 'east_slavic_tribute');
    if (era === 'high_medieval' && sky && (form === 'expedition_command' || form === 'regnum'))
      sources.push('east_mongol_tribute');
    if (!late) {
      if (culture === 'greek') levies.push('east_kapnikon_levy', 'east_synone_levy');
      if ((culture === 'rus' || culture === 'norse') && (faith === 'slavic_pagan' || faith === 'orthodox'))
        levies.push('east_rus_tribute_round');
      if (culture === 'slavic' && faith === 'orthodox') levies.push('east_bulgar_tribute');
      if (['turkic', 'khazar', 'magyar'].indexOf(culture) >= 0 &&
          (sky || faith === 'jewish' || faith === 'orthodox')) levies.push('east_steppe_levy');
    }
    return { sources:sources, levies:levies };
  }

  Object.keys(s.realms).sort().forEach(function (rid) {
    if (rid === 'player' || !s.realms[rid].alive) return;
    const form = FB.governments.forRealm(s, rid);
    const want = expected(FB.realmCultureId(s, rid), FB.realmReligionId(s, rid), form && form.id);
    const revenue = FB.taxSourceRevenue(s, rid, 1000);
    const got = {
      sources:revenue.lines.map(function (line) { return line.id; })
        .filter(function (id) { return input.sources.indexOf(id) >= 0; }),
      levies:input.levies.filter(function (id) { return FB.extraordinaryLevyQuote(s, rid, id).days > 0; })
    };
    out.checked++;
    if (got.sources.length) out.collecting++;
    if (got.levies.length) out.offered++;
    if (JSON.stringify(got) !== JSON.stringify(want))
      out.problems.push(rid + ' has ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want));
    if (Object.prototype.hasOwnProperty.call(input.named, rid)) out.named[rid] = got;
    /* The released worlds keep the customary assessment, realm by realm. */
    if (released) {
      const customary = FB.settlementActorFiscal(s, rid, {}).tax;
      const typed = FB.taxSourceRevenue(s, rid, customary);
      if (Math.abs(typed.total - customary) > 1e-9 * Math.max(1, customary) || typed.tributeOut !== 0 ||
          got.sources.length) out.changed.push(rid);
    }
  });
  out.pure = rng === FB.getRngState() && uid === FB.getUidCounter();
  out.problems = out.problems.slice(0, 20);
  return out;
}

Object.keys(DATES).forEach(function (date) {
  test(date + ' eastern realms resolve their period sources and levies',
    async function ({ page }, testInfo) {
      await useReviewStartRules(page);
      await beginBookmark(page, testInfo, date);
      const run = await page.evaluate(walkDate, { named:DATES[date], sources:SOURCES, levies:LEVIES });
      expect(run.bookmark).toBe(date);
      expect(run.checked, 'living realms walked').toBeGreaterThan(10);
      expect(run.problems).toEqual([]);
      expect(run.named).toEqual(DATES[date]);
      expect(run.changed, '867 and 1066 totals are the customary assessment').toEqual([]);
      expect(run.pure, 'reading sources and levies draws nothing').toBe(true);
      if (run.era === 'late_antique') expect(run.collecting).toBeGreaterThan(0);
      else expect(run.offered).toBeGreaterThan(0);
    });
});

test('a seeded 568 season collects the East sources into the realms’ treasuries',
  async function ({ page }, testInfo) {
    await useReviewStartRules(page);
    await beginBookmark(page, testInfo, '568');
    const run = await page.evaluate(function () {
      const s = FB.state, G = FB.game, court = 'east_568', khagan = 'avars_568';
      G.setPaused(true);
      s.eventQueue = [];
      /* One independent landed lord submits to the khagan. */
      const subject = Object.keys(s.realms).sort().filter(function (rid) {
        const realm = s.realms[rid];
        return rid !== 'player' && rid !== court && rid !== khagan && realm.alive && !realm.liege &&
          !realm.nonTerritorial && FB.realmHeldCounties(s, rid).length > 0 &&
          FB.settlementActorFiscal(s, rid, {}).tax > 0;
      })[0];
      s.realms[subject].liege = khagan;
      FB.invalidateRealmCache();

      /* The last day of spring: a season boundary without the yearly passes. */
      const offset = 90 - (s.date.season * 90 + s.date.day);
      s.turn += offset;
      s.date = { year:s.date.year, season:0, day:90 };
      const settled = {};
      [court, khagan].forEach(function (rid) {
        const account = s.realms[rid].treasury;
        settled[rid] = account ? account.lastSettledSeason : null;
      });

      /* Record what the season's own snapshot assessed. */
      const seasonOf = FB.treasurySeason, snapshotOf = FB.treasurySnapshot, revenueOf = FB.taxSourceRevenue;
      let settling = false, inside = false;
      const seen = { rows:null, typed:{} };
      FB.taxSourceRevenue = function (state, rid, customary) {
        const typed = revenueOf.apply(this, arguments);
        if (inside && (rid === court || rid === khagan || rid === subject)) {
          const counties = FB.realmHeldCounties(state, rid);
          let people = 0, slavs = 0;
          counties.forEach(function (pid) {
            FB.countyCommunities(state, pid).forEach(function (community) {
              people += community.count;
              if (community.culture === 'slavic') slavs += community.count;
            });
          });
          seen.typed[rid] = { customary:customary, total:typed.total, tributeOut:typed.tributeOut,
            lines:typed.lines, counties:counties.length, people:people / 1000, slavs:slavs / 1000 };
        }
        return typed;
      };
      FB.treasurySnapshot = function () {
        const own = settling && !seen.rows;
        if (own) inside = true;
        try {
          const snapshot = snapshotOf.apply(this, arguments);
          if (own) seen.rows = snapshot.rows;
          return snapshot;
        } finally { if (own) inside = false; }
      };
      FB.treasurySeason = function () {
        settling = true;
        try { return seasonOf.apply(this, arguments); } finally { settling = false; }
      };
      let result;
      try { result = G.passDay(); } finally {
        FB.treasurySeason = seasonOf;
        FB.treasurySnapshot = snapshotOf;
        FB.taxSourceRevenue = revenueOf;
      }

      const realms = {};
      [court, khagan].forEach(function (rid) {
        const account = s.realms[rid].treasury, row = seen.rows && seen.rows[rid];
        realms[rid] = { typed:seen.typed[rid], tax:row && row.tax, income:row && row.income,
          booked:account && account.lastSummary && account.lastSummary.income,
          advanced:!!account && account.lastSettledSeason !== settled[rid] };
      });
      return { result:result === undefined ? null : result, realms:realms, subject:seen.typed[subject],
        subjectDues:seen.rows && seen.rows[subject] && seen.rows[subject].duesOut };
    });

    expect(run.result).toBe('season');
    const court = run.realms.east_568, khagan = run.realms.avars_568;
    for (const realm of [court, khagan]) {
      expect(realm.advanced, 'the account settled this season').toBe(true);
      expect(realm.tax).toBeCloseTo(realm.typed.total, 6);
      expect(realm.booked).toBeCloseTo(realm.income, 6);
    }
    expect(court.typed.lines.map(function (line) { return line.id; }))
      .toEqual(['customary_revenue', 'east_hearth_tax', 'east_synone']);
    expect(court.typed.counties).toBeGreaterThan(0);
    expect(court.typed.lines[1].amount).toBeCloseTo(court.typed.people * 0.05 * 0.9, 6);
    expect(court.typed.lines[2].amount).toBeCloseTo(court.typed.counties * 0.5, 6);
    expect(court.tax).toBeGreaterThan(court.typed.customary);

    expect(khagan.typed.lines.map(function (line) { return line.id; }))
      .toEqual(['customary_revenue', 'east_steppe_tribute', 'east_slavic_tribute']);
    expect(run.subject.customary).toBeGreaterThan(0);
    expect(khagan.typed.lines[1].amount).toBeGreaterThanOrEqual(run.subject.customary * 0.1 - 1e-6);
    expect(khagan.typed.lines[2].amount).toBeCloseTo(khagan.typed.slavs * 0.1 * 0.8, 6);
    expect(run.subject.tributeOut).toBeCloseTo(run.subject.customary * 0.1, 6);
    expect(run.subjectDues).toBeGreaterThanOrEqual(run.subject.tributeOut - 1e-6);
  });

/* Begins a campaign from a seed code, paused and quiet. */
async function beginCode(page, testInfo, bookmarkId, code) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  expect(await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = false;
    FB.game.uiPrefs.hideTips = true;
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    FB.state.eventQueue = [];
    return FB.state.start.id;
  })).toBe(bookmarkId);
}

test('a crowned Byzantine emperor’s totals stay until the kapnikon is levied through its deed',
  async function ({ page }, testInfo) {
    await beginCode(page, testInfo, '1204',
      'LASKARIS-1204-laskaris_1204-nicaea-m-Theodore_Laskaris');
    const run = await page.evaluate(function (deeds) {
      const s = FB.state, p = s.player;
      function purse() { return FB.treasurySeparated(s, 'player') ? s.realms.player.treasury : p; }
      const deed = FB.instants.find(function (row) { return row.id === 'levy_east_kapnikon'; });
      const out = {
        offered:deeds.filter(function (id) { return FB.deeds.offered(s, id); }),
        sources:FB.playerTaxParts(s).sources.map(function (line) { return line.id; })
      };
      FB.councilEnsure(s);
      s.council.authority = 0;
      out.refused = deed.can(s) === FB.councilConsentReason(s) && !!FB.councilConsentReason(s);
      s.council.authority = 100;
      const total = FB.taxSourceRevenue(s, 'player', FB.settlementActorFiscal(s, 'player', {}).tax).total;
      const quote = FB.extraordinaryLevyQuote(s, 'player', 'east_kapnikon_levy');
      const pid = FB.realmHeldCounties(s, 'player').slice().sort()[0];
      out.quote = { reason:quote.reason, amount:quote.amount, expected:Math.ceil(0.5 * total),
        days:quote.days, standing:quote.standing, support:quote.support, can:deed.can(s) };
      out.notes = deed.preview(s).notes;
      out.expectedNotes = FB.extraordinaryLevyNotes(s, quote);
      const gold = purse().gold, support = FB.taxSourceSupport(s, pid);
      deed.run(s);
      out.levied = { gold:purse().gold - gold, support:FB.taxSourceSupport(s, pid) - support,
        record:s.extraordinaryLevies.player.east_kapnikon_levy, turn:s.turn,
        again:!!FB.extraordinaryLevyQuote(s, 'player', 'east_kapnikon_levy').reason };
      return out;
    }, Object.keys(DEEDS));
    expect(run.offered).toEqual(['levy_east_kapnikon', 'levy_east_synone']);
    expect(run.sources).toEqual(['customary_revenue']);
    expect(run.refused, 'a weak crown is refused consent').toBe(true);
    expect(run.quote).toEqual({ reason:null, amount:run.quote.expected, expected:run.quote.expected,
      days:360, standing:-3, support:-3, can:true });
    expect(run.quote.amount).toBeGreaterThan(0);
    expect(run.notes).toEqual(expect.arrayContaining(run.expectedNotes));
    expect(run.levied.gold).toBeCloseTo(run.quote.amount, 6);
    expect(run.levied.support).toBeCloseTo(-3, 6);
    expect(run.levied.record).toEqual({ start:run.levied.turn, end:run.levied.turn + 360 });
    expect(run.levied.again).toBe(true);
  });

test('the settled Mongol command takes tribute from a prince who submits',
  async function ({ page }, testInfo) {
    await useReviewStartRules(page);
    await beginBookmark(page, testInfo, '1241');
    const run = await page.evaluate(function () {
      const s = FB.state, khan = 'mongol_western_command_1241', prince = 'vladimir_1241';
      function tribute() {
        const line = FB.taxSourceRevenue(s, khan, 0).lines.filter(function (row) {
          return row.id === 'east_mongol_tribute';
        })[0];
        return line ? line.amount : null;
      }
      const out = { following:tribute() };
      /* The command settles as a following does, and the prince submits. */
      FB.authoritySetGovernment(s, khan, FBDATA.mobileProfiles.western_command_1241.settlementForm,
        { mobileCommit:true });
      s.realms[khan].nonTerritorial = false;
      s.realms[prince].liege = khan;
      FB.invalidateRealmCache();
      out.form = FB.governments.forRealm(s, khan).id;
      const rows = FB.treasurySnapshot(s, {}).rows;
      const customary = FB.settlementActorFiscal(s, prince, {}).tax;
      out.settled = tribute();
      out.customary = customary;
      out.paid = FB.taxSourceRevenue(s, prince, customary).tributeOut;
      out.khanTax = rows[khan] && rows[khan].tax;
      out.khanCustomary = FB.settlementActorFiscal(s, khan, {}).tax;
      out.princeDues = rows[prince] && rows[prince].duesOut;
      return out;
    });
    expect(run.following, 'a following with no subjects collects nothing').toBe(0);
    expect(run.form).toBe('regnum');
    expect(run.customary).toBeGreaterThan(0);
    expect(run.settled).toBeCloseTo(run.customary * 0.2 * 0.9, 6);
    expect(run.paid).toBeCloseTo(run.customary * 0.2, 6);
    expect(run.khanTax).toBeCloseTo(run.khanCustomary + run.settled, 6);
    expect(run.princeDues).toBeGreaterThanOrEqual(run.paid - 1e-6);
  });

/* Two independent JSON mods. The first moves the hearth tax to the middle
   Byzantine state and doubles the kapnikon; the second shortens the Rus
   round and adds a steppe levy of its own. */
const HEARTHS = JSON.stringify({
  name:'East taxes: hearths of the Isaurians',
  taxSources:{
    east_hearth_tax:{ name:'Hearth tax', basis:'land', rate:2,
      eligibility:{ cultures:['greek'], eras:['early_medieval'] } }
  },
  extraordinaryLevies:{
    east_kapnikon_levy:{ name:'Kapnikon', days:90, yield:1,
      eligibility:{ cultures:['greek'] } }
  }
});

const ROUNDS = JSON.stringify({
  name:'East taxes: short rounds',
  extraordinaryLevies:{
    east_rus_tribute_round:{ name:'Short tribute round', days:90, yield:0.25,
      eligibility:{ cultures:['rus'] } },
    e2e_sky_dues:{ name:'Sky dues', days:30, yield:2,
      eligibility:{ cultures:['turkic'], faiths:['tengri'] } }
  }
});

test('a JSON mod gives the 867 empire a hearth tax and a new kapnikon',
  async function ({ page }, testInfo) {
    await useReviewStartRules(page);
    await openGameWithMods(page, testInfo, [HEARTHS]);
    await beginBookmarkFromTitle(page, '867');
    const run = await page.evaluate(function () {
      const s = FB.state, rid = 'byzantium';
      const customary = FB.settlementActorFiscal(s, rid, {}).tax;
      const typed = FB.taxSourceRevenue(s, rid, customary);
      const quote = FB.extraordinaryLevyQuote(s, rid, 'east_kapnikon_levy');
      return { customary:customary, lines:typed.lines, total:typed.total,
        counties:FB.realmHeldCounties(s, rid).length, days:quote.days, amount:quote.amount };
    });
    expect(run.lines.map(function (line) { return line.id; }))
      .toEqual(['customary_revenue', 'east_hearth_tax']);
    expect(run.lines[1].amount).toBe(run.counties * 2);
    expect(run.total).toBeCloseTo(run.customary + run.counties * 2, 6);
    expect(run.days).toBe(90);
    expect(run.amount).toBe(Math.ceil(run.total));
  });

test('a second JSON mod shortens the Rus round and adds a steppe levy in 1066',
  async function ({ page }, testInfo) {
    await useReviewStartRules(page);
    await openGameWithMods(page, testInfo, [ROUNDS]);
    await beginBookmarkFromTitle(page, '1066');
    const run = await page.evaluate(function () {
      const s = FB.state;
      function quote(rid, id) {
        const q = FB.extraordinaryLevyQuote(s, rid, id);
        const customary = FB.settlementActorFiscal(s, rid, {}).tax;
        return { days:q.days, amount:q.amount, total:FB.taxSourceRevenue(s, rid, customary).total };
      }
      return { round:quote('kiev_1066', 'east_rus_tribute_round'), dues:quote('cumans_1066', 'e2e_sky_dues'),
        other:FB.extraordinaryLevyQuote(s, 'kiev_1066', 'e2e_sky_dues').days };
    });
    expect(run.round.days).toBe(90);
    expect(run.round.amount).toBe(Math.ceil(0.25 * run.round.total));
    expect(run.dues.days).toBe(30);
    expect(run.dues.amount).toBe(Math.ceil(2 * run.dues.total));
    expect(run.other, 'a Rus prince owes no sky dues').toBe(0);
  });
