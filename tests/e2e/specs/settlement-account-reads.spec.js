'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/lordships.js', 'js/treasury.js', 'js/tournaments.js', 'js/civic_transactions.js',
  'js/governments.js', 'js/government_levy.js', 'js/government_revenue.js',
  'js/government_administration.js', 'js/government_aristocracy.js', 'js/government_assembly.js',
  'js/government_civic.js', 'js/civic_strategies.js', 'js/government_ecclesiastical.js',
  'js/ecclesiastical_strategies.js', 'js/government_elective.js', 'js/government_lineage.js',
  'js/mobile_confederations.js', 'js/episcopal_claims.js', 'js/world.js', 'js/model.js',
  'js/modifiers.js', 'js/actions.js', 'data/bookmark_476.js', 'data/bookmark_1204.js',
  'data/aristocratic_courts.js', 'data/civic_profiles.js',
  'js/day_phases.js', 'js/story_opening_goals.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');

/* The accounts of one treasury snapshot keep who rules what, may leave out the
   levies and may leave out the office budget. Each case compares them with
   accounts that look everything up again and leave nothing out. */
const STARTS = [
  { bookmark:'476', code:'CIVIC476-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian',
    forms:['aristocratic_monarchy', 'assembly_polity', 'lineage_kingship'], chief:null },
  { bookmark:'1204', code:'CIVIC-1204-farmer-venezia-m-Leo',
    forms:['city_republic', 'ecclesiastical_principality'], chief:'venice_1204' }
];

for (const start of STARTS) {
  test('settlement accounts that share their reads match separate ones in ' + start.bookmark, async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, { bookmark:start.bookmark, code:start.code });
    const result = await page.evaluate(function (chiefRealm) {
      const s = FB.state, T = FB.tournaments, me = s.chars[s.player.charId], lookup = FB.realmIdForRulerCharacter;
      const barons = [], levyFields = ['levy', 'levyDues', 'availableLevy', 'specialists', 'specialistDues'];
      // One baron in the first realm of each government, and rulers with a private estate abroad.
      const first = {}, open = [];
      Object.keys(FB.treasurySnapshot(s).rows).sort().forEach(function (rid) {
        const form = FB.governments.forRealm(s, rid).id;
        const pid = FB.realmHeldCounties(s, rid).slice().sort().find(function (id) {
          return FB.settlementVisibleCount(s, id) > 1 && !FB.settlementLordship(s, id, 1);
        });
        if (!pid) return;
        if (first[form]) { open.push(pid); return; }
        first[form] = rid;
        const baron = FB.makeCharacter(s, { name:'Baron ' + form, station:3, born:s.date.year - 30,
          culture:me.culture, religion:me.religion, traits:[] });
        if (!FB.assignSettlementLordship(s, pid, 1, baron.id)) throw new Error('Fixture grant failed in ' + rid);
        barons.push(baron.id);
      });
      const rulers = Object.keys(first).map(function (form) { return FB.realmRulerCharacterSnapshot(s, first[form]); })
        .concat(chiefRealm ? [FB.realmRulerCharacterSnapshot(s, chiefRealm)] : []).filter(Boolean);
      rulers.forEach(function (c, i) {
        if (open[i] && FB.assignSettlementLordship(s, open[i], 1, c.id)) barons.push(c.id);
      });
      FB.treasurySnapshot(s);

      function forgetful() { return new Proxy({}, { set:function () { return true; } }); }
      function settle(context) {
        const accounts = s.settlementLordships.accounts;
        s.settlementLordships.accounts = {};
        try {
          FB.settleBaronyAccounts(s, 100000, context);
          return JSON.stringify(s.settlementLordships.accounts);
        } finally { s.settlementLordships.accounts = accounts; }
      }
      function run(context) {
        let asked = 0;
        FB.realmIdForRulerCharacter = function () { asked++; return lookup.apply(FB, arguments); };
        try {
          const fiscal = FB.treasurySnapshot(s, context), questions = asked;
          let levies = 0;
          const quotes = Object.keys(context.quotes).sort().map(function (key) {
            const quote = JSON.parse(JSON.stringify(context.quotes[key]));
            if (quote) levyFields.forEach(function (field) { levies += quote.amounts[field]; delete quote.amounts[field]; });
            return [key, quote];
          });
          const offices = {};
          Object.keys(fiscal.rows).forEach(function (rid) { offices[rid] = fiscal.rows[rid].publicOffices; });
          const nets = barons.map(function (id) { return T.projection(s, id, fiscal, context); });
          const sites = barons.map(function (id) { return FB.directSettlements(s, { kind:'character', id:id }, undefined, context.reads); });
          const settled = settle(context);
          const rows = JSON.stringify(fiscal.rows, function (key, value) { return key === 'publicOffices' ? undefined : value; });
          return { rows:rows, holders:JSON.stringify(fiscal.holders), quotes:JSON.stringify(quotes), nets:JSON.stringify(nets),
            sites:JSON.stringify(sites), settled:settled, offices:JSON.stringify(offices), levies:levies, asked:questions };
        } finally { FB.realmIdForRulerCharacter = lookup; }
      }
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const separate = run({ reads:{ rulers:forgetful(), sites:forgetful() } });
      const shared = run({}), accounts = run({ accountsOnly:true }), games = run({ accountsOnly:true, skipOffices:true });
      const plain = FB.treasurySnapshot(s);
      function differing(other) {
        return ['rows', 'holders', 'quotes', 'nets', 'sites', 'settled'].filter(function (key) { return other[key] !== separate[key]; });
      }
      const chief = chiefRealm && FB.realmRulerCharacterSnapshot(s, chiefRealm);
      return {
        forms:Object.keys(first), barons:barons.length, settled:Object.keys(JSON.parse(separate.settled)).length,
        shared:differing(shared), accounts:differing(accounts), games:differing(games),
        plain:JSON.stringify(plain.rows, function (key, value) { return key === 'publicOffices' ? undefined : value; }) === separate.rows,
        offices:[shared.offices === separate.offices, accounts.offices === separate.offices, games.offices],
        levies:[separate.levies > 0, shared.levies === separate.levies, accounts.levies, games.levies],
        fewer:shared.asked < separate.asked,
        // The chief of a city rules it and still holds an estate as a person.
        chief:chief ? { person:FB.settlementActor(s, { kind:'character', id:chief.id }).kind, holds:barons.indexOf(chief.id) >= 0,
          credited:!!JSON.parse(separate.settled)[chief.id], realm:FB.realmIdForRulerCharacter(s, chief) } : null,
        pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
    }, start.chief);
    expect(result.forms).toEqual(expect.arrayContaining(start.forms));
    expect(result.barons).toBeGreaterThan(start.forms.length);
    expect(result.settled).toBeGreaterThanOrEqual(start.forms.length);
    expect({ shared:result.shared, accounts:result.accounts, games:result.games, plain:result.plain })
      .toEqual({ shared:[], accounts:[], games:[], plain:true });
    expect(result.offices).toEqual([true, true, '{}']);
    expect(result.levies).toEqual([true, true, 0, 0]);
    expect(result.fewer).toBe(true);
    expect(result.chief).toEqual(start.chief ? { person:'character', holds:true, credited:true, realm:start.chief } : null);
    expect(result.pure).toBe(true);
  });
}

/* A skip may wait between the realms and lords of the season's accounts. The
   registered phase is run as the day dispatcher runs it, first whole and then
   piece by piece, with villages to grant and lords who can pay for works. */
test('accounts settled realm by realm end like accounts settled at once', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'476', code:STARTS[0].code });
  const result = await page.evaluate(function () {
    const saved = FB.save.serialize(), parts = FB.treasurySeasonParts, tech = FB.techBonus;
    const grant = FB.confirmSettlementGrant, build = FB.buildBarony, base = FBDATA.balance.settlementDomainBase;
    const phase = FB.dayPhases.list().find(function (row) { return row.id === 'play.treasurySeason'; });
    function run(inPieces) {
      FB.save.restore(JSON.parse(saved));
      const s = FB.state, root = s.settlementLordships, me = s.chars[s.player.charId], used = {};
      const counties = Object.keys(s.owner).sort().filter(function (pid) {
        const rid = FB.settlementCountyHolder(s, pid);
        if (!rid || rid === 'player' || used[rid] || FB.settlementVisibleCount(s, pid) < 4) return false;
        return used[rid] = true;
      });
      const giver = FB.settlementCountyHolder(s, counties[0]);
      if (root.counties[counties[0]]) root.counties[counties[0]].lordships = {};
      FB.invalidateSettlementLordships(s);
      FB.materializeRealmRuler(s, giver).skills.ste = 0;
      root.grantCursor = Object.keys(s.realms).filter(function (rid) {
        return rid !== 'player' && s.realms[rid].alive;
      }).sort().indexOf(giver);
      if (!FB.settlementLordship(s, counties[1], 1)) {
        const baron = FB.makeCharacter(s, { name:'Baron', station:3, born:s.date.year - 30,
          culture:me.culture, religion:me.religion, traits:[] });
        if (!FB.assignSettlementLordship(s, counties[1], 1, baron.id)) throw new Error('Fixture grant failed');
      }
      root.accounts = {};
      Object.keys(root.counties).forEach(function (pid) {
        const lordships = root.counties[pid].lordships || {};
        Object.keys(lordships).forEach(function (slot) {
          if (lordships[slot].holderId !== s.player.charId) root.accounts[lordships[slot].holderId] = { gold:10000, lastSeason:0 };
        });
      });
      s.turn = 90;
      const context = { inPieces:inPieces, unfinished:false, taxParts:{ countyLiege:-11 } };
      const order = [], seen = [], done = { grants:0, works:0 };
      let calls = 0, most = 0;
      FBDATA.buildings.account_test_work = { name:'Affordable local work', cost:5, tax:2, upkeep:1 };
      FBDATA.balance.settlementDomainBase = 1;
      FB.techBonus = function (state, key, rid) { return key === 'domain' ? 0 : tech(state, key, rid); };
      FB.confirmSettlementGrant = function () { const out = grant.apply(FB, arguments); if (out) done.grants++; return out; };
      FB.buildBarony = function () { const out = build.apply(FB, arguments); if (out) done.works++; return out; };
      // Later parts must find the accounts, grants and works finished and keep their own order.
      FB.treasurySeasonParts = parts.map(function (part, index) {
        return function (state) { order.push(index); seen.push([done.grants, done.works]); part(state); };
      });
      try {
        const realms = Object.keys(FB.treasurySnapshot(s).rows).length;
        do {
          const before = done.grants + done.works;
          context.unfinished = false;
          phase.run(s, s.player, context);
          calls++; most = Math.max(most, done.grants + done.works - before);
        } while (context.unfinished && calls < 5000);
        const state = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
        // The season is settled once, also when it is asked for in pieces again.
        context.unfinished = false;
        phase.run(s, s.player, context);
        return { calls:calls, realms:realms, most:most, grants:done.grants, works:done.works, order:order,
          late:seen.every(function (row) { return row[0] === done.grants && row[1] === done.works; }),
          period:s.treasuryAccounting.lastSettledSeason, state:state, rng:rng, uid:uid,
          repeated:!context.unfinished && state === JSON.stringify(s) && rng === FB.getRngState() };
      } finally {
        delete FBDATA.buildings.account_test_work;
        FBDATA.balance.settlementDomainBase = base; FB.techBonus = tech;
        FB.confirmSettlementGrant = grant; FB.buildBarony = build; FB.treasurySeasonParts = parts;
      }
    }
    const whole = run(false), pieces = run(true);
    return { whole:whole.calls, pieces:pieces.calls, realms:pieces.realms, most:pieces.most,
      grants:[whole.grants, pieces.grants], works:[whole.works, pieces.works],
      parts:parts.map(function (part, index) { return index; }), orders:[whole.order, pieces.order],
      late:whole.late && pieces.late, periods:[whole.period, pieces.period],
      repeated:whole.repeated && pieces.repeated,
      same:whole.state === pieces.state && whole.rng === pieces.rng && whole.uid === pieces.uid };
  });
  expect(result.whole).toBe(1);
  expect(result.realms).toBeGreaterThan(1);
  expect(result.pieces).toBeGreaterThan(result.realms);
  expect(result.grants[1]).toBeGreaterThan(1);
  expect(result.works[1]).toBeGreaterThan(0);
  expect(result.grants[0]).toBe(result.grants[1]);
  expect(result.works[0]).toBe(result.works[1]);
  expect(result.parts.length).toBeGreaterThan(1);
  expect(result.orders).toEqual([result.parts, result.parts]);
  expect(result).toMatchObject({ most:1, late:true, periods:[1, 1], repeated:true, same:true });
});
