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
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:2013589264, uid:1563,
      refreshes:2, autosaves:0, stateBytes:1988403, sha256:'0fea4adda995272cf13183b5ec751cc9717ee1a14af3fe36708cd1194ef03aec',
      sortedSha256:'87447de5a0a64f7ba6139eb51cfe9f48bd1cc81a32e247df881ee104b509530f' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:421720933, uid:1633,
      refreshes:4, autosaves:1, stateBytes:2142362, sha256:'2799ca255d47fff01ada75ac206aa47099333bc1f505f174f0b0d20aa52b8d12',
      sortedSha256:'40cb910c7e58cb2467987f1953975f979cd1ee689392ce84c7b2632bbe51e1d1' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:896870394, uid:1681,
      refreshes:8, autosaves:2, stateBytes:2567687, sha256:'71c1fd611bac06e9ff42cd4e9b07edb27fb399e94fbfbb2366635e1f2693759b',
      sortedSha256:'470193b645566d421b7766b47436afe22710a493cd31c0f8175d00365b93f8e4' }
  ],
  observe:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:566067659, uid:3103,
      refreshes:1, autosaves:0, stateBytes:1942506, sha256:'145d1e266aefd3895ed826159e64cc0d561c2f155eb64d0cc92173163bfdfe84',
      sortedSha256:'60c58abbbf09f40ef92f990e507b4e810c5ee5a48e0abbdd899e8de24f47f3df' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:3084919333, uid:3170,
      refreshes:2, autosaves:0, stateBytes:2092452, sha256:'10e93239aa14bc79eadf167761612adce274b7d2910fff18286f1e69d378faa5',
      sortedSha256:'6c53d317a60c9082cc6c73dfe6d0ea37efe84d1f9cca9395dc2d898d94ac2b97' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:4022809773, uid:3223,
      refreshes:3, autosaves:0, stateBytes:2538257, sha256:'00751624b52f7e101308ad8beb34d56dbaa051ecbf87d8a1f6ca0f9eac080c99',
      sortedSha256:'223ff1bf229adf59e0dfe1b8e156ffe3d9150e3b8fda979cc1ee829cf79e5ba3' }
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
