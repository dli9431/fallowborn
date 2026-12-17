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
// The first day adds the county name record (state.placeNames): the group each named 867
// county opens with. House and lordship names keep their county's opening name, so a change
// to data/place_names.js or a region file changes the hashes and bytes too, never RNG or UIDs.
// The table covers the whole map, so only the counties this world has are reported.
// Each county's weather (js/weather.js) multiplies march days, battle quality and the
// supply use of hosts in the field, so a weather table change can move the hashes and,
// through the choices of those hosts, RNG; weather itself draws nothing.
// Weather also scales farming yield and renewing site capacity, and decides where a
// lean harvest market shock takes hold, so a weather table change can move them too.
// County resources (data/county_resources.js) add to each county's seasonal market
// output and ease mounted men's supply use, so a change to their table or effects
// moves the season and year hashes and bytes and, through prices and hosts, can move
// RNG. Their introduction moved only those four records' stocks and prices.
// Since 0df5e71f every creation step draws on its own stream, which moved every
// value below once; a step that draws more or less now moves only its own part.
const baseline = {
  play:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:3090597222, uid:21,
      refreshes:2, autosaves:0, stateBytes:1983423, sha256:'25bb40a657d002d8150b9b7264f9aca9b10919b1f62952efd757c0093f31655f',
      sortedSha256:'4be9c96a3bd095eebbb8d07336d25ea6793b9f3fb271b440c847890c1efb151d' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:1754493679, uid:93,
      refreshes:4, autosaves:1, stateBytes:2140891, sha256:'551fe108a27aa752455334a9ff47222078ebc84413d07203402be324541225cd',
      sortedSha256:'88f02ed5e5f84375aa47e01eeef4478013d326e19da8d9a596fc1ea99d41d48e' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:1789631061, uid:133,
      refreshes:8, autosaves:2, stateBytes:2567897, sha256:'a7232520bcafe66f89c05d7e54d775176ad2ff7f922d31f01b06dbb2e241d8d6',
      sortedSha256:'db843029bad1e92b9d8eec582fce4e731a4f6badba803812285f9c896f08eee2' }
  ],
  observe:[
    { name:'day', result:'day', turn:10, date:{ year:867, season:0, day:11 }, rng:755475159, uid:38,
      refreshes:1, autosaves:0, stateBytes:1960150, sha256:'8fe224cb06eb36d0fae7e7f6283867733db73ec228f749d7ae7d98ed11e0b8c0',
      sortedSha256:'0914f45ccf24284f22d7ebd7ba602d68f36d4f0666eaceb0c4992a09cc389889' },
    { name:'season', result:'season', turn:90, date:{ year:867, season:1, day:1 }, rng:2266420281, uid:103,
      refreshes:2, autosaves:0, stateBytes:2110042, sha256:'7c3d5771bcc96c28ea04e39c391bc52b20e759ba4dd439cc9d79f48db5a6f000',
      sortedSha256:'8e55f140a768cd5e07f8cbb2f87518d1d724b0ced803902ada19325ef998e983' },
    { name:'year', result:'season', turn:360, date:{ year:868, season:0, day:1 }, rng:613026844, uid:142,
      refreshes:3, autosaves:0, stateBytes:2551830, sha256:'9035ba8daf261c7edcdb4d5971875a0197cb53b4e76d3c9b500fa4b5067760c0',
      sortedSha256:'6ce188fc5412f89984dfffc6da286f9d837acb13a747efa278257b92c3ded3a5' }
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
              countyNames:Object.keys(FBDATA.placeNames).filter(function (id) { return !!FB.world.byId[id]; })
                .map(function (id) { return FB.world.byId[id].name; }),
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
