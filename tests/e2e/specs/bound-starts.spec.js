'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/main.js', 'js/starts.js', 'js/mods.js', 'js/events.js', 'js/economy.js',
  'js/rise_paths.js', 'js/rise_freedom.js', 'js/station.js', 'js/systems.js', 'js/bookmark_composition.js',
  'data/starts.js', 'data/starts_451.js', 'data/starts_568.js', 'data/starts_634_ordinary.js',
  'data/economy.js', 'data/systems.js', 'data/cultures.js', 'data/map_data.js',
  'data/bookmark_493.js', 'data/bookmark_568.js', 'data/bookmark_634.js',
  'data/rise_byzantine.js', 'data/rise_insular.js', 'data/rise_islamic.js', 'data/rise_norse.js',
  'data/rise_slavic_baltic.js', 'data/rise_steppe.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const TOLL = fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/starts-bound-toll.json'), 'utf8');

const BOUND = [
  { year:'451', id:'gallic_colonus_451', counties:['arles'], archetype:'roman_gaul', way:null },
  { year:'493', id:'colonus_493', counties:['ancona', 'ravenna', 'roma', 'siracusa'],
    archetype:'roman_estate', way:null },
  { year:'568', id:'colonus_568', counties:['fayyum'], archetype:'roman_estate', way:'byzantine_provincial' },
  { year:'634', id:'colonus_634', counties:['palermo', 'siracusa'], archetype:'roman_estate', way:null }
];

// Rise paths whose households can take the medieval Serf start.
const SERF_PATHS = [
  'anglo_saxon', 'gaelic', 'brythonic', 'byzantine', 'byzantine_pronoia', 'byzantine_communities',
  'islamic_kin', 'islamic_clients', 'islamic_city', 'islamic_schools', 'islamic_communities',
  'norse_early_halls', 'norse_old_custom', 'norse_kings_men', 'slavic_old_custom', 'slavic_princes_men',
  'slavic_estates_towns', 'rus_old_custom', 'rus_boyar_service', 'baltic_hillforts',
  'finnic_hunting_grounds', 'baltic_finnic_christian', 'steppe_court_riders', 'steppe_river_herders',
  'steppe_magyar_estate', 'steppe_magyar_camp', 'steppe_turkic_grant', 'steppe_turkic_camp',
  'steppe_mongol_camp', 'steppe_khazar_household'
];

async function openChargen(page, code) {
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
}

async function beginStory(page) {
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  return page.locator('#genmodal .gm-body-text p').first();
}

BOUND.forEach(function (row) {
  test(row.id + ' opens with estate dues, a next rank and a way out of bondage', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, row.year, row.id);
    const result = await page.evaluate(function (id) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], bookmark = FB.activeBookmark;
      const scenario = FBDATA.startScenarios.filter(function (item) { return item.id === id; })[0];
      const tenure = FB.colonateTenure(s), owner = FB.colonatePossessor(s), climb = FB.risePaths.climb(s);
      const out = { tier:p.tier, career:me.career.profession, archetype:tenure.archetypeId,
        duties:tenure.duties.map(function (duty) { return duty.id; }), owner:owner.id !== p.charId,
        counties:bookmark.provinces.filter(function (province) {
          return FB.startProvinceAllowed(scenario, bookmark, province.id);
        }).map(function (province) { return province.id; }).sort(),
        way:FB.risePaths.idFor(s, me), next:climb.next,
        purchase:climb.routes.some(function (route) { return route.id === 'purchase'; }) };

      s.eventQueue = [];
      tenure.duties[0].nextDueTurn = s.turn;
      tenure.duties[1].nextDueTurn = s.turn + 90;
      FB.refreshSerfTenureDueCache(s, tenure);
      p.gold = 100;
      FB.tenureDay(s);
      const due = s.eventQueue.filter(function (item) { return item.id === 'colonus_crop_due'; });
      const event = FB.eventById('colonus_crop_due');
      out.asked = due.length;
      FB.resolveEventOption(s, event, event.options[1], due[0].ctx);
      out.paid = 100 - p.gold;

      FB.adjustStanding(s, { kind:'character', id:owner.id }, 50, 'fixture:consent');
      p.gold = 10000;
      FB.resolveSerfFreedom(s, { route:'purchase' });
      out.freed = [p.tier, p.tenure.status];
      return out;
    }, row.id);
    expect(result).toEqual({ tier:0, career:'colonus', archetype:row.archetype,
      duties:['estate_crop_share', 'estate_accounts'], owner:true, counties:row.counties,
      way:row.way, next:1, purchase:true, asked:1, paid:3, freed:[1, 'closed'] });
  });
});

test('the Serf start names the chosen community’s bound rank and opens with its words', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await openChargen(page, 'BOUNDSERF-867-serf-london-f-Edith');
  const station = page.locator('#cg-station');
  await expect(station).toHaveText('You begin as: Bondwoman');
  await page.locator('input[name="cg-sex"][value="m"]').check();
  await expect(station).toHaveText('You begin as: Bondman');
  await page.locator('input[name="cg-sex"][value="f"]').check();
  await expect(station).toHaveText('You begin as: Bondwoman');
  const intro = await beginStory(page);
  await expect(intro).toContainText('born into bondage in London');
  await expect(intro).toContainText('far below a free ceorl');
  await expect(intro).not.toContainText('a serf of');
  expect(await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId];
    return [FB.risePaths.idFor(s, me), FB.titleWordFor(s, 0), !!FB.activeSerfTenure(s)];
  })).toEqual(['anglo_saxon', 'Bondwoman', true]);
});

test('a Western household keeps the ordinary Serf text', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await openChargen(page, 'BOUNDSERF-867-serf-barcelona-m-Berenguer');
  await expect(page.locator('#cg-station')).toBeHidden();
  const intro = await beginStory(page);
  await expect(intro).toContainText('You are Berenguer, a serf of Barcelona.');
});

[
  { id:'osric_867', way:null, opening:'You are Osric, a serf of Barcelona.' },
  // This household is on a path with its own words; the Quick Start keeps the shared ones.
  { id:'ilona_1241', way:'steppe_magyar_estate', opening:'You are Ilona, a serf of ' }
].forEach(function (row) {
  test('the ' + row.id + ' Quick Start keeps its opening', async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.locator('#btn-newgame').click();
    await page.locator('[data-quick-start="' + row.id + '"]').click();
    await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true }))
      .toBeVisible({ timeout:30000 });
    const intro = page.locator('#genmodal .gm-body-text p').first();
    await expect(intro).toContainText(row.opening);
    await expect(intro).toContainText('unless you claw your way to something more.');
    expect(await page.evaluate(function () {
      const s = FB.state;
      return FB.risePaths.idFor(s, s.chars[s.player.charId]);
    })).toBe(row.way);
  });
});

test('each listed path has Serf text, and other communities have none', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (ids) {
    const serf = FBDATA.startScenarios.filter(function (item) { return item.id === 'serf'; })[0];
    const bookmark = FB.bookmark('867');
    function worded(culture, religion) {
      const id = FB.startPathId(serf, bookmark, { culture:culture, religion:religion });
      return id === null ? null : Object.prototype.hasOwnProperty.call(serf.pathIntros, id);
    }
    return {
      missing:ids.filter(function (id) {
        const text = serf.pathIntros[id];
        return !FBDATA.risePaths[id] || !text || text.indexOf('{name}') < 0 || text.indexOf('{province}') < 0;
      }),
      worded:[worded('norse', 'norse_pagan'), worded('slavic', 'slavic_pagan'), worded('greek', 'orthodox'),
        worded('arabic', 'sunni')],
      western:[worded('frankish', 'catholic'), worded('iberian', 'catholic')]
    };
  }, SERF_PATHS);
  expect(result).toEqual({ missing:[], worded:[true, true, true, true], western:[null, null] });
});

test('a JSON mod gives its own bound start words for each path', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, TOLL);
  await openChargen(page, 'BOUNDTOLL-867-toll_servant_867-london-f-Edith');
  await expect(page.locator('#cg-station')).toHaveText('You begin as: Bondwoman');
  const intro = await beginStory(page);
  await expect(intro).toContainText('born to the toll house of London');
});

test('malformed path text is refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (source) {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter(), out = { accepted:[] };
    function review(edit) {
      const mod = JSON.parse(source);
      edit(mod.startScenarios[0]);
      return FB.mods.validate(mod).join(' ');
    }
    out.valid = review(function () {});
    const changes = {
      unknownPath:function (start) { start.pathIntros.no_such_path = 'Text.'; },
      blankText:function (start) { start.pathIntros.anglo_saxon = '  '; },
      notText:function (start) { start.pathIntros.anglo_saxon = 5; },
      longText:function (start) { start.pathIntros.anglo_saxon = new Array(2002).join('a') + 'a'; },
      empty:function (start) { start.pathIntros = {}; },
      list:function (start) { start.pathIntros = ['anglo_saxon']; },
      freeStart:function (start) { start.tier = 1; }
    };
    Object.keys(changes).forEach(function (key) {
      if (review(changes[key]).indexOf('pathIntros') < 0) out.accepted.push(key);
    });
    out.pure = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
    return out;
  }, TOLL);
  expect(result).toEqual({ accepted:[], valid:'', pure:true });
});
