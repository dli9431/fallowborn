/* Fallowborn: registered garments and headwear for regional dress. Loaded
   after js/portrait.js. Each shape registers through
   FB.portraitShapes.register('garment' or 'headwear', id, entry) with its
   painter and a label function returning routed display text; wardrobes
   then name it like a built-in shape.

   Every color comes from the wearer's wardrobe: a garment paints its
   features in the cloth, trim and fur colors its wardrobe rules chose, and
   headwear takes its felt or veil from the same cloth. A garment paints the
   standing figure's garment detail (layer figure, drawn inside the gown
   before the sleeves) and the bust's shoulder band (layer shoulders). Worn
   body gear replaces both: the bust skips the shoulder layer under any body
   item, and a jack or armor replaces the figure's garment. The icon frame
   zooms past the shoulders, so there a garment shows only its cloth color.
   Headwear paints in front of the head (layer front) and, for a mantle,
   behind it (layer back); an equipped head item replaces it. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var shapes = FB.portraitShapes;
  if (!shapes) return;
  var kit = shapes.kit;
  var TAU = Math.PI * 2;
  /* The lower edge of the bust torso js/portrait.js paints, in its 256 by
     288 design space; the shoulder band runs from the collar down to it. */
  var BUST_BOTTOM = 294;
  var LINEN = [234,226,206], WRAP = [238,234,222], PEARL = [240,234,214];
  var GILT = [207,165,74], BRONZE = [176,138,72], SILVER = [204,206,210];
  var STONES = [[150,38,50],[38,104,82],[46,76,140]];
  var BEADS = [[190,70,52],[224,192,92],[66,118,150]];

  /* ---------- drawing helpers ---------- */
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }
  function gem(ctx, x, y, r, color, q) {
    kit.fillEllipse(ctx, x, y, r, r, color);
    kit.ink(ctx, Math.max(.6, r * .3), [60,44,18], .85, q);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    if (q && q.fine) {
      kit.fillEllipse(ctx, x - r * .35, y - r * .38, Math.max(.4, r * .3),
        Math.max(.4, r * .3), [255,248,230], .9);
    }
  }
  /* pearls between colored stones */
  function jewel(i) { return i % 2 ? PEARL : STONES[(i >> 1) % STONES.length]; }
  /* a woven roundel (orbiculus): a trim disc with a ring of the ground */
  function roundel(ctx, x, y, r, trim, ground, q) {
    kit.fillEllipse(ctx, x, y, r, r, trim);
    kit.ink(ctx, Math.max(.6, r * .14), kit.shade(trim, -.35), .8, q);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    kit.fillEllipse(ctx, x, y, r * .62, r * .62, ground);
    kit.fillEllipse(ctx, x, y, r * .28, r * .28, trim);
  }
  /* a knotted tie with its two ends */
  function tie(ctx, x, y, r, color, q) {
    kit.fillEllipse(ctx, x, y, r, r * .8, color);
    kit.ink(ctx, r * .45, color, .9, q);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - r * 1.2, y + r * 2.4);
    ctx.moveTo(x, y); ctx.lineTo(x + r * .6, y + r * 2.6);
    ctx.stroke();
  }
  function brooch(ctx, x, y, rx, ry, q) {
    kit.fillEllipse(ctx, x, y, rx, ry, BRONZE);
    kit.ink(ctx, Math.max(.6, rx * .16), kit.shade(BRONZE, -.45), .9, q);
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
    kit.ink(ctx, Math.max(.5, rx * .1), kit.shade(BRONZE, -.3), .7, q);
    ctx.beginPath();
    ctx.moveTo(x - rx * .7, y); ctx.lineTo(x + rx * .7, y);
    ctx.moveTo(x, y - ry * .7); ctx.lineTo(x, y + ry * .7);
    ctx.stroke();
    kit.fillEllipse(ctx, x, y, rx * .22, rx * .22, kit.shade(BRONZE, .3));
  }
  /* a point on the quadratic from a through c to b */
  function onCurve(a, c, b, t) {
    var m = 1 - t;
    return [m * m * a[0] + 2 * m * t * c[0] + t * t * b[0],
      m * m * a[1] + 2 * m * t * c[1] + t * t * b[1]];
  }
  function curve(ctx, a, c, b) {
    ctx.beginPath(); ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
  }

  /* The standing figure's garment geometry, in the body's own units. */
  function figureFrame(b) {
    return {hh:b.headH, nHalf:b.shoulderHalf * .34, nY:b.shoulderY - 4,
      hemHalf:b.hipHalf * (b.floorLength ? 1.62 : 1.18),
      sag:b.headH * (b.floorLength ? .07 : .05)};
  }
  function hemBand(ctx, b, g, rise, width, color, q) {
    kit.ink(ctx, width, color, .85, q);
    ctx.beginPath();
    ctx.moveTo(b.cx - g.hemHalf * 1.05, b.hemY - rise);
    ctx.quadraticCurveTo(b.cx, b.hemY + g.sag - rise, b.cx + g.hemHalf * 1.05, b.hemY - rise);
    ctx.stroke();
  }
  function neckBand(ctx, b, g, width, color, drop, q) {
    kit.ink(ctx, width, color, .85, q);
    ctx.beginPath();
    ctx.moveTo(b.cx - g.nHalf * 1.1, g.nY + g.hh * .03);
    ctx.quadraticCurveTo(b.cx, g.nY + g.hh * drop, b.cx + g.nHalf * 1.1, g.nY + g.hh * .03);
    ctx.stroke();
  }

  /* The bust's shoulder band: x and y at the throat and collar, s the
     shoulder half width, n the neck base half width, h the band height. */
  function bustFrame(f) {
    return {x:f.throatX, y:f.collarY, s:f.shoulderHalf, n:f.neckBaseW,
      h:Math.max(8, BUST_BOTTOM - f.collarY), bottom:BUST_BOTTOM};
  }
  /* the same torso outline js/portrait.js fills, used as a clip */
  function clipTorso(ctx, f) {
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
    ctx.clip();
  }
  function bustCollar(ctx, B, width, color, q) {
    kit.ink(ctx, width, color, .85, q);
    ctx.beginPath();
    ctx.moveTo(B.x - B.n - 3, B.y + 2);
    ctx.quadraticCurveTo(B.x, B.y + B.h * .6, B.x + B.n + 3, B.y + 2);
    ctx.stroke();
  }

  /* ---------- garments ---------- */

  /* Dalmatica: a wide-sleeved floor-length tunic with broad clavi running
     shoulder to hem, woven roundels on the skirt, a banded neck and hem. */
  function dalmaticaFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh, edge = kit.shade(cl.trim, -.32);
    var i, x, w = hh * .085;
    for (i = -1; i <= 1; i += 2) {
      x = b.cx + i * b.chestHalf * .46;
      poly(ctx, [[x - w * .5, b.shoulderY - 8], [x + w * .5, b.shoulderY - 8],
        [x + i * hh * .1 + w * .6, b.hemY + hh * .12], [x + i * hh * .1 - w * .6, b.hemY + hh * .12]]);
      kit.fillStrokeA(ctx, cl.trim, edge, 1, .75, q);
      roundel(ctx, b.cx + i * b.hipHalf * 1.02, b.hipY + (b.hemY - b.hipY) * .6,
        hh * .09, cl.trim, cl.base, q);
    }
    neckBand(ctx, b, g, hh * .05, cl.trim, .17, q);
    hemBand(ctx, b, g, hh * .05, hh * .07, cl.trim, q);
  }
  function dalmaticaBust(ctx, f, spec, q) {
    var B = bustFrame(f), trim = spec.cloth.trimRaw, i, x, w = B.s * .14;
    clipTorso(ctx, f);
    for (i = -1; i <= 1; i += 2) {
      x = B.x + i * (B.n + (B.s - B.n) * .5);
      poly(ctx, [[x - w * .5, B.y - 8], [x + w * .5, B.y - 8],
        [x + i * 4 + w * .55, B.bottom + 2], [x + i * 4 - w * .55, B.bottom + 2]]);
      kit.fillStrokeA(ctx, trim, kit.shade(trim, -.32), 1.2, .75, q);
      roundel(ctx, x + i * 2, B.y + B.h * .62, Math.max(3, B.s * .1), trim, spec.cloth.raw, q);
    }
    bustCollar(ctx, B, B.s * .07, trim, q);
  }

  /* Chlamys: a court cloak pinned on the wearer's right shoulder with a
     jeweled fibula, open down that side over a pale tunic, with the
     tablion panel on its front edge. */
  function chlamysFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh;
    var fib = [b.cx - b.shoulderHalf * .5, b.shoulderY + hh * .1];
    var foot = [b.cx - g.hemHalf * .08, b.hemY + hh * .2];
    var bend = [fib[0] + hh * .06, (fib[1] + foot[1]) * .5];
    var far = b.cx - b.shoulderHalf * 2 - g.hemHalf;
    var tunic = kit.rgbMix(cl.light, LINEN, .55);
    var i, t1, t2, a, c, k;
    ctx.beginPath();
    ctx.moveTo(fib[0], fib[1]);
    ctx.lineTo(fib[0] - hh * .2, b.shoulderY - hh * .08);
    ctx.lineTo(far, b.shoulderY - hh * .08);
    ctx.lineTo(far, foot[1]);
    ctx.lineTo(foot[0], foot[1]);
    ctx.quadraticCurveTo(bend[0], bend[1], fib[0], fib[1]);
    ctx.closePath();
    kit.fillStrokeA(ctx, tunic, kit.shade(tunic, -.25), 1, .5, q);
    /* the cloak hangs in folds from the pin */
    kit.ink(ctx, 1.3, kit.shade(cl.deep, -.08), .45, q);
    for (i = 0; i < 3; i++) {
      k = .15 + i * .5;
      ctx.beginPath();
      ctx.moveTo(fib[0] + hh * .05, fib[1]);
      ctx.quadraticCurveTo(b.cx + b.waistHalf * k * .6, b.waistY,
        b.cx + b.hipHalf * k * 1.3, b.hemY - hh * .1);
      ctx.stroke();
    }
    kit.ink(ctx, hh * .035, cl.trim, .9, q);
    curve(ctx, fib, bend, foot); ctx.stroke();
    /* the tablion sits on the front edge between waist and hip; the edge's
       y runs linearly along the curve, so t follows y */
    t1 = (b.waistY - hh * .08 - fib[1]) / (foot[1] - fib[1]);
    t2 = (b.hipY + hh * .08 - fib[1]) / (foot[1] - fib[1]);
    a = onCurve(fib, bend, foot, t1); c = onCurve(fib, bend, foot, t2);
    poly(ctx, [[a[0] + hh * .02, a[1]], [a[0] + hh * .36, a[1]],
      [c[0] + hh * .36, c[1]], [c[0] + hh * .02, c[1]]]);
    kit.fillStrokeA(ctx, cl.trim, kit.shade(cl.trim, -.38), 1.2, .85, q);
    poly(ctx, [[(a[0] + c[0]) * .5 + hh * .19, a[1] + hh * .05],
      [(a[0] + c[0]) * .5 + hh * .29, (a[1] + c[1]) * .5],
      [(a[0] + c[0]) * .5 + hh * .19, c[1] - hh * .05],
      [(a[0] + c[0]) * .5 + hh * .09, (a[1] + c[1]) * .5]]);
    kit.fillStrokeA(ctx, cl.base, kit.shade(cl.trim, -.38), .8, .7, q);
    /* the fibula and its three hanging pendants */
    kit.ink(ctx, .9, GILT, .9, q);
    for (i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(fib[0] + i * hh * .03, fib[1]);
      ctx.lineTo(fib[0] + i * hh * .045, fib[1] + hh * .11);
      ctx.stroke();
      kit.fillEllipse(ctx, fib[0] + i * hh * .045, fib[1] + hh * .12, hh * .017, hh * .017, PEARL);
    }
    gem(ctx, fib[0], fib[1], hh * .065, GILT, q);
  }
  function chlamysBust(ctx, f, spec, q) {
    var B = bustFrame(f), trim = spec.cloth.trimRaw, base = spec.cloth.raw;
    var fib = [B.x - B.s * .66, B.y + B.h * .34];
    var foot = [B.x - B.s * .12, B.bottom + 2];
    var bend = [fib[0] + B.s * .1, (fib[1] + foot[1]) * .5];
    var tunic = kit.rgbMix(kit.shade(base, .11), LINEN, .55), i;
    clipTorso(ctx, f);
    ctx.beginPath();
    ctx.moveTo(fib[0], fib[1]);
    ctx.lineTo(fib[0] - B.s * .25, B.y - 10);
    ctx.lineTo(B.x - B.s - 40, B.y - 10);
    ctx.lineTo(B.x - B.s - 40, foot[1]);
    ctx.lineTo(foot[0], foot[1]);
    ctx.quadraticCurveTo(bend[0], bend[1], fib[0], fib[1]);
    ctx.closePath();
    kit.fillStrokeA(ctx, tunic, kit.shade(tunic, -.25), 1, .5, q);
    kit.ink(ctx, 1.4, kit.shade(base, -.3), .45, q);
    for (i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(fib[0] + 3, fib[1]);
      ctx.quadraticCurveTo(B.x + B.s * (i * .3 - .1), B.y + B.h * .5,
        B.x + B.s * (.15 + i * .42), B.bottom + 2);
      ctx.stroke();
    }
    kit.ink(ctx, B.s * .06, trim, .9, q);
    curve(ctx, fib, bend, foot); ctx.stroke();
    curve(ctx, fib, [B.x - B.n * 1.4, B.y + B.h * .22], [B.x - B.n * .6, B.y]); ctx.stroke();
    gem(ctx, fib[0], fib[1], Math.max(2.5, B.s * .085), GILT, q);
  }

  /* Loros: the jeweled imperial band, a broad collar over the shoulders and
     a straight panel down the front to the hem, set with pearls and
     stones. */
  function lorosFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh, edge = kit.shade(cl.trim, -.38);
    var left = [b.cx - b.shoulderHalf * .98, b.shoulderY + hh * .1];
    var right = [b.cx + b.shoulderHalf * .98, b.shoulderY + hh * .1];
    var dip = [b.cx, b.shoulderY + hh * .5];
    var w = hh * .1, i, p, y;
    poly(ctx, [[b.cx - w, left[1]], [b.cx + w, left[1]],
      [b.cx + w * 1.15, b.hemY + hh * .12], [b.cx - w * 1.15, b.hemY + hh * .12]]);
    kit.fillStrokeA(ctx, cl.trim, edge, 1.2, .85, q);
    kit.ink(ctx, hh * .19, edge, .9, q);
    curve(ctx, left, dip, right); ctx.stroke();
    kit.ink(ctx, hh * .15, cl.trim, 1, q);
    curve(ctx, left, dip, right); ctx.stroke();
    for (i = 0; i < 9; i++) {
      p = onCurve(left, dip, right, i / 8);
      gem(ctx, p[0], p[1], hh * (i % 2 ? .028 : .04), jewel(i), q);
    }
    for (y = (left[1] + dip[1]) * .5 + hh * .16, i = 0; y < b.hemY - hh * .05; y += hh * .17, i++) {
      gem(ctx, b.cx, y, hh * .035, jewel(i), q);
      if (q && q.fine) {
        kit.fillEllipse(ctx, b.cx - w * .7, y + hh * .085, hh * .014, hh * .014, PEARL);
        kit.fillEllipse(ctx, b.cx + w * .7, y + hh * .085, hh * .014, hh * .014, PEARL);
      }
    }
    hemBand(ctx, b, g, hh * .05, hh * .07, cl.trim, q);
  }
  function lorosBust(ctx, f, spec, q) {
    var B = bustFrame(f), trim = spec.cloth.trimRaw, edge = kit.shade(trim, -.38);
    var left = [B.x - B.s * 1.1, B.y + B.h * .2], right = [B.x + B.s * 1.1, B.y + B.h * .2];
    var dip = [B.x, B.y + B.h * 1.15], w = B.s * .12, i, p;
    clipTorso(ctx, f);
    poly(ctx, [[B.x - w, B.y + B.h * .5], [B.x + w, B.y + B.h * .5],
      [B.x + w, B.bottom + 2], [B.x - w, B.bottom + 2]]);
    kit.fillStrokeA(ctx, trim, edge, 1.2, .85, q);
    kit.ink(ctx, B.s * .3, edge, .9, q);
    curve(ctx, left, dip, right); ctx.stroke();
    kit.ink(ctx, B.s * .24, trim, 1, q);
    curve(ctx, left, dip, right); ctx.stroke();
    for (i = 1; i < 8; i++) {
      p = onCurve(left, dip, right, i / 8);
      gem(ctx, p[0], p[1], B.s * (i % 2 ? .05 : .035), jewel(i), q);
    }
    gem(ctx, B.x, B.bottom - B.h * .12, B.s * .045, jewel(0), q);
  }

  /* Qaba: a coat whose front panel crosses the breast to fasten under the
     wearer's right arm with ties, its edge, collar and hem banded. */
  function qabaFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh;
    var neck = [b.cx + g.nHalf * .4, g.nY + hh * .03];
    var bend = [b.cx - b.chestHalf * .1, b.chestY - hh * .02];
    var arm = [b.cx - b.chestHalf * .8, b.chestY + hh * .16];
    var waist = [b.cx - b.waistHalf * .72, b.waistY + hh * .1];
    var foot = [b.cx - g.hemHalf * .62, b.hemY + hh * .2];
    var mid = onCurve(neck, bend, arm, .5);
    function edgePath(dx) {
      ctx.beginPath();
      ctx.moveTo(neck[0] + dx, neck[1]);
      ctx.quadraticCurveTo(bend[0] + dx, bend[1], arm[0] + dx, arm[1]);
      ctx.lineTo(waist[0] + dx, waist[1]);
      ctx.lineTo(foot[0] + dx, foot[1]);
    }
    /* the overlapping panel catches the light */
    edgePath(0);
    ctx.lineTo(b.cx + g.hemHalf * 2, foot[1]);
    ctx.lineTo(b.cx + g.hemHalf * 2, g.nY - hh * .2);
    ctx.lineTo(neck[0], g.nY - hh * .2);
    ctx.closePath();
    ctx.fillStyle = kit.css(cl.light, .3);
    ctx.fill();
    kit.ink(ctx, 1.1, kit.shade(cl.deep, -.2), .6, q);
    edgePath(-hh * .03); ctx.stroke();
    kit.ink(ctx, hh * .05, cl.trim, .9, q);
    edgePath(0); ctx.stroke();
    tie(ctx, mid[0], mid[1], hh * .025, kit.shade(cl.trim, -.12), q);
    tie(ctx, arm[0] + hh * .02, arm[1], hh * .025, kit.shade(cl.trim, -.12), q);
    neckBand(ctx, b, g, hh * .035, cl.trim, .15, q);
    hemBand(ctx, b, g, hh * .04, hh * .05, cl.trim, q);
  }
  function qabaBust(ctx, f, spec, q) {
    var B = bustFrame(f), trim = spec.cloth.trimRaw, base = spec.cloth.raw;
    var neck = [B.x + B.n * .55, B.y + 1], bend = [B.x - B.s * .2, B.y + B.h * .75];
    var foot = [B.x - B.s, B.bottom + 2], mid = onCurve(neck, bend, foot, .55);
    clipTorso(ctx, f);
    curve(ctx, neck, bend, foot);
    ctx.lineTo(B.x + B.s + 40, B.bottom + 2);
    ctx.lineTo(B.x + B.s + 40, B.y - 10);
    ctx.lineTo(neck[0], B.y - 10);
    ctx.closePath();
    ctx.fillStyle = kit.css(kit.shade(base, .11), .3);
    ctx.fill();
    kit.ink(ctx, B.s * .07, trim, .9, q);
    curve(ctx, neck, bend, foot); ctx.stroke();
    tie(ctx, mid[0], mid[1], Math.max(2, B.s * .04), kit.shade(trim, -.12), q);
    bustCollar(ctx, B, B.s * .05, trim, q);
  }

  /* Steppe caftan: a riding coat open at the neck on a linen shirt, its
     triangular lapels turned back to show the lining, closed down the
     front and parted at the foot for the saddle. */
  function caftanFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh, edge = kit.shade(cl.trim, -.35);
    var vee = b.chestY + hh * .24, s, foot = b.cx - hh * .05;
    poly(ctx, [[b.cx - g.nHalf * .7, g.nY], [b.cx + g.nHalf * .7, g.nY], [b.cx, vee]]);
    kit.fillStrokeA(ctx, kit.rgbMix(LINEN, cl.light, .2), kit.shade(LINEN, -.3), 1, .6, q);
    for (s = -1; s <= 1; s += 2) {
      /* the wearer's right lapel is the broader */
      poly(ctx, [[b.cx + s * g.nHalf * 1.08, g.nY + hh * .01],
        [b.cx + s * b.chestHalf * (s < 0 ? .74 : .62), b.chestY - hh * .05],
        [b.cx + s * hh * .02, vee],
        [b.cx + s * g.nHalf * .62, g.nY + hh * .02]]);
      kit.fillStrokeA(ctx, cl.trim, edge, 1.3, .85, q);
    }
    kit.ink(ctx, hh * .03, cl.trim, .8, q);
    ctx.beginPath(); ctx.moveTo(b.cx, vee); ctx.lineTo(foot, b.hemY + hh * .2); ctx.stroke();
    poly(ctx, [[foot - hh * .07, b.hemY + hh * .2], [foot, b.hemY - hh * .3],
      [foot + hh * .07, b.hemY + hh * .2]]);
    kit.fillStrokeA(ctx, kit.shade(cl.deep, -.12), kit.shade(cl.deep, -.3), 1, .6, q);
    hemBand(ctx, b, g, hh * .035, hh * .05, cl.trim, q);
  }
  function caftanBust(ctx, f, spec, q) {
    var B = bustFrame(f), trim = spec.cloth.trimRaw, edge = kit.shade(trim, -.35), s;
    clipTorso(ctx, f);
    poly(ctx, [[B.x - B.n * .8, B.y - 4], [B.x + B.n * .8, B.y - 4], [B.x, B.bottom + 2]]);
    kit.fillStrokeA(ctx, kit.rgbMix(LINEN, spec.cloth.raw, .15), kit.shade(LINEN, -.3), 1, .6, q);
    for (s = -1; s <= 1; s += 2) {
      poly(ctx, [[B.x + s * B.n * 1.1, B.y + 1],
        [B.x + s * B.s * (s < 0 ? .8 : .7), B.y + B.h * .55],
        [B.x + s * B.s * .05, B.bottom + 2],
        [B.x + s * B.n * .55, B.y + 3]]);
      kit.fillStrokeA(ctx, trim, edge, 1.3, .85, q);
    }
  }

  /* Durra'a: a long robe open down the front over a linen undertunic, its
     banded edges closed at the breast by buttons and loops. */
  function durraaFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh, i, y;
    var top = g.nY + hh * .04, w0 = hh * .06, w1 = hh * .13, bot = b.hemY + hh * .12;
    poly(ctx, [[b.cx - w0, top], [b.cx + w0, top], [b.cx + w1, bot], [b.cx - w1, bot]]);
    kit.fillStrokeA(ctx, kit.rgbMix(LINEN, cl.light, .25), kit.shade(LINEN, -.3), 1, .5, q);
    kit.ink(ctx, hh * .04, cl.trim, .9, q);
    ctx.beginPath();
    ctx.moveTo(b.cx - w0, top); ctx.lineTo(b.cx - w1, bot);
    ctx.moveTo(b.cx + w0, top); ctx.lineTo(b.cx + w1, bot);
    ctx.stroke();
    for (i = 0; i < 6; i++) {
      y = top + hh * .1 + i * hh * .11;
      kit.ink(ctx, hh * .018, kit.shade(cl.trim, -.25), .8, q);
      ctx.beginPath(); ctx.moveTo(b.cx - w0 * 1.3, y); ctx.lineTo(b.cx + w0 * 1.3, y); ctx.stroke();
      kit.fillEllipse(ctx, b.cx + w0 * 1.3, y, hh * .02, hh * .02, cl.trim);
    }
    neckBand(ctx, b, g, hh * .04, cl.trim, .12, q);
  }
  function durraaBust(ctx, f, spec, q) {
    var B = bustFrame(f), trim = spec.cloth.trimRaw, w0 = B.n * .3, w1 = B.n * .42, i, y;
    clipTorso(ctx, f);
    poly(ctx, [[B.x - w0, B.y - 4], [B.x + w0, B.y - 4], [B.x + w1, B.bottom + 2], [B.x - w1, B.bottom + 2]]);
    kit.fillStrokeA(ctx, kit.rgbMix(LINEN, spec.cloth.raw, .15), kit.shade(LINEN, -.3), 1, .5, q);
    kit.ink(ctx, B.s * .05, trim, .9, q);
    ctx.beginPath();
    ctx.moveTo(B.x - w0, B.y - 4); ctx.lineTo(B.x - w1, B.bottom + 2);
    ctx.moveTo(B.x + w0, B.y - 4); ctx.lineTo(B.x + w1, B.bottom + 2);
    ctx.stroke();
    for (i = 0; i < 3; i++) {
      y = B.y + B.h * (.35 + i * .25);
      kit.ink(ctx, Math.max(1, B.s * .025), kit.shade(trim, -.25), .8, q);
      ctx.beginPath(); ctx.moveTo(B.x - w1, y); ctx.lineTo(B.x + w1, y); ctx.stroke();
      kit.fillEllipse(ctx, B.x + w1, y, Math.max(1.5, B.s * .03), Math.max(1.5, B.s * .03), trim);
    }
    bustCollar(ctx, B, B.s * .05, trim, q);
  }

  /* Apron dress: a strap dress over a linen shift, its straps pinned at the
     breast by two oval brooches with a string of beads swung between
     them. */
  function apronFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh, top = b.chestY - hh * .03;
    var shift = kit.rgbMix(LINEN, cl.light, .15), wide = b.shoulderHalf * 1.6;
    var x0 = b.cx - b.chestHalf * .44, x1 = b.cx + b.chestHalf * .44, by = top - hh * .01;
    var s, i, p, bx;
    ctx.beginPath();
    ctx.moveTo(b.cx - wide, g.nY - hh * .3);
    ctx.lineTo(b.cx + wide, g.nY - hh * .3);
    ctx.lineTo(b.cx + wide, top);
    ctx.quadraticCurveTo(b.cx, top + hh * .04, b.cx - wide, top);
    ctx.closePath();
    kit.fillStrokeA(ctx, shift, kit.shade(shift, -.28), 1, .5, q);
    for (s = -1; s <= 1; s += 2) {
      bx = b.cx + s * b.chestHalf * .44;
      poly(ctx, [[bx - hh * .04, top], [bx + hh * .04, top],
        [b.cx + s * b.shoulderHalf * .52 + hh * .035, b.shoulderY - 8],
        [b.cx + s * b.shoulderHalf * .52 - hh * .035, b.shoulderY - 8]]);
      kit.fillStrokeA(ctx, cl.base, cl.deep, 1, .8, q);
    }
    kit.ink(ctx, hh * .035, cl.trim, .85, q);
    ctx.beginPath();
    ctx.moveTo(b.cx - wide, top + hh * .01);
    ctx.quadraticCurveTo(b.cx, top + hh * .05, b.cx + wide, top + hh * .01);
    ctx.stroke();
    kit.ink(ctx, .9, kit.shade(cl.deep, -.3), .6, q);
    curve(ctx, [x0, by], [b.cx, by + hh * .4], [x1, by]); ctx.stroke();
    for (i = 1; i < 10; i++) {
      p = onCurve([x0, by], [b.cx, by + hh * .4], [x1, by], i / 10);
      kit.fillEllipse(ctx, p[0], p[1], hh * .022, hh * .022, BEADS[i % 3]);
    }
    brooch(ctx, x0, top - hh * .02, hh * .075, hh * .1, q);
    brooch(ctx, x1, top - hh * .02, hh * .075, hh * .1, q);
  }
  function apronBust(ctx, f, spec, q) {
    var B = bustFrame(f), base = spec.cloth.raw, top = B.y + B.h * .58;
    var shift = kit.rgbMix(LINEN, kit.shade(base, .11), .15);
    var x0 = B.x - B.s * .5, x1 = B.x + B.s * .5, s, i, p, bx;
    clipTorso(ctx, f);
    poly(ctx, [[B.x - B.s - 40, B.y - 10], [B.x + B.s + 40, B.y - 10],
      [B.x + B.s + 40, top], [B.x - B.s - 40, top]]);
    kit.fillStrokeA(ctx, shift, kit.shade(shift, -.28), 1, .5, q);
    for (s = -1; s <= 1; s += 2) {
      bx = B.x + s * B.s * .5;
      poly(ctx, [[bx - B.s * .05, top], [bx + B.s * .05, top],
        [B.x + s * B.s * .62 + B.s * .05, B.y - 10], [B.x + s * B.s * .62 - B.s * .05, B.y - 10]]);
      kit.fillStrokeA(ctx, base, kit.shade(base, -.22), 1, .8, q);
    }
    kit.ink(ctx, B.s * .045, spec.cloth.trimRaw, .85, q);
    ctx.beginPath(); ctx.moveTo(B.x - B.s - 40, top + 1); ctx.lineTo(B.x + B.s + 40, top + 1); ctx.stroke();
    for (i = 1; i < 8; i++) {
      p = onCurve([x0, top], [B.x, top + B.h * .7], [x1, top], i / 8);
      kit.fillEllipse(ctx, p[0], p[1], Math.max(1.4, B.s * .03), Math.max(1.4, B.s * .03), BEADS[i % 3]);
    }
    brooch(ctx, x0, top - B.h * .04, B.s * .1, B.s * .13, q);
    brooch(ctx, x1, top - B.h * .04, B.s * .1, B.s * .13, q);
  }

  /* Shamma: a white cotton wrap worn over the shoulders on a tunic, its
     front edges and foot bordered by a woven colored band. */
  function shammaFigure(ctx, b, cl, q) {
    var g = figureFrame(b), hh = g.hh, foot = b.hipY + hh * .34, s, neck, bend, end, outer;
    for (s = -1; s <= 1; s += 2) {
      neck = [b.cx + s * g.nHalf * .62, g.nY - hh * .02];
      bend = [b.cx + s * b.waistHalf * .12, b.chestY + hh * .1];
      end = [b.cx + s * b.waistHalf * .5, foot];
      outer = b.cx + s * b.shoulderHalf * 1.6;
      ctx.beginPath();
      ctx.moveTo(neck[0], neck[1]);
      ctx.lineTo(neck[0], g.nY - hh * .4);
      ctx.lineTo(outer, g.nY - hh * .4);
      ctx.lineTo(outer, foot);
      ctx.lineTo(end[0], end[1]);
      ctx.quadraticCurveTo(bend[0], bend[1], neck[0], neck[1]);
      ctx.closePath();
      kit.fillStrokeA(ctx, WRAP, kit.shade(WRAP, -.25), 1.2, .7, q);
      kit.ink(ctx, hh * .045, cl.trim, .9, q);
      ctx.beginPath();
      ctx.moveTo(neck[0] + s * hh * .05, neck[1] + hh * .02);
      ctx.quadraticCurveTo(bend[0] + s * hh * .05, bend[1], end[0] + s * hh * .05, end[1] - hh * .05);
      ctx.lineTo(outer, foot - hh * .05);
      ctx.stroke();
      kit.ink(ctx, hh * .015, kit.shade(cl.trim, -.2), .8, q);
      ctx.beginPath();
      ctx.moveTo(neck[0] + s * hh * .1, neck[1] + hh * .04);
      ctx.quadraticCurveTo(bend[0] + s * hh * .1, bend[1], end[0] + s * hh * .1, end[1] - hh * .1);
      ctx.lineTo(outer, foot - hh * .1);
      ctx.stroke();
      if (q && q.fine) {
        kit.ink(ctx, 1, kit.shade(WRAP, -.22), .4, q);
        ctx.beginPath();
        ctx.moveTo(b.cx + s * b.shoulderHalf * .55, b.shoulderY);
        ctx.quadraticCurveTo(b.cx + s * b.chestHalf * .7, b.waistY,
          b.cx + s * b.waistHalf * .95, foot - hh * .14);
        ctx.stroke();
      }
    }
  }
  function shammaBust(ctx, f, spec, q) {
    var B = bustFrame(f), trim = spec.cloth.trimRaw, s, x;
    clipTorso(ctx, f);
    for (s = -1; s <= 1; s += 2) {
      x = B.x + s * (B.s + 40);
      ctx.beginPath();
      ctx.moveTo(B.x + s * B.n * .6, B.y - 6);
      ctx.lineTo(x, B.y - 10);
      ctx.lineTo(x, B.bottom + 2);
      ctx.lineTo(B.x + s * B.s * .24, B.bottom + 2);
      ctx.quadraticCurveTo(B.x + s * B.s * .14, B.y + B.h * .5, B.x + s * B.n * .6, B.y - 6);
      ctx.closePath();
      kit.fillStrokeA(ctx, WRAP, kit.shade(WRAP, -.25), 1.2, .7, q);
      kit.ink(ctx, B.s * .06, trim, .9, q);
      ctx.beginPath();
      ctx.moveTo(B.x + s * (B.n * .6 + B.s * .07), B.y - 6);
      ctx.quadraticCurveTo(B.x + s * B.s * .21, B.y + B.h * .5, B.x + s * B.s * .31, B.bottom + 2);
      ctx.stroke();
      kit.ink(ctx, Math.max(1, B.s * .02), kit.shade(trim, -.2), .8, q);
      ctx.beginPath();
      ctx.moveTo(B.x + s * (B.n * .6 + B.s * .14), B.y - 6);
      ctx.quadraticCurveTo(B.x + s * B.s * .28, B.y + B.h * .5, B.x + s * B.s * .38, B.bottom + 2);
      ctx.stroke();
    }
  }

  /* One registration per garment: the figure and shoulder painters share
     the entry's paint function. */
  function garment(id, label, shape, figure, shoulders) {
    shapes.register('garment', id, {
      label:label, shape:shape,
      paint:function (ctx, part) {
        if (part.layer === 'figure') figure(ctx, part.body, part.cloth, part.quality);
        else if (part.layer === 'shoulders') shoulders(ctx, part.face, part.spec, part.quality);
      }
    });
  }
  garment('dalmatica', function () { return FB.T('Dalmatica'); },
    {length:'floor', cuffs:1}, dalmaticaFigure, dalmaticaBust);
  garment('chlamys', function () { return FB.T('Chlamys'); },
    {length:'floor', cuffs:1}, chlamysFigure, chlamysBust);
  garment('loros', function () { return FB.T('Loros'); },
    {length:'floor', cuffs:1, folds:0}, lorosFigure, lorosBust);
  garment('qaba', function () { return FB.T('Qaba'); },
    {length:'knee'}, qabaFigure, qabaBust);
  garment('caftan', function () { return FB.T('Steppe caftan'); },
    {length:'knee'}, caftanFigure, caftanBust);
  garment('durraa', function () { return FB.T('Durra’a'); },
    {length:'floor'}, durraaFigure, durraaBust);
  garment('apronDress', function () { return FB.T('Apron dress'); },
    {length:'floor'}, apronFigure, apronBust);
  garment('shamma', function () { return FB.T('Shamma'); },
    {length:'floor'}, shammaFigure, shammaBust);

  /* ---------- headwear ----------
     Offsets are in head units (u) from the face scaffold, the way the
     built-in headwear sits on the skull at every framing; K carries the
     identity's fit, volume, drape and trim. */
  function dome(ctx, f, yBot, lift) {
    var u = f.u;
    lift *= u;
    ctx.beginPath();
    ctx.moveTo(f.left - 2 * u, yBot);
    ctx.bezierCurveTo(f.left - 2 * u, f.top + 12 * u, f.crownX - 18 * u, f.top - lift, f.crownX, f.top - lift);
    ctx.bezierCurveTo(f.crownX + 18 * u, f.top - lift, f.right + 2 * u, f.top + 12 * u, f.right + 2 * u, yBot);
    ctx.quadraticCurveTo(f.cx, yBot - 6 * u, f.left - 2 * u, yBot);
    ctx.closePath();
  }

  /* Qalansuwa: a tall cap with a turban wound about its foot; wrapped
     shows a broad wrap below a short crown, tall a slender wrap below a
     tall crown. The cap takes a deep shade of the wearer's cloth. */
  function qalansuwaFront(ctx, f, spec, q) {
    var K = kit.headwearKnobs(f, spec), u = K.u, tall = spec.headwearVariant === 'tall';
    var cap = kit.rgbMix(kit.shade(spec.cloth.raw, -.35), [44,38,36], .5);
    var wrap = [230,222,204], lift = Math.min(K.lift, 1.2);
    var base = f.hairY + 8 * u + K.drop;
    var peak = f.top - (tall ? 24 : 14) * u * lift, half = (tall ? 9 : 14) * u;
    var wrapTop = tall ? f.top + 6 * u : f.top - 2 * u * lift;
    ctx.beginPath();
    ctx.moveTo(f.left + 3 * u, base - 4 * u);
    ctx.bezierCurveTo(f.left + 4 * u, f.top - 2 * u, f.crownX - half, peak + 2 * u, f.crownX, peak);
    ctx.bezierCurveTo(f.crownX + half, peak + 2 * u, f.right - 4 * u, f.top - 2 * u, f.right - 3 * u, base - 4 * u);
    ctx.closePath();
    kit.fillStrokeA(ctx, cap, kit.shade(cap, -.4), 1.6 * u, .9, q);
    if (q && q.fine) {
      kit.ink(ctx, 1 * u, kit.shade(cap, .2), .4, q);
      ctx.beginPath();
      ctx.moveTo(f.crownX - 1 * u, peak + 3 * u);
      ctx.quadraticCurveTo(f.crownX + 3 * u, (peak + wrapTop) * .5, f.crownX + 1 * u, wrapTop + 2 * u);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(f.left - 3 * u, base);
    ctx.bezierCurveTo(f.left - 4 * u, wrapTop + 6 * u, f.cx - 16 * u, wrapTop, f.cx, wrapTop);
    ctx.bezierCurveTo(f.cx + 16 * u, wrapTop, f.right + 4 * u, wrapTop + 6 * u, f.right + 3 * u, base);
    ctx.quadraticCurveTo(f.cx, base - 6 * u, f.left - 3 * u, base);
    ctx.closePath();
    kit.fillStrokeA(ctx, wrap, kit.shade(wrap, -.24), 1.7 * u, .9, q);
    if (!tall) kit.band(ctx, f, wrapTop + 7 * u, 7, kit.shade(wrap, -.08), undefined, q);
    kit.band(ctx, f, (wrapTop + base) * .5, 7, wrap, undefined, q);
    kit.band(ctx, f, f.hairY + 1 * u + K.drop, 8, kit.shade(wrap, -.04), undefined, q);
    kit.ink(ctx, 1.2 * u, kit.shade(wrap, .22), .65, q);
    ctx.beginPath();
    ctx.moveTo(f.cx - 6 * u, wrapTop + 2 * u);
    ctx.quadraticCurveTo(f.cx + 5 * u, (wrapTop + base) * .5, f.cx + 1 * u, base - 1 * u);
    ctx.stroke();
    if (K.studs > 1) gem(ctx, f.cx + 1 * u, f.hairY + 3 * u + K.drop, 2.4 * u, STONES[1], q);
  }

  /* Pointed cap: a tall felt cap ending in a point that leans with the
     light; brimmed turns up a brim in the wardrobe's fur, flapped lets
     down ear flaps beside the face. */
  function pointedCapFront(ctx, f, spec, q) {
    var K = kit.headwearKnobs(f, spec), u = K.u, flapped = spec.headwearVariant === 'flapped';
    var felt = kit.rgbMix(spec.cloth.raw, [198,180,142], .55), fur = spec.cloth.furRaw;
    var lift = Math.min(K.lift, 1.25), y = f.hairY + 2 * u + K.drop;
    var peak = f.top - 20 * u * lift, lean = spec.lightSide * 3 * u, s, x;
    if (flapped) {
      for (s = -1; s <= 1; s += 2) {
        x = s < 0 ? f.left + 1 * u : f.right - 1 * u;
        ctx.beginPath();
        ctx.moveTo(x - 4.5 * u, y);
        ctx.lineTo(x - 4 * u, f.eyeY + 9 * u);
        ctx.quadraticCurveTo(x, f.eyeY + 15 * u, x + 4 * u, f.eyeY + 9 * u);
        ctx.lineTo(x + 4.5 * u, y);
        ctx.closePath();
        kit.fillStrokeA(ctx, kit.shade(felt, -.06), kit.shade(felt, -.34), 1.4 * u, .9, q);
      }
    }
    ctx.beginPath();
    ctx.moveTo(f.left - 1 * u, y + 2 * u);
    ctx.bezierCurveTo(f.left + 1 * u, f.top + 4 * u, f.crownX - 8 * u, peak + 12 * u, f.crownX + lean, peak);
    ctx.bezierCurveTo(f.crownX + 8 * u, peak + 12 * u, f.right - 1 * u, f.top + 4 * u, f.right + 1 * u, y + 2 * u);
    ctx.quadraticCurveTo(f.cx, y - 5 * u, f.left - 1 * u, y + 2 * u);
    ctx.closePath();
    kit.fillStrokeA(ctx, felt, kit.shade(felt, -.32), 1.6 * u, .9, q);
    if (q && q.fine) {
      kit.ink(ctx, 1 * u, kit.shade(felt, -.22), .5, q);
      ctx.beginPath();
      ctx.moveTo(f.crownX + lean, peak + 2 * u);
      ctx.quadraticCurveTo(f.crownX - 2 * u, f.top + 4 * u, f.crownX - 4 * u, y - 2 * u);
      ctx.stroke();
    }
    kit.band(ctx, f, y - 3 * u, 7, flapped ? kit.shade(felt, -.12) : fur, undefined, q);
    if (!flapped) {
      kit.ink(ctx, 1.2 * u, kit.shade(fur, -.4), .7, q);
      ctx.beginPath(); ctx.moveTo(f.cx, y - 6 * u); ctx.lineTo(f.cx + 1 * u, y + 2 * u); ctx.stroke();
    }
    if (K.studs > 1) gem(ctx, f.cx - 4 * u, y - 1 * u, 1.9 * u, GILT, q);
  }

  /* Temple rings: a cloth band at the hairline with metal rings hanging at
     each temple; beaded studs the band and hangs three rings a side. */
  function templeRingsFront(ctx, f, spec, q) {
    var K = kit.headwearKnobs(f, spec), u = K.u, beaded = spec.headwearVariant === 'beaded';
    var y = f.hairY + 1 * u + K.drop, cloth = kit.rgbMix(spec.cloth.trimRaw, [150,52,44], .5);
    var metal = K.studs > 1 ? GILT : SILVER, count = beaded ? 3 : 2, i, s, x, t;
    kit.band(ctx, f, y, 4.5, cloth, undefined, q);
    if (beaded) {
      for (i = 0; i < 9; i++) {
        t = (i + .5) / 9;
        x = f.left - 3 * u + (f.right - f.left + 6 * u) * t;
        kit.fillEllipse(ctx, x, y + 2 * u - 12 * u * t * (1 - t), 1.3 * u, 1.3 * u, metal);
      }
    }
    for (s = -1; s <= 1; s += 2) {
      x = s < 0 ? f.left + 1.5 * u : f.right - 1.5 * u;
      kit.ink(ctx, 1 * u, kit.shade(metal, -.35), .9, q);
      ctx.beginPath(); ctx.moveTo(x, y + 3 * u); ctx.lineTo(x, y + 5.5 * u); ctx.stroke();
      for (i = 0; i < count; i++) {
        kit.ink(ctx, 1.9 * u, kit.shade(metal, -.4), .9, q);
        ctx.beginPath(); ctx.arc(x, y + 9 * u + i * 7.5 * u, 3.6 * u, 0, TAU); ctx.stroke();
        kit.ink(ctx, 1.1 * u, metal, 1, q);
        ctx.beginPath(); ctx.arc(x, y + 9 * u + i * 7.5 * u, 3.6 * u, 0, TAU); ctx.stroke();
      }
    }
  }

  /* Maphorion: a mantle veil over the head and shoulders that frames the
     face, in a deep shade of the wearer's cloth with a trim border;
     fringed hangs a fringe from the border. */
  function maphorionColors(spec) {
    return {veil:kit.shade(spec.cloth.raw, -.18), border:spec.cloth.trimRaw};
  }
  function maphorionFront(ctx, f, spec, q) {
    var K = kit.headwearKnobs(f, spec), u = K.u, c = maphorionColors(spec);
    var y = f.hairY + 1 * u + K.drop, i, t, x;
    dome(ctx, f, f.hairY + 6 * u + K.drop, 5 * K.lift);
    kit.fillStrokeA(ctx, c.veil, kit.shade(c.veil, -.32), 1.5 * u, .9, q);
    if (q && q.fine) {
      kit.ink(ctx, 1.1 * u, kit.shade(c.veil, .16), .45, q);
      ctx.beginPath();
      ctx.moveTo(f.cx - 10 * u, f.top - 2 * u);
      ctx.quadraticCurveTo(f.cx + 4 * u, f.top + 4 * u, f.right - 2 * u, y - 2 * u);
      ctx.stroke();
    }
    kit.band(ctx, f, y, 4.5, c.border, undefined, q);
    if (spec.headwearVariant === 'fringed') {
      kit.ink(ctx, 1 * u, c.border, .85, q);
      for (i = 0; i < 11; i++) {
        t = (i + .5) / 11;
        x = f.left - 2 * u + (f.right - f.left + 4 * u) * t;
        ctx.beginPath();
        ctx.moveTo(x, y + 4.5 * u - 10 * u * t * (1 - t));
        ctx.lineTo(x, y + 7.5 * u - 10 * u * t * (1 - t));
        ctx.stroke();
      }
    } else if (K.studs) {
      gem(ctx, f.cx, y + 2 * u, 1.8 * u, PEARL, q);
    }
  }
  function maphorionBack(ctx, f, spec, q) {
    var K = kit.headwearKnobs(f, spec), u = K.u, c = maphorionColors(spec);
    var hh = f.chinBottom - f.top, wide = 26 * u, bot = f.chinBottom + hh * .9 * K.fall;
    ctx.beginPath();
    ctx.moveTo(f.cx, f.top - 9 * u);
    ctx.bezierCurveTo(f.right + wide * .58, f.top + 2 * u, f.right + wide * .78, f.eyeY + hh * .22,
      f.right + wide, bot - hh * .1);
    ctx.lineTo(f.cx + wide * .8, bot);
    ctx.lineTo(f.cx - wide * .8, bot);
    ctx.lineTo(f.left - wide, bot - hh * .1);
    ctx.bezierCurveTo(f.left - wide * .78, f.eyeY + hh * .22, f.left - wide * .58, f.top + 2 * u,
      f.cx, f.top - 9 * u);
    ctx.closePath();
    kit.fillStrokeA(ctx, kit.shade(c.veil, -.06), c.border, 2 * u, .75, q);
  }

  function headwear(id, label, extra, front, back) {
    shapes.register('headwear', id, Object.assign({
      label:label,
      paint:function (ctx, part) {
        if (part.layer === 'front') front(ctx, part.face, part.spec, part.quality);
        else if (part.layer === 'back' && back) back(ctx, part.face, part.spec, part.quality);
      }
    }, extra));
  }
  headwear('qalansuwa', function () { return FB.T('Qalansuwa'); },
    {variants:['wrapped', 'tall'], coversHair:true, rise:26}, qalansuwaFront, null);
  headwear('pointedCap', function () { return FB.T('Pointed cap'); },
    {variants:['brimmed', 'flapped'], rise:25}, pointedCapFront, null);
  headwear('templeRings', function () { return FB.T('Temple rings'); },
    {variants:['band', 'beaded'], rise:6}, templeRingsFront, null);
  headwear('maphorion', function () { return FB.T('Maphorion'); },
    {variants:['bordered', 'fringed'], coversHair:true, rise:9}, maphorionFront, maphorionBack);
})();
