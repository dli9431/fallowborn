'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/realm_names_starts.js',
  'data/bookmark_manifest.js',
  'data/county_names_476.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');

test.describe.configure({ mode:'parallel' });

/* The words data/county_names_476.js and docs/research/place-names-starts.md
   treat as marks of an English description of a place. */
const DESCRIPTION = '\\b(communities|community|settlements|households|coast|coastal|shore|district|districts|' +
  'lower|middle|upper|inner|outer|northern|southern|eastern|western|central|southeastern|northwestern|' +
  'southwestern|northeastern|valley|interior|plateau|uplands|highlands|lowlands|foothills|basin|plain|plains|' +
  'downs|oasis|oases|mouth|lake|lakes|lakeshore|delta|crossings|channels|estuary|approaches|stronghold|' +
  'headwaters|confluence|corridor|margin|steppe|marches|hills|islands|forest)\\b';

/* Names that hold one of those words and are not descriptions: ordinary titles
   of a polity, or the name a people is known by. */
const ORDINARY = [
  'Duchy of Lower Lorraine', 'Duchy of Upper Lorraine', 'Lower Lotharingian ducal holdings',
  'Eastern Roman Court', 'Eastern Roman Empire', 'Western Roman Court',
  'Western Karakhanid Realm', 'Western Karakhanid court', 'Western Karakhanids',
  'Northern Britons', 'Western Britons', 'Upper Alamanni', 'Upper Rhine Alamanni', 'Western Mongol command'
];

const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

/* Realm id: [name now, capital county]. Ids and capitals are those of the
   authored worlds; only the name changes. */
const NAMED = {
  '451':{ armorica_476:['Armoricans', 'rennes'], lower_don_476:['Tanais', 'sarkel'],
    awjila_oasis_local_476:['Augila', 'awjila_oasis'], tara_local_476:['Teamhair', 'tara'],
    abazgia_476:['Abazgia', 'sukhumi'], ilmen_476:['Ilmen', 'novgorod'], kabul_476:['Kabul', 'kabul'],
    welsh_britons_476:['Western Britons', 'gwynedd'], east_451:['Eastern Roman Court', 'constantinople'] },
  '476':{ byzantium:['Eastern Roman Court', 'constantinople'], northern_britons_476:['Northern Britons', 'york'],
    armorica_476:['Armoricans', 'rennes'] },
  '493':{ armorica_493:['Armoricans', 'rennes'], alan_493:['Alans', 'magas'], daugava_493:['Chesinos', 'riga'],
    thames_493:['Trinovantes', 'london'], upper_nile_493:['Alodia', 'soba'], yamama_493:['Yamama', 'yamama'],
    danish_islands_493:['Danes', 'roskilde'] },
  '568':{ bernicia_568:['Bernicia', 'bamburgh'], chester_britons_568:['Caer Legion', 'chester'],
    kent_568:['Kent', 'canterbury'], deira_568:['Deira', 'york'], western_arabia_568:['Quraysh', 'mecca'],
    wessex_568:['West Saxons', 'winchester'], east_568:['Eastern Roman Empire', 'constantinople'] },
  '634':{ avars_634:['Avars', 'gyula'], kent_634:['Kent', 'canterbury'], tafilalt_634:['Tafilalt', 'sijilmasa'],
    bouregreg_634:['Salé', 'sale'], western_turks_634:['Turk Khaganate', 'chach'],
    morava_634:['Moravians', 'veligrad'], byzantium_634:['Eastern Roman Empire', 'constantinople'] },
  '711':{ achila_711:['Gothic Septimania', 'narbonne'], aksum_711:['Aksum', 'axum'], dal_riata_711:['Dal Riata', 'iona'],
    saxons_711:['Saxons', 'hamburg'], vascones_711:['Vascones', 'pamplona'], berber_chiefs_711:['Masmuda', 'aghmat'] },
  '800':{ moravia:['Moravia', 'veligrad'], polans:['Polans', 'gniezno'], magyars:['Magyars', 'etelkoz'],
    turov:['Dregovichi', 'turov'], bavandids_800:['Bavandids', 'amol'] },
  '867':{},
  '1066':{ lorraine_1066:['Duchy of Lower Lorraine', null], karakhanid_1066:['Western Karakhanids', 'samarkand'] },
  '1096':{ cuman_courts_1096:['Cumans', 'sarkel'], lithuanian_courts_1096:['Lithuanians', 'vilnius'],
    prussian_courts_1096:['Prussians', 'sambia'], pomeranian_courts_1096:['Pomeranians', 'gdansk'],
    karakhanid_1096:['Western Karakhanid court', 'samarkand'] },
  '1204':{ balearic_1204:['Almoravid Mayurqa', 'mallorca'], najd_1204:['Najd', 'yamama'],
    qipchaq_following_1204:['Qipchaq following', 'lower_syr_darya'],
    siwa_households_1204:['Siwa', 'siwa_oasis'], karakhanid_1204:['Western Karakhanid Realm', 'samarkand'] },
  '1241':{ sevilla_local_1241:['Ishbiliya', 'sevilla'], kumbi_local_1241:['Ghana', 'kumbi_district'],
    iran_west_local_1241:['Jibal', 'rayy'], karelia_local_1241:['Karelians', 'kexholm'],
    arabia_interior_1241:['Najd', 'yamama'] }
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

for (const id of STARTS) {
  test(id + ' shows no realm named for an English description of a place', async function ({ page }, info) {
    await openStart(page, info, id);
    const result = await page.evaluate(async function (input) {
      await new Promise(function (resolve, reject) {
        FB.activateBookmark(input.id, null, function (error) { if (error) reject(error); else resolve(); });
      });
      const words = new RegExp(input.words, 'i'), realms = FB.activeBookmark.realms || [];
      const named = {}, counts = {};
      realms.forEach(function (realm) {
        named[realm.id] = [realm.name, realm.capital || null];
        counts[realm.name] = (counts[realm.name] || 0) + 1;
      });
      return {
        total:realms.length,
        described:realms.filter(function (realm) { return typeof realm.name === 'string' && words.test(realm.name) &&
          input.ordinary.indexOf(realm.name) < 0; }).map(function (realm) { return realm.id + ': ' + realm.name; }),
        repeated:Object.keys(counts).filter(function (name) { return counts[name] > 1; }),
        tooLong:realms.filter(function (realm) { return String(realm.name).length > 40; }).map(function (realm) { return realm.id; }),
        named:named
      };
    }, { id:id, words:DESCRIPTION, ordinary:ORDINARY });
    expect(result.total).toBeGreaterThan(0);
    expect(result.described, 'realms that still show a description').toEqual([]);
    expect(result.repeated, 'realm names shown twice').toEqual([]);
    expect(result.tooLong).toEqual([]);
    // The ids, capitals and the names these realms are known by.
    Object.keys(NAMED[id]).forEach(function (rid) {
      const want = NAMED[id][rid], row = result.named[rid];
      expect(row, rid).toBeTruthy();
      expect(row[0], rid).toBe(want[0]);
      if (want[1]) expect(row[1], rid + ' capital').toBe(want[1]);
    });
  });
}

/* Retained revisions keep their own names: only the fresh default is renamed. */
for (const id of ['493', '711', '800', '1204']) {
  test(id + ' keeps the old realm names in its retained revisions', async function ({ page }, info) {
    await openStart(page, info, id);
    const result = await page.evaluate(function (input) {
      const words = new RegExp(input.words, 'i'), world = FBDATA.bookmarks[input.id], rows = world.revisions || {};
      function realmsOf(key) {
        return Object.assign({}, world, rows.baseline, rows[key]).realms || [];
      }
      const retained = {};
      Object.keys(rows).filter(function (key) { return key !== world.revision; }).forEach(function (key) {
        retained[key] = realmsOf(key).filter(function (realm) { return words.test(realm.name); }).length;
      });
      const fresh = realmsOf(world.revision).filter(function (realm) {
        return words.test(realm.name) && input.ordinary.indexOf(realm.name) < 0;
      }).map(function (realm) { return realm.name; });
      return { current:world.revision, retained:retained, fresh:fresh };
    }, { id:id, words:DESCRIPTION, ordinary:ORDINARY });
    expect(result.fresh).toEqual([]);
    // At least one earlier revision still shows an authored description.
    expect(Object.keys(result.retained).some(function (key) { return result.retained[key] > 0; }),
      JSON.stringify(result.retained)).toBe(true);
  });
}

test('451 congregations meet in the named main settlement of their county', async function ({ page }, info) {
  await openStart(page, info, '451');
  const cities = await page.evaluate(async function () {
    await new Promise(function (resolve, reject) {
      FB.activateBookmark('451', null, function (error) { if (error) reject(error); else resolve(); });
    });
    const rows = FB.activeBookmark.localInstitutions || {}, out = {};
    ['dongola_community_0_476', 'sanaa_community_0_476', 'sanaa_community_1_476', 'sanaa_community_2_476',
      'tara_community_0_476', 'tara_community_1_476'].forEach(function (id) { out[id] = rows[id] && rows[id].city; });
    return out;
  });
  expect(cities).toEqual({ dongola_community_0_476:'Tungul', sanaa_community_0_476:'Sanaa',
    sanaa_community_1_476:'Sanaa', sanaa_community_2_476:'Sanaa', tara_community_0_476:'Teamhair',
    tara_community_1_476:'Teamhair' });
});
