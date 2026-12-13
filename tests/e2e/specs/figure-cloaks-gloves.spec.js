'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_cloaks.js',
  'js/portrait_anatomy.js',
  'js/portrait_poses.js',
  'js/portrait_figure.js',
  'js/items.js',
  'js/mods.js',
  'data/figure_kinds.js',
  'data/figure_poses.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openGameWithMods } = require('../support/figure-files');

test.describe.configure({ mode:'parallel' });

/* This task's own kinds; the spec asserts on these and never loops over
   every declared kind. */
const CLOAKS = ['pinnedCloak', 'tablionCloak', 'semicircularCloak', 'furMantle', 'hoodedCloak', 'cape'];
const GLOVES = ['gloves', 'hawkingGlove', 'mittens', 'mailMittens', 'gauntlets'];
const FORMS = ['relaxed', 'fist', 'open', 'clasped', 'onBelt', 'onHilt', 'holding'];

function fixtureText(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'authoring',
    'figure-cloaks-gloves-' + name + '.json'), 'utf8');
}

/* Page-side helpers: paint through the preview painter and compare pixels.
   Nothing here touches game state. */
function installHelpers() {
  const canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
  const paint = function (options, w, h) {
    const target = canvas(w || 192, h || 360);
    FB.portraitShapes.preview(target, options);
    const data = target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
    let hash = 2166136261, ink = 0;
    for (let i = 0; i < data.length; i++) { hash ^= data[i]; hash = Math.imul(hash, 16777619); }
    for (let i = 3; i < data.length; i += 4) if (data[i]) ink++;
    return { hash:hash >>> 0, ink:ink, data:data, w:target.width, h:target.height };
  };
  const fig = function (options) { return paint(options, 192, 360); };
  const bust = function (options) { return paint(Object.assign({ frame:'bust' }, options), 192, 216); };
  /* pixels opaque in a and clear in b */
  const added = function (a, b) {
    let n = 0;
    for (let i = 3; i < a.data.length; i += 4) if (a.data[i] > 0 && b.data[i] === 0) n++;
    return n;
  };
  /* pixels opaque in both whose color differs */
  const changed = function (a, b) {
    let n = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      if (a.data[i + 3] > 0 && b.data[i + 3] > 0 && (Math.abs(a.data[i] - b.data[i]) > 8 ||
          Math.abs(a.data[i + 1] - b.data[i + 1]) > 8 || Math.abs(a.data[i + 2] - b.data[i + 2]) > 8)) n++;
    }
    return n;
  };
  /* pixels opaque in a whose color is within distance of the rgb */
  const near = function (a, rgb, distance) {
    let n = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      if (a.data[i + 3] < 250) continue;
      const d = Math.abs(a.data[i] - rgb[0]) + Math.abs(a.data[i + 1] - rgb[1]) + Math.abs(a.data[i + 2] - rgb[2]);
      if (d <= distance) n++;
    }
    return n;
  };
  /* opaque pixels where channel c leads the other two by at least margin */
  const lead = function (a, c, margin) {
    let n = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      if (a.data[i + 3] < 250) continue;
      const v = [a.data[i], a.data[i + 1], a.data[i + 2]];
      if (v[c] - v[(c + 1) % 3] >= margin && v[c] - v[(c + 2) % 3] >= margin) n++;
    }
    return n;
  };
  /* a half of the image: x from lo to hi (fractions of the width) */
  const half = function (a, lo, hi) {
    const out = [];
    for (let y = 0; y < a.h; y++) {
      for (let x = Math.floor(a.w * lo); x < Math.floor(a.w * hi); x++) {
        const i = (y * a.w + x) * 4;
        out.push(a.data[i], a.data[i + 1], a.data[i + 2], a.data[i + 3]);
      }
    }
    return out.join(',');
  };
  const posed = function (form) {
    const record = JSON.parse(JSON.stringify(FBDATA.figurePoses.today));
    delete record.default;
    record.arms.right.hand = form;
    record.arms.left.hand = form;
    return record;
  };
  const item = function (id, art) {
    FBDATA.items[id] = { name:'Cloak Probe ' + id, icon:'✦', rarity:'common', value:1, unique:false,
      eventOnly:true, slot:'body', ageMin:0, art:art };
    return { defId:id, visualSeed:9, quality:'plain' };
  };
  window.__cg = { canvas:canvas, paint:paint, fig:fig, bust:bust, added:added, changed:changed,
    near:near, lead:lead, half:half, posed:posed, item:item };
}

test('each cloak kind paints behind the body and over the shoulders at figure and bust size, deterministically',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (kinds) {
      const C = window.__cg, shapes = FB.portraitShapes.figure, out = { kinds:{} };
      const before = JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
      out.registered = shapes.ids('cloak');
      out.painters = shapes.painters('cloak');
      const bare = C.fig({}), bareBust = C.bust({});
      const backs = [], fronts = [], bustBacks = [], bustFronts = [];
      kinds.forEach(function (kind) {
        const back = C.fig({ layer:'back', kind:kind }), front = C.fig({ layer:'cloakFront', kind:kind });
        const stack = C.fig({ kind:kind });
        const bBack = C.bust({ layer:'back', kind:kind }), bFront = C.bust({ layer:'cloak', kind:kind });
        const bStack = C.bust({ kind:kind });
        backs.push(back.hash); fronts.push(front.hash); bustBacks.push(bBack.hash); bustFronts.push(bFront.hash);
        /* pixels of the back layer that sit inside the bare body */
        let candidates = 0, equal = 0;
        for (let i = 0; i < bare.data.length; i += 4) {
          if (bare.data[i + 3] === 255 && back.data[i + 3] > 0 && front.data[i + 3] === 0) {
            candidates++;
            if (Math.abs(stack.data[i] - bare.data[i]) < 12 && Math.abs(stack.data[i + 1] - bare.data[i + 1]) < 12 &&
                Math.abs(stack.data[i + 2] - bare.data[i + 2]) < 12) equal++;
          }
        }
        out.kinds[kind] = {
          figure:[back.ink > 0, front.ink > 0,
            C.fig({ layer:'back', kind:kind }).hash === back.hash,
            C.fig({ layer:'cloakFront', kind:kind }).hash === front.hash,
            C.fig({ kind:kind }).hash === stack.hash],
          behindFigure:C.added(stack, bare) > 50,
          overFigure:C.changed(stack, bare) > 50,
          hiddenByBody:candidates > 200 && equal / candidates > .97,
          bust:[bBack.ink > 0, bFront.ink > 0,
            C.bust({ layer:'back', kind:kind }).hash === bBack.hash,
            C.bust({ layer:'cloak', kind:kind }).hash === bFront.hash,
            C.bust({ kind:kind }).hash === bStack.hash],
          behindBust:C.added(bStack, bareBust) > 30,
          overBust:C.changed(bStack, bareBust) > 30
        };
      });
      const distinct = function (list) { return new Set(list).size; };
      out.distinct = [distinct(backs), distinct(fronts), distinct(bustBacks), distinct(bustFronts)];
      out.pure = JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter() === before;
      return out;
    }, CLOAKS);

    expect(result.registered).toEqual(expect.arrayContaining(CLOAKS));
    expect(result.painters).toEqual(['back', 'front', 'shoulders']);
    CLOAKS.forEach(function (kind) {
      const row = result.kinds[kind];
      expect(row.figure, kind + ' figure layers').toEqual([true, true, true, true, true]);
      expect(row.behindFigure, kind + ' shows behind the figure').toBe(true);
      expect(row.overFigure, kind + ' covers the figure').toBe(true);
      expect(row.hiddenByBody, kind + ' back is hidden by the body').toBe(true);
      expect(row.bust, kind + ' bust layers').toEqual([true, true, true, true, true]);
      expect(row.behindBust, kind + ' shows behind the bust').toBe(true);
      expect(row.overBust, kind + ' drapes over the bust shoulders').toBe(true);
    });
    expect(result.distinct[0]).toBe(CLOAKS.length);
    expect(result.distinct[1]).toBe(CLOAKS.length);
    expect(result.distinct[2]).toBeGreaterThanOrEqual(4);
    expect(result.distinct[3]).toBe(CLOAKS.length);
    expect(result.pure).toBe(true);
  });

test('each glove kind paints in every hand form, deterministically, and a hawking glove covers one hand',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const kinds = input.kinds, forms = input.forms;
      const C = window.__cg, shapes = FB.portraitShapes.figure, out = { kinds:{} };
      const before = JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
      out.registered = shapes.ids('gloves');
      out.painters = shapes.painters('gloves');
      const perForm = {};
      forms.forEach(function (form) { perForm[form] = []; });
      kinds.forEach(function (kind) {
        const row = { inked:[], repeat:[], bare:[], hashes:[] };
        forms.forEach(function (form) {
          const options = { layer:'hands', kind:kind, pose:C.posed(form) };
          const gloved = C.fig(options), bare = C.fig({ layer:'hands', pose:C.posed(form) });
          row.inked.push(gloved.ink > 0);
          row.repeat.push(C.fig(options).hash === gloved.hash);
          row.bare.push(gloved.hash !== bare.hash);
          row.hashes.push(gloved.hash);
          perForm[form].push(gloved.hash);
        });
        /* a hand on a hilt is the same closed fist as a holding hand; with no
           item to close on the two paint alike, and every other form differs */
        const hilt = forms.indexOf('onHilt'), held = forms.indexOf('holding');
        row.formsDiffer = new Set(row.hashes.filter(function (h, i) { return i !== hilt; })).size === forms.length - 1;
        row.hiltIsGrip = row.hashes[hilt] === row.hashes[held];
        out.kinds[kind] = row;
      });
      out.kindsDiffer = forms.map(function (form) { return new Set(perForm[form]).size === kinds.length; });
      const relaxed = C.posed('relaxed');
      const bare = C.fig({ layer:'hands', pose:relaxed });
      const hawking = C.fig({ layer:'hands', kind:'hawkingGlove', pose:relaxed });
      const plain = C.fig({ layer:'hands', kind:'gloves', pose:relaxed });
      out.hawking = { rightBare:C.half(hawking, 0, .5) === C.half(bare, 0, .5),
        leftGloved:C.half(hawking, .5, 1) !== C.half(bare, .5, 1),
        plainBoth:C.half(plain, 0, .5) !== C.half(bare, 0, .5) && C.half(plain, .5, 1) !== C.half(bare, .5, 1) };
      const hawkFist = C.fig({ layer:'hands', kind:'hawkingGlove', pose:C.posed('fist') });
      const bareFist = C.fig({ layer:'hands', pose:C.posed('fist') });
      out.hawkingFist = C.half(hawkFist, 0, .5) !== C.half(hawking, 0, .5) && hawkFist.ink > bareFist.ink;
      /* Materials come from the worn item's art. The gloves slot is not a
         visible slot yet, so the part a preview paint gives the painter is
         captured and handed to the painter with an item attached. */
      let captured = null;
      const previous = shapes.setHook('formShade', function (ctx, part) { if (!captured) captured = part; });
      try { C.fig({ layer:'hands', kind:'gloves', pose:C.posed('open') }); } finally { shapes.setHook('formShade', previous); }
      const direct = function (kind, art) {
        const target = C.canvas(384, 720), ctx = target.getContext('2d');
        ctx.scale(1.5, 1.5);
        const part = Object.assign({}, captured, { kind:kind, item:art ? { defId:'cloak_probe', slot:'gloves',
          quality:'plain', rarity:'common', visualSeed:9, motif:'', origin:null,
          art:Object.assign({ kind:kind }, art) } : null });
        shapes.get('gloves', kind).hands(ctx, part);
        return { data:ctx.getImageData(0, 0, 384, 720).data };
      };
      out.colors = [C.lead(direct('gloves', { leathers:['#2244aa'] }), 2, 40) > 30,
        C.lead(direct('mittens', { cloths:['#c0392b'] }), 0, 60) > 30,
        C.lead(direct('gauntlets', { metals:['#40a050'] }), 1, 30) > 30];
      out.uncolored = [captured !== null && C.lead(direct('gloves', null), 2, 40) < 30];
      out.pure = JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter() === before;
      return out;
    }, { kinds:GLOVES, forms:FORMS });

    expect(result.registered).toEqual(expect.arrayContaining(GLOVES));
    expect(result.painters).toEqual(['hands']);
    GLOVES.forEach(function (kind) {
      const row = result.kinds[kind];
      expect(row.inked, kind + ' paints in every form').toEqual(FORMS.map(function () { return true; }));
      expect(row.repeat, kind + ' repeats in every form').toEqual(FORMS.map(function () { return true; }));
      expect(row.bare, kind + ' differs from bare hands in every form').toEqual(FORMS.map(function () { return true; }));
      expect(row.formsDiffer, kind + ' draws each form differently').toBe(true);
      expect(row.hiltIsGrip, kind + ' closes a hand on a hilt as it grips').toBe(true);
    });
    expect(result.kindsDiffer).toEqual(FORMS.map(function () { return true; }));
    expect(result.hawking).toEqual({ rightBare:true, leftGloved:true, plainBoth:true });
    expect(result.hawkingFist).toBe(true);
    expect(result.colors).toEqual([true, true, true]);
    expect(result.uncolored).toEqual([true]);
    expect(result.pure).toBe(true);
  });

test('every cloak and glove painter calls the form shading, variation and finish hooks and leaves other figures unchanged',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const cloaks = input.cloaks, gloves = input.gloves;
      const C = window.__cg, shapes = FB.portraitShapes.figure, out = {};
      const calls = [];
      const hooks = {};
      ['formShade', 'variation', 'finish'].forEach(function (name) { hooks[name] = shapes.hook(name); });
      function watch() {
        shapes.setHook('formShade', function (ctx, part, trace) { calls.push('formShade:' + part.layer + ':' + typeof trace); });
        ['variation', 'finish'].forEach(function (name) {
          shapes.setHook(name, function (part) {
            calls.push(name + ':' + part.layer);
            return { paint:function (ctx, decorated) { calls.push('decoration:' + name + ':' + decorated.layer); } };
          });
        });
      }
      function restore() {
        Object.keys(hooks).forEach(function (name) { shapes.setHook(name, hooks[name]); });
      }
      const seen = {};
      try {
        watch();
        cloaks.forEach(function (kind) {
          calls.length = 0;
          C.fig({ kind:kind }); C.bust({ kind:kind });
          seen[kind] = calls.slice();
        });
        gloves.forEach(function (kind) {
          calls.length = 0;
          C.fig({ layer:'hands', kind:kind });
          seen[kind] = calls.slice();
        });
      } finally { restore(); }
      out.seen = seen;
      out.restored = [0, 1, 2].every(function (i) {
        return shapes.hook(['formShade', 'variation', 'finish'][i]) === hooks[['formShade', 'variation', 'finish'][i]];
      });

      /* without a cloak or gloves the figure and the bust are the same
         pixels as with every cloak and glove painter withdrawn */
      const identities = [{}, { spec:{ sex:'f', age:40 } }, { spec:{ year:1204, tier:3 } },
        { item:{ defId:'padded_jack', visualSeed:3, quality:'plain' } }, { kind:'robe' }];
      /* a wardrobe may dress a figure in a cloak of its own by rank, so those
         rules are set aside while these figures are painted */
      const wardrobes = FBDATA.wardrobes, cloakless = {};
      Object.keys(wardrobes).forEach(function (id) {
        cloakless[id] = Object.assign({}, wardrobes[id]);
        delete cloakless[id].cloak;
      });
      function all() {
        const hashes = [];
        FBDATA.wardrobes = cloakless;
        try {
          identities.forEach(function (options) {
            hashes.push(C.fig(options).hash, C.bust(options).hash);
          });
        } finally { FBDATA.wardrobes = wardrobes; }
        return hashes;
      }
      const withPainters = all();
      const saved = [];
      ['cloak', 'gloves'].forEach(function (table) {
        shapes.ids(table).forEach(function (id) {
          const record = shapes.get(table, id), entry = {};
          shapes.painters(table).forEach(function (painter) {
            if (typeof record[painter] === 'function') entry[painter] = record[painter];
          });
          saved.push([table, id, entry]);
        });
      });
      let withdrawn = [];
      try {
        saved.forEach(function (row) { shapes.unregister(row[0], row[1]); });
        withdrawn = all();
        out.withdrawnCloak = C.fig({ kind:'furMantle' }).hash === C.fig({}).hash;
      } finally {
        saved.forEach(function (row) { shapes.register(row[0], row[1], row[2]); });
      }
      out.unchanged = JSON.stringify(withPainters) === JSON.stringify(withdrawn);
      out.reregistered = saved.length === shapes.ids('cloak').length + shapes.ids('gloves').length &&
        C.fig({ kind:'furMantle' }).hash !== C.fig({}).hash;
      return out;
    }, { cloaks:CLOAKS, gloves:GLOVES });

    CLOAKS.forEach(function (kind) {
      const calls = result.seen[kind];
      ['formShade:back:function', 'variation:back', 'finish:back', 'decoration:variation:back', 'decoration:finish:back',
        'formShade:cloakFront:function', 'variation:cloakFront', 'finish:cloakFront',
        'decoration:variation:cloakFront', 'decoration:finish:cloakFront',
        'formShade:cloak:function', 'variation:cloak', 'finish:cloak'].forEach(function (call) {
        expect(calls, kind + ' calls ' + call).toContain(call);
      });
    });
    GLOVES.forEach(function (kind) {
      const calls = result.seen[kind];
      ['formShade:hands:function', 'variation:hands', 'finish:hands', 'decoration:variation:hands',
        'decoration:finish:hands'].forEach(function (call) {
        expect(calls, kind + ' calls ' + call).toContain(call);
      });
    });
    expect(result.restored).toBe(true);
    expect(result.unchanged).toBe(true);
    expect(result.withdrawnCloak).toBe(true);
    expect(result.reregistered).toBe(true);
  });

/* Two independent JSON mods each add a cloak item of a declared kind. */
[
  { fixture:'travel', id:'figure_cloak_mod_travel', kind:'tablionCloak', cloth:2, metal:[255, 43, 214] },
  { fixture:'winter', id:'figure_cloak_mod_winter', kind:'hoodedCloak', cloth:1, metal:[51, 224, 176] }
].forEach(function (config) {
  test('an imported mod adds a ' + config.kind + ' cloak item that paints on the figure and the bust (' + config.fixture + ')',
    async function ({ page }, testInfo) {
      await openGameWithMods(page, testInfo, [fixtureText(config.fixture)]);
      await page.evaluate(installHelpers);
      const result = await page.evaluate(function (c) {
        const P = window.__cg, out = {};
        const def = FBDATA.items[c.id], snapshot = { defId:c.id, visualSeed:9, quality:'plain' };
        out.def = def ? { kind:def.art.kind, slot:def.slot, fault:FB.itemPresentationFault(def) } : null;
        out.declared = FB.figureKinds.get(c.kind).layer;
        out.painter = !!FB.portraitShapes.figure.get('cloak', c.kind);
        const bareFigure = P.fig({}), bareBust = P.bust({});
        const back = P.fig({ layer:'back', item:snapshot }), front = P.fig({ layer:'cloakFront', item:snapshot });
        const stack = P.fig({ item:snapshot }), bStack = P.bust({ item:snapshot });
        out.paints = [back.ink > 0, front.ink > 0, P.added(stack, bareFigure) > 50, P.changed(stack, bareFigure) > 50,
          P.added(bStack, bareBust) > 30, P.changed(bStack, bareBust) > 30];
        out.repeat = P.fig({ layer:'cloakFront', item:snapshot }).hash === front.hash;
        /* the clasp is in the item's metal and the cloth in its cloth */
        const large = P.paint({ layer:'cloakFront', item:snapshot }, 768, 1440);
        out.clasp = P.near(large, c.metal, 24) > 4;
        out.cloth = P.lead(large, c.cloth, 30) > 200;
        out.sameKind = P.fig({ layer:'cloakFront', kind:c.kind }).hash !== front.hash;
        out.hash = front.hash;
        return out;
      }, config);

      expect(result.def).toEqual({ kind:config.kind, slot:'body', fault:null });
      expect(result.declared).toBe('cloak');
      expect(result.painter).toBe(true);
      expect(result.paints).toEqual([true, true, true, true, true, true]);
      expect(result.repeat).toBe(true);
      expect(result.clasp).toBe(true);
      expect(result.cloth).toBe(true);
      expect(result.sameKind).toBe(true);
    });
});
