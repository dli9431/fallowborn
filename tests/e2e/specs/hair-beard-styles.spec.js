'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/portrait.js',
  'js/portrait_styles.js',
  'js/items.js',
  'js/ui_modals.js',
  'js/mods.js',
  'js/world.js',
  'js/save.js',
  'js/save_v4.js',
  'data/cultures.js',
  'data/eras.js',
  'data/wardrobes.js',
  'data/looks.js',
  'data/looks_west.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { openGameWithMods } = require('../support/game/stored-mod');
const { loadFigureFiles } = require('../support/figure-files');
const steppeMod = require('../fixtures/authoring/looks-styles-steppe.json');
const plaitMod = require('../fixtures/authoring/looks-styles-plait.json');

test.describe.configure({ mode:'parallel' });

const HAIR = [
  ['shortFringe', 'Short fringe'],
  ['forelock', 'Shaved head with forelock'],
  ['shavedHead', 'Shaved head'],
  ['steppeBraids', 'Steppe braids'],
  ['roundBob', 'Rounded bob'],
  ['longTiedBack', 'Long hair tied back'],
  ['curledLocks', 'Curled locks'],
  ['partedLoose', 'Parted and loose'],
  ['lowBun', 'Low bun'],
  ['singlePlait', 'Single plait'],
  ['manyBraids', 'Many braids'],
  ['earCoils', 'Coiled side braids']
];
/* id, label, barber family, barber length */
const BEARD = [
  ['moustacheLong', 'Long drooping moustache', 'moustache', 'short'],
  ['steppeTuft', 'Moustache and chin tuft', 'goatee', 'short'],
  ['braidedBeard', 'Braided beard', 'beardMoustache', 'full'],
  ['pointedBeard', 'Long pointed beard', 'beardMoustache', 'long'],
  ['curledBeard', 'Curled beard', 'beardMoustache', 'full'],
  ['flowingBeard', 'Long flowing beard', 'beardMoustache', 'long']
];
const HAIR_IDS = HAIR.map(function (row) { return row[0]; });
const BEARD_IDS = BEARD.map(function (row) { return row[0]; });

async function startGame(page, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
}

test('the period hair styles and beard cuts register with routed labels and barber lengths',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const shapes = FB.portraitShapes, translate = FB.T, routed = [];
      let labels;
      FB.T = function (text, params) { routed.push(text); return translate(text, params); };
      try {
        labels = {
          hair:input.hair.map(function (id) { return shapes.label('hair', id); }),
          beard:input.beard.map(function (id) { return shapes.label('beard', id); })
        };
      } finally { FB.T = translate; }
      return {
        ids:{ hair:shapes.ids('hair'), beard:shapes.ids('beard') },
        labels:labels,
        routed:routed,
        barber:input.beard.map(function (id) {
          const record = shapes.get('beard', id);
          return [record.family, record.kind];
        }),
        rise:input.hair.filter(function (id) { return shapes.get('hair', id).rise !== undefined; })
          .map(function (id) { return [id, shapes.get('hair', id).rise]; }),
        known:input.hair.every(function (id) { return shapes.known('hair', id); }) &&
          input.beard.every(function (id) { return shapes.known('beard', id); }),
        lists:{
          hair:FB.PORTRAIT_HAIR_STYLES.slice(-input.hair.length),
          beard:FB.PORTRAIT_BEARD_CUTS.slice(-input.beard.length),
          builtInHair:FB.PORTRAIT_HAIR_STYLES.length - input.hair.length,
          builtInBeard:FB.PORTRAIT_BEARD_CUTS.length - input.beard.length
        },
        wardrobeFaults:FB.validateWardrobeData()
      };
    }, { hair:HAIR_IDS, beard:BEARD_IDS });
    expect(result.ids).toEqual({ hair:HAIR_IDS, beard:BEARD_IDS });
    expect(result.labels).toEqual({
      hair:HAIR.map(function (row) { return row[1]; }),
      beard:BEARD.map(function (row) { return row[1]; })
    });
    expect(result.routed).toEqual(HAIR.concat(BEARD).map(function (row) { return row[1]; }));
    expect(result.barber).toEqual(BEARD.map(function (row) { return [row[2], row[3]]; }));
    expect(result.rise).toEqual([['roundBob', 7]]);
    expect(result.known).toBe(true);
    expect(result.lists).toEqual({ hair:HAIR_IDS, beard:BEARD_IDS, builtInHair:11, builtInBeard:19 });
    expect(result.wardrobeFaults).toEqual([]);
  });

/* Shared page helpers: a stateless 867 preview whose era wardrobe a case may
   swap for one that wears a cap or a veil, pixel hashes, and a spy on the
   registered painters that records which layers each render reached. */
function paintingHarness() {
  window.__stylesHarness = function (subject) {
    const shapes = FB.portraitShapes;
    const preview = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
    const era = FB.campaignEra(preview);
    const player = FB.state.chars[FB.state.player.charId];
    /* A culture no wardrobe dresses entry names, so the era wardrobe a case
       swaps in dresses the subject. */
    FBDATA.cultures.styles_plain = { name:'Styles Plain', tradition:'other', dyn:'of_place',
      appearance:{ tone:1, fair:.2, red:.05 }, male:['Plain'], female:['Plain'] };
    FB.invalidateCultureData();
    const person = Object.assign({ id:'styles-subject', name:'Styles Subject', born:837, era:era,
      culture:'styles_plain', religion:player.religion, dyn:'of Styles', health:8, traits:[],
      station:0, role:'none' }, subject);
    const calls = [], spies = [];
    function spy(table, id) {
      const record = shapes.get(table, id), paint = record.paint;
      record.paint = function (ctx, part) {
        const q = part.quality || {};
        calls.push(id + ':' + part.layer + (q.icon ? ':icon' : '') + (q.rich ? ':rich' : ''));
        return paint.call(this, ctx, part);
      };
      spies.push(function () { record.paint = paint; });
    }
    function pixelHash(canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let hash = 2166136261, opaque = 0;
      for (let i = 0; i < data.length; i++) {
        hash ^= data[i]; hash = Math.imul(hash, 16777619);
        if ((i & 3) === 3 && data[i]) opaque++;
      }
      return opaque ? hash >>> 0 : 0;
    }
    const errors = [];
    /* One cold render: its hash and the registered layers it reached. Each
       render starts from an empty cache so a compact portrait always paints
       into the same first atlas cell: cells at other offsets can round edge
       anti-aliasing differently, and the hashes must compare drawings only. */
    function render(size, appearance, extra, label) {
      const canvas = document.createElement('canvas');
      canvas.width = size[0]; canvas.height = size[1];
      const opts = Object.assign({ state:preview, loadout:{}, tier:0, profession:'none',
        suppressHeadwear:true, appearance:appearance }, extra || {});
      calls.length = 0;
      FB.clearPortraitCache();
      try {
        if (size[2] === 'figure') FB.paintPaperDoll(canvas, person, preview, opts);
        else FB.paintPortrait(canvas, person, 867, opts);
      } catch (error) {
        errors.push(label + ' ' + size.join('x') + ': ' + error.message);
        return { hash:-1, calls:[] };
      }
      return { hash:pixelHash(canvas), calls:calls.slice() };
    }
    function look(appearance, extra) {
      return FB.characterLook(person, 867, preview, Object.assign({ loadout:{}, tier:0,
        profession:'none', suppressHeadwear:true, appearance:appearance }, extra || {}));
    }
    /* Dresses the preview era in a copy of its wardrobe that wears one
       headwear kind; returns the restore. */
    function wear(kind) {
      const saved = FBDATA.eras[era].costume, base = FBDATA.wardrobes[saved] || {};
      FBDATA.wardrobes.styles_spec_headwear = Object.assign({}, base, { headwear:[{ headwear:kind }] });
      FBDATA.eras[era].costume = 'styles_spec_headwear';
      FB.clearPortraitCache();
      return function () {
        FBDATA.eras[era].costume = saved;
        delete FBDATA.wardrobes.styles_spec_headwear;
        FB.clearPortraitCache();
      };
    }
    /* Whether a render reached a registered layer, optionally with the icon
       or rich quality flag. */
    function reached(painted, id, layer, flag) {
      return painted.calls.some(function (call) {
        const parts = call.split(':');
        return parts[0] === id && parts[1] === layer && (!flag || parts.indexOf(flag) > 1);
      });
    }
    return { spy:spy, render:render, look:look, wear:wear, reached:reached, errors:errors,
      restore:function () { spies.forEach(function (undo) { undo(); }); } };
  };
}

const SIZES = [[40, 45, 'icon'], [96, 108, 'bust'], [384, 432, 'large'], [192, 360, 'figure']];

test('every hair style paints deterministically at icon, bust, large and figure size and under headwear',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    await loadFigureFiles(page);
    await page.evaluate(paintingHarness);
    const result = await page.evaluate(function (input) {
      const h = window.__stylesHarness({ sex:'f' });
      const styles = ['crop'].concat(input.hair);
      input.hair.forEach(function (id) { h.spy('hair', id); });
      const out = { sizes:{}, missing:[], unstable:[] };
      /* Every style at every size; the front layer must run with the icon
         style in an icon and with strand detail in a large render. */
      function pass() {
        const hashes = {};
        input.sizes.forEach(function (size) {
          hashes[size[2]] = styles.map(function (id) {
            const painted = h.render(size, { hairStyle:id }, null, id);
            if (id !== 'crop') {
              const want = size[2] === 'large' ? [['front', 'rich'], ['sheen', 'rich']]
                : size[2] === 'icon' ? [['front', 'icon']] : [['front', '']];
              want.forEach(function (layer) {
                if (!h.reached(painted, id, layer[0], layer[1])) {
                  out.missing.push(id + ' ' + size[2] + ' ' + layer.join(' '));
                }
              });
            }
            return painted.hash;
          });
        });
        return hashes;
      }
      try {
        const first = pass();
        FB.clearPortraitCache();
        const again = pass();
        input.sizes.forEach(function (size) {
          const row = first[size[2]];
          out.sizes[size[2]] = {
            blank:styles.filter(function (id, i) { return row[i] <= 0; }),
            likeCrop:input.hair.filter(function (id, i) { return row[i + 1] === row[0]; }),
            unique:new Set(row).size
          };
          styles.forEach(function (id, i) {
            if (again[size[2]][i] !== row[i]) out.unstable.push(id + ' ' + size[2]);
          });
        });
        out.looks = input.hair.filter(function (id) { return h.look({ hairStyle:id }).hairStyle !== id; });

        /* A cap sits over the hair: every style still paints its front
           layer under it and stays distinct from cropped hair. */
        let undo = h.wear('cap');
        try {
          const capLook = h.look({ hairStyle:'lowBun' }, { suppressHeadwear:false });
          const capped = {};
          [[96, 108, 'bust'], [192, 360, 'figure']].forEach(function (size) {
            capped[size[2]] = styles.map(function (id) {
              const painted = h.render(size, { hairStyle:id }, { suppressHeadwear:false }, id + ' cap');
              if (id !== 'crop' && !h.reached(painted, id, 'front')) out.missing.push(id + ' cap ' + size[2]);
              return painted.hash;
            });
          });
          out.cap = {
            headwear:capLook.headwear, covers:capLook.coversHair,
            likeCrop:input.hair.filter(function (id, i) {
              return capped.bust[i + 1] === capped.bust[0] || capped.figure[i + 1] === capped.figure[0];
            }),
            unique:new Set(capped.bust).size
          };
        } finally { undo(); }

        /* A veil covers the hair: no hair layer runs and every style
           paints exactly what cropped hair does. */
        undo = h.wear('veil');
        try {
          const veilLook = h.look({ hairStyle:'lowBun' }, { suppressHeadwear:false });
          let reached = 0;
          const veiled = styles.map(function (id) {
            const painted = h.render([96, 108, 'bust'], { hairStyle:id }, { suppressHeadwear:false }, id + ' veil');
            reached += painted.calls.length;
            return painted.hash;
          });
          out.veil = {
            headwear:veilLook.headwear, covers:veilLook.coversHair, reached:reached,
            blank:veiled[0] <= 0,
            unlikeCrop:input.hair.filter(function (id, i) { return veiled[i + 1] !== veiled[0]; })
          };
        } finally { undo(); }
      } finally { h.restore(); }
      out.errors = h.errors;
      return out;
    }, { hair:HAIR_IDS, sizes:SIZES });
    expect(result.errors).toEqual([]);
    const total = HAIR_IDS.length + 1;
    expect(result.sizes).toEqual({
      icon:{ blank:[], likeCrop:[], unique:total },
      bust:{ blank:[], likeCrop:[], unique:total },
      large:{ blank:[], likeCrop:[], unique:total },
      figure:{ blank:[], likeCrop:[], unique:total }
    });
    expect(result.missing).toEqual([]);
    expect(result.unstable).toEqual([]);
    expect(result.looks).toEqual([]);
    expect(result.cap).toEqual({ headwear:'cap', covers:false, likeCrop:[], unique:total });
    expect(result.veil).toEqual({ headwear:'veil', covers:true, reached:0, blank:false, unlikeCrop:[] });
  });

test('every beard cut paints deterministically at each size, length and under headwear',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    await loadFigureFiles(page);
    await page.evaluate(paintingHarness);
    const result = await page.evaluate(function (input) {
      const h = window.__stylesHarness({ sex:'m', born:827 });
      input.beard.forEach(function (row) { h.spy('beard', row[0]); });
      const out = { sizes:{}, missing:[], unstable:[], lengths:{}, stubble:{} };
      function groom(cut, kind) { return { hairStyle:'crop', beardKind:kind, beardCut:cut }; }
      /* Each cut at its barber length at every size, after a clean face. */
      function pass() {
        const hashes = {};
        input.sizes.forEach(function (size) {
          const clean = h.render(size, groom('natural', 'none'), null, 'clean').hash;
          hashes[size[2]] = [clean].concat(input.beard.map(function (row) {
            const painted = h.render(size, groom(row[0], row[1]), null, row[0]);
            ['beard', 'moustache'].forEach(function (layer) {
              const flag = size[2] === 'icon' ? 'icon' : size[2] === 'large' ? 'rich' : '';
              if (!h.reached(painted, row[0], layer, flag)) out.missing.push(row[0] + ' ' + size[2] + ' ' + layer);
            });
            return painted.hash;
          }));
        });
        return hashes;
      }
      try {
        const first = pass();
        FB.clearPortraitCache();
        const again = pass();
        input.sizes.forEach(function (size) {
          const row = first[size[2]];
          out.sizes[size[2]] = {
            blank:row.filter(function (hash) { return hash <= 0; }).length,
            likeClean:input.beard.filter(function (cut, i) { return row[i + 1] === row[0]; })
              .map(function (cut) { return cut[0]; }),
            unique:new Set(row).size
          };
          row.forEach(function (hash, i) {
            if (again[size[2]][i] !== hash) out.unstable.push((i ? input.beard[i - 1][0] : 'clean') + ' ' + size[2]);
          });
        });

        /* Each cut answers the saved length: short, full and long differ,
           and the moustache cut keeps its barber length. */
        const bust = [96, 108, 'bust'];
        const clean = h.render(bust, groom('natural', 'none'), null, 'clean').hash;
        input.beard.forEach(function (row) {
          const kinds = ['short', 'full', 'long'].map(function (kind) {
            return h.render(bust, groom(row[0], kind), null, row[0] + ' ' + kind).hash;
          });
          out.lengths[row[0]] = {
            distinct:new Set(kinds).size,
            looks:['short', 'full', 'long'].map(function (kind) {
              const look = h.look(groom(row[0], kind));
              return look.beardKind + '/' + look.beardCut;
            })
          };
          const stubble = h.render(bust, groom(row[0], 'stubble'), null, row[0] + ' stubble').hash;
          const look = h.look(groom(row[0], 'stubble'));
          out.stubble[row[0]] = { kind:look.beardKind, painted:stubble !== clean };
        });

        /* Headwear never hides a beard: under a veil and under a cap each cut
           still paints both of its layers. */
        out.headwear = {};
        ['veil', 'cap'].forEach(function (kind) {
          const undo = h.wear(kind);
          try {
            const bare = h.render(bust, groom('natural', 'none'), { suppressHeadwear:false }, 'clean ' + kind).hash;
            out.headwear[kind] = input.beard.filter(function (row) {
              const painted = h.render(bust, groom(row[0], row[1]), { suppressHeadwear:false }, row[0] + ' ' + kind);
              return painted.hash === bare || !h.reached(painted, row[0], 'beard') ||
                !h.reached(painted, row[0], 'moustache');
            }).map(function (row) { return row[0]; });
          } finally { undo(); }
        });
      } finally { h.restore(); }
      out.errors = h.errors;
      return out;
    }, { beard:BEARD.map(function (row) { return [row[0], row[3]]; }), sizes:SIZES });
    expect(result.errors).toEqual([]);
    const total = BEARD_IDS.length + 1;
    expect(result.sizes).toEqual({
      icon:{ blank:0, likeClean:[], unique:total },
      bust:{ blank:0, likeClean:[], unique:total },
      large:{ blank:0, likeClean:[], unique:total },
      figure:{ blank:0, likeClean:[], unique:total }
    });
    expect(result.missing).toEqual([]);
    expect(result.unstable).toEqual([]);
    expect(result.lengths).toEqual({
      /* a moustache cut has one painted length: a longer saved length is
         canonicalized to short */
      moustacheLong:{ distinct:1, looks:['short/moustacheLong', 'short/moustacheLong', 'short/moustacheLong'] },
      steppeTuft:{ distinct:3, looks:['short/steppeTuft', 'full/steppeTuft', 'long/steppeTuft'] },
      braidedBeard:{ distinct:3, looks:['short/braidedBeard', 'full/braidedBeard', 'long/braidedBeard'] },
      pointedBeard:{ distinct:3, looks:['short/pointedBeard', 'full/pointedBeard', 'long/pointedBeard'] },
      curledBeard:{ distinct:3, looks:['short/curledBeard', 'full/curledBeard', 'long/curledBeard'] },
      flowingBeard:{ distinct:3, looks:['short/flowingBeard', 'full/flowingBeard', 'long/flowingBeard'] }
    });
    expect(result.stubble).toEqual({
      moustacheLong:{ kind:'none', painted:false },
      steppeTuft:{ kind:'stubble', painted:true },
      braidedBeard:{ kind:'stubble', painted:true },
      pointedBeard:{ kind:'stubble', painted:true },
      curledBeard:{ kind:'stubble', painted:true },
      flowingBeard:{ kind:'stubble', painted:true }
    });
    expect(result.headwear).toEqual({ veil:[], cap:[] });
  });

test('a saved appearance naming the new styles round-trips through a save',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, year = s.date.year, me = s.chars[s.player.charId];
      /* Cropped hair to start from, so the barber's plait is a change
         whatever grooming the period looks draw for this identity. */
      me.appearance = { hairStyle:'crop' };
      s.player.gold = 1000;
      /* The protagonist pays the barber; two adult men of the world carry
         saved beards. */
      const applied = FB.visitBarber(s, me.id, { hairStyle:'singlePlait' });
      const men = Object.keys(s.chars).map(function (id) { return s.chars[id]; })
        .filter(function (c) {
          return c.id !== me.id && !c.dead && c.sex === 'm' && isFinite(c.born) && year - c.born >= 20;
        });
      const elder = men[0], other = men[1];
      elder.appearance = { hairStyle:'longTiedBack', beardKind:'long', beardCut:'braidedBeard' };
      other.appearance = { hairStyle:'forelock', beardKind:'short', beardCut:'moustacheLong' };
      const ids = [me.id, elder.id, other.id];
      function snapshot(state) {
        return ids.map(function (id) {
          const c = state.chars[id], look = FB.characterLook(c, state.date.year, state);
          return { appearance:c.appearance, look:[look.hairStyle, look.beardKind, look.beardCut],
            key:FB.characterVisualKey(state, c) };
        });
      }
      const before = snapshot(s);
      const text = FB.save.serialize();
      FB.save.restore(JSON.parse(text));
      const r = FB.state;
      const after = snapshot(r);
      const canvas = document.createElement('canvas');
      canvas.width = 96; canvas.height = 108;
      FB.paintPortrait(canvas, r.chars[me.id], r.date.year, { state:r });
      return {
        applied:applied.code, restored:r !== s, before:before, after:after,
        current:FB.barberOptions(r, me.id).current.hairStyle,
        reserialized:JSON.stringify(JSON.parse(FB.save.serialize()).state.chars[elder.id].appearance)
      };
    });
    expect(result.applied).toBe('applied');
    expect(result.restored).toBe(true);
    expect(result.before.map(function (row) { return row.appearance; })).toEqual([
      { hairStyle:'singlePlait' },
      { hairStyle:'longTiedBack', beardKind:'long', beardCut:'braidedBeard' },
      { hairStyle:'forelock', beardKind:'short', beardCut:'moustacheLong' }
    ]);
    expect(result.before[0].look[0]).toBe('singlePlait');
    expect(result.before[1].look).toEqual(['longTiedBack', 'long', 'braidedBeard']);
    expect(result.before[2].look).toEqual(['forelock', 'short', 'moustacheLong']);
    expect(result.after).toEqual(result.before);
    expect(result.current).toBe('singlePlait');
    expect(result.reserialized).toBe(JSON.stringify({ hairStyle:'longTiedBack', beardKind:'long',
      beardCut:'braidedBeard' }));
  });

test('the barber offers the new styles and applies one through the Equipment sheet',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    const setup = await page.evaluate(function (input) {
      const s = FB.state, me = s.chars[s.player.charId];
      me.sex = 'm'; me.born = s.date.year - 28; delete me.appearance;
      s.player.tier = 3; s.player.gold = 500;
      const options = FB.barberOptions(s, me.id);
      function find(list, id) { return list.filter(function (row) { return row.id === id; })[0] || null; }
      const status = FB.barberStatus(s, me.id, { hairStyle:'curledLocks', beardFamily:'beardMoustache',
        beardStyle:'shape:curledBeard' });
      FB.ui.showEquipmentModal(me.id, 'close');
      return {
        id:me.id, gold:s.player.gold, cost:FB.barberCost(s),
        hair:input.hair.map(function (id) { return find(options.hair, id); }),
        cuts:input.beard.map(function (id) { return find(options.beardCuts, id); }),
        styles:input.beard.map(function (id) { return find(options.beardStyles, 'shape:' + id); }),
        status:{ code:status.code, appearance:status.appearance, selection:status.selection }
      };
    }, { hair:HAIR_IDS, beard:BEARD_IDS });
    /* The 867 English look marks the styles it can draw as typical. */
    function marked(typical, choice) {
      return choice.id === typical ? Object.assign(choice, { typical:true }) : choice;
    }
    expect(setup.hair).toEqual(HAIR.map(function (row) {
      return marked('partedLoose', { id:row[0], label:row[1] });
    }));
    expect(setup.cuts).toEqual(BEARD.map(function (row) { return { id:row[0], label:row[1] }; }));
    expect(setup.styles).toEqual(BEARD.map(function (row) {
      return marked('shape:moustacheLong', { id:'shape:' + row[0], family:row[2], label:row[1] });
    }));
    expect(setup.status).toEqual({
      code:'ready',
      appearance:{ hairStyle:'curledLocks', beardKind:'full', beardCut:'curledBeard' },
      selection:{ hairStyle:'curledLocks', beardKind:'full', beardCut:'curledBeard',
        beardFamily:'beardMoustache', beardStyle:'shape:curledBeard' }
    });

    await page.getByRole('button', { name:'Visit Barber…', exact:true }).click();
    await expect(page.getByRole('heading', { name:/Visit Barber for/ })).toBeVisible();
    for (const row of HAIR) {
      await expect(page.locator('[data-barber-hair="' + row[0] + '"]')).toContainText(row[1]);
    }
    for (const row of BEARD) {
      await expect(page.locator('[data-barber-beard-style="shape:' + row[0] + '"]')).toHaveCount(1);
    }
    const plait = page.locator('[data-barber-hair="singlePlait"]');
    await plait.click();
    await expect(plait).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-barber-beard-family="moustache"]').click();
    const moustache = page.locator('[data-barber-beard-style="shape:moustacheLong"]');
    await expect(moustache).toBeVisible();
    await expect(moustache).toContainText('Long drooping moustache');
    await moustache.click();
    await expect(moustache).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name:'Pay and apply', exact:true }).click();
    await expect(page.getByRole('heading', { name:/Equipment for/ })).toBeVisible();
    const applied = await page.evaluate(function (id) {
      const s = FB.state, look = FB.characterLook(s.chars[id], s.date.year, s);
      return { appearance:s.chars[id].appearance, gold:s.player.gold,
        look:[look.hairStyle, look.beardKind, look.beardCut] };
    }, setup.id);
    expect(applied).toEqual({
      appearance:{ hairStyle:'singlePlait', beardKind:'short', beardCut:'moustacheLong' },
      gold:setup.gold - setup.cost,
      look:['singlePlait', 'short', 'moustacheLong']
    });
  });

test('JSON culture mods name the new hair styles as looks, and an unregistered style is refused purely',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [steppeMod, plaitMod]);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, year = s.date.year, player = s.chars[s.player.charId];
      const bare = { loadout:{}, suppressHeadwear:true, tier:0, profession:'none' };
      function person(id, sex, culture, age) {
        return { id:'looks-' + id, name:'Looks ' + id, sex:sex, born:year - age, culture:culture,
          religion:player.religion, dyn:'of Looks', health:8, traits:[], station:0, role:'none' };
      }
      function hair(c) { return FB.characterLook(c, year, s, bare).hairStyle; }
      const steppeMan = person('steppe-man', 'm', 'looks_styles_steppe', 30);
      const plaitWoman = person('plait-woman', 'f', 'looks_styles_plait', 26);
      const shapes = FB.portraitShapes, calls = [], undo = [];
      ['steppeBraids', 'singlePlait'].forEach(function (id) {
        const record = shapes.get('hair', id), paint = record.paint;
        record.paint = function (ctx, part) { calls.push(id + ':' + part.layer); return paint.call(this, ctx, part); };
        undo.push(function () { record.paint = paint; });
      });
      try {
        [steppeMan, plaitWoman].forEach(function (c) {
          const canvas = document.createElement('canvas');
          canvas.width = 96; canvas.height = 108;
          FB.paintPortrait(canvas, c, year, Object.assign({ state:s }, bare));
        });
      } finally { undo.forEach(function (step) { step(); }); }
      const bad = { name:'Unregistered look', cultures:{ looks_styles_unknown:{ name:'Unknown Look',
        parent:'frankish', appearance:{ tone:1, fair:0, red:0,
          hair:{ style:'looksStylesMissing', sex:'m', above:-1 } } } } };
      const before = JSON.stringify(FBDATA), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const errors = FB.mods.validate(bad);
      const pure = before === JSON.stringify(FBDATA) && rng === JSON.stringify(FB.getRngState()) &&
        uid === FB.getUidCounter();
      return {
        steppe:[hair(steppeMan), hair(person('steppe-woman', 'f', 'looks_styles_steppe', 30)),
          hair(person('steppe-boy', 'm', 'looks_styles_steppe', 8))],
        plait:[hair(plaitWoman), hair(person('plait-man', 'm', 'looks_styles_plait', 30)),
          hair(person('plait-girl', 'f', 'looks_styles_plait', 8))],
        painted:['steppeBraids:front', 'singlePlait:front'].map(function (tag) { return calls.indexOf(tag) >= 0; }),
        wardrobeFaults:FB.validateWardrobeData(),
        refused:errors.some(function (e) {
          return String(e).indexOf('looks_styles_unknown') >= 0 && /invalid appearance profile/.test(String(e));
        }),
        pure:pure,
        installed:!!FBDATA.cultures.looks_styles_steppe && !!FBDATA.cultures.looks_styles_plait &&
          !FBDATA.cultures.looks_styles_unknown
      };
    });
    expect(result.steppe[0]).toBe('steppeBraids');
    expect(result.steppe[1]).not.toBe('steppeBraids');
    expect(result.steppe[2]).toBe('crop');
    expect(result.plait[0]).toBe('singlePlait');
    expect(result.plait[1]).not.toBe('singlePlait');
    expect(result.plait[2]).toBe('braids');
    expect(result.painted).toEqual([true, true]);
    expect(result.wardrobeFaults).toEqual([]);
    expect(result.refused).toBe(true);
    expect(result.pure).toBe(true);
    expect(result.installed).toBe(true);
  });
