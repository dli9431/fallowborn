'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {test,expect} = require('../support/fixture');
test.describe.configure({mode:'parallel'});
const {openTitle,prepareGameContent} = require('../support/game/navigation');
const {beginBookmarkFromTitle} = require('../support/game/bookmark-acceptance');
const {dependsOnFixtureGuard} = require('../support/runtime-dependencies');
const {installPageGuards} = require('../support/page-contract');
const reference = require('../fixtures/content-preparation/reference.json');
const physicalReference = require('../fixtures/content-preparation/physical-sites-reference.json');
const copyReference = require('../fixtures/content-preparation/copy-traversal-reference.json');
const overlay = fs.readFileSync(path.resolve(__dirname,'../fixtures/634-core-identities/household-overlay.json'),'utf8');
const malformed = fs.readFileSync(path.resolve(__dirname,'../fixtures/authoring/ctesiphon-household-plans.json'),'utf8');
dependsOnFixtureGuard(__filename);

async function referenceSources(page) {
  for (const file of reference.files) {
    let text = fs.readFileSync(path.resolve(__dirname,'../../..',file.path),'utf8').replace(/\r\n/g,'\n');
    for (const patch of file.patches) {
      expect(text.split(patch.current).length, 'reference anchor: ' + file.path).toBe(2);
      text = text.replace(patch.current,patch.reference);
    }
    await page.route('**/' + file.path,function (route) {
      return route.fulfill({contentType:'application/javascript',body:text});
    });
  }
}

async function snapshot(page) {
  return page.evaluate(async function () {
    async function digest(value) {
      const bytes = new TextEncoder().encode(JSON.stringify(value));
      const hash = await crypto.subtle.digest('SHA-256',bytes);
      return Array.from(new Uint8Array(hash)).map(function (n) { return n.toString(16).padStart(2,'0'); }).join('');
    }
    return {data:await digest(FBDATA), revisions:await digest(Object.keys(FBDATA.bookmarks).map(function (id) {
      return FB.bookmarkRevisions(id);
    })), signature:FB.mods.sig(), fingerprint:FB.mods.fingerprint(FBDATA.bookmarks),
    save:FB.state ? FB.save.serialize() : null, rng:FB.getRngState(), uid:FB.getUidCounter()};
  });
}

async function physicalSiteProbe(page,baseline) {
  let source = fs.readFileSync(path.resolve(__dirname,'../../../js/world.js'),'utf8').replace(/\r\n/g,'\n');
  if (baseline) {
    for (const patch of physicalReference.patches) {
      expect(source.split(patch.current).length).toBe(2);
      source = source.replace(patch.current,patch.reference);
    }
    expect(crypto.createHash('sha256').update(source).digest('hex'),
      'Physical-site reference reconstructed from reviewed source ' + physicalReference.sourceCommit).toBe(physicalReference.sourceSha256);
    // Both runs must review the same catalogue. A later world rule that current
    // declarations rely on joins the proven reference, or it withholds their dates.
    for (const rule of physicalReference.laterRules) {
      expect(source.split(rule.before).length,'later world rule: ' + rule.commit).toBe(2);
      source = source.replace(rule.before,rule.after);
    }
  }
  const begin = '    var siteSlug = /^[a-z0-9]+(_[a-z0-9]+)*$/;\n    var siteGeography',
    end = '    var supportedKinds = { village:1, town:1, city:1 };';
  expect(source.split(begin).length).toBe(2);
  expect(source.split(end).length).toBe(2);
  expect(source.split('if (!siteSlug.test(siteId))').length).toBe(2);
  source = source.replace(begin,'    var siteReviewStarted = performance.now();\n' + begin)
    .replace('if (!siteSlug.test(siteId))','if (!(window.__physicalSiteReview.rows++, siteSlug.test(siteId)))')
    .replace(end,'    window.__physicalSiteReview.calls++;\n' +
      '    window.__physicalSiteReview.elapsedMs += performance.now() - siteReviewStarted;\n' + end);
  await page.addInitScript(function () { window.__physicalSiteReview = {calls:0,rows:0,elapsedMs:0}; });
  await page.route('**/js/world.js',function (route) {
    return route.fulfill({contentType:'application/javascript',body:source});
  });
}

// The reference run swaps the preceding source and composition copy traversals
// in before counting, so both runs count the same catalogue in the same browser
// session and any content commit moves both counts together.
async function contentCopyProbe(page,baseline) {
  await page.addInitScript(function () {
    window.FB_LOAD_TIMING = true;
    window.__contentCopies = {};
  });
  for (const row of [['js/bookmark_sources.js','o','Copy source values'],
    ['js/bookmark_composition.js','value','Copy composition values']]) {
    let source = fs.readFileSync(path.resolve(__dirname,'../../..',row[0]),'utf8').replace(/\r\n/g,'\n');
    const begin = '  function copy(' + row[1] + ') {', end = '    return clone(' + row[1] + ');\n  }',
      allocation = '      var result = Array.isArray(row) ? [] : {};', label = JSON.stringify(row[2]);
    expect(source.split(begin).length, 'copy entry: ' + row[0]).toBe(2);
    expect(source.split(end).length, 'copy exit: ' + row[0]).toBe(2);
    if (baseline) {
      const prior = copyReference.files.find(function (file) { return file.path === row[0]; });
      expect(prior, 'copy reference: ' + row[0]).toBeTruthy();
      expect(prior.parameter).toBe(row[1]);
      const start = source.indexOf(begin);
      source = source.slice(0,start) + prior.reference + source.slice(source.indexOf(end,start) + end.length);
      expect(source.split(begin).length, 'reference copy entry: ' + row[0]).toBe(2);
      expect(source.split(end).length, 'reference copy exit: ' + row[0]).toBe(2);
    }
    const body = source.slice(source.indexOf(begin),source.indexOf(end,source.indexOf(begin)) + end.length);
    expect(body.split(allocation).length, 'copy allocation: ' + row[0]).toBe(2);
    source = source.replace(body,body.replace(begin,begin + '\n' +
      '    return FB.loadTiming ? FB.loadTiming.measure(' + label + ',contentProbeCopy,this,arguments)' +
      ' : contentProbeCopy.apply(this,arguments);\n  }\n  function contentProbeCopy(' + row[1] + ') {\n' +
      '    var probe = window.__contentCopies[' + label + '] || (window.__contentCopies[' + label +
      '] = {calls:0,objects:0});\n    probe.calls++;')
      .replace(allocation,'      probe.objects++;\n' + allocation));
    await page.route('**/' + row[0],function (route) {
      return route.fulfill({contentType:'application/javascript',body:source});
    });
  }
}

// One paired sample: a complete catalogue preparation in a fresh context under
// the stage counters, with the reference or the current traversals.
async function pairedSample(browser,info,baseline,modded) {
  const context = await browser.newContext(), page = await context.newPage(), guard = installPageGuards(page);
  try {
    await physicalSiteProbe(page,baseline);
    await contentCopyProbe(page,baseline);
    await openTitle(page,info);
    await page.waitForFunction(function () { return FB.game.loadTiming.reports().length > 0; });
    const title = await page.evaluate(function (text) {
      localStorage.removeItem(FB.storageKey('fb_mods'));
      if (text) localStorage.setItem(FB.storageKey('fb_mods'),JSON.stringify([text]));
      FB.seedRng(634); FB.setUidCounter(0);
      window.__physicalSiteReview = {calls:0,rows:0,elapsedMs:0};
      window.__contentCopies = {};
      FB.mods.timing.enable(true);
      FB.game.loadTiming.enable(true);
      return {bootReady:FB.game.bootReady,contentReady:FB.game.contentReady};
    },modded ? overlay : null);
    expect(title).toEqual({bootReady:true,contentReady:false});
    const titleTiming = await page.evaluate(function () { return FB.game.loadTiming.reports().slice(-1)[0]; });
    expect(titleTiming.kind).toBe('main-menu');
    expect(titleTiming.status).toBe('ready');
    const elapsedMs = await page.evaluate(function () {
      const restore = [];
      [['geography',FB],['resolveBookmarkPlatform',FB],['bookmarkRequirementFaults',FB],
        ['royalCourtFaults',FB],['jsonSnapshot',FB.contentValues],['canonical',FB.contentValues],
        ['fingerprint',FB.mods]].forEach(function (row) {
        const name = row[0], owner = row[1], original = owner[name];
        owner[name] = function () { return FB.loadTiming.measure(name,original,this,arguments); };
        restore.push(function () { owner[name] = original; });
      });
      FB.game.loadTiming.begin('complete-content');
      const started = performance.now();
      return new Promise(function (resolve,reject) {
        FB.game.prepareContent(function (error) {
          const elapsed = performance.now() - started;
          FB.game.loadTiming.finish(error ? 'failed' : 'ready');
          restore.reverse().forEach(function (work) { work(); });
          if (error) reject(error); else resolve(elapsed);
        });
      });
    });
    await page.waitForFunction(function () { return FB.game.loadTiming.reports().length > 1; });
    const report = await page.evaluate(function () {
      FB.mods.assertReady();
      return {timing:FB.game.loadTiming.reports().slice(-1)[0],modCount:FB.mods.count(),
        physicalSites:window.__physicalSiteReview,
        copies:window.__contentCopies,modTiming:FB.mods.timing.read(),
        contentReady:FB.game.contentReady,datesLoaded:FB.bookmarkSources.datesLoaded(null),
        sourceIds:Object.keys(FBDATA.bookmarkCompositionSources),storyIds:Object.keys(FBDATA.storyInstances),
        bookmarkIds:Object.keys(FBDATA.bookmarks),startIds:FBDATA.startScenarios.map(function (row) { return row.id; })};
    });
    expect(report.contentReady).toBe(true);
    expect(report.datesLoaded).toBe(true);
    expect(report.modCount).toBe(modded ? 1 : 0);
    expect(report.timing.status).toBe('ready');
    for (const label of ['Copy source values','Copy composition values']) {
      const operation = report.timing.operations.find(function (row) { return row.label === label; });
      expect(report.copies[label].objects).toBeGreaterThan(0);
      expect(operation.calls).toBe(report.copies[label].calls);
    }
    const base = report.modTiming.filter(function (row) { return row.operation === 'base_snapshot'; });
    expect(base).toHaveLength(1);
    expect(base[0].accepted).toBe(true);
    expect(base[0].jsonCodeUnits).toBeGreaterThan(0);
    const facts = await snapshot(page);
    await info.attach(baseline ? 'reference-catalogue' : 'current-catalogue',{contentType:'application/json',
      body:Buffer.from(JSON.stringify({facts:facts,copies:report.copies,bookmarkIds:report.bookmarkIds,
        startIds:report.startIds,storyIds:report.storyIds}))});
    // Whole-catalogue digests, the bookmark fingerprint, the retained
    // revisions hash, the effective-catalogue hash and the copy call and
    // object counts follow the shipped content, so no pin holds them.
    // Each run is compared with the reference run of the same pair below.
    // Only their shapes are fixed here. A change to a digest algorithm or
    // to the effective-catalogue signature version may move these shapes.
    for (const name of ['data','revisions','fingerprint']) expect(facts[name],name).toMatch(/^[0-9a-f]{64}$/);
    // Preparation must leave saves, the seeded RNG and the uid counter
    // untouched. Only a change to that contract, such as preparation
    // deliberately drawing randomness, may move these.
    expect({save:facts.save,rng:facts.rng,uid:facts.uid}).toEqual({save:null,rng:634,uid:0});
    if (modded) expect(facts.signature).toMatch(/^effective-1-[0-9a-f]{64}$/);
    else expect(facts.signature).toBe('');
    for (const label of ['Copy source values','Copy composition values']) {
      expect(report.copies[label].calls,label).toBeGreaterThan(0);
      expect(report.copies[label].objects,label).toBeGreaterThan(0);
    }
    expect(guard.faults).toEqual([]);
    return {baseline:baseline,mode:modded ? 'household-overlay' : 'unmodded',browser:browser.version(),
      titleTiming:titleTiming,elapsedMs:elapsedMs,report:report,facts:facts};
  } finally { await context.close(); }
}

// A complete preparation takes most of a case on a slow runner, so the two
// samples of a pair are consecutive cases of one serial group, in the pair's
// alternating order. Each case prepares the catalogue once, in its own fresh
// context, and the second compares its sample with the first.
for (const pair of [1,2,3]) for (const modded of [false,true]) {
  test.describe.serial('complete preparation paired stages ' + pair + ' ' + (modded ? 'with household JSON' : 'without mods'),function () {
    const samples = [];
    (pair % 2 ? [true,false] : [false,true]).forEach(function (baseline,index) {
      const side = baseline ? 'reference' : 'current', other = baseline ? 'current' : 'reference';
      test(index ? side + ' sample agrees with the ' + other + ' sample' : side + ' sample',async function ({browser},info) {
        test.skip(!info.project.name.endsWith('-served'),'Stage counters use served source interception.');
        if (index) expect(samples.map(function (row) { return row.baseline; }),'the ' + other + ' sample ran first').toEqual([!baseline]);
        samples.push(await pairedSample(browser,info,baseline,modded));
        if (!index) return;
        const before = samples.find(function (row) { return row.baseline; }), after = samples.find(function (row) { return !row.baseline; });
        expect(after.facts).toEqual(before.facts);
        // The reference run counted the preceding traversals over the same catalogue.
        expect(Object.keys(after.report.copies).sort()).toEqual(Object.keys(before.report.copies).sort());
        expect(after.report.copies).toEqual(before.report.copies);
        expect(after.report.bookmarkIds).toEqual(before.report.bookmarkIds);
        expect(after.report.startIds).toEqual(before.report.startIds);
        expect(after.report.sourceIds).toEqual(before.report.sourceIds);
        expect(after.report.storyIds).toEqual(before.report.storyIds);
        expect(after.report.physicalSites.calls).toBe(before.report.physicalSites.calls);
        expect(after.report.physicalSites.rows).toBeLessThan(before.report.physicalSites.rows);
        const result = {pair:pair,sourceCommit:physicalReference.sourceCommit,samples:samples};
        await info.attach('complete-content-stages',{body:JSON.stringify(result,null,2),contentType:'application/json'});
        console.log('COMPLETE_CONTENT_STAGES ' + JSON.stringify(result));
      });
    });
  });
}

// The preceding and the current review each prepare the complete catalogue, so
// they are consecutive cases of one serial group, each in a fresh page.
test.describe.serial('physical site faults preserve world labels, candidate isolation and fresh review after edits or exceptions',function () {
  const outcomes = [];
  for (const baseline of [true,false]) test(baseline ? 'under the preceding review' : 'under the current review, as under the preceding one',async function ({page},info) {
    test.skip(!info.project.name.endsWith('-served'),'Reference source interception uses the served project.');
    if (!baseline) expect(outcomes,'the preceding review ran first').toHaveLength(1);
    await physicalSiteProbe(page,baseline);
    await openTitle(page,info);
    await prepareGameContent(page);
    const result = await page.evaluate(function () {
      const live = FBDATA, table = live.settlementSites, native = FB.validateBookmarkWorld;
      const worlds = [FB.bookmark('867'),FB.bookmark('1066')];
      const data = JSON.stringify(live), rng = FB.getRngState(), uid = FB.getUidCounter();
      const rows = {};
      try {
        table['Invalid Site'] = {x:181,y:91};
        rows.invalid = FB.validateBookmarkWorlds(worlds);
        delete table['Invalid Site'];
        rows.repaired = FB.validateBookmarkWorlds(worlds);
        table.content_review_probe = {x:181,y:0};
        rows.edited = FB.validateBookmarkWorlds(worlds);
        delete table.content_review_probe;
        rows.afterEdit = FB.validateBookmarkWorlds(worlds);
        // A recursive review under another root must not borrow or overwrite
        // the outer candidate's shared physical-table result.
        let nested = false;
        FB.validateBookmarkWorld = function () {
          const faults = native.apply(this,arguments);
          if (!nested) {
            nested = true;
            window.FBDATA = Object.assign({},live,{settlementSites:Object.assign({},table,{content_nested_probe:{x:0,y:91}})});
            try { rows.nested = FB.validateBookmarkWorlds(worlds); }
            finally { window.FBDATA = live; nested = false; }
          }
          return faults;
        };
        rows.outer = FB.validateBookmarkWorlds(worlds);
        FB.validateBookmarkWorld = function () {
          native.apply(this,arguments);
          throw new Error('injected physical review failure');
        };
        try { FB.validateBookmarkWorlds(worlds); } catch (error) { rows.failure = error.message; }
        FB.validateBookmarkWorld = native;
        table.content_after_failure = {x:0,y:91};
        rows.afterFailure = FB.validateBookmarkWorlds(worlds);
        delete table.content_after_failure;
        rows.final = FB.validateBookmarkWorlds(worlds);
        rows.import = FB.mods.validate({name:'Physical site review',settlementSites:{content_import_probe:{x:181,y:0}}});
        live.settlementSites = [];
        rows.array = FB.validateBookmarkWorlds(worlds);
        live.settlementSites = table;
        rows.pure = JSON.stringify(live) === data && FB.getRngState() === rng && FB.getUidCounter() === uid;
        return rows;
      } finally {
        delete table['Invalid Site']; delete table.content_review_probe; delete table.content_after_failure;
        live.settlementSites = table; window.FBDATA = live; FB.validateBookmarkWorld = native;
      }
    });
    expect(result.pure).toBe(true);
    for (const key of ['repaired','afterEdit','outer','final']) expect(result[key]).toEqual([[],[]]);
    expect(result.invalid).toEqual(['867','1066'].map(function (id) {
      return ['Bookmark ' + id + ': invalid settlement site id Invalid Site.',
        'Bookmark ' + id + ': settlement site Invalid Site has invalid coordinates.'];
    }));
    expect(result.edited[0]).toContain('Bookmark 867: settlement site content_review_probe has invalid coordinates.');
    expect(result.nested[0]).toContain('Bookmark 867: settlement site content_nested_probe has invalid coordinates.');
    expect(result.afterFailure[0]).toContain('Bookmark 867: settlement site content_after_failure has invalid coordinates.');
    expect(result.failure).toBe('injected physical review failure');
    expect(result.import.length).toBeGreaterThan(0);
    // Only the imported site is at fault: a withheld date would answer first.
    expect(result.import.join(' ')).toContain('settlement site content_import_probe has invalid coordinates.');
    expect(result.array[0]).toContain('Bookmark 867: FBDATA.settlementSites must be an object keyed by site id.');
    outcomes.push(result);
    if (!baseline) expect(outcomes[1]).toEqual(outcomes[0]);
  });
});

// The reference and current implementations are independent proofs, each in its
// own fresh context. Run side by side they slowed each other to near the case
// limit, so each is its own case of a serial group and the second compares.
async function preparedOutcome(browser,info,old,modded) {
  const context = await browser.newContext(), page = await context.newPage(), guard = installPageGuards(page);
  try {
    if (old) await referenceSources(page);
    await openTitle(page,info);
    await page.evaluate(function (text) {
      localStorage.removeItem(FB.storageKey('fb_mods'));
      if (text) localStorage.setItem(FB.storageKey('fb_mods'),JSON.stringify([text]));
      FB.seedRng(634); FB.setUidCounter(0);
    },modded ? overlay : null);
    await prepareGameContent(page);
    expect(await page.evaluate(function () { FB.mods.assertReady(); return FB.mods.count(); })).toBe(modded ? 1 : 0);
    const prepared = await snapshot(page);
    if (modded) expect(prepared.signature).toMatch(/^effective-1-[a-f0-9]{64}$/);
    else expect(prepared.signature).toBe('');
    const rejected = await page.evaluate(function (text) {
      const mod = JSON.parse(text);
      mod.startScenarios[0].fixedProvinceId = 'missing_content_preparation_county';
      const data = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const faults = FB.mods.validate(mod);
      return {faults:faults,pure:data === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()};
    },malformed);
    expect(rejected.faults.length).toBeGreaterThan(0);
    expect(rejected.pure).toBe(true);
    await beginBookmarkFromTitle(page,'634','ctesiphon_household_634');
    const campaign = await snapshot(page);
    expect(guard.faults).toEqual([]);
    return {prepared:prepared,rejected:rejected,campaign:campaign};
  } finally { await context.close(); }
}

for (const modded of [false,true]) {
  test.describe.serial('complete preparation matches the prior implementation ' + (modded ? 'with household JSON' : 'without mods'),function () {
    const outcomes = [];
    for (const old of [false,true]) test(old ? 'under the prior implementation, as under the current one' : 'under the current implementation',async function ({browser},info) {
      test.skip(!info.project.name.endsWith('-served'),'Reference source interception uses the served project.');
      if (old) expect(outcomes,'the current implementation ran first').toHaveLength(1);
      outcomes.push(await preparedOutcome(browser,info,old,modded));
      if (old) expect(outcomes[0]).toEqual(outcomes[1]);
    });
  });
}

test.describe.serial('whole-world replacement faults match the preceding validator without publication',function () {
  const outcomes = [];
  for (const old of [false,true]) test(old ? 'under the preceding validator, as under the current one' : 'under the current validator',async function ({page},info) {
    test.skip(!info.project.name.endsWith('-served'),'Reference source interception uses the served project.');
    if (old) expect(outcomes,'the current validator ran first').toHaveLength(1);
    if (old) await referenceSources(page);
    await openTitle(page,info);
    await prepareGameContent(page);
    const result = await page.evaluate(function () {
      const world = JSON.parse(JSON.stringify(FBDATA.bookmarks['634']));
      // A complete fresh court roster is not a valid replacement for an older
      // revision that lacks its government and opening declarations.
      world.revisions.core_identities_v3.realms = JSON.parse(JSON.stringify(FB.bookmark('634').realms));
      const mod = {name:'Court replacement review',bookmarks:{'634':world}};
      const data = JSON.stringify(FBDATA), input = JSON.stringify(mod), rng = FB.getRngState(), uid = FB.getUidCounter();
      const faults = FB.mods.validate(mod);
      return {faults:faults,pure:data === JSON.stringify(FBDATA) && input === JSON.stringify(mod) &&
        rng === FB.getRngState() && uid === FB.getUidCounter()};
    });
    expect(result.pure).toBe(true);
    expect(result.faults.length).toBeGreaterThan(0);
    outcomes.push(result);
    if (old) expect(outcomes[0]).toEqual(outcomes[1]);
  });
});

test('shared values retain exact JSON semantics and invalidate every edited descendant',async function ({page},info) {
  await openTitle(page,info);
  const result = await page.evaluate(function () {
    const values = FB.contentValues, shared = {text:'é\ud800',n:1}, value = {z:shared,a:[shared]};
    const first = values.snapshot(value), hash = FB.mods.fingerprint(value);
    const checks = [Object.isFrozen(first),Object.isFrozen(first.z),first.z === first.a[0],first === values.snapshot(value)];
    shared.n = 2;
    const second = values.snapshot(value);
    checks.push(second !== first,second.z !== first.z,first.z.n === 1,FB.mods.fingerprint(value) !== hash);
    delete shared.n; shared.other = 3;
    checks.push(values.snapshot(value) !== second);
    const third = values.snapshot(value), text = shared.text;
    delete shared.text; shared.text = text;
    checks.push(values.snapshot(value) !== third);
    const mutableCopy = JSON.parse(JSON.stringify(value));
    values.copied(value,mutableCopy);
    const copied = values.snapshot(mutableCopy);
    mutableCopy.z.other = 4;
    checks.push(values.snapshot(mutableCopy) !== copied,copied.z.other === 3);
    const originalLeaf = {n:1}, frozenLeaf = values.snapshot(originalLeaf), independentLeaf = {n:1};
    values.copied(frozenLeaf,independentLeaf);
    const independent = values.snapshot({original:originalLeaf,copy:independentLeaf});
    checks.push(independent.original !== independent.copy);
    const sparse = []; sparse.length = 2;
    const cases = [value,{b:undefined,a:NaN,c:[undefined,Infinity,,null]},sparse,
      {toJSON:function () { return {z:1,a:2}; }},JSON.parse('{"__proto__":{"x":1}}')];
    // JSON quotes add two bytes: exercise both sides of the SHA padding and
    // block boundaries, plus all UTF-8 widths across many reused work blocks.
    [0,1,53,54,55,61,62,63,64,65,127,128].forEach(function (size) {
      cases.push(new Array(size + 1).join('a'));
    });
    cases.push(new Array(8193).join('aé\u0800\ud83d\ude00'));
    const leaf = new Array(600).fill(1), expanded = new Array(600).fill(leaf);
    let deep = leaf;
    for (let i = 0; i < 65; i++) deep = {child:deep};
    const cycle = {}; cycle.child = cycle;
    const shapeFaults = [expanded,{shallow:leaf,deep:deep},cycle].map(function (input) {
      return FB.bookmarkCompositions.prepare(input).report().worldFaults;
    });
    return {checks:checks,shapeFaults:shapeFaults, cases:cases.map(function (row) {
      return {json:JSON.stringify(row),hash:FB.mods.fingerprint(row)};
    })};
  });
  expect(result.checks.every(Boolean)).toBe(true);
  expect(result.shapeFaults).toEqual([
    ['Composition exceeds its data limits.'],['Composition exceeds its data limits.'],
    ['Composition data contains a cycle.']
  ]);
  function canonical(row) {
    if (Array.isArray(row)) return '[' + row.map(canonical).join(',') + ']';
    if (row && typeof row === 'object') return '{' + Object.keys(row).sort().map(function (key) {
      return JSON.stringify(key) + ':' + canonical(row[key]);
    }).join(',') + '}';
    return JSON.stringify(row);
  }
  result.cases.forEach(function (row) {
    expect(row.hash).toBe(crypto.createHash('sha256').update(canonical(JSON.parse(row.json))).digest('hex'));
  });
});

test('bookmark batches review duplicates once and never retain validation across edits or failures',async function ({page},info) {
  await openTitle(page,info);
  await prepareGameContent(page);
  const result = await page.evaluate(function () {
    const world = FB.bookmark(FBDATA.defaultBookmark), validate = FB.validateBookmarkWorld;
    let calls = 0;
    FB.validateBookmarkWorld = function () { calls++; return validate.apply(this,arguments); };
    try {
      const expected = validate(world), rows = FB.validateBookmarkWorlds([world,world]);
      const once = calls === 1;
      rows[0].push('caller edit');
      const detached = rows[1].indexOf('caller edit') < 0;
      const edited = Object.assign({},world,{hidden:'invalid'});
      const faults = FB.validateBookmarkWorlds([edited])[0];
      const fresh = calls === 2;
      // JSON serialization omits function-valued fields. Such a malformed
      // definition must never borrow a valid sibling's review.
      const invalid = Object.assign({},world,{hidden:function () {}});
      const malformedFaults = FB.validateBookmarkWorlds([world,invalid])[1];
      FB.validateBookmarkWorld = function () { throw new Error('injected validation failure'); };
      let failed = false;
      try { FB.validateBookmarkWorlds([world]); } catch (error) { failed = true; }
      FB.validateBookmarkWorld = validate;
      return {expected:expected,actual:rows[1],once:once,detached:detached,fresh:fresh,
        faults:faults,malformedFaults:malformedFaults,failed:failed,after:FB.validateBookmarkWorlds([world])[0]};
    } finally { FB.validateBookmarkWorld = validate; }
  });
  expect(result.actual).toEqual(result.expected);
  expect(result.after).toEqual(result.expected);
  expect(result).toMatchObject({once:true,detached:true,fresh:true,failed:true});
  expect(result.faults.length).toBeGreaterThan(0);
  expect(result.malformedFaults.length).toBeGreaterThan(0);
});

test('content measurement reports sampled self time without adding ancestor time',function () {
  const {topFunctions} = require('../measure/content');
  expect(topFunctions({nodes:[
    {id:1,callFrame:{functionName:'prepare',url:'http://127.0.0.1/js/main.js',lineNumber:9}},
    {id:2,callFrame:{functionName:'review',url:'http://127.0.0.1/js/world.js',lineNumber:19}}
  ],samples:[1,2,2],timeDeltas:[1000,2000,3000]})).toEqual([
    {name:'review',url:'http://127.0.0.1/js/world.js',line:20,selfMs:5,samples:2},
    {name:'prepare',url:'http://127.0.0.1/js/main.js',line:10,selfMs:1,samples:1}
  ]);
});

for (const earlyReaders of [false,true]) {
  test('copy traversal preserves live reads, graphs and reader overrides ' + (earlyReaders ? 'installed before owners' : 'with native owners'),async function ({page},info) {
    test.skip(!info.project.name.endsWith('-served'),'Private copy probes use served source interception.');
    if (earlyReaders) await page.addInitScript(function () {
      const keys = Object.keys, each = Array.prototype.forEach;
      Object.keys = function (row) { return keys(row); };
      Array.prototype.forEach = function (callback,receiver) { return each.call(this,callback,receiver); };
    });
    for (const row of copyReference.files) {
      let source = fs.readFileSync(path.resolve(__dirname,'../../..',row.path),'utf8').replace(/\r\n/g,'\n');
      const end = '    return clone(' + row.parameter + ');\n  }';
      expect(source.split(end).length).toBe(2);
      const prior = row.reference.replace('function copy(','function priorCopy(');
      source = source.replace(end,end + '\n' + prior + '\n' +
        '  window.__copyTraversals = window.__copyTraversals || {};\n' +
        '  window.__copyTraversals[' + JSON.stringify(row.path) + '] = {current:copy,prior:priorCopy};');
      await page.route('**/' + row.path,function (route) {
        return route.fulfill({contentType:'application/javascript',body:source});
      });
    }
    await openTitle(page,info);
    const results = await page.evaluate(function () {
      function exercise(copy) {
        const checks = [], events = [], values = FB.contentValues;
        const shared = {n:1}, sparse = []; sparse.length = 5; sparse[2] = shared;
        const input = {first:shared,second:shared,list:sparse}; input.self = input;
        Object.defineProperty(input,'hidden',{value:'ignored'});
        const graph = copy(input), independent = copy(input);
        checks.push(graph !== input,graph.first !== shared,graph.first === graph.second,
          graph.first === graph.list[2],graph.self === graph,independent.first !== graph.first,
          graph.list.length === 3,!(0 in graph.list),!(1 in graph.list),!('hidden' in graph));
        graph.first.n = 8;
        checks.push(shared.n === 1,independent.first.n === 1);
        const live = {first:null,deleted:2,last:3};
        Object.defineProperty(live,'first',{enumerable:true,get:function () {
          events.push('first'); delete live.deleted; live.last = 9; live.added = 4;
          checks.push(copy({nested:shared}).nested.n === 1);
          return shared;
        }});
        const edited = copy(live);
        checks.push(Object.keys(edited).join(',') === 'first,deleted,last',
          edited.deleted === undefined,edited.last === 9,!('added' in edited));
        const frozen = values.snapshot({first:shared,second:shared}), mutable = copy(frozen);
        const retained = values.snapshot(mutable);
        checks.push(mutable.first === mutable.second,retained.first === retained.second,
          retained !== frozen,values.canonical(retained) === values.canonical(frozen));
        mutable.first.n = 7;
        checks.push(values.snapshot(mutable) !== retained,retained.first.n === 1,frozen.first.n === 1);
        let fail = true;
        const throwing = {first:1};
        Object.defineProperty(throwing,'last',{enumerable:true,get:function () {
          events.push('last'); if (fail) throw new Error('copy getter failure'); return shared;
        }});
        try { copy(throwing); checks.push(false); } catch (error) { checks.push(error.message === 'copy getter failure'); }
        fail = false; checks.push(copy(throwing).last.n === 1);

        const nativeKeys = Object.keys, nativeEach = Array.prototype.forEach;
        try {
          // Preserve the returned list's receiver, getter count, holes and
          // initial length, even when its method shadows Function.call.
          let returned, readerGets = 0;
          const watched = {first:null,skipped:2,last:3};
          Object.defineProperty(watched,'first',{enumerable:true,get:function () {
            events.push('watched'); delete returned[1]; returned.push('appended'); return 5;
          }});
          Object.keys = function (row) {
            const keys = nativeKeys(row);
            if (row !== watched) return keys;
            returned = keys;
            Object.defineProperty(keys,'forEach',{get:function () {
              readerGets++;
              const each = function (callback) {
                checks.push(this === keys); return nativeEach.call(this,callback);
              };
              each.call = function () { throw new Error('shadowed call'); };
              return each;
            }});
            return keys;
          };
          const overridden = copy(watched);
          checks.push(readerGets === 1,nativeKeys(overridden).join(',') === 'first,last',overridden.first === 5);
          Object.keys = nativeKeys;
          // Accessor readers must be fetched once with the original receiver.
          // A forEach getter can expose even a native Object.keys result.
          let keyGets = 0, eachGets = 0, exposed;
          const keysDescriptor = Object.getOwnPropertyDescriptor(Object,'keys');
          const eachDescriptor = Object.getOwnPropertyDescriptor(Array.prototype,'forEach');
          const accessorInput = {first:null,skipped:2,last:3};
          Object.defineProperty(accessorInput,'first',{enumerable:true,get:function () {
            delete exposed[1]; exposed.push('extra'); return 4;
          }});
          try {
            Object.defineProperty(Object,'keys',{configurable:true,get:function () {
              keyGets++; checks.push(this === Object); return nativeKeys;
            }});
            Object.defineProperty(Array.prototype,'forEach',{configurable:true,get:function () {
              eachGets++; exposed = this; return nativeEach;
            }});
            const accessorCopy = copy(accessorInput);
            checks.push(keyGets === 1,eachGets === 1,nativeKeys(accessorCopy).join(',') === 'first,last',
              accessorCopy.first === 4);
          } finally {
            Object.defineProperty(Object,'keys',keysDescriptor);
            Object.defineProperty(Array.prototype,'forEach',eachDescriptor);
          }
          const order = [];
          const ordered = {};
          ['first','last'].forEach(function (key) {
            Object.defineProperty(ordered,key,{enumerable:true,get:function () { order.push(key); return key; }});
          });
          Array.prototype.forEach = function (callback) {
            for (let i = this.length - 1; i >= 0; i--) if (i in this) callback(this[i],i,this);
          };
          const reversed = copy(ordered);
          checks.push(order.join(',') === 'last,first',nativeKeys(reversed).join(',') === 'last,first');
          Array.prototype.forEach = nativeEach;
          Object.keys = function (row) { if (row === watched) throw new Error('copy keys failure'); return nativeKeys(row); };
          try { copy(watched); checks.push(false); } catch (error) { checks.push(error.message === 'copy keys failure'); }
        } finally { Object.keys = nativeKeys; Array.prototype.forEach = nativeEach; }
        checks.push(copy({after:{n:6}}).after.n === 6);
        return {checks:checks,events:events};
      }
      return Object.keys(window.__copyTraversals).map(function (path) {
        const readers = window.__copyTraversals[path];
        return {path:path,current:exercise(readers.current),prior:exercise(readers.prior)};
      });
    });
    expect(results).toHaveLength(2);
    for (const row of results) {
      expect(row.current,row.path).toEqual(row.prior);
      expect(row.current.checks.every(Boolean),row.path).toBe(true);
      expect(row.current.events).toEqual(['first','last','last','watched']);
    }
  });
}
