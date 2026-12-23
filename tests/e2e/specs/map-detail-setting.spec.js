'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_tiles.js', 'js/mapview.js', 'js/map_paint.js', 'js/ui_misc.js', 'js/ui_modals.js',
  'js/map_overlays.js', 'js/map_icons.js', 'js/main.js', 'js/util.js', 'data/map_look.js', 'css/style.css'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* The Map detail setting (Settings, Map): Full draws map tiles, Simple the
   base image. Its default by device, the saved choice, the switch without a
   reload, and the fallback to Simple when the browser refuses a canvas or
   the memory cap cannot hold a screen. Every case needs a page of its own:
   the cases test the first boot, reload, or break the page's canvases. */

/* Runs in the page: how the map is drawn now. */
function mapState() {
  const M = FB.map, T = FB.mapTiles;
  return { detail:T.detail(), full:T.active(), fallback:T.fallback(), saved:FB.game.uiPrefs.mapDetail,
    stored:(JSON.parse(localStorage.getItem(FB.storageKey('fb_ui')) || '{}') || {}).mapDetail,
    base:[M.base.width, M.base.height], flat:[M.baseFlat.width, M.baseFlat.height],
    world:FB.world ? [FB.world.W, FB.world.H] : null, tileCanvases:T.canvases().length };
}

/* Runs in the page: helpers kept on window for the cases below. */
function installHelpers() {
  const M = FB.map, T = FB.mapTiles;
  window.detailProbe = {
    /* a still frame at a fixed view, hashed */
    frame:function () {
      M.centerOn(FB.state.player.provinceId, 4, true);
      // the first frame may ask for new realm name positions; the second draws them
      M.render();
      if (FB.mapLabels) FB.mapLabels.flush();
      M.render();
      const data = M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
      let hash = 2166136261;
      for (let i = 0; i < data.length; i++) { hash ^= data[i]; hash = Math.imul(hash, 16777619); }
      return hash >>> 0;
    },
    /* the season's weather and every tile of the view painted, then the frame */
    fullFrame:function () {
      M.centerOn(FB.state.player.provinceId, 4, true);
      FB.mapOverlays.finish();
      T.flush();
      const hash = window.detailProbe.frame();
      return { hash:hash, missing:T.stats.frame && T.stats.frame.missing };
    }
  };
  FB.game.setPaused(true);
}

async function openSettings(page) {
  await page.locator('#btn-menu').click();
  await page.locator('#m-settings').click();
  await page.locator('#settings-tab-map').click();
  await expect(page.locator('#set-map-detail')).toBeVisible();
}

test.describe('map detail on desktop', function () {
  test.use({ viewport:{ width:1280, height:800 }, deviceScaleFactor:1 });

  test('a new player starts on Full, and the setting switches the map at once and is remembered',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await startDeterministicGame(page);
      await page.evaluate(installHelpers);
      const first = await page.evaluate(mapState);
      expect(await page.evaluate(function () { return FBDATA.mapDetail.desktop; })).toBe('full');
      expect(first).toMatchObject({ detail:'full', full:true, fallback:null, saved:null, base:[0, 0], flat:[0, 0] });
      const full = await page.evaluate(function () { return window.detailProbe.fullFrame(); });
      expect(full.missing).toBe(0);

      await openSettings(page);
      const select = page.locator('#set-map-detail');
      await expect(select).toHaveValue('full');
      await expect(page.locator('label[for="set-map-detail"]')).toHaveText('Map detail');
      await expect(page.locator('#set-map-detail option')).toHaveText(['Full', 'Simple']);
      await expect(page.locator('#set-map-detail-hint')).toContainText('Simple uses less memory');
      expect((await select.boundingBox()).height).toBeGreaterThanOrEqual(44);

      await select.selectOption('simple');
      const simple = await page.evaluate(mapState);
      expect(simple).toMatchObject({ detail:'simple', full:false, fallback:null, saved:'simple', stored:'simple',
        tileCanvases:0 });
      expect(simple.base).toEqual(simple.world);
      expect(simple.flat).toEqual(simple.world);
      const simpleHash = await page.evaluate(function () { return window.detailProbe.frame(); });
      expect(simpleHash).not.toBe(full.hash);

      await select.selectOption('full');
      expect(await page.evaluate(mapState)).toMatchObject({ detail:'full', full:true, saved:'full', stored:'full',
        base:[0, 0], flat:[0, 0] });
      const again = await page.evaluate(function () { return window.detailProbe.fullFrame(); });
      expect(again, 'the same picture after switching there and back').toEqual(full);

      // the helpers are still on the page, so nothing reloaded; the choice outlives a reload
      await select.selectOption('simple');
      await openTitle(page, testInfo);
      expect(await page.evaluate(function () { return typeof window.detailProbe; })).toBe('undefined');
      expect(await page.evaluate(mapState)).toMatchObject({ detail:'simple', full:false, saved:'simple' });
      await startDeterministicGame(page);
      const next = await page.evaluate(mapState);
      expect(next).toMatchObject({ detail:'simple', full:false, saved:'simple' });
      expect(next.base).toEqual(next.world);
    });

  test('moving weather icons are on until turned off, explained in both layouts, and the choice is remembered',
    async function ({ page }, testInfo) {
      function motion() {
        return page.evaluate(function () {
          return [FB.mapIcons.motionOn(), (JSON.parse(localStorage.getItem(FB.storageKey('fb_ui')) || '{}') || {}).weatherMotion];
        });
      }
      await openTitle(page, testInfo);
      await page.evaluate(function () { FB.ui.showSettings('map'); });
      const toggle = page.getByRole('checkbox', { name:'Moving weather icons' });
      await expect(toggle).toBeChecked();
      await expect(page.locator('#set-map-detail-hint')).toContainText('Choose Simple if the map stutters');
      const setting = page.locator('.settings-detail-toggle', { has:toggle });
      await setting.hover();
      await expect(page.locator('#tooltip')).toContainText('Turn this off to save a little power');
      await toggle.focus();
      await page.keyboard.press('Space');
      await expect(toggle).not.toBeChecked();
      expect(await motion()).toEqual([false, false]);

      await openTitle(page, testInfo);
      expect(await motion()).toEqual([false, false]);
      await page.setViewportSize({ width:390, height:844 });
      await page.evaluate(function () { FB.ui.showSettings('map'); });
      await expect(toggle).not.toBeChecked();
      await setting.locator('.settcard-info').click();
      await expect(setting.locator('.settings-detail-toggle-details')).toBeVisible();
      await expect(setting.locator('.settings-detail-toggle-details')).toContainText('Turn this off to save a little power');
      await toggle.check();
      expect(await motion()).toEqual([true, true]);
    });

  test('Full falls back to Simple when the memory cap cannot hold a screen and returns in a smaller window',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await startDeterministicGame(page);
      await page.evaluate(installHelpers);
      const result = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map, H = window.detailProbe, out = {};
        const pixel = M.canvas.width * M.canvas.height;
        T.setEnabled(false);
        FB.mapOverlays.finish(); // the pictures compared all have the season's weather
        out.simple = H.frame();
        T.setEnabled(true);
        H.fullFrame();
        // room for everything but the tiles of one screen
        const held = T.usedBytes() - T.tileBytes();
        T.configure({ capBytes:held + pixel * 4 + 256 * 256 * 8 });
        out.hash = H.frame(); // the very frame that finds the shortage already draws Simple
        out.active = T.active(); out.reason = T.fallback(); out.detail = T.detail();
        out.base = [M.base.width, M.base.height]; out.world = [FB.world.W, FB.world.H];
        out.canvases = T.canvases().length; out.tileBytes = T.tileBytes();
        // it stays on Simple: the same size is not tried again
        T.configure({ capBytes:held + pixel * 4 + 256 * 256 * 8 * 6 });
        M.resize();
        out.stays = T.fallback();
        return out;
      });
      expect(result.hash, 'the picture of Simple').toBe(result.simple);
      expect(result).toMatchObject({ active:false, reason:'memory', detail:'full', canvases:0, tileBytes:0,
        stays:'memory' });
      expect(result.base).toEqual(result.world);
      await openSettings(page);
      await expect(page.locator('#set-map-detail')).toHaveValue('full');
      await expect(page.locator('#set-map-detail-hint')).toContainText('too large for Full');

      await page.setViewportSize({ width:960, height:560 });
      await expect.poll(function () {
        return page.evaluate(function () { return [FB.mapTiles.active(), FB.mapTiles.fallback()]; });
      }).toEqual([true, null]);
      await expect(page.locator('#set-map-detail-hint')).toContainText('Simple uses less memory');
    });

  test('Full falls back to Simple when the browser refuses a canvas, and can be chosen again',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await startDeterministicGame(page);
      await page.evaluate(installHelpers);
      const result = await page.evaluate(function () {
        const T = FB.mapTiles, M = FB.map, H = window.detailProbe, out = { rows:[] };
        const original = HTMLCanvasElement.prototype.getContext;
        T.setEnabled(false);
        FB.mapOverlays.finish(); // the pictures compared all have the season's weather
        out.simple = H.frame();
        const refused = {
          // the half-resolution stand-in asks for its context before it is sized
          standIn:function (c) { return c.width === 300 && c.height === 150; },
          // the one that makes the painter's images is a single pixel
          scratch:function (c) { return c.width === 1 && c.height === 1; },
          tile:function (c) { return c.width === 256; }
        };
        Object.keys(refused).forEach(function (name) {
          HTMLCanvasElement.prototype.getContext = function () {
            return refused[name](this) ? null : original.apply(this, arguments);
          };
          const row = { name:name };
          try {
            T.setDetail('full');
            T.flush();
            M.render();
          } finally { HTMLCanvasElement.prototype.getContext = original; }
          // read with canvases allowed again, so only the tiles were refused one
          row.hash = H.frame();
          row.active = T.active(); row.reason = T.fallback();
          row.base = M.base.width === FB.world.W && M.baseFlat.height === FB.world.H;
          row.canvases = T.canvases().length;
          // an ownership change on the fallback paints the base image as on Simple
          FB.ui.mapDirty();
          row.rebuilt = H.frame();
          // choosing Simple after a fallback draws the same map, never a blank one
          T.setDetail('simple');
          row.cleared = T.fallback();
          row.chosen = H.frame();
          out.rows.push(row);
        });
        T.setDetail('full');
        out.full = H.fullFrame();
        out.active = T.active();
        return out;
      });
      expect(result.rows.map(function (row) { return row.name; })).toEqual(['standIn', 'scratch', 'tile']);
      result.rows.forEach(function (row) {
        expect(row, row.name).toMatchObject({ active:false, reason:'canvas', base:true, canvases:0, cleared:null });
        expect(row.hash, row.name + ': the picture of Simple').toBe(result.simple);
        expect(row.rebuilt, row.name + ': after an ownership refresh').toBe(result.simple);
        expect(row.chosen, row.name + ': after choosing Simple').toBe(result.simple);
      });
      expect(result.active).toBe(true);
      expect(result.full.missing).toBe(0);
      expect(result.full.hash).not.toBe(result.simple);
    });

  test('tiles are painted again after the browser dropped its canvases', async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const T = FB.mapTiles, M = FB.map, H = window.detailProbe;
      const before = H.fullFrame();
      T.canvases().forEach(function (row) {
        const ctx = row.canvas.getContext('2d');
        ctx.clearRect(0, 0, row.canvas.width, row.canvas.height);
        // the browser gives each canvas back at a time of its own, and drawing on it before is lost
        if (row.name.indexOf('mapTiles.') === 0) ctx.drawImage = ctx.putImageData = function () {};
      });
      M.hilite.dispatchEvent(new Event('contextrestored'));
      M.render();
      const lost = { missing:T.stats.frame.missing, visible:T.stats.frame.visible, simple:T.stats.frame.simple };
      return { before:before, lost:lost, after:H.fullFrame() };
    });
    expect(result.lost.missing).toBe(result.lost.visible);
    expect(result.lost.simple).toBe(result.lost.visible);
    expect(result.after).toEqual(result.before);
  });
});

test.describe('map detail on a phone', function () {
  test.use({ viewport:{ width:390, height:844 }, hasTouch:true });

  test('a phone starts on the data default, ignores a broken saved value and can choose Full',
    async function ({ page }, testInfo) {
      await page.addInitScript(function () {
        if (!localStorage.getItem('fb_ui')) localStorage.setItem('fb_ui', JSON.stringify({ mapDetail:'huge' }));
      });
      await openTitle(page, testInfo);
      const wanted = await page.evaluate(function () { return FBDATA.mapDetail.phone; });
      expect(['full', 'simple']).toContain(wanted);
      expect(await page.evaluate(mapState)).toMatchObject({ detail:wanted, saved:null, fallback:null });
      await startDeterministicGame(page);
      await page.evaluate(installHelpers);
      expect(await page.evaluate(mapState)).toMatchObject({ detail:wanted, full:wanted === 'full', saved:null });

      await openSettings(page);
      await expect(page.locator('#set-map-detail')).toHaveValue(wanted);
      await page.locator('#set-map-detail').selectOption('full');
      const full = await page.evaluate(function () { return window.detailProbe.fullFrame(); });
      expect(full.missing).toBe(0);
      expect(await page.evaluate(mapState)).toMatchObject({ detail:'full', full:true, fallback:null, stored:'full',
        base:[0, 0] });
      expect(await page.evaluate(function () {
        return FB.mapTiles.isPhone() && FB.mapTiles.usedBytes() <= FB.mapTiles.capBytes();
      })).toBe(true);
    });
});
