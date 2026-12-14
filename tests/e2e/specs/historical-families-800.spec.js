'use strict';
/* 800 historical families: Charlemagne (Carolingian), Louis of Aquitaine
   (linked into the Carolingian tree with Ermengarde of Hesbaye), Harun
   al-Rashid (Abbasid line with Zubaidah at Raqqa and sons in Baghdad) and
   Irene of Byzantium (Leo IV, Constantine VI and granddaughters at Nicaea). */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { injectBrowserHarness } = require('../support/game/browser-harness');
const { installFamilyProbe, probe, roundTrip } = require('../support/historical-families');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/map_data.js', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'data/bookmark_800.js', 'data/bookmark_800_history.js', 'data/bookmark_800_expansion.js',
  'data/government_rollout.js', 'data/islamic_rollout.js',
  'data/starts_rulers_800.js', 'data/starts_courts_800.js',
  'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/model.js',
  'js/royal_settlements.js', 'js/story_settlements.js', 'js/economy.js', 'js/items.js',
  'js/save.js', 'js/save_v4.js'
]);

test.describe.configure({ mode:'parallel' });

test('800 courts validate across revisions without altering shared map rows or other bookmarks', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const before = JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter()]);
    const revisions = FB.bookmarkRevisions('800');
    const faults = revisions.map(function (bm) {
      return { revision:bm.revision, faults:FB.validateBookmark(bm) };
    }).filter(function (row) { return row.faults.length > 0; });
    const sharedClean = ['aquitaine', 'italy', 'abbasid', 'byzantium'].every(function (id) {
      const row = FBDATA.realms.find(function (r) { return r && r.id === id; });
      return !row || row.royalCourt === undefined;
    });
    const otherClean = Object.keys(FBDATA.bookmarks).filter(function (id) { return id !== '800'; }).every(function (id) {
      return FB.bookmarkRevisions(id, FBDATA.bookmarks[id]).every(function (bm) {
        return ['carolingian_800', 'aquitaine', 'abbasid', 'byzantium'].every(function (rid) {
          const r = (bm.realms || []).find(function (row) { return row && row.id === rid; });
          return !r || r.royalCourt === undefined;
        });
      });
    });
    const engine = /\b(existing|authored|declared|generated|invented|fictional|seeded|simulation|ordinary|actual)\b/i;
    const descs = ['charlemagne_800', 'louis_800', 'harun_800', 'irene_800'].map(function (id) {
      const sc = FBDATA.startScenarios.find(function (row) { return row && row.id === id; });
      return { id:id, desc:sc.familyPresets.standard.desc, clean:!engine.test(sc.familyPresets.standard.desc) };
    });
    return {
      faults:faults,
      revisions:revisions.length > 0,
      sharedClean:sharedClean,
      otherClean:otherClean,
      descs:descs,
      pure:before === JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter()])
    };
  });
  expect(result.faults).toEqual([]);
  expect(result.revisions).toBe(true);
  expect(result.sharedClean).toBe(true);
  expect(result.otherClean).toBe(true);
  expect(result.pure).toBe(true);
  result.descs.forEach(function (row) { expect(row.clean).toBe(true); });
  expect(result.descs[0].desc).toContain('Charles');
  expect(result.descs[0].desc).toContain('Aachen');
  expect(result.descs[1].desc).toContain('Ermengarde of Hesbaye');
  expect(result.descs[2].desc).toContain('Zubaidah');
  expect(result.descs[2].desc).toContain('al-Amin and al-Ma’mun');
  expect(result.descs[3].desc).toContain('Leo IV');
  expect(result.descs[3].desc).toContain('Constantine VI');
});

test('Charlemagne opens in the Carolingian tree with Charles in Rome and daughters at Aachen', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'800', scenario:'charlemagne_800', declaredOpening:true, prepared:true });
  await injectBrowserHarness(page);
  const readFacts = function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ch = function (id) { return s.chars['ro_carolingian_800_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const householdIds = FB.householdMembers(s).map(function (c) { return c.id; }).sort();
      const daughters = ['rotrude', 'bertha', 'gisela', 'theodrada', 'hiltrud', 'ruothild'].map(function (id) {
        const d = ch(id);
        return d && [d.dead, d.fatherId, FB.characterResidence(s, d), FB.isHouseholdCharacter(s, d.id)];
      });
      const compactOther = ['abbasid', 'byzantium'].every(function (rid) {
        const realm = FB.campaignBookmark(s).realms.find(function (r) { return r.id === rid; });
        return realm.royalCourt.members.every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, rid, m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      });
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId || null],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        siblings:FB.siblingsOf(s, me).map(function (c) { return c.id; }).sort(),
        pepinShort:ch('pepin_short') && [ch('pepin_short').dead, ch('pepin_short').died, ch('pepin_short').fatherId],
        charlesMartel:ch('charles_martel') && [ch('charles_martel').dead, ch('charles_martel').died],
        giselaSister:ch('gisela_sister') && [FB.characterResidence(s, ch('gisela_sister')), FB.isHouseholdCharacter(s, ch('gisela_sister').id)],
        charles:ch('charles') && [FB.characterResidence(s, ch('charles')), FB.isHouseholdCharacter(s, ch('charles').id)],
        louis:s.chars.ro_aquitaine_authored_ruler && [s.chars.ro_aquitaine_authored_ruler.fatherId, s.chars.ro_aquitaine_authored_ruler.motherId],
        pippin:s.chars.ro_italy_authored_ruler && [s.chars.ro_italy_authored_ruler.fatherId, s.chars.ro_italy_authored_ruler.motherId],
        daughters:daughters,
        household:householdIds,
        treeHasAll:[ch('charles_martel').id, ch('pepin_short').id, ch('bertrada').id, ch('charles').id,
          ch('rotrude').id, s.chars.ro_aquitaine_authored_ruler.id, s.chars.ro_italy_authored_ruler.id].every(function (id) {
          return treeIds.indexOf(id) >= 0;
        }),
        compactOther:compactOther,
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await readFacts();
  expect(opened).toEqual({
    me:['Charlemagne', 'Carolingian', 'ro_carolingian_800_authored_pepin_short', 'ro_carolingian_800_authored_bertrada', null],
    founder:'ro_carolingian_800_authored_charles_martel',
    depth:3,
    siblings:['ro_carolingian_800_authored_carloman_i', 'ro_carolingian_800_authored_gisela_sister'],
    pepinShort:[true, 768, 'ro_carolingian_800_authored_charles_martel'],
    charlesMartel:[true, 741],
    giselaSister:['paris', false],
    charles:['roma', true],
    louis:['ro_carolingian_800_authored_ruler', 'ro_carolingian_800_authored_hildegard'],
    pippin:['ro_carolingian_800_authored_ruler', 'ro_carolingian_800_authored_hildegard'],
    daughters:[
      [false, 'ro_carolingian_800_authored_ruler', 'aachen', false],
      [false, 'ro_carolingian_800_authored_ruler', 'aachen', false],
      [false, 'ro_carolingian_800_authored_ruler', 'aachen', false],
      [false, 'ro_carolingian_800_authored_ruler', 'aachen', false],
      [false, 'ro_carolingian_800_authored_ruler', 'aachen', false],
      [false, 'ro_carolingian_800_authored_ruler', 'aachen', false]
    ],
    household:['ro_carolingian_800_authored_charles', 'ro_carolingian_800_authored_ruler'],
    treeHasAll:true,
    compactOther:true,
    errors:[]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  await roundTrip(page);
  expect(await readFacts()).toEqual(opened);
});

test('Louis of Aquitaine links into the Carolingian tree with Ermengarde and his sons without duplicating kin', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'800', scenario:'louis_800', declaredOpening:true, prepared:true });
  await injectBrowserHarness(page);
  const readFacts = function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const car = function (id) { return s.chars['ro_carolingian_800_authored_' + id]; };
      const aq = function (id) { return s.chars['ro_aquitaine_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (c) { return c.id; });
      const householdIds = FB.householdMembers(s).map(function (c) { return c.id; }).sort();
      const singleCount = function (name, born) {
        return Object.values(s.chars).filter(function (c) { return c.name === name && c.born === born; }).length;
      };
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        charlemagneFather:car('ruler') && [car('ruler').fatherId, car('ruler').motherId],
        pepinShortFather:car('pepin_short') && car('pepin_short').fatherId,
        brothersInSiblings:['ro_carolingian_800_authored_charles', 'ro_italy_authored_ruler'].every(function (id) {
          return siblingIds.indexOf(id) >= 0;
        }),
        ermengarde:aq('ermengarde') && [aq('ermengarde').name, aq('ermengarde').spouseId, FB.isHouseholdCharacter(s, aq('ermengarde').id)],
        household:householdIds,
        noDuplicates:[singleCount('Charlemagne', 748), singleCount('Pepin the Short', 714), singleCount('Charles Martel', 688)],
        treeHasAll:[car('charles_martel').id, car('pepin_short').id, car('bertrada').id, car('hildegard').id,
          car('ruler').id, car('charles').id, 'ro_italy_authored_ruler',
          aq('lothair').id, aq('pippin').id].every(function (id) { return treeIds.indexOf(id) >= 0; }),
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await readFacts();
  expect(opened).toEqual({
    me:['Louis', 'Carolingian', 'ro_carolingian_800_authored_ruler', 'ro_carolingian_800_authored_hildegard', 'ro_aquitaine_authored_ermengarde'],
    founder:'ro_carolingian_800_authored_charles_martel',
    depth:4,
    charlemagneFather:['ro_carolingian_800_authored_pepin_short', 'ro_carolingian_800_authored_bertrada'],
    pepinShortFather:'ro_carolingian_800_authored_charles_martel',
    brothersInSiblings:true,
    ermengarde:['Ermengarde of Hesbaye', 'ro_aquitaine_authored_ruler', true],
    household:['ro_aquitaine_authored_ermengarde', 'ro_aquitaine_authored_lothair', 'ro_aquitaine_authored_pippin', 'ro_aquitaine_authored_ruler'],
    noDuplicates:[1, 1, 1],
    treeHasAll:true,
    errors:[]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  await roundTrip(page);
  expect(await readFacts()).toEqual(opened);
});

test('Harun al-Rashid opens in the Abbasid line with Zubaidah at Raqqa and sons in Baghdad', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'800', scenario:'harun_800', declaredOpening:true, prepared:true });
  await injectBrowserHarness(page);
  const readFacts = function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = function (id) { return s.chars['ro_abbasid_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const householdIds = FB.householdMembers(s).map(function (row) { return row.id; }).sort();
      const sons = ['mamun', 'amin', 'qasim', 'mutasim'].map(function (id) {
        const son = c(id);
        return son && [son.name, son.dead, son.fatherId, son.motherId, FB.characterResidence(s, son), FB.isHouseholdCharacter(s, son.id)];
      });
      const compactByzantium = FB.campaignBookmark(s).realms
        .find(function (r) { return r.id === 'byzantium'; }).royalCourt.members
        .every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, 'byzantium', m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        hadi:c('hadi') && [c('hadi').dead, c('hadi').died, c('hadi').fatherId, c('hadi').motherId],
        siblings:FB.siblingsOf(s, me).map(function (row) { return row.id; }).sort(),
        zubaidah:c('zubaidah') && [c('zubaidah').fatherId, c('zubaidah').spouseId, FB.characterResidence(s, c('zubaidah')), FB.isHouseholdCharacter(s, c('zubaidah').id)],
        sons:sons,
        household:householdIds,
        treeHasAll:[c('abbas').id, c('mansur').id, c('saffah').id, c('mahdi').id, c('khayzuran').id,
          c('hadi').id, c('jafar_hadi').id, c('ulayyah').id, c('ibrahim_mahdi').id, c('zubaidah').id,
          c('mamun').id, c('amin').id, c('qasim').id, c('mutasim').id].every(function (id) { return treeIds.indexOf(id) >= 0; }),
        compactByzantium:compactByzantium,
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await readFacts();
  expect(opened).toEqual({
    me:['Harun al-Rashid', 'Abbasid', 'ro_abbasid_authored_mahdi', 'ro_abbasid_authored_khayzuran', 'ro_abbasid_authored_zubaidah'],
    founder:'ro_abbasid_authored_abbas',
    depth:7,
    hadi:[true, 786, 'ro_abbasid_authored_mahdi', 'ro_abbasid_authored_khayzuran'],
    siblings:['ro_abbasid_authored_hadi', 'ro_abbasid_authored_ibrahim_mahdi', 'ro_abbasid_authored_ulayyah'],
    zubaidah:['ro_abbasid_authored_jafar_mansur', 'ro_abbasid_authored_ruler', 'raqqa', true],
    sons:[
      ['al-Ma’mun', false, 'ro_abbasid_authored_ruler', 'ro_abbasid_authored_marajil', 'baghdad', false],
      ['al-Amin', false, 'ro_abbasid_authored_ruler', 'ro_abbasid_authored_zubaidah', 'baghdad', false],
      ['al-Qasim', false, 'ro_abbasid_authored_ruler', null, 'baghdad', false],
      ['al-Mu’tasim', false, 'ro_abbasid_authored_ruler', 'ro_abbasid_authored_maridah', 'baghdad', false]
    ],
    household:['ro_abbasid_authored_ruler', 'ro_abbasid_authored_zubaidah'],
    treeHasAll:true,
    compactByzantium:true,
    errors:[]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  await roundTrip(page);
  expect(await readFacts()).toEqual(opened);
});

test('Irene opens as sole empress with Leo IV, Constantine VI and granddaughters away at Nicaea', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'800', scenario:'irene_800', declaredOpening:true, prepared:true });
  await injectBrowserHarness(page);
  const readFacts = function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = function (id) { return s.chars['ro_byzantium_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const householdIds = FB.householdMembers(s).map(function (row) { return row.id; });
      const compactAbbasid = FB.campaignBookmark(s).realms
        .find(function (r) { return r.id === 'abbasid'; }).royalCourt.members
        .every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, 'abbasid', m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      return {
        me:[me.name, me.dyn, me.fatherId || null, me.motherId || null, me.spouseId || null],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        leoIV:c('leo_iv') && [c('leo_iv').dead, c('leo_iv').died, c('leo_iv').fatherId, c('leo_iv').motherId],
        constantineV:c('constantine_v') && [c('constantine_v').dead, c('constantine_v').died, c('constantine_v').fatherId],
        constantineVI:c('constantine_vi') && [c('constantine_vi').dead, c('constantine_vi').died, c('constantine_vi').fatherId, c('constantine_vi').motherId],
        granddaughters:['euphrosyne', 'irene_daughter'].map(function (id) {
          const g = c(id);
          return g && [g.name, g.dead, g.fatherId, g.motherId, FB.characterResidence(s, g), FB.isHouseholdCharacter(s, g.id)];
        }),
        household:householdIds,
        treeHasAll:[c('constantine_vi').id, c('euphrosyne').id, c('irene_daughter').id].every(function (id) {
          return treeIds.indexOf(id) >= 0;
        }),
        compactAbbasid:compactAbbasid,
        errors:FBTEST.checkInvariants()
      };
    });
  };
  const opened = await readFacts();
  expect(opened).toEqual({
    me:['Irene', 'Isaurian', null, null, null],
    founder:'ro_byzantium_authored_ruler',
    depth:1,
    leoIV:[true, 780, 'ro_byzantium_authored_constantine_v', 'ro_byzantium_authored_tzitzak'],
    constantineV:[true, 775, 'ro_byzantium_authored_leo_iii'],
    constantineVI:[true, 797, 'ro_byzantium_authored_leo_iv', 'ro_byzantium_authored_ruler'],
    granddaughters:[
      ['Euphrosyne', false, 'ro_byzantium_authored_constantine_vi', 'ro_byzantium_authored_maria_amnia', 'nicaea', false],
      ['Irene', false, 'ro_byzantium_authored_constantine_vi', 'ro_byzantium_authored_maria_amnia', 'nicaea', false]
    ],
    household:['ro_byzantium_authored_ruler'],
    treeHasAll:true,
    compactAbbasid:true,
    errors:[]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  await roundTrip(page);
  expect(await readFacts()).toEqual(opened);
});
