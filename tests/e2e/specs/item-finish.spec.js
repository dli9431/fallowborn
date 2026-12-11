'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_figure.js',
  'js/portrait_anatomy.js',
  'js/portrait_finish.js',
  'js/mods.js',
  'js/items.js',
  'data/item_finish.js',
  'data/figure_kinds.js',
  'data/items_late_antique.js',
  'data/items_high_medieval.js',
  'data/items_east.js',
  'data/items_south.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

const AUSTERE = require('../fixtures/authoring/item-finish-austere.json');
const LAVISH = require('../fixtures/authoring/item-finish-lavish.json');

/* Finish by quality, rarity and wealth, proved through the preview painter.
   The figure draws the finish itself; the bust draws it through a test
   body painter that calls the hook, as every painter card does. Each case
   paints with the shipped finish table (or an imported one) and compares
   pixels: a finished copy against the unfinished baseline, and copies of
   one item against each other. */
function installFinishHelpers() {
  const shapes = FB.portraitShapes;
  const sizes = { figure:[256, 480], bust:[256, 288] };
  const worn = Object.keys(FBDATA.items).filter(function (id) {
    const def = FBDATA.items[id];
    return def.unique === false && def.slot === 'body' && def.art && def.art.kind === 'jack';
  })[0];
  const famedId = 'finish_probe_famed';
  const pixels = function (canvas) {
    return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const paint = function (frame, item, tier) {
    const canvas = document.createElement('canvas');
    canvas.width = sizes[frame][0]; canvas.height = sizes[frame][1];
    const options = { frame:frame, kind:'longTunic', spec:{ tier:tier || 0, cloth:[96, 70, 48], year:1000 } };
    /* Layered wardrobes dress the bust's over and cloak layers at high ranks, which cover the
       body layer; the bust is judged on its own body layer. */
    if (frame === 'bust') options.layer = 'body';
    if (item) options.item = item;
    shapes.preview(canvas, options);
    return pixels(canvas);
  };
  const diff = function (a, b) {
    let count = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) +
          Math.abs(a[i + 3] - b[i + 3]) > 12) count++;
    }
    return count;
  };
  const copy = function (quality, defId, seed) {
    return { defId:defId || worn, quality:quality, visualSeed:seed || 11 };
  };
  const bustPainter = function (ctx, part) {
    const frame = part.frame, nb = frame.neckBase, ch = frame.chest, cloth = part.cloth.base;
    ctx.fillStyle = 'rgb(' + cloth.join(',') + ')';
    ctx.beginPath();
    ctx.moveTo(frame.cx - nb.half * 1.1, nb.y);
    ctx.lineTo(frame.cx + nb.half * 1.1, nb.y);
    ctx.lineTo(frame.cx + ch.half, ch.y);
    ctx.lineTo(frame.cx + ch.half * 1.05, ch.y + (ch.y - nb.y));
    ctx.lineTo(frame.cx - ch.half * 1.05, ch.y + (ch.y - nb.y));
    ctx.lineTo(frame.cx - ch.half, ch.y);
    ctx.closePath();
    ctx.fill();
    FB.portraitFigureBridge.decorate(ctx, part, part.kit.finish(part));
  };
  const state = { hook:null, shipped:null };
  window.__fin = {
    worn:worn, famedId:famedId, paint:paint, diff:diff, copy:copy,
    setup:function () {
      FBDATA.items[famedId] = Object.assign({}, FBDATA.items[worn], { rarity:'famed' });
      /* A shipped painter may already own the kind: swap in the test painter and restore it. */
      state.shipped = shapes.figure.get('bodyKind', 'longTunic');
      if (state.shipped) shapes.figure.unregister('bodyKind', 'longTunic');
      shapes.figure.register('bodyKind', 'longTunic', { shoulders:bustPainter });
    },
    teardown:function () {
      delete FBDATA.items[famedId];
      if (shapes.figure.get('bodyKind', 'longTunic')) shapes.figure.unregister('bodyKind', 'longTunic');
      if (state.shipped) {
        const entry = {};
        shapes.figure.painters('bodyKind').forEach(function (name) {
          if (typeof state.shipped[name] === 'function') entry[name] = state.shipped[name];
        });
        if (typeof state.shipped.label === 'function') entry.label = state.shipped.label;
        shapes.figure.register('bodyKind', 'longTunic', entry);
        state.shipped = null;
      }
      if (state.hook) { shapes.figure.setHook('finish', state.hook); state.hook = null; }
    },
    /* Paints with no finish at all: the baseline every finished copy is compared with. */
    unfinished:function (frame, item, tier) {
      state.hook = shapes.figure.setHook('finish', null);
      try { return paint(frame, item, tier); } finally {
        shapes.figure.setHook('finish', state.hook); state.hook = null;
      }
    },
    marks:function (item, tier, layer) {
      const part = { layer:layer || 'body', spec:{ tier:tier }, item:item || null };
      return FB.itemFinish.resolve(part).map(function (mark) {
        return mark.kind + (mark.style ? ':' + mark.style : '') + (mark.where ? '@' + mark.where : '') +
          (mark.width !== undefined ? '/' + mark.width : '');
      });
    },
    snapshot:function () {
      return JSON.stringify(FBDATA.itemFinish) + '|' + FB.getRngState() + '|' + FB.getUidCounter() + '|' +
        JSON.stringify(FB.resolveItemSnapshot({ defId:worn, quality:'masterwork', visualSeed:11 }));
    }
  };
}

async function openFinish(page, testInfo, mods) {
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  await page.waitForFunction(function () {
    return !!(FB.figureFiles && FB.portraitShapes && FB.portraitShapes.preview && FB.itemFinish);
  });
  /* the figure files load on demand, so ask for them first */
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      FB.figureFiles.load(function (error) { if (error) reject(error); else resolve(); });
    });
  });
  await page.waitForFunction(function () { return !!FB.portraitFigure; });
  await page.evaluate(installFinishHelpers);
}

test('the shipped finish records resolve by quality, rarity and rank and refuse bad records',
  async function ({ page }, testInfo) {
    await openFinish(page, testInfo);
    const result = await page.evaluate(function () {
      const F = window.__fin, out = {};
      out.faults = FB.itemFinish.faults(FBDATA.itemFinish);
      out.plainLow = F.marks({ quality:'plain', rarity:'common' }, 0);
      out.plainHigh = F.marks({ quality:'plain', rarity:'common' }, 2);
      out.well = F.marks({ quality:'well', rarity:'fine' }, 3);
      out.masterwork = F.marks({ quality:'masterwork', rarity:'fine' }, 3);
      out.famed = F.marks({ quality:'plain', rarity:'famed' }, 0);
      out.legendary = F.marks({ quality:'plain', rarity:'legendary' }, 0);
      out.overLayer = [F.marks({ quality:'masterwork', rarity:'fine' }, 3, 'over').length,
        F.marks(null, 3, 'over').length];
      const trim = function (tier) {
        const widths = F.marks(null, tier).filter(function (mark) { return mark.indexOf('edging:plainBand@collar') === 0; })
          .map(function (mark) { return Number(mark.split('/')[1]); });
        return widths.length ? widths[0] : 0;
      };
      out.trim = [0, 1, 2, 3, 4, 6].map(trim);
      out.furred = [0, 1, 2, 3, 4, 6].map(function (tier) {
        return F.marks(null, tier).filter(function (mark) { return mark.indexOf('edging:furred@collar') === 0; }).length;
      });
      out.farmer = F.marks(null, 0);
      out.count = F.marks(null, 4);

      const before = F.snapshot();
      const reject = [
        [{ itemFinish:{ bad:{ applies:'sideways', marks:[] } } }, /itemFinish\.bad\.applies must be wornItem or wardrobeGarment/],
        [{ itemFinish:{ bad:{ applies:'wornItem', marks:[{ kind:'edging', where:'knee', style:'stitched',
          width:0.02, color:'goldColor' }] } } }, /where must be one of collar, chest, front, hem/],
        [{ itemFinish:{ bad:{ applies:'wardrobeGarment', marks:[] } } }, /itemFinish\.bad needs minTier and maxTier/],
        [{ itemFinish:{ bad:{ applies:'wornItem', marks:[{ kind:'dyeWash', color:[1, 2, 3], alpha:0.9 }] } } },
          /alpha of a wash must not exceed 0\.6/],
        [{ itemFinish:{ bad:{ applies:'wornItem', marks:[{ kind:'medallion', size:0.1, color:'purple' }] } } },
          /color names an unknown color/],
        [{ itemFinish:{ bad:{ applies:'wornItem', maxTier:9, marks:[] } } }, /maxTier must be a whole tier from 0 to 7/],
        [{ itemFinish:[] }, /itemFinish must be an object keyed by id/]
      ];
      out.rejected = reject.map(function (row) {
        const messages = FB.mods.validate(row[0]);
        return messages.length === 1 && row[1].test(messages[0]);
      });
      out.pure = F.snapshot() === before;
      return out;
    });

    expect(result.faults).toEqual([]);
    expect(result.plainLow).toEqual(['dyeWash', 'mend', 'fray']);
    expect(result.plainHigh).toEqual([]);
    expect(result.well).toEqual(['edging:stitched@collar/0.016', 'edging:stitched@hem/0.016']);
    expect(result.masterwork).toEqual(['edging:embroidered@collar/0.05', 'edging:embroidered@hem/0.06',
      'edging:stitched@front/0.02']);
    expect(result.famed).toEqual(['edging:furred@collar/0.1', 'edging:gilded@hem/0.035', 'gemRow@chest']);
    expect(result.legendary).toEqual(['edging:gilded@front/0.035', 'gemRow@collar', 'medallion']);
    expect(result.overLayer).toEqual([3, 0]);
    expect(result.trim).toEqual([0, 0.02, 0.05, 0.07, 0.09, 0.11]);
    expect(result.furred).toEqual([0, 0, 0, 1, 1, 1]);
    expect(result.farmer).toEqual(['dyeWash', 'mend', 'fray']);
    expect(result.count).toContain('edging:furred@collar/0.09');
    expect(result.count).toContain('edging:plainBand@hem/0.09');
    expect(result.rejected).toEqual([true, true, true, true, true, true, true]);
    expect(result.pure).toBe(true);
  });

test('plain, well, masterwork and famed copies of one item paint differently at figure and bust size',
  async function ({ page }, testInfo) {
    await openFinish(page, testInfo);
    const result = await page.evaluate(function () {
      const F = window.__fin, out = { frames:{} };
      const before = F.snapshot();
      F.setup();
      try {
        out.item = !!F.worn;
        ['figure', 'bust'].forEach(function (frame) {
          const copies = {
            plain:F.copy('plain'), well:F.copy('well'), masterwork:F.copy('masterwork'),
            famed:F.copy('plain', F.famedId)
          };
          const names = Object.keys(copies), paints = {}, rows = {};
          names.forEach(function (name) { paints[name] = F.paint(frame, copies[name]); });
          names.forEach(function (name) {
            rows[name] = {
              fromBaseline:F.diff(paints[name], F.unfinished(frame, copies[name])),
              again:F.diff(paints[name], F.paint(frame, copies[name]))
            };
          });
          const pairs = [];
          names.forEach(function (left, i) {
            names.slice(i + 1).forEach(function (right) {
              pairs.push([left + '/' + right, F.diff(paints[left], paints[right])]);
            });
          });
          out.frames[frame] = { rows:rows, pairs:pairs };
        });
      } finally { F.teardown(); }
      out.pure = F.snapshot() === before;
      return out;
    });

    expect(result.item).toBe(true);
    ['figure', 'bust'].forEach(function (frame) {
      const rows = result.frames[frame].rows;
      Object.keys(rows).forEach(function (name) {
        expect(rows[name].fromBaseline, frame + ' ' + name + ' differs from an unfinished copy').toBeGreaterThan(40);
        expect(rows[name].again, frame + ' ' + name + ' paints the same again').toBe(0);
      });
      expect(result.frames[frame].pairs.length).toBe(6);
      result.frames[frame].pairs.forEach(function (pair) {
        expect(pair[1], frame + ' ' + pair[0] + ' differ').toBeGreaterThan(40);
      });
    });
    expect(result.pure).toBe(true);
  });

test('a farmer and a count in the same wardrobe garment differ in trim and finish',
  async function ({ page }, testInfo) {
    await openFinish(page, testInfo);
    const result = await page.evaluate(function () {
      const F = window.__fin, out = { frames:{} };
      F.setup();
      try {
        ['figure', 'bust'].forEach(function (frame) {
          const farmer = F.paint(frame, null, 0), count = F.paint(frame, null, 4);
          const tiers = [0, 1, 2, 3, 4, 6].map(function (tier) { return F.paint(frame, null, tier); });
          const pairs = [];
          tiers.forEach(function (left, i) {
            tiers.slice(i + 1).forEach(function (right) { pairs.push(F.diff(left, right)); });
          });
          out.frames[frame] = { farmer:F.diff(farmer, F.unfinished(frame, null, 0)),
            count:F.diff(count, F.unfinished(frame, null, 4)), apart:F.diff(farmer, count),
            again:F.diff(count, F.paint(frame, null, 4)), pairs:pairs };
        });
      } finally { F.teardown(); }
      out.farmer = F.marks(null, 0);
      out.count = F.marks(null, 4);
      return out;
    });

    ['figure', 'bust'].forEach(function (frame) {
      const row = result.frames[frame];
      expect(row.farmer, frame + ' farmer is finished').toBeGreaterThan(40);
      expect(row.count, frame + ' count is finished').toBeGreaterThan(40);
      expect(row.apart, frame + ' farmer and count differ').toBeGreaterThan(40);
      expect(row.again).toBe(0);
      expect(row.pairs.length).toBe(15);
      row.pairs.forEach(function (pair) { expect(pair).toBeGreaterThan(40); });
    });
    expect(result.farmer).not.toContain('edging:furred@collar/0.09');
    expect(result.count).toContain('edging:furred@collar/0.09');
    expect(result.count).toContain('edging:gilded@hem/0.035');
    expect(result.farmer).not.toContain('edging:gilded@hem/0.035');
  });

test('an imported mod strips masterwork embroidery and high-rank trim from the finish rules',
  async function ({ page }, testInfo) {
    await openFinish(page, testInfo, [AUSTERE]);
    const result = await page.evaluate(function () {
      const F = window.__fin, out = { frames:{} };
      out.ids = Object.keys(FBDATA.itemFinish).length;
      out.faults = FB.itemFinish.faults(FBDATA.itemFinish);
      out.masterwork = F.marks({ quality:'masterwork', rarity:'fine' }, 0);
      out.high = F.marks(null, 4);
      out.well = F.marks({ quality:'well', rarity:'fine' }, 0).length;
      F.setup();
      try {
        ['figure', 'bust'].forEach(function (frame) {
          const masterwork = F.copy('masterwork');
          out.frames[frame] = {
            masterwork:F.diff(F.paint(frame, masterwork), F.unfinished(frame, masterwork)),
            high:F.diff(F.paint(frame, null, 4), F.unfinished(frame, null, 4)),
            well:F.diff(F.paint(frame, F.copy('well')), F.unfinished(frame, F.copy('well'))),
            farmer:F.diff(F.paint(frame, null, 0), F.unfinished(frame, null, 0))
          };
        });
      } finally { F.teardown(); }
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.ids).toBe(11);
    expect(result.masterwork).toEqual([]);
    expect(result.high).toEqual([]);
    expect(result.well).toBe(2);
    ['figure', 'bust'].forEach(function (frame) {
      expect(result.frames[frame].masterwork, frame + ' masterwork is bare').toBe(0);
      expect(result.frames[frame].high, frame + ' high rank is bare').toBe(0);
      expect(result.frames[frame].well, frame + ' well made copy keeps its finish').toBeGreaterThan(40);
      expect(result.frames[frame].farmer, frame + ' farmer keeps the shipped finish').toBeGreaterThan(40);
    });
  });

test('an imported mod gilds masterwork and adds a rank record to the finish rules',
  async function ({ page }, testInfo) {
    await openFinish(page, testInfo, [LAVISH]);
    const result = await page.evaluate(function () {
      const F = window.__fin, out = { frames:{} };
      out.ids = Object.keys(FBDATA.itemFinish).length;
      out.faults = FB.itemFinish.faults(FBDATA.itemFinish);
      out.masterwork = F.marks({ quality:'masterwork', rarity:'fine' }, 3);
      out.freeholder = F.marks(null, 1);
      const added = FBDATA.itemFinish.finishWealthFreeholderFestive;
      F.setup();
      try {
        ['figure', 'bust'].forEach(function (frame) {
          const masterwork = F.copy('masterwork');
          const withRecord = F.paint(frame, null, 1);
          delete FBDATA.itemFinish.finishWealthFreeholderFestive;
          const without = F.paint(frame, null, 1);
          FBDATA.itemFinish.finishWealthFreeholderFestive = added;
          out.frames[frame] = {
            masterwork:F.diff(F.paint(frame, masterwork), F.unfinished(frame, masterwork)),
            record:F.diff(withRecord, without),
            well:F.diff(F.paint(frame, F.copy('well')), F.unfinished(frame, F.copy('well')))
          };
        });
      } finally { F.teardown(); }
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.ids).toBe(12);
    expect(result.masterwork).toEqual(['edging:gilded@collar/0.06', 'edging:furred@hem/0.09', 'gemRow@front', 'medallion']);
    expect(result.freeholder).toContain('edging:furred@collar/0.08');
    expect(result.freeholder).toContain('edging:embroidered@chest/0.04');
    ['figure', 'bust'].forEach(function (frame) {
      expect(result.frames[frame].masterwork, frame + ' masterwork shows the imported finish').toBeGreaterThan(40);
      expect(result.frames[frame].record, frame + ' the added rank record paints').toBeGreaterThan(40);
      expect(result.frames[frame].well, frame + ' unchanged records still paint').toBeGreaterThan(40);
    });
  });
