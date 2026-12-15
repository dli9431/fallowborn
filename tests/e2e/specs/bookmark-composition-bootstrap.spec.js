'use strict';
const fs = require('fs');
const path = require('path');
const {test,expect} = require('../support/fixture');
const {installPageGuards} = require('../support/page-contract');
const {openGame} = require('../support/game/navigation');
const {beginBookmarkFromTitle,restoreBookmark,facts} = require('../support/game/bookmark-acceptance');
const {installLegacy568} = require('../support/game/bookmark-composition-legacy');
const {installLegacy634,assertLegacy634} = require('../support/game/bookmark-sources-legacy');
const {manifestRuns,manifestFiles} = require('../fixtures/bookmark-manifest/eager-document');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
// Committed c251ccd2 source, kept immutable as the pre-conversion oracle.
// It executes only inside the owner's approved browser harness.
const frozen = fs.readFileSync(path.resolve(__dirname,'../fixtures/bookmark-composition/634-before-shared.js'),'utf8');
// It placed each ordinary start by name, so the later bound start joins that list.
const ordinary = "['farmer_634','craftsman_634'].forEach(";
if (frozen.split(ordinary).length !== 2) throw new Error('Expected one ordinary start list in the 634 oracle');
const legacy = frozen.replace(ordinary,"['farmer_634','craftsman_634','colonus_634'].forEach(");

dependsOnRuntime(__filename,['index.html','data/bookmark_manifest.js','js/bookmark_sources.js','data/bookmark_634.js','data/starts_634_ordinary.js',
  'data/bookmark_634_identities.js','data/bookmark_634_scaffold_a.js','data/bookmark_634_scaffold_b.js',
  'data/bookmark_634_scaffold_c.js','data/bookmark_634_scaffold_d.js','data/starts.js',
  'data/bookmarks.js','data/geographies.js','data/geography_expansion.js','data/cultures.js',
  'data/political_institutions.js','js/bookmark_composition.js','js/main.js','js/mods.js',
  'js/stories.js','js/title_ids.js','js/world.js','js/starts.js','js/bookmark_setup.js',
  'js/model.js','js/save.js','js/save_v4.js','js/ui_misc.js','js/ui_modals.js',
  'data/bookmark_568.js','data/bookmark_568_composition.js','data/starts_568.js','data/starts_568_ravenna.js',
  'data/starts_rulers_568.js','data/starts_rulers_568_east.js','data/story_ruler_agendas_568.js',
  'data/story_ruler_agendas_568_east.js','data/story_households_568_ravenna.js'].concat(
    manifestFiles(manifestRuns(fs.readFileSync(path.resolve(__dirname,'../../../data/bookmark_manifest.js'),'utf8')))));

// Predecessor sources receive every later implemented native contribution from
// fixtures/bookmark-composition/native-later-contributions.json, so only unreviewed drift differs.
async function catalogue(page) {
  return page.evaluate(function () {
    // The ordinary installer fingerprints every effective authorable root,
    // including ordered start arrays. A name-only mod changes no declaration.
    FB.mods.apply({name:'Composition compatibility'});
    return {signature:FB.mods.sig(),world:FB.mods.fingerprint(FBDATA.bookmarks['634']),
      starts:FBDATA.startScenarios.map(function (start) { return start.id; })};
  });
}

test('shared 634 boot preserves the former catalogue fingerprint and restores an older spent-resource save',async function ({page,browser},info) {
  test.skip(!info.project.name.endsWith('-served'),'The legacy source oracle needs served response interception.');
  const oldContext = await browser.newContext(), oldPage = await oldContext.newPage();
  const oldGuard = installPageGuards(oldPage);
  try {
    await installLegacy568(oldPage);
    await installLegacy634(oldPage,legacy);
    // The two pages share nothing, so boot and fingerprint them together; each
    // full content preparation takes many seconds on a loaded runner.
    await Promise.all([openGame(oldPage,info),openGame(page,info)]);
    await assertLegacy634(oldPage);
    const catalogues = await Promise.all([catalogue(page),catalogue(oldPage)]);
    expect(catalogues[0]).toEqual(catalogues[1]);
    // The ruler families belong to the fresh courts; the older save's world has none.
    for (const side of [page,oldPage]) expect(await side.evaluate(function () {
      return ['baseline','core_courts_v4'].map(function (revision) {
        return FB.bookmark('634',revision).realms.filter(function (realm) {
          return realm.royalCourt && realm.royalCourt.founderId;
        }).map(function (realm) { return realm.royalCourt.founderId; }).sort();
      });
    })).toEqual([[],['adi','heraclius_elder','sasan']]);
    await oldPage.evaluate(function () { FBDATA.bookmarks['634'].revision = 'baseline'; });
    await beginBookmarkFromTitle(oldPage,'634','farmer_634');
    await oldPage.evaluate(function () { FB.state.player.gold -= 3; });
    const expected = await facts(oldPage), saved = await oldPage.evaluate(function () { return FB.save.serialize(); });
    expect(await page.evaluate(function () {
      return new Promise(function (resolve) {
        FB.activateBookmark('867',null,function (error) { resolve(error && error.message || null); });
      });
    })).toBeNull();
    await page.evaluate(function () {
      const raw = FBDATA.bookmarks['634'];
      raw.hidden = true; raw.revisions[raw.revision].hidden = true;
    });
    await restoreBookmark(page,saved);
    expect(await facts(page)).toEqual(expected);
    expect(await page.evaluate(function () {
      return {hidden:FB.bookmark('634').hidden,errors:FBTEST.checkInvariants(),valid:FB.save.v4.validatePlatform(FB.state)};
    })).toEqual({hidden:true,errors:[],valid:true});
  } finally {
    try { expect(oldGuard.faults).toEqual([]); }
    finally { await oldContext.close(); }
  }
});
