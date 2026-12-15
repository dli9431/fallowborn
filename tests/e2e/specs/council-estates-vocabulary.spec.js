'use strict';
/* Economy as data: the council and Estates vocabulary. The shipped effect
   rows reproduce the council and Estates handlers they replaced on fixed 867
   and 1066 rulers (identical state, RNG and call hashes against the former
   handler code run from the same restored save); a JSON mod seat names a
   realm-scope effect key and a new eligibility kind; a JSON mod motion built
   from the effect vocabulary is carried and applied; and a JSON mod rule row
   for one government form weighs a called Estates vote as declared. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/council.js',
  'js/parliament.js',
  'js/politics.js',
  'js/balance.js',
  'js/modifiers.js',
  'js/mods.js',
  'data/institution_rules.js',
  'data/fx_keys.js',
  'data/political_institutions.js',
  'data/policies.js',
  'data/events_council.js',
  'data/events_parliament.js',
  'data/systems.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');

test.describe.configure({ mode:'parallel' });

/* A crowned king who seats a council, and a duke who sits in his liege's
   Estates. */
const RULERS = {
  '867':{ id:'867', institution:'council', code:'ECONOMY-867-aethelred_wessex_867-winchester-m-Æthelred_I' },
  '1066':{ id:'1066', institution:'estates', code:'ECONOMY-1066-william_1066-rouen-m-William_the_Bastard' }
};

/* One JSON mod for both mod cases: a seat whose bonus is the realm-scope
   researchSpeed key, held by a new same-culture eligibility kind; an Estates
   motion carried through a new effect row; and an Estates rule row for the
   territorial government form that gives the crown bloc no weight. */
const VOCABULARY_MOD = {
  name:'Council and Estates vocabulary proof',
  councilEligibility:{ vocab_same_culture:{ sameCulture:true } },
  councilSeats:{
    vocab_scholar:{ systems:['royal_council'], name:'Master of Scholars', icon:'📚',
      desc:'+20% research while he serves', bonusKey:'researchSpeed', bonusAmount:0.2,
      station:'mayHoldCouncil', tierMin:6, holderEligibility:'vocab_same_culture' }
  },
  institutionEffects:{
    vocab_charter_carried:{ institution:'estates', handler:'vocab_charter_carried', finishMotion:true, steps:[
      { kind:'aid', step:-1, required:true },
      { kind:'add_modifier', modifier:'market_charter', at:'location_or_home' },
      { kind:'standing', target:'liege', amount:-3, source:'vocab_charter' },
      { kind:'prestige', amount:2 },
      { kind:'news', message:'aid_down' }] }
  },
  policies:{
    vocab_charter_motion:{ name:'Charter by Vocabulary', icon:'📜',
      desc:'If carried, the aid falls one step and your home county gains a market charter.',
      family:'commerce', institution:'estates', systems:['estates'], proposer:'vassal',
      minTier:3, maxTier:5, states:'one-shot', cooldown:'year', repeal:'none', emergency:false,
      order:20, cost:0, resultEvent:'vocab_charter_vote', posture:{ ageSlope:1 } }
  },
  events:[
    { id:'vocab_charter_vote', systems:['estates'], title:'The Charter Motion',
      trigger:{ never:true }, contextValidator:'parliament_motion_context_valid',
      text:'The lords vote on your charter.',
      options:[
        { label:'Receive the carried vote.', desc:'The charter is sealed.',
          require:{ custom:'parliament_motion_passed' }, effects:{ custom:'vocab_charter_carried' } },
        { label:'Accept the failed vote.', desc:'Nothing changes.',
          require:{ custom:'parliament_motion_failed' }, effects:{ custom:'parliament_motion_done' } }
      ] }
  ],
  institutionRules:{
    vocab_territorial_weights:{ institution:'estates', governmentForms:['territorial'], blocWeights:{ crown:0 } }
  }
};

async function startRuler(page, testInfo, ruler, mods) {
  await useReleasedStartRules(page);
  if (mods) await openGameWithMods(page, testInfo, mods.map(function (mod) { return JSON.stringify(mod); }));
  else await openGame(page, testInfo);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(ruler.code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  expect(await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = false;
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.ui && FB.ui.coachmarkReset) FB.ui.coachmarkReset();
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    FB.state.eventQueue = [];
    return { bookmark:FB.state.start.id, seed:FB.state.seed };
  })).toEqual({ bookmark:ruler.id, seed:ruler.code });
}

/* Runs in the page. Stages the institution, saves, then runs the same
   sequence of council or Estates effects twice from the restored save: once
   through the shipped effect rows and once through the handler code those
   rows replaced (copied unchanged, with today's balance reads). */
function reproduce(institution) {
  const staged = FB.state;
  function ref(rid) { return { kind:'realm', id:rid }; }
  function land(pid) { const pr = FB.world.byId[pid]; return !!pr && !pr.wasteland; }
  const facts = { institution:institution };
  if (institution === 'council') {
    const p = staged.player;
    const own = (p.provs || []).filter(function (pid) { return land(pid) && pid !== p.provinceId; }).sort();
    for (const pid of own.slice(-3)) if (p.provs.length > 2) FB.grantCounty(staged, pid);
    FB.councilEnsure(staged);
    const members = FB.councilMembers(staged);
    facts.members = members.length;
    if (members[0]) FB.adjustStanding(staged, ref(members[0].rid), 30, 'test');
    if (members[1]) {
      staged.realms[members[1].rid].ruler.trait = 'ambitious';
      FB.adjustStanding(staged, ref(members[1].rid), -40, 'test');
    }
    const seated = members.map(function (m) { return m.rid; });
    const unseated = FB.playerVassals(staged).filter(function (rid) { return seated.indexOf(rid) < 0; })[0];
    if (unseated) staged.realms[unseated].ruler.trait = 'proud';
    facts.unseated = !!unseated;
  } else {
    FB.parliamentEnsure(staged);
    facts.active = !!FB.parliamentActive(staged);
  }
  const saved = FB.save.serialize();
  const rng0 = FB.getRngState(), uid0 = FB.getUidCounter();

  function fnv(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash >>> 0;
  }
  function plain(value) { return value === undefined ? null : JSON.parse(JSON.stringify(value)); }
  function call(fn) {
    try { return plain(fn()); } catch (error) { return { error:String(error && error.message || error) }; }
  }

  /* The former handlers. */
  function legacyHandlers() {
    function councilRule(state, key) { return FB.balanceFor(state, 'player', key); }
    function estatesRule(state, key) { return FB.balanceFor(state, state.player.liege || 'player', key); }
    function standing(state, rid) { return FB.standingOf(state, ref(rid)); }
    function adjustStanding(state, rid, amount, source) {
      return FB.adjustStanding(state, ref(rid), amount, 'council:' + source);
    }
    function adjustLiegeStanding(state, amount, source) {
      return FB.adjustStanding(state, ref(state.player.liege), amount, 'parliament:' + source);
    }
    function schemerTraits() {
      const rules = FBDATA.councilRules || {};
      return Array.isArray(rules.schemerTraits) ? rules.schemerTraits : [];
    }
    function memberByTemper(state, traits, minOp, maxOp) {
      const ms = FB.councilMembers(state);
      const pool = [];
      for (const m of ms) {
        const op = standing(state, m.rid);
        if (traits && traits.indexOf(m.realm.ruler.trait) < 0) continue;
        if (minOp !== undefined && op < minOp) continue;
        if (maxOp !== undefined && op > maxOp) continue;
        pool.push(m);
      }
      return pool.length ? FB.pick(pool) : null;
    }
    function schemer(state) {
      const pool = FB.councilSchemers(state);
      return pool.length ? FB.pick(pool) : null;
    }
    function sycophant(state) {
      return memberByTemper(state, null, councilRule(state, 'councilSycophantStandingFrom'));
    }
    function noteSeatDecision(state, role, authority, seatStanding, source) {
      const seat = FB.councilDecisionSeat(state, role);
      FB.councilAuthority(state, authority);
      if (seat && seat.holderId && seatStanding) adjustStanding(state, seat.holderId, seatStanding, source);
    }
    function noteBoardDecision(state, authority, memberStanding, source) {
      FB.councilAuthority(state, authority);
      for (const member of FB.councilMembers(state)) {
        if (memberStanding) adjustStanding(state, member.rid, memberStanding, source);
      }
    }
    function pendingMotionMatches(state, ctx, result) {
      const politics = state.politics;
      const pending = politics && politics.pendingMotion;
      const court = FB.politicalCourt ? FB.politicalCourt(state) : null;
      return !!(FB.parliamentActive(state) && court && pending && pending.result &&
        court.polityId === pending.polityId && pending.polityId === state.player.liege &&
        pending.polityId === ctx.politicsPolityId && pending.id === ctx.politicsPendingId &&
        pending.motionId === ctx.politicsMotionId && pending.result.passed === result &&
        ctx.politicsResult === (result ? 'pass' : 'fail'));
    }
    function finishPendingMotion(state, ctx) {
      const pending = state.politics && state.politics.pendingMotion;
      if (!pending || !pending.result) return false;
      if (pendingMotionMatches(state, ctx, !!pending.result.passed)) {
        state.politics.pendingMotion = null;
        return true;
      }
      return false;
    }
    function seatChoice(role, key) {
      return function (state) {
        noteSeatDecision(state, role, councilRule(state, key + 'Authority'), councilRule(state, key + 'Standing'), key);
      };
    }
    function boardChoice(key) {
      return function (state) {
        noteBoardDecision(state, councilRule(state, key + 'Authority'), councilRule(state, key + 'Standing'), key);
      };
    }
    const out = {
      council_flatter_kind:function (state) {
        const m = sycophant(state) || FB.pick(FB.councilMembers(state));
        if (m) adjustStanding(state, m.rid, councilRule(state, 'councilFlatterKindStanding'), 'flatter_kind');
      },
      council_flatter_cold:function (state) {
        const m = sycophant(state) || FB.pick(FB.councilMembers(state));
        if (m) adjustStanding(state, m.rid, councilRule(state, 'councilFlatterColdStanding'), 'flatter_cold');
        FB.councilAuthority(state, councilRule(state, 'councilFlatterColdAuthority'));
      },
      council_pet_grant:function (state) {
        const ms = FB.councilMembers(state);
        if (ms.length) adjustStanding(state, FB.pick(ms).rid, councilRule(state, 'councilPetGrantStanding'), 'pet_grant');
      },
      council_pet_deny:function (state) {
        const ms = FB.councilMembers(state);
        if (ms.length) adjustStanding(state, FB.pick(ms).rid, councilRule(state, 'councilPetDenyStanding'), 'pet_deny');
      },
      council_seat_demand_no:function (state) {
        const c = FB.councilEnsure(state);
        if (!c) return;
        const seats = FB.councilSeats(state);
        const traits = schemerTraits();
        const seated = {};
        for (const s of seats) if (c.seats[s.id]) seated[c.seats[s.id]] = 1;
        for (const vid of FB.playerVassals(state)) {
          if (!seated[vid] && traits.indexOf((state.realms[vid].ruler || {}).trait) >= 0) {
            adjustStanding(state, vid, councilRule(state, 'councilSeatDemandNoStanding'), 'seat_demand_no');
            break;
          }
        }
        FB.councilAuthority(state, councilRule(state, 'councilSeatDemandNoAuthority'));
      },
      council_scheme_mercy:function (state) {
        const m = schemer(state);
        if (m) adjustStanding(state, m.rid, councilRule(state, 'councilSchemeMercyStanding'), 'scheme_mercy');
      },
      council_scheme_fest:function (state) {
        const ms = FB.councilMembers(state);
        if (ms.length) adjustStanding(state, FB.pick(ms).rid, councilRule(state, 'councilSchemeFestStanding'), 'scheme_fest');
      },
      council_charter_seal:function (state) {
        FB.councilAuthority(state, councilRule(state, 'councilCharterSealAuthority'));
        const sealStanding = councilRule(state, 'councilCharterSealStanding');
        for (const vid of FB.playerVassals(state)) adjustStanding(state, vid, sealStanding, 'charter_seal');
        if (FB.grantPrivilege) {
          FB.grantPrivilege(state, 'office_confirmation', {
            sourceType:'charter', sourceId:'council_charter', grantorType:'realm', grantorId:'player'
          });
        }
        FB.news(state, FB.msg('news.council.charter_sealed',
          '📜 You set your seal to the charter of liberties. The {term:baron.other} disperse, satisfied — for now.', {}));
      },
      council_defy_hold:function (state) {
        FB.councilAuthority(state, councilRule(state, 'councilDefyHoldAuthority'));
        const holdStanding = councilRule(state, 'councilDefyHoldStanding');
        for (const vid of FB.playerVassals(state)) adjustStanding(state, vid, holdStanding, 'defy_hold');
      },
      council_gift_wave:function (state) {
        const m = sycophant(state) || FB.pick(FB.councilMembers(state));
        if (m) adjustStanding(state, m.rid, councilRule(state, 'councilGiftWaveStanding'), 'gift_wave');
      },
      council_feud_peace:function (state) {
        const ms = FB.councilMembers(state);
        const amount = councilRule(state, 'councilFeudPeaceStanding');
        for (const m of ms.slice(0, councilRule(state, 'councilFeudMembers'))) adjustStanding(state, m.rid, amount, 'feud_peace');
      },
      council_feud_fail:function (state) {
        const ms = FB.councilMembers(state);
        const amount = councilRule(state, 'councilFeudFailStanding');
        for (const m of ms.slice(0, councilRule(state, 'councilFeudMembers'))) adjustStanding(state, m.rid, amount, 'feud_fail');
      },
      council_market_concession:seatChoice('market', 'councilMarketConcession'),
      council_market_prerogative:seatChoice('market', 'councilMarketPrerogative'),
      council_toll_refusal:seatChoice('market', 'councilTollRefusal'),
      council_muster_impose:seatChoice('muster', 'councilMusterImpose'),
      council_muster_concede:seatChoice('muster', 'councilMusterConcede'),
      council_muster_supply:seatChoice('muster', 'councilMusterSupply'),
      council_domain_prepare:boardChoice('councilDomainPrepare'),
      council_domain_custom:boardChoice('councilDomainCustom'),
      council_domain_refuse:boardChoice('councilDomainRefuse'),
      council_sanctuary_confirm:seatChoice('almonry', 'councilSanctuaryConfirm'),
      council_sanctuary_tax:seatChoice('almonry', 'councilSanctuaryTax'),
      council_sanctuary_relief:seatChoice('almonry', 'councilSanctuaryRelief'),
      parliament_aid_up:function (state) {
        const aid = FB.parliamentAidAdjust(state, 1);
        if (aid === null) return;
        FB.news(state, FB.msg('news.parliament.aid_up',
          '⚖ The estates grant the aid — {liege}’s cut of your revenue rises to {pct}%.',
          { liege:FB.realmNameParam(state, state.realms[state.player.liege]), pct:Math.round(aid * 100) }));
      },
      parliament_aid_hike_rebuff:function (state) {
        adjustLiegeStanding(state, estatesRule(state, 'parliamentAidHikeRebuffStanding'), 'aid_hike_rebuff');
      },
      parliament_redress_won:function (state, ctx, ev) {
        const pending = state.politics && state.politics.pendingMotion;
        const aid = FB.parliamentAidAdjust(state, -1);
        if (aid === null) { finishPendingMotion(state, ctx || {}); return; }
        delete state.player.flags.plot_obligation_evidence;
        if (pending && pending.customaryLawAtStart !== false && ctx && ctx.locationId && FB.addModifier) {
          FB.addModifier(state, 'custom_confirmed', ctx.locationId, { sourceEventId:ev && ev.id });
        }
        adjustLiegeStanding(state, estatesRule(state, 'parliamentRedressWonStanding'), 'redress_won');
        FB.news(state, FB.msg('news.parliament.aid_down',
          '⚖ The estates vote redress — {liege}’s cut of your revenue falls to {pct}%.',
          { liege:FB.realmNameParam(state, state.realms[state.player.liege]), pct:Math.round(aid * 100) }));
        finishPendingMotion(state, ctx || {});
      },
      parliament_redress_lost:function (state, ctx) {
        delete state.player.flags.plot_obligation_evidence;
        adjustLiegeStanding(state, estatesRule(state, 'parliamentRedressLostStanding'), 'redress_lost');
        finishPendingMotion(state, ctx || {});
      },
      parliament_trade_redress:function (state) {
        const aid = FB.parliamentAidAdjust(state, -1);
        if (aid === null) return;
        adjustLiegeStanding(state, estatesRule(state, 'parliamentTradeRedressStanding'), 'trade_redress');
        FB.news(state, FB.msg('news.parliament.trade_redress',
          '⚖ The estates bind market charter and redress together — {liege}’s aid falls to {pct}%.',
          { liege:FB.realmNameParam(state, state.realms[state.player.liege]), pct:Math.round(aid * 100) }));
      },
      parliament_scutage_pass:function (state, ctx) {
        if (!FB.systemEnabled(state, 'scutage')) return false;
        const obl = FB.parliamentEnsure(state);
        if (!obl) { finishPendingMotion(state, ctx || {}); return; }
        obl.scutage = true;
        obl.aid = FB.clamp(Math.round((obl.aid + estatesRule(state, 'parliamentScutageAidRise')) * 100) / 100,
          estatesRule(state, 'parliamentAidMin') || 0.10, estatesRule(state, 'parliamentAidMax') || 0.40);
        adjustLiegeStanding(state, estatesRule(state, 'parliamentScutagePassStanding'), 'scutage_pass');
        FB.news(state, FB.msg('news.parliament.scutage',
          '🛡 The estates vote scutage — silver, not spears, when {liege} calls the banners (the aid rises to {pct}%).',
          { liege:FB.realmNameParam(state, state.realms[state.player.liege]), pct:Math.round(obl.aid * 100) }));
        finishPendingMotion(state, ctx || {});
      },
      parliament_scutage_lost:function (state, ctx) { finishPendingMotion(state, ctx || {}); },
      parliament_motion_done:function (state, ctx) { finishPendingMotion(state, ctx || {}); },
      parliament_levy_relief_won:function (state, ctx, ev) {
        const pid = ctx && ctx.locationId || state.player.provinceId;
        if (pid) FB.addModifier(state, 'levy_exemption', pid, { sourceEventId:ev && ev.id });
        const aid = FB.parliamentAidAdjust(state, 1);
        if (aid !== null) {
          FB.news(state, FB.msg('news.parliament.levy_relief',
            '🌾 The estates free your county from the levy — the aid rises to {pct}% in exchange.',
            { pct:Math.round(aid * 100) }));
        }
        finishPendingMotion(state, ctx || {});
      },
      parliament_revocation_consent_pass:function (state, ctx) {
        const obl = FB.parliamentEnsure(state);
        if (obl) obl.revocationConsent = true;
        FB.news(state, FB.msg('news.parliament.revocation_consent',
          '🗳 The estates bind {liege} to seek their consent before any new aid.',
          { liege:FB.realmNameParam(state, state.realms[state.player.liege]) }));
        finishPendingMotion(state, ctx || {});
      }
    };
    return out;
  }

  const COUNCIL_SEQUENCE = ['council_flatter_kind', 'council_flatter_cold', 'council_pet_grant',
    'council_pet_deny', 'council_seat_demand_yes', 'council_seat_demand_no', 'council_scheme_mercy',
    'council_scheme_fest', 'council_gift_take', 'council_gift_wave', 'council_feud_side',
    'council_feud_peace', 'council_feud_fail', 'council_market_concession', 'council_market_prerogative',
    'council_toll_refusal', 'council_muster_impose', 'council_muster_concede', 'council_muster_supply',
    'council_domain_prepare', 'council_domain_custom', 'council_domain_refuse',
    'council_sanctuary_confirm', 'council_sanctuary_tax', 'council_sanctuary_relief',
    'council_flatter_kind', 'council_gift_wave', 'council_war_chest', 'council_scheme_punish',
    'council_scheme_mercy', 'council_defy_hold', 'council_charter_seal', 'council_defy_fail'];
  const ESTATES_SEQUENCE = ['parliament_aid_up', 'parliament_aid_hike_rebuff', 'parliament_redress_lost',
    'parliament_trade_redress', 'parliament_scutage_pass', 'parliament_scutage_lost',
    'parliament_motion_done', 'parliament_subsidy_pay', 'parliament_redress_won',
    'parliament_levy_relief_won', 'parliament_aid_up', 'parliament_aid_up', 'parliament_aid_up',
    'parliament_aid_up', 'parliament_revocation_consent_pass', 'parliament_trade_redress',
    'parliament_trade_redress', 'parliament_trade_redress', 'parliament_trade_redress',
    'parliament_trade_redress', 'parliament_trade_redress', 'parliament_redress_won'];

  function run(legacy) {
    FB.save.restore(JSON.parse(saved));
    FB.game.setPaused(true);
    FB.setRngState(rng0);
    FB.setUidCounter(uid0);
    const s = FB.state;
    s.eventQueue = [];
    const replaced = legacy ? legacyHandlers() : {};
    const kept = {};
    Object.keys(replaced).forEach(function (id) { kept[id] = FB.fns[id]; FB.fns[id] = replaced[id]; });
    const calls = {};
    let vocabulary = 0;
    try {
      const sequence = institution === 'council' ? COUNCIL_SEQUENCE : ESTATES_SEQUENCE;
      const ctx = institution === 'council' ? {} : { locationId:s.player.provinceId };
      sequence.forEach(function (id, i) {
        if (!legacy && FB.institutionEffectHandler(id)) vocabulary++;
        calls[i + ':' + id] = call(function () { return FB.fns[id](s, Object.assign({}, ctx), { id:'proof' }); });
        calls[i + ':' + id + ':after'] = institution === 'council'
          ? call(function () { return [s.council && s.council.authority, FB.councilAvgStanding(s)]; })
          : call(function () { return [FB.parliamentAid(s), FB.parliamentScutage(s),
            FB.standingOf(s, ref(s.player.liege))]; });
      });
    } finally {
      Object.keys(kept).forEach(function (id) { FB.fns[id] = kept[id]; });
    }
    const text = JSON.stringify(s);
    return { rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(), stateFnv:fnv(text),
      stateBytes:text.length, callsFnv:fnv(JSON.stringify(calls)), calls:calls, vocabulary:vocabulary };
  }
  const shipped = run(false);
  const former = run(true);
  return { facts:facts, shipped:shipped, former:former };
}

for (const id of ['867', '1066']) {
  test(id + ' council and Estates effects reproduce the former handlers exactly',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser records the hashes.');
      const ruler = RULERS[id];
      await startRuler(page, testInfo, ruler, null);
      const result = await page.evaluate(reproduce, ruler.institution);
      if (ruler.institution === 'council') {
        expect(result.facts.members, 'officers sit on the council').toBeGreaterThanOrEqual(3);
        expect(result.shipped.vocabulary, 'converted council effects run through the vocabulary').toBe(27);
      } else {
        expect(result.facts.active, 'the duke sits in the Estates').toBe(true);
        expect(result.shipped.vocabulary, 'converted Estates effects run through the vocabulary').toBe(21);
      }
      expect(result.shipped.calls).toEqual(result.former.calls);
      expect({ rng:result.shipped.rng, uid:result.shipped.uid, state:result.shipped.stateFnv,
        bytes:result.shipped.stateBytes, calls:result.shipped.callsFnv })
        .toEqual({ rng:result.former.rng, uid:result.former.uid, state:result.former.stateFnv,
          bytes:result.former.stateBytes, calls:result.former.callsFnv });
    });
}

test('mod candidates are checked purely and reject faulty vocabulary rows',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (mod) {
      const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
      function variant(change) {
        const copy = JSON.parse(JSON.stringify(mod));
        change(copy);
        return FB.mods.validate(copy);
      }
      const out = {
        valid:FB.mods.validate(JSON.parse(JSON.stringify(mod))),
        countyKey:variant(function (m) { m.councilSeats.vocab_scholar.bonusKey = 'marketFlow'; }),
        unknownKey:variant(function (m) { m.councilSeats.vocab_scholar.bonusKey = 'goldRain'; }),
        unknownKind:variant(function (m) { m.councilSeats.vocab_scholar.holderEligibility = 'vocab_missing'; }),
        badKindField:variant(function (m) { m.councilEligibility.vocab_same_culture.wealth = 3; }),
        councilTarget:variant(function (m) { m.institutionEffects.vocab_charter_carried.steps[2].target = 'board'; }),
        unknownModifier:variant(function (m) { m.institutionEffects.vocab_charter_carried.steps[1].modifier = 'vocab_missing'; }),
        engineHandler:variant(function (m) { m.institutionEffects.vocab_charter_carried.handler = 'parliament_subsidy_pay'; }),
        takenHandler:variant(function (m) { m.institutionEffects.vocab_charter_carried.handler = 'parliament_aid_up'; }),
        weightOnCouncil:variant(function (m) { m.institutionRules.vocab_territorial_weights.institution = 'council'; }),
        unknownForm:variant(function (m) { m.institutionRules.vocab_territorial_weights.governmentForms = ['vocab_missing']; })
      };
      out.pure = JSON.stringify([JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()]) === JSON.stringify(before);
      return out;
    }, VOCABULARY_MOD);
    expect(result.valid).toEqual([]);
    expect(result.pure, 'validation writes nothing').toBe(true);
    ['countyKey', 'unknownKey', 'unknownKind', 'badKindField', 'councilTarget', 'unknownModifier',
      'engineHandler', 'takenHandler', 'weightOnCouncil', 'unknownForm'].forEach(function (key) {
      expect(result[key].length, key + ' is rejected').toBe(1);
    });
    expect(result.countyKey[0]).toContain('does not apply to a realm');
    expect(result.unknownKind[0]).toContain('councilEligibility kind');
    expect(result.engineHandler[0]).toContain('engine effect');
    expect(result.takenHandler[0]).toContain('already held');
  });

test('a JSON mod seat with a realm effect key and a new eligibility kind works',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
    await startRuler(page, testInfo, RULERS['867'], [VOCABULARY_MOD]);
    const result = await page.evaluate(function () {
      const s = FB.state;
      FB.councilEnsure(s);
      const seat = FB.councilSeat('vocab_scholar', s);
      const baseline = FB.councilSeat('seneschal', s);
      const mine = s.chars[s.player.charId].culture;
      function cultureOf(rid) {
        const c = FB.realmRulerCharacterSnapshot(s, rid);
        return c && c.culture || s.realms[rid].ruler && s.realms[rid].ruler.culture;
      }
      const vassals = FB.playerVassals(s).slice().sort();
      const same = vassals.filter(function (rid) { return cultureOf(rid) === mine; });
      /* One vassal takes another culture for the negative case. */
      const stranger = same[same.length - 1];
      const other = Object.keys(FBDATA.cultures).filter(function (id) { return id !== mine; }).sort()[0];
      const c = FB.realmRulerCharacterSnapshot(s, stranger);
      if (c && s.chars[c.id]) s.chars[c.id].culture = other;
      if (s.realms[stranger].ruler) s.realms[stranger].ruler.culture = other;
      const kin = same.filter(function (rid) { return rid !== stranger; })[0];
      const out = {
        seat:seat && { bonusKey:seat.bonusKey, bonusAmount:seat.bonusAmount, kind:seat.holderEligibility },
        sameCount:same.length,
        strangerKind:FB.councilHolderEligible(s, seat, stranger, true),
        strangerBaseline:FB.councilHolderEligible(s, baseline, stranger, true),
        kinKind:FB.councilHolderEligible(s, seat, kin, true)
      };
      const before = FB.realmModBonus(s, 'researchSpeed', 'player');
      out.appointed = FB.councilAppoint(s, 'vocab_scholar', kin, { confirmed:true });
      out.bonus = FB.councilBonus(s, 'researchSpeed');
      out.realmDelta = Math.round((FB.realmModBonus(s, 'researchSpeed', 'player') - before) * 1000) / 1000;
      out.otherRealm = FB.realmModBonus(s, 'researchSpeed', vassals[0]) === FB.realmModBonus(s, 'researchSpeed', vassals[0]);
      /* A dismissed seat refills only with a holder its kind admits. */
      FB.councilDismiss(s, 'vocab_scholar');
      FB.councilEnsure(s);
      const holder = s.council.seats.vocab_scholar;
      out.refill = holder ? FB.councilHolderEligible(s, seat, holder, false) : null;
      out.refillStranger = holder === stranger;
      return out;
    });
    expect(result.seat).toEqual({ bonusKey:'researchSpeed', bonusAmount:0.2, kind:'vocab_same_culture' });
    expect(result.sameCount, 'same-culture vassals for the kind').toBeGreaterThanOrEqual(2);
    expect(result.strangerKind).toBe(false);
    expect(result.strangerBaseline, 'a direct-vassal seat still admits the stranger').toBe(true);
    expect(result.kinKind).toBe(true);
    expect(result.appointed).toEqual(expect.objectContaining({ appointed:true, seatId:'vocab_scholar' }));
    expect(result.bonus).toBeCloseTo(0.2, 6);
    expect(result.realmDelta, 'the seat feeds the realm research effect').toBeCloseTo(0.2, 6);
    expect(result.refillStranger).toBe(false);
    if (result.refill !== null) expect(result.refill).toBe(true);
  });

test('a JSON mod motion from the effect vocabulary is carried and applied, weighed by its government',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
    await startRuler(page, testInfo, RULERS['1066'], [VOCABULARY_MOD]);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      const out = {};
      const form = FB.governments.forRealm(s, p.liege);
      out.form = form && form.id;
      out.weights = FB.parliamentBlocWeights(s);
      const otherForm = Object.keys(s.realms).sort().filter(function (rid) {
        const f = FB.governments.forRealm(s, rid);
        return f && f.id !== 'territorial';
      })[0];
      out.otherRule = otherForm ? FB.institutionRule(s, 'estates', otherForm).id : null;
      p.gold = Math.max(p.gold, 100);
      FB.parliamentEnsure(s);
      /* The seeded court decides no bloc's size here: the player's house stays
         outside the crown bloc, and the liege's vassals join it, the most
         influential first, until the crown holds the customary majority. */
      s.politics.allegiances.player = { blocId:'independent:player', reviewedYear:s.date.year };
      const vassals = FB.politicalCourt(s).houses.filter(function (house) {
        return !house.isRuler && !house.isPlayer;
      }).sort(function (a, b) { return b.influence - a.influence || (a.id < b.id ? -1 : 1); });
      function crownHolds() {
        const summary = FB.politicalSummary(s);
        return summary.blocs.some(function (bloc) {
          return bloc.archetypeId === 'crown' && bloc.influence >= summary.majority;
        });
      }
      while (!crownHolds() && vassals.length) {
        const house = vassals.shift();
        s.realms[house.id].favor = 40;
        s.politics.allegiances[house.id] = { blocId:'crown', reviewedYear:s.date.year };
      }
      out.crownMajority = crownHolds();
      out.status = FB.parliamentMotionStatus(s, 'vocab_charter_motion');
      const aid0 = FB.parliamentAid(s), prestige0 = p.prestige;
      const standing0 = FB.standingOf(s, { kind:'realm', id:p.liege });
      out.begun = FB.parliamentBeginMotion(s, 'vocab_charter_motion');
      const pending = s.politics.pendingMotion;
      /* The crown bloc opposes the motion; every other bloc backs it. The
         crown holds the customary majority alone, so only its declared
         weight of zero lets the other blocs carry the vote. */
      const blocs = FB.politicalMotionForecast(s, 'vocab_charter_motion').blocs;
      blocs.forEach(function (bloc) { pending.pledges[bloc.id] = bloc.archetypeId === 'crown' ? 'oppose' : 'support'; });
      const forecast = FB.politicalMotionForecast(s, 'vocab_charter_motion');
      out.crown = forecast.blocs.filter(function (bloc) { return bloc.archetypeId === 'crown'; }).length;
      out.others = forecast.blocs.filter(function (bloc) {
        return bloc.archetypeId !== 'crown' && bloc.influence > 0;
      }).length;
      out.customaryPass = forecast.supportInfluence >= forecast.majority;
      const tally = FB.parliamentWeightedTally(s, forecast);
      let support = 0, total = 0;
      forecast.blocs.forEach(function (bloc) {
        const w = bloc.archetypeId === 'crown' ? 0 : 1;
        total += bloc.influence * w;
        if (bloc.posture === 'support') support += bloc.influence * w;
      });
      out.tally = [tally.supportWeight, tally.totalWeight];
      out.declared = [support, total];
      FB.parliamentCallVote(s);
      out.passed = pending.result.passed;
      out.declaredPass = support > total / 2;
      const item = (s.eventQueue || []).filter(function (entry) { return entry.id === 'vocab_charter_vote'; })[0];
      out.queued = !!item;
      if (item) {
        const ev = FB.eventById(item.id);
        out.passedGate = FB.fns.parliament_motion_passed(s, item.ctx);
        FB.resolveEventOption(s, ev, ev.options[0], item.ctx);
        const pid = item.ctx.locationId || p.provinceId;
        out.charter = FB.hasModifier(s, 'market_charter', pid);
      }
      out.aidStep = Math.round((aid0 - FB.parliamentAid(s)) * 100) / 100;
      out.prestige = p.prestige - prestige0;
      out.standing = FB.standingOf(s, { kind:'realm', id:p.liege }) - standing0;
      out.finished = !s.politics.pendingMotion;
      return out;
    });
    expect(result.form, 'the liege rules a territorial realm').toBe('territorial');
    expect(result.weights).toEqual({ crown:0 });
    if (result.otherRule !== null) expect(result.otherRule, 'another form keeps the default row').toBe('customary_estates');
    expect(result.status).toEqual(expect.objectContaining({ ready:true }));
    expect(result.begun).toBe(true);
    expect(result.crownMajority, 'the crown bloc holds the customary majority').toBe(true);
    expect(result.crown, 'the crown bloc sits').toBe(1);
    expect(result.others, 'other blocs with influence sit').toBeGreaterThan(0);
    expect(result.tally).toEqual(result.declared);
    expect(result.passed).toBe(result.declaredPass);
    expect(result.passed, 'without the crown’s weight the other blocs carry the motion').toBe(true);
    expect(result.customaryPass, 'unweighted, the opposing crown would defeat it').toBe(false);
    expect(result.queued).toBe(true);
    expect(result.passedGate).toBe(true);
    expect(result.charter).toBe(true);
    expect(result.aidStep).toBe(0.05);
    expect(result.prestige).toBeGreaterThanOrEqual(2);
    expect(result.standing).toBeLessThan(0);
    expect(result.finished, 'the effect closes the motion').toBe(true);
  });
