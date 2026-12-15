'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/armies.js',
  'js/modifiers.js',
  'data/modifiers.js',
  'js/economy.js',
  'js/population.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'js/world.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { waitForUiRefresh } = require('../support/game/ui');

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.state.player.panelIntrosSeen = FB.state.player.panelIntrosSeen || {};
    FB.state.player.panelIntrosSeen.prov = 1;
    FB.ui.selectProvince(FB.state.player.provinceId);
  });
  await waitForUiRefresh(page);
});

test('County card shows selected local support including foreign aggression stacks', async function ({ page }) {
  const ids = await page.evaluate(function () {
    const s = FB.state, home = s.player.provinceId;
    const foreign = FB.world.provs.find(function (pr) {
      return !pr.wasteland && pr.id !== home && s.owner[pr.id] !== 'player';
    }).id;
    FB.setCountySupport(s, home, 73);
    FB.addModifier(s, 'conquered_without_right', foreign, { supportStacks:1, silent:true });
    FB.addModifier(s, 'aggressive_rule', foreign, { supportStacks:1, silent:true });
    FB.ui.selectProvince(foreign);
    return { home:home, foreign:foreign };
  });
  await waitForUiRefresh(page);
  const value = page.locator('[data-county-popular-support]');
  await expect(value).toHaveText('-80');
  await expect(value).toHaveAttribute('data-county-popular-support', ids.foreign);
  await expect(page.locator('.land-section').filter({
    has:page.getByRole('heading', { name:'County', exact:true })
  }).locator('[data-county-popular-support]')).toHaveCount(1);
  await page.setViewportSize({ width:390, height:740 });
  await waitForUiRefresh(page);
  await expect(value).toHaveText('-80');
  const expected = await page.evaluate(function (ids) {
    const s = FB.state;
    FB.ui.selectProvince(ids.home);
    return FB.ui._shared.signedNumber(FB.countyPopularSupport(s, ids.home));
  }, ids);
  await waitForUiRefresh(page);
  await expect(value).toHaveAttribute('data-county-popular-support', ids.home);
  await expect(value).toHaveText(expected);
});

test('Land facts share a left-aligned stack on desktop and compact layouts',
  async function ({ page }) {
    const panel = page.locator('#tab-prov');
    await expect(panel.locator('.land-section')).toHaveCount(4);
    await expect(panel.getByRole('heading', { name:'Realm', exact:true }))
      .toBeVisible();
    await expect(panel.getByRole('heading', { name:'County', exact:true }))
      .toBeVisible();
    await expect(panel.getByRole('heading', { name:'Population', exact:true }))
      .toBeVisible();
    await expect(panel.getByRole('heading', { name:'Development', exact:true }))
      .toBeVisible();

    const shortFact = panel.locator('.land-kv').filter({
      has:page.locator('span', { hasText:'Realm size' })
    });
    const detailFact = panel.locator('.land-kv-detail').filter({
      has:page.locator('span', { hasText:'Settlement growth' })
    });
    await expect(shortFact).toBeVisible();
    await expect(detailFact).toBeVisible();

    const desktop = await panel.evaluate(function (root) {
      const shortRow = Array.prototype.find.call(
        root.querySelectorAll('.land-kv'), function (row) {
          return row.querySelector('span').textContent.trim() === 'Realm size';
        });
      const detailRow = Array.prototype.find.call(
        root.querySelectorAll('.land-kv-detail'), function (row) {
          return row.querySelector('span').textContent.trim() ===
            'Settlement growth';
        });
      return {
        shortColumns:getComputedStyle(shortRow).gridTemplateColumns,
        shortAlignment:getComputedStyle(shortRow.querySelector('b')).textAlign,
        detailColumns:getComputedStyle(detailRow).gridTemplateColumns,
        detailAlignment:getComputedStyle(detailRow.querySelector('b')).textAlign,
        overflow:root.scrollWidth - root.clientWidth
      };
    });
    expect(desktop.shortColumns.trim().split(/\s+/)).toHaveLength(1);
    expect(desktop.shortAlignment).toBe('left');
    expect(desktop.detailColumns.trim().split(/\s+/)).toHaveLength(1);
    expect(desktop.detailAlignment).toBe('left');
    expect(desktop.overflow).toBeLessThanOrEqual(1);

    await page.setViewportSize({ width:390, height:740 });
    await waitForUiRefresh(page);
    const compact = await panel.evaluate(function (root) {
      const row = Array.prototype.find.call(
        root.querySelectorAll('.land-kv'), function (candidate) {
          return candidate.querySelector('span').textContent.trim() ===
            'Realm size';
        });
      return {
        columns:getComputedStyle(row).gridTemplateColumns,
        alignment:getComputedStyle(row.querySelector('b')).textAlign,
        overflow:root.scrollWidth - root.clientWidth
      };
    });
    expect(compact.columns.trim().split(/\s+/)).toHaveLength(1);
    expect(compact.alignment).toBe('left');
    expect(compact.overflow).toBeLessThanOrEqual(1);
  });

test('Land uses the war muster for AI realms and exposes a baron’s own force',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const state = FB.state;
      const player = state.player;
      const pid = player.provinceId;
      const rid = state.owner[pid];
      player.tier = 3;
      player.provs = [];
      state.armyDown = state.armyDown || {};
      state.armyDown[rid] = state.turn;
      delete state.armyDown.player;
      state.armyDownSurvival = state.armyDownSurvival || {};
      delete state.armyDownSurvival[rid];
      FB.ui.selectProvince(pid);
      const panel = document.getElementById('tab-prov');
      function fact(label) {
        const rows = panel.querySelectorAll('.land-kv');
        for (let i = 0; i < rows.length; i++) {
          const key = rows[i].querySelector('span');
          const value = rows[i].querySelector('b');
          if (key && key.textContent.trim() === label) {
            return value ? value.textContent.trim() : '';
          }
        }
        return null;
      }
      const realmHost = fact('Realm host');
      const ownForce = fact('Your available force');
      const grossCountyLevy = fact('County levy (gross)');
      const realmStrength = FB.realmHostAvailability(state, rid);
      const playerStrength = FB.realmHostAvailability(state, 'player');
      FB.ui.showLiegeModal(rid);
      const rulerMuster = document.querySelector(
        '#gm-body .realm-ruler-muster');
      return {
        rid:rid,
        realmHost:realmHost,
        ownForce:ownForce,
        grossCountyLevy:grossCountyLevy,
        rulerMuster:rulerMuster ? rulerMuster.textContent.trim() : '',
        expectedRealmText:FB.ui._shared.realmHostText(state, rid),
        expectedPlayerText:FB.ui._shared.realmHostText(state, 'player'),
        currentRealm:realmStrength.current,
        expectedRealm:realmStrength.maximum,
        expectedPlayer:playerStrength.maximum,
        actualAiHost:FB.aiBaseHost(state, rid),
        playerLevy:FB.playerLevy(state)
      };
    });

    expect(result.rid).toBeTruthy();
    expect(result.rid).not.toBe('player');
    expect(result.currentRealm).toBeLessThan(result.expectedRealm);
    expect(result.expectedRealm).toBe(result.actualAiHost);
    expect(result.realmHost).toBe(result.expectedRealmText);
    expect(result.rulerMuster).toBe(
      '⚔️ Realm muster: ' + result.expectedRealmText);
    expect(result.ownForce).toBe(result.expectedPlayerText);
    expect(result.playerLevy).toBeGreaterThan(0);
    expect(result.grossCountyLevy).toMatch(/^~/);
  });

test('portrait phones give the panel a balanced majority of usable height',
  async function ({ page }) {
    const viewports = [
      { width:390, height:844 },
      { width:375, height:667 }
    ];
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await waitForUiRefresh(page);
      const layout = await page.locator('#main').evaluate(function (main) {
        const mainRect = main.getBoundingClientRect();
        const mapRect = document.getElementById('mapwrap').getBoundingClientRect();
        const panelsRect = document.getElementById('panels').getBoundingClientRect();
        const sideBodyRect = document.getElementById('sidebody').getBoundingClientRect();
        const timeRect = document.getElementById('timebtns').getBoundingClientRect();
        /* The current goal row (docs/designs/guidance.md) shares the fixed
           bar by owner decision 2026-12-14; it is the one allowed cost to
           the panel budget, and it stays one compact row. */
        const goal = document.getElementById('goal-line');
        const goalRow = goal && !goal.hidden ? goal.getBoundingClientRect().height + 6 : 0;
        return {
          mapHeight:mapRect.height,
          mapShare:mapRect.height / mainRect.height,
          panelShare:panelsRect.height / mainRect.height,
          visiblePanelBody:timeRect.top - sideBodyRect.top,
          goalRow:goalRow,
          fillsMain:Math.abs(mapRect.height + panelsRect.height - mainRect.height) <= 1
        };
      });
      expect(layout.mapHeight).toBeGreaterThanOrEqual(189);
      expect(layout.mapHeight).toBeLessThanOrEqual(261);
      expect(layout.mapShare).toBeLessThanOrEqual(0.38);
      expect(layout.panelShare).toBeGreaterThanOrEqual(0.62);
      expect(layout.goalRow).toBeLessThanOrEqual(72);
      expect(layout.visiblePanelBody + layout.goalRow).toBeGreaterThanOrEqual(190);
      expect(layout.fillsMain).toBe(true);
    }
  });

test('portrait pane divider drags, snaps, cycles, and supports keyboard resizing',
  async function ({ page }) {
    await page.setViewportSize({ width:390, height:844 });
    await waitForUiRefresh(page);
    const divider = page.locator('#mobile-pane-resizer');
    const map = page.locator('#mapwrap');
    const hud = page.locator('#maphud');
    await expect(divider).toBeVisible();
    await expect(divider).toHaveAttribute('aria-valuetext', 'Balanced');
    const balancedHeight = await map.evaluate(function (node) {
      return node.getBoundingClientRect().height;
    });
    expect(await hud.locator('.hudbtn').evaluateAll(function (buttons) {
      return new Set(buttons.map(function (button) {
        return Math.round(button.getBoundingClientRect().left);
      })).size;
    })).toBe(2);

    await divider.focus();
    await page.keyboard.press('ArrowUp');
    await expect(divider).toHaveAttribute('aria-valuetext', 'Panel-first');
    await expect(hud).toBeHidden();
    const panelFirstHeight = await map.evaluate(function (node) {
      return node.getBoundingClientRect().height;
    });
    expect(panelFirstHeight).toBeLessThan(balancedHeight - 50);

    await page.keyboard.press('ArrowDown');
    await expect(divider).toHaveAttribute('aria-valuetext', 'Balanced');
    await expect(hud).toBeVisible();
    const box = await divider.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 180,
      { steps:5 });
    await page.mouse.up();
    await expect(divider).toHaveAttribute('aria-valuetext', 'Map-first');
    const mapFirstHeight = await map.evaluate(function (node) {
      return node.getBoundingClientRect().height;
    });
    expect(mapFirstHeight).toBeGreaterThan(balancedHeight + 100);
    expect(await hud.locator('.hudbtn').evaluateAll(function (buttons) {
      return new Set(buttons.map(function (button) {
        return Math.round(button.getBoundingClientRect().left);
      })).size;
    })).toBe(1);

    await divider.click();
    await expect(divider).toHaveAttribute('aria-valuetext', 'Panel-first');
    await expect(hud).toBeHidden();
  });

test('desktop sidebars scale evenly while preserving the center map',
  async function ({ page }) {
    async function measure(width) {
      await page.setViewportSize({ width:width, height:935 });
      await waitForUiRefresh(page);
      return page.locator('#main').evaluate(function (main) {
        const left = document.getElementById('left').getBoundingClientRect();
        const map = document.getElementById('mapwrap').getBoundingClientRect();
        const side = document.getElementById('side').getBoundingClientRect();
        const mainBox = main.getBoundingClientRect();
        const leftBody = document.getElementById('leftbody');
        const sideBody = document.getElementById('sidebody');
        const overview = leftBody.querySelector('.self-overview').getBoundingClientRect();
        const skillFields = Array.from(leftBody.querySelectorAll('.skillrow .skill-label, .skillrow .num'));
        return {
          left:left.width,
          map:map.width,
          side:side.width,
          fillsMain:Math.abs(left.width + map.width + side.width - mainBox.width) <= 1,
          leftOverflow:leftBody.scrollWidth - leftBody.clientWidth,
          sideOverflow:sideBody.scrollWidth - sideBody.clientWidth,
          skillsFit:skillFields.every(function (field) {
            const box = field.getBoundingClientRect();
            return box.left >= overview.left && box.right <= overview.right + 1;
          })
        };
      });
    }

    const smallest = await measure(821);
    const laptop = await measure(1024);
    const full = await measure(1440);

    expect(smallest.left).toBeCloseTo(232, 0);
    expect(smallest.side).toBeCloseTo(272, 0);
    expect(full.left).toBeCloseTo(290, 0);
    expect(full.side).toBeCloseTo(340, 0);
    expect(smallest.left / full.left).toBeCloseTo(
      smallest.side / full.side, 2);
    expect(laptop.left / full.left).toBeCloseTo(
      laptop.side / full.side, 2);
    expect(smallest.map).toBeGreaterThan(smallest.side);
    expect(laptop.map).toBeGreaterThan(smallest.map);
    for (const layout of [smallest, laptop, full]) {
      expect(layout.fillsMain).toBe(true);
      expect(layout.leftOverflow).toBeLessThanOrEqual(1);
      expect(layout.sideOverflow).toBeLessThanOrEqual(1);
      expect(layout.skillsFit).toBe(true);
    }
  });

test('De jure title promotion progress notes only appear for titles where the player holds a stake',
  async function ({ page }) {
    const panel = page.locator('#tab-prov');
    // Grant player a county holding in London (Essex / England / Britannia)
    await page.evaluate(function () {
      FB.state.player.tier = 4;
      FB.state.player.provs = ['london'];
      FB.state.holder.london = 'player';
      FB.ui.selectProvince('london');
    });
    await waitForUiRefresh(page);
    await expect(panel).toContainText('De jure (rightful liege)');
    await expect(panel).toContainText('Essex');
    await expect(panel).toContainText('England');
    // Should show Essex and England progress since player holds London (have > 0)
    await expect(panel).toContainText('qualify you to claim the duchy');
    await expect(panel).toContainText('qualify you to claim the crown');

    // Select a distant foreign county in France (Limoges in Poitou / Aquitaine / Francia)
    await page.evaluate(function () {
      FB.ui.selectProvince('limoges');
    });
    await waitForUiRefresh(page);
    await expect(panel).toContainText('De jure (rightful liege)');
    await expect(panel).toContainText('Poitou');
    await expect(panel).toContainText('Aquitaine');
    await expect(panel).toContainText('Francia');
    // Progress notes must NOT appear when player holds 0 counties in that title
    await expect(panel).not.toContainText('qualify you to claim the duchy');
    await expect(panel).not.toContainText('qualify you to claim the crown');
    await expect(panel).not.toContainText('qualify you to claim the empire');
  });

test('Development card folds starting development into settlement growth and population card omits factor and percent',
  async function ({ page }) {
    const panel = page.locator('#tab-prov');
    await page.evaluate(function () {
      FB.ui.selectProvince('dorset');
    });
    await waitForUiRefresh(page);

    // Development section
    await expect(panel).not.toContainText('Chronicle growth');
    const settGrowth = panel.locator('.land-kv-detail').filter({
      has:page.locator('span', { hasText:'Settlement growth' })
    });
    await expect(settGrowth).toBeVisible();
    await expect(settGrowth.locator('b')).toContainText('Started at development');

    // Population section
    const popRow = panel.locator('.land-kv').filter({
      has:page.locator('span', { hasText:'County population' })
    });
    const capRow = panel.locator('.land-kv').filter({
      has:page.locator('span', { hasText:'Carrying capacity' })
    });
    await expect(popRow).toBeVisible();
    await expect(capRow).toBeVisible();

    const popText = await popRow.locator('b').textContent();
    const capText = await capRow.locator('b').textContent();

    expect(popText).not.toContain('Factor');
    expect(popText).not.toContain('%');
    expect(capText).not.toContain('%');
  });
