'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_figure.js',
  'js/portrait_finish.js',
  'js/items.js',
  'js/save.js',
  'js/mods.js',
  'data/item_variation.js',
  'data/figure_kinds.js',
  'tests/e2e/fixtures/authoring/item-variation-honour.json',
  'tests/e2e/fixtures/authoring/item-variation-origin.json'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
/* The preview painter draws a worn copy only once the figure files load;
   openGameWithMods here waits for them. */
const { loadFigureFiles, openGameWithMods } = require('../support/figure-files');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');
function fixture(name) {
  return fs.readFileSync(path.join(gameRoot, 'tests', 'e2e', 'fixtures', 'authoring', name), 'utf8');
}

/* In-page helpers. paint() draws one worn copy through the preview painter
   with a test painter registered for the declared kind; the test painter
   fills the body and calls the kit's variation hook, as every painter does. */
function installHelpers() {
  const H = { calls:{ painted:0, decorated:0 } };
  H.hash = function (target) {
    const data = target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  };
  H.canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
  H.paint = function (kind, snapshot) {
    const out = H.canvas(256, 480);
    FB.portraitShapes.preview(out, { frame:'figure', layer:'body', kind:kind, item:snapshot,
      spec:{ sex:'m', age:30, year:900, culture:'frankish', cloth:[120, 92, 70] } });
    return H.hash(out);
  };
  /* Registers the test painter for a declared kind, setting aside any
     painter already registered; returns the function that restores it. */
  H.painter = function (kind) {
    const shapes = FB.portraitShapes.figure, saved = shapes.get('bodyKind', kind);
    if (saved) shapes.unregister('bodyKind', kind);
    shapes.register('bodyKind', kind, { figure:function (ctx, part) {
      H.calls.painted++;
      const f = part.frame;
      ctx.fillStyle = 'rgb(120,92,70)';
      ctx.fillRect(f.chest.x - f.chest.half, f.neckBase.y, f.chest.half * 2, part.body.hemY - f.neckBase.y);
      const decoration = part.kit.variation(part);
      if (decoration) { H.calls.decorated++; decoration.paint(ctx, part); }
    } });
    return function () {
      shapes.unregister('bodyKind', kind);
      if (saved) {
        const entry = {};
        ['figure', 'sleeves', 'shoulders', 'label'].forEach(function (key) {
          if (typeof saved[key] === 'function') entry[key] = saved[key];
        });
        shapes.register('bodyKind', kind, entry);
      }
    };
  };
  H.seeds = function () {
    const out = [];
    for (let i = 0; i < 10; i++) out.push(1000 + i * 7919);
    return out;
  };
  H.snapshot = function (defId, seed, culture) {
    return { defId:defId, visualSeed:seed, quality:'plain', origin:{ culture:culture, year:900 } };
  };
  H.state = function () {
    return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  window.__variation = H;
}

test('shipped tables give ten copies of one garment distinct renders that repeat after save and restore',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await loadFigureFiles(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const H = window.__variation, out = {};
      FBDATA.items.variation_probe_tunic = { name:'Probe Tunic', icon:'✦', rarity:'common', value:1,
        unique:false, eventOnly:true, slot:'body', ageMin:0,
        art:{ kind:'longTunic', cloths:['#5a4a3a'], threads:['#c8a04a', '#e6e2d4', '#2f4a6e'] } };
      FBDATA.items.variation_probe_jack = { name:'Probe Jack', icon:'✦', rarity:'common', value:1,
        unique:false, eventOnly:true, slot:'body', ageMin:0,
        art:{ kind:'jack', cloths:['#8d7a5a'], threads:['#6b5636', '#d9b650'] } };
      const restore = H.painter('longTunic');
      try {
        const refs = H.seeds().map(function (seed) {
          return FB.grantItem(FB.state, 'variation_probe_tunic', { quality:'plain', visualSeed:seed,
            origin:{ culture:'frankish', year:FB.state.date.year } });
        });
        function paintAll() {
          return refs.map(function (ref) { return H.paint('longTunic', FB.itemSnapshot(FB.state, ref)); });
        }
        const first = paintAll(), second = paintAll();
        out.granted = refs.every(function (ref) { return !!ref; });
        out.distinct = new Set(first).size;
        out.repeat = JSON.stringify(first) === JSON.stringify(second);
        out.hooked = H.calls.decorated > 0 && H.calls.painted >= first.length * 2;
        const choices = refs.map(function (ref) {
          return FB.itemVariation.choose('longTunic', FB.resolveItem(FB.state, ref)).signature;
        });
        out.choices = new Set(choices).size;
        const payload = JSON.parse(FB.save.serialize());
        FB.save.restore(payload);
        out.restored = JSON.stringify(paintAll()) === JSON.stringify(first);
        out.choicesRestored = JSON.stringify(refs.map(function (ref) {
          return FB.itemVariation.choose('longTunic', FB.resolveItem(FB.state, ref)).signature;
        })) === JSON.stringify(choices);
        /* a kind with no table adds nothing and the key stays as before */
        out.noTable = {
          key:FB.itemVariation.key('undertunic', { culture:'frankish' }),
          choice:FB.itemVariation.choose('undertunic', { visualSeed:5, art:{ kind:'undertunic' } }),
          hook:FB.portraitShapes.kit.variation({ kind:'undertunic', item:{ visualSeed:5, art:{ kind:'undertunic' } } }),
          noItem:FB.portraitShapes.kit.variation({ kind:'longTunic' })
        };
        /* removing the table paints the copy differently */
        const sample = FB.itemSnapshot(FB.state, refs[0]);
        const withTable = H.paint('longTunic', sample);
        const table = FBDATA.itemVariation.longTunic;
        delete FBDATA.itemVariation.longTunic;
        let bare;
        try { bare = H.paint('longTunic', sample); } finally { FBDATA.itemVariation.longTunic = table; }
        out.tableMatters = withTable !== bare;
        /* the item card picture differs from the card of the same copy without a table */
        const jackRefs = H.seeds().map(function (seed) {
          return FB.grantItem(FB.state, 'variation_probe_jack', { quality:'plain', visualSeed:seed,
            origin:{ culture:'frankish', year:FB.state.date.year } });
        });
        function card(ref) {
          const target = H.canvas(128, 128);
          FB.paintItem(target, FB.state, FB.itemSnapshot(FB.state, ref));
          return H.hash(target);
        }
        const cards = jackRefs.map(card);
        out.cardRepeat = JSON.stringify(cards) === JSON.stringify(jackRefs.map(card));
        const jackTable = FBDATA.itemVariation.jack;
        delete FBDATA.itemVariation.jack;
        let bareCards;
        try { bareCards = jackRefs.map(card); } finally { FBDATA.itemVariation.jack = jackTable; }
        out.cardChanged = cards.filter(function (hash, index) { return hash !== bareCards[index]; }).length;
        const icon = H.canvas(64, 64), iconBare = H.canvas(64, 64);
        FB.paintItem(icon, FB.state, FB.itemSnapshot(FB.state, jackRefs[0]));
        delete FBDATA.itemVariation.jack;
        try { FB.paintItem(iconBare, FB.state, FB.itemSnapshot(FB.state, jackRefs[0])); }
        finally { FBDATA.itemVariation.jack = jackTable; }
        out.iconSame = H.hash(icon) === H.hash(iconBare);
      } finally {
        restore();
        delete FBDATA.items.variation_probe_tunic;
        delete FBDATA.items.variation_probe_jack;
      }
      return out;
    });
    expect(result.granted).toBe(true);
    expect(result.distinct).toBeGreaterThanOrEqual(6);
    expect(result.choices).toBeGreaterThanOrEqual(6);
    expect(result.repeat).toBe(true);
    expect(result.hooked).toBe(true);
    expect(result.restored).toBe(true);
    expect(result.choicesRestored).toBe(true);
    expect(result.noTable).toEqual({ key:'', choice:null, hook:null, noItem:null });
    expect(result.tableMatters).toBe(true);
    expect(result.cardRepeat).toBe(true);
    expect(result.cardChanged).toBeGreaterThanOrEqual(6);
    expect(result.iconSame).toBe(true);
  });

test('an imported mod adds a variation table whose copies differ, repeat and refuse bad tables',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('item-variation-honour.json')]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const H = window.__variation, out = {};
      out.faults = FB.itemVariation.faults(FBDATA);
      out.table = Object.keys(FB.itemVariation.table('robeOfHonour') || {}).sort();
      const restore = H.painter('robeOfHonour');
      try {
        const snapshots = H.seeds().map(function (seed) {
          return H.snapshot('variation_honour_robe', seed, 'frankish');
        });
        const first = snapshots.map(function (snapshot) { return H.paint('robeOfHonour', snapshot); });
        const second = snapshots.map(function (snapshot) { return H.paint('robeOfHonour', snapshot); });
        const fresh = JSON.parse(JSON.stringify(snapshots)).map(function (snapshot) {
          return H.paint('robeOfHonour', snapshot);
        });
        out.distinct = new Set(first).size;
        out.repeat = JSON.stringify(first) === JSON.stringify(second);
        out.saved = JSON.stringify(first) === JSON.stringify(fresh);
        out.decorated = H.calls.decorated > 0;
        const motif = Object.assign({ motif:'variation_probe_motif' }, snapshots[0]);
        out.motifDraws = FB.itemVariation.choose('robeOfHonour', Object.assign({ art:{ kind:'robeOfHonour' } },
          snapshots[0])).signature !== FB.itemVariation.choose('robeOfHonour',
          Object.assign({ art:{ kind:'robeOfHonour' } }, motif)).signature;
      } finally {
        restore();
      }
      const bad = [
        [{ itemVariation:{ robeOfHonour:{ patterns:[{ form:'zigzag' }] } } },
          /itemVariation\.robeOfHonour\.patterns\[0\]\.form must be one of plain, stripe/],
        [{ itemVariation:{ robeOfHonour:{ trims:[{ form:'narrow' }] } } },
          /trims\[0\]\.width must be a number from 0 to 8/],
        [{ itemVariation:{ robeOfHonour:{ patterns:[{ form:'plain', cultures:{ nowhere_probe:2 } }] } } },
          /cultures\.nowhere_probe names an unknown culture/],
        [{ itemVariation:{ robeOfHonour:{ buttons:[{ form:'plain' }] } } },
          /itemVariation\.robeOfHonour\.buttons is not a variation facet/],
        [{ itemVariation:{ robeOfHonour:{ patterns:[{ form:'plain', weight:0 }] } } },
          /patterns needs at least one option with a positive weight/],
        [{ itemVariation:{ schema:2 } }, /itemVariation\.schema must be 1/],
        [{ itemVariation:[] }, /itemVariation must be an object keyed by kind id/]
      ];
      const before = H.state() + '|' + FB.mods.count();
      out.rejected = bad.map(function (row) {
        const messages = FB.mods.validate(row[0]);
        let thrown = '';
        try { FB.mods.apply(row[0]); } catch (error) { thrown = error.message; }
        return [messages.length === 1 && row[1].test(messages[0]), !!thrown && row[1].test(thrown)];
      });
      out.pure = H.state() + '|' + FB.mods.count() === before;
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.table).toEqual(['bands', 'clasps', 'collars', 'cuts', 'patterns', 'trims']);
    expect(result.distinct).toBeGreaterThanOrEqual(6);
    expect(result.repeat).toBe(true);
    expect(result.saved).toBe(true);
    expect(result.decorated).toBe(true);
    expect(result.motifDraws).toBe(true);
    expect(result.rejected).toEqual([[true, true], [true, true], [true, true], [true, true], [true, true],
      [true, true], [true, true]]);
    expect(result.pure).toBe(true);
  });

test('a second imported mod weights its options by the culture that made the copy',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('item-variation-origin.json')]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const H = window.__variation, out = {};
      out.faults = FB.itemVariation.faults(FBDATA);
      function patterns(culture) {
        return H.seeds().map(function (seed) {
          const item = { visualSeed:seed, art:{ kind:'ridingCoat' } };
          if (culture) item.origin = { culture:culture, year:900 };
          return FB.itemVariation.choose('ridingCoat', item).pattern;
        });
      }
      const unique = function (list) { return Array.from(new Set(list)).sort(); };
      out.frankish = unique(patterns('frankish'));
      out.greek = unique(patterns('greek'));
      out.unknown = unique(patterns(''));
      const restore = H.painter('ridingCoat');
      try {
        const frankish = H.paint('ridingCoat', H.snapshot('variation_riding_coat', 4242, 'frankish'));
        const greek = H.paint('ridingCoat', H.snapshot('variation_riding_coat', 4242, 'greek'));
        out.paintsDiffer = frankish !== greek;
        out.paintsRepeat = frankish === H.paint('ridingCoat',
          H.snapshot('variation_riding_coat', 4242, 'frankish'));
      } finally {
        restore();
      }
      out.keys = [FB.itemVariation.key('ridingCoat', { culture:'frankish' }),
        FB.itemVariation.key('ridingCoat', { culture:'greek' }),
        FB.itemVariation.key('ridingCoat', null), FB.itemVariation.key('undertunic', null)];
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.frankish).toEqual(['check']);
    expect(result.greek).toEqual(['stripe']);
    expect(result.unknown).toEqual(['check', 'stripe']);
    expect(result.paintsDiffer).toBe(true);
    expect(result.paintsRepeat).toBe(true);
    expect(new Set(result.keys.slice(0, 3)).size).toBe(3);
    expect(result.keys[3]).toBe('');
  });

test('the variation block draws only from saved visual fields and names no content id', function () {
  const text = fs.readFileSync(path.join(gameRoot, 'js', 'portrait_finish.js'), 'utf8');
  const open = text.indexOf('/* ===== Figures and garments: per-copy variation');
  const close = text.indexOf('/* ===== end per-copy variation ===== */');
  expect(open).toBeGreaterThanOrEqual(0);
  expect(close).toBeGreaterThan(open);
  const block = text.slice(open, close);
  expect(block).not.toMatch(/Math\.random|FB\.rng|FB\.ri\(|FB\.pick\(/);
  expect(block).toMatch(/FB\.noise2/);
  expect(block).not.toMatch(/frankish|greek|english|norse|arabic|persian|catholic/);
  const data = fs.readFileSync(path.join(gameRoot, 'data', 'item_variation.js'), 'utf8');
  expect(data).toContain('/* ----- Per-copy variation tables ----- */');
  expect(data).toContain('/* ----- end per-copy variation tables ----- */');
});
