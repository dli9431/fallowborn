'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_body_kinds.js',
  'js/portrait_armour.js',
  'js/portrait_cloaks.js',
  'js/portrait_finish.js',
  'js/portrait_anatomy.js',
  'js/portrait_poses.js',
  'js/portrait_figure.js',
  'js/portrait_carry.js',
  'js/main.js',
  'js/items.js',
  'js/save.js',
  'js/ui_panels.js',
  'js/mods.js',
  'data/figure_kinds.js',
  'data/figure_poses.js',
  'data/item_variation.js',
  'data/item_finish.js',
  'data/item_carry.js',
  'data/items_west.js',
  'data/items_east.js',
  'data/items_south.js',
  'data/item_art_west.js',
  'data/item_art_east.js',
  'data/item_art_south.js',
  'data/wardrobes.js',
  'data/map_data.js',
  'data/items_early_medieval.js',
  'data/items_high_medieval.js',
  'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle, prepareGameContent } = require('../support/game/navigation');
const { loadFigureFiles, openGame, openGameWithMods } = require('../support/figure-files');
const { installPageGuards } = require('../support/page-contract');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* The new data files, in load order, with the table each declares. */
const DATA_FILES = [
  { file:'data/figure_kinds.js', table:'figureKinds' },
  { file:'data/figure_poses.js', table:'figurePoses' },
  { file:'data/item_variation.js', table:'itemVariation' },
  { file:'data/item_finish.js', table:'itemFinish' },
  { file:'data/item_carry.js', table:'itemCarry' }
];
/* Painter files that register shapes; they also paint the bust, so they
   always load eagerly. */
const PAINTER_FILES = ['js/portrait_body_kinds.js', 'js/portrait_armour.js',
  'js/portrait_cloaks.js', 'js/portrait_finish.js'];
/* Figure-only files: they may move behind a lazy load, so a script tag is
   optional, but a present one keeps this order. */
const FIGURE_FILES = ['js/portrait_anatomy.js', 'js/portrait_poses.js',
  'js/portrait_figure.js', 'js/portrait_carry.js'];
/* Files whose painters register into the figure registries; the cases that
   need empty registries serve them empty, as before any painter exists. */
const REGISTERING_FILES = PAINTER_FILES.concat(['js/portrait_carry.js']);

/* Labelled code regions: '/* ===== Figures and garments: <label>' and
   '/* ===== end <label> ===== *\/'. */
const REGIONS = [
  ['js/portrait.js', 'pose selection'],
  ['js/portrait.js', 'item card variation'],
  ['js/portrait.js', 'paper doll loading'],
  ['js/portrait.js', 'shared setup'],
  ['js/portrait_anatomy.js', 'body and legs'],
  ['js/portrait_anatomy.js', 'arms and hands'],
  ['js/portrait_anatomy.js', 'children and infants'],
  ['js/portrait_figure.js', 'figure layer pipeline'],
  ['js/portrait_figure.js', 'form shading'],
  ['js/portrait_figure.js', 'carried items'],
  ['js/portrait_poses.js', 'pose rules'],
  ['js/portrait_body_kinds.js', 'cloth body kind painters'],
  ['js/portrait_armour.js', 'armour painters'],
  ['js/portrait_cloaks.js', 'cloak and glove painters'],
  ['js/portrait_finish.js', 'per-copy variation'],
  ['js/portrait_finish.js', 'quality, rarity and wealth finish'],
  ['js/portrait_carry.js', 'carried item painters'],
  ['js/items.js', 'cloak and gloves slots'],
  ['js/save.js', 'cloak and gloves restore'],
  ['js/ui_panels.js', 'infant note'],
  ['js/ui_panels.js', 'equipment grid'],
  ['js/mods.js', 'figure kind validator'],
  ['js/mods.js', 'pose validator'],
  ['js/mods.js', 'cloak and gloves slot validator'],
  ['js/mods.js', 'item variation validator'],
  ['js/mods.js', 'item finish validator'],
  ['js/mods.js', 'item carry validator']
];
/* Labelled data blocks: [file, table, opening label, closing label]. */
const DATA_BLOCKS = [
  ['data/figure_kinds.js', 'figureKinds', 'Cloth body kinds', 'end cloth body kinds'],
  ['data/figure_kinds.js', 'figureKinds', 'Armour kinds', 'end armour kinds'],
  ['data/figure_kinds.js', 'figureKinds', 'Cloak and glove kinds', 'end cloak and glove kinds'],
  ['data/figure_poses.js', 'figurePoses', 'Base pose', 'end base pose'],
  ['data/figure_poses.js', 'figurePoses', 'Selected poses', 'end selected poses'],
  ['data/item_variation.js', 'itemVariation', 'Per-copy variation tables', 'end per-copy variation tables'],
  ['data/item_finish.js', 'itemFinish', 'Quality, rarity and wealth finish', 'end quality, rarity and wealth finish'],
  ['data/item_carry.js', 'itemCarry', 'Carried items', 'end carried items'],
  ['data/items_west.js', 'items_west', 'Figures and garments: West worn garments', 'end west worn garments'],
  ['data/items_east.js', 'items_east', 'Figures and garments: East worn garments', 'end east worn garments'],
  ['data/items_south.js', 'items_south', 'Figures and garments: South worn garments', 'end south worn garments'],
  ['data/item_art_west.js', 'item_art_west', 'Figures and garments: West garment art', 'end west garment art'],
  ['data/item_art_east.js', 'item_art_east', 'Figures and garments: East garment art', 'end east garment art'],
  ['data/item_art_south.js', 'item_art_south', 'Figures and garments: South garment art', 'end south garment art']
];

/* The starting declared kinds, with their layers. Owning painter cards may
   add kinds and change non-id fields; these ids stay declared. */
const DECLARED_KINDS = [
  ['undertunic', 'under'], ['longTunic', 'body'], ['robe', 'body'], ['robeOfHonour', 'body'],
  ['coat', 'body'], ['ridingCoat', 'body'], ['wrapCoat', 'body'], ['surcoat', 'over'],
  ['burnous', 'over'], ['dalmatic', 'body'], ['paddedJack', 'body'], ['gown', 'body'],
  ['mail', 'over'], ['scale', 'over'], ['lamellar', 'over'], ['brigandine', 'over'],
  ['plate', 'over'], ['mailChausses', 'feet'], ['sabatons', 'feet'],
  ['pinnedCloak', 'cloak'], ['tablionCloak', 'cloak'], ['semicircularCloak', 'cloak'],
  ['furMantle', 'cloak'], ['hoodedCloak', 'cloak'], ['cape', 'cloak'],
  ['gloves', 'gloves'], ['hawkingGlove', 'gloves'], ['mittens', 'gloves'],
  ['mailMittens', 'gloves'], ['gauntlets', 'gloves']
];
const FIGURE_LAYERS = ['back', 'legs', 'feet', 'under', 'body', 'waist', 'over',
  'cloakFront', 'sleeves', 'hands', 'carried', 'neck', 'insets'];
const SLOT_IDS = ['head', 'neck', 'cloak', 'body', 'waist', 'gloves', 'feet',
  'leftHand', 'rightHand', 'ring'];

async function serveEmpty(page, files) {
  for (const file of files) {
    await page.route('**/' + file, function (route) {
      return route.fulfill({ contentType:'application/javascript', body:'' });
    });
  }
}

/* Shared page helpers, installed as window.__fig. Every probe record is
   test-only and removed again by cleanup(). */
function installHelpers() {
  const added = { items:[], wardrobes:[] };
  const hash = function (target) {
    const data = target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  };
  const inked = function (target) {
    const data = target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
    return count;
  };
  const canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
  const preview = function (year, era) {
    const start = { id:'867' };
    if (era) start.era = era;
    return { start:start, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, sex, age, year, extra) {
    return Object.assign({ id:id, name:'Figure ' + id, sex:sex, born:year - age,
      culture:'figure_probe_culture', religion:'catholic', dyn:'of Figure', health:8, traits:[],
      station:0, role:'none' }, extra || {});
  };
  const opts = function (extra) {
    return Object.assign({ tier:0, profession:'none', loadout:{} }, extra || {});
  };
  const figure = function (c, state, extra) {
    FB.clearPortraitCache();
    const out = canvas(192, 360);
    FB.paintPaperDoll(out, c, state, opts(extra));
    return hash(out);
  };
  const bust = function (c, state, extra) {
    FB.clearPortraitCache();
    const out = canvas(96, 108);
    FB.paintPortrait(out, c, state.date.year, Object.assign({ state:state }, opts(extra)));
    return hash(out);
  };
  const itemCard = function (state, snapshot) {
    const out = canvas(64, 64);
    FB.paintItem(out, state, snapshot);
    return hash(out);
  };
  const snapshot = function () {
    return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  /* The shipped catalogue with every dresses entry and item art profile set
     aside, so the era costume dresses every probe and every item paints
     its own art. */
  const withoutDresses = function (fn) {
    const saved = FBDATA.wardrobes, profiles = FBDATA.itemArtProfiles, copy = {};
    Object.keys(saved).forEach(function (id) {
      const wardrobe = saved[id];
      if (wardrobe && wardrobe.dresses) {
        copy[id] = Object.assign({}, wardrobe);
        delete copy[id].dresses;
      } else copy[id] = wardrobe;
    });
    FBDATA.wardrobes = copy;
    FBDATA.itemArtProfiles = {};
    try { return fn(); } finally {
      FBDATA.wardrobes = saved;
      FBDATA.itemArtProfiles = profiles;
    }
  };
  const addCulture = function () {
    FBDATA.cultures.figure_probe_culture = { name:'Figure Probe', tradition:'other', dyn:'of_place',
      appearance:{ tone:1.2, fair:.3, red:.1 }, male:['Probe'], female:['Probe'] };
    FB.invalidateCultureData();
  };
  const item = function (id, slot, art, extra) {
    FBDATA.items[id] = Object.assign({ name:'Figure Probe ' + id, icon:'✦', rarity:'common', value:1,
      unique:false, eventOnly:true, slot:slot, ageMin:0, art:art }, extra || {});
    added.items.push(id);
    return id;
  };
  const wardrobe = function (id, record) {
    FBDATA.wardrobes[id] = record;
    added.wardrobes.push(id);
    return id;
  };
  const cleanup = function () {
    added.items.forEach(function (id) { delete FBDATA.items[id]; });
    added.wardrobes.forEach(function (id) { delete FBDATA.wardrobes[id]; });
    added.items.length = 0; added.wardrobes.length = 0;
    if (FBDATA.cultures.figure_probe_culture) {
      delete FBDATA.cultures.figure_probe_culture;
      FB.invalidateCultureData();
    }
    FB.clearPortraitCache();
  };
  window.__fig = { hash:hash, inked:inked, canvas:canvas, preview:preview, person:person, opts:opts,
    figure:figure, bust:bust, itemCard:itemCard, snapshot:snapshot, withoutDresses:withoutDresses,
    addCulture:addCulture, item:item, wardrobe:wardrobe, cleanup:cleanup };
}

test('every new figure file loads in order, joins its table and keeps its labelled regions',
  async function ({ page }, testInfo) {
    const html = source('index.html');
    const order = [];
    html.replace(/<script src="([^"?]+)"[^>]*><\/script>/g, function (match, src) {
      order.push(src);
      return match;
    });
    function at(file) {
      const first = order.indexOf(file);
      expect(first, file + ' has a script tag').toBeGreaterThanOrEqual(0);
      expect(order.lastIndexOf(file), file + ' loads once').toBe(first);
      return first;
    }
    const firstEngine = at('js/data_check.js');
    DATA_FILES.forEach(function (row, i) {
      expect(at(row.file)).toBeGreaterThan(i ? at(DATA_FILES[i - 1].file) : at('data/item_art_south.js'));
      expect(at(row.file)).toBeLessThan(firstEngine);
    });
    const itemsEngine = at('js/items.js');
    PAINTER_FILES.forEach(function (file, i) {
      expect(at(file)).toBeGreaterThan(i ? at(PAINTER_FILES[i - 1]) : at('js/portrait_item_art.js'));
      expect(at(file)).toBeLessThan(itemsEngine);
    });
    let previous = at(PAINTER_FILES[PAINTER_FILES.length - 1]);
    const tagged = FIGURE_FILES.filter(function (file) { return order.indexOf(file) >= 0; });
    tagged.forEach(function (file) {
      expect(at(file), file + ' keeps the figure file order').toBeGreaterThan(previous);
      expect(at(file)).toBeLessThan(itemsEngine);
      previous = at(file);
    });

    REGIONS.forEach(function (row) {
      const text = source(row[0]);
      const open = '/* ===== Figures and garments: ' + row[1];
      const close = '/* ===== end ' + row[1] + ' ===== */';
      expect(text.split(open).length, row[0] + ' region ' + row[1]).toBe(2);
      expect(text.split(close).length, row[0] + ' region end ' + row[1]).toBe(2);
      expect(text.indexOf(close)).toBeGreaterThan(text.indexOf(open));
    });
    DATA_BLOCKS.forEach(function (row) {
      const text = source(row[0]);
      const declared = text.indexOf('FBDATA.' + row[1] + ' = {');
      const tableEnd = text.indexOf('\n};', declared);
      const open = text.indexOf('/* ----- ' + row[2] + ' ----- */');
      const close = text.indexOf('/* ----- ' + row[3] + ' ----- */');
      expect(text.split('FBDATA.' + row[1] + ' = {').length, row[0] + ' declares ' + row[1]).toBe(2);
      expect(text.split('/* ----- ' + row[2] + ' ----- */').length, row[0] + ' block ' + row[2]).toBe(2);
      expect(open, row[0] + ' block inside its table').toBeGreaterThan(declared);
      expect(close).toBeGreaterThan(open);
      expect(close).toBeLessThan(tableEnd);
    });

    await openTitle(page, testInfo);
    await loadFigureFiles(page);
    /* the loader appends the four figure files itself, in their order */
    expect(await page.evaluate(function () {
      return Array.prototype.map.call(document.querySelectorAll('script[data-deferred-figure]'), function (node) {
        return 'js/' + node.getAttribute('data-deferred-figure') + '.js';
      });
    })).toEqual(FIGURE_FILES);
    const loaded = await page.evaluate(function (input) {
      function plain(value) {
        return !!value && Object.prototype.toString.call(value) === '[object Object]';
      }
      const scripts = Array.prototype.map.call(document.querySelectorAll('script[src]'), function (node) {
        return node.getAttribute('src').split('?')[0];
      });
      /* Each data file run detached on an empty catalogue declares its
         table and writes no other root. */
      const detached = input.files.map(function (row) {
        const data = {};
        new Function('window', 'FBDATA', row.text)({ FBDATA:data }, data);
        return Object.keys(data).join(',') === row.table && plain(data[row.table]);
      });
      const anatomy = FB.portraitAnatomy || {};
      return {
        tables:input.files.map(function (row) { return plain(FBDATA[row.table]); }),
        detached:detached,
        scripts:input.scripts.map(function (file) { return scripts.indexOf(file) >= 0; }),
        engine:[!!FB.portraitFigure, !!FB.portraitAnatomy, !!FB.figurePose, !!FB.figureKinds,
          !!FB.portraitShapes.figure, typeof FB.portraitShapes.preview === 'function'],
        figureTables:FB.portraitShapes.figure.tables.slice(),
        shapeTables:FB.portraitShapes.tables.slice(),
        kindLayers:FB.figureKinds.layers.slice(),
        slots:FB.figureKinds.slots.slice(),
        layers:FB.portraitFigure.layers.slice(),
        anatomy:['bodyFrame', 'defaultPose', 'poseTarget', 'legPath', 'shoePath', 'gownPath',
          'hemLine', 'armPoints', 'sleevePath', 'handPath'].every(function (name) {
          return typeof anatomy[name] === 'function';
        })
      };
    }, { files:DATA_FILES.map(function (row) {
      return { table:row.table, text:source(row.file) };
    }), scripts:PAINTER_FILES.concat(tagged) });
    expect(loaded).toEqual({
      tables:DATA_FILES.map(function () { return true; }),
      detached:DATA_FILES.map(function () { return true; }),
      scripts:PAINTER_FILES.concat(tagged).map(function () { return true; }),
      engine:[true, true, true, true, true, true],
      figureTables:['bodyKind', 'cloak', 'gloves', 'carry', 'motif'],
      shapeTables:['hair', 'beard', 'garment', 'headwear', 'itemArt'],
      kindLayers:['under', 'body', 'over', 'cloak', 'gloves', 'feet'],
      slots:SLOT_IDS,
      layers:FIGURE_LAYERS,
      anatomy:true
    });
  });

test('declared kinds validate, the figure registries start empty and every validator refuses bad records',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openTitle(page, testInfo);
    await loadFigureFiles(page);
    const result = await page.evaluate(function (input) {
      const shapes = FB.portraitShapes.figure, kinds = FB.figureKinds;
      const before = JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
      const out = {};
      out.faults = kinds.faults(FBDATA);
      out.wardrobes = FB.validateWardrobeData();
      out.undeclared = input.kinds.filter(function (row) {
        const record = kinds.get(row[0]);
        const label = kinds.label(row[0]);
        return !record || record.layer !== row[1] || !kinds.fallback(row[0]) ||
          kinds.ids(row[1]).indexOf(row[0]) < 0 || kinds.slots.indexOf(record.slot) < 0 ||
          typeof label !== 'string' || !label || (typeof record.name === 'string' && label !== record.name);
      }).map(function (row) { return row[0]; });
      out.registries = shapes.tables.map(function (table) { return shapes.ids(table).length; });
      out.painters = shapes.tables.map(function (table) { return shapes.painters(table); });

      /* Kit hooks: empty defaults, the figure's own form shading. */
      const kit = FB.portraitShapes.kit;
      const shade = shapes.hook('formShade');
      const probe = function () { return { paint:function () {} }; };
      out.hooks = {
        defaults:[shapes.hook('variation')({}), shapes.hook('finish')({}), kit.variation({}), kit.finish({})],
        shading:typeof shade === 'function' && shapes.setHook('formShade', null) === shade &&
          shapes.hook('formShade') !== shade,
        replaced:shapes.setHook('variation', probe) !== probe && shapes.hook('variation') === probe &&
          kit.variation({}) !== null && shapes.setHook('variation', null) === probe &&
          kit.variation({}) === null
      };
      shapes.setHook('formShade', shade);
      out.hooks.restored = shapes.hook('formShade') === shade;
      out.hookErrors = [['glow', probe], ['finish', 5]].map(function (row) {
        try { shapes.setHook(row[0], row[1]); return ''; } catch (error) { return error.message; }
      });

      /* The default pose record names each arm's wrist target and hand;
         the elbow follows from them. */
      const today = FBDATA.figurePoses.today;
      const points = ['shoulder', 'neckBase', 'chest', 'bust', 'waist', 'hip', 'knee', 'ankle', 'sole'];
      const forms = ['relaxed', 'fist', 'open', 'clasped', 'onBelt', 'onHilt', 'holding'];
      out.pose = {
        isDefault:!!today && today.default === true && FB.portraitAnatomy.defaultPose() === today,
        selector:typeof FB.figurePose.select === 'function',
        arms:['right', 'left'].every(function (side) {
          const arm = today.arms[side], target = arm.wrist;
          return !!target && points.indexOf(target.at) >= 0 && isFinite(target.x) && isFinite(target.y) &&
            arm.elbow === undefined && arm.shoulder === undefined && forms.indexOf(arm.hand) >= 0;
        })
      };

      /* The pure kind validator. */
      const valid = { layer:'body', slot:'body', name:'Probe', fallback:'robe',
        silhouette:{ length:'floor', sleeves:'long', opening:'slit', closure:'none' } };
      function kind(change) { return Object.assign({}, valid, change); }
      function faults(table) { return kinds.faults({ figureKinds:table }); }
      out.kindFaults = [
        faults({ '9bad':valid }),
        faults({ probeKind:kind({ layer:'hat' }) }),
        faults({ probeKind:kind({ slot:'belt' }) }),
        faults({ probeKind:kind({ name:'' }) }),
        faults({ probeKind:kind({ silhouette:{ length:'floor', sleeves:'long', opening:'slit' } }) }),
        faults({ probeKind:kind({ silhouette:Object.assign({ colour:'red' }, valid.silhouette) }) }),
        faults({ probeKind:kind({ paint:'robe' }) }),
        faults({ probeKind:kind({ fallback:'mail' }) }),
        faults({ probeKind:kind({ layer:'cloak', slot:'cloak' }) }),
        faults({ probeKind:kind({ layer:'feet', slot:'feet' }) }),
        faults({ tunic:valid }),
        faults({ probeKind:'robe' }),
        faults([]),
        faults({ probeKind:kind({ layer:'over', fallback:'mail' }),
          probeName:kind({ name:{ default:'Probe' } }),
          probeFeet:kind({ layer:'feet', slot:'feet', fallback:'mail_boots' }),
          probeGloves:kind({ layer:'gloves', slot:'gloves', fallback:'none' }) })
      ];

      /* The registry refuses what it cannot paint. */
      const paint = function () {};
      function refused(table, id, entry) {
        try { shapes.register(table, id, entry); return ''; }
        catch (error) { return error.message.split(' ').slice(3).join(' '); }
      }
      out.refused = [
        refused('cape', 'probeCloak', { back:paint }),
        refused('bodyKind', '9probe', { figure:paint }),
        refused('bodyKind', 'undeclaredProbe', { figure:paint }),
        refused('bodyKind', 'pinnedCloak', { figure:paint }),
        refused('cloak', 'longTunic', { back:paint }),
        refused('bodyKind', 'longTunic', null),
        refused('gloves', 'gloves', {}),
        refused('gloves', 'gloves', { hands:paint, paint:paint }),
        refused('gloves', 'gloves', { hands:'paint' }),
        refused('carry', 'probeArtKind', { paint:paint }),
        refused('motif', 'probeMotif', { paint:paint, label:'Probe motif' })
      ];
      const label = function () { return FB.T('Probe motif'); };
      out.registered = [
        refused('gloves', 'gloves', { hands:paint }),
        refused('motif', 'probeMotif', { paint:paint, label:label }),
        refused('gloves', 'gloves', { hands:paint }),
        shapes.label('gloves', 'gloves') === kinds.label('gloves'),
        shapes.label('motif', 'probeMotif'),
        shapes.unregister('gloves', 'gloves'),
        shapes.unregister('gloves', 'gloves'),
        shapes.unregister('motif', 'probeMotif')
      ];
      out.emptyAgain = shapes.tables.map(function (table) { return shapes.ids(table).length; });
      out.pure = before === JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' +
        FB.getUidCounter();
      return out;
    }, { kinds:DECLARED_KINDS });

    expect(result.faults).toEqual([]);
    expect(result.wardrobes).toEqual([]);
    expect(result.undeclared).toEqual([]);
    expect(result.registries).toEqual([0, 0, 0, 0, 0]);
    expect(result.painters).toEqual([['figure', 'sleeves', 'shoulders'], ['back', 'front', 'shoulders'],
      ['hands'], ['paint'], ['paint']]);
    expect(result.hooks).toEqual({ defaults:[null, null, null, null], shading:true, replaced:true,
      restored:true });
    expect(result.hookErrors).toEqual(['Unknown kit hook glow', 'Kit hook finish needs a function.']);
    expect(result.pose).toEqual({ isDefault:true, selector:true, arms:true });
    expect(result.kindFaults).toEqual([
      ['figureKinds.9bad needs a letter followed by letters, digits or underscores.'],
      ['figureKinds.probeKind.layer must be one of under, body, over, cloak, gloves, feet.'],
      ['figureKinds.probeKind.slot must be one of head, neck, cloak, body, waist, gloves, feet, leftHand, rightHand, ring.'],
      ['figureKinds.probeKind.name needs display text.'],
      ['figureKinds.probeKind.silhouette.closure must be one of none, laced, buttons, belt, pin, tie, buckles, clasp.'],
      ['figureKinds.probeKind.silhouette.colour is not a silhouette field.'],
      ['figureKinds.probeKind.paint is not a figure kind field.'],
      ['figureKinds.probeKind.fallback is not a fallback the body layer can draw.'],
      ['figureKinds.probeKind.fallback is not a fallback the cloak layer can draw.'],
      ['figureKinds.probeKind.fallback is not a fallback the feet layer can draw.'],
      ['figureKinds.tunic.fallback must be tunic, the built-in garment of the same id.'],
      ['figureKinds.probeKind must be an object.'],
      ['figureKinds must be an object keyed by id.'],
      []
    ]);
    expect(result.refused).toEqual([
      'names an unknown figure table.',
      'needs a letter followed by letters, digits or underscores.',
      'is not a declared kind of this table.',
      'is not a declared kind of this table.',
      'is not a declared kind of this table.',
      'needs an entry object.',
      'needs a painter function: hands.',
      'may set only hands painter functions and label.',
      'may set only hands painter functions and label.',
      'needs a label function returning routed display text.',
      'needs a label function returning routed display text.'
    ]);
    expect(result.registered).toEqual(['', '', 'is already registered.', true, 'Probe motif',
      true, false, true]);
    expect(result.emptyAgain).toEqual([0, 0, 0, 0, 0]);
    expect(result.pure).toBe(true);
  });

test('a wardrobe and items naming declared kinds validate and paint their fallbacks',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const F = window.__fig, out = {};
      const state = F.preview(867, null), era = FB.campaignEra(state);
      const before = F.snapshot();
      const savedCostume = FBDATA.eras[era].costume;
      const faithId = Object.keys(FBDATA.religions).filter(function (id) {
        const def = FBDATA.religions[id];
        return def && def.properties && typeof def.properties === 'object' && !Array.isArray(def.properties);
      })[0];
      const savedProperties = FBDATA.religions[faithId].properties;
      F.addCulture();
      F.wardrobe('figure_probe_kinds', {
        garments:[{ garment:'longTunic', color:[96, 70, 48] }],
        under:[{ kind:'undertunic' }],
        over:[{ kind:'surcoat', color:[40, 60, 90] }],
        cloak:[{ kind:'pinnedCloak' }]
      });
      F.wardrobe('figure_probe_robe', { garments:[{ garment:'robe', color:[96, 70, 48] }] });
      F.wardrobe('figure_probe_tunic', { garments:[{ garment:'tunic', color:[96, 70, 48] }] });
      const cloth = { cloths:['#5a4a3a'], threads:['#c5a454'] };
      const metal = { metals:['#8f9696', '#a9b0b0'], leathers:['#4a3021'] };
      F.item('figure_probe_padded', 'body', Object.assign({ kind:'paddedJack' }, cloth));
      F.item('figure_probe_jack', 'body', Object.assign({ kind:'jack' }, cloth));
      F.item('figure_probe_plain', 'body', Object.assign({ kind:'figureProbeUnknownArt' }, cloth));
      F.item('figure_probe_cloak', 'body', Object.assign({ kind:'pinnedCloak' }, cloth));
      F.item('figure_probe_scale', 'body', Object.assign({ kind:'scale' }, metal));
      F.item('figure_probe_lamellar', 'body', Object.assign({ kind:'lamellar' }, metal));
      F.item('figure_probe_metal', 'body', Object.assign({ kind:'figureProbeUnknownArt' }, metal));
      F.item('figure_probe_chausses', 'feet', Object.assign({ kind:'mailChausses' }, metal));
      F.item('figure_probe_mail_boots', 'feet', Object.assign({ kind:'mail_boots' }, metal));
      F.item('figure_probe_boots', 'feet', Object.assign({ kind:'figureProbeUnknownArt' }, metal));
      function worn(slot, defId) {
        const loadout = {};
        loadout[slot] = { defId:defId, visualSeed:7, quality:'plain' };
        return { loadout:loadout };
      }
      try {
        F.withoutDresses(function () {
          const man = F.person('figure-probe-man', 'm', 30, 867, { era:era });
          const woman = F.person('figure-probe-woman', 'f', 26, 867, { era:era });
          FBDATA.eras[era].costume = 'figure_probe_kinds';
          const look = FB.characterLook(man, 867, state, F.opts());
          out.look = {
            kind:look.cloth.kind, figureKind:look.cloth.figureKind,
            layers:Object.keys(look.layers || {}).map(function (layer) {
              return layer + ':' + look.layers[layer].kind;
            }),
            overColor:look.layers.over.raw.join(','),
            underColor:look.layers.under.raw.join(',') === look.cloth.raw.join(','),
            cloakColor:look.layers.cloak.raw.join(',') === look.cloth.raw.join(',')
          };
          const dressed = [F.figure(man, state), F.bust(man, state), F.figure(woman, state),
            F.bust(woman, state), FB.characterVisualKey(state, man, F.opts({ year:867 }))];
          FBDATA.eras[era].costume = 'figure_probe_robe';
          const plain = [F.figure(man, state), F.bust(man, state), F.figure(woman, state),
            F.bust(woman, state), FB.characterVisualKey(state, man, F.opts({ year:867 }))];
          out.wardrobe = {
            figure:dressed[0] === plain[0], bust:dressed[1] === plain[1],
            womanFigure:dressed[2] === plain[2], womanBust:dressed[3] === plain[3],
            keyDiffers:dressed[4] !== plain[4]
          };

          /* Worn items of declared kinds paint their fallbacks. */
          FBDATA.eras[era].costume = 'figure_probe_tunic';
          function look2(slot, defId, frame) {
            return frame === 'bust' ? F.bust(man, state, worn(slot, defId)) : F.figure(man, state, worn(slot, defId));
          }
          out.items = {
            bodyKind:look2('body', 'figure_probe_padded') === look2('body', 'figure_probe_jack'),
            bodyKindSwaps:look2('body', 'figure_probe_padded') !== look2('body', 'figure_probe_plain'),
            bodyKindBust:look2('body', 'figure_probe_padded', 'bust') === look2('body', 'figure_probe_plain', 'bust'),
            overKind:look2('body', 'figure_probe_scale') === look2('body', 'figure_probe_lamellar'),
            overKindSwaps:look2('body', 'figure_probe_scale') !== look2('body', 'figure_probe_metal'),
            overKindBust:look2('body', 'figure_probe_scale', 'bust') === look2('body', 'figure_probe_metal', 'bust'),
            feetKind:look2('feet', 'figure_probe_chausses') === look2('feet', 'figure_probe_mail_boots'),
            feetKindSwaps:look2('feet', 'figure_probe_chausses') !== look2('feet', 'figure_probe_boots'),
            cloakKind:look2('body', 'figure_probe_cloak') === look2('body', 'figure_probe_plain')
          };
        });
        const card = function (defId) { return F.itemCard(state, { defId:defId, visualSeed:7, quality:'plain' }); };
        out.cards = {
          generic:card('figure_probe_padded') === card('figure_probe_plain') &&
            card('figure_probe_cloak') === card('figure_probe_plain'),
          faults:['figure_probe_padded', 'figure_probe_cloak', 'figure_probe_scale', 'figure_probe_chausses']
            .map(function (id) { return FB.itemPresentationFault(FBDATA.items[id]); })
        };

        /* Wardrobe validation: layer lists, body kinds as garments and as
           faith garment swaps. */
        out.accepted = FB.validateWardrobeData();
        FBDATA.religions[faithId].properties = Object.assign({}, savedProperties, {
          attire:Object.assign({}, savedProperties.attire || {}, { garments:{ tunic:'robeOfHonour' } })
        });
        out.faithAccepted = FB.validateWardrobeData();
        FBDATA.religions[faithId].properties = Object.assign({}, savedProperties, {
          attire:Object.assign({}, savedProperties.attire || {}, { garments:{ tunic:'pinnedCloak' } })
        });
        out.faithRefused = FB.validateWardrobeData().indexOf('Faith ' + faithId + ' has invalid attire.') >= 0;
        FBDATA.religions[faithId].properties = savedProperties;
        F.wardrobe('figure_probe_bad', {
          garments:[{ garment:'surcoat', color:[1, 2, 3] }],
          under:[{ kind:'pinnedCloak' }],
          over:[{ kind:'notDeclaredProbe' }],
          cloak:[{ kind:'pinnedCloak', color:'red' }]
        });
        out.refused = FB.validateWardrobeData();
      } finally {
        FBDATA.eras[era].costume = savedCostume;
        FBDATA.religions[faithId].properties = savedProperties;
        F.cleanup();
      }
      out.pure = F.snapshot() === before;
      return out;
    });

    expect(result.look).toEqual({ kind:'robe', figureKind:'longTunic',
      layers:['under:undertunic', 'over:surcoat', 'cloak:pinnedCloak'], overColor:'40,60,90',
      underColor:true, cloakColor:true });
    expect(result.wardrobe).toEqual({ figure:true, bust:true, womanFigure:true, womanBust:true,
      keyDiffers:true });
    expect(result.items).toEqual({ bodyKind:true, bodyKindSwaps:true, bodyKindBust:true, overKind:true,
      overKindSwaps:true, overKindBust:true, feetKind:true, feetKindSwaps:true, cloakKind:true });
    expect(result.cards).toEqual({ generic:true, faults:[null, null, null, null] });
    expect(result.accepted).toEqual([]);
    expect(result.faithAccepted).toEqual([]);
    expect(result.faithRefused).toBe(true);
    expect(result.refused.slice().sort()).toEqual([
      'Wardrobe figure_probe_bad has an invalid rule.',
      'Wardrobe figure_probe_bad names unknown garment surcoat.',
      'Wardrobe figure_probe_bad names unknown over kind notDeclaredProbe.',
      'Wardrobe figure_probe_bad names unknown under kind pinnedCloak.'
    ]);
    expect(result.pure).toBe(true);
  });

test('test-only body kind, cloak, gloves, carry and motif painters and kit hooks are consulted with the part',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const F = window.__fig, shapes = FB.portraitShapes.figure, out = {};
      const state = F.preview(867, null), era = FB.campaignEra(state);
      const before = F.snapshot();
      const savedCostume = FBDATA.eras[era].costume;
      const calls = [], parts = {};
      function summary(part) {
        const frame = part.frame || {};
        return {
          keys:Object.keys(part).sort(),
          frame:Object.keys(frame).filter(function (key) { return frame[key]; }).sort(),
          side:frame.right ? Object.keys(frame.right).sort() : [],
          slope:!!frame.right && typeof frame.right.shoulder.slope === 'number',
          /* no rule row matches this figure, so it takes the fallback record */
          pose:part.pose === null ? null : part.pose === FBDATA.figurePoses[FB.figurePose.fallback],
          body:!!part.body, face:!!part.face,
          cloth:part.cloth ? Object.keys(part.cloth).sort() : [],
          rgb:!!part.cloth && Array.isArray(part.cloth.base) && part.cloth.base.length === 3,
          item:part.item ? Object.keys(part.item).sort() : null,
          kit:!!part.kit && ['formShade', 'variation', 'finish'].every(function (name) {
            return typeof part.kit[name] === 'function';
          })
        };
      }
      function painter(table, name) {
        return function (ctx, part) {
          const key = [table, name, part.layer, part.view, part.kind, part.side || 0].join(':');
          calls.push(key);
          if (!parts[table + ':' + part.view]) parts[table + ':' + part.view] = summary(part);
          if (part.frame && part.frame.chest) {
            ctx.fillStyle = '#ff00ff';
            ctx.fillRect(part.frame.chest.x - 6, part.frame.chest.y - 6, 12, 12);
          }
        };
      }
      F.addCulture();
      F.wardrobe('figure_probe_kinds', {
        garments:[{ garment:'longTunic', color:[96, 70, 48] }],
        under:[{ kind:'undertunic' }], over:[{ kind:'surcoat' }], cloak:[{ kind:'pinnedCloak' }]
      });
      F.item('figure_probe_long', 'body', { kind:'longTunic', cloths:['#5a4a3a'] });
      F.item('figure_probe_chausses', 'feet', { kind:'mailChausses', metals:['#8f9696'] });
      F.item('figure_probe_held', 'hand', { kind:'figureProbeHeld', metals:['#8f9696'] });
      F.item('figure_probe_held_left', 'hand', { kind:'figureProbeHeldLeft', woods:['#68482b'] });
      F.item('figure_probe_bow', 'hand', { kind:'figureProbeBow', woods:['#68482b'] }, { grip:2 });
      const label = function () { return FB.T('Probe painter'); };
      const hooks = {};
      ['formShade', 'variation', 'finish'].forEach(function (name) { hooks[name] = shapes.hook(name); });
      const man = F.person('figure-probe-man', 'm', 30, 867, { era:era });
      const dressedOpts = { loadout:{
        feet:{ defId:'figure_probe_chausses', visualSeed:3, quality:'plain' },
        rightHand:{ defId:'figure_probe_held', visualSeed:4, quality:'plain' },
        leftHand:{ defId:'figure_probe_held_left', visualSeed:5, quality:'plain' } } };
      const motifOpts = { loadout:{ body:{ defId:'figure_probe_long', visualSeed:6, quality:'plain',
        motif:'figureProbeMotif' } } };
      const bowOpts = { loadout:{ rightHand:{ defId:'figure_probe_bow', visualSeed:8, quality:'plain' },
        leftHand:{ defId:'figure_probe_bow', visualSeed:8, quality:'plain' } } };
      try {
        F.withoutDresses(function () {
          FBDATA.eras[era].costume = 'figure_probe_kinds';
          const baseline = [F.figure(man, state, dressedOpts), F.bust(man, state, dressedOpts)];
          shapes.register('bodyKind', 'undertunic', { figure:painter('bodyKind', 'figure') });
          shapes.register('bodyKind', 'longTunic', { figure:painter('bodyKind', 'figure'),
            sleeves:painter('bodyKind', 'sleeves'), shoulders:painter('bodyKind', 'shoulders') });
          shapes.register('bodyKind', 'surcoat', { figure:painter('bodyKind', 'figure'),
            shoulders:painter('bodyKind', 'shoulders') });
          shapes.register('bodyKind', 'mailChausses', { figure:painter('bodyKind', 'figure') });
          shapes.register('cloak', 'pinnedCloak', { back:painter('cloak', 'back'),
            front:painter('cloak', 'front'), shoulders:painter('cloak', 'shoulders') });
          shapes.register('gloves', 'gloves', { hands:painter('gloves', 'hands') });
          ['figureProbeHeld', 'figureProbeHeldLeft', 'figureProbeBow'].forEach(function (kind) {
            shapes.register('carry', kind, { paint:painter('carry', 'paint'), label:label });
          });
          shapes.register('motif', 'figureProbeMotif', { paint:painter('motif', 'paint'), label:label });
          shapes.setHook('formShade', function (ctx, part, trace) {
            calls.push('hook:formShade:' + part.layer + ':' + (typeof trace === 'function'));
          });
          ['variation', 'finish'].forEach(function (name) {
            shapes.setHook(name, function (part) {
              calls.push('hook:' + name + ':' + part.layer);
              return { paint:function (ctx, decorated) { calls.push('decoration:' + name + ':' + decorated.layer); } };
            });
          });

          const painted = F.figure(man, state, dressedOpts);
          out.figureCalls = calls.splice(0);
          const paintedBust = F.bust(man, state, dressedOpts);
          out.bustCalls = calls.splice(0);
          F.figure(man, state, motifOpts);
          F.bust(man, state, motifOpts);
          out.motifCalls = calls.splice(0);
          F.figure(man, state, bowOpts);
          out.bowCalls = calls.splice(0).filter(function (call) { return call.indexOf('carry:') === 0; });
          FB.portraitShapes.preview(F.canvas(192, 360), { layer:'hands', kind:'gloves' });
          out.glovesCalls = calls.splice(0);
          out.changed = [painted !== baseline[0], paintedBust !== baseline[1]];

          ['bodyKind', 'cloak', 'gloves', 'carry', 'motif'].forEach(function (table) {
            shapes.ids(table).forEach(function (id) { shapes.unregister(table, id); });
          });
          Object.keys(hooks).forEach(function (name) { shapes.setHook(name, hooks[name]); });
          out.restored = [F.figure(man, state, dressedOpts) === baseline[0],
            F.bust(man, state, dressedOpts) === baseline[1]];
        });
      } finally {
        FBDATA.eras[era].costume = savedCostume;
        ['bodyKind', 'cloak', 'gloves', 'carry', 'motif'].forEach(function (table) {
          shapes.ids(table).forEach(function (id) { shapes.unregister(table, id); });
        });
        Object.keys(hooks).forEach(function (name) { shapes.setHook(name, hooks[name]); });
        F.cleanup();
      }
      out.parts = parts;
      out.pure = F.snapshot() === before;
      return out;
    });

    [
      'cloak:back:back:figure:pinnedCloak:0',
      'bodyKind:figure:feet:figure:mailChausses:0',
      'bodyKind:figure:under:figure:undertunic:0',
      'bodyKind:figure:body:figure:longTunic:0',
      'bodyKind:figure:over:figure:surcoat:0',
      'cloak:front:cloakFront:figure:pinnedCloak:0',
      'bodyKind:sleeves:sleeves:figure:longTunic:-1',
      'bodyKind:sleeves:sleeves:figure:longTunic:1',
      'carry:paint:carried:figure:figureProbeHeld:-1',
      'carry:paint:carried:figure:figureProbeHeldLeft:1',
      'hook:formShade:body:true',
      'hook:variation:body',
      'hook:finish:body',
      'decoration:variation:body',
      'decoration:finish:body'
    ].forEach(function (call) { expect(result.figureCalls, 'figure consults ' + call).toContain(call); });
    [
      'cloak:back:back:bust:pinnedCloak:0',
      'bodyKind:shoulders:body:bust:longTunic:0',
      'bodyKind:shoulders:over:bust:surcoat:0',
      'cloak:shoulders:cloak:bust:pinnedCloak:0'
    ].forEach(function (call) { expect(result.bustCalls, 'bust consults ' + call).toContain(call); });
    expect(result.motifCalls).toContain('motif:paint:body:figure:longTunic:0');
    expect(result.motifCalls).toContain('motif:paint:body:bust:longTunic:0');
    expect(result.bowCalls).toEqual(['carry:paint:carried:figure:figureProbeBow:-1']);
    expect(result.glovesCalls).toContain('gloves:hands:hands:figure:gloves:0');
    expect(result.changed).toEqual([true, true]);
    expect(result.restored).toEqual([true, true]);
    expect(result.pure).toBe(true);

    const figurePart = result.parts['bodyKind:figure'];
    ['layer', 'view', 'kind', 'id', 'frame', 'pose', 'body', 'cloth', 'item', 'spec', 'quality', 'kit']
      .forEach(function (key) { expect(figurePart.keys, 'figure part ' + key).toContain(key); });
    ['neckBase', 'chest', 'waist', 'hip', 'right', 'left'].forEach(function (key) {
      expect(figurePart.frame, 'figure frame ' + key).toContain(key);
    });
    expect(figurePart.frame).not.toContain('bust');
    expect(figurePart.side).toEqual(expect.arrayContaining(['shoulder', 'knee', 'ankle', 'sole']));
    expect(figurePart).toEqual(expect.objectContaining({ slope:true, pose:true, body:true, face:false,
      cloth:['base', 'dark', 'deep', 'fur', 'light', 'trim'], rgb:true, kit:true }));
    const bustPart = result.parts['bodyKind:bust'];
    ['layer', 'view', 'kind', 'id', 'frame', 'pose', 'face', 'cloth', 'item', 'spec', 'quality', 'kit']
      .forEach(function (key) { expect(bustPart.keys, 'bust part ' + key).toContain(key); });
    expect(bustPart).toEqual(expect.objectContaining({ pose:null, face:true, rgb:true, kit:true }));
    ['neckBase', 'chest', 'right', 'left'].forEach(function (key) {
      expect(bustPart.frame, 'bust frame ' + key).toContain(key);
    });
    const motifPart = result.parts['motif:figure'];
    ['defId', 'ref', 'slot', 'quality', 'rarity', 'visualSeed', 'motif', 'origin', 'art'].forEach(function (key) {
      expect(motifPart.item, 'item part ' + key).toContain(key);
    });
    expect(result.parts['gloves:figure'].keys).toContain('pose');
  });

test('the preview painter paints a layer and a stack deterministically',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (layers) {
      const F = window.__fig, preview = FB.portraitShapes.preview, out = {};
      const before = F.snapshot();
      function paint(options, w, h) {
        const target = F.canvas(w || 192, h || 360);
        const returned = preview(target, options);
        return { hash:F.hash(target), ink:F.inked(target), returned:returned };
      }
      const stack = paint({}), stackAgain = paint({ layer:'stack' });
      out.stack = { same:stack.hash === stackAgain.hash, inked:stack.ink > 0, returned:stack.returned };
      const body = paint({ layer:'body' }), bodyAgain = paint({ layer:'body' });
      out.body = { same:body.hash === bodyAgain.hash, inked:body.ink > 0,
        differs:body.hash !== stack.hash, smaller:body.ink < stack.ink };
      out.layers = layers.map(function (layer) {
        const first = paint({ layer:layer }), second = paint({ layer:layer });
        return layer + ':' + (first.hash === second.hash) + ':' + (first.returned.layer === layer);
      });
      out.legs = paint({ layer:'legs', kind:'doublet' }).ink > 0;
      out.back = paint({ layer:'back' }).ink;
      const declared = paint({ layer:'body', kind:'paddedJack' }), builtIn = paint({ layer:'body', kind:'gambeson' });
      out.kind = { fallback:declared.hash === builtIn.hash, returned:[declared.returned.kind, builtIn.returned.kind],
        differs:declared.hash !== body.hash,
        stack:paint({ kind:'paddedJack' }).hash === paint({ kind:'gambeson' }).hash };
      const bust = paint({ frame:'bust', layer:'body' }, 96, 108), bustAgain = paint({ frame:'bust', layer:'body' }, 96, 108);
      const bustStack = paint({ frame:'bust' }, 96, 108), bustStackAgain = paint({ frame:'bust' }, 96, 108);
      out.bust = { same:bust.hash === bustAgain.hash && bustStack.hash === bustStackAgain.hash,
        inked:bust.ink > 0 && bustStack.ink > bust.ink, returned:bustStack.returned };
      out.unknown = [{ layer:'cape' }, { frame:'bust', layer:'legs' }].map(function (options) {
        try { preview(F.canvas(96, 108), options); return ''; } catch (error) { return error.message; }
      });
      const today = FBDATA.figurePoses.today;
      const raised = JSON.parse(JSON.stringify(today));
      delete raised.default;
      ['right', 'left'].forEach(function (side) {
        raised.arms[side].wrist = { at:'chest', x:.75, y:-.4, z:.3 };
        raised.arms[side].swivel = 30;
      });
      const sleeves = paint({ layer:'sleeves' });
      out.pose = { record:paint({ layer:'sleeves', pose:raised }).hash !== sleeves.hash,
        /* no pose takes the selected one, the fallback; another id changes the arms */
        id:paint({ layer:'sleeves', pose:FB.figurePose.fallback }).hash === sleeves.hash &&
          paint({ layer:'sleeves', pose:'clasped' }).hash !== sleeves.hash,
        same:paint({ layer:'sleeves', pose:raised }).hash === paint({ layer:'sleeves', pose:raised }).hash };
      out.spec = { woman:paint({ spec:{ sex:'f' } }).hash !== stack.hash,
        same:paint({ spec:{ sex:'f', age:40, year:1204, tier:3, cloth:[30, 60, 90], lightSide:1 } }).hash ===
          paint({ spec:{ sex:'f', age:40, year:1204, tier:3, cloth:[30, 60, 90], lightSide:1 } }).hash };
      const jack = { defId:'padded_jack', visualSeed:3, quality:'plain' };
      out.item = { differs:paint({ layer:'body', item:jack }).hash !== body.hash,
        same:paint({ layer:'body', item:jack }).hash === paint({ layer:'body', item:jack }).hash };
      out.pure = F.snapshot() === before;
      return out;
    }, FIGURE_LAYERS);

    expect(result.stack).toEqual({ same:true, inked:true, returned:{ frame:'figure', layer:'stack', kind:'' } });
    expect(result.body).toEqual({ same:true, inked:true, differs:true, smaller:true });
    expect(result.layers).toEqual(FIGURE_LAYERS.map(function (layer) { return layer + ':true:true'; }));
    expect(result.legs).toBe(true);
    expect(result.back).toBe(0);
    expect(result.kind).toEqual({ fallback:true, returned:['paddedJack', ''], differs:true, stack:true });
    expect(result.bust).toEqual({ same:true, inked:true, returned:{ frame:'bust', layer:'stack', kind:'' } });
    expect(result.unknown).toEqual(['Unknown preview layer cape', 'Unknown preview layer legs']);
    expect(result.pose).toEqual({ record:true, id:true, same:true });
    expect(result.spec).toEqual({ woman:true, same:true });
    expect(result.item).toEqual({ differs:true, same:true });
    expect(result.pure).toBe(true);
  });

/* ---------- parity with the fork ----------
   The painter before the shared setup is rebuilt from the current sources:
   the moved figure code comes back from the figure files, the two fork
   functions the setup rewrote come back from the text below, and every
   other setup edit is reverted. The rebuild must hash to the fork's
   js/portrait.js exactly. The comparison applies to the setup snapshot of
   the figure sources; once a later change edits them on purpose, the case
   is skipped and that change carries its own pixel coverage. */
const FORK_PORTRAIT_SHA256 = 'bb2818336ebc0cf1ebaa2fb28571824eb178591a73e415912b076f73a9adceae';
const SETUP_SNAPSHOT_SHA256 = '2bae03e07118826a2a3fde06510f130863556a9d0ad8af0dcb5b8f5948790685';
const SNAPSHOT_FILES = ['js/portrait.js', 'js/portrait_anatomy.js', 'js/portrait_figure.js',
  'js/portrait_poses.js', 'js/portrait_body_kinds.js', 'js/portrait_armour.js', 'js/portrait_cloaks.js',
  'js/portrait_finish.js', 'js/portrait_carry.js', 'data/figure_kinds.js', 'data/figure_poses.js',
  'data/item_variation.js', 'data/item_finish.js', 'data/item_carry.js'];
const SECTION_START = '  /* ---------- the standing figure ----------\n';
const KIND_LINE = '    var kind=b.kind,shape=garmentShape(kind),detail=shape.detail;\n';
const GARMENT_ANCHOR = "    if(paintShape('garment',kind,ctx,{layer:'figure',body:b,cloth:cl,spec:spec,quality:q}))return;\n";
const SETUP_START = '\n  /* ===== Figures and garments: shared setup =====';
const SETUP_END = '  /* ===== end shared setup ===== */\n';
const FORK_ARM_POINTS = `  /* an arm at rest leaves the shoulder angled out and hangs the hand
     just clear of the hem */
  function armPoints(b, side) {
    var hh=b.headH,fem=b.fem;
    return {
      shoulderX:b.cx+side*hh*(fem?.600:.655),
      elbowX:b.cx+side*hh*(fem?.645:.705),
      wristX:b.cx+side*hh*(fem?.690:.750),
      shoulderY:b.shoulderY-hh*.02,
      elbowY:b.waistY+hh*.04,
      wristY:b.hipY+hh*.10
    };
  }
`;
const FORK_FIGURE_BODY = `  function paintFigureBody(ctx, scaffold, descriptor, q) {
    var spec=descriptor.spec,b=scaffold.body,cx=b.cx;
    var cl=figureCloth(spec);
    /* Worn gear is integrated, never pasted: a jack recolors the
       garment it replaces and quilts it, a belt recolors the belt
       construction, boots recolor the shoes and rise over the ankle.
       Carried gear (hands, ring) is not composited onto the body at
       all; the equipment grid names it. */
    var bodyItem=descriptor.loadout.body;
    if(bodyItem){
      var bc=hexToRgbV2(pickArt(bodyItem,['metals','cloths','leathers'],'#5b402b',2));
      var bt=hexToRgbV2(pickArt(bodyItem,['threads','trims','gems'],'#c5a454',3));
      if(bc){
        cl.base=bc;cl.dark=shadeV2(bc,-.12);
        cl.deep=shadeV2(bc,-.22);cl.light=shadeV2(bc,.11);
      }
      if(bt)cl.trim=bt;
      if(bodyItem.art.kind==='jack'||bodyItem.art.kind==='chest')b.kind='gambeson';
      if(['mail','lamellar','plate'].indexOf(bodyItem.art.kind)>=0){
        b.kind=bodyItem.art.kind; b.floorLength=false; b.hemY=b.hipY+b.headH*.45;
      }
    }
    var hose=shadeV2(cl.deep,-.04);
    var feetItem=descriptor.loadout.feet;
    var shoe=[52,40,32];
    if(feetItem){
      var armoredFeet=feetItem.art.kind==='mail_boots'||feetItem.art.kind==='plate_boots';
      var fc=hexToRgbV2(pickArt(feetItem,armoredFeet?['metals']:['leathers','cloths'],'#5b402b',2));
      if(fc)shoe=fc;
    }
    var sx=-spec.lightSide;
    var side,a;
    /* legs and shoes first; everything else overlaps them */
    if(!b.floorLength){
      if(b.hemY<b.hipY){
        /* hose are joined at the seat under a short doublet */
        var seatW=b.stance+b.legTop;
        var seatTop=b.hemY-b.headH*.12;
        ctx.beginPath();
        ctx.moveTo(cx-seatW*.86,seatTop);
        ctx.bezierCurveTo(cx-seatW*.96,b.hipY-b.headH*.14,
          cx-seatW,b.hipY-b.headH*.08,cx-seatW,b.hipY);
        ctx.lineTo(cx+seatW,b.hipY);
        ctx.bezierCurveTo(cx+seatW,b.hipY-b.headH*.08,
          cx+seatW*.96,b.hipY-b.headH*.14,cx+seatW*.86,seatTop);
        ctx.closePath();
        fillStrokeA(ctx,hose,shadeV2(hose,-.22),1.8,.9,q);
      }
      for(side=-1;side<=1;side+=2){
        legPath(ctx,b,side);
        fillStrokeA(ctx,hose,shadeV2(hose,-.22),1.8,.9,q);
        legDetail(ctx,b,spec,hose,side,q);
        if(feetItem&&feetItem.art.kind==='mail_boots'){
          ctx.save();legPath(ctx,b,side);ctx.clip();
          ctx.fillStyle=cssV2(shoe);ctx.fill();
          ctx.strokeStyle=cssV2(shadeV2(shoe,-.35));ctx.lineWidth=.6;
          for(var ly=b.hipY;ly<b.soleY;ly+=3){
            for(var lx=cx-45;lx<cx+45;lx+=3){
              ctx.beginPath();ctx.arc(lx,ly,1.1,0,Math.PI*2);ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
      /* the far leg reads back by a wash */
      ctx.save();
      ctx.globalAlpha=.3;
      legPath(ctx,b,-spec.lightSide);
      ctx.fillStyle=cssV2(shadeV2(hose,-.3));
      ctx.fill();
      ctx.restore();
    }
    for(side=-1;side<=1;side+=2){
      if(feetItem&&!b.floorLength){
        /* the boot shaft rises over the ankle before the shoe */
        ctx.fillStyle=cssV2(shadeV2(shoe,-.06));
        ctx.fillRect(cx+side*b.stance*.95-b.legAnkle*1.05,
          b.soleY-b.shoeH*2.1,b.legAnkle*2.1,b.shoeH*1.5);
      }
      shoePath(ctx,b,side);
      fillStrokeA(ctx,side===spec.lightSide?shoe:shadeV2(shoe,-.1),
        shadeV2(shoe,-.3),1.6,.9,q);
      if(feetItem&&armoredFeet){
        ctx.save();shoePath(ctx,b,side);ctx.clip();
        ctx.strokeStyle=cssV2(shadeV2(shoe,-.35));ctx.lineWidth=.7;
        for(var fy=b.soleY-b.shoeH*2;fy<b.soleY+4;fy+=3){
          if(feetItem.art.kind==='plate_boots'){
            ctx.beginPath();ctx.moveTo(cx-45,fy);ctx.lineTo(cx+45,fy+2);ctx.stroke();
          }else for(var fx=cx-45;fx<cx+45;fx+=3){
            ctx.beginPath();ctx.arc(fx,fy,1.1,0,Math.PI*2);ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
    gownPath(ctx,b);
    fillStrokeA(ctx,cl.base,cl.deep,2,.9,q);
    ctx.save();
    gownPath(ctx,b);
    ctx.clip();
    ctx.globalAlpha=.5;
    /* deep, not dark: at half alpha a -12% shade vanishes on the dark
       wardrobes, and the gown reads flat beside the reference */
    ctx.fillStyle=cssV2(cl.deep);
    ctx.beginPath();
    ctx.moveTo(cx+sx*b.shoulderHalf*1.2,b.shoulderY-10);
    ctx.lineTo(cx+sx*b.hipHalf*1.8,b.hemY+20);
    ctx.lineTo(cx+sx*b.hipHalf*.1,b.hemY+20);
    ctx.lineTo(cx+sx*b.chestHalf*.2,b.shoulderY-10);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=1;
    if(garmentShape(b.kind).folds){
      ink(ctx,1.1,shadeV2(cl.deep,-.05),.45,q);
      var fold,fx;
      for(fold=-2;fold<=2;fold++){
        if(!fold)continue;
        fx=cx+fold*b.waistHalf*.42;
        ctx.beginPath();
        ctx.moveTo(fx,b.waistY+4);
        ctx.quadraticCurveTo(fx+fold*2.5,(b.waistY+b.hemY)/2,
          fx+fold*(b.floorLength?9:5),b.hemY-2);
        ctx.stroke();
      }
    }
    topDetail(ctx,b,spec,cl,q);
    ctx.restore();
    for(side=-1;side<=1;side+=2){
      sleevePath(ctx,b,side);
      fillStrokeA(ctx,side===spec.lightSide?cl.base:shadeV2(cl.base,-.06),
        cl.deep,1.8,.9,q);
      ctx.save();
      sleevePath(ctx,b,side);
      ctx.clip();
      sleeveDetail(ctx,b,side,cl,q);
      ctx.restore();
    }
    for(side=-1;side<=1;side+=2){
      a=armPoints(b,side);
      handPath(ctx,b,side,a.wristX,a.wristY-b.headH*.015);
      fillStrokeA(ctx,spec.skin.base,shadeV2(spec.skin.base,-.3),1.4,.9,q);
      handDetail(ctx,b,side,a.wristX,a.wristY-b.headH*.015,spec,q);
    }
    if(descriptor.loadout.ring){
      /* a ring is worn, not carried: a band across the ring finger in
         the item's metal, with its stone if it has one */
      var ringItem=descriptor.loadout.ring;
      var rm=hexToRgbV2(pickArt(ringItem,['metals'],'#c5a454',1))||GOLD;
      a=armPoints(b,1);
      if(ringItem.art.arm){
        /* an arm ring sits broad above the wrist instead */
        var armY=a.wristY-b.headH*.14;
        ink(ctx,b.handW*.3,rm,1,q);
        ctx.beginPath();
        ctx.moveTo(a.wristX-b.handW*.42,armY);
        ctx.quadraticCurveTo(a.wristX,armY+b.handW*.18,
          a.wristX+b.handW*.42,armY);
        ctx.stroke();
      }else{
        var rx=a.wristX+b.handW*.12;
        var ry=a.wristY-b.headH*.015+b.handLen*.66;
        ink(ctx,b.handW*.16,rm,1,q);
        ctx.beginPath();
        ctx.moveTo(rx-b.handW*.22,ry);
        ctx.lineTo(rx+b.handW*.22,ry);
        ctx.stroke();
        var ringGem=hexToRgbV2(pickArt(ringItem,['gems'],'#c5a454',3));
        if(ringGem)gemDot(ctx,rx,ry-b.handW*.06,b.handW*.12,ringGem,q);
      }
    }
    var waistItem=descriptor.loadout.waist;
    if(!waistItem&&garmentShape(b.kind).cord){
      /* the cord, knotted and hanging at the hip */
      ink(ctx,2.2,[176,158,118],.9,q);
      ctx.beginPath();
      ctx.moveTo(cx-b.waistHalf,b.waistY+2);
      ctx.quadraticCurveTo(cx,b.waistY+b.headH*.07,cx+b.waistHalf,b.waistY+2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx+b.waistHalf*.55,b.waistY+b.headH*.05);
      ctx.lineTo(cx+b.waistHalf*.62,b.waistY+b.headH*.38);
      ctx.stroke();
    }else{
      var beltC=FB.station.rulesRealm(spec, null)?cl.trim:shadeV2(cl.deep,-.1);
      var buckle=FB.station.isLanded(spec, null)?GOLD:null;
      if(waistItem){
        var wc=hexToRgbV2(pickArt(waistItem,['leathers','cloths'],'#5b402b',2));
        if(wc)beltC=wc;
        buckle=hexToRgbV2(pickArt(waistItem,['metals'],'#c5a454',1))||GOLD;
      }
      ctx.beginPath();
      ctx.moveTo(cx-b.waistHalf*1.02,b.waistY);
      ctx.quadraticCurveTo(cx,b.waistY+b.headH*.05,
        cx+b.waistHalf*1.02,b.waistY);
      ctx.lineTo(cx+b.waistHalf*1.02,b.waistY+b.headH*.075);
      ctx.quadraticCurveTo(cx,b.waistY+b.headH*.125,
        cx-b.waistHalf*1.02,b.waistY+b.headH*.075);
      ctx.closePath();
      fillStrokeA(ctx,beltC,shadeV2(beltC,-.32),1.4,.9,q);
      if(buckle){
        ctx.beginPath();
        ctx.arc(cx,b.waistY+b.headH*.062,b.headH*.036,0,TAU);
        fillStrokeA(ctx,buckle,shadeV2(buckle,-.3),1.2,.9,q);
      }
      if(waistItem&&waistItem.art.pouch){
        /* the plated pouch hangs from the belt at the hip */
        var px=cx+b.waistHalf*.62,py=b.waistY+b.headH*.12,pw=b.headH*.12;
        ctx.beginPath();
        ctx.moveTo(px-pw,py);ctx.lineTo(px+pw,py);ctx.lineTo(px+pw,py+pw*1.2);
        ctx.quadraticCurveTo(px,py+pw*2.6,px-pw,py+pw*1.2);
        ctx.closePath();
        fillStrokeA(ctx,beltC,shadeV2(beltC,-.32),1.4,.9,q);
        ctx.beginPath();
        ctx.arc(px,py+pw*.85,pw*.65,0,TAU);
        fillStrokeA(ctx,buckle,shadeV2(buckle,-.3),1.2,.9,q);
      }
    }
    if(FB.station.rulesRealm(spec, null)){
      ink(ctx,2.4,cl.trim,.85,q);
      hemLine(ctx,b,3);
      ctx.stroke();
    }
  }
`;
/* Every other setup edit of js/portrait.js, as [current text, fork text]. */
const FORK_REVERTS = [
  ["    css:function () { return cssV2.apply(null, arguments); },\n    /* Kit hooks every figure painter calls (Figures and garments). */\n    formShade:function (ctx, part, path) { return KIT_HOOKS.formShade(ctx, part, path); },\n    variation:function (part) { return KIT_HOOKS.variation(part); },\n    finish:function (part) { return KIT_HOOKS.finish(part); }\n",
    "    css:function () { return cssV2.apply(null, arguments); }\n"],
  ["     the faith may then swap the garment (attire.garments). A declared body\n     kind (FBDATA.figureKinds) draws its fallback garment and is kept as\n     cloth.figureKind. */\n",
    "     the faith may then swap the garment (attire.garments). */\n"],
  ["    if (figureLayerKind(pick.garment, 'body')) kind = pick.garment;\n", ""],
  ["    else if (plainObjectV2(swaps) && Object.prototype.hasOwnProperty.call(swaps, kind) &&\n        figureLayerKind(swaps[kind], 'body')) kind = swaps[kind];\n    var figureKind = knownShape('garment', kind) ? '' : kind;\n    if (figureKind) kind = figureKindRecord(figureKind).fallback;\n", ""],
  ["    var cloth = {kind:kind,base:cssV2(base),dark:cssV2(shadeV2(base,-.12)),\n",
    "    return {kind:kind,base:cssV2(base),dark:cssV2(shadeV2(base,-.12)),\n"],
  ["    if (figureKind) cloth.figureKind = figureKind;\n    return cloth;\n", ""],
  ["      motif:item.motif || '',art:art,\n      rarity:item.def && typeof item.def.rarity === 'string' ? item.def.rarity : '',\n      origin:item.origin || null\n",
    "      motif:item.motif || '',art:art\n"],
  ["    dressFigureLayers(spec,dress,period);\n", ""],
  ["    /* ===== Figures and garments: pose selection =====\n       The pose the standing figure takes (js/portrait_poses.js); empty is\n       the default pose. A selected pose joins the visual key. */\n    var figurePose = frame === 'figure' ? figurePoseOf(period) : '';\n    if (figurePose) { spec.pose = figurePose; period.keys.push('pose=' + figurePose); }\n    /* ===== end pose selection ===== */\n", ""],
  ["      return knownShape('garment', kind) || figureLayerKind(kind, 'body');\n",
    "      return knownShape('garment', kind);\n"],
  ["        } else if (FIGURE_WARDROBE_LAYERS.indexOf(kind) >= 0 && !figureLayerKind(rule.kind, kind)) {\n          errors.push(FB.T('Wardrobe {id} names unknown {layer} kind {kind}.',\n            { id:id, layer:kind, kind:String(rule.kind) }));\n        } else if (FIGURE_WARDROBE_LAYERS.indexOf(kind) >= 0 && rule.color !== undefined &&\n            !validColorV2(rule.color)) {\n          invalidRule(id);\n", ""],
  ["      FIGURE_WARDROBE_LAYERS.forEach(function (layer) { checkRules(id, wardrobe[layer], layer); });\n", ""],
  ["    paintBustFigureLayers(ctx,f,spec,descriptor,q,'back');\n", ""],
  ["    paintBustFigureLayers(ctx,f,spec,descriptor,q,'');\n", ""],
  ["    /* ===== Figures and garments: item card variation =====\n       A worn kind with a variation table (FBDATA.itemVariation) decorates\n       its item card picture here; no kind has one yet. */\n    /* ===== end item card variation ===== */\n", ""],
  ["    /* ===== Figures and garments: paper doll loading =====\n       The figure-only scripts (js/portrait_anatomy.js,\n       js/portrait_poses.js, js/portrait_figure.js and\n       js/portrait_carry.js) load with the page today. */\n    /* ===== end paper doll loading ===== */\n", ""],
  ["      /* The under, over and cloak layers follow the wardrobe that dresses\n         the body. */\n      var bodySource = tables[parts.garments.wardrobe];\n      FIGURE_WARDROBE_LAYERS.forEach(function (layer) {\n        wardrobe[layer] = plainObjectV2(bodySource) ? bodySource[layer] : undefined;\n      });\n", ""]
];

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function setupSnapshot() {
  return sha256(SNAPSHOT_FILES.map(function (file) { return file + '\n' + source(file) + '\n'; }).join(''));
}

function between(text, start, end) {
  expect(text.split(start).length, 'fork anchor ' + start).toBe(2);
  const from = text.indexOf(start), to = text.indexOf(end, from);
  expect(to, 'fork anchor ' + end).toBeGreaterThan(from);
  return text.slice(from, to);
}

function forkPortrait() {
  const portrait = source('js/portrait.js');
  const figure = source('js/portrait_figure.js'), anatomy = source('js/portrait_anatomy.js');
  const moved = between(figure, SECTION_START, '\n  /* ===== Figures and garments: figure layer pipeline =====');
  const split = moved.indexOf('  /* each cloth kind gets the one feature');
  const detail = moved.slice(split);
  expect(detail.split(KIND_LINE).length, 'garment detail anchor').toBe(2);
  const legs = between(anatomy, '  function legPath(ctx, b, side) {\n', '  /* ===== end body and legs ===== */');
  const arms = between(anatomy, '  function sleevePath(ctx, b, side) {\n', '  /* ===== end arms and hands ===== */');
  const insets = between(figure, '  function insetPath(ctx, x, y, w, h, r) {\n', '\n  FB.portraitFigure = {');
  const bridge = between(portrait, SECTION_START, '  function paintIllustration(ctx, descriptor,');
  let text = portrait.split(bridge).join(moved.slice(0, split) + legs +
    detail.split(KIND_LINE).join(KIND_LINE + GARMENT_ANCHOR) + FORK_ARM_POINTS + arms +
    FORK_FIGURE_BODY + insets);
  FORK_REVERTS.forEach(function (pair) {
    expect(text.split(pair[0]).length, 'setup edit ' + pair[0]).toBe(2);
    text = text.split(pair[0]).join(pair[1]);
  });
  const setup = between(text, SETUP_START, SETUP_END);
  return text.split(setup + SETUP_END).join('');
}

/* Paints a fixed set of identities at bust and figure sizes across eras,
   cultures, sexes, ages, ranks and worn gear, and returns a pixel hash of
   each picture. */
function paintFixedIdentities() {
  function pixelHash(canvas) {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) { hash ^= data[i]; hash = Math.imul(hash, 16777619); }
    return hash >>> 0;
  }
  function canvas(w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  }
  function snap(defId, seed, quality) { return { defId:defId, visualSeed:seed, quality:quality || 'plain' }; }
  const loadouts = [
    { head:snap('nasal_helm', 11, 'well'), body:snap('padded_jack', 12), neck:snap('devotional_pendant', 13, 'masterwork'),
      waist:snap('leather_belt', 14), feet:snap('turnshoe_boots', 15), rightHand:snap('keen_seax', 16, 'well'),
      leftHand:snap('round_shield', 17) },
    { body:snap('knightly_mail', 21), feet:snap('mail_chausses', 22), ring:snap('silver_arm_ring', 23),
      waist:snap('magyar_sabretache', 24), rightHand:snap('war_crossbow', 25), leftHand:snap('war_crossbow', 25) },
    { body:snap('knights_plate', 31, 'masterwork'), feet:snap('plate_sabatons', 32), ring:snap('silver_ring', 33) },
    { body:snap('lamellar_cuirass', 41), rightHand:snap('winged_spear', 42), leftHand:snap('winged_spear', 42) }
  ];
  const people = [
    ['fig-a', 'm', 30, 0, 'frankish', 'catholic', ''],
    ['fig-b', 'f', 24, 1, 'english', 'catholic', ''],
    ['fig-c', 'm', 45, 4, 'greek', 'orthodox', ''],
    ['fig-d', 'f', 52, 6, 'arabic', 'sunni', ''],
    ['fig-e', 'm', 9, 2, 'norse', 'germanic_pagan', ''],
    ['fig-f', 'm', 60, 3, 'german', 'catholic', 'cloister'],
    ['fig-g', 'm', 38, 7, 'frankish', 'catholic', '']
  ];
  const years = [[476, 'late_antique'], [867, null], [1204, null]];
  const hashes = {};
  years.forEach(function (row) {
    const start = { id:'867' };
    if (row[1]) start.era = row[1];
    const state = { start:start, date:{ year:row[0], season:0, day:1 } };
    people.forEach(function (p) {
      const c = { id:p[0], name:'Figure ' + p[0], sex:p[1], born:row[0] - p[2], culture:p[4], religion:p[5],
        dyn:'of Figure', health:8, traits:[], station:p[3], role:'none' };
      const profession = p[6] ? FB.roleCareer(p[6]) : 'none';
      const base = { tier:p[3], profession:profession, loadout:{} };
      const key = row[0] + ':' + p[0];
      FB.clearPortraitCache();
      const bust = canvas(96, 108);
      FB.paintPortrait(bust, c, row[0], Object.assign({ state:state }, base));
      hashes[key + ':bust'] = pixelHash(bust);
      const figure = canvas(192, 360);
      FB.paintPaperDoll(figure, c, state, base);
      hashes[key + ':figure'] = pixelHash(figure);
      if (p[2] < 16) return;
      loadouts.forEach(function (loadout, i) {
        const worn = Object.assign({}, base, { loadout:loadout });
        const doll = canvas(192, 360);
        FB.paintPaperDoll(doll, c, state, worn);
        hashes[key + ':figure:' + i] = pixelHash(doll);
        const large = canvas(384, 720);
        if (i === 1) {
          FB.paintPaperDoll(large, c, state, worn);
          hashes[key + ':figure-large:' + i] = pixelHash(large);
        }
        const armed = canvas(96, 108);
        FB.paintPortrait(armed, c, row[0], Object.assign({ state:state }, worn));
        hashes[key + ':bust:' + i] = pixelHash(armed);
      });
    });
  });
  return hashes;
}

async function fixedIdentityHashes(browser, testInfo, forkText) {
  const context = await browser.newContext(), page = await context.newPage();
  const guard = installPageGuards(page);
  try {
    if (forkText) {
      await page.route('**/js/portrait.js', function (route) {
        return route.fulfill({ contentType:'application/javascript', body:forkText });
      });
      await serveEmpty(page, PAINTER_FILES.concat(FIGURE_FILES, DATA_FILES.map(function (row) { return row.file; })));
    }
    await openTitle(page, testInfo);
    await prepareGameContent(page);
    /* the fork painter predates the loader and serves the figure files empty */
    if (!forkText) await loadFigureFiles(page);
    const hashes = await page.evaluate(paintFixedIdentities);
    expect(guard.faults).toEqual([]);
    return hashes;
  } finally { await context.close(); }
}

test('with no figure painter registered every figure and bust paints the fork pixels',
  async function ({ browser }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'Source interception uses the served project.');
    test.skip(setupSnapshot() !== SETUP_SNAPSHOT_SHA256,
      'The figure sources have changed past this rebuild; later figure contracts own their parity proof.');
    const forkText = forkPortrait();
    expect(sha256(forkText), 'the rebuilt painter is the fork painter').toBe(FORK_PORTRAIT_SHA256);
    const results = await Promise.all([null, forkText].map(function (text) {
      return fixedIdentityHashes(browser, testInfo, text);
    }));
    const current = results[0], fork = results[1];
    expect(Object.keys(current).length).toBe(204);
    expect(Object.keys(current).every(function (key) { return current[key] !== 0; })).toBe(true);
    expect(current['867:fig-a:figure']).not.toBe(current['867:fig-b:figure']);
    expect(current['867:fig-a:figure:1']).not.toBe(current['867:fig-a:figure']);
    expect(current).toEqual(fork);
  });

/* Busts paint before the figure files load, so their form shading cannot
   come from those files. */
test('a bust is form shaded before the figure files load and keeps its pixels after',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await prepareGameContent(page);
    await page.evaluate(installHelpers);
    const paint = function () {
      const F = window.__fig, shapes = FB.portraitShapes.figure, state = F.preview(867, null);
      const man = F.person('figure-bust-man', 'm', 34, 867, { culture:'frankish' });
      const woman = F.person('figure-bust-woman', 'f', 28, 867, { culture:'greek', religion:'orthodox' });
      const mail = { tier:3, loadout:{ body:{ defId:'knightly_mail', visualSeed:7, quality:'plain' } } };
      /* her mantle veil would hide the shoulders the shading falls on */
      const bare = { tier:3, suppressHeadwear:true };
      function all() {
        return [F.bust(man, state), F.bust(woman, state, bare), F.bust(man, state, mail)];
      }
      const shipped = all();
      const shade = shapes.setHook('formShade', null);
      const flat = all();
      shapes.setHook('formShade', shade);
      FB.clearPortraitCache();
      return { busts:shipped, status:FB.figureFiles.status(),
        shaded:shipped.map(function (hash, i) { return hash !== flat[i]; }) };
    };
    const before = await page.evaluate(paint);
    await loadFigureFiles(page);
    const after = await page.evaluate(paint);
    expect(before.status).toBe('idle');
    expect(after.status).toBe('ready');
    expect(before.shaded).toEqual([true, true, true]);
    expect(after.shaded).toEqual([true, true, true]);
    expect(after.busts).toEqual(before.busts);
  });

/* ---------- imported JSON mods ---------- */
const SILHOUETTE = { length:'knee', sleeves:'none', opening:'front', closure:'laced' };
const LAYER_MOD = {
  figureKinds:{
    quiltedSurcoat:{ layer:'over', slot:'body', name:'Quilted surcoat', fallback:'gambeson',
      silhouette:SILHOUETTE }
  },
  wardrobes:{
    figure_mod_court:{
      garments:[{ garment:'longTunic', color:[96, 74, 52] }],
      over:[{ kind:'quiltedSurcoat', color:[70, 52, 96] }],
      cloak:[{ kind:'furMantle' }]
    }
  }
};
const ITEM_MOD = {
  figureKinds:{
    woolWrappings:{ layer:'feet', slot:'feet', name:'Wool wrappings', fallback:'shoes',
      silhouette:{ length:'calf', sleeves:'none', opening:'none', closure:'tie' } }
  },
  items:{
    figure_mod_robe:{ name:'Robe of Office', icon:'🧥', rarity:'fine', value:40, unique:false, eventOnly:true,
      slot:'body', ageMin:14, fx:{ prestige:1 },
      art:{ kind:'robeOfHonour', cloths:['#6a2f3a'], threads:['#c8a04a'] },
      desc:'A long robe banded at the collar, given as a mark of favour.' },
    figure_mod_wrappings:{ name:'Wool Leg Wrappings', icon:'🧦', rarity:'common', value:3, unique:false,
      eventOnly:true, slot:'feet', ageMin:6, fx:{ prestige:0.5 },
      art:{ kind:'woolWrappings', leathers:['#6b5a44'] },
      desc:'Long strips of wool wound from ankle to knee.' }
  }
};

test('an imported mod declares an over kind and dresses a wardrobe layer with it, and bad mods are refused',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify(LAYER_MOD)]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const F = window.__fig, out = {};
      const state = F.preview(867, null), era = FB.campaignEra(state);
      const savedCostume = FBDATA.eras[era].costume;
      out.kind = { layer:FB.figureKinds.get('quiltedSurcoat').layer, label:FB.figureKinds.label('quiltedSurcoat'),
        fallback:FB.figureKinds.fallback('quiltedSurcoat'), faults:FB.figureKinds.faults(FBDATA),
        wardrobes:FB.validateWardrobeData() };
      F.addCulture();
      const court = FBDATA.wardrobes.figure_mod_court;
      F.wardrobe('figure_mod_bare', { garments:court.garments });
      try {
        F.withoutDresses(function () {
          const man = F.person('figure-mod-man', 'm', 30, 867, { era:era });
          FBDATA.eras[era].costume = 'figure_mod_court';
          const look = FB.characterLook(man, 867, state, F.opts());
          const key = FB.characterVisualKey(state, man, F.opts({ year:867 }));
          out.look = { kind:look.cloth.kind, figureKind:look.cloth.figureKind,
            over:look.layers.over.kind + ':' + look.layers.over.raw.join(','),
            cloak:look.layers.cloak.kind, under:!look.layers.under };
          FBDATA.eras[era].costume = 'figure_mod_bare';
          const bare = FB.characterLook(man, 867, state, F.opts());
          out.bare = { layers:bare.layers === undefined,
            keyDiffers:key !== FB.characterVisualKey(state, man, F.opts({ year:867 })) };
        });
      } finally {
        FBDATA.eras[era].costume = savedCostume;
        F.cleanup();
      }

      /* Invalid candidates are refused before anything changes. */
      const silhouette = { length:'knee', sleeves:'none', opening:'front', closure:'pin' };
      const candidates = [
        [{ figureKinds:{ badCloak:{ layer:'cloak', slot:'cloak', name:'Bad cloak', fallback:'robe',
          silhouette:silhouette } } }, /figureKinds\.badCloak\.fallback is not a fallback the cloak layer can draw/],
        [{ figureKinds:{ badSlot:{ layer:'cloak', slot:'belt', name:'Bad slot', fallback:'none',
          silhouette:silhouette } } }, /figureKinds\.badSlot\.slot must be one of/],
        [{ figureKinds:[] }, /figureKinds must be an object keyed by id/],
        [{ wardrobes:{ figure_bad_layer:{ garments:[{ garment:'tunic', color:[1, 2, 3] }],
          under:[{ kind:'surcoat' }] } } }, /names unknown under kind surcoat/],
        [{ wardrobes:{ figure_bad_garment:{ garments:[{ garment:'pinnedCloak', color:[1, 2, 3] }] } } },
          /names unknown garment pinnedCloak/]
      ];
      const before = F.snapshot() + '|' + FB.mods.count();
      out.rejected = candidates.map(function (row) {
        const messages = FB.mods.validate(row[0]);
        let thrown = '';
        try { FB.mods.apply(row[0]); } catch (error) { thrown = error.message; }
        return [messages.length === 1 && row[1].test(messages[0]), !!thrown && row[1].test(thrown)];
      });
      out.pure = F.snapshot() + '|' + FB.mods.count() === before;
      return out;
    });

    expect(result.kind).toEqual({ layer:'over', label:'Quilted surcoat', fallback:'gambeson', faults:[],
      wardrobes:[] });
    expect(result.look).toEqual({ kind:'robe', figureKind:'longTunic', over:'quiltedSurcoat:70,52,96',
      cloak:'furMantle', under:true });
    expect(result.bare).toEqual({ layers:true, keyDiffers:true });
    expect(result.rejected).toEqual([[true, true], [true, true], [true, true], [true, true], [true, true]]);
    expect(result.pure).toBe(true);
  });

test('an imported mod adds items of declared kinds that paint their fallbacks on the figure',
  async function ({ page }, testInfo) {
    await serveEmpty(page, REGISTERING_FILES);
    await openGameWithMods(page, testInfo, [JSON.stringify(ITEM_MOD)]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const F = window.__fig, out = {};
      const state = F.preview(867, null), era = FB.campaignEra(state);
      const savedCostume = FBDATA.eras[era].costume;
      const robe = FBDATA.items.figure_mod_robe, wrappings = FBDATA.items.figure_mod_wrappings;
      out.items = { robe:robe.art.kind, wrappings:wrappings.art.kind,
        faults:[FB.itemPresentationFault(robe), FB.itemPresentationFault(wrappings)],
        feet:FB.figureKinds.get('woolWrappings').layer + ':' + FB.figureKinds.fallback('woolWrappings'),
        label:FB.figureKinds.label('woolWrappings') };
      F.addCulture();
      F.wardrobe('figure_mod_tunic', { garments:[{ garment:'tunic', color:[96, 70, 48] }] });
      F.wardrobe('figure_mod_court_dress', { garments:[{ garment:'court', color:[96, 70, 48] }] });
      F.item('figure_mod_plain', 'body', { kind:'figureProbeUnknownArt', cloths:['#6a2f3a'], threads:['#c8a04a'] });
      F.item('figure_mod_shoes', 'feet', { kind:'figureProbeUnknownArt', leathers:['#6b5a44'] });
      function worn(slot, defId) {
        const loadout = {};
        loadout[slot] = { defId:defId, visualSeed:9, quality:'plain' };
        return { loadout:loadout };
      }
      try {
        F.withoutDresses(function () {
          const man = F.person('figure-mod-man', 'm', 34, 867, { era:era });
          FBDATA.eras[era].costume = 'figure_mod_tunic';
          const tunicRobe = F.figure(man, state, worn('body', 'figure_mod_robe'));
          const tunicPlain = F.figure(man, state, worn('body', 'figure_mod_plain'));
          const wrapped = F.figure(man, state, worn('feet', 'figure_mod_wrappings'));
          const shod = F.figure(man, state, worn('feet', 'figure_mod_shoes'));
          FBDATA.eras[era].costume = 'figure_mod_court_dress';
          out.figure = { swaps:tunicRobe !== tunicPlain,
            fallback:F.figure(man, state, worn('body', 'figure_mod_robe')) ===
              F.figure(man, state, worn('body', 'figure_mod_plain')),
            feet:wrapped === shod };
        });
        out.card = F.itemCard(state, { defId:'figure_mod_robe', visualSeed:9, quality:'plain' }) ===
          F.itemCard(state, { defId:'figure_mod_plain', visualSeed:9, quality:'plain' });
      } finally {
        FBDATA.eras[era].costume = savedCostume;
        F.cleanup();
      }
      return out;
    });

    expect(result.items).toEqual({ robe:'robeOfHonour', wrappings:'woolWrappings', faults:[null, null],
      feet:'feet:shoes', label:'Wool wrappings' });
    expect(result.figure).toEqual({ swaps:true, fallback:true, feet:true });
    expect(result.card).toBe(true);
  });

/* ---------- content ids ----------
   The new figure engine files are reviewed exactly. A quote moved into them
   keeps its review exact in every file the review names, so the move is
   accounted on both sides; the content-id ratchet owns every other file. */
const NEW_ENGINE_FILES = PAINTER_FILES.concat(FIGURE_FILES);

/* Reads the ids of every FBDATA table, as the content-id ratchet does. */
function collectDataIds() {
  function plain(value) {
    return !!value && Object.prototype.toString.call(value) === '[object Object]';
  }
  const out = {};
  function walk(name, value, depth) {
    if (Array.isArray(value)) {
      const ids = value.filter(function (row) {
        return plain(row) && typeof row.id === 'string';
      }).map(function (row) { return row.id; });
      if (ids.length) out[name] = ids;
      return;
    }
    if (!plain(value)) return;
    const keys = Object.keys(value);
    if (!keys.length) return;
    if (keys.every(function (key) { return plain(value[key]); })) {
      out[name] = keys;
      return;
    }
    if (depth >= 2) return;
    keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
  }
  const keys = Object.keys(FBDATA).sort();
  keys.forEach(function (key) { walk(key, FBDATA[key], 0); });
  return { keys:keys, tables:out };
}

test('the new figure files quote only reviewed content ids and moved quotes keep exact reviews',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served', 'The content-id review reads data ids from one browser target.');
    await openGame(page, testInfo);
    const data = await page.evaluate(collectDataIds);
    const allowlist = JSON.parse(source('tests/e2e/fixtures/engine-ids/content-id-allowlist.json'));
    const ignored = allowlist.ignoredTables.map(function (entry) { return entry.table; });
    ['figureKinds', 'figurePoses'].forEach(function (table) {
      const entry = allowlist.ignoredTables.filter(function (row) { return row.table === table; })[0];
      expect(entry && entry.reason, 'presentation table ' + table + ' is reviewed').toBeTruthy();
      expect(data.keys).toContain(table);
    });
    const owners = new Set();
    Object.keys(data.tables).forEach(function (name) {
      if (ignored.some(function (table) { return name === table || name.indexOf(table + '.') === 0; })) return;
      data.tables[name].forEach(function (id) { if (typeof id === 'string' && id.length >= 3) owners.add(id); });
    });
    const hooks = new Map(allowlist.hooks.map(function (entry) { return [entry.id, entry]; }));
    const all = engineSources(), counts = quotedCounts(all);
    expect(all.map(function (row) { return row.file; })).toEqual(expect.arrayContaining(NEW_ENGINE_FILES));
    const problems = [];
    counts.forEach(function (count, key) {
      const file = key.split('\n')[0], id = key.split('\n')[1];
      if (NEW_ENGINE_FILES.indexOf(file) < 0 || !owners.has(id)) return;
      const hook = hooks.get(id);
      const reviewed = hook && hook.uses ? hook.uses[file] || 0 : 0;
      if (reviewed !== count) problems.push(file + ' quotes ' + id + ' ' + count + ' times (reviewed ' + reviewed + ')');
    });
    allowlist.hooks.forEach(function (hook) {
      const uses = hook.uses || {};
      if (!NEW_ENGINE_FILES.some(function (file) { return !!uses[file]; })) return;
      Object.keys(uses).forEach(function (file) {
        const count = counts.get(file + '\n' + hook.id) || 0;
        if (count !== uses[file]) problems.push(file + ' reviews ' + hook.id + ' ' + uses[file] + ' times, quotes ' + count);
      });
    });
    expect(problems).toEqual([]);
  });
