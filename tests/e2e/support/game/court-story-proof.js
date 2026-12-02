'use strict';
const fixture = require('../../fixtures/bookmarks/court-proof.json');
const { seedModsBeforeBoot } = require('./stored-mod');

async function installCourtProof(page) {
  const mod = { name:'Court story proof', bookmarks:{}, storyInstances:fixture.storyInstances,
    settlementSites:fixture.settlementSites,
    // Ordinary imports require introduction text and the soldier's male sex.
    // Complete the literal start without mutating the shared fixture.
    startScenarios:fixture.startScenarios.map(function (start) {
      return Object.assign({ intro:start.desc, sex:'m' }, start);
    }) };
  mod.bookmarks[fixture.bookmark.id] = fixture.bookmark;
  await seedModsBeforeBoot(page, mod);
}
module.exports = { installCourtProof };
