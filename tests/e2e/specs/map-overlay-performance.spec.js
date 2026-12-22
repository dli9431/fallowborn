'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/map_overlays.js', 'js/map_icons.js', 'data/map_overlays.js', 'js/map_tiles.js', 'js/mapview.js',
  'js/map_labels.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { CAMPAIGN_CODE, ZOOMS, PROFILES, CPU_THROTTLE, OVERLAY_ROUND, measureOverlays } = require('../support/game/map-performance');

/* Weather and resources on the map (js/map_overlays.js): the same pan with the
   weather layer off, on, and on over the Resources view, there and back in one
   campaign, then a season change in the Realm view, in the Weather view and
   without the layer, and resting frames that change nothing beside them.
   Both sizes are measured with map tiles (Full), and phones also without them
   (Simple, their default). The timings are recorded for comparison and never
   fail on a slow runner; the assertions pin the behavior: a moving view
   prepares and recolors nothing, each season is painted once, and the overlay
   canvases count toward the cap of the tiles. The cases are apart from
   map-performance.spec.js so that its comparison of two revisions still runs
   on one without these files. */
test.describe.configure({ mode:'parallel' });
test.skip(function ({ browserName }) { return browserName !== 'chromium'; },
  'The map baseline is measured in Chromium.');

/* The campaign from the title by its start code, as a player enters one: only
   the 476 date is prepared. Preparing the whole catalogue took a third of a
   case, and no case reads another date. */
async function startCampaign(page, testInfo) {
  await openTitle(page, testInfo);
  await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(CAMPAIGN_CODE);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  expect(await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    FB.ui.coachmarkReset();
    delete FB.state.player.flags.tutorial;
    return [FB.state.start.id, FB.state.seed];
  })).toEqual(['476', CAMPAIGN_CODE]);
}

[['desktop', 'full'], ['phone', 'full'], ['phone', 'simple']].forEach(function (pair) {
  const profileKey = pair[0], detail = pair[1], profile = PROFILES[profileKey];
  test.describe(profileKey + ' ' + profile.width + ' by ' + profile.height + ' at ratio ' + profile.ratio +
    ', ' + detail + ' map', function () {
    test.use({ viewport:{ width:profile.width, height:profile.height }, deviceScaleFactor:profile.ratio,
      hasTouch:profileKey === 'phone' });

    Object.keys(ZOOMS).forEach(function (zoomKey) {
      test('records pans with the weather layer off, on and over resources at ' + zoomKey + ' zoom, CPU throttled ' +
        CPU_THROTTLE + 'x', async function ({ page }, testInfo) {
        await startCampaign(page, testInfo);
        const raw = await measureOverlays(page, zoomKey, detail === 'simple');
        const name = 'map-overlay-performance-' + profileKey + '-' + detail + '-' + zoomKey;
        await testInfo.attach(name + '.json', { contentType:'application/json',
          body:Buffer.from(JSON.stringify(raw, null, 2)) });
        const digest = { project:testInfo.project.name, profile:profileKey, detail:detail, zoom:zoomKey,
          ratio:profile.ratio, cpuThrottle:CPU_THROTTLE, arms:{}, still:raw.still, seasons:raw.seasons };
        Object.keys(raw.arms).forEach(function (key) {
          const arm = raw.arms[key];
          digest.arms[key] = { render:arm.renderSummary, frame:arm.frameSummary, longTasksMs:arm.longTasksMs,
            paints:arm.paints, slices:arm.slices, recolors:arm.recolors, drawn:arm.drawn, bytes:arm.bytes };
        });
        testInfo.annotations.push({ type:'map-overlay-performance', description:JSON.stringify(digest) });
        console.log('map-overlay-performance ' + JSON.stringify(digest));

        expect(raw.unsettled, 'tiles, weather and the kept ground finished in each phase').toEqual([]);
        expect(raw.longTasksSupported).toBe(true);
        expect(Object.keys(raw.arms).sort()).toEqual(['off', 'on', 'resources']);
        Object.keys(raw.arms).forEach(function (key) {
          const arm = raw.arms[key];
          expect(arm.renderMs.length, key).toBe(OVERLAY_ROUND * 2);
          expect([arm.paints, arm.slices, arm.recolors], key + ' prepared nothing while panning').toEqual([0, 0, 0]);
          // the cap limits the tiles, which Simple does not have
          if (detail === 'full') expect(arm.bytes.retained, key).toBeLessThanOrEqual(arm.bytes.cap);
          expect(arm.bytes.rows.reduce(function (total, row) { return total + row.bytes; }, 0), key)
            .toBe(arm.bytes.overlays);
        });
        expect(raw.arms.off.drawn.signs).toBe(0);
        expect(raw.arms.resources.drawn.icons).toBeGreaterThan(0);
        expect(raw.seasons.map(function (row) { return [row.view, row.paints]; }), 'today and the next step, or the season')
          .toEqual([['on', 2], ['weather', 1], ['off', 0]]);
        // with map tiles the resting view keeps its ground: only new county colors are painted into it
        if (detail === 'full') {
          raw.seasons.forEach(function (row) {
            const painted = row.ground.late + row.ground.whole;
            if (row.view === 'weather') expect(painted, 'the ground painted for the new season').toBeGreaterThan(0);
            // a tile added out of view, where the weather left room for it under the cap, repaints nothing
            else expect([painted, row.tiles - row.tilesAdded], row.view + ': no ground and no tile again').toEqual([0, 0]);
          });
        }
      });
    });
  });
});
