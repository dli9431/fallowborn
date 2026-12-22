'use strict';

// Owner-run diagnostic, deliberately separate from the regression suite.
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const {serve} = require('./season-timing');

function topFunctions(profile) {
  const nodes = new Map(profile.nodes.map(function (node) { return [node.id, node]; }));
  const totals = new Map();
  (profile.samples || []).forEach(function (id, index) {
    const frame = nodes.get(id).callFrame;
    const key = JSON.stringify([frame.functionName, frame.url, frame.lineNumber]);
    const row = totals.get(key) || {name:frame.functionName, url:frame.url,
      line:frame.lineNumber + 1, selfMs:0, samples:0};
    row.selfMs += (profile.timeDeltas[index] || 0) / 1000;
    row.samples++;
    totals.set(key, row);
  });
  return Array.from(totals.values()).sort(function (a, b) { return b.selfMs - a.selfMs; }).slice(0, 40);
}

// The selected-date path an unmodded campaign waits for, in its own context so
// it cannot warm the complete preparation. The comparison reads only the
// complete modes; these samples stay beside them in the raw result.
async function selectedDates(browser, url) {
  const rows = [];
  for (const id of ['476', '867']) {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForFunction(function () { return window.FB && FB.game && FB.game.bootReady; });
      rows.push(await page.evaluate(function (id) {
        FB.seedRng(634); FB.setUidCounter(0);
        const started = performance.now();
        return new Promise(function (resolve, reject) {
          FB.bookmarkSources.loadDates([id], function (error) {
            if (error) { reject(error); return; }
            const loaded = performance.now();
            try {
              const report = FB.bookmarkSources.prepareSetup(id);
              if (!report.published) throw new Error('Selected date was not published: ' + id);
              resolve({id:id, loadMs:loaded - started, setupMs:performance.now() - loaded});
            } catch (failure) { reject(failure); }
          });
        });
      }, id));
    } finally { await context.close(); }
  }
  return rows;
}

async function run() {
  const output = path.resolve(process.env.FB_CONTENT_OUTPUT || path.join(__dirname, '../test-results/content-timing'));
  const mod = fs.readFileSync(path.resolve(__dirname, '../fixtures/634-core-identities/household-overlay.json'), 'utf8');
  fs.mkdirSync(output, {recursive:true});
  const hosted = await serve(path.resolve(process.env.FB_CONTENT_GAME || path.join(__dirname, '../../..')), 0);
  const profiled = process.env.FB_CONTENT_PROFILE === 'true';
  let browser;
  try {
    browser = await chromium.launch();
    const results = [];
    for (const mode of ['unmodded', 'household-overlay']) {
      const context = await browser.newContext();
      try {
        const page = await context.newPage();
        await page.goto('http://127.0.0.1:' + hosted.address().port + '/?loadTiming=1');
        await page.waitForFunction(function () { return window.FB && FB.game && FB.game.bootReady; });
        await page.waitForFunction(function () { return FB.game.loadTiming.reports().length > 0; });
        if (mode !== 'unmodded') await page.evaluate(function (text) {
          localStorage.setItem(FB.storageKey('fb_mods'), JSON.stringify([text]));
        }, mod);
        const cdp = await context.newCDPSession(page);
        if (profiled) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
        let elapsedMs, profile;
        try {
          elapsedMs = await page.evaluate(function () {
            if (FB.game.contentReady) throw new Error('Content already prepared before measurement');
            FB.seedRng(634); FB.setUidCounter(0);
            FB.game.loadTiming.begin('complete-content');
            const started = performance.now();
            return new Promise(function (resolve, reject) {
              FB.game.prepareContent(function (error) {
                const elapsed = performance.now() - started;
                FB.game.loadTiming.finish(error ? 'failed' : 'ready');
                if (error) reject(error); else resolve(elapsed);
              });
            });
          });
        } finally {
          if (profiled) {
            profile = (await cdp.send('Profiler.stop')).profile;
            fs.writeFileSync(path.join(output, mode + '.cpuprofile'), JSON.stringify(profile));
          }
          await cdp.detach();
        }
        await page.waitForFunction(function () { return FB.game.loadTiming.reports().length > 1; });
        const report = await page.evaluate(function () {
          FB.mods.assertReady();
          return {loadTiming:FB.game.loadTiming.reports(), signature:FB.mods.sig(), modCount:FB.mods.count()};
        });
        if (report.modCount !== (mode === 'unmodded' ? 0 : 1) ||
            (mode === 'unmodded' ? report.signature !== '' : !/^effective-1-[a-f0-9]{64}$/.test(report.signature))) {
          throw new Error('Unexpected mod workload: ' + mode);
        }
        results.push(Object.assign({mode:mode, elapsedMs:elapsedMs, cpuProfile:profiled,
          browser:browser.version(), gameCommit:process.env.GAME_COMMIT || null,
          topFunctions:profile ? topFunctions(profile) : []}, report));
      } finally { await context.close(); }
    }
    if (!profiled) results[0].selectedDates = await selectedDates(browser, 'http://127.0.0.1:' + hosted.address().port + '/');
    fs.writeFileSync(path.join(output, 'content-timing.json'), JSON.stringify(results, null, 2));
    process.stdout.write(JSON.stringify(results, null, 2) + '\n');
  } finally {
    if (browser) await browser.close();
    await new Promise(function (resolve) { hosted.close(resolve); });
  }
}

if (require.main === module) run().catch(function (error) {
  process.stderr.write(String(error.stack || error) + '\n'); process.exitCode = 1;
});
module.exports = {topFunctions:topFunctions};
