'use strict';

const { expect } = require('../fixture');
const { openGame, openTitle, prepareGameContent } = require('./navigation');

const preloadSlots = new WeakMap();

function nextPreloadMarker(target) {
  const slot = (preloadSlots.get(target) || 0) + 1;
  preloadSlots.set(target, slot);
  return '__fb_e2e_mod_preload_' + slot;
}

function serializeModEntry(entry) {
  if (typeof entry === 'string') return entry;
  if (entry && typeof entry === 'object') return JSON.stringify(entry);
  throw new TypeError('Expected a mod JSON string or object.');
}

function normalizeModTexts(modTexts) {
  if (modTexts === undefined || modTexts === null) return null;
  if (Array.isArray(modTexts)) return modTexts.map(serializeModEntry);
  return [serializeModEntry(modTexts)];
}

function normalizeBundledIds(bundled) {
  if (bundled === undefined || bundled === null) return null;
  if (!Array.isArray(bundled)) throw new TypeError('Expected bundled mod ids as an array.');
  const seen = Object.create(null);
  const out = [];
  for (let i = 0; i < bundled.length; i++) {
    const id = bundled[i];
    if (typeof id !== 'string' || !id) throw new TypeError('Expected non-empty bundled mod id strings.');
    if (!seen[id]) {
      seen[id] = true;
      out.push(id);
    }
  }
  return out;
}

// Seed stored JSON mods (and optional bundled enable ids) into localStorage
// before the first document runs. A once-per-page marker keeps later reloads in
// the same test from overwriting edits, replacements or removals. On file://
// origins Chromium can drop sessionStorage across reloads, so the marker is
// also mirrored in localStorage there.
async function seedModsBeforeBoot(pageOrContext, modTexts, options) {
  const opts = options || {};
  const mods = normalizeModTexts(modTexts);
  const bundled = normalizeBundledIds(opts.bundled);
  const target = opts.target === 'context' && typeof pageOrContext.context === 'function'
    ? pageOrContext.context()
    : pageOrContext;
  const marker = opts.marker || nextPreloadMarker(target);
  await target.addInitScript(function (payload) {
    if (location.protocol === 'about:' || location.protocol === 'data:' || location.protocol === 'blob:') return;
    if (payload.storageScope !== undefined) window.FB_STORAGE_SCOPE = payload.storageScope;
    var rawScope = window.FB_STORAGE_SCOPE;
    var scope = typeof rawScope === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(rawScope) ? rawScope : '';
    function storageKey(name) { return scope ? name + '@' + scope : name; }
    var markerKey = storageKey(payload.marker);
    var isFile = location.protocol === 'file:';
    if (sessionStorage.getItem(markerKey) === '1' || (isFile && localStorage.getItem(markerKey) === '1')) return;
    sessionStorage.setItem(markerKey, '1');
    if (isFile) localStorage.setItem(markerKey, '1');
    if (payload.mods !== null) {
      if (payload.mods.length) localStorage.setItem(storageKey('fb_mods'), JSON.stringify(payload.mods));
      else localStorage.removeItem(storageKey('fb_mods'));
    }
    if (payload.bundled !== null) {
      if (payload.bundled.length) localStorage.setItem(storageKey('fb_mods_bundled'), JSON.stringify(payload.bundled));
      else localStorage.removeItem(storageKey('fb_mods_bundled'));
    }
  }, {
    mods:mods,
    bundled:bundled,
    marker:marker,
    storageScope:opts.storageScope
  });
  return { mods:mods, bundled:bundled };
}

async function openTitleWithMods(page, testInfo, modTexts, options) {
  await seedModsBeforeBoot(page, modTexts, options);
  await openTitle(page, testInfo);
}

// Boot the game once with stored JSON mods (and optional bundled enable ids)
// already in localStorage, avoiding a second boot and reload. Fails loudly if
// any stored mod fails validation or application during content preparation.
async function openGameWithMods(page, testInfo, modTexts, options) {
  const opts = options || {};
  const seeded = await seedModsBeforeBoot(page, modTexts, opts);
  await openGame(page, testInfo);
  const expectedCount = opts.expectedCount !== undefined
    ? opts.expectedCount
    : (seeded.mods ? seeded.mods.length : 0) + (seeded.bundled ? seeded.bundled.length : 0);
  if (opts.assertReady !== false) {
    expect(await page.evaluate(function () {
      FB.mods.assertReady();
      return FB.mods.count();
    }), 'stored mod applied at boot').toBe(expectedCount);
  }
}

// Install an ordinary JSON mod onto an already-opened title page and reload
// into the modded catalogue. Prefer openGameWithMods whenever the mod JSON is
// known before the first boot; keep this only when a test derives a mod from
// live catalogue data after opening the title.
async function installStoredMod(page, text) {
  await page.evaluate(function (source) {
    localStorage.setItem(FB.storageKey('fb_mods'), JSON.stringify([source]));
  }, text);
  await page.reload({ waitUntil:'domcontentloaded' });
  await prepareGameContent(page);
  expect(await page.evaluate(function () {
    FB.mods.assertReady();
    return FB.mods.count();
  }), 'stored mod applied at boot').toBe(1);
}

module.exports = {
  seedModsBeforeBoot:seedModsBeforeBoot,
  openTitleWithMods:openTitleWithMods,
  openGameWithMods:openGameWithMods,
  installStoredMod:installStoredMod
};
