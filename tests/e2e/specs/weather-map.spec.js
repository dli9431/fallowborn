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
   step of the days and never by a moving view, the Weather view colors counties by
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
    FB.mapOverlays.finish();
  });
});

describeSharedPage('weather on the map', sharedBoot, function () {
  test('the weather is prepared once for the day and the next step, never by a moving view or a fast-forward',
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
        beforeSlices:0, newSeason:[2, false], pure:true });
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

  test('the switch hides and shows the signs of the day over any view, and the Weather view always shows the season',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, dayAt = FB.dayWeatherKindAt, weatherAt = FB.weatherAt, out = {};
        // the pictures on the map
        function signs() {
          M.render();
          const ids = {};
          O.signList().forEach(function (sign) { ids[sign.id] = true; });
          return Object.keys(ids).join();
        }
        FB.dayWeatherKindAt = function () { return 'rain'; };
        FB.weatherAt = function () { return 'storms'; };
        try {
          O.reset();
          O.finish();
          M.centerOn(FB.state.player.provinceId, 1.5 * M.dpr, true);
          out.on = signs();
          out.shown = O.stats.signs > 0;
          O.setWeatherOn(false);
          out.off = [signs(), O.stats.signs, document.querySelectorAll('#map-weather, #map-weather-signs').length];
          // switched off, no canvas of the weather is kept, nor one prepared
          out.kept = O.canvases().map(function (row) { return row.name; }).filter(function (name) {
            return /wash|sign|weather/.test(name);
          });
          out.pending = O.pending();
          FB.ui.setMapMode('weather');
          O.finish();
          out.view = signs();
          out.viewWash = document.querySelectorAll('#map-weather').length;
          FB.ui.setMapMode('resources');
          out.resourcesOff = signs();
          O.setWeatherOn(true);
          O.finish();
          out.resourcesOn = signs();
        } finally {
          FB.dayWeatherKindAt = dayAt; FB.weatherAt = weatherAt;
          O.reset();
        }
        return out;
      });
      expect(result).toEqual({ on:'wet', shown:true, off:['', 0, 0], kept:[], pending:false, view:'storms', viewWash:0,
        resourcesOff:'', resourcesOn:'wet' });
    });

  test('a sign keeps its place and its picture through days that do not change its weather',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, s = FB.state, dayAt = FB.dayWeatherKindAt, liesAt = FB.snowLiesAt;
        const day = s.date.day, home = FB.world.byId[s.player.provinceId], out = { days:[] };
        // rain that stays west of the home county, and weather that changes with every step east of it
        FB.dayWeatherKindAt = function (state, id, step) {
          return FB.world.byId[id].cx < home.cx ? 'rain' : step % 2 ? 'storm' : 'snow';
        };
        FB.snowLiesAt = function () { return null; };
        function standing(id) { return O.signList().filter(function (sign) { return sign.id === id; }); }
        try {
          s.date.day = 1;
          O.reset();
          O.finish();
          M.centerOn(home.id, 1.5 * M.dpr, true);
          M.render();
          const rain = standing('wet'), canvases = Array.from(document.querySelectorAll('#map-weather-signs canvas'));
          out.found = rain.length > 0;
          let before = FB.dayWeatherStep(s.date);
          for (let step = 1; step <= 4; step++) {
            s.date.day = Math.ceil(step * 90 / FBDATA.dayWeather.steps) + 1;
            O.day();
            O.finish();
            const now = standing('wet'), due = FB.dayWeatherStep(s.date), odd = due % 2;
            out.days.push([due - before, rain.every(function (sign) {
              return now.some(function (other) { return other.x === sign.x && other.y === sign.y; });
            }), standing(odd ? 'storms' : 'snow').length > 0, standing(odd ? 'snow' : 'storms').length]);
            before = due;
          }
          const left = Array.from(document.querySelectorAll('#map-weather-signs canvas'));
          out.sameCanvases = canvases.filter(function (el) { return left.indexOf(el) >= 0; }).length >= rain.length;
          // and through a pan
          M.panBy(20, 10);
          M.render();
          out.panned = rain.filter(function (sign) {
            return standing('wet').some(function (other) { return other.x === sign.x && other.y === sign.y; });
          }).length > 0;
        } finally {
          s.date.day = day;
          FB.dayWeatherKindAt = dayAt; FB.snowLiesAt = liesAt;
          O.reset();
        }
        return out;
      });
      expect(result.found).toBe(true);
      expect(result.days).toEqual([1, 2, 3, 4].map(function () { return [1, true, true, 0]; }));
      expect(result.sameCanvases).toBe(true);
      expect(result.panned).toBe(true);
    });

  test('signs keep clear of names, hosts, the home flag, the map buttons, panels and each other',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, s = FB.state, dayAt = FB.dayWeatherKindAt, armies = s.armies;
        const home = FB.world.byId[s.player.provinceId], out = [];
        function meet(a, b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }
        FB.dayWeatherKindAt = function () { return 'rain'; };
        try {
          O.reset();
          O.finish();
          FB.ui.setMapFilterOverlay(true);
          [1.5, 4, 14].forEach(function (zoom) {
            M.centerOn(home.id, zoom * M.dpr, true);
            M.render(); FB.mapLabels.flush(); M.render();
            const base = M.canvas.getBoundingClientRect(), r = M.canvas.width / base.width, taken = [];
            Array.from(M.canvas.parentNode.children).forEach(function (el) {
              const b = el.getBoundingClientRect();
              if (el === M.canvas || el.id === 'toasts' || !b.width || b.width * b.height > base.width * base.height * 0.6) return;
              taken.push([(b.left - base.left) * r, (b.top - base.top) * r, (b.right - base.left) * r, (b.bottom - base.top) * r]);
            });
            const at = M.markPoint(home.cx, home.cy);
            taken.push(M.homeFlagBox((at[0] - M.viewX) * M.zoom, (at[1] - M.viewY) * M.zoom, M.dpr));
            (armies || []).forEach(function (a) {
              const pos = FB.armyWorldPos(s, a);
              if (!pos) return;
              const p = M.markPoint(pos[0], pos[1]), x = (p[0] - M.viewX) * M.zoom, y = (p[1] - M.viewY) * M.zoom;
              taken.push([x - 8 * M.dpr, y - 8 * M.dpr, x + 8 * M.dpr, y + 8 * M.dpr]);
            });
            const signs = O.signList();
            out.push({ zoom:zoom, some:signs.length > 0,
              names:signs.filter(function (q) { return !FB.mapLabels.free(q.box[0], q.box[1], q.box[2], q.box[3]); }).length,
              marks:signs.filter(function (q) { return taken.some(function (b) { return meet(q.box, b); }); }).length,
              others:signs.filter(function (q) {
                return signs.some(function (other) { return other !== q && meet(q.box, other.box); });
              }).length });
          });
        } finally {
          FB.dayWeatherKindAt = dayAt;
          FB.ui.setMapFilterOverlay(false);
          O.reset();
        }
        return out;
      });
      expect(result.map(function (row) { return [row.zoom, row.names, row.marks, row.others]; }))
        .toEqual([[1.5, 0, 0, 0], [4, 0, 0, 0], [14, 0, 0, 0]]);
      expect(result[0].some, 'far out there is room for a sign').toBe(true);
    });

  test('a moving view looks for no other place for a sign, and one that waited stands once the view rests',
    async function ({ page }) {
      const result = await page.evaluate(async function () {
        const M = FB.map, O = FB.mapOverlays, dayAt = FB.dayWeatherKindAt, liesAt = FB.snowLiesAt;
        const free = FB.mapLabels.free, request = M.request, out = {};
        let asked = 0;
        FB.dayWeatherKindAt = function () { return 'rain'; };
        FB.snowLiesAt = function () { return null; };
        function frame(name) {
          asked = 0;
          M.inFrame = true;
          try { M.render(); } finally { M.inFrame = false; }
          out[name] = { moved:M.viewMoved, asked:asked, signs:O.signList().length };
        }
        try {
          O.reset();
          O.finish();
          M.centerOn(FB.state.player.provinceId, 4 * M.dpr, true);
          M.render();
          out.room = O.signList().length > 0;
          for (let i = 0; i < 200 && M._raf; i++) {
            await new Promise(function (resolve) { requestAnimationFrame(resolve); });
          }
          // no more frames than the ones below, in a view without room for any sign
          M.request = function () {};
          FB.mapLabels.free = function () { asked++; return false; };
          frame('full');
          M.viewX += 10 / M.zoom;
          frame('pan');
          M.zoom *= 1.05;
          frame('zoom');
          FB.mapLabels.free = free;
          const frames = M.frameCount;
          for (let i = 0; i < 50 && !O.signList().length; i++) {
            await new Promise(function (resolve) { setTimeout(resolve, 50); });
          }
          out.after = O.signList().length > 0;
          out.frames = M.frameCount - frames;
        } finally {
          FB.mapLabels.free = free; M.request = request;
          FB.dayWeatherKindAt = dayAt; FB.snowLiesAt = liesAt;
          O.reset();
          M.request();
        }
        return out;
      });
      expect(result.room).toBe(true);
      expect([result.full.moved, result.pan.moved, result.zoom.moved]).toEqual([false, true, true]);
      expect([result.full.signs, result.pan.signs, result.zoom.signs]).toEqual([0, 0, 0]);
      expect(result.pan.asked).toBeGreaterThan(0);
      expect(result.full.asked).toBeGreaterThan(result.pan.asked * 5);
      expect(result.zoom.asked).toBe(0);
      expect([result.after, result.frames]).toEqual([true, 0]);
    });

  test('a frame changes no element of the weather before everything on the map is drawn',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, dayAt = FB.dayWeatherKindAt, liesAt = FB.snowLiesAt;
        const names = FB.mapLabels.draw, hosts = FB.renderArmies, seen = [];
        // where the wash and the signs stand, and how many signs there are
        function places() {
          const signs = document.querySelector('#map-weather-signs > div');
          return [document.querySelector('#map-weather canvas').style.transform, signs.style.transform,
            signs.children.length].join('|');
        }
        FB.dayWeatherKindAt = function () { return 'rain'; };
        FB.snowLiesAt = function () { return null; };
        try {
          O.reset();
          O.finish();
          M.centerOn(FB.state.player.provinceId, 1.5 * M.dpr, true);
          M.render();
          const before = places(), signs = O.signList().length;
          FB.mapLabels.draw = function () { seen.push(places()); return names.apply(this, arguments); };
          FB.renderArmies = function () { seen.push(places()); return hosts.apply(this, arguments); };
          M.viewX += 60 / M.zoom;
          M.render();
          const after = places(), wash = [before, after].map(function (at) { return at.split('|')[0]; });
          return { signs:signs > 0, seen:seen.map(function (at) { return at === before; }),
            moved:[wash[0] !== wash[1], before.split('|')[1] !== after.split('|')[1]] };
        } finally {
          FB.mapLabels.draw = names; FB.renderArmies = hosts;
          FB.dayWeatherKindAt = dayAt; FB.snowLiesAt = liesAt;
          O.reset();
          M.request();
        }
      });
      expect(result).toEqual({ signs:true, seen:[true, true], moved:[true, true] });
    });

  test('the wash lies in a layer of its own that moves with the map and asks for no map draw',
    async function ({ page }) {
      const result = await page.evaluate(async function () {
        const M = FB.map, O = FB.mapOverlays, out = {};
        const canvas = document.querySelector('#map-weather canvas'), layer = canvas.parentNode;
        // the largest distance in CSS pixels between an edge of the wash and its place in the world
        function off() {
          const a = canvas.getBoundingClientRect(), b = M.canvas.getBoundingClientRect(), k = M.zoom / M.dpr;
          return Math.max(Math.abs(a.left - b.left + M.viewX * k), Math.abs(a.top - b.top + M.viewY * k),
            Math.abs(a.width - canvas.width * 4 * k), Math.abs(a.height - canvas.height * 4 * k));
        }
        function shown() { return getComputedStyle(layer).display !== 'none'; }
        function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
        const views = {
          centered:function () { M.centerOn('ravenna', 4, true); },
          panned:function () { M.panBy(-130, 70); },
          zoomed:function () { M.zoomIn(); },
          close:function () { M.centerOn('ravenna', 14, true); },
          whole:function () { M.fitView(); },
          resized:function () { M.canvas.style.width = '60%'; M.resize(); }
        };
        try {
          Object.keys(views).forEach(function (name) { views[name](); M.render(); out[name] = off() < 1; });
        } finally { M.canvas.style.width = ''; M.resize(); M.render(); }
        out.above = layer.previousElementSibling === M.canvas && getComputedStyle(layer).pointerEvents === 'none';
        out.shown = shown();
        FB.ui.setMapMode('weather'); M.render();
        out.weatherView = shown();
        FB.ui.setMapMode('realm'); O.finish(); M.render();
        out.back = shown();
        /* with everything finished, a layer that is up draws no frame of the map;
           a view that came to rest asks for its last frame within 200 ms */
        const t0 = performance.now();
        let drawn = M.frameCount, since = t0;
        while (performance.now() - since < 500 && performance.now() - t0 < 10000) {
          await frame();
          if (M.frameCount !== drawn || M._raf || O.pending() || !FB.mapTiles.idle() || M.groundPending()) {
            drawn = M.frameCount;
            since = performance.now();
          }
        }
        const frames = M.frameCount;
        for (let i = 0; i < 5; i++) await frame();
        out.frames = M.frameCount - frames;
        O.setWeatherOn(false);
        out.left = document.querySelectorAll('#map-weather').length;
        O.setWeatherOn(true);
        O.finish();
        out.again = document.querySelectorAll('#map-weather canvas').length;
        M.render();
        out.replaced = getComputedStyle(document.getElementById('map-weather')).display !== 'none' &&
          document.querySelector('#map-weather canvas').style.transform !== '';
        return out;
      });
      expect(result).toEqual({ centered:true, panned:true, zoomed:true, close:true, whole:true, resized:true,
        above:true, shown:true, weatherView:false, back:true, frames:0, left:0, again:2, replaced:true });
    });

  test('the wash follows the day: prepared a step ahead, faded by the browser, and never during a skip',
    async function ({ page }) {
      async function run() {
        return page.evaluate(function () {
          const M = FB.map, O = FB.mapOverlays, s = FB.state, stats = O.stats, out = {};
          const date = JSON.stringify(s.date), speed = FB.game.speedIdx, timing = FBDATA.dayWeather;
          const request = M.request;
          let requests = 0;
          function top() {
            return Array.from(document.querySelectorAll('#map-weather canvas')).filter(function (el) {
              return el.style.opacity === '1';
            });
          }
          function dayOf(step) { return Math.ceil(step * 90 / timing.steps) + 1; }
          M.request = function () { requests++; };
          try {
            FB.game.speedIdx = 0;
            s.date.day = 1;
            O.finish();
            M.render();
            requests = 0;
            const first = top(), paints = stats.paints, changes = stats.changes;
            // the next step was prepared ahead, so its day only swaps the canvases
            s.date.day = dayOf(1);
            O.day();
            const second = top();
            out.swapped = first.length === 1 && second.length === 1 && first[0] !== second[0];
            out.ahead = [stats.paints - paints, stats.changes - changes];
            out.fade = [/\bmap-weather-in\b/.test(second[0].style.animation),
              /\bmap-weather-out\b/.test(first[0].style.animation)];
            // two steps on at once: the old picture stays until the newest is ready
            s.date.day = dayOf(3);
            O.day();
            out.kept = top()[0] === second[0];
            O.finish();
            out.newest = [top()[0] !== second[0], /map-weather-in/.test(top()[0].style.animation)];
            out.requests = requests;
            // a skip prepares nothing until it ends
            const slices = stats.slices, shown = stats.changes;
            FB.game.fastForwarding = true;
            try { s.date.day = dayOf(8); O.day(); O.frame(); out.skip = [O.pending(), stats.changes - shown]; }
            finally { FB.game.fastForwarding = false; }
            out.skipSlices = stats.slices - slices;
            O.day();
            out.after = O.pending();
            O.finish();
            out.end = stats.changes - shown;
            return out;
          } finally {
            M.request = request;
            FB.game.speedIdx = speed;
            Object.assign(s.date, JSON.parse(date));
            O.finish();
          }
        });
      }
      const expected = { swapped:true, ahead:[0, 1], fade:[true, true], kept:true, newest:[true, false],
        requests:0, skip:[false, 0], skipSlices:0, after:true, end:1 };
      expect(await run()).toEqual(expected);
      await page.emulateMedia({ reducedMotion:'reduce' });
      try {
        expect(await run()).toEqual(Object.assign({}, expected, { fade:[false, false] }));
      } finally { await page.emulateMedia({ reducedMotion:null }); }
    });

  test('a drought shows its wash on clear days, fair clear days show none, and lying snow shows on a clear day',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const O = FB.mapOverlays, out = {};
        const kindAt = FB.weatherKindAt, dayAt = FB.dayWeatherKindAt, liesAt = FB.snowLiesAt;
        const pr = FB.world.provs.filter(function (row) { return !row.wasteland; })
          .sort(function (a, b) { return b.area - a.area || a.idx - b.idx; })[0];
        FB.map.select(null); // the wash at its full strength
        function color(season, day, lies) {
          FB.weatherKindAt = function () { return season; };
          FB.dayWeatherKindAt = function () { return day; };
          FB.snowLiesAt = function () { return lies; };
          O.reset();
          O.finish();
          const el = Array.from(document.querySelectorAll('#map-weather canvas')).filter(function (canvas) {
            return canvas.style.opacity === '1';
          })[0];
          const c = Array.from(el.getContext('2d').getImageData(Math.floor(pr.cx / 4), Math.floor(pr.cy / 4), 1, 1).data);
          return c[3] ? c : null;
        }
        // pixels keep the color only as well as their strength lets them
        function near(c, hex) {
          return !!c && FB.hexToRgb(hex).every(function (v, i) { return Math.abs(v - c[i]) < 8; });
        }
        const looks = FBDATA.mapOverlays.weather.kinds, days = FBDATA.dayWeatherKinds;
        try {
          out.drought = near(color('drought', 'clear', null), looks.drought.wash);
          out.droughtRain = near(color('drought', 'rain', null), days.rain.wash);
          out.fair = color('fair', 'clear', null);
          out.wetClear = color('wet', 'clear', null);
          out.lying = near(color('fair', 'clear', 'snow'), days.snow.wash);
          out.frost = near(color('fair', 'frost', 'snow'), days.snow.wash);
          out.storm = near(color('fair', 'storm', 'snow'), days.storm.wash);
        } finally {
          FB.weatherKindAt = kindAt; FB.dayWeatherKindAt = dayAt; FB.snowLiesAt = liesAt;
          O.reset();
          O.finish();
        }
        return out;
      });
      expect(result).toEqual({ drought:true, droughtRain:true, fair:null, wetClear:null, lying:true, frost:true,
        storm:true });
    });

  test('the wash is thinner over the realm of the selected county and thinnest over the county',
    async function ({ page }) {
      const result = await page.evaluate(async function () {
        const O = FB.mapOverlays, M = FB.map, dayAt = FB.dayWeatherKindAt, out = {};
        const land = FB.world.provs.filter(function (pr) { return !pr.wasteland; })
          .sort(function (a, b) { return b.area - a.area || a.idx - b.idx; });
        // the largest county of a realm that has another large one, and one outside
        const home = land.filter(function (pr) {
          return land.some(function (q) { return q !== pr && q.area > 400 && M.ownerOf(q.id) === M.ownerOf(pr.id); });
        })[0];
        const near = land.filter(function (q) { return q !== home && M.ownerOf(q.id) === M.ownerOf(home.id); })[0];
        const away = land.filter(function (q) { return M.ownerOf(q.id) !== M.ownerOf(home.id); })[0];
        function strengths() {
          const el = Array.from(document.querySelectorAll('#map-weather canvas')).filter(function (canvas) {
            return canvas.style.opacity === '1';
          })[0], c = el.getContext('2d');
          return [home, near, away].map(function (pr) {
            return c.getImageData(Math.floor(pr.cx / 4), Math.floor(pr.cy / 4), 1, 1).data[3];
          });
        }
        FB.dayWeatherKindAt = function () { return 'snow'; };
        try {
          M.select(null);
          O.reset();
          O.finish();
          const full = strengths(), changes = O.stats.changes, paints = O.stats.paints;
          M.select(home.id, M.ownerOf);
          M.render();
          // the wash follows in a task of its own
          await new Promise(function (done) { setTimeout(done, 50); });
          out.shares = strengths().map(function (a, i) { return Math.round(a / full[i] * 100) / 100; });
          // an enemy of the realm, shown in red, gets the realm's share
          M.select(home.id, M.ownerOf, null, function (pid) { return M.ownerOf(pid) === M.ownerOf(away.id); });
          M.render();
          await new Promise(function (done) { setTimeout(done, 50); });
          out.enemy = strengths()[2] / full[2];
          out.prepared = [O.stats.changes - changes, O.stats.paints - paints];
          M.select(null);
          O.finish();
          out.back = strengths().join() === full.join();
        } finally {
          FB.dayWeatherKindAt = dayAt;
          O.reset();
          O.finish();
        }
        out.kept = FBDATA.mapOverlays.weather.selected;
        return out;
      });
      expect(result.kept.county).toBeLessThan(result.kept.realm);
      expect(result.kept.realm).toBeLessThan(1);
      expect(Math.abs(result.shares[0] - result.kept.county), 'the county').toBeLessThan(0.05);
      expect(Math.abs(result.shares[1] - result.kept.realm), 'its realm').toBeLessThan(0.05);
      expect(result.shares[2], 'elsewhere').toBe(1);
      expect(Math.abs(result.enemy - result.kept.realm), 'an enemy').toBeLessThan(0.05);
      expect(result.prepared, 'nothing is prepared again').toEqual([0, 0]);
      expect(result.back).toBe(true);
    });

  test('a change of weather paints no tile and no world image',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const M = FB.map, O = FB.mapOverlays, T = FB.mapTiles, s = FB.state, enabled = T.enabled, over = O.over;
        // a season with a wash somewhere
        const year = s.date.year, season = s.date.season;
        const kinds = FBDATA.dayWeatherKinds;
        function washedCounty() {
          const canvas = Array.from(document.querySelectorAll('#map-weather canvas')).filter(function (el) {
            return el.style.opacity === '1';
          })[0], c = canvas.getContext('2d');
          return FB.world.provs.filter(function (pr) {
            const def = !pr.wasteland && kinds[FB.dayWeatherAt(s, pr.id)];
            return def && def.wash && c.getImageData(Math.floor(pr.cx / 4), Math.floor(pr.cy / 4), 1, 1).data[3] > 0;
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
        const out = {};
        O.over = function () {}; // the map without the signs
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
          M.centerOn(county.id, 1.5 * M.dpr, true);
          const plainOn = frame();
          O.setWeatherOn(false);
          out.simpleSame = frame() === plainOn;

          T.setEnabled(true);
          M.render();
          T.flush();
          const tilesOff = frame();
          const painted = T.stats.groundPaints + T.stats.realmPaints;
          O.setWeatherOn(true);
          O.finish();
          out.toPaint = T.flush();
          out.tilesSame = frame() === tilesOff;
          s.date.season = (s.date.season + 1) % 4;
          O.finish();
          out.nextSeason = T.flush();
          out.painted = T.stats.groundPaints + T.stats.realmPaints - painted;
          return out;
        } finally {
          O.over = over;
          s.date.year = year; s.date.season = season;
          T.setEnabled(enabled);
          O.setWeatherOn(true);
        }
      });
      expect(result).toEqual({ found:true, simpleSame:true, toPaint:0, tilesSame:true, nextSeason:0, painted:0 });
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
        // the overlay shows the day, the view the season
        await expect(panel.locator('[data-map-layer="weather"] [data-map-filter-status]')).toHaveText('On: today’s weather');
        await expect(panel.locator('[data-map-mode="weather"] [data-map-filter-status]')).toHaveText('This season');
        await page.keyboard.press('Shift+W');
        await expect(panel.locator('[data-map-layer="weather"]')).toHaveAttribute('aria-pressed', 'false');
        await expect(panel.locator('[data-map-layer="weather"] [data-map-filter-status]')).toHaveText('Off');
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
        return { seasons:Object.keys(FBDATA.weatherKinds).length,
          days:Object.keys(FBDATA.dayWeatherKinds).map(function (id) { return FB.dayWeatherKindName(FB.state, id); }) };
      });
      await expect(key).toBeVisible();
      await expect(key.locator('ul:not(.map-key-days) li')).toHaveCount(kinds.seasons);
      await expect(key.locator('.map-key-days .map-key-name')).toHaveText(kinds.days);
      await expect(key.locator('.map-key-days canvas')).toHaveCount(kinds.days.length);
      await expect(key.locator('.map-key-name').first()).toBeVisible();
      await page.setViewportSize({ width:390, height:844 });
      const fold = page.locator('#map-key-fold');
      await expect(fold).toHaveAttribute('aria-expanded', 'false');
      await expect(key.locator('.map-key-name').first()).toBeHidden();
      await expect(key.locator('.map-key-days')).toBeHidden();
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

  test('signs move without a draw of the map, in Simple and on a phone too, and hold still when turned off, on a hidden page, in a skip and with reduced motion',
    async function ({ page }) {
      // rain everywhere, seen from far enough out for several signs, with map tiles on
      await page.evaluate(async function () {
        const M = FB.map, O = FB.mapOverlays;
        window.e2eMoving = { tiles:FB.mapTiles.enabled, dayAt:FB.dayWeatherKindAt };
        FB.dayWeatherKindAt = function () { return 'rain'; };
        FB.mapTiles.setEnabled(true);
        O.reset();
        O.finish();
        M.centerOn(FB.state.player.provinceId, 1.5 * M.dpr, true);
        M.render();
        for (let i = 0; i < 300 && (M._raf || O.pending() || !FB.mapTiles.idle() || M.groundPending()); i++) {
          await new Promise(function (resolve) { requestAnimationFrame(resolve); });
        }
      });
      // how many pictures were copied in a while, and whether the timer runs at its end
      function watch() {
        return page.evaluate(async function () {
          const O = FB.mapOverlays, M = FB.map, copies = O.stats.copies, frames = M.frameCount;
          await new Promise(function (resolve) { setTimeout(resolve, 600); });
          return { copied:O.stats.copies > copies, moving:O.moving(), frames:M.frameCount - frames };
        });
      }
      const still = { copied:false, moving:false, frames:0 };
      try {
        expect(await watch()).toEqual({ copied:true, moving:true, frames:0 });
        expect(await page.evaluate(function () {
          return FB.mapOverlays.canvases().some(function (row) { return /^mapIcons\.loop\./.test(row.name); });
        })).toBe(true);
        await page.emulateMedia({ reducedMotion:'reduce' });
        await page.evaluate(function () { return new Promise(function (resolve) { setTimeout(resolve, 200); }); });
        expect(await watch(), 'reduced motion').toEqual(still);
        await page.emulateMedia({ reducedMotion:null });
        expect((await watch()).copied, 'moves again').toBe(true);
        for (const name of ['phone', 'simple', 'no room', 'hidden', 'skip', 'off']) {
          const moves = name === 'phone' || name === 'simple';
          await page.evaluate(async function (which) {
            const T = FB.mapTiles;
            window.e2eMoving.isPhone = T.isPhone;
            window.e2eMoving.roomForLoop = T.roomForLoop;
            if (which === 'phone') T.isPhone = function () { return true; };
            else if (which === 'no room') {
              T.roomForLoop = function () { return false; };
              FB.mapIcons.dropLoops();
            }
            else if (which === 'hidden') Object.defineProperty(document, 'hidden', { configurable:true, value:true });
            else if (which === 'skip') FB.game.fastForwarding = true;
            else if (which === 'off') FB.mapIcons.setMotionOn(false);
            else T.setEnabled(false);
            // the next step notices it, and in Simple the frames that follow the change are over
            await new Promise(function (resolve) { setTimeout(resolve, 400); });
          }, name);
          const seen = await watch();
          // without room for a loop the signs stand still and ask again
          expect([seen.copied, seen.moving], name).toEqual([moves, moves || name === 'no room']);
          if (name === 'off') {
            expect(await page.evaluate(function () { return FB.mapIcons.loopBytes(); }), 'loops freed').toBe(0);
          }
          await page.evaluate(function () {
            FB.mapIcons.setMotionOn(true);
            FB.mapTiles.isPhone = window.e2eMoving.isPhone;
            FB.mapTiles.roomForLoop = window.e2eMoving.roomForLoop;
            delete document.hidden;
            FB.game.fastForwarding = false;
            FB.mapTiles.setEnabled(true);
            FB.map.render();
          });
          expect((await watch()).copied, 'moves again after ' + name).toBe(true);
        }
        // switched off, no layer, timer or canvas of the overlay is left
        expect(await page.evaluate(function () {
          const O = FB.mapOverlays;
          O.setWeatherOn(false);
          return { layers:document.querySelectorAll('#map-weather, #map-weather-signs').length, moving:O.moving(),
            pending:O.pending(), signs:O.signList().length,
            canvases:O.canvases().filter(function (row) { return /^mapOverlays\.|\.weather\./.test(row.name); }).length };
        })).toEqual({ layers:0, moving:false, pending:false, signs:0, canvases:0 });
        expect((await watch()).copied, 'nothing moves while it is off').toBe(false);
      } finally {
        await page.emulateMedia({ reducedMotion:null });
        await page.evaluate(function () {
          FB.mapIcons.setMotionOn(true);
          if (window.e2eMoving.isPhone) FB.mapTiles.isPhone = window.e2eMoving.isPhone;
          if (window.e2eMoving.roomForLoop) FB.mapTiles.roomForLoop = window.e2eMoving.roomForLoop;
          delete document.hidden;
          FB.game.fastForwarding = false;
          FB.dayWeatherKindAt = window.e2eMoving.dayAt;
          FB.mapTiles.setEnabled(window.e2eMoving.tiles);
          delete window.e2eMoving;
          FB.mapOverlays.reset();
        });
      }
    });

  test('the county sheet shows the picture of today’s weather and changes it with the day',
    async function ({ page }) {
      const result = await page.evaluate(function () {
        const s = FB.state, dayAt = FB.dayWeatherKindAt, day = s.date.day, out = [];
        FB.dayWeatherKindAt = function (state, id, step) { return step % 2 ? 'storm' : 'clear'; };
        function shown() {
          const place = document.querySelector('#tab-prov [data-weather-sign]');
          return place ? [place.getAttribute('data-weather-sign'), place.querySelectorAll('canvas').length] : null;
        }
        try {
          s.date.day = 1;
          FB.ui.selectProvince(s.player.provinceId);
          out.push(FB.dayWeatherStep(s.date) % 2, shown());
          s.date.day = 4;
          FB.ui.refresh({ liveTick:true });
          return new Promise(function (resolve) {
            requestAnimationFrame(function () { requestAnimationFrame(function () {
              out.push(shown());
              FB.dayWeatherKindAt = dayAt;
              s.date.day = day;
              FB.ui.refresh();
              resolve(out);
            }); });
          });
        } catch (error) { FB.dayWeatherKindAt = dayAt; s.date.day = day; throw error; }
      });
      expect(result).toEqual([0, ['fair', 1], ['storms', 1]]);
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
          faults(function (t) { t.weather.kinds.drought.wash = 'blue'; }),
          faults(function (t) { t.weather.kinds.drought.land = 2; }),
          faults(function (t) { t.weather.kinds.wet.land = 0.2; }),
          faults(function (t) { t.weather.kinds.wet.strokes = 'rain'; }),
          faults(function (t) { t.weather.kinds.wet.sign = 'yes'; }),
          faults(function (t) { t.weather.fadeMs = -1; }),
          faults(function (t) { t.weather.selected.realm = 2; }),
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
          out.drawn = O.signList().length;
        } finally {
          FB.weatherAt = weatherAt;
          O.reset();
          FB.ui.setMapFilterOverlay(false);
        }
        return out;
      });
      expect(result).toEqual({ shipped:[], faults:[1, 1, 1, 1, 1, 1, 1, 1, 1, 1], view:true, layer:true, refused:false,
        drawn:0 });
    });
});
