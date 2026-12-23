'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { prepareGameContent } = require('../support/game/navigation');
const { useReleasedStartRules } = require('../support/game/released-starts');
const valleyMod = require('../fixtures/authoring/opening-landmarks-valley.json');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const minsterMod = require('../fixtures/authoring/building-landmark-minster.json');
const towerMod = require('../fixtures/authoring/building-landmark-tower.json');
const absentMod = require('../fixtures/authoring/building-landmark-absent.json');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'js/fortifications.js', 'js/actions.js', 'js/building_operations.js', 'js/station.js',
  'js/lordships.js', 'js/messages.js', 'js/mods.js', 'js/save.js', 'js/save_v4.js',
  'js/treasury.js', 'js/technology.js', 'js/ui_modals.js', 'js/world.js',
  'data/map_data.js', 'data/eras.js', 'data/settlements.js', 'data/technology.js',
  'js/ui_panels.js', 'js/ui_misc.js', 'css/style.css',
  'data/bookmark_568.js', 'data/starts_rulers_568_east.js', 'data/bookmark_sources.js',
  'data/buildings_landmarks.js'
]);

const COPY_REASON = 'This landmark already exists, standing or in ruins. Only one can exist in the world.';
const HOLDER_ONLY = 'A landmark needs both matches: its holder shares a listed culture or faith, but the county’s residents do not.';
const COUNTY_ONLY = 'A landmark needs both matches: the county’s residents share a listed culture or faith, but its holder does not.';
const NEITHER = 'A landmark needs both its holder and the county’s residents to share a listed culture or faith.';

/* All three ordinary JSON examples are imported at boot. The household is a
   Duke ruling London, York and Toledo, with Christian residents and ruler,
   and knows both of the minster's technologies. */
async function landmarkStart(page, info) {
  await openGameWithMods(page, info, [minsterMod, towerMod, absentMod]);
  await page.waitForFunction(function () {
    return window.FB && FB.game && FB.game.bootReady && FBDATA.buildings.landmark_test_minster &&
      FBDATA.buildings.landmark_test_tower && FBDATA.buildings.landmark_test_lost;
  });
  await startDeterministicGame(page);
  await page.evaluate(function () {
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
    ['lime_mortar', 'ribbed_vaulting'].forEach(function (id) {
      if (tech.completed.indexOf(id) < 0) tech.completed.push(id);
    });
    FB.invalidateTechBonuses();
    FB.invalidateSettlementLordships(s);
    FB.invalidateFortIndex();
  });
}

test('landmark JSON examples validate, malformed landmarks are refused purely, and an unmapped county is allowed',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (mods) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const valid = mods.map(function (mod) { return FB.mods.validate(mod); });
      const base = mods[0].buildings.landmark_test_minster;
      function variant(change) { const d = JSON.parse(JSON.stringify(base)); change(d); return d; }
      const cases = [
        variant(function (d) { d.landmark = null; }),
        variant(function (d) { d.landmark = []; }),
        variant(function (d) { d.landmark = 'york'; }),
        variant(function (d) { d.landmark = {}; }),
        variant(function (d) { delete d.landmark.county; }),
        variant(function (d) { d.landmark.county = 7; }),
        variant(function (d) { d.landmark.county = 'York'; }),
        variant(function (d) { d.landmark.settlement = 'York Minster'; }),
        variant(function (d) { d.landmark.settlement = ''; }),
        variant(function (d) { delete d.landmark.tierMin; }),
        variant(function (d) { d.landmark.tierMin = 4.5; }),
        variant(function (d) { d.landmark.tierMin = -1; }),
        variant(function (d) { d.landmark.tierMin = 8; }),
        variant(function (d) { d.landmark.tierMin = '5'; }),
        variant(function (d) { d.landmark.extra = true; }),
        variant(function (d) { d.applicability.countyIds = ['london']; }),
        variant(function (d) { d.aiBuildOrder = 3; })
      ];
      function names(errors) {
        return errors.some(function (e) { return e.indexOf('landmark_test_minster landmark') >= 0; });
      }
      const faults = cases.map(function (def) {
        const candidate = JSON.parse(JSON.stringify(mods[0]));
        candidate.buildings.landmark_test_minster = def;
        const table = Object.assign({}, FBDATA.buildings, candidate.buildings);
        return { detached:names(FB.mods.validate(candidate)), bundled:names(FB.validateBuildingData(table, true)) };
      });
      const fortId = FB.fortificationBuildingId(), fortTable = Object.assign({}, FBDATA.buildings);
      fortTable[fortId] = Object.assign({}, FBDATA.buildings[fortId], { landmark:{ county:'york', tierMin:5 } });
      const ordinary = Object.keys(FBDATA.buildings).filter(function (id) { return !FBDATA.buildings[id].landmark; });
      return {
        valid:valid, faults:faults,
        fort:FB.validateBuildingData(fortTable, true).indexOf('Building ' + fortId + ' landmark cannot apply to the fortification.') >= 0,
        ordinary:ordinary.length > 20 && ordinary.every(function (id) {
          const status = FB.buildingLandmarkStatus(null, 'york', 0, id);
          return status.applies === false && status.ready === true && status.code === null && status.reason === '';
        }),
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
    }, [minsterMod, towerMod, absentMod]);
    expect(result.valid).toEqual([[], [], []]);
    expect(result.faults).toEqual(Array(17).fill({ detached:true, bundled:true }));
    expect(result).toMatchObject({ fort:true, ordinary:true, pure:true });
  });

test('the player is refused a wrong county or settlement, a low rank, a single match and a second copy, each with a clear reason',
  async function ({ page }, info) {
    await landmarkStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], id = 'landmark_test_minster';
      const york = s.population.counties.york.identity, home = p.provinceId;
      function row(pid, slot) {
        const status = FB.buildingLandmarkStatus(s, pid, slot, id);
        return { ready:status.ready, code:status.code, reason:status.reason,
          can:typeof slot === 'number' ? FB.canBuildAt(s, pid, slot, id) : null };
      }
      function statuses() {
        return [['toledo', 0], [home, 0], ['york', 1], ['york', 0], ['york', null]].map(function (at) {
          return FB.buildingLandmarkStatus(s, at[0], at[1], id).code;
        });
      }
      // Status reads are pure: no saved field, number draw or identifier changes.
      statuses();
      const snapshot = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      statuses();
      const pure = snapshot === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();

      const rows = {};
      rows.county = row('toledo', 0);
      rows.home = row(home, 0);
      rows.settlement = row('york', 1);
      p.tier = 4; rows.rank = row('york', 0); p.tier = 5;
      york.religion = 'norse_pagan'; rows.holder = row('york', 0);
      me.religion = 'norse_pagan'; york.religion = 'catholic'; rows.countyOnly = row('york', 0);
      york.religion = 'norse_pagan'; rows.neither = row('york', 0);
      me.religion = 'catholic'; york.religion = 'catholic';
      rows.ready = row('york', 0);
      rows.whole = row('york', null);

      // Every listed technology and the development minimum still apply.
      const tech = FB.realmTechRecord(s);
      tech.completed.splice(tech.completed.indexOf('ribbed_vaulting'), 1);
      FB.invalidateTechBonuses();
      const missingTech = FB.canBuildAt(s, 'york', 0, id);
      tech.completed.push('ribbed_vaulting');
      FB.invalidateTechBonuses();
      s.dev.york = 5;
      const lowDevelopment = FB.canBuildAt(s, 'york', 0, id);
      s.dev.york = 8;

      // Completion writes one Chronicle line and never raises a repeat price.
      const cost = FB.buildCost(s, 'york', id);
      const seen = new Set(s.log);
      const built = FB.build(s, 'york', 0, id);
      const news = s.log.filter(function (e) {
        return !seen.has(e) && e.msg && /^news\.action\.(landmark_completed|building_raised)$/.test(e.msg.key);
      }).map(function (e) { return e.msg.key; });
      const record = s.buildings.york.filter(function (e) { return e.id === id; })[0];
      rows.copy = row('york', 0);
      // The standing copy adds nothing to the price, which is quoted with and without it.
      const withCopy = FB.buildCost(s, 'york', id), list = s.buildings.york;
      s.buildings.york = list.filter(function (e) { return e !== record; });
      FB.invalidateBuildingIndex(s, 'york');
      const repeat = withCopy > 0 && FB.buildCost(s, 'york', id) === withCopy;
      s.buildings.york = list;
      FB.invalidateBuildingIndex(s, 'york');
      record.ruined = true;
      FB.invalidateBuildingIndex(s, 'york');
      rows.ruins = row('york', 0);
      // A copy anywhere else in the world blocks it as well.
      s.buildings.york = [];
      s.buildings.toledo = [{ s:0, id:id, ruined:true }];
      FB.invalidateBuildingIndex(s, 'york');
      FB.invalidateBuildingIndex(s, 'toledo');
      rows.elsewhere = row('york', 0);
      s.buildings.toledo = [];
      s.buildings.york = [record];
      FB.invalidateBuildingIndex(s, 'york');
      FB.invalidateBuildingIndex(s, 'toledo');

      // Repair in place keeps the ordinary rules: no landmark rank or second match.
      p.tier = 4; me.religion = 'norse_pagan';
      const quote = FB.repairBuildingStatus(s, 'york', 0, id);
      const repair = { ready:quote.ready, cheaper:quote.cost > 0 && quote.cost < cost,
        done:FB.repairBuilding(s, 'york', 0, id, quote.cost) };
      repair.standing = !record.ruined;
      p.tier = 5; me.religion = 'catholic';

      // The record reloads unchanged; no saved field was added.
      const saved = JSON.parse(FB.save.serialize());
      FB.save.restore(saved);
      const t = FB.state;
      const reloaded = { code:FB.buildingLandmarkStatus(t, 'york', 0, id).code,
        standing:t.buildings.york.filter(function (e) { return e.id === id && !e.ruined; }).length };
      return { rows:rows, pure:pure, missingTech:missingTech, lowDevelopment:lowDevelopment, built:built,
        news:news, repeat:repeat, repair:repair, reloaded:reloaded,
        countyName:FB.world.byId.york.name, siteName:FB.settlementDisplayName(t, 'york', 0),
        rankReason:FB.T('Requires {rank} rank or higher.', { rank:FB.titleWordFor(t, 5) }) };
    });
    const wrongCounty = { ready:false, code:'county', reason:'Only ' + result.countyName + ' can hold this landmark.', can:false };
    expect(result.pure).toBe(true);
    expect(result.rows.county).toEqual(wrongCounty);
    expect(result.rows.home).toEqual(wrongCounty);
    expect(result.rows.settlement).toEqual({ ready:false, code:'settlement',
      reason:'This landmark can only stand in ' + result.siteName + '.', can:false });
    expect(result.rankReason).toContain('rank or higher.');
    expect(result.rows.rank).toEqual({ ready:false, code:'rank', reason:result.rankReason, can:false });
    expect(result.rows.holder).toEqual({ ready:false, code:'affinity', reason:HOLDER_ONLY, can:false });
    expect(result.rows.countyOnly).toEqual({ ready:false, code:'affinity', reason:COUNTY_ONLY, can:false });
    expect(result.rows.neither).toEqual({ ready:false, code:'affinity', reason:NEITHER, can:false });
    expect(result.rows.ready).toEqual({ ready:true, code:null, reason:'', can:true });
    expect(result.rows.whole).toEqual({ ready:true, code:null, reason:'', can:null });
    expect(result).toMatchObject({ missingTech:false, lowDevelopment:false, built:true, repeat:true });
    expect(result.news).toEqual(['news.action.landmark_completed']);
    const secondCopy = { ready:false, code:'copy', reason:COPY_REASON, can:false };
    expect(result.rows.copy).toEqual(secondCopy);
    expect(result.rows.ruins).toEqual(secondCopy);
    expect(result.rows.elsewhere).toEqual(secondCopy);
    expect(result.repair).toEqual({ ready:true, cheaper:true, done:true, standing:true });
    expect(result.reloaded).toEqual({ code:'copy', standing:1 });
  });

test('rank is a data value for barons and AI realms, an AI ruler needs both matches, and its completion makes one Chronicle entry',
  async function ({ page }, info) {
    await landmarkStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, tower = 'landmark_test_tower', minster = 'landmark_test_minster';
      function row(pid, slot, id, payer) {
        const status = FB.buildingLandmarkStatus(s, pid, slot, id, payer);
        return { ready:status.ready, code:status.code, reason:status.reason };
      }
      const out = {};
      // The York realm takes York; its rank and ruler decide the minster.
      const rid = 'york', realm = s.realms[rid];
      realm.alive = true; realm.liege = null;
      s.holder.york = s.owner.york = rid;
      p.provs = p.provs.filter(function (pid) { return pid !== 'york'; });
      FB.invalidateSettlementLordships(s);
      const ruler = FB.materializeRealmRuler(s, rid);
      if (!ruler) throw new Error('No living ruler for realm ' + rid);
      ruler.religion = 'catholic';
      const tech = FB.realmTechRecord(s, rid);
      ['lime_mortar', 'ribbed_vaulting'].forEach(function (id) {
        if (tech.completed.indexOf(id) < 0) tech.completed.push(id);
      });
      FB.invalidateTechBonuses();
      const rank = realm.rank;
      realm.rank = 1;
      out.aiCount = row('york', 0, minster, rid);
      out.aiCount.can = FB.aiCanBuildAt(s, rid, 'york', 0, minster);
      out.dukeReason = FB.T('Requires {rank} rank or higher.', { rank:FB.titleWordFor(s, 5) });
      realm.rank = rank;
      out.realmRank = rank;
      ruler.religion = 'norse_pagan';
      out.aiSingle = row('york', 0, minster, rid);
      out.aiSingle.can = FB.aiCanBuildAt(s, rid, 'york', 0, minster);
      ruler.religion = 'catholic';
      out.aiReady = row('york', 0, minster, rid);
      out.aiReady.can = FB.aiCanBuildAt(s, rid, 'york', 0, minster);

      Object.keys(s.realms).forEach(function (id) {
        if (s.realms[id].treasury) {
          s.realms[id].treasury.gold = id === rid ? 1e6 : 0;
          s.realms[id].treasury.militaryAccrued = 0;
        }
      });
      s.armies = [];
      // Receipts that carry the minster's upkeep are not under test here.
      const civilianNet = FB.treasuryCivilianNet;
      FB.treasuryCivilianNet = function () { return 1000; };
      const seen = new Set(s.log);
      try {
        out.aiBuilt = FB.buildRealm(s, rid, 'york', 0, minster);
      } finally { FB.treasuryCivilianNet = civilianNet; }
      out.news = s.log.filter(function (e) {
        return !seen.has(e) && e.msg && /(landmark_completed|building_raised)$/.test(e.msg.key);
      }).map(function (e) {
        return { key:e.msg.key, building:e.msg.params.building.id, province:e.msg.params.province,
          builder:!!e.msg.params.builder };
      });
      out.after = { ai:row('york', 0, minster, rid).code, player:row('york', 0, minster).code,
        copies:FB.buildingWorldCount(s, minster) };

      // The tower: any settlement of Toledo, from 900, for tier 6 and above.
      out.date = { code:FB.buildingApplicabilityStatus(s, 'toledo', tower).code, can:FB.canBuildAt(s, 'toledo', 0, tower) };
      s.date.year = 900;
      out.duke = row('toledo', 0, tower);
      out.duke.can = FB.canBuildAt(s, 'toledo', 0, tower);
      out.kingReason = FB.T('Requires {rank} rank or higher.', { rank:FB.titleWordFor(s, 6) });
      p.tier = 6;
      out.king = { first:FB.canBuildAt(s, 'toledo', 0, tower), second:FB.canBuildAt(s, 'toledo', 1, tower),
        slot:FB.buildingLandmarkStatus(s, 'toledo', null, tower).slot };

      // A private baron in Toledo is refused on rank through the shared gate.
      const baron = FB.makeCharacter(s, { name:'Landmark Baron', station:3,
        born:s.date.year - 30, culture:'english', religion:'catholic', traits:[] });
      if (!FB.assignSettlementLordship(s, 'toledo', 1, baron.id)) throw new Error('Grant failed');
      FB.invalidateSettlementLordships(s);
      const actor = { kind:'character', id:baron.id };
      out.baron = row('toledo', 1, tower, actor);
      out.baron.can = FB.aiCanBuildAt(s, actor, 'toledo', 1, tower);
      out.baron.built = FB.buildBarony(s, baron.id, 'toledo', 1, tower);
      return out;
    });
    expect(result.date).toEqual({ code:'yearMin', can:false });
    expect(result.kingReason).toContain('rank or higher.');
    expect(result.duke).toEqual({ ready:false, code:'rank', reason:result.kingReason, can:false });
    expect(result.king).toEqual({ first:true, second:true, slot:null });
    expect(result.baron).toEqual({ ready:false, code:'rank', reason:result.kingReason, can:false, built:false });
    expect(result.realmRank).toBeGreaterThanOrEqual(2);
    expect(result.aiCount).toEqual({ ready:false, code:'rank', reason:result.dukeReason, can:false });
    expect(result.aiSingle).toEqual({ ready:false, code:'affinity', reason:COUNTY_ONLY, can:false });
    expect(result.aiReady).toEqual({ ready:true, code:null, reason:'', can:true });
    expect(result.aiBuilt).toBe(true);
    expect(result.news).toEqual([{ key:'news.world.landmark_completed', building:'landmark_test_minster',
      province:'York', builder:true }]);
    expect(result.after).toEqual({ ai:'copy', player:'copy', copies:1 });
  });

test('Building Works shows a landmark only in its county with its first unmet requirement, and demolition warns it cannot be rebuilt elsewhere',
  async function ({ page }, info) {
    await landmarkStart(page, info);
    await page.evaluate(function () {
      FB.state.population.counties.york.identity.religion = 'norse_pagan';
      FB.ui.showBuildings('york');
    });
    const minster = page.locator('.settcard').filter({ hasText:'Landmark Test Minster' });
    await expect(minster).toContainText(HOLDER_ONLY);
    await expect(minster).toContainText('A one-of-a-kind landmark: only one can exist in the world, ruins included.');
    await expect(page.locator('[data-bquick="landmark_test_minster"]')).toBeDisabled();
    await expect(page.locator('.settcard').filter({ hasText:'Landmark Test Tower' })).toHaveCount(0);
    await expect(page.locator('.settcard').filter({ hasText:'Landmark Test Lost Hall' })).toHaveCount(0);

    await page.evaluate(function () {
      FB.state.population.counties.york.identity.religion = 'catholic';
      FB.ui.showBuildings('york');
    });
    await expect(page.locator('[data-bquick="landmark_test_minster"]')).toBeEnabled();
    await page.locator('[data-bquick="landmark_test_minster"]').click();
    await expect(page.locator('.settcard').filter({ hasText:'Landmark Test Minster' })).toContainText(COPY_REASON);
    await expect(page.locator('[data-bquick="landmark_test_minster"]')).toBeDisabled();

    await page.evaluate(function () { FB.ui.showBuildings('toledo'); });
    await expect(page.locator('.settcard').filter({ hasText:'Landmark Test Tower' }))
      .toContainText('Construction is available from 900.');
    await expect(page.locator('.settcard').filter({ hasText:'Landmark Test Minster' })).toHaveCount(0);
    await page.evaluate(function () { FB.ui.showBuildings(FB.state.player.provinceId); });
    await expect(page.locator('#gm-body')).toBeVisible();
    await expect(page.locator('.settcard').filter({ hasText:/Landmark Test/ })).toHaveCount(0);

    await page.evaluate(function () { FB.ui.showSettlement('york', 0); });
    await page.locator('[data-demolish="landmark_test_minster"]').click();
    await expect(page.locator('#gm-body')).toContainText('Landmark Test Minster is a one-of-a-kind landmark. ' +
      'It cannot simply be rebuilt elsewhere: only York can hold it, and only one can exist in the world.');
    await page.locator('#gm-demolish-back').click();
    expect(await page.evaluate(function () {
      return FB.state.buildings.york.filter(function (e) { return e.id === 'landmark_test_minster' && !e.ruined; }).length;
    })).toBe(1);
    await page.locator('[data-demolish="landmark_test_minster"]').click();
    await page.locator('#gm-demolish-confirm').click();
    const after = await page.evaluate(function () {
      const s = FB.state, id = 'landmark_test_minster';
      return { ruins:s.buildings.york.filter(function (e) { return e.id === id && e.ruined; }).length,
        code:FB.buildingLandmarkStatus(s, 'york', 0, id).code, repair:FB.repairBuildingStatus(s, 'york', 0, id).ready };
    });
    expect(after).toEqual({ ruins:1, code:'copy', repair:true });
    await expect(page.locator('[data-repair="landmark_test_minster"]')).toBeEnabled();
  });

test('a landmark whose county is missing from the map is unavailable everywhere and breaks nothing',
  async function ({ page }, info) {
    await landmarkStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, id = 'landmark_test_lost';
      const status = FB.buildingLandmarkStatus(s, p.provinceId, 0, id);
      const anywhere = p.provs.some(function (pid) {
        const context = FB.buildingContext(s, pid);
        for (let idx = 0; idx < context.visibleCount; idx++) {
          if (FB.canBuildAt(s, pid, idx, id) ||
              FB.buildable(s, pid, idx).some(function (b) { return b.id === id; })) return true;
        }
        return false;
      });
      const errors = FB.validateBuildingData(FBDATA.buildings, true);
      // Automation reads every building through the shared gate and skips it.
      FB.autoBuild(s);
      return { code:status.code, reason:status.reason, anywhere:anywhere, errors:errors,
        copies:FB.buildingWorldCount(s, id), mapped:!!FB.world.byId.landmark_test_lost_county };
    });
    expect(result).toEqual({ code:'absent', reason:'This landmark’s county is not on this map.',
      anywhere:false, errors:[], copies:0, mapped:false });
    await page.evaluate(function () { FB.ui.showBuildings(FB.state.player.provinceId); });
    await expect(page.locator('#gm-body')).toBeVisible();
    await expect(page.locator('.settcard').filter({ hasText:'Landmark Test Lost Hall' })).toHaveCount(0);
  });

test('Justin II’s 568 summary names Hagia Sophia once, on Constantinople, and Building Works says where it stands',
  async function ({ page }, info) {
    await useReleasedStartRules(page);
    await openGame(page, info);
    await page.evaluate(function () { FB.startProgression.noteTier(3); });
    const full = page.locator('#btn-choose-beginning');
    if (await full.isVisible()) await full.click();
    else await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('#bookmarklist [data-bookmark="568"]').click();
    await page.locator('[data-scenario="justin_568"]').click();
    await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
    await page.getByRole('button', { name:'Begin', exact:true }).click();
    const held = await page.evaluate(function () {
      FB.game.setPaused(true);
      FB.ui.refresh();
      FB.ui.showTab('actions', { history:false });
      return { rows:FB.directSettlements(FB.state).length,
        copies:FB.buildingWorldCount(FB.state, 'hagia_sophia') };
    });
    expect(held.copies).toBe(1);
    expect(held.rows).toBeGreaterThan(1);
    const summary = page.locator('#tab-actions .bldsummary');
    const home = summary.locator('[data-bldprov="constantinople"][data-bldsett="0"] .bldlandmark')
      .filter({ hasText:'Hagia Sophia' });
    async function mentions() {
      return (await summary.textContent()).split('Hagia Sophia').length - 1;
    }
    // Hundreds of settlements: a row only for those with a building or ruin.
    const rows = await summary.locator('.bldprov').count();
    expect(rows).toBeLessThan(held.rows);
    await expect(summary.locator('.bldempty')).toHaveText((held.rows - rows) + ' other settlements have no buildings.');
    await expect(home).toHaveText('⛪ Hagia Sophia');
    expect(await mentions()).toBe(1);
    await expect(summary).not.toContainText('No Hagia Sophia');
    await expect(summary.locator('.bldcolhead').filter({ hasText:'Hagia Sophia' })).toHaveCount(0);

    await page.evaluate(function () { FB.ui.showBuildings('constantinople'); });
    const card = page.locator('[data-building-card="hagia_sophia"]');
    await expect(card).toContainText('Standing in Constantinople');
    await expect(card).not.toContainText('built in this county');
    await expect(card).not.toContainText('First copy');
    await expect(card).not.toContainText('Repeat copy');

    // A ruined landmark says so on the same row and on its card.
    await page.evaluate(function () {
      FB.ui.closeModal();
      FB.state.buildings.constantinople.filter(function (r) { return r.id === 'hagia_sophia'; })[0].ruined = true;
      FB.invalidateBuildingIndex(FB.state, 'constantinople');
      FB.ui.refresh();
    });
    await expect(home).toHaveText('⛪ Ruins of Hagia Sophia');
    expect(await mentions()).toBe(1);
    await page.evaluate(function () { FB.ui.showBuildings('constantinople'); });
    await expect(card).toContainText('In ruins in Constantinople');
    await expect(card).not.toContainText('built in this county');
    await expect(card).not.toContainText('Repeat copy');
  });

test('a mod that places one landmark twice through inherited works is refused without side effects',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (mod) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const bridge = { countyId:'lm_ford', siteId:'lm_ford_bridge', buildingId:'lm_valley_bridge',
        condition:'standing' };
      function review(rows) {
        const copy = JSON.parse(JSON.stringify(mod));
        delete copy.bookmarks.lm_valley.openingLandmarks;
        const placements = copy.bookmarks.lm_valley.revisions.works.openingInfrastructure.placements;
        rows.forEach(function (row) { placements.push(row); });
        return FB.mods.validate(copy);
      }
      const once = review([bridge]);
      const twice = review([bridge, Object.assign({}, bridge,
        { countyId:'lm_meadow', siteId:'lm_meadow_hall' })]).join('\n');
      return { once:once, twice:twice,
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    }, valleyMod);
    expect(result.once).toEqual([]);
    // Two counties, so no county construction limit would have refused it.
    expect(result.twice).toContain('Bookmark lm_valley: openingInfrastructure: placement 3 repeats a landmark; ' +
      'only one can exist in the world.');
    expect(result.pure).toBe(true);
  });

test('the compiled inherited inventory of an imported world applies no part of a repeated landmark',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [valleyMod]);
    await prepareGameContent(page);
    const result = await page.evaluate(function () {
      const world = JSON.parse(JSON.stringify(FB.bookmark('lm_valley')));
      delete world.revisions;
      delete world.openingLandmarks;
      const bridge = { countyId:'lm_ford', siteId:'lm_ford_bridge', buildingId:'lm_valley_bridge',
        condition:'standing' };
      const shrine = { countyId:'lm_heights', siteId:'lm_heights_hall', buildingId:'lm_valley_shrine',
        condition:'ruined' };
      function elsewhere(row) {
        return Object.assign({}, row, { countyId:'lm_meadow', siteId:'lm_meadow_hall' });
      }
      function compile(rows) {
        world.openingInfrastructure = { version:1, placements:rows };
        const plan = FB.compileOpeningInfrastructure(world);
        return { placed:plan.placements.map(function (row) { return row.countyId + ':' + row.buildingId; }),
          errors:plan.errors };
      }
      return { once:compile([bridge, shrine]),
        twice:compile([bridge, elsewhere(bridge), shrine, elsewhere(shrine)]) };
    });
    expect(result.once).toEqual({ placed:['lm_ford:lm_valley_bridge', 'lm_heights:lm_valley_shrine'], errors:[] });
    expect(result.twice).toEqual({ placed:[], errors:[
      'openingInfrastructure: placement 1 repeats a landmark; only one can exist in the world.',
      'openingInfrastructure: placement 3 repeats a landmark; only one can exist in the world.'
    ] });
  });
