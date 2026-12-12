'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/local_folk.js',
  'data/local_folk_east.js',
  'data/events_settlements.js',
  'js/localfolk.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const EAST_CULTURES = ['greek', 'armenian', 'georgian', 'slavic', 'rus', 'baltic', 'finnic', 'sami', 'magyar',
  'turkic', 'khazar', 'alan_476', 'oghuric_476', 'central_steppe_476', 'vistula_476', 'dnieper_476'];
const PROFILES = ['east_byzantine_village_late', 'east_byzantine_village_early', 'east_byzantine_village_high',
  'east_byzantine_city_late', 'east_byzantine_city_medieval', 'east_caucasus_village_late',
  'east_caucasus_village_medieval', 'east_caucasus_town_late', 'east_caucasus_town_medieval',
  'east_slavic_commune_late', 'east_slavic_commune_early', 'east_slavic_commune_high', 'east_slavic_town_medieval',
  'east_forest_clan_late', 'east_forest_clan_medieval', 'east_sami_camp', 'east_steppe_camp_late',
  'east_steppe_camp_early', 'east_steppe_camp_high', 'east_magyar_village_high', 'east_steppe_town',
  'east_steppe_town_high'];
/* In id order, which is the order the engine offers them. */
const VENUES = ['east_church_porch', 'east_commune_gathering', 'east_guild_table', 'east_herders_fire',
  'east_horse_fair', 'east_market', 'east_public_bath', 'east_sacred_grove', 'east_sky_cairn'];
const FARMER_867 = { bookmark:'867', scenario:'farmer', code:'PARITY-867-farmer-london-m-Parity' };

for (const date of DATES) {
  test(date + ' East counties resolve a period profile and venue set and their households fit it',
    async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'The East county sweep reads one browser target.');
      await beginBookmark(page, testInfo, date);
      const result = await page.evaluate(function (input) {
        const s = FB.state;
        const era = FB.campaignEra(s);
        const ranks = ['village', 'town', 'city'];
        function isEast(culture) {
          const line = FB.cultureLineage(culture, s);
          return (line.length ? line : [culture]).some(function (id) { return input.cultures.indexOf(id) >= 0; });
        }
        const out = {
          faults:FB.localFolkFaults(FBDATA).filter(function (fault) { return fault.indexOf('east_') >= 0; }),
          missing:input.profiles.filter(function (id) { return !FBDATA.localFolkProfiles[id]; }),
          counties:0, unresolved:[], households:0, residents:0, problems:[]
        };
        const samples = {};
        Object.keys(FB.world.byId).sort().forEach(function (pid) {
          const pr = FB.world.byId[pid];
          if (pr.wasteland) return;
          const culture = FB.countyCulture(s, pid) || pr.culture;
          const faith = FB.countyReligion(s, pid) || pr.religion;
          if (!culture || !isEast(culture)) return;
          out.counties++;
          const id = FB.localFolkTables(s, pid, culture, faith).id;
          const sites = FB.settlementsOf(s, pid);
          const head = sites[0] && sites[0].kind || 'village';
          const row = input.profiles.indexOf(id) >= 0 && FBDATA.localFolkProfiles[id];
          if (!row || row.match.eras.indexOf(era) < 0 || (row.match.kinds.indexOf(head) < 0 &&
              row.match.kinds.indexOf(ranks[FB.settlementKindRank(head)]) < 0)) {
            out.unresolved.push([pid, culture, head, id].join(' '));
          }
          const key = [id, culture, faith].join(' ');
          if (!samples[key]) samples[key] = pid;
        });

        // Households for one county of each profile, culture and faith.
        Object.keys(samples).forEach(function (key) {
          const pid = samples[key];
          const pr = FB.world.byId[pid];
          FB.localFolkEnsure(s, pid);
          const county = s.localFolk[pid];
          const target = FB.localFolkTables(s, pid, FB.countyCulture(s, pid) || pr.culture,
            FB.countyReligion(s, pid) || pr.religion).households;
          if (county.households.length < target) out.problems.push(pid + ' households ' + county.households.length);
          county.households.forEach(function (household) {
            out.households++;
            household.memberIds.forEach(function (cid) {
              const c = s.chars[cid];
              if (!c || c.dead || !isEast(c.culture)) return;
              out.residents++;
              const tables = FB.localFolkTables(s, pid, c.culture, c.religion);
              const role = c.career && FB.professionRole(c.career.profession);
              const added = FB.localFolkVenueIds(s, cid).filter(function (venue) {
                return input.venues.indexOf(venue) >= 0;
              });
              function problem(text) { out.problems.push([pid, c.culture, c.religion, text].join(' ')); }
              if (input.profiles.indexOf(tables.id) < 0) problem('profile ' + tables.id);
              else if (!tables.professions[role]) problem('role ' + role);
              if ([0, 1, 2].indexOf(c.station) < 0 || !!c.unfree !== (c.station === 0)) problem('station');
              if (c.homeProvinceId !== pid || c.localFolk.householdId !== household.id) problem('residence');
              if (!added.length) problem('no East venue');
              added.forEach(function (venue) {
                const found = FB.localFolkVenue(s, cid, venue);
                if (!found.label || !FB.eventById(found.eventId)) problem('venue ' + venue);
              });
            });
          });
        });

        // The campaign with these households saves and loads.
        const home = s.player.provinceId;
        const before = JSON.stringify(s.localFolk[home]);
        FB.save.restore(JSON.parse(FB.save.serialize()));
        out.restored = JSON.stringify(FB.state.localFolk[home]) === before;
        return out;
      }, { cultures:EAST_CULTURES, profiles:PROFILES, venues:VENUES });

      expect(result.faults).toEqual([]);
      expect(result.missing).toEqual([]);
      expect(result.counties).toBeGreaterThan(0);
      expect(result.unresolved).toEqual([]);
      expect(result.households).toBeGreaterThan(0);
      expect(result.residents).toBeGreaterThan(0);
      expect(result.problems).toEqual([]);
      expect(result.restored).toBe(true);
    });
}

for (const bookmark of ['867', '1066']) {
  for (const scenario of ['serf', 'farmer']) {
    test('the East rows leave the seeded ' + bookmark + ' ' + scenario + ' home county households unchanged',
      async function ({ page }, testInfo) {
        await startParityGame(page, testInfo, { bookmark:bookmark, scenario:scenario,
          code:'PARITY-' + bookmark + '-' + scenario + '-london-m-Parity' });
        const result = await page.evaluate(function (input) {
          function rebuild() {
            const s = FB.state, pid = s.player.provinceId;
            FB.localFolkAt(s, pid).forEach(function (c) { delete s.chars[c.id]; });
            delete s.localFolk[pid];
            if (FB.touchFamily) FB.touchFamily();
            FB.localFolkEnsure(s, pid);
            return s.localFolk[pid].households.map(function (household) {
              return {
                settlement:household.settlement,
                members:household.memberIds.map(function (id) {
                  const c = s.chars[id];
                  return [c.sex, c.born, c.station, !!c.unfree, c.culture, c.religion, c.career.profession,
                    c.career.rank, c.localFolk.role, FB.careerTitle(s, c)].join(',');
                }),
                venues:FB.localFolkVenueIds(s, household.memberIds[0]),
                profile:FB.localFolkTables(s, pid, s.chars[household.memberIds[0]].culture,
                  s.chars[household.memberIds[0]].religion).id
              };
            });
          }
          const rng = FB.getRngState();
          const withRows = rebuild();
          input.profiles.forEach(function (id) { delete FBDATA.localFolkProfiles[id]; });
          input.venues.forEach(function (id) { delete FBDATA.localFolkVenues[id]; });
          return { withRows:withRows, without:rebuild(), rngKept:FB.getRngState() === rng };
        }, { profiles:PROFILES, venues:VENUES });
        expect(result.withRows.length).toBeGreaterThan(0);
        expect(result.withRows).toEqual(result.without);
        expect(result.rngKept).toBe(true);
      });
  }
}

test('East venues appear only where kind, culture and faith fit, and every venue event runs',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, FARMER_867);
    const result = await page.evaluate(function (venues) {
      const s = FB.state, pid = s.player.provinceId;
      const cid = s.localFolk[pid].households[0].memberIds[0];
      const resident = s.chars[cid];
      const settlementsOf = FB.settlementsOf;
      let kind = 'village';
      function as(culture, faith, settlementKind) {
        resident.culture = culture;
        resident.religion = faith;
        kind = settlementKind;
      }
      function offered() {
        return FB.localFolkVenueIds(s, cid).filter(function (id) { return venues.indexOf(id) >= 0; });
      }
      const people = [
        ['greek', 'orthodox', 'village'], ['greek', 'orthodox', 'town'], ['greek', 'chalcedonian', 'city'],
        ['armenian', 'eastern', 'town'], ['georgian', 'orthodox', 'village'],
        ['slavic', 'slavic_pagan', 'village'], ['rus', 'orthodox', 'town'], ['finnic', 'catholic', 'village'],
        ['sami', 'finnic_traditional_476', 'village'], ['turkic', 'tengri', 'village'],
        ['khazar', 'jewish', 'town'], ['english', 'catholic', 'town']
      ];
      const out = { sets:[], runs:[] };
      try {
        FB.settlementsOf = function () {
          return settlementsOf.apply(this, arguments).map(function (site) {
            return Object.assign({}, site, { kind:kind });
          });
        };
        people.forEach(function (person) {
          as(person[0], person[1], person[2]);
          out.sets.push(offered());
        });
        venues.forEach(function (venue) {
          const person = people.filter(function (row) {
            as(row[0], row[1], row[2]);
            return offered().indexOf(venue) >= 0;
          })[0];
          as(person[0], person[1], person[2]);
          const eventId = FB.localFolkVenue(s, cid, venue).eventId;
          FB.eventById(eventId).options.forEach(function (unused, index) {
            s.player.localActivityTurns = {};
            s.player.gold = 100;
            s.eventQueue = [];
            const begun = FB.beginLocalFolkActivity(s, cid, venue);
            const item = s.eventQueue.shift();
            const event = item && FB.eventById(item.id);
            const receipt = !!event && !!FB.resolveEventOption(s, event, event.options[index], item.ctx);
            const status = FB.localFolkActivityStatus(s, cid, venue);
            out.runs.push({ venue:venue, option:index, begun:begun, event:item && item.id === eventId,
              receipt:receipt, waiting:status.remaining === status.cooldown && status.cooldown,
              open:FB.eventById(eventId).options.some(function (option) { return !option.require; }) });
          });
        });
      } finally {
        FB.settlementsOf = settlementsOf;
      }
      return out;
    }, VENUES);

    expect(result.sets).toEqual([
      ['east_church_porch', 'east_market'],
      ['east_church_porch', 'east_guild_table', 'east_market', 'east_public_bath'],
      ['east_church_porch', 'east_guild_table', 'east_market', 'east_public_bath'],
      ['east_church_porch', 'east_market', 'east_public_bath'],
      ['east_church_porch', 'east_market'],
      ['east_commune_gathering', 'east_market', 'east_sacred_grove'],
      ['east_church_porch', 'east_market'],
      ['east_church_porch', 'east_market'],
      ['east_herders_fire', 'east_market', 'east_sacred_grove'],
      ['east_herders_fire', 'east_horse_fair', 'east_sky_cairn'],
      ['east_horse_fair'],
      []
    ]);
    const waits = { east_church_porch:30, east_commune_gathering:45, east_guild_table:60, east_herders_fire:30,
      east_horse_fair:60, east_market:30, east_public_bath:30, east_sacred_grove:45, east_sky_cairn:45 };
    expect(result.runs.length).toBeGreaterThanOrEqual(VENUES.length * 2);
    result.runs.forEach(function (run) {
      expect(run, run.venue + ' option ' + run.option).toEqual({ venue:run.venue, option:run.option, begun:true,
        event:true, receipt:true, waiting:waits[run.venue], open:true });
    });
  });

test('a JSON mod replaces an East profile and venue that a new campaign plays with',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify({
      name:'East folk probe',
      localFolkProfiles:{
        east_byzantine_village_early:{
          match:{ kinds:['village'], eras:['early_medieval'], cultures:['greek'] },
          households:1, familyHouseholds:0, sizes:{ children:[1, 1], siblings:[2, 2] },
          professions:['craft'], rankNames:{ journeyman:'Cottager' }
        }
      },
      localFolkVenues:{
        east_market:{ label:'The threshing floor', event:'local_folk_east_market', cultures:['greek'] }
      }
    })]);
    await startPreparedParityGame(page, FARMER_867);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const counties = Object.keys(FB.world.byId).sort().filter(function (id) {
        const pr = FB.world.byId[id];
        return !pr.wasteland && id !== s.player.provinceId &&
          (FB.countyCulture(s, id) || pr.culture) === 'greek';
      }).slice(0, 5);
      const settlementsOf = FB.settlementsOf;
      const households = [], greek = [];
      try {
        // The replaced row is the village row, whatever these counties have grown into.
        FB.settlementsOf = function () {
          return settlementsOf.apply(this, arguments).map(function (site) {
            return Object.assign({}, site, { kind:'village' });
          });
        };
        counties.forEach(function (pid) {
          FB.localFolkEnsure(s, pid);
          households.push(s.localFolk[pid].households.length);
          s.localFolk[pid].households.forEach(function (household) {
            household.memberIds.forEach(function (cid) {
              const c = s.chars[cid];
              if (c.culture !== 'greek') return;
              const market = FB.localFolkVenue(s, cid, 'east_market');
              greek.push([FB.professionRole(c.career.profession), FB.careerTitle(s, c), market && market.label]);
            });
          });
        });
      } finally {
        FB.settlementsOf = settlementsOf;
      }
      return { households:households, greek:greek };
    });
    expect(result.households.length).toBeGreaterThan(0);
    result.households.forEach(function (count) { expect(count).toBe(1); });
    expect(result.greek.length).toBeGreaterThan(0);
    result.greek.forEach(function (row) {
      expect(row).toEqual(['craft', 'Cottager', 'The threshing floor']);
    });
  });
