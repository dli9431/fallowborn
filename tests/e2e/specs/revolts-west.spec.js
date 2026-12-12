'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/revolt_kinds.js',
  'data/uprisings.js',
  'data/events_politics.js',
  'js/rebellions.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, prepareGameContent } = require('../support/game/navigation');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

// Every case boots its own page and campaign, so the dates can split across workers.
test.describe.configure({ mode:'parallel' });

/* The West kinds and the event each queues when a revolt against the player
   begins. */
const KINDS = {
  bagaudae:'bagaudae_begins', commune_rising:'commune_begins', folk_rising:'folk_rising_begins',
  heretic_rising:'heretic_begins', jarl_rising:'jarl_begins', magnate_rising:'magnate_begins'
};
/* Each start date and the West uprisings its campaigns can meet. */
const DATES = {
  '451':['tarraconensis_bagaudae', 'armorican_bagaudae'],
  '476':['burdunellus_revolt'],
  '493':['burdunellus_revolt', 'petrus_tortosa'],
  '568':['hermenegild_revolt', 'gundovald_revolt'],
  '634':['paul_septimania', 'alahis_revolt'],
  '711':['maurontus_provence', 'ratchis_revolt'],
  '800':['saxon_rising', 'bernard_italy'],
  '867':['northumbrian_rising', 'vestland_jarls', 'boso_provence'],
  '1066':['le_mans_commune', 'saxon_great_revolt', 'revolt_of_the_earls'],
  '1096':['laon_commune', 'compostela_commune'],
  '1204':['barons_war', 'languedoc_rising'],
  '1241':['languedoc_last_rising', 'montfort_rising']
};
/* The kinds no county may raise by itself in a released opening year. */
const SHUT_AT_OPENING = {
  '867':['bagaudae', 'commune_rising', 'folk_rising', 'heretic_rising', 'jarl_rising'],
  '1066':['bagaudae', 'commune_rising', 'folk_rising', 'heretic_rising']
};

test('every West revolt kind, its event and every West uprising row validates', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await prepareGameContent(page);
  const result = await page.evaluate(function (input) {
    const problems = [], kinds = {}, rows = {};
    Object.keys(input.kinds).forEach(function (id) {
      const row = FBDATA.revoltKinds[id];
      if (!row) { problems.push('missing kind ' + id); return; }
      kinds[id] = row;
      problems.push.apply(problems, FB.revoltKindFaults(id, row, FBDATA));
      const event = FB.eventById(input.kinds[id]);
      if (!event || event.contextValidator !== 'commons_uprising_valid' || !event.trigger.never) {
        problems.push('event of ' + id);
      }
      if (FB.revoltKindEvent({ kind:id }, 'begins', 'commons_uprising_begins') !== input.kinds[id]) {
        problems.push('event lookup of ' + id);
      }
    });
    const listed = {};
    Object.keys(input.dates).forEach(function (date) {
      input.dates[date].forEach(function (id) {
        const row = FBDATA.historicalUprisings[id];
        if (!row) { problems.push('missing uprising ' + id); return; }
        rows[id] = row;
        (listed[id] = listed[id] || []).push(date);
      });
    });
    Object.keys(rows).forEach(function (id) {
      const places = Object.keys(rows[id].places).sort().join();
      if (places !== listed[id].slice().sort().join()) problems.push('dates of ' + id + ': ' + places);
      if (!input.kinds[rows[id].kind]) problems.push('kind of ' + id);
      if (!(rows[id].window.yearMin > Math.max.apply(null, listed[id].map(Number)))) {
        problems.push('window of ' + id);
      }
    });
    const refused = FB.mods.validate({ name:'West revolt rows', revoltKinds:kinds, historicalUprisings:rows });
    return { problems:problems, refused:String(refused || '') };
  }, { kinds:KINDS, dates:DATES });
  expect(result).toEqual({ problems:[], refused:'' });
});

/* Runs in the page: walks the fresh West realms, then fires each listed row
   through the yearly pass. The table holds one row at a time and its revolt
   is cleared afterwards, so rows with overlapping windows or a shared ruler
   stay apart. A year the chance roll passes over leaves the campaign as it
   was, so the window is walked again under another RNG state until the roll
   succeeds. */
function playDate(input) {
  const s = FB.state, start = s.date.year;
  const west = { west_european:true, celtic:true, romance:true };
  function isWest(culture) {
    return FB.cultureLineage(culture, s).some(function (id) {
      return FBDATA.cultures[id] && west[FBDATA.cultures[id].tradition];
    });
  }
  const realms = {};
  let counties = 0;
  const early = [];
  Object.keys(s.owner).sort().forEach(function (pid) {
    const holder = s.holder[pid] || s.owner[pid];
    if (!FB.world.byId[pid] || FB.world.byId[pid].wasteland || !s.realms[holder] || !s.realms[holder].alive) return;
    if (!isWest(FB.countyCulture(s, pid))) return;
    realms[holder] = true;
    counties++;
    (input.shut || []).forEach(function (id) {
      if (FB.revoltKindEligible(s, id, holder, pid)) early.push(id + ':' + pid);
    });
  });
  function fired(id) { return !!(s.rebellions && s.rebellions.fired && s.rebellions.fired[id]); }
  function year(value) {
    s.date.year = value;
    FB.historicalUprisingsYear(s);
    s.date.year = start;
  }
  const table = FBDATA.historicalUprisings;
  const rows = input.rows.map(function (id) {
    const row = table[id];
    FBDATA.historicalUprisings = {};
    FBDATA.historicalUprisings[id] = row;
    const named = [];
    row.places[input.date].forEach(function (place) {
      if (place.slice(0, 2) === 'd_') named.push.apply(named, FB.duchyCounties(place.slice(2)));
      else named.push(place);
    });
    const present = named.filter(function (pid) { return FB.world.byId[pid] && s.owner[pid]; });
    year(row.window.yearMin - 1);
    year(row.window.yearMax + 1);
    const outside = fired(id);
    let when = null;
    for (let attempt = 0; attempt < 30 && when === null; attempt++) {
      FB.setRngState(7919 * (attempt + 1));
      for (let y = row.window.yearMin; y <= row.window.yearMax && when === null; y++) {
        year(y);
        if (fired(id)) when = y;
      }
    }
    const group = when === null ? null : FB.rebellionById(s, s.rebellions.fired[id]);
    const leader = group && s.chars[group.leaderId];
    const risen = group ? Object.keys(group.counties) : [];
    const out = {
      id:id, present:present.length > 0, outside:outside, inWindow:when !== null,
      kind:group && FB.revoltKindOf(group), wanted:row.kind,
      placed:risen.length > 0 && risen.every(function (pid) { return named.indexOf(pid) >= 0; }),
      leader:!!leader && !leader.dead && leader.culture === row.leader.generate.culture &&
        leader.religion === row.leader.generate.faith,
      armed:!!group && s.armies.some(function (army) { return army.rebellionId === group.id && army.men > 0; }),
      told:s.log.some(function (entry) { return entry.msg && entry.msg.key === 'news.uprising.' + id; })
    };
    if (group) {
      delete s.rebellions.groups[group.id];
      delete s.realms[group.faction];
      FB.ensureRebellions(s);
      FB.invalidateRealmCache();
    }
    return out;
  });
  FBDATA.historicalUprisings = table;
  return { year:start, realms:Object.keys(realms).length, counties:counties, early:early.slice(0, 10), rows:rows };
}

Object.keys(DATES).forEach(function (date) {
  test(date + ' fires each of its West uprisings inside its window', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, date);
    const result = await page.evaluate(playDate,
      { date:date, rows:DATES[date], shut:SHUT_AT_OPENING[date] });
    await testInfo.attach('west-' + date, {
      body:JSON.stringify(result, null, 2), contentType:'application/json'
    });
    expect(result.year).toBe(Number(date));
    expect(result.realms, 'West realms hold counties').toBeGreaterThan(0);
    expect(result.counties).toBeGreaterThan(0);
    expect(result.early, 'the opening year leaves these kinds shut').toEqual([]);
    expect(result.rows).toEqual(DATES[date].map(function (id, i) {
      const wanted = result.rows[i].wanted;
      expect(Object.keys(KINDS), id + ' raises a West kind').toContain(wanted);
      return { id:id, present:true, outside:false, inWindow:true, kind:wanted, wanted:wanted,
        placed:true, leader:true, armed:true, told:true };
    }));
  });
});

test('a contented county stays home, and victorious magnates take office without leaving their ruler',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, start = s.date.year;
      const named = FB.duchyCounties('provence').concat(FB.duchyCounties('lyonnais'))
        .filter(function (pid) { return s.owner[pid]; });
      function support(value) {
        named.forEach(function (pid) {
          FB.setCountySupport(s, pid, value - (FB.countyPopularSupport(s, pid) - FB.countySupportBase(s, pid)));
        });
      }
      function run() {
        for (let attempt = 0; attempt < 30; attempt++) {
          FB.setRngState(7919 * (attempt + 1));
          for (let y = 879; y <= 882; y++) {
            s.date.year = y;
            FB.historicalUprisingsYear(s);
            s.date.year = start;
            if (s.rebellions && s.rebellions.fired && s.rebellions.fired.boso_provence) return true;
          }
        }
        return false;
      }
      support(20);
      const contented = run();
      support(0);
      const roused = run();
      const group = FB.rebellionById(s, s.rebellions.fired.boso_provence);
      const held = Object.keys(group.counties), leader = group.leaderId, target = group.target;
      const owners = held.map(function (pid) { return s.owner[pid]; });
      held.forEach(function (pid) { group.counties[pid].occupied = true; });
      s.armies = s.armies.filter(function (army) { return army.rebellionId || held.indexOf(army.at) < 0; });
      FB.rebellionsAfterArmies(s);
      return {
        contented:contented, roused:roused, over:!FB.rebellionById(s, group.id),
        kept:held.every(function (pid, i) { return s.owner[pid] === owners[i]; }),
        settled:held.every(function (pid) { return FB.hasModifier(s, 'uprising_settlement', pid); }),
        office:(s.authority.appointments || []).some(function (row) {
          return row.officeId === 'public_governor' && row.institutionId === target &&
            row.holder && row.holder.id === leader;
        })
      };
    });
    expect(result).toEqual({ contented:false, roused:true, over:true, kept:true, settled:true, office:true });
  });
