'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/rise_insular.js',
  'index.html',
  'js/main.js',
  'js/model.js',
  'js/portrait.js',
  'js/save.js',
  'js/settlement.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'css/style.css',
  'data/bookmarks.js',
  'data/cultures.js',
  'data/starts.js',
  'data/settlements.js',
  'data/settlements_real.js'
]);

/* Quick Start plus birthplace settlement picking: the one-click curated lives,
   the two-stage custom picker (county, then settlement), and their ordinary
   start-code state. Authored per docs/designs/seeds.md; NOT run by the
   authoring agent (owner runs the harness). */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { unlockStartTier } = require('../support/game/start');

test.beforeEach(async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await unlockStartTier(page, 1);
});

test('New Game offers one quick start per headline date above the dated custom-start path',
  async function ({ page }) {
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await expect(page.locator('#bookmarks:not(.hidden)')).toBeVisible();
    await expect(page.getByRole('heading', {
      name:'Choose a Starting Date', exact:true
    })).toBeVisible();
    await expect(page.getByRole('heading', {
      name:'Quick Start', exact:true
    })).toBeVisible();
    await expect(page.locator('#quickstart-divider')).toHaveText('OR');
    const quickStarts = page.locator('#quickstartlist .quickstart-card');
    /* One life per headline date in date order, each at that date's lowest
       offered station. Dates not yet loaded render from manifest previews. */
    await expect(quickStarts).toHaveCount(6);
    expect(await quickStarts.evaluateAll(function (cards) {
      return cards.map(function (card) { return card.getAttribute('data-quick-start'); });
    })).toEqual(['flavia_476', 'zayd_634', 'bertrada_800', 'osric_867', 'wulfric_1066', 'ilona_1241']);
    expect(await quickStarts.locator('.quickstart-year').allTextContents())
      .toEqual(['476', '634', '800', '867', '1066', '1241']);
    expect(await quickStarts.locator('.quickstart-name').allTextContents())
      .toEqual(['Flavia', 'Zayd', 'Bertrada', 'Osric', 'Wulfric', 'Ilona']);
    expect(await quickStarts.locator('.quickstart-station').allTextContents())
      .toEqual(['Colonus', 'Freeholder', 'Serf', 'Serf', 'Serf', 'Serf']);
    expect(await quickStarts.locator('.quickstart-place').allTextContents())
      .toEqual(['Ravenna', 'Medina', 'Aachen', 'Barcelona', 'Lewes', 'Székesfehérvár']);
    // County, culture, faith and season stay in the accessible name only.
    await expect(quickStarts.nth(3)).not.toContainText('Latin Christianity');
    await expect(quickStarts.nth(3)).toHaveAccessibleName(
      /Quick Start as Osric, Serf in Barcelona, Barcelona, Iberian and Latin Christianity, Spring 867 AD/);
    await expect(quickStarts.nth(0)).toHaveAccessibleName(
      /Quick Start as Flavia, Colonus in Ravenna, Ravenna, Roman and Nicene Christianity, Spring 476 AD/);
    await expect(quickStarts.nth(1)).toHaveAccessibleName(
      /Zayd, Freeholder in Medina, Medina, Arab and Early Islamic community, Autumn 634 AD/);
    await expect(quickStarts.nth(4)).toHaveAccessibleName(
      /Wulfric, Serf in Lewes, Lewes, Anglo-Saxon and Latin Christianity/);
    for (let i = 0; i < 6; i++) {
      expect(await quickStarts.nth(i).locator('canvas').evaluate(function (canvas) {
        const pixels = canvas.getContext('2d').getImageData(
          0, 0, canvas.width, canvas.height).data;
        return Array.from(pixels).some(function (channel) { return channel !== 0; });
      })).toBe(true);
    }

    /* Date tiles show the year, season and name; the description waits
       for the beginning screen. */
    const viking = page.locator('#bookmarklist [data-bookmark="867"]');
    await expect(viking.locator('.bookmark-year')).toHaveText('867');
    await expect(viking.locator('.bookmark-season')).toHaveText('Spring');
    await expect(viking.locator('.bookmark-name')).toHaveText('The Viking Age');
    await expect(viking).toHaveAccessibleName('Spring 867: The Viking Age');
    await expect(viking).not.toContainText('raiders, caliphs');
    await expect(page.locator('#bookmarklist p')).toHaveCount(0);
    expect(await viking.locator('.bookmark-year').evaluate(function (year) {
      return getComputedStyle(year).fontSize;
    })).toBe('30px');
    await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
    expect(await page.evaluate(function () {
      return FB.game.pending && FB.game.pending.seed;
    })).toMatch(/^[A-Z0-9]+$/);

    await page.getByRole('button', {
      name:'Use a Seed or Start Code', exact:true
    }).click();
    await expect(page.getByRole('heading', {
      name:'Use a Seed or Start Code', exact:true
    })).toBeVisible();
    await expect(page.locator('#ng-seed')).toBeVisible();
    await page.getByRole('button', { name:'Close', exact:true }).click();
    await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
    await expect(page.locator('#bookmarks:not(.hidden)')).toBeVisible();
  });

test('Osric quick start creates an ordinary Barcelona Serf with a shareable origin',
  async function ({ page }) {
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('[data-quick-start="osric_867"]').click();
    await expect(page.getByRole('heading', {
      name:'Your Story Begins', exact:true
    })).toBeVisible({ timeout:30 * 1000 });
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const serf = FBDATA.startScenarios.filter(function (sc) {
        return sc.id === 'serf';
      })[0];
      return {
        bookmark:s.start.id, year:s.date.year, tier:s.player.tier,
        province:s.player.provinceId, homeSettlement:s.player.homeSettlement,
        site:FB.settlementsOf(s, s.player.provinceId)[s.player.homeSettlement].site,
        name:me.name, sex:me.sex, culture:me.culture, religion:me.religion,
        age:s.date.year - me.born, expectedAge:FBDATA.balance.startAge,
        gold:s.player.gold, expectedGold:serf.gold, health:me.health,
        founder:s.player.houseFounderId === me.id,
        parentCount:FB.parentsOf(s, me).length,
        quickStart:s.telemetry.quickStart, seed:s.seed,
        portraitProfile:me.portraitProfile
      };
    });
    expect(result).toMatchObject({
      bookmark:'867', year:867, tier:0, province:'barcelona',
      homeSettlement:0, site:'barcelona', name:'Osric', sex:'m',
      culture:'iberian', religion:'catholic', health:8,
      founder:true, parentCount:2, quickStart:'osric_867', portraitProfile:'osric',
      seed:expect.stringMatching(/^[A-Z0-9]+-867-serf-barcelona-m-Osric$/)
    });
    expect(result.age).toBe(result.expectedAge);
    expect(result.gold).toBe(result.expectedGold);
  });

test('Osric start-code replay and save restore retain his authored portrait',
  async function ({ page }) {
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.getByRole('button', { name:'Use a Seed or Start Code', exact:true }).click();
    await page.locator('#ng-seed').fill('OSRICFACE-867-serf-barcelona-m-Osric');
    await page.locator('#ng-seed').press('Enter');
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
    await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
    await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true }))
      .toBeVisible({ timeout:30 * 1000 });
    const saved = await page.evaluate(function () {
      const me = FB.state.chars[FB.state.player.charId];
      return {profile:me.portraitProfile, json:FB.save.serialize()};
    });
    expect(saved.profile).toBe('osric');
    await page.evaluate(function (json) {
      return new Promise(function (resolve, reject) {
        if (!FB.game.loadData(JSON.parse(json), resolve)) reject(new Error('Osric save rejected'));
      });
    }, saved.json);
    expect(await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const look = FB.characterLook(me, s.date.year, s);
      return {profile:me.portraitProfile,hair:look.hairStyle,beard:look.beardKind,headwear:look.headwear};
    })).toEqual({profile:'osric',hair:'longLoose',beard:'full',headwear:'none'});
  });

test('a quick start creates its authored Serf life in one selection',
  async function ({ page }) {
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('[data-quick-start="wulfric_1066"]').click();
    await expect(page.getByRole('heading', {
      name:'Your Story Begins', exact:true
    })).toBeVisible({ timeout:30 * 1000 });
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const family = FB.parentsOf(s, me).concat(FB.siblingsOf(s, me));
      return {
        bookmark:s.start.id,
        tier:s.player.tier,
        province:s.player.provinceId,
        homeSettlement:s.player.homeSettlement,
        homeName:FB.settlementsOf(s, s.player.provinceId)[
          s.player.homeSettlement].name,
        name:me.name,
        culture:me.culture,
        religion:me.religion,
        seed:s.seed,
        familyIds:family.map(function (c) { return c.id; }),
        familyStatuses:family.map(function (c) {
          return FB.characterStationName(s, c);
        }),
        familySexes:family.map(function (c) { return c.sex; })
      };
    });
    expect(result).toMatchObject({
      bookmark:'1066', tier:0, province:'lewes',
      homeName:'Lewes',
      name:'Wulfric', culture:'english', religion:'catholic',
      seed:expect.stringMatching(
        /^[A-Z0-9]+-1066-serf-lewes-m-Wulfric/)
    });
    expect(result.familyIds.length).toBeGreaterThan(2);
    // An English serf before 1067 reads the Anglo-Saxon rise path's rank words (6b68cf8d, 117733e8).
    expect(result.familyStatuses).toEqual(result.familySexes.map(function (sex) {
      return sex === 'f' ? 'Bondwoman' : 'Bondman';
    }));

    await page.evaluate(function () { FB.ui.showFamilyTree(); });
    await expect(page.getByRole('heading', { name:'The Family Tree' }))
      .toBeVisible();
    for (const id of result.familyIds) {
      await expect(page.locator('.family-tree-primary .ftchip[data-cid="' +
        id + '"]')).toHaveCount(1);
    }
  });

/* Title → New Game (fresh seed) → the 867 bookmark → Free Farmer → pick screen */
async function reachPickScreen(page) {
  await page.getByRole('button', { name: 'New Game', exact: true }).click();
  await expect(page.getByRole('heading', {
    name: 'Choose a Starting Date', exact: true
  }))
    .toBeVisible();
  await expect(page.locator('#bookmarks:not(.hidden)')).toBeVisible();
  await page.locator('#bookmarklist [data-bookmark="867"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name: /Free Farmer/ }).click();
  await expect(page.locator('#pickprov:not(.hidden)')).toBeVisible();
  await expect(page.locator('#pickprov > .hint')).toHaveText(
    'Tap a province on the map. Your culture and faith follow your homeland.');
}

/* Begin Your Story → intro modal → Begin (no orientation sheet anymore) */
async function beginAndDismiss(page) {
  await page.getByRole('button', { name: 'Begin Your Story', exact: true })
    .click({ timeout:30 * 1000 });
  await expect(page.locator('#game:not(.hidden)')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Story Begins', exact: true }))
    .toBeVisible();
  await page.getByRole('button', { name: 'Begin', exact: true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
}

test('campaign start paints its task and locks the character form before creating the life',
  async function ({ page }) {
    await reachPickScreen(page);
    await page.getByRole('button', { name:'Random Province', exact:true }).click();
    await expect.poll(function () {
      return page.evaluate(function () { return FB.game.pickStage; });
    }).toBe('settlement');
    await page.locator('#btn-pick-random').click();
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();

    const immediate = await page.evaluate(function () {
      document.getElementById('btn-cg-start').click();
      const controls = Array.from(document.querySelectorAll(
        '#chargen button, #chargen input, #chargen select'));
      return {
        busy:document.getElementById('chargen').getAttribute('aria-busy'),
        pending:document.getElementById('chargen').classList.contains('start-pending'),
        controlsLocked:controls.every(function (control) { return control.disabled; }),
        loading:!document.getElementById('loading').classList.contains('hidden'),
        message:document.getElementById('loadmsg').textContent,
        state:FB.state
      };
    });
    expect(immediate).toEqual({
      busy:'true', pending:true, controlsLocked:true, loading:true,message:'Creating campaign…',state:null
    });

    await expect(page.locator('#game:not(.hidden)')).toBeVisible();
    await expect(page.locator('#chargen')).toHaveAttribute('aria-busy', 'false');
    await page.getByRole('button', { name:'Begin', exact:true }).click();
    await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  });

test('a selected settlement becomes the birthplace and lands in state and the start code',
  async function ({ page }) {
    await reachPickScreen(page);

    // county stage → settlement stage
    await page.getByRole('button', { name: 'Random Province', exact: true }).click();
    await expect.poll(function () {
      return page.evaluate(function () { return FB.game.pickStage; });
    }).toBe('settlement');

    // the compact select lists exactly the settlements visible at the start
    const wanted = await page.evaluate(function () {
      return FB.settlementsOf(null, FB.game.pending.provinceId)
        .map(function (st) { return st.name; });
    });
    expect(wanted.length).toBeGreaterThan(1);
    const select = page.locator('#pick-settlement');
    await expect(select.locator('option')).toHaveCount(wanted.length);
    await expect(select.locator('option').first()).toContainText(wanted[0]);
    await expect(select.locator('option').first()).toContainText('County seat');
    await expect(select).toHaveValue('0');
    await expect(page.locator('#pickinfo')).not.toContainText('Now tap');
    await expect(page.locator('#pickinfo')).not.toContainText('—');
    await expect(page.locator('#pickinfo .pick-location-title'))
      .toHaveCSS('font-size', '19px');
    await expect(page.locator('#btn-pick-random')).toHaveText('Continue');

    // select the second settlement, then commit it with Continue
    const pid = await page.evaluate(function () {
      return FB.game.pending.provinceId;
    });
    await select.selectOption('1');
    expect(await page.evaluate(function () {
      return FB.game.pending.settlementIdx;
    })).toBe(1);
    await expect(page.locator('#pickprov:not(.hidden)')).toBeVisible();
    await page.locator('#btn-pick-random').click();
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
    expect(await page.evaluate(function () {
      return FB.game.pending.settlementIdx;
    })).toBe(1);

    // Back to the same county preserves the explicit dropdown choice.
    await page.locator('#btn-cg-back').click();
    await expect(page.locator('#pick-settlement')).toHaveValue('1');
    await page.locator('#btn-pick-random').click();
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();

    await beginAndDismiss(page);
    const after = await page.evaluate(function () {
      return {
        provinceId: FB.state.player.provinceId,
        homeSettlement: FB.state.player.homeSettlement,
        plotSettlement: FB.state.player.landPlots[0].settlement,
        seedParts: FB.state.seed.split('-')
      };
    });
    expect(after.provinceId).toBe(pid);
    expect(after.homeSettlement).toBe(1);
    expect(after.plotSettlement).toBe(1);
    // the eighth start-code part spells the slot behind an explicit preset part
    expect(after.seedParts).toHaveLength(8);
    expect(after.seedParts[6]).toBe('standard');
    expect(after.seedParts[7]).toBe('1');
  });

test('find location chooses an exact county or settlement as the pending birthplace',
  async function ({ page }) {
    await reachPickScreen(page);

    await page.locator('#btn-find').click();
    const input = page.locator('#map-finder-input');
    await input.fill('Winchester');
    await page.locator('.map-finder-item').filter({
      has:page.locator('.map-finder-type', { hasText:'County' })
    }).first().click();

    await expect(page.locator('#map-finder')).toBeHidden();
    await expect(page.locator('#pick-settlement')).toHaveValue('0');
    expect(await page.evaluate(function () {
      return {
        provinceId:FB.game.pending.provinceId,
        settlementIdx:FB.game.pending.settlementIdx,
        stage:FB.game.pickStage
      };
    })).toEqual({ provinceId:'winchester', settlementIdx:0, stage:'settlement' });

    await page.locator('#btn-pick-back').click();
    const candidates = await page.evaluate(function () {
      const counts = {};
      FB.world.sites.forEach(function (site) {
        counts[site.name] = (counts[site.name] || 0) + 1;
      });
      function firstSite(visible) {
        return FB.world.sites.filter(function (site) {
          const pr = FB.world.byId[site.pid];
          const isVisible = site.index < FB.settlementVisibleCount(null, site.pid);
          return site.index > 0 && pr && !pr.wasteland &&
            isVisible === visible && counts[site.name] === 1;
        }).map(function (site) {
          return { name:site.name, pid:site.pid, index:site.index };
        })[0];
      }
      return { visible:firstSite(true), hidden:firstSite(false) };
    });
    expect(candidates.visible).toBeTruthy();
    expect(candidates.hidden).toBeTruthy();

    await page.locator('#btn-find').click();
    await input.fill(candidates.hidden.name);
    await expect(page.locator('.map-finder-item').filter({
      has:page.locator('.map-finder-type', { hasText:'Settlement' })
    }).filter({ hasText:candidates.hidden.name })).toHaveCount(0);

    const wanted = candidates.visible;
    await input.fill(wanted.name);
    await page.locator('.map-finder-item').filter({
      has:page.locator('.map-finder-type', { hasText:'Settlement' })
    }).filter({ hasText:wanted.name }).first().click();

    await expect(page.locator('#map-finder')).toBeHidden();
    await expect(page.locator('#pick-settlement')).toHaveValue(String(wanted.index));
    expect(await page.evaluate(function () {
      return {
        provinceId:FB.game.pending.provinceId,
        settlementIdx:FB.game.pending.settlementIdx,
        stage:FB.game.pickStage
      };
    })).toEqual({
      provinceId:wanted.pid,
      settlementIdx:wanted.index,
      stage:'settlement'
    });
  });

test('Back walks the stages and the county seat remains the default start',
  async function ({ page }) {
    await reachPickScreen(page);
    await page.getByRole('button', { name: 'Random Province', exact: true }).click();
    await expect.poll(function () {
      return page.evaluate(function () { return FB.game.pickStage; });
    }).toBe('settlement');

    // Back from the settlement stage returns to the province stage
    await page.locator('#btn-pick-back').click();
    await expect(page.locator('#pickinfo'))
      .toContainText('No province chosen yet');
    await expect(page.locator('#btn-pick-random'))
      .toHaveText('Random Province');
    expect(await page.evaluate(function () {
      return FB.game.pickStage + '/' + String(FB.game.pending.provinceId);
    })).toBe('province/null');

    // picking again and taking the county seat keeps the long-standing default
    await page.getByRole('button', { name: 'Random Province', exact: true }).click();
    await expect.poll(function () {
      return page.evaluate(function () { return FB.game.pickStage; });
    }).toBe('settlement');
    await expect(page.locator('#pick-settlement')).toHaveValue('0');
    await page.locator('#btn-pick-random').click(); // Continue with county seat
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
    expect(await page.evaluate(function () {
      return FB.game.pending.settlementIdx;
    })).toBe(0);

    await beginAndDismiss(page);
    const after = await page.evaluate(function () {
      return {
        homeSettlement: FB.state.player.homeSettlement,
        plotSettlement: FB.state.player.landPlots[0].settlement,
        seedParts: FB.state.seed.split('-').length
      };
    });
    expect(after.homeSettlement).toBe(0);
    expect(after.plotSettlement).toBe(0);
    expect(after.seedParts).toBe(6); // old six-part spelling is unchanged
  });

test('a start code carries the birthplace settlement',
  async function ({ page }) {
    const code = 'CADENCE-867-farmer-london-f-Ada-standard-1';
    await page.getByRole('button', { name: 'New Game', exact: true }).click();
    await page.locator('#btn-bm-seed').click();
    const seedInput = page.locator('#ng-seed');
    await seedInput.fill(code);
    await seedInput.press('Enter');
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
    await expect(page.locator('#cg-name')).toHaveValue('Ada');

    expect(await page.evaluate(function () {
      return FB.game.pending.settlementIdx;
    })).toBe(1);

    await beginAndDismiss(page);
    // the stored code round-trips exactly what was pasted
    expect(await page.evaluate(function () { return FB.state.seed; })).toBe(code);
    expect(await page.evaluate(function () {
      return FB.state.player.homeSettlement;
    })).toBe(1);
  });

test('a start code with an oversized settlement slot clamps instead of failing',
  async function ({ page }) {
    await page.getByRole('button', { name: 'New Game', exact: true }).click();
    await page.locator('#btn-bm-seed').click();
    const seedInput = page.locator('#ng-seed');
    await seedInput.fill('CADENCE-867-farmer-london-f-Ada-standard-99');
    await seedInput.press('Enter');
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
    const wanted = await page.evaluate(function () {
      return FB.settlementVisibleCount(null, 'london') - 1;
    });
    expect(await page.evaluate(function () {
      return FB.game.pending.settlementIdx;
    })).toBe(wanted);
  });

test('a start code with a malformed settlement part is rejected',
  async function ({ page }) {
    await page.getByRole('button', { name: 'New Game', exact: true }).click();
    await page.locator('#btn-bm-seed').click();
    const seedInput = page.locator('#ng-seed');
    await seedInput.fill('CADENCE-867-farmer-london-f-Ada-standard-x');
    await seedInput.press('Enter');
    await expect(page.locator('#ng-seed-err')).toContainText('doesn’t parse');
    await expect(page.locator('#chargen:not(.hidden)')).toHaveCount(0);
  });
