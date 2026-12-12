'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/cultures.js',
  'data/events_politics.js',
  'data/map_data.js',
  'data/political_institutions.js',
  'data/revolt_kinds.js',
  'data/uprisings.js',
  'js/mods.js',
  'js/rebellions.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, prepareGameContent } = require('../support/game/navigation');
const { activateBookmark } = require('../support/shared-page');

/* County grievances: the monthly scan and the commons petition open them. */
const GRIEVANCES = {
  south_berber_rising:{ demand:'tax_concession', event:'south_berber_warning' },
  south_nile_rising:{ demand:'tax_concession', event:'south_nile_warning' },
  south_andalusi_rising:{ demand:'confirmed_custom', event:'south_andalusi_warning' },
  south_persian_rising:{ demand:'confirmed_custom', event:'south_persian_warning' },
  south_syrian_rising:{ demand:'confirmed_custom', event:'south_syrian_warning' }
};
/* Led risings: only a dated uprising raises them. */
const LED = ['south_homeland_rising', 'south_teaching_rising', 'south_kharijite_rising',
  'south_alid_rising', 'south_zanj_rising', 'south_army_mutiny'];

/* The South uprisings each start must be able to reach. */
const UPRISINGS = {
  '451':['south_alexandrian_rising', 'south_moorish_rising_rome', 'south_mazdakite_rising'],
  '476':['south_samaritan_rising_484', 'south_moorish_rising_vandals', 'south_mazdakite_rising'],
  '493':['south_moorish_rising_vandals', 'south_mazdakite_rising', 'south_samaritan_rising_529'],
  '568':['south_himyarite_rising', 'south_moorish_rising_byzantium', 'south_bahram_mutiny'],
  '634':['south_coptic_resistance', 'south_kharijite_iraq', 'south_berber_resistance'],
  '711':['south_chorasmian_rising', 'south_berber_kharijite_rising', 'south_abbasid_rising'],
  '800':['south_kufan_alid_rising', 'south_bashmuric_rising', 'south_khurramite_rising'],
  '867':['south_zanj_revolt', 'south_samarra_mutiny', 'south_jazira_kharijites'],
  '1066':['south_fatimid_mutiny', 'south_daylam_rising'],
  '1096':['south_syrian_nizari_rising', 'south_almohad_rising'],
  '1204':['south_banu_ghaniya_rising', 'south_ibn_hud_rising'],
  '1241':['south_mamluk_seizure', 'south_mudejar_rising']
};
/* Risings against a later ruler: the county passes to that realm first, as
   the conquest the row follows would have left it. */
const CONQUERED = {
  south_kharijite_iraq:'rashidun_634',
  south_berber_resistance:'rashidun_634'
};
const UPRISING_IDS = Array.from(new Set([].concat.apply([], Object.values(UPRISINGS))));

test('every South kind, warning and uprising row validates through the mod contract',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await prepareGameContent(page);
    const result = await page.evaluate(function (input) {
      const kinds = {}, rows = {}, faults = [];
      input.kinds.forEach(function (id) {
        kinds[id] = FBDATA.revoltKinds[id];
        faults.push.apply(faults, FB.revoltKindFaults(id, kinds[id], FBDATA));
      });
      input.uprisings.forEach(function (id) { rows[id] = FBDATA.historicalUprisings[id]; });
      // The shipped rows survive a JSON round trip and the pure mod validator.
      const imported = JSON.parse(JSON.stringify({ name:'South rows', revoltKinds:kinds,
        historicalUprisings:rows }));
      const effects = function (id) {
        const event = FB.eventById(id);
        return event && event.options.map(function (option) { return option.effects; });
      };
      const shared = effects('commons_uprising_warning');
      return {
        faults:faults,
        mod:FB.mods.validate(imported),
        earliest:input.uprisings.filter(function (id) {
          const row = FBDATA.historicalUprisings[id];
          return Object.keys(row.places).some(function (date) { return row.window.yearMin < Number(date) + 2; });
        }),
        warnings:Object.keys(input.grievances).map(function (id) {
          const event = FB.revoltKindEvent({ kind:id }, 'warning', 'commons_uprising_warning');
          return { kind:id, event:event, demand:FB.revoltKind(id).grievance.demand.id,
            sameAnswers:JSON.stringify(effects(event)) === JSON.stringify(shared) };
        })
      };
    }, { grievances:GRIEVANCES, kinds:Object.keys(GRIEVANCES).concat(LED), uprisings:UPRISING_IDS });
    expect(result.faults).toEqual([]);
    expect(result.mod).toEqual([]);
    expect(result.earliest, 'no window opens within two years of a start it serves').toEqual([]);
    expect(result.warnings).toEqual(Object.keys(GRIEVANCES).map(function (id) {
      return { kind:id, event:GRIEVANCES[id].event, demand:GRIEVANCES[id].demand, sameAnswers:true };
    }));
  });

/* Runs in the page on an observed campaign of one start. Each row is fired
   alone, with its yearly roll forced, so the case does not depend on luck. */
function walkStart(input) {
  FB.game.pending = { bookmarkId:input.date, seed:'SOUTH-' + input.date };
  FB.game.startObserve();
  FB.game.setPaused(true);
  const s = FB.state, table = FBDATA.historicalUprisings, chance = FB.chance, start = s.date.year;
  const out = { bookmark:s.start.id, faults:[], rows:{} };
  input.kinds.forEach(function (id) {
    out.faults.push.apply(out.faults, FB.revoltKindFaults(id, FBDATA.revoltKinds[id], FBDATA));
  });
  out.reachable = input.grievances.filter(function (kind) {
    return Object.keys(s.owner).some(function (pid) {
      const holder = s.holder[pid] || s.owner[pid];
      return !!s.realms[holder] && s.realms[holder].alive && FB.revoltKindEligible(s, kind, holder, pid);
    });
  });
  input.ids.forEach(function (id) {
    const row = table[id], places = row && row.places[input.date] || [];
    const found = out.rows[id] = { places:places.length > 0,
      missing:places.filter(function (pid) { return !FB.world.byId[pid] || FB.world.byId[pid].wasteland; }) };
    if (!places.length || found.missing.length) return;
    if (input.conquered[id]) places.forEach(function (pid) {
      FB.transferProvince(s, pid, input.conquered[id]);
    });
    found.holders = places.map(function (pid) { return pid + ':' + (s.holder[pid] || s.owner[pid]); });
    const only = {};
    only[id] = row;
    function fired() { return s.rebellions && s.rebellions.fired && s.rebellions.fired[id] || null; }
    /* A later row of the same kind against the same ruler would join an
       earlier row's open revolt and its leader, so close those first. */
    FB.ensureRebellions(s);
    Object.keys(s.rebellions.groups).forEach(function (open) {
      delete s.realms[s.rebellions.groups[open].faction];
      delete s.rebellions.groups[open];
    });
    s.armies = s.armies.filter(function (army) { return !army.rebellionId; });
    FB.invalidateRealmCache();
    FBDATA.historicalUprisings = only;
    FB.chance = function () { return true; };
    try {
      s.date.year = row.window.yearMin - 1;
      FB.historicalUprisingsYear(s);
      found.early = fired();
      s.date.year = row.window.yearMin;
      FB.historicalUprisingsYear(s);
      const revolt = fired(), group = revolt && FB.rebellionById(s, revolt);
      if (group) {
        const leader = s.chars[group.leaderId] || {};
        found.kind = group.kind;
        found.rose = places.some(function (pid) { return !!group.counties[pid]; });
        found.leader = [leader.culture, leader.religion];
      }
      found.expected = { kind:row.kind, leader:[row.leader.generate.culture, row.leader.generate.faith] };
      found.news = s.log.some(function (entry) { return entry.msg && entry.msg.key === 'news.uprising.' + id; });
      FB.historicalUprisingsYear(s);
      found.once = fired() === revolt;
    } finally {
      FB.chance = chance;
      FBDATA.historicalUprisings = table;
      s.date.year = start;
    }
  });
  FB.state = null;
  FB.game.toTitle();
  return out;
}

[['451', '476', '493'], ['568', '634', '711'], ['800', '867', '1066'], ['1096', '1204', '1241']]
  .forEach(function (dates) {
    test('South grievances and uprisings are reachable in ' + dates.join(', '),
      async function ({ page }, testInfo) {
        await openGame(page, testInfo);
        await prepareGameContent(page);
        const problems = [];
        for (const date of dates) {
          await page.evaluate(function (id) { FBDATA.bookmarks[id].hidden = false; }, date);
          await activateBookmark(page, date);
          const result = await page.evaluate(walkStart, { date:date, ids:UPRISINGS[date],
            grievances:Object.keys(GRIEVANCES), kinds:Object.keys(GRIEVANCES).concat(LED),
            conquered:CONQUERED });
          if (result.bookmark !== date) problems.push(date + ' began ' + result.bookmark);
          if (result.faults.length) problems.push(date + ' faults ' + result.faults.join(' '));
          if (!result.reachable.length) problems.push(date + ' reaches no South grievance');
          UPRISINGS[date].forEach(function (id) {
            const row = result.rows[id];
            const good = row && row.places && !row.missing.length && row.early === null && row.rose &&
              row.kind === row.expected.kind && row.news && row.once &&
              String(row.leader) === String(row.expected.leader);
            if (!good) problems.push(date + ' ' + id + ' ' + JSON.stringify(row));
          });
        }
        expect(problems).toEqual([]);
      });
  });

test('a resentful South county warns under its own kind, and a petition takes it too',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await prepareGameContent(page);
    await activateBookmark(page, '867');
    const result = await page.evaluate(function (input) {
      FB.game.pending = { bookmarkId:'867', seed:'SOUTH-SCAN' };
      FB.game.startObserve();
      FB.game.setPaused(true);
      const s = FB.state;
      // Only the default row and the South kinds, whatever else ships.
      const table = {};
      ['commons_tax'].concat(input.kinds).forEach(function (id) { table[id] = FBDATA.revoltKinds[id]; });
      FBDATA.revoltKinds = table;
      FB.revoltKindsChanged();
      function holder(pid) { return s.holder[pid] || s.owner[pid]; }
      function resent(pid) {
        FB.setCountySupport(s, pid, -30 - (FB.countyPopularSupport(s, pid) - FB.countySupportBase(s, pid)));
      }
      // The first county, in id order, that holds any South grievance here.
      let south = null, kind = null;
      Object.keys(s.owner).sort().some(function (pid) {
        kind = !!s.realms[holder(pid)] && input.grievances.filter(function (id) {
          return FB.revoltKindEligible(s, id, holder(pid), pid);
        })[0] || null;
        if (kind) south = pid;
        return !!kind;
      });
      const other = Object.keys(s.owner).sort().filter(function (pid) {
        return s.realms[holder(pid)] && ['english', 'frankish'].indexOf(FB.countyCulture(s, pid)) >= 0;
      })[0];
      if (!south || !other) return { south:south, other:other };
      resent(south);
      resent(other);
      FB.ensureRebellions(s);
      delete s.rebellions.nextScan;
      FB.rebellionsDay(s);
      const warnings = s.rebellions.warnings;
      const demand = FB.revoltKind(kind).grievance.demand.id;
      return {
        found:kind,
        warned:warnings[south] && warnings[south].kind,
        otherWarned:!!warnings[other], otherKind:warnings[other] && warnings[other].kind || null,
        led:Object.keys(warnings).filter(function (pid) { return input.led.indexOf(warnings[pid].kind) >= 0; }),
        petition:FB.revoltKindForDemand(s, holder(south), south, demand),
        otherPetition:FB.revoltKindForDemand(s, holder(other), other, demand)
      };
    }, { led:LED, grievances:Object.keys(GRIEVANCES), kinds:Object.keys(GRIEVANCES).concat(LED) });
    expect(Object.keys(GRIEVANCES), JSON.stringify(result)).toContain(result.found);
    expect(result).toEqual({ found:result.found, warned:result.found, otherWarned:true, otherKind:null,
      led:[], petition:result.found, otherPetition:null });
  });
