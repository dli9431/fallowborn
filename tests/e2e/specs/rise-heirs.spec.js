'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/rise_paths.js', 'js/station.js', 'js/main.js', 'js/events.js', 'js/actions.js',
  'js/lordships.js', 'js/model.js', 'js/economy.js', 'js/abbeys.js', 'js/papacy.js', 'js/travel.js',
  'js/lexicon.js', 'js/mods.js', 'js/schema.js', 'js/save.js', 'js/ui_misc.js', 'js/ui_modals.js',
  'data/eras.js', 'data/government_ladders.js', 'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-heirs-' + name + '.json'), 'utf8');
}

/* A household of five plots, a manor, a garden and money, with an adult child,
   a young child and an adult sibling. A path is chosen by flag, or by the
   norse culture for the war band. */
async function startHousehold(page, testInfo) {
  await openGameWithMods(page, testInfo, [fixtureText('guard'), fixtureText('band')]);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const original = FB.save.serialize();
    const RH = window.RH = {};
    RH.begin = function (pathId, tier) {
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      me.born = s.date.year - 55;
      if (pathId === 'band_example') me.culture = 'norse';
      else if (pathId) p.flags[pathId] = 1;
      // A Frankish household has no bundled rise path in 867.
      else me.culture = 'frankish';
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:1000, travel:null, liege:null, lineDepth:1, freeholderGeneration:0,
        gentryGeneration:0, landPlotMigration:1, landPlots:[], holdings:['hearth_garden'],
        manor:{ provinceId:p.provinceId, settlement:0 } });
      for (let i = 0; i < FBDATA.balance.manorPlotRequirement; i++)
        p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
      me.station = tier;
      if (tier) delete me.unfree; else me.unfree = true;
      function child(name, age) {
        const c = FB.makeCharacter(s, { name:name, sex:'m', born:s.date.year - age, culture:me.culture,
          religion:me.religion, motherId:me.id, dyn:me.dyn, traitsN:0, station:tier, unfree:!tier });
        c.health = 8;
        me.childrenIds.push(c.id);
        return c;
      }
      const sibling = FB.siblingsOf(s, me).filter(function (c) { return !c.dead; })[0];
      sibling.born = s.date.year - 40;
      sibling.culture = me.culture;
      // Nobody ever freed this sibling.
      sibling.station = 0;
      sibling.unfree = true;
      FB.touchFamily();
      return RH.heirs = { child:child('Adult heir', 25), minor:child('Young heir', 8), sibling:sibling };
    };
    // A lordship without land.
    RH.lordship = function (id) {
      const p = FB.state.player;
      p.riseReward = { id:id, charId:p.charId, turn:FB.state.turn };
    };
    RH.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
    /* Hand the house over and report what the heir was promised and received. */
    RH.pass = function (heir, retire) {
      const s = FB.state, p = s.player, generation = s.generation;
      if (!retire) FB.game.die('A staged death.');
      const promised = RH.quietly(function () { return FB.heirOutlook(s, heir); });
      FB.ui.closeModal();
      const done = retire ? FB.game.retireTo(heir.id) : FB.game.succeedTo(heir.id);
      const news = s.log.map(function (entry) { return entry.msg && entry.msg.key; });
      return { done:done, pure:promised.pure, why:promised.value.why, promised:promised.value.tier, tier:p.tier,
        head:p.charId === heir.id && s.generation === generation + 1, free:!heir.unfree,
        kept:[p.gold, p.landPlots.length, p.holdings.join(), !!p.manor],
        lordship:p.riseReward ? p.riseReward.id : null, liege:p.liege || null,
        gentle:p.gentryGeneration, told:['rank_ended', 'followers_left', 'followers_stayed'].filter(function (id) {
          return news.indexOf('news.life.' + id) >= 0;
        }).join() };
    };
  });
}

/* Every heir at death, and the adults at a living handover. */
async function handovers(page, pathId, tier, options) {
  return page.evaluate(function (input) {
    const out = {};
    ['child', 'sibling', 'minor'].forEach(function (kind) {
      [false, true].forEach(function (retire) {
        if (retire && kind === 'minor') return;
        const heirs = RH.begin(input.pathId, input.tier);
        if (input.tier === 3) RH.lordship('followers');
        if (input.stay) FB.risePaths.followersStay = function (s, heir) { return heir.id === heirs[input.stay].id; };
        out[kind + (retire ? ' handover' : '')] = RH.pass(heirs[kind], retire);
      });
    });
    return out;
  }, Object.assign({ pathId:pathId, tier:tier }, options));
}

/* Land, property and money arrive once. Death dues take a tenth of the money. */
function expectProperty(result) {
  Object.keys(result).forEach(function (kind) {
    const row = result[kind];
    expect(row, kind).toMatchObject({ done:true, pure:true, head:true, liege:null,
      kept:[/handover/.test(kind) ? 1000 : 900, 5, 'hearth_garden', true] });
    expect(row.promised, kind + ' was promised the rank they received').toBe(row.tier);
  });
}

for (const tier of [3, 2, 1]) {
  test('a personal rule at rank ' + tier + ' leaves every heir a free commoner with the family property',
    async function ({ page }, testInfo) {
      await startHousehold(page, testInfo);
      const result = await handovers(page, 'guard_example', tier);
      expectProperty(result);
      Object.keys(result).forEach(function (kind) {
        expect(result[kind], kind).toMatchObject({ tier:1, free:true, lordship:null,
          why:tier === 1 ? 'rank_passes' : 'rank_ends', told:tier === 1 ? '' : 'rank_ended',
          gentle:tier === 1 ? 0 : null });
      });
    });
}

for (const tier of [3, 2]) {
  test('a followers rule at rank ' + tier + ' keeps the rank for the heir they follow and drops one rank otherwise',
    async function ({ page }, testInfo) {
      await startHousehold(page, testInfo);
      for (const stay of [null, 'child', 'sibling', 'minor']) {
        const result = await handovers(page, 'band_example', tier, { stay:stay });
        expectProperty(result);
        Object.keys(result).forEach(function (kind) {
          const follows = kind.split(' ')[0] === stay;
          expect(result[kind], kind + ' when followers stay with ' + stay).toMatchObject({ free:true,
            tier:follows ? tier : tier - 1, why:follows ? 'followers_stay' : 'followers_leave',
            told:follows ? 'followers_stayed' : 'followers_left',
            lordship:follows && tier === 3 ? 'followers' : null, gentle:follows || tier === 3 ? 0 : null });
        });
      }
    });
}

test('a kept rule passes every rank on, and a path without rules matches a household without a path',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    for (const tier of [3, 1]) {
      const kept = await handovers(page, 'estate_example', tier);
      expectProperty(kept);
      Object.keys(kept).forEach(function (kind) {
        expect(kept[kind], kind).toMatchObject({ tier:tier, free:true, why:'rank_passes', told:'', gentle:0,
          lordship:tier === 3 ? 'followers' : null });
      });
      const plain = await handovers(page, 'plain_example', tier);
      expectProperty(plain);
      expect(plain).toEqual(await handovers(page, null, tier));
      expect(plain.child).toMatchObject({ tier:tier, why:'rank_passes' });
      // The ordinary rule binds a freeholder's heir whom nobody freed.
      expect(plain.sibling).toMatchObject(tier === 1 ? { tier:0, why:'never_freed' } : { tier:3, why:'rank_passes' });
    }
  });

test('an heir whose rank ended can rise again and waits for a later generation again',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const heirs = RH.begin('guard_example', 3);
      RH.lordship('office');
      RH.pass(heirs.child, false);
      const s = FB.state, p = s.player;
      Object.assign(p, { gold:10000, prestige:1000 });
      const status = FB.rankElevationStatus(s, null, { route:'manor' });
      const out = { ready:status.ready, plots:p.landPlots.length,
        claimed:FB.claimRankElevation(s, FB.rankElevationContext(s, status)) };
      FB.ui.closeModal();
      return Object.assign(out, { tier:p.tier, established:FB.gentryEstablished(s),
        saved:(FB.save.restore(JSON.parse(FB.save.serialize())), FB.state.player.tier) });
    });
    expect(result).toEqual({ ready:true, plots:5, claimed:true, tier:2, established:false, saved:2 });
  });

test('a settlement held by the household or the heir stays in the family with its rank', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const out = {};
    [['guard_example', 'holder'], ['plain_example', 'holder'], ['guard_example', 'heir'], ['plain_example', 'heir']]
      .forEach(function (entry) {
        [false, true].forEach(function (retire) {
          const heirs = RH.begin(entry[0], 3), s = FB.state, p = s.player, pid = p.provinceId;
          s.dev[pid] = 8;
          FB.rememberSettlementSites(s, pid);
          if (entry[1] === 'heir') RH.lordship('office');
          else p.liege = FB.settlementCountyHolder(s, pid);
          if (!FB.assignSettlementLordship(s, pid, 1, entry[1] === 'heir' ? heirs.child.id : p.charId))
            throw new Error('Expected a settlement');
          const row = RH.pass(heirs.child, retire), holder = FB.settlementHolder(s, pid, 1);
          out[entry.join(' ') + (retire ? ' handover' : '')] = { tier:row.tier, promised:row.promised, why:row.why,
            lordship:row.lordship, told:row.told, held:holder.id === heirs.child.id,
            count:FB.directSettlements(s).length, baron:FB.landedBaron(s), liege:!!row.liege };
        });
      });
    return out;
  });
  Object.keys(result).forEach(function (kind) {
    expect(result[kind], kind).toEqual({ tier:3, promised:3, lordship:null, told:'', held:true, count:1, baron:true,
      liege:true, why:/guard/.test(kind) ? 'family_settlement' : 'rank_passes' });
  });
});

test('children of a bound parent are born free only where the path says so', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const out = {};
    function status(c) { return [c.station, !!c.unfree, FB.isUnfreeCharacter(FB.state, c)]; }
    // One day, on which the birth is due. Its event stays closed: an open event blocks the next day.
    function birth(parent) {
      const s = FB.state, known = Object.keys(s.chars), runEvents = FB.ui.runEvents;
      s.eventQueue = [];
      s.slotDays = [];
      FB.ui.closeModal();
      let day;
      FB.ui.runEvents = function () { return false; };
      try { day = FB.game.passDay({ skipFocus:true }); } finally { FB.ui.runEvents = runEvents; }
      const baby = Object.keys(s.chars).filter(function (id) {
        return known.indexOf(id) < 0 && s.chars[id].motherId === parent.id;
      }).map(function (id) { return s.chars[id]; })[0];
      if (!baby) throw new Error('Expected a birth: ' + JSON.stringify({ day:day, turn:s.turn, pregnant:s.pregnant,
        busy:FB.ui.eventsBusy(), mother:!!s.chars[parent.id] }));
      return baby;
    }
    ['guard_example', 'plain_example'].forEach(function (pathId) {
      const row = out[pathId] = {};
      let heirs = RH.begin(pathId, 0), s = FB.state, p = s.player, me = s.chars[p.charId];
      FB.ensureSerfTenure(s, 'new_game');
      const price = FB.freedomPurchaseQuote(s).price;
      s.pregnant = { due:s.turn, motherId:me.id, fatherId:null, lineParentId:me.id };
      const baby = birth(me);
      row.born = status(baby);
      row.charged = FB.freedomPurchaseQuote(s).price > price;
      const before = me.childrenIds.length;
      FB.applyEffects(s, { adoptChild:1 });
      row.adopted = [me.childrenIds.length - before, status(s.chars[me.childrenIds[before]])];
      // A household bound again keeps or loses its free children by the same rule.
      FB.setPlayerTier(s, 1);
      FB.setPlayerTier(s, 0);
      row.boundAgain = [status(me), status(baby)];
      p.gold = 1000;
      const passed = RH.pass(baby, false);
      row.heir = [passed.why, passed.promised, passed.tier, passed.kept, FB.activeSerfTenure(s) ? 'tenure' : 'none'];
      // A bound relative stays bound, and a child on the way keeps its birth.
      heirs = RH.begin(pathId, 0); s = FB.state; p = s.player; me = s.chars[p.charId];
      const mother = FB.makeCharacter(s, { name:'Widow', sex:'f', born:s.date.year - 25, culture:me.culture,
        religion:me.religion, traitsN:0, station:0, unfree:true });
      mother.health = 8;
      s.pregnant = { due:s.turn + 1, motherId:mother.id, fatherId:me.id, lineParentId:me.id };
      const bound = RH.pass(heirs.sibling, false);
      row.relative = [bound.why, bound.promised, bound.tier];
      row.posthumous = status(birth(mother));
    });
    return out;
  });
  const free = [1, false, false], tied = [0, true, true], property = [900, 5, 'hearth_garden', true];
  expect(result.guard_example).toEqual({ born:free, charged:false, adopted:[1, free], boundAgain:[tied, free],
    heir:['bond_ends', 1, 1, property, 'none'], relative:['still_bound', 0, 0], posthumous:free });
  expect(result.plain_example).toEqual({ born:tied, charged:true, adopted:[1, tied], boundAgain:[tied, tied],
    heir:['still_bound', 0, 0, property, 'tenure'], relative:['still_bound', 0, 0], posthumous:tied });
});

test('a see or a castle post goes back at a handover and the path rules only the rank below it',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {};
      [null, 'estate_example', 'guard_example'].forEach(function (pathId) {
        ['see', 'castle'].forEach(function (post) {
          [false, true].forEach(function (retire) {
            const heirs = RH.begin(pathId, 3), s = FB.state, p = s.player, me = s.chars[p.charId];
            const lord = p.liege = FB.settlementCountyHolder(s, p.provinceId);
            if (post === 'see') {
              me.religion = 'catholic';
              me.bishopric = { seeProvinceId:p.provinceId, appointedTurn:s.turn, previousTier:2,
                appointerKind:'test', appointerId:lord, investiturePolicy:'canonical' };
            } else p.castellany = { provinceId:p.provinceId, appointerId:lord, holderCharId:p.charId,
              tenure:'life', grantTurn:s.turn, expiryTurn:null, renewal:null, previousTier:2 };
            const row = RH.pass(heirs.child, retire);
            out[[pathId, post, retire].join(' ')] = [row.promised, row.tier, row.liege, row.kept[1]];
          });
        });
      });
      return out;
    });
    Object.keys(result).forEach(function (kind) {
      const tier = /guard/.test(kind) ? 1 : 2;
      expect(result[kind], kind).toEqual([tier, tier, null, 5]);
    });
  });

test('a path rule decides where the government treats rank as personal, and rulers keep their own rules',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {};
      ['estate_example', 'plain_example'].forEach(function (pathId) {
        const heirs = RH.begin(pathId, 2), s = FB.state, rid = FB.station.rulerRealm(s);
        const rows = s.authority.governments, before = rows[rid];
        rows[rid] = Object.assign({}, before, { formId:'city_republic' });
        out[pathId] = FB.heirOutlook(s, heirs.child);
        rows[rid] = before;
      });
      const heirs = RH.begin('guard_example', 4), s = FB.state;
      out.ruler = [FB.heirOutlook(s, heirs.child), FB.risePaths.inheritance(s, heirs.child)];
      return out;
    });
    expect(result).toEqual({ estate_example:{ from:2, tier:2, why:'rank_passes' },
      plain_example:{ from:2, tier:1, why:'government_ends' }, ruler:[null, null] });
  });

test('the heir, retirement, death and wedding screens say what the heir keeps and why', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  function stage(pathId, tier) {
    return page.evaluate(function (input) {
      FB.ui.closeModal();
      const heirs = RH.begin(input.pathId, input.tier);
      if (input.tier === 3) RH.lordship('followers');
      return { child:heirs.child.id, minor:heirs.minor.id, sibling:heirs.sibling.id };
    }, { pathId:pathId, tier:tier });
  }
  let ids = await stage('band_example', 3);
  const dropped = 'Rank as head: Band guest. Too few followers will stay with Adult. The family’s land and money still pass on.';
  await page.evaluate(function () {
    FB.state.chars[RH.heirs.child.id].name = 'Adult';
    FB.state.chars[RH.heirs.minor.id].name = 'Young';
    FB.ui.showHeirPick();
  });
  await expect(page.locator('[data-namedheir="' + ids.child + '"]')).toContainText(dropped);
  await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showRetirement(); });
  await expect(page.locator('[data-retire-heir="' + ids.child + '"]')).toContainText(dropped);
  await expect(page.locator('[data-retire-heir="' + ids.minor + '"]')).toHaveCount(0);
  await page.evaluate(function () {
    FB.ui.closeModal();
    const young = RH.heirs.minor.id;
    FB.risePaths.followersStay = function (s, heir) { return heir.id === young; };
    FB.game.die('A staged death.');
  });
  await expect(page.locator('[data-heir="' + ids.child + '"]')).toContainText(dropped);
  await expect(page.locator('[data-heir="' + ids.minor + '"]'))
    .toContainText('Rank as head: Band chief. Enough followers will stay with Young.');
  await page.locator('[data-heir="' + ids.child + '"]').click();
  expect(await page.evaluate(function () { return [FB.state.player.charId, FB.state.player.tier]; }))
    .toEqual([ids.child, 2]);

  ids = await stage('guard_example', 3);
  await page.evaluate(function () { FB.game.die('A staged death.'); });
  for (const id of [ids.child, ids.sibling, ids.minor]) {
    const card = page.locator('[data-heir="' + id + '"]');
    await expect(card).toContainText(/Rank as head: .+\. The rank of Keeper of the house ends with its holder\./);
    await expect(card).toContainText('The family’s land and money still pass on.');
  }

  ids = await stage(null, 1);
  await page.evaluate(function () { FB.game.die('A staged death.'); });
  await expect(page.locator('[data-heir="' + ids.child + '"]')).toContainText('This rank passes to the heir.');
  await expect(page.locator('[data-heir="' + ids.sibling + '"]')).toContainText('was never freed.');

  // A lord with land but no settlement of their own steps down after a wedding.
  await stage('guard_example', 3);
  await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId];
    delete p.riseReward;
    const spouse = FB.makeCharacter(s, { name:'Wedding spouse', sex:'m', born:s.date.year - 30, culture:me.culture,
      religion:me.religion, traitsN:0 });
    me.spouseId = spouse.id;
    spouse.spouseId = me.id;
    const destination = FB.world.provs.filter(function (pr) { return pr.id !== p.provinceId && !pr.wasteland; })[0].id;
    p.travel = { purpose:'relationship', phase:'arrived', currentId:destination, destinationId:destination,
      homeId:p.provinceId, marriageResidence:{ spouseId:spouse.id, destinationId:destination } };
    FB.ui.showMarriageResidence();
  });
  await expect(page.locator('#marriage-residence-heir-details')).toContainText('keeps the family home.');
  await expect(page.locator('#marriage-residence-heir-details')).not.toContainText('barony');
});

test('malformed inheritance rules are refused and the review asks for no technology', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (text) {
    const table = JSON.parse(text).risePaths, out = { accepted:[] };
    out.valid = FB.risePaths.catalogFaults(FBDATA, table);
    const changes = {
      bondageRule:function (d) { d.inheritance[0] = 'kept'; },
      countRule:function (d) { d.inheritance[4] = 'kept'; },
      unknownRule:function (d) { d.inheritance[2] = 'lost'; },
      followersOfCommoner:function (d) { d.inheritance[1] = 'followers'; },
      empty:function (d) { d.inheritance = {}; },
      notAnObject:function (d) { d.inheritance = 'personal'; },
      childrenBound:function (d) { d.childrenFree = false; }
    };
    Object.keys(changes).forEach(function (id) {
      const copy = JSON.parse(JSON.stringify(table));
      changes[id](copy.guard_example);
      if (!FB.risePaths.catalogFaults(FBDATA, copy).length) out.accepted.push(id);
    });
    out.review = FBDATA.techImpactReviews.features.rise_path_heirs.mode;
    return out;
  }, fixtureText('guard'));
  expect(result).toEqual({ accepted:[], valid:[], review:'none' });
});
