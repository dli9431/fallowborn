'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_overlays.js', 'js/map_icons.js', 'js/mapview.js', 'js/map_labels.js', 'js/map_tiles.js',
  'js/county_resources.js', 'js/ui_panels.js', 'data/map_overlays.js', 'data/county_resources.js', 'css/style.css'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { describeSharedPage, isSharedPage, activateBookmark } = require('../support/shared-page');

/* County resources on the map (js/map_overlays.js): the Resources view colors
   each county by its strongest resource and marks it with icons, the other
   views show icons only at close zoom, and an icon gives way to hosts, the
   home flag and settlements while names step aside for it. The cases share
   one page booted with the 867 world; each begins its own campaign. */
const sharedBoot = { boot:async function (page, testInfo) {
  await openGame(page, testInfo);
  await activateBookmark(page, '867');
} };
const ZOOMS = { far:null, middle:4, close:14 };

test.beforeEach(async function ({ page }, testInfo) {
  if (!isSharedPage(page)) await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.ui.setMapMode('realm');
    FB.ui.setMapFilterOverlay(false);
    FB.mapOverlays.setWeatherOn(true);
  });
});

/* Runs in the page: draw the view at a zoom and report what the icons touch. */
function inspectIcons(input) {
  const M = FB.map, O = FB.mapOverlays, s = FB.state;
  if (input.zoom === null) M.fitView(); else M.centerOn(input.center || s.player.provinceId, input.zoom, true);
  O.finish();
  M.render(); FB.mapLabels.flush(); M.render();
  const icons = O.iconBoxes(), z = M.zoom, dpr = M.dpr, touching = [];
  function hit(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  const keep = [];
  for (let i = 0; i < M._rectCount; i++) keep.push(['settlement', M._labelRects[i].slice(0, 4)]);
  FB.mapLabels.drawn.forEach(function (label) {
    label.boxes.forEach(function (box) { keep.push(['name ' + label.text, box]); });
  });
  (s.armies || []).forEach(function (army) {
    const at = FB.armyWorldPos(s, army), u = Math.max(15, 14 + Math.min(8, z * 1.25)) * dpr;
    const x = (at[0] - M.viewX) * z, y = (at[1] - M.viewY) * z;
    keep.push(['host ' + army.id, [x - 0.78 * u, y - 1.1 * u, x + 1.08 * u, y + 0.66 * u]]);
  });
  icons.forEach(function (icon, i) {
    keep.forEach(function (item) { if (hit(icon, item[1])) touching.push(icon.row.pr.id + ' / ' + item[0]); });
    for (let n = i + 1; n < icons.length; n++) {
      if (hit(icon, icons[n])) touching.push(icon.row.pr.id + ' / ' + icons[n].row.pr.id);
    }
  });
  // at close zoom an icon stands in its own county
  const outside = z < 12 ? [] : icons.filter(function (icon) {
    const w = FB.world, x = Math.round(icon.row.x / z + M.viewX), y = Math.round(icon.row.y / z + M.viewY);
    return w.grid[y * w.W + x] !== icon.row.pr.idx + 1;
  }).map(function (icon) { return icon.row.pr.id; });
  return { icons:icons.length, drawn:O.stats.icons, touching:touching, outside:outside,
    counties:icons.map(function (icon) { return icon.row.pr.id; }) };
}

describeSharedPage('county resources on the map', sharedBoot, function () {
  test('the Resources view colors each county by its strongest resource and its level',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, s = FB.state, look = FBDATA.mapOverlays.resources;
        const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
        FB.ui.setMapMode('resources');
        const layers = M.countyLayers(M.ownerHolderKeys()[0], FB.mapLook.current()), wrong = [];
        let counted = 0;
        FB.world.provs.forEach(function (pr, i) {
          if (pr.wasteland) { if (layers.weights[i] !== 0) wrong.push(pr.id); return; }
          const list = FB.countyResourcesAt(s, pr.id);
          let best = null;
          list.forEach(function (row) {
            if (!best || row.level > best.level || (row.level === best.level &&
                look.rarity.indexOf(row.id) < look.rarity.indexOf(best.id))) best = row;
          });
          const color = best ? FB.countyResourceKind(best.id).tint : look.none;
          const weight = best ? look.strength[best.level - 1] : look.noneStrength;
          counted++;
          if (layers.weights[i] !== weight || String(layers.realms[i]) !== String(FB.hexToRgb(color))) wrong.push(pr.id);
        });
        return { counted:counted, wrong:wrong,
          pure:JSON.stringify(s) === before && FB.getRngState() === rng && FB.getUidCounter() === uid };
      });
      expect(result.counted).toBeGreaterThan(100);
      expect(result.wrong).toEqual([]);
      expect(result.pure).toBe(true);
    });

  test('a county whose development changes its resources is colored and marked again',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const s = FB.state, O = FB.mapOverlays;
        FB.ui.setMapMode('resources');
        O.frame();
        const before = O.stats.recolors;
        O.frame();
        const same = O.stats.recolors - before;
        const pr = FB.world.provs.find(function (p) {
          if (p.wasteland) return false;
          const now = s.dev[p.id], was = JSON.stringify(FB.countyResourcesAt(s, p.id));
          s.dev[p.id] = 10;
          const changed = JSON.stringify(FB.countyResourcesAt(s, p.id)) !== was;
          s.dev[p.id] = now;
          return changed;
        });
        if (!pr) return { found:false };
        s.dev[pr.id] = 10;
        // looked at once a day
        s.date.day++;
        O.frame();
        return { found:true, same:same, changed:O.stats.recolors - before };
      });
      expect(result).toEqual({ found:true, same:0, changed:1 });
    });

  test('icons keep clear of names, settlements and each other, and stay put when the view returns',
    async function ({ page }) {
      await page.evaluate(function () { FB.ui.setMapMode('resources'); });
      for (const name of Object.keys(ZOOMS)) {
        const result = await page.evaluate(inspectIcons, { zoom:ZOOMS[name] });
        expect(result.icons, name).toBeGreaterThan(0);
        expect(result.touching, name).toEqual([]);
        expect(result.outside, name).toEqual([]);
        const again = await page.evaluate(function () {
          const M = FB.map;
          M.panBy(160, 90); M.render();
          M.panBy(-160, -90); M.render(); M.render();
          return FB.mapOverlays.iconBoxes().map(function (icon) { return icon.row.pr.id; });
        });
        expect(again, name).toEqual(result.counties);
      }
      // zoomed out, neighbors with the same resource share one icon
      const counts = await page.evaluate(function () {
        FB.map.fitView(); FB.map.render();
        return { icons:FB.mapOverlays.iconBoxes().length, counties:FB.world.provs.filter(function (pr) {
          return !pr.wasteland && FB.countyResourcesAt(FB.state, pr.id).length;
        }).length };
      });
      expect(counts.icons).toBeLessThan(counts.counties / 2);
    });

  test('a frame tries a limited number of icon places, and the search ends once the view rests',
    async function ({ page }) {
      const result = await page.evaluate(async function (zoom) {
        const M = FB.map, O = FB.mapOverlays, out = { most:0, moving:0 };
        function nextFrame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
        FB.ui.setMapMode('resources');
        M.centerOn(FB.state.player.provinceId, zoom, true);
        O.finish();
        async function frame() {
          const before = O.stats.tries;
          await nextFrame();
          const tries = O.stats.tries - before;
          out.most = Math.max(out.most, tries);
          return tries;
        }
        for (let i = 0; i < 12; i++) {
          M.panBy(120, 40);
          out.moving = Math.max(out.moving, await frame());
        }
        // it goes on a moment after the last movement: wait longer than that
        let still = 0, frames = 0;
        while (still < 20 && frames++ < 160) still = await frame() ? 0 : still + 1;
        out.ended = still === 20;
        // a direct render of the same view finds nothing more to search
        const before = O.stats.tries, shown = O.iconBoxes().length;
        M.render();
        out.again = O.stats.tries - before;
        out.same = O.iconBoxes().length === shown;
        out.icons = shown > 0;
        return out;
      }, ZOOMS.close);
      // one render, or two when a frame was already on its way
      expect(result.moving).toBeGreaterThan(0);
      expect(result.moving).toBeLessThanOrEqual(200);
      expect(result.most).toBeLessThanOrEqual(3000);
      expect([result.ended, result.again, result.same, result.icons]).toEqual([true, 0, true, true]);
    });

  test('an unfinished search asks for no frame while the view moves, and tries no place while it zooms',
    async function ({ page }) {
      const rows = await page.evaluate(function (zoom) {
        const M = FB.map, O = FB.mapOverlays, request = M.request, rows = [];
        FB.ui.setMapMode('resources');
        M.centerOn(FB.state.player.provinceId, zoom, true);
        O.finish();
        M.request = function () { asked++; };
        let asked = 0;
        function frame(name) {
          const before = O.stats.tries;
          asked = 0;
          M.inFrame = true;
          try { M.render(); } finally { M.inFrame = false; }
          rows.push([name, M.viewMoved, O.stats.tries > before, asked > 0]);
        }
        try {
          // far enough for counties without a place yet
          M.viewX += M.canvas.width * 2 / M.zoom;
          frame('pan');
          M.zoom *= 1.2;
          frame('zoom');
          frame('rest');
        } finally { M.request = request; M.request(); }
        return rows;
      }, ZOOMS.close);
      expect(rows.map(function (row) { return row.slice(0, 3); }))
        .toEqual([['pan', true, true], ['zoom', true, false], ['rest', false, true]]);
      expect(rows[0][3], 'a frame asked for by a pan').toBe(false);
      expect(rows[1][3], 'a frame asked for by a zoom').toBe(false);
    });

  test('the other views show icons only at close zoom',
    async function ({ page }) {
      const far = await page.evaluate(inspectIcons, { zoom:ZOOMS.far });
      const middle = await page.evaluate(inspectIcons, { zoom:ZOOMS.middle });
      const close = await page.evaluate(inspectIcons, { zoom:ZOOMS.close });
      expect([far.icons, far.drawn, middle.icons, middle.drawn]).toEqual([0, 0, 0, 0]);
      expect(close.icons).toBeGreaterThan(0);
      expect(close.touching).toEqual([]);
      expect(close.outside).toEqual([]);
    });

  test('icons give way to a crowd of hosts',
    async function ({ page }) {
      const center = await page.evaluate(function () {
        const s = FB.state, home = s.player.provinceId;
        FB.ui.setMapMode('resources');
        const realms = Object.keys(s.realms).sort().filter(function (id) {
          return id !== 'player' && s.realms[id].alive;
        });
        s.armies = [home].concat(Object.keys(FB.world.adj[home]).sort()).filter(function (id) {
          return FB.world.byId[id] && !FB.world.byId[id].wasteland;
        }).map(function (id, i) {
          return { id:'e2e-host-' + i, realm:realms[i % 3], at:id, from:id, men:400, size:400, units:{ levy:400 },
            path:[], moveLeft:0, supply:100 };
        });
        return home;
      });
      for (const name of ['middle', 'close']) {
        const result = await page.evaluate(inspectIcons, { zoom:ZOOMS[name], center:center });
        expect(result.icons, name).toBeGreaterThan(0);
        expect(result.touching, name).toEqual([]);
      }
    });

  test('the Resources key names every resource and level and fits a phone',
    async function ({ page }) {
      await page.evaluate(function () { FB.ui.setMapMode('resources'); });
      const key = page.locator('#map-key');
      const names = await page.evaluate(function () {
        return FB.countyResourceIds().map(function (id) { return FB.countyResourceName(FB.state, id); });
      });
      await expect(key.locator('.map-key-name')).toHaveText(names);
      await expect(key.locator('.map-key-foot')).toContainText('none');
      await expect(key.locator('.map-key-foot')).toContainText('rich');
      // a picture beside every color: the key does not rest on color alone
      await expect(key.locator('.map-key-swatch canvas')).toHaveCount(names.length);
      await page.setViewportSize({ width:390, height:844 });
      const fold = page.locator('#map-key-fold');
      await fold.click();
      await expect(fold).toHaveAttribute('aria-expanded', 'true');
      const fits = await page.evaluate(function () {
        const key = document.getElementById('map-key').getBoundingClientRect();
        const wrap = document.getElementById('mapwrap').getBoundingClientRect();
        return key.left >= wrap.left && key.right <= wrap.right && key.top >= wrap.top && key.bottom <= wrap.bottom;
      });
      expect(fits).toBe(true);
      await fold.click();
      await expect(fold).toHaveAttribute('aria-expanded', 'false');
    });

  test('the overlay canvases stay few and small and count toward the map cap',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, home = FB.state.player.provinceId;
        FB.ui.setMapMode('resources');
        O.finish();
        for (let zoom = 1.5; zoom < 16; zoom *= 1.15) { M.centerOn(home, zoom, true); M.render(); }
        M.fitView(); M.render();
        const rows = O.canvases(), listed = rows.reduce(function (total, row) {
          return total + row.canvas.width * row.canvas.height * 4;
        }, 0);
        const icons = rows.filter(function (row) { return /^mapIcons\.(resource|weather)\./.test(row.name); }).length;
        const signs = rows.filter(function (row) { return row.name === 'mapOverlays.sign'; });
        const loops = rows.filter(function (row) { return /^mapIcons\.loop\./.test(row.name); }).length;
        const out = { listed:listed, bytes:O.bytes(), icons:icons, loops:loops,
          others:rows.length - icons - loops - signs.length,
          large:signs.filter(function (row) { return row.canvas.width > 64 * M.dpr; }).length };
        O.reset();
        out.reset = O.bytes();
        O.finish(); M.render();
        out.again = O.bytes() > 0;
        out.within = !FB.mapTiles.active() || FB.mapTiles.retainedBytes() <= FB.mapTiles.capBytes();
        return out;
      });
      expect(result.bytes).toBe(result.listed);
      expect(result.bytes).toBeGreaterThan(0);
      expect(result.bytes).toBeLessThan(2500000);
      expect(result.icons, 'icon sheets, one for each size drawn lately').toBeLessThanOrEqual(8);
      expect(result.loops, 'loops of the weather signs').toBeLessThanOrEqual(12);
      // the level marks and the two of the wash
      expect(result.others, 'other canvases').toBeLessThanOrEqual(3);
      expect(result.large, 'each weather sign is a small canvas').toBe(0);
      expect(result.reset).toBe(0);
      expect(result.again).toBe(true);
      expect(result.within).toBe(true);
    });
});
