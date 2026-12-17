'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/place_names_italy.js', 'data/place_names_byzantium.js', 'data/place_names_africa.js',
  'data/place_names.js', 'js/place_names.js',
  'js/world.js',
  'data/cultures.js',
  'data/bookmark_manifest.js',
  'data/settlements_ancient.js',
  'data/settlement_heads_476.js',
  'data/county_names_476.js',
  'data/bookmark_476_wider.js',
  'data/bookmark_476_wider_identities.js',
  'data/bookmark_1066_inhabited.js'
]);

/* Generated settlement names come from FBDATA.settlementNames. A settled
   culture with no set of its own or an ancestor's silently takes the shared
   default, which once gave late antique Italy English village names. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

test('every culture settled in a bundled date has a usable settlement name set',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    /* Dates load on demand, so an unloaded one would go unchecked. */
    const dates = ['451', '476', '493', '568', '634'];
    await page.evaluate(function (ids) {
      return new Promise(function (resolve, reject) {
        FB.bookmarkSources.loadDates(ids, function (error) { if (error) reject(error); else resolve(); });
      });
    }, dates);
    const result = await page.evaluate(function () {
      const antique = {};
      const sets = FBDATA.settlementNames, uncovered = {}, small = [], later = {};
      /* Medieval and modern place-name languages: a late antique culture that
         resolves to one of these needs its own set or a late antique form. */
      const medieval = ['default', 'english', 'frankish', 'german', 'norman', 'gaelic', 'brezhon',
        'iberian', 'occitan', 'andalusi', 'italian', 'lombard', 'rus', 'magyar'];
      let checked = 0;
      Object.keys(FBDATA.bookmarks).forEach(function (id) {
        FB.bookmarkRevisions(id).forEach(function (bookmark) {
          bookmark.provinces.forEach(function (province) {
            if (province.wasteland || !province.culture) return;
            checked++;
            if (FB.bookmarkEra(bookmark) === 'late_antique') antique[id] = 1;
            const source = [province.culture].concat(FB.cultureLineage(province.culture))
              .filter(function (culture) { return !!sets[culture]; })[0];
            if (!source) uncovered[id + ':' + province.culture] = 1;
            else if (FB.bookmarkEra(bookmark) === 'late_antique' && medieval.indexOf(source) >= 0 &&
                !(sets[source].eras && sets[source].eras.late_antique)) {
              later[id + ':' + province.culture + ' uses ' + source] = 1;
            }
          });
        });
      });
      function measure(id, set) {
        const names = {};
        set.pre.forEach(function (pre) {
          set.suf.forEach(function (suf) { names[pre + suf] = 1; });
        });
        /* Eight slots per county must find eight different names. */
        if (Object.keys(names).length < 16) small.push(id);
      }
      Object.keys(sets).forEach(function (id) {
        measure(id, sets[id]);
        Object.keys(sets[id].eras || {}).forEach(function (era) {
          if (!FBDATA.eras[era]) small.push(id + ': unknown era ' + era);
          measure(id + ':' + era, sets[id].eras[era]);
        });
      });
      return { checked:checked, uncovered:Object.keys(uncovered).sort(),
        later:Object.keys(later).sort(), small:small, antique:Object.keys(antique).sort() };
    });
    expect(result.checked).toBeGreaterThan(0);
    expect(result.antique).toEqual(dates);
    expect(result.uncovered).toEqual([]);
    expect(result.later).toEqual([]);
    expect(result.small).toEqual([]);
  });

test('attested ancient places follow the curated 476 settlements without revealing slots',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        function ancient(entry) { return entry.site.indexOf('pleiades_') === 0; }
        const baseline = FBDATA.settlementLayouts['476'];
        const earlier = Object.keys(baseline).filter(function (id) { return baseline[id].some(ancient); }).length;
        FB.activateBookmark('476', null, function (error) {
          if (error) { reject(error); return; }
          const faults = [], revealed = [];
          let places = 0, generated = 0;
          /* Layouts join the counties at activation, not in FB.bookmark. */
          FBDATA.provinces.forEach(function (province) {
            const info = FB.world.sitesByProv[province.id];
            if (province.wasteland || !info) return;
            const rows = province.settlements || [], names = {};
            if (rows.length > 8) faults.push(province.id + ': more than eight');
            rows.forEach(function (row, index) {
              const site = FBDATA.settlementSites[row.site], name = row.name.toLowerCase();
              if (!site) { faults.push(province.id + ': no site ' + row.site); return; }
              if (!ancient(row)) {
                if (index && ancient(rows[index - 1])) faults.push(province.id + ': curated after fill');
                names[name] = true;
                return;
              }
              places++;
              if (!row.fill || row.kind !== 'village') faults.push(province.id + ': not a fill ' + row.site);
              if (!index || names[name]) faults.push(province.id + ': head or repeat ' + row.name);
              names[name] = true;
              rows.slice(0, index).forEach(function (other) {
                const at = FBDATA.settlementSites[other.site];
                if (at && Math.abs(at.x - site.x) < .08 && Math.abs(at.y - site.y) < .08)
                  faults.push(province.id + ': ' + row.name + ' is at ' + other.name);
              });
            });
            /* Only curated places force a slot to show from the start. */
            if (info.authored !== rows.filter(function (row) { return !row.fill; }).length) revealed.push(province.id);
            generated += info.list.filter(function (site) { return !site.authored; }).length;
          });
          resolve({ faults:faults, places:places, earlier:earlier, revealed:revealed, generated:generated,
            roma:FB.world.sitesByProv.roma.list.some(function (site) { return site.name === 'Tibur'; }),
            brindisi:FB.world.sitesByProv.brindisi.list.some(function (site) { return site.name === 'Lupiae'; }) });
        });
      });
    });
    expect(result.faults).toEqual([]);
    expect(result.places).toBeGreaterThan(1200);
    expect(result.generated).toBeGreaterThan(0);
    expect(result.revealed).toEqual([]);
    expect({ earlier:result.earlier, roma:result.roma, brindisi:result.brindisi })
      .toEqual({ earlier:0, roma:true, brindisi:true });
  });

test('a name set follows the era of the starting date and 476 has no medieval English or French names',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      function made(set) {
        const names = {};
        set.pre.forEach(function (pre) { set.suf.forEach(function (suf) { names[pre + suf] = 1; }); });
        return names;
      }
      const frankish = FBDATA.settlementNames.frankish;
      const medieval = made(frankish), antique = made(frankish.eras.late_antique);
      const english = made(FBDATA.settlementNames.english), plain = made(FBDATA.settlementNames.default);
      const before = FB.settlementName('frankish', 12345);
      return new Promise(function (resolve, reject) {
        FB.activateBookmark('476', null, function (error) {
          if (error) { reject(error); return; }
          const foreign = [];
          let generated = 0;
          FB.world.provs.forEach(function (province) {
            if (province.wasteland) return;
            FB.world.sitesByProv[province.id].list.forEach(function (site) {
              if (site.site.indexOf('generated__') !== 0) return;
              generated++;
              if (english[site.name] || medieval[site.name] || plain[site.name])
                foreign.push(province.id + ':' + site.name);
            });
          });
          resolve({ before:!!medieval[before], during:!!antique[FB.settlementName('frankish', 12345)],
            generated:generated, foreign:foreign });
        });
      });
    });
    expect({ before:result.before, during:result.during }).toEqual({ before:true, during:true });
    expect(result.generated).toBeGreaterThan(0);
    expect(result.foreign).toEqual([]);
  });

test('476 counties, realms, settlements and institutions have names instead of descriptions',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const described = new RegExp('\\b(communities|community|settlements|households|coast|coastal|shore|district|districts|' +
        'lower|middle|upper|inner|outer|northern|southern|eastern|western|central|southeastern|northwestern|' +
        'southwestern|valley|interior|plateau|uplands|highlands|foothills|basin|plain|downs|oasis|oases|mouth|' +
        'lake|lakes|delta|crossings|channels|estuary|approaches|stronghold|headwaters|confluence)\\b', 'i');
      return new Promise(function (resolve, reject) {
        FB.activateBookmark('476', null, function (error) {
          if (error) { reject(error); return; }
          const labels = [], counties = {}, repeated = [], realms = {};
          /* A realm may be a directional people ("Upper Alamanni") or an imperial court. */
          const realmLabel = /\b(communities|settlements|households|coast|district|districts|valley|oasis|basin)\b/i;
          FB.world.provs.forEach(function (province) {
            if (province.wasteland) return;
            if (described.test(province.name)) labels.push(province.id + ':' + province.name);
            if (counties[province.name]) repeated.push(counties[province.name] + '/' + province.id);
            counties[province.name] = province.id;
            FB.world.sitesByProv[province.id].list.forEach(function (site) {
              if (described.test(site.name)) labels.push(province.id + ':' + site.name);
            });
          });
          const world = FB.bookmark('476', 'wider_v2');
          world.realms.forEach(function (realm) {
            realms[realm.id] = realm.name;
            if (realmLabel.test(realm.name)) labels.push(realm.id + ':' + realm.name);
          });
          Object.keys(world.localInstitutions).forEach(function (id) {
            if (described.test(world.localInstitutions[id].city || '')) labels.push(id);
          });
          const place = FB.world.byId.hannover, head = FB.world.sitesByProv.hannover.list[0];
          const retained = FBDATA.bookmarks['476'].provinces.filter(function (p) { return p.id === 'hannover'; })[0];
          resolve({ labels:labels, repeated:repeated, county:place.name, head:head.name, site:head.site,
            shared:FBDATA.settlementSites.hannover_outer_476.names[0].name,
            baseline:FBDATA.settlementLayouts['476'].hannover[0].name, retained:retained.name,
            danes:realms.danes_476, corridor:realms.ghadames_oasis_local_476,
            temair:world.localInstitutions.tara_community_0_476.city,
            house:world.opening.actors.van_magnate.dyn });
        });
      });
    });
    expect(result.labels).toEqual([]);
    /* Bologna and Vidin were both called Bononia. */
    expect(result.repeated).toEqual(['bologna/vidin']);
    expect({ county:result.county, head:result.head, site:result.site, shared:result.shared,
      baseline:result.baseline, retained:result.retained })
      .toEqual({ county:'Cherusci', head:'Tulifurdum', site:'hannover_outer_476',
        shared:'Leine communities', baseline:'Leine communities', retained:'Leine communities' });
    expect({ danes:result.danes, corridor:result.corridor, temair:result.temair, house:result.house })
      .toEqual({ danes:'Danes', corridor:'Cidamus', temair:'Temair', house:'Tosp' });
    /* The dated tables and the names by ruling culture agree on these counties. */
    expect(await page.evaluate(function () {
      const heads = FBDATA.settlementLayouts['476_wider_v2'];
      const world = FB.bookmark('476', 'wider_v2'), rows = world.provinces, apart = [];
      /* A row keeps the seed's modern name (Palermo); activation gives it the
         base's dated name for 476 (Panormus), as world.js resolveGeography does. */
      const geography = FBDATA.geographies[world.geography] || FBDATA.geographies[FBDATA.defaultGeography] || {};
      const datedNames = geography.names && geography.names.provinces || {};
      rows.forEach(function (row) {
        if (row.wasteland || !FBDATA.placeNames[row.id]) return;
        const dated = FB.datedPlaceName(row.names !== undefined ? row.names
          : Object.prototype.hasOwnProperty.call(datedNames, row.id) ? datedNames[row.id] : null, 476, row.culture) || row.name;
        const shown = [FB.world.byId[row.id].name, FB.world.sitesByProv[row.id].list[0].name];
        if (dated !== shown[0] || heads[row.id][0].name !== shown[1])
          apart.push([row.id, dated, shown[0], heads[row.id][0].name, shown[1]]);
      });
      return { apart:apart, avila:[FB.world.byId.avila.name, FB.world.sitesByProv.avila.list[0].name] };
    })).toEqual({ apart:[['mallorca', 'Balearic Islands', 'Maiorica', 'Palma', 'Palma']], avila:['Obila', 'Obila'] });
  });

test('generated names in the 476 Roman counties are Latin and distinct within a county',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        FB.activateBookmark('476', null, function (error) {
          if (error) { reject(error); return; }
          const endings = {
            roman:/(anum|ana|anis|anae)$/,
            gallo_roman:/(acum|omagus|oialum|odurum|obriga|oritum|odunum)$/,
            hispano_roman:/(ana|obriga|anum|anis|anae)$/
          };
          const seen = { roman:0, gallo_roman:0, hispano_roman:0 }, foreign = [], repeated = [];
          FB.world.provs.forEach(function (province) {
            const ending = endings[province.culture];
            if (province.wasteland || !ending) return;
            const names = {};
            FB.world.sitesByProv[province.id].list.forEach(function (site) {
              if (names[site.name]) repeated.push(province.id + ':' + site.name);
              names[site.name] = 1;
              if (site.site.indexOf('generated__') !== 0) return;
              seen[province.culture]++;
              if (!ending.test(site.name)) foreign.push(province.id + ':' + site.name);
            });
          });
          resolve({ seen:seen, foreign:foreign, repeated:repeated });
        });
      });
    });
    expect(result.seen.roman).toBeGreaterThan(0);
    expect(result.seen.gallo_roman).toBeGreaterThan(0);
    expect(result.seen.hispano_roman).toBeGreaterThan(0);
    expect(result.foreign).toEqual([]);
    expect(result.repeated).toEqual([]);
  });
