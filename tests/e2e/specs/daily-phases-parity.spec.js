'use strict';

const crypto = require('crypto');
const { test, expect } = require('../support/fixture');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

dependsOnRuntime(__filename, [
  'index.html', 'js/main.js', 'js/day_phases.js', 'js/util.js', 'js/actions.js',
  'js/world.js', 'js/events.js', 'js/economy.js', 'js/armies.js', 'js/stories.js',
  'js/building_seasons.js', 'js/systems.js', 'js/treasury.js',
  'js/holywar.js', 'js/tournaments.js', 'js/save.js', 'js/save_v4.js'
]);

// Complete serialized state, RNG and UID captured before extracting the scheduler.
// sha256 follows property order, so it also changes when a state field is created
// in a new place; sortedSha256 does not, which tells the two apart in a failure.
const baseline = {
  play:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:2013589264, uid:1574,
      refreshes:2, autosaves:0, stateBytes:1983555, sha256:'c9ed0c5b364561615056bc817c0260c612e1d85b9efc557607c4a2659e4e5d8e',
      sortedSha256:'c1ca28a4d46dc79fc7eae1a6f9d92add5cb5c53264ddeda74a4892dea4a24bf6' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:421720933, uid:1645,
      refreshes:4, autosaves:1, stateBytes:2137588, sha256:'21d1eae0d859130cd134b4ac029315ed19a842975853d6143425dec7617a2df4',
      sortedSha256:'5162c851a28d53f5274fbdb9aeb24e56e3889b24e39606d7b4341ea2a958f0ef' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:705046803, uid:1690,
      refreshes:6, autosaves:2, stateBytes:2552795, sha256:'e286dc622bc7ce2281c51db8dd6b283a353b8a93803ee4cbdb56cbcb7fdda7b4',
      sortedSha256:'20063f9e419a5fa1208306a032835ad086a0247df9b9d4b9b3757ce096d29c31' }
  ],
  observe:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:1765797802, uid:3124,
      refreshes:1, autosaves:0, stateBytes:1936190, sha256:'c0a24063b45f153c165e3f2a3cebbeddba657c4030ccd369a727f974163fe61e',
      sortedSha256:'a440be7de3501788753b27fbb7914a9a0f3d48ef099492128bcf00db05866c33' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:3084919333, uid:3191,
      refreshes:2, autosaves:0, stateBytes:2085621, sha256:'bdac99e1b6e74e91f6b76bc6fe1d1a58d18b6940c96a522df36cfb44835ac94b',
      sortedSha256:'73a1e0d634857d2e52689d1920fbfb23a0d792d2b15fcb61ccab3af63edb0ac5' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:3958868576, uid:3241,
      refreshes:3, autosaves:0, stateBytes:2532081, sha256:'decafad6ce81d77901c2582424f40eae65d0843b1c1bf9d5666bf05f6d9b0994',
      sortedSha256:'971a9eaca5f13047d124de79db5b755317493904389774028f29bbf17cd91530' }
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
      await startDeterministicGame(page);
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
