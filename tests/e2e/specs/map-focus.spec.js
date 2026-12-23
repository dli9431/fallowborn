'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js',
  'js/actions.js',
  'js/mapview.js',
  'js/wars.js',
  'js/map_labels.js',
  'js/map_tiles.js',
  'js/map_paint.js',
  'js/ui_panels.js',
  'js/ui_topbar.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { waitForUiRefresh } = require('../support/game/ui');
const { useSimpleMap } = require('../support/game/map-detail');

// the cases read the shade and base images, which only Simple detail paints
test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await useSimpleMap(page);
  await startDeterministicGame(page);
});

test('map focus preserves member colors and shades only land outside the group',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const home = FB.state.player.provinceId;
      const selected = FB.world.byId[home];
      let outsideIndex = -1;
      for (let i = 0; i < FB.world.provs.length; i++) {
        if (i !== selected.idx && !FB.world.provs[i].wasteland) {
          outsideIndex = i;
          break;
        }
      }
      function firstPixel(provinceIndex) {
        const target = provinceIndex + 1;
        for (let k = 0; k < FB.world.grid.length; k++) {
          if (FB.world.grid[k] === target) {
            return { x:k % FB.world.W, y:Math.floor(k / FB.world.W) };
          }
        }
        return null;
      }
      FB.map.select(home, function (pid) {
        return pid === home ? 'test-focus' : null;
      });
      // the frame that draws a selection builds its shade and outlines
      FB.map.fitView();
      FB.map.render();
      const insidePoint = firstPixel(selected.idx);
      const outsidePoint = firstPixel(outsideIndex);
      const inside = Array.prototype.slice.call(FB.map.hiliteCtx.getImageData(
        insidePoint.x, insidePoint.y, 1, 1).data);
      const outside = Array.prototype.slice.call(FB.map.hiliteCtx.getImageData(
        outsidePoint.x, outsidePoint.y, 1, 1).data);
      return {
        color:FB.map.focusColor(),
        groupActive:FB.map.focusGroupActive,
        selectedMember:FB.map.focusMembers[selected.idx],
        outsideMember:FB.map.focusMembers[outsideIndex],
        groupOutline:!!FB.map.groupOutline,
        selectedOutline:!!FB.map.selectedOutline,
        insideAlpha:inside[3],
        outsideChannels:outside.slice(0, 3),
        outsideAlpha:outside[3]
      };
    });

    expect(result).toMatchObject({
      color:'#e8dec4',
      groupActive:true,
      selectedMember:true,
      outsideMember:false,
      groupOutline:true,
      selectedOutline:true,
      insideAlpha:0,
      outsideAlpha:56
    });
    expect(result.outsideChannels).toHaveLength(3);
    expect(result.outsideChannels[0]).toBeLessThan(result.outsideChannels[1]);
    expect(result.outsideChannels[1]).toBeLessThan(result.outsideChannels[2]);
  });

test('the home county takes its double border when selected and after Center on home, until another choice',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const M = FB.map, T = FB.mapTiles, w = FB.world, home = M.playerProv, out = {};
      const other = w.provs.filter(function (p) { return !p.wasteland && p.id !== home; })[0].id;
      const flag = FBDATA.mapLook.home;
      FB.game.setPaused(true);
      // the flag-colored lines one frame strokes along the home county's edges, widest first
      function lines() {
        const paths = [FB.provinceShape(home), FB.provinceOutline(home)], seen = [], ctx = M.ctx;
        ctx.stroke = function (path) {
          const color = String(ctx.strokeStyle);
          if (path && (color === flag.cloth || color === flag.pole)) {
            seen.push([color === flag.cloth ? 'cloth' : 'pole', ctx.lineWidth, paths.indexOf(path) >= 0]);
          }
          return CanvasRenderingContext2D.prototype.stroke.apply(ctx, arguments);
        };
        try { M.render(); } finally { delete ctx.stroke; }
        return { kinds:seen.map(function (row) { return row[0]; }), onHome:seen.every(function (row) { return row[2]; }),
          narrowing:seen.every(function (row, i) { return !i || row[1] < seen[i - 1][1]; }) };
      }
      M.select(null);
      M.centerOn(home, 12, true);
      out.none = lines().kinds;
      M.select(other);
      out.other = lines().kinds;
      M.select(home);
      out.selected = lines();
      M.select(other);
      document.getElementById('btn-home').click();
      out.button = lines();
      out.kept = M.selected === other;
      M.select(other); // a refresh selects the same county again
      out.refreshed = M.homeBorderShown();
      M.select(null);
      out.changed = M.homeBorderShown();
      M.centerHome();
      out.unselected = lines().kinds;
      const tiles = T.enabled;
      T.setEnabled(true);
      try { out.tiled = lines(); } finally { T.setEnabled(tiles); }
      M.playerProv = null; // an observer has no home
      out.homeless = M.homeBorderShown();
      M.playerProv = home;
      return out;
    });
    const border = { kinds:['pole', 'cloth', 'pole'], onHome:true, narrowing:true };
    expect(result).toEqual({ none:[], other:[], selected:border, button:border, kept:true, refreshed:true,
      changed:false, unselected:border.kinds, tiled:border, homeless:false });

    // a tap on the map ends it
    await page.evaluate(function () { FB.map.centerHome(); });
    expect(await page.evaluate(function () { return FB.map.homeMarked; })).toBe(true);
    const box = await page.locator('#map').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect(await page.evaluate(function () { return FB.map.homeMarked; })).toBe(false);
  });

test('a selected realm shows the land of its enemies in red, a rebel vassal’s too, until the war ends',
  async function ({ page }) {
    const setup = await page.evaluate(function () {
      const s = FB.state, w = FB.world, M = FB.map;
      FB.game.setPaused(true);
      FB.ui.setMapMode('realm');
      function heldBy(rid) {
        return w.provs.filter(function (p) { return !p.wasteland && s.owner[p.id] === rid; });
      }
      // three sovereigns at peace; the first has a vassal with land
      const realms = Object.keys(s.realms).sort().filter(function (rid) {
        const r = s.realms[rid];
        return rid !== 'player' && r.alive && !r.liege && s.owner[r.capital] === rid &&
          !FB.warOpponents(s, rid).length && heldBy(rid).length;
      });
      function vassalOf(rid) {
        return Object.keys(s.realms).sort().filter(function (id) {
          return id !== 'player' && s.realms[id].alive && s.realms[id].liege === rid && !FB.warOpponents(s, id).length &&
            heldBy(rid).some(function (p) { return s.holder[p.id] === id; });
        })[0];
      }
      const own = realms.filter(vassalOf)[0], others = realms.filter(function (rid) { return rid !== own; });
      const enemy = others[0], third = others[1], rebel = vassalOf(own);
      window.e2eWar = { own:own, enemy:enemy, third:third, rebel:rebel, heldBy:heldBy };
      window.e2eWar.look = function () {
        M.fitView();
        M.render();
        const at = {};
        for (let k = 0; k < w.grid.length; k++) if (w.grid[k] && at[w.grid[k]] === undefined) at[w.grid[k]] = k;
        // the alpha over one cell of a county: 0 clear, 56 shaded, 84 red
        function over(p) {
          const k = at[p.idx + 1];
          return M.hiliteCtx.getImageData(k % w.W, Math.floor(k / w.W), 1, 1).data[3];
        }
        const rebels = heldBy(own).filter(function (p) { return FB.liegeChain(s, s.holder[p.id]).indexOf(rebel) >= 0; });
        const loyal = heldBy(own).filter(function (p) { return rebels.indexOf(p) < 0; });
        function all(list) {
          return list.map(over).filter(function (a, i, rows) { return rows.indexOf(a) === i; });
        }
        return { loyal:all(loyal), rebels:all(rebels), enemy:all(heldBy(enemy)), third:all(heldBy(third)),
          outline:!!M.enemyOutline, enemyNames:M.inFocus(heldBy(enemy)[0].idx), otherNames:M.inFocus(heldBy(third)[0].idx) };
      };
      // a loyal county, so that the selection is the sovereign's
      const pid = s.realms[own].capital;
      FB.ui.selectProvince(pid);
      return { found:!!(own && enemy && third && rebel), peace:window.e2eWar.look() };
    });
    expect(setup.found).toBe(true);
    expect(setup.peace).toEqual({ loyal:[0], rebels:[0], enemy:[56], third:[56], outline:false,
      enemyNames:false, otherNames:false });

    // the wars begin while the county stays selected
    await page.evaluate(function () {
      const s = FB.state, t = window.e2eWar;
      t.wars = [[t.own, t.enemy], [t.rebel, t.own]].map(function (sides) {
        return FB.registerOrdinaryWar(s, sides[0], { enemy:sides[1], target:s.realms[sides[1]].capital, legacy:false }).id;
      });
      FB.ui.refresh();
    });
    await waitForUiRefresh(page);
    expect(await page.evaluate(function () { return window.e2eWar.look(); })).toEqual({ loyal:[0], rebels:[84],
      enemy:[84], third:[56], outline:true, enemyNames:true, otherNames:false });
    await expect(page.locator('#tab-prov .land-current-war')).toBeVisible();

    // map tiles draw the same along the drawn edges, and a view without realms shows no enemy
    expect(await page.evaluate(function () {
      const M = FB.map, T = FB.mapTiles, tiles = T.enabled;
      T.setEnabled(true);
      try {
        M.centerOn(M.selected, 8, true);
        M.render();
        const drawn = !!(M.drawnSelection && M.drawnSelection.enemy);
        FB.ui.setMapMode('duchy');
        const duchy = M.enemyMembers;
        FB.ui.setMapMode('realm');
        return { drawn:drawn, duchy:duchy, realm:!!M.enemyMembers };
      } finally { T.setEnabled(tiles); }
    })).toEqual({ drawn:true, duchy:null, realm:true });

    await page.evaluate(function () {
      const s = FB.state, t = window.e2eWar;
      FB.ui.selectProvince(s.realms[t.own].capital);
      t.wars.forEach(function (id) { FB.settleOrdinaryWar(s, id, 'white_peace'); });
      FB.ui.refresh();
    });
    await waitForUiRefresh(page);
    expect(await page.evaluate(function () { return [FB.map.enemyMembers, FB.map.enemyOutline]; })).toEqual([null, null]);
  });

test('Self rank shows demesne details and Settings changes text and map presentation',
  async function ({ page }) {
    const homeName = await page.evaluate(function () {
      const s = FB.state;
      const home = s.player.provinceId;
      s.player.tier = 5;
      s.player.liege = null;
      s.player.provs = [home];
      FB.foundPlayerRealm(s);
      FB.ui.showTab('char');
      FB.ui.refresh();
      return FB.L(FB.world.byId[home].name);
    });

    // Jumping straight to tier 5 used to open the Duke orientation sheet —
    // the coachmark hints carry that teaching now, so the Self tab is free
    const rank = page.locator('#self-rank-details');
    await expect(rank).toBeVisible();
    await expect(rank).toContainText('Duchess');
    await rank.click();

    await expect(page.getByRole('heading', { name:'Realm & demesne', exact:true }))
      .toBeVisible();
    await expect(page.locator('#gm-body .kv:has(span:text-is("Held directly")) b'))
      .toContainText('1 of');
    await expect(page.locator('#gm-body')).toContainText(homeName);
    await expect(page.locator('#set-realm-highlight-change')).toHaveCount(0);
    await page.locator('#rank-details-close').click();

    await page.locator('#sidetabs .tab[data-tab="actions"]').click();
    await waitForUiRefresh(page);
    await page.locator('#btn-menu').click();
    await page.locator('#m-settings').click();
    await expect(page.getByRole('heading', { name:'Settings', exact:true }))
      .toBeVisible();
    await page.locator('#settings-tab-display').click();
    await expect(page.locator('#set-main-text-color-change')).toBeVisible();
    await expect(page.locator('#set-main-text-color')).toHaveValue('#f2eadb');
    await expect(page.locator('body'))
      .toHaveCSS('color', 'rgb(242, 234, 219)');
    await expect(page.locator('#tab-actions .actionbtn').first())
      .toHaveCSS('color', 'rgb(242, 234, 219)');
    await expect(page.locator('#set-helper-text-color-change')).toBeVisible();
    await expect(page.locator('#set-helper-text-color')).toHaveValue('#c9b991');
    await expect(page.locator('#set-speed-label'))
      .toHaveCSS('color', 'rgb(201, 185, 145)');
    await expect(page.locator(
      '#ongoing-commitments .ongoing-commitments-head p'))
      .toHaveCSS('color', 'rgb(201, 185, 145)');

    await page.locator('#set-main-text-color').evaluate(function (input) {
      input.value = '#fff4df';
      input.dispatchEvent(new Event('input', { bubbles:true }));
    });
    const mainText = await page.evaluate(function () {
      return {
        preference:FB.game.uiPrefs.mainTextColor,
        stored:JSON.parse(localStorage.getItem('fb_ui')).mainTextColor,
        property:document.documentElement.style.getPropertyValue(
          '--main-text-color'),
        bodyColor:getComputedStyle(document.body).color,
        actionColor:getComputedStyle(document.querySelector(
          '#tab-actions .actionbtn')).color
      };
    });
    expect(mainText).toEqual({
      preference:'#fff4df',
      stored:'#fff4df',
      property:'#fff4df',
      bodyColor:'rgb(255, 244, 223)',
      actionColor:'rgb(255, 244, 223)'
    });

    await page.locator('#set-helper-text-color').evaluate(function (input) {
      input.value = '#d7f0ff';
      input.dispatchEvent(new Event('input', { bubbles:true }));
    });
    const helperText = await page.evaluate(function () {
      return {
        preference:FB.game.uiPrefs.helperTextColor,
        stored:JSON.parse(localStorage.getItem('fb_ui')).helperTextColor,
        property:document.documentElement.style.getPropertyValue(
          '--helper-text-color'),
        settingsColor:getComputedStyle(
          document.getElementById('set-speed-label')).color,
        deedsColor:getComputedStyle(document.querySelector(
          '#ongoing-commitments .ongoing-commitments-head p')).color
      };
    });
    expect(helperText).toEqual({
      preference:'#d7f0ff',
      stored:'#d7f0ff',
      property:'#d7f0ff',
      settingsColor:'rgb(215, 240, 255)',
      deedsColor:'rgb(215, 240, 255)'
    });

    await page.locator('#settings-tab-map').click();
    await expect(page.locator('#set-realm-highlight-change')).toBeVisible();
    await expect(page.locator('#gm-body')).toHaveCSS('padding-right', '10px');
    // a checkbox at the left edge keeps clear of where the sheet is clipped
    expect(await page.evaluate(function () {
      const edge = document.getElementById('gm-body').getBoundingClientRect().left;
      return Math.min.apply(null, Array.from(document.querySelectorAll('#gm-body [role="tabpanel"]:not([hidden]) input[type="checkbox"]'), function (box) {
        return box.getBoundingClientRect().left - edge;
      }));
    })).toBeGreaterThanOrEqual(3);
    await page.locator('#set-realm-highlight-change').scrollIntoViewIfNeeded();

    const pickerTarget = await page.evaluate(function () {
      const control = document.getElementById('set-realm-highlight-change');
      const rect = control.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + rect.width / 2, rect.top + rect.height / 2);
      return hit && hit.id;
    });
    expect(pickerTarget).toBe('set-realm-highlight-color');
    await page.locator('#set-realm-highlight-color').focus();
    await expect(page.locator('#set-realm-highlight-color')).toBeFocused();
    await expect(page.locator('#set-realm-highlight-opacity')).toHaveValue('100');
    await expect(page.locator('#set-realm-highlight-opacity-value')).toHaveText('100%');

    await waitForUiRefresh(page);
    const baseBefore = await page.evaluate(function () {
      const provinceIndex = FB.world.byId[FB.state.player.provinceId].idx;
      const target = provinceIndex + 1;
      for (let k = 0; k < FB.world.grid.length; k++) {
        if (FB.world.grid[k] !== target) continue;
        const x = k % FB.world.W;
        const y = Math.floor(k / FB.world.W);
        return {
          x:x,
          y:y,
          rgb:Array.prototype.slice.call(
            FB.map.baseCtx.getImageData(x, y, 1, 1).data, 0, 3)
        };
      }
      return null;
    });
    expect(baseBefore).not.toBeNull();

    await page.locator('#set-realm-highlight-color').evaluate(function (input) {
      input.value = '#4f8fa8';
      input.dispatchEvent(new Event('input', { bubbles:true }));
    });
    await waitForUiRefresh(page);
    const changed = await page.evaluate(function (sample) {
      return {
        preference:FB.game.uiPrefs.realmHighlightColor,
        map:FB.map.focusColor(),
        realmMapColor:FB.map.colorOf('player'),
        stored:JSON.parse(localStorage.getItem('fb_ui')).realmHighlightColor,
        swatch:document.getElementById('set-realm-highlight-swatch').style.backgroundColor,
        baseBefore:sample.rgb,
        baseAfter:Array.prototype.slice.call(
          FB.map.baseCtx.getImageData(sample.x, sample.y, 1, 1).data, 0, 3)
      };
    }, baseBefore);
    expect(changed).toMatchObject({
      preference:'#4f8fa8',
      map:'#4f8fa8',
      realmMapColor:'#4f8fa8',
      stored:'#4f8fa8',
      swatch:'rgb(79, 143, 168)'
    });
    expect(changed.baseAfter[0]).toBeLessThan(changed.baseBefore[0]);
    expect(changed.baseAfter[2] - changed.baseAfter[0])
      .toBeGreaterThan(changed.baseBefore[2] - changed.baseBefore[0]);

    await page.locator('#set-realm-highlight-opacity').evaluate(function (input) {
      input.value = '35';
      input.dispatchEvent(new Event('input', { bubbles:true }));
      input.dispatchEvent(new Event('change', { bubbles:true }));
    });
    await waitForUiRefresh(page);
    const softened = await page.evaluate(function (sample) {
      return {
        preference:FB.game.uiPrefs.realmHighlightOpacity,
        map:FB.map.focusOpacity(),
        realmMapOpacity:FB.map.colorOpacityOf('player'),
        stored:JSON.parse(localStorage.getItem('fb_ui')).realmHighlightOpacity,
        output:document.getElementById('set-realm-highlight-opacity-value').textContent,
        value:document.getElementById('set-realm-highlight-opacity').value,
        base:Array.prototype.slice.call(
          FB.map.baseCtx.getImageData(sample.x, sample.y, 1, 1).data, 0, 3)
      };
    }, baseBefore);
    expect(softened).toMatchObject({
      preference:0.35,
      map:0.35,
      realmMapOpacity:0.35,
      stored:0.35,
      output:'35%',
      value:'35'
    });
    expect(softened.base[0]).toBeGreaterThan(changed.baseAfter[0]);

    await page.locator('#set-realm-highlight-reset').click();
    await expect.poll(function () {
      return page.evaluate(function () {
        return FB.game.uiPrefs.realmHighlightColor;
      });
    }).toBe('#e8dec4');
    await page.locator('#settings-tab-display').click();
    await page.locator('#set-main-text-color-reset').click();
    await expect.poll(function () {
      return page.evaluate(function () {
        return FB.game.uiPrefs.mainTextColor;
      });
    }).toBe('#f2eadb');
    await page.locator('#set-helper-text-color-reset').click();
    await expect.poll(function () {
      return page.evaluate(function () {
        return FB.game.uiPrefs.helperTextColor;
      });
    }).toBe('#c9b991');
  });
