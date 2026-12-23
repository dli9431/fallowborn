/* Fallowborn — characters, dynasties, traits, titles */
window.FB = window.FB || {};

(function () {
  'use strict';

  const SKILLS = ['dip', 'mar', 'ste', 'int', 'lea'];
  const CHARACTER_RESIDENCE_CACHE =
    typeof WeakMap === 'function' ? new WeakMap() : null;
  FB.SKILLS = SKILLS;
  /* Couple contracts are additive format-3 data. Absence on an existing union
     deliberately means legacy inheritance, never an invitation to repair it. */
  FB.permitsMatrilinealMarriage = function (state, cultureId) {
    const culture = FB.cultureOf(cultureId, state);
    return !!(culture && culture.doctrines && culture.doctrines.matrilinealMarriage);
  };

  FB.marriageLineageContract = function (a, b) {
    if (!a || !b) return null;
    const linked = a.spouseId === b.id || b.spouseId === a.id ||
      (a.betrothedId === b.id && b.betrothedId === a.id);
    return linked && a.marriageLineages && a.marriageLineages[b.id] || null;
  };

  FB.marriageLineageStatus = function (state, a, b, lineage) {
    const contract = FB.marriageLineageContract(a, b);
    const maternalAllowed = !!(a && b &&
      FB.permitsMatrilinealMarriage(state, a.culture) &&
      FB.permitsMatrilinealMarriage(state, b.culture));
    const selected = contract ? contract.lineage : (lineage || 'paternal');
    const ok = !!(a && b && a.sex !== b.sex &&
      (selected === 'paternal' || selected === 'maternal') &&
      (contract || selected !== 'maternal' || maternalAllowed));
    return { ok:ok, lineage:selected, maternalAllowed:maternalAllowed,
      frozen:!!contract, reason:ok ? '' :
        FB.T('Both partners must follow cultures permitting maternal marriage.') };
  };

  FB.sealMarriageLineage = function (state, a, b, lineage) {
    const status = FB.marriageLineageStatus(state, a, b, lineage);
    if (!status.ok) return false;
    if (status.frozen) return true;
    const record = { lineage:status.lineage, turn:state.turn || 0 };
    a.marriageLineages = a.marriageLineages || {};
    b.marriageLineages = b.marriageLineages || {};
    a.marriageLineages[b.id] = record;
    b.marriageLineages[a.id] = { lineage:record.lineage, turn:record.turn };
    return true;
  };

  FB.preferredMarriageLineage = function (state, a, b) {
    return FB.marriageLineageStatus(state, a, b, 'maternal').maternalAllowed
      ? 'maternal' : 'paternal';
  };

  FB.childDynastySource = function (state, a, b, playableLine, lineage) {
    const father = a && a.sex === 'm' ? a : b;
    const mother = a && a.sex === 'f' ? a : b;
    const contract = FB.marriageLineageContract(a, b);
    const linked = a && b && (a.spouseId === b.id || b.spouseId === a.id ||
      a.betrothedId === b.id || b.betrothedId === a.id);
    const proposal = state && state.player && state.player.courtshipTerms;
    const terms = contract ? contract.lineage : (lineage ||
      (state && state.player && a && b && a.id === state.player.charId &&
        proposal && proposal.suitorId === b.id ? proposal.lineage : null));
    if (terms === 'maternal') return mother;
    if (terms === 'paternal' || !linked) return father;
    return playableLine ? a : father;
  };
  FB.SKILL_NAMES = { dip: 'Diplomacy', mar: 'Martial', ste: 'Stewardship', int: 'Intrigue', lea: 'Learning' };
  FB.SKILL_ICONS = { dip: '🤝', mar: '⚔', ste: '⚖', int: '🕸', lea: '📖' };
  FB.skillName = function (id) {
    return FB.T(FB.SKILL_NAMES[id] || id);
  };

  /* Authored and campaign-founded cultures share a small inheritance graph.
     Generated records store only their parent and changed fields; names,
     appearance pools, and unaltered doctrines continue to follow the parent. */
  let staticCultureCompiled = null;
  let liveCultureState = null;
  let liveCultureTable = null;
  let liveCultureRevision = -1;
  let liveCultureCompiled = null;

  function cultureRawTable(state) {
    const table = {};
    const base = FBDATA.cultures || {};
    for (const id in base) if (own(base, id)) table[id] = base[id];
    const generated = state && plainObject(state.cultures) ? state.cultures : null;
    if (generated) for (const id in generated) if (own(generated, id)) {
      table[id] = generated[id];
    }
    return table;
  }

  FB.cultureNameErasFault = function (def) {
    if (def.nameEras === undefined) return null;
    if (!plainObject(def.nameEras)) return 'nameEras must be an object.';
    for (const era in def.nameEras) {
      if (!own(FBDATA.eras, era) || !plainObject(def.nameEras[era])) return 'nameEras must name known eras.';
      const names = def.nameEras[era];
      for (const key in names) {
        if (key !== 'male' && key !== 'female' && key !== 'family') return 'nameEras accepts only male, female and family lists.';
        if (!Array.isArray(names[key]) || !names[key].length || names[key].some(function (name) {
          return typeof name !== 'string' || !name.trim();
        })) return 'nameEras lists must contain nonempty names.';
      }
    }
    return null;
  };

  /* nameFaiths: faith id -> male, female and optional family lists that
     people of that faith draw instead of the culture's own. */
  FB.cultureNameFaithsFault = function (def) {
    if (def.nameFaiths === undefined) return null;
    if (!plainObject(def.nameFaiths)) return 'nameFaiths must be an object.';
    for (const faith in def.nameFaiths) {
      if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(faith) || !plainObject(def.nameFaiths[faith])) {
        return 'nameFaiths must name faith ids.';
      }
      const names = def.nameFaiths[faith];
      for (const key in names) {
        if (key !== 'male' && key !== 'female' && key !== 'family') return 'nameFaiths accepts only male, female and family lists.';
        if (!Array.isArray(names[key]) || !names[key].length || names[key].some(function (name) {
          return typeof name !== 'string' || !name.trim();
        })) return 'nameFaiths lists must contain nonempty names.';
      }
    }
    return null;
  };

  function cultureDefaults(id) {
    const table = FBDATA.cultureDoctrineDefaults || {};
    const out = cloneFaithValue(table.default || {});
    if (plainObject(table[id])) mergeFaithValues(out, table[id], {}, '', '');
    if (out.learning === undefined) {
      const traditions = FBDATA.techTraditions || {};
      for (const traditionId in traditions) {
        if (!own(traditions, traditionId)) continue;
        const definition = traditions[traditionId];
        const cultures = definition && Array.isArray(definition.cultures)
          ? definition.cultures : [];
        if (cultures.indexOf(id) >= 0) {
          out.learning = traditionId;
          break;
        }
      }
      if (out.learning === undefined) out.learning = FBDATA.authoringDefaults.learning;
    }
    return out;
  }

  function doctrineCatalogErrors() {
    const errors = [];
    const catalogs = FBDATA.doctrineCatalogs;
    if (!plainObject(catalogs)) {
      return ['Doctrine data: FBDATA.doctrineCatalogs must be an object.'];
    }
    function validateCost(where, cost) {
      if (!plainObject(cost)) {
        errors.push(where + ' cost must be an object.');
        return;
      }
      for (const resource in cost) if (own(cost, resource)) {
        if ((resource !== 'piety' && resource !== 'prestige') ||
            typeof cost[resource] !== 'number' ||
            !isFinite(cost[resource]) || cost[resource] < 0) {
          errors.push(where + ' has an invalid ' + resource + ' cost.');
        }
      }
    }
    for (let ki = 0; ki < 2; ki++) {
      const kind = ki ? 'culture' : 'faith';
      const catalog = catalogs[kind];
      if (!plainObject(catalog)) {
        errors.push('Doctrine data: ' + kind + ' catalog must be an object.');
        continue;
      }
      for (const id in catalog) if (own(catalog, id)) {
        const definition = catalog[id];
        const where = 'Doctrine ' + kind + '.' + id;
        if (!plainObject(definition)) {
          errors.push(where + ' must be an object.');
          continue;
        }
        if (typeof definition.name !== 'string' || !definition.name) {
          errors.push(where + ' requires a name.');
        }
        if (typeof definition.path !== 'string' || !definition.path) {
          errors.push(where + ' requires a path.');
        }
        if (definition.order !== undefined &&
            (typeof definition.order !== 'number' ||
             !isFinite(definition.order))) {
          errors.push(where + ' order must be finite.');
        }
        if (definition.shownAboveDoctrine !== undefined &&
            typeof definition.shownAboveDoctrine !== 'boolean') {
          errors.push(where + ' shownAboveDoctrine must be boolean.');
        }
        if (definition.cost !== undefined) {
          validateCost(where, definition.cost);
        }
        if (own(definition, 'defaultValue') && !jsonSafeFaithValue(definition.defaultValue)) {
          errors.push(where + ' defaultValue must be JSON-safe.');
        }
        if (definition.optionsFrom !== undefined) {
          if (definition.optionsFrom !== 'cultureTraditions' &&
              definition.optionsFrom !== 'techTraditions') {
            errors.push(where + ' has an unknown optionsFrom source.');
          }
          if (definition.cost === undefined) {
            errors.push(where + ' requires a cost for generated options.');
          }
          continue;
        }
        if (!plainObject(definition.options) ||
            !Object.keys(definition.options).length) {
          errors.push(where + ' requires options.');
          continue;
        }
        for (const optionId in definition.options) {
          if (!own(definition.options, optionId)) continue;
          const option = definition.options[optionId];
          const optionWhere = where + '.' + optionId;
          if (!plainObject(option)) {
            errors.push(optionWhere + ' must be an object.');
            continue;
          }
          if (typeof option.name !== 'string' || !option.name) {
            errors.push(optionWhere + ' requires a name.');
          }
          if (!own(option, 'value') || !jsonSafeFaithValue(option.value)) {
            errors.push(optionWhere + ' requires a JSON-safe value.');
          }
          validateCost(optionWhere,
            option.cost !== undefined ? option.cost : definition.cost);
        }
      }
    }
    return errors;
  }

  function compileCultureTable(state) {
    const raw = cultureRawTable(state);
    const resolved = {}, errors = [], visiting = {};
    const traditions = FBDATA.cultureTraditions || {};
    const slug = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
    function fault(id, text) { errors.push('Culture ' + id + ': ' + text); }
    const doctrineErrors = doctrineCatalogErrors();
    for (let dei = 0; dei < doctrineErrors.length; dei++) {
      errors.push(doctrineErrors[dei]);
    }
    if (!plainObject(FBDATA.cultureTraditions)) {
      errors.push('Culture data: FBDATA.cultureTraditions must be an object keyed by tradition id.');
    } else {
      if (!own(traditions, 'other')) {
        errors.push('Culture data: missing other tradition.');
      }
      for (const traditionId in traditions) if (own(traditions, traditionId)) {
        const tradition = traditions[traditionId];
        if (!slug.test(traditionId)) {
          errors.push('Culture data: invalid tradition id ' + traditionId + '.');
        }
        if (!plainObject(tradition)) {
          errors.push('Culture data: tradition ' + traditionId +
            ' must be an object.');
          continue;
        }
        if (typeof tradition.name !== 'string' || !tradition.name) {
          errors.push('Culture data: tradition ' + traditionId +
            ' requires a name.');
        }
        if (tradition.icon !== undefined && typeof tradition.icon !== 'string') {
          errors.push('Culture data: tradition ' + traditionId +
            ' icon must be a string.');
        }
        if (tradition.order !== undefined &&
            (typeof tradition.order !== 'number' || !isFinite(tradition.order))) {
          errors.push('Culture data: tradition ' + traditionId +
            ' order must be finite.');
        }
      }
    }
    if (!plainObject(FBDATA.cultures)) {
      errors.push('Culture data: FBDATA.cultures must be an object keyed by culture id.');
    }
    function resolve(id) {
      if (resolved[id]) return resolved[id];
      const def = raw[id];
      if (!plainObject(def)) { fault(id, 'definition must be an object.'); return null; }
      if (!jsonSafeFaithValue(def)) {
        fault(id, 'definition must contain only finite JSON-safe values.');
        return null;
      }
      if (visiting[id]) { fault(id, 'inheritance cycle.'); return null; }
      visiting[id] = true;
      const parentId = def.parent ? String(def.parent) : null;
      const parent = parentId && raw[parentId] ? resolve(parentId) : null;
      if (parentId && !parent) fault(id, 'unknown parent ' + parentId + '.');
      const effective = parent ? cloneFaithValue(parent) : {};
      delete effective.id;
      delete effective.parent;
      delete effective.relationToParent;
      delete effective.createdTurn;
      delete effective.founderId;
      delete effective.originProvinceId;
      delete effective.active;
      delete effective.doctrineBranch;
      const sources = parent ? cloneFaithValue(parent._cultureSources) : {};
      if (!parent) {
        effective.doctrines = cultureDefaults(id);
        for (const key in effective.doctrines) if (own(effective.doctrines, key)) {
          sources['doctrines.' + key] = id;
        }
      }
      for (const key in def) {
        if (!own(def, key) || key === 'id' || key === 'parent' ||
            key === 'relationToParent' || key === 'createdTurn' ||
            key === 'founderId' || key === 'originProvinceId' || key === 'name') continue;
        let value = def[key];
        // Lists become a map first, so a child can overrule one of its parent's systems.
        if (key === 'systems' && FB.systems) {
          errors.push.apply(errors, FB.systems.validateLayer(value, 'Culture ' + id));
          value = FB.systems.layerMap(value);
        }
        if (plainObject(value)) {
          if (!plainObject(effective[key])) effective[key] = {};
          mergeFaithValues(effective[key], value, sources, id, key);
        } else {
          effective[key] = cloneFaithValue(value);
          sources[key] = id;
        }
      }
      effective.id = id;
      if (effective.architecture !== null && effective.architecture !== undefined &&
          (typeof effective.architecture !== 'string' ||
            !own(FBDATA.architectureStyles || {}, effective.architecture))) {
        fault(id, 'unknown architecture style ' + effective.architecture + '.');
      }
      effective.name = typeof def.name === 'string' && def.name
        ? def.name : parent && parent.name || id;
      if (!effective.tradition) effective.tradition = 'other';
      if (!effective.dyn) effective.dyn = 'of_place';
      effective.parent = parentId;
      effective.relationToParent = def.relationToParent ||
        (parentId ? 'same_group' : null);
      effective.createdTurn = def.createdTurn;
      effective.founderId = def.founderId;
      effective.originProvinceId = def.originProvinceId;
      const lineage = [id];
      if (parent && parent._cultureLineage) {
        for (let i = 0; i < parent._cultureLineage.length; i++) {
          lineage.push(parent._cultureLineage[i]);
        }
      }
      Object.defineProperty(effective, '_cultureLineage', {
        value:lineage, enumerable:false
      });
      Object.defineProperty(effective, '_cultureSources', {
        value:sources, enumerable:false
      });
      Object.defineProperty(effective, '_cultureRaw', {
        value:def, enumerable:false
      });
      resolved[id] = effective;
      visiting[id] = false;
      return effective;
    }
    for (const id in raw) if (own(raw, id)) resolve(id);
    for (const id in resolved) if (own(resolved, id)) {
      const culture = resolved[id];
      if (!slug.test(id)) fault(id, 'id must use lowercase letters, numbers, and underscores.');
      if (!culture.name) fault(id, 'requires a name.');
      const nameFault = FB.cultureNameErasFault(culture) || FB.cultureNameFaithsFault(culture);
      if (nameFault) fault(id, nameFault);
      if (!own(traditions, culture.tradition)) {
        errors.push('Culture data: culture ' + id +
          ' has invalid tradition ' + culture.tradition + '.');
      }
      const rawCulture = raw[id];
      if (rawCulture.relationToParent !== undefined && !culture.parent) {
        fault(id, 'relationToParent requires a parent.');
      } else if (rawCulture.relationToParent !== undefined &&
          rawCulture.relationToParent !== 'same_group' &&
          rawCulture.relationToParent !== 'foreign') {
        fault(id, 'relationToParent must be same_group or foreign.');
      }
    }
    return { raw:raw, resolved:resolved, errors:errors,
      systemIds:Object.keys(resolved).filter(function (id) {
        return plainObject(resolved[id].systems) && Object.keys(resolved[id].systems).length > 0;
      }) };
  }

  function stateCultureRevision(state) {
    return state && isFinite(state._cultureRevision) ? state._cultureRevision : 0;
  }

  function compiledCultures(state) {
    state = state === undefined ? FB.state : state;
    const table = state && state.cultures;
    const revision = stateCultureRevision(state);
    if (liveCultureState === state && liveCultureTable === table &&
        liveCultureRevision === revision && liveCultureCompiled) return liveCultureCompiled;
    if (plainObject(table)) {
      liveCultureState = state;
      liveCultureTable = table;
      liveCultureRevision = revision;
      if (Object.keys(table).length) liveCultureCompiled = compileCultureTable(state);
      else {
        if (!staticCultureCompiled) staticCultureCompiled = compileCultureTable(null);
        liveCultureCompiled = staticCultureCompiled;
      }
      return liveCultureCompiled;
    }
    if (!staticCultureCompiled) staticCultureCompiled = compileCultureTable(null);
    return staticCultureCompiled;
  }

  function touchCultureState(state) {
    if (!state) return;
    const next = stateCultureRevision(state) + 1;
    try {
      Object.defineProperty(state, '_cultureRevision', {
        value:next, writable:true, configurable:true, enumerable:false
      });
    } catch (e) { state._cultureRevision = next; }
    if (liveCultureState === state) liveCultureCompiled = null;
  }

  FB.invalidateCultureData = function () {
    staticCultureCompiled = null;
    liveCultureCompiled = null;
  };

  FB.ensureCultureState = function (state) {
    if (!state) return {};
    let changed = false;
    if (!plainObject(state.cultures)) { state.cultures = {}; changed = true; }
    if (!isFinite(state.cultureNextId) || state.cultureNextId < 1) {
      state.cultureNextId = 1;
      changed = true;
    } else state.cultureNextId = Math.floor(state.cultureNextId);
    if (changed) touchCultureState(state);
    return state.cultures;
  };

  FB.configureCultures = function (state) {
    if (state) touchCultureState(state);
    else FB.invalidateCultureData();
    return compiledCultures(state).errors.slice();
  };

  FB.cultureIds = function (state, assignableOnly) {
    const resolved = compiledCultures(state).resolved;
    return Object.keys(resolved).filter(function (id) {
      return !assignableOnly || resolved[id].active !== false;
    });
  };

  /* Cultures that switch an optional system themselves or through a parent.
     Read only: the list belongs to the compiled table. */
  FB.culturesWithSystems = function (state) { return compiledCultures(state).systemIds; };

  FB.cultureExists = function (id, state) {
    return !!compiledCultures(state).resolved[id];
  };

  FB.cultureAssignable = function (id, state) {
    const culture = compiledCultures(state).resolved[id];
    return !!(culture && culture.active !== false);
  };

  FB.cultureOf = function (id, state) {
    const table = compiledCultures(state).resolved;
    return table[id] || table.frankish || table[Object.keys(table)[0]] || null;
  };

  FB.cultureLineage = function (id, state) {
    const culture = compiledCultures(state).resolved[id];
    return culture && culture._cultureLineage ? culture._cultureLineage.slice() : [];
  };

  FB.cultureIsA = function (id, ancestorId, state) {
    return FB.cultureLineage(id, state).indexOf(ancestorId) >= 0;
  };

  FB.cultureValue = function (state, id, path) {
    const culture = compiledCultures(state).resolved[id];
    if (!culture) return { value:undefined, sourceId:null };
    let value = culture;
    const parts = String(path || '').split('.');
    for (let i = 0; i < parts.length; i++) {
      if (value === undefined || value === null) break;
      value = value[parts[i]];
    }
    let sourceId = id;
    let probe = String(path || '');
    while (probe) {
      if (culture._cultureSources[probe]) {
        sourceId = culture._cultureSources[probe];
        break;
      }
      const dot = probe.lastIndexOf('.');
      probe = dot >= 0 ? probe.slice(0, dot) : '';
    }
    return { value:value, sourceId:sourceId };
  };

  FB.cultureGroup = function (cid, state) {
    const culture = FB.cultureOf(cid, state);
    const id = culture && culture.tradition;
    return id && FBDATA.cultureTraditions && own(FBDATA.cultureTraditions, id)
      ? id : 'other';
  };

  FB.cultureTraditionOf = function (cid, state) {
    const id = FB.cultureGroup(cid, state);
    return FBDATA.cultureTraditions && FBDATA.cultureTraditions[id] ||
      FBDATA.cultureTraditions && FBDATA.cultureTraditions.other || null;
  };

  FB.validateCultureData = function (state) {
    return compileCultureTable(state || null).errors.slice();
  };

  FB.cultureRelation = function (state, observerId, targetId) {
    if (observerId === targetId && FB.cultureExists(observerId, state)) {
      return 'same';
    }
    if (!FB.cultureExists(observerId, state) ||
        !FB.cultureExists(targetId, state)) return 'foreign';
    const observerLine = FB.cultureLineage(observerId, state);
    const targetLine = FB.cultureLineage(targetId, state);
    let observerCommon = -1, targetCommon = -1;
    for (let oi = 0; oi < observerLine.length && observerCommon < 0; oi++) {
      const ti = targetLine.indexOf(observerLine[oi]);
      if (ti >= 0) { observerCommon = oi; targetCommon = ti; }
    }
    const compiled = compiledCultures(state).resolved;
    for (let oi = 0; oi < observerCommon; oi++) {
      if (compiled[observerLine[oi]].relationToParent === 'foreign') {
        return 'foreign';
      }
    }
    for (let ti = 0; ti < targetCommon; ti++) {
      if (compiled[targetLine[ti]].relationToParent === 'foreign') {
        return 'foreign';
      }
    }
    const g1 = FB.cultureGroup(observerId, state);
    const g2 = FB.cultureGroup(targetId, state);
    if (g1 === g2 && g1 !== 'other') return 'same_group';
    return 'foreign';
  };

  FB.createCulture = function (state, definition) {
    if (!state || !plainObject(definition)) return null;
    FB.ensureCultureState(state);
    const requested = definition.id && String(definition.id);
    let id = requested;
    if (!id) {
      do { id = 'culture_' + state.cultureNextId++; }
      while (FB.cultureExists(id, state));
    }
    if (!/^[a-z0-9_]+$/.test(id) || FB.cultureExists(id, state)) return null;
    const stored = cloneFaithValue(definition);
    delete stored.id;
    if (stored.createdTurn === undefined) stored.createdTurn = Number(state.turn) || 0;
    state.cultures[id] = stored;
    touchCultureState(state);
    const errors = FB.validateCultureData(state);
    if (errors.length) {
      delete state.cultures[id];
      touchCultureState(state);
      return null;
    }
    return id;
  };

  /* ---------- faith definitions ----------
     Authored and generated faiths share one inheritance graph. Definitions
     keep identity/lifecycle fields locally and recursively inherit only the
     JSON-safe values inside `properties`; legacy top-level qualities and the
     old `group` parent spelling remain accepted for existing mods. */
  const FAITH_META = {
    id:true, name:true, adjective:true, collective:true, desc:true, icon:true,
    parent:true, group:true, assignable:true, active:true,
    relationToParent:true, relations:true, properties:true,
    createdTurn:true, founderId:true, originProvinceId:true,
    doctrineBranch:true, legacy:true, supersededBy:true, availability:true
  };
  const FAITH_RELATIONS = {
    same:0, in_fold:1, schismatic:2, hostile:3, foreign:4
  };
  const FAITH_ABSTENTIONS = {
    alcohol:true, gambling:true, pork:true
  };
  /* A shared faith is a useful prior, not a verdict. Related branches retain
     some trust, unfamiliar faiths begin guarded, and the severe penalty is
     reserved for an explicitly condemned relationship. */
  const FAITH_RELATION_BASELINES = {
    same:15, in_fold:10, schismatic:5, hostile:-25, foreign:-10
  };
  const LEGACY_FAITH_GROUPS = {};
  (FBDATA.faithDefaults.legacyGroups || []).forEach(function (id) { LEGACY_FAITH_GROUPS[id] = true; });
  /* Office strategies are registered at script load, like government rules.
     Saves contain office assignments and faith data, never executable rules. */
  const headStrategies = {};
  FB.religiousHeads = {
    register:function (id, strategy) {
      if (!/^[a-z][a-z0-9_]*$/.test(id) || own(headStrategies, id) ||
          !strategy || typeof strategy !== 'object' || typeof strategy.succeed !== 'function') {
        throw new Error('Invalid or duplicate religious head strategy ' + id + '.');
      }
      headStrategies[id] = strategy;
      return strategy;
    },
    strategy:function (id) { return headStrategies[id] || null; },
    forFaith:function (state, faithId) {
      if (!FB.faithExists(faithId, state)) return null;
      const head = FB.religionOf(faithId, state).head;
      return head && headStrategies[head.succession] || null;
    }
  };
  let staticFaithCompiled = null;
  let liveFaithState = null;
  let liveFaithTable = null;
  let liveFaithRevision = -1;
  let liveFaithCompiled = null;

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function plainObject(value) {
    return !!value && Object.prototype.toString.call(value) === '[object Object]';
  }

  function cloneFaithValue(value) {
    if (Array.isArray(value)) {
      return value.map(function (item) { return cloneFaithValue(item); });
    }
    if (plainObject(value)) {
      const out = {};
      for (const key in value) if (own(value, key)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        out[key] = cloneFaithValue(value[key]);
      }
      return out;
    }
    return value;
  }

  function jsonSafeFaithValue(value, stack) {
    if (value === null || typeof value === 'string' ||
        typeof value === 'boolean') return true;
    if (typeof value === 'number') return isFinite(value);
    if (!Array.isArray(value) && !plainObject(value)) return false;
    stack = stack || [];
    if (stack.indexOf(value) >= 0) return false;
    stack.push(value);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        if (!jsonSafeFaithValue(value[i], stack)) { stack.pop(); return false; }
      }
    } else {
      for (const key in value) if (own(value, key) &&
          !jsonSafeFaithValue(value[key], stack)) {
        stack.pop();
        return false;
      }
    }
    stack.pop();
    return true;
  }

  function mergeFaithValues(target, additions, sources, sourceId, prefix) {
    if (!plainObject(additions)) return target;
    for (const key in additions) {
      if (!own(additions, key)) continue;
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      const path = prefix ? prefix + '.' + key : key;
      const value = additions[key];
      if (plainObject(value)) {
        if (!plainObject(target[key])) target[key] = {};
        if (path) sources[path] = sourceId;
        mergeFaithValues(target[key], value, sources, sourceId, path);
      } else {
        target[key] = cloneFaithValue(value);
        sources[path] = sourceId;
      }
    }
    return target;
  }

  function faithParent(def) {
    if (!def || typeof def !== 'object') return null;
    const value = own(def, 'parent') ? def.parent : def.group;
    if (value === undefined || value === null || value === '') return null;
    /* Old Judaism replacements commonly repeated `group:'jewish'`. It was a
       category label, not an attempt to make the faith inherit from itself. */
    return String(value) === String(def.id || '') ? null : String(value);
  }

  function localFaithProperties(def) {
    const out = {};
    if (plainObject(def && def.properties)) {
      mergeFaithValues(out, def.properties, {}, '', '');
    }
    /* Compatibility: religion records historically placed `head` and any
       mod-added qualities beside name/group/icon. Treat every non-meta field
       as an inheritable property without mutating the mod's raw object. */
    if (def && typeof def === 'object') {
      for (const key in def) {
        if (!own(def, key) || FAITH_META[key]) continue;
        out[key] = cloneFaithValue(def[key]);
      }
    }
    /* Legacy raid selectors become authored ancestry properties. Explicit
       faith doctrine, including false, takes precedence over those lists. */
    const raids = FBDATA.raidingTraditions || {};
    if (!own(out, 'raidingTradition') &&
        ((raids.faiths || []).indexOf(def.id) >= 0 ||
          (raids.faithGroups || []).indexOf(def.id) >= 0)) {
      out.raidingTradition = true;
    }
    return out;
  }

  function faithRawTable(state) {
    const table = {};
    const base = FBDATA.religions || {};
    for (const id in base) if (own(base, id)) table[id] = base[id];
    const generated = state && plainObject(state.faiths) ? state.faiths : null;
    if (generated) for (const id in generated) if (own(generated, id)) {
      table[id] = generated[id];
    }
    return table;
  }

  function normalizeFaithRelation(value, direction) {
    let status = value;
    if (plainObject(value)) {
      status = direction === 'parentView' ? value.parentView : value.childView;
    }
    return own(FAITH_RELATIONS, status) && status !== 'same' && status !== 'foreign'
      ? status : 'schismatic';
  }

  function compileFaithTable(state) {
    const raw = faithRawTable(state);
    const resolved = {}, errors = [], visiting = {};
    function fault(id, text) { errors.push('Faith ' + id + ': ' + text); }
    function resolve(id) {
      if (resolved[id]) return resolved[id];
      const def = raw[id];
      if (!plainObject(def)) {
        fault(id, 'definition must be an object.');
        return null;
      }
      if (!jsonSafeFaithValue(def)) {
        fault(id, 'definition must contain only finite JSON-safe values.');
        return null;
      }
      if (visiting[id]) {
        fault(id, 'inheritance cycle.');
        return null;
      }
      visiting[id] = true;
      const local = cloneFaithValue(def);
      local.id = id;
      const parentId = faithParent(local);
      let parent = null;
      if (parentId) {
        if (!raw[parentId]) fault(id, 'unknown parent ' + parentId + '.');
        else parent = resolve(parentId);
      }
      const properties = parent ? cloneFaithValue(parent.properties) : {};
      const sources = parent ? cloneFaithValue(parent._faithSources) : {};
      const localProperties = localFaithProperties(local);
      if (FB.systems) {
        const systemErrors = FB.systems.validateLayer(localProperties.systems, 'Faith ' + id);
        errors.push.apply(errors, systemErrors);
        if (localProperties.systems) localProperties.systems = FB.systems.layerMap(localProperties.systems);
      }
      mergeFaithValues(properties, localProperties, sources, id, '');
      /* A faith founded during play is a new institution, even when it keeps
         friendly relations with its parent. Doctrines continue to inherit,
         but a central office is allegiance rather than doctrine: the branch
         must explicitly author `properties.head` to keep recognizing it.
         Applying this while compiling also repairs campaign faiths created by
         older builds, whose saved definitions inherited an office silently. */
      const campaignFounded = local.founderId !== undefined ||
        local.originProvinceId !== undefined;
      if (parent && campaignFounded && !own(localProperties, 'head')) {
        properties.head = null;
        sources.head = id;
      }
      /* Papal mechanics cannot survive an explicit or automatic removal of
         the office. Keep the effective capability tree consistent even when
         an older definition supplied only `head:null`. */
      if (properties.head === null && plainObject(properties.systems) &&
          properties.systems.papacy) {
        properties.systems.papacy = false;
        sources['systems.papacy'] = id;
      }
      /* Before officeId existed, a head definition's faith id was also its
         save key. Preserve that contract for old mods while new definitions
         can deliberately share a stable office across inherited children. */
      if (plainObject(local.head) && !own(local.head, 'officeId')) {
        properties.head.officeId = id;
        sources['head.officeId'] = id;
      } else if (plainObject(properties.head) && !own(properties.head, 'officeId')) {
        properties.head.officeId = id;
        sources['head.officeId'] = id;
      }
      if (plainObject(properties.head)) {
        /* Old authored heads attach to a realm and follow its ruler. */
        if (!properties.head.holderKind) properties.head.holderKind = 'realm';
        if (!properties.head.succession) properties.head.succession =
          properties.systems && properties.systems.papacy ? 'papal_election' :
            properties.head.recovery === FBDATA.faithDefaults.claimRecovery ? 'caliphal_claim' : 'hereditary';
        if (properties.head.succession !== 'papal_election' &&
            properties.systems && properties.systems.papacy) {
          properties.systems.papacy = false;
          sources['systems.papacy'] = id;
        }
        if (properties.head.succession === 'papal_election' &&
            (!properties.systems || properties.systems.papacy === undefined)) {
          properties.systems = properties.systems || {};
          properties.systems.papacy = true;
          sources['systems.papacy'] = id;
        }
      }
      const effective = {
        id:id,
        name:typeof local.name === 'string' && local.name ? local.name : id,
        adjective:local.adjective,
        collective:local.collective,
        desc:local.desc,
        icon:local.icon || (parent && parent.icon) || '',
        parent:parentId,
        assignable:local.assignable !== false,
        active:local.active !== false,
        legacy:local.legacy === true,
        supersededBy:local.supersededBy,
        relationToParent:local.relationToParent,
        relations:plainObject(local.relations) ? cloneFaithValue(local.relations) : {},
        properties:properties,
        createdTurn:local.createdTurn,
        founderId:local.founderId,
        originProvinceId:local.originProvinceId
      };
      for (const key in properties) if (own(properties, key)) {
        effective[key] = properties[key];
      }
      const lineage = [id];
      if (parent && parent._faithLineage) {
        for (let i = 0; i < parent._faithLineage.length; i++) {
          lineage.push(parent._faithLineage[i]);
        }
      }
      let legacyGroup = null;
      for (let i = 0; i < lineage.length; i++) {
        if (LEGACY_FAITH_GROUPS[lineage[i]]) legacyGroup = lineage[i];
      }
      effective.group = legacyGroup || parentId || id;
      Object.defineProperty(effective, '_faithLineage', {
        value:lineage, enumerable:false
      });
      Object.defineProperty(effective, '_faithSources', {
        value:sources, enumerable:false
      });
      Object.defineProperty(effective, '_faithRaw', {
        value:local, enumerable:false
      });
      resolved[id] = effective;
      visiting[id] = false;
      return effective;
    }
    for (const id in raw) if (own(raw, id)) resolve(id);

    for (const id in resolved) {
      if (!own(resolved, id)) continue;
      const rel = resolved[id];
      const rawDef = raw[id];
      const availabilityFault = faithAvailabilityFault(rawDef.availability);
      if (availabilityFault) fault(id, availabilityFault);
      if (plainObject(rawDef.properties) && own(rawDef.properties, 'availability'))
        fault(id, 'availability must be top-level metadata, outside properties.');
      if (rawDef.legacy !== undefined && typeof rawDef.legacy !== 'boolean')
        fault(id, 'legacy must be boolean.');
      if (rawDef.legacy === true && (typeof rawDef.supersededBy !== 'string' ||
          rawDef.supersededBy === id || !raw[rawDef.supersededBy] || raw[rawDef.supersededBy].legacy === true))
        fault(id, 'legacy needs a different, non-legacy supersededBy faith.');
      if (rawDef.supersededBy !== undefined && rawDef.legacy !== true)
        fault(id, 'supersededBy requires legacy:true.');
      if (rawDef.assignable !== false &&
          (typeof rawDef.name !== 'string' || !rawDef.name)) {
        fault(id, 'assignable definitions need a name.');
      }
      if (rawDef.relationToParent !== undefined && !rel.parent) {
        fault(id, 'relationToParent requires a parent.');
      }
      if (rel.parent) {
        const relation = rawDef.relationToParent;
        if (plainObject(relation)) {
          if (!own(FAITH_RELATIONS, relation.childView) ||
              !own(FAITH_RELATIONS, relation.parentView) ||
              relation.childView === 'same' || relation.childView === 'foreign' ||
              relation.parentView === 'same' || relation.parentView === 'foreign') {
            fault(id, 'relationToParent has an invalid directional status.');
          }
        } else if (relation !== undefined &&
            (!own(FAITH_RELATIONS, relation) || relation === 'same' ||
             relation === 'foreign')) {
          fault(id, 'relationToParent has an invalid status.');
        }
      }
      for (const targetId in rel.relations) {
        if (!own(rel.relations, targetId)) continue;
        if (!resolved[targetId]) fault(id, 'relation references unknown faith ' + targetId + '.');
        const status = rel.relations[targetId];
        if (!own(FAITH_RELATIONS, status) || status === 'same') {
          fault(id, 'relation to ' + targetId + ' has an invalid status.');
        }
      }
      const marriage = rel.marriage;
      if (marriage !== undefined) {
        if (!plainObject(marriage)) {
          fault(id, 'marriage must be an object.');
        } else {
          const limits = marriage.spouseLimit;
          if (!plainObject(limits) || !isFinite(limits.m) || !isFinite(limits.f) ||
              limits.m < 1 || limits.f < 1 || Math.floor(limits.m) !== limits.m ||
              Math.floor(limits.f) !== limits.f) {
            fault(id, 'marriage.spouseLimit needs positive integer m and f values.');
          }
          const accepted = marriage.acceptedRelations;
          if (!Array.isArray(accepted) || !accepted.length) {
            fault(id, 'marriage.acceptedRelations must be a non-empty array.');
          } else for (let ai = 0; ai < accepted.length; ai++) {
            if (!own(FAITH_RELATIONS, accepted[ai])) {
              fault(id, 'marriage.acceptedRelations contains ' + accepted[ai] + '.');
            }
          }
          const ending = marriage.divorce;
          if (!plainObject(ending) ||
              ['annulment','talaq','get','sunder'].indexOf(ending.kind) < 0) {
            fault(id, 'marriage.divorce has an invalid kind.');
          }
          if (plainObject(ending) && ending.enabled !== undefined &&
              typeof ending.enabled !== 'boolean') {
            fault(id, 'marriage.divorce.enabled must be boolean.');
          }
        }
      }
      const titles = rel.rankTitles;
      if (titles !== undefined) {
        /* Compilation is cached independently of a realm's current form.
           Required labels are checked against the campaign ladder below. */
        if (!FB.station.titlesValid(titles, { bands:{} })) {
          fault(id, 'rankTitles needs m and f labels for every used ladder band.');
        }
      }
      if (rel.abstentions !== undefined && rel.abstentions !== null) {
        if (!Array.isArray(rel.abstentions)) {
          fault(id, 'abstentions must be an array.');
        } else {
          for (let ai = 0; ai < rel.abstentions.length; ai++) {
            const item = rel.abstentions[ai];
            if (typeof item !== 'string' || !own(FAITH_ABSTENTIONS, item)) {
              fault(id, 'abstentions contains unknown value ' + item + '.');
            }
          }
        }
      }
      if (rel.head !== undefined && rel.head !== null) {
        if (!plainObject(rel.head) || typeof rel.head.officeId !== 'string' ||
            !rel.head.officeId) fault(id, 'head needs a stable officeId.');
        else if (rel.head.holderSex !== undefined &&
            rel.head.holderSex !== 'm' && rel.head.holderSex !== 'f') {
          fault(id, 'head.holderSex must be m or f when supplied.');
        }
        if (plainObject(rel.head)) {
          if (rel.head.title !== undefined &&
              (typeof rel.head.title !== 'string' || !rel.head.title)) {
            fault(id, 'head.title must be non-empty display text.');
          }
          if (['realm','character'].indexOf(rel.head.holderKind) < 0) {
            fault(id, 'head.holderKind must be realm or character.');
          }
          if (rel.head.holderRole !== undefined && (typeof rel.head.holderRole !== 'string' || !rel.head.holderRole || rel.head.holderKind !== 'character'))
            fault(id, 'head.holderRole requires a character office and a nonempty role.');
          if (rel.head.minAge !== undefined && (!Number.isInteger(rel.head.minAge) || rel.head.minAge < 0 || rel.head.holderKind !== 'character'))
            fault(id, 'head.minAge requires a character office and a nonnegative integer.');
          if (!headStrategies[rel.head.succession]) {
            fault(id, 'head.succession names an unregistered strategy.');
          }
          if (rel.head.succession === 'political_incumbent') {
            if (Object.keys(rel.head).some(function (key) {
              return ['officeId','title','holderKind','holderSex','holderRole','minAge','realm','seat',
                'succession','system','character','recovery','claim','absolution','greatHolyWar','local'].indexOf(key) < 0;
            })) fault(id, 'political_incumbent contains an unsupported head field.');
            if (rel.head.holderKind !== 'character' || typeof rel.head.realm !== 'string' ||
                !rel.head.realm || !rel.head.seat) {
              fault(id, 'political_incumbent requires a character holder, source realm and seat.');
            }
            if (['character','recovery','claim','absolution','greatHolyWar','local'].some(function (key) {
              return rel.head[key] !== undefined && rel.head[key] !== null;
            })) fault(id, 'political_incumbent has no independent appointment, recovery or religious powers.');
            if (plainObject(rel.head.seat) && (Object.keys(rel.head.seat).length !== 1 ||
                !own(rel.head.seat, 'province') && !own(rel.head.seat, 'site')))
              fault(id, 'political_incumbent seat must name exactly one province or site.');
          }
          if (rel.head.holderKind === 'character' &&
              ['papal_election','caliphal_claim'].indexOf(rel.head.succession) >= 0) {
            fault(id, 'this succession strategy requires a realm holder.');
          }
          if (rel.head.seat !== undefined &&
              !(typeof rel.head.seat === 'string' && rel.head.seat ||
                plainObject(rel.head.seat) &&
                (typeof rel.head.seat.province === 'string' && rel.head.seat.province ||
                  typeof rel.head.seat.site === 'string' && rel.head.seat.site))) {
            fault(id, 'head.seat must name a province or site.');
          }
          for (const rules of ['head.claim','head.absolution']) {
            const record = rules === 'head.claim' ? rel.head.claim : rel.head.absolution;
            if (record === undefined || record === null) continue;
            if (!plainObject(record)) { fault(id, rules + ' must be an object.'); continue; }
            for (const key in record) {
              if (typeof record[key] !== 'string' ||
                  !own(FBDATA.balance || {}, record[key])) {
                fault(id, rules + '.' + key + ' must reference a balance key.');
              }
            }
          }
        }
      }
    }
    return { raw:raw, resolved:resolved, errors:errors };
  }

  function stateFaithRevision(state) {
    return state && isFinite(state._faithRevision) ? state._faithRevision : 0;
  }

  function requestedFaithState(state) {
    return state === undefined ? FB.state : state;
  }

  let faithCatalogue = null;
  function compiledFaiths(state) {
    if (faithCatalogue !== FBDATA) {
      faithCatalogue = FBDATA;
      staticFaithCompiled = null;
      liveFaithCompiled = null;
    }
    const table = state && state.faiths;
    const revision = stateFaithRevision(state);
    if (liveFaithState === state && liveFaithTable === table &&
        liveFaithRevision === revision && liveFaithCompiled) return liveFaithCompiled;
    if (plainObject(table)) {
      liveFaithState = state;
      liveFaithTable = table;
      liveFaithRevision = revision;
      if (Object.keys(table).length) liveFaithCompiled = compileFaithTable(state);
      else {
        if (!staticFaithCompiled) staticFaithCompiled = compileFaithTable(null);
        liveFaithCompiled = staticFaithCompiled;
      }
      return liveFaithCompiled;
    }
    if (!staticFaithCompiled) staticFaithCompiled = compileFaithTable(null);
    return staticFaithCompiled;
  }

  function touchFaithState(state) {
    if (!state) return;
    const next = stateFaithRevision(state) + 1;
    try {
      Object.defineProperty(state, '_faithRevision', {
        value:next, writable:true, configurable:true, enumerable:false
      });
    } catch (e) { state._faithRevision = next; }
    if (liveFaithState === state) liveFaithCompiled = null;
  }

  FB.invalidateReligionData = function () {
    staticFaithCompiled = null;
    liveFaithCompiled = null;
  };

  FB.invalidateFaithState = function (state) {
    touchFaithState(state);
  };

  FB.configureReligions = function (state) {
    if (state) touchFaithState(state);
    else FB.invalidateReligionData();
    return FB.validateReligionData(state);
  };

  FB.validateReligionData = function (state) {
    const compiled = compiledFaiths(state), errors = compiled.errors.slice();
    const ladder = state ? FB.station.definition(state.player, state) : undefined;
    for (const id in compiled.resolved) if (own(compiled.resolved, id)) {
      if (FB.systems) errors.push.apply(errors,
        FB.systems.validateContent(compiled.resolved[id].head, 'Faith ' + id + ' head'));
      const tradition = compiled.resolved[id].legalTradition || FBDATA.faithDefaults.legalTradition;
      if (!FBDATA.legalTraditions || !Object.prototype.hasOwnProperty.call(FBDATA.legalTraditions, tradition)) {
        errors.push('Faith ' + id + ': legalTradition names an unknown tradition.');
      }
      const titles = compiled.resolved[id].rankTitles;
      if (titles !== undefined && !FB.station.titlesValid(titles, ladder)) {
        const error = 'Faith ' + id + ': rankTitles needs m and f labels for every used ladder band.';
        if (errors.indexOf(error) < 0) errors.push(error);
      }
    }
    return errors;
  };

  FB.ensureFaithState = function (state) {
    if (!state) return {};
    let changed = false;
    if (!plainObject(state.faiths)) { state.faiths = {}; changed = true; }
    if (!plainObject(state.faithRelations)) { state.faithRelations = {}; changed = true; }
    if (!isFinite(state.faithNextId) || state.faithNextId < 1) {
      state.faithNextId = 1;
      changed = true;
    } else state.faithNextId = Math.floor(state.faithNextId);
    if (changed) touchFaithState(state);
    return state.faiths;
  };

  FB.religionIds = function (state, assignableOnly, consumer) {
    state = requestedFaithState(state);
    const compiled = compiledFaiths(state);
    let retained = null;
    function retainedFaiths() {
      if (!retained) retained = campaignFaithReferences(state, compiled);
      return retained;
    }
    const out = [];
    for (const id in compiled.resolved) {
      if (!own(compiled.resolved, id)) continue;
      if (assignableOnly && !availableFaith(id, state, consumer, compiled, retainedFaiths)) continue;
      out.push(id);
    }
    return out;
  };

  FB.religionOf = function (id, state) {
    const compiled = compiledFaiths(requestedFaithState(state));
    return compiled.resolved[id] || compiled.resolved[(FBDATA.faithDefaults || {}).religion] ||
      compiled.resolved[Object.keys(compiled.resolved)[0]] || null;
  };

  FB.faithExists = function (id, state) {
    return !!compiledFaiths(requestedFaithState(state)).resolved[id];
  };

  FB.faithAssignable = function (id, state) {
    const rel = compiledFaiths(requestedFaithState(state)).resolved[id];
    return !!(rel && rel.assignable && rel.active);
  };

  /* Historical authoring is distinct from catalogue existence. These local
     metadata fields never enter inherited doctrine or the released hashes.
     A child's own period must be authored independently of its parent. */
  const FAITH_CONSUMERS = ['community','character','ruler','institution','start','story','conversion','project'];
  function faithAvailabilityFault(value) {
    if (value === undefined) return null;
    if (!plainObject(value)) return 'availability must be an object.';
    for (const key in value) if (own(value, key) &&
        ['yearMin','yearMax','eras','bookmarkIds','consumers'].indexOf(key) < 0)
      return 'availability contains unsupported field ' + key + '.';
    for (const key of ['yearMin','yearMax']) if (value[key] !== undefined &&
        !Number.isInteger(value[key])) return 'availability.' + key + ' must be an integer.';
    if (value.yearMin !== undefined && value.yearMax !== undefined && value.yearMin > value.yearMax)
      return 'availability.yearMin must not exceed yearMax.';
    for (const key of ['eras','bookmarkIds','consumers']) {
      if (value[key] === undefined) continue;
      if (!Array.isArray(value[key])) return 'availability.' + key + ' must be a list.';
      const seen = {};
      for (const id of value[key]) {
        // Setup publishes one world; its shared faiths may reference other
        // sealed dates. The source adapter limits this to the live setup root.
        if (typeof id !== 'string' || !id || own(seen, id) ||
            key === 'eras' && !own(FBDATA.eras || {}, id) ||
            key === 'bookmarkIds' && !own(FBDATA.bookmarks || {}, id) &&
              !(FB.bookmarkSources && FB.bookmarkSources.setupKnowsBookmark &&
                FB.bookmarkSources.setupKnowsBookmark(id)) ||
            key === 'consumers' && FAITH_CONSUMERS.indexOf(id) < 0)
          return 'availability.' + key + ' must name unique known ids.';
        seen[id] = true;
      }
    }
    return null;
  }
  function faithPeriodAllows(value, date, era, bookmarkId, consumer) {
    if (FAITH_CONSUMERS.indexOf(consumer) < 0) return false;
    if (value === undefined) return true; // Older authored/mod records remain unrestricted.
    if (faithAvailabilityFault(value)) return false;
    return (!value.consumers || value.consumers.indexOf(consumer) >= 0) &&
      (!value.eras || value.eras.indexOf(era) >= 0) &&
      (!value.bookmarkIds || value.bookmarkIds.indexOf(bookmarkId) >= 0) &&
      (value.yearMin === undefined || date && date.year >= value.yearMin) &&
      (value.yearMax === undefined || date && date.year <= value.yearMax);
  }
  FB.faithAvailability = function (id, state) {
    const rel = compiledFaiths(requestedFaithState(state)).resolved[id];
    return rel ? cloneFaithValue(rel._faithRaw.availability || {}) : null;
  };
  FB.faithHistoricalAvailable = function (id, bookmark, consumer) {
    const rel = compiledFaiths(null).resolved[id];
    return !!(rel && rel.assignable && rel.active && !rel.legacy && bookmark &&
      faithPeriodAllows(rel._faithRaw.availability, bookmark.date,
        FB.bookmarkEra(bookmark), bookmark.id, consumer || 'community'));
  };

  function campaignFaithReferences(state, compiled) {
    const retained = {};
    if (!state) return retained;
    function remember(id) {
      if (typeof id === 'string' && own(compiled.resolved, id)) retained[id] = true;
    }
    function collect(value, projectKind, openingOnly) {
      if (!value || typeof value !== 'object') return;
      if (value.kind === 'faith') remember(value.target);
      Object.keys(value).forEach(function (key) {
        if (openingOnly && ['scripted','revisions','openingRevisions'].indexOf(key) >= 0) return;
        const child = value[key];
        if (['religion','faithId','eliteFaithId','startReligion','fromFaithId','toFaithId'].indexOf(key) >= 0 ||
            key === 'target' && projectKind === 'faith') remember(child);
        if (child && typeof child === 'object') collect(child, key === 'faith' ? 'faith' : null, openingOnly);
      });
    }
    Object.keys(state.faiths || {}).forEach(function (key) {
      const faith = compiled.resolved[key];
      if (faith) faith._faithLineage.forEach(remember);
    });
    collect(state);
    collect(FB.campaignBookmark(state), null, true);
    return retained;
  }

  /* Catalogue existence and saved-record validation remain independent of
     fresh conversion eligibility. Legacy metadata never inherits to a child. */
  function availableFaith(id, state, consumer, compiled, retainedFaiths) {
    const rel = compiled.resolved[id];
    if (!rel || !rel.assignable || !rel.active) return false;
    consumer = consumer || 'conversion';
    if (FAITH_CONSUMERS.indexOf(consumer) < 0) return false;
    const availability = rel._faithRaw.availability;
    if (faithAvailabilityFault(availability) || availability &&
        availability.consumers && availability.consumers.indexOf(consumer) < 0) return false;
    const bookmark = state ? FB.campaignBookmark(state) : FB.activeBookmark;
    if (!rel.legacy && faithPeriodAllows(availability,
      state ? state.date : bookmark && bookmark.date,
      state ? FB.campaignEra(state) : bookmark && FB.bookmarkEra(bookmark),
      bookmark && bookmark.id, consumer)) return true;
    return own(retainedFaiths ? retainedFaiths() : campaignFaithReferences(state, compiled), id);
  }
  FB.faithAvailable = function (id, state, consumer) {
    state = requestedFaithState(state);
    return availableFaith(id, state, consumer, compiledFaiths(state));
  };

  FB.faithLineage = function (id, state) {
    const rel = compiledFaiths(requestedFaithState(state)).resolved[id];
    return rel && rel._faithLineage ? rel._faithLineage.slice() : [];
  };

  FB.faithIsA = function (id, ancestorId, state) {
    return FB.faithLineage(id, state).indexOf(ancestorId) >= 0;
  };

  FB.faithGroup = function (id, state) {
    const lineage = FB.faithLineage(id, state);
    let group = null;
    for (let i = 0; i < lineage.length; i++) {
      if (LEGACY_FAITH_GROUPS[lineage[i]]) group = lineage[i];
    }
    return group || (lineage.length > 1 ? lineage[lineage.length - 1] : id);
  };

  function faithPath(obj, path) {
    const parts = String(path || '').split('.');
    let cur = obj;
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      if (cur === undefined || cur === null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  FB.faithValue = function (state, id, path) {
    const rel = compiledFaiths(requestedFaithState(state)).resolved[id];
    if (!rel) return { value:undefined, sourceId:null };
    let sourceId = id;
    if (path !== 'name' && path !== 'adjective' && path !== 'collective' &&
        path !== 'desc' && path !== 'icon') {
      let probe = String(path || '');
      while (probe) {
        if (rel._faithSources[probe]) { sourceId = rel._faithSources[probe]; break; }
        const dot = probe.lastIndexOf('.');
        probe = dot >= 0 ? probe.slice(0, dot) : '';
      }
    }
    return { value:faithPath(rel, path), sourceId:sourceId };
  };

  function doctrineEqual(a, b) {
    if (a === b) return true;
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
        return false;
      }
      for (let i = 0; i < a.length; i++) {
        if (!doctrineEqual(a[i], b[i])) return false;
      }
      return true;
    }
    if (plainObject(a) || plainObject(b)) {
      if (!plainObject(a) || !plainObject(b)) return false;
      const ak = Object.keys(a).sort();
      const bk = Object.keys(b).sort();
      if (!doctrineEqual(ak, bk)) return false;
      for (let i = 0; i < ak.length; i++) {
        if (!doctrineEqual(a[ak[i]], b[ak[i]])) return false;
      }
      return true;
    }
    return false;
  }

  FB.doctrineDefinitions = function (kind) {
    const catalog = FBDATA.doctrineCatalogs && FBDATA.doctrineCatalogs[kind];
    if (!plainObject(catalog)) return [];
    const out = [];
    for (const id in catalog) if (own(catalog, id)) {
      const definition = cloneFaithValue(catalog[id]);
      definition.id = id;
      out.push(definition);
    }
    out.sort(function (a, b) {
      const ao = a.order === undefined ? 999 : Number(a.order);
      const bo = b.order === undefined ? 999 : Number(b.order);
      return ao - bo ||
        String(a.id).localeCompare(String(b.id));
    });
    return out;
  };

  FB.doctrineOptions = function (kind, doctrineId) {
    const catalog = FBDATA.doctrineCatalogs && FBDATA.doctrineCatalogs[kind];
    const definition = catalog && catalog[doctrineId];
    if (!definition) return [];
    let table = definition.options || {};
    if (definition.optionsFrom === 'cultureTraditions') {
      table = {};
      for (const id in (FBDATA.cultureTraditions || {})) {
        if (!own(FBDATA.cultureTraditions, id)) continue;
        const source = FBDATA.cultureTraditions[id];
        table[id] = {
          name:source.name, desc:'Changes cultural affinity and conversion costs. A different tradition makes this branch foreign to its parent.',
          value:id, cost:definition.cost
        };
      }
    } else if (definition.optionsFrom === 'techTraditions') {
      table = {};
      for (const id in (FBDATA.techTraditions || {})) {
        if (!own(FBDATA.techTraditions, id)) continue;
        const source = FBDATA.techTraditions[id];
        table[id] = {
          name:source.name, desc:'Changes adoption dates and research costs; grants no technology immediately.',
          value:id, cost:definition.cost
        };
      }
    }
    const out = [];
    for (const id in table) if (own(table, id)) {
      const option = cloneFaithValue(table[id]);
      option.id = id;
      if (!option.cost && definition.cost) option.cost = cloneFaithValue(definition.cost);
      out.push(option);
    }
    return out;
  };

  FB.doctrineValue = function (state, kind, identityId, doctrineId) {
    const catalog = FBDATA.doctrineCatalogs && FBDATA.doctrineCatalogs[kind];
    const definition = catalog && catalog[doctrineId];
    if (!definition) return { value:undefined, sourceId:null };
    const result = kind === 'faith'
      ? FB.faithValue(state, identityId, definition.path)
      : FB.cultureValue(state, identityId, definition.path);
    if (result.value === undefined && definition.defaultValue !== undefined) {
      return { value:cloneFaithValue(definition.defaultValue), sourceId:null };
    }
    return result;
  };

  FB.doctrineOption = function (state, kind, identityId, doctrineId) {
    const found = FB.doctrineValue(state, kind, identityId, doctrineId);
    const options = FB.doctrineOptions(kind, doctrineId);
    for (let i = 0; i < options.length; i++) {
      if (doctrineEqual(found.value, options[i].value)) {
        return { definition:options[i], sourceId:found.sourceId };
      }
    }
    return { definition:{ id:'custom', name:'Custom doctrine',
      desc:'This identity uses a modded doctrine value.', value:found.value },
      sourceId:found.sourceId };
  };

  FB.doctrineDivergence = function (state, kind, identityId, againstId,
      proposedDoctrineId, proposedOptionId) {
    const definitions = FB.doctrineDefinitions(kind);
    let changed = 0;
    const differences = [];
    for (let i = 0; i < definitions.length; i++) {
      const definition = definitions[i];
      let current = FB.doctrineValue(state, kind, identityId, definition.id).value;
      if (definition.id === proposedDoctrineId) {
        const options = FB.doctrineOptions(kind, definition.id);
        for (let oi = 0; oi < options.length; oi++) {
          if (options[oi].id === proposedOptionId) current = options[oi].value;
        }
      }
      const baseline = FB.doctrineValue(state, kind, againstId, definition.id).value;
      if (!doctrineEqual(current, baseline)) {
        changed++;
        differences.push(definition.id);
      }
    }
    return { count:changed, doctrineIds:differences };
  };

  FB.faithDataText = function (state, viewer, id, path, ctx) {
    const found = FB.faithValue(state, id, path);
    const sourceId = found.sourceId || id;
    const source = FB.religionOf(sourceId, state);
    if (!source) return '';
    return FB.dataText(state, viewer, 'religion', sourceId, source, path, ctx || {});
  };

  FB.faithBranch = function (state, id, value) {
    if (!plainObject(value) || value.text !== undefined || value.forms) {
      return { branch:'default', value:value };
    }
    const lineage = FB.faithLineage(id, state);
    for (let i = 0; i < lineage.length; i++) {
      if (own(value, lineage[i])) {
        return { branch:lineage[i], value:value[lineage[i]] };
      }
    }
    return { branch:'default', value:value.default };
  };

  function explicitFaithRelation(state, observerId, targetId) {
    const overrides = state && plainObject(state.faithRelations)
      ? state.faithRelations : null;
    const compiled = compiledFaiths(requestedFaithState(state)).resolved;
    const observerLine = FB.faithLineage(observerId, state);
    const targetLine = FB.faithLineage(targetId, state);
    for (let oi = 0; oi < observerLine.length; oi++) {
      const observer = observerLine[oi];
      for (let ti = 0; ti < targetLine.length; ti++) {
        const target = targetLine[ti];
        if (overrides && plainObject(overrides[observer]) &&
            own(overrides[observer], target)) {
          return overrides[observer][target];
        }
        const rel = compiled[observer];
        if (rel && own(rel.relations, target)) return rel.relations[target];
      }
    }
    return null;
  }

  FB.faithRelation = function (state, observerId, targetId) {
    if (observerId === targetId && FB.faithExists(observerId, state)) return 'same';
    if (!FB.faithExists(observerId, state) || !FB.faithExists(targetId, state)) {
      return 'foreign';
    }
    const explicit = explicitFaithRelation(state, observerId, targetId);
    if (own(FAITH_RELATIONS, explicit)) return explicit;
    const observerLine = FB.faithLineage(observerId, state);
    const targetLine = FB.faithLineage(targetId, state);
    let common = null, observerCommon = -1, targetCommon = -1;
    for (let oi = 0; oi < observerLine.length && common === null; oi++) {
      const ti = targetLine.indexOf(observerLine[oi]);
      if (ti >= 0) { common = observerLine[oi]; observerCommon = oi; targetCommon = ti; }
    }
    if (common === null) return 'foreign';
    let worst = FAITH_RELATIONS.in_fold;
    const compiled = compiledFaiths(requestedFaithState(state)).resolved;
    for (let oi = 0; oi < observerCommon; oi++) {
      const status = normalizeFaithRelation(
        compiled[observerLine[oi]].relationToParent, 'childView');
      worst = Math.max(worst, FAITH_RELATIONS[status]);
    }
    for (let ti = 0; ti < targetCommon; ti++) {
      const status = normalizeFaithRelation(
        compiled[targetLine[ti]].relationToParent, 'parentView');
      worst = Math.max(worst, FAITH_RELATIONS[status]);
    }
    for (const status in FAITH_RELATIONS) {
      if (FAITH_RELATIONS[status] === worst) return status;
    }
    return 'schismatic';
  };

  FB.faithRelationBaseline = function (state, observerId, targetId) {
    const relation = FB.faithRelation(state, observerId, targetId);
    return own(FAITH_RELATION_BASELINES, relation)
      ? FAITH_RELATION_BASELINES[relation] : 0;
  };

  FB.faithInFold = function (state, observerId, targetId) {
    const relation = FB.faithRelation(state, observerId, targetId);
    return relation === 'same' || relation === 'in_fold';
  };

  FB.setFaithRelation = function (state, observerId, targetId, status) {
    if (!state || observerId === targetId || !FB.faithExists(observerId, state) ||
        !FB.faithExists(targetId, state) || !own(FAITH_RELATIONS, status) ||
        status === 'same') return false;
    FB.ensureFaithState(state);
    if (!plainObject(state.faithRelations[observerId])) {
      state.faithRelations[observerId] = {};
    }
    state.faithRelations[observerId][targetId] = status;
    return true;
  };

  FB.faithAllowsMarriage = function (state, observerId, targetId) {
    if (!FB.faithExists(observerId, state) || !FB.faithExists(targetId, state)) return false;
    const rel = FB.religionOf(observerId, state);
    const accepted = rel && rel.marriage && rel.marriage.acceptedRelations || ['same'];
    return accepted.indexOf(FB.faithRelation(state, observerId, targetId)) >= 0;
  };

  FB.faithHasSystem = function (id, systemId, state) {
    if (!FB.faithExists(id, state)) return false;
    return FB.systemEnabled(state === undefined ? FB.state : state, systemId, { faith:id });
  };

  FB.faithOfficeId = function (id, state) {
    const rel = compiledFaiths(requestedFaithState(state)).resolved[id];
    return rel && rel.head && rel.head.officeId || null;
  };

  FB.createFaith = function (state, definition) {
    if (!state || !plainObject(definition) ||
        !jsonSafeFaithValue(definition)) return null;
    let nextId = isFinite(state.faithNextId) && state.faithNextId >= 1 ? Math.floor(state.faithNextId) : 1;
    const suppliedId = definition.id === undefined ? null : String(definition.id);
    let id = suppliedId;
    if (!id) {
      do { id = 'generated_faith_' + nextId++; }
      while (FB.faithExists(id, state));
    }
    if (!/^[a-z0-9_-]+$/i.test(id) || FB.faithExists(id, state)) return null;
    const stored = cloneFaithValue(definition);
    delete stored.id;
    if (stored.assignable === undefined) stored.assignable = true;
    if (stored.active === undefined) stored.active = true;
    if (stored.createdTurn === undefined) stored.createdTurn = Number(state.turn) || 0;
    const proposed = Object.assign({}, state, { faiths:Object.assign({}, state.faiths || {}) });
    proposed.faiths[id] = stored;
    if (FB.validateReligionData(proposed).length || !faithPeriodAllows(stored.availability,
        state.date, FB.campaignEra(state), (FB.campaignBookmark(state) || {}).id, 'story')) return null;
    FB.ensureFaithState(state);
    state.faiths[id] = stored;
    if (!suppliedId) state.faithNextId = nextId;
    touchFaithState(state);
    return id;
  };

  /* Runtime schisms use the same JSON definition as seeded faiths. The
     definition is saved in state; only actor/realm conversion is performed
     here because county religion still belongs to the authored world map. */
  FB.foundFaith = function (state, definition, options) {
    if (!state || !definition || typeof definition !== 'object') return null;
    options = options || {};
    const me = state.chars && state.chars[state.player.charId];
    const stored = cloneFaithValue(definition);
    if (!own(stored, 'group') && !own(stored, 'parent') && me) {
      stored.group = me.religion;
    } else if (stored.group === '$current' && me) {
      stored.group = me.religion;
    } else if (stored.parent === '$current' && me) {
      stored.parent = me.religion;
    }
    if ((stored.group || stored.parent) && stored.relationToParent === undefined) {
      stored.relationToParent = 'schismatic';
    }
    if (stored.founderId === undefined && me) stored.founderId = me.id;
    if (stored.originProvinceId === undefined && state.player) {
      stored.originProvinceId = state.player.provinceId;
    }
    const id = FB.createFaith(state, stored);
    if (!id) return null;
    if (!FB.faithAssignable(id, state)) return id;
    if (me && options.convertFounder !== false) me.religion = id;
    if (me && options.convertHousehold && FB.householdMembers) {
      const household = FB.householdMembers(state);
      for (let i = 0; i < household.length; i++) household[i].religion = id;
    }
    if (options.convertRealm && state.realms && state.realms.player &&
        state.realms.player.alive) state.realms.player.religion = id;
    if (FB.clearPortraitCache) FB.clearPortraitCache();
    return id;
  };

  // The source polity may also exist in an earlier world without this office.
  // Applicability comes from the selected opening's faiths or explicit mapping,
  // never merely from the shared catalogue or a matching realm id. Keep using
  // the opening after conversion so a suspended saved binding remains a fact.
  FB.politicalReligiousOfficeApplies = function (definition, officeId, state) {
    if (!definition) return false;
    const mapping = definition.religiousHeads || {};
    const faiths = compiledFaiths(requestedFaithState(state)).resolved;
    function faithUses(id) {
      const rel = faiths[id];
      return !!(rel && rel.head && rel.head.officeId === officeId);
    }
    return own(mapping, officeId) || Object.keys(mapping).some(faithUses) ||
      (definition.realms || []).concat(definition.provinces || []).some(function (row) {
        return faithUses(row.religion);
      });
  };

  let officeGraph = null, officeDefinitions = null, localOfficeCache = null;
  const officeHeadKeys = Object.keys;
  const nativeOfficeHeadKeys = /\[native code\]/.test(Function.prototype.toString.call(officeHeadKeys));
  // A detached description retains JSON's ordered values without allocating
  // the arrays and serialized key again on every unchanged independent read.
  function officeInputSnapshot(value) {
    if (!value || typeof value !== 'object') return value;
    const keys = Object.keys(value), values = [];
    for (let i = 0; i < keys.length; i++) values.push(officeInputSnapshot(value[keys[i]]));
    return { array:Array.isArray(value), keys:keys, values:values };
  }
  function sameOfficeInput(value, snapshot) {
    if (value === snapshot || value === undefined && snapshot === null) return true;
    const type = typeof value;
    if (type === 'function') return false;
    if (value === undefined || type === 'symbol' ||
        type === 'number' && !isFinite(value)) value = null;
    if (!value || typeof value !== 'object') return value === snapshot;
    // Non-JSON authoring objects keep the original serialization path, including
    // its conversions and errors. Supported definitions are ordinary JSON.
    if (!snapshot || typeof snapshot !== 'object' || typeof value.toJSON === 'function' ||
        Array.isArray(value) !== snapshot.array) return false;
    if (snapshot.array) {
      if (value.length !== snapshot.values.length) return false;
      for (let i = 0; i < value.length; i++) {
        if (!sameOfficeInput(value[i], snapshot.values[i])) return false;
      }
      return true;
    }
    let index = 0;
    for (const key in value) if (own(value, key)) {
      const item = value[key], itemType = typeof item;
      if (itemType === 'function') return false;
      if (item === undefined || itemType === 'symbol') continue;
      if (key !== snapshot.keys[index] || !sameOfficeInput(item, snapshot.values[index])) return false;
      index++;
    }
    return index === snapshot.keys.length;
  }
  function sameOfficeInputs(state, local, bookmark, era, form, snapshot) {
    const parts = snapshot.values, profiles = FBDATA.religiousInstitutionProfiles || {};
    const rows = parts[10].values;
    let index = 0;
    for (const id in local) if (own(local, id)) {
      const def = local[id], profile = profiles[def.profileId];
      const selection = profile && profile.selection;
      const role = selection && profile.roles[selection.roleId];
      const saved = rows[index++], row = saved && saved.values;
      if (!row || id !== row[0] || !sameOfficeInput(def.officeId, row[1]) ||
          !sameOfficeInput(def.religion, row[2]) || !sameOfficeInput(def.officeSystem, row[3]) ||
          !sameOfficeInput(def.officeProfile, row[4]) || !sameOfficeInput(def.profileId, row[5]) ||
          !!def.freshOnly !== row[6] ||
          !!(def.freshOnly && state && state.localInstitutions && state.localInstitutions[id]) !== row[7]) return false;
      const prior = row[8];
      if (!profile) { if (!sameOfficeInput(profile, prior)) return false; }
      else if (!prior || !sameOfficeInput(profile.period, prior.values[0]) ||
          !sameOfficeInput(profile.system, prior.values[1]) ||
          !sameOfficeInput(selection && selection.strategy, prior.values[2]) ||
          !sameOfficeInput(role && role.minAge, prior.values[3])) return false;
    }
    if (index !== rows.length) return false;
    if (!sameOfficeInput(state && state.turn, parts[0]) || !sameOfficeInput(state && state.date, parts[1]) ||
        !sameOfficeInput(stateFaithRevision(requestedFaithState(state)), parts[2]) ||
        !sameOfficeInput(FBDATA.systems, parts[3]) || !sameOfficeInput(era && era.systems, parts[4]) ||
        !sameOfficeInput(form && form.systems, parts[5]) || !sameOfficeInput(bookmark && bookmark.systems, parts[6]) ||
        !sameOfficeInput(bookmark && bookmark.greatHolyWars, parts[7])) return false;
    if (!bookmark) return sameOfficeInput(bookmark, parts[8]) && sameOfficeInput(bookmark, parts[9]);
    const readKeys = Object.keys, headInputs = bookmark.religiousHeads || {}, priorHeads = parts[8].values;
    if (nativeOfficeHeadKeys && readKeys === officeHeadKeys) {
      // Compare ordered own keys during enumeration, within this validation only.
      let headIndex = 0;
      for (const key in headInputs) if (own(headInputs, key)) {
        if (key !== priorHeads[headIndex++]) return false;
      }
      if (headIndex !== priorHeads.length) return false;
    } else {
      // Replaced readers retain their receiver, order, conversions and errors.
      const heads = Function.prototype.call.call(readKeys, Object, headInputs);
      if (heads.length !== priorHeads.length) return false;
      for (let i = 0; i < heads.length; i++) if (heads[i] !== priorHeads[i]) return false;
    }
    const realms = bookmark.realms || [], provinces = bookmark.provinces || [], faiths = parts[9].values;
    if (realms.length + provinces.length !== faiths.length) return false;
    for (let i = 0; i < realms.length; i++) {
      if (!sameOfficeInput(i in realms ? realms[i].religion : undefined, faiths[i])) return false;
    }
    for (let i = 0; i < provinces.length; i++) {
      if (!sameOfficeInput(i in provinces ? provinces[i].religion : undefined, faiths[realms.length + i])) return false;
    }
    return true;
  }
  /* The saved-state inputs of the office table: the clock, the faith
     revision and whether each fresh-only institution has been seeded. */
  function stampOfficeDay(record, day, state, local, era, form) {
    record.day = day || null;
    if (!day || !state) return record;
    const date = state.date, held = state.localInstitutions, fresh = [], freshHeld = [];
    for (const id in local) if (own(local, id) && local[id] && local[id].freshOnly) {
      fresh.push(id);
      freshHeld.push(!!(held && held[id]));
    }
    record.era = era; record.form = form; record.turn = state.turn;
    record.dated = !!date;
    record.year = date ? date.year : null;
    record.season = date ? date.season : null;
    record.dateDay = date ? date.day : null;
    record.revision = stateFaithRevision(requestedFaithState(state));
    record.fresh = fresh; record.freshHeld = freshHeld;
    return record;
  }
  function sameOfficeClock(state, old) {
    const date = state.date;
    return state.turn === old.turn && !!date === old.dated &&
      (!date || date.year === old.year && date.season === old.season && date.day === old.dateDay);
  }
  // Every saved-state input except the clock.
  function sameOfficeSeeds(state, old) {
    const held = state.localInstitutions, fresh = old.fresh;
    if (stateFaithRevision(requestedFaithState(state)) !== old.revision) return false;
    for (let i = 0; i < fresh.length; i++) {
      if (!!(held && held[fresh[i]]) !== old.freshHeld[i]) return false;
    }
    return true;
  }
  /* The key begins with the turn and the date. When only they moved, the rest
     of the key and of its snapshot stays as it was compared. */
  function officeClock(state) {
    return JSON.stringify([state && state.turn, state && state.date]).slice(0, -1);
  }
  function officeSnapshotAt(snapshot, clock) {
    const moved = officeInputSnapshot(JSON.parse(clock + ']'));
    return { array:true, keys:snapshot.keys, values:moved.values.concat(snapshot.values.slice(2)) };
  }
  function localOfficeInputs(state, graph) {
    const world = FB.localInstitutionOfficeInputs(state), local = world.local, bookmark = world.bookmark;
    const era = FBDATA.eras && FBDATA.eras[state ? FB.campaignEra(state) : bookmark && FB.bookmarkEra(bookmark)];
    const formId = state && state.start && state.start.defaultGovernment || era && era.defaultGovernment;
    const form = FBDATA.governmentForms && FBDATA.governmentForms[formId];
    const old = localOfficeCache, day = FB.dayRead;
    const identical = old && old.state === state && old.data === FBDATA && old.graph === graph &&
      old.bookmark === bookmark && old.local === local && old.systemEnabled === FB.systemEnabled;
    // The catalogue was already compared during this simulated day, and no
    // definition edit can interleave with it. Only saved state can differ.
    const known = identical && !!state && !!day && old.day === day && old.era === era && old.form === form &&
      sameOfficeSeeds(state, old);
    const trusted = known && sameOfficeClock(state, old);
    const unchanged = trusted || !known && identical && sameOfficeInputs(state, local, bookmark, era, form, old.snapshot);
    if (unchanged && !trusted) stampOfficeDay(old, day, state, local, era, form);
    /* The date advances in the middle of a day. The table must be built again
       for the new date, but not from definitions read and serialized again. */
    const moved = known && !trusted;
    const clock = unchanged ? old.clock : officeClock(state);
    let key = unchanged ? old.key : moved && clock + old.key.slice(old.clock.length);
    if (!unchanged && !moved) {
      // Compare only definition inputs, never growing membership/history ledgers.
      // Resolved worlds alias nested authoring records, so identity alone cannot
      // detect an in-place edit to an institution or a bookmark system override.
      const profiles = FBDATA.religiousInstitutionProfiles || {};
      const localInputs = Object.keys(local).map(function (id) {
        const def = local[id], profile = profiles[def.profileId];
        const selection = profile && profile.selection;
        const role = selection && profile.roles[selection.roleId];
        return [id, def.officeId, def.religion, def.officeSystem, def.officeProfile,
          def.profileId, !!def.freshOnly, !!(def.freshOnly && state && state.localInstitutions && state.localInstitutions[id]),
          profile && [profile.period, profile.system, selection && selection.strategy, role && role.minAge]];
      });
      key = JSON.stringify([state && state.turn, state && state.date, stateFaithRevision(requestedFaithState(state)),
        FBDATA.systems, era && era.systems, form && form.systems, bookmark && bookmark.systems, bookmark && bookmark.greatHolyWars,
        bookmark && Object.keys(bookmark.religiousHeads || {}),
        bookmark && (bookmark.realms || []).concat(bookmark.provinces || []).map(function (row) { return row.religion; }),
        localInputs]);
    }
    const data = FBDATA, systemEnabled = FB.systemEnabled;
    // A hit has already checked every dependency. Keep the record only if a
    // reentrant read or an authoring getter did not replace its live inputs.
    if (unchanged && localOfficeCache === old && old.data === data && old.systemEnabled === systemEnabled) return old;
    return { state:state, data:data, graph:graph, bookmark:bookmark, local:local,
      systemEnabled:systemEnabled, key:key, clock:clock, era:era, form:form, day:null,
      snapshot:old && old.key === key ? old.snapshot :
        moved ? officeSnapshotAt(old.snapshot, clock) : officeInputSnapshot(JSON.parse(key)) };
  }
  function localOfficeTable(state, graph, definitions) {
    const inputs = localOfficeInputs(state, graph), old = localOfficeCache;
    if (inputs === old) return old.table;
    if (old && old.state === inputs.state && old.data === inputs.data &&
        old.graph === graph && old.bookmark === inputs.bookmark &&
        old.local === inputs.local && old.systemEnabled === inputs.systemEnabled && old.key === inputs.key) return old.table;
    inputs.table = withLocalReligiousOffices(state, definitions, inputs.local);
    localOfficeCache = inputs;
    stampOfficeDay(inputs, FB.dayRead, state, inputs.local, inputs.era, inputs.form);
    return inputs.table;
  }
  function religiousOfficeDefinitions(state) {
    const graph = compiledFaiths(requestedFaithState(state));
    if (officeGraph === graph && officeDefinitions) return localOfficeTable(state, graph, officeDefinitions);
    const out = {};
    const ids = Object.keys(graph.resolved);
    for (let i = 0; i < ids.length; i++) {
      const religionId = ids[i];
      const rel = graph.resolved[religionId];
      if (!rel || !rel.head || !rel.head.officeId) continue;
      const officeId = rel.head.officeId;
      const source = FB.faithValue(state, religionId, 'head.officeId').sourceId ||
        religionId;
      if (!out[officeId] || source === religionId) {
        out[officeId] = { id:officeId, religionId:source, head:rel.head };
      }
    }
    officeGraph = graph;
    officeDefinitions = out;
    return localOfficeTable(state, graph, out);
  }

  function withLocalReligiousOffices(state, definitions, local) {
    const out = Object.assign({}, definitions), systems = Object.create(null), profiles = Object.create(null), faiths = Object.create(null);
    function enabled(system, faith) {
      const key = JSON.stringify([system, faith]);
      if (!own(systems, key)) systems[key] = FB.systemEnabled(state, system, { faith:faith, realm:null });
      return systems[key];
    }
    function assignable(faith) {
      if (!own(faiths, faith)) faiths[faith] = FB.faithAssignable(faith, state);
      return faiths[faith];
    }
    const checks = { enabled:enabled, assignable:assignable };
    for (const officeId in out) {
      if (state && out[officeId].head.succession === 'political_incumbent' &&
          !FB.politicalReligiousOfficeApplies(FB.campaignBookmark(state), officeId, state)) {
        delete out[officeId];
        continue;
      }
      if (out[officeId].head.system && (!FB.systemEnabled || !enabled(out[officeId].head.system, out[officeId].religionId))) delete out[officeId];
    }
    if (!FB.systemEnabled) return out;
    for (const id in local) {
      const def = local[id];
      // Fresh-only offices exist only after their institution was explicitly seeded.
      if (def.freshOnly && !(state && state.localInstitutions && state.localInstitutions[id])) continue;
      if (def.profileId) {
        if (!def.officeId) continue;
        const profileKey = JSON.stringify([def.profileId, def.religion]);
        if (!own(profiles, profileKey)) profiles[profileKey] = FB.religiousInstitutionOffice &&
          FB.religiousInstitutionOffice(state, id, def, checks);
        const prototype = profiles[profileKey];
        const office = def.officeId && prototype && Object.assign({}, prototype, { id:def.officeId, institutionId:id });
        if (office && !out[def.officeId]) out[def.officeId] = office;
        continue;
      }
      const system = def.officeSystem === undefined ? 'episcopal_sees' : def.officeSystem;
      if (system && !enabled(system, def.religion)) continue;
      if (!def.officeId || out[def.officeId]) continue;
      out[def.officeId] = { id:def.officeId, religionId:def.religion,
        head:Object.assign({ holderKind:'character', holderSex:'m', holderRole:'priest', minAge:18, succession:'appointment', local:true }, def.officeProfile || {}) };
    }
    Object.keys(out).forEach(function (id) { Object.freeze(out[id]); });
    return Object.freeze(out);
  }

  /* Local sees share the head-office ledger without pretending that every
     bishop is the central head of an entire faith. A caller reading many
     offices may pass one FB.religiousOffices(state) table instead of having
     each lookup rebuild it. */
  FB.religiousOfficeSnapshot = function (state, officeId, offices) {
    const office = (offices || religiousOfficeDefinitions(state))[officeId];
    const holder = office && state.religiousHeads && state.religiousHeads[officeId];
    return holder && religiousHeadHolderEligible(state, office, holder)
      ? state.chars[holder] || state.realms[holder] : null;
  };

  FB.religiousOfficeHolderEligible = function (state, officeId, holderId) {
    return religiousHeadHolderEligible(state,religiousOfficeDefinitions(state)[officeId],holderId);
  };

  FB.religiousOffices = function (state) {
    return religiousOfficeDefinitions(state);
  };

  FB.religiousOfficeForStrategy = function (state, strategyId, faithId) {
    const offices = religiousOfficeDefinitions(state);
    const preferred = faithId && FB.faithOfficeId(faithId, state);
    if (preferred && offices[preferred] &&
        offices[preferred].head.succession === strategyId) return offices[preferred];
    const defaultId = (FBDATA.faithDefaults || {}).offices &&
      FBDATA.faithDefaults.offices[strategyId];
    if (defaultId && offices[defaultId] &&
        offices[defaultId].head.succession === strategyId) return offices[defaultId];
    const ids = Object.keys(offices).sort();
    for (let i = 0; i < ids.length; i++) {
      if (offices[ids[i]].head.succession === strategyId) return offices[ids[i]];
    }
    return null;
  };

  FB.religiousHeadRealmIds = function (state, strategyId) {
    const out = {}, offices = religiousOfficeDefinitions(state);
    for (const id in offices) {
      const office = offices[id];
      if (office.head.holderKind !== 'realm' || office.head.succession !== strategyId) continue;
      const holder = FB.religiousHeadSnapshot(state, office.religionId);
      if (holder) out[holder.id] = office.religionId;
    }
    return out;
  };

  FB.religiousHeadSeat = function (state, religionId) {
    const head = FB.faithExists(religionId, state) && FB.religionOf(religionId, state).head;
    const seat = head && head.seat;
    if (typeof seat === 'string') return seat;
    if (seat && seat.province) return seat.province;
    /* Site ids are physical slugs shared by bookmark layouts. */
    const provinces = FB.world && FB.world.provs || [];
    for (let i = 0; seat && seat.site && i < provinces.length; i++) {
      const settlements = provinces[i].settlements || [];
      for (let j = 0; j < settlements.length; j++) {
        if (settlements[j].site === seat.site || settlements[j].id === seat.site) {
          return provinces[i].id;
        }
      }
    }
    return null;
  };

  FB.religiousHeadRuleBalance = function (state, religionId, path, fallbackKey, fallback) {
    const balanceKey = FB.faithExists(religionId, state) &&
      FB.faithValue(state, religionId, path).value || fallbackKey;
    const value = (FBDATA.balance || {})[balanceKey];
    return value === undefined ? fallback : value;
  };

  FB.succeedReligiousHead = function (state, religionId, options) {
    const strategy = FB.religiousHeads.forFaith(state, religionId);
    return strategy && strategy.succeed ? strategy.succeed(state, religionId, options || {}) : false;
  };

  FB.religiousOfficeMoment = function (s,officeId,holderId,kind) {
    const office = religiousOfficeDefinitions(s)[officeId];
    if (holderId && office && FB.publishEventMoment) FB.publishEventMoment(s,kind,{
      officeId:officeId,institutionId:office.institutionId || officeId,holderId:holderId,
      holderKind:office.head.holderKind,appointmentId:null});
  };
  FB.religiousHeadCharacterDied = function (state, charId) {
    const offices = religiousOfficeDefinitions(state);
    for (const id in offices) {
      if (offices[id].head.holderKind !== 'character' ||
          !state.religiousHeads || state.religiousHeads[id] !== charId) continue;
      state.religiousHeads[id] = null;
      state.religiousHeadVacancies = state.religiousHeadVacancies || {};
      state.religiousHeadVacancies[id] = { turn:state.turn || 0, formerHolder:charId };
      FB.religiousOfficeMoment(state,id,charId,'office_lost');
      if (!offices[id].head.local) FB.succeedReligiousHead(state, offices[id].religionId, {
        formerHolder:charId, reason:'death'
      });
    }
  };

  function ordinaryHeadSuccession(state, religionId, options, hereditary) {
    const head = FB.religionOf(religionId, state).head;
    if (options.holderId) return FB.assignReligiousHead(state, religionId, options.holderId);
    const vacancy = FB.religiousHeadVacancy(state, religionId);
    if (head.holderKind === 'realm') {
      const rid = options.formerHolder || vacancy && vacancy.formerHolder ||
        state.religiousHeads[head.officeId] || FB.religiousHeadDefaultRealm(state, religionId);
      return !!rid && FB.assignReligiousHead(state, religionId, rid);
    }
    const formerId = options.formerHolder || vacancy && vacancy.formerHolder;
    const former = formerId && state.chars[formerId];
    const candidates = hereditary ? former && former.childrenIds || [] : Object.keys(state.chars);
    const eligible = candidates.filter(function (id) {
      return FB.religiousHeadHolderEligible(state, religionId, id);
    }).sort(function (a, b) {
      return (state.chars[a].born - state.chars[b].born) || (a < b ? -1 : a > b ? 1 : 0);
    });
    return !!eligible.length && FB.assignReligiousHead(state, religionId, eligible[0]);
  }

  FB.religiousHeads.register('hereditary', {
    succeed:function (state, religionId, options) {
      return ordinaryHeadSuccession(state, religionId, options, true);
    }
  });
  FB.religiousHeads.register('appointment', {
    succeed:function (state, religionId, options) {
      return ordinaryHeadSuccession(state, religionId, options, false);
    }
  });
  FB.religiousHeads.register('political_incumbent', {
    succeed:function () { return false; }
  });
  FB.religiousHeads.register('papal_election', {
    recover:'grant_seat',
    succeed:function (state, religionId, options) {
      return FB.withPapalOffice && FB.withPapalOffice(state, religionId, function () {
        FB.ensurePapacy(state);
        return FB.startPapalElection(state, options.obedienceId || null, options.reason || 'death');
      });
    }
  });
  FB.religiousHeads.register('caliphal_claim', {
    recover:FBDATA.faithDefaults.claimRecovery, contest:true,
    succeed:function (state, religionId, options) {
      return !!options.holderId && FB.claimReligiousHead &&
        FB.claimReligiousHead(state, religionId, options.holderId);
    }
  });

  FB.playerHeadFaith = function (state) {
    const c = state && state.player && state.chars && state.chars[state.player.charId];
    return c && c.religion || null;
  };
  FB.religiousHeadWarFaith = function (state, war) {
    war = war || state && state.player && state.player.war;
    const savedId = war && war.casus && war.casus.officeId;
    if (savedId) return FB.religiousOfficeReligion(state, savedId);
    const office = FB.religiousOfficeForStrategy(state, 'caliphal_claim');
    return office && office.religionId || null;
  };

  FB.religiousOfficeReligion = function (state, officeId) {
    const office = religiousOfficeDefinitions(state)[officeId];
    return office ? office.religionId : null;
  };

  /* Some central offices attach to the temporal realm but retain a personal
     eligibility rule. The restriction is deliberately office data rather
     than a general succession rule: a woman may inherit the realm without
     becoming Pope or Caliph. */
  function religiousHeadHolderEligible(state, office, realmId) {
    if (!office) return false;
    if (office.institutionId) return !!(FB.religiousInstitutionOfficeEligible &&
      FB.religiousInstitutionOfficeEligible(state, office.institutionId, realmId));
    const requiredSex = office && office.head && office.head.holderSex;
    if (office && office.head.holderKind === 'character') {
      const c = state && state.chars && state.chars[realmId];
      return !!(c && !c.dead && (!requiredSex || c.sex === requiredSex) &&
        (office.head.succession !== 'political_incumbent' ||
          FB.governmentSelection && FB.governmentSelection.officeIncumbent(state, office.head.realm) === c &&
          FB.faithOfficeId(FB.realmReligionId(state,
            FB.governmentSelection.officeRealmId(state, office.head.realm)), state) === office.id) &&
        (!office.head.holderRole || c.role === office.head.holderRole ||
          c.career && c.career.profession === office.head.holderRole) &&
        (office.head.minAge === undefined || FB.ageOf(c, state.date.year) >= office.head.minAge) &&
        (office.head.local ? c.religion === office.religionId :
          FB.faithOfficeId(c.religion, state) === office.id));
    }
    if (!requiredSex) return true;
    const realm = state && state.realms && state.realms[realmId];
    if (!realm || !realm.alive) return false;
    const player = realmId === 'player' && state.player && state.chars &&
      state.chars[state.player.charId];
    const sex = player && player.sex || realm.ruler && realm.ruler.sex;
    return sex === requiredSex;
  }

  FB.religiousHeadHolderEligible = function (state, religionId, realmId) {
    const rel = FB.religionOf(religionId, state);
    const officeId = rel && rel.head && rel.head.officeId;
    const office = officeId && religiousOfficeDefinitions(state)[officeId];
    return !!(office && religiousHeadHolderEligible(state, office, realmId));
  };

  function bookmarkReligiousHead(state, religionId) {
    var bookmark = null;
    if (state && state.start && FB.bookmark) bookmark = FB.campaignBookmark(state);
    if (!bookmark) bookmark = FB.activeBookmark;
    var mapping = bookmark && bookmark.religiousHeads;
    if (mapping && Object.prototype.hasOwnProperty.call(mapping, religionId)) {
      return mapping[religionId];
    }
    var rel = FB.religionOf(religionId, state);
    var officeId = rel && rel.head && rel.head.officeId;
    if (mapping && officeId && Object.prototype.hasOwnProperty.call(mapping, officeId)) {
      return mapping[officeId];
    }
    if (mapping && officeId) {
      for (var mappedFaithId in mapping) {
        if (!own(mapping, mappedFaithId) ||
            !FB.faithExists(mappedFaithId, state)) continue;
        var mappedFaith = FB.religionOf(mappedFaithId, state);
        if (mappedFaith && mappedFaith.head &&
            mappedFaith.head.officeId === officeId) return mapping[mappedFaithId];
      }
    }
    return rel && rel.head ? (rel.head.holderKind === 'character'
      ? rel.head.character || null : rel.head.realm || null) : null;
  }

  /* Only fresh world seeding and committed political accession/adoption call
     this writer. Consent recovery exposes an existing binding through reads. */
  FB.bindPoliticalReligiousHeads = function (state, realmId, fresh) {
    const offices = religiousOfficeDefinitions(state), S = FB.governmentSelection;
    for (const id in offices) {
      const office = offices[id], head = office.head;
      if (head.succession !== 'political_incumbent' || !S ||
          S.officeRealmId(state, head.realm) !== realmId) continue;
      if (fresh && own(state.religiousHeads, id)) continue;
      const c = S.officeIncumbent(state, head.realm);
      if (fresh && (politicalOpeningVacant(state, office) ||
          !c || !religiousHeadHolderEligible(state, office, c.id))) {
        state.religiousHeads = state.religiousHeads || {};
        state.religiousHeads[id] = null;
        state.religiousHeadVacancies = state.religiousHeadVacancies || {};
        state.religiousHeadVacancies[id] = { turn:state.turn || 0, formerHolder:null };
        continue;
      }
      if (!c || !religiousHeadHolderEligible(state, office, c.id)) continue;
      state.religiousHeads = state.religiousHeads || {};
      const priorHolder = state.religiousHeads[id];
      state.religiousHeads[id] = c.id;
      if (!fresh && priorHolder !== c.id) {
        FB.religiousOfficeMoment(state,id,priorHolder,'office_lost');
        FB.religiousOfficeMoment(state,id,c.id,'office_appointed');
      }
      if (state.religiousHeadVacancies) delete state.religiousHeadVacancies[id];
    }
  };

  function politicalOpeningVacant(state, office) {
    const bookmark = state && state.start && FB.campaignBookmark(state) || FB.activeBookmark;
    const mapping = bookmark && bookmark.religiousHeads || {};
    return Object.keys(mapping).some(function (id) {
      return mapping[id] === null && (id === office.id || FB.faithOfficeId(id, state) === office.id);
    });
  }

  FB.religiousHeadDefaultRealm = function (state, religionId) {
    return bookmarkReligiousHead(state, religionId);
  };

  /* Central religious offices are saved assignments, separate from territorial
     rank. The active bookmark may replace a religion's global default holder.
     An own null value is an intentional vacancy and must survive repairs; its
     turn and former realm are preserved beside it for delayed recovery. */
  FB.ensureReligiousHeads = function (state) {
    if (!state) return {};
    FB.ensureFaithState(state);
    if (!state.religiousHeads || typeof state.religiousHeads !== 'object' ||
        Array.isArray(state.religiousHeads)) state.religiousHeads = {};
    if (!state.religiousHeadVacancies ||
        typeof state.religiousHeadVacancies !== 'object' ||
        Array.isArray(state.religiousHeadVacancies)) {
      state.religiousHeadVacancies = {};
    }
    const offices = religiousOfficeDefinitions(state);
    for (const officeId in offices) {
      if (!own(offices, officeId)) continue;
      const office = offices[officeId];
      // Political bindings are facts, including absence and suspended holders.
      // Restore, snapshots and ordinary office repair never fill or erase them.
      if (office.head.succession === 'political_incumbent') continue;
      const religionId = office.religionId;
      const rel = FB.religionOf(religionId, state);
      if (!Object.prototype.hasOwnProperty.call(state.religiousHeads, officeId)) {
        state.religiousHeads[officeId] = office.head.local ? null : bookmarkReligiousHead(state, religionId);
      }
      const assigned = state.religiousHeads[officeId];
      const characterOffice = office.head.holderKind === 'character';
      if (assigned !== null && (characterOffice ?
          !religiousHeadHolderEligible(state, office, assigned) : state.realms &&
          (!state.realms[assigned] || !state.realms[assigned].alive ||
           !religiousHeadHolderEligible(state, office, assigned)))) {
        const bookmarkDefault = bookmarkReligiousHead(state, religionId);
        /* Older 1066 saves were seeded with the global 867 ids even though
           those realm records never existed in their bookmark. Repair only
           that missing-default signature; a realm that existed and died is
           a genuine vacancy and must keep its clock. */
        if (!characterOffice && !state.realms[assigned] && assigned === rel.head.realm &&
            bookmarkDefault && bookmarkDefault !== assigned &&
            state.realms[bookmarkDefault] && state.realms[bookmarkDefault].alive &&
            !state.religiousHeadVacancies[officeId]) {
          state.religiousHeads[officeId] = bookmarkDefault;
          delete state.religiousHeadVacancies[officeId];
        } else {
          state.religiousHeads[officeId] = null;
          if (!state.religiousHeadVacancies[officeId]) {
            state.religiousHeadVacancies[officeId] = {
              turn:isFinite(state.turn) ? state.turn : 0,
              formerHolder:assigned
            };
          }
        }
      } else if (state.religiousHeads[officeId] === null) {
        const vacancy = state.religiousHeadVacancies[officeId];
        if (!vacancy || !isFinite(vacancy.turn)) {
          state.religiousHeadVacancies[officeId] = {
            turn:isFinite(state.turn) ? state.turn : 0,
            formerHolder:vacancy && vacancy.formerHolder || null
          };
        }
      } else {
        delete state.religiousHeadVacancies[officeId];
      }
    }
    return state.religiousHeads;
  };

  FB.religiousHeadVacancy = function (state, religionId) {
    const officeId = FB.faithOfficeId(religionId, state);
    const rel = FB.religionOf(religionId, state);
    if (!(rel && rel.head && rel.head.succession === 'political_incumbent')) FB.ensureReligiousHeads(state);
    if (!state || !officeId || !state.religiousHeads || state.religiousHeads[officeId] !== null) return null;
    return state.religiousHeadVacancies && state.religiousHeadVacancies[officeId] || null;
  };

  FB.assignReligiousHead = function (state, religionId, realmId) {
    const rel = FB.religionOf(religionId, state);
    const officeId = rel && rel.head && rel.head.officeId;
    const realm = state && state.realms && state.realms[realmId];
    const office = officeId && religiousOfficeDefinitions(state)[officeId];
    if (!state || !rel || !officeId || !office || office.head.succession === 'political_incumbent' ||
        (office.head.holderKind !== 'character' && (!realm || !realm.alive)) ||
        !religiousHeadHolderEligible(state, office, realmId)) return false;
    FB.ensureReligiousHeads(state);
    const formerHolder = state.religiousHeads[officeId];
    state.religiousHeads[officeId] = realmId;
    delete state.religiousHeadVacancies[officeId];
    if (formerHolder !== realmId) {
      FB.religiousOfficeMoment(state,officeId,formerHolder,'office_lost');
      FB.religiousOfficeMoment(state,officeId,realmId,'office_appointed');
    }
    return true;
  };

  /* Set every office held by a dying realm to an explicit saved vacancy.
     Repeated death cleanup is idempotent: null assignments neither reset the
     vacancy clock nor emit a second announcement. */
  FB.vacateReligiousHeads = function (state, realmId, opts) {
    if (!state || !realmId) return [];
    opts = opts || {};
    FB.ensureReligiousHeads(state);
    const vacated = [];
    const realm = state.realms && state.realms[realmId];
    const offices = religiousOfficeDefinitions(state);
    for (const officeId in offices) {
      if (!own(offices, officeId) || state.religiousHeads[officeId] !== realmId) continue;
      const religionId = offices[officeId].religionId;
      state.religiousHeads[officeId] = null;
      state.religiousHeadVacancies[officeId] = {
        turn:isFinite(state.turn) ? state.turn : 0,
        formerHolder:realmId
      };
      vacated.push(religionId);
      FB.religiousOfficeMoment(state,officeId,realmId,'office_lost');
      if (!opts.silent && FB.news && state.log) {
        FB.news(state, FB.msg('news.religion.head_vacant',
          '⛪ The office of {title} stands vacant after {realm} falls.', {
            title:FB.dataParam('religion', religionId, 'head.title'),
            realm:realm ? FB.realmNameParam(state, realm) : realmId
          }));
      }
    }
    return vacated;
  };

  /* The single realm-death boundary used by conquest, escheat, revocation,
     downfall, and inheritance. Territorial callers remain responsible for
     reparenting vassals and moving capitals. */
  FB.markRealmDead = function (state, realmId, options) {
    const realm = state && state.realms && state.realms[realmId];
    if (!realm || !realm.alive) return false;
    const ruler = realmId !== 'player' && FB.realmRulerCharacterSnapshot
      ? FB.realmRulerCharacterSnapshot(state, realmId) : null;
    if (ruler && FB.noteCharacterStatus && FB.realmRulerTitleSnapshot) {
      FB.noteCharacterStatus(state, ruler,
        FB.realmRank.tier(realm, state, 1),
        FB.realmRulerTitleSnapshot(state, realm, ruler));
    }
    FB.vacateReligiousHeads(state, realmId);
    if (FB.historicalAmbitionRealmEnded) FB.historicalAmbitionRealmEnded(state, realmId);
    if (FB.treasuryRetireRealm) FB.treasuryRetireRealm(state, realmId, options && options.recipientId);
    realm.alive = false;
    realm.war = null;
    if (FB.papacyRealmDied) FB.papacyRealmDied(state, realmId);
    if (FB.breakAlliance) FB.breakAlliance(state, realmId);
    if (FB.invalidateRealmCache) FB.invalidateRealmCache();
    return true;
  };

  /* The live realm holding an exact faith's central office, or null while the
     assignment is vacant, missing, or points at a dead realm. */
  FB.religiousHeadOf = function (state, religionId) {
    const rel = FB.religionOf(religionId, state);
    if (rel && rel.head && rel.head.succession === 'political_incumbent')
      return religiousHeadSnapshot(state, religionId, null);
    const officeId = rel && rel.head && rel.head.officeId;
    if (!state || !officeId) return null;
    const heads = FB.ensureReligiousHeads(state);
    if (!Object.prototype.hasOwnProperty.call(heads, officeId)) return null;
    const rid = heads[officeId];
    if (rel.head.holderKind === 'character') {
      return religiousHeadHolderEligible(state, religiousOfficeDefinitions(state)[officeId], rid)
        ? state.chars[rid] : null;
    }
    const realm = rid !== null && state.realms ? state.realms[rid] : null;
    const office = officeId && religiousOfficeDefinitions(state)[officeId];
    return realm && realm.alive &&
      religiousHeadHolderEligible(state, office, rid) ? realm : null;
  };

  FB.religiousHeadSnapshot = function (state, religionId) {
    return religiousHeadSnapshot(state, religionId, null);
  };
  function religiousHeadSnapshot(state, religionId, offices) {
    const definitions = function () { return offices || (offices = religiousOfficeDefinitions(state)); };
    const rel = FB.religionOf(religionId, state);
    const officeId = rel && rel.head && rel.head.officeId;
    const heads = state && state.religiousHeads;
    if (!state || !officeId) return null;
    const saved = !!(heads && typeof heads === 'object' &&
      !Array.isArray(heads) &&
      Object.prototype.hasOwnProperty.call(heads, officeId));
    if (!saved && rel.head.succession === 'political_incumbent') return null;
    let rid = saved ? heads[officeId] :
      bookmarkReligiousHead(state, religionId);
    if (rid === null) return null;
    if (rel.head.holderKind === 'character') {
      return religiousHeadHolderEligible(state, definitions()[officeId], rid)
        ? state.chars[rid] : null;
    }
    let realm = state.realms && state.realms[rid];
    if ((!realm || !realm.alive) && saved) {
      const bookmarkDefault = bookmarkReligiousHead(state, religionId);
      const vacancies = state.religiousHeadVacancies;
      if (!realm && rid === rel.head.realm && bookmarkDefault &&
          bookmarkDefault !== rid && state.realms &&
          state.realms[bookmarkDefault] &&
          state.realms[bookmarkDefault].alive &&
          !(vacancies && vacancies[officeId])) {
        rid = bookmarkDefault;
        realm = state.realms[rid];
      }
    }
    const office = officeId && definitions()[officeId];
    return realm && realm.alive &&
      religiousHeadHolderEligible(state, office, rid) ? realm : null;
  }

  FB.religionsHeadedBy = function (state, realmId) {
    const out = [];
    if (!state || !realmId) return out;
    /* Local sees repeat their faith's id; read each faith's head once. */
    const offices = religiousOfficeDefinitions(state), heads = Object.create(null);
    for (const officeId in offices) {
      if (!own(offices, officeId)) continue;
      const religionId = offices[officeId].religionId;
      if (!own(heads, religionId)) heads[religionId] = religiousHeadSnapshot(state, religionId, offices);
      const head = heads[religionId];
      if (head && head.id === realmId) out.push(religionId);
    }
    return out;
  };

  FB.isReligiousHead = function (state, realmId, religionId) {
    if (religionId !== undefined && religionId !== null) {
      const head = FB.religiousHeadOf(state, religionId);
      return !!head && head.id === realmId;
    }
    return FB.religionsHeadedBy(state, realmId).length > 0;
  };

  FB.religiousHeadTitle = function (state, religionId) {
    const rel = FB.religionOf(religionId, state);
    if (!rel || !rel.head || !rel.head.title) return '';
    const viewer = state && state.player ? state.player.charId : null;
    return FB.faithDataText(state, viewer, religionId, 'head.title', {});
  };

  /* avoid (optional): a plain object used as a set of lowercase names,
     e.g. { louis: true } — when provided, re-rolls up to 8 times to dodge
     a collision, then accepts the last roll regardless.
     faithId (optional): the person's faith. A culture's nameFaiths list for
     that faith, or for its nearest ancestor faith, comes before the era's
     list and the culture's own. Choosing a pool draws nothing, so a faith
     changes which name a draw lands on but never how many draws it takes. */
  FB.cultureNamePool = function (cultureId, sex, state, faithId) {
    const c = FB.cultureOf(cultureId, state);
    const key = sex === 'family' ? 'family' : sex === 'f' ? 'female' : 'male';
    if (faithId && c.nameFaiths) {
      const lineage = FB.faithLineage(faithId, state);
      for (let i = 0; i < lineage.length; i++) {
        const byFaith = c.nameFaiths[lineage[i]];
        if (byFaith && byFaith[key] && byFaith[key].length) return byFaith[key];
      }
    }
    const era = state ? FB.campaignEra(state) : FB.activeEra;
    const variant = c.nameEras && c.nameEras[era];
    return variant && variant[key] && variant[key].length ? variant[key] : c[key];
  };
  FB.randomName = function (cultureId, sex, avoid, state, faithId) {
    const pool = FB.cultureNamePool(cultureId, sex, state, faithId);
    let name = FB.pick(pool);
    if (avoid) {
      for (let tries = 0; tries < 8 && avoid[name.toLowerCase()]; tries++) {
        name = FB.pick(pool);
      }
    }
    return name;
  };

  /* lowercase name set of a dynasty's living members — feeds randomName's
     avoid so siblings and cousins stop sharing a first name */
  FB.dynastyNameSet = function (state, dyn) {
    const set = {};
    if (!state || !dyn) return set;
    for (const id in state.chars) {
      const k = state.chars[id];
      if (!k.dead && k.dyn === dyn) set[k.name.toLowerCase()] = true;
    }
    return set;
  };

  FB.patronym = function (parentName, sex) {
    /* a patronym comes from the given name: Harald Hardrada's son is Haraldsson */
    parentName = String(parentName || '').split(' ')[0];
    if (sex === 'f') return parentName + 'datter';
    return parentName + (parentName.slice(-1) === 's' ? 'son' : 'sson');
  };

  FB.dynastyName = function (cultureId, founderName, provinceName, founderSex, state) {
    const c = FB.cultureOf(cultureId, state);
    switch (c.dyn) {
      case 'patronym': return FB.patronym(founderName, founderSex || 'm');
      case 'mac': return 'mac ' + founderName;
      case 'ap': return 'ap ' + founderName;
      case 'ibn': return 'Banu ' + founderName.split(' ').pop();
      case 'ov': return founderName + 'ich';
      case 'plain': {
        const pool = FB.cultureNamePool(cultureId, 'family', state);
        return pool ? FB.pick(pool) : ('of ' + provinceName);
      }
      default: return 'of ' + provinceName;
    }
  };
  /* The place in a house name made from one ("of London"), else ''. A sentence
     that names such a house has its own wording: the House of London. */
  FB.housePlace = function (dyn) {
    const match = /^of\s+(\S.*)$/i.exec(dyn || '');
    return match ? match[1] : '';
  };

  /* House names allow letters of any script, spaces, hyphens, and
     apostrophes. The blacklist rejects digits, ASCII punctuation and
     symbols, control characters, and non-BMP code units (emoji) without
     Unicode property escapes, so old mobile browsers parse it. */
  const HOUSE_NAME_FORBIDDEN = '!"#$%&()*+,./:;<=>?@[\\]^_`{|}~';

  function houseNameCharsOk(nm) {
    for (let i = 0; i < nm.length; i++) {
      const code = nm.charCodeAt(i);
      if (code <= 0x1F || code === 0x7F ||
          (code >= 48 && code <= 57) ||
          HOUSE_NAME_FORBIDDEN.indexOf(nm.charAt(i)) >= 0) return false;
      /* a surrogate half means an astral character (emoji and friends) */
      if (code >= 0xD800 && code <= 0xDFFF) return false;
    }
    return true;
  }

  /* Validation only; reason keys map to player-facing text at the UI layer. */
  FB.validateHouseName = function (name, currentDyn) {
    const nm = String(name === undefined || name === null ? '' : name).trim();
    if (!nm) return { ok:false, reason:'empty' };
    if (currentDyn && nm === currentDyn) return { ok:false, reason:'unchanged' };
    if (nm.length < 2) return { ok:false, reason:'short' };
    if (nm.length > 20) return { ok:false, reason:'long' };
    if (!houseNameCharsOk(nm)) return { ok:false, reason:'chars' };
    return { ok:true, name:nm };
  };

  FB.canRenameFamilyCharacter = function (state, cid) {
    const me = state && state.player && state.chars[state.player.charId];
    const c = state && state.chars && state.chars[cid];
    if (!me || me.dead || !c || c.dead || c.id === me.id) return false;
    return FB.childrenOf(state, me).some(function (child) {
      return child.id === cid || FB.childrenOf(state, child).some(function (grandchild) {
        return grandchild.id === cid;
      });
    }) ||
      (FB.spousesOf ? FB.spousesOf(state, me) : []).some(function (spouse) { return spouse.id === cid; });
  };

  FB.renameFamilyCharacter = function (state, cid, value) {
    if (!FB.canRenameFamilyCharacter(state, cid)) return { ok:false, reason:'ineligible' };
    return FB.renameCharacter(state, cid, value);
  };

  FB.renameCharacter = function (state, cid, value) {
    const c = state && state.chars && state.chars[cid];
    if (!c || c.dead || !(state.player && cid === state.player.charId ||
        FB.canRenameFamilyCharacter(state, cid))) return { ok:false, reason:'ineligible' };
    const name = String(value === undefined || value === null ? '' : value).trim();
    if (!name || name.length > 40 || /[<>\x00-\x1f\x7f]/.test(name)) return { ok:false, reason:'name' };
    if (name === c.name) return { ok:true };
    if (c.portraitName === undefined) c.portraitName = c.name || '';
    c.name = name;
    return { ok:true };
  };

  /* A shared dyn label is not proof of kinship: unrelated local households
     can all be named after the same county. Rename only the protagonist and
     recorded blood/adoptive relatives carrying the old label, plus the player
     realm identity when it was derived from the house. Personal names and
     bynames are untouched; chronicle or legend text already written keeps the
     old name. Heraldry is seeded from dyn, so the coat of arms is redrawn. */
  FB.renameHouse = function (state, newName) {
    const me = state && state.player && state.chars &&
      state.chars[state.player.charId];
    if (!me || !me.dyn) return { ok:false, reason:'nohouse' };
    const oldDyn = me.dyn;
    const check = FB.validateHouseName(newName, oldDyn);
    if (!check.ok) return check;
    const nm = check.name;
    const members = FB.familyTreeMembers(state);
    me.dyn = nm;
    for (const member of members) {
      if (member.c.dyn === oldDyn) member.c.dyn = nm;
    }
    const realm = state.realms && state.realms.player;
    if (realm) {
      if (realm.nameStyle && realm.nameStyle.kind === 'realm' && realm.nameStyle.place === oldDyn) {
        realm.nameStyle.place = nm;
      } else if (!realm.nameStyle && realm.name === 'Realm of ' + oldDyn) realm.name = 'Realm of ' + nm;
      if (realm.dynasty === oldDyn) realm.dynasty = nm;
    }
    FB.touchFamily();
    FB.news(state, FB.msg('news.house.renamed',
      '👑 The house of {old} is henceforth known as {dynasty}.',
      { old:FB.housePlace(oldDyn) || oldDyn, dynasty:nm }));
    return { ok:true, name:nm, old:oldDyn };
  };

  /* ---------- character factory ----------
     opts: {sex, culture, religion, born, dyn, role, station, unfree,
       quality (skill bonus), traitsN}
     opts.id installs a caller-derived identity instead of drawing the next
     sequential uid. Court records use it so the same succession member always
     resolves to the same character id, whether it was created at world
     creation or at the moment a player first opened the realm. */
  FB.makeCharacter = function (state, opts) {
    const sex = opts.sex || (FB.chance(0.5) ? 'm' : 'f');
    const c = {
      id: opts.id || FB.uid(),
      name: opts.name || FB.randomName(opts.culture, sex,
        opts.dyn ? FB.dynastyNameSet(state, opts.dyn) : null, state, opts.religion),
      sex: sex,
      culture: opts.culture,
      religion: opts.religion,
      born: opts.born,
      dead: false,
      dyn: opts.dyn || null,
      role: opts.role || null,
      traits: opts.traits || [],
      skills: {},
      opinion: opts.opinion !== undefined ? opts.opinion : 0,
      fertility: FB.rf(0.7, 1.3),
      health: 8,
      station: opts.station !== undefined ? opts.station : null,
      spouseId: null, fatherId: opts.fatherId || null, motherId: opts.motherId || null,
      childrenIds: []
    };
    if (opts.unfree === true) c.unfree = true;
    /* Explicit opinion remains an exact authored total. A newly encountered
       neutral character instead begins at the current directional faith
       baseline, and the marker lets later schisms rebase only that component. */
    const playerCharacter = state && state.player && state.chars &&
      state.chars[state.player.charId];
    if (playerCharacter && playerCharacter.id !== c.id &&
        FB.faithRelationBaseline) {
      const faithBase = FB.faithRelationBaseline(
        state, c.religion, playerCharacter.religion);
      c.faithStandingBase = faithBase;
      if (opts.opinion === undefined) c.opinion = faithBase;
    }
    // Restore inflates a compacted zero, so live characters carry it explicitly too.
    if (!own(c, 'faithStandingBase')) c.faithStandingBase = 0;
    if (Object.prototype.hasOwnProperty.call(opts, 'byname')) {
      c.byname = opts.byname;
    } else if (state && FB.cultureOf(c.culture).dyn === 'patronym' &&
        c.fatherId && state.chars[c.fatherId]) {
      c.byname = FB.patronym(state.chars[c.fatherId].name, c.sex);
    }
    const q = opts.quality || 0;
    for (const s of SKILLS) c.skills[s] = Math.max(0, FB.ri(0, 6) + q);
    if (!opts.traits) {
      const pool = Object.keys(FBDATA.traits).filter(function (t) {
        return !FBDATA.traits[t].noRandom && FB.systemContentEnabled(state, FBDATA.traits[t], { character:c });
      });
      const n = opts.traitsN !== undefined ? opts.traitsN : FB.ri(1, 3);
      for (let i = 0; i < n && pool.length; i++) FB.addTrait(c, FB.pick(pool), state);
    }
    if (state) {
      /* A new actor does not acquire specialist membership from a role label. */
      if (state.player && c.role && FB.religiousCareerReview &&
          !FB.religiousCareerReview(state, c, c.role, true).allowed) c.role = null;
      state.chars[c.id] = c;
      FB.touchFamily();
    }
    return c;
  };

  FB.addTrait = function (c, traitId, state) {
    const t = FBDATA.traits[traitId];
    if (!t || ((t.system || t.systems) && !FB.systemContentEnabled(state || FB.state, t, { character:c })) ||
        c.traits.indexOf(traitId) >= 0) return false;
    if (t.opposite && c.traits.indexOf(t.opposite) >= 0) {
      c.traits.splice(c.traits.indexOf(t.opposite), 1);
    }
    c.traits.push(traitId);
    return true;
  };
  FB.removeTrait = function (c, traitId) {
    if (!c || !Array.isArray(c.traits)) return false;
    const i = c.traits.indexOf(traitId);
    if (i < 0) return false;
    c.traits.splice(i, 1);
    return true;
  };

  /* Grouped trait effects belong to the system that consumes them. Unknown
     traits and incomplete mod definitions are deliberately worth zero. */
  FB.traitBonus = function (c, group, key) {
    if (!c || !Array.isArray(c.traits) || !group || !key) return 0;
    let total = 0;
    for (const id of c.traits) {
      const def = FBDATA.traits[id];
      if (def && !FB.systemContentEnabled(FB.state, def, { character:c })) continue;
      const effects = def && def[group];
      if (!effects || effects[key] === undefined) continue;
      const value = Number(effects[key]);
      if (isFinite(value)) total += value;
    }
    return total;
  };

  /* Bounded behavioral traits share these reads across player previews and
     AI decisions. Max combines alternative motives; sum combines yields. */
  FB.traitIds = function (c) {
    // An explicit list, including an empty one, precedes a compact summary.
    var ids = c && (Array.isArray(c.traits) ? c.traits : c.trait ? [c.trait] : []) || [];
    return ids.filter(function (id, i) { return ids.indexOf(id) === i; });
  };
  FB.traitMechanic = function (c, key, sum) {
    var value = 0;
    FB.traitIds(c).forEach(function (id) {
      var rule = FBDATA.traitMechanics && FBDATA.traitMechanics[id];
      var n = rule && rule[key];
      if (typeof n === 'number' && Number.isFinite(n)) value = sum ? value + n : Math.max(value, n);
    });
    return value;
  };
  FB.traitAimWeight = function (c, aim) {
    var weight = 0;
    FB.traitIds(c).forEach(function (id) {
      var rule = FBDATA.traitMechanics && FBDATA.traitMechanics[id];
      weight = Math.max(weight, rule && rule.rulerAims && rule.rulerAims[aim] || 0);
    });
    return weight;
  };
  FB.traitSchemeOrder = function (c) {
    var selected = null;
    FB.traitIds(c).forEach(function (id) {
      var rule = FBDATA.traitMechanics && FBDATA.traitMechanics[id], order = rule && rule.schemeOrder;
      if (order && (!selected || order.priority > selected.priority)) selected = order;
    });
    return selected ? selected.ids.slice() : null;
  };
  FB.validateTraitMechanics = function (table) {
    var errors = [], flags = ['familyFaith','familyWealth','familyService','coerciveConversion',
      'literacy','excommunication','pilgrimageExperience','harshJustice','papalReformBloc','holyWarLongVow','holyWarSacredDesire','holyWarCrownDesire'];
    var chances = ['accompliceDeception','accompliceAmbition','accompliceViolence','accompliceIntegrity',
      'accompliceMercy','refusalIntegrity','refusalMercy','refusalFaith','schemeSuccess','intrigueRestraint'];
    var amounts = ['tournamentPower','tournamentElitePenalty','prayerPiety','intrigueAggression','papalReformSupport','papalSupport','papalPenalty'];
    function own(o, key) { return !!o && Object.prototype.hasOwnProperty.call(o, key); }
    function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    if (!plain(table)) return ['traitMechanics must be an object keyed by trait id.'];
    Object.keys(table).forEach(function (id) {
      var row = table[id], path = 'traitMechanics.' + id;
      if (!own(FBDATA.traits, id) || !plain(row)) { errors.push(path + ' requires an effective trait and a record.'); return; }
      Object.keys(row).forEach(function (key) {
        var n = row[key], valid = false;
        if (flags.indexOf(key) >= 0) valid = n === 0 || n === 1;
        else if (chances.indexOf(key) >= 0) valid = typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
        else if (amounts.indexOf(key) >= 0) valid = typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100;
        else if (key === 'holyWarParticipation') valid = typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1000;
        else if (['holyWarStanding','rivalryWeight'].indexOf(key) >= 0) valid = typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1;
        else if (['courtLoyalty','courtSharedFaithLoyalty','conversionResistance'].indexOf(key) >= 0) valid = typeof n === 'number' && Number.isFinite(n) && n >= -100 && n <= 100;
        else if (key === 'investitureResistance') valid = typeof n === 'number' && Number.isFinite(n) && n >= -100 && n <= 100;
        else if (key === 'researchWeights') valid = plain(n) && Object.keys(n).every(function (domain) {
          return ['warfare','agriculture','crafts','learning','governance','commerce','seafaring'].indexOf(domain) >= 0 &&
            typeof n[domain] === 'number' && Number.isFinite(n[domain]) && n[domain] >= 0 && n[domain] <= 4;
        });
        else if (key === 'courtshipProposal') valid = typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1;
        else if (key === 'rulerAims') valid = plain(n) && Object.keys(n).every(function (aim) {
          return ['secure_dynasty','expand_realm','amass_wealth','defend_faith','strengthen_crown','win_independence','keep_peace'].indexOf(aim) >= 0 &&
            typeof n[aim] === 'number' && Number.isFinite(n[aim]) && n[aim] >= 0 && n[aim] <= 100;
        });
        else if (key === 'schemeOrder') valid = plain(n) && Object.keys(n).every(function (k) { return ['priority','ids'].indexOf(k) >= 0; }) &&
          Number.isInteger(n.priority) && n.priority >= 1 && n.priority <= 100 &&
          Array.isArray(n.ids) && n.ids.length > 0 && n.ids.length <= 16 && n.ids.every(function (plot, i) {
            return own(FBDATA.plots, plot) && FBDATA.plots[plot].hostile === true && n.ids.indexOf(plot) === i;
          });
        if (!valid) errors.push(path + '.' + key + ' is invalid.');
      });
    });
    return errors;
  };

  FB.ensureTraitProgress = function (state) {
    if (!state || !state.player) return {};
    let progress = state.player.traitProgress;
    if (!progress || typeof progress !== 'object' || Array.isArray(progress)) {
      progress = {};
      state.player.traitProgress = progress;
    }
    for (const id in progress) {
      if (!Object.prototype.hasOwnProperty.call(progress, id)) continue;
      let value = Number(progress[id]);
      if (!isFinite(value)) value = 0;
      value = Math.max(0, value);
      const def = FBDATA.traits[id];
      const threshold = def && def.earn && Number(def.earn.threshold);
      progress[id] = isFinite(threshold) && threshold > 0
        ? Math.min(value, threshold) : value;
    }
    return progress;
  };

  /* Progress is current-protagonist state. It stops at the catalog threshold;
     crossing that threshold grants once and writes a locale-neutral Chronicle
     descriptor. A later event-driven removal may reset the counter. */
  FB.noteTraitProgress = function (state, traitId, amount) {
    if (!state || !state.player) return false;
    const def = FBDATA.traits[traitId];
    const threshold = def && def.earn && Number(def.earn.threshold);
    if (!isFinite(threshold) || threshold <= 0) return false;
    const c = state.chars && state.chars[state.player.charId];
    if (!c || !FB.systemContentEnabled(state, def, { character:c })) return false;
    const progress = FB.ensureTraitProgress(state);
    let delta = amount === undefined ? 1 : Number(amount);
    if (!isFinite(delta)) delta = 0;
    progress[traitId] = FB.clamp((Number(progress[traitId]) || 0) + delta,
      0, threshold);
    if (!Array.isArray(c.traits) ||
        progress[traitId] < threshold || c.traits.indexOf(traitId) >= 0) {
      return false;
    }
    if (!FB.addTrait(c, traitId)) return false;
    FB.news(state, FB.msg('news.life.trait_earned',
      '🏅 {name} earns {trait}.', {
        name:FB.fullName(c),
        trait:FB.dataParam('trait', traitId)
      }));
    return true;
  };

  /* ---------- ailments: named wounds & sicknesses (data table in traits.js) ----------
     Kept on c.ails as a short list of ids; old saves simply lack the field. */
  FB.ailmentsOf = function (c) {
    const out = [];
    if (!c.ails) return out;
    for (const id of c.ails) {
      const a = FBDATA.ailments[id];
      if (a) out.push({ id: id, def: a });
    }
    return out;
  };

  FB.hasAilmentKind = function (c, kind) {
    const list = FB.ailmentsOf(c);
    for (const a of list) if (a.def.kind === kind) return true;
    return false;
  };

  FB.addAilment = function (c, id) {
    const a = FBDATA.ailments[id];
    if (!a) return false;
    if (!c.ails) c.ails = [];
    if (c.ails.indexOf(id) >= 0) return false;
    c.ails.push(id);
    while (c.ails.length > 3) c.ails.shift(); // only so many afflictions worth naming
    return true;
  };

  /* remove ailments of a kind — the n oldest (default: all of that kind) */
  FB.cureAilments = function (c, kind, n) {
    if (!c.ails) return;
    let left = n === undefined ? Infinity : n;
    for (let i = 0; i < c.ails.length && left > 0;) {
      const a = FBDATA.ailments[c.ails[i]];
      if (a && a.kind === kind) { c.ails.splice(i, 1); left--; }
      else i++;
    }
    if (!c.ails.length) delete c.ails;
  };

  FB.randomWound = function (sev) {
    const pool = [];
    for (const id in FBDATA.ailments) {
      const a = FBDATA.ailments[id];
      if (a.kind === 'wound' && (a.sev || 1) === sev) pool.push(id);
    }
    return pool.length ? FB.pick(pool) : null;
  };

  FB.randomSickness = function () {
    const pool = [];
    for (const id in FBDATA.ailments) {
      if (FBDATA.ailments[id].kind === 'sickness') pool.push(id);
    }
    return pool.length ? FB.pick(pool) : null;
  };

  FB.traitAgg = function (c, state) {
    const agg = { dip: 0, mar: 0, ste: 0, int: 0, lea: 0, health: 0, fert: 1, opinion: 0 };
    for (const id of c.traits) {
      const t = FBDATA.traits[id];
      if (!t || ((t.system || t.systems) && !FB.systemContentEnabled(state || FB.state, t, { character:c }))) continue;
      for (const s of SKILLS) if (t[s]) agg[s] += t[s];
      if (t.health) agg.health += t.health;
      if (t.fert) agg.fert *= t.fert;
      if (t.opinion) agg.opinion += t.opinion;
    }
    return agg;
  };

  /* One skill's share of FB.traitAgg, under the same system conditions, without
     adding up the rest. A replaced aggregate keeps the complete reading. */
  const completeTraitAgg = FB.traitAgg;
  function traitSkill(c, key) {
    if (FB.traitAgg !== completeTraitAgg || SKILLS.indexOf(key) < 0) return FB.traitAgg(c)[key] || 0;
    let total = 0;
    for (const id of c.traits) {
      const t = FBDATA.traits[id];
      if (t && t[key] && (!(t.system || t.systems) ||
          FB.systemContentEnabled(FB.state, t, { character:c }))) total += t[key];
    }
    return total || 0;
  }

  function baseSkill(c, key) {
    if (!c) return 0;
    const skills = c.skills || {};
    return (skills[key] || 0) + traitSkill(c, key);
  }

  FB.skillOf = function (c, key) {
    let v = baseSkill(c, key);
    // Equipped household gear sharpens its wearer (FB.itemBonus loads later).
    if (c && FB.state && FB.itemBonus && FB.state.chars &&
      FB.state.chars[c.id] === c) v += FB.itemBonus(FB.state, key, c.id);
    return Math.max(0, v);
  };

  FB.skillSnapshot = function (state, c, key) {
    let v = baseSkill(c, key);
    if (state && c && FB.itemBonusReadOnly && state.chars &&
        state.chars[c.id] === c) {
      v += FB.itemBonusReadOnly(state, key, c.id);
    }
    return Math.max(0, v);
  };

  /* Skill growth is uncapped. Below balance.skillSoftCap every gain lands;
     past it each point must beat a (softCap/current)^2 roll. At and beyond
     balance.skillMasteryThreshold that chance is further multiplied by
     (masteryThreshold/current)^skillMasteryPower. Only the raw trained skill
     sets these odds; traits and equipment do not make training harder.
     Returns points actually gained. */
  FB.gainSkill = function (c, key, n) {
    const B = FBDATA.balance;
    const soft = B.skillSoftCap || 20;
    const mastery = B.skillMasteryThreshold || 40;
    const power = B.skillMasteryPower !== undefined ? B.skillMasteryPower : 8;
    let gained = 0;
    for (let i = 0; i < (n || 1); i++) {
      const cur = c.skills[key] || 0;
      if (cur >= soft) {
        const x = soft / cur;
        let chance = x * x;
        if (cur >= mastery) chance *= Math.pow(mastery / cur, power);
        if (!FB.chance(chance)) continue;
      }
      c.skills[key] = cur + 1;
      gained++;
    }
    return gained;
  };

  FB.ageOf = function (c, year) { return year - c.born; };

  /* Age-driven fecundity, 0–1: full through the prime years, then a gradual
     slide (women from the late 20s, sharply after 35; men gently from 40).
     Points live in balance.fertilityByAge — flat before the first point,
     linear between points, flat past the last. The hard she-is-past-45 gate
     at the conception sites stays on top of this. */
  FB.ageFert = function (sex, age) {
    const pts = (FBDATA.balance.fertilityByAge || {})[sex];
    if (!pts || !pts.length) return 1;
    if (age <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (age <= pts[i][0]) {
        const a = pts[i - 1], b = pts[i];
        return a[1] + (b[1] - a[1]) * (age - a[0]) / (b[0] - a[0]);
      }
    }
    return pts[pts.length - 1][1];
  };

  /* ---------- station (social rank, 0–4) ----------
     0 lowborn · 1 freeholder · 2 gentry/burgher · 3 noble house · 4 royalty.
     Mirrors the player's tier ladder (tier 4+ all count as royalty). Marriage
     is gated on it: kin weigh a suit by the gap between the two houses.
     Characters from older saves carry no station — infer a coarse one. */
  /* Effective faith doctrine keeps spouse limits, accepted relations, and
     the costs/route for ending a marriage together. The old group balance
     table is only a compatibility fallback for a definition with no doctrine. */
  FB.marriageDoctrine = function (religionId, state) {
    const rel = FB.religionOf(religionId, state);
    let marriage = rel && rel.marriage;
    if (!marriage) {
      const g = FB.faithGroup(religionId, state);
      const wives = (FBDATA.balance.wivesByGroup || {})[g] || 1;
      const legacyKind = (FBDATA.faithDefaults.marriageByGroup || {})[g] || 'annulment';
      const legacyEnding = legacyKind === 'annulment'
        ? { kind:'annulment', direct:false, gold:15, piety:20,
          failurePiety:25, prestige:0, cooldownDays:360 }
        : { kind:legacyKind, direct:true,
          gold:legacyKind === 'sunder' ? 0 : 'dowry', piety:0,
          prestige:legacyKind === 'sunder' ? 5 : 0, cooldownDays:0 };
      marriage = {
        spouseLimit:{ m:wives, f:1 },
        divorce:legacyEnding,
        acceptedRelations:['same']
      };
    }
    const limits = marriage.spouseLimit || { m:1, f:1 };
    const ending = marriage.divorce || { kind:'annulment', direct:false };
    return {
      divorce:ending.kind === 'annulment' ? null : ending.kind,
      wives:Math.max(1, Math.floor(Number(limits.m) || 1)),
      spouseLimit:{
        m:Math.max(1, Math.floor(Number(limits.m) || 1)),
        f:Math.max(1, Math.floor(Number(limits.f) || 1))
      },
      acceptedRelations:(marriage.acceptedRelations || ['same']).slice(),
      kinship:cloneFaithValue(marriage.kinship || {}),
      end:cloneFaithValue(ending)
    };
  };

  FB.STATION_NAMES = ['Lowborn', 'Freeholder', 'Gentry', 'Noble', 'Royalty'];
  FB.stationName = function (station) {
    return FB.T(FB.STATION_NAMES[station] || '');
  };
  FB.stationOf = function (c) {
    if (c.station !== undefined && c.station !== null) return c.station;
    if (c.role === 'lord') return 3;
    if (c.role === 'notable' && c.dyn) return 3; // the lord’s house shares his name
    return 0;
  };
  FB.isUnfreeCharacter = function (state, c) {
    if (!c || !FB.socialStation.isLowborn(c, state)) return false;
    if (c.unfree === true) return true;
    if (!state || !state.player || !state.chars) return false;
    if (c.id === state.player.charId) return FB.station.isSerf(state.player, state);
    /* Legacy tier-0 saves predate personal bondage. Their generated and
       household kin shared the active serf tenure even though the character
       record had no marker. */
    if (FB.station.isSerf(state.player, state)) {
      if (c.role === 'parent' || c.role === 'grandparent' ||
          c.role === 'sibling' || c.role === 'spouse') return true;
      if (FB.isHouseholdCharacter && FB.isHouseholdCharacter(state, c.id)) {
        return true;
      }
    }
    return false;
  };
  FB.characterStationName = function (state, c) {
    const unfree = FB.isUnfreeCharacter(state, c);
    if (unfree &&
        FB.characterRankTitleSnapshot && FB.renderTitleSnapshot) {
      const title = FB.characterRankTitleSnapshot(state, c, 0, '');
      if (title) return FB.renderTitleSnapshot(title);
    }
    return unfree ? FB.T('{Term:serf}') : FB.stationName(FB.stationOf(c));
  };
  /* Political household heads keep authority over their own establishments.
     A generated local lord is recognized through the active role seat or the
     persisted character role after relocation; neither is a realm-succession
     ruler. Household systems use this shared guard instead of testing only the
     realm roster. Marriage and friendship do not make either kind manageable. */
  FB.isExternalHouseholdAuthority = function (state, value) {
    if (!state || !state.player || !state.chars) return false;
    const c = typeof value === 'string' ? state.chars[value] : value;
    if (!c || c.dead || c.id === state.player.charId) return false;
    if (c.role === 'lord' ||
        (state.roles && state.roles.lord === c.id)) return true;
    return !!(FB.isReigningRealmRuler &&
      FB.isReigningRealmRuler(state, c));
  };
  /* A relative declared to live elsewhere: the homeProvinceId of an authored
     court member or of a start family member. While that declared home is
     still theirs and is not the player's court, the spouse, child or
     grandchild stays in the tree and kinship but outside the household.
     Relatives without a declared home are unaffected. */
  const START_FAMILY_HOMES = new WeakMap();
  function declaredHomeId(state, c) {
    const line = c.royalLine;
    if (line && state.realms) {
      // A ruler start keeps its opening court as the player's realm.
      const r = state.realms[line.realmId] || (state.start && line.realmId === state.start.rulerRealmId ?
        state.realms.player : null), s = r && r.succession;
      const m = s && s.members && line.memberId && s.members[line.memberId];
      if (m) return m.homeProvinceId || null;
    }
    /* A ruler start retires its opening court record into the player's
       household, so its declared homes are read from the declaration. */
    const rid = state.start && state.start.rulerRealmId, prefix = 'ro_' + rid + '_authored_';
    if (rid && typeof c.id === 'string' && c.id.indexOf(prefix) === 0 && FB.campaignBookmark) {
      const def = (FB.campaignBookmark(state) || {}).realms;
      const realm = Array.isArray(def) && def.find(function (r) { return r && r.id === rid; });
      const court = realm && realm.royalCourt;
      if (!court || !Array.isArray(court.members)) return null;
      let homes = START_FAMILY_HOMES.get(court);
      if (!homes) {
        homes = Object.create(null);
        for (const m of court.members) {
          if (m && typeof m.id === 'string' && m.homeProvinceId) homes[prefix + m.id] = m.homeProvinceId;
        }
        START_FAMILY_HOMES.set(court, homes);
      }
      return homes[c.id] || null;
    }
    if (typeof c.id !== 'string' || c.id.indexOf('kin_') !== 0 || !FB.campaignStart) return null;
    const sc = FB.campaignStart(state), f = sc && sc.family;
    if (!f || !Array.isArray(f.members)) return null;
    let homes = START_FAMILY_HOMES.get(f);
    if (!homes) {
      homes = Object.create(null);
      for (const m of f.members) {
        if (m && typeof m.id === 'string' && m.homeProvinceId && m.actorId === undefined)
          homes['kin_' + sc.id + '_' + m.id] = m.homeProvinceId;
      }
      START_FAMILY_HOMES.set(f, homes);
    }
    return homes[c.id] || null;
  }
  FB.livesOutsideHousehold = function (state, value) {
    if (!state || !state.player || !state.chars) return false;
    const c = typeof value === 'string' ? state.chars[value] : value;
    if (!c || c.id === state.player.charId) return false;
    const home = declaredHomeId(state, c);
    return !!home && c.householdResidenceId === home && home !== state.player.provinceId;
  };
  /* Social standing, also for marriage and courts. A rank held without land
     counts here while it applies (FB.station.personalSubject). */
  FB.playerStation = function (state) {
    if ((FB.playerCardinal && FB.playerCardinal(state)) ||
        (FB.playerPope && FB.playerPope(state))) return 4;
    return FB.station.socialClass(FB.station.personalSubject(state), state);
  };

  /* Authoritative NPC residence. Household members and paid retainers remain
     at the household home while its head travels. A materialized royal child
     lives at their realm's current capital until marriage brings them into the
     player's household. Foreign notables remain in their saved county roster;
     an explicit homeProvinceId keeps relocated contacts such as rivals behind.
     A caller that has just asked FB.realmIdForRulerCharacter for this person
     passes that answer as knownRealmId, null for none, so that it is not asked
     again. Leave it out otherwise. */
  FB.characterResidence = function (state, c, knownRealmId) {
    if (!state || !state.player || !c) return null;
    const separate = FB.guardedPartyResidence && FB.guardedPartyResidence(state,c.id);
    if (separate) return separate;
    const exile = state.justice && state.justice.exiles && state.justice.exiles[c.id];
    if (exile && exile.endTurn > state.turn && exile.destination &&
        c.id !== state.player.charId) return exile.destination;
    /* A reigning spouse keeps the court and person at the realm's current
       capital; marriage never turns that sovereign household into a managed
       member of the player's permanent home. */
    const reigningId = knownRealmId !== undefined ? knownRealmId :
      FB.realmIdForRulerCharacter ? FB.realmIdForRulerCharacter(state, c) : null;
    if (reigningId) {
      const reigningRealm = state.realms[reigningId];
      if (reigningRealm && reigningRealm.capital && FB.world &&
          FB.world.byId[reigningRealm.capital]) return reigningRealm.capital;
    }
    const abbey = FB.abbeyResidenceHouse && FB.abbeyResidenceHouse(state, c.id);
    if (abbey) return abbey.provinceId;
    if (c.householdResidenceId && FB.world && FB.world.byId[c.householdResidenceId]) return c.householdResidenceId;
    if (c.id === state.player.charId ||
        (FB.isHouseholdCharacter && FB.isHouseholdCharacter(state, c.id))) {
      return state.player.provinceId;
    }
    /* A living abdication can leave former household members at an explicit
       residence. Once they are outside the managed household, it outranks old
       royal-line provenance but not a sovereign ruler's live capital above. */
    if (c.homeProvinceId && FB.world && FB.world.byId[c.homeProvinceId]) {
      return c.homeProvinceId;
    }
    if (c.royalLine && state.realms) {
      const royalRealm = state.realms[c.royalLine.realmId];
      if (royalRealm && royalRealm.capital && FB.world &&
          FB.world.byId[royalRealm.capital]) return royalRealm.capital;
    }
    if (state.provChars) {
      const cached = CHARACTER_RESIDENCE_CACHE &&
        CHARACTER_RESIDENCE_CACHE.get(c);
      if (cached && Array.isArray(state.provChars[cached]) &&
          state.provChars[cached].indexOf(c.id) >= 0) return cached;
      for (const pid in state.provChars) {
        if (Array.isArray(state.provChars[pid]) &&
            state.provChars[pid].indexOf(c.id) >= 0) {
          if (CHARACTER_RESIDENCE_CACHE) {
            CHARACTER_RESIDENCE_CACHE.set(c, pid);
          }
          return pid;
        }
      }
    }
    return state.player.provinceId;
  };

  /* Compatibility name retained for cards and mods that asked where a
     character was based before residence became mechanically authoritative. */
  FB.homeOf = function (state, c) {
    return FB.characterResidence(state, c);
  };

  FB.characterLocation = function (state, c) {
    if (!c) return null;
    const named = FB.householdParties && FB.householdParties.journeys;
    const carried = named && named.location(state, c.id);
    if (carried) return carried;
    if (c.id === state.player.charId && state.player.travel) {
      const place = FB.travelLocation(state); return place && place.id;
    }
    return FB.characterResidence(state, c);
  };

  FB.inheritTraits = function (father, mother) {
    const traits = [];
    const parents = [father, mother].filter(Boolean);
    for (const p of parents) {
      for (const id of p.traits) {
        const t = FBDATA.traits[id];
        if (t && t.inherit && FB.systemContentEnabled(FB.state, t, { character:p }) && FB.chance(t.inherit) && traits.indexOf(id) < 0) traits.push(id);
      }
    }
    if (FB.chance(0.02)) traits.push('genius');
    return traits.slice(0, 3);
  };

  FB.portrait = function (c, year) {
    const a = FB.ageOf(c, year);
    if (a < 3) return '👶';
    if (a < 13) return c.sex === 'f' ? '👧' : '👦';
    if (a < 30) return c.sex === 'f' ? '👩' : '🧑';
    if (a < 50) return c.sex === 'f' ? '👩' : '🧔';
    return c.sex === 'f' ? '👵' : '👴';
  };

  FB.fullName = function (c) {
    const surname = Object.prototype.hasOwnProperty.call(c, 'byname') ? c.byname : c.dyn;
    /* A house without a recorded name is called after its founder, and some
       names already end in the surname or in a form of it (Theodoric I of the
       house Theodoric, Harold Godwinson of the house Godwin): none is said
       twice. */
    if (!surname) return c.name;
    const plain = ' ' + FB.unnumberedName(c.name);
    if (plain.slice(-surname.length - 1) === ' ' + surname ||
        plain.slice(plain.lastIndexOf(' ')).indexOf(' ' + surname) === 0) return c.name;
    return c.name + ' ' + surname;
  };
  /* A name without the number that sets a ruler apart from namesakes:
     Valentinian III is Valentinian. A number is never part of a house name. */
  FB.unnumberedName = function (name) {
    return String(name || '').replace(/(\S) [IVXLC]+$/, '$1');
  };

  /* Patronyms describe a person while dyn remains the stable house identity
     used by succession and heraldry. Old saves repair deterministically from
     recorded fathers; no ancestor or RNG state is invented here. */
  FB.ensureCharacterBynames = function (state) {
    if (!state || !state.chars) return;
    for (const id in state.chars) {
      const c = state.chars[id];
      if (!c || Object.prototype.hasOwnProperty.call(c, 'byname') ||
          FB.cultureOf(c.culture).dyn !== 'patronym') continue;
      const father = c.fatherId && state.chars[c.fatherId];
      if (father) c.byname = FB.patronym(father.name, c.sex);
    }
  };

  /* ---------- family index ----------
     The Self/Kin panel rebuilds on every UI refresh, and refresh runs on the
     day ticker. Each walker below used to scan the whole character map once
     per relative, so the panel paid roughly twenty-five scans a tick. Eager
     royal courts multiply that map several times over without adding a single
     relative of the player's, so the scans are folded into one indexed pass.

     The index is derived, never serialized, and rebuilt whenever the day turns
     or a family link moves. Keying on the turn as well as the explicit stamp
     means a writer that forgets to call FB.touchFamily costs a card that is
     stale until tomorrow, not one that is wrong forever. */
  let familyStamp = 0;
  let familyIndex = null;

  FB.touchFamily = function () {
    familyStamp++;
    familyIndex = null;
  };

  /* Retained UI can compare this derived revision without rebuilding the
     family walk on every live day. Relationship writers already invalidate
     the index through touchFamily; the revision is process-local and is
     never serialized. */
  FB.familyRevision = function () {
    return familyStamp;
  };

  function familyIndexOf(state) {
    if (familyIndex && familyIndex.state === state &&
        familyIndex.stamp === familyStamp &&
        familyIndex.turn === state.turn) return familyIndex;
    const children = Object.create(null);
    const familyParents = Object.create(null);
    const spouses = Object.create(null);
    const betrotheds = Object.create(null);
    const stepchildren = Object.create(null);
    function push(map, key, value) {
      if (map[key]) map[key].push(value);
      else map[key] = [value];
    }
    for (const id in state.chars) {
      const c = state.chars[id];
      if (!c) continue;
      if (c.fatherId) {
        push(children, c.fatherId, c.id);
        push(familyParents, c.id, c.fatherId);
      }
      if (c.motherId && c.motherId !== c.fatherId) {
        push(children, c.motherId, c.id);
        push(familyParents, c.id, c.motherId);
      }
      for (const childId of (c.childrenIds || [])) {
        push(familyParents, childId, c.id);
      }
      if (!c.dead && c.spouseId) push(spouses, c.spouseId, c.id);
      if (!c.dead && c.betrothedId) push(betrotheds, c.betrothedId, c.id);
      if (Array.isArray(c.stepParentIds)) {
        for (const parentId of c.stepParentIds) push(stepchildren, parentId, c.id);
      }
    }
    familyIndex = {
      state:state, stamp:familyStamp, turn:state.turn,
      children:children, familyParents:familyParents,
      spouses:spouses, betrotheds:betrotheds,
      stepchildren:stepchildren, kin:null, familyTree:null
    };
    return familyIndex;
  }

  /* Ids whose spouseId points at cid. Callers re-check the link and the life
     of each one, so the index stays a candidate list rather than an answer. */
  FB.spouseLinksTo = function (state, cid) {
    if (!state || !state.chars || !cid) return [];
    return familyIndexOf(state).spouses[cid] || [];
  };

  /* Annual candidate sweeps need every reverse spouse link, not one lookup.
     Expose the derived map without also building the player-kin snapshot. */
  FB.spouseLinksSnapshot = function (state) {
    if (!state || !state.chars) return Object.create(null);
    return familyIndexOf(state).spouses;
  };

  /* Death cleanup and yearly family systems need the reverse relationship
     maps and grouped kin. Expose a read-only same-tick snapshot so the sweep
     can keep using one indexed pass even though each death invalidates the
     live cache. */
  FB.familyLinksSnapshot = function (state) {
    const index = familyIndexOf(state);
    const kin = FB.kinOf(state);
    return {
      spouses:index.spouses,
      betrotheds:index.betrotheds,
      kin:kin,
      kinById:kin.byId
    };
  };

  /* ---------- kinship ----------
     The family tree hangs off fatherId/motherId (set for every birth) and
     childrenIds (also covers adopted children). Dead chars stay in the tree —
     the Kin tab marks them with †. */
  function parentsOf(state, c) {
    const out = [];
    if (c.fatherId && state.chars[c.fatherId]) out.push(state.chars[c.fatherId]);
    if (c.motherId && state.chars[c.motherId]) out.push(state.chars[c.motherId]);
    return out;
  }
  function childrenOf(state, c) {
    const out = [], seen = {};
    for (const id of (c.childrenIds || [])) {
      const k = state.chars[id];
      if (k && !seen[id]) { seen[id] = 1; out.push(k); }
    }
    /* childrenIds is the adoption-aware list, but a birth writes fatherId and
       motherId first. The reconciliation below is deliberately kept - deleting
       it in favour of trusting childrenIds would make any writer that sets a
       parent without pushing the back-link silently lose kin. The index only
       removes the per-relative scan it used to cost. */
    const byParent = familyIndexOf(state).children[c.id];
    for (const id of (byParent || [])) {
      const k = state.chars[id];
      if (k && !seen[id]) { seen[id] = 1; out.push(k); }
    }
    return out;
  }
  function familyParentsOf(state, c) {
    const out = [], seen = {};
    const ids = familyIndexOf(state).familyParents[c.id] || [];
    for (const id of ids) {
      const parent = state.chars[id];
      if (parent && !seen[id]) {
        seen[id] = 1;
        out.push(parent);
      }
    }
    return out;
  }

  function legacyRoleSibling(state, me, other) {
    const player = state && state.player || {};
    return !!(me && other && me.id === player.charId &&
      player.familyParentMigration !== 1 &&
      (Number(state.generation) || 1) <= 1 &&
      (!player.houseFounderId || player.houseFounderId === me.id) &&
      !parentsOf(state, me).length && other.role === 'sibling' &&
      me.dyn && other.dyn === me.dyn);
  }

  /* One non-mutating vocabulary for marriage blood gates. Full characters
     use their recorded parents; compact royal courts may supply the same
     answer through world.js. Cousins are named because ordinary marriage
     permits them, while every closer degree remains barred unless a caller
     deliberately opens the exceptional sibling route. */
  FB.kinshipDegreeSnapshot = function (state, a, b) {
    if (!state || !state.chars || !a || !b) return 'unrelated';
    if (a.id === b.id) return 'self';
    function ids(c) {
      const out = [];
      if (c.fatherId) out.push(c.fatherId);
      if (c.motherId && c.motherId !== c.fatherId) out.push(c.motherId);
      return out;
    }
    function childOf(parent, child) {
      return !!(parent && child &&
        ((parent.childrenIds || []).indexOf(child.id) >= 0 ||
          child.fatherId === parent.id || child.motherId === parent.id));
    }
    if (childOf(a, b) || childOf(b, a)) return 'parent_child';
    const ap = ids(a), bp = ids(b);
    const shared = ap.filter(function (id) { return bp.indexOf(id) >= 0; });
    if (shared.length) {
      const bothRecorded = !!(a.fatherId && a.motherId &&
        b.fatherId && b.motherId);
      return bothRecorded && shared.length >= 2 ? 'full_sibling' : 'half_sibling';
    }
    function ancestry(c) {
      const out = {};
      let frontier = ids(c);
      for (let depth = 1; depth <= 2; depth++) {
        const next = [];
        for (let i = 0; i < frontier.length; i++) {
          const id = frontier[i];
          if (out[id] !== undefined && out[id] <= depth) continue;
          out[id] = depth;
          const parent = state.chars[id];
          if (parent) next.push.apply(next, ids(parent));
        }
        frontier = next;
      }
      return out;
    }
    const aa = ancestry(a), ba = ancestry(b);
    if (aa[b.id] === 2 || ba[a.id] === 2) return 'grandparent';
    let nearest = 99;
    for (const id in aa) {
      if (ba[id] !== undefined) nearest = Math.min(nearest, aa[id] + ba[id]);
    }
    if (nearest === 3) return 'avuncular';
    if (nearest === 4) return 'cousin';
    if (FB.royalKinshipDegreeSnapshot) {
      const royal = FB.royalKinshipDegreeSnapshot(state, a, b);
      if (royal && royal !== 'unrelated') return royal;
    }
    /* First-generation saves predate parent ids for generated siblings. */
    const me = state.player && state.chars[state.player.charId];
    const other = me && (a.id === me.id ? b : (b.id === me.id ? a : null));
    if (legacyRoleSibling(state, me, other)) {
      return 'full_sibling';
    }
    return 'unrelated';
  };

  FB.closeMarriageKinSnapshot = function (state, a, b) {
    const degree = FB.kinshipDegreeSnapshot(state, a, b);
    return ['self','parent_child','grandparent','full_sibling',
      'half_sibling','avuncular'].indexOf(degree) >= 0;
  };
  function siblingsOf(state, c) {
    const out = [], seen = {};
    const ps = parentsOf(state, c);
    for (const p of ps) {
      for (const k of childrenOf(state, p)) {
        if (k.id !== c.id && !seen[k.id]) { seen[k.id] = 1; out.push(k); }
      }
    }
    const player = state.player || {};
    if (!ps.length && c.id === player.charId) {
      // first-generation kin of old saves: no recorded parents, only role + house
      for (const id in state.chars) {
        const k = state.chars[id];
        if (k.id !== c.id && !seen[k.id] &&
            legacyRoleSibling(state, c, k)) {
          seen[k.id] = 1; out.push(k);
        }
      }
    }
    return out;
  }
  /* raw blood-line walkers, for views that draw the tree itself */
  FB.parentsOf = parentsOf;
  FB.childrenOf = childrenOf;
  FB.siblingsOf = siblingsOf;

  /* Generational depth of a character inside the recorded tree: 1 with no
     recorded parents, +1 per ancestor link (father preferred). Only relative
     differences matter — succession uses them to tell a child's inheritance
     from a sibling's. The seen set ends the walk on any cycle in a corrupt
     save. */
  // Compare generations within the founding family, never the unrelated
  // spouse's ancestry. Child lists also recover adoption and older missing links.
  FB.houseLineDepthOf = function (state, c) {
    const founder = state.player && state.chars[state.player.houseFounderId];
    if (!founder || !c) return null;
    const ancestors = [{ c:founder, depth:1 }], seenAncestors = {};
    seenAncestors[founder.id] = true;
    for (let i = 0; i < ancestors.length; i++) {
      const root = ancestors[i], queue = [root], seen = {};
      seen[root.c.id] = true;
      for (let j = 0; j < queue.length; j++) {
        const row = queue[j];
        if (row.c.id === c.id) return Math.max(1, row.depth);
        for (const child of childrenOf(state, row.c)) {
          if (seen[child.id]) continue;
          seen[child.id] = true;
          queue.push({ c:child, depth:row.depth + 1 });
        }
      }
      for (const parent of familyParentsOf(state, root.c)) {
        if (seenAncestors[parent.id]) continue;
        seenAncestors[parent.id] = true;
        ancestors.push({ c:parent, depth:root.depth - 1 });
      }
    }
    return null;
  };

  FB.lineDepthOf = function (state, c) {
    let depth = 1, cur = c;
    const seen = {};
    while (cur) {
      if (seen[cur.id]) break;
      seen[cur.id] = true;
      const parent = (cur.fatherId && state.chars[cur.fatherId]) ||
        (cur.motherId && state.chars[cur.motherId]);
      if (!parent) break;
      depth++;
      cur = parent;
    }
    return depth;
  };

  /* Every blood or adopted relative in the recorded player family tree.
     Begin with each recorded ancestor (including the player), then walk only
     downward through that ancestor's descendants. This reaches distant
     cousins and arbitrarily deep collateral branches without crossing from a
     child into their unrelated other parent's family. The distance is the
     shortest parent/child path and supplies a stable nearest-first order for
     systems, such as succession, that append the wider tree after named close
     relationships. */
  FB.familyTreeMembers = function (state) {
    if (!state || !state.player || !state.chars) return [];
    const index = familyIndexOf(state);
    if (index.familyTree && index.familyTree.playerId === state.player.charId) {
      return index.familyTree.value;
    }
    const me = state.chars[state.player.charId];
    if (!me) return [];
    const ancestors = [];
    const ancestorQueue = [{ c:me, depth:0 }];
    const ancestorSeen = {};
    const members = {};

    function remember(c, distance) {
      if (!c || c.id === me.id) return;
      const prior = members[c.id];
      if (!prior || distance < prior.distance) {
        members[c.id] = { c:c, distance:distance };
      }
    }
    function descend(root, rootDistance) {
      const queue = [{ c:root, distance:rootDistance }];
      const seen = {};
      for (let i = 0; i < queue.length; i++) {
        const row = queue[i];
        if (!row.c || (seen[row.c.id] !== undefined &&
            seen[row.c.id] <= row.distance)) continue;
        seen[row.c.id] = row.distance;
        remember(row.c, row.distance);
        for (const child of childrenOf(state, row.c)) {
          queue.push({ c:child, distance:row.distance + 1 });
        }
      }
    }

    for (let i = 0; i < ancestorQueue.length; i++) {
      const row = ancestorQueue[i];
      if (!row.c || ancestorSeen[row.c.id] !== undefined) continue;
      ancestorSeen[row.c.id] = row.depth;
      ancestors.push(row);
      remember(row.c, row.depth);
      for (const parent of familyParentsOf(state, row.c)) {
        ancestorQueue.push({ c:parent, depth:row.depth + 1 });
      }
    }
    for (const ancestor of ancestors) descend(ancestor.c, ancestor.depth);

    /* First-generation saves can identify siblings by role and house without
       parent records. Keep their complete descendant branches connected to
       the same legacy family tree. */
    if (!familyParentsOf(state, me).length) {
      for (const sibling of siblingsOf(state, me)) descend(sibling, 2);
    }

    const value = Object.keys(members).map(function (id) {
      return members[id];
    }).sort(function (a, b) {
      if (a.distance !== b.distance) return a.distance - b.distance;
      const aSex = a.c.sex === 'm' ? 0 : (a.c.sex === 'f' ? 1 : 2);
      const bSex = b.c.sex === 'm' ? 0 : (b.c.sex === 'f' ? 1 : 2);
      if (aSex !== bSex) return aSex - bSex;
      const aBorn = Number(a.c.born) || 0;
      const bBorn = Number(b.c.born) || 0;
      if (aBorn !== bBorn) return aBorn - bBorn;
      return a.c.id < b.c.id ? -1 : (a.c.id > b.c.id ? 1 : 0);
    });
    index.familyTree = { playerId:state.player.charId, value:value };
    return value;
  };

  FB.stepchildrenOf = function (state, c) {
    const out = [];
    if (!state || !state.chars || !c) return out;
    const ids = familyIndexOf(state).stepchildren[c.id];
    for (const id of (ids || [])) {
      const child = state.chars[id];
      if (child) out.push(child);
    }
    return out;
  };

  FB.addStepRelation = function (state, stepParent, child) {
    if (!state || !stepParent || !child || stepParent.id === child.id ||
        child.fatherId === stepParent.id || child.motherId === stepParent.id) {
      return false;
    }
    child.stepParentIds = Array.isArray(child.stepParentIds)
      ? child.stepParentIds : [];
    if (child.stepParentIds.indexOf(stepParent.id) >= 0) return false;
    child.stepParentIds.push(stepParent.id);
    FB.touchFamily();
    return true;
  };

  FB.recordStepfamily = function (state, stepParent, spouse) {
    if (!state || !stepParent || !spouse) return [];
    if (FB.materializeRoyalStepchildren) {
      FB.materializeRoyalStepchildren(state, spouse);
    }
    const out = [];
    for (const child of childrenOf(state, spouse)) {
      if (child.fatherId === stepParent.id ||
          child.motherId === stepParent.id) continue;
      FB.addStepRelation(state, stepParent, child);
      out.push(child);
    }
    return out;
  };

  FB.ensureStepRelations = function (state) {
    if (!state || !state.chars || !state.player) return;
    for (const id in state.chars) {
      const c = state.chars[id];
      if (!c || !Array.isArray(c.stepParentIds)) continue;
      const clean = [];
      for (const parentId of c.stepParentIds) {
        if (!state.chars[parentId] || parentId === c.id ||
            c.fatherId === parentId || c.motherId === parentId ||
            clean.indexOf(parentId) >= 0) continue;
        clean.push(parentId);
      }
      if (clean.length) c.stepParentIds = clean;
      else delete c.stepParentIds;
    }
    const me = state.chars[state.player.charId];
    if (!me) return;
    const spouses = FB.spousesOf ? FB.spousesOf(state, me) :
      (me.spouseId && state.chars[me.spouseId]
        ? [state.chars[me.spouseId]] : []);
    for (const spouse of spouses) {
      FB.recordStepfamily(state, me, spouse);
      FB.recordStepfamily(state, spouse, me);
    }
  };

  /* Relationship to the current protagonist, independent of life or marital
     status. Callers layer those residence gates on top so the same rule can
     drive household membership, character actions, and relationship text. */
  FB.playerDescendantKind = function (state, cid) {
    if (!state || !state.player || !state.chars) return null;
    const me = state.chars[state.player.charId];
    const c = state.chars[cid];
    if (!me || !c || c.id === me.id) return null;
    function directChildOf(parent, child) {
      return !!(parent && child &&
        ((parent.childrenIds || []).indexOf(child.id) >= 0 ||
          child.fatherId === parent.id || child.motherId === parent.id));
    }
    if (directChildOf(me, c)) return 'child';
    function through(parent) { return directChildOf(me, parent) && directChildOf(parent, c); }
    for (const id of (me.childrenIds || [])) if (through(state.chars[id])) return 'grandchild';
    return through(c.fatherId && state.chars[c.fatherId]) ||
      through(c.motherId && state.chars[c.motherId]) ? 'grandchild' : null;
  };

  /* Sibling of the protagonist by recorded parentage, with the same fallback
     siblingsOf uses for first-generation kin of old saves (no recorded
     parents, only role + house). House membership follows the dynasty: a
     maternal half-sibling of another house is kin, not manageable kin. */
  function siblingOfPlayer(state, me, c) {
    if (!me || !c || c.id === me.id) return false;
    if (me.dyn && c.dyn !== me.dyn) return false;
    const ps = parentsOf(state, me);
    if (ps.length) {
      for (const p of ps) {
        if ((p.childrenIds || []).indexOf(c.id) >= 0) return true;
        if (c.fatherId === p.id || c.motherId === p.id) return true;
      }
      return false;
    }
    return legacyRoleSibling(state, me, c);
  }

  /* The explicit manageable-kin rule. A relative the player may put to work
     is a LIVING sibling of the protagonist who
       - shares the protagonist's dynasty (house membership, not mere kinship),
       - is NOT a reigning realm ruler,
       - is NOT established above freeholder (FB.stationOf >= 2), a lord or
         notable, and has no royal-line identity of their own,
       - is NOT vowed to the faith: no monastic or priestly career
         (the vow IS the monk/priest profession record),
       - has NO living spouse (checked in both link directions, as in
         FB.isHouseholdCharacter, because polygynous wives point to the
         husband while only his first wife is stored on him), and
       - is RESIDENT: FB.characterResidence places them at the household home.
     Married-away, landed, vowed, ruling, or absent siblings stay visible kin
     but manage their own affairs. kinManageability returns 'manageable' when
     every test passes, otherwise a blocker key; FB.manageableKinKind maps
     that to the 'sibling'/null shape playerDescendantKind callers expect.
     Labor-only kin join career/equipment agency without household membership.
     A sibling retained from a predecessor's resident family instead keeps
     ordinary household dependency, regardless of inherited courtesy station. */
  function kinManageability(state, cid) {
    if (!state || !state.player || !state.chars) return 'not-sibling';
    const me = state.chars[state.player.charId];
    const c = state.chars[cid];
    if (!me || !c || !siblingOfPlayer(state, me, c)) return 'not-sibling';
    if (c.dead) return 'dead';
    if (FB.isInheritedHouseholdMember &&
        FB.isInheritedHouseholdMember(state, cid)) return 'manageable';
    const spouse = c.spouseId && state.chars[c.spouseId];
    if (spouse && !spouse.dead) return 'married';
    const reverseSpouses = FB.spouseLinksTo(state, c.id);
    for (let i = 0; i < reverseSpouses.length; i++) {
      const other = state.chars[reverseSpouses[i]];
      if (other && !other.dead && other.spouseId === c.id) return 'married';
    }
    if (FB.isReigningRealmRuler && FB.isReigningRealmRuler(state, c)) {
      return 'reigning';
    }
    if (FB.socialStation.isGentle(c, state) || c.role === 'lord' || c.role === 'notable' ||
        c.royalLine) return 'landed';
    if (c.abbeyVows || (c.career &&
        FB.professionHasRole(c.career.profession, ['cloister', 'clergy']))) return 'vowed';
    if (FB.characterResidence(state, c) !== state.player.provinceId) {
      return 'away';
    }
    return 'manageable';
  }

  FB.manageableKinKind = function (state, cid) {
    return kinManageability(state, cid) === 'manageable' ? 'sibling' : null;
  };

  /* Why a sibling stays independent: 'married' | 'reigning' | 'landed' |
     'vowed' | 'away'. Null when the sibling is manageable, dead, or not a
     sibling at all — callers only ask about known living siblings. */
  FB.manageableKinBlocker = function (state, cid) {
    const result = kinManageability(state, cid);
    return (result === 'manageable' || result === 'not-sibling' ||
      result === 'dead') ? null : result;
  };

  /* The player's living and dead kin, grouped by closeness. Each group is a
     list of {c, rel}; byId maps charId → rel for news and death notices.
     Memoized on the family index: the answer is rebuilt when the day turns or
     a family link moves, not once per panel render. Treat the result as
     read-only - callers share one object for the life of the stamp. */
  FB.kinOf = function (state) {
    const index = familyIndexOf(state);
    if (index.kin && index.kin.playerId === state.player.charId) {
      return index.kin.value;
    }
    const value = buildKin(state);
    index.kin = { playerId:state.player.charId, value:value };
    return value;
  };

  function buildKin(state) {
    const me = state.chars[state.player.charId];
    const seen = {}, byId = {};
    seen[me.id] = 1;
    function grp(list, relFn) {
      const out = [];
      for (const c of list) {
        if (!c || seen[c.id]) continue;
        seen[c.id] = 1;
        const rel = typeof relFn === 'function' ? relFn(c) : relFn;
        out.push({ c: c, rel: rel });
        byId[c.id] = rel;
      }
      return out;
    }
    function bySex(m, f) { return function (c) { return c.sex === 'f' ? f : m; }; }
    const parents = grp(parentsOf(state, me), bySex('Father', 'Mother'));
    let list = [];
    for (const p of parents) list = list.concat(parentsOf(state, p.c));
    const grandparents = grp(list, bySex('Grandfather', 'Grandmother'));
    const siblings = grp(siblingsOf(state, me), bySex('Brother', 'Sister'));
    const children = grp(childrenOf(state, me), bySex('Son', 'Daughter'));
    const stepchildren = grp(FB.stepchildrenOf(state, me),
      bySex('Stepson', 'Stepdaughter'));
    list = [];
    for (const k of children) list = list.concat(childrenOf(state, k.c));
    const grandchildren = grp(list, bySex('Grandson', 'Granddaughter'));
    list = [];
    for (const sib of siblings) list = list.concat(childrenOf(state, sib.c));
    const niecesNephews = grp(list, bySex('Nephew', 'Niece'));
    list = [];
    for (const pa of parents) list = list.concat(siblingsOf(state, pa.c));
    const unclesAunts = grp(list, bySex('Uncle', 'Aunt'));
    list = [];
    for (const u of unclesAunts) list = list.concat(childrenOf(state, u.c));
    const cousins = grp(list, 'Cousin');
    return { parents: parents, grandparents: grandparents, siblings: siblings,
      children: children, stepchildren: stepchildren,
      grandchildren: grandchildren, niecesNephews: niecesNephews,
      unclesAunts: unclesAunts, cousins: cousins, byId: byId };
  }

  /* Total tracked player-family records, living and dead — the number that
     must stay inside the localStorage quota. Iterative walk from the player
     character over parent/spouse/child links; dead records accumulate in the
     tree, so they count. Runs once a year from kinLifeTick. */
  FB.familySize = function (state) {
    const chars = state.chars || {};
    const me = chars[state.player.charId];
    if (!me) return 0;
    const seen = {};
    const stack = [me];
    let n = 0;
    while (stack.length) {
      const c = stack.pop();
      if (!c || seen[c.id]) continue;
      seen[c.id] = 1;
      n++;
      const links = [c.fatherId, c.motherId, c.spouseId];
      for (const id of links) {
        if (id && chars[id] && !seen[id]) stack.push(chars[id]);
      }
      for (const cid of (c.childrenIds || [])) {
        if (chars[cid] && !seen[cid]) stack.push(chars[cid]);
      }
    }
    return n;
  };

  /* ---------- titles ---------- */
  /* The bare rank word for any tier ("Count", "Emira"...) through the
     lexicon (js/lexicon.js): era, government form, faith and culture, the
     most specific layer winning. No profession or clergy overrides. ctx may
     name the realm whose form applies and the culture; the player's own
     realm is the default for the player. */
  function rankTitleRecord(state, religionId, sex, tier, ctx) {
    return FB.lexicon.rank(state, tier, { faith:religionId, sex:sex === 'f' ? 'f' : 'm',
      realm:ctx && ctx.realm, culture:ctx && ctx.culture,
      viewer:ctx && ctx.viewer !== undefined ? ctx.viewer : null });
  }

  /* The office that names a realm's ruler before any rank word, such as
     Caliph, or null. The realm the player has ruled since the start keeps the
     office of its bookmark realm. */
  function rulerOfficeRecord(state, realm, religionId, sex, tier) {
    if (!realm) return null;
    const sourceId = realm.id === 'player' ? state.start && state.start.rulerRealmId : realm.id;
    return FB.lexicon.office(state, sourceId, tier, { faith:religionId,
      sex:sex === 'f' ? 'f' : 'm', viewer:null });
  }
  function playerOfficeRecord(state, me) {
    const realm = state.realms && state.realms.player;
    return realm && realm.alive && FB.station.isLanded(state.player, state)
      ? rulerOfficeRecord(state, realm, me.religion, me.sex, state.player.tier) : null;
  }

  function renderRankTitle(record) {
    return FB.lexicon.renderRank(record);
  }

  /* Snapshot fields naming where a rank word came from. titleLexicon is the
     lexicon source ('base', 'eras.late_antique', 'faiths.muslim',
     'risePaths.<id>' for a rise path, or 'religion.<id>' for a faith's own
     rankTitles property); titleReligion stays for faith sources so older
     readers keep their key. */
  function rankSnapshotFields(snap, rank) {
    snap.titleLexicon = rank.source;
    snap.titleReligion = rank.faithId || null;
    snap.titleSex = rank.sex;
    snap.tier = rank.tier;
    snap.word = rank.word;
    return snap;
  }

  function faithRoleRecord(state, religionId, profession, sex) {
    let path = null;
    if (FB.professionHasRole(profession, 'cloister')) {
      path = 'roles.monastic' + (sex === 'f' ? 'F' : 'M');
    } else if (FB.professionHasRole(profession, 'clergy')) {
      path = 'roles.priest' + (sex === 'f' ? 'F' : 'M');
    }
    if (!path) return null;
    const found = FB.faithValue(state, religionId, path);
    return found.value ? { path:path, sourceId:found.sourceId || religionId,
      word:found.value } : null;
  }

  function namedFaithRoleRecord(state, religionId, roleId) {
    const path = 'roles.' + roleId;
    const found = FB.faithValue(state, religionId, path);
    return found.value ? { path:path, sourceId:found.sourceId || religionId,
      word:found.value } : null;
  }

  function renderFaithRole(state, viewer, religionId, roleId, fallback) {
    const role = namedFaithRoleRecord(state, religionId, roleId);
    return role ? FB.faithDataText(state, viewer, religionId, role.path, {}) :
      FB.T(fallback);
  }

  function snapshotFaithRole(snapshot, state, religionId, roleId) {
    const role = namedFaithRoleRecord(state, religionId, roleId);
    if (!role) return false;
    snapshot.faithRolePath = role.path;
    snapshot.faithRoleReligion = role.sourceId;
    snapshot.faithRoleWord = role.word;
    return true;
  }

  FB.titleWordFor = function (state, tier) {
    const me = state.chars[state.player.charId];
    return renderRankTitle(rankTitleRecord(state, me.religion, me.sex, tier,
      { viewer:me }));
  };
  FB.titleFor = function (state) {
    const p = state.player;
    const me = state.chars[p.charId];
    if (FB.playerPope && FB.playerPope(state)) {
      return FB.religiousHeadTitle(state, me.religion);
    }
    if (FB.playerCardinal && FB.playerCardinal(state)) {
      return renderFaithRole(state, p.charId, me.religion,
        'cardinal', 'Cardinal');
    }
    const headed = FB.religionsHeadedBy(state, 'player');
    if (headed.length) return FB.religiousHeadTitle(state, headed[0]);
    if (FB.castellanyOf && FB.castellanyOf(state)) return FB.T('Castellan');
    if (FB.station.personalRank(state)) return FB.renderTitleSnapshot(FB.titleSnapshot(state));
    const office = playerOfficeRecord(state, me);
    if (office) return renderRankTitle(office);
    let t = FB.titleWordFor(state, p.tier);
    if (FB.playerAbbeyOnly && FB.playerAbbeyOnly(state)) return FB.abbeyTitle(FB.abbeyOf(state));
    if (!FB.station.isGentle(p, state) && p.profession && !FB.professionHasRole(p.profession, 'labor')) {
      const roleNames = {
        craft:'Craftsman', trading:'Merchant', arms:'Soldier'
      };
      const workRole = FB.professionRole(p.profession);
      const role = faithRoleRecord(state, me.religion, p.profession, me.sex);
      const localTitle = FB.religiousInstitutionCareerTitle && FB.religiousInstitutionCareerTitle(state, me, p.profession);
      if (localTitle) t = localTitle;
      else if (role) t = FB.faithDataText(state, p.charId, me.religion, role.path, {});
      else if (workRole && roleNames[workRole]) t = FB.T(roleNames[workRole]);
    }
    if (state.player.flags.bishop &&
        (!FB.playerBishopricOnly || FB.playerBishopricOnly(state))) {
      t = renderFaithRole(state, p.charId, me.religion,
        'bishop', 'Bishop');
    }
    else if (state.player.flags.chief_qadi) {
      t = renderFaithRole(state, p.charId, me.religion,
        'grandQadi', 'Grand Qadi');
    }
    else if (state.player.flags.abbot && FB.station.isGentry(p, state)) {
      t = renderFaithRole(state, p.charId, me.religion,
        me.sex === 'f' ? 'abbotF' : 'abbotM',
        me.sex === 'f' ? 'Abbess' : 'Abbot');
    }
    else if (state.player.flags.qadi && FB.station.isGentry(p, state)) {
      t = renderFaithRole(state, p.charId, me.religion, 'qadi', 'Qadi');
    }
    return t;
  };

  /* the player's landed style: "Count of Anjou", "Duke of Normandy",
     "King of England" — falls back to the bare rank when unlanded. A player
     without land who heads a following is shown by that role instead. A rank
     held without land names the person first; the screens add the role. */
  FB.styledTitle = function (state) {
    if (FB.station.personalRank(state)) return FB.householdTitle(state);
    const role = FB.mobile && FB.mobile.leaderRole ? FB.mobile.leaderRole(state) : null;
    return role ? FB.mobile.roleText(role) : FB.householdTitle(state);
  };
  /* The household's own rank, even while a leader's public role is shown.
     Saved titles keep using titleSnapshot. */
  FB.householdTitle = function (state) {
    return FB.renderTitleSnapshot(FB.titleSnapshot(state));
  };

  FB.titleSnapshot = function (state) {
    const p = state.player;
    const me = state.chars[p.charId];
    const rank = rankTitleRecord(state, me.religion, me.sex, p.tier, { viewer:me });
    let group = FB.faithGroup(me.religion, state) || FBDATA.faithDefaults.titleGroup;
    if (me.sex === 'f' && FBDATA.titles[group + '_f']) group += '_f';
    const snap = rankSnapshotFields({ group:group, religion:me.religion }, rank);
    if (FB.playerPope && FB.playerPope(state)) {
      snap.headReligion = me.religion;
      const head = FB.faithValue(state, me.religion, 'head.title');
      snap.headTitleReligion = head.sourceId || me.religion;
      snap.headTitle = head.value || 'Pope';
      return snap;
    }
    if (FB.playerCardinal && FB.playerCardinal(state)) {
      snap.special = 'cardinal';
      snapshotFaithRole(snap, state, me.religion, 'cardinal');
      return snap;
    }
    const headed = FB.religionsHeadedBy(state, 'player');
    if (headed.length) {
      const headReligion = headed[0];
      snap.headReligion = headReligion;
      const head = FB.faithValue(state, headReligion, 'head.title');
      snap.headTitleReligion = head.sourceId || headReligion;
      snap.headTitle = head.value;
      return snap;
    }
    const castellany = FB.castellanyOf && FB.castellanyOf(state);
    if (castellany) {
      snap.special = 'castellan';
      const castleCounty = FB.world && FB.world.byId[castellany.provinceId];
      snap.place = castleCounty ? castleCounty.name : castellany.provinceId;
      return snap;
    }
    const personal = personalRankSnapshot(state, me, group);
    if (personal) return personal;
    /* An office is not held "of" a place, so its snapshot names none. */
    const office = playerOfficeRecord(state, me);
    if (office) return rankSnapshotFields(snap, office);
    if (!FB.station.isGentle(p, state) && p.profession && !FB.professionHasRole(p.profession, 'labor')) {
      const role = faithRoleRecord(state, me.religion, p.profession, me.sex);
      const workRole = FB.professionRole(p.profession);
      const localRole = FB.religiousInstitutionCareerSource && FB.religiousInstitutionCareerSource(state, me, p.profession);
      if (localRole) {
        snap.institutionRoleProfile = localRole.profileId;
        snap.institutionRoleId = localRole.roleId;
        snap.institutionRoleWord = localRole.word;
      } else if (role) {
        snap.faithRolePath = role.path;
        snap.faithRoleReligion = role.sourceId;
        snap.faithRoleWord = role.word;
      } else if (workRole === 'craft' || workRole === 'trading' || workRole === 'arms') {
        /* The saved title word names the role's default career. */
        snap.special = FB.roleCareer(workRole);
      }
    }
    if (FB.playerAbbeyOnly && FB.playerAbbeyOnly(state)) {
      snap.special = 'abbess';
      snapshotFaithRole(snap, state, me.religion, 'abbotF');
      snap.place = FB.world.byId[FB.abbeyOf(state).provinceId].name;
    }
    else if (p.flags.bishop &&
        (!FB.playerBishopricOnly || FB.playerBishopricOnly(state))) {
      snap.special = 'bishop';
      snapshotFaithRole(snap, state, me.religion, 'bishop');
      const bishopric = FB.bishopricOf && FB.bishopricOf(state, me);
      const see = bishopric && FB.world && FB.world.byId[bishopric.seeProvinceId];
      if (see) snap.place = see.name;
    }
    else if (p.flags.chief_qadi) {
      snap.special = 'grand_qadi';
      snapshotFaithRole(snap, state, me.religion, 'grandQadi');
    } else if (p.flags.abbot && FB.station.isGentry(p, state)) {
      snap.special = me.sex === 'f' ? 'abbess' : 'abbot';
      snapshotFaithRole(snap, state, me.religion,
        me.sex === 'f' ? 'abbotF' : 'abbotM');
    } else if (p.flags.qadi && FB.station.isGentry(p, state)) {
      snap.special = 'qadi';
      snapshotFaithRole(snap, state, me.religion, 'qadi');
    }
    if (!snap.place && FB.station.isCount(p, state) && p.provs && p.provs.length) {
      const pr = FB.world && FB.world.byId[p.provs[0]];
      if (pr) snap.place = pr.name;
    } else if (FB.station.isDuke(p, state) && FB.playerDuchy) {
      const did = FB.playerDuchy(state);
      if (did && FBDATA.duchies[did]) snap.place = FBDATA.duchies[did].name;
    } else if (FB.station.isRoyal(p, state) && state.realms.player && state.realms.player.alive) {
      snap.place = FB.realmTitlePlace(state.realms.player);
    }
    return snap;
  };
  /* The title of a rank held without land (FB.station.personalRank): the
     start's authored title, such as an office, or the rank word of the
     person's own culture and faith in the era's ordinary government, never
     the command's or following's words. No place: the rank holds no land.
     null while no such rank applies. */
  function personalRankSnapshot(state, me, group) {
    const personal = FB.station.personalRank(state);
    if (!personal) return null;
    const rank = rankTitleRecord(state, me.religion, me.sex, personal.tier, {
      viewer:me, realm:{ formId:FB.station.personalSubject(state).formId } });
    const snap = rankSnapshotFields({ group:group, religion:me.religion }, rank);
    const scenario = FB.campaignStart ? FB.campaignStart(state) : null;
    const rule = scenario && scenario.landlessRank;
    if (rule && typeof rule.title === 'string' && rule.title) {
      snap.scenarioTitle = scenario.id;
      snap.scenarioWord = rule.title;
    }
    return snap;
  }
  FB.rankTitleSnapshot = function (state, tier, place) {
    const current = FB.titleSnapshot(state);
    const rank = rankTitleRecord(state, current.religion,
      current.titleSex || 'm', tier, { viewer:state.player.charId });
    const snap = rankSnapshotFields({ group:current.group,
      religion:current.religion }, rank);
    if (place) snap.place = place;
    return snap;
  };
  /* Character-facing rank snapshots cannot borrow the protagonist's sex or
     faith: the family tree may be describing a woman, a convert, or a foreign
     ruler several generations away from the current head. */
  FB.characterRankTitleSnapshot = function (state, c, tier, place) {
    if (!c) return null;
    const rank = rankTitleRecord(state, c.religion, c.sex, tier, { viewer:c });
    let group = FB.faithGroup(c.religion, state) || FBDATA.faithDefaults.titleGroup;
    if (c.sex === 'f' && FBDATA.titles[group + '_f']) group += '_f';
    const snap = rankSnapshotFields({ group:group, religion:c.religion }, rank);
    if (place) snap.place = place;
    return snap;
  };

  FB.realmTitlePlace = function (realm) {
    if (realm && realm.nameStyle) return realm.nameStyle.place || '';
    if (realm && FB.titleLevels.has(realm.titleKind, realm.titleId)) {
      return FB.titleLevels.table(realm.titleKind)[realm.titleId].name;
    }
    if (!realm || !realm.name) return '';
    return realm.name.replace(
      /^(?:County|Duchy|Kingdom|Empire|Realm) of\s+/i, '');
  };

  FB.realmRulerTitleSnapshot = function (state, realm, c) {
    if (!realm || !c) return null;
    const tier = FB.realmRank.tier(realm, state, 1);
    const office = rulerOfficeRecord(state, realm, c.religion, c.sex, tier);
    const snap = FB.characterRankTitleSnapshot(state, c, tier,
      office ? '' : FB.realmTitlePlace(realm));
    if (office) return rankSnapshotFields(snap, office);
    const role = FB.mobile && FB.mobile.realmRole ? FB.mobile.realmRole(state, realm.id) : null;
    if (role) snap.special = role.kind;
    return snap;
  };

  function copyTitleSnapshot(snapshot) {
    if (!snapshot) return null;
    const copy = {};
    for (const key in snapshot) {
      if (Object.prototype.hasOwnProperty.call(snapshot, key) &&
          snapshot[key] !== undefined) copy[key] = snapshot[key];
    }
    return copy;
  }

  /* A character owns their status history. Campaign peakTier is an end-screen
     statistic and cannot identify which life earned a crown. These additive,
     locale-neutral fields let deceased and retired relatives retain the exact
     highest ruling title the player actually saw them hold. */
  FB.noteCharacterStatus = function (state, c, statusTier, titleData) {
    if (!state || !c) return false;
    let changed = false;
    const tier = Number(statusTier);
    const priorTier = c.statusTier;
    if (FB.refineLifeRank && titleData) FB.refineLifeRank(state, c, titleData);
    if (priorTier !== undefined && isFinite(tier) && tier !== priorTier &&
        FB.noteLifeEvent) {
      const title = FB.station.above(priorTier, tier, state)
        ? FB.characterRankTitleSnapshot(state, c, priorTier,
          c.highestTitleData && c.highestTitleData.tier === priorTier ? c.highestTitleData.place : '')
        : titleData || FB.characterRankTitleSnapshot(state, c, tier, '');
      FB.noteLifeEvent(state, c.id, FB.station.above(priorTier, tier, state) ? 'loss' : 'rank', { title:{ $title:title } });
    }
    if (isFinite(tier)) {
      const nextTier = FB.clamp(Math.floor(tier), 0, 7);
      if (c.statusTier !== nextTier) {
        c.statusTier = nextTier;
        changed = true;
      }
    }
    let achieved = titleData && Number(titleData.tier);
    if (!isFinite(achieved) && isFinite(tier) && FB.station.isLanded(tier, state)) achieved = tier;
    if (!isFinite(achieved) || !FB.station.isLanded(achieved, state)) return changed;
    const snapshot = titleData || FB.characterRankTitleSnapshot(
      state, c, achieved, '');
    const former = c.highestTitleData;
    const formerTier = former ? Number(former.tier) : -1;
    if (!former || achieved > formerTier ||
        (achieved === formerTier && snapshot.place &&
          snapshot.place !== former.place)) {
      c.highestTitleData = copyTitleSnapshot(snapshot);
      changed = true;
    }
    return changed;
  };

  FB.playerStatusTitleSnapshot = function (state) {
    if (!state || !state.player || !state.chars) return null;
    const p = state.player;
    const c = state.chars[p.charId];
    if (!c) return null;
    const snap = FB.titleSnapshot(state);
    if (!FB.station.isLanded(p, state) || snap.place || snap.headReligion ||
        FB.station.personalRank(state)) return snap;
    let place = '';
    if (!FB.station.isDucal(p, state)) {
      const pid = FB.station.isCount(p, state) && p.provs && p.provs.length
        ? p.provs[0] : p.provinceId;
      const province = FB.world && FB.world.byId[pid];
      place = province ? province.name : '';
    } else if (FB.station.isDuke(p, state) && FB.playerDuchy) {
      const did = FB.playerDuchy(state);
      place = did && FBDATA.duchies[did] ? FBDATA.duchies[did].name : '';
    } else {
      place = FB.realmTitlePlace(state.realms && state.realms.player);
    }
    if (place) snap.place = place;
    return snap;
  };

  FB.notePlayerStatus = function (state, titleData) {
    if (!state || !state.player || !state.chars) return false;
    const c = state.chars[state.player.charId];
    if (!c) return false;
    return FB.noteCharacterStatus(state, c, state.player.tier,
      titleData || FB.playerStatusTitleSnapshot(state));
  };

  FB.ensureCharacterStatusHistory = function (state) {
    if (!state || !state.chars || !state.player) return;
    const legends = state.legends || [];
    for (let i = 0; i < legends.length; i++) {
      const legend = legends[i];
      const c = legend && state.chars[legend.id];
      if (!c || !legend.titleData) continue;
      FB.noteCharacterStatus(state, c, legend.titleData.tier,
        legend.titleData);
    }
    const current = state.chars[state.player.charId];
    const firstLifePeak = state.generation === 1 && current &&
      state.peakTitleData && Number(state.peakTitleData.tier) >= 3
      ? state.peakTitleData : null;
    if (current) FB.noteCharacterStatus(state, current, state.player.tier,
      firstLifePeak || FB.playerStatusTitleSnapshot(state));
  };
  FB.renderTitleSnapshot = function (snapshot) {
    if (!snapshot) return '';
    if (snapshot.headReligion) {
      const sourceId = snapshot.headTitleReligion || snapshot.headReligion;
      const rel = FB.faithExists(sourceId) ? FB.religionOf(sourceId) : null;
      const source = rel && rel.head && rel.head.title || snapshot.headTitle;
      if (source) {
        return FB.renderKey('religion.' + sourceId + '.head.title.default',
          { text: source }, {});
      }
    }
    const arr = FBDATA.titles[snapshot.group] || FBDATA.titles[FBDATA.faithDefaults.titleGroup];
    const index = FB.clamp(snapshot.tier || 0, 0, arr.length - 1);
    const specialWords = {
      craftsman: 'Craftsman', merchant: 'Merchant', soldier: 'Soldier',
      scholar: 'Scholar', monk: 'Monk', nun: 'Nun', imam: 'Imam', godi: 'Godi', priest: 'Priest',
      bishop: 'Bishop', cardinal: 'Cardinal', pope: 'Pope',
      grand_qadi: 'Grand Qadi', abbot: 'Abbot', abbess: 'Abbess', qadi: 'Qadi',
      castellan:'Castellan', commander:'Commander', leader:'Leader'
    };
    /* A start's own title for a rank held without land keeps its scenario owner. */
    const title = snapshot.scenarioTitle && snapshot.scenarioWord
      ? FB.renderKey('scenario.' + snapshot.scenarioTitle + '.landlessRank.title.default',
        { text:snapshot.scenarioWord }, {})
      : !snapshot.special && snapshot.institutionRoleProfile && snapshot.institutionRoleWord
      ? FB.renderKey('religiousInstitutionProfile.' + snapshot.institutionRoleProfile + '.roles.' +
        snapshot.institutionRoleId + '.name.default', { text:snapshot.institutionRoleWord }, {})
      : snapshot.faithRolePath && snapshot.faithRoleWord
      ? FB.renderKey('religion.' + snapshot.faithRoleReligion + '.' +
        snapshot.faithRolePath + '.default', { text:snapshot.faithRoleWord }, {})
      : snapshot.special && specialWords[snapshot.special]
      ? (snapshot.special === 'nun' ? FB.T('Nun') : FB.T(specialWords[snapshot.special]))
      : ((snapshot.titleLexicon || snapshot.titleReligion) && snapshot.word
        ? FB.renderKey(FB.lexicon.rankKey(snapshot.titleLexicon ||
          'faiths.' + snapshot.titleReligion, snapshot.titleSex, index),
          { text:snapshot.word }, {})
        : (snapshot.word ? FB.T(snapshot.word) :
        FB.renderKey('title.' + snapshot.group + '.' + index + '.default',
          { text: arr[index] }, {})));
    return snapshot.place ? FB.T('{title} of {place}', {
      title: title, place: snapshot.place
    }) : title;
  };

  /* An AI realm ruler's style: "Emir Yusuf", "High King Ragnarr". A religious
     head, an office (lexicons.offices) and the head of a mobile following come
     first; otherwise rank and sex select the lexicon's rank word. */
  function realmTemporalRankTitle(state, realm, sex) {
    const pr = FB.world && FB.world.byId[realm.capital];
    const stored = state && state.realms && state.realms[realm.id];
    const religionId = realm.religion ||
      (stored && FB.realmReligionId
        ? FB.realmReligionId(state, realm.id) : null) ||
      (pr ? pr.religion : FBDATA.faithDefaults.religion);
    return renderRankTitle(rankTitleRecord(state, religionId, sex,
      FB.realmRank.tier(realm, state, 3), { realm:realm.id,
        culture:realm.culture || (pr ? pr.culture : null) }));
  }

  FB.realmRankTitle = function (state, realm) {
    const headed = FB.religionsHeadedBy(state, realm.id);
    if (headed.length) return FB.religiousHeadTitle(state, headed[0]);
    const sex = realm.ruler && realm.ruler.sex === 'f' ? 'f' : 'm';
    const office = rulerOfficeRecord(state, realm, realm.religion ||
      FB.realmReligionId && FB.realmReligionId(state, realm.id), sex, FB.realmRank.tier(realm, state, 3));
    if (office) return renderRankTitle(office);
    /* The head of a following on the move has a role, not a landed rank. */
    const role = FB.mobile && FB.mobile.realmRole ? FB.mobile.realmRole(state, realm.id) : null;
    if (role) return role.kind === 'commander' ? FB.T('Commander') : FB.T('Leader');
    return realmTemporalRankTitle(state, realm, sex);
  };

  /* A court spouse shares the ruler's temporal rank; children use the
     historical English courtesy styles available without inventing a second,
     unsaved rank. Kings and emperors have princes/princesses, while the
     children of counts and dukes are lords/ladies. */
  FB.realmFamilyTitle = function (state, realm, character, role) {
    if (!realm || !character) return '';
    if (role === 'ruler') return FB.realmRankTitle(state, realm);
    if (role === 'consort') {
      return realmTemporalRankTitle(state, realm, character.sex);
    }
    const royal = FB.realmRank.isRoyal(realm, state);
    if (royal) return FB.T(character.sex === 'f' ? 'Princess' : 'Prince');
    return FB.T(character.sex === 'f' ? 'Lady' : 'Lord');
  };

  /* Life histories are presentation records, never simulated characters. All
     writes happen at committed event boundaries; readers do not repair state.
     Temporary kin and preserved lives have campaign-wide limits, including dead
     people. Only the played line grows with the number of lives actually played. */
  const LIFE_LIMITS = { family:128, familyEntries:8, preserved:50,
    preservedEntries:32, playedEntries:40 };
  FB.LIFE_HISTORY_LIMITS = Object.freeze(LIFE_LIMITS);
  const lifeMessages = {
    relocation:FB.msg('news.biography.relocation', 'Moved the household permanently to {place}.', {}),
    property:FB.msg('news.biography.property', 'Acquired a first freehold plot at {place}.', {}),
    enterprise:FB.msg('news.biography.enterprise', 'Acquired {asset} at {place}.', {}),
    tournament:FB.msg('news.biography.tournament', 'Won a competition at the games in {venue}.', {}),
    games_hosted:FB.msg('news.biography.games_hosted', 'Hosted games at {venue}.', {}),
    rank:FB.msg('news.biography.rank', 'Became {title}.', {}),
    accession:FB.msg('news.biography.accession', 'Acceded as {title}.', {}),
    loss:FB.msg('news.biography.loss', 'Lost the title of {title}.', {}),
    conquest:FB.msg('news.biography.conquest', 'Conquered {place}.', {}),
    battle:FB.msg('news.biography.battle', 'Their force of {men} soldiers won at {place}, against {enemyMen}.', {}),
    defeat:FB.msg('news.biography.defeat', 'Their force of {men} soldiers was defeated at {place}, against {enemyMen}.', {}),
    command:FB.msg('news.biography.command', 'Led {men} soldiers to victory at {place}, against {enemyMen}.', {}),
    command_defeat:FB.msg('news.biography.command_defeat', 'Led {men} soldiers in defeat at {place}, against {enemyMen}.', {}),
    foundation:FB.msg('news.biography.foundation', 'Established {foundation}.', {}),
    death:FB.msg('news.biography.death', 'Died at the age of {age}.', {}),
    death_cause:FB.msg('news.biography.death_cause', {
      forms: { select:'value', param:'cause', cases: {
        fever:'Died of fever at the age of {age}.',
        flux:'Died of the flux at the age of {age}.',
        chest:'Died of a chest sickness at the age of {age}.',
        accident:'Died after an accident at the age of {age}.',
        pestilence:'Died of pestilence at the age of {age}.',
        hunger:'Died after a season of hunger at the age of {age}.',
        other:'Died at the age of {age}.'
      } }
    }, {}),
    retirement:FB.msg('news.biography.retirement', 'Retired from leading the household.', {}),
    appointment:FB.msg('news.biography.appointment', 'Appointed as {office} in the household of {patron}.', {}),
    captivity:FB.msg('news.biography.captivity', 'Taken captive.', {}),
    exile:FB.msg('news.biography.exile', 'Sent into exile.', {})
  };
  const lifeWeights = { rank:80, accession:90, loss:85, conquest:70,
    relocation:110, property:110, enterprise:110,
    tournament:45, games_hosted:40,
    battle:30, defeat:30, command:30, command_defeat:30,
    foundation:90, death:100, death_cause:100, retirement:95,
    appointment:65, captivity:65, exile:75 };
  const lifeIndexes = new WeakMap();
  const lifeKinIndexes = new WeakMap();
  const lifeRestoring = new WeakSet();
  FB.suspendLifeHistories = function (state) { lifeRestoring.add(state); };
  function lifeArchive(state) {
    const archive = state && state.lifeHistories;
    return archive && archive.v === 1 && archive.people &&
      typeof archive.people === 'object' && !Array.isArray(archive.people) ? archive : null;
  }
  function lifeIndex(archive) {
    let index = lifeIndexes.get(archive);
    if (!index) {
      index = { family:[], preserved:[] };
      Object.keys(archive.people).forEach(function (id) {
        const record = archive.people[id];
        if (!record || !record.identity || !Array.isArray(record.entries) || record.played) return;
        (record.preserved ? index.preserved : index.family).push(id);
      });
      lifeIndexes.set(archive, index);
    }
    return index;
  }
  function lifeKin(state) {
    const head = state.player && state.player.charId;
    const revision = FB.familyRevision();
    let index = lifeKinIndexes.get(state);
    if (index && index.head === head && index.revision === revision) return index.ids;
    const ids = Object.create(null);
    const me = state.chars && state.chars[head];
    if (me) {
      ids[head] = true;
      const kin = FB.kinOf(state);
      ['parents', 'grandparents', 'siblings', 'children', 'grandchildren'].forEach(function (group) {
        (kin[group] || []).forEach(function (row) { ids[row.c.id] = true; });
      });
      (FB.spousesSnapshot ? FB.spousesSnapshot(state, me) : []).forEach(function (c) { ids[c.id] = true; });
    }
    lifeKinIndexes.set(state, { head:head, revision:revision, ids:ids });
    return ids;
  }
  function lifeIdentity(c) {
    // Save's ordinary character compactor must not strip this detached id.
    const identity = { lifeIdentity:true };
    ['id', 'name', 'byname', 'dyn', 'sex', 'culture', 'religion', 'born', 'died',
      'deathCause',
      'dead', 'station', 'portraitName', 'portraitProfile', 'health',
      'highestTitleData'].forEach(function (key) {
      if (c[key] !== undefined) identity[key] = FB.messageParams({ value:c[key] }).value;
    });
    identity.traits = (c.traits || []).slice(0, 24);
    if (c.career && c.career.profession) identity.career = { profession:c.career.profession };
    return identity;
  }
  function lifeClose(state, c) {
    const me = state.chars[state.player.charId];
    if (!me || !c) return false;
    if (c.id === me.id || c.spouseId === me.id || me.spouseId === c.id) return true;
    function child(parent, person) {
      return !!(parent && person && (person.fatherId === parent.id ||
        person.motherId === parent.id || (parent.childrenIds || []).indexOf(person.id) >= 0));
    }
    if (child(me, c) || child(c, me)) return true;
    const mine = [state.chars[me.fatherId], state.chars[me.motherId]];
    const theirs = [state.chars[c.fatherId], state.chars[c.motherId]];
    for (const parent of mine) if (child(parent, c) || child(c, parent)) return true;
    for (const parent of theirs) if (child(parent, me) || child(me, parent)) return true;
    // Adoption can leave parentage only on the adopter's childrenIds. The
    // indexed fallback is reserved for our house; unrelated court mortality
    // must not rebuild the world's family graph for each dying stranger.
    return !!(me.dyn && c.dyn === me.dyn && lifeKin(state)[c.id]);
  }
  function lifeEntryLimit(record) {
    return record.played ? LIFE_LIMITS.playedEntries :
      record.preserved ? LIFE_LIMITS.preservedEntries : LIFE_LIMITS.familyEntries;
  }
  function trimLife(record) {
    const limit = lifeEntryLimit(record);
    while (record.entries.length > limit) {
      let weakest = 0;
      for (let i = 1; i < record.entries.length; i++) {
        const a = record.entries[i], b = record.entries[weakest];
        // Keep earlier defining milestones; among battles keep the largest.
        if (a.weight < b.weight || (a.weight === b.weight &&
            ((a.size || 0) < (b.size || 0) ||
            ((a.size || 0) === (b.size || 0) && a.turn > b.turn)))) weakest = i;
      }
      record.entries.splice(weakest, 1);
      record.condensed = true;
    }
  }
  function trimFamilyLives(state, archive) {
    const index = lifeIndex(archive);
    if (index.family.length <= LIFE_LIMITS.family) return;
    const kin = Object.create(null);
    for (const id of index.family) kin[id] = lifeClose(state, state.chars[id]);
    index.family.sort(function (a, b) {
      const left = archive.people[a], right = archive.people[b];
      const lc = !!kin[a], rc = !!kin[b];
      if (lc !== rc) return lc ? 1 : -1;
      if (!!left.identity.dead !== !!right.identity.dead) return left.identity.dead ? -1 : 1;
      return left.touched - right.touched || (a < b ? -1 : a > b ? 1 : 0);
    });
    while (index.family.length > LIFE_LIMITS.family) delete archive.people[index.family.shift()];
  }
  function newLife(state, c, archive) {
    const index = lifeIndex(archive);
    const record = { identity:lifeIdentity(c), since:state.date.year,
      touched:state.turn || 0, entries:[] };
    archive.people[c.id] = record;
    index.family.push(c.id);
    return record;
  }
  FB.lifeHistory = function (state, id) {
    const archive = lifeArchive(state);
    return archive && Object.prototype.hasOwnProperty.call(archive.people, id)
      ? archive.people[id] : null;
  };
  FB.lifeHistoryCollection = function (state) {
    const archive = lifeArchive(state);
    return archive ? Object.keys(archive.people).filter(function (id) {
      const row = archive.people[id]; return row.played || row.preserved;
    }).map(function (id) { return archive.people[id]; }) : [];
  };
  FB.preservedLifeCount = function (state) {
    const archive = lifeArchive(state);
    return archive ? lifeIndex(archive).preserved.length : 0;
  };
  FB.lifeHistoryPlayed = function (state, c) {
    const archive = lifeArchive(state);
    if (!archive || !c) return null;
    let record = FB.lifeHistory(state, c.id);
    if (!record || !record.identity || !Array.isArray(record.entries)) record = newLife(state, c, archive);
    record.played = true;
    delete record.preserved; delete record.paused;
    record.identity = lifeIdentity(c);
    const index = lifeIndex(archive);
    index.family = index.family.filter(function (id) { return id !== c.id; });
    index.preserved = index.preserved.filter(function (id) { return id !== c.id; });
    return record;
  };
  FB.ensureLifeHistories = function (state) {
    if (!state || !state.player || !state.chars) return null;
    let archive = lifeArchive(state);
    if (!archive) {
      archive = state.lifeHistories = { v:1, people:{} };
      lifeIndexes.set(archive, { family:[], preserved:[] });
    }
    FB.lifeHistoryPlayed(state, state.chars[state.player.charId]);
    return archive;
  };
  FB.noteLifeEvent = function (state, id, kind, params) {
    const archive = lifeArchive(state);
    const c = state && state.chars && state.chars[id];
    if (!archive || lifeRestoring.has(state) || !c || !lifeMessages[kind]) return null;
    let record = FB.lifeHistory(state, id);
    if (record && record.preserved && record.paused && kind !== 'death') return null;
    if (!(record && (record.played || record.preserved)) && !lifeClose(state, c)) return null;
    if (!record) record = newLife(state, c, archive);
    record.identity = lifeIdentity(c);
    if ((kind === 'rank' || kind === 'accession') && params && params.title && params.title.$title &&
        (!record.identity.highestTitleData ||
          !FB.station.above(record.identity.highestTitleData, params.title.$title, state))) {
      record.identity.highestTitleData = FB.messageParams(params.title).$title;
    }
    record.touched = state.turn || 0;
    const msg = FB.message(lifeMessages[kind].key, params || {});
    // Event handlers and presentation repairs may reassert the same fact.
    const signature = JSON.stringify(msg);
    for (let i = 0; i < record.entries.length; i++) {
      const old = record.entries[i];
      if (old.turn === state.turn && JSON.stringify(old.msg) === signature) return record;
      if ((kind === 'rank' || kind === 'accession') && old.turn === state.turn &&
          (old.msg.key === lifeMessages.rank.key || old.msg.key === lifeMessages.accession.key) &&
          old.msg.params.title.$title.tier === params.title.$title.tier) {
        old.msg = msg; old.weight = lifeWeights[kind];
        return record;
      }
    }
    record.entries.push({ turn:state.turn || 0, year:state.date.year,
      msg:msg, weight:lifeWeights[kind], size:params && params.men || 0 });
    trimLife(record);
    trimFamilyLives(state, archive);
    return FB.lifeHistory(state, id);
  };
  // These three firsts share the biography's existing storage and bounds.
  // Ownership commits call this; readers and restore never infer past facts.
  FB.noteFamilyMilestone = function (state, kind, provinceId, settlement, asset) {
    const archive = lifeArchive(state), p = state && state.player;
    if (!archive || !p || lifeRestoring.has(state) ||
        ['property', 'enterprise', 'relocation'].indexOf(kind) < 0) return;
    const key = lifeMessages[kind].key;
    const duplicate = Object.keys(archive.people).some(function (id) {
      const row = archive.people[id];
      return row.played && (kind !== 'relocation' || id === p.charId) &&
        row.entries.some(function (entry) { return entry.msg.key === key; });
    });
    if (duplicate) return;
    const province = FB.world && FB.world.byId[provinceId];
    const site = settlement !== undefined && FB.settlementsOf(state, provinceId)[settlement];
    if (!province || settlement !== undefined && !site) return;
    const params = { place:site ? site.name : province.name };
    if (asset) params.asset = asset;
    FB.noteLifeEvent(state, p.charId, kind, params);
  };
  FB.familyLandmarks = function (state) {
    const rows = FB.lifeHistoryCollection(state).filter(function (row) { return row.played; });
    rows.sort(function (a, b) {
      return a.since - b.since || a.identity.born - b.identity.born ||
        (a.identity.id < b.identity.id ? -1 : 1);
    });
    const ranks = Object.create(null);
    const firstRanks = [];
    rows.forEach(function (row) {
      row.entries.forEach(function (entry) {
        if (entry.msg.key === lifeMessages.rank.key || entry.msg.key === lifeMessages.accession.key) {
          firstRanks.push({ row:row, entry:entry });
        }
      });
    });
    firstRanks.sort(function (a, b) { return a.entry.turn - b.entry.turn; });
    firstRanks.forEach(function (item) {
      const tier = item.entry.msg.params.title.$title.tier;
      if (!ranks[tier]) ranks[tier] = item.entry;
    });
    return rows.map(function (row) {
      const seen = Object.create(null);
      const entries = row.entries.slice().sort(function (a, b) { return a.turn - b.turn; })
        .filter(function (entry) {
          const kind = entry.msg.key.slice(entry.msg.key.lastIndexOf('.') + 1);
          if (kind === 'rank' || kind === 'accession') return ranks[entry.msg.params.title.$title.tier] === entry;
          if (['appointment', 'conquest', 'battle', 'command', 'property', 'enterprise',
              'relocation', 'death', 'death_cause', 'retirement'].indexOf(kind) < 0 || seen[kind]) return false;
          seen[kind] = true;
          return true;
        });
      return { record:row, entries:entries };
    });
  };
  FB.preserveLifeHistory = function (state, id, preserve) {
    const archive = FB.ensureLifeHistories(state);
    if (!archive) return false;
    let record = FB.lifeHistory(state, id);
    const c = state.chars[id];
    if (record && record.played) return false;
    if (preserve) {
      if (record && record.preserved) return true;
      if (FB.preservedLifeCount(state) >= LIFE_LIMITS.preserved || (!record && !c)) return false;
      if (!record) record = newLife(state, c, archive);
      record.preserved = true;
      if (c) record.identity = lifeIdentity(c);
    } else {
      if (!record || !record.preserved) return false;
      delete record.preserved; delete record.paused;
      if (!c || !lifeClose(state, c)) delete archive.people[id];
      else trimLife(record);
    }
    lifeIndexes.delete(archive);
    trimFamilyLives(state, archive);
    return true;
  };
  FB.followLifeHistory = function (state, id, follow) {
    let record = FB.lifeHistory(state, id);
    const c = state.chars[id];
    if (!c || c.dead || record && record.played) return false;
    if ((!record || !record.preserved) && !FB.preserveLifeHistory(state, id, true)) return false;
    record = FB.lifeHistory(state, id);
    record.paused = !follow;
    return true;
  };
  FB.noteLifeDeath = function (state, c) {
    if (!c || lifeRestoring.has(state)) return;
    const params = { age:Math.max(0, state.date.year - c.born) };
    if (c.deathCause) params.cause = c.deathCause;
    FB.noteLifeEvent(state, c.id, c.deathCause ? 'death_cause' : 'death', params);
    const record = FB.lifeHistory(state, c.id);
    if (record) {
      record.identity = lifeIdentity(c);
      record.identity.dead = true; record.identity.died = state.date.year;
    }
  };
  FB.lifeHistoryRulerId = function (state, realmId) {
    if (realmId === 'player') return state.player.charId;
    // Read the existing court only. Recording must never materialize a person.
    const realm = state.realms && state.realms[realmId];
    const court = realm && realm.succession;
    const member = court && court.members && court.members[court.rulerMemberId];
    return member && member.charId || null;
  };
  FB.noteLifeConquest = function (state, realmId, pid) {
    const id = FB.lifeHistoryRulerId(state, realmId);
    const place = FB.world && FB.world.byId[pid];
    if (id && place) FB.noteLifeEvent(state, id, 'conquest', { place:place.name });
  };
  FB.noteLifeAccession = function (state, c, title) {
    if (!c || !title) return;
    FB.noteCharacterStatus(state, c, title.tier, title);
    FB.noteLifeEvent(state, c.id, 'accession', { title:{ $title:title } });
  };
  FB.refineLifeRank = function (state, c, title) {
    const record = FB.lifeHistory(state, c.id);
    if (!record || !title || lifeRestoring.has(state)) return;
    for (const entry of record.entries) {
      if (entry.turn === state.turn && entry.msg.key === lifeMessages.rank.key &&
          entry.msg.params.title.$title.tier === title.tier) {
        entry.msg = FB.message(lifeMessages.rank.key, { title:{ $title:title } });
      }
    }
  };
  FB.repairLifeHistories = function (state) {
    try { repairLifeHistories(state); }
    finally { lifeRestoring.delete(state); }
  };
  function repairLifeHistories(state) {
    lifeKinIndexes.delete(state);
    const archive = FB.ensureLifeHistories(state);
    if (!archive) return;
    const played = Object.create(null);
    played[state.player.charId] = true;
    (state.legends || []).forEach(function (legend) { played[legend.id] = true; });
    const heads = state.chronicle && state.chronicle.heads || [];
    heads.forEach(function (head) { if (Array.isArray(head) && head[1]) played[head[1]] = true; });
    Object.keys(archive.people).forEach(function (id) {
      const row = archive.people[id];
      if (!row || !row.identity || row.identity.id !== id || !Array.isArray(row.entries)) {
        delete archive.people[id]; return;
      }
      // Chronicle heads include retired lives absent from the death-only roll.
      row.played = !!played[id];
      row.entries = row.entries.filter(function (entry) {
        return entry && isFinite(entry.turn) && isFinite(entry.year) &&
          entry.msg && typeof entry.msg.key === 'string' &&
          Object.keys(lifeMessages).some(function (kind) { return lifeMessages[kind].key === entry.msg.key; }) &&
          entry.msg.params && typeof entry.msg.params === 'object' && isFinite(entry.weight) &&
          (entry.msg.key !== lifeMessages.rank.key && entry.msg.key !== lifeMessages.accession.key &&
            entry.msg.key !== lifeMessages.loss.key || entry.msg.params.title && entry.msg.params.title.$title);
      });
      trimLife(row);
      if (!isFinite(row.touched)) row.touched = 0;
      if (!isFinite(row.since)) row.since = state.date.year;
    });
    lifeIndexes.delete(archive);
    const index = lifeIndex(archive);
    // Legacy/malformed excess records become temporary, never active people.
    while (index.preserved.length > LIFE_LIMITS.preserved) {
      const id = index.preserved.pop();
      delete archive.people[id].preserved; delete archive.people[id].paused;
      trimLife(archive.people[id]); index.family.push(id);
    }
    Object.keys(played).forEach(function (id) {
      if (state.chars[id]) FB.lifeHistoryPlayed(state, state.chars[id]);
    });
    trimFamilyLives(state, archive);
  }

  /* words for text templating */
  FB.holyWord = function (religionId, state) {
    return FB.faithDataText(state || FB.state, null, religionId,
      'words.cleric', {});
  };
  FB.godWord = function (religionId, state) {
    return FB.faithDataText(state || FB.state, null, religionId,
      'words.deity', {});
  };
  FB.templeWord = function (religionId, state) {
    return FB.faithDataText(state || FB.state, null, religionId,
      'words.temple', {});
  };

  /* Historical name retained for mods; Standing presentation owns the
     shared positive, neutral, and negative color thresholds. */
  FB.opClass = function (v) {
    v = FB.clamp(Number(v) || 0, -100, 100);
    return v >= 20 ? 'op-good' : v <= -20 ? 'op-bad' : 'op-mid';
  };
})();
