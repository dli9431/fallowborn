'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/authority.js', 'js/politics.js', 'js/office_mandates.js', 'js/institutions.js',
  'js/religious_institutions.js', 'js/model.js', 'js/lordships.js', 'js/save.js',
  'js/world.js', 'js/events.js', 'js/day_phases.js', 'js/government_church_lands.js', 'js/government_church_peace.js',
  'js/government_church_factions.js', 'js/government_church_ai.js', 'data/political_institutions.js', 'data/office_mandates.js', 'data/bookmark_476.js',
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

/* A skip may wait between two courts. The registered phase is run as the day
   dispatcher runs it, first whole and then piece by piece. */
test('a season done court by court ends like one done at once', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'476', code:CODE });
  const result = await page.evaluate(function () {
    const saved = FB.save.serialize(), season = FB.authoritySeason, parts = FB.authoritySeasonParts;
    const phase = FB.dayPhases.list().find(function (row) { return row.id === 'play.authoritySeason'; });
    function run(inPieces) {
      FB.save.restore(JSON.parse(saved));
      const s = FB.state, order = [], context = { inPieces:inPieces, unfinished:false };
      let calls = 0, early = false;
      FB.materializeRealmRuler(s, 'croatia').skills.dip = 10; // able to fill an office
      s.turn = 90;
      const courts = FB.officeCourts(s).filter(function (court) {
        const form = FB.governments.forRealm(s, court.id);
        return form && typeof form.use.ai.offices === 'function';
      }).length;
      FB.authoritySeason = function () { calls++; return season.apply(FB, arguments); };
      // Later parts must find every court settled and keep their own order.
      FB.authoritySeasonParts = parts.map(function (part, index) {
        return function (state) { order.push(index); part(state); };
      });
      do {
        context.unfinished = false;
        phase.run(s, s.player, context);
        if (context.unfinished && calls <= courts && order.length) early = true;
      } while (context.unfinished && calls < 5000);
      const appointed = s.authority.appointments.filter(function (row) {
        return row.institutionId === 'croatia' && FBDATA.authorityOffices[row.officeId].appointment && row.startTurn === 90;
      }).length;
      return { calls:calls, courts:courts, early:early, order:order, appointed:appointed, period:s.officeCourtPeriod,
        state:JSON.stringify(s), rng:FB.getRngState(), uid:FB.getUidCounter() };
    }
    try {
      const whole = run(false), pieces = run(true);
      return { whole:whole.calls, pieces:pieces.calls, courts:pieces.courts, early:pieces.early,
        parts:parts.map(function (part, index) { return index; }), orders:[whole.order, pieces.order],
        appointed:[whole.appointed, pieces.appointed], periods:[whole.period, pieces.period],
        same:whole.state === pieces.state && whole.rng === pieces.rng && whole.uid === pieces.uid };
    } finally { FB.authoritySeason = season; FB.authoritySeasonParts = parts; }
  });
  expect(result.whole).toBe(1);
  expect(result.courts).toBeGreaterThan(1);
  expect(result.pieces).toBeGreaterThan(result.courts);
  expect(result.parts.length).toBeGreaterThan(0);
  expect(result.orders).toEqual([result.parts, result.parts]);
  expect(result).toMatchObject({ early:false, appointed:[1, 1], periods:[1, 1], same:true });
});

/* Issuers, contract parties and appointers only have to exist. A replaced actor
   query answers in full instead, so both readings must agree on each of them.
   It restores the campaign for the second reading, so it keeps a fresh page. */
test('issuers, parties and appointers are found alive as the complete actor finds them', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'476', code:CODE });
  const result = await page.evaluate(function () {
    const Q = FB.political, actor = Q.actor, saved = FB.save.serialize();
    function run(complete) {
      FB.save.restore(JSON.parse(saved));
      const s = FB.state, me = { kind:'character', id:s.player.charId }, out = {};
      let asked = 0;
      if (complete) Q.actor = function () { asked++; return actor.apply(this, arguments); };
      try {
        const issuer = 'byzantium', other = Object.keys(s.realms).find(function (id) {
          return id !== issuer && id !== 'player' && s.realms[id].alive;
        });
        const proof = FB.authorityRecognize(s, { source:'imperial_commission', issuer:Q.realmReference(issuer), subject:me });
        s.authority.contracts.push({ id:'staged_contract', status:'active', patronRealmId:issuer, federateRealmId:other,
          endTurn:s.turn + 90, succession:{ patron:FB.realmRulerGeneration(s, issuer), federate:FB.realmRulerGeneration(s, other) } });
        const read = function () {
          return { proof:Q.legitimacy(s, me).some(function (row) { return row.id === proof.id; }),
            contract:Q.contract(s, 'staged_contract').effective };
        };
        const closed = function (id) {
          s.realms[id].alive = false; FB.invalidateRealmCache();
          const answer = read();
          s.realms[id].alive = true; FB.invalidateRealmCache();
          return answer;
        };
        out.living = read(); out.closedIssuer = closed(issuer); out.closedParty = closed(other);
        s.authority.contracts.pop();
        // A death elsewhere settles the ledger: one contested office has lost its appointer.
        const office = s.authority.appointments.find(function (row) {
          return row.status === 'active' && !row.publicTerms && !row.mandate && row.endTurn === null && row.scope.kind === 'realm' &&
            row.appointer && row.appointer.kind === 'realm' && s.realms[row.appointer.id] && s.realms[row.appointer.id].alive;
        });
        ['kept', 'lost'].forEach(function (name) {
          const row = JSON.parse(JSON.stringify(office));
          row.id = 'staged_' + name; row.status = 'contested';
          if (name === 'lost') row.appointer = Q.realmReference('no_such_realm');
          s.authority.appointments.push(row);
        });
        const courtier = Object.keys(s.chars).map(function (id) { return s.chars[id]; }).find(function (c) {
          return !c.dead && c.royalLine && c.royalLine.realmId !== office.institutionId &&
            !FB.isReigningRealmRuler(s, c) && !FB.courtRecordRetained(s, c);
        });
        FB.killChar(s, courtier);
        const status = function (id) { return s.authority.appointments.find(function (row) { return row.id === id; }).status; };
        out.offices = [status('staged_kept'), status('staged_lost')];
        return { out:out, asked:asked, state:JSON.stringify(s), rng:FB.getRngState(), uid:FB.getUidCounter() };
      } finally { Q.actor = actor; }
    }
    const scalar = run(false), complete = run(true);
    return { scalar:scalar.out, complete:complete.out, asked:complete.asked, state:scalar.state === complete.state,
      random:scalar.rng === complete.rng && scalar.uid === complete.uid };
  });
  const expected = { living:{ proof:true, contract:true }, closedIssuer:{ proof:false, contract:false },
    closedParty:{ proof:true, contract:false }, offices:['contested', 'expired'] };
  expect(result.scalar).toEqual(expected);
  expect(result.complete).toEqual(expected);
  expect(result).toMatchObject({ state:true, random:true });
  expect(result.asked).toBeGreaterThan(0);
});
