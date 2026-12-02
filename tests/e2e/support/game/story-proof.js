'use strict';
const proof = require('../../fixtures/bookmarks/settlement-proof.json');
const { seedModsBeforeBoot } = require('./stored-mod');

// Ordinary persisted JSON keeps source preparation ahead of detached mod
// validation and story registration, on file:// and served boot.
async function installStoryProof(page, additionalMods) {
  const mod = { name:'Settlement story proof', bookmarks:{}, storyInstances:proof.storyInstances };
  mod.bookmarks[proof.bookmark.id] = proof.bookmark;
  await seedModsBeforeBoot(page, [mod].concat(additionalMods || []));
}
module.exports = { installStoryProof };
