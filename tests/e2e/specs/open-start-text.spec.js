'use strict';
const {test,expect} = require('../support/fixture');
const {openGame} = require('../support/game/navigation');
const {dependsOnRuntime} = require('../support/runtime-dependencies');

dependsOnRuntime(__filename,['index.html','js/main.js','js/starts.js','data/bookmark_manifest.js','data/starts.js',
  'data/bookmark_476.js','data/bookmark_568.js','data/bookmark_634.js','data/bookmark_711.js','data/bookmark_1096.js',
  'data/bookmark_1204_terrain.js','data/bookmark_1241.js','data/mobile_confederations.js','data/starts_mobile_leaders.js',
  'data/starts_imperial_officer.js','data/starts_568.js','data/starts_568_ravenna.js','data/starts_rulers_568.js',
  'data/starts_rulers_568_east.js','data/starts_634_ctesiphon.js','data/starts_634_damascus.js',
  'data/starts_634_frontier.js','data/starts_634_medina.js','data/starts_634_ordinary.js','data/starts_634_rulers.js',
  'data/starts_rulers_711.js','data/starts_crossing_711.js','data/starts_courts_800.js','data/starts_rulers_800.js',
  'data/starts_york_wessex_867.js','data/starts_claimants_1066.js','data/starts_pilgrim_1096.js',
  'data/starts_valencia_1096.js','data/starts_antioch_1096.js','data/starts_western_rulers_1096.js',
  'data/starts_eastern_rulers_1096.js','data/starts_mainz_1096.js','data/starts_tuscany_1096.js',
  'data/starts_laskaris_1204.js','data/starts_perspectives.js','data/starts_1241.js','data/starts_alexander_1241.js',
  'data/starts_frederick_1241.js','data/starts_kyiv_refugees_1241.js','data/starts_novgorod_1241.js',
  'data/starts_silesia_1241.js']);

const OPEN_DATES = ['476','568','634','711','800','867','1066','1096','1204','1241'];

test('open start cards describe their own household without engine wording or a borrowed age', async function ({page},info) {
  await openGame(page,info);
  const result = await page.evaluate(function (dates) {
    const engine = /\b(existing|authored|declared|generated|invented|fictional|seeded|simulation)\b|not in this start|journey ahead on your own|resident communit|pursue their own|share a changing world|face an uncertain/i;
    const faults = [], offered = {};
    function read(where,value) {
      if (typeof value === 'string' && engine.test(value)) faults.push(where + ': ' + value);
    }
    dates.forEach(function (date) {
      offered[date] = 0;
      read(date + ' summary',FBDATA.bookmarks[date] && FBDATA.bookmarks[date].desc);
    });
    FBDATA.startScenarios.forEach(function (sc) {
      const open = (sc.bookmarkIds || []).filter(function (id) { return dates.indexOf(id) >= 0; });
      if (sc.hidden || !open.length) return;
      open.forEach(function (id) { offered[id]++; });
      ['name','desc','intro','intro_f','intro_muslim','intro_other'].forEach(function (field) {
        read(sc.id + ' ' + field,sc[field]);
      });
      const fixed = !!(sc.rulerRealmId || sc.existingPerson || sc.originalPrincipal || sc.mobilePrincipal);
      if (fixed && !sc.familyPresets) faults.push(sc.id + ' offers the default family cards');
      Object.keys(sc.familyPresets || {}).forEach(function (key) {
        const own = sc.familyPresets[key];
        const shared = FBDATA.familyPresets.find(function (preset) { return preset.id === key; });
        ['name','diff','desc'].forEach(function (field) { read(sc.id + ' ' + key + ' ' + field,own[field]); });
        if (fixed && !own.diff) faults.push(sc.id + ' ' + key + ' borrows the default age line');
        const age = /\bage (\d+)\b/.exec(own.diff || shared.diff);
        if (sc.startAge && age && Number(age[1]) !== sc.startAge)
          faults.push(sc.id + ' ' + key + ' shows age ' + age[1] + ' for a start aged ' + sc.startAge);
      });
    });
    return {faults:faults,empty:dates.filter(function (id) { return !offered[id]; })};
  },OPEN_DATES);
  expect(result).toEqual({faults:[],empty:[]});
});
