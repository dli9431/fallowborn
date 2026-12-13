/* Fallowborn: painters for the declared armour kinds (FBDATA.figureKinds,
   the armour kinds block), including armoured feet. Loaded after
   js/portrait.js. Each kind registers through
   FB.portraitShapes.figure.register('bodyKind', id, entry); a kind with no
   painter draws as its fallback, today's armour and boots. Every painter
   calls the kit's formShade, variation and finish hooks.
   docs/designs/characters.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: armour painters =====
     Each armour kind is its own construction: a mail hauberk with sleeves,
     a split skirt and a close round neck a coif can sit over; scale on a
     leather-bound coat; lamellar in laced rows; a brigandine of cloth over
     riveted plates; plate as a harness of separate plates on the torso,
     arms and legs; mail chausses on the legs and sabatons of lames on the
     feet. The wardrobe's under layer shows where the period wore it: the
     collar inside the neck opening, the sleeve below a short armour sleeve
     and the cuff at the wrist, through a split skirt and below a short
     hem. Mail rings and scales are drawn once per colour and size into a
     small cached tile and filled from it. Each kind paints at figure size
     (figure and sleeves) and at bust size (shoulders); at icon size the
     bust shows the armour's colour only. The kinds without a built-in item
     picture also register one, so items may name them. Painting is pure:
     colours come from the item's art and its saved seed, and the wardrobe;
     no randomness and no state beyond the tile cache. */
  var E = FB.portraitFigureBridge, shapes = FB.portraitShapes;
  if (!E) return;
  var shade = E.shadeV2, css = E.cssV2, ink = E.ink, fillStrokeA = E.fillStrokeA, mix = E.mixV2;
  var TAU = Math.PI * 2, own = Object.prototype.hasOwnProperty;
  /* Colours when the item names none: bright iron, leather lacing, the
     red cloth of a brigandine and a plain under cloth. */
  var IRON = [147, 159, 166], LACING = [74, 44, 32], COVER = [110, 42, 42], UNDER = [118, 98, 76];
  var TRIM = [197, 164, 84], FUR = [96, 78, 60];
  /* The lower edge of the bust torso js/portrait.js paints, in its 256 by
     288 design space. */
  var BUST_BOTTOM = 294;

  function clamp(value, low, high) { return value < low ? low : (value > high ? high : value); }
  function anatomy() { return FB.portraitAnatomy || null; }

  /* ---------- colours ---------- */
  function rgbOf(value, fallback) {
    var m = typeof value === 'string' ? /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value) : null;
    if (!m) return fallback.slice();
    var hex = m[1];
    if (hex.length === 3) {
      hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
    }
    var n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  /* One colour of the item's art, chosen by its saved seed. */
  function artColour(item, keys, fallback, salt) {
    if (!item || !item.art) return fallback.slice();
    return rgbOf(E.pickArt(item, keys, '', salt), fallback);
  }
  function clothOf(raw, trim, fur) {
    return { base:raw, dark:shade(raw, -.12), deep:shade(raw, -.22), light:shade(raw, .11),
      trim:trim, fur:fur };
  }
  /* The armour's metal, its lacing and covering cloth, and the under
     layer: the wardrobe's own cloth, whatever the figure coloured it. */
  function palette(part) {
    var item = part.item, cloth = part.cloth || {}, spec = part.spec || {};
    var trim = Array.isArray(cloth.trim) ? cloth.trim : TRIM;
    var fur = Array.isArray(cloth.fur) ? cloth.fur : FUR;
    var raw = spec.cloth && Array.isArray(spec.cloth.raw) ? spec.cloth.raw.slice(0, 3) : UNDER.slice();
    var metal = artColour(item, ['metals'], IRON, 2);
    return {
      metal:metal, gap:shade(metal, -.52), edge:shade(metal, -.6), lit:shade(metal, .34),
      lace:artColour(item, ['grips', 'leathers', 'cords'], LACING, 3),
      cover:artColour(item, ['cloths', 'leathers'], COVER, 2),
      rivet:artColour(item, ['metals'], IRON, 1),
      under:clothOf(raw, trim, fur), trim:trim, fur:fur,
      studs:!item || !!(item.art && item.art.studs)
    };
  }
  function lightOf(part) { return part.spec && part.spec.lightSide === -1 ? -1 : 1; }

  /* ---------- the kind's cut, from its declared silhouette ---------- */
  function silhouetteOf(part) {
    var record = FB.figureKinds ? FB.figureKinds.get(part.kind) : null;
    return record && record.silhouette ? record.silhouette : {};
  }
  /* How far down the body a silhouette length reaches. */
  var REACH = {
    short:function (b) { return mix(b.waistY, b.hipY, .55); },
    hip:function (b) { return mix(b.hipY, b.kneeY, .08); },
    thigh:function (b) { return mix(b.hipY, b.kneeY, .35); },
    knee:function (b) { return mix(b.hipY, b.kneeY, .62); },
    calf:function (b) { return mix(b.kneeY, b.ankleY, .35); },
    ankle:function (b) { return b.ankleY - b.headH * .08; },
    floor:function (b) { return b.ankleY - b.headH * .08; }
  };
  function hemOf(part) {
    var length = silhouetteOf(part).length;
    return (own.call(REACH, length) ? REACH[length] : REACH.knee)(part.body);
  }
  /* Where an armour sleeve ends, as a share of the forearm (fore) or the
     upper arm: long sleeves short of the wrist, short ones just above the
     elbow; none leaves the whole sleeve to the under layer. Measured
     along the arm, so a cut follows any pose. */
  var SLEEVE_REACH = {
    long:{ fore:true, t:.8 },
    wide:{ fore:true, t:.8 },
    short:{ fore:false, t:.88 },
    none:null
  };
  function sleeveReach(part) {
    var sleeves = silhouetteOf(part).sleeves;
    return own.call(SLEEVE_REACH, sleeves) ? SLEEVE_REACH[sleeves] : SLEEVE_REACH.long;
  }

  /* ---------- cached mesh tiles ----------
     A mesh tile holds one repeat of rings or scales at device resolution,
     drawn once per mesh, colour and pixel size; filling an outline from it
     strokes no ring or scale on the figure. The cache is bounded and clears
     with the portrait cache, so a cold paint is cold here too. */
  var TILE_LIMIT = 48, tiles = {}, tileOrder = [], tilesBuilt = 0;
  function clearTiles() { tiles = {}; tileOrder = []; }
  function meshTile(mesh, colour, px) {
    var key = mesh.id + ':' + colour.join(',') + ':' + px;
    if (own.call(tiles, key)) return tiles[key];
    if (typeof document === 'undefined' || !document.createElement) return null;
    var size = mesh.size(px), canvas = document.createElement('canvas');
    canvas.width = size.w;
    canvas.height = size.h;
    var g = canvas.getContext('2d');
    if (!g) return null;
    mesh.draw(g, colour, px, size);
    tiles[key] = canvas;
    tileOrder.push(key);
    tilesBuilt++;
    while (tileOrder.length > TILE_LIMIT) delete tiles[tileOrder.shift()];
    return canvas;
  }
  /* Riveted rings, each row set half a ring along from the one above. */
  var RINGS = {
    id:1,
    size:function (px) { return { w:px, h:px }; },
    draw:function (g, metal, px) {
      var row = px / 2, rx = px * .38, ry = row * .62, a0 = Math.PI * 1.05, a1 = Math.PI * 1.8;
      var j, i, x, y;
      function each(fn) {
        for (j = -1; j <= 2; j++) {
          for (i = -1; i <= 1; i++) {
            x = i * px + (j & 1 ? px / 2 : 0);
            y = j * row + row / 2;
            fn(x, y);
          }
        }
      }
      g.lineWidth = Math.max(.7, px * .16);
      g.strokeStyle = css(shade(metal, -.12));
      g.beginPath();
      each(function (cx, cy) { g.moveTo(cx + rx, cy); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); });
      g.stroke();
      g.lineWidth = Math.max(.5, px * .1);
      g.strokeStyle = css(shade(metal, .4));
      g.beginPath();
      each(function (cx, cy) {
        g.moveTo(cx + rx * Math.cos(a0), cy + ry * Math.sin(a0));
        g.ellipse(cx, cy, rx, ry, 0, a0, a1);
      });
      g.stroke();
    }
  };
  /* Scales hung in rows, each row lapping over the row below it. */
  var SCALES = {
    id:2,
    size:function (px) { return { w:px, h:Math.max(4, Math.round(px * 1.2)) }; },
    draw:function (g, metal, px, size) {
      var row = size.h / 2, half = px / 2 * .96, len = row * 1.6, j, i, x, y, cy;
      var body = css(metal), edge = css(shade(metal, -.48)), lit = css(shade(metal, .36));
      g.lineWidth = Math.max(.6, px * .08);
      for (j = 2; j >= -1; j--) {
        for (i = -1; i <= 1; i++) {
          x = i * px + (j & 1 ? px / 2 : 0);
          y = j * row;
          cy = y + len - half;
          g.beginPath();
          g.moveTo(x - half, y);
          g.lineTo(x - half, cy);
          g.arc(x, cy, half, Math.PI, 0, true);
          g.lineTo(x + half, y);
          g.closePath();
          g.fillStyle = body;
          g.fill();
          g.strokeStyle = edge;
          g.stroke();
          g.strokeStyle = lit;
          g.beginPath();
          g.arc(x, cy, half * .62, Math.PI * .6, Math.PI * .9);
          g.stroke();
        }
      }
    }
  };
  /* Fills the outline path() traces from a mesh tile repeated at device
     resolution; pitch is one repeat's width in design units. */
  function meshFill(ctx, part, mesh, colour, pitch, path) {
    var q = part.quality || {}, scale = q.scale > 0 ? q.scale : 1;
    var px = Math.max(3, Math.round(pitch * scale));
    var tile = meshTile(mesh, colour, px);
    var pattern = tile && ctx.createPattern ? ctx.createPattern(tile, 'repeat') : null;
    if (!pattern) return false;
    var k = px / pitch;
    ctx.save();
    path();
    ctx.clip();
    ctx.scale(1 / k, 1 / k);
    ctx.fillStyle = pattern;
    ctx.fillRect(-64 * k, -64 * k, 400 * k, 640 * k);
    ctx.restore();
    return true;
  }

  /* ---------- shared drawing ---------- */
  /* Traces several anatomy outlines as one path: each anatomy outline
     begins its own path, so the pen skips that. */
  function joined(ctx, draws) {
    var pen = {
      beginPath:function () {},
      moveTo:function (x, y) { ctx.moveTo(x, y); },
      lineTo:function (x, y) { ctx.lineTo(x, y); },
      quadraticCurveTo:function (a, b, c, d) { ctx.quadraticCurveTo(a, b, c, d); },
      bezierCurveTo:function (a, b, c, d, e, f) { ctx.bezierCurveTo(a, b, c, d, e, f); },
      arc:function (x, y, r, s, e, w) { ctx.arc(x, y, r, s, e, w); },
      ellipse:function (x, y, rx, ry, r, s, e, w) { ctx.ellipse(x, y, rx, ry, r, s, e, w); },
      closePath:function () { ctx.closePath(); }
    };
    ctx.beginPath();
    draws.forEach(function (draw) { draw(pen); });
  }
  /* The wearer's right edge drawn down from start through cubic segments
     [c1x, c1y, c2x, c2y, x, y] (x outward from the centre line), the hem
     across, the left edge back up and the neckline dipping at the front. */
  function mirrored(ctx, cx, start, segs, hem, dip) {
    var i, s, p;
    ctx.moveTo(cx - start[0], start[1]);
    for (i = 0; i < segs.length; i++) {
      s = segs[i];
      ctx.bezierCurveTo(cx - s[0], s[1], cx - s[2], s[3], cx - s[4], s[5]);
    }
    hem();
    for (i = segs.length - 1; i >= 0; i--) {
      s = segs[i];
      p = i ? segs[i - 1].slice(4) : start;
      ctx.bezierCurveTo(cx + s[2], s[3], cx + s[0], s[1], cx + p[0], p[1]);
    }
    ctx.quadraticCurveTo(cx, start[1] + dip, cx - start[0], start[1]);
    ctx.closePath();
  }
  /* A coat's measurements: its neck opening, hem half width and, for a
     split skirt, the slit up the front to the fork. */
  function coatGeometry(b, hemY, cut) {
    var hh = b.headH;
    var reach = clamp((hemY - b.hipY) / Math.max(1, b.kneeY - b.hipY), 0, 1.5);
    return { nX:b.shoulderHalf * .34 * cut.neck, nY:b.shoulderY - 4 + hh * cut.drop,
      dip:hh * cut.dip, hem:b.hipHalf * (1.04 + .3 * reach) * cut.flare, sag:hh * .05,
      gap:hh * .045, fork:Math.min(hemY - hh * .12, b.hipY + hh * .22) };
  }
  function coatOutline(ctx, b, hemY, cut) {
    var cx = b.cx, hh = b.headH, g = coatGeometry(b, hemY, cut);
    var ch = b.chestHalf * 1.04, wh = b.waistHalf * cut.waist, hp = b.hipHalf * 1.06;
    var segs = [[b.shoulderHalf * .9, b.shoulderY + 1, ch, b.chestY - hh * .14, ch, b.chestY],
      [ch, b.waistY - hh * .2, wh, b.waistY - hh * .1, wh, b.waistY]];
    if (hemY > b.hipY + hh * .08) {
      segs.push([wh, b.hipY - hh * .18, hp, b.hipY - hh * .1, hp, b.hipY]);
      segs.push([hp * 1.01, mix(b.hipY, hemY, .5), g.hem * .97, hemY - hh * .1, g.hem, hemY]);
    } else {
      segs.push([wh, mix(b.waistY, hemY, .5), g.hem, hemY - hh * .06, g.hem, hemY]);
    }
    mirrored(ctx, cx, [g.nX, g.nY], segs, cut.split ? function () {
      ctx.quadraticCurveTo(cx - g.hem * .5, hemY + g.sag, cx - g.gap, hemY + g.sag * .8);
      ctx.lineTo(cx, g.fork);
      ctx.lineTo(cx + g.gap, hemY + g.sag * .8);
      ctx.quadraticCurveTo(cx + g.hem * .5, hemY + g.sag, cx + g.hem, hemY);
    } : function () {
      ctx.quadraticCurveTo(cx, hemY + g.sag * 1.6, cx + g.hem, hemY);
    }, g.dip);
  }
  function neckLine(ctx, b, hemY, cut) {
    var g = coatGeometry(b, hemY, cut);
    ctx.beginPath();
    ctx.moveTo(b.cx - g.nX, g.nY);
    ctx.quadraticCurveTo(b.cx, g.nY + g.dip, b.cx + g.nX, g.nY);
  }
  function hemLineOf(ctx, b, hemY, cut) {
    var g = coatGeometry(b, hemY, cut), cx = b.cx;
    ctx.beginPath();
    ctx.moveTo(cx - g.hem, hemY);
    if (cut.split) {
      ctx.quadraticCurveTo(cx - g.hem * .5, hemY + g.sag, cx - g.gap, hemY + g.sag * .8);
      ctx.lineTo(cx, g.fork);
      ctx.lineTo(cx + g.gap, hemY + g.sag * .8);
      ctx.quadraticCurveTo(cx + g.hem * .5, hemY + g.sag, cx + g.hem, hemY);
    } else {
      ctx.quadraticCurveTo(cx, hemY + g.sag * 1.6, cx + g.hem, hemY);
    }
  }
  /* The under layer's collar standing inside the armour's neck opening:
     the padded or linen collar the period wore beneath. */
  function underCollar(ctx, b, hemY, cut, P, q) {
    var g = coatGeometry(b, hemY, cut), hh = b.headH;
    ctx.beginPath();
    ctx.moveTo(b.cx - g.nX * .98, g.nY - hh * .005);
    ctx.quadraticCurveTo(b.cx, g.nY + g.dip * .55, b.cx + g.nX * .98, g.nY - hh * .005);
    ink(ctx, hh * .05, P.under.light, 1, q);
    ctx.stroke();
    ink(ctx, 1, P.under.deep, .7, q);
    ctx.stroke();
  }
  /* The kit hooks every painter calls, inside the outline path() traces,
     with the cloth of the layer it painted. */
  function finishLayer(ctx, part, P, raw, path) {
    var p = Object.assign({}, part, { cloth:clothOf(raw, P.trim, P.fur) });
    ctx.save();
    path();
    ctx.clip();
    part.kit.formShade(ctx, p, path);
    E.decorate(ctx, p, part.kit.variation(p));
    E.decorate(ctx, p, part.kit.finish(p));
    ctx.restore();
  }
  /* The figure colours the garment under a worn body item in the item's
     colours. Where that garment shows round the armour it is the
     wardrobe's under layer, so the painter gives it back its own cloth. */
  function recoloured(part, P) {
    var a = part.cloth && part.cloth.base, b = P.under.base;
    return Array.isArray(a) && (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2]);
  }
  function restoreUnder(ctx, part, P) {
    var A = anatomy(), b = part.body, q = part.quality;
    if (!A || !recoloured(part, P)) return;
    var under = Object.assign({}, part, { cloth:P.under });
    var path = function () { A.gownPath(ctx, b); };
    var shape = E.garmentShape(b.kind) || {};
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = css(P.under.base);
    ctx.fillRect(b.cx - b.headH * 4, b.shoulderY - b.headH, b.headH * 8, b.headH * 8);
    part.kit.formShade(ctx, under, path);
    ctx.restore();
    path();
    ink(ctx, 2, P.under.deep, .9, q);
    ctx.stroke();
    if (shape.hemLine) {
      ink(ctx, 1.2, shade(P.under.deep, -.12), .45, q);
      A.hemLine(ctx, b, b.headH * .05);
      ctx.stroke();
    }
  }
  /* A plate along an axis: rounded at both ends, w0 and w1 its half widths
     at the start and the end. */
  function tube(ctx, x0, y0, x1, y1, w0, w1, round) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
    ctx.quadraticCurveTo(x0 - ux * w0 * round, y0 - uy * w0 * round, x0 - nx * w0, y0 - ny * w0);
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
    ctx.quadraticCurveTo(x1 + ux * w1 * round, y1 + uy * w1 * round, x1 + nx * w1, y1 + ny * w1);
    ctx.closePath();
  }
  /* A plate filled in its metal, edged, with a lit stripe on the side the
     light falls from. */
  function plateTube(ctx, P, q, light, x0, y0, x1, y1, w0, w1, round) {
    tube(ctx, x0, y0, x1, y1, w0, w1, round);
    fillStrokeA(ctx, P.metal, P.edge, 1.2, .9, q);
    ctx.beginPath();
    ctx.moveTo(x0 + light * w0 * .45, mix(y0, y1, .1));
    ctx.lineTo(x1 + light * w1 * .45, mix(y0, y1, .9));
    ink(ctx, Math.max(1, Math.min(w0, w1) * .22), P.lit, .55, q);
    ctx.stroke();
  }

  /* ---------- surfaces ----------
     Each fills the outline path() traces with an armour's face, inside a
     box of design units, scaled to unit (a head height). */
  function ringSurface(ctx, part, P, path, box, unit) {
    path();
    ctx.fillStyle = css(P.gap);
    ctx.fill();
    meshFill(ctx, part, RINGS, P.metal, unit * .07, path);
  }
  function scaleSurface(ctx, part, P, path, box, unit) {
    path();
    ctx.fillStyle = css(P.gap);
    ctx.fill();
    meshFill(ctx, part, SCALES, P.metal, unit * .11, path);
  }
  /* Lamellar: rows of narrow lames laced across their upper part, each
     row's lower edge lapping over the next. */
  function lameSurface(ctx, part, P, path, box, unit) {
    var q = part.quality, rowH = unit * .14, lameW = unit * .075, y, x, row;
    path();
    ctx.fillStyle = css(P.metal);
    ctx.fill();
    ctx.save();
    path();
    ctx.clip();
    ctx.beginPath();
    for (y = box.y0, row = 0; y < box.y1; y += rowH, row++) {
      for (x = box.x0 + (row & 1 ? lameW / 2 : 0); x < box.x1; x += lameW) {
        ctx.moveTo(x, y + rowH * .4);
        ctx.lineTo(x, y + rowH);
      }
    }
    ink(ctx, .8, P.edge, .55, q);
    ctx.stroke();
    ctx.beginPath();
    for (y = box.y0 + rowH; y < box.y1 + rowH; y += rowH) {
      ctx.moveTo(box.x0, y);
      ctx.lineTo(box.x1, y);
    }
    ink(ctx, 1.3, P.edge, .85, q);
    ctx.stroke();
    ctx.beginPath();
    for (y = box.y0 + rowH; y < box.y1 + rowH; y += rowH) {
      ctx.moveTo(box.x0, y - unit * .016);
      ctx.lineTo(box.x1, y - unit * .016);
    }
    ink(ctx, .8, P.lit, .4, q);
    ctx.stroke();
    ctx.beginPath();
    for (y = box.y0, row = 0; y < box.y1; y += rowH, row++) {
      for (x = box.x0 + (row & 1 ? lameW / 2 : 0); x < box.x1; x += lameW) {
        ctx.moveTo(x + lameW * .2, y + rowH * .26);
        ctx.lineTo(x + lameW * .8, y + rowH * .26);
      }
    }
    ink(ctx, Math.max(.8, unit * .022), P.lace, .9, q);
    ctx.stroke();
    ctx.restore();
  }
  /* A brigandine: cloth over small plates, the rivet heads that hold them
     in rows (or, when the item's art sets no studs, the stitched rows of
     plates sewn in). */
  function coverSurface(ctx, part, P, path, box, unit) {
    var q = part.quality, rowH = unit * .1, step = unit * .085, r = unit * .017, y, x, row;
    path();
    ctx.fillStyle = css(P.cover);
    ctx.fill();
    ctx.save();
    path();
    ctx.clip();
    ctx.beginPath();
    if (P.studs) {
      for (y = box.y0 + rowH * .5, row = 0; y < box.y1; y += rowH, row++) {
        for (x = box.x0 + (row & 1 ? step / 2 : 0); x < box.x1; x += step) {
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TAU);
        }
      }
      ctx.fillStyle = css(P.rivet);
      ctx.fill();
      ink(ctx, .6, shade(P.rivet, -.5), .6, q);
      ctx.stroke();
    } else {
      for (y = box.y0 + rowH; y < box.y1; y += rowH) {
        for (x = box.x0; x < box.x1; x += step) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + step * .55, y);
        }
      }
      ink(ctx, .9, shade(P.cover, -.35), .7, q);
      ctx.stroke();
    }
    ctx.restore();
  }
  function metalRaw(P) { return P.metal; }
  function coverRaw(P) { return P.cover; }
  function edgeOf(P) { return P.edge; }
  function coverEdge(P) { return shade(P.cover, -.45); }
  function laceOf(P) { return P.lace; }

  /* ---------- coats on the figure ---------- */
  /* cut: neck (opening width against the gown's), drop and dip of the
     neckline in head units, waist and flare widths and a split skirt. */
  var CUTS = {
    mail:{ neck:1.2, drop:.02, dip:.1, waist:1.08, flare:1, split:true },
    scale:{ neck:1.25, drop:.03, dip:.13, waist:1.08, flare:1.02, split:false },
    lamellar:{ neck:1.25, drop:.03, dip:.11, waist:1.06, flare:.96, split:false },
    brigandine:{ neck:1.45, drop:.05, dip:.2, waist:1.04, flare:.98, split:false }
  };
  /* The coat from neck to hem over the under layer; finish draws its edges
     (binding, lacing, a front opening). */
  function coatFigure(cut, surface, raw, outline, finish) {
    return function (ctx, part) {
      var b = part.body, q = part.quality, P = palette(part), hh = b.headH;
      var hemY = hemOf(part), half = b.hipHalf * 1.7;
      var path = function () { ctx.beginPath(); coatOutline(ctx, b, hemY, cut); };
      restoreUnder(ctx, part, P);
      underCollar(ctx, b, hemY, cut, P, q);
      surface(ctx, part, P, path, { x0:b.cx - half, x1:b.cx + half, y0:b.shoulderY - 4,
        y1:hemY + hh * .1 }, hh);
      finishLayer(ctx, part, P, raw(P), path);
      path();
      ink(ctx, 1.6, outline(P), .9, q);
      ctx.stroke();
      if (finish) finish(ctx, part, P, b, hemY, cut);
    };
  }
  /* A hauberk's neck is a close round opening bound in leather, low enough
     for a coif's mantle to sit over; its slit is edged like its hem. */
  function mailEdges(ctx, part, P, b, hemY, cut) {
    var q = part.quality, hh = b.headH;
    neckLine(ctx, b, hemY, cut);
    ink(ctx, hh * .028, P.lace, .9, q);
    ctx.stroke();
    hemLineOf(ctx, b, hemY, cut);
    ink(ctx, hh * .022, shade(P.metal, -.3), .8, q);
    ctx.stroke();
  }
  /* Scale and lamellar coats are bound in leather at the neck and hem. */
  function boundEdges(ctx, part, P, b, hemY, cut) {
    var q = part.quality, hh = b.headH;
    neckLine(ctx, b, hemY, cut);
    ink(ctx, hh * .04, P.lace, .95, q);
    ctx.stroke();
    hemLineOf(ctx, b, hemY, cut);
    ink(ctx, hh * .04, P.lace, .95, q);
    ctx.stroke();
  }
  /* Lamellar also laces shut down the wearer's left side. */
  function lamellarEdges(ctx, part, P, b, hemY, cut) {
    var q = part.quality, hh = b.headH, x = b.cx + b.waistHalf * .78, y;
    boundEdges(ctx, part, P, b, hemY, cut);
    ctx.beginPath();
    ctx.moveTo(x, b.chestY - hh * .1);
    ctx.lineTo(x + b.hipHalf * .12, hemY - hh * .04);
    ink(ctx, 1.2, P.edge, .85, q);
    ctx.stroke();
    ctx.beginPath();
    for (y = b.chestY; y < hemY - hh * .1; y += hh * .16) {
      var t = (y - b.chestY + hh * .1) / Math.max(1, hemY - b.chestY), xx = x + b.hipHalf * .12 * t;
      ctx.moveTo(xx - hh * .035, y - hh * .03);
      ctx.lineTo(xx + hh * .035, y + hh * .03);
      ctx.moveTo(xx + hh * .035, y - hh * .03);
      ctx.lineTo(xx - hh * .035, y + hh * .03);
    }
    ink(ctx, hh * .022, P.lace, .9, q);
    ctx.stroke();
  }
  /* A brigandine opens down the front and fastens with strapped buckles. */
  function brigandineEdges(ctx, part, P, b, hemY, cut) {
    var q = part.quality, hh = b.headH, g = coatGeometry(b, hemY, cut), i, y;
    var edge = shade(P.cover, -.3);
    neckLine(ctx, b, hemY, cut);
    ink(ctx, hh * .03, edge, .9, q);
    ctx.stroke();
    hemLineOf(ctx, b, hemY, cut);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.cx, g.nY + g.dip);
    ctx.lineTo(b.cx, hemY + g.sag);
    ink(ctx, 1.4, shade(P.cover, -.5), .9, q);
    ctx.stroke();
    for (i = 0; i < 3; i++) {
      y = mix(b.chestY, mix(b.waistY, hemY, .4), i / 2);
      ctx.beginPath();
      ctx.rect(b.cx - hh * .1, y - hh * .025, hh * .2, hh * .05);
      fillStrokeA(ctx, P.lace, shade(P.lace, -.4), .8, .9, q);
      ctx.beginPath();
      ctx.rect(b.cx + hh * .02, y - hh * .035, hh * .06, hh * .07);
      ink(ctx, hh * .016, P.rivet, 1, q);
      ctx.stroke();
    }
  }

  /* ---------- sleeves on the figure ---------- */
  /* The point where the armour sleeve ends, with the arm's direction
     there (toward the hand) and its normal. */
  function armCut(b, a, reach) {
    var x0 = reach.fore ? a.elbowX : a.shoulderX, y0 = reach.fore ? a.elbowY : a.shoulderY;
    var x1 = reach.fore ? a.wristX : a.elbowX, y1 = reach.fore ? a.wristY : a.elbowY;
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len;
    return { x:mix(x0, x1, reach.t), y:mix(y0, y1, reach.t), ux:ux, uy:uy, nx:-uy, ny:ux,
      w:b.headH * .5, bow:b.headH * .07 };
  }
  /* the cut's edge, bowed a little toward the hand */
  function cutEdge(ctx, cut) {
    ctx.moveTo(cut.x + cut.nx * cut.w, cut.y + cut.ny * cut.w);
    ctx.quadraticCurveTo(cut.x + cut.ux * cut.bow, cut.y + cut.uy * cut.bow,
      cut.x - cut.nx * cut.w, cut.y - cut.ny * cut.w);
  }
  function polygonArea(points) {
    var sum = 0, i, p, q;
    for (i = 0; i < points.length; i++) {
      p = points[i]; q = points[(i + 1) % points.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return sum / 2;
  }
  /* Everything on the shoulder side of the cut. On a folded arm the
     forearm lies over the upper arm, so no straight cut divides them:
     the armour then covers everything but the forearm past the cut (all
     of it for a cut on the upper arm), which is left out as a hole wound
     the other way round. */
  function armRegion(ctx, b, cut) {
    var far = b.headH * 4, hole = cut.tube, base, i;
    ctx.beginPath();
    if (!hole) {
      cutEdge(ctx, cut);
      ctx.lineTo(cut.x - (cut.nx + cut.ux) * far, cut.y - (cut.ny + cut.uy) * far);
      ctx.lineTo(cut.x + (cut.nx - cut.ux) * far, cut.y + (cut.ny - cut.uy) * far);
      ctx.closePath();
      return;
    }
    base = cut.fore ? [{ x:cut.x - far, y:cut.y - far }, { x:cut.x + far, y:cut.y - far },
      { x:cut.x + far, y:cut.y + far }, { x:cut.x - far, y:cut.y + far }]
      : [{ x:cut.x + cut.nx * cut.w, y:cut.y + cut.ny * cut.w }, { x:cut.x - cut.nx * cut.w, y:cut.y - cut.ny * cut.w },
        { x:cut.x - (cut.nx + cut.ux) * far, y:cut.y - (cut.ny + cut.uy) * far },
        { x:cut.x + (cut.nx - cut.ux) * far, y:cut.y + (cut.ny - cut.uy) * far }];
    if (polygonArea(base) * polygonArea(hole) > 0) hole = hole.slice().reverse();
    ctx.moveTo(base[0].x, base[0].y);
    for (i = 1; i < base.length; i++) ctx.lineTo(base[i].x, base[i].y);
    ctx.closePath();
    ctx.moveTo(hole[0].x, hole[0].y);
    for (i = 1; i < hole.length; i++) ctx.lineTo(hole[i].x, hole[i].y);
    ctx.closePath();
  }
  /* The under layer's sleeve fills the whole sleeve, its cuff at the
     wrist; the armour covers it from the shoulder to the kind's cut. */
  function underSleeve(ctx, part, P, b, a, side) {
    var q = part.quality, hh = b.headH;
    var cuff = armCut(b, a, { fore:true, t:1 }), r = b.wristR * 1.04;
    var x = a.wristX - cuff.ux * hh * .085, y = a.wristY - cuff.uy * hh * .085;
    ctx.fillStyle = css(side === lightOf(part) ? P.under.base : shade(P.under.base, -.06));
    ctx.fillRect(b.cx - hh * 4, b.shoulderY - hh * 2, hh * 8, hh * 9);
    ctx.beginPath();
    ctx.moveTo(x + cuff.nx * r, y + cuff.ny * r);
    ctx.quadraticCurveTo(x + cuff.ux * hh * .04, y + cuff.uy * hh * .04, x - cuff.nx * r, y - cuff.ny * r);
    ink(ctx, 1.15, P.under.deep, .6, q);
    ctx.stroke();
  }
  function coatSleeves(surface, raw, edge) {
    return function (ctx, part) {
      var A = anatomy();
      if (!A) return;
      var b = part.body, side = part.side === -1 ? -1 : 1, q = part.quality, P = palette(part), hh = b.headH;
      var a = A.armPoints(b, side), reach = sleeveReach(part);
      underSleeve(ctx, part, P, b, a, side);
      if (!reach) {
        finishLayer(ctx, part, P, P.under.base, function () { A.sleevePath(ctx, b, side); });
        return;
      }
      var cut = armCut(b, a, reach), region = function () { armRegion(ctx, b, cut); };
      cut.fore = !!reach.fore;
      cut.tube = typeof A.foreTube === 'function' ? A.foreTube(b, side, reach.fore ? reach.t : 0, 1) : null;
      var xs = [a.shoulderX, a.elbowX, a.wristX], ys = [a.shoulderY, a.elbowY, a.wristY];
      surface(ctx, part, P, region, { x0:Math.min.apply(null, xs) - hh * .5,
        x1:Math.max.apply(null, xs) + hh * .5, y0:Math.min.apply(null, ys) - hh * .5,
        y1:Math.max.apply(null, ys) + hh * .3 }, hh);
      finishLayer(ctx, part, P, raw(P), region);
      /* on a folded arm the edge stays on its own segment: across the
         forearm for a forearm cut, off the forearm for an upper arm cut */
      var whole = cut.tube ? A.foreTube(b, side, 0, 1) : null, i;
      if (whole) {
        ctx.save();
        if (cut.fore) {
          ctx.beginPath();
          ctx.moveTo(whole[0].x, whole[0].y);
          for (i = 1; i < whole.length; i++) ctx.lineTo(whole[i].x, whole[i].y);
          ctx.closePath();
        } else {
          armRegion(ctx, b, { fore:true, x:cut.x, y:cut.y, tube:whole });
        }
        ctx.clip();
      }
      ctx.beginPath();
      cutEdge(ctx, cut);
      ink(ctx, hh * edge.width, edge.colour(P), .9, q);
      ctx.stroke();
      if (whole) ctx.restore();
    };
  }

  /* ---------- plate on the figure ---------- */
  function cuirassOutline(ctx, b) {
    var cx = b.cx, hh = b.headH, nX = b.shoulderHalf * .34 * 1.4, nY = b.shoulderY - 4 + hh * .05;
    var ch = b.chestHalf * 1.02, wh = b.waistHalf * 1.05;
    mirrored(ctx, cx, [nX, nY], [
      [b.shoulderHalf * .75, b.shoulderY + hh * .01, b.shoulderHalf * .88, b.shoulderY + hh * .08,
        b.shoulderHalf * .86, b.shoulderY + hh * .15],
      [ch * 1.02, b.chestY - hh * .1, ch, b.chestY + hh * .1, ch * .98, mix(b.chestY, b.waistY, .45)],
      [ch * .96, b.waistY - hh * .12, wh, b.waistY - hh * .05, wh, b.waistY + hh * .03]
    ], function () {
      ctx.quadraticCurveTo(cx, b.waistY + hh * .15, cx + wh, b.waistY + hh * .03);
    }, hh * .1);
  }
  function fauldOf(b) { return b.hipY + b.headH * .06; }
  function fauldOutline(ctx, b) {
    var cx = b.cx, hh = b.headH, fauld = fauldOf(b), top = b.waistHalf * 1.07, bot = b.hipHalf * 1.16;
    ctx.moveTo(cx - top, b.waistY);
    ctx.lineTo(cx + top, b.waistY);
    ctx.lineTo(cx + bot, fauld + hh * .06);
    ctx.quadraticCurveTo(cx, fauld + hh * .14, cx - bot, fauld + hh * .06);
    ctx.closePath();
  }
  /* The legs' harness: cuisse, poleyn with its side wing, and greave, as
     separate plates; drawn where the under layer leaves the legs bare. */
  function plateLeg(ctx, part, P, side) {
    var b = part.body, q = part.quality, hh = b.headH, cx = b.cx, light = lightOf(part);
    var xh = cx + side * b.stance, xa = cx + side * b.stance * .92, knee = b.kneeY;
    plateTube(ctx, P, q, light, xh, b.hipY + hh * .24, xh, knee - hh * .1,
      b.legTop * .92, b.legKnee * 1.04, .5);
    plateTube(ctx, P, q, light, xh, knee + hh * .08, xa, b.ankleY - hh * .02,
      b.legKnee * .98, b.legAnkle * 1.18, .3);
    ctx.beginPath();
    ctx.moveTo(xh + side * b.legKnee * .5, knee - hh * .07);
    ctx.quadraticCurveTo(xh + side * b.legKnee * 1.8, knee, xh + side * b.legKnee * .5, knee + hh * .09);
    ctx.closePath();
    fillStrokeA(ctx, shade(P.metal, -.06), P.edge, 1.1, .9, q);
    ctx.beginPath();
    ctx.ellipse(xh, knee, b.legKnee * 1.1, hh * .11, 0, 0, TAU);
    fillStrokeA(ctx, P.metal, P.edge, 1.2, .9, q);
    ctx.beginPath();
    ctx.arc(xh + light * b.legKnee * .3, knee - hh * .02, b.legKnee * .4, Math.PI * 1.1, Math.PI * 1.7);
    ink(ctx, 1, P.lit, .6, q);
    ctx.stroke();
  }
  function plateFigure(ctx, part) {
    var b = part.body, q = part.quality, P = palette(part), hh = b.headH, cx = b.cx;
    var light = lightOf(part), fauld = fauldOf(b), i, side, top, bot, h0, h1, lh, x, w0, w1;
    restoreUnder(ctx, part, P);
    if (!b.floorLength) {
      plateLeg(ctx, part, P, -1);
      plateLeg(ctx, part, P, 1);
    }
    /* the haubergeon's mail skirt shows below the fauld */
    var skirt = function () {
      ctx.beginPath();
      ctx.moveTo(cx - b.hipHalf * 1.05, fauld - hh * .04);
      ctx.lineTo(cx + b.hipHalf * 1.05, fauld - hh * .04);
      ctx.lineTo(cx + b.hipHalf, fauld + hh * .16);
      ctx.quadraticCurveTo(cx, fauld + hh * .22, cx - b.hipHalf, fauld + hh * .16);
      ctx.closePath();
    };
    ringSurface(ctx, part, P, skirt, null, hh);
    skirt();
    ink(ctx, 1.1, P.edge, .8, q);
    ctx.stroke();
    /* tassets hang over the thighs from the lowest lame of the fauld */
    for (side = -1; side <= 1; side += 2) {
      x = cx + side * b.hipHalf * .5;
      w0 = b.hipHalf * .3; w1 = b.hipHalf * .36;
      top = fauld - hh * .05; bot = fauld + hh * .32;
      ctx.beginPath();
      ctx.moveTo(x - w0, top);
      ctx.lineTo(x + w0, top);
      ctx.lineTo(x + w1, bot - hh * .06);
      ctx.quadraticCurveTo(x, bot + hh * .06, x - w1, bot - hh * .06);
      ctx.closePath();
      fillStrokeA(ctx, side === light ? P.metal : shade(P.metal, -.08), P.edge, 1.2, .9, q);
      ctx.beginPath();
      ctx.moveTo(x - w1, mix(top, bot, .5));
      ctx.quadraticCurveTo(x, mix(top, bot, .5) + hh * .05, x + w1, mix(top, bot, .5));
      ink(ctx, 1, P.edge, .8, q);
      ctx.stroke();
    }
    /* the fauld's hooped lames, each lapping the one below */
    lh = (fauld - b.waistY) / 3;
    for (i = 2; i >= 0; i--) {
      top = b.waistY + lh * i;
      bot = top + lh * 1.25;
      h0 = mix(b.waistHalf * 1.07, b.hipHalf * 1.14, i / 3);
      h1 = mix(b.waistHalf * 1.07, b.hipHalf * 1.14, (i + 1.25) / 3);
      ctx.beginPath();
      ctx.moveTo(cx - h0, top);
      ctx.quadraticCurveTo(cx, top + hh * .08, cx + h0, top);
      ctx.lineTo(cx + h1, bot);
      ctx.quadraticCurveTo(cx, bot + hh * .08, cx - h1, bot);
      ctx.closePath();
      fillStrokeA(ctx, P.metal, P.edge, 1.2, .9, q);
      ctx.beginPath();
      ctx.moveTo(cx - h0 * .94, top + hh * .025);
      ctx.quadraticCurveTo(cx, top + hh * .1, cx + h0 * .94, top + hh * .025);
      ink(ctx, .9, P.lit, .5, q);
      ctx.stroke();
    }
    /* the mail standard about the neck, worn under the breastplate */
    var n0 = b.shoulderHalf * .34, y0 = b.shoulderY - 4, n1 = n0 * 1.55;
    var standard = function () {
      ctx.beginPath();
      ctx.moveTo(cx - n1, y0 + hh * .05);
      ctx.quadraticCurveTo(cx, y0 + hh * .26, cx + n1, y0 + hh * .05);
      ctx.lineTo(cx + n0 * .96, y0 - hh * .02);
      ctx.quadraticCurveTo(cx, y0 + hh * .08, cx - n0 * .96, y0 - hh * .02);
      ctx.closePath();
    };
    ringSurface(ctx, part, P, standard, null, hh);
    /* the breastplate: a medial ridge, a lit swell and a rolled neck */
    var cuirass = function () { ctx.beginPath(); cuirassOutline(ctx, b); };
    cuirass();
    fillStrokeA(ctx, P.metal, P.edge, 1.4, .9, q);
    ctx.save();
    cuirass();
    ctx.clip();
    E.fEll(ctx, cx + light * b.chestHalf * .45, b.chestY, b.chestHalf * .2, hh * .34, P.lit, .35);
    ctx.beginPath();
    ctx.moveTo(cx, b.shoulderY + hh * .12);
    ctx.lineTo(cx, b.waistY + hh * .14);
    ink(ctx, 1, P.edge, .7, q);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + light * hh * .02, b.shoulderY + hh * .14);
    ctx.lineTo(cx + light * hh * .02, b.waistY + hh * .1);
    ink(ctx, 1, P.lit, .55, q);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(cx - n0 * 1.4, y0 + hh * .05);
    ctx.quadraticCurveTo(cx, y0 + hh * .15, cx + n0 * 1.4, y0 + hh * .05);
    ink(ctx, hh * .035, shade(P.metal, .12), 1, q);
    ctx.stroke();
    ink(ctx, 1, P.edge, .8, q);
    ctx.stroke();
    /* pauldron caps over the shoulders; the sleeves carry them on down */
    for (side = -1; side <= 1; side += 2) {
      var px0 = cx + side * b.shoulderHalf * .5, px1 = cx + side * b.shoulderHalf * 1.04;
      for (i = 2; i >= 0; i--) {
        top = b.shoulderY - hh * .02 + i * hh * .09;
        ctx.beginPath();
        ctx.moveTo(px0 + side * i * hh * .05, top + hh * .02);
        ctx.quadraticCurveTo(mix(px0, px1, .55), top - hh * .06, px1, top + hh * .06);
        ctx.lineTo(px1 - side * hh * .02, top + hh * .16);
        ctx.quadraticCurveTo(mix(px0, px1, .6), top + hh * .07, px0 + side * (i + 1) * hh * .05, top + hh * .12);
        ctx.closePath();
        fillStrokeA(ctx, side === light ? P.metal : shade(P.metal, -.08), P.edge, 1.1, .9, q);
      }
    }
    finishLayer(ctx, part, P, P.metal, function () {
      ctx.beginPath();
      cuirassOutline(ctx, b);
      fauldOutline(ctx, b);
    });
  }
  /* Plate arms: pauldron lames over the shoulder, rerebrace, couter with
     its wing and vambrace, the arming doublet showing at the joints. */
  function plateSleeves(ctx, part) {
    var A = anatomy();
    if (!A) return;
    var b = part.body, side = part.side === -1 ? -1 : 1, q = part.quality, P = palette(part);
    var hh = b.headH, a = A.armPoints(b, side), light = lightOf(part), i, y;
    var sx = a.shoulderX, sy = a.shoulderY, ex = a.elbowX, ey = a.elbowY, wx = a.wristX, wy = a.wristY;
    ctx.fillStyle = css(shade(P.under.base, -.12));
    ctx.fillRect(b.cx - hh * 4, b.shoulderY - hh, hh * 8, hh * 8);
    plateTube(ctx, P, q, light, mix(ex, wx, .16), mix(ey, wy, .16), mix(ex, wx, .97), mix(ey, wy, .97),
      b.armR * .8, b.wristR * 1.12, .25);
    plateTube(ctx, P, q, light, mix(sx, ex, .3), mix(sy, ey, .3), mix(sx, ex, .86), mix(sy, ey, .86),
      b.armR * .88, b.armR * .82, .25);
    ctx.beginPath();
    ctx.moveTo(ex + side * b.armR * .5, ey - hh * .06);
    ctx.quadraticCurveTo(ex + side * b.armR * 1.7, ey + hh * .02, ex + side * b.armR * .5, ey + hh * .08);
    ctx.closePath();
    fillStrokeA(ctx, shade(P.metal, -.06), P.edge, 1.1, .9, q);
    ctx.beginPath();
    ctx.ellipse(ex, ey, b.armR * .95, hh * .08, 0, 0, TAU);
    fillStrokeA(ctx, P.metal, P.edge, 1.2, .9, q);
    for (i = 2; i >= 0; i--) {
      y = sy - hh * .04 + i * hh * .085;
      ctx.beginPath();
      ctx.moveTo(sx - b.armR * 1.5, y);
      ctx.quadraticCurveTo(sx, y - hh * .08, sx + b.armR * 1.5, y);
      ctx.lineTo(sx + b.armR * 1.5, y + hh * .11);
      ctx.quadraticCurveTo(sx, y + hh * .03, sx - b.armR * 1.5, y + hh * .11);
      ctx.closePath();
      fillStrokeA(ctx, side === light ? P.metal : shade(P.metal, -.08), P.edge, 1.1, .9, q);
    }
    finishLayer(ctx, part, P, P.metal, function () { A.sleevePath(ctx, b, side); });
  }

  /* ---------- the bust ---------- */
  function bustBand(f) {
    return { x:f.throatX, y:f.collarY, s:f.shoulderHalf, n:f.neckBaseW,
      h:Math.max(8, BUST_BOTTOM - f.collarY), unit:Math.max(8, f.chinBottom - f.top) };
  }
  /* the same torso outline js/portrait.js fills */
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
  function bustNeckline(ctx, B, depth) {
    ctx.beginPath();
    ctx.moveTo(B.x - B.n * 1.32, B.y + 1);
    ctx.quadraticCurveTo(B.x, B.y + B.h * depth, B.x + B.n * 1.32, B.y + 1);
  }
  /* the under layer's collar inside the armour's neck opening */
  function bustCollar(ctx, B, depth, P, q) {
    ctx.beginPath();
    ctx.moveTo(B.x - B.n * 1.32, B.y + 1);
    ctx.quadraticCurveTo(B.x, B.y + B.h * depth, B.x + B.n * 1.32, B.y + 1);
    ctx.lineTo(B.x + B.n * .95, B.y - 2);
    ctx.quadraticCurveTo(B.x, B.y + B.h * depth * .45, B.x - B.n * .95, B.y - 2);
    ctx.closePath();
    fillStrokeA(ctx, P.under.base, P.under.deep, 1.2, .8, q);
  }
  function bustPainter(surface, raw, depth, binding, extra) {
    return function (ctx, part) {
      var f = part.face;
      if (!f) return;
      var q = part.quality || {}, P = palette(part), B = bustBand(f);
      var torso = function () { torsoPath(ctx, f); };
      ctx.save();
      torso();
      ctx.clip();
      if (q.icon) {
        torso();
        ctx.fillStyle = css(raw(P));
        ctx.fill();
      } else {
        surface(ctx, part, P, torso, { x0:B.x - B.s - 32, x1:B.x + B.s + 32, y0:B.y - 4,
          y1:BUST_BOTTOM + 4 }, B.unit * .8);
        if (extra) extra(ctx, part, P, B, q);
      }
      bustCollar(ctx, B, depth, P, q);
      ctx.restore();
      finishLayer(ctx, part, P, raw(P), torso);
      if (!q.icon) {
        bustNeckline(ctx, B, depth);
        ink(ctx, Math.max(1, B.unit * binding.width), binding.colour(P), .9, q);
        ctx.stroke();
      }
    };
  }
  function brigandineBust(ctx, part, P, B, q) {
    ctx.beginPath();
    ctx.moveTo(B.x, B.y + B.h * .3);
    ctx.lineTo(B.x, BUST_BOTTOM);
    ink(ctx, Math.max(1, B.unit * .012), shade(P.cover, -.5), .9, q);
    ctx.stroke();
    var y = B.y + B.h * .65;
    ctx.beginPath();
    ctx.rect(B.x - B.unit * .09, y - B.unit * .022, B.unit * .18, B.unit * .044);
    fillStrokeA(ctx, P.lace, shade(P.lace, -.4), .8, .9, q);
    ctx.beginPath();
    ctx.rect(B.x + B.unit * .02, y - B.unit * .03, B.unit * .055, B.unit * .06);
    ink(ctx, Math.max(1, B.unit * .014), P.rivet, 1, q);
    ctx.stroke();
  }
  /* Plate at the bust: the mail standard at the neck, the breastplate's
     ridge and swell, and pauldron lames over each shoulder. */
  function plateBust(ctx, part) {
    var f = part.face;
    if (!f) return;
    var q = part.quality || {}, P = palette(part), B = bustBand(f), light = lightOf(part);
    var torso = function () { torsoPath(ctx, f); }, side, i, y;
    ctx.save();
    torso();
    ctx.clip();
    torso();
    ctx.fillStyle = css(P.metal);
    ctx.fill();
    if (!q.icon) {
      var standard = function () {
        ctx.beginPath();
        ctx.moveTo(B.x - B.n * 1.9, B.y + 2);
        ctx.quadraticCurveTo(B.x, B.y + B.h * .5, B.x + B.n * 1.9, B.y + 2);
        ctx.lineTo(B.x + B.n, B.y - 4);
        ctx.quadraticCurveTo(B.x, B.y + B.h * .12, B.x - B.n, B.y - 4);
        ctx.closePath();
      };
      ringSurface(ctx, part, P, standard, null, B.unit * .75);
      E.fEll(ctx, B.x + light * B.s * .45, B.y + B.h * .8, B.s * .22, B.h * .5, P.lit, .35);
      ctx.beginPath();
      ctx.moveTo(B.x, B.y + B.h * .42);
      ctx.lineTo(B.x, BUST_BOTTOM);
      ink(ctx, Math.max(1, B.unit * .01), P.edge, .7, q);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(B.x - B.n * 1.9, B.y + 2);
      ctx.quadraticCurveTo(B.x, B.y + B.h * .5, B.x + B.n * 1.9, B.y + 2);
      ink(ctx, Math.max(1.2, B.unit * .03), shade(P.metal, .12), 1, q);
      ctx.stroke();
      ink(ctx, 1, P.edge, .8, q);
      ctx.stroke();
      for (side = -1; side <= 1; side += 2) {
        for (i = 2; i >= 0; i--) {
          y = B.y + B.h * (.05 + i * .18);
          ctx.beginPath();
          ctx.moveTo(B.x + side * B.s * .45, y);
          ctx.quadraticCurveTo(B.x + side * B.s * .95, y - B.h * .3, B.x + side * (B.s + 26), y + B.h * .1);
          ctx.lineTo(B.x + side * (B.s + 26), y + B.h * .32);
          ctx.quadraticCurveTo(B.x + side * B.s * .95, y + B.h * .02, B.x + side * B.s * .5, y + B.h * .22);
          ctx.closePath();
          fillStrokeA(ctx, side === light ? P.metal : shade(P.metal, -.08), P.edge, 1.2, .9, q);
        }
      }
    }
    ctx.restore();
    finishLayer(ctx, part, P, P.metal, torso);
  }

  /* ---------- armoured feet ---------- */
  /* Mail chausses cover the leg and the foot, gartered below the knee and
     strapped under a leather sole. */
  function chaussesFigure(ctx, part) {
    var A = anatomy();
    if (!A) return;
    var b = part.body, q = part.quality, P = palette(part), hh = b.headH, light = lightOf(part), side;
    /* the legs and the feet trace in opposite turns, so each pair fills
       apart and the ankle, where they overlap, is not left open */
    var legs = function () {
      joined(ctx, [function (pen) { A.legPath(pen, b, -1); }, function (pen) { A.legPath(pen, b, 1); }]);
    };
    var feet = function () {
      joined(ctx, [function (pen) { A.shoePath(pen, b, -1); }, function (pen) { A.shoePath(pen, b, 1); }]);
    };
    ringSurface(ctx, part, P, legs, null, hh * .93);
    ringSurface(ctx, part, P, feet, null, hh * .93);
    finishLayer(ctx, part, P, P.metal, legs);
    ctx.save();
    ctx.globalAlpha = .28;
    A.legPath(ctx, b, -light);
    ctx.fillStyle = css(P.edge);
    ctx.fill();
    ctx.restore();
    for (side = -1; side <= 1; side += 2) {
      var x = b.cx + side * b.stance, sx = b.cx + side * b.stance * .95, y = b.kneeY + hh * .14;
      A.legPath(ctx, b, side);
      ink(ctx, 1.4, P.edge, .9, q);
      ctx.stroke();
      A.shoePath(ctx, b, side);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - b.legKnee * 1.05, y - hh * .02);
      ctx.quadraticCurveTo(x, y + hh * .03, x + b.legKnee * 1.05, y - hh * .02);
      ink(ctx, hh * .035, P.lace, .95, q);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx - side * b.shoeW * .8, b.soleY - 1);
      ctx.lineTo(sx + side * b.shoeW * 1.05, b.soleY - 1);
      ink(ctx, hh * .03, P.lace, .95, q);
      ctx.stroke();
    }
  }
  function sabatonPath(ctx, b, side) {
    var x = b.cx + side * b.stance * .95, top = b.soleY - b.shoeH * 1.25;
    var inner = x - side * b.shoeW * .82, toe = x + side * b.shoeW * 1.5;
    ctx.beginPath();
    ctx.moveTo(inner, top + b.shoeH * .1);
    ctx.quadraticCurveTo(x, top - b.shoeH * .1, x + side * b.shoeW * .55, top + b.shoeH * .22);
    ctx.bezierCurveTo(x + side * b.shoeW * 1.1, top + b.shoeH * .62, toe, b.soleY - b.shoeH * .3,
      toe, b.soleY - b.shoeH * .06);
    ctx.lineTo(inner - side * b.shoeW * .06, b.soleY);
    ctx.quadraticCurveTo(inner - side * b.shoeW * .16, b.soleY - b.shoeH * .5, inner, top + b.shoeH * .1);
    ctx.closePath();
  }
  /* Sabatons: the foot covered in overlapping lames from the ankle to the
     toe, over the hose. */
  function sabatonsFigure(ctx, part) {
    var b = part.body, q = part.quality, P = palette(part), light = lightOf(part), side, i, r;
    for (side = -1; side <= 1; side += 2) {
      var ax = b.cx + side * b.stance * .92, ay = b.soleY - b.shoeH * 1.45;
      sabatonPath(ctx, b, side);
      fillStrokeA(ctx, side === light ? P.metal : shade(P.metal, -.1), P.edge, 1.4, .9, q);
      ctx.save();
      sabatonPath(ctx, b, side);
      ctx.clip();
      for (i = 1; i <= 4; i++) {
        r = b.shoeH * (.42 + i * .3);
        ctx.beginPath();
        ctx.arc(ax, ay, r, 0, Math.PI);
        ink(ctx, 1.2, P.edge, .85, q);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ax, ay, r + b.shoeH * .07, 0, Math.PI);
        ink(ctx, .9, P.lit, .5, q);
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(ax, b.soleY - b.shoeH * 1.2, b.legAnkle * 1.2, b.shoeH * .2, 0, 0, TAU);
      fillStrokeA(ctx, P.metal, P.edge, 1.2, .9, q);
    }
    finishLayer(ctx, part, P, P.metal, function () {
      joined(ctx, [function (pen) { sabatonPath(pen, b, -1); }, function (pen) { sabatonPath(pen, b, 1); }]);
    });
  }

  /* ---------- item pictures ----------
     The kinds the built-in item painter lacks, in its design space of
     about -50 to 50, from the colours drawItemArt resolved (metal, base,
     accent, polish). Below about six device pixels to ten design units the
     texture is left out so the silhouette reads. */
  var ICON_INK = '#241d18';
  function iconFine(ctx) {
    var px = 1, m, det;
    if (ctx.getTransform) {
      m = ctx.getTransform();
      det = Math.abs(m.a * m.d - m.b * m.c);
      if (det > 0) px = Math.sqrt(det);
    }
    return px >= .6;
  }
  function iconCoat(ctx) {
    ctx.beginPath();
    ctx.moveTo(-30, -25); ctx.lineTo(-17, -36); ctx.lineTo(0, -28);
    ctx.lineTo(17, -36); ctx.lineTo(30, -25); ctx.lineTo(23, 34);
    ctx.lineTo(-23, 34); ctx.closePath();
  }
  function scaleIcon(ctx, part) {
    var c = part.colors, x, y, row;
    ctx.fillStyle = c.metal;
    iconCoat(ctx); ctx.fill(); ctx.stroke();
    if (iconFine(ctx)) {
      ctx.save();
      iconCoat(ctx); ctx.clip();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#505d65';
      for (row = 10, y = 34; y > -42; y -= 7, row--) {
        for (x = -33 + (row & 1 ? 4 : 0); x < 36; x += 8) {
          ctx.beginPath();
          ctx.moveTo(x - 4, y); ctx.lineTo(x - 4, y + 5);
          ctx.arc(x, y + 5, 4, Math.PI, 0, true);
          ctx.lineTo(x + 4, y); ctx.closePath();
          ctx.fillStyle = c.metal; ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.strokeStyle = c.base; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-17, -33); ctx.lineTo(0, -25); ctx.lineTo(17, -33);
    ctx.moveTo(-23, 32); ctx.lineTo(23, 32); ctx.stroke();
    ctx.strokeStyle = ICON_INK; ctx.lineWidth = 2.2;
    iconCoat(ctx); ctx.stroke();
  }
  function brigandineIcon(ctx, part) {
    var c = part.colors, studs = !!(part.item && part.item.art && part.item.art.studs), x, y;
    function vest() {
      ctx.beginPath();
      ctx.moveTo(-27, -24); ctx.lineTo(-16, -35); ctx.lineTo(-7, -30);
      ctx.lineTo(7, -30); ctx.lineTo(16, -35); ctx.lineTo(27, -24);
      ctx.lineTo(24, 26); ctx.quadraticCurveTo(0, 33, -24, 26); ctx.closePath();
    }
    ctx.fillStyle = c.base;
    vest(); ctx.fill(); ctx.stroke();
    ctx.save();
    vest(); ctx.clip();
    if (studs) {
      ctx.fillStyle = c.metal;
      for (y = -20; y <= 26; y += 8) {
        for (x = -21; x <= 21; x += 7) {
          if (Math.abs(x) < 3) continue;
          ctx.beginPath(); ctx.arc(x, y, 1.9, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = 'rgba(36,29,24,.55)'; ctx.lineWidth = 1.2;
      for (y = -16; y <= 26; y += 8) {
        ctx.beginPath(); ctx.moveTo(-26, y); ctx.lineTo(26, y); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.strokeStyle = ICON_INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 31); ctx.stroke();
    [-12, 2, 16].forEach(function (yy) {
      ctx.fillStyle = c.accent;
      ctx.fillRect(-7, yy - 2, 14, 4); ctx.strokeRect(-7, yy - 2, 14, 4);
      ctx.strokeStyle = c.metal; ctx.lineWidth = 1.4; ctx.strokeRect(1, yy - 3.5, 4, 7);
      ctx.strokeStyle = ICON_INK; ctx.lineWidth = 1.6;
    });
    ctx.lineWidth = 2.2;
    vest(); ctx.stroke();
  }
  function chaussesIcon(ctx, part) {
    var c = part.colors, fine = iconFine(ctx), s;
    function leg(sd) {
      ctx.beginPath();
      ctx.moveTo(sd * 5, -46); ctx.lineTo(sd * 23, -46);
      ctx.quadraticCurveTo(sd * 25, -8, sd * 22, 16);
      ctx.quadraticCurveTo(sd * 30, 22, sd * 38, 28);
      ctx.quadraticCurveTo(sd * 38, 35, sd * 28, 35);
      ctx.lineTo(sd * 9, 34);
      ctx.quadraticCurveTo(sd * 6, 24, sd * 8, 14);
      ctx.quadraticCurveTo(sd * 4, -10, sd * 5, -46);
      ctx.closePath();
    }
    for (s = -1; s <= 1; s += 2) {
      ctx.fillStyle = c.metal;
      leg(s); ctx.fill(); ctx.stroke();
      if (fine) {
        ctx.save(); leg(s); ctx.clip();
        ctx.strokeStyle = '#53616a'; ctx.lineWidth = .8;
        for (var y = -44, row = 0; y < 36; y += 3.5, row++) {
          for (var x = s * 4 + (row & 1 ? 2 : 0) - 40; x < 40; x += 4) {
            ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI); ctx.stroke();
          }
        }
        ctx.restore();
      }
      ctx.strokeStyle = c.base; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(s * 5, -6); ctx.lineTo(s * 24, -6);
      ctx.moveTo(s * 9, 34); ctx.lineTo(s * 30, 34); ctx.stroke();
      ctx.strokeStyle = ICON_INK; ctx.lineWidth = 2.2;
      leg(s); ctx.stroke();
    }
  }
  function sabatonsIcon(ctx, part) {
    var c = part.colors, s, i;
    function foot(sd) {
      ctx.beginPath();
      ctx.moveTo(sd * 6, -18);
      ctx.quadraticCurveTo(sd * 15, -26, sd * 22, -16);
      ctx.bezierCurveTo(sd * 30, -2, sd * 44, 18, sd * 46, 30);
      ctx.lineTo(sd * 6, 30);
      ctx.quadraticCurveTo(sd * 3, 6, sd * 6, -18);
      ctx.closePath();
    }
    for (s = -1; s <= 1; s += 2) {
      ctx.fillStyle = c.metal;
      foot(s); ctx.fill(); ctx.stroke();
      ctx.save(); foot(s); ctx.clip();
      ctx.lineWidth = 1.5;
      for (i = 1; i <= 4; i++) {
        ctx.strokeStyle = ICON_INK;
        ctx.beginPath(); ctx.arc(s * 12, -26, 10 + i * 9, 0, Math.PI); ctx.stroke();
        ctx.strokeStyle = c.polish;
        ctx.beginPath(); ctx.arc(s * 12, -26, 12 + i * 9, Math.PI * .1, Math.PI * .9); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = ICON_INK; ctx.lineWidth = 2.2;
      foot(s); ctx.stroke();
      ctx.fillStyle = c.metal;
      ctx.beginPath(); ctx.ellipse(s * 13, -20, 9, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  /* ---------- registration ---------- */
  var RING_EDGE = { width:.03, colour:laceOf }, SCALE_EDGE = { width:.04, colour:laceOf };
  var COVER_EDGE = { width:.03, colour:coverEdge };
  /* Painters by declared kind, registered in this order. */
  var ARMOUR = {
    mail:{
      figure:coatFigure(CUTS.mail, ringSurface, metalRaw, edgeOf, mailEdges),
      sleeves:coatSleeves(ringSurface, metalRaw, RING_EDGE),
      shoulders:bustPainter(ringSurface, metalRaw, .22, { width:.022, colour:laceOf })
    },
    scale:{
      figure:coatFigure(CUTS.scale, scaleSurface, metalRaw, edgeOf, boundEdges),
      sleeves:coatSleeves(scaleSurface, metalRaw, SCALE_EDGE),
      shoulders:bustPainter(scaleSurface, metalRaw, .3, { width:.035, colour:laceOf })
    },
    lamellar:{
      figure:coatFigure(CUTS.lamellar, lameSurface, metalRaw, edgeOf, lamellarEdges),
      sleeves:coatSleeves(lameSurface, metalRaw, SCALE_EDGE),
      shoulders:bustPainter(lameSurface, metalRaw, .28, { width:.032, colour:laceOf })
    },
    brigandine:{
      figure:coatFigure(CUTS.brigandine, coverSurface, coverRaw, coverEdge, brigandineEdges),
      sleeves:coatSleeves(coverSurface, coverRaw, COVER_EDGE),
      shoulders:bustPainter(coverSurface, coverRaw, .42, { width:.026, colour:coverEdge }, brigandineBust)
    },
    plate:{ figure:plateFigure, sleeves:plateSleeves, shoulders:plateBust },
    mailChausses:{ figure:chaussesFigure },
    sabatons:{ figure:sabatonsFigure }
  };
  /* Item pictures for the kinds the built-in item painter lacks. */
  var ART = { scale:scaleIcon, brigandine:brigandineIcon, mailChausses:chaussesIcon, sabatons:sabatonsIcon };
  Object.keys(ARMOUR).forEach(function (id) {
    if (FB.figureKinds && FB.figureKinds.get(id) && !figure.get('bodyKind', id)) {
      figure.register('bodyKind', id, ARMOUR[id]);
    }
  });
  Object.keys(ART).forEach(function (id) {
    if (shapes.get('itemArt', id)) return;
    shapes.register('itemArt', id, { paint:ART[id], label:function () { return FB.figureKinds.label(id); } });
  });

  /* The tile cache clears with the portrait cache. */
  var clearPortraitCache = FB.clearPortraitCache;
  if (typeof clearPortraitCache === 'function') {
    FB.clearPortraitCache = function () {
      clearTiles();
      return clearPortraitCache.apply(this, arguments);
    };
  }
  /* Read-only diagnostics of the painters and their tile cache. */
  FB.portraitArmour = {
    kinds:function () { return Object.keys(ARMOUR); },
    tiles:function () { return tileOrder.map(function (key) { return tiles[key]; }); },
    tileKeys:function () { return tileOrder.slice(); },
    tilesBuilt:function () { return tilesBuilt; },
    clearTiles:clearTiles
  };
  /* ===== end armour painters ===== */
})();
