'use strict';
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const faithMod = require('../fixtures/authoring/building-affinity-faith.json');
const cultureMod = require('../fixtures/authoring/building-affinity-culture.json');
const minsterMod = require('../fixtures/authoring/building-landmark-minster.json');
const towerMod = require('../fixtures/authoring/building-landmark-tower.json');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  // Toledo opens 867 with its Andalusi name, Tulaytula.
  'data/place_names.js', 'js/place_names.js',
  'data/buildings_late_antique.js', 'data/buildings_early_medieval.js', 'data/buildings_high_medieval.js', 'data/buildings_landmarks.js',
  'js/ui_modals.js', 'js/ui_misc.js', 'js/ui_panels.js', 'js/ui_topbar.js', 'js/technology.js',
  'css/style.css', 'js/building_operations.js', 'js/building_profiles.js', 'js/fortifications.js',
  'js/actions.js', 'js/lordships.js', 'js/mods.js', 'js/model.js',
  'data/map_data.js', 'data/technology.js', 'data/building_profiles.js'
]);

const CHAPEL = 'affinity_test_chapel';
const HALL = 'affinity_test_hall';
const MINSTER = 'landmark_test_minster';
const TOWER = 'landmark_test_tower';
const AFFINITY_REQUIREMENT = 'Requires a holder or county residents who share a listed culture or faith.';
const MATCH = {
  both:'Matches now: its holder and the county’s residents. Both bonuses apply.',
  holder:'Matches now: its holder only. The ruler bonus applies.',
  county:'Matches now: the county’s residents only. The county bonus applies.',
  idle:'Matches now: neither its holder nor the county’s residents.'
};

/* Four ordinary JSON examples are imported at boot: two special buildings
   (a faith chapel and a culture and faith hall) and two landmarks (York's
   minster and Toledo's tower). The household is a Duke ruling London, York
   and Toledo with English Christian residents and ruler. It knows every
   building technology except those listed in missingTech. */
async function worksStart(page, info, missingTech) {
  await openGameWithMods(page, info, [faithMod, cultureMod, minsterMod, towerMod]);
  await page.waitForFunction(function () {
    return window.FB && FB.game && FB.game.bootReady && FBDATA.buildings.affinity_test_chapel &&
      FBDATA.buildings.affinity_test_hall && FBDATA.buildings.landmark_test_minster &&
      FBDATA.buildings.landmark_test_tower;
  });
  await startDeterministicGame(page);
  await page.evaluate(function (missing) {
    const s = FB.state, p = s.player, home = p.provinceId;
    p.tier = 5; p.provs = [home, 'york', 'toledo']; p.gold = 100000; p.liege = null;
    if (p.flags) delete p.flags.mason_visit;
    for (const pid of p.provs) {
      s.owner[pid] = s.holder[pid] = 'player';
      s.dev[pid] = 8;
      s.buildings[pid] = [];
      FB.invalidateBuildingIndex(s, pid);
    }
    FB.foundPlayerRealm(s);
    for (const pid of p.provs) {
      s.population.counties[pid].identity.culture = 'english';
      s.population.counties[pid].identity.religion = 'catholic';
    }
    const me = s.chars[p.charId];
    me.culture = 'english';
    me.religion = 'catholic';
    const tech = FB.realmTechRecord(s);
    for (const id in FBDATA.buildings) {
      [].concat(FBDATA.buildings[id].requiresTech || []).forEach(function (t) {
        if (tech.completed.indexOf(t) < 0) tech.completed.push(t);
      });
    }
    for (let i = tech.completed.length - 1; i >= 0; i--) {
      if (missing.indexOf(tech.completed[i]) >= 0) tech.completed.splice(i, 1);
    }
    FB.invalidateTechBonuses();
    FB.invalidateSettlementLordships(s);
    FB.invalidateFortIndex();
  }, missingTech || []);
}

function card(page, id) {
  return page.locator('#gm-body [data-building-card="' + id + '"]');
}

async function ledgerRows(page) {
  return page.evaluate(function () {
    return Array.from(document.querySelectorAll('#gm-body [data-building-reach]')).map(function (el) {
      return { id:el.dataset.buildingCard, reach:el.dataset.buildingReach,
        group:el.closest('[data-building-group]').dataset.buildingGroup,
        shown:!el.hidden && el.getClientRects().length > 0 };
    });
  });
}

test('the ledger groups general, special and landmark entries and shows only what is within reach by default',
  async function ({ page }, info) {
    await worksStart(page, info, ['ribbed_vaulting']);
    const before = await page.evaluate(function () {
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      FB.ui.showBuildings('york');
      return { rng:rng, uid:uid };
    });
    await expect(page.locator('#gm-title')).toContainText('York');
    const order = await page.evaluate(function () {
      return Array.from(document.querySelectorAll('#gm-body [data-building-group]')).map(function (el) {
        return [el.dataset.buildingGroup, el.querySelector('.building-works-group-title').textContent];
      });
    });
    expect(order.map(function (row) { return row[0]; })).toEqual(['general', 'special', 'landmark']);
    expect(order[0][1]).toContain('General buildings');
    expect(order[1][1]).toContain('Special buildings');
    expect(order[2][1]).toContain('Landmarks');

    const rows = await ledgerRows(page);
    const byId = {};
    rows.forEach(function (row) { byId[row.id] = row; });
    // Matching special building: ready. Unmatched one: locked. Landmark short of technology only.
    expect(byId[CHAPEL]).toEqual({ id:CHAPEL, reach:'ready', group:'special', shown:true });
    expect(byId[HALL]).toEqual({ id:HALL, reach:'locked', group:'special', shown:false });
    expect(byId[MINSTER]).toEqual({ id:MINSTER, reach:'tech', group:'landmark', shown:true });
    expect(byId[TOWER]).toBeUndefined();
    expect(rows.filter(function (row) { return row.group === 'general'; }).length).toBeGreaterThan(0);
    for (const row of rows) expect(row.shown, row.id + ' ' + row.reach).toBe(row.reach !== 'locked');
    expect(rows.some(function (row) { return row.group === 'general' && row.reach === 'locked'; })).toBe(true);

    const text = await page.evaluate(function () {
      const s = FB.state;
      return {
        christian:FB.faithDataText(s, s.player.charId, 'christian', 'name', {}),
        sunni:FB.faithDataText(s, s.player.charId, 'sunni', 'name', {}),
        tax:FB.T('+{money:amount} each season', { amount:3 }),
        // The ledger names only the technology still missing.
        tech:FB.techRequirementReason(s, FBDATA.buildings.landmark_test_minster.requiresTech)
      };
    });
    expect(text.tech).toContain(await page.evaluate(function () {
      const s = FB.state;
      return FB.dataText(s, s.player.charId, 'tech', 'ribbed_vaulting', FBDATA.tech.ribbed_vaulting, 'name');
    }));
    const chapel = card(page, CHAPEL);
    await expect(chapel).toContainText(MATCH.both);
    await expect(chapel).toContainText('Ruler bonus: +2 piety each season · +1 prestige each season · +5% battle odds · ' +
      '+2% education success chance · −0.4 percentage points yearly household mortality');
    await expect(chapel).toContainText('County bonus: ' + text.tax + ' · +1 piety each season');
    await expect(chapel).toContainText('Listed faiths: ' + text.christian);
    await expect(page.locator('[data-bquick="' + CHAPEL + '"]')).toBeEnabled();
    await expect(card(page, MINSTER)).toContainText(text.tech);
    await expect(card(page, MINSTER)).toContainText(MATCH.both);
    await expect(page.locator('[data-bquick="' + MINSTER + '"]')).toBeDisabled();
    // A locked card stays in the ledger with its first unmet requirement.
    await expect(card(page, HALL)).toContainText(AFFINITY_REQUIREMENT);
    await expect(card(page, HALL)).toContainText(MATCH.idle);
    await expect(card(page, HALL)).toContainText('Listed faiths: ' + text.sunni);
    await expect(page.locator('#gm-building-filter-status')).toContainText('locked by other requirements are hidden');
    await expect(page.locator('[data-building-filter="reachable"]')).toHaveAttribute('aria-pressed', 'true');
    // The special group holds the two imported examples and every cultural special building (7080698a).
    // An English Catholic York can raise the chapel and three of the shipped ones.
    const special = await page.evaluate(function (mine) {
      return ['late_antique', 'early_medieval', 'high_medieval'].reduce(function (ids, name) {
        return ids.concat(Object.keys(FBDATA['buildings_' + name]));
      }, mine).sort();
    }, [CHAPEL, HALL]);
    const specialRows = rows.filter(function (row) { return row.group === 'special'; });
    expect(specialRows.map(function (row) { return row.id; }).sort()).toEqual(special);
    expect(specialRows.filter(function (row) { return row.shown; }).map(function (row) { return row.id; }).sort())
      .toEqual([CHAPEL, 'baptistery', 'mead_hall', 'royal_vill']);
    await expect(page.locator('[data-building-group="special"] [data-building-group-count]'))
      .toHaveText('(4 of ' + special.length + ' shown)');

    // Short of money only: still within reach, with a disabled Raise.
    const after = await page.evaluate(function () {
      FB.state.player.gold = 0;
      FB.ui.showBuildings('york');
      return { rng:FB.getRngState(), uid:FB.getUidCounter() };
    });
    expect(after).toEqual(before);
    const poor = await ledgerRows(page);
    expect(poor.find(function (row) { return row.id === CHAPEL; })).toEqual({ id:CHAPEL, reach:'money', group:'special', shown:true });
    await expect(page.locator('[data-bquick="' + CHAPEL + '"]')).toBeDisabled();

    // The tower appears only in its own county, as a locked landmark.
    await page.evaluate(function () { FB.ui.showBuildings('toledo'); });
    await expect(page.locator('#gm-title')).toContainText('Tulaytula');
    const toledo = await ledgerRows(page);
    expect(toledo.find(function (row) { return row.id === TOWER; })).toEqual({ id:TOWER, reach:'locked', group:'landmark', shown:false });
    expect(toledo.find(function (row) { return row.id === MINSTER; })).toBeUndefined();
    await expect(page.locator('[data-building-group="landmark"] .building-works-group-empty')).toBeVisible();
  });

test('the four matches read on the ledger, and an idle building says why and what would make it work again',
  async function ({ page }, info) {
    await worksStart(page, info);
    async function matchIn(ruler, county) {
      await page.evaluate(function (faiths) {
        const s = FB.state;
        s.chars[s.player.charId].religion = faiths[0];
        s.population.counties.toledo.identity.religion = faiths[1];
        FB.ui.showBuildings('toledo');
      }, [ruler, county]);
      return card(page, CHAPEL);
    }
    await expect(await matchIn('catholic', 'catholic')).toContainText(MATCH.both);
    await expect(await matchIn('catholic', 'norse_pagan')).toContainText(MATCH.holder);
    await expect(await matchIn('norse_pagan', 'catholic')).toContainText(MATCH.county);
    const neither = await matchIn('norse_pagan', 'norse_pagan');
    await expect(neither).toContainText(MATCH.idle);
    await expect(neither).toContainText(AFFINITY_REQUIREMENT);
    await expect(neither).toBeHidden();

    // A standing chapel in York, then neither its holder nor York matches.
    const place = await page.evaluate(function () {
      const s = FB.state;
      s.buildings.york.push({ s:0, id:'affinity_test_chapel' });
      FB.invalidateBuildingIndex(s, 'york');
      s.population.counties.york.identity.religion = 'norse_pagan';
      FB.ui.showBuildings('york');
      return {
        name:FB.settlementsOf(s, 'york')[0].name,
        christian:FB.faithDataText(s, s.player.charId, 'christian', 'name', {})
      };
    });
    const workAgain = 'To work again, its holder or the county’s main residents need one of these faiths: ' + place.christian + '.';
    const idle = card(page, CHAPEL);
    // Idle copies keep the card in the default view.
    await expect(idle).toBeVisible();
    await expect(idle).toHaveAttribute('data-building-reach', 'idle');
    await expect(idle).toContainText('Idle in ' + place.name + ': neither its holder nor the county’s residents share a listed culture or faith.');
    await expect(idle).toContainText(workAgain);

    await page.evaluate(function () { FB.ui.showSettlement('york', 0); });
    const sheet = card(page, CHAPEL);
    await expect(sheet).toContainText('Idle: neither its holder nor the county’s residents share a listed culture or faith.');
    await expect(sheet).toContainText(workAgain);
    await expect(sheet).toContainText('Ruler bonus: +2 piety each season');
    await expect(sheet.locator('[data-demolish="' + CHAPEL + '"]')).toBeVisible();

    await page.evaluate(function () {
      FB.state.population.counties.york.identity.religion = 'catholic';
      FB.ui.showSettlement('york', 0);
    });
    await expect(sheet).toContainText('The county’s residents match; its holder does not.');
    await expect(sheet).not.toContainText('To work again');
    await page.evaluate(function () { FB.ui.showBuildings('york'); });
    await expect(card(page, CHAPEL)).not.toContainText('Idle in');
  });

test('the filter, Raise, profiles, the county picker and Back keep the filter, list position and focus',
  async function ({ page }, info) {
    await page.setViewportSize({ width:1280, height:720 });
    await worksStart(page, info);
    await page.evaluate(function () { FB.ui.showBuildings(); });
    await expect(page.locator('#gm-title')).toHaveText('Build Where?');
    await page.locator('[data-bprov="york"]').click();
    await expect(page.locator('#gm-title')).toContainText('York');

    // Keyboard: the All filter shows locked entries and keeps focus.
    const all = page.locator('[data-building-filter="all"]');
    await all.focus();
    await page.keyboard.press('Enter');
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(all).toBeFocused();
    await expect(card(page, HALL)).toBeVisible();
    await expect(page.locator('#gm-building-filter-status')).toContainText('Showing all');

    // Raise keeps the filter and the list position.
    const raise = page.locator('[data-bquick="' + CHAPEL + '"]');
    await raise.focus();
    const scroll = await page.locator('#gm-body').evaluate(function (el) { return el.scrollTop; });
    expect(scroll).toBeGreaterThan(0);
    await page.keyboard.press('Enter');
    await expect(card(page, CHAPEL)).toContainText('1 built in this county');
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page, HALL)).toBeVisible();
    await expect.poll(function () {
      return page.locator('#gm-body').evaluate(function (el) { return el.scrollTop; });
    }).toBe(scroll);

    // A construction profile and its Back return the same view.
    const profile = page.locator('[data-profile-building]').first();
    await expect(profile).toHaveCount(1);
    await profile.focus();
    const kept = await page.locator('#gm-body').evaluate(function (el) { el.scrollTop = 120; return el.scrollTop; });
    await profile.evaluate(function (button) { button.click(); });
    await expect(page.locator('#gm-title')).toHaveText('Construction profiles');
    await page.locator('#gm-profile-back').click();
    await expect(profile).toBeFocused();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page, HALL)).toBeVisible();
    await expect.poll(function () {
      return page.locator('#gm-body').evaluate(function (el) { return el.scrollTop; });
    }).toBe(kept);
    // Escape takes the same retained path.
    await profile.evaluate(function (button) { button.click(); });
    await expect(page.locator('#gm-title')).toHaveText('Construction profiles');
    await page.keyboard.press('Escape');
    await expect(profile).toBeFocused();
    await expect(card(page, HALL)).toBeVisible();

    // Another county keeps the filter; Back returns to that county's button.
    await page.locator('#gm-building-county').selectOption('toledo');
    await expect(page.locator('#gm-title')).toContainText('Tulaytula');
    await expect(page.locator('[data-building-filter="all"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page, TOWER)).toBeVisible();
    await page.locator('#gm-cancel').click();
    await expect(page.locator('#gm-title')).toHaveText('Build Where?');
    await expect(page.locator('[data-bprov="toledo"]')).toBeFocused();
    await page.locator('[data-bprov="york"]').click();
    await expect(page.locator('[data-building-filter="all"]')).toHaveAttribute('aria-pressed', 'true');

    // Back to the default filter; it survives closing and reopening.
    await page.locator('[data-building-filter="reachable"]').click();
    await expect(card(page, HALL)).toBeHidden();
    await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showBuildings('york'); });
    await expect(page.locator('[data-building-filter="reachable"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page, HALL)).toBeHidden();
    await expect(card(page, MINSTER)).toBeVisible();
    // The raised chapel has reached its county limit, so it is now locked.
    await expect(card(page, CHAPEL)).toHaveAttribute('data-building-reach', 'locked');
    await expect(card(page, CHAPEL)).toBeHidden();
  });

test('a phone-sized ledger keeps filters, groups and affinity facts reachable by keyboard without overflow',
  async function ({ page }, info) {
    await page.setViewportSize({ width:390, height:844 });
    await worksStart(page, info);
    await page.evaluate(function () { FB.ui.showBuildings('york'); });
    await expect(page.locator('#gm-title')).toContainText('York');
    const body = page.locator('#gm-body');
    function overflow() {
      return body.evaluate(function (el) { return el.scrollWidth > el.clientWidth + 1; });
    }
    expect(await overflow()).toBe(false);
    for (const id of ['reachable', 'all']) {
      const box = await page.locator('[data-building-filter="' + id + '"]').boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const all = page.locator('[data-building-filter="all"]');
    await all.focus();
    await page.keyboard.press('Space');
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page, HALL)).toBeVisible();
    await expect(card(page, HALL).locator('.building-affinity-facts')).toBeVisible();
    expect(await overflow()).toBe(false);
    const facts = await card(page, CHAPEL).locator('.building-affinity-facts').evaluate(function (el) {
      return { scroll:el.scrollWidth, client:el.clientWidth };
    });
    expect(facts.scroll).toBeLessThanOrEqual(facts.client + 1);

    // The settlement list groups its buildable entries the same way.
    await page.evaluate(function () { FB.ui.showBuildings('york', 0); });
    await expect(page.locator('#gm-title')).toContainText('Raise a Building');
    const groups = await page.evaluate(function () {
      return Array.from(document.querySelectorAll('#gm-body [data-building-group]')).map(function (el) {
        return el.dataset.buildingGroup;
      });
    });
    expect(groups[0]).toBe('general');
    expect(groups).toContain('special');
    await expect(card(page, CHAPEL)).toContainText(MATCH.both);
    expect(await overflow()).toBe(false);
  });

test('a technology sheet lists every building that needs it, and piety and prestige name each ruler-bonus source',
  async function ({ page }, info) {
    await worksStart(page, info);
    const expected = await page.evaluate(function () {
      const s = FB.state, before = JSON.stringify(FBDATA);
      const order = { general:0, special:1, landmark:2 };
      function group(id) {
        const d = FBDATA.buildings[id];
        return d.landmark ? 'landmark' : d.affinity ? 'special' : 'general';
      }
      // Every building listing the technology, in the sheet's group order.
      function needs(tech) {
        const ids = FB.techBuildingIds(tech).filter(function (id) {
          return !FBDATA.buildings[id].fort && FB.systemContentEnabled(s, FBDATA.buildings[id]);
        });
        return ids.slice().sort(function (a, b) {
          return order[group(a)] - order[group(b)] || ids.indexOf(a) - ids.indexOf(b);
        });
      }
      const ids = needs('ribbed_vaulting'), lime = needs('lime_mortar');
      const listed = Object.keys(FBDATA.buildings).filter(function (id) {
        return [].concat(FBDATA.buildings[id].requiresTech || []).indexOf('ribbed_vaulting') >= 0;
      });
      const unchanged = JSON.stringify(FBDATA) === before;
      FB.ui.showTechDetail('ribbed_vaulting');
      return { ids:ids, lime:lime, listed:listed, all:FB.techBuildingIds('ribbed_vaulting'), unchanged:unchanged,
        limeName:FB.dataText(s, s.player.charId, 'tech', 'lime_mortar', FBDATA.tech.lime_mortar, 'name') };
    });
    expect(expected.unchanged).toBe(true);
    expect(expected.all).toEqual(expected.listed);
    expect(expected.ids).toContain(MINSTER);
    expect(expected.lime).toContain(MINSTER);
    await expect(page.locator('#gm-body')).toContainText('Buildings that need it');
    expect(await page.evaluate(function () {
      return Array.from(document.querySelectorAll('#gm-body [data-tech-building]')).map(function (el) {
        return el.dataset.techBuilding;
      });
    })).toEqual(expected.ids);
    const minster = page.locator('#gm-body [data-tech-building-group="landmark"] [data-tech-building="' + MINSTER + '"]');
    await expect(minster).toContainText('Landmark Test Minster');
    await expect(minster).toContainText('Landmark in York');
    await expect(minster).toContainText('Also needs ' + expected.limeName);

    // A chapel in York with a matching ruler: its personal bonus is named.
    const rows = await page.evaluate(function () {
      const s = FB.state;
      s.buildings.york.push({ s:0, id:'affinity_test_chapel' });
      FB.invalidateBuildingIndex(s, 'york');
      function read(stat) {
        const box = document.createElement('div');
        box.innerHTML = FB.ui._shared.statBreakdownHtml(stat);
        return Array.from(box.querySelectorAll('.bd-row')).map(function (row) {
          return [row.children[0].textContent, row.children[1].textContent];
        });
      }
      // The top bar's own rounding of a seasonal total.
      function amount(v) {
        const r = Math.abs(v) < 10 ? Math.round(v * 10) / 10 : Math.round(v);
        return (r > 0 ? '+' : '') + r;
      }
      const personal = FB.buildingRulerBonuses(s);
      const out = { piety:read('piety'), prestige:read('prestige'), personal:personal,
        total:amount(FB.incomeBreakdown(s).piety.total + personal.piety) };
      // With neither match the bonus and its line are gone.
      s.chars[s.player.charId].religion = 'norse_pagan';
      s.population.counties.york.identity.religion = 'norse_pagan';
      out.idle = read('piety');
      return out;
    });
    expect(rows.personal.piety).toBe(2);
    expect(rows.piety).toContainEqual(['C Affinity Test Chapel: ruler bonus', '+2']);
    expect(rows.prestige).toContainEqual(['C Affinity Test Chapel: ruler bonus', '+1']);
    // The seasonal total includes the personal bonus it names.
    expect(rows.piety.find(function (row) { return row[0] === 'Each season'; })[1]).toBe(rows.total);
    expect(rows.idle.some(function (row) { return /ruler bonus/.test(row[0]); })).toBe(false);
  });

test('anyone can see a landmark from the Land and settlement sheets without the holder’s other works',
  async function ({ page }, info) {
    await page.setViewportSize({ width:1280, height:800 });
    await worksStart(page, info);
    const setup = await page.evaluate(function () {
      const s = FB.state, p = s.player, rid = 'york';
      const slot = FB.buildingLandmarkStatus(s, 'york', null, 'landmark_test_minster').slot;
      s.buildings.york = [{ s:slot, id:'landmark_test_minster' }, { s:slot, id:'affinity_test_chapel' }];
      FB.invalidateBuildingIndex(s, 'york');
      // The York realm takes York; the household holds nothing there.
      s.realms[rid].alive = true; s.realms[rid].liege = null;
      s.holder.york = s.owner.york = rid;
      p.provs = p.provs.filter(function (pid) { return pid !== 'york'; });
      FB.invalidateSettlementLordships(s);
      if (!FB.materializeRealmRuler(s, rid)) throw new Error('No living ruler for realm ' + rid);
      FB.ui.selectProvince('york');
      FB.ui.refresh();
      return { slot:slot, place:FB.settlementsOf(s, 'york')[slot].name };
    });
    expect(typeof setup.slot).toBe('number');
    const land = page.locator('#tab-prov');
    const link = land.locator('[data-land-landmark="' + MINSTER + '"]');
    await expect(link).toContainText('Landmark Test Minster');
    await expect(link).toContainText('Standing in ' + setup.place);
    await expect(land).not.toContainText('Affinity Test Chapel');

    await link.click();
    const sheet = page.locator('#gm-body');
    await expect(sheet.locator('[data-public-landmark="' + MINSTER + '"]')).toContainText('Landmark Test Minster');
    await expect(sheet).not.toContainText('Affinity Test Chapel');
    await expect(sheet.locator('[data-bquick], [data-demolish], [data-repair]')).toHaveCount(0);

    await page.evaluate(function () {
      const s = FB.state;
      s.buildings.york[0].ruined = true;
      FB.invalidateBuildingIndex(s, 'york');
      FB.ui.closeModal();
      FB.ui.refresh();
    });
    await expect(link).toContainText('In ruins in ' + setup.place);
    await page.evaluate(function (slot) { FB.ui.showSettlement('york', slot); }, setup.slot);
    await expect(sheet.locator('[data-public-landmark="' + MINSTER + '"]')).toContainText('Ruins of Landmark Test Minster');
    await expect(sheet).not.toContainText('Affinity Test Chapel');

    // A county without a landmark shows no landmark list.
    await page.evaluate(function () { FB.ui.closeModal(); FB.ui.selectProvince('toledo'); FB.ui.refresh(); });
    await expect(land).toContainText('Tulaytula');
    await expect(land.locator('.land-landmarks')).toHaveCount(0);
  });
