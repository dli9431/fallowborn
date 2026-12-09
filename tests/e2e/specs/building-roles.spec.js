'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/fortifications.js',
  'js/actions.js',
  'js/events.js',
  'js/mods.js',
  'js/world.js',
  'js/population.js',
  'data/map_data.js', 'data/buildings_learning_care.js', 'data/buildings_waterworks.js',
  'data/buildings_baths_headworks.js', 'data/buildings_early_worship.js',
  'data/buildings_early_industry.js', 'data/buildings_boathouses.js',
  'data/buildings_fish_drying.js', 'data/buildings_seasonal_pasture.js',
  'data/buildings_general.js',
  'data/buildings_late_antique.js',
  'data/buildings_early_medieval.js',
  'data/buildings_high_medieval.js',
  'data/buildings_landmarks.js',
  'data/events_noble.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Exact authored priority order, including the later regional buildings. */
const AI_ORDER = [
  'cathedral', 'university', 'guildhall', 'arsenal', 'foundry', 'exchange',
  'hospital', 'mill', 'windmill', 'market', 'harbor', 'granary', 'bridge',
  'temple', 'library', 'keep', 'barracks', 'hospice', 'aqueduct',
  'qanat_waterworks', 'urban_cisterns', 'public_bath', 'monastic_house',
  'diversion_headworks', 'paper_workshop', 'bloomery_smithy', 'boathouse',
  'fish_drying_station', 'shieling'
];
const SETTLEMENT_DRAW = ['bridge', 'harbor', 'market', 'mill'];

test('shipped buildings declare known roles and exactly one fortification',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const ids = Object.keys(FBDATA.buildings);
      return {
        errors:FB.validateBuildingData(FBDATA.buildings, true),
        fortification:FB.fortificationBuildingId(),
        unknown:ids.filter(function (id) {
          return !FB.BUILDING_ROLES[FBDATA.buildings[id].role];
        }),
        /* A role named like a building id would keep that id quoted in
           engine code and hide it from the content-id ratchet. */
        roleNamedLikeBuilding:Object.keys(FB.BUILDING_ROLES).filter(function (role) {
          return Object.prototype.hasOwnProperty.call(FBDATA.buildings, role);
        })
      };
    });
    expect(result.errors).toEqual([]);
    expect(result.fortification).toBe('walls');
    expect(result.unknown).toEqual([]);
    expect(result.roleNamedLikeBuilding).toEqual([]);
  });

test('AI construction order and settlement draw match their authored sets',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const table = FBDATA.buildings;
      /* Cultural building files add buildings later; this pin covers the older catalogue only. */
      const older = Object.keys(table).filter(function (id) {
        return ['general','late_antique','early_medieval','high_medieval','landmarks'].every(function (n) {
          return !Object.prototype.hasOwnProperty.call(FBDATA['buildings_' + n] || {}, id);
        });
      });
      return {
        order:older.filter(function (id) {
          return typeof table[id].aiBuildOrder === 'number';
        }).sort(function (a, b) {
          return table[a].aiBuildOrder - table[b].aiBuildOrder;
        }),
        draw:older.filter(function (id) {
          return table[id].settlementDraw === true;
        }).sort()
      };
    });
    expect(result.order).toEqual(AI_ORDER);
    expect(result.draw).toEqual(SETTLEMENT_DRAW);
  });

test('a regional building with an existing role acts in that role',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(function () {
      FB.mods.apply({
        buildings:{
          e2e_horreum:{
            role:'food_store', name:'Horreum', icon:'🌾', cost:40, upkeep:1,
            populationFamineProtection:0.35, desc:'A test storehouse.'
          }
        }
      });
    });
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const state = FB.state;
      const home = state.player.provinceId;
      state.player.tier = 4;
      state.player.provs = [home];
      state.holder[home] = state.owner[home] = 'player';
      FB.foundPlayerRealm(state);
      FB.invalidateSettlementLordships(state);
      state.buildings[home] = [];
      FB.invalidateBuildingIndex(state, home);

      const famine = FBDATA.events.filter(function (ev) {
        return ev.id === 'famine_relief';
      })[0];
      const granaryOption = famine.options[0];
      const before = {
        role:FB.hasBuildingRole(state, 'food_store'),
        option:FB.checkTrigger(state, granaryOption.require, {})
      };

      state.buildings[home].push({ s:0, id:'e2e_horreum' });
      FB.invalidateBuildingIndex(state, home);
      return {
        before:before,
        role:FB.buildingRole('e2e_horreum'),
        fortification:FB.isFortificationBuilding('e2e_horreum'),
        hasRole:FB.hasBuildingRole(state, 'food_store'),
        option:FB.checkTrigger(state, granaryOption.require, {}),
        notRole:FB.checkTrigger(state, { notBuildingRoles:['food_store'] }, {}),
        granaryStillAbsent:FB.hasBuilding(state, 'granary')
      };
    });

    expect(result.before).toEqual({ role:false, option:false });
    expect(result.role).toBe('food_store');
    expect(result.fortification).toBe(false);
    expect(result.hasRole).toBe(true);
    expect(result.option).toBe(true);
    expect(result.notRole).toBe(false);
    expect(result.granaryStillAbsent).toBe(false);
  });

test('mod buildings must keep roles valid and a single fortification',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      function attempt(buildings) {
        try {
          FB.mods.apply({ buildings:buildings });
          return '';
        } catch (error) {
          return String(error && error.message || error);
        }
      }
      const base = { name:'Test', icon:'🏠', cost:10, desc:'A test building.' };
      function building(extra) { return Object.assign({}, base, extra); }
      return {
        unknownRole:attempt({ e2e_unknown:building({ role:'mystery' }) }),
        secondFort:attempt({ e2e_castrum:building({ role:'fortification', fort:true }) }),
        fortWithoutRole:attempt({ e2e_tower:building({ fort:true }) }),
        fortRoleWithoutFlag:attempt({ e2e_palisade:building({ role:'fortification' }) }),
        badOrder:attempt({ e2e_order:building({ role:'civic', aiBuildOrder:'first' }) }),
        unknownTableUnchanged:!Object.prototype.hasOwnProperty.call(FBDATA.buildings, 'e2e_unknown'),
        legacy:attempt({ e2e_legacy:building({}) }),
        legacyRole:FB.buildingRole('e2e_legacy'),
        explicitUnassigned:attempt({ e2e_unassigned:building({ role:'unassigned' }) }),
        unassignedRole:FB.buildingRole('e2e_unassigned'),
        fortification:FB.fortificationBuildingId()
      };
    });

    expect(result.unknownRole).toMatch(/unknown role mystery/);
    expect(result.secondFort).toMatch(/Exactly one building/);
    expect(result.fortWithoutRole).toMatch(/Exactly one building/);
    expect(result.fortRoleWithoutFlag).toMatch(/fort exactly when/);
    expect(result.badOrder).toMatch(/aiBuildOrder/);
    expect(result.unknownTableUnchanged).toBe(true);
    expect(result.legacy).toMatch(/Building e2e_legacy needs a role/);
    expect(result.legacyRole).toBe(null);
    expect(result.explicitUnassigned).toBe('');
    expect(result.unassignedRole).toBe('unassigned');
    expect(result.fortification).toBe('walls');
  });
