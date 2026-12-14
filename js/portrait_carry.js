/* Fallowborn: carried hand items on the standing figure. Loaded after
   js/portrait_figure.js; figure-only, so the bust never needs it. A hand
   item art kind registers through
   FB.portraitShapes.figure.register('carry', kind, entry) with a paint
   function and a label; the figure's carried stage paints it at the
   hand's pose anchor (FBDATA.itemCarry). A kind with no painter stays in
   the figure card's inset panels. docs/designs/items.md (Figures and
   garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  var E = FB.portraitFigureBridge, A = FB.portraitAnatomy, P = FB.portraitFigure;
  if (!figure || !E || !A || !P || !P.layers) return;
  /* ===== Figures and garments: carried item painters ===== */
  /* Names the data and the pose records use are read from one spaced
     string, so no id of a data table is quoted here. */
  function words(text) {
    var out = {};
    text.split(' ').forEach(function (word) { out[word] = word; });
    return out;
  }
  var W = words('waist chest forearm hand wrist held');
  var RAD = Math.PI / 180, TAU = Math.PI * 2;
  var SIDES = { right:-1, left:1 };
  /* Hand forms in which a hand is not gripping a held item. */
  var PASSIVE = { onHilt:1, onBelt:1, clasped:1 };
  var LAYER_BACK = P.layers[0];
  function own(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }
  function num(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? value : fallback;
  }
  function recordOf(kind) {
    var table = FBDATA.itemCarry;
    return typeof kind === 'string' && own(table, kind) && table[kind] &&
      typeof table[kind] === 'object' ? table[kind] : null;
  }

  /* The points a placement hangs from, in design pixels: the arm's own
     points from the pose, else a body frame point (the right and left
     sides carry the shoulder, knee, ankle and sole; a man has no bust, so
     the chest stands in). */
  var ARM_POINTS = {
    wrist:function (part, side) {
      var a = A.armPoints(part.body, side);
      return { x:a.wristX, y:a.wristY };
    },
    elbow:function (part, side) {
      var a = A.armPoints(part.body, side);
      return { x:a.elbowX, y:a.elbowY };
    },
    forearm:function (part, side) {
      var a = A.armPoints(part.body, side);
      return { x:(a.elbowX + a.wristX) / 2, y:(a.elbowY + a.wristY) / 2 };
    },
    /* the grip of the hand as the hands stage draws it, so an item closed
       in the hand sits where the hand closes; below the wrist by the grip
       reach for a hand with no grip */
    hand:function (part, side) {
      var b = part.body, h = FB.portraitArms.handShape(b, side), a;
      if (h.grip) return { x:h.grip.x, y:h.grip.y };
      a = A.armPoints(b, side);
      return { x:a.wristX, y:a.wristY - b.headH * .015 + FB.portraitArms.gripReach(b) };
    }
  };
  function framePoint(part, side, at) {
    if (own(ARM_POINTS, at)) return ARM_POINTS[at](part, side);
    var f = part.frame;
    if (!f) return null;
    var sided = side < 0 ? f.right : f.left;
    var p = own(sided, at) ? sided[at] : (own(f, at) ? f[at] : null);
    if (!p || typeof p.x !== 'number') p = f.chest;
    return p && typeof p.x === 'number' ? p : null;
  }

  /* The placements. A mode with a place sits at { at, x, y, angle } (head
     heights and degrees, x outward and a positive angle leaning the top
     outward); behind modes paint in the figure's back layer, fist modes
     close a hand on the item. */
  var MODES = {
    hip:{ place:{ at:W.waist, x:.5, y:.02, angle:-8 } },
    belt:{ place:{ at:W.waist, x:.5, y:.03, angle:12 } },
    back:{ place:{ at:W.chest, x:.1, y:.35, angle:-24 }, behind:true },
    arm:{ place:{ at:W.forearm, x:.14, y:.02, angle:0 } },
    held:{ place:{ at:W.hand, x:0, y:0, angle:0 }, fist:true },
    grounded:{ place:{ at:W.hand, x:0, y:0, angle:0 }, fist:true, ground:true },
    across:{ across:true, fist:true }
  };
  function modeOf(name) {
    return typeof name === 'string' && own(MODES, name) ? MODES[name] : null;
  }

  /* The pose's anchor for an item on this side (a shared two-handed item
     takes either), read as FW04 defines it: side right or left (or -1 or
     1), x and y offsets from that side's wrist in head heights with x
     outward, and an angle in degrees with 0 straight up and positive
     leaning the top outward. */
  function anchorOf(pose, side, two) {
    var a = pose && pose.anchor, s;
    if (!a || typeof a !== 'object') return null;
    s = typeof a.side === 'string' && own(SIDES, a.side) ? SIDES[a.side] : a.side;
    if (s !== -1 && s !== 1) return null;
    if (!two && s !== side) return null;
    return { side:s, x:num(a.x, 0), y:num(a.y, 0), angle:num(a.angle, 0) };
  }
  function handFormPassive(pose, side) {
    var key, arm;
    for (key in SIDES) {
      if (own(SIDES, key) && SIDES[key] === side) arm = pose && pose.arms && pose.arms[key];
    }
    return !!arm && own(PASSIVE, arm.hand);
  }
  /* Which placement an item takes: the shared two-handed one, the anchored
     one when the pose anchors this hand with a gripping hand, else its
     rest. */
  function pick(rec, pose, side, two) {
    var anchor = anchorOf(pose, side, two), name, mode;
    if (two && modeOf(rec.twoHanded)) name = rec.twoHanded;
    else if (anchor && !handFormPassive(pose, anchor.side)) {
      name = modeOf(rec.anchored) ? rec.anchored : W.held;
    } else name = rec.rest;
    mode = modeOf(name);
    if (!mode) return null;
    return { name:name, mode:mode, anchor:anchor && mode.fist ? anchor : null };
  }
  function span(rec) {
    var top = num(rec.top, -50), bottom = num(rec.bottom, 50), half = num(rec.half, 50);
    return Math.max(8, bottom - top, half * 2);
  }
  function placeSpec(rec, picked) {
    var base = picked.mode.place, over = rec.places && own(rec.places, picked.name)
      ? rec.places[picked.name] : null;
    if (!base) return null;
    return { at:over && typeof over.at === 'string' ? over.at : base.at,
      x:num(over && over.x, base.x), y:num(over && over.y, base.y),
      angle:num(over && over.angle, base.angle) };
  }

  /* How a hand closes on the item: a fist round it, or a pinch on its
     edge with the fingers in front and the thumb behind. */
  var GRASPS = { fist:{}, pinch:{ pinch:true } };
  function graspOf(rec) {
    return own(GRASPS, rec.grasp) ? GRASPS[rec.grasp] : GRASPS.fist;
  }
  /* Where and how big the item is painted: { x, y, angle (radians), scale,
     gripY, gripX, tilt, pinch } puts the picture's (gripX, gripY) on (x,
     y), gripX taken outward on the holding side, first turning the
     picture back by tilt (radians) so a shaft drawn on a slant stands on
     the placement's axis; fists lists the hands that close on it. Null
     when the kind has no record or no usable point. */
  function resolve(part) {
    var rec = recordOf(part.id), b = part.body, u, side, two, picked;
    if (!rec || !b || !part.pose) return null;
    u = b.headH;
    side = part.side === 1 ? 1 : -1;
    two = !!part.twoHanded;
    picked = pick(rec, part.pose, side, two);
    if (!picked) return null;
    var top = num(rec.top, -50), bottom = num(rec.bottom, 50);
    var scale = Math.max(.05, num(rec.length, 2)) * u / span(rec);
    var out = { rec:rec, name:picked.name, mode:picked.mode, side:side, scale:scale,
      narrow:Math.max(.2, Math.min(1, num(rec.narrow, 1))),
      gripY:num(rec.grip, 0), gripX:num(rec.gripX, 0), tilt:num(rec.tilt, 0) * RAD,
      pinch:!!graspOf(rec).pinch, fists:[], x:0, y:0, angle:0 };
    var point, spec, w0, w1, dx, dy;
    if (picked.mode.across) {
      w0 = framePoint(part, -1, W.hand);
      w1 = framePoint(part, 1, W.hand);
      if (!w0 || !w1) return null;
      dx = w1.x - w0.x; dy = w1.y - w0.y;
      out.x = (w0.x + w1.x) / 2;
      out.y = (w0.y + w1.y) / 2;
      out.angle = Math.atan2(dx, -dy);
      out.gripY = (top + bottom) / 2;
      out.fists = [{ x:w0.x, y:w0.y, side:-1 }, { x:w1.x, y:w1.y, side:1 }];
      return out;
    }
    if (picked.anchor) {
      side = out.side = picked.anchor.side;
      point = framePoint(part, side, W.wrist);
      if (!point) return null;
      out.x = point.x + side * u * picked.anchor.x;
      out.y = point.y + u * picked.anchor.y;
      out.angle = side * picked.anchor.angle * RAD;
    } else {
      spec = placeSpec(rec, picked);
      point = spec && framePoint(part, side, spec.at);
      if (!point) return null;
      out.x = point.x + side * u * spec.x;
      out.y = point.y + u * spec.y;
      out.angle = side * spec.angle * RAD;
    }
    if (picked.mode.ground) {
      /* slide the item along its own axis until its foot reaches the
         ground at the figure's side */
      var lean = Math.max(.3, Math.cos(out.angle));
      var slid = bottom - (b.soleY - out.y) / (scale * lean);
      out.gripY = Math.max(top, Math.min(bottom, slid));
    }
    else if (picked.mode.fist && b.soleY > out.y) {
      /* a gripped item slides through the hand until it fits between the
         ground and the top of the head, so a tall weapon is not cut off
         by the frame; the ground wins when the item is too long for both */
      var k = scale * Math.max(.3, Math.cos(out.angle)), low = b.soleY, high = b.neckY - u * 1.05;
      var g = out.gripY;
      if (out.y - (g - top) * k < high) g = top + (out.y - high) / k;
      if (out.y + (bottom - g) * k > low) g = bottom - (low - out.y) / k;
      out.gripY = Math.max(top, Math.min(bottom, g));
    }
    if (picked.mode.fist) out.fists = [{ x:out.x, y:out.y, side:side }];
    else if (part.hilt && sheathOf(rec, picked)) {
      /* the hand resting on the hilt closes round the scabbard's throat */
      var reach = hiltLength(rec.sheath, u) * HILT_GRIP;
      out.fists = [{ x:out.x + Math.sin(out.angle) * reach, y:out.y - Math.cos(out.angle) * reach,
        side:side, hilt:true }];
    }
    return out;
  }
  /* A hip placement with a sheath: the scabbard with the hilt above it. */
  function sheathOf(rec, picked) {
    return picked.mode === MODES.hip && !!rec.sheath && typeof rec.sheath === 'object' ? rec.sheath : null;
  }
  /* the hilt above the scabbard's mouth, as drawSheathed draws it, and
     where the resting hand closes, in shares of the hilt's length above
     the mouth: below it, round the scabbard's throat under the guard, so
     the arm hangs long with the elbow out at the waist instead of folding
     up to reach the grip */
  var HILT_GRIP = -.4;
  function hiltLength(s, u) {
    var len = Math.max(.3, num(s.length, 2.6)) * u;
    return Math.min(len * .8, Math.max(.1, num(s.hilt, .5)) * u);
  }
  /* Whether an item's placement is behind the body: pure, for the figure's
     back stage. */
  function behind(kind, pose, side, two) {
    var rec = recordOf(kind), picked = rec && pick(rec, pose, side === 1 ? 1 : -1, !!two);
    return !!picked && !!picked.mode.behind;
  }
  /* The sides whose hands close on an item: pure, so the figure can give
     those hands the carrying form before the hands stage paints. hilt
     says the hand of that side rests on the item's hilt. */
  function fists(kind, pose, side, two, hilt) {
    var own = side === 1 ? 1 : -1, rec = recordOf(kind), picked = rec && pick(rec, pose, own, !!two);
    if (!picked) return [];
    if (!picked.mode.fist) return hilt && sheathOf(rec, picked) ? [own] : [];
    if (picked.mode.across) return [-1, 1];
    return [picked.anchor ? picked.anchor.side : own];
  }
  /* Whether an item hangs sheathed at the hip, so a hand may rest on its
     hilt: pure. */
  function sheathed(kind, pose, side, two) {
    var rec = recordOf(kind), picked = rec && pick(rec, pose, side === 1 ? 1 : -1, !!two);
    return !!picked && !!sheathOf(rec, picked);
  }

  function color(item, keys, fallback, salt) {
    return E.hexToRgbV2(E.pickArt(item, keys, fallback, salt));
  }
  /* A sheathed blade: the scabbard hangs below its mouth with a locket and
     a chape, and the hilt (grip, crossguard and pommel) stands above it.
     The origin is the scabbard's mouth; units are head heights. */
  function drawSheathed(ctx, part, placed) {
    var s = placed.rec.sheath, u = part.body.headH, q = part.quality, item = part.item;
    var len = Math.max(.3, num(s.length, 2.6)) * u;
    var hilt = hiltLength(s, u);
    var wid = Math.max(.03, num(s.width, .15)) * u, guard = Math.max(.05, num(s.guard, .36)) * u;
    var drop = len - hilt;
    var metal = color(item, ['metals'], '#afb5b3', 1);
    var base = color(item, ['cloths', 'leathers', 'stones', 'woods', 'covers', 'grips', 'cords', 'wraps'],
      '#5b402b', 2);
    var accent = color(item, ['gems', 'threads', 'trims', 'pages'], '#c5a454', 3);
    var leather = E.shadeV2(base, -.2), edge = E.shadeV2(leather, -.45);
    ctx.save();
    ctx.translate(placed.x, placed.y);
    ctx.rotate(placed.angle);
    /* scabbard */
    ctx.beginPath();
    ctx.moveTo(-wid / 2, 0);
    ctx.lineTo(wid / 2, 0);
    ctx.lineTo(wid * .34, drop * .92);
    ctx.quadraticCurveTo(0, drop * 1.05, -wid * .34, drop * .92);
    ctx.closePath();
    E.fillStrokeA(ctx, leather, edge, 1.4, .96, q);
    E.ink(ctx, 1, E.shadeV2(leather, .22), .7, q);
    ctx.beginPath();
    ctx.moveTo(-wid * .2, wid * .6);
    ctx.lineTo(-wid * .13, drop * .84);
    ctx.stroke();
    /* chape and locket */
    ctx.beginPath();
    ctx.moveTo(-wid * .38, drop * .8);
    ctx.lineTo(wid * .38, drop * .8);
    ctx.lineTo(wid * .3, drop * .93);
    ctx.quadraticCurveTo(0, drop * 1.07, -wid * .3, drop * .93);
    ctx.closePath();
    E.fillStrokeA(ctx, metal, E.shadeV2(metal, -.4), 1.2, .95, q);
    ctx.beginPath();
    ctx.rect(-wid * .58, -wid * .06, wid * 1.16, wid * .5);
    E.fillStrokeA(ctx, metal, E.shadeV2(metal, -.4), 1.2, .95, q);
    /* hilt: grip, crossguard, pommel */
    ctx.beginPath();
    ctx.rect(-wid * .2, -hilt * .78, wid * .4, hilt * .8);
    E.fillStrokeA(ctx, base, E.shadeV2(base, -.45), 1.2, .96, q);
    ctx.beginPath();
    ctx.rect(-guard / 2, -wid * .26, guard, wid * .34);
    E.fillStrokeA(ctx, metal, E.shadeV2(metal, -.45), 1.4, .98, q);
    ctx.beginPath();
    ctx.arc(0, -hilt * .84, wid * .34, 0, TAU);
    E.fillStrokeA(ctx, accent, E.shadeV2(accent, -.4), 1.2, .98, q);
    ctx.restore();
  }
  /* A hand closed on the item at its grip point: the front of the grip
     (FB.portraitAnatomy.gripFront) over the item's axis, the fingers
     wrapped across the shaft and the thumb over them, in the worn gloves
     when they cover this hand. The back of the hand is the hands layer's,
     under the item. */
  function fist(ctx, part, x, y, side, angle, pinch) {
    var b = part.body, skin = part.spec && part.spec.skin && part.spec.skin.base;
    if (!skin) return;
    var g = { x:x, y:y, axisX:Math.sin(angle), axisY:-Math.cos(angle), pinch:!!pinch };
    if (FB.portraitGloves && FB.portraitGloves.grip(ctx, part, side, g)) return;
    A.gripFront(ctx, b, side, g, { fill:skin, line:E.shadeV2(skin, -.3) }, part.quality);
  }
  /* Paints the part's item at its placement; false when the kind has no
     record. A behind placement paints in the back layer only, every other
     placement in the carried layer. */
  function paintPart(ctx, part) {
    var placed = resolve(part);
    if (!placed) return false;
    if (!!placed.mode.behind !== (part.layer === LAYER_BACK)) return true;
    if (placed.mode === MODES.hip && placed.rec.sheath && typeof placed.rec.sheath === 'object') {
      drawSheathed(ctx, part, placed);
    } else {
      ctx.save();
      ctx.translate(placed.x, placed.y);
      ctx.rotate(placed.angle);
      ctx.scale(placed.scale * placed.narrow, placed.scale);
      ctx.rotate(-placed.tilt);
      /* gripX is outward on the holding side, so the picture mirrors with it */
      ctx.translate(-placed.side * placed.gripX, -placed.gripY);
      E.drawItemArt(ctx, part.item, 0, 0, 1, 0, false);
      ctx.restore();
    }
    placed.fists.forEach(function (hand) {
      fist(ctx, part, hand.x, hand.y, hand.side, placed.angle, placed.pinch && !hand.hilt);
    });
    E.decorate(ctx, part, part.kit.variation(part));
    E.decorate(ctx, part, part.kit.finish(part));
    return true;
  }

  /* One painter per kind the data places, registered in the data's order;
     a kind a mod adds later paints from its record through paintData. */
  function labelOf(kind) {
    var record = recordOf(kind);
    return record ? String(FB.dataText(null, null, 'itemCarry', kind, record, 'name')) : '';
  }
  function register(kind) {
    figure.register('carry', kind, {
      paint:paintPart,
      label:function () { return labelOf(kind); }
    });
  }
  Object.keys(FBDATA.itemCarry || {}).forEach(function (kind) {
    if (recordOf(kind) && !figure.get('carry', kind)) register(kind);
  });

  FB.portraitCarry = {
    modes:Object.keys(MODES),
    resolve:resolve,
    behind:behind,
    fists:fists,
    sheathed:sheathed,
    /* Whether an item stands on the ground with this side's hand closed
       on it (a spear or staff at rest): pure. */
    grounded:function (kind, pose, side) {
      var rec = recordOf(kind), picked = rec && pick(rec, pose, side === 1 ? 1 : -1, false);
      return !!picked && !!picked.mode.ground && !!picked.mode.fist;
    },
    /* The picture's extent for the inset panels: its span and the y of its
       middle, in item units. */
    extent:function (kind) {
      var rec = recordOf(kind);
      if (!rec) return { span:100, middle:0 };
      return { span:span(rec), middle:(num(rec.top, -50) + num(rec.bottom, 50)) / 2 };
    },
    paintData:function (ctx, part, kind) {
      if (!recordOf(kind)) return false;
      part.id = kind;
      ctx.save();
      try { return paintPart(ctx, part); } finally { ctx.restore(); }
    }
  };
  /* ===== end carried item painters ===== */
})();
