'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/technology.js', 'js/technology.js', 'js/ui_misc.js', 'js/ui_modals.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test('reported technology icons use older symbols consistently across catalogue and details',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const ids = [
      'standardized_coinage', 'stone_sawing', 'wheeled_carts', 'mint_assay',
      'anatomy_texts', 'tax_assessment', 'scutage', 'siege_engineering',
      'counterweight_trebuchet', 'tanning', 'legume_rotation'
    ];
    const entries = await page.evaluate(function (technologyIds) {
      FB.ui.showTech();
      return technologyIds.map(function (id) {
        return { id:id, icon:FBDATA.tech[id].icon, name:FBDATA.tech[id].name };
      });
    }, ids);
    // What can be researched leads; the other groups start folded, with counts.
    const groups = await page.locator('[data-tech-group]').evaluateAll(function (nodes) {
      return nodes.map(function (node) {
        const toggle = node.querySelector('[data-fold]');
        return { id:node.dataset.techGroup, open:toggle.getAttribute('aria-expanded') === 'true',
          counted:Number(toggle.querySelector('.large-list-face-state').textContent) === node.querySelectorAll('.tech-entry').length };
      });
    });
    expect(groups.filter(function (group) { return group.id !== 'active'; })).toEqual([
      { id:'open', open:true, counted:true }, { id:'blocked', open:false, counted:true }, { id:'completed', open:false, counted:true }]);
    await expect(page.locator('[data-tech-group="blocked"] .tech-entry').first()).toContainText(/Still needs|Outside the traditions/);
    // A search shows its matches in every group; opened groups last through a visit and Back.
    await page.locator('#tech-search').fill('a');
    await expect(page.locator('[data-tech-group="completed"] > [data-fold]')).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#tech-search').fill('');
    await expect(page.locator('[data-tech-group="completed"] > [data-fold]')).toHaveAttribute('aria-expanded', 'false');
    await page.locator('[data-tech-group="blocked"] > [data-fold]').click();
    await page.locator('[data-tech-group="completed"] > [data-fold]').click();
    for (const entry of entries) {
      // Restrict these replacements to long-established glyphs, avoiding the
      // newer coin, saw, wheel, anatomical heart, rock, bison and beans fonts.
      expect(['💰', '⚒', '⚙', '📖', '🎯', '🐂', '🌿']).toContain(entry.icon);
      const row = page.locator('.tech-entry[data-tech-open="' + entry.id + '"]');
      await expect(row.locator('.tech-entry-icon')).toHaveText(entry.icon);
      await expect(row).toContainText(entry.name);
      await row.click();
      await expect(page.locator('#gm-title')).toContainText(entry.icon + ' ' + entry.name);
      await page.locator('#tech-back').click();
      await expect(row.locator('.tech-entry-icon')).toHaveText(entry.icon);
    }
  });
