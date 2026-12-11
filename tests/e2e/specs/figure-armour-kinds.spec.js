'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_armour.js',
  'js/portrait_figure.js',
  'js/portrait_anatomy.js',
  'js/items.js',
  'js/mods.js',
  'data/figure_kinds.js',
  'data/items_high_medieval.js',
  'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

const fixtureDir = path.resolve(__dirname, '..', 'fixtures', 'authoring');
const MOD_TEXTS = ['figure-armour-kinds-scale.json', 'figure-armour-kinds-feet.json'].map(function (name) {
  return fs.readFileSync(path.join(fixtureDir, name), 'utf8');
});

/* The declared armour kinds js/portrait_armour.js paints, in its order. */
const BODY_KINDS = ['mail', 'scale', 'lamellar', 'brigandine', 'plate'];
const FEET_KINDS = ['mailChausses', 'sabatons'];
const KINDS = BODY_KINDS.concat(FEET_KINDS);

/* Shared page helpers, installed once per page. Painting goes through the
   preview painter on fresh canvases; nothing is written to the game. */
function installHelpers() {
  const canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
  const data = function (target) {
    return target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
  };
  const hash = function (target) {
    const px = data(target);
    let value = 2166136261;
    for (let i = 0; i < px.length; i++) { value ^= px[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  };
  const inked = function (target) {
    const px = data(target);
    let count = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i]) count++;
    return count;
  };
  /* The first and last rows with any ink. */
  const rows = function (target) {
    const px = data(target), w = target.width;
    let top = -1, bottom = -1;
    for (let y = 0; y < target.height; y++) {
      for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3]) {
          if (top < 0) top = y;
          bottom = y;
          break;
        }
      }
    }
    return { top:top, bottom:bottom };
  };
  const rgb = function (hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  /* Opaque pixels in rows [y0, y1) within 16 of one of the colours, or any
     ink when no colours are given. */
  const count = function (target, band, colours) {
    const px = data(target), w = target.width;
    const y0 = Math.max(0, Math.floor(band[0])), y1 = Math.min(target.height, Math.ceil(band[1]));
    let n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!colours) { if (px[i + 3]) n++; continue; }
        if (px[i + 3] !== 255) continue;
        if (colours.some(function (c) {
          return Math.abs(px[i] - c[0]) <= 16 && Math.abs(px[i + 1] - c[1]) <= 16 &&
            Math.abs(px[i + 2] - c[2]) <= 16;
        })) n++;
      }
    }
    return n;
  };
  const paint = function (options, w, h) {
    const target = canvas(w || 192, h || 360);
    FB.portraitShapes.preview(target, options);
    return target;
  };
  const snapshot = function () {
    return JSON.stringify(FBDATA) + JSON.stringify(FB.getRngState()) + FB.getUidCounter();
  };
  /* Records the image of every pattern made while installed. */
  const spyPatterns = function (sources) {
    const proto = CanvasRenderingContext2D.prototype, original = proto.createPattern;
    proto.createPattern = function (image) {
      sources.push(image);
      return original.apply(this, arguments);
    };
    return function () { proto.createPattern = original; };
  };
  /* Counts the arcs and ellipses drawn on any canvas while fn runs. */
  const curves = function (fn) {
    const proto = CanvasRenderingContext2D.prototype, arc = proto.arc, ellipse = proto.ellipse;
    let n = 0;
    proto.arc = function () { n++; return arc.apply(this, arguments); };
    proto.ellipse = function () { n++; return ellipse.apply(this, arguments); };
    let target;
    try { target = fn(); } finally { proto.arc = arc; proto.ellipse = ellipse; }
    return { target:target, curves:n };
  };
  window.__armour = { canvas:canvas, hash:hash, inked:inked, rows:rows, rgb:rgb, count:count,
    paint:paint, snapshot:snapshot, spyPatterns:spyPatterns, curves:curves };
}

test('each armour kind paints through the preview at figure and bust size, cold and warm alike',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const A = window.__armour, figure = FB.portraitShapes.figure, out = { figure:{}, large:{}, bust:{} };
      const before = A.snapshot();
      out.registered = input.kinds.filter(function (kind) {
        const record = figure.get('bodyKind', kind);
        return record && typeof record.figure === 'function';
      });
      out.bustPainters = input.body.filter(function (kind) {
        const record = figure.get('bodyKind', kind);
        return typeof record.sleeves === 'function' && typeof record.shoulders === 'function';
      });
      out.diagnostics = FB.portraitArmour.kinds();
      input.kinds.forEach(function (kind) {
        const layer = input.feet.indexOf(kind) >= 0 ? 'feet' : 'over';
        /* the first paint builds its tiles, the second reads them back */
        function twice(frame, w, h) {
          FB.portraitArmour.clearTiles();
          const cold = A.paint({ frame:frame, layer:layer, kind:kind }, w, h);
          const warm = A.paint({ frame:frame, layer:layer, kind:kind }, w, h);
          return { cold:A.hash(cold), warm:A.hash(warm), ink:A.inked(cold) };
        }
        out.figure[kind] = twice('figure', 192, 360);
        out.large[kind] = twice('figure', 384, 720);
        if (layer === 'over') out.bust[kind] = twice('bust', 96, 108);
      });
      out.pure = A.snapshot() === before;
      return out;
    }, { kinds:KINDS, body:BODY_KINDS, feet:FEET_KINDS });

    expect(result.registered).toEqual(KINDS);
    expect(result.bustPainters).toEqual(BODY_KINDS);
    expect(result.diagnostics).toEqual(KINDS);
    KINDS.forEach(function (kind) {
      ['figure', 'large'].forEach(function (size) {
        const row = result[size][kind];
        expect(row.warm, kind + ' repaints its ' + size + ' identically').toBe(row.cold);
        expect(row.ink, kind + ' inks the ' + size).toBeGreaterThan(FEET_KINDS.indexOf(kind) >= 0 ? 80 : 500);
      });
    });
    BODY_KINDS.forEach(function (kind) {
      const row = result.bust[kind];
      expect(row.warm, kind + ' repaints its bust identically').toBe(row.cold);
      expect(row.ink, kind + ' inks the bust').toBeGreaterThan(300);
    });
    expect(new Set(KINDS.map(function (kind) { return result.figure[kind].cold; })).size).toBe(KINDS.length);
    expect(new Set(BODY_KINDS.map(function (kind) { return result.bust[kind].cold; })).size)
      .toBe(BODY_KINDS.length);
    expect(result.pure).toBe(true);
  });

test('plate paints separate plates on the torso, the arms and the legs',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const A = window.__armour, out = {};
      const before = A.snapshot();
      const plate = { defId:'knights_plate', visualSeed:31, quality:'plain' };
      const mail = { defId:'knightly_mail', visualSeed:21, quality:'plain' };
      const metals = FBDATA.items.knights_plate.art.metals.map(A.rgb);
      /* a wine-coloured doublet leaves the legs bare, so the leg harness
         shows, and no cloth is the colour of the plates */
      const spec = { cloth:[96, 58, 72] };
      function view(layer, item) { return { layer:layer, kind:'doublet', item:item, spec:spec }; }
      const body = A.rows(A.paint(view('body')));
      const legs = A.rows(A.paint(view('legs')));
      const arms = A.rows(A.paint(view('sleeves')));
      const legH = legs.bottom - legs.top, armH = arms.bottom - arms.top;
      const torso = [body.top, body.top + (legs.top - body.top) * .35];
      const shin = [legs.top + legH * .6, legs.top + legH * .85];
      const upperArm = [arms.top + armH * .12, arms.top + armH * .42];
      const forearm = [arms.top + armH * .62, arms.top + armH * .9];
      const over = A.paint(view('over', plate));
      const mailOver = A.paint(view('over', mail));
      const sleeves = A.paint(view('sleeves', plate));
      const bareSleeves = A.paint(view('sleeves'));
      out.bands = [body.top, legs.top, arms.top].every(function (y) { return y >= 0; }) &&
        torso[1] > torso[0] && shin[1] > shin[0] && forearm[1] > forearm[0];
      out.torso = A.count(over, torso, metals);
      out.shin = A.count(over, shin, metals);
      out.mailShin = A.count(mailOver, shin, null);
      out.upperArm = A.count(sleeves, upperArm, metals);
      out.forearm = A.count(sleeves, forearm, metals);
      out.bareForearm = A.count(bareSleeves, forearm, metals);
      out.repeat = A.hash(over) === A.hash(A.paint(view('over', plate)));
      out.pure = A.snapshot() === before;
      return out;
    });

    expect(result.bands).toBe(true);
    expect(result.torso, 'the breastplate and pauldrons cover the torso').toBeGreaterThan(150);
    expect(result.shin, 'greaves cover the shins').toBeGreaterThan(100);
    expect(result.mailShin, 'a hauberk ends above the knee').toBe(0);
    expect(result.upperArm, 'pauldron and rerebrace cover the upper arm').toBeGreaterThan(40);
    expect(result.forearm, 'vambraces cover the forearms').toBeGreaterThan(result.bareForearm + 40);
    expect(result.repeat).toBe(true);
    expect(result.pure).toBe(true);
  });

test('mail and scale fill from cached tiles, built once and cleared with the portrait cache',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const A = window.__armour, P = FB.portraitArmour, out = {}, sources = [];
      const before = A.snapshot();
      function fromTiles() {
        const tiles = P.tiles();
        const hit = sources.length > 0 && sources.every(function (image) { return tiles.indexOf(image) >= 0; });
        sources.length = 0;
        return hit;
      }
      FB.clearPortraitCache();
      out.cleared = P.tileKeys().length;
      const built = P.tilesBuilt();
      const restore = A.spyPatterns(sources);
      try {
        const first = A.paint({ layer:'over', kind:'mail' });
        out.first = { built:P.tilesBuilt() - built, keys:P.tileKeys(), fromTile:fromTiles() };
        const warm = A.curves(function () { return A.paint({ layer:'over', kind:'mail' }); });
        out.warm = { built:P.tilesBuilt() - built, fromTile:fromTiles(), curves:warm.curves,
          same:A.hash(warm.target) === A.hash(first) };
        A.paint({ layer:'over', kind:'scale' });
        out.scale = { keys:P.tileKeys().filter(function (key) { return key.indexOf('2:') === 0; }),
          fromTile:fromTiles() };
        A.paint({ layer:'over', kind:'mail' }, 384, 720);
        out.large = P.tileKeys().filter(function (key) { return key.indexOf('1:') === 0; }).length;
      } finally {
        restore();
      }
      FB.clearPortraitCache();
      out.clearedAgain = P.tileKeys().length;
      out.pure = A.snapshot() === before;
      return out;
    });

    expect(result.cleared).toBe(0);
    expect(result.first.built).toBe(1);
    expect(result.first.keys.length).toBe(1);
    expect(result.first.keys[0]).toMatch(/^1:147,159,166:\d+$/);
    expect(result.first.fromTile, 'the hauberk is filled from its ring tile').toBe(true);
    expect(result.warm.built, 'a repaint reuses the cached tile').toBe(1);
    expect(result.warm.fromTile).toBe(true);
    expect(result.warm.same).toBe(true);
    expect(result.warm.curves, 'no ring is drawn on the figure').toBeLessThan(8);
    expect(result.scale.keys.length).toBe(1);
    expect(result.scale.fromTile).toBe(true);
    expect(result.large, 'a larger paint draws a finer ring tile').toBe(2);
    expect(result.clearedAgain).toBe(0);
    expect(result.pure).toBe(true);
  });

test('every armour painter calls the kit hooks at figure and bust size',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const A = window.__armour, shapes = FB.portraitShapes.figure, saved = {}, calls = {};
      const before = A.snapshot();
      function note(entry) { calls[entry] = true; }
      ['formShade', 'variation', 'finish'].forEach(function (name) { saved[name] = shapes.hook(name); });
      try {
        shapes.setHook('formShade', function (ctx, part, trace) {
          note('formShade:' + part.kind + ':' + part.view + ':' + (typeof trace === 'function'));
        });
        ['variation', 'finish'].forEach(function (name) {
          shapes.setHook(name, function (part) { note(name + ':' + part.kind + ':' + part.view); return null; });
        });
        input.kinds.forEach(function (kind) {
          if (input.feet.indexOf(kind) >= 0) {
            A.paint({ layer:'feet', kind:kind });
            return;
          }
          A.paint({ layer:'over', kind:kind });
          A.paint({ layer:'sleeves', kind:kind });
          A.paint({ frame:'bust', layer:'over', kind:kind }, 96, 108);
        });
      } finally {
        Object.keys(saved).forEach(function (name) { shapes.setHook(name, saved[name]); });
      }
      return { calls:Object.keys(calls).sort(),
        restored:Object.keys(saved).every(function (name) { return shapes.hook(name) === saved[name]; }),
        pure:A.snapshot() === before };
    }, { kinds:KINDS, feet:FEET_KINDS });

    KINDS.forEach(function (kind) {
      const views = FEET_KINDS.indexOf(kind) >= 0 ? ['figure'] : ['figure', 'bust'];
      views.forEach(function (view) {
        expect(result.calls).toContain('formShade:' + kind + ':' + view + ':true');
        expect(result.calls).toContain('variation:' + kind + ':' + view);
        expect(result.calls).toContain('finish:' + kind + ':' + view);
      });
    });
    expect(result.restored).toBe(true);
    expect(result.pure).toBe(true);
  });

test('the brigandine item names its kind, keeps its id and effects, and shows its rivets',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const A = window.__armour, shapes = FB.portraitShapes, out = {};
      const def = FBDATA.items.brigandine;
      out.item = { kind:def.art.kind, slot:def.slot, fx:def.fx, studs:def.art.studs };
      out.labels = ['scale', 'brigandine', 'mailChausses', 'sabatons'].map(function (kind) {
        return shapes.known('itemArt', kind) ? shapes.label('itemArt', kind) : '';
      });
      const item = { defId:'brigandine', visualSeed:4, quality:'plain' };
      const options = { layer:'over', kind:'doublet', item:item };
      const riveted = A.hash(A.paint(options));
      out.repeat = riveted === A.hash(A.paint(options));
      const art = def.art;
      let stitched;
      try {
        def.art = Object.assign({}, art, { studs:false });
        stitched = A.hash(A.paint(options));
      } finally {
        def.art = art;
      }
      out.studs = riveted !== stitched;
      out.bust = A.inked(A.paint({ frame:'bust', layer:'over', item:item }, 96, 108));
      return out;
    });

    expect(result.item).toEqual({ kind:'brigandine', slot:'body', fx:{ battle:0.05 }, studs:true });
    expect(result.labels).toEqual(['Scale armour', 'Brigandine', 'Mail chausses', 'Sabatons']);
    expect(result.repeat).toBe(true);
    expect(result.studs, 'rivet heads show only when the art sets studs').toBe(true);
    expect(result.bust).toBeGreaterThan(300);
  });

test('imported JSON mods add armour items that paint with the kinds they name',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, MOD_TEXTS);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const A = window.__armour, P = FB.portraitArmour, out = {}, sources = [];
      const before = A.snapshot();
      out.faults = input.mods.map(function (text) { return FB.mods.validate(JSON.parse(text)); });
      out.validatePure = A.snapshot() === before;
      out.count = FB.mods.count();
      const ids = ['armour_kinds_scale_coat', 'armour_kinds_mail_leggings', 'armour_kinds_lamed_shoes'];
      out.items = ids.map(function (id) {
        const def = FBDATA.items[id];
        return def ? [def.slot, def.art.kind, FB.itemPresentationFault(def)] : null;
      });
      function snap(id) { return { defId:id, visualSeed:5, quality:'plain' }; }
      function fromTiles() {
        const tiles = P.tiles();
        const hit = sources.length > 0 && sources.every(function (image) { return tiles.indexOf(image) >= 0; });
        sources.length = 0;
        return hit;
      }
      const restore = A.spyPatterns(sources);
      try {
        FB.clearPortraitCache();
        const coat = A.paint({ layer:'over', kind:'doublet', item:snap('armour_kinds_scale_coat') });
        out.coat = { ink:A.inked(coat), keys:P.tileKeys(), fromTile:fromTiles(),
          differs:A.hash(coat) !== A.hash(A.paint({ layer:'over', kind:'scale' })) };
        sources.length = 0;
        FB.clearPortraitCache();
        const leggings = A.paint({ layer:'feet', item:snap('armour_kinds_mail_leggings') });
        out.leggings = { ink:A.inked(leggings), keys:P.tileKeys(), fromTile:fromTiles() };
        const shoes = A.paint({ layer:'feet', item:snap('armour_kinds_lamed_shoes') });
        const bare = A.paint({ layer:'feet' });
        out.feet = new Set([A.hash(leggings), A.hash(shoes), A.hash(bare)]).size;
        out.shoes = A.inked(shoes);
        /* worn by a person on the standing figure */
        const state = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
        const man = { id:'armour-kinds-man', name:'Armour Probe', sex:'m', born:833, culture:'frankish',
          religion:'catholic', dyn:'of Probe', health:8, traits:[], station:0, role:'none' };
        const doll = function (loadout) {
          FB.clearPortraitCache();
          const target = A.canvas(192, 360);
          FB.paintPaperDoll(target, man, state, { tier:0, profession:'none', loadout:loadout });
          return { hash:A.hash(target), keys:P.tileKeys().slice().sort() };
        };
        const plain = doll({});
        const worn = doll({ body:snap('armour_kinds_scale_coat'), feet:snap('armour_kinds_mail_leggings') });
        out.worn = { differs:plain.hash !== worn.hash, keys:worn.keys, again:doll({
          body:snap('armour_kinds_scale_coat'), feet:snap('armour_kinds_mail_leggings') }).hash === worn.hash };
      } finally {
        restore();
      }
      out.pure = A.snapshot() === before;
      return out;
    }, { mods:MOD_TEXTS });

    expect(result.faults).toEqual([[], []]);
    expect(result.validatePure).toBe(true);
    expect(result.count).toBe(2);
    expect(result.items).toEqual([['body', 'scale', null], ['feet', 'mailChausses', null],
      ['feet', 'sabatons', null]]);
    expect(result.coat.ink).toBeGreaterThan(500);
    expect(result.coat.keys).toEqual([expect.stringMatching(/^2:143,154,161:\d+$/)]);
    expect(result.coat.fromTile, 'the mod coat fills from a scale tile in its own metal').toBe(true);
    expect(result.coat.differs).toBe(true);
    expect(result.leggings.ink).toBeGreaterThan(100);
    expect(result.leggings.keys).toEqual([expect.stringMatching(/^1:163,172,177:\d+$/)]);
    expect(result.leggings.fromTile).toBe(true);
    expect(result.feet).toBe(3);
    expect(result.shoes).toBeGreaterThan(100);
    expect(result.worn.differs).toBe(true);
    expect(result.worn.keys).toEqual(expect.arrayContaining([expect.stringMatching(/^1:163,172,177:\d+$/),
      expect.stringMatching(/^2:143,154,161:\d+$/)]));
    expect(result.worn.again).toBe(true);
    expect(result.pure).toBe(true);
  });
