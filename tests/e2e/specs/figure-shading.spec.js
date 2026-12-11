'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_anatomy.js',
  'js/portrait_figure.js',
  'js/portrait_poses.js',
  'data/figure_kinds.js',
  'data/figure_poses.js',
  'data/eras.js',
  'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

test.describe.configure({ mode:'parallel' });

/* Form shading, drape and folds (the form shading kit hook). Each case
   registers a throwaway painter for one declared kind, fills the standard
   gown outline in the cloth colour and calls the kit's formShade hook, then
   paints through the preview painter on a 256 by 480 figure (or 256 by 288
   bust) canvas, where one design unit is one pixel. The same painter runs
   with the shipped hook, with the earlier flat half-alpha wash
   (FB.portraitFigure.flatFormShade) as a control and with no hook at all as
   the unshaded baseline. The cases read pixels only; they change no game
   state and the painters are unregistered again. */

/* The painter files that register shapes are served empty, so the probe
   kinds are free whatever painters later cards land. */
const PAINTER_FILES = ['js/portrait_body_kinds.js', 'js/portrait_armour.js',
  'js/portrait_cloaks.js', 'js/portrait_finish.js', 'js/portrait_carry.js'];

async function serveEmpty(page) {
  for (const file of PAINTER_FILES) {
    await page.route('**/' + file, function (route) {
      return route.fulfill({ contentType:'application/javascript', body:'' });
    });
  }
}

/* Page helpers: installed as window.__shade. */
function installHelpers() {
  const shapes = FB.portraitShapes.figure;
  const CLOTH = [200, 150, 100];
  const canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  };
  const read = function (c) {
    return { data:c.getContext('2d').getImageData(0, 0, c.width, c.height).data, width:c.width };
  };
  const lum = function (img, x, y) {
    const i = (y * img.width + x) * 4, d = img.data;
    return .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
  };
  const solid = function (img, x, y) { return img.data[(y * img.width + x) * 4 + 3] >= 250; };
  const hash = function (img) {
    let value = 2166136261;
    for (let i = 0; i < img.data.length; i++) { value ^= img.data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  };
  /* the solid span of a row, inset from the outline */
  const span = function (img, y, inset, from, to) {
    let a = -1, b = -1;
    for (let x = from; x < to; x++) {
      if (solid(img, x, y)) { if (a < 0) a = x; b = x; }
    }
    return a < 0 || b - a < inset * 3 ? null : { a:a + inset, b:b - inset };
  };
  const maxStep = function (img, y, inset) {
    const s = span(img, y, inset, 0, img.width);
    if (!s) return -1;
    let worst = 0;
    for (let x = s.a; x < s.b; x++) worst = Math.max(worst, Math.abs(lum(img, x + 1, y) - lum(img, x, y)));
    return worst;
  };
  /* mean vertical change over a band, in the middle of the garment */
  const roughness = function (img, y0, y1, cx, half) {
    let sum = 0, n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        if (!solid(img, x, y) || !solid(img, x, y + 1)) continue;
        sum += Math.abs(lum(img, x, y + 1) - lum(img, x, y)); n++;
      }
    }
    return n ? sum / n : -1;
  };
  const mean = function (img, y0, y1, x0, x1) {
    let sum = 0, n = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = Math.round(x0); x <= Math.round(x1); x++) {
        if (!solid(img, x, y)) continue;
        sum += lum(img, x, y); n++;
      }
    }
    return n ? sum / n : -1;
  };
  window.__shade = { shapes:shapes, CLOTH:CLOTH, canvas:canvas, read:read, lum:lum, solid:solid,
    hash:hash, span:span, maxStep:maxStep, roughness:roughness, mean:mean };
}

/* Installs both helper sets; the probe is passed as source text. */
async function installAll(page) {
  /* the figure files load on demand, so ask for them first */
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      FB.figureFiles.load(function (error) { if (error) reject(error); else resolve(); });
    });
  });
  await page.evaluate(installHelpers);
  await page.evaluate('window.__installProbe = ' + installProbe.toString());
}

/* Registers a probe painter and returns paint(mode, options) plus the
   measurements the painter captured. Run inside the page. */
function installProbe(cfg) {
  const H = window.__shade, shapes = H.shapes;
  const flat = FB.portraitFigure.flatFormShade, current = FB.portraitFigure.formShade;
  const shipped = shapes.hook('formShade');
  const probe = { frame:null, ops:0, shipped:shipped, current:current };
  const counted = ['stroke', 'fill', 'fillRect', 'createLinearGradient', 'createRadialGradient'];
  const proto = CanvasRenderingContext2D.prototype, saved = {};
  const entry = {};
  entry[cfg.painter] = function (ctx, part) {
    const figure = part.view === 'figure';
    let path;
    if (figure) {
      const b = part.body;
      probe.frame = { cx:b.cx, headH:b.headH, shoulderY:b.shoulderY, chestY:b.chestY, waistY:b.waistY,
        hipY:b.hipY, hemY:b.hemY, chestHalf:b.chestHalf, waistHalf:b.waistHalf, hipHalf:b.hipHalf,
        floorLength:!!b.floorLength };
      path = function () { FB.portraitAnatomy.gownPath(ctx, b); };
    } else {
      const f = part.face;
      probe.frame = { cx:f.throatX, shoulderHalf:f.shoulderHalf, collarY:f.collarY };
      path = function () {
        ctx.beginPath();
        ctx.moveTo(f.throatX - f.neckBaseW, f.collarY);
        ctx.bezierCurveTo(f.throatX - f.shoulderHalf, f.collarY + 3, f.throatX - f.shoulderHalf - 18, 278,
          f.throatX - f.shoulderHalf - 22, 294);
        ctx.lineTo(f.throatX + f.shoulderHalf + 22, 294);
        ctx.bezierCurveTo(f.throatX + f.shoulderHalf + 18, 278, f.throatX + f.shoulderHalf, f.collarY + 3,
          f.throatX + f.neckBaseW, f.collarY);
        ctx.closePath();
      };
    }
    path();
    ctx.fillStyle = 'rgb(' + part.cloth.base.join(',') + ')';
    ctx.fill();
    ctx.save();
    path();
    ctx.clip();
    counted.forEach(function (name) {
      saved[name] = proto[name];
      proto[name] = function () { probe.ops++; return saved[name].apply(this, arguments); };
    });
    probe.ops = 0;
    try { part.kit.formShade(ctx, part, path); } finally {
      counted.forEach(function (name) { proto[name] = saved[name]; });
    }
    ctx.restore();
  };
  if (cfg.side) {
    /* a sleeves painter is called once per side with the side's outline */
    entry[cfg.painter] = (function (inner) {
      return function (ctx, part) {
        const b = part.body;
        probe.frame = { cx:b.cx, headH:b.headH, shoulderY:b.shoulderY, chestY:b.chestY, waistY:b.waistY,
          hipY:b.hipY };
        const path = function () { FB.portraitAnatomy.sleevePath(ctx, b, part.side); };
        ctx.save();
        path();
        ctx.clip();
        part.kit.formShade(ctx, part, path);
        ctx.restore();
      };
    })(entry[cfg.painter]);
  }
  shapes.register(cfg.table, cfg.kind, entry);
  probe.paint = function (mode, extra) {
    shapes.setHook('formShade', mode === 'new' ? current : mode === 'flat' ? flat : null);
    const c = H.canvas(cfg.width, cfg.height);
    const spec = Object.assign({ cloth:H.CLOTH }, extra || {});
    FB.portraitShapes.preview(c, { frame:cfg.frame || 'figure', layer:cfg.layer, kind:cfg.kind, spec:spec });
    return H.read(c);
  };
  probe.done = function () {
    shapes.setHook('formShade', shipped);
    shapes.unregister(cfg.table, cfg.kind);
  };
  return probe;
}

const FIGURE_LAYERS = [
  { layer:'under', table:'bodyKind', kind:'undertunic', painter:'figure', sex:'m' },
  { layer:'under', table:'bodyKind', kind:'undertunic', painter:'figure', sex:'f' },
  { layer:'over', table:'bodyKind', kind:'surcoat', painter:'figure', sex:'m' },
  { layer:'cloakFront', table:'cloak', kind:'pinnedCloak', painter:'front', sex:'m' }
];

test('no figure layer keeps the flat split: columns across the garment change smoothly',
  async function ({ page }, testInfo) {
    await serveEmpty(page);
    await openGame(page, testInfo);
    await installAll(page);
    const results = await page.evaluate(function (layers) {
      const H = window.__shade, out = [];
      layers.forEach(function (cfg) {
        const probe = window.__installProbe(cfg);
        try {
          const shaded = probe.paint('new', { lightSide:1, sex:cfg.sex });
          const flat = probe.paint('flat', { lightSide:1, sex:cfg.sex });
          const f = probe.frame, span = f.hipY + (f.hemY - f.hipY);
          const rows = [f.chestY, (f.chestY + f.waistY) / 2, f.hipY + (f.hemY - f.hipY) * .35,
            f.hipY + (f.hemY - f.hipY) * .6].map(Math.round);
          out.push({ layer:cfg.layer, kind:cfg.kind, sex:cfg.sex, span:span, rows:rows.map(function (y) {
            return { y:y, shaded:H.maxStep(shaded, y, 8), flat:H.maxStep(flat, y, 8) };
          }) });
        } finally { probe.done(); }
      });
      return out;
    }, FIGURE_LAYERS.map(function (c) {
      return Object.assign({ width:256, height:480 }, c);
    }));
    expect(results.length).toBe(FIGURE_LAYERS.length);
    results.forEach(function (r) {
      const label = r.layer + ':' + r.kind + ':' + r.sex;
      expect(r.rows.length, label + ' rows').toBeGreaterThanOrEqual(4);
      /* the control shows the old split as one clear jump on every row, and
         the shipped shading stays below it everywhere */
      const worstFlat = Math.max.apply(null, r.rows.map(function (row) { return row.flat; }));
      const worstShaded = Math.max.apply(null, r.rows.map(function (row) { return row.shaded; }));
      expect(worstFlat, label + ' flat control').toBeGreaterThan(8);
      expect(worstShaded, label + ' shaded columns ' + JSON.stringify(r.rows)).toBeLessThan(8.5);
      r.rows.forEach(function (row) {
        expect(row.flat, label + ' flat control row ' + row.y).toBeGreaterThan(6);
        expect(row.shaded, label + ' shaded row ' + row.y + ' against the flat split')
          .toBeLessThan(row.flat * .75);
      });
    });
  });

test('shading follows lightSide on both sides, and the cloth bunches at the belt',
  async function ({ page }, testInfo) {
    await serveEmpty(page);
    await openGame(page, testInfo);
    await installAll(page);
    const result = await page.evaluate(function (cfg) {
      const H = window.__shade, probe = window.__installProbe(cfg), out = {};
      try {
        const none = probe.paint('none', { lightSide:1 });
        const frame = probe.frame, cx = frame.cx, hh = frame.headH;
        const rows = [Math.round(frame.chestY), Math.round((frame.chestY + frame.waistY) / 2),
          Math.round(frame.hipY)];
        function sides(img, ref) {
          /* mean darkening (reference minus shaded) of each half of the garment */
          let left = 0, right = 0, lit = 0;
          rows.forEach(function (y) {
            const s = H.span(img, y, 8, 0, img.width);
            const mid = (s.a + s.b) / 2;
            left += H.mean(ref, y, y, s.a, mid - 2) - H.mean(img, y, y, s.a, mid - 2);
            right += H.mean(ref, y, y, mid + 2, s.b) - H.mean(img, y, y, mid + 2, s.b);
          });
          return { left:left / rows.length, right:right / rows.length };
        }
        [1, -1].forEach(function (ls) {
          const base = probe.paint('none', { lightSide:ls });
          const shaded = probe.paint('new', { lightSide:ls });
          out['light' + ls] = sides(shaded, base);
        });
        /* bunching: change down the garment is concentrated at the belt line */
        const shaded = probe.paint('new', { lightSide:1 });
        out.ops = probe.ops;
        const flatImg = probe.paint('flat', { lightSide:1 });
        const half = frame.waistHalf * .6, band = hh * .36;
        out.belt = H.roughness(shaded, Math.round(frame.waistY - hh * .12), Math.round(frame.waistY - hh * .12 + band), cx, half);
        out.chest = H.roughness(shaded, Math.round(frame.chestY - hh * .32), Math.round(frame.chestY - hh * .32 + band), cx, half);
        out.skirt = H.roughness(shaded, Math.round(frame.hipY + hh * .1), Math.round(frame.hipY + hh * .1 + band), cx, half);
        out.flatBelt = H.roughness(flatImg, Math.round(frame.waistY - hh * .12), Math.round(frame.waistY - hh * .12 + band), cx, half);
        out.unshadedBelt = H.roughness(none, Math.round(frame.waistY - hh * .12), Math.round(frame.waistY - hh * .12 + band), cx, half);
      } finally { probe.done(); }
      return out;
    }, { width:256, height:480, layer:'under', table:'bodyKind', kind:'undertunic', painter:'figure' });
    /* lightSide 1: the viewer's right is lit, so the left is darkened more */
    expect(result.light1.left).toBeGreaterThan(result.light1.right + 3);
    expect(result.light1.left).toBeGreaterThan(5);
    /* lightSide -1 mirrors it */
    expect(result['light-1'].right).toBeGreaterThan(result['light-1'].left + 3);
    expect(result['light-1'].right).toBeGreaterThan(5);
    expect(Math.abs(result.light1.left - result['light-1'].right) / result.light1.left).toBeLessThan(.4);
    /* bunching shows at the belt line, and neither the flat wash nor bare
       cloth has it */
    expect(result.belt).toBeGreaterThan(1);
    expect(result.belt).toBeGreaterThan(result.chest * 2);
    expect(result.belt).toBeGreaterThan(result.skirt * 2);
    expect(result.flatBelt).toBeLessThan(result.belt / 3);
    expect(result.unshadedBelt).toBeLessThan(.2);
    /* the work stays bounded: a few dozen draw calls */
    expect(result.ops).toBeGreaterThan(20);
    expect(result.ops).toBeLessThan(130);
  });

test('sleeves take the key and the bust shades its shoulders by lightSide',
  async function ({ page }, testInfo) {
    await serveEmpty(page);
    await openGame(page, testInfo);
    await installAll(page);
    const result = await page.evaluate(function () {
      const H = window.__shade, out = {};
      /* sleeves: each arm darkens on the side away from the light */
      const sleeves = window.__installProbe({ width:256, height:480, layer:'sleeves', table:'bodyKind',
        kind:'longTunic', painter:'sleeves', side:true });
      try {
        out.sleeves = [1, -1].map(function (ls) {
          const base = sleeves.paint('none', { lightSide:ls }), shaded = sleeves.paint('new', { lightSide:ls });
          const f = sleeves.frame, y0 = Math.round(f.chestY), y1 = Math.round(f.waistY);
          let shadow = 0, lit = 0, n = 0;
          [[0, f.cx], [f.cx, 256]].forEach(function (range) {
            let sSum = 0, lSum = 0, rows = 0;
            for (let y = y0; y <= y1; y++) {
              const s = H.span(base, y, 2, range[0], range[1]);
              if (!s) continue;
              const mid = (s.a + s.b) / 2;
              const dark = function (a, b) { return H.mean(base, y, y, a, b) - H.mean(shaded, y, y, a, b); };
              const left = dark(s.a, mid - 1), right = dark(mid + 1, s.b);
              /* the shadow direction is away from lightSide */
              sSum += ls === 1 ? left : right;
              lSum += ls === 1 ? right : left;
              rows++;
            }
            if (rows) { shadow += sSum / rows; lit += lSum / rows; n++; }
          });
          return { shadow:shadow / Math.max(1, n), lit:lit / Math.max(1, n), arms:n };
        });
      } finally { sleeves.done(); }
      /* bust shoulders */
      const bust = window.__installProbe({ width:256, height:288, frame:'bust', layer:'body', table:'bodyKind',
        kind:'longTunic', painter:'shoulders' });
      try {
        out.bust = [1, -1].map(function (ls) {
          const base = bust.paint('none', { lightSide:ls }), shaded = bust.paint('new', { lightSide:ls });
          const f = bust.frame, x = f.cx, sh = f.shoulderHalf;
          const dark = function (a, b) { return H.mean(base, 262, 288, a, b) - H.mean(shaded, 262, 288, a, b); };
          return { left:dark(x - sh * .8, x - sh * .1), right:dark(x + sh * .1, x + sh * .8),
            changed:H.hash(base) !== H.hash(shaded), again:H.hash(shaded) === H.hash(bust.paint('new', { lightSide:ls })) };
        });
        out.bustOps = bust.ops;
      } finally { bust.done(); }
      return out;
    });
    result.sleeves.forEach(function (arm, i) {
      expect(arm.arms, 'sleeves painted ' + i).toBe(2);
      expect(arm.shadow, 'sleeve shadow side ' + i).toBeGreaterThan(arm.lit + 2);
    });
    expect(result.bust[0].changed && result.bust[1].changed).toBe(true);
    expect(result.bust[0].again && result.bust[1].again).toBe(true);
    expect(result.bust[0].left).toBeGreaterThan(result.bust[0].right + 3);
    expect(result.bust[1].right).toBeGreaterThan(result.bust[1].left + 3);
    expect(result.bustOps).toBeGreaterThan(10);
    expect(result.bustOps).toBeLessThan(70);
  });

test('form shading is deterministic, pure, and the hook is the shipped one',
  async function ({ page }, testInfo) {
    await serveEmpty(page);
    await openGame(page, testInfo);
    await installAll(page);
    const result = await page.evaluate(function (cfg) {
      const H = window.__shade, probe = window.__installProbe(cfg), out = {};
      try {
        out.shipped = probe.shipped === FB.portraitFigure.formShade &&
          probe.shipped !== FB.portraitFigure.flatFormShade;
        const rng = FB.getRngState(), uid = FB.getUidCounter();
        const a = probe.paint('new', { lightSide:1 }), b = probe.paint('new', { lightSide:1 });
        out.same = H.hash(a) === H.hash(b);
        out.pure = JSON.stringify([FB.getRngState(), FB.getUidCounter()]) === JSON.stringify([rng, uid]);
        out.differsFromFlat = H.hash(a) !== H.hash(probe.paint('flat', { lightSide:1 }));
        out.differsFromNone = H.hash(a) !== H.hash(probe.paint('none', { lightSide:1 }));
        out.mirrors = H.hash(a) !== H.hash(probe.paint('new', { lightSide:-1 }));
        /* a hook that is handed no usable part draws nothing */
        const c = H.canvas(32, 32), ctx = c.getContext('2d');
        probe.current(ctx, null, function () {});
        probe.current(ctx, { view:'figure', cloth:{}, spec:{} }, function () {});
        probe.current(ctx, { view:'figure', cloth:{ base:[1, 2, 3], deep:[1, 2, 3] }, spec:{ lightSide:1 } }, function () {});
        out.inert = !H.read(c).data.some(function (v) { return v !== 0; });
      } finally { probe.done(); }
      out.restored = FB.portraitShapes.figure.hook('formShade') === FB.portraitFigure.formShade &&
        !FB.portraitShapes.figure.get('bodyKind', 'undertunic');
      return out;
    }, { width:256, height:480, layer:'under', table:'bodyKind', kind:'undertunic', painter:'figure' });
    expect(result).toEqual({ shipped:true, same:true, pure:true, differsFromFlat:true,
      differsFromNone:true, mirrors:true, inert:true, restored:true });
  });
