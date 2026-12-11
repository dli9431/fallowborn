/* Fallowborn: the variation and finish kit hooks. Loaded after
   js/portrait.js. Per-copy variation (FBDATA.itemVariation) and finish by
   quality, rarity and wealth (FBDATA.itemFinish) install through
   FB.portraitShapes.figure.setHook('variation' or 'finish', fn); a hook
   returns a decoration, null or { paint(ctx, part) }, and the default adds
   nothing. docs/designs/items.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: per-copy variation ===== */
  /* ===== end per-copy variation ===== */

  /* ===== Figures and garments: quality, rarity and wealth finish =====
     kit.finish(part) reads FBDATA.itemFinish. A worn item takes every rule
     whose quality, rarity and rank bounds hold; a wardrobe garment no item
     replaces takes the wealth records whose rank band holds the wearer's
     tier. Each hit lists marks, which the decoration draws on the layer
     (band, gems, patch, fray, wash or medallion). Finish is presentation
     only: it reads the part and draws, and never touches an item's value,
     effects or eligibility. */
  (function () {
    var E = FB.portraitFigureBridge;
    if (!E) return;
    var own = Object.prototype.hasOwnProperty;
    var ID_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;
    var MAX_TIER = 7;
    var APPLIES = ['wornItem', 'wardrobeGarment'];
    var WHERE = ['collar', 'chest', 'front', 'hem'];
    var STYLES = ['plainBand', 'stitched', 'embroidered', 'furred', 'gilded'];
    var COLOR_TOKENS = ['trimColor', 'furColor', 'clothColor', 'shadeColor', 'lightColor', 'goldColor',
      'goldLightColor', 'inkColor'];
    var BAND = 'edging', GEMS = 'gemRow', PATCH = 'mend', FRAY = 'fray', WASH = 'dyeWash', MEDALLION = 'medallion';
    var BODY_LAYER = FB.figureKinds && FB.figureKinds.layers ? FB.figureKinds.layers[1] : '';
    var GOLD_LIGHT = [246, 216, 132], INK = [48, 35, 31];
    /* Per mark kind: required fields, then optional fields. */
    var MARKS = {};
    MARKS[BAND] = { req:['where', 'style', 'width', 'color'], opt:['alpha'] };
    MARKS[GEMS] = { req:['where', 'pieces', 'size', 'color'], opt:[] };
    MARKS[PATCH] = { req:['size', 'color'], opt:['alpha'] };
    MARKS[FRAY] = { req:['length', 'color'], opt:['alpha', 'pieces'] };
    MARKS[WASH] = { req:['color', 'alpha'], opt:[] };
    MARKS[MEDALLION] = { req:['size', 'color'], opt:['ring', 'alpha'] };
    var RANGES = { width:[.004, .4], size:[.01, .4], length:[.01, .3], alpha:[0, 1], pieces:[1, 24] };
    function plain(value) {
      return !!value && Object.prototype.toString.call(value) === '[object Object]';
    }
    function ids(table) { return Object.keys(table).sort(); }
    function colorFault(value) {
      if (typeof value === 'string') return COLOR_TOKENS.indexOf(value) >= 0 ? '' : 'names an unknown color';
      if (Array.isArray(value) && value.length === 3 && value.every(function (part) {
        return typeof part === 'number' && isFinite(part) && part >= 0 && part <= 255 && Math.floor(part) === part;
      })) return '';
      return 'must be a color name or three whole numbers from 0 to 255';
    }
    function markFaults(mark, path) {
      var out = [], spec, key, range;
      if (!plain(mark)) return [path + ' must be an object.'];
      spec = own.call(MARKS, mark.kind) ? MARKS[mark.kind] : null;
      if (!spec) return [path + '.kind must be one of ' + Object.keys(MARKS).join(', ') + '.'];
      for (key in mark) {
        if (own.call(mark, key) && key !== 'kind' && spec.req.indexOf(key) < 0 && spec.opt.indexOf(key) < 0) {
          out.push(path + '.' + key + ' is not a field of a ' + mark.kind + ' mark.');
        }
      }
      spec.req.forEach(function (field) {
        if (!own.call(mark, field)) out.push(path + '.' + field + ' is required.');
      });
      if (own.call(mark, 'where') && WHERE.indexOf(mark.where) < 0) {
        out.push(path + '.where must be one of ' + WHERE.join(', ') + '.');
      }
      if (own.call(mark, 'style') && STYLES.indexOf(mark.style) < 0) {
        out.push(path + '.style must be one of ' + STYLES.join(', ') + '.');
      }
      ['color', 'ring'].forEach(function (field) {
        var fault = own.call(mark, field) ? colorFault(mark[field]) : '';
        if (fault) out.push(path + '.' + field + ' ' + fault + '.');
      });
      for (key in RANGES) {
        if (!own.call(mark, key)) continue;
        range = RANGES[key];
        if (typeof mark[key] !== 'number' || !isFinite(mark[key]) || mark[key] < range[0] || mark[key] > range[1] ||
            (key === 'pieces' && Math.floor(mark[key]) !== mark[key])) {
          out.push(path + '.' + key + ' must be a number from ' + range[0] + ' to ' + range[1] +
            (key === 'pieces' ? ' (whole)' : '') + '.');
        }
      }
      if (mark.kind === WASH && typeof mark.alpha === 'number' && mark.alpha > .6) {
        out.push(path + '.alpha of a wash must not exceed 0.6.');
      }
      return out;
    }
    function idList(value, path, out) {
      if (!Array.isArray(value) || !value.length || value.some(function (id) {
        return typeof id !== 'string' || !ID_PATTERN.test(id);
      })) out.push(path + ' must be a nonempty list of ids.');
    }
    function layerList(value, path, out) {
      var layers = FB.figureKinds ? FB.figureKinds.layers : [];
      if (!Array.isArray(value) || !value.length || value.some(function (id) { return layers.indexOf(id) < 0; })) {
        out.push(path + ' must be a nonempty list of figure layers (' + layers.join(', ') + ').');
      }
    }
    function tierValid(value) {
      return typeof value === 'number' && Math.floor(value) === value && value >= 0 && value <= MAX_TIER;
    }
    function recordFaults(record, path) {
      var out = [], allowed, key, wealth;
      if (!plain(record)) return [path + ' must be an object.'];
      if (record.applies !== APPLIES[0] && record.applies !== APPLIES[1]) {
        return [path + '.applies must be ' + APPLIES.join(' or ') + '.'];
      }
      wealth = record.applies === APPLIES[1];
      allowed = wealth ? ['applies', 'minTier', 'maxTier', 'trim', 'fur', 'layers', 'marks']
        : ['applies', 'quality', 'rarity', 'rarityNot', 'minTier', 'maxTier', 'layers', 'marks'];
      for (key in record) {
        if (own.call(record, key) && allowed.indexOf(key) < 0) out.push(path + '.' + key + ' is not a field here.');
      }
      ['quality', 'rarity', 'rarityNot'].forEach(function (field) {
        if (own.call(record, field)) idList(record[field], path + '.' + field, out);
      });
      if (own.call(record, 'layers')) layerList(record.layers, path + '.layers', out);
      ['minTier', 'maxTier'].forEach(function (field) {
        if (own.call(record, field) && !tierValid(record[field])) {
          out.push(path + '.' + field + ' must be a whole tier from 0 to ' + MAX_TIER + '.');
        }
      });
      if (wealth && (!own.call(record, 'minTier') || !own.call(record, 'maxTier'))) {
        out.push(path + ' needs minTier and maxTier.');
      }
      if (typeof record.minTier === 'number' && typeof record.maxTier === 'number' && record.minTier > record.maxTier) {
        out.push(path + '.minTier must not exceed maxTier.');
      }
      ['trim', 'fur'].forEach(function (field) {
        if (own.call(record, field) && (typeof record[field] !== 'number' || !isFinite(record[field]) ||
            record[field] < 0 || record[field] > .3)) out.push(path + '.' + field + ' must be a number from 0 to 0.3.');
      });
      if (!Array.isArray(record.marks)) out.push(path + '.marks must be a list.');
      else if (record.marks.length > 12) out.push(path + '.marks may hold at most 12 marks.');
      else record.marks.forEach(function (mark, i) { out = out.concat(markFaults(mark, path + '.marks[' + i + ']')); });
      return out;
    }
    /* Readable faults of a finish table; an empty list means valid. */
    function faults(table) {
      var out = [];
      if (table === undefined) return out;
      if (!plain(table)) return ['itemFinish must be an object keyed by id.'];
      ids(table).forEach(function (id) {
        if (!ID_PATTERN.test(id)) out.push('itemFinish.' + id + ' is not a valid id.');
        else out = out.concat(recordFaults(table[id], 'itemFinish.' + id));
      });
      return out;
    }

    /* The records that hold for a part, in id order, as a flat mark list. */
    function tierOf(part) {
      var tier = Math.round(Number(part.spec && part.spec.tier) || 0);
      return Math.max(0, Math.min(MAX_TIER, tier));
    }
    function listed(list, value) { return list.indexOf(value) >= 0; }
    function holds(record, part, item, tier, fallbackLayers) {
      if (record.layers) { if (!listed(record.layers, part.layer)) return false; }
      else if (fallbackLayers && !listed(fallbackLayers, part.layer)) return false;
      if (record.minTier !== undefined && tier < record.minTier) return false;
      if (record.maxTier !== undefined && tier > record.maxTier) return false;
      if (item) {
        if (record.quality && !listed(record.quality, item.quality)) return false;
        if (record.rarity && !listed(record.rarity, item.rarity)) return false;
        if (record.rarityNot && listed(record.rarityNot, item.rarity)) return false;
      }
      return true;
    }
    function wealthMarks(record) {
      var marks = [];
      if (record.trim > 0) {
        marks.push({ kind:BAND, where:WHERE[0], style:STYLES[0], width:record.trim, color:COLOR_TOKENS[0], alpha:.9 });
        marks.push({ kind:BAND, where:WHERE[3], style:STYLES[0], width:record.trim, color:COLOR_TOKENS[0], alpha:.9 });
      }
      if (record.fur > 0) {
        marks.push({ kind:BAND, where:WHERE[0], style:STYLES[3], width:record.fur, color:COLOR_TOKENS[1], alpha:.95 });
        marks.push({ kind:BAND, where:WHERE[3], style:STYLES[3], width:record.fur, color:COLOR_TOKENS[1], alpha:.95 });
      }
      return marks.concat(record.marks || []);
    }
    function resolve(part) {
      var table = FBDATA.itemFinish, marks = [], tier, item, wanted;
      if (!part || !plain(table)) return marks;
      tier = tierOf(part);
      item = part.item || null;
      wanted = item ? APPLIES[0] : APPLIES[1];
      ids(table).forEach(function (id) {
        var record = table[id];
        if (!plain(record) || record.applies !== wanted || !holds(record, part, item, tier, item ? null : [BODY_LAYER])) return;
        marks = marks.concat(item ? (record.marks || []) : wealthMarks(record));
      });
      return marks;
    }

    /* Geometry shared by the figure and the bust: quadratic paths along
       the collar, chest, front and hem, from the body frame. */
    function geometry(part) {
      var frame = part.frame, body = part.body || null, u = frame.headH || 70;
      var nb = frame.neckBase, ch = frame.chest, cx = frame.cx !== undefined ? frame.cx : nb.x;
      var figureFrame = !!body && body.hemY !== undefined;
      var bottom = figureFrame ? body.hemY - u * .12 : ch.y + (ch.y - nb.y) * .8;
      var paths = {
        collar:[cx - nb.half * 1.05, nb.y, cx, nb.y + u * .34, cx + nb.half * 1.05, nb.y],
        chest:[cx - ch.half * .8, ch.y + u * .1, cx, ch.y + u * .12, cx + ch.half * .8, ch.y + u * .1],
        front:[cx, nb.y + u * .26, cx, (nb.y + bottom) / 2, cx, bottom]
      };
      var hemHalf, sag, rise;
      if (figureFrame) {
        hemHalf = body.hipHalf * (body.floorLength ? 1.62 : 1.18);
        sag = u * (body.floorLength ? .07 : .05);
        rise = u * .1;
        paths.hem = [cx - hemHalf * .97, body.hemY - rise, cx, body.hemY + sag - rise,
          cx + hemHalf * .97, body.hemY - rise];
      }
      return { u:u, cx:cx, nb:nb, ch:ch, figure:figureFrame, bottom:bottom, paths:paths, body:body };
    }
    function pointAt(path, t) {
      var m = 1 - t;
      return { x:m * m * path[0] + 2 * m * t * path[2] + t * t * path[4],
        y:m * m * path[1] + 2 * m * t * path[3] + t * t * path[5] };
    }
    function normalAt(path, t) {
      var m = 1 - t, dx = 2 * m * (path[2] - path[0]) + 2 * t * (path[4] - path[2]);
      var dy = 2 * m * (path[3] - path[1]) + 2 * t * (path[5] - path[3]);
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      return { x:-dy / len, y:dx / len };
    }
    function pathLength(path) {
      var total = 0, prev = pointAt(path, 0), i, next;
      for (i = 1; i <= 12; i++) {
        next = pointAt(path, i / 12);
        total += Math.sqrt(Math.pow(next.x - prev.x, 2) + Math.pow(next.y - prev.y, 2));
        prev = next;
      }
      return total;
    }
    function strokePath(ctx, path) {
      ctx.beginPath();
      ctx.moveTo(path[0], path[1]);
      ctx.quadraticCurveTo(path[2], path[3], path[4], path[5]);
      ctx.stroke();
    }
    function hashText(text) {
      var h = 2166136261, i;
      for (i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    }
    /* A copy draws from its own seed; a wardrobe garment from its tier and
       kind. Noise never reads the RNG stream. */
    function seedOf(part, tier) {
      if (part.item && part.item.visualSeed !== undefined) return (part.item.visualSeed >>> 0) % 100003;
      return hashText('finish|' + tier + '|' + (part.kind || '') + '|' + (part.layer || '')) % 100003;
    }
    function noise(seed, k) { return FB.noise2(seed, k); }
    function paletteOf(part) {
      var cloth = part.cloth || {};
      var palette = {};
      palette[COLOR_TOKENS[0]] = cloth.trim || [200, 170, 90];
      palette[COLOR_TOKENS[1]] = cloth.fur || [232, 226, 210];
      palette[COLOR_TOKENS[2]] = cloth.base || [120, 100, 80];
      palette[COLOR_TOKENS[3]] = cloth.deep || cloth.dark || [60, 48, 40];
      palette[COLOR_TOKENS[4]] = cloth.light || [180, 160, 140];
      palette[COLOR_TOKENS[5]] = E.GOLD;
      palette[COLOR_TOKENS[6]] = GOLD_LIGHT;
      palette[COLOR_TOKENS[7]] = INK;
      return palette;
    }
    function colorOf(value, palette) { return typeof value === 'string' ? palette[value] : value; }

    function drawBand(ctx, g, mark, palette, q, seed, fine) {
      var path = g.paths[mark.where], color = colorOf(mark.color, palette);
      var alpha = mark.alpha === undefined ? .92 : mark.alpha;
      var w = mark.width * g.u, len, n, i, t, p, nrm, s, reach;
      if (!path) return;
      if (mark.style === STYLES[1]) {
        E.ink(ctx, Math.max(.8, w), color, alpha, q);
        if (ctx.setLineDash) ctx.setLineDash([w * 2.6, w * 2.2]);
        strokePath(ctx, path);
        return;
      }
      if (mark.style === STYLES[0]) {
        E.ink(ctx, w, color, alpha, q);
        strokePath(ctx, path);
        return;
      }
      len = pathLength(path);
      if (mark.style === STYLES[4]) {
        E.ink(ctx, w, color, alpha, q);
        strokePath(ctx, path);
        E.ink(ctx, Math.max(.6, w * .3), GOLD_LIGHT, .85, q);
        strokePath(ctx, path);
        return;
      }
      if (mark.style === STYLES[2]) {
        E.ink(ctx, w, color, alpha * .75, q);
        strokePath(ctx, path);
        if (!fine) return;
        E.ink(ctx, Math.max(.6, w * .22), GOLD_LIGHT, .85, q);
        strokePath(ctx, path);
        n = Math.max(4, Math.round(len / Math.max(2, w * 1.3)));
        for (i = 0; i < n; i++) {
          p = pointAt(path, (i + .5) / n);
          E.fEll(ctx, p.x, p.y, w * .24, w * .3, E.shadeV2(color, i % 2 ? .38 : -.3), .95, .6);
        }
        return;
      }
      /* fur: a soft base and short hairs standing off both sides */
      E.ink(ctx, w * .8, color, alpha, q);
      strokePath(ctx, path);
      if (!fine) return;
      n = Math.max(6, Math.round(len / Math.max(1.4, w * .3)));
      for (i = 0; i < n; i++) {
        t = (i + .5) / n;
        p = pointAt(path, t);
        nrm = normalAt(path, t);
        s = noise(seed + i, 3);
        reach = w * (.42 + .35 * s);
        E.ink(ctx, Math.max(.6, w * .09), E.shadeV2(color, i % 3 ? .18 : -.2), .8, q);
        ctx.beginPath();
        ctx.moveTo(p.x - nrm.x * reach * .3, p.y - nrm.y * reach * .3);
        ctx.lineTo(p.x + nrm.x * reach, p.y + nrm.y * reach);
        ctx.stroke();
      }
    }
    function drawGems(ctx, g, mark, palette, q, fine) {
      var path = g.paths[mark.where], color = colorOf(mark.color, palette), n = mark.pieces;
      var r = mark.size * g.u, i, p;
      if (!path || !fine) return;
      for (i = 0; i < n; i++) {
        p = pointAt(path, n === 1 ? .5 : .14 + .72 * (i / (n - 1)));
        E.gemDot(ctx, p.x, p.y, r, color, q);
      }
    }
    function drawPatch(ctx, g, mark, palette, q, seed, fine) {
      var size = mark.size * g.u, color = colorOf(mark.color, palette);
      var alpha = mark.alpha === undefined ? .8 : mark.alpha;
      var reach = g.figure ? g.u * .6 : (g.ch.y - g.nb.y) * .7;
      var x = g.cx + (noise(seed, 1) - .5) * g.ch.half * 1.1;
      var y = Math.min(g.ch.y + g.u * (.1 + noise(seed, 2) * .5), g.ch.y + reach);
      ctx.translate(x, y);
      ctx.rotate((noise(seed, 4) - .5) * .4);
      ctx.fillStyle = E.cssV2(E.shadeV2(color, .06), alpha);
      ctx.fillRect(-size / 2, -size / 2, size, size * .9);
      if (fine) {
        E.ink(ctx, Math.max(.6, size * .08), E.shadeV2(color, -.3), .8, q);
        if (ctx.setLineDash) ctx.setLineDash([size * .2, size * .14]);
        ctx.strokeRect(-size / 2 + size * .08, -size / 2 + size * .08, size * .84, size * .74);
      }
    }
    function drawFray(ctx, g, mark, palette, q, seed, fine) {
      var path = g.paths.hem, color = colorOf(mark.color, palette);
      var alpha = mark.alpha === undefined ? .6 : mark.alpha;
      var n = mark.pieces || 14, i, p, len, dx;
      if (!path) return;
      E.ink(ctx, Math.max(.7, g.u * .018), color, alpha * .8, q);
      if (ctx.setLineDash) ctx.setLineDash([g.u * .09, g.u * .05]);
      strokePath(ctx, path);
      if (ctx.setLineDash) ctx.setLineDash([]);
      if (!fine) return;
      for (i = 0; i < n; i++) {
        p = pointAt(path, (i + .5) / n);
        len = mark.length * g.u * (.5 + noise(seed + i, 5));
        dx = (noise(seed + i, 6) - .5) * len * .9;
        E.ink(ctx, Math.max(.5, g.u * .01), color, alpha, q);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + dx, p.y - len);
        ctx.stroke();
      }
    }
    function drawWash(ctx, g, mark, palette) {
      var color = colorOf(mark.color, palette), nb = g.nb, ch = g.ch, u = g.u, cx = g.cx;
      ctx.fillStyle = E.cssV2(color, mark.alpha);
      if (g.figure) {
        ctx.fillRect(cx - u * 4, nb.y - u * .2, u * 8, g.body.hemY + u - nb.y);
        return;
      }
      ctx.beginPath();
      ctx.moveTo(cx - nb.half * 1.1, nb.y + u * .04);
      ctx.lineTo(cx + nb.half * 1.1, nb.y + u * .04);
      ctx.lineTo(cx + ch.half * .8, ch.y);
      ctx.lineTo(cx + ch.half * .85, g.bottom);
      ctx.lineTo(cx - ch.half * .85, g.bottom);
      ctx.lineTo(cx - ch.half * .8, ch.y);
      ctx.closePath();
      ctx.fill();
    }
    function drawMedallion(ctx, g, mark, palette, q, fine) {
      var color = colorOf(mark.color, palette);
      var ring = colorOf(mark.ring === undefined ? COLOR_TOKENS[5] : mark.ring, palette);
      var alpha = mark.alpha === undefined ? .95 : mark.alpha, r = mark.size * g.u;
      var x = g.cx, y = g.ch.y - g.u * .02, i, a;
      if (fine) {
        E.ink(ctx, Math.max(.7, r * .1), ring, .9, q);
        for (i = 0; i < 8; i++) {
          a = i * Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1);
          ctx.lineTo(x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.55);
          ctx.stroke();
        }
      }
      E.fEll(ctx, x, y, r, r, color, alpha);
      E.ink(ctx, Math.max(.8, r * .16), ring, .95, q);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, E.TAU);
      ctx.stroke();
      E.fEll(ctx, x, y, r * .3, r * .3, GOLD_LIGHT, .9);
    }
    function paintMarks(ctx, part, marks, tier) {
      var g = geometry(part), palette = paletteOf(part), q = part.quality || null, seed = seedOf(part, tier);
      var fine = !q || q.fine !== false;
      marks.forEach(function (mark, index) {
        var k = seed + index * 7;
        ctx.save();
        try {
          if (mark.kind === BAND) drawBand(ctx, g, mark, palette, q, k, fine);
          else if (mark.kind === GEMS) drawGems(ctx, g, mark, palette, q, fine);
          else if (mark.kind === PATCH) drawPatch(ctx, g, mark, palette, q, k, fine);
          else if (mark.kind === FRAY) drawFray(ctx, g, mark, palette, q, k, fine);
          else if (mark.kind === WASH) drawWash(ctx, g, mark, palette);
          else if (mark.kind === MEDALLION) drawMedallion(ctx, g, mark, palette, q, fine);
        } finally { ctx.restore(); }
      });
    }
    function finishHook(part) {
      var marks;
      if (!part || !part.frame || !part.frame.neckBase || !part.frame.chest) return null;
      marks = resolve(part);
      if (!marks.length) return null;
      return { paint:function (ctx, decorated) { paintMarks(ctx, decorated, marks, tierOf(decorated)); } };
    }
    FB.itemFinish = {
      applies:APPLIES.slice(), marks:Object.keys(MARKS), where:WHERE.slice(), styles:STYLES.slice(), colors:COLOR_TOKENS.slice(),
      maxTier:MAX_TIER, faults:faults, resolve:resolve
    };
    figure.setHook('finish', finishHook);
  })();
  /* ===== end quality, rarity and wealth finish ===== */
})();
