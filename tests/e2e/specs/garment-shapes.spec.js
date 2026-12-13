'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_garments.js',
  'data/figure_kinds.js',
  'js/items.js',
  'js/mods.js',
  'data/wardrobes.js',
  'data/eras.js',
  'data/cultures.js',
  'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openGameWithMods } = require('../support/figure-files');
const { gameRoot, scanSource } = require('../support/source-literals');

test.describe.configure({ mode:'parallel' });

/* The shapes js/portrait_garments.js registers, with their routed English
   labels and declared registry fields. */
const GARMENTS = [
  { id:'dalmatica', label:'Dalmatica', length:'floor' },
  { id:'chlamys', label:'Chlamys', length:'floor' },
  { id:'loros', label:'Loros', length:'floor' },
  { id:'qaba', label:'Qaba', length:'knee' },
  { id:'caftan', label:'Steppe caftan', length:'knee' },
  { id:'durraa', label:'Durra’a', length:'floor' },
  { id:'apronDress', label:'Apron dress', length:'floor' },
  { id:'shamma', label:'Shamma', length:'floor' }
];
const HEADWEAR = [
  { id:'qalansuwa', label:'Qalansuwa', variants:['wrapped', 'tall'], coversHair:true, rise:26, sex:'m' },
  { id:'pointedCap', label:'Pointed cap', variants:['brimmed', 'flapped'], coversHair:false, rise:25, sex:'m' },
  { id:'templeRings', label:'Temple rings', variants:['band', 'beaded'], coversHair:false, rise:6, sex:'f' },
  { id:'maphorion', label:'Maphorion', variants:['bordered', 'fringed'], coversHair:true, rise:9, sex:'f' }
];
const SHAPE_IDS = { garments:GARMENTS.map(function (row) { return row.id; }),
  headwear:HEADWEAR.map(function (row) { return row.id; }) };

function fixtureText(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'authoring',
    'garment-shapes-' + name + '.json'), 'utf8');
}

/* Installs a page-side harness: every registered shape of this file logs
   the layers it paints, a test-only culture keeps grooming independent of
   regional look data, and dress() points the stateless 867 preview's era
   costume at a test wardrobe, as the wardrobe specs do. Each case runs in
   its own fresh page. */
function installHarness(ids) {
  const preview = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
  const era = FB.campaignEra(preview);
  const calls = [];
  function wrap(table, id) {
    const record = FB.portraitShapes.get(table, id);
    const paint = record.paint;
    record.paint = function (ctx, part) {
      calls.push(table + ':' + id + ':' + part.layer + (part.quality && part.quality.icon ? ':icon' : ''));
      return paint.call(this, ctx, part);
    };
  }
  ids.garments.forEach(function (id) { wrap('garment', id); });
  ids.headwear.forEach(function (id) { wrap('headwear', id); });
  FBDATA.cultures.garment_shape_culture = { name:'Garment Shape Sitters', tradition:'other', dyn:'of_place',
    appearance:{ tone:1.6, fair:.2, red:.05 }, male:['Sitter'], female:['Sitter'] };
  FB.invalidateCultureData();
  const SIZES = { bust:[96, 108], icon:[40, 45], large:[192, 216], figure:[192, 360] };
  function hash(canvas) {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  }
  /* Every picture is a cold render from a cleared cache, so each compact
     bust lands in the same atlas cell. */
  function paint(c, size, opts) {
    FB.clearPortraitCache();
    const target = document.createElement('canvas');
    target.width = SIZES[size][0]; target.height = SIZES[size][1];
    if (size === 'figure') FB.paintPaperDoll(target, c, preview, Object.assign({}, opts));
    else FB.paintPortrait(target, c, 867, Object.assign({ state:preview }, opts));
    return hash(target);
  }
  window.__garmentShapes = {
    preview:preview,
    calls:calls,
    sizes:Object.keys(SIZES),
    person:function (key, sex, age) {
      return { id:'garment-shape-' + key, name:'Sitter ' + key, sex:sex, born:867 - age,
        culture:'garment_shape_culture', religion:'catholic', dyn:'of Sitters', health:8,
        traits:[], station:0, role:'none' };
    },
    dress:function (wardrobe) {
      if (typeof wardrobe === 'string') FBDATA.eras[era].costume = wardrobe;
      else {
        FBDATA.wardrobes.garment_shape_probe = wardrobe;
        FBDATA.eras[era].costume = 'garment_shape_probe';
      }
    },
    paint:paint,
    /* Paints twice; both are cold renders and must give the same pixels. */
    twice:function (c, size, opts) {
      const first = paint(c, size, opts);
      const second = paint(c, size, opts);
      return { first:first, second:second, cold:FB.portraitCacheStats().coldRenders };
    },
    layers:function () {
      const seen = {};
      calls.forEach(function (call) { seen[call] = true; });
      calls.length = 0;
      return Object.keys(seen).sort();
    }
  };
}

test('regional garments and headwear register with routed labels and name no content id',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const text = fs.readFileSync(path.join(gameRoot, 'js', 'portrait_garments.js'), 'utf8')
      .replace(/\r\n/g, '\n');
    const scan = scanSource(text);
    const result = await page.evaluate(function (input) {
      const shapes = FB.portraitShapes;
      function row(table, id) {
        const record = shapes.get(table, id);
        if (!record) return null;
        const out = { id:id, known:shapes.known(table, id), label:shapes.label(table, id),
          listed:shapes.ids(table).indexOf(id) >= 0 };
        if (table === 'garment') out.length = record.shape.length;
        else {
          out.variants = record.variants;
          out.coversHair = record.coversHair;
          out.rise = record.rise;
        }
        return out;
      }
      return {
        garments:input.garments.map(function (id) { return row('garment', id); }),
        headwear:input.headwear.map(function (id) { return row('headwear', id); }),
        contentIds:Object.keys(FBDATA.cultures).concat(Object.keys(FBDATA.religions),
          Object.keys(FBDATA.bookmarks), Object.keys(FBDATA.cultureTraditions || {}),
          Object.keys(FBDATA.traits || {}), Object.keys(FBDATA.wardrobes))
      };
    }, SHAPE_IDS);
    expect(result.garments).toEqual(GARMENTS.map(function (row) {
      return { id:row.id, known:true, label:row.label, listed:true, length:row.length };
    }));
    expect(result.headwear).toEqual(HEADWEAR.map(function (row) {
      return { id:row.id, known:true, label:row.label, listed:true, variants:row.variants,
        coversHair:row.coversHair, rise:row.rise };
    }));
    /* Every label is routed display text written where it registers. */
    GARMENTS.concat(HEADWEAR).forEach(function (row) {
      expect(text, 'routed label of ' + row.id)
        .toContain("'" + row.id + "', function () { return FB.T('" + row.label + "'); }");
    });
    /* Painters draw from wardrobe colors and identity only: no content id,
       rank comparison, gameplay RNG or culture and faith test. */
    const named = scan.literals.filter(function (row) {
      return result.contentIds.indexOf(row.value) >= 0;
    }).map(function (row) { return row.line + ': ' + row.value; });
    expect(named).toEqual([]);
    const code = scan.maskedLines.join('\n');
    expect(code).not.toMatch(/Math\.random|FB\.rng|FB\.ri\b|FB\.pick|FB\.state\b/);
    expect(code).not.toMatch(/\.tier\b|\.culture\b|\.faith\b|\.religion\b|start\.id/);
  });

for (const group of [GARMENTS.slice(0, 4), GARMENTS.slice(4)]) {
  test('garments ' + group.map(function (row) { return row.id; }).join(', ') +
    ' paint the same at every size and give way to worn body gear',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHarness, SHAPE_IDS);
    const result = await page.evaluate(function (ids) {
      const H = window.__garmentShapes;
      const sitters = [H.person('man', 'm', 34), H.person('woman', 'f', 30)];
      const opts = { tier:0, profession:'none', loadout:{} };
      const mail = Object.assign({}, opts, { loadout:{ body:{ defId:'knightly_mail', visualSeed:21, quality:'plain' } } });
      const jack = Object.assign({}, opts, { loadout:{ body:{ defId:'padded_jack', visualSeed:22, quality:'plain' } } });
      function wardrobe(garment) {
        return { garments:[{ garment:garment, color:[96, 58, 72] }],
          trim:[{ color:[198, 160, 74] }], fur:[{ color:[96, 78, 60] }] };
      }
      H.dress(wardrobe('tunic'));
      const plain = sitters.map(function (c) {
        return { bust:H.paint(c, 'bust', opts), large:H.paint(c, 'large', opts),
          figure:H.paint(c, 'figure', opts), jackBust:H.paint(c, 'bust', jack),
          jackFigure:H.paint(c, 'figure', jack) };
      });
      H.layers();
      const out = {};
      ids.forEach(function (id) {
        H.dress(wardrobe(id));
        out[id] = sitters.map(function (c, i) {
          const look = FB.characterLook(c, 867, H.preview, opts);
          const painted = {};
          H.sizes.forEach(function (size) { painted[size] = H.twice(c, size, opts); });
          const layers = H.layers();
          /* A mail hauberk is an over kind: it is worn over the garment,
             which still paints beneath it and leaves the sleeves to the
             mail. A padded jack replaces the garment; only armour also
             shortens the hem, so on the figure the jack keeps a floor
             garment's length. */
          H.paint(c, 'bust', mail);
          H.paint(c, 'figure', mail);
          const under = H.layers();
          const worn = [H.paint(c, 'bust', jack) === plain[i].jackBust,
            H.paint(c, 'figure', jack) === plain[i].jackFigure];
          return {
            garment:look.cloth.kind,
            steady:H.sizes.filter(function (size) {
              return painted[size].first === painted[size].second && painted[size].cold === 1;
            }),
            differs:['bust', 'large', 'figure'].filter(function (size) {
              return painted[size].first !== plain[i][size];
            }),
            layers:layers,
            under:under,
            worn:worn,
            wornLayers:H.layers()
          };
        });
      });
      return out;
    }, group.map(function (row) { return row.id; }));
    group.forEach(function (row) {
      const expected = {
        garment:row.id,
        steady:['bust', 'icon', 'large', 'figure'],
        differs:['bust', 'large', 'figure'],
        layers:['garment:' + row.id + ':figure', 'garment:' + row.id + ':shoulders',
          'garment:' + row.id + ':shoulders:icon', 'garment:' + row.id + ':sleeves'],
        under:['garment:' + row.id + ':figure', 'garment:' + row.id + ':shoulders'],
        worn:[true, row.length === 'knee'],
        wornLayers:[]
      };
      expect(result[row.id], row.id).toEqual([expected, expected]);
    });
  });
}

test('headwear paints the same at every size in each variant and gives way to an equipped head item',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHarness, SHAPE_IDS);
    const result = await page.evaluate(function (rows) {
      const H = window.__garmentShapes;
      const opts = { tier:0, profession:'none', loadout:{} };
      const helm = Object.assign({}, opts, { loadout:{ head:{ defId:'nasal_helm', visualSeed:31, quality:'plain' } } });
      function wardrobe(headwear) {
        const out = { garments:[{ garment:'tunic', color:[96, 58, 72] }],
          trim:[{ color:[198, 160, 74] }], fur:[{ color:[96, 78, 60] }] };
        if (headwear) out.headwear = [{ headwear:headwear }];
        return out;
      }
      const out = {};
      rows.forEach(function (row) {
        H.dress(wardrobe(row.id));
        /* the variant follows identity: take the first sitter wearing each */
        const sitters = {};
        for (let i = 0; i < 64 && Object.keys(sitters).length < row.variants.length; i++) {
          const c = H.person(row.id + '-' + i, row.sex, 36);
          const variant = FB.characterLook(c, 867, H.preview, opts).headwearVariant;
          if (!sitters[variant]) sitters[variant] = c;
        }
        out[row.id] = row.variants.map(function (variant) {
          const c = sitters[variant];
          if (!c) return { variant:variant, found:false };
          H.dress(wardrobe(''));
          const bare = {};
          H.sizes.forEach(function (size) { bare[size] = H.paint(c, size, opts); });
          const bareHelm = [H.paint(c, 'bust', helm), H.paint(c, 'figure', helm)];
          H.dress(wardrobe(row.id));
          const look = FB.characterLook(c, 867, H.preview, opts);
          H.layers();
          const painted = {};
          H.sizes.forEach(function (size) { painted[size] = H.twice(c, size, opts); });
          const layers = H.layers();
          const helmed = [H.paint(c, 'bust', helm) === bareHelm[0], H.paint(c, 'figure', helm) === bareHelm[1]];
          return {
            variant:variant, found:true, headwear:look.headwear, coversHair:look.coversHair,
            steady:H.sizes.filter(function (size) {
              return painted[size].first === painted[size].second && painted[size].cold === 1;
            }),
            differs:H.sizes.filter(function (size) { return painted[size].first !== bare[size]; }),
            layers:layers,
            helmed:helmed,
            helmLayers:H.layers()
          };
        });
      });
      return out;
    }, HEADWEAR);
    HEADWEAR.forEach(function (row) {
      /* The painter consults registered headwear behind the head and in
         front of it; only the maphorion draws anything behind. */
      const layers = ['headwear:' + row.id + ':back', 'headwear:' + row.id + ':back:icon',
        'headwear:' + row.id + ':front', 'headwear:' + row.id + ':front:icon'];
      expect(result[row.id], row.id).toEqual(row.variants.map(function (variant) {
        return {
          variant:variant, found:true, headwear:row.id, coversHair:row.coversHair,
          steady:['bust', 'icon', 'large', 'figure'],
          differs:['bust', 'icon', 'large', 'figure'],
          layers:layers,
          helmed:[true, true],
          helmLayers:[]
        };
      }));
    });
  });

test('two imported mod wardrobes dress their sitters in the regional shapes',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixtureText('east'), fixtureText('south')]);
    await page.evaluate(installHarness, SHAPE_IDS);
    const result = await page.evaluate(function () {
      const H = window.__garmentShapes;
      const sitters = [['man', 'm', 30], ['elder', 'm', 50], ['old', 'm', 66],
        ['woman', 'f', 25], ['matron', 'f', 50]].map(function (row) {
        return H.person(row[0], row[1], row[2]);
      });
      const opts = { tier:0, profession:'none', loadout:{} };
      const out = { errors:FB.validateWardrobeData(), dressed:{} };
      ['garment_shapes_east', 'garment_shapes_south'].forEach(function (id) {
        out.dressed[id] = { declared:!!FBDATA.wardrobes[id] };
        H.dress(id);
        out.dressed[id].sitters = sitters.map(function (c) {
          const look = FB.characterLook(c, 867, H.preview, opts);
          H.layers();
          H.paint(c, 'bust', opts);
          H.paint(c, 'figure', opts);
          return [look.wardrobe, look.cloth.kind, look.headwear, H.layers()];
        });
      });
      return out;
    });
    function sitter(wardrobe, garment, headwear) {
      const layers = ['garment:' + garment + ':figure', 'garment:' + garment + ':shoulders',
        'garment:' + garment + ':sleeves'];
      if (headwear !== 'none') {
        layers.push('headwear:' + headwear + ':back', 'headwear:' + headwear + ':front');
      }
      return [wardrobe, garment, headwear, layers.sort()];
    }
    expect(result.errors).toEqual([]);
    expect(result.dressed).toEqual({
      garment_shapes_east:{ declared:true, sitters:[
        sitter('garment_shapes_east', 'caftan', 'pointedCap'),
        sitter('garment_shapes_east', 'chlamys', 'pointedCap'),
        sitter('garment_shapes_east', 'loros', 'pointedCap'),
        sitter('garment_shapes_east', 'apronDress', 'templeRings'),
        sitter('garment_shapes_east', 'dalmatica', 'maphorion')
      ] },
      garment_shapes_south:{ declared:true, sitters:[
        sitter('garment_shapes_south', 'qaba', 'none'),
        sitter('garment_shapes_south', 'durraa', 'qalansuwa'),
        sitter('garment_shapes_south', 'durraa', 'qalansuwa'),
        sitter('garment_shapes_south', 'shamma', 'none'),
        sitter('garment_shapes_south', 'shamma', 'maphorion')
      ] }
    });
  });
