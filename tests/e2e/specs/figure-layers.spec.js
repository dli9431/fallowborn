'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/portrait.js',
  'js/portrait_anatomy.js',
  'js/portrait_poses.js',
  'js/portrait_figure.js',
  'js/mods.js',
  'data/figure_kinds.js',
  'data/figure_poses.js',
  'data/wardrobes.js',
  'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const WARDROBE_MOD = require('../fixtures/authoring/figure-layers-wardrobe.json');
const KIND_MOD = require('../fixtures/authoring/figure-layers-kind.json');

/* The layered figure and bust pipeline: each layer paints in its own
   region and order through test-only painters, a registered garment draws
   on its sleeves, a body item paints its kind, and two imported JSON mods
   (a wardrobe with layers, a figure kind record) take effect. Every case
   paints through FB.portraitShapes.preview on a 256 by 480 (figure) or 256
   by 288 (bust) canvas, one design pixel per canvas pixel, and checks the
   real figure and bust painters where it says so. */
test.describe.configure({ mode:'parallel' });

/* Painter files that may register shipped painters and kit hooks; every
   case serves them empty, so only its test painters paint and the shipped
   kinds the wardrobe mod names are free to register. */
const REGISTERING_FILES = ['js/portrait_body_kinds.js', 'js/portrait_armour.js',
  'js/portrait_cloaks.js', 'js/portrait_finish.js', 'js/portrait_carry.js'];

async function serveEmpty(page, files) {
  for (const file of files) {
    await page.route('**/' + file, function (route) {
      return route.fulfill({ contentType:'application/javascript', body:'' });
    });
  }
}

/* The figure painter files may load on the first figure paint. */
async function figureReady(page) {
  await page.evaluate(function () {
    const target = document.createElement('canvas');
    target.width = 192; target.height = 360;
    FB.paintPaperDoll(target, { id:'figure-layers-ready', name:'Ready', sex:'m', born:837,
      culture:Object.keys(FBDATA.cultures)[0], religion:'catholic', dyn:'of Ready', health:8, traits:[],
      station:0, role:'none' },
    { start:{ id:'867' }, date:{ year:867, season:0, day:1 } }, { tier:0, profession:'none', loadout:{} });
  });
  await page.waitForFunction(function () { return !!(window.FB && FB.portraitFigure && FB.portraitAnatomy); });
}

/* Page helpers, installed as window.__layers. Every probe record and
   registration is test-only and removed again by cleanup(). */
function installLayerHelpers() {
  const shapes = FB.portraitShapes.figure;
  const added = { kinds:[], items:[], wardrobes:[], garments:[], registered:[] };
  const hooks = {};
  ['formShade', 'variation', 'finish'].forEach(function (name) { hooks[name] = shapes.hook(name); });
  const state = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
  const era = FB.campaignEra(state);
  const savedCostume = FBDATA.eras[era].costume;
  const flags = {}, drawn = {}, calls = [];
  const geometry = { figure:null, bust:null };
  const COLORS = { body:[150, 60, 40], under:[230, 220, 190], over:[40, 70, 140], cloak:[30, 110, 60] };
  const MARK = { under:[250, 0, 250], body:[0, 250, 250], over:[250, 250, 0], back:[250, 120, 0],
    cloakFront:[0, 0, 250], sleeves:[120, 0, 250], tiraz:[255, 200, 0], patch:[0, 160, 0],
    bustBody:[0, 250, 250], bustOver:[250, 250, 0], bustCloak:[0, 0, 250], bustBack:[250, 120, 0] };

  function canvas(w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  }
  function hash(data) {
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  }
  function mapPoint(ctx, x, y) {
    const m = ctx.getTransform();
    return [x * m.a + m.e, y * m.d + m.f];
  }
  function mapRect(ctx, r) {
    const a = mapPoint(ctx, r[0], r[1]), b = mapPoint(ctx, r[2], r[3]);
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  }
  /* A point well inside the upper sleeve, below where hair may fall. */
  function sleeveMid(body, side) {
    const a = FB.portraitAnatomy.armPoints(body, side);
    return [a.shoulderX + (a.elbowX - a.shoulderX) * .7, a.shoulderY + (a.elbowY - a.shoulderY) * .7];
  }
  /* Regions, in design pixels, from the part's frame and body. */
  const RECTS = {
    under:function (part) {
      const f = part.frame, hh = f.headH;
      return [f.cx - f.hip.half * 1.3, f.chest.y, f.cx + f.hip.half * 1.3, part.body.hemY + hh * .35];
    },
    body:function (part) {
      const f = part.frame, hh = f.headH;
      return [f.cx - hh * .1, f.hip.y + hh * .1, f.cx + hh * .1, part.body.hemY - hh * .15];
    },
    over:function (part) {
      const f = part.frame, mids = [sleeveMid(part.body, -1), sleeveMid(part.body, 1)];
      const reach = Math.max(f.chest.half * 1.1, Math.abs(mids[0][0] - f.cx) + 3, Math.abs(mids[1][0] - f.cx) + 3);
      return [f.cx - reach, Math.min(f.chest.y, mids[0][1] - 3, mids[1][1] - 3), f.cx + reach, f.hip.y];
    },
    back:function (part) {
      const f = part.frame, hh = f.headH;
      return [f.cx - hh * 1.6, f.neckBase.y, f.cx + hh * 1.6, f.hip.y];
    },
    cloakFront:function (part) {
      const f = part.frame, hh = f.headH;
      return [f.cx - f.chest.half * .65, f.chest.y - hh * .1, f.cx - f.chest.half * .25, f.chest.y + hh * .12];
    },
    patch:function (part) {
      const f = part.frame, hh = f.headH;
      return [f.cx - hh * .12, f.chest.y, f.cx + hh * .12, f.chest.y + hh * .2];
    },
    sleeves:function (part) {
      const f = part.frame, hh = f.headH;
      return [f.cx - hh * 2, f.neckBase.y - hh, f.cx + hh * 2, part.body.hemY + hh];
    },
    tiraz:function (part) {
      const mid = sleeveMid(part.body, part.side), hh = part.body.headH;
      return [mid[0] - hh * .3, mid[1] - hh * .06, mid[0] + hh * .3, mid[1] + hh * .06];
    }
  };
  const BUST_RECTS = {
    bustBack:function (part) {
      const c = part.frame.chest;
      return [c.x - 125, part.frame.neckBase.y, c.x + 125, 288];
    },
    bustBody:function (part) { const c = part.frame.chest; return [c.x + 10, c.y - 10, c.x + 30, c.y + 10]; },
    bustOver:function (part) { const c = part.frame.chest; return [c.x + 22, c.y - 14, c.x + 42, c.y + 6]; },
    bustCloak:function (part) { const c = part.frame.chest; return [c.x + 34, c.y - 18, c.x + 54, c.y + 2]; }
  };
  function rectsFor(key) { return RECTS[key] || BUST_RECTS[key]; }
  /* A test painter: fills its region in its marker color (or, with
     cloth true, the part's cloth) unless its flag is off, and records the
     call and the region in canvas pixels. */
  function marker(key, cloth) {
    return function (ctx, part) {
      const r = rectsFor(key)(part);
      calls.push([key, part.layer, part.view, part.kind, part.side || 0,
        part.cloth.base.join(','), part.item ? part.item.defId : ''].join(':'));
      (drawn[key] = drawn[key] || []).push(mapRect(ctx, r));
      if (flags[key] === false) return;
      const fill = cloth ? part.cloth.base : MARK[key];
      ctx.fillStyle = 'rgb(' + fill.join(',') + ')';
      ctx.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
    };
  }
  /* A painter consulted at both sizes (a cloak's back): the figure's
     marker on the figure, the bust's on the bust. */
  function markers(figureKey, bustKey, cloth) {
    const figure = marker(figureKey, cloth), bust = marker(bustKey, cloth);
    return function (ctx, part) { return (part.view === 'figure' ? figure : bust)(ctx, part); };
  }
  function register(table, id, entry) {
    shapes.register(table, id, entry);
    added.registered.push([table, id]);
  }
  function unregister(table, id) {
    shapes.unregister(table, id);
    added.registered = added.registered.filter(function (row) { return row[0] !== table || row[1] !== id; });
  }
  /* A registered garment that draws a band on its own sleeves. */
  function garment(id) {
    FB.portraitShapes.register('garment', id, {
      label:function () { return 'Figure layers probe garment'; },
      shape:{ length:'knee' },
      paint:function (ctx, part) {
        if (part.layer !== 'sleeves') return;
        marker('tiraz')(ctx, Object.assign({ frame:{ headH:part.body.headH } }, part,
          { kind:part.id, view:'figure' }));
      }
    });
    added.garments.push(id);
  }
  /* Records, from the body's form shading, the frame in canvas pixels:
     points, the sleeves' midpoints and every test region. */
  function watchGeometry() {
    const original = shapes.hook('formShade');
    shapes.setHook('formShade', function (ctx, part, trace) {
      if (part.layer === 'body' && part.view === 'figure') {
        const f = part.frame, b = part.body, scale = ctx.getTransform().a, rects = {};
        Object.keys(RECTS).forEach(function (key) {
          if (key !== 'tiraz') rects[key] = mapRect(ctx, RECTS[key](part));
        });
        geometry.figure = { hh:f.headH * scale, hipHalf:f.hip.half * scale, chestHalf:f.chest.half * scale,
          cx:mapPoint(ctx, f.cx, 0)[0], neck:mapPoint(ctx, f.cx, f.neckBase.y)[1],
          chest:mapPoint(ctx, f.cx, f.chest.y)[1],
          waist:mapPoint(ctx, f.cx, f.waist.y)[1], hip:mapPoint(ctx, f.cx, f.hip.y)[1],
          hem:mapPoint(ctx, f.cx, b.hemY)[1],
          sleeves:[sleeveMid(b, -1), sleeveMid(b, 1)].map(function (p) { return mapPoint(ctx, p[0], p[1]); }),
          rects:rects };
      } else if (part.layer === 'body') {
        const rects = {};
        Object.keys(BUST_RECTS).forEach(function (key) { rects[key] = mapRect(ctx, BUST_RECTS[key](part)); });
        geometry.bust = { rects:rects };
      }
      return original(ctx, part, trace);
    });
  }
  function kind(id, layer, fallback, sleeves) {
    FBDATA.figureKinds[id] = { layer:layer, slot:layer === 'cloak' ? 'cloak' : 'body', name:'Probe ' + id,
      fallback:fallback, silhouette:{ length:'knee', sleeves:sleeves, opening:'none', closure:'none' } };
    added.kinds.push(id);
  }
  function item(id, art) {
    FBDATA.items[id] = { name:'Figure Layers ' + id, icon:'✦', rarity:'common', value:1, unique:false,
      eventOnly:true, slot:'body', ageMin:0, art:art };
    added.items.push(id);
  }
  function wardrobe(id, record) {
    FBDATA.wardrobes[id] = record;
    added.wardrobes.push(id);
  }
  function addCulture() {
    FBDATA.cultures.figure_layers_culture = { name:'Figure Layers', tradition:'other', dyn:'of_place',
      appearance:{ tone:1.2, fair:.3, red:.1 }, male:['Probe'], female:['Probe'] };
    FB.invalidateCultureData();
  }
  /* Dresses the probe in a wardrobe: the shipped dresses entries and item
     art profiles are set aside so the era costume dresses every probe and
     every item paints its own art. */
  function dress(id, fn) {
    const saved = FBDATA.wardrobes, profiles = FBDATA.itemArtProfiles, copy = {};
    Object.keys(saved).forEach(function (key) {
      const record = saved[key];
      if (record && record.dresses) {
        copy[key] = Object.assign({}, record);
        delete copy[key].dresses;
      } else copy[key] = record;
    });
    FBDATA.wardrobes = copy;
    FBDATA.itemArtProfiles = {};
    FBDATA.eras[era].costume = id;
    try { return fn(); } finally {
      FBDATA.wardrobes = saved;
      FBDATA.itemArtProfiles = profiles;
      FBDATA.eras[era].costume = savedCostume;
    }
  }
  /* The probe: its culture, test-only declared kinds and a wardrobe with
     a declared body kind as the garment and under, over and cloak layers,
     each in its own color. */
  function probe() {
    addCulture();
    kind('figureLayersUnder', 'under', 'tunic', 'long');
    kind('figureLayersBody', 'body', 'cote', 'long');
    kind('figureLayersOver', 'over', 'tunic', 'none');
    kind('figureLayersSleevedOver', 'over', 'tunic', 'long');
    kind('figureLayersCloak', 'cloak', 'none', 'none');
    wardrobe('figure_layers_probe', {
      garments:[{ garment:'figureLayersBody', color:COLORS.body }],
      under:[{ kind:'figureLayersUnder', color:COLORS.under }],
      over:[{ kind:'figureLayersOver', color:COLORS.over }],
      cloak:[{ kind:'figureLayersCloak', color:COLORS.cloak }]
    });
  }
  function costume(id) { FBDATA.eras[era].costume = id; }
  function worn(defId) { return { defId:defId, visualSeed:5, quality:'plain' }; }
  /* One preview paint: pixels, hash, the painter calls and their regions. */
  function paint(options) {
    calls.length = 0;
    Object.keys(drawn).forEach(function (key) { delete drawn[key]; });
    const figure = !options || options.frame !== 'bust';
    const target = canvas(256, figure ? 480 : 288);
    FB.portraitShapes.preview(target, Object.assign({ spec:{ culture:'figure_layers_culture', era:era,
      year:867, sex:'m', age:30, lightSide:1 } }, options || {}));
    const data = target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
    return { w:target.width, h:target.height, data:data, hash:hash(data), calls:calls.slice(),
      drawn:JSON.parse(JSON.stringify(drawn)) };
  }
  function person() {
    return { id:'figure-layers-man', name:'Figure layers', sex:'m', born:837, culture:'figure_layers_culture',
      religion:'catholic', dyn:'of Figure', health:8, traits:[], station:0, role:'none', era:era };
  }
  /* The live equipment-sheet figure and the bust portrait. */
  function liveFigure() {
    FB.clearPortraitCache();
    const target = canvas(192, 360);
    FB.paintPaperDoll(target, person(), state, { tier:0, profession:'none', loadout:{} });
    return hash(target.getContext('2d').getImageData(0, 0, 192, 360).data);
  }
  function liveBust() {
    FB.clearPortraitCache();
    const target = canvas(96, 108);
    FB.paintPortrait(target, person(), 867, { state:state, tier:0, profession:'none', loadout:{} });
    return hash(target.getContext('2d').getImageData(0, 0, 96, 108).data);
  }
  function changed(a, b, i) {
    return a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] ||
      a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3];
  }
  function inRect(r, x, y, slack) {
    slack = slack || 0;
    return x >= r[0] - slack && x <= r[2] + slack && y >= r[1] - slack && y <= r[3] + slack;
  }
  /* Changed pixels between two paints: how many, how many fall outside
     the given regions (two pixels of slack for edges) and how many satisfy
     a predicate. */
  function diff(a, b, rects, where) {
    const out = { count:0, outside:0, where:0 };
    for (let p = 0; p < a.w * a.h; p++) {
      if (!changed(a, b, p * 4)) continue;
      const x = p % a.w, y = Math.floor(p / a.w);
      out.count++;
      if (rects && !rects.some(function (r) { return inRect(r, x, y, 2); })) out.outside++;
      if (where && where(x, y, p * 4)) out.where++;
    }
    return out;
  }
  function near(data, i, color, tolerance) {
    return data[i + 3] === 255 && Math.abs(data[i] - color[0]) <= tolerance &&
      Math.abs(data[i + 1] - color[1]) <= tolerance && Math.abs(data[i + 2] - color[2]) <= tolerance;
  }
  /* Pixels of a color (within a tolerance) inside a region. */
  function count(a, rect, color, tolerance) {
    let n = 0;
    for (let y = Math.max(0, Math.ceil(rect[1])); y <= Math.min(a.h - 1, Math.floor(rect[3])); y++) {
      for (let x = Math.max(0, Math.ceil(rect[0])); x <= Math.min(a.w - 1, Math.floor(rect[2])); x++) {
        if (near(a.data, (y * a.w + x) * 4, color, tolerance || 0)) n++;
      }
    }
    return n;
  }
  function pixel(a, point) {
    const i = (Math.round(point[1]) * a.w + Math.round(point[0])) * 4;
    return [a.data[i], a.data[i + 1], a.data[i + 2], a.data[i + 3]];
  }
  /* Whether a recorded cloth ('r,g,b') is the wardrobe garment's color:
     the portrait shifts a garment's color by up to 12 per identity. */
  function garmentCloth(text, color) {
    const value = text.split(',').map(Number);
    return value.length === 3 && value.every(function (v, i) { return Math.abs(v - color[i]) <= 12; });
  }
  /* Whether a pixel is nearer one color than another. */
  function nearer(value, color, other) {
    function d(c) { return Math.pow(value[0] - c[0], 2) + Math.pow(value[1] - c[1], 2) + Math.pow(value[2] - c[2], 2); }
    return d(color) < d(other);
  }
  function overlap(a, b) {
    return [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  }
  function snapshot() {
    return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  }
  function cleanup() {
    added.registered.slice().forEach(function (row) { shapes.unregister(row[0], row[1]); });
    added.registered.length = 0;
    added.garments.forEach(function (id) { FB.portraitShapes.unregister('garment', id); });
    added.kinds.forEach(function (id) { delete FBDATA.figureKinds[id]; });
    added.items.forEach(function (id) { delete FBDATA.items[id]; });
    added.wardrobes.forEach(function (id) { delete FBDATA.wardrobes[id]; });
    added.garments.length = 0; added.kinds.length = 0; added.items.length = 0; added.wardrobes.length = 0;
    Object.keys(hooks).forEach(function (name) { shapes.setHook(name, hooks[name]); });
    FBDATA.eras[era].costume = savedCostume;
    if (FBDATA.cultures.figure_layers_culture) {
      delete FBDATA.cultures.figure_layers_culture;
      FB.invalidateCultureData();
    }
    Object.keys(flags).forEach(function (key) { delete flags[key]; });
    FB.clearPortraitCache();
  }
  window.__layers = { shapes:shapes, state:state, era:era, flags:flags, geometry:geometry, COLORS:COLORS,
    MARK:MARK, marker:marker, markers:markers, garmentCloth:garmentCloth, register:register,
    unregister:unregister, garment:garment,
    watchGeometry:watchGeometry, kind:kind, item:item, wardrobe:wardrobe, addCulture:addCulture, dress:dress,
    probe:probe, costume:costume, worn:worn, paint:paint, person:person, liveFigure:liveFigure, liveBust:liveBust,
    diff:diff, count:count, pixel:pixel, nearer:nearer, overlap:overlap, inRect:inRect, near:near,
    snapshot:snapshot, cleanup:cleanup };
}

test('a layered wardrobe paints under, body, over and cloak in their own figure regions and order',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGame(page, testInfo);
    await figureReady(page);
    await page.evaluate(installLayerHelpers);
    const result = await page.evaluate(function () {
      const L = window.__layers, out = {};
      const before = L.snapshot();
      try {
        L.probe();
        L.dress('figure_layers_probe', function () {
          L.watchGeometry();
          const bare = L.paint();
          const liveBare = L.liveFigure();
          L.register('bodyKind', 'figureLayersUnder', { figure:L.marker('under') });
          L.register('bodyKind', 'figureLayersBody', { figure:L.marker('body') });
          L.register('bodyKind', 'figureLayersOver', { figure:L.marker('over') });
          L.register('cloak', 'figureLayersCloak', { back:L.markers('back', 'bustBack'),
            front:L.marker('cloakFront') });
          const full = L.paint(), again = L.paint();
          const g = L.geometry.figure;
          out.deterministic = full.hash === again.hash;
          out.layered = full.hash !== bare.hash;
          out.calls = full.calls.map(function (call) { return call.split(':').slice(0, 5).join(':'); });
          out.cloths = full.calls.map(function (call) {
            const row = call.split(':');
            return row[0] === 'body' ? L.garmentCloth(row[5], L.COLORS.body) : row[5];
          });
          /* Each layer's painter changes pixels only in its own region. */
          out.regions = {};
          ['under', 'body', 'over', 'back', 'cloakFront'].forEach(function (key) {
            L.flags[key] = false;
            const off = L.paint();
            L.flags[key] = true;
            const d = L.diff(full, off, full.drawn[key]);
            out.regions[key] = { changed:d.count > 0, outside:d.outside };
            if (key === 'under') {
              /* beneath the body: none of the garment's skirt changes, and
                 it shows below the body's hem */
              out.under = { skirt:L.diff(full, off, null, function (x, y) {
                return Math.abs(x - g.cx) < g.hipHalf * .6 && y > g.hip + g.hh * .15 && y < g.hem - g.hh * .2;
              }).where, belowHem:L.count(full, [0, g.hem + g.hh * .1, 256, 480], L.MARK.under) > 0 };
            }
            if (key === 'over') {
              /* over the belt, under the sleeves */
              const belt = [g.cx, g.waist + g.hh * .05];
              out.over = { belt:L.pixel(full, belt).join(',') === L.MARK.over.concat(255).join(','),
                beltBelow:L.pixel(off, belt).join(',') !== L.MARK.over.concat(255).join(','),
                sleeves:g.sleeves.map(function (point) {
                  return L.inRect(full.drawn.over[0], point[0], point[1]) &&
                    L.pixel(full, point).join(',') === L.pixel(off, point).join(',');
                }) };
            }
          });
          /* the cloak's back is behind the body: it shows beside the figure
             and never on the garment between the neckline and the chest */
          const torso = [g.cx - g.chestHalf * .5, g.neck + g.hh * .15, g.cx + g.chestHalf * .5, g.chest - 2];
          out.back = { shows:L.count(full, full.drawn.back[0], L.MARK.back) > 0,
            onTorso:L.count(full, torso, L.MARK.back) };
          /* the cloak's front paints over the over layer */
          const front = L.overlap(full.drawn.cloakFront[0], full.drawn.over[0]);
          out.front = { cloak:L.count(full, front, L.MARK.cloakFront) > 0, over:L.count(full, front, L.MARK.over) };
          /* the live figure takes the same layers */
          const liveFull = L.liveFigure();
          out.live = { layered:liveFull !== liveBare, same:liveFull === L.liveFigure() };

          /* Every layer the pipeline paints calls the three kit hooks. */
          const hooked = [];
          ['formShade', 'variation', 'finish'].forEach(function (name) {
            const original = L.shapes.hook(name);
            L.shapes.setHook(name, function (a, b, c) {
              const part = name === 'formShade' ? b : a;
              hooked.push(name + ':' + part.layer + ':' + part.view);
              return original.apply(null, arguments);
            });
          });
          L.paint();
          L.paint({ frame:'bust' });
          out.hooks = hooked.filter(function (call, i) { return hooked.indexOf(call) === i; }).sort();
        });
      } finally {
        L.cleanup();
      }
      out.pure = L.snapshot() === before;
      return out;
    });

    expect(result.deterministic).toBe(true);
    expect(result.layered).toBe(true);
    expect(result.calls).toEqual([
      'back:back:figure:figureLayersCloak:0',
      'under:under:figure:figureLayersUnder:0',
      'body:body:figure:figureLayersBody:0',
      'over:over:figure:figureLayersOver:0',
      'cloakFront:cloakFront:figure:figureLayersCloak:0'
    ]);
    expect(result.cloths).toEqual(['30,110,60', '230,220,190', true, '40,70,140', '30,110,60']);
    expect(result.regions).toEqual({
      under:{ changed:true, outside:0 }, body:{ changed:true, outside:0 }, over:{ changed:true, outside:0 },
      back:{ changed:true, outside:0 }, cloakFront:{ changed:true, outside:0 }
    });
    expect(result.under).toEqual({ skirt:0, belowHem:true });
    expect(result.over).toEqual({ belt:true, beltBelow:true, sleeves:[true, true] });
    expect(result.back).toEqual({ shows:true, onTorso:0 });
    expect(result.front).toEqual({ cloak:true, over:0 });
    expect(result.live).toEqual({ layered:true, same:true });
    expect(result.hooks).toEqual(expect.arrayContaining([
      'formShade:body:figure', 'variation:body:figure', 'finish:body:figure',
      'formShade:sleeves:figure', 'variation:sleeves:figure', 'finish:sleeves:figure',
      'formShade:body:bust', 'variation:body:bust', 'finish:body:bust'
    ]));
    expect(result.pure).toBe(true);
  });

test('the bust paints back, body, over and cloak at the shoulders in order, each in its own region',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGame(page, testInfo);
    await figureReady(page);
    await page.evaluate(installLayerHelpers);
    const result = await page.evaluate(function () {
      const L = window.__layers, out = {};
      const before = L.snapshot();
      try {
        L.probe();
        L.dress('figure_layers_probe', function () {
          const bust = { frame:'bust' };
          const bare = L.paint(bust);
          const liveBare = L.liveBust();
          L.register('bodyKind', 'figureLayersBody', { shoulders:L.marker('bustBody') });
          L.register('bodyKind', 'figureLayersOver', { shoulders:L.marker('bustOver') });
          L.register('cloak', 'figureLayersCloak', { back:L.markers('back', 'bustBack'),
            shoulders:L.marker('bustCloak') });
          const full = L.paint(bust), again = L.paint(bust);
          out.deterministic = full.hash === again.hash;
          out.layered = full.hash !== bare.hash;
          out.calls = full.calls.map(function (call) { return call.split(':').slice(0, 5).join(':'); });
          out.cloths = full.calls.map(function (call) {
            const row = call.split(':');
            return row[0] === 'bustBody' ? L.garmentCloth(row[5], L.COLORS.body) : row[5];
          });
          out.regions = {};
          ['bustBack', 'bustBody', 'bustOver', 'bustCloak'].forEach(function (key) {
            L.flags[key] = false;
            const off = L.paint(bust);
            L.flags[key] = true;
            const d = L.diff(full, off, full.drawn[key]);
            out.regions[key] = { changed:d.count > 0, outside:d.outside };
          });
          /* the cloak's back is behind the torso: it shows beside it and
             never on the chest (the body's marker sits 10 to 30 pixels
             right of the chest point) */
          const mark = full.drawn.bustBody[0], chest = [mark[0] - 10, mark[1] + 10];
          out.back = { shows:L.count(full, full.drawn.bustBack[0], L.MARK.bustBack) > 0,
            onChest:L.count(full, [chest[0] - 6, chest[1] - 4, chest[0] + 4, chest[1] + 4], L.MARK.bustBack) };
          /* over above the body, the cloak above the over */
          const bodyOver = L.overlap(full.drawn.bustBody[0], full.drawn.bustOver[0]);
          const overCloak = L.overlap(full.drawn.bustOver[0], full.drawn.bustCloak[0]);
          out.order = { over:L.count(full, bodyOver, L.MARK.bustOver) > 0, body:L.count(full, bodyOver, L.MARK.bustBody),
            cloak:L.count(full, overCloak, L.MARK.bustCloak) > 0, overUnderCloak:L.count(full, overCloak, L.MARK.bustOver) };
          const liveFull = L.liveBust();
          out.live = { layered:liveFull !== liveBare, same:liveFull === L.liveBust() };
        });
      } finally {
        L.cleanup();
      }
      out.pure = L.snapshot() === before;
      return out;
    });

    expect(result.deterministic).toBe(true);
    expect(result.layered).toBe(true);
    expect(result.calls).toEqual([
      'bustBack:back:bust:figureLayersCloak:0',
      'bustBody:body:bust:figureLayersBody:0',
      'bustOver:over:bust:figureLayersOver:0',
      'bustCloak:cloak:bust:figureLayersCloak:0'
    ]);
    expect(result.cloths).toEqual(['30,110,60', true, '40,70,140', '30,110,60']);
    expect(result.regions).toEqual({ bustBack:{ changed:true, outside:0 }, bustBody:{ changed:true, outside:0 },
      bustOver:{ changed:true, outside:0 }, bustCloak:{ changed:true, outside:0 } });
    expect(result.back).toEqual({ shows:true, onChest:0 });
    expect(result.order).toEqual({ over:true, body:0, cloak:true, overUnderCloak:0 });
    expect(result.live).toEqual({ layered:true, same:true });
    expect(result.pure).toBe(true);
  });

test('the sleeves come from the outermost sleeved layer and a registered garment draws on its sleeves',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGame(page, testInfo);
    await figureReady(page);
    await page.evaluate(installLayerHelpers);
    const result = await page.evaluate(function () {
      const L = window.__layers, out = {};
      const before = L.snapshot();
      try {
        L.probe();
        L.wardrobe('figure_layers_sleeved', {
          garments:[{ garment:'figureLayersBody', color:L.COLORS.body }],
          over:[{ kind:'figureLayersSleevedOver', color:L.COLORS.over }]
        });
        L.wardrobe('figure_layers_sleeveless', {
          garments:[{ garment:'figureLayersBody', color:L.COLORS.body }],
          over:[{ kind:'figureLayersOver', color:L.COLORS.over }]
        });
        L.garment('figureLayersTiraz');
        L.wardrobe('figure_layers_tiraz', { garments:[{ garment:'figureLayersTiraz', color:L.COLORS.body }] });
        L.dress('figure_layers_sleeved', function () {
          L.watchGeometry();
          function sleeveColors(painted) {
            return L.geometry.figure.sleeves.map(function (point) {
              const value = L.pixel(painted, point);
              return L.nearer(value, L.COLORS.over, L.COLORS.body) ? 'over' : 'body';
            });
          }
          /* No painter: the over layer draws nothing and the sleeves stay
             the body's. */
          out.unpainted = sleeveColors(L.paint());
          /* A sleeved over kind with a sleeves painter draws the sleeves,
             in its cloth. */
          L.register('bodyKind', 'figureLayersSleevedOver', { figure:L.marker('patch'), sleeves:L.marker('sleeves') });
          const painted = L.paint();
          out.sleevesCalls = painted.calls.filter(function (call) { return call.indexOf('sleeves:') === 0; })
            .map(function (call) { return call.split(':').slice(0, 6).join(':'); });
          out.sleevesPainted = L.geometry.figure.sleeves.map(function (point) {
            return L.pixel(painted, point).slice(0, 3).join(',') === L.MARK.sleeves.join(',');
          });
          /* With only a figure painter, the built-in sleeves take its cloth. */
          L.unregister('bodyKind', 'figureLayersSleevedOver');
          L.register('bodyKind', 'figureLayersSleevedOver', { figure:L.marker('patch') });
          out.builtIn = sleeveColors(L.paint());
          /* A sleeveless over kind leaves the sleeves to the body. */
          L.register('bodyKind', 'figureLayersOver', { figure:L.marker('patch') });
          L.costume('figure_layers_sleeveless');
          out.sleeveless = sleeveColors(L.paint());

          /* A registered garment decorates its own sleeves inside them. */
          L.costume('figure_layers_tiraz');
          const banded = L.paint();
          L.flags.tiraz = false;
          const plain = L.paint();
          L.flags.tiraz = true;
          const bands = banded.drawn.tiraz || [];
          const d = L.diff(banded, plain, bands);
          out.tiraz = {
            calls:banded.calls.filter(function (call) { return call.indexOf('tiraz:') === 0; })
              .map(function (call) { return call.split(':').slice(0, 5).join(':'); }),
            changed:d.count > 0, outside:d.outside,
            sides:bands.map(function (rect) {
              const area = (rect[2] - rect[0]) * (rect[3] - rect[1]);
              const inside = L.diff(banded, plain, null, function (x, y) { return L.inRect(rect, x, y); }).where;
              return { banded:L.count(banded, rect, L.MARK.tiraz) > 0, clipped:inside > 0 && inside < area * .9 };
            }),
            same:L.paint().hash === banded.hash
          };
        });
      } finally {
        L.cleanup();
      }
      out.pure = L.snapshot() === before;
      return out;
    });

    expect(result.unpainted).toEqual(['body', 'body']);
    expect(result.sleevesCalls).toEqual([
      'sleeves:sleeves:figure:figureLayersSleevedOver:-1:40,70,140',
      'sleeves:sleeves:figure:figureLayersSleevedOver:1:40,70,140'
    ]);
    expect(result.sleevesPainted).toEqual([true, true]);
    expect(result.builtIn).toEqual(['over', 'over']);
    expect(result.sleeveless).toEqual(['body', 'body']);
    expect(result.tiraz.calls).toEqual(['tiraz:sleeves:figure:figureLayersTiraz:-1', 'tiraz:sleeves:figure:figureLayersTiraz:1']);
    expect(result.tiraz.changed).toBe(true);
    expect(result.tiraz.outside).toBe(0);
    expect(result.tiraz.sides).toEqual([{ banded:true, clipped:true }, { banded:true, clipped:true }]);
    expect(result.tiraz.same).toBe(true);
    expect(result.pure).toBe(true);
  });

test('a body item paints its declared kind instead of a gambeson and an over item dresses its own layer',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGame(page, testInfo);
    await figureReady(page);
    await page.evaluate(installLayerHelpers);
    const result = await page.evaluate(function () {
      const L = window.__layers, out = {};
      const before = L.snapshot();
      try {
        L.probe();
        L.wardrobe('figure_layers_cote', { garments:[{ garment:'cote', color:L.COLORS.body }] });
        const cloth = { cloths:['#2a5a8a'], threads:['#d9b650'] };
        L.item('figure_layers_jack', Object.assign({ kind:'jack' }, cloth));
        L.item('figure_layers_coat', Object.assign({ kind:'figureLayersBody' }, cloth));
        L.item('figure_layers_plain', Object.assign({ kind:'figureLayersUnknownArt' }, cloth));
        L.item('figure_layers_over_item', { kind:'figureLayersOver', metals:['#a0a8b0'], threads:['#d9b650'] });
        L.dress('figure_layers_cote', function () {
          L.watchGeometry();
          function wear(defId, frame) {
            return L.paint(Object.assign({ item:L.worn(defId) }, frame ? { frame:frame } : {}));
          }
          const none = L.paint(), noneBust = L.paint({ frame:'bust' });
          const jack = wear('figure_layers_jack'), coat = wear('figure_layers_coat'), plain = wear('figure_layers_plain');
          out.fallback = { kindIsFallback:coat.hash === plain.hash, notGambeson:coat.hash !== jack.hash,
            jackIsGambeson:jack.hash !== plain.hash };
          L.register('bodyKind', 'figureLayersBody', { figure:L.marker('body') });
          const painted = wear('figure_layers_coat');
          out.painter = { differs:painted.hash !== plain.hash && painted.hash !== jack.hash,
            calls:painted.calls.map(function (call) { return call.split(':').slice(0, 7).join(':'); }) };

          /* An over item with no painter replaces the garment; with its
             painter it is worn over the unchanged garment in its own
             colors. */
          const swapped = wear('figure_layers_over_item'), swappedBust = wear('figure_layers_over_item', 'bust');
          const rects = L.geometry.figure.rects;
          out.unpaintedOver = { outside:L.diff(swapped, none, [rects.over]).outside > 0,
            bust:swappedBust.hash !== noneBust.hash };
          L.register('bodyKind', 'figureLayersOver', { figure:L.marker('over', true) });
          const layered = wear('figure_layers_over_item'), layeredBust = wear('figure_layers_over_item', 'bust');
          const d = L.diff(layered, none, layered.drawn.over);
          out.layeredOver = { changed:d.count > 0, outside:d.outside,
            colored:L.count(layered, layered.drawn.over[0], [160, 168, 176]) > 0,
            calls:layered.calls.map(function (call) { return call.split(':').slice(0, 7).join(':'); }),
            bust:layeredBust.hash === noneBust.hash };
        });
      } finally {
        L.cleanup();
      }
      out.pure = L.snapshot() === before;
      return out;
    });

    expect(result.fallback).toEqual({ kindIsFallback:true, notGambeson:true, jackIsGambeson:true });
    expect(result.painter).toEqual({ differs:true,
      calls:['body:body:figure:figureLayersBody:0:42,90,138:figure_layers_coat'] });
    expect(result.unpaintedOver).toEqual({ outside:true, bust:true });
    expect(result.layeredOver).toEqual({ changed:true, outside:0, colored:true,
      calls:['over:over:figure:figureLayersOver:0:160,168,176:figure_layers_over_item'], bust:true });
    expect(result.pure).toBe(true);
  });

test('an imported wardrobe mod dresses the under, over and cloak layers in its colors at figure and bust',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGameWithMods(page, testInfo, [JSON.stringify(WARDROBE_MOD)]);
    await figureReady(page);
    await page.evaluate(installLayerHelpers);
    const result = await page.evaluate(function () {
      const L = window.__layers, out = {};
      const UNDER = [232, 222, 196], OVER = [36, 72, 150], CLOAK = [30, 112, 64];
      out.faults = FB.validateWardrobeData();
      L.addCulture();
      L.wardrobe('figure_layers_bare', { garments:[{ garment:'longTunic', color:[120, 52, 40] }] });
      try {
        L.dress('figure_layers_mod_court', function () {
          L.watchGeometry();
          const look = FB.characterLook(L.person(), 867, L.state, { tier:0, profession:'none', loadout:{} });
          out.look = Object.keys(look.layers || {}).map(function (layer) {
            return layer + ':' + look.layers[layer].kind + ':' + look.layers[layer].raw.join(',');
          });
          L.register('bodyKind', 'undertunic', { figure:L.marker('under', true) });
          L.register('bodyKind', 'surcoat', { figure:L.marker('over', true), shoulders:L.marker('bustOver', true) });
          L.register('cloak', 'pinnedCloak', { back:L.markers('back', 'bustBack', true),
            front:L.marker('cloakFront', true), shoulders:L.marker('bustCloak', true) });
          const figure = L.paint(), bust = L.paint({ frame:'bust' });
          const g = L.geometry.figure;
          out.figureCalls = figure.calls.map(function (call) { return call.split(':').slice(0, 6).join(':'); });
          out.bustCalls = bust.calls.map(function (call) { return call.split(':').slice(0, 6).join(':'); });
          out.figurePixels = {
            under:L.count(figure, [0, g.hem + g.hh * .1, 256, 480], UNDER) > 0,
            over:L.count(figure, figure.drawn.over[0], OVER) > 0,
            back:L.count(figure, figure.drawn.back[0], CLOAK) > 0,
            front:L.count(figure, figure.drawn.cloakFront[0], CLOAK) > 0
          };
          out.bustPixels = { over:L.count(bust, bust.drawn.bustOver[0], OVER) > 0,
            cloak:L.count(bust, bust.drawn.bustCloak[0], CLOAK) > 0 };
          L.costume('figure_layers_bare');
          out.bare = L.paint().calls.concat(L.paint({ frame:'bust' }).calls);
        });
      } finally {
        L.cleanup();
      }
      return out;
    });

    expect(result.faults).toEqual([]);
    expect(result.look).toEqual(['under:undertunic:232,222,196', 'over:surcoat:36,72,150',
      'cloak:pinnedCloak:30,112,64']);
    expect(result.figureCalls).toEqual([
      'back:back:figure:pinnedCloak:0:30,112,64',
      'under:under:figure:undertunic:0:232,222,196',
      'over:over:figure:surcoat:0:36,72,150',
      'cloakFront:cloakFront:figure:pinnedCloak:0:30,112,64'
    ]);
    expect(result.bustCalls).toEqual([
      'bustBack:back:bust:pinnedCloak:0:30,112,64',
      'bustOver:over:bust:surcoat:0:36,72,150',
      'bustCloak:cloak:bust:pinnedCloak:0:30,112,64'
    ]);
    expect(result.figurePixels).toEqual({ under:true, over:true, back:true, front:true });
    expect(result.bustPixels).toEqual({ over:true, cloak:true });
    expect(result.bare).toEqual([]);
  });

test('an imported figure kind record dresses its item at its own layer and gives the sleeves its cut',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGameWithMods(page, testInfo, [JSON.stringify(KIND_MOD)]);
    await figureReady(page);
    await page.evaluate(installLayerHelpers);
    const result = await page.evaluate(function () {
      const L = window.__layers, out = {};
      const WARD = [150, 60, 40], ITEM = [42, 90, 138];
      const record = FB.figureKinds.get('layeredTabard');
      out.kind = { layer:record.layer, label:FB.figureKinds.label('layeredTabard'),
        art:FBDATA.items.figure_layers_tabard.art.kind, faults:FB.figureKinds.faults(FBDATA) };
      L.addCulture();
      L.wardrobe('figure_layers_cote', { garments:[{ garment:'cote', color:WARD }] });
      try {
        L.dress('figure_layers_cote', function () {
          L.watchGeometry();
          function wear(frame) {
            return L.paint(Object.assign({ item:L.worn('figure_layers_tabard') }, frame ? { frame:frame } : {}));
          }
          function sleeves(painted) {
            return L.geometry.figure.sleeves.map(function (point) {
              return L.nearer(L.pixel(painted, point), ITEM, WARD) ? 'item' : 'wardrobe';
            });
          }
          const none = L.paint(), noneBust = L.paint({ frame:'bust' });
          const g = L.geometry.figure, rects = g.rects;
          function skirt(x, y) {
            return Math.abs(x - g.cx) < g.hipHalf * .5 && y > g.hip + g.hh * .2 && y < g.hem - g.hh * .2;
          }
          /* No painter: the tabard replaces the garment with its fallback. */
          const swapped = wear();
          out.unpainted = { outside:L.diff(swapped, none, [rects.over]).outside > 0,
            skirt:L.diff(swapped, none, null, skirt).where > 0, bust:wear('bust').hash !== noneBust.hash };
          /* Its painter dresses it over the garment, and its long sleeves
             make the sleeves its own. */
          L.register('bodyKind', 'layeredTabard', { figure:L.marker('over', true) });
          const layered = wear();
          out.layered = { colored:L.count(layered, layered.drawn.over[0], ITEM) > 0,
            skirt:L.diff(layered, none, null, skirt).where, sleeves:sleeves(layered),
            bust:wear('bust').hash === noneBust.hash,
            calls:layered.calls.map(function (call) { return call.split(':').slice(0, 7).join(':'); }) };
          /* The record's sleeves decide: sleeveless, the sleeves stay the
             garment's. */
          const cut = record.silhouette.sleeves;
          record.silhouette.sleeves = 'none';
          try { out.sleeveless = sleeves(wear()); } finally { record.silhouette.sleeves = cut; }
          out.same = wear().hash === layered.hash;
        });
      } finally {
        L.cleanup();
      }
      return out;
    });

    expect(result.kind).toEqual({ layer:'over', label:'Layered tabard', art:'layeredTabard', faults:[] });
    expect(result.unpainted).toEqual({ outside:true, skirt:true, bust:true });
    expect(result.layered).toEqual({ colored:true, skirt:0, sleeves:['item', 'item'], bust:true,
      calls:['over:over:figure:layeredTabard:0:42,90,138:figure_layers_tabard'] });
    expect(result.sleeveless).toEqual(['wardrobe', 'wardrobe']);
    expect(result.same).toBe(true);
  });
