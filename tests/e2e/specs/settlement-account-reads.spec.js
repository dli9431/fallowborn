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
  'data/aristocratic_courts.js', 'data/civic_profiles.js'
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
