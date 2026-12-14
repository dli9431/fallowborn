'use strict';
/* Spring 1241 royal and princely families: Bela IV, Yaroslav, Alexander,
   Frederick II and Henry the Pious open inside their declared trees. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { roundTrip } = require('../support/historical-families');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/world.js', 'js/model.js', 'js/util.js',
  'js/items.js', 'js/save.js', 'js/save_v4.js', 'js/bookmark_composition.js',
  'data/starts.js', 'data/starts_1241.js', 'data/starts_alexander_1241.js',
  'data/starts_frederick_1241.js', 'data/starts_silesia_1241.js',
  'data/story_ruler_agendas_1241.js', 'data/bookmark_1241.js',
  'data/bookmark_1241_scaffold_a.js', 'data/bookmark_1241_scaffold_b.js',
  'data/bookmark_1241_scaffold_c.js', 'data/bookmark_1241_scaffold_d.js',
  'data/bookmark_1241_frederick.js', 'data/bookmark_1241_alexander.js',
  'data/bookmark_1241_operations.js', 'data/bookmark_1241_core_starts.js'
]);

test.describe.configure({ mode:'parallel' });

test('all 1241 royal court trees and presets validate purely and stay within the court cap', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const b = FB.bookmark('1241');
    const courts = ['hungary_1241', 'vladimir_1241', 'hre_1241', 'silesia_1241'].map(function (id) {
      const r = b.realms.find(function (row) { return row.id === id; });
      return [id, r.royalCourt.founderId, r.royalCourt.members.length];
    });
    const descs = ['bela_1241', 'yaroslav_1241', 'alexander_1241', 'frederick_1241', 'henry_pious_1241'].map(function (id) {
      const sc = FBDATA.startScenarios.find(function (row) { return row.id === id; });
      return [id, sc.familyPresets.standard.desc];
    });
    return {
      faults:FB.validateBookmark(b),
      courts:courts,
      descs:descs,
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()
    };
  });
  expect(result.faults).toEqual([]);
  expect(result.courts).toEqual([
    ['hungary_1241', 'arpad', 24],
    ['vladimir_1241', 'rurik', 23],
    ['hre_1241', 'frederick_swabia_i', 20],
    ['silesia_1241', 'mieszko_i', 22]
  ]);
  expect(result.descs[0][1]).toContain('daughters');
  expect(result.descs[1][1]).toContain('Svyatoslav');
  expect(result.descs[2][1]).toContain('Pereslavl');
  expect(result.descs[3][1]).toContain('Capua');
  expect(result.descs[4][1]).toContain('Hedwig');
  expect(result.pure).toBe(true);
});

test('Bela IV opens inside the Arpad line with Andrew II, Gertrude, siblings and daughters', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'bela_1241', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_hungary_1241_authored_' + id]; };
      const andrew = byLocal('andrew_ii'), gertrude = byLocal('gertrude'), arpad = byLocal('arpad');
      const coloman = byLocal('coloman'), yolanda = byLocal('yolanda_hungary');
      const stephenP = byLocal('stephen_posthumous'), kinga = byLocal('kinga');
      return {
        parents:[me.fatherId === andrew.id, me.motherId === gertrude.id, andrew.dead, andrew.died, gertrude.dead, gertrude.died],
        founder:[s.player.houseFounderId === arpad.id, arpad.dead, arpad.died, FB.houseLineDepthOf(s, me)],
        coloman:[coloman.fatherId === andrew.id, coloman.motherId === gertrude.id, FB.isHouseholdCharacter(s, coloman.id), FB.characterResidence(s, coloman)],
        halfSiblings:[
          yolanda.fatherId === andrew.id, FB.kinshipDegreeSnapshot(s, me, yolanda), FB.isHouseholdCharacter(s, yolanda.id), FB.characterResidence(s, yolanda),
          stephenP.fatherId === andrew.id, FB.kinshipDegreeSnapshot(s, me, stephenP), FB.isHouseholdCharacter(s, stephenP.id), FB.characterResidence(s, stephenP)
        ],
        children:me.childrenIds.length,
        kinga:[kinga.fatherId === me.id, FB.characterResidence(s, kinga)]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    parents:[true, true, true, 1235, true, 1213],
    founder:[true, true, 907, 13],
    coloman:[true, true, false, 'zagreb'],
    halfSiblings:[true, 'half_sibling', false, 'zaragoza', true, 'half_sibling', false, 'venezia'],
    children:7,
    kinga:[true, 'krakow']
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Yaroslav opens inside the Rurikid tree from Rurik and Vsevolod the Big Nest', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'yaroslav_1241', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_vladimir_1241_authored_' + id]; };
      const vsevolod = byLocal('vsevolod_iii'), maria = byLocal('maria_shvarnovna'), rurik = byLocal('rurik');
      const yuri = byLocal('yuri_ii'), svyatoslav = byLocal('svyatoslav_iii'), ivan = byLocal('ivan_starodubsky');
      const uglich = byLocal('vladimir_uglich'), alexander = byLocal('alexander'), andrei = byLocal('andrei');
      return {
        parents:[me.fatherId === vsevolod.id, me.motherId === maria.id, vsevolod.dead, vsevolod.died, maria.dead, maria.died],
        founder:[s.player.houseFounderId === rurik.id, rurik.dead, rurik.died, FB.houseLineDepthOf(s, me)],
        brothers:[
          yuri.fatherId === vsevolod.id, yuri.dead, yuri.died,
          svyatoslav.fatherId === vsevolod.id, FB.isHouseholdCharacter(s, svyatoslav.id),
          ivan.fatherId === vsevolod.id, FB.isHouseholdCharacter(s, ivan.id)
        ],
        nephew:[uglich.dead, FB.kinOf(s).byId[uglich.id], FB.isHouseholdCharacter(s, uglich.id), FB.characterResidence(s, uglich)],
        sons:[
          me.childrenIds.length,
          alexander.fatherId === me.id, FB.characterResidence(s, alexander),
          andrei.fatherId === me.id, FB.characterResidence(s, andrei)
        ]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    parents:[true, true, true, 1212, true, 1206],
    founder:[true, true, 879, 10],
    brothers:[true, true, 1238, true, false, true, false],
    nephew:[false, 'Nephew', false, 'rostov'],
    sons:[6, true, 'rostov', true, 'suzdal']
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Alexander shares the same Rurikid tree with Andrei as a sibling outside his household', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'alexander_1241', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_vladimir_1241_authored_' + id]; };
      const yaroslav = byLocal('ruler'), feodosia = byLocal('feodosia'), wife = byLocal('alexander_wife');
      const andrei = byLocal('andrei'), vsevolod = byLocal('vsevolod_iii'), rurik = byLocal('rurik');
      const svyatoslav = FB.authoredRoyalMemberSnapshot(s, 'vladimir_1241', 'svyatoslav_iii'), vasily = byLocal('vasily_kostroma');
      return {
        parents:[me.fatherId === yaroslav.id, me.motherId === feodosia.id, yaroslav.fatherId === vsevolod.id],
        founder:[s.player.houseFounderId === rurik.id, FB.houseLineDepthOf(s, me)],
        andrei:[andrei.fatherId === me.fatherId, andrei.motherId === me.motherId, FB.kinOf(s).byId[andrei.id], FB.isHouseholdCharacter(s, andrei.id), FB.characterResidence(s, andrei)],
        otherKin:[
          vasily.fatherId === me.fatherId, FB.isHouseholdCharacter(s, vasily.id),
          FB.isHouseholdCharacter(s, yaroslav.id), !!svyatoslav && svyatoslav.alive && svyatoslav.charId === null
        ],
        household:[FB.isHouseholdCharacter(s, feodosia.id), FB.isHouseholdCharacter(s, wife.id)],
        kinPrefix:Object.keys(s.chars).filter(function (id) { return id.indexOf('kin_') === 0; }).length
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    parents:[true, true, true],
    founder:[true, 11],
    andrei:[true, true, 'Brother', false, 'suzdal'],
    otherKin:[true, false, false, true],
    household:[true, true],
    kinPrefix:0
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Frederick II opens inside the Hohenstaufen line with Henry (VII) alive in prison and cousins abroad', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'frederick_1241', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_hre_1241_authored_' + id]; };
      const henryVi = byLocal('henry_vi'), constance = byLocal('constance_sicily');
      const barbarossa = byLocal('barbarossa'), founder = byLocal('frederick_swabia_i');
      const henryVii = byLocal('henry_vii'), kunigunde = byLocal('kunigunde_bohemia'), elisabeth = byLocal('elisabeth_castile');
      const enzio = byLocal('enzio'), conrad = byLocal('conrad');
      return {
        parents:[me.fatherId === henryVi.id, me.motherId === constance.id, henryVi.fatherId === barbarossa.id, barbarossa.dead, barbarossa.died],
        founder:[s.player.houseFounderId === founder.id, founder.dead, founder.died, FB.houseLineDepthOf(s, me)],
        henryVii:[henryVii.dead, henryVii.fatherId === me.id, FB.characterResidence(s, henryVii)],
        cousins:[
          kunigunde.dead, FB.kinOf(s).byId[kunigunde.id], FB.isHouseholdCharacter(s, kunigunde.id), FB.characterResidence(s, kunigunde),
          elisabeth.dead, FB.kinOf(s).byId[elisabeth.id], FB.isHouseholdCharacter(s, elisabeth.id), FB.characterResidence(s, elisabeth)
        ],
        children:[me.childrenIds.length, FB.characterResidence(s, conrad), FB.characterResidence(s, enzio)]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    parents:[true, true, true, true, 1190],
    founder:[true, true, 1105, 5],
    henryVii:[false, true, 'cosenza'],
    cousins:[false, 'Cousin', false, 'praha', false, 'Cousin', false, 'burgos'],
    children:[9, 'frankfurt', 'sassari']
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Henry the Pious opens inside the Piast line with Henry the Bearded, Hedwig, Gertrude and all ten children', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'henry_pious_1241', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_silesia_1241_authored_' + id]; };
      const bearded = byLocal('henry_bearded'), hedwig = byLocal('hedwig'), founder = byLocal('mieszko_i');
      const sister = byLocal('gertrude_sister'), gertrudeD = byLocal('gertrude_daughter'), constanceD = byLocal('constance_daughter');
      return {
        parents:[me.fatherId === bearded.id, me.motherId === hedwig.id, bearded.dead, bearded.died, hedwig.dead, FB.isHouseholdCharacter(s, hedwig.id)],
        founder:[s.player.houseFounderId === founder.id, founder.dead, founder.died, FB.houseLineDepthOf(s, me)],
        sister:[sister.fatherId === bearded.id, sister.motherId === hedwig.id, FB.isHouseholdCharacter(s, sister.id)],
        children:[me.childrenIds.length, FB.characterResidence(s, gertrudeD), FB.characterResidence(s, constanceD)]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    parents:[true, true, true, 1238, false, false],
    founder:[true, true, 992, 10],
    sister:[true, true, false],
    children:[10, 'plock', 'gniezno']
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
