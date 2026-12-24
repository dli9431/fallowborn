/* Fallowborn — world generation (province raster) + realm simulation */
window.FB = window.FB || {};

(function () {
  'use strict';

  /* The reserved declared id of a court's ruler. */
  const COURT_RULER = 'ruler';

  FB.world = null;
  FB.activeBookmark = null;
  FB.activeBookmarkId = null;
  FB.activeEra = null;
  FB.activeGeography = null;
  FB.activeGeographyId = null;
  FB.activeBookmarkDiagnostics = [];

  var worldCache = {};
  var activation = null;
  var queuedActivations = [];
  var runtimeDiagnostics = Object.create(null);
  /* Session-only, keyed by declaration scope. Reads return detached records;
     repeated picker/code checks replace one diagnostic rather than spam it. */
  FB.recordBookmarkRuntimeFaults = function (kind, definition, start, faults, source) {
    var bookmarkId = definition && definition.id || null, revision = definition && definition.revision || null;
    var startId = start && start.id || null, key = JSON.stringify([kind, bookmarkId, revision, startId]);
    if (!faults.length) { delete runtimeDiagnostics[key]; return; }
    runtimeDiagnostics[key] = {kind:kind, bookmarkId:bookmarkId, revision:revision,
      startId:startId, source:source || null, faults:faults.slice()};
  };
  FB.bookmarkRuntimeDiagnostics = function () {
    return Object.keys(runtimeDiagnostics).map(function (key) {
      var row = runtimeDiagnostics[key]; return Object.assign({}, row, {faults:row.faults.slice()});
    });
  };
  var WORLD_FIELDS = [
    'provinces','realms','duchies','kingdoms','empires','straits',
    'crossingClasses','scripted'
  ];

  function bookmarkDefinition(id) {
    var bookmarks = FBDATA.bookmarks || {};
    return bookmarks[id] || null;
  }

  function defaultBookmarkId() {
    return FBDATA.defaultBookmark === undefined
      ? '867' : String(FBDATA.defaultBookmark);
  }

  /* Whole-field world revisions preserve definitions, not just opening actors.
     Missing saved stamps select baseline, never the latest fresh campaign. */
  var REVISION_FIELDS = ['hidden','geography','opening','openingRevision','provinces','realms','balance',
    'duchies','kingdoms','empires','straits','crossingClasses','localInstitutions',
    'settlementLayout','climate','religiousHeads','starts','stories','storyRegions','scripted','homeAuthorityPolicies','localPassagePolicies',
    'openingRevisions','openingLegacyRevision','startLocations','startTrackOverrides','openingInfrastructure','openingLandmarks','siteResourceAssignments',
    'buildingInstitutionAssignments','buildingOperationAssignments','productionSites','productionExchangeAssignments','productionProducerAssignments','buildingSeasonAssignments','maritimeWorkAssignments','relayServiceAssignments'];
  function validRevisionCatalogue(catalogue, selected) {
    return plainRecord(catalogue) && ownKey(catalogue, 'baseline') &&
      ownKey(catalogue, selected) && plainRecord(catalogue.baseline) && plainRecord(catalogue[selected]);
  }
  function resolveBookmarkRevision(base, revision) {
    if (!base) return null;
    var selected = revision === undefined ? base.revision || 'baseline' : revision;
    if (typeof selected !== 'string' || !/^[a-z0-9_]+$/.test(selected))
      throw new Error(FB.T('Invalid world revision.'));
    var catalogue = base.revisions;
    if (!catalogue) {
      if (selected !== 'baseline') {
        // Effective worlds retain their selected stamp after dropping the
        // revision table. Rechecking that snapshot must not select it again.
        var original = bookmarkDefinition(base.id);
        if (revision !== undefined || original === base || !original || !plainRecord(original.revisions) ||
            !ownKey(original.revisions,selected) || !plainRecord(original.revisions[selected]))
          throw new Error(FB.T('Unknown world revision: {revision}', {revision:selected}));
      }
      return base;
    }
    if (!validRevisionCatalogue(catalogue, selected))
      throw new Error(FB.T('Unknown world revision: {revision}', {revision:selected}));
    var result = Object.assign({}, base);
    ['baseline', selected].forEach(function (key) {
      Object.keys(catalogue[key]).forEach(function (field) {
        if (REVISION_FIELDS.indexOf(field) < 0) throw new Error(FB.T('Invalid world revision field: {field}', {field:field}));
        result[field] = catalogue[key][field];
      });
    });
    result.revision = selected;
    delete result.revisions;
    if (typeof result.opening === 'string') {
      var openingId = result.opening;
      if (!ownKey(result.openingRevisions, openingId))
        throw new Error('Unknown opening revision: ' + openingId);
      result.openingRevision = openingId;
      result.opening = result.openingRevisions[openingId];
    }
    return result;
  }
  FB.bookmarkHasRevisions = function (id) {
    var definition = bookmarkDefinition(id);
    return !!(definition && definition.revisions);
  };
  var resolvedCatalogue = null, resolvedBookmarks = null, resolvedWorlds = new WeakMap();
  function resolutionFields(value) {
    var keys = Object.keys(value);
    return {source:value, keys:keys, values:keys.map(function (key) { return value[key]; })};
  }
  function sameResolutionFields(snapshot, value) {
    if (snapshot.source !== value) return false;
    var count = 0;
    for (var key in value) if (ownKey(value, key)) {
      if (snapshot.keys[count] !== key || snapshot.values[count] !== value[key]) return false;
      count++;
    }
    return count === snapshot.keys.length;
  }
  /* Only the public lookup shares resolved worlds. Detached validators keep
     resolving their own declarations. Nested fields already alias authoring
     data; observe the shallow inputs that resolution actually copies, plus
     the opening alias it dereferences. Never retain a different data scope. */
  function cachedBookmarkRevision(base, revision) {
    if (resolvedCatalogue !== FBDATA || resolvedBookmarks !== FBDATA.bookmarks) {
      resolvedCatalogue = FBDATA;
      resolvedBookmarks = FBDATA.bookmarks;
      resolvedWorlds = new WeakMap();
    }
    if (!base || !base.revisions) return resolveBookmarkRevision(base, revision);
    var entries = resolvedWorlds.get(base), catalogue = base.revisions;
    var entry = entries && entries.get(revision), day = FB.dayRead;
    // A world compared during this simulated day stays resolved until it ends.
    if (entry && day && entry.day === day && entry.catalogue === catalogue) return entry.world;
    if (entry && entry.catalogue === catalogue && validRevisionCatalogue(catalogue, entry.selected) &&
        sameResolutionFields(entry.base, base) &&
        sameResolutionFields(entry.baseline, catalogue.baseline) &&
        sameResolutionFields(entry.layer, catalogue[entry.selected]) &&
        (entry.openingId === null || ownKey(entry.world.openingRevisions, entry.openingId) &&
          entry.world.openingRevisions[entry.openingId] === entry.world.opening)) {
      entry.day = day || null;
      return entry.world;
    }
    var world = resolveBookmarkRevision(base, revision), selected = world.revision;
    var opening = ownKey(catalogue[selected], 'opening') ? catalogue[selected].opening
      : ownKey(catalogue.baseline, 'opening') ? catalogue.baseline.opening : base.opening;
    if (!entries) { entries = new Map(); resolvedWorlds.set(base, entries); }
    entries.set(revision, {selected:selected, catalogue:catalogue, base:resolutionFields(base),
      baseline:resolutionFields(catalogue.baseline), layer:resolutionFields(catalogue[selected]),
      openingId:typeof opening === 'string' ? opening : null, day:day || null, world:world});
    return world;
  }
  FB.bookmark = function (id, revision) {
    return cachedBookmarkRevision(bookmarkDefinition(id === undefined || id === null
      ? defaultBookmarkId() : String(id)), revision);
  };
  /* Catalogue validation must inspect retained and fresh definitions. The
     optional raw definition supports a staged JSON mod before installation. */
  FB.bookmarkRevisions = function (id, definition) {
    var base = definition || bookmarkDefinition(id);
    if (!base) return [];
    return (base.revisions ? Object.keys(base.revisions) : ['baseline']).map(function (revision) {
      return resolveBookmarkRevision(base, revision);
    });
  };
  FB.campaignBookmark = function (state) {
    var start = state && state.start;
    return start && start.id ? FB.bookmark(start.id, start.revision === undefined ? 'baseline' : start.revision)
      : FB.activeBookmark;
  };
  FB.campaignProvince = function (state, id) {
    var definition = FB.campaignBookmark(state);
    return definition && (definition.provinces || []).find(function (p) { return p.id === id; }) || null;
  };

  /* Visibility limits new campaigns, not inspection or matching save loads. */
  FB.bookmarkAvailable = function (id) {
    if (FB.bookmarkSources && FB.bookmarkSources.setupUnavailable && FB.bookmarkSources.setupUnavailable(id)) return false;
    var setupId = FB.bookmarkSources && FB.bookmarkSources.setupId && FB.bookmarkSources.setupId();
    if (setupId && String(id) !== setupId) return false;
    var definition;
    try { definition = FB.bookmark(id); }
    catch (error) {
      FB.recordBookmarkRuntimeFaults('world_definition', bookmarkDefinition(id), null, [error.message]);
      return false;
    }
    return !!definition && definition.hidden !== true &&
      !(FB.mods && FB.mods.bookmarkAvailable && !FB.mods.bookmarkAvailable(definition.id));
  };

  FB.bookmarkUnavailableReason = function (id) {
    var definition;
    try { definition = FB.bookmark(id); }
    catch (error) { return FB.T('That starting date is unavailable.'); }
    if (!definition) return FB.T('That starting date is unavailable.');
    if (definition.hidden === true) return FB.T('This starting date is hidden for new campaigns. Existing matching saves can still load.');
    return FB.mods && FB.mods.bookmarkWarning ? FB.T(FB.mods.bookmarkWarning()) : '';
  };

  /* Definitions follow the campaign even while another bookmark is active.
     An explicit table replaces the legacy catalogue, including an empty table. */
  var nativeCampaignBookmark = FB.campaignBookmark, nativeBookmark = FB.bookmark;
  var nativeLocalInstitutionDefinitions = FB.localInstitutionDefinitions = function (state) {
    state = state || FB.state;
    var definition = state && state.start && state.start.id
      ? FB.campaignBookmark(state) : FB.activeBookmark;
    return definition && definition.localInstitutions !== undefined
      ? definition.localInstitutions : FBDATA.localInstitutions || {};
  };

  FB.localInstitutionOfficeInputs = function (state) {
    if (state && state.start && state.start.id && FB.campaignBookmark === nativeCampaignBookmark && FB.bookmark === nativeBookmark &&
        FB.localInstitutionDefinitions === nativeLocalInstitutionDefinitions) {
      var definition = FB.campaignBookmark(state);
      return {local:definition && definition.localInstitutions !== undefined
        ? definition.localInstitutions : FBDATA.localInstitutions || {},bookmark:definition};
    }
    var local = FB.localInstitutionDefinitions(state);
    return {local:local,bookmark:state ? FB.campaignBookmark(state) : FB.activeBookmark};
  };

  FB.bookmarks = function (includeHidden) {
    var out = [], bookmarks = FBDATA.bookmarks || {};
    for (var id in bookmarks) {
      if (!Object.prototype.hasOwnProperty.call(bookmarks, id)) continue;
      if (!bookmarks[id] || !bookmarks[id].id || !bookmarks[id].date) continue;
      if (!includeHidden && !FB.bookmarkAvailable(id)) continue;
      try { out.push(FB.bookmark(id)); }
      catch (error) {
        FB.recordBookmarkRuntimeFaults('world_definition', bookmarks[id], null, [error.message]);
        if (includeHidden) out.push(bookmarks[id]);
      }
    }
    out.sort(function (a, b) {
      return (a.date.year - b.date.year) || (a.date.season - b.date.season) ||
        (a.date.day - b.date.day);
    });
    return out;
  };

  /* ================= GEOGRAPHY BASES =================
     A bookmark names the geography base (FBDATA.geographies) that owns its
     physical map: projection window, grid width, land, sea and river
     geometry, county seeds and terrain, settlement sites, the default
     settlement layout, map-scale tuning, place names by year and climate
     zones (read through js/climate.js). A bookmark that names none (an
     older mod) uses FBDATA.defaultGeography, the base the legacy top-level
     geometry tables describe. Engine code reads geometry only through the
     active base. */
  FB.bookmarkGeography = function (definition) {
    if (definition && definition.geography !== undefined) return definition.geography;
    return FBDATA.defaultGeography === undefined ? null : FBDATA.defaultGeography;
  };

  FB.geography = function (id, ancestors) {
    var geographies = FBDATA.geographies || {};
    var base = typeof id === 'string' && ownKey(geographies, id) &&
      geographies[id] && typeof geographies[id] === 'object' ? geographies[id] : null;
    if (!base || base.extends === undefined) return base;
    ancestors = (ancestors || []).slice();
    if (ancestors.indexOf(id) >= 0 || typeof base.extends !== 'string')
      throw new Error('Invalid geography inheritance: ' + id);
    ancestors.push(id);
    var parent = FB.geography(base.extends, ancestors);
    if (!parent || !Array.isArray(parent.provinces) || base.provinces !== undefined)
      throw new Error('An expanded geography needs a known parent and additive seeds.');
    var additions = base.provinceAdditions === undefined ? [] : base.provinceAdditions;
    var overrides = base.provinceOverrides === undefined ? {} : base.provinceOverrides;
    if (!Array.isArray(additions) || !plainRecord(overrides)) throw new Error('Invalid geography seed changes.');
    var seen = {}, retired = parent.retiredProvinceIds === undefined ? [] : parent.retiredProvinceIds;
    var localRetired = base.retiredProvinceIds === undefined ? [] : base.retiredProvinceIds;
    if (!Array.isArray(retired) || !Array.isArray(localRetired)) throw new Error('Invalid retired geography ids.');
    retired = retired.concat(localRetired.filter(function (key) { return retired.indexOf(key) < 0; }));
    var provinces = parent.provinces.map(function (p) {
      seen[p.id] = true;
      if (!ownKey(overrides, p.id)) return p;
      var change = overrides[p.id];
      if (!p.wasteland || !plainRecord(change) || Object.keys(change).some(function (key) {
        return ['name','x','y','terrain'].indexOf(key) < 0;
      })) throw new Error('Only scenery seed geometry may be overridden: ' + p.id);
      return Object.assign({}, p, change);
    });
    Object.keys(overrides).forEach(function (key) {
      if (!ownKey(seen, key)) throw new Error('Unknown scenery seed: ' + key);
    });
    additions.forEach(function (p) {
      if (!plainRecord(p) || typeof p.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(p.id) ||
          ownKey(seen, p.id) || retired.indexOf(p.id) >= 0)
        throw new Error('Duplicate, retired or invalid geography seed.');
      seen[p.id] = true;
      provinces.push(Object.assign({}, p));
    });
    return Object.assign({}, parent, base, {provinces:provinces, retiredProvinceIds:retired});
  };

  /* A map-scale tuning value of the active base. A base that leaves a value
     out takes the default base's, so a region of similar scale needs none. */
  FB.mapScale = function (key) {
    var sources = [FB.activeGeography, FB.geography(FBDATA.defaultGeography)];
    for (var i = 0; i < sources.length; i++) {
      var scale = sources[i] && sources[i].mapScale;
      if (scale && isFinite(scale[key])) return scale[key];
    }
    return NaN;
  };

  // One ordinary travel unit is the default. Declared dry corridors may
  // require multiple units without being presented as water crossings.
  FB.landRouteUnits = function (from, to) {
    var units = FB.world && FB.world.landRouteUnits;
    // the key of the two ids in order; route searches ask for every leg
    return units && units[from < to ? from + '|' + to : to + '|' + from] || 1;
  };
  FB.travelRouteUnits = function (from, route) {
    var total = 0;
    (route || []).forEach(function (to) { total += FB.landRouteUnits(from,to); from = to; });
    return total;
  };
  FB.travelNextLegDays = function (travel) {
    var route = travel.remainingRoute || [];
    return route.length ? travel.legDays * FB.landRouteUnits(travel.currentId,route[0]) : 0;
  };

  /* The physical site table of a base; a base without its own shares the
     global table that runtime mods extend. */
  function geographySites(geography) {
    return geography && geography.sites && typeof geography.sites === 'object'
      ? geography.sites : FBDATA.settlementSites || {};
  }

  /* The name a dated list gives for a year. from and to are inclusive and
     optional. An entry with a culture applies only to a county of that
     culture and wins over an unmarked entry; otherwise the first entry whose
     window holds the year wins. Null when no entry applies. */
  FB.datedPlaceName = function (list, year, culture) {
    if (!Array.isArray(list) || !isFinite(year)) return null;
    var unmarked = null;
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      if (!entry || typeof entry.name !== 'string' || !entry.name) continue;
      if (entry.from !== undefined && year < entry.from) continue;
      if (entry.to !== undefined && year > entry.to) continue;
      if (entry.culture !== undefined) {
        if (entry.culture === culture) return entry.name;
        continue;
      }
      if (unmarked === null) unmarked = entry.name;
    }
    return unmarked;
  };

  function nameListFaults(list, where, fault) {
    if (list === undefined) return;
    if (!Array.isArray(list)) {
      fault(where + ' names must be an array.');
      return;
    }
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      if (!entry || typeof entry !== 'object' || typeof entry.name !== 'string' ||
          !entry.name || (entry.from !== undefined && !Number.isInteger(entry.from)) ||
          (entry.to !== undefined && !Number.isInteger(entry.to)) ||
          (entry.from !== undefined && entry.to !== undefined && entry.from > entry.to) ||
          (entry.culture !== undefined && !ownKey(FBDATA.cultures, entry.culture))) {
        fault(where + ' has an invalid dated name at index ' + i + '.');
      }
    }
  }

  function plainRecord(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function polygonFaults(list, label, minPoints, required, fault) {
    if (!Array.isArray(list) || (required && !list.length)) {
      fault(label + ' must be ' + (required ? 'a non-empty' : 'an') + ' array of polylines.');
      return;
    }
    for (var i = 0; i < list.length; i++) {
      var flat = list[i], bad = !Array.isArray(flat) || flat.length < minPoints * 2 ||
        flat.length % 2 !== 0;
      for (var k = 0; !bad && k < flat.length; k++) {
        if (typeof flat[k] !== 'number' || !isFinite(flat[k])) bad = true;
      }
      if (bad) fault(label + ' entry ' + i + ' must be a flat [lon, lat, ...] list.');
    }
  }

  /* The schema gate for one base. Knowledge hooks (interaction basins and
     contact routes) are optional and unused until player knowledge exists;
     when present they must name the base's own counties and basins. */
  FB.validateGeography = function (id) {
    var errors = [], geography;
    function fault(text) { errors.push('Geography ' + id + ': ' + text); }
    try { geography = FB.geography(id); }
    catch (error) { return ['Geography ' + id + ': ' + error.message]; }
    if (!geography) return ['Unknown geography ' + id + '.'];
    if (FB.currencyPresentationFaults) {
      FB.currencyPresentationFaults(geography.currency).forEach(fault);
    }
    var b = geography.bounds;
    if (!plainRecord(b) || !isFinite(b.lonMin) || !isFinite(b.lonMax) ||
        !isFinite(b.latMin) || !isFinite(b.latMax) || b.lonMin >= b.lonMax ||
        b.latMin >= b.latMax || b.latMin <= -85 || b.latMax >= 85) {
      fault('bounds need lonMin < lonMax and latMin < latMax inside ±85° latitude.');
    }
    if (!Number.isInteger(geography.gridWidth) || geography.gridWidth < 100 ||
        geography.gridWidth > 4000) {
      fault('gridWidth must be a whole number from 100 to 4000.');
    }
    polygonFaults(geography.land, 'land', 3, true, fault);
    polygonFaults(geography.seas || [], 'seas', 3, false, fault);
    polygonFaults(geography.rivers || [], 'rivers', 2, false, fault);
    if (geography.mapScale !== undefined) {
      if (!plainRecord(geography.mapScale)) fault('mapScale must be an object.');
      else for (var key in geography.mapScale) {
        if (!ownKey(geography.mapScale, key)) continue;
        var value = geography.mapScale[key];
        if (typeof value !== 'number' || !isFinite(value) || value < 0) {
          fault('mapScale ' + key + ' must be a non-negative number.');
        }
      }
    }
    var seedIds = {};
    if (geography.retiredProvinceIds !== undefined && (!Array.isArray(geography.retiredProvinceIds) ||
        geography.retiredProvinceIds.some(function (key, index, ids) {
          return typeof key !== 'string' || !/^[a-z][a-z0-9_]*$/.test(key) || ids.indexOf(key) !== index;
        }))) fault('retiredProvinceIds must contain unique county ids.');
    if (geography.provinces !== undefined) {
      if (!Array.isArray(geography.provinces)) fault('provinces must be an array of seeds.');
      else for (var pi = 0; pi < geography.provinces.length; pi++) {
        var seed = geography.provinces[pi];
        if (!seed || !seed.id || !isFinite(seed.x) || !isFinite(seed.y)) {
          fault('seed at index ' + pi + ' needs an id and a lon/lat point.');
          continue;
        }
        if (ownKey(seedIds, seed.id)) fault('duplicate seed ' + seed.id + '.');
        if (Array.isArray(geography.retiredProvinceIds) && geography.retiredProvinceIds.indexOf(seed.id) >= 0)
          fault('retired seed ' + seed.id + ' cannot be reused.');
        seedIds[seed.id] = true;
        if (seed.maxRadiusKm !== undefined && (typeof seed.maxRadiusKm !== 'number' ||
            !isFinite(seed.maxRadiusKm) || seed.maxRadiusKm < 10 || seed.maxRadiusKm > 500))
          fault('seed ' + seed.id + ' maxRadiusKm must be between 10 and 500.');
      }
    }
    if (geography.landRoutes !== undefined) {
      var routeKeys = {};
      if (!Array.isArray(geography.landRoutes)) fault('landRoutes must be an array of county pairs.');
      else geography.landRoutes.forEach(function (pair) {
        if (!Array.isArray(pair) || pair.length < 2 || pair.length > 3 || pair[0] === pair[1] ||
            !ownKey(seedIds,pair[0]) || !ownKey(seedIds,pair[1]) ||
            pair[2] !== undefined && (!Number.isInteger(pair[2]) || pair[2] < 1 || pair[2] > 60))
          fault('unknown or invalid overland route.');
        else {
          var routeKey = pair[0] < pair[1] ? pair[0] + '|' + pair[1] : pair[1] + '|' + pair[0];
          if (ownKey(routeKeys, routeKey)) fault('duplicate overland route.');
          routeKeys[routeKey] = true;
        }
      });
    }
    if (geography.climate !== undefined && FB.climateAssignmentFaults) {
      FB.climateAssignmentFaults(geography.climate, seedIds).forEach(fault);
    }
    if (geography.sites !== undefined && !plainRecord(geography.sites)) {
      fault('sites must be an object keyed by site id.');
    }
    if (geography.defaultLayout !== undefined && geography.defaultLayout !== null &&
        !ownKey(FBDATA.settlementLayouts || {}, geography.defaultLayout)) {
      fault('unknown default settlement layout ' + geography.defaultLayout + '.');
    }
    if (geography.names !== undefined) {
      var names = geography.names;
      if (!plainRecord(names) ||
          (names.provinces !== undefined && !plainRecord(names.provinces)) ||
          (names.sites !== undefined && !plainRecord(names.sites))) {
        fault('names must hold provinces and sites tables of dated names.');
      } else {
        var provinceNames = names.provinces || {}, siteNames = names.sites || {};
        for (var namedProvince in provinceNames) {
          if (ownKey(provinceNames, namedProvince)) {
            if (!ownKey(seedIds, namedProvince)) fault('names reference unknown province ' + namedProvince + '.');
            nameListFaults(provinceNames[namedProvince], 'province ' + namedProvince, fault);
          }
        }
        for (var namedSite in siteNames) {
          if (ownKey(siteNames, namedSite)) {
            if (!ownKey(geographySites(geography), namedSite)) fault('names reference unknown site ' + namedSite + '.');
            nameListFaults(siteNames[namedSite], 'site ' + namedSite, fault);
          }
        }
      }
    }
    var knowledge = geography.knowledge;
    if (knowledge !== undefined) {
      var basins = knowledge && knowledge.basins;
      if (!plainRecord(knowledge) || (basins !== undefined && !plainRecord(basins))) {
        fault('knowledge must be an object with a basins table.');
      } else {
        basins = basins || {};
        for (var basinId in basins) {
          if (!ownKey(basins, basinId)) continue;
          var members = basins[basinId] && basins[basinId].provinces;
          if (!Array.isArray(members) || !members.length) {
            fault('basin ' + basinId + ' needs a list of provinces.');
            continue;
          }
          for (var mi = 0; mi < members.length; mi++) {
            if (!ownKey(seedIds, members[mi])) {
              fault('basin ' + basinId + ' names unknown province ' + members[mi] + '.');
            }
          }
        }
        if (knowledge.routes !== undefined && !Array.isArray(knowledge.routes)) {
          fault('knowledge routes must be an array.');
        } else {
          var routes = knowledge.routes || [];
          for (var ri = 0; ri < routes.length; ri++) {
            var route = routes[ri];
            if (!route || !ownKey(basins, route.from) || !ownKey(basins, route.to) ||
                route.from === route.to) {
              fault('contact route ' + ri + ' must join two different known basins.');
            }
          }
        }
      }
    }
    return errors;
  };

  /* The settlement layout a bookmark draws on: the one it names, else its own
     (FBDATA.settlementLayouts keyed by bookmark id), else its base's default.
     settlementLayout:null opts out, leaving generated settlements. */
  function settlementLayoutFor(definition, geography) {
    var layouts = FBDATA.settlementLayouts || {};
    var id = definition.settlementLayout !== undefined ? definition.settlementLayout
      : ownKey(layouts, definition.id) ? definition.id : geography.defaultLayout;
    return typeof id === 'string' && ownKey(layouts, id) ? layouts[id] : null;
  }

  /* Activation's geography step, applied to a normalized definition. A
     province that leaves out its seed or terrain takes the base's; names
     follow the start year; a settled county without presentations takes its
     layout entry when it sits on the base's seed for that county (a moved
     county is a different place and keeps generated settlements), unless a
     legacy mod replaced it; and authored settlement names follow their sites'
     dated names. Rows and lists are copied before any change, so shared
     bookmark and base data is never mutated. */
  function resolveGeography(definition, source, geography) {
    var year = definition.date ? definition.date.year : undefined;
    var seeds = {}, baseRows = Array.isArray(geography.provinces) ? geography.provinces : [];
    for (var i = 0; i < baseRows.length; i++) {
      if (baseRows[i] && baseRows[i].id) seeds[baseRows[i].id] = baseRows[i];
    }
    var names = plainRecord(geography.names) ? geography.names : {};
    var provinceNames = names.provinces || {}, siteNames = names.sites || {};
    var siteTable = geographySites(geography);
    var layout = settlementLayoutFor(definition, geography);
    var sourceRows = Array.isArray(source.provinces) ? source.provinces : [];
    var out = Object.assign({}, definition);
    if (!Array.isArray(definition.provinces)) return out;
    out.provinces = definition.provinces.map(function (row, index) {
      if (!row || !row.id) return row;
      var next = row;
      function edit() {
        if (next === row) next = Object.assign({}, row);
        return next;
      }
      var seed = ownKey(seeds, row.id) ? seeds[row.id] : null;
      if (seed) {
        if (row.x === undefined) edit().x = seed.x;
        if (row.y === undefined) edit().y = seed.y;
        if (row.terrain === undefined && seed.terrain !== undefined) edit().terrain = seed.terrain;
        if (seed.maxRadiusKm !== undefined) edit().maxRadiusKm = seed.maxRadiusKm;
      }
      var name = FB.datedPlaceName(row.names !== undefined ? row.names
        : ownKey(provinceNames, row.id) ? provinceNames[row.id] : null, year, row.culture);
      if (name && name !== row.name) edit().name = name;
      var replaced = sourceRows[index] && sourceRows[index]._legacySettlementPresentation;
      if (replaced) {
        Object.defineProperty(edit(), '_legacySettlementPresentation', {
          configurable:true, writable:true,
          value:replaced.map(function (entry) { return Object.assign({}, entry); })
        });
      }
      if (!next.wasteland && next.settlements === undefined && layout &&
          ownKey(layout, row.id) && Array.isArray(layout[row.id]) && !replaced &&
          seed && next.x === seed.x && next.y === seed.y) {
        edit().settlements = layout[row.id].map(function (entry) {
          return Object.assign({}, entry);
        });
      }
      if (Array.isArray(next.settlements)) {
        var renamed = null;
        for (var si = 0; si < next.settlements.length; si++) {
          var entry = next.settlements[si];
          if (!entry || typeof entry.site !== 'string' || entry.ownName === true) continue;
          var site = ownKey(siteTable, entry.site) ? siteTable[entry.site] : null;
          var siteName = FB.datedPlaceName(site && site.names !== undefined ? site.names
            : ownKey(siteNames, entry.site) ? siteNames[entry.site] : null,
            year, next.culture);
          if (!siteName || siteName === entry.name) continue;
          if (!renamed) renamed = next.settlements.slice();
          renamed[si] = Object.assign({}, entry, { name:siteName });
        }
        if (renamed) edit().settlements = renamed;
      }
      /* A county on the base's seed opens with the name its main culture used
         (data/place_names.js), which wins over its dated name. */
      var opening = seed && !next.wasteland && next.x === seed.x && next.y === seed.y
        ? FB.placeNames.opening(next, year) : null;
      if (opening) Object.assign(edit(), opening);
      return next;
    });
    return out;
  }

  /* Normalized and geography-resolved: what activation installs and what
     validation checks. Throws on a title-id fault; a definition whose base is
     unknown comes back normalized only (validation reports the base). */
  function preparedDefinition(definition) {
    var normalized = FB.titleIds.normalizeBookmark(definition);
    var geography = FB.geography(FB.bookmarkGeography(definition));
    return geography ? resolveGeography(normalized, definition, geography) : normalized;
  }

  FB.compileBuildingSeasons = function (definition) {
    try {
      return FB.buildingSeasons.compilePrepared(preparedDefinition(definition.revisions
        ? resolveBookmarkRevision(definition) : definition));
    } catch (error) { return {assignments:[],errors:['buildingSeasonAssignments: ' + error.message]}; }
  };

  FB.compileProduction = function (definition) {
    try {
      return FB.production.compilePrepared(preparedDefinition(definition.revisions
        ? resolveBookmarkRevision(definition) : definition));
    } catch (error) { return {sites:[],errors:['productionSites: ' + error.message]}; }
  };

  FB.compileSiteResources = function (definition) {
    try {
      return FB.siteResources.compilePrepared(preparedDefinition(definition.revisions
        ? resolveBookmarkRevision(definition) : definition));
    } catch (error) {
      return {sources:[],errors:['siteResourceAssignments: ' + error.message]};
    }
  };

  FB.compileBuildingOperations = function (definition) {
    try {
      return FB.buildingOperations.compilePrepared(preparedDefinition(definition.revisions
        ? resolveBookmarkRevision(definition) : definition));
    } catch (error) {
      return {assignments:[],errors:['buildingOperationAssignments: ' + error.message]};
    }
  };

  /* Inherited inventory is compiled from the effective world's ordered sites,
     never the active map, generated names, construction gates or a campaign.
     Publication and fresh-game application have separate owners. */
  function openingInfrastructurePlan(definition) {
    var out = { explicit:false, placements:[], errors:[] };
    var declaration = definition.openingInfrastructure;
    if (declaration === undefined) return out;
    out.explicit = true;
    function fault(detail) { out.errors.push('openingInfrastructure: ' + detail); }
    if (!plainRecord(declaration) || declaration.version !== 1 ||
        Object.keys(declaration).some(function (key) { return key !== 'version' && key !== 'placements'; }) ||
        !Array.isArray(declaration.placements) || declaration.placements.length > 2048) {
      fault('requires version 1 and a placements list of at most 2048 records, with no other fields.');
      return out;
    }
    if (!Array.isArray(definition.provinces) || !Array.isArray(definition.realms)) {
      fault('requires resolved province and realm lists.'); return out;
    }
    var buildingErrors = FB.validateBuildingData(FBDATA.buildings, true);
    if (buildingErrors.length) { buildingErrors.forEach(fault); return out; }
    if (!declaration.placements.length) return out;
    var provinces = Object.create(null), realms = Object.create(null), holders = Object.create(null);
    var siteOwners = Object.create(null), duplicates = Object.create(null);
    var countyCounts = Object.create(null), holderCounts = Object.create(null), groupCounts = Object.create(null);
    var fortCount = Object.create(null), buildings = FBDATA.buildings || {};
    var geography = FB.geography(FB.bookmarkGeography(definition));
    var sites = geography && geographySites(geography) || {};
    (definition.provinces || []).forEach(function (pr) {
      if (!pr) return;
      provinces[pr.id] = pr;
      (Array.isArray(pr.settlements) ? pr.settlements : []).forEach(function (entry) {
        if (entry && typeof entry.site === 'string')
          siteOwners[entry.site] = (siteOwners[entry.site] || 0) + 1;
      });
    });
    (definition.realms || []).forEach(function (realm) { if (realm) realms[realm.id] = realm; });
    // Only strategies with a pure opening projection can supply scoped limits.
    var platform = FB.resolveBookmarkPlatform(definition);
    if (platform.faults.length) { platform.faults.forEach(fault); return out; }
    Object.keys(realms).forEach(function (rid) {
      var form = FB.governments.resolve(platform.governments[rid]);
      var strategy = form && form.use.holders;
      if (strategy && typeof strategy.openingHolders === 'function')
        Object.assign(holders, strategy.openingHolders(definition, rid));
    });
    declaration.placements.forEach(function (placement, index) {
      var path = 'placement ' + index + ' ';
      if (!plainRecord(placement) ||
          Object.keys(placement).some(function (key) {
            return ['countyId','siteId','buildingId','condition','level','profileId'].indexOf(key) < 0;
          }) || ['countyId','siteId','buildingId'].some(function (key) {
            return typeof placement[key] !== 'string' || !placement[key];
          }) || ['standing','ruined'].indexOf(placement.condition) < 0) {
        fault(path + 'requires countyId, siteId, buildingId and standing or ruined condition; only a fort may also name level.');
        return;
      }
      var pr = provinces[placement.countyId];
      var building = ownKey(buildings, placement.buildingId) && buildings[placement.buildingId];
      if (!pr || pr.wasteland) { fault(path + 'must name an inhabited county.'); return; }
      if (!building) { fault(path + 'has an unknown buildingId.'); return; }
      if (placement.profileId !== undefined) {
        var profileFault = FB.buildingProfiles.inheritedFault(definition,placement,pr);
        if (profileFault) { fault(path + profileFault); return; }
      }
      var entries = Array.isArray(pr.settlements) ? pr.settlements : [];
      var slot = entries.findIndex(function (entry) { return entry && entry.site === placement.siteId; });
      var authored = entries.filter(function (entry) { return entry && !entry.fill; }).length;
      var established = Math.min(SETTLEMENT_MAX_SLOTS,
        Math.max(authored, 2 + (strHash(pr.id) % 2) + villageBonus(pr.dev || 1)));
      if (!ownKey(sites, placement.siteId) || slot < 0 || slot >= established ||
          siteOwners[placement.siteId] !== 1) {
        fault(path + 'must name a unique established stable site in that county’s resolved layout.');
        return;
      }
      var holder = holders[pr.id];
      if (!realms[pr.realm] || typeof holder !== 'string' || !holder) {
        fault(path + 'has no supported opening county-holder projection.'); return;
      }
      var physical = JSON.stringify([pr.id, placement.siteId, placement.buildingId]);
      if (duplicates[physical]) { fault(path + 'repeats a site/building pair.'); return; }
      duplicates[physical] = true;
      var fort = FB.isFortificationBuilding(placement.buildingId);
      if (fort) {
        var levels = FBDATA.forts && FBDATA.forts.levels || {};
        if (!Number.isInteger(placement.level) || placement.level < 1 || placement.level > 4 ||
            !ownKey(levels, placement.level)) fault(path + 'requires a canonical fort level from 1 to 4.');
        fortCount[pr.id] = (fortCount[pr.id] || 0) + 1;
        if (fortCount[pr.id] > 1) fault(path + 'exceeds the single fortification per county.');
      } else if (placement.level !== undefined) fault(path + 'level is only supported for the canonical fortification.');
      var countyKey = JSON.stringify([pr.id, placement.buildingId]);
      var holderKey = JSON.stringify([holder, placement.buildingId]);
      countyCounts[countyKey] = (countyCounts[countyKey] || 0) + 1;
      holderCounts[holderKey] = (holderCounts[holderKey] || 0) + 1;
      if (building.maxCounty && countyCounts[countyKey] > building.maxCounty)
        fault(path + 'exceeds building maxCounty.');
      if (building.maxDemesne && holderCounts[holderKey] > building.maxDemesne)
        fault(path + 'exceeds building maxDemesne for opening holder ' + holder + '.');
      if (building.constructionGroup) {
        var group = building.constructionGroup, groupKey = JSON.stringify([pr.id, group.id]);
        groupCounts[groupKey] = (groupCounts[groupKey] || 0) + 1;
        if (groupCounts[groupKey] > group.maxCounty) fault(path + 'exceeds constructionGroup maxCounty.');
      }
      var compiled = { countyId:pr.id, siteId:placement.siteId, buildingId:placement.buildingId,
        condition:placement.condition, s:slot, holderId:holder };
      if (fort) compiled.level = placement.level;
      if (placement.profileId !== undefined) compiled.profileId = placement.profileId;
      out.placements.push(compiled);
    });
    // Consumers cannot accidentally apply the valid prefix of a faulty inventory.
    FB.buildingProfiles.inventoryFaults(definition,out.placements).forEach(fault);
    if (out.errors.length) out.placements = [];
    return out;
  }
  FB.compileOpeningInfrastructure = function (definition) {
    try {
      if (!plainRecord(definition)) throw new Error('Missing bookmark definition.');
      return openingInfrastructurePlan(preparedDefinition(definition.revisions
        ? resolveBookmarkRevision(definition) : definition));
    } catch (error) {
      return { explicit:!!definition && definition.openingInfrastructure !== undefined,
        placements:[], errors:['openingInfrastructure: ' + error.message] };
    }
  };

  FB.validateOpeningInfrastructureState = function (state) {
    var marker = state.openingInfrastructureState;
    if (marker === undefined) return true;
    var start = state.start, definition = start && FB.campaignBookmark(state);
    if (!plainRecord(marker) || Object.keys(marker).length !== 4 ||
        Object.keys(marker).some(function (key) {
          return ['version','explicit','bookmarkId','revision'].indexOf(key) < 0;
        }) || marker.version !== 1 || marker.explicit !== true ||
        typeof marker.bookmarkId !== 'string' || !marker.bookmarkId ||
        typeof marker.revision !== 'string' || !marker.revision || !start ||
        marker.bookmarkId !== start.id || marker.revision !== start.revision ||
        !definition || !plainRecord(definition.openingInfrastructure) ||
        definition.openingInfrastructure.version !== 1 ||
        !Array.isArray(definition.openingInfrastructure.placements)) {
      throw new Error(FB.T('Invalid v4 save field at {path}.',
        { path:'state.openingInfrastructureState' }));
    }
    return true;
  };

  /* Fresh boot only. Restore validates the marker, never applies a declaration.
     No purchase, construction award or economic repair runs in this boundary. */
  FB.initializeOpeningInfrastructure = function (state) {
    if (state.openingInfrastructureState !== undefined) {
      FB.validateOpeningInfrastructureState(state);
      return false;
    }
    var definition = FB.campaignBookmark(state);
    var plan = FB.compileOpeningInfrastructure(definition);
    if (plan.errors.length) throw new Error(plan.errors.join('\n'));
    if (!plan.explicit) return false;
    function fail() {
      throw new Error(FB.T('Opening infrastructure does not match the fresh world.'));
    }
    if (state.turn !== 0 || !state.start || !state.start.revision ||
        !plainRecord(state.realms) || !plainRecord(state.owner) ||
        !plainRecord(state.holder) || !plainRecord(state.dev) || !state.player || !FB.world ||
        (state.buildings !== undefined && !plainRecord(state.buildings)) ||
        !FB.activeBookmark || FB.activeBookmark.id !== state.start.id ||
        (FB.activeBookmark.revision || 'baseline') !== state.start.revision || state.population ||
        state.market || state.treasuryAccounting ||
        Object.keys(state.buildings || {}).some(function (pid) {
          return !Array.isArray(state.buildings[pid]) || state.buildings[pid].length;
        })) fail();
    var original = state.buildings || {}, staged = Object.assign({}, original);
    plan.placements.forEach(function (placement) {
      var pid = placement.countyId, expected = placement.holderId;
      if (expected === state.start.rulerRealmId && state.realms.player && !state.realms[expected])
        expected = 'player';
      var holder = state.holder && state.holder[pid] || state.owner && state.owner[pid];
      var sites = FB.world && FB.world.sitesByProv && FB.world.sitesByProv[pid];
      var site = sites && sites.list && sites.list[placement.s];
      if (holder !== expected || !state.realms[holder] || !state.realms[holder].alive ||
          !site || site.site !== placement.siteId) fail();
      var record = { s:placement.s, id:placement.buildingId, devGranted:0 };
      if (placement.condition === 'ruined') record.ruined = true;
      if (placement.level !== undefined) record.level = placement.level;
      if (placement.profileId !== undefined) FB.buildingProfiles.inherit(state,pid,record,placement);
      if (!Object.prototype.hasOwnProperty.call(staged, pid)) staged[pid] = [];
      else if (staged[pid] === original[pid]) staged[pid] = staged[pid].slice();
      staged[pid].push(record);
    });
    // Publish both facts together only after every placement has been checked.
    state.buildings = staged;
    state.openingInfrastructureState = { version:1, explicit:true,
      bookmarkId:state.start.id, revision:state.start.revision };
    if (FB.invalidateFortIndex) FB.invalidateFortIndex();
    else if (FB.invalidateBuildingIndex) FB.invalidateBuildingIndex(state);
    if (FB.marketWorldDirty) FB.marketWorldDirty();
    if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
    return true;
  };

  /* ================= ERAS AND GOVERNMENT FORMS =================
     A bookmark declares its era (FBDATA.eras) and each realm its government
     form; a realm without one takes the era's default. The engine reads
     these declarations, never the bookmark id. */
  function ownKey(o, key) {
    return !!o && Object.prototype.hasOwnProperty.call(o, key);
  }

  /* The bookmark's declared era. A bookmark that declares none (an older
     mod) runs in the era whose year window holds its start year, or failing
     that the nearest one, so a working legacy world keeps loading. */
  FB.bookmarkEra = function (definition) {
    var eras = FBDATA.eras || {};
    if (!definition) return null;
    if (definition.era !== undefined) {
      return typeof definition.era === 'string' && ownKey(eras, definition.era)
        ? definition.era : null;
    }
    var year = definition.date && definition.date.year;
    if (!isFinite(year)) return null;
    var best = null, bestGap = Infinity;
    for (var id in eras) {
      if (!ownKey(eras, id) || !eras[id]) continue;
      var gap = year < eras[id].from ? eras[id].from - year
        : year > eras[id].to ? year - eras[id].to : 0;
      if (gap < bestGap) { best = id; bestGap = gap; }
    }
    return best;
  };

  /* A campaign's era: its creation stamp, or for a save without one, the
     era of its bookmark. */
  FB.campaignEra = function (state) {
    var eras = FBDATA.eras || {}, start = state && state.start;
    if (start && typeof start.era === 'string' && ownKey(eras, start.era)) {
      return start.era;
    }
    var bookmark = start && start.id ? bookmarkDefinition(String(start.id)) : null;
    return FB.bookmarkEra(bookmark || FB.activeBookmark);
  };

  /* Content membership follows the stamped era; dates follow the live year. */
  FB.contentPeriodFault = function (def) {
    if (!def || typeof def !== 'object' || Array.isArray(def)) return 'period must be an object';
    if (def.eras !== undefined) {
      if (!Array.isArray(def.eras)) return 'eras must be a list';
      var seen = {};
      for (var i = 0; i < def.eras.length; i++) {
        var id = def.eras[i];
        if (typeof id !== 'string' || !ownKey(FBDATA.eras, id) || seen[id]) return 'eras must name unique known eras';
        seen[id] = true;
      }
    }
    for (var key of ['yearMin', 'yearMax']) {
      if (def[key] !== undefined && (typeof def[key] !== 'number' ||
          !isFinite(def[key]) || Math.floor(def[key]) !== def[key])) return key + ' must be an integer';
    }
    if (def.yearMin !== undefined && def.yearMax !== undefined &&
        def.yearMin > def.yearMax) return 'yearMin must not exceed yearMax';
    return null;
  };
  FB.contentPeriodEnabled = function (state, def) {
    var year = state && state.date ? state.date.year : FB.activeBookmark && FB.activeBookmark.date.year;
    var era = state ? FB.campaignEra(state) : FB.activeEra;
    // Opt-in periods follow the saved campaign, including its retained revision.
    // A title selection or a matching live date cannot supply missing identity.
    if (def && def.bookmarkIds !== undefined) {
      var id = state && state.start && state.start.id;
      if (typeof id !== 'string' || !ownKey(FBDATA.bookmarks || {}, id) ||
          !Array.isArray(def.bookmarkIds) || def.bookmarkIds.indexOf(id) < 0) return false;
      try {
        var bookmark = FB.campaignBookmark(state);
        if (!bookmark || bookmark.id !== id) return false;
      } catch (error) { return false; }
    }
    return !!def && (!def.eras || def.eras.indexOf(era) >= 0) &&
      (def.yearMin === undefined || year >= def.yearMin) &&
      (def.yearMax === undefined || year <= def.yearMax);
  };
  /* Ascending tables select the last entry effective by this year. A null
     from is an explicit timeless baseline; no entry is borrowed from the future. */
  FB.yearTableFault = function (rows) {
    if (!Array.isArray(rows) || !rows.length) return 'year table must be a nonempty list';
    var previous = -Infinity;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i], from = row && row.from;
      if (!row || typeof row !== 'object' || Array.isArray(row) ||
          (from === null ? i !== 0 : typeof from !== 'number' || !isFinite(from) || Math.floor(from) !== from || from <= previous)) {
        return 'year table entries must have ascending unique integer from years';
      }
      previous = from === null ? -Infinity : from;
    }
    return null;
  };
  FB.yearTableEntry = function (rows, year) {
    var selected = null;
    for (var i = 0; i < (rows || []).length; i++) {
      if (rows[i].from === null || rows[i].from <= year) selected = rows[i];
      else break;
    }
    return selected;
  };

  /* The culture generation falls back on when the map supplies none. */
  FB.eraDefaultCulture = function (state) {
    var eras = FBDATA.eras || {};
    var ids = [FB.campaignEra(state), FB.bookmarkEra(FB.activeBookmark)];
    for (var i = 0; i < ids.length; i++) {
      var era = ids[i] && eras[ids[i]];
      if (era && ownKey(FBDATA.cultures, era.defaultCulture)) return era.defaultCulture;
    }
    return Object.keys(FBDATA.cultures)[0];
  };

  FB.validateEraData = function () {
    var errors = [], eras = FBDATA.eras, windows = [];
    if (!eras || typeof eras !== 'object' || Array.isArray(eras)) {
      return [FB.T('Eras are missing.')];
    }
    var styles = FBDATA.architectureStyles || {};
    if (!plainRecord(styles) || !ownKey(styles, 'manuscript')) {
      errors.push(FB.T('The default architecture style is missing.'));
    }
    for (var styleId in styles) if (ownKey(styles, styleId)) {
      var styleFaults = FB.architectureStyleFaults(styles[styleId]);
      if (!/^[a-z][a-z0-9_]*$/.test(styleId) || styleFaults.length) {
        errors.push(FB.T('Invalid architecture style {id}.', { id:styleId }));
      }
    }
    for (var id in eras) {
      if (!ownKey(eras, id)) continue;
      var era = eras[id];
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !era || typeof era !== 'object' ||
          !Number.isInteger(era.from) || !Number.isInteger(era.to) ||
          era.from > era.to) {
        errors.push(FB.T('Invalid era {id}.', { id:id }));
        continue;
      }
      if (!ownKey(FBDATA.governmentForms, era.defaultGovernment)) {
        errors.push(FB.T('Era {id} has unknown default government {form}.',
          { id:id, form:String(era.defaultGovernment) }));
      }
      if (!ownKey(FBDATA.cultures, era.defaultCulture)) {
        errors.push(FB.T('Era {id} has unknown default culture {culture}.',
          { id:id, culture:String(era.defaultCulture) }));
      }
      if (era.architecture !== null && era.architecture !== undefined &&
          (typeof era.architecture !== 'string' || !ownKey(styles, era.architecture))) {
        errors.push(FB.T('Era {id} has an unknown architecture style.', { id:id }));
      }
      if (era.emblem !== null && era.emblem !== undefined && !FB.isEmblemStyle(era.emblem)) {
        errors.push(FB.T('Era {id} has an unknown emblem style.', { id:id }));
      }
      if (FB.currencyPresentationFaults(era.currency).length) {
        errors.push(FB.T('Era {id} has an invalid currency definition.', { id:id }));
      }
      /* the technology and military slots (js/technology.js, js/armies.js) */
      var slotErrors = (FB.validateEraTechnology ? FB.validateEraTechnology(id, era) : [])
        .concat(FB.validateEraMilitary ? FB.validateEraMilitary(id, era) : [],
          FB.station.validateLadder(era.ladder, id, false));
      for (var se = 0; se < slotErrors.length; se++) errors.push(slotErrors[se]);
      errors.push.apply(errors, FB.systems.validateLayer(era.systems, FB.T('Era {id}', { id:id })));
      errors.push.apply(errors, FB.balanceLayers.validate(era.balance,
        FB.T('Era {id}', { id:id })));
      for (var wi = 0; wi < windows.length; wi++) {
        if (era.from <= windows[wi].to && windows[wi].from <= era.to) {
          errors.push(FB.T('Eras {a} and {b} overlap.', { a:windows[wi].id, b:id }));
        }
      }
      windows.push({ id:id, from:era.from, to:era.to });
    }
    return errors;
  };

  /* The resolve step of activation: the bookmark's era and each authored
     realm's government form, with a named fault for anything unknown or
     unregistered. A faulty form is reported once, at its first realm. */
  FB.resolveBookmarkPlatform = function (definition) {
    var eras = FBDATA.eras || {}, faults = [], governments = {}, reported = {};
    var eraId = FB.bookmarkEra(definition), era = eraId ? eras[eraId] : null;
    var year = definition && definition.date ? definition.date.year : undefined;
    if (definition && definition.era !== undefined && !eraId) {
      faults.push('unknown era ' + definition.era + '.');
    } else if (!eraId) {
      faults.push('no era resolves for start year ' + year + '.');
    } else if (!(year >= era.from && year <= era.to)) {
      faults.push('start year ' + year + ' is outside era ' + eraId + ' (' +
        era.from + '–' + era.to + ').');
    }
    var realms = definition && Array.isArray(definition.realms) ? definition.realms : [];
    for (var i = 0; i < realms.length; i++) {
      var realm = realms[i];
      if (!realm || !realm.id) continue;
      var formId = realm.government !== undefined ? realm.government
        : era ? era.defaultGovernment : undefined;
      if (formId === undefined) continue;
      governments[realm.id] = formId;
      if (ownKey(reported, formId)) continue;
      reported[formId] = true;
      var problems = FB.governments.problems(formId);
      for (var pi = 0; pi < problems.length; pi++) {
        var problem = problems[pi];
        if (problem.kind === 'unknown_form') {
          faults.push('realm ' + realm.id + ' has unknown government ' + formId + '.');
        } else if (problem.kind === 'missing') {
          faults.push('realm ' + realm.id + ' uses government ' + formId +
            ', which names no ' + problem.slot + ' strategy.');
        } else {
          faults.push('realm ' + realm.id + ' uses government ' + formId +
            ', whose ' + problem.slot + ' strategy ' + problem.id +
            ' is not registered.');
        }
      }
    }
    return { era:eraId, governments:governments, faults:faults };
  };

  /* Every settled county has at least its principal culture/faith pair.
     Authored community arrays stay ordered and are copied into a normalized
     projection so UI callers never need to special-case the optional field. */
  FB.provinceCommunities = function (province) {
    if (!province || province.wasteland) return [];
    var source = Array.isArray(province.communities) && province.communities.length
      ? province.communities
      : [{ culture:province.culture, religion:province.religion }];
    return source.map(function (entry) {
      var normalized = { culture:entry.culture, religion:entry.religion };
      if (entry.paired === true) normalized.paired = true;
      if (entry.populationShare0 !== undefined) {
        normalized.populationShare0 = entry.populationShare0;
      }
      return normalized;
    });
  };

  /* Presence-only community lists remain valid for old mods, but exposing the
     fallback separately lets authoring tools explain that only the principal
     pair receives simulated population. Core bookmarks have no diagnostics. */
  FB.communityShareDiagnostics = function (definition) {
    var diagnostics = [];
    var label = definition && definition.id ? definition.id : '?';
    var provinces = definition && Array.isArray(definition.provinces)
      ? definition.provinces : [];
    for (var i = 0; i < provinces.length; i++) {
      var province = provinces[i];
      if (!province || !Array.isArray(province.communities) ||
          province.communities.length < 2) continue;
      var weighted = false;
      for (var ci = 0; ci < province.communities.length; ci++) {
        if (province.communities[ci] &&
            province.communities[ci].populationShare0 !== undefined) {
          weighted = true;
          break;
        }
      }
      if (!weighted) {
        diagnostics.push('Bookmark ' + label + ': province ' + province.id +
          ' has presence-only communities; simulated population begins entirely in the principal community.');
      }
    }
    return diagnostics;
  };

  function topDefinitionRealm(realms, rid) {
    var cur = rid, seen = {};
    while (cur && realms[cur] && realms[cur].liege) {
      if (seen[cur]) return null;
      seen[cur] = 1;
      cur = realms[cur].liege;
    }
    return cur;
  }

  function validRulerProfile(ruler) {
    return !!ruler && (ruler.generated === true || !!ruler.name) &&
      (ruler.generated === undefined || typeof ruler.generated === 'boolean') &&
      (ruler.sex === 'm' || ruler.sex === 'f') &&
      !!FBDATA.cultures[ruler.culture] && isFinite(ruler.born) &&
      isFinite(ruler.mar) && !!FBDATA.traits[ruler.trait];
  }

  /* Activation is also the runtime schema gate for base and mod-provided
     bookmarks. Returning all faults together makes a broken atomic world much
     easier for a mod author to repair than failing at its first bad county. */
  /* Validate declarations before activation changes any world globals. */
  FB.royalCourtFaults = function (court, ruler, year, provinces, defaultPolicyId) {
    const errors = [], members = Object.create(null);
    function fault(detail) { errors.push('royalCourt: ' + detail); }
    if (!court || typeof court !== 'object' || Array.isArray(court) ||
        !Array.isArray(court.members) || court.members.length > 24) {
      return ['royalCourt: members must be a list of at most 24 people.'];
    }
    if (court.dynasty !== undefined && (typeof court.dynasty !== 'string' || !court.dynasty.trim()))
      fault('invalid dynasty name.');
    if (!ruler || !Number.isInteger(ruler.born) || ruler.born > year) fault('invalid ruler birth.');
    members.ruler = { id:'ruler', sex:ruler && ruler.sex || 'm',
      born:ruler && ruler.born, alive:true,
      fatherId:court.rulerFatherId, motherId:court.rulerMotherId,
      siblingIds:court.rulerSiblingIds || [], spouseId:court.spouseId };
    court.members.forEach(function (m) {
      if (!m || typeof m !== 'object' || !/^[a-z][a-z0-9_]*$/.test(m.id || '') ||
          m.id === 'ruler' || ownKey(members, m.id)) {
        fault('invalid or duplicate member id.'); return;
      }
      members[m.id] = m;
      if (!(typeof m.name === 'string' && m.name.trim()) && m.generated !== true ||
          m.name !== undefined && m.generated === true ||
          m.generated !== undefined && typeof m.generated !== 'boolean' ||
          ['m','f'].indexOf(m.sex) < 0 || !Number.isInteger(m.born) || m.born > year ||
          !ownKey(FBDATA.cultures, m.culture) || !FB.faithAssignable(m.religion, null) ||
          m.alive !== undefined && typeof m.alive !== 'boolean' ||
          m.died !== undefined && (!Number.isInteger(m.died) || m.died < m.born ||
            m.died > year || m.alive !== false) ||
          m.mar !== undefined && (typeof m.mar !== 'number' || !isFinite(m.mar) || m.mar < 0) ||
          m.trait !== undefined && !ownKey(FBDATA.traits, m.trait) ||
          m.dynasty !== undefined && (typeof m.dynasty !== 'string' || !m.dynasty.trim()) ||
          m.homeProvinceId !== undefined && (!provinces[m.homeProvinceId] || provinces[m.homeProvinceId].wasteland)) {
        fault('invalid person ' + m.id + '.');
      }
    });
    Object.keys(members).forEach(function (id) {
      const m = members[id];
      ['fatherId','motherId'].forEach(function (key) {
        if (m[key] === undefined) return;
        const parent = members[m[key]];
        if (!parent || parent.id === id || parent.sex !== (key === 'fatherId' ? 'm' : 'f') ||
            !Number.isInteger(parent.born) || m.born - parent.born < 12 ||
            parent.died !== undefined && m.born > parent.died + 1) fault('invalid ' + key + ' for ' + id + '.');
      });
      if (m.spouseId !== undefined && m.spouseId !== null) {
        const spouse = members[m.spouseId];
        if (!spouse || spouse.id === id || spouse.alive === false || m.alive === false ||
            spouse.spouseId !== id || year - m.born < 16 || year - spouse.born < 16)
          fault('inconsistent spouse for ' + id + '.');
      }
      if (m.siblingIds !== undefined) {
        if (!Array.isArray(m.siblingIds) || m.siblingIds.some(function (siblingId, i) {
          const sibling = members[siblingId];
          return !sibling || siblingId === id || m.siblingIds.indexOf(siblingId) !== i ||
            !Array.isArray(sibling.siblingIds) || sibling.siblingIds.indexOf(id) < 0;
        })) fault('inconsistent siblings for ' + id + '.');
      }
    });
    const visiting = {}, done = {};
    function visit(id) {
      if (visiting[id]) { fault('genealogy cycle.'); return; }
      if (done[id] || !members[id]) return;
      visiting[id] = true;
      const m = members[id];
      if (m.fatherId) visit(m.fatherId);
      if (m.motherId) visit(m.motherId);
      delete visiting[id]; done[id] = true;
    }
    Object.keys(members).forEach(visit);
    const spec = court.succession;
    const policy = FB.governments.strategy('succession', spec ? spec.policyId : defaultPolicyId || 'dynastic');
    if (spec !== undefined && (!spec || typeof spec !== 'object' ||
        !policy || typeof policy.eligible !== 'function')) fault('unsupported succession policy.');
    const founder = court.founderId || 'ruler';
    if (court.founderId !== undefined && (typeof court.founderId !== 'string' ||
        !ownKey(members, court.founderId))) fault('invalid dynasty founder reference.');
    if (!members[founder] || policy && policy.requiresFounder &&
        (court.founderId === undefined || members[founder].sex !== 'm'))
      fault('unresolved dynasty founder.');
    if (policy && policy.requiresFounder && members[founder]) {
      let current = members.ruler, seen = {};
      while (current && !seen[current.id] && current.id !== founder && current.sex === 'm') {
        seen[current.id] = true; current = members[current.fatherId];
      }
      if (!current || current.id !== founder) fault('ruler is outside the founder’s male line.');
    }
    if (spec && spec.preferredMemberId !== undefined) {
      const preferred = members[spec.preferredMemberId];
      const graph = { members:members, founderId:founder, rulerMemberId:'ruler' };
      const descendants = [];
      function descend(id, seen) {
        if (seen[id]) return;
        seen[id] = true;
        Object.keys(members).forEach(function (key) {
          const m = members[key];
          if ((m.fatherId || m.motherId) !== id) return;
          // The ruler is never their own heir, but the ruler's children are.
          if (key === 'ruler') descend(key, seen);
          else if (m.alive !== false) descendants.push(key);
          else descend(key, seen);
        });
      }
      descend(founder, {});
      if (!preferred || preferred.alive === false || preferred.id === court.spouseId || !policy ||
          !policy.eligible(preferred, graph, year, descendants)) fault('ineligible preferred successor.');
    }
    return errors;
  };

  /* Shared by activation and the mod gate, before installing any definitions. */
  FB.localInstitutionDefinitionFaults = function (definition, catalogs) {
    var errors = [], defs = definition.localInstitutions;
    if (defs === undefined) return errors;
    if (!plainRecord(defs)) return ['localInstitutions must be an object keyed by institution id.'];
    catalogs = catalogs || FBDATA;
    if (FB.religiousInstitutionCatalogFaults) {
      var catalogErrors = FB.religiousInstitutionCatalogFaults(catalogs);
      if (catalogErrors.length) return catalogErrors;
    }
    var provinces = {}, offices = {};
    (Array.isArray(definition.provinces) ? definition.provinces : []).forEach(function (p) { if (p) provinces[p.id] = p; });
    var geography = (catalogs.geographies || {})[FB.bookmarkGeography(definition)];
    var sites = geography && geography.sites || catalogs.settlementSites || {};
    var layoutId = definition.settlementLayout !== undefined ? definition.settlementLayout
      : ownKey(catalogs.settlementLayouts, definition.id) ? definition.id : geography && geography.defaultLayout;
    var layout = (catalogs.settlementLayouts || {})[layoutId] || {};
    Object.keys(defs).forEach(function (id) {
      var def = defs[id], path = 'localInstitutions.' + id;
      function fault(detail) { errors.push(path + ': ' + detail); }
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !plainRecord(def)) { fault('invalid institution record.'); return; }
      if (typeof def.city !== 'string' || !def.city.trim() ||
          ['senate','council','see','patriarchate','congregation','school','temple','monastery','ritual_community'].indexOf(def.kind) < 0) fault('invalid city or kind.');
      if (def.profileId !== undefined) {
        if (!FB.religiousInstitutionDefinitionFaults) fault('institution profile validator is unavailable.');
        else errors = errors.concat(FB.religiousInstitutionDefinitionFaults(id, def, definition, catalogs));
      } else if (['school','temple','monastery','ritual_community'].indexOf(def.kind) >= 0) fault('institution kind requires a profile.');
      if (def.freshOnly !== undefined && typeof def.freshOnly !== 'boolean') fault('freshOnly must be boolean.');
      if (def.officeSystem !== undefined && (def.profileId || !def.officeId ||
          def.officeSystem !== null && !ownKey(catalogs.systems, def.officeSystem))) fault('invalid local office system.');
      if (def.communionWith !== undefined && (def.profileId || !def.officeId ||
          !Array.isArray(def.communionWith) || def.communionWith.length > 8 ||
          def.communionWith.some(function (target, index) {
            return target === id || !ownKey(defs, target) || !defs[target].officeId || defs[target].profileId ||
              def.communionWith.indexOf(target) !== index;
          }))) fault('invalid opening office communion.');
      if (!def.profileId && def.jurisdictionIds !== undefined && (!Array.isArray(def.jurisdictionIds) ||
          !def.jurisdictionIds.length && def.provinceId !== null || def.jurisdictionIds.length > 16 || def.jurisdictionIds.some(function (pid, index) {
            return !ownKey(provinces, pid) || def.jurisdictionIds.indexOf(pid) !== index;
          }) || def.provinceId !== null && def.jurisdictionIds.indexOf(def.provinceId) < 0)) fault('invalid local jurisdiction.');
      if (def.officeProfile !== undefined) {
        var op = def.officeProfile;
        if (!plainRecord(op) || Object.keys(op).some(function (key) { return ['holderSex','holderRole','minAge'].indexOf(key) < 0; }) ||
            op.holderSex !== undefined && op.holderSex !== null && ['m','f'].indexOf(op.holderSex) < 0 ||
            op.holderRole !== undefined && op.holderRole !== null && ['priest','monk'].indexOf(op.holderRole) < 0 ||
            op.minAge !== undefined && (!Number.isInteger(op.minAge) || op.minAge < 18 || op.minAge > 80) || !def.officeId)
          fault('invalid local office eligibility profile.');
      }
      if (def.chapterId !== undefined && (!def.officeId || !defs[def.chapterId] || defs[def.chapterId].kind !== 'congregation' ||
          defs[def.chapterId].officeId || defs[def.chapterId].provinceId !== def.provinceId)) fault('invalid local chapter reference.');
      var isChurch = def.kind === 'see' || def.kind === 'patriarchate';
      if (!def.profileId && (isChurch ? typeof def.officeId !== 'string' || !/^[a-z][a-z0-9_]*$/.test(def.officeId) : def.officeId !== undefined))
        fault('invalid officeId for institution kind.');
      if (def.officeId) {
        if (offices[def.officeId]) fault('duplicate officeId ' + def.officeId + '.');
        offices[def.officeId] = true;
        Object.keys(catalogs.religions || {}).forEach(function (faithId) {
          var faith = catalogs === FBDATA ? FB.religionOf(faithId, null) : catalogs.religions[faithId];
          var head = faith && (faith.head || faith.properties && faith.properties.head);
          if (!head || head.officeId !== def.officeId) return;
          var localFaith = catalogs === FBDATA ? FB.religionOf(def.religion, null) : catalogs.religions[def.religion];
          var localHead = localFaith && (localFaith.head || localFaith.properties && localFaith.properties.head);
          // A faith's episcopal head can also be its campaign's local see.
          // Both declarations then seed the same character-held office ledger.
          if (def.profileId || !isChurch || head.holderKind !== 'character' || head.succession === 'political_incumbent' || head.system !== 'episcopal_sees' ||
              !localHead || localHead.officeId !== def.officeId)
            fault('officeId collides with an incompatible central faith office.');
        });
      }
      if (!ownKey(catalogs.cultures, def.culture) || !catalogs.cultures[def.culture] || catalogs.cultures[def.culture].active === false) fault('unknown or inactive culture.');
      if (!ownKey(catalogs.religions, def.religion) || !catalogs.religions[def.religion] || catalogs.religions[def.religion].active === false ||
          catalogs.religions[def.religion].assignable === false ||
          catalogs === FBDATA && !FB.faithAssignable(def.religion, null)) fault('unknown or unassignable faith.');
      if (def.provinceId === null) {
        if ((!isChurch && !def.profileId) || def.site !== null) fault('only an explicit off-map institution may have a null seat.');
      } else {
        var province = provinces[def.provinceId], entries = province && (province.settlements || layout[def.provinceId]);
        if (!province || province.wasteland || !ownKey(sites, def.site) || !Array.isArray(entries) ||
            !entries.some(function (entry) { return entry && entry.site === def.site; })) fault('seat must resolve in an inhabited province settlement layout.');
      }
      if (def.vacant !== undefined && typeof def.vacant !== 'boolean') fault('vacant must be true or false.');
      if (def.historicalName !== undefined && (typeof def.historicalName !== 'string' || !def.historicalName.trim())) fault('invalid historicalName.');
      if (def.vacant === true && def.historicalName) fault('vacant institution cannot seed a historicalName.');
      var profile = def.representative;
      if (profile === undefined) return;
      if (!plainRecord(profile)) { fault('representative must be a profile object.'); return; }
      Object.keys(profile).forEach(function (key) {
        if (['name','born','sex','role','station','skills','traits'].indexOf(key) < 0) fault('unknown representative field ' + key + '.');
      });
      if (profile.name !== undefined && (typeof profile.name !== 'string' || !profile.name.trim())) fault('invalid representative name.');
      if (profile.name && def.historicalName && profile.name !== def.historicalName) fault('conflicting representative names.');
      if (profile.born !== undefined && (!Number.isInteger(profile.born) || !definition.date ||
          profile.born > definition.date.year - (isChurch ? 18 : 0))) fault('invalid representative birth year.');
      if (profile.sex !== undefined && (['m','f'].indexOf(profile.sex) < 0 || isChurch && profile.sex !== 'm')) fault('invalid representative sex.');
      if (profile.role !== undefined && (['priest','notable','monk'].indexOf(profile.role) < 0 ||
          isChurch && profile.role !== 'priest' || def.kind === 'congregation' &&
          ['priest','monk'].indexOf(profile.role) < 0)) fault('invalid representative role.');
      if (profile.station !== undefined && (!Number.isInteger(profile.station) || profile.station < 0 || profile.station > 7)) fault('invalid representative station.');
      if (profile.skills !== undefined && (!plainRecord(profile.skills) || Object.keys(profile.skills).some(function (skill) {
        return FB.SKILLS.indexOf(skill) < 0 || !Number.isFinite(profile.skills[skill]) || profile.skills[skill] < 0;
      }))) fault('invalid representative skills.');
      if (profile.traits !== undefined && (!Array.isArray(profile.traits) || profile.traits.some(function (trait, i) {
        return !ownKey(catalogs.traits, trait) || profile.traits.indexOf(trait) !== i;
      }))) fault('invalid representative traits.');
      if (def.vacant === true && (def.historicalName || Object.keys(profile).length)) fault('vacant institution cannot seed a representative.');
    });
    return errors;
  };

  // Inhabited province and realm ids across the revisions of the bookmark
  // being validated, scoped to a catalogue or resolved-world validation.
  var revisionSiblings = null;
  function bookmarkRevisionSiblings(definition, runtimeOnly) {
    var siblings = { provinces:{}, realms:{} };
    Object.keys(definition.revisions).forEach(function (revision) {
      try {
        var resolved = resolveBookmarkRevision(definition, revision);
        (resolved.provinces || []).forEach(function (p) { if (p && !p.wasteland) siblings.provinces[p.id] = true; });
        (resolved.realms || []).forEach(function (r) { if (r) siblings.realms[r.id] = true; });
      } catch (error) {
        if (!runtimeOnly) throw error;
      }
    });
    return siblings;
  }

  /* Cross-catalogue requirements are checked on the prepared definition,
     before activation changes the live world. No init hooks, RNG or saved
     representatives participate in authoring validation. */
  function bookmarkRequirementContext(definition, platform, storyContext, worldFaiths, sharedWorld) {
    var stories = storyContext || FB.stories;
    var errors = [], era = FBDATA.eras[platform.era];
    var geography = sharedWorld ? sharedWorld.geography : FB.geography(FB.bookmarkGeography(definition));
    var provinces = sharedWorld ? sharedWorld.provinces : {}, realms = sharedWorld ? sharedWorld.realms : {};
    var cultures = {}, faiths = {}, starts = sharedWorld ? Object.assign({},sharedWorld.starts) : {};
    function fault(owner, detail) { errors.push(owner + ': ' + detail); }
    function list(value, owner, check) {
      if (!Array.isArray(value)) { fault(owner, 'must be a list.'); return; }
      var seen = {};
      value.forEach(function (id) {
        if (typeof id !== 'string' || !id || seen[id]) fault(owner, 'invalid or duplicate id ' + id + '.');
        else { seen[id] = true; check(id); }
      });
    }
    if (!sharedWorld) {
      (definition.provinces || []).forEach(function (p) { if (p) provinces[p.id] = p; });
      (definition.realms || []).forEach(function (r) { if (r) realms[r.id] = r; });
      (FBDATA.startScenarios || []).forEach(function (s) { if (s) starts[s.id] = s; });
    }
    var sites = sharedWorld ? sharedWorld.sites : geographySites(geography);
    var forms = sharedWorld ? sharedWorld.forms : [];
    if (!sharedWorld) Object.keys(platform.governments).forEach(function (id) {
      var form = platform.governments[id];
      if (forms.indexOf(form) < 0) forms.push(form);
    });
    // Availability depends on the form, not on how many realms use it.
    // Share exact scoped answers only within this synchronous world/start
    // review. Another candidate or an in-place edit gets a fresh context.
    var systemChecks = sharedWorld ? sharedWorld.systemChecks : Object.create(null);
    function system(id, faith, form) {
      var key = JSON.stringify([id,faith || null,form || null]);
      if (!ownKey(systemChecks,key)) systemChecks[key] = FB.systems.enabledForBookmark(definition,id,faith,form);
      return systemChecks[key];
    }
    function availableSystem(id, faith, form) {
      if (form) return system(id, faith, form);
      if (system(id, faith)) return true;
      if (forms.some(function (candidate) { return system(id, faith, candidate); })) return true;
      return !faith && Object.keys(Object.assign({}, worldFaiths, faiths)).some(function (candidate) {
        return system(id, candidate) || forms.some(function (form) { return system(id, candidate, form); });
      });
    }
    function identity(row, owner, consumer, year) {
      if (!row) return;
      if (row.culture !== undefined) {
        if (!FB.cultureExists(row.culture, null)) fault(owner, 'unknown culture ' + row.culture + '.');
        else cultures[row.culture] = true;
      }
      if (row.religion !== undefined) {
        if (!FB.faithAssignable(row.religion, null)) fault(owner, 'unknown or unassignable faith ' + row.religion + '.');
        else {
          faiths[row.religion] = true;
          var rawBookmark = FBDATA.bookmarks[definition.id] || definition;
          if ((definition.revision || 'baseline') === (rawBookmark.revision || 'baseline') &&
              FB.religionOf(row.religion, null).legacy)
            fault(owner, 'fresh revision names legacy faith ' + row.religion + '.');
          var authored = year === undefined ? definition : Object.assign({}, definition,
            { date:Object.assign({}, definition.date, { year:year }) });
          if ((definition.revision || 'baseline') === (rawBookmark.revision || 'baseline') &&
              !FB.faithHistoricalAvailable(row.religion, authored, consumer || 'character'))
            fault(owner, 'faith ' + row.religion + ' is unavailable for this dated consumer.');
        }
      }
    }
    function requirements(req, owner, faith, form, attached) {
      if (req === undefined) return;
      if (!plainRecord(req)) { fault(owner, 'requirements must be an object.'); return; }
      var known = { eras:FBDATA.eras, geographies:FBDATA.geographies, governments:FBDATA.governmentForms,
        provinces:provinces, sites:sites, realms:realms, starts:starts, systems:FBDATA.systems,
        capabilities:FBDATA.capabilities };
      Object.keys(req).forEach(function (key) {
        if (key === 'titles') {
          if (!Array.isArray(req.titles)) { fault(owner, 'requirements.titles must be a list.'); return; }
          req.titles.forEach(function (ref) {
            var table = ref && { duchy:definition.duchies, kingdom:definition.kingdoms, empire:definition.empires }[ref.kind];
            if (!table || !FB.titleIds.resolve(ref.kind, ref.id, table)) fault(owner, 'unknown title ' + (ref && ref.kind) + '/' + (ref && ref.id) + '.');
          });
          return;
        }
        if (key === 'stories') {
          list(req[key], owner + '.requirements.' + key, function (id) {
            var attachedStories = Array.isArray(attached) ? attached : Array.isArray(definition.stories) ? definition.stories : [];
            if (attachedStories.indexOf(id) < 0) fault(owner, 'requires unattached story ' + id + '.');
          });
          return;
        }
        if (!ownKey(known, key)) { fault(owner, 'unknown requirement kind ' + key + '.'); return; }
        list(req[key], owner + '.requirements.' + key, function (id) {
          if (!ownKey(known[key], id)) { fault(owner, 'unknown ' + key + ' requirement ' + id + '.'); return; }
          if (key === 'systems' && !availableSystem(id, faith, form)) fault(owner, 'requires unavailable system ' + id + '.');
          if (key === 'capabilities' && !FB.capabilityInEraWindow(id, platform.era)) fault(owner, 'capability ' + id + ' is granted by no technology in era ' + platform.era + '.');
        });
      });
      if (Array.isArray(req.eras) && req.eras.indexOf(platform.era) < 0) fault(owner, 'cannot apply to era ' + platform.era + '.');
      if (Array.isArray(req.geographies) && req.geographies.indexOf(FB.bookmarkGeography(definition)) < 0) fault(owner, 'cannot apply to geography ' + FB.bookmarkGeography(definition) + '.');
      if (Array.isArray(req.governments) && !req.governments.some(function (id) { return forms.indexOf(id) >= 0; })) fault(owner, 'requires an absent government form.');
    }
    function story(id, kind, attached, owner) {
      var def = stories.get(id);
      if (!def || def.kind !== kind) { fault(owner, 'unregistered ' + kind + ' story ' + id + '.'); return; }
      (def.requires || []).forEach(function (required) {
        if (attached.indexOf(required) < 0) fault(owner, 'story ' + id + ' requires unattached story ' + required + '.');
      });
      if (def.appliesToBookmark) {
        try { if (!def.appliesToBookmark(definition)) fault(owner, 'story ' + id + ' cannot apply to this bookmark.'); }
        catch (error) { fault(owner, 'story ' + id + ' applicability failed: ' + error.message); }
      }
      requirements(def.requirements, 'story ' + id, null, null, attached);
      if (def.declaration) {
        var declarationErrors = stories.definitionFaults(def.declaration, definition, attached);
        declarationErrors.forEach(function (error) {
          errors.push(error);
        });
        requirements(def.declaration.requirements, 'story ' + id, null, null, attached);
        var storyRealms = Object.assign({}, realms), visited = {};
        // A dependent story may refer to a polity its prerequisite creates.
        // Merely listing an unrelated future grant does not satisfy a cast.
        function futureRealms(required) {
          if (visited[required] || attached.indexOf(required) < 0) return;
          visited[required] = true;
          var prerequisite = stories.get(required), declaration = prerequisite && prerequisite.declaration;
          if (declaration && declaration.grant) storyRealms[declaration.grant.realmId] = true;
          if (declaration && declaration.realm) storyRealms[declaration.realm.id] = true;
          (declaration && Array.isArray(declaration.regions) ? declaration.regions : []).forEach(function (region) {
            if (region && region.grant) storyRealms[region.grant.id] = true;
          });
          (prerequisite && prerequisite.requires || []).forEach(futureRealms);
        }
        (def.requires || []).forEach(futureRealms);
        // Only a trusted type product can prove one otherwise missing realm
        // reference at its exact declaration path. Never expand storyRealms:
        // the proof grants no references to other fields or dependent stories.
        function provenReference(where, value) {
          if (declarationErrors.length || !def.validatesBookmarkReference) return false;
          try { return def.validatesBookmarkReference(definition, where, value) === true; }
          catch (error) { return false; }
        }
        // Typed fields of reusable story declarations, excluding the realm
        // a partition/foundation creates in the future.
        function walk(row, path) {
          if (!row || typeof row !== 'object') return;
          if (Array.isArray(row)) { row.forEach(function (v, i) { walk(v, path + '.' + i); }); return; }
          Object.keys(row).forEach(function (key) {
            var value = row[key], where = path ? path + '.' + key : key, table = null;
            if (key === 'requirements' || key === 'news' || key === 'registrationBefore' || key === 'registrationAfter') return;
            if (/ProvinceId$/.test(key) || ['provinceId','capital','originProvinceId'].indexOf(key) >= 0 ||
                def.declaration.type === 'civilian_migration' && (key === 'from' || key === 'to')) table = provinces;
            if ((/RealmId$/.test(key) || ['realmId','issuerRealmId','formerRealmId','liege'].indexOf(key) >= 0) && where !== 'grant.realmId') table = storyRealms;
            if (key === 'culture' || /CultureId$/.test(key) || key === 'cultureId') table = FBDATA.cultures;
            if (key === 'religion' || /FaithId$/.test(key) || key === 'faithId') table = FBDATA.religions;
            if (key === 'governmentForm' || /GovernmentForm$/.test(key) || key === 'government') table = FBDATA.governmentForms;
            if (key === 'officeId' && path.indexOf('opening.authority.') === 0 ||
                ['sovereignOfficeId','judicialOfficeId','commandOfficeId'].indexOf(key) >= 0) table = FBDATA.authorityOffices;
            if (key === 'institutionId' && path.indexOf('opening.authority.') === 0) table = storyRealms;
            if (['court_settlement','ruler_restoration','contested_office','political_track'].indexOf(def.declaration.type) >= 0 &&
                (key === 'source' || /Source$/.test(key))) table = FBDATA.legitimacySources;
            if (key === 'churchId' || key === 'civicId') table = definition.localInstitutions !== undefined ? definition.localInstitutions : FBDATA.localInstitutions;
            if (table && typeof value === 'string' && !ownKey(table, value) &&
                !(table === storyRealms && provenReference(where, value)))
              fault('story ' + id, where + ' references unknown id ' + value + '.');
            if ((key === 'culture' || /CultureId$/.test(key) || key === 'cultureId') && typeof value === 'string') identity({ culture:value }, 'story ' + id);
            if ((key === 'religion' || /FaithId$/.test(key) || key === 'faithId') && typeof value === 'string')
              identity({ religion:value }, 'story ' + id, 'story', path.indexOf('opening.') === 0 ? undefined :
                Number.isInteger(def.declaration.firstYear) ? Math.max(definition.date.year, def.declaration.firstYear) : undefined);
            var many = ['counties','countyIds','retainedCountyIds'].indexOf(key) >= 0 ? provinces
              : ['ownerIds','remnantRealmIds','revoltRealmIds'].indexOf(key) >= 0 ? storyRealms : null;
            if (many && Array.isArray(value)) value.forEach(function (ref) {
              if (!ownKey(many, ref)) fault('story ' + id, where + ' references unknown id ' + ref + '.');
            });
            if ((key === 'kingdomId' || key === 'target' && path.indexOf('historySeed.') === 0) &&
                !FB.titleIds.resolve('kingdom', value, definition.kingdoms)) fault('story ' + id, 'unknown kingdom ' + value + '.');
            if ((key === 'storyId' || key === 'parentStoryId') && attached.indexOf(value) < 0) fault('story ' + id, where + ' references unattached story ' + value + '.');
            walk(value, where);
          });
        }
        walk(def.declaration, '');
      }
    }
    function worldRequirements() {
      (definition.provinces || []).forEach(function (p) {
        if (!p) return;
        if (!p.wasteland) { identity(p, 'province ' + p.id, 'community'); (Array.isArray(p.communities) ? p.communities : []).forEach(function (c) { identity(c, 'province ' + p.id + ' community', 'community'); }); }
        var local = definition.climate || {}, base = geography && geography.climate || {};
        var zone = local.provinces && local.provinces[p.id] || local.zone || base.provinces && base.provinces[p.id] || base.zone || FBDATA.defaultClimateZone;
        if (!FB.climateZone(zone)) fault('province ' + p.id, 'no climate zone resolves.');
      });
      (definition.realms || []).map(function (r) { return { realm:r }; }).concat((definition.scripted || []).map(function (row) {
        return { realm:row && row.newRealm, year:row && row.year };
      })).forEach(function (entry) {
        var r = entry.realm;
        if (!r) return;
        identity(r, 'realm ' + r.id, 'ruler', entry.year); identity(r.ruler, 'realm ' + r.id + ' ruler', 'ruler', entry.year);
        if (r.governingIdentity) identity({ culture:r.governingIdentity.eliteCultureId,
          religion:r.governingIdentity.eliteFaithId }, 'realm ' + r.id + ' governing identity', 'ruler', entry.year);
        var members = r.royalCourt && r.royalCourt.members;
        (Array.isArray(members) ? members : []).forEach(function (m) { identity(m, 'realm ' + r.id + ' court', 'character', entry.year); });
      });
      Object.keys(definition.opening && definition.opening.actors || {}).forEach(function (id) { identity(definition.opening.actors[id], 'opening actor ' + id); });
      Object.keys(definition.localInstitutions || {}).forEach(function (id) { identity(definition.localInstitutions[id], 'institution ' + id, 'institution'); });
      Object.keys(definition.religiousHeads || {}).forEach(function (id) {
        var faithId = FB.faithExists(id, null) ? id : FB.religiousOfficeReligion(null, id);
        if (faithId) identity({ religion:faithId }, 'religious head ' + id, 'institution');
      });
      var worldStories = Array.isArray(definition.stories) ? definition.stories : [];
      if (definition.storyRegions !== undefined) {
        if (!plainRecord(definition.storyRegions)) fault('storyRegions', 'must be a table.');
        else Object.keys(definition.storyRegions).forEach(function (id) {
          var region = definition.storyRegions[id];
          if (!plainRecord(region) || (region.provinceIds === undefined) === (region.duchies === undefined)) {
            fault('story region ' + id, 'declare one provinceIds or duchies list.'); return;
          }
          var table = region.provinceIds ? provinces : definition.duchies || {};
          list(region.provinceIds || region.duchies, 'story region ' + id, function (ref) {
            if (!ownKey(table, ref)) fault('story region ' + id, 'unknown selector ' + ref + '.');
          });
        });
      }
      if (Array.isArray(worldStories)) list(worldStories, 'stories', function (id) { story(id, 'world', worldStories, 'stories'); });
    }
    function startLocations(scenarioId) {
      if (definition.startLocations !== undefined) {
        if (!plainRecord(definition.startLocations)) fault('startLocations', 'must be a scenario-to-county map.');
        else Object.keys(definition.startLocations).forEach(function (id) {
          if (scenarioId !== undefined && id !== scenarioId) return;
          if (!starts[id]) fault('startLocations', 'unknown start ' + id + '.');
          list(definition.startLocations[id], 'startLocations.' + id, function (pid) {
            if (!provinces[pid] || provinces[pid].wasteland) fault('startLocations.' + id, 'unknown inhabited province ' + pid + '.');
          });
        });
      }
    }
    function startKnowledge(scenarioId) {
      var knowledge = geography && geography.knowledge;
      if (knowledge && knowledge.starts !== undefined) {
        if (!plainRecord(knowledge.starts)) fault('knowledge.starts', 'must be an object keyed by start id.');
        else Object.keys(knowledge.starts).forEach(function (id) {
          if (scenarioId !== undefined && id !== scenarioId) return;
          if (!starts[id]) fault('knowledge.starts', 'unknown start ' + id + '.');
          var hook = knowledge.starts[id];
          if (!plainRecord(hook)) { fault('knowledge start ' + id, 'must be an object.'); return; }
          ['provinces','basins'].forEach(function (key) {
            if (hook[key] === undefined) return;
            list(hook[key], 'knowledge start ' + id + '.' + key, function (ref) {
              if (!ownKey(key === 'provinces' ? provinces : knowledge.basins, ref)) fault('knowledge start ' + id, 'unknown ' + key + ' ' + ref + '.');
            });
          });
        });
      }
    }
    function cultureRequirements(includeDefault) {
      if (includeDefault && era) cultures[era.defaultCulture] = true;
      Object.keys(cultures).forEach(function (id) {
        var culture = FB.cultureOf(id, null), look = culture.appearanceEras && culture.appearanceEras[platform.era] || culture.appearance;
        // Portraits borrow the era default culture's face profile when a lineage has none.
        if (!plainRecord(look) && era && era.defaultCulture !== id) {
          var fallback = FB.cultureOf(era.defaultCulture, null);
          look = fallback && (fallback.appearanceEras && fallback.appearanceEras[platform.era] || fallback.appearance);
        }
        if (!plainRecord(look)) fault('culture ' + id, 'no appearance profile resolves.');
        (culture.dyn === 'plain' ? ['male','female','family'] : ['male','female']).forEach(function (key) {
          var variant = culture.nameEras && culture.nameEras[platform.era] && culture.nameEras[platform.era][key];
          var pool = variant && variant.length ? variant : culture[key];
          if (!Array.isArray(pool) || !pool.length || pool.some(function (name) { return typeof name !== 'string' || !name; })) fault('culture ' + id, 'no ' + key + ' name pool resolves.');
        });
        var style = culture.architecture || era && era.architecture || 'manuscript';
        if (!style || !ownKey(FBDATA.architectureStyles, style)) fault('culture ' + id, 'no architecture style resolves.');
      });
    }
    function faithRequirements() {
      Object.keys(faiths).forEach(function (id) {
        var faith = FB.religionOf(id, null);
        requirements(faith.requirements, 'faith ' + id, id);
        if (faith.head) requirements(faith.head.requirements, 'faith ' + id + ' head', id);
        if (!ownKey(FBDATA.legalTraditions, faith.legalTradition || FBDATA.faithDefaults.legalTradition)) fault('faith ' + id, 'no legal tradition resolves.');
      });
    }
    return {definition:definition, platform:platform, stories:stories, errors:errors,
      era:era, geography:geography, provinces:provinces, realms:realms, starts:starts, sites:sites,
      cultures:cultures, faiths:faiths, forms:forms, systemChecks:systemChecks,
      worldStories:Array.isArray(definition.stories) ? definition.stories : [],
      fault:fault, list:list, identity:identity, requirements:requirements, story:story,
      availableSystem:availableSystem, worldRequirements:worldRequirements,
      startLocations:startLocations, startKnowledge:startKnowledge, cultureRequirements:cultureRequirements, faithRequirements:faithRequirements};
  }

  function startRequirements(start, context, siblings) {
    start = FB.startIdentity(start, context.definition);
    var definition = context.definition, platform = context.platform, stories = context.stories;
    var provinces = context.provinces, realms = context.realms, forms = context.forms;
    var errors = context.errors, fault = context.fault, list = context.list;
    var identity = context.identity, story = context.story, requirements = context.requirements;
    var worldStories = context.worldStories, result = {matches:false, applicable:false, selectorFaults:[]};
    var id = start.id, owner = 'start ' + id;
    var selection = FB.startSelectorReport(start, definition, platform.era);
    errors.push.apply(errors, selection.faults);
    result.matches = selection.matches; result.selectorFaults = selection.faults;
    if (!selection.matches) {
      if (Array.isArray(definition.starts) && definition.starts.indexOf(id) >= 0) fault(owner, 'cannot apply to this bookmark.');
      return result;
    }
    // World revisions share one start registry. A start fixed to a birthplace
    // or ruler that only a sibling revision supplies belongs to that world,
    // matching the picker; an explicit starts list still faults it here.
    var missingProvince = !!start.fixedProvinceId &&
      !(provinces[start.fixedProvinceId] && !provinces[start.fixedProvinceId].wasteland);
    var missingRealm = !!start.rulerRealmId && !realms[start.rulerRealmId];
    if (siblings && !(Array.isArray(definition.starts) && definition.starts.indexOf(id) >= 0) &&
        (missingProvince || missingRealm) &&
        (!missingProvince || siblings.provinces[start.fixedProvinceId]) &&
        (!missingRealm || siblings.realms[start.rulerRealmId])) return result;
    result.applicable = true;
    identity({ culture:start.startCulture, religion:start.startReligion }, owner, 'start');
    if (start.governmentForm && forms.indexOf(start.governmentForm) < 0) fault(owner, 'government form ' + start.governmentForm + ' is absent.');
    if (start.fixedProvinceId && (!provinces[start.fixedProvinceId] || provinces[start.fixedProvinceId].wasteland)) fault(owner, 'unknown inhabited province ' + start.fixedProvinceId + '.');
    var startingProvince = start.fixedProvinceId && provinces[start.fixedProvinceId];
    var locations = definition.startLocations && definition.startLocations[id];
    if (startingProvince && !(Array.isArray(locations) && !locations.length) &&
        !FB.startProvinceAllowed(start, definition, startingProvince.id, stories))
      fault(owner, 'fixed birthplace is unavailable under this bookmark\u2019s start rules.');
    if (startingProvince && !start.rulerRealmId && !start.existingPerson && !start.originalPrincipal && !start.mobilePrincipal && !(Array.isArray(startingProvince.communities) ? startingProvince.communities : [startingProvince]).some(function (community) {
          return community && community.culture === start.startCulture && community.religion === start.startReligion;
        })) fault(owner, 'fixed culture and faith are absent from province ' + start.fixedProvinceId + '.');
    if (start.existingPerson !== undefined && !FB.existingPersonStartProfile(start, definition, stories))
      fault(owner, 'existing household person, home, identity and storyline must match this revision.');
    if (start.originalPrincipal !== undefined && !FB.originalPrincipalStartProfile(start, definition, stories))
      fault(owner, 'original guarded principal, home, identity and storyline must match this revision.');
    if (start.mobilePrincipal !== undefined && !FB.mobilePrincipalStartProfile(start, definition, stories))
      fault(owner, 'mobile member principal, home, identity and storyline must match this revision.');
    if (start.rulerRealmId) {
      var startingRealm = realms[start.rulerRealmId], ruler = FB.startRulerProfile(definition, startingRealm, start.governmentForm);
      if (!startingRealm) fault(owner, 'unknown ruler realm ' + start.rulerRealmId + '.');
      else if (!ruler || ruler.name !== start.characterName || ruler.sex !== start.sex ||
          ruler.culture !== start.startCulture || FB.startRulerFaith(definition, startingRealm) !== start.startReligion ||
          platform.governments[start.rulerRealmId] !== start.governmentForm ||
          !FB.startCommandActorId(definition, startingRealm, start.governmentForm) &&
          FB.realmRank.tier({ rank:startingRealm.rank, formId:start.governmentForm, era:platform.era }, {}) !== start.tier)
        fault(owner, 'existing ruler identity, government and rank must match realm ' + start.rulerRealmId + '.');
    }
    if (!ownKey(FBDATA.careers, start.profession)) fault(owner, 'unknown career ' + start.profession + '.');
    var selectedTracks = FB.startTrackSet(start, definition);
    if (selectedTracks.tracks !== undefined) list(selectedTracks.tracks, owner + '.tracks', function (track) {
      story(track, 'track', worldStories.concat(selectedTracks.tracks), owner);
    });
    if (start.fixedProvinceId && !start.rulerRealmId &&
        !FB.startStoryTracks(start, start.fixedProvinceId, stories, definition).length)
      fault(owner, 'a fixed-place household needs a player track at its fixed birthplace.');
    if (plainRecord(selectedTracks.trackLocations)) Object.keys(selectedTracks.trackLocations).forEach(function (track) {
      var places = selectedTracks.trackLocations[track];
      (Array.isArray(places) ? places : []).forEach(function (pid) {
        // An explicit empty birthplace list disables the entire start,
        // including its tracks, but cannot hide an invalid county reference.
        if (!provinces[pid] || provinces[pid].wasteland ||
            (!(Array.isArray(locations) && !locations.length) && !FB.startProvinceAllowed(start, definition, pid, stories)))
          fault(owner, 'track ' + track + ' location ' + pid + ' is not an available beginning.');
      });
    });
    requirements(start.requirements, owner, start.startReligion, start.governmentForm, worldStories.concat(selectedTracks.tracks || []));
    return result;
  }

  /* A report owns only this start's requirements and policy entries. The
     exhaustive gate below still aggregates all starts, in its prior order.
     Callers must separately validate the world and imported record schema. */
  function startRequirementReport(start, definition, platform, storyContext, runtimeOnly, shared) {
    start = FB.startIdentity(start, definition);
    var report = {bookmarkId:definition && definition.id || null, revision:null,
      startId:start && start.id || null, matches:false, applicable:false, valid:false,
      selectorFaults:[], policyFaults:[], policyShapeFaults:[], faults:[]};
    if (!plainRecord(definition)) {
      report.faults.push('Bookmark definition is missing.'); return report;
    }
    if (!plainRecord(start) || typeof start.id !== 'string' || !start.id) {
      report.selectorFaults = FB.startSelectorReport(start, definition).faults;
      report.faults = report.selectorFaults.slice(); return report;
    }
    var siblings = null, source = definition.revisions ? definition : bookmarkDefinition(definition.id);
    try {
      if (shared && shared.prepared) {
        siblings = shared.siblings; definition = shared.definition;
      } else {
        if (source && source.revisions) siblings = bookmarkRevisionSiblings(source, runtimeOnly);
        definition = preparedDefinition(resolveBookmarkRevision(definition));
        if (shared) {
          shared.prepared = true; shared.siblings = siblings; shared.definition = definition;
        }
      }
    } catch (error) { report.faults.push(error.message); return report; }
    report.revision = definition.revision || 'baseline';
    if (!Array.isArray(definition.provinces) || !Array.isArray(definition.realms)) {
      report.faults.push('Bookmark provinces and realms must be lists.'); return report;
    }
    platform = platform || shared && shared.platform || FB.resolveBookmarkPlatform(definition);
    /* World identities may enable a required system, but their errors and
       culture/faith checks must not become faults of this household. */
    var faiths = shared && shared.faiths;
    if (!faiths) {
      var world = bookmarkRequirementContext(definition, platform, storyContext);
      world.worldRequirements(); faiths = world.faiths;
      if (shared) { shared.platform = platform; shared.faiths = faiths; shared.world = world; }
    }
    var context = bookmarkRequirementContext(definition, platform, storyContext, faiths, shared && shared.world);
    context.starts[start.id] = start;
    if (definition.starts !== undefined && !Array.isArray(definition.starts))
      context.fault('starts', 'must be a list.');
    report.policyShapeFaults = context.errors.slice();
    var prior = context.errors.length;
    context.startLocations(start.id);
    if (definition.startLocations !== undefined && !plainRecord(definition.startLocations))
      report.policyShapeFaults = report.policyShapeFaults.concat(context.errors.slice(prior));
    prior = context.errors.length;
    context.startKnowledge(start.id);
    var knowledge = context.geography && context.geography.knowledge;
    if (knowledge && knowledge.starts !== undefined && !plainRecord(knowledge.starts))
      report.policyShapeFaults = report.policyShapeFaults.concat(context.errors.slice(prior));
    var overrideFaults = FB.startTrackOverrideFaults(definition, [start], context.stories, start.id);
    report.policyShapeFaults = report.policyShapeFaults.concat(
      FB.startTrackOverrideFaults(definition, [start], context.stories, start.id, true));
    context.errors.push.apply(context.errors, overrideFaults);
    report.policyFaults = context.errors.slice();
    if (overrideFaults.length) {
      var selection = FB.startSelectorReport(start, definition, platform.era);
      report.matches = selection.matches; report.selectorFaults = selection.faults;
      context.errors.push.apply(context.errors, selection.faults);
    } else {
      var result = startRequirements(start, context, siblings);
      report.matches = result.matches; report.applicable = result.applicable;
      report.selectorFaults = result.selectorFaults;
      context.cultureRequirements(false);
      context.faithRequirements();
    }
    report.faults = context.errors;
    report.valid = report.faults.length === 0;
    return report;
  }
  FB.startRequirementReport = startRequirementReport;
  /* One synchronous read-only review shares the world projection, never the
     per-start errors or requirements. No cache survives this catalogue view. */
  FB.startRequirementReports = function (starts, definition, platform, storyContext) {
    var shared = {};
    return starts.map(function (start) {
      return startRequirementReport(start, definition, platform, storyContext, false, shared);
    });
  };

  /* One fresh-start gate for picker, codes, Quick Start and construction.
     Exceptions are contained at this pure authoring boundary, before any
     campaign exists; original messages remain in scoped diagnostics. */
  FB.startRuntimeReport = function (start, definition) {
    var selection = FB.startSelectorReport(start, definition);
    FB.recordBookmarkRuntimeFaults('start_selectors', null, start, selection.faults);
    var report = {matches:selection.matches, applicable:false, valid:selection.valid,
      available:false, faults:selection.faults.slice()};
    if (!selection.valid || !selection.matches) return report;
    try {
      report = FB.startRequirementReport(start, definition, null, null, true);
      report.available = false;
      if (report.valid && report.applicable) {
        var schemaFaults = FB.mods.startDefinitionFaults(start, definition);
        report.faults = report.faults.concat(schemaFaults);
        report.valid = report.faults.length === 0;
        if (report.valid) report.available = definition.provinces.some(function (p) {
          return FB.startProvinceAllowed(start, definition, p.id);
        });
      }
    } catch (error) {
      report = {matches:true, applicable:false, valid:false, available:false, faults:[error.message]};
    }
    var shapes = report.policyShapeFaults || [];
    FB.recordBookmarkRuntimeFaults('start_policy', definition, null, shapes);
    FB.recordBookmarkRuntimeFaults('start_requirements', definition, start, report.faults.filter(function (fault) {
      return shapes.indexOf(fault) < 0;
    }));
    return report;
  };

  FB.bookmarkRequirementFaults = function (definition, platform, storyContext, worldOnly) {
    var context = bookmarkRequirementContext(definition, platform, storyContext);
    var errors = context.errors, fault = context.fault, list = context.list, starts = context.starts;
    var provinces = context.provinces, geography = context.geography, era = context.era;
    var stories = context.stories, availableSystem = context.availableSystem, requirements = context.requirements;
    context.worldRequirements();
    if (!worldOnly) {
      if (definition.starts !== undefined) list(definition.starts, 'starts', function (id) {
        if (!starts[id]) fault('starts', 'unregistered start ' + id + '.');
      });
      context.startLocations();
      var trackOverrideErrors = FB.startTrackOverrideFaults(definition, FBDATA.startScenarios || [], stories);
      if (trackOverrideErrors.length) return errors.concat(trackOverrideErrors);
      Object.keys(starts).forEach(function (id) { startRequirements(starts[id], context, revisionSiblings); });
    }
    context.cultureRequirements(true);
    var currency = geography && geography.currency || era && era.currency || FBDATA.currency;
    if (era && !currency) fault('era ' + platform.era, 'no currency resolves.');
    context.faithRequirements();
    FB.systems.ids().forEach(function (id) {
      if (availableSystem(id) && FBDATA.systems[id]) requirements(FBDATA.systems[id].requirements, 'system ' + id);
    });
    requirements(definition.requirements, 'bookmark');
    if (!worldOnly) context.startKnowledge();
    Object.keys(FBDATA.careers || {}).forEach(function (id) {
      var career = FBDATA.careers[id];
      if (!career || !ownKey(FB.CAREER_ROLES, career.role)) fault('career ' + id, 'needs a registered role.');
    });
    return errors;
  };
  /* Identities and attached world stories of one resolved world, read from
     the given registry alone. A composition uses it to show that its world
     needs no story which only an optional start would supply. */
  FB.bookmarkWorldRequirementFaults = function (definition, storyContext) {
    definition = preparedDefinition(resolveBookmarkRevision(definition));
    var context = bookmarkRequirementContext(definition, FB.resolveBookmarkPlatform(definition), storyContext);
    context.worldRequirements();
    return context.errors;
  };

  // Retained revisions share the same immutable candidate catalogues. Reuse
  // catalogue-only faults within this synchronous review, never across calls,
  // source publications or imports. World and binding checks remain per-world.
  var validationCatalogues = null;
  function withValidationCatalogues(work) {
    var previous = validationCatalogues;
    if (!previous || previous.data !== FBDATA)
      validationCatalogues = {data:FBDATA,faults:Object.create(null),siteFaults:new WeakMap()};
    try { return work(); }
    finally { validationCatalogues = previous; }
  }
  function sharedValidation(key, work) {
    var batch = validationCatalogues && validationCatalogues.data === FBDATA ? validationCatalogues : null;
    if (batch && ownKey(batch.faults,key)) return batch.faults[key];
    var faults = FB.loadTiming ? FB.loadTiming.measure('Validate shared catalogues',work) : work();
    if (batch) batch.faults[key] = faults;
    return faults;
  }

  // Physical coordinates belong to the shared candidate table. County
  // presentations and their world-specific diagnostics are still checked below.
  function physicalSiteFaults(siteTable) {
    var batch = validationCatalogues && validationCatalogues.data === FBDATA ? validationCatalogues : null;
    var faults = batch && batch.siteFaults.get(siteTable);
    if (faults) return faults;
    faults = [];
    var siteSlug = /^[a-z0-9]+(_[a-z0-9]+)*$/;
    for (var siteId in siteTable) {
      if (!Object.prototype.hasOwnProperty.call(siteTable, siteId)) continue;
      if (!siteSlug.test(siteId)) faults.push('invalid settlement site id ' + siteId + '.');
      var siteRec = siteTable[siteId] || {};
      if (!isFinite(siteRec.x) || siteRec.x < -180 || siteRec.x > 180 ||
          !isFinite(siteRec.y) || siteRec.y < -90 || siteRec.y > 90) {
        faults.push('settlement site ' + siteId + ' has invalid coordinates.');
      }
    }
    if (batch) batch.siteFaults.set(siteTable,faults);
    return faults;
  }

  FB.validateBookmark = function validateBookmarkDefinition(definition, resolvedRevision, storyContext, worldOnly) {
    var stories = storyContext || FB.stories;
    var errors = [];
    var label = definition && definition.id ? definition.id : '?';
    function fault(text) { errors.push('Bookmark ' + label + ': ' + text); }
    if (!definition || typeof definition !== 'object') return ['Bookmark definition is missing.'];
    if (window.FB_DATA_FAULTS && window.FB_DATA_FAULTS.length) {
      /* js/data_check.js: a data file that never ran explains the rest */
      errors.push('Game data failed to load: ' + window.FB_DATA_FAULTS.join(', ') +
        '. Reload the page or clear this site\'s data.');
    }
    // Activation validates one resolved world. Give it the same sibling start
    // scope as catalogue validation, without replacing its own declarations.
    // A candidate catalogue below always supplies its own sibling scope.
    var registered = bookmarkDefinition(definition.id);
    if (!worldOnly && !resolvedRevision && definition.revisions === undefined && registered && registered.revisions && !revisionSiblings) {
      var priorSiblings = revisionSiblings;
      try {
        revisionSiblings = bookmarkRevisionSiblings(registered);
        return validateBookmarkDefinition(definition, true, stories, worldOnly);
      } catch (siblingError) { fault(siblingError.message); }
      finally { revisionSiblings = priorSiblings; }
      return errors;
    }
    if (definition.revisions !== undefined && !resolvedRevision) {
      try {
        resolveBookmarkRevision(definition);
        var outer = revisionSiblings;
        revisionSiblings = bookmarkRevisionSiblings(definition);
        try {
          withValidationCatalogues(function () {
            Object.keys(definition.revisions).forEach(function (revision) {
              // Retained worlds need the installed opening/court validators as
              // well as this core gate. A complete review can then stand alone.
              errors = errors.concat(FB.validateBookmark(resolveBookmarkRevision(definition, revision), true, stories, worldOnly));
            });
          });
        } finally { revisionSiblings = outer; }
      } catch (revisionError) { fault(revisionError.message); }
      return errors;
    }
    if (definition.hidden !== undefined && typeof definition.hidden !== 'boolean') fault('hidden must be true or false.');
    var geographyId = FB.bookmarkGeography(definition);
    var geographyErrors = sharedValidation('geography:' + geographyId,function () { return FB.validateGeography(geographyId); });
    for (var gx = 0; gx < geographyErrors.length; gx++) errors.push(geographyErrors[gx]);
    if (geographyErrors.length) return errors;
    if (definition.settlementLayout !== undefined && definition.settlementLayout !== null &&
        !ownKey(FBDATA.settlementLayouts || {}, definition.settlementLayout)) {
      fault('unknown settlement layout ' + definition.settlementLayout + '.');
    }
    try { definition = preparedDefinition(definition); }
    catch (error) { return [error.message]; }
    openingInfrastructurePlan(definition).errors.forEach(fault);
    if (FB.siteResources) FB.siteResources.compilePrepared(definition).errors.forEach(fault);
    if (FB.buildingOperations) FB.buildingOperations.compilePrepared(definition).errors.forEach(fault);
    if (FB.production) FB.production.compilePrepared(definition).errors.forEach(fault);
    if (FB.buildingSeasons) FB.buildingSeasons.compilePrepared(definition).errors.forEach(fault);
    if (FB.localInstitutionDefinitionFaults) {
      var localErrors = FB.localInstitutionDefinitionFaults(definition);
      for (var le = 0; le < localErrors.length; le++) fault(localErrors[le]);
    }
    if (FB.validateTechnologyData) {
      var technologyErrors = sharedValidation('technology',function () { return FB.validateTechnologyData(true); });
      for (var te = 0; te < technologyErrors.length; te++) errors.push(technologyErrors[te]);
    }
    if (FB.validateAuthorityData) {
      var authorityErrors = sharedValidation('authority',function () { return FB.validateAuthorityData(); });
      for (var ae = 0; ae < authorityErrors.length; ae++) errors.push(authorityErrors[ae]);
    }
    if (FB.validateCultureData) {
      var cultureErrors = sharedValidation('cultures',function () { return FB.validateCultureData(); });
      for (var ce = 0; ce < cultureErrors.length; ce++) errors.push(cultureErrors[ce]);
    }
    if (FB.validateReligionData) {
      var religionErrors = sharedValidation('religions',function () { return FB.validateReligionData(null); });
      for (var re = 0; re < religionErrors.length; re++) errors.push(religionErrors[re]);
    }
    if (FB.validateReligionInstitutionsData) {
      var institutionFaithErrors = sharedValidation('religiousInstitutions',function () { return FB.validateReligionInstitutionsData(); });
      for (var rf = 0; rf < institutionFaithErrors.length; rf++) errors.push(institutionFaithErrors[rf]);
    }
    if (FB.validateWardrobeData) {
      var wardrobeErrors = sharedValidation('wardrobes',function () { return FB.validateWardrobeData(); });
      for (var we = 0; we < wardrobeErrors.length; we++) errors.push(wardrobeErrors[we]);
    }
    var governmentErrors = sharedValidation('governments',function () {
      return FB.governments.validate().concat(FB.validateEraData(),
        FB.lexicon.validate(), FB.validateItemPresentation ? FB.validateItemPresentation() : [],
        FB.validateLegalTraditions(), FB.systems.validateCatalogs());
    }).concat(FB.systems.validateLayer(definition.systems, FB.T('Bookmark {id}', { id:definition.id })));
    for (var ge = 0; ge < governmentErrors.length; ge++) errors.push(governmentErrors[ge]);
    if (!definition.id || !/^[a-z0-9_]+$/i.test(definition.id)) fault('invalid id.');
    var date = definition.date || {};
    if (!Number.isInteger(date.year) || !Number.isInteger(date.season) || !Number.isInteger(date.day) ||
        date.season < 0 || date.season > 3 || date.day < 1 || date.day > 90) fault('invalid start date.');
    ['provinces','realms','straits','scripted'].forEach(function (key) {
      if (!Array.isArray(definition[key])) fault(key + ' must be a list.');
    });
    if (errors.length && (!Array.isArray(definition.provinces) || !Array.isArray(definition.realms) ||
        !Array.isArray(definition.scripted))) return errors;
    var platform = FB.resolveBookmarkPlatform(definition);
    for (var pf = 0; pf < platform.faults.length; pf++) fault(platform.faults[pf]);
    if (FB.homeAuthority) FB.homeAuthority.definitionFaults(definition).forEach(fault);
    if (FB.expeditionPrograms) FB.expeditionPrograms.passagePolicyFaults(definition).forEach(fault);
    if (FB.treasuryDefinitionFaults) FB.treasuryDefinitionFaults(definition).forEach(fault);
    FB.bookmarkRequirementFaults(definition, platform, stories, worldOnly).forEach(fault);
    sharedValidation('climate',function () { return FB.validateClimateData(); }).forEach(fault);
    sharedValidation('buildings',function () { return FB.validateBuildingData(FBDATA.buildings, true); }).forEach(fault);
    sharedValidation('buildingProfiles',function () { return FB.buildingProfiles.catalogFaults(FBDATA); }).forEach(fault);
    sharedValidation('fortProfiles',function () { return FB.fortProfiles.catalogFaults(FBDATA); }).forEach(fault);
    sharedValidation('buildingInstitutions',function () { return FB.buildingInstitutionCatalogFaults(FBDATA); }).forEach(fault);
    FB.buildingInstitutionDefinitionFaults(definition, FBDATA).forEach(fault);
    sharedValidation('unitClasses',function () { return FB.validateUnitClassRoles(FBDATA.unitClasses, true); }).forEach(fault);
    /* coverage, the era's technology window and realm traditions; a realm
       fault the catalogue-wide check already reported is not repeated */
    var technologyFaults = FB.bookmarkTechnologyFaults
      ? FB.bookmarkTechnologyFaults(definition, platform.era) : [];
    for (var tf = 0; tf < technologyFaults.length; tf++) {
      if (errors.indexOf(technologyFaults[tf]) < 0) errors.push(technologyFaults[tf]);
    }
    var balanceProblems = FB.balanceLayers.problems(definition.balance);
    for (var bp = 0; bp < balanceProblems.length; bp++) {
      fault(FB.balanceLayers.describe(balanceProblems[bp]));
    }
    if (definition.greatHolyWars !== undefined &&
        typeof definition.greatHolyWars !== 'boolean') {
      fault('greatHolyWars must be a boolean.');
    }
    /* World stories the bookmark attaches at creation (js/stories.js). */
    if (definition.stories !== undefined) {
      if (!Array.isArray(definition.stories)) fault('stories must be a list.');
      else for (var si = 0; si < definition.stories.length; si++) {
        var storyDef = stories && stories.get(definition.stories[si]);
        if (!storyDef || storyDef.kind !== 'world') {
          fault('story ' + definition.stories[si] + ' is not a registered world story.');
        }
      }
    }
    for (var wf = 0; wf < WORLD_FIELDS.length; wf++) {
      var worldField = WORLD_FIELDS[wf];
      if (worldField === 'crossingClasses') continue;
      if (definition[worldField] === undefined || definition[worldField] === null) {
        fault('missing ' + worldField + '.');
      }
    }

    var provinces = Array.isArray(definition.provinces) ? definition.provinces : [];
    var realmsList = Array.isArray(definition.realms) ? definition.realms : [];
    var duchies = definition.duchies || {}, kingdoms = definition.kingdoms || {};
    var empires = definition.empires || {}, provinceIds = {}, realms = {};
    for (var pi = 0; pi < provinces.length; pi++) {
      var province = provinces[pi];
      if (!province || !province.id) { fault('province at index ' + pi + ' has no id.'); continue; }
      if (provinceIds[province.id]) fault('duplicate province id ' + province.id + '.');
      provinceIds[province.id] = province;
      if (!isFinite(province.x) || !isFinite(province.y)) {
        fault('province ' + province.id + ' has no seed point and its geography has none.');
      }
      nameListFaults(province.names, 'province ' + province.id, fault);
      if (province.maxRadiusKm !== undefined && (typeof province.maxRadiusKm !== 'number' ||
          !isFinite(province.maxRadiusKm) || province.maxRadiusKm < 10 || province.maxRadiusKm > 500))
        fault('province ' + province.id + ' maxRadiusKm must be between 10 and 500.');
      if (province.population0 !== undefined) {
        if (typeof province.population0 !== 'number' || !isFinite(province.population0) ||
            province.population0 <= 0 || Math.floor(province.population0) !== province.population0) {
          fault('province ' + province.id + ': population0 must be a positive integer.');
        }
      }
      if (province.populationCapacity0 !== undefined) {
        if (typeof province.populationCapacity0 !== 'number' || !isFinite(province.populationCapacity0) ||
            province.populationCapacity0 <= 0 || Math.floor(province.populationCapacity0) !== province.populationCapacity0) {
          fault('province ' + province.id + ': populationCapacity0 must be a positive integer.');
        }
      }
    }
    for (var ri = 0; ri < realmsList.length; ri++) {
      var realm = realmsList[ri];
      if (!realm || !realm.id) { fault('realm at index ' + ri + ' has no id.'); continue; }
      if (realms[realm.id]) fault('duplicate realm id ' + realm.id + '.');
      realms[realm.id] = realm;
    }

    if (definition.climate !== undefined && FB.climateAssignmentFaults) {
      FB.climateAssignmentFaults(definition.climate, provinceIds).forEach(fault);
    }

    for (var rid in realms) {
      if (!Object.prototype.hasOwnProperty.call(realms, rid)) continue;
      var realmDef = realms[rid];
      if (FB.mobile && platform.governments[rid] && !FB.governments.problems(platform.governments[rid]).length) {
        if (FB.expeditionPreparation) FB.expeditionPreparation.definitionFaults(realmDef,definition,stories).forEach(function (error) { errors.push(error); });
        FB.mobile.definitionFaults(realmDef, platform.governments[rid], provinces, realms, null, definition)
          .forEach(function (detail) { fault('realm ' + rid + ': ' + detail); });
      }
      if (FB.governments.support && platform.governments[rid] && !FB.governments.problems(platform.governments[rid]).length)
        FB.governments.support.definitionFaults(realmDef, platform.governments[rid], date.year, provinces)
          .forEach(function (detail) { fault('realm ' + rid + ': ' + detail); });
      if (realmDef.liege && !realms[realmDef.liege]) {
        fault('realm ' + rid + ' has missing liege ' + realmDef.liege + '.');
      }
      if (topDefinitionRealm(realms, rid) === null) fault('realm ' + rid + ' has a liege cycle.');
      var capital = provinceIds[realmDef.capital];
      if (!capital || capital.wasteland) fault('realm ' + rid + ' has invalid capital ' + realmDef.capital + '.');
      var form = FBDATA.governmentForms[platform.governments[rid]], electoral = form && form.selectionProfile;
      if (electoral && electoral.procedure && !FB.governments.problems(platform.governments[rid]).length) electoral.members.forEach(function (member) {
        if (['capital_elite','capital_clergy'].indexOf(member.principal) < 0) return;
        var institutions = definition.localInstitutions || {};
        if (!Object.keys(institutions).some(function (id) {
          var d = institutions[id];
          return d.provinceId === realmDef.capital && d.kind === (member.principal === 'capital_elite' ? 'council' : 'congregation');
        })) fault('realm ' + rid + ' has no declared electoral capital institution.');
      });
      if (capital && !capital.wasteland && capital.realm !== rid &&
          !realmDef.nonTerritorial) {
        fault('realm ' + rid + ' does not own its capital.');
      }
      if (realmDef.ruler) {
        if (!validRulerProfile(realmDef.ruler)) {
          fault('realm ' + rid + ' has an invalid ruler profile.');
        }
      }
      if (realmDef.royalCourt !== undefined) {
        const formIds = FB.governments.strategyIds(platform.governments[rid]);
        FB.royalCourtFaults(realmDef.royalCourt, realmDef.ruler, date.year, provinceIds,
          formIds && formIds.succession)
          .forEach(function (detail) { fault('realm ' + rid + ': ' + detail); });
      }
      if (realmDef.governingIdentity !== undefined &&
          !FB.authorityIdentityValid(null, realmDef.governingIdentity))
        fault('realm ' + rid + ' has invalid governing identity.');
      if (realmDef.administrationProfileId !== undefined &&
          (!ownKey(FBDATA.administrationProfiles,realmDef.administrationProfileId) ||
           !FBDATA.governmentForms[platform.governments[rid]].administrationProfileId))
        fault('realm ' + rid + ' has invalid public administration profile.');
      if (FB.civicGovernment) FB.civicGovernment.definitionFaults(realmDef,
        platform.governments[rid],date.year,definition.provinces)
        .forEach(function (detail) { fault('realm ' + rid + ': ' + detail); });
      if (FB.ecclesiasticalGovernment) FB.ecclesiasticalGovernment.definitionFaults(realmDef,platform.governments[rid],definition)
        .forEach(function (detail) { fault('realm ' + rid + ': ' + detail); });
      if (realmDef.religion !== undefined &&
          (!FB.faithExists(realmDef.religion, null) ||
           !FB.faithAssignable(realmDef.religion, null))) {
        fault('realm ' + rid + ' has invalid or unassignable faith ' +
          realmDef.religion + '.');
      }
    }

    if (definition.religiousHeads !== undefined) {
      var religiousHeads = definition.religiousHeads;
      if (!religiousHeads || typeof religiousHeads !== 'object' ||
          Array.isArray(religiousHeads)) {
        fault('religiousHeads must be an object mapping faith ids to realm ids.');
      } else {
        for (var religionId in religiousHeads) {
          if (!Object.prototype.hasOwnProperty.call(religiousHeads, religionId)) continue;
          var mappedFaithId = FB.faithExists(religionId, null) ? religionId :
            (FB.religiousOfficeReligion &&
              FB.religiousOfficeReligion(null, religionId));
          var religion = mappedFaithId ? FB.religionOf(mappedFaithId, null) : null;
          var headRealmId = religiousHeads[religionId];
          if (!religion || !religion.head) {
            fault('religiousHeads has invalid faith or office ' + religionId + '.');
          } else if (headRealmId === null) {
            // Authored vacancies remain vacant until their canonical owner acts.
          } else if (religion.head.succession === 'political_incumbent' && headRealmId !== religion.head.realm) {
            fault('religiousHeads.' + religionId + ' must name the political source realm or null.');
          } else if (typeof headRealmId !== 'string' || !headRealmId ||
              !realms[headRealmId]) {
            fault('religiousHeads.' + religionId + ' has invalid realm ' +
              headRealmId + '.');
          }
        }
      }
    }

    /* Validate against this detached, layout-prepared world, including forms
       and faiths supplied together by an ordinary JSON import. */
    var politicalOffices = {};
    FB.religionIds(null, false).forEach(function (faithId) {
      var faith = FB.religionOf(faithId, null), head = faith && faith.head;
      if (!head || head.succession !== 'political_incumbent' || politicalOffices[head.officeId]) return;
      politicalOffices[head.officeId] = true;
      var source = realms[head.realm], mapping = definition.religiousHeads || {};
      var mapped = Object.keys(mapping).filter(function (id) {
        return id === head.officeId || FB.faithOfficeId(id, null) === head.officeId;
      });
      if (!FB.politicalReligiousOfficeApplies(definition, head.officeId, null)) return;
      function officeFault(detail) { fault('political head ' + head.officeId + ': ' + detail); }
      if (mapped.some(function (id) { return mapping[id] !== mapping[mapped[0]]; }))
        officeFault('shared opening mappings must agree.');
      if (!source) { officeFault('unknown source realm ' + head.realm + '.'); return; }
      var ids = FB.governments.strategyIds(platform.governments[head.realm]);
      if (!ids || ids.succession !== 'crown_election') officeFault('source requires crown_election recognition.');
      var seat = head.seat, seatId = typeof seat === 'string' ? seat : seat && seat.province;
      if (!seatId && seat && seat.site) {
        var seatCounty = definition.provinces.filter(function (p) {
          return (p.settlements || []).some(function (entry) { return entry.site === seat.site; });
        })[0];
        seatId = seatCounty && seatCounty.id;
      }
      var seatDef = provinceIds[seatId];
      if (!seatDef || seatDef.wasteland) officeFault('seat must resolve to an inhabited county in this world.');
      if (mapped.some(function (id) { return mapping[id] === null; })) return;
      var ruler = source.ruler || {}, born = ruler.born;
      if (!Number.isInteger(born) || date.year - born < (head.minAge || 0) ||
          head.holderRole ||
          head.holderSex && ruler.sex !== head.holderSex ||
          FB.faithOfficeId(source.religion, null) !== head.officeId) {
        officeFault('opening ruler must have an eligible declared birth, sex, role and faith.');
      }
    });
    (definition.stories || []).forEach(function (id) {
      var story = stories && stories.get(id), d = story && story.declaration;
      var heads = d && d.opening && d.opening.heads;
      (Array.isArray(heads) ? heads : []).forEach(function (row) {
        if (row && politicalOffices[row.officeId]) fault('story ' + id + ' cannot assign a political religious head.');
      });
      var p = d && d.parameters;
      if (p && (politicalOffices[p.religiousOfficeId] || politicalOffices[p.minorityOfficeId]))
        fault('story ' + id + ' requires an independently managed spiritual office.');
    });

    for (var pvi = 0; pvi < provinces.length; pvi++) {
      var pr = provinces[pvi];
      if (!pr || !pr.id) continue;
      if (ownKey(pr, 'settlementPolicy') &&
          (['ordinary','protected'].indexOf(pr.settlementPolicy) < 0 ||
           pr.settlementPolicy === 'protected' && !pr.wasteland)) {
        fault('province ' + pr.id + ' has invalid settlementPolicy: use ordinary, or protected on initial wasteland.');
      }
      if (pr.customaryRights !== undefined) {
        if (pr.wasteland || !Array.isArray(pr.customaryRights))
          fault('province ' + pr.id + ' has invalid customary rights.');
        else for (var seed of pr.customaryRights) {
          if (!seed || !ownKey(FBDATA.customaryBases, seed.basis) ||
              ['peace','revenue','consent'].indexOf(seed.power) < 0 ||
              seed.realmId !== undefined && !realms[seed.realmId] ||
              seed.basis !== 'possession' &&
                (typeof seed.basisRef !== 'string' || !seed.basisRef) ||
              seed.basis === 'recognition')
            fault('province ' + pr.id + ' has invalid customary right seed.');
        }
      }
      if (pr.communities !== undefined && pr.communities !== null) {
        if (pr.wasteland) {
          fault('wasteland ' + pr.id + ' declares communities.');
        } else if (!Array.isArray(pr.communities) || !pr.communities.length) {
          fault('province ' + pr.id + ' communities must be a non-empty array.');
        } else {
          var seenCommunities = {};
          var communityShareTotal = 0;
          var weightedCommunities = 0;
          var principalShare = null;
          for (var pci = 0; pci < pr.communities.length; pci++) {
            var community = pr.communities[pci] || {};
            var where = 'province ' + pr.id + ' community ' + pci;
            if (!FBDATA.cultures[community.culture]) {
              fault(where + ' has invalid culture ' + community.culture + '.');
            }
            if (!FB.faithExists(community.religion, null) ||
                !FB.faithAssignable(community.religion, null)) {
              fault(where + ' has invalid or unassignable faith ' +
                community.religion + '.');
            }
            if (community.paired !== undefined &&
                typeof community.paired !== 'boolean') {
              fault(where + ' paired must be a boolean.');
            }
            if (community.populationShare0 !== undefined) {
              if (typeof community.populationShare0 !== 'number' ||
                  !isFinite(community.populationShare0) ||
                  Math.floor(community.populationShare0) !== community.populationShare0 ||
                  community.populationShare0 <= 0 ||
                  community.populationShare0 > 10000) {
                fault(where +
                  ' populationShare0 must be an integer from 1 through 10000.');
              } else {
                communityShareTotal += community.populationShare0;
                weightedCommunities++;
                if (pci === 0) principalShare = community.populationShare0;
              }
            }
            var communityKey = community.culture + '|' + community.religion;
            if (seenCommunities[communityKey]) {
              fault('province ' + pr.id + ' repeats community ' +
                community.culture + '/' + community.religion + '.');
            }
            seenCommunities[communityKey] = 1;
          }
          var principalCommunity = pr.communities[0] || {};
          if (principalCommunity.culture !== pr.culture ||
              principalCommunity.religion !== pr.religion) {
            fault('province ' + pr.id +
              ' principal community must match its culture and religion.');
          }
          if (weightedCommunities && weightedCommunities !== pr.communities.length) {
            fault('province ' + pr.id +
              ' must give populationShare0 to every community or none of them.');
          } else if (weightedCommunities && communityShareTotal !== 10000) {
            fault('province ' + pr.id +
              ' community populationShare0 values must total 10000.');
          } else if (weightedCommunities) {
            for (var psi = 1; psi < pr.communities.length; psi++) {
              if (pr.communities[psi].populationShare0 > principalShare) {
                fault('province ' + pr.id +
                  ' principal community populationShare0 must be at least every later share.');
                break;
              }
            }
          }
        }
      }
      if (pr.wasteland) continue;
      if (!realms[pr.realm]) fault('province ' + pr.id + ' has invalid realm ' + pr.realm + '.');
      if (pr.duchy !== undefined && pr.duchy !== null && !duchies[pr.duchy]) fault('province ' + pr.id + ' has invalid duchy ' + pr.duchy + '.');
      if (!FBDATA.cultures[pr.culture]) fault('province ' + pr.id + ' has invalid culture ' + pr.culture + '.');
      if (!FB.faithExists(pr.religion, null) ||
          !FB.faithAssignable(pr.religion, null)) {
        fault('province ' + pr.id + ' has invalid or unassignable faith ' +
          pr.religion + '.');
      }
      if (!isFinite(pr.dev) || pr.dev < 1 || pr.dev > 10) {
        fault('province ' + pr.id + ' has development outside 1–10.');
      }
    }
    for (var did in duchies) {
      if (!Object.prototype.hasOwnProperty.call(duchies, did)) continue;
      if (duchies[did].kingdom !== undefined && duchies[did].kingdom !== null && !kingdoms[duchies[did].kingdom]) {
        fault('duchy ' + did + ' has invalid kingdom ' + duchies[did].kingdom + '.');
      }
    }
    for (var kid in kingdoms) {
      if (!Object.prototype.hasOwnProperty.call(kingdoms, kid)) continue;
      if (kingdoms[kid].empire !== undefined && kingdoms[kid].empire !== null && !empires[kingdoms[kid].empire]) {
        fault('kingdom ' + kid + ' has invalid empire ' + kingdoms[kid].empire + '.');
      }
    }

    /* Historical settlement sites. The shared physical table is validated
       here; county membership of each coordinate is a compilation concern
       because the simplified county boundary does not exist until the raster
       is built. A province without a `settlements` list is valid — it keeps
       deterministic generated settlements. */
    var siteSlug = /^[a-z0-9]+(_[a-z0-9]+)*$/;
    var siteGeography = FB.geography(FB.bookmarkGeography(definition));
    var ownSites = !!siteGeography && siteGeography.sites !== undefined;
    var siteTable = ownSites ? siteGeography.sites : FBDATA.settlementSites;
    if (siteTable !== undefined) {
      if (!siteTable || typeof siteTable !== 'object' || Array.isArray(siteTable)) {
        fault((ownSites ? 'geography sites' : 'FBDATA.settlementSites') +
          ' must be an object keyed by site id.');
        siteTable = null;
      } else {
        physicalSiteFaults(siteTable).forEach(fault);
      }
    }
    var supportedKinds = { village:1, town:1, city:1 };
    var siteCounty = {};
    for (var svi = 0; svi < provinces.length; svi++) {
      var sv = provinces[svi];
      if (!sv || !sv.id || sv.settlements === undefined || sv.settlements === null) continue;
      if (sv.wasteland) {
        fault('wasteland ' + sv.id + ' declares settlements.');
        continue;
      }
      var svList = sv.settlements;
      if (!Array.isArray(svList) || !svList.length || svList.length > 8) {
        fault('province ' + sv.id + ' settlements must be an array of 1–8 records.');
        continue;
      }
      var svSites = {}, svNames = {};
      for (var svi2 = 0; svi2 < svList.length; svi2++) {
        var svEntry = svList[svi2] || {};
        var svWhere = 'province ' + sv.id + ' settlement ' + svi2;
        if (typeof svEntry.site !== 'string' || !siteSlug.test(svEntry.site)) {
          fault(svWhere + ' has an invalid site id.');
        } else {
          if (siteTable && !siteTable[svEntry.site]) {
            fault(svWhere + ' references missing site ' + svEntry.site + '.');
          }
          if (svSites[svEntry.site]) {
            fault('province ' + sv.id + ' repeats site ' + svEntry.site + '.');
          }
          svSites[svEntry.site] = 1;
          if (siteCounty[svEntry.site] && siteCounty[svEntry.site] !== sv.id) {
            fault('site ' + svEntry.site + ' is assigned to both ' +
              siteCounty[svEntry.site] + ' and ' + sv.id + '.');
          }
          siteCounty[svEntry.site] = sv.id;
        }
        if (typeof svEntry.name !== 'string' || !svEntry.name) {
          fault(svWhere + ' has no name.');
        } else {
          if (svNames[svEntry.name]) {
            fault('province ' + sv.id + ' repeats settlement name ' + svEntry.name + '.');
          }
          svNames[svEntry.name] = 1;
        }
        if (!supportedKinds[svEntry.kind]) {
          fault(svWhere + ' has invalid kind ' + svEntry.kind + '.');
        }
      }
    }

    /* Enabled campaigns need sacred counties in this bookmark. A bounded
       world may opt out of this system and its global target definitions. */
    var ghwReligionIds = !FB.systemEnabled(null, 'great_holy_wars', { bookmark:definition, faith:null }) ? [] :
      (FB.religionIds ? FB.religionIds(null, false) : Object.keys(FBDATA.religions));
    for (var ghwReligionIndex = 0; ghwReligionIndex < ghwReligionIds.length;
        ghwReligionIndex++) {
      var ghwReligionId = ghwReligionIds[ghwReligionIndex];
      var ghwReligion = FB.religionOf(ghwReligionId, null);
      var ghw = ghwReligion && ghwReligion.head && ghwReligion.head.greatHolyWar;
      if (!ghw) continue;
      var ghwSource = FB.faithValue &&
        FB.faithValue(null, ghwReligionId, 'head.greatHolyWar').sourceId;
      if (ghwSource && ghwSource !== ghwReligionId) continue;
      if (typeof ghw !== 'object' || Array.isArray(ghw)) {
        fault('faith ' + ghwReligionId + ' greatHolyWar must be an object.');
        continue;
      }
      if (typeof ghw.name !== 'string' || !ghw.name) {
        fault('faith ' + ghwReligionId + ' greatHolyWar has no name.');
      }
      var ghwDate = ghw.minDate || {};
      if (!isFinite(ghwDate.year) || !isFinite(ghwDate.season) ||
          !isFinite(ghwDate.day) || ghwDate.season < 0 || ghwDate.season > 3 ||
          ghwDate.day < 1 || ghwDate.day > 90) {
        fault('faith ' + ghwReligionId + ' greatHolyWar has an invalid minDate.');
      }
      /* Global sacred targets outside this bookmark's title map are inactive. */
      if (ghw.firstTarget && !kingdoms[ghw.firstTarget] &&
          !FB.titleIds.known('kingdom', ghw.firstTarget)) {
        fault('faith ' + ghwReligionId + ' greatHolyWar has invalid firstTarget ' +
          ghw.firstTarget + '.');
      }
      if (ghw.firstByYear !== undefined && !isFinite(ghw.firstByYear)) {
        fault('faith ' + ghwReligionId +
          ' greatHolyWar has invalid firstByYear.');
      }
      var ghwTargets = Array.isArray(ghw.sacredTargets) ? ghw.sacredTargets : [];
      if (!ghwTargets.length) {
        fault('faith ' + ghwReligionId + ' greatHolyWar needs sacredTargets.');
      }
      for (var ghwTargetIndex = 0; ghwTargetIndex < ghwTargets.length; ghwTargetIndex++) {
        var ghwTarget = ghwTargets[ghwTargetIndex] || {};
        if (!kingdoms[ghwTarget.kingdom]) {
          if (!FB.titleIds.known('kingdom', ghwTarget.kingdom)) {
            fault('faith ' + ghwReligionId + ' greatHolyWar has invalid sacred kingdom ' +
              ghwTarget.kingdom + '.');
          }
          continue;
        }
        var ghwCounties = Array.isArray(ghwTarget.counties) ? ghwTarget.counties : [];
        if (!ghwCounties.length) {
          fault('faith ' + ghwReligionId + ' greatHolyWar sacred target ' +
            ghwTarget.kingdom + ' has no counties.');
        }
        for (var ghwCountyIndex = 0; ghwCountyIndex < ghwCounties.length; ghwCountyIndex++) {
          var ghwCountyId = ghwCounties[ghwCountyIndex];
          var ghwCounty = provinceIds[ghwCountyId];
          var ghwDuchy = ghwCounty && duchies[ghwCounty.duchy];
          if (!ghwCounty || ghwCounty.wasteland ||
              !ghwDuchy || ghwDuchy.kingdom !== ghwTarget.kingdom) {
            fault('faith ' + ghwReligionId + ' greatHolyWar has invalid sacred county ' +
              ghwCountyId + ' for ' + ghwTarget.kingdom + '.');
          }
        }
      }
      if (ghw.firstTarget) {
        var ghwFirstSacred = false;
        for (var ghwFirstIndex = 0; ghwFirstIndex < ghwTargets.length; ghwFirstIndex++) {
          if (ghwTargets[ghwFirstIndex] &&
              ghwTargets[ghwFirstIndex].kingdom === ghw.firstTarget) {
            ghwFirstSacred = true;
            break;
          }
        }
        if (!ghwFirstSacred) {
          fault('faith ' + ghwReligionId +
            ' greatHolyWar firstTarget must appear in sacredTargets.');
        }
      }
      var ghwCrisis = Array.isArray(ghw.crisisKingdoms) ? ghw.crisisKingdoms : [];
      for (var ghwCrisisIndex = 0; ghwCrisisIndex < ghwCrisis.length; ghwCrisisIndex++) {
        if (!kingdoms[ghwCrisis[ghwCrisisIndex]] &&
            !FB.titleIds.known('kingdom', ghwCrisis[ghwCrisisIndex])) {
          fault('faith ' + ghwReligionId + ' greatHolyWar has invalid crisis kingdom ' +
            ghwCrisis[ghwCrisisIndex] + '.');
        }
      }
      for (var ghwChanceIndex = 0; ghwChanceIndex < 2; ghwChanceIndex++) {
        var ghwChanceKey = ghwChanceIndex ? 'crisisChance' : 'yearlyChance';
        if (ghw[ghwChanceKey] !== undefined &&
            (!isFinite(ghw[ghwChanceKey]) || ghw[ghwChanceKey] < 0 ||
             ghw[ghwChanceKey] > 1)) {
          fault('faith ' + ghwReligionId + ' greatHolyWar has invalid ' +
            ghwChanceKey + '.');
        }
      }
      if (ghw.crisisShare !== undefined &&
          (!isFinite(ghw.crisisShare) || ghw.crisisShare < 0 ||
           ghw.crisisShare > 1)) {
        fault('faith ' + ghwReligionId +
          ' greatHolyWar has invalid crisisShare.');
      }
      if (ghw.lossGuaranteeYears !== undefined &&
          (!isFinite(ghw.lossGuaranteeYears) || ghw.lossGuaranteeYears < 1)) {
        fault('faith ' + ghwReligionId +
          ' greatHolyWar has invalid lossGuaranteeYears.');
      }
    }

    var straits = Array.isArray(definition.straits) ? definition.straits : [];
    var straitKeys = {};
    for (var si = 0; si < straits.length; si++) {
      var strait = straits[si];
      if (!Array.isArray(strait) || strait.length !== 2 ||
          !provinceIds[strait[0]] || !provinceIds[strait[1]] || strait[0] === strait[1]) {
        fault('broken strait at index ' + si + '.');
        continue;
      }
      if (provinceIds[strait[0]].wasteland || provinceIds[strait[1]].wasteland) {
        fault('strait at index ' + si + ' ends in wasteland.');
      }
      var skey = strait[0] < strait[1] ? strait[0] + '|' + strait[1] : strait[1] + '|' + strait[0];
      if (straitKeys[skey]) fault('duplicate strait ' + skey + '.');
      straitKeys[skey] = 1;
    }
    var crossingClasses = definition.crossingClasses || {};
    if (!crossingClasses || typeof crossingClasses !== 'object' ||
        Array.isArray(crossingClasses)) {
      fault('crossingClasses must be an object keyed by canonical strait pairs.');
    } else {
      var supportedCrossings = { narrow:1, coastal:1, open:1 };
      for (var crossingKey in crossingClasses) {
        if (!Object.prototype.hasOwnProperty.call(crossingClasses, crossingKey)) continue;
        var crossingParts = crossingKey.split('|');
        if (crossingParts.length !== 2 || !crossingParts[0] || !crossingParts[1] ||
            crossingParts[0] >= crossingParts[1]) {
          fault('crossing class key ' + crossingKey + ' is not canonical.');
        } else if (!provinceIds[crossingParts[0]] || !provinceIds[crossingParts[1]]) {
          fault('crossing class ' + crossingKey + ' references a missing province.');
        } else if (!straitKeys[crossingKey]) {
          fault('crossing class ' + crossingKey + ' does not reference a strait.');
        }
        if (!supportedCrossings[crossingClasses[crossingKey]]) {
          fault('crossing class ' + crossingKey + ' has invalid class ' +
            crossingClasses[crossingKey] + '.');
        }
      }
    }

    var scripts = Array.isArray(definition.scripted) ? definition.scripted : [];
    var scriptIds = {};
    for (var ei = 0; ei < scripts.length; ei++) {
      var event = scripts[ei] || {};
      var season = event.season === undefined ? 0 : event.season;
      var day = event.day === undefined ? 1 : event.day;
      if (!isFinite(event.year) || season < 0 || season > 3 || day < 1 || day > 90) {
        fault('scripted event at index ' + ei + ' has an invalid date.');
      }
      if ((event.season !== undefined || event.day !== undefined) && !event.id) {
        fault('precise scripted event at index ' + ei + ' requires a stable id.');
      }
      if (event.id) {
        if (!/^[a-z0-9_-]+$/i.test(event.id) || scriptIds[event.id]) {
          fault('invalid or duplicate scripted id ' + event.id + '.');
        }
        scriptIds[event.id] = 1;
      }
      if (event.realm && !realms[event.realm]) {
        fault('scripted event at index ' + ei + ' has invalid realm ' + event.realm + '.');
      }
      if (!event.newRealm && !event.realm) {
        fault('scripted event at index ' + ei + ' has no acting realm.');
      }
      if (event.newRealm) {
        if (!event.newRealm.id || !/^[a-z0-9_]+$/i.test(event.newRealm.id) ||
            realms[event.newRealm.id] || !provinceIds[event.newRealm.capital] ||
            provinceIds[event.newRealm.capital].wasteland ||
            (event.newRealm.liege && !realms[event.newRealm.liege]) ||
            (event.newRealm.religion &&
              (!FB.faithExists(event.newRealm.religion, null) ||
               !FB.faithAssignable(event.newRealm.religion, null))) ||
            (event.newRealm.ruler && !validRulerProfile(event.newRealm.ruler))) {
          fault('scripted event at index ' + ei + ' has an invalid new realm.');
        }
      }
      var targets = Array.isArray(event.targets) ? event.targets : [];
      if (!targets.length) fault('scripted event at index ' + ei + ' has no targets.');
      for (var ti = 0; ti < targets.length; ti++) {
        if (!provinceIds[targets[ti]]) {
          fault('scripted event at index ' + ei + ' targets missing province ' + targets[ti] + '.');
        }
      }
    }
    return errors;
  };

  /* Runtime validation inspects only the requested world revision. Authoring
     and detached imports retain the exhaustive validateBookmark default. */
  FB.validateBookmarkWorld = function (definition, storyContext) {
    try { definition = resolveBookmarkRevision(definition); }
    catch (error) { return [error.message]; }
    return FB.validateBookmark(definition, true, storyContext, true);
  };
  // One candidate owns this synchronous batch. Repeated definition references
  // share their result, but no proof escapes to a later candidate or call.
  FB.validateBookmarks = function (definitions, storyContext, worldOnly, stopOnFaults) {
    return withValidationCatalogues(function () {
      var reviewed = new WeakMap(), results = [];
      for (var i = 0; i < definitions.length; i++) {
        var definition = definitions[i], cacheable = definition && typeof definition === 'object';
        var faults = cacheable && reviewed.get(definition);
        if (!faults) {
          faults = worldOnly ? FB.validateBookmarkWorld(definition,storyContext)
            : FB.validateBookmark(definition,false,storyContext);
          if (cacheable) reviewed.set(definition,faults);
        }
        results.push(faults.slice());
        if (stopOnFaults && faults.length) break;
      }
      return results;
    });
  };
  FB.validateBookmarkWorlds = function (definitions, storyContext) {
    return FB.validateBookmarks(definitions,storyContext,true);
  };

  /* Raster results are cached per bookmark and geography base. */
  function worldCacheKey(definition) {
    return definition.id + '|' + (definition.revision || 'baseline') + '|' + FB.bookmarkGeography(definition);
  }

  function installDefinition(definition) {
    for (var i = 0; i < WORLD_FIELDS.length; i++) {
      FBDATA[WORLD_FIELDS[i]] = definition[WORLD_FIELDS[i]];
    }
    FB.activeBookmark = definition;
    FB.activeBookmarkId = definition.id;
    FB.activeGeographyId = FB.bookmarkGeography(definition);
    FB.activeGeography = FB.geography(FB.activeGeographyId);
    FB.activeEra = FB.bookmarkEra(definition);
    if (FB.compileEventContent) FB.compileEventContent(FB.activeEra);
    FB.balanceLayers.activate(FB.activeEra, definition);
    FB.activeBookmarkDiagnostics = FB.communityShareDiagnostics
      ? FB.communityShareDiagnostics(definition) : [];
    if (FB.resetWorldDataCaches) FB.resetWorldDataCaches();
    if (FB.invalidateRealmCache) FB.invalidateRealmCache();
    if (FB.indexEventMessages) FB.indexEventMessages();
  }

  function bindWorld(world) {
    /* a cached world of another base needs its own projection back */
    FB.initProjection(FB.activeGeography.gridWidth, FB.activeGeography.bounds);
    FB.world = world;
    FB.restoreWastelandSettlements(null);
    if (FB.map && FB.map.canvas && FB.map.useWorld) FB.map.useWorld();
  }

  /* ================= MAP GENERATION ================= */

  function fillPolyScanline(mask, W, H, pts, value) {
    // pts: projected [[x,y],...]; even-odd scanline fill
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(H - 1, Math.ceil(maxY));
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      const xs = [];
      for (let i = 0, n = pts.length; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
      }
      xs.sort(function (p, q) { return p - q; });
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.round(xs[k])), xb = Math.min(W - 1, Math.round(xs[k + 1]) - 1);
        for (let x = xa; x <= xb; x++) mask[y * W + x] = value;
      }
    }
  }

  function projectPoly(flat) {
    const out = [];
    for (let i = 0; i < flat.length; i += 2) out.push([FB.lonToX(flat[i]), FB.latToY(flat[i + 1])]);
    return out;
  }

  /* Async world build. progress(frac, msg), done(world) */
  function buildWorld(progress, done) {
    const geography = FB.activeGeography;
    FB.initProjection(geography.gridWidth, geography.bounds);
    const landPolys = geography.land, seaPolys = geography.seas || [];
    const W = FB.proj.W, H = FB.proj.H;
    const land = new Uint8Array(W * H);
    const landmass = new Uint16Array(W * H); // 0 = sea, else land polygon index+1
    const grid = new Uint16Array(W * H); // 0 = sea, else provinceIndex+1

    const provs = FBDATA.provinces.map(function (p, i) {
      return {
        idx: i, id: p.id, name: p.name, wasteland: !!p.wasteland,
        settlementPolicy: p.settlementPolicy,
        terrain: p.terrain || 'farmland', culture: p.culture, religion: p.religion,
        realm0: p.realm || null, dev0: p.dev || 1, duchy: p.duchy || null,
        settlements: p.settlements || null,
        legacySettlementPresentation:p._legacySettlementPresentation || null,
        communities: p.communities ? FB.provinceCommunities(p) : null,
        sx: Math.round(FB.lonToX(p.x)), sy: Math.round(FB.latToY(p.y)),
        radiusSq:p.maxRadiusKm === undefined ? Infinity : Math.pow(
          p.maxRadiusKm * FB.proj.scale / (111.32 * Math.cos(p.y * Math.PI / 180)), 2),
        cx: 0, cy: 0, area: 0, coastal: false
      };
    });
    let siteFaults = [];

    const steps = [];

    let landPolyAt = 0;
    steps.push(function () {
      progress(0.1, 'Raising the continents…');
      const li = landPolyAt++;
      const pts = projectPoly(landPolys[li]);
      fillPolyScanline(land, W, H, pts, 1);
      fillPolyScanline(landmass, W, H, pts, li + 1);
      return landPolyAt < landPolys.length ? 'repeat' : null;
    });

    let seaPolyAt = 0, seedSnapAt = 0;
    steps.push(function () {
      progress(0.25, 'Filling the seas…');
      if (seaPolyAt < seaPolys.length) {
        const pts = projectPoly(seaPolys[seaPolyAt++]);
        fillPolyScanline(land, W, H, pts, 0);
        fillPolyScanline(landmass, W, H, pts, 0);
        return 'repeat';
      }
      // snap seeds that fell in water to nearest land pixel
      const end = Math.min(provs.length, seedSnapAt + 32);
      for (; seedSnapAt < end; seedSnapAt++) {
        const pr = provs[seedSnapAt];
        pr.sx = FB.clamp(pr.sx, 0, W - 1); pr.sy = FB.clamp(pr.sy, 0, H - 1);
        if (!land[pr.sy * W + pr.sx]) {
          let found = false;
          for (let r = 1; r < 50 && !found; r++) {
            for (let dy = -r; dy <= r && !found; dy++) {
              for (let dx = -r; dx <= r && !found; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                const nx = pr.sx + dx, ny = pr.sy + dy;
                if (nx >= 0 && ny >= 0 && nx < W && ny < H && land[ny * W + nx]) {
                  pr.sx = nx; pr.sy = ny; found = true;
                }
              }
            }
          }
        }
        pr.landmass = landmass[pr.sy * W + pr.sx];
      }
      return seedSnapAt < provs.length ? 'repeat' : null;
    });

    // Nearest-seed assignment in row bands. A seed competes only on its
    // authored land polygon, preventing island counties from acquiring
    // disconnected mainland fragments across water. An unseeded polygon
    // falls back to all seeds so mod-added scenery remains visible.
    // Seeds are sorted by x so each pixel only scans the x-window that can
    // beat its current best (ties still go to the lowest province index).
    const BAND = 12;
    let bandStart = 0;
    let sorted = null, sxArr = null, landmassSeeds = null;
    function assignBand() {
      if (!sorted) {
        sorted = provs.slice().sort(function (a, b) { return a.sx - b.sx; });
        sxArr = sorted.map(function (p) { return p.sx; });
        landmassSeeds = {};
        for (const pr of provs) {
          if (pr.landmass) landmassSeeds[pr.landmass] = (landmassSeeds[pr.landmass] || 0) + 1;
        }
      }
      const n = sorted.length;
      const yEnd = Math.min(H, bandStart + BAND);
      for (let y = bandStart; y < yEnd; y++) {
        for (let x = 0; x < W; x++) {
          if (!land[y * W + x]) continue;
          const lm = landmass[y * W + x];
          const restrictLandmass = landmassSeeds[lm] ? lm : 0;
          // binary search: first seed with sx >= x
          let lo = 0, hi = n;
          while (lo < hi) { const mid = (lo + hi) >> 1; if (sxArr[mid] < x) lo = mid + 1; else hi = mid; }
          let best = -1, bd = Infinity, bIdx = Infinity;
          for (let i = lo; i < n; i++) { // walk right
            const dx = sxArr[i] - x; if (dx * dx > bd) break;
            if (restrictLandmass && sorted[i].landmass !== restrictLandmass) continue;
            const dy = sorted[i].sy - y, d = dx * dx + dy * dy;
            if (d > sorted[i].radiusSq) continue;
            if (d < bd || (d === bd && sorted[i].idx < bIdx)) { bd = d; best = i; bIdx = sorted[i].idx; }
          }
          for (let i = lo - 1; i >= 0; i--) { // walk left
            const dx = x - sxArr[i]; if (dx * dx > bd) break;
            if (restrictLandmass && sorted[i].landmass !== restrictLandmass) continue;
            const dy = sorted[i].sy - y, d = dx * dx + dy * dy;
            if (d > sorted[i].radiusSq) continue;
            if (d < bd || (d === bd && sorted[i].idx < bIdx)) { bd = d; best = i; bIdx = sorted[i].idx; }
          }
          const pr = sorted[best];
          if (!pr) throw new Error('Geography has land outside every seed extent.');
          grid[y * W + x] = pr.idx + 1;
          pr.cx += x; pr.cy += y; pr.area++;
        }
      }
      bandStart = yEnd;
      return bandStart >= H;
    }
    steps.push(function () {
      progress(0.3 + 0.55 * Math.min(1, bandStart / H), 'Carving provinces…');
      return assignBand() ? null : 'repeat';
    });

    let orphan = null;
    steps.push(function () {
      progress(0.9, 'Drawing borders…');
      /* Keep the proven synchronous ownership traversal intact. It yields
         before and after the phase, but never suspends a component midway
         through its DFS. */
      const seedAt = {};
      for (const pr of provs) seedAt[pr.idx] = pr.sy * W + pr.sx;
      const seen = new Uint8Array(W * H);
      orphan = new Uint8Array(W * H);
      const stack = [];
      for (let i = 0; i < W * H; i++) {
        const v = grid[i];
        if (!v || seen[i]) continue;
        const pidx = v - 1;
        let hasSeed = false;
        const comp = [];
        seen[i] = 1; stack.push(i);
        while (stack.length) {
          const c = stack.pop(); comp.push(c);
          if (c === seedAt[pidx]) hasSeed = true;
          const cx = c % W, cy = (c / W) | 0;
          if (cx > 0 && grid[c - 1] === v && !seen[c - 1]) { seen[c - 1] = 1; stack.push(c - 1); }
          if (cx < W - 1 && grid[c + 1] === v && !seen[c + 1]) { seen[c + 1] = 1; stack.push(c + 1); }
          if (cy > 0 && grid[c - W] === v && !seen[c - W]) { seen[c - W] = 1; stack.push(c - W); }
          if (cy < H - 1 && grid[c + W] === v && !seen[c + W]) { seen[c + W] = 1; stack.push(c + W); }
        }
        if (hasSeed) continue;
        const seedLm = provs[pidx].landmass;
        for (const c of comp) {
          if (landmass[c] === seedLm) orphan[c] = 1;
        }
      }
    });

    steps.push(function () {
      progress(0.92, 'Drawing borders…');
      const queue = [], qOwner = [];
      function adopt(c, owner) {
        const old = provs[grid[c] - 1], nw = provs[owner - 1];
        const x = c % W, y = (c / W) | 0;
        if (Math.pow(x - nw.sx,2) + Math.pow(y - nw.sy,2) > nw.radiusSq) return false;
        old.cx -= x; old.cy -= y; old.area--;
        nw.cx += x; nw.cy += y; nw.area++;
        orphan[c] = 0; grid[c] = owner;
        queue.push(c); qOwner.push(owner);
        return true;
      }
      for (let i = 0; i < W * H; i++) {
        if (!orphan[i]) continue;
        const cx = i % W, cy = (i / W) | 0;
        const nb = [];
        if (cx > 0) nb.push(i - 1);
        if (cx < W - 1) nb.push(i + 1);
        if (cy > 0) nb.push(i - W);
        if (cy < H - 1) nb.push(i + W);
        for (const q of nb) {
          if (grid[q] && !orphan[q] && grid[q] !== grid[i] && adopt(i, grid[q])) break;
        }
      }
      for (let qh = 0; qh < queue.length; qh++) {
        const c = queue[qh], owner = qOwner[qh];
        const cx = c % W, cy = (c / W) | 0;
        if (cx > 0 && orphan[c - 1]) adopt(c - 1, owner);
        if (cx < W - 1 && orphan[c + 1]) adopt(c + 1, owner);
        if (cy > 0 && orphan[c - W]) adopt(c - W, owner);
        if (cy < H - 1 && orphan[c + W]) adopt(c + W, owner);
      }
    });

    steps.push(function () {
      progress(0.94, 'Drawing borders…');
      // centroids
      for (const pr of provs) {
        if (pr.area > 0) { pr.cx = Math.round(pr.cx / pr.area); pr.cy = Math.round(pr.cy / pr.area); }
        else { pr.cx = pr.sx; pr.cy = pr.sy; }
        // centroid may fall outside the province (concave); snap to seed if mismatched
        const at = grid[pr.cy * W + pr.cx];
        if (at !== pr.idx + 1) { pr.cx = pr.sx; pr.cy = pr.sy; }
      }
    });

    const adj = {}, waterAdj = {}, landRouteUnits = {};
    let adjacencyY = 0, adjacencyReady = false;
    steps.push(function () {
      progress(0.95, 'Drawing borders…');
      // adjacency + coastal
      if (!adjacencyReady) {
        for (const pr of provs) {
          adj[pr.id] = {};
          waterAdj[pr.id] = {};
        }
        adjacencyReady = true;
      }
      const yEnd = Math.min(H - 1, adjacencyY + 12);
      for (let y = adjacencyY; y < yEnd; y++) {
        for (let x = 0; x < W - 1; x++) {
          const a = grid[y * W + x];
          if (!a) continue;
          const pa = provs[a - 1];
          const r = grid[y * W + x + 1], d = grid[(y + 1) * W + x];
          if (!r || !d) pa.coastal = true;
          if (r && r !== a) { adj[pa.id][provs[r - 1].id] = 1; adj[provs[r - 1].id][pa.id] = 1; }
          if (d && d !== a) { adj[pa.id][provs[d - 1].id] = 1; adj[provs[d - 1].id][pa.id] = 1; }
        }
      }
      adjacencyY = yEnd;
      if (adjacencyY < H - 1) return 'repeat';
      for (const s of (FBDATA.straits || [])) {
        if (adj[s[0]] && adj[s[1]]) {
          const key = s[0] < s[1] ? s[0] + '|' + s[1] : s[1] + '|' + s[0];
          const crossingClass = (FBDATA.crossingClasses || {})[key] || 'narrow';
          adj[s[0]][s[1]] = 1; adj[s[1]][s[0]] = 1;
          waterAdj[s[0]][s[1]] = crossingClass;
          waterAdj[s[1]][s[0]] = crossingClass;
        }
      }
      (geography.landRoutes || []).forEach(function (pair) {
        if (adj[pair[0]] && adj[pair[1]]) {
          adj[pair[0]][pair[1]] = 1;
          adj[pair[1]][pair[0]] = 1;
          landRouteUnits[pair.slice(0,2).sort().join('|')] = pair[2] || 1;
        }
      });
      const byId = {};
      for (const pr of provs) byId[pr.id] = pr;
      FB.world = {
        W: W, H: H, grid: grid, land: land, landmass: landmass, provs: provs, byId: byId,
        adj: adj, waterAdj: waterAdj, landRouteUnits:landRouteUnits
      };
    });

    let siteCompilation = null;
    steps.push(function () {
      progress(0.97, 'Surveying settlements…');
      if (!siteCompilation) siteCompilation = beginSiteCompilation(FB.world);
      if (!compileSiteBatch(siteCompilation, 16)) return 'repeat';
      siteFaults = siteCompilation.faults;
    });

    let si = 0;
    const timingLabels = ['Rasterize land','Rasterize seas','Assign province cells','Find disconnected cells',
      'Reassign disconnected cells','Find province centers','Build adjacency','Compile settlements'];
    function step() {
      /* A throwing step must still finish the build, or activations queued
         behind it would wait forever. */
      try {
        // Tiny polygon/row batches must not each incur another timer delay.
        // Preserve their exact order while yielding after a short work slice.
        const deadline = performance.now() + 8;
        while (si < steps.length) {
          const res = FB.loadTiming ? FB.loadTiming.measure('Map: ' + timingLabels[si],steps[si],steps) : steps[si]();
          if (res !== 'repeat') si++;
          if (si < steps.length && performance.now() >= deadline) { setTimeout(step, 0); return; }
        }
      } catch (error) {
        done(error);
        return;
      }
      progress(1, 'The world is made.');
      if (siteFaults.length) {
        done(new Error(siteFaults.join('\n')));
      } else {
        done(null, FB.world);
      }
     }
     setTimeout(step, 0);
  }

  /* The one callback-based switcher used by boot, new-game previews, and save
     restoration. Raster results are cached per atomic bookmark for the rest of
     the page session; map input remains wired to the same visible canvas. */
  FB.activateBookmark = function (id, progress, done, options) {
    var requestedId = id === undefined || id === null
      ? defaultBookmarkId() : String(id);
    var definition;
    progress = progress || function () {};
    done = done || function () {};
    try {
      if (FB.mods) FB.mods.assertReady();
      definition = FB.bookmark(requestedId, options && options.revision);
    }
    catch (revisionError) {
      FB.recordBookmarkRuntimeFaults('world_definition', bookmarkDefinition(requestedId) || {id:requestedId}, null, [revisionError.message]);
      setTimeout(function () { done(revisionError); }, 0);
      return;
    }
    if (!definition) {
      setTimeout(function () { done(new Error('Unknown bookmark: ' + requestedId)); }, 0);
      return;
    }
    /* A saved campaign retains its physical base even if the bookmark's
       current declaration changes. Resolve the detached override before
       validation, preparation and cache lookup; never rewrite the registry. */
    if (options && options.geography !== undefined) {
      if (options.geography !== FB.bookmarkGeography(definition)) {
        setTimeout(function () { done(new Error('Saved geography does not match its world revision.')); }, 0);
        return;
      }
      definition = Object.assign({}, definition, { geography:options.geography });
    }
    var errors = FB.validateBookmarkWorld(definition);
    FB.recordBookmarkRuntimeFaults('world_definition', definition, null, errors);
    if (errors.length) {
      setTimeout(function () { done(new Error(errors.join('\n'))); }, 0);
      return;
    }
    /* Activation installs its definition into FBDATA and a build yields
       between steps, so activations run one at a time. A caller for the
       bookmark already being built follows its progress and finishes with
       it; any other caller waits until the current one's done has run. */
    if (activation) {
      if (activation.building && activation.cacheKey === worldCacheKey(definition)) {
        activation.listeners.push(progress);
        activation.callbacks.push(done);
        progress(activation.frac, activation.msg);
      } else {
        queuedActivations.push([requestedId, progress, done, options]);
      }
      return;
    }
    // Install legacy technology defaults only after the pure authoring gate.
    if (FB.normalizeTechDefinition) Object.keys(FBDATA.tech || {}).forEach(function (id) {
      FB.normalizeTechDefinition(id, FBDATA.tech[id]);
    });
    var current = activation = {
      id:definition.id, cacheKey:worldCacheKey(definition),
      building:false, frac:0, msg:'Drawing the known world…',
      listeners:[progress], callbacks:[done]
    };
    function finish(error) {
      for (var i = 0; i < current.callbacks.length; i++) {
        try {
          if (error) current.callbacks[i](error);
          else current.callbacks[i](null, definition);
        } catch (callbackError) {
          setTimeout(function () { throw callbackError; }, 0);
        }
      }
      activation = null;
      var next = queuedActivations.shift();
      if (next) FB.activateBookmark(next[0], next[1], next[2], next[3]);
    }
    try {
      definition = preparedDefinition(definition);
      installDefinition(definition);
      var cacheKey = worldCacheKey(definition);
      if (worldCache[cacheKey]) {
        bindWorld(worldCache[cacheKey]);
        progress(1, 'The world is made.');
        setTimeout(function () { finish(null); }, 0);
        return;
      }
      current.building = true;
      buildWorld(function (frac, msg) {
        current.frac = frac; current.msg = msg;
        for (var i = 0; i < current.listeners.length; i++) current.listeners[i](frac, msg);
      }, function (error, world) {
        if (!error) {
          worldCache[cacheKey] = world;
          bindWorld(world);
        }
        finish(error);
      });
    } catch (error) {
      // a synchronous failure must still release the queue
      current.building = false;
      setTimeout(function () { finish(error); }, 0);
    }
  };

  /* Compatibility for old callers and mods: generate the public/default 867
     world. New core code calls FB.activateBookmark directly. */
  FB.generateWorld = function (progress, done) {
    FB.activateBookmark(defaultBookmarkId(), progress, function (error) {
      if (error) throw error;
      if (done) done();
    });
  };

  FB.provinceAtGrid = function (gx, gy) {
    const w = FB.world;
    if (!w || gx < 0 || gy < 0 || gx >= w.W || gy >= w.H) return null;
    const v = w.grid[Math.floor(gy) * w.W + Math.floor(gx)];
    return v ? w.provs[v - 1] : null;
  };

  FB.waterCrossing = function (fromPid, toPid) {
    var water = FB.world && FB.world.waterAdj;
    return water && water[fromPid] && water[fromPid][toPid] || null;
  };

  /* ================= settlement site compilation =================
     Compiled once per bookmark world, after province assignment and
     centroids exist. Every settled county owns an ordered list of site
     records up to SETTLEMENT_MAX_SLOTS: authored presentations first (array
     position is the saved compatibility contract — never renumbered), then
     deterministic generated records covering the remaining slots, so a
     development reveal never projects or searches during play. The compiled
     records are derived world data and are never written into a save. */
  var SETTLEMENT_MAX_SLOTS = 8;
  /* World-pixel snap ceiling for an authored coordinate, from the active
     base's map scale (45 px on the 1100px europe_regional raster, about 3–4
     degrees): a larger displacement means a wrong site-to-county assignment,
     not ordinary raster simplification. */
  function siteSnapMax() { return FB.mapScale('siteSnapMax'); }

  function siteGridIndex(world, x, y) {
    var gx = Math.floor(x), gy = Math.floor(y);
    if (gx < 0 || gy < 0 || gx >= world.W || gy >= world.H) return -1;
    return gy * world.W + gx;
  }

  /* First non-empty expanding ring around (x, y); within that ring pick the
     nearest cell belonging to the province, ties broken by (dy, dx) so the
     result is fully deterministic. Mirrors the seed land-snap above. */
  function nearestCountyCell(world, pr, x, y) {
    var W = world.W, H = world.H, grid = world.grid;
    var cx = Math.round(x), cy = Math.round(y);
    for (var r = 1; r <= siteSnapMax(); r++) {
      var found = false, bd = Infinity, bx = 0, by = 0;
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          if (grid[ny * W + nx] !== pr.idx + 1) continue;
          var d = dx * dx + dy * dy;
          if (d < bd || (d === bd && (dy < by || (dy === by && dx < bx)))) {
            bd = d; found = true; bx = dx; by = dy;
          }
        }
      }
      if (found) return { x: cx + bx, y: cy + by };
    }
    return null;
  }

  /* Land margin (in raster cells) a site keeps from the sea. A site snapped
     onto a coastal-edge cell is legally inside its county, but the emblem is
     centered on that cell while the close-zoom backdrop smooths the
     coastline, so the art reads as floating offshore. */
  var SITE_SEA_MARGIN = 2;

  /* True when every cell within the emblem's visual radius is land. Cells
     outside the raster or painted as sea count as water; a neighboring
     county's land is fine — the backdrop paints it as land too. */
  function seaClearCell(world, x, y) {
    var W = world.W, H = world.H, grid = world.grid;
    for (var dy = -SITE_SEA_MARGIN; dy <= SITE_SEA_MARGIN; dy++) {
      for (var dx = -SITE_SEA_MARGIN; dx <= SITE_SEA_MARGIN; dx++) {
        var nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
        if (!grid[ny * W + nx]) return false;
      }
    }
    return true;
  }

  /* Pull a coastal-edge point inland: walk toward the county centroid and
     stop at the first in-county cell with a full land margin that does not
     crowd an already-placed site. The original cell stands when the walk
     finds nothing (islets, fjords, a one-cell coastal strip), and the walk
     never crosses open water — a centroid across a bay means the site lives
     on a separate fragment of its county (Venice's island), where it
     belongs. */
  function seaMarginSnap(world, pr, x, y, placed) {
    if (seaClearCell(world, x, y)) return { x: x, y: y };
    for (var i = 1; i <= 14; i++) {
      var nx = Math.round(x + (pr.cx - x) * i / 14);
      var ny = Math.round(y + (pr.cy - y) * i / 14);
      if (nx < 0 || ny < 0 || nx >= world.W || ny >= world.H) continue;
      if (!world.grid[ny * world.W + nx]) break;
      if (world.grid[ny * world.W + nx] !== pr.idx + 1) continue;
      if (!seaClearCell(world, nx, ny)) continue;
      var clash = false;
      for (var p = 0; p < placed.length; p++) {
        var ddx = nx - placed[p].x, ddy = ny - placed[p].y;
        if (ddx * ddx + ddy * ddy < 9) { clash = true; break; }
      }
      if (!clash) return { x: nx, y: ny };
    }
    /* Concave coasts and narrow peninsulas can leave the direct centroid ray
       outside this county even though the same land fragment has a clear
       inland cell nearby. Search that fragment only: the walk may never jump
       a sea gap or another county, which preserves deliberate islands such as
       Venice. Prefer an uncrowded point, but keeping the emblem on land wins
       over the small inter-site clearance when the fragment is constrained. */
    var radius = siteSnapMax();
    var width = radius * 2 + 1;
    var seen = new Uint8Array(width * width);
    var qx = [x], qy = [y], qd = [0], head = 0, crowded = null;
    seen[radius * width + radius] = 1;
    while (head < qx.length) {
      var cx = qx[head], cy = qy[head], distance = qd[head];
      head++;
      if (seaClearCell(world, cx, cy)) {
        var occupied = false;
        for (var ci = 0; ci < placed.length; ci++) {
          var cdx = cx - placed[ci].x, cdy = cy - placed[ci].y;
          if (cdx * cdx + cdy * cdy < 9) { occupied = true; break; }
        }
        if (!occupied) return { x:cx, y:cy };
        if (!crowded) crowded = { x:cx, y:cy };
      }
      if (distance >= radius) continue;
      for (var oy = -1; oy <= 1; oy++) {
        for (var ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          var tx = cx + ox, ty = cy + oy;
          var rx = tx - x, ry = ty - y;
          if (Math.abs(rx) > radius || Math.abs(ry) > radius ||
              tx < 0 || ty < 0 || tx >= world.W || ty >= world.H) continue;
          var seenIndex = (ry + radius) * width + rx + radius;
          if (seen[seenIndex] || world.grid[ty * world.W + tx] !== pr.idx + 1) continue;
          seen[seenIndex] = 1;
          qx.push(tx); qy.push(ty); qd.push(distance + 1);
        }
      }
    }
    if (crowded) return crowded;
    return { x: x, y: y };
  }

  /* Deterministic in-county point for a generated slot: the hash gives each
     slot its own angle and radius band scaled to the county, so slots spread
     across the county instead of stacking on its centroid. Candidates keep a
     few cells clear of every already-placed site where the county allows it,
     relaxing the clearance as the search widens; the guaranteed in-county
     centroid remains the last resort for a tiny or concave county. */
  function generatedSitePoint(world, pr, slot, placed) {
    var W = world.W, H = world.H, grid = world.grid;
    var h = strHash(pr.id + '@site@' + slot);
    var baseAngle = (h % 628) / 100;
    /* effective county radius from its raster area, floored so a small
       county still has room to spread */
    var estR = Math.max(6, Math.round(Math.sqrt((pr.area || 36) / 3.2)));
    function clearOf(x, y, minD2) {
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      if (grid[y * W + x] !== pr.idx + 1) return false;
      for (var i = 0; i < placed.length; i++) {
        var ddx = x - placed[i].x, ddy = y - placed[i].y;
        if (ddx * ddx + ddy * ddy < minD2) return false;
      }
      return true;
    }
    var clearances = [16, 9, 1];
    for (var pass = 0; pass < clearances.length; pass++) {
      var minD2 = clearances[pass];
      var baseR = Math.max(2, Math.round(estR * (0.3 + 0.1 * (h % 5))));
      for (var ring = 0; ring < 6; ring++) {
        var radius = Math.min(estR + 2, baseR + ring * 2);
        for (var k = 0; k < 8; k++) {
          var ang = baseAngle + k * Math.PI / 4;
          var x = Math.round(pr.cx + Math.cos(ang) * radius);
          var y = Math.round(pr.cy + Math.sin(ang) * radius);
          if (clearOf(x, y, minD2)) {
            placed.push({ x:x, y:y });
            return { x:x, y:y };
          }
        }
      }
      for (var r = 1; r <= siteSnapMax(); r++) {
        for (var dy = -r; dy <= r; dy++) {
          for (var dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            var nx = pr.cx + dx, ny = pr.cy + dy;
            if (clearOf(nx, ny, minD2)) {
              placed.push({ x:nx, y:ny });
              return { x:nx, y:ny };
            }
          }
        }
      }
    }
    placed.push({ x:pr.cx, y:pr.cy });
    return { x:pr.cx, y:pr.cy };
  }

  /* Compile one county's ordered site records: authored slots first (never
     renumbered), then deterministic generated slots filling to the maximum.
     Boot calls this for every settled county; the wasteland-materialization
     helper calls it for a county converted during play (wastelands are skipped
     at boot, so a frontier county receives the same generated context the
     moment it becomes real land). Pure: it reads the world raster but returns
     its records instead of installing them. */
  function compileProvinceSites(world, pr) {
    var faults = [];
    var siteTable = geographySites(FB.activeGeography);
    var authored = pr.settlements || [];
    /* A legacy province replacement may deliberately omit site data. It
       still inherits the former slot labels, while all physical records are
       freshly generated and remain explicitly unauthored. */
    var legacyPresentation = pr.legacySettlementPresentation || [];
    var records = [];
    var placed = [], seenNames = {}, forcedCount = 0;
    for (var ai = 0; ai < authored.length; ai++) {
      var entry = authored[ai];
      /* fill: true presentations (data/settlements_real.js) replace a
         slot's generated name/location with a real place but, unlike a
         curated entry, do not force early visibility — development reveals
         them on the normal thresholds. */
      // Curated sites can follow retained fill slots. Keep their saved indexes
      // and reveal the whole prefix through the last curated place.
      if (!entry.fill) forcedCount = ai + 1;
      var geo = siteTable[entry.site];
      if (!geo) continue; // impossible after bookmark validation; defensive
      var wx = FB.lonToX(geo.x), wy = FB.latToY(geo.y);
      var sx = Math.round(wx), sy = Math.round(wy), snap = 0;
      var cell = siteGridIndex(world, sx, sy);
      if (cell < 0 || world.grid[cell] !== pr.idx + 1) {
        var snapped = nearestCountyCell(world, pr, wx, wy);
        if (!snapped) {
          faults.push('Bookmark ' + (FB.activeBookmarkId || '?') +
            ': settlement site ' + entry.site + ' is assigned to ' + pr.id +
            ' but lies more than ' + siteSnapMax() +
            ' map units outside that county — fix its coordinates or its county assignment.');
          continue;
        }
        sx = snapped.x; sy = snapped.y;
        snap = Math.round(Math.hypot(sx - wx, sy - wy) * 10) / 10;
      }
      var adjusted = seaMarginSnap(world, pr, sx, sy, placed);
      sx = adjusted.x; sy = adjusted.y;
      placed.push({ x: sx, y: sy });
      seenNames[entry.name] = 1;
      records.push({
        pid: pr.id, pidx: pr.idx, index: ai, site: entry.site,
        name: entry.name, kind: entry.kind,
        x: sx, y: sy, authored: true, snap: snap
      });
    }
    for (var gi = authored.length; gi < SETTLEMENT_MAX_SLOTS; gi++) {
      var legacy = legacyPresentation[gi];
      var name = legacy && typeof legacy.name === 'string' && !seenNames[legacy.name]
        ? legacy.name : null;
      var kind = legacy && (legacy.kind === 'village' || legacy.kind === 'town' ||
        legacy.kind === 'city') ? legacy.kind : 'village';
      if (!name) {
        var h = strHash(pr.id + ':' + gi);
        name = FB.settlementName(pr.culture, h);
        while (seenNames[name]) {
          h = (h * 31 + 7) >>> 0;
          name = FB.settlementName(pr.culture, h);
        }
      }
      seenNames[name] = 1;
      var pt = generatedSitePoint(world, pr, gi, placed);
      /* generatedSitePoint already pushed its pick; swap it for the
         inland-adjusted point so coastal slots keep the same sea margin */
      placed.pop();
      pt = seaMarginSnap(world, pr, pt.x, pt.y, placed);
      placed.push(pt);
      records.push({
        pid: pr.id, pidx: pr.idx, index: gi,
        site: 'generated__' + pr.id + '__' + gi,
        name: name, kind: kind,
        x: pt.x, y: pt.y, authored: false, snap: 0
      });
    }
    return {
      faults: faults,
      records: records,
      authored: forcedCount,
      legacyBase: 2 + (strHash(pr.id) % 2)
    };
  }

  /* Render/hit priority: head settlements first, then authored before
     generated, then stable province/index order. The renderer sweeps this
     list per live kind rank, so the effective priority is kind, then head
     status, then authored status, then province/index — one deterministic
     order shared by label collision and hit ties. */
  function siteRenderCompare(a, b) {
    if ((a.index === 0) !== (b.index === 0)) return a.index === 0 ? -1 : 1;
    if (a.authored !== b.authored) return a.authored ? -1 : 1;
    if (a.pid !== b.pid) return a.pid < b.pid ? -1 : 1;
    return a.index - b.index;
  }

  function beginSiteCompilation(world) {
    world.sites = [];
    world.sitesByProv = {};
    return { world:world, faults:[], provinceAt:0, complete:false };
  }

  function compileSiteBatch(job, batchSize) {
    var world = job.world;
    var end = Math.min(world.provs.length, job.provinceAt + batchSize);
    for (; job.provinceAt < end; job.provinceAt++) {
      var pr = world.provs[job.provinceAt];
      if (pr.wasteland) continue;
      var compiled = compileProvinceSites(world, pr);
      for (var fi = 0; fi < compiled.faults.length; fi++) {
        job.faults.push(compiled.faults[fi]);
      }
      world.sitesByProv[pr.id] = {
        list: compiled.records,
        authored: compiled.authored,
        legacyBase: compiled.legacyBase
      };
      for (var ri = 0; ri < compiled.records.length; ri++) {
        world.sites.push(compiled.records[ri]);
      }
    }
    if (job.provinceAt < world.provs.length) return false;
    world.sitesRender = world.sites.slice().sort(siteRenderCompare);
    job.complete = true;
    return true;
  }

  function compileSites(world) {
    var job = beginSiteCompilation(world);
    while (!compileSiteBatch(job, world.provs.length || 1)) { /* one synchronous pass */ }
    return job.faults;
  }

  /* A wasteland converted during play was skipped by boot compilation. Give it
     the same deterministic generated slot list now — bookmark validation
     forbids authored or legacy presentations on wastelands, so only generated
     slots ever appear here, named in the county's (newly settler) culture. */
  FB.worldCompileSettlements = function (pid) {
    var world = FB.world;
    var pr = world && world.byId ? world.byId[pid] : null;
    if (!pr || pr.wasteland || !world.sitesByProv || world.sitesByProv[pid]) {
      return false;
    }
    var compiled = compileProvinceSites(world, pr);
    world.sitesByProv[pid] = {
      list: compiled.records,
      authored: compiled.authored,
      legacyBase: compiled.legacyBase
    };
    for (var i = 0; i < compiled.records.length; i++) {
      world.sites.push(compiled.records[i]);
    }
    world.sitesRender = world.sites.slice().sort(siteRenderCompare);
    return true;
  };

  /* ================= POLITICAL STATE ================= */

  /* Realm hierarchy: every realm has a rank (1 count, 2 duke, 3 king,
     4 emperor) and a liege (realm id or null for sovereigns).
     state.owner[pid] = SOVEREIGN realm id (map color, war targeting);
     state.holder[pid] = the realm holding the county directly. */

  /* Owner/holder lists change only at the explicit realm-cache invalidation
     boundary. Keep them across ordinary days instead of rescanning the whole
     map whenever any daily system asks for one demesne. Development can move
     independently, so the strength totals retain their once-per-turn cache. */
  let rc = {
    state:null, dirty:true, provs:null, held:null, vassals:null,
    strengthTurn:-1, strength:null
  };
  let rcRevision = 0;
  function rcEnsure(state) {
    if (rc.state === state && !rc.dirty) return;
    rc.state = state; rc.dirty = false;
    rc.provs = {}; rc.held = {}; rc.vassals = {};
    rc.strengthTurn = -1; rc.strength = null;
    for (const pid in state.owner) {
      const o = state.owner[pid];
      (rc.provs[o] = rc.provs[o] || []).push(pid);
      const h = (state.holder && state.holder[pid]) || o;
      (rc.held[h] = rc.held[h] || []).push(pid);
    }
    for (const id in state.realms) {
      const realm = state.realms[id];
      if (!realm || !realm.alive || !realm.liege) continue;
      (rc.vassals[realm.liege] = rc.vassals[realm.liege] || []).push(id);
    }
  }
  function rcStrengthEnsure(state) {
    rcEnsure(state);
    if (rc.strengthTurn === state.turn && rc.strength) return;
    rc.strengthTurn = state.turn;
    rc.strength = {};
    for (const pid in state.owner) {
      const o = state.owner[pid];
      rc.strength[o] = (rc.strength[o] || 0) + (state.dev[pid] || 1);
    }
  }
  FB.invalidateRealmCache = function () {
    FB.militaryInputRevision = (FB.militaryInputRevision || 0) + 1;
    rc.dirty = true;
    rcRevision++;
  };
  /* Unsaved monotonic stamp for derived systems whose inputs change only
     with realm ownership, hierarchy, or development. It lets their daily
     paths retain a repaired snapshot until a real mutation invalidates it. */
  FB.realmStateRevision = function () { return rcRevision; };

  FB.topRealm = function (state, rid) {
    let cur = rid, guard = 0;
    while (cur && state.realms[cur] && state.realms[cur].liege && guard++ < 20) cur = state.realms[cur].liege;
    return cur || rid;
  };

  /* [rid, its liege, ..., the sovereign] */
  FB.liegeChain = function (state, rid) {
    const out = [];
    let cur = rid, guard = 0;
    while (cur && state.realms[cur] && guard++ < 20) { out.push(cur); cur = state.realms[cur].liege; }
    return out;
  };

  /* A lord may raise one servant far; repeatedly enriching the same man in
     one lifetime is another matter. Every successful feudal grant compounds
     the odds of the next by balance.liegeGrantRepeatMult. Purchases, conquest,
     settlement, inheritance, and de jure promotions never call this helper. */
  FB.liegeGrantMultiplier = function (state) {
    const B = FBDATA.balance;
    const mult = B.liegeGrantRepeatMult !== undefined ? B.liegeGrantRepeatMult : 0.2;
    return Math.pow(mult, (state.player && state.player.liegeGrants) || 0);
  };
  FB.liegeGrantChance = function (state, chance) {
    return FB.clamp(chance, 0, 1) * FB.liegeGrantMultiplier(state);
  };
  FB.recordLiegeGrant = function (state) {
    state.player.liegeGrants = (state.player.liegeGrants || 0) + 1;
  };

  /* de jure ids of a county: {duchy, kingdom, empire} */
  FB.dejureOf = function (pid) {
    const pr = FB.world && FB.world.byId[pid];
    if (!pr || !FB.titleLevels.has('duchy', pr.duchy)) return {};
    const d = FBDATA.duchies[pr.duchy];
    const k = d && FBDATA.kingdoms[d.kingdom];
    return { duchy: pr.duchy, kingdom: k ? d.kingdom : null,
      empire: k && FB.titleLevels.has('empire', k.empire) ? k.empire : null };
  };

  /* static de jure county lists, built once */
  let dejureCounties = null;
  FB.duchyCounties = function (did) {
    if (!FB.titleLevels.has('duchy', did)) return [];
    if (!dejureCounties) {
      dejureCounties = {};
      for (const p of FBDATA.provinces) {
        if (p.wasteland || !p.duchy) continue;
        (dejureCounties[p.duchy] = dejureCounties[p.duchy] || []).push(p.id);
      }
    }
    return dejureCounties[did] || [];
  };
  let kingdomCountyLists = {}; // static like dejureCounties; rebuilt per kid on demand
  let aiDejureTotals = null;
  FB.kingdomCounties = function (kid) {
    if (!FB.titleLevels.has('kingdom', kid)) return [];
    if (!kingdomCountyLists[kid]) {
      const out = [];
      for (const did in FBDATA.duchies) {
        if (FBDATA.duchies[did].kingdom === kid) out.push.apply(out, FB.duchyCounties(did));
      }
      kingdomCountyLists[kid] = out;
    }
    return kingdomCountyLists[kid];
  };
  FB.empireKingdoms = function (eid) {
    if (!FB.titleLevels.has('empire', eid)) return [];
    const out = [];
    for (const kid in FBDATA.kingdoms) if (FBDATA.kingdoms[kid].empire === eid) out.push(kid);
    return out;
  };

  FB.resetWorldDataCaches = function () {
    dejureCounties = null;
    kingdomCountyLists = {};
    aiDejureTotals = null;
    rc = {
      state:null, dirty:true, provs:null, held:null, vassals:null,
      strengthTurn:-1, strength:null
    };
    rcRevision++;
    livingMemberCache = new WeakMap();
    consortMemberCache = new WeakMap();
    if (FB.ui && FB.ui.resetLocationSearchCache) FB.ui.resetLocationSearchCache();
  };

  /* Creation stamps the campaign's era, its geography once the bookmark
     declares one, and its default government form from the era. A stamp is
     never replaced, so a later data edit cannot move a running campaign.
     Returns the default form realms take when they declare none. */
  function stampCampaign(state) {
    const bookmark = FB.activeBookmark, eraId = FB.bookmarkEra(bookmark);
    const era = eraId ? FBDATA.eras[eraId] : null;
    if (state.start && state.start.revision === undefined) state.start.revision = bookmark && bookmark.revision || 'baseline';
    if (state.start && state.start.geography === undefined && bookmark && typeof bookmark.geography === 'string') {
      state.start.geography = bookmark.geography;
    }
    if (!state.start || !era) return era ? era.defaultGovernment : null;
    if (state.start.era === undefined) state.start.era = eraId;
    if (state.start.defaultGovernment === undefined) {
      state.start.defaultGovernment = era.defaultGovernment;
    }
    return state.start.defaultGovernment;
  }

  /* Generated names are a display projection, not a title identifier or saved
     translation. Keep name readable for existing consumers, but serialize only
     the naming record and the separately typed de jure claim. */
  FB.bindRealmName = function (state, realm) {
    if (!realm || !realm.nameStyle) return;
    Object.defineProperty(realm, 'name', {
      configurable:true, enumerable:false,
      get:function () {
        const style = realm.nameStyle;
        if (style.kind === 'realm') return FB.T('Realm of {name}', { name:style.place });
        const word = FB.term(state, style.kind, { viewer:null, realm:realm,
          faith:realm.religion, culture:realm.ruler && realm.ruler.culture, form:'title' });
        return FB.T('{style} of {name}', { style:word, name:style.place });
      },
      set:function (name) {
        // A mod can still give a realm a custom proper name without changing its claim.
        delete realm.nameStyle;
        Object.defineProperty(realm, 'name', {
          configurable:true, enumerable:true, writable:true, value:name
        });
      }
    });
  };

  /* Durable messages capture the historical style and its lexicon source.
     Rendering needs neither a live realm nor the campaign that created it. */
  FB.realmNameParam = function (state, realm) {
    if (typeof realm === 'string') {
      const id = realm;
      realm = state && state.realms && state.realms[id];
      if (!realm) return id;
    }
    if (!realm) return '';
    if (!realm.nameStyle) return realm.name;
    const style = realm.nameStyle;
    const snapshot = { realmId:realm.id, kind:style.kind, place:style.place };
    if (style.kind !== 'realm') {
      snapshot.term = FB.lexicon.termSnapshot(state, style.kind, { viewer:null, realm:realm,
        faith:realm.religion, culture:realm.ruler && realm.ruler.culture, form:'title' });
    }
    return { $realmName:snapshot };
  };
  FB.renderRealmNameSnapshot = function (snapshot) {
    if (!snapshot || typeof snapshot.place !== 'string') return '';
    if (snapshot.kind === 'realm') return FB.T('Realm of {name}', { name:snapshot.place });
    return FB.T('{style} of {name}', {
      style:FB.lexicon.renderTermSnapshot(snapshot.term), name:snapshot.place
    });
  };

  FB.setRealmTitle = function (state, realm, kind, id, place) {
    const canonical = FB.titleIds.resolve(kind, id);
    const title = canonical && FB.titleLevels.table(kind)[canonical];
    if (canonical) {
      realm.titleKind = kind;
      realm.titleId = canonical;
    } else {
      delete realm.titleKind;
      delete realm.titleId;
    }
    realm.nameStyle = { kind:kind, place:place || (title && title.name) || id };
    FB.bindRealmName(state, realm);
  };

  /* Only creation/restore interprets legacy English generated names. Normal
     recognition reads the typed claim, even after a custom name or lexicon edit. */
  FB.repairRealmNames = function (state, onlyId) {
    const realms = onlyId ? [state.realms[onlyId]] : state.realms;
    for (const rid in realms) {
      const realm = realms[rid];
      if (!realm) continue;
      if (realm.nameStyle) { FB.bindRealmName(state, realm); continue; }
      const name = realm.name;
      for (const kind of FB.titleLevels.kinds) {
        const prefix = { duchy:'Duchy of ', kingdom:'Kingdom of ', empire:'Empire of ' }[kind];
        if (typeof name !== 'string' || name.indexOf(prefix) !== 0) continue;
        const table = FB.titleLevels.table(kind);
        for (const id in table) {
          if (table[id].name === name.slice(prefix.length)) {
            if (!realm.titleKind && !realm.titleId) FB.setRealmTitle(state, realm, kind, id);
            break;
          }
        }
        break;
      }
    }
  };

  FB.initPolitics = function (state) {
    state.owner = {}; state.dev = {}; state.realms = {}; state.holder = {};
    state.wastelandSettlements = {};
    FB.restoreWastelandSettlements(state);
    const defaultForm = stampCampaign(state);
    if (FB.homeAuthority) FB.homeAuthority.initialize(state);
    if (FB.expeditionPrograms) FB.expeditionPrograms.initializePassagePolicies(state);
    const forms = {};
    // authored realms (kings, emperors, independent dukes, authored vassals)
    for (const r of FBDATA.realms) {
      const cap = FB.world.byId[r.capital];
      state.realms[r.id] = {
        id: r.id, name: r.name, color: r.color, capital: r.capital,
        aggression: r.aggression !== undefined ? r.aggression : 1,
        rank: r.rank || 3, liege: r.liege || null,
        nonTerritorial:r.nonTerritorial === true,
        techTraditions:Array.isArray(r.techTraditions) ? r.techTraditions.slice() : null,
        techSeed:r.techSeed || null,
        religion: r.religion || (cap ? cap.religion : null),
        alive: true,
        ruler: makeRuler(cap ? cap.culture : FB.eraDefaultCulture(state), r.ruler,
          state.date.year, state, r.id),
        war: null, op: 0
      };
      if (r.titleKind && r.titleId) {
        state.realms[r.id].titleKind = r.titleKind;
        state.realms[r.id].titleId = r.titleId;
      }
      forms[r.id] = r.government !== undefined ? r.government : defaultForm;
    }
    // a realm whose form differs from the campaign default keeps a saved row
    if (FB.authoritySeedGovernments) FB.authoritySeedGovernments(state, forms);
    if (FB.publicAdministrationSeed) FB.publicAdministrationSeed(state, FBDATA.realms);
    FB.repairRealmNames(state);
    // sovereignty (map color) = the top of each county's realm chain
    for (const pr of FB.world.provs) {
      if (pr.wasteland) continue;
      state.dev[pr.id] = pr.dev0;
      state.owner[pr.id] = FB.topRealm(state, pr.realm0);
    }
    // each authored realm's government form places its county holders
    for (const r of FBDATA.realms) {
      FB.governments.resolve(forms[r.id]).use.holders.assign(state, r.id);
    }
    FB.invalidateRealmCache();
    FB.initializeRoyalCourts(state, FBDATA.realms);
    // One private stream per polity, so a declared public office moves no other.
    if (FB.governments.support) FBDATA.realms.forEach(function (d) {
      creationDraw(state, d.id, 'support', function () {
        FB.governments.support.initialize(state, [d]);
      });
    });
    FB.ensureReligiousHeads(state);
    FB.ensureDynasticState(state);
    if (FB.authoritySeedCommunities)
      FB.authoritySeedCommunities(state, FBDATA.realms, FBDATA.provinces);
    if (FB.seedRealmTechnologies) FB.seedRealmTechnologies(state);
    if (FB.governmentSelection) FB.governmentSelection.seed(state);
    if (FB.bindPoliticalReligiousHeads) {
      const sources = {}, offices = FB.religiousOffices(state);
      Object.keys(offices).forEach(function (id) {
        const head = offices[id].head;
        const rid = head.succession === 'political_incumbent' &&
          FB.governmentSelection.officeRealmId(state, head.realm);
        if (rid) sources[rid] = true;
      });
      Object.keys(sources).forEach(function (rid) { FB.bindPoliticalReligiousHeads(state, rid, true); });
    }
  };

  /* Group a realm's counties by duchy and hand out titles:
     - the capital duchy is the ruler's own demesne (held directly)
     - each other duchy with 2+ counties gets a duke; the duke holds the
       richest county directly, the rest go to counts under him
     - single-county duchies go to counts directly under the realm */
  function buildVassals(state, rid) {
    const realm = state.realms[rid];
    const byDuchy = {};
    for (const pr of FB.world.provs) {
      if (pr.wasteland || pr.realm0 !== rid) continue;
      if (!pr.duchy) { state.holder[pr.id] = rid; continue; }
      (byDuchy[pr.duchy] = byDuchy[pr.duchy] || []).push(pr);
    }
    const capDuchy = (FB.world.byId[realm.capital] || {}).duchy;
    for (const did in byDuchy) {
      const counties = byDuchy[did];
      counties.sort(function (a, b) { return b.dev0 - a.dev0; }); // richest first = ducal seat
      if (did === capDuchy) {
        for (const pr of counties) state.holder[pr.id] = rid;
      } else if (counties.length >= 2) {
        const dr = FB.makeVassalRealm(state, {
          id: 'd_' + did, titleKind:'duchy', titleId:did, capital: counties[0].id,
          rank: 2, liege: rid, culture: counties[0].culture
        });
        state.holder[counties[0].id] = dr.id;
        for (let i = 1; i < counties.length; i++) {
          const cr = FB.makeVassalRealm(state, {
            id: 'c_' + counties[i].id, titleKind:'county', titleId:counties[i].id,
            titlePlace:counties[i].name,
            capital: counties[i].id, rank: 1, liege: dr.id, culture: counties[i].culture
          });
          state.holder[counties[i].id] = cr.id;
        }
      } else {
        const cr = FB.makeVassalRealm(state, {
          id: 'c_' + counties[0].id, titleKind:'county', titleId:counties[0].id,
          titlePlace:counties[0].name,
          capital: counties[0].id, rank: 1, liege: rid, culture: counties[0].culture
        });
        state.holder[counties[0].id] = cr.id;
      }
    }
  }

  /* Holders strategies place an authored realm's counties at creation.
     feudal_vassals generates dukes and counts beneath the ruler; direct
     leaves every county in the realm's own hand. */
  FB.governments.register('holders', 'feudal_vassals', {
    openingHolders:function (definition, rid, generated) {
      var out = Object.create(null), byDuchy = Object.create(null);
      var realm = definition.realms.find(function (row) { return row && row.id === rid; });
      var capital = definition.provinces.find(function (pr) { return pr && pr.id === realm.capital; });
      definition.provinces.forEach(function (pr) {
        if (!pr || pr.wasteland || pr.realm !== rid) return;
        if (!pr.duchy || capital && pr.duchy === capital.duchy) out[pr.id] = rid;
        else (byDuchy[pr.duchy] || (byDuchy[pr.duchy] = [])).push(pr);
      });
      Object.keys(byDuchy).forEach(function (did) {
        var counties = byDuchy[did].slice().sort(function (a, b) { return b.dev - a.dev; });
        counties.forEach(function (pr, index) {
          out[pr.id] = counties.length >= 2 && index === 0 ? 'd_' + did : 'c_' + pr.id;
          if (generated) generated[out[pr.id]]={id:out[pr.id],capital:pr.id,
            liege:counties.length >= 2 && index > 0 ? 'd_' + did : rid};
        });
      });
      return out;
    },
    assign:function (state, rid) { buildVassals(state, rid); }
  });
  FB.governments.register('holders', 'direct', {
    openingHolders:function (definition, rid) {
      var out = Object.create(null);
      definition.provinces.forEach(function (pr) { if (pr && !pr.wasteland && pr.realm === rid) out[pr.id] = rid; });
      return out;
    },
    assign:function (state, rid) {
      for (const pr of FB.world.provs) {
        if (!pr.wasteland && pr.realm0 === rid) state.holder[pr.id] = rid;
      }
    }
  });

  /* spawn a sub-realm (generated duke/count, or a player-granted county) */
  FB.makeVassalRealm = function (state, opts) {
    const top = FB.topRealm(state, opts.liege);
    const capitalProvince = FB.world.byId[opts.capital] || {};
    const localIdentity = FB.countyDominantCommunity
      ? FB.countyDominantCommunity(state, opts.capital) : null;
    const culture = opts.culture ||
      (localIdentity && localIdentity.culture) || capitalProvince.culture ||
      FB.eraDefaultCulture(state);
    const r = {
      id: opts.id, name: opts.name,
      color: shade(state.realms[top] ? state.realms[top].color : '#888888', opts.id),
      capital: opts.capital, aggression: 0, rank: opts.rank || 1, liege: opts.liege,
      religion:opts.religion ||
        (localIdentity && localIdentity.religion) ||
        capitalProvince.religion || null,
      alive: true, ruler: makeRuler(culture, null,
        state.date && state.date.year, state, opts.id), war: null,
      op: 0, generated: true,
      // the house's standing at its liege's court
      favor: creationDraw(state, opts.id, 'favor', function () { return FB.ri(-15, 15); })
    };
    state.realms[r.id] = r;
    if (opts.titleKind) FB.setRealmTitle(state, r, opts.titleKind, opts.titleId, opts.titlePlace);
    else if (opts.nameStyle) {
      r.nameStyle = { kind:opts.nameStyle.kind, place:opts.nameStyle.place };
      FB.bindRealmName(state, r);
    }
    if (!opts.titleKind && opts.claimKind && opts.claimId) {
      r.titleKind = opts.claimKind; r.titleId = opts.claimId;
    }
    if (FB.treasuryCreateFromCounties) FB.treasuryCreateFromCounties(state, r.id, [opts.capital]);
    if (state.date) FB.ensureRealmSuccession(state, r.id);
    FB.invalidateRealmCache();
    return r;
  };

  /* A local remnant or a victorious uprising can found an authored court.
     The caller supplies only counties already eligible for that outcome;
     this transaction grants no host, conquest, conversion or player land. */
  FB.foundPolity = function (state, definition, counties, formerRealmId) {
    const source = state.realms[formerRealmId];
    if (!definition || !source || !source.alive || formerRealmId === 'player' ||
        !definition.id || state.realms[definition.id] || !Array.isArray(counties) ||
        !counties.length || counties.indexOf(definition.capital) < 0 ||
        !definition.ruler || !FBDATA.cultures[definition.ruler.culture] ||
        !FBDATA.religions[definition.religion] ||
        !FBDATA.governmentForms[definition.government] ||
        counties.some(function (pid, i) {
          const pr = FB.world.byId[pid], holder = state.holder[pid];
          return !pr || pr.wasteland || counties.indexOf(pid) !== i ||
            state.owner[pid] !== formerRealmId || holder === 'player' ||
            FB.liegeChain(state, holder).indexOf('player') >= 0;
        })) return null;
    const r = {
      id:definition.id, name:definition.name, color:definition.color,
      capital:definition.capital, aggression:definition.aggression,
      rank:definition.rank, liege:null, religion:definition.religion,
      alive:true, ruler:makeRuler(definition.ruler.culture, definition.ruler,
        state.date.year, state), war:null, op:0
    };
    state.realms[r.id] = r;
    FB.invalidateRealmCache();
    FB.authoritySetGovernment(state, r.id, definition.government);
    if (FB.treasuryCreateFromCounties) FB.treasuryCreateFromCounties(state, r.id, counties);
    if (FB.mergeRealmTech) FB.mergeRealmTech(state, r.id, formerRealmId);
    counties.forEach(function (pid) { FB.transferProvince(state, pid, r.id); });
    FB.ensureRealmCourt(state, r.id);
    return r;
  };

  /* small deterministic color variation for generated vassals */
  function shade(hex, key) {
    const n = parseInt(hex.slice(1), 16);
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) & 0xffff;
    const f = 0.86 + (h % 5) * 0.07;
    const c = function (v) { return Math.max(0, Math.min(255, Math.round(v * f))); };
    return '#' + ((1 << 24) + (c((n >> 16) & 255) << 16) + (c((n >> 8) & 255) << 8) + c(n & 255)).toString(16).slice(1);
  }

  /* Compatibility alias for older engine callers and bundled extensions.
     Runtime mod application refreshes it when the data-backed pool changes. */
  FB.RULER_TRAITS = FBDATA.rulerTraits;

  /* At world creation each realm draws on its own stream, so a ruler that is
     declared, generated, added or removed moves no other realm. A realm
     founded later in play keeps the shared stream: its id may have lived
     before, and a second founding must not repeat the first one's people. */
  function creationDraw(state, rid, key, fn) {
    return rid && state && state.turn === 0 && (!state.player || !state.player.charId)
      ? FB.withSeed(courtScope(state, rid, key), fn) : fn();
  }

  // rid is passed only for a realm that world creation can make.
  function makeRuler(culture, authored, year, state, rid) {
    return creationDraw(state, rid, 'ruler', function () {
      return rulerProfile(culture, authored, year, state);
    });
  }

  function rulerProfile(culture, authored, year, state) {
    if (authored) {
      const profile = {
        name: authored.generated === true
          ? FB.randomName(authored.culture, authored.sex, null, state) : authored.name,
        sex: authored.sex,
        culture: authored.culture,
        born: authored.born,
        age: Math.max(0, (year || (FB.activeBookmark && FB.activeBookmark.date.year) || 867) - authored.born),
        mar: authored.mar,
        trait: authored.trait,
        generation: 1
      };
      if (authored.generated === true) profile.generated = true;
      return profile;
    }
    const age = FB.ri(20, 55);
    return {
      name: FB.randomName(culture, 'm', null, state),
      sex: 'm',
      culture: culture,
      born: year === undefined ? undefined : year - age,
      age: age,
      mar: FB.ri(2, 14),
      trait: FB.pick(FBDATA.rulerTraits),
      generation: 1
    };
  }

  /* ================= DYNASTIC REALMS & ALLIANCES =================
     Every realm keeps a compact family tree of lightweight members. The living
     court on top of that tree is materialized as ordinary characters so a
     realm opens on a face and a full card rather than a crest and one line;
     the member id remains the durable succession identity, and it is what
     survives a death. Eager for the living, compact for the dead: see
     docs/designs/characters.md. */

  /* How much of each court exists as a full character from world creation.
     'ruler'  - the ruler only (~450 records; the kin walk stays near today's)
     'court'  - ruler, adult consort and heirs (~2,500 records, map-bound rather than
                campaign-length-bound, and roughly 1.1-1.4 MB of save)
     Both settings show a real face and card for every living ruler; 'court'
     also keeps adult consorts and heirs persistent before a player opens them.
     Everything below reads this one constant, so re-tuning after profiling on
     a real device is a one-line change rather than a rewrite. */
  const COURT_EAGERNESS = 'court';

  /* charId -> realmId for reigning rulers. Derived, never serialized: it is
     rebuilt by FB.ensureDynasticState on a new game and on every load. Hanging
     it on state would write thousands of entries of pure derived data into
     every save, since S.serialize dumps state wholesale. It is a cache, not
     the truth - every hit is verified against the succession record before it
     is trusted, because a stale entry would let the player's mortality loop
     kill a ruler the realm simulation believes is alive. */
  let rulerIndex = Object.create(null);
  /* Which state the index was built for. Only a complete index may answer a
     miss without a scan, and completeness is a property of one world: a fresh
     game or a load hands over a different state object, and until that world
     has been indexed every lookup falls back to the scan it always did. */
  let rulerIndexState = null;
  /* A realm's succession tree keeps every dead generation for genealogy, but
     the annual court roll only needs the handful of members still alive.
     Keep that frontier derived and in memory: load/new-game repair and every
     succession mutation already perform the authoritative full-tree walk.
     This avoids rereading centuries of tombstones several times each Spring
     without adding redundant arrays to the serialized save. */
  let livingMemberCache = new WeakMap();
  let consortMemberCache = new WeakMap();

  function cachedLivingMemberIds(succession) {
    if (!succession || !succession.members) return null;
    const record = livingMemberCache.get(succession);
    if (!record || record.members !== succession.members) return null;
    for (let i = 0; i < record.ids.length; i++) {
      const member = succession.members[record.ids[i]];
      if (!member || member.alive === false) {
        livingMemberCache.delete(succession);
        return null;
      }
    }
    return record.ids;
  }

  function rememberLivingMembers(succession, ids) {
    if (!succession || !succession.members) return;
    livingMemberCache.set(succession, {
      members:succession.members,
      ids:ids.slice()
    });
  }

  function addLivingMember(succession, member) {
    const ids = cachedLivingMemberIds(succession);
    if (!ids || !member || member.alive === false ||
        ids.indexOf(member.id) >= 0) return;
    ids.push(member.id);
  }

  function removeLivingMember(succession, memberId) {
    const ids = cachedLivingMemberIds(succession);
    if (!ids) return;
    const at = ids.indexOf(memberId);
    if (at >= 0) ids.splice(at, 1);
  }

  function rememberConsortMember(succession, generation, member) {
    if (!succession || !succession.members) return;
    consortMemberCache.set(succession, {
      members:succession.members,
      generation:generation,
      memberId:member ? member.id : null
    });
  }

  function indexRuler(charId, rid) {
    if (charId && rid) rulerIndex[charId] = rid;
  }
  function dropRulerIndex(charId) {
    if (charId) delete rulerIndex[charId];
  }
  /* events.js closes the index entry from the one true death path. */
  FB.dropRulerIndexEntry = dropRulerIndex;

  FB.rebuildRulerIndex = function (state) {
    rulerIndex = Object.create(null);
    rulerIndexState = state || null;
    if (!state || !state.realms) return rulerIndex;
    for (const rid in state.realms) {
      const r = state.realms[rid];
      if (!r || !r.alive || rid === 'player') continue;
      const s = r.succession;
      const m = s && s.rulerMemberId && s.members && s.members[s.rulerMemberId];
      if (m && m.charId) rulerIndex[m.charId] = rid;
    }
    return rulerIndex;
  };

  function royalMemberSort(a, b) {
    if (a.sex !== b.sex) return a.sex === 'm' ? -1 : 1;
    return ((Number(a.born) || 0) - (Number(b.born) || 0)) ||
      String(a.id).localeCompare(String(b.id));
  }

  function realmsFaithCompatible(state, firstRealmId, secondRealmId) {
    const first = FB.realmReligionId(state, firstRealmId);
    const second = FB.realmReligionId(state, secondRealmId);
    if (!first || !second) return false;
    const firstView = FB.faithRelation(state, first, second);
    const secondView = FB.faithRelation(state, second, first);
    return firstView !== 'hostile' && firstView !== 'foreign' &&
      secondView !== 'hostile' && secondView !== 'foreign';
  }

  /* Compatibility facade for callers that still need the four historical
     visual/balance families; social rules use the relation graph above. */
  function realmFaithGroup(state, rid) {
    const religionId = FB.realmReligionId(state, rid);
    return religionId ? FB.faithGroup(religionId, state) : null;
  }
  FB.realmFaithGroup = realmFaithGroup;

  FB.religiousHeadBalance = function (key, fallback) {
    const value = FBDATA.balance[key];
    return value !== undefined ? value : fallback;
  };

  FB.realmReligionId = function (state, rid) {
    if (!state || !rid) return null;
    if (rid === 'player') {
      const playerRealm = state.realms && state.realms.player;
      if (playerRealm && playerRealm.religion) return playerRealm.religion;
      const c = state.chars && state.chars[state.player.charId];
      return c ? c.religion : null;
    }
    const r = state.realms[rid];
    if (r && r.religion) return r.religion;
    /* Legacy fallback only. Realm faith is political saved state and must not
       begin following later demographic changes at its capital. */
    const pr = r && FB.world.byId[r.capital];
    return pr ? pr.religion : null;
  };

  FB.adjustReligionRealmOpinions = function (state, religionId, amount) {
    if (!state || !FB.adjustStanding) return;
    for (const rid in state.realms) {
      const realm = state.realms[rid];
      if (rid === 'player' || !realm || !realm.alive) continue;
      if (FB.faithInFold(state, FB.realmReligionId(state, rid), religionId)) {
        FB.adjustStanding(state, { kind:'realm', id:rid }, amount,
          'religion:realm_wide');
      }
    }
  };

  /* Return the active office's same-faith war policy when a target belongs
     to that office's temporal realm. An independent head protects its whole
     sovereign realm; a vassal head protects only its own subtree. */
  FB.sameFaithHeadWarPolicy = function (
      state, attackerReligionId, defenderRealmId, pid, readOnly) {
    const rel = FB.religionOf(attackerReligionId, state);
    const policy = rel && rel.head && rel.head.sameFaithWar;
    if (!policy || policy === 'ordinary' || rel.head.holderKind === 'character') return null;
    const head = readOnly && FB.religiousHeadSnapshot
      ? FB.religiousHeadSnapshot(state, attackerReligionId)
      : FB.religiousHeadOf(state, attackerReligionId);
    if (!head || !defenderRealmId) return null;
    if (defenderRealmId === head.id) return policy;
    const defenderTop = FB.topRealm(state, defenderRealmId);
    const headTop = FB.topRealm(state, head.id);
    if (head.id === headTop && defenderTop === headTop) return policy;
    if (pid && defenderTop === headTop &&
        FB.realmTerritory(state, head.id).indexOf(pid) >= 0) {
      return policy;
    }
    return null;
  };

  FB.playerExcommunicated = function (state) {
    if (!FB.systemEnabled(state, 'excommunication')) return false;
    const c = state && state.chars && state.chars[state.player.charId];
    if (c && FB.faithHasSystem(c.religion, 'papacy', state) && FB.papacyState(state, c.religion) &&
        FB.playerExcommunicatedBy) {
      return !!FB.playerExcommunicatedBy(state);
    }
    return FB.traitMechanic(c, 'excommunication') > 0;
  };

  FB.applySacrilegiousWarConsequences = function (state, religionId) {
    const B = FBDATA.balance;
    const c = state && state.chars && state.chars[state.player.charId];
    if (!state || !c) return false;
    state.player.piety = Math.max(0, state.player.piety *
      (B.religiousHeadWarPietyRetained !== undefined
        ? B.religiousHeadWarPietyRetained : 0));
    const opinionLoss = B.religiousHeadWarOpinion !== undefined
      ? B.religiousHeadWarOpinion : -40;
    const papalFaith = FB.faithHasSystem(religionId, 'papacy', state);
    if (papalFaith && FB.adjustPapalSupporterOpinions) {
      const recognized = FB.papalObedienceForCharacter &&
        FB.papalObedienceForCharacter(state, c);
      FB.adjustPapalSupporterOpinions(state, recognized, opinionLoss);
    } else {
      FB.adjustReligionRealmOpinions(state, religionId, opinionLoss);
    }
    if (papalFaith && FB.addPapalGround) {
      const obedienceId = FB.papalObedienceForCharacter &&
        FB.papalObedienceForCharacter(state, c);
      FB.addPapalGround(state, c, 'attack_pope', obedienceId);
    }
    if (FB.systemEnabled(state, 'excommunication', { character:c })) FB.addTrait(c, 'excommunicated', state);
    if (papalFaith && FB.ensureLegacyPapalSentence) {
      FB.ensureLegacyPapalSentence(state);
    }
    FB.news(state, FB.systemEnabled(state, 'excommunication', { character:c })
      ? FB.msg('news.religion.sacrilegious_war',
      '⛓ The faithful condemn your attack upon {realm}. Your piety is forfeit, and you are excommunicated.', {
        realm:FB.realmNameParam(state, FB.religiousHeadOf(state, religionId))
      }) : FB.msg('news.religion.sacrilegious_war_unsanctioned',
        'The faithful condemn your attack upon {realm}. Your piety is forfeit.', {
          realm:FB.realmNameParam(state, FB.religiousHeadOf(state, religionId))
        }));
    return true;
  };

  FB.canSeekAbsolution = function (state) {
    const religionId = FB.playerHeadFaith(state);
    const meta = FB.faithExists(religionId, state) && FB.religionOf(religionId, state).head;
    if (!meta || meta.absolution === null || (!meta.absolution &&
        !FB.faithValue(state, religionId, 'systems.papacy').value)) return false;
    if (FB.faithHasSystem(religionId, 'papacy', state) && FB.papalAbsolutionStatus) {
      return !!FB.papalAbsolutionStatus(
        state, state.player.charId
      ).ready;
    }
    if (!FB.playerExcommunicated(state) || state.player.war) return false;
    if (!FB.religiousHeadOf(state, religionId)) return false;
    if (state.player.gold < FB.religiousHeadRuleBalance(state, religionId, 'head.absolution.gold', 'religiousHeadAbsolutionGold', 100)) {
      return false;
    }
    if (state.player.piety < FB.religiousHeadRuleBalance(state, religionId, 'head.absolution.piety', 'religiousHeadAbsolutionPiety', 100)) {
      return false;
    }
    return true;
  };

  FB.seekAbsolution = function (state) {
    const religionId = FB.playerHeadFaith(state);
    if (!FB.canSeekAbsolution(state)) return false;
    if (FB.faithHasSystem(religionId, 'papacy', state) && FB.papalAbsolve) return FB.papalAbsolve(state, state.player.charId);
    const c = state.chars[state.player.charId];
    const gold = FB.religiousHeadRuleBalance(state, religionId, 'head.absolution.gold', 'religiousHeadAbsolutionGold', 100);
    const piety = FB.religiousHeadRuleBalance(state, religionId, 'head.absolution.piety', 'religiousHeadAbsolutionPiety', 100);
    state.player.gold -= gold;
    state.player.piety -= piety;
    FB.removeTrait(c, 'excommunicated');
    FB.adjustReligionRealmOpinions(state, religionId,
      FB.religiousHeadRuleBalance(state, religionId, 'head.absolution.opinion', 'religiousHeadAbsolutionOpinion', 20));
    FB.news(state, FB.msg('news.religion.absolution',
      '🕊 {title} grants you absolution. The sentence of excommunication is lifted.', {
        title:FB.dataParam('religion', religionId, 'head.title')
      }));
    return true;
  };

  function activeBookmarkRealmDefinition(state, rid) {
    var bookmark = state && state.start && FB.bookmark
      ? FB.campaignBookmark(state) : FB.activeBookmark;
    var realms = bookmark && bookmark.realms || [];
    for (var i = 0; i < realms.length; i++) if (realms[i].id === rid) return realms[i];
    return null;
  }

  function realmControlsClaimCounties(state, rid, sets) {
    if (!Array.isArray(sets)) return false;
    var top = FB.topRealm(state, rid);
    for (var i = 0; i < sets.length; i++) {
      var set = sets[i];
      if (!Array.isArray(set) || !set.length) continue;
      var controls = true;
      for (var j = 0; j < set.length; j++) {
        if (!FB.world.byId[set[j]] || state.owner[set[j]] !== top) {
          controls = false;
          break;
        }
      }
      if (controls) return true;
    }
    return false;
  }

  /* The sovereigns for whom realmControlsClaimCounties is true: whoever owns
     every county of at least one set. */
  function claimCountyOwners(state, sets) {
    var owners = Object.create(null);
    if (!Array.isArray(sets)) return owners;
    for (var i = 0; i < sets.length; i++) {
      var set = sets[i], owner = Array.isArray(set) && set.length ? state.owner[set[0]] : null;
      if (owner && !owners[owner] && set.every(function (pid) {
        return FB.world.byId[pid] && state.owner[pid] === owner;
      })) owners[owner] = true;
    }
    return owners;
  }

  FB.controlsReligiousHeadClaim = function (state, religionId, rid) {
    const rel = FB.religionOf(religionId, state);
    return !!(rel && rel.head &&
      realmControlsClaimCounties(state, rid, rel.head.claimCounties));
  };

  FB.canRestoreReligiousHead = function (state, religionId, controllerId) {
    const rel = FB.religionOf(religionId, state);
    const meta = rel && rel.head;
    const vacancy = FB.religiousHeadVacancy(state, religionId);
    const seatId = FB.religiousHeadSeat(state, religionId);
    if (!state || !meta || ((FB.religiousHeads.forFaith(state, religionId) || {}).recover || meta.recovery) !== 'grant_seat' || !seatId || !vacancy) {
      return false;
    }
    const canonicalId = FB.religiousHeadDefaultRealm(state, religionId);
    const definition = canonicalId && activeBookmarkRealmDefinition(state, canonicalId);
    if (!definition || !FB.world.byId[seatId] ||
        (state.realms[canonicalId] && state.realms[canonicalId].alive)) {
      return false;
    }
    if (state.owner[seatId] !== FB.topRealm(state, controllerId)) return false;
    if (!FB.faithInFold(state, FB.realmReligionId(state, controllerId), religionId)) return false;
    if (controllerId === 'player') {
      return FB.isPlayerSovereign(state) &&
        state.holder[seatId] === 'player' &&
        state.player.provs.indexOf(seatId) >= 0 &&
        state.player.provs.length >= 2;
    }
    const controller = state.realms[controllerId];
    return !!(controller && controller.alive && !controller.liege &&
      FB.realmProvinces(state, controllerId).length >= 2);
  };

  FB.restoreReligiousHead = function (state, religionId, controllerId) {
    if (!FB.canRestoreReligiousHead(state, religionId, controllerId)) return false;
    const meta = FB.religionOf(religionId, state).head;
    const seatId = FB.religiousHeadSeat(state, religionId);
    const canonicalId = FB.religiousHeadDefaultRealm(state, religionId);
    const definition = activeBookmarkRealmDefinition(state, canonicalId);
    const seat = FB.world.byId[seatId];
    const controller = state.realms[controllerId];
    const controllerName = controller ? FB.realmNameParam(state, controller) : controllerId;
    const controllerSovereign = FB.topRealm(state, controllerId);
    const restored = {
      id:canonicalId,
      name:definition.name,
      color:definition.color,
      capital:seatId,
      aggression:definition.aggression !== undefined ? definition.aggression : 0,
      rank:meta.restoredRank || 3,
      liege:null,
      techTraditions:Array.isArray(definition.techTraditions)
        ? definition.techTraditions.slice() : null,
      techSeed:definition.techSeed || null,
      religion:religionId,
      alive:true,
      ruler:makeRuler(FB.countyCulture
        ? FB.countyCulture(state, seatId) : seat.culture,
        null, state.date.year, state),
      war:null,
      op:0
    };
    state.realms[canonicalId] = restored;
    if (FB.treasuryCreateFromCounties) FB.treasuryCreateFromCounties(state, canonicalId, [seatId]);
    if (FB.mergeRealmTech && controllerSovereign) {
      FB.mergeRealmTech(state, canonicalId, controllerSovereign);
    }
    FB.ensureRealmSuccession(state, canonicalId);
    FB.transferProvince(state, seatId, canonicalId);
    if (!FB.assignReligiousHead(state, religionId, canonicalId)) return false;
    if (FB.papacyReligiousHeadRestored) {
      FB.papacyReligiousHeadRestored(state, religionId, canonicalId);
    }
    if (controllerId === 'player') {
      state.player.piety += FB.religiousHeadBalance('religiousHeadRestorePiety', 200);
      state.player.prestige += FB.religiousHeadBalance('religiousHeadRestorePrestige', 150);
      FB.adjustReligionRealmOpinions(state, religionId,
        FB.religiousHeadBalance('religiousHeadRestoreOpinion', 15));
      FB.removeTrait(state.chars[state.player.charId], 'excommunicated');
      FB.news(state, FB.msg('news.religion.head_restored_player',
        '⛪ You grant {seat} to the restored {realm}. {ruler} is chosen {title}.', {
          seat:seat.name,
          realm:FB.realmNameParam(state, restored),
          ruler:restored.ruler.name,
          title:FB.dataParam('religion', religionId, 'head.title')
        }));
    } else {
      FB.news(state, FB.msg('news.religion.head_restored_ai',
        '⛪ {controller} grants {seat} to the restored {realm}. {ruler} is chosen {title}.', {
          controller:controllerName,
          seat:seat.name,
          realm:FB.realmNameParam(state, restored),
          ruler:restored.ruler.name,
          title:FB.dataParam('religion', religionId, 'head.title')
        }));
    }
    return true;
  };

  FB.canClaimReligiousHead = function (state, religionId, rid) {
    return canClaimReligiousHead(state, religionId, rid);
  };
  function canClaimReligiousHead(state, religionId, rid, knownVacancy) {
    const rel = FB.religionOf(religionId, state);
    const meta = rel && rel.head;
    const realm = state && state.realms && state.realms[rid];
    if (!meta || ((FB.religiousHeads.forFaith(state, religionId) || {}).recover || meta.recovery) !== 'claim' ||
        !realm || !realm.alive || realm.liege ||
        (knownVacancy === undefined ? !FB.religiousHeadVacancy(state, religionId) : !knownVacancy) ||
        !(FB.religiousHeadHolderEligible &&
          FB.religiousHeadHolderEligible(state, religionId, rid)) ||
        !FB.faithInFold(state, FB.realmReligionId(state, rid), religionId) ||
        !FB.controlsReligiousHeadClaim(state, religionId, rid)) {
      return false;
    }
    if (rid !== 'player') {
      return FB.realmRank.isRoyal(realm, state) &&
        FB.realmProvinces(state, rid).length >=
          FB.religiousHeadRuleBalance(state, religionId, 'head.claim.minRealm', 'religiousHeadClaimMinRealm', 6);
    }
    return FB.isPlayerSovereign(state) && FB.station.isRoyal(state.player, state) &&
      state.player.prestige >= FB.religiousHeadRuleBalance(state, religionId, 'head.claim.prestige', 'religiousHeadClaimPrestige', 500) &&
      state.player.piety >= FB.religiousHeadRuleBalance(state, religionId, 'head.claim.piety', 'religiousHeadClaimPiety', 300) &&
      (state.player.provs ? state.player.provs.length : 0) >=
        FB.religiousHeadRuleBalance(state, religionId, 'head.claim.minRealm', 'religiousHeadClaimMinRealm', 6);
  };

  FB.claimReligiousHead = function (state, religionId, rid) {
    if (!FB.canClaimReligiousHead(state, religionId, rid)) return false;
    const realm = state.realms[rid];
    if (rid === 'player') {
      state.player.piety -= FB.religiousHeadRuleBalance(state, religionId, 'head.claim.piety', 'religiousHeadClaimPiety', 300);
    }
    if (!FB.assignReligiousHead(state, religionId, rid)) return false;
    if (rid === 'player') {
      FB.news(state, FB.msg('news.religion.head_claimed_player',
        '☪ You claim the office of {title} for your realm.', {
          title:FB.dataParam('religion', religionId, 'head.title')
        }));
    } else {
      FB.news(state, FB.msg('news.religion.head_claimed_ai',
        '☪ {realm} claims the vacant office of {title}.', {
          realm:FB.realmNameParam(state, realm),
          title:FB.dataParam('religion', religionId, 'head.title')
        }));
    }
    return true;
  };

  /* Daily recovery begins only after the saved vacancy has lasted a full
     year. Player opportunities remain explicit deeds; AI choices are stable. */
  FB.religiousHeadRecoveryTick = function (state) {
    const wait = FB.religiousHeadBalance('religiousHeadVacancyDays', 360);
    /* New games and loads already normalize the office table. Until an
       actual saved vacancy reaches its due turn, the full faith/realm repair
       cannot produce a recovery and need not run on every skipped day. */
    const savedVacancies = state && state.religiousHeadVacancies;
    if (savedVacancies && typeof savedVacancies === 'object' &&
        !Array.isArray(savedVacancies)) {
      let recoveryDue = false;
      for (const officeId in savedVacancies) {
        if (!Object.prototype.hasOwnProperty.call(savedVacancies, officeId)) continue;
        const vacancy = savedVacancies[officeId];
        if (vacancy && isFinite(vacancy.turn) &&
            state.turn - vacancy.turn >= wait) {
          recoveryDue = true;
          break;
        }
      }
      if (!recoveryDue) return;
    }
    FB.ensureReligiousHeads(state);
    const religionIds = FB.religionIds(state, false);
    for (let religionIndex = 0; religionIndex < religionIds.length; religionIndex++) {
      const religionId = religionIds[religionIndex];
      /* read the vacancy straight from the heads map: ensureReligiousHeads
         already ran above, and FB.religiousHeadVacancy would re-run the whole
         office-table repair once per religion per day */
      const officeId = FB.faithOfficeId(religionId, state);
      const vacancy = officeId && state.religiousHeads[officeId] === null
        ? (state.religiousHeadVacancies[officeId] || null) : null;
      if (!vacancy || state.turn - vacancy.turn < wait) continue;
      const rel = FB.religionOf(religionId, state);
      const meta = rel && rel.head;
      if (!meta) continue;
      const source = FB.faithValue(state, religionId, 'head.officeId').sourceId;
      if (source && source !== religionId) continue;
      const strategy = FB.religiousHeads.forFaith(state, religionId);
      const recovery = strategy && strategy.recover || meta.recovery;
      if (recovery === 'grant_seat') {
        const controllerId = state.owner[FB.religiousHeadSeat(state, religionId)];
        if (controllerId && controllerId !== 'player' &&
            FB.canRestoreReligiousHead(state, religionId, controllerId)) {
          FB.restoreReligiousHead(state, religionId, controllerId);
        }
      } else if (recovery === 'claim') {
        // Hardly any realm holds the counties of the claim, so ask that first.
        const candidates = [], owners = claimCountyOwners(state, meta.claimCounties);
        for (const rid in owners) {
          if (rid !== 'player' && state.realms[rid] && state.realms[rid].alive &&
              !state.realms[rid].liege && FB.realmRank.isRoyal(state.realms[rid], state) &&
              FB.faithInFold(state, FB.realmReligionId(state, rid), religionId) &&
              canClaimReligiousHead(state, religionId, rid, vacancy)) {
            candidates.push(rid);
          }
        }
        candidates.sort(function (a, b) {
          const ar = state.realms[a], br = state.realms[b];
          return (br.rank - ar.rank) ||
            (FB.realmStrength(state, b) - FB.realmStrength(state, a)) ||
            (a < b ? -1 : a > b ? 1 : 0);
        });
        if (candidates.length) FB.succeedReligiousHead(state, religionId, { holderId:candidates[0] });
      } else {
        FB.succeedReligiousHead(state, religionId, { formerHolder:vacancy.formerHolder });
      }
    }
  };

  /* Court generation runs on a private stream keyed by stored identifiers
     only - the world seed, the realm, the ruler generation, the member - so
     one world seed always produces the same courts and creating them never
     perturbs the shared world stream. Nothing about call order, wall time, or
     map-iteration position may enter this string: that is what makes a court
     the same whether it was built at world creation, at a player's first
     visit, or on the load of an older save. See docs/designs/seeds.md.

     The world seed and bookmark, not the whole start code: state.seed stores
     SEED-BOOKMARK-SCENARIO-PROVINCE-SEX-NAME, and two players who share a
     world seed are promised the same political world whatever scenario,
     province, sex or name they then pick - so a court must not vary with
     them. The world seed is normalized to A-Z0-9 and holds no dash. */
  function courtWorldKey(state) {
    const code = String((state && state.seed) || '');
    const bookmark = (state && state.start && state.start.id) || '867';
    return code.split('-')[0] + '|' + bookmark;
  }

  function courtScope(state, rid, key) {
    return 'court|' + courtWorldKey(state) + '|' + rid + '|' + key;
  }

  function isPapalTerritorialRealm(state, rid) {
    if (FB.papacyTerritorialRealm) {
      return FB.papacyTerritorialRealm(state, rid);
    }
    return !!(state && state.religiousHeads &&
      Object.keys(FB.religiousOffices(state)).some(function (id) {
        return FB.religiousOffices(state)[id].head.succession === 'papal_election' &&
          state.religiousHeads[id] === rid;
      }));
  }

  /* A court character's id is derived from its succession member rather than
     drawn from FB.uid, so eager and on-demand materialization agree on one
     identity. Member ids always begin with 'royal_'; the 'ro_' prefix cannot
     collide with the 'c<n>' sequence FB.uid hands out. */
  function courtCharId(memberId) {
    const id = String(memberId || '');
    return 'ro_' + (id.indexOf('royal_') === 0 ? id.slice(6) : id);
  }
  FB.courtCharacterId = courtCharId;

  function courtMemberId(realm, key) {
    return 'royal_' + realm.id + '_' + String(key || 'member')
      .replace(/[^A-Za-z0-9_-]/g, '_');
  }
  /* Pure original identity, including generated opening holders. This never
     materializes a current incumbent or substitutes a successor. */
  FB.openingRulerCharacterId = function (definition) {
    var generation=definition.ruler && definition.ruler.generation || 1;
    return courtCharId(courtMemberId(definition,definition.royalCourt ? 'authored_ruler' : 'g'+generation+'_ruler'));
  };

  /* The declared people of a court who belong to its house: the founder, the
     ruler, the line between them, their full siblings and everyone who
     descends from these through fathers. A person who came by marriage, a
     child of a daughter and an official who stands at court are not in it.
     Without a founder above the ruler, the oldest recorded forefather counts
     as one. A member that links to another court is known here by id only. */
  FB.royalCourtHouse = function (court) {
    const people = Object.create(null), inHouse = Object.create(null);
    for (const person of court.members) people[person.id] = person;
    people.ruler = { fatherId:court.rulerFatherId, motherId:court.rulerMotherId,
      siblingIds:court.rulerSiblingIds };
    function add(id) {
      const m = people[id];
      if (!m || inHouse[id]) return;
      inHouse[id] = true;
      for (const key in people) {
        const p = people[key];
        if (p.fatherId ? p.fatherId === id : id === COURT_RULER && p.motherId === id) add(key);
        else if ((m.fatherId || m.motherId) && p.fatherId === m.fatherId && p.motherId === m.motherId) add(key);
      }
      for (const siblingId of m.siblingIds || []) {
        const p = people[siblingId];
        if (p && (!p.fatherId || p.fatherId === m.fatherId)) add(siblingId);
      }
    }
    /* the people from the ruler up to the founder, through either parent */
    function line(id, seen) {
      if (!id || !people[id] || seen[id]) return null;
      if (id === court.founderId) return [id];
      seen[id] = true;
      const above = line(people[id].fatherId, seen) || line(people[id].motherId, seen);
      return above && above.concat(id);
    }
    let path = line(COURT_RULER, {});
    if (!path) {
      path = [];
      const climb = function (from) {
        for (let id = from; id && people[id] && path.indexOf(id) < 0; id = people[id].fatherId) path.push(id);
      };
      climb(COURT_RULER);
      if (court.founderId) path.push(court.founderId);
      /* A ruler without recorded parents whose children have a father here
         holds the crown of that marriage, as Irene did: the house is his. */
      else if (!court.rulerFatherId && !court.rulerMotherId) for (const id in people) {
        if (people[id].motherId === COURT_RULER && people[id].fatherId) climb(people[id].fatherId);
      }
    }
    path.forEach(add);
    return inHouse;
  };

  /* The house of a court member. An authored member without one has none;
     a generated person is named after the seat of the realm. */
  function memberHouse(r, m) {
    return m.dyn || (m.localId ? null : realmSeatHouse(r));
  }
  /* Hugh of Toulouse, for a realm called Toulouse or the Kingdom of Toulouse.
     The Ostrogothic Kingdom gives the name of its capital instead, unless
     that is a description and not a name. */
  function realmSeatHouse(r) {
    const within = / of (?!.* of )(\S.*)$/.exec(r.name);
    let place = r.nameStyle ? r.nameStyle.place : within ? within[1] : r.name;
    if (!r.nameStyle && !within && place.indexOf(' ') > 0) {
      const seat = FB.world.byId[r.capital];
      if (seat && seat.name && !/ [a-z]/.test(seat.name)) place = seat.name;
    }
    return 'of ' + place;
  }

  /* Creation only. Restore consumes saved compact records, never this data. */
  FB.initializeRoyalCourts = function (state, definitions) {
    for (const definition of definitions) {
      const court = definition.royalCourt, r = state.realms[definition.id];
      if (!court || !r || r.succession) continue;
      const s = r.succession = { authoredCourt:true, rulerGeneration:1,
        rulerMemberId:courtMemberId(r, 'authored_ruler'), members:{}, order:[], heirId:null };
      function resolve(id) {
        return id === COURT_RULER ? s.rulerMemberId : id ? courtMemberId(r, 'authored_' + id) : null;
      }
      const root = { id:s.rulerMemberId, localId:COURT_RULER, name:r.ruler.name,
        sex:r.ruler.sex || 'm', born:r.ruler.born, alive:true, parentId:null,
        childIds:[], charId:null, role:null, dyn:court.dynasty || r.dynasty || FB.unnumberedName(r.ruler.name),
        fatherId:resolve(court.rulerFatherId), motherId:resolve(court.rulerMotherId),
        siblingIds:(court.rulerSiblingIds || []).map(resolve),
        spouseDeclared:ownKey(court, 'spouseId'), spouseMemberId:resolve(court.spouseId) };
      root.parentId = root.fatherId || root.motherId;
      r.dynasty = root.dyn;
      s.members[root.id] = root;
      const house = court.house || FB.royalCourtHouse(court);
      for (const person of court.members) {
        const id = resolve(person.id);
        const name = person.generated === true ? FB.withSeed(courtScope(state, r.id, id + ':name'),
          function () { return FB.randomName(person.culture, person.sex, null, state); }) : person.name;
        const m = { id:id, localId:person.id, name:name, generated:person.generated === true,
          sex:person.sex, born:person.born, alive:person.alive !== false,
          culture:person.culture, religion:person.religion,
          dyn:person.dynasty || (house[person.id] ? root.dyn : null),
          fatherId:resolve(person.fatherId), motherId:resolve(person.motherId),
          siblingIds:(person.siblingIds || []).map(resolve),
          spouseDeclared:ownKey(person, 'spouseId'), spouseMemberId:resolve(person.spouseId),
          childIds:[], charId:null, role:person.id === court.spouseId ? 'consort' : null };
        m.parentId = m.fatherId || m.motherId;
        if (m.role === 'consort') m.consortGen = 1;
        if (person.died !== undefined) m.died = person.died;
        if (person.mar !== undefined) m.mar = person.mar;
        if (person.trait !== undefined) m.trait = person.trait;
        if (person.homeProvinceId) m.homeProvinceId = person.homeProvinceId;
        s.members[id] = m;
      }
      for (const id in s.members) {
        const m = s.members[id];
        for (const parentId of [m.fatherId, m.motherId]) {
          if (parentId && s.members[parentId]) s.members[parentId].childIds.push(id);
        }
      }
      s.founderId = resolve(court.founderId || COURT_RULER);
      if (court.succession) s.policyId = court.succession.policyId;
      if (court.succession && court.succession.preferredMemberId)
        s.openingPreferredId = resolve(court.succession.preferredMemberId);
      s.order = orderedMemberIds(s, s.rulerMemberId);
      if (s.founderId !== s.rulerMemberId) {
        s.order = s.order.concat(orderedMemberIds(s, s.founderId));
      }
      s.dynasticOrder = s.order.slice();
      FB.refreshRealmSuccession(state, r.id);
      seedConsortMember(state, r.id);
      ensureCourtMaterialized(state, r.id, { bulk:true });
    }
  };

  FB.authoredRoyalMemberSnapshot = function (state, rid, localId) {
    const r = state && state.realms && state.realms[rid];
    const s = r && r.succession;
    const government = state && state.authority && state.authority.governments && state.authority.governments[rid];
    const origin = government && (government.selection && government.selection.originRealmId ||
      government.aristocracy && government.aristocracy.originRealmId);
    return s && s.members && (s.members[courtMemberId(r, 'authored_' + localId)] ||
      origin && s.members['royal_' + origin + '_authored_' + localId]) || null;
  };

  /* Never overwrite a record that already holds the derived id, and never
     escape to FB.uid: the member-to-character identity is a save contract.
     A matching orphan can be reclaimed by the materializer; an unrelated
     collision leaves the malformed member unmaterialized for repair. */
  function freeCourtCharId(state, memberId) {
    const id = courtCharId(memberId);
    return state.chars[id] ? null : id;
  }

  function recoverCourtCharacter(state, rid, member) {
    const c = state.chars[courtCharId(member.id)];
    if (!c || c.dead || !c.royalLine ||
        c.royalLine.realmId !== rid ||
        c.royalLine.memberId !== member.id) return null;
    member.charId = c.id;
    return c;
  }

  function restoringDetachedCourtCharacter(state, rid, member, opts) {
    // Codec inflation already reconnects omitted links. A remaining null
    // beside the original character is saved detachment, not missing data.
    if (!opts || !opts.restore || member.charId !== null) return false;
    const c = state.chars[courtCharId(member.id)];
    return !!(c && c.royalLine && c.royalLine.realmId === rid &&
      c.royalLine.memberId === member.id);
  }

  /* Eager courts are built inside FB.initPolitics, before the protagonist
     exists, so the old fallback through the player's own faith is not
     reachable there. */
  function courtReligion(state, r, cap) {
    if (r.religion) return r.religion;
    if (cap && cap.religion) return cap.religion;
    const me = state.player && state.chars[state.player.charId];
    return me ? me.religion : null;
  }

  function newRoyalMember(state, realm, parentId, ageMax, opts) {
    opts = opts || {};
    const drawn = function () {
      const sex = opts.sex || (FB.chance(0.55) ? 'm' : 'f');
      const min = Math.max(0, opts.ageMin || 0);
      const max = Math.max(min, ageMax === undefined ? 28 : ageMax);
      return {
        sex:sex,
        name:FB.randomName(realm.ruler.culture, sex, null, state),
        born:state.date.year - FB.ri(min, max)
      };
    };
    const person = opts.scope ? FB.withSeed(opts.scope, drawn) : drawn();
    const parentMember = realm.succession && realm.succession.members &&
      realm.succession.members[parentId];
    const parent = parentMember && state.chars[parentMember.charId];
    const spouse = parent && FB.spouseSnapshot && FB.spouseSnapshot(state, parent);
    const dynastySource = parent && spouse
      ? FB.childDynastySource(state, parent, spouse, false) : parent;
    return {
      id:courtMemberId(realm, opts.key),
      name: person.name,
      dyn:dynastySource ? dynastySource.dyn : (realm.dynasty || realmSeatHouse(realm)),
      sex: person.sex,
      born: person.born,
      alive: true,
      parentId: parentId || null,
      childIds: [],
      charId: null,
      /* null means "child or collateral"; absent on saves written before
         consorts existed, which reads the same way and needs no migration */
      role: opts.role || null
    };
  }

  /* Is this person already wed? The stored spouseId is authoritative in one
     direction only - a wife's points at her husband while his holds only the
     first - so the reverse link is checked too. The bulk path deliberately
     skips that reverse walk: it runs at world creation, where every couple
     being made is new and nobody can already point at them, and the family
     index it consults is invalidated by each record the sweep creates, which
     would make the sweep quadratic in the size of the character map. */
  function alreadyWed(state, c, opts) {
    if (!c) return false;
    const direct = c.spouseId && state.chars[c.spouseId];
    if (direct && !direct.dead) return true;
    if (opts && opts.bulk) return false;
    return !!(FB.spousesSnapshot && FB.spousesSnapshot(state, c).length);
  }

  function alreadyBetrothed(state, c) {
    if (!c || !c.betrothedId) return false;
    const pledged = state.chars[c.betrothedId];
    return !!(pledged && !pledged.dead);
  }

  function alreadyCommitted(state, c, opts) {
    return alreadyWed(state, c, opts) || alreadyBetrothed(state, c);
  }

  function committedToOther(state, c, partner, opts) {
    if (!c) return false;
    const partnerId = partner && partner.id;
    const directSpouse = c.spouseId && state.chars[c.spouseId];
    if (directSpouse && !directSpouse.dead && directSpouse.id !== partnerId) {
      return true;
    }
    if (!(opts && opts.bulk) && FB.spousesSnapshot) {
      const spouses = FB.spousesSnapshot(state, c);
      for (const spouse of spouses) {
        if (spouse.id !== partnerId) return true;
      }
    }
    const pledged = c.betrothedId && state.chars[c.betrothedId];
    return !!(pledged && !pledged.dead && pledged.id !== partnerId);
  }

  function royalRulerAge(state, r, c) {
    return c ? FB.ageOf(c, state.date.year) :
      Math.max(0, Number(r && r.ruler && r.ruler.age) || 0);
  }

  function consortCommitmentSettled(state, r, ruler, consort) {
    if (!ruler || !consort || ruler.dead || consort.dead) return false;
    if (royalRulerAge(state, r, ruler) < 16 ||
        FB.ageOf(consort, state.date.year) < 16) return false;
    return ruler.spouseId === consort.id &&
      consort.spouseId === ruler.id &&
      ruler.betrothedId !== consort.id &&
      consort.betrothedId !== ruler.id;
  }

  /* Saves from before the commitment guard can contain a generated consort
     beside a ruler's real partner. Remove only the invented court role and
     its invented links; keep the ordinary character record so load repair
     never erases a person the player may already have met. */
  function retireInvalidConsort(state, succession, member, c, ruler) {
    if (!succession || !member) return;
    if (c && ruler) {
      if (c.spouseId === ruler.id) c.spouseId = null;
      if (ruler.spouseId === c.id) ruler.spouseId = null;
      if (c.betrothedId === ruler.id) c.betrothedId = null;
      if (ruler.betrothedId === c.id) ruler.betrothedId = null;
    }
    if (!member.localId && c && c.royalLine &&
        c.royalLine.realmId && c.royalLine.memberId === member.id) {
      delete c.royalLine;
    }
    if (member.localId) {
      member.role = null;
      const root = succession.members[succession.rulerMemberId];
      if (root && root.spouseMemberId === member.id) root.spouseMemberId = null;
      member.spouseMemberId = null;
    } else {
      delete succession.members[member.id];
      removeLivingMember(succession, member.id);
    }
    const generation = succession.rulerGeneration === undefined
      ? 1 : succession.rulerGeneration;
    rememberConsortMember(succession, generation, null);
    if (FB.touchFamily) FB.touchFamily();
  }

  /* The ruler's spouse of record. Seeded once per ruler generation, of the
     opposite sex and a plausible age, so an adult court reads as a household
     rather than a list of names. */
  function seedConsortMember(state, rid) {
    const r = state.realms[rid];
    const s = r && r.succession;
    if (!r || !s || !s.members || !r.ruler) return null;
    const root = s.rulerMemberId && s.members[s.rulerMemberId];
    if (root && root.spouseDeclared) return null;
    const generation = s.rulerGeneration === undefined ? 1 : s.rulerGeneration;
    if (FB.realmConsortMember(state, rid)) return null;
    /* A ruler who already has a spouse of record is never handed a second
       one. The case that matters is an heir the protagonist married taking
       the throne: generating a consort beside that marriage would put two
       spouses on one character no matter what the faith's doctrine allows.
       Whether anyone may hold more than one spouse belongs to the marriage
       system, and this path must not answer it by accident. */
    const sitting = FB.realmRulerCharacterSnapshot(state, rid);
    const rulerAge = royalRulerAge(state, r, sitting);
    /* A pledge is as exclusive here as an existing marriage. A child ruler
       receives only a same-age compact reservation; it is not materialized or
       linked until both are adults, so a real pledge can still supersede it. */
    if (alreadyCommitted(state, sitting)) return null;
    let ordinal = 0;
    let memberKey = 'g' + generation + '_consort';
    let memberId = courtMemberId(r, memberKey);
    /* A retired generated partner remains an ordinary character the player
       may have met. Leave that record intact, but do not let its derived id
       reserve this generation's consort slot forever if AI remarriage is
       added later. Initial courts retain the unsuffixed stable identity. */
    while (s.members[memberId] || state.chars[courtCharId(memberId)]) {
      ordinal++;
      memberKey = 'g' + generation + '_consort' + ordinal;
      memberId = courtMemberId(r, memberKey);
    }
    const person = FB.withSeed(
      courtScope(state, rid, 'g' + generation + ':consort' +
        (ordinal ? ordinal : '')), function () {
        const sex = (r.ruler.sex || 'm') === 'f' ? 'm' : 'f';
        return {
          sex:sex,
          name:FB.randomName(r.ruler.culture, sex, null, state),
          age:rulerAge < 16
            ? FB.clamp(rulerAge + FB.ri(-2, 2), 0, 15)
            : FB.clamp(rulerAge + FB.ri(-10, 6), 16, 74)
        };
      });
    const m = {
      id:memberId,
      name:person.name,
      sex:person.sex,
      born:state.date.year - person.age,
      alive:true,
      parentId:null,
      childIds:[],
      charId:null,
      role:'consort',
      lineage:FB.permitsMatrilinealMarriage(state, r.ruler.culture) ? 'maternal' : 'paternal',
      consortGen:generation
    };
    s.members[m.id] = m;
    addLivingMember(s, m);
    rememberConsortMember(s, generation, m);
    return m;
  }

  /* The sitting consort. Consorts of past generations stay in the tree as
     dated tombstones and are never read as the current spouse; there is no AI
     remarriage, so a generation whose consort has died simply has none. */
  FB.realmConsortMember = function (state, rid) {
    const r = state && state.realms && state.realms[rid];
    const s = r && r.succession;
    if (!s || !s.members) return null;
    const root = s.rulerMemberId && s.members[s.rulerMemberId];
    if (root && root.spouseMemberId) {
      const spouse = s.members[root.spouseMemberId];
      return spouse && spouse.alive !== false ? spouse : null;
    }
    const generation = s.rulerGeneration === undefined ? 1 : s.rulerGeneration;
    const cached = consortMemberCache.get(s);
    if (cached && cached.members === s.members &&
        cached.generation === generation) {
      if (cached.memberId === null) return null;
      const member = s.members[cached.memberId];
      if (member && member.role === 'consort' &&
          (member.consortGen === undefined ? 1 : member.consortGen) === generation) {
        return member;
      }
      consortMemberCache.delete(s);
    }
    for (const id in s.members) {
      const m = s.members[id];
      if (!m || m.role !== 'consort') continue;
      if ((m.consortGen === undefined ? 1 : m.consortGen) === generation) {
        rememberConsortMember(s, generation, m);
        return m;
      }
    }
    rememberConsortMember(s, generation, null);
    return null;
  };

  function orderedMemberIds(succession, parentId) {
    const list = [];
    for (const id in succession.members) {
      const m = succession.members[id];
      /* A consort is not an heir. Exclude by the explicit role and never by
         the parent grouping: a consort's parentId is legitimately null, which
         is exactly what this call matches when there is no ruler root yet. */
      if (!m || m.role === 'consort') continue;
      if ((m.parentId || null) === (parentId || null)) list.push(m);
    }
    list.sort(royalMemberSort);
    return list.map(function (m) { return m.id; });
  }

  /* Build the parent lookup once for a succession refresh. The old recursive
     walk found every dead member's children by scanning the complete saved
     house again; over a long campaign that made Spring quadratic in each
     realm's accumulated royal history. parentId remains authoritative and
     the per-parent sort preserves the exact former inheritance order. */
  function successionMemberIndex(succession) {
    const children = Object.create(null);
    const living = [];
    const generation = succession.rulerGeneration === undefined
      ? 1 : succession.rulerGeneration;
    let consort = null;
    for (const id in succession.members) {
      const m = succession.members[id];
      if (!m) continue;
      if (m.alive !== false) living.push(id);
      if (m.role === 'consort') {
        if (!consort &&
            (m.consortGen === undefined ? 1 : m.consortGen) === generation) {
          consort = m;
        }
        continue;
      }
      const parent = m.parentId || '';
      if (!children[parent]) children[parent] = [];
      children[parent].push(m);
    }
    for (const parent in children) children[parent].sort(royalMemberSort);
    return { children:children, living:living, consort:consort };
  }

  function indexedMemberIds(children, parentId) {
    const members = children[parentId || ''] || [];
    return members.map(function (m) { return m.id; });
  }

  function expandDeadBranch(succession, id, out, seen, children) {
    if (seen[id]) return;
    seen[id] = 1;
    const m = succession.members[id];
    if (!m) return;
    if (m.alive !== false) { out.push(id); return; }
    const kids = indexedMemberIds(children, id);
    for (const kid of kids) {
      expandDeadBranch(succession, kid, out, seen, children);
    }
  }

  FB.refreshRealmSuccession = function (state, rid) {
    const r = state.realms[rid];
    if (!r || !r.alive || r.rebelFaction) return null;
    const s = r.succession;
    if (rid === 'player' && s && s.settlementGenealogy && s.members) {
      if (FB.syncRoyalBranches) FB.syncRoyalBranches(state, rid);
      s.heirId = s.order && s.order.length ? s.order[0] : null;
      return s;
    }
    if (!s || !s.members) return FB.ensureRealmSuccession(state, rid);
    if (s.papalElective) return s;
    if (FB.syncRoyalBranches) FB.syncRoyalBranches(state, rid);
    const memberIndex = successionMemberIndex(s);
    const children = memberIndex.children;
    const frontier = s.authoredCourt ? s.dynasticOrder : s.order;
    const source = frontier && frontier.length ? frontier.slice() :
      indexedMemberIds(children, s.rulerMemberId || null);
    /* Keep the reigning-ruler index honest from the one place that already
       notices a linked character has gone. */
    const rulerMember = s.rulerMemberId && s.members[s.rulerMemberId];
    if (rulerMember && rulerMember.charId) {
      const rulerChar = state.chars && state.chars[rulerMember.charId];
      if (!rulerChar || rulerChar.dead) dropRulerIndex(rulerMember.charId);
      else indexRuler(rulerMember.charId, rid);
    }
    const out = [], seen = {};
    if (s.authoredCourt) {
      for (const id of memberIndex.living) {
        const m = s.members[id], c = m.charId && state.chars[m.charId];
        if (m.charId && (!c || c.dead)) m.alive = false;
      }
    }
    for (const id of source) {
      const m = s.members[id];
      if (m && m.charId) {
        const c = state.chars && state.chars[m.charId];
        /* A compacted member was already marked dead before its record was
           removed, so a missing character here is genuinely a death. */
        if (!c || c.dead) m.alive = false;
      }
      if (id !== s.rulerMemberId) expandDeadBranch(s, id, out, seen, children);
    }
    if (s.authoredCourt) s.dynasticOrder = out.slice();
    const policy = FB.governments.successionForRealm(state, rid);
    s.order = policy ? policy.candidates(state, rid, { succession:s, frontier:out }) : out;
    if (FB.royalBranchEligible) s.order = s.order.filter(function (id) {
      return FB.royalBranchEligible(state, rid, s.members[id]);
    });
    if (s.designatedHeirId && s.order.indexOf(s.designatedHeirId) >= 0)
      s.order = [s.designatedHeirId].concat(s.order.filter(function (id) { return id !== s.designatedHeirId; }));
    if (s.openingPreferredId) {
      const preferred = s.members[s.openingPreferredId];
      if (state.turn !== 0 || s.rulerGeneration !== 1 || !preferred || preferred.alive === false ||
          !policy || !policy.eligible(preferred, s, state.date.year, out)) delete s.openingPreferredId;
      else s.order = [preferred.id].concat(s.order.filter(function (id) { return id !== preferred.id; }));
    }
    s.heirId = s.order.length ? s.order[0] : null;
    // Every compact royal house exposes one designated successor. If an
    // entire lightweight line dies out, repair it with a young collateral
    // branch instead of leaving the UI and ruler transition heirless.
    const repairedHeir = !s.heirId && !(policy && policy.selectionManaged) ? makeHeirIfEmpty(state, r, s) : null;
    const living = memberIndex.living.filter(function (id) {
      const member = s.members[id];
      return !!member && member.alive !== false;
    });
    if (repairedHeir && living.indexOf(repairedHeir.id) < 0) {
      living.push(repairedHeir.id);
    }
    rememberLivingMembers(s, living);
    rememberConsortMember(s,
      s.rulerGeneration === undefined ? 1 : s.rulerGeneration,
      memberIndex.consort);
    return s;
  };

  FB.ensureRealmSuccession = function (state, rid) {
    const r = state.realms[rid];
    if (!r || !r.alive || r.rebelFaction) return null;
    if (FB.governments.successionForRealm(state, rid).delegatedLeadership ||
        FB.governments.successionForRealm(state, rid).mobileLeadership) return null;
    if (rid === 'player') {
      const form = FB.governments.forRealm(state, rid);
      var retainedRoyalCourt = FB.aristocracy && FB.aristocracy.state(state,rid);
      return form && (form.use.succession.selectionManaged || retainedRoyalCourt ||
        r.succession && r.succession.settlementGenealogy) && r.succession && r.succession.members ? r.succession : null;
    }
    if (r.succession && r.succession.papalElective) return r.succession;
    if (!r.ruler) {
      const cap = FB.world.byId[r.capital];
      const culture = cap && FB.countyCulture
        ? FB.countyCulture(state, r.capital) : cap && cap.culture;
      r.ruler = makeRuler(culture || FB.eraDefaultCulture(state), null,
        state.date && state.date.year, state, rid);
    }
    if (r.ruler.generation === undefined) r.ruler.generation = 1;
    if (!r.succession || !r.succession.members) {
      const s = {
        rulerGeneration: r.ruler.generation,
        rulerMemberId: null,
        members: {},
        order: [],
        heirId: null
      };
      const possibleAge = Math.max(0, Math.min(28, r.ruler.age - 16));
      const generation = r.ruler.generation;
      const count = FB.withSeed(courtScope(state, rid, 'g' + generation + ':children'),
        function () { return FB.ri(2, 4); });
      const made = [];
      for (let i = 0; i < count; i++) {
        const m = newRoyalMember(state, r, null, possibleAge, {
          key:'g' + generation + '_child' + i,
          scope:courtScope(state, rid, 'g' + generation + ':child' + i)
        });
        s.members[m.id] = m;
        made.push(m);
      }
      made.sort(royalMemberSort);
      s.order = made.map(function (m) { return m.id; });
      s.heirId = s.order[0];
      r.succession = s;
      /* Only a freshly seeded house gains a consort here. An older save's
         realm is mid-generation, and inventing a spouse for a ruler who has
         reigned for twenty years reads worse than waiting: those courts gain
         one at their next succession. */
      seedConsortMember(state, rid);
    }
    return FB.refreshRealmSuccession(state, rid);
  };

  /* The initial Papal ruler begins directly as one elective root, without a
     dynasty. Like every court it takes nothing from the shared stream or the
     uid counter. Existing saves are left for FB.ensurePapacy's
     relationship-aware repair. */
  function seedInitialPapalRuler(state, rid, opts) {
    const r = state.realms[rid];
    if (!r || r.succession) return false;
    if (!r.ruler) {
      const cap = FB.world.byId[r.capital];
      const culture = cap && FB.countyCulture
        ? FB.countyCulture(state, r.capital) : cap && cap.culture;
      r.ruler = makeRuler(culture || FB.eraDefaultCulture(state), null,
        state.date && state.date.year, state, rid);
    }
    if (r.ruler.generation === undefined) r.ruler.generation = 1;
    const generation = r.ruler.generation;
    const root = {
      id:courtMemberId(r, 'g' + generation + '_ruler'),
      name:r.ruler.name,
      sex:r.ruler.sex || 'm',
      born:r.ruler.born !== undefined
        ? r.ruler.born : state.date.year - Math.max(0, r.ruler.age || 0),
      alive:true,
      parentId:null,
      childIds:[],
      charId:null,
      role:null
    };
    r.succession = {
      rulerGeneration:generation,
      rulerMemberId:root.id,
      members:{},
      order:[],
      heirId:null,
      papalElective:true
    };
    r.succession.members[root.id] = root;
    const c = FB.materializeRealmRuler(state, rid, opts);
    if (!c) return false;
    c.royalLine = { realmId:rid, memberId:root.id };
    return true;
  }

  /* Annual fast path for a house whose mutation boundary already left a
     usable frontier. Inspect only the live order, never the accumulated dead
     tree. A malformed or stale frontier falls back to the full public repair
     so skipping unchanged houses does not weaken old-save recovery. */
  function successionReadyForYear(state, r) {
    const s = r && r.succession;
    const policy = s && FB.governments.successionForRealm(state, r.id);
    if (policy && policy.refresh(state, r.id, { succession:s })) return false; // Majority can change eligibility.
    if (!s || !s.members || !Array.isArray(s.order) || !s.order.length ||
        !s.heirId || s.heirId !== s.order[0]) return false;
    /* A missing frontier means this succession object was installed without
       passing through new-game/load repair. Pay the full repair once; stable
       years thereafter stay proportional to the living court. */
    if (!cachedLivingMemberIds(s)) return false;
    for (let i = 0; i < s.order.length; i++) {
      const m = s.members[s.order[i]];
      if (!m || m.alive === false) return false;
      if (m.charId) {
        const c = state.chars && state.chars[m.charId];
        if (!c || c.dead) return false;
      }
    }
    return true;
  }

  FB.ensureDynasticState = function (state, opts) {
    opts = opts || {};
    state.alliances = state.alliances || [];
    const papalTerritorialIds = FB.religiousHeadRealmIds(state, 'papal_election');
    const politicalSources = {};
    if (opts.restore && FB.governmentSelection) {
      const offices = FB.religiousOffices(state);
      Object.keys(offices).forEach(function (id) {
        const head = offices[id].head;
        const rid = head.succession === 'political_incumbent' &&
          FB.governmentSelection.officeRealmId(state, head.realm);
        if (rid) politicalSources[rid] = true;
      });
    }
    let made = false;
    for (const rid in state.realms) {
      const r = state.realms[rid];
      if (!r || !r.alive) continue;
      // Matching political courts resume their exact saved vacancy and people.
      // Loading must not run the ordinary dead-ruler repair election.
      if (politicalSources[rid]) continue;
      if (FB.governments.successionForRealm(state, rid).delegatedLeadership ||
          FB.governments.successionForRealm(state, rid).mobileLeadership) continue;
      if (opts.restore && FB.administrationProfile && FB.administrationProfile(state,rid)) continue;
      if (rid === 'player') {
        if (r.ruler && r.ruler.generation === undefined) r.ruler.generation = 1;
        r.succession = r.succession || {
          playerDynasty: true,
          rulerGeneration: r.ruler ? r.ruler.generation : 1,
          heirCharId: null
        };
      } else if (papalTerritorialIds[rid]) {
        if (seedInitialPapalRuler(state, rid, { bulk:true, restore:opts.restore })) made = true;
      } else {
        if (!opts.yearly && repairGeneratedRoyalHeirs(state, r)) made = true;
        /* New games and restores retain the full defensive refresh. During an
           ordinary year, mutation paths already refresh the one affected
           house; re-reading every unchanged historical tree here was both
           redundant and the dominant long-campaign Spring cost. Missing
           state still takes the normal repair path. */
        if (!opts.yearly || !successionReadyForYear(state, r)) {
          FB.ensureRealmSuccession(state, rid);
        }
        if (ensureCourtMaterialized(state, rid, { bulk:true, restore:opts.restore })) made = true;
      }
    }
    /* One patronym pass for the whole eager sweep. Running it per record
       would make world creation quadratic in the size of the character map. */
    if (made && FB.ensureCharacterBynames) FB.ensureCharacterBynames(state);
    FB.rebuildRulerIndex(state);
    /* The yearly political index performs this validation immediately after
       preparation; creation and restore still repair here for all callers. */
    if (!opts.yearly) FB.repairAlliances(state);
  };

  /* Materialize the living court according to COURT_EAGERNESS, through the
     existing materialization paths and never a third one. Cheap to re-run:
     a member that already carries a character is skipped without touching the
     character map, which matters because FB.ensureDynasticState is on the
     yearly world tick as well as on new game and load. */
  function ensureCourtMaterialized(state, rid, opts, eagerness) {
    const r = state.realms[rid];
    if (!r || !r.alive || rid === 'player' || !r.succession) return false;
    const s = r.succession;
    eagerness = eagerness || COURT_EAGERNESS;
    /* The Roman realm's ruler is the sitting Pope, installed and replaced by
       the papacy's own elective path. It has no dynastic court to fill, and
       the saved marker plus bookmark head assignment identify it even before
       the Papacy's additive state has been installed. */
    if (s.papalElective || isPapalTerritorialRealm(state, rid)) return false;
    let made = false;
    let rulerMember = s.rulerMemberId && s.members[s.rulerMemberId];
    let rulerChar = rulerMember && rulerMember.charId &&
      state.chars[rulerMember.charId];
    /* A living realm never waits for a mortality roll to notice that its
       throne points at a corpse. This also makes retained and compacted dead
       rulers follow the same recovery path when a dormant realm is revived:
       both advance to a living, eagerly materialized successor. */
    if (rulerMember && (rulerMember.alive === false ||
        (rulerMember.charId && (!rulerChar || rulerChar.dead)))) {
      /* Rendering never repairs a save: a display fill leaves a dead root
         for the tick's ensureDynasticState pass and shows the compact
         ruler record instead. */
      if (opts && opts.displayOnly) return made;
      rulerMember.alive = false;
      if (!FB.advanceRealmSuccession(state, rid, { repair:true })) return made;
      made = true;
      if (!r.alive) return made;
      rulerMember = s.rulerMemberId && s.members[s.rulerMemberId];
      rulerChar = rulerMember && rulerMember.charId &&
        state.chars[rulerMember.charId];
    }
    if (!rulerMember || !rulerMember.charId || !rulerChar || rulerChar.dead) {
      if (!FB.materializeRealmRuler(state, rid, opts)) return made;
      made = true;
    }
    if (eagerness !== 'court') return made;
    const consort = FB.realmConsortMember(state, rid);
    if (consort && consort.alive !== false) {
      const before = consort.charId && state.chars[consort.charId];
      const sitting = FB.realmRulerCharacterSnapshot(state, rid);
      /* A display fill creates a missing consort record but never rewrites
         links on records that already exist: an unsettled or dangling
         marriage link is save damage, and repairs belong to the load and
         world-tick passes, not to opening a sheet. */
      if (!before || (!(opts && opts.displayOnly) &&
          (!consortCommitmentSettled(state, r, sitting, before) ||
           committedToOther(state, sitting, before, opts) ||
           committedToOther(state, before, sitting, opts)))) {
        const linked = FB.materializeRealmConsort(state, rid, opts);
        if (!before && linked) made = true;
        if (!s.members[consort.id]) made = true;
      }
    }
    /* This runs for every realm every world tick, so establish there is
       actually work before paying for the ordered walk below. */
    let pending = false;
    const livingIds = cachedLivingMemberIds(s);
    const memberIds = livingIds || Object.keys(s.members);
    for (let memberIndex = 0; memberIndex < memberIds.length; memberIndex++) {
      const id = memberIds[memberIndex];
      const m = s.members[id];
      if (m && m.alive !== false && m.role !== 'consort' &&
          id !== s.rulerMemberId && (!m.charId || !state.chars[m.charId])) {
        pending = true;
        break;
      }
    }
    if (!pending) return made;
    /* FB.realmFamily is the bounded court the realm sheet already shows, so
       eagerness and display agree on one set and neither grows without end. */
    for (const member of FB.realmFamily(state, rid)) {
      if (!member || member.alive === false || member.role === 'consort') continue;
      if (member.id === s.rulerMemberId) continue;
      if ((!member.charId || !state.chars[member.charId]) &&
          FB.materializeRoyalChild(state, rid, member.id, opts)) made = true;
      const spouse = member.spouseMemberId && s.members[member.spouseMemberId];
      if (spouse && spouse.alive !== false && !spouse.charId &&
          FB.materializeRoyalChild(state, rid, spouse.id, opts)) made = true;
    }
    return made;
  }

  /* A narrow eager-repair entry point for code that revives one dormant realm.
     It establishes the succession first, advances a dead root immediately,
     and returns only once the living ruler is a full character. */
  FB.ensureRealmCourt = function (state, rid, opts) {
    if (FB.mobile && FB.mobile.active(state, rid)) return FB.mobile.leader(state, rid);
    if (FB.governments.support && FB.governments.support.isDelegated(state, rid))
      return FB.governments.support.delegate(state, rid);
    const r = state && state.realms && state.realms[rid];
    if (!r || !r.alive || rid === 'player' ||
        isPapalTerritorialRealm(state, rid)) return null;
    if (!FB.ensureRealmSuccession(state, rid)) return null;
    const made = ensureCourtMaterialized(state, rid, opts);
    if (made && FB.ensureCharacterBynames) FB.ensureCharacterBynames(state);
    return FB.realmRulerCharacterSnapshot(state, rid);
  };

  /* Opening a realm is the one on-demand boundary kept functional when the
     startup policy is tuned down to 'ruler'. It still uses the ordinary
     ruler, consort, and child materializers; the override only asks the
     coordinator to fill the same bounded household that 'court' fills at
     world creation. It creates missing records only — displayOnly keeps
     every repair (dead-root advance, marriage relinks) for the load and
     world-tick passes, so under the default policy opening a sheet writes
     nothing at all. */
  FB.ensureRealmCourtForDisplay = function (state, rid) {
    if (FB.governments.support && FB.governments.support.isDelegated(state, rid))
      return FB.governments.support.delegate(state, rid);
    const r = state && state.realms && state.realms[rid];
    if (!r || !r.alive || rid === 'player' ||
        isPapalTerritorialRealm(state, rid)) return null;
    if (!FB.ensureRealmSuccession(state, rid)) return null;
    const made = ensureCourtMaterialized(state, rid,
      { displayOnly:true }, 'court');
    if (made && FB.ensureCharacterBynames) FB.ensureCharacterBynames(state);
    return FB.realmRulerCharacterSnapshot(state, rid);
  };

  function realmFamilyMembers(s) {
    if (!s || !s.members) return [];
    const parent = s.rulerMemberId || null;
    const livingIds = cachedLivingMemberIds(s);
    let ids;
    if (livingIds) {
      const direct = [];
      for (let i = 0; i < livingIds.length; i++) {
        const member = s.members[livingIds[i]];
        if (!member || member.role === 'consort' ||
            (member.parentId || null) !== parent) continue;
        direct.push(member);
      }
      direct.sort(royalMemberSort);
      ids = direct.map(function (member) { return member.id; });
    } else {
      ids = orderedMemberIds(s, parent).filter(function (id) {
        return s.members[id] && s.members[id].alive !== false;
      });
    }
    for (const id of (s.order || [])) {
      const member = s.members[id];
      if (member && member.alive !== false && ids.indexOf(id) < 0) ids.push(id);
    }
    if (s.authoredCourt) {
      for (const id in s.members) {
        const member = s.members[id];
        if (member.alive !== false && id !== s.rulerMemberId &&
            member.role !== 'consort' && ids.indexOf(id) < 0) ids.push(id);
      }
    }
    return ids.slice(0, 6).map(function (id) { return s.members[id]; });
  }

  /* Pure display snapshot: unlike FB.realmFamily, this never creates or
     repairs succession state. Both paths share one ordering and bound. */
  FB.realmFamilySnapshot = function (state, rid) {
    const r = state && state.realms && state.realms[rid];
    return realmFamilyMembers(r && r.succession);
  };

  FB.realmFamily = function (state, rid) {
    const r = state.realms[rid];
    const s = FB.ensureRealmSuccession(state, rid);
    if (!r || !s) return [];
    return realmFamilyMembers(s);
  };

  /* The yearly roll for everyone in a court but its ruler, whose own death is
     driven from FB.worldTick. This is the only place a court member ages and
     dies: the player's mortality pass leaves court characters alone unless the
     player has a tie to one, so nobody is rolled twice and nobody is immortal.
     A materialized member is rolled here exactly as a compact one is. */
  let royalMortalityContext = null;
  function tickRoyalFamily(state, rid, familyLinks, preparedSuccession, annualContext) {
    const previousContext = royalMortalityContext;
    // Nested death callbacks repair the same house through public succession
    // wrappers. Share only this court roll's existing snapshot with that repair;
    // ordinary calls and the subsequent ruler-death phase keep live kin reads.
    royalMortalityContext = { state:state, familyLinks:familyLinks };
    const timing = FB.game && FB.game._fastForwardTiming;
    let entry;
    try {
      if (timing) {
        entry = timing.enter('World annual operation: royal family');
        timing.count('World annual: royal families processed');
      }
      return tickRoyalFamilyUntimed(state, rid, familyLinks, preparedSuccession, annualContext);
    } finally {
      royalMortalityContext = previousContext;
      if (timing) timing.leave(entry);
    }
  }
  function tickRoyalFamilyUntimed(state, rid, familyLinks, preparedSuccession,
      annualContext) {
    const s = preparedSuccession || FB.ensureRealmSuccession(state, rid);
    if (!s) return;
    const kinById = familyLinks && familyLinks.kinById;
    const mortScale = (FBDATA.balance.mortalityBase == null ? 0.012 : FBDATA.balance.mortalityBase) / 0.012;
    let changed = false;
    const livingIds = cachedLivingMemberIds(s);
    const memberIds = livingIds ? livingIds.slice() : Object.keys(s.members);
    for (let memberIndex = 0; memberIndex < memberIds.length; memberIndex++) {
      const id = memberIds[memberIndex];
      const m = s.members[id];
      if (!m || m.alive === false || id === s.rulerMemberId) continue;
      if (m.branchRef && state.realms[m.branchRef.realmId] &&
          state.realms[m.branchRef.realmId].alive) continue;
      const c = m.charId && state.chars[m.charId];
      /* A direct or legacy writer may have killed or removed a materialized
         court record without going through royalCharDied. The old blanket
         dynasty refresh repaired this before the roll; keep that repair local
         now that unchanged houses skip the blanket rebuild. */
      if (m.charId && (!c || c.dead)) {
        m.alive = false;
        changed = true;
        continue;
      }
      /* A royal descendant can retain their birth line while reigning
         elsewhere. The crown's realm owns that person's mortality and
         succession; this family's tick must leave them alone. */
      if (c && FB.isReigningRealmRuler(state, c)) continue;
      /* A court character the player can reach belongs to the player's own
         yearly pass, which is the one that reports the death. */
      const retained = c && FB.courtRecordRetained(
        state, c, kinById, familyLinks);
      if (retained) continue;
      /* yearlyLife follows this world pass and otherwise repeats the same
         retention predicate for every unrelated court character. Record the
         full characters whose mortality was settled here so that second
         whole-court classification becomes an O(1) skip. */
      if (c && annualContext) {
        annualContext.courtMortalityHandled[c.id] = 1;
      }
      const age = Math.max(0, state.date.year - m.born);
      const q = (age < 5 ? 0.03 : age < 16 ? 0.006 : age < 50 ? 0.008 :
        age < 65 ? 0.03 : age < 80 ? 0.1 : 0.25) * mortScale;
      if (!FB.chance(FB.clamp(q, 0, 1))) continue;
      m.alive = false;
      changed = true;
      if (c) {
        FB.courtMemberDied(state, m, c, {
          retained:false,
          kinById:kinById,
          familyLinks:familyLinks
        });
      }
    }
    /* The annual preparation leaves healthy houses untouched. Rebuild only
       when this mortality roll or its local legacy repair changed the tree. */
    if (changed) {
      delete s.openingPreferredId;
      FB.refreshRealmSuccession(state, rid);
    }
  }

  function linkMaterializedRoyalFamily(state, succession, member, c, opts) {
    if (!succession || !member || !c) return c;
    const parentIds = member.fatherId || member.motherId
      ? [member.fatherId, member.motherId].filter(Boolean) : [member.parentId];
    for (const parentId of parentIds) {
      const parentMember = succession.members[parentId];
      const parent = parentMember && parentMember.charId && state.chars[parentMember.charId];
      if (!parent) continue;
      if (parent.sex === 'f') {
        if (!c.motherId) c.motherId = parent.id;
      } else if (!c.fatherId) c.fatherId = parent.id;
      parent.childrenIds = parent.childrenIds || [];
      if (parent.childrenIds.indexOf(c.id) < 0) {
        parent.childrenIds.push(c.id);
      }
    }
    /* An authored child names both parents, and its primary parentId is
       only the first of them. Either declared parent links the child, so a
       mother materialized after her child (the ruler, above all) still
       records it, and maternal half-siblings meet through her. */
    for (const childMemberId of (member.childIds || [])) {
      const childMember = succession.members[childMemberId];
      if (!childMember || childMember.parentId !== member.id &&
          childMember.fatherId !== member.id && childMember.motherId !== member.id) continue;
      const child = childMember && childMember.charId &&
        state.chars[childMember.charId];
      if (!child) continue;
      if (c.sex === 'f') {
        if (!child.motherId) child.motherId = c.id;
      } else if (!child.fatherId) child.fatherId = c.id;
      c.childrenIds = c.childrenIds || [];
      if (c.childrenIds.indexOf(child.id) < 0) c.childrenIds.push(child.id);
    }
    const spouseMember = member.spouseMemberId && succession.members[member.spouseMemberId];
    const spouse = spouseMember && spouseMember.charId && state.chars[spouseMember.charId];
    if (member.spouseDeclared && spouseMember && spouseMember.alive !== false &&
        spouse && !spouse.dead && !c.dead &&
        !committedToOther(state, c, spouse, opts) && !committedToOther(state, spouse, c, opts)) {
      c.spouseId = spouse.id;
      spouse.spouseId = c.id;
    }
    /* A bulk sweep defers the patronym pass to one call at the end; it walks
       the whole character map and cannot run once per record. */
    if (!(opts && opts.bulk) && FB.ensureCharacterBynames) {
      FB.ensureCharacterBynames(state);
    }
    if (FB.touchFamily) FB.touchFamily();
    return c;
  }

  FB.materializeRoyalChild = function (state, rid, memberId, opts) {
    const r = state.realms[rid];
    const s = FB.ensureRealmSuccession(state, rid);
    const m = s && s.members[memberId];
    if (!r || !m || m.alive === false && !(opts && opts.genealogy)) return null;
    if (restoringDetachedCourtCharacter(state, rid, m, opts)) return null;
    if (m.branchRef && FB.materializeRoyalBranch)
      return FB.materializeRoyalBranch(state, rid, memberId, opts);
    if (m.charId && state.chars[m.charId] && (!state.chars[m.charId].dead || opts && opts.genealogy)) {
      return linkMaterializedRoyalFamily(state, s, m, state.chars[m.charId], opts);
    }
    const recovered = recoverCourtCharacter(state, rid, m);
    if (recovered) return linkMaterializedRoyalFamily(state, s, m, recovered, opts);
    const charId = freeCourtCharId(state, memberId);
    if (!charId) return null;
    const cap = FB.world.byId[r.capital];
    const c = FB.withSeed(courtScope(state, rid, memberId), function () {
      return FB.makeCharacter(state, {
        id:charId,
        name: m.name,
        sex: m.sex,
        culture: m.culture || r.ruler.culture,
        religion: m.religion || courtReligion(state, r, cap),
        born: m.born,
        dyn: memberHouse(r, m),
        station: FB.realmRank.isRoyal(r, state) ? 4 : 3,
        quality: Math.max(2, r.rank + 1),
        traits:m.trait ? [m.trait] : undefined,
        opinion: FB.ri(-5, 20)
      });
    });
    c.health = 8;
    if (m.alive === false) { c.dead = true; c.died = m.died; }
    applyRoyalMemberProfile(state, m, c);
    c.royalLine = { realmId: rid, memberId: memberId };
    m.charId = c.id;
    return linkMaterializedRoyalFamily(state, s, m, c, opts);
  };

  function applyRoyalMemberProfile(state, member, c) {
    if (member.generated) c.generated = true;
    if (member.homeProvinceId) {
      c.homeProvinceId = member.homeProvinceId;
      /* Authored residence survives marriage and adoption into the managed
         household. Later canonical settlement may replace this saved home. */
      c.householdResidenceId = member.homeProvinceId;
    }
    if (member.mar !== undefined) {
      const bonus = realmMartial(state, c) - (Number(c.skills.mar) || 0);
      c.skills.mar = Math.max(0, member.mar - bonus);
    }
  }

  FB.materializeRoyalMember = FB.materializeRoyalChild;

  /* The consort as an ordinary character. A child ruler's compact reservation
     stays unmaterialized and unlinked; once both are adults this path creates
     the character and installs the marriage. */
  FB.materializeRealmConsort = function (state, rid, opts) {
    const r = state && state.realms && state.realms[rid];
    const s = r && r.alive && rid !== 'player'
      ? FB.ensureRealmSuccession(state, rid) : null;
    const m = s && FB.realmConsortMember(state, rid);
    if (!m || m.alive === false) return null;
    if (restoringDetachedCourtCharacter(state, rid, m, opts)) return null;
    let c = m.charId && state.chars[m.charId];
    const ruler = FB.realmRulerCharacterSnapshot(state, rid);
    /* Repair an invalid old consort before materializing a brand-new record
       for them. Existing records are preserved as ordinary people. */
    if (ruler && (committedToOther(state, ruler, c, opts) ||
        (c && committedToOther(state, c, ruler, opts)))) {
      retireInvalidConsort(state, s, m, c, ruler);
      return null;
    }
    if (ruler && (royalRulerAge(state, r, ruler) < 16 ||
        Math.max(0, state.date.year - m.born) < 16)) {
      /* Repair the old eager representation too: a minor ruler must have
         neither a generated spouse nor a generated character betrothal. Keep
         the member as the future reservation, and reuse any already-written
         record after majority rather than deleting save-visible history. */
      let changed = false;
      if (c && !c.dead) {
        if (ruler.spouseId === c.id) { ruler.spouseId = null; changed = true; }
        if (c.spouseId === ruler.id) { c.spouseId = null; changed = true; }
        if (ruler.betrothedId === c.id) {
          ruler.betrothedId = null;
          changed = true;
        }
        if (c.betrothedId === ruler.id) {
          c.betrothedId = null;
          changed = true;
        }
      }
      if (changed && FB.touchFamily) FB.touchFamily();
      return null;
    }
    if (!c || c.dead) {
      c = recoverCourtCharacter(state, rid, m);
    }
    if (!c || c.dead) {
      const charId = freeCourtCharId(state, m.id);
      if (!charId) return null;
      const cap = FB.world.byId[r.capital];
      c = FB.withSeed(courtScope(state, rid, m.id), function () {
        return FB.makeCharacter(state, {
          id:charId,
          name:m.name,
          sex:m.sex,
          culture:m.culture || r.ruler.culture,
          religion:m.religion || courtReligion(state, r, cap),
          born:m.born,
          dyn:memberHouse(r, m),
          station:FB.realmRank.isRoyal(r, state) ? 4 : 3,
          quality:Math.max(2, r.rank + 1),
          traits:m.trait ? [m.trait] : undefined,
          opinion:FB.ri(-5, 20)
        });
      });
      c.health = 8;
      applyRoyalMemberProfile(state, m, c);
      c.royalLine = { realmId:rid, memberId:m.id };
      m.charId = c.id;
    }
    linkMaterializedRoyalFamily(state, s, m, c, opts);
    if (ruler && !ruler.dead && !c.dead) {
      let changed = false;
      const captivityBlocksMarriage = FB.intrigueCaptivityOf &&
        (FB.intrigueCaptivityOf(state, ruler.id) ||
          FB.intrigueCaptivityOf(state, c.id));
      if (!captivityBlocksMarriage &&
          !committedToOther(state, ruler, c, opts) &&
          !committedToOther(state, c, ruler, opts)) {
        if (m.lineage && ruler.spouseId !== c.id && c.spouseId !== ruler.id &&
            ruler.betrothedId !== c.id && c.betrothedId !== ruler.id) {
          m.lineage = FB.preferredMarriageLineage(state, ruler, c);
          FB.sealMarriageLineage(state, ruler, c, m.lineage);
        }
        if (ruler.betrothedId === c.id) {
          ruler.betrothedId = null;
          changed = true;
        }
        if (c.betrothedId === ruler.id) {
          c.betrothedId = null;
          changed = true;
        }
        if (c.spouseId !== ruler.id) { c.spouseId = ruler.id; changed = true; }
        if (ruler.spouseId !== c.id) { ruler.spouseId = c.id; changed = true; }
      }
      if (changed && FB.touchFamily) FB.touchFamily();
    }
    return c;
  };

  /* Consort is a marriage, not a generated court slot. An heir can bring an
     existing spouse (including the protagonist) to the throne without adding
     that spouse to this realm's compact succession members. Read only: old
     reservations and former consorts never override the current marriage. */
  FB.realmConsortCharacter = function (state, rid) {
    const ruler = FB.realmRulerCharacterSnapshot(state, rid);
    return ruler && FB.spouseSnapshot ? FB.spouseSnapshot(state, ruler) : null;
  };

  FB.materializeRoyalStepchildren = function (state, spouse) {
    const line = spouse && spouse.royalLine;
    const realm = line && state.realms[line.realmId];
    const succession = realm && FB.ensureRealmSuccession(state, line.realmId);
    const member = succession && succession.members[line.memberId];
    if (!member) return [];
    const ids = (member.childIds || []).slice();
    for (const id in succession.members) {
      if (succession.members[id].parentId === member.id &&
          ids.indexOf(id) < 0) ids.push(id);
    }
    const out = [];
    for (const id of ids) {
      const childMember = succession.members[id];
      if (!childMember || childMember.alive === false) continue;
      const child = FB.materializeRoyalChild(state, line.realmId, id);
      if (child && !child.dead) out.push(child);
    }
    return out;
  };

  function storedRealmStanding(state, rid) {
    const p = state.player;
    if (rid === p.liege) return p.liegeOp || 0;
    return (p.liegeOps && p.liegeOps[rid]) || 0;
  }

  function writeStoredRealmStanding(state, rid, value) {
    const p = state.player;
    value = FB.clamp(Number(value) || 0, -100, 100);
    if (rid === p.liege) p.liegeOp = value;
    else {
      p.liegeOps = p.liegeOps || {};
      p.liegeOps[rid] = value;
    }
    if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
    return value;
  }

  /* A compact founding ruler has no member record until play needs the
     person. Materialization installs that durable root without disturbing
     the existing ordered children, then creates one ordinary character for
     all personal relationship, marriage, and family behavior. */
  function ensureRealmRulerMember(state, rid) {
    const r = state.realms[rid];
    const s = FB.ensureRealmSuccession(state, rid);
    if (!r || !s || !r.ruler) return null;
    let m = s.rulerMemberId && s.members[s.rulerMemberId];
    if (!m) {
      const generation = s.rulerGeneration === undefined ? 1 : s.rulerGeneration;
      m = {
        id:courtMemberId(r, 'g' + generation + '_ruler'),
        name:r.ruler.name,
        sex:r.ruler.sex || 'm',
        born:r.ruler.born !== undefined
          ? r.ruler.born : state.date.year - Math.max(0, r.ruler.age || 0),
        alive:true,
        parentId:null,
        childIds:[],
        charId:null,
        role:null
      };
      s.members[m.id] = m;
      addLivingMember(s, m);
      s.rulerMemberId = m.id;
      for (const id in s.members) {
        const child = s.members[id];
        /* The consort is the ruler's spouse, never their child, and their
           parentId is legitimately null. */
        if (id === m.id || child.role === 'consort' ||
            (child.parentId || null) !== null) continue;
        // A minor founder's seeded court is collateral, not their children.
        if (child.born - m.born < 16) continue;
        child.parentId = m.id;
        m.childIds.push(id);
      }
    }
    m.name = r.ruler.name;
    m.sex = r.ruler.sex || m.sex || 'm';
    m.born = r.ruler.born !== undefined
      ? r.ruler.born : (m.born !== undefined
        ? m.born : state.date.year - Math.max(0, r.ruler.age || 0));
    m.alive = true;
    m.childIds = m.childIds || [];
    return m;
  }

  FB.realmRulerCharacterSnapshot = function (state, rid) {
    const r = state && state.realms && state.realms[rid];
    const s = r && r.succession;
    const m = s && s.rulerMemberId && s.members &&
      s.members[s.rulerMemberId];
    const c = m && m.charId && state.chars && state.chars[m.charId];
    if (!r || !r.alive || rid === 'player' || !c || c.dead) return null;
    return c;
  };

  function realmMartial(state, c) {
    return FB.skillSnapshot ? FB.skillSnapshot(state, c, 'mar') :
      FB.skillOf(c, 'mar');
  }

  FB.realmRulerCharacter = function (state, rid) {
    const r = state && state.realms && state.realms[rid];
    const c = FB.realmRulerCharacterSnapshot(state, rid);
    if (!c) return null;
    r.ruler.name = c.name;
    r.ruler.sex = c.sex;
    r.ruler.culture = c.culture;
    r.ruler.born = c.born;
    r.ruler.age = Math.max(0, FB.ageOf(c, state.date.year));
    r.ruler.mar = realmMartial(state, c);
    r.ruler.trait = c.traits && c.traits.length ? c.traits[0] : null;
    return c;
  };

  FB.realmIdForRulerCharacter = function (state, value) {
    const c = typeof value === 'string'
      ? state && state.chars && state.chars[value] : value;
    if (!state || !c || c.dead || !state.realms) return null;
    function rulesRealm(rid) {
      const r = state.realms[rid];
      const s = r && r.succession;
      const m = s && s.rulerMemberId && s.members &&
        s.members[s.rulerMemberId];
      return r && r.alive && rid !== 'player' && m && m.charId === c.id;
    }
    /* Prefer the character's inherited royal-line identity when it is also
       the crown they currently wear. A living abdication may put a character
       on a second throne without overwriting that existing descendant claim,
       so fall back to the compact ruler roots. */
    if (c.royalLine && rulesRealm(c.royalLine.realmId)) {
      return c.royalLine.realmId;
    }
    /* Verify the cached answer before trusting it. A stale entry becomes a
       miss rather than a lie: drop it and pay the scan once. The failure this
       guards against is quiet and expensive - a stale entry would let the
       player's mortality loop kill a ruler the realm simulation believes is
       alive, straight into the save. */
    const cached = rulerIndex[c.id];
    if (cached !== undefined) {
      if (rulesRealm(cached)) return cached;
      dropRulerIndex(c.id);
    } else if (rulerIndexState === state) {
      /* A complete index answers a miss without touching a realm. This is the
         whole point: without it the yearly pass pays a full realm scan for
         every record that is not a reigning ruler, which is the overwhelming
         majority of them, and the cost is O(records x realms) a year. */
      return null;
    }
    for (const rid in state.realms) {
      if (rulesRealm(rid)) {
        indexRuler(c.id, rid);
        return rid;
      }
    }
    return null;
  };

  FB.isReigningRealmRuler = function (state, value) {
    return !!FB.realmIdForRulerCharacter(state, value);
  };

  FB.materializeRealmRuler = function (state, rid, opts) {
    const r = state && state.realms && state.realms[rid];
    if (!r || !r.alive || !r.ruler || rid === 'player') return null;
    const m = ensureRealmRulerMember(state, rid);
    if (!m) return null;
    if (restoringDetachedCourtCharacter(state, rid, m, opts)) return null;
    let c = m.charId && state.chars[m.charId];
    if (c && !c.dead) {
      indexRuler(c.id, rid);
      linkMaterializedRoyalFamily(state, r.succession, m, c, opts);
      return FB.realmRulerCharacter(state, rid);
    }
    c = recoverCourtCharacter(state, rid, m);
    if (c) {
      indexRuler(c.id, rid);
      linkMaterializedRoyalFamily(state, r.succession, m, c, opts);
      return FB.realmRulerCharacter(state, rid);
    }
    const charId = freeCourtCharId(state, m.id);
    if (!charId) return null;
    const cap = FB.world.byId[r.capital];
    const trait = r.ruler.trait && FBDATA.traits[r.ruler.trait]
      ? [r.ruler.trait] : [];
    const standing = storedRealmStanding(state, rid);
    c = FB.withSeed(courtScope(state, rid, m.id), function () {
      return FB.makeCharacter(state, {
        id:charId,
        name:r.ruler.name,
        sex:r.ruler.sex || 'm',
        culture:r.ruler.culture || (cap && cap.culture),
        religion:courtReligion(state, r, cap),
        born:m.born,
        dyn:memberHouse(r, m),
        station:FB.realmRank.isRoyal(r, state) ? 4 : 3,
        quality:Math.max(2, r.rank + 1),
        traits:trait,
        opinion:standing
      });
    });
    c.health = 8;
    /* r.ruler.mar is the effective war-strength projection. Reconstruct the
       base skill beneath this character's trait/equipment bonuses so eager
       loading or a later repair cannot add those bonuses twice. */
    const projectedMartial = Math.max(0, Number(r.ruler.mar) || 0);
    const generatedBaseMartial = Number(c.skills.mar) || 0;
    const martialBonus = realmMartial(state, c) - generatedBaseMartial;
    c.skills.mar = Math.max(0, projectedMartial - martialBonus);
    if (r.ruler.generated === true) c.generated = true;
    c.royalLine = { realmId:rid, memberId:m.id };
    c.realmStanding = standing;
    m.charId = c.id;
    indexRuler(c.id, rid);
    linkMaterializedRoyalFamily(state, r.succession, m, c, opts);
    return FB.realmRulerCharacter(state, rid) || c;
  };

  /* ---------- court records: eager for the living, compact for the dead ----
     The living court is map-bound and flat. Everything past that is dead
     accumulation, and the succession member already holds what the game needs
     about the dead: a name, dates, and parent/child links. */

  /* Is this record a living realm's court character rather than someone the
     player's own systems own? O(1) through the stored royal line. */
  FB.isCourtCharacter = function (state, c) {
    const line = c && c.royalLine;
    if (!state || !line || !state.realms) return false;
    const r = state.realms[line.realmId];
    const s = r && r.alive && r.succession;
    const m = s && s.members && s.members[line.memberId];
    return !!(m && m.charId === c.id);
  };

  /* Can the player still navigate to this character? Cultivation opinion
     alone deliberately does not count: standing lives in the realm-keyed
     store FB.syncRealmRulerStanding mirrors and survives compaction without
     the record. Everything that can put this person in front of the player
     again does count, and a missed reference class is the likeliest bug here,
     so the check errs toward keeping the record. */
  FB.courtRecordRetained = function (state, c, kinById, familyLinks) {
    if (FB.startSelectionReferencesCharacter && FB.startSelectionReferencesCharacter(state, c && c.id)) return true;
    if (FB.governments.support && FB.governments.support.referencesCharacter(state, c && c.id)) return true;
    if (FB.mobile && FB.mobile.referencesCharacter(state, c && c.id)) return true;
    if (FB.expeditionPreparation && FB.expeditionPreparation.referencesCharacter(state, c && c.id)) return true;
    if (!state || !c || !state.player) return false;
    if (FB.religiousInstitutionReferencesCharacter && FB.religiousInstitutionReferencesCharacter(state,c.id)) return true;
    if (FB.holyWarCauseReferencesCharacter && FB.holyWarCauseReferencesCharacter(state,c.id)) return true;
    if (FB.industryLaws && FB.industryLaws.referencesCharacter(state, c.id)) return true;
    if (FB.productionEconomy && FB.productionEconomy.referencesCharacter(state,c.id)) return true;
    if (FB.siegeSupport && FB.siegeSupport.referencesCharacter(state,c.id)) return true;
    if (FB.maritimeWork && FB.maritimeWork.referencesCharacter(state,c.id)) return true;
    if (FB.relayServices && FB.relayServices.referencesCharacter(state,c.id)) return true;
    if (FB.buildingSeasons && FB.buildingSeasons.referencesCharacter(state,c.id)) return true;
    if (FB.buildingOperations.referencesInputCharacter(state,c.id)) return true;
    if (FB.publicAdministrationReferencesCharacter && FB.publicAdministrationReferencesCharacter(state,c.id)) return true;
    if (FB.federateReferencesCharacter && FB.federateReferencesCharacter(state, c.id)) return true;
    if (FB.settlementLordshipReferencesCharacter &&
        FB.settlementLordshipReferencesCharacter(state, c.id)) return true;
    if (FB.tournaments && FB.tournaments.referencesCharacter(state, c.id)) return true;
    const p = state.player;
    if (c.id === p.charId || p.courtingId === c.id) return true;
    if (c.items && c.items.length) return true;
    if (p.loadouts && p.loadouts[c.id]) return true;
    for (const role in state.roles) if (state.roles[role] === c.id) return true;
    /* Live attention on this exact person, as distinct from the standing it
       earns. The standing is realm-keyed and survives compaction on its own;
       an assignment, a journey under way to visit them, and the friend and
       rival contact clocks are all references the player's own UI resolves
       back through state.chars, and each would break on a missing record. */
    if (p.socialAttention && p.socialAttention[c.id]) return true;
    if (p.travel && p.travel.targetCharId === c.id) return true;
    if (p.friendContacts && p.friendContacts[c.id]) return true;
    if (p.rivalContacts && p.rivalContacts[c.id]) return true;
    const me = state.chars[p.charId];
    if (!me) return false; // no protagonist yet: nothing to navigate from
    if (me.spouseId === c.id || c.spouseId === me.id ||
        me.betrothedId === c.id || c.betrothedId === me.id ||
        (me.childrenIds || []).indexOf(c.id) >= 0) return true;
    /* A tie to anyone outside this court is a thread the player can follow.
       Court couples are married to each other and are not such a thread. */
    const partnerId = c.spouseId || c.betrothedId;
    const partner = partnerId && state.chars[partnerId];
    if (partner && !FB.isCourtCharacter(state, partner)) return true;
    const kin = kinById || FB.kinOf(state).byId;
    if (kin[c.id]) return true;
    /* A divorced generated spouse may no longer be the protagonist's kin,
       while still being a parent the living player-descendant tree resolves.
       Keep that parent record so compaction cannot null the child's lineage. */
    for (const childId of (c.childrenIds || [])) {
      const child = state.chars[childId];
      if (child && !child.dead &&
          FB.playerDescendantKind(state, child.id)) return true;
    }
    if (FB.isHouseholdCharacter &&
        FB.isHouseholdCharacter(state, c.id, familyLinks)) return true;
    if (FB.retainerRecord && FB.retainerRecord(state, c.id)) return true;
    if (FB.papalOfficeOf && FB.papalOfficeOf(state, c)) return true;
    if (FB.abbeyRetainsCharacter && FB.abbeyRetainsCharacter(state, c.id)) return true;
    if (FB.isPapalClaimant && FB.isPapalClaimant(state, c)) return true;
    if (p.royalCompact && c.royalLine &&
        p.royalCompact.realmId === c.royalLine.realmId) return true;
    /* Court records are materialized from the succession tree and never join
       a province roster, but a mod or an odd save could have put one in the
       realm capital's; that is the only roster they could plausibly sit in. */
    const home = c.royalLine && state.realms[c.royalLine.realmId];
    const roster = home && state.provChars && state.provChars[home.capital];
    if (Array.isArray(roster) && roster.indexOf(c.id) >= 0) return true;
    return false;
  };

  /* Death of a court character. Retention is read before FB.killChar, because
     that path severs exactly the links the predicate consults. */
  FB.courtMemberDied = function (state, member, c, opts) {
    if (!member || !c) return false;
    opts = opts || {};
    const retained = opts.retained !== undefined
      ? opts.retained
      : FB.courtRecordRetained(state, c, opts.kinById, opts.familyLinks);
    if (!c.dead && FB.killChar) {
      FB.killChar(state, c, { familyLinks:opts.familyLinks });
    }
    member.alive = false;
    if (retained) return false;
    return FB.compactCourtRecord(state, member, c, {
      retentionChecked:true,
      kinById:opts.kinById
    });
  };

  /* Compaction: the member entry becomes the tombstone and the full record
     goes. Ordering is the subtle part - the member is marked dead first, so
     FB.refreshRealmSuccession can never mistake a compacted member for a
     living one whose character merely went missing. Forward-only: this runs
     in the death path and never retroactively over a loaded save, where dead
     materialized royals the player once met are already present.

     The retention decision belongs to the caller, made before FB.killChar
     severed the links it reads. Direct callers keep a one-way defensive
     re-check; a yearly mortality caller marks its snapshot answer checked so
     each corpse does not rebuild the family index. */
  FB.compactCourtRecord = function (state, member, c, opts) {
    if (!state || !member || !c || member.charId !== c.id) return false;
    if (member.alive !== false) return false;
    opts = opts || {};
    if (!opts.retentionChecked &&
        FB.courtRecordRetained(
          state, c, opts.kinById, opts.familyLinks)) return false;
    member.name = c.name;
    member.dyn = c.dyn;
    member.born = c.born;
    if (c.died !== undefined) member.died = c.died;
    member.charId = null;
    dropRulerIndex(c.id);
    detachCourtRecord(state, c);
    delete state.chars[c.id];
    if (FB.syncLinkedRoyalCourts && c.royalLine)
      FB.syncLinkedRoyalCourts(state, c.royalLine.realmId);
    if (FB.touchFamily) FB.touchFamily();
    return true;
  };

  /* A realm can die under its court - escheat, conquest, absorption. Those
     characters stop being court characters and fall back to the player's own
     yearly pass, so their deaths compact from there instead. Without this the
     record count would track how many realms had risen and fallen rather than
     how large the map is, which is the whole property this design buys.

     Callers decide retention before the death, not here: FB.killChar severs
     the links FB.courtRecordRetained reads, so a spouse or betrothed asked
     about afterwards would read as a stranger and lose their record. */
  FB.compactRoyalRecordOnDeath = function (state, c, opts) {
    if (!state || !c || !c.dead || !c.royalLine) return false;
    const r = state.realms && state.realms[c.royalLine.realmId];
    const s = r && r.succession;
    const m = s && s.members && s.members[c.royalLine.memberId];
    if (m && m.charId === c.id) {
      m.alive = false;
      return FB.compactCourtRecord(state, m, c, opts);
    }
    dropRulerIndex(c.id);
    detachCourtRecord(state, c);
    delete state.chars[c.id];
    if (FB.touchFamily) FB.touchFamily();
    return true;
  };

  /* Leave no link pointing at a record that is about to stop existing. The
     compact tree keeps the genealogy through member parentId/childIds, so
     nothing about the family is lost with the character fields. */
  function detachCourtRecord(state, c) {
    const parents = [c.fatherId && state.chars[c.fatherId],
      c.motherId && state.chars[c.motherId]];
    for (const parent of parents) {
      if (!parent || !Array.isArray(parent.childrenIds)) continue;
      const i = parent.childrenIds.indexOf(c.id);
      if (i >= 0) parent.childrenIds.splice(i, 1);
    }
    for (const id of (c.childrenIds || [])) {
      const child = state.chars[id];
      if (!child) continue;
      if (child.fatherId === c.id) child.fatherId = null;
      if (child.motherId === c.id) child.motherId = null;
      if (Array.isArray(child.stepParentIds)) {
        const i = child.stepParentIds.indexOf(c.id);
        if (i >= 0) child.stepParentIds.splice(i, 1);
      }
    }
  }

  function releaseRulerHouseholdAssignments(state, c) {
    const p = state.player || {};
    if (FB.unassignEnterpriseWorker) {
      FB.unassignEnterpriseWorker(state, c.id);
    } else {
      for (const enterprise of (p.enterprises || [])) {
        const ids = [];
        if (enterprise.workerId) ids.push(enterprise.workerId);
        for (const workerId of (enterprise.workerIds || [])) {
          if (ids.indexOf(workerId) < 0) ids.push(workerId);
        }
        if (ids.indexOf(c.id) < 0) continue;
        const remaining = ids.filter(function (workerId) {
          return workerId !== c.id;
        });
        enterprise.workerId = remaining[0] || null;
        if (remaining.length > 1) enterprise.workerIds = remaining;
        else if (enterprise.workerIds !== undefined) delete enterprise.workerIds;
        if (enterprise.workerLocked !== undefined) {
          delete enterprise.workerLocked;
        }
      }
    }
    if (p.familyOffices) {
      for (const office in p.familyOffices) {
        if (p.familyOffices[office] === c.id) delete p.familyOffices[office];
      }
    }
    if (Array.isArray(p.retainers)) {
      p.retainers = p.retainers.filter(function (record) {
        return !record || record.charId !== c.id;
      });
    }
    for (const id in state.chars) {
      const student = state.chars[id];
      if (!student || !student.edu || student.edu.tutorId !== c.id) continue;
      student.edu.tutorId = null;
      if (student.edu.school === 'master') student.edu.school = null;
    }
    if (state.agency && state.agency.familyAmbitions) {
      delete state.agency.familyAmbitions[c.id];
    }
    if (p.loadouts) delete p.loadouts[c.id];
    if (FB.setProtected) FB.setProtected(state, 'staffingWorker', c.id, false);
    if (c.role === 'retainer') c.role = null;
  }

  /* Install an existing ordinary character as the ruler of a generated
     realm. Settlement beneficiaries keep their personal parents, spouse,
     children, dynasty, career history, betrothal, and relationships. Work,
     household office, retainer, family-agency, tutoring, and armory
     assignments end because the new ruler now governs a separate household. */
  FB.assignRealmRulerCharacter = function (state, realmId, charId, options) {
    const realm = state && state.realms && state.realms[realmId];
    const c = state && state.chars && state.chars[charId];
    if (!realm || !realm.alive ||
        (!realm.generated && !(options && options.replaceAuthored)) ||
        realmId === 'player' || !c || c.dead ||
        FB.isReigningRealmRuler(state, c)) return false;
    const priorRuler = FB.realmRulerCharacterSnapshot(state, realmId);
    const personalStanding = FB.standingOf
      ? FB.standingOf(state, { kind:'character', id:c.id })
      : FB.clamp(Number(c.opinion) || 0, -100, 100);
    const generation = (realm.ruler && realm.ruler.generation !== undefined
      ? realm.ruler.generation : 1) + (options && options.replaceAuthored ? 1 : 0);
    const rootId = 'royal_' + realmId + '_' + c.id;
    const root = {
      id:rootId, name:c.name, dyn:c.dyn, sex:c.sex, born:c.born, alive:true,
      parentId:null, childIds:[], charId:c.id, role:null
    };
    const succession = {
      rulerGeneration:generation,
      rulerMemberId:rootId,
      members:{},
      order:[],
      heirId:null
    };
    succession.members[rootId] = root;
    const children = FB.childrenOf ? FB.childrenOf(state, c).filter(function (child) {
      return child && !child.dead;
    }) : [];
    children.sort(function (a, b) {
      if (a.sex !== b.sex) return a.sex === 'm' ? -1 : 1;
      return a.born - b.born;
    });
    for (const child of children) {
      const memberId = 'royal_' + realmId + '_' + child.id;
      succession.members[memberId] = {
        id:memberId,
        name:child.name,
        dyn:child.dyn,
        sex:child.sex,
        born:child.born,
        alive:true,
        parentId:rootId,
        childIds:[],
        charId:child.id,
        role:null
      };
      root.childIds.push(memberId);
      succession.order.push(memberId);
      if (!child.royalLine) {
        child.royalLine = { realmId:realmId, memberId:memberId };
      }
    }
    succession.heirId = succession.order.length ? succession.order[0] : null;
    if (options && options.replaceAuthored && priorRuler &&
        priorRuler.id !== c.id) dropRulerIndex(priorRuler.id);
    realm.succession = succession;
    realm.ruler = {
      name:c.name,
      sex:c.sex,
      culture:c.culture,
      born:c.born,
      age:FB.ageOf(c, state.date.year),
      mar:realmMartial(state, c),
      trait:c.traits && c.traits.length ? c.traits[0] : null,
      generation:generation
    };
    realm.religion = c.religion || realm.religion;
    realm.dynasty = c.dyn || FB.unnumberedName(c.name);
    c.station = Math.max(c.station || 0, FB.realmRank.isRoyal(realm, state) ? 4 : 3);
    if (!c.royalLine) c.royalLine = { realmId:realmId, memberId:rootId };
    indexRuler(c.id, realmId);
    FB.refreshRealmSuccession(state, realmId);
    if (FB.setRealmRulerStanding) {
      FB.setRealmRulerStanding(state, realmId, personalStanding);
    } else {
      c.opinion = personalStanding;
    }
    releaseRulerHouseholdAssignments(state, c);
    return realm;
  };

  /* Personal and political Standing are two views of one score while this
     exact character reigns. The marker lets direct legacy writes on either
     side reconcile. If old code has changed both legacy fields since the last
     canonical sync, the exact materialized character is the authoritative
     compatibility view. */
  function reconciledRealmRulerStanding(state, rid, c) {
    const stored = storedRealmStanding(state, rid);
    if (!c) return stored;
    let marker = Number(c.realmStanding);
    if (!isFinite(marker)) marker = stored;
    const personal = FB.clamp(Number(c.opinion) || 0, -100, 100);
    let value;
    if (stored !== marker && personal === marker) value = stored;
    else if (personal !== marker && stored === marker) value = personal;
    else if (personal !== marker && stored !== marker) value = personal;
    else value = marker;
    return FB.clamp(Number(value) || 0, -100, 100);
  }

  FB.realmRulerStandingSnapshot = function (state, rid) {
    const stored = reconciledRealmRulerStanding(state, rid,
      FB.realmRulerCharacterSnapshot(state, rid));
    return FB.faithAdjustedRealmStanding
      ? FB.faithAdjustedRealmStanding(state, rid, stored) : stored;
  };

  function syncRealmRulerStandingFor(state, rid, c) {
    let value = reconciledRealmRulerStanding(state, rid, c);
    value = writeStoredRealmStanding(state, rid, value);
    if (c) {
      c.opinion = value;
      c.realmStanding = value;
    }
    return FB.faithAdjustedRealmStanding
      ? FB.faithAdjustedRealmStanding(state, rid, value) : value;
  }

  FB.syncRealmRulerStanding = function (state, rid) {
    return syncRealmRulerStandingFor(state, rid,
      FB.realmRulerCharacter(state, rid));
  };

  FB.setRealmRulerStanding = function (state, rid, value) {
    value = writeStoredRealmStanding(state, rid, value);
    if (FB.markRealmStandingFaithBaseline) {
      FB.markRealmStandingFaithBaseline(state, rid);
    }
    const c = FB.realmRulerCharacter(state, rid);
    if (c) {
      c.opinion = value;
      c.realmStanding = value;
    }
    return value;
  };

  FB.syncMaterializedRealmRulers = function (state) {
    if (!state || !state.realms) return;
    for (const rid in state.realms) {
      const c = FB.realmRulerCharacter(state, rid);
      if (c) syncRealmRulerStandingFor(state, rid, c);
    }
  };

  /* The compact tree still enforces the ordinary close-blood marriage bar.
     Sibling members share one parent (including a materialized ruler root);
     cousins remain eligible, matching the full-character kin rules. */
  function royalKinshipDegreeFromSuccession(a, b, succession) {
    const members = succession && succession.members;
    const ma = members && members[a.royalLine.memberId];
    const mb = members && members[b.royalLine.memberId];
    if (!ma || !mb) return 'unrelated';
    if (ma.id === mb.id) return 'self';
    if (succession.authoredCourt) {
      function parents(m) { return [m.fatherId || m.parentId, m.motherId].filter(Boolean); }
      function authoredSiblings(x, y) {
        return !!x && !!y && x.id !== y.id &&
          ((x.siblingIds || []).indexOf(y.id) >= 0 || parents(x).some(function (id) {
            return parents(y).indexOf(id) >= 0;
          }));
      }
      const aParents = parents(ma), bParents = parents(mb);
      if (aParents.indexOf(mb.id) >= 0 || bParents.indexOf(ma.id) >= 0) return 'parent_child';
      if (authoredSiblings(ma, mb)) return 'full_sibling';
      if (aParents.some(function (id) { return authoredSiblings(members[id], mb); }) ||
          bParents.some(function (id) { return authoredSiblings(members[id], ma); })) return 'avuncular';
      if (aParents.some(function (id) { return members[id] && parents(members[id]).indexOf(mb.id) >= 0; }) ||
          bParents.some(function (id) { return members[id] && parents(members[id]).indexOf(ma.id) >= 0; })) return 'grandparent';
      if (aParents.some(function (id) { return bParents.some(function (other) {
        return authoredSiblings(members[id], members[other]);
      }); })) return 'cousin';
      return 'unrelated';
    }
    if (ma.parentId === mb.id || mb.parentId === ma.id) return 'parent_child';
    function siblings(x, y) {
      return !!x && !!y && x.id !== y.id &&
        !!x.parentId && x.parentId === y.parentId;
    }
    if (siblings(ma, mb)) return 'full_sibling';
    const pa = ma.parentId && members[ma.parentId];
    const pb = mb.parentId && members[mb.parentId];
    if ((pa && siblings(pa, mb)) || (pb && siblings(pb, ma))) return 'avuncular';
    if ((pa && pa.parentId === mb.id) || (pb && pb.parentId === ma.id)) {
      return 'grandparent';
    }
    if (pa && pb && siblings(pa, pb)) return 'cousin';
    return 'unrelated';
  }

  function royalCloseKinFromSuccession(a, b, succession) {
    const degree = royalKinshipDegreeFromSuccession(a, b, succession);
    return degree !== 'unrelated' && degree !== 'cousin';
  }

  FB.royalKinshipDegreeSnapshot = function (state, a, b) {
    const linked = FB.linkedRoyalKinSnapshot && FB.linkedRoyalKinSnapshot(state, a, b);
    if (linked) return royalKinshipDegreeFromSuccession(linked.a, linked.b, linked.family);
    if (!a || !b || !a.royalLine || !b.royalLine ||
        a.royalLine.realmId !== b.royalLine.realmId) return 'unrelated';
    const r = state.realms[a.royalLine.realmId];
    return r ? royalKinshipDegreeFromSuccession(a, b, r.succession) : 'unrelated';
  };

  FB.royalCloseKinSnapshot = function (state, a, b) {
    const linked = FB.linkedRoyalKinSnapshot && FB.linkedRoyalKinSnapshot(state, a, b);
    if (linked) return royalCloseKinFromSuccession(linked.a, linked.b, linked.family);
    if (!a || !b || !a.royalLine || !b.royalLine ||
        a.royalLine.realmId !== b.royalLine.realmId) return false;
    const r = state.realms[a.royalLine.realmId];
    return !!(r && royalCloseKinFromSuccession(a, b, r.succession));
  };

  FB.royalCloseKin = function (state, a, b) {
    const linked = FB.linkedRoyalKinSnapshot && FB.linkedRoyalKinSnapshot(state, a, b);
    if (linked) return royalCloseKinFromSuccession(linked.a, linked.b, linked.family);
    if (!a || !b || !a.royalLine || !b.royalLine ||
        a.royalLine.realmId !== b.royalLine.realmId) return false;
    const r = state.realms[a.royalLine.realmId];
    const succession = r && FB.ensureRealmSuccession(state, r.id);
    return !!(succession &&
      royalCloseKinFromSuccession(a, b, succession));
  };

  FB.registerRoyalBirth = function (state, child, father, mother) {
    const existingLine = child && child.royalLine;
    const existingRealm = existingLine && state.realms[existingLine.realmId];
    const existingFamily = existingRealm && existingRealm.succession;
    if (existingFamily && existingFamily.authoredCourt &&
        existingFamily.members[existingLine.memberId] &&
        existingFamily.members[existingLine.memberId].charId === child.id) return;
    const candidates = [];
    if (father && father.royalLine) candidates.push(father);
    if (mother && mother.royalLine) candidates.push(mother);
    const compact = state.player && state.player.royalCompact;
    let royal = null;
    if (compact) {
      for (const candidate of candidates) {
        if (candidate.royalLine.realmId === compact.realmId) {
          royal = candidate;
          break;
        }
      }
    }
    if (!royal) {
      for (const candidate of candidates) {
        const candidateRealm = state.realms[candidate.royalLine.realmId];
        if (candidateRealm && candidateRealm.alive) {
          royal = candidate;
          break;
        }
      }
    }
    if (!royal || !child) return;
    const line = royal.royalLine;
    const r = state.realms[line.realmId];
    const s = r && FB.ensureRealmSuccession(state, line.realmId);
    const parent = s && s.members[line.memberId];
    if (!r || !s || !parent) return;
    /* Match the pre-eager counter movement without letting it define the
       durable member identity. */
    FB.uid();
    const m = {
      id:courtMemberId(r, 'child_' + child.id),
      name: child.name,
      dyn: child.dyn,
      sex: child.sex,
      born: child.born,
      alive: !child.dead,
      parentId: parent.id,
      childIds: [],
      charId: child.id,
      role: null
    };
    if (s.authoredCourt) {
      for (const key of ['fatherId','motherId']) {
        const person = key === 'fatherId' ? father : mother;
        const birthLine = person && person.royalLine;
        if (birthLine && birthLine.realmId === r.id && s.members[birthLine.memberId]) {
          m[key] = birthLine.memberId;
          const other = s.members[birthLine.memberId];
          if (other.id !== parent.id && other.childIds.indexOf(m.id) < 0) other.childIds.push(m.id);
        }
      }
      m.parentId = m.fatherId || m.motherId || parent.id;
    }
    s.members[m.id] = m;
    parent.childIds = parent.childIds || [];
    parent.childIds.push(m.id);
    child.royalLine = { realmId: r.id, memberId: m.id };
    if (s.rulerMemberId === parent.id) {
      const children = orderedMemberIds(s, parent.id);
      const rest = s.order.filter(function (id) { return children.indexOf(id) < 0; });
      s.order = children.concat(rest);
      if (s.authoredCourt) {
        s.dynasticOrder = children.concat((s.dynasticOrder || []).filter(function (id) {
          return children.indexOf(id) < 0;
        }));
      }
    }
    FB.refreshRealmSuccession(state, r.id);
    if (FB.syncLinkedRoyalCourts) FB.syncLinkedRoyalCourts(state, r.id);
  };

  function advanceRealmAfterRulerDeath(state, rid) {
    const appointedTenureEnds = FB.feudalTenureEndsAtDeath &&
      FB.feudalTenureEndsAtDeath(state, rid);
    const appointedTenure = appointedTenureEnds && FB.feudalContractOf
      ? FB.feudalContractOf(state, rid).tenure : null;
    const heir = FB.advanceRealmSuccession(state, rid);
    if (appointedTenureEnds && state.realms[rid] && state.realms[rid].alive &&
        FB.revertFeudalRealm) {
      FB.revertFeudalRealm(state, rid, appointedTenure);
    }
    return heir;
  }

  FB.royalCharDied = function (state, c, reigningRealmId) {
    if (!state || !state.realms || !c) return;
    const line = c.royalLine;
    const r = line && state.realms[line.realmId];
    const s = r && (r.alive
      ? FB.ensureRealmSuccession(state, line.realmId) : r.succession);
    const m = s && s.members[line.memberId];
    const advanced = {};
    if (m) {
      m.alive = false;
      delete s.openingPreferredId;
      if (s.rulerMemberId === m.id && r.alive && !s.settlementGenealogy) {
        advanceRealmAfterRulerDeath(state, r.id);
        advanced[r.id] = 1;
      } else if (r.alive) {
        FB.refreshRealmSuccession(state, r.id);
      }
    }
    /* royalLine is the person's birth claim, not necessarily the throne they
       currently wear. killChar captured the indexed crown before marking the
       character dead. An ordinary court death therefore stops here instead
       of scanning every realm; a real ruler still scans the roots so every
       corrupted legacy duplicate advances along with the legitimate crown. */
    if (FB.syncLinkedRoyalCourts && line) FB.syncLinkedRoyalCourts(state, line.realmId);
    if (!reigningRealmId) return;
    for (const rid in state.realms) {
      if (advanced[rid] || rid === 'player') continue;
      const realm = state.realms[rid];
      const succession = realm && realm.alive && realm.succession;
      const root = succession && succession.rulerMemberId &&
        succession.members && succession.members[succession.rulerMemberId];
      if (!root || root.charId !== c.id) continue;
      root.alive = false;
      advanceRealmAfterRulerDeath(state, rid);
      advanced[rid] = 1;
    }
  };

  /* Older fallback heirs were always attached as children, even when the
     ruler was a minor. Only the generator's own heir ids are repaired; real
     births and adoptions keep their recorded genealogy. Identity, descendants
     and succession order survive, and a second ensure makes no further change. */
  function repairGeneratedRoyalHeirs(state, r) {
    const s = r.succession;
    if (!s || !s.members || s.papalElective) return false;
    const prefix = 'royal_' + r.id + '_';
    let changed = false;
    for (const id in s.members) {
      const member = s.members[id];
      if (!member || id.indexOf(prefix) !== 0 ||
          !/^g\d+_heir\d+$/.test(id.slice(prefix.length))) continue;
      const parent = member.parentId && s.members[member.parentId];
      if (!parent || !(member.born - parent.born < 16)) continue;
      const ancestor = parent.parentId && s.members[parent.parentId];
      const replacement = ancestor && ancestor.id !== member.id &&
        member.born - ancestor.born >= 16 &&
        member.born <= royalLastBirthYear(state, ancestor) ? ancestor : null;
      member.parentId = replacement ? replacement.id : null;
      parent.childIds = (parent.childIds || []).filter(function (childId) {
        return childId !== id;
      });
      if (replacement) {
        replacement.childIds = replacement.childIds || [];
        if (replacement.childIds.indexOf(id) < 0) replacement.childIds.push(id);
      }
      const c = member.charId && state.chars[member.charId];
      const cid = member.charId || courtCharId(id);
      const oldParentId = parent.charId || courtCharId(parent.id);
      const oldParent = state.chars[oldParentId];
      if (oldParent) {
        oldParent.childrenIds = (oldParent.childrenIds || []).filter(function (childId) {
          return childId !== cid;
        });
      }
      if (c) {
        if (c.fatherId === oldParentId) c.fatherId = null;
        if (c.motherId === oldParentId) c.motherId = null;
        linkMaterializedRoyalFamily(state, s, member, c, { bulk:true });
      }
      changed = true;
    }
    if (changed && FB.touchFamily) FB.touchFamily();
    return changed;
  }

  function royalLastBirthYear(state, member) {
    const c = member.charId && state.chars[member.charId];
    const died = member.died !== undefined ? member.died : c && c.died;
    return died !== undefined && died !== null
      ? Math.min(state.date.year, died) : state.date.year;
  }

  function royalHasPlayerFamily(state, member) {
    const me = state.player && state.chars[state.player.charId];
    const c = member && member.charId && state.chars[member.charId];
    if (!me || !c) return false;
    if (c.id === me.id || c.spouseId === me.id || me.spouseId === c.id ||
        c.betrothedId === me.id || me.betrothedId === c.id) return true;
    const familyLinks = royalMortalityContext && royalMortalityContext.state === state &&
      royalMortalityContext.familyLinks;
    const kin = familyLinks && familyLinks.kinById || FB.kinOf(state).byId;
    if (kin[c.id] || kin[c.betrothedId]) return true;
    return FB.spousesSnapshot(state, c).some(function (spouse) {
      return spouse.id === me.id || !!kin[spouse.id];
    });
  }

  function makeHeirIfEmpty(state, r, s) {
    if (s.order.length) return null;
    if (FB.governments.successionForRealm(state,r.id).repairEmpty === false) return null;
    if (FB.mobile && FB.mobile.settledPrincipal(state,r.id)) return null;
    const ruler = s.rulerMemberId && s.members[s.rulerMemberId];
    const rulerAge = ruler ? state.date.year - ruler.born : r.ruler.age;
    const ancestor = ruler && ruler.parentId && s.members[ruler.parentId];
    let parent = rulerAge >= 16 ? ruler :
      (ancestor && state.date.year - ancestor.born >= 16 ? ancestor : null);
    /* The compact-house fallback is not a birth. Authored family graphs and
       the player's known family must never gain invented parent/child links
       to keep a throne occupied. A parentless court successor preserves the
       existing recovery mechanism; recorded births retain their own owner. */
    if (s.authoredCourt || royalHasPlayerFamily(state, ruler) || royalHasPlayerFamily(state, parent)) {
      parent = null;
    }
    let ageMin = parent ? state.date.year - royalLastBirthYear(state, parent) : 0;
    if (parent && state.date.year - parent.born - 16 < ageMin) {
      parent = null;
      ageMin = 0;
    }
    const parentId = parent ? parent.id : null;
    const ageMax = parent ? Math.max(ageMin, Math.min(8,
      state.date.year - parent.born - 16)) : 8;
    const generation = s.rulerGeneration === undefined ? 1 : s.rulerGeneration;
    let ordinal = 0;
    let key = 'g' + generation + '_heir' + ordinal;
    while (s.members[courtMemberId(r, key)]) {
      ordinal++;
      key = 'g' + generation + '_heir' + ordinal;
    }
    /* Scoped like every other court draw, so a line repaired during the yearly
       tick and the same line repaired while loading an old save agree. */
    const m = newRoyalMember(state, r, parentId, ageMax, {
      key:key,
      ageMin:ageMin,
      scope:courtScope(state, r.id, key)
    });
    s.members[m.id] = m;
    if (parentId && s.members[parentId]) {
      s.members[parentId].childIds = s.members[parentId].childIds || [];
      s.members[parentId].childIds.push(m.id);
    }
    s.order = [m.id];
    s.heirId = m.id;
    if (s.authoredCourt) {
      if (s.members[parentId] && s.members[parentId].sex === 'm') m.fatherId = parentId;
      else m.motherId = parentId;
      m.generated = true;
      s.dynasticOrder = [m.id];
    }
    addLivingMember(s, m);
    return m;
  }

  FB.advanceRealmSuccession = function (state, rid, opts) {
    opts = opts || {};
    const r = state.realms[rid];
    if (!r || isPapalTerritorialRealm(state, rid) ||
        (r.succession && r.succession.papalElective)) return null;
    const policy = FB.governments.successionForRealm(state, rid);
    const vacancy = policy.vacancy(state, rid, { cause:opts.cause || 'death' });
    if (!vacancy.allowed) return null;
    const serfTenure = FB.activeSerfTenure && FB.activeSerfTenure(state);
    const serfHomeHolder = serfTenure &&
      (state.holder && state.holder[serfTenure.provinceId] ||
        state.owner && state.owner[serfTenure.provinceId]);
    const serfHomeSovereign = serfHomeHolder && FB.topRealm
      ? FB.topRealm(state, serfHomeHolder) : serfHomeHolder;
    const serfAuthorityCause = serfHomeHolder === rid
      ? 'holder_succession'
      : (serfHomeSovereign === rid ? 'sovereign_change' : null);
    const serfAuthorityBefore = serfAuthorityCause &&
      FB.serfHomeAuthority ? FB.serfHomeAuthority(state) : null;
    const s = FB.ensureRealmSuccession(state, rid);
    if (!s) return null;
    delete s.openingPreferredId;
    const formerPlayerAlliance = rid !== 'player' &&
      FB.areAllied(state, 'player', rid);
    FB.refreshRealmSuccession(state, rid);
    if (!policy.selectionManaged) makeHeirIfEmpty(state, r, s);
    const outgoing = s.rulerMemberId && s.members[s.rulerMemberId];
    if (outgoing && outgoing.reignGeneration === undefined) {
      outgoing.reignGeneration = FB.realmRulerGeneration
        ? FB.realmRulerGeneration(state, rid)
        : (r.ruler && r.ruler.generation || 1);
    }
    const outgoingCharacter = outgoing && outgoing.charId &&
      state.chars[outgoing.charId];
    if (outgoingCharacter && FB.noteCharacterStatus &&
        FB.realmRulerTitleSnapshot) {
      FB.noteCharacterStatus(state, outgoingCharacter,
        FB.realmRank.tier(r, state, 1),
        FB.realmRulerTitleSnapshot(state, r, outgoingCharacter));
    }
    let heirId = null;
    let heir = null;
    let c = null;
    /* Accession itself is an eager-loading boundary. A collateral beyond the
       displayed six can still inherit, so materialize that exact member on
       its scoped court stream before reading any ruler fields. A malformed
       save may have an unrelated record squatting on the heir's derived id.
       Preserve that record and retire only the unmaterializable compact
       candidate, then continue through the line instead of freezing the
       realm on a dead throne forever. The character map makes the repair
       loop finite: after at most one attempt per occupied id, a fresh
       collateral's derived id must be free. */
    const recoveryLimit = Object.keys(state.chars || {}).length + 1;
    let recoveryAttempts = 0;
    while (recoveryAttempts < recoveryLimit) {
      if (!policy.selectionManaged) makeHeirIfEmpty(state, r, s);
      const accession = policy.accession(state, rid, { succession:s, cause:vacancy.cause });
      if (!accession || accession.realmId !== rid || accession.rulerGeneration !== s.rulerGeneration ||
          s.order.indexOf(accession.memberId) < 0) return null;
      heirId = accession.memberId;
      heir = heirId && s.members[heirId];
      if (!heir || heir.alive === false) {
        if (s.order.indexOf(heirId) >= 0) s.order.splice(s.order.indexOf(heirId), 1);
        recoveryAttempts++;
        continue;
      }
      c = heir.charId && state.chars[heir.charId];
      if (!c || c.dead) c = FB.materializeRoyalChild(state, rid, heirId);
      if (c && !c.dead) break;
      heir.alive = false;
      heir.died = state.date.year;
      FB.refreshRealmSuccession(state, rid);
      recoveryAttempts++;
    }
    if (!heir || !c || c.dead) return null;
    if (heir.branchRef && FB.absorbRoyalBranch)
      FB.absorbRoyalBranch(state, rid, heir.branchRef.realmId);
    delete s.designatedHeirId;
    s.order.splice(s.order.indexOf(heirId), 1);
    /* Read the heir as a person before installing them as ruler. Once the
       crown pointer changes, the typed facade correctly resolves that same
       character through the realm store instead. */
    const heirStanding = c ? FB.standingOf(state, {
      kind:'character', id:c.id
    }) : 0;
    s.rulerMemberId = heirId;
    if (outgoing && outgoing.charId) dropRulerIndex(outgoing.charId);
    const children = orderedMemberIds(s, heirId);
    s.order = children.concat(s.order.filter(function (id) { return children.indexOf(id) < 0; }));
    if (s.authoredCourt) {
      s.dynasticOrder = children.concat((s.dynasticOrder || []).filter(function (id) {
        return id !== heirId && children.indexOf(id) < 0;
      }));
    }
    r.ruler = {
      name:c.name,
      sex:c.sex,
      culture:c.culture,
      born:c.born,
      age:FB.ageOf(c, state.date.year),
      mar:realmMartial(state, c),
      trait:c.traits && c.traits.length ? c.traits[0] : null,
      generation: (s.rulerGeneration || 1) + 1
    };
    s.rulerGeneration = r.ruler.generation;
    if (policy.publicCrown) r.dynasty = c.dyn || FB.unnumberedName(c.name);
    c.realmStanding = writeStoredRealmStanding(state, rid, heirStanding);
    c.opinion = c.realmStanding;
    if (FB.markRealmStandingFaithBaseline) {
      FB.markRealmStandingFaithBaseline(state, rid);
    }
    indexRuler(c.id, rid);
    /* Continuity of person. The heir's own record takes the throne rather
       than a fresh stub with a newly rolled martial score and temper, so the
       sheet a player spent years cultivating is the sheet that reigns.
       FB.realmRulerCharacter stays the one place that pushes character fields
       back onto r.ruler, keeping the stub a projection and not a rival truth. */
    const playerCrowned = !!(c && c.id === state.player.charId);
    if (!opts.repair && !playerCrowned && FB.noteLifeAccession) {
      FB.noteLifeAccession(state, c, FB.realmRulerTitleSnapshot(state, r, c));
    }
    if (!playerCrowned) {
      const crowned = FB.materializeRealmRuler(state, rid);
      if (crowned) FB.realmRulerCharacter(state, rid);
      /* Each generation is seeded its own consort; past ones stay in the tree
         as dated tombstones. A protagonist who inherits a throne brings their
         own household and is never handed a generated spouse. */
      if (!policy.publicCrown) {
        seedConsortMember(state, rid);
        if (COURT_EAGERNESS === 'court') FB.materializeRealmConsort(state, rid);
      }
    }
    if (!policy.selectionManaged) makeHeirIfEmpty(state, r, s);
    FB.refreshRealmSuccession(state, rid);
    /* A temporal crown can pass to a woman even when the realm also held a
       sex-gated central religious office. Revalidate immediately so the
       office becomes a vacancy instead of styling her as its holder. */
    if (FB.ensureReligiousHeads) FB.ensureReligiousHeads(state);
    FB.repairAlliances(state);
    if (!opts.repair && FB.noteDiplomaticSuccession &&
        !(c && c.id === state.player.charId)) {
      FB.noteDiplomaticSuccession(state, rid, {
        formerAlliance:formerPlayerAlliance
      });
    }
    if (!opts.repair && FB.reconcileHouseholdLoadouts) {
      FB.reconcileHouseholdLoadouts(state);
    }
    if (c && c.id === state.player.charId && FB.absorbRealm) FB.absorbRealm(state, rid, c);
    if (FB.intrigueRealmSuccession) FB.intrigueRealmSuccession(state, rid);
    if (serfAuthorityBefore && FB.serfHomeAuthority &&
        FB.noteSerfHomeTransition) {
      FB.noteSerfHomeTransition(state, serfAuthorityCause,
        serfAuthorityBefore, FB.serfHomeAuthority(state));
    }
    return heir;
  };

  function pairIds(a, b) { return a < b ? [a, b] : [b, a]; }

  FB.realmRulerGeneration = function (state, rid) {
    const r = state.realms[rid];
    return r && r.ruler && r.ruler.generation !== undefined ? r.ruler.generation : 1;
  };

  FB.repairAlliances = function (state) {
    state.alliances = state.alliances || [];
    /* validate first without allocating: the common case is a clean list,
       which keeps its array identity (callers read state.alliances or the
       return value — the content is what matters, and it is unchanged) */
    const seen = {};
    let clean = true;
    for (const a of state.alliances) {
      if (!a || !a.a || !a.b || a.a === a.b || seen[a.a] || seen[a.b]) { clean = false; break; }
      const ra = state.realms[a.a], rb = state.realms[a.b];
      if (!ra || !rb || !ra.alive || !rb.alive) { clean = false; break; }
      if (a.aGen !== FB.realmRulerGeneration(state, a.a) ||
          a.bGen !== FB.realmRulerGeneration(state, a.b)) { clean = false; break; }
      seen[a.a] = seen[a.b] = 1;
    }
    if (clean) return state.alliances;
    const out = [], occupied = {};
    for (const a of state.alliances) {
      if (!a || !a.a || !a.b || a.a === a.b || occupied[a.a] || occupied[a.b]) continue;
      const ra = state.realms[a.a], rb = state.realms[a.b];
      if (!ra || !rb || !ra.alive || !rb.alive) continue;
      if (a.aGen !== FB.realmRulerGeneration(state, a.a) ||
          a.bGen !== FB.realmRulerGeneration(state, a.b)) continue;
      occupied[a.a] = occupied[a.b] = 1;
      out.push(a);
    }
    state.alliances = out;
    return out;
  };

  FB.allianceOf = function (state, rid) {
    FB.repairAlliances(state);
    for (const a of state.alliances) if (a.a === rid || a.b === rid) return a;
    return null;
  };

  FB.allianceSnapshot = function (state, rid) {
    const alliances = state && state.alliances;
    if (!Array.isArray(alliances)) return null;
    for (const a of alliances) {
      if (!a || (a.a !== rid && a.b !== rid)) continue;
      const ra = state.realms[a.a], rb = state.realms[a.b];
      if (!ra || !rb || !ra.alive || !rb.alive) continue;
      if (a.aGen !== FB.realmRulerGeneration(state, a.a) ||
          a.bGen !== FB.realmRulerGeneration(state, a.b)) continue;
      return a;
    }
    return null;
  };

  FB.areAlliedSnapshot = function (state, a, b) {
    const p = pairIds(a, b);
    const alliance = FB.allianceSnapshot(state, p[0]);
    return !!alliance && alliance.a === p[0] && alliance.b === p[1];
  };

  FB.alliedRealm = function (state, rid) {
    const a = FB.allianceOf(state, rid);
    return a ? (a.a === rid ? a.b : a.a) : null;
  };

  FB.areAllied = function (state, a, b) {
    const p = pairIds(a, b), al = FB.allianceOf(state, p[0]);
    return !!al && al.a === p[0] && al.b === p[1];
  };

  FB.formAlliance = function (state, a, b, source) {
    const p = pairIds(a, b);
    if (p[0] === p[1] || FB.allianceOf(state, p[0]) || FB.allianceOf(state, p[1])) return false;
    const ra = state.realms[p[0]], rb = state.realms[p[1]];
    if (!ra || !rb || !ra.alive || !rb.alive) return false;
    if (FB.isRealmAtWar && (FB.isRealmAtWar(state, p[0]) || FB.isRealmAtWar(state, p[1]))) {
      return false;
    }
    state.alliances.push({
      a: p[0], b: p[1], source: source || 'diplomacy',
      aGen: FB.realmRulerGeneration(state, p[0]),
      bGen: FB.realmRulerGeneration(state, p[1])
    });
    return true;
  };

  FB.breakAlliance = function (state, rid, partner) {
    state.alliances = (state.alliances || []).filter(function (a) {
      return !((a.a === rid && (!partner || a.b === partner)) ||
        (a.b === rid && (!partner || a.a === partner)));
    });
  };

  let militaryCountyState = null, militaryCountyCache = Object.create(null);
  function militaryCountyInput(state, pid, context) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (militaryCountyState !== state) { militaryCountyState = state; militaryCountyCache = Object.create(null); }
    const records = FB.countyModifierRecords ? FB.countyModifierRecords(state, pid) : null;
    const population = state.population && state.population.counties && state.population.counties[pid];
    let reusable = !!(FB.countyPopularSupport && FB.countyPopularSupport.militaryCacheSafe &&
      FB.modBonus && FB.modBonus.militaryCacheSafe) && !(population && population.settlementCommunityProjects && Object.keys(population.settlementCommunityProjects).length);
    if (timing) {
      timing.count('Muster county input requests');
      if (!(FB.countyPopularSupport && FB.countyPopularSupport.militaryCacheSafe)) timing.count('Muster cache bypass: support reader');
      if (!(FB.modBonus && FB.modBonus.militaryCacheSafe)) timing.count('Muster cache bypass: modifier reader');
      if (population && population.settlementCommunityProjects && Object.keys(population.settlementCommunityProjects).length) timing.count('Muster cache bypass: community projects');
    }
    // These optional effects depend on wider political/population state. Keep
    // their canonical live reader until they expose a complete revision contract.
    let activeAmbition = context ? context.activeAmbition : undefined;
    if (activeAmbition === undefined) {
      activeAmbition = false;
      if (timing) timing.count('Muster ambition scans');
      for (const id in state.historicalAmbitions || {}) {
        const rec = state.historicalAmbitions[id];
        if (rec && !rec.established && state.turn < rec.endTurn) { activeAmbition = true; break; }
      }
      if (context) context.activeAmbition = activeAmbition;
    }
    if (activeAmbition) {
      if (timing) timing.count('Muster cache bypass: active ambition');
      reusable = false;
    }
    let signature = null;
    if (reusable) {
      const revolt = FB.countyInOpenRevolt && FB.countyInOpenRevolt(state, pid);
      const parts = [state.dev[pid] || 1, FB.countySupportBase(state, pid),
        FB.fiscalSupport ? FB.fiscalSupport(state, pid) : 0,
        !!(revolt && revolt.counties[pid].occupied), FBDATA.balance.commonsUprisingMinReduction,
        FBDATA.balance.commonsUprisingSupportThreshold, FBDATA.balance.commonsUprisingFullReductionSupport];
      for (const record of records || []) {
        const def = FBDATA.modifiers && FBDATA.modifiers[record.id];
        parts.push(record.id, def && def.fx,
          def && (def.recoverSupport || def.supportPerStack) ? FB.modifierEffects(state, record.id, record).commonVoice : null);
      }
      signature = JSON.stringify(parts);
      const previous = militaryCountyCache[pid];
      if (timing) {
        if (!previous) timing.count('Muster cache miss: cold county');
        else {
          if (previous.signature !== signature) timing.count('Muster cache miss: changed inputs');
          if (previous.support !== FB.countyPopularSupport || previous.modifier !== FB.modBonus) timing.count('Muster cache miss: changed reader');
        }
      }
      if (previous && previous.signature === signature && previous.support === FB.countyPopularSupport && previous.modifier === FB.modBonus) {
        if (FB.game && FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Muster county inputs retained');
        return previous.input;
      }
    }
    const development = state.dev[pid] || 1;
    const voice = FB.countyPopularSupport ? FB.countyPopularSupport(state, pid, records) : 0;
    const support = FB.clamp(1 + voice / 100, 0, 2);
    const local = FB.modBonus ? Math.max(0, 1 + FB.modBonus(state, 'levy', pid, voice, records)) : support;
    const input = { support:development * support, levy:development * local };
    if (reusable) militaryCountyCache[pid] = { signature:signature, input:input,
      support:FB.countyPopularSupport, modifier:FB.modBonus };
    else delete militaryCountyCache[pid];
    if (FB.game && FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Muster county inputs rebuilt');
    return input;
  }
  FB.aiBaseHost = function (state, rid, recruitment, countyInputs, context) {
    const captivePenalty = FB.intrigueRealmRulerCaptive &&
      FB.intrigueRealmRulerCaptive(state, rid) ? 0.8 : 1;
    const territory = recruitment || (FB.recruitmentTerritory ? FB.recruitmentTerritory(state, rid) : null);
    if (territory && !territory.rally) return 0;
    // AI hosts represent the whole campaign realm, including subordinate
    // rulers. Personal settlement capacity and stacked contract dues are not
    // additional discounts on this already scaled territorial force.
    let supportDevelopment = 0, development = 0;
    const levyDevelopment = territory ? territory.eligible.reduce(function (sum, pid) {
      let input = countyInputs && countyInputs[pid];
      if (input && FB.game && FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Muster county phase cache hits');
      if (!input) {
        input = militaryCountyInput(state, pid, context);
        if (countyInputs) countyInputs[pid] = input;
      }
      development += state.dev[pid] || 1;
      supportDevelopment += input.support;
      return sum + input.levy;
    }, 0) : 0;
    const strength = territory ? levyDevelopment * (FB.papacyRealmStrengthMultiplier
      ? FB.papacyRealmStrengthMultiplier(state, rid) : 1) : FB.realmStrength(state, rid);
    const minimum = territory ? 60 * Math.min(1, supportDevelopment / Math.max(1, development)) : 60;
    const base = Math.max(territory && territory.blocked.length ? 0 : minimum, Math.round(strength *
      FB.balanceFor(state, rid, 'levyPerDev') * (FB.balanceFor(state, rid, 'aiHostPerDev') || 0.3) *
      (1 + (FB.techBonus ? FB.techBonus(state, 'levy', rid) : 0))));
    const burden = FB.fortGarrisonBurden
      ? FB.fortGarrisonBurden(state, rid, rid, territory) : 0;
    return Math.max(0, Math.round(base * captivePenalty) - burden);
  };

  /* One numeric projection for every UI surface that describes what a realm
     can muster. AI values deliberately use the same base host raised by
     armies.js; county gross levies are a different, local quantity. */
  FB.realmHostAvailability = function (state, rid) {
    var currentBase;
    var maximum;
    if (rid === 'player') {
      currentBase = FB.playerLevy ? FB.playerLevy(state) : 0;
      maximum = Math.max(
        FB.playerMaxLevy ? FB.playerMaxLevy(state) : 0,
        currentBase);
    } else {
      currentBase = FB.aiBaseHost(state, rid);
      maximum = currentBase;
    }
    if (FB.recruitmentTerritory && !FB.recruitmentTerritory(state, rid).rally) {
      currentBase = maximum = 0;
    }
    var rearm = FB.rearmScale ? FB.rearmScale(state, rid) : 1;
    return {
      current:Math.max(0, Math.round(currentBase * rearm)),
      maximum:Math.max(0, Math.round(maximum))
    };
  };

  FB.aiFieldHostRatio = function (state, rid) {
    const field = FB.aiBaseHost(state, rid);
    const burden = FB.fortGarrisonBurden
      ? FB.fortGarrisonBurden(state, rid) : 0;
    return field / Math.max(1, field + burden);
  };

  function alliedReinforcement(state, defenderId, readOnly, capacity) {
    const alliance = readOnly ? FB.allianceSnapshot(state, defenderId) : null;
    const allyId = readOnly
      ? (alliance
        ? (alliance.a === defenderId ? alliance.b : alliance.a) : null)
      : FB.alliedRealm(state, defenderId);
    if (!allyId || FB.isRealmAtWar(state, allyId)) return { ally: null, men: 0 };
    const defenderBase = capacity ? capacity(defenderId) :
      (defenderId === 'player' ? FB.playerLevy(state) : FB.aiBaseHost(state, defenderId));
    const allyBase = capacity ? capacity(allyId) :
      (allyId === 'player' ? FB.playerLevy(state) : FB.aiBaseHost(state, allyId));
    return { ally: allyId, men: Math.max(0, Math.round(Math.min(allyBase * 0.25, defenderBase * 0.5))) };
  }

  FB.alliedReinforcement = function (state, defenderId, capacity) {
    return alliedReinforcement(state, defenderId, false, capacity);
  };

  FB.alliedReinforcementSnapshot = function (state, defenderId) {
    return alliedReinforcement(state, defenderId, true);
  };

  FB.realmCurrentStrength = function (state, rid) {
    if (rid === 'player') {
      const rearm = (FB.rearmScale) ? FB.rearmScale(state, 'player') : 1;
      return Math.round(FB.playerLevy(state) * rearm);
    }
    const provs = FB.realmProvinces ? FB.realmProvinces(state, rid) : [];
    let curDev = 0;
    let maxDev = 0;
    for (let i = 0; i < provs.length; i++) {
      const p = provs[i];
      const d = (state.dev && state.dev[p]) || 1;
      const pop = FB.countyPopulationFactor ? FB.countyPopulationFactor(state, p) : 1;
      curDev += d * pop;
      maxDev += d;
    }
    const maxStrength = FB.aiBaseHost(state, rid);
    const popRatio = (maxDev > 0) ? (curDev / maxDev) : 1;
    const rearm = (FB.rearmScale) ? FB.rearmScale(state, rid) : 1;
    const cur = Math.round(maxStrength * Math.min(1, popRatio) * rearm);
    const allyMen = FB.alliedReinforcement(state, rid).men;
    return cur + allyMen;
  };

  FB.realmDefensiveStrength = function (state, rid) {
    const base = rid === 'player' ? (FB.playerMaxLevy ? FB.playerMaxLevy(state) : FB.playerLevy(state)) : FB.aiBaseHost(state, rid);
    return base + FB.alliedReinforcement(state, rid).men;
  };

  FB.isPlayerSovereign = function (state) {
    const r = state.realms.player;
    return !!(r && r.alive && !r.liege);
  };

  FB.hasCulturalRaidingTradition = function (culture, state) {
    const rules = FBDATA.raidingTraditions || {};
    const cultures = rules.cultures || [];
    const cultural = culture && FB.cultureValue
      ? FB.cultureValue(state, culture, 'doctrines.raiding').value
      : cultures.indexOf(culture) >= 0;
    return !!(cultural || (culture && cultures.indexOf(culture) >= 0));
  };

  FB.hasFaithRaidingTradition = function (faith, state) {
    const rules = FBDATA.raidingTraditions || {};
    const faiths = rules.faiths || [];
    const faithGroups = rules.faithGroups || [];
    const inherited = faith && FB.faithValue(state, faith, 'raidingTradition');
    if (inherited && inherited.value !== undefined) return !!inherited.value;
    return !!(faith && (faiths.indexOf(faith) >= 0 ||
      (FB.faithGroup && faithGroups.indexOf(
        FB.faithGroup(faith, state)) >= 0)));
  };

  FB.hasRaidingTradition = function (culture, faith, state) {
    return FB.hasCulturalRaidingTradition(culture, state) ||
      FB.hasFaithRaidingTradition(faith, state);
  };

  FB.aiRaidTick = function (state, rid, r, B, knownPeaceful) {
    if (!state || !r || !r.alive || r.liege ||
        (!knownPeaceful && FB.isRealmAtWar(state, rid))) return;
    const cult = r.culture || (r.ruler && r.ruler.culture);
    const faith = r.religion || (r.ruler && r.ruler.religion);
    const isRaider = FB.hasRaidingTradition(cult, faith, state);
    if (!isRaider) return;

    const campaignCulture = state.cultures &&
      Object.prototype.hasOwnProperty.call(state.cultures, cult);
    const faithRaiding = FB.hasFaithRaidingTradition(faith, state);
    const raidShare = campaignCulture && !faithRaiding
      ? (FB.identityTerritoryShare
        ? FB.identityTerritoryShare(state, 'culture', cult, rid) : 0)
      : 1;
    if (raidShare <= 0) return;
    const baseChance = FB.balanceFor(state,rid,'aiRaidChance');
    if (!FB.chance(baseChance * (0.5 + 0.5 * (r.aggression || 1)) *
        raidShare)) return;

    let ownProvs = FB.realmProvinces ? FB.realmProvinces(state, rid) : [];
    if (campaignCulture && !faithRaiding) {
      ownProvs = ownProvs.filter(function (pid) {
        return FB.countyCultureShare &&
          FB.countyCultureShare(state, pid, cult) > 0;
      });
    }
    if (!ownProvs.length) return;

    const targets = [];
    const seafaring = FB.cultureValue &&
      FB.cultureValue(state, cult, 'doctrines.seafaring').value;
    const longships = FB.hasCapability && FB.hasCapability(state, 'seafaring_raids', rid);
    for (let i = 0; i < ownProvs.length; i++) {
      const op = ownProvs[i];
      const adj = FB.world.adj && FB.world.adj[op];
      if (adj) {
        for (const nb in adj) {
          const owner = state.owner && state.owner[nb];
          if (owner && owner !== rid && owner !== 'player' && targets.indexOf(nb) < 0 && FB.world.byId[nb] && !FB.world.byId[nb].wasteland) {
            targets.push(nb);
          }
        }
      }
      const localSeafaring = seafaring && (!campaignCulture ||
        (FB.countyCultureShare &&
          FB.countyCultureShare(state, op, cult) > 0));
      if ((localSeafaring || longships) && FB.world.byId[op] &&
          FB.world.byId[op].coastal) {
        const curPr = FB.world.byId[op];
        const seaReach = FB.mapScale('aiSeaRaidReachSq');
        for (let j = 0; j < FB.world.provs.length; j++) {
          const pr = FB.world.provs[j];
          if (!pr.coastal || pr.id === op || pr.wasteland) continue;
          const owner = state.owner && state.owner[pr.id];
          if (!owner || owner === rid || owner === 'player') continue;
          const dx = pr.sx - curPr.sx, dy = pr.sy - curPr.sy;
          if (dx * dx + dy * dy <= seaReach && targets.indexOf(pr.id) < 0) {
            targets.push(pr.id);
          }
        }
      }
    }

    if (!targets.length) return;
    const developmentWeight = FB.balanceFor(state,rid,'aiRaidTargetDevelopmentWeight');
    const weights = targets.map(function (pid) { return 1 + Math.max(0,state.dev[pid] || 0) * developmentWeight; });
    let targetRoll = FB.rng() * weights.reduce(function (sum,n) { return sum + n; },0);
    let targetPid = targets[targets.length - 1];
    for (let ti=0;ti<targets.length;ti++) {
      if (targetRoll < weights[ti]) { targetPid = targets[ti]; break; }
      targetRoll -= weights[ti];
    }
    const targetPr = FB.world.byId[targetPid];
    if (!targetPr) return;

    const pop = FB.countyPopulation ? FB.countyPopulation(state, targetPid) : 5000;
    const popLoss = Math.max(30, Math.round(pop * 0.03));
    if (FB.changeCountyPopulation) {
      FB.changeCountyPopulation(state, targetPid, -popLoss, 'raid_losses');
    }
    if (FB.addMarketShock) {
      FB.addMarketShock(state, {
        pid: targetPid,
        source: 'raid_devastation',
        severe: true,
        production: -0.25,
        demand: 0.10,
        seasons: 4
      });
    }

    const homeRealm = state.owner && state.owner[state.player.provinceId];
    if (FB.game.observe || rid === homeRealm || targetPid === state.player.provinceId) {
      FB.news(state, FB.msg('news.world.ai_raid',
        '⚔ Raiders from {attacker} pillage the settlements of {province}!',
        { attacker: FB.realmNameParam(state, r), province: targetPr.name }));
    }
  };

  /* ================= settlements =================
     Each settled county exposes 2-4 settlement slots through the compiled
     site records (see compilation above): authored presentations first, then
     deterministic generated records. The visible count still follows the
     legacy rule — 2 + a hash bit of the province id, plus one at development
     5 — raised to the authored count when more slots are authored. Names of
     generated slots come from a plain string hash (never the seeded RNG, so
     saves stay stable). Size follows CURRENT development, with an authored
     baseline kind as the floor: the head settlement grows village → town →
     city as the province flourishes, never below its authored baseline. */
  function strHash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h;
  }

  FB.settlementName = function (cultureId, h) {
    const sets = FBDATA.settlementNames || {};
    let names = sets[cultureId];
    const lineage = !names && FB.cultureLineage
      ? FB.cultureLineage(cultureId) : [];
    for (let i = 1; !names && i < lineage.length; i++) names = sets[lineage[i]];
    let s = names || sets.default || { pre: ['New'], suf: ['town'] };
    /* A set can carry another form for the era the active date starts in, so
       fifth-century Franks do not settle in medieval French villages. */
    if (s.eras && FB.activeEra && ownKey(s.eras, FB.activeEra)) s = s.eras[FB.activeEra];
    // unsigned shift: a signed >> on large hashes goes negative and indexes nothing
    return s.pre[h % s.pre.length] + s.suf[(h >>> 4) % s.suf.length];
  };

  /* One rank helper so UI, marker priority, and projection cannot disagree
     about village < town < city. */
  var SETTLEMENT_KIND_BY_RANK = ['village', 'town', 'city'];

  FB.settlementKindRank = function (kind) {
    return kind === 'city' ? 2 : (kind === 'town' ? 1 : 0);
  };

  /* Live promotions by slot, floored at the authored baseline: the head
     becomes at least a town at development 4 and a city at 7; the second
     slot becomes at least a town at 6. */
  function liveSettlementRank(baseRank, index, dev) {
    if (index === 0) {
      if (dev >= 7) return Math.max(baseRank, 2);
      if (dev >= 4) return Math.max(baseRank, 1);
    } else if (index === 1 && dev >= 6) {
      return Math.max(baseRank, 1);
    }
    return baseRank;
  }

  function settlementDev(state, pid) {
    const pr = FB.world && FB.world.byId ? FB.world.byId[pid] : null;
    return (state && state.dev && state.dev[pid]) || (pr ? pr.dev0 : 0) || 1;
  }

  /* Development unlocks founding capacity at 3, 5, 7, and 9.
     Visibility is separately persisted by the lordship system. */
  function villageBonus(dev) {
    return (dev >= 3) + (dev >= 5) + (dev >= 7) + (dev >= 9);
  }

  /* Highest player-enterprise settlement floor per county, cached on the
     enterprise list's identity and length: a settlement assignment is fixed
     at founding, so only an append or a removal can move the floor. */
  let enterpriseAnchorCache = null;
  function enterpriseAnchors(state) {
    const list = state && state.player ? state.player.enterprises : null;
    if (!list || !list.length) {
      enterpriseAnchorCache = null;
      return null;
    }
    if (enterpriseAnchorCache && enterpriseAnchorCache.list === list &&
        enterpriseAnchorCache.length === list.length) {
      return enterpriseAnchorCache.map;
    }
    const map = {};
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e || !e.provinceId) continue;
      const floor = (e.settlement | 0) + 1;
      if (!map[e.provinceId] || map[e.provinceId] < floor) {
        map[e.provinceId] = floor;
      }
    }
    enterpriseAnchorCache = { list:list, length:list.length, map:map };
    return map;
  }

  FB.settlementVisibleCount = function (state, pid, buildingFloor) {
    const info = FB.world && FB.world.sitesByProv ? FB.world.sitesByProv[pid] : null;
    if (!info) return 0;
    const dev = settlementDev(state, pid);
    const chartered = state && state.settlementLordships && state.settlementLordships.foundingVersion === 1;
    const startingDev = FB.world.byId[pid].dev0 || 1;
    const established = FB.settlementEstablishedCount ? FB.settlementEstablishedCount(state, pid) : 0;
    let visible = Math.min(SETTLEMENT_MAX_SLOTS, info.list.length,
      Math.max(info.authored, chartered && established > 0 ? established :
        info.legacyBase + villageBonus(chartered ? startingDev : dev)));
    if (FB.settlementEstablishedCount) {
      visible = Math.max(visible, FB.settlementEstablishedCount(state, pid));
    }
    /* A fort remains a map landmark even if later development decline would
       ordinarily conceal its settlement. The cached fort lookup keeps this
       allocation-free renderer seam constant-time. */
    /* A supplied building floor already includes every standing record,
       including walls. Avoid warming the separate fort index just to recover
       the same settlement anchor after a building aggregate was requested. */
    if (state && FB.fortAt && typeof buildingFloor !== 'number') {
      const fort = FB.fortAt(state, pid);
      if (fort && !fort.ruined) visible = Math.max(visible, (fort.s | 0) + 1);
    }
    /* Investments and active local policy anchor their settlement the same
       way: any standing building, family enterprise, local community project,
       and the player's own home settlement.
       Building-heavy callers pass their already-indexed floor; direct map
       reads retain the allocation-free raw county scan. */
    if (state) {
      if (typeof buildingFloor === 'number') {
        visible = Math.max(visible, buildingFloor);
      } else {
        const built = state.buildings && state.buildings[pid];
        if (built) {
          for (let bi = 0; bi < built.length; bi++) {
            const b = built[bi];
            if (b && typeof b === 'object' && !b.ruined) {
              visible = Math.max(visible, (b.s | 0) + 1);
            }
          }
        }
      }
      const anchors = enterpriseAnchors(state);
      if (anchors && anchors[pid]) visible = Math.max(visible, anchors[pid]);
      const populationRecord = state.population && state.population.counties &&
        state.population.counties[pid];
      const localProjects = populationRecord &&
        populationRecord.settlementCommunityProjects;
      if (localProjects) {
        const projectSlots = Object.keys(localProjects);
        for (let projectIndex = 0; projectIndex < projectSlots.length;
             projectIndex++) {
          const projectSlot = Number(projectSlots[projectIndex]);
          if (isFinite(projectSlot) && projectSlot >= 0) {
            visible = Math.max(visible, Math.floor(projectSlot) + 1);
          }
        }
      }
      const p = state.player;
      if (p && pid === p.provinceId && typeof p.homeSettlement === 'number') {
        visible = Math.max(visible, (p.homeSettlement | 0) + 1);
      }
    }
    return Math.min(SETTLEMENT_MAX_SLOTS, info.list.length, visible);
  };

  FB.settlementCapacity = function (state, pid) {
    const info = FB.world && FB.world.sitesByProv && FB.world.sitesByProv[pid];
    if (!info) return 0;
    return Math.min(SETTLEMENT_MAX_SLOTS, info.list.length,
      Math.max(info.authored, info.legacyBase + villageBonus(settlementDev(state, pid))));
  };

  /* Allocation-free seam for the map renderer: whether one compiled site is
     currently visible, and its live kind rank, without building arrays. */
  FB.siteVisible = function (state, site) {
    return site.index < FB.settlementVisibleCount(state, site.pid);
  };

  FB.siteKindRank = function (state, site) {
    return liveSettlementRank(FB.settlementKindRank(site.kind), site.index,
      settlementDev(state, site.pid));
  };

  /* The next settlement-growth threshold that will actually change something
     for this county: an authored baseline or list can satisfy a normal
     threshold ahead of time, and then that threshold is skipped rather than
     promised. */
  FB.settlementDevelopment = function (state, pid) {
    const pr = FB.world.byId[pid];
    if (!pr || pr.wasteland) return null;
    const development = settlementDev(state, pid);
    const info = FB.world.sitesByProv ? FB.world.sitesByProv[pid] : null;
    const authored = info ? info.authored : 0;
    const legacyBase = info ? info.legacyBase : 2 + (strHash(pid) % 2);
    const headBase = info && info.list[0]
      ? FB.settlementKindRank(info.list[0].kind) : 0;
    const secondBase = info && info.list[1]
      ? FB.settlementKindRank(info.list[1].kind) : 0;
    function visibleAt(d) {
      return Math.min(SETTLEMENT_MAX_SLOTS,
        Math.max(authored, legacyBase + villageBonus(d)), info ? info.list.length : SETTLEMENT_MAX_SLOTS);
    }
    const candidates = [];
    if (visibleAt(3) > visibleAt(2)) candidates.push({ t: 3, change: 'founding_capacity' });
    if (headBase < 1) candidates.push({ t: 4, change: 'head_town' });
    if (visibleAt(5) > visibleAt(4)) candidates.push({ t: 5, change: 'founding_capacity' });
    if (secondBase < 1) candidates.push({ t: 6, change: 'second_town' });
    if (headBase < 2) candidates.push({ t: 7, change: 'head_city' });
    if (visibleAt(7) > visibleAt(6)) candidates.push({ t: 7, change: 'founding_capacity' });
    if (visibleAt(9) > visibleAt(8)) candidates.push({ t: 9, change: 'founding_capacity' });
    let next = null, change = null;
    for (const candidate of candidates) {
      if (candidate.t > development) {
        next = candidate.t; change = candidate.change;
        break;
      }
    }
    return {
      development:development,
      bookmark:pr.dev0 || 1,
      next:next,
      change:change,
      remaining:next === null ? 0 : next - development
    };
  };

  /* Read-only projection for ordinary game systems. Records carry the stable
     site slug, bookmark name, live kind, compiled world point, and authored
     flag; callers reading only name and kind keep working unchanged. */
  FB.settlementDisplayName = function (state, pid, slot) {
    const info = FB.world && FB.world.sitesByProv && FB.world.sitesByProv[pid];
    const site = info && info.list[slot];
    const names = state && state.settlementNames;
    return site ? (names && Object.prototype.hasOwnProperty.call(names, site.site) &&
      typeof names[site.site] === 'string' ? names[site.site] : site.name) : '';
  };
  FB.renameSettlement = function (state, pid, slot, value) {
    if (!state || !state.player || state.player.dead || !FB.settlementConstructionAuthority(state, pid, slot).direct) {
      return { ok:false, reason:'ineligible' };
    }
    const name = String(value === undefined || value === null ? '' : value).trim();
    if (!name || name.length > 40 || /[<>\x00-\x1f\x7f]/.test(name)) return { ok:false, reason:'name' };
    const site = FB.world.sitesByProv[pid].list[slot];
    if (!state.settlementNames) state.settlementNames = {};
    Object.defineProperty(state.settlementNames, site.site, { value:name, writable:true, enumerable:true, configurable:true });
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return { ok:true };
  };
  FB.settlementsOf = function (state, pid) {
    const info = FB.world && FB.world.sitesByProv ? FB.world.sitesByProv[pid] : null;
    if (!info) return [];
    const dev = settlementDev(state, pid);
    const n = FB.settlementVisibleCount(state, pid);
    const out = [];
    for (let i = 0; i < n; i++) {
      const rec = info.list[i];
      out.push({
        site:rec.site,
        name:FB.settlementDisplayName(state, pid, i),
        kind:SETTLEMENT_KIND_BY_RANK[liveSettlementRank(
          FB.settlementKindRank(rec.kind), rec.index, dev)],
        x:rec.x,
        y:rec.y,
        authored:rec.authored
      });
    }
    return out;
  };

  FB.realmProvinces = function (state, realmId) {
    rcEnsure(state);
    const realm = state.realms[realmId];
    if (realm && realm.liege) return FB.realmTerritory(state, realmId);
    return rc.provs[realmId] || [];
  };

  FB.realmStrength = function (state, realmId) {
    rcStrengthEnsure(state);
    const realm = state.realms[realmId];
    let strength;
    if (realm && realm.liege) {
      strength = 0;
      for (const pid of FB.realmTerritory(state, realmId)) strength += state.dev[pid] || 1;
    } else {
      strength = rc.strength[realmId] || 0;
    }
    if (FB.papacyRealmStrengthMultiplier) {
      strength *= FB.papacyRealmStrengthMultiplier(state, realmId);
    }
    return strength;
  };

  /* counties a realm holds DIRECTLY (holder === realm id) */
  FB.realmHeldCounties = function (state, rid) {
    rcEnsure(state);
    return rc.held[rid] || [];
  };

  /* Direct hierarchy children in stable realm insertion order. The returned
     array is a read-only cache view; public collection helpers clone it. */
  FB.realmDirectVassals = function (state, rid) {
    rcEnsure(state);
    return rc.vassals[rid] || [];
  };

  function capitalRelocationBalance(key, fallback) {
    var raw = FBDATA.balance && FBDATA.balance[key];
    var value = Number(raw);
    return isFinite(value) ? value : fallback;
  }

  function capitalRelocationVassals(state) {
    var out = [];
    for (var rid in (state.realms || {})) {
      if (!Object.prototype.hasOwnProperty.call(state.realms, rid) ||
          rid === 'player') continue;
      var realm = state.realms[rid];
      if (realm && realm.alive && realm.liege === 'player') {
        out.push({
          id:rid,
          name:realm.name || rid
        });
      }
    }
    out.sort(function (a, b) {
      var an = String(a.name).toLowerCase();
      var bn = String(b.name).toLowerCase();
      if (an < bn) return -1;
      if (an > bn) return 1;
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
    return out;
  }

  function capitalRelocationIncomingMonopoly(state, fromId) {
    var slots = state.player && state.player.guildMonopolies;
    var record = slots && slots.incoming;
    if (!record || record.lawId || record.scope !== 'province' ||
        record.scopeId !== fromId) return null;
    var endTurn = Number(record.endTurn);
    if (!isFinite(endTurn) || state.turn >= endTurn) return null;
    return record;
  }

  /* Read-only eligibility and consequence preview for moving the player
     realm's seat. Callers may safely use a rejected status to explain a
     disabled control without normalizing or otherwise mutating old saves. */
  FB.capitalRelocationStatus = function (state, destinationId) {
    var p = state && state.player;
    var realm = state && state.realms && state.realms.player;
    var me = p && state.chars && state.chars[p.charId];
    var cost = Math.max(0,
      capitalRelocationBalance('capitalRelocationPrestigeCost', 200));
    var popularOpinion = FB.clamp(
      capitalRelocationBalance('capitalRelocationPopularOpinion', -15),
      -100, 100);
    var vassalFavor = FB.clamp(
      capitalRelocationBalance('capitalRelocationVassalFavor', -15),
      -100, 100);
    var fromId = p && p.provinceId;
    var out = {
      ok:false,
      reason:'',
      fromId:fromId || null,
      destinationId:typeof destinationId === 'string' ? destinationId : null,
      householdOnly:!!(realm && destinationId === realm.capital &&
        destinationId !== fromId),
      prestigeCost:cost,
      popularOpinion:popularOpinion,
      vassalFavor:vassalFavor,
      vassals:state && state.realms ? capitalRelocationVassals(state) : [],
      incomingMonopoly:p && fromId
        ? capitalRelocationIncomingMonopoly(state, fromId) : null
    };
    out.vassalIds = out.vassals.map(function (vassal) { return vassal.id; });

    if (!p || !realm || !realm.alive || !me || me.dead ||
        p.dead || !FB.station.rulesRealm(p, state) || !FB.realmRank.isTerritorial(realm, state)) {
      out.reason = FB.T('Only a living count or higher ruler may move a capital.');
      return out;
    }
    if (typeof destinationId !== 'string' ||
        !FB.world || !FB.world.byId[destinationId] ||
        FB.world.byId[destinationId].wasteland) {
      out.reason = FB.T('That county cannot become a capital.');
      return out;
    }
    // County investiture can establish a capital while retaining the old
    // household home. That capital remains a valid relocation destination.
    if (destinationId === p.provinceId) {
      out.reason = destinationId === realm.capital
        ? FB.T('This county is already your capital and home.')
        : FB.T('Your household already lives in this county.');
      return out;
    }
    var holder = (state.holder && state.holder[destinationId]) ||
      (state.owner && state.owner[destinationId]);
    if (!p.provs || p.provs.indexOf(destinationId) < 0 ||
        holder !== 'player') {
      out.reason = FB.T(
        'You may move the capital only to a county held directly in your own hand.');
      return out;
    }
    var marker = p.capitalRelocation;
    if (marker && typeof marker === 'object' &&
        marker.charId === p.charId) {
      out.reason = FB.T('This ruler has already moved the capital once.');
      return out;
    }
    if ((Number(p.prestige) || 0) < cost) {
      out.reason = FB.T('Requires {prestige} prestige; currently {current}.', {
        prestige:cost,
        current:Math.floor(Number(p.prestige) || 0)
      });
      return out;
    }
    if (p.travel) {
      out.reason = FB.T('Finish the current journey before moving the capital.');
      return out;
    }
    if (FB.atWarPersonally && FB.atWarPersonally(state)) {
      out.reason = FB.T(
        'The capital cannot move while you are personally at war or serving in a campaign.');
      return out;
    }
    out.ok = true;
    return out;
  };

  function pinCapitalContact(state, cid, fallbackId) {
    var c = cid && state.chars && state.chars[cid];
    if (!c || c.dead || c.id === state.player.charId ||
        (FB.isHouseholdCharacter &&
          FB.isHouseholdCharacter(state, c.id))) return;
    var residence = FB.characterResidence
      ? FB.characterResidence(state, c) : fallbackId;
    if (residence && FB.world && FB.world.byId[residence]) {
      c.homeProvinceId = residence;
    }
  }

  function pinCapitalContacts(state, oldHomeId) {
    var p = state.player;
    var ids = {};
    function add(cid) {
      if (cid) ids[cid] = 1;
    }
    for (var role in (state.roles || {})) {
      if (role !== 'spouse') add(state.roles[role]);
    }
    for (var cid in (p.friendContacts || {})) add(cid);
    for (cid in (p.socialAttention || {})) add(cid);
    for (cid in (p.socialGiftTurns || {})) add(cid);
    for (cid in (p.rivalContacts || {})) add(cid);
    for (cid in (p.rivalPeace || {})) add(cid);
    add(p.courtingId);
    for (var i = 0; i < ((p.suitorIds || []).length); i++) {
      add(p.suitorIds[i]);
    }
    for (i = 0; i < ((p.giftDeliveries || []).length); i++) {
      var delivery = p.giftDeliveries[i];
      if (delivery && delivery.recipientKind === 'character') {
        add(delivery.recipientId);
      }
    }
    for (cid in ids) pinCapitalContact(state, cid, oldHomeId);
  }

  function syncPlayerCapitalHome(state, destinationId) {
    var p = state.player;
    var realm = state.realms && state.realms.player;
    var oldHomeId = p.provinceId;
    pinCapitalContacts(state, oldHomeId);
    p.provinceId = destinationId;
    if (realm && realm.alive) realm.capital = destinationId;

    /* Lord/steward/priest are local story roles, not personal relationships. Their
       former holders remain resident at the old seat; the new county receives
       a fresh local cast. */
    delete state.roles.lord;
    delete state.roles.steward;
    delete state.roles.priest;
    delete state.roles.notable;
    if (FB.getRole) {
      FB.getRole(state, 'lord', true);
      FB.getRole(state, 'steward', true);
      FB.getRole(state, 'priest', true);
    }
    if (FB.localFolkArrive) FB.localFolkArrive(state, destinationId);

    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    if (FB.reconcileHouseholdLoadouts) FB.reconcileHouseholdLoadouts(state);
    if (FB.enterpriseList) FB.enterpriseList(state);
    if (FB.syncPlayerCareer) FB.syncPlayerCareer(state);
    if (FB.validateFocus) FB.validateFocus(state);
    if (FB.map) {
      FB.map.playerProv = destinationId;
      FB.map.request();
    }
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    if (FB.ui && FB.ui.refresh) FB.ui.refresh();
  }

  /* Revalidate immediately before applying every consequence. This action
     spends no day and changes no political, title, county, or property state. */
  FB.relocatePlayerCapital = function (state, destinationId) {
    var status = FB.capitalRelocationStatus(state, destinationId);
    if (!status.ok) return false;
    var p = state.player;
    var from = FB.world.byId[status.fromId];
    var destination = FB.world.byId[destinationId];

    p.prestige -= status.prestigeCost;
    FB.setCountySupport(state, state.player.provinceId, FB.clamp((Number(FB.countySupportBase(state, state.player.provinceId)) || 0) + status.popularOpinion,
      -100, 100));
    for (var i = 0; i < status.vassalIds.length; i++) {
      var rid = status.vassalIds[i];
      if (FB.adjustStanding) {
        FB.adjustStanding(state, { kind:'realm', id:rid },
          status.vassalFavor, 'realm:capital_relocation');
      } else {
        p.liegeOps = p.liegeOps || {};
        p.liegeOps[rid] = FB.clamp(
          (Number(p.liegeOps[rid]) || 0) + status.vassalFavor,
          -100, 100);
      }
    }
    p.capitalRelocation = {
      charId:p.charId,
      turn:state.turn,
      fromId:status.fromId,
      destinationId:destinationId
    };
    syncPlayerCapitalHome(state, destinationId);
    FB.noteFamilyMilestone(state, 'relocation', destinationId);
    var params = {
      realm:FB.realmNameParam(state, state.realms.player),
      from:from ? from.name : status.fromId,
      destination:destination.name
    };
    FB.news(state, status.householdOnly
      ? FB.msg('news.world.household_to_capital',
        '🏰 The household of {realm} moves from {from} to its existing capital at {destination}.', params)
      : FB.msg('news.world.capital_relocated',
        '🏰 The seat of {realm} moves from {from} to {destination}; the household follows.', params));
    return true;
  };

  /* counties of a realm's whole vassal subtree: for sovereign realms this
     is exactly the owner bloc; for vassals, their own counties plus their
     vassals' (used for realm death and breakaways) */
  FB.realmTerritory = function (state, rid) {
    rcEnsure(state);
    const realm = state.realms[rid];
    if (!realm || !realm.liege) return rc.provs[rid] || [];
    const out = [];
    const stack = [rid];
    const seen = {};
    while (stack.length) {
      const cur = stack.pop();
      if (seen[cur]) continue;
      seen[cur] = 1;
      const held = rc.held[cur] || [];
      for (const pid of held) out.push(pid);
      const vassals = rc.vassals[cur] || [];
      for (let i = 0; i < vassals.length; i++) stack.push(vassals[i]);
    }
    return out;
  };

  /* a realm left holding nothing at all dies; its orphaned vassals pass to
     its liege (mirrors the dissolution block of FB.transferProvince). Call
     AFTER invalidateRealmCache so realmTerritory reads fresh holdings */
  FB.realmBuryIfEmpty = function (state, rid) {
    const r = state.realms[rid];
    if (!r || !r.alive) return;
    if (FB.realmTerritory(state, rid).length) return;
    if (FB.mergeRealmTech) {
      const survivor = FB.playerRealmId ? FB.playerRealmId(state) :
        FB.topRealm(state, r.liege || 'player');
      FB.mergeRealmTech(state, survivor, rid);
    }
    FB.markRealmDead(state, rid);
    for (const vid in state.realms) if (state.realms[vid].liege === rid) state.realms[vid].liege = r.liege || null;
  };

  /* Restore-time repair: a living realm sworn to a dead or unknown house is
     legacy corruption (a peaceful revocation once killed a vassal house
     without passing its own vassals upward). The orphan reattaches to the
     dead house's own liege, walking past any further dead links, mirroring
     the dissolution rule; a chain with no living anchor falls out to
     independence. */
  FB.repairVassalLieges = function (state) {
    if (!state || !state.realms) return;
    const realms = state.realms;
    let changed = false;
    for (const rid in realms) {
      const r = realms[rid];
      if (!r || !r.alive || !r.liege || r.liege === 'player') continue;
      const direct = realms[r.liege];
      if (direct && direct.alive) continue;
      let nl = direct ? direct.liege : null;
      const seen = {};
      seen[rid] = true;
      seen[r.liege] = true;
      while (nl && nl !== 'player' && !seen[nl]) {
        seen[nl] = true;
        const step = realms[nl];
        if (step && step.alive) break;
        nl = step ? step.liege : null;
      }
      if (nl && nl !== 'player' && !(realms[nl] && realms[nl].alive)) nl = null;
      if (r.liege !== nl) { r.liege = nl; changed = true; }
    }
    /* lieges feed the realm cache's vassal lists, and an earlier restore
       repair may already have primed it — never leave it stale */
    if (changed) FB.invalidateRealmCache();
  };

  /* ---- crown recognition ---------------------------------------------------
     An anointed crown is sticky: an independent realm styled as a kingdom
     keeps the royal style while it holds even one county inside the de jure
     kingdom its typed title claims — rival kings of one kingdom may coexist for
     years. But a "king" with no land left in his kingdom is recognized by no
     one: the world restyles his house at its true dignity (duke of his best
     duchy majority, else count of his capital county). Conquest still never
     grants or transfers the defeated crown — see docs/designs/realms.md. */
  FB.realmKingdomClaim = function (state, rid) {
    const r = state.realms[rid];
    if (!r || !r.alive || rid === 'player' || !FB.realmRank.isKingdom(r, state) || r.liege) return null;
    return r.titleKind === 'kingdom' && FB.titleLevels.has('kingdom', r.titleId)
      ? r.titleId : null;
  };

  FB.checkCrownRecognition = function (state, rid) {
    const r = state.realms[rid];
    if (r && FB.station.usesStanding({ tier:FB.realmRank.tier(r, state),
      formId:FB.station.context(r, state).formId }, state)) return false;
    const kid = FB.realmKingdomClaim(state, rid);
    if (!kid) return false;
    const terr = FB.realmTerritory(state, rid);
    if (!terr.length) return false; // the realm-death boundary handles this
    let recognized = false;
    for (const pid of terr) {
      if (FB.dejureOf(pid).kingdom === kid) { recognized = true; break; }
    }
    if (recognized) return false; // rival phase: he holds land in his kingdom
    // restyle at the true dignity: best duchy majority, else the capital county
    const byDuchy = {};
    for (const pid of terr) {
      const dj = FB.dejureOf(pid);
      if (dj.duchy) byDuchy[dj.duchy] = (byDuchy[dj.duchy] || 0) + 1;
    }
    const capDuchy = (FB.world.byId[r.capital] || {}).duchy;
    let bestDuchy = null, bestHave = 0;
    for (const did in byDuchy) {
      const cs = FB.duchyCounties(did);
      if (cs.length < 2) continue; // a duchy must span 2+ counties
      const have = byDuchy[did];
      if (have < Math.max(2, Math.ceil(cs.length / 2))) continue;
      if (!bestDuchy || have > bestHave || (have === bestHave && did === capDuchy)) {
        bestDuchy = did; bestHave = have;
      }
    }
    const oldName = FB.realmNameParam(state, r);
    const oldLifeRuler = FB.lifeHistoryRulerId && FB.lifeHistoryRulerId(state, rid);
    const oldLifeTitle = oldLifeRuler && state.chars[oldLifeRuler] &&
      FB.realmRulerTitleSnapshot(state, r, state.chars[oldLifeRuler]);
    let newRank;
    if (bestDuchy) {
      FB.setRealmTitle(state, r, 'duchy', bestDuchy);
      newRank = 2;
    } else {
      FB.setRealmTitle(state, r, 'county', r.capital,
        (FB.world.byId[r.capital] || {}).name || r.capital);
      newRank = 1;
    }
    r.rank = newRank;
    if (oldLifeTitle && FB.noteLifeEvent) FB.noteLifeEvent(state, oldLifeRuler,
      'loss', { title:{ $title:oldLifeTitle } });
    /* peers cannot kneel to a peer: vassals of equal or greater rank reattach
       to the fallen crown's own liege, or stand independent (mirrors the
       player hollow-crown lapse). A vassal going independent takes his
       subtree's sovereignty with him, as in the breakaway path. */
    for (const vid in state.realms) {
      const v = state.realms[vid];
      if (!v.alive || v.liege !== rid || !FB.realmRank.above(v, newRank, state) && !FB.realmRank.same(v, newRank)) continue;
      const vassalTerr = FB.realmTerritory(state, vid);
      v.liege = r.liege || null;
      if (!v.liege) {
        for (const pid of vassalTerr) state.owner[pid] = vid;
        FB.invalidateRealmCache();
      }
      FB.news(state, FB.msg('news.world.vassal_loosed',
        '🕊 {realm} no longer kneels to a house of equal dignity.',
        { realm: FB.realmNameParam(state, v) }));
    }
    FB.news(state, FB.msg('news.world.crown_lapsed',
      '🥀 No land in {kingdom} remains to {realm} — the world ceases to recognize its crown. It is now the {style}.',
      { kingdom: FBDATA.kingdoms[kid].name, realm: oldName, style: FB.realmNameParam(state, r) }));
    FB.invalidateRealmCache();
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return true;
  };

  FB.checkAllCrownRecognition = function (state) {
    for (const rid in state.realms) FB.checkCrownRecognition(state, rid);
  };

  /* ---- ducal recognition --------------------------------------------------
     A count who controls a whole multi-county de jure duchy may bear its
     ducal title when independent or beneath a king/emperor. Recognition is
     checked only at bounded mutation/restore boundaries: never from a read,
     render, daily tick, or the yearly realm loop. */
  FB.realmMayAssumeDuchy = function (state, rid) {
    const r = state.realms[rid];
    if (!r || !r.alive || rid === 'player' || !FB.realmRank.isCounty(r, state)) return false;
    if (FB.station.usesStanding({ tier:FB.realmRank.tier(r, state),
      formId:FB.station.context(r, state).formId }, state)) return false;
    if (!r.liege) return true;
    const liege = state.realms[r.liege];
    return !!(liege && liege.alive && FB.realmRank.isRoyal(liege, state));
  };

  FB.completeDuchyForRealm = function (state, rid, preferredDid) {
    if (!FB.realmMayAssumeDuchy(state, rid)) return null;
    const r = state.realms[rid];
    const territory = FB.realmTerritory(state, rid);
    if (!territory.length) return null;
    const held = {}, candidates = {};
    for (const pid of territory) {
      held[pid] = 1;
      const did = (FB.world.byId[pid] || {}).duchy;
      if (did) candidates[did] = 1;
    }
    const capitalDuchy = (FB.world.byId[r.capital] || {}).duchy;
    const ids = Object.keys(candidates).sort();
    if (capitalDuchy && candidates[capitalDuchy]) {
      ids.splice(ids.indexOf(capitalDuchy), 1);
      ids.unshift(capitalDuchy);
    }
    if (preferredDid && candidates[preferredDid]) {
      ids.splice(ids.indexOf(preferredDid), 1);
      ids.unshift(preferredDid);
    }
    for (const did of ids) {
      const counties = FB.duchyCounties(did);
      if (counties.length >= 2 && counties.every(function (pid) {
        return !!held[pid];
      })) return did;
    }
    return null;
  };

  FB.recognizeCompleteDuchy = function (state, rid, options) {
    options = options || {};
    if (FB.governments.call(state, rid, 'territory', 'profile', {}).allowsTitleGrowth === false) return null;
    const did = FB.completeDuchyForRealm(state, rid, options.duchyId);
    if (!did) return null;
    const realm = state.realms[rid];
    const duchy = FBDATA.duchies[did] || {};
    const duchyName = duchy.name || did;
    realm.rank = 2;
    FB.setRealmTitle(state, realm, 'duchy', did);
    if (!options.silent) {
      const rulerId = FB.lifeHistoryRulerId(state, rid);
      if (rulerId) FB.noteLifeAccession(state, state.chars[rulerId],
        FB.realmRulerTitleSnapshot(state, realm, state.chars[rulerId]));
      FB.news(state, FB.msg('news.realm.vassal_promoted_duchy', {
        forms:{
          select:'value', param:'sex', cases:{
            f:'👑 {ruler} is raised as {Term:duchess} of {duchy}; the realm now bears ducal rank.',
            other:'👑 {ruler} is raised as {Term:duke} of {duchy}; the realm now bears ducal rank.'
          }
        }
      }, {
        sex:realm.ruler.sex === 'f' ? 'f' : 'm',
        ruler:realm.ruler.name,
        duchy:duchyName
      }));
    }
    return did;
  };

  /* One restore-only pass repairs pre-existing count realms. This is kept
     separate from ensureDynasticState because that function also runs yearly. */
  FB.repairCompleteDuchyRanks = function (state) {
    let promoted = 0;
    for (const rid in state.realms) {
      const r = state.realms[rid];
      if (!r || !r.alive || !FB.realmRank.isCounty(r, state)) continue;
      if (FB.recognizeCompleteDuchy(state, rid, { silent:true })) promoted++;
    }
    return promoted;
  };

  FB.realmsAdjacent = function (state, r1, r2) {
    rcEnsure(state);
    for (const pid of (rc.provs[r1] || [])) {
      const adj = FB.world.adj[pid] || {};
      for (const nb in adj) if (state.owner[nb] === r2) return true;
    }
    return false;
  };

  FB.borderProvince = function (state, loserRealm, winnerRealm, allowed) {
    rcEnsure(state);
    const opts = [];
    for (const pid of (rc.provs[loserRealm] || [])) {
      const adj = FB.world.adj[pid] || {};
      for (const nb in adj) {
        if (state.owner[nb] === winnerRealm && (!allowed || allowed(pid))) {
          opts.push(pid);
          break;
        }
      }
    }
    if (!opts.length) return null;
    return FB.pick(opts);
  };

  /* AI conquest is consolidation-first. A partial duchy outranks a partial
     kingdom, which outranks a partial empire, and only then may a realm open
     a fresh de jure frontier or take land outside the title map. Compact
     contact and development break ties so equal claims fill borders instead
     of growing one-county tendrils. */
  function ensureAIDejureTotals() {
    if (aiDejureTotals) return aiDejureTotals;
    aiDejureTotals = { duchy:{}, kingdom:{}, empire:{} };
    for (const pr of FBDATA.provinces) {
      if (!pr || pr.wasteland || !pr.duchy) continue;
      const dj = FB.dejureOf(pr.id);
      aiDejureTotals.duchy[dj.duchy] =
        (aiDejureTotals.duchy[dj.duchy] || 0) + 1;
      if (dj.kingdom) {
        aiDejureTotals.kingdom[dj.kingdom] =
          (aiDejureTotals.kingdom[dj.kingdom] || 0) + 1;
      }
      if (dj.empire) {
        aiDejureTotals.empire[dj.empire] =
          (aiDejureTotals.empire[dj.empire] || 0) + 1;
      }
    }
    return aiDejureTotals;
  }

  function aiExpansionProfile(state, realmId, territory) {
    rcEnsure(state);
    const profile = {
      realmId:realmId,
      duchy:{}, kingdom:{}, empire:{},
      territory:territory ? Object.create(null) : null,
      capital:FB.dejureOf(state.realms[realmId] &&
        state.realms[realmId].capital)
    };
    for (const pid of (territory || rc.provs[realmId] || [])) {
      if (profile.territory) profile.territory[pid] = true;
      const dj = FB.dejureOf(pid);
      if (dj.duchy) profile.duchy[dj.duchy] =
        (profile.duchy[dj.duchy] || 0) + 1;
      if (dj.kingdom) profile.kingdom[dj.kingdom] =
        (profile.kingdom[dj.kingdom] || 0) + 1;
      if (dj.empire) profile.empire[dj.empire] =
        (profile.empire[dj.empire] || 0) + 1;
    }
    return profile;
  }

  function aiExpansionPriorityWithProfile(state, profile, pid) {
    const totals = ensureAIDejureTotals();
    const dj = FB.dejureOf(pid);
    const dHeld = dj.duchy ? profile.duchy[dj.duchy] || 0 : 0;
    const kHeld = dj.kingdom ? profile.kingdom[dj.kingdom] || 0 : 0;
    const eHeld = dj.empire ? profile.empire[dj.empire] || 0 : 0;
    let band = 4, titleKind = null, titleId = null, remaining = 9999;
    if (dj.duchy && dHeld > 0) {
      band = 0; titleKind = 'duchy'; titleId = dj.duchy;
      remaining = (totals.duchy[dj.duchy] || 0) - dHeld;
    } else if (dj.kingdom && kHeld > 0) {
      band = 1; titleKind = 'kingdom'; titleId = dj.kingdom;
      remaining = (totals.kingdom[dj.kingdom] || 0) - kHeld;
    } else if (dj.empire && eHeld > 0) {
      band = 2; titleKind = 'empire'; titleId = dj.empire;
      remaining = (totals.empire[dj.empire] || 0) - eHeld;
    } else if (dj.duchy) {
      band = 3;
    }
    if (!dj.duchy && FB.customaryWarRights &&
        FB.customaryWarRights(state, profile.realmId, pid).length) {
      band = 0; remaining = 1;
    }
    let core = 2;
    if (band === 0) {
      core = dj.kingdom && dj.kingdom === profile.capital.kingdom ? 0 :
        (dj.empire && dj.empire === profile.capital.empire ? 1 : 2);
    } else if (band === 1) {
      core = dj.kingdom === profile.capital.kingdom ? 0 :
        (dj.empire && dj.empire === profile.capital.empire ? 1 : 2);
    } else if (band === 2) {
      core = dj.empire === profile.capital.empire ? 0 : 1;
    }
    let contacts = 0;
    const adj = FB.world.adj[pid] || {};
    for (const nb in adj) if (profile.territory ? profile.territory[nb] : state.owner[nb] === profile.realmId) contacts++;
    return {
      pid:pid,
      band:band,
      core:core,
      remaining:Math.max(0, remaining),
      contacts:contacts,
      development:Number(state.dev[pid]) || 1,
      titleKind:titleKind,
      titleId:titleId
    };
  }

  function compareAIExpansionStructure(a, b) {
    return a.band - b.band || a.core - b.core ||
      a.remaining - b.remaining || b.contacts - a.contacts ||
      b.development - a.development;
  }

  function compareAIExpansionPriority(a, b) {
    return compareAIExpansionStructure(a, b) ||
      (a.pid < b.pid ? -1 : a.pid > b.pid ? 1 : 0);
  }

  FB.aiExpansionPriority = function (state, realmId, pid) {
    return aiExpansionPriorityWithProfile(
      state, aiExpansionProfile(state, realmId), pid);
  };
  FB.aiExpansionFacts = function (state, realmId, counties, territory) {
    const profile = aiExpansionProfile(state,realmId,territory), facts = Object.create(null);
    counties.forEach(function (pid) {
      const p = aiExpansionPriorityWithProfile(state,profile,pid);
      facts[pid] = {consolidationBand:p.band,core:p.core,remaining:p.remaining,
        contacts:p.contacts,development:p.development};
    });
    return facts;
  };

  function aiExpansionProvincePlan(state, profile, loserRealm, allowed) {
    rcEnsure(state);
    const plans = [];
    for (const pid of (rc.provs[loserRealm] || [])) {
      if (allowed && !allowed(pid)) continue;
      const adj = FB.world.adj[pid] || {};
      let bordering = false;
      for (const nb in adj) {
        if (state.owner[nb] === profile.realmId) { bordering = true; break; }
      }
      if (bordering) {
        plans.push(aiExpansionPriorityWithProfile(state, profile, pid));
      }
    }
    plans.sort(compareAIExpansionPriority);
    return plans[0] || null;
  }

  FB.aiExpansionProvince = function (state, winnerRealm, loserRealm, allowed) {
    const plan = aiExpansionProvincePlan(
      state, aiExpansionProfile(state, winnerRealm), loserRealm, allowed);
    return plan ? plan.pid : null;
  };

  FB.aiExpansionTarget = function (state, attackerRealm, defenderIds,
      defensiveStrength, allowed) {
    const profile = aiExpansionProfile(state, attackerRealm);
    const choices = [];
    for (const defenderId of defenderIds || []) {
      if (FB.truceExpiry && FB.truceExpiry(state, attackerRealm, defenderId)) continue;
      const priority = aiExpansionProvincePlan(
        state, profile, defenderId, allowed);
      if (!priority) continue;
      choices.push({
        realmId:defenderId,
        pid:priority.pid,
        priority:priority,
        strength:defensiveStrength ? defensiveStrength(defenderId) : 0
      });
    }
    choices.sort(function (a, b) {
      return compareAIExpansionStructure(a.priority, b.priority) ||
        a.strength - b.strength ||
        (a.pid < b.pid ? -1 : a.pid > b.pid ? 1 : 0) ||
        (a.realmId < b.realmId ? -1 : a.realmId > b.realmId ? 1 : 0);
    });
    return choices[0] || null;
  };

  function aiExpansionCasus(priority) {
    if (priority && priority.titleKind && priority.titleId) {
      return {
        type:'consolidation',
        titleKind:priority.titleKind,
        titleId:priority.titleId
      };
    }
    return { type:'border' };
  }

  function aiExpansionObjectiveAllows(war, pid) {
    const casus = war && war.casus;
    if (!casus || casus.type !== 'consolidation' ||
        !casus.titleKind || !casus.titleId) return true;
    const dj = FB.dejureOf(pid);
    return dj[casus.titleKind] === casus.titleId;
  }

  FB.transferProvince = function (state, pid, toRealm) {
    const serfTenure = FB.activeSerfTenure && FB.activeSerfTenure(state);
    const serfAuthorityBefore = serfTenure &&
      serfTenure.provinceId === pid && FB.serfHomeAuthority
      ? FB.serfHomeAuthority(state) : null;
    const from = state.owner[pid];
    const oldHolder = (state.holder && state.holder[pid]) || from;
    let forcedPlayerCapital = null;
    const government = FB.governments.forRealm(state, toRealm);
    if (!FB.governments.call(state, toRealm, 'territory', 'profile', {}, government).holdsCounties) return;
    const holderId = FB.governments.call(state, toRealm, 'holders', 'conquest', { provinceId:pid, previousHolderId:oldHolder }, government);
    if (holderId !== toRealm && (!state.realms[holderId] || !state.realms[holderId].alive ||
        FB.topRealm(state, holderId) !== FB.topRealm(state, toRealm))) return;
    state.owner[pid] = toRealm;
    if (state.holder) state.holder[pid] = holderId;
    FB.invalidateRealmCache();
    // relocate capitals; realms whose whole subtree is gone die — their
    // orphaned vassals (and a vassal player) reattach to the dead liege's liege
    for (const rid of [from, oldHolder]) {
      const fr = state.realms[rid];
      if (!fr || !fr.alive) continue;
      const terr = FB.realmTerritory(state, rid);
      if (FB.governments.call(state, rid, 'territory', 'defeat', { counties:terr, provinceId:pid, conquerorId:toRealm }).dissolve) {
        if (FB.mergeRealmTech) {
          FB.mergeRealmTech(state, FB.topRealm(state, toRealm), rid);
        }
        FB.markRealmDead(state, rid);
        for (const vid in state.realms) if (state.realms[vid].liege === rid) state.realms[vid].liege = fr.liege || null;
        if (state.player && state.player.liege === rid) {
          // a baron or personal Bishop is bound to the home county, not to
          // the dead lord's house: the office answers to whoever holds that
          // county now; landed vassals
          // reattach upward to the dead liege's own liege
          let nl = fr.liege || null;
          if (FB.station.isBaron(state.player, state)) {
            const h = (state.holder && state.holder[state.player.provinceId]) || state.owner[state.player.provinceId];
            if (h && h !== 'player' && state.realms[h] && state.realms[h].alive) nl = h;
          }
          FB.changePlayerLiege(state, nl, 'realm:liege_destroyed');
        }
      } else if (fr.capital === pid) {
        const moving = FB.mobile && FB.mobile.active(state, rid) && FB.mobile.migration(state, rid);
        if (moving) fr.capital = moving.at;
        else {
          const held = rid === 'player' ? FB.realmHeldCounties(state, 'player') : [];
          fr.capital = held.length ? held[0] : terr[0];
          if (rid === 'player' && held.length) forcedPlayerCapital = fr.capital;
        }
      }
    }
    // a crown with no land left in its kingdom loses the world's recognition
    FB.checkCrownRecognition(state, from);
    if (oldHolder !== from) FB.checkCrownRecognition(state, oldHolder);
    // only the receiving count can gain a ducal title from this transfer
    if (toRealm !== 'player') FB.recognizeCompleteDuchy(state, toRealm);
    // a tier-3 baron or Bishop is bound to the home county: if it changes
    // hands, the office answers to its new holder even while the old lord's
    // house survives elsewhere
    if (state.player && FB.station.isBaron(state.player, state) && state.player.provinceId === pid &&
        state.player.liege !== toRealm && toRealm !== 'player' &&
        state.realms[toRealm] && state.realms[toRealm].alive) {
      FB.changePlayerLiege(state, toRealm, 'realm:home_transfer');
    }
    // player consequences
    if (state.player && state.player.provs && state.player.provs.indexOf(pid) >= 0 && toRealm !== 'player') {
      state.player.provs.splice(state.player.provs.indexOf(pid), 1);
    }
    /* Losing the seat forces the same capital/home invariant onto a surviving
       directly held county. It is free and deliberately leaves the current
       ruler's voluntary lifetime marker unchanged. */
    if (forcedPlayerCapital && state.player.provinceId !== forcedPlayerCapital) {
      syncPlayerCapitalHome(state, forcedPlayerCapital);
    }
    if (state.player && FB.invalidateGuildMonopolies) {
      FB.invalidateGuildMonopolies(state);
    }
    if (state.player && FB.castellanyValidate) {
      FB.castellanyValidate(state, false);
    }
    if (FB.papacyProvinceTransferred) {
      FB.papacyProvinceTransferred(state, pid, from, toRealm);
    }
    if (state.player && state.player.provinceId === pid && FB.syncHomeCountyLord) {
      FB.syncHomeCountyLord(state);
    }
    if (serfAuthorityBefore && FB.serfHomeAuthority &&
        FB.noteSerfHomeTransition) {
      FB.noteSerfHomeTransition(state, 'county_transfer',
        serfAuthorityBefore, FB.serfHomeAuthority(state));
    }
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
  };

  /* a petty count dies without an heir: the fief escheats to his liege —
     unless the player borders it, shares its sovereign, and has the standing
     to win the scramble at court. Returns true when the house was buried */
  FB.escheatRealm = function (state, rid, opts) {
    opts = opts || {};
    const r = state.realms[rid];
    if (!r || !r.alive) return false;
    const held = FB.realmHeldCounties(state, rid);
    if (!held.length && !opts.recipientId) return false;
    if (opts.recipientId) {
      const recipient = state.realms[opts.recipientId];
      if (!recipient || !recipient.alive || opts.recipientId === rid) return false;
      let ancestor = r.liege;
      const seen = {};
      while (ancestor && ancestor !== opts.recipientId && !seen[ancestor]) {
        seen[ancestor] = true;
        ancestor = state.realms[ancestor] && state.realms[ancestor].liege;
      }
      if (ancestor !== opts.recipientId) return false;
    }
    const p = state.player;
    const liege = opts.recipientId || ((r.liege && state.realms[r.liege] && state.realms[r.liege].alive) ? r.liege : FB.topRealm(state, rid));
    // orphaned vassals pass to the dead house's liege
    for (const vid in state.realms) if (state.realms[vid].liege === rid) state.realms[vid].liege = liege || null;
    for (const pid of held) {
      const pr = FB.world.byId[pid];
      let toPlayer = false;
      if (liege === 'player') {
        // your own man dies heirless: the fief returns to your hand
        toPlayer = true;
        if (!opts.silent) {
          FB.news(state, FB.msg('news.world.escheat_to_player',
            '🕯 The lord of {province} dies without an heir — the {term:fief} returns to your hand.',
            { province: pr.name }));
        }
      } else if (!opts.recipientId && FB.station.holdsCounty(p, state) && p.provs && liege && state.realms[liege] &&
                 FB.topRealm(state, rid) === FB.playerRealmId(state)) {
        // the scramble: you must border the empty fief and share its sovereign
        let borders = false;
        for (const my of p.provs) { if (FB.world.adj[my] && FB.world.adj[my][pid]) { borders = true; break; } }
        if (borders) {
          const c = FB.liegeGrantChance(state,
            FB.clamp(0.10 +
              FB.standingOf(state, { kind:'realm', id:liege }) / 250 +
              p.prestige / 2000 +
              (p.warService || 0) / 100, 0.05, 0.6));
          if (FB.chance(c)) {
            toPlayer = true;
            FB.recordLiegeGrant(state);
            if (!opts.silent) {
              FB.news(state, FB.msg('news.world.escheat_granted',
                '🕯 The lord of {province} dies without an heir — {liege} passes over every other suit and invests you with {province}.',
                { province: pr.name, liege: FB.realmNameParam(state, state.realms[liege]) }));
            }
          }
        }
      }
      let successorHolder = FB.governments.call(state, liege, 'holders', 'vacancy', {
        provinceId:pid, previousHolderId:rid, proposedHolderId:toPlayer ? 'player' : liege
      });
      if (!state.realms[successorHolder] || !state.realms[successorHolder].alive ||
          FB.topRealm(state, successorHolder) !== FB.topRealm(state, liege))
        successorHolder = toPlayer ? 'player' : liege;
      toPlayer = successorHolder === 'player';
      if (toPlayer) {
        p.provs = p.provs || [];
        if (p.provs.indexOf(pid) < 0) p.provs.push(pid);
        state.holder[pid] = 'player';
      } else {
        state.holder[pid] = successorHolder;
        if (!opts.silent && (FB.game.observe ||
            (FB.world.adj[p.provinceId] && FB.world.adj[p.provinceId][pid]))) {
          FB.news(state, FB.msg('news.world.escheat_observed', {
            forms: {
              select: 'value', param: 'holder', cases: {
                realm: '🕯 {province} escheats to {liege} — its lord died without an heir.',
                other: '🕯 {province} escheats to the crown — its lord died without an heir.'
              }
            }
          }, {
            holder: state.realms[liege] ? 'realm' : 'other',
            province: pr.name,
            liege: state.realms[liege] ? FB.realmNameParam(state, state.realms[liege]) : ''
          }));
        }
      }
    }
    if (FB.mergeRealmTech) {
      FB.mergeRealmTech(state, FB.topRealm(state, liege || 'player'), rid);
    }
    if (FB.treasuryRetireRealm) FB.treasuryRetireRealm(state, rid, liege || 'player');
    FB.markRealmDead(state, rid);
    FB.invalidateRealmCache();
    FB.checkTierPromotions(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return true;
  };

  FB.playerRealmId = function (state) {
    // the SOVEREIGN realm the player answers to (liege's top, own realm, or home)
    if (!state) return null;
    if (state.realms && state.realms.player && state.realms.player.alive) return FB.topRealm(state, 'player');
    if (state.player && state.player.liege) return FB.topRealm(state, state.player.liege);
    return (state.owner && state.player && state.owner[state.player.provinceId]) || null;
  };

  /* The one authoritative physical conversion of empty land into a real
     county: clears the wasteland flag, stamps the settlers' culture and faith,
     development 1, and the given political holder and sovereign owner. A
     converted county keeps its bookmark lack of a duchy, so it stays outside
     every de jure duchy, kingdom claim, and title majority — a colony, never a
     duchy-maker. Boot site compilation skipped the wasteland, so the county
     now receives its deterministic generated settlement slots; realm caches,
     the market province list, and the map are invalidated together. The two
     Chronicle descriptors are shared by every caller.

     Callers pick the politics: the noble `settle_waste` deed passes the player
     as holder and then adds the county to the demesne and pays the cost; the
     commoner frontier journey passes the gateway county's holder and grants
     only household property. Returns the province, or null when the land is
     not convertible. */
  /* A broad scenic representation may be protected from county conversion.
     This pure fact says nothing about historical inhabitants or travel on
     independently represented inhabited counties. */
  FB.wastelandSettlementEligible = function (province) {
    return !!(province && province.wasteland &&
      (province.settlementPolicy === undefined || province.settlementPolicy === 'ordinary'));
  };

  /* Check the saved revision's declarations, never the currently bound map.
     Ownership/development also exposes conversions in pre-ledger saves. */
  FB.validateWastelandSettlements = function (state, definition) {
    if (!state) return true;
    definition = definition || FB.campaignBookmark(state);
    if (!definition) return true;
    const records = state.wastelandSettlements || {};
    for (const province of definition.provinces || []) {
      if (province.settlementPolicy !== 'protected') continue;
      const pid = province.id;
      if (ownKey(records, pid) || state.dev && state.dev[pid] > 0 &&
          (state.holder && state.holder[pid] || state.owner && state.owner[pid])) {
        throw new Error(FB.T('This save converts the protected scenic region {province} into a county.',
          {province:province.name}));
      }
    }
    return true;
  };

  /* Rebuild only the physical conversion; never replay settlement costs,
     ownership grants, development, population creation, promotions or news.
     Cached bookmark worlds must also forget conversions from a different life. */
  FB.restoreWastelandSettlements = function (state) {
    const world = FB.world;
    if (!world) return;
    // Direct repair calls share detached adoption's all-or-nothing preflight.
    FB.validateWastelandSettlements(state, {provinces:FBDATA.provinces});
    const legacy = state && !state.wastelandSettlements;
    const records = state ? (state.wastelandSettlements || {}) : {};
    const waste = {};
    for (const baseline of FBDATA.provinces) {
      const pid = baseline.id, pr = world.byId[pid];
      if (!pr) continue;
      if (ownKey(baseline, 'settlementPolicy')) pr.settlementPolicy = baseline.settlementPolicy;
      else delete pr.settlementPolicy;
      if (!baseline.wasteland) continue;
      waste[pid] = true;
      if (legacy && state.dev && state.dev[pid] > 0 &&
          ((state.holder && state.holder[pid]) || (state.owner && state.owner[pid]))) {
        const population = state.population && state.population.counties && state.population.counties[pid];
        const identity = population && (population.identity || (population.communities || [])[0]);
        const founder = state.chars && state.player && state.chars[state.player.charId];
        const culture = identity && identity.culture || founder && founder.culture;
        const religion = identity && identity.religion || founder && founder.religion;
        if (culture && religion) records[pid] = { culture:culture, religion:religion };
      }
      pr.wasteland = true;
      pr.culture = baseline.culture;
      pr.religion = baseline.religion;
      if (world.sitesByProv) delete world.sitesByProv[pid];
    }
    world.sites = (world.sites || []).filter(function (site) { return !waste[site.pid]; });
    world.sitesRender = world.sites.slice().sort(siteRenderCompare);
    for (const pid in records) {
      const record = records[pid], pr = world.byId[pid];
      if (!waste[pid] || !FB.wastelandSettlementEligible(pr) || !record || typeof record.culture !== 'string' ||
          typeof record.religion !== 'string' || !record.culture || !record.religion) continue;
      pr.wasteland = false;
      pr.culture = record.culture;
      pr.religion = record.religion;
      FB.worldCompileSettlements(pid);
    }
    if (state) state.wastelandSettlements = records;
    FB.invalidateRealmCache();
    if (FB.marketWorldDirty) FB.marketWorldDirty();
  };

  FB.materializeWasteland = function (state, pid, opts) {
    opts = opts || {};
    const pr = FB.world && FB.world.byId ? FB.world.byId[pid] : null;
    if (!FB.wastelandSettlementEligible(pr)) return null;
    const me = state.chars && state.player
      ? state.chars[state.player.charId] : null;
    const culture = opts.culture || (me && me.culture) || null;
    const religion = opts.religion || (me && me.religion) || null;
    const holderId = opts.holderId || null;
    const ownerId = opts.ownerId || holderId;
    if (!culture || !religion || !holderId || !ownerId) return null;
    state.wastelandSettlements = state.wastelandSettlements || {};
    state.wastelandSettlements[pid] = { culture:culture, religion:religion };
    pr.wasteland = false;
    pr.culture = culture;
    pr.religion = religion;
    state.dev[pid] = 1;
    state.holder[pid] = holderId;
    state.owner[pid] = ownerId;
    /* Population state was initialized while this province was empty. Add its
       settler community now so every live identity reader sees saved state. */
    if (FB.ensurePopulationState) FB.ensurePopulationState(state);
    FB.worldCompileSettlements(pid);
    if (FB.rememberSettlementSites) FB.rememberSettlementSites(state, pid);
    FB.invalidateRealmCache();
    if (FB.marketWorldDirty) FB.marketWorldDirty();
    // Finish the saved county ledger here, before a price preview can read it.
    if (FB.ensureMarket) FB.ensureMarket(state);
    FB.checkTierPromotions(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    FB.news(state, FB.msg('news.world.wasteland_settlement_record',
      'Settled the empty land of {province}.', { province: pr.name }));
    FB.news(state, FB.msg('news.world.wasteland_settled',
      '🌱 You settle the empty land of {province} — smoke rises where only the wind went before.',
      { province: pr.name }));
    return pr;
  };

  /* found a new holding on empty land: a bordering wasteland becomes a true
     county of the player's demesne — the settlers' own culture and faith,
     outside every de jure duchy (a colony, not a duchy-maker). The physical
     conversion lives in FB.materializeWasteland; this deed adds the demesne
     politics and the cost. */
  FB.settleWaste = function (state, pid) {
    const p = state.player, pr = FB.world.byId[pid];
    if (!FB.wastelandSettlementEligible(pr)) return;
    const me = state.chars[p.charId];
    const done = FB.materializeWasteland(state, pid, {
      culture: me.culture,
      religion: me.religion,
      holderId: 'player',
      ownerId: FB.playerRealmId(state) || 'player'
    });
    if (!done) return;
    p.provs = p.provs || [];
    if (p.provs.indexOf(pid) < 0) p.provs.push(pid);
    FB.applyEffects(state, {
      gold: -FBDATA.balance.settleGold, prestige: -FBDATA.balance.settlePrestige
    });
  };

  /* Personal campaigns belong to their actual endpoints, never their lieges. */
  FB.ordinaryWarParticipants = function (state, ownerId, war) {
    return war && war.enemy ? [ownerId, war.enemy] : [];
  };

  FB.warOpponents = function (state, realmId) {
    if (!state || !realmId) return [];
    const out = [];
    function collect(owner, war) {
      const pair = FB.ordinaryWarParticipants(state, owner, war);
      const index = pair.indexOf(realmId);
      if (index >= 0 && out.indexOf(pair[1 - index]) < 0) out.push(pair[1 - index]);
    }
    collect('player', state.player && state.player.war);
    for (const id in state.realms) {
      const realm = state.realms[id];
      if (id !== 'player' && realm && realm.alive) collect(id, realm.war);
    }
    if (FB.greatHolyWarEnemies) {
      for (const id of FB.greatHolyWarEnemies(state, realmId) || []) {
        if (out.indexOf(id) < 0) out.push(id);
      }
    }
    return out;
  };

  FB.isRealmAtWar = function (state, realmId) {
    if (!state || !realmId) return false;
    if (FB.greatHolyWarCamp && FB.greatHolyWarCamp(state, realmId)) return true;
    const personal = state.player && state.player.war;
    if (personal && personal.enemy &&
        (realmId === 'player' || personal.enemy === realmId)) return true;
    const own = state.realms && state.realms[realmId];
    if (realmId !== 'player' && own && own.alive && own.war && own.war.enemy) return true;
    for (const id in state.realms) {
      const realm = state.realms[id];
      if (id !== 'player' && realm && realm.alive && realm.war &&
          realm.war.enemy === realmId) return true;
    }
    return false;
  };

  function truceKey(a, b) { return JSON.stringify([a, b].sort()); }
  FB.truceExpiry = function (state, a, b) {
    const expiry = Number((state.truces || {})[truceKey(a, b)]) || 0;
    return expiry > state.turn ? expiry : 0;
  };
  FB.truceText = function (state, a, b) {
    const until = FB.truceExpiry(state, a, b);
    if (!until) return '';
    const date = FB.dateAtTurn(state, until);
    return FB.T('Truce until {season} {day}, {year}.', {
      season:FB.seasonName(date.season), day:date.day, year:date.year
    });
  };
  FB.concludeOrdinaryWar = function (state, owner, war, invalid) {
    if (!war || invalid) return;
    state.truces = state.truces || {};
    const pair = FB.ordinaryWarParticipants(state, owner, war);
    if (pair.length !== 2 || pair[0] === pair[1]) return;
    const key = truceKey(pair[0], pair[1]);
    state.truces[key] = Math.max(Number(state.truces[key]) || 0, state.turn + 720);
  };

  /* War reaches the household through the sovereign realm the player answers
     to, whether or not the protagonist personally rides with its host. */
  FB.playerRealmAtWar = function (state) {
    if (!state || !state.player) return false;
    const realmId = FB.playerRealmId(state);
    return !!state.player.war || !!(realmId && FB.isRealmAtWar(state, realmId));
  };

  /* Old saves may contain wars created before the one-war-per-sovereign
     invariant. Keep the player's valid war first, then accept valid AI wars
     in stable realm-id order while no endpoint is already occupied. */
  FB.repairWars = function (state) {
    if (!state || !state.player || !state.realms) return;
    if (!state.truces || typeof state.truces !== 'object' || Array.isArray(state.truces)) state.truces = {};
    const used = {}, activeHosts = {};
    const pw = state.player.war;
    if (pw) {
      const enemy = state.realms[pw.enemy];
      const enemyRealm = enemy && FB.topRealm(state, pw.enemy);
      if (!enemy || !enemy.alive || enemyRealm !== pw.enemy || pw.enemy === 'player') {
        state.player.war = null;
        if (FB.validateFocus) FB.validateFocus(state);
      } else {
        used.player = activeHosts.player = 1;
        used[enemyRealm] = activeHosts[enemyRealm] = 1;

        if (FB.applyPlayerWarEnemyStanding) {
          FB.applyPlayerWarEnemyStanding(state, pw, 'war:repair');
        }
        if (FB.ensurePlayerWarFeedback) FB.ensurePlayerWarFeedback(state);
        if (FB.ensurePlayerWarHistory) FB.ensurePlayerWarHistory(state);
      }
    }

    const ids = Object.keys(state.realms).sort();
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i], r = state.realms[id];
      if (id === 'player' || !r || !r.war) continue;
      const enemyId = r.war.enemy;
      const enemy = state.realms[enemyId];
      const valid = r.alive && !r.liege && enemy && enemy.alive && !enemy.liege &&
        enemyId !== 'player' && enemyId !== id;
      if (!valid || used[id] || used[enemyId]) {
        r.war = null;
        continue;
      }
      used[id] = used[enemyId] = 1;
      activeHosts[id] = activeHosts[enemyId] = 1;
    }

    const great = state.greatHolyWar;
    if (great && great.phase === 'active') {
      for (const campName of ['attackers', 'defenders']) {
        const camp = great.participants && great.participants[campName];
        if (!camp) continue;
        for (const participant of camp) {
          if (participant && participant.sovereign) {
            activeHosts[participant.realm] = 1;
          }
        }
      }
    }

    /* Detachments are ordinary extra host records since multi-host warfare.
       Standing scenario and moving-court hosts also retain their saved
       banners at peace until their existing commitments end. */
    const armies = Array.isArray(state.armies) ? state.armies : [];
    state.armies = armies.filter(function (army) {
      return !!(army && (activeHosts[army.realm] ||
        FB.scenarioHostStanding && FB.scenarioHostStanding(state, army) ||
        FB.federateHostStanding && FB.federateHostStanding(state, army)));
    });
  };

  /* ================= YEARLY WORLD TICK ================= */

  function dateNumber(date) {
    return date.year * 360 + date.season * 90 + (date.day - 1);
  }

  function scriptedFlag(event) {
    var subject = event.newRealm ? event.newRealm.id : event.realm;
    if (!event.id && event.season === undefined && event.day === undefined) {
      // Exact compatibility with the flags already present in old 867 saves.
      return 'scripted_' + event.year + '_' + subject;
    }
    return 'scripted_' + (FB.activeBookmarkId || '867') + '_' +
      (event.id || (event.year + '_' + subject));
  }

  /* Scripted history is checked after every calendar advance. Legacy entries
     mean Spring day 1 and retain their old flag/message identities; precise
     entries carry stable bookmark/event ids and may land on any campaign day. */
  let scriptedTickState = null;
  let nextScriptedDate = -Infinity;

  FB.scriptedTick = function (state) {
    var scripted = FBDATA.scripted || [];
    var today = dateNumber(state.date);
    /* Scripted history is immutable after a life begins. Once every pending
       entry lies in the future, retain the nearest due date instead of
       rebuilding every event flag and date on each intervening day. */
    if (scriptedTickState === state && today < nextScriptedDate) return;
    var nextDate = Infinity;
    for (var scriptedIndex = 0; scriptedIndex < scripted.length; scriptedIndex++) {
      var ev = scripted[scriptedIndex];
      var due = {
        year:ev.year,
        season:ev.season === undefined ? 0 : ev.season,
        day:ev.day === undefined ? 1 : ev.day
      };
      var flag = scriptedFlag(ev);
      if (state.flags[flag]) continue;
      var dueDate = dateNumber(due);
      if (today < dueDate) {
        if (dueDate < nextDate) nextDate = dueDate;
        continue;
      }
      state.flags[flag] = 1;
      var rid = state.openingInfrastructureState ? FB.startRealmId(state, ev.realm) : ev.realm;
      if (ev.newRealm) {
        rid = ev.newRealm.id;
        var cap = FB.world.byId[ev.newRealm.capital];
        var localIdentity = cap && FB.countyDominantCommunity
          ? FB.countyDominantCommunity(state, cap.id) : null;
        var formerSovereign = state.owner[ev.newRealm.capital];
        state.realms[rid] = {
          id: rid, name: ev.newRealm.name, color: ev.newRealm.color,
          capital: ev.newRealm.capital,
          aggression: ev.newRealm.aggression !== undefined ? ev.newRealm.aggression : 1,
          rank: ev.newRealm.rank || 3, liege: (state.openingInfrastructureState
            ? FB.startRealmId(state, ev.newRealm.liege) : ev.newRealm.liege) || null,
          techTraditions:Array.isArray(ev.newRealm.techTraditions)
            ? ev.newRealm.techTraditions.slice() : null,
          techSeed:ev.newRealm.techSeed || null,
          religion:ev.newRealm.religion ||
            (localIdentity && localIdentity.religion) ||
            (cap ? cap.religion : null),
          alive: true, ruler: makeRuler(
            (localIdentity && localIdentity.culture) ||
              (cap ? cap.culture : 'arabic'),
            ev.newRealm.ruler, state.date.year, state, rid), war: null, op: 0
        };
        if (ev.newRealm.titleKind && ev.newRealm.titleId) {
          state.realms[rid].titleKind = ev.newRealm.titleKind;
          state.realms[rid].titleId = ev.newRealm.titleId;
        }
        FB.repairRealmNames(state, rid);
        FB.ensureRealmSuccession(state, rid);
        if (FB.treasuryCreateFromCounties) FB.treasuryCreateFromCounties(state, rid,
          ev.targets.filter(function (pid) { return state.owner[pid] !== 'player'; }));
        if (!ev.newRealm.liege && formerSovereign && formerSovereign !== rid &&
            FB.mergeRealmTech) {
          FB.mergeRealmTech(state, rid, formerSovereign);
        }
      }
      if (state.realms[rid] && state.realms[rid].alive) {
        for (var targetIndex = 0; targetIndex < ev.targets.length; targetIndex++) {
          var pid = ev.targets[targetIndex];
          if (state.owner[pid] !== undefined && state.owner[pid] !== 'player') FB.transferProvince(state, pid, rid);
        }
      }
      var scriptedKey = FB.scriptedMessageKey(ev);
      FB.registerMessage(scriptedKey, { text: '📜 ' + ev.news });
      FB.news(state, FB.message(scriptedKey, {}));
    }
    scriptedTickState = state;
    nextScriptedDate = nextDate;
  };

  function aggressionBalance(key, fallback) {
    const raw = FBDATA.balance && FBDATA.balance[key];
    const value = Number(raw);
    return isFinite(value) ? value : fallback;
  }

  /* Recent unjustified declarations belong to the current protagonist. The
     projection is read-only so opening a war or ruler sheet cannot repair a
     save, prune history, or consume RNG. The next declaration is the only
     writer and compacts the bounded window before appending its semantic
     record. */
  FB.aggressiveWarHistory = function (state) {
    const p = state && state.player;
    const rows = p && p.aggressiveWars;
    if (!Array.isArray(rows)) return [];
    const memory = Math.max(0,
      aggressionBalance('warAggressionMemoryDays', 2880));
    const earliest = (Number(state.turn) || 0) - memory;
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row || typeof row !== 'object' || Array.isArray(row) ||
          !isFinite(Number(row.turn)) || Number(row.turn) > state.turn ||
          Number(row.turn) <= earliest ||
          typeof row.charId !== 'string' || row.charId !== p.charId ||
          typeof row.enemy !== 'string' || !row.enemy ||
          typeof row.target !== 'string' || !row.target) continue;
      out.push({
        turn:Number(row.turn),
        charId:row.charId,
        enemy:row.enemy,
        target:row.target
      });
    }
    out.sort(function (a, b) {
      const ae = String(a.enemy || ''), be = String(b.enemy || '');
      const at = String(a.target || ''), bt = String(b.target || '');
      return a.turn - b.turn ||
        (ae < be ? -1 : (ae > be ? 1 : 0)) ||
        (at < bt ? -1 : (at > bt ? 1 : 0));
    });
    return out;
  };

  FB.recordAggressiveWar = function (state, cause) {
    if (!state || !state.player || !cause ||
        cause.type !== 'aggression') return null;
    const rows = FB.aggressiveWarHistory(state);
    const record = {
      turn:state.turn,
      charId:state.player.charId,
      enemy:cause.enemy || state.owner[cause.target] || null,
      target:cause.target || null
    };
    rows.push(record);
    state.player.aggressiveWars = rows;
    return record;
  };

  FB.aggressiveWarBreakawayMultiplier = function (state, additionalWars) {
    const recent = FB.aggressiveWarHistory(state).length +
      Math.max(0, Math.floor(Number(additionalWars) || 0));
    const perRecent = Math.max(0,
      aggressionBalance('warAggressionBreakawayPerRecent', 0.5));
    return 1 + recent * perRecent;
  };

  /* This remains the existing seeded yearly breakaway check. Aggression only
     raises its chance for vassals beneath the player's crown; poor personal
     Standing compounds that pressure instead of creating an automatic
     rebellion or a second civil-war system. */
  FB.vassalBreakawayChance = function (state, rid) {
    const base = FB.clamp(
      FB.balanceFor(state,rid,'breakawayChance'), 0, 1);
    const realm = state && state.realms && state.realms[rid];
    const support = FB.rebelSupportMultiplier
      ? FB.rebelSupportMultiplier(state, rid) : 1;
    if (!realm || !realm.alive || !realm.liege) return base;
    const charter = realm.liege === 'player' &&
      FB.feudalCharterBreakawayMultiplier
      ? FB.feudalCharterBreakawayMultiplier(state, rid) : 1;
    if (FB.topRealm(state, rid) !== 'player') {
      return FB.clamp(base * support * charter, 0, 1);
    }
    const aggression = FB.aggressiveWarBreakawayMultiplier(state);
    if (aggression <= 1) return FB.clamp(base * support * charter, 0, 1);
    const standing = FB.standingOf
      ? FB.standingOf(state, { kind:'realm', id:rid }) : 0;
    const discontent = 1 + Math.min(1,
      Math.max(0, -(Number(standing) || 0)) / 100);
    return FB.clamp(base * aggression * discontent * support * charter, 0, 1);
  };

  /* Automatic war prestige is cause-aware in every settlement path. Event
     choices and field deeds may still earn their authored personal renown,
     but an unjustified declaration, conquest, or tribute grants no ordinary
     offensive-war reward. */
  FB.warPrestigeReward = function (source, stage) {
    const casus = source && source.casus ? source.casus : source;
    if (casus && casus.type === 'aggression') return 0;
    if (stage === 'declaration') return 5;
    if (stage === 'tribute') return 20;
    if (stage === 'conquest') return 50;
    if (stage === 'slipped') return 20;
    return 0;
  };

  /* Development changes have one clamp and feedback boundary. Positive
     changes stop at the current technology-lifted cap; losses remove only
     their stated amount even if conquest has since lowered that cap. */
  let developmentChangeState = null;
  let developmentChangeTurn = -1;
  let developmentChanged = {};

  function developmentChangesFor(state) {
    if (developmentChangeState !== state || developmentChangeTurn !== state.turn) {
      developmentChangeState = state;
      developmentChangeTurn = state.turn;
      developmentChanged = {};
    }
    return developmentChanged;
  }

  FB.playerDirectlyHoldsCounty = function (state, pid) {
    const p = state && state.player;
    return !!(p && Array.isArray(p.provs) && p.provs.indexOf(pid) >= 0);
  };

  /* Saves from before player development became condition-driven retain only
     the result of their old random drift. Rebuild direct counties once from
     the bookmark plus standing development buildings, and freeze each old
     building's actual contribution for exact demolition later. */
  FB.migratePlayerDevelopment = function (state) {
    const p = state && state.player;
    if (!p || p.developmentBaselineMigration === 1) return false;
    p.developmentBaselineMigration = 1;
    if (state.openingInfrastructureState || Object.keys(state.buildings || {}).some(function (pid) {
      return (state.buildings[pid] || []).some(function (r) { return r && r.buildingProfile; });
    })) return false;
    if (!state.dev || !Array.isArray(p.provs)) return false;
    let changed = false;
    for (const pid of p.provs) {
      const pr = FB.world && FB.world.byId && FB.world.byId[pid];
      if (!pr) continue;
      const cap = Math.max(1, Number(FB.devCap(state, pid)) || 10);
      let target = Math.max(1, Number(pr.dev0) || 1);
      const list = state.buildings && state.buildings[pid];
      if (Array.isArray(list)) {
        for (let i = 0; i < list.length; i++) {
          let record = list[i];
          const id = typeof record === 'string' ? record : record && record.id;
          const def = id && FBDATA.buildings[id];
          const delta = def ? Number(def.dev) : 0;
          if (!def || !isFinite(delta) || !delta ||
              (typeof record !== 'string' && record.ruined)) continue;
          const before = target;
          if (delta > 0) {
            if (target < cap) target = Math.min(cap, target + delta);
          } else {
            target = Math.max(1, target + delta);
          }
          if (typeof record === 'string') {
            record = list[i] = { s:0, id:id };
          }
          record.devGranted = target - before;
        }
      }
      if (state.dev[pid] !== target) {
        state.dev[pid] = target;
        if (FB.reconcileSettlementCommunities) {
          FB.reconcileSettlementCommunities(state, pid);
        }
        changed = true;
      }
    }
    if (changed) {
      FB.invalidateRealmCache();
      if (FB.map && FB.map.request) FB.map.request();
    }
    return changed;
  };

  FB.changeCountyDevelopment = function (state, pid, amount, cause) {
    if (!state || !state.dev || state.dev[pid] === undefined) return 0;
    const delta = Number(amount);
    if (!isFinite(delta) || !delta) return 0;
    const before = Number(state.dev[pid]);
    if (!isFinite(before)) return 0;
    let after = before;
    if (delta > 0) {
      const cap = Math.max(1, Number(FB.devCap(state, pid)) || 10);
      if (before < cap) after = Math.min(cap, before + delta);
    } else {
      after = Math.max(1, before + delta);
    }
    if (cause !== 'ai_drift') developmentChangesFor(state)[pid] = 1;
    if (after === before) return 0;
    if (FB.rememberSettlementSites) FB.rememberSettlementSites(state, pid);
    state.dev[pid] = after;
    if (FB.rememberSettlementSites) FB.rememberSettlementSites(state, pid);
    FB.invalidateRealmCache();
    if (FB.map && FB.map.request) FB.map.request();
    if (FB.reconcileSettlementCommunities) {
      FB.reconcileSettlementCommunities(state, pid);
    }
    if (after >= before) return after - before;
    if (!FB.playerDirectlyHoldsCounty(state, pid) &&
        (!state.player || state.player.provinceId !== pid)) return after - before;
    const pr = FB.world.byId[pid];
    const params = {
      province:pr ? pr.name : pid,
      development:after
    };
    if (cause === 'siege') {
      FB.news(state, FB.msg('news.world.development_siege_damage',
        '⚔ War damage in {province} lowers development to {development}.', params));
    } else if (cause === 'demolition') {
      FB.news(state, FB.msg('news.world.development_infrastructure_lost',
        '🏚 Lost infrastructure in {province} lowers development to {development}.',
        params));
    } else {
      FB.news(state, FB.msg('news.world.development_declined',
        '📉 Hard times in {province} - development falls to {development}.',
        params));
    }
    return after - before;
  };

  FB.damageCountyDevelopment = function (state, pid) {
    return FB.changeCountyDevelopment(state, pid, -1, 'siege');
  };

  /* AI-governed counties construct tangible settlement buildings during peace.
     Prioritizes productive economic anchors (mills, markets, harbors, bridges)
     and civic resilience (granaries, temples, libraries). Direct player
     counties use the player's own construction deeds.
     With work, an empty object the caller keeps, one call does one piece and
     work.open stays true until the last. Nothing may act in between. */
  FB.aiBuildingsYear = function (state, annualBudget, work) {
    const whole = !work;
    if (whole) work = {};
    if (!work.steps) work.steps = aiBuildingsYear(state, annualBudget, whole);
    do {
      work.open = !work.steps.next().done;
    } while (whole && work.open);
  };

  /* Each yield is a place where the pass may wait for the next frame: while the
     fiscal snapshot is read, before a realm chooses and after each purchase,
     which may read every account again. */
  function* aiBuildingsYear(state, annualBudget, whole) {
    if (!state || !state.realms || !state.dev) return;
    FB.buildingProfiles.reviewInheritedAI(state);
    const changed = developmentChangesFor(state);
    yield;

    // Reuse only after a no-purchase pass. Succession and population work have
    // already finished; any construction below invalidates the handoff.
    const fiscalContext = { accountsOnly:true };
    const snapshot = state.treasuryAccounting && state.treasuryAccounting.mode === 'active'
      ? yield* FB.dayPhases.inPieces(whole, function (work) {
        return FB.treasurySnapshot(state, fiscalContext, work);
      }) : null;
    if (annualBudget) annualBudget.snapshot = snapshot;
    yield;
    const reserves = FB.treasuryConstructionReserves ?
      FB.treasuryConstructionReserves(state, snapshot) : null;
    if (!reserves) return;

    /* Savings pay the purchase; recurring receipts must carry the upkeep.
       A building's own tax counts at the realm's current collection rate
       (domain penalties and tax technology), so over-extended realms do not
       expect full yields. Net balances track this year's purchases. */
    const civilianNet = Object.create(null), taxRate = Object.create(null);
    function upkeepBurden(rid, bdef) {
      let gain = 0;
      if (bdef.tax) {
        if (taxRate[rid] === undefined) {
          taxRate[rid] = FB.settlementCapacityProjection(state, rid).multiplier *
            FB.settlementCountyPenalty(state, rid) *
            Math.max(0, 1 + (FB.techBonus ? FB.techBonus(state, 'tax', FB.topRealm ? FB.topRealm(state, rid) : rid) : 0));
        }
        gain = bdef.tax * taxRate[rid];
      }
      return (bdef.upkeep || 0) - gain;
    }

    const contested = {};
    const armies = state.armies || [];
    for (let i = 0; i < armies.length; i++) {
      const armyPid = armies[i].at;
      const armyHolder = (state.holder && state.holder[armyPid]) || state.owner[armyPid];
      const armyController = !armyHolder ? null : armyHolder === 'player' ? 'player' :
        (FB.topRealm ? FB.topRealm(state, armyHolder) : armyHolder);
      if (armyController && FB.armiesHostile &&
          FB.armiesHostile(state, armies[i], { realm: armyController })) {
        contested[armyPid] = true;
      }
    }
    const campaign = state.greatHolyWar;
    const occupations = campaign && campaign.occupations || {};
    for (const opid in occupations) {
      if (occupations[opid] && (occupations[opid].progress || occupations[opid].occupied)) {
        contested[opid] = true;
      }
    }

    /* What AI rulers raise first comes from each building's aiBuildOrder;
       buildings without one (the fortification, archery butts) are never
       autobuilt here. Ties fall back to id order so the pass stays
       deterministic. */
    const buildingTable = FBDATA.buildings || {};
    const buildingPriority = Object.keys(buildingTable).filter(function (id) {
      const order = buildingTable[id] && buildingTable[id].aiBuildOrder;
      return typeof order === 'number' && isFinite(order);
    }).map(function (id) { return {id:id,order:buildingTable[id].aiBuildOrder,profileId:null}; });
    Object.keys(FBDATA.buildingProfiles).forEach(function (profileId) {
      const p = FBDATA.buildingProfiles[profileId];
      if (p.replace.aiBuildOrder !== undefined) buildingPriority.push({id:p.buildingId,order:p.replace.aiBuildOrder,profileId:profileId});
    });
    buildingPriority.sort(function (a,b) {
      return a.order-b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) ||
        (String(a.profileId) < String(b.profileId) ? -1 : String(a.profileId) > String(b.profileId) ? 1 : 0);
    });

    yield;
    const realmIds = Object.keys(state.realms);
    /* Development granted below invalidates strength and holdings caches.
       Direct ownership itself cannot change during this construction pass,
       so snapshot every realm's held counties before the first grant. Without
       this, each builder dirties the cache and the next realm rebuilds it by
       walking the complete political map. */
    const heldByRealm = Object.create(null);
    for (let ri = 0; ri < realmIds.length; ri++) {
      const rid = realmIds[ri];
      const realm = state.realms[rid];
      if (rid === 'player' || !realm || !realm.alive) continue;
      heldByRealm[rid] = FB.realmHeldCounties(state, rid).slice();
    }
    const profiled = Object.create(null); // whether a building has profiles
    for (let ri = 0; ri < realmIds.length; ri++) {
      const rid = realmIds[ri];
      if (rid === 'player') continue;
      const realm = state.realms[rid];
      if (!realm || !realm.alive) continue;

      const held = heldByRealm[rid] || [];
      if (!held.length) continue;
      if (reserves && (reserves[rid] === undefined || FB.treasuryAvailable(state, rid) <= reserves[rid])) continue;
      yield;
      const reserveSeasons = FB.balanceFor(state, rid, 'realmReserveSeasons');
      const maxPerYear = FB.balanceFor(state,rid,'aiMaxBuildingsPerYear');
      // Read once a realm: no purchase below changes its ruler, aim or policy.
      const investment = FB.aiDecisions.parameters(state,rid,'investment');
      if (civilianNet[rid] === undefined) {
        civilianNet[rid] = FB.treasuryCivilianNet(state, rid, snapshot && snapshot.rows && snapshot.rows[rid]) || 0;
      }

      let builtThisYear = 0;
      const sortedCounties = held.slice().sort(function (a, b) {
        const priorityA = a === realm.capital ? investment.capitalPriority : investment.interiorPriority;
        const priorityB = b === realm.capital ? investment.capitalPriority : investment.interiorPriority;
        if (priorityA !== priorityB) return priorityA-priorityB;
        const devA = Number(state.dev[a]) || 1;
        const devB = Number(state.dev[b]) || 1;
        return (devB-devA)*investment.developmentWeight || devA-devB;
      });

      for (let ci = 0; ci < sortedCounties.length; ci++) {
        if (builtThisYear >= maxPerYear) break;
        const pid = sortedCounties[ci];
        if (contested[pid] || changed[pid]) continue;
        if (FB.playerDirectlyHoldsCounty && FB.playerDirectlyHoldsCounty(state, pid)) continue;
        const pr = FB.world && FB.world.byId ? FB.world.byId[pid] : null;
        if (!pr || pr.wasteland) continue;

        const settlements = FB.settlementsOf ? FB.settlementsOf(state, pid) : [];
        if (!settlements.length) continue;

        const done = FB.builtIn ? FB.builtIn(state, pid) : [];
        const existingAt = Object.create(null);
        const countIn = Object.create(null);
        for (let di = 0; di < done.length; di++) {
          if (!done[di].ruined) {
            existingAt[done[di].s + ':' + done[di].id] = 1;
            countIn[done[di].id] = (countIn[done[di].id] || 0) + 1;
          }
        }
        const dev = (state.dev && state.dev[pid]) || 1;

        let chosen = null;
        const priorities = FB.aiDecisions.buildingPriorities(state,rid,pid,buildingPriority,investment);
        for (let bi = 0; bi < priorities.length; bi++) {
          const priority = priorities[bi], bid = priority.id;
          if (profiled[bid] === undefined) profiled[bid] = !!FB.buildingProfiles.ids(bid).length;
          if (profiled[bid]) {
            for (let slot=0; slot<settlements.length; slot++) {
              const options = FB.buildingProfiles.aiChoices(state,{kind:'realm',id:rid},pid,slot,bid,investment).filter(function (q) {
                return priority.profileId ? q.profileId === priority.profileId : !q.profileId ||
                  FBDATA.buildingProfiles[q.profileId].replace.aiBuildOrder === undefined;
              });
              const option = options.find(function (q) {
                const burden = upkeepBurden(rid, q.def);
                if (burden > 0 && civilianNet[rid] - burden < 0) return false;
                return q.cost + reserves[rid] + (q.def.upkeep || 0) * reserveSeasons <= FB.treasuryAvailable(state,rid);
              });
              if (option) { chosen = Object.assign({pid:pid,s:slot},option); break; }
            }
            if (chosen) break;
            continue;
          }
          const bdef = FBDATA.buildings && FBDATA.buildings[bid];
          if (!bdef || bdef.fort) continue;
          if (bdef.devMin && dev < bdef.devMin) continue;
          if (bdef.coastal && !pr.coastal) continue;
          if (bdef.terrains && bdef.terrains.indexOf(pr.terrain) < 0) continue;
          if (bdef.maxCounty && (countIn[bid] || 0) >= bdef.maxCounty) continue;
          if (bdef.requiresTech && FB.techRequirementMet &&
              !FB.techRequirementMet(state, bdef.requiresTech, rid)) continue;
          const burden = upkeepBurden(rid, bdef);
          if (burden > 0 && civilianNet[rid] - burden < 0) continue;
          const cost = reserves ? FB.buildCost(state, pid, bid, rid) : 0;
          if (reserves && cost + reserves[rid] + (bdef.upkeep || 0) * reserveSeasons > FB.treasuryAvailable(state, rid)) continue;

          for (let sIdx = 0; sIdx < settlements.length; sIdx++) {
            if (FB.aiCanBuildAt(state, rid, pid, sIdx, bid)) {
              chosen = { pid: pid, s: sIdx, id: bid, def: bdef, cost:cost };
              break;
            }
          }
          if (chosen) break;
        }

        if (chosen) {
          if (chosen.profileId || chosen.def.institutionProfile || chosen.def.operationProfile || chosen.def.seasonProfile || chosen.def.productionRecipeIds) {
            if (!reserves || !FB.buildRealm(state, rid, chosen.pid, chosen.s, chosen.id,
                reserves[rid] + (chosen.def.upkeep || 0) * reserveSeasons, chosen.profileId)) continue;
            reserves[rid] += (chosen.def.upkeep || 0) * reserveSeasons;
            civilianNet[rid] -= upkeepBurden(rid, chosen.def);
            if (annualBudget) annualBudget.snapshot = null;
            builtThisYear++;
            yield;
            continue;
          }
          if (reserves && !FB.treasurySpendOptional(state, rid, chosen.cost,
              reserves[rid] + (chosen.def.upkeep || 0) * reserveSeasons)) continue;
          if (reserves) reserves[rid] += (chosen.def.upkeep || 0) * reserveSeasons;
          civilianNet[rid] -= upkeepBurden(rid, chosen.def);
          state.buildings = state.buildings || {};
          if (annualBudget) annualBudget.snapshot = null;
          const list = state.buildings[chosen.pid] = state.buildings[chosen.pid] || [];
          const record = { s: chosen.s, id: chosen.id };
          list.push(record);
          if (FB.invalidateBuildingIndex) {
            FB.invalidateBuildingIndex(state, chosen.pid);
          }
          if (chosen.def.dev) {
            record.devGranted = FB.changeCountyDevelopment(state, chosen.pid,
              chosen.def.dev, 'ai_construction');
          }
          if (FB.reconcileSettlementCommunities) {
            FB.reconcileSettlementCommunities(state, chosen.pid);
          }
          builtThisYear++;
          yield;
        }
      }
    }
  }

  /* The yearly realm simulation asks the same two global questions many
     times while considering wars, raids, breakaways, and alliances. Their
     public helpers deliberately validate from authoritative state, but each
     validation walks every realm or every alliance. Build one live index for
     this annual pass instead; the few mutations below rebuild it immediately.
     This keeps Spring proportional to the map instead of multiplying every
     candidate realm by another complete political scan. */
  function worldYearWarIndex(state) {
    let counts = Object.create(null);
    let revision = 0;
    function key(rid) { return rid || null; }
    function add(rid) {
      rid = key(rid);
      if (rid) counts[rid] = (counts[rid] || 0) + 1;
    }
    function recordWar(ownerId, war) {
      if (!war) return;
      for (const id of FB.ordinaryWarParticipants(state, ownerId, war)) add(id);
    }
    function addWar(ownerId, war) {
      recordWar(ownerId, war);
      revision++;
    }
    function rebuild() {
      counts = Object.create(null);
      if (FB.realmWars) {
        for (const warId in (state.wars || {})) {
          const war = state.wars[warId];
          if (war && war.status === 'active') recordWar(war.attacker, war);
        }
      }
      const campaign = state.greatHolyWar;
      if (campaign && (campaign.phase === 'preparation' ||
          campaign.phase === 'active') && campaign.participants) {
        for (const camp of ['attackers','defenders']) {
          const participants = campaign.participants[camp] || [];
          for (let i = 0; i < participants.length; i++) {
            if (participants[i] && participants[i].realm) {
              add(participants[i].realm);
            }
          }
        }
        if (FB.greatHolyWarCamp && FB.greatHolyWarCamp(state, 'player')) {
          add('player');
          add(FB.playerRealmId(state));
        }
      }
      revision++;
    }
    rebuild();
    return {
      has:function (rid) {
        const normalized = key(rid);
        return !!((rid && counts[rid]) || (normalized && counts[normalized]));
      },
      addWar:addWar,
      addPlayerWar:function (war) {
        if (!war) return;
        recordWar('player', war);
        revision++;
      },
      revision:function () { return revision; },
      rebuild:rebuild
    };
  }

  /* Read-only projection for other world-scale yearly systems. It shares the
     exact normalization and holy war handling used by the world tick,
     without exposing the tick's mutation hooks. */
  FB.realmWarSnapshot = function (state) {
    const index = worldYearWarIndex(state);
    return { has:index.has };
  };

  function worldYearAllianceIndex(state) {
    let partners = Object.create(null);
    let revision = 0;
    function rebuild() {
      partners = Object.create(null);
      const alliances = FB.repairAlliances(state);
      for (let i = 0; i < alliances.length; i++) {
        const alliance = alliances[i];
        partners[alliance.a] = alliance.b;
        partners[alliance.b] = alliance.a;
      }
      revision++;
    }
    rebuild();
    return {
      has:function (rid) { return !!partners[rid]; },
      paired:function (a, b) { return partners[a] === b; },
      partner:function (rid) { return partners[rid] || null; },
      revision:function () { return revision; },
      rebuild:rebuild
    };
  }

  function worldYearDefensiveStrengthReader(state, wars, alliances) {
    let stamp = '';
    let values = Object.create(null);
    return function (rid) {
      const currentStamp = String(FB.realmStateRevision()) + ':' +
        wars.revision() + ':' + alliances.revision();
      if (stamp !== currentStamp) {
        stamp = currentStamp;
        values = Object.create(null);
      }
      if (Object.prototype.hasOwnProperty.call(values, rid)) return values[rid];
      const base = rid === 'player'
        ? (FB.playerMaxLevy ? FB.playerMaxLevy(state) : FB.playerLevy(state))
        : FB.aiBaseHost(state, rid);
      const allyId = alliances.partner(rid);
      if (!allyId || wars.has(allyId)) {
        values[rid] = base;
        return base;
      }
      const defenderBase = rid === 'player'
        ? FB.playerLevy(state) : FB.aiBaseHost(state, rid);
      const allyBase = allyId === 'player'
        ? FB.playerLevy(state) : FB.aiBaseHost(state, allyId);
      values[rid] = base + Math.max(0,
        Math.round(Math.min(allyBase * 0.25, defenderBase * 0.5)));
      return values[rid];
    };
  }

  /* Systems loaded later add what they do once the year has settled its realms:
     functions of the state, run in the order they were added. */
  FB.worldYearParts = [];

  /* The world's year. FB.worldTick(state) does all of it at once and returns the
     annual context. With a second argument, an empty object the caller keeps, it
     does one piece a call: year.open stays true until the last piece, whose call
     returns the context. Nothing outside may act on the campaign in between. */
  FB.worldTick = function (state, year) {
    const whole = !year;
    if (whole) year = {};
    if (!year.work) {
      year.open = true;
      year.label = 'World annual phase: preparation';
      year.work = worldYear(state, year, whole);
    }
    const timing = FB.game && FB.game._fastForwardTiming;
    let row = timing && year.label ? timing.enter(year.label) : null;
    try {
      for (;;) {
        const piece = year.work.next();
        if (piece.done) return piece.value;
        if (piece.value !== undefined) {
          year.label = piece.value;
          if (row) timing.leave(row);
          row = whole && timing && year.label ? timing.enter(year.label) : null;
        }
        if (!whole) return null;
      }
    } finally { if (row) timing.leave(row); }
  };

  /* Each yield is a place where the year may wait for the next frame. One with a
     text begins the part of that name; a plain one goes on with the same part.
     Everything the parts share lives here, so a wait changes nothing. */
  function* worldYear(state, year, whole) {
    const timing = FB.game && FB.game._fastForwardTiming;
    try {
      const B = FBDATA.balance;
      /* A direct annual step can precede the first daily campaign tick.
         Bind the compatibility war setters before building annual indexes
         or declaring breakaway wars, just as restore already does. */
      if (FB.ensureWars) FB.ensureWars(state);
      FB.ensureDynasticState(state, { yearly:true });
      yield;
      FB.checkAllCrownRecognition(state);
      yield;
      if (FB.realmStandingYearly) FB.realmStandingYearly(state);
      yield 'World annual phase: fortifications and population';
      if (FB.fortAIYear) FB.fortAIYear(state);
      yield;
      if (FB.populationYear) FB.populationYear(state);
      yield 'World annual phase: religion';
      if (FB.religionYear && FB.systemAvailable(state, 'ruler_conversion')) FB.religionYear(state);
      yield;
      if (FB.papacyYearly && FB.systemAvailable(state, 'papacy')) FB.papacyYearly(state);
      yield;
      if (FB.greatHolyWarYearly && FB.systemAvailable(state, 'great_holy_wars')) FB.greatHolyWarYearly(state);
      yield 'World annual phase: indexes and family links';
      /* Family deaths invalidate the live index. This read-only snapshot stays
         valid for retention and reverse-link cleanup for the rest of this
         mortality pass, avoiding one full character rebuild per corpse. */
      const familyLinks = FB.familyLinksSnapshot
        ? FB.familyLinksSnapshot(state) : null;
      const yearWars = worldYearWarIndex(state);
      const yearAlliances = worldYearAllianceIndex(state);
      const yearDefensiveStrength = worldYearDefensiveStrengthReader(
        state, yearWars, yearAlliances);
      const papalTerritorialIds = FB.religiousHeadRealmIds(state, 'papal_election');
      const annualContext = {
        courtMortalityHandled:Object.create(null)
      };

      yield 'World annual phase: realm families and rulers';
      // realm AI
      for (const id in state.realms) {
        const r = state.realms[id];
        if (!r.alive || r.rebelFaction) continue;
        yield;
        if (id === 'player') {
          const form = FB.governments.forRealm(state, id);
          if (form && form.use.succession.selectionManaged && r.succession && r.succession.members)
            tickRoyalFamily(state, id, familyLinks, r.succession, annualContext);
          continue;
        }
        if (FB.governments.successionForRealm(state, id).mobileLeadership && FB.mobile) {
          FB.mobile.annual(state, id);
          continue;
        }
        const delegatedLeadership = FB.governments.successionForRealm(state, id).delegatedLeadership;
        if (delegatedLeadership && FB.governments.support) {
          FB.governments.support.tick(state, id);
          const representative = FB.governments.support.delegate(state, id);
          if (representative) r.ruler.age = state.date.year - representative.born;
          if (representative && state.date.year - representative.born > 55 && FB.chance(0.07))
            FB.killChar(state, representative);
          continue;
        }
        if (timing) timing.count('World annual: realms processed');
        const papalTerritorialRealm = !!papalTerritorialIds[id];
        const papalClaimantId = papalTerritorialRealm &&
          FB.papacyClaimantForRealm &&
          FB.papacyClaimantForRealm(state, id);
        if (!papalTerritorialRealm) {
          tickRoyalFamily(state, id, familyLinks, r.succession, annualContext);
        }
        // a vassal house's standing at its liege's court drifts with the years
        if (r.liege) {
          r.favor = FB.clamp((r.favor || 0) + FB.ri(-9, 9), -100, 100);
          if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
        }
        // ruler ages & dies
        r.ruler.age++;
        const q = Math.max(0, (r.ruler.age > 70 ? 0.18 : r.ruler.age > 55 ? 0.07 : 0.02) -
          (FB.techBonus ? FB.techBonus(state, 'health', id) : 0));
        if ((!papalTerritorialRealm || papalClaimantId) &&
            papalClaimantId !== state.player.charId && FB.chance(q)) {
          if (timing) timing.count('World annual: ruler deaths');
          const appointedTenureEnds = FB.feudalTenureEndsAtDeath &&
            FB.feudalTenureEndsAtDeath(state, id);
          const appointedTenure = appointedTenureEnds && FB.feudalContractOf
            ? FB.feudalContractOf(state, id).tenure : null;
          const succession = papalClaimantId ? r.succession :
            FB.refreshRealmSuccession(state, id);
          // Escheat is now the last resort for a genuinely exhausted count line.
          if (!appointedTenureEnds && !papalClaimantId && r.liege && FB.realmRank.isCounty(r, state) &&
              (!succession || !succession.heirId) &&
              FB.chance(B.escheatChance || 0) && FB.escheatRealm(state, id)) {
            yearAlliances.rebuild();
            yearWars.rebuild();
            continue;
          }
          const oldGeneration = r.ruler.generation;
          const rulerMember = succession && succession.members[succession.rulerMemberId];
          const rulerChar = papalClaimantId
            ? state.chars[papalClaimantId]
            : rulerMember && rulerMember.charId && state.chars[rulerMember.charId];
          if (rulerChar && !rulerChar.dead && FB.killChar) {
            const playerChar = state.chars[state.player.charId];
            const wasPlayerSpouse = playerChar &&
              (playerChar.spouseId === rulerChar.id ||
                rulerChar.spouseId === playerChar.id);
            /* Every reigning ruler is a full record now, and every reigning
               ruler eventually dies. Read retention before FB.killChar severs
               the links the predicate consults, then compact once the crown has
               moved on - otherwise a long campaign accumulates one dead ruler
               per realm per generation and stops being bound by the map. */
            const compactRuler = !papalClaimantId && rulerMember &&
              rulerMember.charId === rulerChar.id && FB.courtRecordRetained &&
              !FB.courtRecordRetained(state, rulerChar,
                familyLinks && familyLinks.kinById, familyLinks);
            // A courted royal remains a full character after taking the throne.
            // Use the normal death path so marriage and role links also close;
            // royalCharDied advances the realm exactly once.
            FB.killChar(state, rulerChar, { familyLinks:familyLinks });
            if (compactRuler && FB.compactCourtRecord) {
              rulerMember.alive = false;
              FB.compactCourtRecord(state, rulerMember, rulerChar, {
                retentionChecked:true,
                kinById:familyLinks && familyLinks.kinById
              });
            }
            if (wasPlayerSpouse) {
              FB.news(state, FB.msg('news.life.spouse_died',
                '🕯 Your spouse {name} has died. The house is quieter, and colder.',
                { name:rulerChar.name }));
              if (FB.spouseDied) FB.spouseDied(state, rulerChar);
              if (FB.promoteSpouse) FB.promoteSpouse(state);
            }
          } else {
            if (papalClaimantId && FB.startPapalElection) {
              FB.succeedReligiousHead(state, FB.realmReligionId(state, id), { reason:'death' });
            } else {
              if (rulerMember) rulerMember.alive = false;
              FB.advanceRealmSuccession(state, id);
            }
          }
          // Defensive repair for malformed saves whose materialized ruler was
          // already dead but had not advanced the compact succession record.
          if (!papalClaimantId && r.alive && r.ruler.generation === oldGeneration) {
            FB.advanceRealmSuccession(state, id);
          }
          /* Succession can end an alliance, absorb a realm, or otherwise
             change which sovereign owns a live conflict. Refresh the annual
             indexes once for that actual mutation, not on every query. */
          yearAlliances.rebuild();
          yearWars.rebuild();
          if (appointedTenureEnds && r.alive && FB.revertFeudalRealm &&
              FB.revertFeudalRealm(state, id, appointedTenure)) {
            yearAlliances.rebuild();
            yearWars.rebuild();
            continue;
          }
          if (!papalClaimantId && r.ruler.generation !== oldGeneration &&
              (FB.game.observe || id === FB.playerRealmId(state) ||
                id === state.player.liege)) {
            FB.news(state, FB.msg('news.world.ruler_succeeds',
              '👑 The ruler of {realm} is dead. {ruler} rises in their place.',
              { realm: FB.realmNameParam(state, r), ruler: r.ruler.name }));
          }
          if (!r.alive) continue; // the new ruler was the protagonist and joined the realms
        }
        if (r.liege) continue; // vassals make no foreign policy of their own
        // Ordinary campaigns resolve through the shared seasonal registry.
        if (!r.war && !yearWars.has(id) && FB.aiRaidTick) {
          FB.aiRaidTick(state, id, r, B, true);
        }
      }

      yield 'World annual phase: vassal breakaways';
      // vassal breakaways: a strong duke or subject king may renounce his
      // liege and stand alone; the old sovereign marches to take him back
      for (const id in state.realms) {
        const r = state.realms[id];
        if (!r.alive || !r.liege || id === 'player') continue;
        yield;
        if (FB.intrigueRealmRulerCaptive &&
            FB.intrigueRealmRulerCaptive(state, id)) continue;
        const top = FB.topRealm(state, id);
        if (top === id || yearWars.has(top)) continue;
        if (FB.truceExpiry(state, id, top) || FB.truceExpiry(state, id, r.liege)) continue;
        // the 1.5% gate first: realmTerritory walks the whole realm table, and
        // ~98.5% of that work was thrown away when the roll failed
        if (!FB.chance(FB.vassalBreakawayChance(state, id))) continue;
        const terr = FB.realmTerritory(state, id);
        if (terr.length < 3) continue;
        if (FB.realmStrength(state, top) < 8) continue;
        if (timing) timing.count('World annual: breakaways');
        const formerLiege = r.liege;
        const rebel = FB.realmRulerCharacterSnapshot(state, id) || FB.materializeRealmRuler(state, id);
        if (FB.justiceRecordRebellion) {
          if (rebel) FB.justiceRecordRebellion(state, top, rebel.id, 'breakaway:' + id + ':' + state.turn);
        }
        r.liege = null;
        for (const pid of terr) state.owner[pid] = id;
        FB.invalidateRealmCache();
        if (FB.mergeRealmTech) FB.mergeRealmTech(state, id, top);
        const tr = state.realms[top];
        if (top === 'player') {
          // the player's own vassal rises: fought as a defensive war of the
          // player's, never as realms.player.war — the AI loop skips the
          // player, so a war parked there could neither resolve nor be fought
          if (tr && tr.alive && !state.player.war) {
            state.player.war = { enemy: id, target: null, wins: 0, losses: 0, seasons: 0,
              defending: true, casus: { type: 'independence', rebel: id,
                formerLiege:formerLiege, rebelCharId:rebel && rebel.id } };
            yearWars.addPlayerWar(state.player.war);
            FB.warFooting(state);
            FB.announcePlayerDefense(state);
            if (FB.ui && FB.ui.maybeTip) {
              FB.ui.maybeTip('war-declared',
                '💡 War has come! The muster raises your host. Follow the fighting on the map and keep the household safe.',
                '#mapwrap');
            }
          }
        } else if (tr && tr.alive && !tr.war) {
          tr.war = { enemy: id, years: 0, captures: 0,
            casus: { type: 'border', label: 'Breakaway war', rebel:id,
              formerLiege:formerLiege, rebelCharId:rebel && rebel.id } };
          yearWars.addWar(top, tr.war);
        }
        yearWars.rebuild();
        yearAlliances.rebuild();
        if (top === FB.playerRealmId(state) || id === state.player.liege || FB.game.observe) {
          FB.news(state, FB.msg('news.world.breakaway', {
            forms: {
              select: 'value', param: 'overlord', cases: {
                realm: '🔥 {realm} renounces the suzerainty of {liege}!',
                other: '🔥 {realm} renounces the suzerainty of the crown!'
              }
            }
          }, { overlord: tr ? 'realm' : 'other', realm: FB.realmNameParam(state, r), liege: tr ? FB.realmNameParam(state, tr) : '' }));
        }
      }

      yield 'World annual phase: alliances';
      /* A rare yearly opening between neighboring, peaceful sovereign crowns.
         The compact is bilateral and defensive; no allied war is created. */
      const courted = {};
      for (const id in state.realms) {
        const r = state.realms[id];
        if (id === 'player' || !r.alive || r.liege) continue;
        yield;
        if (!FB.realmRank.isRoyal(r, state) || yearWars.has(id) ||
            courted[id] || yearAlliances.has(id) || !FB.chance(FB.governments.call(state, id, 'ai', 'goals', {}).allianceChance)) continue;
        const choices = [];
        for (const id2 in state.realms) {
          const r2 = state.realms[id2];
          if (id2 === id || id2 === 'player' || !r2.alive || r2.liege || !FB.realmRank.isRoyal(r2, state) ||
              yearWars.has(id2) || courted[id2] || yearAlliances.has(id2)) continue;
          if (!FB.realmsAdjacent(state, id, id2)) continue;
          if (!realmsFaithCompatible(state, id, id2)) continue;
          choices.push(id2);
        }
        if (choices.length) {
          const partner = FB.aiDecisions.resolve(state,id,'diplomacy').definition.mode === 'first' ? FB.pick(choices) :
            FB.aiDecisions.choose(state,id,'diplomacy',choices.map(function (rid) {
              return {id:rid,eligible:true,facts:FB.aiDecisions.diplomaticFacts(state,id,rid)};
            }));
          if (!partner) continue;
          if (FB.formAlliance(state, id, partner, 'dynastic')) {
            if (timing) timing.count('World annual: alliances formed');
            yearAlliances.rebuild();
            courted[id] = courted[partner] = 1;
            if (FB.game.observe || id === FB.playerRealmId(state) || partner === FB.playerRealmId(state)) {
              FB.news(state, FB.msg('news.world.alliance_formed',
                '🤝 {realm} and {ally} bind themselves in a defensive alliance.',
                { realm: FB.realmNameParam(state, r), ally: FB.realmNameParam(state, state.realms[partner]) }));
            }
          }
        }
      }

      yield 'World annual phase: ruler agency';
      if (FB.rulerAgencyYearly) FB.rulerAgencyYearly(state, familyLinks);

      yield 'World annual phase: AI buildings';
      const annualBudget = {};
      yield* FB.dayPhases.inPieces(whole, function (work) {
        return FB.aiBuildingsYear(state, annualBudget, work);
      });
      yield;
      if (FB.buildingSeasons.runAI(state)) annualBudget.snapshot = null;
      yield;
      if (FB.buildingOperations.runAI(state)) annualBudget.snapshot = null;
      yield;
      if (FB.treasurySurplusYear) {
        yield* FB.dayPhases.inPieces(whole, function (work) {
          return FB.treasurySurplusYear(state, annualBudget.snapshot, work);
        });
      }

      for (const part of FB.worldYearParts) {
        yield ''; // these have no timing row of their own
        part(state);
      }
      return annualContext;
    } finally { year.open = false; }
  }

  /* ================= PLAYER WAR (seasonal) ================= */

  /* The player's host composition: the dev-driven muster is the levy (massed,
     untrained foot); buildings, national technology, positions, and a landed
     baron's household add archers, cavalry, and men-at-arms; culture- and
     technology-unlocked classes (FBDATA.unitClasses) convert a share of the
     levy into their own companies. */
  FB.playerCompositionBreakdown = function (state, baseline) {
    const B = FBDATA.balance;
    const p = state.player;
    const comp = {};
    const mustered = FB.unitClassIds().filter(function (id) {
      const def = (FBDATA.unitClasses || {})[id];
      return !def || !def.hired;
    });
    /* Role-named manpower lands in each role's default class
       (data/units.js): the levy pool, the household retinue and the
       missile arm that archery buildings and flat archer effects feed. */
    const levyClass = FB.unitRoleClass('levy_infantry');
    const householdClass = FB.unitRoleClass('household');
    const missileClass = FB.unitRoleClass('missile');
    for (const classId of mustered) comp[classId] = 0;
    const entries = [];
    function add(unit, kind, amount, data) {
      if (!amount) return;
      comp[unit] += amount;
      const entry = { unit:unit, kind:kind, amount:amount };
      if (data) for (const key in data) entry[key] = data[key];
      entries.push(entry);
    }
    function buildingEntries(key, unit) {
      if (key === 'retinue' || key === 'archers') {
        const context = { capacities:{} };
        for (const site of FB.directSettlements(state)) {
          if (FB.recruitmentCountyBlocked(state, 'player', site.provinceId)) continue;
          const a = FB.settlementFiscalProjection(state, site.provinceId, site.settlement, context).amounts;
          for (const built of FB.builtIn(state, site.provinceId)) {
            if (built.s !== site.settlement || built.ruined || built.institutionBinding && !FB.buildingInstitutionOperating(state, site.provinceId, built)) continue;
            const def = FB.buildingOperations.effects(state, site.provinceId, built);
            if (def && def[key]) add(unit, 'building', def[key] * a.countyPenalty *
              a.settlementPenalty * (1 - a.serviceRate), { buildingId:built.id, count:1 });
          }
        }
        return;
      }
      for (const row of FB.buildingProfiles.effectRows(state,key,'player')) {
        const detail = {buildingId:row.buildingId,count:row.count};
        if (row.profileId) detail.profileId = row.profileId;
        add(unit,'building',row.amount,detail);
      }
    }

    const territorial = FB.directSettlements(state);
    const fiscalContext = { capacities:{}, baseline:!!baseline };
    let settlementService = 0, countyLevyPenalty = 0, settlementLevyPenalty = 0;
    for (const site of territorial) {
      const pid = site.provinceId;
      if (FB.recruitmentCountyBlocked && FB.recruitmentCountyBlocked(state, 'player', pid)) continue;
      const f = FB.settlementFiscalProjection(state, pid, site.settlement, fiscalContext);
      // Capacity is itemized below, so restore the pre-capacity personal source.
      const factor = f.amounts.countyPenalty * f.amounts.settlementPenalty;
      const localBuildings = FB.buildingBonusAt(state, pid, site.settlement, 'levy');
      let support = FB.countySupportFactor(state, pid);
      if (FB.hasModifier(state, 'commons_uprising', pid)) support *= 1 - FB.commonsUprisingReduction(state, pid);
      const own = factor ? f.amounts.levy / factor : 0;
      add(levyClass, 'county', own - localBuildings * support, { pid:pid });
      settlementService += f.amounts.levyDues;
      countyLevyPenalty += own * (f.amounts.countyPenalty - 1);
      settlementLevyPenalty += own * f.amounts.countyPenalty * (f.amounts.settlementPenalty - 1);
    }
    if (!territorial.length && FB.station.isLanded(p, state) && FB.castellanyOf && FB.castellanyOf(state)) {
      add(householdClass, 'castellany_retinue', B.baronyRetinue || 120);
    }
    if (FB.hasBishopric && FB.hasBishopric(state, state.chars[p.charId])) {
      add(householdClass, 'episcopal_household',
        FB.bishopricRetinue ? FB.bishopricRetinue(state) : 120);
    }
    if (FB.abbeyRetinue) add(householdClass, 'abbey_household', FB.abbeyRetinue(state));
    if (FB.enterpriseUpgradeEffect) {
      const privateCounties = {};
      for (const enterprise of FB.enterpriseList(state)) privateCounties[enterprise.provinceId] = true;
      for (const pid of Object.keys(privateCounties)) {
        if (FB.recruitmentCountyBlocked(state, 'player', pid)) continue;
        add(levyClass, 'enterprise', FB.enterpriseUpgradeEffect(state, 'levy', pid), { pid:pid });
        add(householdClass, 'enterprise', FB.enterpriseUpgradeEffect(state, 'retinue', pid), { pid:pid });
      }
    }
    if (FB.householdStandardEffect) {
      add(levyClass, 'household_standard',
        FB.householdStandardEffect(state, 'levy'));
      add(householdClass, 'household_standard',
        FB.householdStandardEffect(state, 'retinue'));
    }

    if (FB.station.isLanded(p, state)) {
      buildingEntries('levy', levyClass);
      for (const site of territorial) {
        const pid = site.provinceId;
        if (FB.recruitmentCountyBlocked && FB.recruitmentCountyBlocked(state, 'player', pid)) continue;
        const levy = FB.buildingBonusAt(state, pid, site.settlement, 'levy');
        if (!levy) continue;
        let factor = FB.countySupportFactor(state, pid);
        if (FB.hasModifier(state, 'commons_uprising', pid)) factor *= 1 - FB.commonsUprisingReduction(state, pid);
        add(levyClass, 'popular_support', levy * (factor - 1), { pid:pid, rate:factor - 1 });
      }
      if (countyLevyPenalty) add(levyClass, 'domain_penalty', countyLevyPenalty);
      if (settlementLevyPenalty) add(levyClass, 'settlement_penalty', settlementLevyPenalty);
      if (settlementService) add(levyClass, 'settlement_service', -settlementService);
      buildingEntries('retinue', householdClass);
      buildingEntries('archers', missileClass);
      const techUnits = FB.techUnits ? FB.techUnits(state) :
        { levy:0, arch:FB.techBonus(state, 'archers'), cav:0,
          ret:FB.techBonus(state, 'retinue') };
      for (const unit of mustered) {
        if (techUnits[unit]) add(unit, 'technology_flat', techUnits[unit], { key:unit });
      }

      /* Technology and Council percentages share one multiplier in the
         historical calculation. Itemizing both against the same base keeps
         that arithmetic exact. */
      const ownBase = comp[levyClass];
      const techRate = FB.techBonus(state, 'levy');
      const councilRate = FB.councilBonus ? FB.councilBonus(state, 'levy') : 0;
      if (techRate) add(levyClass, 'technology_rate', ownBase * techRate, { rate:techRate });
      if (councilRate) add(levyClass, 'council_rate', ownBase * councilRate, {
        rate:councilRate, seatId:'constable'
      });

      const me = state.chars[p.charId];
      for (const tid of (me ? me.traits : [])) {
        const trait = FBDATA.traits[tid];
        const traitRate = trait && trait.war && Number(trait.war.levy);
        if (isFinite(traitRate) && traitRate) {
          add(levyClass, 'trait_rate', ownBase * traitRate, {
            rate:traitRate, traitId:tid
          });
        }
      }
      const martialRate = (me ? FB.skillOf(me, 'mar') : 0) * (B.levyPerMartial || 0);
      if (martialRate) {
        const beforeMartial = comp[levyClass];
        add(levyClass, 'martial_rate', beforeMartial * martialRate, { rate:martialRate });
      }

      if (p.liege && (p.provs || []).length) {
        const government = FB.governments.forRealm(state, 'player');
        const rate = FB.feudalCharterDef(FB.feudalContractOf(state, 'player').charterId).levyShare;
        let service = 0;
        for (const site of territorial) {
          if (FB.settlementCountyHolder(state, site.provinceId) !== 'player' ||
              FB.recruitmentCountyBlocked(state, 'player', site.provinceId)) continue;
          const a = FB.settlementFiscalProjection(state, site.provinceId, site.settlement, fiscalContext).amounts;
          service += FB.governments.call(state, 'player', 'levy', 'service', { amount:a.availableLevy + a.specialists - a.specialistDues, share:rate }, government);
        }
        if (service) add(levyClass, 'settlement_service', -Math.min(comp[levyClass], service));
      }
      let localDues = 0;
      for (const pid of FB.realmHeldCounties(state, 'player')) {
        if (FB.recruitmentCountyBlocked(state, 'player', pid)) continue;
        for (let slot = 0; slot < FB.settlementVisibleCount(state, pid); slot++) {
          const fiscal = FB.settlementFiscalProjection(state, pid, slot, fiscalContext);
          if (fiscal) localDues += fiscal.amounts.levyDues + fiscal.amounts.specialistDues;
        }
      }
      if (localDues) add(levyClass, 'settlement_contribution', localDues);

      /* Vassal men arrive after own-domain modifiers. A called favor raises
         only that named vassal's contribution and stays visible here. */
      for (const vid of FB.playerVassals(state)) {
        const rate = FB.vassalLevyRate
          ? FB.vassalLevyRate(state, vid) : (B.vassalLevyRate || 0);
        const amount = FB.vassalLevyContribution
          ? FB.vassalLevyContribution(state, vid, 'player') : 0;
        add(levyClass, 'vassal', amount, {
          rid:vid, rate:rate,
          favored:!!(FB.vassalLevyFavor && FB.vassalLevyFavor(state, vid))
        });
      }

      /* Fort garrisons stay behind when the field host musters. They are a
         named negative levy source, clamped so a sparse domain never turns
         the deployable levy below zero. */
      const garrison = FB.fortGarrisonBurden
        ? Math.min(comp[levyClass], FB.fortGarrisonBurden(state, 'player', 'player')) : 0;
      if (garrison) add(levyClass, 'fort_garrison', -garrison);
    }

    /* Earned posts and paid household offices add named professionals. They
       are outside the levy percentages because they are already sworn. */
    if (FB.positionContributions) {
      for (const source of FB.positionContributions(state, 'retinue')) {
        add(householdClass, source.kind, source.amount, {
          positionId:source.id, charId:source.charId || null
        });
      }
    }

    for (const unit of mustered) {
      const papalMultiplier = FB.papacyRealmStrengthMultiplier
        ? FB.papacyRealmStrengthMultiplier(state, 'player') : 1;
      if (papalMultiplier !== 1 && comp[unit]) {
        add(unit, 'papal_policy', comp[unit] * (papalMultiplier - 1), {
          rate:papalMultiplier - 1
        });
      }
      const rounded = Math.round(comp[unit]);
      const adjustment = rounded - comp[unit];
      if (Math.abs(adjustment) > 0.0001) {
        entries.push({ unit:unit, kind:'rounding', amount:adjustment });
      }
      comp[unit] = rounded;
    }

    /* Culture- and technology-unlocked classes convert a share of the
       mustered levy into their own companies (FBDATA.unitClasses `share`);
       the host's headcount is unchanged. */
    for (const unit of mustered) {
      if (unit === levyClass) continue;
      const def = (FBDATA.unitClasses || {})[unit];
      const share = def && Number(def.share);
      if (!share || share <= 0 || !comp[levyClass]) continue;
      if (!(FB.unitClassUnlocked && FB.unitClassUnlocked(state, unit))) {
        continue;
      }
      const territorialShare = FB.unitClassTerritorialShare
        ? FB.unitClassTerritorialShare(state, unit, 'player') : 1;
      const converted = Math.min(comp[levyClass],
        Math.round(comp[levyClass] * Math.min(1, share) *
          FB.clamp(territorialShare, 0, 1)));
      if (!converted) continue;
      add(levyClass, 'unit_class_conversion', -converted, { unitClassId:unit });
      add(unit, 'unit_class', converted, { unitClassId:unit });
    }

    let total = 0;
    for (const unit of mustered) total += comp[unit];
    return {
      units:comp,
      entries:entries,
      total:total
    };
  };

  FB.playerComposition = function (state, baseline) {
    const c = FB.playerCompositionBreakdown(state, baseline).units;
    const out = {};
    for (const key in c) out[key] = c[key];
    return FB.fiscalLimitComposition ? FB.fiscalLimitComposition(state, out) : out;
  };

  FB.playerLevy = function (state) {
    const c = FB.playerComposition(state);
    let total = 0;
    for (const key in c) total += c[key];
    return total;
  };

  FB.playerMaxLevy = function (state) {
    const c = FB.playerComposition(state, true);
    let total = 0;
    for (const key in c) total += c[key];
    return total;
  };

  /* Is the player personally caught up in a war? While true, only events
     marked wartime:true fire on slot days — ordinary life is postponed. */
  FB.atWarPersonally = function (state) {
    const p = state.player;
    if (p.war) return true;
    if (FB.playerGreatHolyWarActive && FB.playerGreatHolyWarActive(state)) return true;
    if (FB.activeMilitaryCommand && FB.activeMilitaryCommand(state)) return true;
    if (p.flags.on_campaign) return true;
    if (p.flags.with_liege_host && p.liege && FB.isRealmAtWar(state, p.liege)) return true;
    if (FB.professionHasRole(p.profession, 'arms') &&
        FB.isRealmAtWar(state, state.owner[p.provinceId])) return true;
    return false;
  };

  /* Move the player onto a war footing: remember the peacetime focus and
     take command of the host. validateFocus restores the old focus at peace.
     The host musters the moment war begins (every war-start path comes
     through here) — the muster events that follow only decide whether it
     takes the field with hired companies or a great levy behind it. A host
     still inside its rearm window (armyDown) cannot rise yet; the muster
     event's war_raise retries once the window has passed. */
  FB.warFooting = function (state) {
    const p = state.player;
    if (p.war) playerWarEventId(state);
    if (p.war && FB.ensurePlayerWarHistory) {
      const report = FB.ensurePlayerWarHistory(state);
      if (report && !p.war.hostileRecordAnnounced) {
        p.war.hostileRecordAnnounced = 1;
        const enemy = state.realms[p.war.enemy];
        const target = p.war.target && FB.world.byId[p.war.target];
        FB.news(state, FB.msg('news.war.record_opened', {
          forms: {
            select:'value', param:'targeted', cases: {
              yes:'⚔ War begins with {enemy} over {province}.',
              other:'⚔ War begins with {enemy}.'
            }
          }
        }, {
          targeted:target ? 'yes' : 'other',
          enemy:enemy ? FB.realmNameParam(state, enemy) : p.war.enemy,
          province:target ? target.name : ''
        }), { hostileReportId:report.id, toast:false });
      }
    }
    if (p.war && FB.applyPlayerWarEnemyStanding) {
      FB.applyPlayerWarEnemyStanding(state, p.war, 'war:declaration');
    }
    if (p.focus !== 'lead_host') { p.focusBack = p.focus; p.focus = 'lead_host'; }
    if (FB.raisePlayerHost) FB.raisePlayerHost(state);
    if (FB.ensurePlayerWarFeedback) FB.ensurePlayerWarFeedback(state);
  };

  /* Operational war events belong to one exact ordinary war. The serial is
     deterministic, saved with the state, and distinguishes a fresh war from
     an old queued council against the same enemy. Legacy queues without a
     serial remain valid only while some ordinary player war is still live. */
  function playerWarEventId(state) {
    const w = state.player && state.player.war;
    if (!w) return null;
    if (w.eventId === undefined) {
      state.warEventSerial = Math.max(0, Number(state.warEventSerial) || 0) + 1;
      w.eventId = state.warEventSerial;
    } else {
      state.warEventSerial = Math.max(Number(state.warEventSerial) || 0,
        Number(w.eventId) || 0);
    }
    return w.eventId;
  }
  FB.warEventContext = function (state, ctx) {
    const out = {}, source = ctx || {};
    for (const key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) out[key] = source[key];
    }
    const w = state.player && state.player.war;
    if (w) {
      out.warEventId = playerWarEventId(state);
      out.warEnemyId = w.enemy;
    } else {
      out.warEventId = null;
      out.warEnemyId = null;
    }
    return out;
  };
  FB.queueWarEvent = function (state, id, ctx, extra) {
    return FB.queueEvent(state, id, FB.warEventContext(state, ctx), extra);
  };
  FB.fns = FB.fns || {};
  FB.fns.war_event_context_valid = function (state, ctx) {
    const w = state.player && state.player.war;
    if (!w) return false;
    ctx = ctx || {};
    if (ctx.warEventId === undefined) { // queue from a legacy save
      return ctx.warEnemyId === undefined || ctx.warEnemyId === w.enemy;
    }
    return ctx.warEventId === playerWarEventId(state) &&
      (ctx.warEnemyId === undefined || ctx.warEnemyId === w.enemy);
  };

  FB.endPlayerWar = function (state, invalid) {
    const p = state.player;
    FB.concludeOrdinaryWar(state, 'player', p.war, invalid);
    if (p.flags && p.flags.in_prison) {
      delete p.flags.in_prison;
      FB.news(state, FB.msg('news.war.prison_released',
        '🕊 The peace opens your cell — you come home thinner, but free.', {}));
    }
    const report = FB.finishPlayerWarHistory
      ? FB.finishPlayerWarHistory(state) : null;
    if (report) {
      const enemy = state.realms[report.enemyId];
      FB.news(state, FB.msg('news.war.record_concluded', {
        forms: {
          select:'value', param:'result', cases: {
            victory:'⚔ The war with {enemy} ends in victory.',
            defeat:'⚔ The war with {enemy} ends in defeat.',
            favorable_peace:'⚔ The war with {enemy} ends on favorable terms.',
            unfavorable_peace:'⚔ The war with {enemy} ends on unfavorable terms.',
            other:'⚔ The war with {enemy} ends in peace.'
          }
        }
      }, {
        result:report.result || 'peace',
        enemy:enemy ? FB.realmNameParam(state, enemy) : report.enemyId
      }), { hostileReportId:report.id, toast:false });
    }
    state.player.war = null;
    FB.validateFocus(state);
    return report;
  };

  /* Each war season asks for orders instead of rolling a hidden battle. Host
     logistics are charged from the shared live-composition calculation at
     the season boundary; this tick advances exhaustion, lets the ENEMY make
     its move, and queues a war-council event. Its options act through the
     FB.fns.war_* handlers below. */
  function caliphateWarEnemyHoldsOffice(state, war) {
    const head = FB.religiousHeadOf(state, FB.religiousHeadWarFaith(state, war));
    return !!(head && FB.topRealm(state, head.id) === war.enemy);
  }

  function caliphateWarClaimantEligible(state) {
    return !!(FB.caliphateWarClaimantEligible &&
      FB.caliphateWarClaimantEligible(state) &&
      FB.faithOfficeId(FB.playerHeadFaith(state), state) ===
        FB.faithOfficeId(FB.religiousHeadWarFaith(state), state));
  }

  function endCaliphateWarForLostClaim(state) {
    FB.news(state, FB.msg('news.war.caliphate_claim_lost',
      '🕊 The succession war ends. Your realm no longer has a lawful claimant to the office of {title}.', {
        title: FB.dataParam('religion', FB.religiousHeadWarFaith(state), 'head.title')
      }));
    FB.endPlayerWar(state, true);
  }

  function endCaliphateWarForLostOffice(state) {
    FB.news(state, FB.msg('news.war.caliphate_lost',
      '🕊 The office of {title} has passed beyond the enemy’s reach — the succession war ends with nothing gained.', {
        title: FB.dataParam('religion', FB.religiousHeadWarFaith(state), 'head.title')
      }));
    FB.endPlayerWar(state, true);
  }

  FB.warCaptivityTick = function (state) {
    const p = state.player, w = p.war;
    if (!w || !p.flags || !p.flags.in_prison ||
        p.flags.intrigue_captive || p.flags.intrigue_legal_custody ||
        (p.captiveWarId && p.captiveWarId !== w.id) || p.captivitySeasonTurn === state.turn) return;
    p.captivitySeasonTurn = state.turn;
    const enemy = state.realms[w.enemy];
    const me = state.chars[p.charId];
    if (me && !me.dead && FB.chance(0.3)) me.health = Math.max(1, me.health - 1);
    if (state.council && state.council.authority !== undefined) {
      state.council.authority = Math.max(0, state.council.authority - 2);
    }
    const relChance = Math.min(0.5,
      (FBDATA.balance.ransomSeasonReleaseChance || 0.2) +
      (me ? FB.skillOf(me, 'int') : 0) / 200);
    if (FB.chance(relChance)) {
      delete p.flags.in_prison;
      FB.news(state, FB.msg('news.war.prison_escaped',
        '⛓ A bribed gaoler, a moonless night, a swift horse — you are free of {enemy}.',
        { enemy: enemy ? FB.realmNameParam(state, enemy) : '' }));
    }
    if (!p.flags.in_prison) delete p.captiveWarId;
  };

  FB.playerWarTick = function (state) {
    const p = state.player;
    const w = p.war;
    if (!w) return;
    const enemy = state.realms[w.enemy];
    if (!enemy || !enemy.alive) {
      FB.news(state, FB.msg('news.war.enemy_gone',
        '🕊 The war ends — our enemy has ceased to exist.', {}));
      FB.endPlayerWar(state, true); return;
    }
    w.seasons++;
    /* A siege pressed every seasonal council does not decay between those
       councils. Once a full additional season passes without work, one step
       is lost per season. */
    if (!w.defending && (w.siege || 0) > 0) {
      if (w.lastSiegeTurn === undefined) w.lastSiegeTurn = state.turn - 90;
      if (state.turn - w.lastSiegeTurn > 90) {
        w.siege = Math.max(0, w.siege - 1);
        w.lastSiegeTurn += 90;
        if (!w.siege) delete w.siegeFortLevel;
      }
    }
    /* a contested office can slip away mid-war (the holder falls to a third
       party and the saved vacancy is claimed elsewhere): the war's object is
       gone — end it quietly rather than dragging to exhaustion */
    if (!w.defending && w.casus && w.casus.type === 'caliphate') {
      if (!caliphateWarClaimantEligible(state)) {
        endCaliphateWarForLostClaim(state); return;
      }
      if (!caliphateWarEnemyHoldsOffice(state, w)) {
        endCaliphateWarForLostOffice(state); return;
      }
    }
    if (!w.defending && w.casus &&
        (w.casus.type === 'restoration' || w.casus.type === 'caliphate') && enemy.capital) {
      w.target = enemy.capital; // the right follows the living seat of the contested crown
      w.casus.target = enemy.capital;
    }
    /* attacking a target that has slipped out of the enemy's hands (revolt
       settled elsewhere, province lost to a third party): the war has no
       object left — end it gracefully rather than dragging to exhaustion */
    if (!w.defending && w.target && state.owner[w.target] !== w.enemy) {
      FB.news(state, FB.msg('news.war.target_lost',
        '🕊 {province} is no longer the enemy’s to lose — the war ends with nothing gained.',
        { province: FB.world.byId[w.target] ? FB.world.byId[w.target].name : '' }));
      FB.endPlayerWar(state, true); return;
    }
    let exhaustionDelay = 0;
    if (!w.defending && w.target && FB.fortSiegeStatus) {
      exhaustionDelay = FB.fortSiegeStatus(state, w.target, {
        fortLevel:w.siegeFortLevel, progress:w.siege || 0
      }, 0).delay;
    } else if (w.defending && w.enemyTarget && FB.fortSiegeStatus) {
      exhaustionDelay = FB.fortSiegeStatus(state, w.enemyTarget, {
        fortLevel:w.enemySiegeFortLevel, progress:w.enemySiege || 0
      }, 0).delay;
    }
    if (w.seasons > 8 + exhaustionDelay) {
      /* A sovereign who never comes to contest a rising has let it stand.
         Exhaustion is a failed rebellion only after the crown pressed it. */
      if (FB.playerRebellionWar(w) && !FB.rebellionContested(w)) {
        w.independenceSecured = 1;
        FB.news(state, FB.msg('news.war.independence_uncontested',
          '👑 {enemy} never came to bring you to heel. Your independence stands.',
          { enemy: FB.realmNameParam(state, enemy) }));
        FB.endPlayerWar(state); return;
      }
      FB.news(state, FB.msg('news.war.exhausted',
        '🕊 Exhaustion ends the war with nothing gained.', {}));
      FB.endPlayerWar(state); return;
    }
    if (w.defending) {
      // the enemy's advance is now literal: their host must stand in your
      // lands to tighten the noose — keep it out and nothing falls
      const invader = FB.enemyHostInPlayerLandsArmy
        ? FB.enemyHostInPlayerLandsArmy(state) : null;
      if (invader) {
        w.sovereignPressed = 1;
        if (w.enemyTarget && w.enemyTarget !== invader.at && (w.enemySiege || 0) > 0) {
          w.enemySiege = Math.max(0, w.enemySiege - 1);
          if (!w.enemySiege) {
            w.enemyTarget = invader.at;
            delete w.enemySiegeFortLevel;
          }
        } else {
          w.enemyTarget = invader.at;
          const siegePreview = FB.enemySiegeStatus(state, invader);
          const status = FB.advanceFortSiegePulse
            ? FB.advanceFortSiegePulse(state, invader.at, w, {
              progressKey:'enemySiege', levelKey:'enemySiegeFortLevel',
              hosts:siegePreview.hosts, contested:siegePreview.contested,
              progressAmount:1 + (FB.techBonus
                ? FB.techBonus(state, 'siege', w.enemy) * 3 : 0)
            })
            : null;
          if (status && status.breached) {
            if (FB.warLoseProvince(state, invader.at, true)) return;
          }
          if (status && status.stalled === 'shortage') {
            FB.news(state, FB.msg('news.war.enemy_siege_stalled',
              '🏰 {enemy} lacks {shortage} men to press the fort at {province}.', {
                enemy:FB.realmNameParam(state, enemy), shortage:status.shortage,
                province:FB.world.byId[invader.at].name
              }));
          }
        }
        if ((w.enemySiege || 0) >= 2) {
          FB.news(state, FB.msg('news.war.enemy_advance',
            '⚠ {enemy} presses the siege in your lands; only a breach can take the county.',
            { enemy: FB.realmNameParam(state, enemy) }));
        }
      } else if ((w.enemySiege || 0) > 0) {
        w.enemySiege = Math.max(0, w.enemySiege - 1);
        if (!w.enemySiege) {
          w.enemyTarget = null;
          delete w.enemySiegeFortLevel;
        }
      }
      FB.maybeOfferSubmission(state);
    } else {
      /* the mirror of the invader's siege above: a host standing on the war
         target presses the works each season on its own — no council order
         needed. A breach captures the prize and may end the war on the spot. */
      FB.fns.war_siege(state);
      if (!state.player.war) return;
    }
    /* a prisoner leads from a cell: no war council while the in_prison flag
       stands — the war drifts without orders while health, authority, and
       fortune decide how long the captivity lasts (docs/designs/descent.md) */
    if (p.flags && p.flags.in_prison) {
      FB.warCaptivityTick(state);
      return;
    }
    FB.queueWarEvent(state, 'war_council', {});
  };

  /* Is a hostile field host standing in the player's own lands? Drives the
     defensive siege clock: an invader kept out of the demesne takes nothing. */
  FB.enemyHostInPlayerLands = function (state) {
    const p = state.player, w = p.war;
    if (!w) return false;
    if (!state.armies) return true; // no field data (old save): the old behavior
    for (const a of state.armies) {
      if (a.realm !== w.enemy) continue;
      if (a.at === p.provinceId || (p.provs && p.provs.indexOf(a.at) >= 0)) return true;
      if (state.holder && state.holder[a.at] === 'player') return true;
    }
    return false;
  };

  FB.enemyHostInPlayerLandsArmy = function (state) {
    const p = state.player, w = p.war;
    if (!w || !state.armies) return null;
    for (const army of state.armies) {
      if (army.realm !== w.enemy) continue;
      if (army.at === p.provinceId ||
          (p.provs && p.provs.indexOf(army.at) >= 0) ||
          (state.holder && state.holder[army.at] === 'player')) return army;
    }
    return null;
  };

  FB.enemySiegeStatus = function (state, invadingHost) {
    const w = state.player.war;
    const invader = invadingHost || FB.enemyHostInPlayerLandsArmy(state);
    if (!w || !w.defending || !invader) return null;
    const here = FB.armiesAt ? FB.armiesAt(state, invader.at) : [invader];
    const besiegers = [], contested = here.some(function (army) {
      if (army === invader || !FB.armiesHostile) return false;
      if (FB.armiesHostile(state, invader, army)) return true;
      if (army.realm === invader.realm ||
          (FB.areAllied && FB.areAllied(state, invader.realm, army.realm))) {
        besiegers.push(army);
      }
      return false;
    });
    besiegers.unshift(invader);
    const status = FB.fortSiegeStatus(state, invader.at, {
      fortLevel:w.enemySiegeFortLevel, progress:w.enemySiege || 0
    }, besiegers);
    status.host = invader;
    status.hosts = besiegers;
    status.contested = contested;
    status.canProgress = status.canProgress && !contested;
    return status;
  };

  /* ---- devastation & the protection bargain (docs/designs/descent.md) ----
     A hostile host standing in a commoner's HOME province burns the season's
     peace; after two burnings the local lord offers the old bargain — his
     wall and his men for the family's freedom. */
  FB.hostileHostAtHome = function (state) {
    const p = state.player;
    if (!state.armies || !p.provinceId) return false;
    const homeSovereign = state.owner[p.provinceId];
    if (!homeSovereign || homeSovereign === 'player') return false;
    const homeArmy = { realm: homeSovereign };
    for (const a of state.armies) {
      if (a.at !== p.provinceId) continue;
      if (a.realm === homeSovereign || a.realm === 'player') continue;
      if ((a.men || 0) < (FBDATA.balance.armyMinMen || 40)) continue;
      if (FB.armiesHostile(state, a, homeArmy)) return true;
    }
    return false;
  };
  FB.devastationSeason = function (state) {
    const p = state.player;
    if (FB.station.isLanded(p, state) || p.travel || !p.flags) return;
    if (p.flags.lord_protection) return;
    if (!FB.hostileHostAtHome(state)) {
      // the danger passes: the memory of burning fades one step at a time
      if (p.flags.home_burned2) delete p.flags.home_burned2;
      else if (p.flags.home_burned) delete p.flags.home_burned;
      return;
    }
    if (!FB.chance(FBDATA.balance.devastationChance || 0.4)) return;
    const firstSerfBurn = FB.station.isSerf(p, state) && !p.flags.home_burned &&
      !p.flags.home_burned2;
    if (p.flags.home_burned) { delete p.flags.home_burned; p.flags.home_burned2 = 1; }
    else p.flags.home_burned = 1;
    FB.queueLifecycleEvents(state, 'home_raid', {});
    if (firstSerfBurn && p.tenureTransition &&
        FB.noteSerfHomeTransition) {
      FB.noteSerfHomeTransition(state, 'war_pressure', null, null, {
        tenureFormedTurn:p.tenure && p.tenure.formedTurn,
        provinceId:p.provinceId || p.home
      });
    }
    if (FB.ui && FB.ui.maybeTip) {
      FB.ui.maybeTip('home-burned',
        '💡 Raiders burn the land: devastation steals yields and holdings; a lord’s peace or a strong realm keeps them away.',
        '#sidetabs .tab[data-tab="prov"]');
    }
    /* after the second burning the lord's steward makes his offer — but only
       a freeholder has a freedom left to sell */
    if (p.flags.home_burned2 && FB.station.isFreeholder(p, state)) {
      FB.queueLifecycleEvents(state, 'protection_offer', {});
    }
  };
  FB.fns = FB.fns || {};
  FB.fns.devastation_lose_holding = function (state) {
    const p = state.player;
    const holdings = FB.holdingList ? FB.holdingList(state) : [];
    if (!holdings.length) {
      p.gold -= 5; // nothing to burn but the crop and the door
      return;
    }
    const id = FB.pick(holdings);
    holdings.splice(holdings.indexOf(id), 1);
    FB.news(state, FB.msg('news.world.devastation_holding',
      '🔥 The raiders take {asset} and burn what they cannot carry.',
      { asset: FB.dataParam('holding', id) }));
  };
  FB.fns.devastation_commend = function (state) {
    const p = state.player;
    delete p.flags.home_burned;
    delete p.flags.home_burned2;
    p.flags.lord_protection = 1;
    if (FB.station.isFreeholder(p, state)) {
      FB.setPlayerTier(state, 0, { tenureFormationReason: 'commendation' });
      FB.news(state, FB.msg('news.world.commended',
        '🛡 The household goes inside the lord’s wall — his people now, protected and bound.', {}));
    }
  };

  /* Attacking victory: the besieged target falls to you. */
  FB.warCapture = function (state) {
    const p = state.player;
    const w = p.war;
    const pid = w && w.target;
    const targetFort = pid && FB.fortAt ? FB.fortAt(state, pid) : null;
    if (targetFort && (Number(targetFort.level) || 0) > 0) {
      const breach = FB.fortSiegeStatus(state, pid, {
        fortLevel:w.siegeFortLevel, progress:w.siege || 0
      }, 0);
      if (!breach.breached) return false;
    }
    if (w && w.casus && w.casus.type === 'caliphate') {
      const enemy = state.realms[w.enemy];
      if (!caliphateWarClaimantEligible(state)) {
        endCaliphateWarForLostClaim(state); return;
      }
      if (!enemy || !enemy.alive || !caliphateWarEnemyHoldsOffice(state, w)) {
        endCaliphateWarForLostOffice(state); return;
      }
      const claimantRealm = FB.playerRealmId(state);
      if (claimantRealm &&
          FB.assignReligiousHead(state, FB.religiousHeadWarFaith(state, w), claimantRealm)) {
        FB.damageCountyDevelopment(state, pid);
        if (FB.damageCountyPopulation) FB.damageCountyPopulation(state, pid, 'conquest');
        p.prestige += FB.religiousHeadRuleBalance(state, FB.religiousHeadWarFaith(state, w),
          'head.claim.warPrestige', 'religiousHeadClaimWarPrestige', 100);
        FB.news(state, FB.msg('news.religion.head_seized',
          '☪ The office of {title} passes to your realm by right of conquest. {realm} keeps its lands, but loses the office.', {
            title: FB.dataParam('religion', FB.religiousHeadWarFaith(state), 'head.title'),
            realm: FB.realmNameParam(state, enemy)
          }));
        FB.endPlayerWar(state);
        return true;
      }
      FB.news(state, FB.msg('news.war.caliphate_unresolved',
        '🕊 The succession war ends without the office of {title} changing hands.', {
          title: FB.dataParam('religion', FB.religiousHeadWarFaith(state), 'head.title')
        }));
      FB.endPlayerWar(state);
      return;
    }
    if (w && w.casus && w.casus.type === 'restoration') {
      const enemy = state.realms[w.enemy];
      const me = state.chars[p.charId];
      if (enemy && enemy.alive && FB.absorbRealm(state, w.enemy, me)) {
        FB.damageCountyDevelopment(state, pid);
        if (FB.damageCountyPopulation) FB.damageCountyPopulation(state, pid, 'conquest');
        if (me && me.restorationRight && me.restorationRight.realmId === w.enemy) {
          delete me.restorationRight;
        }
        p.prestige += 100;
        FB.news(state, FB.msg('news.war.crown_restored',
          '👑 The usurper’s crown and {term:vassal.other} return intact to your rightful rule.', {}));
        FB.endPlayerWar(state);
        return true;
      }
    }
    if (pid && state.owner[pid] === w.enemy) {
      if (!(state.realms.player && state.realms.player.alive)) FB.foundPlayerRealm(state);
      // a community or city stays holder; only control of its county is won
      const kept = !!FB.governments.support && FB.governments.support.keepsCounty(state, pid);
      FB.transferProvince(state, pid, FB.playerRealmId(state) || 'player');
      if (FB.noteLifeConquest) FB.noteLifeConquest(state, 'player', pid);
      if (state.holder && !kept) state.holder[pid] = 'player'; // the player's own demesne
      FB.invalidateRealmCache(); // transferProvince rebuilt before the holder rewrite
      p.provs = p.provs || [];
      if (!kept && p.provs.indexOf(pid) < 0) p.provs.push(pid);
      if (w.casus && w.casus.type === 'fabricated') {
        const claim = p.fabricatedClaim;
        if (claim && (claim.pid || claim) === pid) p.fabricatedClaim = null;
      }
      if (w.casus && w.casus.type === 'aggression' && FB.addModifier) {
        if (FB.applyAggressionConquest) FB.applyAggressionConquest(state, w, pid);
        else FB.addModifier(state, 'conquered_without_right', pid);
      }
      FB.damageCountyDevelopment(state, pid);
      if (FB.damageCountyPopulation) FB.damageCountyPopulation(state, pid, 'conquest');
      if (kept) FB.news(state, FB.msg('news.war.conquest_controlled',
        '🏰 You win control of {province}. Its local government stays in place.', { province: FB.world.byId[pid].name }));
      else FB.news(state, FB.msg('news.war.conquest',
        '🏰 {province} is yours by conquest!', { province: FB.world.byId[pid].name }), {
          outcomeImpacts:[{ type:'land', action:'gain', pid:pid }]
        });
      p.prestige += FB.warPrestigeReward(w, 'conquest');
      FB.endPlayerWar(state);
      FB.checkTierPromotions(state);
      return true;
    } else {
      p.prestige += FB.warPrestigeReward(w, 'slipped');
      FB.treasuryTransfer(state, FB.treasuryCounterparty(state, w.enemy), 'player', 25, true);
      FB.news(state, FB.msg('news.war.tribute_without_prize',
        '🕊 The prize has slipped away, but tribute is paid. The war ends in your favor.', {}));
      FB.endPlayerWar(state);
      return true;
    }
  };

  /* Defensive defeat: the enemy advance takes a border province — one of the
     player's OWN counties bordering the invader, as the siege warning
     promises. (Picking across the whole sovereign bloc made the loss land on
     a vassal's county and quietly degrade to the reparations branch.) */
  FB.warLoseProvince = function (state, forcedPid, breached) {
    const p = state.player;
    const w = p.war;
    let lost = null;
    if (forcedPid && p.provs && p.provs.indexOf(forcedPid) >= 0) {
      lost = forcedPid;
    } else if (p.provs && p.provs.length) {
      if (w.target && p.provs.indexOf(w.target) >= 0) {
        const adj = FB.world.adj[w.target] || {};
        for (const nb in adj) if (state.owner[nb] === w.enemy) {
          lost = w.target;
          break;
        }
      }
      if (!lost) {
        lost = FB.aiExpansionProvince(
          state, w.enemy, FB.playerRealmId(state), function (pid) {
            return p.provs.indexOf(pid) >= 0;
          });
      }
    }
    if (!lost && !forcedPid) {
      lost = FB.borderProvince(state, FB.playerRealmId(state), w.enemy,
        function (pid) {
          const fort = FB.fortAt ? FB.fortAt(state, pid) : null;
          return !(fort && (Number(fort.level) || 0) > 0);
        });
    }
    const lostFort = lost && FB.fortAt ? FB.fortAt(state, lost) : null;
    if (lostFort && (Number(lostFort.level) || 0) > 0) {
      const status = FB.fortSiegeStatus(state, lost, {
        fortLevel:w.enemySiegeFortLevel, progress:w.enemySiege || 0
      }, 0);
      if (!breached || !status.breached || w.enemyTarget !== lost) lost = null;
    }
    if (lost && p.provs && p.provs.indexOf(lost) >= 0) {
      FB.damageCountyDevelopment(state, lost);
      if (FB.damageCountyPopulation) FB.damageCountyPopulation(state, lost, 'war_loss');
      FB.transferProvince(state, lost, w.enemy);
      if (FB.noteLifeConquest) FB.noteLifeConquest(state, w.enemy, lost);
      FB.news(state, FB.msg('news.war.province_lost',
        '🏚 {province} is torn from your grasp.', { province: FB.world.byId[lost].name }), {
          outcomeImpacts:[{ type:'land', action:'lose', pid:lost }]
        });
      if (!p.provs.length) {
        FB.setPlayerTier(state, 2);
        FB.changePlayerLiege(state, null, 'war:landless');
        if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
        if (state.realms.player) FB.markRealmDead(state, 'player');
        FB.news(state, FB.msg('news.war.landless',
          '⬇ Landless once more. The banners are folded away.', {}));
      }
      p.prestige = Math.max(0, p.prestige - 20);
      FB.endPlayerWar(state);
      return true;
    } else {
      if (FB.fortGarrisonBurden && FB.fortGarrisonBurden(state, 'player') > 0) {
        FB.news(state, FB.msg('news.war.fort_holds',
          '🏰 Field defeat cannot surrender an unbreached fortified county; the invasion continues.', {}));
        return false;
      }
      FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, w.enemy), 30, true);
      FB.news(state, FB.msg('news.war.reparations',
        '🕊 A humiliating peace. Reparations drain your coffers.', {}), {
          outcomeImpacts:[{ type:'gold', amount:-30 }]
        });
      p.prestige = Math.max(0, p.prestige - 20);
      FB.endPlayerWar(state);
      return true;
    }
  };

  /* The house falls: every acre lost, the family back to landless gentry.
     A sovereign's realm passes whole to a generated usurper (the realm
     stands — the house falls; its vassals kneel to the new master); a
     vassal's fiefs escheat to his liege; a baron simply loses his place.
     Reached only at the end of the downfall event chains (df_* in
     data/events_noble.js), each several unlucky or neglected stages deep. */
  FB.loseAllLand = function (state, opts) {
    opts = opts || {};
    const p = state.player;
    if (FB.realmWars) FB.realmWars(state, 'player').forEach(function (w) { FB.endPlayerWar(state, true, w.id); });
    // the slide is over, one way or another — none of it follows the heir
    for (const df of ['df_unrest', 'df_league', 'df_claim', 'df_claim2', 'df_marked', 'df_doom']) delete p.flags[df];
    if (p.provs && p.provs.length) {
      if (FB.isPlayerSovereign(state) || !p.liege) {
        const old = FB.isPlayerSovereign(state) ? state.realms.player : null;
        const cap = (old && old.capital) || p.provs[0];
        const pr = FB.world.byId[cap];
        const identity = pr && FB.countyDominantCommunity
          ? FB.countyDominantCommunity(state, cap) : null;
        const uid = 'usurper_' + state.turn;
        const u = FB.makeVassalRealm(state, {
          id: uid, name: old && !old.nameStyle ? old.name : undefined,
          nameStyle:old ? old.nameStyle : { kind:'realm', place:pr ? pr.name : uid },
          claimKind:old && old.titleKind, claimId:old && old.titleId,
          capital: cap, rank: old ? old.rank : Math.max(1, FB.station.realmRank(p, state)), liege: null,
          culture:identity && identity.culture ||
            (pr ? pr.culture : FB.eraDefaultCulture(state)),
          religion:identity && identity.religion ||
            (pr ? pr.religion : null)
        });
        u.color = old ? old.color : '#f0c840'; // the map barely ripples
        if (old) {
          if (FB.mergeRealmTech) FB.mergeRealmTech(state, uid, 'player');
          FB.markRealmDead(state, 'player');
          FB.breakAlliance(state, 'player');
          if (FB.realmRank.isRoyal(old, state) && !opts.papalTransition) {
            const rightful = state.chars[p.charId];
            rightful.restorationRight = {
              realmId: uid,
              titleName: old.name,
              rank: old.rank,
              createdTurn: state.turn
            };
          }
        }
        for (const pid of p.provs) { state.owner[pid] = uid; state.holder[pid] = uid; }
        for (const vid in state.realms) {
          if (state.realms[vid].liege === 'player') state.realms[vid].liege = uid;
        }
        if (!opts.papalTransition) {
          FB.news(state, FB.msg('news.world.usurped',
            '🏴 {ruler} seizes the seat — the realm endures; your house does not.',
            { ruler: u.ruler.name }));
        }
      } else {
        // a vassal's fiefs escheat to his liege
        if (FB.mergeRealmTech) {
          FB.mergeRealmTech(state, FB.topRealm(state, p.liege), 'player');
        }
        for (const pid of p.provs) {
          state.owner[pid] = FB.topRealm(state, p.liege);
          state.holder[pid] = p.liege;
        }
        if (!opts.papalTransition) {
          FB.news(state, FB.msg('news.world.player_fiefs_escheat', {
            forms: {
              select: 'value', param: 'holder', cases: {
                realm: '📜 Your {term:fief.other} escheat to {liege}.',
                other: '📜 Your {term:fief.other} escheat to your {term:liege}.'
              }
            }
          }, {
            holder: state.realms[p.liege] ? 'realm' : 'other',
            liege: state.realms[p.liege] ? FB.realmNameParam(state, state.realms[p.liege]) : ''
          }));
        }
      }
      p.provs = [];
    }
    if (state.realms.player && state.realms.player.alive) {
      FB.markRealmDead(state, 'player');
      for (const vid in state.realms) {
        if (state.realms[vid].liege === 'player') state.realms[vid].liege = p.liege || null;
      }
    }
    FB.setPlayerTier(state, 2);
    FB.changePlayerLiege(state, null, 'realm:cast_down');
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    if (!opts.papalTransition) {
      // Loss of rank does not erase county support.
      p.prestige = Math.round(p.prestige * (opts.flee ? 0.6 : 0.4));
    }
    FB.invalidateRealmCache();
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    if (opts.flee) FB.movePlayerRandom(state);
    if (!opts.papalTransition) {
      FB.news(state, FB.msg('news.world.cast_down',
        '⬇ Cast down. The family keeps its coffers and its name — but not an acre.', {}));
    }
  };

  /* ---- the loser's homage (docs/designs/descent.md) ----------------------
     A defender outmatched by a greater lord may be offered submission once
     per war: kneel and keep every acre under a new banner, buy the peace at
     a conqueror's price, or fight on and lose the land province by province. */
  function playerWarStrength(state) {
    const p = state.player;
    if (state.realms.player && state.realms.player.alive) {
      return FB.realmStrength(state, 'player');
    }
    let s = 0;
    for (const pid of (p.provs || [])) s += state.dev[pid] || 1;
    return s;
  }
  FB.submissionOfferEligible = function (state, playerInitiated) {
    const p = state.player, w = p.war;
    // The queued offer comes once per war; the player may still ask to kneel.
    if (!w || !w.defending || (w.submissionOffered && !playerInitiated)) return false;
    if (!FB.station.rulesRealm(p, state) || (p.flags && p.flags.in_prison)) return false;
    const enemy = state.realms[w.enemy];
    if (!enemy || !enemy.alive) return false;
    /* Submission changes political control of every directly held county.
       It therefore cannot bypass even one standing, untransferred fort. A
       successfully breached county is transferred immediately by the siege
       path, so no active fortified holding can remain when terms are valid. */
    if (FB.fortGarrisonBurden &&
        FB.fortGarrisonBurden(state, 'player') > 0) return false;
    if (!FB.realmRank.above(enemy, Math.max(1, FB.station.realmRank(p, state)), state)) return false; // only a greater lord
    return FB.realmStrength(state, w.enemy) >=
      playerWarStrength(state) * (FBDATA.balance.submissionStrengthRatio || 1.5);
  };
  FB.maybeOfferSubmission = function (state) {
    const w = state.player.war;
    if (!FB.submissionOfferEligible(state)) return;
    const need = FBDATA.balance.warWinsToTakeProvince;
    if ((w.enemySiege || 0) < 2 && (w.losses || 0) < need - 1) return;
    w.submissionOffered = 1;
    FB.queueWarEvent(state, 'war_submission_offer', {});
  };

  /* ---- capture & ransom (docs/designs/descent.md) ------------------------
     A beaten tier-3+ leader may be taken in the rout: martial cuts a way
     out, intrigue slips the noose. The captor's price arrives by event; the
     war's end (or a dark night) opens the cell. */
  FB.maybeCapturePlayer = function (state, encircled) {
    const p = state.player, w = p.war;
    if (!w || !FB.station.isLanded(p, state) || !p.flags || p.flags.in_prison) return;
    const me = state.chars[p.charId];
    /* a host shattered while cut off surrenders its leader far more often —
       there is no rout to slip away in */
    const base = encircled
      ? (FBDATA.balance.captureChanceEncircled === undefined
        ? 0.6 : FBDATA.balance.captureChanceEncircled)
      : (FBDATA.balance.captureChanceBase === undefined ? 0.35 : FBDATA.balance.captureChanceBase);
    const escape = Math.min(0.3,
      ((me ? FB.skillOf(me, 'mar') : 0) + (me ? FB.skillOf(me, 'int') : 0)) / 200);
    if (!FB.chance(Math.max(0.05, base - escape))) return;
    p.flags.in_prison = 1;
    FB.news(state, FB.msg('news.war.captured',
      '⛓ Taken in the rout! You are a prisoner of {enemy}.',
      { enemy: state.realms[w.enemy] ? FB.realmNameParam(state, state.realms[w.enemy]) : '' }));
    if (FB.noteLifeEvent) FB.noteLifeEvent(state, p.charId, 'captivity', {});
    FB.queueWarEvent(state, 'prison_ransom', {});
  };
  function prisonRansom(state) {
    const table = FBDATA.balance.ransomByTier || [];
    return table[state.player.tier] || 30;
  }
  FB.fns.prison_still = function (state, ctx) {
    const p = state.player;
    return FB.fns.war_event_context_valid(state, ctx) &&
      !!(p.flags && p.flags.in_prison && !p.flags.intrigue_captive &&
      !p.flags.intrigue_legal_custody && p.war &&
      state.realms[p.war.enemy] && state.realms[p.war.enemy].alive);
  };
  FB.fns.prison_can_pay = function (state) {
    return FB.fns.prison_still(state) && state.player.gold >= prisonRansom(state);
  };
  FB.fns.prison_pay = function (state) {
    const p = state.player;
    const ransom = prisonRansom(state);
    if (!FB.fns.prison_still(state) || p.gold < ransom) return false;
    if (!FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, p.war.enemy), ransom)) return false;
    delete p.flags.in_prison;
    FB.news(state, FB.msg('news.war.prison_ransomed',
      '⛓ The ransom is counted out — you ride home poorer, and free.', {}), {
        outcomeImpacts:[{ type:'gold', amount:-ransom }]
      });
  };
  FB.fns.prison_can_cede = function (state) {
    const p = state.player;
    if (!FB.fns.prison_still(state)) return false;
    return (p.provs || []).some(function (pid) {
      const fort = FB.fortAt ? FB.fortAt(state, pid) : null;
      return !(fort && (Number(fort.level) || 0) > 0);
    });
  };
  FB.fns.prison_cede_land = function (state) {
    const p = state.player, w = p.war;
    if (!FB.fns.prison_still(state)) return;
    /* a border county signs the ransom roll — the captor takes what his
       host can already touch; an enclaved prisoner loses his first county */
    let ceded = null;
    const opts = [];
    for (const pid of (p.provs || [])) {
      const fort = FB.fortAt ? FB.fortAt(state, pid) : null;
      if (fort && (Number(fort.level) || 0) > 0) continue;
      const adj = FB.world.adj[pid] || {};
      for (const nb in adj) {
        if (state.owner[nb] === w.enemy) { opts.push(pid); break; }
      }
    }
    if (opts.length) ceded = FB.pick(opts);
    else if (p.provs && p.provs.length) {
      ceded = p.provs.find(function (pid) {
        const fort = FB.fortAt ? FB.fortAt(state, pid) : null;
        return !(fort && (Number(fort.level) || 0) > 0);
      });
    }
    if (!ceded) return;
    const cname = FB.world.byId[ceded] ? FB.world.byId[ceded].name : '';
    FB.transferProvince(state, ceded, w.enemy);
    delete p.flags.in_prison;
    FB.news(state, FB.msg('news.war.prison_ceded',
      '⛓ {province} signs the ransom roll — you ride home a county poorer, and free.',
      { province: cname }));
    if (!p.provs.length) {
      FB.setPlayerTier(state, 2);
      FB.changePlayerLiege(state, null, 'war:landless');
      if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
      if (state.realms.player) FB.markRealmDead(state, 'player');
      FB.news(state, FB.msg('news.war.landless',
        '⬇ Landless once more. The banners are folded away.', {}));
    }
  };

  /* Check whether accumulated victories or defeats settle the war.
     Attackers take the target only by SIEGE (war_siege below); enough field
     wins make the enemy sue for peace — the war_tribute_offer event then lets
     the player choose tribute now or pressing on for the prize. Enough
     defeats break the campaign. */
  FB.warOutcome = function (state) {
    const p = state.player;
    const w = p.war;
    if (!w) return;
    const enemy = state.realms[w.enemy];
    const NEED = FBDATA.balance.warWinsToTakeProvince;
    // defeats first: once the tribute offer can be declined, wins and losses
    // can BOTH pass the threshold — a broken campaign ends even so
    if (w.losses >= NEED) {
      if (w.defending) {
        if (FB.warLoseProvince(state)) {
          if (FB.papacyDecisiveWarLost) {
            FB.papacyDecisiveWarLost(state, 'player');
          }
        } else {
          /* Field defeat cannot teleport an enemy through an unbreached
             fortified border. Keep the war live just below the shortcut. */
          w.losses = Math.max(0, NEED - 1);
        }
      } else {
        if (FB.papacyDecisiveWarLost) {
          FB.papacyDecisiveWarLost(state, 'player');
        }
        p.prestige = Math.max(0, p.prestige - 15);
        FB.news(state, FB.msg('news.war.campaign_failed',
          '🕊 The campaign has failed. The host limps home.', {}));
        FB.endPlayerWar(state);
      }
    } else if (w.wins >= NEED) {
      if (w.defending) {
        // a rebel who wins the field keeps the crown they declared
        w.independenceSecured = 1;
        FB.news(state, FB.msg('news.war.defensive_victory', {
          forms: {
            select: 'value', param: 'named', cases: {
              yes: '🕊 {enemy} sues for peace. Your lands are safe.',
              other: '🕊 The enemy sues for peace. Your lands are safe.'
            }
          }
        }, { named: enemy ? 'yes' : 'other', enemy: enemy ? FB.realmNameParam(state, enemy) : '' }));
        p.prestige += 25;
        FB.endPlayerWar(state);
      } else {
        // the beaten defender sues for peace — but the choice is the
        // player's: tribute now, or press on for the prize. One offer waits
        // at a time; a stale one is dropped when the queue is drawn
        // (pickDailyEvents). Once declined (war_press_on), the envoys do
        // not return for the rest of this war.
        let queued = false;
        for (const q of state.eventQueue) {
          if (q.id === 'war_tribute_offer') { queued = true; break; }
        }
        if (!queued && !w.tributeDeclined) {
          FB.queueWarEvent(state, 'war_tribute_offer', {});
        }
      }
    }
    FB.maybeOfferSubmission(state);
  };

  /* ---- war-council handlers (called by event effects {custom:'war_*'}) and
     the season-tick siege pulse. Battle preparations (led days, rest) and the
     abstract campaign condition (war.strength) multiply the host's real
     field-battle power (battlePower, js/armies.js) and are spent by
     afterBattle when a battle is fought. */
  FB.fns = FB.fns || {};
  function afterBattle(w) { w.led = 0; w.harried = 0; w.rested = 0; }
  function warEffectSource(ev, fallback) {
    return ev && ev.id ? ev.id : fallback;
  }
  function abstractBattleRecord(state, outcome) {
    const host = FB.warPlayerHost(state);
    return {
      turn:state.turn, outcome:outcome, mode:'abstract', pid:host && host.at,
      playerBefore:host ? host.men : 0, playerAfter:host ? host.men : 0,
      enemyBefore:0, enemyAfter:0
    };
  }
  FB.fns.war_win = function (state, ctx, ev) {
    const w = state.player.war; if (!w) return;
    w.wins = (w.wins || 0) + 1; afterBattle(w);
    const battle = ctx && ctx.battleRecord || abstractBattleRecord(state, 'win');
    const savedBattle = FB.recordPlayerBattle
      ? FB.recordPlayerBattle(state, battle) : null;
    if (FB.adjustWarStrength) {
      FB.adjustWarStrength(state, 0.05, {
        source:warEffectSource(ev, battle.mode === 'field' ? 'field_battle' : 'war_council'),
        condition:'battle', troopLosses:battle.playerLosses
      });
    } else {
      w.strength = Math.min(1.1, (w.strength || 1) + 0.05);
    }
    if (w.defending && w.enemySiege) w.enemySiege = Math.max(0, w.enemySiege - 1);
    FB.news(state, FB.msg('news.war.field_victory',
      '⚔ Victory in the field! ({wins}/{needed})',
      { wins: w.wins, needed: FBDATA.balance.warWinsToTakeProvince }), {
        hostileReportId:savedBattle && savedBattle.hostileReportId || ''
      });
    if (battle.primaryHostInvolved !== false && FB.chance(0.3)) {
      FB.lootItem(state, null, 'spoils');
    }
    FB.warOutcome(state);
  };
  FB.fns.war_loss = function (state, ctx, ev) {
    const w = state.player.war; if (!w) return;
    w.losses = (w.losses || 0) + 1; afterBattle(w);
    const battle = ctx && ctx.battleRecord || abstractBattleRecord(state, 'loss');
    const savedBattle = FB.recordPlayerBattle
      ? FB.recordPlayerBattle(state, battle) : null;
    w.lastDefeatTurn = state.turn;
    if (FB.adjustWarStrength) {
      FB.adjustWarStrength(state, -0.2, {
        source:warEffectSource(ev, battle.mode === 'field' ? 'field_battle' : 'war_council'),
        condition:'battle', troopLosses:battle.playerLosses
      });
    } else {
      w.strength = Math.max(0.5, (w.strength || 1) - 0.2);
    }
    FB.news(state, FB.msg('news.war.field_defeat', {
      forms: {
        select: 'plural', param: 'losses', cases: {
          one: '⚔ The host is bested… ({losses} defeat)',
          other: '⚔ The host is bested… ({losses} defeats)'
        }
      }
    }, { losses: w.losses }), {
      hostileReportId:savedBattle && savedBattle.hostileReportId || ''
    });
    FB.warOutcome(state);
    /* A detached banner can lose war score, men, and position without
       teleporting the protagonist into its rout. Abstract council battles
       and legacy records omit the flag and remain personal. */
    if (!battle || battle.primaryHostInvolved !== false) {
      FB.maybeCapturePlayer(state, !!(battle && battle.encircled));
    }
  };
  FB.fns.war_hold = function (state, ctx, ev) {
    const w = state.player.war; if (!w) return;
    w.rested = 1;
    if (FB.adjustWarStrength) {
      FB.adjustWarStrength(state, 0.15, {
        source:warEffectSource(ev, 'war_hold'), condition:'supply'
      });
    } else {
      w.strength = Math.min(1.1, (w.strength || 1) + 0.15);
    }
    if (w.enemySiege) {
      w.enemySiege = Math.max(0, w.enemySiege - 1); // borders relieved
      if (!w.enemySiege) {
        w.enemyTarget = null;
        delete w.enemySiegeFortLevel;
      }
    }
  };
  /* the siege of the war's target (attacking wars only): a host standing in
     the target province presses the works, pulsed once per season by the war
     tick (playerWarTick) — no council order needed */
  FB.fns.war_can_siege = function (state) {
    const w = state.player.war;
    if (!(w && !w.defending && w.target && state.owner[w.target] === w.enemy)) return false;
    const status = FB.playerSiegeStatus ? FB.playerSiegeStatus(state) : null;
    return !!status && status.canProgress && !status.contested;
  };
  FB.warSiegeProjection = function (state, county) {
    const w = state.player.war;
    if (!w) return null;
    const defending = !!w.defending;
    const invader = defending && (state.armies || []).find(function (host) {
      return host.realm === w.enemy && host.men > 0 &&
        ((state.player.provs || []).indexOf(host.at) >= 0 ||
          (state.holder || {})[host.at] === 'player' || host.at === state.player.provinceId);
    });
    const pid = defending ? (w.enemyTarget || (invader && invader.at) || w.target) : w.target;
    if (!pid || (county && county !== pid)) return null;
    const realm = defending ? w.enemy : 'player';
    const hosts = (state.armies || []).filter(function (host) {
      return host.realm === realm && host.at === pid && host.men > 0 &&
        !(host.moveLeft > 0) && !(host.path && host.path.length);
    });
    const contested = (state.armies || []).some(function (host) {
      return host.at === pid && host.men > 0 &&
        FB.armiesHostile(state, { realm:realm }, host);
    });
    const status = FB.fortSiegeStatus(state, pid, {
      progress:defending ? w.enemySiege : w.siege,
      fortLevel:defending ? w.enemySiegeFortLevel : w.siegeFortLevel
    }, hosts);
    status.defending = defending;
    status.blocker = !hosts.length ? 'absent' : contested ? 'contested' :
      !status.canProgress ? 'shortage' : null;
    status.percent = Math.min(status.breached ? 100 : 99,
      Math.floor(100 * status.progress / status.required));
    status.days = 91 - (state.date && state.date.day || 1);
    return status;
  };

  FB.playerSiegeStatus = function (state) {
    const w = state.player.war;
    if (!w || w.defending || !w.target) return null;
    /* any of the player's hosts standing on the target presses the siege —
       the largest of them leads the works */
    const hosts = FB.hostsOf ? FB.hostsOf(state, 'player') : [];
    let host = null;
    for (const candidate of hosts) {
      if (candidate.at !== w.target) continue;
      if (!host || candidate.men > host.men) host = candidate;
    }
    if (!host) return null;
    const here = FB.armiesAt ? FB.armiesAt(state, w.target) : [host];
    const besiegers = [], contested = here.some(function (army) {
      if (army === host || !FB.armiesHostile) return false;
      if (FB.armiesHostile(state, host, army)) return true;
      if (army.realm === host.realm ||
          (FB.areAllied && FB.areAllied(state, host.realm, army.realm))) {
        besiegers.push(army);
      }
      return false;
    });
    besiegers.unshift(host);
    const status = FB.fortSiegeStatus(state, w.target, {
      fortLevel:w.siegeFortLevel, progress:w.siege || 0
    }, besiegers);
    status.hosts = besiegers;
    status.contested = contested;
    status.canProgress = status.canProgress && !contested;
    return status;
  };
  /* The first real siege position in an ordinary war gets one immediate
     player-facing story. Army movement calls this after battles, so merely
     carrying old progress, standing contested, or lacking a fort's minimum
     force cannot manufacture the event. The saved bit makes it once per war
     even after the queued story has been resolved. */
  FB.maybeQueuePlayerSiegeEvent = function (state) {
    const p = state.player;
    const w = p && p.war;
    if (!(w && !w.defending && FB.station.isLanded(p, state) && w.target &&
        state.owner[w.target] === w.enemy) || w.occupationEventQueued) {
      return false;
    }
    const status = FB.playerSiegeStatus(state);
    if (!status || !status.canProgress) return false;
    w.occupationEventQueued = 1;
    FB.queueWarEvent(state, 'war_occupation_policy', {
      locationId:w.target
    });
    return true;
  };
  FB.fns.war_siege = function (state) {
    const w = state.player.war;
    const preview = w && FB.playerSiegeStatus(state);
    if (!w || !preview || !preview.canProgress) return;
    const tname = FB.world.byId[w.target].name;
    let status = FB.advanceFortSiegePulse(state, w.target, w, {
      progressKey:'siege', levelKey:'siegeFortLevel', hosts:preview.hosts,
      contested:preview.contested, playerCampaign:true,
      progressAmount:1 + FB.techBonus(state, 'siege') * 3
    });
    /* Unfortified places retain the old uncertain sortie. Fortified pulses
       already pay their exact garrison attrition instead. */
    if (!status.level && FB.chance(0.4)) {
      if (FB.chance(FB.namedChance(state, 'war_battle'))) {
        FB.news(state, FB.msg('news.war.sortie_repelled',
          '⚔ A sortie from {target} is thrown back. The siege holds.', { target: tname }));
      } else {
        w.siege = Math.max(0, w.siege - 1);
        if (FB.adjustWarStrength) {
          FB.adjustWarStrength(state, -0.1, {
            source:'war_siege_sortie', condition:'thin_ranks'
          });
        } else {
          w.strength = Math.max(0.5, (w.strength || 1) - 0.1);
        }
        state.player.gold -= 2;
        FB.news(state, FB.msg('news.war.sortie_succeeds',
          '⚔ A night sortie burns your siege-works — the ring is set back.', {}));
        return;
      }
    }
    status = FB.fortSiegeStatus(state, w.target, {
      fortLevel:w.siegeFortLevel, progress:w.siege || 0
    }, preview.hosts);
    if (status.breached) {
      FB.news(state, FB.msg('news.war.walls_breached',
        '🏰 The walls of {target} are breached!', { target: tname }));
      FB.warCapture(state);
    } else {
      const requiredDisplay = Math.max(1, Math.round(Number(status.required) || 0));
      const progressDisplay = Math.min(requiredDisplay - 1,
        Math.max(0, Math.round(Number(w.siege) || 0)));
      FB.news(state, FB.msg('news.war.siege_tightens',
        '⚔ The siege of {target} tightens. ({progress}/{required})',
        { target: tname, progress:progressDisplay, required:requiredDisplay }));
    }
  };
  FB.fns.war_mercs = function (state) {
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    const w = state.player.war; if (!w) return;
    const cs = FBDATA.balance.mercCompanySize || 150;
    w.mercCos = (w.mercCos || 0) + 1;
    const host = FB.warPlayerHost(state);
    if (host) {
      FB.hostUnits(host); // migrates hosts from before composition
      host.units.mercs += cs;
      host.men += cs;
      host.size = (host.size === undefined ? host.men : host.size + cs); // the company swells the muster
      if (FB.map) FB.map.request();
    }
    FB.news(state, FB.msg('news.war.mercenaries_join',
      '⚔ A mercenary company takes your coin — ~{men} spears join the host.', { men: cs }));
  };
  /* mustering: the host takes the field at your seat (js/armies.js) */
  FB.fns.war_raise = function (state) {
    if (FB.raisePlayerHost) FB.raisePlayerHost(state);
  };
  FB.fns.war_mass = function (state) {
    const w = state.player.war; if (!w) return;
    w.mass = 1;
    const host = FB.warPlayerHost(state);
    if (host) { // already mustered: swell the levy now (the professionals stay as they are)
      const mult = FBDATA.balance.massLevyMult || 1.35;
      FB.hostUnits(host);
      const add = Math.round(host.units.levy * (mult - 1));
      host.units.levy += add;
      host.men += add;
      host.size = host.size === undefined ? host.men : host.size + add;
      if (FB.map) FB.map.request();
    } else if (FB.raisePlayerHost) FB.raisePlayerHost(state); // applies the great levy itself
  };
  FB.fns.war_can_hunt = function (state) {
    const w = state.player.war;
    if (!w || (FB.hostAutomationManual && FB.hostAutomationManual())) return false;
    const host = FB.warPlayerHost(state);
    const prey = FB.hostOf && FB.hostOf(state, w.enemy);
    if (!host || !prey || host.holdManual ||
        (host.manual && (host.moveLeft > 0 || (host.path || []).length))) return false;
    const plan = FB.armyOrderPlan(state, host, prey.at);
    return plan.ok && !plan.halt;
  };
  FB.fns.war_hunt = function (state) {
    const w = state.player.war; if (!w) return;
    if (!FB.fns.war_can_hunt(state)) return;
    const host = FB.warPlayerHost(state);
    const prey = FB.hostOf && FB.hostOf(state, w.enemy);
    if (!host || !prey) return;
    const ename = state.realms[w.enemy] ? FB.realmNameParam(state, state.realms[w.enemy]) : '';
    if (FB.orderArmy(state, host, prey.at)) {
      host.huntPrey = w.enemy; // track the prey: re-path onto it each day
      host.eventOrder = 1;
      host.manual = 0;
      host.holdManual = 0;
      FB.news(state, FB.msg('news.war.hunt_enemy', {
        forms: {
          select: 'value', param: 'named', cases: {
            yes: '🚩 The host marches to bring {enemy} to battle.',
            other: '🚩 The host marches to bring the enemy to battle.'
          }
        }
      }, { named: ename ? 'yes' : 'other', enemy: ename }));
    } else {
      FB.news(state, FB.msg('news.war.no_road_to_enemy', {
        forms: {
          select: 'value', param: 'named', cases: {
            yes: '🚩 There is no road from here to the host of {enemy}.',
            other: '🚩 There is no road from here to the enemy host.'
          }
        }
      }, { named: ename ? 'yes' : 'other', enemy: ename }));
    }
  };
  /* Immediate provisions and combat-effectiveness changes for wartime events. */
  FB.fns.war_supply = function (state, ctx, ev) {
    if (!state.player.war) return;
    FB.refillWarProvisions(state, ctx, warEffectSource(ev, 'war_supply'));
  };
  FB.fns.war_thin = function (state, ctx, ev) {
    const w = state.player.war; if (!w) return;
    if (FB.adjustWarStrength) {
      FB.adjustWarStrength(state, -0.1, {
        source:warEffectSource(ev, 'war_thin'), condition:'thin_ranks'
      });
    } else {
      w.strength = Math.max(0.5, (w.strength || 1) - 0.1);
    }
  };
  FB.fns.war_live_host = function (state) {
    const host = FB.warPlayerHost(state);
    return !!(state.player.war && host && host.men > 0);
  };
  FB.fns.war_host_under_pressure = function (state) {
    const w = state.player.war;
    return FB.fns.war_live_host(state) &&
      ((w.strength || 1) < 0.95 || (w.losses || 0) > 0);
  };
  FB.fns.war_deserters_due = function (state) {
    return !!(FB.warDeserterStatus && FB.warDeserterStatus(state).eligible);
  };
  FB.fns.war_can_pay_deserters = function (state) {
    return !!(FB.warDeserterPayment &&
      state.player.gold >= FB.warDeserterPayment(state));
  };
  function markDeserterInterval(state) {
    const w = state.player.war;
    if (w) w.lastDeserterTurn = state.turn;
  }
  FB.fns.war_discipline_deserters = function (state, ctx, ev) {
    if (!state.player.war) return;
    markDeserterInterval(state);
    if (FB.adjustWarStrength) {
      FB.adjustWarStrength(state, 0.04, {
        source:warEffectSource(ev, 'war_deserters'), condition:'discipline'
      });
    }
  };
  FB.fns.war_pay_deserters = function (state, ctx, ev) {
    if (!state.player.war || !FB.warDeserterPayment) return;
    const payment = FB.warDeserterPayment(state);
    if (state.player.gold < payment) return;
    state.player.gold -= payment;
    markDeserterInterval(state);
    if (FB.adjustWarStrength) {
      FB.adjustWarStrength(state, 0.08, {
        source:warEffectSource(ev, 'war_deserters'), condition:'supply'
      });
    }
    FB.news(state, FB.msg('news.war.deserters_paid',
      '💰 {money:amount} clears the host’s arrears; the wavering ranks steady.', {
        amount:payment
      }));
  };
  FB.fns.war_desert = function (state, ctx, ev) {
    const w = state.player.war;
    const host = FB.warPlayerHost(state);
    if (!w || !host || !FB.playerWarHostLoss) return;
    const min = FBDATA.balance.warDeserterLossMin === undefined
      ? 0.10 : FBDATA.balance.warDeserterLossMin;
    const max = FBDATA.balance.warDeserterLossMax === undefined
      ? 0.18 : FBDATA.balance.warDeserterLossMax;
    const rate = FB.rf(Math.min(min, max), Math.max(min, max));
    const lost = Math.max(1, Math.round(host.men * rate));
    markDeserterInterval(state);
    const losses = FB.playerWarHostLoss(state, lost, {
      source:warEffectSource(ev, 'war_deserters'),
      condition:'desertion', rate:rate
    });
    FB.news(state, FB.msg('news.war.deserters_leave',
      '🏳 {men} soldiers leave the live host ({percent}% of those who stood in the morning).', {
        men:losses ? losses.total : 0,
        percent:Math.round(rate * 100)
      }));
  };
  FB.fns.war_discipline = function (state, ctx, ev) {
    if (!state.player.war || !FB.adjustWarStrength) return;
    FB.adjustWarStrength(state, 0.06, {
      source:warEffectSource(ev, 'war_discipline'), condition:'discipline'
    });
  };
  FB.fns.war_disorder = function (state, ctx, ev) {
    if (!state.player.war || !FB.adjustWarStrength) return;
    FB.adjustWarStrength(state, -0.08, {
      source:warEffectSource(ev, 'war_disorder'), condition:'disorder'
    });
  };
  FB.fns.war_campaign_deep = function (state) {
    return !!(FB.fns.war_live_host(state) && state.player.war.seasons >= 2);
  };
  FB.fns.war_campaign_exhausted = function (state) {
    return !!(state.player.war && state.player.war.seasons >= 4);
  };
  FB.fns.war_objective_under_debate = function (state) {
    const w = state.player.war;
    return !!(w && !w.defending && w.target && w.seasons >= 2);
  };
  FB.fns.war_has_allied_host = function (state) {
    const w = state.player.war;
    const host = FB.warPlayerHost(state);
    return !!(w && !w.alliedWithdrew && host && host.allied && host.allied.men > 0);
  };
  FB.fns.war_allied_withdrawal = function (state, ctx, ev) {
    const w = state.player.war;
    const host = FB.warPlayerHost(state);
    if (!w || !host || !host.allied || !host.allied.men) return;
    const contribution = host.allied.men;
    const leaving = Math.min(contribution, host.men);
    const losses = FB.applyHostLosses ? FB.applyHostLosses(host, leaving, state) : null;
    if (losses && FB.notePlayerWarTroopLosses) {
      FB.notePlayerWarTroopLosses(state, losses);
    }
    host.size = Math.max(host.men, (host.size || host.men) - contribution);
    host.allied = null;
    w.alliedWithdrew = 1;
    if (FB.adjustWarStrength) {
      FB.adjustWarStrength(state, -0.06, {
        source:warEffectSource(ev, 'war_allied_withdrawal'),
        condition:'thin_ranks', troopLosses:losses
      });
    }
    if (host.men < (FBDATA.balance.armyMinMen || 40) && FB.disbandArmy) {
      state.armyDown.player = state.turn;
      FB.disbandArmy(state, host);
    }
    if (FB.map) FB.map.request();
  };
  FB.fns.war_host_abroad = function (state) {
    const w = state.player.war;
    const host = FB.warPlayerHost(state);
    return !!(w && host && host.at && state.owner[host.at] === w.enemy);
  };
  FB.fns.war_enemy_offer_possible = function (state) {
    const w = state.player.war;
    return !!(w && w.seasons >= 2 &&
      (w.wins || 0) + (w.losses || 0) > 0);
  };
  /* an active occupation is a live fact on the map, not a ledger value: one
     of the player's hosts must be standing on the enemy-held war target.
     Siege progress alone (w.siege) lingers up to a season after the host
     leaves and must not satisfy mod-authored occupation triggers. */
  FB.fns.war_active_occupation = function (state) {
    const w = state.player.war;
    if (!(w && !w.defending && w.target && state.owner[w.target] === w.enemy)) return false;
    return !!(FB.playerSiegeStatus && FB.playerSiegeStatus(state));
  };
  FB.fns.war_negotiation_possible = function (state) {
    const w = state.player.war;
    return !!(w && w.seasons >= 3 &&
      ((w.losses || 0) > (w.wins || 0) || (w.strength || 1) < 0.85));
  };
  FB.warPeaceTerms = function (state, custom) {
    const p = state.player, w = p.war;
    if (!w) return null;
    const terms = { enemy:w.enemy, target:w.target || null, defending:!!w.defending, gold:0, prestige:0,
      liege:p.liege || null, standing:0, cause:w.casus && w.casus.type || null };
    if (custom === 'war_accept_tribute') {
      terms.gold = FB.treasuryOffer(state, w.enemy, 25); terms.prestige = FB.warPrestigeReward(w, 'tribute');
    } else if (custom === 'war_terms') {
      const cost = FB.warTermsCost(state, w);
      terms.gold = -cost.gold;
      terms.prestige = -cost.prestige;
      if (cost.returnLiege) terms.liege = cost.returnLiege;
    } else if (custom === 'war_negotiated_withdrawal') {
      terms.prestige = -Math.min(p.prestige, 4);
    } else if (custom === 'war_submit') {
      terms.prestige = -Math.min(p.prestige, 15);
      terms.liege = FB.independenceReturnLiege(state, w) || w.enemy;
      const standing = FB.standingOf ? FB.standingOf(state, { kind:'realm', id:w.enemy }) : 0;
      terms.standing = Math.min(100, standing + 10) - standing;
    } else if (custom === 'war_submission_tribute') {
      terms.gold = -submissionTributePrice(state);
    } else return null;
    return terms;
  };

  FB.fns.war_negotiated_withdrawal = function (state) {
    const w = state.player.war;
    if (!w) return;
    const terms = FB.warPeaceTerms(state, 'war_negotiated_withdrawal');
    if (!terms) return;
    state.player.prestige = Math.max(0, state.player.prestige + terms.prestige);
    FB.news(state, FB.msg('news.war.negotiated_withdrawal',
      '🕊 Safe conduct is agreed; the surviving host withdraws and the war ends.', {}));
    FB.endPlayerWar(state);
  };
  /* the beaten defender's gold, taken: ends the war with tribute instead of
     pressing on to the siege (the war_tribute_offer event's other choice) */
  FB.fns.war_accept_tribute = function (state) {
    const p = state.player;
    const w = p.war; if (!w) return;
    const terms = FB.warPeaceTerms(state, 'war_accept_tribute');
    if (!terms) return false;
    const amount = terms.gold;
    if (!FB.treasuryTransfer(state, FB.treasuryCounterparty(state, w.enemy), 'player', amount)) return false;
    p.prestige += terms.prestige;
    if (!amount) {
      FB.news(state, FB.msg('news.war.empty_treasury_peace',
        'Peace is agreed without a cash payment; the enemy treasury cannot fund tribute.', {}));
    } else FB.news(state, FB.msg('news.war.tribute',
      '🕊 Bled white in the field, the enemy buys peace with tribute.', {}), {
        outcomeImpacts:[{ type:'gold', amount:amount }]
      });
    FB.endPlayerWar(state);
  };
  /* tribute refused: remember it for the rest of THIS war, so the envoys
     do not ride back under their white flag after every further battle
     (warOutcome checks w.tributeDeclined). Prestige and the log line stay
     declarative on the war_tribute_offer option itself. */
  FB.fns.war_press_on = function (state) {
    const w = state.player.war; if (!w) return;
    w.tributeDeclined = 1;
  };
  /* The price of unilateral peace. Always accepted, so it is deliberately
     heavy: a defender pays the enemy per rank of its realm and per field
     defeat; an attacker who abandons the campaign loses prestige and the
     Popular support of every directly held county. A failed rebellion also
     returns the player to the renounced lord (FB.independenceReturnLiege). */
  /* A rebellion is secured only by winning it (or by the sovereign accepting
     a demand for recognition, w.independenceSecured). Any other ending returns
     the player to the lord actually renounced when that lord still lives
     inside the same realm; otherwise to the sovereign fought. Null means the
     war is not a failed player rebellion. */
  /* A defending independence war is the player's own rising unless its casus
     names another rebel: a vassal renouncing the player (casus.rebel). Older
     saves carry no marker and keep their former reading. */
  FB.playerRebellionWar = function (w) {
    return !!(w && w.defending && w.casus && w.casus.type === 'independence' &&
      (!w.casus.rebel || w.casus.rebel === 'player'));
  };
  /* Did the sovereign ever bring force against the rising? The sticky
     sovereignPressed mark is set while an enemy host stands in the rebel's
     lands; any battle or siege work also counts, which covers older saves. */
  FB.rebellionContested = function (w) {
    return !!(w && (w.sovereignPressed || (w.wins || 0) > 0 || (w.losses || 0) > 0 ||
      (w.enemySiege || 0) > 0 || w.enemyTarget || (w.battles || []).length));
  };
  FB.independenceReturnLiege = function (state, w) {
    if (!FB.playerRebellionWar(w) || w.independenceSecured || w.rebellionSettled) return null;
    const former = w.casus.formerLiege;
    if (former && former !== 'player' && state.realms[former] && state.realms[former].alive &&
        FB.topRealm(state, former) === w.enemy) return former;
    return state.realms[w.enemy] && state.realms[w.enemy].alive ? w.enemy : null;
  };
  FB.restoreRenouncedLiege = function (state, rid) {
    const p = state.player;
    if (!rid || !state.realms[rid] || !state.realms[rid].alive) return false;
    FB.changePlayerLiege(state, rid, 'war:independence_failed');
    if (!state.realms.player || !state.realms.player.alive) FB.foundPlayerRealm(state);
    state.realms.player.liege = rid;
    const top = FB.topRealm(state, rid);
    for (const pid of (p.provs || [])) { state.owner[pid] = top; state.holder[pid] = 'player'; }
    for (const pid of FB.realmTerritory(state, 'player')) state.owner[pid] = top;
    FB.invalidateRealmCache();
    FB.news(state, FB.msg('news.war.independence_failed',
      '🛡 The rebellion ends. You kneel again to {liege}.', { liege:FB.realmNameParam(state, state.realms[rid]) }));
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    FB.checkTierPromotions(state);
    return true;
  };
  FB.warTermsCost = function (state, w) {
    const p = state.player, b = FBDATA.balance;
    if (!w) return null;
    const enemy = state.realms[w.enemy];
    const returnLiege = FB.independenceReturnLiege ? FB.independenceReturnLiege(state, w) : null;
    if (w.defending) {
      const gold = Math.max(b.warBuyPeaceMinGold || 50,
        (b.warBuyPeaceGoldPerRank || 40) * ((enemy && enemy.rank) || 1) +
        (b.warBuyPeaceGoldPerLoss || 10) * (w.losses || 0));
      return { gold:gold, prestige:Math.min(p.prestige, b.warBuyPeacePrestige || 20),
        support:0, counties:[], returnLiege:returnLiege };
    }
    return { gold:0, prestige:Math.min(p.prestige, b.warWithdrawPrestige || 30),
      support:b.warWithdrawCountySupport || -5, counties:(p.provs || []).slice(), returnLiege:null };
  };
  FB.fns.war_terms_affordable = function (state) {
    const terms = FB.warPeaceTerms(state, 'war_terms');
    return !!terms && state.player.gold >= -terms.gold;
  };
  FB.fns.war_terms = function (state) {
    const p = state.player;
    const w = p.war; if (!w) return;
    const enemy = state.realms[w.enemy];
    const terms = FB.warTermsCost(state, w);
    const quote = FB.warPeaceTerms(state, 'war_terms');
    if (!quote) return false;
    terms.gold = -quote.gold; terms.prestige = -quote.prestige;
    if (w.defending) {
      const cost = terms.gold;
      if (p.gold < cost) return false;
      FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, w.enemy), cost, true);
      p.prestige = Math.max(0, p.prestige - terms.prestige);
      FB.news(state, FB.msg('news.war.peace_bought', {
        forms: {
          select: 'value', param: 'named', cases: {
            yes: '🕊 Peace is bought from {enemy} for {money:cost}.',
            other: '🕊 Peace is bought from the enemy for {money:cost}.'
          }
        }
      }, { named: enemy ? 'yes' : 'other', enemy: enemy ? FB.realmNameParam(state, enemy) : '', cost: cost }));
    } else {
      p.prestige = Math.max(0, p.prestige - terms.prestige);
      terms.counties.forEach(function (pid) { FB.adjustCountySupport(state, pid, terms.support); });
      FB.news(state, FB.msg('news.war.abandoned',
        '🕊 The campaign is abandoned. The banners come home.', {}));
    }
    FB.endPlayerWar(state);
  };

  /* submission resolutions: the war_submission_offer event ends here. The
     queued offer is valid only while the same defensive war still runs. */
  FB.fns.war_submission_valid = function (state, ctx) {
    const w = state.player.war;
    const enemy = w && state.realms[w.enemy];
    return FB.fns.war_event_context_valid(state, ctx) &&
      !!(w && w.defending && enemy && enemy.alive &&
      !(FB.fortGarrisonBurden &&
        FB.fortGarrisonBurden(state, 'player') > 0));
  };
  function submissionTributePrice(state) {
    const w = state.player.war;
    const enemy = w && state.realms[w.enemy];
    return (FBDATA.balance.submissionTributePerRank || 25) * ((enemy && enemy.rank) || 1);
  }
  FB.fns.war_submission_tribute_affordable = function (state) {
    const terms = FB.warPeaceTerms(state, 'war_submission_tribute');
    return FB.fns.war_submission_valid(state) && !!terms &&
      state.player.gold >= -terms.gold;
  };
  /* kneel: the war dies here, the land stays in hand, the banner changes.
     A crowned head that kneels fails the independence its style rests on —
     the title-lapse machinery (checkTierPromotions) takes it from there. */
  FB.fns.war_submit = function (state) {
    const p = state.player, w = p.war;
    if (!w || !FB.fns.war_submission_valid(state)) return;
    const enemy = state.realms[w.enemy]; if (!enemy || !enemy.alive) return;
    // A rebel who kneels returns to the lord renounced, not over their head.
    const terms = FB.warPeaceTerms(state, 'war_submit');
    const rid = terms && terms.liege;
    if (!rid || !state.realms[rid] || !state.realms[rid].alive) return;
    w.rebellionSettled = 1; // the oath below replaces the generic return
    FB.endPlayerWar(state);
    FB.changePlayerLiege(state, rid, 'war:submission');
    if (!state.realms.player || !state.realms.player.alive) FB.foundPlayerRealm(state);
    state.realms.player.liege = rid;
    const newTop = FB.topRealm(state, rid);
    for (const pid of (p.provs || [])) { state.owner[pid] = newTop; state.holder[pid] = 'player'; }
    for (const pid of FB.realmTerritory(state, 'player')) state.owner[pid] = newTop;
    FB.invalidateRealmCache();
    if (FB.adjustStanding) FB.adjustStanding(state, { kind:'realm', id:rid }, 10, 'war:submission');
    p.prestige = Math.max(0, p.prestige + terms.prestige);
    FB.news(state, FB.msg('news.war.submission',
      '🛡 You kneel to {enemy} and swear the oaths. The war is over; your lands remain — under a new banner.',
      { enemy: FB.realmNameParam(state, enemy) }));
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    FB.checkTierPromotions(state);
  };
  FB.fns.war_submission_tribute = function (state) {
    const p = state.player, w = p.war; if (!w) return;
    const enemy = state.realms[w.enemy];
    const terms = FB.warPeaceTerms(state, 'war_submission_tribute');
    if (!terms || !FB.fns.war_submission_tribute_affordable(state)) return false;
    const price = -terms.gold;
    if (!FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, w.enemy), price)) return false;
    FB.news(state, FB.msg('news.war.submission_tribute',
      '🕊 A conqueror’s tribute buys the peace — {money:price} to {enemy}.',
      { price: price, enemy: enemy ? FB.realmNameParam(state, enemy) : '' }));
    FB.endPlayerWar(state);
  };

  /* downfall resolutions: the df_* event chains end here */
  FB.fns.df_fall = function (state) { FB.loseAllLand(state, {}); };
  FB.fns.df_fall_flee = function (state) { FB.loseAllLand(state, { flee: true }); };

  /* attainder resolutions (docs/designs/descent.md): the felony chains end
     here — mercy bought, the fief yielded, or the judgment denied by arms */
  /* A truce between the player and the liege's crown binds its courts too:
     a felony prosecuted now could only be answered by a war the truce forbids. */
  function liegeTruce(state) {
    const liege = state.player.liege;
    if (!liege) return 0;
    return FB.truceExpiry(state, 'player', FB.topRealm(state, liege)) ||
      FB.truceExpiry(state, 'player', liege);
  }
  FB.fns.attainder_risk = function (state) {
    const p = state.player;
    if (!p.liege || !state.realms[p.liege] || !state.realms[p.liege].alive) return false;
    if (liegeTruce(state)) return false;
    return FB.standingOf(state, { kind:'realm', id:p.liege }) <=
      (FBDATA.balance.attainderStandingGate === undefined ? -30 : FBDATA.balance.attainderStandingGate);
  };
  function attainderFine(state) {
    const table = FBDATA.balance.attainderFineByTier || [];
    return table[state.player.tier] || 20;
  }
  FB.fns.attainder_can_pay = function (state) {
    return state.player.gold >= attainderFine(state);
  };
  FB.fns.attainder_pay = function (state, ctx) {
    const p = state.player;
    if (!FB.fns.attainder_can_pay(state) || (ctx && ctx.treasuryPaid)) return false;
    if (!FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, p.liege), attainderFine(state))) return false;
    if (ctx) ctx.treasuryPaid = true;
    delete p.flags.felony_mark;
    delete p.flags.felony_doom;
    if (FB.adjustStanding) FB.adjustStanding(state, { kind:'realm', id:p.liege }, 15, 'event:attainder_pay');
    FB.news(state, FB.msg('news.world.attainder_paid',
      '⚖ The fine is paid, the oaths renewed. The matter is buried.', {}));
  };
  FB.fns.attainder_yield = function (state) {
    const p = state.player;
    delete p.flags.felony_mark;
    delete p.flags.felony_doom;
    /* a vassal's fiefs escheat to his liege, a baron simply loses his place —
       loseAllLand's vassal branch is exactly the sentence of forfeiture */
    FB.loseAllLand(state, {});
  };
  FB.fns.attainder_resist = function (state) {
    const p = state.player;
    const oldTop = p.liege ? FB.topRealm(state, p.liege) : null;
    // A queued sentence cannot raise a war through a truce; the felony waits.
    if (liegeTruce(state)) return false;
    delete p.flags.felony_mark;
    delete p.flags.felony_doom;
    if (!oldTop || !state.realms[oldTop] || !state.realms[oldTop].alive || FB.ordinaryWarBetween(state, 'player', oldTop)) return;
    if (FB.station.isBaron(p, state) && (!p.provs || !p.provs.length)) {
      // a baron holds his tower against the lord: the home county is the stake
      p.provs = [p.provinceId];
      FB.setPlayerTier(state, 4, { attachLiege:false });
      FB.transferProvince(state, p.provinceId, 'player');
    }
    FB.changePlayerLiege(state, null, 'realm:attainder_resist');
    if (state.realms.player) state.realms.player.liege = null;
    FB.foundPlayerRealm(state);
    p.war = { enemy: oldTop, target: null, wins: 0, losses: 0, seasons: 0,
      defending: true, casus: { type: 'independence' } };
    FB.news(state, FB.msg('news.world.attainder_resist',
      '⚔ You deny the judgment and raise your banner — felony is answered with rebellion.', {}));
    FB.warFooting(state);
    FB.announcePlayerDefense(state);
    FB.checkTierPromotions(state);
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
  };

  FB.foundPlayerRealm = function (state) {
    const me = state.chars[state.player.charId];
    const p = state.player;
    const k = FB.playerKingdom(state), e = FB.playerEmpire(state);
    const dynName = (me.dyn || me.name || '').replace(/^of\s+/i, '').trim();
    const old = state.realms.player;
    const generation = old && old.ruler && old.ruler.generation !== undefined
      ? old.ruler.generation : 1;
    const r = old || { id: 'player', color: '#f0c840', aggression: 0, war: null, op: 0 };
    r.capital = (p.provs && p.provs[0]) || p.provinceId;
    r.religion = me.religion;
    r.alive = true;
    r.rank = Math.max(1, FB.station.realmRank(p, state));
    r.liege = p.liege || null;
    r.ruler = {
      name: me.name, sex: me.sex, culture: me.culture,
      age: FB.ageOf(me, state.date.year), mar: realmMartial(state, me),
      generation: generation
    };
    const playerHeirs = FB.heirsOf ? FB.heirsOf(state) : [];
    r.succession = r.succession || { playerDynasty: true };
    r.succession.playerDynasty = true;
    r.succession.rulerGeneration = generation;
    r.succession.heirCharId = playerHeirs.length ? playerHeirs[0].id : null;
    state.realms.player = r;
    const duchy = FB.station.isDuke(p, state) && old &&
      FB.playerDuchy(state) === old.ambitionTitleRegion && old.ambitionTitleRegion;
    if (duchy && FB.titleLevels.has('duchy', duchy)) FB.setRealmTitle(state, r, 'duchy', duchy);
    else if (FB.station.isKing(p, state) && old && k === old.ambitionTitleRegion &&
        FB.titleLevels.has('kingdom', k)) FB.setRealmTitle(state, r, 'kingdom', k);
    else if (e) FB.setRealmTitle(state, r, 'empire', e);
    else if (k) FB.setRealmTitle(state, r, 'kingdom', k);
    else FB.setRealmTitle(state, r, 'realm', null, dynName || me.name);
    if (FB.seedRealmTechnology) FB.seedRealmTechnology(state, 'player');
    const sovereign = r.liege ? FB.topRealm(state, r.liege) : 'player';
    for (const pid of (p.provs || [])) {
      state.owner[pid] = sovereign;
      state.holder[pid] = 'player';
    }
    FB.invalidateRealmCache();
    for (const pid of FB.realmTerritory(state, 'player')) state.owner[pid] = sovereign;
    FB.invalidateRealmCache();
    if (FB.notePlayerStatus) FB.notePlayerStatus(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
  };

  /* A count-or-higher protagonist may voluntarily leave an intact realm to
     the current lawful heir. Re-key the special player node into an ordinary
     AI realm in place: no realm dies, so offices, technology, vassals, and
     ownership survive without vacancy, usurpation, or restoration effects. */
  FB.abdicatePlayerRealmToHeir = function (state, heir, opts) {
    opts = opts || {};
    const p = state && state.player;
    const realm = state && state.realms && state.realms.player;
    const publicProfile = realm && FB.administrationProfile && FB.administrationProfile(state,'player');
    const publicVacancy = !!(publicProfile && opts.publicVacancy);
    const publicQuote = publicProfile && FB.governmentRecognition.accessionQuote(state,'player',opts.cause || 'abdication');
    if (publicProfile && !publicVacancy && (!publicQuote.allowed || publicQuote.memberId !== (heir && heir.id))) return null;
    if (!p || !realm || !realm.alive || !heir || heir.dead && !publicVacancy ||
        !p.provs || !p.provs.length ||
        !publicVacancy && FB.isReigningRealmRuler(state, heir)) return null;

    let rid = 'abdicated_player_' + state.turn;
    let suffix = 2;
    while (state.realms[rid]) rid = 'abdicated_player_' + state.turn + '_' + suffix++;
    if (FB.breakAlliance) FB.breakAlliance(state, 'player');
    if (FB.ensureReligiousHeads) FB.ensureReligiousHeads(state);

    const generation = realm.ruler && realm.ruler.generation !== undefined
      ? realm.ruler.generation + (publicVacancy ? 0 : 1) : 2;
    realm.id = rid;
    realm.ruler = {
      name:heir.name,
      sex:heir.sex,
      culture:heir.culture,
      born:heir.born,
      age:FB.ageOf(heir, state.date.year),
      mar:realmMartial(state, heir),
      trait:heir.traits && heir.traits.length ? heir.traits[0] : null,
      generation:generation
    };
    heir.role = null;

    const rootId = 'royal_' + rid + '_' + heir.id;
    const root = {
      id:rootId,
      name:heir.name,
      sex:heir.sex,
      born:heir.born,
      alive:!heir.dead,
      parentId:null,
      childIds:[],
      charId:heir.id,
      role:null
    };
    const succession = {
      rulerGeneration:generation,
      rulerMemberId:rootId,
      members:{},
      order:[],
      heirId:null
    };
    succession.members[rootId] = root;
    const children = FB.childrenOf ? FB.childrenOf(state, heir).filter(function (c) {
      return c && !c.dead;
    }) : [];
    children.sort(function (a, b) {
      if (a.sex !== b.sex) return a.sex === 'm' ? -1 : 1;
      return a.born - b.born;
    });
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const memberId = 'royal_' + rid + '_' + child.id;
      succession.members[memberId] = {
        id:memberId,
        name:child.name,
        sex:child.sex,
        born:child.born,
        alive:true,
        parentId:rootId,
        childIds:[],
        charId:child.id,
        role:null
      };
      root.childIds.push(memberId);
      succession.order.push(memberId);
      if (!child.royalLine) {
        child.royalLine = { realmId:rid, memberId:memberId };
      }
    }
    succession.heirId = succession.order.length ? succession.order[0] : null;
    realm.succession = succession;
    if (!heir.royalLine) heir.royalLine = { realmId:rid, memberId:rootId };

    state.realms[rid] = realm;
    if (publicProfile) {
      FB.publicAdministrationRekey(state,'player',rid);
      const government = state.authority.governments[rid];
      if (publicVacancy) government.publicVacancy = {generation:generation,cause:opts.cause || 'death',openedTurn:state.turn};
      else {
        delete government.publicVacancy;
        government.lastAccession = {generation:publicQuote.rulerGeneration,memberId:rootId,
          cause:publicQuote.cause,turn:state.turn,minor:publicQuote.minor};
      }
    }
    if (FB.treasuryCreateRealm) FB.treasuryCreateRealm(state, rid, null, 0);
    if (!publicVacancy && FB.noteCharacterStatus && FB.realmRulerTitleSnapshot) {
      const title = FB.realmRulerTitleSnapshot(state, realm, heir);
      FB.noteCharacterStatus(state, heir, title.tier, title);
      if (FB.noteLifeAccession) FB.noteLifeAccession(state, heir, title);
    }
    for (const pid in state.owner) {
      if (state.owner[pid] === 'player') state.owner[pid] = rid;
      if (state.holder && state.holder[pid] === 'player') state.holder[pid] = rid;
    }
    for (const otherId in state.realms) {
      const other = state.realms[otherId];
      if (!other || otherId === 'player') continue;
      if (other.liege === 'player') other.liege = rid;
    }
    if (FB.remapWarRealm) FB.remapWarRealm(state, 'player', rid);
    for (const officeId in (state.religiousHeads || {})) {
      if (state.religiousHeads[officeId] === 'player') {
        state.religiousHeads[officeId] = rid;
      }
    }
    if (state.realmTech &&
        Object.prototype.hasOwnProperty.call(state.realmTech, 'player')) {
      state.realmTech[rid] = state.realmTech.player;
      delete state.realmTech.player;
    }
    if (Array.isArray(state.armies)) {
      for (const army of state.armies) {
        if (army.realm === 'player') army.realm = rid;
      }
    }
    if (state.armyDown &&
        Object.prototype.hasOwnProperty.call(state.armyDown, 'player')) {
      state.armyDown[rid] = state.armyDown.player;
      delete state.armyDown.player;
    }
    if (state.armyDownSurvival &&
        Object.prototype.hasOwnProperty.call(state.armyDownSurvival, 'player')) {
      state.armyDownSurvival[rid] = state.armyDownSurvival.player;
      delete state.armyDownSurvival.player;
    }
    if (FB.industryLaws) FB.industryLaws.rekeyGrantor(state,'player',rid);
    delete state.realms.player;

    /* The realm has been re-keyed under a new id with a new ruler root,
       so rebuild the derived index rather than patch it - and only once
       state.realms holds the final shape, or the rebuild misses the very
       ruler it exists to record. */
    FB.rebuildRulerIndex(state);
    FB.ensureRealmSuccession(state, rid);
    if (publicProfile && FB.ensureReligiousHeads) FB.ensureReligiousHeads(state);
    FB.invalidateRealmCache();
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return realm;
  };

  /* Join an inherited realm to the protagonist's landed realm. The inherited
     title's demesne comes into hand, its vassals reattach intact, and outgoing
     wars end in white peace. Sovereign inheritance makes the joined realm
     sovereign; a vassal inheritance preserves the inherited liege. */
  FB.absorbRealm = function (state, rid, rulerChar) {
    const inherited = state.realms[rid];
    if (!inherited || !inherited.alive || rid === 'player') return false;
    var inheritedMember = inherited.succession && inherited.succession.members &&
      inherited.succession.members[inherited.succession.rulerMemberId];
    if (rulerChar && rulerChar.id === state.player.charId && inheritedMember &&
        inheritedMember.charId === rulerChar.id && Object.keys(state.stories || {}).some(function (id) {
          var story = FB.stories && FB.stories.get(id), def = story && story.declaration;
          return def && def.actor && def.actor.realmId === rid &&
            ['succession_partition','designated_succession','treaty_settlement'].indexOf(def.type) >= 0;
        })) inherited.settlementSuccessorId = 'player';
    const inheritedName = FB.realmNameParam(state, inherited);
    const p = state.player;
    const sovereignTitle = !inherited.liege;
    const inheritedLiege = inherited.liege || null;
    if (!state.realms.player || !state.realms.player.alive) FB.foundPlayerRealm(state);
    const mine = state.realms.player;
    const publicProfile = FB.administrationProfile && FB.administrationProfile(state,rid);
    const mandateAccession = FB.officeMandates && FB.officeMandates.preservesAccount(state,rid);
    if (mandateAccession && !publicProfile) {
      FB.authoritySetGovernment(state,'player',FB.political.governmentFormId(state,{kind:'realm',id:rid}));
      mine.ruler.generation = FB.realmRulerGeneration(state,rid);
      if (mine.succession) mine.succession.rulerGeneration = mine.ruler.generation;
    }
    if (mandateAccession) FB.authorityRekeyContracts(state,rid,'player');
    if (publicProfile) {
      FB.publicAdministrationRekey(state,rid,'player');
      mine.ruler.generation = FB.realmRulerGeneration(state,rid);
      mine.succession = {playerDynasty:true,rulerGeneration:mine.ruler.generation,heirCharId:null};
      for (const officeId in (state.religiousHeads || {})) {
        if (state.religiousHeads[officeId] === rid) state.religiousHeads[officeId] = 'player';
      }
    }
    if (sovereignTitle) {
      FB.changePlayerLiege(state, null, 'realm:inherit_sovereign');
    } else if (inheritedLiege !== 'player' &&
        (FB.realmRank.above(inherited, mine, state) || !mine.liege)) {
      FB.changePlayerLiege(state, inheritedLiege, 'realm:inherit_vassal');
    }
    const demesne = FB.realmHeldCounties(state, rid).slice();
    p.provs = p.provs || [];
    for (const pid of demesne) {
      if (p.provs.indexOf(pid) < 0) p.provs.push(pid);
      state.holder[pid] = 'player';
    }
    for (const vid in state.realms) {
      if (vid !== 'player' && state.realms[vid].liege === rid) state.realms[vid].liege = 'player';
    }
    if (FB.mergeRealmTech) FB.mergeRealmTech(state, 'player', rid);
    if (FB.remapWarRealm) FB.remapWarRealm(state, rid, 'player');
    if (FB.historicalAmbitionRealmInherited) FB.historicalAmbitionRealmInherited(state, rid, 'player');
    if (FB.treasuryRetireRealm) FB.treasuryRetireRealm(state, rid, 'player', {
      publicAccession:!!(FB.treasuryPreserved(state,rid) || FB.electiveCrown && FB.electiveCrown(state, rid) ||
        FB.officeMandates && FB.officeMandates.preservesAccount(state,rid))
    });
    FB.markRealmDead(state, rid);
    /* The realm's temporal inheritance is separate from any religious office:
       markRealmDead leaves the latter explicitly vacant for recovery. */
    FB.breakAlliance(state, rid);
    const oldRank = mine.rank || Math.max(1, FB.station.realmRank(p, state));
    mine.rank = FB.realmRank.higherRank({ rank:oldRank, realmId:mine.id }, inherited, state);
    FB.setPlayerTier(state, FB.station.higherTier(p, FB.realmRank.tier(mine, state), state), { attachLiege:false });
    if ((inherited.rank || 0) >= oldRank) {
      if (inherited.nameStyle) {
        mine.nameStyle = { kind:inherited.nameStyle.kind, place:inherited.nameStyle.place };
        FB.bindRealmName(state, mine);
      } else {
        mine.name = inherited.name;
      }
      if (inherited.titleKind && inherited.titleId) {
        mine.titleKind = inherited.titleKind;
        mine.titleId = inherited.titleId;
      } else {
        delete mine.titleKind;
        delete mine.titleId;
      }
      mine.ambitionTitleRegion = inherited.ambitionTitleRegion || null;
      mine.color = inherited.color || mine.color;
      mine.capital = inherited.capital || mine.capital;
    }
    mine.ruler = {
      name: rulerChar ? rulerChar.name : state.chars[p.charId].name,
      sex: rulerChar ? rulerChar.sex : state.chars[p.charId].sex,
      culture: rulerChar ? rulerChar.culture : state.chars[p.charId].culture,
      age: FB.ageOf(rulerChar || state.chars[p.charId], state.date.year),
      mar: realmMartial(state, rulerChar || state.chars[p.charId]),
      generation: (mine.ruler && mine.ruler.generation !== undefined ? mine.ruler.generation : 1)
    };
    mine.religion = (rulerChar || state.chars[p.charId]).religion || mine.religion;
    const top = mine.liege ? FB.topRealm(state, mine.liege) : 'player';
    for (const pid in state.owner) {
      const h = state.holder && state.holder[pid];
      if (h === 'player' || (h && underPlayer(state, h))) state.owner[pid] = top;
      else if (sovereignTitle && state.owner[pid] === rid) state.owner[pid] = 'player';
    }
    FB.invalidateRealmCache();
    FB.checkTierPromotions(state);
    if (FB.notePlayerStatus) FB.notePlayerStatus(state);
    if (FB.councilEnsure && FB.station.mayHoldCouncil(p, state)) FB.councilEnsure(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    FB.news(state, mandateAccession ? FB.msg('news.office.mandate_accession',
      'The public rule of {realm} passes to you. Its accounts remain separate from household gold.',{realm:inheritedName}) : FB.msg('news.world.realm_inherited',
      '👑 {realm} joins your rule by rightful succession.',
      { realm:inheritedName }), { audience:3 });
    return true;
  };

  /* how many of the given counties the player personally holds */
  /* is a realm the player, or a vassal (at any depth) beneath the player? */
  function underPlayer(state, rid) {
    let cur = rid, guard = 0;
    while (cur && guard++ < 20) {
      if (cur === 'player') return true;
      const r = state.realms[cur];
      cur = r ? r.liege : null;
    }
    return false;
  }
  /* counties of a de jure title the player's REALM controls — held in his own
     hand OR by a vassal beneath him. Tier dignity reflects the whole bloc, so
     delegating land to vassals never costs progress toward a duchy/kingdom. */
  function playerShare(state, countyIds) {
    const prov = state.player.provs || [];
    let n = 0;
    for (const pid of countyIds) {
      if (prov.indexOf(pid) >= 0) { n++; continue; } // held directly
      const h = state.holder && state.holder[pid];
      if (h && h !== 'player' && underPlayer(state, h)) n++; // held by a vassal of the player
    }
    return n;
  }
  /* progress toward a de jure dignity: how many of its counties the player
     holds vs. what the title demands. One home for the recognition rules —
     rankElevationStatus, checkTierPromotions, and the map/panel readouts all
     speak these.
     A duchy must span 2+ counties and always demands at least 2 held; a
     kingdom the bare majority; an empire the majority of two of its kingdoms.
     Wastelands and colonies settled on them have no duchy, so they never
     appear in any of these counts. */
  FB.duchyProgress = function (state, did) {
    const cs = FB.duchyCounties(did);
    return { have: playerShare(state, cs), total: cs.length,
      need: Math.max(2, Math.ceil(cs.length / 2)), titled: cs.length >= 2 };
  };
  FB.kingdomProgress = function (state, kid) {
    const cs = FB.kingdomCounties(kid);
    return { have: playerShare(state, cs), total: cs.length, need: Math.ceil(cs.length / 2) };
  };
  FB.empireProgress = function (state, eid) {
    let have = 0, total = 0;
    for (const kid of FB.empireKingdoms(eid)) {
      const kp = FB.kingdomProgress(state, kid);
      if (!kp.total) continue;
      total++;
      if (kp.have >= kp.need) have++;
    }
    return { have: have, total: total, need: 2 };
  };
  /* all de jure duchies the player controls the majority of (min 2 counties) */
  FB.playerDuchies = function (state) {
    const out = [];
    for (const did in FBDATA.duchies) {
      const pr = FB.duchyProgress(state, did);
      if (pr.titled && pr.have >= pr.need) out.push(did);
    }
    return out;
  };
  /* all de jure kingdoms the player controls the majority of */
  FB.playerKingdoms = function (state) {
    const out = [];
    for (const kid in FBDATA.kingdoms) {
      const pr = FB.kingdomProgress(state, kid);
      if (pr.total && pr.have >= pr.need) out.push(kid);
    }
    return out;
  };
  /* all de jure empires where the player controls the majority of two kingdoms */
  FB.playerEmpires = function (state) {
    const out = [];
    for (const eid in FBDATA.empires) {
      if (FB.empireProgress(state, eid).have >= 2) out.push(eid);
    }
    return out;
  };
  FB.playerDuchy = function (state) {
    const ids = FB.playerDuchies(state);
    const preferred = state.realms.player && state.realms.player.ambitionTitleRegion;
    return ids.indexOf(preferred) >= 0 ? preferred : ids[0] || null;
  };
  FB.playerKingdom = function (state) {
    const ids = FB.playerKingdoms(state);
    const preferred = state.realms.player && state.realms.player.ambitionTitleRegion;
    return ids.indexOf(preferred) >= 0 ? preferred : ids[0] || null;
  };
  FB.playerEmpire = function (state) { return FB.playerEmpires(state)[0] || null; };

  /* every title the player holds, highest dignity first — for the Self tab.
     High titles carry a translatable dignity label plus locale-neutral title
     data; counties remain bare ids so the caller can render them compactly. */
  FB.playerTitles = function (state) {
    const p = state.player, out = [];
    const castellany = FB.castellanyOf && FB.castellanyOf(state);
    if (castellany) {
      const castleCounty = FB.world && FB.world.byId[castellany.provinceId];
      const castellanTitle = FB.rankTitleSnapshot(state, 3,
        castleCounty ? castleCounty.name : castellany.provinceId);
      castellanTitle.special = 'castellan';
      return { high:[{ d:'Appointed office', titleData:castellanTitle, pid:castellany.provinceId }],
        counties:[] };
    }
    const bishopric = FB.bishopricOf &&
      FB.bishopricOf(state, state.chars[p.charId]);
    let bishopEntry = null;
    if (bishopric) {
      const see = FB.world && FB.world.byId[bishopric.seeProvinceId];
      const bishopTitle = FB.rankTitleSnapshot(state, 3,
        see ? see.name : bishopric.seeProvinceId);
      bishopTitle.special = 'bishop';
      bishopEntry = { d:'Bishopric', titleData:bishopTitle, pid:bishopric.seeProvinceId };
    }
    const abbey = FB.abbeyOf && FB.abbeyOf(state);
    if (abbey) {
      const title = FB.rankTitleSnapshot(state, 3, FB.world.byId[abbey.provinceId].name);
      title.special = 'abbess';
      out.push({ d:'Abbey', titleData:title, pid:abbey.provinceId });
    }
    if (FB.station.isBaron(p, state) && !bishopric && !abbey) {
      const pr = FB.world && FB.world.byId[p.provinceId];
      out.push({
        d: 'Barony',
        titleData: FB.rankTitleSnapshot(state, 3, pr ? pr.name : '?'),
        pid: p.provinceId
      });
      return { high: out, counties: [] };
    }
    if (!FB.station.rulesRealm(p, state)) return {
      high:bishopEntry ? [bishopEntry] : out,
      counties:[]
    };
    /* list only styles actually held: a vassal can hold a dignity's substance
       without its style (a duke's man with a duchy majority stays a count) */
    if (FB.station.isImperial(p, state)) for (const eid of FB.playerEmpires(state)) {
      const rawEid = eid.replace(/^e_/, '');
      let empirePid = (state.realms[rawEid] && state.realms[rawEid].capital) || null;
      if (!empirePid && FB.empireKingdoms && FB.kingdomCounties) {
        const kIds = FB.empireKingdoms(eid);
        for (const kid of kIds) {
          const kcs = FB.kingdomCounties(kid);
          if (kcs && kcs.length) { empirePid = kcs[0]; break; }
        }
      }
      out.push({
        d: '{Term:empire}',
        titleData: FB.rankTitleSnapshot(state, 7, FBDATA.empires[eid].name),
        eid: eid,
        pid: empirePid || (p.provs && p.provs[0]) || p.provinceId || null
      });
    }
    if (FB.station.isRoyal(p, state)) for (const kid of FB.playerKingdoms(state)) {
      const rawKid = kid.replace(/^k_/, '');
      const kcs = FB.kingdomCounties ? FB.kingdomCounties(kid) : [];
      const kingdomPid = (state.realms[rawKid] && state.realms[rawKid].capital) || kcs[0] || (p.provs && p.provs[0]) || p.provinceId || null;
      out.push({
        d: '{Term:kingdom}',
        titleData: FB.rankTitleSnapshot(state, 6, FBDATA.kingdoms[kid].name),
        kid: kid,
        pid: kingdomPid
      });
    }
    if (FB.station.isDucal(p, state)) for (const did of FB.playerDuchies(state)) {
      const dcs = FB.duchyCounties ? FB.duchyCounties(did) : [];
      out.push({
        d: '{Term:duchy}',
        titleData: FB.rankTitleSnapshot(state, 5, FBDATA.duchies[did].name),
        did: did,
        pid: dcs[0] || (p.provs && p.provs[0]) || p.provinceId || null
      });
    }
    if (bishopEntry) out.push(bishopEntry);
    return { high: out, counties: (p.provs || []).slice() };
  };

  FB.checkTierPromotions = function (state) {
    const p = state.player;
    if (FB.syncHomeCountyLord) FB.syncHomeCountyLord(state);
    // no one is his own vassal — repair saves where a flight into the
    // player's own demesne left p.liege pointing at the player's realm
    if (p.liege === 'player') {
      FB.changePlayerLiege(state, null, 'realm:repair_self_liege');
    }
    // a baron or personal Bishop is a status inside a county and answers to
    // whoever holds the home county. Reattach if the bond was lost (the
    // lord's house died, or
    // an older save) or went stale — the county changed hands under a living
    // lord, leaving the office sworn to a lord who no longer holds its home.
    // A tier-3 office is never "independent", nor a foreign lord's man.
    if (FB.station.isBaron(p, state)) {
      const bh = (state.holder && state.holder[p.provinceId]) || state.owner[p.provinceId];
      if (bh && bh !== 'player' && state.realms[bh] &&
          state.realms[bh].alive && p.liege !== bh) {
        FB.changePlayerLiege(state, bh, 'realm:repair_home_liege');
      }
    }
    const n = p.provs ? p.provs.length : 0;
    if (n && FB.station.rulesRealm(p, state) && (!state.realms.player || !state.realms.player.alive)) FB.foundPlayerRealm(state);
    if (state.realms.player && state.realms.player.alive) {
      state.realms.player.liege = p.liege || null;
    }
    const indep = FB.isPlayerSovereign(state);
    // a liege must outrank his man (a count answers to a duke, a duke to a
    // king): older grants could leave the player kneeling to a mere peer —
    // walk up the chain to the first lord of truly higher rank
    if (FB.station.rulesRealm(p, state)) {
      const pRank = Math.max(1, FB.station.realmRank(p, state));
      let guard = 0;
      let liege = p.liege;
      while (liege && state.realms[liege] &&
             !FB.realmRank.above(state.realms[liege], pRank, state) &&
             state.realms[liege].liege && guard++ < 10) {
        liege = state.realms[liege].liege;
      }
      if (liege !== p.liege) {
        FB.changePlayerLiege(state, liege, 'realm:repair_liege_rank');
      }
    }
    if (state.realms.player && state.realms.player.alive) {
      state.realms.player.liege = p.liege || null;
    }
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    if (!n) return; // landless: playerShare is 0 everywhere, no title substance
    /* A landed record below Count can only come from an old or malformed save:
       every live acquisition path now assigns Count explicitly. Repair the
       impossible combination without charging or announcing an investiture. */
    if (!FB.station.rulesRealm(p, state)) {
      FB.setPlayerTier(state, 4, { attachLiege:false });
      FB.foundPlayerRealm(state);
    }
    /* Period offices and acclamations are not de jure feudal dignities.
       Authority handles mandate lapse; ordinary county loss handles land. */
    if (FB.station.usesStanding(p, state)) {
      if (p.titleLapse) delete p.titleLapse;
      if (FB.syncPlayerCareer) FB.syncPlayerCareer(state);
      return;
    }
    /* Only the crown can recognize a duke: a sworn vassal whose living liege is
       not at least a king keeps the land but waits for the style — the duchy
       stays a claim until he answers to a king, an emperor, or no one. */
    const duchyBlocked = !!(p.liege && state.realms[p.liege] &&
      state.realms[p.liege].alive && !FB.realmRank.isRoyal(state.realms[p.liege], state));
    /* De jure substance no longer grants style by itself. Ordinary Duke,
       King, and Emperor elevations are deliberate paid claims handled by
       rankElevationStatus/claimRankElevation; this pass remains responsible
       for hierarchy repair, claim hints, and title lapse. */
    /* the claim, spoken aloud once per generation: the substance of a duchy
       without the style, while a mere duke sits above him */
    if (duchyBlocked && FB.station.isCount(p, state) && !(p.flags && p.flags.duchy_claim_hint)) {
      const claimDid = FB.playerDuchy(state);
      if (claimDid) {
        p.flags = p.flags || {};
        p.flags.duchy_claim_hint = 1;
        FB.news(state, FB.msg('news.world.duchy_claim',
          '🏰 You hold the substance of {duchy}, but only the crown may style you {term:duke}.',
          { duchy: FBDATA.duchies[claimDid].name }));
      }
    }
    /* ---- the hollow crown: a dignity above count rests on substance ------
       A duke without his duchy's majority, a king without his kingdom's (or
       his independence), an emperor likewise: chanceries keep styling him
       for a while, then stop. Below the requirement we stamp a lapse; after
       titleLapseWarnDays a warning event (with escapes); after
       titleLapseDemoteDays the style falls ONE rung. Substance restored at
       any point clears the slide. Lower falls have their own paths
       (war, attainder, debt) — see docs/designs/descent.md. */
    if (FB.station.isDucal(p, state)) {
      const B = FBDATA.balance;
      const kind = FB.station.isEmperor(p, state) ? 'empire' :
        FB.station.isKing(p, state) ? 'kingdom' : 'duchy';
      /* Dignities outside the title map are governed by their own authority.
         Missing de jure geography cannot start a hollow-crown countdown. */
      if (!FB.dejureOf(p.provinceId)[kind] && !FB.realmTerritory(state, 'player').some(function (pid) {
        return !!FB.dejureOf(pid)[kind];
      })) {
        if (p.titleLapse) delete p.titleLapse;
        if (FB.syncPlayerCareer) FB.syncPlayerCareer(state);
        return;
      }
      let holds = true;
      if (FB.station.isEmperor(p, state)) holds = !!(indep && FB.playerEmpire(state));
      else if (FB.station.isKing(p, state)) holds = !!(indep && FB.playerKingdom(state));
      /* a duke kneeling to a mere duke keeps the land but not the style */
      else holds = !!FB.playerDuchy(state) && !duchyBlocked;
      if (holds) {
        if (p.titleLapse) delete p.titleLapse;
      } else {
        if (!p.titleLapse || p.titleLapse.tier !== p.tier) {
          p.titleLapse = { tier: p.tier, since: state.turn };
        } else {
          const lapsedDays = state.turn - p.titleLapse.since;
          if (lapsedDays >= (B.titleLapseDemoteDays || 540)) {
            const oldTitle = FB.titleSnapshot(state);
            const fallenTo = FB.station.previous(p, state);
            delete p.titleLapse;
            FB.setPlayerTier(state, fallenTo, { attachLiege:false });
            p.prestige = Math.max(0, p.prestige - (B.titleLapsePrestigeCost || 40));
            /* vassals of equal or greater rank cannot kneel to a peer:
               reattach them to the player's own liege, or loose them
               independent when the player bows to no one */
            const newRank = Math.max(1, FB.station.realmRank(fallenTo, state));
            for (const vid of FB.playerVassals(state)) {
              const v = state.realms[vid];
              if (!v || !v.alive || !FB.realmRank.above(v, newRank, state) && !FB.realmRank.same(v, newRank)) continue;
              v.liege = p.liege || null;
              FB.news(state, FB.msg('news.world.vassal_loosed',
                '🕊 {realm} no longer kneels to a house of equal dignity.',
                { realm: FB.realmNameParam(state, v) }));
            }
            FB.foundPlayerRealm(state); // restyle at the lower dignity
            FB.news(state, FB.msg('news.world.title_lapsed',
              '⬇ The style of {title} rings hollow — the world now names you one rung lower.',
              { title: { $title: oldTitle } }), {
                outcomeImpacts:[{ type:'rank', action:'changed', before:fallenTo + 1,
                  after:fallenTo, permanent:true }]
              });
            FB.invalidateRealmCache();
          } else if (lapsedDays >= (B.titleLapseWarnDays || 180) && !p.titleLapse.warned) {
            p.titleLapse.warned = 1;
            FB.queueEvent(state, 'hc_hollow_crown', {});
          }
        }
      }
    } else if (p.titleLapse) {
      delete p.titleLapse;
    }
    if (FB.syncPlayerCareer) FB.syncPlayerCareer(state);
  };

  /* the hollow crown's escapes: a show of silver or splendor buys the style
     a fresh window (the lapse stamp starts over) */
  FB.fns.hc_defy = function (state) {
    const p = state.player;
    if (p.titleLapse) {
      p.titleLapse.since = state.turn;
      delete p.titleLapse.warned;
    }
  };

})();
