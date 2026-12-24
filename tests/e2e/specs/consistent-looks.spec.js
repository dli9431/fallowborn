'use strict';
/* One look for the same thing on every sheet: closed rows are dimmed and say
   what they need, amber marks only a real risk, an act is a full-width row, a
   sheet leaves only through Back and Close, a file is chosen with the game's
   own button, the footer covers everything below it, names have room in the
   Chronicle summary and the family tree help lies above its toolbar. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'css/style.css', 'js/main.js', 'js/save.js', 'js/ui_misc.js', 'js/ui_modals.js', 'js/ui_panels.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle, prepareGameContent } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test.describe.configure({ mode:'parallel' });

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () { FB.game.setPaused(true); });
});

test('closed rows share one look, and only an open row can carry an amber warning', async function ({ page }) {
  const seen = await page.evaluate(function () {
    const SH = FB.ui._shared;
    FB.ui.openModal('Row looks', SH.reviewActionsHtml(
      SH.reviewActionCardHtml({ id:'look-open', label:'Open', note:'Ready' }) +
      SH.reviewActionCardHtml({ id:'look-risk', label:'Risky', note:'You may lose it', warn:true }) +
      SH.reviewActionCardHtml({ id:'look-disabled', label:'Disabled', note:'Needs money', warn:true, disabled:true }) +
      SH.reviewActionCardHtml({ id:'look-closed', label:'Closed', note:'Needs a tool', warn:true, closed:true })));
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.color = 'var(--ui-warning-color)';
    const amber = getComputedStyle(probe).color;
    probe.remove();
    const out = {};
    ['open', 'risk', 'disabled', 'closed'].forEach(function (id) {
      const row = document.getElementById('look-' + id), style = getComputedStyle(row);
      out[id] = { opacity:style.opacity, border:style.borderTopStyle, usable:!row.disabled,
        amber:getComputedStyle(row.querySelector('.adesc')).color === amber };
    });
    return out;
  });
  expect(seen).toEqual({
    open:{ opacity:'1', border:'solid', usable:true, amber:false },
    risk:{ opacity:'1', border:'solid', usable:true, amber:true },
    disabled:{ opacity:'0.65', border:'solid', usable:false, amber:false },
    closed:{ opacity:'0.65', border:'solid', usable:true, amber:false }
  });
});

test('a filled button in a sheet is a full-width row, and the footer covers the edge below it', async function ({ page }) {
  await page.setViewportSize({ width:390, height:844 });
  const seen = await page.evaluate(function () {
    FB.ui.openModal('Filled button', '<p>Terms</p><button type="button" class="btn primary" id="look-act">Pay the fee</button>');
    const body = document.getElementById('gm-body'), act = document.getElementById('look-act');
    const footer = body.querySelector('.gm-footer'), style = getComputedStyle(footer);
    const inner = body.clientWidth - parseFloat(getComputedStyle(body).paddingLeft) - parseFloat(getComputedStyle(body).paddingRight);
    return { row:act.classList.contains('actionbtn'), filled:act.classList.contains('primary'),
      full:Math.abs(act.getBoundingClientRect().width - inner) <= 1,
      covered:style.boxShadow.indexOf(style.backgroundColor) === 0 };
  });
  expect(seen).toEqual({ row:true, filled:false, full:true, covered:true });
});

test('sheets leave only through Back and Close', async function ({ page }) {
  await prepareGameContent(page); // the Mods sheet waits for the whole catalogue
  const seen = await page.evaluate(function () {
    const out = {};
    ['showMods', 'showChangelog', 'showRenameHouse', 'showImport'].forEach(function (name) {
      FB.ui.closeModal();
      FB.ui[name]();
      const body = document.getElementById('gm-body');
      const exits = Array.from(body.querySelectorAll('button')).filter(function (button) {
        return button.getClientRects().length && /^(Back|Close|Cancel|Not now)$/.test(button.textContent.trim());
      });
      out[name] = { labels:exits.map(function (button) { return button.textContent.trim(); }),
        inFooter:exits.every(function (button) { return !!button.closest('.gm-footer'); }),
        filled:body.querySelectorAll('.btn.primary').length };
    });
    return out;
  });
  const exits = { labels:['Back', 'Close'], inFooter:true };
  expect(seen.showMods).toEqual(Object.assign({ filled:0 }, exits));
  expect(seen.showChangelog).toEqual(Object.assign({ filled:0 }, exits));
  expect(seen.showRenameHouse).toEqual(Object.assign({ filled:0 }, exits));
  expect(seen.showImport).toMatchObject(exits);
});

test('the game’s own button chooses a mod file and names it', async function ({ page }) {
  await prepareGameContent(page);
  await page.evaluate(function () { FB.ui.showMods(); });
  const pick = page.locator('[data-file-pick="modfile"]');
  await expect(page.locator('#modfile-name')).toContainText('No file chosen');
  expect(await page.locator('#modfile').evaluate(function (input) {
    const box = input.getBoundingClientRect();
    return { small:box.width <= 1 && box.height <= 1, opacity:getComputedStyle(input).opacity, tab:input.tabIndex };
  })).toEqual({ small:true, opacity:'0', tab:-1 });
  const opened = page.waitForEvent('filechooser');
  await pick.click();
  await (await opened).setFiles({ name:'my-mod.json', mimeType:'application/json', buffer:Buffer.from('{}') });
  await expect(page.locator('#modfile-name')).toHaveText('my-mod.json');
});

for (const width of [390, 1280]) {
  test('long names fit the Chronicle summary at width ' + width, async function ({ page }) {
    await page.setViewportSize({ width:width, height:844 });
    const seen = await page.evaluate(function () {
      const data = JSON.parse(JSON.stringify(FB.save.rememberChronicle(FB.state)));
      data.campaign.dynasty = 'Hohenschwangau-Wittelsbach';
      data.campaign.peakTitle = 'Count Palatine of the Upper and Lower Marches beyond the River';
      FB.ui.showChronicleViewer(data);
      const summary = document.querySelector('.chronicle-viewer-summary');
      const boxes = Array.from(summary.querySelectorAll('.chronicle-viewer-counts > div'));
      return { boxes:boxes.length, numbers:boxes.every(function (box) { return /^\d+$/.test(box.querySelector('b').textContent); }),
        clipped:[summary].concat(boxes, Array.from(summary.querySelectorAll('.kv'))).filter(function (node) {
          return node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1;
        }).length,
        text:summary.textContent };
    });
    expect(seen).toMatchObject({ boxes:4, numbers:true, clipped:0 });
    expect(seen.text).toContain('Hohenschwangau-Wittelsbach');
    expect(seen.text).toContain('beyond the River');
  });

  test('the family tree help lies above the toolbar at width ' + width, async function ({ page }) {
    await page.setViewportSize({ width:width, height:844 });
    await page.evaluate(function () { FB.ui.showFamilyTree(); });
    await page.locator('#genmodal .gm-heading > .family-tree-info').click();
    const tip = page.locator('#family-tree-info-tooltip');
    await expect(tip).toBeVisible();
    expect(await tip.evaluate(function (node) {
      const box = node.getBoundingClientRect();
      return [0.1, 0.5, 0.9].map(function (part) {
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height * part);
        return !!hit && node.contains(hit);
      });
    })).toEqual([true, true, true]);
  });
}
