'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/main.js',
  'js/items.js',
  'js/station.js',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_garments.js',
  'js/portrait_item_art.js',
  'js/portrait_anatomy.js',
  'js/portrait_poses.js',
  'js/portrait_figure.js',
  'js/portrait_body_kinds.js',
  'js/portrait_armour.js',
  'js/portrait_cloaks.js',
  'js/portrait_finish.js',
  'js/portrait_carry.js',
  'data/eras.js',
  'data/cultures.js',
  'data/map_data.js',
  'data/looks.js',
  'data/looks_east.js',
  'data/looks_south.js',
  'data/looks_west.js',
  'data/wardrobes.js',
  'data/wardrobes_east.js',
  'data/wardrobes_south.js',
  'data/wardrobes_west.js',
  'data/figure_kinds.js',
  'data/figure_poses.js',
  'data/item_variation.js',
  'data/item_finish.js',
  'data/item_carry.js',
  'data/items_east.js',
  'data/items_south.js',
  'data/items_west.js',
  'data/item_art_east.js',
  'data/item_art_south.js',
  'data/item_art_west.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

test.describe.configure({ mode:'parallel' });

/* The figure gallery: one assembled coverage check of the figures and
   garments batch. Every case paints through the real painters
   (FB.portraitShapes.preview for a single kind, layer or item, and
   FB.paintPaperDoll and FB.paintPortrait for a dressed character) and
   fails on:
     a declared kind still drawing its fallback (no registered painter, a
       missing painter function, or a render equal to the render with the
       painter withdrawn);
     a kind or item whose render matches another kind's or item's;
     a painter that does not call the formShade, variation and finish kit
       hooks, at figure and at bust size;
     a layer hidden by a layer that should sit under it;
     a hand form detached from its arm;
     a carried item outside the figure.
   Each case attaches a contact sheet (a PNG) of what it painted for the
   owner's visual review. Lists of content ids are fixed here, so regional
   data added elsewhere does not change what a case checks; kinds, poses
   and carry kinds are read from their tables, since the sweep covers every
   one declared. Every state is staged directly and no daily loop runs. */

const BOOKMARKS = [451, 476, 493, 568, 634, 711, 800, 867, 1066, 1096, 1204, 1241];
/* The five characters of the wardrobe cards (commoner woman, commoner man,
   noble woman, noble man and a child), with the serf woman, a commoner
   boy and a noble girl. tier is the portrait opts tier: 0 serf, 1
   freeholder, 3 the first noble rank. */
const PERSONAS = {
  cw:{ sex:'f', age:28, tier:1 },
  sw:{ sex:'f', age:16, tier:0 },
  cm:{ sex:'m', age:30, tier:1 },
  nw:{ sex:'f', age:32, tier:3 },
  nm:{ sex:'m', age:34, tier:3 },
  girl:{ sex:'f', age:8, tier:1 },
  boy:{ sex:'m', age:8, tier:1 },
  ngirl:{ sex:'f', age:8, tier:3 }
};
const REGIONS = {
  west:{
    cultures:['roman', 'italian', 'lombard', 'iberian', 'basque', 'occitan', 'gothic', 'vandal',
      'burgundian', 'suevic', 'rugian', 'frankish', 'german', 'norman', 'ashkenazi', 'english', 'norse',
      'gaelic', 'brezhon'],
    wardrobes:['west_late_roman', 'west_germanic_migration', 'west_romance_early', 'west_romance_high',
      'west_early_medieval', 'west_high_medieval', 'west_norse', 'west_celtic', 'west_ashkenazi'],
    faiths:['catholic']
  },
  east:{
    cultures:['armenian', 'baltic', 'finnic', 'georgian', 'greek', 'khazar', 'magyar', 'rus', 'sami',
      'slavic', 'turkic'],
    wardrobes:['east_baltic', 'east_byzantine_komnenian', 'east_byzantine_middle',
      'east_caucasus_bagratid', 'east_caucasus_early', 'east_finnic', 'east_magyar_kingdom',
      'east_roman_greek', 'east_rus_varangian', 'east_sami', 'east_slavic_early', 'east_slavic_high',
      'east_steppe_early', 'east_steppe_late'],
    faiths:['tengri']
  },
  south:{
    cultures:['arabic', 'persian', 'chorasmian', 'syriac', 'berber', 'moorish', 'andalusi', 'coptic',
      'nubian', 'abyssinian'],
    wardrobes:['south_late_roman', 'south_mauri', 'south_arabia', 'south_sasanian', 'south_aksum',
      'south_umayyad', 'south_abbasid', 'south_dihqan', 'south_dhimmi', 'south_maghrib', 'south_andalus',
      'south_seljuk', 'south_nubia', 'south_ethiopia'],
    faiths:['miaphysite', 'zoroastrian', 'jewish']
  }
};
/* The items the figures and garments batch added, by region. */
const NEW_ITEMS = {
  west:['military_sagum', 'tablion_mantle', 'frisian_cloak', 'ring_brooch_cloak', 'gaelic_brat',
    'semicircular_mantle', 'vair_lined_mantle', 'gugel', 'pilgrim_cloak', 'falconers_glove',
    'liturgical_gloves', 'needle_bound_mittens', 'mail_mittens', 'kid_gloves', 'plate_gauntlets',
    'palermo_robe_of_honour', 'bliaut', 'cotehardie', 'apron_dress', 'birka_caftan', 'houppelande',
    'pourpoint', 'jupon', 'late_roman_scale', 'short_byrnie', 'coat_of_plates', 'plate_cuirass'],
  east:['byzantine_chlamys_tablion', 'byzantine_sagion', 'georgian_court_mantle', 'rus_korzno',
    'rus_sable_mantle', 'steppe_felt_cloak', 'baltic_spiral_mantle', 'byzantine_manikellia',
    'steppe_falconer_glove', 'northern_fur_mittens', 'byzantine_skaramangion', 'byzantine_divitision',
    'steppe_kaftan', 'khazar_silk_kaftan', 'rus_kaftan', 'slavic_embroidered_shirt',
    'georgian_court_gown', 'finnic_wool_dress', 'byzantine_kavadion', 'byzantine_lorikion',
    'byzantine_klibanion', 'caucasian_mail_coat', 'steppe_lamellar_coat', 'slavic_scale_shirt',
    'rus_mail_shirt'],
  south:['yemeni_burd', 'tailasan_shawl', 'abbasid_black_mantle', 'coptic_hooded_mantle',
    'syriac_monastic_cowl', 'nubian_court_cape', 'khwarazm_fur_mantle', 'persian_hawking_glove',
    'cordoban_leather_gloves', 'abbasid_black_khila', 'fatimid_white_robe', 'qaba_coat',
    'sasanian_riding_coat', 'seljuk_riding_coat', 'almeria_silk_robe', 'coptic_clavi_tunic',
    'aksumite_gilt_linen_robe', 'almoravid_dark_burnous', 'sufi_khirqa', 'sasanian_scale_corselet',
    'dir_mail_shirt', 'jawshan_cuirass', 'kazaghand_padded_coat']
};
/* The figure layers in painting order (contract: back, legs, feet, under,
   body, waist, over, cloak front, sleeves, hands, carried, neck, insets). */
const FIGURE_ORDER = ['back', 'legs', 'feet', 'under', 'body', 'waist', 'over', 'cloakFront', 'sleeves',
  'hands', 'carried', 'neck', 'insets'];
const BUST_ORDER = ['back', 'body', 'over', 'cloak', 'neck'];
/* Item art kinds drawn by the item painter itself, which are declared
   figure kinds too. */
const BUILT_IN_CARDS = ['mail', 'plate', 'lamellar'];
const INPUT = { bookmarks:BOOKMARKS, personas:PERSONAS, regions:REGIONS, items:NEW_ITEMS,
  figureOrder:FIGURE_ORDER, bustOrder:BUST_ORDER, builtInCards:BUILT_IN_CARDS };

/* Page helpers, installed as window.__gal. Every probe record is test-only
   and the page is discarded with the case. */
function installGallery(input) {
  const own = Object.prototype.hasOwnProperty;
  const G = {};
  const TABLES = { under:'bodyKind', body:'bodyKind', over:'bodyKind', feet:'bodyKind', cloak:'cloak',
    gloves:'gloves' };
  G.tableOf = function (record) { return record ? TABLES[record.layer] : ''; };
  G.canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
  /* Reads a painted canvas: its pixels, a hash and how many pixels are inked. */
  G.read = function (canvas) {
    const w = canvas.width, h = canvas.height;
    const data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    let hash = 2166136261, ink = 0;
    for (let i = 0; i < data.length; i++) { hash ^= data[i]; hash = Math.imul(hash, 16777619); }
    for (let i = 3; i < data.length; i += 4) if (data[i] > 24) ink++;
    return { canvas:canvas, data:data, w:w, h:h, hash:hash >>> 0, ink:ink };
  };
  G.paint = function (options, w, h) {
    const canvas = G.canvas(w, h);
    FB.portraitShapes.preview(canvas, options);
    return G.read(canvas);
  };
  G.fig = function (options, big) { return G.paint(options, big ? 384 : 192, big ? 720 : 360); };
  G.bust = function (options, big) {
    return G.paint(Object.assign({ frame:'bust' }, options), big ? 384 : 192, big ? 432 : 216);
  };
  /* Pixels that differ between two renders of one size. */
  G.diff = function (a, b) {
    let n = 0;
    const p = a.data, q = b.data;
    for (let i = 0; i < p.length; i += 4) {
      if (Math.abs(p[i + 3] - q[i + 3]) > 24 || (p[i + 3] > 24 && (Math.abs(p[i] - q[i]) > 10 ||
          Math.abs(p[i + 1] - q[i + 1]) > 10 || Math.abs(p[i + 2] - q[i + 2]) > 10))) n++;
    }
    return n;
  };
  /* Pixels whose opacity differs: the silhouettes' difference. */
  G.shapeDiff = function (a, b) {
    let n = 0;
    for (let i = 3; i < a.data.length; i += 4) if ((a.data[i] > 128) !== (b.data[i] > 128)) n++;
    return n;
  };
  G.mask = function (a, from, to) {
    const out = new Uint8Array(a.w * a.h);
    for (let i = 0; i < out.length; i++) out[i] = a.data[i * 4 + 3] > 128 ? 1 : 0;
    return out;
  };
  G.dilate = function (mask, w, h, r) {
    const pass = new Uint8Array(mask.length), out = new Uint8Array(mask.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!mask[y * w + x]) continue;
        for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) pass[y * w + k] = 1;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!pass[y * w + x]) continue;
        for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) out[k * w + x] = 1;
      }
    }
    return out;
  };
  G.components = function (mask, w, h) {
    const seen = new Uint8Array(mask.length), out = [];
    for (let s = 0; s < mask.length; s++) {
      if (!mask[s] || seen[s]) continue;
      const stack = [s], pixels = [];
      seen[s] = 1;
      while (stack.length) {
        const p = stack.pop(), x = p % w, y = (p - x) / w;
        pixels.push(p);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const q = ny * w + nx;
            if (mask[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
          }
        }
      }
      out.push(pixels);
    }
    return out;
  };
  G.bbox = function (mask, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!mask[y * w + x]) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return x1 < 0 ? null : { x0:x0, y0:y0, x1:x1, y1:y1 };
  };
  /* A fault recorded for a case that throws instead of aborting the sweep. */
  G.guard = function (faults, label, fn) {
    try { return fn(); } catch (error) {
      faults.push(label + ': threw ' + (error && error.message ? error.message : String(error)));
      return null;
    }
  };
  /* A contact sheet: cells of cellW by cellH on a dark ground, each a
     label and images drawn at once, so no full-size render is kept. */
  G.sheet = function (cols, cellW, cellH) {
    const S = { cells:[] };
    S.add = function (label, parts) {
      const cell = G.canvas(cellW, cellH), ctx = cell.getContext('2d');
      ctx.fillStyle = '#2b2620'; ctx.fillRect(0, 0, cellW, cellH);
      ctx.strokeStyle = '#4a4033'; ctx.strokeRect(.5, .5, cellW - 1, cellH - 1);
      ctx.imageSmoothingEnabled = true;
      parts.forEach(function (p) { if (p && p.canvas) ctx.drawImage(p.canvas, p.x, p.y, p.w, p.h); });
      ctx.fillStyle = '#d8cfb8'; ctx.font = '10px sans-serif'; ctx.textBaseline = 'top';
      ctx.fillText(String(label).slice(0, Math.floor(cellW / 5.4)), 3, cellH - 12);
      S.cells.push(cell);
    };
    S.png = function () {
      const rows = Math.max(1, Math.ceil(S.cells.length / cols));
      const out = G.canvas(cols * cellW, rows * cellH), ctx = out.getContext('2d');
      ctx.fillStyle = '#14110e'; ctx.fillRect(0, 0, out.width, out.height);
      S.cells.forEach(function (cell, i) {
        ctx.drawImage(cell, (i % cols) * cellW, Math.floor(i / cols) * cellH);
      });
      return out.toDataURL('image/png').split(',')[1];
    };
    return S;
  };
  /* A figure beside its bust, scaled to a half. */
  G.pair = function (fig, bust) {
    return [{ canvas:fig && fig.canvas, x:2, y:2, w:96, h:180 },
      { canvas:bust && bust.canvas, x:100, y:2, w:96, h:108 }];
  };
  G.status = function () {
    return JSON.stringify(FBDATA.figureKinds) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  G.preview = function (year) {
    return { start:{ id:String(year) }, date:{ year:year, season:0, day:1 } };
  };
  /* The kit hooks, counting every call by hook, kind and view while still
     running the hook they replace. */
  G.countHooks = function (fn) {
    const shapes = FB.portraitShapes.figure, saved = {}, calls = {}, order = [];
    ['formShade', 'variation', 'finish'].forEach(function (name) { saved[name] = shapes.hook(name); });
    shapes.setHook('formShade', function (ctx, part) {
      const key = 'formShade|' + (part.kind || part.id) + '|' + part.view;
      calls[key] = (calls[key] || 0) + 1;
      if (order.length < 4000) order.push(part.layer);
      return saved.formShade.apply(this, arguments);
    });
    ['variation', 'finish'].forEach(function (name) {
      shapes.setHook(name, function (part) {
        const key = name + '|' + (part.kind || part.id) + '|' + part.view;
        calls[key] = (calls[key] || 0) + 1;
        return saved[name].apply(this, arguments);
      });
    });
    try { fn(); } finally {
      Object.keys(saved).forEach(function (name) { shapes.setHook(name, saved[name]); });
    }
    return { calls:calls, order:order };
  };
  /* The same painters with one kind's painter withdrawn. */
  G.withoutPainter = function (table, id, fn) {
    const shapes = FB.portraitShapes.figure, record = shapes.get(table, id);
    if (!record) return fn();
    const entry = {};
    shapes.painters(table).forEach(function (name) { if (typeof record[name] === 'function') entry[name] = record[name]; });
    if (typeof record.label === 'function') entry.label = record.label;
    shapes.unregister(table, id);
    try { return fn(); } finally { shapes.register(table, id, entry); }
  };
  /* Persona identities. */
  G.person = function (id, sex, age, year, culture, religion) {
    return { id:id, name:'Gallery ' + id, sex:sex, born:year - age, culture:culture, religion:religion,
      dyn:'of Gallery', health:8, traits:[], station:3, role:'none' };
  };
  /* A faith no wardrobe rule names and that expects no head cover. */
  G.quietFaith = function (preferred) {
    const named = {};
    Object.keys(FBDATA.wardrobes).forEach(function (id) {
      (FBDATA.wardrobes[id].dresses || []).forEach(function (e) { if (e && e.faith) named[e.faith] = true; });
    });
    const ids = preferred.concat(Object.keys(FBDATA.religions));
    for (let i = 0; i < ids.length; i++) {
      if (!FBDATA.religions[ids[i]]) continue;
      const lineage = FB.faithLineage(ids[i], G.preview(867)) || [ids[i]];
      const attire = (FB.religionOf(ids[i], G.preview(867)) || {}).attire || {};
      if (!lineage.some(function (f) { return named[f]; }) && !attire.covers && !attire.garments) return ids[i];
    }
    return preferred[0];
  };
  /* The kinds of a look: the body (declared kind or built-in garment) and
     the under, over and cloak layers. */
  G.dress = function (look) {
    const layers = look.layers || {};
    return { wardrobe:look.wardrobe, body:look.cloth.figureKind || look.cloth.kind,
      under:layers.under ? layers.under.kind : '-', over:layers.over ? layers.over.kind : '-',
      cloak:layers.cloak ? layers.cloak.kind : '-' };
  };
  /* Faults of a dressed look: every named kind is declared at its layer
     and paints through a registered painter, and a built-in body garment
     is known. */
  G.dressFaults = function (dress, label) {
    const faults = [], shapes = FB.portraitShapes.figure;
    ['under', 'over', 'cloak'].forEach(function (layer) {
      const id = dress[layer];
      if (id === '-') return;
      const record = FB.figureKinds.get(id);
      if (!record || record.layer !== layer) faults.push(label + ' ' + layer + ' ' + id + ' is not a declared ' + layer + ' kind');
      else if (!shapes.get(G.tableOf(record), id)) faults.push(label + ' ' + layer + ' ' + id + ' draws no painter');
    });
    const body = FB.figureKinds.get(dress.body);
    if (body) {
      if (!shapes.get('bodyKind', dress.body)) faults.push(label + ' body ' + dress.body + ' draws its fallback ' + body.fallback);
    } else if (!FB.portraitShapes.known('garment', dress.body)) {
      faults.push(label + ' body ' + dress.body + ' is not a known garment');
    }
    return faults;
  };
  window.__gal = G;
}

/* The figure files load on the first figure paint; wait for them all. */
async function figureReady(page) {
  await page.evaluate(function () {
    const target = document.createElement('canvas');
    target.width = 192; target.height = 360;
    FB.paintPaperDoll(target, { id:'figure-gallery-ready', name:'Ready', sex:'m', born:837,
      culture:Object.keys(FBDATA.cultures)[0], religion:'catholic', dyn:'of Ready', health:8, traits:[],
      station:0, role:'none' },
    { start:{ id:'867' }, date:{ year:867, season:0, day:1 } }, { tier:0, profession:'none', loadout:{} });
  });
  await page.waitForFunction(function () {
    return !!(window.FB && FB.figureFiles && FB.figureFiles.ready() && FB.portraitFigure &&
      FB.portraitAnatomy && FB.portraitCarry);
  });
}

async function openGallery(page, testInfo) {
  await openGame(page, testInfo);
  await figureReady(page);
  await page.evaluate(installGallery, INPUT);
}

async function attachSheet(testInfo, name, base64) {
  expect(base64.length, name + ' contact sheet').toBeGreaterThan(1000);
  await testInfo.attach(name, { body:Buffer.from(base64, 'base64'), contentType:'image/png' });
}

/* ----- declared kinds ----- */

test('every declared kind registers its painters and calls the three kit hooks at figure and bust size',
  async function ({ page }, testInfo) {
    await openGallery(page, testInfo);
    const result = await page.evaluate(function () {
      const G = window.__gal, shapes = FB.portraitShapes.figure, out = { kinds:0, faults:[] };
      const before = G.status();
      const ids = FB.figureKinds.ids();
      out.kinds = ids.length;
      const counted = G.countHooks(function () {
        ids.forEach(function (id) {
          const record = FB.figureKinds.get(id);
          G.guard(out.faults, id, function () {
            G.fig({ kind:id }, record.layer === 'gloves' || record.layer === 'feet');
            if (record.layer === 'body' || record.layer === 'over') G.fig({ kind:id, layer:'sleeves' });
            if (record.layer === 'cloak') { G.fig({ kind:id, layer:'back' }); G.fig({ kind:id, layer:'cloakFront' }); }
            if (record.layer === 'body' || record.layer === 'over' || record.layer === 'cloak') {
              G.bust({ kind:id });
              G.bust({ kind:id, layer:record.layer === 'cloak' ? 'back' : record.layer });
            }
          });
        });
      });
      ids.forEach(function (id) {
        const record = FB.figureKinds.get(id), table = G.tableOf(record);
        const entry = shapes.get(table, id);
        if (!entry) { out.faults.push(id + ': no ' + table + ' painter registered, so it draws its fallback ' + record.fallback); return; }
        const needed = { under:['figure'], feet:['figure'], gloves:['hands'],
          body:['figure', 'shoulders'], over:['figure', 'shoulders'], cloak:['back', 'front', 'shoulders'] }[record.layer];
        if ((record.layer === 'body' || record.layer === 'over') && record.silhouette.sleeves !== 'none') needed.push('sleeves');
        needed.forEach(function (name) {
          if (typeof entry[name] !== 'function') out.faults.push(id + ': no ' + name + ' painter');
        });
        const views = record.layer === 'body' || record.layer === 'over' || record.layer === 'cloak'
          ? ['figure', 'bust'] : ['figure'];
        views.forEach(function (view) {
          ['formShade', 'variation', 'finish'].forEach(function (hook) {
            if (!counted.calls[hook + '|' + id + '|' + view]) out.faults.push(id + ': ' + hook + ' hook is not called at ' + view + ' size');
          });
        });
      });
      out.pure = G.status() === before;
      return out;
    });
    expect(result.kinds).toBeGreaterThanOrEqual(30);
    expect(result.faults).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* The kinds of one render group and the threshold under which two renders
   count as the same picture, in pixels that differ. */
const GROUPS = ['under', 'body', 'over', 'feet', 'cloak', 'gloves'];

test('no declared kind draws its fallback or looks like another kind, and the gallery of kinds is attached',
  async function ({ page }, testInfo) {
    await openGallery(page, testInfo);
    const result = await page.evaluate(function (groups) {
      const G = window.__gal, shapes = FB.portraitShapes.figure, out = { kinds:0, faults:[], diffs:{} };
      const before = G.status();
      const ids = FB.figureKinds.ids();
      out.kinds = ids.length;
      const sheet = G.sheet(8, 200, 196);
      const shown = {};
      groups.forEach(function (layer) {
        const big = layer === 'gloves' || layer === 'feet';
        const bustShown = layer === 'body' || layer === 'over' || layer === 'cloak';
        const members = ids.filter(function (id) { return FB.figureKinds.get(id).layer === layer; });
        const figs = {}, busts = {};
        members.forEach(function (id) {
          const table = G.tableOf(FB.figureKinds.get(id));
          G.guard(out.faults, id, function () {
            /* an under kind sits beneath the garment, so its own layer is read */
            const only = layer === 'under' ? { layer:'under' } : {};
            const fig = G.fig(Object.assign({ kind:id }, only), big);
            const bare = G.fig(Object.assign({}, only), big);
            const fallback = G.withoutPainter(table, id, function () {
              return G.fig(Object.assign({ kind:id }, only), big);
            });
            const need = big ? 160 : 60;
            const d = G.diff(fig, fallback);
            out.diffs[id] = d;
            if (d < need) out.faults.push(id + ': the figure render is its fallback (' + d + ' px differ, need ' + need + ')');
            if (G.diff(fig, bare) < need) out.faults.push(id + ': the figure render shows nothing over a bare figure');
            figs[id] = fig;
            let bust = null;
            if (bustShown) {
              bust = G.bust({ kind:id });
              const bareBust = G.bust({});
              const fb = G.withoutPainter(table, id, function () { return G.bust({ kind:id }); });
              const db = G.diff(bust, fb);
              if (db < 30) out.faults.push(id + ': the bust render is its fallback (' + db + ' px differ, need 30)');
              if (G.diff(bust, bareBust) < 30) out.faults.push(id + ': the bust render shows nothing over a bare bust');
              busts[id] = bust;
            }
            sheet.add(layer + ' ' + id, G.pair(fig, bust));
          });
        });
        for (let i = 0; i < members.length; i++) {
          for (let j = i + 1; j < members.length; j++) {
            const a = members[i], b = members[j];
            if (figs[a] && figs[b]) {
              const need = big ? 160 : 40, d = G.diff(figs[a], figs[b]);
              if (d < need) out.faults.push(a + ' and ' + b + ' render the same figure (' + d + ' px differ, need ' + need + ')');
            }
            if (busts[a] && busts[b]) {
              const d = G.diff(busts[a], busts[b]);
              if (d < 25) out.faults.push(a + ' and ' + b + ' render the same bust (' + d + ' px differ, need 25)');
            }
          }
        }
        shown[layer] = members.length;
      });
      out.shown = shown;
      out.png = sheet.png();
      out.pure = G.status() === before;
      return out;
    }, GROUPS);
    await attachSheet(testInfo, 'figure-gallery-kinds.png', result.png);
    expect(result.kinds).toBeGreaterThanOrEqual(30);
    expect(result.faults).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* ----- wardrobes of every region at every bookmark ----- */

/* The five characters of the wardrobe cards, and three more, dressed by
   every wardrobe of one region at every bookmark: each distinct dress is
   painted through the real figure and bust painters and checked. */
async function gridCase(page, testInfo, regionId) {
  await openGallery(page, testInfo);
  const result = await page.evaluate(function (args) {
    const G = window.__gal, input = args.input, region = input.regions[args.region];
    const out = { resolved:0, dresses:0, faults:[], unseen:[], seen:{}, painted:0 };
    const before = G.status();
    const quiet = args.region === 'west' ? null : G.quietFaith(region.faiths);
    const sigs = {}, order = [];
    region.cultures.forEach(function (culture) {
      input.bookmarks.forEach(function (year) {
        const state = G.preview(year);
        const religion = args.region === 'west' ? (culture === 'ashkenazi' ? 'jewish' : 'catholic') : quiet;
        Object.keys(input.personas).forEach(function (key) {
          const p = input.personas[key];
          const c = G.person('gallery-' + culture + '-' + year, p.sex, p.age, year, culture, religion);
          const look = FB.characterLook(c, year, state, { loadout:{}, tier:p.tier, profession:'none' });
          const dress = G.dress(look);
          out.resolved++;
          out.seen[dress.wardrobe] = (out.seen[dress.wardrobe] || 0) + 1;
          const sig = [dress.wardrobe, key, dress.body, dress.under, dress.over, dress.cloak].join('|');
          if (!sigs[sig]) {
            sigs[sig] = { sig:sig, dress:dress, c:c, p:p, year:year, culture:culture, key:key };
            order.push(sig);
          }
        });
      });
    });
    out.dresses = order.length;
    region.wardrobes.forEach(function (id) { if (!out.seen[id]) out.unseen.push(id); });
    const sheet = G.sheet(10, 200, 196);
    order.forEach(function (sig) {
      const s = sigs[sig];
      const label = s.dress.wardrobe + ' ' + s.key + ' ' + s.culture + '@' + s.year;
      G.dressFaults(s.dress, label).forEach(function (f) { out.faults.push(f); });
      G.guard(out.faults, label, function () {
        const state = G.preview(s.year);
        const options = { tier:s.p.tier, profession:'none', loadout:{}, transparent:true };
        const fig = G.canvas(192, 360), bust = G.canvas(192, 216);
        FB.paintPaperDoll(fig, s.c, state, options);
        FB.paintPortrait(bust, s.c, s.year, Object.assign({ state:state }, options));
        const f = G.read(fig), b = G.read(bust);
        out.painted++;
        if (f.ink < 4000) out.faults.push(label + ': the figure paints only ' + f.ink + ' px');
        if (b.ink < 4000) out.faults.push(label + ': the bust paints only ' + b.ink + ' px');
        sheet.add(label, G.pair(f, b));
      });
    });
    out.png = sheet.png();
    out.pure = G.status() === before;
    return out;
  }, { input:INPUT, region:regionId });
  await attachSheet(testInfo, 'figure-gallery-wardrobes-' + regionId + '.png', result.png);
  expect(result.resolved).toBe(REGIONS[regionId].cultures.length * BOOKMARKS.length * Object.keys(PERSONAS).length);
  expect(result.unseen, 'wardrobes no character met').toEqual([]);
  expect(result.faults.slice(0, 30)).toEqual([]);
  expect(result.painted).toBe(result.dresses);
  expect(result.pure).toBe(true);
}

test('every West wardrobe dresses the five characters at every bookmark through painted layers',
  async function ({ page }, testInfo) { await gridCase(page, testInfo, 'west'); });
test('every East wardrobe dresses the five characters at every bookmark through painted layers',
  async function ({ page }, testInfo) { await gridCase(page, testInfo, 'east'); });
test('every South wardrobe dresses the five characters at every bookmark through painted layers',
  async function ({ page }, testInfo) { await gridCase(page, testInfo, 'south'); });

/* ----- layer order ----- */

test('no layer of a dressed figure or bust is hidden by one that should sit under it',
  async function ({ page }, testInfo) {
    await openGallery(page, testInfo);
    const result = await page.evaluate(function (input) {
      const G = window.__gal, out = { scenarios:0, faults:[], measured:[], order:[] };
      const before = G.status();
      /* The layer order of the pipeline is the contract's. */
      if (JSON.stringify(FB.portraitFigure.layers) !== JSON.stringify(input.figureOrder)) {
        out.faults.push('figure layer order is ' + FB.portraitFigure.layers.join(','));
      }
      /* Dresses with at least two dressed layers, read the way the preview
         painter dresses its own subject. */
      const found = {}, list = [];
      const cultures = [].concat(input.regions.west.cultures, input.regions.east.cultures, input.regions.south.cultures);
      cultures.forEach(function (culture) {
        [634, 867, 1066, 1204].forEach(function (year) {
          ['nw', 'nm', 'cw', 'ngirl'].forEach(function (key) {
            const p = input.personas[key];
            const c = { id:'figure-preview-' + p.sex, name:'Preview', sex:p.sex, born:year - p.age, culture:culture,
              religion:'', station:0, role:'none', health:8, traits:[] };
            const look = FB.characterLook(c, year, null, { frame:'figure', tier:p.tier, profession:'none',
              loadout:{}, transparent:true });
            const dress = G.dress(look);
            const dressed = ['under', 'over', 'cloak'].filter(function (l) { return dress[l] !== '-'; }).length;
            const sig = [dress.body, dress.under, dress.over, dress.cloak, p.sex, p.age < 13 ? 'child' : 'adult'].join('|');
            if (dressed >= 2 && !found[sig]) {
              found[sig] = true;
              list.push({ sig:sig, spec:{ sex:p.sex, age:p.age, year:year, culture:culture, religion:'', tier:p.tier } });
            }
          });
        });
      });
      const picked = [];
      const step = Math.max(1, list.length / 24);
      for (let i = 0; i < list.length && picked.length < 24; i += step) picked.push(list[Math.floor(i)]);
      out.scenarios = picked.length;
      out.candidates = list.length;
      const sheet = G.sheet(8, 200, 196);
      /* The head, its covering and the beard are painted after the layers
         and drape over the neck, the shoulders and, on the bust, the whole
         torso, so the pixel check reads the figure below the chest, where
         only the layers paint. The bust is checked by its painting order. */
      function visible(frame, spec, label) {
        const fig = frame === 'figure', W = 192, H = fig ? 360 : 216;
        const layers = input.figureOrder;
        const base = fig ? { spec:spec } : { frame:'bust', spec:spec };
        const stack = G.paint(base, W, H);
        if (!fig) return stack;
        const iso = layers.map(function (layer) { return G.paint(Object.assign({ layer:layer }, base), W, H); });
        const y0 = 170;
        layers.forEach(function (layer, i) {
          if (layer === 'neck' || layer === 'insets') return;
          let count = 0, match = 0;
          for (let y = y0; y < H; y++) {
            for (let x = 0; x < W; x++) {
              const p = (y * W + x) * 4;
              if (iso[i].data[p + 3] < 255) continue;
              let covered = false;
              for (let j = i + 1; j < layers.length && !covered; j++) if (iso[j].data[p + 3] > 0) covered = true;
              if (covered) continue;
              count++;
              if (stack.data[p + 3] === 255 && Math.abs(stack.data[p] - iso[i].data[p]) <= 14 &&
                  Math.abs(stack.data[p + 1] - iso[i].data[p + 1]) <= 14 &&
                  Math.abs(stack.data[p + 2] - iso[i].data[p + 2]) <= 14) match++;
            }
          }
          if (count >= 150) {
            out.measured.push(label + ' ' + frame + ' ' + layer + ' ' + match + '/' + count);
            if (match / count < .6) out.faults.push(label + ' ' + frame + ' ' + layer + ' is hidden: ' + match + ' of ' +
              count + ' of its own pixels show');
          }
        });
        return stack;
      }
      picked.forEach(function (s) {
        G.guard(out.faults, s.sig, function () {
          const f = visible('figure', s.spec, s.sig);
          const b = visible('bust', s.spec, s.sig);
          sheet.add(s.sig, G.pair(f, b));
        });
      });
      /* The sequence the formShade hook sees follows the layer order. */
      if (picked.length) {
        const counted = G.countHooks(function () { G.fig({ spec:picked[0].spec }); });
        let last = -1;
        counted.order.forEach(function (layer) {
          const at = input.figureOrder.indexOf(layer);
          if (at < 0) return;
          if (at < last) out.faults.push('layer ' + layer + ' is shaded after ' + input.figureOrder[last]);
          last = Math.max(last, at);
        });
        out.order = counted.order.filter(function (l, i, all) { return all.indexOf(l) === i; });
        /* and the bust's: back, body, over, cloak */
        out.bustLayers = {};
        picked.forEach(function (s) {
          const bustCounted = G.countHooks(function () { G.bust({ spec:s.spec }); });
          let bustLast = -1;
          bustCounted.order.forEach(function (layer) {
            const at = input.bustOrder.indexOf(layer);
            out.bustLayers[layer] = true;
            if (at < 0) return;
            if (at < bustLast) out.faults.push(s.sig + ': bust layer ' + layer + ' is shaded after ' + input.bustOrder[bustLast]);
            bustLast = Math.max(bustLast, at);
          });
        });
      }
      out.png = sheet.png();
      out.pure = G.status() === before;
      return out;
    }, INPUT);
    await attachSheet(testInfo, 'figure-gallery-layers.png', result.png);
    await testInfo.attach('figure-gallery-layer-measures.json', { body:Buffer.from(JSON.stringify(result.measured, null, 1)),
      contentType:'application/json' });
    expect(result.scenarios, 'dressed stacks to check (' + result.candidates + ' candidates)').toBeGreaterThanOrEqual(8);
    expect(result.faults.slice(0, 30)).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* ----- new items ----- */

async function itemCase(page, testInfo, regionId) {
  await openGallery(page, testInfo);
  const result = await page.evaluate(function (args) {
    const G = window.__gal, shapes = FB.portraitShapes.figure, out = { items:0, faults:[] };
    const before = G.status();
    const ids = args.input.items[args.region];
    const sheet = G.sheet(6, 300, 196);
    const state = G.preview(867);
    const renders = {}, bares = {};
    function bare(frame, big) {
      const key = frame + (big ? 'B' : '');
      if (!bares[key]) bares[key] = frame === 'figure' ? G.fig({}, big) : G.bust({}, big);
      return bares[key];
    }
    ids.forEach(function (id) {
      const def = FBDATA.items[id];
      if (!def) { out.faults.push(id + ': no such item'); return; }
      out.items++;
      G.guard(out.faults, id, function () {
        const kind = def.art && def.art.kind, record = FB.figureKinds.get(kind);
        if (!record) { out.faults.push(id + ': art kind ' + kind + ' is not a declared kind'); return; }
        if (def.slot !== record.slot) out.faults.push(id + ': slot ' + def.slot + ' but kind ' + kind + ' is worn in ' + record.slot);
        const table = G.tableOf(record);
        if (!shapes.get(table, kind)) out.faults.push(id + ': kind ' + kind + ' draws its fallback');
        const snap = { defId:id, visualSeed:11, quality:'plain' };
        const big = def.slot === 'gloves' || def.slot === 'feet';
        const fig = G.fig({ item:snap }, big);
        const d = G.diff(fig, bare('figure', big));
        if (d < (big ? 100 : 60)) out.faults.push(id + ': worn it changes only ' + d + ' px of the figure');
        /* the item draws through its kind's painter: with the painter
           withdrawn the figure looks different. Kinds are told apart one
           by one in the kinds case, whose renders use one cloth colour. */
        const fb = G.withoutPainter(table, kind, function () { return G.fig({ item:snap }, big); });
        const df = G.diff(fig, fb);
        if (df < (big ? 100 : 60)) out.faults.push(id + ': the figure render is its kind’s fallback (' + df + ' px differ)');
        let bust = null;
        /* an under kind is worn beneath the garment and the bust has no under layer */
        if ((def.slot === 'body' || def.slot === 'cloak') && record.layer !== 'under') {
          bust = G.bust({ item:snap });
          const db = G.diff(bust, bare('bust', false));
          if (db < 30) out.faults.push(id + ': worn it changes only ' + db + ' px of the bust');
          const bfb = G.withoutPainter(table, kind, function () { return G.bust({ item:snap }); });
          const dbf = G.diff(bust, bfb);
          if (dbf < 30) out.faults.push(id + ': the bust render is its kind’s fallback (' + dbf + ' px differ)');
        }
        /* the item card: a picture of its own kind, not the generic emblem */
        const card = G.canvas(96, 96);
        FB.paintItem(card, state, snap);
        const probe = 'gallery_generic_' + id;
        FBDATA.items[probe] = Object.assign({}, def, { art:Object.assign({}, def.art, { kind:'zzgenericprobe' }) });
        const plain = G.canvas(96, 96);
        FB.paintItem(plain, state, { defId:probe, visualSeed:11, quality:'plain' });
        const known = !!FB.portraitShapes.get('itemArt', kind) || args.input.builtInCards.indexOf(kind) >= 0;
        if (!known) out.faults.push(id + ': its card draws the generic emblem, kind ' + kind + ' has no item picture');
        else if (G.diff(G.read(card), G.read(plain)) < 30) out.faults.push(id + ': its card matches the generic emblem');
        delete FBDATA.items[probe];
        sheet.add(id + ' ' + kind, G.pair(fig, bust).concat([{ canvas:card, x:200, y:2, w:96, h:96 }]));
      });
    });
    out.png = sheet.png();
    out.pure = G.status() === before;
    return out;
  }, { input:INPUT, region:regionId });
  await attachSheet(testInfo, 'figure-gallery-items-' + regionId + '.png', result.png);
  expect(result.items).toBe(NEW_ITEMS[regionId].length);
  expect(result.faults).toEqual([]);
  expect(result.pure).toBe(true);
}

test('every new West item paints on the figure and bust, in its own kind, and has its own card picture',
  async function ({ page }, testInfo) { await itemCase(page, testInfo, 'west'); });
test('every new East item paints on the figure and bust, in its own kind, and has its own card picture',
  async function ({ page }, testInfo) { await itemCase(page, testInfo, 'east'); });
test('every new South item paints on the figure and bust, in its own kind, and has its own card picture',
  async function ({ page }, testInfo) { await itemCase(page, testInfo, 'south'); });

/* ----- poses, hands and carried items ----- */

async function handsCase(page, testInfo, sex) {
    await openGallery(page, testInfo);
    const result = await page.evaluate(function (sex) {
      const G = window.__gal, out = { checked:0, faults:[] };
      const before = G.status();
      const poses = Object.keys(FBDATA.figurePoses).filter(function (id) {
        return FBDATA.figurePoses[id] && FBDATA.figurePoses[id].arms;
      });
      out.poses = poses.length;
      const sleeved = FB.figureKinds.ids().filter(function (id) {
        const r = FB.figureKinds.get(id);
        return (r.layer === 'body' || r.layer === 'over') && r.silhouette.sleeves !== 'none';
      });
      const gloves = FB.figureKinds.ids('gloves');
      /* each cell: the figure, then each hand enlarged from a double-size
         paint, bare above and in gloves (right) and mittens (left) below;
         a pose with an anchor holds a staff there */
      const sheet = G.sheet(5, 300, 196);
      FBDATA.items.gallery_hands_staff = { name:'Gallery staff', icon:'✦', rarity:'common', value:1,
        unique:false, eventOnly:true, slot:'hand', ageMin:0,
        art:{ kind:'staff', woods:['#6b4a2b'], metals:['#b9c0c4'] } };
      function zoom(src, hands, side) {
        const mask = G.mask(hands), w = hands.w, h = hands.h;
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) {
          for (let x = side < 0 ? 0 : w >> 1; x < (side < 0 ? w >> 1 : w); x++) {
            if (!mask[y * w + x]) continue;
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
        if (x1 < 0) return null;
        const size = Math.max(64, x1 - x0, y1 - y0) + 24, out = G.canvas(96, 96), ctx = out.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(src.canvas, (x0 + x1) / 2 - size / 2, (y0 + y1) / 2 - size / 2, size, size, 0, 0, 96, 96);
        return out;
      }
      function joined(label, hands, arms) {
        out.checked++;
        if (hands.ink < 30) { out.faults.push(label + ': no hand is painted'); return; }
        const near = G.dilate(G.mask(arms), arms.w, arms.h, 3);
        const comps = G.components(G.mask(hands), hands.w, hands.h);
        comps.forEach(function (pixels) {
          if (pixels.length < 8) return;
          let touch = false;
          for (let i = 0; i < pixels.length && !touch; i++) if (near[pixels[i]]) touch = true;
          if (!touch) out.faults.push(label + ': a hand of ' + pixels.length + ' px is detached from its arm');
        });
      }
      [sex].forEach(function (sex) {
        const spec = { sex:sex, age:30 };
        poses.forEach(function (pose) {
          G.guard(out.faults, pose + ' ' + sex, function () {
            const hands = G.fig({ layer:'hands', pose:pose, spec:spec });
            [''].concat(sleeved).forEach(function (kind) {
              const options = kind ? { layer:'sleeves', pose:pose, spec:spec, kind:kind } : { layer:'sleeves', pose:pose, spec:spec };
              joined(pose + ' ' + sex + ' ' + (kind || 'default'), hands, G.fig(options));
            });
            const arms = G.fig({ layer:'sleeves', pose:pose, spec:spec });
            gloves.forEach(function (kind) {
              const glove = G.fig({ layer:'hands', pose:pose, spec:spec, kind:kind });
              joined(pose + ' ' + sex + ' ' + kind, glove, arms);
            });
            const stack = G.fig({ pose:pose, spec:spec });
            const anchor = FBDATA.figurePoses[pose].anchor;
            const held = anchor ? { item:{ defId:'gallery_hands_staff', visualSeed:5, quality:'plain' },
              slot:anchor.side === 'left' || anchor.side === 1 ? 'leftHand' : 'rightHand' } : {};
            const bigHands = G.fig({ layer:'hands', pose:pose, spec:spec }, true);
            const big = G.fig(Object.assign({ pose:pose, spec:spec }, held), true);
            const gloved = G.fig(Object.assign({ pose:pose, spec:spec, kind:'gloves' }, held), true);
            const mittens = G.fig(Object.assign({ pose:pose, spec:spec, kind:'mittens' }, held), true);
            sheet.add(pose + ' ' + sex, [{ canvas:stack.canvas, x:2, y:2, w:96, h:180 },
              { canvas:zoom(big, bigHands, -1), x:100, y:2, w:96, h:96 },
              { canvas:zoom(big, bigHands, 1), x:198, y:2, w:96, h:96 },
              { canvas:zoom(gloved, bigHands, -1), x:100, y:98, w:96, h:96 },
              { canvas:zoom(mittens, bigHands, 1), x:198, y:98, w:96, h:96 }]);
          });
        });
      });
      delete FBDATA.items.gallery_hands_staff;
      out.png = sheet.png();
      out.pure = G.status() === before;
      return out;
    }, sex);
    await attachSheet(testInfo, 'figure-gallery-poses-hands-' + sex + '.png', result.png);
    expect(result.poses).toBeGreaterThanOrEqual(8);
    expect(result.faults.slice(0, 30)).toEqual([]);
    expect(result.pure).toBe(true);
}

test('every hand form of every pose stays joined to its arm, bare or gloved, on a man',
  async function ({ page }, testInfo) { await handsCase(page, testInfo, 'm'); });
test('every hand form of every pose stays joined to its arm, bare or gloved, on a woman',
  async function ({ page }, testInfo) { await handsCase(page, testInfo, 'f'); });

async function carryCase(page, testInfo, half) {
  await openGallery(page, testInfo);
  const result = await page.evaluate(function (half) {
    const G = window.__gal, out = { combos:0, faults:[], painted:0 };
    const before = G.status();
    const poses = Object.keys(FBDATA.figurePoses).filter(function (id) {
      return FBDATA.figurePoses[id] && FBDATA.figurePoses[id].arms;
    }).filter(function (id, i) { return i % 2 === half; });
    const carries = Object.keys(FBDATA.itemCarry);
    out.poses = poses.length; out.carries = carries.length;
    const SHOWN = ['sword', 'shield', 'spear', 'book', 'bow'];
    carries.forEach(function (kind) {
      FBDATA.items['gallery_carry_' + kind] = { name:'Gallery ' + kind, icon:'✦', rarity:'common', value:1,
        unique:false, eventOnly:true, slot:'hand', ageMin:0,
        art:{ kind:kind, metals:['#b9c0c4'], cloths:['#6b5a3e'], leathers:['#5b402b'], woods:['#6b4a2b'],
          covers:['#5a3a24'], grips:['#3b2a1c'], cords:['#8a7a5a'], wraps:['#7a6a4a'], gems:['#a8322b'],
          threads:['#c5a454'], pages:['#e6dcbc'] } };
    });
    const sheet = G.sheet(6, 100, 196);
    const bareRenders = [];
    const counted = G.countHooks(function () {
      poses.forEach(function (pose) {
        G.guard(out.faults, pose, function () {
          const bare = G.fig({ pose:pose });
          bareRenders.push({ pose:pose, bare:bare });
          sheet.add(pose + ' bare', [{ canvas:bare.canvas, x:2, y:2, w:96, h:180 }]);
          const body = G.mask(bare), near = G.dilate(body, bare.w, bare.h, 4);
          /* what the layers paint without the item (a wardrobe cloak paints
             into the back layer, say), so only the item's pixels count */
          const bareBox = G.bbox(body, bare.w, bare.h);
          const bareFront = G.fig({ pose:pose, layer:'carried' });
          const bareBack = G.fig({ pose:pose, layer:'back' });
          carries.forEach(function (kind) {
            const label = pose + ' + ' + kind;
            out.combos++;
            G.guard(out.faults, label, function () {
              const item = { defId:'gallery_carry_' + kind, visualSeed:5, quality:'plain' };
              const front = G.fig({ pose:pose, item:item, layer:'carried' });
              const back = G.fig({ pose:pose, item:item, layer:'back' });
              out.painted++;
              const mine = new Uint8Array(front.w * front.h);
              let added = 0;
              for (let i = 0; i < mine.length; i++) {
                const p = i * 4;
                const f = Math.abs(front.data[p + 3] - bareFront.data[p + 3]) > 24 ||
                  (front.data[p + 3] > 24 && (Math.abs(front.data[p] - bareFront.data[p]) > 10 ||
                    Math.abs(front.data[p + 1] - bareFront.data[p + 1]) > 10 || Math.abs(front.data[p + 2] - bareFront.data[p + 2]) > 10));
                const b = Math.abs(back.data[p + 3] - bareBack.data[p + 3]) > 24 ||
                  (back.data[p + 3] > 24 && (Math.abs(back.data[p] - bareBack.data[p]) > 10 ||
                    Math.abs(back.data[p + 1] - bareBack.data[p + 1]) > 10 || Math.abs(back.data[p + 2] - bareBack.data[p + 2]) > 10));
                if (f || b) { mine[i] = 1; added++; }
              }
              if (added < 30) { out.faults.push(label + ': the carried item is not painted on the body (' + added + ' px)'); return; }
              const box = G.bbox(mine, front.w, front.h);
              /* an item standing on the ground may reach the figure's own soles */
              if (box.x0 < 1 || box.y0 < 1 || box.x1 > front.w - 2 || box.y1 > bareBox.y1 + 6) {
                out.faults.push(label + ': the carried item leaves the figure frame (' + [box.x0, box.y0, box.x1, box.y1].join(',') + ')');
              }
              let touching = 0;
              for (let i = 0; i < mine.length; i++) if (mine[i] && near[i]) touching++;
              if (touching < 8) out.faults.push(label + ': the carried item floats clear of the figure (' + touching + ' px touch)');
              if (SHOWN.indexOf(kind) >= 0) {
                const both = G.fig({ pose:pose, item:item });
                sheet.add(label, [{ canvas:both.canvas, x:2, y:2, w:96, h:180 }]);
              }
            });
          });
        });
      });
    });
    ['variation', 'finish'].forEach(function (hook) {
      const hit = Object.keys(counted.calls).some(function (key) { return key.indexOf(hook + '|') === 0 && key.split('|')[1].length && carries.indexOf(key.split('|')[1]) >= 0; });
      if (!hit) out.faults.push('no carried painter calls the ' + hook + ' hook');
    });
    if (half === 0) {
      for (let i = 0; i < bareRenders.length; i++) {
        for (let j = i + 1; j < bareRenders.length; j++) {
          const d = G.diff(bareRenders[i].bare, bareRenders[j].bare);
          if (d < 15) out.faults.push(bareRenders[i].pose + ' and ' + bareRenders[j].pose + ' render the same pose (' + d + ' px differ)');
        }
      }
    }
    out.png = sheet.png();
    out.pure = G.status() === before;
    return out;
  }, half);
  await attachSheet(testInfo, 'figure-gallery-carried-' + half + '.png', result.png);
  expect(result.poses).toBeGreaterThanOrEqual(4);
  expect(result.carries).toBeGreaterThanOrEqual(25);
  expect(result.painted).toBe(result.combos);
  expect(result.faults.slice(0, 80)).toEqual([]);
  expect(result.pure).toBe(true);
}

test('every pose carries every item kind inside the figure, joined to the body (first half of the poses)',
  async function ({ page }, testInfo) { await carryCase(page, testInfo, 0); });
test('every pose carries every item kind inside the figure, joined to the body (second half of the poses)',
  async function ({ page }, testInfo) { await carryCase(page, testInfo, 1); });
