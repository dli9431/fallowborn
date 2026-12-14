'use strict';
/* 568 historical ruler families: the Merovingian brothers across Austrasia,
   Neustria and Burgundy, Justin II's Justinian dynasty and Khosrow I's
   Sasanian dynasty in frankish_courts_v2 and eastern_courts_v3. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { injectBrowserHarness } = require('../support/game/browser-harness');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/bookmark_manifest.js', 'data/bookmark_568.js',
  'data/bookmark_568_identities.js', 'data/bookmark_568_composition.js',
  'data/bookmark_568_scaffold_a.js', 'data/bookmark_568_scaffold_b.js',
  'data/bookmark_568_scaffold_c.js', 'data/bookmark_568_scaffold_d.js',
  'data/starts_rulers_568.js', 'data/starts_rulers_568_east.js',
  'data/story_ruler_agendas_568.js', 'data/story_ruler_agendas_568_east.js',
  'js/starts.js', 'js/main.js', 'js/world.js', 'js/royal_settlements.js',
  'js/model.js', 'js/economy.js', 'js/items.js', 'js/save.js', 'js/save_v4.js'
]);

test.describe.configure({ mode:'parallel' });

async function roundTrip(page) {
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
}

test('568 revisions declare valid historical families and matching preset copy', async function ({ page }, info) {
  await openGame(page, info);
  const check = await page.evaluate(function () {
    const before = JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter()]);
    const old = FB.bookmark('568', 'migration_v1');
    const frankish = FB.bookmark('568', 'frankish_courts_v2');
    const full = FB.bookmark('568', 'eastern_courts_v3');
    const faults = [old, frankish, full].map(function (rev) { return FB.validateBookmark(rev); });
    const ids = ['austrasia_568', 'neustria_568', 'burgundy_568', 'east_568', 'sasanian_568'];
    const summary = function (rev) {
      return ids.map(function (id) {
        const r = rev.realms.find(function (row) { return row.id === id; });
        return { id:id, dynasty:r.royalCourt.dynasty || null, founder:r.royalCourt.founderId || null,
          members:r.royalCourt.members.length, spouse:r.royalCourt.spouseId };
      });
    };
    const descs = ['sigebert_568', 'chilperic_568', 'guntram_568', 'justin_568', 'khosrow_568'].map(function (id) {
      return FBDATA.startScenarios.find(function (s) { return s.id === id; }).familyPresets.standard.desc;
    });
    return { faults:faults, old:summary(old), frankish:summary(frankish), full:summary(full),
      descs:descs, pure:before === JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter()]) };
  });
  expect(check.faults).toEqual([[], [], []]);
  expect(check.pure).toBe(true);
  expect(check.old).toEqual([
    { id:'austrasia_568', dynasty:null, founder:null, members:0, spouse:null },
    { id:'neustria_568', dynasty:null, founder:null, members:0, spouse:null },
    { id:'burgundy_568', dynasty:null, founder:null, members:0, spouse:null },
    { id:'east_568', dynasty:null, founder:null, members:0, spouse:null },
    { id:'sasanian_568', dynasty:'Sasanian', founder:null, members:0, spouse:undefined }
  ]);
  expect(check.frankish).toEqual([
    { id:'austrasia_568', dynasty:'Merovingian', founder:'merovech', members:16, spouse:'brunhild' },
    { id:'neustria_568', dynasty:'Merovingian', founder:'merovech', members:8, spouse:null },
    { id:'burgundy_568', dynasty:'Merovingian', founder:'merovech', members:8, spouse:'austregild' },
    { id:'east_568', dynasty:null, founder:null, members:0, spouse:null },
    { id:'sasanian_568', dynasty:'Sasanian', founder:null, members:0, spouse:undefined }
  ]);
  expect(check.full).toEqual([
    { id:'austrasia_568', dynasty:'Merovingian', founder:'merovech', members:16, spouse:'brunhild' },
    { id:'neustria_568', dynasty:'Merovingian', founder:'merovech', members:8, spouse:null },
    { id:'burgundy_568', dynasty:'Merovingian', founder:'merovech', members:8, spouse:'austregild' },
    { id:'east_568', dynasty:'Justinian', founder:'justin_elder', members:17, spouse:'sophia' },
    { id:'sasanian_568', dynasty:'Sasanian', founder:'sasan', members:19, spouse:null }
  ]);
  expect(check.descs[0]).toContain('Brunhild');
  expect(check.descs[0]).toContain('Guntram');
  expect(check.descs[0]).toContain('Chilperic');
  expect(check.descs[1]).toContain('Theudebert');
  expect(check.descs[1]).toContain('Le Mans');
  expect(check.descs[2]).toContain('Austregild');
  expect(check.descs[2]).toContain('Chlothar');
  expect(check.descs[3]).toContain('Sophia');
  expect(check.descs[3]).toContain('Arabia');
  expect(check.descs[3]).toContain('Vigilantia');
  expect(check.descs[4]).toContain('Hormizd');
  expect(check.descs[4]).toContain('Kavad I');
});

test('Sigebert I opens inside the Merovingian tree linked to brothers Chilperic and Guntram', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'568', scenario:'sigebert_568', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const a = function (id) { return s.chars['ro_austrasia_568_authored_' + id]; };
      const chilperic = s.chars.ro_neustria_568_authored_ruler;
      const guntram = s.chars.ro_burgundy_568_authored_ruler;
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort();
      const compactOther = ['east_568', 'sasanian_568'].every(function (rid) {
        const realm = FB.campaignBookmark(s).realms.find(function (r) { return r.id === rid; });
        return realm.royalCourt.members.every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, rid, m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      });
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        chlothar:[a('chlothar').dead, a('chlothar').died],
        clovis:[a('clovis').dead, a('clovis').died, a('clovis').fatherId],
        brunhild:[a('brunhild').spouseId, FB.isHouseholdCharacter(s, a('brunhild').id), FB.livesOutsideHousehold(s, a('brunhild').id)],
        bertha:[FB.characterResidence(s, a('bertha')), FB.isHouseholdCharacter(s, a('bertha').id)],
        brothers:[chilperic.fatherId, guntram.fatherId, guntram.motherId],
        siblings:siblingIds,
        once:[Object.values(s.chars).filter(function (c) { return c.name === 'Chlothar I'; }).length,
          Object.values(s.chars).filter(function (c) { return c.name === 'Chilperic I' && !c.dead; }).length,
          Object.values(s.chars).filter(function (c) { return c.name === 'Guntram' && !c.dead; }).length],
        treeContains:[a('merovech').id, a('clovis').id, chilperic.id, guntram.id, a('bertha').id].every(function (id) {
          return treeIds.indexOf(id) >= 0;
        }),
        compactOther:compactOther,
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Sigebert I', 'Merovingian', 'ro_austrasia_568_authored_chlothar', 'ro_austrasia_568_authored_ingund', 'ro_austrasia_568_authored_brunhild'],
    founder:'ro_austrasia_568_authored_merovech',
    depth:5,
    chlothar:[true, 561],
    clovis:[true, 511, 'ro_austrasia_568_authored_childeric'],
    brunhild:['ro_austrasia_568_authored_ruler', true, false],
    bertha:['tours', false],
    brothers:['ro_austrasia_568_authored_chlothar', 'ro_austrasia_568_authored_chlothar', 'ro_austrasia_568_authored_ingund'],
    siblings:['ro_austrasia_568_authored_charibert', 'ro_austrasia_568_authored_chramn', 'ro_burgundy_568_authored_ruler', 'ro_neustria_568_authored_ruler'],
    once:[1, 1, 1],
    treeContains:true,
    compactOther:true,
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Chilperic I links to the shared Merovingian tree and keeps Audovera and his sons at Le Mans outside his household', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'568', scenario:'chilperic_568', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const n = function (id) { return s.chars['ro_neustria_568_authored_' + id]; };
      const sigebert = s.chars.ro_austrasia_568_authored_ruler;
      const guntram = s.chars.ro_burgundy_568_authored_ruler;
      const household = FB.householdMembers(s).map(function (c) { return c.id; });
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort();
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        aregund:[FB.characterResidence(s, n('aregund')), FB.isHouseholdCharacter(s, n('aregund').id)],
        audovera:[n('audovera').spouseId, FB.characterResidence(s, n('audovera')), FB.isHouseholdCharacter(s, n('audovera').id)],
        sons:['theudebert', 'merovech_son', 'clovis_son'].map(function (id) {
          const son = n(id);
          return [son.fatherId === me.id, son.motherId === n('audovera').id, FB.characterResidence(s, son),
            FB.livesOutsideHousehold(s, son.id), FB.isHouseholdCharacter(s, son.id), household.indexOf(son.id) >= 0];
        }),
        siblings:siblingIds,
        once:[!s.chars.ro_neustria_568_authored_chlothar, !s.chars.ro_neustria_568_authored_merovech,
          Object.values(s.chars).filter(function (c) { return c.name === 'Chlothar I'; }).length,
          !s.chars.ro_austrasia_568_authored_theuderic],
        treeContains:[sigebert.id, guntram.id, s.chars.ro_austrasia_568_authored_clovis.id,
          s.chars.ro_austrasia_568_authored_charibert.id, n('theudebert').id].every(function (id) {
          return treeIds.indexOf(id) >= 0;
        }),
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Chilperic I', 'Merovingian', 'ro_austrasia_568_authored_chlothar', 'ro_neustria_568_authored_aregund', null],
    founder:'ro_austrasia_568_authored_merovech',
    depth:5,
    aregund:['paris', false],
    audovera:[null, 'le_mans', false],
    sons:[
      [true, true, 'le_mans', true, false, false],
      [true, true, 'le_mans', true, false, false],
      [true, true, 'le_mans', true, false, false]
    ],
    siblings:['ro_austrasia_568_authored_charibert', 'ro_austrasia_568_authored_ruler', 'ro_burgundy_568_authored_ruler'],
    once:[true, true, 1, true],
    treeContains:true,
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Guntram links to Sigebert and Chilperic through Chlothar I and keeps Austregild and his son at Lyon', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'568', scenario:'guntram_568', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const g = function (id) { return s.chars['ro_burgundy_568_authored_' + id]; };
      const household = FB.householdMembers(s).map(function (c) { return c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort();
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        gundobad:[g('gundobad').dead, g('gundobad').died],
        austregild:[g('austregild').spouseId, FB.characterResidence(s, g('austregild')),
          FB.livesOutsideHousehold(s, g('austregild').id), household.indexOf(g('austregild').id) >= 0],
        son:[g('chlothar_son').fatherId, g('chlothar_son').motherId, FB.characterResidence(s, g('chlothar_son')),
          FB.livesOutsideHousehold(s, g('chlothar_son').id), household.indexOf(g('chlothar_son').id) >= 0],
        siblings:siblingIds,
        once:[!s.chars.ro_burgundy_568_authored_chlothar, !s.chars.ro_burgundy_568_authored_ingund,
          Object.values(s.chars).filter(function (c) { return c.name === 'Chlothar I'; }).length],
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Guntram', 'Merovingian', 'ro_austrasia_568_authored_chlothar', 'ro_austrasia_568_authored_ingund', 'ro_burgundy_568_authored_austregild'],
    founder:'ro_austrasia_568_authored_merovech',
    depth:5,
    gundobad:[true, 566],
    austregild:['ro_burgundy_568_authored_ruler', 'lyon', true, false],
    son:['ro_burgundy_568_authored_ruler', 'ro_burgundy_568_authored_austregild', 'lyon', true, false],
    siblings:['ro_austrasia_568_authored_charibert', 'ro_austrasia_568_authored_ruler', 'ro_neustria_568_authored_ruler'],
    once:[true, true, 1],
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Justin II opens inside the Justinian dynasty with Vigilantia, Justinian I, Sophia and Arabia', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'568', scenario:'justin_568', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = function (id) { return s.chars['ro_east_568_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort();
      const compactOther = ['austrasia_568', 'sasanian_568'].every(function (rid) {
        const realm = FB.campaignBookmark(s).realms.find(function (r) { return r.id === rid; });
        return realm.royalCourt.members.every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, rid, m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      });
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        justinian:[c('justinian_i').dead, c('justinian_i').died, c('justinian_i').motherId === c('vigilantia').motherId],
        justinI:[c('justin_i').dead, c('justin_i').died],
        vigilantia:[c('vigilantia').dead, FB.characterResidence(s, c('vigilantia'))],
        sophia:[c('sophia').spouseId, FB.isHouseholdCharacter(s, c('sophia').id)],
        arabia:[c('arabia').fatherId, c('arabia').motherId, c('arabia').spouseId, FB.isHouseholdCharacter(s, c('arabia').id)],
        baduarius:[c('baduarius').spouseId, c('baduarius').dead],
        siblings:siblingIds,
        treeContains:[c('justin_i').id, c('justinian_i').id, c('arabia').id, c('justinian_general').id, c('germanus_postumus').id].every(function (id) {
          return treeIds.indexOf(id) >= 0;
        }),
        compactOther:compactOther,
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Justin II', 'Justinian', 'ro_east_568_authored_dulcissimus', 'ro_east_568_authored_vigilantia', 'ro_east_568_authored_sophia'],
    founder:'ro_east_568_authored_justin_elder',
    depth:4,
    justinian:[true, 565, true],
    justinI:[true, 527],
    vigilantia:[false, 'constantinople'],
    sophia:['ro_east_568_authored_ruler', true],
    arabia:['ro_east_568_authored_ruler', 'ro_east_568_authored_sophia', 'ro_east_568_authored_baduarius', false],
    baduarius:['ro_east_568_authored_arabia', false],
    siblings:['ro_east_568_authored_marcellus', 'ro_east_568_authored_praejecta'],
    treeContains:true,
    compactOther:true,
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Khosrow I opens inside the Sasanian dynasty with Kavad I, Hormizd IV and Yazdandar', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'568', scenario:'khosrow_568', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = function (id) { return s.chars['ro_sasanian_568_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort();
      return {
        me:[me.name, me.dyn, me.fatherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        kavad:[c('kavad').dead, c('kavad').died, c('kavad').fatherId],
        anoshazad:[c('anoshazad').dead, c('anoshazad').died],
        hormizd:[c('hormizd').dead, c('hormizd').fatherId, FB.isHouseholdCharacter(s, c('hormizd').id)],
        yazdandar:[c('yazdandar').dead, c('yazdandar').fatherId, FB.isHouseholdCharacter(s, c('yazdandar').id)],
        heir:s.realms.player.succession && s.realms.player.succession.heirId,
        siblings:siblingIds,
        treeContains:[c('sasan').id, c('peroz').id, c('jamasp_uncle').id, c('kavus').id, c('hormizd').id, c('yazdandar').id].every(function (id) {
          return treeIds.indexOf(id) >= 0;
        }),
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Khosrow I', 'Sasanian', 'ro_sasanian_568_authored_kavad', null],
    founder:'ro_sasanian_568_authored_sasan',
    depth:14,
    kavad:[true, 531, 'ro_sasanian_568_authored_peroz'],
    anoshazad:[true, 551],
    hormizd:[false, 'ro_sasanian_568_authored_ruler', true],
    yazdandar:[false, 'ro_sasanian_568_authored_ruler', true],
    heir:'royal_sasanian_568_authored_hormizd',
    siblings:['ro_sasanian_568_authored_jamasp_brother', 'ro_sasanian_568_authored_kavus'],
    treeContains:true,
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
