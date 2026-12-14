'use strict';
/* 867 historical families: Æthelred I of Wessex and Halfdan Ragnarsson at York.

   Both royalCourt declarations live on the fresh 867 revision alone, leaving
   the shared map_data.js realm rows, retained 867 worlds and other bookmarks'
   wessex or york courts untouched. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { installFamilyProbe, probe, roundTrip } = require('../support/historical-families');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/map_data.js', 'data/bookmarks.js', 'data/starts_york_wessex_867.js',
  'data/bookmark_800.js', 'data/bookmark_867_expansion.js', 'data/bookmark_867_north_atlantic.js',
  'data/government_rollout.js', 'data/islamic_rollout.js',
  'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/model.js', 'js/util.js',
  'js/save.js', 'js/save_v4.js', 'js/economy.js'
]);

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

test('Wessex and York courts declare valid 867-only trees without altering shared map rows or other bookmarks', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const fresh = FB.bookmark('867');
    const baseline = FB.bookmark('867', 'baseline');
    const prior = FB.bookmark('867', 'governments_v2_islamic_v1');
    const northAtlantic = FB.bookmark('867', 'north_atlantic_v1');
    const b800 = FB.bookmark('800');
    const b1066 = FB.bookmark('1066');
    function realmCourt(bm, id) {
      const realm = bm && (bm.realms || []).find(function (r) { return r && r.id === id; });
      return realm ? realm.royalCourt : undefined;
    }
    const revisionFaults = FB.bookmarkRevisions('867', FBDATA.bookmarks['867']).map(function (bm) {
      return { revision:bm.revision, faults:FB.validateBookmark(bm) };
    });
    const sharedClean = ['wessex', 'york'].every(function (id) {
      const shared = FBDATA.realms.find(function (r) { return r.id === id; });
      return !!shared && shared.royalCourt === undefined;
    });
    const otherBookmarksClean = Object.keys(FBDATA.bookmarks).filter(function (id) { return id !== '867'; }).every(function (id) {
      return FB.bookmarkRevisions(id, FBDATA.bookmarks[id]).every(function (bm) {
        return ['wessex', 'york'].every(function (rid) { return realmCourt(bm, rid) === undefined; });
      });
    });
    const wessex800 = b800.realms.find(function (r) { return r.id === 'wessex'; });
    return {
      freshRevision:fresh.revision,
      faultsOk:revisionFaults.every(function (row) { return row.faults.length === 0; }),
      sharedClean:sharedClean,
      retainedClean:[baseline, prior, northAtlantic].every(function (bm) {
        return realmCourt(bm, 'wessex') === undefined && realmCourt(bm, 'york') === undefined;
      }),
      otherBookmarksClean:otherBookmarksClean,
      wessex800:[!!wessex800, wessex800 && wessex800.ruler && wessex800.ruler.name, wessex800 && wessex800.royalCourt === undefined],
      noYork1066:realmCourt(b1066, 'york') === undefined && realmCourt(b1066, 'wessex') === undefined,
      freshWessex:realmCourt(fresh, 'wessex').members.map(function (m) { return m.id; }),
      freshYork:realmCourt(fresh, 'york').members.map(function (m) { return m.id; })
    };
  });
  expect(result).toEqual({
    freshRevision:'governments_v2_islamic_v1_norse_york_v1',
    faultsOk:true,
    sharedClean:true,
    retainedClean:true,
    otherBookmarksClean:true,
    wessex800:[true, 'Beorhtric', true],
    noYork1066:true,
    freshWessex:['egbert', 'aethelwulf', 'osburh', 'aethelstan', 'aethelbald', 'aethelberht', 'aethelswith', 'alfred'],
    freshYork:['ragnar', 'aslaug', 'ivar', 'ubba', 'bjorn', 'sigurd']
  });
});

test('Æthelred I opens inside the House of Wessex back to Egbert with Alfred at court and Æthelswith in Mercia', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'867', scenario:'aethelred_wessex_867', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ch = function (id) { return s.chars['ro_wessex_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; }).sort();
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        heir:FB.heirsOf(s)[0] && FB.heirsOf(s)[0].id,
        egbert:ch('egbert') && [ch('egbert').dead, ch('egbert').died],
        aethelwulf:ch('aethelwulf') && [ch('aethelwulf').dead, ch('aethelwulf').died, ch('aethelwulf').fatherId],
        osburh:ch('osburh') && [ch('osburh').dead, ch('osburh').died],
        deadBrothers:['aethelstan', 'aethelbald', 'aethelberht'].map(function (id) {
          const c = ch(id);
          return c && [c.dead, c.died, c.fatherId, c.motherId];
        }),
        alfred:ch('alfred') && [ch('alfred').dead, ch('alfred').fatherId, ch('alfred').motherId, FB.characterResidence(s, ch('alfred'))],
        aethelswith:ch('aethelswith') && [ch('aethelswith').dead, ch('aethelswith').fatherId, ch('aethelswith').motherId,
          FB.characterResidence(s, ch('aethelswith')), FB.isHouseholdCharacter(s, ch('aethelswith').id)],
        tree:treeIds
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Æthelred I', 'Wessex', 'ro_wessex_authored_aethelwulf', 'ro_wessex_authored_osburh', null],
    founder:'ro_wessex_authored_egbert',
    depth:3,
    heir:'ro_wessex_authored_alfred',
    egbert:[true, 839],
    aethelwulf:[true, 858, 'ro_wessex_authored_egbert'],
    osburh:[true, 855],
    deadBrothers:[
      [true, 852, 'ro_wessex_authored_aethelwulf', null],
      [true, 860, 'ro_wessex_authored_aethelwulf', 'ro_wessex_authored_osburh'],
      [true, 865, 'ro_wessex_authored_aethelwulf', 'ro_wessex_authored_osburh']
    ],
    alfred:[false, 'ro_wessex_authored_aethelwulf', 'ro_wessex_authored_osburh', 'winchester'],
    aethelswith:[false, 'ro_wessex_authored_aethelwulf', 'ro_wessex_authored_osburh', 'tamworth', false],
    tree:[
      'ro_wessex_authored_aethelbald', 'ro_wessex_authored_aethelberht', 'ro_wessex_authored_aethelstan',
      'ro_wessex_authored_aethelswith', 'ro_wessex_authored_aethelwulf', 'ro_wessex_authored_alfred',
      'ro_wessex_authored_egbert', 'ro_wessex_authored_osburh'
    ]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  // York stays compact for its dead ancestors when playing Wessex.
  expect(await page.evaluate(function () {
    const s = FB.state;
    return ['ragnar', 'aslaug'].every(function (id) {
      const m = FB.authoredRoyalMemberSnapshot(s, 'york', id);
      return m && !m.charId && !s.chars['ro_york_authored_' + id];
    });
  })).toBe(true);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Halfdan Ragnarsson opens inside the Ragnarsson family with Ubba at York and his other brothers abroad', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'867', scenario:'halfdan_york_867', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ch = function (id) { return s.chars['ro_york_authored_' + id]; };
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; }).sort();
      return {
        me:[me.name, me.dyn, me.religion, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        ragnar:ch('ragnar') && [ch('ragnar').dead, ch('ragnar').died],
        aslaug:ch('aslaug') && [ch('aslaug').dead, ch('aslaug').died],
        ubba:ch('ubba') && [ch('ubba').dead, ch('ubba').fatherId, ch('ubba').motherId, FB.characterResidence(s, ch('ubba'))],
        abroad:['ivar', 'bjorn', 'sigurd'].map(function (id) {
          const c = ch(id);
          return c && [c.dead, c.fatherId, c.motherId, FB.characterResidence(s, c), FB.isHouseholdCharacter(s, c.id)];
        }),
        tree:treeIds
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Halfdan Ragnarsson', 'Ragnarsson', 'norse_pagan', 'ro_york_authored_ragnar', 'ro_york_authored_aslaug', null],
    founder:'ro_york_authored_ragnar',
    depth:2,
    ragnar:[true, 865],
    aslaug:[true, 860],
    ubba:[false, 'ro_york_authored_ragnar', null, 'york'],
    abroad:[
      [false, 'ro_york_authored_ragnar', 'ro_york_authored_aslaug', 'dublin', false],
      [false, 'ro_york_authored_ragnar', 'ro_york_authored_aslaug', 'uppsala', false],
      [false, 'ro_york_authored_ragnar', 'ro_york_authored_aslaug', 'roskilde', false]
    ],
    tree:[
      'ro_york_authored_aslaug', 'ro_york_authored_bjorn', 'ro_york_authored_ivar',
      'ro_york_authored_ragnar', 'ro_york_authored_sigurd', 'ro_york_authored_ubba'
    ]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  // Wessex stays compact for its dead ancestors when playing York.
  expect(await page.evaluate(function () {
    const s = FB.state;
    return ['egbert', 'aethelwulf', 'osburh', 'aethelstan', 'aethelbald', 'aethelberht'].every(function (id) {
      const m = FB.authoredRoyalMemberSnapshot(s, 'wessex', id);
      return m && !m.charId && !s.chars['ro_wessex_authored_' + id];
    });
  })).toBe(true);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
