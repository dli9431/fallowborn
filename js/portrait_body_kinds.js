/* Fallowborn: painters for the declared cloth body kinds
   (FBDATA.figureKinds, the cloth body kinds block). Loaded after
   js/portrait.js. Each kind registers through
   FB.portraitShapes.figure.register('bodyKind', id, entry) with its figure,
   sleeves and shoulders painters; a kind with no painter draws as its
   fallback garment. Every painter calls the kit's formShade, variation and
   finish hooks. Each kind also registers an item art kind, so an item that
   names it draws the garment on its card. docs/designs/characters.md
   (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: cloth body kind painters =====
     A painter reads the kind's silhouette record at paint time: the length
     sets its hem, the sleeves its sleeve cut, and the opening and closure
     are drawn by the kind's own construction. On the standing figure a body
     kind paints inside the garment outline the figure was given, so a hem
     above that outline shows the layer beneath (the wardrobe's under layer,
     else linen) below it; an under or over kind paints its own outline. The
     bust paints each kind's collar, opening and bands over the torso, and
     an over kind its own shape. Painting is pure: no randomness, no state.
     Colors come from the worn item of the kind, else the wardrobe layer that
     dresses it, else the figure's garment cloth. */
  var shapes = FB.portraitShapes, kit = shapes.kit, bridge = FB.portraitFigureBridge;
  if (!kit || !bridge) return;
  var TAU = Math.PI * 2;
  var LINEN = [226,218,199];
  /* The lower edge of the bust torso js/portrait.js paints, in its 256 by
     288 design space. */
  var BUST_BOTTOM = 294;
  var CLOTH_KEYS = ['metals', 'cloths', 'leathers'], TRIM_KEYS = ['threads', 'trims', 'gems'];
  /* Where a silhouette length ends, as a share of the way from the hip to
     the ankle; knee and floor fall where the built-in garments' hems do. */
  var LENGTH_AT = { floor:.974, ankle:.9, calf:.68, knee:.2, thigh:.1, hip:.02, short:-.17 };

  /* ---------- data and colors ---------- */
  function own(table, key) { return Object.prototype.hasOwnProperty.call(table, key); }
  function silhouetteOf(kind) {
    var record = FB.figureKinds.get(kind), s = record && record.silhouette;
    return s && typeof s === 'object' ? s : {};
  }
  function layerOf(kind) {
    var record = FB.figureKinds.get(kind);
    return record ? String(record.layer) : '';
  }
  function rgb(value) { return bridge.hexToRgbV2(value); }
  function same(a, b) { return !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }
  function near(a, b) {
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 24;
  }
  function tones(raw, trim, fur) {
    return { base:raw, dark:kit.shade(raw, -.12), deep:kit.shade(raw, -.22),
      light:kit.shade(raw, .11), trim:trim, fur:fur };
  }
  /* The worn item when it is of the painted kind. */
  function ownItem(part) {
    var item = part.item;
    return item && item.art && item.art.kind === part.kind ? item : null;
  }
  function clothOf(part) {
    var cl = part.cloth, item = ownItem(part), layers = part.spec && part.spec.layers;
    var layer = layerOf(part.kind), raw = null, trim = null;
    if (item) {
      raw = rgb(bridge.pickArt(item, CLOTH_KEYS, '#5b402b', 2));
      trim = rgb(bridge.pickArt(item, TRIM_KEYS, '#c5a454', 3));
    } else if (layers && own(layers, layer) && layers[layer] && Array.isArray(layers[layer].raw)) {
      raw = layers[layer].raw;
    }
    return raw ? tones(raw, trim || cl.trim, cl.fur) : cl;
  }
  /* A second cloth: another of the item's cloths, else a deeper shade. */
  function secondCloth(part, cl) {
    var item = ownItem(part), list = item && item.art.cloths, i, c;
    if (Array.isArray(list)) {
      for (i = 0; i < list.length; i++) {
        c = rgb(list[i]);
        if (c && !same(c, cl.base)) return c;
      }
    }
    return kit.shade(cl.base, -.32);
  }
  /* The layer beneath, where an opening, a slit or a short hem shows it:
     the wardrobe's under layer, else linen, lifted when it matches the
     outer cloth so the two still read apart. */
  function underOf(part, cl) {
    var layers = part.spec && part.spec.layers, u = layers && layers.under && layers.under.raw;
    var c = Array.isArray(u) ? u : LINEN;
    return near(c, cl.base) ? kit.shade(c, .24) : c;
  }

  /* ---------- kit hooks ---------- */
  function hooksOf(part) { return part.kit || kit; }
  function decorate(ctx, part) {
    var hooks = hooksOf(part);
    [hooks.variation(part), hooks.finish(part)].forEach(function (decoration) {
      if (!decoration || typeof decoration.paint !== 'function') return;
      ctx.save();
      try { decoration.paint(ctx, part); } finally { ctx.restore(); }
    });
  }
  /* Fills an outline, then, clipped to it, runs the form shading hook, the
     kind's construction and the variation and finish decorations. */
  function layered(ctx, part, path, fill, edge, q, construct) {
    path();
    kit.fillStrokeA(ctx, fill, edge, 2, .9, q);
    ctx.save();
    path();
    ctx.clip();
    hooksOf(part).formShade(ctx, part, path);
    construct();
    decorate(ctx, part);
    ctx.restore();
  }

  /* ---------- drawing helpers ---------- */
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }
  function fillPoly(ctx, pts, color) {
    poly(ctx, pts);
    ctx.fillStyle = kit.css(color);
    ctx.fill();
  }
  function line(ctx, width, color, alpha, q, pts) {
    kit.ink(ctx, width, color, alpha, q);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  /* A woven band along a traced path: a dark edge under a colored core. */
  function band(ctx, width, color, q, trace) {
    kit.ink(ctx, width + 1.4, kit.shade(color, -.38), .85, q);
    trace();
    ctx.stroke();
    kit.ink(ctx, width, color, .95, q);
    trace();
    ctx.stroke();
  }
  /* Criss-cross lacing between two eyelet rows either side of a line. */
  function lacing(ctx, x0, y0, x1, y1, w, n, color, q) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len * w, ny = dx / len * w, i, t, s, x, y;
    kit.ink(ctx, 1.2, color, .95, q);
    ctx.beginPath();
    for (i = 0; i <= n; i++) {
      t = i / n; s = i % 2 ? 1 : -1;
      x = x0 + dx * t + nx * s; y = y0 + dy * t + ny * s;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    for (i = 0; i <= n; i++) {
      t = i / n;
      for (s = -1; s <= 1; s += 2) {
        kit.fillEllipse(ctx, x0 + dx * t + nx * s, y0 + dy * t + ny * s, w * .32, w * .32,
          kit.shade(color, -.45));
      }
    }
  }
  /* Woven script on a band: short upright strokes, at bust and figure size
     only. */
  function script(ctx, x0, y0, x1, y1, n, h, color, q) {
    if (!q || !q.fine || q.icon) return;
    var i, t, x, y;
    kit.ink(ctx, Math.max(.6, h * .2), color, .85, q);
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      t = (i + .5) / n;
      x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t;
      ctx.moveTo(x, y - h * (i % 3 ? .3 : .55));
      ctx.lineTo(x, y + h * .3);
    }
    ctx.stroke();
  }
  function knot(ctx, x, y, r, color, q) {
    kit.fillEllipse(ctx, x, y, r, r, color);
    kit.ink(ctx, Math.max(.6, r * .3), kit.shade(color, -.45), .9, q);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  }
  /* A woven roundel (orbiculus): a trim disc with a ring of the ground. */
  function roundel(ctx, x, y, r, trim, ground, q) {
    kit.fillEllipse(ctx, x, y, r, r, trim);
    kit.ink(ctx, Math.max(.6, r * .14), kit.shade(trim, -.35), .8, q);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    kit.fillEllipse(ctx, x, y, r * .62, r * .62, ground);
    kit.fillEllipse(ctx, x, y, r * .28, r * .28, trim);
  }
  /* House arms on a surcoat, painted by the house crest painter
     (FB.drawCrest) once per seed into a small cached tile. */
  var ARMS_TILES = [], ARMS_LIMIT = 12;
  function armsTile(seed) {
    var i, tile;
    for (i = 0; i < ARMS_TILES.length; i++) if (ARMS_TILES[i].seed === seed) return ARMS_TILES[i].canvas;
    if (typeof document === 'undefined' || typeof FB.drawCrest !== 'function') return null;
    tile = document.createElement('canvas');
    tile.width = 60; tile.height = 68;
    if (!FB.drawCrest(tile, seed, null)) return null;
    ARMS_TILES.unshift({ seed:seed, canvas:tile });
    if (ARMS_TILES.length > ARMS_LIMIT) ARMS_TILES.pop();
    return tile;
  }
  /* The portrait's own house key: the house hue the descriptor derives from
     the wearer's house (the backdrop hue). */
  function houseSeed(spec) {
    return 'house ' + (spec && isFinite(spec.bgHue) ? Math.round(spec.bgHue) : 0);
  }
  function paintArms(ctx, seed, x, y, w, h, q) {
    if (q && q.icon) return;
    var tile = armsTile(seed);
    if (tile) ctx.drawImage(tile, x - w / 2, y - h / 2, w, h);
  }

  /* ---------- the standing figure ---------- */
  function lengthY(b, length) {
    var t = own(LENGTH_AT, length) ? LENGTH_AT[length] : LENGTH_AT.knee;
    return b.hipY + (b.ankleY - b.hipY) * t;
  }
  /* The kind's own cut: its hem from the silhouette length, its hem width
     flaring with length as the built-in garments do. */
  function figureCut(part, flare, fit) {
    var b = part.body, s = silhouetteOf(part.kind), hemY = lengthY(b, s.length);
    var t = (hemY - b.hipY) / Math.max(1, b.ankleY - b.hipY);
    return { b:b, s:s, hh:b.headH, cx:b.cx, hemY:hemY,
      hemHalf:b.hipHalf * (1.066 + .5685 * Math.max(0, t)) * (flare || 1),
      sag:b.headH * (t > .8 ? .07 : .05), fit:fit || 1,
      nHalf:b.shoulderHalf * .34, nY:b.shoulderY - 4 };
  }
  function cutPath(ctx, g) {
    var b = g.b, cx = g.cx, sh = b.shoulderHalf, ch = b.chestHalf, wh = b.waistHalf * g.fit;
    var hp = b.hipHalf, hemY = g.hemY, hw = g.hemHalf, skirt = hemY > b.hipY + 4;
    ctx.beginPath();
    ctx.moveTo(cx - sh * .34, b.shoulderY - 4);
    ctx.bezierCurveTo(cx - sh * .86, b.shoulderY + 2, cx - ch, b.chestY - 8, cx - ch, b.chestY);
    ctx.bezierCurveTo(cx - ch, b.waistY - 10, cx - wh, b.waistY - 6, cx - wh, b.waistY);
    if (skirt) {
      ctx.bezierCurveTo(cx - wh, b.hipY - 12, cx - hp, b.hipY - 8, cx - hp, b.hipY);
      ctx.bezierCurveTo(cx - hp * 1.02, b.hipY + (hemY - b.hipY) * .55,
        cx - hw * .96, hemY - 10, cx - hw, hemY);
    } else ctx.lineTo(cx - hw, hemY);
    ctx.quadraticCurveTo(cx, hemY + g.sag, cx + hw, hemY);
    if (skirt) {
      ctx.bezierCurveTo(cx + hw * .96, hemY - 10,
        cx + hp * 1.02, b.hipY + (hemY - b.hipY) * .55, cx + hp, b.hipY);
      ctx.bezierCurveTo(cx + hp, b.hipY - 8, cx + wh, b.hipY - 12, cx + wh, b.waistY);
    } else ctx.lineTo(cx + wh, b.waistY);
    ctx.bezierCurveTo(cx + wh, b.waistY - 6, cx + ch, b.waistY - 10, cx + ch, b.chestY);
    ctx.bezierCurveTo(cx + ch, b.chestY - 8, cx + sh * .86, b.shoulderY + 2,
      cx + sh * .34, b.shoulderY - 4);
    ctx.closePath();
  }
  function hemTrace(ctx, g, rise, widen) {
    var w = g.hemHalf * (widen || 1.08);
    return function () {
      ctx.beginPath();
      ctx.moveTo(g.cx - w, g.hemY - rise);
      ctx.quadraticCurveTo(g.cx, g.hemY + g.sag - rise, g.cx + w, g.hemY - rise);
    };
  }
  function neckTrace(ctx, g, drop, widen) {
    var w = g.nHalf * (widen || 1.1);
    return function () {
      ctx.beginPath();
      ctx.moveTo(g.cx - w, g.nY + g.hh * .03);
      ctx.quadraticCurveTo(g.cx, g.nY + g.hh * drop, g.cx + w, g.nY + g.hh * .03);
    };
  }
  function neckSlit(ctx, g, cl, q) {
    line(ctx, 1.2, kit.shade(cl.deep, -.12), .65, q,
      [[g.cx, g.nY + g.hh * .05], [g.cx, g.nY + g.hh * .22]]);
  }
  /* Below a hem shorter than the figure's garment outline, the layer
     beneath shows down to that outline's hem. */
  function underBelow(ctx, g, under, q) {
    var b = g.b, A = FB.portraitAnatomy;
    if (!A || typeof A.gownPath !== 'function' || g.hemY >= b.hemY - 2) return;
    ctx.save();
    A.gownPath(ctx, b);
    ctx.clip();
    ctx.fillStyle = kit.css(under);
    ctx.fillRect(g.cx - b.hipHalf * 2.4, g.hemY - g.hh * .2, b.hipHalf * 4.8,
      b.hemY - g.hemY + g.hh * .5);
    if (typeof A.hemLine === 'function') {
      kit.ink(ctx, 1.2, kit.shade(under, -.3), .55, q);
      A.hemLine(ctx, b, b.headH * .05);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* A figure painter: the kind's outline, filled in its cloth, with its
     construction drawn inside. A body kind shows the layer beneath below a
     short hem. */
  function figurePainter(construct, flare, fit) {
    return function (ctx, part) {
      var g = figureCut(part, flare, fit), cl = clothOf(part), q = part.quality;
      var under = underOf(part, cl), layer = layerOf(part.kind);
      if (part.layer === layer && layer !== 'under' && layer !== 'over') underBelow(ctx, g, under, q);
      layered(ctx, part, function () { cutPath(ctx, g); }, cl.base, cl.deep, q, function () {
        construct(ctx, g, cl, under, q, part);
      });
    };
  }

  function undertunicFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, i, x;
    /* fine creases in the linen, and a plain hem */
    kit.ink(ctx, .9, kit.shade(cl.deep, -.05), .4, q);
    ctx.beginPath();
    for (i = -2; i <= 2; i++) {
      if (!i) continue;
      x = g.cx + i * b.hipHalf * .36;
      ctx.moveTo(x, b.hipY);
      ctx.lineTo(x + i * hh * .05, g.hemY - 2);
    }
    ctx.stroke();
    neckSlit(ctx, g, cl, q);
    kit.ink(ctx, 1.3, kit.shade(cl.deep, -.1), .6, q);
    hemTrace(ctx, g, hh * .05)();
    ctx.stroke();
  }
  /* Long tunic: an ankle-length tunic with gores widening the skirt,
     bloused over the belt, a banded neck and a woven hem border. */
  function longTunicFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, cx = g.cx, seam = kit.shade(cl.deep, -.12);
    line(ctx, 1.1, seam, .55, q, [[cx - b.hipHalf * .55, b.hipY + hh * .05], [cx - g.hemHalf * .62, g.hemY]]);
    line(ctx, 1.1, seam, .55, q, [[cx + b.hipHalf * .55, b.hipY + hh * .05], [cx + g.hemHalf * .62, g.hemY]]);
    kit.ink(ctx, 2.4, cl.dark, .75, q);
    ctx.beginPath();
    ctx.moveTo(cx - b.waistHalf * 1.08, b.waistY - hh * .03);
    ctx.quadraticCurveTo(cx, b.waistY + hh * .08, cx + b.waistHalf * 1.08, b.waistY - hh * .03);
    ctx.stroke();
    neckSlit(ctx, g, cl, q);
    band(ctx, hh * .055, cl.trim, q, neckTrace(ctx, g, .15, 1.15));
    band(ctx, hh * .07, cl.trim, q, hemTrace(ctx, g, hh * .1));
  }
  /* Robe: a loose floor-length robe hanging straight from a round yoke. */
  function robeFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, cx = g.cx, i, x;
    ctx.beginPath();
    ctx.moveTo(cx - b.shoulderHalf * .8, b.shoulderY + hh * .02);
    ctx.quadraticCurveTo(cx, b.chestY + hh * .2, cx + b.shoulderHalf * .8, b.shoulderY + hh * .02);
    ctx.lineTo(cx + g.nHalf, g.nY);
    ctx.quadraticCurveTo(cx, g.nY + hh * .12, cx - g.nHalf, g.nY);
    ctx.closePath();
    kit.fillStrokeA(ctx, cl.dark, kit.shade(cl.deep, -.15), 1.2, .8, q);
    kit.ink(ctx, 1.4, cl.trim, .75, q);
    ctx.beginPath();
    ctx.moveTo(cx - b.shoulderHalf * .8, b.shoulderY + hh * .02);
    ctx.quadraticCurveTo(cx, b.chestY + hh * .2, cx + b.shoulderHalf * .8, b.shoulderY + hh * .02);
    ctx.stroke();
    kit.ink(ctx, 1.2, kit.shade(cl.deep, -.08), .5, q);
    ctx.beginPath();
    for (i = -2; i <= 2; i++) {
      if (!i) continue;
      x = cx + i * b.chestHalf * .38;
      ctx.moveTo(x, b.chestY + hh * .24);
      ctx.quadraticCurveTo(x + i * hh * .02, (b.chestY + g.hemY) / 2, x + i * hh * .1, g.hemY - 2);
    }
    ctx.stroke();
  }
  /* Robe of honour: a floor-length robe open down the front over the layer
     beneath, its front edges banded in woven script, tied with a sash. */
  function robeOfHonourFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, cx = g.cx, w = hh * .09, sash = kit.shade(cl.trim, -.12);
    var top = b.waistY + hh * .1, bottom = g.hemY + g.sag + 4;
    fillPoly(ctx, [[cx - hh * .03, top], [cx + hh * .03, top], [cx + hh * .2, bottom],
      [cx - hh * .14, bottom]], under);
    band(ctx, w, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(cx - g.nHalf * .7, g.nY + hh * .02);
      ctx.quadraticCurveTo(cx - hh * .08, b.chestY, cx - hh * .03, top);
      ctx.lineTo(cx - hh * .14, bottom);
      ctx.moveTo(cx + g.nHalf * .7, g.nY + hh * .02);
      ctx.quadraticCurveTo(cx + hh * .03, b.chestY, cx + hh * .03, top);
      ctx.lineTo(cx + hh * .2, bottom);
    });
    script(ctx, cx - hh * .05, b.chestY + hh * .2, cx - hh * .12, g.hemY - hh * .2, 14, w * .7,
      kit.shade(cl.trim, -.5), q);
    knot(ctx, cx + b.waistHalf * .55, b.waistY + hh * .06, hh * .06, sash, q);
    line(ctx, hh * .05, sash, .95, q, [[cx + b.waistHalf * .55, b.waistY + hh * .06],
      [cx + b.waistHalf * .42, b.hipY + hh * .4]]);
    line(ctx, hh * .05, sash, .95, q, [[cx + b.waistHalf * .55, b.waistY + hh * .06],
      [cx + b.waistHalf * .72, b.hipY + hh * .32]]);
    band(ctx, hh * .08, cl.trim, q, hemTrace(ctx, g, hh * .1));
  }
  /* Coat: closed down the front to the belt with buttons under a standing
     collar, split below the belt over the layer beneath. */
  function coatFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, cx = g.cx, split = b.waistY + hh * .12;
    var bottom = g.hemY + g.sag + 4, i, y;
    fillPoly(ctx, [[cx, split], [cx + hh * .24, bottom], [cx - hh * .24, bottom]], under);
    band(ctx, hh * .04, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(cx + hh * .015, g.nY + hh * .05);
      ctx.lineTo(cx, split);
      ctx.lineTo(cx - hh * .24, bottom);
      ctx.moveTo(cx, split);
      ctx.lineTo(cx + hh * .24, bottom);
    });
    for (i = 0; i < 4; i++) {
      y = g.nY + hh * .14 + (b.waistY - hh * .08 - g.nY - hh * .14) * i / 3;
      knot(ctx, cx + hh * .06, y, hh * .025, cl.trim, q);
    }
    band(ctx, hh * .08, cl.dark, q, neckTrace(ctx, g, .1, 1.3));
    kit.ink(ctx, 1.2, kit.shade(cl.deep, -.1), .55, q);
    hemTrace(ctx, g, hh * .04)();
    ctx.stroke();
  }
  /* Riding coat: the front laps across from the wearer's left shoulder to
     the right side with a broad woven border and a turned lapel, the skirt
     slit at both sides for the saddle. */
  function ridingCoatFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, cx = g.cx, s, slitTop = g.hemY - (g.hemY - b.hipY) * .55;
    fillPoly(ctx, [[cx - g.nHalf * .6, g.nY + 1], [cx + g.nHalf * .6, g.nY + 1], [cx, g.nY + hh * .15]], under);
    for (s = -1; s <= 1; s += 2) {
      fillPoly(ctx, [[cx + s * g.hemHalf * .86, slitTop], [cx + s * g.hemHalf * 1.02, g.hemY + 4],
        [cx + s * g.hemHalf * .7, g.hemY + 4]], under);
      line(ctx, 1.4, cl.trim, .9, q, [[cx + s * g.hemHalf * .7, g.hemY + 4],
        [cx + s * g.hemHalf * .86, slitTop], [cx + s * g.hemHalf * 1.02, g.hemY + 4]]);
    }
    band(ctx, hh * .075, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(cx + g.nHalf * 1.05, g.nY + hh * .01);
      ctx.quadraticCurveTo(cx - hh * .05, b.chestY + hh * .02, cx - b.chestHalf * .72, b.waistY - hh * .02);
      ctx.lineTo(cx - b.hipHalf * .78, g.hemY + g.sag);
    });
    poly(ctx, [[cx + g.nHalf * 1.05, g.nY], [cx + hh * .02, b.chestY - hh * .05],
      [cx + g.nHalf * .2, g.nY + hh * .04]]);
    kit.fillStrokeA(ctx, cl.light, cl.deep, 1.1, .8, q);
    band(ctx, hh * .06, cl.trim, q, hemTrace(ctx, g, hh * .08));
  }
  /* Wrap coat (deel, caftan): the front flap curves from the throat to the
     wearer's right armpit and closes down that side with knotted buttons,
     under a standing collar and a broad sash. */
  function wrapCoatFigure(ctx, g, cl, under, q, part) {
    var b = g.b, hh = g.hh, cx = g.cx, sash = secondCloth(part, cl);
    var p0 = [cx + g.nHalf * .3, g.nY + hh * .02], p1 = [cx - b.chestHalf * .92, b.chestY - hh * .02];
    band(ctx, hh * .07, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.bezierCurveTo(cx - hh * .05, b.shoulderY + hh * .22, cx - b.chestHalf * .6, b.chestY - hh * .12,
        p1[0], p1[1]);
      ctx.lineTo(cx - b.waistHalf * .88, b.waistY);
      ctx.lineTo(cx - g.hemHalf * .82, g.hemY + g.sag);
    });
    knot(ctx, p0[0], p0[1] + hh * .03, hh * .035, cl.trim, q);
    knot(ctx, cx - b.chestHalf * .5, b.shoulderY + hh * .24, hh * .035, cl.trim, q);
    knot(ctx, p1[0] + hh * .04, p1[1] + hh * .02, hh * .035, cl.trim, q);
    band(ctx, hh * .07, cl.dark, q, neckTrace(ctx, g, .08, 1.25));
    ctx.beginPath();
    ctx.moveTo(cx - b.waistHalf * 1.15, b.waistY - hh * .08);
    ctx.quadraticCurveTo(cx, b.waistY - hh * .02, cx + b.waistHalf * 1.15, b.waistY - hh * .08);
    ctx.lineTo(cx + b.waistHalf * 1.15, b.waistY + hh * .16);
    ctx.quadraticCurveTo(cx, b.waistY + hh * .23, cx - b.waistHalf * 1.15, b.waistY + hh * .16);
    ctx.closePath();
    kit.fillStrokeA(ctx, sash, kit.shade(sash, -.35), 1.1, .85, q);
    line(ctx, hh * .06, sash, 1, q, [[cx + b.waistHalf * .7, b.waistY + hh * .12],
      [cx + b.waistHalf * .6, b.hipY + hh * .35]]);
    band(ctx, hh * .06, cl.trim, q, hemTrace(ctx, g, hh * .08));
  }
  /* Dalmatic: a wide tunic with clavi from shoulder to hem, woven roundels
     on the skirt and a doubled band at the hem. */
  function dalmaticFigure(ctx, g, cl, under, q, part) {
    var b = g.b, hh = g.hh, cx = g.cx, s, x, item = ownItem(part);
    for (s = -1; s <= 1; s += 2) {
      x = cx + s * b.chestHalf * .45;
      band(ctx, hh * .075, cl.trim, q, (function (x0, side) {
        return function () {
          ctx.beginPath();
          ctx.moveTo(x0, b.shoulderY - 6);
          ctx.lineTo(x0 + side * hh * .08, g.hemY + 6);
        };
      })(x, s));
      roundel(ctx, cx + s * b.hipHalf * .98, b.hipY + (g.hemY - b.hipY) * .58, hh * .09, cl.trim, cl.base, q);
      if (item && item.art.bands) {
        roundel(ctx, cx + s * b.chestHalf * .78, b.chestY - hh * .04, hh * .06, cl.trim, cl.base, q);
      }
    }
    neckSlit(ctx, g, cl, q);
    band(ctx, hh * .04, cl.trim, q, neckTrace(ctx, g, .13, 1.1));
    band(ctx, hh * .035, cl.trim, q, hemTrace(ctx, g, hh * .07));
    band(ctx, hh * .035, cl.trim, q, hemTrace(ctx, g, hh * .16));
  }
  /* Padded jack: diamond-quilted, the front bound in tape and laced to the
     waist, with a padded roll at the collar and the hem. */
  function paddedJackFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, cx = g.cx, step = hh * .17;
    var top = b.shoulderY - 6, h = g.hemY + 8 - top, n = Math.ceil((h + g.hemHalf * 2) / step), k;
    kit.ink(ctx, 1, kit.shade(cl.deep, -.12), .55, q);
    ctx.beginPath();
    for (k = -n; k <= n; k++) {
      ctx.moveTo(cx + k * step - h * .5, top); ctx.lineTo(cx + k * step + h * .5, top + h);
      ctx.moveTo(cx + k * step + h * .5, top); ctx.lineTo(cx + k * step - h * .5, top + h);
    }
    ctx.stroke();
    band(ctx, hh * .045, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(cx, g.nY + hh * .04);
      ctx.lineTo(cx, g.hemY + g.sag + 2);
    });
    lacing(ctx, cx, g.nY + hh * .1, cx, b.waistY - hh * .02, hh * .05, 7, kit.shade(cl.trim, -.2), q);
    kit.ink(ctx, hh * .13, cl.dark, .95, q);
    neckTrace(ctx, g, .09, 1.25)();
    ctx.stroke();
    kit.ink(ctx, hh * .07, cl.light, .9, q);
    neckTrace(ctx, g, .09, 1.25)();
    ctx.stroke();
    kit.ink(ctx, hh * .08, cl.dark, .85, q);
    hemTrace(ctx, g, hh * .04)();
    ctx.stroke();
  }
  /* Gown: a fitted bodice laced at the side, a brooch at the throat and a
     skirt falling in fine pleats from the hip. */
  function gownFigure(ctx, g, cl, under, q) {
    var b = g.b, hh = g.hh, cx = g.cx, s, i, seam = kit.shade(cl.deep, -.1);
    kit.ink(ctx, 1.1, seam, .55, q);
    ctx.beginPath();
    for (s = -1; s <= 1; s += 2) {
      ctx.moveTo(cx + s * b.chestHalf * .45, b.chestY - hh * .1);
      ctx.quadraticCurveTo(cx + s * b.waistHalf * .4, b.waistY, cx + s * b.hipHalf * .5, b.hipY);
    }
    ctx.stroke();
    kit.ink(ctx, 1, seam, .45, q);
    ctx.beginPath();
    for (i = -3; i <= 3; i++) {
      ctx.moveTo(cx + i * b.hipHalf * .24, b.hipY + hh * .05);
      ctx.lineTo(cx + i * g.hemHalf * .27, g.hemY);
    }
    ctx.stroke();
    lacing(ctx, cx + b.chestHalf * .8, b.chestY, cx + b.waistHalf * .86, b.hipY - hh * .08,
      hh * .035, 8, cl.trim, q);
    neckSlit(ctx, g, cl, q);
    band(ctx, hh * .035, cl.trim, q, neckTrace(ctx, g, .12, 1.15));
    knot(ctx, cx, g.nY + hh * .13, hh * .05, cl.trim, q);
    band(ctx, hh * .05, cl.trim, q, hemTrace(ctx, g, hh * .06));
  }

  /* Surcoat: a sleeveless coat over the body garment, parted in two
     colors, the wearer's house arms on its breast and a slit for riding. */
  function surcoatPath(ctx, g) {
    var b = g.b, cx = g.cx, hemY = g.hemY, hw = g.hemHalf, s;
    ctx.beginPath();
    ctx.moveTo(cx - g.nHalf * 1.05, g.nY);
    for (s = -1; s <= 1; s += 2) {
      if (s > 0) {
        ctx.quadraticCurveTo(cx, hemY + g.sag, cx + hw, hemY);
        ctx.bezierCurveTo(cx + hw * .96, hemY - 10, cx + b.hipHalf, b.hipY + (hemY - b.hipY) * .4,
          cx + b.hipHalf * .98, b.hipY);
        ctx.bezierCurveTo(cx + b.waistHalf, b.hipY - 8, cx + b.waistHalf * .96, b.waistY + 6,
          cx + b.waistHalf * .98, b.waistY - g.hh * .06);
        ctx.quadraticCurveTo(cx + b.chestHalf * .66, b.chestY + g.hh * .05,
          cx + b.chestHalf * .86, b.shoulderY + g.hh * .02);
        ctx.lineTo(cx + g.nHalf * 1.05, g.nY);
        ctx.quadraticCurveTo(cx, g.nY + g.hh * .12, cx - g.nHalf * 1.05, g.nY);
      } else {
        ctx.lineTo(cx - b.chestHalf * .86, b.shoulderY + g.hh * .02);
        ctx.quadraticCurveTo(cx - b.chestHalf * .66, b.chestY + g.hh * .05,
          cx - b.waistHalf * .98, b.waistY - g.hh * .06);
        ctx.bezierCurveTo(cx - b.waistHalf * .96, b.waistY + 6, cx - b.waistHalf, b.hipY - 8,
          cx - b.hipHalf * .98, b.hipY);
        ctx.bezierCurveTo(cx - b.hipHalf, b.hipY + (hemY - b.hipY) * .4, cx - hw * .96, hemY - 10,
          cx - hw, hemY);
      }
    }
    ctx.closePath();
  }
  function surcoatFigure(ctx, part) {
    var g = figureCut(part, .92), cl = clothOf(part), q = part.quality, b = g.b, hh = g.hh, cx = g.cx;
    var second = secondCloth(part, cl), beneath = part.cloth;
    var path = function () { surcoatPath(ctx, g); };
    layered(ctx, part, path, cl.base, cl.deep, q, function () {
      ctx.fillStyle = kit.css(second);
      ctx.fillRect(cx, b.shoulderY - hh * .2, b.hipHalf * 3, g.hemY - b.shoulderY + hh * .5);
      fillPoly(ctx, [[cx, b.hipY + (g.hemY - b.hipY) * .35], [cx + hh * .1, g.hemY + g.sag + 4],
        [cx - hh * .1, g.hemY + g.sag + 4]], beneath.dark);
      paintArms(ctx, houseSeed(part.spec), cx, b.chestY + hh * .14, b.chestHalf * .9,
        b.chestHalf * 1.02, q);
      band(ctx, hh * .035, cl.trim, q, hemTrace(ctx, g, hh * .05));
    });
    kit.ink(ctx, 1.3, cl.trim, .8, q);
    path();
    ctx.stroke();
  }
  /* Burnous: a hooded wrap from the shoulders to the floor, open down the
     front, the hood lying in a roll about the neck. */
  function burnousPath(ctx, g) {
    var b = g.b, cx = g.cx, hh = g.hh, s;
    ctx.beginPath();
    for (s = -1; s <= 1; s += 2) {
      ctx.moveTo(cx + s * hh * .02, g.nY + hh * .08);
      ctx.quadraticCurveTo(cx + s * g.nHalf * 1.3, g.nY - 2, cx + s * b.shoulderHalf * 1.08,
        b.shoulderY + hh * .04);
      ctx.bezierCurveTo(cx + s * b.shoulderHalf * 1.3, b.chestY + hh * .2, cx + s * b.hipHalf * 1.5, b.hipY,
        cx + s * g.hemHalf * 1.15, g.hemY);
      ctx.quadraticCurveTo(cx + s * g.hemHalf * .6, g.hemY + g.sag, cx + s * hh * .14, g.hemY + g.sag * .5);
      ctx.quadraticCurveTo(cx + s * hh * .06, b.waistY, cx + s * hh * .02, g.nY + hh * .08);
      ctx.closePath();
    }
  }
  function burnousFigure(ctx, part) {
    var g = figureCut(part, 1), cl = clothOf(part), q = part.quality, b = g.b, hh = g.hh, cx = g.cx, s;
    layered(ctx, part, function () { burnousPath(ctx, g); }, cl.base, cl.deep, q, function () {
      kit.ink(ctx, 1.2, kit.shade(cl.deep, -.08), .5, q);
      ctx.beginPath();
      for (s = -1; s <= 1; s += 2) {
        ctx.moveTo(cx + s * b.shoulderHalf * .9, b.chestY);
        ctx.quadraticCurveTo(cx + s * b.hipHalf * 1.2, b.hipY, cx + s * g.hemHalf * .9, g.hemY - 2);
        ctx.moveTo(cx + s * b.shoulderHalf * .55, b.chestY + hh * .2);
        ctx.lineTo(cx + s * g.hemHalf * .5, g.hemY - 2);
      }
      ctx.stroke();
      band(ctx, hh * .04, cl.trim, q, function () {
        ctx.beginPath();
        for (s = -1; s <= 1; s += 2) {
          ctx.moveTo(cx + s * hh * .02, g.nY + hh * .1);
          ctx.quadraticCurveTo(cx + s * hh * .06, b.waistY, cx + s * hh * .14, g.hemY + g.sag * .5);
        }
      });
    });
    kit.ink(ctx, hh * .14, cl.dark, 1, q);
    neckTrace(ctx, g, .2, 1.7)();
    ctx.stroke();
    kit.ink(ctx, hh * .07, cl.base, 1, q);
    neckTrace(ctx, g, .18, 1.6)();
    ctx.stroke();
    knot(ctx, cx, g.nY + hh * .2, hh * .045, cl.trim, q);
  }

  /* ---------- sleeves ---------- */
  function armAt(a, upper, t) {
    var x0 = upper ? a.shoulderX : a.elbowX, y0 = upper ? a.shoulderY : a.elbowY;
    var x1 = upper ? a.elbowX : a.wristX, y1 = upper ? a.elbowY : a.wristY;
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  }
  /* The unit direction of the upper arm or the forearm, and the normal
     pointing away from the body on that side. */
  function armDir(a, upper) {
    var dx = upper ? a.elbowX - a.shoulderX : a.wristX - a.elbowX;
    var dy = upper ? a.elbowY - a.shoulderY : a.wristY - a.elbowY;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    return [dx / len, dy / len];
  }
  function outward(d, side) { return [side * d[1], -side * d[0]]; }
  function offset(p, d, along, n, across) {
    return [p[0] + d[0] * along + n[0] * across, p[1] + d[1] * along + n[1] * across];
  }
  /* A curve across the arm at a share t of the upper arm or the forearm,
     bowing toward the hand. Its reach follows the arm's own width there,
     so on a forearm folded back over the upper arm it stays on the
     forearm instead of crossing the sleeve beneath. */
  /* How far the forearm points toward the viewer: 0 in the picture, 1
     straight out of it. */
  function foreNear(a) {
    var dx = a.wristX - a.elbowX, dy = a.wristY - a.elbowY, dz = (a.wristZ || 0) - (a.elbowZ || 0);
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return len > 1e-6 ? Math.abs(dz) / len : 0;
  }
  /* a forearm this far toward the viewer is seen end on (the anatomy's
     threshold): its cuff shows as the ring round its open end, and what
     runs along its length near the wrist is out of sight */
  function endOn(a) {
    var A = FB.portraitAnatomy;
    return foreNear(a) > (A && typeof A.endOn === 'number' ? A.endOn : .3);
  }
  function acrossPath(ctx, b, a, upper, t, spread) {
    var p = armAt(a, upper, t), d = armDir(a, upper), n = [-d[1], d[0]];
    var elbow = b.armR * .84, wrist = Math.min(elbow, b.wristR || elbow);
    var half = upper ? b.armR + (elbow - b.armR) * t : elbow + (wrist - elbow) * t;
    if (!upper && t >= .8 && endOn(a)) {
      /* the ring round the opening, at the wrist where the sleeve ends */
      var w = [a.wristX, a.wristY], near = foreNear(a);
      ctx.beginPath();
      ctx.ellipse(w[0], w[1], wrist * 1.05, Math.max(wrist * .2, wrist * near * 1.05), Math.atan2(n[1], n[0]), 0, Math.PI * 2);
      return w;
    }
    var r = half * .8 * (spread || 1.6), hh = b.headH;
    var p0 = offset(p, d, -hh * .03, n, -r), p1 = offset(p, d, -hh * .03, n, r), c = offset(p, d, hh * .035, n, 0);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo(c[0], c[1], p1[0], p1[1]);
    return p;
  }
  function armBand(ctx, b, a, upper, t, width, color, q, spread) {
    var p = armAt(a, upper, t);
    band(ctx, width, color, q, function () { acrossPath(ctx, b, a, upper, t, spread); });
    return p;
  }
  /* The arm from a share t down to past the wrist in another cloth: the
     sleeve of the layer beneath where the kind's own sleeve ends. */
  function bareArm(ctx, b, a, upper, t, color) {
    var p = armAt(a, upper, t), d = armDir(a, false), ext = b.headH * .3;
    ctx.save();
    ctx.strokeStyle = kit.css(color);
    ctx.lineWidth = b.armR * 6;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    if (upper) ctx.lineTo(a.elbowX, a.elbowY);
    ctx.lineTo(a.wristX + d[0] * ext, a.wristY + d[1] * ext);
    ctx.stroke();
    ctx.restore();
    return p;
  }
  /* A wide sleeve ends partway down the forearm in a hanging edge, over
     the tight sleeve of the layer beneath. */
  function wideSleeve(ctx, b, a, side, cl, under, q, edge) {
    var hh = b.headH, d = armDir(a, true), n = outward(d, side);
    var p = bareArm(ctx, b, a, false, .42, under);
    armBand(ctx, b, a, false, .84, 1.1, kit.shade(under, -.3), q, 1.2);
    armBand(ctx, b, a, false, .42, hh * .06, edge, q, 2.2);
    var s0 = offset([a.shoulderX, a.shoulderY], d, hh * .1, n, 0), s1 = offset([a.elbowX, a.elbowY], d, 0, n, b.armR * .4);
    line(ctx, 1, kit.shade(cl.deep, -.08), .45, q, [s0, s1]);
    return p;
  }
  function shortSleeve(ctx, b, a, cl, under, q) {
    bareArm(ctx, b, a, true, .85, under);
    armBand(ctx, b, a, true, .85, b.headH * .04, cl.trim, q);
  }
  /* The flare of a wide sleeve beyond the arm, drawn before the sleeve. */
  function wideFlare(ctx, b, a, side, cl, q) {
    var hh = b.headH, p = armAt(a, false, .42), e = [a.elbowX, a.elbowY];
    var d = armDir(a, false), n = outward(d, side);
    poly(ctx, [offset(e, d, -hh * .12, n, b.armR * .9), offset(p, d, hh * .12, n, b.armR * 1.9),
      offset(p, d, hh * .08, n, -b.armR * 1.1), offset(e, d, 0, n, -b.armR * .8)]);
    kit.fillStrokeA(ctx, cl.dark, cl.deep, 1.6, .9, q);
  }
  /* A sleeves painter: the sleeve of the kind's cut, with the kind's own
     cuffs and bands. */
  function sleevePainter(construct) {
    return function (ctx, part) {
      var A = FB.portraitAnatomy, b = part.body, side = part.side === -1 ? -1 : 1;
      if (!A || typeof A.armPoints !== 'function' || typeof A.sleevePath !== 'function' || !b) return;
      var a = A.armPoints(b, side), cl = clothOf(part), q = part.quality, s = silhouetteOf(part.kind);
      var fill = side === part.spec.lightSide ? cl.base : kit.shade(cl.base, -.06);
      var under = underOf(part, cl);
      if (s.sleeves === 'wide') wideFlare(ctx, b, a, side, cl, q);
      layered(ctx, part, function () { A.sleevePath(ctx, b, side); }, fill, cl.deep, q, function () {
        if (s.sleeves === 'wide') wideSleeve(ctx, b, a, side, cl, under, q, cl.deep);
        else if (s.sleeves === 'short') shortSleeve(ctx, b, a, cl, under, q);
        construct(ctx, b, a, side, cl, under, q, s, part);
      });
    };
  }
  function longTunicSleeve(ctx, b, a, side, cl, under, q, s) {
    if (s.sleeves === 'long') armBand(ctx, b, a, false, .9, b.headH * .045, cl.trim, q);
  }
  function robeSleeve(ctx, b, a, side, cl, under, q, s) {
    if (s.sleeves !== 'wide') return;
    kit.ink(ctx, 1.2, cl.trim, .8, q);
    acrossPath(ctx, b, a, false, .38, 2.2);
    ctx.stroke();
  }
  /* Tiraz: a broad woven band of script around the upper arm. */
  function robeOfHonourSleeve(ctx, b, a, side, cl, under, q) {
    var hh = b.headH, p = armBand(ctx, b, a, true, .55, hh * .12, cl.trim, q);
    var d = armDir(a, true), n = [-d[1], d[0]];
    var p0 = offset(p, d, 0, n, -b.armR * .8), p1 = offset(p, d, 0, n, b.armR * .8);
    script(ctx, p0[0], p0[1], p1[0], p1[1], 6, hh * .08, kit.shade(cl.trim, -.5), q);
    armBand(ctx, b, a, false, .9, hh * .05, cl.trim, q);
  }
  function coatSleeve(ctx, b, a, side, cl, under, q) {
    armBand(ctx, b, a, false, .84, b.headH * .1, cl.light, q);
  }
  function ridingCoatSleeve(ctx, b, a, side, cl, under, q) {
    armBand(ctx, b, a, false, .86, b.headH * .08, cl.trim, q);
  }
  function wrapCoatSleeve(ctx, b, a, side, cl, under, q, s, part) {
    armBand(ctx, b, a, false, .9, b.headH * .11, secondCloth(part, cl), q);
  }
  function dalmaticSleeve(ctx, b, a, side, cl, under, q) {
    armBand(ctx, b, a, false, .22, b.headH * .035, cl.trim, q);
    armBand(ctx, b, a, false, .32, b.headH * .035, cl.trim, q);
  }
  function paddedJackSleeve(ctx, b, a, side, cl, under, q) {
    var i, seam = kit.shade(cl.deep, -.12);
    kit.ink(ctx, 1, seam, .55, q);
    for (i = 1; i <= 8; i++) {
      acrossPath(ctx, b, a, i <= 4, i <= 4 ? i / 4.5 : (i - 4) / 4.5, 1.6);
      ctx.stroke();
    }
    armBand(ctx, b, a, false, .9, b.headH * .08, cl.dark, q);
  }
  function gownSleeve(ctx, b, a, side, cl, under, q) {
    var i, p, d = armDir(a, false), n = outward(d, side);
    /* the buttons up the forearm turn out of sight as it points at the viewer */
    for (i = 0; i < 5 && !endOn(a); i++) {
      p = offset(armAt(a, false, .5 + i * .1), d, 0, n, b.wristR * .7);
      knot(ctx, p[0], p[1], b.headH * .018, cl.trim, q);
    }
    armBand(ctx, b, a, false, .92, b.headH * .03, cl.trim, q);
  }

  /* ---------- the bust ---------- */
  function bustCut(part) {
    var f = part.face;
    return { f:f, x:f.throatX, y:f.collarY, s:f.shoulderHalf, n:f.neckBaseW, bottom:BUST_BOTTOM,
      h:Math.max(8, BUST_BOTTOM - f.collarY) };
  }
  /* The torso outline js/portrait.js fills. */
  function torsoPath(ctx, f) {
    var b = BUST_BOTTOM;
    ctx.beginPath();
    ctx.moveTo(f.throatX - f.neckTopW, f.neckTop);
    ctx.lineTo(f.throatX - f.neckBaseW, f.collarY);
    ctx.bezierCurveTo(f.throatX - f.shoulderHalf, f.collarY + 3,
      f.throatX - f.shoulderHalf - 18, b - 16, f.throatX - f.shoulderHalf - 22, b);
    ctx.lineTo(f.throatX + f.shoulderHalf + 22, b);
    ctx.bezierCurveTo(f.throatX + f.shoulderHalf + 18, b - 16,
      f.throatX + f.shoulderHalf, f.collarY + 3, f.throatX + f.neckBaseW, f.collarY);
    ctx.lineTo(f.throatX + f.neckTopW, f.neckTop);
    ctx.closePath();
  }
  /* A body kind's shoulders: its construction over the bust torso, clipped
     to it, and anything that stands beyond the torso (a collar, a drape)
     drawn first. */
  function shoulderPainter(construct, beyond) {
    return function (ctx, part) {
      if (!part.face) return;
      var B = bustCut(part), cl = clothOf(part), q = part.quality, under = underOf(part, cl);
      if (beyond) beyond(ctx, B, cl, under, q, part);
      ctx.save();
      torsoPath(ctx, B.f);
      ctx.clip();
      hooksOf(part).formShade(ctx, part, function () { torsoPath(ctx, B.f); });
      construct(ctx, B, cl, under, q, part);
      decorate(ctx, part);
      ctx.restore();
    };
  }
  function bustNeck(ctx, B, drop, widen) {
    return function () {
      ctx.beginPath();
      ctx.moveTo(B.x - B.n - widen, B.y + 2);
      ctx.quadraticCurveTo(B.x, B.y + B.h * drop, B.x + B.n + widen, B.y + 2);
    };
  }
  function longTunicBust(ctx, B, cl, under, q) {
    line(ctx, 1.2, kit.shade(cl.deep, -.12), .65, q, [[B.x, B.y + B.h * .2], [B.x, B.y + B.h * .42]]);
    band(ctx, B.s * .1, cl.trim, q, bustNeck(ctx, B, .28, 3));
  }
  function robeDrape(ctx, B, cl, under, q) {
    var s, x = B.x;
    for (s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.moveTo(x + s * (B.s - 2), B.y + B.h * .3);
      ctx.quadraticCurveTo(x + s * (B.s + 26), B.y + B.h * .62, x + s * (B.s + 32), B.bottom);
      ctx.lineTo(x + s * (B.s + 14), B.bottom);
      ctx.quadraticCurveTo(x + s * (B.s + 8), B.y + B.h * .6, x + s * (B.s - 2), B.y + B.h * .3);
      ctx.closePath();
      kit.fillStrokeA(ctx, s === -1 ? cl.dark : cl.base, cl.deep, 1.6, .9, q);
    }
  }
  function robeBust(ctx, B, cl, under, q) {
    ctx.beginPath();
    ctx.moveTo(B.x - B.s * .9, B.y + 6);
    ctx.quadraticCurveTo(B.x, B.y + B.h * .62, B.x + B.s * .9, B.y + 6);
    ctx.lineTo(B.x + B.n + 2, B.y + 1);
    ctx.quadraticCurveTo(B.x, B.y + B.h * .25, B.x - B.n - 2, B.y + 1);
    ctx.closePath();
    kit.fillStrokeA(ctx, cl.dark, kit.shade(cl.deep, -.15), 1.2, .8, q);
    kit.ink(ctx, 1.4, cl.trim, .75, q);
    ctx.beginPath();
    ctx.moveTo(B.x - B.s * .9, B.y + 6);
    ctx.quadraticCurveTo(B.x, B.y + B.h * .62, B.x + B.s * .9, B.y + 6);
    ctx.stroke();
  }
  function robeOfHonourBust(ctx, B, cl, under, q) {
    var s, w = B.s * .11;
    fillPoly(ctx, [[B.x - B.n * .5, B.y + 2], [B.x + B.n * .5, B.y + 2], [B.x, B.y + B.h * .45]], under);
    band(ctx, w, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(B.x - B.n - 1, B.y + 1); ctx.lineTo(B.x - 2, B.y + B.h * .5); ctx.lineTo(B.x - 4, B.bottom + 2);
      ctx.moveTo(B.x + B.n + 1, B.y + 1); ctx.lineTo(B.x + 2, B.y + B.h * .5); ctx.lineTo(B.x + 6, B.bottom + 2);
    });
    script(ctx, B.x - B.n * .8, B.y + B.h * .12, B.x - 3, B.y + B.h * .45, 6, w * .7, kit.shade(cl.trim, -.5), q);
    for (s = -1; s <= 1; s += 2) {
      band(ctx, B.s * .14, cl.trim, q, (function (side) {
        return function () {
          ctx.beginPath();
          ctx.moveTo(B.x + side * (B.s - 2), B.y + B.h * .48);
          ctx.lineTo(B.x + side * (B.s + 24), B.y + B.h * .6);
        };
      })(s));
      script(ctx, B.x + s * B.s, B.y + B.h * .49, B.x + s * (B.s + 20), B.y + B.h * .59, 5, B.s * .09,
        kit.shade(cl.trim, -.5), q);
    }
  }
  function coatCollar(ctx, B, cl, under, q) {
    ctx.beginPath();
    ctx.moveTo(B.x - B.n - 5, B.y + 3);
    ctx.lineTo(B.x - B.n - 3, B.y - 7);
    ctx.quadraticCurveTo(B.x, B.y + 3, B.x + B.n + 3, B.y - 7);
    ctx.lineTo(B.x + B.n + 5, B.y + 3);
    ctx.quadraticCurveTo(B.x, B.y + B.h * .18, B.x - B.n - 5, B.y + 3);
    ctx.closePath();
    kit.fillStrokeA(ctx, cl.dark, cl.deep, 1.4, .9, q);
  }
  function coatBust(ctx, B, cl, under, q) {
    var i;
    band(ctx, B.s * .07, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(B.x + 1, B.y + B.h * .12);
      ctx.lineTo(B.x, B.bottom + 2);
    });
    for (i = 0; i < 3; i++) knot(ctx, B.x + B.s * .1, B.y + B.h * (.28 + i * .22), B.s * .045, cl.trim, q);
  }
  function ridingCoatBust(ctx, B, cl, under, q) {
    fillPoly(ctx, [[B.x - B.n * .6, B.y + 1], [B.x + B.n * .9, B.y + 1], [B.x - 2, B.y + B.h * .38]], under);
    band(ctx, B.s * .13, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(B.x + B.n + 2, B.y + 1);
      ctx.quadraticCurveTo(B.x - 2, B.y + B.h * .4, B.x - B.s * .78, B.bottom + 2);
    });
    poly(ctx, [[B.x + B.n + 2, B.y + 1], [B.x + B.n * .2, B.y + B.h * .3], [B.x + B.n * 1.6, B.y + B.h * .22]]);
    kit.fillStrokeA(ctx, cl.light, cl.deep, 1.1, .8, q);
  }
  function wrapCoatBust(ctx, B, cl, under, q, part) {
    var end = [B.x - B.s - 10, B.y + B.h * .58];
    band(ctx, B.s * .1, cl.dark, q, bustNeck(ctx, B, .16, 4));
    band(ctx, B.s * .11, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(B.x + B.n * .4, B.y + 2);
      ctx.bezierCurveTo(B.x - B.n * .4, B.y + B.h * .3, B.x - B.s * .6, B.y + B.h * .3, end[0], end[1]);
    });
    knot(ctx, B.x + B.n * .3, B.y + 5, B.s * .055, cl.trim, q);
    knot(ctx, B.x - B.s * .45, B.y + B.h * .33, B.s * .055, cl.trim, q);
    knot(ctx, B.x - B.s * .9, B.y + B.h * .5, B.s * .055, secondCloth(part, cl), q);
  }
  function dalmaticBust(ctx, B, cl, under, q) {
    var s, x;
    for (s = -1; s <= 1; s += 2) {
      x = B.x + s * (B.n + (B.s - B.n) * .5);
      band(ctx, B.s * .13, cl.trim, q, (function (x0, side) {
        return function () {
          ctx.beginPath();
          ctx.moveTo(x0, B.y - 4);
          ctx.lineTo(x0 + side * 4, B.bottom + 2);
        };
      })(x, s));
    }
    line(ctx, 1.2, kit.shade(cl.deep, -.12), .65, q, [[B.x, B.y + B.h * .16], [B.x, B.y + B.h * .36]]);
    band(ctx, B.s * .05, cl.trim, q, bustNeck(ctx, B, .22, 2));
  }
  function paddedJackRoll(ctx, B, cl, under, q) {
    kit.ink(ctx, B.s * .22, cl.dark, 1, q);
    bustNeck(ctx, B, .2, 5)();
    ctx.stroke();
    kit.ink(ctx, B.s * .13, cl.light, 1, q);
    bustNeck(ctx, B, .19, 5)();
    ctx.stroke();
  }
  function paddedJackBust(ctx, B, cl, under, q) {
    var step = B.s * .24, h = B.bottom - B.y + 30, k, n = Math.ceil((h + B.s * 3) / step);
    if (!(q && q.icon)) {
      kit.ink(ctx, 1, kit.shade(cl.deep, -.12), .55, q);
      ctx.beginPath();
      for (k = -n; k <= n; k++) {
        ctx.moveTo(B.x + k * step - h * .5, B.y - 10); ctx.lineTo(B.x + k * step + h * .5, B.y - 10 + h);
        ctx.moveTo(B.x + k * step + h * .5, B.y - 10); ctx.lineTo(B.x + k * step - h * .5, B.y - 10 + h);
      }
      ctx.stroke();
    }
    band(ctx, B.s * .06, cl.trim, q, function () {
      ctx.beginPath(); ctx.moveTo(B.x, B.y + B.h * .12); ctx.lineTo(B.x, B.bottom + 2);
    });
    lacing(ctx, B.x, B.y + B.h * .2, B.x, B.bottom - 4, B.s * .07, 6, kit.shade(cl.trim, -.2), q);
  }
  function gownBust(ctx, B, cl, under, q) {
    ctx.beginPath();
    ctx.moveTo(B.x - B.n - 7, B.y + 3);
    ctx.quadraticCurveTo(B.x, B.y + B.h * .42, B.x + B.n + 7, B.y + 3);
    ctx.lineTo(B.x + B.n, B.y - 2);
    ctx.lineTo(B.x - B.n, B.y - 2);
    ctx.closePath();
    ctx.fillStyle = kit.css(under);
    ctx.fill();
    band(ctx, B.s * .07, cl.trim, q, function () {
      ctx.beginPath();
      ctx.moveTo(B.x - B.n - 7, B.y + 3);
      ctx.quadraticCurveTo(B.x, B.y + B.h * .42, B.x + B.n + 7, B.y + 3);
    });
    knot(ctx, B.x, B.y + B.h * .23, B.s * .07, cl.trim, q);
    lacing(ctx, B.x + B.s * .72, B.y + B.h * .4, B.x + B.s * .82, B.bottom - 2, B.s * .045, 7, cl.trim, q);
  }
  /* Over kinds paint their own shape at the bust. */
  function surcoatBust(ctx, part) {
    if (!part.face) return;
    var B = bustCut(part), cl = clothOf(part), q = part.quality, second = secondCloth(part, cl);
    var path = function () {
      ctx.beginPath();
      ctx.moveTo(B.x - B.n - 2, B.y - 1);
      ctx.lineTo(B.x - B.s + 3, B.y + 5);
      ctx.quadraticCurveTo(B.x - B.s + 1, B.y + B.h * .45, B.x - B.s - 2, B.bottom);
      ctx.lineTo(B.x + B.s + 2, B.bottom);
      ctx.quadraticCurveTo(B.x + B.s - 1, B.y + B.h * .45, B.x + B.s - 3, B.y + 5);
      ctx.lineTo(B.x + B.n + 2, B.y - 1);
      ctx.quadraticCurveTo(B.x, B.y + B.h * .2, B.x - B.n - 2, B.y - 1);
      ctx.closePath();
    };
    layered(ctx, part, path, cl.base, cl.deep, q, function () {
      ctx.fillStyle = kit.css(second);
      ctx.fillRect(B.x, B.y - 20, B.s * 2, B.h + 40);
      paintArms(ctx, houseSeed(part.spec), B.x, B.y + B.h * .62, B.s * .62, B.s * .7, q);
    });
    kit.ink(ctx, 1.3, cl.trim, .8, q);
    path();
    ctx.stroke();
  }
  function burnousBust(ctx, part) {
    if (!part.face) return;
    var B = bustCut(part), cl = clothOf(part), q = part.quality, s;
    var hood = function () {
      ctx.beginPath();
      ctx.moveTo(B.x - B.n - 16, B.y + 10);
      ctx.bezierCurveTo(B.x - B.n - 22, B.y - B.h * .25, B.x - B.n - 6, B.y - B.h * .42, B.x, B.y - B.h * .44);
      ctx.bezierCurveTo(B.x + B.n + 6, B.y - B.h * .42, B.x + B.n + 22, B.y - B.h * .25, B.x + B.n + 16, B.y + 10);
      ctx.quadraticCurveTo(B.x, B.y + B.h * .22, B.x - B.n - 16, B.y + 10);
      ctx.closePath();
    };
    hood();
    kit.fillStrokeA(ctx, cl.dark, cl.deep, 1.6, .9, q);
    var wrap = function () {
      ctx.beginPath();
      for (s = -1; s <= 1; s += 2) {
        ctx.moveTo(B.x + s * 2, B.y + B.h * .18);
        ctx.quadraticCurveTo(B.x + s * (B.n + 8), B.y - 2, B.x + s * (B.s + 6), B.y + 8);
        ctx.bezierCurveTo(B.x + s * (B.s + 22), B.y + B.h * .35, B.x + s * (B.s + 30), B.bottom - 12,
          B.x + s * (B.s + 30), B.bottom);
        ctx.lineTo(B.x + s * (B.s * .2 + 4), B.bottom);
        ctx.quadraticCurveTo(B.x + s * 5, B.y + B.h * .6, B.x + s * 2, B.y + B.h * .18);
        ctx.closePath();
      }
    };
    layered(ctx, part, wrap, cl.base, cl.deep, q, function () {
      kit.ink(ctx, 1.2, kit.shade(cl.deep, -.08), .5, q);
      ctx.beginPath();
      for (s = -1; s <= 1; s += 2) {
        ctx.moveTo(B.x + s * (B.s * .5), B.y + B.h * .3);
        ctx.quadraticCurveTo(B.x + s * (B.s * .7), B.y + B.h * .7, B.x + s * (B.s * .75), B.bottom);
      }
      ctx.stroke();
    });
    band(ctx, B.s * .09, cl.light, q, function () {
      ctx.beginPath();
      ctx.moveTo(B.x - B.n - 14, B.y + 9);
      ctx.quadraticCurveTo(B.x, B.y + B.h * .2, B.x + B.n + 14, B.y + 9);
    });
    knot(ctx, B.x, B.y + B.h * .2, B.s * .06, cl.trim, q);
  }

  /* ---------- item card pictures ----------
     In the item design space of about -50 to 50, from the colors
     drawItemArt resolved (metal, base, accent and polish). */
  var ICON_INK = '#241d18', ICON_SHADE = 'rgba(0,0,0,.2)';
  function teePoints(hem, hemHalf, sleeve, waist) {
    var left = [[-9, -35], [-21, -35]];
    if (sleeve === 'wide') left.push([-45, -9], [-34, 4], [-20, -16]);
    else if (sleeve === 'none') left.push([-17, -26], [-15, -14]);
    else left.push([-42, -15], [-35, -7], [-20, -20]);
    left.push([-waist, 0], [-hemHalf, hem]);
    var right = left.slice().reverse().map(function (p) { return [-p[0], p[1]]; });
    return left.concat(right, [[0, -29]]);
  }
  function iconFill(ctx, pts, fill) {
    poly(ctx, pts);
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = ICON_INK; ctx.lineWidth = 2.2; ctx.stroke();
  }
  function iconLine(ctx, color, width, pts) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  function iconDot(ctx, color, x, y, r) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function iconZigzag(ctx, color, x0, y0, x1, y1, w, n) {
    var i, t, pts = [];
    for (i = 0; i <= n; i++) {
      t = i / n;
      pts.push([x0 + (x1 - x0) * t + (i % 2 ? w : -w), y0 + (y1 - y0) * t]);
    }
    iconLine(ctx, color, 1.6, pts);
  }
  function iconSecond(part) {
    var list = part.item && part.item.art && part.item.art.cloths, i;
    if (Array.isArray(list)) {
      for (i = 0; i < list.length; i++) if (list[i] !== part.colors.base) return list[i];
    }
    return part.colors.accent;
  }
  function undertunicIcon(ctx, part) {
    iconFill(ctx, teePoints(28, 21, 'long', 17), part.colors.base);
    iconLine(ctx, ICON_INK, 1.6, [[0, -30], [0, -19]]);
  }
  function longTunicIcon(ctx, part) {
    var c = part.colors;
    iconFill(ctx, teePoints(42, 25, 'long', 18), c.base);
    iconLine(ctx, c.accent, 4, [[-19, -1], [19, -1]]);
    iconLine(ctx, c.accent, 4, [[-24, 37], [24, 37]]);
    iconLine(ctx, c.accent, 3, [[-9, -33], [0, -27], [9, -33]]);
  }
  function robeIcon(ctx, part) {
    var c = part.colors;
    iconFill(ctx, teePoints(44, 30, 'wide', 22), c.base);
    ctx.fillStyle = ICON_SHADE;
    ctx.beginPath(); ctx.moveTo(-20, -33); ctx.quadraticCurveTo(0, -6, 20, -33);
    ctx.lineTo(9, -35); ctx.quadraticCurveTo(0, -26, -9, -35); ctx.closePath(); ctx.fill();
    iconLine(ctx, ICON_SHADE, 1.6, [[-10, -12], [-14, 42]]);
    iconLine(ctx, ICON_SHADE, 1.6, [[10, -12], [14, 42]]);
  }
  function robeOfHonourIcon(ctx, part) {
    var c = part.colors, s;
    iconFill(ctx, teePoints(44, 27, 'long', 20), c.base);
    iconLine(ctx, c.accent, 4, [[-5, -33], [-2, 0], [-4, 44]]);
    iconLine(ctx, c.accent, 4, [[5, -33], [2, 0], [6, 44]]);
    for (s = -1; s <= 1; s += 2) {
      iconLine(ctx, c.accent, 6, [[s * 29.4, -27], [s * 26, -15]]);
      iconDot(ctx, ICON_INK, s * 28.3, -23, 1);
      iconDot(ctx, ICON_INK, s * 27.2, -19, 1);
    }
  }
  function coatIcon(ctx, part) {
    var c = part.colors, i;
    iconFill(ctx, teePoints(30, 24, 'long', 19), c.base);
    poly(ctx, [[0, 6], [6, 31], [-6, 31]]);
    ctx.fillStyle = ICON_SHADE; ctx.fill();
    iconLine(ctx, c.accent, 3, [[0, -30], [0, 6], [-6, 31]]);
    iconLine(ctx, c.accent, 3, [[0, 6], [6, 31]]);
    iconLine(ctx, ICON_INK, 3, [[-19, -1], [19, -1]]);
    for (i = 0; i < 3; i++) iconDot(ctx, c.metal, 4, -24 + i * 8, 2);
  }
  function ridingCoatIcon(ctx, part) {
    var c = part.colors, s;
    iconFill(ctx, teePoints(32, 25, 'long', 19), c.base);
    iconLine(ctx, c.accent, 4.5, [[8, -34], [-6, -12], [-14, 31]]);
    iconLine(ctx, c.accent, 3, [[-24, 29], [24, 29]]);
    for (s = -1; s <= 1; s += 2) iconLine(ctx, ICON_INK, 2, [[s * 24, 32], [s * 20, 15]]);
  }
  function wrapCoatIcon(ctx, part) {
    var c = part.colors, sash = iconSecond(part);
    iconFill(ctx, teePoints(38, 26, 'long', 19), c.base);
    ctx.strokeStyle = c.accent; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, -33); ctx.quadraticCurveTo(-10, -28, -19, -19); ctx.lineTo(-21, 37);
    ctx.stroke();
    iconLine(ctx, sash, 6, [[-19, -1], [19, -1]]);
    iconLine(ctx, sash, 3, [[12, 1], [14, 16]]);
    iconLine(ctx, sash, 3, [[16, 1], [20, 14]]);
  }
  function surcoatIcon(ctx, part) {
    var c = part.colors, pts = teePoints(36, 23, 'none', 17), tile;
    iconFill(ctx, pts, c.base);
    ctx.save();
    poly(ctx, pts); ctx.clip();
    ctx.fillStyle = iconSecond(part); ctx.fillRect(0, -40, 30, 80);
    ctx.restore();
    poly(ctx, pts); ctx.strokeStyle = ICON_INK; ctx.lineWidth = 2.2; ctx.stroke();
    tile = armsTile('arms ' + (part.item ? part.item.visualSeed : 0));
    if (tile) ctx.drawImage(tile, -9, -25, 18, 20);
  }
  function burnousIcon(ctx, part) {
    var c = part.colors;
    iconFill(ctx, [[0, -48], [11, -33], [24, -28], [34, 0], [40, 42], [6, 44], [0, -10], [-6, 44],
      [-40, 42], [-34, 0], [-24, -28], [-11, -33]], c.base);
    ctx.strokeStyle = ICON_INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-14, -30); ctx.quadraticCurveTo(0, -20, 14, -30); ctx.stroke();
    iconDot(ctx, c.accent, 0, -10, 3.5);
  }
  function dalmaticIcon(ctx, part) {
    var c = part.colors, s, art = part.item && part.item.art;
    iconFill(ctx, teePoints(34, 29, 'wide', 22), c.base);
    for (s = -1; s <= 1; s += 2) {
      iconLine(ctx, c.accent, 4, [[s * 9, -34], [s * 11, 33]]);
      iconLine(ctx, c.accent, 2.5, [[s * 42, -6], [s * 33, 2]]);
      ctx.strokeStyle = c.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(s * 19, 22, art && art.bands ? 5 : 3.5, 0, TAU); ctx.stroke();
    }
  }
  function paddedJackIcon(ctx, part) {
    var c = part.colors, pts = teePoints(30, 23, 'long', 19), k;
    iconFill(ctx, pts, c.base);
    ctx.save();
    poly(ctx, pts); ctx.clip();
    ctx.strokeStyle = ICON_SHADE; ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (k = -10; k <= 10; k++) {
      ctx.moveTo(k * 8 - 40, -40); ctx.lineTo(k * 8 + 40, 40);
      ctx.moveTo(k * 8 + 40, -40); ctx.lineTo(k * 8 - 40, 40);
    }
    ctx.stroke();
    ctx.restore();
    iconZigzag(ctx, c.accent, 0, -30, 0, -2, 3, 6);
    iconLine(ctx, ICON_INK, 4, [[-10, -33], [0, -28], [10, -33]]);
  }
  function gownIcon(ctx, part) {
    var c = part.colors, i;
    iconFill(ctx, [[-8, -35], [-18, -35], [-40, -12], [-35, -6], [-17, -22], [-13, -2], [-33, 44],
      [33, 44], [13, -2], [17, -22], [35, -6], [40, -12], [18, -35], [8, -35], [0, -27]], c.base);
    ctx.strokeStyle = c.accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, -34); ctx.quadraticCurveTo(0, -22, 9, -34); ctx.stroke();
    iconZigzag(ctx, c.accent, 12, -20, 13, -4, 1.6, 6);
    for (i = -2; i <= 2; i++) iconLine(ctx, ICON_SHADE, 1.4, [[i * 5, 2], [i * 12, 42]]);
  }

  /* ---------- registration ---------- */
  var KINDS = {
    undertunic:{ figure:figurePainter(undertunicFigure, .94), icon:undertunicIcon },
    longTunic:{ figure:figurePainter(longTunicFigure, 1), sleeves:sleevePainter(longTunicSleeve),
      shoulders:shoulderPainter(longTunicBust), icon:longTunicIcon },
    robe:{ figure:figurePainter(robeFigure, 1.04), sleeves:sleevePainter(robeSleeve),
      shoulders:shoulderPainter(robeBust, robeDrape), icon:robeIcon },
    robeOfHonour:{ figure:figurePainter(robeOfHonourFigure, 1), sleeves:sleevePainter(robeOfHonourSleeve),
      shoulders:shoulderPainter(robeOfHonourBust), icon:robeOfHonourIcon },
    coat:{ figure:figurePainter(coatFigure, .96), sleeves:sleevePainter(coatSleeve),
      shoulders:shoulderPainter(coatBust, coatCollar), icon:coatIcon },
    ridingCoat:{ figure:figurePainter(ridingCoatFigure, 1), sleeves:sleevePainter(ridingCoatSleeve),
      shoulders:shoulderPainter(ridingCoatBust), icon:ridingCoatIcon },
    wrapCoat:{ figure:figurePainter(wrapCoatFigure, 1), sleeves:sleevePainter(wrapCoatSleeve),
      shoulders:shoulderPainter(wrapCoatBust), icon:wrapCoatIcon },
    surcoat:{ figure:surcoatFigure, shoulders:surcoatBust, icon:surcoatIcon },
    burnous:{ figure:burnousFigure, shoulders:burnousBust, icon:burnousIcon },
    dalmatic:{ figure:figurePainter(dalmaticFigure, 1.08), sleeves:sleevePainter(dalmaticSleeve),
      shoulders:shoulderPainter(dalmaticBust), icon:dalmaticIcon },
    paddedJack:{ figure:figurePainter(paddedJackFigure, 1), sleeves:sleevePainter(paddedJackSleeve),
      shoulders:shoulderPainter(paddedJackBust, paddedJackRoll), icon:paddedJackIcon },
    gown:{ figure:figurePainter(gownFigure, 1.08, .88), sleeves:sleevePainter(gownSleeve),
      shoulders:shoulderPainter(gownBust), icon:gownIcon }
  };
  Object.keys(KINDS).forEach(function (id) {
    var entry = KINDS[id], painters = {};
    if (!FB.figureKinds.get(id)) return;
    figure.painters('bodyKind').forEach(function (name) {
      if (typeof entry[name] === 'function') painters[name] = entry[name];
    });
    figure.register('bodyKind', id, painters);
    if (!shapes.get('itemArt', id)) {
      shapes.register('itemArt', id, { paint:entry.icon,
        label:function () { return FB.figureKinds.label(id); } });
    }
  });
  /* ===== end cloth body kind painters ===== */
})();
