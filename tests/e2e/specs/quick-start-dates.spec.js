'use strict';
const { test, expect } = require('../support/fixture');
const { openTitle, openGame, prepareGameContent } = require('../support/game/navigation');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'css/style.css', 'data/starts.js', 'data/bookmark_manifest.js',
  'data/bookmarks.js', 'data/bookmark_476.js', 'data/bookmark_476_italy.js',
  'data/bookmark_476_dalmatia_east.js', 'data/bookmark_476_wider.js',
  'data/bookmark_634.js', 'data/bookmark_634_scaffold_d.js', 'data/bookmark_634_identities.js',
  'data/starts_634_medina.js', 'data/bookmark_800.js', 'data/bookmark_800_expansion.js',
  'data/bookmark_1241.js', 'data/bookmark_1241_scaffold_a.js', 'data/bookmark_1241_core_starts.js',
  'data/bookmark_1241_operations.js', 'data/settlements_real.js', 'data/traits.js',
  'js/main.js', 'js/bookmark_sources.js', 'js/starts.js', 'js/portrait.js', 'js/lexicon.js'
]);

/* One Quick Start per headline date. Dates other than 867 and 1066 load on
   demand, so their cards first render from the manifest's display previews;
   the loaded dates must produce the same card. Historical beginnings show a
   ruler portrait and only the facts the date authors before creation. */

const LAZY = ['476', '634', '800', '1241'];

function cardFaces(page) {
  return page.locator('#quickstartlist .quickstart-card').evaluateAll(function (cards) {
    return cards.map(function (card) {
      return {
        id:card.getAttribute('data-quick-start'),
        text:Array.prototype.map.call(card.querySelectorAll('span'), function (span) {
          return span.textContent;
        }),
        label:card.getAttribute('aria-label')
      };
    });
  });
}

test('manifest previews render the same Quick Start cards as the loaded dates',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await expect(page.locator('#quickstartlist .quickstart-card')).toHaveCount(6);
    expect(await page.evaluate(function (ids) {
      return ids.filter(function (id) { return FB.bookmarkSources.dateLoaded(id); });
    }, LAZY)).toEqual([]);
    const previewed = await cardFaces(page);

    // Complete preparation renders every card from the canonical live data.
    await page.locator('#btn-bm-back').click();
    await prepareGameContent(page);
    expect(await page.evaluate(function () { return FB.game.contentReady; })).toBe(true);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await expect(page.locator('#quickstartlist .quickstart-card')).toHaveCount(6);
    expect(await cardFaces(page)).toEqual(previewed);
  });

test('a Quick Start on a date that has not loaded creates its colonus at Ravenna',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    expect(await page.evaluate(function () { return FB.bookmarkSources.dateLoaded('476'); })).toBe(false);
    await page.locator('[data-quick-start="flavia_476"]').click();
    await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true }))
      .toBeVisible({ timeout:60 * 1000 });
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      return {
        bookmark:s.start.id, tier:s.player.tier, province:s.player.provinceId,
        site:FB.settlementsOf(s, s.player.provinceId)[s.player.homeSettlement].site,
        name:me.name, sex:me.sex, culture:me.culture, religion:me.religion,
        quickStart:s.telemetry.quickStart, seed:s.seed
      };
    });
    expect(result).toMatchObject({
      bookmark:'476', tier:0, province:'ravenna', site:'ravenna_476',
      name:'Flavia', sex:'f', culture:'roman', religion:'nicene', quickStart:'flavia_476',
      seed:expect.stringMatching(/^[A-Z0-9]+-476-colonus_476-ravenna-f-Flavia/)
    });
  });

test('historical beginnings show the ruler portrait and authored facts beside the blurb',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('#bookmarklist [data-bookmark="476"]').click();
    await expect(page.locator('#newgame:not(.hidden)')).toBeVisible({ timeout:30 * 1000 });
    await expect(page.locator('#ng-intro .ng-intro-name')).toHaveText('The Last Western Court');

    const nepos = page.locator('#scenariolist [data-scenario="nepos_476"]');
    await expect(nepos).toHaveClass(/historical-card/);
    await expect(nepos.locator('h3')).toHaveText('Julius Nepos at Salona');
    const facts = nepos.locator('.historical-fact');
    await expect(facts.nth(0)).toHaveText('Dalmatian Roman Court · Salona');
    await expect(facts.nth(1)).toHaveText('Roman · Nicene Christianity · age 46');
    await expect(facts.nth(2)).toHaveText('Martial 9 · Proud');
    await expect(nepos.locator('p').first()).toContainText('You rule Dalmatia from Salona');
    expect(await nepos.locator('canvas.historical-portrait').evaluate(function (canvas) {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      return Array.from(pixels).some(function (channel) { return channel !== 0; });
    })).toBe(true);

    // Every historical beginning is a portrait card; story and open ones are not.
    const kinds = await page.locator('#scenariolist [data-scenario]').evaluateAll(function (cards) {
      return cards.map(function (card) {
        return { historical:card.classList.contains('historical-card'),
          portrait:!!card.querySelector('canvas.historical-portrait') };
      });
    });
    expect(kinds.filter(function (row) { return row.historical; }).length).toBeGreaterThan(1);
    expect(kinds.every(function (row) { return row.historical === row.portrait; })).toBe(true);
    const historicalIds = await page.evaluate(function () {
      return FBDATA.startScenarios.map(function (row) { return FB.startIdentity(row, FB.activeBookmark); })
        .filter(function (sc) { return sc && sc.rulerRealmId && sc.bookmarkIds && sc.bookmarkIds.indexOf('476') >= 0; })
        .map(function (sc) { return sc.id; });
    });
    for (const id of await page.locator('#scenariolist .historical-card').evaluateAll(function (cards) {
      return cards.map(function (card) { return card.getAttribute('data-scenario'); });
    })) expect(historicalIds).toContain(id);

    // Desktop places two historical cards side by side.
    const first = await page.locator('#scenariolist .historical-card').nth(0).boundingBox();
    const second = await page.locator('#scenariolist .historical-card').nth(1).boundingBox();
    expect(Math.abs(first.y - second.y)).toBeLessThan(1);
  });

test('historical beginnings stack one per row on a phone',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:844 });
    await openGame(page, testInfo);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('#bookmarklist [data-bookmark="476"]').click();
    await expect(page.locator('#newgame:not(.hidden)')).toBeVisible({ timeout:30 * 1000 });
    const cards = page.locator('#scenariolist .historical-card');
    const first = await cards.nth(0).boundingBox();
    const second = await cards.nth(1).boundingBox();
    expect(second.y).toBeGreaterThan(first.y + first.height - 1);
    const portrait = await cards.nth(0).locator('canvas.historical-portrait').boundingBox();
    const heading = await cards.nth(0).locator('h3').boundingBox();
    // The portrait stays beside the name on a phone, not above it.
    expect(heading.x).toBeGreaterThan(portrait.x + portrait.width - 1);
  });
