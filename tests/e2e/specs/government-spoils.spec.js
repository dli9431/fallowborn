'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_warband.js', 'js/government_powers.js', 'js/rise_followers.js', 'js/actions.js',
  'js/wars.js', 'js/world.js', 'js/items.js', 'js/treasury.js', 'js/story_agreements.js', 'js/day_phases.js',
  'js/mods.js', 'js/save.js', 'js/save_v4.js', 'js/ui_modals.js', 'js/ui_panels.js', 'data/government_powers.js',
  'data/political_institutions.js', 'data/starts_rulers_568.js', 'data/bookmark_568.js',
  'data/bookmark_476_italy.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules, useReviewStartRules } = require('../support/game/released-starts');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixture(name) {
  return JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-spoils-' + name + '.json'), 'utf8'));
}

/* Chilperic I of 568 is a sovereign Frankish king, so the bundled rows give him
   a warband and the choice over spoils. SP.begin() starts again from the same
   save. */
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
    const original = FB.save.serialize(), SP = window.SP = {};
    SP.begin = function () {
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      const s = FB.state, me = s.chars[s.player.charId];
      me.born = s.date.year - 45;
      s.eventQueue = [];
      s.player.gold = 5000;
      s.player.piety = 100;
      return s;
    };
    SP.band = function (count, loyalty) {
      delete FB.state.player.riseFollowers;
      FB.riseFollowers.apply(FB.state, { count:count, loyalty:loyalty - FBDATA.balance.followerStart });
    };
    // As a war does it: the money reaches the purse and is then reported.
    SP.win = function (amount) {
      FB.state.player.gold += amount;
      FB.warSpoils.gain(FB.state, amount);
    };
    // Exactly this many great men: no more vassals than the test makes.
    SP.vassals = function (count) {
      const s = FB.state;
      FB.playerVassals(s).forEach(function (rid) { s.realms[rid].liege = null; });
      FB.invalidateRealmCache();
      const out = [];
      s.player.provs.filter(function (pid) { return pid !== s.realms.player.capital; }).slice(0, count).forEach(function (pid, i) {
        const id = 'spoils_lord_' + i;
        FB.makeVassalRealm(s, { id:id, name:'Spoils Lord ' + i, liege:'player', capital:pid });
        s.holder[pid] = id;
        s.player.provs = s.player.provs.filter(function (own) { return own !== pid; });
        out.push(id);
      });
      FB.invalidateRealmCache();
      return out;
    };
    SP.standing = function (rid) { return FB.standingOf(FB.state, FB.political.realmReference(rid)); };
    SP.now = function () {
      const s = FB.state, tally = FB.riseFollowers.tally(s);
      return { gold:s.player.gold, piety:s.player.piety, loyalty:tally.loyalty,
        pot:FB.warSpoils.pot(s) && FB.warSpoils.pot(s).gold };
    };
    SP.told = function (key) {
      return FB.state.log.filter(function (entry) { return entry.msg && entry.msg.key === 'news.spoils.' + key; }).length;
    };
    SP.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
    // A war over a neighbor's county, with a treasury that can pay.
    SP.war = function () {
      const s = FB.state;
      let target = null;
      FB.realmTerritory(s, 'player').some(function (pid) {
        target = Object.keys(FB.world.adj[pid]).filter(function (near) {
          const rid = s.owner[near];
          return rid && rid !== 'player' && s.realms[rid] && s.realms[rid].alive && !s.realms[rid].liege;
        })[0] || null;
        return !!target;
      });
      const enemy = s.owner[target];
      for (const id in s.realms) s.realms[id].war = null;
      s.player.war = { enemy:enemy, target:target, wins:0, losses:0, seasons:4, strength:1, defending:false,
        casus:{ type:'fabricated' } };
      s.armies = [];
      s.truces = {};
      FB.warFooting(s);
      s.eventQueue = [];
      if (s.realms[enemy].treasury) {
        s.realms[enemy].treasury.gold = 1000;
        s.realms[enemy].treasury.militaryAccrued = 0;
      }
      return { enemy:enemy, target:target };
    };
  });
}

test('the bundled row is valid and bad mod numbers are refused', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (mods) {
    const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
    function refused(change) {
      const mod = JSON.parse(JSON.stringify(mods[0]));
      change(mod.governmentPowers.hill_shared_spoils.numbers);
      return FB.mods.validate(mod).length > 0;
    }
    return { faults:FB.governmentPowers.faults(FBDATA.governmentPowers),
      good:[FB.mods.validate(mods[0]), FB.mods.validate(mods[1])],
      row:FBDATA.governmentPowers.early_shared_spoils.power,
      accepted:[
        refused(function (n) { n.custom = 'to_nobody'; }), refused(function (n) { n.part = 0; }),
        refused(function (n) { n.part = 101; }), refused(function (n) { n.days = 361; }),
        refused(function (n) { n.warriors.gold = 0; }), refused(function (n) { n.great.gold = 0; }),
        refused(function (n) { delete n.religion.piety; }), refused(function (n) { delete n.anger; }),
        refused(function (n) { n.bonus = 5; })
      ].indexOf(false),
      review:FBDATA.techImpactReviews.features.sharing_the_spoils.mode,
      pure:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
  }, [fixture('hills'), fixture('hearth')]);
  expect(result).toEqual({ faults:[], good:[[], []], row:'shared_spoils', accepted:-1, review:'none', pure:true });
});

test('every way of sharing gives its own result and never more than was won', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const S = FB.warSpoils, out = {};
    ['to_warriors', 'to_great_men', 'to_religion', 'keep_all'].forEach(function (way) {
      const s = SP.begin(), lords = SP.vassals(2);
      SP.band(40, 50);
      SP.win(200);
      const standing = lords.map(SP.standing), before = SP.now();
      const quote = SP.quietly(function () { return S.quote(s, way); });
      const done = S.decide(s, way).ok;
      const after = SP.now();
      out[way] = {
        pure:quote.pure, done:done,
        quote:[quote.value.coin, quote.value.loyalty, quote.value.standing, quote.value.piety, quote.value.goodwill],
        given:before.gold - after.gold, piety:after.piety - before.piety, loyalty:after.loyalty,
        standing:lords.map(function (rid, i) { return SP.standing(rid) - standing[i]; }),
        goodwill:s.player.riseFollowers.gifts, pot:after.pot, again:S.decide(s, way).blocker
      };
    });
    // A small win gives a small result.
    let s = SP.begin();
    SP.vassals(2);
    SP.band(40, 50);
    SP.win(20);
    out.small = ['to_warriors', 'to_great_men', 'to_religion'].map(function (way) {
      const q = S.quote(s, way);
      return [q.coin, q.loyalty, q.standing, q.piety];
    });
    // Two gains wait together, and a spent purse limits what can be given.
    SP.win(30);
    out.together = S.pot(s).gold;
    s.player.gold = 7;
    out.spent = S.quote(s, 'to_religion').coin;
    s.player.gold = 0;
    out.empty = S.quote(s, 'to_religion').blocker;
    return out;
  });
  const none = { pure:true, done:true, pot:null, again:'You have no spoils to share.' };
  expect(result.to_warriors).toEqual(Object.assign({ quote:[100, 15, 0, 0, 8], given:100, piety:0, loyalty:65,
    standing:[0, 0], goodwill:8 }, none));
  expect(result.to_great_men).toEqual(Object.assign({ quote:[100, 0, 10, 0, 0], given:100, piety:0, loyalty:50,
    standing:[10, 10], goodwill:0 }, none));
  expect(result.to_religion).toEqual(Object.assign({ quote:[100, 0, 0, 20, 0], given:100, piety:20, loyalty:50,
    standing:[0, 0], goodwill:0 }, none));
  expect(result.keep_all).toEqual(Object.assign({ quote:[0, -8, 0, 0, 0], given:0, piety:0, loyalty:42,
    standing:[0, 0], goodwill:0 }, none));
  expect(result.small).toEqual([[10, 4, 0, 0], [10, 0, 3, 0], [10, 0, 0, 4]]);
  expect(result.together).toBe(50);
  expect(result.spent).toBe(7);
  expect(result.empty).toBe('Nothing is left of the spoils to give.');
});

test('gains wait, then the ruler’s custom decides at a season’s end', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const S = FB.warSpoils, out = {};
    let s = SP.begin();
    SP.vassals(0);
    delete s.player.riseFollowers;
    SP.win(200);
    out.blocked = [S.quote(s, 'to_warriors').blocker, S.quote(s, 'to_great_men').blocker];
    s.chars[s.player.charId].born = s.date.year - 10;
    out.child = S.quote(s, 'keep_all').blocker;

    s = SP.begin();
    SP.band(40, 50);
    out.custom = S.custom(s);
    SP.win(200);
    SP.win(40);
    out.told = SP.told('waiting');
    const saved = JSON.stringify(s.player.spoils);
    S.setCustom(s, 'to_religion');
    FB.save.restore(JSON.parse(FB.save.serialize()));
    s = FB.state;
    out.restored = [JSON.stringify(s.player.spoils) === saved, S.custom(s)];
    s.turn += 29;
    S.season(s);
    out.early = SP.now().pot;
    s.turn += 1;
    const before = SP.now();
    S.season(s);
    out.settled = [before.gold - SP.now().gold, SP.now().piety - before.piety, SP.now().pot, SP.told('religion')];

    S.setCustom(s, 'keep_all');
    SP.win(100);
    s.turn += 30;
    S.season(s);
    out.kept = [SP.now().loyalty, SP.now().pot, SP.told('kept_angry')];

    // A custom that nobody can receive keeps the money, which angers warriors.
    SP.vassals(0);
    S.setCustom(s, 'to_great_men');
    SP.win(100);
    s.turn += 30;
    const purse = s.player.gold;
    S.season(s);
    out.nobody = [purse - s.player.gold, SP.now().loyalty, SP.told('kept_angry')];

    // The real season step reaches the custom too.
    S.setCustom(s, 'to_religion');
    SP.win(100);
    s.turn += 30;
    const piety = s.player.piety;
    FB.dayPhases.list().filter(function (phase) { return phase.id === 'play.retainers'; })[0].run(s, s.player);
    out.phase = [s.player.piety - piety, SP.now().pot];
    return out;
  });
  expect(result.blocked).toEqual(['No warriors serve at your court.', 'No great man holds land under you.']);
  expect(result.child).toBe('You must be at least 16 years old.');
  expect(result.custom).toBe('to_warriors');
  expect(result.told).toBe(1);
  expect(result.restored).toEqual([true, 'to_religion']);
  expect(result.early).toBe(240);
  expect(result.settled).toEqual([120, 20, null, 1]);
  expect(result.kept).toEqual([42, null, 1]);
  expect(result.nobody).toEqual([0, 34, 2]);
  expect(result.phase).toEqual([20, null]);
});

test('tribute, peace payments and battlefield things really reach the spoils', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const S = FB.warSpoils, out = {};
    let s = SP.begin();
    SP.war();
    let purse = s.player.gold;
    FB.fns.war_accept_tribute(s);
    out.tribute = [s.player.gold - purse, S.pot(s) && S.pot(s).gold];

    s = SP.begin();
    const war = SP.war();
    const options = FB.warPeaceOptions;
    FB.warPeaceOptions = function () {
      return { enemy:war.enemy, demand:{ ready:true, chance:1, kind:'tribute', gold:20, prestige:0 } };
    };
    purse = s.player.gold;
    try { FB.proposeWarPeace(s, FB.realmWars(s, 'player')[0].id, 'demand'); }
    finally { FB.warPeaceOptions = options; }
    out.demand = [s.player.gold - purse, S.pot(s) && S.pot(s).gold];

    // The prize has changed hands: the siege ends with a payment instead.
    s = SP.begin();
    SP.war();
    const other = Object.keys(s.owner).filter(function (pid) {
      return s.owner[pid] === 'player' && !(FB.fortAt(s, pid) || {}).level;
    })[0];
    s.player.war.target = other;
    FB.realmWars(s, 'player')[0].target = other;
    purse = s.player.gold;
    FB.warCapture(s);
    out.prize = [s.player.gold - purse, S.pot(s) && S.pot(s).gold];

    // A won battle may leave a thing on the field. The custom never gives it.
    s = SP.begin();
    SP.war();
    SP.band(40, 50);
    const chance = FB.chance, items = s.player.items.length;
    FB.chance = function () { return true; };
    try { FB.fns.war_win(s); }
    finally { FB.chance = chance; }
    const pot = S.pot(s), thing = pot && pot.items[0];
    out.found = [pot && pot.gold, pot && pot.items.length, s.player.items.length - items];
    const kept = JSON.stringify(s.player.spoils), loyalty = SP.now().loyalty;
    s.turn += 30;
    S.season(s);
    out.custom = [s.player.items.indexOf(thing) >= 0, SP.now().pot, SP.now().loyalty - loyalty];

    s.player.spoils = JSON.parse(kept);
    const worth = FB.giftOpinion(FB.resolveItemReadOnly(s, thing));
    const quote = S.quote(s, 'to_warriors');
    out.worth = quote.loyalty === Math.min(worth, 100 - SP.now().loyalty);
    out.given = [S.decide(s, 'to_warriors').ok, s.player.items.indexOf(thing) >= 0, SP.told('thing')];
    return out;
  });
  expect(result.tribute[0]).toBeGreaterThan(0);
  expect(result.tribute[1]).toBe(result.tribute[0]);
  expect(result.demand).toEqual([20, 20]);
  expect(result.prize).toEqual([25, 25]);
  expect(result.found).toEqual([0, 1, 1]);
  expect(result.custom).toEqual([true, null, 0]);
  expect(result.worth).toBe(true);
  expect(result.given).toEqual([true, false, 1]);
});

test('a ruler without the custom gets gains as before', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const S = FB.warSpoils, out = {};
    let s = SP.begin();
    SP.war();
    // The bundled row ends with the year 1000.
    s.date.year = 1001;
    let purse = s.player.gold;
    FB.fns.war_accept_tribute(s);
    out.later = [S.terms(s), s.player.gold > purse, s.player.spoils === undefined, SP.told('waiting'),
      S.quote(s, 'keep_all').blocker, S.setCustom(s, 'keep_all'), s.player.spoilsCustom === undefined,
      FB.ui.showSpoils()];

    // A ruler under a lord does not share either.
    s = SP.begin();
    const enemy = SP.war().enemy;
    s.player.liege = enemy;
    SP.win(100);
    out.vassal = [S.terms(s), s.player.spoils === undefined, s.player.gold];

    // Gains still waiting when the custom is lost simply stay in the purse.
    s = SP.begin();
    SP.band(40, 50);
    SP.win(100);
    s.date.year = 1001;
    purse = s.player.gold;
    S.season(s);
    out.lost = [s.player.spoils === undefined, s.player.gold - purse, SP.now().loyalty];
    return out;
  });
  expect(result.later).toEqual([null, true, true, 0, 'Your rule has no custom of sharing spoils.', false, true, false]);
  expect(result.vassal).toEqual([null, true, 5100]);
  expect(result.lost).toEqual([true, 0, 50]);
});

test('two JSON mods change who shares, what the custom is and what a share does', async function ({ page }, testInfo) {
  await beginKing(page, testInfo, [fixture('hearth'), fixture('hills')]);
  const result = await page.evaluate(function () {
    const S = FB.warSpoils, out = {};
    let s = SP.begin();
    SP.band(40, 50);
    SP.win(200);
    const hearth = S.quote(s, 'to_religion'), warriors = S.quote(s, 'to_warriors');
    out.hearth = [S.custom(s), hearth.coin, hearth.piety, warriors.loyalty, warriors.goodwill];

    s.chars[s.player.charId].culture = 'german';
    SP.band(40, 50);
    const hills = S.quote(s, 'to_religion');
    out.hills = [S.custom(s), hills.coin, hills.piety, S.quote(s, 'keep_all').loyalty];
    return out;
  });
  expect(result.hearth).toEqual(['to_religion', 200, 20, 10, 20]);
  expect(result.hills).toEqual(['keep_all', 50, 5, -15]);
});

test('the king shares spoils and changes the custom from reviewed screens', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  await page.evaluate(function () {
    SP.begin();
    SP.vassals(0);
    SP.band(40, 50);
    SP.win(200);
    FB.ui.showRankDetails();
  });
  await page.locator('#rank-spoils').click();
  const sheet = page.locator('[data-spoils-sheet]');
  await expect(sheet.locator('[data-spoils]')).toContainText('Share with your warriors');
  const great = sheet.locator('[data-division-decision="to_great_men"]');
  await expect(great).toBeDisabled();
  await expect(great).toContainText('No great man holds land under you.');
  await expect(sheet.locator('[data-division-decision="custom-to_warriors"]')).toBeDisabled();
  const warriors = sheet.locator('[data-division-decision="to_warriors"]');
  await expect(warriors).toContainText('Warrior loyalty +15');
  await warriors.click();
  await expect(page.locator('#gm-body')).toContainText('Gold you give');
  await page.evaluate(function () { FB.ui.backModal(); });
  await expect(warriors).toBeFocused();
  expect(await page.evaluate(function () { return SP.now().pot; })).toBe(200);
  await warriors.click();
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(sheet).toContainText('You have no spoils to share.');
  expect(await page.evaluate(function () { return [SP.now().gold, SP.now().loyalty, SP.now().pot]; })).toEqual([5100, 65, null]);

  await sheet.locator('[data-division-decision="custom-keep_all"]').click();
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(sheet.locator('[data-division-decision="custom-keep_all"]')).toBeDisabled();
  expect(await page.evaluate(function () { return FB.warSpoils.custom(FB.state); })).toBe('keep_all');

  // From the warband, and back to the same place.
  await page.evaluate(function () {
    FB.ui.closeModal();
    FB.ui.showWarband();
  });
  await page.locator('#warband-spoils').click();
  await expect(sheet).toBeVisible();
  await page.evaluate(function () { FB.ui.backModal(); });
  await expect(page.locator('#warband-spoils')).toBeFocused();

  // The report of a won raid offers the choice while spoils wait.
  await page.evaluate(function () {
    FB.ui.closeModal();
    SP.win(60);
    const s = FB.state;
    FB.ui.showRaidResolution({ success:true, targetPid:s.realms.player.capital, gold:60, prestige:0, goods:{}, captives:0,
      popLoss:0, casualties:0, ruinedBuildings:[] });
  });
  await page.locator('#gm-raid-spoils').click();
  await expect(sheet.locator('[data-spoils]')).toContainText('Gold won');
});

test('an agreed tribute that reaches the ruler’s purse joins the spoils', async function ({ page }, testInfo) {
  await useReviewStartRules(page);
  await openGame(page, testInfo);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill('ITALYFOLLOWUP-476-odoacer_476-pavia-m-Odoacer');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  const result = await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, id = 'sicilian_tribute_476', story = FB.stories.get(id), record = s.stories[id];
    FBDATA.governmentPowers = Object.assign({}, FBDATA.governmentPowers, { spoils_test_row:{ power:'shared_spoils',
      realms:['player'], numbers:JSON.parse(JSON.stringify(FBDATA.governmentPowers.early_shared_spoils.numbers)) } });
    FB.governmentPowers.invalidate();
    FB.transferProvince(s, 'ravenna', 'player');
    s.turn = 270;
    s.player.gold = 100;
    story.day(s, record);
    const accepted = FB.stories.apply(s, id, 'approve', FB.stories.quote(s, id, 'approve'));
    // Money the ruler pays is not spoils.
    const paid = [accepted, !!FB.warSpoils.terms(s), s.player.gold, s.player.spoils === undefined];
    // The same installment, this time arriving in the ruler's purse.
    const transfer = FB.treasuryTransfer;
    FB.treasuryTransfer = function (state, payer, recipient, amount) {
      if (payer !== 'player') return transfer.apply(FB, arguments);
      state.player.gold += amount;
      return true;
    };
    s.turn = 630;
    try { story.day(s, record); }
    finally { FB.treasuryTransfer = transfer; }
    return { paid:paid, received:[s.player.gold, s.player.spoils && s.player.spoils.gold] };
  });
  expect(result.paid).toEqual([true, true, 80, true]);
  expect(result.received).toEqual([100, 20]);
});
