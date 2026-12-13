'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/local_folk.js',
  'data/local_folk_west.js',
  'data/events_settlements.js',
  'js/economy.js',
  'js/events.js',
  'js/localfolk.js',
  'js/ui_modals.js',
  'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

/* Each West date: a declared start, and the home counties of its West starts. */
const DATES = [
  { bookmark:'476', scenario:'odoacer_476', era:'late_antique',
    homes:['ravenna', 'pavia', 'laon', 'toulouse', 'orleans'] },
  { bookmark:'493', scenario:'clovis_493', era:'late_antique',
    homes:['laon', 'ravenna'] },
  { bookmark:'568', scenario:'ravenna_household_568', era:'late_antique',
    homes:['ravenna', 'metz', 'laon', 'orleans'] },
  { bookmark:'634', scenario:'colonus_634', era:'late_antique',
    homes:['ravenna', 'toledo', 'orleans', 'metz'] },
  { bookmark:'711', scenario:'toledo_household_711', era:'early_medieval',
    homes:['toledo', 'ravenna'] },
  { bookmark:'800', scenario:'aachen_household_800', era:'early_medieval',
    homes:['aachen', 'roma', 'bordeaux'] },
  { bookmark:'867', scenario:'york_household_867', era:'early_medieval',
    homes:['london', 'winchester', 'york'] },
  { bookmark:'1066', scenario:'thegn_household_1066', era:'high_medieval',
    homes:['london', 'rouen', 'trondheim', 'york', 'lewes'] },
  { bookmark:'1096', scenario:'pilgrim_household_1096', era:'high_medieval',
    homes:['cologne', 'mainz', 'modena', 'verdun', 'toulouse'] },
  { bookmark:'1204', scenario:'innocent_1204', era:'high_medieval',
    homes:['roma'] },
  { bookmark:'1241', scenario:'konrad_cologne_1241', era:'high_medieval',
    homes:['cologne', 'zurich', 'ravenna'] }
];

/* The venues and profiles this content adds; later content may add others. */
const VENUES = {
  west_bathhouse:'local_folk_west_baths',
  west_threshing_floor:'local_folk_west_threshing',
  west_assembly:'local_folk_west_assembly',
  west_thing_site:'local_folk_west_thing',
  west_moot:'local_folk_west_moot_meeting',
  west_fair_green:'local_folk_west_fair',
  west_guild_hall:'local_folk_west_guild_feast',
  west_community_house:'local_folk_west_community'
};
const PROFILES = [
  'west_roman_country', 'west_roman_towns', 'west_gothic_frankish',
  'west_norse_farmsteads', 'west_norse_towns', 'west_english_villages',
  'west_english_ports', 'west_english_boroughs', 'west_countryside', 'west_market_towns',
  'west_guild_towns', 'west_celtic', 'west_ashkenazi'
];
const WEST_CULTURES = [
  'roman', 'frankish', 'gothic', 'lombard', 'german', 'italian', 'norman',
  'occitan', 'iberian', 'basque', 'english', 'norse', 'gaelic', 'brezhon',
  'ashkenazi'
];

/* Runs in the page: fills each home county, reads what resolves there and
   meets one resident whose profile has something to ask. */
function survey(input) {
  const s = FB.state, home = s.player.provinceId;
  const balance = FBDATA.balance;
  const venueIds = Object.keys(input.venues);

  function west(culture) {
    const line = FB.cultureLineage(culture, s);
    return (line.length ? line : [culture]).some(function (id) {
      return input.westCultures.indexOf(id) >= 0;
    });
  }
  function rebuild(pid) {
    FB.localFolkAt(s, pid).forEach(function (c) { delete s.chars[c.id]; });
    delete s.localFolk[pid];
    if (FB.touchFamily) FB.touchFamily();
    FB.localFolkEnsure(s, pid);
  }
  function shape(pid) {
    return s.localFolk[pid].households.map(function (household) {
      return household.settlement + ':' + household.memberIds.map(function (id) {
        const c = s.chars[id];
        return [c.sex, c.born, c.station, c.unfree ? 'unfree' : 'free', c.culture, c.religion,
          c.career.profession, c.career.rank, c.localFolk.role].join(',');
      }).join(';');
    });
  }

  const out = {
    era:FB.campaignEra(s), faults:FB.localFolkFaults(FBDATA), counties:[], changed:[], meetings:[]
  };
  input.homes.forEach(function (pid) {
    if (!FB.world.byId[pid]) { out.counties.push({ id:pid, missing:true }); return; }
    FB.localFolkEnsure(s, pid);
    rebuild(pid);
    const sites = FB.settlementsOf(s, pid);
    const county = { id:pid, households:0, westHouseholds:0, profiles:[], venues:[], gap:false,
      faults:[], unvenued:[], draws:[] };
    s.localFolk[pid].households.forEach(function (household) {
      county.households++;
      const people = household.memberIds.map(function (id) { return s.chars[id]; });
      people.forEach(function (c) {
        if (!c || !c.localFolk || !FBDATA.careers[c.career.profession] ||
            !(c.station >= 0) || !!c.unfree !== (c.station === 0) ||
            c.localFolk.householdId !== household.id) county.faults.push(c && c.id);
      });
      const head = people[0];
      if (!people.length || !west(head.culture)) return;
      county.westHouseholds++;
      const tables = FB.localFolkTables(s, pid, head.culture, head.religion);
      if (tables.id === null) county.gap = true;
      else county.profiles.push(tables.id);
      if (input.era !== 'late_antique' && (tables.professions ||
          tables.unfreeLabourChance !== balance.localFolkUnfreeLabourChance ||
          tables.traderStationChance !== undefined || tables.sizes !== balance.localFolkHouseholdSizes ||
          tables.ages !== balance.localFolkHouseholdAges ||
          tables.households !== balance.localFolkHouseholds)) county.draws.push(tables.id);
      const offered = FB.localFolkVenueIds(s, head.id).filter(function (id) {
        return venueIds.indexOf(id) >= 0;
      });
      county.venues = county.venues.concat(offered);
      if (!offered.length) {
        const kind = sites[household.settlement] && sites[household.settlement].kind;
        county.unvenued.push({ culture:head.culture, faith:head.religion, kind:kind });
      }
    });
    out.counties.push(county);
  });

  // The same counties without the West profiles: what the defaults draw.
  const bundled = FBDATA.localFolkProfiles;
  const others = Object.assign({}, bundled);
  input.profiles.forEach(function (id) { delete others[id]; });
  input.homes.forEach(function (pid) {
    if (!FB.world.byId[pid]) return;
    const withRows = shape(pid);
    FBDATA.localFolkProfiles = others;
    rebuild(pid);
    const without = shape(pid);
    FBDATA.localFolkProfiles = bundled;
    rebuild(pid);
    if (JSON.stringify(withRows) !== JSON.stringify(without)) out.changed.push(pid);
  });

  // Meet residents through each West venue on offer, then one with a request.
  const travel = s.player.travel;
  const met = {};
  let requested = null;
  s.player.localActivityTurns = {};
  // Resolving an event cancels a journey that has no purpose, so this bare
  // one is laid down again before each later step.
  function stage(pid) {
    s.player.travel = pid === home ? null :
      { phase:'arrived', currentId:pid, homeId:home, destinationId:pid, remainingRoute:[] };
  }
  input.homes.forEach(function (pid) {
    if (!FB.world.byId[pid]) return;
    stage(pid);
    FB.localFolkAt(s, pid).forEach(function (c) {
      if (FB.ageOf(c, s.date.year) < 16) return;
      FB.localFolkVenueIds(s, c.id).forEach(function (venue) {
        if (met[venue] || venueIds.indexOf(venue) < 0) return;
        stage(pid);
        s.eventQueue = [];
        const begun = FB.beginLocalFolkActivity(s, c.id, venue);
        const item = s.eventQueue[0];
        met[venue] = { begun:begun, event:item && item.id,
          valid:!!item && FB.localFolkActivityContextValid(s, item.ctx) };
      });
      if (requested) return;
      const found = FB.localFolkTables(s, pid, c.culture, c.religion);
      const role = FB.professionRole(c.career.profession);
      const request = found.requests && found.requests[role];
      if (!request || !west(c.culture)) return;
      s.eventQueue = [];
      if (!FB.beginLocalFolkActivity(s, c.id, 'commons')) return;
      const meeting = s.eventQueue.shift();
      const meetingEvent = FB.eventById(meeting.id);
      const chance = FB.chance;
      try {
        FB.chance = function () { return true; };
        FB.resolveEventOption(s, meetingEvent, meetingEvent.options[0], meeting.ctx, { automated:false });
      } finally {
        FB.chance = chance;
      }
      const item = s.eventQueue.filter(function (row) { return row.id === request.event; })[0];
      if (!item) { requested = { expected:request.event, queued:false }; return; }
      const event = FB.eventById(item.id);
      stage(pid);
      const valid = FB.eventContextStillValid(s, event, item.ctx);
      const receipt = FB.resolveEventOption(s, event, event.options[event.options.length - 1],
        item.ctx, { automated:false });
      requested = { expected:request.event, queued:true, valid:!!valid, resolved:!!receipt };
    });
  });
  s.player.travel = travel;
  s.eventQueue = [];
  out.met = met;
  out.requested = requested;

  input.homes.forEach(function (pid) {
    if (FB.world.byId[pid]) FB.localFolkEnsure(s, pid);
  });
  FB.save.restore(JSON.parse(FB.save.serialize()));
  out.restored = true;
  return out;
}

for (const date of DATES) {
  test(date.bookmark + ' home counties resolve West period profiles and venues',
    async function ({ page }, testInfo) {
      await startParityGame(page, testInfo,
        { bookmark:date.bookmark, scenario:date.scenario, declaredOpening:true });
      const result = await page.evaluate(survey, {
        homes:date.homes, era:date.era, venues:VENUES, westCultures:WEST_CULTURES, profiles:PROFILES
      });

      expect(result.era).toBe(date.era);
      expect(result.faults).toEqual([]);
      expect(result.restored).toBe(true);
      expect(result.counties.filter(function (county) { return county.missing; })).toEqual([]);
      result.counties.forEach(function (county) {
        const label = date.bookmark + ' ' + county.id;
        expect(county.households, label).toBe(3);
        expect(county.faults, label).toEqual([]);
        expect(county.westHouseholds, label).toBeGreaterThan(0);
        expect(county.venues.length, label).toBeGreaterThan(0);
        county.profiles.forEach(function (id) { expect(PROFILES, label).toContain(id); });
        expect(county.unvenued, label).toEqual([]);
        // The released eras keep the default livelihoods, stations and shapes.
        expect(county.draws, label).toEqual([]);
        if (date.era !== 'high_medieval') {
          expect(county.venues, label).not.toContain('west_guild_hall');
        }
      });
      // Every West household resolves a period profile.
      expect(result.counties.filter(function (county) { return county.gap; })
        .map(function (county) { return county.id; })).toEqual([]);
      if (date.era === 'late_antique') expect(result.changed.length).toBeGreaterThan(0);
      else expect(result.changed).toEqual([]);

      const met = Object.keys(result.met);
      expect(met.length).toBeGreaterThan(0);
      met.forEach(function (venue) {
        expect(result.met[venue], venue).toEqual({ begun:true, event:VENUES[venue], valid:true });
      });
      expect(result.requested).toEqual(
        { expected:expect.stringMatching(/^local_folk_west_/), queued:true, valid:true, resolved:true });
    });
}

test('each West venue and request scene can always be answered',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const venues = input.venues.map(function (id) {
        const row = FBDATA.localFolkVenues[id], event = FB.eventById(row.event);
        return { id:id, event:row.event, desc:typeof row.desc === 'string' && row.desc.trim().length > 0,
          validator:event.contextValidator, pack:event.pack,
          resolves:event.options.every(function (option) {
            return option.effects.custom === 'local_folk_activity_resolve';
          }),
          open:event.options.some(function (option) { return !option.require; }) };
      });
      const requests = [];
      input.profiles.forEach(function (id) {
        const rows = FBDATA.localFolkProfiles[id].requests || {};
        Object.keys(rows).forEach(function (role) {
          const event = FB.eventById(rows[role].event);
          requests.push({ profile:id, role:role, validator:event.contextValidator, pack:event.pack,
            open:event.options.some(function (option) { return !option.require; }) });
        });
      });
      return { venues:venues, requests:requests };
    }, { venues:Object.keys(VENUES), profiles:PROFILES });

    expect(result.venues).toEqual(Object.keys(VENUES).map(function (id) {
      return { id:id, event:VENUES[id], desc:true, validator:'local_folk_activity_valid', pack:'settlements',
        resolves:true, open:true };
    }));
    expect(result.requests.length).toBeGreaterThan(0);
    result.requests.forEach(function (row) {
      expect([row.validator, row.pack, row.open], row.profile + ' ' + row.role)
        .toEqual(['local_folk_request_valid', 'settlements', true]);
    });
  });

test('character sheets withhold west_guild_hall in early medieval towns and offer it in high medieval ones',
  async function ({ page }, testInfo) {
    // 800 Rome: Italian Catholic town in early_medieval; all gates fit except eras.
    await startParityGame(page, testInfo,
      { bookmark:'800', scenario:'aachen_household_800', declaredOpening:true });
    const early = await page.evaluate(function () {
      const s = FB.state;
      FB.localFolkEnsure(s, 'roma');
      const adult = FB.localFolkAt(s, 'roma', 0).filter(function (c) {
        return FB.ageOf(c, s.date.year) >= 16;
      })[0];
      return {
        era:FB.campaignEra(s),
        id:adult.id,
        culture:adult.culture,
        faith:adult.religion,
        kind:FB.settlementsOf(s, 'roma')[0].kind,
        venues:FB.localFolkVenueIds(s, adult.id)
      };
    });
    expect(early.era).toBe('early_medieval');
    expect([early.culture, early.faith, early.kind]).toEqual(['italian', 'catholic', 'town']);
    expect(early.venues).toContain('west_assembly');
    expect(early.venues).not.toContain('west_guild_hall');
    await page.evaluate(function (cid) { FB.ui.showCharModal(cid); }, early.id);
    await expect(page.locator('[data-interaction-action="local-folk.activity.west_assembly"]')).toBeVisible();
    await expect(page.locator('[data-interaction-action="local-folk.activity.west_guild_hall"]')).toHaveCount(0);

    // 1096 Cologne: German Catholic town in high_medieval; guild hall is offered and runs.
    await startParityGame(page, testInfo,
      { bookmark:'1096', scenario:'pilgrim_household_1096', declaredOpening:true });
    const high = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId;
      FB.game.setPaused(true);
      // The parity start resolves every event unseen; this case reads the scene.
      FB.game.auto.all = false;
      FB.localFolkEnsure(s, home);
      const adult = FB.localFolkAt(s, home, 0).filter(function (c) {
        return FB.ageOf(c, s.date.year) >= 16 && c.culture === 'german' && c.religion === 'catholic';
      })[0];
      s.player.localActivityTurns = {};
      s.eventQueue = [];
      return {
        era:FB.campaignEra(s),
        id:adult && adult.id,
        venues:adult ? FB.localFolkVenueIds(s, adult.id) : []
      };
    });
    expect(high.era).toBe('high_medieval');
    expect(high.id).toBeTruthy();
    expect(high.venues).toContain('west_guild_hall');
    await page.evaluate(function (cid) { FB.ui.showCharModal(cid); }, high.id);
    const guildBtn = page.locator('[data-interaction-action="local-folk.activity.west_guild_hall"]');
    await expect(guildBtn).toBeEnabled();
    await expect(guildBtn).toContainText('The guild hall');
    await expect(page.locator('#interaction-action-details-local-folk-activity-west_guild_hall'))
      .toContainText('Sit as a guest at the guild feast');
    await guildBtn.click();
    await expect(page.locator('#ev-title')).toHaveText('In the Guild Hall');
  });
