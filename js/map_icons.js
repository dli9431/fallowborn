/* Fallowborn: map icons.
   Small pictures for the weather and resources shown on the map
   (js/map_overlays.js) and in their legend: the weather signs and the county
   resource icons with their level marks. Everything is drawn in code on a 64
   unit square and gets one ink line and one parchment edge from its own
   outline.

   Each picture is painted once per size into a sheet, one canvas per group
   and size, and copied from there. Painted art can replace the drawings by
   filling the same cells in paintCell. Pure presentation. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const INK = '#2c1d12', EDGE = '#f6ecd0', GOLD = '#f0c04a';
  const MAX_SHEETS = 8, MAX_LOOPS = 12;
  /* The loops of the weather signs: 8 pictures at 8 steps a second. Rain and
     storm show each for one step, the others for two. At more than 12 steps a
     second the bolt would flash more often than 3 times. */
  const PICTURES = 8, STEP_MS = 125, HOLD = { wet:1, storms:1 };
  // a loop not copied for this long belongs to no sign that moves, in ms
  const UNUSED_MS = 2000;

  const I = {};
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
  function flake(c, x, y, r) {
    let arms = '';
    for (let i = 0; i < 3; i++) {
      const dx = Math.sin(i * Math.PI / 3) * r, dy = Math.cos(i * Math.PI / 3) * r;
      arms += 'M' + (x - dx) + ' ' + (y - dy) + ' L' + (x + dx) + ' ' + (y + dy) + ' ';
    }
    line(c, arms, '#355f7d', 5.4);
    line(c, arms, '#ffffff', 2.8);
  }
  function wave(t) { return Math.sin(t * Math.PI * 2); }
  /* Slanted drops, each [x, y, length, phase]. x and y are where the still
     drop starts. A falling one comes out from behind the cloud and runs out
     below. */
  function drops(t, list) {
    const top = 34, bottom = 58;
    return list.map(function (d) {
      let from = d[1], to = d[1] + d[2];
      if (t !== null) {
        const head = top + ((t + d[3]) % 1) * (bottom - top + d[2]);
        from = Math.max(top, head - d[2]); to = Math.min(bottom, head);
      }
      function x(y) { return d[0] - (y - d[1]) * 5 / d[2]; }
      return 'M' + x(from) + ' ' + from + ' L' + x(to) + ' ' + to;
    }).join(' ');
  }
  function glint(c, x, y, size) {
    if (size < 0.05) return;
    const r = 11 * size, w = 2.6 * size;
    const star = 'M' + x + ' ' + (y - r) + ' L' + (x + w) + ' ' + (y - w) + ' L' + (x + r) + ' ' + y +
      ' L' + (x + w) + ' ' + (y + w) + ' L' + x + ' ' + (y + r) + ' L' + (x - w) + ' ' + (y + w) +
      ' L' + (x - r) + ' ' + y + ' L' + (x - w) + ' ' + (y - w) + ' Z';
    line(c, star, '#355f7d', 3.4);
    fill(c, star, '#ffffff');
  }
  /* Each sign is a still picture with t null, and a loop with t from 0 up to 1.
     Nothing fades inside a loop, because paintCell grows the outline from the
     shape: a part leaves by shrinking or by going behind the cloud. */
  const SIGNS = {
    // flakes under a pale cloud
    snow:function (c, t) {
      for (const f of [[17, 50, 0], [32, 55, 0.375], [47, 50, 0.75]]) {
        if (t === null) { flake(c, f[0], f[1], 5); continue; }
        const p = (t + f[2]) % 1;
        flake(c, f[0] + wave(p) * 2.6, 32 + p * 26, 5 * Math.min(1, (1 - p) / 0.25));
      }
      cloud(c, '#d5dfe5', '#fbfdfe', '#a8bcc9');
    },
    wet:function (c, t) {
      const d = drops(t, [[20, 44, 13, 0], [33, 46, 13, 0.375], [46, 44, 13, 0.75]]);
      line(c, d, INK, 6);
      line(c, d, '#4f9ac4', 3.6);
      cloud(c, '#b9ccd6', '#eef5f7', '#8ba6b4');
    },
    // in the loop the bolt flashes twice and lights the cloud
    storms:function (c, t) {
      const d = drops(t, [[15, 43, 12, 0.1], [52, 43, 12, 0.6]]);
      const bolt = 'M35 34 L23 50 L31 50 L26 63 L43 44 L34 44 L40 34 Z';
      const picture = t === null ? -1 : Math.round(t * PICTURES), flash = picture === 1 || picture === 3;
      line(c, d, INK, 5.6);
      line(c, d, '#4f9ac4', 3.2);
      if (flash) cloud(c, '#8286a3', '#b9bdd4', '#5a5d78');
      else cloud(c, '#5a5d75', '#8488a0', '#3c3e54');
      fill(c, bolt, flash ? '#fffce6' : '#ffd24f');
      line(c, bolt, INK, 2);
    },
    hard_frost:function (c, t) {
      const arm = 'M0 0 L0 -27 M0 -13 L-7.5 -20 M0 -13 L7.5 -20 M0 -20 L-5 -25 M0 -20 L5 -25';
      for (const pass of [['#355f7d', 8.2], ['#ffffff', 4.2]]) {
        for (let i = 0; i < 6; i++) {
          c.save(); c.translate(32, 32); c.rotate(i * Math.PI / 3);
          line(c, arm, pass[0], pass[1]);
          c.restore();
        }
      }
      oval(c, 32, 32, 3, 3, '#9cc6dc');
      if (t !== null) {
        glint(c, 53, 20, Math.max(0, wave(t)));
        glint(c, 11, 44, Math.max(0, -wave(t)));
      }
    },
    // a hot sun over cracked earth; in the loop the air ripples above it
    drought:function (c, t) {
      for (let i = 0; i < 9; i++) {
        const tip = 25 + (t === null ? 0 : 2.4 * wave(t + (i % 2) / 2));
        c.save(); c.translate(32, 25); c.rotate((i - 4) * Math.PI / 8 * 1.02);
        fill(c, 'M-3.4 -16 L0 ' + (-tip) + ' L3.4 -16 Z', '#d9731f');
        c.restore();
      }
      oval(c, 32, 25, 13.5, 13.5, INK);
      oval(c, 32, 25, 12, 12, '#f2a233');
      oval(c, 28.5, 21.5, 6, 5.4, '#ffd476');
      if (t !== null) {
        let ripple = '';
        for (let x = 9; x <= 55; x++) {
          const u = (x - 3) / 58, ground = 41 - 14 * u * (1 - u);
          ripple += (ripple ? ' L' : 'M') + x + ' ' + (ground - 4.6 + 1.5 * wave(x / 14 - t));
        }
        line(c, ripple, '#ffeec4', 2.6);
      }
      fill(c, 'M3 41 Q32 34 61 41 L58 60 Q32 64 6 60 Z', '#c48e50');
      fill(c, 'M3 41 Q32 34 61 41 L60.4 45 Q32 39 3.6 45 Z', '#e6bd80');
      line(c, 'M3 41 Q32 34 61 41', INK, 1.7);
      line(c, 'M14 41 L20 49 L14 60 M20 49 L33 47 L30 38 M33 47 L39 54 L36 61 M39 54 L49 49 L46 39 M49 49 L58 52',
        '#54301a', 2.4);
    },
    // a long and a short ray repeat every 60 degrees, so one loop turns them that far
    fair:function (c, t) {
      for (let i = 0; i < 12; i++) {
        c.save(); c.translate(32, 32); c.rotate((i + (t === null ? 0 : t * 2)) * Math.PI / 6);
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
  let sheets = {}, sheetOrder = [], loops = {}, loopOrder = [], marks = null, ratio = 0;

  function release(canvas) { if (canvas) { canvas.width = 0; canvas.height = 0; } }
  /* Free every sheet; they are painted again when next needed. */
  I.reset = function () {
    Object.keys(sheets).forEach(function (key) { release(sheets[key].canvas); });
    freeLoops();
    if (marks) release(marks.canvas);
    sheets = {}; sheetOrder = []; marks = null; ratio = 0;
  };
  // free the loops at one size, or all of them
  function freeLoops(px) {
    loopOrder = loopOrder.filter(function (key) {
      if (px && loops[key].px !== px) return true;
      release(loops[key].canvas);
      delete loops[key];
      return false;
    });
  }
  function freeOldestLoop() {
    const oldest = loopOrder.shift();
    release(loops[oldest].canvas);
    delete loops[oldest];
  }
  /* Free the weather signs, for a map that shows no weather. */
  I.freeWeather = function () {
    freeLoops();
    sheetOrder = sheetOrder.filter(function (key) {
      if (key.indexOf('weather.') !== 0) return true;
      release(sheets[key].canvas);
      delete sheets[key];
      return false;
    });
  };
  // another device ratio needs every size again
  function atRatio(dpr) { if (ratio && ratio !== dpr) I.reset(); ratio = dpr; }

  I.canvases = function () {
    const rows = [];
    Object.keys(sheets).sort().forEach(function (key) {
      rows.push({ name:'mapIcons.' + key, canvas:sheets[key].canvas });
    });
    loopOrder.forEach(function (key) { rows.push({ name:'mapIcons.loop.' + key, canvas:loops[key].canvas }); });
    if (marks) rows.push({ name:'mapIcons.levels', canvas:marks.canvas });
    return rows;
  };
  I.bytes = function () {
    let total = 0;
    for (const key in sheets) total += sheets[key].canvas.width * sheets[key].canvas.height * 4;
    if (marks) total += marks.canvas.width * marks.canvas.height * 4;
    return total + I.loopBytes();
  };
  I.loopBytes = function () {
    let total = 0;
    for (const key in loops) total += loops[key].canvas.width * loops[key].canvas.height * 4;
    return total;
  };
  /* Give the loops' bytes back; a sign that still moves asks for its own again. */
  I.dropLoops = function () { freeLoops(); };

  function padOf(px) { return Math.ceil(px * 0.13) + 1; }
  /* The width of a picture with its edges, px device pixels being its own. */
  I.cellSize = function (px) { return px + padOf(px) * 2; };
  function canvasOf(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    return canvas;
  }
  /* One picture, px device pixels large, into a cell at x: the drawing, its
     ink line and its parchment edge, both grown from its own outline. t is the
     place in a loop, null for the still picture. */
  function paintCell(ctx, draw, px, x, t) {
    const pad = padOf(px), full = px + pad * 2;
    const raw = canvasOf(full, full), shape = canvasOf(full, full);
    const r = raw.getContext('2d'), s = shape.getContext('2d');
    r.translate(pad, pad); r.scale(px / 64, px / 64);
    draw(r, t === undefined ? null : t);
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

  /* ---------- loops of the weather signs ---------- */
  I.STEP_MS = STEP_MS;
  const calm = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  // the player's own choice (Settings, Moving weather icons)
  I.motionOn = function () {
    const prefs = FB.game && FB.game.uiPrefs;
    return !prefs || prefs.weatherMotion !== false;
  };
  I.setMotionOn = function (on) {
    const game = FB.game;
    if (!game || !game.uiPrefs) return;
    game.uiPrefs.weatherMotion = !!on;
    if (game.saveUiPrefs) game.saveUiPrefs();
    motionActs.forEach(function (act) { act(); });
    if (!on) freeLoops();
  };
  /* Whether pictures may move now: not when the player turned that off, with
     reduced motion, on a hidden page or during a skip. */
  I.mayMove = function () {
    return I.motionOn() && !(calm && calm.matches) && !document.hidden && !(FB.game && FB.game.fastForwarding);
  };
  // which picture a sign's loop shows at a step
  I.loopPicture = function (id, step) { return Math.floor(step / (HOLD[id] || 2)) % PICTURES; };
  /* Copy one picture of a sign's loop into a canvas of its own, over what is
     there. 0 when it is not painted yet and paint is false, so that a caller
     can spread the painting; -1 when a phone has no memory for the loop, and
     the sign has to stand still; else 1, or 2 when it had to be painted. */
  I.drawLoop = function (ctx, id, picture, px, paint) {
    const key = id + '.' + px, full = I.cellSize(px), time = Date.now();
    let sheet = loops[key], result = 1;
    if (!sheet) {
      if (!paint) return 0;
      if (loopOrder.length >= MAX_LOOPS) freeOldestLoop();
      while (FB.mapTiles && !FB.mapTiles.roomForLoop(full * PICTURES * full * 4)) {
        // one that no sign uses any more makes way
        if (!loopOrder.length || time - loops[loopOrder[0]].used < UNUSED_MS) return -1;
        freeOldestLoop();
      }
      const canvas = canvasOf(full * PICTURES, full);
      sheet = loops[key] = { canvas:canvas, ctx:canvas.getContext('2d'), px:px, done:{}, used:time };
    } else loopOrder.splice(loopOrder.indexOf(key), 1);
    loopOrder.push(key); // the one used last is freed last
    sheet.used = time;
    if (!sheet.done[picture]) {
      if (!paint) return 0;
      sheet.done[picture] = true;
      sheet.ctx.save();
      sheet.ctx.beginPath(); sheet.ctx.rect(picture * full, 0, full, full); sheet.ctx.clip();
      paintCell(sheet.ctx, SIGNS[id], px, picture * full, picture / PICTURES);
      sheet.ctx.restore();
      result = 2;
    }
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(sheet.canvas, picture * full, 0, full, full, 0, 0, full, full);
    return result;
  };
  /* Call when moving may have become allowed or forbidden. */
  const motionActs = [];
  I.onMotionChange = function (act) {
    motionActs.push(act);
    document.addEventListener('visibilitychange', act);
    if (calm && calm.addEventListener) calm.addEventListener('change', act);
    else if (calm && calm.addListener) calm.addListener(act);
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
  /* A weather sign for a panel whose loop runs as long as it is on the page
     and pictures may move. Only for a few at a time. */
  let movers = [], moverSizes = [], moverTimer = null, moverStep = 0;
  I.movingElement = function (id, size) {
    const canvas = I.element('weather', id, size), px = Math.floor(size * (window.devicePixelRatio || 1));
    if (!I.has('weather', id)) return canvas;
    movers.push({ canvas:canvas, id:id, px:px, picture:-1 });
    if (moverSizes.indexOf(px) < 0) moverSizes.push(px);
    I.wake();
    return canvas;
  };
  I.wake = function () {
    if (movers.length && moverTimer === null && I.mayMove()) moverTimer = setTimeout(moveElements, STEP_MS);
  };
  function moveElements() {
    moverTimer = null;
    movers = movers.filter(function (m) { return document.body.contains(m.canvas); });
    if (!movers.length) {
      moverSizes.forEach(freeLoops);
      moverSizes = [];
      return;
    }
    const moving = I.mayMove();
    let paints = 2;
    moverStep++;
    movers.forEach(function (m) {
      const ctx = m.canvas.getContext('2d');
      let picture = moving ? I.loopPicture(m.id, moverStep) : -1;
      if (picture === m.picture) return;
      if (moving) {
        const done = I.drawLoop(ctx, m.id, picture, m.px, paints > 0);
        if (!done) return;
        if (done === 2) paints--;
        if (done < 0) picture = -1;
      }
      if (picture < 0) {
        if (m.picture < 0) return;
        ctx.clearRect(0, 0, m.canvas.width, m.canvas.height);
        paintCell(ctx, SIGNS[m.id], m.px, 0);
      }
      m.picture = picture;
    });
    I.wake();
  }
  I.onMotionChange(I.wake);
  I.levelElement = function (level) {
    return element(MARK_W, MARK_H, function (c, dpr) {
      paintMarks(c, level, MARK_W * dpr / 2, MARK_H * dpr / 2, dpr);
    });
  };
})();
