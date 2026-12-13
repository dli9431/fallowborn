'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_styles.js',
  'js/portrait_garments.js',
  'js/portrait_item_art.js',
  'js/portrait_body_kinds.js',
  'js/portrait_armour.js',
  'js/portrait_cloaks.js',
  'js/items.js',
  'js/mods.js',
  'data/looks.js',
  'data/looks_west.js',
  'data/looks_east.js',
  'data/looks_south.js',
  'data/wardrobes.js',
  'data/wardrobes_west.js',
  'data/wardrobes_east.js',
  'data/wardrobes_south.js',
  'data/item_art_west.js',
  'data/item_art_east.js',
  'data/item_art_south.js',
  'data/items_west.js',
  'data/items_east.js',
  'data/items_south.js',
  'data/map_data.js',
  'data/cultures.js',
  'data/eras.js',
  'data/starts.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle, prepareGameContent } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { installPageGuards } = require('../support/page-contract');
const { loadFigureFiles } = require('../support/figure-files');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* Each regional data file, the table it declares and the table it joins. */
const DATA_FILES = [
  { file:'data/looks_west.js', table:'looks_west', target:'lookCultures' },
  { file:'data/looks_east.js', table:'looks_east', target:'lookCultures' },
  { file:'data/looks_south.js', table:'looks_south', target:'lookCultures' },
  { file:'data/wardrobes_west.js', table:'wardrobes_west', target:'wardrobes' },
  { file:'data/wardrobes_east.js', table:'wardrobes_east', target:'wardrobes' },
  { file:'data/wardrobes_south.js', table:'wardrobes_south', target:'wardrobes' },
  { file:'data/item_art_west.js', table:'item_art_west', target:'itemArtProfiles' },
  { file:'data/item_art_east.js', table:'item_art_east', target:'itemArtProfiles' },
  { file:'data/item_art_south.js', table:'item_art_south', target:'itemArtProfiles' },
  { file:'data/items_west.js', table:'items_west', target:'items' },
  { file:'data/items_east.js', table:'items_east', target:'items' },
  { file:'data/items_south.js', table:'items_south', target:'items' }
];
const ENGINE_FILES = ['js/portrait_looks.js', 'js/portrait_styles.js',
  'js/portrait_garments.js', 'js/portrait_item_art.js'];
/* The figure painter files also register an item picture per figure kind. */
const FIGURE_SHAPE_FILES = ['js/portrait_body_kinds.js', 'js/portrait_armour.js',
  'js/portrait_cloaks.js'];

/* Every place js/portrait.js consults the shape registry while it builds or
   paints a face, as [current text, text before the registry]. Applying them
   rebuilds the painter without registry consults; the period hooks, which
   are inert, stay in both builds. */
const CONSULT_REVERTS = [
  ["      ? GARMENTS[kind] : registeredGarmentShape(kind);\n",
    "      ? GARMENTS[kind] : PLAIN_GARMENT;\n"],
  ["    } else if (registeredShape('itemArt', kind)) {\n      paintShape('itemArt', kind, ctx, { layer:'art', item:item,\n        colors:{ metal:metal, base:base, accent:accent, polish:polish } });\n",
    ""],
  ["      knownShape('garment', pick.garment) ? pick.garment : 'tunic';\n",
    "      Object.prototype.hasOwnProperty.call(GARMENTS, pick.garment) &&\n      !ITEM_GARMENTS[pick.garment] ? pick.garment : 'tunic';\n"],
  ["        knownShape('garment', swaps[kind])) kind = swaps[kind];\n",
    "        Object.prototype.hasOwnProperty.call(GARMENTS, swaps[kind]) &&\n        !ITEM_GARMENTS[swaps[kind]]) kind = swaps[kind];\n"],
  ["    if (tendency && knownShape('hair', tendency.style) &&\n",
    "    if (tendency && hasAppearanceValue(ORDINARY_HAIR_STYLES, tendency.style) &&\n"],
  ["    if (knownShape('hair', appearance.hairStyle)) {\n",
    "    if (hasAppearanceValue(ORDINARY_HAIR_STYLES,appearance.hairStyle)) {\n"],
  ["        (hasAppearanceValue(APPEARANCE_BEARD_CUTS,appearance.beardCut) ||\n          !!registeredShape('beard', appearance.beardCut))) {\n",
    "        hasAppearanceValue(APPEARANCE_BEARD_CUTS,appearance.beardCut)) {\n"],
  ["            (Object.prototype.hasOwnProperty.call(HEADWEAR_VARIANTS, cover) ||\n              !!registeredShape('headwear', cover))) return cover;\n",
    "            Object.prototype.hasOwnProperty.call(HEADWEAR_VARIANTS, cover)) return cover;\n"],
  ["        spec.beardCut = beardRenderOf(baselineAppearance.beardCut);\n",
    "        spec.beardCut = APPEARANCE_BEARD_RENDER[baselineAppearance.beardCut] || 'full';\n"],
  ["      spec.beardCut = beardRenderOf(appearance.beardCut);\n",
    "      spec.beardCut = APPEARANCE_BEARD_RENDER[appearance.beardCut] || 'full';\n"],
  ["    var hwVariants = HEADWEAR_VARIANTS[spec.headwear] || registeredVariants(spec.headwear);\n",
    "    var hwVariants = HEADWEAR_VARIANTS[spec.headwear];\n"],
  ["    spec.coversHair = !!HEADWEAR_COVERS[spec.headwear] || registeredCovers(spec.headwear);\n",
    "    spec.coversHair = !!HEADWEAR_COVERS[spec.headwear];\n"],
  ["      var riseU=HEADWEAR_RISE[kind]||registeredRise('headwear',kind)||6;\n",
    "      var riseU=HEADWEAR_RISE[kind]||6;\n"],
  ["        else riseU=Math.max(riseU,registeredRise('hair',spec.hairStyle));\n",
    ""],
  ["    if(paintShape('hair',style,ctx,{layer:'back',face:f,scaffold:scaffold,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(paintShape('hair',style,ctx,{layer:'shadow',face:f,scaffold:scaffold,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(paintShape('hair',style,ctx,{layer:'sheen',face:f,scaffold:scaffold,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(paintShape('hair',style,ctx,{layer:'front',face:f,scaffold:scaffold,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(kind!=='none'&&paintShape('beard',spec.beardCut,ctx,{layer:'beard',face:f,scaffold:scaffold,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(spec.beardKind!=='none'&&paintShape('beard',spec.beardCut,ctx,{layer:'moustache',face:f,scaffold:scaffold,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(!draw){paintShape('headwear',kind,ctx,{layer:'front',face:scaffold.face,scaffold:scaffold,spec:spec,quality:quality});return;}\n",
    "    if(!draw)return;\n"],
  ["    if(paintShape('headwear',hw,ctx,{layer:'back',face:f,scaffold:scaffold,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(paintShape('garment',kind,ctx,{layer:'figure',body:b,cloth:cl,spec:spec,quality:q}))return;\n",
    ""],
  ["    if(!gear)paintShape('garment',spec.cloth.kind,ctx,{layer:'shoulders',face:f,spec:spec,quality:q});\n",
    ""]
];

function registryFreePortrait() {
  let text = source('js/portrait.js');
  CONSULT_REVERTS.forEach(function (pair) {
    expect(text.split(pair[0]).length, 'registry consult anchor: ' + pair[0]).toBe(2);
    text = text.split(pair[0]).join(pair[1]);
  });
  /* Only the helper definitions remain: no paint or descriptor path
     consults the registry in the rebuilt painter. */
  ['paintShape(', 'beardRenderOf(', 'registeredVariants(', 'registeredCovers(',
    'registeredRise(', 'registeredGarmentShape('].forEach(function (call) {
    expect(text.split(call).length - 1, 'remaining calls of ' + call).toBe(1);
  });
  return text;
}

/* Paints a fixed set of identities of a test-only culture, each with saved
   built-in grooming, at bust, icon, large and figure sizes, plus item
   pictures, and returns a pixel hash for each picture. */
function paintFixedIdentities(registerProbes) {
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
  if (registerProbes) {
    /* Registered shapes no identity names must not change any picture. */
    const paint = function (ctx) { ctx.fillStyle = '#ff00ff'; ctx.fillRect(-200, -200, 900, 900); };
    const label = function () { return 'Parity probe'; };
    FB.portraitShapes.register('hair', 'parityProbeHair', { paint:paint, label:label });
    FB.portraitShapes.register('beard', 'parityProbeBeard', { paint:paint, label:label });
    FB.portraitShapes.register('garment', 'parityProbeGarment', { paint:paint, label:label });
    FB.portraitShapes.register('headwear', 'parityProbeHat', { paint:paint, label:label });
    FB.portraitShapes.register('itemArt', 'parityProbeArt', { paint:paint, label:label });
  }
  FBDATA.cultures.parity_probe_culture = { name:'Parity Probe', tradition:'other', dyn:'of_place',
    appearance:{ tone:1.4, fair:.3, red:.1 }, male:['Probe'], female:['Probe'] };
  FBDATA.items.parity_probe_relic = { name:'Parity Probe Relic', icon:'✦', rarity:'common', value:1,
    unique:false, slot:'hand', ageMin:0, art:{ kind:'parityUnknownArt', metals:['#8899aa'] } };
  FB.invalidateCultureData();
  const state = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
  const people = [
    { id:'parity-a', sex:'m', age:30, tier:0, appearance:{ hairStyle:'crop', beardKind:'full', beardCut:'square' } },
    { id:'parity-b', sex:'m', age:45, tier:3, appearance:{ hairStyle:'sweptBack', beardKind:'long', beardCut:'forked' } },
    { id:'parity-c', sex:'m', age:62, tier:6, appearance:{ hairStyle:'curly', beardKind:'short', beardCut:'moustacheWalrus' } },
    { id:'parity-d', sex:'m', age:35, tier:1, appearance:{ hairStyle:'tiedBack', beardKind:'stubble', beardCut:'goatee' } },
    { id:'parity-e', sex:'f', age:24, tier:0, appearance:{ hairStyle:'braids' } },
    { id:'parity-f', sex:'f', age:51, tier:4, appearance:{ hairStyle:'bun' } },
    { id:'parity-g', sex:'m', age:8, tier:2, appearance:{ hairStyle:'crop' } }
  ];
  const loadout = {
    head:{ defId:'nasal_helm', visualSeed:11, quality:'well' },
    body:{ defId:'padded_jack', visualSeed:12, quality:'plain' },
    neck:{ defId:'devotional_pendant', visualSeed:13, quality:'masterwork' },
    waist:{ defId:'leather_belt', visualSeed:14, quality:'plain' },
    feet:{ defId:'turnshoe_boots', visualSeed:15, quality:'plain' },
    rightHand:{ defId:'keen_seax', visualSeed:16, quality:'well' },
    leftHand:{ defId:'parity_probe_relic', visualSeed:17, quality:'plain' }
  };
  const hashes = {};
  try {
    people.forEach(function (person) {
      const c = { id:person.id, name:'Parity ' + person.id, sex:person.sex, born:867 - person.age,
        culture:'parity_probe_culture', religion:'catholic', dyn:'of Parity', health:8,
        traits:[], station:person.tier, role:'none', appearance:person.appearance };
      const base = { state:state, tier:person.tier, profession:'none', loadout:{} };
      [[96, 108], [40, 45], [192, 216]].forEach(function (size) {
        const target = canvas(size[0], size[1]);
        FB.paintPortrait(target, c, 867, base);
        hashes[person.id + ':' + size.join('x')] = pixelHash(target);
      });
      const bare = canvas(192, 360);
      FB.paintPaperDoll(bare, c, state, { tier:person.tier, profession:'none', loadout:{} });
      hashes[person.id + ':figure'] = pixelHash(bare);
      if (person.age >= 16) {
        const armed = canvas(192, 360);
        FB.paintPaperDoll(armed, c, state, { tier:person.tier, profession:'none', loadout:loadout });
        hashes[person.id + ':figure-equipped'] = pixelHash(armed);
        const helmed = canvas(96, 108);
        FB.paintPortrait(helmed, c, 867, { state:state, tier:person.tier, profession:'none',
          loadout:{ head:loadout.head, body:loadout.body } });
        hashes[person.id + ':bust-equipped'] = pixelHash(helmed);
      }
    });
    Object.keys(loadout).forEach(function (slot) {
      const picture = canvas(64, 64);
      FB.paintItem(picture, state, loadout[slot]);
      hashes['item:' + loadout[slot].defId] = pixelHash(picture);
    });
  } finally {
    delete FBDATA.cultures.parity_probe_culture;
    delete FBDATA.items.parity_probe_relic;
    FB.invalidateCultureData();
  }
  return hashes;
}

test('every new period appearance file loads in order and joins its table',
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
    const items = at('data/items_high_medieval.js'), markets = at('data/markets.js');
    const wardrobes = at('data/wardrobes.js'), looks = at('data/looks.js');
    const firstEngine = at('js/data_check.js');
    ['data/items_west.js', 'data/items_east.js', 'data/items_south.js'].forEach(function (file, i, all) {
      expect(at(file)).toBeGreaterThan(i ? at(all[i - 1]) : items);
      expect(at(file)).toBeLessThan(markets);
    });
    ['data/wardrobes_west.js', 'data/wardrobes_east.js', 'data/wardrobes_south.js'].forEach(function (file, i, all) {
      expect(at(file)).toBeGreaterThan(i ? at(all[i - 1]) : wardrobes);
    });
    expect(looks).toBeGreaterThan(wardrobes);
    ['data/looks_west.js', 'data/looks_east.js', 'data/looks_south.js',
      'data/item_art_west.js', 'data/item_art_east.js', 'data/item_art_south.js'].forEach(function (file, i, all) {
      expect(at(file)).toBeGreaterThan(i ? at(all[i - 1]) : looks);
      expect(at(file)).toBeLessThan(firstEngine);
    });
    const painter = at('js/portrait.js'), itemsEngine = at('js/items.js');
    ENGINE_FILES.forEach(function (file, i) {
      expect(at(file)).toBeGreaterThan(i ? at(ENGINE_FILES[i - 1]) : painter);
      expect(at(file)).toBeLessThan(itemsEngine);
    });

    await openTitle(page, testInfo);
    const loaded = await page.evaluate(function (input) {
      function plain(value) {
        return !!value && Object.prototype.toString.call(value) === '[object Object]';
      }
      const tables = {};
      input.tables.concat(['looks', 'lookCultures', 'itemArtProfiles']).forEach(function (name) {
        tables[name] = plain(FBDATA[name]);
      });
      /* The page guards fail the case if any of these scripts did not load. */
      const scripts = Array.prototype.map.call(document.querySelectorAll('script[src]'), function (node) {
        return node.getAttribute('src').split('?')[0];
      });
      return {
        tables:tables,
        engine:input.engine.map(function (file) { return scripts.indexOf(file) >= 0; }),
        registry:FB.portraitShapes.tables.slice(),
        joined:input.tables.every(function (name, i) {
          const target = FBDATA[input.targets[i]];
          return Object.keys(FBDATA[name]).every(function (id) { return target[id] === FBDATA[name][id]; });
        })
      };
    }, { tables:DATA_FILES.map(function (row) { return row.table; }),
      targets:DATA_FILES.map(function (row) { return row.target; }), engine:ENGINE_FILES });
    const expectedTables = {};
    DATA_FILES.forEach(function (row) { expectedTables[row.table] = true; });
    expectedTables.looks = true;
    expectedTables.lookCultures = true;
    expectedTables.itemArtProfiles = true;
    expect(loaded).toEqual({ tables:expectedTables, engine:ENGINE_FILES.map(function () { return true; }),
      registry:['hair', 'beard', 'garment', 'headwear', 'itemArt'], joined:true });

    /* Each file's join, run detached: a probe entry joins its target, and an
       id the target already holds is rejected. */
    const joins = await page.evaluate(function (rows) {
      return rows.map(function (row) {
        const anchor = 'FBDATA.' + row.table + ' = {';
        if (row.text.split(anchor).length !== 2) return { file:row.file, anchor:false };
        const text = row.text.split(anchor).join(anchor + '\n  probe_join_entry:{ probe:true },');
        function run(data) {
          new Function('window', 'FBDATA', text)({ FBDATA:data }, data);
          return data;
        }
        const fresh = {};
        fresh[row.target] = { existing_entry:{ kept:true } };
        const joined = run(fresh);
        const taken = {};
        taken[row.target] = { probe_join_entry:{ earlier:true } };
        let duplicate = '';
        try { run(taken); } catch (error) { duplicate = error.message; }
        /* Only the item art files create their shared table; the others load
           after the file that declares theirs. */
        const empty = row.target === 'itemArtProfiles' ? run({}) : null;
        return {
          file:row.file, anchor:true,
          joined:joined[row.target].probe_join_entry === joined[row.table].probe_join_entry &&
            joined[row.target].probe_join_entry.probe === true &&
            joined[row.target].existing_entry.kept === true,
          duplicate:/probe_join_entry/.test(duplicate),
          createsTarget:empty ? !!(empty.itemArtProfiles &&
            empty.itemArtProfiles.probe_join_entry) : true
        };
      });
    }, DATA_FILES.map(function (row) {
      return { file:row.file, table:row.table, target:row.target, text:source(row.file) };
    }));
    expect(joins).toEqual(DATA_FILES.map(function (row) {
      return { file:row.file, anchor:true, joined:true, duplicate:true, createsTarget:true };
    }));
  });

test('the shape registry starts empty before any shape file registers',
  async function ({ page }, testInfo) {
    for (const file of ENGINE_FILES.concat(FIGURE_SHAPE_FILES)) {
      await page.route('**/' + file, function (route) {
        return route.fulfill({ contentType:'application/javascript', body:'' });
      });
    }
    await openTitle(page, testInfo);
    expect(await page.evaluate(function () {
      const shapes = FB.portraitShapes, ids = {};
      shapes.tables.forEach(function (table) { ids[table] = shapes.ids(table); });
      return {
        ids:ids,
        hair:FB.PORTRAIT_HAIR_STYLES.slice(),
        beard:FB.PORTRAIT_BEARD_CUTS.slice(),
        unknown:shapes.get('hair', 'crop'),
        label:shapes.label('hair', 'crop'),
        builtIn:[shapes.known('hair', 'crop'), shapes.known('beard', 'chops'),
          shapes.known('garment', 'tunic'), shapes.known('garment', 'mail'),
          shapes.known('headwear', 'none'), shapes.known('headwear', 'veil'),
          shapes.known('itemArt', 'probeUnknownArt')]
      };
    })).toEqual({
      ids:{ hair:[], beard:[], garment:[], headwear:[], itemArt:[] },
      hair:['crop', 'sidePart', 'curly', 'longLoose', 'braids', 'bun', 'bowl', 'sweptBack',
        'shoulderWaves', 'tiedBack', 'crownBraid'],
      beard:['natural', 'square', 'spade', 'forked', 'goatee', 'sideburn', 'moustache',
        'chinstrap', 'beardNatural', 'beardSquare', 'beardSpade', 'beardForked', 'beardGoatee',
        'sideburns', 'moustachePencil', 'moustacheChevron', 'moustacheHandlebar',
        'moustacheWalrus', 'moustacheHorseshoe'],
      unknown:null, label:'',
      builtIn:[true, true, true, false, true, true, false]
    });
  });

test('registered test shapes are painted, normalized, validated and offered by the barber',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await loadFigureFiles(page);
    const result = await page.evaluate(function () {
      const s = FB.state, year = s.date.year;
      const calls = [];
      function painter(table) {
        return function (ctx, part) {
          calls.push(table + ':' + part.layer + (part.quality && part.quality.icon ? ':icon' : '') +
            (typeof part.kit.ink === 'function' ? '' : ':no-kit'));
          ctx.fillStyle = '#ff00ff';
          if (part.face) ctx.fillRect(part.face.cx - 12, part.face.top - 4, 24, 24);
          else if (part.body) ctx.fillRect(part.body.cx - 12, part.body.shoulderY, 24, 24);
          else ctx.fillRect(-24, -24, 48, 48);
        };
      }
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
      function rejects(table, id, entry) {
        try { FB.portraitShapes.register(table, id, entry); return ''; }
        catch (error) { return error.message; }
      }
      const rngBefore = JSON.stringify(FB.getRngState());
      /* Test-only cultures and wardrobes resolve against a stateless 867
         preview, as the wardrobe specs do. */
      const preview = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
      const era = FB.campaignEra(preview);
      const shapes = FB.portraitShapes;
      const added = [['hair', 'probeHair'], ['beard', 'probeBeard'], ['garment', 'probeGarment'],
        ['headwear', 'probeHat'], ['itemArt', 'probeArt']];
      shapes.register('hair', 'probeHair', { paint:painter('hair'), rise:9,
        label:function () { return 'Probe hair'; } });
      shapes.register('beard', 'probeBeard', { paint:painter('beard'),
        label:function () { return 'Probe beard'; } });
      shapes.register('garment', 'probeGarment', { paint:painter('garment'), shape:{ length:'floor' },
        label:function () { return 'Probe garment'; } });
      shapes.register('headwear', 'probeHat', { paint:painter('headwear'), variants:['plain', 'tall'],
        coversHair:true, rise:15, label:function () { return 'Probe hat'; } });
      shapes.register('itemArt', 'probeArt', { paint:painter('itemArt'),
        label:function () { return 'Probe art'; } });
      const out = {};
      out.rejected = [
        rejects('hair', 'crop', { paint:painter('hair'), label:String }),
        rejects('hair', 'probeHair', { paint:painter('hair'), label:String }),
        rejects('itemArt', 'generic', { paint:painter('itemArt'), label:String }),
        rejects('hair', 'toString', { paint:painter('hair'), label:String }),
        rejects('cloak', 'probeCloak', { paint:painter('hair'), label:String }),
        rejects('hair', 'probeNoLabel', { paint:painter('hair') }),
        rejects('beard', 'probeBadFamily', { paint:painter('beard'), label:String, family:'braided' })
      ].map(function (message) { return message ? message.split(' ').slice(3).join(' ') : ''; });
      out.lists = {
        hair:FB.PORTRAIT_HAIR_STYLES.indexOf('probeHair') >= 0,
        beard:FB.PORTRAIT_BEARD_CUTS.indexOf('probeBeard') >= 0,
        known:[shapes.known('hair', 'probeHair'), shapes.known('beard', 'probeBeard'),
          shapes.known('garment', 'probeGarment'), shapes.known('headwear', 'probeHat'),
          shapes.known('itemArt', 'probeArt')],
        labels:[shapes.label('hair', 'probeHair'), shapes.label('itemArt', 'probeArt')]
      };

      const man = { id:'probe-man', name:'Probe Man', sex:'m', born:year - 30,
        culture:s.chars[s.player.charId].culture, religion:s.chars[s.player.charId].religion,
        dyn:'of Probe', health:8, traits:[], station:0, role:'none' };
      const bare = { loadout:{}, suppressHeadwear:true, tier:0, profession:'none' };
      function look(person, opts) {
        return FB.characterLook(person, year, s, Object.assign({}, bare, opts || {}));
      }
      function paint(person, w, h, opts) {
        const target = canvas(w, h);
        FB.paintPortrait(target, person, year, Object.assign({ state:s }, bare, opts || {}));
        return pixelHash(target);
      }
      const groomed = { hairStyle:'probeHair', beardKind:'long', beardCut:'probeBeard' };
      const probeLook = look(man, { appearance:groomed });
      const savedLook = look(Object.assign({}, man, { appearance:groomed }));
      const unknownLook = look(man, { appearance:{ hairStyle:'unregisteredProbeHair',
        beardKind:'full', beardCut:'unregisteredProbeCut' } });
      out.normalized = {
        option:[probeLook.hairStyle, probeLook.beardKind, probeLook.beardCut],
        saved:[savedLook.hairStyle, savedLook.beardKind, savedLook.beardCut],
        unknownHair:unknownLook.hairStyle === 'unregisteredProbeHair',
        unknownCut:unknownLook.beardCut === 'unregisteredProbeCut',
        keyDiffers:FB.characterVisualKey(s, man, Object.assign({ appearance:groomed }, bare)) !==
          FB.characterVisualKey(s, man, Object.assign({ appearance:{ hairStyle:'crop',
            beardKind:'long', beardCut:'natural' } }, bare))
      };
      calls.length = 0;
      /* A large direct render also paints the hair sheen layer. */
      const plainHash = paint(man, 384, 432, { appearance:{ hairStyle:'crop', beardKind:'long', beardCut:'natural' } });
      const probeHash = paint(man, 384, 432, { appearance:groomed });
      const bustCalls = calls.slice();
      calls.length = 0;
      paint(man, 40, 45, { appearance:groomed });
      const iconCalls = calls.slice();
      out.painted = {
        differs:plainHash !== probeHash,
        bust:['hair:back', 'hair:shadow', 'hair:front', 'hair:sheen', 'beard:beard', 'beard:moustache']
          .map(function (layer) { return bustCalls.indexOf(layer) >= 0; }),
        icon:['hair:back:icon', 'hair:front:icon', 'beard:beard:icon']
          .map(function (layer) { return iconCalls.indexOf(layer) >= 0; }),
        noKit:bustCalls.concat(iconCalls).filter(function (call) { return /no-kit/.test(call); })
      };

      /* A test wardrobe named by the campaign era dresses in registered shapes. */
      const savedCostume = FBDATA.eras[era].costume;
      FBDATA.wardrobes.probe_wardrobe = {
        garments:[{ garment:'probeGarment', color:[90, 60, 40] }],
        headwear:[{ headwear:'probeHat' }]
      };
      FBDATA.cultures.probe_culture = { name:'Probe Culture', tradition:'other', dyn:'of_place',
        appearance:{ tone:1, fair:0, red:0, hair:{ style:'probeHair', sex:'m', above:-1 } },
        male:['Probe'], female:['Probe'] };
      FB.invalidateCultureData();
      const faithId = Object.keys(FBDATA.religions).filter(function (id) {
        const def = FBDATA.religions[id];
        return def && def.properties && typeof def.properties === 'object' && !Array.isArray(def.properties);
      })[0];
      const savedProperties = FBDATA.religions[faithId].properties;
      try {
        FBDATA.eras[era].costume = 'probe_wardrobe';
        /* A culture no wardrobe dresses entry names, so the era's wardrobe
           dresses them. */
        const dressed = Object.assign({}, man, { era:era, born:837, appearance:groomed,
          culture:'probe_culture' });
        const dressOpts = { loadout:{}, tier:0, profession:'none' };
        const dressLook = FB.characterLook(dressed, 867, preview, dressOpts);
        calls.length = 0;
        const bust = canvas(96, 108);
        FB.paintPortrait(bust, dressed, 867, Object.assign({ state:preview }, dressOpts));
        const figure = canvas(192, 360);
        FB.paintPaperDoll(figure, dressed, preview, dressOpts);
        const tended = FB.characterLook(Object.assign({}, man, { id:'probe-tended', born:837,
          culture:'probe_culture', religion:'catholic' }), 867, preview, bare);
        out.dressed = {
          wardrobe:dressLook.wardrobe, garment:dressLook.cloth.kind, headwear:dressLook.headwear,
          variant:['plain', 'tall'].indexOf(dressLook.headwearVariant) >= 0,
          coversHair:dressLook.coversHair,
          layers:['garment:shoulders', 'garment:figure', 'headwear:back', 'headwear:front']
            .map(function (layer) { return calls.indexOf(layer) >= 0; }),
          hairHidden:calls.indexOf('hair:front') < 0,
          tendency:tended.hairStyle
        };
        FBDATA.religions[faithId].properties = Object.assign({}, savedProperties, {
          attire:Object.assign({}, savedProperties.attire || {}, { beard:{ min:.5, cuts:['probeBeard'] } })
        });
        const accepted = FB.validateWardrobeData();
        FBDATA.religions[faithId].properties = Object.assign({}, savedProperties, {
          attire:Object.assign({}, savedProperties.attire || {}, { beard:{ min:.5, cuts:['unregisteredProbeCut'] } })
        });
        FBDATA.wardrobes.probe_unknown = {
          garments:[{ garment:'unregisteredProbeGarment', color:[1, 2, 3] }],
          headwear:[{ headwear:'unregisteredProbeHat' }]
        };
        const refused = FB.validateWardrobeData();
        out.validated = {
          accepted:accepted,
          refusedGarment:refused.some(function (e) { return /unregisteredProbeGarment/.test(e); }),
          refusedHeadwear:refused.some(function (e) { return /unregisteredProbeHat/.test(e); }),
          refusedFaith:refused.some(function (e) { return e.indexOf(faithId) >= 0; }),
          refusedCount:refused.length
        };
      } finally {
        FBDATA.eras[era].costume = savedCostume;
        FBDATA.religions[faithId].properties = savedProperties;
        delete FBDATA.wardrobes.probe_wardrobe;
        delete FBDATA.wardrobes.probe_unknown;
        delete FBDATA.cultures.probe_culture;
        FB.invalidateCultureData();
      }

      /* Item art: a definition naming a registered kind is accepted and painted. */
      FBDATA.items.probe_item = { name:'Probe Item', icon:'✦', rarity:'common', value:1,
        unique:false, slot:'hand', ageMin:0, art:{ kind:'probeArt', metals:['#aabbcc'] } };
      FBDATA.items.probe_unknown_item = { name:'Probe Unknown', icon:'✦', rarity:'common', value:1,
        unique:false, slot:'hand', ageMin:0, art:{ kind:'unregisteredProbeArt', metals:['#aabbcc'] } };
      try {
        const eraArt = {}; eraArt[era] = { kind:'probeArt' };
        calls.length = 0;
        const registered = canvas(64, 64), unknown = canvas(64, 64);
        FB.paintItem(registered, s, { defId:'probe_item', visualSeed:7, quality:'plain' });
        FB.paintItem(unknown, s, { defId:'probe_unknown_item', visualSeed:7, quality:'plain' });
        const itemCalls = calls.slice();
        calls.length = 0;
        FB.paintPaperDoll(canvas(192, 360), man, s, { tier:0, profession:'none', suppressHeadwear:true,
          loadout:{ rightHand:{ defId:'probe_item', visualSeed:7, quality:'plain' } } });
        out.item = {
          fault:FB.itemPresentationFault(Object.assign({}, FBDATA.items.probe_item, { artEras:eraArt })),
          painted:itemCalls.filter(function (call) { return call === 'itemArt:art'; }).length,
          differs:pixelHash(registered) !== pixelHash(unknown),
          figure:calls.indexOf('itemArt:art') >= 0
        };
      } finally {
        delete FBDATA.items.probe_item;
        delete FBDATA.items.probe_unknown_item;
      }

      /* Barber: registered styles are choices with their labels. */
      const me = s.chars[s.player.charId];
      me.sex = 'm'; me.born = year - 30; delete me.appearance;
      s.player.gold = 1000;
      const options = FB.barberOptions(s, me.id);
      function choice(list, id) {
        return list.filter(function (row) { return row.id === id; })[0] || null;
      }
      const status = FB.barberStatus(s, me.id, { hairStyle:'probeHair', beardFamily:'beard',
        beardStyle:'shape:probeBeard' });
      me.appearance = { hairStyle:'probeHair', beardKind:'full', beardCut:'probeBeard' };
      const savedChoice = FB.barberOptions(s, me.id).current;
      out.barber = {
        hair:choice(options.hair, 'probeHair'),
        cut:choice(options.beardCuts, 'probeBeard'),
        style:choice(options.beardStyles, 'shape:probeBeard'),
        builtInFirst:options.hair[0].id === 'crop' && options.beardStyles[0].id === 'clean',
        status:status.code === 'invalid_selection' ? 'invalid' : 'valid',
        selection:status.selection,
        appearance:status.appearance,
        current:savedChoice
      };

      added.forEach(function (row) { shapes.unregister(row[0], row[1]); });
      const after = FB.barberOptions(s, me.id);
      out.unregistered = {
        ids:added.every(function (row) { return shapes.ids(row[0]).indexOf(row[1]) < 0; }),
        lists:FB.PORTRAIT_HAIR_STYLES.indexOf('probeHair') < 0 &&
          FB.PORTRAIT_BEARD_CUTS.indexOf('probeBeard') < 0,
        barber:!choice(after.hair, 'probeHair') && !choice(after.beardStyles, 'shape:probeBeard'),
        savedFallsBack:FB.characterLook(me, year, s, bare).hairStyle !== 'probeHair'
      };
      out.rngUnchanged = JSON.stringify(FB.getRngState()) === rngBefore;
      return out;
    });
    expect(result.rejected).toEqual([
      'is already drawn by the painter.',
      'is already registered.',
      'is already drawn by the painter.',
      'needs a letter followed by letters, digits or underscores.',
      'names an unknown shape table.',
      'needs a label function returning routed display text.',
      'has an unknown barber family.'
    ]);
    expect(result.lists).toEqual({ hair:true, beard:true, known:[true, true, true, true, true],
      labels:['Probe hair', 'Probe art'] });
    expect(result.normalized).toEqual({
      option:['probeHair', 'long', 'probeBeard'], saved:['probeHair', 'long', 'probeBeard'],
      unknownHair:false, unknownCut:false, keyDiffers:true
    });
    expect(result.painted).toEqual({ differs:true, bust:[true, true, true, true, true, true],
      icon:[true, true, true], noKit:[] });
    expect(result.dressed).toEqual({ wardrobe:'probe_wardrobe', garment:'probeGarment', headwear:'probeHat',
      variant:true, coversHair:true, layers:[true, true, true, true], hairHidden:true, tendency:'probeHair' });
    expect(result.validated).toEqual({ accepted:[], refusedGarment:true, refusedHeadwear:true,
      refusedFaith:true, refusedCount:3 });
    expect(result.item).toEqual({ fault:null, painted:1, differs:true, figure:true });
    expect(result.barber).toEqual({
      hair:{ id:'probeHair', label:'Probe hair' },
      cut:{ id:'probeBeard', label:'Probe beard' },
      style:{ id:'shape:probeBeard', family:'beard', label:'Probe beard' },
      builtInFirst:true,
      status:'valid',
      selection:{ hairStyle:'probeHair', beardKind:'full', beardCut:'probeBeard',
        beardFamily:'beard', beardStyle:'shape:probeBeard' },
      appearance:{ hairStyle:'probeHair', beardKind:'full', beardCut:'probeBeard' },
      current:{ hairStyle:'probeHair', beardKind:'full', beardCut:'probeBeard',
        beardFamily:'beard', beardStyle:'shape:probeBeard' }
    });
    expect(result.unregistered).toEqual({ ids:true, lists:true, barber:true, savedFallsBack:true });
    expect(result.rngUnchanged).toBe(true);
  });

/* The current painter and a rebuild with every registry consult reverted
   run in fresh contexts at the same time and must paint the same pixels. */
async function fixedIdentityHashes(browser, testInfo, rebuilt) {
  const context = await browser.newContext(), page = await context.newPage();
  const guard = installPageGuards(page);
  try {
    if (rebuilt) {
      const text = registryFreePortrait();
      await page.route('**/js/portrait.js', function (route) {
        return route.fulfill({ contentType:'application/javascript', body:text });
      });
    }
    await openTitle(page, testInfo);
    await prepareGameContent(page);
    await loadFigureFiles(page);
    const hashes = await page.evaluate(paintFixedIdentities, !rebuilt);
    expect(guard.faults).toEqual([]);
    return hashes;
  } finally { await context.close(); }
}

test('with no shape in use the painter paints the same pixels as without the registry',
  async function ({ browser }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'Source interception uses the served project.');
    const results = await Promise.all([false, true].map(function (rebuilt) {
      return fixedIdentityHashes(browser, testInfo, rebuilt);
    }));
    const current = results[0], reference = results[1];
    expect(Object.keys(current).length).toBe(47);
    expect(Object.keys(current).every(function (key) { return current[key] !== 0; })).toBe(true);
    expect(current['parity-a:96x108']).not.toBe(current['parity-e:96x108']);
    expect(current).toEqual(reference);
  });
