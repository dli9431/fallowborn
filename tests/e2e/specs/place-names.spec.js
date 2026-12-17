'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/place_names.js',
  'data/place_names_england_wales.js', 'data/place_names_north_atlantic.js', 'data/place_names_france_north.js',
  'data/place_names_france_south.js', 'data/place_names_italy.js', 'data/place_names_central_europe.js',
  'data/place_names_baltic.js', 'data/place_names_rus_caucasus.js', 'data/place_names_byzantium.js',
  'data/place_names_near_east.js', 'data/place_names_africa.js', 'data/place_names_persia.js',
  'data/cultures.js',
  'data/county_names_476.js', 'data/settlement_heads_476.js', 'js/world.js',
  'js/place_names.js',
  'data/geographies.js',
  'data/settlements.js',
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
const unnamed = require('../fixtures/authoring/place-names-unnamed.json');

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

/* Names chosen for a start that win over the table, as [county name, main
   settlement name], beside forms of the same place that the table renames. */
const CHOSEN = {
  // Dated names of the start stand.
  '476':{ dyrrachion:['Dyrrachium', 'Dyrrachium'], foggia:['Arpi', 'Luceria'] },
  '634':{ damascus:['Damascus', 'Damascus'] },
  // Seats of the start at other places than the table's.
  '800':{ venezia:['Malamocco', 'Malamocco'], fes:['Walila', 'Walila'], santiago:['Iria Flavia', 'Iria Flavia'],
    roma:['Roma', 'Roma'] },
  '867':{ trondheim:['Trondheim', 'Lade'], galway:['Gaillimh', 'Rathcroghan'], novgorod:['Novgorod', 'Gorodishche'],
    roma:['Roma', 'Roma'], venezia:['Venezia', 'Venezia'] },
  '1066':{ fustat:['al-Qahira', 'Fustat'] },
  '1204':{ fustat:['al-Qahira', 'Fustat'], aghmat:['Marrakesh', 'Marrakesh'] },
  '1241':{ aghmat:['Marrakesh', 'Marrakesh'] }
};

/* Counties whose main settlement keeps its name in each start, because another
   settlement of the county already has the table's head name. */
const CLASHES = {
  '476':['sirte'],
  '867':['osijek', 'tarsos', 'philippopolis'],
  '1066':['osijek', 'philippopolis'],
  '1096':['verdun', 'osijek', 'philippopolis'],
  '1204':['osijek', 'philippopolis', 'aghmat'],
  '1241':['szekesfehervar', 'rostov', 'suzdal', 'ravenna', 'osijek', 'philippopolis', 'aghmat']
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
      /* Words that make a name an English description rather than a name. */
      const described = new RegExp('\\b(communities|community|settlements|households|coast|coastal|shore|district|districts|' +
        'lower|middle|upper|inner|outer|northern|southern|eastern|western|central|southeastern|northwestern|' +
        'southwestern|northeastern|valley|interior|plateau|uplands|highlands|lowlands|foothills|basin|plain|plains|' +
        'downs|oasis|oases|mouth|lake|lakes|lakeshore|delta|crossings|channels|estuary|approaches|stronghold|' +
        'headwaters|confluence|corridor|margin|steppe|marches|hills|islands|forest)\\b', 'i');
      await activate();
      const year = FB.activeBookmark.date.year, descriptions = [], clashes = [], realms = [];
      FB.world.provs.forEach(function (province) {
        if (province.wasteland) return;
        const list = FB.world.sitesByProv[province.id].list;
        shown[province.id] = [province.name, list[0].name];
        if (list.slice(1).some(function (site) { return site.name === list[0].name; }))
          repeated.push(province.id + ':' + list[0].name);
        if (described.test(province.name) || described.test(list[0].name))
          descriptions.push([province.id, province.name, list[0].name]);
      });
      /* A main settlement that kept its name because another settlement of
         the county already had the table's one. */
      FB.activeBookmark.provinces.forEach(function (row) {
        const at = !row.wasteland && FB.placeNames.starting(row.id, row.culture, year);
        const list = Array.isArray(row.settlements) ? row.settlements : [];
        if (!at || !at.head || !list[0] || list[0].name === at.head) return;
        if (list.slice(1).some(function (entry) { return entry && entry.name === at.head; }))
          clashes.push([row.id, at.name, list[0].name, at.head]);
      });
      (FB.activeBookmark.realms || []).forEach(function (realm) {
        if (typeof realm.name === 'string' && described.test(realm.name)) realms.push([realm.id, realm.name]);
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
        strangers:changed.filter(function (row) { return !table[row[0]]; }),
        descriptions:descriptions, clashes:clashes, realms:realms };
    }, id);
    const report = JSON.stringify({ id:id, changed:result.changed, clashes:result.clashes,
      descriptions:result.descriptions, realms:result.realms });
    console.log('PLACE_NAMES_LIVE ' + report);
    await info.attach('place-names-' + id + '.json', { contentType:'application/json', body:Buffer.from(report) });
    Object.keys(OPENINGS[id]).forEach(function (county) {
      expect(result.shown[county], county).toEqual(OPENINGS[id][county]);
    });
    Object.keys(CHOSEN[id] || {}).forEach(function (county) {
      expect(result.shown[county], county).toEqual(CHOSEN[id][county]);
    });
    // Only listed counties change, and no shared definition does.
    expect({ strangers:result.strangers, repeated:result.repeated, shared:result.shared })
      .toEqual({ strangers:[], repeated:[], shared:true });
    expect(result.changed.length).toBeGreaterThan(0);
    /* The county takes the new name; its main settlement keeps its own,
       because another settlement there already has the new one. */
    expect(result.clashes.map(function (row) { return row[0]; }).sort(), 'clashes').toEqual((CLASHES[id] || []).slice().sort());
    result.clashes.forEach(function (row) {
      // A county whose own name the start chose keeps it beside its kept main settlement.
      const chosen = CHOSEN[id] && CHOSEN[id][row[0]];
      expect(result.shown[row[0]], row[0]).toEqual(chosen || [row[1], row[2]]);
    });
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
  const shown = (await openings(page, [{ id:'e2e_moved_names' }], ['toledo', 'urgell', 'cordoba', 'sevilla', 'london', 'athens']))[0];
  expect(shown.toledo[0]).toBe('Toledo');
  /* Athens has no entry in any table. */
  expect(shown.athens[0]).toBe('Athens');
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
  /* Counties no shipped table names, so the probes add to the loaded table. */
  function county(names) { return { head:true, names:names }; }
  const latin = { id:'latin', name:'Probe Athenae', group:'latin' };
  const good = await loadRegion(page, { counties:['athens', 'korinth', 'sinope'], skipped:['sinope'],
    source:regionSource({ athens:county([latin, { id:'english', name:'Probe Athens', group:'english' }]) }) });
  expect(good).toEqual({ error:null, added:['athens'], faults:[], missing:['korinth'], repeated:[] });
  const faulty = await loadRegion(page, { counties:['sardis', 'thebes'],
    source:regionSource({
      sardis:county([{ id:'early', name:'Probe Sardeis', group:'latin', until:900, becomes:'late' }, { id:'late', name:'Probe Athenae' }]),
      thebes:county([{ id:'latin', name:'Probe Thebae', group:'no_such_group' }])
    }) });
  expect(faulty.faults).toHaveLength(1);
  expect(faulty.faults[0]).toContain('placeNames.thebes.names[0].group');
  expect({ error:faulty.error, added:faulty.added, missing:faulty.missing, repeated:faulty.repeated })
    .toEqual({ error:null, added:['sardis', 'thebes'], missing:[], repeated:['latin:Probe Athenae athens/sardis'] });
  const twice = await loadRegion(page, { counties:['sevilla'], source:regionSource({ sevilla:county([latin]) }) });
  expect({ error:twice.error, added:twice.added }).toEqual({ error:'County already has place names: sevilla', added:[] });
  expect((await loadRegion(page, { file:'data/place_names.js', counties:['sevilla'] })).missing).toEqual([]);
});

test('the loaded table covers every inhabited county of every start and repeats no name in a group', async function ({ page }, info) {
  await openGame(page, info);
  /* Every county a start opens on its seed, as the prepared worlds pass them
     to FB.placeNames.opening. */
  const starts = await page.evaluate(function (ids) {
    const opening = FB.placeNames.opening, out = {};
    let current = null;
    FB.placeNames.opening = function (county) {
      if (current) current[county.id] = true;
      return opening.apply(this, arguments);
    };
    try {
      ids.forEach(function (id) {
        current = {};
        FB.compileBuildingSeasons(FB.bookmark(id));
        out[id] = Object.keys(current).sort();
      });
    } finally { FB.placeNames.opening = opening; }
    return out;
  }, ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241']);
  const inhabited = {};
  Object.keys(starts).forEach(function (id) {
    expect(starts[id].length, id).toBeGreaterThan(100);
    starts[id].forEach(function (county) { inhabited[county] = true; });
  });
  const listed = Object.keys(unnamed.counties);
  const result = await loadRegion(page, { source:'', counties:Object.keys(inhabited), skipped:listed });
  console.log('PLACE_NAMES_TABLE ' + JSON.stringify({ missing:result.missing, repeated:result.repeated,
    counties:Object.keys(inhabited).length }));
  expect({ error:result.error, added:result.added, faults:result.faults, missing:result.missing, repeated:result.repeated })
    .toEqual({ error:null, added:[], faults:[], missing:[], repeated:[] });
  /* A listed county has a reason, no entry, and is inhabited in some start. */
  const stale = await page.evaluate(function (ids) {
    return ids.filter(function (id) { return Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id); });
  }, listed);
  expect(stale).toEqual([]);
  expect(listed.filter(function (id) { return !inhabited[id]; })).toEqual([]);
  expect(listed.filter(function (id) { return !String(unnamed.counties[id]).trim(); })).toEqual([]);
});

test('a main settlement keeps its name when another settlement of the county already has the new one', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const row = { id:'sevilla', culture:'hispano_roman', name:'Baetis',
      settlements:[{ site:'probe_a', name:'Old head' }, { site:'probe_b', name:'Hispalis' }] };
    const before = JSON.stringify(row);
    const clash = FB.placeNames.opening(row, 476);
    // The table renames a main settlement that carries another form of the place's name.
    const free = FB.placeNames.opening(Object.assign({}, row, {
      settlements:[{ site:'probe_a', name:'Sevilla' }, { site:'probe_b', name:'Italica' }] }), 476);
    return { clash:clash, free:free, pure:before === JSON.stringify(row) };
  });
  expect(result).toEqual({
    clash:{ name:'Hispalis' },
    free:{ name:'Hispalis', settlements:[{ site:'probe_a', name:'Hispalis' }, { site:'probe_b', name:'Italica' }] },
    pure:true
  });
});

test('a name chosen for the start, by a mod or a bookmark edit wins over the table', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const open = FB.placeNames.opening, rng = FB.getRngState(), table = JSON.stringify(FBDATA.placeNames);
    function venice(extra, head) {
      return Object.assign({ id:'venezia', culture:'italian', name:'Venezia',
        settlements:[Object.assign({ site:'venezia', name:'Venice', kind:'city' }, head)] }, extra);
    }
    const rows = {
      // Another language's form of the same place: the table renames the main settlement.
      form:[venice({}), 1204],
      // A start's own name with its seat at the same place stands, county and main settlement.
      seat:[venice({ name:'Malamocco' }, { name:'Malamocco', kind:'town' }), 800],
      // A plain name alone does not: the county takes the table's name.
      plain:[venice({ name:'Malamocco' }), 800],
      // The table's name for a seat at another site than the base's usual one stands.
      elsewhere:[{ id:'santiago', culture:'iberian', name:'Iria Flavia',
        settlements:[{ site:'santiago_476', name:'Iria Flavia', kind:'town' }] }, 800],
      // A name the start dates for its year stands; a dated generic description does not.
      dated:[venice({ culture:'roman', name:'Venetia', names:[{ from:400, to:600, name:'Venetia' }] },
        { name:'Venetia', kind:'town' }), 476],
      described:[venice({ culture:'roman', name:'Lagoon communities', names:[{ to:600, name:'Lagoon communities' }] },
        { name:'Lagoon communities', kind:'village' }), 476],
      // A mod or a bookmark edit marks its own county name.
      marked:[venice({ name:'Probe Lagoon', ownName:true }), 1204],
      // A main settlement at its own site under its own name stands, as a mod's does.
      modSeat:[{ id:'london', culture:'english', name:'London',
        settlements:[{ site:'e2e_testton', name:'Testton', kind:'town' }] }, 867],
      otherSite:[{ id:'trondheim', culture:'norse', name:'Trondheim',
        settlements:[{ site:'trondheim', name:'Lade', kind:'village' }] }, 867],
      ownSeat:[venice({}, { name:'Venice', ownName:true }), 1204],
      // An authored repeat stays for validation to report.
      repeat:[venice({}, null), 1204]
    };
    rows.repeat[0].settlements.push({ site:'altinum_476', name:'Venice', kind:'village' });
    const out = {}, before = JSON.stringify(rows);
    Object.keys(rows).forEach(function (key) { out[key] = open(rows[key][0], rows[key][1]); });
    /* A base edit's dated name stands too (geography-base.spec.js covers a
       whole world); a row without names of its own reads its bases', undated
       as a mod's base edit or windowed. */
    FBDATA.geographies.e2e_probe_names = { names:{ provinces:{ venezia:[{ name:'Probe Base Venice' }] } } };
    try { out.base = open(venice({ name:'Probe Base Venice' }), 1204); }
    finally { delete FBDATA.geographies.e2e_probe_names; }
    FBDATA.geographies.e2e_probe_names = { names:{ provinces:{ venezia:[{ from:1100, name:'Probe Base Venice' }] } } };
    try { out.windowed = open(venice({ name:'Probe Base Venice' }), 1204); }
    finally { delete FBDATA.geographies.e2e_probe_names; }
    const base = FB.bookmark('867');
    const repeated = Object.assign({}, base, { provinces:base.provinces.map(function (row) {
      return row.id === 'venezia' ? Object.assign({}, row, { settlements:[{ site:'venezia', name:'Venice', kind:'city' },
        { site:'altinum_476', name:'Venice', kind:'village' }] }) : row;
    }) });
    return { out:out, faults:FB.validateBookmark(repeated).join('\n'),
      fustat:FB.placeNames.starting('fustat', 'arabic', 1204),
      pure:before === JSON.stringify(rows) && table === JSON.stringify(FBDATA.placeNames) && rng === FB.getRngState() };
  });
  expect(result.out).toEqual({
    form:{ settlements:[{ site:'venezia', name:'Venezia', kind:'city' }] },
    seat:null,
    plain:{ name:'Venezia', settlements:[{ site:'venezia', name:'Venezia', kind:'city' }] },
    elsewhere:null,
    dated:null,
    described:{ name:'Altinum', settlements:[{ site:'venezia', name:'Altinum', kind:'village' }] },
    marked:null, modSeat:null, otherSite:null, ownSeat:null, repeat:null, base:null, windowed:null
  });
  expect(result.faults).toContain('province venezia repeats settlement name Venice.');
  // Fustat stays the main settlement under al-Qahira.
  expect(result.fustat).toEqual({ name:'al-Qahira', head:'Fustat' });
  expect(result.pure).toBe(true);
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
