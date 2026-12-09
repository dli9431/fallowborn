'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_powers_ai.js', 'js/government_powers.js', 'js/government_division.js',
  'js/government_warband.js', 'js/government_court_travel.js', 'js/wars.js', 'js/world.js', 'js/treasury.js',
  'js/royal_settlements.js', 'js/lordships.js', 'js/agency.js', 'js/day_phases.js', 'js/mods.js', 'js/save.js',
  'js/save_v4.js', 'js/ui_modals.js', 'data/government_powers.js', 'data/starts_rulers_568.js', 'data/bookmark_568.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixture(name, change) {
  const mod = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-' + name + '.json'), 'utf8'));
  if (change) change(mod.governmentPowers);
  return mod;
}
/* Two separate configurations, each imported as its own JSON mod. */
const HILL_CHOICES = { name:'Hill king choices example', governmentPowers:{
  hill_king_choices:{ power:'king_choices', cultures:['german'],
    numbers:{ keep:50, heirAge:50, heirs:1, shareYears:10, shareStrength:0,
      chances:{ spoils:100, shares:100, brothers:100, heirs:100, gift:100, travel:100 } } } } };
const CROWN_CHOICES = { name:'Crown king choices example', governmentPowers:{
  crown_king_choices:{ power:'king_choices', realms:['hill_crown'], governments:['regnum'],
    numbers:{ keep:0, heirAge:90, heirs:0, shareYears:12, shareStrength:0.1,
      chances:{ spoils:0, shares:100, brothers:0, heirs:0, gift:0, travel:0 } } } } };

async function installHelpers(page) {
  await page.evaluate(function () {
    const T = window.kingsAITest = {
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
      money:function (rid, gold) {
        const row = FB.state.realms[rid].treasury;
        if (gold !== undefined) { row.gold = gold; row.militaryAccrued = 0; }
        return Math.round(FB.treasuryAvailable(FB.state, rid) * 1000) / 1000;
      },
      later:function (years) { FB.state.turn += years * 360; FB.state.date.year += years; },
      change:function (rowId, run) {
        run(FBDATA.governmentPowers[rowId].numbers);
        FB.governmentPowers.invalidate();
      },
      // One season of a king who can look only at this choice.
      act:function (rowId, rid, choice) {
        T.change(rowId, function (n) {
          Object.keys(n.chances).forEach(function (id) { n.chances[id] = id === choice ? 100 : 0; });
        });
        delete FB.state.realms[rid].kingChoice;
        return FB.kingsAI.season(FB.state, rid);
      },
      // Grown sons of the king at court. They go before other kin, as a recorded royal birth does.
      sons:function (rid, count) {
        const s = FB.state, family = s.realms[rid].succession, all = family.members, root = family.rulerMemberId;
        for (let i = 0; i < count; i++) {
          const id = 'son_' + s.date.year + '_' + rid + '_' + i;
          all[id] = { id:id, name:'Son ' + (i + 1), dyn:s.realms[rid].dynasty, sex:'m', born:s.date.year - 20 + i,
            alive:true, parentId:root, childIds:[], charId:null, role:null };
          all[root].childIds = (all[root].childIds || []).concat([id]);
        }
        const children = Object.keys(all).filter(function (id) {
          return all[id].parentId === root && all[id].role !== 'consort';
        }).sort(function (a, b) {
          return all[a].sex !== all[b].sex ? all[a].sex === 'm' ? -1 : 1 : all[a].born - all[b].born || (a < b ? -1 : 1);
        });
        ['order', 'dynasticOrder'].forEach(function (key) {
          if (family[key]) family[key] = children.concat(family[key].filter(function (id) { return children.indexOf(id) < 0; }));
        });
        FB.refreshRealmSuccession(s, rid);
      },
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
      child:function (parentId, name, age) {
        const s = FB.state, parent = s.chars[parentId];
        const c = FB.makeCharacter(s, { name:name, sex:'m', culture:parent.culture, religion:parent.religion,
          born:s.date.year - age, dyn:parent.dyn, station:4, fatherId:parent.id });
        parent.childrenIds.push(c.id);
        return c.id;
      }
    };
  });
}

async function observeHills(page) {
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      FB.activateBookmark('hill_heirs_world', null, function (error) { if (error) reject(error); else resolve(); });
    });
  });
  await page.evaluate(function () {
    FB.game.pending = { seed:'KINGS-CHOICES' };
    if (FB.game.startObserve() === false) throw new Error(JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
    FB.game.setPaused(true);
  });
  await installHelpers(page);
}

/* Chilperic I rules 18 counties of 568 with an empty court. */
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

/* The ids of every FBDATA table, collected as content-id-ratchet.spec.js does. */
function collectDataIds() {
  function plain(value) { return !!value && Object.prototype.toString.call(value) === '[object Object]'; }
  const out = {};
  function walk(name, value, depth) {
    if (Array.isArray(value)) {
      out[name] = value.filter(function (row) { return plain(row) && typeof row.id === 'string'; })
        .map(function (row) { return row.id; });
      return;
    }
    if (!plain(value)) return;
    const keys = Object.keys(value);
    if (!keys.length) return;
    if (keys.every(function (key) { return plain(value[key]); })) { out[name] = keys; return; }
    if (depth >= 2) return;
    keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
  }
  Object.keys(FBDATA).forEach(function (key) { walk(key, FBDATA[key], 0); });
  return out;
}

test('the bundled limits are valid, bad mod numbers are refused and the engine file names no content', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (mods) {
    const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
    function refused(mod, change) {
      const copy = JSON.parse(JSON.stringify(mod));
      change(copy.governmentPowers[Object.keys(copy.governmentPowers)[0]].numbers);
      return FB.mods.validate(copy).length > 0;
    }
    return { faults:FB.governmentPowers.faults(FBDATA.governmentPowers), good:[FB.mods.validate(mods.hill), FB.mods.validate(mods.division)],
      power:FBDATA.governmentPowers.early_king_choices.power,
      limits:['frankish_division', 'burgundian_division'].map(function (id) { return FBDATA.governmentPowers[id].numbers.mostKingdoms; }),
      refused:[
        refused(mods.hill, function (n) { n.keep = -1; }), refused(mods.hill, function (n) { n.shareYears = 1.5; }),
        refused(mods.hill, function (n) { delete n.heirs; }), refused(mods.hill, function (n) { n.chances.gift = 101; }),
        refused(mods.hill, function (n) { delete n.chances.travel; }), refused(mods.hill, function (n) { n.chances.raid = 5; }),
        refused(mods.division, function (n) { n.mostKingdoms = 1; }), refused(mods.division, function (n) { n.mostKingdoms = '3'; })
      ],
      review:FBDATA.techImpactReviews.features.choices_of_other_kings.mode,
      pure:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
  }, { hill:HILL_CHOICES, division:fixture('division-hills', function (rows) { rows.hill_heirs_share.numbers.mostKingdoms = 3; }) });
  expect(result).toEqual({ faults:[], good:[[], []], power:'king_choices', limits:[5, 4],
    refused:Array(8).fill(true), review:'none', pure:true });

  const tables = await page.evaluate(collectDataIds);
  const ignored = require('../fixtures/engine-ids/content-id-allowlist.json').ignoredTables.map(function (row) { return row.table; });
  const ids = new Set();
  Object.keys(tables).forEach(function (name) {
    if (ignored.some(function (table) { return name === table || name.indexOf(table + '.') === 0; })) return;
    tables[name].forEach(function (id) { if (typeof id === 'string' && id.length >= 3) ids.add(id); });
  });
  const quoted = [];
  quotedCounts(engineSources().filter(function (source) { return source.file === 'js/government_powers_ai.js'; }))
    .forEach(function (count, key) {
      const id = key.split('\n')[1];
      if (ids.has(id)) quoted.push(id);
    });
  expect(quoted).toEqual([]);
});

test('staged kings make each choice at the player’s prices, and a poor king does without', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, [fixture('division-hills'), fixture('warband-hills'), fixture('court-travel-hills'),
    fixture('spoils-hills', function (rows) { Object.assign(rows.hill_shared_spoils.numbers, { custom:'to_warriors', part:50 }); }),
    fixture('brother-kings-hills', function (rows) { rows.hill_brother_kings.numbers.buyStrength = 0; }), HILL_CHOICES]);
  await observeHills(page);
  const court = await page.evaluate(function () {
    const s = FB.state, T = window.kingsAITest, W = FB.kingsWarband, S = FB.warSpoils, crown = 'hill_crown', out = {};
    function act(choice) { return T.act('hill_king_choices', crown, choice); }

    // Warriors: 22 serve nine counties. A poor king gives nothing and some leave.
    T.money(crown, 0);
    out.poor = [act('gift'), T.money(crown), W.change(s, crown)];
    s.turn += 180;
    out.neglect = [act('gift'), T.money(crown), W.change(s, crown)];
    T.money(crown, 5000);
    const feast = act('gift');
    out.feast = [feast.done.gift, feast.done.gold, 5000 - T.money(crown), W.change(s, crown)];
    out.once = FB.kingsAI.season(s, crown);
    s.turn += 100;
    const treasure = act('gift');
    out.treasure = [treasure.done.gift, treasure.done.gold, W.courtBand(s, crown).goodwill, W.courtBand(s, crown).generous];
    out.enough = act('gift');

    // The court.
    T.money(crown, 0);
    out.poorTravel = [act('travel'), s.realms[crown].courtVisits === undefined];
    T.money(crown, 5000);
    const support = {};
    FB.realmHeldCounties(s, crown).forEach(function (pid) { support[pid] = FB.countySupportBase(s, pid); });
    const visit = act('travel').done, next = act('travel').done;
    out.travel = [visit.cost > 0, Math.abs(5000 - T.money(crown) - visit.cost - next.cost) < 0.01, visit.provinceId !== s.realms[crown].capital,
      FB.countySupportBase(s, visit.provinceId) - support[visit.provinceId], next.provinceId !== visit.provinceId,
      Object.keys(s.realms[crown].courtVisits).length];

    // An old king lets one grown son rule, and shares spoils with him.
    const seat = act('heirs').done, bero = seat.realmId;
    out.heir = [s.realms[bero].ruler.name, s.realms[bero].liege, s.realms[bero].rank, T.land(bero).length, act('heirs')];
    const regard = FB.rulerRegard(s, bero, crown), purse = T.money(bero);
    T.money(crown, 1000);
    S.courtGain(s, crown, 40);
    const great = act('spoils').done;
    out.great = [great.way, great.coin, 1000 - T.money(crown), Math.round(T.money(bero) - purse), FB.rulerRegard(s, bero, crown) - regard,
      S.courtPot(s, crown)];
    s.realms[crown].warbandGifts.goodwill = 0;
    S.courtGain(s, crown, 40);
    const warriors = act('spoils').done;
    out.warriors = [warriors.way, 980 - T.money(crown), W.courtBand(s, crown).goodwill, act('spoils')];

    T.die(crown);
    out.after = [s.realms[crown].ruler.name, s.realms[bero].ruler.name, s.realms[bero].liege, T.land(bero).length];
    out.ledger = T.ledger();
    return { out:out, bero:bero };
  });
  expect(court.out).toEqual({ poor:[null, 0, 0], neglect:[null, 0, -2], feast:['feast', 20, 20, 0], once:null,
    treasure:['treasure', 44, 8, true], enough:null, poorTravel:[null, true], travel:[true, true, true, 2, true, 2],
    heir:['Bero', 'hill_crown', 2, 3, null], great:['to_great_men', 20, 20, 20, 20, null], warriors:['to_warriors', 20, 2, null],
    after:['Aro', 'Bero', null, 3], ledger:[] });

  const kings = await page.evaluate(function (bero) {
    const s = FB.state, T = window.kingsAITest, D = FB.realmDivision, aro = 'hill_crown', out = {};
    function act(rid, choice) {
      const made = T.act('hill_king_choices', rid, choice);
      return made && [made.done.deed, made.done.on];
    }
    const cuno = D.brotherKings(s, aro)[0].kings.filter(function (row) { return row.name === 'Cuno'; })[0].realmId;
    out.names = D.brotherKings(s, aro)[0].kings.map(function (row) { return row.name; });
    T.money(aro, 0);
    out.poor = act(aro, 'brothers');
    T.money(aro, 5000);
    out.guard = [act(aro, 'brothers')[0], 5000 - T.money(aro), FB.areAllied(s, aro, cuno)];
    FB.breakAlliance(s, aro, cuno);
    FB.realmRulerCharacter(s, cuno).born = s.date.year - 20;
    out.pact = [act(aro, 'brothers'), FB.areAllied(s, aro, bero)].join();
    const war = FB.registerOrdinaryWar(s, 'hill_small', { enemy:aro, target:s.realms[aro].capital, legacy:false, casus:{ type:'border' } });
    out.war = [act(aro, 'brothers').join(), !!FB.ordinaryWarBetween(s, bero, 'hill_small')];
    FB.settleOrdinaryWar(s, FB.ordinaryWarBetween(s, bero, 'hill_small').id, 'white_peace');
    FB.settleOrdinaryWar(s, war.id, 'white_peace');
    T.die(cuno);
    out.accept = [act(aro, 'brothers').join(), FB.truceExpiry(s, aro, cuno) > s.turn];

    // Bero has no truce with Cuno after nine years, but shareYears is ten. Aro
    // promised the child Cuno peace for eleven years.
    T.later(9);
    out.early = [FB.truceExpiry(s, bero, cuno), act(bero, 'shares')];
    T.later(1);
    out.promise = [FB.truceExpiry(s, aro, cuno) > s.turn, act(aro, 'shares')];
    T.later(2);
    T.die(cuno);
    T.money(bero, 0);
    out.claim = [act(bero, 'shares').join(), T.money(bero), act(bero, 'shares')];
    T.money(aro, 5000);
    const land = T.land(cuno).length;
    out.buy = [act(aro, 'shares').join(), 5000 - T.money(aro) === 10 * land, s.realms[cuno].liege];
    out.ledger = T.ledger();
    return { out:out, cuno:cuno };
  }, court.bero);
  const bero = court.bero, cuno = kings.cuno;
  expect(kings.out).toEqual({ names:['Bero', 'Cuno'], poor:null, guard:['guard', 20, true], pact:'pact,' + bero + ',true',
    war:['war,' + bero, true], accept:['accept,' + cuno, true], early:[0, null], promise:[true, null], claim:['claim,' + cuno, 0, null],
    buy:['buy,' + cuno, true, 'hill_crown'], ledger:[] });
});

test('over several reigns the old realm never becomes more kingdoms than the data allows', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, [fixture('division-hills', function (rows) {
    Object.assign(rows.hill_heirs_share, { cultures:['german'] });
    delete rows.hill_heirs_share.realms;
    Object.assign(rows.hill_heirs_share.numbers, { maxShares:2, mostKingdoms:3 });
  }), fixture('brother-kings-hills')]);
  await observeHills(page);
  const result = await page.evaluate(function () {
    const s = FB.state, T = window.kingsAITest, out = { reigns:[] };
    function family() {
      return Object.keys(s.realms).filter(function (rid) {
        return /^(heirs_)?hill_crown/.test(rid) && s.realms[rid].alive && !s.realms[rid].liege;
      }).sort();
    }
    // Every king of the family has two grown sons and dies.
    function reign() {
      T.later(25);
      FB.realmDivision.season(s);
      family().forEach(function (rid) { T.sons(rid, 2); T.die(rid); });
      const sizes = family().map(function (rid) { return T.land(rid).length; });
      return [sizes.length, Math.min.apply(null, sizes) >= 2, sizes.reduce(function (sum, n) { return sum + n; }, 0)];
    }
    for (let i = 0; i < 5; i++) out.reigns.push(reign());
    // Without the limit the same land goes on splitting.
    T.change('hill_heirs_share', function (n) { delete n.mostKingdoms; });
    out.free = reign();
    out.ledger = T.ledger();
    return out;
  });
  expect(result).toEqual({ reigns:[[2, true, 9], [3, true, 9], [3, true, 9], [3, true, 9], [3, true, 9]],
    free:[4, true, 9], ledger:[] });
});

test('a second JSON row lets one king reunite the realm, but only after its waiting years', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, [fixture('division-hills'), fixture('brother-kings-hills'), CROWN_CHOICES]);
  await observeHills(page);
  const result = await page.evaluate(function () {
    const s = FB.state, T = window.kingsAITest, D = FB.realmDivision, crown = 'hill_crown', out = { taken:[] };
    T.die(crown);
    const others = D.brotherKings(s, crown)[0].kings.map(function (row) { return row.realmId; });
    out.others = others.map(function (rid) { return FB.kingsAI.terms(s, rid); });
    function look() {
      delete s.realms[crown].kingChoice;
      return FB.kingsAI.season(s, crown);
    }
    out.now = look();
    T.later(11);
    out.early = look();
    T.later(1);
    // The king claims a share, and the ordinary war rules decide what the claim is worth.
    others.forEach(function () {
      const made = look(), on = made.done.on, causes = T.claimed(crown, on), size = T.land(on).length;
      const war = FB.registerOrdinaryWar(s, crown, { enemy:on, target:causes[0].target, legacy:false,
        casus:{ type:'claims', target:causes[0].target }, objectives:causes });
      FB.recordWarDeclaration(s, war, FB.warDeclarationPreview(s, crown, causes));
      war.objectives.forEach(function (one) { war.occupations[one.target] = { occupied:true, progress:0 }; });
      FB.advanceOrdinaryObjectives(s, war.id);
      out.taken.push([made.done.deed, causes.length === size, war.result, s.realms[on].alive]);
      D.season(s);
    });
    out.one = [s.realms[crown].name, T.land(crown).length, s.realmDivision.kingdoms === undefined, look()];
    out.ledger = T.ledger();
    return out;
  });
  expect(result).toEqual({ taken:[['claim', true, 'victory', false], ['claim', true, 'victory', false]], others:[null, null],
    now:null, early:null, one:['Hill Crown', 9, true, null], ledger:[] });
});

test('kings of 568 are asked once a season and never daily, and the player’s payment becomes spoils that a save keeps',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.kingsAITest, A = FB.kingsAI, season = A.season, out = {};
      let asked = {}, made = 0;
      // The rolls of kings who look at nothing move no other chance.
      const chances = JSON.stringify(FBDATA.governmentPowers.early_king_choices.numbers.chances), rng = FB.getRngState();
      T.change('early_king_choices', function (n) { Object.keys(n.chances).forEach(function (id) { n.chances[id] = 0; }); });
      out.idle = [Object.keys(s.realms).map(function (rid) { return A.season(s, rid); }).filter(Boolean).length, FB.getRngState() === rng];
      T.change('early_king_choices', function (n) { n.chances = JSON.parse(chances); });

      A.season = function (state, rid) {
        asked[rid] = (asked[rid] || 0) + 1;
        const choice = season.apply(A, arguments);
        if (choice) made++;
        return choice;
      };
      FB.game.auto.all = true; FB.game.auto.style = 'first';
      FB.ui.closeModal();
      s.turn = 9; s.date = { year:568, season:0, day:10 };
      FB.game.passDay();
      out.day = Object.keys(asked).length;
      s.turn = 89; s.date = { year:568, season:0, day:90 };
      FB.game.passDay();
      A.season = season;
      out.season = [Object.keys(asked).length > 50, Object.keys(asked).every(function (rid) { return asked[rid] === 1; }),
        made > 0, made === Object.keys(s.realms).filter(function (rid) { return s.realms[rid].kingChoice; }).length];

      // The player buys peace from a king who shares spoils.
      const king = Object.keys(s.realms).sort().filter(function (rid) {
        return A.terms(s, rid) && FB.governmentPowers.get(s, rid, 'shared_spoils') && FB.realmsAdjacent(s, rid, 'player') &&
          !FB.ordinaryWarBetween(s, rid, 'player');
      })[0];
      s.player.gold = 1000;
      const before = T.money(king, 100);
      const war = FB.registerOrdinaryWar(s, 'player', { enemy:king, defending:true, target:s.realms.player.capital, legacy:false, casus:{ type:'border' } });
      FB.withOrdinaryWar(s, war.id, function () { FB.fns.war_terms(s); });
      const pot = FB.warSpoils.courtPot(s, king);
      out.spoils = [!!pot && pot.gold > 0, !!pot && Math.abs(T.money(king) - before - pot.gold) < 0.01,
        !!pot && Math.abs(1000 - s.player.gold - pot.gold) < 0.01];
      FB.ui.closeModal();
      return { out:out, king:king, text:FB.save.serialize(), realm:JSON.stringify([s.realms[king].spoils, s.realms[king].warbandGifts]) };
    });
    expect(result.out).toEqual({ idle:[0, true], day:0, season:[true, true, true, true], spoils:[true, true, true] });
    await restoreBookmark(page, result.text);
    expect(await page.evaluate(function (king) {
      const realm = FB.state.realms[king];
      return JSON.stringify([realm.spoils, realm.warbandGifts]);
    }, result.king)).toBe(result.realm);
  });

test('a player king of a full family of kingdoms sees that the realm goes to one heir', async function ({ page }, testInfo) {
  await beginKing(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, T = window.kingsAITest, D = FB.realmDivision, me = s.player.charId, out = {};
    T.change('frankish_division', function (n) { n.mostKingdoms = 2; });
    s.chars[me].born = s.date.year - 60;
    const eldest = T.child(me, 'Theudo', 38), second = T.child(me, 'Merovin', 36);
    T.child(me, 'Samson', 34);
    T.child(eldest, 'Bodo', 18); T.child(eldest, 'Gunther', 17);
    out.shares = [D.review(s).room, D.review(s).shares.length, D.quoteShares(s, {}).ok];
    FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(eldest);
    out.brother = !!FB.realmIdForRulerCharacter(s, second);
    const view = D.review(s);
    out.heir = [view.heirs.length, view.room, view.shares, T.land('player').length >= 6];
    out.ledger = T.ledger();
    FB.ui.closeModal();
    FB.ui.showRealmDivision();
    return out;
  });
  expect(result).toEqual({ shares:[2, 2, false], brother:true, heir:[2, 1, null, true], ledger:[] });
  await expect(page.locator('[data-realm-division]')).toContainText('already has as many kingdoms as its custom allows');
});
