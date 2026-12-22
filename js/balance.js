/* Fallowborn: layered balance.
   FBDATA.balance is the active table every engine read uses. Campaign-wide
   layers compose into it in this order: the global table (data/map_data.js),
   the campaign's era (FBDATA.eras[id].balance), the bookmark
   (definition.balance) and then runtime mods. A government form
   (FBDATA.governmentForms[id].balance) sits between the era and the bookmark
   but tunes one realm, so it is read through FB.balanceFor at the sites where
   a realm is the subject.

   Only keys some layer names are ever rewritten. The table object keeps its
   identity, an unlayered key keeps its value, and plain reads of
   FBDATA.balance cost nothing extra. Activation composes the layers of the
   bookmark it installs; a restored save recomposes them from its stamped
   era. Nothing here is saved. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var L = FB.balanceLayers = {};
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  /* key -> { present, value }: the global value before any layer or mod
     rewrote the key. Captured on first touch and never mutated. */
  var pristine = {};
  /* { key, value, merge } in mod application order; merge folds an object
     value's entries over the layers below instead of replacing it. */
  var modPatches = [];
  var modKeys = {};
  /* key -> value the era and bookmark layers compose for the campaign. */
  var campaign = {};
  /* keys the active bookmark names; they sit above government forms. */
  var bookmarkKeys = {};
  var current = { era:null, bookmark:null };

  function remember(key) {
    if (own(pristine, key)) return;
    pristine[key] = { present:own(FBDATA.balance, key), value:FBDATA.balance[key] };
  }

  function compose(key) {
    var base = pristine[key], present = base.present, value = base.value;
    if (own(campaign, key)) { present = true; value = campaign[key]; }
    for (var i = 0; i < modPatches.length; i++) {
      var patch = modPatches[i];
      if (patch.key !== key) continue;
      value = patch.merge && plainObject(value)
        ? Object.assign({}, value, patch.value) : patch.value;
      present = true;
    }
    if (present) FBDATA.balance[key] = value;
    else delete FBDATA.balance[key];
  }

  /* The value a layer's key is checked against: the global default, or the
     current value of a key a mod added. undefined for an unknown key. */
  function reference(key) {
    if (own(pristine, key) && pristine[key].present) return { value:pristine[key].value };
    if (own(FBDATA.balance, key) && !own(pristine, key)) return { value:FBDATA.balance[key] };
    if (own(modKeys, key)) return { value:FBDATA.balance[key] };
    return null;
  }

  function kindOf(value) {
    if (Array.isArray(value)) return 'list';
    if (value === null) return 'null';
    return typeof value;
  }

  /* Structured faults for one override table: { kind:'table' } when it is
     not an object, { kind:'unknown', key } for a key the balance table does
     not hold, { kind:'number', key } for a non-finite value over a numeric
     default, and { kind:'type', key } for any other change of value type. */
  L.problems = function (table) {
    if (table === undefined || table === null) return [];
    if (!plainObject(table)) return [{ kind:'table', key:null }];
    var out = [];
    for (var key in table) if (own(table, key)) {
      var ref = reference(key), value = table[key];
      if (!ref) out.push({ kind:'unknown', key:key });
      else if (typeof ref.value === 'number') {
        if (typeof value !== 'number' || !isFinite(value)) out.push({ kind:'number', key:key });
      } else if (ref.value !== null && ref.value !== undefined &&
          kindOf(value) !== kindOf(ref.value)) {
        out.push({ kind:'type', key:key });
      }
    }
    if (FB.aiDecisions) FB.aiDecisions.selectionFaults(table,FBDATA).forEach(function (key) {
      out.push({kind:'ai_policy',key:key});
    });
    if (FB.aiDecisions) FB.aiDecisions.balanceFaults(table).forEach(function (key) {
      out.push({kind:'ai_value',key:key});
    });
    return out;
  };

  L.describe = function (problem) {
    if (problem.kind === 'ai_value')
      return FB.T('AI tuning key {key} must stay within its declared bounds.', {key:problem.key});
    if (problem.kind === 'ai_policy')
      return FB.T('Balance key {key} must name an AI policy of the matching family.', {key:problem.key});
    if (problem.kind === 'table') return FB.T('balance overrides must be an object.');
    if (problem.kind === 'unknown')
      return FB.T('balance key {key} is not in the balance table.', { key:problem.key });
    if (problem.kind === 'number')
      return FB.T('balance key {key} must be a number.', { key:problem.key });
    return FB.T('balance key {key} must keep the type of its default.', { key:problem.key });
  };

  /* Worded faults for one override table, each prefixed by its owner. */
  L.validate = function (table, owner) {
    var problems = L.problems(table), out = [];
    for (var i = 0; i < problems.length; i++) {
      out.push(FB.T('{owner}: {problem}', { owner:owner, problem:L.describe(problems[i]) }));
    }
    return out;
  };

  /* Economy as data: range faults for typed balance keys. specs maps a key
     to { min, max, integer, list, length }; a list key holds at most length
     numbers that each meet the range. A key the table lacks is skipped. Pure:
     reads only its arguments and returns worded faults. */
  L.rangeFaults = function (table, specs) {
    var out = [];
    if (!plainObject(table) || !plainObject(specs)) return out;
    for (var key in specs) if (own(specs, key) && own(table, key)) {
      var spec = specs[key], value = table[key];
      if (spec.list && (!Array.isArray(value) || value.length > spec.length)) {
        out.push(FB.T('Balance key {key} must be a list of at most {count} numbers.',
          { key:key, count:spec.length }));
        continue;
      }
      var values = spec.list ? value : [value];
      for (var i = 0; i < values.length; i++) {
        var n = values[i];
        if (typeof n === 'number' && isFinite(n) && n >= spec.min && n <= spec.max &&
            (!spec.integer || Math.floor(n) === n)) continue;
        out.push(spec.integer
          ? FB.T('Balance key {key} must be a whole number from {min} to {max}.',
            { key:key, min:spec.min, max:spec.max })
          : FB.T('Balance key {key} must be a number from {min} to {max}.',
            { key:key, min:spec.min, max:spec.max }));
        break;
      }
    }
    return out;
  };

  /* ===== Local life as data: balance key checks =====
     The local life keys (docs/MODDING.md, Local life as data) keep more
     than the type of their default: ranges, [fewest, most] pairs, the
     exact fields of a household table, settlement kind maps and career
     role pools. Era, government, bookmark and mod layers all pass through
     L.problems, so every layer is checked here. Pure: reads its table and
     the career roles only. */
  var LOCAL_LIFE_SCALARS = {
    countySupportYearlyRetention:{ whole:false, range:[0, 1] },
    localFolkHouseholds:{ whole:true, range:[0, 12] },
    localFolkFamilyHouseholds:{ whole:true, range:[0, 12] },
    localFolkSettlementSlots:{ whole:true, range:[1, 8] },
    localFolkAdultAge:{ whole:true, range:[1, 120] },
    localFolkUnfreeLabourChance:{ whole:false, range:[0, 1] },
    localFolkActivityCooldownDays:{ whole:true, range:[0, 3600] },
    settlementMarketWeightDefault:{ whole:false, range:[0, 100] }
  };
  var LOCAL_LIFE_KIND_MAPS = {
    localFolkTraderStationChance:[0, 1],
    settlementMarketWeights:[0, 100]
  };
  /* Household tables: each field is a [fewest, most] pair or one whole
     number, within its range. */
  var LOCAL_LIFE_TABLES = {
    localFolkHouseholdAges:{
      head:{ pair:[0, 120] }, spouseOffset:{ pair:[-120, 120] }, spouse:{ pair:[0, 120] },
      sibling:{ pair:[0, 120] }, childMax:{ whole:[0, 120] }, parentAtBirth:{ whole:[0, 120] }
    },
    localFolkHouseholdSizes:{ children:{ pair:[0, 12] }, siblings:{ pair:[1, 12] } }
  };
  var LOCAL_LIFE_KIND = /^[a-z][a-z0-9_]*$/;

  function wholeIn(value, range) {
    return typeof value === 'number' && Math.floor(value) === value &&
      value >= range[0] && value <= range[1];
  }
  function pairIn(value, range) {
    return Array.isArray(value) && value.length === 2 && wholeIn(value[0], range) &&
      wholeIn(value[1], range) && value[0] <= value[1];
  }
  function careerRole(role) {
    return typeof role === 'string' && own(FB.CAREER_ROLES, role) &&
      !!(FB.roleCareer && FB.roleCareer(role));
  }
  function localLifeFaults(key, value) {
    var out = [], range, field, kind;
    if (own(LOCAL_LIFE_SCALARS, key)) {
      var rule = LOCAL_LIFE_SCALARS[key];
      range = rule.range;
      if (typeof value === 'number' && isFinite(value) &&
          (rule.whole ? !wholeIn(value, range) : value < range[0] || value > range[1])) {
        out.push({ rule:rule.whole ? 'whole' : 'number', key:key, min:range[0], max:range[1] });
      }
    } else if (own(LOCAL_LIFE_KIND_MAPS, key) && plainObject(value)) {
      range = LOCAL_LIFE_KIND_MAPS[key];
      for (kind in value) if (own(value, kind) && (!LOCAL_LIFE_KIND.test(kind) ||
          typeof value[kind] !== 'number' || !(value[kind] >= range[0] && value[kind] <= range[1]))) {
        out.push({ rule:'kinds', key:key, min:range[0], max:range[1] });
        break;
      }
    } else if (own(LOCAL_LIFE_TABLES, key) && plainObject(value)) {
      var fields = LOCAL_LIFE_TABLES[key], names = Object.keys(fields);
      var exact = Object.keys(value).length === names.length &&
        names.every(function (name) { return own(value, name); });
      if (!exact) out.push({ rule:'fields', key:key, fields:names.join(', ') });
      else for (field in fields) {
        var pair = !!fields[field].pair;
        range = pair ? fields[field].pair : fields[field].whole;
        if (pair ? !pairIn(value[field], range) : !wholeIn(value[field], range)) {
          out.push({ rule:pair ? 'pair' : 'whole', key:key + '.' + field, min:range[0], max:range[1] });
        }
      }
    } else if (key === 'localFolkProfessionPools' && plainObject(value)) {
      var pools = own(value, 'village');
      for (kind in value) if (own(value, kind) && (!LOCAL_LIFE_KIND.test(kind) ||
          !Array.isArray(value[kind]) || !value[kind].length || !value[kind].every(careerRole))) pools = false;
      if (!pools) out.push({ rule:'pools', key:key });
    }
    return out;
  }

  /* Place names by ruling culture (js/place_names.js): whole numbers. */
  var PLACE_NAME_KEYS = {
    placeNameTakeoverYears:[1, 500],
    placeNameSharedYears:[1, 500],
    placeNameChecksPerDay:[1, 50]
  };
  function placeNameFaults(key, value) {
    var range = own(PLACE_NAME_KEYS, key) ? PLACE_NAME_KEYS[key] : null;
    return !range || typeof value !== 'number' || !isFinite(value) || wholeIn(value, range) ? []
      : [{ rule:'whole', key:key, min:range[0], max:range[1] }];
  }

  /* Season hardship and weather (data/climate.js): the hardship multiplier
     of daily supply use stacks with the drainMult of a weather kind and of a
     kind of day, each at most 4, so a layer cannot make a hard season free or ruinous. */
  var WEATHER_KEYS = {
    supplyWinterDrainMult:[1, 4],
    countyResourceEffectMult:[0, 1]
  };
  function weatherFaults(key, value) {
    var range = own(WEATHER_KEYS, key) ? WEATHER_KEYS[key] : null;
    return !range || typeof value !== 'number' || !isFinite(value) ||
      (value >= range[0] && value <= range[1]) ? []
      : [{ rule:'number', key:key, min:range[0], max:range[1] }];
  }

  var baseProblems = L.problems, baseDescribe = L.describe;
  L.problems = function (table) {
    var out = baseProblems(table);
    if (!plainObject(table)) return out;
    for (var key in table) if (own(table, key)) {
      out.push.apply(out, localLifeFaults(key, table[key]));
      out.push.apply(out, placeNameFaults(key, table[key]));
      out.push.apply(out, weatherFaults(key, table[key]));
    }
    return out;
  };
  L.describe = function (problem) {
    if (problem.rule === 'number') return FB.T('Balance key {key} must be a number from {min} to {max}.', problem);
    if (problem.rule === 'whole') return FB.T('Balance key {key} must be a whole number from {min} to {max}.', problem);
    if (problem.rule === 'pair')
      return FB.T('Balance key {key} must be a [fewest, most] pair of whole numbers from {min} to {max}.', problem);
    if (problem.rule === 'fields') return FB.T('Balance key {key} must have exactly the fields {fields}.', problem);
    if (problem.rule === 'kinds')
      return FB.T('Balance key {key} must map settlement kind ids to numbers from {min} to {max}.', problem);
    if (problem.rule === 'pools')
      return FB.T('Balance key {key} must map settlement kind ids, village included, to lists of career roles.', problem);
    return baseDescribe(problem);
  };
  /* ===== end local life balance key checks ===== */

  function layerInto(target, table) {
    if (!plainObject(table)) return;
    for (var key in table) if (own(table, key) && reference(key)) target[key] = table[key];
  }

  /* Compose the era and bookmark layers into the active table. Keys the
     previous campaign set and this one does not return to the global value
     with mods reapplied. */
  L.activate = function (eraId, definition) {
    var eras = FBDATA.eras || {}, next = {}, nextBookmark = {}, keys = {}, key;
    var era = typeof eraId === 'string' && own(eras, eraId) ? eras[eraId] : null;
    layerInto(next, era && era.balance);
    layerInto(next, definition && definition.balance);
    layerInto(nextBookmark, definition && definition.balance);
    for (key in campaign) if (own(campaign, key)) keys[key] = true;
    for (key in next) if (own(next, key)) keys[key] = true;
    campaign = next;
    bookmarkKeys = nextBookmark;
    current = { era:era ? eraId : null,
      bookmark:definition && definition.id !== undefined ? String(definition.id) : null };
    if (FB.aiDecisions) FB.aiDecisions.invalidate();
    for (key in keys) if (own(keys, key)) { remember(key); compose(key); }
  };

  /* Recompose for a campaign: its stamped era and its own bookmark, so a
     restored save gets the same active table it was played with. */
  L.applyCampaign = function (state) {
    var start = state && state.start;
    var definition = start && start.id !== undefined ? FB.campaignBookmark(state) : null;
    L.activate(FB.campaignEra ? FB.campaignEra(state) : null, definition || FB.activeBookmark);
  };

  /* A runtime mod's balance value: the last layer, applied in mod order. */
  L.applyMod = function (key, value, merge) {
    remember(key);
    modPatches.push({ key:key, value:value, merge:!!merge });
    modKeys[key] = true;
    compose(key);
  };

  /* The era and bookmark the active table was composed from, and the keys
     each layer names. For diagnostics and tests. */
  L.active = function () {
    return { era:current.era, bookmark:current.bookmark,
      campaignKeys:Object.keys(campaign).sort(),
      bookmarkKeys:Object.keys(bookmarkKeys).sort(),
      modKeys:Object.keys(modKeys).sort() };
  };

  /* One balance value for one realm: the active table with the realm's
     government-form override applied beneath the bookmark and mod layers.
     Costs one table read unless some form overrides the key. */
  FB.balanceFor = function (state, realmId, key) {
    var value = FBDATA.balance[key];
    if (own(bookmarkKeys, key) || own(modKeys, key)) return value;
    var forms = FBDATA.governmentForms || {}, overridden = false;
    for (var formId in forms) {
      if (own(forms, formId) && forms[formId] && own(forms[formId].balance, key)) {
        overridden = true;
        break;
      }
    }
    if (!overridden || realmId === undefined || realmId === null) return value;
    var government = FB.political && FB.political.government &&
      FB.political.government(state, { kind:'realm', id:realmId });
    var form = government && own(forms, government.formId) ? forms[government.formId] : null;
    return form && own(form.balance, key) ? form.balance[key] : value;
  };
})();
