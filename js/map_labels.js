/* Fallowborn — map name labels: realm names, capitals and county names,
   placed in priority order so that no two drawn names overlap */
window.FB = window.FB || {};

(function () {
  'use strict';

  /* Label kinds, in drawing priority. De jure title names take the realm
     slot while a de jure filter is active. */
  const KIND = { realm:0, title:1, capital:2, county:3 };

  /* Realm names belong to zoom bands: a band spans a factor of BAND_STEP in
     CSS zoom (map zoom divided by the pixel ratio), starting at BAND_BASE.
     Realm name positions are searched once per band, ownership revision,
     locale and pixel ratio, then reused on every frame of that band. Past
     REALM_BANDS the view is close enough that only place names remain. */
  const BAND_BASE = 0.3, BAND_STEP = 1.5, REALM_BANDS = 8;
  /* Realm name size in CSS pixels at the middle of its band. A realm whose
     name cannot be set at least REALM_MIN_PX inside its own land in that band
     is not named there. */
  const REALM_MIN_PX = 10, REALM_MAX_PX = 28;
  /* A realm name may tilt along its land's long axis up to this angle. */
  const REALM_MAX_TILT = 0.6;
  /* Share of a realm name's sample points that must fall on its own land;
     the rest may cross water, wasteland or a neighbor's corner. */
  const FIT_SHARE = 0.85;
  /* Place names appear from this map zoom; ordinary counties also need
     COUNTY_MIN_AREA screen pixels (scaled by the pixel ratio) of land. */
  const COUNTY_MIN_ZOOM = 1.1 * 0.75, COUNTY_MIN_AREA = 1200;
  /* Screen occupancy bins, in CSS pixels. */
  const BIN_PX = 48;

  const L = {
    KIND: KIND,
    /* The labels drawn on the last frame: kind, id, text, screen anchor,
       angle, font size and the screen rectangles each one occupies. */
    drawn: [],
    revision: 0,
    stats: { placements:0, placementMs:0, frames:0, reusedFrames:0, deferred:0 }
  };
  FB.mapLabels = L;

  let realmData = null;
  let bandLayouts = {};
  let refreshTimer = null;
  let countyOrder = null;
  let capitalOrder = null;
  let lastFrame = null;
  let widths = Object.create(null), widthCount = 0;

  function now() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  /* Ownership, place names or the world changed: every cached realm name
     position becomes stale. A band already placed keeps drawing until its
     replacement is ready, so a conquest frame never pays for the search. */
  L.invalidate = function () {
    L.revision++;
    lastFrame = null;
  };

  L.bandOf = function (z, dpr) {
    const q = z / (dpr || 1);
    if (q < BAND_BASE) return 0;
    return Math.floor(Math.log(q / BAND_BASE) / Math.log(BAND_STEP));
  };
  L.realmBands = REALM_BANDS;

  /* The width of a name in a font, measured once and kept: names and fonts
     are few, and a measure costs a text layout. Keyed by the font string and
     the text itself, so a new locale, a renamed place or a new pixel ratio
     (another font size) measures again. Bounded: the table starts over past
     20,000 entries. The settlement layer of js/mapview.js shares it. */
  function textWidth(ctx, font, text) {
    const table = widths[font] || (widths[font] = Object.create(null));
    let width = table[text];
    if (width === undefined) {
      if (widthCount > 20000) {
        widths = Object.create(null);
        widthCount = 0;
        return textWidth(ctx, font, text);
      }
      if (ctx.font !== font) ctx.font = font;
      width = ctx.measureText(text).width;
      table[text] = width;
      widthCount++;
    }
    return width;
  }

  L.textWidth = textWidth;

  function realmFont(px) { return Math.round(px) + 'px Georgia'; }
  /* Bold: at these sizes the thin strokes of the regular letters never reach
     the full ink color. */
  function countyFont(fs, wasteland) { return (wasteland ? 'italic ' : 'bold ') + fs + 'px Georgia'; }
  function capitalFont(fs) { return 'bold ' + fs + 'px Georgia'; }

  let dataRealms = null;
  function realmRecord(id) {
    const s = FB.state;
    const live = s && s.realms && s.realms[id];
    if (live) return live;
    if (!dataRealms || dataRealms.source !== FBDATA.realms) {
      dataRealms = { source:FBDATA.realms, byId:Object.create(null) };
      (Array.isArray(FBDATA.realms) ? FBDATA.realms : []).forEach(function (realm) {
        if (realm && realm.id) dataRealms.byId[realm.id] = realm;
      });
    }
    return dataRealms.byId[id] || null;
  }
  function realmRawName(id) {
    const realm = realmRecord(id);
    return realm && typeof realm.name === 'string' ? realm.name : '';
  }

  /* One pass over the counties: each realm's land, its area-weighted center
     and spread, and its member counties ordered by distance from that
     center. ownerIdx maps a world grid value to its realm's group number. */
  function realmGroups() {
    const w = FB.world, M = FB.map;
    if (realmData && realmData.world === w && realmData.revision === L.revision &&
        realmData.locale === FB.locale) return realmData;
    const provs = w.provs, groups = [], byId = Object.create(null);
    const ownerIdx = new Int32Array(provs.length + 2);
    for (let i = 0; i < provs.length; i++) {
      const pr = provs[i];
      if (pr.wasteland) continue;
      const own = M.ownerOf ? M.ownerOf(pr.id) : pr.realm0;
      if (!own) continue;
      let g = byId[own];
      if (!g) {
        g = byId[own] = { id:own, area:0, x:0, y:0, xx:0, yy:0, xy:0, self:0, members:[] };
        groups.push(g);
      }
      const a = Math.max(1, pr.area);
      g.area += a; g.x += pr.cx * a; g.y += pr.cy * a;
      g.xx += pr.cx * pr.cx * a; g.yy += pr.cy * pr.cy * a; g.xy += pr.cx * pr.cy * a;
      // a county's own extent, as a square of its area
      g.self += a * a / 12;
      g.members.push(pr);
    }
    groups.sort(function (a, b) { return b.area - a.area || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      g.index = i + 1;
      for (let k = 0; k < g.members.length; k++) ownerIdx[g.members[k].idx + 1] = g.index;
      const mx = g.x / g.area, my = g.y / g.area;
      g.mx = mx; g.my = my;
      g.cxx = g.xx / g.area - mx * mx + g.self / g.area;
      g.cyy = g.yy / g.area - my * my + g.self / g.area;
      g.cxy = g.xy / g.area - mx * my;
      g.members.sort(function (a, b) {
        const da = (a.cx - mx) * (a.cx - mx) + (a.cy - my) * (a.cy - my);
        const db = (b.cx - mx) * (b.cx - mx) + (b.cy - my) * (b.cy - my);
        return da - db || a.idx - b.idx;
      });
      g.raw = realmRawName(g.id);
      g.text = g.raw ? FB.L(g.raw) : '';
    }
    realmData = { world:w, revision:L.revision, locale:FB.locale, groups:groups, byId:byId,
      ownerIdx:ownerIdx };
    return realmData;
  }

  /* World-space bins for realm names placed in one band. */
  function worldBins(size) {
    const bins = Object.create(null);
    function each(boxes, ax, ay, visit) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        const x0 = Math.floor((ax + b[0]) / size), x1 = Math.floor((ax + b[2]) / size);
        const y0 = Math.floor((ay + b[1]) / size), y1 = Math.floor((ay + b[3]) / size);
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) if (visit(x + ':' + y, b) === true) return true;
        }
      }
      return false;
    }
    return {
      hit:function (boxes, ax, ay) {
        return each(boxes, ax, ay, function (key, b) {
          const bin = bins[key];
          if (!bin) return false;
          const x0 = ax + b[0], y0 = ay + b[1], x1 = ax + b[2], y1 = ay + b[3];
          for (let i = 0; i < bin.length; i++) {
            const r = bin[i];
            if (!(x1 <= r[0] || x0 >= r[2] || y1 <= r[1] || y0 >= r[3])) return true;
          }
          return false;
        });
      },
      add:function (boxes, ax, ay) {
        each(boxes, ax, ay, function (key, b) {
          (bins[key] || (bins[key] = [])).push([ax + b[0], ay + b[1], ax + b[2], ay + b[3]]);
        });
      }
    };
  }

  /* Rectangles covering a name set along an angle, as offsets from its
     center, in the units of width and size. A tilted name is cut into short
     segments so its cover follows the slant instead of one large box. */
  function slantBoxes(width, size, cos, sin, pad) {
    const parts = Math.max(1, Math.ceil(width / (size * 1.5)));
    const hu = width / (2 * parts) + pad, hv = size * 0.55 + pad;
    const ac = Math.abs(cos), as = Math.abs(sin);
    const hx = ac * hu + as * hv, hy = as * hu + ac * hv;
    const boxes = [];
    for (let i = 0; i < parts; i++) {
      const u = -width / 2 + (i + 0.5) * width / parts;
      const cx = u * cos, cy = u * sin;
      boxes.push([cx - hx, cy - hy, cx + hx, cy + hy]);
    }
    return boxes;
  }

  /* The realm name position search for one band. Realms go largest first;
     each tries its land's center and its most central counties, along the
     long axis, then gentler tilts, then a smaller size. Up to two positions
     that fit are kept: the first is preferred, the second lets a host's
     marker push the name aside on a frame. */
  function placeRealms(band) {
    const t0 = now();
    const M = FB.map, w = FB.world, ctx = M.ctx, dpr = M.dpr;
    const data = realmGroups();
    const zb = BAND_BASE * Math.pow(BAND_STEP, band + 0.5) * dpr;
    const grid = w.grid, W = w.W, H = w.H, ownerIdx = data.ownerIdx;
    const bins = worldBins(BIN_PX * 2 * dpr / zb);
    const scale = M.labelScale(), minPx = REALM_MIN_PX * dpr * Math.min(1, scale);
    const maxPx = REALM_MAX_PX * dpr, pad = 2 * dpr;
    // larger names fall back to the normal size where their land has no room
    const sizes = scale > 1 ? [scale, (1 + scale) / 2, 1, 0.8] : [scale, scale * 0.8];
    const labels = [];
    function fits(index, ax, ay, cos, sin, halfW, halfH) {
      const steps = Math.max(2, Math.ceil(2 * halfW / Math.max(1, halfH * 1.2)));
      let total = 0, hit = 0;
      for (let i = 0; i <= steps; i++) {
        const u = -halfW + 2 * halfW * i / steps;
        for (let j = -1; j <= 1; j++) {
          const v = j * halfH * 0.7;
          const x = Math.floor(ax + (u * cos - v * sin) / zb);
          const y = Math.floor(ay + (u * sin + v * cos) / zb);
          total++;
          if (x >= 0 && y >= 0 && x < W && y < H && ownerIdx[grid[y * W + x]] === index) hit++;
        }
        // stop early once the share can no longer be reached
        if (total - hit > (1 - FIT_SHARE) * 3 * (steps + 1)) return false;
      }
      return hit >= FIT_SHARE * total;
    }
    for (let gi = 0; gi < data.groups.length; gi++) {
      const g = data.groups[gi];
      if (!g.text) continue;
      // quick reject: the land's whole extent is too small for the name
      const unit = textWidth(ctx, realmFont(100), g.text) / 100;
      if (!(unit > 0)) continue;
      const spread = 3.46 * Math.sqrt(Math.max(0, Math.max(g.cxx, g.cyy) + Math.abs(g.cxy))) * zb;
      if (spread < unit * minPx * 1.05) continue;
      const axis = 0.5 * Math.atan2(2 * g.cxy, g.cxx - g.cyy);
      const tilt = Math.max(-REALM_MAX_TILT, Math.min(REALM_MAX_TILT, axis));
      const angles = Math.abs(tilt) > 0.08 ? [tilt, tilt / 2, 0] : [0];
      const anchors = [[g.mx, g.my]];
      for (let k = 0; k < g.members.length && anchors.length < 5; k++) {
        anchors.push([g.members[k].cx, g.members[k].cy]);
      }
      const found = [];
      for (let ai = 0; ai < angles.length && !found.length; ai++) {
        const angle = angles[ai], cos = Math.cos(angle), sin = Math.sin(angle);
        const along = 3.46 * Math.sqrt(Math.max(0, g.cxx * cos * cos + 2 * g.cxy * cos * sin + g.cyy * sin * sin)) * zb;
        const across = 3.46 * Math.sqrt(Math.max(0, g.cxx * sin * sin - 2 * g.cxy * cos * sin + g.cyy * cos * cos)) * zb;
        const normal = Math.min(maxPx, 0.8 * along / unit, 0.55 * across);
        for (let si = 0; si < sizes.length && !found.length; si++) {
          const size = normal * sizes[si];
          if (size < minPx) break;
          const width = unit * size;
          const boxes = slantBoxes(width, size, cos, sin, pad).map(function (b) {
            return [b[0] / zb, b[1] / zb, b[2] / zb, b[3] / zb];
          });
          for (let k = 0; k < anchors.length && found.length < 2; k++) {
            const ax = anchors[k][0], ay = anchors[k][1];
            if (found.length && Math.abs(found[0].x - ax) + Math.abs(found[0].y - ay) < size / zb) continue;
            if (!fits(g.index, ax, ay, cos, sin, width / 2, size / 2)) continue;
            if (bins.hit(boxes, ax, ay)) continue;
            found.push({ x:ax, y:ay, boxes:boxes, size:size / zb, angle:angle, width:width / zb });
          }
        }
      }
      if (!found.length) continue;
      bins.add(found[0].boxes, found[0].x, found[0].y);
      labels.push({ id:g.id, text:g.text, raw:g.raw, focusIdx:g.members[0].idx, cands:found });
    }
    L.stats.placements++;
    L.stats.placementMs = now() - t0;
    return { band:band, world:w, revision:L.revision, locale:FB.locale, dpr:dpr,
      zoom:zb, labels:labels };
  }

  function layoutCurrent(layout) {
    return layout.world === FB.world && layout.revision === L.revision &&
      layout.locale === FB.locale && layout.dpr === FB.map.dpr;
  }

  function refreshStale() {
    const M = FB.map;
    refreshTimer = null;
    if (!M || !M.canvas || !FB.world) return;
    const band = L.bandOf(M.zoom, M.dpr);
    const kept = {};
    if (band < REALM_BANDS && bandLayouts[band] && !layoutCurrent(bandLayouts[band])) {
      kept[band] = placeRealms(band);
    }
    Object.keys(bandLayouts).forEach(function (key) {
      if (!kept[key] && layoutCurrent(bandLayouts[key])) kept[key] = bandLayouts[key];
    });
    bandLayouts = kept;
  }

  /* Realm name positions for a band. A missing band is placed at once; a
     stale band keeps drawing its previous positions while its search runs
     as a separate task right after the frame. */
  L.realmLayout = function (band) {
    const M = FB.map;
    if (!FB.world || !M || !M.ctx || band >= REALM_BANDS) return null;
    const have = bandLayouts[band];
    if (have && layoutCurrent(have)) return have;
    if (have && have.world === FB.world && have.dpr === M.dpr && have.locale === FB.locale) {
      if (!refreshTimer) {
        L.stats.deferred++;
        refreshTimer = setTimeout(function () {
          // During a skip the frame that ends it finds the band stale again.
          if (FB.game && FB.game.fastForwarding) refreshTimer = null;
          else refreshStale();
          if (FB.map && FB.map.request) FB.map.request();
        }, 0);
      }
      return have;
    }
    bandLayouts[band] = placeRealms(band);
    return bandLayouts[band];
  };

  /* Run a waiting position search now. */
  L.flush = function () {
    if (!refreshTimer) return false;
    clearTimeout(refreshTimer);
    refreshStale();
    return true;
  };

  function countiesBySize() {
    const w = FB.world;
    if (countyOrder && countyOrder.world === w && countyOrder.count === w.provs.length) return countyOrder.list;
    const list = w.provs.slice().sort(function (a, b) { return b.area - a.area || a.idx - b.idx; });
    countyOrder = { world:w, count:w.provs.length, list:list };
    return list;
  }

  /* Sovereign capitals, the largest realm's first. Realm sizes come from the
     last realm survey, which may trail a conquest by one frame. */
  function capitalsByRealm() {
    const M = FB.map, w = FB.world;
    if (capitalOrder && capitalOrder.world === w && capitalOrder.capitals === M.capitals &&
        capitalOrder.data === realmData) return capitalOrder.list;
    const byId = realmData && realmData.world === w ? realmData.byId : {};
    const list = [], realmArea = Object.create(null);
    (M.capitals || []).forEach(function (pid) {
      const pr = w.byId[pid];
      if (!pr || realmArea[pr.id] !== undefined) return;
      const own = M.ownerOf ? M.ownerOf(pid) : pr.realm0;
      list.push(pr);
      realmArea[pr.id] = byId[own] ? byId[own].area : 0;
    });
    list.sort(function (a, b) {
      return realmArea[b.id] - realmArea[a.id] || b.area - a.area || a.idx - b.idx;
    });
    capitalOrder = { world:w, capitals:M.capitals, data:realmData, list:list };
    return list;
  }

  /* Rectangles drawn later in the frame that names keep clear of: the home
     flag, every host's marker and the resource icons. */
  function obstacles(sx, sy, z) {
    const M = FB.map, dpr = M.dpr, out = [], s = FB.state;
    if (M.playerProv && FB.world.byId[M.playerProv]) {
      const pr = FB.world.byId[M.playerProv];
      // where the frame draws the flag: moved with the map's edge shift
      const at = M.markPoint ? M.markPoint(pr.cx, pr.cy) : [pr.cx, pr.cy];
      const x = (at[0] - sx) * z, y = (at[1] - sy) * z;
      out.push(M.homeFlagBox(x, y, dpr));
      // the strip below the county centre stays clear as well, as it always has
      out.push([x - 9 * dpr, y + 1 * dpr, x + 9 * dpr, y + 18 * dpr]);
    }
    if (s && s.armies && s.armies.length && FB.armyWorldPos) {
      const u = Math.max(15, 14 + Math.min(8, z * 1.25)) * dpr;
      for (let i = 0; i < s.armies.length; i++) {
        const pos = FB.armyWorldPos(s, s.armies[i]);
        if (!pos) continue;
        const at = M.markPoint ? M.markPoint(pos[0], pos[1]) : pos;
        const x = (at[0] - sx) * z, y = (at[1] - sy) * z;
        out.push([x - 0.78 * u, y - 1.1 * u, x + 1.08 * u, y + 0.66 * u]);
      }
    }
    // resource icons of this frame, already placed
    return FB.mapOverlays ? out.concat(FB.mapOverlays.iconBoxes()) : out;
  }

  /* Place names as displayed, read once per county until a place name,
     ownership, locale or world change. */
  let placeNames = null;
  function placeName(pr) {
    const w = FB.world;
    if (!placeNames || placeNames.world !== w || placeNames.revision !== L.revision ||
        placeNames.locale !== FB.locale) {
      placeNames = { world:w, revision:L.revision, locale:FB.locale, list:[] };
    }
    let text = placeNames.list[pr.idx];
    if (text === undefined) text = placeNames.list[pr.idx] = FB.L(pr.name);
    return text;
  }

  /* Per-frame screen occupancy: the frame's accepted names and obstacles, in
     a grid of bins reused from frame to frame. A rectangle past the canvas
     edge falls into the nearest edge bin; the overlap test itself is exact. */
  const occupancy = { size:1, cols:1, rows:1, bins:[], touched:[] };
  function occupancyReset(size, width, height) {
    const o = occupancy;
    for (let i = 0; i < o.touched.length; i++) o.bins[o.touched[i]].length = 0;
    o.touched.length = 0;
    o.size = size;
    o.cols = Math.max(1, Math.ceil(width / size));
    o.rows = Math.max(1, Math.ceil(height / size));
  }
  function cell(value, count) {
    const at = Math.floor(value / occupancy.size);
    return at < 0 ? 0 : (at >= count ? count - 1 : at);
  }
  function occupancyBlocked(x0, y0, x1, y1) {
    const o = occupancy;
    const cx1 = cell(x1, o.cols), cy1 = cell(y1, o.rows);
    for (let y = cell(y0, o.rows); y <= cy1; y++) {
      for (let x = cell(x0, o.cols); x <= cx1; x++) {
        const bin = o.bins[y * o.cols + x];
        if (!bin) continue;
        for (let i = 0; i < bin.length; i++) {
          const r = bin[i];
          if (!(x1 <= r[0] || x0 >= r[2] || y1 <= r[1] || y0 >= r[3])) return true;
        }
      }
    }
    return false;
  }
  function occupancyAdd(r) {
    const o = occupancy;
    const cx1 = cell(r[2], o.cols), cy1 = cell(r[3], o.rows);
    for (let y = cell(r[1], o.rows); y <= cy1; y++) {
      for (let x = cell(r[0], o.cols); x <= cx1; x++) {
        const at = y * o.cols + x;
        const bin = o.bins[at] || (o.bins[at] = []);
        if (!bin.length) o.touched.push(at);
        bin.push(r);
      }
    }
  }

  /* The first place of a county's name, around its center at x, y in canvas
     pixels: the rectangle layOut tries before the lines above and below. */
  L.countyBox = function (ctx, pr, x, y, z) {
    const fs = FB.map.countyLabelPx(z), pad = 2 * FB.map.dpr;
    const half = textWidth(ctx, countyFont(fs, false), placeName(pr)) / 2 + pad;
    return [x - half, y - fs - pad, x + half, y + pad];
  };

  /* Whether a rectangle keeps clear of everything the last frame's names were
     fitted around and of the names themselves. */
  L.free = function (x0, y0, x1, y1) {
    const M = FB.map;
    return !occupancyBlocked(x0, y0, x1, y1) &&
      !(M._rectCount && M._settlementLabelBlocked && M._settlementLabelBlocked(x0, y0, x1, y1));
  };

  // reusable rectangles for a realm name being tried on a frame
  const realmScratch = [];

  function layOut(ctx, sx, sy, z, titles, realms, blockers) {
    const M = FB.map, el = M.canvas, dpr = M.dpr;
    const width = el.width, height = el.height;
    const settlements = M._rectCount && M._settlementLabelBlocked ? M._settlementLabelBlocked : null;
    const drawn = [];
    occupancyReset(BIN_PX * dpr, width, height);
    for (let i = 0; i < blockers.length; i++) occupancyAdd(blockers[i]);
    function free(x0, y0, x1, y1) {
      if (occupancyBlocked(x0, y0, x1, y1)) return false;
      return !(settlements && settlements(x0, y0, x1, y1));
    }
    function accept(label) {
      for (let i = 0; i < label.boxes.length; i++) occupancyAdd(label.boxes[i]);
      drawn.push(label);
    }

    if (titles && titles.labels) {
      const fs = M.titleLabelPx(), font = 'bold ' + fs + 'px Georgia', pad = 3 * dpr;
      for (let i = 0; i < titles.labels.length; i++) {
        const t = titles.labels[i];
        const tw = t.w !== undefined ? t.w : textWidth(ctx, font, t.text);
        const x0 = t.x - tw / 2 - pad, y0 = t.y - fs - pad, x1 = t.x + tw / 2 + pad, y1 = t.y + pad;
        if (!free(x0, y0, x1, y1)) continue;
        accept({ kind:KIND.title, id:t.id || '', text:t.text, x:t.x, y:t.y, angle:0, size:fs,
          font:font, boxes:[[x0, y0, x1, y1]] });
      }
    }

    if (realms) {
      const s = FB.state;
      for (let i = 0; i < realms.labels.length; i++) {
        const rec = realms.labels[i];
        const live = s && s.realms && s.realms[rec.id];
        if (live && typeof live.name === 'string' && live.name !== rec.raw && layoutCurrent(realms)) {
          // a renamed realm: search again after this frame
          L.invalidate();
          if (M.request) M.request();
        }
        for (let c = 0; c < rec.cands.length; c++) {
          const cand = rec.cands[c], count = cand.boxes.length;
          const x = (cand.x - sx) * z, y = (cand.y - sy) * z;
          let seen = false, open = true;
          for (let b = 0; b < count; b++) {
            const box = cand.boxes[b];
            const r = realmScratch[b] || (realmScratch[b] = [0, 0, 0, 0]);
            r[0] = x + box[0] * z; r[1] = y + box[1] * z; r[2] = x + box[2] * z; r[3] = y + box[3] * z;
            if (r[2] > 0 && r[3] > 0 && r[0] < width && r[1] < height) seen = true;
          }
          if (!seen) break;
          for (let b = 0; b < count && open; b++) {
            const r = realmScratch[b];
            open = free(r[0], r[1], r[2], r[3]);
          }
          if (!open) continue;
          const boxes = [];
          for (let b = 0; b < count; b++) boxes.push(realmScratch[b].slice());
          const size = Math.max(1, Math.round(cand.size * z));
          accept({ kind:KIND.realm, id:rec.id, text:rec.text, x:x, y:y, angle:cand.angle,
            size:size, font:realmFont(size), boxes:boxes, focusIdx:rec.focusIdx });
          break;
        }
      }
    }

    if (z >= COUNTY_MIN_ZOOM && (!titles || titles.counties)) {
      const fs = M.countyLabelPx(z), starPx = dpr * M.labelScale();
      const pad = 2 * dpr, step = 1.05 * fs;
      const capitals = capitalsByRealm();
      const capFs = fs + Math.round(dpr), capFont = capitalFont(capFs);
      const starRoom = 14 * starPx;
      for (let i = 0; i < capitals.length; i++) {
        const pr = capitals[i];
        const x = (pr.cx - sx) * z, y0 = (pr.cy - sy) * z;
        if (x < -80 * dpr || y0 < -20 * dpr || x > width + 80 * dpr || y0 > height + 20 * dpr) continue;
        const text = placeName(pr);
        const tw = textWidth(ctx, capFont, text);
        const left = x - tw / 2 - starRoom - pad, right = x + tw / 2 + pad;
        // its own center first, then one line above, then one line below
        for (let k = 0; k < 3; k++) {
          const y = y0 + (k === 0 ? 0 : (k === 1 ? -step : step));
          if (!free(left, y - capFs - pad, right, y + pad)) continue;
          accept({ kind:KIND.capital, id:pr.id, idx:pr.idx, text:text, x:x, y:y, angle:0, size:capFs,
            font:capFont, boxes:[[left, y - capFs - pad, right, y + pad]], star:x - tw / 2 - 7 * starPx });
          break;
        }
      }
      const counties = countiesBySize();
      const minArea = COUNTY_MIN_AREA * dpr / (z * z);
      const capitalSet = M.capitalSet || {};
      const plain = countyFont(fs, false), waste = countyFont(fs, true);
      for (let i = 0; i < counties.length; i++) {
        const pr = counties[i];
        // sorted by size: every remaining county is too small as well
        if (pr.area < minArea) break;
        const x = (pr.cx - sx) * z, y0 = (pr.cy - sy) * z;
        if (x < -80 || y0 < -20 || x > width + 80 || y0 > height + 20) continue;
        if (capitalSet[pr.id]) continue;
        const font = pr.wasteland ? waste : plain;
        const text = placeName(pr);
        const tw = textWidth(ctx, font, text);
        const left = x - tw / 2 - pad, right = x + tw / 2 + pad;
        for (let k = 0; k < 3; k++) {
          const y = y0 + (k === 0 ? 0 : (k === 1 ? -step : step));
          if (!free(left, y - fs - pad, right, y + pad)) continue;
          accept({ kind:KIND.county, id:pr.id, idx:pr.idx, text:text, x:x, y:y, angle:0, size:fs,
            font:font, boxes:[[left, y - fs - pad, right, y + pad]], wasteland:!!pr.wasteland });
          break;
        }
      }
    }
    return drawn;
  }

  function paint(ctx, drawn) {
    const M = FB.map, dpr = M.dpr, look = FB.mapLook.current();
    const focusOn = M.focusGroupActive, members = M.focusMembers;
    function focused(idx) { return !focusOn || !!(members && members[idx]); }
    /* Font and colors are set only when they change: parsing them for every
       name would cost more than drawing it. */
    let font = '', fill = '', stroke = '', width = -1;
    function style(f, s, lw) {
      if (f !== fill) { ctx.fillStyle = f; fill = f; }
      if (s && s !== stroke) { ctx.strokeStyle = s; stroke = s; }
      if (lw && lw !== width) { ctx.lineWidth = lw; width = lw; }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // realm names first, in one fill pass each, beneath the place names
    let turned = false;
    for (let i = 0; i < drawn.length; i++) {
      const d = drawn[i];
      if (d.kind !== KIND.realm) continue;
      if (!turned) { ctx.save(); ctx.textBaseline = 'middle'; turned = true; }
      if (d.font !== font) { ctx.font = d.font; font = d.font; }
      const on = focused(d.focusIdx);
      style(on ? look.realmInk : look.realmInkDim, look.realmHalo, Math.max(1, d.size * 0.2));
      if (d.angle) {
        ctx.setTransform(Math.cos(d.angle), Math.sin(d.angle), -Math.sin(d.angle), Math.cos(d.angle), d.x, d.y);
        if (on) ctx.strokeText(d.text, 0, 0);
        ctx.fillText(d.text, 0, 0);
      } else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (on) ctx.strokeText(d.text, d.x, d.y);
        ctx.fillText(d.text, d.x, d.y);
      }
    }
    if (turned) { ctx.restore(); fill = ''; stroke = ''; width = -1; font = ''; }
    for (let i = 0; i < drawn.length; i++) {
      const d = drawn[i];
      if (d.kind === KIND.realm) continue;
      if (d.font !== font) { ctx.font = d.font; font = d.font; }
      // dark names on a light halo, the colors from data/map_look.js
      if (d.kind === KIND.title) {
        style(look.labelInk, look.labelHalo, look.haloWidth * dpr);
        ctx.strokeText(d.text, d.x, d.y);
        ctx.fillText(d.text, d.x, d.y);
        continue;
      }
      const on = focused(d.idx);
      style(d.wasteland
        ? (on ? look.wasteInk : look.wasteInkDim)
        : (on ? look.labelInk : look.labelInkDim),
      on ? look.labelHalo : look.labelHaloDim, look.haloWidth * dpr);
      ctx.strokeText(d.text, d.x, d.y);
      ctx.fillText(d.text, d.x, d.y);
      if (d.kind === KIND.capital) {
        // a sovereign capital's star rides just left of its name
        style(on ? '#ffe28a' : 'rgba(255,226,138,0.55)', on ? 'rgba(20,16,10,0.8)' : 'rgba(20,16,10,0.4)',
          2.5 * dpr);
        ctx.strokeText('★', d.star, d.y);
        ctx.fillText('★', d.star, d.y);
      }
    }
  }

  /* Called by FB.map.render after the settlement layer and before hosts.
     titles is the de jure title layout when a de jure filter is active. A
     frame whose camera, names and obstacles are unchanged draws the previous
     frame's labels again without any fitting. */
  L.draw = function (ctx, sx, sy, z, titles) {
    const M = FB.map;
    if (!FB.world || !M || !M.canvas) return;
    L.stats.frames++;
    const band = L.bandOf(z, M.dpr);
    const realms = titles ? null : L.realmLayout(band);
    const blockers = obstacles(sx, sy, z);
    const key = [sx, sy, z, M.canvas.width, M.canvas.height, M.dpr, L.revision, M._rectCount,
      M.capitals ? M.capitals.length : 0, blockers.length];
    const last = lastFrame;
    let same = !!last && last.titles === titles && last.realms === realms && last.world === FB.world &&
      last.locale === FB.locale;
    for (let i = 0; same && i < key.length; i++) same = last.key[i] === key[i];
    for (let i = 0; same && i < blockers.length; i++) {
      same = last.blockers[i][0] === blockers[i][0] && last.blockers[i][1] === blockers[i][1];
    }
    if (same) {
      L.stats.reusedFrames++;
    } else {
      lastFrame = { key:key, blockers:blockers, titles:titles, realms:realms, world:FB.world,
        locale:FB.locale, drawn:layOut(ctx, sx, sy, z, titles, realms, blockers) };
    }
    L.drawn = lastFrame.drawn;
    paint(ctx, lastFrame.drawn);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'center';
  };
})();
