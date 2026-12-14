'use strict';
/* 493 historical family tree: Clovis opens inside his declared Merovingian
   family (founder Merovech, deceased father Childeric I, living mother Basina
   at Tornacum, sisters Audofleda, Albofledis and Lanthechild, son Theuderic),
   while Clotilde is absent and non-player realms keep their dead compact. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startPreparedParityGame } = require('../support/game/parity');
const { useReviewStartRules } = require('../support/game/released-starts');
const { installFamilyProbe, probe, roundTrip, beginFixedStart } = require('../support/historical-families');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/model.js', 'js/util.js',
  'js/save.js', 'js/save_v4.js', 'js/economy.js', 'js/items.js',
  'data/bookmark_493.js', 'data/bookmark_493_world.js', 'data/starts_clovis_493.js'
]);

test.describe.configure({ mode:'parallel' });

test('493 bookmark revisions and the Clovis start declaration validate purely', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const sc = FBDATA.startScenarios.find(function (row) { return row.id === 'clovis_493'; });
    const desc = sc.familyPresets.standard.desc;
    return {
      revisions:FB.bookmarkRevisions('493').map(function (b) {
        return { id:b.revision, faults:FB.validateBookmark(b) };
      }),
      modFaults:FB.mods.validate({ name:'Clovis 493 family', startScenarios:[JSON.parse(JSON.stringify(sc))] }),
      descAgrees:['Theuderic', 'Audofleda', 'Albofledis', 'Lanthechild', 'Basina', 'Clotilde'].every(function (name) {
        return desc.indexOf(name) >= 0;
      }),
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()
    };
  });
  expect(result.revisions).toEqual([
    { id:'baseline', faults:[] },
    { id:'world_v2', faults:[] },
    { id:'jewish_samaritan_v3', faults:[] },
    { id:'world_v2_african_v1', faults:[] }
  ]);
  expect(result.modFaults).toEqual([]);
  expect(result.descAgrees).toBe(true);
  expect(result.pure).toBe(true);
});

test('Clovis opens inside the Merovingian tree with dead ancestors, sisters and Basina outside his household', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await beginFixedStart(page, '493', 'clovis_493');
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_franks_493_authored_' + id]; };
      const merovech = byLocal('merovech'), childeric = byLocal('childeric'), basina = byLocal('basina');
      const audofleda = byLocal('audofleda'), albofledis = byLocal('albofledis'), lanthechild = byLocal('lanthechild');
      const theuderic = byLocal('theuderic');
      const siblings = FB.siblingsOf(s, me).map(function (c) { return c.id; }).sort();
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      const householdIds = FB.householdMembers(s).map(function (c) { return c.id; });
      const hasClotilde = Object.keys(s.chars).some(function (id) { return s.chars[id].name === 'Clotilde'; });
      return {
        me:[me.name, me.born, me.fatherId, me.motherId],
        founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me),
        merovech:merovech && [merovech.name, merovech.dead, merovech.died, merovech.childrenIds],
        childeric:childeric && [childeric.name, childeric.dead, childeric.died, childeric.fatherId],
        basina:basina && [basina.name, basina.dead, FB.characterResidence(s, basina),
          FB.isHouseholdCharacter(s, basina.id), basina.childrenIds.slice().sort()],
        sisters:[audofleda, albofledis, lanthechild].map(function (c) {
          return c && [c.name, c.dead, c.religion, c.fatherId, c.motherId,
            FB.characterResidence(s, c), FB.isHouseholdCharacter(s, c.id)];
        }),
        siblings:siblings,
        theuderic:theuderic && [theuderic.name, theuderic.dead, theuderic.born, theuderic.fatherId,
          FB.isHouseholdCharacter(s, theuderic.id)],
        inTree:[merovech, childeric, basina, audofleda, albofledis, lanthechild, theuderic].every(function (c) {
          return !!c && treeIds.indexOf(c.id) >= 0;
        }),
        outsideHousehold:[basina, audofleda, albofledis, lanthechild].every(function (c) {
          return !!c && householdIds.indexOf(c.id) < 0;
        }),
        hasClotilde:hasClotilde,
        valid:FB.save.v4.validatePlatform(s)
      };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    me:['Clovis', 466, 'ro_franks_493_authored_childeric', 'ro_franks_493_authored_basina'],
    founder:'ro_franks_493_authored_merovech',
    depth:3,
    merovech:['Merovech', true, 457, ['ro_franks_493_authored_childeric']],
    childeric:['Childeric I', true, 481, 'ro_franks_493_authored_merovech'],
    basina:['Basina', false, 'ghent', false, [
      'ro_franks_493_authored_albofledis',
      'ro_franks_493_authored_audofleda',
      'ro_franks_493_authored_lanthechild',
      'ro_franks_493_authored_ruler'
    ]],
    sisters:[
      ['Audofleda', false, 'germanic_pagan', 'ro_franks_493_authored_childeric', 'ro_franks_493_authored_basina', 'laon', false],
      ['Albofledis', false, 'germanic_pagan', 'ro_franks_493_authored_childeric', 'ro_franks_493_authored_basina', 'laon', false],
      ['Lanthechild', false, 'homoian', 'ro_franks_493_authored_childeric', 'ro_franks_493_authored_basina', 'laon', false]
    ],
    siblings:[
      'ro_franks_493_authored_albofledis',
      'ro_franks_493_authored_audofleda',
      'ro_franks_493_authored_lanthechild'
    ],
    theuderic:['Theuderic', false, 485, 'ro_franks_493_authored_ruler', true],
    inTree:true,
    outsideHousehold:true,
    hasClotilde:false,
    valid:true
  });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  const compactOtherDead = await page.evaluate(function () {
    const s = FB.state;
    return FB.campaignBookmark(s).realms.filter(function (r) {
      return r.royalCourt && r.id !== 'franks_493' && s.realms[r.id];
    }).every(function (r) {
      return r.royalCourt.members.every(function (m) {
        const member = FB.authoredRoyalMemberSnapshot(s, r.id, m.id);
        return m.alive !== false || !member || !member.charId;
      });
    });
  });
  expect(compactOtherDead).toBe(true);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('non-player 493 campaigns keep Merovingian dead ancestors compact and Theuderic first in succession', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(function () { FBDATA.bookmarks['493'].hidden = false; });
  await startPreparedParityGame(page, { bookmark:'493', code:'RAVENNA493-493-farmer_493-ravenna-m-Marcus' });
  const result = await page.evaluate(function () {
    const s = FB.state;
    const merovech = FB.authoredRoyalMemberSnapshot(s, 'franks_493', 'merovech');
    const childeric = FB.authoredRoyalMemberSnapshot(s, 'franks_493', 'childeric');
    return {
      compactDead:!!merovech && !merovech.charId && !!childeric && !childeric.charId,
      heir:s.realms.franks_493 && s.realms.franks_493.succession && s.realms.franks_493.succession.heirId
    };
  });
  expect(result).toEqual({ compactDead:true, heir:'royal_franks_493_authored_theuderic' });
});
