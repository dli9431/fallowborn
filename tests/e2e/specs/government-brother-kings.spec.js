'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_division.js', 'js/government_powers.js', 'js/wars.js', 'js/actions.js',
  'js/world.js', 'js/main.js', 'js/royal_settlements.js', 'js/treasury.js', 'js/agency.js', 'js/mods.js',
  'js/save.js', 'js/save_v4.js', 'js/ui_modals.js', 'js/ui_panels.js',
  'data/story_ruler_agendas_568.js',
  'data/government_powers.js', 'data/political_institutions.js', 'data/starts_rulers_568.js', 'data/bookmark_568.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixture(name) {
  return JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-' + name + '.json'), 'utf8'));
}

async function installHelpers(page) {
  await page.evaluate(function () {
    window.kingsTest = {
      // Counties that are lost, held twice or held outside their sovereign.
      ledger:function () {
        const s = FB.state, faults = [];
        FB.invalidateRealmCache();
        Object.keys(s.owner).forEach(function (pid) {
          const owner = s.owner[pid], holder = s.holder[pid] || owner;
          if (!owner) return;
          if (!s.realms[owner] || !s.realms[owner].alive || s.realms[owner].liege) faults.push([pid, 'owner', owner]);
          if (!s.realms[holder] || !s.realms[holder].alive || FB.topRealm(s, holder) !== owner) faults.push([pid, 'holder', holder]);
          if ((holder === 'player') !== ((s.player.provs || []).indexOf(pid) >= 0)) faults.push([pid, 'provs', holder]);
        });
        return faults;
      },
      land:function (rid) { return FB.realmTerritory(FB.state, rid).slice().sort(); },
      die:function (rid) { FB.killChar(FB.state, FB.realmRulerCharacter(FB.state, rid)); },
      made:function (rid) {
        return Object.keys(FB.state.realms).filter(function (id) { return id.indexOf('heirs_' + rid + '_') === 0; });
      },
      pure:function (run) {
        const s = FB.state, before = JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]);
        const value = run();
        return { value:value, pure:JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]) === before };
      },
      endTruce:function (a, b) { delete FB.state.truces[JSON.stringify([a, b].sort())]; },
      // Every county of on that by may claim, in one connected piece from the border.
      claimed:function (by, on) {
        const s = FB.state, open = {}, causes = [], queue = [];
        FB.claimPackageCandidates(s, by, on).forEach(function (row) {
          const right = row.justifications.filter(function (one) { return one.basis === 'share_claim'; })[0];
          if (right) open[row.target] = Object.assign({ enemy:on }, right);
        });
        const first = Object.keys(open).sort().filter(function (pid) {
          return Object.keys(FB.world.adj[pid]).some(function (near) { return s.owner[near] === by; });
        })[0];
        if (first) queue.push(first);
        while (queue.length) {
          const pid = queue.shift();
          if (!open[pid]) continue;
          causes.push(open[pid]);
          delete open[pid];
          Object.keys(FB.world.adj[pid]).sort().forEach(function (near) { if (open[near]) queue.push(near); });
        }
        return causes;
      },
      // The hosts are staged: the war rules decide what an occupied objective is worth.
      occupyAll:function (war) {
        war.objectives.forEach(function (one) { war.occupations[one.target] = { occupied:true, progress:0 }; });
        FB.advanceOrdinaryObjectives(FB.state, war.id);
        return war.result;
      },
      news:function (key) {
        return FB.state.log.filter(function (row) { return row.msg && row.msg.key === key; }).length;
      },
      /* Chilperic's declared sons (HF04) die before the case, which then
         stages exactly the heirs it needs. */
      loseSons:function () {
        const s = FB.state;
        FB.childrenOf(s, s.chars[s.player.charId]).forEach(function (c) { c.dead = true; c.died = s.date.year; });
        FB.touchFamily();
      },
      child:function (parentId, name, sex, age) {
        const s = FB.state, parent = s.chars[parentId];
        const c = FB.makeCharacter(s, { name:name, sex:sex, culture:parent.culture, religion:parent.religion,
          born:s.date.year - age, dyn:parent.dyn, station:4, fatherId:parent.id });
        parent.childrenIds.push(c.id);
        return c.id;
      }
    };
  });
}

async function observe(page, bookmark) {
  await page.evaluate(function (bookmark) {
    return new Promise(function (resolve, reject) {
      FB.activateBookmark(bookmark, null, function (error) { if (error) reject(error); else resolve(); });
    });
  }, bookmark);
  await page.evaluate(function () {
    FB.game.pending = { seed:'BROTHER-KINGS' };
    if (FB.game.startObserve() === false) throw new Error(JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
    FB.game.setPaused(true);
  });
  await installHelpers(page);
}

/* Chilperic I rules 18 counties of 568 with three declared sons (HF04). */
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
  await page.evaluate(function () { FB.game.setPaused(true); });
  await installHelpers(page);
}

test('the bundled rows are valid and bad mod numbers are refused', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (good) {
    const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
    function refused(change) {
      const mod = JSON.parse(JSON.stringify(good));
      change(mod.governmentPowers.hill_brother_kings.numbers);
      return FB.mods.validate(mod).length > 0;
    }
    return { faults:FB.governmentPowers.faults(FBDATA.governmentPowers), good:FB.mods.validate(good),
      rows:['frankish_brother_kings', 'burgundian_brother_kings'].map(function (id) { return FBDATA.governmentPowers[id].power; }),
      refused:[
        refused(function (n) { n.years = 0; }), refused(function (n) { n.gathered = 101; }),
        refused(function (n) { n.buyStrength = -1; }), refused(function (n) { delete n.claimYears; }),
        refused(function (n) { n.giftGold = 'much'; }), refused(function (n) { n.extra = 1; })
      ],
      review:FBDATA.techImpactReviews.features.kings_of_a_divided_realm.mode,
      pure:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
  }, fixture('brother-kings-hills'));
  expect(result).toEqual({ faults:[], good:[], rows:['brother_kings', 'brother_kings'],
    refused:[true, true, true, true, true, true], review:'none', pure:true });
});

test('court kings guard a child, seize the other shares by war and reunite the realm under its old name',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('division-hills'), fixture('brother-kings-hills')]);
    await observe(page, 'hill_heirs_world');
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.kingsTest, D = FB.realmDivision, aro = 'hill_crown', out = {};
      s.realms[aro].treasury.gold = 900; s.realms[aro].treasury.militaryAccrued = 0;
      const color = s.realms[aro].color;
      T.die(aro);
      const bero = T.made(aro)[0], cuno = T.made(aro)[1];
      const view = T.pure(function () { return D.brotherKings(s, aro); });
      out.view = [view.pure].concat(view.value.map(function (old) {
        return [old.name, old.shares, old.gathered, old.kings.map(function (row) { return [row.name, row.kin, row.counties]; })];
      }));

      // Aro guards Cuno, who is five.
      const gold = [aro, cuno].map(function (rid) { return FB.treasuryAvailable(s, rid); });
      out.guard = D.dealBrother(s, 'guard', aro, cuno).ok;
      out.paid = [aro, cuno].map(function (rid, i) { return Math.round(FB.treasuryAvailable(s, rid) - gold[i]); });
      out.ward = [FB.areAllied(s, aro, cuno), FB.truceExpiry(s, aro, cuno) - s.turn, s.realms[aro].prestige,
        D.quoteBrother(s, 'claim', aro, cuno).ok, D.quoteBrother(s, 'guard', aro, cuno).hidden];
      const raid = FB.registerOrdinaryWar(s, 'hill_small', { enemy:cuno, target:T.land(cuno)[0], legacy:false, casus:{ type:'border' } });
      const help = FB.alliedReinforcement(s, cuno);
      out.help = [help.ally, help.men > 0];
      FB.settleOrdinaryWar(s, raid.id, 'invalid');

      function seize(on) {
        const county = T.land(bero)[0], support = FB.countySupportBase(s, county), land = T.land(on);
        const quote = D.dealBrother(s, 'claim', bero, on), facts = [quote.ok, FB.countySupportBase(s, county) - support];
        const causes = T.claimed(bero, on);
        facts.push(causes.length === land.length, FB.warDeclarationPreview(s, bero, causes).valid);
        T.endTruce(bero, on);
        const preview = FB.warDeclarationPreview(s, bero, causes);
        facts.push(preview.valid);
        const war = FB.registerOrdinaryWar(s, bero, { enemy:on, target:causes[0].target, legacy:false,
          casus:{ type:'claims', target:causes[0].target }, objectives:causes });
        FB.recordWarDeclaration(s, war, preview);
        facts.push(T.occupyAll(war), land.every(function (pid) { return s.owner[pid] === bero; }), s.realms[on].alive);
        return facts;
      }
      out.none = FB.claimPackageCandidates(s, bero, cuno).length;
      out.cuno = seize(cuno);
      D.season(s);
      out.two = [D.brotherKings(s, bero)[0].gathered, s.realms[bero].name === 'Hill Crown'];
      out.aro = seize(aro);
      D.season(s);
      out.one = [s.realms[bero].name, s.realms[bero].color === color, s.realms[bero].prestige, T.land(bero).length,
        FB.aggressionDeclarationCount(s, bero), s.realmDivision.kingdoms === undefined, T.news('news.realm.reunited')];
      out.ledger = T.ledger();
      return out;
    });
    const taken = [true, -10, true, false, true, 'victory', true, false];
    expect(result).toEqual({
      view:[true, ['Hill Crown', 3, 1, [['Bero', true, 3], ['Cuno', true, 3]]]],
      guard:true, paid:[-20, 20], ward:[true, 11 * 360, 15, false, true], help:['hill_crown', true],
      none:0, cuno:taken, two:[2, false], aro:taken, one:['Hill Crown', true, 40, 9, 0, true, 1], ledger:[] });
  });

test('a pact brings a common war, ends with a king’s death, and the memory ends in time',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('division-hills'), fixture('brother-kings-hills')]);
    await observe(page, 'hill_heirs_world');
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.kingsTest, D = FB.realmDivision, aro = 'hill_crown', out = {};
      s.realms[aro].treasury.gold = 900; s.realms[aro].treasury.militaryAccrued = 0;
      T.die(aro);
      const bero = T.made(aro)[0];
      out.stranger = D.quoteBrother(s, 'pact', aro, 'hill_outer').hidden;
      out.before = D.quoteBrother(s, 'war', aro, bero).hidden;
      out.pact = [D.dealBrother(s, 'pact', aro, bero).ok, FB.areAllied(s, aro, bero)];
      const war = FB.registerOrdinaryWar(s, 'hill_small', { enemy:aro, target:s.realms[aro].capital, legacy:false, casus:{ type:'border' } });
      const gold = FB.treasuryAvailable(s, bero), call = D.dealBrother(s, 'war', aro, bero);
      const joined = FB.ordinaryWarBetween(s, bero, 'hill_small');
      out.joined = [call.ok, call.blocker || '', !!joined && joined.attacker === bero, !!joined && joined.objectives[0].basis,
        !!joined && s.owner[joined.target], FB.aggressionDeclarationCount(s, bero), Math.round(FB.treasuryAvailable(s, bero) - gold)];
      // What is won in the common war belongs to the one who joined.
      const prize = joined && joined.target;
      out.won = joined && [T.occupyAll(joined), s.owner[prize] === bero];
      FB.settleOrdinaryWar(s, war.id, 'white_peace');
      T.die(bero);
      out.heir = [FB.areAllied(s, aro, bero), D.brotherKings(s, aro)[0].kings[0].open - s.turn, D.quoteBrother(s, 'claim', aro, bero).support];
      out.accept = [D.dealBrother(s, 'accept', aro, bero).ok, FB.truceExpiry(s, aro, bero) - s.turn >= 180,
        D.quoteBrother(s, 'accept', aro, bero).hidden, D.quoteBrother(s, 'buy', aro, bero).hidden, D.quoteBrother(s, 'claim', aro, bero).support];
      s.realmDivision.kingdoms[0].until = s.turn;
      D.season(s);
      out.forgotten = [s.realmDivision.kingdoms === undefined, D.brotherKings(s, aro).length, D.quoteBrother(s, 'pact', aro, bero).hidden,
        s.realms[bero].alive];
      out.ledger = T.ledger();
      return out;
    });
    expect(result).toEqual({ stranger:true, before:true, pact:[true, true],
      joined:[true, '', true, 'brother_war', 'hill_small', 0, 30], won:['victory', true],
      heir:[false, 90, 0], accept:[true, true, true, true, 10], forgotten:[true, 0, true, true], ledger:[] });
  });

test('a second JSON row lets a survivor buy off a dead king’s heir, who becomes a vassal',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('division-two-heirs'), fixture('brother-kings-two-heirs')]);
    await observe(page, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.kingsTest, D = FB.realmDivision, rid = 'east_francia', out = {};
      const family = s.realms[rid].succession, name = s.realms[rid].name, size = T.land(rid).length;
      family.order.forEach(function (id) { family.members[id].sex = 'm'; });
      T.die(rid);
      const other = T.made(rid)[0];
      out.early = D.quoteBrother(s, 'buy', rid, other).hidden;
      T.die(other);
      const counties = T.land(other).length;
      s.realms[rid].treasury.gold = 0; s.realms[rid].treasury.militaryAccrued = 0;
      const poor = T.pure(function () { return D.dealBrother(s, 'buy', rid, other); });
      out.poor = [poor.value.ok, poor.value.hidden === undefined, poor.pure];
      s.realms[rid].treasury.gold = 1000;
      const gold = FB.treasuryAvailable(s, other), deal = D.dealBrother(s, 'buy', rid, other);
      out.deal = [deal.ok, deal.blocker || '', deal.gold === 5 * counties, Math.round(FB.treasuryAvailable(s, other) - gold) === 5 * counties];
      out.vassal = [s.realms[other].alive, s.realms[other].liege, s.realms[other].rank < s.realms[rid].rank,
        s.realms[other].nameStyle && s.realms[other].nameStyle.kind];
      D.season(s);
      out.one = [s.realms[rid].name === name, s.realms[rid].prestige, T.land(rid).length === size, s.realmDivision.kingdoms === undefined];
      out.ledger = T.ledger();
      return out;
    });
    expect(result).toEqual({ early:true, poor:[false, true, true], deal:[true, '', true, true],
      vassal:[true, 'east_francia', true, 'duchy'], one:[true, 7, true, true], ledger:[] });
  });

test('a player king makes a pact on the screen, shares a war and guards a nephew, and a save keeps it',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const start = await page.evaluate(function () {
      const s = FB.state, T = window.kingsTest, D = FB.realmDivision, me = s.player.charId, name = s.realms.player.name;
      s.chars[me].born = s.date.year - 50;
      const eldest = T.child(me, 'Theudo', 'm', 26), second = T.child(me, 'Merovin', 'm', 24);
      T.child(me, 'Samson', 'm', 4);
      T.child(second, 'Bodo', 'm', 2);
      FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(eldest);
      const brother = FB.realmIdForRulerCharacter(s, second);
      s.player.gold = 5000;
      const view = T.pure(function () {
        const old = D.brotherKings(s, 'player')[0];
        D.brotherDeeds.forEach(function (deed) { D.quoteBrother(s, deed, 'player', brother); });
        return [old.name === name, old.shares, old.gathered, old.kings.map(function (row) { return row.name; })];
      });
      FB.adjustStanding(s, { kind:'realm', id:brother }, -200);
      const cold = D.quoteBrother(s, 'pact', 'player', brother);
      FB.adjustStanding(s, { kind:'realm', id:brother }, 150);
      FB.ui.showRankDetails();
      return { brother:brother, second:second, view:view, cold:[cold.ok, !!cold.blocker], purse:FB.treasuryAvailable(s, brother) };
    });
    // The two eldest declared sons take shares ahead of the youngest child.
    expect(start.view).toEqual({ value:[true, 4, 1, ['Merovin', 'Theudebert', 'Merovech']], pure:true });
    expect(start.cold).toEqual([false, true]);

    await page.locator('#rank-brother-kings').click();
    const card = page.locator('[data-brother-king="' + start.brother + '"]');
    await expect(card).toContainText('Merovin');
    await page.locator('[data-division-decision="pact-' + start.brother + '"]').click();
    await expect(page.locator('#gm-body')).toContainText('100');
    await page.locator('#division-confirm').click();
    await page.locator('#division-continue').click();
    await expect(card).toContainText('You have a pact.');

    const result = await page.evaluate(function (start) {
      const s = FB.state, T = window.kingsTest, D = FB.realmDivision, brother = start.brother, out = {};
      FB.ui.closeModal();
      out.pact = [FB.areAllied(s, 'player', brother), s.player.gold, Math.round(FB.treasuryAvailable(s, brother) - start.purse)];
      T.endTruce('player', brother);
      out.safe = FB.warDeclarationPreview(s, 'player', [{ type:'aggression', enemy:brother, target:T.land(brother)[0] }]).valid;

      // A neighbor of the brother attacks the player, and the brother joins.
      const family = [brother, 'player'].concat(D.brotherKings(s, 'player')[0].kings.map(function (row) { return row.realmId; })), near = {};
      T.land(brother).forEach(function (pid) {
        Object.keys(FB.world.adj[pid]).forEach(function (nb) { if (s.owner[nb] && family.indexOf(s.owner[nb]) < 0) near[s.owner[nb]] = true; });
      });
      let war = null, enemy = null;
      Object.keys(near).sort().some(function (rid) {
        if (FB.ordinaryWarBetween(s, rid, 'player')) return false;
        war = FB.registerOrdinaryWar(s, rid, { enemy:'player', target:s.realms.player.capital, legacy:false, casus:{ type:'border' } });
        enemy = rid;
        if (D.quoteBrother(s, 'war', 'player', brother).ok) return true;
        FB.settleOrdinaryWar(s, war.id, 'invalid');
        return false;
      });
      const call = D.dealBrother(s, 'war', 'player', brother), joined = FB.ordinaryWarBetween(s, brother, enemy);
      out.war = [call.ok, call.blocker || '', !!joined && joined.attacker === brother, s.player.gold];
      if (joined) FB.settleOrdinaryWar(s, joined.id, 'white_peace');
      FB.settleOrdinaryWar(s, war.id, 'white_peace');

      FB.killChar(s, s.chars[start.second]);
      const prestige = s.player.prestige;
      out.nephew = [s.realms[brother].ruler.name, FB.areAllied(s, 'player', brother), T.news('news.realm.brother_heir')];
      const guard = D.dealBrother(s, 'guard', 'player', brother);
      out.guard = [guard.ok, guard.blocker || '', s.player.prestige - prestige, FB.truceExpiry(s, 'player', brother) - s.turn,
        D.quoteBrother(s, 'claim', 'player', brother).ok];
      const raid = FB.registerOrdinaryWar(s, enemy, { enemy:brother, target:T.land(brother)[0], legacy:false, casus:{ type:'border' } });
      const help = FB.alliedReinforcement(s, brother);
      out.help = [!!raid, help.ally, help.men > 0];
      out.ledger = T.ledger();
      return { out:out, facts:JSON.stringify([s.realmDivision, s.alliances, s.truces]), text:FB.save.serialize() };
    }, start);
    expect(result.out).toEqual({ pact:[true, 4900, 100], safe:false, war:[true, '', true, 4750],
      nephew:['Bodo', false, 1], guard:[true, '', 50, 14 * 360, false], help:[true, 'player', true], ledger:[] });

    await restoreBookmark(page, result.text);
    await installHelpers(page);
    expect(await page.evaluate(function (brother) {
      const s = FB.state;
      return [JSON.stringify([s.realmDivision, s.alliances, s.truces]), FB.realmDivision.brotherKings(s, 'player')[0].kings
        .filter(function (row) { return row.realmId === brother; })[0].guard];
    }, start.brother)).toEqual([result.facts, true]);
  });

test('a player king claims a brother’s share, takes it by war and reunites the old realm',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.kingsTest, D = FB.realmDivision, me = s.player.charId, name = s.realms.player.name, out = {};
      s.chars[me].born = s.date.year - 50;
      T.loseSons();
      const eldest = T.child(me, 'Theudo', 'm', 26), second = T.child(me, 'Merovin', 'm', 24), all = T.land('player');
      FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(eldest);
      const brother = FB.realmIdForRulerCharacter(s, second), county = s.player.provs[0], support = FB.countySupportBase(s, county);
      out.claim = [D.dealBrother(s, 'claim', 'player', brother).ok, FB.countySupportBase(s, county) - support];
      const causes = T.claimed('player', brother);
      out.truce = FB.startClaimPackageWar(s, causes, {});
      T.endTruce('player', brother);
      // The war screen offers the same causes.
      out.offered = causes.length > 0 && FB.warJustifications(s, causes[0].target, brother).some(function (cause) {
        return cause.basis === 'share_claim';
      });
      out.declared = FB.startClaimPackageWar(s, causes, {});
      const war = FB.ordinaryWarBetween(s, 'player', brother);
      out.war = war && [war.attacker, T.occupyAll(war), causes.every(function (cause) { return s.holder[cause.target] === 'player'; }),
        FB.aggressionDeclarationCount(s, 'player')];
      // Any land cut off from the border follows, as a later war would bring it.
      T.land(brother).forEach(function (pid) {
        FB.transferProvince(s, pid, 'player');
        s.player.provs.push(pid);
      });
      FB.setRealmTitle(s, s.realms.player, 'realm', null, 'Elsewhere');
      const prestige = s.player.prestige;
      D.season(s);
      out.one = [s.realms.player.name === name, s.player.prestige - prestige, T.land('player').join() === all.join(),
        s.realmDivision.kingdoms === undefined, T.news('news.realm.reunited'), FB.ui.showBrotherKings()];
      out.ledger = T.ledger();
      return out;
    });
    expect(result).toEqual({ claim:[true, -10], truce:false, offered:true, declared:true, war:['player', 'victory', true, 0],
      one:[true, 300, true, true, 1, false], ledger:[] });
  });
