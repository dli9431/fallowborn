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
      'basque', 'gothic', 'suevic', 'norse', 'no_such_culture'].forEach(function (id) {
      groups[id] = names.groupOf(id, undefined, 1000);
    });
    function county(id, culture, year) {
      const entry = names.entryFor(id, names.groupOf(culture, undefined, year));
      const at = entry && names.aged(id, entry.id, year);
      return at && [at.name, names.headName(id, at.id)];
    }
    return {
      faults:names.faults(FBDATA), groups:groups, none:names.groupOf(null, undefined, 1000),
      // Later names do not reach back: a Basque or Berber king of 480 changes none.
      early:[names.groupOf('basque', undefined, 480), names.groupOf('berber', undefined, 480),
        names.groupOf('hispano_roman', undefined, 480)],
      iberia:[county('sevilla', 'hispano_roman', 480), county('sevilla', 'gothic', 600),
        county('sevilla', 'andalusi', 867), county('sevilla', 'iberian', 1250),
        county('aragon', 'arabic', 800), county('murcia', 'andalusi', 800), county('murcia', 'andalusi', 867),
        county('coruna', 'iberian', 1100), county('coruna', 'iberian', 1241), county('urgell', 'arabic', 800)],
      unlisted:[names.entryFor('no_such_county', 'latin'), names.entry('no_such_county', 'latin'),
        names.aged('no_such_county', 'latin', 900), names.headName('no_such_county', 'latin')],
      pure:rng === FB.getRngState() &&
        before === JSON.stringify([FBDATA.placeNameGroups, FBDATA.placeNames, FBDATA.placeSiteNames])
    };
  });
  expect(result).toEqual({
    faults:[],
    groups:{ roman:'latin', hispano_roman:'latin', gallo_roman:'latin', arabic:'arabic', andalusi:'arabic',
      berber:'arabic', moorish:'mauri', iberian:'iberian_romance', basque:'iberian_romance', gothic:null,
      suevic:null, norse:null, no_such_culture:null },
    none:null, early:[null, null, 'latin'],
    iberia:[['Hispalis', 'Hispalis'], null, ['Ishbiliya', 'Ishbiliya'], ['Sevilla', 'Sevilla'],
      ['Araghun', 'Jaqa'], ['Tudmir', 'Tudmir'], ['Mursiya', 'Mursiya'], ['Faro', 'Faro'],
      ['A Coruña', 'A Coruña'], null],
    unlisted:[null, null, null, null], pure:true
  });
});

test('two JSON mods add their own groups, names, ageing and settlement names', async function ({ page }, info) {
  await openGameWithMods(page, info, [norseMod, ageingMod]);
  const result = await page.evaluate(function () {
    const names = FB.placeNames;
    function id(entry) { return entry && entry.id; }
    return {
      york:{ group:names.groupOf('norse', undefined, 866), before:names.groupOf('norse', undefined, 865),
        norse:id(names.entryFor('york', 'e2e_norse_towns')),
        // No group uses the English entry, so no culture takes it over by itself.
        english:names.entryFor('york', names.groupOf('english', undefined, 900)),
        head:names.headName('york', 'norse'), aged:id(names.aged('york', 'norse', 1400)) },
      london:{ group:names.groupOf('e2e_londoner', undefined, 480), parent:names.groupOf('english', undefined, 900),
        entry:id(names.entryFor('london', 'e2e_saxon')),
        aged:[800, 886, 887, 1100, 1101].map(function (year) { return id(names.aged('london', 'early', year)); }),
        heads:['early', 'burh', 'late'].map(function (entry) { return names.headName('london', entry); }) },
      site:FBDATA.placeSiteNames.york.names[0].name,
      shippedGroups:FBDATA.placeNameGroups.latin.cultures, faults:names.faults(FBDATA)
    };
  });
  expect(result).toEqual({
    york:{ group:'e2e_norse_towns', before:null, norse:'norse', english:null, head:'Jorvik', aged:'norse' },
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
      culture:{ name:'Faulty', placeNameGroups:{ probe:{ cultures:['no_such_culture'] } } },
      sharedCulture:{ name:'Faulty', placeNameGroups:{ probe:{ cultures:['roman'] } } },
      from:{ name:'Faulty', placeNameGroups:{ probe:{ from:'early', cultures:['norse'] } } },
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
    culture:'placeNameGroups.probe.cultures[0]', sharedCulture:'placeNameGroups', from:'placeNameGroups.probe.from', empty:'placeNames.york.names',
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
