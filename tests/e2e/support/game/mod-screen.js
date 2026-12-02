'use strict';

const fs = require('fs');
const path = require('path');
const { expect } = require('../fixture');
const { prepareGameContent } = require('./navigation');

// Register the document navigation wait (using navigationTimeout, not
// actionTimeout) before running a mod change that reloads the page, then
// prepare game content and check bootReady and mod readiness.
async function reloadModAction(page, action, options) {
  const opts = options || {};
  const reload = page.waitForNavigation({ waitUntil:'domcontentloaded' });
  await action();
  await reload;
  await prepareGameContent(page);
  await expect.poll(function () {
    return page.evaluate(function () {
      return !!(window.FB && FB.game && FB.game.bootReady && FB.game.contentReady);
    });
  }).toBe(true);
  if (opts.assertReady !== false) {
    await page.evaluate(function () {
      FB.mods.assertReady();
    });
  }
}

// Exercise the Mods screen Apply button for specs testing file import, paste
// import, store-time validation, error toasts or reload behaviour. Registers
// waitForNavigation before clicking so slow reloads use the 30 s navigation
// timeout rather than the 10 s action timeout.
async function applyModViaScreen(page, source, options) {
  const opts = options || {};
  const applyButton = page.locator('#mod-apply');
  if (!(await applyButton.isVisible())) {
    if (opts.openViaButton) {
      await page.locator('#btn-mods').click();
    } else {
      await page.evaluate(function () { FB.ui.showMods(); });
    }
    await expect(applyButton).toBeVisible();
  }
  if (source !== undefined && source !== null) {
    const usePaste = opts.via === 'paste' || (typeof source === 'object' && typeof source.paste === 'string');
    if (usePaste) {
      const pasted = typeof source === 'string'
        ? source
        : (typeof source.paste === 'string' ? source.paste : JSON.stringify(source));
      await page.locator('#modpaste').fill(pasted);
    } else if (typeof source === 'object' && Buffer.isBuffer(source.buffer) && typeof source.name === 'string') {
      await page.locator('#modfile').setInputFiles(source);
    } else if (typeof source === 'object' && typeof source.file === 'string') {
      await page.locator('#modfile').setInputFiles(source.file);
    } else if (typeof source === 'string') {
      if (path.isAbsolute(source) || (/\.json$/i.test(source) && fs.existsSync(source))) {
        await page.locator('#modfile').setInputFiles(source);
      } else {
        await page.locator('#modfile').setInputFiles({
          name:opts.name || 'mod.json',
          mimeType:'application/json',
          buffer:Buffer.from(source, 'utf8')
        });
      }
    } else if (typeof source === 'object') {
      await page.locator('#modfile').setInputFiles({
        name:opts.name || 'mod.json',
        mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify(source), 'utf8')
      });
    } else {
      throw new TypeError('Unsupported mod source for applyModViaScreen.');
    }
  }
  if (opts.expectRejection) {
    await applyButton.click();
    if (typeof opts.expectRejection === 'string' || opts.expectRejection instanceof RegExp) {
      await expect(page.locator('#toasts .toast').filter({ hasText:opts.expectRejection }).last())
        .toContainText(opts.expectRejection);
    }
    return;
  }
  await reloadModAction(page, function () { return applyButton.click(); }, opts);
  if (opts.expectedCount !== undefined) {
    expect(await page.evaluate(function () {
      return FB.mods.count();
    }), 'applied mod count').toBe(opts.expectedCount);
  }
}

module.exports = {
  applyModViaScreen:applyModViaScreen,
  reloadModAction:reloadModAction
};
