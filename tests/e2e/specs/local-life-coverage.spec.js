'use strict';
/* Local life coverage sweep. Every bookmark starts with the assembled
   conditional modifiers, local folk rows, settlement kinds and effect keys,
   and nothing those tables name is missing: kinds, events, places, cultures,
   faiths, eras, terrain, climate, seasons and effect consumers.

   Intended gaps, asserted here so a change to one is noticed:
   - 451, 800 and 1204 have no authored period settlement sites, and the
     released 867 and 1066 worlds keep village, town and city.
   - The West guild hall is for Latin Christians only. */
const fs = require('node:fs');
const path = require('node:path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/modifiers.js',
  'data/modifiers_conditional.js',
  'data/fx_keys.js',
  'data/local_folk.js',
  'data/local_folk_west.js',
  'data/local_folk_east.js',
  'data/local_folk_south.js',
  'data/settlement_kinds.js',
  'data/bookmark_settlement_kinds.js',
  'data/events_settlements.js',
  'data/events_noble.js',
  'data/travel.js',
  'data/cultures.js',
  'js/actions.js',
  'js/armies.js',
  'js/holywar.js',
  'js/localfolk.js',
  'js/logistics.js',
  'js/market.js',
  'js/modifiers.js',
  'js/population.js',
  'js/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

const ROOT = path.resolve(__dirname, '../../..');
const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const LADDER = ['village', 'town', 'city'];
const RELEASED = ['867', '1066'];
const PERIOD_SITE_DATES = ['476', '493', '568', '634', '711', '1096', '1241'];
const BUILT_IN_VENUES = ['commons', 'work', 'worship', 'hospitality'];
const FAMILIES = ['christian', 'muslim', 'jewish', 'zoroastrian'];
// Rows that name part of a faith family on purpose.
const NARROW_FAITH_ROWS = ['localFolkVenues.west_guild_hall'];

/* The site ids the period kind tags name, read as text: the game scripts are
   never run here. */
function taggedSites() {
  const source = fs.readFileSync(path.join(ROOT, 'data/bookmark_settlement_kinds.js'), 'utf8');
  const block = source.slice(source.indexOf('var TAGS'), source.indexOf('function siteKinds'));
  const sites = [];
  (block.match(/'[a-z0-9_ ]*'/g) || []).forEach(function (quoted) {
    quoted.slice(1, -1).split(' ').forEach(function (word) {
      if (word && !/^\d+$/.test(word)) sites.push(word);
    });
  });
  return sites;
}

/* Runs in the page after a start. */
function surveyStart() {
  const s = FB.state, home = s.player.provinceId;
  const kinds = FBDATA.settlementKinds;
  const indexed = FB.conditionalModifierIndex().rows.map(function (row) { return row.id; });
  const used = {}, profiles = {};
  Object.keys(FB.world.byId).sort().forEach(function (pid) {
    const county = FB.world.byId[pid];
    if (county.wasteland) return;
    FB.settlementsOf(s, pid).forEach(function (site) { used[site.kind] = true; });
    const main = { culture:FB.countyCulture(s, pid) || county.culture,
      religion:FB.countyReligion(s, pid) || county.religion };
    [main].concat(FB.provinceCommunities(county)).forEach(function (community) {
      const id = FB.localFolkTables(s, pid, community.culture, community.religion).id;
      if (id) profiles[id] = true;
    });
  });
  const missingScenes = [];
  let residents = 0;
  FB.localFolkEnsure(s, home).households.forEach(function (household) {
    household.memberIds.forEach(function (cid) {
      residents++;
      FB.localFolkVenueIds(s, cid).forEach(function (venue) {
        const found = FB.localFolkVenue(s, cid, venue);
        const builtIn = ['commons', 'work', 'worship', 'hospitality'].indexOf(venue) >= 0;
        if (!found || !found.label || (!builtIn && !found.desc) || !FB.eventById(found.eventId)) {
          missingScenes.push(venue);
        }
      });
    });
  });
  const limit = FBDATA.settlementKindWorlds[s.start.id];
  return {
    start:s.start.id,
    errors:FB.validateBookmark(FB.bookmark(s.start.id)),
    modifierFaults:FB.modifierCatalogFaults(),
    folkFaults:FB.localFolkFaults(FBDATA),
    kindFaults:FB.settlementKinds.faults(FBDATA),
    unindexed:Object.keys(FBDATA.modifiers_conditional).filter(function (id) { return indexed.indexOf(id) < 0; }),
    used:Object.keys(used).sort(),
    unrowed:Object.keys(used).filter(function (kind) { return !kinds[kind]; }),
    limit:limit ? limit.kinds : null,
    profiles:Object.keys(profiles).sort(),
    residents:residents,
    missingScenes:missingScenes
  };
}

/* Runs in the page on the prepared title: every name the local life rows use
   against the complete catalogue and every bookmark's counties and sites. */
function surveyNames(input) {
  const missing = [], partial = [], counties = {}, sites = {}, keys = {};
  function has(table, id) { return !!table && Object.prototype.hasOwnProperty.call(table, id); }
  function named(values, table, at) {
    (values || []).forEach(function (id) {
      if (!has(table, id)) missing.push(at + ' names ' + id);
    });
  }
  function wholeFamilies(faiths, at) {
    if (!faiths || input.narrow.indexOf(at) >= 0) return;
    input.families.forEach(function (family) {
      if (!faiths.some(function (id) { return FB.faithIsA(id, family); })) return;
      const out = Object.keys(FBDATA.religions).filter(function (id) {
        return FB.faithIsA(id, family) && faiths.indexOf(id) < 0;
      });
      if (out.length) partial.push(at + ' omits ' + family + ' ' + out.join(' '));
    });
  }
  function scene(id, validator, at) {
    const event = FB.eventById(id);
    if (!event) missing.push(at + ' names event ' + id);
    else if (validator && event.contextValidator !== validator) missing.push(at + ' event ' + id + ' lacks ' + validator);
  }

  input.dates.forEach(function (date) {
    const world = FB.bookmark(date);
    if (!world) {
      missing.push('bookmark ' + date + ' ' + JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
      return;
    }
    const layoutId = world.settlementLayout !== undefined ? world.settlementLayout : world.id;
    const layout = layoutId && FBDATA.settlementLayouts[layoutId] || {};
    world.provinces.forEach(function (province) {
      counties[province.id] = true;
      (province.settlements || layout[province.id] || []).forEach(function (row) { sites[row.site] = true; });
    });
  });
  input.tagged.forEach(function (site) {
    if (!sites[site]) missing.push('period kind tags name site ' + site);
  });

  const kinds = FBDATA.settlementKinds;
  Object.keys(FBDATA.localFolkProfiles).forEach(function (id) {
    const row = FBDATA.localFolkProfiles[id], at = 'localFolkProfiles.' + id, match = row.match || {};
    named(match.kinds, kinds, at);
    named(match.eras, FBDATA.eras, at);
    named(match.cultures, FBDATA.cultures, at);
    named(match.faiths, FBDATA.religions, at);
    wholeFamilies(match.faiths, at);
    Object.keys(row.requests || {}).forEach(function (role) {
      scene(row.requests[role].event, 'local_folk_request_valid', at);
    });
  });
  input.builtIn.forEach(function (id) { scene('local_folk_' + id, null, 'built-in venue ' + id); });
  Object.keys(FBDATA.localFolkVenues).forEach(function (id) {
    const row = FBDATA.localFolkVenues[id], at = 'localFolkVenues.' + id;
    named(row.kinds, kinds, at);
    named(row.eras, FBDATA.eras, at);
    named(row.cultures, FBDATA.cultures, at);
    named(row.faiths, FBDATA.religions, at);
    wholeFamilies(row.faiths, at);
    if (row.event) scene(row.event, 'local_folk_activity_valid', at);
  });

  Object.keys(kinds).forEach(function (id) {
    const row = kinds[id], at = 'settlementKinds.' + id, eligible = row.eligible || {};
    named((row.promote || []).map(function (step) { return step.to; }), kinds, at);
    named((row.decline || []).map(function (step) { return step.to; }), kinds, at);
    named(eligible.eras, FBDATA.eras, at);
    named(eligible.cultures, FBDATA.cultures, at);
    named(eligible.faiths, FBDATA.religions, at);
    named(eligible.terrain, FBDATA.balance.terrainMarchMult, at);
    wholeFamilies(eligible.faiths, at);
    if (row.names) named([row.names], FBDATA.settlementNames, at);
    if (row.requiresTech) named([row.requiresTech], FBDATA.tech, at);
  });
  Object.keys(FBDATA.settlementKindWorlds).forEach(function (date) {
    const entry = FBDATA.settlementKindWorlds[date];
    if (input.dates.indexOf(date) < 0) missing.push('settlementKindWorlds names bookmark ' + date);
    named(entry && entry.kinds, kinds, 'settlementKindWorlds.' + date);
  });

  let near = 0;
  Object.keys(FBDATA.modifiers).forEach(function (id) {
    const row = FBDATA.modifiers[id], at = 'modifiers.' + id, attach = row.attach || {};
    Object.keys(row.fx || {}).forEach(function (key) { keys[key] = true; });
    named(attach.settlementKind, kinds, at);
    named(attach.terrain, FBDATA.balance.terrainMarchMult, at);
    named(attach.climate, FBDATA.climateZones, at);
    named(attach.seasonKind, FBDATA.seasonKinds, at);
    if (!attach.near) return;
    near++;
    const county = attach.near.holySite
      ? (FBDATA.travelSites.filter(function (site) { return site.id === attach.near.holySite; })[0] || {}).provinceId
      : ((FBDATA.buildings[attach.near.landmark] || {}).landmark || {}).county;
    if (!county || !counties[county]) missing.push(at + ' names a place with no county ' + county);
  });

  const registry = FBDATA.fxKeys;
  const effects = Object.keys(keys).sort().map(function (key) {
    const row = has(registry, key) ? registry[key] : null;
    return {
      key:key,
      consumer:row && row.consumer,
      eventTag:!!(row && row.eventTag),
      tagged:FBDATA.events.some(function (event) { return (event.tags || []).indexOf(key) >= 0; })
    };
  });
  return {
    bookmarks:Object.keys(FBDATA.bookmarks).sort(),
    missing:missing,
    partial:partial,
    near:near,
    effects:effects
  };
}

DATES.forEach(function (date) {
  test(date + ' starts with valid local life rows, a period folk profile and its settlement kinds',
    async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served', 'The data sweep reads one browser target.');
      await beginBookmark(page, testInfo, date);
      const result = await page.evaluate(surveyStart);
      expect(result.start).toBe(date);
      expect(result.errors).toEqual([]);
      expect(result.modifierFaults).toEqual([]);
      expect(result.folkFaults).toEqual([]);
      expect(result.kindFaults).toEqual([]);
      expect(result.unindexed).toEqual([]);
      expect(result.profiles.length).toBeGreaterThan(0);
      expect(result.residents).toBeGreaterThan(0);
      expect(result.missingScenes).toEqual([]);
      expect(result.used.length).toBeGreaterThan(0);
      expect(result.unrowed).toEqual([]);
      const period = result.used.filter(function (kind) { return LADDER.indexOf(kind) < 0; });
      if (RELEASED.indexOf(date) >= 0) {
        expect(result.limit).toEqual(LADDER);
        expect(period).toEqual([]);
      } else {
        expect(result.limit).toBeNull();
      }
      if (PERIOD_SITE_DATES.indexOf(date) >= 0) expect(period.length).toBeGreaterThan(0);
    });
});

test('no local life row names a missing kind, event, place or id, and every effect has a consumer',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served', 'The data sweep reads one browser target.');
    const tagged = taggedSites();
    // The reader reached the first and the last tagged site of the file.
    expect(tagged).toEqual(expect.arrayContaining(['rodez_476', 'manbij_head']));
    await openGame(page, testInfo);
    const result = await page.evaluate(surveyNames, {
      dates:DATES, tagged:tagged, builtIn:BUILT_IN_VENUES, families:FAMILIES, narrow:NARROW_FAITH_ROWS
    });
    expect(result.bookmarks).toEqual(DATES.slice().sort());
    expect(result.missing).toEqual([]);
    expect(result.partial).toEqual([]);
    expect(result.near).toBeGreaterThan(0);

    // Each effect key a modifier uses is read by the module its row names.
    const scripts = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(result.effects.length).toBeGreaterThan(0);
    const unread = result.effects.filter(function (effect) {
      if (!effect.consumer || scripts.indexOf(effect.consumer) < 0) return true;
      const source = fs.readFileSync(path.join(ROOT, effect.consumer), 'utf8');
      // An event tag effect is read for the tags of the events that carry it.
      if (effect.eventTag) return !effect.tagged || source.indexOf('FB.eventTagBonus(state, ev.tags[i]') < 0;
      return !new RegExp('Bonus\\(state, \'' + effect.key + '\'').test(source);
    });
    expect(unread).toEqual([]);
  });
