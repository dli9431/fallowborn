'use strict';
const fs = require('fs');
const path = require('path');
const {test,expect} = require('../support/fixture');
const {openGame,targetUrl,prepareGameContent} = require('../support/game/navigation');
const {installPageGuards} = require('../support/page-contract');
const {installNativeLegacy,nativeSourceFiles,assertLegacy634} = require('../support/game/bookmark-sources-legacy');
const {laterContributions} = require('../support/game/bookmark-sources-legacy');
const {manifestRuns,manifestFiles} = require('../fixtures/bookmark-manifest/eager-document');
const {beginBookmarkFromTitle,restoreBookmark,facts} = require('../support/game/bookmark-acceptance');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
// Each proof uses fresh fixture pages or explicitly created isolated contexts.
test.describe.configure({mode:'parallel'});
test.afterEach(async function ({page},info) {
  if (info.status !== info.expectedStatus) console.log('Native source failure view: ' + await page.locator('body').innerText());
});
const remaining = ['476','493','711','800','867','1066','1096','1204','1241'];
const allWorlds = ['451','476','493','568','634','711','800','867','1066','1096','1204','1241'];
const examples = [require('../fixtures/authoring/existing-person-harbor.json'),require('../fixtures/authoring/existing-person-dune.json')];
const lazyFiles = manifestFiles(manifestRuns(fs.readFileSync(path.resolve(__dirname,'../../../data/bookmark_manifest.js'),'utf8')));
// Read the fingerprint owner's explicit public-root list as text. All those
// definitions, including roots omitted from effective-1 until authored, remain
// in the retained projection; no game script executes in Node.
const modSource = fs.readFileSync(path.resolve(__dirname,'../../../js/mods.js'),'utf8');
const publicRoots = Array.from(modSource.match(/const PUBLIC_KEYS = \{([\s\S]*?)\n  \};/)[1]
  .matchAll(/(\w+):true/g),function (match) { return match[1]; }).concat(['faithDefaults','defaultGeography']);
dependsOnRuntime(__filename,['index.html','data/bookmark_manifest.js','js/bookmark_sources.js','js/bookmark_composition.js','js/mods.js',
  'js/main.js','js/world.js','js/starts.js','js/stories.js','js/story_track.js','js/model.js','js/bookmark_setup.js',
  'js/save.js','js/save_v4.js','js/ui_misc.js','js/ui_modals.js','js/events.js',
  'js/justice.js','js/federates.js','js/religious_institutions.js','js/story_household_refuge.js','js/story_household_party.js','js/ai_decisions.js','js/government_aristocracy.js',
  'data/bookmark_sources.js','data/bookmarks.js','data/starts.js','data/geographies.js',
  'data/settlements.js','data/settlements_real.js','data/cultures.js','data/eras.js','data/technology.js','data/religious_institutions.js','data/ai_decisions.js'].concat(nativeSourceFiles,lazyFiles));

// Predecessor sources receive every later implemented native contribution from
// fixtures/bookmark-composition/native-later-contributions.json, so only unreviewed drift differs.
// signatureOnly stops after the whole-projection fingerprint. The per-root,
// story, world and revision validation report costs several seconds per page,
// so only the caller that compares that report builds it.
async function catalogue(page,signatureOnly) {
  return page.evaluate(function (input) {
    const projected = {};
    input.roots.forEach(function (key) { if (Object.prototype.hasOwnProperty.call(FBDATA,key)) projected[key] = FBDATA[key]; });
    const signature = FB.mods.fingerprint(projected);
    if (input.signatureOnly) return {signature:signature};
    const roots = {};
    Object.keys(projected).forEach(function (key) { roots[key] = FB.mods.fingerprint({value:projected[key]}); });
    return {signature:signature,roots:roots,starts:FBDATA.startScenarios.map(function (row) { return row.id; }),
      declarations:Object.keys(FBDATA.storyInstances),registry:FB.stories.list().map(function (row) { return row.id; }),
      stories:Object.keys(FBDATA.storyInstances).map(function (id) { return {id:id,fingerprint:FB.mods.fingerprint(FBDATA.storyInstances[id])}; }),
      worlds:input.ids.map(function (id) { if (!projected.bookmarks[id]) return {id:id,missing:true}; return {id:id,raw:FB.mods.fingerprint(projected.bookmarks[id]),
        revisions:FB.bookmarkRevisions(id,projected.bookmarks[id]).map(function (world) { return world.revision; }),
        faults:FB.bookmarkRevisions(id,projected.bookmarks[id]).map(function (world) { return FB.validateBookmark(world); })}; })};
  },{ids:allWorlds,roots:publicRoots,signatureOnly:!!signatureOnly});
}
async function withLegacy(browser,fn) {
  const context = await browser.newContext(), page = await context.newPage(), guard = installPageGuards(page);
  try {
    await installNativeLegacy(page);
    return await fn(page);
  }
  finally { try { expect(guard.faults).toEqual([]); } finally { await context.close(); } }
}

async function watchPublicationReuse(page) {
  await page.route('**/js/main.js',async function (route) {
    const response = await route.fetch();
    function watch() {
      const calls = window.__nativePublicationCalls = [];
      ['reviewSource','prepareSource'].forEach(function (method) {
        const original = FB.bookmarkCompositions[method];
        FB.bookmarkCompositions[method] = function (input) {
          const ticket = original.apply(this,arguments), publish = ticket.publish;
          const row = {id:input.id,method:method,published:false};
          calls.push(row);
          ticket.publish = function () {
            const result = publish.apply(this,arguments);
            row.published = result.published;
            return result;
          };
          return ticket;
        };
      });
    }
    await route.fulfill({response:response,body:'(' + watch.toString() + ')();\n' + await response.text()});
  });
}

test('every recorded later contribution matches its frozen copies and the current source exactly once',async function () {
  // The page oracles stop at the first mismatch. This text review names every
  // stale record at once, for each frozen copy that receives the list.
  const faults = [], game = path.resolve(__dirname,'../../..');
  for (const folder of ['native-before-shared','568-before-shared']) {
    const bodies = {};
    for (const change of laterContributions) {
      const name = path.basename(change.file), frozen = path.resolve(__dirname,'../fixtures/bookmark-composition',folder,name);
      if (folder === '568-before-shared' && !fs.existsSync(frozen)) continue;
      if (bodies[name] === undefined) bodies[name] = fs.readFileSync(frozen,'utf8');
      const before = bodies[name].split(change.before).length - 1;
      const after = fs.readFileSync(path.join(game,change.current || change.file),'utf8').split(change.after).length - 1;
      if (before !== 1 || after !== 1)
        faults.push(folder + '/' + name + ': frozen ' + before + ', current ' + after + ': ' + change.before.slice(0,80));
      bodies[name] = bodies[name].replace(change.before,function () { return change.after; });
    }
  }
  expect(laterContributions.length).toBeGreaterThan(0);
  expect(faults).toEqual([]);
});

test('all native owners and retained revisions validate on served and file origins without replaying initialization',async function ({page},info) {
  await openGame(page,info);
  const result = await page.evaluate(function (input) {
    const root = FBDATA, before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter(), registry = FB.stories.list();
    const reports = FB.bookmarkCompositions.publishPending();
    return {worlds:Object.keys(FBDATA.bookmarks),published:input.ids.every(function (id) {
      return reports.some(function (row) { return row.bookmarkId === id && row.published; });
    }),faults:input.ids.map(function (id) { return FB.bookmarkRevisions(id).map(function (world) { return FB.validateBookmark(world); }); }),
      imports:input.examples.map(function (example) { return FB.mods.validate(example); }),
      sharedFaults:FB.religiousInstitutionCatalogFaults(FBDATA).concat(FB.validateLegalTraditions()),
      refugeParty:!!FB.stories.get('mainz_party_1096') && !!FB.stories.get('mainz_refuge_1096'),
      unchanged:root === FBDATA && before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() && registry.every(function (row,i) { return FB.stories.list()[i] === row; })};
  },{ids:allWorlds,examples:examples});
  expect(result).toMatchObject({worlds:allWorlds,published:true,imports:[[],[]],sharedFaults:[],refugeParty:true,unchanged:true});
  result.faults.forEach(function (revisions) { revisions.forEach(function (faults) { expect(faults).toEqual([]); }); });
  await page.getByRole('button',{name:'New Game',exact:true}).click();
  await expect(page.locator('#bookmarklist [data-bookmark="867"]')).toBeVisible();
  await expect(page.locator('#bookmarklist [data-bookmark="1066"]')).toBeVisible();
});

test('every retained native world, start and story keeps its former complete projection fingerprint and order',async function ({page,browser},info) {
  test.skip(!info.project.name.endsWith('-served'),'Pinned source interception requires a served origin.');
  await withLegacy(browser,async function (oldPage) {
    await Promise.all([openGame(page,info),openGame(oldPage,info)]);
    expect(await oldPage.evaluate(function (files) {
      return Array.from(document.scripts).map(function (script) { return script.getAttribute('src'); })
        .filter(function (file) { return files.indexOf(file) >= 0; });
    },lazyFiles)).toEqual(lazyFiles);
    await assertLegacy634(oldPage);
    // The former page builds the action catalogue before 634 publishes; a deed
    // dated 634 still validates, so the consumers defined after it exist.
    expect(await oldPage.evaluate(function () {
      const deed = FBDATA.deeds.find(function (row) { return row.id === 'west_levy_church_tithe'; });
      return {dates:deed.visibility.bookmarksAny.indexOf('634') >= 0,
        consumers:['domainCountyLevyBase','playerTaxParts','warCauses','aiCanBuildAt'].filter(function (name) { return typeof FB[name] !== 'function'; })};
    })).toEqual({dates:true,consumers:[]});
    expect(await page.evaluate(function () { return FBDATA.bookmarks['634'].hidden; })).toBeUndefined();
    const actual = await catalogue(page), former = await catalogue(oldPage);
    const sources = await oldPage.evaluate(function () { return FB.bookmarkCompositions.sourceReports(); });
    expect(actual,JSON.stringify({roots:Object.keys(actual.roots).filter(function (key) {
      return actual.roots[key] !== former.roots[key];
    }),sources:sources})).toEqual(former);
    expect(await page.evaluate(function () {
      const raw = FBDATA.bookmarks['634'], fresh = raw.revisions.scenery_protected_v1;
      return {current:raw.revision,revisions:Object.keys(raw.revisions),fields:Object.keys(fresh),
        rows:fresh.provinces.map(function (row,i) {
          return JSON.stringify(row) === JSON.stringify(raw.provinces[i].wasteland
            ? Object.assign({},raw.provinces[i],{settlementPolicy:'protected'}) : raw.provinces[i]);
        }),count:fresh.provinces.length,faults:FB.validateBookmark(FB.bookmark('634'))};
    })).toEqual({current:'core_courts_v4',revisions:['baseline','scenery_protected_v1','ordinary_settlement_v2','core_identities_v3','core_courts_v4'],fields:['provinces'],
      rows:Array(527).fill(true),count:527,faults:[]});
    actual.worlds.forEach(function (world) { expect(world.faults.every(function (faults) { return !faults.length; })).toBe(true); });
    expect(await page.evaluate(function () {
      return FB.bookmarkCompositions.sourceReports().filter(function (row) { return row.bookmarkId; }).every(function (row) { return row.published; });
    })).toBe(true);
  });
});

test('retained event reference review stays detached and ordinary JSON validation stays strict',async function ({browser},info) {
  test.skip(!info.project.name.endsWith('-served'),'Pinned source interception requires a served origin.');
  await withLegacy(browser,async function (page) {
    await openGame(page,info);
    const result = await page.evaluate(function () {
      const source = FBDATA.events.find(function (event) { return event.pack === 'dated_568' && event.options.some(function (option) {
        return option.review && option.review.type === 'story_choice';
      }); });
      if (!source) throw new Error('Missing dated household review declaration.');
      const row = JSON.parse(JSON.stringify(source)); row.id = 'retained_reference_probe_568';
      const mod = {name:'Retained reference validation',events:[row]};
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const accepted = FB.mods.validate(JSON.parse(JSON.stringify(mod)));
      row.options.find(function (option) { return option.review; }).review.args.storyId = 'missing_retained_story';
      const rejected = FB.mods.validate(JSON.parse(JSON.stringify(mod)));
      return {accepted:accepted,rejected:rejected.length > 0,
        detached:!Object.prototype.hasOwnProperty.call(FBDATA,'bookmarkCompositionReferences'),
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()};
    });
    expect(result).toEqual({accepted:[],rejected:true,detached:true,pure:true});
  });
});

test('guarded principal publication and detached birthplace checks use the candidate story registry',async function ({page},info) {
  await openGame(page,info);
  expect(await page.evaluate(function () {
    const world = FB.bookmark('1241'), start = FBDATA.startScenarios.find(function (row) { return row.id === 'koten_1241'; });
    if (!start) return {published:false};
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter(), registry = FB.stories.list();
    const candidate = FB.stories.compile(FBDATA.storyInstances), without = Object.assign({},FBDATA.storyInstances);
    delete without.koten_safety_1241;
    const missing = FB.stories.compile(without), liveGet = FB.stories.get;
    let allowed, faults, report, unavailable;
    try {
      FB.stories.get = function () { return undefined; };
      allowed = FB.startProvinceAllowed(start,world,start.fixedProvinceId,candidate);
      faults = FB.mods.startDefinitionFaults(start,world,candidate);
      report = FB.startRequirementReport(start,world,null,candidate);
      unavailable = !FB.startProvinceAllowed(start,world,start.fixedProvinceId,missing);
    } finally { FB.stories.get = liveGet; }
    return {published:true,offered:world.starts.indexOf(start.id) >= 0,story:!!FB.stories.get('koten_safety_1241'),
      allowed:allowed,faults:faults,valid:report.valid,unavailable:unavailable,
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() &&
        registry.every(function (row,i) { return row === FB.stories.list()[i]; })};
  })).toEqual({published:true,offered:true,story:true,allowed:true,faults:[],valid:true,unavailable:true,pure:true});
});

for (const id of remaining) for (const retained of [false,true]) {
  test(id + ' restores a former ' + (retained ? 'baseline' : 'fresh') + ' campaign with spent resources',async function ({page,browser},info) {
    test.skip(!info.project.name.endsWith('-served'),'Pinned source interception requires a served origin.');
    await withLegacy(browser,async function (oldPage) {
      await Promise.all([openGame(page,info),openGame(oldPage,info)]);
      const catalogues = await Promise.all([catalogue(page,true),catalogue(oldPage,true)]);
      expect(catalogues[0].signature).toBe(catalogues[1].signature);
      if (retained) await oldPage.evaluate(function (id) {
        if (FBDATA.bookmarks[id].revisions && FBDATA.bookmarks[id].revisions.baseline) FBDATA.bookmarks[id].revision = 'baseline';
      },id);
      await beginBookmarkFromTitle(oldPage,id);
      await oldPage.evaluate(function () { FB.state.player.gold = Math.max(0,FB.state.player.gold - 3); });
      const expected = await facts(oldPage), saved = await oldPage.evaluate(function () { return FB.save.serialize(); });
      await page.evaluate(function (id) { FBDATA.bookmarks[id].hidden = true; },id);
      await restoreBookmark(page,saved);
      expect(await facts(page)).toEqual(expected);
      expect(await page.evaluate(function () { return {faults:FBTEST.checkInvariants(),valid:FB.save.v4.validatePlatform(FB.state)}; })).toEqual({faults:[],valid:true});
    });
  });
}

for (const id of remaining) {
  test('a rejected ' + id + ' world leaves the other date owners and an ordinary campaign available',async function ({page},info) {
    test.skip(!info.project.name.endsWith('-served'),'Source fault injection requires a served origin.');
    await page.route('**/data/bookmark_sources.js',function (route) {
      return route.fulfill({contentType:'application/javascript',body:
        'FB.bookmarkSources.stage({source:"native-world-fault",bookmarks:[' + JSON.stringify(id) + '],catalogs:[]},function(FBDATA){var b=FBDATA.bookmarks[' + JSON.stringify(id) + '];[b].concat(Object.values(b.revisions||{})).forEach(function(layer){(layer.realms||[]).filter(function(r){return !r.nonTerritorial;}).slice(0,1).forEach(function(r){r.capital="native_unknown_county";});});});\nFB.bookmarkSources.finish(' + JSON.stringify(allWorlds) + ');'});
    });
    await openGame(page,info);
    const results = await page.evaluate(function (id) {
      return {absent:!FBDATA.bookmarks[id],reports:FB.bookmarkCompositions.sourceReports().filter(function (row) { return row.bookmarkId; })
        .map(function (row) { return {id:row.bookmarkId,published:row.published,faults:row.worldFaults}; })};
    },id);
    expect(results.absent).toBe(true);
    expect(results.reports.find(function (row) { return row.id === id; }).faults.join(' ')).toContain('native_unknown_county');
    expect(results.reports.filter(function (row) { return row.id !== id; }).every(function (row) { return row.published; })).toBe(true);
    if (id === '476') {
      expect(await page.evaluate(function () {
        const live = FBDATA, before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
        const valid = !!FB.validateTenureData();
        function rejected(fn) { try { fn(); return false; } catch (error) { return /unknown bookmark/.test(error.message); } }
        const explicit = rejected(function () { FB.validateTenureData(JSON.parse(JSON.stringify(live.tenureArchetypes))); });
        let detached;
        try {
          window.FBDATA = Object.assign({},live);
          detached = rejected(function () { FB.validateTenureData(); });
        } finally { window.FBDATA = live; }
        const unknown = JSON.parse(JSON.stringify(live.tenureArchetypes));
        unknown.roman_estate.selector.bookmarksAny = ['unknown_native_date'];
        return {valid:valid,explicit:explicit,detached:detached,unknown:rejected(function () { FB.validateTenureData(unknown); }),
          absent:!FBDATA.bookmarks['476'],pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()};
      })).toEqual({valid:true,explicit:true,detached:true,unknown:true,absent:true,pure:true});
    }
    await beginBookmarkFromTitle(page,id === '867' ? '1066' : '867');
  });
}

for (const id of remaining) {
  test('a malformed ' + id + ' start is withheld while its world and healthy siblings remain usable',async function ({page},info) {
    test.skip(!info.project.name.endsWith('-served'),'Source fault injection requires a served origin.');
    await watchPublicationReuse(page);
    await page.route('**/data/bookmark_sources.js',function (route) {
      return route.fulfill({contentType:'application/javascript',body:
        'FB.bookmarkSources.stage({source:"native-start-fault",bookmarks:[' + JSON.stringify(id) + '],catalogs:[]},function(FBDATA){var b=FBDATA.bookmarks[' + JSON.stringify(id) + '];var row=FBDATA.startScenarios.find(function(s){return FB.bookmarkSources.matches(s,b.id,b.era)&&!s.hidden&&!s.rulerRealmId&&(s.profession==="farmer"||s.profession==="craftsman");});window.__nativeRejected=row.id;row.gold=-1;});\nFB.bookmarkSources.finish(' + JSON.stringify(allWorlds) + ');'});
    });
    await openGame(page,info);
    const result = await page.evaluate(function (id) {
      const name = window.__nativeRejected, report = FB.bookmarkCompositions.sourceReports().find(function (row) { return row.bookmarkId === id; });
      return {report:report,calls:window.__nativePublicationCalls,absent:!FBDATA.startScenarios.some(function (row) { return row.id === name; }),
        rejected:report.starts.find(function (unit) { return unit.id === name; }),faults:FB.validateBookmark(FB.bookmark(id))};
    },id);
    expect(result).toMatchObject({report:{published:true},absent:true,faults:[],rejected:{ready:false}});
    expect(result.rejected.faults.join(' ')).toContain('gold');
    const worlds = result.calls.filter(function (row) { return row.id !== 'native_unattached_declarations'; });
    expect(worlds.filter(function (row) { return row.method === 'reviewSource'; })).toHaveLength(allWorlds.length);
    expect(worlds.some(function (row) { return row.method === 'reviewSource' && row.published; })).toBe(true);
    expect(worlds.filter(function (row) { return row.method === 'prepareSource'; }).length).toBeLessThan(allWorlds.length);
    await beginBookmarkFromTitle(page,id);
  });
}

test('an empty published story catalogue preserves failed-source diagnostics and completes title boot on standard',async function ({page},info) {
  test.skip(!info.project.name.endsWith('-served'),'Publication fault injection requires a served origin.');
  await page.route('**/js/main.js',async function (route) {
    const response = await route.fetch();
    const prefix = 'window.__nativeEmptyStories=!FBDATA.storyInstances;FB.bookmarkCompositions.reviewSource=function(input){return {report:function(){return {id:input.id,source:input.source,bookmarkId:input.bookmark.id,ready:false,worldFaults:["Native publication rejection probe"],starts:[]};}};};\n';
    await route.fulfill({response:response,body:prefix + await response.text()});
  });
  await page.goto(targetUrl(info),{waitUntil:'domcontentloaded'});
  await expect.poll(function () { return page.evaluate(function () { return !!(window.FB && FB.game && FB.game.bootReady); }); },{timeout:30000}).toBe(true);
  await prepareGameContent(page);
  const result = await page.evaluate(function () {
    return {absentBeforePublication:window.__nativeEmptyStories,ready:FB.game.bootReady,
      worlds:Object.keys(FBDATA.bookmarks),declarations:Object.keys(FBDATA.storyInstances),
      reports:FB.bookmarkCompositions.sourceReports().map(function (row) {
        return {id:row.bookmarkId,published:row.published,faults:row.worldFaults};
      })};
  });
  expect(result).toMatchObject({absentBeforePublication:true,ready:true,worlds:[],declarations:[]});
  expect(result.reports.map(function (row) { return row.id; }).sort()).toEqual(allWorlds.slice().sort());
  result.reports.forEach(function (row) { expect(row).toMatchObject({published:false,faults:['Native publication rejection probe']}); });
});

test('the full source barrier stays detached and all healthy dates publish on standard',async function ({page},info) {
  test.skip(!info.project.name.endsWith('-served'),'Source barrier interception requires a served origin.');
  await page.route('**/data/bookmark_sources.js',function (route) {
    return route.fulfill({contentType:'application/javascript',body:
      'window.__nativeBarrier={worlds:Object.keys(FBDATA.bookmarks),stories:Object.keys(FBDATA.storyInstances||{}),engine:!!FB.mods};FB.bookmarkSources.finish(' + JSON.stringify(allWorlds) + ');'});
  });
  await openGame(page,info);
  expect(await page.evaluate(function (ids) {
    const before = JSON.stringify(FBDATA), root = FBDATA, rng = FB.getRngState(), uid = FB.getUidCounter();
    const registry = FB.stories.list(), reports = FB.bookmarkCompositions.publishPending();
    return {barrier:window.__nativeBarrier,worlds:Object.keys(FBDATA.bookmarks),
      published:ids.every(function (id) { return reports.some(function (row) { return row.bookmarkId === id && row.published; }); }),
      reused:root===FBDATA&&before===JSON.stringify(FBDATA)&&registry.every(function (row,i) { return FB.stories.list()[i]===row; }),
      pure:rng===FB.getRngState()&&uid===FB.getUidCounter(),faults:ids.map(function (id) { return FB.validateBookmark(FB.bookmark(id)); })};
  },allWorlds)).toEqual({barrier:{worlds:['867','1066'],stories:[],engine:false},worlds:allWorlds,published:true,reused:true,pure:true,faults:allWorlds.map(function () { return []; })});
});
