'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/map_look.js', 'js/mapview.js', 'js/map_labels.js', 'js/mods.js', 'js/ui_misc.js',
  'js/ui_modals.js', 'js/main.js', 'css/style.css', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { waitForUiRefresh } = require('../support/game/ui');
const { useSimpleMap } = require('../support/game/map-detail');

/* Map look: the palette table (FBDATA.mapLook), its validation, the colors
   baked into the base image, the player's own color setting, the distance
   between neighbouring realms (also as seen with common color blindness) and
   the seat line, labels and home flag. Mods are real stored JSON imports. */

/* The base terrain ids the built-in table tints. */
const TERRAINS = ['farmland', 'forest', 'hills', 'mountains', 'desert', 'steppe', 'marsh', 'tundra'];

/* The previous map's land tints and realm weight, kept here only to measure
   that realms stay at least as easy to tell apart. */
const PREVIOUS = {
  strength:0.58,
  farmland:[168, 192, 112]
};

const MOD_A = {
  name:'map look A',
  mapLook:{
    terrain:{ steppe:'#d8c98a', farmland:'#c2c68e' },
    sea:{ top:'#3f7488', bottom:'#1f4258', grain:2, cell:16 },
    realm:{ strength:0.7, wash:0 },
    label:{ ink:'#1a120a' }
  }
};
const MOD_B = {
  name:'map look B',
  mapLook:{
    terrain:{ forest:'#8fa86a' },
    sea:{ top:'#52808f', bottom:'#335a70', void:'#10222e', grain:6, cell:2 },
    borders:{ realm:0.5, sovereign:0.4 },
    seat:{ line:'#a02a20', alpha:0.9 },
    home:{ cloth:'#e6b800' }
  }
};

test('the palette table is complete, readable and valid', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (terrains) {
    const look = FBDATA.mapLook;
    function hex(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
    function lum(h) {
      const c = FB.hexToRgb(h).map(function (v) {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    }
    function ratio(a, b) {
      const x = lum(a), y = lum(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    }
    const compiled = FB.mapLook.current();
    return {
      schema:look.schema,
      sections:Object.keys(look).sort(),
      terrainsPresent:terrains.every(function (id) { return hex(look.terrain[id]); }),
      colorsAreHex:[look.ink, look.wasteland.color, look.sea.top, look.sea.bottom, look.sea.void,
        look.label.ink, look.label.halo, look.label.wasteInk, look.seat.line, look.home.cloth,
        look.home.pole, look.home.edge].every(hex),
      faults:FB.mapLook.catalogFaults(look),
      labelContrast:ratio(look.label.ink, look.label.halo) >= 4.5,
      darkOnLight:lum(look.label.ink) < lum(look.label.halo),
      bordersOrdered:look.borders.sovereign <= look.borders.realm && look.borders.realm <= look.borders.demesne,
      compiledTerrains:terrains.every(function (id) { return compiled.terrain[id].length === 3; }),
      reused:FB.mapLook.current() === compiled,
      seaShift:compiled.seaShift,
      seaCell:look.sea.cell
    };
  }, TERRAINS);
  expect(result.schema).toBe(1);
  expect(result.sections).toEqual(['borders', 'home', 'ink', 'label', 'land', 'realm', 'schema', 'sea',
    'seat', 'terrain', 'wasteland']);
  expect(result.terrainsPresent).toBe(true);
  expect(result.colorsAreHex).toBe(true);
  expect(result.faults).toEqual([]);
  expect(result.labelContrast).toBe(true);
  expect(result.darkOnLight).toBe(true);
  expect(result.bordersOrdered).toBe(true);
  expect(result.compiledTerrains).toBe(true);
  expect(result.reused).toBe(true);
  expect(Math.pow(2, result.seaShift)).toBe(result.seaCell);
});

test('invalid palettes are rejected without touching live data, and a valid patch is accepted',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const before = JSON.stringify(FBDATA);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const bad = {
        'unknown section':function (look) { look.fog = { color:'#ffffff' }; },
        'wrong schema':function (look) { look.schema = 2; },
        'terrain color not hex':function (look) { look.terrain.forest = 'green'; },
        'terrain id not snake case':function (look) { look.terrain.Bad_Id = '#aabbcc'; },
        'farmland removed':function (look) { delete look.terrain.farmland; },
        'terrain too close to the sea':function (look) { look.terrain.marsh = '#4a7c90'; },
        'realm weight too small':function (look) { look.realm.strength = 0.2; },
        'realm wash too large':function (look) { look.realm.wash = 0.6; },
        'sea cell not a power of two':function (look) { look.sea.cell = 3; },
        'sea grain too large':function (look) { look.sea.grain = 40; },
        'sea color missing':function (look) { delete look.sea.top; },
        'sovereign border weaker than realm border':function (look) { look.borders.sovereign = 0.9; },
        'label ink too close to its halo':function (look) { look.label.ink = '#d8c8a8'; },
        'label ink light on a light halo':function (look) { look.label.halo = '#3a2a1a'; },
        'flag cloth lost against its pole':function (look) { look.home.cloth = '#2c1d1a'; },
        'seat line alpha out of range':function (look) { look.seat.alpha = 2; },
        'section not an object':function (look) { look.home = 'flag'; },
        'non finite number':function (look) { look.land.grain = Infinity; }
      };
      const rejectedDirect = {}, rejectedImport = {};
      Object.keys(bad).forEach(function (name) {
        const look = JSON.parse(JSON.stringify(FBDATA.mapLook));
        bad[name](look);
        rejectedDirect[name] = FB.mapLook.catalogFaults(look).length > 0;
      });
      // the same faults through the real mod validator, as sparse patches
      const patches = {
        'sea cell not a power of two':{ sea:{ cell:3 } },
        'realm weight too small':{ realm:{ strength:0.2 } },
        'unknown section':{ fog:{ color:'#ffffff' } },
        'label ink too close to its halo':{ label:{ ink:'#d8c8a8' } },
        'terrain too close to the sea':{ terrain:{ marsh:'#4a7c90' } },
        'reserved key':JSON.parse('{"terrain":{"__proto__":"#aabbcc"}}')
      };
      Object.keys(patches).forEach(function (name) {
        rejectedImport[name] = FB.mods.validate({ name:'bad look', mapLook:patches[name] }).length > 0;
      });
      const merged = FB.mapLook.merge(FBDATA.mapLook, { sea:{ grain:3 }, terrain:{ steppe:'#d8c98a' } });
      return {
        rejectedDirect:rejectedDirect,
        rejectedImport:rejectedImport,
        validPatch:FB.mods.validate({ name:'good look', mapLook:{ sea:{ grain:3 }, terrain:{ steppe:'#d8c98a' } } }),
        notAnObject:FB.mods.validate({ name:'bad look', mapLook:'dark' }).length > 0,
        mergedGrain:merged.sea.grain,
        mergedSteppe:merged.terrain.steppe,
        mergedKeepsTop:merged.sea.top === FBDATA.mapLook.sea.top,
        mergeLeavesBase:FBDATA.mapLook.sea.grain !== 3,
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
    });
    Object.keys(result.rejectedDirect).forEach(function (name) {
      expect(result.rejectedDirect[name], 'catalogFaults accepts: ' + name).toBe(true);
    });
    Object.keys(result.rejectedImport).forEach(function (name) {
      expect(result.rejectedImport[name], 'the mod validator accepts: ' + name).toBe(true);
    });
    expect(result.validPatch).toEqual([]);
    expect(result.notAnObject).toBe(true);
    expect(result.mergedGrain).toBe(3);
    expect(result.mergedSteppe).toBe('#d8c98a');
    expect(result.mergedKeepsTop).toBe(true);
    expect(result.mergeLeavesBase).toBe(true);
    expect(result.pure).toBe(true);
  });

/* Runs in the page after a game has started. Reads the flat image (the
   noise-free sibling of the base) and the base itself, and returns what the
   palette should have produced next to what the images hold. */
function probePalette(input) {
  const M = FB.map, w = FB.world, W = w.W, H = w.H, s = FB.state, look = FB.mapLook.current();
  const flat = M.baseFlatCtx.getImageData(0, 0, W, H).data;
  const base = M.baseCtx.getImageData(0, 0, W, H).data;
  /* Up to fifteen pixels at least one cell inside a county, spread across
     it. Rivers are stroked over the images, so a few may differ. */
  function interiorPixels(idx) {
    const target = idx + 1, found = [];
    let seen = 0;
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const k = y * W + x;
        if (w.grid[k] !== target) continue;
        let inside = true;
        for (let j = -1; j <= 1 && inside; j++) {
          for (let i = -1; i <= 1; i++) if (w.grid[k + j * W + i] !== target) { inside = false; break; }
        }
        if (inside && seen++ % 3 === 0 && found.length < 15) found.push({ x:x, y:y, k:k });
      }
    }
    return found;
  }
  function rgbAt(data, k) { return [data[k * 4], data[k * 4 + 1], data[k * 4 + 2]]; }
  function expectedColor(pr) {
    const tint = look.terrain[pr.terrain] || look.terrain.farmland;
    if (pr.wasteland) return FB.mix(tint, look.wasteland, look.wastelandMix);
    const own = s.owner[pr.id];
    const opacity = FB.clamp(M.colorOpacityOf(own), 0, 1);
    let realm = FB.hexToRgb(M.colorOf(own));
    if (own !== 'player' && look.realmWash > 0) {
      const grey = realm[0] * 0.3 + realm[1] * 0.55 + realm[2] * 0.15;
      realm = FB.mix(realm, [grey, grey, grey], look.realmWash);
    }
    return FB.mix(realm, tint, 1 - look.realmStrength * opacity);
  }
  const out = { land:[], sea:null };
  // the player's county and the largest county of another live realm
  const wanted = [input.playerProvince];
  let rival = null;
  for (let i = 0; i < w.provs.length; i++) {
    const pr = w.provs[i];
    if (!pr.wasteland && s.owner[pr.id] && s.owner[pr.id] !== 'player' && pr.id !== input.playerProvince &&
        (!rival || pr.area > rival.area)) rival = pr;
  }
  if (rival) wanted.push(rival.id);
  wanted.forEach(function (id) {
    const pr = w.byId[id], spots = interiorPixels(pr.idx);
    if (!spots.length) return;
    const exp = expectedColor(pr), grain = look.landGrain, tint = look.terrain[pr.terrain] || look.terrain.farmland;
    let flatMatches = 0, baseMatches = 0;
    spots.forEach(function (spot) {
      const n = (1 - grain / 2) + FB.noise2(spot.x, spot.y) * grain;
      const f = rgbAt(flat, spot.k), b = rgbAt(base, spot.k);
      if (f[0] === exp[0] && f[1] === exp[1] && f[2] === exp[2]) flatMatches++;
      if (b.every(function (v, i) { return Math.abs(v - exp[i] * n) <= 1.01; })) baseMatches++;
    });
    // what the player's own setting alone should give, with no wash
    const direct = FB.mix(FB.hexToRgb(M.focusColor()), tint, 1 - look.realmStrength * M.focusOpacity());
    out.land.push({ id:id, owner:s.owner[id], samples:spots.length, flatMatches:flatMatches, baseMatches:baseMatches,
      expected:exp, direct:direct, focus:M.focusColor() });
  });
  // sea pixels: the flat image follows the gradient, the base adds the speckle
  const deviations = [];
  let sample = null;
  for (let y = 4; y < H - 4 && deviations.length < 40; y += Math.floor(H / 41)) {
    for (let x = 4; x < W - 4; x++) {
      const k = y * W + x;
      if (w.grid[k] || w.grid[k - 1] || w.grid[k + 1] || w.grid[k - W] || w.grid[k + W]) continue;
      const t = y / H;
      const gradient = [0, 1, 2].map(function (i) {
        return look.seaTop[i] + (look.seaBottom[i] - look.seaTop[i]) * t;
      });
      const noise = FB.noise2(x >> look.seaShift, y >> look.seaShift) * look.seaGrain - look.seaGrain / 2;
      const f = rgbAt(flat, k), b = rgbAt(base, k);
      deviations.push({ flatOff:Math.max.apply(null, f.map(function (v, i) { return Math.abs(v - gradient[i]); })),
        baseOff:Math.max.apply(null, b.map(function (v, i) { return Math.abs(v - (gradient[i] + noise)); })),
        spread:Math.max.apply(null, b.map(function (v, i) { return Math.abs(v - f[i]); })) });
      if (!sample) sample = { x:x, y:y };
      break;
    }
  }
  out.sea = { count:deviations.length,
    flatOff:Math.max.apply(null, deviations.map(function (d) { return d.flatOff; })),
    baseOff:Math.max.apply(null, deviations.map(function (d) { return d.baseOff; })),
    maxSpread:Math.max.apply(null, deviations.map(function (d) { return d.spread; })),
    grain:look.seaGrain, cell:look.seaShift };
  out.voidColor = look.seaVoid;
  return out;
}

function expectProbe(probe, grain) {
  probe.land.forEach(function (row) {
    expect(row.samples, 'interior samples of ' + row.id).toBeGreaterThanOrEqual(3);
    // a river may cross a sample; most must hold the palette color exactly
    expect(row.flatMatches, 'flat color of ' + row.id).toBeGreaterThanOrEqual(Math.ceil(row.samples * 0.6));
    expect(row.baseMatches, 'base color of ' + row.id).toBeGreaterThanOrEqual(Math.ceil(row.samples * 0.6));
  });
  expect(probe.sea.count).toBeGreaterThan(10);
  expect(probe.sea.flatOff).toBeLessThanOrEqual(1.01);
  expect(probe.sea.baseOff).toBeLessThanOrEqual(1.01);
  expect(probe.sea.maxSpread).toBeLessThanOrEqual(Math.ceil(grain / 2) + 1);
}

test('the base image uses the palette, the sea is calm and the player\'s color setting wins',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await useSimpleMap(page);
    await startDeterministicGame(page);
    /* This household start holds its county under a realm; stage the county
       as the player's own realm's, which the map colors from the setting. */
    await page.evaluate(function () {
      FB.game.setPaused(true);
      FB.state.owner[FB.state.player.provinceId] = 'player';
      FB.ui.mapDirty();
    });
    await waitForUiRefresh(page);
    const start = await page.evaluate(function () {
      const pid = FB.state.player.provinceId;
      return { province:pid, owner:FB.state.owner[pid], grain:FBDATA.mapLook.sea.grain };
    });
    expect(start.owner).toBe('player');
    expect(start.grain).toBeLessThanOrEqual(5);

    // default settings: the base holds the palette colors
    const standard = await page.evaluate(probePalette, { playerProvince:start.province });
    expect(standard.land.length).toBe(2);
    expectProbe(standard, start.grain);
    expect(standard.land[1].owner).not.toBe('player');

    // the player picks their own color and opacity: used exactly, never washed
    for (const choice of [{ color:'#c0392b', opacity:1 }, { color:'#2e86c1', opacity:0.4 }]) {
      await page.evaluate(function (c) {
        FB.game.uiPrefs.realmHighlightColor = c.color;
        FB.game.uiPrefs.realmHighlightOpacity = c.opacity;
        FB.ui.mapDirty();
      }, choice);
      await waitForUiRefresh(page);
      const probe = await page.evaluate(probePalette, { playerProvince:start.province });
      expectProbe(probe, start.grain);
      const own = probe.land[0];
      expect(own.focus).toBe(choice.color);
      // the baked color is the chosen one over the ground, with no wash toward grey
      expect(own.expected).toEqual(own.direct);
      // a rival realm does not follow the player's setting
      expect(probe.land[1].expected).toEqual(standard.land[1].expected);
    }
  });

test('neighbouring realms keep their color distance, also with common color blindness',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await useSimpleMap(page);
    await startDeterministicGame(page);
    const report = await page.evaluate(function (previous) {
      const w = FB.world, W = w.W, H = w.H, s = FB.state, M = FB.map, look = FB.mapLook.current();
      const flat = M.baseFlatCtx.getImageData(0, 0, W, H).data;
      // one interior pixel per county
      const spot = {};
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const k = y * W + x, v = w.grid[k];
          if (v && !spot[v] && w.grid[k - 1] === v && w.grid[k + 1] === v && w.grid[k - W] === v && w.grid[k + W] === v) spot[v] = k;
        }
      }
      function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      const MATRICES = {
        normal:null,
        protan:[[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
        deutan:[[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]]
      };
      function lab(rgb, kind) {
        let c = rgb.map(lin);
        const m = MATRICES[kind];
        if (m) c = m.map(function (row) { return Math.min(1, Math.max(0, row[0] * c[0] + row[1] * c[1] + row[2] * c[2])); });
        const X = (0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.95047;
        const Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        const Z = (0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.08883;
        function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
        return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
      }
      function dist(a, b, kind) {
        const p = lab(a, kind), q = lab(b, kind);
        return Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]) + (p[2] - q[2]) * (p[2] - q[2]));
      }
      function grey(c) { return c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; }
      function newRealm(own, ground) {
        let c = FB.hexToRgb(M.colorOf(own));
        if (own !== 'player') { const g = grey(c); c = FB.mix(c, [g, g, g], look.realmWash); }
        return FB.mix(c, ground, 1 - look.realmStrength);
      }
      function oldRealm(own) {
        return FB.mix(FB.hexToRgb(M.colorOf(own)), previous.farmland, 1 - previous.strength);
      }
      const pairs = {}, rows = [];
      w.provs.forEach(function (pr) {
        if (pr.wasteland) return;
        const a = s.owner[pr.id];
        if (!a) return;
        Object.keys(w.adj[pr.id] || {}).forEach(function (nid) {
          const other = w.byId[nid], b = other && !other.wasteland && s.owner[nid];
          if (!b || b === a) return;
          const key = a < b ? a + '|' + b : b + '|' + a;
          if (pairs[key]) return;
          pairs[key] = [pr.id, nid];
        });
      });
      Object.keys(pairs).sort().forEach(function (key) {
        const ids = pairs[key], p = w.byId[ids[0]], q = w.byId[ids[1]];
        const a = s.owner[ids[0]], b = s.owner[ids[1]], row = { pair:key };
        ['normal', 'protan', 'deutan'].forEach(function (kind) {
          // realm colors over the same ground, new against previous
          row[kind + 'Realm'] = dist(newRealm(a, look.terrain.farmland), newRealm(b, look.terrain.farmland), kind);
          row[kind + 'RealmBefore'] = dist(oldRealm(a), oldRealm(b), kind);
          // the colors actually baked into the flat image
          const sa = spot[p.idx + 1], sb = spot[q.idx + 1];
          if (sa && sb) {
            row[kind + 'Drawn'] = dist([flat[sa * 4], flat[sa * 4 + 1], flat[sa * 4 + 2]],
              [flat[sb * 4], flat[sb * 4 + 1], flat[sb * 4 + 2]], kind);
          }
        });
        rows.push(row);
      });
      return rows;
    }, PREVIOUS);
    expect(report.length).toBeGreaterThan(15);
    for (const kind of ['normal', 'protan', 'deutan']) {
      const worst = [];
      report.forEach(function (row) {
        // every pair stays at least 70% as far apart as before, or 12 Lab units apart
        // (a pair under 5 units apart before was already one color to that eye; it is not held to a ratio)
        const need = row[kind + 'RealmBefore'] < 5 ? 0 : Math.min(12, row[kind + 'RealmBefore'] * 0.7);
        if (row[kind + 'Realm'] < need) worst.push(row.pair + ' ' + row[kind + 'Realm'].toFixed(1) + ' < ' + need.toFixed(1));
      });
      expect(worst, 'realm pairs closer than before (' + kind + ')').toEqual([]);
      const drawn = report.filter(function (row) { return typeof row[kind + 'Drawn'] === 'number'; });
      expect(drawn.length).toBeGreaterThan(10);
      // the ground tint may cancel a realm difference now and then, but only rarely
      const merged = drawn.filter(function (row) { return row[kind + 'Realm'] >= 10 && row[kind + 'Drawn'] < 3; });
      expect(merged.length, 'drawn neighbours that merge (' + kind + '): ' +
        merged.map(function (row) { return row.pair; }).join(', ')).toBeLessThanOrEqual(Math.floor(drawn.length * 0.1));
    }
  });

/* Draws the map with every text, stroke and fill recorded, and reports what
   the palette styles the names, the seat line and the home flag with. */
function recordDrawing(input) {
  const M = FB.map, labels = FB.mapLabels, ctx = M.ctx, look = FB.mapLook.current();
  FB.game.setPaused(true);
  if (!M.playerProv) M.playerProv = FB.state.player.provinceId;
  const probe = document.createElement('canvas').getContext('2d');
  function norm(c) { probe.fillStyle = '#000000'; probe.fillStyle = c; return probe.fillStyle; }
  M.centerOn(FB.state.player.provinceId, input.zoom, true);
  M.render();
  labels.flush();
  M.render();
  const texts = [], strokes = [], fills = [];
  const proto = Object.getPrototypeOf(ctx);
  ['fillText', 'stroke', 'fill'].forEach(function (name) {
    ctx[name] = function () {
      if (name === 'fillText') {
        texts.push({ text:arguments[0], fill:ctx.fillStyle, stroke:ctx.strokeStyle,
          bold:/^bold /.test(ctx.font), halo:ctx.lineWidth / M.dpr });
      }
      else if (name === 'stroke') strokes.push(ctx.strokeStyle);
      else fills.push(ctx.fillStyle);
      return proto[name].apply(ctx, arguments);
    };
  });
  try { M.render(); } finally { ['fillText', 'stroke', 'fill'].forEach(function (name) { delete ctx[name]; }); }
  const ink = norm(look.labelInk), halo = norm(look.labelHalo);
  const place = texts.filter(function (t) { return t.fill === ink; });
  return {
    texts:texts.length,
    darkOnLight:place.length,
    placeNamesWithHalo:place.filter(function (t) { return t.stroke === halo; }).length,
    boldWithThinHalo:place.filter(function (t) { return t.bold && t.halo === 2; }).length,
    lightNames:texts.filter(function (t) { return t.fill === norm('rgba(255,250,235,0.92)'); }).length,
    seatLines:strokes.filter(function (c) { return c === norm(look.seatLine); }).length,
    oldRings:strokes.filter(function (c) { return c === norm('rgba(24,18,10,0.9)'); }).length,
    flagCloth:fills.filter(function (c) { return c === norm(look.homeCloth); }).length,
    flagBox:M.homeFlagBox(10, 20, 2)
  };
}

test('names are dark on a light halo, the county seat has a red line and home has a drawn flag',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const middle = await page.evaluate(recordDrawing, { zoom:4 });
    expect(middle.darkOnLight).toBeGreaterThan(0);
    expect(middle.placeNamesWithHalo).toBe(middle.darkOnLight);
    expect(middle.boldWithThinHalo).toBe(middle.darkOnLight);
    expect(middle.lightNames).toBe(0);
    expect(middle.flagCloth).toBe(1);
    expect(middle.flagBox[2] - middle.flagBox[0]).toBeGreaterThan(30);
    const close = await page.evaluate(recordDrawing, { zoom:14 });
    expect(close.darkOnLight).toBeGreaterThan(0);
    expect(close.lightNames).toBe(0);
    expect(close.seatLines).toBeGreaterThanOrEqual(1);
    expect(close.flagCloth).toBe(1);
  });

/* Runs in the page: the sizes of the interface and of the names on the map. */
function textSizes() {
  const M = FB.map, size = function (el) { return parseFloat(getComputedStyle(el).fontSize); };
  M.centerOn(FB.state.player.provinceId, 4, true);
  M.render();
  FB.mapLabels.flush();
  M.render();
  const kind = FB.mapLabels.KIND, drawn = FB.mapLabels.drawn;
  return { body:size(document.body), label:size(document.querySelector('.form-row-label')),
    county:drawn.filter(function (d) { return d.kind === kind.county; }).map(function (d) { return d.size; }),
    realms:FB.mapLabels.realmLayout(2).labels.length, city:M.settlementLabelCssPx(2),
    stored:(JSON.parse(localStorage.getItem(FB.storageKey('fb_ui')) || '{}') || {}).textScale };
}

test('Text size scales the interface and the map names, and Map name colors swaps letters and outline',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.setPaused(true); });
    async function openSettings() {
      await page.locator('#btn-menu').click();
      await page.locator('#m-settings').click();
      await page.locator('#settings-tab-display').click();
      await expect(page.locator('#set-text-scale')).toBeVisible();
    }
    await openSettings();
    const slider = page.locator('#set-text-scale'), colors = page.locator('#set-map-label-colors');
    await expect(page.locator('label[for="set-text-scale"]')).toHaveText('Text size');
    await expect(slider).toHaveValue('100');
    await expect(colors).toHaveValue('dark');
    const normal = await page.evaluate(textSizes);
    expect(normal.county.length).toBeGreaterThan(0);

    await slider.fill('150');
    await expect(page.locator('#set-text-scale-hint')).toContainText('150%');
    const large = await page.evaluate(textSizes);
    expect(large.stored).toBe(1.5);
    expect(large.body).toBeCloseTo(normal.body * 1.5, 1);
    expect(large.label).toBeCloseTo(normal.label * 1.5, 1);
    expect(large.city).toBeCloseTo(normal.city * 1.5, 6);
    large.county.forEach(function (size) { expect(size).toBe(Math.round(14 * 1.5)); });
    // a larger realm name falls back to a size that fits rather than going away
    expect(large.realms).toBeGreaterThanOrEqual(Math.floor(normal.realms * 0.8));
    const sheet = await page.locator('#gm-body').evaluate(function (el) { return el.scrollWidth - el.clientWidth; });
    expect(sheet, 'the sheet does not scroll sideways').toBeLessThanOrEqual(1);
    const cutTabs = await page.locator('#gm-body').evaluate(function (body) {
      const right = body.getBoundingClientRect().right;
      return Array.from(body.querySelectorAll('[role="tab"]')).filter(function (tab) {
        return tab.getBoundingClientRect().right > right + 1;
      }).map(function (tab) { return tab.id; });
    });
    expect(cutTabs, 'every tab stays inside the sheet').toEqual([]);

    await page.locator('#settings-tab-map').click();
    await colors.selectOption('light');
    const light = await page.evaluate(function () {
      const look = FB.mapLook.current(), own = FBDATA.mapLook.label;
      return { ink:look.labelInk === own.halo, source:look.source === FBDATA.mapLook, width:look.haloWidth,
        faults:FB.mapLook.catalogFaults(FBDATA.mapLook) };
    });
    expect(light).toEqual({ ink:true, source:true, width:3, faults:[] });
    const drawing = await page.evaluate(recordDrawing, { zoom:4 });
    expect(drawing.darkOnLight, 'names in the light ink').toBeGreaterThan(0);
    expect(drawing.placeNamesWithHalo, 'on the dark outline').toBe(drawing.darkOnLight);

    // both choices outlive a reload, and a faulty stored size is kept within the limits
    await openTitle(page, testInfo);
    const after = await page.evaluate(function () {
      const G = FB.game, out = { scale:G.textScale(), light:FB.mapLook.current().light,
        css:document.documentElement.style.getPropertyValue('--text-scale') };
      out.odd = ['big', null, 0, 9].map(function (value) { G.uiPrefs.textScale = value; return G.textScale(); });
      G.uiPrefs.textScale = 0.8;
      G.applyTextScale();
      out.fields = document.documentElement.style.getPropertyValue('--text-scale-fields');
      return out;
    });
    expect(after).toEqual({ scale:1.5, light:true, css:'1.5', odd:[1, 1, 0.8, 1.5], fields:'1' });
  });

for (const config of [{ key:'A', mod:MOD_A, grain:2 }, { key:'B', mod:MOD_B, grain:6 }]) {
  test('a stored JSON import repaints the map with its own palette (configuration ' + config.key + ')',
    async function ({ page }, testInfo) {
      await openGameWithMods(page, testInfo, config.mod);
      await useSimpleMap(page);
      await startDeterministicGame(page);
      const applied = await page.evaluate(function () {
        const look = FB.mapLook.current();
        return { faults:FB.mapLook.catalogFaults(FBDATA.mapLook), sea:FBDATA.mapLook.sea, strength:look.realmStrength,
          wash:look.realmWash, seaTop:look.seaTop, steppe:look.terrain.steppe, forest:look.terrain.forest,
          seat:FBDATA.mapLook.seat, home:FBDATA.mapLook.home, borders:FBDATA.mapLook.borders,
          labelInk:FBDATA.mapLook.label.ink, haloKept:FBDATA.mapLook.label.halo };
      });
      expect(applied.faults).toEqual([]);
      expect(applied.haloKept).toBe('#f3e8cb');
      if (config.key === 'A') {
        expect(applied.sea).toMatchObject({ top:'#3f7488', bottom:'#1f4258', cell:16, grain:2 });
        expect(applied.strength).toBe(0.7);
        expect(applied.wash).toBe(0);
        expect(applied.steppe).toEqual([0xd8, 0xc9, 0x8a]);
        expect(applied.labelInk).toBe('#1a120a');
        expect(applied.forest).toEqual([0x9c, 0xab, 0x76]);
      } else {
        expect(applied.sea).toMatchObject({ top:'#52808f', void:'#10222e', cell:2, grain:6 });
        expect(applied.strength).toBe(0.62);
        expect(applied.forest).toEqual([0x8f, 0xa8, 0x6a]);
        expect(applied.seat).toEqual({ line:'#a02a20', alpha:0.9 });
        expect(applied.home.cloth).toBe('#e6b800');
        expect(applied.home.pole).toBe('#2c1d12');
        expect(applied.borders).toEqual({ demesne:0.85, realm:0.5, sovereign:0.4, coast:0.72 });
      }
      const probe = await page.evaluate(probePalette, {
        playerProvince:await page.evaluate(function () { return FB.state.player.provinceId; })
      });
      expect(probe.land.length).toBe(2);
      expectProbe(probe, config.grain);
      const drawing = await page.evaluate(recordDrawing, { zoom:14 });
      expect(drawing.seatLines).toBeGreaterThanOrEqual(1);
      expect(drawing.flagCloth).toBe(1);
    });
}
