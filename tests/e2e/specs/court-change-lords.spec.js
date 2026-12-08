'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/court_change.js', 'js/justice.js', 'js/religion.js', 'js/agency.js', 'js/lordships.js', 'js/wars.js',
  'js/schema.js', 'js/ui_modals.js', 'js/ui_panels.js', 'data/court_changes.js', 'data/traits.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const START = { bookmark:'867', code:'COURT-867-serf-london-m-Osric' };
const HELD = ['arhus', 'viborg', 'hedeby', 'ribe'];

/* Denmark holds four counties and has two counts, at Roskilde and Lund. Years
   are reached directly, so no day loop runs. */
function install() {
  const LC = window.LC = {
    rec:function () { return (FB.state.courtChanges || {}).denmark || null; },
    ruler:function (rid) { return FB.realmRulerCharacterSnapshot(FB.state, rid) || FB.materializeRealmRuler(FB.state, rid); },
    settle:function () {
      const s = FB.state, r = s.realms.denmark, c = LC.ruler('denmark');
      c.born = r.ruler.born = s.date.year - 35;
      c.religion = r.religion = 'norse_pagan';
      c.traits = [];
      FB.spousesSnapshot(s, c).forEach(function (person) { person.religion = 'norse_pagan'; });
      FB.realmDirectVassals(s, 'denmark').forEach(function (id) { s.realms[id].religion = 'norse_pagan'; });
      FB.realmHeldCounties(s, 'denmark').slice().forEach(function (pid) {
        FB.convertCountyCommunity(s, pid, { kind:'faith', target:'norse_pagan', rate:1 });
      });
      FB.treasuryTransfer(s, null, 'denmark', 500);
    },
    convert:function (faith) {
      const s = FB.state;
      LC.ruler('denmark').religion = s.realms.denmark.religion = faith || 'catholic';
      return FB.courtChanges.converted(s, 'denmark', 'norse_pagan', faith || 'catholic');
    },
    lord:function (id, faith, traits, favor) {
      const s = FB.state, c = LC.ruler(id);
      c.religion = s.realms[id].religion = faith;
      c.traits = traits;
      if (favor !== undefined) s.realms[id].favor = favor;
    },
    people:function (pid, faith) { FB.convertCountyCommunity(FB.state, pid, { kind:'faith', target:faith, rate:1 }); },
    dev:function (values) {
      Object.assign(FB.state.dev, values);
      FB.invalidateRealmCache();
    },
    year:function (days) {
      const s = FB.state;
      s.turn += days || 360;
      s.date.year++;
      FB.courtChanges.year(s);
    },
    answers:function () {
      const all = LC.rec().lords || {}, out = {};
      Object.keys(all).sort().forEach(function (id) { out[id] = all[id].choice; });
      return out;
    },
    row:function (id) { return FB.courtChanges.lords(FB.state, 'denmark').rows.filter(function (row) { return row.id === id; })[0]; },
    plan:function (id) { const next = LC.row(id).next; return next && [next.way, next.reasons.join()]; },
    wars:function () {
      const all = FB.state.wars || {};
      return Object.keys(all).filter(function (id) { return all[id].status === 'active'; }).length;
    },
    news:function () { return FB.state.log.map(function (entry) { return FB.newsText(entry, FB.state); }).join('\n'); },
    pure:function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      read();
      return before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter();
    },
    // The player is a count at London, sworn to the Danish king.
    swear:function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      me.religion = 'catholic'; me.born = s.date.year - 35;
      Object.assign(p, { prestige:500, tier:4, liege:'denmark', provs:['london'] });
      s.realms.player = { id:'player', name:'Testdom', alive:true, rank:1, capital:'london', religion:'catholic', liege:'denmark',
        ruler:{ name:me.name, sex:me.sex, culture:me.culture, generation:1 }, succession:{ playerDynasty:true, rulerGeneration:1 } };
      s.owner.london = 'denmark'; s.holder.london = 'player';
      FB.invalidateRealmCache();
      LC.people('london', 'catholic');
    }
  };
}

async function start(page, testInfo) {
  await startParityGame(page, testInfo, START);
  await page.evaluate(install);
}

async function startWithMod(page, testInfo, name) {
  await openGameWithMods(page, testInfo, fs.readFileSync(
    path.resolve(__dirname, '../fixtures/authoring/court-change-' + name + '.json'), 'utf8'));
  await startPreparedParityGame(page, START);
  await page.evaluate(install);
}

test('ordinary lords of a strong ruler stay quiet through the whole change', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, out = { answers:[] };
    LC.settle();
    out.applied = FB.applyRulerFaithConversion(s, 'denmark', 'catholic');
    out.lords = FB.courtChanges.lords(s, 'denmark').rows.map(function (row) { return [row.id, row.parts]; });
    const look = function () { return JSON.stringify([s.realms.c_roskilde, s.realms.c_lund, s.owner, s.countySupport.roskilde, s.countySupport.lund]); };
    const before = look(), rng = FB.getRngState();
    out.pure = LC.pure(function () { FB.courtChanges.lords(s, 'denmark'); FB.courtChanges.answerQuote(s, 'follow'); });
    for (let i = 0; i < 14; i++) { LC.year(); out.answers.push(Object.keys(LC.answers()).length); }
    out.same = [before === look(), rng === FB.getRngState(), LC.rec().direction];
    LC.year();
    out.gone = s.courtChanges === undefined;
    return out;
  });
  expect(result.applied).toBe(true);
  expect(result.lords.map(function (row) { return row[0]; }).sort()).toEqual(['c_lund', 'c_roskilde']);
  expect(result.answers, JSON.stringify(result.lords)).toEqual(new Array(14).fill(0));
  expect(result).toMatchObject({ pure:true, same:[true, true, 1], gone:true });
});

test('a lord follows, stays quiet or resists, and a new answer takes back the old one', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {};
    const look = function () {
      return ['c_lund', 'c_roskilde'].map(function (id) { return [s.realms[id].favor, FB.countySupportBase(s, s.realms[id].capital) - base[id]]; });
    };
    LC.settle();
    LC.people('lund', 'norse_pagan'); LC.people('roskilde', 'norse_pagan');
    const base = { c_lund:FB.countySupportBase(s, 'lund'), c_roskilde:FB.countySupportBase(s, 'roskilde') };
    LC.lord('c_lund', 'catholic', [], -20);
    LC.lord('c_roskilde', 'norse_pagan', ['zealous', 'wrathful', 'proud'], -10);
    LC.convert();
    out.parts = LC.row('c_roskilde').parts;
    LC.year(90);
    out.first = [LC.answers(), look()];
    const saved = JSON.stringify(s.courtChanges);
    FB.save.restore(JSON.parse(FB.save.serialize()));
    out.saved = saved === JSON.stringify(FB.state.courtChanges);
    out.states = [function () {}, function (r) { delete r.lords; }, function (r) { r.lords = []; }, function (r) { r.lords.c_lund.choice = 'quiet'; },
      function (r) { r.lords.c_lund.turn = FB.state.turn + 1; }].map(function (change) {
      const copy = JSON.parse(JSON.stringify(FB.state));
      change(copy.courtChanges.denmark);
      return FB.courtChanges.stateFault(copy);
    });
    return out;
  });
  expect(result.parts).toEqual({ faith:-25, people:-15, favor:-2, strength:7, traits:-30 });
  expect(result.first).toEqual([{ c_lund:'follow', c_roskilde:'resist' }, [[-5, -2], [-25, 3]]]);
  const bad = 'state.courtChanges.denmark';
  expect(result).toMatchObject({ saved:true, states:[null, null, bad, bad, bad] });
  const later = await page.evaluate(function () {
    const s = FB.state, support = function () { return [FB.countySupportBase(s, 'lund'), FB.countySupportBase(s, 'roskilde')]; };
    const before = support(), turn = LC.rec().lords.c_roskilde.turn;
    LC.year(30);
    // The same answer costs nothing more.
    const same = [s.realms.c_lund.favor, s.realms.c_roskilde.favor, LC.rec().lords.c_roskilde.turn === turn];
    LC.lord('c_lund', 'norse_pagan', []);
    LC.lord('c_roskilde', 'catholic', []);
    LC.year(30);
    return { same:same, answers:LC.answers(), favor:[s.realms.c_lund.favor, s.realms.c_roskilde.favor],
      support:support().map(function (value, i) { return value - before[i]; }) };
  });
  // Lund goes from follow to quiet, Roskilde from resist to follow.
  expect(later).toEqual({ same:[-5, -25, true], answers:{ c_roskilde:'follow' }, favor:[-20, 5], support:[2, -5] });
});

test('lords who resist force a weak ruler to back down without a war', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function (held) {
    const s = FB.state, out = {}, dev = {};
    s.player.provinceId = 'ribe';
    LC.settle();
    LC.people('lund', 'norse_pagan'); LC.people('roskilde', 'norse_pagan');
    held.forEach(function (pid) { dev[pid] = 1; });
    LC.dev(Object.assign(dev, { roskilde:6, lund:5 }));
    ['c_lund', 'c_roskilde'].forEach(function (id) { LC.lord(id, 'norse_pagan', [], -20); });
    LC.convert();
    const wars = LC.wars();
    LC.year(90);
    const view = FB.courtChanges.lords(s, 'denmark');
    out.early = [LC.answers(), LC.rec().direction, view.tally];
    LC.year();
    out.back = [LC.rec().direction, LC.rec().lords === undefined, s.realms.denmark.religion, LC.ruler('denmark').religion];
    out.kept = [s.realms.c_lund.liege, s.realms.c_roskilde.liege, LC.wars() - wars];
    out.asked = FB.courtChanges.lords(s, 'denmark');
    out.told = /The lords who resist force the court of .* to return to /.test(LC.news());
    return out;
  }, HELD);
  expect(result).toEqual({
    early:[{ c_lund:'resist', c_roskilde:'resist' }, 1, { ruler:4, follow:0, resist:11, needed:4, forced:true, turns:true }],
    back:[-1, true, 'norse_pagan', 'catholic'], kept:['denmark', 'denmark', 0], asked:null, told:true });
});

test('a lord rises only when every listed reason is true', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {}, r = s.realms.c_roskilde;
    s.player.provinceId = 'ribe';
    LC.settle();
    LC.people('lund', 'norse_pagan'); LC.people('roskilde', 'norse_pagan');
    LC.dev({ arhus:2, viborg:2, hedeby:3, ribe:2, roskilde:6, lund:1 });
    LC.lord('c_lund', 'norse_pagan', [], 0);
    LC.lord('c_roskilde', 'norse_pagan', ['zealous'], 0);
    // Nobody next door may take him in.
    const selects = FB.governments.selectsLeaders;
    FB.governments.selectsLeaders = function () { return true; };
    const wars = LC.wars();
    LC.convert();
    LC.year(90);
    LC.year(); LC.year();
    out.favored = [LC.answers(), r.favor, LC.plan('c_roskilde'), r.liege, LC.wars() - wars];
    r.favor = -90;
    out.ready = LC.plan('c_roskilde');
    LC.dev({ roskilde:4 });
    out.small = LC.plan('c_roskilde');
    LC.dev({ roskilde:6 });
    s.truces = s.truces || {};
    s.truces[JSON.stringify(['c_roskilde', 'denmark'])] = s.turn + 9999;
    out.truce = LC.plan('c_roskilde');
    delete s.truces[JSON.stringify(['c_roskilde', 'denmark'])];
    LC.year();
    FB.governments.selectsLeaders = selects;
    const war = FB.ordinaryWarBetween(s, 'c_roskilde', 'denmark');
    out.risen = [r.liege, s.owner.roskilde, LC.wars() - wars, war && war.casus.type, war && war.casus.rebel, war && war.casus.formerLiege];
    out.offense = s.justice.offenses.filter(function (o) { return o.kind === 'rebellion' && /^court-change:c_roskilde:/.test(o.sourceId); }).length;
    out.rest = [LC.rec().direction, LC.rec().lords === undefined, s.realms.c_lund.liege];
    out.news = LC.news().split('\n').filter(function (line) { return /rises against/.test(line); });
    return out;
  });
  expect(result).toMatchObject({ favored:[{ c_roskilde:'resist' }, -15, null, 'denmark', 0], ready:['rise', 'faith,favor,strength'],
    small:null, truce:null, risen:[null, 'c_roskilde', 1, 'independence', 'c_roskilde', 'denmark'], offense:1, rest:[1, true, 'denmark'] });
  expect(result.news).toHaveLength(1);
  expect(result.news[0]).toMatch(/They keep .+\. They are out of favor at court\. They are strong enough to fight\.$/);
});

test('a lord too weak to rise leaves for a lord of the old religion', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {}, r = s.realms.c_lund;
    s.player.provinceId = 'ribe';
    LC.settle();
    LC.people('lund', 'norse_pagan'); LC.people('roskilde', 'norse_pagan');
    LC.lord('c_roskilde', 'norse_pagan', [], 0);
    LC.lord('c_lund', 'norse_pagan', ['zealous'], -70);
    const around = Object.keys(FB.world.adj.lund).map(function (pid) { return s.owner[pid]; }).filter(function (id, i, all) {
      return id && id !== 'denmark' && all.indexOf(id) === i;
    });
    out.around = around.length > 0;
    around.forEach(function (id) { s.realms[id].religion = 'catholic'; });
    const wars = LC.wars();
    LC.convert();
    LC.year(90); LC.year();
    out.nowhere = [LC.answers(), LC.plan('c_lund'), r.liege];
    const next = around[0];
    Object.assign(s.realms[next], { religion:'norse_pagan', rank:3, liege:null });
    FB.invalidateRealmCache();
    out.plan = LC.plan('c_lund');
    LC.year();
    out.left = [r.liege === next, s.owner.lund === next, s.holder.lund, r.favor, LC.wars() - wars, LC.rec().direction];
    out.vassals = FB.realmDirectVassals(s, next).indexOf('c_lund') >= 0;
    out.news = LC.news().split('\n').filter(function (line) { return /and swears to/.test(line); });
    return out;
  });
  expect(result).toMatchObject({ around:true, nowhere:[{ c_lund:'resist' }, null, 'denmark'], plan:['leave', 'faith,people,favor'],
    left:[true, true, 'c_lund', 20, 0, 1], vassals:true });
  expect(result.news).toHaveLength(1);
  expect(result.news[0]).toMatch(/They keep .+\. Most of their people keep .+\. They are out of favor at court\.$/);
});

test('settlement lords answer and move support in the ruler’s county', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function (held) {
    const s = FB.state, out = {};
    LC.settle();
    const pid = held.filter(function (id) { return FB.settlementVisibleCount(s, id) > 1; })[0];
    const c = FB.makeCharacter(s, { name:'Tove', sex:'f', born:s.date.year - 30, culture:'norse', religion:'norse_pagan', traitsN:0 });
    c.traits = ['zealous', 'wrathful', 'proud', 'ambitious'];
    out.granted = FB.assignSettlementLordship(s, pid, 1, c.id);
    LC.convert();
    const base = FB.countySupportBase(s, pid);
    LC.year(90);
    const row = LC.row(c.id);
    out.resists = [row.leader, row.answer, row.next, FB.countySupportBase(s, pid) - base];
    c.religion = 'catholic';
    c.traits = ['zealous'];
    LC.year(30);
    out.follows = [LC.row(c.id).answer, FB.countySupportBase(s, pid) - base];
    c.dead = true;
    FB.invalidateSettlementLordships(s, pid);
    LC.year(30);
    out.dead = !(LC.rec().lords && LC.rec().lords[c.id]);
    return out;
  }, HELD);
  expect(result).toEqual({ granted:true, resists:[true, 'resist', null, -2], follows:['follow', 2], dead:true });
});

test('the player as a vassal sees each result and can tip the balance', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, K = FB.courtChanges, out = {};
    LC.settle();
    LC.swear();
    ['c_lund', 'c_roskilde'].forEach(function (id) { LC.lord(id, 'norse_pagan', [], 0); });
    out.before = [K.answerCourt(s), K.answerQuote(s, 'follow').allowed];
    LC.convert();
    out.asked = [K.answerCourt(s), /asks where you stand on/.test(LC.news())];
    const base = [FB.standingOf(s, { kind:'realm', id:'denmark' }), FB.countySupportBase(s, 'london')];
    const look = function () { return [FB.standingOf(s, { kind:'realm', id:'denmark' }) - base[0], FB.countySupportBase(s, 'london') - base[1]]; };
    const quote = function (id) {
      const q = K.answerQuote(s, id);
      return [q.allowed, q.favor, q.support.map(function (row) { return row.provinceId + row.change; }).join(), q.tally.forced];
    };
    out.pure = LC.pure(function () { out.first = ['follow', 'quiet', 'resist'].map(quote); });
    const stale = K.answerQuote(s, 'resist');
    out.follow = [K.answer(s, K.answerQuote(s, 'follow')), look(), LC.answers()];
    out.stale = [K.answer(s, stale), LC.answers()];
    out.second = ['follow', 'quiet', 'resist'].map(quote);
    out.quiet = [K.answer(s, K.answerQuote(s, 'quiet')), look(), LC.answers()];
    out.resist = [K.answer(s, K.answerQuote(s, 'resist')), look(), LC.answers()];
    LC.year(90); LC.year();
    out.alone = [LC.rec().direction, LC.answers(), p.liege];
    LC.dev({ london:40 });
    out.tips = quote('resist')[3];
    const wars = LC.wars();
    LC.year();
    out.back = [LC.rec().direction, s.realms.denmark.religion, p.liege, p.provs.join(), p.tier, LC.wars() - wars, K.answerCourt(s)];
    return out;
  });
  expect(result).toEqual({ before:[null, false], asked:['denmark', true], pure:true,
    first:[[true, 15, 'london2', false], [false, 0, '', false], [true, -15, 'london-3', false]],
    follow:[true, [15, 2], { player:'follow' }], stale:[false, { player:'follow' }],
    second:[[false, 0, '', false], [true, -15, 'london-2', false], [true, -30, 'london-5', false]],
    quiet:[true, [0, 0], {}], resist:[true, [-15, -3], { player:'resist' }],
    alone:[1, { player:'resist' }, 'denmark'], tips:true, back:[-1, 'norse_pagan', 'denmark', 'london', 4, 0, null] });
});

test('the rank sheet opens the three answers and confirms one', async function ({ page }, testInfo) {
  await start(page, testInfo);
  await page.evaluate(function () {
    LC.settle();
    LC.swear();
    LC.convert();
    FB.ui.showRankDetails();
  });
  await page.locator('#rank-court-answer').click();
  const sheet = page.locator('[data-court-change-sheet]');
  await expect(sheet.locator('[data-court-decision]')).toHaveCount(3);
  await expect(sheet.locator('[data-court-decision="follow"]')).toContainText('+15 Standing with your ruler');
  await expect(sheet.locator('[data-court-decision="quiet"]')).toBeDisabled();
  await sheet.locator('[data-court-decision="resist"]').click();
  await expect(page.locator('#gm-body')).toContainText('-15 Standing with your ruler · -3 popular support in London');
  await expect(page.locator('#gm-body')).toContainText('This starts no war.');
  expect(await page.evaluate(function () { return LC.answers(); })).toEqual({});
  await page.locator('#court-decision-confirm').click();
  await page.locator('#court-decision-continue').click();
  await expect(sheet.locator('[data-court-decision="resist"]')).toBeDisabled();
  expect(await page.evaluate(function () { return LC.answers(); })).toEqual({ player:'resist' });
  await page.locator('[data-modal-nav="back"]').click();
  await expect(page.locator('#rank-court-answer')).toBeVisible();
});

test('a ruling player sees what each lord does and why one will rise', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player;
    LC.swear();
    p.liege = s.realms.player.liege = null;
    s.owner.london = 'player';
    Object.assign(s.realms.c_lund, { liege:'player' });
    s.owner.lund = 'player';
    LC.dev({ london:5, lund:4 });
    LC.people('lund', 'catholic');
    LC.lord('c_lund', 'catholic', ['zealous']);
    s.chars[p.charId].religion = s.realms.player.religion = 'sunni';
    FB.courtChanges.converted(s, 'player', 'catholic', 'sunni');
    FB.adjustStanding(s, { kind:'realm', id:'c_lund' }, -70 - FB.standingOf(s, { kind:'realm', id:'c_lund' }), 'e2e');
    LC.year(90);
    s.turn += 300;
    const told = /resists the change toward/.test(LC.news());
    FB.ui.showCourtChange();
    return { told:told, standing:FB.standingOf(s, { kind:'realm', id:'c_lund' }) };
  });
  expect(result).toEqual({ told:true, standing:-85 });
  const lord = page.locator('[data-court-lords] [data-court-lord="c_lund"]');
  await expect(lord).toContainText('Resists');
  await expect(lord).toContainText('This lord rises against you at the new year if nothing changes.');
  await expect(lord).toContainText('They are strong enough to fight.');
  const risen = await page.evaluate(function () {
    FB.ui.closeModal();
    LC.year(60);
    const s = FB.state, war = FB.ordinaryWarBetween(s, 'player', 'c_lund');
    return [s.realms.c_lund.liege, s.owner.lund, !!war && war.defender, !!war && war.casus.rebel];
  });
  expect(risen).toEqual([null, 'c_lund', 'player', 'c_lund']);
});

test('an imported lake court is stopped by its lords and loses one for a single listed reason', async function ({ page }, testInfo) {
  await startWithMod(page, testInfo, 'lake');
  const result = await page.evaluate(function (held) {
    const s = FB.state, out = {}, dev = {};
    LC.settle();
    LC.people('lund', 'norse_pagan'); LC.people('roskilde', 'norse_pagan');
    LC.dev({ arhus:2, viborg:2, hedeby:3, ribe:2, roskilde:3, lund:2 });
    ['c_lund', 'c_roskilde'].forEach(function (id) { LC.lord(id, 'orthodox', [], 10); });
    LC.convert('orthodox');
    out.row = LC.rec().rowId;
    LC.year();
    out.stopped = [LC.answers(), s.realms.c_lund.favor, LC.rec().direction, LC.rec().haltUntil - s.turn, s.realms.c_roskilde.liege];
    held.forEach(function (pid) { dev[pid] = 9; });
    LC.dev(dev);
    out.plan = LC.plan('c_roskilde');
    LC.year();
    out.risen = [s.realms.c_roskilde.liege, s.realms.c_lund.liege, !!FB.ordinaryWarBetween(s, 'denmark', 'c_roskilde')];
    const good = FBDATA.courtChanges.lake_lords_example;
    const row = function (change) {
      const copy = JSON.parse(JSON.stringify(good));
      change(copy, copy.lords);
      return copy;
    };
    out.good = FB.courtChanges.faults({ lake:row(function () {}) });
    out.bad = FB.courtChanges.faults({
      no_reason:row(function (r, l) { l.rise.reasons = []; }), absent_reasons:row(function (r, l) { l.rise = {}; }),
      strange_reason:row(function (r, l) { l.leave = { reasons:['weather'] }; }),
      no_limit:row(function (r, l) { l.rise.reasons = ['strength']; }), loose_limit:row(function (r, l) { l.rise.favor = -10; }),
      crossed:row(function (r, l) { l.follow.at = -60; }), unknown_trait:row(function (r, l) { l.traits = { missing_trait:5 }; }),
      nobody_asked:row(function (r) { delete r.lords; }), no_weights:row(function (r, l) { l.weights = {}; })
    }).join(' ');
    return out;
  }, HELD);
  expect(result).toMatchObject({ row:'lake_lords_example', stopped:[{ c_lund:'resist', c_roskilde:'resist' }, 3, 1, 360, 'denmark'],
    plan:['rise', 'people'], risen:[null, 'denmark', true], good:[] });
  ['no_reason', 'absent_reasons', 'strange_reason', 'no_limit', 'loose_limit', 'crossed', 'unknown_trait', 'nobody_asked',
    'no_weights'].forEach(function (id) {
    expect(result.bad).toContain('courtChanges.' + id);
  });
});

test('an imported forest court weighs its own traits and nobody may rise there', async function ({ page }, testInfo) {
  await startWithMod(page, testInfo, 'forest');
  const result = await page.evaluate(function () {
    const s = FB.state, out = {};
    LC.settle();
    LC.people('lund', 'norse_pagan'); LC.people('roskilde', 'norse_pagan');
    LC.dev({ roskilde:30 });
    LC.lord('c_lund', 'norse_pagan', ['patient'], 0);
    LC.lord('c_roskilde', 'norse_pagan', ['brave'], 0);
    const around = {}, support = FB.countySupportBase(s, 'lund'), wars = LC.wars();
    Object.keys(FB.world.adj.roskilde).forEach(function (pid) { if (s.owner[pid] !== 'denmark') around[s.owner[pid]] = 1; });
    Object.keys(around).forEach(function (id) { if (s.realms[id]) s.realms[id].religion = 'catholic'; });
    LC.convert('orthodox');
    out.row = LC.rec().rowId;
    LC.year(); LC.year();
    out.answers = [LC.answers(), s.realms.c_lund.favor, s.realms.c_roskilde.favor, FB.countySupportBase(s, 'lund') - support];
    // However strong and hated, this lord has no rule that lets him rise.
    s.realms.c_roskilde.favor = -90;
    LC.year();
    out.stays = [LC.plan('c_roskilde'), s.realms.c_roskilde.liege, LC.rec().direction, LC.wars() - wars];
    return out;
  });
  expect(result).toEqual({ row:'forest_lords_example', answers:[{ c_lund:'follow', c_roskilde:'resist' }, 3, -9, -6],
    stays:[null, 'denmark', 1, 0] });
});
