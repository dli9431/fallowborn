'use strict';
/* The 1241 steppe families. Batu opens inside the Chinggisid tree from
   Genghis Khan down to the cousins alive in 1241; his brother Shiban and his
   cousins Baidar and Qadan are the same characters who command his columns.
   Koten opens above his dead daughter, the wife of Mstislav of Galicia, and
   their married daughter Anna. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { installFamilyProbe, probe, roundTrip } = require('../support/historical-families');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/starts_1241.js', 'data/bookmark_1241_operations.js',
  'js/starts.js', 'js/main.js', 'js/bookmark_setup.js', 'js/model.js', 'js/items.js',
  'js/ui_panels.js', 'js/mobile_command.js', 'js/save.js', 'js/save_v4.js'
]);

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

test('both steppe families validate purely in every world that offers them and agree with their family text', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const out = {};
    ['batu_1241', 'koten_1241'].forEach(function (id) {
      const sc = FBDATA.startScenarios.find(function (row) { return row.id === id; });
      const worlds = FB.bookmarkRevisions('1241').filter(function (b) { return b.starts.indexOf(id) >= 0; });
      const members = sc.family.members;
      out[id] = { worlds:worlds.length > 0, faults:[].concat.apply([], worlds.map(function (b) { return FB.startFamilyFaults(sc, b); })),
        size:[members.length, members.filter(function (m) { return m.alive === false; }).length],
        bound:members.filter(function (m) { return m.actorId; }).map(function (m) { return m.actorId; }).sort(),
        // Every relative the family text names is a declared member.
        named:members.filter(function (m) { return m.name && sc.familyPresets.standard.desc.indexOf(m.name) >= 0; })
          .map(function (m) { return m.id; }).sort() };
    });
    out.pure = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
    return out;
  });
  expect(result).toEqual({ pure:true,
    batu_1241:{ worlds:true, faults:[], size:[26, 6], bound:['baidar_1241', 'batu_1241', 'qadan_1241', 'shiban_1241'],
      named:['baidar', 'berke', 'chagatai', 'ogodei', 'orda', 'qadan', 'sartaq', 'shiban'] },
    koten_1241:{ worlds:true, faults:[], size:[5, 2], bound:['koten_1241'], named:['anna', 'danylo', 'mstislav'] } });
});

test('Batu opens inside the Chinggisid tree and commands his brother and cousins as the same people', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'batu_1241', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId], row = FB.mobile.row(s, 'mongol_western_command_1241');
      function kin(id) { return s.chars['kin_batu_1241_' + id]; }
      function principal(member) { return row.members.find(function (m) { return m.id === member; }).principal.id; }
      function commander(actorId, member) {
        const c = FB.bookmarkActor(s, actorId);
        return [c.fatherId, c.id === principal(member), FB.isHouseholdCharacter(s, c.id),
          Object.keys(s.chars).filter(function (id) { return s.chars[id].name === c.name; }).length];
      }
      function away(id) {
        const c = kin(id);
        return [c.dead, c.homeProvinceId, FB.isHouseholdCharacter(s, c.id)];
      }
      return {
        me:[me === FB.bookmarkActor(s, 'batu_1241'), me.fatherId, s.player.houseFounderId],
        line:['genghis', 'borte', 'jochi', 'tolui', 'kochu', 'mutukan'].map(function (id) { return [kin(id).name, kin(id).dead, kin(id).died]; }),
        jochi:[kin('jochi').fatherId, kin('jochi').motherId],
        siblings:FB.siblingsOf(s, me).map(function (c) { return c.name; }).sort(),
        commanders:{ shiban:commander('shiban_1241', 'shiban_people'), baidar:commander('baidar_1241', 'baidar_people'),
          qadan:commander('qadan_1241', 'qadan_people') },
        uncles:[kin('chagatai').id, kin('ogodei').id, kin('tolui').id],
        away:{ orda:away('orda'), berke:away('berke'), chagatai:away('chagatai'), ogodei:away('ogodei'),
          guyuk:away('guyuk'), mongke:away('mongke'), kublai:away('kublai') },
        cousins:[kin('guyuk').fatherId, kin('mongke').motherId, kin('qara_hulegu').fatherId],
        ogodei:[kin('ogodei').spouseId, kin('toregene').spouseId],
        sartaq:[kin('sartaq').fatherId === me.id, me.childrenIds.indexOf(kin('sartaq').id) >= 0,
          FB.isHouseholdCharacter(s, kin('sartaq').id), kin('sartaq').householdResidenceId]
      };
    });
  };
  const opened = await facts();
  const ids = { chagatai:'kin_batu_1241_chagatai', ogodei:'kin_batu_1241_ogodei', tolui:'kin_batu_1241_tolui' };
  expect(opened).toEqual({
    me:[true, 'kin_batu_1241_jochi', 'kin_batu_1241_jochi'],
    line:[['Genghis Khan', true, 1227], ['Borte', true, 1230], ['Jochi', true, 1227], ['Tolui', true, 1232],
      ['Kochu', true, 1236], ['Mutukan', true, 1221]],
    jochi:['kin_batu_1241_genghis', 'kin_batu_1241_borte'],
    siblings:['Berke', 'Orda', 'Shiban'],
    commanders:{ shiban:['kin_batu_1241_jochi', true, false, 1], baidar:[ids.chagatai, true, false, 1],
      qadan:[ids.ogodei, true, false, 1] },
    uncles:[ids.chagatai, ids.ogodei, ids.tolui],
    away:{ orda:[false, 'krakow', false], berke:[false, 'atil', false], chagatai:[false, 'chach', false],
      ogodei:[false, 'chach', false], guyuk:[false, 'chach', false], mongke:[false, 'chach', false],
      kublai:[false, 'chach', false] },
    cousins:[ids.ogodei, 'kin_batu_1241_sorghaghtani', 'kin_batu_1241_mutukan'],
    ogodei:['kin_batu_1241_toregene', ids.ogodei],
    // His declared home is the Volga camp, so he is Batu's child but not in the household at Volodymyr.
    sartaq:[true, true, false, 'atil']
  });
  // One loader call, off the shared stream and the character counter.
  expect(await probe(page)).toEqual([{ name:'adoptStartFamily', result:true, same:true }]);

  // The tree draws the commanders as the same characters, under their fathers.
  const shown = await page.evaluate(function () {
    const s = FB.state;
    FB.ui.showFamilyTree();
    return ['shiban_1241', 'baidar_1241', 'qadan_1241'].map(function (id) { return FB.bookmarkActor(s, id).id; })
      .concat(['genghis', 'jochi', 'guyuk', 'mongke', 'berke'].map(function (id) { return 'kin_batu_1241_' + id; }));
  });
  const tree = page.locator('.family-tree-primary');
  await expect(tree).toBeVisible();
  // A person may be drawn in more than one place; each must be drawn at least once.
  for (const id of shown) expect(await tree.locator('[data-cid="' + id + '"]:not(.dup)').count()).toBeGreaterThan(0);
  await expect(tree.locator('[data-cid="kin_batu_1241_jochi"]:not(.dup)').first()).toHaveClass(/founder/);
  await page.evaluate(function () { FB.ui.closeModal(); });

  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Koten opens above his dead daughter and her married daughter Anna, who lives elsewhere', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'koten_1241', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      function kin(id) { return s.chars['kin_koten_1241_' + id]; }
      const daughter = kin('daughter'), anna = kin('anna'), danylo = kin('danylo'), mstislav = kin('mstislav');
      return {
        me:[me === FB.bookmarkActor(s, 'koten_1241'), me.fatherId || null, me.spouseId || null, me.childrenIds, s.player.houseFounderId === me.id],
        daughter:[daughter.dead, daughter.died === undefined, !!daughter.generated, daughter.fatherId === me.id, daughter.childrenIds],
        mstislav:[mstislav.name, mstislav.dead, mstislav.died, mstislav.childrenIds],
        anna:[anna.name, anna.dead, anna.fatherId, anna.motherId, anna.spouseId, anna.homeProvinceId, FB.isHouseholdCharacter(s, anna.id)],
        danylo:[danylo.name, danylo.spouseId, danylo.homeProvinceId, FB.isHouseholdCharacter(s, danylo.id)],
        one:Object.keys(s.chars).filter(function (id) { return s.chars[id].name === 'Koten'; }).length
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:[true, null, null, ['kin_koten_1241_daughter'], true],
    daughter:[true, true, true, true, ['kin_koten_1241_anna']],
    mstislav:['Mstislav', true, 1228, ['kin_koten_1241_anna']],
    anna:['Anna', false, 'kin_koten_1241_mstislav', 'kin_koten_1241_daughter', 'kin_koten_1241_danylo', 'lutsk', false],
    danylo:['Danylo', 'kin_koten_1241_anna', 'lutsk', false],
    one:1
  });
  expect(await probe(page)).toEqual([{ name:'adoptStartFamily', result:true, same:true }]);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
