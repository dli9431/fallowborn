'use strict';
const {prepareGameContent} = require('../support/game/navigation');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/save.js', 'js/save_v4.js', 'js/main.js', 'js/messages.js', 'js/ui_modals.js',
  'data/bookmarks.js', 'data/government_rollout.js']);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

async function start(page, testInfo, revision) {
  await openGame(page, testInfo);
  if (revision) await page.evaluate(function (revision) {
    FBDATA.bookmarks['867'].revision = revision;
  }, revision);
  await startDeterministicGame(page);
  if (revision) expect(await page.evaluate(function () { return FB.state.start.revision; })).toBe(revision);
  test.skip(await page.evaluate(function () { return FB.save.storageBackend() !== 'indexeddb'; }),
    'This origin does not support IndexedDB; localStorage fallback is covered separately.');
}
async function storedText(page, name) {
  return page.evaluate(function (name) {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open('fallowborn-saves', 1);
      request.onerror = function () { reject(request.error); };
      request.onsuccess = function () {
        const db = request.result, transaction = db.transaction('slots', 'readonly');
        const read = transaction.objectStore('slots').get(name);
        read.onsuccess = function () { resolve(read.result || null); };
        read.onerror = function () { reject(read.error); };
        transaction.oncomplete = function () { db.close(); };
      };
    });
  }, name);
}
async function storedGold(page, name) {
  const raw = await storedText(page, name);
  return raw ? JSON.parse(raw).state.player.gold : null;
}

test('manual saves confirm committed data and survive reload without a localStorage slot', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const saved = await page.evaluate(function () {
    FB.state.player.gold = 4321;
    return new Promise(function (resolve) { FB.save.toSlot(1, resolve); });
  });
  expect(saved).toBe(true);
  expect(await storedGold(page, 'fb_slot1')).toBe(4321);
  expect(await page.evaluate(function () { return localStorage.getItem('fb_slot1'); })).toBe(null);
  await page.reload();
  await prepareGameContent(page);
  await page.waitForFunction(function () { return FB.game.bootReady; });
  expect(await page.evaluate(function () { return FB.save.read(1).state.player.gold; })).toBe(4321);
});

for (const version of [3, 'prototype-v4', 4]) {
  test(version + ' slots copy exact bytes only after commit and a local recovery copy wins', async function ({ page }, testInfo) {
    // Legacy unstamped slots must originate in the actual retained world.
    await start(page, testInfo, version !== 4 ? 'baseline' : null);
    await page.evaluate(function () {
      FB.state.player.gold = 100;
      return new Promise(function (resolve) { FB.save.toSlot(1, resolve); });
    });
    const source = await page.evaluate(function (version) {
      FB.state.player.gold = 200;
      const data = JSON.parse(FB.save.serialize());
      if (version === 3) {
        data.v = 3;
        delete data.titleIds;
        delete data.authoritySchema;
      }
      if (version !== 4) { delete data.platformSchema; delete data.state.start.revision; }
      const raw = JSON.stringify(data);
      localStorage.setItem('fb_slot1', raw);
      return raw;
    }, version);
    await page.reload();
    await prepareGameContent(page);
    await page.waitForFunction(function () { return FB.game.bootReady; });
    await expect.poll(function () { return storedGold(page, 'fb_slot1'); }).toBe(200);
    expect(await storedText(page, 'fb_slot1')).toBe(source);
    await expect.poll(function () { return page.evaluate(function () { return localStorage.getItem('fb_slot1'); }); }).toBe(null);
    expect(await page.evaluate(function () {
      const data = FB.save.read(1);
      return { version:data.v, gold:data.state.player.gold, supported:FB.save.isSupported(data) };
    })).toEqual({ version:version === 3 ? 3 : 4, gold:200, supported:true });
    await page.evaluate(function () { FB.game.loadSlot(1); });
    await expect.poll(function () { return page.evaluate(function () { return FB.state && FB.state.player.gold; }); }).toBe(200);
    expect(await page.evaluate(function () {
      return new Promise(function (resolve) { FB.save.toSlot(1, resolve); });
    })).toBe(true);
    const final = JSON.parse(await storedText(page, 'fb_slot1'));
    expect([final.v,final.titleIds,final.authoritySchema,final.platformSchema]).toEqual([4,1,4,2]);
  });
}

test('a future-schema local slot is retained and cannot replace the accepted database record',
  async function ({ page }, testInfo) {
    await start(page, testInfo);
    expect(await page.evaluate(function () {
      return new Promise(function (resolve) { FB.save.toSlot(1, resolve); });
    })).toBe(true);
    const accepted = await storedText(page, 'fb_slot1');
    const unsupported = await page.evaluate(function () {
      const data = JSON.parse(FB.save.serialize());
      data.platformSchema = 3;
      const raw = JSON.stringify(data);
      localStorage.setItem('fb_slot1', raw);
      return raw;
    });
    await page.reload();
    await prepareGameContent(page);
    await page.waitForFunction(function () { return FB.game.bootReady; });
    expect(await page.evaluate(function () { return localStorage.getItem('fb_slot1'); })).toBe(unsupported);
    expect(await storedText(page, 'fb_slot1')).toBe(accepted);
  });

test('newer autosave snapshots win and do not require localStorage capacity', async function ({ page }, testInfo) {
  await start(page, testInfo);
  await page.evaluate(async function () {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name) {
      if (name === 'fb_auto') throw new DOMException('Full', 'QuotaExceededError');
      return original.apply(this, arguments);
    };
    try {
      FB.state.player.gold = 111; FB.save.autosave();
      await new Promise(function (resolve) { setTimeout(resolve, 0); });
      FB.state.player.gold = 222; FB.save.autosave();
      await new Promise(function (resolve) { setTimeout(resolve, 0); });
      FB.state.player.gold = 999;
    } finally { Storage.prototype.setItem = original; }
  });
  await expect.poll(function () { return storedGold(page, 'fb_auto'); }).toBe(222);
});

test('aborted database writes fall back to verified localStorage', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(async function () {
    const original = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (store, mode) {
      const transaction = original.apply(this, arguments);
      if (mode === 'readwrite') transaction.abort();
      return transaction;
    };
    try {
      FB.state.player.gold = 5432;
      const ok = await new Promise(function (resolve) { FB.save.toSlot(2, resolve); });
      return { ok:ok, gold:FB.save.read(2).state.player.gold, local:!!localStorage.getItem('fb_slot2') };
    } finally { IDBDatabase.prototype.transaction = original; }
  });
  expect(result).toEqual({ ok:true, gold:5432, local:true });
  await page.reload();
  await prepareGameContent(page);
  await page.waitForFunction(function () { return FB.game.bootReady; });
  await expect.poll(function () { return page.evaluate(function () { return localStorage.getItem('fb_slot2'); }); }).toBe(null);
  expect(await page.evaluate(function () { return FB.save.read(2).state.player.gold; })).toBe(5432);
});

async function saveSlotAndAutosave(page) {
  await page.evaluate(function () {
    FB.state.player.gold = 6789;
    return new Promise(function (resolve) { FB.save.toSlot(1, resolve); });
  });
  await page.evaluate(function () { FB.save.autosave(); });
  await expect.poll(function () { return storedGold(page, 'fb_auto'); }).toBe(6789);
}
async function titleOffersContinue(page) {
  return page.evaluate(function () {
    return !FB.state && !document.getElementById('btn-continue').classList.contains('hidden');
  });
}

test('a slot read that outlasts the open timeout still shows existing saves', async function ({ page }, testInfo) {
  await start(page, testInfo);
  await saveSlotAndAutosave(page);
  await page.addInitScript(function () {
    // Hold the storage open timeout, then let it elapse while slots are still being read.
    const realSet = window.setTimeout, realClear = window.clearTimeout, held = Object.create(null);
    let next = 1;
    window.setTimeout = function (callback, delay) {
      if (delay === 5000 && typeof callback === 'function' && /finish\(null\)/.test(String(callback))) {
        const id = 'held' + next++;
        held[id] = callback;
        return id;
      }
      return realSet.apply(this, arguments);
    };
    window.clearTimeout = function (id) {
      if (typeof id === 'string' && held[id]) { delete held[id]; return; }
      return realClear.apply(this, arguments);
    };
    const openCursor = IDBObjectStore.prototype.openCursor;
    IDBObjectStore.prototype.openCursor = function () {
      const request = openCursor.apply(this, arguments);
      Object.keys(held).forEach(function (id) { const callback = held[id]; delete held[id]; callback(); });
      return request;
    };
  });
  await page.reload();
  await page.waitForFunction(function () { return FB.game.bootReady; });
  expect(await page.evaluate(function () { return FB.save.storageBackend(); })).toBe('indexeddb');
  expect(await titleOffersContinue(page)).toBe(true);
  expect(await page.evaluate(function () { return FB.save.read(1).state.player.gold; })).toBe(6789);
});

test('a database that opens after the timeout is adopted and restores Continue', async function ({ page }, testInfo) {
  await start(page, testInfo);
  await saveSlotAndAutosave(page);
  // Only the database may hold these saves. The closing page must never write
  // its recovery copies: removing them from the next page races that write.
  expect(await page.evaluate(function () {
    const names = ['fb_auto', 'fb_slot1'], setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name) {
      if (names.indexOf(name) < 0) return setItem.apply(this, arguments);
    };
    names.forEach(function (name) { localStorage.removeItem(name); });
    return names.map(function (name) { return localStorage.getItem(name); });
  })).toEqual([null, null]);
  await page.addInitScript(function () {
    const realSet = window.setTimeout;
    window.setTimeout = function (callback, delay) {
      if (delay === 5000 && typeof callback === 'function' && /finish\(null\)/.test(String(callback))) {
        return realSet.call(this, callback, 0);
      }
      return realSet.apply(this, arguments);
    };
    // Withhold the first save-database open answer until the test releases it.
    const open = IDBFactory.prototype.open;
    let delayed = false;
    IDBFactory.prototype.open = function (name) {
      const request = open.apply(this, arguments);
      if (delayed || name !== 'fallowborn-saves') return request;
      delayed = true;
      let handler = null, answered = null;
      Object.defineProperty(request, 'onsuccess', {
        configurable:true,
        get:function () { return handler; },
        set:function (value) { handler = value; }
      });
      request.addEventListener('success', function (event) { answered = event; });
      window.releaseSaveOpen = function () {
        return new Promise(function (resolve, reject) {
          (function wait() {
            if (!answered) { realSet(wait, 10); return; }
            try { handler.call(request, answered); resolve(); } catch (error) { reject(error); }
          })();
        });
      };
      return request;
    };
  });
  await page.reload();
  await page.waitForFunction(function () { return FB.game.bootReady; });
  expect(await page.evaluate(function () { return FB.save.storageBackend(); })).toBe('localstorage');
  expect(await titleOffersContinue(page)).toBe(false);
  await page.evaluate(function () { return window.releaseSaveOpen(); });
  await expect.poll(function () { return page.evaluate(function () { return FB.save.storageBackend(); }); }).toBe('indexeddb');
  await expect.poll(function () { return titleOffersContinue(page); }).toBe(true);
  expect(await page.evaluate(function () { return FB.save.read(1).state.player.gold; })).toBe(6789);
});

test('saving asks the browser once to keep save storage persistent', async function ({ page }, testInfo) {
  await page.addInitScript(function () {
    window.persistCalls = 0;
    const storage = {
      persisted:function () { return Promise.resolve(false); },
      persist:function () { window.persistCalls++; return Promise.resolve(true); },
      estimate:function () { return Promise.resolve({ usage:0, quota:0 }); }
    };
    Object.defineProperty(navigator, 'storage', { configurable:true, get:function () { return storage; } });
  });
  await start(page, testInfo);
  await page.evaluate(function () {
    FB.save.autosave();
    return new Promise(function (resolve) { FB.save.toSlot(3, resolve); });
  });
  await expect.poll(function () { return page.evaluate(function () { return window.persistCalls; }); }).toBe(1);
  await page.evaluate(function () {
    return new Promise(function (resolve) { FB.save.toSlot(2, resolve); });
  });
  expect(await page.evaluate(function () { return window.persistCalls; })).toBe(1);
});

test('save sheet waits for commit and leaves a replacement sheet open', async function ({ page }, testInfo) {
  await start(page, testInfo);
  await page.evaluate(function () {
    window.originalSlotWriter = FB.save.toSlot;
    FB.save.toSlot = function (slot, done) { window.finishSlotProbe = done; return true; };
    FB.ui.showSaveLoad(true);
  });
  await page.locator('[data-slot="1"]').click();
  await expect(page.locator('[data-slot="1"]')).toBeDisabled();
  await expect(page.getByRole('heading', { name:'Save Game', exact:true })).toBeVisible();
  await page.evaluate(function () {
    FB.ui.showMenu();
    window.finishSlotProbe(true);
    FB.save.toSlot = window.originalSlotWriter;
  });
  await expect(page.locator('#m-save')).toBeVisible();
});
