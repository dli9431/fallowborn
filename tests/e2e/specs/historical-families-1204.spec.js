'use strict';
/* 1204 historical families and the three church rulers (Innocent III 1204,
   Konrad of Hochstaden 1241 and Judenta of Hagenbuch 1241): attested trees,
   cross-realm kin links without duplication, separate residences outside the
   household, plural wives, and church officeFamily filler under declared parents. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { startParityGame } = require('../support/game/parity');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/model.js', 'js/util.js',
  'js/save.js', 'js/save_v4.js', 'js/items.js', 'js/economy.js', 'js/royal_settlements.js', 'js/story_courts.js',
  'data/starts_laskaris_1204.js', 'data/starts_church_rulers.js', 'data/bookmark_1204.js',
  'data/bookmark_1204_terrain.js', 'data/bookmark_church_rulers.js', 'data/bookmark_1241.js',
  'data/map_data.js', 'data/bookmarks.js'
]);

test.describe.configure({ mode:'parallel' });

async function roundTrip(page) {
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
}

test('1204 and church ruler revisions validate and familyPresets.standard descriptions agree with the data', async function ({ page }, info) {
  await openGame(page, info);
  const check = await page.evaluate(function () {
    const revs1204 = FB.bookmarkRevisions('1204', FBDATA.bookmarks['1204']).map(function (bm) {
      return { id:bm.revision, errors:FB.validateBookmark(bm) };
    });
    const bm1241 = FB.bookmark('1241', 'church_rulers_v1');
    const errs1241 = FB.validateBookmark(bm1241);
    const descs = {};
    ['laskaris_1204', 'baldwin_1204', 'muhammad_1204', 'innocent_1204', 'konrad_cologne_1241', 'judenta_zurich_1241']
      .forEach(function (id) {
        const sc = FBDATA.startScenarios.find(function (row) { return row.id === id; });
        descs[id] = sc && sc.familyPresets && sc.familyPresets.standard && sc.familyPresets.standard.desc;
      });
    const familyFaults = {
      innocent_1204:FB.startFamilyFaults(FBDATA.startScenarios.find(function (r) { return r.id === 'innocent_1204'; }), FB.bookmark('1204')),
      konrad_cologne_1241:FB.startFamilyFaults(FBDATA.startScenarios.find(function (r) { return r.id === 'konrad_cologne_1241'; }), bm1241),
      judenta_zurich_1241:FB.startFamilyFaults(FBDATA.startScenarios.find(function (r) { return r.id === 'judenta_zurich_1241'; }), bm1241)
    };
    return { revs1204:revs1204, errs1241:errs1241, descs:descs, familyFaults:familyFaults };
  });
  expect(check.revs1204.length).toBeGreaterThan(1);
  for (const row of check.revs1204) expect(row.errors, row.id).toEqual([]);
  expect(check.errs1241).toEqual([]);
  expect(check.familyFaults).toEqual({ innocent_1204:[], konrad_cologne_1241:[], judenta_zurich_1241:[] });
  expect(check.descs.laskaris_1204).toContain('Anna Angelina');
  expect(check.descs.laskaris_1204).toContain('Constantine');
  expect(check.descs.laskaris_1204).toContain('Alexios III');
  expect(check.descs.baldwin_1204).toContain('Henry');
  expect(check.descs.baldwin_1204).toContain('Marie of Champagne');
  expect(check.descs.baldwin_1204).toContain('Joan');
  expect(check.descs.muhammad_1204).toContain('Terken Khatun');
  expect(check.descs.muhammad_1204).toContain('Jalal al-Din');
  expect(check.descs.innocent_1204).toContain('Richard');
  expect(check.descs.innocent_1204).toContain('Trasimund');
  expect(check.descs.innocent_1204).toContain('Claricia Scotti');
  expect(check.descs.konrad_cologne_1241).toContain('Lothar I');
  expect(check.descs.konrad_cologne_1241).toContain('Mathilde of Vianden');
  expect(check.descs.judenta_zurich_1241).toContain('Zürich');
});

test('Theodore Laskaris opens inside the Laskaris family linked across realms to the Angeloi without duplicates', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1204', scenario:'laskaris_1204', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byNicaea = function (id) { return s.chars['ro_nicaea_1204_authored_' + id]; };
      const byThess = function (id) { return s.chars['ro_thessalonica_1204_authored_' + id]; };
      const manuel = byNicaea('manuel_laskaris'), ioanna = byNicaea('ioanna_karatzaina');
      const anna = byNicaea('anna_angelina'), irene = byNicaea('irene_laskarina');
      const alexiosIII = FB.realmRulerCharacterSnapshot(s, 'thessalonica_1204');
      const euphrosyne = byThess('euphrosyne_kamatera');
      const constantine = byThess('constantine_angelos');
      const michael = FB.realmRulerCharacterSnapshot(s, 'epirus_1204');
      const baldwin = FB.realmRulerCharacterSnapshot(s, 'latin_1204');
      const johnCompact = s.realms.thessalonica_1204.succession.members.royal_thessalonica_1204_authored_john_doukas;
      const sibs = FB.siblingsOf(s, me).map(function (c) { return c.name; }).sort();
      return {
        me:[me.id, me.name, me.dyn, me.fatherId === manuel.id, me.motherId === ioanna.id],
        founder:s.player.houseFounderId === manuel.id,
        depth:FB.houseLineDepthOf(s, me),
        parentsDead:manuel.dead === true && ioanna.dead === true,
        sibs:sibs,
        anna:anna && [anna.name, me.spouseId === anna.id, anna.spouseId === me.id,
          anna.fatherId === alexiosIII.id, anna.motherId === euphrosyne.id,
          FB.isHouseholdCharacter(s, anna.id), FB.characterResidence(s, anna)],
        irene:irene && [irene.name, irene.fatherId === me.id, irene.motherId === anna.id,
          FB.isHouseholdCharacter(s, irene.id)],
        crossRealm:[
          Object.values(s.chars).filter(function (c) { return c.name === 'Alexios III Angelos'; }).length,
          !s.chars.ro_nicaea_1204_authored_alexios_iii,
          alexiosIII.childrenIds.indexOf(anna.id) >= 0,
          !!constantine && constantine.dead === true,
          !byThess('john_doukas') && !!johnCompact && johnCompact.alive === false &&
            johnCompact.fatherId === 'royal_thessalonica_1204_authored_constantine_angelos' && !!michael
        ],
        noBaldwinInLaw:!!baldwin && !FB.kinOf(s).byId[baldwin.id] &&
          FB.kinshipDegreeSnapshot(s, me, baldwin) === 'unrelated' &&
          FB.kinshipDegreeSnapshot(s, anna, baldwin) === 'unrelated'
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['ro_nicaea_1204_authored_ruler', 'Theodore Laskaris', 'Laskaris', true, true],
    founder:true, depth:2, parentsDead:true,
    sibs:['Alexios Laskaris', 'Constantine Laskaris', 'George Laskaris', 'Isaac Laskaris', 'Manuel Laskaris', 'Michael Laskaris'],
    anna:['Anna Angelina', true, true, true, true, true, 'nicaea'],
    irene:['Irene Laskarina', true, true, true],
    crossRealm:[1, true, true, true, true],
    noBaldwinInLaw:true
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
  expect(await page.evaluate(function () {
    const s = FB.state;
    const john = FB.materializeRoyalMember(s, 'thessalonica_1204', 'royal_thessalonica_1204_authored_john_doukas', { genealogy:true });
    const michael = FB.realmRulerCharacterSnapshot(s, 'epirus_1204');
    return {
      johnId:john && john.id,
      johnParents:[john && john.fatherId, john && john.motherId],
      michaelFather:michael && michael.fatherId
    };
  })).toEqual({
    johnId:'ro_thessalonica_1204_authored_john_doukas',
    johnParents:['ro_thessalonica_1204_authored_constantine_angelos', 'ro_thessalonica_1204_authored_theodora_komnene'],
    michaelFather:'ro_thessalonica_1204_authored_john_doukas'
  });
});

test('Baldwin of Flanders opens under the Flanders-Hainaut tree with Marie at Acre and daughters in Flanders outside the household', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1204', scenario:'baldwin_1204', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLatin = function (id) { return s.chars['ro_latin_1204_authored_' + id]; };
      const father = byLatin('baldwin_v_hainaut'), mother = byLatin('margaret_flanders');
      const founder = byLatin('baldwin_i_flanders');
      const henry = byLatin('henry_flanders'), philip = byLatin('philip_namur');
      const isabella = byLatin('isabella_hainaut');
      const marie = byLatin('marie_champagne'), joan = byLatin('joan_flanders'), margaret = byLatin('margaret_constantinople');
      const marieFrance = byLatin('marie_france'), louisVII = s.chars.ro_france_1204_authored_louis_vii;
      const household = FB.householdMembers(s).map(function (c) { return c.id; });
      return {
        me:[me.id, me.name, me.dyn, me.fatherId === father.id, me.motherId === mother.id],
        founder:s.player.houseFounderId === founder.id,
        depth:FB.houseLineDepthOf(s, me),
        parentsDead:[father.dead, father.died, mother.dead, mother.died],
        isabella:[isabella.dead, isabella.died, isabella.fatherId === father.id],
        henry:[henry.dead, FB.siblingsOf(s, me).some(function (c) { return c.id === henry.id; }),
          FB.characterResidence(s, henry)],
        philip:[philip.dead, FB.siblingsOf(s, me).some(function (c) { return c.id === philip.id; }),
          FB.characterResidence(s, philip)],
        marie:[me.spouseId === marie.id, marie.spouseId === me.id,
          FB.characterResidence(s, marie), FB.livesOutsideHousehold(s, marie.id),
          FB.isHouseholdCharacter(s, marie.id), household.indexOf(marie.id) >= 0],
        daughters:[joan, margaret].map(function (d) {
          return [d.name, d.fatherId === me.id, d.motherId === marie.id,
            FB.characterResidence(s, d), FB.livesOutsideHousehold(s, d.id),
            FB.isHouseholdCharacter(s, d.id), household.indexOf(d.id) >= 0];
        }),
        capetianLink:[!!louisVII && louisVII.dead === true, marieFrance.fatherId === louisVII.id,
          Object.values(s.chars).filter(function (c) { return c.name === 'Louis VII'; }).length]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['ro_latin_1204_authored_ruler', 'Baldwin of Flanders', 'Flanders', true, true],
    founder:true, depth:13,
    parentsDead:[true, 1195, true, 1194],
    isabella:[true, 1190, true],
    henry:[false, true, 'constantinople'],
    philip:[false, true, 'ghent'],
    marie:[true, true, 'acre', true, false, false],
    daughters:[
      ['Joan of Flanders', true, true, 'ghent', true, false, false],
      ['Margaret of Flanders', true, true, 'ghent', true, false, false]
    ],
    capetianLink:[true, true, 1]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Muhammad II opens in the Anushtegin line with Terken Khatun, two wives and Jalal al-Din at Merv outside the household', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1204', scenario:'muhammad_1204', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byKhw = function (id) { return s.chars['ro_khwarazm_1204_authored_' + id]; };
      const tekish = byKhw('tekish'), terken = byKhw('terken_khatun'), founder = byKhw('anushtegin');
      const qipchaq = byKhw('qipchaq_wife'), ay = byKhw('ay_chichak');
      const jalal = byKhw('jalal_al_din'), ozlagh = byKhw('ozlagh_shah'), pirshah = byKhw('ghiyath_al_din_pirshah');
      const ali = byKhw('ali_shah'), yunus = byKhw('yunus_khan');
      const spouses = FB.spousesOf(s, me).map(function (c) { return c.id; });
      return {
        me:[me.id, me.name, me.dyn, me.fatherId === tekish.id, me.motherId === terken.id],
        founder:s.player.houseFounderId === founder.id,
        depth:FB.houseLineDepthOf(s, me),
        tekish:[tekish.dead, tekish.died],
        terken:[terken.dead, FB.characterResidence(s, terken)],
        brothers:[ali, yunus].map(function (b) {
          return [b.name, FB.siblingsOf(s, me).some(function (c) { return c.id === b.id; }), FB.characterResidence(s, b)];
        }),
        wives:[spouses, me.spouseId === qipchaq.id, qipchaq.spouseId === me.id, ay.spouseId === me.id,
          FB.isHouseholdCharacter(s, qipchaq.id), FB.livesOutsideHousehold(s, ay.id), FB.isHouseholdCharacter(s, ay.id)],
        sons:[
          [jalal.name, jalal.fatherId === me.id, jalal.motherId === ay.id, FB.characterResidence(s, jalal),
            FB.livesOutsideHousehold(s, jalal.id), FB.isHouseholdCharacter(s, jalal.id)],
          [ozlagh.name, ozlagh.fatherId === me.id, ozlagh.motherId === qipchaq.id, FB.characterResidence(s, ozlagh),
            FB.livesOutsideHousehold(s, ozlagh.id), FB.isHouseholdCharacter(s, ozlagh.id)],
          [pirshah.name, pirshah.fatherId === me.id, FB.characterResidence(s, pirshah),
            FB.livesOutsideHousehold(s, pirshah.id), FB.isHouseholdCharacter(s, pirshah.id)]
        ]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['ro_khwarazm_1204_authored_ruler', 'Muhammad II', 'Anushtegin', true, true],
    founder:true, depth:6,
    tekish:[true, 1200],
    terken:[false, 'gurganj_district'],
    brothers:[
      ['Taj al-Din Ali Shah', true, 'nishapur'],
      ['Yunus Khan', true, 'rayy']
    ],
    wives:[['ro_khwarazm_1204_authored_qipchaq_wife', 'ro_khwarazm_1204_authored_ay_chichak'],
      true, true, true, true, true, false],
    sons:[
      ['Jalal al-Din', true, true, 'merv', true, false],
      ['Ozlagh Shah', true, true, 'gurganj_district', false, true],
      ['Ghiyath al-Din Pirshah', true, 'rayy', true, false]
    ]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Innocent III opens with Trasimund, Claricia Scotti, Richard and the generated Conti nephews under them', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'1204', scenario:'innocent_1204', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const dad = s.chars.kin_innocent_1204_trasimund, mom = s.chars.kin_innocent_1204_claricia;
      const richard = s.chars.kin_innocent_1204_richard;
      const sibs = Object.values(s.chars).filter(function (c) {
        return c.id !== me.id && c.fatherId === dad.id && c.motherId === mom.id;
      });
      const sibIds = sibs.map(function (c) { return c.id; });
      const nephews = Object.values(s.chars).filter(function (c) {
        return sibIds.indexOf(c.fatherId) >= 0 || sibIds.indexOf(c.motherId) >= 0;
      });
      return {
        me:[me.name, me.dyn, me.fatherId === dad.id, me.motherId === mom.id],
        founder:s.player.houseFounderId === dad.id,
        depth:FB.houseLineDepthOf(s, me),
        parents:[dad.name, dad.dead, mom.name, mom.dead],
        richard:richard && [richard.name, richard.dead, richard.fatherId === dad.id, richard.motherId === mom.id,
          FB.characterResidence(s, richard), FB.siblingsOf(s, me).some(function (c) { return c.id === richard.id; })],
        counts:[sibs.length, nephews.length, nephews.filter(function (c) { return c.role === 'priest'; }).length]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Innocent III', 'Conti', true, true],
    founder:true, depth:2,
    parents:['Trasimund', true, 'Claricia Scotti', true],
    richard:['Richard', false, true, true, 'roma', true],
    counts:[3, 4, 1]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Konrad of Hochstaden opens under Lothar I and Mathilde of Vianden with named siblings and generated nephews', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'1241', scenario:'konrad_cologne_1241', declaredOpening:true, revision:'church_rulers_v1' });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const dad = s.chars.kin_konrad_cologne_1241_lothar_i, mom = s.chars.kin_konrad_cologne_1241_mathilde_vianden;
      const founder = s.chars.kin_konrad_cologne_1241_dietrich_are;
      const sibs = Object.values(s.chars).filter(function (c) {
        return c.id !== me.id && c.fatherId === dad.id && c.motherId === mom.id;
      });
      const named = ['lothar_ii', 'gerhard_hochstaden', 'friedrich_hochstaden', 'mathilde_hochstaden', 'elisabeth_hochstaden', 'margareta_hochstaden']
        .map(function (id) { return s.chars['kin_konrad_cologne_1241_' + id]; });
      const sibIds = sibs.map(function (c) { return c.id; });
      const young = Object.values(s.chars).filter(function (c) {
        return sibIds.indexOf(c.fatherId) >= 0 || sibIds.indexOf(c.motherId) >= 0;
      });
      return {
        me:[me.name, me.dyn, me.fatherId === dad.id, me.motherId === mom.id],
        founder:s.player.houseFounderId === founder.id,
        depth:FB.houseLineDepthOf(s, me),
        parents:[dad.name, dad.died, mom.name, mom.died],
        named:named.map(function (c) { return [c.name, !c.dead, c.fatherId === dad.id, c.motherId === mom.id, FB.characterResidence(s, c)]; }),
        counts:[sibs.length, young.length, sibs.filter(function (c) { return c.role === 'priest'; }).length]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Konrad of Hochstaden', 'of Hochstaden', true, true],
    founder:true, depth:3,
    parents:['Lothar I of Are-Hochstaden', 1215, 'Mathilde of Vianden', 1241],
    named:[
      ['Lothar II of Hochstaden', true, true, true, 'cologne'],
      ['Gerhard of Hochstaden', true, true, true, 'cologne'],
      ['Friedrich of Hochstaden', true, true, true, 'cologne'],
      ['Mathilde of Hochstaden', true, true, true, 'cologne'],
      ['Elisabeth of Hochstaden', true, true, true, 'cologne'],
      ['Margareta of Hochstaden', true, true, true, 'cologne']
    ],
    counts:[9, 3, 1]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Judenta of Hagenbuch opens with generated parents and the officeFamily brother, nun sister, nephew and niece under them', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'1241', scenario:'judenta_zurich_1241', declaredOpening:true, revision:'church_rulers_v1' });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const dad = s.chars.kin_judenta_zurich_1241_father, mom = s.chars.kin_judenta_zurich_1241_mother;
      const sibs = Object.values(s.chars).filter(function (c) {
        return c.id !== me.id && c.fatherId === dad.id && c.motherId === mom.id;
      });
      const sibIds = sibs.map(function (c) { return c.id; });
      const young = Object.values(s.chars).filter(function (c) {
        return sibIds.indexOf(c.fatherId) >= 0 || sibIds.indexOf(c.motherId) >= 0;
      });
      return {
        me:[me.name, me.dyn, me.fatherId === dad.id, me.motherId === mom.id],
        founder:s.player.houseFounderId === me.id,
        depth:FB.houseLineDepthOf(s, me),
        parents:[dad.generated, dad.dead, mom.generated, mom.dead],
        counts:[sibs.length, young.length, sibs.concat(young).filter(function (c) { return c.role === 'monk'; }).length]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Judenta of Hagenbuch', 'of Hagenbuch', true, true],
    founder:true, depth:1,
    parents:[true, true, true, true],
    counts:[2, 2, 2]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
