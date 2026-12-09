'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/royal_stories.js', 'js/actions.js', 'js/events.js', 'js/government_powers.js',
  'js/government_warband.js', 'js/government_court_travel.js', 'js/government_division.js', 'js/rise_followers.js',
  'js/ui_government_powers.js', 'js/ui_modals.js', 'js/mods.js', 'js/save.js', 'data/events_early_kings.js',
  'data/events_rise_followers.js', 'data/government_powers.js', 'data/government_powers_kings.js',
  'data/starts_rulers_568.js', 'data/bookmark_568.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const EVENTS = ['slighted', 'rival_gold', 'dead_share', 'sword_returns', 'first_cup', 'hungry_host', 'hostess', 'food_rent',
  'heirs_quarrel', 'heirs_warriors', 'queen_child', 'daughters_part', 'brother_letter', 'widow_treasure', 'old_dish',
  'treasury_keys', 'dukes_bargain'].map(function (id) { return 'early_kings_' + id; });

/* Chilperic I of 568 as a king with everything these events speak about: ten
   warriors, a queen with a small child, two grown sons who will share the realm,
   a grown daughter and a court in a hungry county.
     EK.ready(id)    the contexts in which an event can come now
     EK.draw(id)     puts one event on a story day with nothing else to choose
     EK.brothers()   the sons divide the realm, and the eldest plays on */
async function beginKing(page, testInfo, mods) {
  await useReleasedStartRules(page);
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  await page.evaluate(function () { FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill('FRANK568-568-chilperic_568-laon-m-Chilperic_I-standard');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#cg-name')).toHaveValue('Chilperic I');
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, me = s.chars[s.player.charId], EK = window.EK = {};
    me.born = s.date.year - 45;
    s.eventQueue = [];
    s.player.gold = 5000;
    function person(name, sex, age, more) {
      return FB.makeCharacter(s, Object.assign({ name:name, sex:sex, culture:me.culture, religion:me.religion,
        born:s.date.year - age, dyn:me.dyn, station:4, traitsN:0 }, more));
    }
    EK.queen = person('Audovera', 'f', 32, { dyn:'Other' }).id;
    s.chars[EK.queen].spouseId = me.id;
    me.spouseId = EK.queen;
    EK.child = function (name, sex, age) {
      const c = person(name, sex, age, { fatherId:me.id, motherId:EK.queen });
      me.childrenIds.push(c.id);
      s.chars[EK.queen].childrenIds.push(c.id);
      FB.touchFamily();
      return c.id;
    };
    EK.elder = EK.child('Theudo', 'm', 22);
    EK.younger = EK.child('Merovin', 'm', 18);
    EK.daughter = EK.child('Basina', 'f', 17);
    EK.small = EK.child('Rigunth', 'f', 5);
    FB.riseFollowers.apply(s, { count:10 });
    EK.host = FB.courtTravel.choices(s).filter(function (q) { return q.ok; })[0].provinceId;
    EK.moved = FB.courtTravel.move(s, EK.host).ok;
    EK.price = function (price) {
      const market = FB.ensureMarket(s);
      market.counties[EK.host][1][market.goods.indexOf('provisions')] = price;
    };
    EK.price(3);
    EK.ready = function (id) {
      const ev = FB.eventById(id), options = ev.contextSelector ? FB.eventContextOptions(s, ev.contextSelector) : [{}];
      if (!FB.eventPeriodEnabled(s, ev)) return [];
      return options.filter(function (ctx) { return FB.checkTrigger(s, ev.trigger, ctx); });
    };
    EK.draw = function (id) {
      const fired = {}, waits = {};
      FBDATA.events.forEach(function (ev) { if (ev.id !== id) { fired[ev.id] = true; waits[ev.id] = s.turn; } });
      const kept = [s.player.fired, s.player.cooldowns, s.slotDays, FBDATA.events.map(function (ev) { return ev.cooldown; })];
      s.player.fired = fired;
      s.player.cooldowns = waits;
      s.slotDays = [s.date.day];
      s.eventQueue = [];
      FBDATA.events.forEach(function (ev) { if (ev.id !== id) ev.cooldown = 1; });
      const found = FB.pickDailyEvents(s).filter(function (item) { return item.id === id; })[0] || null;
      FBDATA.events.forEach(function (ev, i) { if (kept[3][i] === undefined) delete ev.cooldown; else ev.cooldown = kept[3][i]; });
      s.player.fired = kept[0];
      s.player.cooldowns = kept[1];
      s.slotDays = kept[2];
      return found;
    };
    // Every word of an event as the player reads it.
    EK.words = function (item) {
      const ev = FB.eventById(item.id), paths = ['title', 'text'];
      ev.options.forEach(function (option, i) {
        paths.push('options.' + i + '.label', 'options.' + i + '.desc');
        if (option.success) paths.push('options.' + i + '.success.text', 'options.' + i + '.failure.text');
      });
      return paths.map(function (path) { return FB.eventText(s, s.player.charId, ev, path, item.ctx); }).join('\n');
    };
    EK.as = function (culture) { s.chars[s.player.charId].culture = culture; };
    EK.brothers = function () {
      FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(EK.elder); FB.ui.closeModal();
      FB.game.setPaused(true);
      s.eventQueue = [];
      return FB.realmIdForRulerCharacter(s, EK.younger);
    };
  });
}

test('every event comes to a king it fits, with its people and place', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function (ids) {
    const s = FB.state, me = s.chars[s.player.charId], frank = me.culture, out = { drawn:{}, faults:[], contexts:{} };
    const english = FB.governmentPowers.rulerOf(s, 'kent_568').cultureId, goth = FB.governmentPowers.rulerOf(s, 'visigoths_568').cultureId;
    const lombard = FB.governmentPowers.rulerOf(s, 'lombards_568').cultureId;
    out.pack = FBDATA.events.filter(function (ev) { return ev.pack === 'early_kings'; }).map(function (ev) { return ev.id; });
    const before = JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]);
    out.ready = ids.filter(function (id) { return EK.ready(id).length; });
    out.pure = before === JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]);
    ['first_cup', 'hungry_host', 'hostess', 'heirs_quarrel', 'queen_child', 'daughters_part'].forEach(function (id) {
      out.contexts[id] = EK.ready('early_kings_' + id);
    });
    function draw(id) {
      const item = EK.draw(id);
      if (!item) { out.faults.push(id + ' did not come'); return; }
      const ev = FB.eventById(id), words = EK.words(item);
      // The saved event stays valid and names everybody.
      if (!FB.eventContextStillValid(s, ev, JSON.parse(JSON.stringify(item.ctx)))) out.faults.push(id + ' went stale');
      if (/[{}]|undefined|—/.test(words)) out.faults.push(id + ' ' + words);
      out.drawn[id] = true;
    }
    const people = { early_kings_food_rent:english, early_kings_treasury_keys:goth, early_kings_dukes_bargain:lombard };
    const later = ['early_kings_brother_letter', 'early_kings_widow_treasure'];
    ids.filter(function (id) { return later.indexOf(id) < 0; }).forEach(function (id) {
      EK.as(people[id] || frank);
      draw(id);
    });
    EK.as(frank);
    const brother = EK.brothers();
    out.brother = EK.ready(later[0]).some(function (ctx) { return ctx.realmId === brother; });
    later.forEach(draw);
    out.people = [EK.queen, EK.elder, EK.younger, EK.daughter, EK.small, EK.host, EK.moved];
    return out;
  }, EVENTS);
  const queen = result.people[0], elder = result.people[1], younger = result.people[2], daughter = result.people[3];
  const small = result.people[4], host = result.people[5];
  expect(result.people[6]).toBe(true);
  expect(result.pack).toEqual(EVENTS);
  // A Frankish king without brother kings gets all but five of them.
  expect(result.ready).toEqual(EVENTS.filter(function (id) {
    return !/food_rent|treasury_keys|dukes_bargain|brother_letter|widow_treasure/.test(id);
  }));
  expect(result.pure).toBe(true);
  expect(result.contexts.first_cup).toEqual([{ participants:{ queen:queen } }]);
  expect(result.contexts.hungry_host).toEqual([{ locationId:host }]);
  expect(result.contexts.hostess).toEqual([{ locationId:host }]);
  expect(result.contexts.heirs_quarrel).toContainEqual({ participants:{ elder:elder, younger:younger } });
  expect(result.contexts.queen_child).toEqual([{ participants:{ queen:queen, child:small } }]);
  expect(result.contexts.daughters_part).toEqual([{ participants:{ daughter:daughter } }]);
  expect(result.faults).toEqual([]);
  expect(Object.keys(result.drawn).sort()).toEqual(EVENTS.slice().sort());
  expect(result.brother).toBe(true);
});

test('choices change what they name, and an event ends when its people no longer fit', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {}, me = s.player.charId;
    function choose(id, index) {
      const ev = FB.eventById('early_kings_' + id);
      const ctx = FB.eventContextFor(s, ev, EK.ready(ev.id)[0]);
      return !!FB.resolveEventOption(s, ev, ev.options[index], ctx, {});
    }
    function standing(id) { return FB.standingOf(s, { kind:'character', id:id }); }
    function band() { const tally = FB.riseFollowers.tally(s); return [tally.count, tally.loyalty]; }
    let gold = s.player.gold, start = band();
    choose('slighted', 0);
    out.ring = [s.player.gold - gold, band()[0] - start[0], band()[1] - start[1]];
    start = band();
    choose('slighted', 2);
    out.gone = [band()[0] - start[0], band()[1] - start[1]];

    const support = [FB.countySupportBase(s, EK.host), FB.countySupportBase(s, s.player.provinceId)];
    choose('hungry_host', 2);
    out.support = [FB.countySupportBase(s, EK.host) - support[0], FB.countySupportBase(s, s.player.provinceId) - support[1]];

    const heirs = [standing(EK.elder), standing(EK.younger)];
    choose('heirs_quarrel', 1);
    out.heirs = [standing(EK.elder) > heirs[0], standing(EK.younger) < heirs[1]];
    const queen = standing(EK.queen);
    choose('queen_child', 2);
    out.queen = standing(EK.queen) < queen;

    // The county has food again, a single heir is named, the queen dies.
    function stale(id, change) {
      const ev = FB.eventById('early_kings_' + id), ctx = FB.eventContextFor(s, ev, EK.ready(ev.id)[0]);
      const valid = FB.eventContextStillValid(s, ev, ctx);
      change();
      return [valid, FB.eventContextStillValid(s, ev, ctx), EK.ready(ev.id).length];
    }
    out.fed = stale('hungry_host', function () { EK.price(1); });
    s.player.prestige = 5000;
    out.single = stale('heirs_quarrel', function () { FB.realmDivision.nameSingle(s, EK.elder); });
    out.dead = stale('first_cup', function () { FB.killChar(s, s.chars[EK.queen]); });
    out.same = s.player.charId === me;

    // Without warriors, a court on the road or a crown of his own, nothing comes.
    FB.courtTravel.move(s, null);
    delete s.player.riseFollowers;
    out.alone = FBDATA.events.filter(function (ev) { return ev.pack === 'early_kings' && EK.ready(ev.id).length; }).map(function (ev) { return ev.id; });
    s.chars[me].culture = FB.governmentPowers.rulerOf(s, 'sasanian_568').cultureId;
    out.persian = FBDATA.events.filter(function (ev) { return ev.pack === 'early_kings' && EK.ready(ev.id).length; }).map(function (ev) { return ev.id; });
    return out;
  });
  expect(result.ring).toEqual([-20, 0, 8]);
  expect(result.gone).toEqual([-1, -4]);
  expect(result.support).toEqual([-12, 0]);
  expect(result.heirs).toEqual([true, true]);
  expect(result.queen).toBe(true);
  expect(result.fed).toEqual([true, false, 0]);
  expect(result.single).toEqual([true, false, 0]);
  expect(result.dead).toEqual([true, false, 0]);
  expect(result.same).toBe(true);
  expect(result.alone).toEqual(['early_kings_daughters_part']);
  expect(result.persian).toEqual([]);
});

test('a JSON mod gives another people a warband and tells its own story about the heirs', async function ({ page }, testInfo) {
  await beginKing(page, testInfo, {
    name:'Reed kings example',
    governmentPowers:{
      reed_warband:{ power:'royal_warband', governments:['regnum'], cultures:['persian'], yearMin:500, yearMax:600, priority:7,
        numbers:{ base:30, perCounty:0, most:30, war:50, upkeep:0.1, table:5,
          gifts:{ feast:{ gold:1, men:2, loyalty:3, goodwill:1, days:30 }, treasure:{ gold:2, loyalty:9, goodwill:2, days:60 },
            weapon:{ goodwill:1, days:30 }, land:{ loyalty:5, goodwill:5, days:90 } },
          giftDays:120, insult:2, draw:{ goodwill:20, men:1, share:10, recover:1 }, rival:{ standing:10, men:5 },
          oath:60, disgrace:{ craven:50 } } }
    },
    eventPacks:{ reed_kings:{ eras:['late_antique'] } },
    events:[
      { id:'reed_heirs', pack:'reed_kings', title:'Two boats', text:'{elder} and {younger} want the same boat.', contextSelector:'royal_heirs',
        participants:[{ slot:'elder', source:'context', required:true }, { slot:'younger', source:'context', required:true }],
        trigger:{ minAge:16 }, options:[{ label:'Give it to {younger}.', desc:'{elder} walks home.',
          effects:{ standingCharacter:{ participant:'younger', amt:5 } } }] },
      { id:'reed_consort', pack:'reed_kings', title:'A quiet word', text:'{queen} has counted the boats.', contextSelector:'royal_consort',
        participants:[{ slot:'queen', source:'context', required:true }],
        trigger:{ minAge:16, followers:{ min:1, of:'king' } }, options:[{ label:'Count again.', desc:'Nothing changes.', effects:{} }] }
    ]
  });
  const result = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], heirs = EK.draw('reed_heirs'), out = {};
    out.heirs = heirs && [heirs.ctx.participants.elder === EK.elder, /Theudo/.test(EK.words(heirs)),
      FB.eventContextStillValid(s, FB.eventById('reed_heirs'), heirs.ctx)];
    me.culture = FB.governmentPowers.rulerOf(s, 'sasanian_568').cultureId;
    out.power = FB.governmentPowers.get(s, 'player', 'royal_warband').rowId;
    out.cap = FB.kingsWarband.terms(s, 'player').cap;
    out.consort = !!EK.draw('reed_consort');
    out.noHeirs = EK.ready('reed_heirs').length;
    out.screen = FB.ui.showKingdom();
    return out;
  });
  expect(result).toEqual({ heirs:[true, true, true], power:'reed_warband', cap:30, consort:true, noHeirs:0, screen:true });
  await expect(page.locator('[data-kingdom-part="sworn-men"]')).toContainText('10 of 30');
  await expect(page.locator('#kingdom-spoils')).toHaveCount(0);
});
