
'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/world.js', 'js/model.js', 'js/holywar.js', 'data/cultures.js',
  'data/bookmark_711.js', 'data/bookmark_711_identities.js']);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test('head recovery repairs once and skips realms below claim rank', async function ({ page }, testInfo) {
  await openGame(page, testInfo); await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state;
    FB.ensureReligiousHeads(s);
    const religion = FB.religionIds(s, false).filter(function (id) {
      const rel = FB.religionOf(id, s);
      return rel.head && rel.head.recovery === 'claim';
    })[0];
    if (!religion) throw new Error('Missing claim office fixture');
    const office = FB.faithOfficeId(religion, s);
    for (const rid in s.realms) s.realms[rid].rank = 0;
    s.religiousHeads[office] = null;
    s.religiousHeadVacancies[office] = { turn:s.turn - 1000 };
    const ensure = FB.ensureReligiousHeads, eligible = FB.religiousHeadHolderEligible;
    let repairs = 0, candidates = 0;
    FB.ensureReligiousHeads = function () { repairs++; return ensure.apply(this, arguments); };
    FB.religiousHeadHolderEligible = function () { candidates++; return eligible.apply(this, arguments); };
    const rng = FB.getRngState();
    try {
      FB.religiousHeadRecoveryTick(s);
      return { repairs:repairs, candidates:candidates, vacant:s.religiousHeads[office] === null,
        rngStable:rng === FB.getRngState() };
    } finally { FB.ensureReligiousHeads = ensure; FB.religiousHeadHolderEligible = eligible; }
  });
  expect(result.repairs).toBe(1); expect(result.candidates).toBe(0);
  expect(result.vacant).toBe(true); expect(result.rngStable).toBe(true);
});

test('a due claim asks only the sovereigns who hold its counties', async function ({ page }, testInfo) {
  await beginBookmark(page, testInfo, '711');
  const result = await page.evaluate(function () {
    const s = FB.state, faith = 'umayyad_sunni_711', office = FB.faithOfficeId(faith, s);
    FB.ensureReligiousHeads(s);
    const eligible = FB.religiousHeadHolderEligible, owner = Object.assign({}, s.owner);
    const stranger = Object.keys(s.realms).filter(function (rid) {
      return rid !== 'player' && s.realms[rid].alive && !s.realms[rid].liege &&
        !FB.faithInFold(s, FB.realmReligionId(s, rid), faith);
    })[0];
    if (!stranger) throw new Error('Missing a sovereign of another faith');
    function recover(lost) {
      const asked = {};
      s.owner = Object.assign({}, owner);
      lost.forEach(function (pid) { s.owner[pid] = stranger; });
      FB.invalidateRealmCache();
      s.religiousHeads[office] = null;
      s.religiousHeadVacancies[office] = { turn:s.turn - 1000 };
      const claimants = Object.keys(s.realms).filter(function (rid) {
        return rid !== 'player' && FB.canClaimReligiousHead(s, faith, rid);
      });
      FB.religiousHeadHolderEligible = function (state, religionId, rid) {
        if (religionId === faith) asked[rid] = true;
        return eligible.apply(this, arguments);
      };
      try { FB.religiousHeadRecoveryTick(s); }
      finally { FB.religiousHeadHolderEligible = eligible; }
      return { claimants:claimants, asked:Object.keys(asked), holder:s.religiousHeads[office] };
    }
    const rng = FB.getRngState();
    return { whole:recover([]), firstSetLost:recover(['damascus']), bothSetsLost:recover(['damascus', 'mecca']),
      rngStable:rng === FB.getRngState() };
  });
  const held = { claimants:['umayyad_711'], asked:['umayyad_711'], holder:'umayyad_711' };
  expect(result).toEqual({ whole:held, firstSetLost:held,
    bothSetsLost:{ claimants:[], asked:[], holder:null }, rngStable:true });
});

test('restored heads before holy-war unlock do not scan target kingdoms', async function ({ page }, testInfo) {
  await openGame(page, testInfo); await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state;
    FB.ensureGreatHolyWar(s);
    s.greatHolyWar = null;
    const history = s.greatHolyWarHistory;
    for (const id of ['catholic', 'muslim']) {
      history.headState[id] = { restoredTurn:s.turn - 400 };
      history.unlockChecked[id] = true;
      delete history.firstLaunched[id];
    }
    const original = FB.greatHolyWarTargets;
    let searches = 0;
    FB.greatHolyWarTargets = function () { searches++; return original.apply(this, arguments); };
    const rng = FB.getRngState();
    try {
      FB.greatHolyWarTick(s);
      return { searches:searches, rngStable:rng === FB.getRngState(), campaign:s.greatHolyWar };
    } finally { FB.greatHolyWarTargets = original; }
  });
  expect(result).toEqual({ searches:0, rngStable:true, campaign:null });
});
