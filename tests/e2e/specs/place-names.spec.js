'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/cultures.js',
  'data/county_names_476.js', 'data/settlement_heads_476.js', 'js/world.js',
  'js/place_names.js',
  'js/day_phases.js',
  'js/schema.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { loadRegion, regionSource } = require('../support/game/place-names');
const norseMod = require('../fixtures/authoring/place-names-norse.json');
const ageingMod = require('../fixtures/authoring/place-names-ageing.json');

test.describe.configure({ mode:'parallel' });

/* Counties each start opens with, as [county name, main settlement name]. */
const OPENINGS = {
  '451':{ sevilla:['Hispalis', 'Hispalis'], avila:['Obila', 'Obila'], alava:['Veleia', 'Suessatium'] },
  '476':{ sevilla:['Hispalis', 'Hispalis'], avila:['Obila', 'Obila'], alava:['Veleia', 'Suessatium'],
    pamplona:['Pompaelo', 'Pompaelo'], mallorca:['Maiorica', 'Palma'] },
  '493':{ oviedo:['Asturia', 'Lucus Asturum'], mallorca:['Maiorica', 'Palma'] },
  '568':{ avila:['Obila', 'Obila'], alava:['Veleia', 'Suessatium'] },
  '634':{ sevilla:['Hispalis', 'Hispalis'], oviedo:['Asturia', 'Lucus Asturum'], alava:['Veleia', 'Suessatium'],
    pamplona:['Pompaelo', 'Pompaelo'], burgos:['Turmogidi', 'Deobrigula'] },
  '711':{ toledo:['Toletum', 'Toletum'], oviedo:['Asturia', 'Lucus Asturum'], alava:['Veleia', 'Suessatium'],
    pamplona:['Pompaelo', 'Pompaelo'], murcia:['Carthago Nova', 'Carthago Nova'] },
  /* Murcia and Coruña have only generated settlements in 800, which keep their names. */
  '800':{ sevilla:['Ishbiliya', 'Ishbiliya'], toledo:['Tulaytula', 'Tulaytula'],
    murcia:['Tudmir', 'Alcalar'], coruna:['Faro', 'Fuenmolinos'] },
  '867':{ sevilla:['Ishbiliya', 'Ishbiliya'], toledo:['Tulaytula', 'Tulaytula'], murcia:['Mursiya', 'Mursiya'],
    granada:['Ilbira', 'Ilbira'], almeria:['Bajjana', 'Bajjana'], cuenca:['Shantabariyya', 'Shantabariyya'],
    coruna:['Faro', 'Faro'], pamplona:['Pamplona', 'Pamplona'], barcelona:['Barcelona', 'Barcelona'] },
  '1066':{ granada:['Gharnata', 'Gharnata'], almeria:['al-Mariyya', 'al-Mariyya'], cuenca:['Qunka', 'Qunka'],
    coruna:['Faro', 'Faro'], barcelona:['Barcelona', 'Barcelona'] },
  '1096':{ toledo:['Tulaytula', 'Tulaytula'], valencia:['Balansiya', 'Balansiya'] },
  '1204':{ lisboa:['Lisboa', 'Lisboa'], valencia:['Balansiya', 'Balansiya'], coruna:['Faro', 'Faro'] },
  '1241':{ toledo:['Toledo', 'Toledo'], sevilla:['Ishbiliya', 'Ishbiliya'], mallorca:['Mayurqa', 'Mayurqa'],
    coruna:['A Coruña', 'A Coruña'] }
};

async function openStart(page, info, id) {
  await openTitle(page, info);
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      FB.bookmarkSources.loadDates([id], function (error) {
        if (error) { reject(error); return; }
        FB.bookmarkSources.prepareSetup(id);
        FB.configureReligions();
        FB.configureCultures();
        resolve();
      });
    });
  }, id);
}

/* Activate worlds in turn and read the names each shows for some counties. */
async function openings(page, worlds, ids) {
  return page.evaluate(async function (input) {
    const out = [];
    for (const world of input.worlds) {
      await new Promise(function (resolve, reject) {
        FB.activateBookmark(world.id, null, function (error) { if (error) reject(error); else resolve(); },
          world.revision ? { revision:world.revision } : undefined);
      });
      const shown = {};
      input.ids.forEach(function (id) {
        shown[id] = [FB.world.byId[id].name, FB.world.sitesByProv[id].list[0].name];
      });
      out.push(shown);
    }
    return out;
  }, { worlds:worlds, ids:ids });
}

for (const id of Object.keys(OPENINGS)) {
  test(id + ' opens with the names its counties’ main cultures used', async function ({ page }, info) {
    await openStart(page, info, id);
    const result = await page.evaluate(async function (id) {
      function activate() {
        return new Promise(function (resolve, reject) {
          FB.activateBookmark(id, null, function (error) { if (error) reject(error); else resolve(); });
        });
      }
      const table = FBDATA.placeNames;
      function shared() {
        return JSON.stringify([FBDATA.bookmarks[id], FBDATA.settlementLayouts, FBDATA.settlementSites,
          FBDATA.geographies, table]);
      }
      const before = shared(), shown = {}, repeated = [], changed = [];
      await activate();
      FB.world.provs.forEach(function (province) {
        if (province.wasteland) return;
        const list = FB.world.sitesByProv[province.id].list;
        shown[province.id] = [province.name, list[0].name];
        if (list.slice(1).some(function (site) { return site.name === list[0].name; }))
          repeated.push(province.id + ':' + list[0].name);
      });
      /* Without the table the same world prepares the names it had before. */
      FBDATA.placeNames = {};
      try { await activate(); } finally { FBDATA.placeNames = table; }
      FB.activeBookmark.provinces.forEach(function (row) {
        const now = shown[row.id], head = row.settlements && row.settlements[0];
        if (!now) return;
        const was = [row.name, head ? head.name : now[1]];
        if (was[0] !== now[0] || was[1] !== now[1]) changed.push([row.id, was[0], now[0], was[1], now[1]]);
      });
      return { shown:shown, repeated:repeated, changed:changed, shared:before === shared(),
        strangers:changed.filter(function (row) { return !table[row[0]]; }) };
    }, id);
    const report = JSON.stringify({ id:id, changed:result.changed });
    console.log('PLACE_NAMES_LIVE ' + report);
    await info.attach('place-names-' + id + '.json', { contentType:'application/json', body:Buffer.from(report) });
    Object.keys(OPENINGS[id]).forEach(function (county) {
      expect(result.shown[county], county).toEqual(OPENINGS[id][county]);
    });
    // Only listed counties change, and no shared definition does.
    expect({ strangers:result.strangers, repeated:result.repeated, shared:result.shared })
      .toEqual({ strangers:[], repeated:[], shared:true });
    expect(result.changed.length).toBeGreaterThan(0);
  });
}

test('a retained 476 revision opens with the same names', async function ({ page }, info) {
  await openStart(page, info, '476');
  expect(await openings(page, [{ id:'476', revision:'baseline' }], ['avila', 'alava', 'mallorca', 'sevilla'])).toEqual([
    { avila:['Obila', 'Obila'], alava:['Veleia', 'Suessatium'], mallorca:['Maiorica', 'Palma'], sevilla:['Hispalis', 'Hispalis'] }
  ]);
});

test('a moved county, a county without an entry and a settlement with its own name keep their names', async function ({ page }, info) {
  await openStart(page, info, '867');
  const shared = await page.evaluate(function () {
    const base = FB.bookmark('867', 'baseline');
    FBDATA.bookmarks.e2e_moved_names = Object.assign({}, base, { id:'e2e_moved_names',
      provinces:base.provinces.map(function (row) {
        if (row.id === 'toledo') return Object.assign({}, row, { x:row.x + .2 });
        if (row.id === 'urgell') return Object.assign({}, row, { culture:'arabic' });
        if (row.id === 'cordoba') return Object.assign({}, row, {
          settlements:[{ site:'cordoba', name:'Kept', kind:'city', ownName:true }] });
        return row;
      }) });
    return JSON.stringify(FBDATA.bookmarks.e2e_moved_names);
  });
  const shown = (await openings(page, [{ id:'e2e_moved_names' }], ['toledo', 'urgell', 'cordoba', 'sevilla', 'london']))[0];
  expect(shown.toledo[0]).toBe('Toledo');
  expect({ urgell:shown.urgell, cordoba:shown.cordoba, sevilla:shown.sevilla, london:shown.london }).toEqual({
    urgell:['Urgell', 'Urgell'], cordoba:['Qurtuba', 'Kept'], sevilla:['Ishbiliya', 'Ishbiliya'], london:['London', 'London'] });
  expect(await page.evaluate(function () { return JSON.stringify(FBDATA.bookmarks.e2e_moved_names); })).toBe(shared);
});

test('a starting name follows the authored culture, its year and openBefore', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const lineage = FB.cultureLineage, before = JSON.stringify(FBDATA.placeNames);
    let compiled = 0;
    FB.cultureLineage = function () { compiled++; return lineage.apply(this, arguments); };
    try {
      const names = [['sevilla', 'hispano_roman', 476], ['sevilla', 'gothic', 600], ['sevilla', 'arabic', 631],
        ['sevilla', 'arabic', 632], ['sevilla', 'moorish', 476], ['sevilla', 'andalusi', undefined],
        ['murcia', 'andalusi', 825], ['murcia', 'andalusi', 826], ['urgell', 'arabic', 800],
        ['alava', 'basque', 749], ['alava', 'gothic', 749], ['alava', 'basque', 750], ['alava', 'gothic', 750],
        ['sevilla', 'no_such_culture', 900], ['no_such_county', 'roman', 476]].map(function (row) {
        const at = FB.placeNames.starting(row[0], row[1], row[2]);
        return at && [at.name, at.head];
      });
      return { names:names, compiled:compiled, pure:before === JSON.stringify(FBDATA.placeNames) };
    } finally { FB.cultureLineage = lineage; }
  });
  expect(result).toEqual({
    names:[['Hispalis', 'Hispalis'], null, null, ['Ishbiliya', 'Ishbiliya'], null, null,
      ['Tudmir', 'Tudmir'], ['Mursiya', 'Mursiya'], null,
      ['Veleia', 'Suessatium'], ['Veleia', 'Suessatium'], ['Álava', 'Álava'], null, null, null],
    compiled:0, pure:true
  });
});

test('the region helper reports faults, missing counties, repeated names and a county named twice', async function ({ page }, info) {
  await openGame(page, info);
  function county(names) { return { head:true, names:names }; }
  const latin = { id:'latin', name:'Eboracum', group:'latin' };
  const good = await loadRegion(page, { counties:['york', 'lincoln', 'chester'], skipped:['chester'],
    source:regionSource({ york:county([latin, { id:'english', name:'York', group:'english' }]) }) });
  expect(good).toEqual({ error:null, added:['york'], faults:[], missing:['lincoln'], repeated:[] });
  const faulty = await loadRegion(page, { counties:['london', 'lincoln'],
    source:regionSource({
      london:county([{ id:'early', name:'Londinium', group:'latin', until:900, becomes:'late' }, { id:'late', name:'Eboracum' }]),
      lincoln:county([{ id:'latin', name:'Lindum', group:'no_such_group' }])
    }) });
  expect(faulty.faults).toHaveLength(1);
  expect(faulty.faults[0]).toContain('placeNames.lincoln.names[0].group');
  expect({ error:faulty.error, added:faulty.added, missing:faulty.missing, repeated:faulty.repeated })
    .toEqual({ error:null, added:['lincoln', 'london'], missing:[], repeated:['latin:Eboracum york/london'] });
  const twice = await loadRegion(page, { counties:['sevilla'], source:regionSource({ sevilla:county([latin]) }) });
  expect({ error:twice.error, added:twice.added }).toEqual({ error:'County already has place names: sevilla', added:[] });
  expect((await loadRegion(page, { file:'data/place_names.js', counties:['sevilla'] })).missing).toEqual([]);
});

test('the shipped tables are valid and cultures find their group through ancestors', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const names = FB.placeNames, rng = FB.getRngState();
    const before = JSON.stringify([FBDATA.placeNameGroups, FBDATA.placeNames, FBDATA.placeSiteNames]);
    const groups = {};
    ['roman', 'hispano_roman', 'gallo_roman', 'arabic', 'andalusi', 'berber', 'moorish', 'iberian',
      'basque', 'gothic', 'suevic', 'gepid', 'norse', 'isaurian', 'alamannic', 'norman', 'lombard', 'brittonic',
      'saxon_476', 'chorasmian', 'khazar', 'rus', 'sami', 'magyar', 'abyssinian', 'no_such_culture'].forEach(function (id) {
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
      suevic:null, gepid:null, norse:'norse', isaurian:'greek', alamannic:'gallo_romance', norman:'gallo_romance',
      lombard:'italian', brittonic:'brythonic', saxon_476:'english', chorasmian:'persian', khazar:'turkic',
      rus:'slavic', sami:'finnic', magyar:'hungarian', abyssinian:'ethiopic', no_such_culture:null },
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
        norse:id(names.entryFor('york', 'norse')),
        english:id(names.entryFor('york', names.groupOf('english', undefined, 900))),
        head:names.headName('york', 'norse'), aged:id(names.aged('york', 'norse', 1400)) },
      london:{ group:names.groupOf('e2e_londoner', undefined, 480), parent:names.groupOf('english', undefined, 900),
        entry:id(names.entryFor('london', 'e2e_saxon')),
        // No group uses a later entry, so no culture takes it over by itself.
        english:names.entryFor('london', 'english'),
        aged:[800, 886, 887, 1100, 1101].map(function (year) { return id(names.aged('london', 'early', year)); }),
        heads:['early', 'burh', 'late'].map(function (entry) { return names.headName('london', entry); }) },
      site:FBDATA.placeSiteNames.york.names[0].name,
      shippedGroups:FBDATA.placeNameGroups.latin.cultures, faults:names.faults(FBDATA)
    };
  });
  expect(result).toEqual({
    york:{ group:'norse', before:null, norse:'norse', english:'english', head:'Jorvik', aged:'norse' },
    london:{ group:'e2e_saxon', parent:'english', entry:'early', english:null,
      aged:['early', 'early', 'burh', 'burh', 'late'], heads:[null, 'Lunden', null] },
    site:'Eoforwicceaster', shippedGroups:['roman'], faults:[]
  });
  // Anglo-Saxon York takes its group's name; London has none, so openBefore names it.
  expect(await openings(page, [{ id:'867' }, { id:'1066' }], ['york', 'london'])).toEqual([
    { york:['Eoforwic', 'Eoforwic'], london:['Lundenwic', 'London'] },
    { york:['Eoforwic', 'Eoforwic'], london:['London', 'London'] }
  ]);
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
      openEntry:county([good], { openBefore:{ year:900, entry:'two' } }),
      openYear:county([good], { openBefore:{ entry:'one' } }),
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
    openEntry:'placeNames.york.openBefore', openYear:'placeNames.york.openBefore.year',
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
