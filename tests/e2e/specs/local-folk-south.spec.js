'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/local_folk.js',
  'data/local_folk_south.js',
  'data/events_settlements.js',
  'data/cultures.js',
  'js/localfolk.js',
  'js/events.js',
  'js/mods.js',
  'js/save.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { startParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const PROFILES = [
  'south_camps', 'south_coptic_villages_late_antique', 'south_coptic_villages',
  'south_villages_late_antique', 'south_villages', 'south_nubian_villages', 'south_abyssinian_villages',
  'south_towns_late_antique', 'south_cities_late_antique', 'south_town_quarters', 'south_city_quarters',
  'south_kingdom_towns', 'south_muslim_quarters'
];
const VENUES = [
  'south_mosque', 'south_synagogue', 'south_church', 'south_fire_temple', 'south_hammam', 'south_bazaar',
  'south_caravanserai'
];
const CULTURES = ['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'];
/* Alans descend from Persian, but the East rows name them, so those rows are
   the nearer culture's. */
const EAST_DESCENDANTS = ['alan_476'];
const FAITHS = {
  muslim:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi', 'imami_pre_occultation',
    'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204', 'ismaili_tayyibi_1204', 'early_islam_634',
    'medinan_court_634', 'umayyad_sunni_711'],
  jewish:['jewish', 'rabbanite', 'karaite', 'samaritan'],
  christian:['christian', 'nicene', 'homoian', 'chalcedonian', 'miaphysite', 'catholic', 'orthodox', 'eastern',
    'east_syriac', 'aksumite_christian_476', 'alexandria_imperial_chalcedonian_634', 'chalcedonian_local_634',
    'east_syriac_local_634', 'west_syriac_lay_634'],
  zoroastrian:['zoroastrian', 'zoroastrian_sasanian_476', 'zoroastrian_sasanian_634',
    'zoroastrian_sasanian_scaffold_451']
};

/* Every county of the date with a South community resolves its period
   profile; a sample of them, the South openings' home counties included,
   generates households and venue sets and survives a save round trip. The
   expected profile and venues are worked out here, not read from the rows. */
function surveySouth(input) {
  const s = FB.state, era = FB.campaignEra(s), late = era === 'late_antique';
  function southBase(culture) {
    const line = [culture].concat(FB.cultureLineage(culture, s));
    return line.filter(function (id) { return input.cultures.indexOf(id) >= 0; })[0] || null;
  }
  function faithGroup(faith) {
    return Object.keys(input.faiths).filter(function (group) {
      return input.faiths[group].indexOf(faith) >= 0;
    })[0] || null;
  }
  function rankOf(pid, slot) {
    const site = FB.settlementsOf(s, pid)[slot];
    return FB.settlementKindRank(site && site.kind || 'village');
  }
  function expectedProfile(rank, base, faith) {
    if (!rank) {
      if (base === 'arabic' || base === 'berber') return 'south_camps';
      if (base === 'coptic') return late ? 'south_coptic_villages_late_antique' : 'south_coptic_villages';
      if (base === 'nubian') return 'south_nubian_villages';
      if (base === 'abyssinian') return 'south_abyssinian_villages';
      return late ? 'south_villages_late_antique' : 'south_villages';
    }
    if (faithGroup(faith) === 'muslim') return 'south_muslim_quarters';
    if (late) return rank === 1 ? 'south_towns_late_antique' : 'south_cities_late_antique';
    if (base === 'nubian' || base === 'abyssinian') return 'south_kingdom_towns';
    return rank === 1 ? 'south_town_quarters' : 'south_city_quarters';
  }
  function expectedVenues(rank, base, faith) {
    const group = faithGroup(faith), out = [];
    if (group === 'muslim') out.push('south_mosque');
    if (group === 'jewish') out.push('south_synagogue');
    if (group === 'christian') out.push('south_church');
    if (group === 'zoroastrian') out.push('south_fire_temple');
    if (rank && group === 'muslim') out.push('south_hammam');
    if (rank) out.push('south_bazaar');
    if (['arabic', 'persian', 'syriac', 'berber'].indexOf(base) >= 0) out.push('south_caravanserai');
    return out.sort();
  }

  const mismatches = [], samples = {}, covered = {};
  let counties = 0;
  Object.keys(FB.world.byId).sort().forEach(function (pid) {
    const county = FB.world.byId[pid];
    if (county.wasteland) return;
    const main = { culture:FB.countyCulture(s, pid) || county.culture,
      religion:FB.countyReligion(s, pid) || county.religion };
    let south = false;
    [main].concat(FB.provinceCommunities(county)).forEach(function (community) {
      const base = southBase(community.culture);
      if (!base) return;
      south = true;
      let want = expectedProfile(rankOf(pid, 0), base, community.religion);
      const got = FB.localFolkTables(s, pid, community.culture, community.religion).id;
      /* The four-list Muslim quarters still outrank an East row. */
      if (input.eastern.indexOf(community.culture) >= 0 && want !== 'south_muslim_quarters') want = 'east_';
      if (want === 'east_' ? !got || got.indexOf(want) !== 0 : got !== want) {
        mismatches.push([pid, community.culture, community.religion, got, want].join(' '));
      }
      if (!samples[want] && community === main) samples[want] = pid;
    });
    if (south) counties++;
  });

  const homes = FBDATA.startScenarios.filter(function (row) {
    return row.bookmarkIds && row.bookmarkIds.indexOf(s.start.id) >= 0 && row.fixedProvinceId &&
      FB.world.byId[row.fixedProvinceId] && row.startCulture && southBase(row.startCulture);
  }).map(function (row) { return row.fixedProvinceId; });
  const sampled = Array.from(new Set(homes.concat(Object.keys(samples).map(function (id) { return samples[id]; }))))
    .sort();

  const faults = [];
  let households = 0;
  sampled.forEach(function (pid) {
    const county = FB.localFolkEnsure(s, pid);
    if (county.households.length !== 3) faults.push(pid + ' has ' + county.households.length + ' households');
    county.households.forEach(function (household) {
      const members = household.memberIds.map(function (id) { return s.chars[id]; });
      if (!members.length || members.some(function (c) { return !c || c.dead; })) {
        faults.push(household.id + ' has a missing member');
        return;
      }
      const first = members[0], base = southBase(first.culture);
      const tables = FB.localFolkTables(s, pid, first.culture, first.religion);
      /* A South resident is offered exactly the South venues; others may have
         their own region's, so only the South ones are compared for them. */
      let venues = FB.localFolkVenueIds(s, first.id).slice(4).sort();
      if (!base || input.eastern.indexOf(first.culture) >= 0) {
        venues = venues.filter(function (id) { return id.indexOf('south_') === 0; });
      }
      const want = base ? expectedVenues(rankOf(pid, household.settlement), base, first.religion) : [];
      if (JSON.stringify(venues) !== JSON.stringify(want)) {
        faults.push(household.id + ' ' + first.culture + ' ' + first.religion + ' venues ' + venues + ' not ' + want);
      }
      if (!base) return;
      households++;
      covered[tables.id] = true;
      members.forEach(function (c) {
        const age = s.date.year - c.born, work = FB.professionRole(c.career.profession);
        if (c.culture !== first.culture || c.religion !== first.religion || age < 0 ||
            [0, 1, 2].indexOf(c.station) < 0 || c.localFolk.provinceId !== pid) {
          faults.push(c.id + ' is not a sound household member');
        }
        if (c.localFolk.role !== 'child' && !(tables.professions && tables.professions[work] > 0)) {
          faults.push(c.id + ' works as ' + work + ' outside ' + tables.id);
        }
        if (tables.unfreeLabourChance === 0 && (c.unfree || c.station === 0)) {
          faults.push(c.id + ' is unfree under ' + tables.id);
        }
      });
    });
  });

  function rows() {
    return sampled.map(function (pid) {
      return s.localFolk[pid].households.map(function (household) {
        return household.memberIds.map(function (id) {
          const c = FB.state.chars[id];
          return [c.id, c.born, c.station, c.culture, c.religion, c.career.profession].join(',');
        }).join(';');
      });
    });
  }
  const before = JSON.stringify(rows());
  FB.save.restore(JSON.parse(FB.save.serialize()));
  const restored = JSON.stringify(sampled.map(function (pid) {
    return FB.state.localFolk[pid].households.map(function (household) {
      return household.memberIds.map(function (id) {
        const c = FB.state.chars[id];
        return [c.id, c.born, c.station, c.culture, c.religion, c.career.profession].join(',');
      }).join(';');
    });
  }));

  return {
    era:era, counties:counties, homes:homes, households:households, covered:Object.keys(covered).sort(),
    mismatches:mismatches.slice(0, 20), faults:faults.slice(0, 20), restored:restored === before,
    rows:{
      profiles:Object.keys(FBDATA.localFolkProfiles_south), venues:Object.keys(FBDATA.localFolkVenues_south)
    },
    catalogue:FB.localFolkFaults(FBDATA)
  };
}

async function expectSouth(page, era) {
  const result = await page.evaluate(surveySouth,
    { cultures:CULTURES, eastern:EAST_DESCENDANTS, faiths:FAITHS });
  expect(result.era).toBe(era);
  expect(result.catalogue).toEqual([]);
  expect(result.rows).toEqual({ profiles:PROFILES, venues:VENUES });
  expect(result.mismatches).toEqual([]);
  expect(result.faults).toEqual([]);
  expect(result.counties).toBeGreaterThan(20);
  expect(result.households).toBeGreaterThan(5);
  expect(result.covered).toContain('south_camps');
  if (era !== 'late_antique') expect(result.covered).toContain('south_muslim_quarters');
  expect(result.restored).toBe(true);
  return result;
}

[['451', 'late_antique'], ['476', 'late_antique'], ['493', 'late_antique'], ['568', 'late_antique'],
  ['711', 'early_medieval'], ['1096', 'high_medieval'], ['1204', 'high_medieval'], ['1241', 'high_medieval']
].forEach(function (date) {
  test('South counties of ' + date[0] + ' resolve period profiles, households and venues',
    async function ({ page }, testInfo) {
      await beginBookmark(page, testInfo, date[0]);
      await expectSouth(page, date[1]);
    });
});

/* Runs every option of each South venue event through one Arab resident of
   the home county's head settlement, whose faith is staged to the one the
   venue serves. */
function meetAtEveryVenue(faithByVenue) {
  const s = FB.state, pid = s.player.provinceId;
  const home = FB.localFolkEnsure(s, pid);
  const cid = home.households.reduce(function (all, household) {
    return household.settlement ? all : all.concat(household.memberIds);
  }, []).filter(function (id) {
    const c = s.chars[id];
    return c.culture === 'arabic' && FB.ageOf(c, s.date.year) >= 16;
  })[0];
  const resident = s.chars[cid], faith = resident.religion, out = [];
  Object.keys(faithByVenue).forEach(function (venue) {
    resident.religion = faithByVenue[venue];
    const eventId = 'local_folk_' + venue, event = FB.eventById(eventId);
    event.options.forEach(function (option, index) {
      s.eventQueue = [];
      s.player.localActivityTurns = {};
      s.player.gold = 20;
      const begun = FB.beginLocalFolkActivity(s, cid, venue);
      const item = s.eventQueue[0];
      const valid = !!item && FB.localFolkActivityContextValid(s, item.ctx);
      if (item) FB.resolveEventOption(s, event, option, item.ctx);
      out.push([venue, index, begun, item && item.id === eventId, valid, s.player.localActivityTurns[cid] === s.turn]
        .join(' '));
    });
  });
  resident.religion = faith;
  return out;
}

function everyOption(venues) {
  return venues.reduce(function (all, venue) {
    return all.concat([0, 1, 2].map(function (index) { return venue + ' ' + index + ' true true true true'; }));
  }, []);
}

test('Medina in 634 resolves its early Islamic households',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, { bookmark:'634', scenario:'medina_household_634', declaredOpening:true });
    const result = await expectSouth(page, 'late_antique');
    expect(result.homes).toContain('medina');
  });

test('Baghdad in 800 resolves its city quarters, and every South venue event plays',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, { bookmark:'800', scenario:'baghdad_copyist_800', declaredOpening:true });
    const result = await expectSouth(page, 'early_medieval');
    expect(result.homes).toContain('baghdad');
    const home = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      function tables(culture, faith) {
        const t = FB.localFolkTables(s, pid, culture, faith);
        return [t.id, t.unfreeLabourChance, Object.keys(t.professions).sort().join(',')];
      }
      return { pid:pid, muslim:tables('arabic', 'sunni'), protected:tables('syriac', 'east_syriac') };
    });
    expect(home).toEqual({
      pid:'baghdad',
      muslim:['south_muslim_quarters', 0, 'civic,craft,learned,trading'],
      protected:['south_city_quarters', 0, 'civic,craft,learned,trading']
    });
    const meetings = await page.evaluate(meetAtEveryVenue, {
      south_mosque:'sunni', south_synagogue:'rabbanite', south_church:'east_syriac',
      south_fire_temple:'zoroastrian', south_hammam:'sunni', south_bazaar:'sunni', south_caravanserai:'sunni'
    });
    expect(meetings).toEqual(everyOption(VENUES));
  });

/* The South rows leave the English serf and freeholder households of the
   released dates as they are without them. */
async function expectEnglishDefaults(page, testInfo, bookmark, era) {
  await startParityGame(page, testInfo,
    { bookmark:bookmark, code:'PARITY-' + bookmark + '-farmer-london-m-Parity' });
  const english = await page.evaluate(function (input) {
    const s = FB.state, pid = s.player.provinceId;
    function rebuild() {
      FB.localFolkAt(s, pid).forEach(function (c) { delete s.chars[c.id]; });
      delete s.localFolk[pid];
      FB.touchFamily();
      return FB.localFolkEnsure(s, pid).households.map(function (household) {
        return household.memberIds.map(function (id) {
          const c = s.chars[id];
          return [c.sex, c.born, c.station, !!c.unfree, c.culture, c.religion, c.career.profession].join(',');
        }).join(';');
      });
    }
    const shipped = rebuild();
    const resident = FB.localFolkAt(s, pid)[0];
    const venues = FB.localFolkVenueIds(s, resident.id);
    const profile = FB.localFolkTables(s, pid, resident.culture, resident.religion).id;
    const profiles = FBDATA.localFolkProfiles, places = FBDATA.localFolkVenues;
    FBDATA.localFolkProfiles = Object.assign({}, profiles);
    FBDATA.localFolkVenues = Object.assign({}, places);
    input.profiles.forEach(function (id) { delete FBDATA.localFolkProfiles[id]; });
    input.venues.forEach(function (id) { delete FBDATA.localFolkVenues[id]; });
    const without = rebuild();
    FBDATA.localFolkProfiles = profiles;
    FBDATA.localFolkVenues = places;
    return {
      shipped:shipped, without:without, profile:profile,
      southVenues:venues.filter(function (id) { return input.venues.indexOf(id) >= 0; }),
      unfreeLabourChance:FBDATA.balance.localFolkUnfreeLabourChance,
      mods:FB.mods.validate(JSON.parse(JSON.stringify({ name:'South folk rows',
        localFolkProfiles:FBDATA.localFolkProfiles_south, localFolkVenues:FBDATA.localFolkVenues_south })))
    };
  }, { profiles:PROFILES, venues:VENUES });
  expect(english.shipped).toEqual(english.without);
  expect(english.shipped.length).toBe(3);
  expect(PROFILES).not.toContain(english.profile);
  expect(english.southVenues).toEqual([]);
  expect(english.unfreeLabourChance).toBe(0.6);
  // The shipped rows also pass the whole-row checks a JSON mod's rows get.
  expect(english.mods).toEqual([]);
  await expectSouth(page, era);
}

test('867 keeps its English serf and freeholder defaults and resolves the South',
  async function ({ page }, testInfo) {
    await expectEnglishDefaults(page, testInfo, '867', 'early_medieval');
  });

test('1066 keeps its English serf and freeholder defaults and resolves the South',
  async function ({ page }, testInfo) {
    await expectEnglishDefaults(page, testInfo, '1066', 'high_medieval');
  });
