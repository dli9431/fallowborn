'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['index.html', 'css/style.css', 'js/ui_misc.js', 'js/ui_panels.js',
  'js/ui_modals.js', 'js/ui_topbar.js', 'js/actions.js', 'data/actions.js',
  'js/papacy.js', 'data/papacy.js', 'data/modifiers.js', 'data/buildings_baths_headworks.js',
  'data/buildings_early_industry.js', 'data/technology_baths_headworks.js']);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

async function inspectFacts(page, selector) {
  return page.locator(selector).evaluateAll(function (rows) {
    // the shared sizes are sums over the player's text size, so an element has to resolve them
    const probe = document.body.appendChild(document.createElement('span'));
    function shared(name) {
      probe.style.fontSize = 'var(' + name + ')';
      return parseFloat(getComputedStyle(probe).fontSize);
    }
    const labelSize = shared('--ui-label-size'), valueSize = shared('--ui-value-size');
    probe.remove();
    return rows.reduce(function (result, row) {
      if (!row.getBoundingClientRect().width || row.children.length !== 2 ||
          row.children[1].tagName !== 'B') return result;
      const label = getComputedStyle(row.children[0]);
      const value = getComputedStyle(row.children[1]);
      const labelBox = row.children[0].getBoundingClientRect();
      const valueBox = row.children[1].getBoundingClientRect();
      result.count++;
      if (label.textTransform !== 'none' || value.textTransform !== 'none' ||
          label.fontWeight !== '400' || Number(value.fontWeight) < 600 ||
          parseFloat(label.fontSize) !== labelSize || parseFloat(value.fontSize) !== valueSize ||
          (valueBox.top < labelBox.bottom - 1 && valueBox.left < labelBox.right)) {
        result.failures.push(row.textContent);
      }
      return result;
    }, { count:0, failures:[] });
  });
}

test('Self keeps a long house name beside its edit control', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.state.chars[FB.state.player.charId].dyn = 'House of the long northern valley';
    FB.ui.showTab('char');
  });
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width:width, height:850 });
    const layout = await page.locator('.dynasty-house-value').evaluate(function (node) {
      const name = node.querySelector('b').getBoundingClientRect();
      const button = node.querySelector('button').getBoundingClientRect();
      const box = node.getBoundingClientRect();
      return { gap:button.left - name.right,
        centerDifference:Math.abs((name.top + name.bottom - button.top - button.bottom) / 2),
        overflow:button.right - box.right, nameAlignment:getComputedStyle(node.querySelector('b')).textAlign };
    });
    expect(layout.gap).toBeGreaterThanOrEqual(7);
    expect(layout.centerDifference).toBeLessThanOrEqual(1);
    expect(layout.overflow).toBeLessThanOrEqual(1);
    expect(layout.nameAlignment).toBe('left');
  }
  await page.locator('#self-rename-house').click();
  await expect(page.locator('#rename-house-name')).toHaveValue('House of the long northern valley');
});

for (const width of [390, 1280]) {
  test('panels and information sheets share readable facts at ' + width + 'px', async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.setViewportSize({ width:width, height:850 });
    let count = 0;
    for (const tab of ['actions', 'char', 'family', 'network', 'prov', 'log']) {
      await page.evaluate(function (name) { FB.ui.showTab(name); }, tab);
      const facts = await inspectFacts(page, '#tab-' + tab + ' .kv');
      count += facts.count;
      expect(facts.failures, tab).toEqual([]);
    }
    for (const method of ['showFinance', 'showHousehold', 'showPlots', 'showSettings',
      'showAutoResolve', 'showMenu']) {
      await page.evaluate(function (name) { FB.ui[name](); }, method);
      await expect(page.locator('#gm-title')).toBeVisible();
      const facts = await inspectFacts(page, '#gm-body .kv');
      count += facts.count;
      expect(facts.failures, method).toEqual([]);
      const uppercase = await page.locator('#gm-body *, #gm-title').evaluateAll(function (nodes) {
        return nodes.filter(function (node) {
          return node.getBoundingClientRect().width &&
            (getComputedStyle(node).textTransform === 'uppercase' ||
              getComputedStyle(node).fontVariant === 'small-caps');
        }).map(function (node) { return node.textContent; });
      });
      expect(uppercase, method).toEqual([]);
      await page.evaluate(function () { FB.ui.closeModal(); });
    }
    expect(count).toBeGreaterThan(5);
  });
}

test('phone sheets show whole labels, spaced choices and full touch targets, and no icon is a question mark',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.setViewportSize({ width:390, height:844 });
    const placeholders = await page.evaluate(function () {
      const found = [], seen = new Set();
      (function walk(value, path, depth) {
        if (!value || typeof value !== 'object' || seen.has(value) || depth > 4) return;
        seen.add(value);
        Object.keys(value).forEach(function (key) {
          if (key === 'icon' && typeof value[key] === 'string' && /^\s*\?+\s*$/.test(value[key])) found.push(path);
          else walk(value[key], path + '.' + key, depth + 1);
        });
      })(FBDATA, 'FBDATA', 0);
      return found;
    });
    expect(placeholders).toEqual([]);

    // Names, next levels and prices of the standards are not cut off.
    await page.evaluate(function () { FB.ui.showHousehold(); });
    const copy = page.locator('#household-living .household-entry-copy > *, #household-living .household-entry-cost > *');
    expect(await copy.count()).toBeGreaterThan(5);
    expect(await copy.evaluateAll(function (nodes) {
      return nodes.filter(function (node) {
        return node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1;
      }).map(function (node) { return node.textContent; });
    })).toEqual([]);
    expect(await page.locator('#household-living .household-standard').evaluateAll(function (rows) {
      return rows.every(function (row) {
        const info = row.querySelector('.settcard-info').getBoundingClientRect();
        return row.querySelector('.household-entry-effect').getBoundingClientRect().top >= info.bottom - 1;
      });
    })).toBe(true);

    // The raid controls keep their labels: two buttons on one row, the sort menu below.
    await page.evaluate(function () { FB.ui.showRaidTargets(); });
    const raid = await page.evaluate(function () {
      const box = function (id) { return document.getElementById(id).getBoundingClientRect(); };
      const map = document.getElementById('raid-pick-map'), last = document.getElementById('raid-last-target');
      return { whole:[map, last].every(function (node) { return node.scrollWidth <= node.clientWidth + 1; }),
        row:Math.abs(box('raid-pick-map').top - box('raid-last-target').top) < 2,
        below:box('raid-target-sort').top >= box('raid-pick-map').bottom,
        wide:box('raid-target-sort').width > box('raid-pick-map').width * 1.8 };
    });
    expect(raid).toEqual({ whole:true, row:true, below:true, wide:true });

    // Town choices keep the shared 8px between related rows.
    await page.evaluate(function () { FB.ui.showSettlements({ list:true }); });
    await page.locator('#gm-body [data-visit]').first().click();
    const gaps = await page.locator('#gm-body .declarative-choice-card').evaluateAll(function (cards) {
      return cards.slice(1).map(function (card, index) {
        return Math.round(card.getBoundingClientRect().top - cards[index].getBoundingClientRect().bottom);
      });
    });
    expect(gaps.length).toBeGreaterThan(0);
    expect(gaps.every(function (gap) { return gap >= 8; })).toBe(true);
    // The ? of a one-line choice stays inside its card.
    expect(await page.locator('#gm-body .declarative-choice-card').evaluateAll(function (cards) {
      return cards.every(function (card) {
        const info = card.querySelector('.settcard-info');
        return !info || info.getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom;
      });
    })).toBe(true);
    // The last button of a sheet keeps clear of the footer once the end is in view.
    const clear = await page.evaluate(function () {
      const body = document.getElementById('gm-body');
      body.scrollTop = body.scrollHeight;
      const buttons = body.querySelectorAll('.btn:not(.hidden), .actionbtn'), footer = body.querySelector('.modal-navigation');
      const last = Array.from(buttons).filter(function (button) { return !footer.contains(button) && button.offsetHeight; }).pop();
      return footer.getBoundingClientRect().top - last.getBoundingClientRect().bottom;
    });
    expect(clear).toBeGreaterThanOrEqual(8);

    await page.evaluate(function () { FB.ui.showCharModal(FB.state.player.charId); });
    const targets = page.locator('#gm-body .traitchip, #gm-body .character-skills-guide');
    expect(await targets.count()).toBeGreaterThan(1);
    expect(await targets.evaluateAll(function (nodes) {
      return nodes.every(function (node) { return node.getBoundingClientRect().height >= 44; });
    })).toBe(true);
  });

test('Network section toggles match Deeds and expand a shared Land-style body card', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () { FB.ui.showTab('actions'); });
  const skin = function (node) {
    const s = getComputedStyle(node);
    return { color:s.color, background:s.backgroundColor, padding:s.padding,
      radius:s.borderRadius, fontSize:s.fontSize, fontWeight:s.fontWeight };
  };
  const deed = page.locator('#tab-actions .actiongroup-toggle').first();
  const expected = await deed.evaluate(skin);
  await page.evaluate(function () { FB.ui.showTab('network'); });
  const network = page.locator('#tab-network .large-list-section-toggle').first();
  // Compare neutral controls so active-section selection does not change the sample.
  const actual = await network.evaluate(skin);
  expect(actual.color).toBe(expected.color);
  expect(actual.padding).toBe(expected.padding);
  expect(actual.radius).toBe(expected.radius);
  expect(actual.fontSize).toBe(expected.fontSize);
  expect(actual.fontWeight).toBe(expected.fontWeight);
  await network.focus();
  const wasExpanded = await network.getAttribute('aria-expanded');
  await page.keyboard.press('Enter');
  await expect(network).toHaveAttribute('aria-expanded', wasExpanded === 'true' ? 'false' : 'true');
  if (wasExpanded === 'true') await page.keyboard.press('Enter');
  const bodyId = await network.getAttribute('aria-controls');
  const body = page.locator('#' + bodyId);
  await expect(body).toBeVisible();
  const borders = await body.evaluate(function (node) {
    const s = getComputedStyle(node);
    return [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth];
  });
  expect(borders).toEqual(['1px', '1px', '1px', '1px']);
  await expect(body).toHaveCSS('border-radius', '8px');
  await expect(body).toHaveCSS('background-color', 'rgb(28, 23, 16)');
  await expect(network).toBeFocused();
});

test('Automation explanations work with hover, keyboard focus, and compact disclosures', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.setViewportSize({ width:1280, height:850 });
  await page.evaluate(function () { FB.ui.showAutoResolve(); });
  const card = page.locator('.ui-control-row').filter({ has:page.locator('#ar-minor') });
  const details = card.locator('.settcard-details');
  const checkbox = page.locator('#ar-minor');
  const original = await checkbox.isChecked();
  await expect(details).toBeHidden();
  await checkbox.focus();
  await expect(page.locator('#tooltip')).toBeVisible();
  await expect(page.locator('#tooltip')).toContainText('Everyday happenings');
  await card.hover();
  await expect(page.locator('#tooltip')).toContainText('Everyday happenings');
  const dangerWarning = page.locator('.ui-control-row')
    .filter({ has:page.locator('#ar-all') }).locator('.ui-control-warning');
  await expect(dangerWarning).toBeVisible();
  await expect(dangerWarning).toContainText('mortal danger');
  await page.setViewportSize({ width:390, height:850 });
  const disclosure = card.locator('.settcard-info');
  await expect(disclosure).toBeVisible();
  await disclosure.click();
  await expect(details).toBeVisible();
  await expect(page.locator('#tooltip')).toBeHidden();
  expect(await checkbox.isChecked()).toBe(original);
  const box = await disclosure.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await disclosure.click();
  await expect(details).toBeHidden();
});
