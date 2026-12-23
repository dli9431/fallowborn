'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/eras.js', 'data/government_ladders.js', 'data/political_institutions.js',
  'data/assembly_polities.js', 'data/aristocratic_courts.js', 'data/civic_profiles.js',
  'data/ecclesiastical_profiles.js', 'data/mobile_confederations.js', 'data/map_data.js', 'data/technology.js',
  'js/station.js', 'js/governments.js', 'js/government_lineage.js', 'js/government_assembly.js',
  'js/government_administration.js', 'js/government_aristocracy.js', 'js/civic_strategies.js',
  'js/ecclesiastical_strategies.js', 'js/progression.js', 'js/actions.js', 'js/lordships.js',
  'js/balance.js', 'js/mods.js', 'js/ui_modals.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const before = require('../fixtures/authoring/government-ladder-baseline.json');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-ladder-' + name + '.json'), 'utf8');
}

/* One recorded row with the recorded changes laid over it. */
function changed(row, changes) {
  const out = Object.assign({}, row);
  changes.forEach(function (change) {
    if (!change) return;
    Object.keys(change).forEach(function (key) { if (key !== 'no') out[key] = change[key]; });
    out.yes = out.yes.filter(function (name) { return (change.no || []).indexOf(name) < 0; });
  });
  out.yes = out.yes.slice().sort();
  return out;
}

function expectedRanks(ladderId, era) {
  const rule = before.governments[ladderId];
  return {
    bands:before.ladders[rule.full || before.eras[era]].map(function (row, rank) {
      const out = changed(row, [rule.every, (rule.bands || {})[rank]]);
      return Object.assign(out, { used:true, order:rank, eligibilityTier:rank, social:Math.min(rank, 4),
        realm:Math.max(0, rank - 3), previous:Math.max(0, rank - 1), next:out.promotion ? out.promotion.next : null });
    }),
    ranks:before.ranks.map(function (row, rank) {
      return Object.assign(changed(row, [(rule.ranks || {})[rank]]), { order:rank });
    })
  };
}

test('every rank of every bundled government keeps its steps and permissions in every era',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const S = FB.station, R = FB.realmRank, forms = {}, values = {};
      const realmNames = ['isCounty', 'isDuchy', 'isKingdom', 'isEmpire', 'isTerritorial', 'isDucal', 'isRoyal', 'isImperial'];
      Object.keys(FBDATA.governmentForms).forEach(function (formId) {
        forms[formId] = FBDATA.governmentForms[formId].ladder;
        Object.keys(FBDATA.eras).forEach(function (era) {
          const whole = S.definition({ tier:0, formId:formId, era:era }, null);
          values[formId + '/' + era] = {
            bands:[0, 1, 2, 3, 4, 5, 6, 7].map(function (tier) {
              const o = { tier:tier, formId:formId, era:era }, row = whole.bands[tier];
              return { used:S.has(o, 'used', null), order:row.order, eligibilityTier:row.eligibilityTier,
                social:S.socialClass(o, null), realm:S.realmRank(o, null), previous:S.previous(o, null),
                next:S.next(o, null), role:S.societalRole(o, null), succession:S.succession(o, null),
                promotion:S.promotion(o, null),
                yes:S.meanings.filter(function (name) { return S[name](o, null); }).sort() };
            }),
            ranks:[0, 1, 2, 3, 4].map(function (rank) {
              const o = { rank:rank, formId:formId, era:era };
              return { order:whole.ranks[rank].order, tier:R.tier(o, null),
                yes:realmNames.filter(function (name) { return R[name](o, null); }).sort() };
            })
          };
        });
      });
      return { forms:forms, values:values, eras:Object.keys(FBDATA.eras),
        social:Object.keys(FBDATA.governmentLadders).filter(function (id) {
          const own = FBDATA.governmentLadders[id].social;
          return own && JSON.stringify(own) !== JSON.stringify(FBDATA.stationLadders.feudal.social);
        }),
        faults:FB.governments.validate().concat(FB.validateEraData()),
        review:FBDATA.techImpactReviews.features.government_ladders.mode };
    });
    expect(result.forms).toEqual(before.forms);
    expect(result.eras.sort()).toEqual(Object.keys(before.eras).sort());
    Object.keys(before.forms).forEach(function (formId) {
      Object.keys(before.eras).forEach(function (era) {
        expect(result.values[formId + '/' + era], formId + ' in ' + era)
          .toEqual(expectedRanks(before.forms[formId], era));
      });
    });
    expect(result.social).toEqual([]);
    expect(result.faults).toEqual([]);
    expect(result.review).toBe('none');
  });

test('a JSON mod gives an existing government a new ladder and changes the county numbers everywhere',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('wardens'));
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      FB.game.setPaused(true);
      const s = FB.state, p = s.player, pid = p.provinceId, S = FB.station, out = {};
      out.form = S.context(p, s).formId;
      out.ranks = [2, 3, 4].map(function (tier) {
        return [S.isLanded(tier, s), S.mayAdministerJustice(tier, s), S.succession(tier, s), S.promotion(tier, s).route];
      });

      // An established gentle house in the wait after a barony petition.
      s.dev[pid] = 8;
      FB.rememberSettlementSites(s, pid);
      Object.assign(p, { tier:2, gold:10000, prestige:1000, piety:0, travel:null, gentryGeneration:0,
        lineDepth:Math.max(1, p.lineDepth || 1) });
      const lord = { kind:'character', id:FB.getRole(s, 'lord', true).id };
      FB.adjustStanding(s, lord, 100 - FB.standingOf(s, lord), 'test:government_ladders');
      out.barony = [89, 90].map(function (days) {
        p.cooldowns = { petition_barony:s.turn - days };
        return FB.rankElevationStatus(s, null, { route:'barony' }).reason;
      });

      // A landed baron whose king has one county to spare.
      Object.assign(p, { tier:3, provs:[], cooldowns:{} });
      const countId = FB.settlementCountyHolder(s, pid);
      const kingId = Object.keys(s.realms).sort().find(function (rid) {
        return rid !== countId && s.realms[rid].alive && s.realms[rid].rank >= 2 && FB.realmRulerCharacterSnapshot(s, rid);
      });
      s.realms[countId].rank = 1; s.realms[countId].liege = kingId; s.realms[kingId].liege = null;
      p.liege = countId;
      const lands = Object.keys(s.owner).sort().filter(function (id) {
        return id !== pid && FB.world.sitesByProv[id];
      }).slice(0, 2);
      s.realms[kingId].capital = lands[0];
      lands.forEach(function (id) { s.holder[id] = kingId; s.owner[id] = kingId; });
      s.owner[pid] = kingId;
      FB.invalidateSettlementLordships(s);
      FB.assignSettlementLordship(s, pid, 1, p.charId);
      function ask(prestige, standing, days) {
        p.prestige = prestige;
        p.cooldowns = days === undefined ? {} : { petition_liege:s.turn - days };
        FB.setRealmRulerStanding(s, kingId, standing);
        const q = FB.rankElevationStatus(s, null, { route:'county', county:lands[1] });
        return [q.eligible, q.reason];
      }
      out.county = [ask(1000, 29), ask(249, 30), ask(1000, 30, 719), ask(1000, 30, 720)];
      p.fabricatedClaims = {};
      p.fabricatedClaims[pid] = { pid:pid, madeTurn:s.turn };
      window.ladderFixture = { pid:pid, kingId:kingId };
      FB.ui.showCountyChallenge(pid);
      return out;
    });
    expect(result.form).toBe('territorial');
    expect(result.ranks).toEqual([[false, false, 'dynastic', 'barony'], [true, false, 'personal', 'county'],
      [true, true, 'dynastic', 'higher']]);
    expect(result.barony).toEqual(['You may try again in 1 days.', '']);
    expect(result.county).toEqual([
      [false, 'You need 30 Standing with the granting ruler (now 29).'],
      [false, 'You need at least 250 prestige (now 249).'],
      [true, 'You may try again in 1 days.'],
      [true, '']
    ]);
    await expect(page.locator('#genmodal')).toContainText('requires a county claim and 30 Standing');
    await expect(page.locator('#genmodal')).toContainText('retry after 720 days');
    const consent = await page.evaluate(function () {
      const s = FB.state, f = window.ladderFixture;
      return [29, 30].map(function (standing) {
        delete s.settlementLordships.countyConsentTurn;
        FB.setRealmRulerStanding(s, f.kingId, standing);
        return FB.requestCountyChallenge(s, FB.countyChallengeQuote(s, f.pid));
      });
    });
    expect(consent).toEqual([{ accepted:false }, { accepted:true }]);
  });

test('a JSON mod adds a government with its own ladder, and a household rises by it',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('river'));
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      FB.game.setPaused(true);
      const s = FB.state, p = s.player, S = FB.station, rid = S.rulerRealm(s), out = {};
      // A Frankish household has no rise path in 867, so the government's ladder decides.
      s.chars[p.charId].culture = 'frankish';
      FB.setPlayerTier(s, 1);
      Object.assign(p, { gold:59, prestige:3, piety:0, travel:null });
      out.ordinary = [S.promotion(p, s).route, S.isLanded(3, s)];
      out.moved = FB.authoritySetGovernment(s, rid, 'river_council_example');
      out.form = S.context(p, s).formId;
      out.lord = [S.isLanded(3, s), S.isFreeUnlanded(3, s), S.societalRole(3, s), S.promotion(3, s)];
      out.count = [S.isLanded(4, s), S.promotion(4, s).route];
      out.ruler = FB.realmRank.tier({ rank:1, formId:out.form }, s);
      out.poor = FB.rankElevationStatus(s).reason;
      p.gold = 60;
      const state = JSON.stringify(s), rng = FB.getRngState(), q = FB.rankElevationStatus(s);
      out.quote = [q.ready, q.route, q.targetTier, q.cost, state === JSON.stringify(s) && rng === FB.getRngState()];
      out.claimed = FB.attemptRankElevation(s, 'standing', FB.rankElevationContext(s, q)).claimed;
      out.after = [p.tier, p.gold, p.prestige, S.next(p, s), S.succession(p, s)];
      out.faults = FB.governments.validate();
      return out;
    });
    expect(result.ordinary).toEqual(['manor', true]);
    expect(result.moved).toBe(true);
    expect(result.form).toBe('river_council_example');
    expect(result.lord).toEqual([false, true, 'gentry', null]);
    expect(result.count).toEqual([true, 'higher']);
    expect(result.ruler).toBe(3);
    expect(result.poor).toBe('Meet every requirement in at least one recognition route.');
    expect(result.quote).toEqual([true, 'standing', 2, { gold:12, prestige:3, piety:0 }, true]);
    expect(result.claimed).toBe(true);
    expect(result.after).toEqual([2, 48, 0, null, 'personal']);
    expect(result.faults).toEqual([]);
  });

test('malformed ladders are refused without a change, and only authored ladders mark a mod signature',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (text) {
      const mod = JSON.parse(text), out = { accepted:[] };
      const live = JSON.stringify([FBDATA.governmentLadders, FBDATA.governmentForms, FBDATA.balance]);
      function refused(id, candidate, root) {
        const errors = FB.mods.validate(candidate);
        if (!errors.length || errors.join(' ').indexOf(root) < 0) out.accepted.push([id, errors]);
      }
      const rows = {
        missing:null, list:[], unknownTable:{ offices:{} }, unknownRank:{ bands:{ 8:{ isLanded:true } } },
        unknownField:{ bands:{ 3:{ mayFly:true } } }, notBoolean:{ bands:{ 3:{ isLanded:'yes' } } },
        code:{ bands:{ 1:{ promotion:{ route:'script', next:2 } } } },
        noTarget:{ bands:{ 1:{ promotion:{ route:'manor' } } } },
        noCost:{ bands:{ 1:{ promotion:{ route:'standing', next:2, paths:[{ wealth:1 }] } } } },
        negativeCost:{ bands:{ 1:{ promotion:{ route:'standing', next:2, cost:{ gold:-1, prestige:0, piety:0 }, paths:[{ wealth:1 }] } } } },
        officeText:{ bands:{ 1:{ promotion:{ route:'standing', next:2, cost:{ gold:0, prestige:0, piety:0 }, officeHolder:'yes', paths:[{ wealth:1 }] } } } },
        unknownRole:{ bands:{ 1:{ promotion:{ route:'standing', next:2, cost:{ gold:0, prestige:0, piety:0 }, paths:[{ roles:['pilot'] }] } } } },
        unknownSource:{ bands:{ 1:{ promotion:{ route:'standing', next:2, cost:{ gold:0, prestige:0, piety:0 }, paths:[{ source:'no_such_source' }] } } } }
      };
      Object.keys(rows).forEach(function (id) {
        refused(id, { governmentLadders:{ broken_example:rows[id] } }, 'governmentLadders');
      });
      refused('table', { governmentLadders:[] }, 'governmentLadders');
      ['inherited_ladder', 'engine_default', 'Bad id'].forEach(function (id) {
        const ladders = {};
        ladders[id] = { bands:{} };
        refused(id, { governmentLadders:ladders }, 'governmentLadders');
      });
      refused('unknownLadder', { governmentForms:mod.governmentForms }, 'river_council_example');
      refused('countyText', { balance:{ countyPrestige:'many' } }, 'countyPrestige');
      out.valid = FB.mods.validate(mod);
      out.pure = live === JSON.stringify([FBDATA.governmentLadders, FBDATA.governmentForms, FBDATA.balance]);
      try { FB.governments.register('ladder', 'local_standing', { bands:{} }); }
      catch (error) { out.duplicate = error.message; }

      FB.mods.apply({ name:'Metadata only' });
      const plain = FB.mods.sig();
      FBDATA.governmentLadders.e2e_native = { bands:{} };
      FB.mods.apply({ name:'Metadata only' });
      out.native = FB.mods.sig() === plain;
      FB.mods.apply(mod);
      out.authored = FB.mods.sig() !== plain;
      out.resolved = FB.governments.resolve('river_council_example').strategies.ladder;
      return out;
    }, fixtureText('river'));
    expect(result.accepted).toEqual([]);
    expect(result.valid).toEqual([]);
    expect(result.pure).toBe(true);
    expect(result.duplicate).toBe('Duplicate ladder strategy local_standing.');
    expect(result.native).toBe(true);
    expect(result.authored).toBe(true);
    expect(result.resolved).toBe('river_council_example');
  });
