'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/authority.js', 'js/politics.js', 'js/office_mandates.js', 'js/institutions.js',
  'js/religious_institutions.js', 'js/model.js', 'js/lordships.js', 'js/save.js',
  'data/political_institutions.js', 'data/office_mandates.js', 'data/bookmark_476.js',
  'data/bookmark_476_italy.js', 'data/bookmark_476_dalmatia_east.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');

const CODE = 'RECORDS476-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian';

/* The authority file reads recognitions, claimants and rights in place. What it
   hands out stays a copy, and a replaced query still answers every reader. */
test('authority answers are detached copies of the records read in place', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'476', code:CODE });
  const result = await page.evaluate(function () {
    const s = FB.state, Q = FB.political, me = { kind:'character', id:s.player.charId };
    const terms = { provision:true, protection:true, courts:true, tolerance:true, taxRelief:true };
    FB.localInstitutionSettle(s, 'salona_council', { kind:'realm', id:'croatia' }, terms);
    s.player.prestige = 200;
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    function poison(value) {
      if (!value || typeof value !== 'object') return;
      Object.keys(value).forEach(function (key) {
        if (value[key] && typeof value[key] === 'object') poison(value[key]);
        else value[key] = 'poison';
      });
    }
    function detached(read) {
      const first = read(), text = JSON.stringify(first);
      poison(first);
      return before === JSON.stringify(s) && text === JSON.stringify(read());
    }
    const subjects = [], actors = [];
    s.authority.recognitions.forEach(function (row) {
      if (!subjects.some(function (v) { return v.kind === row.subject.kind && v.id === row.subject.id; })) subjects.push(row.subject);
    });
    s.authority.rights.forEach(function (row) {
      if (!actors.some(function (v) { return v.kind === row.beneficiary.kind && v.id === row.beneficiary.id; })) actors.push(row.beneficiary);
    });
    let recognitions = 0, mandates = 0, claims = 0, claimsMatch = true;
    const copies = subjects.every(function (subject) {
      recognitions += Q.legitimacy(s, subject).length;
      return detached(function () { return Q.legitimacy(s, subject); }) &&
        ['court','religious_head','community','command'].every(function (mandate) {
          const rows = FB.legitimacyByMandate(s, subject, null, mandate);
          mandates += rows.length;
          return JSON.stringify(rows) === JSON.stringify(Q.legitimacy(s, subject).filter(function (row) {
            return FB.legitimacySourceHasMandate(row.source, mandate);
          })) && detached(function () { return FB.legitimacyByMandate(s, subject, null, mandate); });
        });
    });
    const rights = actors.every(function (actor) {
      const all = Q.territorialClaims(s, actor);
      const expected = Q.rights(s, actor).filter(function (row) {
        return row.effective && row.power === 'peace' && row.scope.kind === 'county';
      });
      claims += all.length;
      claimsMatch = claimsMatch && JSON.stringify(all) === JSON.stringify(expected) && all.every(function (row) {
        return JSON.stringify(Q.territorialClaims(s, actor, row.scope.id)) === JSON.stringify(expected.filter(function (other) {
          return other.scope.id === row.scope.id;
        }));
      });
      return detached(function () { return Q.territorialClaims(s, actor); }) && detached(function () { return Q.rights(s, actor); });
    });
    const claimants = FB.officeClaimants(s), mandate = FB.officeRecognitionMandates(s, me)[0] || null;
    const quoted = claimants.every(function (claim) {
      return detached(function () { return FB.officeClaimQuote(s, me, claim, mandate, 'recognize'); });
    });
    return { recognitions:recognitions, mandates:mandates, claims:claims, claimsMatch:claimsMatch, copies:copies, rights:rights,
      claimants:claimants.length, evidence:claimants.reduce(function (sum, row) { return sum + row.legitimacy.length + row.history.length; }, 0),
      listed:detached(function () { return FB.officeClaimants(s); }), quoted:quoted,
      pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  });
  expect(result.recognitions).toBeGreaterThan(0);
  expect(result.mandates).toBeGreaterThan(0);
  expect(result.claims).toBeGreaterThan(0);
  expect(result.claimants).toBeGreaterThan(1);
  expect(result.evidence).toBeGreaterThan(0);
  expect(result).toMatchObject({ claimsMatch:true, copies:true, rights:true, listed:true, quoted:true, pure:true });
});

test('a season and an owner write come out the same from records and from copies', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'476', code:CODE });
  const result = await page.evaluate(function () {
    const Q = FB.political, legitimacy = Q.legitimacy, publish = FB.publishEventMoment;
    const saved = FB.save.serialize();
    function run(copied) {
      FB.save.restore(JSON.parse(saved));
      const s = FB.state, moments = [];
      let asked = 0;
      if (copied) Q.legitimacy = function () { asked++; return legitimacy.apply(this, arguments); };
      FB.publishEventMoment = function (state, id, detail) {
        moments.push([id, JSON.stringify(detail)]);
        return publish.apply(this, arguments);
      };
      try {
        // One recognition ends by its term in the season, another is withdrawn in one owner write.
        const active = s.authority.recognitions.filter(function (row) { return row.status === 'active'; });
        const byzantium = active.find(function (row) { return row.subject.id === FB.realmRulerCharacterSnapshot(s, 'byzantium').id; }) || active[0];
        s.turn = 90; byzantium.endTurn = 90;
        FB.authoritySeason(s);
        const later = s.authority.recognitions.filter(function (row) { return row.status === 'active'; });
        FB.withLegitimacyMoments(s, function () {
          later.forEach(function (row) { FB.authorityRecognitionTransition(s, row.id, 'revoke'); });
        });
        return { state:JSON.stringify(s), moments:JSON.stringify(moments), asked:asked,
          bands:moments.filter(function (row) { return row[0] === 'legitimacy_band_changed'; }).length,
          rng:FB.getRngState(), uid:FB.getUidCounter(), withdrawn:later.length };
      } finally { Q.legitimacy = legitimacy; FB.publishEventMoment = publish; }
    }
    const records = run(false), copies = run(true);
    return { state:records.state === copies.state, moments:records.moments === copies.moments,
      random:records.rng === copies.rng && records.uid === copies.uid,
      bands:records.bands, withdrawn:records.withdrawn, asked:copies.asked };
  });
  expect(result).toMatchObject({ state:true, moments:true, random:true });
  expect(result.withdrawn).toBeGreaterThan(0);
  expect(result.bands).toBeGreaterThan(0);
  expect(result.asked).toBeGreaterThan(0);
});
