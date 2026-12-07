'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/util.js', 'js/ui_modals.js', 'js/ui_misc.js',
  'js/main.js', 'js/save.js', 'js/model.js', 'js/i18n.js',
  'js/ui_panels.js', 'js/messages.js',
  'js/technology.js', 'data/technology.js', 'css/style.css'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

async function captureClipboard(page) {
  await page.evaluate(function () {
    window.__copiedText = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable:true,
      value:{ writeText:function (text) {
        window.__copiedText = text;
        return Promise.resolve();
      } }
    });
  });
}

test('menu, report, Guide and saga expose their community links', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () { FB.ui.showMenu(); });
  await expect(page.locator('#m-community'))
    .toHaveAttribute('href', 'https://discord.gg/G8E67hY2pj');
  await expect(page.locator('#m-rate'))
    .toHaveAttribute('href', 'https://dli9431.itch.io/fallowborn/rate');
  await expect(page.locator('#m-mods')).toBeVisible();
  await page.locator('#m-report').click();
  await expect(page.locator('#rp-copy')).toBeVisible();
  await expect(page.locator('#rp-community')).toHaveCount(1);
  await expect(page.locator('#gm-body a[href^="mailto:"]')).toHaveCount(1);
  await expect(page.locator('#gm-body a[href*="github.com"]')).toHaveCount(1);
  await page.locator('#rp-text').fill('Community report probe');
  await captureClipboard(page);
  await page.locator('#rp-copy').click();
  await expect.poll(function () {
    return page.evaluate(function () { return window.__copiedText; });
  }).toContain('Community report probe');
  await page.evaluate(function () {
    FB.ui.closeModal();
    // Technology Guide entries require Baron rank.
    FB.state.player.tier = 3;
    FB.ui.showGuide();
  });
  await expect(page.locator('[data-guide-more-info]').first()).toBeAttached();
  await expect(page.locator('[data-guide-tech="horizontal_loom"]')).toHaveCount(1);
  await page.locator('#guide-search').fill('day');
  await page.locator('[data-guide-entry="day-to-day"]').click();
  await expect(page.locator('#guide-entry-detail-day-to-day')).toBeVisible();
  await page.evaluate(function () {
    FB.ui.closeModal();
    const me = FB.state.chars[FB.state.player.charId];
    const heirs = FB.heirsOf(FB.state);
    for (let i = 0; i < heirs.length; i++) heirs[i].dead = true;
    me.dead = true;
    FB.state.player.dead = true;
    FB.ui.gameOver();
  });
  await page.getByRole('button', { name:'Share your saga', exact:true }).click();
  await expect(page.locator('#saga-community')).toHaveCount(1);
  await expect(page.locator('#saga-rate')).toHaveCount(1);
  const summary = await page.locator('#saga-share-text').inputValue();
  expect(summary).toContain('House ');
  expect(summary).toContain('Start seed: ');
  expect(summary).toContain('Play Fallowborn: https://dli9431.itch.io/fallowborn');
  await expect(page.locator('#saga-copy')).toContainText('play link');
  await captureClipboard(page);
  await page.locator('#saga-copy').click();
  await expect.poll(function () {
    return page.evaluate(function () { return window.__copiedText; });
  }).toBe(summary);
  await page.locator('#saga-back').click();
  await expect(page.getByRole('heading', { name:'The Chronicle Closes', exact:true }))
    .toBeVisible();
});
