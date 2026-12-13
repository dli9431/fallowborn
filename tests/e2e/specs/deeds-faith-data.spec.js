'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');
const { openGameWithMods } = require('../support/game/stored-mod');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, ['index.html', 'data/actions.js', 'js/actions.js',
  'js/action_conditions.js', 'js/mods.js', 'js/papacy.js', 'js/episcopal_claims.js',
  'js/religious_cases.js', 'js/government_ecclesiastical.js', 'js/economy.js', 'js/abbeys.js',
  'js/holywar.js', 'js/model.js', 'js/station.js', 'js/systems.js', 'js/world.js',
  'data/systems.js', 'data/cultures.js', 'data/traits.js', 'data/economy.js', 'data/episcopal_claims.js',
  'data/religious_cases.js', 'data/starts.js', 'data/starts_claimants_1066.js',
  'data/starts_church_rulers.js', 'data/bookmark_church_rulers.js', 'data/bookmark_1241.js']);

/* Faith and church deeds decide who is offered them through data visibility
   and eligibility records. Protected engine guards remain only where a
   transaction needs its own context. The lists, blocked reasons and their
   order match the former handler checks. */

test.describe.configure({ mode:'parallel' });

const FARMER_867 = { bookmark:'867', scenario:'farmer', code:'PARITY-867-farmer-london-m-Parity' };
const KING_1066 = { bookmark:'1066', scenario:'harold_1066', declaredOpening:true };
const BISHOP_1241 = { bookmark:'1241', scenario:'konrad_cologne_1241', declaredOpening:true,
  revision:'church_rulers_v1' };

const OWNED = ['abbeys', 'bishopric', 'call_great_holy_war', 'church_council', 'church_dealings',
  'claim_caliphate', 'convene_synod', 'convert_faith', 'ecclesiastical_court', 'extraordinary_tithe',
  'give_alms', 'hold_feast', 'join_great_holy_war', 'papacy', 'religious_activities',
  'religious_membership', 'renew_great_holy_war_vow', 'restore_papacy', 'seek_absolution',
  'seek_blessing', 'visit_diocese', 'withdraw_great_holy_war'];
// Offered by data alone; convert_faith and convene_synod keep a protected can.
const DATA_ONLY = ['seek_blessing', 'papacy', 'convert_faith', 'give_alms', 'bishopric', 'abbeys',
  'visit_diocese', 'ecclesiastical_court', 'convene_synod', 'extraordinary_tithe', 'hold_feast',
  'church_council'];
// Shown only when a protected guard confirms the transaction's own context.
const GUARDED = ['seek_absolution', 'restore_papacy', 'claim_caliphate', 'call_great_holy_war',
  'join_great_holy_war', 'renew_great_holy_war_vow', 'withdraw_great_holy_war', 'church_dealings',
  'religious_activities', 'religious_membership'];
// Simple effects run from deedEvents or deedRoutines, never from a handler run.
const SIMPLE = ['seek_blessing', 'give_alms', 'visit_diocese', 'ecclesiastical_court', 'convene_synod',
  'extraordinary_tithe', 'hold_feast'];

const EXCOMMUNICATED_REASON = 'The excommunicated may not seek a blessing.';
const POOR_FEAST_REASON = 'Too poor to feast anyone.';

/* A village chapel: a feast for freeholders that wants a richer table, an
   offering for a blessing, alms only where the faith keeps a papacy, and an
   imported vigil. */
const CHAPEL = {
  name:'Village chapel',
  deeds:[
    { id:'hold_feast', visibility:{ station:'isFreeholder' },
      eligibility:{ reason:'The village expects a richer table.', goldMin:40 } },
    { id:'seek_blessing',
      eligibility:{ reason:'Bring an offering of ten coins, in good standing with the Church.',
        goldMin:10, underExcommunication:false } },
    { id:'give_alms', visibility:{ faithSystemsAll:['papacy'] } },
    { id:'chapel_vigil', handler:'declarative_deed', label:'Keep a chapel vigil',
      desc:'Sit the night through by the chapel candles.', order:9410, group:'faith',
      cooldownDays:30, spendsDay:false,
      visibility:{ faithSystemsAll:['papacy'], holdsBishopric:false },
      eligibility:{ reason:'A vigil candle costs twenty coins.', goldMin:20 },
      costs:{ gold:2 }, effects:{ piety:3 } }
  ]
};

/* A hermit's rule: blessings only for elders, conversion only for the
   excommunicated, the papal court for every faithful household, guarded
   deeds widened to every adult, and a retreat kept apart from church
   business. */
const HERMIT = {
  name:'Hermit rule',
  deeds:[
    { id:'seek_blessing', visibility:{ ageMin:60 } },
    { id:'convert_faith', visibility:{ underExcommunication:true } },
    { id:'papacy', visibility:{ faithSystemsAll:['papacy'] } },
    { id:'restore_papacy', visibility:{ ageMin:16 } },
    { id:'withdraw_great_holy_war', visibility:{ ageMin:16 } },
    { id:'hermit_retreat', handler:'declarative_deed', label:'Retreat to the hermitage',
      desc:'Leave the village for a season of prayer.', order:9420, group:'faith',
      cooldownDays:60, spendsDay:false,
      visibility:{ faithSystemsAll:['papacy'], episcopalClaimParty:false, religiousCaseParty:false,
        synodalFeeAgenda:false },
      eligibility:{ reason:'A retreat needs twenty coins for the road.', goldMin:20 },
      costs:{ gold:5 }, effects:{ piety:2 } }
  ]
};

/* The deed handler entries in the engine source, by id. */
function deedHandlerSources() {
  const source = fs.readFileSync(path.resolve(__dirname, '../../../js/actions.js'), 'utf8');
  const block = source.slice(source.indexOf('const DEED_HANDLERS = ['),
    source.indexOf('const FOCUS_HANDLER_BY_ID'));
  const pattern = /\n {2}\{ ?id: ?'([a-z0-9_]+)'/g, marks = [], entries = {};
  let match;
  while ((match = pattern.exec(block))) marks.push({ id:match[1], at:match.index });
  marks.forEach(function (mark, i) {
    entries[mark.id] = block.slice(mark.at, i + 1 < marks.length ? marks[i + 1].at : block.length);
  });
  return entries;
}

/* For each named stage, the changed deeds offered now and under a frozen copy
   of the former handler checks, on two separate copies of the same staged
   campaign. Stubbed module reads stand in for a claim, a case or an agenda. */
function faithParity(stageNames) {
  const s = FB.state;
  function me(state) { return state.chars[state.player.charId]; }
  const former = {
    seek_blessing:{ show:function () { return true; },
      can:function (state) {
        return FB.playerExcommunicated && FB.playerExcommunicated(state)
          ? FB.T('The excommunicated may not seek a blessing.') : true;
      } },
    seek_absolution:{ show:function (state) {
      const c = me(state);
      const rules = c && FB.faithValue(state, c.religion, 'head.absolution').value;
      return c && rules !== null && (rules || FB.faithValue(state, c.religion, 'systems.papacy').value) &&
        FB.playerExcommunicated && FB.playerExcommunicated(state);
    } },
    papacy:{ show:function (state) {
      const c = me(state);
      return c && FB.faithHasSystem(c.religion, 'papacy', state) && !!FB.ensurePapacy &&
        (FB.station.isLanded(state.player, state) ||
          FB.professionHasRole(state.player.profession, ['cloister', 'clergy']) ||
          !!(FB.hasBishopric && FB.hasBishopric(state, c)) ||
          !!(FB.papalOfficeOf && FB.papalOfficeOf(state, c)));
    } },
    restore_papacy:{ show:function (state) {
      return FB.faithHasSystem(me(state).religion, 'papacy', state) && FB.isPlayerSovereign(state) &&
        !!FB.religiousHeadVacancy(state, FB.playerHeadFaith(state));
    } },
    claim_caliphate:{ show:function (state) {
      return !!(FB.religiousHeads.forFaith(state, me(state).religion) || {}).contest &&
        FB.station.isRoyal(state.player, state) &&
        (!!FB.religiousHeadVacancy(state, FB.playerHeadFaith(state)) || !!FB.caliphateWarCause(state));
    } },
    convert_faith:{ show:function () { return true; } },
    give_alms:{ show:function () { return true; } },
    bishopric:{ show:function (state) {
      return !!(FB.episcopalClaims && FB.episcopalClaims.entry(state, 'bishopric') ||
        FB.hasBishopric && FB.hasBishopric(state, me(state)));
    } },
    abbeys:{ show:function (state) { return !!(FB.abbeyAccess && FB.abbeyAccess(state)); } },
    visit_diocese:{ show:function (state) {
      return !!(FB.episcopalClaims && FB.episcopalClaims.entry(state, 'visit_diocese') ||
        FB.hasBishopric && FB.hasBishopric(state, me(state)));
    } },
    ecclesiastical_court:{ show:function (state) {
      return !!(FB.religiousCases && FB.religiousCases.entry(state) ||
        FB.episcopalClaims && FB.episcopalClaims.entry(state, 'ecclesiastical_court') ||
        FB.hasBishopric && FB.hasBishopric(state, me(state)));
    } },
    convene_synod:{ show:function (state) {
      return !!(FB.bishopricSnapshot(state, me(state)) || FB.religiousCases.synodalFeeAgenda(state));
    } },
    extraordinary_tithe:{ show:function (state) {
      return !!(FB.hasBishopric && FB.hasBishopric(state, me(state)));
    } },
    hold_feast:{ show:function (state) { return FB.station.isLanded(state.player, state); },
      can:function (state) { return state.player.gold >= 5 ? true : 'Too poor to feast anyone.'; } },
    church_council:{ show:function (state) { return FB.station.rulesRealm(state.player, state); } }
  };
  const ids = Object.keys(former).sort(), records = {};
  FBDATA.deeds.forEach(function (def) { if (former[def.id]) records[def.id] = def; });
  function careerWith(role) {
    return Object.keys(FBDATA.careers).sort().filter(function (id) {
      return FB.professionHasRole(id, [role]);
    })[0] || null;
  }
  const otherFaith = Object.keys(FBDATA.religions).sort().filter(function (id) {
    return FB.faithExists(id, s) && !FB.faithHasSystem(id, 'papacy', s);
  })[0] || null;
  function excommunicate(state, c) {
    const papacy = FB.ensurePapacy(state);
    if (!papacy) return false;
    const oid = FB.papalObedienceForCharacter(state, c) || papacy.romanObedience;
    papacy.excommunications[oid + ':' + c.id] = { targetId:c.id, targetRealmId:'player', obedienceId:oid,
      cause:'penance', issuedTurn:state.turn, clearedTurn:null };
    FB.addTrait(c, 'excommunicated', state);
    return true;
  }
  function seat(state, c) {
    delete c.bishopricVacatedTurn;
    c.bishopric = { seeProvinceId:state.player.provinceId, appointedTurn:state.turn, previousTier:2,
      appointerKind:'canonical', appointerId:null, investiturePolicy:'canonical' };
    return true;
  }
  function vacate(state, religion) {
    if (!FB.faithExists(religion, state)) return false;
    FB.ensureReligiousHeads(state);
    const office = FB.faithOfficeId(religion, state);
    if (!office) return false;
    state.religiousHeads[office] = null;
    state.religiousHeadVacancies[office] = { turn:state.turn, formerHolder:null };
    return true;
  }
  const STAGES = {
    base:function () { return true; },
    serf:function (state) { state.player.tier = 0; state.chars[state.player.charId].unfree = true; return true; },
    excommunicated:excommunicate,
    bishop:seat,
    legacyBishop:function (state) { state.player.flags.bishop = 1; return true; },
    popeFlag:function (state, c) { seat(state, c); state.player.flags.pope = 1; return true; },
    clergy:function (state) { state.player.profession = careerWith('clergy'); return !!state.player.profession; },
    cloister:function (state) {
      state.player.profession = careerWith('cloister');
      return !!state.player.profession;
    },
    cardinal:function (state, c) {
      const papacy = FB.ensurePapacy(state);
      if (!papacy) return false;
      (papacy.cardinals || (papacy.cardinals = {}))[c.id] = { office:'cardinal',
        obedienceId:papacy.romanObedience };
      return true;
    },
    otherFaith:function (state, c) { c.religion = otherFaith; return !!otherFaith; },
    child:function (state, c) { c.born = state.date.year - 10; return true; },
    poor:function (state) { state.player.gold = 3; return true; },
    vacancy:function (state, c) { return vacate(state, c.religion); },
    caliphVacancy:function (state, c) {
      if (!vacate(state, 'sunni')) return false;
      c.religion = 'sunni';
      return true;
    },
    claims:function () { return true; },
    cases:function () { return true; },
    agenda:function () { return true; }
  };
  const STUBS = {
    claims:[FB.episcopalClaims, 'list', function () { return [{}]; }],
    cases:[FB.religiousCases, 'entry', function () { return true; }],
    agenda:[FB.religiousCases, 'synodalFeeAgenda', function () { return { stub:true }; }]
  };
  const result = {};
  stageNames.forEach(function (name) {
    const staged = JSON.parse(JSON.stringify(s));
    staged.player.cooldowns = {};
    const ok = STAGES[name](staged, me(staged));
    const text = JSON.stringify(staged);
    const live = JSON.parse(text), old = JSON.parse(text);
    const stub = STUBS[name], original = stub && stub[0][stub[1]];
    if (stub) stub[0][stub[1]] = stub[2];
    try {
      const now = [], before = [], reasons = {};
      // Every list is read before any blocked reason, as the Deeds list does.
      ids.forEach(function (id) {
        const action = FB.deeds.action(id), section = FB.deeds.sectionForAction(action, 'theme');
        if (action.show(live)) now.push(id);
        if (FB.deeds.sections(old, 'theme').some(function (row) { return row.id === section; }) &&
          FB.systemContentEnabled(old, records[id]) && !!former[id].show(old)) before.push(id);
      });
      ids.filter(function (id) { return !!former[id].can; }).forEach(function (id) {
        const status = FB.instantStatus(live, id, { deferPreview:true });
        reasons[id] = { now:now.indexOf(id) >= 0 ? FB.deeds.action(id).can(live) : null,
          before:before.indexOf(id) >= 0 ? former[id].can(old) : null, listed:status.reason };
      });
      result[name] = { staged:ok, now:now, before:before, reasons:reasons,
        typeSections:{
          abbeys:FB.deeds.sectionForAction(FB.deeds.action('abbeys'), 'action-type', live),
          papacy:FB.deeds.sectionForAction(FB.deeds.action('papacy'), 'action-type', live)
        } };
    } finally {
      if (stub) stub[0][stub[1]] = original;
    }
  });
  return result;
}

function expectParity(result) {
  Object.keys(result).forEach(function (name) {
    const row = result[name];
    expect(row.staged, name).toBe(true);
    expect(row.now, name).toEqual(row.before);
    Object.keys(row.reasons).forEach(function (id) {
      expect(row.reasons[id].now, name + ' ' + id).toEqual(row.reasons[id].before);
    });
  });
}

function expectOffered(result, name, shown, hidden) {
  shown.forEach(function (id) { expect(result[name].now, name + ' offers ' + id).toContain(id); });
  (hidden || []).forEach(function (id) { expect(result[name].now, name + ' hides ' + id).not.toContain(id); });
}

test('faith and church deed handlers keep show only as a protected guard', async function () {
  const handlers = deedHandlerSources();
  DATA_ONLY.forEach(function (id) {
    expect(handlers[id], id).toBeDefined();
    expect(/\bshow\s*:/.test(handlers[id]), id + ' has no handler show').toBe(false);
  });
  SIMPLE.forEach(function (id) {
    expect(/\brun\s*:/.test(handlers[id]), id + ' has no handler run').toBe(false);
  });
  GUARDED.forEach(function (id) {
    expect(handlers[id], id).toBeDefined();
    expect(/\bshow\s*:/.test(handlers[id]), id + ' keeps its guard').toBe(true);
    expect(handlers[id], id).toContain('Protected guard');
  });
  expect(DATA_ONLY.concat(GUARDED).sort()).toEqual(OWNED);
});

test('a household farmer is offered the same faith deeds as before in every church role',
  async function ({ page }, info) {
    await startParityGame(page, info, FARMER_867);
    const result = await page.evaluate(faithParity, ['base', 'serf', 'excommunicated', 'bishop', 'legacyBishop',
      'popeFlag', 'clergy', 'cloister', 'cardinal', 'claims', 'cases', 'agenda', 'otherFaith', 'child',
      'poor', 'vacancy', 'caliphVacancy']);
    expectParity(result);
    expect(result.base.now).toEqual(['abbeys', 'convert_faith', 'give_alms', 'seek_blessing']);
    expectOffered(result, 'serf', ['give_alms', 'seek_blessing'], ['abbeys', 'papacy']);
    expect(result.base.typeSections).toEqual({ abbeys:'personal', papacy:'personal' });
    expect(result.clergy.typeSections).toEqual({ abbeys:'personal', papacy:'personal' });
    expect(result.cloister.typeSections).toEqual({ abbeys:'personal', papacy:'personal' });
    expectOffered(result, 'excommunicated', ['seek_absolution', 'seek_blessing']);
    expect(result.excommunicated.reasons.seek_blessing.listed).toBe(EXCOMMUNICATED_REASON);
    expect(result.base.reasons.seek_blessing.listed).toBe('');
    ['bishop', 'legacyBishop'].forEach(function (name) {
      expectOffered(result, name, ['bishopric', 'visit_diocese', 'ecclesiastical_court', 'convene_synod',
        'extraordinary_tithe', 'papacy']);
    });
    expectOffered(result, 'popeFlag', [], ['bishopric', 'extraordinary_tithe']);
    ['clergy', 'cloister', 'cardinal'].forEach(function (name) {
      expectOffered(result, name, ['papacy'], ['bishopric']);
    });
    expectOffered(result, 'claims', ['bishopric', 'visit_diocese', 'ecclesiastical_court'],
      ['convene_synod', 'extraordinary_tithe']);
    expectOffered(result, 'cases', ['ecclesiastical_court'], ['bishopric', 'visit_diocese']);
    expectOffered(result, 'agenda', ['convene_synod'], ['bishopric', 'extraordinary_tithe']);
    expectOffered(result, 'otherFaith', ['give_alms', 'seek_blessing'], ['abbeys', 'papacy']);
    expectOffered(result, 'child', [], ['abbeys']);
    expectOffered(result, 'vacancy', [], ['restore_papacy']);
    expectOffered(result, 'caliphVacancy', [], ['claim_caliphate']);
  });

test('a king keeps his feast, its poverty reason and the papal and caliphal claims as before',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, KING_1066);
    const result = await page.evaluate(faithParity, ['base', 'poor', 'excommunicated', 'vacancy',
      'caliphVacancy', 'bishop', 'otherFaith']);
    expectParity(result);
    expectOffered(result, 'base', ['hold_feast', 'papacy', 'seek_blessing'], ['restore_papacy']);
    expect(result.base.reasons.hold_feast.listed).toBe('');
    expectOffered(result, 'poor', ['hold_feast']);
    expect(result.poor.reasons.hold_feast.listed).toBe(POOR_FEAST_REASON);
    expect(result.excommunicated.reasons.seek_blessing.listed).toBe(EXCOMMUNICATED_REASON);
    expectOffered(result, 'vacancy', ['restore_papacy'], ['claim_caliphate']);
    expectOffered(result, 'caliphVacancy', ['claim_caliphate'], ['restore_papacy', 'papacy']);
    expect(result.base.typeSections).toEqual({ abbeys:'ruler', papacy:'ruler' });
  });

test('a prince-bishop is offered the same church deeds and the new condition reads are pure',
  async function ({ page }, info) {
    await startParityGame(page, info, BISHOP_1241);
    const result = await page.evaluate(faithParity, ['base', 'bishop', 'legacyBishop', 'poor',
      'excommunicated', 'claims', 'cases', 'agenda', 'vacancy', 'child']);
    expectParity(result);
    expectOffered(result, 'base', ['papacy', 'seek_blessing']);
    expectOffered(result, 'bishop', ['bishopric', 'convene_synod', 'extraordinary_tithe']);
    expectOffered(result, 'claims', ['bishopric', 'visit_diocese', 'ecclesiastical_court']);
    expectOffered(result, 'agenda', ['convene_synod']);
    expect(result.base.typeSections).toEqual({ abbeys:'ruler', papacy:'ruler' });
    const reads = await page.evaluate(function () {
      const s = FB.state, C = FB.actionConditions, c = s.chars[s.player.charId];
      const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const claimed = FB.episcopalClaims.list(s, s.player.charId).length > 0;
      const pairs = {
        papacyFaith:[C.met(s, { faithSystemsAll:['papacy'] }), FB.faithHasSystem(c.religion, 'papacy', s)],
        bothFaith:[C.met(s, { faithSystemsAll:['abbeys', 'papacy'] }),
          FB.faithHasSystem(c.religion, 'abbeys', s) && FB.faithHasSystem(c.religion, 'papacy', s)],
        someGold:[C.met(s, { goldMin:1 }), s.player.gold >= 1],
        greatGold:[C.met(s, { goldMin:1000000 }), s.player.gold >= 1000000],
        claimParty:[C.met(s, { episcopalClaimParty:true }), claimed],
        noClaim:[C.met(s, { episcopalClaimParty:false }), !claimed],
        caseParty:[C.met(s, { religiousCaseParty:true }), !!FB.religiousCases.entry(s)],
        agenda:[C.met(s, { synodalFeeAgenda:true }), !!FB.religiousCases.synodalFeeAgenda(s)],
        either:[C.met(s, { anyOf:[{ religiousCaseParty:true }, { synodalFeeAgenda:false }] }),
          !!FB.religiousCases.entry(s) || !FB.religiousCases.synodalFeeAgenda(s)]
      };
      return { pairs:pairs, pure:before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) &&
        uid === FB.getUidCounter() };
    });
    Object.keys(reads.pairs).forEach(function (name) {
      expect(reads.pairs[name][0], name).toBe(reads.pairs[name][1]);
    });
    expect(reads.pairs.papacyFaith[0]).toBe(true);
    expect(reads.pairs.greatGold[0]).toBe(false);
    expect(reads.pure).toBe(true);
  });

test('an imported chapel prices the feast, the blessing and its own vigil from data',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [JSON.stringify(CHAPEL)]);
    await startPreparedParityGame(page, FARMER_867);
    const result = await page.evaluate(function () {
      const s = FB.state, c = s.chars[s.player.charId];
      function status(id) {
        const row = FB.instantStatus(s, id, { deferPreview:true });
        return { shown:row.shown, can:row.can, reason:row.can ? '' : row.reason };
      }
      function read() {
        return { feast:status('hold_feast'), blessing:status('seek_blessing'), vigil:status('chapel_vigil') };
      }
      s.player.cooldowns = {};
      s.player.gold = 3;
      const poor = read();
      s.player.gold = 50;
      const funded = read();
      const before = { gold:s.player.gold, piety:s.player.piety, turn:s.turn };
      FB.runInstant(s, 'chapel_vigil');
      const vigil = { gold:s.player.gold - before.gold, piety:s.player.piety - before.piety,
        turn:s.turn - before.turn, cooldown:s.player.cooldowns.chapel_vigil === s.turn,
        again:status('chapel_vigil').can };
      const papacy = FB.ensurePapacy(s);
      const oid = FB.papalObedienceForCharacter(s, c) || papacy.romanObedience;
      papacy.excommunications[oid + ':' + c.id] = { targetId:c.id, targetRealmId:'player', obedienceId:oid,
        cause:'penance', issuedTurn:s.turn, clearedTurn:null };
      FB.addTrait(c, 'excommunicated', s);
      const excommunicated = status('seek_blessing');
      c.religion = Object.keys(FBDATA.religions).sort().filter(function (id) {
        return FB.faithExists(id, s) && !FB.faithHasSystem(id, 'papacy', s);
      })[0];
      const otherFaith = { alms:status('give_alms').shown, vigil:status('chapel_vigil').shown,
        blessing:status('seek_blessing').shown };
      return { poor:poor, funded:funded, vigil:vigil, excommunicated:excommunicated, otherFaith:otherFaith };
    });
    expect(result.poor).toEqual({
      feast:{ shown:true, can:false, reason:'The village expects a richer table.' },
      blessing:{ shown:true, can:false, reason:'Bring an offering of ten coins, in good standing with the Church.' },
      vigil:{ shown:true, can:false, reason:'A vigil candle costs twenty coins.' }
    });
    expect(result.funded).toEqual({
      feast:{ shown:true, can:true, reason:'' },
      blessing:{ shown:true, can:true, reason:'' },
      vigil:{ shown:true, can:true, reason:'' }
    });
    expect(result.vigil).toEqual({ gold:-2, piety:3, turn:0, cooldown:true, again:false });
    expect(result.excommunicated).toEqual({ shown:true, can:false,
      reason:'Bring an offering of ten coins, in good standing with the Church.' });
    expect(result.otherFaith).toEqual({ alms:false, vigil:false, blessing:true });
  });

test('an imported hermit rule widens data-only deeds while protected guards still decide',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [JSON.stringify(HERMIT)]);
    await startPreparedParityGame(page, FARMER_867);
    const result = await page.evaluate(function () {
      const s = FB.state, c = s.chars[s.player.charId], year = s.date.year;
      function status(id) {
        const row = FB.instantStatus(s, id, { deferPreview:true });
        return { shown:row.shown, can:row.can, reason:row.can ? '' : row.reason };
      }
      s.player.cooldowns = {};
      s.player.piety = 0;
      s.player.gold = 10;
      c.born = year - 30;
      const young = { blessing:status('seek_blessing').shown, convert:status('convert_faith').shown,
        papacy:status('papacy').shown, restore:status('restore_papacy').shown,
        withdraw:status('withdraw_great_holy_war').shown, retreat:status('hermit_retreat') };
      c.born = year - 65;
      const elder = status('seek_blessing').shown;
      s.player.gold = 30;
      const funded = status('hermit_retreat');
      const business = {};
      [[FB.episcopalClaims, 'list', function () { return [{}]; }],
        [FB.religiousCases, 'entry', function () { return true; }],
        [FB.religiousCases, 'synodalFeeAgenda', function () { return { stub:true }; }]].forEach(function (row) {
        const original = row[0][row[1]];
        row[0][row[1]] = row[2];
        try { business[row[1]] = status('hermit_retreat').shown; } finally { row[0][row[1]] = original; }
      });
      const papacy = FB.ensurePapacy(s);
      const oid = FB.papalObedienceForCharacter(s, c) || papacy.romanObedience;
      papacy.excommunications[oid + ':' + c.id] = { targetId:c.id, targetRealmId:'player', obedienceId:oid,
        cause:'penance', issuedTurn:s.turn, clearedTurn:null };
      FB.addTrait(c, 'excommunicated', s);
      const convert = status('convert_faith');
      FB.ensureReligiousHeads(s);
      const office = FB.faithOfficeId(c.religion, s);
      s.religiousHeads[office] = null;
      s.religiousHeadVacancies[office] = { turn:s.turn, formerHolder:null };
      const vacancy = status('restore_papacy');
      return { young:young, elder:elder, funded:funded, business:business, vacancy:vacancy,
        convert:{ shown:convert.shown, can:convert.can, reasoned:!!convert.reason } };
    });
    expect(result.young).toEqual({ blessing:false, convert:false, papacy:true, restore:false, withdraw:false,
      retreat:{ shown:true, can:false, reason:'A retreat needs twenty coins for the road.' } });
    expect(result.elder).toBe(true);
    expect(result.funded).toEqual({ shown:true, can:true, reason:'' });
    expect(result.business).toEqual({ list:false, entry:false, synodalFeeAgenda:false });
    expect(result.vacancy).toEqual({ shown:true, can:false, reason:'Only a sovereign may restore this office.' });
    expect(result.convert).toEqual({ shown:true, can:false, reasoned:true });
  });

test('malformed faith conditions are rejected before anything changes and the catalogue is whole',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (input) {
      function feast(record) {
        return { name:'Malformed faith', deeds:[Object.assign({ id:'hold_feast' }, record)] };
      }
      const cases = {
        goldZero:[feast({ eligibility:{ reason:'No.', goldMin:0 } }), 'goldMin must be an integer from 1 to 1000000.'],
        goldFraction:[feast({ eligibility:{ reason:'No.', goldMin:2.5 } }), 'goldMin must be an integer from 1 to 1000000.'],
        goldText:[feast({ eligibility:{ reason:'No.', goldMin:'5' } }), 'goldMin must be an integer from 1 to 1000000.'],
        nestedGold:[feast({ visibility:{ anyOf:[{ goldMin:-1 }] } }), 'goldMin must be an integer from 1 to 1000000.'],
        faithUnknown:[feast({ visibility:{ faithSystemsAll:['no_such_system'] } }), 'references unknown id no_such_system.'],
        faithEmpty:[feast({ visibility:{ faithSystemsAll:[] } }), 'faithSystemsAll must be an array of 1 to 64 ids.'],
        faithRepeat:[feast({ visibility:{ faithSystemsAll:['papacy', 'papacy'] } }), 'must not repeat papacy.'],
        claimText:[feast({ visibility:{ episcopalClaimParty:'yes' } }), 'episcopalClaimParty must be boolean.'],
        caseNumber:[feast({ visibility:{ religiousCaseParty:1 } }), 'religiousCaseParty must be boolean.'],
        agendaNull:[feast({ visibility:{ synodalFeeAgenda:null } }), 'synodalFeeAgenda must be boolean.'],
        noReason:[feast({ eligibility:{ goldMin:5 } }), 'eligibility.reason must be a non-empty string.'],
        visibleReason:[feast({ visibility:{ reason:'Hidden.', goldMin:5 } }), 'visibility.reason is not recognized.'],
        unknownField:[feast({ visibility:{ faithSystemsAny:['papacy'] } }), 'faithSystemsAny is not recognized.']
      };
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
      }
      const before = snapshot(), rows = {};
      Object.keys(cases).forEach(function (id) {
        const errors = FB.mods.validate(JSON.parse(JSON.stringify(cases[id][0])));
        let applied = 'accepted';
        try { FB.mods.apply(JSON.parse(JSON.stringify(cases[id][0]))); } catch (error) { applied = error.message; }
        rows[id] = { rejected:errors.length > 0, named:errors.join(' ').indexOf(cases[id][1]) >= 0,
          applyRejected:applied !== 'accepted' };
      });
      const unchanged = before === snapshot();
      const accepted = input.mods.map(function (text) { return FB.mods.validate(JSON.parse(text)); });
      // Deeds a per-date action table adds are listed separately below.
      const dated = {};
      Object.keys(FBDATA.datedActions || {}).forEach(function (date) {
        (FBDATA.datedActions[date].deeds || []).forEach(function (def) { dated[def.id] = 1; });
      });
      const faithSection = function (def) {
        const section = FB.deeds.sectionForAction(FB.deeds.action(def.id), 'theme');
        return section === 'faith' || section === 'church_dealings';
      };
      const owned = FBDATA.deeds.filter(function (def) {
        return faithSection(def) && !dated[def.id];
      }).map(function (def) { return def.id; }).sort();
      const datedFaith = FBDATA.deeds.filter(function (def) {
        return faithSection(def) && !!dated[def.id];
      }).map(function (def) { return def.id; });
      return {
        rows:rows, unchanged:unchanged, accepted:accepted, stillUnchanged:before === snapshot(),
        catalogue:FB.validateActionData(), owned:owned, datedFaith:datedFaith,
        simple:input.simple.filter(function (id) { return !FBDATA.deedEvents[id] && !FBDATA.deedRoutines[id]; }),
        absent:['chapel_vigil', 'hermit_retreat'].filter(function (id) { return !!FB.deeds.action(id); })
      };
    }, { mods:[JSON.stringify(CHAPEL), JSON.stringify(HERMIT)], simple:SIMPLE });
    Object.keys(result.rows).forEach(function (id) {
      expect(result.rows[id], id).toEqual({ rejected:true, named:true, applyRejected:true });
    });
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.stillUnchanged).toBe(true);
    expect(result.catalogue).toEqual([]);
    expect(result.owned).toEqual(OWNED);
    // The period faith deeds of the 568, 634 and 867 tables sit in the same sections.
    expect(result.datedFaith).toEqual(expect.arrayContaining(['saint_shrine_568', 'campaign_supplies_634',
      'commission_icon']));
    expect(result.simple).toEqual([]);
    expect(result.absent).toEqual([]);
  });
