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
// The first day adds the county name record (state.placeNames), empty here because no 867
// clock runs. House and lordship names keep their county's opening name, so a change to
// data/place_names.js changes the hashes and bytes too, never RNG or UIDs.
// Since 0df5e71f every creation step draws on its own stream, which moved every
// value below once; a step that draws more or less now moves only its own part.
const baseline = {
  play:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:3090597222, uid:21,
      refreshes:2, autosaves:0, stateBytes:1982215, sha256:'af2213edcb87c809ba67b127ca0bb0b59399d2aca4be123317055e86e92e56b1',
      sortedSha256:'30c984b7672388a47dd46a8ec4ad469ff181e70ee385debc438e40f655074ea9' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:1754493679, uid:93,
      refreshes:4, autosaves:1, stateBytes:2139505, sha256:'137dfa8bc9977ed341323a1f70c3e5ba010aad0a0906332d6db1b07181a5e8ca',
      sortedSha256:'c172ce3d363ca7f476880c6b067f495451c5062c7fda5d1c6e1d68d15f7c6444' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:1789631061, uid:133,
      refreshes:8, autosaves:2, stateBytes:2566485, sha256:'82a9e3a688b9103b376699c73eaf0ddf139ed533c352442eb1f61b28b1f5a5d0',
      sortedSha256:'f9b68fde9e3caaf9f4601732b4cf25726ad144a5545c92d6c9738c6195abdc37' }
  ],
  observe:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:755475159, uid:38,
      refreshes:1, autosaves:0, stateBytes:1958932, sha256:'9ba9e319e960919e9540907773bc24543a1f99c25e870543e5d3e74edacca669',
      sortedSha256:'0cb45afc999639f48e8d843d1f9024f4b6da448196282e1859a42f14295ee382' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:2266420281, uid:103,
      refreshes:2, autosaves:0, stateBytes:2108599, sha256:'947ae6e81f8a97e3881f677c6047ea7574e278336c7b0d9201b9c9fdd4c7f3aa',
      sortedSha256:'386c8e9793c0cd6639ea8f03311232b3238f23e3d10b87843fa3003bffa180b9' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:613026844, uid:142,
      refreshes:3, autosaves:0, stateBytes:2550402, sha256:'774af96795def3287dbe84a40c22b78813af2e21595a044c68e33378aef3f423',
      sortedSha256:'d1437dc0b05852e283b7a3ed5eff4aa30249a6929fedde184572e13856ac49a3' }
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
              countyNames:Object.keys(FBDATA.placeNames).map(function (id) { return FB.world.byId[id].name; }),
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
        /* Report the county name record, the state without it, and the fields
           holding a name from that table, so a moved fingerprint shows whether
           the record, saved names or something else moved it. */
        const rest = JSON.parse(state), record = rest.placeNames, shown = capture.countyNames, holding = {};
        delete rest.placeNames;
        delete capture.countyNames;
        Object.keys(rest).forEach(function (key) {
          const text = JSON.stringify(rest[key]) || '';
          const found = shown.filter(function (name) { return text.indexOf(name) >= 0; });
          if (found.length) holding[key] = found;
        });
        const restText = JSON.stringify(rest);
        console.log('DAILY_PARITY_NAMES ' + JSON.stringify({ mode:mode, name:capture.name, record:record,
          restBytes:Buffer.byteLength(restText, 'utf8'),
          restSha256:crypto.createHash('sha256').update(restText).digest('hex'), holding:holding }));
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
