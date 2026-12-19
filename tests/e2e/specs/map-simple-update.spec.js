'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/map_tiles.js', 'js/ui_misc.js', 'js/util.js',
  'data/map_look.js', 'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
/* Every case opens its own fresh campaign. */
test.describe.configure({ mode:'parallel' });
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE } = require('../support/game/map-performance');

/* The base and flat images of the map without tiles (js/mapview.js,
   FB.map.buildBase): after a change only the changed counties are painted
   again, and both images must hold the pixels of a whole new paint. */

/* Runs in the page, in one task so no other refresh comes between. A chain of
   changes goes through the live images; afterwards every state is painted
   whole on new canvases and compared with what the chain had shown. */
function updateChain() {
  const M = FB.map, w = FB.world, W = w.W, H = w.H, look = FBDATA.mapLook;
  const bounds = w.provs.map(function () { return { x0:W, y0:H, x1:-1, y1:-1 }; });
  const beside = {};
  for (let y = 0, k = 0; y < H; y++) {
    for (let x = 0; x < W; x++, k++) {
      const v = w.grid[k];
      if (!v) continue;
      const b = bounds[v - 1];
      if (x < b.x0) b.x0 = x;
      if (x > b.x1) b.x1 = x;
      if (y < b.y0) b.y0 = y;
      if (y > b.y1) b.y1 = y;
      const r = x + 1 < W ? w.grid[k + 1] : 0, d = y + 1 < H ? w.grid[k + W] : 0;
      if (r && r !== v) { (beside[v] = beside[v] || {})[r] = 1; (beside[r] = beside[r] || {})[v] = 1; }
      if (d && d !== v) { (beside[v] = beside[v] || {})[d] = 1; (beside[d] = beside[d] || {})[v] = 1; }
    }
  }
  // what the first whole paint noted about the counties
  const noted = !!w._provinceBoundsReady, wrong = w.provs.filter(function (p, i) {
    const a = p._bounds, b = bounds[i];
    return !a || a.minX !== b.x0 || a.minY !== b.y0 || a.maxX !== b.x1 || a.maxY !== b.y1;
  }).length;
  const land = w.provs.filter(function (p, i) { return !p.wasteland && bounds[i].x1 >= 0; });
  const ids = land.map(function (p) { return p.id; });
  const center = w.byId.ravenna;
  const near = land.slice().sort(function (a, b) {
    return Math.hypot(a.cx - center.cx, a.cy - center.cy) - Math.hypot(b.cx - center.cx, b.cy - center.cy);
  }).slice(0, 12).map(function (p) { return p.id; });
  const scattered = [];
  for (let i = 0; i < 12; i++) scattered.push(ids[Math.floor((i + 0.5) * ids.length / 12)]);
  function outermost(key, sign) {
    return land.slice().sort(function (a, b) { return sign * (bounds[a.idx][key] - bounds[b.idx][key]); })[0].id;
  }
  const edges = [outermost('x0', 1), outermost('y0', 1), outermost('x1', -1), outermost('y1', -1)];
  const onRiver = {};
  FB.activeGeography.rivers.forEach(function (rv) {
    for (let i = 0; i < rv.length; i += 2) {
      const x = Math.floor(FB.lonToX(rv[i])), y = Math.floor(FB.latToY(rv[i + 1]));
      const v = x >= 0 && y >= 0 && x < W && y < H ? w.grid[y * W + x] : 0;
      if (v && !w.provs[v - 1].wasteland) onRiver[w.provs[v - 1].id] = 1;
    }
  });
  const river = Object.keys(onRiver);
  const pair = [near[0], Object.keys(beside[w.byId[near[0]].idx + 1] || {}).map(function (v) {
    return w.provs[v - 1];
  }).filter(function (p) { return !p.wasteland; }).map(function (p) { return p.id; })[0]].filter(Boolean);

  // a political map of the test's own: six realms in blocks, one holder per county pair
  const colors = { a:'#b03030', b:'#3050b0', c:'#308040', d:'#c0a030', e:'#703090', f:'#308090', g:'#d06020' };
  const opacity = { a:1, b:1, c:1, d:1, e:1, f:1, g:1 };
  const owner = {}, holder = {}, muted = {};
  ids.forEach(function (id, i) { owner[id] = 'abcdef'.charAt(Math.floor(i / 30) % 6); holder[id] = 'h' + (i >> 1); });
  function give(list, realm) { list.forEach(function (id) { owner[id] = realm; holder[id] = 'h-' + realm; }); }
  const first = Object.assign({}, owner), firstHolder = Object.assign({}, holder);
  function back(list) { list.forEach(function (id) { owner[id] = first[id]; holder[id] = firstHolder[id]; }); }
  const strength = look.realm.strength, terrain = center.terrain;
  const otherTerrain = Object.keys(look.terrain).find(function (name) { return look.terrain[name] !== look.terrain[terrain]; });
  const half = ids.filter(function (id, i) { return i % 2 === 0; });

  const steps = [
    ['start', function () {}],
    ['adjacent', function () { give(near, 'g'); }],
    ['adjacent repeated with another realm', function () { give(near, 'b'); }],
    ['adjacent given back', function () { back(near); }],
    ['two neighbours, two realms', function () { give([pair[0]], 'g'); give([pair[1]], 'd'); }],
    ['scattered', function () { give(scattered, 'g'); }],
    ['nothing', function () {}],
    ['world edges', function () { give(edges, 'g'); }],
    ['rivers', function () { give(river.slice(0, 10), 'g'); }],
    ['rivers again', function () { give(river.slice(4, 14), 'a'); }],
    ['holders only', function () { near.forEach(function (id, i) { holder[id] = i % 2 ? 'x' : 'y'; }); }],
    ['muted', function () { scattered.slice(0, 5).forEach(function (id) { muted[id] = true; }); }],
    ['unmuted', function () { scattered.slice(0, 5).forEach(function (id) { delete muted[id]; }); }],
    ['realm color', function () { colors.g = '#20a0d0'; }],
    ['realm opacity', function () { opacity.g = 0.45; }],
    ['terrain', function () { center.terrain = otherTerrain; }],
    ['no owner', function () { owner[near[3]] = null; }],
    ['half the world', function () { give(half, 'c'); }],
    ['one after half', function () { give([near[1]], 'g'); }],
    ['look', function () { look.realm.strength = strength > 0.6 ? 0.5 : 0.8; }],
    ['one after look', function () { give([near[2]], 'g'); }]
  ];

  let mutedOn = false;
  function bind() {
    const own = Object.assign({}, owner), hold = Object.assign({}, holder), dim = Object.assign({}, muted);
    const tone = Object.assign({}, colors), weight = Object.assign({}, opacity);
    mutedOn = Object.keys(dim).length > 0;
    const args = [function (id) { return own[id]; }, function (id) { return tone[id]; }, [],
      function (id) { return hold[id]; }, function (id) { return weight[id]; },
      mutedOn ? function (id) { return !!dim[id]; } : undefined];
    const set = { terrain:center.terrain, strength:look.realm.strength };
    return function () {
      center.terrain = set.terrain; look.realm.strength = set.strength;
      M.setOwnerFns.apply(M, args);
    };
  }
  /* the cells handed to putImageData on an image, as its own work record */
  function watched(ctx, act) {
    let cells = 0;
    ctx.putImageData = function (img, x, y) {
      cells += img.width * img.height;
      return CanvasRenderingContext2D.prototype.putImageData.apply(ctx, arguments);
    };
    const drawn = [];
    ctx.drawImage = function () {
      drawn.push(arguments.length);
      cells += arguments[3] * arguments[4];
      return CanvasRenderingContext2D.prototype.drawImage.apply(ctx, arguments);
    };
    try { act(); } finally { delete ctx.putImageData; delete ctx.drawImage; }
    return cells;
  }
  function read(ctx) { return ctx.getImageData(0, 0, W, H).data; }
  function difference(a, b) {
    let count = 0, at = null, most = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      count++;
      most = Math.max(most, Math.abs(a[i] - b[i]));
      if (!at) at = [(i >> 2) % W, Math.floor((i >> 2) / W)];
    }
    return { values:count, most:most, first:at };
  }

  const live = { base:M.base, baseCtx:M.baseCtx, baseFlat:M.baseFlat, baseFlatCtx:M.baseFlatCtx };
  const rows = [];
  try {
    steps.forEach(function (step) {
      step[1]();
      const use = bind();
      use();
      M.dirty = false;
      const cells = watched(M.baseCtx, function () { M.buildBase(); });
      rows.push({ name:step[0], use:use, cells:cells, dirty:M.dirty, base:read(M.baseCtx), flat:read(M.baseFlatCtx) });
    });
    const results = rows.map(function (row, i) {
      const base = document.createElement('canvas'), flat = document.createElement('canvas');
      base.width = flat.width = W; base.height = flat.height = H;
      M.base = base; M.baseCtx = base.getContext('2d');
      M.baseFlat = flat; M.baseFlatCtx = flat.getContext('2d');
      row.use();
      const whole = watched(M.baseCtx, function () { M.buildBase(); });
      const wholeBase = read(M.baseCtx), out = { name:row.name, share:row.cells / (W * H), whole:whole / (W * H),
        dirty:row.dirty, base:difference(row.base, wholeBase), flat:difference(row.flat, read(M.baseFlatCtx)),
        changed:i ? difference(row.base, rows[i - 1].base).values > 0 : true };
      base.width = 0; flat.width = 0;
      return out;
    });
    return { noted:noted, wrong:wrong, rivers:river.length, pair:pair.length, results:results };
  } finally {
    center.terrain = terrain; look.realm.strength = strength;
    Object.assign(M, live);
    FB.ui.mapDirty();
  }
}

test('a change paints only its counties and gives the pixels of a whole paint', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  const chain = await page.evaluate(updateChain);
  expect(chain.noted, 'the whole paint noted every county box').toBe(true);
  expect(chain.wrong, 'county boxes that differ from the grid').toBe(0);
  expect(chain.rivers).toBeGreaterThan(10);
  expect(chain.pair).toBe(2);
  const small = { 'adjacent':1, 'adjacent repeated with another realm':1, 'adjacent given back':1,
    'two neighbours, two realms':1, 'scattered':1, 'world edges':1, 'rivers':1, 'rivers again':1, 'holders only':1,
    'muted':1, 'unmuted':1, 'terrain':1, 'no owner':1, 'one after half':1, 'one after look':1 };
  chain.results.forEach(function (row) {
    expect(row.base, row.name + ': base pixels').toEqual({ values:0, most:0, first:null });
    expect(row.flat, row.name + ': flat pixels').toEqual({ values:0, most:0, first:null });
    expect(row.whole, row.name + ': a new canvas is painted whole').toBe(1);
    expect(row.dirty, row.name + ': asks for a frame').toBe(true);
    if (row.name === 'nothing') {
      expect(row.share, 'nothing changed, nothing painted').toBe(0);
      expect(row.changed).toBe(false);
    } else {
      expect(row.changed, row.name + ': the image changed').toBe(true);
      expect(row.share, row.name + ': painted something').toBeGreaterThan(0);
    }
    if (small[row.name]) expect(row.share, row.name + ': share of the world painted').toBeLessThan(0.5);
    if (row.name === 'start' || row.name === 'look') expect(row.share, row.name + ': painted whole').toBe(1);
  });
});

test('the next frame shows a conquest, a fast-forward is one update, and a new world, the tile switch and a lost image paint whole',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
    const result = await page.evaluate(async function () {
      const M = FB.map, UI = FB.ui, s = FB.state, w = FB.world, W = w.W, H = w.H;
      function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
      FB.game.setPaused(true);
      M.fitView(); M.request();
      await frame(); await frame();
      const c = w.byId.ravenna, from = s.owner.ravenna;
      const near = w.provs.filter(function (p) {
        return !p.wasteland && s.owner[p.id] === from && w.grid[Math.round(p.cy) * W + Math.round(p.cx)] === p.idx + 1;
      }).sort(function (a, b) {
        return Math.hypot(a.cx - c.cx, a.cy - c.cy) - Math.hypot(b.cx - c.cx, b.cy - c.cy);
      }).slice(0, 6).map(function (p) { return p.id; });
      const other = Object.keys(s.realms).sort().find(function (id) {
        return id !== from && id !== 'player' && s.realms[id].alive && s.realms[id].color !== s.realms[from].color;
      });
      function give(ids, realm) { ids.forEach(function (id) { s.owner[id] = realm; if (s.holder) s.holder[id] = realm; }); }
      const build = M.buildBase, paints = [];
      let cells = 0;
      M.buildBase = function () {
        cells = 0;
        const ctx = M.baseCtx;
        ctx.putImageData = function (img) {
          cells += img.width * img.height;
          return CanvasRenderingContext2D.prototype.putImageData.apply(ctx, arguments);
        };
        try { build.apply(this, arguments); } finally { delete ctx.putImageData; }
        paints.push(cells / (W * H));
      };
      /* the counties whose center shows the color their owner has now; a
         river may cover a center, so the caller asks for most of them */
      function shown() {
        const look = FB.mapLook.current(true), L = M.countyLayers(M.ownerHolderKeys()[0], look);
        return near.filter(function (id) {
          const p = w.byId[id], want = FB.mix(L.realms[p.idx], L.tints[p.idx], 1 - L.weights[p.idx]);
          const got = M.baseFlatCtx.getImageData(Math.round(p.cx), Math.round(p.cy), 1, 1).data;
          return [0, 1, 2].every(function (k) { return Math.abs(got[k] - want[k]) <= 1; });
        }).length;
      }
      const out = { near:near.length, other:!!other };
      try {
        UI.mapDirty(); await frame(); await frame();
        paints.length = 0;
        give(near, other); UI.mapDirty(); await frame(); await frame();
        out.conquest = { paints:paints.splice(0), shown:shown() };

        FB.game.fastForwarding = true;
        give(near.slice(0, 3), from); UI.mapDirty(); await frame();
        give(near.slice(3), from); UI.mapDirty(); await frame(); await frame();
        out.during = paints.length;
        FB.game.fastForwarding = false;
        UI.fastForwardFinished(); await frame(); await frame();
        out.after = { paints:paints.splice(0), shown:shown() };

        M.base.dispatchEvent(new Event('contextrestored'));
        UI.mapDirty(); await frame(); await frame();
        out.restored = paints.splice(0);

        M.useWorld();
        UI.mapDirty(); await frame(); await frame();
        out.world = { paints:paints.splice(0), shown:shown() };

        FB.mapTiles.setEnabled(true);
        give(near, other); UI.mapDirty(); await frame(); await frame();
        paints.length = 0;
        FB.mapTiles.setEnabled(false);
        await frame(); await frame();
        out.tilesOff = { paints:paints.splice(0), shown:shown() };
        give(near, from); UI.mapDirty(); await frame(); await frame();
        out.last = { paints:paints.splice(0), shown:shown() };
      } finally {
        FB.game.fastForwarding = false;
        M.buildBase = build;
      }
      return out;
    });
    expect(result.near).toBe(6);
    expect(result.other).toBe(true);
    function one(paints, name) { expect(paints.length, name + ': one rebuild').toBe(1); return paints[0]; }
    expect(one(result.conquest.paints, 'conquest')).toBeLessThan(0.5);
    expect(result.conquest.shown, 'counties showing the new color').toBeGreaterThan(3);
    expect(result.during, 'no rebuild during the fast-forward').toBe(0);
    expect(one(result.after.paints, 'after the fast-forward')).toBeLessThan(0.5);
    expect(result.after.shown).toBeGreaterThan(3);
    expect(one(result.restored, 'a restored image')).toBe(1);
    expect(one(result.world.paints, 'a new world')).toBe(1);
    expect(result.world.shown).toBeGreaterThan(3);
    expect(one(result.tilesOff.paints, 'tiles switched off')).toBe(1);
    expect(result.tilesOff.shown).toBeGreaterThan(3);
    expect(one(result.last.paints, 'a change after the switch')).toBeLessThan(0.5);
    expect(result.last.shown).toBeGreaterThan(3);
  });
