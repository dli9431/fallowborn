/* Fallowborn: painters for the declared cloak and glove kinds
   (FBDATA.figureKinds, the cloak and glove kinds block). Loaded after
   js/portrait.js. A cloak registers through
   FB.portraitShapes.figure.register('cloak', id, entry) with its back,
   front and shoulders painters; gloves register in the gloves table with a
   hands painter. A kind with no painter draws nothing. Every painter calls
   the kit's formShade, variation and finish hooks.
   docs/designs/characters.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  var E = FB.portraitFigureBridge;
  if (!figure || !E) return;
  /* ===== Figures and garments: cloak and glove painters =====
     Cloaks. A cloak has three painters: back (behind the body and, on the
     bust, behind the shoulders), front (over the figure's body layers and
     under its sleeves) and shoulders (the bust's drape over the torso).
     The front and shoulders painters share one drawing, so a bust shows
     the same cut as the figure. A cut is a record of the CLOAKS table
     (spread, hem sag, opening, folds, fur, hood, tablion and clasp), keyed
     by the declared kind it dresses; the declared record's silhouette sets
     the length. The clasp is drawn in the item's metal.
     Gloves. The hands painter draws both hands: the gloved hand in the
     hand form of the pose record (relaxed, fist, open, clasped, onBelt,
     onHilt or holding) and, for a one-handed glove, the other hand bare
     in the same form. Fur, mail and wool are drawn from small cached
     tiles, never stroked per figure. Painting is a pure read: no RNG and
     no state; the tiles depend only on their colour. */
  var GOLD = E.GOLD, BUST_BOTTOM = 296, BUST_VISIBLE = 280;

  /* ----- shared helpers ----- */
  function validRgb(color) {
    return Array.isArray(color) && color.length === 3 && color.every(function (v) {
      return typeof v === 'number' && isFinite(v);
    });
  }
  /* The worn item when it is the very kind being painted; an unrelated
     body item never recolours a cloak or gloves. */
  function ownItem(part) {
    var item = part.item;
    return item && item.art && item.art.kind === part.kind ? item : null;
  }
  function artRgb(item, keys, salt) {
    return item ? E.hexToRgbV2(E.pickArt(item, keys, null, salt)) : null;
  }
  function fineDetail(part) {
    return !part.quality || part.quality.fine !== false;
  }
  /* The variation and finish hooks decorate the clipped painter. */
  function decorate(ctx, part) {
    E.decorate(ctx, part, part.kit.variation(part));
    E.decorate(ctx, part, part.kit.finish(part));
  }
  function lengthOf(kind) {
    var record = E.figureKind(kind);
    return record && record.silhouette ? record.silhouette.length : '';
  }

  /* Small tiles, drawn once per colour and filled as patterns. */
  var TILES = {}, TILE_ORDER = [], TILE_LIMIT = 32;
  var FUR_TICKS = [[1,1],[6,2],[3,5],[9,6],[1,9],[6,10],[10,10]];
  function tile(key, size, draw) {
    if (TILES[key]) return TILES[key];
    if (typeof document === 'undefined') return null;
    var canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    var c = canvas.getContext('2d');
    if (!c) return null;
    draw(c, size);
    if (TILE_ORDER.length >= TILE_LIMIT) delete TILES[TILE_ORDER.shift()];
    TILES[key] = canvas; TILE_ORDER.push(key);
    return canvas;
  }
  function furPattern(ctx, k, color) {
    var key = 'fur|' + k.css(color);
    var t = tile(key, 12, function (c) {
      c.fillStyle = k.css(color); c.fillRect(0, 0, 12, 12);
      c.lineCap = 'round'; c.lineWidth = 1.1;
      FUR_TICKS.forEach(function (p, i) {
        c.strokeStyle = k.css(k.shade(color, i % 2 ? -.3 : .24));
        c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 1.4, p[1] + 2.4); c.stroke();
      });
    });
    return t ? ctx.createPattern(t, 'repeat') : k.css(color);
  }
  function mailPattern(ctx, k, color) {
    var key = 'mail|' + k.css(color);
    var t = tile(key, 8, function (c) {
      c.fillStyle = k.css(k.shade(color, -.3)); c.fillRect(0, 0, 8, 8);
      c.lineWidth = 1;
      [[2,2],[6,2],[4,6],[0,6],[8,6]].forEach(function (p) {
        c.strokeStyle = k.css(k.shade(color, .2));
        c.beginPath(); c.arc(p[0], p[1], 2, 0, 6.2832); c.stroke();
        c.strokeStyle = k.css(k.shade(color, -.16));
        c.beginPath(); c.arc(p[0], p[1] + .6, 2, .3, 2.8); c.stroke();
      });
    });
    return t ? ctx.createPattern(t, 'repeat') : k.css(color);
  }
  function bigRect(ctx) {
    ctx.fillRect(-64, -64, 512, 640);
  }

  /* A round brooch or ring in the item's metal. */
  function disc(ctx, k, q, x, y, r, metal, gem) {
    k.fillEllipse(ctx, x, y, r, r, metal);
    k.ink(ctx, Math.max(.8, r * .26), k.shade(metal, -.42), .95, q);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
    k.fillEllipse(ctx, x - r * .3, y - r * .34, r * .34, r * .3, k.shade(metal, .38), .85);
    if (gem) k.fillEllipse(ctx, x, y, r * .38, r * .38, gem);
  }
  function ringBrooch(ctx, k, q, x, y, r, metal) {
    k.ink(ctx, Math.max(1.2, r * .46), metal, 1, q);
    ctx.beginPath(); ctx.arc(x, y, r * .82, 0, 6.2832); ctx.stroke();
    k.ink(ctx, Math.max(.8, r * .2), k.shade(metal, -.4), .9, q);
    ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, 6.2832); ctx.stroke();
    k.ink(ctx, Math.max(1, r * .3), k.shade(metal, .1), 1, q);
    ctx.beginPath(); ctx.moveTo(x - r * 1.1, y + r * .7); ctx.lineTo(x + r * .9, y - r * .75); ctx.stroke();
  }

  /* ----- cloaks ----- */
  /* spread: hem half width in shoulder half widths; sag: hem droop in head
     heights; open: how far the front edges part at the hem; pinDrop: the
     chest pin's depth below the neck in head heights; asym: pinned at the
     right shoulder; trim: a trim band on the free edges; fur: lined with
     fur; hood, tablion and clasp name the extra parts and the fastening. */
  var CLOAKS = {
    pinnedCloak:{ spread:1.55, sag:.03, folds:3, asym:true },
    tablionCloak:{ spread:1.6, sag:.03, folds:3, asym:true, tablion:true },
    semicircularCloak:{ spread:2.15, sag:.1, open:.14, pinDrop:.3, folds:4, trim:true, ring:true },
    furMantle:{ spread:2.4, sag:.1, open:.22, pinDrop:.42, folds:4, fur:true, chain:true },
    hoodedCloak:{ spread:2, sag:.08, open:.14, pinDrop:.22, folds:4, hood:true, ring:true },
    cape:{ spread:1.5, sag:.08, open:.2, pinDrop:.2, folds:2, trim:true }
  };
  function cloakStyle(kind) {
    return Object.prototype.hasOwnProperty.call(CLOAKS, kind) ? CLOAKS[kind] : null;
  }
  function cloakPalette(part) {
    var k = part.kit, item = ownItem(part), layers = part.spec && part.spec.layers;
    var layer = layers && layers.cloak && validRgb(layers.cloak.raw) ? layers.cloak.raw : null;
    var base = artRgb(item, ['cloths', 'leathers'], 2) || layer || part.cloth.base;
    var trim = artRgb(item, ['trims', 'threads'], 3) || (validRgb(part.cloth.trim) ? part.cloth.trim : k.shade(base, .3));
    var fur = validRgb(part.cloth.fur) ? part.cloth.fur : k.shade(base, .42);
    var gem = artRgb(item, ['gems'], 4);
    return { base:base, deep:k.shade(base, -.22), dark:k.shade(base, -.12), light:k.shade(base, .12),
      line:k.shade(base, -.34), trim:trim, fur:fur, gem:gem,
      metal:artRgb(item, ['metals'], 1) || GOLD };
  }
  function layout(part, st) {
    var f = part.frame, bust = part.view === 'bust', hh = f.headH, cx = f.cx, sh = f.right.shoulder;
    var L = { st:st, bust:bust, hh:hh, cx:cx, neckY:f.neckBase.y, nh:f.neckBase.half,
      shX:Math.abs(sh.x - cx), shY:sh.y, chestY:f.chest.y };
    L.hemHalf = L.shX * (bust ? 1.1 + (st.spread - 1.5) * .15 : st.spread);
    L.sx = L.shX + hh * .1;
    L.sy = L.shY + hh * .04;
    if (bust) {
      L.hemY = BUST_BOTTOM + hh * .5;
    } else {
      var r = f.right, hems = { floor:r.sole.y - hh * .14, hip:f.hip.y + hh * .5,
        calf:r.knee.y + (r.ankle.y - r.knee.y) * .5 }, len = lengthOf(part.kind);
      L.hemY = Object.prototype.hasOwnProperty.call(hems, len) ? hems[len] : r.knee.y + hh * .04;
    }
    L.sag = hh * st.sag;
    return L;
  }
  /* The whole cloak behind the body: from the neck over the shoulders and
     down to the hem. */
  function backTrace(ctx, L) {
    var cx = L.cx, oy = L.hemY, span = oy - L.sy, ny = L.neckY - 2;
    ctx.beginPath();
    ctx.moveTo(cx - L.nh * 1.1, ny);
    ctx.quadraticCurveTo(cx - L.shX * .7, ny, cx - L.sx, L.sy);
    ctx.bezierCurveTo(cx - L.sx - L.hh * .08, L.sy + span * .35, cx - L.hemHalf * .98, oy - span * .3, cx - L.hemHalf, oy);
    ctx.quadraticCurveTo(cx, oy + L.sag * 1.7, cx + L.hemHalf, oy);
    ctx.bezierCurveTo(cx + L.hemHalf * .98, oy - span * .3, cx + L.sx + L.hh * .08, L.sy + span * .35, cx + L.sx, L.sy);
    ctx.quadraticCurveTo(cx + L.shX * .7, ny, cx + L.nh * 1.1, ny);
    ctx.closePath();
  }
  /* One front panel of a cloak pinned at the chest, side s: from the pin up
     the neckline, over the shoulder, down the outside to the hem and back up
     the free edge. */
  function symPanel(ctx, L, s) {
    var hh = L.hh, cx = L.cx, st = L.st, oy = L.hemY, span = oy - L.sy;
    var py = L.neckY + hh * st.pinDrop, ny = L.neckY - 2;
    ctx.moveTo(cx + s * hh * .025, py);
    ctx.lineTo(cx + s * L.nh * 1.15, ny);
    ctx.quadraticCurveTo(cx + s * L.shX * .65, ny, cx + s * L.sx, L.sy);
    ctx.bezierCurveTo(cx + s * (L.sx + hh * .08), L.sy + span * .35, cx + s * L.hemHalf * .98, oy - span * .3, cx + s * L.hemHalf, oy);
    ctx.quadraticCurveTo(cx + s * L.hemHalf * (1 + st.open) / 2, oy + L.sag * 1.6, cx + s * L.hemHalf * st.open, oy + L.sag * .4);
    ctx.bezierCurveTo(cx + s * L.hemHalf * st.open * .9, oy - (oy - py) * .35, cx + s * hh * .12, py + (oy - py) * .3, cx + s * hh * .025, py);
    ctx.closePath();
  }
  /* The rectangular cloak pinned at the right shoulder: the front covers
     the chest and the left shoulder, and its free edge falls from the pin
     down the right side. */
  function pinPoint(L) { return { x:L.cx - L.shX * .72, y:L.shY + L.hh * .1 }; }
  function freeEdge(L) {
    var oy = L.hemY, span = oy - L.sy, P = pinPoint(L);
    return { p0:{ x:L.cx - L.hemHalf * .55, y:oy + L.sag * .4 },
      c1:{ x:L.cx - L.hemHalf * .62, y:oy - span * .3 },
      c2:{ x:L.cx - L.shX * 1.02, y:P.y + span * .35 }, p1:P };
  }
  function asymPanel(ctx, L) {
    var hh = L.hh, cx = L.cx, oy = L.hemY, span = oy - L.sy, ny = L.neckY - 2;
    var P = pinPoint(L), e = freeEdge(L);
    ctx.moveTo(P.x, P.y);
    ctx.quadraticCurveTo(cx - L.nh * .2, L.neckY + hh * .46, cx + L.nh * 1.2, ny);
    ctx.quadraticCurveTo(cx + L.shX * .7, ny, cx + L.sx, L.sy);
    ctx.bezierCurveTo(cx + L.sx + hh * .08, L.sy + span * .35, cx + L.hemHalf * .98, oy - span * .3, cx + L.hemHalf, oy);
    ctx.quadraticCurveTo(cx + L.hemHalf * .2, oy + L.sag * 1.7, e.p0.x, e.p0.y);
    ctx.bezierCurveTo(e.c1.x, e.c1.y, e.c2.x, e.c2.y, P.x, P.y);
    ctx.closePath();
  }
  function frontTrace(ctx, L) {
    ctx.beginPath();
    if (L.st.asym) asymPanel(ctx, L);
    else { symPanel(ctx, L, -1); symPanel(ctx, L, 1); }
  }
  /* The free edges, for the trim or fur band. */
  function edgeTrace(ctx, L) {
    var hh = L.hh, cx = L.cx, st = L.st, oy = L.hemY, s;
    ctx.beginPath();
    if (st.asym) {
      var e = freeEdge(L);
      ctx.moveTo(e.p0.x, e.p0.y);
      ctx.bezierCurveTo(e.c1.x, e.c1.y, e.c2.x, e.c2.y, e.p1.x, e.p1.y);
      return;
    }
    var py = L.neckY + hh * st.pinDrop;
    for (s = -1; s <= 1; s += 2) {
      ctx.moveTo(cx + s * L.nh * 1.15, L.neckY - 2);
      ctx.lineTo(cx + s * hh * .025, py);
      ctx.bezierCurveTo(cx + s * hh * .12, py + (oy - py) * .3, cx + s * L.hemHalf * st.open * .9,
        oy - (oy - py) * .35, cx + s * L.hemHalf * st.open, oy + L.sag * .4);
    }
  }
  function hemTrace(ctx, L, front) {
    var cx = L.cx, oy = L.hemY, s;
    ctx.beginPath();
    if (!front) {
      ctx.moveTo(cx - L.hemHalf, oy);
      ctx.quadraticCurveTo(cx, oy + L.sag * 1.7, cx + L.hemHalf, oy);
    } else if (L.st.asym) {
      var e = freeEdge(L);
      ctx.moveTo(cx + L.hemHalf, oy);
      ctx.quadraticCurveTo(cx + L.hemHalf * .2, oy + L.sag * 1.7, e.p0.x, e.p0.y);
    } else {
      for (s = -1; s <= 1; s += 2) {
        ctx.moveTo(cx + s * L.hemHalf, oy);
        ctx.quadraticCurveTo(cx + s * L.hemHalf * (1 + L.st.open) / 2, oy + L.sag * 1.6,
          cx + s * L.hemHalf * L.st.open, oy + L.sag * .4);
      }
    }
  }
  /* Fall lines from the shoulders to the hem, clipped by the caller. */
  function folds(ctx, part, L, pal, front) {
    var k = part.kit, q = part.quality, hh = L.hh, cx = L.cx, oy = L.hemY, n = L.st.folds, i;
    var sides = front && L.st.asym ? [1] : [-1, 1];
    for (i = 1; i <= n; i++) {
      sides.forEach(function (side) {
        var t = i / (n + 1), x0 = cx + side * L.shX * (.35 + t * .7), y0 = L.shY + hh * .5;
        var x1 = cx + side * L.hemHalf * (.3 + t * .66), y1 = oy - hh * .02;
        k.ink(ctx, 1.1, pal.line, .4, q);
        ctx.beginPath(); ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) / 2 + side * hh * .05, (y0 + y1) * .52, x1, y1); ctx.stroke();
        k.ink(ctx, .9, pal.light, .22, q);
        ctx.beginPath(); ctx.moveTo(x0 + side * 2.2, y0 + 3);
        ctx.quadraticCurveTo((x0 + x1) / 2 + side * (hh * .05 + 2.2), (y0 + y1) * .52, x1 + side * 2.2, y1); ctx.stroke();
      });
    }
  }
  function trimBand(ctx, part, L, pal, trace) {
    var k = part.kit, q = part.quality;
    if (L.st.fur) {
      trace();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.lineWidth = L.hh * .22; ctx.strokeStyle = k.css(k.shade(pal.fur, -.5));
      ctx.stroke();
      ctx.lineWidth = L.hh * .17; ctx.strokeStyle = furPattern(ctx, k, pal.fur);
      ctx.stroke();
      return;
    }
    if (L.st.trim || L.st.tablion) {
      trace();
      k.ink(ctx, 2.4, pal.trim, .9, q);
      ctx.stroke();
    }
  }
  function tablion(ctx, part, L, pal) {
    var k = part.kit, q = part.quality, e = freeEdge(L), t = .5, mt = 1 - t, hh = L.hh;
    var x = mt * mt * mt * e.p0.x + 3 * mt * mt * t * e.c1.x + 3 * mt * t * t * e.c2.x + t * t * t * e.p1.x;
    var y = mt * mt * mt * e.p0.y + 3 * mt * mt * t * e.c1.y + 3 * mt * t * t * e.c2.y + t * t * t * e.p1.y;
    /* On the bust the panel sits on the shoulder's visible front, above the
       picture's foot, in a smaller size. */
    var s = 1;
    if (L.bust) { s = .55; y = Math.min(y, BUST_VISIBLE - hh * .17 * s); }
    ctx.save();
    ctx.translate(x + hh * .1 * s, y);
    ctx.rotate(-.1);
    ctx.fillStyle = k.css(pal.trim);
    ctx.fillRect(-hh * .13 * s, -hh * .17 * s, hh * .26 * s, hh * .34 * s);
    k.ink(ctx, 1.1, k.shade(pal.trim, -.4), .9, q);
    ctx.strokeRect(-hh * .13 * s, -hh * .17 * s, hh * .26 * s, hh * .34 * s);
    k.ink(ctx, .9, k.shade(pal.trim, .4), .75, q);
    ctx.strokeRect(-hh * .085 * s, -hh * .12 * s, hh * .17 * s, hh * .24 * s);
    ctx.restore();
  }
  /* The hood lying at the nape, behind the head. */
  function hoodBack(ctx, part, L, pal) {
    var k = part.kit, q = part.quality, hh = L.hh;
    ctx.beginPath();
    ctx.moveTo(L.cx - L.nh * 1.3, L.neckY + hh * .08);
    ctx.bezierCurveTo(L.cx - L.nh * 3, L.neckY - hh * .05, L.cx - L.nh * 2.5, L.neckY - hh * .8, L.cx, L.neckY - hh * .86);
    ctx.bezierCurveTo(L.cx + L.nh * 2.5, L.neckY - hh * .8, L.cx + L.nh * 3, L.neckY - hh * .05, L.cx + L.nh * 1.3, L.neckY + hh * .08);
    ctx.closePath();
    k.fillStrokeA(ctx, pal.dark, k.shade(pal.deep, -.25), 1.8, .9, q);
  }
  /* The hood's cowl round the neck, or the mantle's fur collar. */
  function collar(ctx, part, L, pal) {
    var k = part.kit, q = part.quality, hh = L.hh, cx = L.cx, ny = L.neckY - 2;
    function arc(depth) {
      ctx.beginPath();
      ctx.moveTo(cx - L.nh * 1.7, ny);
      ctx.bezierCurveTo(cx - L.nh * 1.6, ny + hh * depth, cx + L.nh * 1.6, ny + hh * depth, cx + L.nh * 1.7, ny);
    }
    if (L.st.hood) {
      arc(.34);
      ctx.lineTo(cx + L.nh * 1.2, ny - hh * .02);
      ctx.bezierCurveTo(cx + L.nh, ny + hh * .16, cx - L.nh, ny + hh * .16, cx - L.nh * 1.2, ny - hh * .02);
      ctx.closePath();
      k.fillStrokeA(ctx, pal.base, pal.line, 1.7, .9, q);
      k.ink(ctx, 1.1, pal.light, .35, q);
      arc(.27); ctx.stroke();
    } else if (L.st.fur) {
      arc(.2);
      ctx.lineCap = 'round';
      ctx.lineWidth = hh * .26; ctx.strokeStyle = k.css(k.shade(pal.fur, -.5)); ctx.stroke();
      ctx.lineWidth = hh * .2; ctx.strokeStyle = furPattern(ctx, k, pal.fur); ctx.stroke();
    }
  }
  function clasp(ctx, part, L, pal) {
    var k = part.kit, q = part.quality, hh = L.hh, r = hh * .075, st = L.st;
    var pin = L.st.asym ? pinPoint(L) : { x:L.cx, y:L.neckY + hh * L.st.pinDrop };
    if (st.ring) ringBrooch(ctx, k, q, pin.x, pin.y, r * 1.05, pal.metal);
    else if (st.chain) {
      var gap = hh * .22;
      k.ink(ctx, 1.1, k.shade(pal.metal, -.2), .9, q);
      ctx.beginPath(); ctx.moveTo(pin.x - gap, pin.y);
      ctx.quadraticCurveTo(pin.x, pin.y + hh * .12, pin.x + gap, pin.y); ctx.stroke();
      disc(ctx, k, q, pin.x - gap, pin.y, r, pal.metal, pal.gem);
      disc(ctx, k, q, pin.x + gap, pin.y, r, pal.metal, pal.gem);
    } else disc(ctx, k, q, pin.x, pin.y, r, pal.metal, pal.gem);
  }
  function paintCloakBack(ctx, part) {
    var st = cloakStyle(part.kind);
    if (!st) return;
    var k = part.kit, q = part.quality, L = layout(part, st), pal = cloakPalette(part);
    if (st.hood) hoodBack(ctx, part, L, pal);
    backTrace(ctx, L);
    k.fillStrokeA(ctx, pal.deep, k.shade(pal.deep, -.25), 1.8, .9, q);
    ctx.save();
    backTrace(ctx, L);
    ctx.clip();
    k.formShade(ctx, part, function () { backTrace(ctx, L); });
    if (fineDetail(part)) folds(ctx, part, L, pal, false);
    decorate(ctx, part);
    ctx.restore();
    if (st.fur || st.trim || st.tablion) trimBand(ctx, part, L, pal, function () { hemTrace(ctx, L, false); });
  }
  function paintCloakFront(ctx, part) {
    var st = cloakStyle(part.kind);
    if (!st) return;
    var k = part.kit, q = part.quality, L = layout(part, st), pal = cloakPalette(part);
    frontTrace(ctx, L);
    k.fillStrokeA(ctx, pal.base, pal.line, 1.9, .92, q);
    ctx.save();
    frontTrace(ctx, L);
    ctx.clip();
    k.formShade(ctx, part, function () { frontTrace(ctx, L); });
    if (fineDetail(part)) folds(ctx, part, L, pal, true);
    decorate(ctx, part);
    ctx.restore();
    trimBand(ctx, part, L, pal, function () { edgeTrace(ctx, L); });
    if (!L.bust && (st.fur || st.trim)) trimBand(ctx, part, L, pal, function () { hemTrace(ctx, L, true); });
    if (st.tablion) tablion(ctx, part, L, pal);
    if (st.hood || st.fur) collar(ctx, part, L, pal);
    clasp(ctx, part, L, pal);
  }

  /* ----- gloves ----- */
  /* mitt: a mitten outline, else separate fingers; flare, rib, mail and
     plate dress the cuff (a plain band otherwise); length: the cuff's
     height in head heights; hand: the one side it covers (1 the wearer's
     left), else both; leather, wool, mail and plate choose the surface. */
  var GLOVES = {
    gloves:{ length:.09, leather:true },
    hawkingGlove:{ flare:true, length:.3, hand:1, leather:true },
    mittens:{ mitt:true, rib:true, length:.11, wool:true },
    mailMittens:{ mitt:true, length:.13, mail:true },
    gauntlets:{ length:.26, plate:true }
  };
  function gloveStyle(kind) {
    return Object.prototype.hasOwnProperty.call(GLOVES, kind) ? GLOVES[kind] : null;
  }
  function glovePalette(part, st) {
    var k = part.kit, item = ownItem(part);
    var base = st.leather ? artRgb(item, ['leathers', 'cloths'], 2) || [148, 108, 68]
      : st.wool ? artRgb(item, ['cloths', 'leathers'], 2) || [176, 156, 124]
      : artRgb(item, ['metals'], 1) || [150, 154, 158];
    var trim = artRgb(item, ['trims', 'threads'], 3) || k.shade(base, st.wool ? .32 : -.18);
    return { base:base, line:k.shade(base, -.42), deep:k.shade(base, -.22), light:k.shade(base, .2),
      trim:trim, rivet:artRgb(item, ['metals'], 1) || k.shade(base, .3) };
  }
  /* The part a gloved hand is shaded as: the glove's own, except that
     metal (mail and plate) shades in its own metal, so its steel is not
     tinted by the cloth's colours. */
  function shadeAs(part, st, pal) {
    if (st.leather || st.wool) return part;
    return Object.assign({}, part, { cloth:Object.assign({}, part.cloth, { base:pal.base, deep:pal.deep }) });
  }
  /* A gloved hand takes the hand form's own outline and marks from the
     arms block (js/portrait_anatomy.js, Arms and hands from pose
     records), so a glove never changes the hand's shape; a mitten takes
     the form's mitt outline, the same hand with its fingers in one
     smooth edge. */
  /* The cuff in a frame at the wrist, y running down the forearm; its
     top edge is the arm's side. */
  function paintCuff(ctx, part, b, st, pal, near) {
    var k = part.kit, q = part.quality, hh = b.headH, wr = b.wristR * 1.12, ch = hh * st.length;
    var top = -ch, flare = st.flare || st.plate ? 1.32 : 1.04, bottom = hh * .03;
    if (near) {
      /* seen end on: the ring of the cuff round the hand's root */
      ctx.beginPath();
      ctx.ellipse(0, 0, wr * flare, Math.max(wr * flare * .2, wr * flare * near), 0, 0, Math.PI * 2);
      var face = st.plate ? k.shade(pal.base, .06) : pal.deep, rim = wr * flare * .72;
      k.fillStrokeA(ctx, face, pal.line, 1.2, .85, q);
      /* the shadowed opening inside it */
      ctx.beginPath();
      ctx.ellipse(0, 0, rim, Math.max(rim * .2, rim * near), 0, 0, Math.PI * 2);
      k.fillStrokeA(ctx, k.shade(face, -.35), pal.line, .9, .6, q);
      return;
    }
    function trace() {
      ctx.beginPath();
      ctx.moveTo(-wr, bottom); ctx.lineTo(-wr * flare, top);
      ctx.lineTo(wr * flare, top); ctx.lineTo(wr, bottom); ctx.closePath();
    }
    trace();
    if (st.mail) ctx.fillStyle = mailPattern(ctx, k, pal.base);
    else ctx.fillStyle = k.css(st.plate ? k.shade(pal.base, .06) : pal.deep);
    ctx.fill();
    ctx.save();
    trace(); ctx.clip();
    if (st.rib) {
      k.ink(ctx, 1, k.shade(pal.base, -.3), .55, q);
      ctx.beginPath();
      for (var i = -3; i <= 3; i++) { ctx.moveTo(i * wr * .3, top); ctx.lineTo(i * wr * .3, bottom); }
      ctx.stroke();
      k.ink(ctx, 2, pal.trim, .9, q);
      ctx.beginPath(); ctx.moveTo(-wr * 1.2, top + ch * .3); ctx.lineTo(wr * 1.2, top + ch * .3);
      ctx.moveTo(-wr * 1.2, top + ch * .5); ctx.lineTo(wr * 1.2, top + ch * .5); ctx.stroke();
    } else if (st.plate) {
      k.ink(ctx, 1.1, k.shade(pal.base, .4), .6, q);
      ctx.beginPath(); ctx.moveTo(-wr * .3, top); ctx.lineTo(-wr * .22, bottom); ctx.stroke();
      k.ink(ctx, 1.1, k.shade(pal.base, -.4), .6, q);
      ctx.beginPath(); ctx.moveTo(wr * .4, top); ctx.lineTo(wr * .34, bottom); ctx.stroke();
    } else if (st.flare && fineDetail(part)) {
      k.ink(ctx, 1, pal.light, .5, q);
      ctx.beginPath();
      for (var j = 0; j < 4; j++) { ctx.moveTo(-wr * .8, top + ch * (.18 + j * .2)); ctx.lineTo(wr * .8, top + ch * (.18 + j * .2)); }
      ctx.stroke();
    }
    ctx.restore();
    trace();
    k.ink(ctx, 1.5, pal.line, .92, q);
    ctx.stroke();
    k.ink(ctx, st.plate ? 3 : 2.2, st.plate ? k.shade(pal.base, .32) : st.mail ? pal.deep : pal.trim, .95, q);
    ctx.beginPath(); ctx.moveTo(-wr * flare, top); ctx.lineTo(wr * flare, top); ctx.stroke();
    if (st.plate && fineDetail(part)) {
      k.fillEllipse(ctx, -wr * .7, top + ch * .5, 1.4, 1.4, pal.rivet);
      k.fillEllipse(ctx, wr * .7, top + ch * .5, 1.4, 1.4, pal.rivet);
    }
  }
  /* The glove surface over the clipped hand, in the hand's frame (h from
     FB.portraitArms.handShape): the form's marks in the glove's line
     colour, a mitten keeping only its thumb line, wool bands at the
     wrist, plate lames across the back with their rivets and a light
     edge down a leather glove's outer side. */
  function paintSurface(ctx, part, h, st, pal, arms) {
    var k = part.kit, q = part.quality, a, c, e;
    function P(u, t) { return arms.handPoint(h, u, t); }
    function line(u0, t0, u1, t1) {
      var p0 = P(u0, t0), p1 = P(u1, t1);
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
    }
    FB.portraitAnatomy.handMarks(ctx, h, pal.line, q, !!st.mitt);
    if (st.wool) {
      k.ink(ctx, 2, pal.trim, .9, q);
      ctx.beginPath(); line(-1.2, .16, 1.2, .16); line(-1.2, .23, 1.2, .23); ctx.stroke();
    }
    if (st.plate) {
      k.ink(ctx, 1.1, k.shade(pal.base, .36), .75, q);
      ctx.beginPath(); line(-.8, .4, .8, .4); line(-.7, .62, .7, .62); ctx.stroke();
      if (fineDetail(part)) {
        [-.45, -.15, .15, .45].forEach(function (u) {
          var p = P(u, .4);
          k.fillEllipse(ctx, p.x, p.y, 1.3, 1.3, pal.rivet);
        });
      }
    }
    if (st.leather && fineDetail(part)) {
      k.ink(ctx, .8, pal.light, .4, q);
      a = P(.48, .14); c = P(.66, .4); e = P(.52, .7);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(c.x, c.y, e.x, e.y); ctx.stroke();
    }
  }
  /* One hand: bare skin when st is null, else gloved in the hand form's
     outline, with the cuff along the forearm and, on a gripping hand, the
     front of the grip in the glove's colours. */
  function paintHand(ctx, part, b, side, st, pal, A) {
    var arms = FB.portraitArms, a = A.armPoints(b, side), k = part.kit, q = part.quality;
    var hx = a.wristX, hy = a.wristY - b.headH * .015;
    if (!st) { A.paintHand(ctx, b, side, hx, hy, part.spec, q); return; }
    var h = arms.handShape(b, side, hx, hy), geo = arms.armGeometry(b, side), fore = geo.u2;
    function trace() { A.handPath(ctx, b, side, hx, hy, !!st.mitt); }
    /* A forearm seen end on shows the cuff as the ring round the hand's
       root, painted under the hand, which comes out of it toward the
       viewer; otherwise the cuff runs up the forearm over the hand's root. */
    var under = geo.near > A.endOn;
    function cuff() {
      ctx.save();
      if (under) ctx.translate(a.wristX, a.wristY); else ctx.translate(hx, hy);
      ctx.rotate(Math.atan2(-fore.x, fore.y)); ctx.scale(side, 1);
      paintCuff(ctx, part, b, st, pal, under ? geo.near : 0);
      ctx.restore();
    }
    if (under) cuff();
    /* the hand goes into the sleeve, or out of its opening toward the viewer */
    var clipped = A.handInSleeve(ctx, b, side, under ? b.wristR * 1.12 * (st.flare || st.plate ? 1.32 : 1.04) : 0);
    trace();
    ctx.fillStyle = k.css(pal.base);
    ctx.fill();
    ctx.save();
    trace();
    ctx.clip();
    if (st.mail) { ctx.fillStyle = mailPattern(ctx, k, pal.base); bigRect(ctx); }
    var shaded = shadeAs(part, st, pal);
    k.formShade(ctx, shaded, trace);
    paintSurface(ctx, part, h, st, pal, arms);
    decorate(ctx, part);
    ctx.restore();
    A.handEdge(ctx, b, side, hx, hy, !!st.mitt);
    k.ink(ctx, 1.5, pal.line, .92, q);
    ctx.stroke();
    /* a thumb tucked behind the belt shows its base in the glove */
    A.thumbBase(ctx, b, side, hx, hy, { fill:pal.base, line:pal.line, width:1.5, alpha:.92,
      shade:function (path) {
        if (st.mail) {
          ctx.save(); path(); ctx.clip();
          ctx.fillStyle = mailPattern(ctx, k, pal.base); bigRect(ctx);
          ctx.restore();
        }
        k.formShade(ctx, shaded, path);
      } }, q);
    if (h.grip) {
      A.gripFront(ctx, b, side, h.grip, { fill:pal.base, line:pal.line, mitt:!!st.mitt,
        shade:function (path) { k.formShade(ctx, shaded, path); } }, q);
    }
    if (clipped) ctx.restore();
    if (!under) cuff();
  }
  function paintHands(ctx, part) {
    var st = gloveStyle(part.kind), A = FB.portraitAnatomy, b = part.body;
    if (!st || !A || !b || !part.spec || !part.spec.skin) return;
    var pal = glovePalette(part, st), side;
    for (side = -1; side <= 1; side += 2) {
      paintHand(ctx, part, b, side, !st.hand || st.hand === side ? st : null, pal, A);
    }
  }
  /* The front of a closed hand over a carried item (js/portrait_carry.js)
     in the worn gloves: true when the gloves on part.gloves cover that
     hand and it was drawn, false to leave it bare. */
  function paintGrip(ctx, part, side, g) {
    var entry = part.gloves, st = entry ? gloveStyle(entry.kind) : null, A = FB.portraitAnatomy;
    if (!st || !A || !part.body || (st.hand && st.hand !== side)) return false;
    var worn = Object.assign({}, part, { kind:entry.kind, item:E.itemPart(entry.item), cloth:entry.cloth });
    var pal = glovePalette(worn, st), k = part.kit;
    /* shaded as the gloves layer shades the hand, which has no side */
    var shaded = Object.assign(shadeAs(worn, st, pal), { side:0, layer:'hands' });
    A.gripFront(ctx, part.body, side, g, { fill:pal.base, line:pal.line, mitt:!!st.mitt,
      shade:k && k.formShade ? function (path) { k.formShade(ctx, shaded, path); } : null }, part.quality);
    return true;
  }
  FB.portraitGloves = { grip:paintGrip };

  /* ----- item pictures ----- */
  /* The item card pictures of the cloak and glove kinds, drawn in the item
     art space of about -50 to 50 from the colours drawItemArt resolved
     (metal, base, accent, polish). Each kind has its own outline: the
     pinned cloak hangs from one shoulder pin, the tablion cloak carries
     its panel, the semicircular cloak fans wide with a trimmed hem, the
     fur mantle has fur down both fronts, the hooded cloak has its hood and
     the cape stops at the hip. Gloves differ by cuff and finger: fingered
     gloves, a long flared hawking cuff, mittens with a ribbed cuff, mail
     mittens in ring rows and plate gauntlets with finger plates. */
  var CARD_INK = '#241d18';
  function cardOutline(ctx, fill) {
    ctx.fillStyle = fill; ctx.strokeStyle = CARD_INK;
    ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fill(); ctx.stroke();
  }
  function cardLine(ctx, color, width, points) {
    var i;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
    for (i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
  }
  function cardDisc(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    cardOutline(ctx, fill);
  }
  /* A cloak body: the neck notch at the top, the shoulders, then the hem. */
  function cardCloakBody(ctx, c, wide, hem, hood) {
    ctx.beginPath();
    ctx.moveTo(-13, -36);
    ctx.quadraticCurveTo(0, -42, 13, -36);
    ctx.quadraticCurveTo(wide * .55, -30, wide * .7, -12);
    ctx.quadraticCurveTo(wide, hem * .3, wide * .95, hem);
    ctx.quadraticCurveTo(0, hem + 8, -wide * .95, hem);
    ctx.quadraticCurveTo(-wide, hem * .3, -wide * .7, -12);
    ctx.quadraticCurveTo(-wide * .55, -30, -13, -36);
    ctx.closePath();
    cardOutline(ctx, c.base);
    if (hood) {
      ctx.beginPath();
      ctx.moveTo(-17, -33); ctx.quadraticCurveTo(-19, -52, 0, -53);
      ctx.quadraticCurveTo(19, -52, 17, -33); ctx.quadraticCurveTo(0, -26, -17, -33);
      ctx.closePath();
      cardOutline(ctx, c.accent);
    }
  }
  function cardFolds(ctx, hem, count) {
    var i, x;
    for (i = 1; i <= count; i++) {
      x = -26 + i * 52 / (count + 1);
      cardLine(ctx, CARD_INK, 1.3, [[x * .5, -18], [x, hem - 2]]);
    }
  }
  var CARDS = {
    pinnedCloak:function (ctx, part) {
      var c = part.colors;
      cardCloakBody(ctx, c, 34, 44, false);
      cardFolds(ctx, 44, 3);
      cardDisc(ctx, 22, -28, 4.5, c.metal);
    },
    tablionCloak:function (ctx, part) {
      var c = part.colors;
      cardCloakBody(ctx, c, 34, 44, false);
      cardFolds(ctx, 44, 2);
      ctx.beginPath(); ctx.rect(-26, -10, 15, 15);
      cardOutline(ctx, c.accent);
      cardDisc(ctx, 22, -28, 4, c.metal);
    },
    semicircularCloak:function (ctx, part) {
      var c = part.colors;
      cardCloakBody(ctx, c, 47, 38, false);
      ctx.beginPath(); ctx.moveTo(-44, 36); ctx.quadraticCurveTo(0, 54, 44, 36);
      ctx.strokeStyle = c.accent; ctx.lineWidth = 4.5; ctx.stroke();
      cardFolds(ctx, 40, 4);
      ctx.beginPath(); ctx.arc(0, -27, 5, 0, Math.PI * 2);
      ctx.strokeStyle = c.metal; ctx.lineWidth = 2.5; ctx.stroke();
    },
    furMantle:function (ctx, part) {
      var c = part.colors, y, s;
      cardCloakBody(ctx, c, 47, 44, false);
      for (s = -1; s <= 1; s += 2) {
        for (y = -30; y <= 44; y += 6) cardDisc(ctx, s * 7, y, 3.6, c.polish);
      }
      cardLine(ctx, c.metal, 2.5, [[-16, -30], [-6, -24], [6, -24], [16, -30]]);
    },
    hoodedCloak:function (ctx, part) {
      var c = part.colors;
      cardCloakBody(ctx, c, 36, 44, true);
      cardFolds(ctx, 44, 3);
      cardDisc(ctx, 0, -29, 3.5, c.metal);
    },
    cape:function (ctx, part) {
      var c = part.colors;
      cardCloakBody(ctx, c, 38, 8, false);
      ctx.beginPath(); ctx.moveTo(-36, 6); ctx.quadraticCurveTo(0, 18, 36, 6);
      ctx.strokeStyle = c.accent; ctx.lineWidth = 4.5; ctx.stroke();
      cardLine(ctx, c.metal, 2.5, [[-8, -33], [0, -26], [8, -33]]);
      cardDisc(ctx, 0, -26, 3.5, c.metal);
    }
  };
  /* A hand in the card space: the palm, four fingers and the thumb. */
  function cardFingers(ctx, fill, plates, mitt) {
    var tops = [-31, -37, -35, -28], i, x;
    if (mitt) {
      ctx.beginPath();
      ctx.moveTo(-17, 26); ctx.lineTo(-17, -14); ctx.quadraticCurveTo(-17, -40, 0, -40);
      ctx.quadraticCurveTo(17, -40, 17, -14); ctx.lineTo(17, 26); ctx.closePath();
      cardOutline(ctx, fill);
      ctx.beginPath(); ctx.ellipse(-25, -2, 8, 14, -.5, 0, Math.PI * 2);
      cardOutline(ctx, fill);
      return;
    }
    for (i = 0; i < 4; i++) {
      x = -12 + i * 8;
      cardLine(ctx, CARD_INK, 8.4, [[x, 2], [x, tops[i]]]);
    }
    cardLine(ctx, CARD_INK, 9, [[-15, 10], [-29, -8]]);
    ctx.beginPath(); ctx.rect(-17, -8, 34, 36);
    cardOutline(ctx, fill);
    for (i = 0; i < 4; i++) {
      x = -12 + i * 8;
      cardLine(ctx, fill, 6, [[x, 2], [x, tops[i]]]);
      if (plates) {
        cardLine(ctx, CARD_INK, 1.4, [[x - 3, tops[i] + 12], [x + 3, tops[i] + 12]]);
        cardLine(ctx, CARD_INK, 1.4, [[x - 3, tops[i] + 22], [x + 3, tops[i] + 22]]);
      }
    }
    cardLine(ctx, fill, 6.4, [[-15, 10], [-29, -8]]);
  }
  function cardCuff(ctx, fill, top, bottom, flare) {
    ctx.beginPath();
    ctx.moveTo(-17, top); ctx.lineTo(17, top);
    ctx.lineTo(17 + flare, bottom); ctx.lineTo(-17 - flare, bottom); ctx.closePath();
    cardOutline(ctx, fill);
  }
  var GLOVE_CARDS = {
    gloves:function (ctx, part) {
      var c = part.colors;
      cardFingers(ctx, c.base, false, false);
      cardCuff(ctx, c.accent, 26, 38, 2);
    },
    hawkingGlove:function (ctx, part) {
      var c = part.colors;
      cardFingers(ctx, c.base, false, false);
      cardCuff(ctx, c.accent, 26, 48, 12);
      cardLine(ctx, c.metal, 1.8, [[-22, 40], [22, 40]]);
    },
    mittens:function (ctx, part) {
      var c = part.colors, i;
      cardFingers(ctx, c.base, false, true);
      cardCuff(ctx, c.accent, 26, 40, 0);
      for (i = -3; i <= 3; i++) cardLine(ctx, CARD_INK, 1.2, [[i * 4.5, 27], [i * 4.5, 39]]);
    },
    mailMittens:function (ctx, part) {
      var c = part.colors, x, y;
      cardFingers(ctx, c.metal, false, true);
      ctx.save();
      ctx.beginPath(); ctx.rect(-17, -36, 34, 62); ctx.clip();
      for (y = -30; y <= 24; y += 6) {
        for (x = -14 + ((y / 6) & 1) * 3; x <= 16; x += 6) {
          ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2);
          ctx.strokeStyle = c.polish; ctx.lineWidth = 1.2; ctx.stroke();
        }
      }
      ctx.restore();
      cardCuff(ctx, c.base, 26, 38, 1);
    },
    gauntlets:function (ctx, part) {
      var c = part.colors, i;
      cardFingers(ctx, c.metal, true, false);
      cardCuff(ctx, c.metal, 26, 48, 9);
      for (i = -1; i <= 1; i += 2) cardDisc(ctx, i * 14, 42, 1.8, c.polish);
      cardLine(ctx, c.polish, 1.4, [[-18, 32], [18, 32]]);
    }
  };
  /* ----- registration ----- */
  var CLOAK_TABLE = figure.tables[1], GLOVE_TABLE = figure.tables[2];
  [CARDS, GLOVE_CARDS].forEach(function (cards) {
    Object.keys(cards).forEach(function (id) {
      if (!E.figureKind(id) || FB.portraitShapes.get('itemArt', id)) return;
      FB.portraitShapes.register('itemArt', id, { paint:cards[id],
        label:function () { return FB.figureKinds.label(id); } });
    });
  });
  Object.keys(CLOAKS).forEach(function (id) {
    if (!E.figureKind(id) || figure.get(CLOAK_TABLE, id)) return;
    figure.register(CLOAK_TABLE, id, { back:paintCloakBack, front:paintCloakFront, shoulders:paintCloakFront });
  });
  Object.keys(GLOVES).forEach(function (id) {
    if (!E.figureKind(id) || figure.get(GLOVE_TABLE, id)) return;
    figure.register(GLOVE_TABLE, id, { hands:paintHands });
  });
  /* ===== end cloak and glove painters ===== */
})();
