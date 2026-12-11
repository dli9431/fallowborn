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
      /* A carried hand item is drawn flat in its own place: the garment
         finish (a dye wash over the whole body, a mend, fraying) is for
         worn clothes and armour only. */
      if (part.item && (part.item.slot === 'leftHand' || part.item.slot === 'rightHand' ||
        part.item.slot === 'hand')) return null;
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
