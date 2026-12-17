'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/map_data.js',
  'js/place_names.js',
  'js/messages.js',
  'js/balance.js',
  'js/day_phases.js',
  'js/mapview.js',
  'js/main.js',
  'js/world.js',
  'js/save.js',
  'js/save_v4.js',
  'js/ui_panels.js',
  'js/ui_modals.js',
  'css/style.css'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* Helpers inside the page. A long wait is staged by moving the day its clock
   began, and the registered daily phase runs alone, a few days at a time. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.ui.closeModal();
    const phase = FB.dayPhases.list().filter(function (p) { return p.id === 'world.placeNames'; })[0];
    window.PLACES = {
      everyDay:function () { FBDATA.balance.placeNameChecksPerDay = 1000; },
      days:function (count) {
        for (let i = 0; i < count; i++) { FB.state.turn++; phase.run(FB.state, FB.state.player, {}); }
      },
      rule:function (county, realm) { FB.state.owner[county] = realm; },
      nearlyDone:function (county, years) { FB.state.placeNames[county].since = FB.state.turn + 2 - years * 360; },
      shown:function (county) { return FB.world.byId[county].name; },
      /* Every rename line in the retained log, as saved and as rendered. */
      lines:function () {
        return FB.state.log.filter(function (e) { return e.msg && e.msg.key === 'news.place.renamed'; })
          .map(function (e) {
            return { params:e.msg.params, audience:e.audience, kind:e.kind, plain:e.t === undefined,
              text:FB.newsText(e, FB.state) };
          });
      }
    };
    FB.state.player.panelIntrosSeen = FB.state.player.panelIntrosSeen || {};
    FB.state.player.panelIntrosSeen.prov = 1;
  });
}
async function startPlay(page, info) {
  await openTitle(page, info);
  await startDeterministicGame(page);
  await addHelpers(page);
}
/* Toledo opens as Tulaytula in 867. Staging its record gives it the names the
   sheet and the finder are asked about. */
async function stageToledo(page, row) {
  await page.evaluate(function (record) {
    FB.state.placeNames = { toledo:record };
    FB.placeNames.adopt(FB.state);
    FB.ui.selectProvince('toledo');
    FB.ui.refresh();
  }, row);
}

test('the line appears once for a county in the player’s realm and not for a distant one', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES;
    const navarre = FB.topRealm(s, s.owner.pamplona);
    s.player.liege = 'asturias';
    P.everyDay();
    P.rule('toledo', 'asturias');
    P.rule('sevilla', navarre);
    P.days(1);
    P.nearlyDone('toledo', 25);
    P.nearlyDone('sevilla', 25);
    P.days(1);
    const before = [P.shown('toledo'), P.shown('sevilla'), P.lines().length];
    P.days(1);
    const out = { before:before, after:[P.shown('toledo'), P.shown('sevilla')], lines:P.lines() };
    P.days(3);
    out.later = P.lines().length;
    return out;
  });
  expect(result).toEqual({
    before:['Tulaytula', 'Ishbiliya', 0],
    after:['Toledo', 'Sevilla'],
    lines:[{ params:{ oldName:'Tulaytula', newName:'Toledo' }, audience:2, plain:true,
      text:'Tulaytula is now called Toledo.' }],
    later:1
  });
  await page.evaluate(function () { FB.ui.showTab('log'); });
  await expect(page.locator('#tab-log .chronicle-entries')).toContainText('Tulaytula is now called Toledo.');
  await expect(page.locator('#tab-log .chronicle-entries')).not.toContainText('Ishbiliya is now called');
});

test('a county where the household has an enterprise gets the line though it lies outside the realm', async function ({ page }, info) {
  await startPlay(page, info);
  const result = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES;
    const navarre = FB.topRealm(s, s.owner.pamplona);
    s.player.enterprises = (s.player.enterprises || []).concat([{
      uid:'enterprise_names_test', type:Object.keys(FBDATA.enterprises)[0], provinceId:'sevilla',
      settlement:0, workerId:null
    }]);
    P.everyDay();
    P.rule('toledo', 'asturias');
    P.rule('sevilla', navarre);
    P.days(1);
    P.nearlyDone('toledo', 25);
    P.nearlyDone('sevilla', 25);
    P.days(2);
    return { shown:[P.shown('toledo'), P.shown('sevilla')], lines:P.lines() };
  });
  expect(result).toEqual({
    shown:['Toledo', 'Sevilla'],
    lines:[{ params:{ oldName:'Ishbiliya', newName:'Sevilla' }, audience:1, plain:true,
      text:'Ishbiliya is now called Sevilla.' }]
  });
});

test('the county sheet lists former names newest first and nothing for a county that never changed', async function ({ page }, info) {
  await startPlay(page, info);
  const row = page.locator('#tab-prov [data-county-former-names="toledo"]');
  await stageToledo(page, { entry:'romance' });
  await expect(row).toHaveText('Former namesTulaytula');
  await stageToledo(page, { entry:'romance', former:['latin'] });
  await expect(row).toHaveText('Former namesToletum, Tulaytula');
  /* A county that came back to its opening name lists the name it left. */
  await stageToledo(page, { former:['romance'] });
  await expect(row).toHaveText('Former namesToledo');
  expect(await page.evaluate(function () { return FB.world.byId.toledo.name; })).toBe('Tulaytula');
  /* An earlier name the table no longer has is dropped when the record loads. */
  await stageToledo(page, { entry:'romance', former:['latin', 'gone', 7, 'latin'] });
  await expect(row).toHaveText('Former namesToletum, Tulaytula');
  expect(await page.evaluate(function () { return JSON.stringify(FB.state.placeNames.toledo); }))
    .toBe('{"entry":"romance","former":["latin"]}');
  /* Seville never changed: no row and no orphan label. */
  await page.evaluate(function () { FB.ui.selectProvince('sevilla'); FB.ui.refresh(); });
  await expect(page.locator('#tab-prov .panelh').first()).toContainText('Ishbiliya');
  await expect(page.locator('#tab-prov [data-county-former-names]')).toHaveCount(0);
  await expect(page.locator('#tab-prov')).not.toContainText('Former names');
});

test('the former names row wraps inside a compact layout', async function ({ page }, info) {
  await startPlay(page, info);
  await page.setViewportSize({ width:390, height:800 });
  await stageToledo(page, { entry:'romance', former:['latin'] });
  const row = page.locator('#tab-prov [data-county-former-names="toledo"]');
  await expect(row).toBeVisible();
  const box = await row.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await row.evaluate(function (el) { return el.scrollWidth <= el.clientWidth + 1; })).toBe(true);
});

test('the map finder finds a county by its former name and by today’s name', async function ({ page }, info) {
  await startPlay(page, info);
  await stageToledo(page, { entry:'romance' });
  await page.locator('#btn-find').click();
  const input = page.locator('#map-finder-input');
  const counties = page.locator('#map-finder-results .map-finder-item').filter({
    has:page.locator('.map-finder-type', { hasText:/^County$/ })
  });
  await input.fill('Tulaytula');
  await expect(counties.first().locator('.map-finder-name')).toHaveText('Toledo');
  await expect(counties.first().locator('.map-finder-context')).toContainText('Formerly Tulaytula');
  await input.fill('Toledo');
  await expect(counties.first().locator('.map-finder-name')).toHaveText('Toledo');
  /* A name the county never had does not find it. */
  await input.fill('Toletum');
  await expect(counties.filter({ hasText:'Toledo' })).toHaveCount(0);
  /* Enter on a former name opens the county sheet with its row. */
  await input.fill('Tulaytula');
  await expect(counties.first().locator('.map-finder-name')).toHaveText('Toledo');
  await input.press('Enter');
  await expect(page.locator('#tab-prov .panelh').first()).toContainText('Toledo');
  await expect(page.locator('#tab-prov [data-county-former-names="toledo"]')).toHaveText('Former namesTulaytula');
});

test('a reloaded save keeps the old line’s names and a later change adds its own line', async function ({ page }, info) {
  await startPlay(page, info);
  const saved = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES;
    s.player.liege = 'asturias';
    P.everyDay();
    P.rule('toledo', 'asturias');
    P.days(1);
    P.nearlyDone('toledo', 25);
    P.days(2);
    return { text:FB.save.serialize(), lines:P.lines() };
  });
  expect(saved.lines.map(function (l) { return l.text; })).toEqual(['Tulaytula is now called Toledo.']);
  expect(saved.text).not.toContain('is now called');
  await restoreBookmark(page, saved.text);
  await addHelpers(page);
  const reloaded = await page.evaluate(function () {
    return { lines:window.PLACES.lines(), shown:window.PLACES.shown('toledo'),
      former:FB.placeNames.former(FB.state, 'toledo') };
  });
  expect(reloaded).toEqual({ lines:saved.lines, shown:'Toledo', former:['Tulaytula'] });
  /* The county returns to its opening name; the old line keeps what it said. */
  const later = await page.evaluate(function () {
    const s = FB.state, P = window.PLACES;
    s.player.liege = 'cordoba';
    P.everyDay();
    P.rule('toledo', 'cordoba');
    P.days(1);
    P.nearlyDone('toledo', 25);
    P.days(2);
    return { lines:P.lines(), shown:P.shown('toledo'), former:FB.placeNames.former(s, 'toledo'),
      row:JSON.parse(JSON.stringify(s.placeNames.toledo)) };
  });
  expect(later.lines.map(function (l) { return l.text; })).toEqual([
    'Tulaytula is now called Toledo.', 'Toledo is now called Tulaytula.'
  ]);
  expect(later.lines[0]).toEqual(saved.lines[0]);
  expect(later.shown).toBe('Tulaytula');
  expect(later.former).toEqual(['Toledo']);
  expect(later.row).toEqual({ former:['romance'] });
});
