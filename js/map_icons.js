/* Fallowborn: map icons and pen strokes.
   Small pictures for the weather and resources shown on the map
   (js/map_overlays.js) and in their legend: the weather signs, the county
   resource icons with their level marks, and loose groups of pen strokes for
   rain, frost and cracked ground. Everything is drawn in code on a 64 unit
   square and gets one ink line and one parchment edge from its own outline.

   Each picture is painted once per size into a sheet, one canvas per group
   and size, and copied from there. Painted art can replace the drawings by
   filling the same cells in paintCell. Pure presentation. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const INK = '#2c1d12', EDGE = '#f6ecd0', GOLD = '#f0c04a';
  /* the width of one group of pen strokes in CSS pixels, how many different
     groups each style has, and the finest device ratio they are painted at */
  const STROKE_SIZE = 72, STROKE_VARIANTS = 3, STROKE_RATIO = 3;
  const MAX_SHEETS = 8;

  const I = { STROKE_SIZE:STROKE_SIZE, STROKE_VARIANTS:STROKE_VARIANTS };
  FB.mapIcons = I;

  /* ---------- drawing helpers ---------- */
  function fill(c, d, color) { c.fillStyle = color; c.fill(new Path2D(d)); }
  function line(c, d, color, width) {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
    c.stroke(new Path2D(d));
  }
  function oval(c, x, y, rx, ry, color) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = color; c.fill();
  }

  /* ---------- county resources ---------- */
  const RESOURCES = {
    grain:function (c) {
      fill(c, 'M26 40 L38 40 L46 60 Q32 64 18 60 Z', '#c98f2c');
      line(c, 'M28 44 L23 59 M32 44 L32 61 M36 44 L41 59', '#85561a', 1.8);
      for (const ear of [[-0.86, 25], [0.86, 25], [-0.45, 28], [0.45, 28], [0, 30]]) {
        const reach = ear[1];
        c.save(); c.translate(32, 42); c.rotate(ear[0]);
        line(c, 'M0 0 L0 ' + (6 - reach), '#b87f25', 3.4);
        oval(c, 0, -reach, 5.6, 11, INK);
        oval(c, 0, -reach, 4.4, 9.8, '#eebc45');
        oval(c, -1.3, -reach - 2, 1.6, 6, '#ffe59a');
        line(c, 'M-3.6 ' + (4 - reach) + ' L0 ' + (7 - reach) + ' L3.6 ' + (4 - reach) +
          ' M-3.8 ' + (-reach - 2) + ' L0 ' + (1 - reach) + ' L3.8 ' + (-reach - 2), '#9c661c', 1.4);
        c.restore();
      }
      fill(c, 'M23 38 Q32 42 41 38 L41 45 Q32 49 23 45 Z', '#9c3526');
      line(c, 'M23 38 Q32 42 41 38 M23 45 Q32 49 41 45', INK, 1.6);
    },
    timber:function (c) {
      function log(x, y) {
        fill(c, 'M' + (x - 5) + ' ' + (y - 9) + ' L' + (x + 18) + ' ' + (y - 19) + ' Q' + (x + 29) + ' ' +
          (y - 14) + ' ' + (x + 25) + ' ' + y + ' L' + (x + 5) + ' ' + (y + 9) + ' Z', INK);
        fill(c, 'M' + (x - 4) + ' ' + (y - 7.6) + ' L' + (x + 18) + ' ' + (y - 17.2) + ' Q' + (x + 27) + ' ' +
          (y - 13) + ' ' + (x + 23.4) + ' ' + (y - 1) + ' L' + (x + 4) + ' ' + (y + 7.6) + ' Z', '#8a5a30');
        fill(c, 'M' + (x - 2) + ' ' + (y - 8) + ' L' + (x + 18) + ' ' + (y - 17) + ' Q' + (x + 22) + ' ' +
          (y - 16) + ' ' + (x + 23) + ' ' + (y - 13) + ' L' + (x + 4) + ' ' + (y - 5) + ' Z', '#b27b45');
        oval(c, x, y, 10.4, 10.4, INK);
        oval(c, x, y, 8.8, 8.8, '#edc98c');
        c.beginPath(); c.arc(x, y, 5.2, 0, Math.PI * 2);
        c.lineWidth = 1.7; c.strokeStyle = '#a8743c'; c.stroke();
        oval(c, x, y, 1.9, 1.9, '#a8743c');
      }
      log(14, 47); log(35, 47); log(24.5, 29);
    },
    wool:function (c) {
      line(c, 'M22 46 L22 59 M30 48 L30 60 M40 48 L40 60 M47 46 L47 59', '#4a3626', 4.6);
      const puffs = [[20, 30, 10], [30, 24, 11], [41, 24, 11], [50, 31, 10], [49, 41, 9.5], [38, 44, 10.5],
        [26, 43, 10.5], [35, 34, 14]];
      for (const p of puffs) oval(c, p[0], p[1], p[2], p[2], '#d9c9a6');
      for (const p of puffs) oval(c, p[0] - 1.2, p[1] - 1.8, p[2] - 2, p[2] - 2, '#f8f1de');
      line(c, 'M27 31 Q31 35 35 31 M38 37 Q42 41 46 36 M25 41 Q29 44 32 40', '#b9a57d', 1.9);
      fill(c, 'M6 27 Q9 19 18 20 Q24 24 22 33 Q19 43 12 43 Q6 40 6 27 Z', '#4a3626');
      fill(c, 'M17 20 Q25 15 28 20 Q25 26 19 25 Z', '#4a3626');
      oval(c, 13, 28.5, 1.9, 2.2, '#f8f1de');
    },
    horses:function (c) {
      fill(c, 'M40 5 L43 13 Q57 18 59 38 L59 61 L26 61 Q35 51 32 43 Q27 46 22 50 Q13 54 8 47 Q6 41 11 36 ' +
        'L25 17 Q31 10 37 12 Z', '#a8622f');
      fill(c, 'M37 13 Q30 12 26 18 L12 37 Q8 41 9.6 45 Q17 41 24 30 Q32 22 44 22 Q42 15 37 13 Z', '#c98248');
      fill(c, 'M43 12 Q57 17 60 38 L60 61 L51 61 Q52 50 47 42 L51 40 Q49 32 43 28 L47 26 Q44 19 37 15 Z',
        '#3d2517');
      fill(c, 'M40 4 L44 14 L36 14 Z', '#a8622f');
      line(c, 'M36.5 13.5 L40 5 L43.6 13.4', INK, 1.8);
      oval(c, 27, 25, 2.5, 2.7, INK);
      oval(c, 26.2, 24.2, 0.9, 0.9, '#fff3d6');
      oval(c, 12, 42, 1.7, 1.5, INK);
      line(c, 'M19 27 L27 41 M27 41 Q36 37 40 25', '#8d2f25', 2.8);
    },
    // salt heaped in a basket
    salt:function (c) {
      fill(c, 'M10 36 Q18 12 31 8 Q45 13 54 36 Z', '#ffffff');
      fill(c, 'M31 8 Q45 13 54 36 L36 36 Q39 20 31 8 Z', '#c3d6de');
      line(c, 'M20 28 L23 25 M29 20 L31 17 M27 31 L30 29 M39 29 L42 27', '#8fadbb', 2);
      fill(c, 'M7 35 L57 35 L52 59 L12 59 Z', '#9a6636');
      fill(c, 'M7 35 L30 35 L29 59 L12 59 Z', '#b98047');
      line(c, 'M7 35 L57 35 M9 43 L55 43 M11 53 L53 53 M24 36 L25 58 M40 36 L39 58', INK, 2);
    },
    // stacked ingots
    iron:function (c) {
      function bar(x, y) {
        c.save(); c.translate(x, y);
        fill(c, 'M0 0 L6 -21 L24 -21 L30 0 Z', INK);
        fill(c, 'M2.2 -1.8 L7.2 -19.4 L22.8 -19.4 L27.8 -1.8 Z', '#8797a6');
        fill(c, 'M16 -13 L24.6 -13 L27.8 -1.8 L17 -1.8 Z', '#586775');
        fill(c, 'M5.4 -13 L7.2 -19.4 L22.8 -19.4 L24.6 -13 Z', '#dfe8ee');
        line(c, 'M5.4 -13 L24.6 -13', INK, 1.3);
        c.restore();
      }
      bar(1.5, 59); bar(32.5, 59); bar(17, 36.5);
    },
    wine:function (c) {
      fill(c, 'M33 13 Q44 3 57 10 Q55 22 41 22 Q35 20 33 13 Z', '#6d9440');
      line(c, 'M34 14 Q44 12 54 11', '#3e5b24', 1.8);
      line(c, 'M32 22 Q31 12 25 6', '#6b4726', 4);
      for (const g of [[20, 25], [32, 24], [44, 25], [14.5, 35], [26, 35], [38, 35], [49.5, 35], [20.5, 45],
        [32, 45.5], [43.5, 45], [32, 55.5]]) {
        oval(c, g[0], g[1], 7.2, 7.2, INK);
        oval(c, g[0], g[1], 5.9, 5.9, '#7a2d58');
        oval(c, g[0] - 1.7, g[1] - 1.9, 2.3, 2.1, '#d791b3');
      }
    },
    fish:function (c) {
      fill(c, 'M44 31 L61 17 Q57 32 61 47 Z', '#3f7f95');
      fill(c, 'M24 18 Q32 6 42 12 L40 22 Z M28 45 Q32 55 40 52 L38 42 Z', '#3f7f95');
      fill(c, 'M3 33 Q16 13 35 17 Q45 20 51 31.5 Q44 46 30 47 Q13 47 3 33 Z', '#5fa3b5');
      fill(c, 'M3 33 Q17 37 28 37 Q42 37 51 31.5 Q44 46 30 47 Q13 47 3 33 Z', '#e9f0e6');
      fill(c, 'M5 31 Q16 15 34 18.6 Q27 20 20 25 Q12 31 5 31 Z', '#8cc6d1');
      line(c, 'M20 20 Q27 31 20 44', INK, 1.8);
      line(c, 'M28 26 Q31 29.5 28 33 M35 25 Q38 28.5 35 32 M42 27 Q44 29.5 42 32', '#2f6375', 1.8);
      line(c, 'M49 26 L57 22 M50 31.5 L58 32 M49 37 L57 42', '#265261', 1.6);
      oval(c, 12.5, 28.5, 2.8, 2.8, '#fffbe9');
      oval(c, 12.2, 28.5, 1.6, 1.6, INK);
    },
    // a tied sack stands for a resource without a picture of its own
    other:function (c) {
      fill(c, 'M24 18 Q8 32 10 48 Q12 60 32 60 Q52 60 54 48 Q56 32 40 18 Z', '#b98a55');
      fill(c, 'M40 18 Q56 32 54 48 Q52 60 34 60 Q46 46 36 18 Z', '#93683a');
      fill(c, 'M22 6 Q32 12 42 6 L39 17 L25 17 Z', '#b98a55');
      line(c, 'M23 18 L41 18', '#7a2a1e', 3.6);
    }
  };

  /* ---------- weather signs ---------- */
  const CLOUD = 'M14 40 Q3 39 5 29 Q7 21 16 22 Q18 9 31 9 Q42 9 45 19 Q58 17 60 28 Q61 39 50 40 Z';
  function cloud(c, body, light, shade) {
    fill(c, CLOUD, body);
    c.save();
    c.clip(new Path2D(CLOUD));
    oval(c, 26, 19, 17, 13, light);
    oval(c, 13, 27, 9, 7, light);
    fill(c, 'M0 33 Q16 40 32 34 Q48 30 64 34 L64 44 L0 44 Z', shade);
    c.restore();
    line(c, 'M18 24 Q24 18 30 23 M34 21 Q42 18 45 26 M22 32 Q30 28 36 33', INK, 1.5);
  }
  const SIGNS = {
    wet:function (c) {
      const drops = 'M20 44 L15 57 M33 46 L28 59 M46 44 L41 57';
      line(c, drops, INK, 6);
      line(c, drops, '#4f9ac4', 3.6);
      cloud(c, '#b9ccd6', '#eef5f7', '#8ba6b4');
    },
    storms:function (c) {
      const drops = 'M15 43 L10 55 M52 43 L47 55', bolt = 'M35 34 L23 50 L31 50 L26 63 L43 44 L34 44 L40 34 Z';
      line(c, drops, INK, 5.6);
      line(c, drops, '#4f9ac4', 3.2);
      cloud(c, '#5a5d75', '#8488a0', '#3c3e54');
      fill(c, bolt, '#ffd24f');
      line(c, bolt, INK, 2);
    },
    hard_frost:function (c) {
      const arm = 'M0 0 L0 -27 M0 -13 L-7.5 -20 M0 -13 L7.5 -20 M0 -20 L-5 -25 M0 -20 L5 -25';
      for (const pass of [['#355f7d', 8.2], ['#ffffff', 4.2]]) {
        for (let i = 0; i < 6; i++) {
          c.save(); c.translate(32, 32); c.rotate(i * Math.PI / 3);
          line(c, arm, pass[0], pass[1]);
          c.restore();
        }
      }
      oval(c, 32, 32, 3, 3, '#9cc6dc');
    },
    // a hot sun over cracked earth
    drought:function (c) {
      for (let i = 0; i < 9; i++) {
        c.save(); c.translate(32, 25); c.rotate((i - 4) * Math.PI / 8 * 1.02);
        fill(c, 'M-3.4 -16 L0 -25 L3.4 -16 Z', '#d9731f');
        c.restore();
      }
      oval(c, 32, 25, 13.5, 13.5, INK);
      oval(c, 32, 25, 12, 12, '#f2a233');
      oval(c, 28.5, 21.5, 6, 5.4, '#ffd476');
      fill(c, 'M3 41 Q32 34 61 41 L58 60 Q32 64 6 60 Z', '#c48e50');
      fill(c, 'M3 41 Q32 34 61 41 L60.4 45 Q32 39 3.6 45 Z', '#e6bd80');
      line(c, 'M3 41 Q32 34 61 41', INK, 1.7);
      line(c, 'M14 41 L20 49 L14 60 M20 49 L33 47 L30 38 M33 47 L39 54 L36 61 M39 54 L49 49 L46 39 M49 49 L58 52',
        '#54301a', 2.4);
    },
    fair:function (c) {
      for (let i = 0; i < 12; i++) {
        c.save(); c.translate(32, 32); c.rotate(i * Math.PI / 6);
        fill(c, i % 2 ? 'M-3.2 -17 L0 -24 L3.2 -17 Z' : 'M-4.2 -17 L0 -30 L4.2 -17 Z', '#e0a52c');
        c.restore();
      }
      oval(c, 32, 32, 15.5, 15.5, INK);
      oval(c, 32, 32, 14, 14, '#f6ca52');
      oval(c, 28, 28, 7, 6.4, '#ffeaa4');
    }
  };

  const GROUPS = {
    resource:{ art:RESOURCES, ids:Object.keys(RESOURCES) },
    weather:{ art:SIGNS, ids:Object.keys(SIGNS) }
  };
  function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  I.has = function (group, id) { return own(GROUPS[group].art, id); };

  /* ---------- the sheets ---------- */
  let sheets = {}, sheetOrder = [], marks = null, strokes = {}, strokeStrength = 1, ratio = 0;

  function release(canvas) { if (canvas) { canvas.width = 0; canvas.height = 0; } }
  /* Free every sheet; they are painted again when next needed. */
  I.reset = function () {
    Object.keys(sheets).forEach(function (key) { release(sheets[key].canvas); });
    Object.keys(strokes).forEach(function (key) { release(strokes[key].canvas); });
    if (marks) release(marks.canvas);
    sheets = {}; sheetOrder = []; strokes = {}; marks = null; ratio = 0;
  };
  /* Free the weather signs and pen strokes, for a map that shows no weather. */
  I.freeWeather = function () {
    sheetOrder = sheetOrder.filter(function (key) {
      if (key.indexOf('weather.') !== 0) return true;
      release(sheets[key].canvas);
      delete sheets[key];
      return false;
    });
    Object.keys(strokes).forEach(function (key) { release(strokes[key].canvas); });
    strokes = {};
  };
  // another device ratio needs every size again
  function atRatio(dpr) { if (ratio && ratio !== dpr) I.reset(); ratio = dpr; }

  I.canvases = function () {
    const rows = [];
    Object.keys(sheets).sort().forEach(function (key) {
      rows.push({ name:'mapIcons.' + key, canvas:sheets[key].canvas });
    });
    Object.keys(strokes).sort().forEach(function (key) {
      rows.push({ name:'mapIcons.strokes.' + key, canvas:strokes[key].canvas });
    });
    if (marks) rows.push({ name:'mapIcons.levels', canvas:marks.canvas });
    return rows;
  };
  I.bytes = function () {
    let total = 0;
    for (const key in sheets) total += sheets[key].canvas.width * sheets[key].canvas.height * 4;
    for (const key in strokes) total += strokes[key].canvas.width * strokes[key].canvas.height * 4;
    if (marks) total += marks.canvas.width * marks.canvas.height * 4;
    return total;
  };

  function padOf(px) { return Math.ceil(px * 0.13) + 1; }
  function canvasOf(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    return canvas;
  }
  /* One picture, px device pixels large, into a cell at x: the drawing, its
     ink line and its parchment edge, both grown from its own outline. */
  function paintCell(ctx, draw, px, x) {
    const pad = padOf(px), full = px + pad * 2;
    const raw = canvasOf(full, full), shape = canvasOf(full, full);
    const r = raw.getContext('2d'), s = shape.getContext('2d');
    r.translate(pad, pad); r.scale(px / 64, px / 64);
    draw(r);
    const ink = Math.max(0.75, px * 0.034), edge = ink + Math.max(1.1, px * 0.05);
    for (const pass of [[EDGE, edge], [INK, ink]]) {
      s.globalCompositeOperation = 'copy';
      s.drawImage(raw, 0, 0);
      s.globalCompositeOperation = 'source-in';
      s.fillStyle = pass[0];
      s.fillRect(0, 0, full, full);
      for (let i = 0; i < 40; i++) {
        ctx.drawImage(shape, x + Math.cos(i * Math.PI / 20) * pass[1], Math.sin(i * Math.PI / 20) * pass[1]);
      }
    }
    ctx.drawImage(raw, x, 0);
    release(raw); release(shape);
  }
  function sheetFor(group, px) {
    const key = group + '.' + px;
    let sheet = sheets[key];
    if (!sheet) {
      if (sheetOrder.length >= MAX_SHEETS) {
        const oldest = sheetOrder.shift();
        release(sheets[oldest].canvas);
        delete sheets[oldest];
      }
      const full = px + padOf(px) * 2;
      const canvas = canvasOf(full * GROUPS[group].ids.length, full);
      sheet = sheets[key] = { canvas:canvas, ctx:canvas.getContext('2d'), full:full, done:{} };
      sheetOrder.push(key);
    }
    return sheet;
  }
  /* Copy a picture, centred on x, y, at px device pixels. An unknown resource
     shows the sack; an unknown weather kind shows nothing. Without a context
     it is only made ready. */
  I.draw = function (ctx, group, id, x, y, px, dpr) {
    atRatio(dpr);
    px = Math.round(px);
    if (!I.has(group, id)) { if (group !== 'resource') return; id = 'other'; }
    const sheet = sheetFor(group, px), at = GROUPS[group].ids.indexOf(id), full = sheet.full;
    if (!sheet.done[id]) {
      sheet.done[id] = true;
      sheet.ctx.save();
      sheet.ctx.beginPath(); sheet.ctx.rect(at * full, 0, full, full); sheet.ctx.clip();
      paintCell(sheet.ctx, GROUPS[group].art[id], px, at * full);
      sheet.ctx.restore();
    }
    if (ctx) ctx.drawImage(sheet.canvas, at * full, 0, full, full,
      Math.round(x - full / 2), Math.round(y - full / 2), full, full);
  };

  /* ---------- level marks ---------- */
  const MARK_W = 22, MARK_H = 10;
  function paintMarks(c, level, x, y, u) {
    const gap = 5.6 * u, r = 2.7 * u;
    for (let i = 0; i < level; i++) {
      const at = x + (i - (level - 1) / 2) * gap;
      for (const pass of [[1, EDGE], [0.1, INK], [-0.9, GOLD]]) {
        const q = r + pass[0] * 0.9 * u;
        c.beginPath();
        c.moveTo(at, y - q); c.lineTo(at + q, y); c.lineTo(at, y + q); c.lineTo(at - q, y);
        c.closePath();
        c.fillStyle = pass[1];
        c.fill();
      }
    }
  }
  /* One to three gold lozenges, centred on x, y: the level of a resource. */
  I.level = function (ctx, level, x, y, dpr) {
    atRatio(dpr);
    const w = Math.ceil(MARK_W * dpr), h = Math.ceil(MARK_H * dpr);
    if (!marks) {
      const canvas = canvasOf(w * 3, h), c = canvas.getContext('2d');
      for (let n = 1; n <= 3; n++) paintMarks(c, n, w * (n - 0.5), h / 2, dpr * 0.95);
      marks = { canvas:canvas };
    }
    const n = Math.max(1, Math.min(3, level));
    ctx.drawImage(marks.canvas, (n - 1) * w, 0, w, h, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  };

  /* ---------- pen strokes ---------- */
  /* A fixed sequence per style and variant, so the strokes never change. */
  function sequence(seed) {
    let s = seed * 7919 + 13;
    return function () { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
  }
  function spots(next, count, gap) {
    const list = [];
    for (let tries = 0; list.length < count && tries < 300; tries++) {
      const x = 8 + next() * 56, y = 8 + next() * 56;
      const open = Math.hypot(x - 36, y - 36) < 33 && list.every(function (p) {
        return Math.hypot(p[0] - x, p[1] - y) > gap;
      });
      if (open) list.push([x, y]);
    }
    return list;
  }
  /* Where the marks of one group stand, from its top left corner in CSS pixels. */
  function markSpots(style, variant) {
    const def = STROKES[style];
    return spots(sequence(def.seed + variant + 1), def.spots[0], def.spots[1]);
  }
  /* The box [x, y, width, height] of the ink of some marks of a style, in
     pixels of a group size pixels wide. */
  function inkBox(style, list, size) {
    const def = STROKES[style], k = size / STROKE_SIZE;
    const box = [size, size, 0, 0];
    list.forEach(function (p) {
      for (let a = 0; a < 2; a++) {
        box[a] = Math.max(0, Math.min(box[a], Math.floor((p[a] - def.reach[a]) * k) - 1));
        box[a + 2] = Math.min(size, Math.max(box[a + 2], Math.ceil((p[a] + def.reach[a]) * k) + 1));
      }
    });
    return [box[0], box[1], box[2] - box[0], box[3] - box[1]];
  }
  // each stroke is laid twice: a pale edge first, then the ink
  function rain(c, next, count, gap, long, passes) {
    for (const p of spots(next, count, gap)) {
      const len = long + next() * 3;
      for (const pass of passes) {
        c.strokeStyle = pass[0]; c.lineWidth = pass[1];
        c.beginPath();
        c.moveTo(p[0] + len * 0.2, p[1] - len * 0.5);
        c.lineTo(p[0] - len * 0.2, p[1] + len * 0.5);
        c.stroke();
      }
    }
  }
  const STROKES = {
    /* spots: how many marks a group has, and how far apart; reach: how far the
       ink of one goes from its spot at most, to each side and up and down */
    rain:{ seed:30, spots:[9, 14], reach:[4, 7], paint:function (c, next) {
      rain(c, next, this.spots[0], this.spots[1], 7.5, [['rgba(240,247,248,0.55)', 2.3], ['rgba(28,74,104,0.78)', 1.25]]);
    } },
    heavy_rain:{ seed:60, spots:[12, 12], reach:[4, 8], paint:function (c, next) {
      rain(c, next, this.spots[0], this.spots[1], 10, [['rgba(226,236,242,0.5)', 2.5], ['rgba(24,28,48,0.82)', 1.5]]);
    } },
    flakes:{ seed:100, spots:[8, 15], reach:[6, 6], paint:function (c, next) {
      for (const p of spots(next, this.spots[0], this.spots[1])) {
        const r = 2 + next() * 2.2, turn = next();
        for (const pass of [['rgba(64,104,130,0.6)', 2.5], ['rgba(255,255,255,0.98)', 1.25]]) {
          c.strokeStyle = pass[0]; c.lineWidth = pass[1];
          c.beginPath();
          for (let i = 0; i < 3; i++) {
            const a = turn + i * Math.PI / 3, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
            c.moveTo(p[0] - dx, p[1] - dy); c.lineTo(p[0] + dx, p[1] + dy);
          }
          c.stroke();
        }
      }
    } },
    cracks:{ seed:70, spots:[4, 24], reach:[10, 11], paint:function (c, next) {
      for (const p of spots(next, this.spots[0], this.spots[1])) {
        const turn = next() * 6.28;
        for (const pass of [['rgba(255,232,180,0.6)', 1.4, 1], ['rgba(92,48,18,0.78)', 1.2, 0]]) {
          c.strokeStyle = pass[0]; c.lineWidth = pass[1];
          c.beginPath();
          for (let i = 0; i < 3; i++) {
            const b = turn + i * 2.1, mx = p[0] + Math.cos(b) * 5, my = p[1] + Math.sin(b) * 5 + pass[2];
            c.moveTo(p[0], p[1] + pass[2]); c.lineTo(mx, my);
            c.lineTo(mx + Math.cos(b + 0.7) * 4.5, my + Math.sin(b + 0.7) * 4.5);
            if (i < 2) { c.moveTo(mx, my); c.lineTo(mx + Math.cos(b - 0.8) * 3.4, my + Math.sin(b - 0.8) * 3.4); }
          }
          c.stroke();
        }
      }
    } }
  };
  I.strokeStyles = function () { return Object.keys(STROKES); };
  /* The marks of one group: { spots, reach }, each spot [x, y] from the middle
     of the group and how far its ink goes from there at most, in CSS pixels. */
  I.strokeMarks = function (style, variant) {
    const key = style + variant;
    if (!strokeMarks[key]) {
      strokeMarks[key] = { reach:Math.max(STROKES[style].reach[0], STROKES[style].reach[1]),
        spots:markSpots(style, variant).map(function (p) { return [p[0] - STROKE_SIZE / 2, p[1] - STROKE_SIZE / 2]; }) };
    }
    return strokeMarks[key];
  };
  const strokeMarks = {};
  /* The sheet of one stroke style, its variants side by side:
     { canvas, size, ink, marks }, size being one group's width in the sheet,
     ink the box of each variant that is not empty and marks the boxes of its
     single marks. Those of cracks hold no ink of another mark; the finer
     styles stand too close for that. The strength
     (an opacity) is painted in, and the sheet has the size it is copied at: a
     copy that is neither faded nor scaled costs a frame far less. Sheets of
     one strength are kept at a time. */
  I.strokes = function (style, dpr, strength) {
    if (!own(STROKES, style)) return null;
    atRatio(dpr);
    if (strokeStrength !== strength) {
      Object.keys(strokes).forEach(function (key) { release(strokes[key].canvas); });
      strokes = {}; strokeStrength = strength;
    }
    if (!strokes[style]) {
      const scale = Math.min(dpr, STROKE_RATIO), size = Math.round(STROKE_SIZE * scale);
      const canvas = canvasOf(size * STROKE_VARIANTS, size), c = canvas.getContext('2d');
      for (let v = 0; v < STROKE_VARIANTS; v++) {
        c.save();
        c.translate(v * size, 0); c.scale(size / STROKE_SIZE, size / STROKE_SIZE);
        c.lineCap = 'round'; c.lineJoin = 'round';
        STROKES[style].paint(c, sequence(STROKES[style].seed + v + 1));
        c.restore();
      }
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = 'rgba(0,0,0,' + strength + ')';
      c.fillRect(0, 0, canvas.width, canvas.height);
      const ink = [], marksOf = [];
      for (let v = 0; v < STROKE_VARIANTS; v++) {
        const list = markSpots(style, v);
        ink.push(inkBox(style, list, size));
        marksOf.push(list.map(function (p) { return inkBox(style, [p], size); }));
      }
      strokes[style] = { canvas:canvas, size:size, ink:ink, marks:marksOf };
    }
    return strokes[style];
  };

  /* ---------- pictures for the legend ---------- */
  function element(width, height, paint) {
    const dpr = window.devicePixelRatio || 1;
    const canvas = canvasOf(Math.ceil(width * dpr), Math.ceil(height * dpr));
    canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
    canvas.setAttribute('aria-hidden', 'true');
    paint(canvas.getContext('2d'), dpr);
    return canvas;
  }
  I.element = function (group, id, size) {
    const full = size + padOf(size) * 2;
    return element(full, full, function (c, dpr) {
      const px = Math.floor(size * dpr), name = I.has(group, id) ? id : 'other';
      if (GROUPS[group].art[name]) paintCell(c, GROUPS[group].art[name], px, 0);
    });
  };
  I.levelElement = function (level) {
    return element(MARK_W, MARK_H, function (c, dpr) {
      paintMarks(c, level, MARK_W * dpr / 2, MARK_H * dpr / 2, dpr);
    });
  };
})();
