'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/rise_freedom.js', 'js/rise_paths.js', 'js/events.js', 'js/actions.js', 'js/i18n.js',
  'js/mods.js', 'js/model.js', 'js/schema.js', 'js/ui_misc.js', 'js/ui_modals.js', 'js/ui_panels.js',
  'js/world.js', 'data/economy.js', 'data/events_peasant.js', 'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const STANDARD = ['purchase', 'manumission', 'old_custom', 'flight', 'military_service', 'ordination'];
const ADDED = ['freedom_contract', 'earned_service', 'brave_act', 'masters_gift', 'masters_will', 'freed_client'];

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-freedom-' + name + '.json'), 'utf8');
}

/* A bound adult household with a child, unfree parents and siblings, and a
   lord. The norse culture selects the imported path. */
async function bindHousehold(page, culture) {
  await startDeterministicGame(page);
  await page.evaluate(function (cultureId) {
    FB.game.setPaused(true);
    const s = FB.state, p = s.player, me = s.chars[p.charId];
    me.born = s.date.year - 30;
    if (cultureId) me.culture = cultureId;
    p.travel = null;
    delete p.flags.in_prison;
    if (p.tier !== 0) FB.setPlayerTier(s, 0, { tenureFormationReason:'rank_change' });
    FB.parentsOf(s, me).concat(FB.siblingsOf(s, me)).forEach(function (c) {
      c.station = 0;
      c.unfree = true;
    });
    FB.ensureSerfTenure(s, 'new_game');
    FB.getRole(s, 'lord', true);
    p.gold = 1000;
    s.eventQueue = [];
    const e2e = window.e2eFreedom = {
      lord:function () { return FB.freedomCurrentLord(s); },
      standing:function (value, id) {
        const target = { kind:'character', id:id || e2e.lord().id };
        FB.adjustStanding(s, target, value - FB.standingOf(s, target), 'test:freedom');
      },
      child:function (name) {
        const c = FB.makeCharacter(s, { name:name, sex:'f', born:s.date.year - 5,
          culture:me.culture, religion:me.religion, station:0, traits:[] });
        c.motherId = me.id;
        c.unfree = true;
        me.childrenIds = (me.childrenIds || []).concat([c.id]);
        return c;
      },
      ask:function (id, additionalIds) {
        const status = FB.riseFreedom.status(s, id, additionalIds);
        return FB.riseFreedom.ask(s, id, { quote:status.quote, additionalIds:additionalIds });
      },
      pass:function (days) { s.turn += days; FB.freedomDay(s); },
      rebind:function () {
        FB.setPlayerTier(s, 0, { tenureFormationReason:'rank_change' });
        FB.ensureSerfTenure(s, 'rank_change');
        FB.getRole(s, 'lord', true);
        FB.riseFreedom.day(s);
      }
    };
  }, culture || null);
}

test('a household without a listed path keeps the six standard routes', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  // A Frankish household has no rise path in 867, so the ordinary rules apply.
  await bindHousehold(page, 'frankish');
  const result = await page.evaluate(function (ids) {
    const s = FB.state, p = s.player, F = FB.riseFreedom, e2e = window.e2eFreedom, out = {};
    e2e.standing(90);
    out.rows = FBDATA.freedomRoutes.filter(function (row) { return !row.terms; }).map(function (row) {
      return [row.route, row.lawful, !!row.event];
    });
    out.faults = F.routeFaults(FBDATA);
    out.reviews = ['freedom_routes', 'patron_ties'].map(function (id) {
      return FBDATA.techImpactReviews.features[id].mode;
    });
    const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState());
    out.offered = ids.standard.concat(ids.added).filter(function (id) { return F.offered(s, id); });
    out.menu = F.menu(s);
    out.added = ids.added.map(function (id) { return F.status(s, id).ready; });
    out.triggers = ['lords_notice', 'flee_serfdom', 'old_custom_stakes'].map(function (id) {
      return FB.checkTrigger(s, { freedomRoutes:FB.eventById(id).trigger.freedomRoutes });
    });
    out.pure = before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState());
    out.refused = ids.added.map(function (id) { return FB.resolveSerfFreedom(s, { route:id }, {}); });
    out.flightText = FB.eventText(s, p.charId, FB.eventById('flee_serfdom'), 'text', { confidantKind:'other' });
    const price = FB.freedomPurchaseQuote(s).price, gold = p.gold, prestige = p.prestige, piety = p.piety;
    const freed = FB.resolveSerfFreedom(s, { route:'purchase' }, {});
    out.purchase = { route:freed.route, spent:gold - p.gold === price, prestige:p.prestige - prestige,
      piety:p.piety - piety, tier:p.tier,
      first:p.familyFreedom.first.route, agreements:p.freedomAgreements, tie:p.patronTie };
    return out;
  }, { standard:STANDARD, added:ADDED });
  expect(result.rows).toEqual([['purchase', true, false], ['manumission', true, false], ['old_custom', true, true],
    ['flight', false, true], ['military_service', true, false], ['ordination', true, false]]);
  expect(result.faults).toEqual([]);
  expect(result.reviews).toEqual(['none', 'none']);
  expect(result.offered).toEqual(STANDARD);
  expect(result.menu).toBe(null);
  expect(result.added).toEqual(ADDED.map(function () { return false; }));
  expect(result.triggers).toEqual([true, true, true]);
  expect(result.pure).toBe(true);
  expect(result.refused).toEqual(ADDED.map(function () { return false; }));
  expect(result.flightText).toContain('a year and a day');
  expect(result.purchase).toMatchObject({ route:'purchase', spent:true, prestige:15, piety:5, tier:1, first:'purchase' });
  expect(result.purchase.agreements).toBeUndefined();
  expect(result.purchase.tie).toBeUndefined();
});

test('a contract keeps its price through a conversion and frees exactly the people it names',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await bindHousehold(page, 'norse');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], F = FB.riseFreedom, e2e = window.e2eFreedom, out = {};
      const child = e2e.child('Contract child'), parent = FB.parentsOf(s, me)[0], sibling = FB.siblingsOf(s, me)[0];
      e2e.standing(30);
      out.petition = [FB.createFreedomOffer(s, 'petition'), FB.freedomPetitionStatus(s).ready];
      // Terms offered before the household joined this path stay open.
      me.culture = 'frankish';
      const offer = FB.createFreedomOffer(s, 'petition');
      me.culture = 'norse';
      FB.freedomDay(s);
      out.openOffer = [offer.status, FB.freedomOfferAcceptanceStatus(s).ready];
      const base = FB.freedomPurchaseQuote(s, [parent.id]).price;
      const before = JSON.stringify(s);
      const status = F.status(s, 'freedom_contract', [parent.id]);
      out.pure = before === JSON.stringify(s);
      out.quote = [status.ready, status.price === base * 2, status.part === Math.ceil(status.price / 4)];
      out.stale = F.ask(s, 'freedom_contract', { quote:status.quote });
      const gold = p.gold;
      const rec = e2e.ask('freedom_contract', [parent.id]);
      out.paid = gold - p.gold === status.part && rec.paid === status.part;
      out.replaced = offer.status;
      out.blocked = [FB.freedomPurchaseStatus(s).reason, FB.resolveSerfFreedom(s, { route:'purchase' }, {}),
        F.status(s, 'freed_client').ready, F.status(s, 'freedom_contract').ready, F.status(s, 'masters_will').ready];
      // A new faith, culture or lord's opinion changes the next step only.
      me.culture = 'frankish';
      me.religion = 'catholic';
      e2e.standing(-60);
      const born = e2e.child('Later child');
      out.noNotice = FB.checkTrigger(s, { freedomRoutes:['manumission'] });
      out.kept = [F.listed(s), F.contract(s) === rec, rec.price === status.price, F.payStatus(s).ready];
      e2e.pass(60);
      out.due = [rec.noticed, p.tier];
      F.payPart(s);
      F.payPart(s);
      out.middle = [p.tier, rec.paid === status.part * 3];
      const freed = F.payPart(s);
      out.total = gold - p.gold === status.price;
      out.freed = { tier:p.tier, route:freed.route, price:freed.totalPrice === status.price,
        child:FB.isUnfreeCharacter(s, child), born:FB.isUnfreeCharacter(s, born),
        parent:FB.isUnfreeCharacter(s, parent), sibling:FB.isUnfreeCharacter(s, sibling) };
      out.record = [p.familyFreedom.first.route, p.familyFreedom.first.price === status.price,
        FB.familyFreedomView(s).first.text.indexOf('in parts') > 0];
      out.cleared = [p.freedomAgreements, p.patronTie];
      return out;
    });
    expect(result.petition).toEqual([false, false]);
    expect(result.openOffer).toEqual(['offered', true]);
    expect(result.replaced).toBe('superseded');
    expect(result.pure).toBe(true);
    expect(result.quote).toEqual([true, true, true]);
    expect(result.stale).toBe(false);
    expect(result.paid).toBe(true);
    expect(result.blocked).toEqual(['Finish paying the freedom contract first.', false, false, false, true]);
    expect(result.noNotice).toBe(false);
    expect(result.kept).toEqual([false, true, true, true]);
    expect(result.due).toEqual([true, 0]);
    expect(result.middle).toEqual([0, true]);
    expect(result.total).toBe(true);
    expect(result.freed).toEqual({ tier:1, route:'freedom_contract', price:true,
      child:false, born:false, parent:false, sibling:true });
    expect(result.record).toEqual(['freedom_contract', true, true]);
    expect(result.cleared).toEqual([undefined, undefined]);
  });

test('a missed contract ends after its grace days and an heir keeps a running one',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await bindHousehold(page, 'norse');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], F = FB.riseFreedom, e2e = window.e2eFreedom, out = {};
      e2e.standing(30);
      const rec = e2e.ask('freedom_contract');
      const gold = p.gold;
      e2e.pass(80);
      out.grace = F.contract(s) === rec;
      e2e.pass(1);
      out.lapsed = [F.contract(s), p.tier, p.gold === gold, F.status(s, 'freedom_contract').reason];
      out.purchase = FB.freedomPurchaseStatus(s).ready;
      e2e.pass(360);
      out.again = F.status(s, 'freedom_contract').ready;

      const heir = e2e.child('Heir');
      const kept = e2e.ask('freedom_contract');
      const stranger = FB.siblingsOf(s, me)[0];
      p.charId = heir.id;
      F.succession(s);
      out.heir = [F.contract(s) === kept, kept.protagonistId === heir.id];
      const late = FB.makeCharacter(s, { name:'Grandchild', sex:'f', born:s.date.year - 1,
        culture:'norse', religion:me.religion, station:0, traits:[] });
      late.motherId = heir.id;
      heir.childrenIds = [late.id];
      p.charId = late.id;
      F.succession(s);
      out.grandchild = [F.contract(s) === kept, kept.memberIds.indexOf(late.id) >= 0];
      p.charId = stranger.id;
      F.succession(s);
      out.stranger = F.contract(s);
      return out;
    });
    expect(result.grace).toBe(true);
    expect(result.lapsed).toEqual([null, 0, true, 'You can ask again in 360 days.']);
    expect(result.purchase).toBe(true);
    expect(result.again).toBe(true);
    expect(result.heir).toEqual([true, true]);
    expect(result.grandchild).toEqual([true, true]);
    expect(result.stranger).toBe(null);
  });

test('a gift frees the household at once and a will frees it when the lord dies',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await bindHousehold(page, 'norse');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], F = FB.riseFreedom, e2e = window.e2eFreedom, out = {};
      const child = e2e.child('Gift child'), parent = FB.parentsOf(s, me)[0];
      e2e.standing(39);
      out.short = [F.status(s, 'masters_gift').ready, F.status(s, 'masters_gift').reason.indexOf('Requires 40 Standing')];
      e2e.standing(40);
      const gold = p.gold, freed = e2e.ask('masters_gift');
      out.gift = [freed.route, p.tier, p.gold === gold, FB.isUnfreeCharacter(s, child), FB.isUnfreeCharacter(s, parent)];

      e2e.rebind();
      e2e.standing(30);
      const lord = e2e.lord(), rec = e2e.ask('masters_will');
      out.promise = [rec.lordId === lord.id, p.tier, F.status(s, 'masters_will').ready];
      // A contract may run beside the promise.
      out.beside = F.status(s, 'freedom_contract').ready;
      e2e.pass(10);
      out.alive = p.tier;
      out.retained = [F.referencesCharacter(s, lord.id), FB.courtRecordRetained(s, lord)];
      lord.dead = true;
      const child2 = FB.isUnfreeCharacter(s, child);
      e2e.pass(1);
      out.will = [child2, p.tier, FB.isUnfreeCharacter(s, child), FB.isUnfreeCharacter(s, parent), p.freedomAgreements];
      return out;
    });
    expect(result.short).toEqual([false, 0]);
    expect(result.gift).toEqual(['masters_gift', 1, true, false, true]);
    expect(result.promise).toEqual([true, 0, false]);
    expect(result.beside).toBe(true);
    expect(result.alive).toBe(0);
    expect(result.retained).toEqual([true, true]);
    expect(result.will).toEqual([true, 1, false, true, undefined]);
  });

test('a JSON mod adds a service term and a brave act with their own patron and event',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('harbor'));
    await bindHousehold(page, 'norse');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], F = FB.riseFreedom, e2e = window.e2eFreedom, out = {};
      const child = e2e.child('Service child'), parent = FB.parentsOf(s, me)[0];
      e2e.standing(5);
      out.menu = F.menu(s).map(function (row) { return [row.route, row.name]; });
      out.closed = [FB.freedomPurchaseStatus(s).reason, FB.resolveSerfFreedom(s, { route:'purchase' }, {}),
        FB.freedomPetitionStatus(s).ready, FB.createFreedomOffer(s, 'petition'),
        FB.checkTrigger(s, { freedomRoutes:['manumission'] }), FB.checkTrigger(s, { freedomRoutes:['old_custom'] })];
      const lord = e2e.lord(), rec = e2e.ask('oar_term_example'), prestige = p.prestige;
      e2e.pass(399);
      out.serving = [rec.serviceDays, p.tier];
      e2e.pass(1);
      out.served = [p.tier, FB.isUnfreeCharacter(s, child), FB.isUnfreeCharacter(s, parent), p.prestige - prestige,
        p.familyFreedom.first.serviceDays, p.patronTie.patronId === lord.id];
      out.history = FB.familyFreedomView(s).first.text.indexOf('400 days of service') > 0;
      s.eventQueue = [];
      e2e.pass(60);
      out.duty = s.eventQueue.map(function (item) { return item.id; });

      e2e.rebind();
      out.tieOver = p.patronTie;
      s.eventQueue = [];
      e2e.standing(0);
      out.noDeed = F.status(s, 'rescue_example').reason;
      p.flags.rescued_master_example = 1;
      const asked = e2e.ask('rescue_example');
      out.deed = [asked.route, p.tier, p.flags.rescued_master_example, FB.isUnfreeCharacter(s, child)];

      e2e.rebind();
      const ev = FB.eventById('harbor_rescue_example');
      FB.applyEffects(s, ev.options[0].effects, {}, ev);
      out.event = [p.tier, FB.isUnfreeCharacter(s, child)];
      e2e.rebind();
      me.culture = 'frankish';
      FB.applyEffects(s, ev.options[0].effects, {}, ev);
      out.notOffered = p.tier;
      return out;
    });
    expect(result.menu).toEqual([['oar_term_example', 'Row for your freedom'],
      ['rescue_example', 'Earn freedom by a brave act'], ['flight', 'Run away']]);
    expect(result.closed).toEqual(['Your people do not use this way to freedom.', false, false, false, false, false]);
    expect(result.serving).toEqual([400, 0]);
    expect(result.served).toEqual([1, false, true, 7, 400, true]);
    expect(result.history).toBe(true);
    expect(result.duty).toEqual(['harbor_duty_example']);
    expect(result.tieOver).toBeUndefined();
    expect(result.noDeed).toBe('You have not yet done anything brave that your lord remembers.');
    expect(result.deed).toEqual(['rescue_example', 1, undefined, false]);
    expect(result.event).toEqual([1, false]);
    expect(result.notOffered).toBe(0);
  });

test('a patron asks small duties, gives help, and the tie ends in each stated way',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await bindHousehold(page, 'norse');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, F = FB.riseFreedom, e2e = window.e2eFreedom, out = {};
      e2e.standing(20);
      const patron = e2e.lord(), gold = p.gold, freed = e2e.ask('freed_client');
      const target = { kind:'character', id:patron.id };
      out.start = [freed.route, p.tier, p.gold === gold, p.patronTie.patronId === patron.id];
      out.retained = [F.referencesCharacter(s, patron.id), FB.courtRecordRetained(s, patron)];
      // Only the tie keeps this record, so the answer follows the tie alone.
      const stranger = FB.makeCharacter(s, { name:'Distant patron', sex:'m', born:s.date.year - 50,
        culture:patron.culture, religion:patron.religion, station:3, traits:[] });
      out.tieAlone = [FB.courtRecordRetained(s, stranger)];
      p.patronTie.patronId = stranger.id;
      out.tieAlone.push(FB.courtRecordRetained(s, stranger));
      p.patronTie.patronId = patron.id;
      out.tieAlone.push(FB.courtRecordRetained(s, stranger));
      out.early = F.askHelp(s);
      s.eventQueue = [];
      e2e.pass(90);
      const item = s.eventQueue[0], ev = FB.eventById(item.id);
      out.duty = [item.id, FB.eventText(s, p.charId, ev, 'options.1.label', item.ctx).indexOf('Send a gift.')];
      const standing = FB.standingOf(s, target), money = p.gold;
      FB.resolveEventOption(s, ev, ev.options[1], item.ctx);
      out.gift = [money - p.gold, FB.standingOf(s, target) - standing];
      p.gold = 3;
      out.poor = [FB.eventOptionStatus(s, ev, ev.options[1], item.ctx).ready,
        FB.resolveEventOption(s, ev, ev.options[1], item.ctx), p.gold];
      s.eventQueue = [];
      s.turn += 30;
      e2e.standing(14);
      out.cold = F.askHelp(s);
      e2e.standing(30);
      out.help = [F.askHelp(s), p.gold, FB.standingOf(s, target), F.askHelp(s)];

      const saved = JSON.stringify(p.patronTie);
      function again() { p.patronTie = JSON.parse(saved); p.patronTie.nextDutyTurn = s.turn + 1000; }
      e2e.standing(49);
      out.tooSoon = F.endByAgreement(s);
      e2e.standing(50);
      out.agreed = [F.endByAgreement(s), p.patronTie];

      again();
      FB.queueEvent(s, 'patron_duty', { participants:{ patron:patron.id }, protagonistId:p.charId,
        patronGift:4, patronSerial:p.patronTie.serial });
      const home = p.provinceId;
      p.provinceId = Object.keys(FB.world.byId).filter(function (id) { return id !== home; })[0];
      F.day(s);
      out.moved = [p.patronTie, s.eventQueue.length];
      p.provinceId = home;

      again();
      // A patron who holds the county may keep a court anywhere.
      p.patronTie.patronProvinceId = 'elsewhere';
      F.day(s);
      out.reigning = !!p.patronTie;
      const authority = FB.homeCountyAuthority, residence = FB.characterResidence;
      FB.homeCountyAuthority = function () { return { characterId:'someone_else' }; };
      FB.characterResidence = function () { return 'elsewhere'; };
      F.day(s);
      out.lostCounty = !!p.patronTie;
      FB.characterResidence = function () { return 'far_away'; };
      F.day(s);
      out.left = p.patronTie;
      FB.homeCountyAuthority = authority;
      FB.characterResidence = residence;

      again();
      patron.dead = true;
      F.day(s);
      out.died = p.patronTie;
      out.released = F.referencesCharacter(s, patron.id);
      return out;
    });
    expect(result.start).toEqual(['freed_client', 1, true, true]);
    expect(result.retained).toEqual([true, true]);
    expect(result.tieAlone).toEqual([false, true, false]);
    expect(result.early).toBe(false);
    expect(result.duty).toEqual(['patron_duty', 0]);
    expect(result.gift).toEqual([4, 5]);
    expect(result.poor).toEqual([false, false, 3]);
    expect(result.cold).toBe(false);
    expect(result.help).toEqual([true, 28, 24, false]);
    expect(result.tooSoon).toBe(false);
    expect(result.agreed).toEqual([true, undefined]);
    expect(result.moved).toEqual([undefined, 0]);
    expect(result.reigning).toBe(true);
    expect(result.lostCounty).toBe(true);
    expect(result.left).toBeUndefined();
    expect(result.died).toBeUndefined();
    expect(result.released).toBe(false);
  });

test('one flight event tells the town story, a plain road story or the path’s own story',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('harbor'));
    await bindHousehold(page, 'norse');
    const harbor = await page.evaluate(function () {
      const s = FB.state, p = s.player, ev = FB.eventById('flee_serfdom'), out = {};
      function read(field) { return FB.eventText(s, p.charId, ev, field, { confidantKind:'other' }); }
      out.road = [read('text'), read('options.0.success.text')];
      p.flags.harbor_town_example = 1;
      out.town = [read('text'), read('options.0.success.text')];
      delete p.flags.harbor_town_example;
      const freed = FB.resolveSerfFreedom(s, { route:'flight' }, { event:ev });
      out.freed = [freed.route, freed.lawful, FB.familyFreedomView(s).first.text.indexOf('charter')];
      return out;
    });
    expect(harbor.road[0]).toContain('nobody knows your household');
    expect(harbor.road[1]).toContain('Nobody here knows who held you.');
    expect(harbor.road.join(' ')).not.toContain('a year and a day');
    expect(harbor.town[0]).toContain('a year and a day');
    expect(harbor.town[1]).toContain('A new province, a new name, a free life.');
    expect(harbor.freed).toEqual(['flight', false, -1]);
  });

test('a path’s own flight text is rendered from data and never saved as prose', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, fixtureText('hall'));
  await bindHousehold(page, 'norse');
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, ev = FB.eventById('flee_serfdom');
    const message = FB.eventMessage(s, p.charId, ev, 'options.0.success.text', { confidantKind:'other' });
    const saved = JSON.stringify(message);
    // A restored receipt keeps its text after the household leaves the path.
    s.chars[p.charId].culture = 'frankish';
    const restored = FB.renderMessage(JSON.parse(saved), { state:s, viewer:p.charId });
    s.chars[p.charId].culture = 'norse';
    return { text:FB.eventText(s, p.charId, ev, 'text', { confidantKind:'friend' }),
      saved:saved.indexOf('far shore'), rendered:restored };
  });
  expect(result.text).toContain('A boat lies at the landing');
  expect(result.saved).toBe(-1);
  expect(result.rendered).toContain('On the far shore nobody asks who held you.');
});

test('invalid routes and path terms are refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (sources) {
    const before = JSON.stringify([FBDATA.freedomRoutes, FBDATA.risePaths]), sig = FB.mods.sig();
    function review(source, edit) {
      const mod = JSON.parse(source);
      edit(mod);
      return FB.mods.validate(mod).join(' ');
    }
    function hall(edit) {
      return review(sources.hall, function (mod) { edit(mod.risePaths.hall_households.freedom.routes); });
    }
    function harbor(edit) { return review(sources.harbor, function (mod) { edit(mod.freedomRoutes, mod); }); }
    return {
      accepted:[hall(function () {}), harbor(function () {})],
      route:hall(function (routes) { routes.no_such_route = {}; }),
      parts:hall(function (routes) { routes.freedom_contract.terms.parts = 1; }),
      field:hall(function (routes) { routes.masters_gift.terms.parts = 3; }),
      standard:hall(function (routes) { routes.purchase.terms = { minStanding:0 }; }),
      story:hall(function (routes) { routes.flight.town = true; }),
      duty:hall(function (routes) { routes.freed_client.terms.patron.eventId = 'flee_serfdom'; }),
      noWay:hall(function (routes) {
        Object.keys(routes).forEach(function (id) { if (id !== 'flight') delete routes[id]; });
      }),
      kind:harbor(function (rows) { rows[0].kind = 'no_such_kind'; }),
      changed:harbor(function (rows) { rows.push({ route:'purchase', kind:'free_gift', lawful:true, terms:{ minStanding:0 } }); }),
      termEvent:harbor(function (rows) { rows[0].event = true; }),
      list:harbor(function (rows, mod) { mod.freedomRoutes = {}; }),
      effect:harbor(function (rows, mod) { mod.events[1].options[0].effects.serfFreedom.route = 'oar_term_example'; }),
      trigger:harbor(function (rows, mod) { mod.events[1].trigger.freedomRoutes = ['no_such_route']; }),
      unchanged:before === JSON.stringify([FBDATA.freedomRoutes, FBDATA.risePaths]) && sig === FB.mods.sig()
    };
  }, { hall:fixtureText('hall'), harbor:fixtureText('harbor') });
  const routes = 'risePaths.hall_households.freedom.routes';
  expect(result.accepted).toEqual(['', '']);
  expect(result.route).toContain(routes + '.no_such_route');
  expect(result.parts).toContain(routes + '.freedom_contract');
  expect(result.field).toContain(routes + '.masters_gift');
  expect(result.standard).toContain(routes + '.purchase');
  expect(result.story).toContain(routes + '.flight');
  expect(result.duty).toContain(routes + '.freed_client');
  expect(result.noWay).toContain(routes);
  expect(result.kind).toContain('freedomRoutes[');
  expect(result.changed).toContain('freedomRoutes[0]');
  expect(result.termEvent).toContain('freedomRoutes[');
  expect(result.list).toContain('must be an array');
  expect(result.effect).toContain('serfFreedom');
  expect(result.trigger).toContain('freedomRoutes');
  expect(result.unchanged).toBe(true);
});

test('the station sheet lists every route, pays a saved contract and shows the patron',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('hall'));
    await bindHousehold(page, 'norse');
    await page.evaluate(function () {
      window.e2eFreedom.standing(20);
      FB.ui.showRankDetails();
    });
    const menu = page.locator('[data-freedom-menu]');
    for (const name of ['Pay the full price', 'Pay for the ale feast in parts', 'Ask for freedom as a gift',
      'Ask for freedom by will', 'Go free under the hall', 'Take a boat by night']) {
      await expect(menu).toContainText(name);
    }
    await expect(menu.locator('[data-freedom-route="masters_gift"]')).toContainText('Requires 40 Standing');
    await menu.locator('[data-freedom-route="freedom_contract"]').click();
    const sheet = page.locator('[data-freedom-route-sheet="freedom_contract"]');
    await expect(sheet).toContainText('Hall maid');
    await expect(sheet).toContainText('Hall freedwoman');
    await expect(sheet).toContainText('Bring silver to the hall each season');
    await page.locator('#freedom-route-back').click();
    await expect(menu).toBeVisible();

    const saved = await page.evaluate(function () {
      window.e2eFreedom.ask('freedom_contract');
      const rec = JSON.stringify(FB.riseFreedom.contract(FB.state));
      FB.save.restore(JSON.parse(FB.save.serialize()));
      FB.game.setPaused(true);
      FB.ui.showRankDetails();
      return JSON.stringify(FB.riseFreedom.contract(FB.state)) === rec;
    });
    expect(saved).toBe(true);
    await page.locator('#freedom-pay-part').click();
    const paid = await page.evaluate(function () {
      const rec = FB.riseFreedom.contract(FB.state);
      return rec.paid / rec.part;
    });
    expect(paid).toBe(2);
    await expect(page.locator('[data-freedom-agreement="freedom_contract"]')).toBeVisible();

    const tie = await page.evaluate(function () {
      const s = FB.state, F = FB.riseFreedom;
      delete s.player.freedomAgreements;
      F.ask(s, 'freed_client', { quote:F.status(s, 'freed_client').quote });
      s.player.patronTie.nextHelpTurn = s.turn;
      const before = JSON.stringify(s.player.patronTie);
      FB.save.restore(JSON.parse(FB.save.serialize()));
      FB.game.setPaused(true);
      FB.state.eventQueue = [];
      FB.ui.showRankDetails();
      return { same:JSON.stringify(FB.state.player.patronTie) === before, gold:FB.state.player.gold };
    });
    expect(tie.same).toBe(true);
    await expect(page.locator('[data-patron-tie]')).toBeVisible();
    await expect(page.locator('#patron-end')).toBeDisabled();
    await page.locator('#patron-help').click();
    await expect(page.locator('#patron-help')).toBeDisabled();
    expect(await page.evaluate(function () { return FB.state.player.gold; })).toBe(tie.gold + 25);
  });
