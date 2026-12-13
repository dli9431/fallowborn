'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/fortifications.js',
  'js/technology.js',
  'data/map_data.js',
  'data/buildings_general.js',
  'data/buildings_late_antique.js',
  'data/buildings_early_medieval.js',
  'data/buildings_high_medieval.js',
  'data/buildings_landmarks.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

const FILES = [
  { name:'general', kind:'general' },
  { name:'late_antique', kind:'special' },
  { name:'early_medieval', kind:'special' },
  { name:'high_medieval', kind:'special' },
  { name:'landmarks', kind:'landmark' }
];

/* Contract rules 6, 7 and 11 for every building the five cultural files add.
   The files may be empty; each later card adds its own entries and this spec
   checks them without listing ids. */
test('cultural building files register and every building in them keeps the size, technology and role rules',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (files) {
      const reviews = FBDATA.techImpactReviews.features;
      const report = {
        tables:{}, ownerCount:{}, faults:[], errors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true)
      };
      const owners = {};
      files.forEach(function (file) {
        const table = FBDATA['buildings_' + file.name];
        report.tables[file.name] = !!table && typeof table === 'object' && !Array.isArray(table);
        Object.keys(table || {}).forEach(function (id) {
          owners[id] = (owners[id] || 0) + 1;
          const def = FBDATA.buildings[id];
          const fault = function (text) { report.faults.push(id + ': ' + text); };
          if (!def) { fault('missing from FBDATA.buildings'); return; }
          if (JSON.stringify(def) !== JSON.stringify(table[id])) fault('registered copy differs from its table');
          if (def === table[id]) fault('registered record shares its source object');

          /* Rule 6 */
          const requirement = typeof def.requiresTech === 'string' ? [def.requiresTech]
            : Array.isArray(def.requiresTech) ? def.requiresTech : [];
          if (!requirement.length) fault('needs at least one technology');
          requirement.forEach(function (techId) {
            if (!FBDATA.tech[techId]) fault('unknown technology ' + techId);
          });
          const review = reviews['building_' + id];
          if (!review) fault('needs a technology impact review named building_' + id);
          else {
            if (review.mode !== 'hard') fault('review must be hard');
            if (!Array.isArray(review.tech) || !review.tech.length) fault('review must name technologies');
            else requirement.forEach(function (techId) {
              if (review.tech.indexOf(techId) < 0) fault('review omits required technology ' + techId);
            });
            if (typeof review.fallback !== 'string' || !review.fallback.trim()) fault('review must name a fallback');
          }
          if (typeof def.role !== 'string' || !FB.BUILDING_ROLES[def.role] || def.role === 'unassigned')
            fault('needs a real role');
          if (def.fort) fault('only walls is a fortification');
          if (typeof def.cost !== 'number' || !isFinite(def.cost)) fault('needs a cost');
          if (typeof def.upkeep !== 'number' || !isFinite(def.upkeep) || def.upkeep < 0) fault('needs an upkeep');

          /* Rule 7, rule 8 and rule 11 */
          const scope = def.applicability || {};
          const research = def.research || 0;
          if (file.kind === 'general') {
            if (def.cost < 35 || def.cost > 120) fault('general cost must be 35 to 120');
            ['cultures', 'religions', 'faiths'].forEach(function (key) {
              if (scope[key] !== undefined) fault('general buildings take no ' + key + ' requirement');
            });
            if (def.affinity !== undefined) fault('general buildings take no affinity');
          } else if (file.kind === 'special') {
            if (def.cost < 60 || def.cost > 180) fault('special cost must be 60 to 180');
            if (def.maxCounty !== 1) fault('special buildings allow one per county');
            if (research > 1) fault('special research is at most 1');
            if (!def.affinity || typeof def.affinity !== 'object' || !def.affinity.rulerBonus || !def.affinity.countyBonus)
              fault('special buildings need affinity with rulerBonus and countyBonus');
          } else {
            if (def.cost < 500 || def.cost > 1200) fault('landmark cost must be 500 to 1200');
            if (research > 2) fault('landmark research is at most 2');
            if (def.maxCounty !== 1 && def.maxRealm !== 1 && def.maxWorld !== 1)
              fault('a landmark is one of a kind');
          }
          /* Rule 10 */
          if (scope.eras !== undefined) fault('applicability uses dates, not eras');
        });
      });
      report.duplicates = Object.keys(owners).filter(function (id) { return owners[id] > 1; });
      return report;
    }, FILES);
    expect(result.tables).toEqual({ general:true, late_antique:true, early_medieval:true, high_medieval:true, landmarks:true });
    expect(result.errors).toEqual([]);
    expect(result.techErrors).toEqual([]);
    expect(result.faults).toEqual([]);
    expect(result.duplicates).toEqual([]);
  });

test('building names and descriptions in the cultural files are plain literal text',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (files) {
      const faults = [];
      function texts(value) {
        if (typeof value === 'string') return [value];
        if (value && typeof value === 'object') {
          return Object.keys(value).map(function (key) { return value[key]; })
            .filter(function (text) { return typeof text === 'string'; });
        }
        return [];
      }
      files.forEach(function (file) {
        const table = FBDATA['buildings_' + file.name] || {};
        Object.keys(table).forEach(function (id) {
          ['name', 'desc'].forEach(function (field) {
            const list = texts(table[id][field]);
            if (!list.length) faults.push(id + ': ' + field + ' is missing');
            list.forEach(function (text) {
              if (text.indexOf('—') >= 0) faults.push(id + ': ' + field + ' has an em dash');
              if (text.indexOf("'") >= 0) faults.push(id + ': ' + field + ' needs the typographic apostrophe');
              if (text.indexOf('`') >= 0 || text.indexOf('${') >= 0) faults.push(id + ': ' + field + ' is a template');
            });
          });
        });
      });
      return faults;
    }, FILES);
    expect(result).toEqual([]);
  });

test('the five building files load after the existing building and technology data and before the engine',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (files) {
      const scripts = Array.from(document.scripts).map(function (el) { return el.getAttribute('src'); }).filter(Boolean);
      const at = function (name) { return scripts.indexOf(name); };
      const older = scripts.filter(function (src) {
        return /^data\/(buildings_|technology)/.test(src) &&
          !files.some(function (file) { return src === 'data/buildings_' + file.name + '.js'; });
      });
      const newer = files.map(function (file) { return at('data/buildings_' + file.name + '.js'); });
      return {
        present:newer.every(function (index) { return index >= 0; }),
        afterOlder:newer.every(function (index) {
          return older.every(function (src) { return at(src) < index; });
        }),
        beforeEngine:newer.every(function (index) { return index < at('js/model.js') && index < at('js/world.js'); }),
        inOrder:newer.every(function (index, i) { return i === 0 || index > newer[i - 1]; })
      };
    }, FILES);
    expect(result).toEqual({ present:true, afterOlder:true, beforeEngine:true, inOrder:true });
  });

test('each building file rejects an id that another building file already registered',
  async function ({ page }, testInfo) {
    const sources = {};
    FILES.forEach(function (file) {
      sources[file.name] = fs.readFileSync(path.resolve(__dirname, '../../../data/buildings_' + file.name + '.js'), 'utf8');
    });
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const out = {};
      Object.keys(input.sources).forEach(function (name) {
        const marker = 'FBDATA.buildings_' + name + ' = ';
        const source = input.sources[name];
        const at = source.indexOf(marker + '{');
        if (at < 0) { out[name] = 'table literal not found'; return; }
        // The tables are filled, so the copy goes in first and is the first id registered.
        // Some files record their technology reviews before registering.
        const detached = { buildings:{ mill:{ name:'Kept', cost:1 } }, techImpactReviews:{ features:{} } };
        const edited = source.replace(marker + '{', marker + '{mill:{name:"Copy",cost:2},');
        try {
          new Function('window', 'FBDATA', edited)({ FBDATA:detached }, detached);
          out[name] = 'accepted';
        } catch (error) {
          out[name] = String(error && error.message) + '|' + detached.buildings.mill.name;
        }
      });
      return out;
    }, { sources:sources });
    expect(result).toEqual({
      general:'Duplicate building: mill|Kept',
      late_antique:'Duplicate building: mill|Kept',
      early_medieval:'Duplicate building: mill|Kept',
      high_medieval:'Duplicate building: mill|Kept',
      landmarks:'Duplicate building: mill|Kept'
    });
  });

test('the live catalogue keeps every older building unchanged beside the new files',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (files) {
      const added = {};
      files.forEach(function (file) {
        Object.keys(FBDATA['buildings_' + file.name] || {}).forEach(function (id) { added[id] = true; });
      });
      const older = Object.keys(FBDATA.buildings).filter(function (id) { return !added[id]; });
      return { older:older.length, hasWalls:!!FBDATA.buildings.walls, hasMill:!!FBDATA.buildings.mill };
    }, FILES);
    expect(result.older).toBe(31);
    expect(result.hasWalls).toBe(true);
    expect(result.hasMill).toBe(true);
  });
