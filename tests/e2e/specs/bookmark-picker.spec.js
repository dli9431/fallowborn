'use strict';
const { test, expect } = require('../support/fixture');
const { openTitle, prepareGameContent } = require('../support/game/navigation');
const { openCrazyTitle } = require('../support/game/crazygames-title');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { describeSharedPage, isSharedPage, activateBookmark } = require('../support/shared-page');

dependsOnRuntime(__filename, [
  'index.html', 'css/style.css', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'data/bookmark_476.js',
  'data/bookmark_711.js', 'data/story_campaigns_711.js',
  'data/bookmark_800.js', 'data/bookmark_800_history.js',
  'data/bookmark_1204.js', 'data/bookmark_1204_campaigns.js',
  'data/bookmark_1096.js',
  'data/starts.js', 'data/cultures.js', 'data/geographies.js', 'data/settlements.js',
  'data/distribution_crazygames.js', 'js/crazygames.js', 'js/bookmark_sources.js', 'js/world.js',
  'js/main.js', 'js/save.js', 'js/save_v4.js', 'js/stories.js',
  'js/ui_misc.js', 'js/ui_modals.js'
]);

const STARTS = [
  { id:'711', name:'Across the Strait', county:'toledo', identity:'hispano_roman.catholic' },
  { id:'800', name:'The Imperial Coronation', county:'london', identity:'english.catholic' },
  { id:'1204', name:'The Fall of Constantinople', county:'constantinople', identity:'greek.orthodox' }
];

test.beforeEach(async function ({}, testInfo) {
  test.skip(testInfo.project.name !== 'chromium-served' &&
    testInfo.project.name !== 'chromium-file',
    'Exercise ordinary bookmark registration on both Chromium origins.');
});

async function openDistributionTitle(page, testInfo, crazygames) {
  if (crazygames) await openCrazyTitle(page, testInfo);
  else await openTitle(page, testInfo);
}

async function chooseStartingDate(page) {
  const fullStart = page.locator('#btn-choose-beginning');
  if (await fullStart.isVisible()) await fullStart.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await expect(page.locator('#bookmarks:not(.hidden)')).toBeVisible();
}

function useDistributionFlag(page) {
  return page.addInitScript(function () {
    window.FB_DISTRIBUTION = 'crazygames';
    window.FB_CRAZYGAMES_STORAGE = 'localstorage';
  });
}

for (const crazygames of [false, true]) {
  test.describe('ordinary starting dates, CrazyGames flag ' + crazygames, function () {
    test.describe.configure({ mode:'parallel' });

    test.beforeEach(async function ({ page }) {
      if (crazygames && !isSharedPage(page)) await useDistributionFlag(page);
    });

    /* The picker previews share one page per width, booted at that width with
       this flag, its content prepared and the 476 world active, and reset before
       each case. The save cases below boot twice and keep a fresh page. */
    for (const width of [1280, 390]) {
      describeSharedPage('picker previews at width ' + width, {
        context:{ viewport:{ width:width, height:800 } },
        boot:async function (page, testInfo) {
          if (crazygames) await useDistributionFlag(page);
          await openDistributionTitle(page, testInfo, crazygames);
          await prepareGameContent(page);
          await activateBookmark(page, '476');
        }
      }, function () {
      for (const start of STARTS) {
        test('the picker offers merged dates and previews ' + start.id + ' at width ' + width,
          async function ({ page }, testInfo) {
            await page.setViewportSize({ width:width, height:800 });
            if (!isSharedPage(page)) {
              await openDistributionTitle(page, testInfo, crazygames);
              await prepareGameContent(page);
            }
            await chooseStartingDate(page);
            const cards = page.locator('#bookmarklist button');
            // Additional dates have their own content coverage; retained dates stay in order.
            await expect(cards.locator('.bookmark-year')).toContainText([
              /^476$/, /^711$/, /^800$/, /^867$/, /^1066$/, /^1204$/
            ]);
            await expect(page.locator('#bookmarklist [data-bookmark="800"]'))
              .toHaveAccessibleName(/^Winter 800: /);
            const card = cards.filter({ hasText:start.name });
            await expect(card).toBeEnabled();
            await card.press('Enter');
            await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
            await expect(page.locator('#ng-heading'))
              .toHaveText('Choose Your Beginning in ' + start.id + ' AD');
            expect(await page.evaluate(function () { return FB.activeBookmarkId; }))
              .toBe(start.id);
            await expect(page.locator('#scenariolist button').filter({
              has:page.getByRole('heading', { name:'Serf', exact:true })
            })).toBeEnabled();
            await page.locator('#btn-ng-back').click();
            await expect(page.locator('#bookmarks:not(.hidden)')).toBeVisible();
          });
      }
      });
    }

    for (const start of STARTS) {
      test(start.id + ' ordinary start code and save remain usable after a fresh boot',
        async function ({ page }, testInfo) {
          await openDistributionTitle(page, testInfo, crazygames);
          await chooseStartingDate(page);
          const canonicalCode = 'BOOKMARKLOAD-' + start.id + '-serf-' + start.county + '-m-Leo';
          const code = canonicalCode + '-standard-0-' + start.identity;
          await page.locator('#btn-bm-seed').click();
          await page.locator('#ng-seed').fill(code);
          await page.locator('#ng-seed').press('Enter');
          await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
          await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
          await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true }))
            .toBeVisible();
          await page.getByRole('button', { name:'Begin', exact:true }).press('Enter');
          await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
          const saved = await page.evaluate(function () {
            FB.game.setPaused(true);
            FB.game.uiPrefs.hideTips = true;
            FB.game.uiPrefs.hideBeginnerHints = true;
            delete FB.state.player.flags.tutorial;
            return FB.save.serialize();
          });
          await openDistributionTitle(page, testInfo, crazygames);
          expect(await page.evaluate(function (json) {
            return FB.game.loadData(JSON.parse(json));
          }, saved)).toBe(true);
          await expect(page.locator('#game:not(.hidden)')).toBeVisible();
          const restored = await page.evaluate(function () {
            const s = FB.state, me = s.chars[s.player.charId];
            return { bookmark:s.start.id, seed:s.seed, county:s.player.provinceId,
              culture:me.culture, religion:me.religion,
              stories:Object.keys(s.stories).sort(), error:FB.game.lastLoadError,
              faults:FB.validateBookmark(FB.bookmark(s.start.id)) };
          });
          expect(restored).toEqual({ bookmark:start.id, seed:canonicalCode, county:start.county,
            culture:start.identity.split('.')[0], religion:start.identity.split('.')[1],
            stories:Object.keys(JSON.parse(saved).state.stories).sort(), error:null, faults:[] });
        });
    }
  });
}
