/* Fallowborn: county resources.
   A county's resources are derived from its terrain and live development
   (FBDATA.countyResources.terrainDefaults), then changed by the highest
   override layer that names the county: the active bookmark's
   countyResources, the active geography base's countyResources, and the
   shipped table's overrides. Nothing here is saved and nothing reads the
   result for production, markets or armies yet; the county sheet shows it.
   These are county resources, not the physical site resources of
   js/site_resources.js. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const MAX_LEVEL = 3;
  const ID = /^[a-z][a-z0-9_]*$/;

  function own(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }
  function plain(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function data() {
    return plain(FBDATA.countyResources) ? FBDATA.countyResources : {};
  }
  function kindTable() {
    return plain(data().kinds) ? data().kinds : {};
  }

  FB.countyResourceKind = function (id) {
    const kinds = kindTable();
    return typeof id === 'string' && own(kinds, id) && plain(kinds[id]) ? kinds[id] : null;
  };

  /* Resource ids in the table's display order. */
  FB.countyResourceIds = function () {
    return Object.keys(kindTable()).filter(function (id) { return !!FB.countyResourceKind(id); });
  };

  FB.countyResourceName = function (state, id) {
    const def = FB.countyResourceKind(id);
    return def ? FB.dataText(state, null, 'countyResource', id, def, 'name', {}) : String(id || '');
  };

  /* The levels a terrain and development give by default, as {id: level}. */
  FB.countyResourceDefaults = function (terrain, development) {
    const out = {}, table = data().terrainDefaults;
    const rows = plain(table) && typeof terrain === 'string' && own(table, terrain) &&
      Array.isArray(table[terrain]) ? table[terrain] : [];
    const dev = Math.max(1, Math.floor(Number(development)) || 1);
    rows.forEach(function (row) {
      if (!plain(row) || !FB.countyResourceKind(row.resource) || !Array.isArray(row.levelAtDev)) return;
      let level = 0;
      row.levelAtDev.forEach(function (least, index) {
        if (dev >= least && index < MAX_LEVEL) level = index + 1;
      });
      if (level > 0) out[row.resource] = level;
    });
    return out;
  };

  /* The override record the highest layer gives a county, or null. The
     layers are the bookmark, then its geography base, then the shipped table.
     A detached bookmark definition resolves its own geography. */
  FB.countyResourceOverrideOf = function (provinceId, definition) {
    if (typeof provinceId !== 'string') return null;
    const bookmark = definition || FB.activeBookmark;
    let geography = FB.activeGeography;
    if (definition) {
      try { geography = FB.geography(FB.bookmarkGeography(definition)); }
      catch (error) { geography = null; }
    }
    const layers = [
      bookmark && bookmark.countyResources, geography && geography.countyResources
    ];
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      if (plain(layer) && plain(layer.provinces) && own(layer.provinces, provinceId) &&
          plain(layer.provinces[provinceId])) {
        return { source:i === 0 ? 'bookmark' : 'geography', record:layer.provinces[provinceId] };
      }
    }
    const shipped = data().overrides;
    if (plain(shipped) && own(shipped, provinceId) && plain(shipped[provinceId])) {
      return { source:'table', record:shipped[provinceId] };
    }
    return null;
  };

  /* The resources of a county as [{id, level}] in display order. */
  FB.countyResourcesOf = function (provinceId, terrain, development, definition) {
    const levels = FB.countyResourceDefaults(terrain, development);
    const override = FB.countyResourceOverrideOf(provinceId, definition);
    if (override) {
      Object.keys(override.record).forEach(function (id) {
        const level = override.record[id];
        if (!FB.countyResourceKind(id) || !Number.isInteger(level) || level < 0 || level > MAX_LEVEL) return;
        if (level === 0) delete levels[id]; else levels[id] = level;
      });
    }
    return FB.countyResourceIds().filter(function (id) { return own(levels, id); })
      .map(function (id) { return { id:id, level:levels[id] }; });
  };

  /* The resources of a county in the running world; none for scenery. */
  FB.countyResourcesAt = function (state, provinceId) {
    const province = FB.world && FB.world.byId ? FB.world.byId[provinceId] : null;
    if (!province || province.wasteland) return [];
    const dev = state && state.dev ? state.dev[provinceId] : 1;
    return FB.countyResourcesOf(provinceId, province.terrain, dev);
  };

  function levelText(name, level) {
    if (level >= MAX_LEVEL) return FB.T('{resource} (rich)', { resource:name });
    if (level === 2) return FB.T('{resource} (notable)', { resource:name });
    return name;
  }

  /* The county sheet's Resources value. */
  FB.countyResourcesText = function (state, provinceId) {
    const list = FB.countyResourcesAt(state, provinceId);
    if (!list.length) return FB.T('None');
    return list.map(function (entry) {
      return levelText(FB.countyResourceName(state, entry.id), entry.level);
    }).join(', ');
  };

  function recordFaults(record, label, kinds) {
    if (!plain(record)) return [label + ' must map resource ids to levels.'];
    const errors = [];
    Object.keys(record).forEach(function (id) {
      if (!own(kinds, id)) errors.push(label + ' names unknown resource ' + id + '.');
      else if (!Number.isInteger(record[id]) || record[id] < 0 || record[id] > MAX_LEVEL) {
        errors.push(label + ' gives ' + id + ' a level outside 0 to ' + MAX_LEVEL + '.');
      }
    });
    return errors;
  }

  /* The schema gate for the shipped resource table. Returns a list of
     faults; empty when valid. */
  FB.validateCountyResourceData = function (table) {
    table = table === undefined ? FBDATA.countyResources : table;
    if (!plain(table)) return ['countyResources must be an object.'];
    const errors = [], kinds = table.kinds;
    if (!plain(kinds) || !Object.keys(kinds).length) {
      return ['countyResources kinds must be a non-empty object keyed by id.'];
    }
    Object.keys(kinds).forEach(function (id) {
      if (!ID.test(id)) errors.push('county resource ' + id + ' needs a snake_case id.');
      if (!plain(kinds[id]) || typeof kinds[id].name !== 'string' || !kinds[id].name) {
        errors.push('county resource ' + id + ' needs a name.');
      }
    });
    if (!plain(table.terrainDefaults)) {
      errors.push('countyResources terrainDefaults must be an object keyed by terrain.');
    } else {
      Object.keys(table.terrainDefaults).forEach(function (terrain) {
        const rows = table.terrainDefaults[terrain], label = 'terrain ' + terrain;
        if (!ID.test(terrain)) errors.push(label + ' needs a snake_case id.');
        if (!Array.isArray(rows)) { errors.push(label + ' needs a list of resource rows.'); return; }
        const seen = {};
        rows.forEach(function (row) {
          if (!plain(row) || typeof row.resource !== 'string' || !own(kinds, row.resource)) {
            errors.push(label + ' has a row naming an unknown resource.');
            return;
          }
          if (own(seen, row.resource)) errors.push(label + ' lists ' + row.resource + ' twice.');
          seen[row.resource] = true;
          const steps = row.levelAtDev;
          if (!Array.isArray(steps) || !steps.length || steps.length > MAX_LEVEL ||
              steps.some(function (least, index) {
                return !Number.isInteger(least) || least < 1 || (index > 0 && least <= steps[index - 1]);
              })) {
            errors.push(label + ' gives ' + row.resource + ' levelAtDev as one to ' + MAX_LEVEL +
              ' rising whole developments.');
          }
        });
      });
    }
    if (table.overrides !== undefined) {
      if (!plain(table.overrides)) errors.push('countyResources overrides must be an object keyed by county id.');
      else Object.keys(table.overrides).forEach(function (pid) {
        if (!ID.test(pid)) errors.push('countyResources override ' + pid + ' needs a snake_case county id.');
        recordFaults(table.overrides[pid], 'countyResources override ' + pid, kinds).forEach(function (fault) {
          errors.push(fault);
        });
      });
    }
    return errors;
  };

  /* Faults of a geography base's or bookmark's countyResources field.
     countyIds, when given and non-empty, holds the world's county ids. */
  FB.countyResourceAssignmentFaults = function (assignment, countyIds) {
    if (!plain(assignment)) return ['countyResources must be an object with a provinces table.'];
    const errors = [], kinds = kindTable();
    Object.keys(assignment).forEach(function (key) {
      if (key !== 'provinces') errors.push('countyResources has unknown field ' + key + '.');
    });
    if (assignment.provinces === undefined) return errors;
    if (!plain(assignment.provinces)) {
      errors.push('countyResources provinces must map county ids to resource levels.');
      return errors;
    }
    const checkIds = plain(countyIds) && Object.keys(countyIds).length > 0;
    Object.keys(assignment.provinces).forEach(function (pid) {
      if (checkIds && !own(countyIds, pid)) errors.push('countyResources names unknown county ' + pid + '.');
      recordFaults(assignment.provinces[pid], 'countyResources county ' + pid, kinds).forEach(function (fault) {
        errors.push(fault);
      });
    });
    return errors;
  };

  function idSet(list) {
    const set = {};
    (Array.isArray(list) ? list : []).forEach(function (item) {
      if (plain(item) && typeof item.id === 'string') set[item.id] = true;
    });
    return set;
  }

  /* A geography base or bookmark with a countyResources field is checked
     with the rest of its definition. */
  const validateGeography = FB.validateGeography;
  FB.validateGeography = function (id) {
    const errors = validateGeography.apply(this, arguments);
    let geography = null;
    try { geography = FB.geography(id); } catch (error) { return errors; }
    if (!geography || geography.countyResources === undefined) return errors;
    return errors.concat(FB.countyResourceAssignmentFaults(geography.countyResources,
      idSet(geography.provinces)).map(function (fault) { return 'Geography ' + id + ': ' + fault; }));
  };

  const validateBookmark = FB.validateBookmark;
  FB.validateBookmark = function (definition) {
    const errors = validateBookmark.apply(this, arguments);
    return errors.concat(FB.validateCountyResourceData().map(function (fault) {
      return 'County resources: ' + fault;
    }), !plain(definition) || definition.countyResources === undefined ? [] :
      FB.countyResourceAssignmentFaults(definition.countyResources, idSet(definition.provinces)));
  };
})();
