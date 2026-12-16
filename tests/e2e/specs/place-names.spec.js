'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/cultures.js',
  'js/place_names.js',
  'js/schema.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const norseMod = require('../fixtures/authoring/place-names-norse.json');
const ageingMod = require('../fixtures/authoring/place-names-ageing.json');

test.describe.configure({ mode:'parallel' });

test('the shipped tables are valid and cultures find their group through ancestors', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const names = FB.placeNames, rng = FB.getRngState();
    const before = JSON.stringify([FBDATA.placeNameGroups, FBDATA.placeNames, FBDATA.placeSiteNames]);
    const groups = {};
    ['roman', 'hispano_roman', 'gallo_roman', 'arabic', 'andalusi', 'berber', 'moorish', 'iberian',
      'gothic', 'suevic', 'norse', 'no_such_culture'].forEach(function (id) { groups[id] = names.groupOf(id); });
    return {
      faults:names.faults(FBDATA), groups:groups, none:names.groupOf(null),
      unlisted:[names.entryFor('no_such_county', 'latin'), names.entry('no_such_county', 'latin'),
        names.aged('no_such_county', 'latin', 900), names.headName('no_such_county', 'latin')],
      pure:rng === FB.getRngState() &&
        before === JSON.stringify([FBDATA.placeNameGroups, FBDATA.placeNames, FBDATA.placeSiteNames])
    };
  });
  expect(result).toEqual({
    faults:[],
    groups:{ roman:'latin', hispano_roman:'latin', gallo_roman:'latin', arabic:'arabic', andalusi:'arabic',
      berber:'arabic', moorish:'mauri', iberian:'iberian_romance', gothic:null, suevic:null, norse:null,
      no_such_culture:null },
    none:null, unlisted:[null, null, null, null], pure:true
  });
});

test('two JSON mods add their own groups, names, ageing and settlement names', async function ({ page }, info) {
  await openGameWithMods(page, info, [norseMod, ageingMod]);
  const result = await page.evaluate(function () {
    const names = FB.placeNames;
    function id(entry) { return entry && entry.id; }
    return {
      york:{ group:names.groupOf('norse'), norse:id(names.entryFor('york', names.groupOf('norse'))),
        // No group uses the English entry, so no culture takes it over by itself.
        english:names.entryFor('york', names.groupOf('english')),
        head:names.headName('york', 'norse'), aged:id(names.aged('york', 'norse', 1400)) },
      london:{ group:names.groupOf('e2e_londoner'), parent:names.groupOf('english'),
        entry:id(names.entryFor('london', 'e2e_saxon')),
        aged:[800, 886, 887, 1100, 1101].map(function (year) { return id(names.aged('london', 'early', year)); }),
        heads:['early', 'burh', 'late'].map(function (entry) { return names.headName('london', entry); }) },
      site:FBDATA.placeSiteNames.york.names[0].name,
      shippedGroups:FBDATA.placeNameGroups.latin, faults:names.faults(FBDATA)
    };
  });
  expect(result).toEqual({
    york:{ group:'e2e_norse_towns', norse:'norse', english:null, head:'Jorvik', aged:'norse' },
    london:{ group:'e2e_saxon', parent:null, entry:'early',
      aged:['early', 'early', 'burh', 'burh', 'late'], heads:[null, 'Lunden', null] },
    site:'Eoforwicceaster', shippedGroups:['roman'], faults:[]
  });
});

test('a faulty table is refused by name before anything changes', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const before = JSON.stringify([FBDATA.placeNameGroups, FBDATA.placeNames, FBDATA.placeSiteNames]);
    function county(names, extra) {
      return { name:'Faulty', placeNames:{ york:Object.assign({ names:names }, extra) } };
    }
    const good = { id:'one', name:'One', group:'latin' };
    const mods = {
      notTable:{ name:'Faulty', placeNames:[] },
      county:{ name:'Faulty', placeNames:{ no_such_county:{ names:[good] } } },
      site:{ name:'Faulty', placeSiteNames:{ no_such_site:{ names:[good] } } },
      culture:{ name:'Faulty', placeNameGroups:{ probe:['no_such_culture'] } },
      sharedCulture:{ name:'Faulty', placeNameGroups:{ probe:['roman'] } },
      empty:county([]),
      group:county([{ id:'one', name:'One', group:'no_such_group' }]),
      sameId:county([good, { id:'one', name:'Two' }]),
      sameGroup:county([good, { id:'two', name:'Two', group:'latin' }]),
      untilAlone:county([{ id:'one', name:'One', until:900 }]),
      unknownTarget:county([{ id:'one', name:'One', until:900, becomes:'two' }]),
      circle:county([{ id:'one', name:'One', until:900, becomes:'two' }, { id:'two', name:'Two', until:950, becomes:'one' }]),
      markup:county([{ id:'one', name:'<b>One</b>' }]),
      field:county([good], { colour:'red' })
    };
    const faults = {};
    Object.keys(mods).forEach(function (key) { faults[key] = FB.mods.validate(mods[key]); });
    return { faults:faults, valid:FB.mods.validate(county([good])),
      unchanged:before === JSON.stringify([FBDATA.placeNameGroups, FBDATA.placeNames, FBDATA.placeSiteNames]) };
  });
  const paths = {
    notTable:'placeNames', county:'placeNames.no_such_county', site:'placeSiteNames.no_such_site',
    culture:'placeNameGroups.probe[0]', sharedCulture:'placeNameGroups', empty:'placeNames.york.names',
    group:'placeNames.york.names[0].group', sameId:'placeNames.york.names[0]', sameGroup:'placeNames.york.names',
    untilAlone:'placeNames.york.names', unknownTarget:'placeNames.york.names', circle:'placeNames.york.names',
    markup:'placeNames.york.names[0].name', field:'placeNames.york.colour'
  };
  expect(Object.keys(result.faults).sort()).toEqual(Object.keys(paths).sort());
  Object.keys(paths).forEach(function (key) {
    expect(result.faults[key], key).toHaveLength(1);
    expect(result.faults[key][0], key).toContain(paths[key]);
  });
  expect(result.valid).toEqual([]);
  expect(result.unchanged).toBe(true);
});
