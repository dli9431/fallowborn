'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/markets.js', 'data/travel.js',
  'js/items.js', 'js/travel.js', 'js/ui_modals.js', 'js/ui_panels.js', 'js/ui_misc.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

/* Goods of the world: the shop goods and treasures a household knows, worked
   out from its home, journeys, trade ventures and armory, and the list that
   shows them. */

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function cloak(name, extra) {
  return Object.assign({
    name:name, icon:'🧥', rarity:'common', value:40, unique:false, slot:'body',
    fx:{ ste:1 }, qualityFx:{ ste:1 }, art:{ kind:'jack', cloths:['#76664a'], threads:['#b49a69'] },
    desc:'A cloak of waxed wool.'
  }, extra);
}
function madeAt(county) { return [{ applicability:{ countyIds:[county] } }]; }

const GOODS = {
  name:'Goods near and far',
  items:{
    e2e_thames_cloak:cloak('Thames Cloak', { madeIn:madeAt('london') }),
    e2e_seine_cloak:cloak('Seine Cloak', { madeIn:madeAt('paris'), trade:12 }),
    e2e_tiber_cloak:cloak('Tiber Cloak', { madeIn:madeAt('roma'), trade:'none' }),
    e2e_old_cloak:cloak('Old Cloak', { yearMax:800 }),
    e2e_tiber_seal:{
      name:'Tiber Seal', icon:'💍', rarity:'fine', value:60, slot:'ring', fx:{ dip:1 },
      art:{ kind:'ring', metals:['#d1ad47'] }, desc:'A seal ring with a local device.',
      treasure:{ kingdoms:['italy'] }
    }
  }
};

async function prepare(page, testInfo) {
  await openGameWithMods(page, testInfo, GOODS);
  await startDeterministicGame(page);
  await page.evaluate(function () { FB.state.wars = {}; });
}

test('a household knows goods near home, near its journeys and ventures, and what it owns',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      function known() {
        const all = FB.knownGoods(s), mine = {};
        Object.keys(all).forEach(function (id) {
          if (id.indexOf('e2e_') === 0) mine[id] = all[id];
        });
        return mine;
      }
      const state = JSON.stringify(s), rng = FB.getRngState();
      out.home = known();
      out.everyday = FB.knownGoods(s).ash_spear;
      FB.goodsOnSale(s, 'london', Object.keys(FBDATA.items));
      FB.buyingJourney(s, 'e2e_tiber_cloak');
      out.pure = state === JSON.stringify(s) && rng === FB.getRngState();

      s.player.travelHistory = [{ purpose:'study', destinationId:'roma', turn:0 }];
      out.studied = known();
      s.player.travelHistory = [];
      const investments = FB.ensureEconomy(s).investments;
      investments.push({ id:1, kind:'trade_venture', destinationId:'roma', status:'resolved' });
      out.traded = known();
      investments.pop();
      out.forgotten = known();

      const ref = FB.grantItem(s, 'e2e_tiber_cloak', { quality:'plain' });
      FB.grantItem(s, 'e2e_old_cloak', { quality:'plain' });
      out.owned = known();
      out.given = !!ref;

      const sale = FB.goodsOnSale(s, 'london', ['e2e_thames_cloak', 'e2e_seine_cloak',
        'e2e_tiber_cloak', 'e2e_tiber_seal']);
      out.sale = Object.keys(sale).map(function (id) {
        return [id, sale[id].ready, sale[id].from, sale[id].reason];
      });
      const village = FB.world.provs.find(function (pr) {
        return !pr.wasteland && FB.settlementsOf(s, pr.id).length && !FB.countyMarketKind(s, pr.id);
      }).id;
      out.village = FB.goodsOnSale(s, village, ['ash_spear']).ash_spear;
      return out;
    });

    const near = { e2e_thames_cloak:'london', e2e_seine_cloak:'paris' };
    expect(result.home).toEqual(near);
    expect(result.everyday).toBe('london');
    expect(result.pure).toBe(true);
    expect(result.studied).toMatchObject(Object.assign({ e2e_tiber_cloak:'roma' }, near));
    expect(Object.keys(result.studied)).toContain('e2e_tiber_seal');
    expect(result.traded).toEqual(result.studied);
    expect(result.forgotten).toEqual(near);
    expect(result.given).toBe(true);
    expect(result.owned).toEqual(Object.assign({ e2e_tiber_cloak:'roma', e2e_old_cloak:null }, near));
    expect(result.sale).toEqual([
      ['e2e_thames_cloak', true, null, ''],
      ['e2e_seine_cloak', true, 'paris', ''],
      ['e2e_tiber_cloak', false, null, 'Not made in this region. Traders do not carry it.'],
      ['e2e_tiber_seal', false, null, 'Only a city in its region sells it.']
    ]);
    expect(result.village).toEqual({ ready:false, from:null,
      reason:'This county has no town or city market.' });
  });

/* The list keeps its place through an item and through a later visit. */
async function place(page) {
  return page.evaluate(function () {
    const focus = document.activeElement;
    return { top:Math.round(document.getElementById('gm-body').scrollTop),
      good:focus ? focus.getAttribute('data-good') : null };
  });
}

async function scrollToLastGood(page) {
  await page.locator('#genmodal [data-list-show-all="goods-local"]').click();
  const row = page.locator('#genmodal [data-list-section="goods-local"] [data-good]').last();
  await row.scrollIntoViewIfNeeded();
  await row.focus();
  return { row:row, id:await row.getAttribute('data-good') };
}

test('the list shows each good from the shop, works by keyboard and keeps its place',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const names = await page.evaluate(function () {
      FB.state.player.travelHistory = [{ purpose:'study', destinationId:'roma', turn:0 }];
      FB.ui.showItemShop('london', 'town');
      return { roma:FB.world.byId.roma.name, italy:FBDATA.kingdoms.italy.name };
    });
    await page.locator('#shop-goods').press('Enter');
    await expect(page.locator('#gm-title')).toHaveText('Goods of the world');

    const search = page.locator('#genmodal [data-list-search]');
    await search.fill('tiber');
    const away = page.locator('#genmodal [data-good="e2e_tiber_cloak"]');
    await expect(away).toBeVisible();
    await expect(away).toContainText('Body · +1 ');
    await expect(away).toContainText('Not made in this region. Traders do not carry it.');
    await expect(away).toContainText('Made in ' + names.roma + '.');
    const seal = page.locator('#genmodal [data-good="e2e_tiber_seal"]');
    await expect(seal).toContainText('Ring · +1 ');
    await expect(seal).toContainText('Only a city in its region sells it.');
    await expect(seal).toContainText('A treasure of ' + names.italy + '.');
    await expect(page.locator('#genmodal [data-good]:visible')).toHaveCount(2);
    await page.locator('#genmodal [data-list-clear]').click();

    const last = await scrollToLastGood(page);
    const before = await place(page);
    expect(before.top).toBeGreaterThan(0);
    expect(before.good).toBe(last.id);
    await last.row.press('Enter');
    await expect(page.locator('#genmodal [data-good-facts]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(last.row).toBeFocused();
    expect(await place(page)).toEqual(before);

    await page.keyboard.press('Escape');
    await expect(page.locator('#shop-goods')).toBeFocused();
    await page.locator('#shop-goods').press('Enter');
    await expect(last.row).toBeFocused();
    expect(await place(page)).toEqual(before);
  });

test('the list opens from the equipment sheet on a phone and keeps its place',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:740 });
    await prepare(page, testInfo);
    await page.evaluate(function () {
      FB.ui.showEquipmentModal(FB.state.player.charId, 'close');
    });
    await page.locator('#equipment-goods').click();
    await expect(page.locator('#gm-title')).toHaveText('Goods of the world');
    const last = await scrollToLastGood(page);
    const fit = await last.row.evaluate(function (row) {
      const body = document.getElementById('gm-body'), box = row.getBoundingClientRect();
      return { tall:box.height >= 44, inside:box.left >= 0 && box.right <= window.innerWidth,
        wide:body.scrollWidth > body.clientWidth };
    });
    expect(fit).toEqual({ tall:true, inside:true, wide:false });
    const before = await place(page);
    expect(before.top).toBeGreaterThan(0);

    await last.row.click();
    await expect(page.locator('#genmodal [data-good-facts]')).toBeVisible();
    await page.locator('#genmodal [data-modal-nav="back"]').click();
    await expect(last.row).toBeVisible();
    await expect.poll(function () { return place(page); }).toEqual(before);
    await page.locator('#genmodal [data-modal-nav="back"]').click();
    await expect(page.locator('#equipment-goods')).toBeVisible();
  });
