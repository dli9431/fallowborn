'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/portrait.js',
  'js/portrait_anatomy.js',
  'js/portrait_figure.js',
  'js/portrait_poses.js',
  'data/figure_poses.js',
  'data/wardrobes.js',
  'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { installPageGuards } = require('../support/page-contract');

/* The standing figure's body, legs, feet and women's shape: the body frame
   for both sexes at three builds and three hem lengths, the torso, leg and
   shoe outlines, the leg windings, deterministic painting, and a fixed set
   of figures whose pixels change only below the chin. Every case opens its
   own page. */
test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');
const HEM_LENGTHS = ['short', 'knee', 'floor'];
const FRAME_KEYS = ['cx', 'headH', 'neckBase', 'chest', 'bust', 'waist', 'hip', 'right', 'left'];
const SIDE_KEYS = ['shoulder', 'knee', 'ankle', 'sole'];

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* Page probe, installed as window.__fw03: a probe culture with no costume
   of its own and one test wardrobe per hem length, worn through the 867 era
   costume with every dresses entry and item art profile set aside. A shot
   paints a transparent 256 by 480 figure (one canvas pixel per design
   pixel) and catches the body, frame and pose its garment shades. */
function installProbe() {
  const state = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
  const HEMS = { short:'doublet', knee:'tunic', floor:'robe' };
  const P = { state:state, hems:Object.keys(HEMS), undo:null };
  P.setUp = function () {
    const era = FB.campaignEra(state);
    const saved = { wardrobes:FBDATA.wardrobes, profiles:FBDATA.itemArtProfiles,
      costume:FBDATA.eras[era].costume };
    const copy = {};
    Object.keys(saved.wardrobes).forEach(function (id) {
      const wardrobe = saved.wardrobes[id];
      if (wardrobe && wardrobe.dresses) {
        copy[id] = Object.assign({}, wardrobe);
        delete copy[id].dresses;
      } else copy[id] = wardrobe;
    });
    P.hems.forEach(function (hem) {
      copy['fw03_probe_' + hem] = { garments:[{ garment:HEMS[hem], color:[92, 70, 50] }] };
    });
    FBDATA.wardrobes = copy;
    FBDATA.itemArtProfiles = {};
    FBDATA.cultures.fw03_probe_culture = { name:'Figure Body Probe', tradition:'other', dyn:'of_place',
      appearance:{ tone:1.2, fair:.3, red:.1 }, male:['Probe'], female:['Probe'] };
    FB.invalidateCultureData();
    P.dress = function (hem) {
      FBDATA.eras[era].costume = 'fw03_probe_' + hem;
      FB.clearPortraitCache();
    };
    P.undo = function () {
      FBDATA.wardrobes = saved.wardrobes;
      FBDATA.itemArtProfiles = saved.profiles;
      FBDATA.eras[era].costume = saved.costume;
      delete FBDATA.cultures.fw03_probe_culture;
      FB.invalidateCultureData();
      FB.clearPortraitCache();
    };
  };
  P.tearDown = function () {
    if (P.undo) P.undo();
    P.undo = null;
  };
  P.person = function (id, sex) {
    return { id:id, name:'Probe ' + id, sex:sex, born:837, culture:'fw03_probe_culture',
      religion:'catholic', dyn:'of Probe', health:8, traits:[], station:0, role:'none' };
  };
  P.opts = function (tier) {
    return { tier:tier || 0, profession:'none', loadout:{}, transparent:true };
  };
  /* The ids with the lowest, middle and highest build among a fixed range. */
  P.builds = function (sex) {
    const rows = [];
    for (let i = 0; i < 240; i++) {
      const c = P.person('fw03-' + sex + '-' + i, sex);
      rows.push({ id:c.id, build:FB.characterLook(c, 867, state, P.opts()).build });
    }
    rows.sort(function (a, b) { return a.build - b.build || (a.id < b.id ? -1 : 1); });
    const mid = rows.slice().sort(function (a, b) {
      return Math.abs(a.build - .5) - Math.abs(b.build - .5) || (a.id < b.id ? -1 : 1);
    })[0];
    return [rows[0], mid, rows[rows.length - 1]];
  };
  P.shot = function (c, tier) {
    let caught = null;
    const hooks = FB.portraitShapes.figure;
    const previous = hooks.setHook('formShade', function (ctx, part, outline) {
      if (!caught && part.view === 'figure' && part.body) {
        const m = ctx.getTransform();
        caught = { part:part, matrix:[m.a, m.b, m.c, m.d, m.e, m.f] };
      }
      return previous(ctx, part, outline);
    });
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 480;
    try {
      FB.clearPortraitCache();
      FB.paintPaperDoll(canvas, c, state, P.opts(tier));
    } finally {
      hooks.setHook('formShade', previous);
    }
    return { canvas:canvas, part:caught && caught.part, matrix:caught && caught.matrix };
  };
  P.hash = function (canvas) {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  };
  P.rowHashes = function (canvas) {
    const w = canvas.width, data = canvas.getContext('2d').getImageData(0, 0, w, canvas.height).data;
    const rows = [];
    for (let y = 0; y < canvas.height; y++) {
      let value = 2166136261;
      for (let i = y * w * 4; i < (y + 1) * w * 4; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
      rows.push(value >>> 0);
    }
    return rows;
  };
  P.bust = function (c) {
    FB.clearPortraitCache();
    const canvas = document.createElement('canvas');
    canvas.width = 96; canvas.height = 108;
    FB.paintPortrait(canvas, c, 867, Object.assign({ state:state }, P.opts()));
    return P.hash(canvas);
  };
  window.__fw03 = P;
}

test('the body frame gives both sexes sloped shoulders, legs, turned-out feet and a clear rest wrist at three builds and three hem lengths',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const P = window.__fw03, A = FB.portraitAnatomy, out = { figures:[], feet:{} };
      const scratch = document.createElement('canvas');
      scratch.width = 256; scratch.height = 480;
      const ctx = scratch.getContext('2d');
      function inside(draw, x, y) { draw(); return ctx.isPointInPath(x, y); }
      function round(value) { return Math.round(value * 1000) / 1000; }
      P.setUp();
      try {
        ['m', 'f'].forEach(function (sex) {
          P.builds(sex).forEach(function (row, buildIndex) {
            P.hems.forEach(function (hem) {
              P.dress(hem);
              const c = P.person(row.id, sex);
              const shot = P.shot(c, 0), again = P.shot(c, 0);
              const b = shot.part.body, fr = shot.part.frame, hh = b.headH, cx = fr.cx;
              const gown = function () { A.gownPath(ctx, b); };
              const sides = [['right', -1], ['left', 1]];
              const record = { sex:sex, build:buildIndex, buildValue:round(row.build), hem:hem,
                hemLength:b.floorLength ? 'floor' : (b.hemY < b.hipY ? 'short' : 'knee'),
                deterministic:P.hash(shot.canvas) === P.hash(again.canvas),
                keys:Object.keys(fr),
                sideKeys:Object.keys(fr.left).concat(Object.keys(fr.right)),
                bust:fr.bust ? 'object' : String(fr.bust),
                neck:round((fr.neckBase.y - b.chinY) / hh),
                neckHalf:round(fr.neckBase.half / hh) };
              /* shoulders: below and outside the neck, on the torso outline,
                 which falls steadily from the neck past the joint */
              record.shoulders = sides.map(function (pair) {
                const joint = fr[pair[0]].shoulder, s = pair[1];
                gown();
                ctx.lineWidth = 2;
                const onOutline = ctx.isPointInStroke(joint.x, joint.y);
                const above = inside(gown, joint.x, joint.y - hh * .04);
                const below = inside(gown, joint.x, joint.y + hh * .05);
                let falls = true, last = -Infinity, steps = 0;
                const from = fr.neckBase.half + 1, to = Math.abs(joint.x - cx) + hh * .04;
                for (let dx = from; dx <= to; dx += 1) {
                  let top = null;
                  for (let y = fr.neckBase.y - hh * .1; y <= joint.y + hh * .2; y += .25) {
                    if (inside(gown, cx + s * dx, y)) { top = y; break; }
                  }
                  if (top === null || top < last - .3) falls = false;
                  last = top === null ? last : top;
                  steps++;
                }
                return { out:round(Math.abs(joint.x - cx) / hh), drop:round((joint.y - fr.neckBase.y) / hh),
                  slope:round(joint.slope), onOutline:onOutline, above:above, below:below,
                  falls:falls && steps > 10 };
              });
              /* widths in head units and the outline through them */
              record.widths = { chest:round(fr.chest.half / hh), waist:round(fr.waist.half / hh),
                hip:round(fr.hip.half / hh), bust:fr.bust ? round(fr.bust.half / hh) : 0 };
              const reachesHip = b.hemY > b.hipY + hh * .04;
              record.outline = {
                waistOut:sides.every(function (pair) {
                  return !inside(gown, cx + pair[1] * fr.waist.half * 1.08, fr.waist.y);
                }),
                waistIn:inside(gown, cx + fr.waist.half * .9, fr.waist.y),
                bustIn:!fr.bust || sides.every(function (pair) {
                  return inside(gown, cx + pair[1] * fr.bust.half * .96, fr.bust.y);
                }),
                hipIn:!reachesHip || sides.every(function (pair) {
                  return inside(gown, cx + pair[1] * fr.hip.half * .96, fr.hip.y);
                })
              };
              /* legs: thighs overlap above the crotch, then taper through the
                 knee to the ankle */
              record.legs = {
                crotch:sides.every(function (pair) {
                  return inside(function () { A.legPath(ctx, b, pair[1]); }, cx, b.crotchY - hh * .04);
                }),
                taper:sides.every(function (pair) {
                  const own = fr[pair[0]];
                  return own.knee.half > own.ankle.half && own.knee.y > fr.hip.y &&
                    own.ankle.y > own.knee.y && own.sole.y > own.ankle.y;
                }),
                kneesIn:sides.every(function (pair) {
                  return Math.abs(fr[pair[0]].knee.x - cx) < Math.abs(fr[pair[0]].ankle.x - cx);
                })
              };
              /* a foot shows its length turned out: the shoe reaches well
                 outside the ankle and barely inside it */
              record.feet = sides.every(function (pair) {
                const s = pair[1], ankle = fr[pair[0]].ankle, sole = fr[pair[0]].sole;
                const shoe = function () { A.shoePath(ctx, b, s); };
                return inside(shoe, ankle.x + s * hh * .26, sole.y - hh * .03) &&
                  !inside(shoe, ankle.x - s * hh * .26, sole.y - hh * .03) &&
                  s * (sole.x - ankle.x) > 0;
              });
              /* the rest wrist (the default pose's wrist target) against the hem */
              record.wrist = sides.map(function (pair) {
                const arm = pair[1] < 0 ? shot.part.pose.arms.right : shot.part.pose.arms.left;
                const wrist = A.poseTarget(b, pair[1], arm.wrist);
                return { below:round((wrist.y - b.hemY) / hh), hand:round(b.handLen / hh) };
              });
              out.figures.push(record);
              if (buildIndex === 1 && hem === 'knee') {
                /* footwear kinds draw their own shapes */
                const ankle = fr.left.ankle, sole = fr.left.sole;
                const kinds = ['shoes', 'boots', 'mail_boots', 'plate_boots', 'figureProbeUnknown', undefined];
                const shapes = kinds.map(function (kind) {
                  const shoe = function () { A.shoePath(ctx, b, 1, kind); };
                  let mask = '';
                  for (let y = sole.y - hh * .75; y <= sole.y + hh * .06; y += hh * .05) {
                    for (let x = ankle.x - hh * .4; x <= ankle.x + hh * .7; x += hh * .05) {
                      mask += inside(shoe, x, y) ? '1' : '0';
                    }
                  }
                  let reach = 0;
                  for (let x = ankle.x; x <= ankle.x + hh; x += hh * .01) {
                    if (inside(shoe, x, sole.y - hh * .02)) reach = round((x - ankle.x) / hh);
                  }
                  return { mask:mask, reach:reach,
                    shin:inside(shoe, ankle.x, sole.y - b.shoeH * 1.6),
                    ankle:inside(shoe, ankle.x, sole.y - b.shoeH * .5) };
                });
                out.feet[sex] = {
                  distinct:new Set(shapes.slice(0, 4).map(function (shape) { return shape.mask; })).size,
                  fallback:[shapes[4].mask === shapes[0].mask, shapes[5].mask === shapes[0].mask],
                  shin:shapes.slice(0, 4).map(function (shape) { return shape.shin; }),
                  ankle:shapes.slice(0, 4).every(function (shape) { return shape.ankle; }),
                  reach:shapes.slice(0, 4).map(function (shape) { return shape.reach; })
                };
              }
            });
          });
        });
      } finally {
        P.tearDown();
      }
      return out;
    });

    expect(result.figures.length).toBe(18);
    const byKey = {};
    result.figures.forEach(function (row) {
      const label = row.sex + ' build ' + row.build + ' (' + row.buildValue + ') ' + row.hem;
      byKey[row.sex + row.build + row.hem] = row;
      expect(row.hemLength, label).toBe(row.hem);
      expect(row.deterministic, label + ' paints the same pixels twice').toBe(true);
      expect(row.keys, label).toEqual(expect.arrayContaining(FRAME_KEYS));
      expect(row.sideKeys, label).toEqual(expect.arrayContaining(SIDE_KEYS));
      expect(row.bust, label).toBe(row.sex === 'f' ? 'object' : 'null');
      /* a short neck: the garment meets it within .15 of a head below the chin */
      expect(row.neck, label).toBeGreaterThan(0);
      expect(row.neck, label).toBeLessThanOrEqual(.15);
      row.shoulders.forEach(function (joint, i) {
        const side = label + (i ? ' left' : ' right') + ' shoulder';
        expect(joint.out, side).toBeGreaterThan(row.neckHalf);
        expect(joint.drop, side).toBeGreaterThan(.08);
        expect(joint.slope, side).toBeGreaterThanOrEqual(.25);
        expect(joint.slope, side).toBeLessThanOrEqual(.5);
        expect([joint.onOutline, joint.above, joint.below, joint.falls], side).toEqual([true, false, true, true]);
      });
      expect(row.shoulders[0].out, label + ' shoulders match').toBeCloseTo(row.shoulders[1].out, 3);
      expect(row.outline, label).toEqual({ waistOut:true, waistIn:true, bustIn:true, hipIn:true });
      expect(row.legs, label).toEqual({ crotch:true, taper:true, kneesIn:true });
      expect(row.feet, label + ' feet turn out').toBe(true);
      row.wrist.forEach(function (wrist, i) {
        const side = label + (i ? ' left' : ' right') + ' rest wrist';
        if (row.hem === 'short') {
          /* below the hem */
          expect(wrist.below, side).toBeGreaterThanOrEqual(.25);
        } else {
          /* well above it: the whole hand hangs clear of the hem */
          expect(-wrist.below, side).toBeGreaterThanOrEqual(wrist.hand + .1);
        }
      });
      if (row.sex === 'f') {
        expect(row.widths.waist, label + ' waist narrower than bust').toBeLessThan(row.widths.bust * .85);
        expect(row.widths.waist, label + ' waist narrower than hips').toBeLessThan(row.widths.hip * .8);
      }
    });
    /* a woman's own outline against a man's at the same build */
    [0, 1, 2].forEach(function (build) {
      HEM_LENGTHS.forEach(function (hem) {
        const man = byKey['m' + build + hem], woman = byKey['f' + build + hem];
        const label = 'build ' + build + ' ' + hem;
        expect(woman.shoulders[1].out, label + ' narrower shoulders').toBeLessThan(man.shoulders[1].out);
        expect(woman.shoulders[1].slope, label + ' more sloped').toBeGreaterThan(man.shoulders[1].slope);
        expect(woman.widths.hip, label + ' wider hips').toBeGreaterThan(man.widths.hip);
        expect(woman.widths.waist, label + ' narrower waist').toBeLessThan(man.widths.waist);
      });
      expect(byKey['m' + build + 'knee'].buildValue).toBe(byKey['m' + build + 'short'].buildValue);
    });
    expect(byKey.m0knee.buildValue).toBeLessThan(byKey.m1knee.buildValue);
    expect(byKey.m1knee.buildValue).toBeLessThan(byKey.m2knee.buildValue);
    expect(byKey.f0knee.buildValue).toBeLessThan(byKey.f2knee.buildValue);
    expect(byKey.m2knee.widths.waist).toBeGreaterThan(byKey.m0knee.widths.waist);
    ['m', 'f'].forEach(function (sex) {
      const feet = result.feet[sex];
      expect(feet.distinct, sex + ' footwear kinds draw four shapes').toBe(4);
      expect(feet.fallback, sex + ' an unknown or absent kind draws the shoe').toEqual([true, true]);
      expect(feet.shin, sex + ' only boots rise up the shin').toEqual([false, true, true, true]);
      expect(feet.ankle, sex + ' every kind closes over the ankle').toBe(true);
      expect(feet.reach[0], sex + ' the shoe shows the foot turned out').toBeGreaterThanOrEqual(.27);
      expect(feet.reach[3], sex + ' sabatons end in a longer point').toBeGreaterThan(feet.reach[0]);
    });
  });

test('working men wind their shins in slanted, curved turns and the landed do not',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const P = window.__fw03, A = FB.portraitAnatomy, out = {};
      function recorder() {
        const calls = [], target = { calls:calls };
        ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'closePath',
          'clip', 'stroke', 'fill', 'fillRect', 'ellipse', 'arc', 'rect'].forEach(function (name) {
          target[name] = function () { calls.push([name].concat(Array.prototype.slice.call(arguments))); };
        });
        return target;
      }
      const q = { scale:1, strokeFloor:1, bold:1, fine:true, grow:1 };
      P.setUp();
      try {
        P.dress('knee');
        const c = P.person(P.builds('m')[1].id, 'm');
        let landedTier = 0;
        for (let tier = 1; tier < 8 && !landedTier; tier++) {
          if (FB.station.isLanded(FB.characterLook(c, 867, P.state, P.opts(tier)), null)) landedTier = tier;
        }
        out.landedTier = landedTier;
        [['working', 0], ['landed', landedTier]].forEach(function (row) {
          const shot = P.shot(c, row[1]), b = shot.part.body, spec = shot.part.spec;
          out[row[0]] = [-1, 1].map(function (side) {
            const ctx = recorder();
            A.legDetail(ctx, b, spec, [60, 50, 40], side, q);
            const calls = ctx.calls, band = calls.map(function (call) { return call[0]; }).indexOf('fillRect');
            const after = band < 0 ? [] : calls.slice(band + 1);
            const turns = [];
            for (let i = 0; i + 1 < after.length; i++) {
              if (after[i][0] === 'moveTo' && after[i + 1][0] === 'quadraticCurveTo') {
                const start = after[i], curve = after[i + 1];
                turns.push({
                  bows:curve[2] > Math.max(start[2], curve[4]),
                  slants:(curve[4] - start[2]) * side > 0,
                  across:Math.abs(curve[3] - start[1]) > b.legAnkle * 2
                });
              }
            }
            return { band:band >= 0, kneecap:calls.some(function (call) { return call[0] === 'ellipse'; }),
              straight:after.filter(function (call) { return call[0] === 'lineTo'; }).length,
              turns:turns.length,
              wrapped:turns.every(function (turn) { return turn.bows && turn.slants && turn.across; }) };
          });
          /* the painted shin: light and dark alternate down the middle of
             the near leg where the turns overlap */
          const ctx2d = shot.canvas.getContext('2d'), m = shot.matrix;
          const x = Math.round(m[0] * shot.part.frame.left.knee.x * .5 + m[0] * shot.part.frame.left.ankle.x * .5 + m[4]);
          const top = Math.round(m[3] * (b.kneeY + b.headH * .12) + m[5]);
          const bottom = Math.round(m[3] * (b.ankleY - b.headH * .06) + m[5]);
          const data = ctx2d.getImageData(x, top, 1, bottom - top).data;
          let swings = 0, previous = null, trend = 0;
          for (let i = 0; i < data.length; i += 4) {
            const light = data[i] + data[i + 1] + data[i + 2];
            if (previous !== null && Math.abs(light - previous) > 6) {
              const sign = light > previous ? 1 : -1;
              if (sign !== trend) { swings++; trend = sign; }
            }
            previous = light;
          }
          out[row[0] + 'Swings'] = swings;
        });
      } finally {
        P.tearDown();
      }
      return out;
    });
    expect(result.landedTier, 'a landed rank exists').toBeGreaterThan(0);
    result.working.forEach(function (leg, i) {
      const label = (i ? 'left' : 'right') + ' leg';
      expect(leg.band, label + ' is wound').toBe(true);
      expect(leg.kneecap, label + ' shows its kneecap').toBe(true);
      expect(leg.straight, label + ' has no straight stripes').toBe(0);
      expect(leg.turns, label + ' turns').toBeGreaterThanOrEqual(12);
      expect(leg.wrapped, label + ' every turn slants and bows across the shin').toBe(true);
    });
    result.landed.forEach(function (leg, i) {
      const label = (i ? 'left' : 'right') + ' landed leg';
      expect(leg.band, label + ' is not wound').toBe(false);
      expect(leg.kneecap, label + ' shows its kneecap').toBe(true);
    });
    expect(result.workingSwings, 'the painted turns read down the shin').toBeGreaterThanOrEqual(8);
    expect(result.workingSwings).toBeGreaterThan(result.landedSwings);
  });

/* ---------- a fixed set of figures before and after ----------
   The painter before this change is rebuilt from the current sources: the
   body and legs block of js/portrait_anatomy.js and bodyParameters and
   fullBodyFrame in js/portrait.js come back from the text below, and every
   other line is today's. Both builds paint the same adult figures with no
   gear; every pixel above the chin stays the same, every figure changes
   below it, the busts stay the same, and the frame keeps its heights in
   heads. */
const BODY_OPEN = '  /* ===== Figures and garments: body and legs =====';
const BODY_CLOSE = '  /* ===== end body and legs ===== */\n';
const PARAMETERS_OPEN = '  function bodyParameters(spec, p) {\n';
const PARAMETERS_NEXT = '  function faceFrame(anchors, p, spec) {\n';
const FRAME_OPEN = '  function fullBodyFrame(f, spec, ground) {\n';
const FRAME_NEXT = '  function shiftScaffold(scaffold, dy) {\n';
const BEFORE_BODY_BLOCK = `  /* ===== Figures and garments: body and legs =====
     The body frame: named points of the standing figure in design pixels,
     computed from today's proportions. Central points (neckBase, chest,
     bust on a woman's frame, waist, hip) carry x, y and a half width; the
     right and left sides (the wearer's own, so right is the viewer's left,
     side -1) carry the shoulder joint with its slope, and the knee, ankle
     and sole. A shoulder's slope is how far the joint drops below the neck
     base per pixel outward. */
  function frameSide(b, side) {
    var hh=b.headH;
    var shoulder={x:b.cx+side*hh*(b.fem?.600:.655),y:b.shoulderY-hh*.02};
    var neckX=b.cx+side*b.shoulderHalf*.34,neckY=b.shoulderY-4;
    shoulder.slope=(shoulder.y-neckY)/Math.max(1,Math.abs(shoulder.x-neckX));
    return {
      shoulder:shoulder,
      knee:{x:b.cx+side*b.stance,y:b.kneeY,half:b.legKnee},
      ankle:{x:b.cx+side*b.stance*.92,y:b.ankleY,half:b.legAnkle},
      sole:{x:b.cx+side*b.stance*.95,y:b.soleY,half:b.shoeW}
    };
  }
  function bodyFrame(b) {
    return {
      cx:b.cx,headH:b.headH,
      neckBase:{x:b.cx,y:b.shoulderY-4,half:b.shoulderHalf*.34},
      chest:{x:b.cx,y:b.chestY,half:b.chestHalf},
      bust:b.fem?{x:b.cx,y:b.chestY,half:b.chestHalf}:null,
      waist:{x:b.cx,y:b.waistY,half:b.waistHalf},
      hip:{x:b.cx,y:b.hipY,half:b.hipHalf},
      right:frameSide(b,-1),
      left:frameSide(b,1)
    };
  }
  function legPath(ctx, b, side) {
    var xh=b.cx+side*b.stance,xa=b.cx+side*b.stance*.92;
    var tk=b.hipY+(b.kneeY-b.hipY)*.5;
    var ta=b.kneeY+(b.ankleY-b.kneeY)*.5;
    ctx.beginPath();
    ctx.moveTo(xh-b.legTop,b.hipY-4);
    ctx.bezierCurveTo(xh-b.legTop*.98,tk,xh-b.legKnee*1.04,b.kneeY-6,
      xh-b.legKnee,b.kneeY);
    ctx.bezierCurveTo(xh-b.legKnee*.92,ta,xa-b.legAnkle*1.1,
      b.ankleY-12,xa-b.legAnkle,b.ankleY);
    ctx.lineTo(xa+b.legAnkle,b.ankleY);
    ctx.bezierCurveTo(xa+b.legAnkle*1.1,b.ankleY-12,
      xh+b.legKnee*.92,ta,xh+b.legKnee,b.kneeY);
    ctx.bezierCurveTo(xh+b.legKnee*1.04,b.kneeY-6,xh+b.legTop*.98,tk,
      xh+b.legTop,b.hipY-4);
    ctx.closePath();
  }
  /* hose were two legs seamed up the back, bound with windings below a
     working hem */
  function legDetail(ctx, b, spec, hose, side, q) {
    var hh=b.headH;
    var xh=b.cx+side*b.stance,xa=b.cx+side*b.stance*.92;
    var mid=(b.hipY+b.kneeY)*.5;
    var g,gy,gx,gw,t;
    ctx.save();
    legPath(ctx,b,side);
    ctx.clip();
    ink(ctx,1.1,shadeV2(hose,-.28),.5,q);
    ctx.beginPath();
    ctx.moveTo(xh+side*b.legTop*.34,b.hipY);
    ctx.bezierCurveTo(xh+side*b.legKnee*.40,mid,
      xh+side*b.legKnee*.34,b.kneeY,
      xa+side*b.legAnkle*.30,b.ankleY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(xh-b.legKnee*.82,b.kneeY-hh*.025);
    ctx.quadraticCurveTo(xh,b.kneeY+hh*.035,xh+b.legKnee*.82,
      b.kneeY-hh*.025);
    ctx.stroke();
    if(!FB.station.isLanded(spec, null)||FB.professionHasRole(spec.profession,'arms')){
      ink(ctx,hh*.038,shadeV2(hose,-.36),.85,q);
      for(g=0;g<3;g++){
        t=.18+g*.26;
        gy=b.kneeY+(b.ankleY-b.kneeY)*t;
        gx=mixV2(xh,xa,t);
        gw=mixV2(b.legKnee,b.legAnkle,t)*1.5;
        ctx.beginPath();
        ctx.moveTo(gx-gw,gy-hh*.022);
        ctx.lineTo(gx+gw,gy+hh*.022);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  /* nearly front on, a foot shows its breadth and splays outward */
  function shoePath(ctx, b, side) {
    var x=b.cx+side*b.stance*.95;
    var top=b.soleY-b.shoeH;
    var inner=x-side*b.shoeW*.78;
    var outer=x+side*b.shoeW*1.16;
    ctx.beginPath();
    ctx.moveTo(inner,top+b.shoeH*.18);
    ctx.quadraticCurveTo(x,top-b.shoeH*.12,x+side*b.shoeW*.58,top+b.shoeH*.1);
    ctx.bezierCurveTo(outer,top+b.shoeH*.42,outer,b.soleY-b.shoeH*.12,
      outer-side*b.shoeW*.1,b.soleY);
    ctx.lineTo(inner-side*b.shoeW*.06,b.soleY);
    ctx.quadraticCurveTo(inner-side*b.shoeW*.16,b.soleY-b.shoeH*.45,
      inner,top+b.shoeH*.18);
    ctx.closePath();
  }
  function gownPath(ctx, b) {
    var hemHalf=b.hipHalf*(b.floorLength?1.62:1.18);
    ctx.beginPath();
    ctx.moveTo(b.cx-b.shoulderHalf*.34,b.shoulderY-4);
    ctx.bezierCurveTo(b.cx-b.shoulderHalf*.86,b.shoulderY+2,
      b.cx-b.chestHalf,b.chestY-8,b.cx-b.chestHalf,b.chestY);
    ctx.bezierCurveTo(b.cx-b.chestHalf,b.waistY-10,
      b.cx-b.waistHalf,b.waistY-6,b.cx-b.waistHalf,b.waistY);
    ctx.bezierCurveTo(b.cx-b.waistHalf,b.hipY-12,
      b.cx-b.hipHalf,b.hipY-8,b.cx-b.hipHalf,b.hipY);
    ctx.bezierCurveTo(b.cx-b.hipHalf*1.02,b.hipY+(b.hemY-b.hipY)*.55,
      b.cx-hemHalf*.96,b.hemY-10,b.cx-hemHalf,b.hemY);
    ctx.quadraticCurveTo(b.cx,b.hemY+b.headH*(b.floorLength?.07:.05),
      b.cx+hemHalf,b.hemY);
    ctx.bezierCurveTo(b.cx+hemHalf*.96,b.hemY-10,
      b.cx+b.hipHalf*1.02,b.hipY+(b.hemY-b.hipY)*.55,b.cx+b.hipHalf,b.hipY);
    ctx.bezierCurveTo(b.cx+b.hipHalf,b.hipY-8,
      b.cx+b.waistHalf,b.hipY-12,b.cx+b.waistHalf,b.waistY);
    ctx.bezierCurveTo(b.cx+b.waistHalf,b.waistY-6,
      b.cx+b.chestHalf,b.waistY-10,b.cx+b.chestHalf,b.chestY);
    ctx.bezierCurveTo(b.cx+b.chestHalf,b.chestY-8,
      b.cx+b.shoulderHalf*.86,b.shoulderY+2,
      b.cx+b.shoulderHalf*.34,b.shoulderY-4);
    ctx.closePath();
  }
  function hemLine(ctx, b, rise) {
    var hemHalf=b.hipHalf*(b.floorLength?1.62:1.18);
    var sag=b.headH*(b.floorLength?.07:.05);
    ctx.beginPath();
    ctx.moveTo(b.cx-hemHalf*.97,b.hemY-rise);
    ctx.quadraticCurveTo(b.cx,b.hemY+sag-rise,b.cx+hemHalf*.97,b.hemY-rise);
  }
  /* ===== end body and legs ===== */
`;
const BEFORE_BODY_PARAMETERS = `  function bodyParameters(spec, p) {
    var k=.70+.30*spec.maturity, hh=p.HT+p.FL, crown=-p.HT*1.07;
    function at(heads){return crown+(1+(heads-1)*k)*hh;}
    return {headHeight:hh,shoulderY:at(1.3),chestY:at(2),waistY:at(2.8),
      hipY:at(3.75),kneeY:at(5.5),ankleY:at(7.3),soleY:at(7.5),
      shoulder:p.shW,armR:p.shW*(spec.female ? .16 : .19),
      stance:p.shW*.32,depth:p.D*(spec.female ? .52 : .58)};
  }
`;
const BEFORE_FULL_BODY_FRAME = `  function fullBodyFrame(f, spec, ground) {
    var headH=f.chinBottom-f.top,youth=.70+.30*spec.maturity;
    /* 6.2 heads, the reference's own figure height: its knee between
       canon 7.5 (whose head is too small to carry a face) and the squat
       floor near 5.7. The port first sat at 5.7 and read stocky beside
       the reference - every width below is stated in head units, so
       height in heads IS the build. */
    var k=youth*(6.2-1)/6.5;
    var limit=(((ground-headH*.52)/headH)-1)/6.5;
    if(limit>0&&limit<k)k=limit;
    function at(heads){return f.top+(1+(heads-1)*k)*headH;}
    var bw=.86+spec.build*.3,tw=.92+spec.build*.17;
    var leg=.94+spec.stature*.12,kind=spec.cloth.kind;
    var length=garmentShape(kind).length,floor=length==='floor';
    return {cx:f.throatX,headH:headH,floorLength:floor,kind:kind,fem:spec.female,
      shoulderY:at(1.3),chestY:at(2),waistY:at(2.82),hipY:at(3.75),
      kneeY:at(3.75+(5.5-3.75)*leg),ankleY:at(7.24),soleY:at(7.5),
      shoulderHalf:headH*(spec.female ? .67 : .74)*(.97+spec.build*.06),
      chestHalf:headH*(spec.female ? .57 : .62)*tw,
      waistHalf:headH*(spec.female ? .46 : .52)*(.88+spec.build*.26),
      hipHalf:headH*(spec.female ? .60 : .56)*tw,
      armR:headH*(spec.female ? .20 : .225)*bw,
      wristR:headH*(spec.female ? .12 : .135)*(.92+spec.build*.16)*(.5+youth*.5),
      legTop:headH*(spec.female ? .33 : .35)*bw,
      legKnee:headH*(spec.female ? .22 : .235)*bw,
      legAnkle:headH*(spec.female ? .145 : .155)*(.92+spec.build*.16),
      handLen:headH*(spec.female ? .60 : .64)*youth,
      handW:headH*(spec.female ? .135 : .15)*youth,
      shoeW:headH*(spec.female ? .17 : .185),shoeH:headH*(spec.female ? .26 : .29),
      stance:headH*(spec.female ? .32 : .34),
      hemY:floor?at(7.15):at(length==='short'?3.15:4.45)};
  }
`;

function replaceRegion(text, open, close, replacement, keepClose) {
  const start = text.indexOf(open);
  expect(start, 'region ' + open.trim()).toBeGreaterThanOrEqual(0);
  expect(text.indexOf(open, start + 1), 'region ' + open.trim() + ' is unique').toBe(-1);
  const end = text.indexOf(close, start);
  expect(end, 'region end ' + close.trim()).toBeGreaterThan(start);
  return text.slice(0, start) + replacement + text.slice(keepClose ? end : end + close.length);
}

function beforeSources() {
  let portrait = source('js/portrait.js');
  portrait = replaceRegion(portrait, PARAMETERS_OPEN, PARAMETERS_NEXT, BEFORE_BODY_PARAMETERS, true);
  portrait = replaceRegion(portrait, FRAME_OPEN, FRAME_NEXT, BEFORE_FULL_BODY_FRAME, true);
  const anatomy = replaceRegion(source('js/portrait_anatomy.js'), BODY_OPEN, BODY_CLOSE, BEFORE_BODY_BLOCK, false);
  return { portrait:portrait, anatomy:anatomy };
}

/* Paints the fixed figures and busts on one page; returns per-row pixel
   hashes, the chin row, the frame heights and the neck base. */
function paintFixedFigures() {
  const P = window.__fw03, out = { figures:{}, busts:{} };
  P.setUp();
  try {
    ['m', 'f'].forEach(function (sex) {
      P.builds(sex).forEach(function (row, build) {
        const c = P.person(row.id, sex);
        out.busts[sex + build] = P.bust(c);
        P.hems.forEach(function (hem) {
          P.dress(hem);
          [0, 4].forEach(function (tier) {
            if (tier && (build !== 1 || hem !== 'knee')) return;
            const shot = P.shot(c, tier), b = shot.part.body, fr = shot.part.frame, m = shot.matrix;
            out.figures[sex + build + hem + tier] = {
              rows:P.rowHashes(shot.canvas),
              chinRow:typeof b.chinY === 'number' ? Math.floor(m[3] * b.chinY + m[5]) - 2 : null,
              heights:[fr.headH, fr.chest.y, fr.hip.y, fr.left.knee.y, fr.left.ankle.y, fr.left.sole.y]
                .map(function (value) { return Math.round(value * 1000) / 1000; }),
              neckBase:fr.neckBase.y
            };
          });
        });
      });
    });
  } finally {
    P.tearDown();
  }
  return out;
}

async function fixedFigures(browser, testInfo, sources) {
  const context = await browser.newContext(), page = await context.newPage();
  const guard = installPageGuards(page);
  try {
    if (sources) {
      await page.route('**/js/portrait.js', function (route) {
        return route.fulfill({ contentType:'application/javascript', body:sources.portrait });
      });
      await page.route('**/js/portrait_anatomy.js', function (route) {
        return route.fulfill({ contentType:'application/javascript', body:sources.anatomy });
      });
    }
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const painted = await page.evaluate(paintFixedFigures);
    expect(guard.faults).toEqual([]);
    return painted;
  } finally { await context.close(); }
}

test('a fixed set of figures changes only below the chin and keeps its heights in heads',
  async function ({ browser }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'Source interception uses the served project.');
    const before = beforeSources();
    const results = await Promise.all([null, before].map(function (sources) {
      return fixedFigures(browser, testInfo, sources);
    }));
    const now = results[0], then = results[1];
    const keys = Object.keys(now.figures).sort();
    expect(keys.length).toBe(20);
    expect(Object.keys(then.figures).sort()).toEqual(keys);
    keys.forEach(function (key) {
      const a = now.figures[key], b = then.figures[key];
      expect(a.chinRow, key + ' chin row').toBeGreaterThan(40);
      expect(a.rows.slice(0, a.chinRow), key + ' above the chin').toEqual(b.rows.slice(0, a.chinRow));
      const changed = a.rows.some(function (hash, row) { return row >= a.chinRow && hash !== b.rows[row]; });
      expect(changed, key + ' changes below the chin').toBe(true);
      expect(a.heights, key + ' heights in heads').toEqual(b.heights);
      expect(a.neckBase, key + ' the garment meets the neck higher').toBeLessThan(b.neckBase);
    });
    expect(now.busts).toEqual(then.busts);
  });
