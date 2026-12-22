'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_overlays.js', 'js/map_icons.js', 'js/mapview.js', 'js/map_tiles.js', 'js/weather.js',
  'js/ui_panels.js', 'js/keys.js', 'js/main.js', 'data/map_overlays.js', 'data/climate.js', 'css/style.css'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { describeSharedPage, isSharedPage, activateBookmark } = require('../support/shared-page');

/* Weather on the map (js/map_overlays.js): the layer is prepared once for a
   season and never by a moving view, the Weather view colors counties by
   their weather, and neither touches the campaign. The cases share one page
   booted with the 867 world; each begins its own campaign, and the view and
   switches they change are put back before each. */
const sharedBoot = { boot:async function (page, testInfo) {
  await openGame(page, testInfo);
  await activateBookmark(page, '867');
} };

test.beforeEach(async function ({ page }, testInfo) {
  if (!isSharedPage(page)) await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.ui.setMapMode('realm');
    FB.ui.setMapFilterOverlay(false);
    FB.mapOverlays.setWeatherOn(true);
    FB.mapOverlays.setMotion(false);
    FB.mapOverlays.finish();
  });
});

describeSharedPage('weather on the map', sharedBoot, function () {
  test('the weather layer is painted once for a season, never by a moving view or a fast-forward',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, s = FB.state, stats = O.stats;
        const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
        const year = s.date.year, season = s.date.season;
        M.centerOn(s.player.provinceId, 4, true);
        M.render();
        const still = { paints:stats.paints, slices:stats.slices, recolors:stats.recolors };
        for (let i = 0; i < 12; i++) {
          M.panBy(i % 2 ? -90 : 60, i % 3 ? 40 : -70);
          M.render();
        }
        M.zoomIn(); M.render(); M.zoomOut(); M.render();
        const out = { moving:[stats.paints - still.paints, stats.slices - still.slices, stats.recolors - still.recolors],
          movingPending:O.pending() };
        // a season that passes during a fast-forward waits for its end
        s.date.season = (season + 1) % 4;
        if (season === 3) s.date.year++;
        FB.game.fastForwarding = true;
        try { O.frame(); out.fastForward = O.pending(); } finally { FB.game.fastForwarding = false; }
        O.frame();
        out.after = O.pending();
        out.beforeSlices = stats.paints - still.paints;
        O.finish();
        O.frame();
        out.newSeason = [stats.paints - still.paints, O.pending()];
        s.date.year = year; s.date.season = season;
        O.finish();
        out.pure = JSON.stringify(s) === before && FB.getRngState() === rng && FB.getUidCounter() === uid;
        return out;
      });
      expect(result).toEqual({ moving:[0, 0, 0], movingPending:false, fastForward:false, after:true,
        beforeSlices:0, newSeason:[1, false], pure:true });
    });

  test('the Weather view colors every county by its weather and the Realm view keeps realm colors',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, s = FB.state, table = FBDATA.mapOverlays.weather;
        function layers() { return M.countyLayers(M.ownerHolderKeys()[0], FB.mapLook.current()); }
        const realm = layers(), wrong = [], kinds = {};
        FB.ui.setMapMode('weather');
        const weather = layers();
        FB.world.provs.forEach(function (pr, i) {
          if (pr.wasteland) {
            if (weather.weights[i] !== 0) wrong.push(pr.id);
            return;
          }
          const id = FB.weatherAt(s, pr.id);
          kinds[id] = true;
          if (weather.weights[i] !== table.strength ||
              String(weather.realms[i]) !== String(FB.hexToRgb(FB.weatherKind(id).tint))) wrong.push(pr.id);
        });
        FB.ui.setMapMode('realm');
        const back = layers();
        return { wrong:wrong, kinds:Object.keys(kinds).length,
          restored:JSON.stringify(back) === JSON.stringify(realm),
          tints:Object.keys(FBDATA.weatherKinds).every(function (id) {
            return /^#[0-9a-f]{6}$/i.test(FBDATA.weatherKinds[id].tint);
          }) };
      });
      expect(result.wrong).toEqual([]);
      expect(result.kinds).toBeGreaterThan(1);
      expect(result.restored).toBe(true);
      expect(result.tints).toBe(true);
    });

  test('the switch hides and shows strokes over any view, and the Weather view always shows them',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, s = FB.state, kinds = FBDATA.mapOverlays.weather.kinds;
        function strokes() { M.render(); return O.stats.strokes; }
        // the first place whose weather is drawn, in this season or the next
        let found = null;
        for (let turn = 0; turn < 4 && !found; turn++) {
          O.finish();
          const counties = FB.world.provs.filter(function (pr) {
            const look = pr.wasteland ? null : kinds[FB.weatherAt(s, pr.id)];
            return !!(look && look.strokes);
          }).sort(function (a, b) { return b.area - a.area || a.idx - b.idx; });
          for (let i = 0; i < counties.length && i < 12 && !found; i++) {
            M.centerOn(counties[i].id, 4, true);
            if (strokes() > 0) found = counties[i].id;
          }
          if (!found) s.date.season = (s.date.season + 1) % 4;
        }
        const out = { found:!!found, on:strokes() > 0 };
        O.setWeatherOn(false);
        out.off = [strokes(), O.stats.signs];
        // switched off, no canvas of the weather is kept, nor one prepared
        out.kept = O.canvases().map(function (row) { return row.name; }).filter(function (name) {
          return /wash|backdrop|strokes|weather/.test(name);
        });
        out.pending = O.pending();
        FB.ui.setMapMode('weather');
        O.finish();
        out.view = strokes() > 0;
        FB.ui.setMapMode('resources');
        out.resourcesOff = strokes();
        O.setWeatherOn(true);
        O.finish();
        out.resourcesOn = strokes() > 0;
        return out;
      });
      expect(result).toEqual({ found:true, on:true, off:[0, 0], kept:[], pending:false, view:true,
        resourcesOff:0, resourcesOn:true });
    });

  test('cracked ground stays on the drawn land at a coast, with and without map tiles, while rain falls past it',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, T = FB.mapTiles, weatherAt = FB.weatherAt, enabled = T.enabled;
        const el = document.createElement('canvas'), out = {};
        // the ink of the strokes alone, and how much of it lies over water
        function ink(zoom) {
          M.centerOn('ajaccio', zoom, true);
          M.render();
          const w = el.width = M.canvas.width, h = el.height = M.canvas.height, c = el.getContext('2d');
          O.under(c, M.viewX, M.viewY, M.zoom, false);
          const data = c.getImageData(0, 0, w, h).data, found = { ink:0, sea:0 };
          for (let i = 0; i < w * h; i++) {
            if (data[i * 4 + 3] < 40) continue;
            found.ink++;
            if (!M.countyAt(M.viewX + (i % w + 0.5) / M.zoom, M.viewY + (Math.floor(i / w) + 0.5) / M.zoom)) found.sea++;
          }
          return found;
        }
        try {
          ['drought', 'wet'].forEach(function (kind) {
            FB.weatherAt = function () { return kind; };
            O.reset();
            out[kind] = [];
            [true, false].forEach(function (tiles) {
              T.setEnabled(tiles);
              O.finish();
              [4 * M.dpr, 5.5 * M.dpr].forEach(function (zoom) { out[kind].push(ink(zoom)); });
            });
          });
        } finally {
          FB.weatherAt = weatherAt;
          O.reset();
          T.setEnabled(enabled);
        }
        return out;
      });
      expect(result.drought).toHaveLength(4);
      result.drought.forEach(function (row) {
        expect(row.ink).toBeGreaterThan(0);
        expect(row.sea).toBe(0);
      });
      result.wet.forEach(function (row) { expect(row.sea).toBeGreaterThan(0); });
    });

  test('the wash is laid into the map tiles or one copy of the world image, not into every frame',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, T = FB.mapTiles, s = FB.state, enabled = T.enabled;
        // a season with a wash somewhere
        const year = s.date.year, season = s.date.season;
        const kinds = FBDATA.mapOverlays.weather.kinds;
        function washedCounty() {
          return FB.world.provs.filter(function (pr) {
            const def = !pr.wasteland && kinds[FB.weatherAt(s, pr.id)];
            return def && def.wash && O.washTouches(pr.cx, pr.cy, 1, 1);
          })[0];
        }
        function hash() {
          const el = M.canvas, data = M.ctx.getImageData(0, 0, el.width, el.height).data;
          let h = 2166136261;
          for (let i = 0; i < data.length; i += 4) {
            h = Math.imul(h ^ (data[i] | data[i + 1] << 8 | data[i + 2] << 16), 16777619);
          }
          return h >>> 0;
        }
        function frame() { M.render(); FB.mapLabels.flush(); M.render(); return hash(); }
        function pan(read) {
          const was = read();
          for (let i = 0; i < 6; i++) { M.panBy(i % 2 ? -40 : 40, i % 2 ? -20 : 20); M.render(); }
          return read() - was;
        }
        const out = {};
        try {
          T.setEnabled(false);
          O.finish();
          let county = washedCounty();
          for (let i = 0; i < 12 && !county; i++) {
            s.date.season = (s.date.season + 1) % 4;
            if (!s.date.season) s.date.year++;
            O.finish();
            county = washedCounty();
          }
          out.found = !!county;
          if (!county) return out;
          M.centerOn(county.id, 4, true);
          const plainOn = frame();
          out.simplePans = pan(function () { return O.stats.backdrops; });
          out.copy = O.canvases().some(function (row) { return row.name === 'mapOverlays.backdrop'; });
          O.setWeatherOn(false);
          out.simpleChanged = frame() !== plainOn;
          out.copyFreed = !O.canvases().some(function (row) { return row.name === 'mapOverlays.backdrop'; });

          T.setEnabled(true);
          M.render();
          T.flush();
          const tilesOff = frame();
          O.setWeatherOn(true);
          O.finish();
          // the finished layers stay as they are: only the wash is laid
          const layers = T.stats.groundPaints + T.stats.realmPaints;
          out.relaid = T.flush() > 0;
          out.layersKept = T.stats.groundPaints + T.stats.realmPaints === layers;
          const tilesOn = frame();
          out.tilesChanged = tilesOn !== tilesOff;
          out.tilePans = pan(function () { return T.stats.groundPaints + T.stats.realmPaints; });
          out.again = T.flush();
          // tiles painted whole in this season look the same
          T.visibleKeys().forEach(function (key) { T.drop(key); });
          M.render();
          T.flush();
          out.sameWhole = frame() === tilesOn;
          const painted = T.stats.groundPaints + T.stats.realmPaints;
          O.setWeatherOn(false);
          T.flush();
          out.restored = frame() === tilesOff;
          out.layersKeptOff = T.stats.groundPaints + T.stats.realmPaints === painted;
          return out;
        } finally {
          s.date.year = year; s.date.season = season;
          T.setEnabled(enabled);
          O.setWeatherOn(true);
        }
      });
      expect(result).toEqual({ found:true, simplePans:0, copy:true, simpleChanged:true, copyFreed:true,
        relaid:true, layersKept:true, tilesChanged:true, tilePans:0, again:0, sameWhole:true, restored:true,
        layersKeptOff:true });
    });

  test('switching to the tiled map while the plain picture is painted in steps leaves nothing unfinished',
    async function ({ page }) {
      const left = await page.evaluate(async function () {
        const M = FB.map, O = FB.mapOverlays, T = FB.mapTiles, enabled = T.enabled, out = [];
        function wait() { return new Promise(function (resolve) { setTimeout(resolve, 0); }); }
        try {
          for (let turns = 1; turns < 6; turns++) {
            T.setEnabled(false);
            M.centerOn('ravenna', 4, true);
            O.finish();
            M.forgetPainted();
            M.buildBase(); // the whole world image again, so its copy is painted again
            M.inFrame = true;
            try { M.render(); } finally { M.inFrame = false; }
            const begun = O.pending();
            for (let i = 0; i < turns; i++) await wait();
            T.setEnabled(true);
            for (let i = 0; i < 100 && O.pending(); i++) await wait();
            out.push([begun, O.pending()]);
          }
          return out;
        } finally { T.setEnabled(enabled); }
      });
      expect(left).toEqual([1, 2, 3, 4, 5].map(function () { return [true, false]; }));
    });

  test('the open Map filters panel owns the letter grid and gives it back to Deeds when closed',
    async function ({ page }) {
      await page.locator('[data-tab="actions"]').click();
      const before = await page.evaluate(function () {
        window.e2eDeedKeys = [];
        window.e2eDeedShortcut = FB.ui.runDeedItemShortcut;
        // only the letter grid: the panel's own key must still reach it
        FB.ui.runDeedItemShortcut = function (key) {
          if ('qweasdzxc'.indexOf(key) < 0) return false;
          window.e2eDeedKeys.push(key);
          return true;
        };
        return { state:JSON.stringify(FB.state), rng:FB.getRngState() };
      });
      const panel = page.locator('#map-filter-controls');
      try {
        await page.locator('#btn-mapmode').focus();
        await page.keyboard.press('r');
        await expect(panel).toBeVisible();
        await expect(panel.locator('[data-map-mode="resources"]')).toHaveAttribute('aria-keyshortcuts', 'X');
        await expect(panel.locator('[data-map-layer="weather"]')).toHaveAttribute('aria-keyshortcuts', 'Shift+W');
        await page.keyboard.press('z');
        await expect(panel.locator('[data-map-mode="weather"]')).toHaveAttribute('aria-pressed', 'true');
        await page.keyboard.press('x');
        await expect(panel.locator('[data-map-mode="resources"]')).toHaveAttribute('aria-pressed', 'true');
        await page.keyboard.press('Shift+W');
        await expect(panel.locator('[data-map-layer="weather"]')).toHaveAttribute('aria-pressed', 'false');
        expect(await page.evaluate(function () { return FB.game.uiPrefs.weatherOverlay; })).toBe(false);
        // at peace the War view is unavailable: its letter does nothing, and reaches no deed
        await page.keyboard.press('d');
        await expect(panel.locator('[data-map-mode="resources"]')).toHaveAttribute('aria-pressed', 'true');
        expect(await page.evaluate(function () { return window.e2eDeedKeys; })).toEqual([]);
        await page.keyboard.press('c');
        await expect(panel).toBeHidden();
        await expect(page.locator('#market-lens-controls')).toBeVisible();
        await page.locator('#btn-mapmode').focus();
        await page.keyboard.press('x');
        expect(await page.evaluate(function () { return window.e2eDeedKeys; })).toEqual(['x']);
        expect(await page.evaluate(function () {
          return { state:JSON.stringify(FB.state), rng:FB.getRngState() };
        })).toEqual(before);
      } finally {
        await page.evaluate(function () {
          FB.ui.runDeedItemShortcut = window.e2eDeedShortcut;
          delete window.e2eDeedShortcut;
          delete window.e2eDeedKeys;
        });
      }
    });

  test('the Weather key names the season and every kind, folds on a phone and returns to realms',
    async function ({ page }) {
      await page.evaluate(function () { FB.ui.setMapMode('weather'); });
      const key = page.locator('#map-key'), kinds = await page.evaluate(function () {
        return Object.keys(FBDATA.weatherKinds).length;
      });
      await expect(key).toBeVisible();
      await expect(key.locator('li')).toHaveCount(kinds);
      await expect(key.locator('.map-key-name').first()).toBeVisible();
      await page.setViewportSize({ width:390, height:844 });
      const fold = page.locator('#map-key-fold');
      await expect(fold).toHaveAttribute('aria-expanded', 'false');
      await expect(key.locator('.map-key-name').first()).toBeHidden();
      const box = await fold.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      await fold.focus();
      await page.keyboard.press('Enter');
      await expect(fold).toHaveAttribute('aria-expanded', 'true');
      await expect(fold).toBeFocused();
      await expect(key.locator('.map-key-name').first()).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(fold).toHaveAttribute('aria-expanded', 'false');
      await page.setViewportSize({ width:1280, height:800 });
      await page.locator('#map-key-close').click();
      await expect(key).toBeHidden();
      await expect(page.locator('#btn-mapmode')).toBeFocused();
      await expect(page.locator('#btn-mapmode')).toHaveAttribute('title', 'Map filters: Realm (R)');
    });

  test('motion is off by default and never runs when the system asks for reduced motion',
    async function ({ page }) {
      expect(await page.evaluate(function () { return FB.mapOverlays.motionRuns(); })).toBe(false);
      await page.emulateMedia({ reducedMotion:'reduce' });
      try {
        expect(await page.evaluate(function () {
          FB.mapOverlays.setMotion(true);
          FB.map.render();
          const runs = FB.mapOverlays.motionRuns();
          FB.mapOverlays.setMotion(false);
          return { runs:runs, stored:JSON.stringify(FB.game.uiPrefs).toLowerCase().indexOf('motion') >= 0 };
        })).toEqual({ runs:false, stored:false });
      } finally { await page.emulateMedia({ reducedMotion:null }); }
    });

  test('a world without weather offers neither the view nor the layer, and a faulty look table is named',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const O = FB.mapOverlays, weatherAt = FB.weatherAt, panel = document.getElementById('map-filter-controls');
        const out = { shipped:O.catalogFaults() };
        function faults(change) {
          const table = JSON.parse(JSON.stringify(FBDATA.mapOverlays));
          change(table);
          return O.catalogFaults(table).length;
        }
        out.faults = [
          faults(function (t) { t.weather.kinds.hail = {}; }),
          faults(function (t) { t.weather.kinds.wet.wash = 'blue'; }),
          faults(function (t) { t.weather.kinds.wet.land = 2; }),
          faults(function (t) { t.weather.kinds.wet.strokes = 'confetti'; }),
          faults(function (t) { t.resources.strength = [1]; }),
          faults(function (t) { t.resources.rarity.push('mithril'); })
        ];
        FB.weatherAt = function () { return null; };
        O.reset();
        try {
          FB.ui.setMapFilterOverlay(true);
          out.view = panel.querySelector('[data-map-mode="weather"]').disabled;
          out.layer = panel.querySelector('[data-map-layer="weather"]').disabled;
          out.refused = FB.ui.setMapMode('weather');
          FB.map.render();
          out.drawn = [O.stats.strokes, O.stats.signs];
        } finally {
          FB.weatherAt = weatherAt;
          O.reset();
          FB.ui.setMapFilterOverlay(false);
        }
        return out;
      });
      expect(result).toEqual({ shipped:[], faults:[1, 1, 1, 1, 1, 1], view:true, layer:true, refused:false,
        drawn:[0, 0] });
    });
});
