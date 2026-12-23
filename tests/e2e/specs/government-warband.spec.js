'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_warband.js', 'js/rise_followers.js', 'js/government_powers.js', 'js/government_division.js',
  'js/governments.js', 'js/justice.js', 'js/wars.js', 'js/world.js', 'js/model.js', 'js/main.js', 'js/armies.js',
  'js/economy.js', 'js/day_phases.js', 'js/items.js', 'js/lordships.js', 'js/authority.js', 'js/mods.js', 'js/save.js',
  'data/story_ruler_agendas_568.js',
  'js/save_v4.js', 'js/ui_modals.js', 'js/ui_panels.js', 'data/actions.js', 'data/government_powers.js',
  'data/political_institutions.js', 'data/starts_rulers_568.js', 'data/bookmark_568.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixture(name) {
  return JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-' + name + '.json'), 'utf8'));
}

/* Chilperic I rules 18 counties of 568, so the bundled row lets him keep
   10 + 4 * 18 = 82 warriors. He leads with skill 6, which neither raises nor
   lowers loyalty. WB.begin() starts again from the same save. */
async function beginKing(page, testInfo) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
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
    const original = FB.save.serialize(), WB = window.WB = { original:original };
    WB.skill = function (c, value) {
      ['mar', 'dip'].forEach(function (key) { c.skills[key] = (c.skills[key] || 0) + value - FB.skillOf(c, key); });
    };
    WB.begin = function () {
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      const s = FB.state, me = s.chars[s.player.charId];
      me.born = s.date.year - 45;
      s.eventQueue = [];
      s.player.gold = 5000;
      WB.skill(me, 6);
      return s;
    };
    WB.band = function (count, loyalty, gifts) {
      delete FB.state.player.riseFollowers;
      FB.riseFollowers.apply(FB.state, { count:count, loyalty:loyalty - FBDATA.balance.followerStart, gifts:gifts || 0 });
    };
    WB.now = function () {
      const tally = FB.riseFollowers.tally(FB.state);
      return [tally.count, tally.loyalty];
    };
    // The real season step, without passing the days before it.
    WB.season = function () {
      const s = FB.state;
      FB.dayPhases.list().filter(function (phase) { return phase.id === 'play.retainers'; })[0].run(s, s.player);
      return WB.now();
    };
    WB.told = function (key) {
      return FB.state.log.filter(function (entry) { return entry.msg && entry.msg.key === 'news.followers.' + key; }).length;
    };
    WB.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
    WB.child = function (name, age, standing) {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = FB.makeCharacter(s, { name:name, sex:'m', culture:me.culture, religion:me.religion, born:s.date.year - age,
        dyn:me.dyn, station:4, fatherId:me.id, traitsN:0 });
      me.childrenIds.push(c.id);
      c.health = 8;
      c.opinion = standing === undefined ? 80 : standing;
      FB.touchFamily();
      WB.skill(c, 6);
      return c;
    };
    // The kings across the border who keep a warband too.
    WB.neighbors = function () {
      const s = FB.state, found = {};
      FB.realmTerritory(s, 'player').forEach(function (pid) {
        Object.keys(FB.world.adj[pid]).forEach(function (near) { found[s.owner[near]] = true; });
      });
      return Object.keys(found).filter(function (rid) { return rid !== 'player' && s.realms[rid] && FB.kingsWarband.terms(s, rid); });
    };
    WB.enrich = function (rid) {
      FB.realmTerritory(FB.state, rid).forEach(function (pid) { FB.state.dev[pid] = 40; });
      FB.invalidateRealmCache();
    };
    WB.moved = function () {
      const out = {};
      Object.keys(FB.state.realms).forEach(function (rid) {
        if (FB.state.realms[rid].warband) out[rid] = FB.kingsWarband.change(FB.state, rid);
      });
      return out;
    };
  });
}

test('the bundled row is valid and bad mod numbers are refused', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (good) {
    const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
    function refused(change) {
      const mod = JSON.parse(JSON.stringify(good));
      change(mod.governmentPowers.hill_warband.numbers);
      return FB.mods.validate(mod).length > 0;
    }
    return { faults:FB.governmentPowers.faults(FBDATA.governmentPowers), good:FB.mods.validate(good),
      row:FBDATA.governmentPowers.early_royal_warband.power,
      accepted:[
        refused(function (n) { n.base = 0; }), refused(function (n) { n.most = 201; }),
        refused(function (n) { n.war = 101; }), refused(function (n) { delete n.gifts.feast.men; }),
        refused(function (n) { n.gifts.song = { goodwill:1, days:1 }; }), refused(function (n) { n.gifts.weapon.loyalty = 5; }),
        refused(function (n) { n.disgrace = { no_such_trait:5 }; }), refused(function (n) { n.rival.men = 0; }),
        refused(function (n) { n.draw.recover = 0; }), refused(function (n) { delete n.oath; })
      ].indexOf(false),
      review:FBDATA.techImpactReviews.features.royal_warbands.mode,
      pure:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
  }, fixture('warband-hills'));
  expect(result).toEqual({ faults:[], good:[], row:'royal_warband', accepted:-1, review:'none', pure:true });
});

test('two mod rows give other rulers a warband, and warriors who moved change the host a realm raises',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('division-hills'), fixture('warband-hills'), fixture('warband-hearth')]);
    await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        FB.activateBookmark('hill_heirs_world', null, function (error) { if (error) reject(error); else resolve(); });
      });
    });
    const result = await page.evaluate(function () {
      FB.game.pending = { seed:'HILL-WARBAND' };
      if (FB.game.startObserve() === false) throw new Error(JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
      FB.game.setPaused(true);
      const s = FB.state, W = FB.kingsWarband, out = {}, small = s.realms.hill_small;
      function terms(rid) { const row = W.terms(s, rid); return row && [row.cap, row.war, row.upkeep]; }
      out.terms = ['hill_crown', 'hill_small', 'hill_outer', 'player', 'nowhere'].map(terms);
      const base = FB.aiBaseHost(s, 'hill_small');
      function host(row) { small.warband = row; return FB.aiBaseHost(s, 'hill_small') - base; }
      out.host = [host({ men:-5, turn:s.turn, fade:2 }), host({ men:7, turn:s.turn, fade:2 }),
        host({ men:-5, turn:s.turn - 90, fade:2 }), host({ men:-5, turn:s.turn - 270, fade:2 }),
        host('many'), host({ men:3 })];
      delete small.warband;
      small.liege = 'hill_crown';
      FB.invalidateRealmCache();
      out.vassal = terms('hill_small');
      s.date.year = 1151;
      out.later = terms('hill_outer');
      return out;
    });
    expect(result).toEqual({ terms:[[22, 11, 0.5], [8, 4, 0.5], [12, 12, 0], null, null],
      host:[-5, 7, -3, 0, 0, 0], vassal:null, later:[6, 3, 0.5] });
  });

test('a king wins warriors with feasts, treasure, weapons and land, and an older save has none yet',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {}, W = FB.kingsWarband, F = FB.riseFollowers;
      let s = WB.begin(), p = s.player;
      out.old = [/riseFollowers|"warband"/.test(WB.original), F.terms(s).cap, WB.season(), 'riseFollowers' in p];
      // Household Deeds and events are priced for a household, so a king has the sheet instead.
      out.deeds = ['feast_followers', 'gift_followers', 'host_followers_kin'].map(function (id) { return FB.instantStatus(s, id).shown; });
      out.meets = [F.meets(s, { min:0 }), F.meets(s, { min:0, of:'king' }), F.meets(s, { min:0, of:'any' })];
      out.early = ['treasure', 'weapon', 'land'].map(function (gift) { return W.quote(s, gift).ok; });
      W.items(s);
      function give(gift, id) {
        const q = WB.quietly(function () { return W.quote(s, gift, id); }), gold = p.gold;
        const done = W.give(s, gift, id);
        return [q.pure, done.ok, gold - p.gold, q.value.gold, WB.now(), p.riseFollowers.gifts, W.quote(s, gift, id).ok];
      }
      out.feast = give('feast');
      out.focus = FB.focusStatus(s, 'lead_followers').shown;
      out.treasure = give('treasure');
      const plainId = Object.keys(FBDATA.items).filter(function (id) { return !FBDATA.items[id].artifact; })[0];
      const ref = FB.grantItem(s, plainId), worth = FB.giftOpinion(FB.resolveItem(s, ref));
      const sacredId = Object.keys(FBDATA.items).filter(function (id) { return (FBDATA.items[id].artifact || {}).sacred; })[0];
      const sacred = sacredId && FB.grantItem(s, sacredId);
      const offered = W.items(s).map(function (row) { return row.id; });
      out.offered = [offered.indexOf(ref) >= 0, !!sacred && offered.indexOf(sacred) >= 0];
      out.refused = [W.give(s, 'weapon').ok, W.give(s, 'weapon', 'nothing').ok];
      const weapon = give('weapon', ref);
      out.weapon = [weapon[1], weapon[2], weapon[4][1] - 75 === worth, FB.itemList(s).indexOf(ref)];
      const sites = W.sites(s), site = sites[0], loyalty = WB.now()[1];
      out.sites = sites.length > 0;
      const land = give('land', site.id), holder = FB.settlementHolder(s, site.provinceId, site.settlement);
      out.land = [land[1], land[2], WB.now()[0], WB.now()[1] - loyalty === Math.min(12, 100 - loyalty),
        holder.kind, s.chars[holder.id].homeProvinceId === site.provinceId,
        W.sites(s).some(function (row) { return row.id === site.id; })];
      // The price follows the number of warriors, and the limit holds.
      WB.band(81, 50);
      p.cooldowns = {};
      out.large = give('feast');
      p.cooldowns = {};
      p.gold = 3;
      out.poor = [W.give(s, 'feast').ok, p.gold];
      p.gold = 100;
      s.chars[p.charId].born = s.date.year - 12;
      out.child = W.quote(s, 'feast').ok;

      // A record saved before kings kept warbands goes on.
      s = WB.begin();
      s.player.riseFollowers = { count:9, loyalty:60, gifts:0, faith:s.chars[s.player.charId].religion, court:{ realm:'player', faith:null } };
      FB.save.restore(JSON.parse(FB.save.serialize()));
      FB.game.setPaused(true);
      out.record = [WB.season(), FB.state.player.riseFollowers.gifted === FB.state.turn];
      return out;
    });
    expect(result.old).toEqual([false, 82, [0, 0], false]);
    expect(result.deeds).toEqual([false, false, false]);
    expect(result.meets).toEqual([false, true, true]);
    expect(result.early).toEqual([false, false, false]);
    expect(result.feast).toEqual([true, true, 10, 10, [4, 60], 3, false]);
    expect(result.focus).toBe(true);
    expect(result.treasure).toEqual([true, true, 20, 20, [4, 75], 13, false]);
    expect(result.offered).toEqual([true, false]);
    expect(result.refused).toEqual([false, false]);
    expect(result.weapon).toEqual([true, 0, true, -1]);
    expect(result.sites).toBe(true);
    expect(result.land).toEqual([true, 0, 3, true, 'character', true, false]);
    expect(result.large).toEqual([true, true, 41, 41, [82, 60], 3, false]);
    expect(result.poor).toEqual([false, 3]);
    expect(result.child).toBe(false);
    expect(result.record).toEqual([[9, 58], true]);
  });

test('a generous king draws men from weaker neighbors within limits, and men leave a poor king for a stronger one',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {}, W = FB.kingsWarband;
      let s = WB.begin();
      WB.band(10, 60);
      out.plain = [WB.season(), Object.keys(WB.moved()).length];
      const hosts = {};
      WB.neighbors().forEach(function (rid) { hosts[rid] = FB.aiBaseHost(s, rid); });
      WB.band(10, 60, 20);
      out.drawn = [WB.season(), WB.told('drawn')];
      let moved = WB.moved();
      const from = Object.keys(moved)[0];
      out.from = [Object.keys(moved).length, moved[from], FB.aiBaseHost(s, from) - hosts[from],
        FB.realmStrength(s, from) < FB.realmStrength(s, 'player')];
      // Season after season, nobody loses more than a quarter of what they can keep.
      for (let i = 0; i < 40; i++) {
        s.player.riseFollowers.gifts = 20;
        s.player.riseFollowers.loyalty = 60;
        WB.season();
      }
      moved = WB.moved();
      const taken = Object.keys(moved).reduce(function (sum, rid) { return sum - moved[rid]; }, 0);
      out.most = [Object.keys(moved).every(function (rid) { return -moved[rid] <= Math.floor(W.terms(s, rid).cap / 4); }),
        WB.now()[0] === 10 + taken, WB.now()[0] <= 82];
      out.before = moved[from];
      FB.save.restore(JSON.parse(FB.save.serialize()));
      FB.game.setPaused(true);
      s = FB.state;
      out.saved = JSON.stringify(WB.moved()) === JSON.stringify(moved);
      s.turn += 180;
      out.recovered = W.change(s, from) - out.before;

      s = WB.begin();
      WB.band(82, 60, 20);
      out.full = [WB.season()[0], Object.keys(WB.moved()).length];
      s = WB.begin();
      WB.neighbors().forEach(WB.enrich);
      WB.band(10, 60, 20);
      out.weak = [WB.season()[0], Object.keys(WB.moved()).length];

      // Two men leave. No declared son (HF04) dislikes the king, so the
      // strongest king across the border takes them in.
      FB.childrenOf(s, s.chars[s.player.charId]).forEach(function (c) { c.opinion = 80; });
      WB.band(10, 20);
      out.left = WB.season();
      moved = WB.moved();
      const to = Object.keys(moved)[0];
      out.to = [Object.keys(moved).length, moved[to], WB.told('joined_other'), WB.neighbors().every(function (rid) {
        return FB.realmStrength(s, rid) <= FB.realmStrength(s, to);
      })];

      // As the campaign opens, men who leave back the grown declared son instead.
      s = WB.begin();
      WB.band(10, 20);
      WB.season();
      out.kin = [W.rival(s).charId, W.rival(s).count, WB.told('back_rival'), WB.told('joined_other')];

      // A year without a gift is an insult. A gift ends it.
      s = WB.begin();
      WB.band(10, 60);
      s.player.riseFollowers.gifted = s.turn - 360;
      out.insult = [FB.riseFollowers.seasonChange(s, true), WB.season(), WB.told('slighted')];
      W.give(s, 'treasure');
      out.mended = [FB.riseFollowers.seasonChange(s, true), WB.now()];
      return out;
    });
    expect(result.plain).toEqual([[10, 58], 0]);
    expect(result.drawn).toEqual([[12, 58], 1]);
    expect(result.from).toEqual([1, -2, -2, true]);
    expect(result.most).toEqual([true, true, true]);
    expect(result.saved).toBe(true);
    expect(result.recovered).toBe(2);
    expect(result.full).toEqual([82, 0]);
    expect(result.weak).toEqual([10, 0]);
    expect(result.left).toEqual([8, 18]);
    expect(result.to).toEqual([1, 2, 1, true]);
    expect(result.kin).toEqual(['ro_neustria_568_authored_theudebert', 2, 1, 0]);
    expect(result.insult).toEqual([-10, [10, 50], 1]);
    expect(result.mended).toEqual([-2, [10, 65]]);
  });

test('men who leave back a relative who dislikes the king, and rise with them; warriors fight and fall in the host',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {}, W = FB.kingsWarband;
      let s = WB.begin(), rival = WB.child('Merovin', 24, -50);
      WB.child('Theudo', 26, 80);
      WB.child('Samson', 4, -90);
      WB.band(10, 20);
      out.few = [WB.season(), W.rival(s).charId === rival.id, W.rival(s).count, WB.told('back_rival'), FB.isRealmAtWar(s, 'player')];
      s.player.riseFollowers.loyalty = 60;
      out.back = [WB.season()[0], W.rival(s).count, WB.season()[0], W.rival(s)];
      // A dead rival has no men.
      WB.band(10, 20);
      WB.season();
      rival.dead = true;
      FB.touchFamily();
      s.player.riseFollowers.loyalty = 60;
      out.dead = [WB.season()[0], W.rival(s)];

      s = WB.begin();
      rival = WB.child('Merovin', 24, -50);
      const land = s.player.provs.length, capital = s.realms.player.capital;
      WB.band(20, 10);
      s.player.gold = 0;
      out.left = WB.season();
      const rid = FB.realmIdForRulerCharacter(s, rival.id), realm = s.realms[rid], war = FB.ordinaryWarBetween(s, rid, 'player');
      out.rises = [!!realm, realm.liege || null, s.owner[realm.capital] === rid, realm.capital !== capital,
        land - s.player.provs.length, !!war, WB.told('rival_rises'), W.rival(s), realm.warband.men];
      const host = FB.aiBaseHost(s, rid), kept = realm.warband;
      delete realm.warband;
      out.host = host - FB.aiBaseHost(s, rid);
      realm.warband = kept;
      FB.ui.closeModal();

      // The warriors are household men of the host and share its losses.
      WB.band(20, 60);
      out.men = [FB.riseFollowers.warMen(s), FB.playerCompositionBreakdown(s).entries.filter(function (row) {
        return row.kind === 'followers' && !!FBDATA.unitClasses[row.unit];
      }).map(function (row) { return row.amount; })];
      FB.withOrdinaryWar(s, war.id, function () {
        FB.recordPlayerBattle(s, { outcome:'loss', playerBefore:100, playerAfter:50 });
      });
      out.battle = [WB.now(), WB.told('fallen')];
      return out;
    });
    expect(result.few).toEqual([[8, 18], true, 2, 1, false]);
    expect(result.back).toEqual([9, 1, 10, null]);
    expect(result.dead).toEqual([8, null]);
    expect(result.left).toEqual([10, 0]);
    expect(result.rises).toEqual([true, null, true, true, 1, true, 1, null, 10]);
    expect(result.host).toBe(10);
    expect(result.men).toEqual([20, [20]]);
    expect(result.battle).toEqual([[10, 52], 1]);
  });

test('a new king must win the warriors again, and a child or a disgraced heir keeps fewer', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const W = FB.kingsWarband;
    function pass(age, trait, backed) {
      const s = WB.begin(), p = s.player, heir = WB.child('Theudo', age);
      if (trait) { heir.traits.push(trait); WB.skill(heir, 6); }
      WB.band(40, 80);
      if (backed) p.riseFollowers.rival = { charId:heir.id, count:backed };
      W.give(s, 'feast');
      WB.band(40, 80);
      if (backed) p.riseFollowers.rival = { charId:heir.id, count:backed };
      FB.game.die('A fever.');
      const seen = WB.quietly(function () { return FB.riseFollowers.outlook(s, heir); });
      FB.ui.closeModal();
      const done = FB.game.succeedTo(heir.id), lost = p.riseFollowers.lost;
      return { done:done, pure:seen.pure, share:seen.value.share, disgrace:seen.value.disgrace, now:WB.now(),
        lost:lost ? lost.count : 0, rival:W.rival(s), feast:age < 16 || W.quote(s, 'feast').ok };
    }
    return { able:pass(30), child:pass(8), disgraced:pass(30, 'kinslayer'), backed:pass(30, null, 6) };
  });
  const able = { done:true, pure:true, share:55, disgrace:0, now:[22, 40], lost:0, rival:null, feast:true };
  expect(result.able).toEqual(able);
  // A young king may ask them again when grown, as any young heir may.
  expect(result.child).toEqual(Object.assign({}, able, { share:25, now:[10, 40], lost:30 }));
  expect(result.disgraced).toEqual(Object.assign({}, able, { share:25, disgrace:-30, now:[10, 40] }));
  // Men who backed this heir against the old king come home.
  expect(result.backed).toEqual(Object.assign({}, able, { now:[28, 40] }));
});

test('the warband sheet shows costs and results, lists gifts and comes back to the same card', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const heir = await page.evaluate(function () {
    const s = WB.begin(), c = WB.child('Theudo', 30);
    c.traits.push('kinslayer');
    FB.grantItem(s, Object.keys(FBDATA.items).filter(function (id) { return !FBDATA.items[id].artifact; })[0]);
    FB.ui.showTab('network', { history:false });
    FB.ui.refresh();
    return c.id;
  });
  await expect(page.locator('#network-warband')).toHaveCount(1);
  await expect(page.locator('.network-household-summary')).toContainText('0 of 82');
  await page.evaluate(function () { FB.ui.showRankDetails(); });
  await page.locator('#rank-warband').click();
  const facts = page.locator('[data-warband]');
  await expect(facts).toContainText('0 of 82');
  await expect(page.locator('[data-warband-sheet] > .hint')).toHaveText('Below 25 loyalty, warriors leave you.');
  await expect(page.locator('#gm-title-details')).toBeHidden();
  await expect(page.locator('#gm-title-details')).toContainText('A lost battle costs 8 loyalty.');
  await expect(page.locator('[data-division-decision="treasure"]')).toBeDisabled();
  await expect(page.locator('[data-division-decision="treasure"]')).toContainText('Warriors needed at court: 1. You have 0.');
  const feast = page.locator('[data-division-decision="feast"]');
  await expect(feast).toContainText('Loyalty +10 · Warriors +4');
  await feast.click();
  await expect(page.locator('#gm-body')).toContainText('In 90 days');
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(facts).toContainText('4 of 82');
  await expect(facts).toContainText('60 of 100');
  await expect(feast).toContainText('Ready in 90 days.');

  await page.locator('#warband-weapon').click();
  await expect(page.locator('[data-division-decision="weapon-0"]')).toBeEnabled();
  await page.evaluate(function () { FB.ui.backModal(); });
  await expect(page.locator('#warband-weapon')).toBeFocused();

  await page.evaluate(function (heirId) {
    FB.ui.closeModal();
    FB.state.player.riseFollowers.rival = { charId:heirId, count:2 };
    FB.ui.showWarband();
  }, heir);
  await expect(page.locator('[data-warband-rival]')).toContainText('2 of 8');
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showHeirPick(); });
  await expect(page.locator('[data-namedheir="' + heir + '"]')).toContainText('disgrace −30');
});
