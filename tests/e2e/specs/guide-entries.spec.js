'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'css/style.css',
  'js/main.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'js/stories.js',
  'js/story_opening_goals.js',
  'js/story_household.js',
  'data/actions.js',
  'data/bookmark_manifest.js',
  'data/bookmark_634.js',
  'data/starts_634_medina.js',
  'data/start_ambitions_634.js',
  'data/story_opening_goals_634.js',
  'data/story_households_634_medina.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle, openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

const DOC_ROOT = 'https://github.com/dli9431/fallowborn/blob/main/';
/* The new-player entries (docs/designs/guidance.md, Guide entries), their
   category and their More info heading. */
const ENTRIES = {
  'stories-overview':['stories-goals', 'docs/README.md#stories-and-goals'],
  'opening-goals':['stories-goals', 'docs/README.md#stories-and-goals'],
  'ruler-agendas':['stories-goals', 'docs/README.md#stories-and-goals'],
  'household-stories':['stories-goals', 'docs/README.md#stories-and-goals'],
  'colonate-tenancy':['roles', 'docs/designs/situation-476.md#estate-and-freedom-review'],
  'governance-sheet':['government', 'docs/designs/realms.md#governance-sheet'],
  'offices-legitimacy':['government', 'docs/designs/situation-476.md#offices--legitimacy'],
  'estates-assembly':['government', 'docs/designs/parliament.md#the-estates-parliament'],
  'royal-council':['government', 'docs/designs/council.md#the-royal-council']
};

test('the Guide lists the new-player entries with their category, search terms and headings',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () { FB.ui.showGuide(); });
    await expect(page.getByRole('heading', { name:'Guide', exact:true })).toBeVisible();
    await expect(page.locator('#guide-category option[value="stories-goals"]'))
      .toHaveText('Stories and goals');
    for (const id in ENTRIES) {
      const entry = page.locator('[data-guide-entry="' + id + '"]');
      await expect(entry).toHaveCount(1);
      await expect(entry).toHaveAttribute('data-guide-category', ENTRIES[id][0]);
      await expect(page.locator('#guide-entry-detail-' + id + ' [data-guide-more-info]'))
        .toHaveAttribute('href', DOC_ROOT + ENTRIES[id][1]);
      // Each entry is three short paragraphs.
      await expect(page.locator('#guide-entry-detail-' + id + ' .guide-entry-body p'))
        .toHaveCount(3);
    }

    await page.locator('#guide-category').selectOption('stories-goals');
    await expect(page.locator('.guide-card:not(.hidden) [data-guide-entry]')).toHaveCount(4);
    await page.locator('#guide-category').selectOption('all');
    await page.locator('#guide-search').fill('coloni');
    await expect(page.locator('[data-guide-entry="colonate-tenancy"]')).toBeVisible();
    await page.locator('#guide-search').fill('scutage');
    await expect(page.locator('[data-guide-entry="estates-assembly"]')).toBeVisible();
    await page.locator('#guide-search').fill('priority');
    const agendas = page.locator('[data-guide-entry="ruler-agendas"]');
    await expect(agendas).toBeVisible();
    await agendas.click();
    await expect(agendas).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#guide-entry-detail-ruler-agendas'))
      .toContainText('Rank & Realm, Land and the map');

    // A link opens the Guide on its entry, expanded.
    await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showGuideEntry('royal-council'); });
    await expect(page.locator('[data-guide-entry="royal-council"]')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#guide-entry-detail-royal-council')).toContainText('Seneschal');
  });

test('story placements name Guide entries that exist, and malformed names reject',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    const result = await page.evaluate(function () {
      const table = FBDATA.storyPlacements, sections = FBDATA.deedSections;
      const named = [table.affairs.guide];
      Object.keys(table.types).forEach(function (type) {
        if (table.types[type].guide) named.push(table.types[type].guide);
      });
      Object.keys(table.stories || {}).forEach(function (id) {
        if (table.stories[id].guide) named.push(table.stories[id].guide);
      });
      FB.ui.showGuide();
      const missing = named.filter(function (id) {
        return !document.querySelector('[data-guide-entry="' + id + '"]');
      });
      FB.ui.closeModal();
      function rejects(guide) {
        return FB.stories.validatePlacements({ affairs:table.affairs,
          types:{ household_track:{ section:'work', guide:guide } } }, sections).length > 0;
      }
      return {
        errors:FB.stories.validatePlacements(table, sections),
        affairs:table.affairs.guide,
        opening:table.types.opening_profile.guide,
        agenda:table.types.ruler_agenda.guide,
        household:table.types.household_track.guide,
        missing:missing,
        accepted:!rejects('household-stories'),
        rejected:[rejects('Bad Guide'), rejects(5), rejects(''), rejects('a'.repeat(49))]
      };
    });
    expect(result).toEqual({
      errors:[], affairs:'stories-overview', opening:'opening-goals', agenda:'ruler-agendas',
      household:'household-stories', missing:[], accepted:true,
      rejected:[true, true, true, true]
    });
  });

for (const width of [390, 1280]) {
  test('Medina story sheets link their Guide entries and Back returns at ' + width + 'px',
    async function ({ page }, testInfo) {
      await page.setViewportSize({ width:width, height:850 });
      await openGame(page, testInfo);
      await beginBookmarkFromTitle(page, '634', 'medina_household_634');
      await page.evaluate(function () {
        FB.game.setPaused(true);
        FB.game.uiPrefs.hideTips = true;
        if (FB.ui.coachmarkReset) FB.ui.coachmarkReset();
      });

      const opening = await page.evaluate(function () {
        FB.ui.showStorySheet('opening_medina_634');
        return document.getElementById('gm-title').textContent;
      });
      const guide = page.locator('#story-guide');
      await expect(guide).toHaveAttribute('data-modal-guide', 'opening-goals');
      await expect(guide).toBeVisible();
      await guide.click();
      await expect(page.getByRole('heading', { name:'Guide', exact:true })).toBeVisible();
      await expect(page.locator('[data-guide-entry="opening-goals"]'))
        .toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#guide-entry-detail-opening-goals')).toBeVisible();
      // Back returns to the story sheet with its Guide button; Close ends the chain.
      await page.locator('#genmodal [data-modal-nav="back"]').click();
      await expect(page.locator('#gm-title')).toHaveText(opening);
      await expect(page.locator('#story-guide')).toHaveAttribute('data-modal-guide', 'opening-goals');
      await page.locator('#story-guide').click();
      await page.locator('#guide-close').click();
      await expect(page.locator('#genmodal')).toHaveClass(/hidden/);

      await page.evaluate(function () {
        FB.ui.closeModal();
        FB.ui.showStorySheet('medina_household_track_634');
      });
      await expect(page.locator('#story-guide')).toHaveAttribute('data-modal-guide', 'household-stories');
      await page.locator('#story-guide').click();
      await expect(page.locator('[data-guide-entry="household-stories"]'))
        .toHaveAttribute('aria-expanded', 'true');

      await page.evaluate(function () {
        FB.ui.closeModal();
        FB.ui.showStoryAffairs();
      });
      await expect(page.locator('#gm-title')).toHaveText('Affairs of the world');
      await expect(page.locator('#story-guide')).toHaveAttribute('data-modal-guide', 'stories-overview');
    });
}

test('opening a Guide entry reports it once per play entry with its source',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);
    await page.evaluate(function () {
      FB.game.setPaused(true);
      FB.game.uiPrefs.hideTips = true;
      if (FB.ui.coachmarkReset) FB.ui.coachmarkReset();
      FB.ui.showGuide();
    });

    // Browse: expand, collapse and expand again reports once.
    const stories = page.locator('[data-guide-entry="stories-overview"]');
    await stories.click();
    await stories.click();
    await stories.click();
    await expect(stories).toHaveAttribute('aria-expanded', 'true');
    // Search: an entry expanded while a search is typed.
    await page.locator('#guide-search').fill('coloni');
    await page.locator('[data-guide-entry="colonate-tenancy"]').click();
    // Link: the Guide opened on an entry from an in-game link.
    await page.locator('#guide-close').click();
    await page.evaluate(function () {
      document.dispatchEvent(new KeyboardEvent('keydown', { key:'Shift' }));
      FB.ui.showGuideEntry('royal-council');
    });
    await expect(page.locator('[data-guide-entry="royal-council"]')).toHaveAttribute('aria-expanded', 'true');

    const result = await page.evaluate(function () {
      const G = FB.game;
      function input() { document.dispatchEvent(new KeyboardEvent('keydown', { key:'Shift' })); }
      FB.ui.closeModal();
      const extra = {};
      input(); extra.again = G.noteGuideEntry('royal-council', 'government', 'link');
      input(); extra.modded = G.noteGuideEntry('Modded Entry', 'Mod Topic', 'popup');
      // At most twenty entries per play entry.
      let accepted = 0;
      for (let i = 0; i < 30; i++) {
        input();
        if (G.noteGuideEntry('cap-entry-' + i, 'basics', 'browse')) accepted++;
      }
      extra.accepted = accepted;
      // Five more foreground seconds so the page-hide checkpoint is sent.
      const realNow = Date.now, later = realNow() + 5000;
      Date.now = function () { return later; };
      window.dispatchEvent(new Event('pagehide'));
      Date.now = realNow;
      const events = window.__telemetryEvents;
      const opened = events.filter(function (event) { return event.name === 'guide-entry-opened'; });
      const checkpoint = events.filter(function (event) {
        return event.name === 'active-play-checkpoint';
      }).pop();
      return {
        extra:extra,
        first:opened.slice(0, 4).map(function (event) {
          return [event.data.guide_entry, event.data.guide_category, event.data.guide_source,
            event.data.entry_type, Number.isFinite(event.data.active_seconds),
            typeof event.data.entry_id === 'string'];
        }),
        total:opened.length,
        guideRead:checkpoint ? checkpoint.data.guide_read : null,
        saved:JSON.stringify(FB.state.telemetry || {}).indexOf('guide') >= 0
      };
    });
    expect(result.first).toEqual([
      ['stories-overview', 'stories-goals', 'browse', 'new-campaign', true, true],
      ['colonate-tenancy', 'roles', 'search', 'new-campaign', true, true],
      ['royal-council', 'government', 'link', 'new-campaign', true, true],
      ['unlisted', 'unlisted', 'browse', 'new-campaign', true, true]
    ]);
    expect(result.extra).toEqual({ again:false, modded:true, accepted:16 });
    expect(result.total).toBe(20);
    expect(result.guideRead).toBe(20);
    expect(result.saved, 'Guide reading stays out of the save').toBe(false);
  });
