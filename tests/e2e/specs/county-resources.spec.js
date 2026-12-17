'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/county_resources.js', 'data/geographies.js', 'data/bookmarks.js', 'data/counties.js',
  'js/county_resources.js', 'js/world.js', 'js/mods.js', 'js/ui_panels.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* County resources (docs/MODDING.md, County resources): a derived list of
   resources per county from terrain and live development, changed by the
   highest of a bookmark, geography or shipped override. Nothing reads them
   for results yet, so reading them never touches the seeded state. */

const ISLE = {
  bounds:{ lonMin:120, lonMax:150, latMin:-46, latMax:-28 },
  land:[[125, -44, 145, -44, 145, -30, 125, -30]], gridWidth:900,
  provinces:[{ id:'e2e_bay', x:135, y:-35, terrain:'farmland' },
    { id:'e2e_cape', x:140, y:-40, terrain:'hills' }],
  climate:{ zone:'northern_temperate', provinces:{} }
};

test('shipped county resource data is valid and derives resources from terrain and development',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const levels = {};
      ['farmland', 'forest', 'hills', 'steppe', 'marsh', 'mountains', 'desert', 'tundra']
        .forEach(function (terrain) {
          levels[terrain] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10].map(function (dev) {
            return FB.countyResourceDefaults(terrain, dev);
          });
        });
      return {
        faults:FB.validateCountyResourceData(),
        geographyFaults:FB.validateGeography('europe_regional'),
        ids:FB.countyResourceIds(),
        levels:levels,
        unknownTerrain:FB.countyResourceDefaults('lava', 5),
        badDevelopment:FB.countyResourceDefaults('farmland', 'many'),
        bordeaux:FB.countyResourcesOf('bordeaux', 'farmland', 4),
        bordeauxLow:FB.countyResourcesOf('bordeaux', 'farmland', 1),
        plain:FB.countyResourcesOf('e2e_no_override', 'farmland', 7),
        source:FB.countyResourceOverrideOf('bordeaux').source,
        none:FB.countyResourceOverrideOf('e2e_no_override')
      };
    });
    expect(result.faults).toEqual([]);
    expect(result.geographyFaults).toEqual([]);
    expect(result.ids).toEqual(['grain', 'timber', 'wool', 'horses', 'salt', 'iron', 'wine', 'fish']);
    // development 0 and 1 read as 1; levels rise at the listed developments
    function series(terrain, id) {
      return result.levels[terrain].map(function (map) { return map[id] || 0; });
    }
    expect(series('farmland', 'grain')).toEqual([1, 1, 1, 1, 2, 2, 2, 3, 3, 3]);
    expect(series('forest', 'timber')).toEqual([1, 1, 1, 1, 2, 2, 2, 3, 3, 3]);
    expect(series('hills', 'wool')).toEqual([1, 1, 1, 1, 2, 2, 2, 3, 3, 3]);
    expect(series('steppe', 'horses')).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 3]);
    expect(series('steppe', 'wool')).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 3, 3]);
    expect(series('marsh', 'fish')).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 3, 3]);
    // terrain gives only its own resources; salt, iron, wine and fish are explicit
    expect(Object.keys(result.levels.farmland[5])).toEqual(['grain']);
    expect(Object.keys(result.levels.forest[5])).toEqual(['timber']);
    expect(Object.keys(result.levels.steppe[5]).sort()).toEqual(['horses', 'wool']);
    ['mountains', 'desert', 'tundra'].forEach(function (terrain) {
      result.levels[terrain].forEach(function (map) { expect(map).toEqual({}); });
    });
    expect(result.unknownTerrain).toEqual({});
    expect(result.badDevelopment).toEqual({ grain:1 });
    // the shipped table overrides add wine without removing the derived grain
    expect(result.bordeaux).toEqual([{ id:'grain', level:2 }, { id:'wine', level:2 }]);
    expect(result.bordeauxLow).toEqual([{ id:'grain', level:1 }, { id:'wine', level:2 }]);
    expect(result.plain).toEqual([{ id:'grain', level:3 }]);
    expect(result.source).toBe('table');
    expect(result.none).toBeNull();
  });

test('a geography override replaces the table record and a bookmark override replaces both',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const geography = FBDATA.geographies.europe_regional, bookmark = FB.activeBookmark;
      const state = FB.state, province = FB.world.byId.bordeaux;
      function resources() {
        return FB.countyResourcesAt(state, 'bordeaux').map(function (entry) {
          return entry.id + ':' + entry.level;
        });
      }
      function derived() { return FB.countyResourceDefaults(province.terrain, state.dev.bordeaux); }
      const out = { terrain:province.terrain, derived:derived() };
      try {
        out.table = resources();
        out.tableSource = FB.countyResourceOverrideOf('bordeaux').source;
        geography.countyResources = { provinces:{ bordeaux:{ salt:3, wine:0 } } };
        out.geography = resources();
        out.geographySource = FB.countyResourceOverrideOf('bordeaux').source;
        out.geographyFaults = FB.validateGeography('europe_regional');
        out.otherCounty = FB.countyResourceOverrideOf('dijon').source;
        bookmark.countyResources = { provinces:{ bordeaux:{ iron:1 } } };
        out.bookmark = resources();
        out.bookmarkSource = FB.countyResourceOverrideOf('bordeaux').source;
        // a bookmark with an empty record clears the lower layers' overrides
        bookmark.countyResources = { provinces:{ bordeaux:{} } };
        out.cleared = resources();
        // a detached definition resolves its own layers
        delete bookmark.countyResources;
        out.detached = FB.countyResourceOverrideOf('bordeaux',
          Object.assign({}, bookmark, { countyResources:{ provinces:{ bordeaux:{ fish:2 } } } })).record;
        out.attached = FB.countyResourceOverrideOf('bordeaux').source;
        // removing an override restores the derived default
        geography.countyResources = { provinces:{ bordeaux:{ grain:0 } } };
        out.removed = resources();
      } finally {
        delete geography.countyResources;
        delete bookmark.countyResources;
      }
      out.restored = resources();
      return out;
    });
    expect(result.terrain).toBe('farmland');
    const grain = 'grain:' + result.derived.grain;
    expect(result.table).toEqual([grain, 'wine:2']);
    expect(result.tableSource).toBe('table');
    expect(result.geography).toEqual([grain, 'salt:3']);
    expect(result.geographySource).toBe('geography');
    expect(result.geographyFaults).toEqual([]);
    expect(result.otherCounty).toBe('table');
    expect(result.bookmark).toEqual([grain, 'iron:1']);
    expect(result.bookmarkSource).toBe('bookmark');
    expect(result.cleared).toEqual([grain]);
    expect(result.detached).toEqual({ fish:2 });
    expect(result.attached).toBe('geography');
    expect(result.removed).toEqual([]);
    expect(result.restored).toEqual(result.table);
  });

test('a mod geography carries county resources and invalid ones are rejected',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (isle) {
      function rejected(resources) {
        const geography = Object.assign({}, isle, { countyResources:resources });
        try { FB.mods.apply({ geographies:{ e2e_bad_isle:geography } }); return ''; }
        catch (error) { return error.message; }
      }
      const faults = {
        unknownCounty:rejected({ provinces:{ e2e_nowhere:{ grain:1 } } }),
        unknownResource:rejected({ provinces:{ e2e_bay:{ gold:1 } } }),
        highLevel:rejected({ provinces:{ e2e_bay:{ grain:4 } } }),
        fraction:rejected({ provinces:{ e2e_bay:{ grain:1.5 } } }),
        field:rejected({ provinces:{}, extra:true }),
        notObject:rejected([])
      };
      const unchanged = !FBDATA.geographies.e2e_bad_isle;
      FB.mods.apply({ geographies:{ e2e_isle:Object.assign({}, isle, {
        countyResources:{ provinces:{ e2e_bay:{ salt:3, grain:0 }, e2e_cape:{ iron:2 } } } }) } });
      const saved = FB.activeGeography;
      try {
        FB.activeGeography = FBDATA.geographies.e2e_isle;
        return {
          faults:faults, unchanged:unchanged,
          geographyFaults:FB.validateGeography('e2e_isle'),
          bay:FB.countyResourcesOf('e2e_bay', 'farmland', 4),
          cape:FB.countyResourcesOf('e2e_cape', 'hills', 4)
        };
      } finally {
        FB.activeGeography = saved;
      }
    }, ISLE);
    expect(result.faults.unknownCounty).toContain('unknown county e2e_nowhere');
    expect(result.faults.unknownResource).toContain('unknown resource gold');
    expect(result.faults.highLevel).toContain('level outside 0 to 3');
    expect(result.faults.fraction).toContain('level outside 0 to 3');
    expect(result.faults.field).toContain('unknown field extra');
    expect(result.faults.notObject).toContain('countyResources must be an object');
    expect(result.unchanged).toBe(true);
    expect(result.geographyFaults).toEqual([]);
    expect(result.bay).toEqual([{ id:'salt', level:3 }]);
    expect(result.cape).toEqual([{ id:'wool', level:2 }, { id:'iron', level:2 }]);
  });

test('county resource validation reports each fault and changes nothing',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const before = [JSON.stringify(FBDATA.countyResources), FB.getRngState(), FB.getUidCounter()];
      function fresh() { return JSON.parse(JSON.stringify(FBDATA.countyResources)); }
      function faultsOf(edit) {
        const table = fresh();
        edit(table);
        return FB.validateCountyResourceData(table);
      }
      const out = {
        notObject:FB.validateCountyResourceData(null),
        noKinds:faultsOf(function (t) { t.kinds = {}; }),
        noName:faultsOf(function (t) { t.kinds.grain = {}; }),
        badId:faultsOf(function (t) { t.kinds.Bad_Id = { name:'Bad' }; }),
        noTerrain:faultsOf(function (t) { delete t.terrainDefaults; }),
        notList:faultsOf(function (t) { t.terrainDefaults.farmland = {}; }),
        unknownKind:faultsOf(function (t) { t.terrainDefaults.farmland[0].resource = 'gold'; }),
        twice:faultsOf(function (t) { t.terrainDefaults.forest.push({ resource:'timber', levelAtDev:[1] }); }),
        falling:faultsOf(function (t) { t.terrainDefaults.hills[0].levelAtDev = [4, 4, 7]; }),
        tooMany:faultsOf(function (t) { t.terrainDefaults.hills[0].levelAtDev = [1, 2, 3, 4]; }),
        zero:faultsOf(function (t) { t.terrainDefaults.hills[0].levelAtDev = [0]; }),
        overrideKind:faultsOf(function (t) { t.overrides.bordeaux = { gold:1 }; }),
        overrideLevel:faultsOf(function (t) { t.overrides.bordeaux = { wine:4 }; }),
        overrideShape:faultsOf(function (t) { t.overrides.bordeaux = 3; }),
        overrideId:faultsOf(function (t) { t.overrides.Bad = {}; }),
        assignment:{
          missing:FB.countyResourceAssignmentFaults({ provinces:{ ghost:{ grain:1 } } }, { bordeaux:true }),
          noIds:FB.countyResourceAssignmentFaults({ provinces:{ ghost:{ grain:1 } } }),
          shape:FB.countyResourceAssignmentFaults({ provinces:[] }),
          valid:FB.countyResourceAssignmentFaults({ provinces:{ bordeaux:{ grain:0, wine:3 } } },
            { bordeaux:true }),
          empty:FB.countyResourceAssignmentFaults({})
        }
      };
      const bookmark = FB.bookmark('867');
      out.bookmarkBaseline = FB.validateBookmark(bookmark);
      out.bookmarkBad = FB.validateBookmark(Object.assign({}, bookmark, {
        countyResources:{ provinces:{ e2e_nowhere:{ grain:1 }, bordeaux:{ wine:9 } } } }));
      out.after = [JSON.stringify(FBDATA.countyResources), FB.getRngState(), FB.getUidCounter()];
      out.before = before;
      return out;
    });
    expect(result.notObject).toEqual(['countyResources must be an object.']);
    expect(result.noKinds[0]).toContain('kinds must be a non-empty object');
    expect(result.noName.join('|')).toContain('county resource grain needs a name');
    expect(result.badId.join('|')).toContain('county resource Bad_Id needs a snake_case id');
    expect(result.noTerrain.join('|')).toContain('terrainDefaults must be an object');
    expect(result.notList.join('|')).toContain('terrain farmland needs a list of resource rows');
    expect(result.unknownKind.join('|')).toContain('terrain farmland has a row naming an unknown resource');
    expect(result.twice.join('|')).toContain('terrain forest lists timber twice');
    ['falling', 'tooMany', 'zero'].forEach(function (key) {
      expect(result[key].join('|')).toContain('terrain hills gives wool levelAtDev as one to 3 rising whole developments');
    });
    expect(result.overrideKind.join('|')).toContain('override bordeaux names unknown resource gold');
    expect(result.overrideLevel.join('|')).toContain('override bordeaux gives wine a level outside 0 to 3');
    expect(result.overrideShape.join('|')).toContain('override bordeaux must map resource ids to levels');
    expect(result.overrideId.join('|')).toContain('override Bad needs a snake_case county id');
    expect(result.assignment.missing.join('|')).toContain('unknown county ghost');
    expect(result.assignment.noIds).toEqual([]);
    expect(result.assignment.shape.join('|')).toContain('provinces must map county ids');
    expect(result.assignment.valid).toEqual([]);
    expect(result.assignment.empty).toEqual([]);
    expect(result.bookmarkBad.length).toBe(result.bookmarkBaseline.length + 2);
    expect(result.bookmarkBad.join('|')).toContain('unknown county e2e_nowhere');
    expect(result.bookmarkBad.join('|')).toContain('county bordeaux gives wine a level outside 0 to 3');
    expect(result.after).toEqual(result.before);
  });

test('the county sheet shows resources and reading them leaves the seeded state unchanged',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      const geography = FBDATA.geographies.europe_regional;
      function row() {
        FB.ui.selectProvince(pid);
        const cell = document.querySelector('#tab-prov [data-county-resources="' + pid + '"]');
        const label = cell && cell.parentElement.parentElement.querySelector('span');
        return cell ? { value:cell.textContent.trim(), label:label.textContent.trim() } : null;
      }
      const stamp = function () {
        return [FB.getRngState(), FB.getUidCounter(), JSON.stringify(s)];
      };
      const before = stamp();
      let all = 0;
      FB.world.provs.forEach(function (province) {
        all += FB.countyResourcesAt(s, province.id).length;
        FB.countyResourcesText(s, province.id);
      });
      const afterReads = stamp();
      const wasteland = FB.world.provs.filter(function (province) { return province.wasteland; })[0];
      const out = { pid:pid, expected:FB.countyResourcesText(s, pid), all:all,
        scenery:wasteland ? FB.countyResourcesAt(s, wasteland.id) : [],
        sameReads:JSON.stringify(before) === JSON.stringify(afterReads),
        saved:JSON.stringify(s).indexOf('ountyResource') >= 0 };
      try {
        out.plain = row();
        geography.countyResources = { provinces:{ [pid]:{ salt:3, iron:2 } } };
        out.override = row();
        out.overrideExpected = FB.countyResourcesText(s, pid);
      } finally {
        delete geography.countyResources;
        FB.ui.selectProvince(pid);
      }
      return out;
    });
    expect(result.all).toBeGreaterThan(0);
    expect(result.scenery).toEqual([]);
    expect(result.sameReads).toBe(true);
    expect(result.saved).toBe(false);
    expect(result.plain.label).toBe('Resources');
    expect(result.plain.value).toBe(result.expected);
    expect(result.override.value).toBe(result.overrideExpected);
    expect(result.override.value).toContain('Salt (rich)');
    expect(result.override.value).toContain('Iron (notable)');
  });
