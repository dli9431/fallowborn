/* Fallowborn: registered hair styles and beard cuts. Loaded after
   js/portrait.js. Each style registers through
   FB.portraitShapes.register('hair' or 'beard', id, entry) with its painter
   and a label function returning routed display text; registration makes
   it an appearance and barber choice.

   These are the period styles the built-in painter lacks: a short combed
   fringe and a rounded bob, shaved heads with and without a forelock,
   steppe braids, long hair tied back, curled side locks, loose parted
   hair, a low bun that sits flat under a veil, a single plait, many thin
   braids and braids coiled over the ears; a long drooping moustache, a
   moustache with a chin tuft, and braided, long pointed, curled and long
   flowing beards. Every layer is drawn in head units from the face
   landmarks the painter passes in, so a style fits any head at figure,
   bust and icon size. The painter skips the hair layers under headwear
   that covers the hair and paints any other headwear over them. Strand,
   braid and curl detail is drawn only where the render has room for it
   (quality.fine, quality.rich); an icon keeps the silhouette and the
   strongest marks. Generated grooming never picks these styles by itself:
   looks data, saved appearance choices and the barber name them. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var shapes = FB.portraitShapes;
  if (!shapes) return;
  var K = shapes.kit;
  var TAU = Math.PI * 2;
  /* A braid tied without cloth (a beard braid) takes a bronze bead. */
  var BEAD = [176, 136, 70];
  var TIE = [120, 96, 60];

  /* ---------- geometry ---------- */
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(value, low, high) {
    return value < low ? low : (value > high ? high : value);
  }
  function headHeight(f) { return f.chinBottom - f.top; }
  function halfWidth(f, s) { return s < 0 ? f.halfL : f.halfR; }
  /* One side for a one-sided style, fixed per identity. */
  function sideOf(spec, salt) {
    return K.saltedByte(spec.identity, salt, 0) & 1 ? 1 : -1;
  }
  function tieColor(spec) {
    return spec.cloth && spec.cloth.raw ? spec.cloth.raw : TIE;
  }
  /* The lowest a hanging mass may reach inside the card. */
  function lowest(f, q, y, margin) {
    return q.bottom ? Math.min(y, q.bottom - margin * f.u) : y;
  }
  function qPoint(a, c, b, t) {
    var mt = 1 - t;
    return mt * mt * a + 2 * mt * t * c + t * t * b;
  }
  /* The face silhouette edge at a height, by the painter's own rule: the
     cheek bulges between eye and jaw, then the jaw runs in to the chin. */
  function faceEdgeAt(f, y, s) {
    var wide = s < 0 ? f.left : f.right;
    var jaw = s < 0 ? f.jawL : f.jawR;
    if (y <= f.eyeY) return wide;
    if (y <= f.jawY) {
      var t = clamp((y - f.eyeY) / Math.max(1, f.jawY - f.eyeY), 0, 1);
      var bulge = ((s < 0 ? f.left - f.cheekL : f.cheekR - f.right) + 3 * f.u) * .4;
      return mix(wide, jaw, t) + s * Math.sin(t * Math.PI) * bulge;
    }
    return mix(jaw, f.chinX + s * f.chinSpan,
      clamp((y - f.jawY) / Math.max(1, f.chinBottom - f.jawY), 0, 1));
  }
  /* An edge drawn through sampled points, smoothed between them. */
  function edgeThrough(ctx, ps, start) {
    var i, n = ps.length;
    if (start) ctx.moveTo(ps[0][0], ps[0][1]);
    else ctx.lineTo(ps[0][0], ps[0][1]);
    for (i = 1; i < n - 1; i++) {
      ctx.quadraticCurveTo(ps[i][0], ps[i][1],
        (ps[i][0] + ps[i + 1][0]) * .5, (ps[i][1] + ps[i + 1][1]) * .5);
    }
    ctx.lineTo(ps[n - 1][0], ps[n - 1][1]);
  }
  /* A Catmull-Rom curve through control points, sampled n times. */
  function spline(ps, n) {
    var out = [], last = ps.length - 1, i, k, t, t2, t3, a, b, c, d, g;
    for (i = 0; i < n; i++) {
      g = i / (n - 1) * last;
      k = Math.min(last - 1, Math.floor(g));
      t = g - k; t2 = t * t; t3 = t2 * t;
      a = ps[Math.max(0, k - 1)]; b = ps[k]; c = ps[k + 1]; d = ps[Math.min(last, k + 2)];
      out.push([
        .5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 +
          (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3),
        .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 +
          (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)
      ]);
    }
    return out;
  }
  /* Both edges of a band of varying half width around a centerline,
     offset along the normal so the band keeps its width at any heading.
     For a band running down the card, left is the screen left. */
  function bandEdges(pts, half) {
    var left = [], right = [], n = pts.length, i, a, b, dx, dy, len, nx, ny;
    for (i = 0; i < n; i++) {
      a = pts[Math.max(0, i - 1)]; b = pts[Math.min(n - 1, i + 1)];
      dx = b[0] - a[0]; dy = b[1] - a[1];
      len = Math.sqrt(dx * dx + dy * dy) || 1;
      nx = -dy / len; ny = dx / len;
      left.push([pts[i][0] + nx * half[i], pts[i][1] + ny * half[i]]);
      right.push([pts[i][0] - nx * half[i], pts[i][1] - ny * half[i]]);
    }
    return { left:left, right:right };
  }
  function bandPath(ctx, pts, half) {
    var edges = bandEdges(pts, half);
    ctx.beginPath();
    edgeThrough(ctx, edges.left, true);
    edgeThrough(ctx, edges.right.slice().reverse(), false);
    ctx.closePath();
    return edges;
  }
  function runLengths(pts) {
    var acc = [0], i, dx, dy;
    for (i = 1; i < pts.length; i++) {
      dx = pts[i][0] - pts[i - 1][0]; dy = pts[i][1] - pts[i - 1][1];
      acc.push(acc[i - 1] + Math.sqrt(dx * dx + dy * dy));
    }
    return acc;
  }
  /* Point, heading and half width at a distance along a band. */
  function along(pts, acc, half, distance) {
    var n = pts.length, j = 0;
    distance = clamp(distance, 0, acc[n - 1]);
    while (j < n - 2 && acc[j + 1] < distance) j++;
    var t = (distance - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j]);
    return {
      x:mix(pts[j][0], pts[j + 1][0], t), y:mix(pts[j][1], pts[j + 1][1], t),
      angle:Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]),
      half:mix(half[j], half[j + 1], t)
    };
  }
  /* A stroke that fades along its own length (the painter's own rule). */
  function fade(ctx, w, color, x0, y0, x1, y1, a0, a1, aMid, q) {
    K.ink(ctx, w, color, 1, q);
    var boost = q && q.bold > 1 ? 1 + (q.bold - 1) * .3 : 1;
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, K.css(color, Math.min(1, a0 * boost)));
    if (aMid !== undefined) g.addColorStop(.55, K.css(color, Math.min(1, aMid * boost)));
    g.addColorStop(1, K.css(color, Math.min(1, a1 * boost)));
    ctx.strokeStyle = g;
  }
  /* Soft blobs stamped along a cubic with radius and alpha both ramped. */
  function softRun(ctx, ps, r0, r1, a0, a1, color, steps) {
    var i, t, mt, x, y, r;
    for (i = 0; i <= steps; i++) {
      t = i / steps; mt = 1 - t;
      x = mt * mt * mt * ps[0][0] + 3 * mt * mt * t * ps[1][0] + 3 * mt * t * t * ps[2][0] +
        t * t * t * ps[3][0];
      y = mt * mt * mt * ps[0][1] + 3 * mt * mt * t * ps[1][1] + 3 * mt * t * t * ps[2][1] +
        t * t * t * ps[3][1];
      r = mix(r0, r1, t);
      K.softEllipse(ctx, x, y, r, r * 1.1, color, mix(a0, a1, t));
    }
  }

  /* ---------- hair building blocks ---------- */

  /* The upper arc of a hair cap from the left temple over the crown to the
     right temple; lift raises the crown and out widens the sides. */
  function capArc(ctx, f, temple, lift, out) {
    var u = f.u;
    ctx.moveTo(f.left - (out - 2) * u, temple);
    ctx.bezierCurveTo(f.left - out * u, f.top + 18 * u,
      f.crownX - f.halfL * .55, f.top - lift * u, f.crownX, f.top - lift * u);
    ctx.bezierCurveTo(f.crownX + f.halfR * .55, f.top - lift * u,
      f.right + out * u, f.top + 18 * u, f.right + (out - 2) * u, temple);
  }
  /* A straight cut across the brow, kept clear of the eyebrows. */
  function fringeLine(f) {
    return Math.min(f.hairY + 5 * f.u, f.eyeY - 8 * f.u);
  }
  function capFringe(ctx, f) {
    var u = f.u, fr = fringeLine(f), temple = f.eyeY - 7 * u;
    ctx.beginPath();
    capArc(ctx, f, temple, 3.5, 2.5);
    ctx.quadraticCurveTo(f.right - 1.5 * u, fr - 2 * u, f.right - 6 * u, fr);
    ctx.quadraticCurveTo(f.cx, fr + 2.5 * u, f.left + 6 * u, fr);
    ctx.quadraticCurveTo(f.left + 1.5 * u, fr - 2 * u, f.left - .5 * u, temple);
    ctx.closePath();
  }
  /* Hair combed straight back from a high, even hairline. */
  function capTight(ctx, f) {
    var u = f.u, temple = f.eyeY - 8 * u;
    ctx.beginPath();
    capArc(ctx, f, temple, 4, 2.5);
    ctx.quadraticCurveTo(f.right - 2 * u, f.hairY + 1 * u, f.cx + 9 * u, f.hairY - 3 * u);
    ctx.quadraticCurveTo(f.cx, f.hairY - 5 * u, f.cx - 9 * u, f.hairY - 3 * u);
    ctx.quadraticCurveTo(f.left + 2 * u, f.hairY + 1 * u, f.left - .5 * u, temple);
    ctx.closePath();
  }
  /* A center part: the hair falls from the part to the temples and down to
     low head units below the eye line at the sides; out carries it out
     over the ears. */
  function capParted(ctx, f, low, out) {
    var u = f.u, y = f.eyeY + low * u, corner = f.eyeY - 8 * u, o = (out - 2) * u;
    ctx.beginPath();
    capArc(ctx, f, y, 5, out);
    ctx.quadraticCurveTo(f.right + o * .3 - 1 * u, mix(y, corner, .5), f.right - 3.5 * u, corner);
    ctx.quadraticCurveTo(f.cx + f.halfR * .55, f.hairY + 4 * u, f.cx + 2 * u, f.hairY + .5 * u);
    ctx.quadraticCurveTo(f.cx, f.hairY + 2 * u, f.cx - 2 * u, f.hairY + .5 * u);
    ctx.quadraticCurveTo(f.cx - f.halfL * .55, f.hairY + 4 * u, f.left + 3.5 * u, corner);
    ctx.quadraticCurveTo(f.left - o * .3 + 1 * u, mix(y, corner, .5), f.left - o, y);
    ctx.closePath();
  }
  /* Hair sits on the head, so it shades the forehead under its edge. */
  function hairShadow(ctx, f, spec, q, edge) {
    var u = f.u, fw = f.right - f.left;
    ctx.save();
    K.headPath(ctx, f);
    ctx.clip();
    K.softEllipse(ctx, f.cx - spec.lightSide * fw * .06, edge + 2.5 * u, fw * .6,
      (q.icon ? 4 : 6.5) * u, spec.skin.deep, q.icon ? .22 : .34);
    K.softEllipse(ctx, f.cx - spec.lightSide * fw * .3, edge + 5 * u, fw * .3, 9 * u,
      spec.skin.shadow, .18);
    ctx.restore();
  }
  /* Large renders: a sheen band across the crown toward the key and strands
     from the crown to the hair's edge, inside the style's own cap. */
  function hairSheen(ctx, f, spec, q, cap, edge, rng) {
    var u = f.u, lx = spec.lightSide, half = lx > 0 ? f.halfR : f.halfL;
    var top = f.top - 5 * u, i, t, lit, x0, y0, x1, y1;
    ctx.save();
    cap(ctx, f);
    ctx.clip();
    K.softEllipse(ctx, f.cx + lx * half * .32, mix(top, edge, .36), half * .62,
      Math.max(1, (edge - top) * .17), K.hairLit(spec, .5), .22, lx * .28);
    for (i = 0; i < 40; i++) {
      t = rng();
      lit = i % 3 === 0;
      x1 = mix(f.left - 2 * u, f.right + 2 * u, t);
      if (lit && (x1 - f.cx) * lx < -half * .2) continue;
      x0 = f.crownX + (t - .5) * half * .5;
      y0 = top + (2 + rng() * 4) * u;
      y1 = mix(edge, f.eyeY - 6 * u, Math.pow(Math.abs(t * 2 - 1), 2)) + (rng() - .5) * 3 * u;
      K.ink(ctx, (lit ? .7 : .6) * u, lit ? K.hairLit(spec, .48) : spec.hair.deep,
        lit ? .24 : .32, q);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(mix(x0, x1, .55) + (x1 - f.cx) * .18, mix(y0, y1, .32), x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* Strands that fall from a center part out to the sides. */
  function partedStrands(ctx, f, spec, q, low, rng) {
    var u = f.u, y = f.eyeY + low * u, count = q.fine ? 7 : 3, s, i, t, hw;
    for (s = -1; s <= 1; s += 2) {
      hw = halfWidth(f, s);
      for (i = 0; i < count; i++) {
        t = (i + .5) / count;
        K.ink(ctx, (q.fine ? .85 : 1.1) * u,
          s === spec.lightSide && !(i & 1) ? K.hairLit(spec, .34) : spec.hair.deep, .45, q);
        ctx.beginPath();
        ctx.moveTo(f.cx + s * 1.2 * u, mix(f.top - 3 * u, f.hairY, t * .85));
        ctx.quadraticCurveTo(f.cx + s * hw * (.65 + (rng() - .5) * .1), mix(f.top, f.hairY, t),
          f.cx + s * (hw + 1.5 * u), mix(f.hairY + 2 * u, y, t));
        ctx.stroke();
      }
    }
  }
  /* The part itself: a strip of scalp with the hair pressed off it. */
  function partLine(ctx, f, spec, q) {
    var u = f.u, s;
    K.ink(ctx, .9 * u, K.shade(spec.skin.base, -.02), .7, q);
    ctx.beginPath();
    ctx.moveTo(f.cx, f.top - 3 * u);
    ctx.quadraticCurveTo(f.cx + .4 * u, mix(f.top, f.hairY, .5), f.cx, f.hairY + 1 * u);
    ctx.stroke();
    if (!q.fine) return;
    K.ink(ctx, 1 * u, spec.hair.deep, .5, q);
    for (s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.moveTo(f.cx + s * 1.3 * u, f.top - 2.5 * u);
      ctx.quadraticCurveTo(f.cx + s * 1.5 * u, mix(f.top, f.hairY, .5), f.cx + s * 1.8 * u,
        f.hairY + .5 * u);
      ctx.stroke();
    }
  }
  /* Paints a cap: fill, a dark underside at its edge and one broad sheen.
     It leaves the cap clipped for the style's strands; the caller
     restores. */
  function paintCap(ctx, f, spec, q, cap, edge) {
    var u = f.u;
    cap(ctx, f);
    K.fillStrokeA(ctx, spec.hair.base, spec.hair.deep, 1.7 * u, .9, q);
    ctx.save();
    cap(ctx, f);
    ctx.clip();
    K.ink(ctx, 2.4 * u, spec.hair.deep, .28, q);
    ctx.beginPath();
    ctx.moveTo(f.left + 2 * u, edge);
    ctx.quadraticCurveTo(f.cx, edge + 4 * u, f.right - 2 * u, edge);
    ctx.stroke();
    K.softEllipse(ctx, f.cx + spec.lightSide * 9 * u, f.top + 7 * u,
      (f.right - f.left) * .38, 5.5 * u, spec.hair.light, .32);
  }
  /* The region above the hairline, where a shaved scalp shows its growth. */
  function scalpPath(ctx, f) {
    var u = f.u;
    ctx.beginPath();
    ctx.moveTo(f.left - 6 * u, f.eyeY + 3 * u);
    ctx.lineTo(f.left + 1.5 * u, f.eyeY + 3 * u);
    ctx.quadraticCurveTo(f.left + 2.5 * u, f.hairY + 5 * u, f.cx - f.halfL * .5, f.hairY + 1 * u);
    ctx.quadraticCurveTo(f.cx, f.hairY - 1.5 * u, f.cx + f.halfR * .5, f.hairY + 1 * u);
    ctx.quadraticCurveTo(f.right - 2.5 * u, f.hairY + 5 * u, f.right - 1.5 * u, f.eyeY + 3 * u);
    ctx.lineTo(f.right + 6 * u, f.eyeY + 3 * u);
    ctx.lineTo(f.right + 6 * u, f.top - 12 * u);
    ctx.lineTo(f.left - 6 * u, f.top - 12 * u);
    ctx.closePath();
  }
  function scalp(ctx, f, spec, q, alpha, rng) {
    var u = f.u, fw = f.right - f.left, i, x, y;
    var skinLit = spec.skin.lit || spec.skin.base;
    ctx.save();
    K.headPath(ctx, f);
    ctx.clip();
    scalpPath(ctx, f);
    ctx.clip();
    ctx.fillStyle = K.css(spec.hair.deep, q.icon ? Math.min(1, alpha * 1.3) : alpha);
    ctx.fillRect(f.left - 8 * u, f.top - 14 * u, fw + 16 * u, f.eyeY - f.top + 20 * u);
    /* growth is densest at the temples; the dome catches the light */
    K.softEllipse(ctx, f.left + 2 * u, f.eyeY - 7 * u, 6 * u, 11 * u, spec.hair.deep, alpha * .7);
    K.softEllipse(ctx, f.right - 2 * u, f.eyeY - 7 * u, 6 * u, 11 * u, spec.hair.deep, alpha * .7);
    K.softEllipse(ctx, f.cx + spec.lightSide * f.halfR * .35, f.top + 9 * u,
      f.halfR * .5, 6 * u, skinLit, .3);
    if (q.fine) {
      K.ink(ctx, .55 * u, spec.hair.deep, .3, q);
      for (i = 0; i < (q.rich ? 90 : 46); i++) {
        x = mix(f.left, f.right, rng());
        y = mix(f.top, f.eyeY, rng());
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - .5) * .8 * u, y + .9 * u);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  /* One ringlet: a round curl with its shadowed underside and a lit turn. */
  function ringlet(ctx, x, y, r, spec, q, lit, u) {
    K.fillEllipse(ctx, x, y, r * 1.1, r, lit ? K.hairLit(spec, .16) : spec.hair.base);
    K.ink(ctx, .9 * u, spec.hair.deep, .6, q);
    ctx.beginPath();
    ctx.arc(x, y, r * .62, .2, TAU * .8);
    ctx.stroke();
    if (q.fine) {
      K.ink(ctx, .7 * u, spec.hair.light, .55, q);
      ctx.beginPath();
      ctx.arc(x - r * .2, y - r * .25, r * .38, Math.PI * .9, Math.PI * 1.9);
      ctx.stroke();
    }
  }
  /* A three-strand braid along a curve through ctrl: alternating lit and
     shaded crossings, an outline, a tie near the tip and a loose tassel. */
  function rope(ctx, f, spec, q, ctrl, wide, tie) {
    var u = f.u, pts = spline(ctrl, 26), n = pts.length, acc = runLengths(pts);
    var len = acc[n - 1], half = [], i, t, at, alt, h;
    if (len < 3 * u) return;
    var steps = Math.max(3, Math.round(len / (wide * 1.75)));
    for (i = 0; i < n; i++) {
      t = i / (n - 1);
      half.push(wide * (.82 + Math.sin(t * Math.PI) * .2) * (1 - t * .36));
    }
    bandPath(ctx, pts, half);
    ctx.fillStyle = K.css(spec.hair.base);
    ctx.fill();
    ctx.save();
    ctx.clip();
    K.ink(ctx, wide * .9, spec.hair.deep, .3, q);
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      if (i) ctx.lineTo(pts[i][0] - spec.lightSide * half[i] * .6, pts[i][1]);
      else ctx.moveTo(pts[i][0] - spec.lightSide * half[i] * .6, pts[i][1]);
    }
    ctx.stroke();
    for (i = 0; i < steps; i++) {
      at = along(pts, acc, half, (i + .5) / steps * len);
      alt = i & 1 ? 1 : -1;
      h = at.half;
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(at.angle - Math.PI / 2);
      K.fillEllipse(ctx, 0, 0, h * 1.5, h * .85,
        alt > 0 ? K.hairLit(spec, .2) : K.rgbMix(spec.hair.base, spec.hair.deep, .55), .6, alt * .5);
      if (q.fine) {
        K.ink(ctx, .8 * u, spec.hair.deep, .6, q);
        ctx.beginPath();
        ctx.moveTo(-h * 1.8, h * .8 - alt * h * .45);
        ctx.quadraticCurveTo(0, h, h * 1.8, h * .8 + alt * h * .45);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    bandPath(ctx, pts, half);
    K.ink(ctx, 1.1 * u, spec.hair.deep, .85, q);
    ctx.stroke();
    /* the loose end below the tie */
    var tip = along(pts, acc, half, len), th = Math.max(half[n - 1], .8 * u);
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(tip.angle - Math.PI / 2);
    for (i = -1; i <= 1; i++) {
      var drop = 1 - Math.abs(i) * .42;
      K.ink(ctx, (1.2 - Math.abs(i) * .25) * u, spec.hair.base, .95, q);
      ctx.beginPath();
      ctx.moveTo(i * th * .38, -th * .3);
      ctx.quadraticCurveTo(i * th * .8, th * .6 * drop, i * th * 1.15, th * 1.5 * drop);
      ctx.stroke();
    }
    ctx.restore();
    var knot = along(pts, acc, half, len - Math.max(th * 1.6, 2.5 * u));
    ctx.save();
    ctx.translate(knot.x, knot.y);
    ctx.rotate(knot.angle - Math.PI / 2);
    K.ink(ctx, 2.6 * u, tie, 1, q);
    ctx.beginPath();
    ctx.moveTo(-knot.half * 1.25, 0);
    ctx.lineTo(knot.half * 1.25, 0);
    ctx.stroke();
    ctx.restore();
  }
  /* A tapering lock along a curve: one mass with a crease on its shadow
     side and a lit crest toward the key. */
  function lock(ctx, f, spec, q, ctrl, w0, w1, n) {
    var u = f.u, pts = spline(ctrl, n || 14), half = [], i, t;
    for (i = 0; i < pts.length; i++) {
      t = i / (pts.length - 1);
      half.push(mix(w0, w1, Math.pow(t, .8)) * (1 + Math.sin(t * Math.PI) * .12));
    }
    bandPath(ctx, pts, half);
    K.fillStrokeA(ctx, K.hairLit(spec, .06), spec.hair.deep, 1.2 * u, .85, q);
    if (!q.fine) return;
    var inner = bandEdges(pts, half.map(function (h) { return h * .45; }));
    var litEdge = spec.lightSide > 0 ? inner.right : inner.left;
    var darkEdge = spec.lightSide > 0 ? inner.left : inner.right;
    ctx.save();
    bandPath(ctx, pts, half);
    ctx.clip();
    K.ink(ctx, .9 * u, K.hairLit(spec, .34), .5, q);
    ctx.beginPath();
    edgeThrough(ctx, litEdge, true);
    ctx.stroke();
    K.ink(ctx, .9 * u, spec.hair.deep, .45, q);
    ctx.beginPath();
    edgeThrough(ctx, darkEdge, true);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- hair styles ---------- */

  /* Short hair combed forward from the crown to a straight fringe, the
     ears left clear. */
  var shortFringe = {
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, fringeLine(f) + 1.5 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, fr = fringeLine(f), rng = K.stream(spec.identity, 'style-fringe');
      var count = q.fine ? 13 : 6, i, t, x, y, x0, x1, y1;
      paintCap(ctx, f, spec, q, capFringe, fr - 1.5 * u);
      for (i = 0; i < count; i++) {
        t = (i + .5) / count;
        x1 = mix(f.left + 4 * u, f.right - 4 * u, t);
        x0 = f.crownX + (x1 - f.cx) * .3;
        y1 = fr + 2 * u * (1 - Math.pow(t * 2 - 1, 2)) - 1 * u;
        K.ink(ctx, (q.fine ? .8 : 1.1) * u, i & 1 ? spec.hair.deep : spec.hair.light,
          q.fine ? .45 : .35, q);
        ctx.beginPath();
        ctx.moveTo(x0, f.top - 1 * u);
        ctx.quadraticCurveTo(mix(x0, x1, .65) + (rng() - .5) * 2 * u, mix(f.top, y1, .5), x1, y1);
        ctx.stroke();
      }
      ctx.restore();
      if (!q.fine) return;
      /* the cut edge: short combed points along the fringe */
      K.ink(ctx, .8 * u, spec.hair.deep, .6, q);
      for (i = 0; i < 11; i++) {
        t = (i + .5) / 11;
        x = qPoint(f.right - 6 * u, f.cx, f.left + 6 * u, t);
        y = qPoint(fr, fr + 2.5 * u, fr, t);
        ctx.beginPath();
        ctx.moveTo(x, y - 3 * u);
        ctx.lineTo(x + (rng() - .5) * 1.2 * u, y + .8 * u);
        ctx.stroke();
      }
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capFringe, fringeLine(f),
        K.stream(spec.identity, 'style-fringe-sheen'));
    }
  };

  /* A shaved scalp with one long lock left at the crown, falling over one
     side of the head past the ear. */
  var forelock = {
    front:function (ctx, f, spec, q) {
      var u = f.u, s = sideOf(spec, 'style-forelock-side'), hw = halfWidth(f, s);
      var mid = mix(f.eyeY, f.jawY, .55);
      scalp(ctx, f, spec, q, .22, K.stream(spec.identity, 'style-forelock'));
      lock(ctx, f, spec, q, [
        [f.crownX - s * 1.5 * u, f.top - 1.5 * u],
        [f.cx + s * hw * .3, f.top + .5 * u],
        [f.cx + s * hw * .72, mix(f.top, f.hairY, .55)],
        [f.cx + s * (hw + .5 * u), f.hairY + 3 * u],
        [faceEdgeAt(f, f.eyeY + 3 * u, s) + s * 2.5 * u, f.eyeY + 3 * u],
        [faceEdgeAt(f, mid, s) + s * 3 * u, mid],
        [faceEdgeAt(f, f.jawY, s) + s * 2.5 * u, f.jawY + 2 * u]
      ], 3.8 * u, .7 * u, 18);
    }
  };

  /* The whole scalp shaved to a shadow of growth. */
  var shavedHead = {
    front:function (ctx, f, spec, q) {
      scalp(ctx, f, spec, q, .26, K.stream(spec.identity, 'style-shaved'));
    }
  };

  /* A shaved crown with a tuft left at the brow; the hair at the temples
     is gathered into a thin braid behind each ear. */
  var steppeBraids = {
    back:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), end = lowest(f, q, f.collarY + hH * .22, 4), s, jaw;
      for (s = -1; s <= 1; s += 2) {
        jaw = faceEdgeAt(f, f.jawY, s);
        rope(ctx, f, spec, q, [
          [faceEdgeAt(f, f.eyeY, s) - s * 1.5 * u, f.eyeY - 2 * u],
          [jaw + s * 3.5 * u, f.jawY],
          [jaw + s * 5 * u, mix(f.jawY, end, .55)],
          [jaw + s * 4.5 * u, end]
        ], 3.1 * u, tieColor(spec));
      }
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, s, e, tip = mix(f.hairY, f.eyeY, .62);
      scalp(ctx, f, spec, q, .2, K.stream(spec.identity, 'style-steppe'));
      for (s = -1; s <= 1; s += 2) {
        e = faceEdgeAt(f, f.eyeY, s);
        ctx.beginPath();
        ctx.moveTo(e + s * 1.2 * u, f.eyeY - 9 * u);
        ctx.quadraticCurveTo(e + s * 2.8 * u, f.eyeY - 1 * u, e + s * 1.5 * u, f.eyeY + 6 * u);
        ctx.quadraticCurveTo(e - s * 2.2 * u, f.eyeY + 1 * u, e - s * 1.8 * u, f.eyeY - 7 * u);
        ctx.closePath();
        K.fillStrokeA(ctx, spec.hair.base, spec.hair.deep, 1.1 * u, .8, q);
      }
      lock(ctx, f, spec, q, [
        [f.cx, f.hairY - 4 * u],
        [f.cx + spec.lightSide * 1.2 * u, mix(f.hairY, tip, .45)],
        [f.cx - spec.lightSide * .4 * u, tip]
      ], 3.2 * u, .8 * u, 10);
    }
  };

  /* A full, rounded bob with a fringe, covering the ears and ending at the
     jaw. */
  function bobBottom(f) { return f.jawY - 1 * f.u; }
  function capBob(ctx, f) {
    var u = f.u, fr = fringeLine(f), bot = bobBottom(f), midY = mix(f.eyeY, bot, .5);
    ctx.beginPath();
    capArc(ctx, f, bot, 6, 7);
    ctx.quadraticCurveTo(f.right + 3 * u, bot + 4 * u, faceEdgeAt(f, bot, 1) - .5 * u, bot + 1 * u);
    ctx.quadraticCurveTo(faceEdgeAt(f, midY, 1) - 1.5 * u, midY, f.right - 4 * u, fr + 1 * u);
    ctx.quadraticCurveTo(f.cx, fr + 3 * u, f.left + 4 * u, fr + 1 * u);
    ctx.quadraticCurveTo(faceEdgeAt(f, midY, -1) + 1.5 * u, midY,
      faceEdgeAt(f, bot, -1) + .5 * u, bot + 1 * u);
    ctx.quadraticCurveTo(f.left - 3 * u, bot + 4 * u, f.left - 5 * u, bot);
    ctx.closePath();
  }
  var roundBob = {
    back:function (ctx, f, spec, q) {
      var u = f.u, bot = bobBottom(f);
      ctx.beginPath();
      ctx.moveTo(f.left - 4 * u, f.eyeY - 6 * u);
      ctx.lineTo(f.left - 4 * u, bot + 1 * u);
      ctx.quadraticCurveTo(f.cx, bot + 9 * u, f.right + 4 * u, bot + 1 * u);
      ctx.lineTo(f.right + 4 * u, f.eyeY - 6 * u);
      ctx.closePath();
      ctx.fillStyle = K.css(K.rgbMix(spec.hair.base, spec.hair.deep, .6));
      ctx.fill();
    },
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, fringeLine(f) + 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, fr = fringeLine(f), bot = bobBottom(f), rng = K.stream(spec.identity, 'style-bob');
      var sideCount = q.fine ? 5 : 3, fringeCount = q.fine ? 9 : 4, s, i, t, x;
      paintCap(ctx, f, spec, q, capBob, fr);
      for (s = -1; s <= 1; s += 2) {
        /* the sides fall straight and roll under at the jaw */
        K.softEllipse(ctx, faceEdgeAt(f, bot, s) + s * 1 * u, bot - 1 * u, 5 * u, 3 * u,
          spec.hair.deep, .4);
        for (i = 0; i < sideCount; i++) {
          t = (i + .5) / sideCount;
          x = f.cx + s * (halfWidth(f, s) * .55 + t * 7 * u);
          K.ink(ctx, (q.fine ? .85 : 1.1) * u,
            s === spec.lightSide ? K.hairLit(spec, .3) : spec.hair.deep, .45, q);
          ctx.beginPath();
          ctx.moveTo(f.crownX + s * t * 4 * u, f.top - 3 * u);
          ctx.bezierCurveTo(x + s * 2 * u, f.top + 6 * u, x + s * 5 * u, f.eyeY,
            faceEdgeAt(f, bot, s) + s * (1 + t * 3) * u, bot);
          ctx.stroke();
        }
      }
      K.ink(ctx, (q.fine ? .8 : 1.1) * u, spec.hair.deep, .45, q);
      for (i = 0; i < fringeCount; i++) {
        t = (i + .5) / fringeCount;
        x = mix(f.left + 6 * u, f.right - 6 * u, t);
        ctx.beginPath();
        ctx.moveTo(f.crownX + (x - f.cx) * .35, f.top + 2 * u);
        ctx.quadraticCurveTo(x + (rng() - .5) * 2 * u, mix(f.top, fr, .7), x, fr + 1.5 * u);
        ctx.stroke();
      }
      ctx.restore();
      if (!q.fine) return;
      /* the rolled end catches the key light */
      s = spec.lightSide;
      K.ink(ctx, 1.1 * u, K.hairLit(spec, .34), .5, q);
      ctx.beginPath();
      ctx.moveTo(f.cx + s * (halfWidth(f, s) + 5 * u), bot - 3 * u);
      ctx.quadraticCurveTo(f.cx + s * (halfWidth(f, s) + 4 * u), bot + 2 * u,
        faceEdgeAt(f, bot, s) + s * 1 * u, bot + 1.5 * u);
      ctx.stroke();
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capBob, fringeLine(f), K.stream(spec.identity, 'style-bob-sheen'));
    }
  };

  /* Long hair combed straight back from the brow and tied low behind, the
     length falling down the back. */
  function tiedMass(ctx, f, q) {
    var u = f.u, hH = headHeight(f), bot = lowest(f, q, f.collarY + hH * .42, 3);
    var gather = f.chinBottom + hH * .1;
    ctx.beginPath();
    ctx.moveTo(f.crownX, f.top - 5 * u);
    ctx.bezierCurveTo(f.left - hH * .07, f.top + hH * .08, f.left - hH * .1, f.jawY,
      f.cx - hH * .15, gather);
    ctx.quadraticCurveTo(f.cx - hH * .09, mix(gather, bot, .6), f.cx - hH * .03, bot);
    ctx.quadraticCurveTo(f.cx, bot + 3 * u, f.cx + hH * .03, bot);
    ctx.quadraticCurveTo(f.cx + hH * .09, mix(gather, bot, .6), f.cx + hH * .15, gather);
    ctx.bezierCurveTo(f.right + hH * .1, f.jawY, f.right + hH * .07, f.top + hH * .08,
      f.crownX, f.top - 5 * u);
    ctx.closePath();
    return bot;
  }
  var longTiedBack = {
    back:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), s, k, bot;
      bot = tiedMass(ctx, f, q);
      K.fillStrokeA(ctx, K.rgbMix(spec.hair.base, spec.hair.deep, .5),
        K.shade(spec.hair.deep, -.06), 1.7 * u, .9, q);
      ctx.save();
      tiedMass(ctx, f, q);
      ctx.clip();
      for (s = -1; s <= 1; s += 2) {
        for (k = 0; k < 3; k++) {
          var x0 = f.cx + s * (halfWidth(f, s) + hH * (.01 + k * .03));
          fade(ctx, 1.5 * u, k === 1 && s === spec.lightSide ? K.hairLit(spec, .34) : spec.hair.deep,
            x0, f.top, f.cx + s * hH * .02 * (k + 1), bot, .1, .06, .5, q);
          ctx.beginPath();
          ctx.moveTo(x0, f.top + hH * .05);
          ctx.bezierCurveTo(x0 + s * hH * .04, f.eyeY, f.cx + s * hH * (.1 + k * .02), f.jawY + hH * .1,
            f.cx + s * hH * .02 * (k + 1), bot - hH * .04);
          ctx.stroke();
        }
      }
      K.softEllipse(ctx, f.cx - spec.lightSide * (f.halfR + hH * .06), f.jawY, hH * .1, hH * .3,
        spec.hair.deep, .4);
      ctx.restore();
    },
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, f.hairY - 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, count = q.fine ? 11 : 5, i, t, x;
      paintCap(ctx, f, spec, q, capTight, f.hairY - 3 * u);
      K.ink(ctx, (q.fine ? .9 : 1.1) * u, spec.hair.light, .5, q);
      for (i = 0; i < count; i++) {
        t = (i + .5) / count;
        x = mix(f.left + 3 * u, f.right - 3 * u, t);
        ctx.beginPath();
        ctx.moveTo(x, f.hairY - 1 * u);
        ctx.quadraticCurveTo(mix(x, f.crownX, .65), f.top + 4 * u,
          f.crownX + (x - f.cx) * .12, f.top - 3 * u);
        ctx.stroke();
      }
      ctx.restore();
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capTight, f.hairY - 2 * f.u,
        K.stream(spec.identity, 'style-tied-sheen'));
    }
  };

  /* Smooth parted hair over the crown, falling to the neck in bunches of
     curls at both sides. */
  function capCurled(ctx, f) { capParted(ctx, f, 1, 3); }
  var curledLocks = {
    back:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), low = lowest(f, q, f.chinBottom + hH * .1, 4);
      var r = 4.4 * u, s, row, col, y, x;
      for (s = -1; s <= 1; s += 2) {
        for (row = 0; row < 5; row++) {
          y = mix(f.eyeY - 4 * u, low, row / 4);
          for (col = 0; col < 2; col++) {
            x = faceEdgeAt(f, Math.min(y, f.jawY), s) + s * (1.5 + col * 5.5 + row * .6) * u;
            ringlet(ctx, x, y + (col ? 2.5 * u : 0), r, spec, q, (row + col) % 2 === 0, u);
          }
        }
      }
    },
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, f.hairY + 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, rng = K.stream(spec.identity, 'style-curled'), s, e;
      paintCap(ctx, f, spec, q, capCurled, f.hairY + 2 * u);
      partedStrands(ctx, f, spec, q, 1, rng);
      ctx.restore();
      partLine(ctx, f, spec, q);
      /* curls frame the temples */
      for (s = -1; s <= 1; s += 2) {
        e = faceEdgeAt(f, f.eyeY, s);
        ringlet(ctx, e + s * 1 * u, f.eyeY - 5 * u, 3.4 * u, spec, q, s === spec.lightSide, u);
        ringlet(ctx, faceEdgeAt(f, f.eyeY + 2 * u, s) + s * 1.5 * u, f.eyeY + 1.5 * u, 3.2 * u,
          spec, q, s !== spec.lightSide, u);
      }
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capCurled, f.hairY + 2 * f.u,
        K.stream(spec.identity, 'style-curled-sheen'));
    }
  };

  /* Long straight hair parted in the middle, falling behind the shoulders
     with a lock in front of each. */
  function capLoose(ctx, f) { capParted(ctx, f, 2, 3); }
  function looseBottom(f, q) {
    return lowest(f, q, f.chinBottom + headHeight(f) * .6, 3);
  }
  function looseMass(ctx, f, q) {
    var hH = headHeight(f), bot = looseBottom(f, q);
    function sidePoints(s) {
      var hw = halfWidth(f, s);
      return [
        [f.cx + s * hH * .06, f.top - hH * .07],
        [f.cx + s * (hw + hH * .05), f.top + f.upperFace * .4],
        [f.cx + s * (hw + hH * .1), f.eyeY + hH * .05],
        [f.cx + s * (hw + hH * .11), f.jawY + hH * .05],
        [f.cx + s * (hw + hH * .14), f.chinBottom + hH * .2],
        [f.cx + s * (hw + hH * .13), bot]
      ];
    }
    var hem = [
      [f.cx + hH * .13, bot + hH * .03],
      [f.cx + hH * .05, bot - hH * .02],
      [f.cx, bot + hH * .03],
      [f.cx - hH * .05, bot - hH * .02],
      [f.cx - hH * .13, bot + hH * .03]
    ];
    var lefts = sidePoints(-1).reverse();
    ctx.beginPath();
    edgeThrough(ctx, sidePoints(1), true);
    edgeThrough(ctx, hem, false);
    edgeThrough(ctx, lefts, false);
    ctx.closePath();
  }
  var partedLoose = {
    back:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), bot = looseBottom(f, q), s, k, x;
      looseMass(ctx, f, q);
      K.fillStrokeA(ctx, K.rgbMix(spec.hair.base, spec.hair.deep, .55),
        K.shade(spec.hair.deep, -.08), 1.8 * u, .9, q);
      ctx.save();
      looseMass(ctx, f, q);
      ctx.clip();
      for (s = -1; s <= 1; s += 2) {
        for (k = 0; k < 3; k++) {
          x = f.cx + s * (halfWidth(f, s) + hH * (.03 + k * .035));
          fade(ctx, 1.5 * u, spec.hair.deep, x, f.eyeY, x, bot, .06, .1, .5, q);
          ctx.beginPath();
          ctx.moveTo(x, f.top + hH * .1);
          ctx.quadraticCurveTo(x + s * hH * .02, f.jawY, x + s * hH * .01, bot - hH * .04);
          ctx.stroke();
        }
      }
      K.softEllipse(ctx, f.cx - spec.lightSide * (f.halfR + hH * .1), f.eyeY + hH * .2,
        hH * .14, hH * .38, spec.hair.deep, .45);
      ctx.restore();
    },
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, f.hairY + 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), bot = looseBottom(f, q), s;
      paintCap(ctx, f, spec, q, capLoose, f.hairY + 2 * u);
      partedStrands(ctx, f, spec, q, 2, K.stream(spec.identity, 'style-loose'));
      ctx.restore();
      partLine(ctx, f, spec, q);
      for (s = -1; s <= 1; s += 2) {
        lock(ctx, f, spec, q, [
          [faceEdgeAt(f, f.eyeY, s) - s * 1 * u, f.eyeY - 6 * u],
          [faceEdgeAt(f, f.jawY, s) + s * 2.5 * u, f.jawY],
          [f.throatX + s * (f.neckBaseW + 4 * u), Math.min(f.collarY + 2 * u, bot - 2 * u)],
          [f.throatX + s * (f.neckBaseW + 6 * u), bot - hH * .06]
        ], 3.4 * u, 1.2 * u, 16);
      }
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capLoose, f.hairY + 2 * f.u,
        K.stream(spec.identity, 'style-loose-sheen'));
    }
  };

  /* Parted hair smoothed down over the ears into a low knot at the nape:
     nothing rises above the crown, so a veil or cap sits flat on it. */
  function capLowBun(ctx, f) { capParted(ctx, f, 7, 6); }
  var lowBun = {
    back:function (ctx, f, spec, q) {
      var u = f.u, y = f.jawY + 3 * u, s, x;
      for (s = -1; s <= 1; s += 2) {
        x = faceEdgeAt(f, y, s) + s * 1 * u;
        K.fillEllipse(ctx, x, y, 6 * u, 7.5 * u, K.rgbMix(spec.hair.base, spec.hair.deep, .35));
        K.ink(ctx, 1.2 * u, spec.hair.deep, .75, q);
        ctx.beginPath();
        ctx.ellipse(x, y, 6 * u, 7.5 * u, 0, 0, TAU);
        ctx.stroke();
        if (q.fine) {
          K.ink(ctx, .9 * u, K.hairLit(spec, .22), .6, q);
          ctx.beginPath();
          ctx.ellipse(x, y, 3.8 * u, 4.8 * u, s * .4, TAU * .55, TAU * .95);
          ctx.stroke();
        }
      }
    },
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, f.hairY + 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u;
      paintCap(ctx, f, spec, q, capLowBun, f.hairY + 2 * u);
      partedStrands(ctx, f, spec, q, 7, K.stream(spec.identity, 'style-low-bun'));
      ctx.restore();
      partLine(ctx, f, spec, q);
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capLowBun, f.hairY + 2 * f.u,
        K.stream(spec.identity, 'style-low-bun-sheen'));
    }
  };

  /* Parted hair drawn back into one thick plait brought forward over a
     shoulder; the side is fixed per identity. */
  function capPlait(ctx, f) { capParted(ctx, f, -3, 3); }
  var singlePlait = {
    back:function (ctx, f, spec, q) {
      var u = f.u, s = sideOf(spec, 'style-plait-side'), y = f.eyeY + 9 * u;
      K.fillEllipse(ctx, faceEdgeAt(f, y, s) + s * 1.5 * u, y, 4.5 * u, 7 * u,
        K.rgbMix(spec.hair.base, spec.hair.deep, .4));
    },
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, f.hairY + 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), s = sideOf(spec, 'style-plait-side');
      var end = lowest(f, q, f.collarY + hH * .5, 6);
      paintCap(ctx, f, spec, q, capPlait, f.hairY + 2 * u);
      partedStrands(ctx, f, spec, q, -3, K.stream(spec.identity, 'style-plait'));
      ctx.restore();
      partLine(ctx, f, spec, q);
      rope(ctx, f, spec, q, [
        [faceEdgeAt(f, f.eyeY + 8 * u, s) + s * .5 * u, f.eyeY + 7 * u],
        [faceEdgeAt(f, f.jawY, s) + s * 4 * u, f.jawY + 3 * u],
        [f.throatX + s * (f.neckBaseW + 4 * u), Math.min(f.collarY + 3 * u, end - 4 * u)],
        [f.throatX + s * (f.neckBaseW + 2 * u), mix(f.collarY, end, .6)],
        [f.throatX + s * (f.neckBaseW - 1 * u), end]
      ], 4.6 * u, tieColor(spec));
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capPlait, f.hairY + 2 * f.u,
        K.stream(spec.identity, 'style-plait-sheen'));
    }
  };

  /* Many thin braids from a center part: plaited rows over the head, two
     braids at each side falling behind the shoulders and one in front. */
  function capMany(ctx, f) { capParted(ctx, f, -1, 3); }
  var manyBraids = {
    back:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), end = lowest(f, q, f.collarY + hH * .2, 4), s, k, jaw;
      for (s = -1; s <= 1; s += 2) {
        jaw = faceEdgeAt(f, f.jawY, s);
        for (k = 0; k < 2; k++) {
          rope(ctx, f, spec, q, [
            [faceEdgeAt(f, f.eyeY - 4 * u, s) - s * (1 - k * 2.5) * u, f.eyeY - 6 * u + k * 3 * u],
            [jaw + s * (3 + k * 4.5) * u, f.jawY + k * 2 * u],
            [jaw + s * (4 + k * 6) * u, end - k * 3 * u]
          ], 2.1 * u, tieColor(spec));
        }
      }
    },
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, f.hairY + 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, hH = headHeight(f), end = lowest(f, q, f.collarY + hH * .32, 6);
      var s, row, i, t, hw, x0, y0, x1, y1, cx, cy, x, y;
      paintCap(ctx, f, spec, q, capMany, f.hairY + 2 * u);
      if (q.fine) {
        /* each row is a plait seen from above: small crossings in a line */
        for (s = -1; s <= 1; s += 2) {
          hw = halfWidth(f, s);
          for (row = 0; row < 3; row++) {
            x0 = f.cx + s * 1.5 * u; y0 = mix(f.top - 2 * u, f.hairY, .2 + row * .3);
            x1 = faceEdgeAt(f, f.eyeY - 4 * u, s) + s * .5 * u;
            y1 = mix(f.hairY, f.eyeY - 2 * u, .3 + row * .3);
            cx = f.cx + s * hw * .6; cy = mix(f.top, f.hairY, .3 + row * .3);
            for (i = 0; i < 9; i++) {
              t = (i + .5) / 9;
              x = qPoint(x0, cx, x1, t); y = qPoint(y0, cy, y1, t);
              K.fillEllipse(ctx, x, y, 1.7 * u, 1.05 * u,
                i & 1 ? K.hairLit(spec, .22) : spec.hair.deep, .7, s * (.5 + t * .6) * (i & 1 ? 1 : -1));
            }
          }
        }
      } else {
        partedStrands(ctx, f, spec, q, -1, K.stream(spec.identity, 'style-many'));
      }
      ctx.restore();
      partLine(ctx, f, spec, q);
      for (s = -1; s <= 1; s += 2) {
        rope(ctx, f, spec, q, [
          [faceEdgeAt(f, f.eyeY + 4 * u, s) + s * .5 * u, f.eyeY + 4 * u],
          [faceEdgeAt(f, f.jawY, s) + s * 2.5 * u, f.jawY + 2 * u],
          [f.throatX + s * (f.neckBaseW + 2 * u), Math.min(f.collarY + 2 * u, end - 4 * u)],
          [f.throatX + s * (f.neckBaseW + 3 * u), end]
        ], 2.2 * u, tieColor(spec));
      }
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capMany, f.hairY + 2 * f.u,
        K.stream(spec.identity, 'style-many-sheen'));
    }
  };

  /* Parted hair with a braid wound into a flat coil over each ear. */
  function capCoils(ctx, f) { capParted(ctx, f, -4, 3); }
  function coil(ctx, f, spec, q, x, y, r) {
    var u = f.u, i, a, rr, steps = 16;
    K.fillEllipse(ctx, x, y, r, r * 1.08, K.rgbMix(spec.hair.base, spec.hair.deep, .25));
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.08, 0, 0, TAU);
    ctx.clip();
    K.ink(ctx, (q.fine ? .9 : 1.2) * u, spec.hair.deep, .55, q);
    ctx.beginPath();
    for (i = 0; i <= 40; i++) {
      a = i / 40 * TAU * 1.8;
      rr = r * (.86 - i / 40 * .66);
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 1.08);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 1.08);
    }
    ctx.stroke();
    if (q.fine) {
      for (i = 0; i < steps; i++) {
        a = (i + .5) / steps * TAU * 1.8;
        rr = r * (.8 - (i + .5) / steps * .6);
        K.fillEllipse(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 1.08,
          1.6 * u * (rr / r + .4), 1.05 * u, i & 1 ? K.hairLit(spec, .24) : spec.hair.base, .75,
          a + Math.PI / 2);
      }
    }
    ctx.restore();
    K.ink(ctx, 1.2 * u, spec.hair.deep, .8, q);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.08, 0, 0, TAU);
    ctx.stroke();
  }
  var earCoils = {
    shadow:function (ctx, f, spec, q) {
      hairShadow(ctx, f, spec, q, f.hairY + 2 * f.u);
    },
    front:function (ctx, f, spec, q) {
      var u = f.u, y = f.eyeY + 4 * u, s;
      paintCap(ctx, f, spec, q, capCoils, f.hairY + 2 * u);
      partedStrands(ctx, f, spec, q, -4, K.stream(spec.identity, 'style-coils'));
      ctx.restore();
      partLine(ctx, f, spec, q);
      for (s = -1; s <= 1; s += 2) coil(ctx, f, spec, q, faceEdgeAt(f, y, s) + s * 1 * u, y, 7.5 * u);
    },
    sheen:function (ctx, f, spec, q) {
      hairSheen(ctx, f, spec, q, capCoils, f.hairY + 2 * f.u,
        K.stream(spec.identity, 'style-coils-sheen'));
    }
  };

  /* ---------- beard building blocks ---------- */

  /* Beard outline (the painter's own construction): cheek line, jaw, chin
     and a round or pointed tip, cut around the mouth. */
  function beardPath(ctx, f, len, c) {
    var fw = f.right - f.left, hH = headHeight(f);
    var top = f.mouthY - hH * .085 + (1 - c.cheek) * hH * .155;
    var lx = mix(f.chinX, faceEdgeAt(f, top, -1) - fw * .012, c.reach);
    var rx = mix(f.chinX, faceEdgeAt(f, top, 1) + fw * .012, c.reach);
    var jlx = mix(f.chinX, f.jawL - fw * .025, c.reach);
    var jrx = mix(f.chinX, f.jawR + fw * .025, c.reach);
    var w = fw * .215 * c.chinW, jw = fw * .25 * c.chinW, d = len * c.drop;
    var bw = w * mix(1, .78, clamp(d / (hH * .3), 0, 1)), mw = mix(w, bw, .5);
    var lip = mix(w * .85, fw * .215, c.reach);
    ctx.beginPath();
    ctx.moveTo(lx, top);
    ctx.bezierCurveTo(mix(lx, jlx, .5) - fw * .012, mix(top, f.jawY, .45),
      jlx - fw * .006, f.jawY - hH * .03, jlx, f.jawY + hH * .035);
    ctx.bezierCurveTo(jlx + fw * .012, mix(f.jawY, f.chinY, .75),
      f.chinX - jw, f.chinY + d * .22, f.chinX - mw, f.chinY + d * .7);
    if (c.tip === 'point') {
      ctx.quadraticCurveTo(f.chinX - bw * .55, f.chinY + d * .96, f.chinX, f.chinY + d * 1.3);
      ctx.quadraticCurveTo(f.chinX + bw * .55, f.chinY + d * .96, f.chinX + mw, f.chinY + d * .7);
    } else {
      ctx.quadraticCurveTo(f.chinX, f.chinY + d * 1.06, f.chinX + mw, f.chinY + d * .7);
    }
    ctx.bezierCurveTo(f.chinX + jw, f.chinY + d * .22,
      jrx - fw * .012, mix(f.jawY, f.chinY, .75), jrx, f.jawY + hH * .035);
    ctx.bezierCurveTo(jrx + fw * .006, f.jawY - hH * .03,
      mix(rx, jrx, .5) + fw * .012, mix(top, f.jawY, .45), rx, top);
    ctx.quadraticCurveTo(f.mouthX + lip, f.mouthY - hH * .02, f.mouthX, f.mouthY + hH * .042);
    ctx.quadraticCurveTo(f.mouthX - lip, f.mouthY - hH * .02, lx, top);
    ctx.closePath();
  }
  /* Beard length by the saved or generated beard kind; a long beard tapers
     inside the card instead of running off its edge. */
  function beardLength(f, spec, q, c) {
    var hH = headHeight(f), kind = spec.beardKind;
    var len = hH * (kind === 'short' ? .052 : kind === 'full' ? .177 : .354);
    if (q.bottom) {
      len = Math.min(len, (q.bottom - f.chinY - 6 * f.u) / Math.max(.5, c.drop * 1.3));
    }
    return Math.max(0, len);
  }
  /* A day's growth in the cut's shape. */
  function beardStubble(ctx, f, spec, q, c, rng) {
    var u = f.u, fw = f.right - f.left, hH = headHeight(f), i, x, y;
    ctx.save();
    K.headPath(ctx, f);
    ctx.clip();
    beardPath(ctx, f, hH * .062, c);
    ctx.clip();
    ctx.fillStyle = K.css(spec.hair.deep, .14);
    ctx.fillRect(f.left - 4 * u, f.mouthY - hH * .2, fw + 8 * u, hH * .6);
    K.ink(ctx, .7 * u, spec.hair.deep, .34, q);
    for (i = 0; i < (q.fine ? 64 : 36); i++) {
      x = mix(f.left + fw * .03, f.right - fw * .03, rng());
      y = mix(f.mouthY - hH * .125, f.chinY + hH * .06, rng());
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - .5) * 1.4 * u, y + (1.3 + rng()) * u);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* Growth strands that lean toward the chin; pull draws a pointed beard
     in harder. Large renders add the locks. */
  function strandTexture(ctx, f, spec, q, c, len, topY, botY, rng) {
    var u = f.u, fw = f.right - f.left, hH = headHeight(f), lit = K.hairLit(spec, .26);
    var pull = c.pull || 1, pass, j, t, x, y, span, toward, dl;
    for (pass = 0; pass < 2; pass++) {
      K.ink(ctx, .95 * u, pass ? lit : spec.hair.deep, pass ? .42 : .34, q);
      for (j = 0; j < (pass ? 22 : (q.fine ? 44 : 34)); j++) {
        t = rng();
        y = mix(topY, botY, t);
        span = mix((fw - fw * .1) * c.reach, fw * .26 * c.chinW, t);
        x = f.chinX + (rng() * 2 - 1) * span * .5;
        if (pass && (x - f.chinX) * spec.lightSide < 0) continue;
        toward = (f.chinX - x) * .16 * pull * (1 - t * .5);
        dl = (4 + t * 4) * u + t * len * .18 + rng() * 2 * u;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + toward * .4 + (rng() - .5) * 1.6 * u, y + dl * .5,
          x + toward + (rng() - .5) * 1.8 * u, y + dl);
        ctx.stroke();
      }
    }
    if (!q.rich) return;
    var crest = K.hairLit(spec, .6), k, ly, lspan, lx0, ldl, ltoward;
    for (k = 0; k < 18; k++) {
      t = (k + rng() * .8) / 18;
      ly = mix(topY + hH * .02, botY - len * .25, rng());
      lspan = mix((fw - fw * .1) * c.reach, fw * .26 * c.chinW,
        clamp((ly - topY) / Math.max(1, botY - topY), 0, 1));
      lx0 = f.chinX + (t * 2 - 1) * lspan * .46;
      ldl = (9 + rng() * 7) * u + len * .12;
      ltoward = (f.chinX - lx0) * .22 * pull;
      K.ink(ctx, .85 * u, K.shade(spec.hair.deep, -.2), .55, q);
      ctx.beginPath();
      ctx.moveTo(lx0, ly);
      ctx.quadraticCurveTo(lx0 + ltoward * .3, ly + ldl * .55, lx0 + ltoward, ly + ldl);
      ctx.stroke();
      if ((lx0 - f.chinX) * spec.lightSide >= -fw * .05) {
        K.ink(ctx, 1.05 * u, crest, .34, q);
        ctx.beginPath();
        ctx.moveTo(lx0 + spec.lightSide * 1.6 * u, ly + 1 * u);
        ctx.quadraticCurveTo(lx0 + spec.lightSide * 1.6 * u + ltoward * .3, ly + ldl * .5,
          lx0 + spec.lightSide * 1.4 * u + ltoward * .9, ly + ldl * .9);
        ctx.stroke();
      }
    }
  }
  /* Long waved locks over the strands, falling in S curves to the tip. */
  function waveTexture(ctx, f, spec, q, c, len, topY, botY, rng) {
    var u = f.u, fw = f.right - f.left, lit = K.hairLit(spec, .34), i, t, x0, y0, x1, y1, w;
    strandTexture(ctx, f, spec, q, c, len, topY, botY, rng);
    if (!q.fine) return;
    for (i = 0; i < 7; i++) {
      t = (i + .5) / 7;
      x0 = f.chinX + (t * 2 - 1) * fw * .32 * c.reach;
      y0 = mix(topY, f.chinY, .45);
      x1 = f.chinX + (t * 2 - 1) * fw * .18 * c.chinW;
      y1 = botY - len * .08;
      w = (i & 1 ? 1 : -1) * 3 * u;
      K.ink(ctx, 1 * u, i % 3 === 1 && (x0 - f.chinX) * spec.lightSide >= 0 ? lit : spec.hair.deep,
        .42, q);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + w, mix(y0, y1, .33), x1 - w, mix(y0, y1, .66), x1, y1);
      ctx.stroke();
    }
  }
  /* Tight curls in staggered rows instead of strands. */
  function curlTexture(ctx, f, spec, q, c, len, topY, botY, rng) {
    var u = f.u, fw = f.right - f.left, lit = K.hairLit(spec, .34);
    var r = (q.fine ? 2.1 : 3) * u, step = r * 1.9, row = 0, x, y, t, span, jx, jy;
    for (y = topY + r; y < botY + r * .5; y += step * .82, row++) {
      t = clamp((y - topY) / Math.max(1, botY - topY), 0, 1);
      span = mix((fw - fw * .1) * c.reach, fw * .26 * c.chinW, t);
      for (x = f.chinX - span * .5 + (row & 1 ? step * .5 : 0); x <= f.chinX + span * .5;
          x += step) {
        jx = (rng() - .5) * .8 * u; jy = (rng() - .5) * .8 * u;
        K.ink(ctx, (q.fine ? .85 : 1.1) * u, spec.hair.deep, .55, q);
        ctx.beginPath();
        ctx.arc(x + jx, y + jy, r, Math.PI * .05, Math.PI * 1.05);
        ctx.stroke();
        if ((x - f.chinX) * spec.lightSide >= -fw * .08) {
          K.ink(ctx, .75 * u, lit, q.fine ? .45 : .35, q);
          ctx.beginPath();
          ctx.arc(x + jx, y + jy, r * .7, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      }
    }
  }
  /* The beard mass: fill, core shadow and lit plane, the cut's texture, a
     rim on the lit side and a feathered edge where it meets the cheek. */
  function beardBody(ctx, f, spec, q, c, len, rng, texture) {
    var u = f.u, fw = f.right - f.left, hH = headHeight(f), i, t, s, ex;
    var base = K.rgbMix(spec.hair.base, spec.hair.deep, .34), lit = K.hairLit(spec, .26);
    var topY = f.mouthY - hH * .085 + (1 - c.cheek) * hH * .145;
    var botY = f.chinY + len * c.drop, jawMid = (f.jawY + f.chinY) * .5;
    beardPath(ctx, f, len, c);
    K.fillStrokeA(ctx, base, spec.hair.deep, 1.8 * u, .9, q);
    ctx.save();
    beardPath(ctx, f, len, c);
    ctx.clip();
    K.softEllipse(ctx, f.chinX - spec.lightSide * fw * .3, jawMid, fw * .34, hH * .2,
      spec.hair.deep, .5);
    K.softEllipse(ctx, f.chinX, botY - hH * .01, fw * .2 * c.chinW, len * .5 + hH * .03,
      spec.hair.deep, .42);
    softRun(ctx, [
      [f.chinX + spec.lightSide * fw * .42, topY + hH * .02],
      [f.chinX + spec.lightSide * fw * .34, jawMid],
      [f.chinX + spec.lightSide * fw * .2, f.chinY],
      [f.chinX + spec.lightSide * fw * .08, botY - len * .5]
    ], fw * .12, fw * .06, .34, .14, lit, 9);
    texture(ctx, f, spec, q, c, len, topY, botY, rng);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    if (spec.lightSide > 0) ctx.rect(f.cx, f.top, f.right - f.cx + fw * .3, hH * 2);
    else ctx.rect(f.left - fw * .3, f.top, f.cx - f.left + fw * .3, hH * 2);
    ctx.clip();
    beardPath(ctx, f, len, c);
    K.ink(ctx, 1.1 * u, lit, .5, q);
    ctx.stroke();
    ctx.restore();
    if (c.reach > .5) {
      for (s = -1; s <= 1; s += 2) {
        ex = f.chinX + s * (s < 0 ? f.chinX - f.left : f.right - f.chinX) * c.reach * .92;
        softRun(ctx, [
          [ex, topY + hH * .012],
          [mix(ex, f.chinX, .3), topY + hH * .04],
          [mix(ex, f.chinX, .62), f.mouthY + hH * .016],
          [f.chinX + s * fw * .1, f.mouthY + hH * .052]
        ], fw * .035, fw * .025, .13, .06, base, 8);
      }
      if (q.fine) {
        for (i = 0; i < 14; i++) {
          t = (i + .5) / 14;
          s = i & 1 ? 1 : -1;
          var tx = f.chinX + s * mix(fw * .12, (s < 0 ? f.chinX - f.left : f.right - f.chinX) *
            c.reach * .9, t);
          var ty = mix(f.mouthY + hH * .04, topY + hH * .015, t);
          K.ink(ctx, .75 * u, i % 3 ? base : spec.hair.deep, .3 + rng() * .25, q);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + (rng() - .5) * 2 * u - s * u, ty - (1.5 + rng() * 2.5) * u);
          ctx.stroke();
        }
      }
    }
    if (c.tip === 'point') {
      K.ink(ctx, .7 * u, spec.hair.deep, .4, q);
      ctx.beginPath();
      ctx.moveTo(f.chinX, f.mouthY + hH * .06);
      ctx.quadraticCurveTo(f.chinX + 1 * u, f.chinY, f.chinX, f.chinY + len * c.drop * .9);
      ctx.stroke();
    }
    /* a long beard does not end in a hem: a few hairs carry past */
    if (len > hH * .1 && q.fine && texture !== curlTexture) {
      var tipW = fw * .215 * c.chinW * mix(1, .78, clamp(len * c.drop / (hH * .3), 0, 1));
      var tipY = c.tip === 'point' ? f.chinY + len * c.drop * 1.22 : botY;
      var count = c.tip === 'point' ? 3 : 5, spread = c.tip === 'point' ? .25 : .72;
      for (i = 0; i < count; i++) {
        t = (i + .5) / count;
        var lxp = f.chinX + (t * 2 - 1) * tipW * spread;
        var lyp = tipY - Math.abs(t * 2 - 1) * hH * .022;
        K.ink(ctx, 1.1 * u, i & 1 ? base : spec.hair.deep, .7, q);
        ctx.beginPath();
        ctx.moveTo(lxp, lyp - 3.5 * u);
        ctx.quadraticCurveTo(lxp + (rng() - .5) * 1.4 * u, lyp,
          lxp + (rng() - .5) * 2 * u, lyp + (1.2 + rng() * 1.6) * u);
        ctx.stroke();
      }
    }
  }
  /* A moustache (the painter's construction) with the cut's width,
     thickness and droop; curl turns the tips up, tails hangs long ends
     down past the mouth toward or below the chin. */
  function moustache(ctx, f, spec, q, m) {
    var u = f.u, fw = f.right - f.left, hH = headHeight(f), side, i, k, mt;
    var color = K.rgbMix(spec.hair.base, spec.hair.deep, .34), lit = K.hairLit(spec, .28);
    var thick = (m.solo ? 1.55 : 1) * m.thick;
    var W = fw * (m.solo ? .23 : .185) * m.width, T = hH * .054 * thick;
    var tipY = f.mouthY - hH * .01 + hH * .073 * m.droop;
    for (side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(f.mouthX + side * fw * .01, f.mouthY - T);
      ctx.bezierCurveTo(f.mouthX + side * W * .5, f.mouthY - T * 1.34,
        f.mouthX + side * W * .86, f.mouthY - T * .96, f.mouthX + side * W, tipY);
      ctx.bezierCurveTo(f.mouthX + side * W * .57, f.mouthY - (m.solo ? hH * .026 : hH * .006),
        f.mouthX + side * W * .29, f.mouthY - (m.solo ? hH * .005 : -hH * .006),
        f.mouthX + side * fw * .01, f.mouthY - T * .38);
      ctx.closePath();
      ctx.fillStyle = K.css(color);
      ctx.fill();
      fade(ctx, 1.1 * u, lit, f.mouthX, 0, f.mouthX + side * W, 0,
        .1, .12, side * spec.lightSide > 0 ? .6 : .28, q);
      ctx.beginPath();
      ctx.moveTo(f.mouthX + side * fw * .02, f.mouthY - T * .92);
      ctx.quadraticCurveTo(f.mouthX + side * W * .55, f.mouthY - T * 1.22,
        f.mouthX + side * W * .9, f.mouthY - T * .55);
      ctx.stroke();
      if (q.fine) {
        K.ink(ctx, .7 * u, lit, .4, q);
        for (i = 0; i < 3; i++) {
          mt = (i + 1) / 3.5;
          ctx.beginPath();
          ctx.moveTo(f.mouthX + side * (fw * .033 + W * .64 * mt), f.mouthY - T * 1.04 + mt * hH * .015);
          ctx.quadraticCurveTo(f.mouthX + side * (fw * .066 + W * .71 * mt), f.mouthY - T * .77,
            f.mouthX + side * (fw * .082 + W * .71 * mt),
            f.mouthY - hH * .027 + mt * m.droop * hH * .031);
          ctx.stroke();
        }
      }
      if (m.curl) {
        K.ink(ctx, 1.5 * u, color, 1, q);
        ctx.beginPath();
        ctx.moveTo(f.mouthX + side * W * .96, tipY - hH * .004);
        ctx.quadraticCurveTo(f.mouthX + side * W * (1.04 + .07 * m.curl),
          tipY + hH * (.006 - .012 * m.curl),
          f.mouthX + side * W * (1.02 + .05 * m.curl), tipY - hH * (.006 + .025 * m.curl));
        ctx.stroke();
      }
      if (m.tails) {
        var endY = tipY + (f.chinY + hH * .05 - tipY) * m.tails;
        var tail = spline([
          [f.mouthX + side * W * .9, tipY - T * .25],
          [f.mouthX + side * W * 1.02, mix(tipY, endY, .25)],
          [f.mouthX + side * W * 1.06, mix(tipY, endY, .65)],
          [f.mouthX + side * W * (1.02 + .04 * m.tails), endY]
        ], 12);
        var half = [];
        for (k = 0; k < tail.length; k++) {
          half.push(mix(T * .34, .45 * u, Math.pow(k / (tail.length - 1), .9)));
        }
        var edges = bandPath(ctx, tail, half);
        ctx.fillStyle = K.css(color);
        ctx.fill();
        K.ink(ctx, .8 * u, spec.hair.deep, .4, q);
        ctx.stroke();
        if (side * spec.lightSide > 0 && q.fine) {
          K.ink(ctx, .8 * u, lit, .45, q);
          ctx.beginPath();
          edgeThrough(ctx, side > 0 ? edges.right : edges.left, true);
          ctx.stroke();
        }
      }
    }
    K.ink(ctx, .7 * u, spec.hair.deep, .5, q);
    ctx.beginPath();
    ctx.moveTo(f.mouthX, f.mouthY - T * 1.04);
    ctx.lineTo(f.mouthX, f.mouthY - hH * .025);
    ctx.stroke();
  }
  /* A single braid hanging from the middle of the beard, its length by the
     beard kind, tied with a bead. */
  function beardBraid(ctx, f, spec, q, c, len) {
    var u = f.u, hH = headHeight(f), kind = spec.beardKind;
    var start = f.chinY + len * c.drop * .45;
    var end = lowest(f, q, start + hH * (kind === 'short' ? .1 : kind === 'full' ? .19 : .28), 4);
    if (end - start < 4 * u) return;
    rope(ctx, f, spec, q, [
      [f.chinX, start],
      [f.chinX + spec.lightSide * .8 * u, mix(start, end, .5)],
      [f.chinX - spec.lightSide * .3 * u, end]
    ], 2.7 * u, BEAD);
  }
  /* A narrow tuft under the lower lip, its length by the beard kind. */
  function chinTuft(ctx, f, spec, q) {
    var u = f.u, hH = headHeight(f), kind = spec.beardKind, i, t;
    var len = hH * (kind === 'short' ? .05 : kind === 'full' ? .12 : kind === 'long' ? .22 : .04);
    if (q.bottom) len = Math.max(2 * u, Math.min(len, q.bottom - f.chinY - 6 * u));
    var top = f.mouthY + hH * .055;
    var pts = spline([
      [f.mouthX, top],
      [mix(f.mouthX, f.chinX, .5), mix(top, f.chinY, .6)],
      [f.chinX + spec.lightSide * .6 * u, f.chinY + len * .55],
      [f.chinX, f.chinY + len]
    ], 12);
    var half = [];
    for (i = 0; i < pts.length; i++) {
      t = i / (pts.length - 1);
      half.push(mix(2.6, .5, Math.pow(t, 1.3)) * u * (1 + Math.sin(t * Math.PI) * .35));
    }
    bandPath(ctx, pts, half);
    if (kind === 'stubble') {
      ctx.fillStyle = K.css(spec.hair.deep, .22);
      ctx.fill();
      return;
    }
    K.fillStrokeA(ctx, K.rgbMix(spec.hair.base, spec.hair.deep, .34), spec.hair.deep, 1.1 * u, .8, q);
    if (!q.fine) return;
    ctx.save();
    bandPath(ctx, pts, half);
    ctx.clip();
    for (i = 0; i < 5; i++) {
      t = (i + .5) / 5;
      K.ink(ctx, .7 * u, i & 1 ? K.hairLit(spec, .3) : spec.hair.deep, .45, q);
      ctx.beginPath();
      ctx.moveTo(f.mouthX + (t - .5) * 4 * u, top);
      ctx.quadraticCurveTo(f.chinX + (t - .5) * 3 * u, f.chinY, f.chinX + (t - .5) * 1 * u,
        f.chinY + len * .9);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- beard cuts ---------- */

  /* A full beard with its moustache: stubble paints the cut's shadow, any
     other kind the mass, its texture and any extra mark. */
  function fullBeard(c, m, texture, extra) {
    return function (ctx, part) {
      var f = part.face, spec = part.spec, q = part.quality || {};
      if (part.layer === 'beard') {
        var rng = K.stream(spec.identity, 'style-beard-' + part.id);
        if (spec.beardKind === 'stubble') {
          beardStubble(ctx, f, spec, q, c, rng);
          return;
        }
        var len = beardLength(f, spec, q, c);
        beardBody(ctx, f, spec, q, c, len, rng, texture);
        if (extra) extra(ctx, f, spec, q, c, len);
      } else if (part.layer === 'moustache' && spec.beardKind !== 'stubble') {
        moustache(ctx, f, spec, q, m);
      }
    };
  }
  /* A moustache with the chin left shaved, or with only a chin mark. A
     moustache has no stubble form. */
  function moustacheOnly(m, chin) {
    return function (ctx, part) {
      var f = part.face, spec = part.spec, q = part.quality || {};
      if (part.layer === 'beard') {
        if (chin) chin(ctx, f, spec, q);
      } else if (part.layer === 'moustache' && spec.beardKind !== 'stubble') {
        moustache(ctx, f, spec, q, m);
      }
    };
  }

  /* ---------- registration ---------- */
  /* rise reserves bust headroom, in head units, for hair that stands
     above the crown. */
  function registerHair(id, layers, label, rise) {
    var entry = {
      label:label,
      paint:function (ctx, part) {
        var layer = layers[part.layer];
        if (layer) layer(ctx, part.face, part.spec, part.quality || {});
      }
    };
    if (rise) entry.rise = rise;
    shapes.register('hair', id, entry);
  }
  function registerBeard(id, family, kind, paint, label) {
    shapes.register('beard', id, { family:family, kind:kind, paint:paint, label:label });
  }

  registerHair('shortFringe', shortFringe, function () { return FB.T('Short fringe'); });
  registerHair('forelock', forelock, function () { return FB.T('Shaved head with forelock'); });
  registerHair('shavedHead', shavedHead, function () { return FB.T('Shaved head'); });
  registerHair('steppeBraids', steppeBraids, function () { return FB.T('Steppe braids'); });
  registerHair('roundBob', roundBob, function () { return FB.T('Rounded bob'); }, 7);
  registerHair('longTiedBack', longTiedBack, function () { return FB.T('Long hair tied back'); });
  registerHair('curledLocks', curledLocks, function () { return FB.T('Curled locks'); });
  registerHair('partedLoose', partedLoose, function () { return FB.T('Parted and loose'); });
  registerHair('lowBun', lowBun, function () { return FB.T('Low bun'); });
  registerHair('singlePlait', singlePlait, function () { return FB.T('Single plait'); });
  registerHair('manyBraids', manyBraids, function () { return FB.T('Many braids'); });
  registerHair('earCoils', earCoils, function () { return FB.T('Coiled side braids'); });

  registerBeard('moustacheLong', 'moustache', 'short',
    moustacheOnly({ solo:true, width:1.12, thick:.9, droop:.75, tails:1 }),
    function () { return FB.T('Long drooping moustache'); });
  registerBeard('steppeTuft', 'goatee', 'short',
    moustacheOnly({ solo:true, width:1.05, thick:.55, droop:.5, tails:.45 }, chinTuft),
    function () { return FB.T('Moustache and chin tuft'); });
  registerBeard('braidedBeard', 'beardMoustache', 'full',
    fullBeard({ reach:.98, cheek:.9, chinW:.94, drop:.72, tip:'round' },
      { width:1, thick:1, droop:.28 }, strandTexture, beardBraid),
    function () { return FB.T('Braided beard'); });
  registerBeard('pointedBeard', 'beardMoustache', 'long',
    fullBeard({ reach:.84, cheek:.74, chinW:.6, drop:1.32, tip:'point', pull:1.8 },
      { width:1.02, thick:.85, droop:.4 }, strandTexture, null),
    function () { return FB.T('Long pointed beard'); });
  registerBeard('curledBeard', 'beardMoustache', 'full',
    fullBeard({ reach:1, cheek:.95, chinW:1.08, drop:.86, tip:'round' },
      { width:1, thick:1.05, droop:.12, curl:.8 }, curlTexture, null),
    function () { return FB.T('Curled beard'); });
  registerBeard('flowingBeard', 'beardMoustache', 'long',
    fullBeard({ reach:1, cheek:1, chinW:1.2, drop:1.16, tip:'round' },
      { width:1.06, thick:1.15, droop:.48 }, waveTexture, null),
    function () { return FB.T('Long flowing beard'); });
})();
