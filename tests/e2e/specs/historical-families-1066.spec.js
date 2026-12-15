'use strict';
/* 1066 historical families: Harold Godwinson, William the Bastard and Harald Hardrada.

   All three claimant courts and their cross-realm kin links live in
   data/starts_claimants_1066.js on the fresh 1066 revision
   (governments_v2_islamic_v1_institutions_v1) and its North Atlantic source,
   keeping the 1066 baseline and retained revisions untouched. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { installFamilyProbe, probe, roundTrip } = require('../support/historical-families');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'data/map_data.js', 'data/counties.js', 'data/cultures.js',
  'data/bookmarks.js', 'data/starts_claimants_1066.js',
  'data/bookmark_1066_inhabited.js', 'data/bookmark_1066_north_atlantic.js',
  'data/government_rollout.js', 'data/islamic_rollout.js',
  'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/royal_settlements.js',
  'js/model.js', 'js/util.js', 'js/save.js', 'js/save_v4.js', 'js/economy.js',
  'js/items.js', 'js/events.js'
]);

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

test('1066 courts and cross-realm links validate on every revision and agree with claimant preset text', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const bm1066 = FB.bookmark('1066');
    const revisions = FB.bookmarkRevisions('1066', FBDATA.bookmarks['1066']).map(function (bm) {
      return { revision:bm.revision, faults:FB.validateBookmark(bm) };
    });
    const modErrors = FB.mods.validate({
      name:'1066 claimant starts',
      startScenarios:JSON.parse(JSON.stringify(FBDATA.startScenarios_claimants_1066))
    });
    const realms = [
      'england_1066', 'denmark_1066', 'normandy', 'brittany_1066', 'norway_1066',
      'kiev_1066', 'chernigov_1066', 'pereyaslavl_1066', 'novgorod_1066', 'turov_1066', 'france'
    ];
    const provinces = Object.create(null);
    bm1066.provinces.forEach(function (p) { provinces[p.id] = p; });
    const courtFaults = realms.map(function (rid) {
      const r = bm1066.realms.find(function (row) { return row.id === rid; });
      return {
        id:rid,
        hasCourt:!!(r && r.royalCourt),
        faults:r && r.royalCourt ? FB.royalCourtFaults(r.royalCourt, r.ruler, 1066, provinces, undefined, bm1066.realms) : ['missing']
      };
    });
    const baseline = FB.bookmark('1066', 'baseline');
    const prior = FB.bookmark('1066', 'governments_v2_islamic_v1');
    const northAtlantic = FB.bookmark('1066', 'north_atlantic_v1');
    const retainedClean = [baseline, prior].every(function (bm) {
      return realms.every(function (rid) {
        const r = bm && bm.realms.find(function (row) { return row.id === rid; });
        return !!r && r.royalCourt === undefined;
      });
    });
    const northAtlanticInherited = realms.every(function (rid) {
      const r = northAtlantic && northAtlantic.realms.find(function (row) { return row.id === rid; });
      return !!(r && r.royalCourt);
    });
    const descs = Object.create(null);
    FBDATA.startScenarios_claimants_1066.forEach(function (sc) {
      if (sc.rulerRealmId) descs[sc.id] = sc.familyPresets.standard.desc;
    });
    return {
      freshRevision:bm1066.revision,
      faultsOk:revisions.every(function (row) { return row.faults.length === 0; }),
      retainedClean:retainedClean,
      northAtlanticInherited:northAtlanticInherited,
      modErrors:modErrors,
      courtFaults:courtFaults,
      descs:descs
    };
  });
  expect(result.freshRevision).toBe('governments_v2_islamic_v1_institutions_v1');
  expect(result.faultsOk).toBe(true);
  expect(result.retainedClean).toBe(true);
  expect(result.northAtlanticInherited).toBe(true);
  expect(result.modErrors).toEqual([]);
  result.courtFaults.forEach(function (row) {
    expect(row.hasCourt, row.id).toBe(true);
    expect(row.faults, row.id).toEqual([]);
  });
  expect(result.descs.harold_1066).toContain('Ealdgyth');
  expect(result.descs.harold_1066).toContain('Edith Swanneck');
  expect(result.descs.harold_1066).toContain('Tostig, Gyrth, Leofwine and Wulfnoth');
  expect(result.descs.william_1066).toContain('Matilda of Flanders');
  expect(result.descs.william_1066).toContain('Robert, Richard and William');
  expect(result.descs.william_1066).toContain('Henry is not yet born in 1066');
  expect(result.descs.harald_1066).toContain('Elisiv of Kiev');
  expect(result.descs.harald_1066).toContain('Tora Torbergsdatter');
  expect(result.descs.harald_1066).toContain('Magnus and Olaf');
});

test('Harold Godwinson opens inside the Godwin family with two living wives, separate residences and cousin Sweyn II of Denmark', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'1066', scenario:'harold_1066', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ch = function (id) { return s.chars['ro_england_1066_authored_' + id]; };
      const sweynDenmark = s.chars.ro_denmark_1066_authored_ruler;
      const householdIds = FB.householdMembers(s).map(function (c) { return c.id; });
      const siblingIds = FB.siblingsOf(s, me).map(function (c) { return c.id; }).sort();
      const spouseIds = FB.spousesOf(s, me).map(function (c) { return c.id; });
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        ancestors:{
          wulfnothCild:[ch('wulfnoth_cild').dead, ch('wulfnoth_cild').died],
          godwin:[ch('godwin').dead, ch('godwin').died, ch('godwin').fatherId],
          thorkel:[ch('thorkel').dead, ch('thorkel').died],
          ulf:[ch('ulf').dead, ch('ulf').died, ch('ulf').fatherId],
          gytha:[ch('gytha').dead, ch('gytha').fatherId, FB.characterResidence(s, ch('gytha')), FB.isHouseholdCharacter(s, ch('gytha').id)],
          sweynDead:[ch('sweyn_godwinson').dead, ch('sweyn_godwinson').died]
        },
        siblings:siblingIds,
        brotherHomes:['tostig', 'gyrth', 'leofwine', 'wulfnoth', 'edith'].map(function (id) {
          return FB.characterResidence(s, ch(id));
        }),
        wives:{
          spouses:spouseIds,
          canWed:FB.canWed(s),
          ealdgythInHousehold:[householdIds.indexOf(ch('ealdgyth').id) >= 0, FB.isHouseholdCharacter(s, ch('ealdgyth').id)],
          swanneckOutside:[householdIds.indexOf(ch('edith_swanneck').id) < 0, !FB.isHouseholdCharacter(s, ch('edith_swanneck').id),
            FB.livesOutsideHousehold(s, ch('edith_swanneck').id), FB.characterResidence(s, ch('edith_swanneck'))]
        },
        children:['godwin_son', 'edmund', 'magnus', 'gytha_daughter', 'gunhild'].map(function (id) {
          const c = ch(id);
          return [c.fatherId === me.id, c.motherId === ch('edith_swanneck').id, FB.isHouseholdCharacter(s, c.id)];
        }),
        sweynDenmark:[
          !!sweynDenmark,
          sweynDenmark && sweynDenmark.name,
          sweynDenmark && sweynDenmark.fatherId === ch('ulf').id,
          treeIds.indexOf('ro_denmark_1066_authored_ruler') >= 0,
          Object.values(s.chars).filter(function (c) { return c.name === 'Sweyn II'; }).length
        ]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Harold Godwinson', 'Godwin', 'ro_england_1066_authored_godwin', 'ro_england_1066_authored_gytha', 'ro_england_1066_authored_ealdgyth'],
    founder:'ro_england_1066_authored_godwin',
    depth:2,
    ancestors:{
      wulfnothCild:[true, 1014],
      godwin:[true, 1053, 'ro_england_1066_authored_wulfnoth_cild'],
      thorkel:[true, 1010],
      ulf:[true, 1026, 'ro_england_1066_authored_thorkel'],
      gytha:[false, 'ro_england_1066_authored_thorkel', 'exeter', false],
      sweynDead:[true, 1052]
    },
    siblings:[
      'ro_england_1066_authored_edith', 'ro_england_1066_authored_gunhild_sister',
      'ro_england_1066_authored_gyrth', 'ro_england_1066_authored_leofwine',
      'ro_england_1066_authored_sweyn_godwinson', 'ro_england_1066_authored_tostig',
      'ro_england_1066_authored_wulfnoth'
    ],
    brotherHomes:['bruges', 'norwich', 'canterbury', 'rouen', 'winchester'],
    wives:{
      spouses:['ro_england_1066_authored_ealdgyth', 'ro_england_1066_authored_edith_swanneck'],
      canWed:false,
      ealdgythInHousehold:[true, true],
      swanneckOutside:[true, true, true, 'cambridge']
    },
    children:[
      [true, true, true],
      [true, true, true],
      [true, true, true],
      [true, true, true],
      [true, true, true]
    ],
    sweynDenmark:[true, 'Sweyn II', true, true, 1]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  // Other realms keep their dead ancestors compact when playing England.
  expect(await page.evaluate(function () {
    const s = FB.state;
    const rollo = FB.authoredRoyalMemberSnapshot(s, 'normandy', 'rollo');
    const fairhair = FB.authoredRoyalMemberSnapshot(s, 'norway_1066', 'harald_fairhair');
    const rurik = FB.authoredRoyalMemberSnapshot(s, 'kiev_1066', 'rurik');
    return [rollo, fairhair, rurik].every(function (m) { return m && !m.charId; }) &&
      !s.chars.ro_normandy_authored_rollo && !s.chars.ro_norway_1066_authored_harald_fairhair && !s.chars.ro_kiev_1066_authored_rurik;
  })).toBe(true);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('William the Bastard opens from Rollo with Herleva, maternal half-brothers, Cecilia at Caen and cousin Conan II of Brittany', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'1066', scenario:'william_1066', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ch = function (id) { return s.chars['ro_normandy_authored_' + id]; };
      const conan = s.chars.ro_brittany_1066_authored_ruler;
      const siblingIds = FB.siblingsOf(s, me).map(function (c) { return c.id; }).sort();
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        heir:FB.heirsOf(s)[0] && FB.heirsOf(s)[0].id,
        line:['rollo', 'william_longsword', 'richard_i', 'richard_ii', 'robert_i', 'herleva'].map(function (id) {
          const c = ch(id);
          return c && [c.dead, c.died, c.fatherId || null];
        }),
        siblings:siblingIds,
        halfBrothers:['odo', 'robert_mortain'].map(function (id) {
          const c = ch(id);
          return [c.fatherId === ch('herluin').id, c.motherId === ch('herleva').id, FB.characterResidence(s, c)];
        }),
        matilda:[ch('matilda').spouseId === me.id, FB.isHouseholdCharacter(s, ch('matilda').id)],
        children:['robert_curthose', 'richard_son', 'william_rufus', 'cecilia', 'adela'].map(function (id) {
          const c = ch(id);
          return [c.fatherId === me.id, c.motherId === ch('matilda').id, FB.characterResidence(s, c),
            FB.isHouseholdCharacter(s, c.id), FB.livesOutsideHousehold(s, c.id)];
        }),
        conan:[
          !!conan,
          conan && conan.name,
          conan && conan.fatherId === ch('alan_iii').id,
          treeIds.indexOf('ro_brittany_1066_authored_ruler') >= 0,
          Object.values(s.chars).filter(function (c) { return c.name === 'Conan II'; }).length
        ]
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['William the Bastard', 'Normandy', 'ro_normandy_authored_robert_i', 'ro_normandy_authored_herleva', 'ro_normandy_authored_matilda'],
    founder:'ro_normandy_authored_rollo',
    depth:6,
    heir:'ro_normandy_authored_robert_curthose',
    line:[
      [true, 930, null],
      [true, 942, 'ro_normandy_authored_rollo'],
      [true, 996, 'ro_normandy_authored_william_longsword'],
      [true, 1026, 'ro_normandy_authored_richard_i'],
      [true, 1035, 'ro_normandy_authored_richard_ii'],
      [true, 1050, null]
    ],
    siblings:[
      'ro_normandy_authored_adelaide',
      'ro_normandy_authored_odo',
      'ro_normandy_authored_robert_mortain'
    ],
    halfBrothers:[
      [true, true, 'bayeux'],
      [true, true, 'caen']
    ],
    matilda:[true, true],
    children:[
      [true, true, 'rouen', true, false],
      [true, true, 'rouen', true, false],
      [true, true, 'rouen', true, false],
      [true, true, 'caen', false, true],
      [true, true, 'rouen', true, false]
    ],
    conan:[true, 'Conan II', true, true, 1]
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Harald Hardrada opens with Olaf II as half-brother, plural wives Elisiv and Tora, and linked Rurikid kin', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'1066', scenario:'harald_1066', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ch = function (id) { return s.chars['ro_norway_1066_authored_' + id]; };
      const kiev = function (id) { return s.chars['ro_kiev_1066_authored_' + id]; };
      const householdIds = FB.householdMembers(s).map(function (c) { return c.id; });
      const elisiv = ch('elisiv'), tora = ch('tora');
      const elisivSiblings = FB.siblingsOf(s, elisiv).map(function (c) { return c.id; }).sort();
      return {
        me:[me.name, me.dyn, me.fatherId, me.motherId, me.spouseId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        heir:FB.heirsOf(s)[0] && FB.heirsOf(s)[0].id,
        paternal:['harald_fairhair', 'sigurd_rise', 'halfdan_hadafylki', 'sigurd_syr', 'asta'].map(function (id) {
          const c = ch(id);
          return c && [c.dead, c.died, c.fatherId || null];
        }),
        olafII:[
          ch('olaf_ii').dead, ch('olaf_ii').died,
          ch('olaf_ii').fatherId === ch('harald_grenske').id,
          ch('olaf_ii').motherId === ch('asta').id,
          FB.siblingsOf(s, me).map(function (c) { return c.id; })
        ],
        wives:{
          spouses:FB.spousesOf(s, me).map(function (c) { return c.id; }),
          canWed:FB.canWed(s),
          elisiv:[elisiv.spouseId === me.id, householdIds.indexOf(elisiv.id) >= 0, FB.isHouseholdCharacter(s, elisiv.id)],
          tora:[tora.spouseId === me.id, householdIds.indexOf(tora.id) < 0, !FB.isHouseholdCharacter(s, tora.id),
            FB.livesOutsideHousehold(s, tora.id), FB.characterResidence(s, tora)]
        },
        children:[
          ['magnus', tora.id],
          ['olaf', tora.id],
          ['ingegerd_daughter', elisiv.id],
          ['maria', elisiv.id]
        ].map(function (row) {
          const c = ch(row[0]);
          return [c.fatherId === me.id, c.motherId === row[1], FB.isHouseholdCharacter(s, c.id)];
        }),
        rurikids:{
          elisivParents:[elisiv.fatherId, elisiv.motherId],
          yaroslav:[kiev('yaroslav').dead, kiev('yaroslav').died, kiev('yaroslav').fatherId],
          ingegerd:[kiev('ingegerd').dead, kiev('ingegerd').died],
          rurik:[kiev('rurik').dead, kiev('rurik').died],
          elisivSiblings:elisivSiblings,
          philipMother:s.chars.ro_france_authored_ruler && s.chars.ro_france_authored_ruler.motherId,
          noDuplicateYaroslav:[
            Object.values(s.chars).filter(function (c) { return c.name === 'Yaroslav'; }).length,
            !s.chars.ro_norway_1066_authored_yaroslav,
            !s.chars.ro_chernigov_1066_authored_yaroslav,
            !s.chars.ro_pereyaslavl_1066_authored_yaroslav
          ]
        }
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Harald Hardrada', 'Hardrada', 'ro_norway_1066_authored_sigurd_syr', 'ro_norway_1066_authored_asta', 'ro_norway_1066_authored_elisiv'],
    founder:'ro_norway_1066_authored_harald_fairhair',
    depth:5,
    heir:'ro_norway_1066_authored_magnus',
    paternal:[
      [true, 932, null],
      [true, 940, 'ro_norway_1066_authored_harald_fairhair'],
      [true, 970, 'ro_norway_1066_authored_sigurd_rise'],
      [true, 1018, 'ro_norway_1066_authored_halfdan_hadafylki'],
      [true, 1025, null]
    ],
    olafII:[true, 1030, true, true, ['ro_norway_1066_authored_olaf_ii']],
    wives:{
      spouses:['ro_norway_1066_authored_elisiv', 'ro_norway_1066_authored_tora'],
      canWed:false,
      elisiv:[true, true, true],
      tora:[true, true, true, true, 'bergen']
    },
    children:[
      [true, true, true],
      [true, true, true],
      [true, true, true],
      [true, true, true]
    ],
    rurikids:{
      elisivParents:['ro_kiev_1066_authored_yaroslav', 'ro_kiev_1066_authored_ingegerd'],
      yaroslav:[true, 1054, 'ro_kiev_1066_authored_vladimir'],
      ingegerd:[true, 1050],
      rurik:[true, 879],
      elisivSiblings:[
        'ro_chernigov_1066_authored_ruler',
        'ro_kiev_1066_authored_anne',
        'ro_kiev_1066_authored_ruler',
        'ro_pereyaslavl_1066_authored_ruler'
      ],
      philipMother:'ro_kiev_1066_authored_anne',
      noDuplicateYaroslav:[1, true, true, true]
    }
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
