'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/map_labels.js', 'js/mapview.js', 'js/armies.js', 'js/place_names.js', 'js/i18n.js',
  'js/ui_misc.js', 'data/bookmark_476.js', 'data/bookmarks.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');

/* Map name labels: realm names by zoom band, then capitals, then counties by
   size. No two drawn names overlap, none covers the home flag, a host's
   marker or a settlement label, a long translated name fits or is dropped,
   and realm name positions are searched once per band and reused on later
   frames until ownership or place names change. */

const START_476 = { bookmark:'476', code:'MAPLABELS-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian' };
const START_1066 = { bookmark:'1066', scenario:'farmer', code:'MAPLABELS-1066-farmer-london-m-Labels' };
// Far fits the whole world; 4 is the raster band with county names; 14 is the settlement band.
const ZOOMS = [null, 4, 14];

/* Runs in the page: draw the map at one zoom and report every drawn name and
   any overlap between two names or between a name and something it must keep
   clear of. */
function inspectLabels(input) {
  const M = FB.map, labels = FB.mapLabels, s = FB.state;
  FB.game.setPaused(true);
  if (input.zoom === null) M.fitView();
  else M.centerOn(input.center, input.zoom, true);
  M.render();
  labels.flush();
  M.render();
  const drawn = labels.drawn, dpr = M.dpr, z = M.zoom;
  function hit(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  const overlaps = [];
  for (let i = 0; i < drawn.length; i++) {
    for (let j = i + 1; j < drawn.length; j++) {
      const clash = drawn[i].boxes.some(function (a) {
        return drawn[j].boxes.some(function (b) { return hit(a, b); });
      });
      if (clash) overlaps.push(drawn[i].text + ' / ' + drawn[j].text);
    }
  }
  const keepClear = [];
  if (M.playerProv && FB.world.byId[M.playerProv]) {
    const pr = FB.world.byId[M.playerProv];
    const x = (pr.cx - M.viewX) * z, y = (pr.cy - M.viewY) * z + 14 * dpr;
    keepClear.push({ what:'home flag', box:[x - 9 * dpr, y - 13 * dpr, x + 9 * dpr, y + 4 * dpr] });
  }
  const u = Math.max(15, 14 + Math.min(8, z * 1.25)) * dpr;
  (s.armies || []).forEach(function (army) {
    const pos = FB.armyWorldPos(s, army);
    const x = (pos[0] - M.viewX) * z, y = (pos[1] - M.viewY) * z;
    keepClear.push({ what:'host ' + army.id, box:[x - 0.78 * u, y - 1.1 * u, x + 1.08 * u, y + 0.66 * u] });
  });
  for (let i = 0; i < M._rectCount; i++) {
    keepClear.push({ what:'settlement', box:M._labelRects[i] });
  }
  const covered = [];
  drawn.forEach(function (label) {
    keepClear.forEach(function (item) {
      if (label.boxes.some(function (b) { return hit(b, item.box); })) covered.push(label.text + ' / ' + item.what);
    });
  });
  const kinds = {};
  Object.keys(labels.KIND).forEach(function (name) {
    kinds[name] = drawn.filter(function (label) { return label.kind === labels.KIND[name]; }).length;
  });
  return { zoom:z, band:labels.bandOf(z, dpr), count:drawn.length, kinds:kinds, overlaps:overlaps,
    covered:covered, settlementRects:M._rectCount, hosts:(s.armies || []).length,
    flag:!!M.playerProv };
}

async function checkZooms(page, center) {
  const results = [];
  for (const zoom of ZOOMS) {
    results.push(await page.evaluate(inspectLabels, { center:center, zoom:zoom }));
  }
  for (const result of results) {
    const where = 'zoom ' + result.zoom;
    expect(result.overlaps, where).toEqual([]);
    expect(result.covered, where).toEqual([]);
  }
  const [far, middle, close] = results;
  // realm names when zoomed out, county names as the view gets closer
  expect(far.kinds.realm).toBeGreaterThan(0);
  expect(middle.kinds.realm).toBeGreaterThan(0);
  expect(middle.kinds.county + middle.kinds.capital).toBeGreaterThan(0);
  expect(close.kinds.realm).toBe(0);
  expect(close.band).toBeGreaterThanOrEqual(await page.evaluate(function () { return FB.mapLabels.realmBands; }));
  return results;
}

test('476 map names never overlap at three zooms and realm positions are reused between frames',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, START_476);
    const results = await checkZooms(page, 'ravenna');
    expect(results[0].flag).toBe(true);

    const reuse = await page.evaluate(function () {
      const M = FB.map, labels = FB.mapLabels, stats = labels.stats;
      M.centerOn('ravenna', 4, true);
      M.render(); labels.flush(); M.render();
      const band = labels.bandOf(M.zoom, M.dpr);
      const layout = labels.realmLayout(band);
      const placements = stats.placements, reused = stats.reusedFrames;
      const first = labels.drawn;
      M.render();
      const stationary = stats.reusedFrames === reused + 1 && labels.drawn === first;
      function realmsAt(list) {
        const out = {};
        list.forEach(function (label) { if (label.kind === labels.KIND.realm) out[label.id] = [label.x, label.y]; });
        return out;
      }
      const before = realmsAt(labels.drawn);
      M.viewX += 30 / M.zoom;
      M.viewY += 12 / M.zoom;
      M.render();
      const after = realmsAt(labels.drawn);
      const shared = Object.keys(before).filter(function (id) { return after[id]; });
      const shifted = shared.every(function (id) {
        return Math.abs(after[id][0] - (before[id][0] - 30)) < 0.01 &&
          Math.abs(after[id][1] - (before[id][1] - 12)) < 0.01;
      });
      return { stationary:stationary, shared:shared.length, shifted:shifted,
        searched:stats.placements - placements, sameLayout:labels.realmLayout(band) === layout };
    });
    expect(reuse.stationary).toBe(true);
    expect(reuse.shared).toBeGreaterThan(0);
    expect(reuse.shifted).toBe(true);
    expect(reuse.searched).toBe(0);
    expect(reuse.sameLayout).toBe(true);

    // A place name change, like an ownership change, makes the search run again, after the frame.
    const renamed = await page.evaluate(function () {
      const M = FB.map, labels = FB.mapLabels, stats = labels.stats;
      const band = labels.bandOf(M.zoom, M.dpr);
      const layout = labels.realmLayout(band), placements = stats.placements, deferred = stats.deferred;
      M.relabel();
      M.render();
      const inFrame = stats.placements - placements, waiting = stats.deferred - deferred;
      const ran = labels.flush();
      M.render();
      return { inFrame:inFrame, waiting:waiting, ran:ran, searched:stats.placements - placements,
        replaced:labels.realmLayout(band) !== layout };
    });
    expect(renamed).toEqual({ inFrame:0, waiting:1, ran:true, searched:1, replaced:true });

    const conquest = await page.evaluate(async function () {
      const M = FB.map, labels = FB.mapLabels, s = FB.state;
      const band = labels.bandOf(M.zoom, M.dpr);
      const layout = labels.realmLayout(band), revision = labels.revision;
      const from = s.owner.ravenna;
      const other = Object.keys(s.realms).sort().find(function (id) {
        return id !== from && s.realms[id].alive && FB.world.provs.some(function (p) { return s.owner[p.id] === id; });
      });
      const moved = FB.world.provs.filter(function (p) { return !p.wasteland && s.owner[p.id] === from; })
        .slice(0, 6).map(function (p) { return p.id; });
      const owners = {}, holders = {};
      moved.forEach(function (id) { owners[id] = s.owner[id]; holders[id] = s.holder && s.holder[id]; });
      function frame() { return new Promise(function (resolve) { requestAnimationFrame(resolve); }); }
      try {
        moved.forEach(function (id) { s.owner[id] = other; if (s.holder) s.holder[id] = other; });
        FB.ui.mapDirty();
        await frame(); await frame();
        M.render(); labels.flush(); M.render();
        const now = labels.realmLayout(band);
        return { moved:moved.length, revised:labels.revision > revision, replaced:now !== layout,
          current:now.revision === labels.revision };
      } finally {
        moved.forEach(function (id) { s.owner[id] = owners[id]; if (s.holder) s.holder[id] = holders[id]; });
        FB.ui.mapDirty();
      }
    });
    expect(conquest).toEqual({ moved:6, revised:true, replaced:true, current:true });
  });

test('1066 map names never overlap at three zooms', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, START_1066);
  await checkZooms(page, 'london');
});

test('a long realm or county name in French, German, Italian, Spanish and Brazilian Portuguese fits or is dropped',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, START_476);
    const LONG = {
      fr:'Royaume des Wisigoths d’Aquitaine, de Septimanie et de toute l’Hispanie',
      de:'Königreich der Westgoten in Aquitanien, Septimanien und ganz Hispanien',
      it:'Regno dei Visigoti d’Aquitania, di Settimania e di tutta l’Ispania',
      es:'Reino de los visigodos de Aquitania, Septimania y toda Hispania',
      'pt-BR':'Reino dos visigodos da Aquitânia, da Septimânia e de toda a Hispânia'
    };
    const results = await page.evaluate(function (names) {
      const M = FB.map, labels = FB.mapLabels, s = FB.state, out = [];
      const locale = FB.locale;
      function hit(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
      function overlaps() {
        const drawn = labels.drawn;
        for (let i = 0; i < drawn.length; i++) {
          for (let j = i + 1; j < drawn.length; j++) {
            if (drawn[i].boxes.some(function (a) { return drawn[j].boxes.some(function (b) { return hit(a, b); }); })) return true;
          }
        }
        return false;
      }
      /* A drawn name fits when its cover spans the measured text along its
         angle. */
      function spans(label) {
        M.ctx.font = label.font;
        const width = M.ctx.measureText(label.text).width;
        let x0 = Infinity, x1 = -Infinity;
        label.boxes.forEach(function (b) { x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[2]); });
        return x1 - x0 >= width * Math.abs(Math.cos(label.angle)) - 1;
      }
      function find(kind, id) {
        return labels.drawn.filter(function (label) { return label.kind === kind && label.id === id; })[0] || null;
      }
      M.fitView(); M.render(); labels.flush(); M.render();
      const band = labels.bandOf(M.zoom, M.dpr);
      const largest = labels.realmLayout(band).labels[0];
      const realmId = largest.id, anchor = largest.cands[0];
      /* Views: the whole world, the realm's own land at two closer zooms,
         and the county at zoom 4. */
      const views = {
        far:function () { M.fitView(); },
        realmWide:function () { M.centerOnXY(anchor.x, anchor.y, 2, true); },
        realmMiddle:function () { M.centerOnXY(anchor.x, anchor.y, 4, true); },
        countyMiddle:function () { M.centerOn('ravenna', 4, true); }
      };
      const county = FB.world.byId.ravenna;
      const realmName = s.realms[realmId].name, countyName = county.name;
      try {
        Object.keys(names).forEach(function (code) {
          FB.locale = code;
          s.realms[realmId].name = names[code];
          county.name = names[code];
          M.relabel();
          const row = { code:code };
          Object.keys(views).forEach(function (view) {
            views[view]();
            M.render(); labels.flush(); M.render();
            const realm = find(labels.KIND.realm, realmId);
            const place = find(labels.KIND.county, 'ravenna') || find(labels.KIND.capital, 'ravenna');
            row[view] = {
              overlap:overlaps(),
              realm:realm ? (realm.text === names[code] && spans(realm) ? 'fits' : 'wrong') : 'dropped',
              county:place ? (place.text === names[code] && spans(place) ? 'fits' : 'wrong') : 'dropped'
            };
          });
          out.push(row);
        });
        // A name far longer than its land is dropped rather than stacked or squeezed.
        s.realms[realmId].name = names.de + ' — ' + names.de + ' — ' + names.de;
        M.relabel();
        M.fitView(); M.render(); labels.flush(); M.render();
        out.push({ code:'overlong', dropped:!find(labels.KIND.realm, realmId), overlap:overlaps() });
      } finally {
        FB.locale = locale;
        s.realms[realmId].name = realmName;
        county.name = countyName;
        M.relabel();
        labels.flush();
      }
      return out;
    }, LONG);
    const overlong = results.pop();
    expect(overlong).toEqual({ code:'overlong', dropped:true, overlap:false });
    expect(results.map(function (row) { return row.code; })).toEqual(Object.keys(LONG));
    for (const row of results) {
      for (const zoom of ['far', 'realmWide', 'realmMiddle', 'countyMiddle']) {
        const where = row.code + ' ' + zoom;
        expect(row[zoom].overlap, where).toBe(false);
        expect(['fits', 'dropped'], where + ' realm').toContain(row[zoom].realm);
        expect(['fits', 'dropped'], where + ' county').toContain(row[zoom].county);
      }
    }
    // the long names are not all dropped: on its own land, at least one is placed
    expect(results.map(function (row) {
      return row.code + ' ' + [row.far.realm, row.realmWide.realm, row.realmMiddle.realm].join(',');
    }).some(function (line) { return line.indexOf('fits') >= 0; }), JSON.stringify(results)).toBe(true);
  });
