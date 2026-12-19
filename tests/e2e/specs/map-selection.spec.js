'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/mapview.js', 'js/ui_misc.js', 'js/ui_panels.js', 'js/util.js',
  'data/map_look.js', 'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { startOnSimpleMap: startHistoricalGame } = require('../support/game/map-detail');
const { CAMPAIGN_CODE } = require('../support/game/map-performance');

/* The highlight of the selected county and its group (js/mapview.js,
   FB.map.select). A map refresh selects again: nothing is built when the
   group is the same, and only the counties that joined or left are shaded
   again. Every state must show what a highlight built from nothing shows. */

const CENTER = 'ravenna';

/* Runs in the page, in one task so no other refresh comes between. */
function selectionChain(center) {
  const M = FB.map, w = FB.world, W = w.W, H = w.H;
  const owner = Object.assign({}, FB.state.owner), from = owner[center];
  const byOwner = function (pid) { return owner[pid]; };
  const land = w.provs.filter(function (p) { return !p.wasteland && owner[p.id]; });
  const realm = land.filter(function (p) { return owner[p.id] === from && p.id !== center; });
  const foreign = land.filter(function (p) { return owner[p.id] !== from; });
  const other = owner[foreign[0].id];
  const third = foreign.find(function (p) { return owner[p.id] !== other; });
  const leaving = realm[0].id, joining = third.id;
  const waste = w.provs.find(function (p) { return p.wasteland; });
  FB.game.setPaused(true);

  /* the cells painted on the shade raster while a step is drawn */
  const hc = M.hiliteCtx;
  let cells = 0;
  hc.putImageData = function (img) {
    cells += img.width * img.height;
    return CanvasRenderingContext2D.prototype.putImageData.apply(hc, arguments);
  };
  function view(zoom) {
    M.centerOn(center, zoom, true);
    M.render();
    return M.ctx.getImageData(0, 0, M.canvas.width, M.canvas.height).data;
  }
  function differs(a, b) {
    let count = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++;
    return count;
  }
  /* the shade as the grid asks for it, on a canvas of its own */
  function wantedShade() {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    for (let k = 0, o = 0; k < W * H; k++, o += 4) {
      const v = w.grid[k];
      if (!v || M.focusMembers[v - 1]) continue;
      d[o] = 18; d[o + 1] = 28; d[o + 2] = 38; d[o + 3] = 56;
    }
    ctx.putImageData(img, 0, 0);
    const out = ctx.getImageData(0, 0, W, H).data;
    canvas.width = 0;
    return out;
  }

  const rows = [];
  function step(name, pid, groupOf, color) {
    const before = { members:M.focusMembers, group:M.groupOutline, smooth:M.groupOutlineSmooth, raster:M.focusGroupActive };
    cells = 0;
    M.select(pid, groupOf, color);
    const onSelect = cells;
    const middle = view(4), close = view(14);
    const row = { name:name, onSelect:onSelect, share:cells / (W * H), active:M.focusGroupActive, color:M.focusColor(),
      keptMembers:M.focusMembers === before.members,
      keptOutlines:!!before.group && M.groupOutline === before.group && M.groupOutlineSmooth === before.smooth,
      hasGroup:!!(M.groupOutline && M.groupOutlineSmooth), hasSelected:!!(M.selectedOutline && M.selectedOutlineSmooth),
      members:M.focusMembers.filter(Boolean).length };
    row.shade = row.active ? differs(hc.getImageData(0, 0, W, H).data, wantedShade()) : 0;
    // the same selection built from nothing
    M.hilite.dispatchEvent(new Event('contextlost'));
    M.select(null);
    M.select(pid, groupOf, color);
    row.middle = differs(middle, view(4));
    row.close = differs(close, view(14));
    rows.push(row);
  }
  try {
    M.select(null);
    M.hilite.dispatchEvent(new Event('contextlost'));
    const bare = view(4);
    step('first', center, byOwner);
    const highlighted = differs(bare, view(4));
    step('nothing', center, byOwner);
    step('color', center, byOwner, '#ff3366');
    step('same members, another grouping', center, function (pid) { return owner[pid] === from ? 1 : null; });
    owner[joining] = other;
    step('elsewhere', center, byOwner);
    owner[leaving] = other;
    step('county lost', center, byOwner);
    owner[joining] = from;
    step('county won', center, byOwner);
    owner[leaving] = from;
    step('county back', center, byOwner);
    step('another county of the realm', leaving, byOwner);
    step('another realm', foreign[0].id, byOwner);
    if (waste) step('wasteland', waste.id, function (pid) { return owner[pid] || null; });
    // a county alone, then its realm again: the raster has outlived both
    M.select(center, byOwner);
    view(4);
    M.selectProvince(center);
    view(4);
    const alone = { active:M.focusGroupActive, members:M.focusMembers, outline:!!M.selectedOutline, group:M.groupOutline };
    step('after a county alone', center, byOwner);
    // half of the world changes hands
    land.forEach(function (p, i) { if (i % 2 && p.id !== center) owner[p.id] = owner[p.id] === from ? other : from; });
    step('half the world', center, byOwner);
    // a blank raster is painted whole again
    M.hiliteCtx.clearRect(0, 0, W, H);
    M.hilite.dispatchEvent(new Event('contextlost'));
    cells = 0;
    view(4);
    const lost = { share:cells / (W * H), shade:differs(hc.getImageData(0, 0, W, H).data, wantedShade()) };
    return { realm:realm.length, waste:!!waste, highlighted:highlighted, rows:rows, alone:alone, lost:lost };
  } finally {
    delete hc.putImageData;
    M.select(null);
    M.fitView();
  }
}

test('a kept or partly repainted highlight shows what a new one shows', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  const chain = await page.evaluate(selectionChain, CENTER);
  expect(chain.realm, 'counties in the selected realm').toBeGreaterThan(5);
  expect(chain.highlighted, 'the highlight shows').toBeGreaterThan(1000);
  const row = {};
  chain.rows.forEach(function (r) {
    row[r.name] = r;
    expect(r.onSelect, r.name + ': selecting paints nothing itself').toBe(0);
    expect(r.shade, r.name + ': shade off the grid').toBe(0);
    expect(r.middle, r.name + ': view at ordinary zoom').toBe(0);
    expect(r.close, r.name + ': view at close zoom').toBe(0);
    expect(r.hasSelected, r.name + ': county outlines').toBe(true);
    expect(r.hasGroup, r.name + ': group outlines').toBe(r.name !== 'wasteland');
  });
  expect(row.first.share, 'the first shade is painted whole').toBe(1);
  ['nothing', 'color', 'same members, another grouping', 'elsewhere'].forEach(function (name) {
    expect(row[name].keptMembers, name + ': members kept').toBe(true);
    expect(row[name].keptOutlines, name + ': outlines kept').toBe(true);
    expect(row[name].share, name + ': no shade painted').toBe(0);
  });
  expect(row.color.color).toBe('#ff3366');
  expect(row.nothing.color).not.toBe('#ff3366');
  expect(row['same members, another grouping'].color).not.toBe('#ff3366');
  expect(row['county lost'].members).toBe(row.first.members - 1);
  expect(row['county won'].members).toBe(row.first.members);
  expect(row['county back'].members).toBe(row.first.members + 1);
  ['county lost', 'county won', 'county back'].forEach(function (name) {
    expect(row[name].keptOutlines, name + ': new outlines').toBe(false);
    expect(row[name].share, name + ': shade painted').toBeGreaterThan(0);
    expect(row[name].share, name + ': shade painted in part').toBeLessThan(0.1);
  });
  expect(row['another county of the realm'].share, 'the same realm needs no new shade').toBe(0);
  if (chain.waste) {
    expect(row.wasteland.active).toBe(false);
    expect(row.wasteland.share).toBe(0);
  }
  expect(chain.alone).toEqual({ active:false, members:null, outline:true, group:null });
  expect(row['after a county alone'].share, 'the raster outlives its selection').toBe(0);
  expect(chain.lost, 'a dropped raster').toEqual({ share:1, shade:0 });
});

test('the highlight follows a conquest in the next frame and is kept by other refreshes', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:CAMPAIGN_CODE });
  const result = await page.evaluate(async function (center) {
    const M = FB.map, UI = FB.ui, s = FB.state, w = FB.world;
    function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
    async function refresh() { UI.mapDirty(); await frame(); await frame(); }
    FB.game.setPaused(true);
    const from = s.owner[center];
    M.fitView();
    M.select(center, UI._shared.mapGroupOf);
    await refresh();
    const members = M.focusMembers, outline = M.groupOutline;
    await refresh();
    const kept = M.focusMembers === members && M.groupOutline === outline;
    const lost = w.provs.find(function (p, i) { return members[i] && p.id !== center && s.owner[p.id] === from; });
    const other = Object.keys(s.realms).sort().find(function (id) {
      return id !== from && id !== 'player' && s.realms[id].alive &&
        w.provs.some(function (p, i) { return s.owner[p.id] === id && !members[i]; });
    });
    const holder = s.holder && s.holder[lost.id];
    s.owner[lost.id] = other;
    if (s.holder) s.holder[lost.id] = other;
    await refresh();
    const after = { member:M.focusMembers[lost.idx], selected:M.selected, newOutline:M.groupOutline !== outline && !!M.groupOutline };
    s.owner[lost.id] = from;
    if (s.holder) s.holder[lost.id] = holder;
    await refresh();
    const back = M.focusMembers[lost.idx];
    M.select(null);
    return { kept:kept, after:after, back:back, cleared:M.focusMembers === null && !M.focusGroupActive };
  }, CENTER);
  expect(result).toEqual({ kept:true, after:{ member:false, selected:CENTER, newOutline:true }, back:true, cleared:true });
});
