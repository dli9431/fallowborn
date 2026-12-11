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
  /* ===== Figures and garments: per-copy variation =====
     A worn kind with a table in FBDATA.itemVariation (data/item_variation.js)
     draws each copy differently: a pattern, an embroidery band, a trim
     width, a collar, a clasp and a small cut detail, each chosen from the
     table by the copy's visual seed and motif. An option's weight may be
     scaled by the culture that made the copy (item.origin.culture) where the
     table says so. The choice is a pure read of saved visual fields and the
     table (FB.noise2, never gameplay RNG), so a copy paints alike every
     time and after a save and restore. Pattern fills come from small cached
     tiles. kit.variation installs here; a kind with no table, or a part with
     no item, adds nothing. FB.itemVariation.paintCard draws the same choice
     on the item card picture. docs/designs/items.md (Figures and garments)
     is the reference. */
  var VARIATION_FACETS = ['patterns', 'bands', 'trims', 'collars', 'clasps', 'cuts'];
  var VARIATION_FORMS = {
    patterns:['plain', 'stripe', 'check', 'lozenge', 'roundels', 'scatter'],
    bands:['none', 'collar', 'cuff', 'hem', 'chest', 'upperSleeve'],
    collars:['round', 'vee', 'square', 'standing', 'band', 'keyhole'],
    clasps:['none', 'toggle', 'brooch', 'buckle', 'pin', 'ties', 'frog'],
    cuts:['none', 'sideSlit', 'frontSlit', 'gores', 'patchPocket', 'vent']
  };
  var VARIATION_SALTS = { patterns:1, bands:2, trims:3, collars:4, clasps:5, cuts:6, size:7, tone:8,
    variant:9 };
  var VARIATION_ID = /^[A-Za-z][A-Za-z0-9_]*$/;
  var MAX_WEIGHT = 1000, MAX_TRIM = 8, TAU = 6.2832;
  /* The one key of FBDATA.itemVariation that is not a kind's table. */
  var SCHEMA_KEY = 'schema';
  function varOwn(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function varPlain(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value) &&
      Object.getPrototypeOf(value) === Object.prototype;
  }
  function varNumber(value, low, high) {
    return typeof value === 'number' && isFinite(value) && value >= low && value <= high;
  }
  /* Pure check of data.itemVariation; returns readable faults. */
  function variationFaults(data) {
    data = data || FBDATA;
    var out = [], tables = data.itemVariation;
    function bad(path, message) { out.push(path + ' ' + message); }
    if (tables === undefined) return out;
    if (!varPlain(tables)) { bad('itemVariation', 'must be an object keyed by kind id.'); return out; }
    if (varOwn(tables, SCHEMA_KEY) && tables[SCHEMA_KEY] !== 1) bad('itemVariation.' + SCHEMA_KEY, 'must be 1.');
    Object.keys(tables).forEach(function (kind) {
      var table = tables[kind], path = 'itemVariation.' + kind, any = false;
      if (kind === SCHEMA_KEY) return;
      if (!VARIATION_ID.test(kind) || kind in Object.prototype) {
        bad(path, 'needs a letter followed by letters, digits or underscores.');
        return;
      }
      if (!varPlain(table)) { bad(path, 'must be an object.'); return; }
      Object.keys(table).forEach(function (facet) {
        if (VARIATION_FACETS.indexOf(facet) < 0) {
          bad(path + '.' + facet, 'is not a variation facet (' + VARIATION_FACETS.join(', ') + ').');
        }
      });
      VARIATION_FACETS.forEach(function (facet) {
        if (!varOwn(table, facet)) return;
        var list = table[facet], fpath = path + '.' + facet, total = 0, seen = {};
        if (!Array.isArray(list) || !list.length) { bad(fpath, 'must be a list of options.'); return; }
        any = true;
        list.forEach(function (option, index) {
          var opath = fpath + '[' + index + ']';
          if (!varPlain(option)) { bad(opath, 'must be an object.'); return; }
          Object.keys(option).forEach(function (field) {
            var allowed = field === 'form' || field === 'weight' || field === 'cultures' ||
              (facet === 'trims' && field === 'width');
            if (!allowed) bad(opath + '.' + field, 'is not an option field.');
          });
          if (typeof option.form !== 'string' || !VARIATION_ID.test(option.form) || option.form in Object.prototype) {
            bad(opath + '.form', 'needs a letter followed by letters, digits or underscores.');
          } else if (VARIATION_FORMS[facet] && VARIATION_FORMS[facet].indexOf(option.form) < 0) {
            bad(opath + '.form', 'must be one of ' + VARIATION_FORMS[facet].join(', ') + '.');
          } else if (varOwn(seen, option.form)) {
            bad(opath + '.form', 'repeats ' + option.form + '.');
          }
          seen[option.form] = true;
          if (option.weight !== undefined && !varNumber(option.weight, 0, MAX_WEIGHT)) {
            bad(opath + '.weight', 'must be a number from 0 to ' + MAX_WEIGHT + '.');
          }
          if (facet === 'trims' && !varNumber(option.width, 0, MAX_TRIM)) {
            bad(opath + '.width', 'must be a number from 0 to ' + MAX_TRIM + '.');
          }
          if (option.cultures !== undefined) {
            if (!varPlain(option.cultures)) {
              bad(opath + '.cultures', 'must be an object of culture id to weight multiplier.');
            } else {
              Object.keys(option.cultures).forEach(function (culture) {
                if (!varNumber(option.cultures[culture], 0, MAX_WEIGHT)) {
                  bad(opath + '.cultures.' + culture, 'must be a number from 0 to ' + MAX_WEIGHT + '.');
                }
                if (varPlain(data.cultures) && !varOwn(data.cultures, culture)) {
                  bad(opath + '.cultures.' + culture, 'names an unknown culture.');
                }
              });
            }
          }
          total += varNumber(option.weight, 0, MAX_WEIGHT) ? option.weight : 1;
        });
        if (!(total > 0)) bad(fpath, 'needs at least one option with a positive weight.');
      });
      if (!any) bad(path, 'needs at least one facet.');
    });
    return out;
  }

  /* Seeded draws: the copy's visual seed mixed with its motif. */
  function textHash(text) {
    var h = 2166136261, i;
    for (i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function drawUnit(seed, salt) {
    var h = Math.imul(seed ^ Math.imul(salt + 1, 0x9E3779B1), 0x85EBCA6B);
    h ^= h >>> 15; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 13;
    return FB.noise2((h >>> 12) & 0xFFFFF, (h & 0xFFF) + salt * 4099);
  }
  function weighted(list, seed, salt, culture) {
    var weights = [], total = 0, i, w, o;
    for (i = 0; i < list.length; i++) {
      o = list[i];
      w = typeof o.weight === 'number' ? o.weight : 1;
      if (culture && o.cultures && varOwn(o.cultures, culture)) w *= o.cultures[culture];
      weights.push(w); total += w;
    }
    if (!(total > 0)) return list[0];
    var roll = drawUnit(seed, salt) * total;
    for (i = 0; i < list.length; i++) {
      if (roll < weights[i]) return list[i];
      roll -= weights[i];
    }
    return list[list.length - 1];
  }
  function variationTable(kind) {
    var tables = FBDATA.itemVariation;
    return tables && typeof kind === 'string' && kind && kind !== SCHEMA_KEY && varOwn(tables, kind) &&
      varPlain(tables[kind])
      ? tables[kind] : null;
  }
  /* The choices one copy draws from a kind's table; null without a table. */
  function chooseVariation(kind, item) {
    var table = variationTable(kind);
    if (!table || !item) return null;
    var seed = ((item.visualSeed >>> 0) ^ textHash(String(item.motif || ''))) >>> 0;
    var culture = item.origin && typeof item.origin.culture === 'string' ? item.origin.culture : '';
    var out = { kind:kind, seed:seed, pattern:'plain', band:'none', trim:'', trimWidth:0,
      collar:'', clasp:'none', cut:'none', size:Math.floor(drawUnit(seed, VARIATION_SALTS.size) * 3),
      tone:drawUnit(seed, VARIATION_SALTS.tone) < .5 ? -1 : 1,
      variant:Math.floor(drawUnit(seed, VARIATION_SALTS.variant) * 4) };
    var pick;
    if (table.patterns) out.pattern = weighted(table.patterns, seed, VARIATION_SALTS.patterns, culture).form;
    if (table.bands) out.band = weighted(table.bands, seed, VARIATION_SALTS.bands, culture).form;
    if (table.trims) {
      pick = weighted(table.trims, seed, VARIATION_SALTS.trims, culture);
      out.trim = pick.form; out.trimWidth = pick.width;
    }
    if (table.collars) out.collar = weighted(table.collars, seed, VARIATION_SALTS.collars, culture).form;
    if (table.clasps) out.clasp = weighted(table.clasps, seed, VARIATION_SALTS.clasps, culture).form;
    if (table.cuts) out.cut = weighted(table.cuts, seed, VARIATION_SALTS.cuts, culture).form;
    out.signature = [out.pattern, out.band, out.trim, out.trimWidth, out.collar, out.clasp, out.cut,
      out.size, out.tone, out.variant].join('/');
    return out;
  }
  /* The visual key token a kind with a table adds: the table's content
     and the culture that made the copy; empty for a kind with none. */
  var tableHashes = {};
  function variationKey(kind, origin) {
    var table = variationTable(kind);
    if (!table) return '';
    var cached = tableHashes[kind];
    if (!cached || cached.table !== table) {
      cached = tableHashes[kind] = { table:table, hash:textHash(JSON.stringify(table)).toString(36) };
    }
    return 'var' + cached.hash + (origin && typeof origin.culture === 'string' ? '.' + origin.culture : '');
  }

  /* Cached pattern tiles: one small canvas per pattern, tone, colour, size
     and device resolution, filled from, never stroked per figure. */
  var TILE_UNITS = [12, 16, 22];
  var tileCache = {}, tileCount = 0;
  function patternTile(choice, rgb, res) {
    if (typeof document === 'undefined' || choice.pattern === 'plain') return null;
    var key = [choice.pattern, choice.size, choice.tone, choice.variant, rgb.join(','), res].join('|');
    if (varOwn(tileCache, key)) return tileCache[key];
    if (tileCount >= 48) { tileCache = {}; tileCount = 0; }
    var units = TILE_UNITS[choice.size] || 16, px = Math.max(4, Math.round(units * res));
    var canvas = document.createElement('canvas');
    canvas.width = px; canvas.height = px;
    var c = canvas.getContext && canvas.getContext('2d');
    if (!c) return null;
    var bridge = FB.portraitFigureBridge;
    var tone = bridge.cssV2(bridge.shadeV2(rgb, choice.tone * .2));
    var h = units / 2, p = choice.pattern, i, d;
    c.scale(px / units, px / units);
    c.fillStyle = tone; c.strokeStyle = tone; c.lineWidth = 1.2; c.lineCap = 'round';
    if (p === 'stripe') {
      c.fillRect(h - 1.4, 0, 2.8, units);
    } else if (p === 'check') {
      c.globalAlpha = .6; c.fillRect(h - 2.2, 0, 4.4, units); c.fillRect(0, h - 2.2, units, 4.4);
    } else if (p === 'lozenge') {
      c.beginPath(); c.moveTo(h, 1); c.lineTo(units - 1, h); c.lineTo(h, units - 1); c.lineTo(1, h);
      c.closePath(); c.stroke();
    } else if (p === 'roundels') {
      c.beginPath(); c.arc(h, h, units * .2, 0, TAU); c.fill();
    } else {
      var dots = [[.22, .25], [.68, .2], [.45, .62], [.82, .78]];
      for (i = 0; i < 3; i++) {
        d = dots[(i + choice.variant) % 4];
        c.beginPath(); c.arc(d[0] * units, d[1] * units, 1 + (i === 0 ? .5 : 0), 0, TAU); c.fill();
      }
    }
    tileCache[key] = canvas; tileCount++;
    return canvas;
  }

  /* Named points of the garment from the part's body frame; a bust frame
     lacks waist and hip, so those fall back to proportions of the head. */
  function variationGeometry(part) {
    var f = part.frame || {}, b = part.body || {};
    var hh = f.headH || b.headH || 40, cx = f.cx !== undefined ? f.cx : (b.cx || 0);
    var neck = f.neckBase || { x:cx, y:(b.shoulderY || 0) - 4, half:hh * .3 };
    var chest = f.chest || { x:cx, y:neck.y + hh * .8, half:hh * .75 };
    var waist = f.waist || null, hip = f.hip || null;
    var waistY = waist ? waist.y : chest.y + hh * .9;
    var hemY = typeof b.hemY === 'number' ? b.hemY : (hip ? hip.y + hh * .5 : waistY + hh * 1.2);
    var wide = Math.max(chest.half, waist ? waist.half : 0, hip ? hip.half : 0);
    return { hh:hh, cx:cx, neck:neck, chest:chest, waistY:waistY, hemY:hemY, wide:wide,
      right:f.right && f.right.shoulder || { x:cx - wide, y:neck.y + hh * .1 },
      left:f.left && f.left.shoulder || { x:cx + wide, y:neck.y + hh * .1 } };
  }
  function colorOf(part, item) {
    var bridge = FB.portraitFigureBridge, cloth = part.cloth || {};
    var raw = Array.isArray(cloth.base) ? cloth.base : cloth.raw;
    if (Array.isArray(raw) && raw.length >= 3) return raw;
    var art = item && item.art, list = art && art.cloths;
    var hex = Array.isArray(list) ? list[0] : (typeof list === 'string' ? list : '');
    return hex && bridge.hexToRgbV2(hex) || [120, 100, 80];
  }
  function accentOf(item, base, seed) {
    var bridge = FB.portraitFigureBridge, art = item && item.art, list, rgb;
    list = art && (art.threads || art.trims);
    if (list && !Array.isArray(list)) list = [list];
    if (list && list.length) {
      rgb = bridge.hexToRgbV2(list[seed % list.length]);
      if (rgb) return rgb;
    }
    return bridge.shadeV2(base, .3);
  }

  /* The drawing of one choice, inside the garment's clip. */
  function paintChoice(ctx, part, choice) {
    var bridge = FB.portraitFigureBridge, item = part.item;
    var g = variationGeometry(part), hh = g.hh, cx = g.cx, base = colorOf(part, item);
    var trim = part.cloth && part.cloth.trim;
    var accentCss = bridge.cssV2(accentOf(item, Array.isArray(trim) ? trim : base, choice.seed % 97));
    var darkCss = bridge.cssV2(bridge.shadeV2(base, -.3));
    var fine = !(part.quality && part.quality.fine === false);
    var res = Math.min(4, Math.max(1, Math.ceil(part.quality && part.quality.scale || 1)));
    var top = g.neck.y + hh * .1, edge = g.wide * 1.35, mark = Math.max(.8, hh * .02);
    var tile = fine ? patternTile(choice, base, res) : null, y, i, n, bx;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (tile) {
      var pattern = ctx.createPattern(tile, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.globalAlpha = .55;
        ctx.scale(1 / res, 1 / res);
        ctx.fillStyle = pattern;
        ctx.fillRect((cx - edge) * res, top * res, edge * 2 * res, (g.hemY - top) * res);
        ctx.restore();
      }
    }
    /* trim: a border along the hem and down the front opening */
    if (choice.trimWidth > 0) {
      ctx.strokeStyle = accentCss; ctx.lineWidth = choice.trimWidth * hh / 40;
      ctx.beginPath(); ctx.moveTo(cx - edge, g.hemY - hh * .04); ctx.lineTo(cx + edge, g.hemY - hh * .04);
      ctx.moveTo(cx, g.neck.y + hh * .25); ctx.lineTo(cx, g.hemY - hh * .04);
      ctx.stroke();
    }
    /* embroidery band */
    var bandH = hh * .12;
    function band(x0, x1, y0) {
      ctx.fillStyle = darkCss; ctx.globalAlpha = .55; ctx.fillRect(x0, y0, x1 - x0, bandH);
      ctx.globalAlpha = 1; ctx.strokeStyle = accentCss; ctx.lineWidth = mark;
      ctx.beginPath(); ctx.moveTo(x0, y0 + bandH * .18); ctx.lineTo(x1, y0 + bandH * .18);
      ctx.moveTo(x0, y0 + bandH * .82); ctx.lineTo(x1, y0 + bandH * .82); ctx.stroke();
      if (!fine) return;
      ctx.fillStyle = accentCss;
      n = Math.max(2, Math.floor((x1 - x0) / (hh * .1)));
      for (i = 0; i < n; i++) {
        bx = x0 + (i + .5) * (x1 - x0) / n;
        ctx.beginPath(); ctx.arc(bx, y0 + bandH * .5, mark * .8, 0, TAU); ctx.fill();
      }
    }
    if (choice.band === 'collar') band(cx - g.neck.half * 1.5, cx + g.neck.half * 1.5, g.neck.y + hh * .02);
    else if (choice.band === 'chest') band(cx - g.chest.half * .85, cx + g.chest.half * .85, g.chest.y - hh * .1);
    else if (choice.band === 'hem') band(cx - edge * .8, cx + edge * .8, g.hemY - bandH * 1.5);
    else if (choice.band === 'upperSleeve') {
      band(g.right.x - hh * .1, g.right.x + hh * .3, g.right.y + hh * .35);
      band(g.left.x - hh * .3, g.left.x + hh * .1, g.left.y + hh * .35);
    } else if (choice.band === 'cuff') {
      band(g.right.x - hh * .2, g.right.x + hh * .2, g.right.y + hh * 2);
      band(g.left.x - hh * .2, g.left.x + hh * .2, g.left.y + hh * 2);
    }
    /* collar */
    var nh = g.neck.half, ny = g.neck.y;
    ctx.strokeStyle = darkCss; ctx.lineWidth = mark * 1.3; ctx.beginPath();
    if (choice.collar === 'round') {
      ctx.arc(cx, ny, nh * 1.1, .15 * Math.PI, .85 * Math.PI);
    } else if (choice.collar === 'vee') {
      ctx.moveTo(cx - nh, ny); ctx.lineTo(cx, ny + hh * .35); ctx.lineTo(cx + nh, ny);
    } else if (choice.collar === 'square') {
      ctx.moveTo(cx - nh, ny); ctx.lineTo(cx - nh, ny + hh * .16);
      ctx.lineTo(cx + nh, ny + hh * .16); ctx.lineTo(cx + nh, ny);
    } else if (choice.collar === 'standing') {
      ctx.rect(cx - nh * 1.05, ny - hh * .06, nh * 2.1, hh * .12);
    } else if (choice.collar === 'band') {
      ctx.arc(cx, ny - hh * .02, nh * 1.15, .1 * Math.PI, .9 * Math.PI);
      ctx.moveTo(cx + nh * 1.05 * Math.cos(.1 * Math.PI), ny + hh * .1 + nh * 1.05 * Math.sin(.1 * Math.PI));
      ctx.arc(cx, ny + hh * .1, nh * 1.05, .1 * Math.PI, .9 * Math.PI);
    } else if (choice.collar === 'keyhole') {
      ctx.arc(cx, ny + hh * .1, nh * .45, 0, TAU);
      ctx.moveTo(cx, ny + hh * .1 + nh * .45); ctx.lineTo(cx, ny + hh * .4);
    }
    ctx.stroke();
    /* clasp */
    ctx.fillStyle = accentCss; ctx.strokeStyle = accentCss; ctx.lineWidth = mark;
    var cy = g.chest.y, wy = g.waistY;
    if (choice.clasp === 'toggle') {
      for (i = 0; i < 3; i++) {
        y = cy + i * hh * .3 - hh * .1;
        ctx.beginPath(); ctx.moveTo(cx - hh * .08, y); ctx.lineTo(cx + hh * .08, y); ctx.stroke();
      }
    } else if (choice.clasp === 'brooch') {
      ctx.beginPath(); ctx.arc(g.right.x + hh * .2, g.right.y + hh * .3, hh * .07, 0, TAU); ctx.fill();
      ctx.strokeStyle = darkCss; ctx.stroke();
    } else if (choice.clasp === 'buckle') {
      ctx.strokeRect(cx - hh * .1, wy - hh * .07, hh * .2, hh * .14);
    } else if (choice.clasp === 'pin') {
      ctx.beginPath(); ctx.moveTo(cx - hh * .12, cy - hh * .05); ctx.lineTo(cx + hh * .12, cy + hh * .05); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx - hh * .12, cy - hh * .05, mark * 1.4, 0, TAU); ctx.fill();
    } else if (choice.clasp === 'ties') {
      ctx.beginPath(); ctx.moveTo(cx, ny + hh * .12); ctx.lineTo(cx - hh * .1, ny + hh * .4);
      ctx.moveTo(cx, ny + hh * .12); ctx.lineTo(cx + hh * .1, ny + hh * .4); ctx.stroke();
    } else if (choice.clasp === 'frog') {
      for (i = 0; i < 3; i++) {
        y = cy + i * hh * .28 - hh * .1;
        ctx.beginPath(); ctx.arc(cx - hh * .06, y, hh * .05, 0, TAU);
        ctx.moveTo(cx + hh * .11, y); ctx.arc(cx + hh * .06, y, hh * .05, 0, TAU); ctx.stroke();
      }
    }
    /* small cut details */
    ctx.strokeStyle = darkCss; ctx.lineWidth = mark * 1.2;
    var hem = g.hemY;
    if (choice.cut === 'sideSlit') {
      ctx.beginPath(); ctx.moveTo(cx - edge * .78, hem); ctx.lineTo(cx - edge * .74, hem - hh * .55);
      ctx.moveTo(cx + edge * .78, hem); ctx.lineTo(cx + edge * .74, hem - hh * .55); ctx.stroke();
    } else if (choice.cut === 'frontSlit') {
      ctx.beginPath(); ctx.moveTo(cx, hem); ctx.lineTo(cx, hem - hh * .9); ctx.stroke();
    } else if (choice.cut === 'gores') {
      ctx.beginPath(); ctx.moveTo(cx - g.wide * .7, wy); ctx.lineTo(cx - edge * .6, hem);
      ctx.moveTo(cx + g.wide * .7, wy); ctx.lineTo(cx + edge * .6, hem); ctx.stroke();
    } else if (choice.cut === 'patchPocket') {
      ctx.strokeRect(cx + g.wide * .35, wy + hh * .15, hh * .24, hh * .22);
    } else if (choice.cut === 'vent') {
      ctx.beginPath(); ctx.moveTo(cx - hh * .12, hem); ctx.lineTo(cx, hem - hh * .3);
      ctx.lineTo(cx + hh * .12, hem); ctx.stroke();
    }
    ctx.restore();
  }

  function variationHook(part) {
    if (!part || !part.item) return null;
    /* the worn copy's own art kind names the table (a declared kind is
       the art kind of the items that wear it) */
    var choice = chooseVariation(part.item.art && part.item.art.kind, part.item);
    if (!choice) return null;
    return { choice:choice, paint:function (ctx, p) { paintChoice(ctx, p, choice); } };
  }
  figure.setHook('variation', variationHook);

  /* The item card picture: the garment silhouette's frame in card pixels
     (the silhouette the card draws for a worn garment), clipped to it. */
  function paintCard(ctx, item, width, height, scale) {
    if (!item || !item.art || width < 96) return false;
    var choice = chooseVariation(item.art.kind, item);
    if (!choice) return false;
    var cx = width / 2, cy = height / 2, s = scale;
    var part = { item:item, kind:item.art.kind, quality:{ scale:1, fine:true }, cloth:null,
      frame:{ cx:cx, headH:18 * s, neckBase:{ x:cx, y:cy - 31 * s, half:8 * s },
        chest:{ x:cx, y:cy - 8 * s, half:24 * s }, waist:{ x:cx, y:cy + 10 * s, half:23 * s },
        hip:{ x:cx, y:cy + 26 * s, half:23 * s },
        right:{ shoulder:{ x:cx - 28 * s, y:cy - 27 * s } },
        left:{ shoulder:{ x:cx + 28 * s, y:cy - 27 * s } } },
      body:{ hemY:cy + 33 * s } };
    ctx.save();
    try {
      ctx.beginPath();
      ctx.moveTo(cx - 31 * s, cy - 25 * s); ctx.lineTo(cx - 18 * s, cy - 38 * s);
      ctx.lineTo(cx - 8 * s, cy - 31 * s); ctx.lineTo(cx + 8 * s, cy - 31 * s);
      ctx.lineTo(cx + 18 * s, cy - 38 * s); ctx.lineTo(cx + 31 * s, cy - 25 * s);
      ctx.lineTo(cx + 23 * s, cy + 35 * s); ctx.lineTo(cx - 23 * s, cy + 35 * s);
      ctx.closePath(); ctx.clip();
      paintChoice(ctx, part, choice);
    } finally { ctx.restore(); }
    return true;
  }
  FB.itemVariation = { facets:VARIATION_FACETS.slice(), forms:VARIATION_FORMS,
    faults:variationFaults, choose:chooseVariation, key:variationKey, paintCard:paintCard,
    table:variationTable };
  /* ===== end per-copy variation ===== */

  /* ===== Figures and garments: quality, rarity and wealth finish ===== */
  /* ===== end quality, rarity and wealth finish ===== */
})();
