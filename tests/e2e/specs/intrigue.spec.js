'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/save.js', 'js/save_v4.js',
  'js/intrigue.js',
  'js/agency.js',
  'js/justice.js',
  'js/ui_modals.js',
  'data/intrigue.js',
  'js/lexicon.js',
  'data/lexicons.js',
  'data/events_council.js',
  'data/events_intrigue.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
});

test('hostile targets stay in scope and method previews use the named math',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.traits = [];
      me.skills.int = 10;
      me.skills.mar = 6;
      const home = FB.world.byId[s.player.provinceId];
      const target = FB.makeCharacter(s, {
        name:'Exact Target', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:3, traitsN:0
      });
      target.traits = [];
      target.skills.int = 4;
      target.opinion = 0;
      const outsidePid = Object.keys(s.owner).filter(function (pid) {
        return FB.topRealm(s, s.owner[pid]) !== FB.playerRealmId(s);
      })[0];
      const outside = FB.makeCharacter(s, {
        name:'Foreign Target', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0, homeProvinceId:outsidePid
      });
      outside.homeProvinceId = outsidePid;
      const targets = FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination);
      const exact = targets.filter(function (option) {
        return option.characterId === target.id;
      })[0];
      const careful = FB.intriguePreview(s, 'assassination', exact.context,
        'careful');
      const bought = FB.intriguePreview(s, 'assassination', exact.context,
        'bought');
      const forceful = FB.intriguePreview(s, 'assassination', exact.context,
        'forceful');
      const sabotage = FB.intrigueTargetOptions(s, FBDATA.plots.sabotage);
      return {
        hostileIds:[
          'assassination', 'abduction', 'blackmail',
          'fabricated_charge', 'sabotage'
        ].filter(function (id) { return !!FBDATA.plots[id].hostile; }),
        needs:[
          FBDATA.plots.assassination.need,
          FBDATA.plots.abduction.need,
          FBDATA.plots.blackmail.need,
          FBDATA.plots.fabricated_charge.need,
          FBDATA.plots.sabotage.need
        ],
        includesExact:!!exact,
        includesForeign:targets.some(function (option) {
          return option.characterId === outside.id;
        }),
        carefulSuccess:careful.success,
        expectedCareful:FB.clamp(0.20 + me.skills.int * 0.035 -
          target.skills.int * 0.02 + FB.standingOf(s, {
            kind:'character', id:target.id
          }) / 500 + 0.10, 0.05, 0.90),
        carefulExposure:careful.exposure,
        boughtCost:bought.cost,
        expectedBoughtCost:Math.ceil(20 * Math.pow(
          FBDATA.balance.rankAccessCashCostMult,
          Math.max(0, FB.stationOf(target) - FB.playerStation(s) - 1))),
        forcefulFaster:forceful.days < careful.days,
        ownSabotage:sabotage.some(function (option) {
          return option.group === 'realm';
        }),
        borderSabotage:sabotage.some(function (option) {
          return option.group === 'foreign';
        }),
        widowHidden:FBDATA.plots.widow_veil.hidden,
        plotSlots:Object.keys(s.player).filter(function (key) {
          return key === 'plot' || key === 'plots';
        })
      };
    });

    expect(result.hostileIds).toEqual([
      'assassination', 'abduction', 'blackmail',
      'fabricated_charge', 'sabotage'
    ]);
    expect(result.needs).toEqual([16, 14, 12, 14, 10]);
    expect(result.includesExact).toBe(true);
    expect(result.includesForeign).toBe(false);
    expect(result.carefulSuccess).toBeCloseTo(result.expectedCareful, 8);
    expect(result.carefulExposure).toBe(8);
    expect(result.boughtCost).toBe(result.expectedBoughtCost);
    expect(result.forcefulFaster).toBe(true);
    expect(result.ownSabotage).toBe(true);
    expect(result.borderSabotage).toBe(true);
    expect(result.widowHidden).toBe(true);
    expect(result.plotSlots).toEqual(['plot']);
  });

test('the yearly pass sorts people by sovereign once and schemes as with a fresh look for every plot',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      FB.game.setPaused(true);
      const intrigue = FB.ensureIntrigue(s);
      intrigue.aiSchemes = [];
      intrigue.cooldowns = {};
      intrigue.startYear = null;
      FB.ensureAgency(s);
      s.agency.rulerAims = s.agency.rulerAims || {};
      FBDATA.intrigue.maxAiSchemes = 24;
      FBDATA.intrigue.aiStartsPerYear = 12;
      FBDATA.intrigue.aiPlayerFacingPerYear = 0;
      FBDATA.intrigue.aiAccompliceChance = 1;
      /* Scheming rulers. Two in three have two sullen courtiers, who mostly
         refuse to help and may talk; the others try every plot in vain. */
      const staged = [], capitals = [];
      Object.keys(s.realms).sort().forEach(function (rid, i) {
        const realm = s.realms[rid];
        if (rid === 'player' || !realm || !realm.alive || realm.liege) return;
        const actor = FB.materializeRealmRuler(s, rid);
        const place = FB.world.byId[realm.capital];
        if (!actor || !place) return;
        actor.traits = ['cruel'];
        s.agency.rulerAims[rid] = { id:'expand_realm' };
        capitals.push(realm.capital);
        for (let n = 0; n < (i % 3 ? 2 : 0); n++) {
          const courtier = FB.makeCharacter(s, {
            name:'Sullen Courtier ' + i + '-' + n, sex:n ? 'f' : 'm',
            culture:place.culture, religion:place.religion,
            born:s.date.year - 30, station:2, traitsN:0
          });
          courtier.traits = [];
          courtier.opinion = -100;
          courtier.homeProvinceId = realm.capital;
          staged.push(courtier.id);
        }
      });
      const initial = JSON.stringify(s), uid = FB.getUidCounter();
      const list = FB.intrigueTargetOptions, sentence = FB.intrigueAutoSentence;
      const residence = FB.characterResidence;
      function pass(seed, fresh) {
        const state = JSON.parse(initial);
        const out = { looks:0, reused:0, leaks:0, stale:0 };
        let leaked = false;
        FB.state = state;
        FB.seedRng(seed);
        FB.setUidCounter(uid);
        FB.characterResidence = function () {
          out.looks++;
          return residence.apply(this, arguments);
        };
        FB.intrigueTargetOptions = function (at, def, actorId, rid, reading) {
          if (reading.courts) {
            out.reused++;
            if (leaked) out.stale++;
          }
          leaked = false;
          if (!fresh) return list.apply(this, arguments);
          reading.courts = null;
          return list.call(this, at, def, actorId, rid);
        };
        /* Every sentence also sends the courtiers on to the next court, so
           that a reading kept past a leak would show. */
        FB.intrigueAutoSentence = function () {
          const answer = sentence.apply(this, arguments);
          out.leaks++;
          leaked = true;
          staged.forEach(function (id) {
            const c = state.chars[id];
            c.homeProvinceId = capitals[(capitals.indexOf(c.homeProvinceId) + 1) %
              capitals.length];
          });
          return answer;
        };
        try {
          FB.intrigueAgencyYearly(state);
        } finally {
          FB.state = s;
          FB.characterResidence = residence;
          FB.intrigueTargetOptions = list;
          FB.intrigueAutoSentence = sentence;
        }
        out.started = state.intrigue.aiSchemes.length;
        out.after = JSON.stringify([state, FB.getRngState(), FB.getUidCounter()]);
        return out;
      }
      const total = { same:true, fewer:true, started:0, reused:0, leaks:0, stale:0 };
      [8670101, 8670102, 8670103].forEach(function (seed) {
        const shared = pass(seed, false), fresh = pass(seed, true);
        total.same = total.same && shared.after === fresh.after;
        total.fewer = total.fewer && shared.looks < fresh.looks;
        ['started', 'reused', 'leaks', 'stale'].forEach(function (key) {
          total[key] += shared[key];
        });
      });
      return total;
    });
    expect(result.same).toBe(true);
    expect(result.fewer).toBe(true);
    expect(result.started).toBeGreaterThan(0);
    expect(result.reused).toBeGreaterThan(0);
    expect(result.leaks).toBeGreaterThan(0);
    expect(result.stale).toBe(0);
  });

test('a character sheet checks its one target without projecting the whole realm',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const home = FB.world.byId[s.player.provinceId];
      const target = FB.makeCharacter(s, {
        name:'Sheet Target', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:3, traitsN:0
      });
      const outsidePid = Object.keys(s.owner).filter(function (pid) {
        return FB.topRealm(s, s.owner[pid]) !== FB.playerRealmId(s);
      })[0];
      const outside = FB.makeCharacter(s, {
        name:'Distant Target', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0, homeProvinceId:outsidePid
      });
      outside.homeProvinceId = outsidePid;
      const ids = [target.id, outside.id, s.player.charId].concat(
        Object.keys(s.chars).sort().slice(0, 24));
      const ruler = FB.realmRulerCharacterSnapshot &&
        FB.realmRulerCharacterSnapshot(s, FB.playerRealmId(s));
      if (ruler && ruler.id) ids.push(ruler.id);
      const hostile = Object.keys(FBDATA.plots).filter(function (id) {
        return FBDATA.plots[id].hostile &&
          FBDATA.plots[id].target === 'intrigue_character';
      });
      // The expected rows come from the full option list, as the sheet
      // used to build them, before the one-target lookup is measured.
      const expected = ids.map(function (id) {
        return hostile.map(function (plotId) {
          const option = FB.intrigueTargetOptions(s, FBDATA.plots[plotId])
            .filter(function (row) { return row.characterId === id; })[0];
          return option ? [plotId, option.context] : null;
        }).filter(Boolean);
      });
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const list = FB.intrigueTargetOptions;
      let projections = 0;
      FB.intrigueTargetOptions = function () {
        projections++;
        return list.apply(this, arguments);
      };
      let actual;
      try {
        actual = ids.map(function (id) {
          return FB.intrigueSchemesForTarget(s, id).map(function (row) {
            return [row.id, row.context];
          });
        });
      } finally {
        FB.intrigueTargetOptions = list;
      }
      return {
        same:JSON.stringify(actual) === JSON.stringify(expected),
        offered:actual[0].length,
        outside:actual[1].length,
        self:actual[2].length,
        projections:projections,
        pure:before === JSON.stringify(s) && rng === FB.getRngState() &&
          uid === FB.getUidCounter()
      };
    });
    expect(result.same).toBe(true);
    expect(result.offered).toBeGreaterThan(0);
    expect(result).toMatchObject({ outside:0, self:0, projections:0, pure:true });
  });

test('accomplice consent, secret refusal, and leaks are seeded and exact',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const home = FB.world.byId[s.player.provinceId];
      me.traits = [];
      me.skills.int = 8;
      s.player.gold = 100;
      const target = FB.makeCharacter(s, {
        name:'Marked Person', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0
      });
      target.traits = [];
      const accomplice = FB.makeCharacter(s, {
        name:'Possible Accomplice', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 28,
        station:1, traitsN:0
      });
      accomplice.traits = ['deceitful'];
      accomplice.skills.int = 7;
      accomplice.opinion = 20;
      const context = FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination).filter(function (option) {
          return option.characterId === target.id;
        })[0].context;
      const unpaid = FB.intrigueAccompliceOptions(s, 'assassination',
        context, false).filter(function (option) {
          return option.characterId === accomplice.id;
        })[0];
      const paid = FB.intrigueAccompliceOptions(s, 'assassination',
        context, true).filter(function (option) {
          return option.characterId === accomplice.id;
        })[0];
      const originalChance = FB.chance;
      let rolls = [true];
      FB.chance = function () { return rolls.shift(); };
      const accepted = FB.beginIntriguePlot(s, 'assassination', context,
        'careful', accomplice.id, true);
      const acceptedId = s.player.plot &&
        s.player.plot.accomplice.characterId;
      FB.abandonIntriguePlot(s);

      rolls = [false, false];
      const silent = FB.beginIntriguePlot(s, 'assassination', context,
        'careful', accomplice.id, false);
      const proceedsAlone = !!s.player.plot && !s.player.plot.accomplice;
      FB.abandonIntriguePlot(s);

      rolls = [false, true, false];
      const leaked = FB.beginIntriguePlot(s, 'assassination', context,
        'careful', accomplice.id, false);
      FB.chance = originalChance;
      return {
        acceptance:unpaid.acceptance,
        paidAcceptance:paid.acceptance,
        leak:unpaid.leak,
        accepted:accepted,
        acceptedId:acceptedId,
        silent:silent,
        proceedsAlone:proceedsAlone,
        leaked:leaked,
        plotAfterLeak:s.player.plot,
        hearingEvidence:(s.justice && s.justice.offenses || []).filter(function (o) {
          return o.accusedId === s.player.charId;
        }).map(function (o) { return o.evidence; })[0]
      };
    });

    expect(result.paidAcceptance - result.acceptance).toBeCloseTo(0.20, 8);
    expect(result.leak).toBeGreaterThanOrEqual(0.05);
    expect(result.accepted).toBe(true);
    expect(result.acceptedId).toBeTruthy();
    expect(result.silent).toBe(true);
    expect(result.proceedsAlone).toBe(true);
    expect(result.leaked).toBe(false);
    expect(result.plotAfterLeak).toBeNull();
    expect(['testimony', 'material']).toContain(result.hearingEvidence);
  });

test('rulers and close family need more than an ordinary assassination offer',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const home = FB.world.byId[s.player.provinceId];
      const target = FB.makeCharacter(s, {
        name:'Marked Relative', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0
      });
      const spouse = FB.makeCharacter(s, {
        name:'Loyal Spouse', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0
      });
      const sibling = FB.makeCharacter(s, {
        name:'Estranged Sibling', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0
      });
      const unrelated = FB.makeCharacter(s, {
        name:'Unrelated Accomplice', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0
      });
      target.spouseId = spouse.id;
      spouse.spouseId = target.id;
      target.fatherId = sibling.fatherId = 'shared-parent';
      const ruler = FB.materializeRealmRuler(s, FB.playerRealmId(s));
      const context = FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination).filter(function (option) {
          return option.characterId === target.id;
        })[0].context;
      function offered(paid) {
        return FB.intrigueAccompliceOptions(s, 'assassination',
          context, paid).map(function (option) { return option.characterId; });
      }
      const initial = offered(true);
      s.player.gold = 100;
      const gold = s.player.gold;
      const rejected = FB.beginIntriguePlot(s, 'assassination', context,
        'careful', ruler.id, true);
      const goldUnspent = s.player.gold === gold;
      sibling.opinions = sibling.opinions || {};
      sibling.opinions[target.id] = -30;
      const motivated = offered(false);
      FB.beginIntriguePlot(s, 'assassination', context, 'careful');
      s.player.plot.accomplice = {
        characterId:ruler.id, accepted:true, compelled:false
      };
      FB.intrigueTickPlayerPlot(s);
      const rulerStillHelping = !!s.player.plot.accomplice;
      s.player.plot.accomplice = {
        characterId:ruler.id, accepted:true, compelled:true
      };
      FB.intrigueTickPlayerPlot(s);
      return {
        rulerIsReigning:FB.isReigningRealmRuler(s, ruler),
        rulerOffered:initial.indexOf(ruler.id) >= 0,
        spouseOffered:initial.indexOf(spouse.id) >= 0,
        siblingOffered:initial.indexOf(sibling.id) >= 0,
        unrelatedOffered:initial.indexOf(unrelated.id) >= 0,
        motivatedSiblingOffered:motivated.indexOf(sibling.id) >= 0,
        rejected:rejected,
        goldUnspent:goldUnspent,
        rulerStillHelping:rulerStillHelping,
        compelledRulerHelping:!!s.player.plot.accomplice
      };
    });

    expect(result).toEqual({
      rulerIsReigning:true,
      rulerOffered:false,
      spouseOffered:false,
      siblingOffered:false,
      unrelatedOffered:true,
      motivatedSiblingOffered:true,
      rejected:false,
      goldUnspent:true,
      rulerStillHelping:false,
      compelledRulerHelping:true
    });
  });

test('hostile plots survive save restore and never retarget after invalidation',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      let s = FB.state;
      const home = FB.world.byId[s.player.provinceId];
      const first = FB.makeCharacter(s, {
        name:'First Exact Target', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 34,
        station:2, traitsN:0
      });
      const second = FB.makeCharacter(s, {
        name:'Second Possible Target', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0
      });
      const playerSovereign = FB.playerRealmId(s);
      const secondHome = Object.keys(s.owner).filter(function (pid) {
        return pid !== s.player.provinceId &&
          FB.topRealm(s, s.owner[pid]) === playerSovereign;
      })[0] || s.player.provinceId;
      second.homeProvinceId = secondHome;
      const context = FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination).filter(function (option) {
          return option.characterId === first.id;
        })[0].context;
      FB.beginIntriguePlot(s, 'assassination', context, 'careful');
      s.player.plot.power = 7.5;
      const before = JSON.parse(JSON.stringify(s.player.plot));
      const payload = JSON.parse(FB.save.serialize());
      FB.save.restore(payload);
      s = FB.state;
      const restored = JSON.parse(JSON.stringify(s.player.plot));
      FB.killChar(s, s.chars[first.id]);
      const afterDeath = s.player.plot;
      const secondContext = FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination).filter(function (option) {
          return option.characterId === second.id;
        })[0].context;
      FB.beginIntriguePlot(s, 'assassination', secondContext, 'careful');
      const foreignRealm = Object.keys(s.realms).filter(function (id) {
        return s.realms[id] && s.realms[id].alive && !s.realms[id].liege &&
          id !== playerSovereign;
      })[0];
      s.owner[secondHome] = foreignRealm;
      FB.intrigueTickPlayerPlot(s);
      return {
        before:before,
        restored:restored,
        afterDeath:afterDeath,
        afterConquest:s.player.plot,
        secondAlive:!s.chars[second.id].dead,
        saveVersion:payload.v,
        intrigueArrays:[
          Array.isArray(s.intrigue.aiSchemes),
          Array.isArray(s.intrigue.captives),
          Array.isArray(s.intrigue.leverage)
        ]
      };
    });

    expect(result.restored).toEqual(result.before);
    expect(result.afterDeath).toBeNull();
    expect(result.afterConquest).toBeNull();
    expect(result.secondAlive).toBe(true);
    expect(result.saveVersion).toBe(4);
    expect(result.intrigueArrays).toEqual([true, true, true]);
  });

test('all five outcomes use shared authoritative state and cleanup',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const home = FB.world.byId[s.player.provinceId];
      function person(name, station) {
        const c = FB.makeCharacter(s, {
          name:name, sex:'m', culture:home.culture,
          religion:home.religion, born:s.date.year - 30,
          station:station, traitsN:0
        });
        c.traits = [];
        c.opinion = 0;
        return c;
      }
      function contextFor(id, c) {
        return FB.intrigueTargetOptions(s, FBDATA.plots[id]).filter(
          function (option) { return option.characterId === c.id; })[0].context;
      }
      function resolve(id, context) {
        return FB.resolveIntrigueScheme(s, {
          id:id, context:context, methodId:'careful',
          actorId:me.id, power:FBDATA.plots[id].need
        }, { success:true, exposed:false, playerActor:true });
      }
      const murder = person('Murder Victim', 2);
      murder.spouseId = me.id;
      me.spouseId = murder.id;
      const abducted = person('Abduction Victim', 2);
      const blackmailed = person('Blackmail Victim', 2);
      blackmailed.wealth = 10;
      const charged = person('Charge Victim', 3);
      charged.restorationRight = {
        realmId:Object.keys(s.realms)[0], createdTurn:s.turn
      };
      const murderResult = resolve('assassination',
        contextFor('assassination', murder));
      const abductionResult = resolve('abduction',
        contextFor('abduction', abducted));
      const blackmailResult = resolve('blackmail',
        contextFor('blackmail', blackmailed));
      const chargeResult = resolve('fabricated_charge',
        contextFor('fabricated_charge', charged));
      const sabotageContext = FB.intrigueTargetOptions(s,
        FBDATA.plots.sabotage)[0].context;
      const sabotageStart = s.turn;
      const sabotageResult = resolve('sabotage', sabotageContext);
      const captiveRecord = FB.intrigueCaptivityOf(s, abducted.id);
      const leverageRecord = FB.intrigueLeverageOf(s, me.id);
      const sabotageRecord = FB.countyModifierRecords(s,
        sabotageContext.pid).filter(function (record) {
          return record.id === 'covert_sabotage';
        })[0];
      const sabotageEnd = sabotageRecord && sabotageRecord.endTurn;
      s.turn = sabotageEnd;
      FB.modifierTick(s);
      return {
        results:[murderResult, abductionResult, blackmailResult,
          chargeResult, sabotageResult],
        murdered:murder.dead,
        spouseCleared:!me.spouseId,
        kinslayer:me.traits.indexOf('kinslayer') >= 0,
        captive:captiveRecord,
        leverage:leverageRecord,
        rightRemoved:!charged.restorationRight,
        sabotageEnd:sabotageEnd,
        sabotageExpired:!FB.hasModifier(s, 'covert_sabotage',
          sabotageContext.pid),
        sabotagePid:sabotageContext.pid,
        expectedEnd:sabotageStart + 720
      };
    });

    expect(result.results).toEqual([true, true, true, true, true]);
    expect(result.murdered).toBe(true);
    expect(result.spouseCleared).toBe(true);
    expect(result.kinslayer).toBe(true);
    expect(result.captive.captiveId).toBeTruthy();
    expect(result.leverage.targetId).toBeTruthy();
    expect(result.rightRemoved).toBe(true);
    expect(result.sabotagePid).toBeTruthy();
    expect(result.sabotageEnd).toBe(result.expectedEnd);
    expect(result.sabotageExpired).toBe(true);
  });

test('captivity, ransom, escape, leverage, and conduct remain bounded',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const home = FB.world.byId[s.player.provinceId];
      const captive = FB.makeCharacter(s, {
        name:'Held Noble', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 32,
        station:3, traitsN:0
      });
      const first = FB.captureIntrigue(s, me.id, captive.id, 'abduction');
      const secondTarget = FB.makeCharacter(s, {
        name:'Second Prisoner', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 28,
        station:1, traitsN:0
      });
      const second = FB.captureIntrigue(s, me.id, secondTarget.id,
        'abduction');
      const ransom = first.demand.amount;
      const goldBefore = s.player.gold;
      const released = FB.intrigueRansomCaptive(s, me.id);

      const leverageTarget = FB.makeCharacter(s, {
        name:'Leveraged Officer', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 35,
        station:2, traitsN:0
      });
      const capturedAgain = FB.captureIntrigue(s, me.id,
        leverageTarget.id, 'abduction');
      const leverageRelease = FB.intrigueReleaseForLeverage(s, me.id);
      const leverage = FB.intrigueLeverageOf(s, me.id);
      const paymentOnce = FB.useIntrigueLeverage(s, me.id, 'payment');
      const paymentTwice = FB.useIntrigueLeverage(s, me.id, 'payment');

      const expiring = FB.makeCharacter(s, {
        name:'Expiring Obligation', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 26,
        station:2, traitsN:0
      });
      FB.captureIntrigue(s, me.id, expiring.id, 'abduction');
      FB.intrigueReleaseForLeverage(s, me.id);
      const expiringRecord = FB.intrigueLeverageOf(s, me.id);
      s.turn = expiringRecord.endTurn;
      const expired = !FB.intrigueLeverageOf(s, me.id);

      const aiRealm = Object.keys(s.realms).filter(function (id) {
        return id !== 'player' && s.realms[id] && s.realms[id].alive &&
          !s.realms[id].liege;
      })[0];
      const aiRuler = FB.materializeRealmRuler(s, aiRealm);
      const hostBefore = FB.aiBaseHost(s, aiRealm);
      const rulerCaptured = FB.captureIntrigue(s, me.id, aiRuler.id,
        'abduction', 'player');
      const hostWhileCaptive = FB.aiBaseHost(s, aiRealm);
      const rulerMarkedCaptive = FB.intrigueRealmRulerCaptive(s, aiRealm);
      FB.intrigueReleaseMercifully(s, me.id);

      me.conduct = { schemes:0, deceit:0, cruelty:0 };
      me.traits = ['honest', 'kind'];
      FB.noteConduct(s, me.id, { schemes:3, deceit:3, cruelty:3 });
      const publicBefore = me.traits.indexOf('murderer') >= 0;
      FB.noteConduct(s, me.id, { public:true, murderer:true,
        abductor:true, traitor:true });

      const captor = FB.makeCharacter(s, {
        name:'Player Captor', sex:'m', culture:home.culture,
        religion:home.religion, born:s.date.year - 40,
        station:3, traitsN:0
      });
      FB.captureIntrigue(s, captor.id, me.id, 'abduction');
      const travelBlocked = FB.travelEligible(s, 'relationship');
      const proposedSpouse = FB.makeCharacter(s, {
        name:'Unavailable Match', sex:me.sex === 'm' ? 'f' : 'm',
        culture:home.culture, religion:home.religion,
        born:s.date.year - 25, station:1, traitsN:0
      });
      s.player.courtingId = proposedSpouse.id;
      const married = FB.doMarry(s, { settleDowry:false });
      const originalChance = FB.chance;
      FB.chance = function () { return true; };
      FB.intrigueSeason(s);
      FB.chance = originalChance;
      return {
        first:!!first,
        second:second,
        ransom:ransom,
        ransomGold:s.player.gold >= goldBefore + ransom,
        released:released,
        capturedAgain:!!capturedAgain,
        leverageRelease:leverageRelease,
        leverageDays:leverage.endTurn - leverage.createdTurn,
        paymentOnce:paymentOnce,
        paymentTwice:paymentTwice,
        expired:expired,
        rulerCaptured:!!rulerCaptured,
        rulerMarkedCaptive:rulerMarkedCaptive,
        hostBefore:hostBefore,
        hostWhileCaptive:hostWhileCaptive,
        publicBefore:publicBefore,
        oppositesRemoved:me.traits.indexOf('honest') < 0 &&
          me.traits.indexOf('kind') < 0,
        traits:me.traits,
        conduct:me.conduct,
        travelBlocked:travelBlocked,
        married:married,
        escaped:!FB.intrigueCaptivityOf(s, me.id),
        prisonCleared:!s.player.flags.in_prison
      };
    });

    expect(result.first).toBe(true);
    expect(result.second).toBeNull();
    expect(result.released).toBe(true);
    expect(result.ransomGold).toBe(true);
    expect(result.capturedAgain).toBe(true);
    expect(result.leverageRelease).toBe(true);
    expect(result.leverageDays).toBe(720);
    expect(result.paymentOnce).toBe(true);
    expect(result.paymentTwice).toBe(false);
    expect(result.expired).toBe(true);
    expect(result.rulerCaptured).toBe(true);
    expect(result.rulerMarkedCaptive).toBe(true);
    expect(result.hostWhileCaptive).toBe(Math.round(result.hostBefore * 0.8));
    expect(result.publicBefore).toBe(false);
    expect(result.oppositesRemoved).toBe(true);
    expect(result.traits).toEqual(expect.arrayContaining([
      'schemer', 'deceitful', 'cruel', 'murderer', 'abductor', 'traitor'
    ]));
    expect(result.conduct).toEqual({ schemes:3, deceit:3, cruelty:3 });
    expect(result.travelBlocked).toContain('prisoner');
    expect(result.married).toBe(false);
    expect(result.escaped).toBe(true);
    expect(result.prisonCleared).toBe(true);
  });

test('legacy regional projections remain readable but hearings cannot fine an uncaptured player',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const home = FB.world.byId[s.player.provinceId];
      const target = FB.makeCharacter(s, {
        name:'Sacred Victim', sex:'m', culture:'greek',
        religion:home.religion, born:s.date.year - 40,
        station:4, traitsN:0, role:'priest'
      });
      function projection(formReligion, culture) {
        const authority = Object.keys(s.realms).filter(function (id) {
          return s.realms[id] && s.realms[id].alive && !s.realms[id].liege;
        })[0];
        s.realms[authority].religion = formReligion;
        target.culture = culture;
        return FB.intrigueSentenceProjection(s, {
          targetId:target.id, authority:authority,
          evidence:'redhanded', severity:4, successful:true,
          plotId:'assassination'
        });
      }
      const latin = projection('catholic', 'frankish');
      const byzantine = projection('orthodox', 'greek');
      const muslim = projection('sunni', 'arab');
      const customary = projection('norse_pagan', 'norse');

      const intrigue = FB.ensureIntrigue(s);
      const accomplice = FB.makeCharacter(s, {
        name:'Named Accomplice', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 30,
        station:2, traitsN:0
      });
      intrigue.hearing = {
        id:'test-hearing', accusedId:me.id,
        accusedGeneration:s.generation, targetId:target.id,
        accompliceId:accomplice.id,
        plotId:'abduction', context:{characterId:target.id},
        evidence:'testimony', severity:2, successful:true,
        authority:FB.playerRealmId(s)
      };
      const ctx = { hearingId:'test-hearing', studentId:target.id };
      s.player.gold = 500;
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const canPay = FB.fns.intrigue_hearing_can_pay(s, ctx);
      const paid = FB.fns.intrigue_hearing_pay(s, ctx);
      const queriesPure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
      // The ordinary normalization boundary imports legacy hearings; queries do not.
      FB.ensureJustice(s);
      return {
        forms:[latin.form, byzantine.form, muslim.form, customary.form],
        outcomes:[latin.outcome, byzantine.outcome,
          muslim.outcome, customary.outcome],
        sacred:latin.sacred,
        aliveBeforeChoice:!me.dead,
        canPay:canPay,
        paid:paid,
        queriesPure:queriesPure,
        hearingCleared:!s.intrigue.hearing,
        gold:s.player.gold
      };
    });

    expect(result.forms).toEqual([
      'latin', 'byzantine', 'muslim', 'customary'
    ]);
    expect(result.outcomes).toEqual([
      'execution', 'blinding_deposition', 'qisas', 'execution'
    ]);
    expect(result.sacred).toBe(true);
    expect(result.aliveBeforeChoice).toBe(true);
    expect(result.canPay).toBe(false);
    expect(result.paid).toBe(false);
    expect(result.queriesPure).toBe(true);
    expect(result.hearingCleared).toBe(true);
    expect(result.gold).toBe(500);
  });

test('legacy severe hearing choices cannot imprison, depose, or execute an uncaptured player',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const lord = FB.getRole(s, 'lord', true);
      const before = { gold:s.player.gold, piety:s.player.piety, tier:s.player.tier };
      const outcomes = ['prison', 'byzantine', 'execution'].map(function (id) {
        FB.ensureIntrigue(s).hearing = {
          id:id, accusedId:me.id, accusedGeneration:s.generation,
          targetId:lord.id, plotId:'assassination', context:{ characterId:lord.id },
          evidence:'redhanded', severity:4, successful:true,
          authority:FB.playerRealmId(s)
        };
        return FB.fns.intrigue_hearing_submit(s, { hearingId:id });
      });
      return { outcomes:outcomes, before:before,
        after:{ gold:s.player.gold, piety:s.player.piety, tier:s.player.tier },
        alive:!me.dead, prisoner:!!s.player.flags.in_prison,
        maimed:me.traits.indexOf('maimed') >= 0 };
    });
    expect(result.outcomes).toEqual([false, false, false]);
    expect(result.after).toEqual(result.before);
    expect(result.alive).toBe(true);
    expect(result.prisoner).toBe(false);
    expect(result.maimed).toBe(false);
  });

test('leverage is single-use and accomplices leave without retargeting',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const home = FB.world.byId[s.player.provinceId];
      function person(name) {
        return FB.makeCharacter(s, {
          name:name, sex:'m', culture:home.culture,
          religion:home.religion, born:s.date.year - 30,
          station:2, traitsN:0
        });
      }
      const obligated = person('Compelled Helper');
      FB.captureIntrigue(s, me.id, obligated.id, 'abduction');
      FB.intrigueReleaseForLeverage(s, me.id);
      const exactTarget = person('Unchanged Target');
      const context = FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination).filter(function (option) {
          return option.characterId === exactTarget.id;
        })[0].context;
      FB.beginIntriguePlot(s, 'assassination', context, 'careful');
      const ordinary = FB.intriguePreview(s, 'assassination', context,
        'careful');
      const compelled = FB.useIntrigueLeverage(s, me.id, 'accomplice');
      const compelledPreview = FB.intriguePreview(s, 'assassination',
        context, 'careful', obligated.id, false, {
          accepted:true, compelled:true
        });
      const usedAgain = FB.useIntrigueLeverage(s, me.id, 'payment');

      const foreignPid = Object.keys(s.owner).filter(function (pid) {
        return FB.topRealm(s, s.owner[pid]) !== FB.playerRealmId(s);
      })[0];
      obligated.homeProvinceId = foreignPid;
      const originalChance = FB.chance;
      FB.chance = function () { return false; };
      FB.intrigueTickPlayerPlot(s);
      FB.chance = originalChance;

      const captor = person('Doomed Captor');
      const captive = person('Freed on Death');
      FB.captureIntrigue(s, captor.id, captive.id, 'abduction');
      FB.killChar(s, captor);

      const livingCaptor = person('Surviving Captor');
      const dyingCaptive = person('Dying Captive');
      FB.captureIntrigue(s, livingCaptor.id, dyingCaptive.id, 'abduction');
      FB.killChar(s, dyingCaptive);

      const successionCaptive = person('Freed on Succession');
      FB.captureIntrigue(s, me.id, successionCaptive.id, 'abduction');
      FB.intriguePlayerSuccession(s, me.id, exactTarget.id);
      return {
        compelled:compelled,
        exposureDelta:compelledPreview.exposure - ordinary.exposure,
        usedAgain:usedAgain,
        leverageGone:!FB.intrigueLeverageOf(s, me.id),
        targetKept:s.player.plot &&
          s.player.plot.context.characterId === exactTarget.id,
        accompliceRemoved:s.player.plot && !s.player.plot.accomplice,
        freedOnDeath:!FB.intrigueCaptivityOf(s, captive.id),
        deadCaptiveRemoved:!FB.intrigueCaptivityOf(s, dyingCaptive.id),
        freedOnSuccession:!FB.intrigueCaptivityOf(s,
          successionCaptive.id)
      };
    });

    expect(result.compelled).toBe(true);
    expect(result.exposureDelta).toBe(10);
    expect(result.usedAgain).toBe(false);
    expect(result.leverageGone).toBe(true);
    expect(result.targetKept).toBe(true);
    expect(result.accompliceRemoved).toBe(true);
    expect(result.freedOnDeath).toBe(true);
    expect(result.deadCaptiveRemoved).toBe(true);
    expect(result.freedOnSuccession).toBe(true);
  });

test('AI-versus-AI assassination follows ruler succession',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      let actorRealm = null, targetRealm = null;
      for (const rid in s.realms) {
        const realm = s.realms[rid];
        if (!realm || !realm.alive || !realm.liege) continue;
        const sovereign = FB.topRealm(s, rid);
        if (sovereign !== 'player' && s.realms[sovereign] &&
            s.realms[sovereign].alive) {
          actorRealm = sovereign;
          targetRealm = rid;
          break;
        }
      }
      if (!actorRealm || !targetRealm) return { found:false };
      const actor = FB.materializeRealmRuler(s, actorRealm);
      const victim = FB.materializeRealmRuler(s, targetRealm);
      if (!actor || !victim) return { found:false };
      const beforeGeneration = FB.realmRulerGeneration(s, targetRealm);
      const option = FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination, actor.id, actorRealm).filter(
        function (candidate) {
          return candidate.characterId === victim.id;
        })[0];
      if (!option) return { found:false };
      const resolved = FB.resolveIntrigueScheme(s, {
        id:'assassination', actorId:actor.id,
        actorRealmId:actorRealm, context:option.context,
        methodId:'careful', power:FBDATA.plots.assassination.need
      }, { success:true, exposed:false, playerActor:false });
      const successor = FB.realmRulerCharacterSnapshot(s, targetRealm);
      const nextOption = successor && FB.intrigueTargetOptions(s,
        FBDATA.plots.assassination, actor.id, actorRealm).filter(
        function (candidate) {
          return candidate.characterId === successor.id;
        })[0];
      if (nextOption) {
        FB.ensureIntrigue(s).aiSchemes.push({
          recordId:'actor-succession', schemeId:'assassination',
          actorId:actor.id, actorRealmId:actorRealm,
          actorGeneration:FB.realmRulerGeneration(s, actorRealm),
          context:nextOption.context, methodId:'careful', power:1,
          startedTurn:s.turn, accomplice:null,
          playerFacing:false, warningStatus:null
        });
      }
      FB.advanceRealmSuccession(s, actorRealm);
      const actorSuccessor = FB.realmRulerCharacterSnapshot(s, actorRealm);
      return {
        found:!!(actorRealm && targetRealm && option),
        resolved:resolved,
        victimDead:victim.dead,
        beforeGeneration:beforeGeneration,
        afterGeneration:FB.realmRulerGeneration(s, targetRealm),
        successorId:successor && successor.id,
        victimId:victim.id,
        actorSchemePrepared:!!nextOption,
        actorSchemeEnded:!FB.ensureIntrigue(s).aiSchemes.some(
          function (scheme) { return scheme.actorId === actor.id; }),
        actorSuccessorId:actorSuccessor && actorSuccessor.id,
        actorId:actor.id
      };
    });

    expect(result.found).toBe(true);
    expect(result.resolved).toBe(true);
    expect(result.victimDead).toBe(true);
    expect(result.afterGeneration).toBeGreaterThan(result.beforeGeneration);
    expect(result.successorId).toBeTruthy();
    expect(result.successorId).not.toBe(result.victimId);
    expect(result.actorSchemePrepared).toBe(true);
    expect(result.actorSchemeEnded).toBe(true);
    expect(result.actorSuccessorId).toBeTruthy();
    expect(result.actorSuccessorId).not.toBe(result.actorId);
  });

test('target setup is searchable, keyboard reachable, and narrow-screen safe',
  async function ({ page }) {
    await page.setViewportSize({ width:390, height:844 });
    const targetId = await page.evaluate(function () {
      const s = FB.state;
      const home = FB.world.byId[s.player.provinceId];
      const c = FB.makeCharacter(s, {
        name:'Needle Target', sex:'f', culture:home.culture,
        religion:home.religion, born:s.date.year - 25,
        station:2, traitsN:0
      });
      FB.ui.showIntrigueTargets('assassination');
      return c.id;
    });
    const search = page.locator('#intrigue-target-search');
    await expect(search).toBeVisible();
    await search.fill('Needle Target');
    await expect(page.locator('[data-intrigue-target-row]:not([hidden])'))
      .toHaveCount(1);
    await search.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-intrigue-target-row]:not([hidden]) button'))
      .toBeFocused();
    await expect(page.locator('#genmodal')).toHaveClass(/intrigue-modal/);
    await expect(page.locator('#genmodal .modalcard')).toBeInViewport();

    await page.evaluate(function (id) {
      FB.ui.showCharModal(id);
    }, targetId);
    await expect(page.getByRole('button', { name:/Plot against/ }))
      .toBeVisible();
  });

test('council events keep medieval wording, adapt terms by era and faith, and gate hierarchy stories',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const savedEra = s.start.era;
      const savedReligion = me.religion;
      function ev(id) { return FB.eventById(id); }
      function text(id, path) { return FB.eventText(s, me.id, ev(id), path, {}); }
      function snapshot() {
        return {
          flatteryTitle:text('council_flattery', 'title'),
          flatteryDesc:text('council_flattery', 'options.1.desc'),
          demandText:text('council_demand_office', 'text'),
          demandLabel:text('council_demand_office', 'options.0.label'),
          chamberlainTitle:text('council_scheme_discovered', 'title'),
          strikesText:text('council_scheme_strikes', 'text'),
          charterText:text('council_charter', 'text'),
          charterDesc:text('council_charter', 'options.1.desc'),
          musterText:text('council_muster_burden', 'text'),
          musterLabel:text('council_muster_burden', 'options.1.label'),
          domainText:text('council_domain_pressure', 'text'),
          domainLabel:text('council_domain_pressure', 'options.1.label'),
          sanctuaryText:text('council_sanctuary_claim', 'text'),
          sanctuaryLabel:text('council_sanctuary_claim', 'options.2.label'),
          wiseText:text('council_wise_counsel', 'text'),
          counterDesc:text('plot_council_counter', 'options.1.desc')
        };
      }
      try {
        s.start.era = 'early_medieval';
        me.religion = 'catholic';
        const medieval = snapshot();
        me.religion = 'sunni';
        const muslim = {
          charterDesc:text('council_charter', 'options.1.desc'),
          wiseText:text('council_wise_counsel', 'text')
        };
        me.religion = 'catholic';
        s.start.era = 'late_antique';
        const lateAntique = snapshot();
        return {
          medieval:medieval,
          muslim:muslim,
          lateAntique:lateAntique,
          demandSystems:ev('council_demand_office').systems,
          demandLiege:ev('council_demand_office').trigger.isLiege,
          domainSystems:ev('council_domain_pressure').systems,
          warChestSystems:ev('council_war_chest').systems
        };
      } finally {
        s.start.era = savedEra;
        me.religion = savedReligion;
      }
    });

    expect(result.medieval.flatteryTitle).toBe('Honey at the Council Board');
    expect(result.medieval.flatteryDesc).toBe('A king who feeds sycophants breeds them.');
    expect(result.medieval.demandText).toContain('An ambitious vassal makes his case');
    expect(result.medieval.demandLabel).toBe('Raise him to the council.');
    expect(result.medieval.chamberlainTitle).toBe('The Chamberlain’s Whisper');
    expect(result.medieval.strikesText).toContain('the king’s weakness in the ale-houses of your own capital');
    expect(result.medieval.strikesText).toContain('Somewhere on your council,');
    expect(result.medieval.charterText).toContain('the whole council, unsmiling');
    expect(result.medieval.charterText).toContain('as kings are meant to govern.');
    expect(result.medieval.charterDesc).toBe('The crown answers to God, not to its own servants.');
    expect(result.medieval.musterText).toContain('The Constable spreads the muster roll');
    expect(result.medieval.musterText).toContain('One more levy from the crown county would stiffen');
    expect(result.medieval.musterText).toContain('the Almoner warns that ploughs already stand idle');
    expect(result.medieval.musterLabel).toBe('Confirm a temporary levy exemption.');
    expect(result.medieval.domainText).toContain('The council returns to the counties held in your own hand.');
    expect(result.medieval.domainText).toContain('count the fiefs the crown has not granted.');
    expect(result.medieval.domainText).toContain('prepare a county for enfeoffment.');
    expect(result.medieval.domainLabel).toBe('Confirm the county’s customs while you consider.');
    expect(result.medieval.sanctuaryText).toContain('asks the Almoner to confirm');
    expect(result.medieval.sanctuaryText).toContain('old sanctuary from levy and toll. The Chamberlain calls');
    expect(result.medieval.sanctuaryLabel).toContain('Fund alms and patrol the pilgrim roads.');
    expect(result.medieval.wiseText).toContain('the Seneschal’s tidy ledgers, the Almoner’s quiet wisdom');
    expect(result.medieval.wiseText).toContain('You understand why your grandfather drank.');
    expect(result.medieval.counterDesc).toBe('Trade leniency for warmer Standing and lower crown authority.');

    expect(result.muslim.charterDesc).toBe('The crown answers to Allah, not to its own servants.');
    expect(result.muslim.wiseText).toContain('You understand why your grandfather trusted it.');
    expect(result.muslim.wiseText).not.toContain('drank');

    expect(result.lateAntique.flatteryDesc).toBe('A rex who feeds sycophants breeds them.');
    expect(result.lateAntique.demandText).toContain('An ambitious subordinate makes his case');
    expect(result.lateAntique.musterText).toContain('One more muster from the crown civitas would stiffen');
    expect(result.lateAntique.domainText).toContain('held in your own hand');
    expect(result.lateAntique.domainText).toContain('allotments the crown has not granted.');
    expect(result.lateAntique.domainText).not.toContain('fief');
    expect(result.lateAntique.domainLabel).toBe('Confirm the civitas’s customs while you consider.');
    expect(result.lateAntique.counterDesc).toBe('Trade leniency for warmer Standing and lower public authority.');

    expect(result.demandSystems).toEqual(['royal_council']);
    expect(result.demandLiege).toBe(true);
    expect(result.domainSystems).toEqual(['royal_council', 'feudal_service']);
    expect(result.warChestSystems).toEqual(['royal_council']);
  });
