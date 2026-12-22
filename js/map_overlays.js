/* Fallowborn: weather and county resources on the map (FB.mapOverlays).

   Two map views color the counties by this season's weather or by their
   strongest resource. They only replace the realm colors that
   FB.map.countyLayers hands to both map renderers, so choosing one costs the
   same as an ownership change.

   The weather overlay lies on top of any view: a wash painted once a season
   on one canvas at a quarter of the world grid, pen strokes at fixed places
   in the world, and a sign for each weather front. The wash canvas is an
   element of its own above the map, stretched by the browser, so a frame only
   says where it stands (placeWash).
   Resource icons stand in the Resources view, and on every view at close
   zoom. Panning copies finished pictures and paints nothing.

   A new season is prepared in short slices between frames while the old wash
   stays up. Nothing is prepared while the game fast-forwards: frames stop, so
   the first frame after it finds the season that is then current.

   The looks are data (data/map_overlays.js and the tint of each weather and
   resource kind); the pictures are in js/map_icons.js. Pure presentation:
   everything is read from FB.weatherAt and FB.countyResourcesAt, nothing is
   saved, and no simulation or random draw reads or feeds it. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const CELL = 4;              // world cells per wash pixel, each way
  const SITE_Z_DETAIL = 12;    // zoom of the close map (js/mapview.js)
  const STROKE_FROM = 2;       // CSS pixels per world cell where strokes begin
  const STROKE_STEP = 58;      // least CSS pixels between stroke groups
  const STEP_BAND = 1.4;       // and how far a zoom may grow before the step does not fit it
  const BLOCK = 8;             // stroke groups per cached block, each way
  const MAX_BLOCKS = 300;
  /* by zoom class (far, middle, close): sign size, the square of the world
     that may hold one sign of a kind, and the least distance between two
     signs of a kind, in CSS pixels */
  const SIGN_PX = [23, 28, 32], SIGN_STEP = [110, 170, 270], SIGN_REACH = [70, 165, 210];
  const SIGN_PLACES = 80;      // other places a sign may move to
  const ICON_PX = [19, 22, 24];
  const ICON_REACH = [62, 50]; // far and middle: one icon per resource within this
  const ICON_GAP = 30;         // and between icons of different resources
  // icon places tried per animation frame while the view moves, and once it rests
  const MOVING_TRIES = 100, RESTING_TRIES = 1500, RESTING_MS = 150;
  const SHIFT_MOST = 1;        // more world cells than the edge shift moves a point (js/map_paint.js)
  const MOTION_MS = 50, MOTION_SPRITES = 36;

  const O = { view:null, motion:false,
    stats:{ paints:0, slices:0, slowestSlice:0, recolors:0, backdrops:0, strokes:0, signs:0, icons:0, tries:0 } };
  FB.mapOverlays = O;

  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
  function own(object, key) { return !!object && Object.prototype.hasOwnProperty.call(object, key); }
  function hash(x, y, n) {
    let h = (x * 374761393 + y * 668265263 + n * 974634) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /* ---------- the look ---------- */
  const COLOR = /^#[0-9a-fA-F]{6}$/;
  let compiled = null;
  function look() {
    const source = FBDATA.mapOverlays || {};
    if (compiled && compiled.source === source) return compiled;
    const weather = plain(source.weather) ? source.weather : {}, kinds = {};
    Object.keys(weather.kinds || {}).forEach(function (id) {
      const def = weather.kinds[id];
      kinds[id] = { wash:def.wash ? FB.hexToRgb(def.wash) : null, land:def.land || 0, sea:def.sea || 0,
        strokes:def.strokes || null };
    });
    const resources = plain(source.resources) ? source.resources : {}, rank = {};
    (resources.rarity || []).forEach(function (id, i) { rank[id] = i; });
    compiled = { source:source, kinds:kinds, weatherStrength:weather.strength,
      strength:resources.strength || [], none:FB.hexToRgb(resources.none || '#a39d90'),
      noneStrength:resources.noneStrength, rank:rank };
    return compiled;
  }
  // a resource the table does not rank counts as the rarest
  function rankOf(id) { const rank = look().rank; return own(rank, id) ? rank[id] : -1; }
  function tintOf(def) { return def && COLOR.test(def.tint || '') ? FB.hexToRgb(def.tint) : look().none; }

  /* Faults of a look table against the weather and resource kinds; empty
     when it is valid. */
  O.catalogFaults = function (table) {
    table = table === undefined ? FBDATA.mapOverlays : table;
    if (!plain(table) || !plain(table.weather) || !plain(table.weather.kinds) || !plain(table.resources)) {
      return ['mapOverlays needs weather kinds and resources.'];
    }
    const errors = [];
    function share(value, label) {
      if (typeof value !== 'number' || !isFinite(value) || value < 0 || value > 1) {
        errors.push(label + ' must be a number from 0 to 1.');
      }
    }
    share(table.weather.strength, 'mapOverlays weather strength');
    const styles = FB.mapIcons.strokeStyles();
    Object.keys(table.weather.kinds).forEach(function (id) {
      const def = table.weather.kinds[id], label = 'mapOverlays weather ' + id;
      if (!own(FBDATA.weatherKinds, id)) errors.push(label + ' is not a weather kind.');
      if (!plain(def)) { errors.push(label + ' must be an object.'); return; }
      Object.keys(def).forEach(function (field) {
        if (['wash', 'land', 'sea', 'strokes'].indexOf(field) < 0) {
          errors.push(label + ' has unknown field ' + field + '.');
        }
      });
      if (def.wash === undefined) {
        if (Object.keys(def).length) errors.push(label + ' needs a wash color for its other fields.');
        return;
      }
      if (!COLOR.test(def.wash)) errors.push(label + ' wash must be a #rrggbb color.');
      share(def.land, label + ' land');
      share(def.sea, label + ' sea');
      if (def.strokes !== undefined && styles.indexOf(def.strokes) < 0) {
        errors.push(label + ' strokes must be one of ' + styles.join(', ') + '.');
      }
    });
    const res = table.resources;
    if (!Array.isArray(res.strength) || res.strength.length !== 3) {
      errors.push('mapOverlays resources strength must list levels 1 to 3.');
    } else res.strength.forEach(function (value) { share(value, 'mapOverlays resources strength'); });
    share(res.noneStrength, 'mapOverlays resources noneStrength');
    if (!COLOR.test(res.none || '')) errors.push('mapOverlays resources none must be a #rrggbb color.');
    if (!Array.isArray(res.rarity)) errors.push('mapOverlays resources rarity must list resource ids.');
    else res.rarity.forEach(function (id) {
      if (!FB.countyResourceKind(id)) errors.push('mapOverlays resources rarity names unknown resource ' + id + '.');
    });
    return errors;
  };

  /* ---------- what is shown ---------- */
  function live() {
    return !!(FB.state && FB.state.date && FB.world && FB.map && FB.map.canvas &&
      !(FB.game && FB.game.pickMode));
  }
  O.weatherOn = function () {
    const prefs = FB.game && FB.game.uiPrefs;
    return !prefs || prefs.weatherOverlay !== false;
  };
  O.setWeatherOn = function (on) {
    const game = FB.game;
    if (!game || !game.uiPrefs) return;
    game.uiPrefs.weatherOverlay = !!on;
    if (game.saveUiPrefs) game.saveUiPrefs();
    if (live()) syncWash();
    if (FB.map) FB.map.request();
  };
  function weatherShown() { return O.view === 'weather' || O.weatherOn(); }
  /* A view whose colors are a key of their own (weather, resources, market
     prices) keeps them clean: no wash, and the strokes are fainter. */
  function keyedView() { return !!O.view || !!FB.map.marketGood; }

  /* Choose the county colors: 'weather', 'resources' or null for realms. */
  O.setView = function (view) {
    view = view === 'weather' || view === 'resources' ? view : null;
    if (view === O.view) return;
    O.view = view;
    if (live()) syncWash();
    recolor();
  };
  function recolor(late) {
    if (!live() || !FB.map.ownerOf) return;
    O.stats.recolors++;
    FB.map.recolor(late);
  }
  /* Called by FB.map.countyLayers: the county colors of the chosen view, in
     place of the realm colors and weights. */
  O.colorCounties = function (realms, weights) {
    if (!O.view || !live()) return;
    const provs = FB.world.provs, shown = look(), tints = {};
    const leads = O.view === 'resources' ? resourceRows().leads : null;
    for (let i = 0; i < provs.length; i++) {
      if (provs[i].wasteland) continue;
      let color = shown.none, weight = shown.noneStrength;
      const id = leads ? (leads[i] ? leads[i].id : null) : FB.weatherAt(FB.state, provs[i].id);
      if (id) {
        if (!tints[id]) tints[id] = tintOf(leads ? FB.countyResourceKind(id) : FB.weatherKind(id));
        color = tints[id];
        weight = leads ? shown.strength[leads[i].level - 1] : shown.weatherStrength;
      }
      realms[i] = color;
      weights[i] = weight;
    }
  };

  /* Whether any county has weather at all (a mod may leave it out). */
  let anyWeather = null;
  O.hasWeather = function () {
    if (!live()) return false;
    if (!anyWeather || anyWeather.world !== FB.world || anyWeather.state !== FB.state) {
      anyWeather = { world:FB.world, state:FB.state, found:FB.world.provs.some(function (pr) {
        return !pr.wasteland && !!FB.weatherAt(FB.state, pr.id);
      }) };
    }
    return anyWeather.found;
  };

  /* ---------- the season: wash, weather field and front depth ---------- */
  // later: what follows a finished season, each step a task of its own
  let season = null, job = null, timer = null, wash = null, later = [];

  function sameWorld(s) { return !!s && s.world === FB.world && s.state === FB.state; }
  function isCurrent(s) {
    return sameWorld(s) && s.year === FB.state.date.year && s.season === FB.state.date.season;
  }
  function stopJob() {
    job = null; later = [];
    if (timer !== null) { clearTimeout(timer); timer = null; }
  }
  /* Forget everything prepared: another campaign, or canvases the browser
     dropped. The next frame starts again. */
  O.reset = function () {
    stopJob();
    season = null; rows = null; anyWeather = null; compiled = null; picked = null; spots = {};
    dropWash();
    dropSimple();
    if (FB.mapIcons) FB.mapIcons.reset();
  };

  /* A box blur of radius r over a W by H field; cells past the edge are left
     out of the mean. line is a scratch field of the same size. */
  function blur(field, line, W, H, r) {
    for (let y = 0; y < H; y++) {
      const at = y * W;
      let sum = 0, count = 0;
      for (let x = 0; x < r && x < W; x++) { sum += field[at + x]; count++; }
      for (let x = 0; x < W; x++) {
        if (x + r < W) { sum += field[at + x + r]; count++; }
        if (x - r - 1 >= 0) { sum -= field[at + x - r - 1]; count--; }
        line[at + x] = sum / count;
      }
    }
    for (let x = 0; x < W; x++) {
      let sum = 0, count = 0;
      for (let y = 0; y < r && y < H; y++) { sum += line[y * W + x]; count++; }
      for (let y = 0; y < H; y++) {
        if (y + r < H) { sum += line[(y + r) * W + x]; count++; }
        if (y - r - 1 >= 0) { sum -= line[(y - r - 1) * W + x]; count--; }
        field[y * W + x] = sum / count;
      }
    }
  }

  /* The slices that prepare one season. */
  function seasonSteps(s) {
    const w = s.world, W = s.W, H = s.H, N = W * H, shown = look();
    const land = new Float32Array(N), soft = new Float32Array(N), line = new Float32Array(N);
    const sum = new Float32Array(N * 4), steps = [];
    steps.push(function () {
      const of = w.provs.map(function (pr) {
        return pr.wasteland ? 0 : s.ids.indexOf(FB.weatherAt(s.state, pr.id)) + 1;
      });
      for (let y = 0; y < H; y++) {
        const row = Math.min(w.H - 1, y * CELL + 2) * w.W;
        for (let x = 0; x < W; x++) {
          const v = w.grid[row + Math.min(w.W - 1, x * CELL + 2)];
          if (!v) continue;
          land[y * W + x] = soft[y * W + x] = 1;
          s.kind[y * W + x] = of[v - 1];
        }
      }
      blur(soft, line, W, H, 1);
      blur(soft, line, W, H, 1);
    });
    s.ids.forEach(function (id, n) {
      const def = shown.kinds[id];
      if (!def || !def.wash) return;
      steps.push(function () {
        const near = new Float32Array(N);
        let any = false;
        for (let k = 0; k < N; k++) if (s.kind[k] === n + 1) { near[k] = 1; any = true; }
        if (!any) return;
        const wide = def.sea > 0 ? new Float32Array(near) : null;
        blur(near, line, W, H, 1);
        blur(near, line, W, H, 1);
        if (wide) { blur(wide, line, W, H, 4); blur(wide, line, W, H, 3); }
        for (let y = 0, k = 0; y < H; y++) {
          for (let x = 0; x < W; x++, k++) {
            // softened edges on land, a wider reach over the water beside it
            const cover = land[k] ? Math.min(1, near[k] / Math.max(0.3, soft[k])) * def.land
              : wide ? Math.min(1, wide[k] * 2.4) * def.sea : 0;
            if (!cover) continue;
            // uneven, like broken cloud
            const a = cover * (0.74 + 0.52 * FB.noise2(x / 5.5 + n * 9, y / 4.2));
            sum[k * 4] += def.wash[0] * a;
            sum[k * 4 + 1] += def.wash[1] * a;
            sum[k * 4 + 2] += def.wash[2] * a;
            sum[k * 4 + 3] += a;
          }
        }
      });
    });
    // how deep each cell lies inside its own weather, for placing signs
    steps.push(function () {
      const depth = s.depth, kind = s.kind;
      function reach(k, x, y, dx, dy) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) return 1;
        const q = ny * W + nx;
        return kind[q] !== kind[k] ? 1 : depth[q] + (dx && dy ? 1.4 : 1);
      }
      for (let k = 0; k < N; k++) {
        if (!kind[k]) continue;
        const x = k % W, y = (k - x) / W;
        depth[k] = Math.min(99, reach(k, x, y, -1, 0), reach(k, x, y, 0, -1), reach(k, x, y, -1, -1),
          reach(k, x, y, 1, -1));
      }
      for (let k = N - 1; k >= 0; k--) {
        if (!kind[k]) continue;
        const x = k % W, y = (k - x) / W;
        depth[k] = Math.min(depth[k], reach(k, x, y, 1, 0), reach(k, x, y, 0, 1), reach(k, x, y, 1, 1),
          reach(k, x, y, -1, 1));
      }
    });
    // the strokes and signs of the view as it stands, so the first frame only draws them
    steps.push(function () { strokesAround(s); });
    steps.push(function () {
      const M = FB.map, k = M.zoom / M.dpr, cls = signClass(k), fronts = signFronts(s, cls, k), ready = {}, more = [];
      const margin = fronts.step / 2, right = M.viewX + M.canvas.width / M.zoom, below = M.viewY + M.canvas.height / M.zoom;
      fronts.list.forEach(function (front) {
        // a front too narrow for the full sign gets the smaller one
        const scale = front.depth < signDepth(cls, 0, k) ? 0.75 : 1, name = front.id + scale;
        if (!ready[name] && (scale === 1 || (cls && front.depth >= signDepth(cls, 1, k)))) {
          ready[name] = true;
          more.push(function () {
            FB.mapIcons.draw(null, 'weather', front.id, 0, 0, SIGN_PX[cls] * scale * M.dpr, M.dpr);
          });
        }
        if (front.x > M.viewX - margin && front.x < right + margin && front.y > M.viewY - margin && front.y < below + margin) {
          more.push(function () { signPlaces(s, front, fronts.step, SIGN_PX[cls] * 0.35 / k); });
        }
      });
      steps.unshift.apply(steps, more);
    });
    // the one paint of the season; the previous wash stays up until here
    steps.push(function () {
      if (!wash) makeWash();
      if (wash.width !== W) wash.width = W;
      if (wash.height !== H) wash.height = H;
      const ctx = wash.getContext('2d'), img = ctx.createImageData(W, H), data = img.data;
      for (let k = 0; k < N; k++) {
        const a = sum[k * 4 + 3];
        if (a < 0.004) continue;
        s.cover[k] = 1;
        data[k * 4] = sum[k * 4] / a;
        data[k * 4 + 1] = sum[k * 4 + 1] / a;
        data[k * 4 + 2] = sum[k * 4 + 2] / a;
        data[k * 4 + 3] = Math.min(0.8, a) * 255;
      }
      ctx.putImageData(img, 0, 0);
    });
    return steps;
  }
  function startSeason() {
    stopJob();
    if (!sameWorld(season)) season = null;
    const w = FB.world, d = FB.state.date, W = Math.ceil(w.W / CELL), H = Math.ceil(w.H / CELL);
    job = { world:w, state:FB.state, year:d.year, season:d.season, W:W, H:H,
      ids:Object.keys(FBDATA.weatherKinds || {}), kind:new Uint8Array(W * H), depth:new Float32Array(W * H),
      cover:new Uint8Array(W * H), serial:++serials, strokes:null, signs:{} };
    job.steps = seasonSteps(job);
    timer = setTimeout(slice, 0);
  }
  function slice() {
    timer = null;
    if (!job) {
      if (!later.length) return;
      const began = now();
      later.shift()();
      O.stats.slowestSlice = Math.max(O.stats.slowestSlice, now() - began);
      if (later.length) timer = setTimeout(slice, 0);
      else FB.map.request();
      return;
    }
    if (!live() || !sameWorld(job) || (FB.game && FB.game.fastForwarding)) {
      // the next frame that may prepare one starts over with the season it finds
      stopJob();
      if (FB.map && live()) FB.map.request();
      return;
    }
    const started = now();
    job.steps.shift()();
    O.stats.slices++;
    O.stats.slowestSlice = Math.max(O.stats.slowestSlice, now() - started);
    if (job.steps.length) { timer = setTimeout(slice, 0); return; }
    season = job;
    job = null;
    O.stats.paints++;
    syncWash();
    later = afterSeason();
    if (later.length) timer = setTimeout(slice, 0);
    else FB.map.request();
  }
  /* New county colors, or Simple's picture with the new wash: painted before
     the frame that shows them, so that the frame stays short. */
  function afterSeason() {
    const M = FB.map;
    let steps = [];
    if (O.view === 'weather') {
      steps = M.ownerOf ? M.recolorSteps() : null;
      if (steps) O.stats.recolors++; else steps = [function () { recolor(true); }];
    } else if (washed() && !(FB.mapTiles && FB.mapTiles.active())) {
      steps.push(function () {
        simpleSteps(M.simpleImage()).forEach(function (step) { steps.push(step); });
      });
    }
    return steps;
  }
  O.pending = function () { return !!job || later.length > 0; };
  /* Prepare the current season now instead of in slices. */
  O.finish = function () {
    if (!live()) return;
    if (!isCurrent(season) && !isCurrent(job)) startSeason();
    if (timer !== null) { clearTimeout(timer); timer = null; }
    while (job || later.length) { slice(); if (timer !== null) { clearTimeout(timer); timer = null; } }
  };
  /* Called at the start of every frame: notices a new season and changed
     resources. Paints nothing. */
  O.frame = function () {
    marks = null;
    // the tiles carry the wash themselves
    if (simple && FB.mapTiles && FB.mapTiles.active()) dropSimple();
    if (!live()) { showLayer(); return; }
    if (FB.game && FB.game.fastForwarding) return;
    if (weatherShown() && !isCurrent(season) && !isCurrent(job)) startSeason();
    syncWash();
    if (O.view === 'resources') {
      const before = rows;
      if (before && resourceRows() !== before && before.world === FB.world) recolor();
    }
  };

  /* ---------- the wash over the map ----------
     The wash lies in an element of its own right above the map canvas, and
     the browser stretches it: a frame says where the world stands (placeWash)
     and draws nothing for it. The element exists as long as the wash does. The
     layer blends within itself, so that two pictures of it can cross-fade. */
  let washLayer = null, washPlace = '';
  function makeWash() {
    const canvas = FB.map.canvas;
    wash = document.createElement('canvas');
    wash.style.transform = washPlace;
    washLayer = document.createElement('div');
    washLayer.id = 'map-weather';
    washLayer.setAttribute('aria-hidden', 'true');
    washLayer.style.display = 'none';
    washLayer.appendChild(wash);
    if (canvas.parentNode) canvas.parentNode.insertBefore(washLayer, canvas.nextSibling);
  }
  function dropWash() {
    if (!wash) return;
    if (washLayer.parentNode) washLayer.parentNode.removeChild(washLayer);
    wash.width = 0; wash.height = 0;
    wash = washLayer = null;
  }
  function showLayer() {
    if (!wash) return;
    const how = live() && weatherShown() && !keyedView() && sameWorld(season) ? 'block' : 'none';
    if (washLayer.style.display !== how) washLayer.style.display = how;
  }
  /* Called by every frame with its view: the corner of the world on the canvas
     and the canvas pixels of a world cell. */
  O.placeWash = function (sx, sy, z) {
    const k = z / FB.map.dpr;
    const place = 'matrix(' + [k * CELL, 0, 0, k * CELL, -sx * k, -sy * k].join(',') + ')';
    if (place === washPlace) return;
    washPlace = place;
    if (wash) wash.style.transform = place;
  };

  /* ---------- the wash in the finished pictures ----------
     washId names the season whose wash the pictures should carry, 0 for
     none. While the first season of a world is prepared it stays as it was. */
  let washId = 0, serials = 0, simple = null;
  function showWash(id) {
    if (id === washId) return;
    washId = id;
    if (!id) dropSimple();
    if (FB.mapTiles) FB.mapTiles.washChanged();
  }
  /* Switched off, the weather holds no canvases: on a phone their bytes can
     decide how sharp the map tiles are. Switched on, it is prepared again. */
  function freeWeather() {
    if (!season && !job && !wash) return;
    stopJob();
    season = null;
    dropWash();
    FB.mapIcons.freeWeather();
  }
  function syncWash() {
    if (!weatherShown()) freeWeather();
    showLayer();
  }
  function washed() {
    return !!washId && sameWorld(season) && season.serial === washId && !!wash && !!wash.width;
  }
  /* Lay the wash over a canvas of this size that shows the world from sx, sy
     at z pixels a cell, or over one box of its pixels. */
  function drawWash(ctx, sx, sy, z, width, height, quality, box) {
    const W = season.W, H = season.H, part = box || [0, 0, width, height];
    const x0 = Math.max(0, Math.floor((sx + part[0] / z) / CELL) - 2);
    const y0 = Math.max(0, Math.floor((sy + part[1] / z) / CELL) - 2);
    const x1 = Math.min(W, Math.ceil((sx + part[2] / z) / CELL) + 2);
    const y1 = Math.min(H, Math.ceil((sy + part[3] / z) / CELL) + 2);
    if (x1 <= x0 || y1 <= y0) return;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = quality;
    ctx.drawImage(wash, x0, y0, x1 - x0, y1 - y0, (x0 * CELL - sx) * z, (y0 * CELL - sy) * z,
      (x1 - x0) * CELL * z, (y1 - y0) * CELL * z);
    ctx.imageSmoothingQuality = 'low';
    ctx.imageSmoothingEnabled = smooth;
  }
  /* Whether the wash covers any of a part of the world, in world cells. */
  O.washTouches = function (wx, wy, width, height) {
    if (!washed()) return false;
    const s = season, x0 = Math.max(0, Math.floor(wx / CELL) - 2), x1 = Math.min(s.W, Math.ceil((wx + width) / CELL) + 2);
    const y1 = Math.min(s.H, Math.ceil((wy + height) / CELL) + 2);
    for (let y = Math.max(0, Math.floor(wy / CELL) - 2); y < y1; y++) {
      for (let k = y * s.W + x0, end = y * s.W + x1; k < end; k++) if (s.cover[k]) return true;
    }
    return false;
  };
  /* Lay the wash into the finished view of a map tile. True when it did. */
  O.washTile = function (ctx, e) {
    if (!O.washTouches(e.x0, e.y0, e.cw, e.ch)) return false;
    drawWash(ctx, e.x0, e.y0, e.s, e.w, e.h, 'high');
    return true;
  };
  function dropSimple() {
    if (simple) { simple.canvas.width = 0; simple.canvas.height = 0; }
    simple = null;
  }
  /* Without map tiles: the world image a frame draws, with the wash laid
     over it. One copy is kept, and painted again only when the season, the
     image or part of it changed. A few counties are brought up to date in the
     frame that shows them, which costs no more than drawing them over the copy
     and is done once. More takes longer than a frame should, so an animation
     frame leaves it to tasks of their own. Until they are done it shows the
     copy with the changed parts drawn over it (O.patch), or the plain image
     with the wash laid over the whole view (O.under). A browser that gave no
     canvas for the copy is not asked again. */
  let noCopy = false;
  function fewCells(rects) {
    return rects.reduce(function (sum, q) { return sum + q[2] * q[3]; }, 0) <= SIMPLE_CELLS;
  }
  function outOfDate(source) {
    return !simple || simple.source !== source || simple.id !== washId || !simple.rects ||
      simple.canvas.width !== source.width || simple.canvas.height !== source.height;
  }
  /* Whether O.backdrop gives an image that needs no wash over it. */
  O.dressed = function (source) {
    return !washed() || !live() || !outOfDate(source);
  };
  /* Over the copy, in world cells: the parts of the image that changed since,
     each with its wash. */
  O.patch = function (ctx, source) {
    if (!washed() || !live() || outOfDate(source)) return;
    // magnified smoothly, a changed cell also shows half a cell beyond its own
    simple.rects.forEach(function (q) { washedPart(ctx, source, [q[0] - 1, q[1] - 1, q[2] + 2, q[3] + 2]); });
  };
  O.backdrop = function (source) {
    if (!washed() || !live()) return source;
    const fresh = outOfDate(source);
    if (!fresh && !simple.rects.length) return simple.canvas;
    if ((FB.map.inFrame || FB.map.inPart) && (fresh || !fewCells(simple.rects))) {
      if (!noCopy && !job && !later.length) {
        later = afterSeason();
        timer = setTimeout(slice, 0);
      }
      return fresh ? source : simple.canvas;
    }
    const rects = fresh ? [[0, 0, source.width, source.height]] : simple.rects;
    if (!simpleCanvas(source)) return source;
    rects.forEach(function (q) { washedPart(simple.ctx, source, q); });
    simpleDone(source);
    return simple.canvas;
  };
  function simpleCanvas(source) {
    if (!simple) {
      const canvas = document.createElement('canvas');
      simple = { canvas:canvas, ctx:canvas.getContext('2d') };
    }
    if (!simple.ctx) { simple = null; noCopy = true; return false; }
    if (simple.canvas.width !== source.width) simple.canvas.width = source.width;
    if (simple.canvas.height !== source.height) simple.canvas.height = source.height;
    return true;
  }
  function washedPart(c, source, q) {
    c.save();
    c.beginPath(); c.rect(q[0], q[1], q[2], q[3]); c.clip();
    c.drawImage(source, 0, 0); // clipped, not cut out, so that a magnified edge blends with what lies beside it
    drawWash(c, 0, 0, 1, source.width, source.height, 'low', [q[0], q[1], q[0] + q[2], q[1] + q[3]]);
    c.restore();
  }
  function simpleDone(source) {
    simple.source = source; simple.id = washId; simple.rects = [];
    O.stats.backdrops++;
  }
  /* The copy brought up to date in bands of rows, as a list of short steps.
     They stop where the images, the season or the picture needed changed. */
  const SIMPLE_CELLS = 250000; // of one step
  function simpleSteps(source) {
    if (!source || noCopy || !washed() || !live()) return [];
    const whole = outOfDate(source), rects = whole ? [[0, 0, source.width, source.height]] : simple.rects;
    if (!rects.length || !simpleCanvas(source)) return [];
    const own = simple, id = washId, paints = basePaints, steps = [];
    function step(work) {
      steps.push(function () {
        // switched to map tiles in between, the world images are gone
        if (simple === own && source.width === own.canvas.width && source.height === own.canvas.height &&
            washId === id && basePaints === paints && washed() && live()) work();
      });
    }
    /* A whole copy shows nothing until its last band is painted. Changed parts
       are drawn over the copy in every frame until then, painted or not. */
    if (whole) own.rects = null;
    rects.forEach(function (q) {
      const rows = Math.max(1, Math.floor(SIMPLE_CELLS / q[2]));
      for (let y = q[1]; y < q[1] + q[3]; y += rows) {
        step(function () {
          washedPart(own.ctx, source, [q[0], y, q[2], Math.min(rows, q[1] + q[3] - y)]);
          FB.map.settleCanvas(own.canvas);
        });
      }
    });
    step(function () { simpleDone(source); });
    return steps;
  }
  /* The world images were painted again: in these rectangles, or whole. */
  let basePaints = 0;
  O.basePainted = function (rects) {
    basePaints++;
    if (simple) simple.rects = rects && simple.rects ? simple.rects.concat(rects) : null;
  };

  /* ---------- beneath borders and names: pen strokes ---------- */
  function kindAt(s, wx, wy) {
    const x = Math.floor(wx / CELL), y = Math.floor(wy / CELL);
    return x < 0 || y < 0 || x >= s.W || y >= s.H ? 0 : s.kind[y * s.W + x];
  }
  // a point, and points at half its reach and at its full reach around it
  const AROUND = [[0, 0], [0.5, 0], [0, 0.5], [-0.5, 0], [0, -0.5], [1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71],
    [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]];
  /* Whether the drawn map shows land from a world point to r cells around it.
     Most points lie so far inland that the plain grid tells. */
  function onLand(wx, wy, r) {
    const w = FB.world, wide = r + SHIFT_MOST;
    if (AROUND.every(function (p) {
      const x = Math.floor(wx + p[0] * wide), y = Math.floor(wy + p[1] * wide);
      return x >= 0 && y >= 0 && x < w.W && y < w.H && w.grid[y * w.W + x] > 0;
    })) return true;
    return AROUND.every(function (p) { return !!FB.map.countyAt(wx + p[0] * r, wy + p[1] * r); });
  }
  /* Which marks of a group stand on land at every zoom that shares its step
     (see eachStroke): their numbers, or null for all of them. */
  function landMarks(style, variant, wx, wy, step) {
    const all = FB.mapIcons.strokeMarks(style, variant), least = STROKE_STEP / step, kept = [];
    all.spots.forEach(function (p, n) {
      for (const k of [least, least * STEP_BAND]) {
        if (!onLand(wx + p[0] / k, wy + p[1] / k, all.reach / k)) return;
      }
      kept.push(n);
    });
    return kept.length === all.spots.length ? null : kept;
  }
  /* The stroke groups of one block of the world: [x, y, style, variant, marks,
     ...], marks as from landMarks. A group stays inside its own weather, and
     one whose weather does not reach over the sea keeps its marks on land. */
  function strokeBlock(s, step, bx, by) {
    const list = [], r = 0.36 * step, kinds = look().kinds;
    for (let j = by * BLOCK; j < (by + 1) * BLOCK; j++) {
      for (let i = bx * BLOCK; i < (bx + 1) * BLOCK; i++) {
        const wx = (i + 0.2 + hash(i, j, 1) * 0.6) * step, wy = (j + 0.2 + hash(i, j, 2) * 0.6) * step;
        const kind = kindAt(s, wx, wy), def = kind ? kinds[s.ids[kind - 1]] : null;
        if (!def || !def.strokes) continue;
        const inside = (kindAt(s, wx + r, wy) === kind ? 1 : 0) + (kindAt(s, wx - r, wy) === kind ? 1 : 0) +
          (kindAt(s, wx, wy + r) === kind ? 1 : 0) + (kindAt(s, wx, wy - r) === kind ? 1 : 0);
        if (inside < 3) continue;
        const variant = Math.floor(hash(i, j, 3) * FB.mapIcons.STROKE_VARIANTS);
        const marks = def.sea ? null : landMarks(def.strokes, variant, wx, wy, step);
        if (!marks || marks.length) list.push(wx, wy, def.strokes, variant, marks);
      }
    }
    return list;
  }
  /* Calls visit(x, y, style, variant, wx, wy, marks) for every stroke group in
     view, in canvas pixels, or in one box of them. The step between groups
     follows the zoom in bands. */
  function eachStroke(s, sx, sy, z, box, visit) {
    const M = FB.map, el = M.canvas, k = z / M.dpr, half = FB.mapIcons.STROKE_SIZE * M.dpr / 2;
    let step = 1;
    while (step * k < STROKE_STEP) step *= STEP_BAND;
    // the drawn coast, which some marks keep to, differs with and without map tiles
    const shifted = M.shifted();
    let cache = s.strokes;
    if (!cache || cache.step !== step || cache.shifted !== shifted || cache.count > MAX_BLOCKS) {
      cache = s.strokes = { step:step, shifted:shifted, count:0, blocks:{} };
    }
    const x0 = box ? box[0] : 0, y0 = box ? box[1] : 0, x1 = box ? box[2] : el.width, y1 = box ? box[3] : el.height;
    const span = BLOCK * step, m = half / z;
    const bx1 = Math.floor((sx + x1 / z + m) / span), by1 = Math.floor((sy + y1 / z + m) / span);
    for (let by = Math.floor((sy + y0 / z - m) / span); by <= by1; by++) {
      for (let bx = Math.floor((sx + x0 / z - m) / span); bx <= bx1; bx++) {
        const key = bx + ':' + by;
        let list = cache.blocks[key];
        if (!list) { list = cache.blocks[key] = strokeBlock(s, step, bx, by); cache.count++; }
        for (let i = 0; i < list.length; i += 5) {
          const x = (list[i] - sx) * z, y = (list[i + 1] - sy) * z;
          if (x < x0 - half || y < y0 - half || x > x1 + half || y > y1 + half) continue;
          visit(x, y, list[i + 2], list[i + 3], list[i], list[i + 1], list[i + 4]);
        }
      }
    }
  }
  /* Find the strokes of the view and half a screen around it, so that a pan
     meets none it has to look for, and make their sheets ready. */
  function strokesAround(s) {
    const M = FB.map, w = M.canvas.width, h = M.canvas.height, dpr = M.dpr, styles = {};
    if (M.zoom / dpr < STROKE_FROM) return;
    eachStroke(s, M.viewX, M.viewY, M.zoom, [-w / 2, -h / 2, w * 1.5, h * 1.5], function (x, y, style) {
      if (!styles[style]) { styles[style] = true; strokeSheet(style, dpr); }
    });
  }
  let aroundTimer = null, aroundView = '';
  function lookAround() {
    const M = FB.map;
    if (!season || M.viewMoved || !M.inFrame || aroundTimer !== null) return;
    const view = [season.serial, M.zoom, Math.round(M.viewX), Math.round(M.viewY)].join(':');
    if (view === aroundView) return;
    aroundTimer = setTimeout(function () {
      aroundTimer = null;
      if (!live() || !weatherShown() || !sameWorld(season) || (FB.game && FB.game.fastForwarding)) return;
      aroundView = view;
      strokesAround(season);
    }, 0);
  }
  function strokeSheet(style, dpr) { return FB.mapIcons.strokes(style, dpr, keyedView() ? 0.5 : 0.85); }
  function stampStroke(ctx, x, y, sheet, variant, dpr, marks) {
    const full = Math.round(FB.mapIcons.STROKE_SIZE * dpr), left = Math.round(x - full / 2), top = Math.round(y - full / 2);
    if (marks) {
      const k = full / sheet.size;
      for (const n of marks) {
        const b = sheet.marks[variant][n];
        ctx.drawImage(sheet.canvas, variant * sheet.size + b[0], b[1], b[2], b[3], left + b[0] * k, top + b[1] * k, b[2] * k, b[3] * k);
      }
      return;
    }
    if (full !== sheet.size) {
      ctx.drawImage(sheet.canvas, variant * sheet.size, 0, sheet.size, sheet.size, left, top, full, full);
      return;
    }
    // only the part that has ink: an empty pixel costs as much to copy
    const q = sheet.ink[variant];
    ctx.drawImage(sheet.canvas, variant * sheet.size + q[0], q[1], q[2], q[3], left + q[0], top + q[1], q[2], q[3]);
  }
  /* bare: the frame's backdrop carries no wash, so it is laid here. With a box
     only the groups that reach into it are drawn; O.stats.strokes counts the
     last whole drawing. */
  O.under = function (ctx, sx, sy, z, bare, box) {
    if (!box) O.stats.strokes = 0;
    if (!live() || !weatherShown() || !season) return;
    const dpr = FB.map.dpr;
    if (bare && washed()) drawWash(ctx, sx, sy, z, FB.map.canvas.width, FB.map.canvas.height, 'low', box);
    if (z / dpr >= STROKE_FROM) {
      let count = 0, last = null, sheet = null;
      eachStroke(season, sx, sy, z, box, function (x, y, style, variant, wx, wy, marks) {
        if (style !== last) { last = style; sheet = strokeSheet(style, dpr); }
        stampStroke(ctx, x, y, sheet, variant, dpr, marks);
        count++;
      });
      if (!box) O.stats.strokes = count;
    }
    if (motionRuns()) drawMotion(ctx, sx, sy, z);
  };
  /* What O.under and the Simple backdrop draw from, as values to compare: a
     kept picture of them is out of date once any of these changed. Map tiles
     tell of their own changes. */
  O.groundKeys = function (z, tiled) {
    const strokes = z / FB.map.dpr >= STROKE_FROM && live() && weatherShown() && !!season;
    const image = tiled ? null : FB.map.simpleImage();
    return [strokes ? season : null, strokes && keyedView(), tiled ? 0 : washId, tiled ? 0 : basePaints,
      !image || O.dressed(image)];
  };

  /* ---------- motion ----------
     Rain and snow drifting in the fronts in view. No setting turns it on yet:
     FB.mapOverlays.setMotion(true) shows it for a look. Desktop and the Full
     map only, never while fast-forwarding, on a hidden page or when the
     system asks for reduced motion. */
  let motionTimer = null;
  const calm = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function motionRuns() {
    return O.motion && live() && weatherShown() && !(calm && calm.matches) && !document.hidden &&
      !FB.mapTiles.isPhone() && FB.mapTiles.active() && !(FB.game && FB.game.fastForwarding);
  }
  O.motionRuns = motionRuns;
  O.setMotion = function (on) {
    O.motion = !!on;
    if (FB.map) FB.map.request();
  };
  function drawMotion(ctx, sx, sy, z) {
    const dpr = FB.map.dpr, at = now(), places = [];
    if (z / dpr >= STROKE_FROM) {
      eachStroke(season, sx, sy, z, null, function (x, y, style, variant, wx, wy) {
        if (style !== 'cracks') places.push([x, y, style, variant, hash(Math.round(wx * 16), Math.round(wy * 16), 7)]);
      });
    }
    // the same places every frame, spread over the view
    places.sort(function (a, b) { return a[4] - b[4]; });
    const alpha = ctx.globalAlpha, count = Math.min(MOTION_SPRITES, places.length);
    for (let i = 0; i < count; i++) {
      const p = places[i], snow = p[2] === 'flakes', life = snow ? 5200 : p[2] === 'rain' ? 1500 : 1050;
      const t = (at / life + p[4] * 13) % 1, fall = (t - 0.5) * 64 * dpr;
      const side = snow ? Math.sin(t * 6.28 + p[4] * 40) * 7 * dpr : -fall * 0.4;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.95;
      stampStroke(ctx, p[0] + side, p[1] + fall, strokeSheet(p[2], dpr), (p[3] + 1) % FB.mapIcons.STROKE_VARIANTS, dpr);
    }
    ctx.globalAlpha = alpha;
    O.stats.sprites = count;
    if (count && motionTimer === null) {
      motionTimer = setTimeout(function () {
        motionTimer = null;
        if (motionRuns()) FB.map.request();
      }, MOTION_MS);
    }
  }

  /* ---------- room taken by the map's own marks ---------- */
  function hits(list, x0, y0, x1, y1) {
    for (let i = 0; i < list.length; i++) {
      const q = list[i];
      if (x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1]) return true;
    }
    return false;
  }
  function toScreen(wx, wy, sx, sy, z) {
    const p = FB.map.markPoint(wx, wy);
    return [(p[0] - sx) * z, (p[1] - sy) * z];
  }
  /* Whether a grid point may be drawn within m pixels of the view. Asked before
     its drawn position is worked out: most counties and hosts are elsewhere,
     and the edge shift moves a point by less than SHIFT_MOST cells. */
  function nearView(wx, wy, sx, sy, z, m) {
    const x = (wx - sx) * z, y = (wy - sy) * z, canvas = FB.map.canvas;
    m += SHIFT_MOST * z;
    return x >= -m && y >= -m && x <= canvas.width + m && y <= canvas.height + m;
  }
  /* Hosts with their tags, the marches drawn on the map, the home flag and
     last frame's event markers, where they are in view. Worked out once a
     frame, for the icons and then the signs. */
  let marks = null;
  function markBoxes(sx, sy, z) {
    if (!marks) marks = findMarks(sx, sy, z);
    return marks.slice();
  }
  function findMarks(sx, sy, z) {
    const M = FB.map, s = FB.state, dpr = M.dpr, out = [], width = M.canvas.width, height = M.canvas.height;
    function add(x0, y0, x1, y1) {
      if (x1 > 0 && y1 > 0 && x0 < width && y0 < height) out.push([x0, y0, x1, y1]);
    }
    const u = Math.max(15, 14 + Math.min(8, z * 1.25)) * dpr, enemy = s.player.war && s.player.war.enemy;
    const hosts = s.armies || [], commanded = hosts.length ? FB.commandedHosts(s).ids : null;
    for (let i = 0; i < hosts.length; i++) {
      const a = hosts[i], pos = FB.armyWorldPos(s, a);
      if (!pos) continue;
      const marches = !!a.path && !!a.path.length &&
        (a.realm === 'player' || a.realm === enemy || !!commanded[a.id]);
      if (!marches && !nearView(pos[0], pos[1], sx, sy, z, u * 2)) continue;
      let from = toScreen(pos[0], pos[1], sx, sy, z);
      add(from[0] - u * 0.95, from[1] - u * 1.6, from[0] + u * 1.1, from[1] + u * 1.3);
      if (!marches) continue;
      for (let n = 0; n < a.path.length; n++) {
        const pr = FB.world.byId[a.path[n]];
        if (!pr) continue;
        const to = toScreen(pr.cx, pr.cy, sx, sy, z), dx = to[0] - from[0], dy = to[1] - from[1];
        const parts = Math.max(1, Math.min(200, Math.ceil(Math.hypot(dx, dy) / (12 * dpr))));
        for (let c = 1; c <= parts; c++) {
          const x = from[0] + dx * c / parts, y = from[1] + dy * c / parts;
          const r = (c === parts ? (n === a.path.length - 1 ? 15 : 10) : 5) * dpr;
          add(x - r, y - r, x + r, y + r);
        }
        from = to;
      }
    }
    const home = M.playerProv ? FB.world.byId[M.playerProv] : null;
    if (home) {
      const p = toScreen(home.cx, home.cy, sx, sy, z), box = M.homeFlagBox(p[0], p[1], dpr);
      add(box[0], box[1], box[2], box[3]);
    }
    if (M.eventsOverlay) {
      for (let i = 0; i < M.visibleEvents.length; i++) {
        const v = M.visibleEvents[i], r = 14 * dpr;
        add(v.x - r, v.y - r, v.x + r, v.y + r);
      }
    }
    return out;
  }
  /* The map buttons, the legend and open panels over the canvas, in canvas
     pixels. Measured again only after the layout of the map area changed. */
  let covers = null;
  O.layoutChanged = function () { covers = null; };
  function coverBoxes() {
    const M = FB.map;
    if (covers && covers.width === M.canvas.width && covers.height === M.canvas.height) return covers.list;
    const list = [], host = M.canvas.parentNode, base = M.canvas.getBoundingClientRect();
    const r = base.width ? M.canvas.width / base.width : 1, nodes = host ? host.children : [];
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i] === M.canvas || nodes[i].id === 'toasts') continue;
      const b = nodes[i].getBoundingClientRect();
      if (!b.width || !b.height || b.width * b.height > base.width * base.height * 0.6) continue;
      list.push([(b.left - base.left) * r, (b.top - base.top) * r, (b.right - base.left) * r,
        (b.bottom - base.top) * r]);
    }
    covers = { width:M.canvas.width, height:M.canvas.height, list:list };
    return list;
  }

  /* ---------- resources: rows by county ---------- */
  let rows = null;
  function developmentStamp() {
    const dev = FB.state.dev || {}, provs = FB.world.provs;
    let h = 7;
    for (let i = 0; i < provs.length; i++) h = (Math.imul(h, 31) + Math.floor(dev[provs[i].id] || 0)) | 0;
    return h;
  }
  /* Every county's resources, rarest first, in the order icons are placed
     (rare, then rich, then large), and each county's strongest resource by
     index. Read again when a county's development changed, looked at once a
     day. */
  function resourceRows() {
    const w = FB.world, s = FB.state, d = s.date, day = d.year * 400 + d.season * 100 + d.day;
    if (rows && rows.world === w && rows.state === s && rows.day === day) return rows;
    const stamp = developmentStamp();
    if (rows && rows.world === w && rows.state === s && rows.stamp === stamp) { rows.day = day; return rows; }
    const list = [], leads = [];
    w.provs.forEach(function (pr, i) {
      const of = pr.wasteland ? [] : FB.countyResourcesAt(s, pr.id);
      if (!of.length) { leads[i] = null; return; }
      of.sort(function (a, b) { return rankOf(a.id) - rankOf(b.id); });
      let lead = of[0];
      for (let n = 1; n < of.length; n++) if (of[n].level > lead.level) lead = of[n];
      leads[i] = lead;
      // at close zoom: the whole row, the same smaller, the first alone
      const row = of.slice(0, 3);
      list.push({ pr:pr, list:of, rank:rankOf(of[0].id), forms:[[row, 1], [row, 0.8], [of.slice(0, 1), 0.8]] });
    });
    list.sort(function (a, b) {
      return a.rank - b.rank || b.list[0].level - a.list[0].level || b.pr.area - a.pr.area || a.pr.idx - b.pr.idx;
    });
    rows = { world:w, state:s, day:day, stamp:stamp, list:list, leads:leads };
    return rows;
  }

  /* ---------- resource icons ----------
     Placed before the names, which step aside for them, and after hosts,
     marches, settlements and their names, which come first. */
  let icons = [], picked = null, spots = {}, spotsShifted = false, triesLeft = 0, unfinished = false;
  let placedZoom = 0, restingTimer = null;
  O.iconBoxes = function () { return icons; };

  /* Zoomed out, neighbors with the same resource share one icon. The choice
     is made over the whole world for a zoom, so panning never changes it. */
  function pickRows(k) {
    const all = resourceRows(), band = Math.round(Math.log(k) / Math.log(1.08)), far = k < 2;
    if (picked && picked.rows === all && picked.band === band && picked.far === far) return picked.list;
    const scale = Math.pow(1.08, band), same = Math.pow(ICON_REACH[far ? 0 : 1] / scale, 2);
    const other = Math.pow(ICON_GAP / scale, 2), list = [];
    for (let i = 0; i < all.list.length; i++) {
      const row = all.list[i], id = row.list[0].id;
      let open = true;
      for (let n = 0; n < list.length && open; n++) {
        const q = list[n], dx = q.pr.cx - row.pr.cx, dy = q.pr.cy - row.pr.cy;
        open = dx * dx + dy * dy >= (q.list[0].id === id ? same : other);
      }
      if (open) list.push(row);
    }
    picked = { rows:all, band:band, far:far, list:list };
    return list;
  }
  // rings of places around a county's centre, nearest first, in CSS pixels
  let ringPlaces = null;
  function rings() {
    if (!ringPlaces) {
      ringPlaces = [[0, 0]];
      for (let r = 8; r < 150; r += 8) {
        for (let a = 0; a < 14; a++) {
          ringPlaces.push([Math.cos(a * 0.449 - 1.57) * r, Math.sin(a * 0.449 - 1.57) * r]);
        }
      }
    }
    return ringPlaces;
  }
  function inCounty(pr, x, y, sx, sy, z) {
    const w = FB.world, wx = Math.round(x / z + sx), wy = Math.round(y / z + sy);
    return wx >= 0 && wy >= 0 && wx < w.W && wy < w.H && w.grid[wy * w.W + wx] === pr.idx + 1;
  }
  function settled(x0, y0, x1, y1) {
    const M = FB.map;
    return !!M._rectCount && M._settlementLabelBlocked(x0, y0, x1, y1);
  }
  /* Choose the icons of this frame; FB.mapLabels reads iconBoxes after. */
  O.placeIcons = function (sx, sy, z) {
    icons = [];
    if (!live() || (O.view !== 'resources' && z < SITE_Z_DETAIL)) return;
    const M = FB.map, dpr = M.dpr, k = z / dpr, close = z >= SITE_Z_DETAIL;
    const width = M.canvas.width, height = M.canvas.height;
    const size = ICON_PX[close ? 2 : k < 2 ? 0 : 1] * dpr, half = size / 2 + 2 * dpr, tail = 7 * dpr;
    const busy = markBoxes(sx, sy, z);
    function open(x, y, w, h) {
      return !hits(busy, x - w, y - h, x + w, y + h + tail) && !settled(x - w, y - h, x + w, y + h + tail);
    }
    function accept(row, list, x, y, scale) {
      const h = half * scale, w = h * list.length, box = [x - w, y - h, x + w, y + h + tail];
      box.row = { pr:row.pr, list:list, x:x, y:y, size:size * scale, half:h };
      busy.push(box);
      icons.push(box);
    }
    if (close) {
      // places found along the plain edges are not kept for the shifted ones, or the reverse
      if (spotsShifted !== !!M.markShift) { spots = {}; spotsShifted = !!M.markShift; }
      // no place is looked for while the player zooms: the next step moves it again
      const zooming = M.viewMoved && z !== placedZoom;
      placedZoom = z;
      triesLeft = zooming ? 0 : M.viewMoved ? MOVING_TRIES : M.inFrame ? RESTING_TRIES : Infinity;
      unfinished = false;
      placeClose(sx, sy, z, half, open, accept);
      /* What is left of a search goes on in the next frame, or once the view
         rests: a frame of its own between two movements would cost a smooth
         copy of the whole map. */
      if (restingTimer) { clearTimeout(restingTimer); restingTimer = null; }
      if (unfinished && !M.viewMoved) M.request();
      else if (unfinished) restingTimer = setTimeout(function () { restingTimer = null; M.request(); }, RESTING_MS);
      return;
    }
    spots = {};
    const rise = Math.round(10 * dpr + Math.min(4, z)), list = pickRows(k);
    for (let i = 0; i < list.length; i++) {
      const row = list[i], m = 60 * dpr;
      if (!nearView(row.pr.cx, row.pr.cy, sx, sy, z, m)) continue;
      const c = toScreen(row.pr.cx, row.pr.cy, sx, sy, z);
      if (c[0] < -m || c[1] < -m || c[0] > width + m || c[1] > height + m) continue;
      const shown = row.list.slice(0, k < 2 ? 1 : 2), w = half * shown.length;
      // over the county's name, under it, or beside it
      const tries = [[0, -rise - half], [0, half + 4 * dpr], [w + 12 * dpr, -rise / 2], [-w - 12 * dpr, -rise / 2]];
      for (let t = 0; t < 4; t++) {
        const x = c[0] + tries[t][0], y = c[1] + tries[t][1];
        if (!open(x, y, w, half)) continue;
        accept(row, shown, x, y, 1);
        break;
      }
    }
  };
  /* At close zoom a county's icons stand inside it: the whole row, then a
     smaller one, then its rarest resource alone, then nothing. A found place
     is kept, relative to the county, while it stays free. */
  // [form, whether it must leave the county's name its place], in order
  const ICON_TRIES = [[0, true], [1, true], [0, false], [1, false], [2, true], [2, false]];
  function placeClose(sx, sy, z, half, open, accept) {
    const M = FB.map, dpr = M.dpr, tail = 7 * dpr, all = resourceRows(), width = M.canvas.width, height = M.canvas.height;
    const state = [sx, sy, z, M._rectCount].join(':');
    for (let i = 0; i < all.list.length; i++) {
      const row = all.list[i], pr = row.pr, m = 200 * dpr;
      if (!nearView(pr.cx, pr.cy, sx, sy, z, m)) continue;
      const c = toScreen(pr.cx, pr.cy, sx, sy, z);
      if (c[0] < -m || c[1] < -m || c[0] > width + m || c[1] > height + m) continue;
      const forms = row.forms;
      const fits = function (x, y, form) {
        const h = half * form[1], w = h * form[0].length;
        return inCounty(pr, x, y, sx, sy, z) && inCounty(pr, x - w, y - h, sx, sy, z) &&
          inCounty(pr, x + w, y - h, sx, sy, z) && inCounty(pr, x - w, y + h, sx, sy, z) &&
          inCounty(pr, x + w, y + h, sx, sy, z) && open(x, y, w, h);
      };
      const spot = spots[pr.id];
      if (spot && spot.row === row && spot.form >= 0 &&
          (M.viewMoved || Math.abs(Math.log(z / spot.z)) < 0.12)) {
        const x = c[0] + spot.dx * dpr, y = c[1] + spot.dy * dpr;
        if (fits(x, y, forms[spot.form])) {
          accept(row, forms[spot.form][0], x, y, forms[spot.form][1]);
          continue;
        }
      }
      const going = spot && spot.row === row && spot.form < 0 ? spot : null;
      if (going && !going.next) {
        // no place was free: looked at again once the view rests elsewhere
        if (going.state === state) continue;
        if (M.viewMoved) { unfinished = true; continue; }
      }
      if (triesLeft <= 0) { unfinished = true; continue; }
      let found = null, next = null;
      // a search cut short goes on where it stopped while the map moves under it
      const resumes = !!going && !!going.next && going.z === z, from = resumes ? going.next : [0, 0];
      // the view the search began in: one that ends in another is made again at rest
      const began = resumes ? going.state : state;
      const places = rings(), name = FB.mapLabels.countyBox(M.ctx, pr, c[0], c[1], z);
      // the whole row, clear of the county's own name if it can be, before one icon alone
      for (let t = from[0]; t < ICON_TRIES.length && !found && !next; t++) {
        const f = ICON_TRIES[t][0], clear = ICON_TRIES[t][1];
        const h = half * forms[f][1], w = h * forms[f][0].length;
        for (let n = t === from[0] ? from[1] : 0; n < places.length; n++) {
          if (triesLeft <= 0) { next = [t, n]; unfinished = true; break; }
          triesLeft--;
          O.stats.tries++;
          const x = c[0] + places[n][0] * dpr, y = c[1] + places[n][1] * dpr;
          if (clear && x - w < name[2] && x + w > name[0] && y - h < name[3] && y + h + tail > name[1]) continue;
          if (!fits(x, y, forms[f])) continue;
          found = { row:row, form:f, dx:places[n][0], dy:places[n][1], z:z };
          accept(row, forms[f][0], x, y, forms[f][1]);
          break;
        }
      }
      spots[pr.id] = found || { row:row, form:-1, state:began, next:next, z:z };
    }
  }
  function paintIcons(ctx) {
    const dpr = FB.map.dpr, width = FB.map.canvas.width, height = FB.map.canvas.height;
    let count = 0;
    for (let i = 0; i < icons.length; i++) {
      const box = icons[i], r = box.row;
      if (box[2] < 0 || box[3] < 0 || box[0] > width || box[1] > height) continue;
      for (let n = 0; n < r.list.length; n++) {
        const x = r.x + (n - (r.list.length - 1) / 2) * r.half * 2;
        FB.mapIcons.draw(ctx, 'resource', r.list[n].id, x, r.y, r.size, dpr);
        FB.mapIcons.level(ctx, r.list[n].level, x, r.y + r.size / 2 + 3.2 * dpr, dpr);
        count++;
      }
    }
    O.stats.icons = count;
  }

  /* ---------- weather signs ----------
     One sign for each front, at its deepest place, chosen over the whole
     world for a band of zooms. Everything else on the map comes first: a
     sign moves to a free place nearby or is left out. */
  function signClass(k) { return k < 2 ? 0 : k < 6 ? 1 : 2; }
  function signFronts(s, cls, k) {
    let step = 8;
    while (step * k < SIGN_STEP[cls]) step *= 1.4;
    const key = cls + ':' + step;
    if (s.signs[key]) return s.signs[key];
    // smaller squares nearer, so a small front beside a deep one is not missed
    const kinds = look().kinds, side = cls ? step / 2 : step;
    const W = s.W, H = s.H, kindOf = s.kind, depth = s.depth, count = s.ids.length + 1;
    const cols = Math.ceil(W * CELL / side), signed = [false];
    s.ids.forEach(function (id) { signed.push(!!(kinds[id] && kinds[id].wash)); });
    const colOf = new Int32Array(W);
    for (let x = 0; x < W; x++) colOf[x] = Math.floor(x * CELL / side) * count;
    // the deepest cell of each kind in each square, as its index + 1
    const best = new Int32Array(cols * Math.ceil(H * CELL / side) * count);
    for (let y = 0, i = 0; y < H; y++) {
      const row = Math.floor(y * CELL / side) * cols * count;
      for (let x = 0; x < W; x++, i++) {
        const kind = kindOf[i];
        if (!kind || !signed[kind]) continue;
        const square = row + colOf[x] + kind, held = best[square];
        if (!held || depth[i] > depth[held - 1]) best[square] = i + 1;
      }
    }
    const list = [], reach = Math.pow(SIGN_REACH[cls] * step / (SIGN_STEP[cls] * 1.35), 2), deepest = [];
    for (let q = 0; q < best.length; q++) if (best[q]) deepest.push(best[q] - 1);
    deepest.sort(function (a, b) {
      return depth[b] - depth[a] || a - b;
    }).forEach(function (i) {
      const x = i % s.W, wx = x * CELL + 2, wy = (i - x) / s.W * CELL + 2, kind = s.kind[i];
      const near = list.some(function (q) {
        return q.kind === kind && (q.x - wx) * (q.x - wx) + (q.y - wy) * (q.y - wy) < reach;
      });
      if (!near) list.push({ kind:kind, id:s.ids[kind - 1], x:wx, y:wy, depth:s.depth[i], places:null });
    });
    s.signs[key] = { step:step, reach:reach, list:list };
    return s.signs[key];
  }
  // how deep a place must lie in its weather for a full sign, or a small one
  function signDepth(cls, small, k) {
    return (SIGN_PX[cls] * (small ? 0.75 * 0.36 : 0.5) + (small || !cls ? 0 : 5)) / (CELL * k);
  }
  // other deep places near a front's sign, deepest first
  function signPlaces(s, front, step, apart) {
    if (front.places) return front.places;
    const unit = Math.max(1, Math.round(step / CELL / 14)), r = Math.floor(step / CELL / 2);
    const cx = Math.floor(front.x / CELL), cy = Math.floor(front.y / CELL), all = [];
    for (let y = Math.max(0, cy - r); y <= Math.min(s.H - 1, cy + r); y += unit) {
      for (let x = Math.max(0, cx - r); x <= Math.min(s.W - 1, cx + r); x += unit) {
        const i = y * s.W + x;
        if (s.kind[i] === front.kind) all.push({ x:x * CELL + 2, y:y * CELL + 2, depth:s.depth[i] });
      }
    }
    all.sort(function (a, b) { return b.depth - a.depth || a.y - b.y || a.x - b.x; });
    const list = front.places = [front];
    for (let i = 0; i < all.length && list.length <= SIGN_PLACES; i++) {
      const p = all[i];
      if (list.every(function (q) {
        return Math.abs(q.x - p.x) >= apart || Math.abs(q.y - p.y) >= apart;
      })) list.push(p);
    }
    return list;
  }
  function paintSigns(ctx, sx, sy, z) {
    O.stats.signs = 0;
    if (!season || !weatherShown()) return;
    const M = FB.map, dpr = M.dpr, k = z / dpr, cls = signClass(k);
    const width = M.canvas.width, height = M.canvas.height, size = SIGN_PX[cls] * dpr;
    const fronts = signFronts(season, cls, k), busy = markBoxes(sx, sy, z).concat(coverBoxes());
    // full size well inside its weather, else a smaller sign in a narrow place
    const sizes = cls ? [1, 0.75] : [1], margin = fronts.step * z / 2, placedAt = [];
    const crowded = function (kind, place) {
      return placedAt.some(function (q) {
        return q.kind === kind && (q.x - place.x) * (q.x - place.x) + (q.y - place.y) * (q.y - place.y) < fronts.reach;
      });
    };
    for (let i = 0; i < fronts.list.length; i++) {
      const front = fronts.list[i], X = (front.x - sx) * z, Y = (front.y - sy) * z;
      if (X < -margin || Y < -margin || X > width + margin || Y > height + margin) continue;
      let placed = false;
      for (let n = 0; n < sizes.length && !placed; n++) {
        const px = size * sizes[n], h = px / 2 + 1.5 * dpr;
        const need = signDepth(cls, n, k);
        if (front.depth < need) continue;
        // its own place first; the others are only looked for once that one is taken
        let places = front.places || [front];
        for (let p = 0; p < places.length || !front.places; p++) {
          if (p === places.length) {
            places = signPlaces(season, front, fronts.step, SIGN_PX[cls] * 0.35 / k);
            if (p === places.length) break;
          }
          if (places[p].depth < need) break;
          const x = (places[p].x - sx) * z, y = (places[p].y - sy) * z;
          // a sign that has to move stays on the screen
          if (p && (x < h || y < h || x > width - h || y > height - h)) continue;
          if (hits(busy, x - h, y - h, x + h, y + h) || !FB.mapLabels.free(x - h, y - h, x + h, y + h) ||
              crowded(front.kind, places[p])) continue;
          placed = true;
          placedAt.push({ kind:front.kind, x:places[p].x, y:places[p].y });
          busy.push([x - h, y - h, x + h, y + h]);
          if (x + h > 0 && y + h > 0 && x - h < width && y - h < height) {
            FB.mapIcons.draw(ctx, 'weather', front.id, x, y, px, dpr);
            O.stats.signs++;
          }
          break;
        }
      }
    }
  }
  /* Above names and below hosts: icons, then signs in the room left. */
  O.over = function (ctx, sx, sy, z) {
    if (!live()) { O.stats.icons = O.stats.signs = 0; return; }
    paintIcons(ctx);
    paintSigns(ctx, sx, sy, z);
    if (weatherShown()) lookAround();
  };

  /* ---------- memory ---------- */
  O.canvases = function () {
    const list = wash && wash.width ? [{ name:'mapOverlays.wash', canvas:wash }] : [];
    if (simple) list.push({ name:'mapOverlays.backdrop', canvas:simple.canvas });
    return list.concat(FB.mapIcons.canvases());
  };
  O.bytes = function () {
    return (wash ? wash.width * wash.height * 4 : 0) + FB.mapIcons.bytes() +
      (simple ? simple.canvas.width * simple.canvas.height * 4 : 0);
  };
})();
