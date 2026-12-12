'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/music.js',
  'js/model.js',
  'js/world.js',
  'data/cultures.js',
  'data/music_catalog.js',
  'data/bookmark_451_identities.js',
  'data/bookmark_451_composition.js',
  'data/bookmark_476_wider_identities.js',
  'data/bookmark_634_identities.js',
  'data/bookmark_711_identities.js',
  'data/bookmark_1066_inhabited.js',
  'data/identities_1096.js',
  'data/identities_1241.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

// The faiths this task assigned on purpose, by the bank they should reach.
// Other faiths are covered by the general rule, so a later faith needs no edit here.
const EXPECTED = {
  christian:['christian', 'nicene', 'homoian', 'chalcedonian', 'miaphysite', 'catholic', 'orthodox',
    'eastern', 'east_syriac', 'caucasian_christian_476', 'aksumite_christian_476',
    'alexandria_imperial_chalcedonian_634', 'chalcedonian_local_634', 'east_syriac_local_634',
    'west_syriac_lay_634'],
  muslim:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi', 'imami_pre_occultation',
    'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204', 'ismaili_tayyibi_1204',
    'early_islam_634', 'medinan_court_634', 'umayyad_sunni_711',
    'zoroastrian', 'zoroastrian_sasanian_476', 'zoroastrian_sasanian_scaffold_451',
    'zoroastrian_sasanian_634', 'jewish', 'rabbanite', 'karaite', 'samaritan',
    'mesopotamian_traditional', 'mesopotamian_scaffold_451', 'arabian_traditional_476',
    'iranian_traditional_476', 'sogdian_traditional_476',
    'buddhist_476', 'brahmanical_476', 'buddhist_711', 'hindu_711', 'jain'],
  pagan:['pagan', 'berber_traditional', 'germanic_pagan', 'norse_pagan', 'slavic_pagan', 'baltic_pagan',
    'tengri', 'ghana_local_practice_1066', 'niger_traditional_1066', 'ghana_local_practice_1096',
    'niger_traditional_1096', 'hunnic_court_practices_451', 'insular_traditional_476',
    'finnic_traditional_476', 'woodland_traditional_476', 'steppe_traditional_476',
    'caucasian_traditional_476', 'nile_traditional_476', 'horn_traditional_476',
    'sahel_traditional_476', 'sahel_local_practice_1241']
};

// One browser function serves every case so the walk and the named cases share
// one definition of "the bank each role reaches". It replays the resolver's
// selector order with public data to name the reason, then checks the real
// FB.music.resolveBank result against that replay.
function probe(input) {
  const banks = FB.music.banks();
  const bankIds = {};
  banks.forEach(function (bank) { bankIds[bank.id] = true; });
  const consumers = ['community', 'character', 'ruler', 'institution', 'start', 'story', 'conversion', 'project'];
  const out = { bankCount:banks.length, hasCatalog:FB.music.hasCatalog(), dates:{}, missingDates:[],
    rows:{}, unknownFaiths:[] };

  input.dates.forEach(function (date) {
    const bookmark = FB.bookmark(date);
    if (!bookmark) { out.missingDates.push(date); return; }
    out.dates[date] = Object.keys(FBDATA.religions).filter(function (id) {
      return consumers.some(function (consumer) {
        return FB.faithHistoricalAvailable(id, bookmark, consumer);
      });
    });
  });

  function stateFor(faith, role) {
    return {
      seed:'music-faith-fallbacks',
      player:{ charId:'me', tier:role === 'court' ? 3 : 1, flags:{}, liege:'lord',
        profession:role === 'war' ? 'soldier' : 'farmer' },
      chars:{ me:{ id:'me', religion:faith, culture:'frankish' } },
      realms:{
        lord:{ id:'lord', alive:true, liege:null, war:null },
        foe:{ id:'foe', alive:true, liege:null, war:null }
      }
    };
  }

  function replay(state, faith, role) {
    const candidates = [];
    function add(id, why) {
      if (id && !candidates.some(function (item) { return item.id === id; })) candidates.push({ id:id, why:why });
    }
    add(faith, 'own bank');
    const lineage = FB.faithValue(state, faith, 'music.lineage').value;
    if (Array.isArray(lineage)) lineage.forEach(function (id) { add(id, 'lineage'); });
    FB.faithLineage(faith, state).forEach(function (id) { add(id, 'ancestry'); });
    const roles = role === 'folk' ? ['folk'] : [role, 'folk'];
    for (let r = 0; r < roles.length; r++) {
      const cultures = ['frankish', 'all'];
      for (let c = 0; c < cultures.length; c++) {
        for (let f = 0; f < candidates.length; f++) {
          const id = candidates[f].id + '/' + cultures[c] + '/' + roles[r];
          if (bankIds[id]) return { bank:id, reason:candidates[f].why };
        }
        if (bankIds['all/' + cultures[c] + '/' + roles[r]]) {
          return { bank:'all/' + cultures[c] + '/' + roles[r], reason:'all-faith bank' };
        }
      }
      const declared = FB.faithValue(state, faith, 'music.fallback').value;
      if (declared && bankIds[declared + '/all/' + roles[r]]) {
        return { bank:declared + '/all/' + roles[r], reason:'declared fallback' };
      }
      const general = FBDATA.faithDefaults.musicFallback + '/all/' + roles[r];
      if (bankIds[general]) return { bank:general, reason:'general fallback' };
    }
    return { bank:null, reason:'catalogue order' };
  }

  input.faiths.forEach(function (faith) {
    if (!FBDATA.religions[faith]) { out.unknownFaiths.push(faith); return; }
    const row = { christianFamily:faith === 'christian' || FB.faithIsA(faith, 'christian', null) };
    ['folk', 'court', 'war'].forEach(function (role) {
      const state = stateFor(faith, role);
      const replayed = replay(state, faith, role);
      const real = FB.music.resolveBank(state);
      row[role] = { bank:replayed.bank, reason:replayed.reason, real:real ? real.id : null };
    });
    out.rows[faith] = row;
  });
  return out;
}

const ROLES = ['folk', 'court', 'war'];

test('every faith offered at any start reaches an intended soundtrack bank',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const all = await page.evaluate(function () { return Object.keys(FBDATA.religions); });
    const result = await page.evaluate(probe, { dates:DATES, faiths:all });

    expect(result.hasCatalog).toBe(true);
    expect(result.bankCount).toBeGreaterThanOrEqual(9);
    expect(result.missingDates).toEqual([]);
    DATES.forEach(function (date) {
      expect(result.dates[date].length, 'faiths offered at ' + date).toBeGreaterThan(0);
    });

    // The faith list at each date, deduplicated: fresh games only ever see these.
    const offered = {};
    DATES.forEach(function (date) {
      result.dates[date].forEach(function (id) { offered[id] = offered[id] || []; offered[id].push(date); });
    });
    const faiths = Object.keys(offered).sort();
    expect(faiths.length).toBeGreaterThan(40);

    const general = [];
    const mismatched = [];
    faiths.forEach(function (faith) {
      const row = result.rows[faith];
      ROLES.forEach(function (role) {
        if (row[role].bank !== row[role].real) {
          mismatched.push(faith + ' ' + role + ' replay ' + row[role].bank + ' real ' + row[role].real);
        }
        if (row[role].reason === 'general fallback' && !row.christianFamily) {
          general.push(faith + ' ' + role + ' at ' + offered[faith].join(','));
        }
      });
    });
    expect(general, 'faiths reaching a bank only through the general fallback').toEqual([]);
    expect(mismatched, 'resolver disagrees with the selector replay').toEqual([]);
  });

test('faiths set on purpose keep their family soundtrack bank for every role',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const groups = Object.keys(EXPECTED);
    const ids = [].concat.apply([], groups.map(function (bank) { return EXPECTED[bank]; }));
    const result = await page.evaluate(probe, { dates:[], faiths:ids });
    expect(result.unknownFaiths).toEqual([]);

    const wrong = [];
    groups.forEach(function (bank) {
      EXPECTED[bank].forEach(function (faith) {
        ROLES.forEach(function (role) {
          const expected = bank + '/all/' + role;
          if (result.rows[faith][role].real !== expected) {
            wrong.push(faith + ' ' + role + ' expected ' + expected + ' got ' + result.rows[faith][role].real +
              ' (' + result.rows[faith][role].reason + ')');
          }
        });
      });
    });
    expect(wrong).toEqual([]);
    // The Muslim and pagan family banks come from a deliberate declaration,
    // never from the general fallback, for every non-Christian faith above.
    const general = ids.filter(function (faith) {
      return !result.rows[faith].christianFamily && ROLES.some(function (role) {
        return result.rows[faith][role].reason === 'general fallback';
      });
    });
    expect(general).toEqual([]);
  });

test('named starts reach their family bank through the real resolver',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const cases = [
      { date:'476', faith:'zoroastrian_sasanian_476', bank:'muslim' },
      { date:'1241', faith:'tengri', bank:'pagan' },
      { date:'476', faith:'buddhist_476', bank:'muslim' },
      { date:'711', faith:'buddhist_711', bank:'muslim' },
      { date:'711', faith:'hindu_711', bank:'muslim' },
      { date:'1204', faith:'jain', bank:'muslim' }
    ];
    const result = await page.evaluate(probe, {
      dates:['476', '711', '1204', '1241'], faiths:cases.map(function (item) { return item.faith; })
    });
    expect(result.unknownFaiths).toEqual([]);
    cases.forEach(function (item) {
      expect(result.dates[item.date], item.faith + ' is offered at ' + item.date).toContain(item.faith);
      ROLES.forEach(function (role) {
        expect(result.rows[item.faith][role].real, item.faith + ' ' + role)
          .toBe(item.bank + '/all/' + role);
      });
    });
    // A Zoroastrian 476 court plays the Muslim court bank, not the general one.
    expect(result.rows.zoroastrian_sasanian_476.court.real).toBe('muslim/all/court');
    // A Tengri 1241 leader at war or among the folk plays the pagan banks.
    expect(result.rows.tengri.war.real).toBe('pagan/all/war');
    expect(result.rows.tengri.folk.real).toBe('pagan/all/folk');
  });
