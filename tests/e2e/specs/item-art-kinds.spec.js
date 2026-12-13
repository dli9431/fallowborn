'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_item_art.js',
  'js/items.js',
  'js/mods.js',
  'data/eras.js',
  'data/cultures.js',
  'data/item_carry.js'
]);
const { test, expect } = require('../support/fixture');
/* These openers also load the figure files, which the worn and held
   pictures on the paper doll need. */
const { openGame, openGameWithMods } = require('../support/figure-files');

test.describe.configure({ mode:'parallel' });

const fixtureDir = path.resolve(__dirname, '..', 'fixtures', 'authoring');
const MOD_TEXTS = ['item-art-kinds-frankish.json', 'item-art-kinds-steppe.json'].map(function (name) {
  return fs.readFileSync(path.join(fixtureDir, name), 'utf8');
});

/* The item art kinds js/portrait_item_art.js registers, in order. */
const KINDS = ['francisca', 'flangedMace', 'compositeBow', 'quiver', 'kiteShield', 'hideShield',
  'reliquary', 'prayerBeads', 'menorah', 'torc', 'lunula', 'amuletCase'];

/* Every size an item picture is painted at: the 54-pixel item rows and the
   144-pixel item card; on the figure as a hand inset and worn at the neck,
   both through the cached figure (a 1x screen) and painted directly at twice
   that size (a 2x screen). */
const SIZES = ['inventory-54', 'inventory-144', 'inset-figure', 'inset-large',
  'worn-figure', 'worn-large'];

/* Shared page helpers, installed once per page. */
function installHelpers() {
  window.__artKinds = {
    pixelHash:function (canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let hash = 2166136261;
      for (let i = 0; i < data.length; i++) { hash ^= data[i]; hash = Math.imul(hash, 16777619); }
      return hash >>> 0;
    },
    canvas:function (w, h) {
      const out = document.createElement('canvas');
      out.width = w; out.height = h;
      return out;
    },
    wearer:function (year) {
      return { id:'art-kind-wearer', name:'Art Kind Wearer', sex:'m', born:year - 30,
        culture:'frankish', religion:'catholic', dyn:'of Wearer', health:8, traits:[],
        station:0, role:'none' };
    },
    state:function (era) {
      return { start:{ id:'867', era:era }, date:{ year:867, season:0, day:1 } };
    },
    /* Wraps each named kind's registered painter to count its calls by item. */
    spy:function (kinds, calls) {
      const originals = {};
      kinds.forEach(function (kind) {
        const record = FB.portraitShapes.get('itemArt', kind);
        originals[kind] = record.paint;
        record.paint = function (ctx, part) {
          calls.push(kind + '|' + part.layer + '|' + (part.item && part.item.defId));
          return originals[kind].call(this, ctx, part);
        };
      });
      return function restore() {
        kinds.forEach(function (kind) { FB.portraitShapes.get('itemArt', kind).paint = originals[kind]; });
      };
    }
  };
}

test('each regional kind is registered with a routed label and stays inside the item frame',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__artKinds, shapes = FB.portraitShapes;
      /* Paint a kind straight onto a clear canvas at a given number of
         pixels per design unit and measure how far its ink reaches. */
      function reach(kind, scale) {
        const size = Math.round(140 * scale), target = H.canvas(size, size);
        const ctx = target.getContext('2d');
        ctx.translate(size / 2, size / 2); ctx.scale(scale, scale);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = '#241d18'; ctx.lineWidth = 2.2;
        shapes.get('itemArt', kind).paint(ctx, { layer:'art', id:kind, kit:shapes.kit,
          item:{ defId:'reach_probe', art:{ kind:kind } },
          colors:{ metal:'#b8bec0', base:'#6b4a2b', accent:'#a8322d', polish:'#ddd8bd' } });
        const data = ctx.getImageData(0, 0, size, size).data;
        let far = 0, inked = 0;
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            if (data[(y * size + x) * 4 + 3] <= 32) continue;
            inked++;
            far = Math.max(far, Math.abs(x + .5 - size / 2) / scale, Math.abs(y + .5 - size / 2) / scale);
          }
        }
        return { far:far, inked:inked };
      }
      const mods = input.mods.map(function (text) { return JSON.parse(text); });
      const before = JSON.stringify(FBDATA), rng = JSON.stringify(FB.getRngState());
      const uid = FB.getUidCounter();
      const faults = mods.map(function (mod) { return FB.mods.validate(mod); });
      const pure = JSON.stringify(FBDATA) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      const reaches = {};
      input.kinds.forEach(function (kind) {
        reaches[kind] = { full:reach(kind, 1), small:reach(kind, .5) };
      });
      return {
        ids:shapes.ids('itemArt'),
        known:input.kinds.map(function (kind) { return shapes.known('itemArt', kind); }),
        labels:input.kinds.map(function (kind) { return shapes.label('itemArt', kind); }),
        reaches:reaches,
        faults:faults,
        pure:pure
      };
    }, { kinds:KINDS, mods:MOD_TEXTS });

    expect(result.ids.filter(function (id) { return KINDS.indexOf(id) >= 0; })).toEqual(KINDS);
    expect(result.known).toEqual(KINDS.map(function () { return true; }));
    result.labels.forEach(function (label, i) {
      expect(label, KINDS[i] + ' label').toMatch(/\S/);
    });
    expect(new Set(result.labels).size).toBe(KINDS.length);
    KINDS.forEach(function (kind) {
      const reach = result.reaches[kind];
      /* The item frame is the design box of about -50 to 50; a pixel of
         antialiasing may lie just past it. */
      expect(reach.full.far, kind + ' at full detail').toBeLessThanOrEqual(53);
      expect(reach.small.far, kind + ' at small size').toBeLessThanOrEqual(54);
      expect(reach.full.inked, kind + ' draws a body at full detail').toBeGreaterThan(300);
      expect(reach.small.inked, kind + ' draws a body at small size').toBeGreaterThan(80);
    });
    expect(result.faults).toEqual([[], []]);
    expect(result.pure).toBe(true);
  });

test('each regional kind paints deterministically at every item size',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__artKinds, calls = [];
      const state = H.state('early_medieval'), wearer = H.wearer(867);
      const probe = function (kind) { return 'art_kind_probe_' + kind; };
      const ids = [probe('unregistered')].concat(input.kinds.map(probe));
      function definition(kind) {
        return { name:'Art Kind Probe', icon:'✦', rarity:'common', value:1, unique:false,
          eventOnly:true, slot:'hand', ageMin:0,
          art:{ kind:kind, metals:['#b8bec0'], woods:['#6b4a2b'], gems:['#a8322d'] } };
      }
      function paintAt(size, defId) {
        const snapshot = { defId:defId, visualSeed:9, quality:'well' };
        let target;
        if (size.indexOf('inventory') === 0) {
          const side = size === 'inventory-54' ? 54 : 144;
          target = H.canvas(side, side);
          FB.paintItem(target, state, snapshot);
          return H.pixelHash(target);
        }
        const large = /large$/.test(size), loadout = {};
        loadout[size.indexOf('inset') === 0 ? 'rightHand' : 'neck'] = snapshot;
        target = large ? H.canvas(384, 720) : H.canvas(192, 360);
        FB.clearPortraitCache();
        FB.paintPaperDoll(target, wearer, state, { tier:0, profession:'none',
          suppressHeadwear:true, transparent:large, loadout:loadout });
        return H.pixelHash(target);
      }
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      FBDATA.items[probe('unregistered')] = definition('unregisteredRegionalArt');
      input.kinds.forEach(function (kind) { FBDATA.items[probe(kind)] = definition(kind); });
      const restore = H.spy(input.kinds, calls);
      const hashes = {};
      try {
        ids.forEach(function (defId) {
          hashes[defId] = {};
          input.sizes.forEach(function (size) {
            hashes[defId][size] = [paintAt(size, defId), paintAt(size, defId)];
          });
        });
      } finally {
        restore();
        ids.forEach(function (defId) { delete FBDATA.items[defId]; });
        FB.clearPortraitCache();
      }
      const counts = {};
      calls.forEach(function (call) { counts[call] = (counts[call] || 0) + 1; });
      return {
        hashes:hashes,
        counts:counts,
        pure:JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid
      };
    }, { kinds:KINDS, sizes:SIZES });

    /* A held kind with a carry record (data/item_carry.js, 3f503659) is
       also drawn carried on the standing figure, so each hand inset
       paint draws it twice. */
    const CARRIED = ['flangedMace', 'kiteShield', 'hideShield', 'compositeBow', 'quiver',
      'reliquary', 'prayerBeads'];
    const insetSizes = SIZES.filter(function (size) { return size.indexOf('inset') === 0; });
    const expectedCounts = {};
    KINDS.forEach(function (kind) {
      expectedCounts[kind + '|art|art_kind_probe_' + kind] = SIZES.length * 2 +
        (CARRIED.indexOf(kind) >= 0 ? insetSizes.length * 2 : 0);
    });
    expect(result.counts).toEqual(expectedCounts);
    SIZES.forEach(function (size) {
      const generic = result.hashes.art_kind_probe_unregistered[size];
      expect(generic[1], 'generic emblem repaints identically at ' + size).toBe(generic[0]);
      const seen = new Set([generic[0]]);
      KINDS.forEach(function (kind) {
        const pair = result.hashes['art_kind_probe_' + kind][size];
        expect(pair[1], kind + ' repaints identically at ' + size).toBe(pair[0]);
        expect(seen.has(pair[0]), kind + ' paints its own picture at ' + size).toBe(false);
        seen.add(pair[0]);
      });
    });
    expect(result.pure).toBe(true);
  });

test('imported JSON mod items draw with the regional kinds they name',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, MOD_TEXTS);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const H = window.__artKinds, calls = [];
      const early = H.state('early_medieval'), ancient = H.state('late_antique');
      const wearer = H.wearer(867);
      function item(defId) { return { defId:defId, visualSeed:5, quality:'well' }; }
      function picture(state, defId) {
        const target = H.canvas(144, 144);
        FB.paintItem(target, state, item(defId));
        return H.pixelHash(target);
      }
      function figure(loadout) {
        FB.clearPortraitCache();
        FB.paintPaperDoll(H.canvas(192, 360), wearer, early, { tier:0, profession:'none',
          suppressHeadwear:true, loadout:loadout });
        return calls.splice(0).sort();
      }
      const ids = ['art_kinds_throwing_axe', 'art_kinds_silver_torc', 'art_kinds_horse_bow',
        'art_kinds_arrow_case'];
      const out = {
        count:FB.mods.count(),
        kinds:ids.map(function (id) { return FBDATA.items[id] ? FBDATA.items[id].art.kind : null; }),
        eraKinds:Object.keys(FBDATA.items.art_kinds_horse_bow.artEras).map(function (era) {
          return era + ':' + FBDATA.items.art_kinds_horse_bow.artEras[era].kind;
        })
      };
      const restore = H.spy(['francisca', 'torc', 'compositeBow', 'quiver'], calls);
      try {
        ids.forEach(function (id) { picture(early, id); });
        out.pictures = calls.splice(0);
        out.bowEarly = picture(early, 'art_kinds_horse_bow');
        out.bowEarlyCalls = calls.splice(0);
        out.bowAncient = picture(ancient, 'art_kinds_horse_bow');
        out.bowAncientCalls = calls.splice(0);
        out.frankishFigure = figure({ rightHand:item('art_kinds_throwing_axe'),
          neck:item('art_kinds_silver_torc') });
        out.steppeFigure = figure({ rightHand:item('art_kinds_horse_bow'),
          leftHand:item('art_kinds_arrow_case') });
      } finally {
        restore();
        FB.clearPortraitCache();
      }
      return out;
    });

    expect(result.count).toBe(2);
    expect(result.kinds).toEqual(['francisca', 'torc', 'bow', 'quiver']);
    expect(result.eraKinds).toEqual(['early_medieval:compositeBow', 'high_medieval:compositeBow']);
    expect(result.pictures).toEqual([
      'francisca|art|art_kinds_throwing_axe',
      'torc|art|art_kinds_silver_torc',
      'compositeBow|art|art_kinds_horse_bow',
      'quiver|art|art_kinds_arrow_case'
    ]);
    /* The bow takes its registered steppe drawing only in the eras its
       artEras names; in late antiquity it keeps the built-in bow. */
    expect(result.bowEarlyCalls).toEqual(['compositeBow|art|art_kinds_horse_bow']);
    expect(result.bowAncientCalls).toEqual([]);
    expect(result.bowAncient).not.toBe(result.bowEarly);
    expect(result.frankishFigure).toEqual([
      'francisca|art|art_kinds_throwing_axe',
      'torc|art|art_kinds_silver_torc'
    ]);
    /* The bow and the quiver have carry records (data/item_carry.js), so
       the figure draws each in its inset panel and carried on the body. */
    expect(result.steppeFigure).toEqual([
      'compositeBow|art|art_kinds_horse_bow',
      'compositeBow|art|art_kinds_horse_bow',
      'quiver|art|art_kinds_arrow_case',
      'quiver|art|art_kinds_arrow_case'
    ]);
  });
