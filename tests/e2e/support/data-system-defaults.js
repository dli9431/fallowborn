'use strict';
/* Default rows of the data-systems tables for specs that pin seeded 867 and
   1066 values.

   Revolts and descent, court life, local life and the economy became data
   tables whose protected default rows reproduce the game as it was before
   those tables existed. The seeded 867 and 1066 state, market and season
   values those specs record hold with only the default rows; content rows
   that reach the openings may change them and are covered by their own
   content specs. keepDataSystemDefaults runs after content is prepared and
   before a seeded campaign starts, and leaves each table below with its
   default rows and the e2e_ and probe_ rows a spec adds itself.

   Each entry names one table (a path under FBDATA) in one of three forms:
   - keep: the declared default row ids of a table the system owns. Every
     other row is removed and the table is replaced, as a JSON mod's merge
     replaces it, so compiled indexes keyed on the table refresh.
   - sources: a shared table that regional or content files join. Rows whose
     id one of these declared source tables holds are removed in place; the
     rows the table had before (its default rows) stay.
   - role: a shared table whose rows of that role are content (no default
     row has the role); they are removed in place.
   - keepAll: a table the engine already holds to its default rows in 867
     and 1066 by its own data; nothing is removed.
   after names engine refresh hooks (paths under FB) called once every
   table is done; a missing hook is skipped. files lists the data files the
   entry reads, for a spec's runtime dependencies.

   A later table joins by adding one entry here with its declared default
   ids (docs/MODDING.md names them) or its regional source tables, its
   refresh hook and its files; every spec that uses the helper then covers
   it. Remove nothing from an entry while the table still exists. */
const { prepareGameContent } = require('./game/navigation');

const DESCENT_DEFAULTS = ['default_lapse', 'default_submission', 'default_attainder',
  'default_distraint', 'default_devastation', 'default_land_loss'];
const REGIONS = ['west', 'east', 'south'];
function regional(prefix, suffix) {
  return REGIONS.map(function (region) { return prefix + '_' + region + (suffix ? '.' + suffix : ''); });
}
function regionalFiles(prefix) {
  return REGIONS.map(function (region) { return 'data/' + prefix + '_' + region + '.js'; });
}

const DATA_SYSTEM_TABLES = [
  /* Revolts and descent. */
  { root:'revoltKinds', keep:['commons_tax'], after:['revoltKindsChanged'],
    files:['data/revolt_kinds.js'] },
  { root:'historicalUprisings', keep:[], files:['data/uprisings.js'] },
  { root:'breakawayProfiles', keep:['default'], after:['breakawayProfilesReset'],
    files:['data/breakaway_profiles.js'] },
  { root:'descentPaths', keep:DESCENT_DEFAULTS, after:['descent.invalidate'],
    files:['data/descent_paths.js'] },
  { root:'captivityProfiles', keep:['default'], after:['invalidateCaptivityProfiles'],
    files:['data/captivity_profiles.js'] },

  /* Court life: plots, gatherings and tournament programmes, ambitions. */
  { root:'plots', sources:regional('plots'), files:regionalFiles('plots') },
  { root:'tournaments.programmes', sources:regional('gatherings', 'programmes'),
    files:regionalFiles('gatherings') },
  { root:'tournaments.tracks', sources:regional('gatherings', 'tracks'), files:[] },
  { root:'tournamentRules.programmes', sources:regional('gatherings', 'programmeRules'), files:[] },
  { root:'tournamentRules.tracks', sources:regional('gatherings', 'trackRules'), files:[] },
  { root:'tournamentRules.hostingProfiles', sources:regional('gatherings', 'hostingProfiles'),
    files:[] },
  { root:'gatheringFactions', keep:[], files:['data/circus_factions.js'] },
  { root:'historicalAmbitions', keep:['normandy', 'norway', 'england', 'sicily'],
    files:['data/ambitions.js'].concat(regionalFiles('ambitions')) },

  /* Local life: conditional modifiers, local folk, settlement kinds. */
  { root:'modifiers', sources:['modifiers_conditional'], after:['invalidateModifierCatalogue'],
    files:['data/modifiers_conditional.js'] },
  { root:'localFolkProfiles', keep:['default'],
    files:['data/local_folk.js'].concat(regionalFiles('local_folk')) },
  { root:'localFolkVenues', keep:['commons', 'work', 'worship', 'hospitality'], files:[] },
  /* Settlement kinds stay whole: the authored sites of the other worlds name
     the period kinds, so removing them fails bookmark validation, and
     FBDATA.settlementKindWorlds already holds 867 and 1066 to the default
     village, town and city rows in every revision. Only the file is an
     input. */
  { root:'settlementKinds', keepAll:true, files:['data/settlement_kinds.js'] },

  /* Economy: council and Estates, taxes and levies, markets, supply. */
  { root:'institutionRules', keep:['customary_council', 'customary_estates'],
    after:['institutionVocabularyChanged', 'institutionEffectsChanged'],
    files:['data/institution_rules.js'].concat(regionalFiles('councils')) },
  { root:'periodCouncils', keep:[], files:[] },
  { root:'periodAssemblies', keep:[], files:[] },
  { root:'institutionAvailability', keep:[], files:['data/systems.js'] },
  { root:'taxSources', keep:['customary_revenue'],
    files:['data/tax_sources.js'].concat(regionalFiles('taxes')) },
  { root:'extraordinaryLevies', keep:[], files:[] },
  { root:'marketTerrainOutput', keep:[], files:['data/market_profiles.js'] },
  { root:'marketDemandProfiles', keep:['customary_demand'], files:[] },
  { root:'marketShocks', keep:[], files:[] },
  { root:'marketEndowmentWorlds', keep:[], files:[] },
  { root:'supplyTraditions', keep:['customary_supply'], after:['invalidateSupplyTraditions'],
    files:['data/supply_traditions.js'] },
  { root:'supplyDepots', keep:[], files:[] },
  { root:'unitClasses', role:'supply_train', after:['invalidateSupplyTraditions'], files:[] }
];

/* Content files that also write into tables outside the list above, pointing
   at a covered row. Once those rows are gone the reference goes too, so the
   catalogue still validates:
   - offenseKinds: removed plot ids leave the offence kinds of each legal
     tradition's justification sentences (data/plots_south.js adds them);
   - levyDeeds: levy deeds and their deed routines whose extraordinary levy
     was removed leave the deed catalogue (data/taxes_*.js add them).
   keepDataSystemDefaults validates the reduced catalogue and names any new
   fault, which a further cascade kind here then clears. */
const CASCADES = [
  { kind:'offenseKinds', root:'plots', in:'legalTraditions' },
  { kind:'levyDeeds' }
];

/* The data files of every covered table, for dependsOnRuntime. */
const DATA_SYSTEM_FILES = DATA_SYSTEM_TABLES.reduce(function (all, row) {
  return all.concat(row.files.filter(function (file) { return all.indexOf(file) < 0; }));
}, []);

/* Runs in the page. With input.apply false it only lists the content rows a
   table still holds, as 'root.id'. */
function defaultRowsInPage(input) {
  function own(value, key) { return Object.prototype.hasOwnProperty.call(value, key); }
  function table(base, path) {
    let value = base;
    for (const key of path.split('.')) {
      if (!value || typeof value !== 'object' || !own(value, key)) return null;
      value = value[key];
    }
    return value && typeof value === 'object' ? value : null;
  }
  function holds(source, id) {
    return Array.isArray(source)
      ? source.some(function (row) { return !!row && row.id === id; }) : own(source, id);
  }
  function content(row, id, entry) {
    if (typeof id === 'string' && /^(e2e|probe)_/.test(id)) return false;
    if (input.keepIds.indexOf(id) >= 0) return false;
    if (row.keep) return row.keep.indexOf(id) < 0;
    if (row.role) return !!entry && entry.role === row.role;
    return row.sources.some(function (path) {
      if (input.keepSources.indexOf(path.split('.')[0]) >= 0) return false;
      const source = table(FBDATA, path);
      return !!source && holds(source, id);
    });
  }
  const removed = {}, removedIds = {}, remaining = [], hooks = [];
  input.tables.forEach(function (row) {
    const rows = table(FBDATA, row.root);
    if (!rows) return;
    const list = Array.isArray(rows);
    const ids = list ? rows.map(function (entry) { return entry && entry.id; }) : Object.keys(rows);
    const drop = ids.filter(function (id, i) { return content(row, id, list ? rows[i] : rows[id]); });
    if (!input.apply) {
      drop.forEach(function (id) { remaining.push(row.root + '.' + id); });
      return;
    }
    removed[row.root] = drop.length;
    removedIds[row.root] = drop;
    if (!drop.length) return;
    if (row.keep) {
      /* Replace the table whole, as a mod merge does. */
      let next;
      if (list) next = rows.filter(function (entry) { return drop.indexOf(entry && entry.id) < 0; });
      else {
        next = {};
        ids.forEach(function (id) { if (drop.indexOf(id) < 0) next[id] = rows[id]; });
      }
      const path = row.root.split('.'), last = path.pop();
      const parent = path.length ? table(FBDATA, path.join('.')) : FBDATA;
      parent[last] = next;
    } else {
      drop.forEach(function (id) { delete rows[id]; });
    }
    (row.after || []).forEach(function (hook) { if (hooks.indexOf(hook) < 0) hooks.push(hook); });
  });
  if (!input.apply) return remaining;
  /* Records outside the covered tables that content files point at a
     removed row; see CASCADES. */
  input.cascades.forEach(function (cascade) {
    if (cascade.kind === 'offenseKinds') {
      const gone = removedIds[cascade.root] || [];
      if (!gone.length) return;
      const traditions = table(FBDATA, cascade.in) || {};
      Object.keys(traditions).forEach(function (id) {
        const sentences = table(traditions, id + '.justification.sentences') || {};
        Object.keys(sentences).forEach(function (sentence) {
          const kinds = sentences[sentence] && sentences[sentence].offenseKinds;
          if (!Array.isArray(kinds)) return;
          /* In place: bookmark copies may share the list. */
          for (let i = kinds.length - 1; i >= 0; i--) {
            if (gone.indexOf(kinds[i]) >= 0) kinds.splice(i, 1);
          }
        });
      });
    } else if (cascade.kind === 'levyDeeds') {
      const routines = FBDATA.deedRoutines || {}, levies = FBDATA.extraordinaryLevies || {};
      const ids = Object.keys(routines).filter(function (id) {
        const routine = routines[id];
        return !/^(e2e|probe)_/.test(id) && !!routine && routine.operation === 'extraordinary_levy' &&
          !own(levies, routine.extraordinaryLevy);
      });
      removed.deedRoutines = ids.length;
      if (!ids.length) return;
      ids.forEach(function (id) { delete routines[id]; });
      const deeds = (FBDATA.deeds || []).filter(function (row) { return ids.indexOf(row && row.id) < 0; });
      if (FB.installActionData) FB.installActionData(FBDATA.focuses, deeds, FBDATA.deedSections);
      else FBDATA.deeds = deeds;
    }
  });
  hooks.forEach(function (hook) {
    const path = hook.split('.'), name = path.pop();
    let owner = FB;
    path.forEach(function (key) { owner = owner && owner[key]; });
    if (owner && typeof owner[name] === 'function') owner[name]();
  });
  /* The reduced catalogue must still validate, or the bookmark would refuse
     to start; an empty mod runs the catalogue checks without changing it. */
  const faults = FB.mods && FB.mods.validate ? FB.mods.validate({ name:'Data-system default rows' }) : [];
  return { removed:removed, faults:faults };
}

function pageInput(options, apply) {
  options = options || {};
  return {
    tables:DATA_SYSTEM_TABLES.filter(function (row) { return !row.keepAll; }).map(function (row) {
      return { root:row.root, keep:row.keep || null, sources:row.sources || null,
        role:row.role || null, after:row.after || [] };
    }),
    cascades:CASCADES,
    keepIds:options.keepIds || [],
    keepSources:options.keepSources || [],
    apply:apply
  };
}

/* Prepares content, then removes every content row of the covered tables.
   options.keepIds keeps further row ids a spec's own JSON mod adds;
   options.keepSources keeps the rows of named source tables (for example
   'gatherings_south') for a spec that proves those rows additive. Returns
   the number of rows removed from each table. */
async function keepDataSystemDefaults(page, options) {
  await prepareGameContent(page);
  const result = await page.evaluate(defaultRowsInPage, pageInput(options, true));
  if (result.faults.length) {
    throw new Error('The data-systems default rows leave an invalid catalogue (add a cascade to ' +
      'tests/e2e/support/data-system-defaults.js): ' + result.faults.join(' '));
  }
  return result.removed;
}

/* The content rows the covered tables hold now, as 'root.id'; empty after
   keepDataSystemDefaults with the same options, also once a campaign has
   started. Changes nothing. */
async function dataSystemContentRows(page, options) {
  return page.evaluate(defaultRowsInPage, pageInput(options, false));
}

module.exports = {
  DATA_SYSTEM_FILES:DATA_SYSTEM_FILES,
  DATA_SYSTEM_TABLES:DATA_SYSTEM_TABLES,
  dataSystemContentRows:dataSystemContentRows,
  keepDataSystemDefaults:keepDataSystemDefaults
};
