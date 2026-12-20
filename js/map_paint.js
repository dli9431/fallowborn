/* Fallowborn — map ground painter: the pixels of the ground layer of a map
   tile (js/map_tiles.js). It paints the terrain tint with soft transitions
   between terrains, relief shading on hills and mountains with snow on the
   high ranges, the marks of each terrain (trees and firs, fields, grass,
   pools and reeds, stones, dunes), sea depth in shallow, open and deep bands with a slow swell,
   engraved shore lines, a dark coast line on the land side of every coast,
   and rivers with a dark edge.

   The painter works only on numbers and typed arrays: it never touches the
   DOM, a canvas or the game state, so the same code runs in a worker.
   createGroundPainter has no outside references; FB.mapPaint.source() gives
   its text to the tile worker of js/map_tiles.js. The adapter after it reads
   FB.world and the data once per world and look to build the inputs.

   A tile may also be painted in bands of rows: a request whose y0 moves on
   by a whole number of sample steps (a multiple of 2 tile pixels covers
   every level) paints exactly the matching rows of the whole tile, because
   every position, noise sample and river distance is taken in world
   coordinates, which stay exact in binary at these scales.

   Lookup data is built once per world and look and kept as single bytes:
   the sea distance at full resolution, the blended terrain tint and the
   mountain, hill and forest or desert shares at half resolution, and the
   terrain of every county. Its size, and the painter's
   fixed scratch space, count against the map memory cap. The coast follows
   the world grid moved by the small edge shift below, which the realm layer,
   hit testing and every overlay share, so the land side of the painted coast
   is the land of the county shapes as they are drawn. Colors, depth bands, relief and river settings come
   from FBDATA.mapGround and FBDATA.mapLook (data/map_look.js). Pure
   presentation: no simulation, save or random draw reads or feeds it. */
window.FB = window.FB || {};

(function () {
  'use strict';

  function createGroundPainter() {
    'use strict';
    /* pixel classes reported to tests through req.classes */
    const CLASS = { sea:0, land:1, coast:2, shore:3, river:4 };
    /* the terrain of a county as the painter's number; 0 is any other */
    const KIND = { hills:1, mountains:2, forest:3, desert:4, farmland:5, steppe:6, marsh:7, tundra:8 };
    /* largest tile edge the scratch space is sized for */
    const MAX_TILE = 256;

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function ease(a, b, v) {
      const t = clamp((v - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    }
    function hex(value) {
      const n = parseInt(value.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function isHex(value) { return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value); }
    function isObject(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }

    /* ---------- noise, all in world cell coordinates ---------- */
    function hash(x, y) {
      let h = (x * 374761393 + y * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    function smoothNoise(x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      let fx = x - ix, fy = y - iy;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const n00 = hash(ix, iy), n10 = hash(ix + 1, iy), n01 = hash(ix, iy + 1), n11 = hash(ix + 1, iy + 1);
      const top = n00 + (n10 - n00) * fx, bottom = n01 + (n11 - n01) * fx;
      return top + (bottom - top) * fy;
    }
    /* Samples are taken row by row, so one use of the noise mostly stays in
       the lattice square of the sample before. Each use and octave has a
       slot that keeps the corner values of its last square; the noise is the
       same with or without them. */
    const SLOT = { rolling:0, hills:2, crests:7, patch:14, depth:18, swell:21, woods:23, duneField:26, duneBend:28,
      fields:30, parish:32, snow:34, all:37 };
    const heldX = new Int32Array(SLOT.all).fill(-2147483648), heldY = new Int32Array(SLOT.all);
    const held00 = new Float64Array(SLOT.all), held10 = new Float64Array(SLOT.all);
    const held01 = new Float64Array(SLOT.all), held11 = new Float64Array(SLOT.all);
    function hold(slot, ix, iy) {
      if (heldY[slot] === iy && heldX[slot] === ix - 1) {
        held00[slot] = held10[slot];
        held01[slot] = held11[slot];
      } else {
        held00[slot] = hash(ix, iy);
        held01[slot] = hash(ix, iy + 1);
      }
      held10[slot] = hash(ix + 1, iy);
      held11[slot] = hash(ix + 1, iy + 1);
      heldX[slot] = ix;
      heldY[slot] = iy;
    }
    /* smoothNoise with the corners kept in a slot */
    function heldNoise(slot, x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      if (heldX[slot] !== ix || heldY[slot] !== iy) hold(slot, ix, iy);
      let fx = x - ix, fy = y - iy;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const n00 = held00[slot], n01 = held01[slot];
      const top = n00 + (held10[slot] - n00) * fx, bottom = n01 + (held11[slot] - n01) * fx;
      return top + (bottom - top) * fy;
    }
    /* ---------- the edge shift ----------
       The drawn map moves its coasts and county borders a little off the
       world grid, so they read as drawn lines rather than cell steps: the
       map at a point p shows the grid at p + d(p). d is bilinear between
       values at the cell corners: a slow wave of SHIFT_WAVE cells over a
       lattice of four cells, plus a jitter of SHIFT_JITTER cells per corner.
       Together they stay under half a cell in each direction, so the centre
       of every cell still shows its own county and no county loses a cell,
       and the field never folds over. Every value comes from integer
       hashes of world corners, so the worker, the main thread, hit testing
       and the overlays all compute the same edges. */
    const SHIFT_WAVE = 0.3, SHIFT_JITTER = 0.12;
    /* smoothstep at the four quarter steps of a wave lattice cell */
    const WAVE_WEIGHT = [0, 0.15625, 0.5, 0.84375];
    /* -1 to 1 from integer corner coordinates and a salt per use */
    function shiftHash(i, j, salt) {
      let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(salt, 0x2c1b3c6d);
      h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      h ^= h >>> 16;
      return (h >>> 0) / 2147483647.5 - 1;
    }
    /* The shift at the world corner (i, j) along x (axis 0) or y (axis 1). */
    function shiftCorner(i, j, axis) {
      const I = i >> 2, J = j >> 2, u = WAVE_WEIGHT[i & 3], v = WAVE_WEIGHT[j & 3], salt = axis ? 7 : 3;
      const a = shiftHash(I, J, salt), b = shiftHash(I + 1, J, salt);
      const c = shiftHash(I, J + 1, salt), d = shiftHash(I + 1, J + 1, salt);
      const top = a + (b - a) * u, bottom = c + (d - c) * u;
      return (top + (bottom - top) * v) * SHIFT_WAVE + shiftHash(i, j, salt + 1) * SHIFT_JITTER;
    }
    /* d at one point of the world, into out[0] and out[1] */
    function shiftAt(x, y, out) {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      for (let axis = 0; axis < 2; axis++) {
        const a = shiftCorner(i, j, axis), b = shiftCorner(i + 1, j, axis);
        const c = shiftCorner(i, j + 1, axis), d = shiftCorner(i + 1, j + 1, axis);
        const top = a + (b - a) * u, bottom = c + (d - c) * u;
        out[axis] = top + (bottom - top) * v;
      }
      return out;
    }
    /* The corner values of two rows of cells from column cx0 on, for
       painting row after row: load(j) makes rows j and j + 1 current, and
       at(x, y, out) gives exactly what shiftAt gives for a point in row j. */
    function shiftRows(cx0, cols) {
      const n = cols + 2, I0 = cx0 >> 2, nodes = ((cx0 + n) >> 2) - I0 + 2;
      const wx0 = new Float64Array(nodes), wx1 = new Float64Array(nodes);
      const wy0 = new Float64Array(nodes), wy1 = new Float64Array(nodes);
      let nodeJ = NaN;
      const rows = { j:NaN, x0:new Float64Array(n), y0:new Float64Array(n), x1:new Float64Array(n), y1:new Float64Array(n) };
      function fill(j, ox, oy) {
        const J = j >> 2, v = WAVE_WEIGHT[j & 3];
        if (J !== nodeJ) {
          nodeJ = J;
          for (let k = 0; k < nodes; k++) {
            wx0[k] = shiftHash(I0 + k, J, 3); wx1[k] = shiftHash(I0 + k, J + 1, 3);
            wy0[k] = shiftHash(I0 + k, J, 7); wy1[k] = shiftHash(I0 + k, J + 1, 7);
          }
        }
        for (let ii = 0; ii < n; ii++) {
          const i = cx0 + ii, k = (i >> 2) - I0, u = WAVE_WEIGHT[i & 3];
          let top = wx0[k] + (wx0[k + 1] - wx0[k]) * u, bottom = wx1[k] + (wx1[k + 1] - wx1[k]) * u;
          ox[ii] = (top + (bottom - top) * v) * SHIFT_WAVE + shiftHash(i, j, 4) * SHIFT_JITTER;
          top = wy0[k] + (wy0[k + 1] - wy0[k]) * u; bottom = wy1[k] + (wy1[k + 1] - wy1[k]) * u;
          oy[ii] = (top + (bottom - top) * v) * SHIFT_WAVE + shiftHash(i, j, 8) * SHIFT_JITTER;
        }
      }
      rows.load = function (j) {
        if (j === rows.j) return;
        if (j === rows.j + 1) {
          let t = rows.x0; rows.x0 = rows.x1; rows.x1 = t;
          t = rows.y0; rows.y0 = rows.y1; rows.y1 = t;
          fill(j + 1, rows.x1, rows.y1);
        } else {
          fill(j, rows.x0, rows.y0);
          fill(j + 1, rows.x1, rows.y1);
        }
        rows.j = j;
      };
      rows.at = function (x, y, out) {
        const ci = Math.floor(x), i = ci - cx0, u = x - ci, v = y - rows.j;
        const X0 = rows.x0, X1 = rows.x1, Y0 = rows.y0, Y1 = rows.y1;
        let top = X0[i] + (X0[i + 1] - X0[i]) * u, bottom = X1[i] + (X1[i + 1] - X1[i]) * u;
        out[0] = top + (bottom - top) * v;
        top = Y0[i] + (Y0[i + 1] - Y0[i]) * u; bottom = Y1[i] + (Y1[i + 1] - Y1[i]) * u;
        out[1] = top + (bottom - top) * v;
        return out;
      };
      return rows;
    }
    /* The corner values of a block of cells from (cx0, cy0), cols by rows,
       read once: at(x, y, out) and point(x, y, out) give what shiftAt and
       drawnPoint give, quickly, for points inside the block (outlines
       trace many points close together). */
    function shiftBlock(cx0, cy0, cols, rows) {
      const n = cols + 2, m = rows + 2, X = new Float64Array(n * m), Y = new Float64Array(n * m);
      const r = shiftRows(cx0, cols);
      for (let jj = 0; jj < m; jj++) {
        r.load(cy0 + jj);
        X.set(r.x0, jj * n); Y.set(r.y0, jj * n);
      }
      const tmp = [0, 0];
      function at(x, y, out) {
        const ci = Math.floor(x), cj = Math.floor(y), i = ci - cx0, j = cj - cy0;
        if (i < 0 || j < 0 || i + 1 >= n || j + 1 >= m) return shiftAt(x, y, out);
        const u = x - ci, v = y - cj, k = j * n + i;
        let top = X[k] + (X[k + 1] - X[k]) * u, bottom = X[k + n] + (X[k + n + 1] - X[k + n]) * u;
        out[0] = top + (bottom - top) * v;
        top = Y[k] + (Y[k + 1] - Y[k]) * u; bottom = Y[k + n] + (Y[k + n + 1] - Y[k + n]) * u;
        out[1] = top + (bottom - top) * v;
        return out;
      }
      function point(x, y, out) {
        let px = x, py = y;
        for (let k = 0; k < 4; k++) {
          at(px, py, tmp);
          px = x - tmp[0]; py = y - tmp[1];
        }
        out[0] = px; out[1] = py;
        return out;
      }
      return { at:at, point:point };
    }
    /* The county drawn at the already shifted point (qx, qy): its grid cell,
       except that the corner of a land cell whose three neighbours around
       that corner all belong to one other county is cut off along the line
       between the two edge midpoints, as the close-zoom border lines run.
       A point shifted past the world's edge reads the edge cell, as the
       ground does. 0 for the sea. */
    function drawnAt(grid, W, H, qx, qy) {
      qx = clamp(qx, 0, W - 1e-6); qy = clamp(qy, 0, H - 1e-6);
      const i = Math.floor(qx), j = Math.floor(qy), v = grid[j * W + i];
      if (!v) return 0;
      const kx = i + (qx - i < 0.5 ? 0 : 1), ky = j + (qy - j < 0.5 ? 0 : 1);
      const u = qx - kx, w = qy - ky;
      if ((u < 0 ? -u : u) + (w < 0 ? -w : w) >= 0.5) return v;
      if (kx <= 0 || ky <= 0 || kx >= W || ky >= H) return v;
      const nx = i === kx ? kx - 1 : kx, ny = j === ky ? ky - 1 : ky;
      const a = grid[j * W + nx], b = grid[ny * W + i], c = grid[ny * W + nx];
      return a && a === b && a === c ? a : v;
    }
    const shiftTmp = [0, 0];
    /* The county drawn at the world point (x, y): grid value, 0 for sea and
       outside the world. */
    function drawnCell(grid, W, H, x, y) {
      if (!(x >= 0 && y >= 0 && x < W && y < H)) return 0;
      shiftAt(x, y, shiftTmp);
      return drawnAt(grid, W, H, x + shiftTmp[0], y + shiftTmp[1]);
    }
    /* Where the grid point (x, y) is drawn: p with p + d(p) = (x, y). */
    function drawnPoint(x, y, out) {
      let px = x, py = y;
      for (let k = 0; k < 4; k++) {
        shiftAt(px, py, shiftTmp);
        px = x - shiftTmp[0]; py = y - shiftTmp[1];
      }
      out[0] = px; out[1] = py;
      return out;
    }

    /* octaves of smoothNoise, 0 to 1 */
    function octaves(x, y, count) {
      let sum = 0, weight = 0.5, total = 0;
      for (let i = 0; i < count; i++) {
        sum += weight * smoothNoise(x, y);
        total += weight;
        weight *= 0.5;
        x = x * 2.03 + 17.1;
        y = y * 2.03 + 9.7;
      }
      return sum / total;
    }
    /* the same with the corners of every octave kept, from this slot on */
    function heldOctaves(slot, x, y, count) {
      let sum = 0, weight = 0.5, total = 0;
      for (let i = 0; i < count; i++) {
        sum += weight * heldNoise(slot + i, x, y);
        total += weight;
        weight *= 0.5;
        x = x * 2.03 + 17.1;
        y = y * 2.03 + 9.7;
      }
      return sum / total;
    }
    const DIR_X = new Float64Array(16), DIR_Y = new Float64Array(16);
    for (let i = 0; i < 16; i++) {
      DIR_X[i] = Math.cos(i * Math.PI / 8 + 0.2);
      DIR_Y[i] = Math.sin(i * Math.PI / 8 + 0.2);
    }
    /* gradient noise, roughly -0.7 to 0.7, with the corners kept in a slot */
    function slopeNoise(slot, x, y) {
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      if (heldX[slot] !== ix || heldY[slot] !== iy) hold(slot, ix, iy);
      const g00 = (held00[slot] * 16) | 0, g10 = (held10[slot] * 16) | 0;
      const g01 = (held01[slot] * 16) | 0, g11 = (held11[slot] * 16) | 0;
      const a = DIR_X[g00] * fx + DIR_Y[g00] * fy;
      const b = DIR_X[g10] * (fx - 1) + DIR_Y[g10] * fy;
      const c = DIR_X[g01] * fx + DIR_Y[g01] * (fy - 1);
      const d = DIR_X[g11] * (fx - 1) + DIR_Y[g11] * (fy - 1);
      const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const top = a + (b - a) * u, bottom = c + (d - c) * u;
      return top + (bottom - top) * v;
    }
    /* mountain crests: folded gradient noise on a warped, turning lattice,
       each finer octave kept mainly where the coarser one is high */
    function crests(x, y, count) {
      const wx = x + slopeNoise(SLOT.crests, x * 0.7 + 8, y * 0.7) * 0.9;
      const wy = y + slopeNoise(SLOT.crests + 1, x * 0.7, y * 0.7 + 19) * 0.9;
      x = wx * 0.8 - wy * 0.6;
      y = wx * 0.6 + wy * 0.8;
      let sum = 0, weight = 0.5, total = 0, carry = 1;
      for (let i = 0; i < count; i++) {
        const ridge = clamp(1 - Math.abs(slopeNoise(SLOT.crests + 2 + i, x, y)) * 2.1, 0, 1);
        sum += weight * ridge * carry;
        total += weight;
        carry = clamp(ridge * 1.5, 0.15, 1);
        weight *= 0.52;
        const nx = (x * 0.8 - y * 0.6) * 2.07 + 5.3;
        y = (x * 0.6 + y * 0.8) * 2.07 + 31.7;
        x = nx;
      }
      return sum / total;
    }
    /* Octaves worth painting for a feature of this period (world cells) at
       this many samples per cell: finer ones would fall below a sample. */
    function octavesFor(period, perCell, most) {
      let n = 1, p = period * perCell / 2.05;
      while (n < most && p >= 2.5) { n++; p /= 2.05; }
      return n;
    }

    /* ---------- data ---------- */
    /* COLOR marks a #rrggbb entry; every other entry is a [lowest, highest] range */
    const COLOR = 1;
    const SPEC = {
      sea:{ shallow:COLOR, open:COLOR, deep:COLOR, shallowReach:[1, 20], deepFrom:[0, 40], deepTo:[5, 60],
        depthNoise:[0, 30], swell:[0, 20] },
      shore:{ color:COLOR, lines:[0, 5], first:[1, 20], gap:[1, 20], bend:[0, 4], width:[0.3, 3],
        strength:[0, 1], fade:[0, 0.3] },
      coast:{ width:[0.5, 4], strength:[0, 1] },
      land:{ soften:[0, 4], patch:[0, 60], grain:[0, 12] },
      relief:{ mountains:[0, 5], hills:[0, 5], rolling:[0, 2], gain:[0, 1.5], farGain:[0, 1.5],
        light:COLOR, lift:[0, 1], shadow:COLOR, shade:[0, 1], snow:COLOR, snowFrom:[0, 5], snowTo:[0, 6],
        snowStrength:[0, 1], rock:COLOR, rockStrength:[0, 1] },
      woods:{ color:COLOR, strength:[0, 1], patch:[1, 20], cover:[0, 1], treesFrom:[1, 16], spacing:[4, 40],
        size:[0, 6], crown:COLOR, crownLight:COLOR, edge:COLOR, shadow:[0, 1] },
      dunes:{ height:[0, 5], period:[2, 20], bend:[0, 8] },
      firs:{ north:[0, 90], slopes:[0, 1], crown:COLOR, crownLight:COLOR },
      fields:{ plough:COLOR, ripe:COLOR, strength:[0, 1], furrow:[0, 60], plot:[1.5, 20], cover:[0, 1], copse:[0, 1] },
      steppe:{ grass:COLOR, strength:[0, 1], cover:[0, 1], size:[0, 6] },
      marsh:{ water:COLOR, reeds:COLOR, strength:[0, 1], cover:[0, 1], size:[0, 6] },
      tundra:{ stone:COLOR, stoneLight:COLOR, cover:[0, 1], size:[0, 6], snow:[0, 1] },
      rivers:{ color:COLOR, edge:COLOR, edgeAlpha:[0, 1], edgeWidth:[0, 3], width:[0.2, 4], meander:[0, 4] }
    };

    /* Faults of a ground table; empty when it can be painted. */
    function catalogFaults(table) {
      const out = [];
      if (!isObject(table)) return ['mapGround: must be an object.'];
      Object.keys(table).forEach(function (key) {
        if (key !== 'schema' && !Object.prototype.hasOwnProperty.call(SPEC, key)) {
          out.push('mapGround.' + key + ': is not recognized.');
        }
      });
      if (table.schema !== 1) out.push('mapGround.schema: must be 1.');
      Object.keys(SPEC).forEach(function (section) {
        const spec = SPEC[section], row = table[section];
        if (!isObject(row)) { out.push('mapGround.' + section + ': must be an object.'); return; }
        Object.keys(row).forEach(function (key) {
          if (!Object.prototype.hasOwnProperty.call(spec, key)) out.push('mapGround.' + section + '.' + key + ': is not recognized.');
        });
        Object.keys(spec).forEach(function (key) {
          const rule = spec[key], value = row[key];
          const ok = rule === COLOR ? isHex(value)
            : typeof value === 'number' && isFinite(value) && value >= rule[0] && value <= rule[1];
          if (!ok) out.push('mapGround.' + section + '.' + key + ': is missing, out of range or not a valid value.');
        });
      });
      if (out.length) return out;
      if (table.sea.deepTo <= table.sea.deepFrom) out.push('mapGround.sea: deepTo must lie beyond deepFrom.');
      if (table.relief.snowTo <= table.relief.snowFrom) out.push('mapGround.relief: snowTo must lie above snowFrom.');
      if (Math.round(table.shore.lines) !== table.shore.lines) out.push('mapGround.shore.lines: must be a whole number.');
      return out;
    }

    /* The table as numbers. ink is the coast line color (#rrggbb). */
    function compile(table, ink) {
      const sea = table.sea, shore = table.shore, relief = table.relief, rivers = table.rivers;
      const woods = table.woods, dunes = table.dunes, firs = table.firs, fields = table.fields;
      const steppe = table.steppe, marsh = table.marsh, tundra = table.tundra;
      return {
        shallow:hex(sea.shallow), open:hex(sea.open), deep:hex(sea.deep), shallowReach:sea.shallowReach,
        deepFrom:sea.deepFrom, deepTo:sea.deepTo, depthNoise:sea.depthNoise, swell:sea.swell,
        shoreColor:hex(shore.color), shoreLines:shore.lines, shoreFirst:shore.first, shoreGap:shore.gap,
        shoreBend:shore.bend, shoreWidth:shore.width, shoreStrength:shore.strength, shoreFade:shore.fade,
        ink:hex(ink), coastWidth:table.coast.width, coastStrength:table.coast.strength,
        soften:Math.round(table.land.soften), patch:table.land.patch, grain:table.land.grain,
        mountains:relief.mountains, hills:relief.hills, rolling:relief.rolling, gain:relief.gain,
        farGain:relief.farGain, light:hex(relief.light), lift:relief.lift, shadow:hex(relief.shadow),
        shade:relief.shade, snow:hex(relief.snow), snowFrom:relief.snowFrom, snowTo:relief.snowTo,
        snowStrength:relief.snowStrength, rock:hex(relief.rock), rockStrength:relief.rockStrength,
        wood:hex(woods.color), woodStrength:woods.strength, woodPatch:woods.patch, woodCover:woods.cover,
        treesFrom:woods.treesFrom, treeSpacing:woods.spacing, treeSize:woods.size, crown:hex(woods.crown),
        crownLight:hex(woods.crownLight), treeEdge:hex(woods.edge), treeShadow:woods.shadow,
        dunes:dunes.height, dunePeriod:dunes.period, duneBend:dunes.bend,
        firSlopes:firs.slopes, fir:hex(firs.crown), firLight:hex(firs.crownLight),
        plough:hex(fields.plough), ripe:hex(fields.ripe), fieldStrength:fields.strength, furrow:fields.furrow,
        plot:fields.plot, fieldCover:fields.cover, copse:fields.copse,
        grass:hex(steppe.grass), grassStrength:steppe.strength, grassCover:steppe.cover, grassSize:steppe.size,
        pool:hex(marsh.water), reeds:hex(marsh.reeds), marshStrength:marsh.strength, marshCover:marsh.cover,
        marshSize:marsh.size,
        stone:hex(tundra.stone), stoneLight:hex(tundra.stoneLight), stoneCover:tundra.cover,
        stoneSize:tundra.size, tundraSnow:tundra.snow,
        river:hex(rivers.color), riverEdge:hex(rivers.edge), riverEdgeAlpha:rivers.edgeAlpha,
        riverEdgeWidth:rivers.edgeWidth, riverWidth:rivers.width, meander:rivers.meander
      };
    }

    /* ---------- lookup tables ---------- */
    /* box blur in place, radius r, edges clamped */
    function blur(a, w, h, r, tmp) {
      if (r < 1) return;
      const n = 2 * r + 1;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let s = 0;
        for (let x = -r; x <= r; x++) s += a[row + clamp(x, 0, w - 1)];
        for (let x = 0; x < w; x++) {
          tmp[row + x] = s / n;
          s += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x];
        for (let y = 0; y < h; y++) {
          a[y * w + x] = s / n;
          s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
        }
      }
    }

    /* Sea distance from every sea cell's centre to the nearest land cell's
       centre, in quarter cells (1 to 255); 0 on land. A 3-4 chamfer pass. */
    function seaDistance(grid, W, H) {
      const N = W * H, d = new Uint16Array(N);
      for (let k = 0; k < N; k++) d[k] = grid[k] ? 0 : 65535;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const k = y * W + x;
          let v = d[k];
          if (!v) continue;
          if (x > 0) v = Math.min(v, d[k - 1] + 3);
          if (y > 0) {
            v = Math.min(v, d[k - W] + 3);
            if (x > 0) v = Math.min(v, d[k - W - 1] + 4);
            if (x < W - 1) v = Math.min(v, d[k - W + 1] + 4);
          }
          d[k] = v;
        }
      }
      for (let y = H - 1; y >= 0; y--) {
        for (let x = W - 1; x >= 0; x--) {
          const k = y * W + x;
          let v = d[k];
          if (!v) continue;
          if (x < W - 1) v = Math.min(v, d[k + 1] + 3);
          if (y < H - 1) {
            v = Math.min(v, d[k + W] + 3);
            if (x < W - 1) v = Math.min(v, d[k + W + 1] + 4);
            if (x > 0) v = Math.min(v, d[k + W - 1] + 4);
          }
          d[k] = v;
        }
      }
      const out = new Uint8Array(N);
      for (let k = 0; k < N; k++) if (d[k]) out[k] = Math.max(1, Math.min(255, Math.round(d[k] * 4 / 3)));
      return out;
    }

    /* Rivers split into short steps with a slow meander, as x, y and the
       share of the river's length already run (its width grows downstream). */
    function riverTable(lines, look) {
      const pts = [], starts = [], boxes = [];
      const reach = look.meander * 2;
      lines.forEach(function (line) {
        if (!line || line.length < 4) return;
        const raw = [];
        for (let i = 0; i + 3 < line.length; i += 2) {
          const ax = line[i], ay = line[i + 1], bx = line[i + 2], by = line[i + 3];
          const steps = Math.max(1, Math.ceil(Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) / 0.7));
          for (let s = 0; s < steps; s++) raw.push(ax + (bx - ax) * s / steps, ay + (by - ay) * s / steps);
        }
        raw.push(line[line.length - 2], line[line.length - 1]);
        const count = raw.length / 2;
        starts.push(pts.length / 3);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < count; i++) {
          const x = raw[i * 2], y = raw[i * 2 + 1];
          const px = x + (octaves(x / 5, y / 5, 3) - 0.5) * reach;
          const py = y + (octaves(x / 5 + 60, y / 5, 3) - 0.5) * reach;
          pts.push(px, py, count > 1 ? i / (count - 1) : 1);
          if (px < x0) x0 = px; if (py < y0) y0 = py;
          if (px > x1) x1 = px; if (py > y1) y1 = py;
        }
        boxes.push(x0, y0, x1, y1);
      });
      starts.push(pts.length / 3);
      return { pts:new Float32Array(pts), starts:new Int32Array(starts), boxes:new Float32Array(boxes) };
    }

    /* Build the lookup tables of one world and look.
       input: W, H, grid (0 sea, else county index + 1), tints (r, g, b per
       county), relief (per county, a KIND value: its terrain), rivers
       (polylines in world cells), fallback tint, firY (the world row north
       of which woods are firs; none without it). look: compile() output. */
    function prepare(input, look) {
      const W = input.W, H = input.H, grid = input.grid, tints = input.tints, relief = input.relief;
      const HW = (W + 1) >> 1, HH = (H + 1) >> 1, HN = HW * HH;
      const land = new Float32Array(HN), red = new Float32Array(HN), green = new Float32Array(HN);
      const blue = new Float32Array(HN), mount = new Float32Array(HN), hill = new Float32Array(HN);
      /* forest cells count up and desert cells down, so one byte holds both */
      const growth = new Float32Array(HN);
      for (let y = 0; y < H; y++) {
        const hrow = (y >> 1) * HW;
        for (let x = 0; x < W; x++) {
          const v = grid[y * W + x];
          if (!v) continue;
          const h = hrow + (x >> 1), p = v - 1;
          land[h] += 1;
          red[h] += tints[p * 3]; green[h] += tints[p * 3 + 1]; blue[h] += tints[p * 3 + 2];
          if (relief[p] === KIND.mountains) mount[h] += 1;
          else if (relief[p] === KIND.hills) hill[h] += 1;
          else if (relief[p] === KIND.forest) growth[h] += 1;
          else if (relief[p] === KIND.desert) growth[h] -= 1;
        }
      }
      const tmp = new Float32Array(HN), r = look.soften;
      [land, red, green, blue, mount, hill, growth].forEach(function (a) { blur(a, HW, HH, r, tmp); blur(a, HW, HH, Math.max(0, r - 1), tmp); });
      const tint = new Uint8Array(HN * 3), mountains = new Uint8Array(HN), hills = new Uint8Array(HN);
      const cover = new Int8Array(HN), fb = input.fallback, rock = look.rock;
      for (let h = 0; h < HN; h++) {
        const L = land[h];
        if (L > 1e-4) {
          /* bare rock shows through on the mountains */
          const m = clamp(mount[h] / L, 0, 1), t = m * look.rockStrength;
          const r0 = red[h] / L, g0 = green[h] / L, b0 = blue[h] / L;
          tint[h * 3] = Math.round(clamp(r0 + (rock[0] - r0) * t, 0, 255));
          tint[h * 3 + 1] = Math.round(clamp(g0 + (rock[1] - g0) * t, 0, 255));
          tint[h * 3 + 2] = Math.round(clamp(b0 + (rock[2] - b0) * t, 0, 255));
          mountains[h] = Math.round(m * 255);
          hills[h] = Math.round(clamp(hill[h] / L, 0, 1) * 255);
          cover[h] = Math.round(clamp(growth[h] / L, -1, 1) * 127);
        } else {
          tint[h * 3] = fb[0]; tint[h * 3 + 1] = fb[1]; tint[h * 3 + 2] = fb[2];
        }
      }
      const sea = seaDistance(grid, W, H);
      const rivers = riverTable(input.rivers || [], look);
      const bytes = tint.length + mountains.length + hills.length + cover.length + sea.length +
        relief.length + rivers.pts.byteLength + rivers.starts.byteLength + rivers.boxes.byteLength;
      return { W:W, H:H, HW:HW, HH:HH, grid:grid, look:look, tint:tint, mountains:mountains, hills:hills,
        cover:cover, kinds:relief, firY:typeof input.firY === 'number' ? input.firY : -1e6,
        sea:sea, rivers:rivers, bytes:bytes };
    }

    /* ---------- scratch space, sized once for the largest tile ---------- */
    const SAMPLES = (MAX_TILE + 3) * (MAX_TILE + 3);
    const CELLS = (MAX_TILE + 5) * (MAX_TILE + 5);
    /* The river distances are kept apart: a river cover needs only them. */
    const RIVER_BYTES = MAX_TILE * MAX_TILE * 4;
    /* land or sea of every pixel of a tile and a one-pixel margin */
    const MASK = (MAX_TILE + 2) * (MAX_TILE + 2);
    const SCRATCH_BYTES = SAMPLES * 4 * 8 + RIVER_BYTES + CELLS + MASK;
    let scratch = null, riverSpace = null;
    function riverScratch() {
      if (!riverSpace) riverSpace = new Float32Array(MAX_TILE * MAX_TILE);
      return riverSpace;
    }
    function space() {
      if (!scratch) {
        scratch = {
          height:new Float32Array(SAMPLES), shade:new Float32Array(SAMPLES), snow:new Float32Array(SAMPLES),
          patch:new Float32Array(SAMPLES), depth:new Float32Array(SAMPLES), swell:new Float32Array(SAMPLES),
          wood:new Float32Array(SAMPLES), ripe:new Float32Array(SAMPLES), near:new Uint8Array(CELLS), mask:new Uint8Array(MASK)
        };
      }
      return scratch;
    }
    /* scratch bytes held now */
    function scratchBytes() {
      return (scratch ? SCRATCH_BYTES - RIVER_BYTES : 0) + (riverSpace ? RIVER_BYTES : 0);
    }

    function checkRequest(tables, req) {
      if (!tables || !req) throw new Error('mapPaint: tables and a request are required.');
      if (!(req.w > 0 && req.h > 0 && req.w <= MAX_TILE && req.h <= MAX_TILE)) {
        throw new Error('mapPaint: a tile is 1 to ' + MAX_TILE + ' pixels on each side.');
      }
      if (!(req.s >= 1 && req.s <= 64)) throw new Error('mapPaint: s must lie between 1 and 64.');
    }

    /* Rasterise the rivers of a tile into the river scratch: per pixel, the
       distance in tile pixels from the river's edge (negative inside).
       False when no river reaches the tile. */
    function rasterRivers(tables, req, edgePx) {
      const R = tables.rivers, look = tables.look, s = req.s, w = req.w, h = req.h, ratio = req.ratio || 1;
      const out = riverScratch(), css = s / ratio;
      const spread = clamp(css / 2.4, 0.8, 2.6) * look.riverWidth * ratio / 2;
      const reach = (spread + edgePx + 2) / s;
      const x0 = req.x0, y0 = req.y0, x1 = x0 + w / s, y1 = y0 + h / s;
      let any = false;
      for (let r = 0; r + 1 < R.starts.length; r++) {
        if (R.boxes[r * 4] > x1 + reach || R.boxes[r * 4 + 2] < x0 - reach ||
            R.boxes[r * 4 + 1] > y1 + reach || R.boxes[r * 4 + 3] < y0 - reach) continue;
        for (let i = R.starts[r]; i + 1 < R.starts[r + 1]; i++) {
          const ax = R.pts[i * 3], ay = R.pts[i * 3 + 1], bx = R.pts[i * 3 + 3], by = R.pts[i * 3 + 4];
          if (Math.max(ax, bx) < x0 - reach || Math.min(ax, bx) > x1 + reach ||
              Math.max(ay, by) < y0 - reach || Math.min(ay, by) > y1 + reach) continue;
          if (!any) { out.fill(1e9, 0, w * h); any = true; }
          const half = (0.35 + 0.65 * (R.pts[i * 3 + 2] + R.pts[i * 3 + 5]) / 2) * spread;
          const pax = (ax - x0) * s, pay = (ay - y0) * s, pbx = (bx - x0) * s, pby = (by - y0) * s;
          const pad = half + edgePx + 1.5;
          const i0 = Math.max(0, Math.floor(Math.min(pax, pbx) - pad));
          const i1 = Math.min(w - 1, Math.ceil(Math.max(pax, pbx) + pad));
          const j0 = Math.max(0, Math.floor(Math.min(pay, pby) - pad));
          const j1 = Math.min(h - 1, Math.ceil(Math.max(pay, pby) + pad));
          const dx = pbx - pax, dy = pby - pay, len = dx * dx + dy * dy;
          for (let j = j0; j <= j1; j++) {
            const py = j + 0.5;
            for (let k = i0; k <= i1; k++) {
              const px = k + 0.5;
              let t = len > 0 ? ((px - pax) * dx + (py - pay) * dy) / len : 0;
              t = t < 0 ? 0 : t > 1 ? 1 : t;
              const ex = px - pax - dx * t, ey = py - pay - dy * t;
              const e = Math.sqrt(ex * ex + ey * ey) - half, o = j * w + k;
              if (e < out[o]) out[o] = e;
            }
          }
        }
      }
      return any;
    }

    /* For every cell of a tile and a one-cell margin, which of its eight
       neighbours is sea, as bits: 1 up-left, 2 up, 4 up-right, 8 left,
       16 right, 32 down-left, 64 down, 128 down-right. Cells beyond the
       world count as not sea, so no coast is drawn along the world's edge. */
    function markSeaNeighbours(tables, cx0, cy0, cols, rows) {
      const W = tables.W, H = tables.H, grid = tables.grid, near = space().near;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const cx = cx0 + i, cy = cy0 + j;
          let bits = 0, bit = 1;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const x = cx + dx, y = cy + dy;
              if (x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === 0) bits |= bit;
              bit <<= 1;
            }
          }
          near[j * cols + i] = bits;
        }
      }
      return near;
    }
    /* distance from a point inside a land cell (fx, fy from its top left)
       to the nearest edge or corner it shares with a sea cell, in cells */
    function coastDistance(bits, fx, fy) {
      let d = 9;
      if (bits & 8) d = fx;
      if ((bits & 16) && 1 - fx < d) d = 1 - fx;
      if ((bits & 2) && fy < d) d = fy;
      if ((bits & 64) && 1 - fy < d) d = 1 - fy;
      if (bits & 165) {
        const gx = 1 - fx, gy = 1 - fy;
        if (bits & 1) d = Math.min(d, Math.sqrt(fx * fx + fy * fy));
        if (bits & 4) d = Math.min(d, Math.sqrt(gx * gx + fy * fy));
        if (bits & 32) d = Math.min(d, Math.sqrt(fx * fx + gy * gy));
        if (bits & 128) d = Math.min(d, Math.sqrt(gx * gx + gy * gy));
      }
      return d;
    }

    /* ---------- woods and dunes ---------- */
    /* How wooded the ground is at a world point, 0 to 1: patches of noise
       inside the forest share (0 to 1) of the point. */
    function woodAt(look, share, x, y) {
      if (share <= 0.2) return 0;
      const edge = 0.62 - look.woodCover * 0.36;
      return ease(0.2, 0.75, share) *
        ease(edge - 0.07, edge + 0.07, heldOctaves(SLOT.woods, x / look.woodPatch + 40.3, y / look.woodPatch + 11.9, 3));
    }
    /* Height of the dunes at a world point: long ridges that bend with slow
       noise, each with a gentle windward side and a short steep lee, in
       fields with flat sand between them. */
    function duneAt(look, x, y) {
      const field = ease(0.34, 0.6, heldOctaves(SLOT.duneField, x / 13 + 70.1, y / 13 + 5.3, 2));
      if (field <= 0) return 0;
      const run = (y * 0.88 + x * 0.36) / look.dunePeriod +
        heldOctaves(SLOT.duneBend, x / 17 + 3.7, y / 17 + 51.2, 2) * look.duneBend;
      const f = run - Math.floor(run), v = f < 0.7 ? f / 0.7 : (1 - f) / 0.3;
      return v * v * (3 - 2 * v) * field * look.dunes;
    }
    /* The plot of farmland at a world point: -1 to 1 from ploughed over green
       to ripe, and 0 on the balk of plain ground around it and outside the
       fields, which lie in patches. Plots are long strips whose direction
       turns from one parish of PARISH cells to the next; furrowAt gets the
       light of the furrows along the strip there, -0.5 to 0.5, and plotEdge
       how far the plot covers the point, 0 to 1. */
    const PARISH = 16;
    let furrowAt = 0, plotEdge = 0;
    function fieldAt(look, x, y) {
      if (heldOctaves(SLOT.fields, x / 15 + 21.7, y / 15 + 63.1, 2) > 0.24 + look.fieldCover * 0.52) return 0;
      const bx = x + (heldNoise(SLOT.parish, x / 6 + 13.2, y / 6) - 0.5) * 4;
      const by = y + (heldNoise(SLOT.parish + 1, x / 6, y / 6 + 47.9) - 0.5) * 4;
      const I = Math.floor(bx / PARISH), J = Math.floor(by / PARISH);
      const turn = (hash(I + 300, J + 700) * 16) | 0, u = x * DIR_X[turn] + y * DIR_Y[turn];
      const v = (y * DIR_X[turn] - x * DIR_Y[turn]) * 2.1;
      const pu = u / look.plot, pv = v / look.plot, i = Math.floor(pu), j = Math.floor(pv);
      const fu = pu - i, fv = pv - j;
      /* cells to the nearest side of the plot; its edge fades over a third of one */
      plotEdge = clamp((Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv) / 2.1) * look.plot - 0.08) * 3, 0, 1);
      if (plotEdge <= 0) return 0;
      const line = v / 2.4;
      furrowAt = Math.abs(line - Math.floor(line) - 0.5) * 2 - 0.5;
      return shiftHash(i + I * 57, j + J * 91, 42);
    }
    /* A tree's place, into out: one tree stands in every world cell, and a
       coarser lattice of 2^k cells keeps one of the four trees of the next
       finer one, so zooming in only adds trees between the ones shown. */
    function treePlace(k, i, j, out) {
      for (; k > 0; k--) {
        const pick = shiftHash(i, j, 20 + k);
        const right = pick > 0 ? 1 : 0, below = Math.abs(pick) > 0.5 ? 1 : 0;
        i = i * 2 + right;
        j = j * 2 + below;
      }
      out[0] = i + 0.5 + shiftHash(i, j, 31) * 0.42;
      out[1] = j + 0.5 + shiftHash(i, j, 32) * 0.42;
      out[2] = shiftHash(i, j, 33);
      return out;
    }
    /* What stands at a world point of a land cell: a MARK value, 0 for
       nothing. share is the forest share of the point; the terrain is read a
       little off the point, so that marks thin out over a county border. */
    const MARK = { tree:1, fir:2, grass:3, reeds:4, pool:5, stone:6 };
    function markAt(tables, share, x, y, cx, cy) {
      const look = tables.look, W = tables.W, H = tables.H;
      const north = y < tables.firY + shiftHash(cx, cy, 35) * 22;
      if (share >= 0.45) return woodAt(look, share, x, y) < 0.5 ? 0 : north ? MARK.fir : MARK.tree;
      const ox = clamp(Math.floor(x + shiftHash(cx, cy, 34) * 1.6), 0, W - 1);
      const oy = clamp(Math.floor(y + shiftHash(cx, cy, 36) * 1.6), 0, H - 1);
      const v = tables.grid[oy * W + ox], kind = v ? tables.kinds[v - 1] : 0;
      /* each gate opens with the cover of its terrain: none at 0, most at 1 */
      if (kind === KIND.mountains) {
        return look.firSlopes > 0 && octaves(x / 5 + 80.2, y / 5 + 2.6, 2) > 0.72 - look.firSlopes * 0.46 &&
          crests(x / 7, y / 7, 3) < 0.36 ? MARK.fir : 0;
      }
      if (kind === KIND.hills) {
        return look.copse > 0 && octaves(x / 4.5 + 33.4, y / 4.5 + 71.8, 2) > 0.8 - look.copse * 0.5
          ? north ? MARK.fir : MARK.tree : 0;
      }
      if (kind === KIND.steppe) {
        return look.grassCover > 0 && octaves(x / 8 + 9.3, y / 8 + 27.5, 2) > 0.72 - look.grassCover * 0.46 ? MARK.grass : 0;
      }
      if (kind === KIND.marsh) {
        if (!(look.marshCover > 0 && octaves(x / 5 + 55.6, y / 5 + 12.2, 2) > 0.72 - look.marshCover * 0.46)) return 0;
        return shiftHash(cx, cy, 37) > 0 ? MARK.pool : MARK.reeds;
      }
      if (kind === KIND.tundra) {
        return look.stoneCover > 0 && octaves(x / 6 + 18.9, y / 6 + 90.7, 2) > 0.72 - look.stoneCover * 0.46 ? MARK.stone : 0;
      }
      return 0;
    }
    /* distance from (x, y) to the line from (0, base) to (tx, ty) */
    function bladeDistance(x, y, base, tx, ty) {
      const dy = ty - base, t = clamp((x * tx + (y - base) * dy) / (tx * tx + dy * dy), 0, 1);
      const ex = x - tx * t, ey = y - base - dy * t;
      return Math.sqrt(ex * ex + ey * ey);
    }
    /* Trees, firs, grass, reeds, pools and stones over the painted ground of
       a tile, north to south, lit from the upper left; trees and stones have
       a dark edge and a shadow to the lower right. They stay off the shore
       and leave rivers open. Place, size and order come from the world cell
       alone, so a mark cut by a tile's edge goes on in the next tile. */
    function paintMarks(tables, req, out, stride, hasRivers, edgePx) {
      const look = tables.look, ratio = req.ratio || 1, s = req.s, css = s / ratio;
      if (css < look.treesFrom) return;
      const W = tables.W, H = tables.H, HW = tables.HW, grid = tables.grid, cover = tables.cover;
      const w = req.w, h = req.h, X0 = Math.round(req.x0 * s), Y0 = Math.round(req.y0 * s);
      const river = riverScratch(), mask = space().mask, MW = w + 2;
      let k = 0;
      while (k < 5 && (1 << k) * css < look.treeSpacing) k++;
      const step = 1 << k, rim = Math.max(0.6, 0.55 * ratio), blade = Math.max(0.5, 0.42 * ratio);
      const sizes = [0, look.treeSize, look.treeSize, look.grassSize, look.marshSize, look.marshSize, look.stoneSize];
      let largest = 0;
      for (let i = 1; i < sizes.length; i++) {
        sizes[i] = Math.min(sizes[i], css * 0.75) * ratio;
        if (sizes[i] > largest) largest = sizes[i];
      }
      if (largest <= 0) return;
      const reach = (largest * 2.3 + 2) / s;
      const edge = look.treeEdge;
      const i0 = Math.max(0, Math.floor((req.x0 - reach) / step)), i1 = Math.floor((req.x0 + w / s + reach) / step);
      const j0 = Math.max(0, Math.floor((req.y0 - reach) / step)), j1 = Math.floor((req.y0 + h / s + reach) / step);
      const at = [0, 0, 0];
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          treePlace(k, i, j, at);
          const tx = at[0], ty = at[1], cx = Math.floor(tx), cy = Math.floor(ty);
          if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1) continue;
          const o = cy * W + cx;
          if (!grid[o] || !grid[o - 1] || !grid[o + 1] || !grid[o - W] || !grid[o + W]) continue;
          const mark = markAt(tables, cover[(cy >> 1) * HW + (cx >> 1)] / 127, tx, ty, cx, cy);
          if (!mark || sizes[mark] <= 0) continue;
          const R = sizes[mark] * (1 + at[2] * 0.22), px = tx * s - X0, py = ty * s - Y0;
          const thin = mark === MARK.grass || mark === MARK.reeds, pool = mark === MARK.pool;
          const shadow = thin || pool ? 0 : look.treeShadow;
          const crown = mark === MARK.tree ? look.crown : mark === MARK.fir ? look.fir : mark === MARK.stone ? look.stone
            : pool ? look.pool : mark === MARK.reeds ? look.reeds : look.grass;
          const lit = mark === MARK.tree ? look.crownLight : mark === MARK.fir ? look.firLight
            : mark === MARK.stone ? look.stoneLight : crown;
          const strength = mark === MARK.grass ? look.grassStrength : thin || pool ? look.marshStrength : 1;
          const sx = px + R * 0.45, sy = py + R * 0.5, hx = px - R * 0.28, hy = py - R * 0.32;
          const side = pool ? R * 1.8 : R * 1.1;
          const xa = Math.max(0, Math.floor(px - side - 1)), xb = Math.min(w - 1, Math.ceil(px + Math.max(side, R * 1.45) + 1));
          const ya = Math.max(0, Math.floor(py - R * 1.6 - 1)), yb = Math.min(h - 1, Math.ceil(sy + R + 1));
          for (let y = ya; y <= yb; y++) {
            for (let x = xa; x <= xb; x++) {
              const dx = x + 0.5 - px, dy = y + 0.5 - py;
              /* deep: how far inside the outline the pixel lies, in pixels */
              let deep;
              if (mark === MARK.tree) deep = R - Math.sqrt(dx * dx + dy * dy);
              else if (mark === MARK.fir) {
                deep = Math.min(((dy + R * 1.6) * 0.36 - Math.abs(dx)) * 0.94, R * 0.8 - dy);
              } else if (mark === MARK.stone) deep = (R - Math.sqrt(dx * dx + dy * dy * 2)) * 0.8;
              else if (pool) deep = (R - Math.sqrt(dx * dx / 3.1 + dy * dy / 0.55)) * 0.8;
              else {
                deep = blade - Math.min(bladeDistance(dx, dy, R * 0.6, -R * 0.75, -R * 0.45),
                  bladeDistance(dx, dy, R * 0.6, 0, -R), bladeDistance(dx, dy, R * 0.6, R * 0.75, -R * 0.45));
              }
              const full = clamp(deep + 0.5, 0, 1) * strength;
              let dark = 0;
              if (shadow && full < 1) {
                const ex = x + 0.5 - sx, ey = y + 0.5 - sy;
                dark = clamp(R - Math.sqrt(ex * ex + ey * ey) + 0.5, 0, 1) * shadow;
              }
              if (full <= 0 && dark <= 0) continue;
              if (!mask[(y + 1) * MW + x + 1] || (hasRivers && river[y * w + x] < edgePx + 0.5)) continue;
              const p = (y * stride + x) * 4;
              let r = out[p], g = out[p + 1], b = out[p + 2];
              r += (edge[0] - r) * dark; g += (edge[1] - g) * dark; b += (edge[2] - b) * dark;
              if (full > 0) {
                const inner = thin ? 1 : clamp(deep - rim + 0.5, 0, 1), lx = x + 0.5 - hx, ly = y + 0.5 - hy;
                const glow = mark === MARK.fir ? clamp(0.5 - dx / R, 0, 1)
                  : clamp(1 - Math.sqrt(lx * lx + ly * ly) / (R * 0.95), 0, 1);
                const cr = crown[0] + (lit[0] - crown[0]) * glow, cg = crown[1] + (lit[1] - crown[1]) * glow;
                const cb = crown[2] + (lit[2] - crown[2]) * glow;
                r += (edge[0] + (cr - edge[0]) * inner - r) * full;
                g += (edge[1] + (cg - edge[1]) * inner - g) * full;
                b += (edge[2] + (cb - edge[2]) * inner - b) * full;
              }
              out[p] = r; out[p + 1] = g; out[p + 2] = b;
            }
          }
        }
      }
    }

    /* Paint the ground of one tile.
       req: s (tile pixels per world cell), x0 and y0 (the tile's first world
       cell), w and h (tile pixels), ratio (tile pixels per CSS pixel), flat
       (no grain), and optionally classes, a Uint8Array of w * h that gets a
       CLASS value per pixel. out receives RGBA rows of stride pixels. */
    function paintGround(tables, req, out, stride) {
      checkRequest(tables, req);
      const look = tables.look, W = tables.W, H = tables.H, grid = tables.grid;
      const HW = tables.HW, HH = tables.HH, tint = tables.tint, seaD = tables.sea;
      const mountains = tables.mountains, hills = tables.hills, cover = tables.cover;
      const s = req.s, w = req.w, h = req.h, x0 = req.x0, y0 = req.y0, ratio = req.ratio || 1;
      const classes = req.classes || null, grainAmp = req.flat ? 0 : look.grain;
      stride = stride || w;
      const css = s / ratio, q = Math.max(1, s >> 2), perCell = s / q;
      const nx = Math.ceil(w / q) + 3, ny = Math.ceil(h / q) + 3;
      const X0 = Math.round(x0 * s), Y0 = Math.round(y0 * s);
      const sp = space(), height = sp.height, shade = sp.shade, snow = sp.snow;
      const patch = sp.patch, depth = sp.depth, swell = sp.swell, wood = sp.wood, ripe = sp.ripe, river = riverScratch();
      const crestOct = octavesFor(7, perCell, 5), hillOct = octavesFor(4, perCell, 5);
      const patchOct = octavesFor(3.4, perCell, 4), depthOct = octavesFor(26, perCell, 3);
      const swellOct = octavesFor(3.2, perCell, 2);
      /* 0 at the farthest zoom, 1 from the middle zoom in: relief, snow and
         the patches of the woods come up with it */
      const near1 = ease(1.3, 2.6, css), woodTint = look.woodStrength * (0.4 + 0.6 * near1);
      const snowCover = look.snowStrength * (0.2 + 0.8 * near1);
      /* plots show once the narrow side of one is a few CSS pixels wide */
      const fieldsIn = ease(1.2, 2.4, css) * look.fieldStrength, furrows = perCell >= 4 ? look.furrow * near1 : 0;

      /* the shifted points reach up to half a cell past the tile, and the
         sea bits look one cell further */
      const cx0 = Math.floor(x0) - 2, cy0 = Math.floor(y0) - 2;
      const cols = Math.ceil(w / s) + 5, rows = Math.ceil(h / s) + 5;
      const near = markSeaNeighbours(tables, cx0, cy0, cols, rows);
      const shift = shiftRows(Math.floor(x0) - 1, Math.ceil(w / s) + 3), sd2 = [0, 0];
      function seaBits(cx, cy) {
        const i = cx - cx0, j = cy - cy0;
        return i < 0 || j < 0 || i >= cols || j >= rows ? 0 : near[j * cols + i];
      }

      /* samples every q tile pixels, with one more beyond each edge: relief
         height, land patches, snow, sea depth offset and swell */
      for (let j = 0; j < ny; j++) {
        const wy = (Y0 + (j - 1) * q + 0.5) / s, cy = clamp(Math.floor(wy), 0, H - 1);
        const hv = clamp(wy * 0.5 - 0.5, 0, HH - 1), hy0 = Math.floor(hv), hy1 = Math.min(HH - 1, hy0 + 1);
        const fv = hv - hy0;
        for (let i = 0; i < nx; i++) {
          const o = j * nx + i, wx = (X0 + (i - 1) * q + 0.5) / s, cx = clamp(Math.floor(wx), 0, W - 1);
          const v = grid[cy * W + cx], bits = seaBits(cx, cy);
          let mshare = 0, kind = 0;
          wood[o] = 0;
          ripe[o] = 0;
          if (v !== 0 || bits !== 255) {
            const hu = clamp(wx * 0.5 - 0.5, 0, HW - 1), hx0 = Math.floor(hu), hx1 = Math.min(HW - 1, hx0 + 1);
            const fu = hu - hx0;
            const a = hy0 * HW + hx0, b = hy0 * HW + hx1, c = hy1 * HW + hx0, d = hy1 * HW + hx1;
            mshare = ((mountains[a] * (1 - fu) + mountains[b] * fu) * (1 - fv) +
              (mountains[c] * (1 - fu) + mountains[d] * fu) * fv) / 255;
            const hshare = ((hills[a] * (1 - fu) + hills[b] * fu) * (1 - fv) +
              (hills[c] * (1 - fu) + hills[d] * fu) * fv) / 255;
            let hgt = heldOctaves(SLOT.rolling, wx / 6, wy / 6, 2) * look.rolling;
            if (mshare > 0.004) hgt += mshare * crests(wx / 7, wy / 7, crestOct) * look.mountains;
            if (hshare > 0.004) hgt += hshare * heldOctaves(SLOT.hills, wx / 4, wy / 4, hillOct) * look.hills;
            const grown = ((cover[a] * (1 - fu) + cover[b] * fu) * (1 - fv) +
              (cover[c] * (1 - fu) + cover[d] * fu) * fv) / 127;
            if (grown < -0.02) hgt -= grown * duneAt(look, wx, wy);
            else if (grown > 0.2) wood[o] = woodAt(look, grown, wx, wy) * woodTint;
            height[o] = hgt;
            patch[o] = (heldOctaves(SLOT.patch, wx / 3.4 + 90, wy / 3.4, patchOct) - 0.5) * look.patch;
            kind = v ? tables.kinds[v - 1] : 0;
            if (kind === KIND.farmland && fieldsIn > 0) {
              /* ploughed plots take the plough color (wood below 0), green
                 ones the color of the woods */
              const f = fieldAt(look, wx, wy);
              if (f !== 0) {
                const full = fieldsIn * plotEdge * (0.75 + 0.25 * Math.abs(f));
                if (f > 0.15) ripe[o] = full;
                else if (f < -0.35) wood[o] = -full;
                else wood[o] = full * 0.7;
                patch[o] += furrowAt * furrows * plotEdge * (f < -0.35 ? 1 : 0.5);
              }
            }
          } else {
            height[o] = 0;
            patch[o] = 0;
          }
          snow[o] = mshare > 0.5 ? ease(look.snowFrom, look.snowTo, height[o]) * snowCover
            : kind === KIND.tundra && near1 > 0
              ? ease(0.5, 0.62, heldOctaves(SLOT.snow, wx / 5 + 61.3, wy / 5 + 8.4, 3)) * look.tundraSnow * near1 : 0;
          if (v === 0 || bits !== 0) {
            depth[o] = (heldOctaves(SLOT.depth, wx / 26, wy / 26, depthOct) - 0.5) * look.depthNoise;
            swell[o] = (heldOctaves(SLOT.swell, wx / 9 + 5, wy / 3.2, swellOct) - 0.5) * look.swell;
          } else {
            depth[o] = 0;
            swell[o] = 0;
          }
        }
      }
      /* light from the upper left: the height slope per world cell, softer
         the farther out the map is, where full relief reads as scribble */
      const gain = (look.farGain + (look.gain - look.farGain) * near1) * perCell / 2;
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const o = j * nx + i;
          if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) { shade[o] = 0; continue; }
          shade[o] = clamp(((height[o + 1] - height[o - 1]) + (height[o + nx] - height[o - nx]) * 1.15) * gain, -1, 1);
        }
      }

      const shoreAt = [], shoreCover = [];
      for (let i = 0; i < look.shoreLines; i++) {
        shoreAt.push((look.shoreFirst + i * look.shoreGap + i * i * look.shoreBend) / Math.max(css, 1.2));
        shoreCover.push(Math.max(0, look.shoreStrength - i * look.shoreFade));
      }
      const shoreHalf = look.shoreWidth * ratio / 2, coastPx = look.coastWidth * ratio;
      const edgePx = look.riverEdgeWidth * ratio / 2;
      const hasRivers = rasterRivers(tables, req, edgePx);
      /* land (1) or sea (0) of every pixel with a one-pixel margin, at the
         shifted point: a land pixel next to a sea pixel always takes the
         coast line, however the shift stretches the cells there */
      const MW = w + 2, mask = sp.mask;
      for (let my = 0; my < h + 2; my++) {
        const wy = y0 + (my - 0.5) / s;
        shift.load(Math.floor(wy));
        for (let mx = 0; mx < MW; mx++) {
          const wx = x0 + (mx - 0.5) / s;
          shift.at(wx, wy, sd2);
          const cx = clamp(Math.floor(wx + sd2[0]), 0, W - 1), cy = clamp(Math.floor(wy + sd2[1]), 0, H - 1);
          mask[my * MW + mx] = grid[cy * W + cx] !== 0 ? 1 : 0;
        }
      }
      const shallow = look.shallow, open = look.open, deep = look.deep, shoreColor = look.shoreColor;
      const light = look.light, dark = look.shadow, snowColor = look.snow, ink = look.ink;
      const riverColor = look.river, riverEdge = look.riverEdge, woodColor = look.wood, plough = look.plough, corn = look.ripe;

      for (let y = 0; y < h; y++) {
        const wy = y0 + (y + 0.5) / s;
        shift.load(Math.floor(wy));
        const sj = ((y / q) | 0) + 1, gv = (y - (sj - 1) * q) / q;
        const hv = clamp(wy * 0.5 - 0.5, 0, HH - 1), hy0 = Math.floor(hv), hy1 = Math.min(HH - 1, hy0 + 1);
        const fv = hv - hy0;
        for (let x = 0; x < w; x++) {
          /* land, sea, coast and sea depth follow the shifted point; the
             terrain, relief and grain stay where they are */
          const wx = x0 + (x + 0.5) / s;
          shift.at(wx, wy, sd2);
          const qx = wx + sd2[0], qy = wy + sd2[1];
          const cx = clamp(Math.floor(qx), 0, W - 1), fx = qx - cx;
          const cy = clamp(Math.floor(qy), 0, H - 1), fy = qy - cy;
          const si = ((x / q) | 0) + 1, gu = (x - (si - 1) * q) / q, so = sj * nx + si;
          const k00 = (1 - gu) * (1 - gv), k10 = gu * (1 - gv), k01 = (1 - gu) * gv, k11 = gu * gv;
          const po = y * w + x, o4 = (y * stride + x) * 4;
          let r, g, b, cls;
          if (grid[cy * W + cx] !== 0) {
            const hu = clamp(wx * 0.5 - 0.5, 0, HW - 1), hx0 = Math.floor(hu), hx1 = Math.min(HW - 1, hx0 + 1);
            const fu = hu - hx0;
            const a = (hy0 * HW + hx0) * 3, b3 = (hy0 * HW + hx1) * 3, c = (hy1 * HW + hx0) * 3, d = (hy1 * HW + hx1) * 3;
            const wa = (1 - fu) * (1 - fv), wb = fu * (1 - fv), wc = (1 - fu) * fv, wd = fu * fv;
            r = tint[a] * wa + tint[b3] * wb + tint[c] * wc + tint[d] * wd;
            g = tint[a + 1] * wa + tint[b3 + 1] * wb + tint[c + 1] * wc + tint[d + 1] * wd;
            b = tint[a + 2] * wa + tint[b3 + 2] * wb + tint[c + 2] * wc + tint[d + 2] * wd;
            /* with a sample on every pixel there is nothing to blend */
            let rp = ripe[so], wd2 = wood[so], pt = patch[so], sl = shade[so], sn = snow[so];
            if (q > 1) {
              rp = rp * k00 + ripe[so + 1] * k10 + ripe[so + nx] * k01 + ripe[so + nx + 1] * k11;
              wd2 = wd2 * k00 + wood[so + 1] * k10 + wood[so + nx] * k01 + wood[so + nx + 1] * k11;
              pt = pt * k00 + patch[so + 1] * k10 + patch[so + nx] * k01 + patch[so + nx + 1] * k11;
              sl = sl * k00 + shade[so + 1] * k10 + shade[so + nx] * k01 + shade[so + nx + 1] * k11;
              sn = sn * k00 + snow[so + 1] * k10 + snow[so + nx] * k01 + snow[so + nx + 1] * k11;
            }
            if (rp > 0) { r += (corn[0] - r) * rp; g += (corn[1] - g) * rp; b += (corn[2] - b) * rp; }
            if (wd2 > 0) { r += (woodColor[0] - r) * wd2; g += (woodColor[1] - g) * wd2; b += (woodColor[2] - b) * wd2; }
            else if (wd2 < 0) { r -= (plough[0] - r) * wd2; g -= (plough[1] - g) * wd2; b -= (plough[2] - b) * wd2; }
            r += pt; g += pt * 0.92; b += pt * 0.75;
            if (sl > 0) {
              const t = sl * look.lift;
              r += (light[0] - r) * t; g += (light[1] - g) * t; b += (light[2] - b) * t;
            } else if (sl < 0) {
              const t = -sl * look.shade;
              r += (dark[0] - r) * t; g += (dark[1] - g) * t; b += (dark[2] - b) * t;
            }
            if (sn > 0) { r += (snowColor[0] - r) * sn; g += (snowColor[1] - g) * sn; b += (snowColor[2] - b) * sn; }
            cls = CLASS.land;
            const bits = seaBits(cx, cy), m = (y + 1) * MW + x + 1;
            const touch = !mask[m - 1] || !mask[m + 1] || !mask[m - MW] || !mask[m + MW];
            if (bits || touch) {
              const cover = touch ? 1 : 1 - ease(coastPx - 0.5, coastPx + 0.5, coastDistance(bits, fx, fy) * s);
              if (cover > 0) {
                const t = cover * look.coastStrength;
                r += (ink[0] - r) * t; g += (ink[1] - g) * t; b += (ink[2] - b) * t;
                if (cover >= 0.5) cls = CLASS.coast;
              }
            }
            if (hasRivers) {
              const e = river[po];
              if (e < edgePx + 0.5) {
                const outer = (1 - ease(edgePx - 0.5, edgePx + 0.5, e)) * look.riverEdgeAlpha;
                const inner = 1 - ease(-0.5, 0.5, e);
                r += (riverEdge[0] - r) * outer; g += (riverEdge[1] - g) * outer; b += (riverEdge[2] - b) * outer;
                r += (riverColor[0] - r) * inner; g += (riverColor[1] - g) * inner; b += (riverColor[2] - b) * inner;
                if (inner >= 0.5) cls = CLASS.river;
              }
            }
          } else {
            const sv = clamp(qy - 0.5, 0, H - 1), sy0 = Math.floor(sv), sy1 = Math.min(H - 1, sy0 + 1);
            const ev = sv - sy0;
            const su = clamp(qx - 0.5, 0, W - 1), sx0 = Math.floor(su), sx1 = Math.min(W - 1, sx0 + 1), eu = su - sx0;
            const sd = Math.max(0, ((seaD[sy0 * W + sx0] * (1 - eu) + seaD[sy0 * W + sx1] * eu) * (1 - ev) +
              (seaD[sy1 * W + sx0] * (1 - eu) + seaD[sy1 * W + sx1] * eu) * ev) / 4 - 0.5);
            const dp = depth[so] * k00 + depth[so + 1] * k10 + depth[so + nx] * k01 + depth[so + nx + 1] * k11;
            const sw = swell[so] * k00 + swell[so + 1] * k10 + swell[so + nx] * k01 + swell[so + nx + 1] * k11;
            const t1 = ease(0, look.shallowReach, sd), t2 = ease(look.deepFrom, look.deepTo, sd + dp);
            r = shallow[0] + (open[0] - shallow[0]) * t1;
            g = shallow[1] + (open[1] - shallow[1]) * t1;
            b = shallow[2] + (open[2] - shallow[2]) * t1;
            r += (deep[0] - r) * t2 + sw; g += (deep[1] - g) * t2 + sw; b += (deep[2] - b) * t2 + sw;
            cls = CLASS.sea;
            for (let i = 0; i < shoreAt.length; i++) {
              const off = Math.abs(sd - shoreAt[i]) * s;
              if (off > shoreHalf + 0.6) continue;
              const t = (1 - ease(shoreHalf - 0.5, shoreHalf + 0.6, off)) * shoreCover[i];
              r += (shoreColor[0] - r) * t; g += (shoreColor[1] - g) * t; b += (shoreColor[2] - b) * t;
              if (t > 0.12) cls = CLASS.shore;
            }
          }
          if (grainAmp) {
            const n = (hash(X0 + x, Y0 + y) - 0.5) * grainAmp;
            r += n; g += n; b += n;
          }
          out[o4] = r; out[o4 + 1] = g; out[o4 + 2] = b; out[o4 + 3] = 255;
          if (classes) classes[po] = cls;
        }
      }
      paintMarks(tables, req, out, stride, hasRivers, edgePx);
      return out;
    }

    /* How much of each pixel of a tile a river covers, edge included, 0 to
       255, on land only: the realm layer is cut away there so a river keeps
       its own color under a realm wash. Returns the covered pixel count. */
    function riverCover(tables, req, out) {
      checkRequest(tables, req);
      const look = tables.look, s = req.s, w = req.w, h = req.h, ratio = req.ratio || 1;
      const W = tables.W, H = tables.H, grid = tables.grid;
      const edgePx = look.riverEdgeWidth * ratio / 2;
      if (!rasterRivers(tables, req, edgePx)) return 0;
      const river = riverScratch(), shift = shiftRows(Math.floor(req.x0) - 1, Math.ceil(w / s) + 3), d = [0, 0];
      let count = 0;
      for (let y = 0; y < h; y++) {
        const wy = req.y0 + (y + 0.5) / s;
        shift.load(Math.floor(wy));
        for (let x = 0; x < w; x++) {
          const po = y * w + x, e = river[po];
          let cover = 0;
          if (e < edgePx + 0.5) {
            // on land as the ground paints it: at the shifted point
            const wx = req.x0 + (x + 0.5) / s;
            shift.at(wx, wy, d);
            const cx = clamp(Math.floor(wx + d[0]), 0, W - 1), cy = clamp(Math.floor(wy + d[1]), 0, H - 1);
            if (grid[cy * W + cx] !== 0) cover = Math.round((1 - ease(edgePx - 0.5, edgePx + 0.5, e)) * 255);
          }
          out[po] = cover;
          if (cover) count++;
        }
      }
      return count;
    }

    /* The bounding box of every county in world cells, for n counties of a
       W by H grid: empty boxes from boundsOf, filled by boundsRows from grid
       rows from..to. The tile path reads a whole world once, here in the
       worker or in short main-thread slices, before a change of owner asks
       which tiles it touches. */
    function boundsOf(n, W, H) {
      const b = { minX:new Int32Array(n), maxX:new Int32Array(n), minY:new Int32Array(n), maxY:new Int32Array(n) };
      for (let i = 0; i < n; i++) { b.minX[i] = W; b.maxX[i] = -1; b.minY[i] = H; b.maxY[i] = -1; }
      return b;
    }
    function boundsRows(b, grid, W, from, to) {
      const minX = b.minX, maxX = b.maxX, minY = b.minY, maxY = b.maxY;
      for (let y = from; y < to; y++) {
        for (let x = 0, k = y * W; x < W; x++, k++) {
          const v = grid[k];
          if (!v) continue;
          const i = v - 1;
          if (x < minX[i]) minX[i] = x;
          if (x > maxX[i]) maxX[i] = x;
          if (y < minY[i]) minY[i] = y;
          if (y > maxY[i]) maxY[i] = y;
        }
      }
    }

    /* drop the scratch space until the next paint */
    function release() { scratch = null; riverSpace = null; }

    return {
      CLASS:CLASS, KIND:KIND, MAX_TILE:MAX_TILE, SCRATCH_BYTES:SCRATCH_BYTES, RIVER_BYTES:RIVER_BYTES,
      scratchBytes:scratchBytes,
      SHIFT_MAX:SHIFT_WAVE + SHIFT_JITTER,
      shiftAt:shiftAt, shiftRows:shiftRows, shiftBlock:shiftBlock, drawnAt:drawnAt, drawnCell:drawnCell, drawnPoint:drawnPoint,
      catalogFaults:catalogFaults, compile:compile, prepare:prepare,
      paintGround:paintGround, riverCover:riverCover, boundsOf:boundsOf, boundsRows:boundsRows, release:release
    };
  }

  const P = createGroundPainter();
  /* the painter's own text, for a worker started from a Blob */
  P.source = function () { return '(' + createGroundPainter.toString() + ')()'; };

  /* The ground table compiled, or null when it fails its checks (the tile
     path then keeps the plain ground). */
  P.current = function () {
    const table = window.FBDATA && FBDATA.mapGround;
    if (!table || P.catalogFaults(table).length) return null;
    return P.compile(table, FBDATA.mapLook.ink);
  };

  /* Painter inputs from the live world: the grid, every county's ground
     tint (rgb triples, as js/mapview.js mixes them) and relief, the rivers
     of the active geography in world cells, and the farmland tint. */
  P.worldInput = function (world, tints) {
    const n = world.provs.length, t = new Uint8Array(n * 3), relief = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const c = tints[i], terrain = world.provs[i].terrain;
      t[i * 3] = Math.round(c[0]); t[i * 3 + 1] = Math.round(c[1]); t[i * 3 + 2] = Math.round(c[2]);
      relief[i] = Object.prototype.hasOwnProperty.call(P.KIND, terrain) ? P.KIND[terrain] : 0;
    }
    const lines = ((FB.activeGeography && FB.activeGeography.rivers) || []).map(function (rv) {
      const out = [];
      for (let i = 0; i + 1 < rv.length; i += 2) out.push(FB.lonToX(rv[i]), FB.latToY(rv[i + 1]));
      return out;
    });
    const farm = FB.mapLook.current().terrain.farmland;
    const firs = window.FBDATA && FBDATA.mapGround && FBDATA.mapGround.firs;
    return { W:world.W, H:world.H, grid:world.grid, tints:t, relief:relief, rivers:lines,
      firY:firs ? FB.latToY(firs.north) : -1e6,
      fallback:[Math.round(farm[0]), Math.round(farm[1]), Math.round(farm[2])] };
  };

  FB.mapPaint = P;
})();

