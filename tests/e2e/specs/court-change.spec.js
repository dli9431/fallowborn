'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/court_change.js', 'js/religion.js', 'js/rise_paths.js', 'js/systems.js', 'js/justice.js', 'js/intrigue.js',
  'js/events.js', 'js/actions.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/rebellions.js', 'js/wars.js', 'js/authority.js',
  'js/governments.js', 'js/modifiers.js', 'js/population.js', 'js/save.js', 'js/schema.js', 'js/ui_modals.js', 'js/ui_panels.js',
  'data/court_changes.js', 'data/political_institutions.js', 'data/rise_norse.js', 'data/cultures.js', 'data/systems.js',
  'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const START_867 = { bookmark:'867', code:'COURT-867-serf-london-m-Osric' };
const START_RIBE = { bookmark:'1066', code:'COURT-1066-farmer-ribe-m-Toki-established' };
const START_KING = { bookmark:'867', scenario:'aethelred_wessex_867', declaredOpening:true };

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/court-change-' + name + '.json'), 'utf8');
}

/* Page helpers. Every read goes through FB.state because a restored save
   replaces it. Years are reached directly, so no day loop runs. */
function install() {
  const revolt = FB.countyInOpenRevolt;
  const CC = window.CC = {
    rec:function (rid) { return (FB.state.courtChanges || {})[rid] || null; },
    stage:function (rid) { const r = CC.rec(rid); return r ? r.stage : null; },
    ruler:function (rid) { return FB.realmRulerCharacterSnapshot(FB.state, rid) || FB.materializeRealmRuler(FB.state, rid); },
    // An adult ruler whose family, vassals and subjects share one religion.
    settle:function (rid, faith) {
      const s = FB.state, r = s.realms[rid], c = CC.ruler(rid);
      c.born = r.ruler.born = s.date.year - 35;
      c.religion = r.religion = faith;
      c.traits = [];
      FB.spousesSnapshot(s, c).forEach(function (person) { person.religion = faith; });
      FB.realmDirectVassals(s, rid).forEach(function (id) { s.realms[id].religion = faith; });
      FB.realmHeldCounties(s, rid).slice().forEach(function (pid) {
        FB.convertCountyCommunity(s, pid, { kind:'faith', target:faith, rate:1 });
      });
      FB.treasuryTransfer(s, null, rid, 500);
    },
    // A conversion without its gates and price.
    convert:function (rid, from, to) {
      const s = FB.state, c = rid === 'player' ? s.chars[s.player.charId] : CC.ruler(rid);
      if (c) c.religion = to;
      s.realms[rid].religion = to;
      return FB.courtChanges.converted(s, rid, from, to);
    },
    year:function () {
      const s = FB.state;
      s.turn += 360;
      s.date.year++;
      FB.courtChanges.year(s);
    },
    years:function (count) { while (count-- > 0) CC.year(); },
    // The next ruler is a grown heir of one religion.
    succeed:function (rid, faith) {
      const s = FB.state, native = FB.materializeRoyalChild, now = CC.ruler(rid), line = FB.ensureRealmSuccession(s, rid);
      function raise(c) {
        if (c && c !== now) { c.religion = faith; c.born = s.date.year - 30; c.traits = []; }
        return c;
      }
      Object.keys(line.members).forEach(function (id) { raise(s.chars[line.members[id].charId]); });
      FB.materializeRoyalChild = function () { return raise(native.apply(FB, arguments)); };
      try { FB.advanceRealmSuccession(s, rid, { cause:'death' }); } finally { FB.materializeRoyalChild = native; }
      const next = CC.ruler(rid);
      s.realms[rid].ruler.born = next.born;
      return next !== now && next.religion === faith;
    },
    revolt:function (held) {
      FB.countyInOpenRevolt = held ? function (s, pid) { return held.indexOf(pid) >= 0 ? 'e2e' : null; } : revolt;
    },
    pure:function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      read();
      return before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter();
    }
  };
}

async function start(page, testInfo, journey) {
  await startParityGame(page, testInfo, journey);
  await page.evaluate(install);
}

async function startWithMod(page, testInfo, name) {
  await openGameWithMods(page, testInfo, fixtureText(name));
  await startPreparedParityGame(page, START_867);
  await page.evaluate(install);
}

test('a converted court goes through every step and keeps what it holds', async function ({ page }, testInfo) {
  await start(page, testInfo, START_867);
  const result = await page.evaluate(function () {
    const s = FB.state, r = s.realms.denmark, out = { steps:[], other:[], law:[] };
    CC.settle('denmark', 'norse_pagan');
    out.applied = FB.applyRulerFaithConversion(s, 'denmark', 'catholic');
    const rec = CC.rec('denmark'), held = FB.realmHeldCounties(s, 'denmark').slice();
    out.record = [rec.rowId, rec.fromFaithId, rec.toFaithId, rec.stage, rec.days, rec.direction];
    const kept = function () {
      return JSON.stringify([r.rank, r.liege || null, r.capital, FB.realmHeldCounties(s, 'denmark'),
        FB.governments.forRealm(s, 'denmark').id, s.player.tier, s.player.liege || null]);
    };
    // Everything outside the converted court, its own counties and the calendar.
    const elsewhere = function () {
      const support = Object.assign({}, s.countySupport), realms = Object.assign({}, s.realms);
      held.forEach(function (pid) { delete support[pid]; });
      delete realms.denmark;
      return JSON.stringify([support, realms, s.owner, s.holder, s.population]);
    };
    const before = kept(), others = elsewhere(), rng = FB.getRngState(), support = FB.countySupportBase(s, r.capital);
    const line = r.succession;
    for (let year = 1; year <= 15; year++) {
      if (year === 12) ['plain', 'devout'].forEach(function (id) {
        const c = FB.makeCharacter(s, { name:'Kin', sex:'m', born:s.date.year - 25, culture:'norse', religion:'norse_pagan', traitsN:0 });
        if (id === 'devout') c.traits = Object.keys(FBDATA.traitMechanics).filter(function (key) {
          return FBDATA.traitMechanics[key].conversionResistance > 0;
        }).slice(0, 1);
        line.members['e2e_' + id] = { id:'e2e_' + id, charId:c.id, alive:true, childIds:[] };
        FB.setRngState(rng);
      });
      CC.year();
      out.steps.push(CC.stage('denmark'));
      out.other.push(FB.courtChanges.otherFaith(s, 'denmark'));
      out.law.push(FB.courtChanges.lawFaith(s, 'denmark'));
      if (year === 12) {
        out.kin = ['plain', 'devout'].map(function (id) { return s.chars[line.members['e2e_' + id].charId].religion; });
        delete line.members.e2e_plain; delete line.members.e2e_devout;
      }
    }
    out.kept = before === kept();
    out.others = others === elsewhere();
    out.rng = rng === FB.getRngState();
    out.support = FB.countySupportBase(s, r.capital) - support;
    out.faith = [r.religion, CC.ruler('denmark').religion];
    out.gone = s.courtChanges === undefined;
    return out;
  });
  const old = 'norse_pagan', fresh = 'catholic';
  expect(result.applied).toBe(true);
  expect(result.record).toEqual(['custom_to_christian', old, fresh, 0, 0, 1]);
  expect(result.steps).toEqual([0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, null]);
  expect(result.other).toEqual([old, old, old, old, old, old, old, old, old, old, old, null, null, null, null]);
  expect(result.law).toEqual([old, old, old, old, old, old, old, fresh, fresh, fresh, fresh, fresh, fresh, fresh, null]);
  expect(result.kin).toEqual([fresh, old]);
  // Only followers of the old religion live there: -3, -6, -4 and -3.
  expect(result).toMatchObject({ kept:true, others:true, rng:true, support:-16, faith:[fresh, fresh], gone:true });
});

test('a court without a conversion stays as it was', async function ({ page }, testInfo) {
  await start(page, testInfo, START_867);
  const result = await page.evaluate(function () {
    const s = FB.state, out = { opening:s.courtChanges === undefined };
    out.pure = CC.pure(function () {
      FB.courtChanges.year(s);
      FB.courtChanges.watch(s);
      ['denmark', 'volga_bulgaria', 'player', 'missing'].forEach(function (rid) {
        FB.courtChanges.view(s, rid); FB.courtChanges.otherFaith(s, rid); FB.courtChanges.governmentQuote(s, rid);
      });
      FB.courtChanges.paceQuote(s, 'fast');
    });
    CC.settle('denmark', 'norse_pagan');
    out.heir = CC.succeed('denmark', 'norse_pagan');
    // A conversion inside one communion changes no court.
    out.same = FB.courtChanges.converted(s, 'denmark', 'norse_pagan', 'norse_pagan');
    out.faith = s.realms.denmark.religion;
    out.none = s.courtChanges === undefined;
    return out;
  });
  expect(result).toEqual({ opening:true, pure:true, heir:true, same:false, faith:'norse_pagan', none:true });
});

test('an heir of the old religion turns the court back and a new conversion goes on from there',
  async function ({ page }, testInfo) {
    await start(page, testInfo, START_867);
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      const look = function () {
        const rec = CC.rec('denmark');
        return [s.realms.denmark.religion, rec && rec.stage, rec && rec.days, rec && rec.direction, FB.courtChanges.otherFaith(s, 'denmark')];
      };
      CC.settle('denmark', 'norse_pagan');
      FB.applyRulerFaithConversion(s, 'denmark', 'catholic');
      CC.years(5);
      out.started = look();
      out.heir = CC.succeed('denmark', 'norse_pagan');
      out.turned = look();
      CC.year();
      out.undoing = look();
      const quote = FB.rulerFaithConversionStatus(s, 'denmark', 'catholic');
      out.again = [quote.reason, FB.applyRulerFaithConversion(s, 'denmark', 'catholic')];
      out.resumed = look();
      CC.year();
      out.forward = look();
      out.second = CC.succeed('denmark', 'norse_pagan');
      CC.years(4);
      out.late = look();
      CC.year();
      out.end = look();
      out.gone = s.courtChanges === undefined;
      return out;
    });
    expect(result).toEqual({
      started:['catholic', 2, 0, 1, 'norse_pagan'], heir:true,
      turned:['norse_pagan', 2, 0, -1, 'catholic'],
      undoing:['norse_pagan', 1, 720, -1, 'catholic'],
      again:['', true],
      resumed:['catholic', 1, 720, 1, 'norse_pagan'],
      forward:['catholic', 2, 0, 1, 'norse_pagan'], second:true,
      late:['norse_pagan', 0, 360, -1, null],
      end:['norse_pagan', null, null, null, null], gone:true
    });
  });

test('a lost war stops a court change and a strong revolt turns it', async function ({ page }, testInfo) {
  await start(page, testInfo, START_867);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {}, held = FB.realmHeldCounties(s, 'denmark').slice();
    s.wars = s.wars || {};
    const war = function (outcome) {
      s.turn += 10;
      s.wars.e2e_war = { id:'e2e_war', status:'ended', attacker:'denmark', defender:'e2e_enemy', result:outcome, endedTurn:s.turn };
      FB.courtChanges.watch(s);
      FB.courtChanges.watch(s);
      const halt = CC.rec('denmark').haltUntil;
      delete s.wars.e2e_war;
      return halt === undefined ? 0 : halt - s.turn;
    };
    CC.settle('denmark', 'norse_pagan');
    CC.convert('denmark', 'norse_pagan', 'catholic');
    CC.revolt(held);
    FB.courtChanges.watch(s);
    out.early = CC.rec('denmark').direction;
    CC.revolt(null);
    out.won = war('victory');
    out.lost = war('defeat');
    const days = CC.rec('denmark').days;
    CC.years(2);
    out.still = [CC.rec('denmark').days - days, CC.rec('denmark').haltUntil === undefined];
    CC.years(2);
    out.moving = CC.rec('denmark').stage;
    CC.revolt(held);
    FB.rebellionsAfterArmies(s);
    out.revolt = [CC.rec('denmark').direction, s.realms.denmark.religion, CC.ruler('denmark').religion];
    CC.revolt(null);
    // The next ruler shares the new religion, so the court goes on.
    out.heir = CC.succeed('denmark', 'catholic');
    out.after = [CC.rec('denmark').direction, CC.rec('denmark').stage, s.realms.denmark.religion];
    return out;
  });
  expect(result).toEqual({ early:1, won:0, lost:720, still:[0, true], moving:1,
    revolt:[-1, 'norse_pagan', 'catholic'], heir:true, after:[1, 1, 'catholic'] });
});

test('a save in the middle of a court change loads and goes on', async function ({ page }, testInfo) {
  await start(page, testInfo, START_867);
  const result = await page.evaluate(function () {
    const out = { law:[] };
    const law = function () {
      const s = FB.state, ruler = CC.ruler('volga_bulgaria');
      return [FB.justiceTradition(s, ruler.id, 'secular').id, FB.intrigueSentenceProjection(s, { authority:'volga_bulgaria',
        targetId:ruler.id, accusedId:ruler.id, evidence:'proof', severity:1 }).form];
    };
    CC.settle('volga_bulgaria', 'tengri');
    CC.convert('volga_bulgaria', 'tengri', 'sunni');
    CC.years(5);
    const before = JSON.stringify(FB.state.courtChanges), view = JSON.stringify(FB.courtChanges.view(FB.state, 'volga_bulgaria'));
    out.law.push(law());
    FB.save.restore(JSON.parse(FB.save.serialize()));
    out.same = [before === JSON.stringify(FB.state.courtChanges),
      view === JSON.stringify(FB.courtChanges.view(FB.state, 'volga_bulgaria'))];
    CC.year();
    out.law.push(law());
    out.stage = CC.stage('volga_bulgaria');
    const saved = JSON.stringify(FB.state), turn = FB.state.turn;
    const check = function (change) {
      const s = JSON.parse(saved);
      change(s.courtChanges.volga_bulgaria, s);
      try { return FB.validateReligionInstitutionState(s); } catch (error) { return /courtChanges/.test(error.message) ? 'bad' : error.message; }
    };
    out.good = [function () {}, function (r) { r.rowId = 'removed_row'; }, function (r, s) { delete s.realms.volga_bulgaria; },
      function (r, s) { delete s.courtChanges; }].map(check);
    out.bad = [function (r) { r.stage = 9; }, function (r) { r.days = -1; }, function (r) { r.direction = 0; },
      function (r) { r.toFaithId = r.fromFaithId; }, function (r) { r.fromFaithId = 'missing_faith'; },
      function (r) { r.turn = turn + 1; }, function (r) { r.pace = 'sudden'; }, function (r, s) { s.courtChanges = []; }].map(check);
    // A record whose row is gone reads as no change and stops nothing.
    CC.rec('volga_bulgaria').rowId = 'removed_row';
    CC.year();
    out.unknown = [FB.courtChanges.view(FB.state, 'volga_bulgaria'), FB.state.realms.volga_bulgaria.religion];
    return out;
  });
  expect(result).toEqual({ law:[['customary', 'customary'], ['muslim', 'muslim']], same:[true, true], stage:3,
    good:[true, true, true, true], bad:['bad', 'bad', 'bad', 'bad', 'bad', 'bad', 'bad', 'bad'], unknown:[null, 'sunni'] });
});

test('both religions lead to lordship until the last step begins', async function ({ page }, testInfo) {
  await start(page, testInfo, START_RIBE);
  const result = await page.evaluate(function () {
    const s = FB.state, out = { steps:[] };
    FB.setPlayerTier(s, 2);
    const rid = FB.risePaths.ruler(s).id, faith = s.realms[rid].religion;
    const open = function () {
      return FB.risePaths.routes(s).routes.filter(function (row) { return row.id === 'kings_man'; })[0].faith;
    };
    out.christian = [FB.faithIsA(faith, 'christian', s), open()];
    CC.convert(rid, faith, 'norse_pagan');
    out.row = CC.rec(rid).rowId;
    out.steps.push([CC.stage(rid), open()]);
    for (let i = 0; i < 4; i++) {
      CC.years([2, 3, 2, 1][i]);
      out.steps.push([CC.stage(rid), open()]);
    }
    FB.ui.showClimb();
    out.note = document.querySelector('[data-climb-court-change]').textContent;
    CC.ruler(rid).religion = faith;
    out.back = [FB.courtChanges.takeover(s, rid, 'norse_pagan'), s.realms[rid].religion === faith, open(),
      FB.courtChanges.otherFaith(s, rid)];
    out.tier = s.player.tier;
    return out;
  });
  expect(result).toMatchObject({ christian:[true, true], row:'to_custom',
    steps:[[0, true], [1, true], [2, true], [2, true], [3, false]], back:[true, true, true, 'norse_pagan'], tier:2 });
  expect(result.note).toContain('This court is changing its religion.');
  expect(result.note).toContain('Lordships already held stay.');
});

/* The player holds two counties. The realm conversion keeps its own gates. */
function rulePlayer() {
  const s = FB.state, p = s.player, me = s.chars[p.charId];
  me.religion = 'catholic'; me.born = s.date.year - 35;
  Object.assign(p, { piety:5000, prestige:5000, tier:4, liege:null, provs:['london', 'york'] });
  s.realms.player = { id:'player', name:'Testdom', alive:true, rank:1, capital:'london', religion:'catholic',
    ruler:{ name:me.name, sex:me.sex, culture:me.culture, generation:1 }, succession:{ playerDynasty:true, rulerGeneration:1 } };
  p.provs.forEach(function (pid) { s.owner[pid] = 'player'; s.holder[pid] = 'player'; });
  FB.invalidateRealmCache();
}

test('a ruling player pays to change the pace and may proclaim again after a revolt', async function ({ page }, testInfo) {
  await start(page, testInfo, START_867);
  await page.evaluate(rulePlayer);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], out = {}, K = FB.courtChanges;
    const support = function () { return p.provs.map(function (pid) { return FB.countySupportBase(s, pid); }); };
    out.applied = FB.applyConversion(s, 'faith', 'sunni', 'realm') !== false;
    out.row = CC.rec('player').rowId;
    let quote = null;
    out.pure = CC.pure(function () { quote = K.paceQuote(s, 'fast'); });
    const before = support(), piety = p.piety;
    out.fast = [quote.allowed, quote.support, quote.piety, quote.stageLeft, K.setPace(s, quote), K.setPace(s, quote)];
    out.paid = [support().map(function (value, i) { return value - before[i]; }), piety - p.piety];
    CC.year();
    out.hurried = [CC.stage('player'), CC.rec('player').pace === undefined];
    const stale = K.paceQuote(s, 'slow');
    p.piety = 10;
    out.poor = K.paceQuote(s, 'slow').reason;
    out.stale = [K.setPace(s, stale), CC.rec('player').pace === undefined, p.piety];
    p.piety = 5000;
    out.slow = [K.setPace(s, K.paceQuote(s, 'slow')), 5000 - p.piety];
    CC.year();
    out.slowed = CC.rec('player').days;
    out.ordinary = [K.setPace(s, K.paceQuote(s, null)), CC.rec('player').pace === undefined, 5000 - p.piety];
    CC.year(); CC.year();
    // 900 of 1080 days are done, so hurrying could not end the step sooner.
    out.useless = [CC.rec('player').days, K.paceQuote(s, 'fast').reason];
    CC.revolt(['london']);
    K.watch(s);
    CC.revolt(null);
    out.revolt = [s.realms.player.religion, me.religion, CC.rec('player').direction, p.realmFaithConversion === undefined,
      K.paceQuote(s, 'fast').reason];
    p.cooldowns = {};
    out.self = FB.conversionStatus(s, 'faith', 'sunni', 'self').reason;
    const again = FB.conversionStatus(s, 'faith', 'sunni', 'realm');
    out.again = [again.reason, again.pietyCost, FB.applyConversion(s, 'faith', 'sunni', 'realm') !== false,
      s.realms.player.religion, CC.rec('player').direction, CC.stage('player')];
    out.held = [p.tier, p.provs.join(), FB.validateReligionInstitutionState(s)];
    return out;
  });
  expect(result).toEqual({ applied:true, row:'christian_to_muslim', pure:true, fast:[true, 8, 0, 360, true, false],
    paid:[[-8, -8], 0], hurried:[1, true], poor:'Requires 80 piety; currently 10.', stale:[false, true, 10],
    slow:[true, 80], slowed:180, ordinary:[true, true, 80], useless:[900, 'This step would end at the same new year.'],
    revolt:['catholic', 'sunni', -1, true, 'The court is turning back.'], self:'You already confess that faith.',
    again:['', 600, true, 'sunni', 1, 1], held:[4, 'london,york', true] });
});

test('the court change sheet shows the steps and confirms a price', async function ({ page }, testInfo) {
  await start(page, testInfo, START_867);
  await page.evaluate(rulePlayer);
  await page.evaluate(function () {
    CC.convert('player', 'catholic', 'sunni');
    CC.settle('denmark', 'norse_pagan');
    CC.convert('denmark', 'norse_pagan', 'catholic');
    FB.ui.showRankDetails();
  });
  await page.locator('#rank-court-change').click();
  const sheet = page.locator('[data-court-change-sheet]');
  await expect(sheet.locator('[data-court-stage]')).toHaveCount(5);
  await expect(sheet.locator('[data-court-stage="clergy"]')).toContainText('Changing now');
  await expect(sheet).toContainText('The customs of both religions lead to new lordships here for now.');
  await expect(sheet.locator('[data-court-decision="slow"]')).toContainText('80 piety');
  await sheet.locator('[data-court-decision="fast"]').click();
  await expect(page.locator('#gm-body')).toContainText('8 popular support in each county you hold');
  await page.locator('#court-decision-confirm').click();
  await page.locator('#court-decision-continue').click();
  await expect(sheet.locator('[data-court-decision="fast"]')).toBeDisabled();
  await expect(sheet.locator('[data-court-decision="ordinary"]')).toBeEnabled();
  expect(await page.evaluate(function () { return CC.rec('player').pace; })).toBe('fast');
  await page.locator('[data-modal-nav="back"]').click();
  await expect(page.locator('[data-rank-court-change]')).toBeVisible();
  await page.evaluate(function () {
    FB.ui.closeModal();
    FB.ui.showLiegeModal('denmark');
  });
  await expect(page.locator('#gm-body [data-court-change]')).toContainText('Toward the new religion');
});

test('a player’s heir of another religion begins a court change', async function ({ page }, testInfo) {
  await start(page, testInfo, START_KING);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], faith = FB.realmReligionId(s, 'player');
    const heir = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 25, culture:me.culture, religion:'norse_pagan',
      fatherId:me.id, dyn:me.dyn, traitsN:0 });
    me.childrenIds.push(heir.id);
    FB.touchFamily();
    const before = [p.tier, FB.realmHeldCounties(s, 'player').slice().sort().join()];
    FB.game.die('A bounded succession fixture.');
    FB.game.succeedTo(heir.id);
    const rec = CC.rec('player');
    return { christian:FB.faithIsA(faith, 'christian', s), ruler:p.charId === heir.id, official:s.realms.player.religion,
      record:rec && [rec.rowId, rec.fromFaithId === faith, rec.toFaithId, rec.direction],
      kept:JSON.stringify(before) === JSON.stringify([p.tier, FB.realmHeldCounties(s, 'player').slice().sort().join()]) };
  });
  expect(result).toEqual({ christian:true, ruler:true, official:'norse_pagan',
    record:['to_custom', true, 'norse_pagan', 1], kept:true });
});

test('event conditions read the side, the step and the direction of a court change', async function ({ page }, testInfo) {
  await start(page, testInfo, START_867);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
    const rid = p.liege || s.holder[p.provinceId] || s.owner[p.provinceId];
    const read = function (args) {
      return FB.eventStateReaders.test(s, [{ reader:'court_change', args:Object.assign({ court:'ruler' }, args) }], {});
    };
    me.religion = 'catholic';
    s.realms[rid].religion = 'catholic';
    out.quiet = read({});
    CC.convert(rid, 'catholic', 'norse_pagan');
    out.yes = [read({}), read({ side:'old' }), read({ from:'christian', to:'pagan' }), read({ stages:['clergy', 'laws'] }), read({ back:false })];
    out.no = [read({ court:'own' }), read({ side:'new' }), read({ to:'muslim' }), read({ stages:['offices'] }), read({ back:true })];
    me.religion = 'norse_pagan';
    out.convert = read({ side:'new' });
    me.religion = 'sunni';
    out.third = [read({ side:'new' }), read({ side:'old' })];
    CC.convert(rid, 'norse_pagan', 'catholic');
    out.back = read({ back:true });
    // An event changes the official religion of a ruling player too.
    me.religion = 'norse_pagan';
    s.realms.player = { id:'player', name:'Testdom', alive:true, rank:1, capital:p.provinceId, religion:'norse_pagan' };
    FB.applyEffects(s, { convertToProvince:1 });
    out.event = [CC.rec('player').fromFaithId, CC.rec('player').toFaithId === FB.countyReligion(s, p.provinceId)];
    out.bad = [{}, { court:'other' }, { court:'own', side:'third' }, { court:'own', stages:[] }, { court:'own', stages:['feasts'] },
      { court:'own', to:'missing_faith' }].map(function (args) {
      return FB.eventStateReaders.faults([{ reader:'court_change', args:args }], 'state').length > 0;
    });
    return out;
  });
  expect(result).toEqual({ quiet:false, yes:[true, true, true, true, true], no:[false, false, false, false, false],
    convert:true, third:[false, false], back:true, event:['norse_pagan', true], bad:[true, true, true, true, true, true] });
});

test('an imported river court moves one system with its laws and turns after a lost war', async function ({ page }, testInfo) {
  await startWithMod(page, testInfo, 'river');
  const result = await page.evaluate(function () {
    const s = FB.state, out = { system:[] }, vow = 'river_vow_example';
    const works = function () { return FB.systemEnabled(s, 'event_works', { realm:'denmark' }); };
    CC.settle('denmark', 'norse_pagan');
    out.system.push(works());
    CC.convert('denmark', 'norse_pagan', vow);
    out.row = CC.rec('denmark').rowId;
    out.system.push(works());
    CC.years(2); out.system.push(works());
    CC.year(); out.system.push(works());
    s.wars = s.wars || {};
    s.turn += 10;
    s.wars.e2e_war = { id:'e2e_war', status:'ended', attacker:'e2e_enemy', defender:'denmark', result:'victory', endedTurn:s.turn };
    FB.courtChanges.watch(s);
    delete s.wars.e2e_war;
    out.lost = [CC.rec('denmark').direction, s.realms.denmark.religion, works()];
    CC.year(); out.system.push(works());
    out.bundled = !!FBDATA.courtChanges.custom_to_christian;
    const stages = [{ kind:'clergy', years:4 }, { kind:'offices', years:4 }];
    const row = function (change) { return Object.assign({ priority:1, to:['catholic'], stages:stages }, change); };
    out.good = FB.courtChanges.faults({ plain:row({}) }).concat(FB.courtChanges.faults(FBDATA.courtChanges));
    out.bad = FB.courtChanges.faults({
      unknown_faith:row({ to:['missing_faith'] }), no_target:{ priority:1, stages:stages },
      one_step:row({ stages:[{ kind:'clergy', years:8 }] }), wrong_order:row({ stages:stages.slice().reverse() }),
      too_short:row({ stages:[{ kind:'clergy', years:1 }, { kind:'laws', years:1 }] }),
      strange_step:row({ stages:[{ kind:'feasts', years:4 }, { kind:'offices', years:4 }] }),
      county_system:row({ stages:[{ kind:'clergy', years:4, systems:['manorial_tenure'] }, { kind:'offices', years:4 }] }),
      free_pace:row({ pace:{ fast:{ speed:2 } } }), slow_hurry:row({ pace:{ fast:{ speed:0.5, piety:5 } } }),
      two_answers:row({ setbacks:{ war:{ stopYears:2, reverse:true } } }),
      unknown_form:row({ governments:{ missing_form:'regnum' } }), extra_field:row({ weather:1 })
    }).join(' ');
    return out;
  });
  expect(result).toMatchObject({ row:'river_vow_court_example', system:[true, true, true, false, true],
    lost:[-1, 'norse_pagan', false], bundled:true, good:[] });
  ['unknown_faith', 'no_target', 'one_step', 'wrong_order', 'too_short', 'strange_step', 'county_system', 'free_pace',
    'slow_hurry', 'two_answers', 'unknown_form', 'extra_field'].forEach(function (id) {
    expect(result.bad).toContain('courtChanges.' + id);
  });
});

test('an imported hill court changes its government only as the last step ends', async function ({ page }, testInfo) {
  await startWithMod(page, testInfo, 'hill');
  const result = await page.evaluate(function () {
    const s = FB.state, out = {}, form = function (rid) { return FB.governments.forRealm(s, rid).id; };
    const pair = ['denmark', 'volga_bulgaria'], set = FB.authoritySetGovernment;
    pair.forEach(function (rid) {
      CC.settle(rid, 'norse_pagan');
      FB.authoritySetGovernment(s, rid, 'hill_court_example');
    });
    // The imported row needs a public conversion, so a new ruler uses a bundled one.
    CC.ruler('denmark').religion = 'orthodox';
    FB.courtChanges.takeover(s, 'denmark', 'norse_pagan');
    out.takeover = CC.rec('denmark').rowId;
    delete s.courtChanges;
    pair.forEach(function (rid) { CC.convert(rid, 'norse_pagan', 'orthodox'); });
    out.row = CC.rec('denmark').rowId;
    CC.years(2);
    CC.revolt(FB.realmHeldCounties(s, 'denmark').slice());
    FB.courtChanges.watch(s);
    CC.revolt(null);
    out.stopped = [CC.rec('denmark').direction, CC.rec('denmark').haltUntil - s.turn];
    out.early = [FB.courtChanges.governmentQuote(s, 'denmark'), form('denmark')];
    CC.years(2);
    const quote = FB.courtChanges.governmentQuote(s, 'denmark');
    out.last = [CC.stage('denmark'), quote.allowed, quote.formId, form('denmark')];
    // The second court is refused in its last year, so its form stays.
    FB.authoritySetGovernment = function (state, rid) { return rid === 'volga_bulgaria' ? false : set.apply(FB, arguments); };
    CC.year();
    out.refused = [CC.rec('volga_bulgaria'), form('volga_bulgaria'), s.realms.volga_bulgaria.religion, form('denmark')];
    CC.year();
    FB.authoritySetGovernment = set;
    out.done = [CC.rec('denmark'), form('denmark'), s.realms.denmark.religion];
    return out;
  });
  expect(result).toEqual({ takeover:'custom_to_christian', row:'hill_crown_change_example', stopped:[1, 360],
    early:[null, 'hill_court_example'], last:[1, true, 'hill_crown_example', 'hill_court_example'],
    refused:[null, 'hill_court_example', 'orthodox', 'hill_court_example'], done:[null, 'hill_crown_example', 'orthodox'] });
});
