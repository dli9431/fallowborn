'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/building_profiles.js','js/building_profiles.js',
  'js/lordships.js',
  'data/actions.js',
  'js/actions.js',
  'js/fortifications.js',
  'js/events.js',
  'js/settlement.js',
  'js/technology.js',
  'js/world.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'data/map_data.js',
  'data/technology.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test('ruin repairs reuse the asset, restore effects, and never duplicate construction rewards', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, pid = s.player.provinceId, p = s.player;
    p.tier = 4; p.provs = [pid]; p.gold = 10000;
    FB.foundPlayerRealm(s);
    s.dev[pid] = 5;
    FBDATA.buildings.repair_test = {
      name:'Repair test', icon:'X', cost:100, dev:1, prestige:5, pop:5,
      upkeep:1, gold:2, requiresTech:'lime_mortar', maxCounty:1
    };
    s.buildings[pid] = [{ s:0, id:'repair_test', ruined:true, devGranted:1 }];
    FB.invalidateBuildingIndex(s, pid);
    FB.realmTechRecord(s, 'player').completed = [];
    const record = s.buildings[pid][0];
    const initial = FB.repairBuildingStatus(s, pid, 0, 'repair_test');
    const gold = p.gold, prestige = p.prestige, support = FB.countyPopularSupport(s, pid);
    const staleQuote = FB.repairBuilding(s, pid, 0, 'repair_test', initial.cost + 1);
    const repaired = FB.repairBuilding(s, pid, 0, 'repair_test', initial.cost);
    const reused = record === s.buildings[pid][0];
    const charged = gold - p.gold;
    const repeated = FB.repairBuilding(s, pid, 0, 'repair_test');
    const raidDev = s.dev[pid];
    const standing = FB.buildingCountIn(s, pid, 'repair_test', false);
    const demolished = FB.demolishBuilding(s, pid, 0, 'repair_test');
    const afterDemolition = s.dev[pid];
    // Repair bookkeeping survives ordinary save serialization.
    s.buildings = JSON.parse(JSON.stringify(s.buildings));
    FB.invalidateBuildingIndex(s, pid);
    const restored = FB.repairBuilding(s, pid, 0, 'repair_test');
    return { initialReady:initial.ready, initialCost:initial.cost, staleQuote:staleQuote,
      repaired:repaired, charged:charged, repeated:repeated, raidDev:raidDev,
      standing:standing, demolished:demolished, afterDemolition:afterDemolition,
      restored:restored, finalDev:s.dev[pid], records:s.buildings[pid].length,
      reused:reused,
      rewardsUnchanged:p.prestige === prestige && FB.countyPopularSupport(s, pid) === support,
      bonus:FB.buildingBonusAt(s, pid, 0, 'gold') };
  });
  expect(result.initialReady).toBe(true);
  expect(result.initialCost).toBeGreaterThan(0);
  expect(result.charged).toBe(result.initialCost);
  expect(result).toMatchObject({ staleQuote:false, repaired:true, repeated:false,
    raidDev:5, standing:1, demolished:true, afterDemolition:4, restored:true,
    finalDev:5, records:1, reused:true, rewardsUnchanged:true, bonus:2 });
});

test('repair review retains settlement position and rechecks money, authority and copy limits', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, pid = s.player.provinceId, p = s.player;
    const foreign = s.holder[pid] || s.owner[pid];
    p.tier = 4; p.provs = [pid]; p.gold = 10000;
    FB.foundPlayerRealm(s);
    FBDATA.buildings.repair_test = { name:'Repair test', icon:'X', cost:100, maxCounty:1 };
    s.buildings[pid] = [{ s:0, id:'repair_test', ruined:true }];
    FB.invalidateBuildingIndex(s, pid);
    const cost = FB.repairBuildingStatus(s, pid, 0, 'repair_test').cost;
    p.gold = 0;
    const poor = FB.repairBuilding(s, pid, 0, 'repair_test');
    p.gold = 10000; p.tier = 0;
    const serf = FB.repairBuilding(s, pid, 0, 'repair_test');
    p.tier = 4; s.holder[pid] = foreign;
    FB.invalidateRealmCache();
    const foreignHeld = FB.repairBuilding(s, pid, 0, 'repair_test');
    s.holder[pid] = 'player'; FB.invalidateRealmCache();
    s.buildings[pid].push({ s:1, id:'repair_test' });
    FB.invalidateBuildingIndex(s, pid);
    const capped = FB.repairBuilding(s, pid, 0, 'repair_test');
    s.buildings[pid].pop(); FB.invalidateBuildingIndex(s, pid);
    FB.ui.showSettlement(pid, 0);
    return { poor:poor, serf:serf, foreignHeld:foreignHeld, capped:capped,
      unspent:p.gold === 10000, ruined:s.buildings[pid][0].ruined, cost:cost };
  });
  expect(result).toMatchObject({ poor:false, serf:false, foreignHeld:false,
    capped:false, unspent:true, ruined:true });
  const repair = page.locator('[data-repair="repair_test"]');
  await expect(repair).toBeEnabled();
  await page.locator('[aria-controls="settcard-details-1"]').click();
  await page.evaluate(function () {
    document.getElementById('gm-body').scrollTop = 100;
  });
  await repair.scrollIntoViewIfNeeded();
  const originScroll = await page.evaluate(function () {
    return document.getElementById('gm-body').scrollTop;
  });
  await repair.click();
  await expect(page.locator('#building-repair-confirm')).toBeEnabled();
  await page.locator('#building-repair-back').click();
  await expect(repair).toBeFocused();
  await expect(page.locator('#settcard-details-1')).toBeVisible();
  expect(await page.evaluate(function () {
    return document.getElementById('gm-body').scrollTop;
  })).toBe(originScroll);
  await repair.click();
  await page.evaluate(function () { FB.state.player.gold = 0; });
  await page.locator('#building-repair-confirm').click();
  await expect(page.locator('#building-repair-confirm')).toBeDisabled();
  expect(await page.evaluate(function () {
    return FB.state.buildings[FB.state.player.provinceId][0].ruined;
  })).toBe(true);
});

test.use({
  viewport:{ width:390, height:844 },
  hasTouch:true
});

test('forming an independent count seeds building technology for empty settlements',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      s.player.tier = 4;
      s.player.liege = null;
      s.player.provs = [pid];
      s.player.gold = 1000;
      s.buildings[pid] = [];
      delete s.realms.player;
      delete s.realmTech.player;
      s.techSeeded = 1;

      FB.foundPlayerRealm(s);
      const settlements = FB.settlementsOf(s, pid);
      const options = settlements.map(function (settlement, index) {
        return FB.buildable(s, pid, index).map(function (entry) {
          return entry.id;
        });
      });
      FB.ui.showSettlement(pid, settlements.length - 1);
      return {
        effectiveRealm:FB.techRealmId(s),
        historicalSeeded:s.realmTech.player.historicalSeeded,
        templeKnown:FB.techRequirementMet(s, 'lime_mortar'),
        options:options
      };
    });

    expect(result.effectiveRealm).toBe('player');
    expect(result.historicalSeeded).toBe(1);
    expect(result.templeKnown).toBe(true);
    expect(result.options.length).toBeGreaterThan(1);
    for (const options of result.options) expect(options).toContain('temple');
    await expect(page.locator('#gm-raise')).toBeVisible();
  });

test('legacy numeric settlement indices stay visible and canonicalize on write',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      s.player.tier = 4;
      s.player.liege = null;
      s.player.provs = [pid];
      s.player.gold = 1000;
      delete s.realms.player;
      delete s.realmTech.player;
      FB.foundPlayerRealm(s);
      s.buildings[pid] = [{ s:'1', id:'mill' }];
      if (FB.invalidateBuildingIndex) FB.invalidateBuildingIndex(s, pid);

      const projected = FB.builtIn(s, pid);
      const duplicateBlocked = !FB.canBuildAt(s, pid, 1, 'mill');
      const raised = FB.build(s, pid, 0, 'temple');
      FB.ui.showSettlement(pid, 1);
      return {
        projectedSettlement:projected[0].s,
        duplicateBlocked:duplicateBlocked,
        raised:raised,
        storedSettlement:s.buildings[pid][0].s,
        storedType:typeof s.buildings[pid][0].s
      };
    });

    expect(result).toEqual({
      projectedSettlement:1,
      duplicateBlocked:true,
      raised:true,
      storedSettlement:1,
      storedType:'number'
    });
    await expect(page.locator('#gm-body')).toContainText('Watermill');
    await expect(page.locator('#gm-body')).not.toContainText('No buildings yet');
  });

test('raises buildings in two held counties from the narrow county ledger',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const counties = await page.evaluate(function () {
      const state = FB.state;
      const home = state.player.provinceId;
      const other = FB.world.provs.filter(function (province) {
        return !province.wasteland && province.id !== home;
      })[0].id;
      const record = FB.realmTechRecord(state);

      state.player.tier = 4;
      state.player.provs = [home, other];
      state.holder[home] = state.owner[home] = 'player';
      state.holder[other] = state.owner[other] = 'player';
      FB.foundPlayerRealm(state);
      FB.invalidateSettlementLordships(state);
      state.player.gold = 1000;
      state.dev[home] = 10;
      state.dev[other] = 10;
      for (const id in FBDATA.buildings) {
        const requirement = FBDATA.buildings[id].requiresTech;
        if (requirement && record.completed.indexOf(requirement) < 0) {
          record.completed.push(requirement);
        }
      }
      state.player.roleOrientationsSeen =
        state.player.roleOrientationsSeen || {};
      state.player.roleOrientationsSeen[
        'role-tier-' + state.player.tier] = 1;
      FB.ui.refresh();
      FB.ui.showBuildings();
      return {
        home:home,
        homeName:FB.world.byId[home].name,
        other:other,
        otherName:FB.world.byId[other].name
      };
    });

    await expect(page.getByRole('heading', { name: 'Build Where?', exact: true }))
      .toBeVisible();
    await page.locator('[data-bprov="' + counties.home + '"]').click();

    const picker = page.locator('#gm-building-county');
    await expect(picker).toBeVisible();
    await expect(picker.locator('option')).toHaveCount(2);
    await expect(picker).toHaveValue(counties.home);
    await expect(page.getByRole('heading', {
      name:'Building Works in ' + counties.homeName, exact:true
    })).toBeVisible();

    // compact cards: name, one-line effect, cost meta; audit table behind ?
    const millWorkCard = page.locator('#gm-body .settcard', {
      hasText:'Watermill' });
    await expect(millWorkCard).toHaveCount(1);
    await expect(millWorkCard.locator('.settcard-fx')).toContainText('+2');
    await expect(millWorkCard.locator('.settcard-meta'))
      .toContainText('built in this county');
    await expect(millWorkCard.locator('.settcard-meta')).toHaveCSS('font-style', 'normal');
    await expect(millWorkCard.locator('.settcard-meta')).toHaveCSS('font-weight', '400');
    await expect(millWorkCard.locator('.settcard-fx')).toHaveCSS('font-weight', '400');
    await expect(millWorkCard.locator('.settcard-meta')).toHaveCSS('white-space', 'pre-line');
    const workDetails = millWorkCard.locator('.settcard-details');
    await expect(workDetails).toBeHidden();
    const workInfo = millWorkCard.locator('.settcard-info');
    await workInfo.click();
    await expect(workDetails).toBeVisible();
    await expect(workDetails).toContainText('Grinds the valley');
    await workInfo.click();
    await expect(workDetails).toBeHidden();

    // the raise control is a primary button inside the card
    const workRaise = millWorkCard.locator(
      'button.settcard-raise[data-bquick="mill"]');
    await expect(workRaise).toBeEnabled();
    const compactAlignment = await millWorkCard.evaluate(function (card) {
      const info = card.querySelector('.settcard-info').getBoundingClientRect();
      const raise = card.querySelector('.settcard-raise').getBoundingClientRect();
      return {
        top:Math.abs(info.top - raise.top),
        bottom:Math.abs(info.bottom - raise.bottom),
        infoHeight:info.height,
        raiseHeight:raise.height
      };
    });
    expect(compactAlignment.top).toBeLessThanOrEqual(1);
    expect(compactAlignment.bottom).toBeLessThanOrEqual(1);
    expect(compactAlignment.infoHeight).toBe(48);
    expect(compactAlignment.raiseHeight).toBe(48);

    await picker.selectOption(counties.other);
    await expect(picker).toHaveValue(counties.other);
    await expect(page.getByRole('heading', {
      name:'Building Works in ' + counties.otherName, exact:true
    })).toBeVisible();
    await page.locator('[data-bquick="mill"]').click();

    await expect.poll(function () {
      return page.evaluate(function (pid) {
        return FB.builtIn(FB.state, pid).filter(function (entry) {
          return entry.id === 'mill' && !entry.ruined;
        }).length;
      }, counties.other);
    }).toBe(1);

    await picker.selectOption(counties.home);
    await expect(picker).toHaveValue(counties.home);
    await page.locator('[data-bquick="mill"]').click();

    const built = await page.evaluate(function (ids) {
      return {
        home:FB.builtIn(FB.state, ids.home).filter(function (entry) {
          return entry.id === 'mill' && !entry.ruined;
        }).length,
        other:FB.builtIn(FB.state, ids.other).filter(function (entry) {
          return entry.id === 'mill' && !entry.ruined;
        }).length
      };
    }, counties);
    expect(built).toEqual({ home:1, other:1 });
  });

test('deeds building summary lists the held settlements with buildings and counts the others',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const names = await page.evaluate(function () {
      const state = FB.state;
      const home = state.player.provinceId;
      const other = FB.world.provs.filter(function (province) {
        return !province.wasteland && province.id !== home;
      })[0].id;

      state.player.tier = 4;
      state.player.liege = null;
      state.player.provs = [home, other];
      FB.foundPlayerRealm(state);
      state.buildings = state.buildings || {};
      state.buildings[home] = [
        { s:0, id:'mill' }, { s:0, id:'mill' }, { s:0, id:'granary' }
      ];
      state.buildings[other] = [
        { s:0, id:'mill', ruined:true }, { s:0, id:'market' }
      ];
      // One held landmark: named on its own row, never a column or a count.
      state.buildings[other].push({ s:0, id:'hagia_sophia' });
      const record = FB.realmTechRecord(state);
      for (const id in FBDATA.buildings) {
        const requirement = FBDATA.buildings[id].requiresTech;
        if (requirement && record.completed.indexOf(requirement) < 0) {
          record.completed.push(requirement);
        }
      }
      state.player.roleOrientationsSeen =
        state.player.roleOrientationsSeen || {};
      state.player.roleOrientationsSeen[
        'role-tier-' + state.player.tier] = 1;
      FB.ui.refresh();
      return {
        home:FB.world.byId[home].name,
        held:FB.directSettlements(state).length, homeId:home,
        other:FB.world.byId[other].name,
        otherId:other,
        homeSettlement:FB.settlementsOf(state, home)[0].name
      };
    });

    await page.locator('#sidetabs [data-tab="actions"]').click();
    const grid = page.locator('#tab-actions .bldsummary .bldgrid');
    await expect(grid).toBeVisible();
    await expect(page.locator('#tab-actions')).toContainText('Settlements:');
    await expect(page.locator('#tab-actions')).not.toContainText('Direct settlements:');

    // Only actual assets contribute types, in data order. Ruins stay visible.
    const heads = grid.locator('.bldcell.bldcolhead');
    await expect(heads).toHaveCount(3);
    await expect(heads.nth(0)).toHaveText('Watermill');
    await expect(heads.nth(1)).toHaveText('Granary');
    await expect(heads.nth(2)).toHaveText('Market Square');

    // both counties appear as clickable name cells
    const countyCells = grid.locator('button.bldprov');
    await expect(countyCells).toHaveCount(2);
    expect(names.held).toBeGreaterThan(3);
    await expect(page.locator('#tab-actions .bldsummary .bldempty'))
      .toHaveText((names.held - 2) + ' other settlements have no buildings.');

    // Visible localized labels carry counts without requiring hover.
    const millPair = grid.locator('.bldstanding').filter({ hasText:'Watermill ×2' });
    await expect(millPair).toHaveCount(1);
    await expect(grid.locator('.bldruined')).toHaveText('Watermill ×1 (ruined)');
    await expect(grid.locator('.bldcell.bldmiss').filter({ hasText:'No Market Square' }))
      .toHaveCount(1);
    await expect(grid.locator('.bldcell.bldmiss').filter({ hasText:'No Watermill' }))
      .toHaveCount(0);
    await expect(grid.locator('.bldcell.bldmiss').filter({ hasText:'No Granary' }))
      .toHaveCount(1);
    await expect(grid.locator('.bldstanding').filter({ hasText:'Market Square ×1' }))
      .toHaveCount(1);

    // The landmark appears once, on its holder's row, with no count or No cell.
    await expect(grid.locator('.bldlandmark')).toHaveCount(1);
    await expect(grid.locator('[data-bldprov="' + names.otherId + '"][data-bldsett="0"] .bldlandmark'))
      .toHaveText('⛪ Hagia Sophia');
    await expect(grid).not.toContainText('No Hagia Sophia');
    await expect(grid).not.toContainText('Hagia Sophia ×');

    // clicking a county name opens its head settlement's sheet
    await grid.locator('[data-bldprov="' + names.homeId + '"][data-bldsett="0"]').click();
    await expect(page.locator('#gm-title')).toContainText(names.homeSettlement);
    await expect(page.locator('.settlement-context')).toContainText('held by you');
    await expect(page.locator('#gm-body')).toContainText('County development:');

    // development guidance uses the same mobile details disclosure as cards
    const developmentSummary = page.locator('.settlement-development-summary');
    const developmentDetails = page.locator('#settlement-development-details');
    const developmentInfo = developmentSummary.locator('.settcard-info');
    await expect(developmentDetails).toBeHidden();
    await expect(developmentInfo).toBeVisible();
    await developmentInfo.click();
    await expect(developmentDetails).toBeVisible();
    await expect(developmentDetails).toContainText('chronicle began');
    await developmentInfo.click();
    await expect(developmentDetails).toBeHidden();

    // each building card shows just a name and a one-line effect; the audit
    // table and description stay hidden behind the card's ? button
    const cards = page.locator('#gm-body .settcard').filter({
      has:page.locator('.settcard-details[id^="settcard-details-"]')
    });
    await expect(cards).toHaveCount(3);
    const millCard = cards.first();
    await expect(millCard.locator('b')).toContainText('Watermill');
    await expect(millCard.locator('.settcard-fx')).toContainText('+2');
    const details = millCard.locator('.settcard-details');
    await expect(details).toBeHidden();

    const infoBtn = millCard.locator('.settcard-info');
    await infoBtn.click();
    await expect(details).toBeVisible();
    await expect(details).toContainText('Grinds the valley');
    await expect(infoBtn).toHaveAttribute('aria-expanded', 'true');

    // demolish is an icon button inside the card, not a text button below it
    const demolish = millCard.locator(
      'button.sett-demolish[data-demolish="mill"]');
    await expect(demolish).toHaveCount(1);
    await expect(demolish).toHaveAttribute('aria-label', 'Demolish Watermill');
    await expect(demolish).toHaveText('🗑');

    // raise a building button sits near the top above the cards list
    const raiseBtn = page.locator('#gm-raise');
    await expect(raiseBtn).toBeVisible();

    // clicking raise opens the raise modal, and Back returns to this settlement sheet
    await raiseBtn.click();
    await expect(page.getByRole('heading', {
      name:'Raise a Building in ' + names.homeSettlement, exact:true
    })).toBeVisible();
    await page.locator('#gm-cancel').click();
    await expect(page.locator('#gm-title')).toContainText(names.homeSettlement);
  });

test('settlement modal keeps fort upgrades visible and siege details behind disclosure',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const setup = await page.evaluate(function () {
      const state = FB.state;
      const pid = state.player.provinceId;
      state.player.tier = 4;
      state.player.liege = null;
      state.player.provs = [pid];
      FB.foundPlayerRealm(state);
      /* the fort record IS the walls building entry; its level lives on the
         record itself, so reindex after the direct data write */
      state.buildings = state.buildings || {};
      state.buildings[pid] = [{ s: 0, id: 'walls', level: 2 }];
      FB.invalidateFortIndex();
      FB.ui.refresh();
      FB.ui.showSettlement(pid, 0);
      return {
        settlement: FB.settlementsOf(state, pid)[0].name
      };
    });

    await expect(page.locator('#gm-title')).toContainText(setup.settlement);

    // Upgrade requirements are visible without opening the supplementary siege details.
    const fortCard = page.locator('#gm-body .fort-asset-row');
    await expect(fortCard).toBeVisible();
    const fortDetails = fortCard.locator('.settcard-details');
    await expect(fortDetails).toBeHidden();
    await expect(fortCard.locator('.fort-detail')).toBeHidden();
    await expect(fortCard.locator('.fort-next-tier')).toBeVisible();
    await expect(fortCard.locator('[data-fort-tech="stone_castles"]')).toBeVisible();

    // Clicking ? reveals the supplementary siege burden.
    const fortInfo = fortCard.locator('.settcard-info');
    await fortInfo.click();
    await expect(fortDetails).toBeVisible();
    await expect(fortCard.locator('.fort-detail')).toContainText('Garrison and field-army burden');
    await expect(fortCard.locator('.fort-next-tier')).toContainText('Next:');
  });

test('raise a building modal shows existing buildings at top and highlighted cost atop each card',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const setup = await page.evaluate(function () {
      const state = FB.state;
      const pid = state.player.provinceId;
      state.player.tier = 4;
      state.player.provs = [pid];
      state.holder[pid] = state.owner[pid] = 'player';
      FB.foundPlayerRealm(state);
      FB.invalidateSettlementLordships(state);
      state.player.gold = 0; // every paid building is out of reach
      state.buildings = state.buildings || {};
      state.buildings[pid] = [{ s:0, id:'granary' }];
      const record = FB.realmTechRecord(state);
      for (const id in FBDATA.buildings) {
        const requirement = FBDATA.buildings[id].requiresTech;
        if (requirement && record.completed.indexOf(requirement) < 0) {
          record.completed.push(requirement);
        }
      }
      FB.ui.refresh();
      FB.ui.showBuildings(pid, 0);
      return {
        settlement:FB.settlementsOf(state, pid)[0].name
      };
    });

    await expect(page.getByRole('heading', {
      name:'Raise a Building in ' + setup.settlement, exact:true
    })).toBeVisible();

    // existing buildings occupying the settlement sit at the top of the modal body
    const occupyingHint = page.locator('#gm-body > p.hint').first();
    await expect(occupyingHint).toContainText('Already occupying ' + setup.settlement);
    await expect(occupyingHint).toContainText('Granary');

    // the list of cards follows the hint
    const firstCard = page.locator('#gm-body .gm-list .settcard').first();
    await expect(firstCard).toBeVisible();

    // cost meta sits above the effects line (.settcard-meta + .settcard-fx)
    await expect(firstCard.locator('.settcard-meta + .settcard-fx')).toHaveCount(1);
    await expect(firstCard.locator('.settcard-meta')).toContainText('gold');
    await expect(firstCard.locator('.settcard-meta')).toHaveClass(/unaffordable/);

    // card has the ? info button and the Raise button
    await expect(firstCard.locator('.settcard-info')).toBeVisible();
    await expect(firstCard.locator('.settcard-raise')).toBeVisible();
  });

test.describe('building ledger keyboard and tooltip access', function () {
  test.use({ viewport:{ width:1280, height:800 }, hasTouch:false });

  test('building cards display side tooltips on desktop without overflowing viewport',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await startDeterministicGame(page);

      await page.evaluate(function () {
        const state = FB.state;
        const pid = state.player.provinceId;
        state.player.tier = 4;
        state.player.provs = [pid];
        state.holder[pid] = state.owner[pid] = 'player';
        FB.foundPlayerRealm(state);
        FB.invalidateSettlementLordships(state);
        state.player.gold = 500;
        FB.ui.refresh();
        FB.ui.showBuildings(pid, 0);
      });

      const firstCard = page.locator('#gm-body .gm-list .settcard').first();
      await expect(firstCard).toBeVisible();
      /* one affordance per layout: on desktop the ? disclosure stays hidden
         and hovering the card opens the side tooltip */
      await expect(firstCard.locator('.settcard-info')).toBeHidden();
      await firstCard.hover();

      const tip = page.locator('#tooltip');
      await expect(tip).toBeVisible();

      const placement = await page.evaluate(function () {
        const tooltip = document.getElementById('tooltip');
        const card = document.querySelector('#gm-body .gm-list .settcard');
        const tooltipRect = tooltip.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        return {
          tipLeft:tooltipRect.left,
          tipRight:tooltipRect.right,
          tipBottom:tooltipRect.bottom,
          cardRight:cardRect.right,
          viewportHeight:window.innerHeight,
          viewportWidth:window.innerWidth
        };
      });

      expect(placement.tipBottom).toBeLessThanOrEqual(placement.viewportHeight - 7);
      if (placement.cardRight + 10 + 320 <= placement.viewportWidth - 8) {
        expect(placement.tipLeft).toBeGreaterThanOrEqual(placement.cardRight + 9);
      }
    });

  test('fort tooltip remains open on hover while upgrade requirements are accessible on the card',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await startDeterministicGame(page);

      const setup = await page.evaluate(function () {
        const state = FB.state;
        const pid = state.player.provinceId;
        state.player.tier = 4;
        /* the upgrade/tech actions render only for a county the player
           actually holds (fortProjectStatus's playerHolds gate) */
        state.player.liege = null;
        state.player.provs = [pid];
        FB.foundPlayerRealm(state);
        /* the fort record IS the walls building entry; its level lives on
           the record itself, so reindex after the direct data write */
        state.buildings = state.buildings || {};
        state.buildings[pid] = [{ s: 0, id: 'walls', level: 2 }];
        FB.invalidateFortIndex();
        FB.ui.refresh();
        FB.ui.showSettlement(pid, 0);
        return {
          settlement: FB.settlementsOf(state, pid)[0].name
        };
      });

      const fortCard = page.locator('#gm-body .fort-asset-row');
      await expect(fortCard).toBeVisible();
      await expect(fortCard.locator('.settcard-info')).toBeHidden();
      await fortCard.hover();

      const tip = page.locator('#tooltip');
      await expect(tip).toBeVisible();
      const widthBefore = await tip.evaluate(function (el) { return el.getBoundingClientRect().width; });

      // move mouse directly onto the tooltip - it remains visible, maintains stable width, and stays on-screen
      await tip.hover();
      await expect(tip).toBeVisible();
      const boundsAfter = await tip.evaluate(function (el) {
        const r = el.getBoundingClientRect();
        return { width: r.width, bottom: r.bottom, vh: window.innerHeight };
      });
      expect(boundsAfter.width).toBeCloseTo(widthBefore, 1);
      expect(boundsAfter.bottom).toBeLessThanOrEqual(boundsAfter.vh);

      // The technology requirement stays on the card face, outside the tooltip.
      const techBtn = fortCard.locator('button[data-fort-tech]');
      await expect(techBtn).toBeVisible();
      await techBtn.click();

      // tech modal opened (the level-2 fort's next tier needs Stone Castles)
      await expect(page.locator('#gm-title')).toContainText('Stone Castles');

      // clicking Back on the tech modal returns directly to the settlement sheet
      await page.locator('#tech-back').click();
      await expect(page.locator('#gm-title')).toContainText(setup.settlement);
    });

  test('tablet-width layouts swap the hover tooltip for the ? disclosure',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await startDeterministicGame(page);
      await page.setViewportSize({ width:1000, height:700 });

      await page.evaluate(function () {
        const state = FB.state;
        const pid = state.player.provinceId;
        state.player.tier = 4;
        state.player.provs = [pid];
        state.holder[pid] = state.owner[pid] = 'player';
        FB.foundPlayerRealm(state);
        FB.invalidateSettlementLordships(state);
        state.player.gold = 500;
        FB.ui.refresh();
        FB.ui.showBuildings(pid, 0);
      });

      const firstCard = page.locator('#gm-body .gm-list .settcard').first();
      await expect(firstCard).toBeVisible();
      const infoBtn = firstCard.locator('.settcard-info');
      await expect(infoBtn).toBeVisible();

      // the disclosure layout never opens the hover/focus side tooltip
      await firstCard.hover();
      await expect(page.locator('#tooltip')).toBeHidden();

      // the ? button toggles the same details inline instead
      await infoBtn.click();
      await expect(infoBtn).toHaveAttribute('aria-expanded', 'true');
      await expect(firstCard.locator('.settcard-details')).toBeVisible();
      await infoBtn.click();
      await expect(firstCard.locator('.settcard-details')).toBeHidden();
    });

  test('digit keys raise buildings from the compact ledger',
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await startDeterministicGame(page);

      await page.evaluate(function () {
        const state = FB.state;
        const pid = state.player.provinceId;
        state.player.tier = 4;
        state.player.liege = null;
        state.player.provs = [pid];
        FB.foundPlayerRealm(state);
        state.player.gold = 1000;
        state.dev[pid] = 10;
        const record = FB.realmTechRecord(state);
        for (const id in FBDATA.buildings) {
          const requirement = FBDATA.buildings[id].requiresTech;
          if (requirement && record.completed.indexOf(requirement) < 0) {
            record.completed.push(requirement);
          }
        }
        state.player.roleOrientationsSeen =
          state.player.roleOrientationsSeen || {};
        state.player.roleOrientationsSeen['role-tier-4'] = 1;
        FB.ui.refresh();
        FB.ui.showBuildings(pid);
      });
      await expect(page.getByRole('heading', { name:/Building Works/ }))
        .toBeVisible();

      // Building list entries remain keyboard accessible without positional shortcuts.
      const firstRaise = page.locator('#gm-body .settcard-raise').first();
      await expect(firstRaise.locator('.keyhint')).toHaveCount(0);

      // Focus and native activation select the first building.
      await firstRaise.focus();
      await page.keyboard.press('Enter');
      await expect.poll(function () {
        return page.evaluate(function () {
          return FB.buildingCountIn(FB.state, FB.state.player.provinceId,
            'mill', false);
        });
      }).toBe(1);
    });
});


test('building ledger shows remaining copies, shared limits and occupied ruins', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const setup = await page.evaluate(function () {
    const s = FB.state, pid = s.player.provinceId;
    s.player.tier = 4; s.player.provs = [pid]; s.player.gold = 10000;
    s.owner[pid] = 'player'; s.holder[pid] = 'player';
    FB.foundPlayerRealm(s);
    s.buildings[pid] = [];
    FBDATA.buildings.capacity_test = { name:'Capacity test', icon:'X', cost:1, maxCounty:2 };
    FBDATA.buildings.shared_test = { name:'Shared test', icon:'X', cost:1, maxDemesne:1 };
    FBDATA.buildings.ruin_test = { name:'Ruin test', icon:'X', cost:1 };
    const count = FB.settlementsOf(s, pid).length;
    for (let i = 0; i < count; i++) s.buildings[pid].push({ s:i, id:'ruin_test', ruined:true });
    FB.invalidateBuildingIndex(s, pid);
    FB.ui.showBuildings(pid);
    return { remaining:Math.min(2, count) };
  });
  const card = function (id) { return page.locator('.settcard').filter({ has:page.locator('[data-bquick="' + id + '"]') }); };
  await expect(card('capacity_test')).toContainText(setup.remaining + ' more can be raised now');
  await expect(card('capacity_test')).toContainText('County limit: 2');
  await expect(card('shared_test')).toContainText('1 more can be raised now');
  await expect(card('shared_test')).toContainText('Across your counties: 0/1');
  await page.locator('[data-bquick="shared_test"]').click();
  await expect(card('shared_test')).toContainText('0 more can be raised now');
  await expect(card('shared_test')).toContainText('Across your counties: 1/1');
  await expect(page.locator('[data-bquick="shared_test"]')).toBeDisabled();
  await expect(card('ruin_test')).toContainText('Every settlement already has this building or its ruins.');
  await expect(page.locator('[data-bquick="ruin_test"]')).toBeDisabled();
  const blockedCost = await page.evaluate(function () {
    return FB.T('{money:amount}', { amount:FB.buildCost(FB.state, FB.state.player.provinceId, 'ruin_test') });
  });
  await expect(card('ruin_test').locator('.settcard-meta')).toContainText(blockedCost);
  // The default filter hides the full building, keeps the card just raised
  // in view with its new limit, and All shows every locked entry again.
  await expect(card('ruin_test')).toHaveAttribute('data-building-reach', 'locked');
  await expect(card('ruin_test')).toBeHidden();
  await expect(card('shared_test')).toBeVisible();
  await expect(card('capacity_test')).toHaveAttribute('data-building-reach', 'ready');
  await expect(card('capacity_test')).toBeVisible();
  await page.locator('[data-building-filter="all"]').click();
  await expect(page.locator('[data-building-filter="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card('ruin_test')).toBeVisible();
  await expect(card('shared_test')).toBeVisible();

});


test('gentry promotion to baron grants no control over home-county buildings', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, pid = s.player.provinceId;
    FB.game.setPaused(true);
    s.player.provs = []; s.player.gold = 10000;
    FBDATA.buildings.authority_test = { name:'Authority test', icon:'X', cost:1 };
    s.buildings[pid] = [{ s:0, id:'mill' }];
    FB.invalidateBuildingIndex(s, pid);
    const holder = s.holder[pid] || s.owner[pid];
    const before = JSON.stringify([s.buildings, s.dev]);
    FB.setPlayerTier(s, 2);
    const gentry = FB.canBuildAt(s, pid, 0, 'authority_test');
    FB.setPlayerTier(s, 3);
    const gold = s.player.gold;
    const baron = FB.canBuildAt(s, pid, 0, 'authority_test');
    const build = FB.build(s, pid, 0, 'authority_test');
    const demolish = FB.demolishBuilding(s, pid, 0, 'mill');
    const automatic = FB.autoBuild(s);
    const deed = FB.listInstants(s, { deferEligibility:true }).some(function (entry) { return entry.a.id === 'build'; });
    FB.ui.showSettlement(pid, 0);
    const parent = document.getElementById('gm-body').innerHTML;
    FB.ui.showBuildings(pid, 0);
    return { gentry:gentry, baron:baron, build:build, demolish:demolish,
      automatic:automatic, deed:deed, counties:FB.buildingCounties(s),
      holderUnchanged:(s.holder[pid] || s.owner[pid]) === holder,
      goldUnchanged:s.player.gold === gold,
      assetsUnchanged:JSON.stringify([s.buildings, s.dev]) === before,
      retained:document.getElementById('gm-body').innerHTML === parent,
      fallback:FB.demesne(s).indexOf(pid) >= 0 };
  });
  expect(result).toEqual({ gentry:false, baron:false, build:false, demolish:false,
    automatic:false, deed:false, counties:[], holderUnchanged:true,
    goldUnchanged:true, assetsUnchanged:true, retained:true, fallback:true });
  await expect(page.locator('#gm-raise')).toHaveCount(0);
  await expect(page.locator('[data-demolish]')).toHaveCount(0);
});

test('building authority follows the direct holder and rejects stale county context', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, pid = s.player.provinceId;
    const formerHolder = s.holder[pid] || s.owner[pid];
    s.player.tier = 4; s.player.provs = [pid]; s.player.gold = 10000;
    FB.foundPlayerRealm(s);
    FBDATA.buildings.authority_test = { name:'Authority test', icon:'X', cost:1 };
    s.buildings[pid] = [];
    FB.invalidateBuildingIndex(s, pid);
    const allowed = FB.canBuildAt(s, pid, 0, 'authority_test');
    const built = FB.build(s, pid, 0, 'authority_test');
    const demolished = FB.demolishBuilding(s, pid, 0, 'authority_test');
    s.buildings[pid] = [];
    FB.invalidateBuildingIndex(s, pid);
    const context = FB.buildingContext(s, pid, FB.buildingDemesneContext(s));
    // Still sovereign, with a stale personal county list, but no longer holder.
    s.holder[pid] = formerHolder;
    FB.invalidateRealmCache();
    const gold = s.player.gold;
    const stale = FB.canBuildAt(s, pid, 0, 'authority_test', context);
    const rejected = !FB.build(s, pid, 0, 'authority_test');
    const excluded = FB.buildingCounties(s).indexOf(pid) < 0;
    // Direct holding under a foreign sovereign still grants local authority.
    s.holder[pid] = 'player'; s.owner[pid] = formerHolder;
    FB.invalidateRealmCache();
    const vassal = FB.canBuildAt(s, pid, 0, 'authority_test');
    s.player.tier = 2;
    const commoner = FB.canBuildAt(s, pid, 0, 'authority_test');
    const commonerBuild = FB.build(s, pid, 0, 'authority_test');
    s.buildings[pid] = [{ s:0, id:'mill' }];
    FB.invalidateBuildingIndex(s, pid);
    const commonerDemolition = FB.demolishBuilding(s, pid, 0, 'mill');
    return { allowed:allowed, built:built, demolished:demolished, stale:stale,
      rejected:rejected, excluded:excluded, vassal:vassal, commoner:commoner,
      commonerBuild:commonerBuild, commonerDemolition:commonerDemolition,
      retained:!s.buildings[pid][0].ruined,
      unspent:s.player.gold === gold };
  });
  expect(result).toEqual({ allowed:true, built:true, demolished:true, stale:false,
    rejected:true, excluded:true, vassal:true, commoner:false, unspent:true,
    commonerBuild:false, commonerDemolition:false, retained:true });
});
