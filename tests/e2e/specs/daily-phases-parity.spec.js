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
// Generated names follow faith as well as culture, so a change to a name list changes them too.
// A campaign's saved telemetry record carries its activation markers, so a new marker
// (firstDeedDone, firstFocusSet, firstPlayPressed) changes the play hashes and adds its
// bytes without moving RNG or UIDs.
const baseline = {
  play:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:2013589264, uid:1574,
      refreshes:2, autosaves:0, stateBytes:1984801, sha256:'5c6bbed16a0292f227a777786de92abdbb8b1aa14bc3c58c85e3b3d7b2bc626c',
      sortedSha256:'2f24eab32a13d577af8db4e4be83cf2e62a1562fa011315af4125c8035d58dc8' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:421720933, uid:1644,
      refreshes:4, autosaves:1, stateBytes:2138752, sha256:'65010c7e303cc259b7b9acfde3437023ec61afe5312794fad4cb4ee28a385757',
      sortedSha256:'506e18788c7c56091a95d7b060e8094d9f57494377982fdf218956f01badf1a9' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:705046803, uid:1689,
      refreshes:6, autosaves:2, stateBytes:2553600, sha256:'cff50d035fd6d65d31149cad9afa58708b59e8b3443427e53997439ad7c4c873',
      sortedSha256:'13cfff270fd6db90432228c1a7de22dd132a9b587d21b24e70808400d2387c67' }
  ],
  observe:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:1765797802, uid:3124,
      refreshes:1, autosaves:0, stateBytes:1937415, sha256:'614ea4f35b57b9b0864bb777053b66fd3cf7bb969682ef15c937324185268249',
      sortedSha256:'fab96e08925844a8c2df25cb37e34074fdbebeb62b5c28c047960761201fa844' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:3084919333, uid:3191,
      refreshes:2, autosaves:0, stateBytes:2087248, sha256:'d8342a8d2cae827fd9872d3062f127b777851490c3b2e3fdb6fa71b01fece150',
      sortedSha256:'cde57a31a16f54106226542b06a2904e2ec7bad48754b728eb34e9706cc757dd' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:3958868576, uid:3240,
      refreshes:3, autosaves:0, stateBytes:2533166, sha256:'cf87359f7a74aa51c35bea31448921e96f2c8f7b2426a3d8334b75d24c9b133e',
      sortedSha256:'6084aac5a26e5c953014ee5d9c9abd2d460a2d6fd435ba8031421bc84714c78c' }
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
