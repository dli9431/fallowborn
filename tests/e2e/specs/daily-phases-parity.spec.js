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
// Since 0df5e71f every creation step draws on its own stream, which moved every
// value below once; a step that draws more or less now moves only its own part.
const baseline = {
  play:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:3090597222, uid:21,
      refreshes:2, autosaves:0, stateBytes:1982143, sha256:'fa845a3a47b906fbbd3bddb50f458d6a7641088b8620088a7aba7bd20c21b65a',
      sortedSha256:'a804a2b4eca31c09fc67fac71855c64abb89f5c6aabb907d812e50598b023c67' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:1754493679, uid:93,
      refreshes:4, autosaves:1, stateBytes:2139433, sha256:'db6f0e3268d8f242fd11e417e02eb7ab5c103e5c76fc77d4fc8d50d08365ad3f',
      sortedSha256:'4c5c0e205e8c02ec6829a96db1f32af8458c6049807e85476e51ebbeba76fae6' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:1789631061, uid:133,
      refreshes:8, autosaves:2, stateBytes:2566414, sha256:'bf6e715b9fa178216d81f3b02c7f66ab32b4beb9cc1cdd6a32eb090f0244439a',
      sortedSha256:'974c237f1ffe18ff9b756b7cc31adce38e8bcee284134b6c9c1bc0b402a3b4d5' }
  ],
  observe:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:755475159, uid:38,
      refreshes:1, autosaves:0, stateBytes:1958878, sha256:'eff582461c46eb3e2ab154dd411336b7608e09304a244ca17d3b819fc240ef8b',
      sortedSha256:'2a69f2fc077b027eca3e61f0c927adad0ae86faffd19362569edad310b67f4bc' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:2266420281, uid:103,
      refreshes:2, autosaves:0, stateBytes:2108545, sha256:'9641f115712e460df40fe3740e44e1c95bcd37e7aed4198e7e586fc32dc830cb',
      sortedSha256:'a1fbd05876b9cabbe2aaaa8be944655b8160ebc8fc124716c597500cfdb4f80d' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:613026844, uid:142,
      refreshes:3, autosaves:0, stateBytes:2550349, sha256:'2fd2d006378ce6ac81ad8a6b919ba8e7dc8760824ebcba9bb97b5fe346bf815f',
      sortedSha256:'be860cfe11883048bf0b2d38bb14d3bc5b5fc37bfdac12d94e8461f638ab3a9e' }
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
