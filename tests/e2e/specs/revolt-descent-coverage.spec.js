'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/revolt_kinds.js',
  'data/uprisings.js',
  'data/breakaway_profiles.js',
  'data/descent_paths.js',
  'data/captivity_profiles.js',
  'data/events_politics.js',
  'data/events_noble.js',
  'data/events_common.js',
  'data/events_war.js',
  'data/intrigue.js',
  'data/political_institutions.js',
  'data/bookmark_manifest.js',
  'js/rebellions.js',
  'js/justice.js',
  'js/wars.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

/* The coverage sweep over the revolt and descent tables (docs/designs/war.md
   and descent.md, Revolts and descent as data): every start date is begun,
   every row is checked against that start's assembled data, and every date,
   government form and legal tradition has its rows or a listed fallback.
   Every case boots its own page and campaign, so the dates can split across
   workers. */
test.describe.configure({ mode:'parallel' });

const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

/* Intended fallbacks. A listed id must have no row of its own. */
const FALLBACKS = {
  /* Breakaway: the default independence war. */
  breakawayForms:['territorial', 'medinan_selection_634', 'medinan_selection_pf_634'],
  /* Captivity: the default profile. */
  captivityTraditions:['latin'],
  /* Descent: every step keeps its default row. */
  descentForms:['territorial', 'elective_monarchy', 'lineage_kingship', 'administrative_monarchy', 'regnum',
    'federate_polity', 'assembly_polity', 'aristocratic_monarchy', 'city_republic',
    'ecclesiastical_principality', 'medinan_selection_634', 'medinan_selection_pf_634'],
  descentTraditions:['latin', 'gothic_custom', 'vandal_custom', 'mauro_roman', 'euric_code_476',
    'basque_custom_476', 'burgundian_custom', 'suevic_custom', 'frankish_custom', 'armorican_custom',
    'alamannic_custom', 'british_custom_476', 'saxon_custom_476', 'sasanian_custom_476', 'sasanian_civil_634'],
  /* Descent: no row at all changes these steps. */
  descentSteps:['devastation']
};

/* Rows that answer a later ruler than the start has. Their counties pass to
   that ruler first, as the conquest the row follows would have left them;
   'catholic' stands for the largest Catholic sovereign. */
const CONQUERED = {
  south_kharijite_iraq:'rashidun_634',
  south_berber_resistance:'rashidun_634',
  east_estonian_rising_1223:'catholic',
  east_prussian_rising_1242:'catholic'
};

/* Cultures one start's sources add, by that start. A row naming one is inert
   in a world without it, and the named start must have it. */
const START_CULTURES = {
  oghuric_476:'476', central_steppe_476:'476', khitan_court_1204:'1204', mongol_1241:'1241'
};

/* Runs in the page on a fresh campaign. */
function sweep(input) {
  const s = FB.state, start = s.date.year, problems = [], began = Date.now(), seconds = {};
  function lap(name) { seconds[name] = (Date.now() - began) / 1000; }
  const fallbacks = input.fallbacks;
  function problem(text) { problems.push(text); }
  function has(table, id) { return !!table && Object.prototype.hasOwnProperty.call(table, id); }
  const kinds = FBDATA.revoltKinds, uprisings = FBDATA.historicalUprisings;
  const breakaways = FBDATA.breakawayProfiles, descents = FBDATA.descentPaths;
  const captivities = FBDATA.captivityProfiles;
  const forms = Object.keys(FBDATA.governmentForms).sort();
  const traditions = Object.keys(FBDATA.legalTraditions).sort();

  /* Every row against the assembled data. The two tables only the mod
     validator checks go through it together, in one pass: it walks the whole
     catalogue, and its refusal names the row. */
  Object.keys(kinds).forEach(function (id) {
    FB.revoltKindFaults(id, kinds[id], FBDATA).forEach(problem);
  });
  FB.mods.validate({ name:'Coverage sweep', historicalUprisings:uprisings,
    captivityProfiles:captivities }).forEach(problem);
  FB.breakawayProfileFaults(breakaways, FBDATA).forEach(problem);
  FB.descent.catalogFaults(FBDATA).forEach(problem);
  lap('validated');

  /* Every event a row names, and every handler those events name. */
  const named = {};
  function eventRef(id, from) { if (id !== undefined && id !== null) named[id] = from; }
  Object.keys(kinds).forEach(function (id) {
    Object.keys(kinds[id].events || {}).forEach(function (moment) {
      eventRef(kinds[id].events[moment], 'revoltKinds.' + id);
    });
  });
  Object.keys(breakaways).forEach(function (id) {
    [breakaways[id]].concat(breakaways[id].overrides || []).forEach(function (row) {
      (row.events || []).forEach(function (eventId) { eventRef(eventId, 'breakawayProfiles.' + id); });
      eventRef(row.revoltEvent, 'breakawayProfiles.' + id);
    });
  });
  Object.keys(descents).forEach(function (id) {
    const events = descents[id].events || {};
    Object.keys(events).forEach(function (moment) {
      const value = events[moment];
      (Array.isArray(value) ? value : [{ event:value }]).forEach(function (entry) {
        eventRef(entry.event, 'descentPaths.' + id);
      });
    });
  });
  Object.keys(captivities).forEach(function (id) {
    const row = captivities[id];
    Object.keys(row.events || {}).forEach(function (moment) {
      eventRef(row.events[moment], 'captivityProfiles.' + id);
    });
    (row.treatments || []).forEach(function (entry) { eventRef(entry.event, 'captivityProfiles.' + id); });
  });
  function handlers(value, from) {
    if (!value || typeof value !== 'object') return;
    Object.keys(value).forEach(function (key) {
      if ((key === 'custom' || key === 'contextValidator') && typeof value[key] === 'string') {
        if (!has(FB.fns, value[key])) problem(from + ' names missing handler ' + value[key]);
      } else handlers(value[key], from);
    });
  }
  Object.keys(named).forEach(function (eventId) {
    const event = FB.eventById(eventId);
    if (!event) problem(named[eventId] + ' names missing event ' + eventId);
    else handlers(event, named[eventId] + ' event ' + eventId);
  });

  /* Cultures and faiths rows name that this start's data does not have. */
  const absent = {};
  function ids(list, table) {
    (list || []).forEach(function (id) { if (!has(table, id)) absent[id] = true; });
  }
  Object.keys(kinds).forEach(function (id) {
    const eligibility = kinds[id].eligibility || {};
    ids(eligibility.cultures, FBDATA.cultures);
    ids(eligibility.faiths, FBDATA.religions);
  });
  Object.keys(breakaways).forEach(function (id) {
    (breakaways[id].overrides || []).forEach(function (row) {
      ids(row.cultures, FBDATA.cultures);
      ids(row.faiths, FBDATA.religions);
    });
  });
  Object.keys(descents).forEach(function (id) { ids((descents[id].match || {}).cultures, FBDATA.cultures); });
  Object.keys(captivities).forEach(function (id) { ids(captivities[id].cultures, FBDATA.cultures); });

  /* Government forms and legal traditions: a row, or a listed fallback. */
  function covered(label, all, rowFor, listed) {
    all.forEach(function (id) {
      const row = rowFor(id), fallback = listed.indexOf(id) >= 0;
      if (!row && !fallback) problem(label + ' ' + id + ' has no row and is no listed fallback');
      if (row && fallback) problem(label + ' ' + id + ' is a listed fallback but has a row');
    });
  }
  function descentMatch(field) {
    return function (id) {
      return Object.keys(descents).some(function (row) {
        return ((descents[row].match || {})[field] || []).indexOf(id) >= 0;
      });
    };
  }
  covered('breakaway profile of government form', forms,
    function (id) { return has(breakaways, id); }, fallbacks.breakawayForms);
  covered('captivity profile of legal tradition', traditions,
    function (id) { return has(captivities, id); }, fallbacks.captivityTraditions);
  covered('descent path of government form', forms, descentMatch('governments'), fallbacks.descentForms);
  covered('descent path of legal tradition', traditions, descentMatch('legalTraditions'),
    fallbacks.descentTraditions);
  if (!has(breakaways, 'default')) problem('breakawayProfiles has no default row');
  if (!has(captivities, 'default')) problem('captivityProfiles has no default row');
  FB.descent.steps().forEach(function (step) {
    if (!has(descents, 'default_' + step)) problem('descentPaths has no default row for ' + step);
    const changed = Object.keys(descents).some(function (id) {
      return descents[id].step === step && id !== 'default_' + step;
    });
    if (changed === (fallbacks.descentSteps.indexOf(step) >= 0)) {
      problem('descent step ' + step + ' does not match its listed fallback');
    }
  });

  /* This date's uprisings: every place exists in the running world, and the
     yearly pass raises a revolt of another kind than the default. The table
     holds one row at a time and its revolt is cleared afterwards. */
  const rows = Object.keys(uprisings).filter(function (id) { return has(uprisings[id].places, input.date); });
  Object.keys(uprisings).forEach(function (id) {
    Object.keys(uprisings[id].places).forEach(function (bookmark) {
      if (input.dates.indexOf(bookmark) < 0) problem('historicalUprisings.' + id + ' names missing start ' + bookmark);
    });
    if (!has(kinds, uprisings[id].kind)) problem('historicalUprisings.' + id + ' names missing kind');
  });
  function counties(place) {
    const rank = { d_:'duchy', k_:'kingdom', e_:'empire' }[place.slice(0, 2)];
    if (!rank) return [place];
    const title = FB.titleIds.resolve(rank, place);
    if (!title) return [];
    if (rank === 'duchy') return FB.duchyCounties(title);
    if (rank === 'kingdom') return FB.kingdomCounties(title);
    return FB.empireKingdoms(title).reduce(function (all, kid) { return all.concat(FB.kingdomCounties(kid)); }, []);
  }
  rows.forEach(function (id) {
    uprisings[id].places[input.date].forEach(function (place) {
      const found = counties(place).filter(function (pid) {
        return FB.world.byId[pid] && !FB.world.byId[pid].wasteland;
      });
      if (!found.length) problem('historicalUprisings.' + id + ' names missing place ' + place);
    });
  });
  function conqueror(wanted) {
    if (wanted !== 'catholic') return wanted;
    const owned = {};
    Object.keys(s.owner).forEach(function (pid) { owned[s.owner[pid]] = (owned[s.owner[pid]] || 0) + 1; });
    return Object.keys(owned).sort().filter(function (rid) {
      const realm = s.realms[rid];
      return rid !== 'player' && !!realm && realm.alive && !realm.liege && FB.realmReligionId(s, rid) === 'catholic';
    }).sort(function (a, b) { return owned[b] - owned[a]; })[0];
  }
  // The yearly roll is forced; the validator above holds each row's chance.
  const fired = [], quiet = [], chance = FB.chance;
  // Conquests change the map, so their rows run after the others.
  const order = rows.slice().sort(function (a, b) {
    return (has(input.conquered, a) ? 1 : 0) - (has(input.conquered, b) ? 1 : 0);
  });
  FB.chance = function () { return true; };
  order.forEach(function (id) {
    const row = uprisings[id];
    if (has(input.conquered, id)) {
      const ruler = conqueror(input.conquered[id]);
      row.places[input.date].forEach(function (place) {
        counties(place).forEach(function (pid) { FB.transferProvince(s, pid, ruler); });
      });
      FB.invalidateRealmCache();
    }
    FBDATA.historicalUprisings = {};
    FBDATA.historicalUprisings[id] = row;
    let revolt = null;
    for (let year = row.window.yearMin; year <= row.window.yearMax && !revolt; year++) {
      s.date.year = year;
      FB.historicalUprisingsYear(s);
      s.date.year = start;
      revolt = s.rebellions && s.rebellions.fired && s.rebellions.fired[id] || null;
    }
    const group = revolt && FB.rebellionById(s, revolt);
    if (!group) { quiet.push(id); return; }
    fired.push({ id:id, kind:FB.revoltKindOf(group) });
    delete s.rebellions.groups[group.id];
    delete s.realms[group.faction];
    s.armies = s.armies.filter(function (army) { return !army.rebellionId; });
    FB.ensureRebellions(s);
    FB.invalidateRealmCache();
  });
  FB.chance = chance;
  FBDATA.historicalUprisings = uprisings;
  if (!fired.some(function (row) { return row.kind !== FB.revoltKindDefault(); })) {
    problem('no uprising raises a non-default revolt kind');
  }
  lap('fired');

  return { year:start, bookmarks:Object.keys(FBDATA.bookmarks).sort(), problems:problems, seconds:seconds,
    absent:Object.keys(absent).sort(), forms:forms, traditions:traditions, rows:rows, fired:fired, quiet:quiet,
    subjectForms:Object.keys(Object.keys(s.realms).reduce(function (out, rid) {
      const realm = s.realms[rid];
      if (realm.alive && realm.liege) out[FB.governments.forRealm(s, rid).id] = true;
      return out;
    }, {})).sort() };
}

DATES.forEach(function (date) {
  test(date + ' has valid rows, a dated revolt and a row or listed fallback for every form and tradition',
    async function ({ page }, testInfo) {
      await beginBookmark(page, testInfo, date);
      const result = await page.evaluate(sweep,
        { date:date, dates:DATES, fallbacks:FALLBACKS, conquered:CONQUERED });
      await testInfo.attach('coverage-' + date, {
        body:JSON.stringify(result, null, 2), contentType:'application/json'
      });
      expect(result.year).toBe(Number(date));
      expect(result.bookmarks, 'the sweep covers every start').toEqual(DATES.slice().sort());
      expect(result.rows.length, 'the date lists an uprising').toBeGreaterThan(0);
      expect(result.problems).toEqual([]);
      expect(result.fired.length, 'an uprising fires').toBeGreaterThan(0);
      expect(result.quiet, 'every uprising of the date can fire').toEqual([]);
      expect(result.absent.filter(function (id) {
        return !START_CULTURES[id] || START_CULTURES[id] === date;
      }), 'ids this start should define and does not').toEqual([]);
      expect(result.subjectForms.filter(function (id) {
        return id !== 'territorial' && FALLBACKS.breakawayForms.indexOf(id) >= 0;
      }), 'no subject realm leaves under a fallback form').toEqual([]);
    });
});
