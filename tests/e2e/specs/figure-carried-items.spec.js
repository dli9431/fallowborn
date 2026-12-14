'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/main.js',
  'js/portrait.js',
  'js/portrait_anatomy.js',
  'js/portrait_poses.js',
  'js/portrait_figure.js',
  'js/portrait_carry.js',
  'js/portrait_cloaks.js',
  'js/portrait_item_art.js',
  'js/items.js',
  'js/mods.js',
  'data/figure_poses.js',
  'data/item_carry.js',
  'tests/e2e/fixtures/authoring/figure-carried-items-shield-back.json',
  'tests/e2e/fixtures/authoring/figure-carried-items-francisca-hip.json'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');
function fixture(name) {
  return fs.readFileSync(path.join(gameRoot, 'tests', 'e2e', 'fixtures', 'authoring', name), 'utf8');
}

/* The item art kinds the cases paint, each with colours its painter picks
   from; the cases add one probe item per kind and remove them after. */
const KINDS = ['sword', 'seax', 'axe', 'shield', 'spear', 'staff', 'bow', 'crossbow', 'book', 'horn',
  'tally', 'francisca'];
const ART = { metals:['#b9c2c4'], woods:['#7a5632'], grips:['#5a3a24'], gems:['#c8a04a'],
  cloths:['#7a2f3a'], leathers:['#6b4a2c'], pages:['#e2d6b0'] };

/* Installs window.__carry: probe items, deterministic painting through the
   preview painter and the paper doll, pixel measures and a watcher that
   records each carried painter's resolved placement. */
function installHelpers(input) {
  const SCALE = .75;
  const added = [];
  const seen = [];
  const canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
  const grab = function (c) { return c.getContext('2d').getImageData(0, 0, c.width, c.height); };
  const hash = function (c) {
    const d = grab(c).data;
    let h = 17;
    for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0;
    return h;
  };
  const whole = function (c) { return { x0:0, y0:0, x1:c.width, y1:c.height }; };
  const box = function (c, x0, y0, x1, y1) {
    return { x0:Math.max(0, Math.floor(x0)), y0:Math.max(0, Math.floor(y0)),
      x1:Math.min(c.width, Math.ceil(x1)), y1:Math.min(c.height, Math.ceil(y1)) };
  };
  /* Opaque pixels, their bounds and the widest run in a row, inside a box. */
  const stats = function (c, b) {
    const d = grab(c), w = c.width, out = { n:0, x0:1e9, y0:1e9, x1:-1, y1:-1, run:0 };
    b = b || whole(c);
    for (let y = b.y0; y < b.y1; y++) {
      let run = 0;
      for (let x = b.x0; x < b.x1; x++) {
        if (d.data[(y * w + x) * 4 + 3] > 24) {
          out.n++; run++;
          if (x < out.x0) out.x0 = x;
          if (x > out.x1) out.x1 = x;
          if (y < out.y0) out.y0 = y;
          if (y > out.y1) out.y1 = y;
          if (run > out.run) out.run = run;
        } else run = 0;
      }
    }
    return out;
  };
  const addItems = function () {
    input.kinds.forEach(function (kind) {
      const id = 'carry_probe_' + kind;
      FBDATA.items[id] = { name:'Carry probe ' + kind, icon:'✦', rarity:'common', value:1, unique:false,
        eventOnly:true, slot:'hand', ageMin:0, art:Object.assign({ kind:kind }, input.art) };
      added.push(id);
    });
  };
  const snap = function (kind) { return { defId:'carry_probe_' + kind, visualSeed:7, quality:'well' }; };
  const pose = function (edit) {
    const poses = FBDATA.figurePoses, ids = Object.keys(poses);
    const base = ids.filter(function (id) { return poses[id].default === true; })[0];
    const copy = JSON.parse(JSON.stringify(poses[base]));
    delete copy.default;
    if (edit) edit(copy);
    return copy;
  };
  /* Paints one layer, or the stack, of a standard figure carrying one item
     (or none) through the preview painter. */
  const paint = function (kind, slot, layer, record, sex) {
    FB.clearPortraitCache();
    const out = canvas(192, 360);
    FB.portraitShapes.preview(out, { item:kind ? snap(kind) : null, slot:slot || 'rightHand',
      layer:layer || 'stack', pose:record || undefined, spec:{ sex:sex || 'm', age:30, year:1000 } });
    return out;
  };
  /* Records what a registered carry painter resolves, then paints. */
  const watch = function (kind) {
    const record = FB.portraitShapes.figure.get('carry', kind);
    if (!record || record.watched) return !!record;
    const painter = record.paint;
    record.paint = function (ctx, part) {
      const placed = FB.portraitCarry.resolve(part);
      const b = part.body;
      seen.push({ kind:kind, layer:part.layer, side:part.side, name:placed && placed.name,
        x:placed && placed.x, y:placed && placed.y, angle:placed && placed.angle,
        fists:placed ? placed.fists.length : -1, u:b.headH, cx:b.cx, waistY:b.waistY, hipY:b.hipY,
        soleY:b.soleY, wristX:FB.portraitAnatomy.armPoints(b, part.side === 1 ? 1 : -1).wristX,
        wristY:FB.portraitAnatomy.armPoints(b, part.side === 1 ? 1 : -1).wristY });
      return painter.apply(this, arguments);
    };
    record.watched = true;
    return true;
  };
  const person = function (id, sex) {
    return { id:id, name:'Carry ' + id, sex:sex, born:970, culture:'carry_probe_culture',
      religion:'catholic', dyn:'of Carry', health:8, traits:[], station:0, role:'none' };
  };
  const doll = function (loadout, sex) {
    FB.clearPortraitCache();
    const out = canvas(192, 360);
    const state = { start:{ id:'867' }, date:{ year:1000, season:0, day:1 } };
    FB.paintPaperDoll(out, person('doll-' + sex, sex), state, { tier:0, profession:'none', loadout:loadout });
    return out;
  };
  const cleanup = function () {
    added.forEach(function (id) { delete FBDATA.items[id]; });
    added.length = 0;
    delete FBDATA.cultures.carry_probe_culture;
    FB.invalidateCultureData();
    FB.clearPortraitCache();
  };
  FBDATA.cultures.carry_probe_culture = { name:'Carry Probe', tradition:'other', dyn:'of_place',
    appearance:{ tone:1.2, fair:.3, red:.1 }, male:['Probe'], female:['Probe'] };
  FB.invalidateCultureData();
  addItems();
  window.__carry = { SCALE:SCALE, canvas:canvas, hash:hash, stats:stats, box:box, grab:grab, snap:snap,
    pose:pose, paint:paint, watch:watch, doll:doll, seen:seen, cleanup:cleanup };
}

const HELP = { kinds:KINDS, art:ART };

/* The figure files load on demand: ask for them, then install the helpers. */
async function ready(page) {
  await page.waitForFunction(function () {
    return !!(FB.figureFiles && FB.portraitShapes && FB.portraitShapes.preview);
  });
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      FB.figureFiles.load(function (error) { if (error) reject(error); else resolve(); });
    });
  });
  await page.waitForFunction(function () { return !!(FB.portraitFigure && FB.portraitCarry); });
  await page.evaluate(installHelpers, HELP);
}

test('every placement paints through the preview painter, deterministically, from the pose and frame',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, out = { rows:[] };
      const empty = C.hash(C.paint(null));
      /* a spear grounded at rest is held upright in the forearm-forward
         grip of the uprightGrip pose (figure-poses covers the swap), so it
         paints held */
      const rows = [['sword', 'hip', 'carried'], ['axe', 'belt', 'carried'], ['bow', 'back', 'back'],
        ['shield', 'arm', 'carried'], ['book', 'held', 'carried'], ['spear', 'held', 'carried'],
        ['crossbow', 'across', 'carried']];
      rows.forEach(function (row) {
        ['m', 'f'].forEach(function (sex) {
          C.watch(row[0]);
          C.seen.length = 0;
          const other = row[2] === 'back' ? 'carried' : 'back';
          const a = C.hash(C.paint(row[0], 'rightHand', 'stack', null, sex));
          const b = C.hash(C.paint(row[0], 'rightHand', 'stack', null, sex));
          const bare = C.hash(C.paint(null, 'rightHand', 'stack', null, sex));
          C.seen.length = 0;
          const own = C.stats(C.paint(row[0], 'rightHand', row[2], null, sex));
          const placed = C.seen[0] || {};
          const away = C.stats(C.paint(row[0], 'rightHand', other, null, sex));
          out.rows.push({ kind:row[0], sex:sex, same:a === b, changed:a !== bare,
            painted:own.n > 120, elsewhere:away.n, mode:placed.name, layer:placed.layer,
            inside:own.x0 >= 0 && own.x1 <= 191 && own.y0 >= 0 && own.y1 <= 359 });
        });
      });
      /* the same item on the other hand sits on the other side */
      C.watch('sword');
      C.seen.length = 0;
      C.paint('sword', 'rightHand', 'carried');
      C.paint('sword', 'leftHand', 'carried');
      out.sides = [C.seen[0].side, C.seen[1].side, C.seen[0].x < C.seen[0].cx, C.seen[1].x > C.seen[1].cx];
      /* empty hands paint nothing in the carried and back layers */
      out.bare = [C.stats(C.paint(null, 'rightHand', 'carried')).n, C.stats(C.paint(null, 'rightHand', 'back')).n];
      out.empty = empty === C.hash(C.paint(null));
      /* a hand across both wrists: the two hands close on the item */
      C.watch('crossbow');
      C.seen.length = 0;
      C.paint('crossbow', 'rightHand', 'carried');
      out.across = { fists:C.seen[0].fists, level:Math.abs(C.seen[0].angle - Math.PI / 2) < .01 };
      C.cleanup();
      return out;
    });

    result.rows.forEach(function (row) {
      expect(row.same, row.kind + ' ' + row.sex + ' repaints the same pixels').toBe(true);
      expect(row.changed, row.kind + ' ' + row.sex + ' changes the figure').toBe(true);
      expect(row.painted, row.kind + ' ' + row.sex + ' paints in its own layer').toBe(true);
      expect(row.elsewhere, row.kind + ' ' + row.sex + ' paints nothing in the other layer').toBe(0);
      expect(row.inside, row.kind + ' ' + row.sex + ' stays on the canvas').toBe(true);
    });
    expect(result.rows.map(function (row) { return row.mode + ':' + row.layer; })).toEqual(
      ['hip:carried', 'hip:carried', 'belt:carried', 'belt:carried', 'back:back', 'back:back',
        'arm:carried', 'arm:carried', 'held:carried', 'held:carried', 'held:carried',
        'held:carried', 'across:carried', 'across:carried']);
    expect(result.sides).toEqual([-1, 1, true, true]);
    expect(result.bare).toEqual([0, 0]);
    expect(result.empty).toBe(true);
    expect(result.across.fists).toBe(2);
    expect(result.across.level).toBe(true);
  });

test('a pose anchor moves a gripped item into the hand, a hand on the hilt keeps the sheath',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, out = {};
      const poseIds = JSON.stringify(Object.keys(FBDATA.figurePoses));
      const gripping = C.pose(function (record) {
        record.arms.right.hand = 'holding';
        record.anchor = { side:'right', x:.1, y:.35, angle:12 };
      });
      const onHilt = C.pose(function (record) {
        record.arms.right.hand = 'onHilt';
        record.anchor = { side:'right', x:.1, y:.35, angle:12 };
      });
      const otherSide = C.pose(function (record) {
        record.arms.left.hand = 'holding';
        record.anchor = { side:1, x:.1, y:.35, angle:12 };
      });
      function name(kind, record, slot) {
        C.watch(kind);
        C.seen.length = 0;
        C.paint(kind, slot || 'rightHand', 'carried', record);
        C.paint(kind, slot || 'rightHand', 'back', record);
        return C.seen.slice();
      }
      /* the spear's rest stands it on the ground in the hand, so the
         figure holds it in the upright grip, anchored and held */
      const rest = name('spear', null)[0], held = name('spear', gripping)[0];
      const K = FB.portraitCarry, relaxed = FBDATA.figurePoses.relaxed;
      out.grounded = [K.grounded('spear', relaxed, -1), K.grounded('spear', relaxed, 1), K.grounded('sword', relaxed, -1),
        K.grounded('book', relaxed, -1), K.grounded('spear', FBDATA.figurePoses.holdingWeapon, -1)];
      out.spear = { rest:rest.name, held:held.name,
        at:[held.x - (held.wristX - held.u * .1), held.y - (held.wristY + held.u * .35)].map(function (v) {
          return Math.abs(v) < .01;
        }),
        angle:Math.abs(held.angle - (-12 * Math.PI / 180)) < 1e-9, moved:rest.x !== held.x || rest.y !== held.y };
      /* an anchor on the empty other hand is mirrored onto the hand that
         carries the item, so that hand grips it */
      out.sword = [name('sword', null)[0].name, name('sword', gripping)[0].name, name('sword', onHilt)[0].name,
        name('sword', otherSide)[0].name];
      /* an anchor on the other side leaves a right hand item at its rest */
      out.bow = [name('bow', null)[0].name + ':' + name('bow', null)[0].layer,
        name('bow', gripping)[0].name + ':' + name('bow', gripping)[0].layer];
      /* a shield stays on its arm even when its hand is anchored */
      out.shield = [name('shield', gripping)[0].name];
      /* the pose record is a test record: the figure's own pose is not changed */
      out.pure = poseIds === JSON.stringify(Object.keys(FBDATA.figurePoses));
      C.cleanup();
      return out;
    });
    expect(result.spear).toEqual({ rest:'held', held:'held', at:[true, true], angle:true, moved:true });
    expect(result.grounded).toEqual([true, true, false, false, false]);
    expect(result.sword).toEqual(['hip', 'held', 'hip', 'held']);
    expect(result.bow).toEqual(['back:back', 'held:carried']);
    expect(result.shield).toEqual(['arm']);
    expect(result.pure).toBe(true);
  });

test('a gripped staff passes behind the fingers, the thumb over them, bare or in the worn gloves',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, A = FB.portraitAnatomy, out = {};
      const gripping = C.pose(function (record) {
        record.arms.right.hand = 'holding';
        record.anchor = { side:'right', x:.06, y:.3, angle:0 };
      });
      C.watch('staff');
      const record = FB.portraitShapes.figure.get('carry', 'staff'), painter = record.paint;
      const calls = [], original = A.gripFront;
      let part = null, carried = null, withheld = null;
      record.paint = function (ctx, p) { if (!part) part = p; return painter.apply(this, arguments); };
      try {
        A.gripFront = function () {};
        withheld = C.paint('staff', 'rightHand', 'carried', gripping);
        A.gripFront = function (ctx, b, side, g) {
          calls.push({ side:side, x:g.x, y:g.y, axisX:g.axisX, axisY:g.axisY, w:b.handW });
          return original.apply(this, arguments);
        };
        C.seen.length = 0;
        carried = C.paint('staff', 'rightHand', 'carried', gripping);
      } finally {
        A.gripFront = original;
        record.paint = painter;
      }
      const placed = C.seen[0];
      out.mode = placed.name;
      /* the carried stage draws the front of the grip once, at the
         placement and on the staff's axis */
      out.calls = calls.length;
      const call = calls[0];
      out.front = !!call && call.side === -1 && Math.hypot(call.x - placed.x, call.y - placed.y) < .01 &&
        Math.abs(call.axisX) < 1e-9 && call.axisY === -1;
      if (!call) { C.cleanup(); return out; }
      /* the fingers cover the shaft at the grip, and the shaft above the
         thumb is left as the item drew it */
      const own = C.grab(carried).data, bare = C.grab(withheld).data, w = carried.width, S = C.SCALE;
      function at(data, x, y) {
        const i = (Math.round(y * S) * w + Math.round(x * S)) * 4;
        return [data[i], data[i + 1], data[i + 2], data[i + 3]];
      }
      function apart(p, c) { return Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]); }
      let covered = 0, samples = 0;
      for (let s = -.6; s <= .6; s += .1) {
        const p = at(own, placed.x, placed.y - s * call.w), q = at(bare, placed.x, placed.y - s * call.w);
        samples++;
        if (p[3] > 200 && (apart(p, q) > 0 || p[3] !== q[3])) covered++;
      }
      out.covered = covered / samples >= .5;
      const above = at(own, placed.x, placed.y - 3 * call.w);
      out.shaft = above[3] > 200 && apart(above, at(bare, placed.x, placed.y - 3 * call.w)) === 0;
      /* a worn glove draws the same front in its own colours on the hands
         it covers; a hawking glove covers only the left */
      const ctx = C.canvas(192, 360).getContext('2d');
      ctx.scale(S, S);
      const g = { x:placed.x, y:placed.y, axisX:0, axisY:-1 };
      out.gloves = ['gloves', 'mittens', 'hawkingGlove'].map(function (kind) {
        return [-1, 1].map(function (side) {
          return FB.portraitGloves.grip(ctx, Object.assign({}, part, { gloves:{ kind:kind, item:null, cloth:null } }),
            side, g);
        });
      });
      out.bare = FB.portraitGloves.grip(ctx, Object.assign({}, part, { gloves:null }), -1, g);
      out.gloveInk = C.stats(ctx.canvas).n > 0;
      C.cleanup();
      return out;
    });
    expect(result.mode).toBe('held');
    expect(result.calls).toBe(1);
    expect(result.front).toBe(true);
    expect(result.covered).toBe(true);
    expect(result.shaft).toBe(true);
    expect(result.gloves).toEqual([[true, true], [true, true], [false, true]]);
    expect(result.bare).toBe(false);
    expect(result.gloveInk).toBe(true);
  });

/* A hand whose pose names an open form (relaxed, clasped, on the belt)
   used to keep that form under an item the carried stage closed in it,
   so its fingers hung below the grip, and a tally drawn on a slant
   crossed an upright grip. */
test('a hand closed on a carried item takes the holding form and grips the item where it is drawn',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, A = FB.portraitArms, out = { rows:[] };
      const record = FB.portraitShapes.figure.get('carry', 'tally'), painter = record.paint;
      const poses = FBDATA.figurePoses;
      function copy(id) {
        const pose = JSON.parse(JSON.stringify(poses[id]));
        delete pose.default;
        return pose;
      }
      let seen = [];
      record.paint = function (ctx, part) {
        const placed = FB.portraitCarry.resolve(part), side = placed.fists[0].side;
        const hand = A.handShape(part.body, side), other = A.handShape(part.body, -side);
        seen.push({ form:hand.form, other:other.form, fist:placed.fists[0], grip:hand.grip,
          angle:placed.angle, tilt:placed.tilt, u:part.body.headH });
        return painter.apply(this, arguments);
      };
      try {
        [['relaxed', 'leftHand'], ['relaxed', 'rightHand'], ['clasped', 'leftHand'], ['handOnBelt', 'rightHand']]
          .forEach(function (row) {
            ['m', 'f'].forEach(function (sex) {
              seen = [];
              const layer = C.paint('tally', row[1], 'carried', copy(row[0]), sex);
              const s = seen[0];
              /* the tally's own pixels above the fist stay in an upright
                 column over the grip */
              const S = C.SCALE, x = s.fist.x * S, y = s.fist.y * S, u = s.u * S;
              const above = C.stats(layer, C.box(layer, x - u, y - u * .45, x + u, y - u * .3));
              out.rows.push({ pose:row[0], slot:row[1], sex:sex, form:s.form,
                same:Math.hypot(s.grip.x - s.fist.x, s.grip.y - s.fist.y) < .01,
                axis:Math.abs(s.grip.axisX - Math.sin(s.angle)) < 1e-9 &&
                  Math.abs(s.grip.axisY + Math.cos(s.angle)) < 1e-9,
                upright:above.n > 0 && Math.abs((above.x0 + above.x1) / 2 - x) < u * .12 &&
                  above.x1 - above.x0 < u * .3,
                tilt:Math.abs(s.tilt - 35 * Math.PI / 180) < 1e-9 });
            });
          });
        /* an empty hand keeps the form its pose names */
        seen = [];
        C.paint('tally', 'leftHand', 'carried', copy('relaxed'));
        out.free = seen[0].other;
      } finally {
        record.paint = painter;
      }
      C.cleanup();
      return out;
    });
    result.rows.forEach(function (row) {
      const label = row.pose + ' ' + row.slot + ' ' + row.sex;
      expect(row.form, label + ' closes the hand').toBe('holding');
      expect(row.same, label + ' grips where the item is held').toBe(true);
      expect(row.axis, label + ' grips the item axis').toBe(true);
      expect(row.upright, label + ' stands the slanted picture on the grip axis').toBe(true);
      expect(row.tilt, label + ' reads the record tilt').toBe(true);
    });
    expect(result.rows.length).toBe(8);
    expect(result.free).toBe('relaxed');
  });

test('a hand on the hilt closes on the sheathed weapon at its own hip, and a book hangs from a relaxed hand',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, A = FB.portraitArms, out = { rows:[] };
      const record = FB.portraitShapes.figure.get('carry', 'sword'), painter = record.paint;
      const poses = FBDATA.figurePoses;
      function copy(id) {
        const pose = JSON.parse(JSON.stringify(poses[id]));
        delete pose.default;
        return pose;
      }
      let seen = [];
      record.paint = function (ctx, part) {
        const placed = FB.portraitCarry.resolve(part), hilt = A.hiltSide(part.body);
        const hand = A.handShape(part.body, hilt), fist = placed.fists && placed.fists[0];
        seen.push({ side:part.side, hilt:hilt, form:hand.form, grip:hand.grip, fist:fist,
          angle:placed.angle, name:placed.name, x:placed.x, cx:part.body.cx, u:part.body.headH,
          wrist:FB.portraitAnatomy.armPoints(part.body, hilt) });
        return painter.apply(this, arguments);
      };
      try {
        ['rightHand', 'leftHand'].forEach(function (slot) {
          ['m', 'f'].forEach(function (sex) {
            seen = [];
            C.paint('sword', slot, 'carried', copy('handOnHilt'), sex);
            const s = seen[0];
            out.rows.push({ slot:slot, sex:sex, side:s.side, hilt:s.hilt, name:s.name, form:s.form,
              leftHip:s.x > s.cx,
              onHilt:!!s.fist && !!s.grip && Math.hypot(s.grip.x - s.fist.x, s.grip.y - s.fist.y) < s.u * .01,
              axis:!!s.grip && Math.abs(s.grip.axisX - Math.sin(s.angle)) < 1e-9 &&
                Math.abs(s.grip.axisY + Math.cos(s.angle)) < 1e-9,
              reach:!!s.fist && Math.hypot(s.wrist.wristX - s.fist.x, s.wrist.wristY - s.fist.y) < s.u * .5 });
          });
        });
      } finally {
        record.paint = painter;
      }
      /* a weapon that is not sheathed gives the hilt hand nothing to close on */
      const body = function (pose, kind, slot) {
        let got = null;
        const rec = FB.portraitShapes.figure.get('carry', kind), own = rec.paint;
        rec.paint = function (ctx, part) { got = part.body; return own.apply(this, arguments); };
        try { C.paint(kind, slot, 'carried', pose); } finally { rec.paint = own; }
        return got;
      };
      const spear = body(copy('handOnHilt'), 'spear', 'rightHand');
      out.spear = { form:A.handShape(spear, 1).form, free:!(spear.gripAxes && spear.gripAxes[1]) };
      /* the book hangs below a relaxed hand and stands upright in the holdingBook pose */
      C.watch('book');
      C.seen.length = 0;
      C.paint('book', 'leftHand', 'carried', copy('relaxed'));
      const hanging = C.seen[0];
      C.seen.length = 0;
      C.paint('book', 'leftHand', 'carried', copy('holdingBook'));
      const held = C.seen[0];
      out.book = { rest:hanging.name, hanging:Math.abs(hanging.angle - Math.PI) < 1e-9,
        held:held.name, upright:Math.abs(held.angle) < 1e-9 };
      /* the hand holds the book by its outer edge (the record's gripX), so
         the book lies inward of the grip on either side */
      const mirrored = copy('holdingBook');
      mirrored.arms = { right:mirrored.arms.left, left:mirrored.arms.right };
      mirrored.anchor.side = 'right';
      out.edge = [['leftHand', copy('holdingBook'), 1], ['rightHand', mirrored, -1]].map(function (row) {
        C.seen.length = 0;
        const layer = C.paint('book', row[0], 'carried', row[1]), s = C.seen[0], S = C.SCALE;
        const box = C.stats(layer, C.box(layer, s.x * S - s.u * S * .7, s.y * S - s.u * S * .6,
          s.x * S + s.u * S * .7, s.y * S + s.u * S * .6));
        const mid = (box.x0 + box.x1) / 2, width = box.x1 - box.x0;
        return { side:s.side, inward:(s.x * S - mid) * row[2] > width * .2 };
      });
      /* the book's record pinches its edge: the hand under the book and
         the grip drawn over it both keep the thumb behind */
      const bookRecord = FB.portraitShapes.figure.get('carry', 'book'), bookPaint = bookRecord.paint;
      let pinched = null;
      bookRecord.paint = function (ctx, part) {
        const placed = FB.portraitCarry.resolve(part), side = placed.fists[0].side;
        pinched = { placed:placed.pinch, hand:!!(A.handShape(part.body, side).grip || {}).pinch };
        return bookPaint.apply(this, arguments);
      };
      try { C.paint('book', 'leftHand', 'carried', copy('holdingBook')); } finally { bookRecord.paint = bookPaint; }
      out.pinch = pinched;
      C.cleanup();
      return out;
    });
    result.rows.forEach(function (row) {
      const label = row.slot + ' ' + row.sex;
      expect(row.hilt, label + ' hilt side').toBe(1);
      expect(row.side, label + ' hangs the sword on the hilt side').toBe(1);
      expect(row.name, label + ' keeps the sword sheathed').toBe('hip');
      expect(row.leftHip, label + ' at the left hip').toBe(true);
      expect(row.form, label + ' hand form').toBe('onHilt');
      expect(row.onHilt, label + ' closes on the hilt').toBe(true);
      expect(row.axis, label + ' grips along the scabbard').toBe(true);
      expect(row.reach, label + ' keeps the wrist by the hilt').toBe(true);
    });
    expect(result.rows.length).toBe(4);
    expect(result.spear).toEqual({ form:'onHilt', free:true });
    expect(result.book).toEqual({ rest:'held', hanging:true, held:'held', upright:true });
    expect(result.edge).toEqual([{ side:1, inward:true }, { side:-1, inward:true }]);
    expect(result.pinch).toEqual({ placed:true, hand:true });
  });

test('a sword shows a scabbard at the hip and the hilt reads at figure size',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, out = { sexes:[] };
      ['m', 'f'].forEach(function (sex) {
        C.watch('sword');
        C.seen.length = 0;
        const layer = C.paint('sword', 'rightHand', 'carried', null, sex);
        const p = C.seen[0], u = p.u, S = C.SCALE, U = u * S;
        const hilt = C.stats(layer, C.box(layer, (p.x - .34 * u) * S, (p.y - .62 * u) * S,
          (p.x + .34 * u) * S, (p.y + .05 * u) * S));
        const scabbard = C.stats(layer, C.box(layer, (p.x - .5 * u) * S, (p.y + .12 * u) * S,
          (p.x + .22 * u) * S, (p.y + 2.1 * u) * S));
        const all = C.stats(layer);
        out.sexes.push({ sex:sex, hiltN:hilt.n / (U * U), scabbardN:scabbard.n / (U * U),
          guard:hilt.run / U, scabbardRun:scabbard.run / U, tall:(all.y1 - all.y0) / U,
          atHip:p.y >= p.waistY - .1 * u && p.y <= p.hipY + .3 * u,
          outward:p.x < p.cx - .3 * u && p.x > p.cx - .8 * u });
      });
      /* drawn in the hand the blade is bare: a taller, narrower object with no scabbard below the hilt */
      const gripping = C.pose(function (record) {
        record.arms.right.hand = 'holding';
        record.anchor = { side:'right', x:0, y:.3, angle:0 };
      });
      C.seen.length = 0;
      const drawn = C.stats(C.paint('sword', 'rightHand', 'carried', gripping));
      out.drawn = drawn.n > 0;
      C.cleanup();
      return out;
    });
    result.sexes.forEach(function (row) {
      expect(row.atHip, row.sex + ' hangs from the belt at the hip').toBe(true);
      expect(row.outward, row.sex + ' hangs outside the waist').toBe(true);
      expect(row.hiltN, row.sex + ' hilt has pixels at figure size').toBeGreaterThan(.035);
      expect(row.scabbardN, row.sex + ' scabbard has pixels below it').toBeGreaterThan(.12);
      expect(row.guard, row.sex + ' crossguard is wide enough to read').toBeGreaterThan(.22);
      expect(row.guard, row.sex + ' crossguard is wider than the scabbard').toBeGreaterThan(row.scabbardRun * 1.25);
      expect(row.tall, row.sex + ' hilt and scabbard span more than two head heights').toBeGreaterThan(2);
    });
    expect(result.drawn).toBe(true);
  });

test('a shield-and-spear loadout draws both on the body, each on its own side',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, out = {};
      const spear = C.snap('spear'), shield = C.snap('shield');
      const inset = FB.portraitFigure.insetBox, S = C.SCALE;
      const bodyOnly = function (a, b) {
        /* pixels that differ outside the two inset boxes, split at the figure's middle */
        const da = C.grab(a).data, db = C.grab(b).data, w = a.width;
        let left = 0, right = 0;
        for (let y = 0; y < a.height; y++) {
          for (let x = 0; x < w; x++) {
            if (y >= inset.y * S && (x < (inset.left + inset.size) * S || x >= inset.right * S)) continue;
            const i = (y * w + x) * 4;
            if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2] || da[i + 3] !== db[i + 3]) {
              if (x < w / 2) left++; else right++;
            }
          }
        }
        return { left:left, right:right };
      };
      ['m', 'f'].forEach(function (sex) {
        const both = C.doll({ rightHand:spear, leftHand:shield }, sex);
        const spearOnly = C.doll({ rightHand:spear }, sex);
        const shieldOnly = C.doll({ leftHand:shield }, sex);
        const bare = C.doll({}, sex);
        out[sex] = { shieldAdded:bodyOnly(both, spearOnly), spearAdded:bodyOnly(both, shieldOnly),
          spear:bodyOnly(spearOnly, bare), shield:bodyOnly(shieldOnly, bare) };
      });
      C.cleanup();
      return out;
    });
    ['m', 'f'].forEach(function (sex) {
      const row = result[sex];
      expect(row.spear.left, sex + ' the spear (right hand) is drawn on the viewer-left').toBeGreaterThan(300);
      expect(row.spear.right, sex + ' the spear leaves the other side alone').toBeLessThan(row.spear.left * .1);
      expect(row.shield.right, sex + ' the shield (left hand) is drawn on the viewer-right').toBeGreaterThan(300);
      expect(row.shield.left, sex + ' the shield leaves the other side alone').toBeLessThan(row.shield.right * .1);
      expect(row.shieldAdded.right, sex + ' the shield is added to the spear loadout').toBeGreaterThan(300);
      expect(row.spearAdded.left, sex + ' the spear is added to the shield loadout').toBeGreaterThan(300);
    });
  });

test('the inset object covers most of its larger box',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, S = C.SCALE, inset = FB.portraitFigure.insetBox, out = { rows:[], inset:inset };
      /* art pixels are those unlike the box's own dark fill */
      const art = function (c, x) {
        const d = C.grab(c).data, w = c.width, margin = 6;
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        for (let y = Math.ceil((inset.y + margin) * S); y < Math.floor((inset.y + inset.size - margin) * S); y++) {
          for (let px = Math.ceil((x + margin) * S); px < Math.floor((x + inset.size - margin) * S); px++) {
            const i = (y * w + px) * 4;
            const unlike = d[i + 3] >= 240 ||
              Math.abs(d[i] - 24) + Math.abs(d[i + 1] - 19) + Math.abs(d[i + 2] - 13) > 30;
            if (!unlike) continue;
            if (px < x0) x0 = px;
            if (px > x1) x1 = px;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
        return { w:(x1 - x0 + 1) / (inset.size * S), h:(y1 - y0 + 1) / (inset.size * S),
          cx:((x0 + x1) / 2) / S - x - inset.size / 2, cy:((y0 + y1) / 2) / S - inset.y - inset.size / 2 };
      };
      ['sword', 'spear', 'shield', 'axe', 'book', 'horn', 'bow', 'staff'].forEach(function (kind) {
        const right = art(C.paint(kind, 'rightHand', 'insets'), inset.left);
        const left = art(C.paint(kind, 'leftHand', 'insets'), inset.right);
        out.rows.push({ kind:kind, right:right, left:left });
      });
      C.cleanup();
      return out;
    });
    expect(result.inset.size).toBeGreaterThan(66);
    expect(result.inset.y + result.inset.size).toBeLessThanOrEqual(480);
    expect(result.inset.right + result.inset.size).toBeLessThanOrEqual(256);
    result.rows.forEach(function (row) {
      ['right', 'left'].forEach(function (hand) {
        const box = row[hand], longer = Math.max(box.w, box.h);
        expect(longer, row.kind + ' ' + hand + ' hand fills most of its box').toBeGreaterThan(.72);
        expect(longer, row.kind + ' ' + hand + ' hand stays in its box').toBeLessThanOrEqual(1);
        expect(Math.abs(box.cx) + Math.abs(box.cy), row.kind + ' ' + hand + ' hand is centred').toBeLessThan(14);
      });
    });
  });

test('shipped records validate, label and register, and a kind without a record stays in the inset',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, out = {};
      const shapes = FB.portraitShapes.figure;
      const ids = ['sword', 'seax', 'axe', 'shield', 'spear', 'staff', 'bow', 'crossbow', 'book', 'horn'];
      out.records = ids.map(function (id) { return !!FBDATA.itemCarry[id]; });
      out.registered = ids.map(function (id) { return !!shapes.get('carry', id); });
      out.labels = ids.map(function (id) { return shapes.label('carry', id); });
      out.valid = FB.mods.validate({ name:'Carry probe', itemCarry:JSON.parse(JSON.stringify(FBDATA.itemCarry)) });
      /* no record: the figure paints nothing for the kind beyond its inset */
      out.francisca = [!!FBDATA.itemCarry.francisca, !!shapes.get('carry', 'francisca'),
        C.stats(C.paint('francisca', 'rightHand', 'carried')).n, C.stats(C.paint('francisca', 'rightHand', 'back')).n];
      out.inset = C.stats(C.paint('francisca', 'rightHand', 'insets')).n > 0;
      /* the default shield rides on the arm, in front of the body */
      out.shield = [C.stats(C.paint('shield', 'rightHand', 'carried')).n > 100,
        C.stats(C.paint('shield', 'rightHand', 'back')).n];
      C.cleanup();
      return out;
    });
    expect(result.records).toEqual(result.records.map(function () { return true; }));
    expect(result.registered).toEqual(result.records);
    expect(result.labels).toEqual(['Sword', 'Seax', 'Axe', 'Round shield', 'Spear', 'Staff', 'Bow', 'Crossbow',
      'Book', 'Horn']);
    expect(result.valid).toEqual([]);
    expect(result.francisca).toEqual([false, false, 0, 0]);
    expect(result.inset).toBe(true);
    expect(result.shield).toEqual([true, 0]);
  });

test('an imported mod moves the shield from the arm to the back, and a bad record changes nothing',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('figure-carried-items-shield-back.json')]);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, out = {};
      out.record = [FBDATA.itemCarry.shield.rest, FBDATA.itemCarry.shield.name, !!FBDATA.itemCarry.sword];
      C.watch('shield');
      C.seen.length = 0;
      const back = C.stats(C.paint('shield', 'rightHand', 'back'));
      const front = C.stats(C.paint('shield', 'rightHand', 'carried'));
      out.layers = [back.n > 200, front.n];
      out.placed = [C.seen[0].name, C.seen[0].layer];
      out.behind = FB.portraitCarry.behind('shield', C.pose(), -1, false);
      /* a slung shield shows past both shoulders but not over the chest */
      out.wide = back.x1 - back.x0 > 0 && back.x0 < 96;
      const before = JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
      const bad = [
        [{ itemCarry:{ shield:{ name:'Shield', rest:'slung', length:1, top:-36, bottom:36, half:36 } } },
          /itemCarry\.shield\.rest must be one of hip, belt, back, arm, held, grounded, across/],
        [{ itemCarry:{ shield:{ name:'Shield', rest:'back', length:1, top:-36, bottom:36, half:36,
          places:{ back:{ at:'knuckle', x:0, y:0, angle:0 } } } } }, /places\.back\.at must be one of/],
        [{ itemCarry:{ shield:{ name:'Shield', rest:'back', length:99, top:-36, bottom:36, half:36 } } },
          /itemCarry\.shield\.length must be a number from 0\.2 to 8/],
        [{ itemCarry:{ shield:{ name:'Shield', rest:'back', length:1, top:-36, bottom:36, half:36, speed:3 } } },
          /itemCarry\.shield\.speed is not a field here/],
        [{ itemCarry:{ shield:{ name:'Shield', rest:'hip', length:1, top:-36, bottom:36, half:36,
          sheath:{ length:1, hilt:2, width:.1, guard:.2 } } } }, /sheath\.hilt must be a number/],
        [{ itemCarry:{ shield:{ name:'Shield', rest:'held', length:1, top:-36, bottom:36, half:36, gripX:40 } } },
          /itemCarry\.shield\.gripX must be a number from -36 to 36/],
        [{ itemCarry:{ shield:{ name:'Shield', rest:'held', length:1, top:-36, bottom:36, half:36, grasp:'claw' } } },
          /itemCarry\.shield\.grasp must be one of fist, pinch/],
        [{ itemCarry:[] }, /itemCarry must be an object keyed by item art kind/]
      ];
      out.rejected = bad.map(function (row) {
        const messages = FB.mods.validate(row[0]);
        let thrown = '';
        try { FB.mods.apply(row[0]); } catch (error) { thrown = error.message; }
        return [messages.length === 1 && row[1].test(messages[0]), !!thrown && row[1].test(thrown)];
      });
      out.pure = before === JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
      C.cleanup();
      return out;
    });
    expect(result.record).toEqual(['back', 'Round shield, slung', true]);
    expect(result.layers).toEqual([true, 0]);
    expect(result.placed).toEqual(['back', 'back']);
    expect(result.behind).toBe(true);
    expect(result.wide).toBe(true);
    expect(result.rejected).toEqual([[true, true], [true, true], [true, true], [true, true], [true, true],
      [true, true], [true, true], [true, true]]);
    expect(result.pure).toBe(true);
  });

test('an imported mod gives a kind no shipped record a belt placement, painted with or without a registered painter',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [fixture('figure-carried-items-francisca-hip.json')]);
    await ready(page);
    const result = await page.evaluate(function () {
      const C = window.__carry, out = {};
      const shapes = FB.portraitShapes.figure;
      out.record = [FBDATA.itemCarry.francisca.rest, !!shapes.get('carry', 'francisca')];
      const layer = C.paint('francisca', 'rightHand', 'carried');
      const mark = C.stats(layer);
      /* the painter registers from the merged data when the figure files load; with it removed the
         figure paints the same pixels from the record alone */
      const withPainter = C.hash(layer);
      shapes.unregister('carry', 'francisca');
      out.fallback = [!shapes.get('carry', 'francisca'), C.hash(C.paint('francisca', 'rightHand', 'carried')) === withPainter];
      C.watch('sword');
      C.seen.length = 0;
      C.paint('sword', 'rightHand', 'carried');
      const u = C.seen[0].u, S = C.SCALE, hipY = C.seen[0].hipY, cx = C.seen[0].cx;
      out.painted = mark.n > 120;
      /* hung at the hip of the right hand's side: left of the middle, near the hip line */
      out.at = [(mark.x0 + mark.x1) / 2 / S < cx, (mark.y0 + mark.y1) / 2 / S > hipY - 1.4 * u && (mark.y0 + mark.y1) / 2 / S < hipY + 1.4 * u];
      out.back = C.stats(C.paint('francisca', 'rightHand', 'back')).n;
      out.same = C.hash(C.paint('francisca', 'rightHand', 'stack')) === C.hash(C.paint('francisca', 'rightHand', 'stack'));
      /* the sword is unaffected by the other kind's record */
      out.sword = [FBDATA.itemCarry.sword.rest, C.stats(C.paint('sword', 'rightHand', 'carried')).n > 120];
      C.cleanup();
      return out;
    });
    expect(result.record).toEqual(['belt', true]);
    expect(result.fallback).toEqual([true, true]);
    expect(result.painted).toBe(true);
    expect(result.at).toEqual([true, true]);
    expect(result.back).toBe(0);
    expect(result.same).toBe(true);
    expect(result.sword).toEqual(['hip', true]);
  });
