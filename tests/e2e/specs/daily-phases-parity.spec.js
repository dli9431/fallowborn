'use strict';

const crypto = require('crypto');
const { test, expect } = require('../support/fixture');
const { dependsOnFixtureGuard } = require('../support/runtime-dependencies');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dataSystemContentRows, keepDataSystemDefaults } = require('../support/data-system-defaults');

dependsOnFixtureGuard(__filename);

// Complete serialized state, RNG and UID captured before extracting the scheduler.
// sha256 follows property order, so it also changes when a state field is created
// in a new place; sortedSha256 does not, which tells the two apart in a failure.
// Saved titles store their word and its source, so new rank names change the hashes.
// The 867 opening places its standing landmarks, so a change to that list changes them too.
const baseline = {
  play:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:2013589264, uid:1574,
      refreshes:2, autosaves:0, stateBytes:1984753, sha256:'0f5b9646b6c172d64d75e06b68b7a9a93c63ed64609c1babb4b943e015ee383a',
      sortedSha256:'016ed4a691e12e79ba2be0aa4ff6f5ea134498e548110ad09ea6b104e565f2b4' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:421720933, uid:1644,
      refreshes:4, autosaves:1, stateBytes:2138704, sha256:'cf2805ad9fefaa96ab0b9cd10ffb38294faa66a35564f993fcf5d72eddf57c25',
      sortedSha256:'b986b7e819ed39a908687212230b99078855fdb1f5ad722037fcf8115c6a5fdf' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:705046803, uid:1689,
      refreshes:6, autosaves:2, stateBytes:2553552, sha256:'958120128b04d270e5698dbbc53a04c37e12bd6196bf75cf1dbcabfea2b255ed',
      sortedSha256:'4f9accea7da3ac2265867f4d5aee9748ca60d618a5dfb9bbeee52926c19eb465' }
  ],
  observe:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:1765797802, uid:3124,
      refreshes:1, autosaves:0, stateBytes:1937418, sha256:'66c29bb85cc81c3278c99e223a7f900203de82ae4cf8dcfcdd8e9927d14d8381',
      sortedSha256:'715ff3a148a3495b2e827f6c458f0405330bdfa6c4c0420941341482a9cd86e0' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:3084919333, uid:3191,
      refreshes:2, autosaves:0, stateBytes:2087251, sha256:'6169693863060d80a5ca88c0e11932d00f77ba7838462b29a7f4c24f08450ea1',
      sortedSha256:'d706e5cf742df604b1327b482e3114c86510fec2b5c4f572f006cdc0e248b4d0' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:3958868576, uid:3240,
      refreshes:3, autosaves:0, stateBytes:2533169, sha256:'1d438ba9c7d34eeb5ff11d40a636d2c39251c421c723bb72269967034c83d2a6',
      sortedSha256:'f69f52094a5f7a60cb735a82901a64255e15f2a8b9f8f0ac9bb7c4574df241b5' }
  ]
};

// The same state with every object's keys sorted, so two states that differ only
// in property order share this digest.
function withSortedKeys(value) {
  if (Array.isArray(value)) return value.map(withSortedKeys);
  if (!value || typeof value !== 'object') return value;
  const sorted = {};
  Object.keys(value).sort().forEach(function (key) { sorted[key] = withSortedKeys(value[key]); });
  return sorted;
}

['play', 'observe'].forEach(function (mode) {
  test(mode + ' daily, seasonal and annual passes retain their fixed-seed fingerprints',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      /* The baseline holds with only the data-systems default rows. */
      await keepDataSystemDefaults(page);
      await startDeterministicGame(page);
      expect(await dataSystemContentRows(page), 'the start kept the default rows').toEqual([]);
      const captures = await page.evaluate(function (mode) {
        const G = FB.game;
        if (mode === 'observe') {
          G.pending = { seed:'DAILY-PHASES-OBSERVER' };
          if (G.startObserve() === false) throw new Error('Observer start was rejected.');
        }
        G.setPaused(true);
        G.auto.all = true; G.auto.style = 'first';
        FB.ui.closeModal();
        const s = FB.state;
        const refresh = FB.ui.refresh, autosave = FB.save.autosave;
        let refreshes = 0, autosaves = 0;
        FB.ui.refresh = function () { refreshes++; return refresh.apply(this, arguments); };
        FB.save.autosave = function () { autosaves++; return autosave.apply(this, arguments); };
        const captures = [];
        try {
          // Stage each date directly: only three actual daily passes, including winter.
          [
            { name:'day', turn:9, season:0, day:10 },
            { name:'season', turn:89, season:0, day:90 },
            { name:'year', turn:359, season:3, day:90 }
          ].forEach(function (stage) {
            s.turn = stage.turn;
            s.date = { year:867, season:stage.season, day:stage.day };
            const result = G.passDay();
            captures.push({
              name:stage.name, result:result, turn:s.turn, date:s.date,
              state:JSON.stringify(s), rng:FB.getRngState() >>> 0,
              uid:FB.getUidCounter(), refreshes:refreshes, autosaves:autosaves
            });
          });
        } finally {
          FB.ui.refresh = refresh; FB.save.autosave = autosave;
        }
        return captures;
      }, mode);
      const fingerprints = captures.map(function (capture) {
        const state = capture.state;
        delete capture.state;
        capture.stateBytes = Buffer.byteLength(state, 'utf8');
        capture.sha256 = crypto.createHash('sha256').update(state).digest('hex');
        capture.sortedSha256 = crypto.createHash('sha256')
          .update(JSON.stringify(withSortedKeys(JSON.parse(state)))).digest('hex');
        return capture;
      });
      await testInfo.attach(mode + '-fingerprints', {
        body:JSON.stringify(fingerprints, null, 2), contentType:'application/json'
      });
      expect(fingerprints.map(function (f) { return [f.result, f.turn]; }))
        .toEqual([['day', 10], ['season', 90], ['season', 360]]);
      expect(fingerprints).toEqual(baseline[mode]);
    });
});
