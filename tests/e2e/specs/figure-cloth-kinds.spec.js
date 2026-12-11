'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_body_kinds.js',
  'js/portrait_anatomy.js',
  'js/portrait_figure.js',
  'js/util.js',
  'js/items.js',
  'js/mods.js',
  'data/figure_kinds.js',
  'data/items_late_antique.js',
  'data/items_high_medieval.js',
  'data/items_south.js',
  'data/wardrobes.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

const fixtureDirectory = path.resolve(__dirname, '..', 'fixtures', 'authoring');
const CAFTAN_MOD = fs.readFileSync(path.join(fixtureDirectory, 'figure-cloth-kinds-caftan.json'), 'utf8');
const PILGRIM_MOD = fs.readFileSync(path.join(fixtureDirectory, 'figure-cloth-kinds-pilgrim.json'), 'utf8');

/* The declared cloth kinds js/portrait_body_kinds.js paints. */
const CLOTH_KINDS = ['undertunic', 'longTunic', 'robe', 'robeOfHonour', 'coat', 'ridingCoat',
  'wrapCoat', 'surcoat', 'burnous', 'dalmatic', 'paddedJack', 'gown'];
/* Shipped cloth body items and the kind each now names. */
const REMAPPED = [
  ['silk_tunic', 'longTunic'], ['persian_riding_coat', 'ridingCoat'], ['coptic_tunic', 'dalmatic'],
  ['tiraz_robe', 'robeOfHonour'], ['armorial_surcoat', 'surcoat'], ['mongol_deel', 'wrapCoat'],
  ['quilted_gambeson', 'paddedJack']
];
/* Painted pixels that differ strongly between two kinds, at the least. */
const FIGURE_APART = 150;
const BUST_APART = 40;

/* Page helpers, installed as window.__cloth. Nothing here writes game
   state; every spy and hook is put back before a case returns. */
function installHelpers() {
  const canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
  const pixels = function (target) {
    return target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
  };
  const hash = function (target) {
    const data = pixels(target);
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  };
  const inked = function (target) {
    const data = pixels(target);
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
    return count;
  };
  /* Pixels whose color and cover differ strongly between two paintings. */
  const apart = function (a, b) {
    let count = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) +
        Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]);
      if (d > 96) count++;
    }
    return count;
  };
  const paint = function (options, w, h) {
    const target = canvas(w, h);
    FB.portraitShapes.preview(target, options);
    return target;
  };
  /* Runs fn with every kit hook at its empty default. */
  const plainHooks = function (fn) {
    const fig = FB.portraitShapes.figure, saved = {};
    ['formShade', 'variation', 'finish'].forEach(function (name) { saved[name] = fig.setHook(name, null); });
    try { return fn(); } finally {
      Object.keys(saved).forEach(function (name) { fig.setHook(name, saved[name]); });
    }
  };
  /* Wraps the registered painters and item art of the named kinds; calls
     records kind:painter:layer:item. Returns the restore function. */
  const spy = function (kinds, calls, onCall) {
    const fig = FB.portraitShapes.figure, restore = [];
    kinds.forEach(function (kind) {
      const record = fig.get('bodyKind', kind);
      if (record) {
        fig.painters('bodyKind').forEach(function (painter) {
          const original = record[painter];
          if (typeof original !== 'function') return;
          record[painter] = function (ctx, part) {
            calls.push([kind, painter, part.layer, part.item ? part.item.defId : ''].join(':'));
            return onCall ? onCall(kind + ':' + painter, original, this, arguments)
              : original.apply(this, arguments);
          };
          restore.push(function () { record[painter] = original; });
        });
      }
      const art = FB.portraitShapes.get('itemArt', kind);
      if (art) {
        const paintArt = art.paint;
        art.paint = function (ctx, part) {
          calls.push([kind, 'itemArt', part.layer, part.item ? part.item.defId : ''].join(':'));
          return paintArt.apply(this, arguments);
        };
        restore.push(function () { art.paint = paintArt; });
      }
    });
    return function () { restore.forEach(function (fn) { fn(); }); };
  };
  /* Installs recording kit hooks and notes which hooks each painter of the
     named kinds reaches while it paints. */
  const hookTrace = function (kinds, fn) {
    const fig = FB.portraitShapes.figure, seen = {}, saved = {};
    let current = '';
    function note(name) {
      if (!current) return;
      seen[current] = seen[current] || [];
      if (seen[current].indexOf(name) < 0) seen[current].push(name);
    }
    const restore = spy(kinds, [], function (name, original, self, args) {
      const outer = current;
      current = name;
      try { return original.apply(self, args); } finally { current = outer; }
    });
    saved.formShade = fig.setHook('formShade', function () { note('formShade'); });
    saved.variation = fig.setHook('variation', function () {
      note('variation');
      return { paint:function () { note('variation paint'); } };
    });
    saved.finish = fig.setHook('finish', function () {
      note('finish');
      return { paint:function () { note('finish paint'); } };
    });
    try { fn(); } finally {
      restore();
      Object.keys(saved).forEach(function (name) { fig.setHook(name, saved[name]); });
    }
    return seen;
  };
  const card = function (state, snapshot) {
    const target = canvas(64, 64);
    FB.paintItem(target, state, snapshot);
    return hash(target);
  };
  const snapshot = function () {
    return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  window.__cloth = { canvas:canvas, pixels:pixels, hash:hash, inked:inked, apart:apart, paint:paint,
    plainHooks:plainHooks, spy:spy, hookTrace:hookTrace, card:card, snapshot:snapshot,
    state:{ start:{ id:'867' }, date:{ year:1100, season:0, day:1 } } };
}

test('each cloth kind paints at figure and bust size deterministically, with a cut of its own',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const C = window.__cloth, fig = FB.portraitShapes.figure, kinds = input.kinds, out = {};
      const before = C.snapshot();
      const spec = { cloth:[40, 150, 70], lightSide:-1 };
      function layerOf(kind) { return FB.figureKinds.get(kind).layer; }
      function bustLayer(kind) { return layerOf(kind) === 'over' ? 'over' : 'body'; }
      out.registered = kinds.map(function (kind) {
        const record = fig.get('bodyKind', kind);
        return [kind, layerOf(kind), !!record && typeof record.figure === 'function',
          !!record && typeof record.sleeves === 'function',
          !!record && typeof record.shoulders === 'function',
          FB.portraitShapes.known('itemArt', kind),
          FB.portraitShapes.label('itemArt', kind) === FB.figureKinds.label(kind)].join(':');
      });
      out.silhouettes = new Set(kinds.map(function (kind) {
        return JSON.stringify(FB.figureKinds.get(kind).silhouette);
      })).size;

      /* Determinism with the hooks the game installs. */
      out.deterministic = kinds.map(function (kind) {
        const figure = { layer:layerOf(kind), kind:kind, spec:spec };
        const sleeves = { layer:'sleeves', kind:kind, spec:spec };
        const bust = { frame:'bust', layer:bustLayer(kind), kind:kind, spec:spec };
        const stack = { kind:kind, spec:spec };
        return [kind,
          C.hash(C.paint(figure, 192, 360)) === C.hash(C.paint(figure, 192, 360)),
          C.hash(C.paint(sleeves, 192, 360)) === C.hash(C.paint(sleeves, 192, 360)),
          C.hash(C.paint(bust, 192, 216)) === C.hash(C.paint(bust, 192, 216)),
          C.hash(C.paint(stack, 192, 360)) === C.hash(C.paint(stack, 192, 360)),
          C.inked(C.paint(figure, 192, 360)) > 0].join(':');
      });

      /* Each kind's own painting, with the kit hooks empty so only the
         kind's cut and construction show. */
      const painted = C.plainHooks(function () {
        return kinds.map(function (kind) {
          return { kind:kind,
            figure:C.pixels(C.paint({ layer:layerOf(kind), kind:kind, spec:spec }, 192, 360)),
            sleeves:C.pixels(C.paint({ layer:'sleeves', kind:kind, spec:spec }, 192, 360)),
            bust:layerOf(kind) === 'under' ? null
              : C.pixels(C.paint({ frame:'bust', layer:bustLayer(kind), kind:kind, spec:spec }, 192, 216)) };
        });
      });
      out.close = [];
      out.least = { figure:Infinity, bust:Infinity };
      painted.forEach(function (a, i) {
        painted.slice(i + 1).forEach(function (b) {
          const figure = C.apart(a.figure, b.figure) + C.apart(a.sleeves, b.sleeves);
          out.least.figure = Math.min(out.least.figure, figure);
          if (figure < input.figureApart) out.close.push('figure ' + a.kind + ' ' + b.kind + ' ' + figure);
          if (!a.bust || !b.bust) return;
          const bust = C.apart(a.bust, b.bust);
          out.least.bust = Math.min(out.least.bust, bust);
          if (bust < input.bustApart) out.close.push('bust ' + a.kind + ' ' + b.kind + ' ' + bust);
        });
      });

      /* The bust has no under layer: an undertunic shows in the opening of
         an open-fronted coat worn over it. */
      const coat = { defId:'persian_riding_coat', visualSeed:5, quality:'plain' };
      out.underAtBust = C.plainHooks(function () {
        return C.hash(C.paint({ frame:'bust', item:coat, kind:'undertunic', spec:spec }, 192, 216)) !==
          C.hash(C.paint({ frame:'bust', item:coat, spec:spec }, 192, 216));
      });

      /* Every painter reaches the three kit hooks. */
      const seen = C.hookTrace(kinds, function () {
        kinds.forEach(function (kind) {
          C.paint({ layer:layerOf(kind), kind:kind, spec:spec }, 192, 360);
          C.paint({ layer:'sleeves', kind:kind, spec:spec }, 192, 360);
          C.paint({ frame:'bust', layer:bustLayer(kind), kind:kind, spec:spec }, 192, 216);
        });
      });
      out.hooks = [];
      kinds.forEach(function (kind) {
        const record = fig.get('bodyKind', kind);
        fig.painters('bodyKind').forEach(function (painter) {
          if (!record || typeof record[painter] !== 'function') return;
          const reached = (seen[kind + ':' + painter] || []).slice().sort().join(',');
          out.hooks.push(kind + ':' + painter + ':' + reached);
        });
      });
      out.pure = C.snapshot() === before;
      return out;
    }, { kinds:CLOTH_KINDS, figureApart:FIGURE_APART, bustApart:BUST_APART });

    const BODY_LAYER = ['longTunic', 'robe', 'robeOfHonour', 'coat', 'ridingCoat', 'wrapCoat',
      'dalmatic', 'paddedJack', 'gown'];
    expect(result.registered).toEqual(CLOTH_KINDS.map(function (kind) {
      const layer = kind === 'undertunic' ? 'under' : (kind === 'surcoat' || kind === 'burnous' ? 'over' : 'body');
      return [kind, layer, true, BODY_LAYER.indexOf(kind) >= 0, layer !== 'under', true, true].join(':');
    }));
    expect(result.silhouettes).toBe(CLOTH_KINDS.length);
    expect(result.deterministic).toEqual(CLOTH_KINDS.map(function (kind) {
      return [kind, true, true, true, true, true].join(':');
    }));
    expect(result.close, 'least apart: ' + JSON.stringify(result.least)).toEqual([]);
    expect(result.underAtBust).toBe(true);
    const reached = 'finish,finish paint,formShade,variation,variation paint';
    const expected = [];
    CLOTH_KINDS.forEach(function (kind) {
      expected.push(kind + ':figure:' + reached);
      if (BODY_LAYER.indexOf(kind) >= 0) expected.push(kind + ':sleeves:' + reached);
      if (kind !== 'undertunic') expected.push(kind + ':shoulders:' + reached);
    });
    expect(result.hooks).toEqual(expected);
    expect(result.pure).toBe(true);
  });

test('every remapped cloth body item resolves to its kind and paints through it',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const C = window.__cloth, out = {}, calls = [];
      const before = C.snapshot();
      out.items = input.rows.map(function (row) {
        const def = FBDATA.items[row[0]];
        return [row[0], def.art.kind, def.slot, String(FB.itemPresentationFault(def))].join(':');
      });
      const restore = C.spy(input.kinds, calls);
      try {
        input.rows.forEach(function (row) {
          const item = { defId:row[0], visualSeed:5, quality:'plain' };
          C.paint({ item:item }, 192, 360);
          C.paint({ frame:'bust', item:item }, 192, 216);
          C.card(C.state, item);
        });
      } finally {
        restore();
      }
      out.calls = calls;
      /* Each card draws the garment, not the generic emblem. */
      out.cards = input.rows.map(function (row) {
        const def = FBDATA.items[row[0]], art = def.art, item = { defId:row[0], visualSeed:5, quality:'plain' };
        const drawn = C.card(C.state, item);
        def.art = Object.assign({}, art, { kind:'generic' });
        const plain = C.card(C.state, item);
        def.art = art;
        return row[0] + ':' + (drawn !== plain) + ':' + (drawn === C.card(C.state, item));
      });
      out.pure = C.snapshot() === before;
      return out;
    }, { rows:REMAPPED, kinds:CLOTH_KINDS });

    expect(result.items).toEqual(REMAPPED.map(function (row) { return row[0] + ':' + row[1] + ':body:null'; }));
    REMAPPED.forEach(function (row) {
      const id = row[0], kind = row[1], layer = kind === 'surcoat' ? 'over' : 'body';
      expect(result.calls, id + ' figure').toContain([kind, 'figure', layer, id].join(':'));
      expect(result.calls, id + ' bust').toContain([kind, 'shoulders', layer, id].join(':'));
      if (layer === 'body') expect(result.calls, id + ' sleeves').toContain([kind, 'sleeves', 'sleeves', id].join(':'));
      expect(result.calls, id + ' card').toContain([kind, 'itemArt', 'art', id].join(':'));
    });
    expect(result.cards).toEqual(REMAPPED.map(function (row) { return row[0] + ':true:true'; }));
    expect(result.pure).toBe(true);
  });

test('an imported mod adds a body item of a declared cloth kind that paints through its painters',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [CAFTAN_MOD]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const C = window.__cloth, fig = FB.portraitShapes.figure, out = {}, calls = [];
      const before = C.snapshot();
      const def = FBDATA.items.cloth_kinds_caftan, item = { defId:'cloth_kinds_caftan', visualSeed:4, quality:'plain' };
      out.item = [def.art.kind, def.slot, FB.figureKinds.get(def.art.kind).layer,
        String(FB.itemPresentationFault(def))].join(':');
      const restore = C.spy(['wrapCoat'], calls);
      try {
        C.paint({ item:item }, 192, 360);
        C.paint({ frame:'bust', item:item }, 192, 216);
        C.card(C.state, item);
      } finally {
        restore();
      }
      out.calls = calls;
      /* The painters change the figure from the fallback it drew before,
         and paint the same pixels again once registered back. */
      function hashes() {
        return [C.hash(C.paint({ item:item }, 192, 360)),
          C.hash(C.paint({ frame:'bust', item:item }, 192, 216))];
      }
      const painted = hashes(), record = fig.get('bodyKind', 'wrapCoat'), entry = {};
      fig.painters('bodyKind').forEach(function (painter) {
        if (typeof record[painter] === 'function') entry[painter] = record[painter];
      });
      fig.unregister('bodyKind', 'wrapCoat');
      let fallback;
      try { fallback = hashes(); } finally { fig.register('bodyKind', 'wrapCoat', entry); }
      const again = hashes();
      out.paints = [painted[0] !== fallback[0], painted[1] !== fallback[1],
        painted[0] === again[0], painted[1] === again[1]];
      out.pure = C.snapshot() === before;
      return out;
    });

    expect(result.item).toBe('wrapCoat:body:body:null');
    expect(result.calls).toEqual(expect.arrayContaining([
      'wrapCoat:figure:body:cloth_kinds_caftan', 'wrapCoat:sleeves:sleeves:cloth_kinds_caftan',
      'wrapCoat:shoulders:body:cloth_kinds_caftan', 'wrapCoat:itemArt:art:cloth_kinds_caftan']));
    expect(result.paints).toEqual([true, true, true, true]);
    expect(result.pure).toBe(true);
  });

test('an imported mod replaces a cloth kind record and its painters follow the new silhouette',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [PILGRIM_MOD]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const C = window.__cloth, out = {}, calls = [];
      const before = C.snapshot();
      const record = FB.figureKinds.get('dalmatic');
      out.kind = [record.layer, record.fallback, record.silhouette.sleeves, FB.figureKinds.label('dalmatic'),
        FB.figureKinds.faults(FBDATA).length].join(':');
      const ids = ['cloth_kinds_pilgrim_burnous', 'cloth_kinds_pilgrim_dalmatic'];
      out.items = ids.map(function (id) {
        const def = FBDATA.items[id];
        return [id, def.art.kind, String(FB.itemPresentationFault(def))].join(':');
      });
      const restore = C.spy(['burnous', 'dalmatic'], calls);
      try {
        ids.forEach(function (id) {
          const item = { defId:id, visualSeed:6, quality:'plain' };
          C.paint({ item:item }, 192, 360);
          C.paint({ frame:'bust', item:item }, 192, 216);
          C.card(C.state, item);
        });
      } finally {
        restore();
      }
      out.calls = calls;
      /* The sleeves the record names are the sleeves painted: the mod's
         short sleeves differ from wide ones, and come back unchanged. */
      const item = { defId:'cloth_kinds_pilgrim_dalmatic', visualSeed:6, quality:'plain' };
      function sleeves() { return C.hash(C.paint({ layer:'sleeves', item:item }, 192, 360)); }
      const short = sleeves();
      FBDATA.figureKinds.dalmatic = Object.assign({}, record,
        { silhouette:Object.assign({}, record.silhouette, { sleeves:'wide' }) });
      let wide;
      try { wide = sleeves(); } finally { FBDATA.figureKinds.dalmatic = record; }
      out.sleeves = [short !== wide, short === sleeves()];
      out.pure = C.snapshot() === before;
      return out;
    });

    expect(result.kind).toBe('body:lateTunic:short:Short-sleeved dalmatic:0');
    expect(result.items).toEqual(['cloth_kinds_pilgrim_burnous:burnous:null',
      'cloth_kinds_pilgrim_dalmatic:dalmatic:null']);
    expect(result.calls).toEqual(expect.arrayContaining([
      'burnous:figure:over:cloth_kinds_pilgrim_burnous', 'burnous:shoulders:over:cloth_kinds_pilgrim_burnous',
      'burnous:itemArt:art:cloth_kinds_pilgrim_burnous',
      'dalmatic:figure:body:cloth_kinds_pilgrim_dalmatic', 'dalmatic:sleeves:sleeves:cloth_kinds_pilgrim_dalmatic',
      'dalmatic:shoulders:body:cloth_kinds_pilgrim_dalmatic', 'dalmatic:itemArt:art:cloth_kinds_pilgrim_dalmatic']));
    expect(result.sleeves).toEqual([true, true]);
    expect(result.pure).toBe(true);
  });
