'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_anatomy.js',
  'js/portrait_figure.js',
  'js/portrait_poses.js',
  'data/figure_poses.js',
  'data/figure_kinds.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/figure-files');

test.describe.configure({ mode:'parallel' });

/* Every hand form the figure draws, the rest form first. */
const FORMS = ['relaxed', 'fist', 'open', 'clasped', 'onBelt', 'onHilt', 'holding'];

/* Test-only pose records: one per hand form. The first three share their
   arm targets and differ only in the hand. */
function arm(elbow, wrist, hand) {
  return { shoulder:{ at:'shoulder', x:0, y:0 }, elbow:elbow, wrist:wrist, hand:hand };
}
const HANG_ELBOW = { at:'waist', x:.82, y:-.02, female:{ x:.76 } };
const HANG_WRIST = { at:'hip', x:.8, y:-.04, female:{ x:.78 } };
function hanging(hand) {
  return { arms:{ right:arm(HANG_ELBOW, HANG_WRIST, hand), left:arm(HANG_ELBOW, HANG_WRIST, hand) } };
}
const POSES = {
  relaxed:hanging('relaxed'),
  fist:hanging('fist'),
  open:hanging('open'),
  clasped:{ arms:{
    right:arm({ at:'waist', x:.68, y:.02 }, { at:'waist', x:.34, y:.26 }, 'clasped'),
    left:arm({ at:'waist', x:.68, y:.02 }, { at:'waist', x:.34, y:.26 }, 'clasped') } },
  onBelt:{ arms:{
    right:arm({ at:'waist', x:.98, y:-.16 }, { at:'waist', x:.46, y:-.3 }, 'onBelt'),
    left:arm({ at:'waist', x:.98, y:-.16 }, { at:'waist', x:.46, y:-.3 }, 'onBelt') } },
  onHilt:{ arms:{
    right:arm(HANG_ELBOW, HANG_WRIST, 'relaxed'),
    left:arm({ at:'waist', x:.9, y:-.05 }, { at:'hip', x:.5, y:-.32 }, 'onHilt') },
  anchor:{ side:'left', x:-.04, y:.2, angle:-25 } },
  holding:{ arms:{
    right:arm({ at:'waist', x:.86, y:-.1 }, { at:'waist', x:.84, y:.4 }, 'holding'),
    left:arm(HANG_ELBOW, HANG_WRIST, 'relaxed') },
  anchor:{ side:'right', x:0, y:.27, angle:0 } }
};
/* Records that ask for too much: wrists clasped far apart, a hand
   clasped alone, a shoulder pulled to the hip and an unknown hand form. */
const STRAY = {
  wideClasp:{ arms:{
    right:arm({ at:'waist', x:.9, y:0 }, { at:'waist', x:.95, y:.3 }, 'clasped'),
    left:arm({ at:'waist', x:.9, y:0 }, { at:'waist', x:.95, y:.3 }, 'clasped') } },
  oneClasp:{ arms:{
    right:arm({ at:'waist', x:.7, y:0 }, { at:'waist', x:.3, y:.3 }, 'clasped'),
    left:arm(HANG_ELBOW, HANG_WRIST, 'relaxed') } },
  pulled:{ arms:{
    right:{ shoulder:{ at:'hip', x:0, y:0 }, elbow:HANG_ELBOW, wrist:HANG_WRIST, hand:'fist' },
    left:{ shoulder:{ at:'shoulder', x:.5, y:-.5 }, elbow:HANG_ELBOW, wrist:HANG_WRIST, hand:'probeUnknown' } } }
};

/* Shared page helpers, installed as window.__arms. Previews paint on a
   256 by 480 canvas, where a design pixel is a canvas pixel. */
function installHelpers() {
  const shapes = FB.portraitShapes;
  const canvas = function (w, h) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    return out;
  };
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
  const alphaAt = function (target, x, y) {
    return target.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data[3];
  };
  /* the width of the inked columns on one side of a column */
  const span = function (target, side, middle) {
    const data = target.getContext('2d').getImageData(0, 0, target.width, target.height).data;
    let min = Infinity, max = -Infinity;
    for (let y = 0; y < target.height; y++) {
      for (let x = 0; x < target.width; x++) {
        if ((side < 0 ? x >= middle : x <= middle) || !data[(y * target.width + x) * 4 + 3]) continue;
        if (x < min) min = x;
        if (x > max) max = x;
      }
    }
    return max >= min ? max - min + 1 : 0;
  };
  const snapshot = function () {
    return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  const paint = function (options) {
    const target = canvas(256, 480);
    shapes.preview(target, options);
    return target;
  };
  /* The figure scaffold a paint uses, read from the gown's form shading
     hook, with the build it was measured at. */
  const capture = function (paintFn) {
    let got = null;
    const previous = shapes.figure.setHook('formShade', function (ctx, part) {
      if (!got && part.view === 'figure' && part.layer === 'body') got = { body:part.body, build:part.spec.build };
    });
    try { paintFn(); } finally { shapes.figure.setHook('formShade', previous); }
    return got;
  };
  const previewBody = function (options) {
    return capture(function () { paint(Object.assign({}, options, { layer:'body' })); }).body;
  };
  const scratch = canvas(256, 480).getContext('2d');
  const inside = function (draw, point) {
    draw(scratch);
    return scratch.isPointInPath(point.x, point.y);
  };
  const posed = function (body, pose) { return Object.assign({}, body, { pose:pose }); };
  window.__arms = { canvas:canvas, hash:hash, inked:inked, alphaAt:alphaAt, span:span, snapshot:snapshot,
    paint:paint, capture:capture, previewBody:previewBody, inside:inside, posed:posed };
}

test('every hand form paints from test pose records for both sexes deterministically',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__arms, before = H.snapshot(), out = { forms:FB.portraitArms.handForms.slice(), sexes:{} };
      const ids = Object.keys(input.poses);
      const sheet = H.canvas(ids.length * 128, 480), sheetCtx = sheet.getContext('2d');
      ['m', 'f'].forEach(function (sex, row) {
        const spec = { sex:sex, age:30, lightSide:1, cloth:[120, 92, 64] };
        const painted = { hands:{}, stack:{}, same:[], inked:[] };
        ids.forEach(function (id, column) {
          const options = { pose:input.poses[id], spec:spec };
          const hands = H.paint(Object.assign({ layer:'hands' }, options));
          const stack = H.paint(options);
          painted.hands[id] = H.hash(hands);
          painted.stack[id] = H.hash(stack);
          if (H.inked(hands) > 0) painted.inked.push(id);
          sheetCtx.drawImage(stack, column * 128, row * 240, 128, 240);
        });
        /* painted again in reverse order, each form keeps its pixels */
        ids.slice().reverse().forEach(function (id) {
          const options = { pose:input.poses[id], spec:spec };
          if (H.hash(H.paint(Object.assign({ layer:'hands' }, options))) === painted.hands[id] &&
              H.hash(H.paint(options)) === painted.stack[id]) painted.same.push(id);
        });
        painted.same.sort();
        out.sexes[sex] = painted;
      });
      const today = FBDATA.figurePoses.today;
      out.today = { isDefault:today.default === true, hands:[today.arms.right.hand, today.arms.left.hand] };
      out.defaultHands = ['m', 'f'].map(function (sex) {
        const spec = { sex:sex, age:30 };
        /* a preview with no pose takes the selected one, the fallback for this figure */
        return H.hash(H.paint({ layer:'hands', spec:spec })) ===
          H.hash(H.paint({ layer:'hands', pose:FB.figurePose.fallback, spec:spec }));
      });
      out.sheet = sheet.toDataURL('image/png');
      out.pure = H.snapshot() === before;
      return out;
    }, { poses:POSES });

    await testInfo.attach('hand forms, men above and women below', {
      body:Buffer.from(result.sheet.split(',')[1], 'base64'), contentType:'image/png' });
    const used = new Set();
    Object.keys(POSES).forEach(function (id) {
      used.add(POSES[id].arms.right.hand); used.add(POSES[id].arms.left.hand);
    });
    expect(Array.from(used).sort()).toEqual(FORMS.slice().sort());
    expect(result.forms).toEqual(FORMS);
    const ids = Object.keys(POSES).sort();
    ['m', 'f'].forEach(function (sex) {
      const row = result.sexes[sex];
      expect(row.same, sex + ' repaints the same pixels').toEqual(ids);
      expect(row.inked.sort(), sex + ' draws hands for every form').toEqual(ids);
      expect(new Set(Object.values(row.hands)).size, sex + ' hand forms differ').toBe(ids.length);
      expect(new Set(Object.values(row.stack)).size, sex + ' figures differ').toBe(ids.length);
    });
    expect(FORMS.filter(function (id) { return result.sexes.m.hands[id] === result.sexes.f.hands[id]; })).toEqual([]);
    expect(result.today).toEqual({ isDefault:true, hands:['relaxed', 'relaxed'] });
    expect(result.defaultHands).toEqual([true, true]);
    expect(result.pure).toBe(true);
  });

test('the relaxed base pose turns the hands in with no palm, bends the elbows and clears every hem',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__arms, A = FB.portraitAnatomy, arms = FB.portraitArms, before = H.snapshot();
      const out = { problems:[], hems:{} };
      function check(ok, message) { if (!ok) out.problems.push(message); }
      /* the default record, and the record a figure no rule row matches takes,
         each with the smallest elbow bend it must keep */
      const rest = [{ pose:'today', bend:2 }, { pose:FB.figurePose.fallback, bend:0 }];
      ['m', 'f'].forEach(function (sex) {
        const spec = { sex:sex, age:30, lightSide:1 };
        const relaxedHands = H.paint({ layer:'hands', pose:input.poses.relaxed, spec:spec });
        const openHands = H.paint({ layer:'hands', pose:input.poses.open, spec:spec });
        rest.forEach(function (record) { [-1, 1].forEach(function (side) {
          const body = H.previewBody({ spec:spec, pose:record.pose }), frame = body.frame, hh = body.headH;
          const tag = sex + ' ' + record.pose + ' side ' + side + ': ';
          const hand = arms.handShape(body, side);
          check(hand.form === 'relaxed', tag + 'the base pose hand is ' + hand.form);
          check(hand.palm === false, tag + 'the relaxed hand shows its palm');
          check((hand.thumb.x - hand.x) * side < 0, tag + 'the relaxed thumb is not turned in');
          check(hand.dirY > .9, tag + 'the relaxed hand does not hang');
          const open = arms.handShape(H.posed(body, input.poses.open), side);
          check(open.palm === true && (open.thumb.x - open.x) * side > 0, tag + 'the open hand does not show its palm');
          const narrow = H.span(relaxedHands, side, frame.cx), wide = H.span(openHands, side, frame.cx);
          check(narrow > 0 && narrow < wide * .8, tag + 'relaxed hand ' + narrow + ' px against open palm ' + wide + ' px');
          const a = A.armPoints(body, side), joint = (side < 0 ? frame.right : frame.left).shoulder;
          const shoulderOut = (a.shoulderX - frame.cx) * side, elbowOut = (a.elbowX - frame.cx) * side;
          const wristOut = (a.wristX - frame.cx) * side;
          check(Math.abs(a.shoulderX - joint.x) < 1e-6 && Math.abs(a.shoulderY - joint.y) < 1e-6,
            tag + 'the shoulder is off its joint');
          check(elbowOut > frame.waist.half + body.armR * .84 * .5 - 1e-6 && elbowOut > shoulderOut && wristOut > shoulderOut,
            tag + 'the arm is not a little away from the body');
          const upper = Math.atan2((a.elbowX - a.shoulderX) * side, a.elbowY - a.shoulderY);
          const fore = Math.atan2((a.wristX - a.elbowX) * side, a.wristY - a.elbowY);
          const bend = (upper - fore) * 180 / Math.PI;
          check(bend > record.bend && bend < 25, tag + 'the elbow bends ' + bend.toFixed(1) + ' degrees');
          check(a.wristY > a.elbowY + hh * .4, tag + 'the forearm does not hang');
        }); });
        out.hems[sex] = ['doublet', 'tunic', 'robe'].map(function (kind) {
          const gaps = [], floors = [];
          rest.forEach(function (record) {
            const dressed = H.previewBody({ spec:spec, kind:kind, pose:record.pose });
            floors.push(dressed.floorLength);
            [-1, 1].forEach(function (side) {
              gaps.push(Math.abs(A.armPoints(dressed, side).wristY - dressed.hemY) / dressed.headH);
            });
          });
          return { kind:kind, floor:floors[0], clear:gaps.every(function (gap) { return gap >= .2; }) };
        });
      });
      out.pure = H.snapshot() === before;
      return out;
    }, { poses:POSES });

    expect(result.problems).toEqual([]);
    ['m', 'f'].forEach(function (sex) {
      expect(result.hems[sex]).toEqual([
        { kind:'doublet', floor:false, clear:true },
        { kind:'tunic', floor:false, clear:true },
        { kind:'robe', floor:true, clear:true }
      ]);
    });
    expect(result.pure).toBe(true);
  });

test('clasped hands meet at the waist, even when the record holds the wrists apart',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__arms, A = FB.portraitAnatomy, arms = FB.portraitArms, before = H.snapshot();
      const out = { problems:[], pixels:{} };
      function check(ok, message) { if (!ok) out.problems.push(message); }
      ['m', 'f'].forEach(function (sex) {
        const spec = { sex:sex, age:30, lightSide:-1 };
        const base = H.previewBody({ spec:spec }), frame = base.frame, hh = base.headH;
        [['clasped', input.poses.clasped], ['wideClasp', input.stray.wideClasp]].forEach(function (row) {
          const tag = sex + ' ' + row[0] + ': ', body = H.posed(base, row[1]);
          const right = arms.handShape(body, -1), left = arms.handShape(body, 1);
          check(right.form === 'clasped' && left.form === 'clasped', tag + 'the hands are not clasped');
          const clasp = right.clasp;
          check(!!clasp && !!left.clasp && Math.abs(clasp.x - left.clasp.x) < 1e-9 &&
            Math.abs(clasp.y - left.clasp.y) < 1e-9, tag + 'the hands clasp at different points');
          if (!clasp) return;
          check(Math.abs(clasp.x - frame.cx) < hh * .02, tag + 'the clasp is off the middle');
          check(clasp.y > frame.waist.y - hh * .1 && clasp.y < frame.hip.y, tag + 'the clasp is not at the waist');
          [-1, 1].forEach(function (side) {
            check(H.inside(function (ctx) { A.handPath(ctx, body, side); }, clasp),
              tag + 'hand ' + side + ' does not reach the clasp');
          });
          const hands = H.paint({ layer:'hands', pose:row[1], spec:spec });
          out.pixels[sex + ':' + row[0]] = H.alphaAt(hands, clasp.x, clasp.y) > 0;
          if (row[0] === 'clasped') {
            const relaxed = H.paint({ layer:'hands', pose:input.poses.relaxed, spec:spec });
            out.pixels[sex + ':relaxed'] = H.alphaAt(relaxed, frame.cx, clasp.y) > 0;
          }
        });
        const alone = H.posed(base, input.stray.oneClasp), hand = arms.handShape(alone, -1);
        check(hand.form === 'clasped' && Math.abs(hand.clasp.x - frame.cx) < 1e-9 &&
          H.inside(function (ctx) { A.handPath(ctx, alone, -1); }, hand.clasp),
          sex + ' a hand clasped alone does not reach the middle');
        check(arms.handShape(alone, 1).clasp === null, sex + ' the relaxed hand of a lone clasp is clasped');
      });
      out.pure = H.snapshot() === before;
      return out;
    }, { poses:POSES, stray:STRAY });

    expect(result.problems).toEqual([]);
    expect(result.pixels).toEqual({
      'm:clasped':true, 'm:wideClasp':true, 'm:relaxed':false,
      'f:clasped':true, 'f:wideClasp':true, 'f:relaxed':false
    });
    expect(result.pure).toBe(true);
  });

test('arms stay on the frame shoulder joints and hands on the wrists at three builds, and grips close on the anchor',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__arms, A = FB.portraitAnatomy, arms = FB.portraitArms, before = H.snapshot();
      const out = { problems:[], builds:{}, checked:0 };
      function check(ok, message) { if (!ok) out.problems.push(message); }
      const state = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
      FBDATA.cultures.arm_probe_culture = { name:'Arm Probe', tradition:'other', dyn:'of_place',
        appearance:{ tone:1.2, fair:.3, red:.1 }, male:['Probe'], female:['Probe'] };
      FB.invalidateCultureData();
      const bodies = {};
      try {
        ['m', 'f'].forEach(function (sex) {
          const rows = [];
          for (let i = 0; i < 40; i++) {
            const person = { id:'arm-probe-' + sex + '-' + i, name:'Arm Probe', sex:sex, born:837,
              culture:'arm_probe_culture', religion:'catholic', dyn:'of Probe', health:8, traits:[],
              station:0, role:'none' };
            FB.clearPortraitCache();
            const got = H.capture(function () {
              FB.paintPaperDoll(H.canvas(192, 360), person, state,
                { tier:0, profession:'none', loadout:{}, transparent:true });
            });
            if (got) rows.push(got);
          }
          rows.sort(function (a, b) { return a.build - b.build; });
          const picked = [rows[0], rows[Math.floor(rows.length / 2)], rows[rows.length - 1]];
          out.builds[sex] = { count:rows.length, builds:picked.map(function (row) { return row.build; }),
            armR:picked[2].body.armR / picked[0].body.armR };
          bodies[sex] = picked.map(function (row) { return row.body; });
        });
      } finally {
        delete FBDATA.cultures.arm_probe_culture;
        FB.invalidateCultureData();
        FB.clearPortraitCache();
      }
      const records = Object.keys(input.poses).map(function (id) { return [id, input.poses[id]]; })
        .concat(Object.keys(input.stray).map(function (id) { return [id, input.stray[id]]; }))
        .concat([['default', null]]);
      ['m', 'f'].forEach(function (sex) {
        bodies[sex].forEach(function (body, build) {
          const frame = body.frame, hh = body.headH;
          records.forEach(function (row) {
            const posed = row[1] ? H.posed(body, row[1]) : body;
            [-1, 1].forEach(function (side) {
              const tag = sex + ' build ' + build + ' ' + row[0] + ' side ' + side + ': ';
              const joint = (side < 0 ? frame.right : frame.left).shoulder;
              const a = A.armPoints(posed, side), g = arms.armGeometry(posed, side);
              const off = Math.hypot(a.shoulderX - joint.x, a.shoulderY - joint.y);
              check(off <= hh * (row[0] === 'pulled' ? .12 : 0) + 1e-6, tag + 'the shoulder is ' + (off / hh).toFixed(3) + ' heads off its joint');
              const sleeve = function (ctx) { A.sleevePath(ctx, posed, side); };
              const along = [
                { x:a.shoulderX + g.u1.x * hh * .06, y:a.shoulderY + g.u1.y * hh * .06 },
                { x:a.shoulderX - side * body.armR * .5, y:a.shoulderY + hh * .06 },
                { x:(a.shoulderX + a.elbowX) / 2, y:(a.shoulderY + a.elbowY) / 2 },
                { x:a.elbowX, y:a.elbowY },
                { x:(a.elbowX + a.wristX) / 2, y:(a.elbowY + a.wristY) / 2 },
                { x:a.wristX - g.u2.x * hh * .06, y:a.wristY - g.u2.y * hh * .06 }
              ];
              along.forEach(function (point, i) {
                check(H.inside(sleeve, point), tag + 'sleeve point ' + i + ' is outside the sleeve');
              });
              const hand = arms.handShape(posed, side);
              check(Math.hypot(hand.x - a.wristX, hand.y - a.wristY) <= hh * .02, tag + 'the hand starts off the wrist');
              check(H.inside(function (ctx) { A.handPath(ctx, posed, side); },
                { x:hand.x + hand.dirX * hand.length * .12, y:hand.y + hand.dirY * hand.length * .12 }),
              tag + 'the hand is not joined to its wrist');
              if (row[0] === 'pulled') check(hand.form === (side < 0 ? 'fist' : 'relaxed'), tag + 'drew ' + hand.form);
              out.checked++;
            });
          });
          const grip = arms.handShape(H.posed(body, input.poses.holding), -1);
          const anchor = arms.poseAnchor(H.posed(body, input.poses.holding));
          check(!!grip.grip && !!anchor && Math.hypot(grip.grip.x - anchor.x, grip.grip.y - anchor.y) < hh * .01 &&
            Math.abs(grip.grip.axisX) < 1e-9 && grip.grip.axisY === -1, sex + ' build ' + build + ': the grip misses its anchor');
          const hilt = arms.handShape(H.posed(body, input.poses.onHilt), 1);
          const hiltAnchor = arms.poseAnchor(H.posed(body, input.poses.onHilt));
          const turn = -25 * Math.PI / 180;
          check(!!hilt.grip && Math.hypot(hilt.grip.x - hiltAnchor.x, hilt.grip.y - hiltAnchor.y) < hh * .03 &&
            Math.abs(hilt.grip.axisX - Math.sin(turn)) < 1e-9 && Math.abs(hilt.grip.axisY + Math.cos(turn)) < 1e-9,
          sex + ' build ' + build + ': the hilt hand misses its anchor');
        });
      });
      /* the held item's angle turns the grip */
      const leaning = JSON.parse(JSON.stringify(input.poses.holding));
      leaning.anchor.angle = 40;
      const spec = { sex:'m', age:30 };
      const upright = H.hash(H.paint({ layer:'hands', pose:input.poses.holding, spec:spec }));
      const leant = H.hash(H.paint({ layer:'hands', pose:leaning, spec:spec }));
      const leanAxis = arms.handShape(H.posed(H.previewBody({ spec:spec }), leaning), -1).grip;
      out.angle = { differs:upright !== leant,
        outward:leanAxis.axisX < 0 && Math.abs(leanAxis.axisX + Math.sin(40 * Math.PI / 180)) < 1e-9 };
      out.pure = H.snapshot() === before;
      return out;
    }, { poses:POSES, stray:STRAY });

    expect(result.problems).toEqual([]);
    ['m', 'f'].forEach(function (sex) {
      const row = result.builds[sex];
      expect(row.count, sex + ' figures measured').toBe(40);
      expect(row.builds[0], sex + ' slight build').toBeLessThan(.3);
      expect(row.builds[2], sex + ' heavy build').toBeGreaterThan(.7);
      expect(row.armR, sex + ' arm width grows with build').toBeGreaterThan(1.1);
    });
    expect(result.checked).toBe(2 * 3 * (Object.keys(POSES).length + Object.keys(STRAY).length + 1) * 2);
    expect(result.angle).toEqual({ differs:true, outward:true });
    expect(result.pure).toBe(true);
  });

test('hands are about three quarters of the face long, taper to a wrist left open at the sleeve and keep a child’s scale',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__arms, A = FB.portraitAnatomy, arms = FB.portraitArms, before = H.snapshot();
      const out = { problems:[], reach:{} };
      function check(ok, message) { if (!ok) out.problems.push(message); }
      const ctx = H.canvas(256, 480).getContext('2d');
      /* rows of the hand's outline across it, from its start toward the
         fingertips: the hand widths each row covers */
      function rows(body, side, h) {
        A.handPath(ctx, body, side);
        const out = [];
        for (let t = 0; t <= 1.4; t += .02) {
          let n = 0;
          for (let u = -2; u <= 2; u += .02) {
            const p = arms.handPoint(h, u, t);
            if (ctx.isPointInPath(p.x, p.y)) n++;
          }
          out.push({ t:t, across:n * .02 });
        }
        return out;
      }
      ['m', 'f'].forEach(function (sex) {
        const ratio = {};
        [['adult', 30], ['child', 9]].forEach(function (row) {
          const body = H.previewBody({ spec:{ sex:sex, age:row[1] } });
          if (!body) { check(false, sex + ' ' + row[0] + ': no figure body'); return; }
          [-1, 1].forEach(function (side) {
            const tag = sex + ' ' + row[0] + ' side ' + side + ': ', h = arms.handShape(body, side);
            const cut = rows(body, side, h).filter(function (r) { return r.across > 0; });
            const tip = cut.length ? cut[cut.length - 1].t : 0, reach = tip * h.length / body.headH;
            if (side === 1) { out.reach[sex + ':' + row[0]] = Math.round(reach * 100) / 100; ratio[row[0]] = reach * body.headH / body.handLen; }
            if (row[0] === 'adult') check(reach > .56 && reach < .74, tag + 'the relaxed hand is ' + reach.toFixed(2) + ' heads long');
            const wrist = cut.filter(function (r) { return r.t <= .06; });
            const palm = Math.max.apply(null, cut.filter(function (r) { return r.t >= .25 && r.t <= .55; })
              .map(function (r) { return r.across; }));
            check(wrist.length && wrist.every(function (r) { return r.across < palm * .8 && r.across < 1; }),
              tag + 'the wrist is not narrower than the palm');
          });
        });
        check(ratio.adult && ratio.child && Math.abs(ratio.child - ratio.adult) < .03,
          sex + ': a child’s hand does not keep its body’s hand measure');
        /* every form leaves its outline open at the wrist, so no line
           crosses the hand where it leaves the sleeve */
        const base = H.previewBody({ spec:{ sex:sex, age:30 } });
        Object.keys(input.poses).forEach(function (id) {
          [-1, 1].forEach(function (side) {
            const body = H.posed(base, input.poses[id]), h = arms.handShape(body, side);
            const mid = arms.handPoint(h, 0, 0), inside = arms.handPoint(h, 0, .3);
            A.handEdge(ctx, body, side);
            ctx.lineWidth = 1;
            check(!ctx.isPointInStroke(mid.x, mid.y), sex + ' ' + id + ' side ' + side + ': a line crosses the wrist');
            A.handPath(ctx, body, side);
            check(ctx.isPointInPath(inside.x, inside.y), sex + ' ' + id + ' side ' + side + ': the hand is hollow');
          });
        });
        /* a gripping hand draws the front of its grip over the grip point */
        const holding = H.paint({ layer:'hands', pose:input.poses.holding, spec:{ sex:sex, age:30 } });
        const grip = arms.handShape(H.posed(base, input.poses.holding), -1).grip;
        check(H.alphaAt(holding, grip.x, grip.y) > 200, sex + ': nothing is painted over the grip');
      });
      out.pure = H.snapshot() === before;
      return out;
    }, { poses:POSES });

    expect(result.problems).toEqual([]);
    expect(Object.keys(result.reach).sort()).toEqual(['f:adult', 'f:child', 'm:adult', 'm:child']);
    expect(result.reach['m:child']).toBeLessThan(result.reach['m:adult']);
    expect(result.pure).toBe(true);
  });
