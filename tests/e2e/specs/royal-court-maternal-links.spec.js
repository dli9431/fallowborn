'use strict';
/* A declared royal court names both parents of the ruler and of any member.
   The primary parentId is only the first of them, so a mother materialized
   after her child must still record that child, and maternal half-siblings
   meet through her. The court validator also accepts a preferred heir who
   descends from the founder through the sitting ruler. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/world.js', 'js/starts.js', 'js/main.js', 'js/model.js', 'js/governments.js',
  'data/starts.js', 'data/bookmark_476_outer.js'
]);

test.describe.configure({ mode:'parallel' });

test('a declared mother links the ruler and a maternal half-brother when she is materialized last', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'peroz_476', declaredOpening:true, prepared:true });
  const result = await page.evaluate(function () {
    const s = FB.state;
    // Any living realm with a generated dynastic court receives a declared one.
    const rid = Object.keys(s.realms).find(function (id) {
      const r = s.realms[id], sc = r.succession;
      return id !== 'player' && r.alive && r.ruler && Number.isInteger(r.ruler.born) &&
        sc && sc.rulerMemberId && !sc.authoredCourt && !sc.papalElective;
    });
    if (!rid) throw new Error('No realm with a generated dynastic court');
    const r = s.realms[rid], born = r.ruler.born;
    const person = { culture:r.ruler.culture || 'persian', religion:'zoroastrian' };
    const court = { dynasty:'Testline', founderId:'father', rulerFatherId:'father', rulerMotherId:'mother', members:[
      Object.assign({ id:'father', name:'Father', sex:'m', born:born - 40, alive:false, died:born + 1 }, person),
      Object.assign({ id:'mother', name:'Mother', sex:'f', born:born - 20, alive:false, died:born + 20 }, person),
      Object.assign({ id:'stepfather', name:'Stepfather', sex:'m', born:born - 30, alive:false, died:born + 15 }, person),
      Object.assign({ id:'half', name:'Half', sex:'m', born:born + 5, fatherId:'stepfather', motherId:'mother' }, person)
    ] };
    delete r.succession;
    FB.initializeRoyalCourts(s, [{ id:rid, royalCourt:court }]);
    const members = r.succession.members;
    function memberId(local) { return local === 'ruler' ? r.succession.rulerMemberId : 'royal_' + rid + '_authored_' + local; }
    // The loader's order: the ruler and living court first, the dead genealogy after.
    ['father', 'mother', 'stepfather', 'half'].forEach(function (local) {
      FB.materializeRoyalMember(s, rid, memberId(local), { genealogy:true });
    });
    function char(local) { const m = members[memberId(local)]; return m && m.charId && s.chars[m.charId]; }
    const ruler = char('ruler'), mother = char('mother'), half = char('half'), father = char('father');
    return {
      primary:members[memberId('ruler')].parentId === memberId('father'),
      ruler:[ruler.fatherId === father.id, ruler.motherId === mother.id],
      half:[half.fatherId === char('stepfather').id, half.motherId === mother.id],
      mother:[mother.childrenIds.indexOf(ruler.id) >= 0, mother.childrenIds.indexOf(half.id) >= 0],
      father:[father.childrenIds.indexOf(ruler.id) >= 0, father.childrenIds.indexOf(half.id) >= 0]
    };
  });
  expect(result).toEqual({ primary:true, ruler:[true, true], half:[true, true],
    mother:[true, true], father:[true, false] });
});

test('a preferred heir descending from the founder through the ruler is accepted', async function ({ page }, info) {
  await openGame(page, info);
  const faults = await page.evaluate(function () {
    const person = { culture:'frankish', religion:'germanic_pagan' };
    const ruler = { name:'Clovis', sex:'m', born:466 };
    function court(preferred) {
      return { dynasty:'Merovingian', founderId:'merovech', rulerFatherId:'childeric', succession:{ policyId:'dynastic', preferredMemberId:preferred }, members:[
        Object.assign({ id:'merovech', name:'Merovech', sex:'m', born:415, alive:false, died:457 }, person),
        Object.assign({ id:'childeric', name:'Childeric', sex:'m', born:440, fatherId:'merovech', alive:false, died:481 }, person),
        Object.assign({ id:'theuderic', name:'Theuderic', sex:'m', born:485, fatherId:'ruler' }, person)
      ] };
    }
    return [FB.royalCourtFaults(court('theuderic'), ruler, 493, {}),
      FB.royalCourtFaults(court('childeric'), ruler, 493, {})];
  });
  expect(faults[0]).toEqual([]);
  expect(faults[1]).toEqual(['royalCourt: ineligible preferred successor.']);
});
