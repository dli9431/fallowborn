'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_powers.js', 'js/governments.js', 'js/starts.js', 'js/model.js',
  'data/government_powers.js', 'data/government_powers_kings.js', 'data/government_powers_church.js',
  'data/bookmark_church_rulers.js', 'data/bookmark_manifest.js', 'data/cultures.js', 'data/government_rollout.js',
  'data/starts_rulers_568.js', 'data/starts_clovis_493.js', 'data/starts_church_rulers.js',
  'data/starts.js', 'data/starts_rulers_568_east.js', 'data/starts_634_rulers.js', 'data/starts_rulers_711.js',
  'data/starts_rulers_800.js', 'data/starts_york_wessex_867.js', 'data/starts_claimants_1066.js',
  'data/starts_western_rulers_1096.js', 'data/starts_tuscany_1096.js', 'data/bookmark_1204_terrain.js',
  'data/starts_frederick_1241.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

/* What the realm of each of these ruler starts holds when its date opens. */
const E = 'early_king_choices';
const SETS = {
  frankish:{ brother_kings:'frankish_brother_kings', king_choices:E, realm_division:'frankish_division',
    royal_warband:'early_royal_warband', shared_spoils:'early_shared_spoils', travelling_court:'early_travelling_court' },
  clovis:{ brother_kings:'clovis_heirs_as_kings', king_choices:E, realm_division:'clovis_heirs_divide',
    royal_warband:'early_royal_warband', shared_spoils:'early_shared_spoils', travelling_court:'early_travelling_court' },
  church:{ church_choices:'religious_choices', church_factions:'religious_factions', church_lands:'religious_lands',
    church_peace:'religious_peace', church_sanctuary:'religious_sanctuary', lay_protector:'religious_protector',
    pilgrim_care:'religious_pilgrims' }
};
const RULERS = {
  '476':{ odoacer_476:'none', syagrius_476:'none' },
  '493':{ clovis_493:'clovis' },
  '568':{ sigebert_568:'frankish', chilperic_568:'frankish', guntram_568:'frankish', justin_568:'none', khosrow_568:'none' },
  '634':{ heraclius_634:'none', umar_634:'none' },
  '711':{ roderic_711:'none', tariq_711:'none' },
  '800':{ charlemagne_800:'none', louis_800:'none' },
  '867':{ aethelred_wessex_867:'none', halfdan_york_867:'none' },
  '1066':{ william_1066:'none', harald_1066:'none' },
  '1096':{ godfrey_1096:'none', matilda_1096:'none' },
  '1204':{ innocent_1204:'church', muhammad_1204:'none' },
  '1241':{ konrad_cologne_1241:'church', judenta_zurich_1241:'church', frederick_1241:'none' }
};

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* Every bundled start date, observed at its default revision. Each case lists
   the living realms that hold a government power, the row behind each power and
   the ruler starts of that date, and checks the rules the bundled rows keep. */
const BOOKMARKS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const EARLY = ['royal_warband', 'shared_spoils', 'travelling_court', 'realm_division', 'brother_kings', 'king_choices'];
const CHURCH = ['church_lands', 'lay_protector', 'church_peace', 'church_sanctuary', 'pilgrim_care', 'church_factions',
  'church_choices'];

BOOKMARKS.forEach(function (bookmark) {
  test('in ' + bookmark + ' each realm holds only the powers its government, people, faith and year allow',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      await page.evaluate(function (bookmark) {
        FBDATA.bookmarks[bookmark].hidden = false;
        return new Promise(function (resolve, reject) {
          FB.activateBookmark(bookmark, null, function (error) { if (error) reject(error); else resolve(); });
        });
      }, bookmark);
      const result = await page.evaluate(function (input) {
        const bookmark = input.bookmark, early = input.early, church = input.church;
        FB.game.pending = { bookmarkId:bookmark, seed:'POWERS-STARTS' };
        if (FB.game.startObserve() === false) throw new Error(JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
        FB.game.setPaused(true);
        const s = FB.state, P = FB.governmentPowers, year = s.date.year;
        const before = JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]);
        function rows(rid) {
          const powers = P.forRealm(s, rid), out = {};
          Object.keys(powers).sort().forEach(function (power) { out[power] = powers[power].rowId; });
          return out;
        }
        const table = {}, broken = [], counts = {};
        let realms = 0;
        Object.keys(s.realms).sort().forEach(function (rid) {
          const realm = s.realms[rid];
          if (!realm.alive || rid === 'player') return;
          realms++;
          const held = rows(rid), names = Object.keys(held), who = P.rulerOf(s, rid) || {};
          const tradition = who.cultureId ? FB.cultureValue(s, who.cultureId, 'tradition').value : null;
          const lineage = who.cultureId ? FB.cultureLineage(who.cultureId, s) : [];
          const faiths = who.faithId ? FB.faithLineage(who.faithId, s) : [];
          const king = ['regnum', 'lineage_kingship'].indexOf(who.formId) >= 0 && year <= 1000;
          const people = ['west_european', 'celtic'].indexOf(tradition) >= 0 || lineage.indexOf('lombard') >= 0;
          function wrong(why) { broken.push([rid, why, who.formId, who.cultureId, tradition, who.faithId, names]); }
          const earlyHeld = names.filter(function (power) { return early.indexOf(power) >= 0; });
          const churchHeld = names.filter(function (power) { return church.indexOf(power) >= 0; });
          if (earlyHeld.length && !king) wrong('early power without a kingdom before 1000');
          if (earlyHeld.length && !people) wrong('early power for another people');
          if (held.king_choices && earlyHeld.length < 2) wrong('choices with nothing to use them on');
          if (king && people && !(held.royal_warband && held.shared_spoils && held.king_choices)) wrong('a kingdom left out');
          if (churchHeld.length && who.formId !== 'ecclesiastical_principality') wrong('church power without a church office');
          if (held.church_peace && (faiths.indexOf('catholic') < 0 || year < 989)) wrong('peace outside its faith or years');
          if (names.length !== earlyHeld.length + churchHeld.length) wrong('a power this batch does not know');
          if (!names.length) return;
          table[rid] = held;
          names.forEach(function (power) { counts[power] = (counts[power] || 0) + 1; });
        });
        // Ruler starts of this date and what their realm holds now.
        const starts = {};
        FBDATA.startScenarios.filter(function (row) {
          return row.rulerRealmId && (row.bookmarkIds || []).indexOf(bookmark) >= 0;
        }).forEach(function (row) {
          const realm = s.realms[row.rulerRealmId];
          starts[row.id] = { realm:row.rulerRealmId,
            powers:realm && realm.alive ? Object.keys(rows(row.rulerRealmId)).sort() : 'absent' };
        });
        return { year:year, revision:s.start && s.start.revision || null, realms:realms, table:table, counts:counts,
          starts:starts, broken:broken, faults:P.faults(FBDATA.governmentPowers),
          pure:before === JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]) };
      }, { bookmark:bookmark, early:EARLY, church:CHURCH });
      // The listing for the handoff and for a reviewer reading the run.
      console.log('POWERS-START ' + bookmark + ' ' + JSON.stringify({ year:result.year, revision:result.revision,
        realms:result.realms, counts:result.counts, starts:result.starts, table:result.table }));
      expect(result.faults).toEqual([]);
      expect(result.pure).toBe(true);
      expect(result.realms).toBeGreaterThan(5);
      expect(result.broken).toEqual([]);
      if (result.year > 1000) {
        EARLY.forEach(function (power) { expect(result.counts[power] || 0, power).toBe(0); });
      }
      function key(rows) {
        return JSON.stringify(Object.keys(rows).sort().map(function (power) { return [power, rows[power]]; }));
      }
      function setOf(rows) {
        return Object.keys(SETS).filter(function (name) { return key(SETS[name]) === key(rows); })[0] || key(rows);
      }
      const rulers = {};
      Object.keys(RULERS[bookmark] || {}).forEach(function (id) {
        const row = result.starts[id];
        rulers[id] = !row ? 'no start' : row.powers === 'absent' ? 'absent' :
          row.powers.length ? setOf(result.table[row.realm]) : 'none';
      });
      expect(rulers).toEqual(RULERS[bookmark] || {});
    });
});
