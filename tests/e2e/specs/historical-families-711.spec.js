'use strict';
/* Declared historical families for the 711 ruler starts: Roderic at Toledo
   (Chindasuinth line through Theodofred, wife Egilona) and Tariq ibn Ziyad at
   Tangier (father Ziyad, generated mother, generated sister living at Kairouan). */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/world.js', 'js/model.js',
  'js/economy.js', 'js/items.js', 'js/save.js', 'js/save_v4.js',
  'data/bookmark_711.js', 'data/bookmark_711_terrain.js', 'data/bookmark_711_identities.js',
  'data/government_rollout.js', 'data/christian_rollout.js', 'data/starts_rulers_711.js'
]);

test.describe.configure({ mode:'parallel' });

test('711 royal courts validate cleanly across revisions and start descriptions match the data', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const revisions = FB.bookmarkRevisions('711');
    const valid = revisions.length > 0 && revisions.every(function (world) {
      const visigoths = world.realms.find(function (r) { return r.id === 'visigoths_711'; });
      const tangier = world.realms.find(function (r) { return r.id === 'tangier_711'; });
      return FB.validateBookmark(world).length === 0 &&
        visigoths && visigoths.royalCourt && visigoths.royalCourt.founderId === 'chindasuinth' &&
        tangier && tangier.royalCourt && tangier.royalCourt.spouseId === null;
    });
    const engine = /\b(existing|authored|declared|generated|invented|fictional|seeded|simulation|ordinary|actual)\b/i;
    const starts = {};
    FBDATA.startScenarios_rulers_711.forEach(function (sc) {
      starts[sc.id] = {
        desc:sc.familyPresets.standard.desc,
        clean:!engine.test(sc.familyPresets.standard.desc)
      };
    });
    return {
      valid:valid,
      starts:starts,
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()
    };
  });
  expect(result.valid).toBe(true);
  expect(result.pure).toBe(true);
  expect(result.starts.roderic_711.clean).toBe(true);
  expect(result.starts.roderic_711.desc).toContain('Egilona');
  expect(result.starts.roderic_711.desc).toContain('Theodofred');
  expect(result.starts.roderic_711.desc).toContain('Chindasuinth');
  expect(result.starts.tariq_711.clean).toBe(true);
  expect(result.starts.tariq_711.desc).toContain('Ziyad');
  expect(result.starts.tariq_711.desc).toContain('Qayrawan');
});

test('Roderic opens inside the Chindasuinth line with Egilona at court and compact dead elsewhere', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'711', scenario:'roderic_711', declaredOpening:true });
  const readFacts = function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const chindasuinth = s.chars.ro_visigoths_711_authored_chindasuinth;
      const reciberga = s.chars.ro_visigoths_711_authored_reciberga;
      const recceswinth = s.chars.ro_visigoths_711_authored_recceswinth;
      const theodofred = s.chars.ro_visigoths_711_authored_theodofred;
      const ricilo = s.chars.ro_visigoths_711_authored_ricilo;
      const egilona = s.chars.ro_visigoths_711_authored_egilona;
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const tangierDeadCompact = FB.campaignBookmark(s).realms
        .find(function (r) { return r.id === 'tangier_711'; }).royalCourt.members
        .every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, 'tangier_711', m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      return {
        me:[me.name, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        siblings:FB.siblingsOf(s, me).length,
        chindasuinth:chindasuinth && [chindasuinth.name, chindasuinth.dead, chindasuinth.died, FB.isHouseholdCharacter(s, chindasuinth.id)],
        reciberga:reciberga && [reciberga.name, reciberga.dead, reciberga.died, FB.isHouseholdCharacter(s, reciberga.id)],
        recceswinth:recceswinth && [recceswinth.name, recceswinth.dead, recceswinth.died, recceswinth.fatherId, FB.isHouseholdCharacter(s, recceswinth.id)],
        theodofred:theodofred && [theodofred.name, theodofred.dead, theodofred.fatherId, theodofred.motherId, theodofred.childrenIds.indexOf(me.id) >= 0, FB.isHouseholdCharacter(s, theodofred.id)],
        ricilo:ricilo && [ricilo.name, ricilo.dead, ricilo.childrenIds.indexOf(me.id) >= 0, FB.isHouseholdCharacter(s, ricilo.id)],
        egilona:egilona && [egilona.name, egilona.dead, egilona.spouseId, FB.isHouseholdCharacter(s, egilona.id), FB.characterResidence(s, egilona)],
        treeHasAll:[chindasuinth.id, reciberga.id, recceswinth.id, theodofred.id, ricilo.id].every(function (id) { return treeIds.indexOf(id) >= 0; }),
        tangierDeadCompact:tangierDeadCompact
      };
    });
  };
  const opened = await readFacts();
  expect(opened).toEqual({
    me:['Roderic', 'ro_visigoths_711_authored_theodofred', 'ro_visigoths_711_authored_ricilo', 'ro_visigoths_711_authored_egilona'],
    founder:'ro_visigoths_711_authored_chindasuinth',
    depth:3,
    siblings:0,
    chindasuinth:['Chindasuinth', true, 653, false],
    reciberga:['Reciberga', true, 647, false],
    recceswinth:['Recceswinth', true, 672, 'ro_visigoths_711_authored_chindasuinth', false],
    theodofred:['Theodofred', true, 'ro_visigoths_711_authored_chindasuinth', 'ro_visigoths_711_authored_reciberga', true, false],
    ricilo:['Ricilo', true, true, false],
    egilona:['Egilona', false, 'ro_visigoths_711_authored_ruler', true, 'toledo'],
    treeHasAll:true,
    tangierDeadCompact:true
  });
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
  expect(await readFacts()).toEqual(opened);
});

test('Tariq opens as founder above dead parents with his generated sister away at Kairouan', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'711', scenario:'tariq_711', declaredOpening:true });
  const readFacts = function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ziyad = s.chars.ro_tangier_711_authored_ziyad;
      const mother = s.chars.ro_tangier_711_authored_mother;
      const sister = s.chars.ro_tangier_711_authored_sister;
      const siblings = FB.siblingsOf(s, me).map(function (c) { return c.id; });
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const visigothsDeadCompact = FB.campaignBookmark(s).realms
        .find(function (r) { return r.id === 'visigoths_711'; }).royalCourt.members
        .every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, 'visigoths_711', m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      return {
        me:[me.name, me.fatherId, me.motherId, me.spouseId || null],
        founder:s.player.houseFounderId === me.id,
        depth:FB.houseLineDepthOf(s, me),
        ziyad:ziyad && [ziyad.name, ziyad.dead, ziyad.generated || false, FB.isHouseholdCharacter(s, ziyad.id)],
        mother:mother && [typeof mother.name === 'string' && mother.name.length > 0, mother.dead, mother.generated === true, FB.isHouseholdCharacter(s, mother.id)],
        sister:sister && [typeof sister.name === 'string' && sister.name.length > 0, sister.dead, sister.generated === true,
          sister.fatherId, sister.motherId, FB.characterResidence(s, sister), FB.isHouseholdCharacter(s, sister.id)],
        siblings:siblings,
        treeHasAll:[ziyad.id, mother.id, sister.id].every(function (id) { return treeIds.indexOf(id) >= 0; }),
        householdIds:FB.householdMembers(s).map(function (c) { return c.id; }),
        visigothsDeadCompact:visigothsDeadCompact
      };
    });
  };
  const opened = await readFacts();
  expect(opened).toEqual({
    me:['Tariq ibn Ziyad', 'ro_tangier_711_authored_ziyad', 'ro_tangier_711_authored_mother', null],
    founder:true,
    depth:1,
    ziyad:['Ziyad', true, false, false],
    mother:[true, true, true, false],
    sister:[true, false, true, 'ro_tangier_711_authored_ziyad', 'ro_tangier_711_authored_mother', 'kairouan', false],
    siblings:['ro_tangier_711_authored_sister'],
    treeHasAll:true,
    householdIds:['ro_tangier_711_authored_ruler'],
    visigothsDeadCompact:true
  });
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
  expect(await readFacts()).toEqual(opened);
});
