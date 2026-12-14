'use strict';
/* 634 historical ruler families: Umar (Banu Adi), Heraclius (Heraclian) and
   Yazdegerd III (House of Sasan) open inside their declared trees in
   core_courts_v4 while keeping earlier revisions and non-household kin intact. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { injectBrowserHarness } = require('../support/game/browser-harness');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/bookmark_manifest.js', 'data/bookmark_634.js',
  'data/bookmark_634_identities.js', 'data/bookmark_634_courts.js',
  'data/bookmark_634_scaffold_a.js', 'data/bookmark_634_scaffold_b.js',
  'data/bookmark_634_scaffold_c.js', 'data/bookmark_634_scaffold_d.js',
  'data/starts_634_rulers.js', 'data/story_ruler_agendas_634.js',
  'js/starts.js', 'js/main.js', 'js/world.js', 'js/model.js', 'js/economy.js',
  'js/items.js', 'js/government_recognition.js', 'js/save.js', 'js/save_v4.js'
]);

test.describe.configure({ mode:'parallel' });

async function roundTrip(page) {
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
}

test('634 core_courts_v4 declares valid historical ruler families and matching preset copy', async function ({ page }, info) {
  await openGame(page, info);
  const check = await page.evaluate(function () {
    const before = JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter()]);
    const full = FB.bookmark('634', 'core_courts_v4');
    const prior = FB.bookmark('634', 'core_identities_v3');
    const faults = FB.validateBookmark(full);
    const realms = ['rashidun_634', 'byzantium_634', 'sasanian_634'].map(function (id) {
      const r = full.realms.find(function (row) { return row.id === id; });
      const old = prior.realms.find(function (row) { return row.id === id; });
      return { id:id, dynasty:r.royalCourt.dynasty, founder:r.royalCourt.founderId,
        members:r.royalCourt.members.length, spouse:r.royalCourt.spouseId,
        priorEmpty:old.royalCourt.members.length === 0 && old.royalCourt.spouseId === null };
    });
    const descs = ['umar_634', 'heraclius_634', 'yazdegerd_634'].map(function (id) {
      return FBDATA.startScenarios.find(function (s) { return s.id === id; }).familyPresets.standard.desc;
    });
    return { faults:faults, realms:realms, descs:descs,
      pure:before === JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter()]) };
  });
  expect(check.faults).toEqual([]);
  expect(check.pure).toBe(true);
  expect(check.realms).toEqual([
    { id:'rashidun_634', dynasty:'Banu Adi', founder:'adi', members:24, spouse:'atika', priorEmpty:true },
    { id:'byzantium_634', dynasty:'Heraclian', founder:'heraclius_elder', members:18, spouse:'martina', priorEmpty:true },
    { id:'sasanian_634', dynasty:'Sasan', founder:'sasan', members:20, spouse:null, priorEmpty:true }
  ]);
  expect(check.descs[0]).toContain('Atika bint Zayd');
  expect(check.descs[0]).toContain('Abdullah');
  expect(check.descs[0]).toContain('Hafsa');
  expect(check.descs[1]).toContain('Martina');
  expect(check.descs[1]).toContain('Constantine III');
  expect(check.descs[1]).toContain('Theodore');
  expect(check.descs[2]).toContain('Shahriyar');
  expect(check.descs[2]).toContain('Khosrow II');
});

test('Umar opens inside Banu Adi with dead ancestors, living kin and non-household relatives', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'634', scenario:'umar_634', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = function (id) { return s.chars['ro_rashidun_634_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort();
      const compactOther = ['byzantium_634', 'sasanian_634'].every(function (rid) {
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
        father:[c('khattab').dead, c('khattab').died],
        mother:[c('hantamah').dead, c('hantamah').died, c('hantamah').childrenIds.slice().sort()],
        siblings:siblingIds,
        zayd:[c('zayd_khattab').dead, c('zayd_khattab').died],
        fatimah:[c('fatimah').dead, c('fatimah').spouseId, FB.isHouseholdCharacter(s, c('fatimah').id)],
        said:[c('said_zayd').dead, c('said_zayd').spouseId, FB.isHouseholdCharacter(s, c('said_zayd').id)],
        atika:[c('atika').dead, c('atika').spouseId, FB.isHouseholdCharacter(s, c('atika').id)],
        ummKulthum:[c('umm_kulthum_jarwal').dead, FB.characterResidence(s, c('umm_kulthum_jarwal')),
          FB.isHouseholdCharacter(s, c('umm_kulthum_jarwal').id)],
        abdullah:[c('abdullah').spouseId, FB.isHouseholdCharacter(s, c('abdullah').id)],
        hafsa:[c('hafsa').fatherId, c('hafsa').motherId],
        treeContains:[c('adi').id, c('hantamah').id, c('said_zayd').id, c('hafsa').id, c('asim').id].every(function (id) {
          return treeIds.indexOf(id) >= 0;
        }),
        compactOther:compactOther,
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Umar', 'Banu Adi', 'ro_rashidun_634_authored_khattab', 'ro_rashidun_634_authored_hantamah', 'ro_rashidun_634_authored_atika'],
    founder:'ro_rashidun_634_authored_adi',
    depth:9,
    father:[true, 602],
    mother:[true, 605, ['ro_rashidun_634_authored_fatimah', 'ro_rashidun_634_authored_ruler']],
    siblings:['ro_rashidun_634_authored_fatimah', 'ro_rashidun_634_authored_zayd_khattab'],
    zayd:[true, 632],
    fatimah:[false, 'ro_rashidun_634_authored_said_zayd', false],
    said:[false, 'ro_rashidun_634_authored_fatimah', false],
    atika:[false, 'ro_rashidun_634_authored_ruler', true],
    ummKulthum:[false, 'mecca', false],
    abdullah:['ro_rashidun_634_authored_safiyya', false],
    hafsa:['ro_rashidun_634_authored_ruler', 'ro_rashidun_634_authored_zaynab_mazun'],
    treeContains:true,
    compactOther:true,
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Heraclius opens inside the Heraclian house with Theodore in Syria outside his household', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'634', scenario:'heraclius_634', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = function (id) { return s.chars['ro_byzantium_634_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort();
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        elder:[c('heraclius_elder').dead, c('heraclius_elder').died],
        mother:[c('epiphania').dead, c('epiphania').died, c('epiphania').childrenIds.slice().sort()],
        fabia:[c('fabia_eudokia').dead, c('fabia_eudokia').died],
        martina:[c('martina').dead, c('martina').spouseId, FB.isHouseholdCharacter(s, c('martina').id)],
        theodore:[c('theodore').dead, FB.characterResidence(s, c('theodore')), FB.isHouseholdCharacter(s, c('theodore').id)],
        siblings:siblingIds,
        constantine:[c('constantine_iii').motherId, c('constantine_iii').spouseId, FB.isHouseholdCharacter(s, c('constantine_iii').id)],
        constans:[c('constans_ii').fatherId, c('constans_ii').motherId],
        heraklonas:[c('heraklonas').fatherId, c('heraklonas').motherId, FB.isHouseholdCharacter(s, c('heraklonas').id)],
        treeContains:[c('heraclius_elder').id, c('epiphania').id, c('theodore').id, c('constantine_iii').id, c('constans_ii').id, c('heraklonas').id]
          .every(function (id) { return treeIds.indexOf(id) >= 0; }),
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Heraclius', 'Heraclian', 'ro_byzantium_634_authored_heraclius_elder', 'ro_byzantium_634_authored_epiphania', 'ro_byzantium_634_authored_martina'],
    founder:'ro_byzantium_634_authored_heraclius_elder',
    depth:2,
    elder:[true, 610],
    mother:[true, 614, ['ro_byzantium_634_authored_maria', 'ro_byzantium_634_authored_ruler', 'ro_byzantium_634_authored_theodore']],
    fabia:[true, 612],
    martina:[false, 'ro_byzantium_634_authored_ruler', true],
    theodore:[false, 'antioch', false],
    siblings:['ro_byzantium_634_authored_maria', 'ro_byzantium_634_authored_theodore'],
    constantine:['ro_byzantium_634_authored_fabia_eudokia', 'ro_byzantium_634_authored_gregoria', false],
    constans:['ro_byzantium_634_authored_constantine_iii', 'ro_byzantium_634_authored_gregoria'],
    heraklonas:['ro_byzantium_634_authored_ruler', 'ro_byzantium_634_authored_martina', true],
    treeContains:true,
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Yazdegerd III opens at the end of a deep dead Sasanian line with no close living kin', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'634', scenario:'yazdegerd_634', declaredOpening:true });
  await injectBrowserHarness(page);
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = function (id) { return s.chars['ro_sasanian_634_authored_' + id]; };
      const tree = FB.familyTreeMembers(s);
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId, me.childrenIds],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        sasan:[c('sasan').dead, c('sasan').died],
        khosrow2:[c('khosrow_ii').dead, c('khosrow_ii').died],
        shahriyar:[c('shahriyar').dead, c('shahriyar').died, c('shahriyar').fatherId],
        aunts:[c('boran').dead, c('azarmidokht').dead, c('kavadh_ii').dead],
        siblings:FB.siblingsOf(s, me),
        household:FB.householdMembers(s).map(function (row) { return row.id; }),
        candidates:FB.governmentRecognition.candidates(s, 'player'),
        allDeadTree:tree.length === 20 && tree.every(function (row) { return row.c.dead; }),
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Yazdegerd III', 'Sasan', 'ro_sasanian_634_authored_shahriyar', null, null, []],
    founder:'ro_sasanian_634_authored_sasan',
    depth:18,
    sasan:[true, 200],
    khosrow2:[true, 628],
    shahriyar:[true, 628, 'ro_sasanian_634_authored_khosrow_ii'],
    aunts:[true, true, true],
    siblings:[],
    household:['ro_sasanian_634_authored_ruler'],
    candidates:[],
    allDeadTree:true,
    errors:[]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
