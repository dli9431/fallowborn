'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const harbour = require('../fixtures/authoring/opening-landmarks-harbour.json');
const valley = require('../fixtures/authoring/opening-landmarks-valley.json');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'data/bookmark_sources.js', 'data/buildings_landmarks.js',
  'index.html', 'js/fortifications.js', 'js/main.js', 'js/world.js', 'js/save.js', 'js/save_v4.js',
  'js/mods.js', 'js/actions.js', 'js/lordships.js', 'js/population.js', 'js/market.js',
  'js/treasury.js', 'js/governments.js', 'data/map_data.js', 'data/technology.js', 'data/eras.js'
]);

const BOOKMARK_IDS = ['451','476','493','568','634','711','800','867','1066','1096','1204','1241'];

/* Records each fresh application for one world, and what population, market
   and treasury setup first saw, without changing what the game does. */
async function watchOpening(page, worldId) {
  await page.evaluate(function (worldId) {
    window.__landmarkBoot = { applies:[], projections:[] };
    function landmarks(s) {
      return Object.keys(s.buildings || {}).reduce(function (rows, pid) {
        return rows.concat((s.buildings[pid] || []).filter(function (r) {
          return r && FBDATA.buildings[r.id] && FBDATA.buildings[r.id].landmark;
        }).map(function (r) { return pid + ':' + r.id; }));
      }, []).sort();
    }
    const initialize = FB.initializeOpeningLandmarks;
    // Direct repeat checks call the game function itself, so only game calls are recorded.
    window.__initializeOpeningLandmarks = initialize;
    FB.initializeOpeningLandmarks = function (s) {
      if (!s || !s.start || s.start.id !== worldId) return initialize(s);
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const result = initialize(s);
      const after = JSON.parse(JSON.stringify(s));
      delete after.openingLandmarkState;
      after.buildings = JSON.parse(before).buildings;
      window.__landmarkBoot.applies.push({ applied:result, onlyLedger:JSON.stringify(after) === before,
        rng:rng === FB.getRngState(), uid:uid === FB.getUidCounter(), landmarks:landmarks(s) });
      return result;
    };
    ['ensurePopulationState', 'ensureMarket', 'treasuryInitialize'].forEach(function (key) {
      const original = FB[key];
      FB[key] = function (s) {
        if (s && s.start && s.start.id === worldId && !window.__landmarkBoot.projections.some(function (row) {
          return row.key === key;
        })) {
          window.__landmarkBoot.projections.push({ key:key, marker:!!s.openingLandmarkState,
            landmarks:landmarks(s) });
        }
        return original.apply(this, arguments);
      };
    });
  }, worldId);
}

async function openWorld(page, info, mod, worldId) {
  await openGameWithMods(page, info, [mod]);
  await page.waitForFunction(function (id) {
    return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks[id];
  }, worldId);
  await watchOpening(page, worldId);
}

async function startHousehold(page, code) {
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () { FB.game.setPaused(true); });
}

async function startObserver(page, id) {
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      FB.activateBookmark(id, null, function (error) {
        if (error) { reject(error); return; }
        FB.game.pending = { seed:'LANDMARKS-OBSERVER', bookmarkId:id };
        if (FB.game.startObserve() === false) { reject(new Error('Observer start rejected.')); return; }
        FB.game.setPaused(true); resolve();
      });
    });
  }, id);
}

test('both JSON worlds validate and malformed opening landmark lists are refused without side effects',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (mods) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const valid = mods.map(function (mod) { return FB.mods.validate(mod); });
      function harbour(change) {
        const candidate = JSON.parse(JSON.stringify(mods[0]));
        change(candidate, candidate.bookmarks.lm_harbour);
        return FB.mods.validate(candidate).join('\n');
      }
      const light = { buildingId:'lm_harbour_light', condition:'standing' };
      const faults = [
        harbour(function (m, bm) { bm.openingLandmarks = {}; }),
        harbour(function (m, bm) { bm.openingLandmarks = [null]; }),
        harbour(function (m, bm) { bm.openingLandmarks = [{ buildingId:'lm_harbour_light' }]; }),
        harbour(function (m, bm) { bm.openingLandmarks = [Object.assign({}, light, { condition:'unfinished' })]; }),
        harbour(function (m, bm) { bm.openingLandmarks = [Object.assign({}, light, { siteId:'lm_port_mole' })]; }),
        harbour(function (m, bm) { bm.openingLandmarks = [{ buildingId:'lm_missing', condition:'standing' }]; }),
        harbour(function (m, bm) { bm.openingLandmarks = [{ buildingId:FB.fortificationBuildingId(), condition:'standing' }]; }),
        harbour(function (m, bm) { bm.openingLandmarks = [light, Object.assign({}, light, { condition:'ruined' })]; }),
        harbour(function (m) { m.buildings.lm_harbour_abbey.landmark.county = 'lm_elsewhere'; }),
        harbour(function (m) { m.buildings.lm_harbour_light.landmark.settlement = 'lm_cliff_hall'; }),
        harbour(function (m, bm) {
          bm.openingInfrastructure = { version:1, placements:[{ countyId:'lm_port', siteId:'lm_port_mole',
            buildingId:'lm_harbour_light', condition:'standing' }] };
        }),
        harbour(function (m, bm) {
          bm.openingLandmarks = [];
          for (let i = 0; i < 257; i++) bm.openingLandmarks.push(light);
        })
      ];
      // Each world revision reviews its own list: only the revision whose
      // declared works already place the bridge is refused.
      const revised = JSON.parse(JSON.stringify(mods[1]));
      revised.bookmarks.lm_valley.revisions.works.openingInfrastructure.placements.push({
        countyId:'lm_ford', siteId:'lm_ford_bridge', buildingId:'lm_valley_bridge', condition:'standing' });
      const overlap = FB.mods.validate(revised).join('\n');
      return { valid:valid, faults:faults, overlap:overlap,
        overlapCount:overlap.split('openingLandmarks: ').length - 1,
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    }, [harbour, valley]);
    expect(result.valid).toEqual([[], []]);
    [
      'openingLandmarks: must be a list of at most 256 records.',
      'openingLandmarks: entry 0 requires exactly buildingId and a standing or ruined condition.',
      'openingLandmarks: entry 0 requires exactly buildingId and a standing or ruined condition.',
      'openingLandmarks: entry 0 requires exactly buildingId and a standing or ruined condition.',
      'openingLandmarks: entry 0 requires exactly buildingId and a standing or ruined condition.',
      'openingLandmarks: entry 0 has an unknown buildingId.',
      'openingLandmarks: entry 0 must name a landmark building.',
      'openingLandmarks: entry 1 repeats a landmark; only one can exist in the world.',
      'openingLandmarks: entry 1 names a landmark whose county is not an inhabited county of this world.',
      'openingLandmarks: entry 0 names a landmark whose settlement is not a curated site of its county in this world.',
      'openingLandmarks: entry 0 names a building that openingInfrastructure already places.',
      'openingLandmarks: must be a list of at most 256 records.'
    ].forEach(function (expected, index) {
      expect(result.faults[index], 'variant ' + index).toContain('Bookmark lm_harbour: ' + expected);
    });
    expect(result.overlap).toContain(
      'Bookmark lm_valley: openingLandmarks: entry 1 names a building that openingInfrastructure already places.');
    expect(result.overlapCount).toBe(1);
    expect(result.pure).toBe(true);
  });

test('a household start opens the harbour with one standing and one ruined landmark beside its inferred fort',
  async function ({ page }, info) {
    await openWorld(page, info, harbour, 'lm_harbour');
    await startHousehold(page, 'LANDMARKS-lm_harbour-lm_harbour_household-lm_reach-m-Review-standard');
    const result = await page.evaluate(function () {
      const s = FB.state, fortId = FB.fortificationBuildingId();
      const initial = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const repeated = window.__initializeOpeningLandmarks(s);
      return {
        boot:window.__landmarkBoot, buildings:s.buildings, marker:s.openingLandmarkState,
        compiled:FB.compileOpeningLandmarks(FB.campaignBookmark(s)),
        repeated:repeated,
        unchanged:initial === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter(),
        forts:(s.buildings.lm_port || []).filter(function (r) { return r.id === fortId && r.s === 0 && !r.ruined; }).length,
        fort:!!FB.fortAt(s, 'lm_port'), migration:s.fortMigration, inventory:s.openingInfrastructureState,
        copies:[FB.buildingWorldCount(s, 'lm_harbour_light'), FB.buildingWorldCount(s, 'lm_harbour_abbey')],
        secondCopy:FB.buildingLandmarkStatus(s, 'lm_port', 1, 'lm_harbour_light').code,
        dev:[s.dev.lm_port, s.dev.lm_cliff],
        news:JSON.stringify(s.log).indexOf('landmark_completed') < 0,
        review:FBDATA.techImpactReviews.features.opening_landmarks.mode
      };
    });
    const both = ['lm_cliff:lm_harbour_abbey', 'lm_port:lm_harbour_light'];
    expect(result.boot.applies).toEqual([{ applied:true, onlyLedger:true, rng:true, uid:true, landmarks:both }]);
    expect(result.boot.projections.map(function (row) { return row.key; }).sort())
      .toEqual(['ensureMarket', 'ensurePopulationState', 'treasuryInitialize']);
    result.boot.projections.forEach(function (row) { expect(row).toMatchObject({ marker:true, landmarks:both }); });
    expect(result.buildings.lm_port).toContainEqual({ s:1, id:'lm_harbour_light', devGranted:0 });
    expect(result.buildings.lm_cliff).toContainEqual({ s:0, id:'lm_harbour_abbey', devGranted:0, ruined:true });
    expect(result.marker).toEqual({ version:1, bookmarkId:'lm_harbour', revision:'baseline' });
    expect(result.compiled).toEqual({ explicit:true, errors:[], placements:[
      { countyId:'lm_port', buildingId:'lm_harbour_light', condition:'standing', siteId:'lm_port_mole' },
      { countyId:'lm_cliff', buildingId:'lm_harbour_abbey', condition:'ruined' }
    ] });
    // The legacy inferred capital fort is still there, beside the landmark.
    expect(result).toMatchObject({ repeated:false, unchanged:true, forts:1, fort:true, migration:1,
      copies:[1, 1], secondCopy:'copy', news:true, review:'none' });
    expect(result.inventory).toBeUndefined();
    // No construction award: authored development stays as declared.
    expect(result.dev).toEqual([4, 3]);

    // A matching save restores the same ledger and never replays the list.
    const saved = await page.evaluate(function () { return FB.save.serialize(); });
    await restoreBookmark(page, saved);
    expect(await page.evaluate(function () {
      return { buildings:FB.state.buildings, marker:FB.state.openingLandmarkState,
        applies:window.__landmarkBoot.applies.length };
    })).toEqual({ buildings:result.buildings, marker:result.marker, applies:1 });

    // A save from before the list (no marker, no landmark records) gains nothing.
    const older = await page.evaluate(function (text) {
      const save = JSON.parse(text);
      delete save.state.openingLandmarkState;
      Object.keys(save.state.buildings).forEach(function (pid) {
        save.state.buildings[pid] = save.state.buildings[pid].filter(function (r) {
          return !r || (r.id !== 'lm_harbour_light' && r.id !== 'lm_harbour_abbey');
        });
      });
      return JSON.stringify(save);
    }, saved);
    await restoreBookmark(page, older);
    expect(await page.evaluate(function () {
      const s = FB.state;
      return { marker:s.openingLandmarkState, applies:window.__landmarkBoot.applies.length,
        copies:[FB.buildingWorldCount(s, 'lm_harbour_light'), FB.buildingWorldCount(s, 'lm_harbour_abbey')],
        fort:!!FB.fortAt(s, 'lm_port') };
    })).toEqual({ marker:undefined, applies:1, copies:[0, 0], fort:true });
  });

test('observer boot places the valley landmarks beside its declared works, and its baseline revision keeps the inferred fort',
  async function ({ page }, info) {
    await openWorld(page, info, valley, 'lm_valley');
    await startObserver(page, 'lm_valley');
    const works = await page.evaluate(function () {
      const s = FB.state;
      return { boot:JSON.parse(JSON.stringify(window.__landmarkBoot)), buildings:s.buildings,
        marker:s.openingLandmarkState, inventory:s.openingInfrastructureState, migration:s.fortMigration,
        save:FB.save.serialize() };
    });
    const both = ['lm_ford:lm_valley_bridge', 'lm_heights:lm_valley_shrine'];
    expect(works.boot.applies).toEqual([{ applied:true, onlyLedger:true, rng:true, uid:true, landmarks:both }]);
    expect(works.boot.projections).toHaveLength(3);
    works.boot.projections.forEach(function (row) { expect(row).toMatchObject({ marker:true, landmarks:both }); });
    // Each declared building is placed once: the works first, then the landmarks.
    expect(works.buildings).toEqual({
      lm_ford:[{ s:0, id:'walls', devGranted:0, level:1 }, { s:1, id:'lm_valley_bridge', devGranted:0 }],
      lm_heights:[{ s:0, id:'lm_valley_shrine', devGranted:0, ruined:true }],
      lm_meadow:[{ s:0, id:'lm_valley_mill', devGranted:0 }]
    });
    expect(works.marker).toEqual({ version:1, bookmarkId:'lm_valley', revision:'works' });
    expect(works.inventory).toEqual({ version:1, explicit:true, bookmarkId:'lm_valley', revision:'works' });
    expect(works.migration).toBeUndefined();

    await restoreBookmark(page, works.save);
    expect(await page.evaluate(function () {
      return { buildings:FB.state.buildings, marker:FB.state.openingLandmarkState,
        inventory:FB.state.openingInfrastructureState, applies:window.__landmarkBoot.applies.length };
    })).toEqual({ buildings:works.buildings, marker:works.marker, inventory:works.inventory, applies:1 });

    // The baseline revision declares no works: the capital keeps its inferred
    // fort and the same landmarks still stand, stamped with that revision.
    await page.evaluate(function () { FBDATA.bookmarks.lm_valley.revision = 'baseline'; });
    await startObserver(page, 'lm_valley');
    const baseline = await page.evaluate(function () {
      const s = FB.state, fortId = FB.fortificationBuildingId();
      return { apply:window.__landmarkBoot.applies[1], marker:s.openingLandmarkState,
        inventory:s.openingInfrastructureState, migration:s.fortMigration,
        fort:(s.buildings.lm_ford || []).filter(function (r) { return r.id === fortId && r.s === 0; }).length,
        bridge:s.buildings.lm_ford.filter(function (r) { return r.id === 'lm_valley_bridge'; }),
        heights:s.buildings.lm_heights, meadow:(s.buildings.lm_meadow || []).length };
    });
    expect(baseline).toEqual({
      apply:{ applied:true, onlyLedger:true, rng:true, uid:true, landmarks:both },
      marker:{ version:1, bookmarkId:'lm_valley', revision:'baseline' },
      inventory:undefined, migration:1, fort:1,
      bridge:[{ s:1, id:'lm_valley_bridge', devGranted:0 }],
      heights:[{ s:0, id:'lm_valley_shrine', devGranted:0, ruined:true }], meadow:0
    });
  });

test('bundled worlds declare opening landmarks only in their fresh revision and a retained world start is unchanged by the step',
  async function ({ page }, info) {
    await openGame(page, info);
    const catalogue = await page.evaluate(function (ids) {
      return ids.map(function (id) {
        const worlds = FBDATA.bookmarks[id] ? FB.bookmarkRevisions(id) : [];
        const fresh = FBDATA.bookmarks[id] ? FBDATA.bookmarks[id].revision || 'baseline' : null;
        return { id:id, revisions:worlds.length, fresh:fresh, declared:worlds.filter(function (world) {
          const plan = FB.compileOpeningLandmarks(world);
          return world.openingLandmarks !== undefined || plan.explicit || plan.placements.length;
        }).map(function (world) { return world.revision || 'baseline'; }) };
      });
    }, BOOKMARK_IDS);
    // Only the fresh revision of each date lists its landmarks (landmarks-at-start.spec.js
    // checks each list); every retained revision still declares none.
    catalogue.forEach(function (row) {
      expect(row.revisions, row.id + ' revisions').toBeGreaterThan(0);
      expect(row.declared, row.id + ' opening landmarks').toEqual([row.fresh]);
    });
    // The released 867 baseline keeps no list, so its start is unchanged by the step.
    await page.evaluate(function () { FBDATA.bookmarks['867'].revision = 'baseline'; });
    await watchOpening(page, '867');
    await startDeterministicGame(page);
    expect(await page.evaluate(function () {
      const s = FB.state, before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const again = window.__initializeOpeningLandmarks(s);
      return { start:s.start.id, revision:s.start.revision, applies:window.__landmarkBoot.applies,
        marker:s.openingLandmarkState, again:again,
        unchanged:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    })).toEqual({ start:'867', revision:'baseline', marker:undefined, again:false, unchanged:true,
      applies:[{ applied:false, onlyLedger:true, rng:true, uid:true, landmarks:[] }] });
  });
