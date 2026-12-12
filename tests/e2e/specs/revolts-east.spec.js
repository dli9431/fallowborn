'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/revolt_kinds.js',
  'data/uprisings.js',
  'data/events_politics.js',
  'data/political_institutions.js',
  'js/rebellions.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReviewStartRules } = require('../support/game/released-starts');
const { beginBookmark, beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

/* Every case boots its own page and begins its own campaign. */
test.describe.configure({ mode:'parallel' });

/* The East ids this block of content ships. Other regions add their own. */
const DATED_KINDS = ['east_army_proclamation', 'east_faction_riot', 'east_highland_princes', 'east_boyar_rising',
  'east_town_assembly', 'east_steppe_clans', 'east_old_rites', 'east_native_rising'];
const AMBIENT_KIND = 'east_ancestral_custom';
const KINDS = DATED_KINDS.concat([AMBIENT_KIND]);

/* The East uprisings each start date lists, at most three. `conquest` names
   the rows whose grievance needs a ruler of another faith the opening world
   does not yet have. */
const DATES = {
  '451':{ rows:['east_armenian_rising_482', 'east_isaurian_war', 'east_nika_riot'] },
  '476':{ rows:['east_armenian_rising_482', 'east_isaurian_war', 'east_nika_riot'] },
  '493':{ rows:['east_armenian_rising_571', 'east_isaurian_war', 'east_nika_riot'] },
  '568':{ rows:['east_armenian_rising_571', 'east_danube_mutiny_602', 'east_faction_riot_602'] },
  '634':{ rows:['east_armeniac_rising_667', 'east_faction_riot_641'] },
  '711':{ rows:['east_armenian_rising_774', 'east_bulgar_boyars_763', 'east_opsikion_rising_715'] },
  '800':{ rows:['east_armenian_rising_813', 'east_georgian_rising_813', 'east_thomas_rising_821'] },
  '867':{ rows:['east_bulgar_boyars_869', 'east_caucasian_rising_877', 'east_phokas_rising_987'] },
  '1066':{ rows:['east_anatolic_rising_1078', 'east_kyiv_veche_1068', 'east_novgorod_veche_1136'] },
  '1096':{ rows:['east_kyiv_veche_1113', 'east_novgorod_veche_1136', 'east_vlach_bulgar_rising_1185'] },
  '1204':{ rows:['east_estonian_rising_1223', 'east_kipchak_clans_1206', 'east_prussian_rising_1242'],
    conquest:['east_estonian_rising_1223', 'east_prussian_rising_1242'] },
  '1241':{ rows:['east_greek_rising_1259', 'east_veche_census_1262', 'east_volga_clans_1242'], ambient:true }
};
const UPRISINGS = Object.keys(DATES).reduce(function (all, date) {
  DATES[date].rows.forEach(function (id) { if (all.indexOf(id) < 0) all.push(id); });
  return all;
}, []).sort();

test('the East revolt kinds, uprisings and events validate as a real import would',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const faults = [], kinds = {}, rows = {};
      input.kinds.forEach(function (id) {
        kinds[id] = FBDATA.revoltKinds[id];
        if (!kinds[id]) faults.push('missing kind ' + id);
        else faults.push.apply(faults, FB.revoltKindFaults(id, kinds[id], FBDATA));
      });
      input.uprisings.forEach(function (id) {
        rows[id] = FBDATA.historicalUprisings[id];
        if (!rows[id]) faults.push('missing uprising ' + id);
        else if (input.kinds.indexOf(rows[id].kind) < 0) faults.push(id + ' raises ' + rows[id].kind);
      });
      const before = { data:JSON.stringify(FBDATA), rng:FB.getRngState(), uid:FB.getUidCounter() };
      const imported = FB.mods.validate(JSON.parse(JSON.stringify(
        { name:'East rows', revoltKinds:kinds, historicalUprisings:rows })));
      const pure = before.data === JSON.stringify(FBDATA) && before.rng === FB.getRngState() &&
        before.uid === FB.getUidCounter();
      const events = ['east_custom_warning', 'east_custom_begins'].map(function (id) {
        const event = FB.eventById(id);
        return event && { validator:event.contextValidator, answers:event.options.map(function (option) {
          return option.effects.custom;
        }) };
      });
      const record = { kind:input.ambient };
      return { faults:faults, imported:imported, pure:pure, events:events,
        queued:[FB.revoltKindEvent(record, 'warning', 'commons_uprising_warning'),
          FB.revoltKindEvent(record, 'begins', 'commons_uprising_begins'),
          FB.revoltKindEvent(record, 'spread', 'commons_uprising_spread')] };
    }, { kinds:KINDS, uprisings:UPRISINGS, ambient:AMBIENT_KIND });
    expect(result.faults).toEqual([]);
    expect(result.imported).toEqual([]);
    expect(result.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    expect(result.events).toEqual([
      { validator:'commons_uprising_valid',
        answers:['commons_uprising_buy_concession', 'commons_uprising_defer'] },
      { validator:'commons_uprising_valid',
        answers:['commons_uprising_buy_concession', 'commons_uprising_pay_negotiation',
          'commons_uprising_pay_suppression', 'commons_uprising_endure'] }
    ]);
    expect(result.queued).toEqual(['east_custom_warning', 'east_custom_begins', 'commons_uprising_spread']);
  });

const MOD = {
  name:'Anatolian mutiny',
  historicalUprisings:{
    probe_anatolian_mutiny:{
      name:'The Anatolian Mutiny',
      news:'{uprising}: {leader} raises {county} against {realm}.',
      kind:'east_army_proclamation',
      window:{ yearMin:880, yearMax:881 },
      places:{ '867':['amorion'] },
      chance:1,
      leader:{ generate:{ culture:'greek', faith:'orthodox' } }
    }
  }
};

test('a JSON mod raises an East kind with its own uprising',
  async function ({ page }, testInfo) {
    await useReviewStartRules(page);
    await openGameWithMods(page, testInfo, [JSON.stringify(MOD)]);
    await beginBookmarkFromTitle(page, '867');
    const run = await page.evaluate(function () {
      const s = FB.state;
      FBDATA.historicalUprisings = { probe_anatolian_mutiny:FBDATA.historicalUprisings.probe_anatolian_mutiny };
      s.date.year = 880;
      const refused = FB.startRevolt(s, 'east_army_proclamation', ['amorion'], {});
      FB.historicalUprisingsYear(s);
      const id = s.rebellions.fired && s.rebellions.fired.probe_anatolian_mutiny;
      const group = id && s.rebellions.groups[id];
      return { leaderless:refused, kind:group && group.kind, counties:group && Object.keys(group.counties),
        hosts:s.armies.filter(function (army) { return army.rebellionId === id && army.men > 0; }).length };
    });
    expect(run).toEqual({ leaderless:null, kind:'east_army_proclamation', counties:['amorion'], hosts:1 });
  });

/* Runs in the page on a fresh campaign. Each row of the date is run alone, in
   the first year of its window, with its yearly chance made certain. */
function walkDate(input) {
  const s = FB.state, problems = [], start = s.date.year;
  const table = FBDATA.historicalUprisings;
  const EAST = ['greek', 'armenian', 'georgian', 'slavic', 'rus', 'baltic', 'finnic', 'sami', 'magyar', 'turkic',
    'khazar'];
  const counties = Object.keys(s.owner).sort().filter(function (pid) {
    const culture = FB.countyCulture(s, pid);
    return !FB.world.byId[pid].wasteland && EAST.some(function (id) {
      return culture === id || FB.cultureIsA(culture, id, s);
    });
  });
  function holderOf(pid) { return s.holder[pid] || s.owner[pid]; }
  function eligible(kind) {
    return counties.filter(function (pid) {
      const holder = holderOf(pid);
      return holder && holder !== 'player' && FB.revoltKindEligible(s, kind, holder, pid);
    });
  }
  const reachable = input.kinds.filter(function (kind) { return eligible(kind).length > 0; });
  if (!counties.length) problems.push('no East county');
  if (!reachable.length) problems.push('no East kind has its grievance anywhere');

  const listed = input.uprisings.filter(function (id) { return table[id] && table[id].places[input.date]; });
  if (listed.join() !== input.rows.join()) problems.push('lists ' + listed.join(', '));

  function setSupport(pid, value) {
    FB.setCountySupport(s, pid, value - (FB.countyPopularSupport(s, pid) - FB.countySupportBase(s, pid)));
  }
  function clearRevolts() {
    Object.keys(s.rebellions.groups).forEach(function (id) { delete s.realms[s.rebellions.groups[id].faction]; });
    s.armies = s.armies.filter(function (army) { return !army.rebellionId; });
    s.rebellions = { groups:{}, warnings:{}, cooldowns:{} };
    FB.invalidateRealmCache();
  }

  input.rows.forEach(function (id) {
    const row = table[id], places = row.places[input.date];
    const absent = places.filter(function (pid) { return !FB.world.byId[pid] || FB.world.byId[pid].wasteland; });
    if (absent.length) { problems.push(id + ' names absent ' + absent.join(', ')); return; }
    if (!(row.window.yearMin > start)) problems.push(id + ' window opens by the start year ' + start);
    if (!(row.chance > 0 && row.chance <= 1)) problems.push(id + ' chance ' + row.chance);
    if (input.conquest.indexOf(id) >= 0) {
      /* The largest Latin sovereign stands in for the conqueror. */
      const owned = {};
      Object.keys(s.owner).forEach(function (pid) { owned[s.owner[pid]] = (owned[s.owner[pid]] || 0) + 1; });
      const conqueror = Object.keys(owned).sort().filter(function (rid) {
        const realm = s.realms[rid];
        return rid !== 'player' && !!realm && realm.alive && !realm.liege && FB.realmReligionId(s, rid) === 'catholic';
      }).sort(function (a, b) { return owned[b] - owned[a]; })[0];
      places.forEach(function (pid) { FB.transferProvince(s, pid, conqueror); });
      FB.invalidateRealmCache();
    }
    FBDATA.historicalUprisings = {};
    FBDATA.historicalUprisings[id] = Object.assign({}, row, { chance:1 });
    function fired() { return s.rebellions && s.rebellions.fired && s.rebellions.fired[id]; }
    [row.window.yearMin - 1, row.window.yearMax + 1].forEach(function (year) {
      s.date.year = year;
      FB.historicalUprisingsYear(s);
      if (fired()) problems.push(id + ' fired outside its window in ' + year);
    });
    s.date.year = row.window.yearMin;
    FB.historicalUprisingsYear(s);
    const group = fired() && s.rebellions.groups[fired()];
    if (!group) {
      problems.push(id + ' did not fire; holders ' + places.map(function (pid) {
        return pid + '=' + holderOf(pid) + '/' + FB.realmReligionId(s, holderOf(pid)) + '/' +
          FB.countyCulture(s, pid) + '/' + FB.countyReligion(s, pid) + '/support ' + FB.countyPopularSupport(s, pid);
      }).join(', '));
    } else {
      const joined = Object.keys(group.counties), leader = s.chars[group.leaderId];
      if (group.kind !== row.kind || group.uprisingId !== id) problems.push(id + ' raised ' + group.kind);
      if (!joined.length || joined.some(function (pid) { return places.indexOf(pid) < 0; })) {
        problems.push(id + ' rose in ' + joined.join(', '));
      }
      if (!leader || leader.culture !== row.leader.generate.culture ||
          leader.religion !== row.leader.generate.faith) problems.push(id + ' has the wrong leader');
      if (!s.armies.some(function (army) { return army.rebellionId === group.id && army.men > 0; })) {
        problems.push(id + ' raised no host');
      }
    }
    s.date.year = start;
    clearRevolts();
    FBDATA.historicalUprisings = table;
  });

  /* The monthly scan offers the East's one ambient kind and never a dated one,
     even in a county with no support left. */
  let ambient = null;
  if (input.ambient) {
    const mismatched = eligible(input.ambientKind);
    counties.forEach(function (pid) { setSupport(pid, -100); });
    s.rebellions = { groups:{}, warnings:{}, cooldowns:{}, nextScan:s.turn };
    FB.rebellionsDay(s);
    const warned = Object.keys(s.rebellions.warnings).map(function (pid) { return s.rebellions.warnings[pid].kind; });
    ambient = { eligible:mismatched.length > 0,
      warned:warned.indexOf(input.ambientKind) >= 0,
      dated:warned.filter(function (kind) { return input.dated.indexOf(kind) >= 0; }) };
  }
  return { bookmark:s.start.id, problems:problems, ambient:ambient };
}

Object.keys(DATES).forEach(function (date) {
  test(date + ' East realms have their grievances and each listed uprising fires in its window',
    async function ({ page }, testInfo) {
      await useReviewStartRules(page);
      await beginBookmark(page, testInfo, date);
      const run = await page.evaluate(walkDate, {
        date:date, rows:DATES[date].rows, conquest:DATES[date].conquest || [], ambient:!!DATES[date].ambient,
        ambientKind:AMBIENT_KIND, dated:DATED_KINDS, kinds:KINDS, uprisings:UPRISINGS
      });
      expect(run.bookmark).toBe(date);
      expect(run.problems).toEqual([]);
      if (DATES[date].ambient) expect(run.ambient).toEqual({ eligible:true, warned:true, dated:[] });
    });
});
