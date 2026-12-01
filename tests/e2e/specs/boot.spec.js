'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'css',
  'js',
  'data'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle, targetUrl } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { mediaRangeCancellation } = require('../support/page-contract');

test('only a cancelled byte-range read of a page blob is exempt from failed-request faults', function () {
  const blob = 'blob:http://127.0.0.1:4173/2fd975a8-714d-44db-ba27-3c6b5feba7d7';
  const cancelled = 'Load request cancelled';
  expect(mediaRangeCancellation(blob, { range:'bytes=0-1445' }, cancelled)).toBe(true);
  expect(mediaRangeCancellation(blob, { Range:'bytes=0-1445' }, cancelled)).toBe(true);
  expect(mediaRangeCancellation(blob, {}, cancelled)).toBe(false);
  expect(mediaRangeCancellation(blob, { range:'bytes=0-1445' }, 'Not allowed to load local resource')).toBe(false);
  expect(mediaRangeCancellation('http://127.0.0.1:4173/music/intro/a.opus', { range:'bytes=0-' }, cancelled)).toBe(false);
  expect(mediaRangeCancellation(blob, null, cancelled)).toBe(false);
  // Chromium reports the same cancellation as net::ERR_ABORTED, under the same Range rule.
  expect(mediaRangeCancellation(blob, { range:'bytes=0-' }, 'net::ERR_ABORTED')).toBe(true);
  expect(mediaRangeCancellation(blob, {}, 'net::ERR_ABORTED')).toBe(false);
  expect(mediaRangeCancellation('http://127.0.0.1:4173/music/intro/a.opus', { range:'bytes=0-' }, 'net::ERR_ABORTED')).toBe(false);
  expect(mediaRangeCancellation(blob, { range:'bytes=0-' }, 'net::ERR_FAILED')).toBe(false);
  expect(mediaRangeCancellation(blob, { range:'bytes=0-' }, 'NS_BINDING_ABORTED')).toBe(false);
});

test('boots the real game without browser, asset, or network errors',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      /* The title no longer creates a world. Resizing it must remain safe. */
      window.dispatchEvent(new Event('resize'));
    });

    const contract = await page.evaluate(async function () {
      let registrations = null;
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        try {
          registrations = (await navigator.serviceWorker.getRegistrations()).length;
        } catch (error) {
          registrations = -1;
        }
      }
      const scripts = Array.from(document.scripts).map(function (script) {
        return script.getAttribute('src') || '';
      });
      return {
        protocol: location.protocol,
        version: FB.VERSION,
        bookmark: FB.activeBookmark ? FB.activeBookmark.id : null,
        state: FB.state,
        scripts: scripts.length,
        stylesheets: document.styleSheets.length,
        fullStylesReady: document.getElementById('full-stylesheet')
          .getAttribute('data-ready') === 'true',
        bootReady: FB.game.bootReady,
        contentReady: FB.game.contentReady,
        englishCatalogLoaded: !!(FBDATA.lang && FBDATA.lang.en),
        deferredModals: !!document.querySelector('script[data-deferred-ui="modals"]'),
        modalUiReady: typeof FB.ui.showMenu === 'function',
        careerApiReady: typeof FB.setCareer === 'function',
        platform: FB.platform,
        platformOrder: scripts.indexOf('js/util.js') < scripts.indexOf('js/main.js'),
        musicOrder: scripts.indexOf('data/music_catalog.js') < scripts.indexOf('js/music.js') &&
          scripts.indexOf('js/model.js') < scripts.indexOf('js/music.js') &&
          scripts.indexOf('js/music.js') < scripts.indexOf('js/portrait.js'),
        musicCatalog: FB.music && FB.music.catalog(),
        musicChoiceHidden: document.getElementById('music-choice')
          .classList.contains('hidden'),
        manifests: document.querySelectorAll('link[rel="manifest"]').length,
        themeColors: document.querySelectorAll('meta[name="theme-color"]').length,
        offlineStatusHidden: document.getElementById('offline-status')
          .classList.contains('hidden'),
        updateBannerHidden: document.getElementById('update-banner')
          .classList.contains('hidden'),
        registrations: registrations
      };
    });

    expect(contract.protocol).toBe(
      testInfo.project.name === 'chromium-file' ? 'file:' : 'http:');
    expect(contract.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(contract.bookmark).toBeNull();
    expect(contract.state).toBeNull();
    expect(contract.scripts).toBeGreaterThan(40);
    expect(contract.stylesheets).toBeGreaterThanOrEqual(2);
    expect(contract.fullStylesReady).toBe(true);
    expect(contract.bootReady).toBe(true);
    expect(contract.contentReady).toBe(false);
    expect(contract.englishCatalogLoaded).toBe(false);
    expect(contract.deferredModals).toBe(true);
    expect(contract.modalUiReady).toBe(true);
    expect(contract.careerApiReady).toBe(true);
    expect(contract.platform.name).toBe('local');
    expect(contract.platform.isPlay).toBe(false);
    expect(contract.platform.isItch).toBe(false);
    expect(contract.platform.isLocal).toBe(true);
    expect(contract.platform.isFile).toBe(
      testInfo.project.name === 'chromium-file');
    expect(contract.platformOrder).toBe(true);
    expect(contract.musicOrder).toBe(true);
    expect(contract.musicCatalog).toEqual(expect.objectContaining({
      schema:1,
      intro:expect.objectContaining({
        id:'intro-fallowborn-christian',
        kind:'intro'
      }),
      intros:expect.arrayContaining([
        expect.objectContaining({ id:'intro-fallowborn-christian', faith:'christian' }),
        expect.objectContaining({ id:'intro-fallowborn-muslim', faith:'muslim' }),
        expect.objectContaining({ id:'intro-fallowborn-pagan', faith:'pagan' })
      ]),
      tracks:expect.any(Array),
      banks:expect.any(Array)
    }));
    expect(contract.musicCatalog.tracks.length).toBeGreaterThan(0);
    expect(contract.musicCatalog.banks.length).toBeGreaterThan(0);
    expect(contract.musicChoiceHidden).toBe(true);
    expect(contract.manifests).toBe(0);
    expect(contract.themeColors).toBe(0);
    expect(contract.offlineStatusHidden).toBe(true);
    expect(contract.updateBannerHidden).toBe(true);
    expect([null, -1, 0]).toContain(contract.registrations);
  });

test('title transitions repaint discarded heraldry without a canvas error',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const crest = document.getElementById('titlecrest');
      const context = crest.getContext('2d');
      function hasPaint() {
        const pixels = context.getImageData(0, 0, crest.width, crest.height).data;
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i]) return true;
        }
        return false;
      }
      const initial = hasPaint();
      context.clearRect(0, 0, crest.width, crest.height);
      const discarded = !hasPaint();
      FB.ui.showScreen('bookmarks');
      FB.ui.showScreen('title');
      const repainted = hasPaint();
      context.clearRect(0, 0, crest.width, crest.height);
      crest.dispatchEvent(new Event('contextrestored'));
      return {
        initial:initial,
        discarded:discarded,
        repainted:repainted,
        restored:hasPaint(),
        missingCanvasSafe:FB.drawCrest(null, 'Fallowborn') === false,
        contextErrorSafe:FB.drawCrest({
          getContext:function () { throw new Error('synthetic context loss'); }
        }, 'Fallowborn') === false
      };
    });

    expect(result).toEqual({
      initial:true,
      discarded:true,
      repainted:true,
      restored:true,
      missingCanvasSafe:true,
      contextErrorSafe:true
    });
  });

test('a translated boot loads English first and keeps incomplete Preview coverage active',
  async function ({ page }, testInfo) {
    await page.addInitScript(function () {
      localStorage.setItem('fb_lang', 'fr');
      localStorage.setItem('fb_ui', JSON.stringify({ musicChoice:'off' }));
    });
    /* This scenario intentionally boots in French. Keep its locale-specific
       readiness contract here instead of widening the universal English
       journey helper and selecting every specification that imports it. */
    await page.goto(targetUrl(testInfo), { waitUntil:'domcontentloaded' });
    await expect(page.locator('#title:not(.hidden)')).toBeVisible({
      timeout:30 * 1000
    });
    await expect.poll(function () {
      return page.evaluate(function () {
        return !!(window.FB && FB.game && FB.game.bootReady && FB.ui && FB.save);
      });
    }).toBe(true);
    await expect(page.locator('#btn-newgame')).toBeVisible();
    await expect(page.locator('#btn-newgame')).toBeEnabled();

    const localeBoot = await page.evaluate(function () {
      const scripts = Array.from(document.scripts).map(function (script) {
        return script.src || '';
      });
      const englishAt = scripts.findIndex(function (src) {
        return /\/data\/lang_en\.js(?:\?|$)/.test(src);
      });
      const frenchAt = scripts.findIndex(function (src) {
        return /\/data\/lang_fr\.js(?:\?|$)/.test(src);
      });
      const sourceEntries = FBDATA.lang.en.entries;
      const frenchEntries = FBDATA.lang.fr.entries;
      const missingKey = Object.keys(sourceEntries).find(function (key) {
        return key.indexOf('ui:') === 0 && typeof sourceEntries[key].text === 'string' &&
          !!frenchEntries[key];
      });
      const source = sourceEntries[missingKey];
      const aliasKey = FB.i18nSourceKey(source.text);
      const removed = {};
      [missingKey, aliasKey].forEach(function (key) {
        if (frenchEntries[key]) {
          removed[key] = frenchEntries[key];
          delete frenchEntries[key];
        }
      });
      const incompleteLocale = FB.finalizeLocale(true);
      const englishFallback = FB.renderKey(missingKey, source) === source.text;
      Object.keys(removed).forEach(function (key) {
        frenchEntries[key] = removed[key];
      });
      return {
        locale:FB.locale,
        english:!!FBDATA.lang.en,
        french:!!FBDATA.lang.fr,
        sourceBeforeLocale:englishAt >= 0 && frenchAt > englishAt,
        bookmark:FB.activeBookmark ? FB.activeBookmark.id : null,
        incompleteLocale:incompleteLocale,
        missingReported:FB.i18nReport.missing.indexOf(missingKey) >= 0,
        englishFallback:englishFallback
      };
    });

    expect(localeBoot).toEqual({
      locale:'fr', english:true, french:true,
      sourceBeforeLocale:true, bookmark:null,
      incompleteLocale:'fr', missingReported:true, englishFallback:true
    });
  });

test('world construction yields across expensive raster phases',
  async function ({ page }, testInfo) {
    // Raster scheduling does not depend on the first-visit music prompt.
    // Save the choice before navigation to avoid its WebKit dismissal race.
    await page.addInitScript(function () {
      const prefs = JSON.parse(localStorage.getItem('fb_ui') || '{}');
      prefs.musicChoice = 'off';
      localStorage.setItem('fb_ui', JSON.stringify(prefs));
    });
    await openGame(page, testInfo);
    const progressCounts = await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        const counts = {};
        FB.activateBookmark('867', function (fraction, message) {
          counts[message] = (counts[message] || 0) + 1;
        }, function (error) {
          if (error) { reject(error); return; }
          resolve(counts);
        });
      });
    });

    expect(progressCounts['Raising the continents…']).toBeGreaterThan(1);
    expect(progressCounts['Filling the seas…']).toBeGreaterThan(1);
    expect(progressCounts['Carving provinces…']).toBeGreaterThan(10);
    expect(progressCounts['Drawing borders…']).toBeGreaterThan(5);
    expect(progressCounts['Surveying settlements…']).toBeGreaterThan(1);
  });

test('the hosted update banner is play-only and saves a live campaign before reload',
  async function ({ page }, testInfo) {
    // This scenario covers update persistence, not first-visit audio choice.
    // WebKit may show the static music prompt before codec detection hides it;
    // start with an explicit saved preference so setup cannot click that prompt
    // while it disappears. Keep the preference on the subsequent real reload.
    await page.addInitScript(function () {
      const prefs = JSON.parse(localStorage.getItem('fb_ui') || '{}');
      prefs.musicChoice = 'off';
      localStorage.setItem('fb_ui', JSON.stringify(prefs));
    });
    await openGame(page, testInfo);
    await startDeterministicGame(page);

    const detection = await page.evaluate(function () {
      const offPlay = FB.game.noteHostedBuild('future-hosted-build');
      const hiddenOffPlay = document.getElementById('update-banner')
        .classList.contains('hidden');
      FB.platform.isPlay = true;
      const currentBuild = FB.game.noteHostedBuild(FB.VERSION);
      const futureBuild = FB.game.noteHostedBuild('future-hosted-build');
      FB.game.paused = true;
      FB.state.player.gold = 4321;
      return {
        offPlay:offPlay,
        hiddenOffPlay:hiddenOffPlay,
        currentBuild:currentBuild,
        futureBuild:futureBuild
      };
    });

    expect(detection).toEqual({
      offPlay:false,
      hiddenOffPlay:true,
      currentBuild:false,
      futureBuild:true
    });
    const banner = page.locator('#update-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('New version available');
    const reload = page.getByRole('button', { name:'Save and reload', exact:true });
    await expect(reload).toBeVisible();

    await Promise.all([
      page.waitForNavigation({ waitUntil:'domcontentloaded' }),
      reload.click()
    ]);
    await page.waitForFunction(function () {
      return !!(window.FB && FB.save && FB.save.read('auto'));
    });
    expect(await page.evaluate(function () {
      return FB.save.read('auto').state.player.gold;
    })).toBe(4321);
  });

test('title menu gives every action a decorative icon and a clean accessible name',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);

    const expected = [
      ['btn-continue', 'Continue'],
      ['btn-newgame', 'New Game'],
      ['btn-choose-beginning', 'Choose another beginning'],
      ['btn-load', 'Load Game'],
      ['btn-chronicle', 'View Chronicle'],
      ['btn-mods', 'Mods'],
      ['btn-settings', 'Settings'],
      ['btn-help', 'How to Play'],
      ['btn-changelog', 'Changelog']
    ];
    const icons = page.locator('#title .menubtns .title-menu-icon');
    await expect(icons).toHaveCount(expected.length);
    const iconLabels = (await icons.allTextContents()).map(function (icon) {
      return icon.trim();
    });
    expect(iconLabels.every(function (icon) { return icon.length > 0; })).toBe(true);
    expect(new Set(iconLabels).size).toBe(expected.length);
    // Hidden controls are absent from the accessibility tree until shown.
    // Expose both conditional actions to inspect their eventual names.
    await page.locator('#btn-continue, #btn-choose-beginning').evaluateAll(function (buttons) {
      buttons.forEach(function (button) {
        button.classList.remove('hidden');
      });
    });
    for (const item of expected) {
      const button = page.locator('#' + item[0]);
      await expect(button.locator('.title-menu-icon')).toHaveAttribute('aria-hidden', 'true');
      await expect(button).toHaveAccessibleName(item[1]);
    }
  });

for (const scenario of [
  { name:'missing codec', supported:false, choice:null, resolved:true },
  { name:'saved music on with supported codec', supported:true, choice:'on', resolved:true },
  { name:'saved music off with supported codec', supported:true, choice:'off', resolved:true },
  { name:'first visit with supported codec', supported:true, choice:null, resolved:false }
]) {
  test('early music shell handles ' + scenario.name,
    async function ({ page }, testInfo) {
      // Separate contexts ensure unsupported codecs cannot mask preference checks.
      await page.addInitScript(function (scenario) {
        if (scenario.choice) localStorage.setItem('fb_ui', JSON.stringify({ musicChoice:scenario.choice }));
        else localStorage.removeItem('fb_ui');
        const originalCanPlayType = HTMLMediaElement.prototype.canPlayType;
        HTMLMediaElement.prototype.canPlayType = function (type) {
          if (type === 'audio/ogg; codecs="opus"') return scenario.supported ? 'probably' : '';
          return originalCanPlayType ? originalCanPlayType.apply(this, arguments) : '';
        };
        // Registered before main.js: capture the head-script result before
        // runtime initialization can hide a broken early-shell decision.
        document.addEventListener('DOMContentLoaded', function () {
          window.musicShellSnapshot = {
            resolved:document.documentElement.classList.contains('music-choice-resolved'),
            pending:document.documentElement.classList.contains('music-choice-pending'),
            hidden:getComputedStyle(document.getElementById('music-choice')).display === 'none',
            bootReady:FB.game.bootReady
          };
        }, { once:true });
      }, scenario);
      await page.goto(targetUrl(testInfo), { waitUntil:'domcontentloaded' });
      expect(await page.evaluate(function () { return window.musicShellSnapshot; })).toEqual({
        resolved:scenario.resolved, pending:!scenario.resolved,
        hidden:scenario.resolved, bootReady:false
      });
    });
}
