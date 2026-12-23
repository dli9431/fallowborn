/* Fallowborn: weather and county resources on the map (FB.mapOverlays).

   Two map views color the counties by this season's weather or by their
   strongest resource. They only replace the realm colors that
   FB.map.countyLayers hands to both map renderers, so choosing one costs the
   same as an ownership change.

   The weather overlay lies on top of any view: a wash for the weather of the
   day and a sign for each of its fronts. Both are elements of their own above
   the map. The wash is two canvases at a quarter of the world grid that the
   browser stretches and fades, and each sign a small canvas; a frame only
   says where they stand, and a change of weather draws no frame at all. The
   Weather view shows the signs of the season instead, and no wash.
   Resource icons stand in the Resources view, and on every view at close
   zoom. Panning copies finished pictures and paints nothing.

   The next step of the day's weather, or a new season in the Weather view, is
   prepared in short slices between frames while the old one stays up. Nothing
   is prepared while the game fast-forwards: what comes first after it finds
   the day that is then current.

   The looks are data (data/map_overlays.js, FBDATA.dayWeatherKinds, and the
   tint of each weather and resource kind); the pictures are in
   js/map_icons.js. Pure presentation: everything is read from js/weather.js
   and FB.countyResourcesAt, nothing is saved, and no simulation or random
   draw reads or feeds it. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const CELL = 4;              // world cells per wash pixel, each way
  const SITE_Z_DETAIL = 12;    // zoom of the close map (js/mapview.js)
  /* by zoom class (far, middle, close): sign size, the square of the world
     that may hold one sign of a kind, and the least distance between two
     signs of a kind, in CSS pixels */
  const SIGN_PX = [23, 28, 32], SIGN_STEP = [110, 170, 270], SIGN_REACH = [70, 165, 210];
  const SIGN_SCALES = [1, 0.75]; // the smaller one for a narrow place, but not far out
  const SIGN_PLACES = 80;      // other places a sign may move to
  // signs that move at a time, of how many pictures and sizes, and pictures painted in one step
  const MOVE_MOST = 12, MOVE_KINDS = 6, MOVE_PAINTS = 2;
  const ICON_PX = [19, 22, 24];
  const ICON_REACH = [62, 50]; // far and middle: one icon per resource within this
  const ICON_GAP = 30;         // and between icons of different resources
  // icon places tried per animation frame while the view moves, and once it rests
  const MOVING_TRIES = 100, RESTING_TRIES = 1500, RESTING_MS = 150;
  const SHIFT_MOST = 1;        // more world cells than the edge shift moves a point (js/map_paint.js)

  /* paints: how many days or seasons of weather were prepared; changes: how
     often another day was put on the map; copies: pictures of moving signs */
  const O = { view:null,
    stats:{ paints:0, changes:0, slices:0, slowestSlice:0, recolors:0, signs:0, icons:0, tries:0, copies:0 } };
  FB.mapOverlays = O;
  const calm = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
  function own(object, key) { return !!object && Object.prototype.hasOwnProperty.call(object, key); }

  /* ---------- the look ---------- */
  const COLOR = /^#[0-9a-fA-F]{6}$/;
  let compiled = null;
  function look() {
    const source = FBDATA.mapOverlays || {}, dayKinds = FBDATA.dayWeatherKinds;
    if (compiled && compiled.source === source && compiled.dayKinds === dayKinds) return compiled;
    const weather = plain(source.weather) ? source.weather : {}, kinds = {};
    Object.keys(weather.kinds || {}).forEach(function (id) {
      const def = weather.kinds[id];
      kinds[id] = { sign:!!def.sign, wash:def.wash ? FB.hexToRgb(def.wash) : null, land:def.land || 0 };
    });
    const resources = plain(source.resources) ? source.resources : {}, rank = {};
    (resources.rarity || []).forEach(function (id, i) { rank[id] = i; });
    compiled = { source:source, dayKinds:dayKinds, kinds:kinds, days:dayLooks(dayKinds, kinds),
      weatherStrength:weather.strength, fadeMs:weather.fadeMs || 0,
      selected:plain(weather.selected) ? weather.selected : { realm:1, county:1 },
      strength:resources.strength || [], none:FB.hexToRgb(resources.none || '#a39d90'),
      noneStrength:resources.noneStrength, rank:rank };
    return compiled;
  }
  /* The looks a county can have on a day, a list whose places the fields of
     the day hold: grain picks the unevenness, so that what lies keeps the one
     it fell with. A kind that lies shows through a day that is only on the
     ground too (no wash over the sea) and weaker there. A calm day shows
     nothing, except in a season whose look has a wash for it. sign is the
     picture that stands in it, if any. of(day, lies, season) gives the place,
     from 1, or 0. */
  function dayLooks(dayKinds, kinds) {
    const list = [], places = {}, ids = plain(dayKinds) ? Object.keys(dayKinds) : [];
    function add(key, sign, rgb, land, sea, grain) {
      places[key] = list.push({ sign:sign, wash:rgb, land:land || 0, sea:sea || 0, grain:grain });
    }
    ids.forEach(function (id, n) {
      const def = dayKinds[id];
      if (def.wash) add(id, def.icon, FB.hexToRgb(def.wash), def.land, def.sea, n);
    });
    ids.forEach(function (id, n) {
      const def = dayKinds[id];
      if (!def.wash || !plain(def.lying)) return;
      ids.forEach(function (day) {
        const own = dayKinds[day].wash ? dayKinds[day].land || 0 : 0;
        if (day !== id && !dayKinds[day].sea && (def.lying.land || 0) > own) {
          add(day + ' ' + id, own ? dayKinds[day].icon : null, FB.hexToRgb(def.wash), def.lying.land, def.lying.sea, n);
        }
      });
    });
    Object.keys(kinds).forEach(function (id, n) {
      if (kinds[id].wash) add('calm ' + id, kinds[id].sign ? id : null, kinds[id].wash, kinds[id].land, 0, ids.length + n);
    });
    return { list:list, of:function (day, lies, season) {
      return (lies && places[day + ' ' + lies]) || places[day] || places['calm ' + season] || 0;
    } };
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
    Object.keys(table.weather.kinds).forEach(function (id) {
      const def = table.weather.kinds[id], label = 'mapOverlays weather ' + id;
      if (!own(FBDATA.weatherKinds, id)) errors.push(label + ' is not a weather kind.');
      if (!plain(def)) { errors.push(label + ' must be an object.'); return; }
      Object.keys(def).forEach(function (field) {
        if (['sign', 'wash', 'land'].indexOf(field) < 0) errors.push(label + ' has unknown field ' + field + '.');
      });
      if (def.sign !== undefined && typeof def.sign !== 'boolean') errors.push(label + ' sign must be true or false.');
      if (def.wash === undefined) {
        if (def.land !== undefined) errors.push(label + ' needs a wash color for its land.');
        return;
      }
      if (!COLOR.test(def.wash)) errors.push(label + ' wash must be a #rrggbb color.');
      share(def.land, label + ' land');
    });
    const fade = table.weather.fadeMs;
    if (typeof fade !== 'number' || !(fade >= 0) || fade > 5000) {
      errors.push('mapOverlays weather fadeMs must be a number from 0 to 5000.');
    }
    if (!plain(table.weather.selected)) errors.push('mapOverlays weather needs selected with realm and county.');
    else ['realm', 'county'].forEach(function (field) {
      share(table.weather.selected[field], 'mapOverlays weather selected ' + field);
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
    if (live()) syncLayers();
    if (FB.map) FB.map.request();
  };
  function weatherShown() { return O.view === 'weather' || O.weatherOn(); }
  /* A view whose colors are a key of their own (weather, resources, market
     prices) keeps them clean: no wash. */
  function keyedView() { return !!O.view || !!FB.map.marketGood; }

  /* Choose the county colors: 'weather', 'resources' or null for realms. */
  O.setView = function (view) {
    view = view === 'weather' || view === 'resources' ? view : null;
    if (view === O.view) return;
    O.view = view;
    if (live()) syncLayers();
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
    if (O.view === 'weather') colored = dueKey();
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

  /* ---------- what is prepared: the days and the season ----------
     A field holds the weather of one step of the days: its wash, and which
     sign belongs where. shown is the one on the map, ready the next one,
     worked out ahead of its day. The Weather view colors the counties by the
     season, so its signs have a field of the season instead (season). One
     field is prepared at a time (job), in slices of a few milliseconds. */
  // later: the new colors of a new season, each step a task of its own; colored: the season painted
  let season = null, shown = null, ready = null, job = null, timer = null, later = [], colored = null;

  function sameWorld(s) { return !!s && s.world === FB.world && s.state === FB.state; }
  /* The key of the field due now: the number of a step of the day's weather,
     the name of a season, or null for none. */
  function dueKey() {
    const d = FB.state.date;
    return O.view === 'weather' ? 'season ' + (d.year * 4 + d.season) : O.weatherOn() ? FB.dayWeatherStep(d) : null;
  }
  // the field on the map
  function fieldShown() {
    const s = O.view === 'weather' ? season : O.weatherOn() ? shown : null;
    return sameWorld(s) ? s : null;
  }
  function stopJob() {
    job = null; later = [];
    if (timer !== null) { clearTimeout(timer); timer = null; }
  }
  /* Forget everything prepared: another campaign, or canvases the browser
     dropped. The next frame starts again. */
  O.reset = function () {
    stopJob();
    season = colored = null; rows = null; anyWeather = null; compiled = null; picked = null; spots = {}; grid = null;
    dropWash();
    dropSigns();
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

  /* The world in cells of the wash: the county of each (its place from 1, 0
     for water), how much land is around it, and scratch fields that every
     preparation uses again. */
  let grid = null;
  function gridOf(w) {
    if (grid && grid.world === w) return grid;
    const W = Math.ceil(w.W / CELL), H = Math.ceil(w.H / CELL), N = W * H;
    grid = { world:w, W:W, H:H, county:new Uint16Array(N), soft:new Float32Array(N), line:new Float32Array(N),
      look:new Uint8Array(N), near:new Float32Array(N), wide:new Float32Array(N), sum:new Float32Array(N * 4) };
    for (let y = 0; y < H; y++) {
      const row = Math.min(w.H - 1, y * CELL + 2) * w.W;
      for (let x = 0; x < W; x++) {
        const v = w.grid[row + Math.min(w.W - 1, x * CELL + 2)];
        if (!v) continue;
        grid.county[y * W + x] = v;
        grid.soft[y * W + x] = 1;
      }
    }
    blur(grid.soft, grid.line, W, H, 1);
    blur(grid.soft, grid.line, W, H, 1);
    return grid;
  }
  /* Give every cell its county's place in a list of looks, from 1, and the
     number of its sign; the places that came up. */
  function spread(s, list, placeOf) {
    const g = gridOf(s.world), county = g.county, found = [];
    const of = s.world.provs.map(function (pr) { return pr.wasteland ? 0 : placeOf(pr); });
    const signs = [0].concat(list.map(function (def) {
      if (!def.sign || !FB.mapIcons.has('weather', def.sign)) return 0;
      const at = s.ids.indexOf(def.sign);
      return at < 0 ? s.ids.push(def.sign) : at + 1;
    }));
    for (let k = 0; k < county.length; k++) {
      const value = g.look[k] = county[k] ? of[county[k] - 1] : 0;
      s.kind[k] = signs[value];
      if (value) found[value] = true;
    }
    return found;
  }

  /* The slices that prepare one field. */
  function fieldSteps(s) {
    const steps = [function () { gridOf(s.world); }];
    return steps.concat(typeof s.key === 'number' ? daySteps(s) : seasonSteps(s), signSteps(s));
  }
  function seasonSteps(s) {
    return [function () {
      const kinds = look().kinds, ids = Object.keys(kinds).filter(function (id) { return kinds[id].sign; });
      spread(s, ids.map(function (id) { return { sign:id }; }), function (pr) {
        return ids.indexOf(FB.weatherAt(s.state, pr.id)) + 1;
      });
    }];
  }
  /* The slices of a day end with a picture of the wash that is painted into
     its canvas when its day comes. */
  function daySteps(s) {
    const looks = look().days, steps = [];
    const seasons = s.key / FBDATA.dayWeather.steps, year = Math.floor(seasons / 4);
    const inYear = Math.floor(seasons) - year * 4;
    steps.push(function () {
      const found = spread(s, looks.list, function (pr) {
        const day = FB.dayWeatherKindAt(s.state, pr.id, s.key);
        return day ? looks.of(day, FB.snowLiesAt(s.state, pr.id, s.key),
          FB.weatherKindAt(s.state, pr.id, year, inYear)) : 0;
      });
      gridOf(s.world).sum.fill(0);
      const more = [];
      found.forEach(function (yes, value) { more.push.apply(more, washSteps(s, value, looks.list[value - 1])); });
      s.steps.unshift.apply(s.steps, more);
    });
    steps.push(function () {
      if (!wash) makeWash();
      const N = s.W * s.H, sum = gridOf(s.world).sum;
      const img = wash.canvases[0].getContext('2d').createImageData(s.W, s.H), data = img.data;
      for (let k = 0; k < N; k++) {
        const a = sum[k * 4 + 3];
        if (a < 0.004) continue;
        data[k * 4] = sum[k * 4] / a;
        data[k * 4 + 1] = sum[k * 4 + 1] / a;
        data[k * 4 + 2] = sum[k * 4 + 2] / a;
        data[k * 4 + 3] = Math.min(0.8, a) * 255;
      }
      s.image = img;
    });
    return steps;
  }
  /* The slices that add the wash of one look to the sum. */
  function washSteps(s, value, def) {
    const g = gridOf(s.world), W = g.W, H = g.H, N = W * H, near = g.near, wide = g.wide, sum = g.sum;
    function mark(field) { for (let k = 0; k < N; k++) field[k] = g.look[k] === value ? 1 : 0; }
    const steps = [function () {
      mark(near);
      blur(near, g.line, W, H, 1);
      blur(near, g.line, W, H, 1);
    }];
    if (def.sea > 0) steps.push(function () {
      mark(wide);
      blur(wide, g.line, W, H, 4);
      blur(wide, g.line, W, H, 3);
    });
    steps.push(function () {
      for (let y = 0, k = 0; y < H; y++) {
        for (let x = 0; x < W; x++, k++) {
          // softened edges on land, a wider reach over the water beside it
          const cover = g.county[k] ? Math.min(1, near[k] / Math.max(0.3, g.soft[k])) * def.land
            : def.sea > 0 ? Math.min(1, wide[k] * 2.4) * def.sea : 0;
          if (!cover) continue;
          // uneven, like broken cloud
          const a = cover * (0.74 + 0.52 * FB.noise2(x / 5.5 + def.grain * 9, y / 4.2));
          sum[k * 4] += def.wash[0] * a;
          sum[k * 4 + 1] += def.wash[1] * a;
          sum[k * 4 + 2] += def.wash[2] * a;
          sum[k * 4 + 3] += a;
        }
      }
    });
    return steps;
  }

  /* The slices that find the places of the signs. */
  function signSteps(s) {
    const W = s.W, H = s.H, N = W * H, steps = [];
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
    // the signs of the view as it stands, so that a change only has to put them up
    steps.push(function () {
      const M = FB.map, k = M.zoom / M.dpr, cls = signClass(k), step = signStep(cls, k), made = {}, more = [];
      const margin = step / 2, right = M.viewX + M.canvas.width / M.zoom, below = M.viewY + M.canvas.height / M.zoom;
      signFronts(s, cls, step).forEach(function (front) {
        const n = signScale(cls, front.depth, k), name = front.id + n;
        if (!made[name] && n >= 0) {
          made[name] = true;
          more.push(function () {
            FB.mapIcons.draw(null, 'weather', front.id, 0, 0, SIGN_PX[cls] * SIGN_SCALES[n] * M.dpr, M.dpr);
          });
        }
        if (front.x > M.viewX - margin && front.x < right + margin && front.y > M.viewY - margin && front.y < below + margin) {
          more.push(function () { signPlaces(s, front, step, SIGN_PX[cls] * 0.35 / k); });
        }
      });
      s.steps.unshift.apply(s.steps, more);
    });
    return steps;
  }
  /* kind holds the number of each cell's sign, from 1, its picture being
     ids[number - 1]; signs the fronts by zoom band. */
  function startField(key) {
    const w = FB.world, W = Math.ceil(w.W / CELL), H = Math.ceil(w.H / CELL);
    job = { world:w, state:FB.state, key:key, W:W, H:H, ids:[], kind:new Uint8Array(W * H),
      depth:new Float32Array(W * H), signs:{}, image:null };
    job.steps = fieldSteps(job);
    runSlices();
  }
  function runSlices() { if (timer === null) timer = setTimeout(slice, 0); }
  function slice() {
    timer = null;
    const started = now();
    if (later.length) {
      later.shift()();
      O.stats.slowestSlice = Math.max(O.stats.slowestSlice, now() - started);
      if (!later.length) FB.map.request();
      if (later.length || job) runSlices(); else keepUp();
      return;
    }
    if (!job) return;
    if (!live() || !sameWorld(job) || (FB.game && FB.game.fastForwarding)) {
      // the next frame that may prepare one starts over with the day it finds
      stopJob();
      if (FB.map && live()) FB.map.request();
      return;
    }
    job.steps.shift()();
    O.stats.slices++;
    O.stats.slowestSlice = Math.max(O.stats.slowestSlice, now() - started);
    if (job.steps.length) { runSlices(); return; }
    const done = job;
    job = null;
    O.stats.paints++;
    if (typeof done.key === 'number') ready = done;
    else {
      season = done;
      if (O.view === 'weather' && colored !== dueKey()) later = seasonColors();
      if (later.length) runSlices(); else FB.map.request();
    }
    keepUp();
    syncLayers();
  }
  /* Show the weather of today once it is ready, and prepare what comes next:
     today, then the next step, or the season in the Weather view. A
     preparation whose day has passed is given up for the newest. A day asks
     for no frame of the map. */
  function keepUp() {
    if (!live() || (FB.game && FB.game.fastForwarding)) return;
    if (!sameWorld(shown)) shown = null;
    if (!sameWorld(ready)) ready = null;
    const due = dueKey();
    if (due === null) return;
    if (ready && ready.key === due) { const s = ready; ready = null; showDay(s); }
    const up = fieldShown();
    let next = due;
    if (up && up.key === due) {
      if (up === season) return;
      next = due + 1;
      if (ready && ready.key === next) return;
    }
    if (job && sameWorld(job) && job.key === next) return;
    startField(next);
  }
  /* The date may have moved on (js/ui_topbar.js, with the date it shows). The
     map may draw no frame for a day, so the wash does not wait for one. */
  O.day = function () {
    keepUp();
    syncLayers();
  };
  /* The new county colors of the Weather view, painted before the frame that
     shows them, so that the frame stays short. */
  function seasonColors() {
    const steps = FB.map.ownerOf ? FB.map.recolorSteps() : null;
    if (!steps) return [function () { recolor(true); }];
    O.stats.recolors++;
    return steps;
  }
  O.pending = function () { return !!job || later.length > 0; };
  /* Prepare what is due now instead of in slices. */
  O.finish = function () {
    if (!live()) return;
    keepUp();
    while (job || later.length) {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      slice();
    }
    if (timer !== null) { clearTimeout(timer); timer = null; }
    thinNow();
    if (waitTimer !== null) signsAtRest();
    syncLayers();
  };
  /* Called at the start of every frame: notices a new season, a new day and
     changed resources. Paints nothing. */
  O.frame = function () {
    marks = null;
    if (!live()) { showLayers(); return; }
    if (FB.game && FB.game.fastForwarding) return;
    drawing = true;
    try { keepUp(); } finally { drawing = false; }
    // a new selection: the wash follows in a task of its own, after this frame
    if (thinTimer === null && washStale()) thinTimer = setTimeout(thinNow, 0);
    syncLayers();
    if (O.view === 'resources') {
      const before = rows;
      if (before && resourceRows() !== before && before.world === FB.world) recolor();
    }
  };

  /* ---------- the wash over the map ----------
     The wash lies in an element of its own right above the map canvas, and
     the browser stretches it: a frame says where the world stands (placeWash)
     and draws nothing for it. It has two canvases, one for the weather on the
     map and one for the next, and the browser does the whole fade between
     them. The layer adds the two up (css/style.css), so weather that stays
     keeps its strength on the way. The element exists as long as the overlay
     is switched on. */
  let wash = null, washPlace = '';
  function makeWash() {
    const map = FB.map.canvas, g = gridOf(FB.world);
    wash = { layer:document.createElement('div'), canvases:[], front:0 };
    for (let i = 0; i < 2; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = g.W; canvas.height = g.H;
      canvas.style.transform = washPlace;
      canvas.style.opacity = '0';
      wash.canvases.push(canvas);
      wash.layer.appendChild(canvas);
    }
    wash.layer.id = 'map-weather';
    wash.layer.setAttribute('aria-hidden', 'true');
    wash.layer.style.display = 'none';
    if (map.parentNode) map.parentNode.insertBefore(wash.layer, map.nextSibling); // below the signs
  }
  function dropWash() {
    shown = ready = thinned = null;
    if (!wash) return;
    if (wash.layer.parentNode) wash.layer.parentNode.removeChild(wash.layer);
    wash.canvases.forEach(function (canvas) { canvas.width = 0; canvas.height = 0; });
    wash = null;
  }
  function showLayers() {
    const s = live() ? fieldShown() : null;
    function show(layer, on) {
      const how = on ? 'block' : 'none';
      if (layer.style.display !== how) layer.style.display = how;
    }
    if (wash) show(wash.layer, !!s && s === shown && !keyedView());
    if (signLayer) show(signLayer.box, !!s);
    keepMoving();
    FB.mapIcons.wake();
  }
  /* How long the change to a step takes: as long as the shorter steps last at
     the game's speed, so that one fade ends before the next begins. None after
     a skip or a load, on a hidden page, or with reduced motion. */
  function fadeTime(s) {
    if (!shown || s.key !== shown.key + 1 || document.hidden || (calm && calm.matches)) return 0;
    const game = FB.game, dayMs = game && game.SPEEDS ? game.SPEEDS[game.speedIdx] : 0;
    return Math.min(look().fadeMs, dayMs * Math.max(1, Math.floor(90 / FBDATA.dayWeather.steps)));
  }
  /* The wash gives way to the selection: it is thinner over the realm of the
     selected county and over its enemies, which the map shows in red, and
     thinnest over that county. A field keeps its picture
     at full strength, so a new selection only puts it up again. thinned is
     the share of the wash each cell keeps, with softened edges, and what it
     was worked out for; washFor the selection the wash on the map shows. */
  let thinned = null, washFor = null, thinTimer = null;
  function selection() {
    const M = FB.map;
    return { id:M.selected || null, members:M.selected && M.focusGroupActive ? M.focusMembers : null };
  }
  // FB.map.select makes a new list of members when the enemies change too
  function sameSelection(a, b) { return !!a && a.id === b.id && a.members === b.members; }
  function thinning(now) {
    const pr = now.id && FB.world.byId[now.id], g = gridOf(FB.world), kept = look().selected;
    if (!pr) return null;
    if (thinned && thinned.grid === g && thinned.kept === kept && sameSelection(thinned.on, now)) return thinned.field;
    const field = thinned && thinned.grid === g ? thinned.field : new Float32Array(g.county.length);
    // by the number of the county, 0 being water
    const shares = [1].concat(FB.world.provs.map(function (p, i) {
      return p === pr ? kept.county : now.members && FB.map.inFocus(i) ? kept.realm : 1;
    }));
    for (let k = 0; k < field.length; k++) field[k] = shares[g.county[k]];
    blur(field, g.line, g.W, g.H, 1);
    blur(field, g.line, g.W, g.H, 1);
    thinned = { grid:g, kept:kept, on:now, field:field };
    return field;
  }
  function putWash(canvas, image) {
    const ctx = canvas.getContext('2d'), now = selection(), field = thinning(now);
    let picture = image;
    if (field) {
      picture = ctx.createImageData(image.width, image.height);
      const data = picture.data;
      data.set(image.data);
      for (let k = 0, i = 3; k < field.length; k++, i += 4) if (data[i]) data[i] *= field[k];
    }
    ctx.putImageData(picture, 0, 0);
    washFor = now;
  }
  function washStale() {
    return !!wash && sameWorld(shown) && !!shown.image && !sameSelection(washFor, selection());
  }
  function thinNow() {
    if (thinTimer !== null) { clearTimeout(thinTimer); thinTimer = null; }
    // the frame that ends a skip looks again
    if (live() && washStale() && !(FB.game && FB.game.fastForwarding)) putWash(wash.canvases[wash.front], shown.image);
  }
  function showDay(s) {
    if (!wash || wash.canvases[0].width !== s.W || wash.canvases[0].height !== s.H) {
      dropWash();
      makeWash();
    }
    const ms = fadeTime(s), old = wash.canvases[wash.front], next = wash.canvases[1 - wash.front];
    putWash(next, s.image);
    /* Each canvas comes in and goes out in turn, so the name of its animation
       changes every time and starts it, without a layout of the page. */
    next.style.opacity = '1';
    next.style.animation = ms ? 'map-weather-in ' + ms + 'ms linear' : 'none';
    old.style.opacity = '0';
    old.style.animation = ms ? 'map-weather-out ' + ms + 'ms linear' : 'none';
    wash.front = 1 - wash.front;
    shown = s;
    O.stats.changes++;
    signsNow(ms);
  }
  /* Called at the end of every frame with its view: the corner of the world on
     the canvas and the canvas pixels of a world cell. Moves the wash, and puts
     up the signs the frame found places for (O.over). */
  O.placeLayers = function (sx, sy, z) {
    const found = foundSigns;
    foundSigns = null;
    O.placeWash(sx, sy, z);
    if (found) putSigns(found.list, sx, sy, z, found.ms);
  };
  O.placeWash = function (sx, sy, z) {
    const k = z / FB.map.dpr;
    const place = 'matrix(' + [k * CELL, 0, 0, k * CELL, -sx * k, -sy * k].join(',') + ')';
    if (place === washPlace) return;
    washPlace = place;
    if (wash) wash.canvases.forEach(function (canvas) { canvas.style.transform = place; });
  };
  /* Switched off, the weather holds no canvases: on a phone their bytes can
     decide how sharp the map tiles are. Switched on, it is prepared again. */
  function freeWeather() {
    if (!season && !job && !wash && !signLayer) return;
    stopJob();
    season = colored = null; grid = null;
    dropWash();
    dropSigns();
    FB.mapIcons.freeWeather();
  }
  function syncLayers() {
    if (!weatherShown()) freeWeather();
    else if (!O.weatherOn()) {
      // the Weather view alone, which shows the season
      if (job && typeof job.key === 'number') job = null;
      dropWash();
    }
    showLayers();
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
    const rise = FB.map.countyLabelPx(z), list = pickRows(k);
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
     sign moves to a free place nearby or is left out. One that stands keeps
     its place, in a moving view and through changes of the weather, as long
     as its own weather still covers it and nothing takes the room. While the
     view moves no other place is looked for (findSigns).

     Each sign is a small canvas of its own in a layer above the wash, placed
     from the corner of the world, so a pan only moves the layer. */
  function signClass(k) { return k < 2 ? 0 : k < 6 ? 1 : 2; }
  // the side of the square of the world that may hold one sign of a kind
  function signStep(cls, k) {
    let step = 8;
    while (step * k < SIGN_STEP[cls]) step *= 1.4;
    return step;
  }
  // the square of the least distance between two signs of a kind
  function signReach(cls, step) { return Math.pow(SIGN_REACH[cls] * step / (SIGN_STEP[cls] * 1.35), 2); }
  function signFronts(s, cls, step) {
    const key = cls + ':' + step;
    if (s.signs[key]) return s.signs[key];
    // smaller squares nearer, so a small front beside a deep one is not missed
    const side = cls ? step / 2 : step;
    const W = s.W, H = s.H, kindOf = s.kind, depth = s.depth, count = s.ids.length + 1;
    const cols = Math.ceil(W * CELL / side), colOf = new Int32Array(W);
    for (let x = 0; x < W; x++) colOf[x] = Math.floor(x * CELL / side) * count;
    // the deepest cell of each kind in each square, as its index + 1
    const best = new Int32Array(cols * Math.ceil(H * CELL / side) * count);
    for (let y = 0, i = 0; y < H; y++) {
      const row = Math.floor(y * CELL / side) * cols * count;
      for (let x = 0; x < W; x++, i++) {
        const kind = kindOf[i];
        if (!kind) continue;
        const square = row + colOf[x] + kind, held = best[square];
        if (!held || depth[i] > depth[held - 1]) best[square] = i + 1;
      }
    }
    const list = [], reach = signReach(cls, step), deepest = [];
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
    s.signs[key] = list;
    return list;
  }
  // how deep a place must lie in its weather for a full sign, or a small one
  function signDepth(cls, small, k) {
    return (SIGN_PX[cls] * (small ? 0.75 * 0.36 : 0.5) + (small || !cls ? 0 : 5)) / (CELL * k);
  }
  // the largest of SIGN_SCALES a place has the depth for, or -1
  function signScale(cls, depth, k) {
    return depth >= signDepth(cls, 0, k) ? 0 : cls && depth >= signDepth(cls, 1, k) ? 1 : -1;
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
  /* signs: what stands on the map, each { id, x, y, scale, cls, el, ... }, x and
     y being its place in the world and scale a place in SIGN_SCALES. leaving:
     the canvases of those that fade out. */
  let signs = [], signLayer = null, signView = null, leaving = [], leavingTimer = null;
  function dropLeaving() {
    if (leavingTimer !== null) { clearTimeout(leavingTimer); leavingTimer = null; }
    leaving.forEach(freeSign);
    leaving = [];
  }
  function freeSign(el) {
    if (el.parentNode) el.parentNode.removeChild(el);
    el.width = 0; el.height = 0;
  }
  function dropSigns() {
    if (moveTimer !== null) { clearTimeout(moveTimer); moveTimer = null; }
    stopWaiting();
    dropLeaving();
    signs.forEach(function (sign) { freeSign(sign.el); });
    signs = []; signView = foundSigns = null; O.stats.signs = 0;
    if (signLayer && signLayer.box.parentNode) signLayer.box.parentNode.removeChild(signLayer.box);
    signLayer = null;
  }
  /* The weather changed while the map draws no frame: its signs change in the
     view of the last one. Without one, or in a frame that is being drawn, that
     frame places them, with the fade left in signFade. */
  let signFade = 0, drawing = false;
  function signsNow(ms) {
    const M = FB.map, v = signView;
    signFade = ms;
    if (drawing) return;
    if (!v || v.x !== M.viewX || v.y !== M.viewY || v.z !== M.zoom || v.width !== M.canvas.width ||
        v.height !== M.canvas.height) { M.request(); return; }
    signFade = 0;
    marks = null;
    const found = findSigns(v.x, v.y, v.z, ms);
    marks = null;
    putSigns(found.list, v.x, v.y, v.z, found.ms);
  }
  /* In a crowded view a front can try a hundred places in vain. While the view
     moves, a new sign therefore stands at its front's own place or waits, and
     none is added while the player zooms: the next step moves it again. The
     search is made once the view rests, without a frame of the map. */
  let waitTimer = null, signZoom = 0;
  function stopWaiting() {
    if (waitTimer !== null) { clearTimeout(waitTimer); waitTimer = null; }
  }
  function signsAtRest() {
    stopWaiting();
    // the frame that ends a skip looks again
    if (live() && signView && !(FB.game && FB.game.fastForwarding)) signsNow(signFade);
  }
  /* What stands in a view, for putSigns: the list and the fade in ms. Touches no
     element, so that a frame can go on drawing. */
  let foundSigns = null;
  function findSigns(sx, sy, z, ms, moving) {
    const s = fieldShown(), M = FB.map, zooming = !!moving && z !== signZoom;
    signZoom = z;
    stopWaiting();
    if (!s) return { list:[], ms:0 };
    const dpr = M.dpr, k = z / dpr, cls = signClass(k);
    const width = M.canvas.width, height = M.canvas.height, size = SIGN_PX[cls] * dpr;
    const step = signStep(cls, k), reach = signReach(cls, step);
    const fronts = zooming ? [] : signFronts(s, cls, step), busy = markBoxes(sx, sy, z).concat(coverBoxes());
    // full size well inside its weather, else a smaller sign in a narrow place
    const scales = cls ? SIGN_SCALES.length : 1, margin = step * z / 2, next = [], served = [];
    let waits = zooming;
    const crowded = function (id, place) {
      return next.some(function (q) {
        return q.id === id && (q.x - place.x) * (q.x - place.x) + (q.y - place.y) * (q.y - place.y) < reach;
      });
    };
    const taken = function (x, y, h) {
      return hits(busy, x - h, y - h, x + h, y + h) || !FB.mapLabels.free(x - h, y - h, x + h, y + h);
    };
    const stand = function (sign, x, y, h) {
      next.push(sign);
      busy.push([x - h, y - h, x + h, y + h]);
    };
    const reachOf = Math.pow(step * 0.75, 2);
    signs.forEach(function (sign) {
      const at = Math.floor(sign.y / CELL) * s.W + Math.floor(sign.x / CELL), kind = s.kind[at];
      if (!kind || s.ids[kind - 1] !== sign.id) return;
      const x = (sign.x - sx) * z, y = (sign.y - sy) * z;
      if (x < -margin || y < -margin || x > width + margin || y > height + margin) return;
      const scale = sign.cls === cls ? sign.scale : cls && signScale(cls, s.depth[at], k) !== 0 ? 1 : 0;
      const h = size * SIGN_SCALES[scale] / 2 + 1.5 * dpr;
      if (taken(x, y, h) || crowded(sign.id, sign)) return;
      sign.scale = scale; sign.cls = cls;
      stand(sign, x, y, h);
      // it stands for the nearest front of its weather, which then gets no other
      let nearest = -1, least = reachOf;
      fronts.forEach(function (front, i) {
        const d = (front.x - sign.x) * (front.x - sign.x) + (front.y - sign.y) * (front.y - sign.y);
        if (front.kind === kind && !served[i] && d < least) { least = d; nearest = i; }
      });
      if (nearest >= 0) served[nearest] = true;
    });
    for (let i = 0; i < fronts.length; i++) {
      const front = fronts[i], X = (front.x - sx) * z, Y = (front.y - sy) * z;
      if (served[i] || X < -margin || Y < -margin || X > width + margin || Y > height + margin) continue;
      let ended = false; // it stands, or waits for the view to rest
      for (let n = 0; n < scales && !ended; n++) {
        const h = size * SIGN_SCALES[n] / 2 + 1.5 * dpr;
        const need = signDepth(cls, n, k);
        if (front.depth < need) continue;
        // its own place first; the others are only looked for once that one is taken
        let places = front.places || [front];
        for (let p = 0; p < places.length || !front.places; p++) {
          if (p && moving) { ended = waits = true; break; }
          if (p === places.length) {
            places = signPlaces(s, front, step, SIGN_PX[cls] * 0.35 / k);
            if (p === places.length) break;
          }
          if (places[p].depth < need) break;
          const x = (places[p].x - sx) * z, y = (places[p].y - sy) * z;
          // a sign that has to move stays on the screen
          if (p && (x < h || y < h || x > width - h || y > height - h)) continue;
          if (taken(x, y, h) || crowded(front.id, places[p])) continue;
          ended = true;
          stand({ id:front.id, x:places[p].x, y:places[p].y, scale:n, cls:cls, el:null, px:0, dpr:0, at:'',
            picture:0, moves:false }, x, y, h);
          break;
        }
      }
    }
    if (waits) waitTimer = setTimeout(signsAtRest, RESTING_MS);
    return { list:next, ms:ms };
  }
  /* Bring the layer to a list of signs: the new ones fade in and those that
     went fade out in ms milliseconds, or at once with 0. */
  function putSigns(next, sx, sy, z, ms) {
    const M = FB.map, dpr = M.dpr, width = M.canvas.width, height = M.canvas.height;
    if (!signLayer) {
      if (!next.length) return;
      const box = document.createElement('div'), world = document.createElement('div');
      box.id = 'map-weather-signs';
      box.setAttribute('aria-hidden', 'true');
      box.appendChild(world);
      const below = wash ? wash.layer : M.canvas;
      if (below.parentNode) below.parentNode.insertBefore(box, below.nextSibling);
      signLayer = { box:box, world:world, at:'', z:z };
    }
    // the places of those that fade out belong to one zoom
    if (ms || signLayer.z !== z) dropLeaving();
    signLayer.z = z;
    signs.forEach(function (sign) {
      if (next.indexOf(sign) >= 0) return;
      if (!ms) { freeSign(sign.el); return; }
      sign.el.style.opacity = '0';
      sign.el.style.animation = 'map-weather-out ' + ms + 'ms linear';
      leaving.push(sign.el);
    });
    if (ms && leaving.length) leavingTimer = setTimeout(dropLeaving, ms);
    signs = next;
    const at = 'translate(' + Math.round(-sx * z) / dpr + 'px,' + Math.round(-sy * z) / dpr + 'px)';
    if (at !== signLayer.at) { signLayer.at = at; signLayer.world.style.transform = at; }
    let count = 0, moving = 0;
    const loops = {};
    signs.forEach(function (sign) {
      const px = Math.round(SIGN_PX[sign.cls] * SIGN_SCALES[sign.scale] * dpr), full = FB.mapIcons.cellSize(px);
      const x = Math.round(sign.x * z - full / 2), y = Math.round(sign.y * z - full / 2), isNew = !sign.el;
      if (isNew) sign.el = document.createElement('canvas');
      if (sign.px !== px || sign.dpr !== dpr) {
        sign.px = px; sign.dpr = dpr;
        sign.el.width = sign.el.height = full; // clears it
        sign.el.style.width = sign.el.style.height = full / dpr + 'px';
        sign.picture = 0;
        holdStill(sign);
      }
      const place = 'translate(' + x / dpr + 'px,' + y / dpr + 'px)';
      if (place !== sign.at) { sign.at = place; sign.el.style.transform = place; }
      if (isNew) {
        if (ms) sign.el.style.animation = 'map-weather-in ' + ms + 'ms linear';
        signLayer.world.appendChild(sign.el);
      }
      const seen = x + full > sx * z && y + full > sy * z && x < sx * z + width && y < sy * z + height;
      const loop = sign.id + '.' + px;
      sign.moves = seen && moving < MOVE_MOST && (loops[loop] || Object.keys(loops).length < MOVE_KINDS);
      if (sign.moves) { loops[loop] = true; moving++; }
      else holdStill(sign);
      if (seen) count++;
    });
    O.stats.signs = count;
    showLayers();
  }
  /* The signs in view move, a few of them, in their own canvases only: a step
     of the loops draws no frame of the map. picture: the one of its loop a
     sign shows, or -1 for the still one. */
  let moveTimer = null, moveStep = 0;
  function holdStill(sign) {
    if (sign.picture === -1) return;
    const full = sign.el.width, ctx = sign.el.getContext('2d');
    sign.picture = -1;
    ctx.clearRect(0, 0, full, full);
    FB.mapIcons.draw(ctx, 'weather', sign.id, full / 2, full / 2, sign.px, sign.dpr);
  }
  function mayMove() {
    return !!signLayer && signLayer.box.style.display !== 'none' && live() &&
      signs.some(function (sign) { return sign.moves; }) && FB.mapIcons.mayMove();
  }
  function keepMoving() {
    if (mayMove()) {
      if (moveTimer === null) moveTimer = setTimeout(moveSigns, FB.mapIcons.STEP_MS);
    } else if (moveTimer !== null) {
      clearTimeout(moveTimer);
      moveTimer = null;
      signs.forEach(holdStill);
    }
  }
  function moveSigns() {
    if (mayMove()) {
      let paints = MOVE_PAINTS;
      moveStep++;
      signs.forEach(function (sign) {
        const picture = FB.mapIcons.loopPicture(sign.id, moveStep);
        if (!sign.moves || sign.picture === picture) return;
        const done = FB.mapIcons.drawLoop(sign.el.getContext('2d'), sign.id, picture, sign.px, paints > 0);
        if (!done) return;
        if (done < 0) { holdStill(sign); return; }
        if (done === 2) paints--;
        sign.picture = picture;
        O.stats.copies++;
      });
      moveTimer = null;
    }
    keepMoving();
  }
  O.moving = function () { return moveTimer !== null; };
  if (FB.mapIcons) FB.mapIcons.onMotionChange(function () { if (signLayer) keepMoving(); });
  /* The signs on the map, for tests: where each stands in the world, and its
     box in canvas pixels of the last view. */
  O.signList = function () {
    const v = signView;
    return !v ? [] : signs.map(function (sign) {
      const x = (sign.x - v.x) * v.z, y = (sign.y - v.y) * v.z, h = sign.px / 2;
      return { id:sign.id, x:sign.x, y:sign.y, box:[x - h, y - h, x + h, y + h] };
    });
  };
  /* Above names and below hosts: icons, then places for the signs in the room
     left, which go up at the end of the frame (O.placeLayers). */
  O.over = function (ctx, sx, sy, z) {
    foundSigns = null;
    if (!live()) { O.stats.icons = O.stats.signs = 0; return; }
    paintIcons(ctx);
    signView = { x:sx, y:sy, z:z, width:FB.map.canvas.width, height:FB.map.canvas.height };
    foundSigns = findSigns(sx, sy, z, signFade, FB.map.viewMoved);
    signFade = 0;
  };

  /* ---------- memory ---------- */
  O.canvases = function () {
    const list = !wash ? [] : wash.canvases.map(function (canvas) { return { name:'mapOverlays.wash', canvas:canvas }; });
    signs.map(function (sign) { return sign.el; }).concat(leaving).forEach(function (canvas) {
      list.push({ name:'mapOverlays.sign', canvas:canvas });
    });
    return list.concat(FB.mapIcons.canvases());
  };
  O.bytes = function () {
    let total = FB.mapIcons.bytes();
    if (wash) total += wash.canvases[0].width * wash.canvases[0].height * 4 * 2;
    for (let i = 0; i < signs.length; i++) total += signs[i].el.width * signs[i].el.height * 4;
    for (let i = 0; i < leaving.length; i++) total += leaving[i].width * leaving[i].height * 4;
    return total;
  };
})();
