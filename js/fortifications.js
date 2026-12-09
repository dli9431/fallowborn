/* Fallowborn — county fortifications. Settlement-scoped records of the
   fortification-role building (`walls` in the shipped data) are
   strategic strongpoints: construction is sequential, garrisons reduce the
   field levy, and an unbreached hostile fort stops a host at the county.
   Everything stored here is plain additive save data. */
window.FB = window.FB || {};

(function () {
  'use strict';

  var cacheState = null;
  var cacheBuildings = null;
  var cache = null;

  function config() {
    return FBDATA.forts || { levels:{}, baseSiegeSteps:3 };
  }

  function levelDef(level) {
    return config().levels[Math.max(0, Math.min(4, Number(level) || 0))] || null;
  }

  FB.fortLevelDef = levelDef;

  /* Building roles. A building says what it is; engine code asks for the
     role, never a building id, so a period or regional building is data.
     Role names deliberately differ from building ids. A building without a
     role (legacy runtime mods) is a fortification when it sets fort, and
     otherwise "unassigned". Exactly one building may be the fortification: the
     strategic strongpoint whose saved records these helpers manage. */
  FB.BUILDING_ROLES = {
    fortification:1, milling:1, food_store:1, crossing:1, marketplace:1,
    worship:1, port:1, shipyard:1, scholarship:1, stronghold:1, garrison:1,
    training:1, civic:1, industry:1, care:1, banking:1, unassigned:1
  };

  FB.buildingRole = function (id) {
    var def = FBDATA.buildings && Object.prototype.hasOwnProperty.call(FBDATA.buildings, id)
      ? FBDATA.buildings[id] : null;
    if (!def) return null;
    if (typeof def.role === 'string' && def.role) return def.role;
    return def.fort ? 'fortification' : 'unassigned';
  };

  FB.isFortificationBuilding = function (id) {
    return FB.buildingRole(id) === 'fortification';
  };

  /* The single fortification building's id; data validation guarantees one. */
  FB.fortificationBuildingId = function () {
    var table = FBDATA.buildings || {};
    for (var id in table) {
      if (Object.prototype.hasOwnProperty.call(table, id) &&
          FB.isFortificationBuilding(id)) return id;
    }
    return null;
  };

  /* Applicability scopes are shared with item production (js/items.js). The
     references name every list a scope may use and the ids it may contain;
     an owner can add lists of its own. */
  FB.applicabilityReferences = function () {
    var counties = Object.create(null);
    function add(rows) {
      if (!Array.isArray(rows)) return;
      rows.forEach(function (row) {
        if (row && typeof row.id === 'string') counties[row.id] = true;
      });
    }
    add(FBDATA.provinces);
    Object.keys(FBDATA.geographies || {}).forEach(function (id) {
      var geography = FBDATA.geographies[id];
      if (!geography) return;
      add(geography.provinces);
      add(geography.provinceAdditions);
    });
    return { eras:FBDATA.eras || {}, countyIds:counties,
      cultures:FBDATA.cultures || {}, traditions:FBDATA.techTraditions || {} };
  };

  /* deferred lists the references whose unknown ids are not faults yet,
     because the dated sources that may declare them have not loaded. */
  FB.applicabilityFaults = function (scope, refs, deferred) {
    var errors = [], own = Object.prototype.hasOwnProperty;
    if (!scope || typeof scope !== 'object' || Array.isArray(scope))
      return ['applicability must be an object.'];
    Object.keys(scope).forEach(function (key) {
      if (key !== 'yearMin' && key !== 'yearMax' && !own.call(refs, key)) errors.push('applicability has unknown key ' + key + '.');
    });
    ['yearMin','yearMax'].forEach(function (key) {
      if (scope[key] !== undefined && (typeof scope[key] !== 'number' ||
          !isFinite(scope[key]) || Math.floor(scope[key]) !== scope[key]))
        errors.push('applicability.' + key + ' must be a finite integer.');
    });
    if (scope.yearMin !== undefined && scope.yearMax !== undefined && scope.yearMin > scope.yearMax)
      errors.push('applicability yearMin must not exceed yearMax.');
    Object.keys(refs).forEach(function (key) {
      var list = scope[key], later = !!deferred && deferred.indexOf(key) >= 0;
      if (list === undefined) return;
      if (!Array.isArray(list) || !list.length) {
        errors.push('applicability.' + key + ' must be a nonempty list.');
        return;
      }
      var seen = Object.create(null);
      list.forEach(function (id) {
        if (typeof id !== 'string' || !later && !own.call(refs[key], id))
          errors.push('applicability.' + key + ' has unknown reference ' + String(id) + '.');
        else if (seen[id]) errors.push('applicability.' + key + ' has duplicate ' + id + '.');
        seen[id] = true;
      });
    });
    return errors;
  };

  /* New construction only. Read the target's declared resident identity and
     the payer's sovereign knowledge without normalizing or creating state. */
  FB.buildingApplicabilityStatus = function (state, pid, id, payer, definition) {
    var def = definition || FBDATA.buildings && FBDATA.buildings[id];
    function blocked(code, reason) { return { ready:false, code:code, reason:reason }; }
    if (!def) return blocked('unavailable', FB.T('This building is unavailable.'));
    if (def.applicability === undefined) return { ready:true, code:null, reason:'' };
    var scope = def.applicability;
    var pr = FB.world && FB.world.byId && FB.world.byId[pid];
    if (!scope || typeof scope !== 'object' || Array.isArray(scope) || !state || !pr || pr.wasteland)
      return blocked('context', FB.T('Construction context is unavailable.'));
    var year = state.date && state.date.year;
    if (scope.yearMin !== undefined || scope.yearMax !== undefined) {
      if (typeof year !== 'number' || !isFinite(year) || Math.floor(year) !== year)
        return blocked('context', FB.T('Construction context is unavailable.'));
      if (scope.yearMin !== undefined && year < scope.yearMin)
        return blocked('yearMin', FB.T('Construction is available from {year}.', { year:scope.yearMin }));
      if (scope.yearMax !== undefined && year > scope.yearMax)
        return blocked('yearMax', FB.T('Construction was available through {year}.', { year:scope.yearMax }));
    }
    if (scope.eras) {
      if (state.start && state.start.era !== undefined &&
          !Object.prototype.hasOwnProperty.call(FBDATA.eras, state.start.era))
        return blocked('context', FB.T('Construction context is unavailable.'));
      if (scope.eras.indexOf(FB.campaignEra(state)) < 0)
        return blocked('eras', FB.T('Construction is unavailable in this campaign era.'));
    }
    if (scope.countyIds && scope.countyIds.indexOf(pid) < 0)
      return blocked('countyIds', FB.T('Construction is unavailable in this county.'));
    if (scope.cultures) {
      var population = state.population && state.population.counties && state.population.counties[pid];
      var culture = population && population.identity ? population.identity.culture : pr.culture;
      if (!culture || !FB.cultureExists(culture, state))
        return blocked('context', FB.T('Construction context is unavailable.'));
      if (scope.cultures.indexOf(culture) < 0)
        return blocked('cultures', FB.T('Construction is unavailable for this county’s resident culture.'));
    }
    if (scope.traditions) {
      if (!state.player || !state.realms || !state.chars)
        return blocked('context', FB.T('Construction context is unavailable.'));
      var actor = FB.settlementActor(state, payer);
      var realmId = actor.kind === 'realm' ? actor.id : FB.settlementCountyHolder(state, pid);
      if (realmId === 'player' && !(state.realms && state.realms.player && state.realms.player.alive))
        realmId = FB.settlementCountyHolder(state, pid);
      var realm = realmId && state.realms && state.realms[realmId];
      if ((actor.kind !== 'realm' && actor.kind !== 'character') || !realm || !realm.alive ||
          actor.kind === 'character' &&
          (!state.chars[actor.id] || state.chars[actor.id].dead))
        return blocked('context', FB.T('Construction context is unavailable.'));
      var sovereign = FB.techRealmId(state, realmId);
      if (!state.realms[sovereign] || !state.realms[sovereign].alive)
        return blocked('context', FB.T('Construction context is unavailable.'));
      var learningCulture = FB.techCulture(state, sovereign);
      var explicit = state.realms[sovereign].techTraditions;
      if (!(Array.isArray(explicit) && explicit.length) &&
          (!learningCulture || !FB.cultureExists(learningCulture, state)))
        return blocked('context', FB.T('Construction context is unavailable.'));
      var traditions = FB.techTraditionsForRealm(state, sovereign);
      if (!traditions.length || traditions.some(function (tradition) {
        return !Object.prototype.hasOwnProperty.call(FBDATA.techTraditions, tradition);
      })) return blocked('context', FB.T('Construction context is unavailable.'));
      if (!traditions.some(function (tradition) { return scope.traditions.indexOf(tradition) >= 0; }))
        return blocked('traditions', FB.T('Construction is unavailable for the payer’s national learning traditions.'));
    }
    return { ready:true, code:null, reason:'' };
  };

  /* Optional ruler and county affinity of a building. cultures and faiths
     match through their parents. An id the running start does not declare
     must be a dated id ending in its year, such as hunnic_451; it never
     matches outside its start. rulerBonus is personal to the holder and
     countyBonus adds to the ordinary ongoing building fields. The numbers
     are the inclusive upper bounds of each supported field. */
  FB.BUILDING_AFFINITY_BONUS = {
    rulerBonus:{ piety:20, prestige:20, battle:0.5, edu:0.5, health:0.05 },
    countyBonus:{ tax:100, piety:20, research:2, levy:1000, retinue:1000, archers:1000,
      populationCapacity:1, populationFamineProtection:1, populationCrisisProtection:1,
      migrationAttraction:20 }
  };

  FB.buildingAffinityFaults = function (affinity) {
    var own = Object.prototype.hasOwnProperty, errors = [];
    if (!affinity || typeof affinity !== 'object' || Array.isArray(affinity))
      return ['affinity must be an object.'];
    Object.keys(affinity).forEach(function (key) {
      if (['cultures', 'faiths', 'rulerBonus', 'countyBonus'].indexOf(key) < 0)
        errors.push('affinity has unknown key ' + key + '.');
    });
    if (affinity.cultures === undefined && affinity.faiths === undefined)
      errors.push('affinity must list cultures, faiths or both.');
    [['cultures', FBDATA.cultures], ['faiths', FBDATA.religions]].forEach(function (row) {
      var key = row[0], table = row[1] || {}, list = affinity[key], seen = Object.create(null);
      if (list === undefined) return;
      if (!Array.isArray(list) || !list.length || list.length > 64) {
        errors.push('affinity.' + key + ' must be a list of 1 to 64 ids.');
        return;
      }
      list.forEach(function (id) {
        if (typeof id !== 'string' || !/^[a-z][a-z0-9_]{0,79}$/.test(id) ||
            !own.call(table, id) && !/_[0-9]{3,4}$/.test(id))
          errors.push('affinity.' + key + ' has unknown reference ' + String(id) + '.');
        else if (seen[id]) errors.push('affinity.' + key + ' has duplicate ' + id + '.');
        seen[id] = true;
      });
    });
    Object.keys(FB.BUILDING_AFFINITY_BONUS).forEach(function (key) {
      var bonus = affinity[key], limits = FB.BUILDING_AFFINITY_BONUS[key];
      if (!bonus || typeof bonus !== 'object' || Array.isArray(bonus)) {
        errors.push('affinity.' + key + ' must be an object.');
        return;
      }
      Object.keys(bonus).forEach(function (field) {
        var value = bonus[field];
        if (!own.call(limits, field)) errors.push('affinity.' + key + ' has unsupported field ' + field + '.');
        else if (typeof value !== 'number' || !isFinite(value) || value < 0 || value > limits[field])
          errors.push('affinity.' + key + '.' + field + ' must be a number from 0 to ' + limits[field] + '.');
      });
    });
    return errors;
  };

  /* Optional special effect of a building, one of four typed kinds. It works
     only while the building stands and is active (not idle, ruined or
     otherwise dormant), and each building type counts once for its holder.
       unit:       { kind, unitClass, men } adds men of an existing, unhired
                   unit class to the holder's host; the class keeps its own
                   era and technology rules.
       pilgrimage: { kind, faiths, goldPerVisitor, goldCap } makes the county
                   a pilgrimage destination for travellers of a listed faith
                   and pays its holder each season goldPerVisitor for every
                   living realm of a listed faith, at most goldCap.
       gathering:  { kind, form, title, text, choices } offers its holder a
                   yearly feast, games, rite or assembly with two or three
                   choices, each a label and optional gold, prestige and
                   piety changes.
       school:     { kind, edu } adds to the yearly education chance of the
                   holder's children and makes the county a study destination.
     The numbers are inclusive bounds; display text is a literal string or a
     faith-branch record with a default. */
  FB.BUILDING_SPECIAL_LIMITS = {
    unit:{ men:100 },
    pilgrimage:{ goldPerVisitor:2, goldCap:20 },
    gathering:{ gold:[-60, 30], prestige:[-20, 20], piety:[-20, 20], text:600 },
    school:{ edu:0.25 }
  };
  FB.BUILDING_SPECIAL_KINDS = ['unit', 'pilgrimage', 'gathering', 'school'];
  FB.BUILDING_GATHERING_FORMS = ['feast', 'games', 'rite', 'assembly'];

  FB.buildingSpecialFaults = function (special) {
    var own = Object.prototype.hasOwnProperty, errors = [], L = FB.BUILDING_SPECIAL_LIMITS;
    function plain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function exact(o, path, allowed) {
      Object.keys(o).forEach(function (key) {
        if (allowed.indexOf(key) < 0) errors.push(path + ' has unknown key ' + key + '.');
      });
    }
    function number(v, lo, hi, path, positive) {
      if (typeof v !== 'number' || !isFinite(v) || v < lo || v > hi || positive && v <= 0)
        errors.push(path + ' must be a number ' + (positive ? 'above ' : 'from ') + lo + ' to ' + hi + '.');
    }
    function displayText(v) {
      function line(t) { return typeof t === 'string' && t.trim().length > 0 && t.length <= L.gathering.text; }
      if (line(v)) return true;
      return plain(v) && line(v.default) && Object.keys(v).every(function (key) {
        return /^[a-z][a-z0-9_]{0,79}$/.test(key) && line(v[key]);
      });
    }
    if (!plain(special)) return ['special must be an object.'];
    if (FB.BUILDING_SPECIAL_KINDS.indexOf(special.kind) < 0)
      return ['special.kind must be one of ' + FB.BUILDING_SPECIAL_KINDS.join(', ') + '.'];
    if (special.kind === 'unit') {
      exact(special, 'special', ['kind', 'unitClass', 'men']);
      var unit = typeof special.unitClass === 'string' && own.call(FBDATA.unitClasses || {}, special.unitClass)
        ? FBDATA.unitClasses[special.unitClass] : null;
      if (!unit || !plain(unit)) errors.push('special.unitClass has unknown reference ' + String(special.unitClass) + '.');
      else if (unit.hired) errors.push('special.unitClass cannot be a hired company.');
      if (!Number.isSafeInteger(special.men) || special.men < 1 || special.men > L.unit.men)
        errors.push('special.men must be a whole number from 1 to ' + L.unit.men + '.');
    } else if (special.kind === 'pilgrimage') {
      exact(special, 'special', ['kind', 'faiths', 'goldPerVisitor', 'goldCap']);
      var list = special.faiths, seen = Object.create(null);
      if (!Array.isArray(list) || !list.length || list.length > 64) {
        errors.push('special.faiths must be a list of 1 to 64 ids.');
      } else {
        list.forEach(function (id) {
          if (typeof id !== 'string' || !/^[a-z][a-z0-9_]{0,79}$/.test(id) ||
              !own.call(FBDATA.religions || {}, id) && !/_[0-9]{3,4}$/.test(id))
            errors.push('special.faiths has unknown reference ' + String(id) + '.');
          else if (seen[id]) errors.push('special.faiths has duplicate ' + id + '.');
          seen[id] = true;
        });
      }
      number(special.goldPerVisitor, 0, L.pilgrimage.goldPerVisitor, 'special.goldPerVisitor', true);
      number(special.goldCap, 0, L.pilgrimage.goldCap, 'special.goldCap', true);
    } else if (special.kind === 'gathering') {
      exact(special, 'special', ['kind', 'form', 'title', 'text', 'choices']);
      if (FB.BUILDING_GATHERING_FORMS.indexOf(special.form) < 0)
        errors.push('special.form must be one of ' + FB.BUILDING_GATHERING_FORMS.join(', ') + '.');
      ['title', 'text'].forEach(function (key) {
        if (!displayText(special[key])) errors.push('special.' + key + ' must be display text of 1 to ' + L.gathering.text + ' characters.');
      });
      if (!Array.isArray(special.choices) || special.choices.length < 2 || special.choices.length > 3) {
        errors.push('special.choices must list two or three choices.');
      } else {
        special.choices.forEach(function (choice, i) {
          var path = 'special.choices.' + i;
          if (!plain(choice)) { errors.push(path + ' must be an object.'); return; }
          exact(choice, path, ['label', 'gold', 'prestige', 'piety']);
          if (!displayText(choice.label)) errors.push(path + '.label must be display text of 1 to ' + L.gathering.text + ' characters.');
          ['gold', 'prestige', 'piety'].forEach(function (key) {
            if (choice[key] !== undefined) number(choice[key], L.gathering[key][0], L.gathering[key][1], path + '.' + key);
          });
        });
      }
    } else {
      exact(special, 'special', ['kind', 'edu']);
      number(special.edu, 0, L.school.edu, 'special.edu', true);
    }
    return errors;
  };

  /* Optional one-of-a-kind landmark: the county that holds it, the
     settlement site within that county when it is known, and tierMin, the
     least rank (0 to 7) of whoever pays for it. County and site ids are
     checked for shape only, so a start whose map lacks them leaves the
     landmark unavailable there instead of failing validation. */
  FB.buildingLandmarkFaults = function (landmark, def) {
    var errors = [], top = (FB.station && FB.station.bandCount || 8) - 1;
    if (!landmark || typeof landmark !== 'object' || Array.isArray(landmark))
      return ['landmark must be an object.'];
    Object.keys(landmark).forEach(function (key) {
      if (key !== 'county' && key !== 'settlement' && key !== 'tierMin')
        errors.push('landmark has unknown key ' + key + '.');
    });
    if (typeof landmark.county !== 'string' || !/^[a-z0-9][a-z0-9_]{0,79}$/.test(landmark.county))
      errors.push('landmark.county must be a county id.');
    if (landmark.settlement !== undefined && (typeof landmark.settlement !== 'string' ||
        landmark.settlement.length > 80 || !/^[a-z0-9]+(_[a-z0-9]+)*$/.test(landmark.settlement)))
      errors.push('landmark.settlement must be a settlement site id.');
    if (typeof landmark.tierMin !== 'number' || !isFinite(landmark.tierMin) ||
        Math.floor(landmark.tierMin) !== landmark.tierMin || landmark.tierMin < 0 || landmark.tierMin > top)
      errors.push('landmark.tierMin must be an integer rank from 0 to ' + top + '.');
    var scope = def && def.applicability;
    if (scope && Array.isArray(scope.countyIds) && typeof landmark.county === 'string' &&
        scope.countyIds.indexOf(landmark.county) < 0)
      errors.push('landmark.county must be one of applicability.countyIds.');
    /* The annual realm pass raises aiBuildOrder buildings outside the shared
       realm transaction, which records a landmark's completion. */
    if (def && def.aiBuildOrder !== undefined)
      errors.push('landmark cannot declare aiBuildOrder.');
    return errors;
  };

  /* Records of one building across the world, standing and ruined alike.
     Reads saved records only; construction asks only in a landmark's own
     county, so the walk stays rare. */
  FB.buildingWorldCount = function (state, id) {
    var all = state && state.buildings, count = 0;
    if (!all || typeof all !== 'object') return 0;
    Object.keys(all).forEach(function (pid) {
      var rows = all[pid];
      if (!Array.isArray(rows)) return;
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        if ((typeof row === 'string' ? row : row && typeof row === 'object' ? row.id : null) === id) count++;
      }
    });
    return count;
  };

  /* Whose rank a landmark reads: the player's household, an AI realm's
     ruling rank, or a private lord's own station. */
  function landmarkRankSubject(state, actor) {
    if (!actor || !state.player) return null;
    if (actor.kind === 'realm' && actor.id === 'player' ||
        actor.kind === 'character' && actor.id === state.player.charId) return state.player;
    if (actor.kind === 'realm') {
      var realm = state.realms && state.realms[actor.id];
      if (!realm || !realm.alive) return null;
      var context = FB.station.context(realm, state);
      return { tier:FB.realmRank.tier(realm, state) || 0, formId:context.formId, era:context.era };
    }
    var c = actor.kind === 'character' && state.chars && state.chars[actor.id];
    return c && !c.dead ? FB.station.subject(c, state) : null;
  }

  function landmarkSiteSlot(pid, site) {
    var info = FB.world && FB.world.sitesByProv && FB.world.sitesByProv[pid];
    var list = info && info.list || [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].site === site) return i;
    return -1;
  }

  var LANDMARK_MATCH_ORDER = { both:3, holder:2, county:2, idle:1 };

  /* New construction of a landmark only: its own county and site, no other
     copy anywhere in the world (ruins included), the payer's rank and, with
     affinity, both a matching holder and matching county residents. slot is
     a settlement index, or null to ask for the county as a whole. Ordinary
     authority, technology, development, date and price checks stay with the
     shared construction gates. Pure: reads state and draws no numbers. */
  FB.buildingLandmarkStatus = function (state, pid, slot, id, payer, definition) {
    var def = definition || FBDATA.buildings && FBDATA.buildings[id], mark = def && def.landmark;
    function blocked(code, reason, match) {
      return { applies:true, ready:false, code:code, reason:reason, slot:null, match:match || null };
    }
    if (!mark) return { applies:false, ready:true, code:null, reason:'', slot:null, match:null };
    var exact = typeof slot === 'number' && isFinite(slot) && Math.floor(slot) === slot && slot >= 0;
    if (!state || !state.player || !state.chars || typeof mark !== 'object' ||
        slot !== null && slot !== undefined && !exact)
      return blocked('context', FB.T('Construction context is unavailable.'));
    var home = FB.world && FB.world.byId && FB.world.byId[mark.county];
    if (!home) return blocked('absent', FB.T('This landmark’s county is not on this map.'));
    if (pid !== mark.county) return blocked('county', FB.T('Only {province} can hold this landmark.', { province:home.name }));
    var site = exact ? slot : null;
    if (mark.settlement !== undefined) {
      var named = landmarkSiteSlot(pid, mark.settlement);
      if (named < 0) return blocked('absent', FB.T('This landmark’s settlement is not on this map.'));
      if (site !== null && site !== named || named >= FB.settlementVisibleCount(state, pid))
        return blocked('settlement', FB.T('This landmark can only stand in {settlement}.', {
          settlement:FB.settlementDisplayName(state, pid, named) }));
      site = named;
    }
    if (FB.buildingWorldCount(state, id) > 0)
      return blocked('copy', FB.T('This landmark already exists, standing or in ruins. Only one can exist in the world.'));
    var subject = landmarkRankSubject(state, FB.settlementActor(state, payer));
    if (!subject || !FB.station.reaches(subject, mark.tierMin, state))
      return blocked('rank', FB.T('Requires {rank} rank or higher.', {
        rank:state.chars[state.player.charId] ? FB.titleWordFor(state, mark.tierMin) : String(mark.tierMin) }));
    if (def.affinity) {
      var slots = [];
      if (site !== null) slots.push(site);
      else {
        var visible = FB.settlementVisibleCount(state, pid);
        for (var i = 0; i < visible; i++) {
          if (FB.settlementConstructionAuthority(state, pid, i, payer).direct) slots.push(i);
        }
        if (!slots.length) slots.push(0);
      }
      var best = null;
      slots.forEach(function (at) {
        var match = FB.buildingAffinityStatus(state, pid, at, id, def);
        if (!best || (LANDMARK_MATCH_ORDER[match.code] || 0) > (LANDMARK_MATCH_ORDER[best.code] || 0)) best = match;
      });
      if (!best.ruler || !best.county) {
        return blocked('affinity', best.code === 'holder'
          ? FB.T('A landmark needs both matches: its holder shares a listed culture or faith, but the county’s residents do not.')
          : best.code === 'county'
            ? FB.T('A landmark needs both matches: the county’s residents share a listed culture or faith, but its holder does not.')
            : FB.T('A landmark needs both its holder and the county’s residents to share a listed culture or faith.'),
        best.code);
      }
    }
    return { applies:true, ready:true, code:null, reason:'', slot:site, match:def.affinity ? 'both' : null };
  };

  /* ================= OPENING LANDMARKS =================
     openingLandmarks is an optional bookmark list of landmarks that already
     stand, or lie in ruins, when a campaign opens: exactly buildingId and a
     standing or ruined condition. The county comes from the building's own
     landmark field, and the settlement too when it names one; otherwise the
     landmark stands in the county's first settlement. The list is separate
     from openingInfrastructure: inferred capital forts and the existing setup
     order stay as they are, and a world that declares both may not name the
     same building in each. Like other bookmark fields it is read from the
     effective world, so a saved campaign keeps its own world revision. */
  var OPENING_LANDMARK_LIMIT = 256;

  function plainRecord(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function ownKey(o, key) {
    return !!o && Object.prototype.hasOwnProperty.call(o, key);
  }

  /* A county's ordered settlement entries as activation resolves them: its
     own list, otherwise its layout entry while it sits on its geography seed.
     Reads the definition and catalogue only. */
  function openingSiteEntries(definition, pr) {
    if (Array.isArray(pr.settlements)) return pr.settlements;
    if (pr._legacySettlementPresentation) return [];
    var geography = FB.geography(FB.bookmarkGeography(definition));
    if (!geography) return [];
    var layouts = FBDATA.settlementLayouts || {};
    var layoutId = definition.settlementLayout !== undefined ? definition.settlementLayout
      : ownKey(layouts, definition.id) ? definition.id : geography.defaultLayout;
    var layout = typeof layoutId === 'string' && ownKey(layouts, layoutId) ? layouts[layoutId] : null;
    var seed = (Array.isArray(geography.provinces) ? geography.provinces : []).filter(function (row) {
      return row && row.id === pr.id;
    })[0];
    if (!layout || !ownKey(layout, pr.id) || !Array.isArray(layout[pr.id]) || !seed ||
        pr.x !== undefined && pr.x !== seed.x || pr.y !== undefined && pr.y !== seed.y) return [];
    return layout[pr.id];
  }

  /* Pure validation of one effective world's list. A named settlement must
     be one of the county's curated sites, which every opening establishes. */
  FB.openingLandmarkFaults = function (definition) {
    var errors = [], declared = definition && definition.openingLandmarks;
    if (!plainRecord(definition) || declared === undefined) return errors;
    function fault(detail) { errors.push('openingLandmarks: ' + detail); }
    if (!Array.isArray(declared) || declared.length > OPENING_LANDMARK_LIMIT) {
      fault('must be a list of at most ' + OPENING_LANDMARK_LIMIT + ' records.');
      return errors;
    }
    var buildings = FBDATA.buildings || {}, provinces = Object.create(null);
    var seen = Object.create(null), inherited = Object.create(null), groups = Object.create(null);
    (Array.isArray(definition.provinces) ? definition.provinces : []).forEach(function (pr) {
      if (pr && typeof pr.id === 'string') provinces[pr.id] = pr;
    });
    function countGroup(countyId, def) {
      var group = def && def.constructionGroup;
      if (!plainRecord(group) || typeof countyId !== 'string') return true;
      var key = JSON.stringify([countyId, group.id]);
      groups[key] = (groups[key] || 0) + 1;
      return !(typeof group.maxCounty === 'number' && groups[key] > group.maxCounty);
    }
    var inventory = definition.openingInfrastructure;
    (plainRecord(inventory) && Array.isArray(inventory.placements) ? inventory.placements : [])
      .forEach(function (placement) {
        if (!plainRecord(placement) || typeof placement.buildingId !== 'string') return;
        inherited[placement.buildingId] = true;
        countGroup(placement.countyId, ownKey(buildings, placement.buildingId) && buildings[placement.buildingId]);
      });
    declared.forEach(function (entry, index) {
      var path = 'entry ' + index + ' ';
      if (!plainRecord(entry) || Object.keys(entry).some(function (key) {
        return key !== 'buildingId' && key !== 'condition';
      }) || typeof entry.buildingId !== 'string' || !entry.buildingId ||
          ['standing', 'ruined'].indexOf(entry.condition) < 0) {
        fault(path + 'requires exactly buildingId and a standing or ruined condition.');
        return;
      }
      var def = ownKey(buildings, entry.buildingId) ? buildings[entry.buildingId] : null;
      var mark = def && def.landmark;
      if (!def) { fault(path + 'has an unknown buildingId.'); return; }
      if (!plainRecord(mark) || typeof mark.county !== 'string') {
        fault(path + 'must name a landmark building.'); return;
      }
      if (seen[entry.buildingId]) {
        fault(path + 'repeats a landmark; only one can exist in the world.'); return;
      }
      seen[entry.buildingId] = true;
      if (inherited[entry.buildingId]) {
        fault(path + 'names a building that openingInfrastructure already places.'); return;
      }
      var pr = provinces[mark.county];
      if (!pr || pr.wasteland) {
        fault(path + 'names a landmark whose county is not an inhabited county of this world.'); return;
      }
      if (mark.settlement !== undefined) {
        var entries = openingSiteEntries(definition, pr);
        var curated = entries.filter(function (site) { return site && !site.fill; }).length;
        var slot = entries.findIndex(function (site) { return site && site.site === mark.settlement; });
        if (slot < 0 || slot >= curated || entries[slot].fill) {
          fault(path + 'names a landmark whose settlement is not a curated site of its county in this world.');
          return;
        }
      }
      if (!countGroup(mark.county, def)) fault(path + 'exceeds constructionGroup maxCounty in its county.');
    });
    return errors;
  };

  function openingLandmarkPlan(definition) {
    var out = { explicit:false, placements:[], errors:[] };
    if (!plainRecord(definition) || definition.openingLandmarks === undefined) return out;
    out.explicit = true;
    try { out.errors = FB.openingLandmarkFaults(definition); }
    catch (error) { out.errors = ['openingLandmarks: ' + error.message]; }
    if (out.errors.length) return out;
    out.placements = definition.openingLandmarks.map(function (entry) {
      var mark = FBDATA.buildings[entry.buildingId].landmark;
      var row = { countyId:mark.county, buildingId:entry.buildingId, condition:entry.condition };
      if (mark.settlement !== undefined) row.siteId = mark.settlement;
      return row;
    });
    return out;
  }

  /* {explicit, placements, errors}. A raw catalogue entry uses its default
     revision; a resolved world is read as it is. Every fault returns an
     empty list. Reads no campaign and draws no numbers. */
  FB.compileOpeningLandmarks = function (definition) {
    try {
      var world = definition;
      if (plainRecord(definition) && definition.revisions !== undefined) {
        var selected = definition.revision || 'baseline';
        world = FB.bookmarkRevisions(null, definition).filter(function (row) {
          return row && row.revision === selected;
        })[0] || null;
      }
      return openingLandmarkPlan(world);
    } catch (error) {
      return { explicit:plainRecord(definition) && definition.openingLandmarks !== undefined,
        placements:[], errors:['openingLandmarks: ' + error.message] };
    }
  };

  /* The strict optional saved marker: exactly version 1 and the campaign's
     bookmark and revision, whose effective world declares the list. */
  FB.validateOpeningLandmarkState = function (state) {
    var marker = state && state.openingLandmarkState;
    if (marker === undefined) return true;
    var start = state.start, definition = plainRecord(start) && start.id ? FB.campaignBookmark(state) : null;
    if (!plainRecord(marker) || Object.keys(marker).length !== 3 ||
        Object.keys(marker).some(function (key) {
          return ['version', 'bookmarkId', 'revision'].indexOf(key) < 0;
        }) || marker.version !== 1 ||
        typeof marker.bookmarkId !== 'string' || !marker.bookmarkId ||
        typeof marker.revision !== 'string' || !marker.revision || !definition ||
        marker.bookmarkId !== start.id || marker.revision !== start.revision ||
        !Array.isArray(definition.openingLandmarks)) {
      throw new Error(FB.T('Invalid v4 save field at {path}.', { path:'state.openingLandmarkState' }));
    }
    return true;
  };

  /* Fresh boot only, after rulers and settlements exist and before
     population, market and treasury setup. Adds ordinary building records
     with devGranted:0: no construction award, price, people or news. The
     marker stops a second run. Restore only validates the marker, so an
     older save without it gains nothing. */
  FB.initializeOpeningLandmarks = function (state) {
    if (!state) return false;
    if (state.openingLandmarkState !== undefined) {
      FB.validateOpeningLandmarkState(state);
      return false;
    }
    var definition = FB.campaignBookmark(state);
    if (!definition || definition.openingLandmarks === undefined) return false;
    var plan = openingLandmarkPlan(definition);
    if (plan.errors.length) throw new Error(plan.errors.join('\n'));
    function fail() {
      throw new Error(FB.T('Opening landmarks do not match the fresh world.'));
    }
    var world = FB.world;
    if (state.turn !== 0 || !plainRecord(state.start) || !state.start.revision ||
        !world || !world.byId || !world.sitesByProv ||
        (state.buildings !== undefined && !plainRecord(state.buildings)) ||
        !FB.activeBookmark || FB.activeBookmark.id !== state.start.id ||
        (FB.activeBookmark.revision || 'baseline') !== state.start.revision ||
        state.population || state.market || state.treasuryAccounting) fail();
    var original = state.buildings || {}, staged = Object.assign({}, original);
    plan.placements.forEach(function (placement) {
      var pid = placement.countyId, pr = world.byId[pid];
      var slot = placement.siteId === undefined ? 0 : landmarkSiteSlot(pid, placement.siteId);
      if (!pr || pr.wasteland || !world.sitesByProv[pid] || slot < 0 ||
          slot >= FB.settlementVisibleCount(state, pid) ||
          FB.buildingWorldCount(state, placement.buildingId) > 0) fail();
      var record = { s:slot, id:placement.buildingId, devGranted:0 };
      if (placement.condition === 'ruined') record.ruined = true;
      if (!ownKey(staged, pid)) staged[pid] = [];
      else if (!Array.isArray(staged[pid])) fail();
      else if (staged[pid] === original[pid]) staged[pid] = staged[pid].slice();
      staged[pid].push(record);
    });
    // Publish the records and the marker together, after every check.
    state.buildings = staged;
    state.openingLandmarkState = { version:1, bookmarkId:state.start.id, revision:state.start.revision };
    FB.invalidateFortIndex();
    if (FB.marketWorldDirty) FB.marketWorldDirty();
    if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
    return true;
  };

  /* Every bookmark and world revision check reviews its own list. A raw
     catalogue entry with revisions is reviewed once per resolved revision. */
  var validateBookmarkWithoutLandmarks = FB.validateBookmark;
  if (typeof validateBookmarkWithoutLandmarks === 'function') {
    FB.validateBookmark = function (definition, resolvedRevision, storyContext, worldOnly) {
      var errors = validateBookmarkWithoutLandmarks(definition, resolvedRevision, storyContext, worldOnly);
      if (!plainRecord(definition) || definition.openingLandmarks === undefined ||
          definition.revisions !== undefined && !resolvedRevision) return errors;
      var label = definition.id ? definition.id : '?';
      return errors.concat(openingLandmarkPlan(definition).errors.map(function (error) {
        return 'Bookmark ' + label + ': ' + error;
      }));
    };
  }

  /* Validation errors for a buildings table (an empty list when valid).
     requireRole: shipped data must declare every role explicitly. */
  FB.validateBuildingData = function (table, requireRole) {
    var errors = [];
    var forts = [];
    var scopeRefs = null;
    var groups = Object.create(null);
    for (var id in table || {}) {
      if (!Object.prototype.hasOwnProperty.call(table, id)) continue;
      var def = table[id];
      if (!def || typeof def !== 'object' || Array.isArray(def)) {
        errors.push('Building ' + id + ' must be an object.');
        continue;
      }
      if (def.role !== undefined &&
          (typeof def.role !== 'string' || !FB.BUILDING_ROLES[def.role])) {
        errors.push('Building ' + id + ' has unknown role ' + def.role + '.');
      } else if (def.role === undefined && requireRole) {
        errors.push('Building ' + id + ' needs a role.');
      }
      var role = typeof def.role === 'string' && def.role ? def.role
        : (def.fort ? 'fortification' : 'unassigned');
      if ((role === 'fortification') !== !!def.fort) {
        errors.push('Building ' + id + ' must set fort exactly when its role is fortification.');
      }
      if (role === 'fortification') forts.push(id);
      if (def.aiBuildOrder !== undefined &&
          (typeof def.aiBuildOrder !== 'number' || !isFinite(def.aiBuildOrder))) {
        errors.push('Building ' + id + ' aiBuildOrder must be a finite number.');
      }
      if (def.settlementDraw !== undefined && typeof def.settlementDraw !== 'boolean') {
        errors.push('Building ' + id + ' settlementDraw must be true or false.');
      }
      if (def.applicability !== undefined) {
        if (!scopeRefs) scopeRefs = FB.applicabilityReferences();
        FB.applicabilityFaults(def.applicability, scopeRefs).forEach(function (error) {
          errors.push('Building ' + id + ' ' + error);
        });
      }
      if (def.affinity !== undefined) {
        if (role === 'fortification') errors.push('Building ' + id + ' affinity cannot apply to the fortification.');
        else FB.buildingAffinityFaults(def.affinity).forEach(function (error) {
          errors.push('Building ' + id + ' ' + error);
        });
      }
      if (def.special !== undefined) {
        if (role === 'fortification') errors.push('Building ' + id + ' special cannot apply to the fortification.');
        else FB.buildingSpecialFaults(def.special).forEach(function (error) {
          errors.push('Building ' + id + ' ' + error);
        });
      }
      if (def.landmark !== undefined) {
        if (role === 'fortification') errors.push('Building ' + id + ' landmark cannot apply to the fortification.');
        else FB.buildingLandmarkFaults(def.landmark, def).forEach(function (error) {
          errors.push('Building ' + id + ' ' + error);
        });
      }
      if (def.constructionGroup !== undefined) {
        var group = def.constructionGroup;
        if (!group || typeof group !== 'object' || Array.isArray(group) ||
            !Object.prototype.hasOwnProperty.call(group, 'id') ||
            !Object.prototype.hasOwnProperty.call(group, 'maxCounty') ||
            Object.keys(group).some(function (key) { return key !== 'id' && key !== 'maxCounty'; }) ||
            typeof group.id !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(group.id) ||
            group.id === '__proto__' || group.id === 'constructor' || group.id === 'prototype' ||
            typeof group.maxCounty !== 'number' || !isFinite(group.maxCounty) ||
            Math.floor(group.maxCounty) !== group.maxCounty || group.maxCounty < 1 || group.maxCounty > 2048) {
          errors.push('Building ' + id + ' constructionGroup needs a safe id and integer maxCounty from 1 to 2048, with no other fields.');
        } else if (groups[group.id] !== undefined && groups[group.id] !== group.maxCounty) {
          errors.push('Building ' + id + ' constructionGroup disagrees on maxCounty for ' + group.id + '.');
        } else {
          groups[group.id] = group.maxCounty;
        }
      }
    }
    if (forts.length !== 1) {
      errors.push('Exactly one building must have the fortification role; found ' +
        (forts.length ? forts.join(', ') : 'none') + '.');
    }
    if (FB.buildingOperations) errors = errors.concat(FB.buildingOperations.catalogFaults({buildings:table,
      buildingOperationProfiles:FBDATA.buildingOperationProfiles,productionGoods:FBDATA.productionGoods}));
    if (FB.buildingInstitutionCatalogFaults) errors = errors.concat(FB.buildingInstitutionCatalogFaults({
      buildings:table, buildingInstitutionProfiles:FBDATA.buildingInstitutionProfiles
    }));
    return errors;
  };

  FB.fortLevelName = function (state, level, viewer) {
    var def = levelDef(level);
    if (!def) return '';
    return FB.dataText
      ? FB.dataText(state, viewer || (state && state.player && state.player.charId),
          'fort', String(level), def, 'name', {})
      : def.name;
  };

  function rawBuildings(state, pid) {
    return state && state.buildings && state.buildings[pid] || [];
  }

  function rebuildIndex(state) {
    var next = { byCounty:{}, countyForts:{}, bySite:{}, forts:[], projects:[] };
    var buildings = state && state.buildings || {};
    var fortId = FB.fortificationBuildingId();
    for (var pid in buildings) {
      if (!Object.prototype.hasOwnProperty.call(buildings, pid)) continue;
      var list = buildings[pid];
      if (!Array.isArray(list)) continue;
      for (var i = 0; i < list.length; i++) {
        var record = list[i];
        if (!record || typeof record !== 'object' || record.id !== fortId) continue;
        var indexed = { pid:pid, record:record };
        next.forts.push(indexed);
        (next.countyForts[pid] || (next.countyForts[pid] = [])).push(indexed);
        next.bySite[pid + ':' + (record.s | 0)] = record;
        if (!record.ruined && !next.byCounty[pid]) next.byCounty[pid] = record;
        if (!record.ruined && record.targetLevel) next.projects.push(indexed);
      }
    }
    cacheState = state;
    cacheBuildings = buildings;
    cache = next;
    return next;
  }

  function indexOf(state) {
    if (cacheState !== state || cacheBuildings !== (state && state.buildings) || !cache) {
      return rebuildIndex(state);
    }
    return cache;
  }

  /* Fort mutations go through this file, so keep the live index current in
     place. In particular, annual AI construction must not invalidate and
     rescan every county once per holder. */
  function syncIndexedRecord(state, pid, record, newRecord, newProject) {
    var current = indexOf(state), projectIndex = -1;
    if (newRecord) {
      var indexed = { pid:pid, record:record };
      current.forts.push(indexed);
      (current.countyForts[pid] || (current.countyForts[pid] = [])).push(indexed);
    }
    current.bySite[pid + ':' + (record.s | 0)] = record;
    if (!record.ruined) current.byCounty[pid] = record;
    else if (current.byCounty[pid] === record) delete current.byCounty[pid];
    if (!record.ruined && record.targetLevel && newProject) {
      current.projects.push({ pid:pid, record:record });
    } else if (record.ruined || !record.targetLevel) {
      for (var i = 0; i < current.projects.length; i++) {
        if (current.projects[i].record === record) { projectIndex = i; break; }
      }
      if (projectIndex >= 0) current.projects.splice(projectIndex, 1);
    }
    if (FB.invalidateBuildingIndex) FB.invalidateBuildingIndex(state, pid);
  }

  FB.invalidateFortIndex = function () {
    cacheState = null;
    cacheBuildings = null;
    cache = null;
    if (FB.invalidateBuildingIndex) FB.invalidateBuildingIndex();
  };

  FB.rebuildFortIndex = function (state) {
    if (FB.invalidateBuildingIndex) FB.invalidateBuildingIndex(state);
    return rebuildIndex(state);
  };

  FB.fortAt = function (state, pid, includeRuined) {
    var current = indexOf(state).byCounty[pid] || null;
    if (current || !includeRuined) return current;
    var list = rawBuildings(state, pid);
    var fortId = FB.fortificationBuildingId();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && typeof list[i] === 'object' && list[i].id === fortId) {
        return list[i];
      }
    }
    return null;
  };

  FB.fortAtSettlement = function (state, pid, settlement, includeRuined) {
    var current = indexOf(state).bySite[pid + ':' + (settlement | 0)] || null;
    return current && (!current.ruined || includeRuined) ? current : null;
  };

  FB.fortList = function (state) {
    return indexOf(state).forts.slice();
  };

  function playerHolds(state, pid) {
    return !!(state && state.player &&
      ((state.holder && state.holder[pid]) || (state.owner && state.owner[pid])) === 'player');
  }

  function siteExists(pid, settlement) {
    var info = FB.world && FB.world.sitesByProv && FB.world.sitesByProv[pid];
    return !!(info && info.list && info.list[settlement]);
  }

  function highestSupportedLevel(state, realmId) {
    var levels = config().levels;
    var best = 0;
    for (var level = 1; level <= 4; level++) {
      var def = levels[level];
      if (!def || !FB.techRequirementMet ||
          !FB.techRequirementMet(state, def.requiresTech, realmId)) break;
      best = level;
    }
    return best;
  }

  FB.fortHighestSupportedLevel = highestSupportedLevel;

  function normalizeRecord(state, pid, record) {
    var changed = false;
    if (!isFinite(Number(record.s)) || Number(record.s) < 0) {
      record.s = 0;
      changed = true;
    } else {
      var settlement = Math.floor(Number(record.s));
      if (settlement !== record.s) changed = true;
      record.s = settlement;
    }
    var legacy = record.level === undefined;
    var level = legacy ? (config().legacyLevel || 3) : Math.floor(Number(record.level));
    if (!isFinite(level)) level = 0;
    level = Math.max(0, Math.min(4, level));
    if (record.level !== level) {
      record.level = level;
      changed = true;
    }
    if (record.targetLevel !== undefined) {
      var target = Math.floor(Number(record.targetLevel));
      if (!isFinite(target) || target < 1 || target > 4 || target <= level ||
          !isFinite(Number(record.completeTurn))) {
        delete record.targetLevel;
        delete record.completeTurn;
        changed = true;
      } else {
        if (record.targetLevel !== target) changed = true;
        record.targetLevel = target;
        if (!record.fortProfileProject) record.completeTurn = Math.max(Number(state.turn) || 0,
          Math.floor(Number(record.completeTurn)));
      }
    }
    if (legacy && !record.ruined && playerHolds(state, pid) &&
        record.maintenanceGraceUntil === undefined) {
      record.maintenanceGraceUntil = (Number(state.turn) || 0) +
        (config().legacyGraceSeasons || 4) * 90;
      changed = true;
    }
    return changed;
  }

  function seedAiSeats(state) {
    if (state.openingInfrastructureState !== undefined) return false;
    if (state.fortMigration) return false;
    var changed = false;
    var ids = Object.keys(state.realms || {}).sort();
    for (var i = 0; i < ids.length; i++) {
      var rid = ids[i];
      var realm = state.realms[rid];
      if (rid === 'player' || !realm || !realm.alive || !FB.realmRank.isDucal(realm, state) ||
          !realm.capital || playerHolds(state, realm.capital) ||
          FB.fortAt(state, realm.capital, true)) continue;
      var level = highestSupportedLevel(state, rid);
      if (!level || !siteExists(realm.capital, 0)) continue;
      state.buildings[realm.capital] = state.buildings[realm.capital] || [];
      var fort = { s:0, id:FB.fortificationBuildingId(), level:level };
      state.buildings[realm.capital].push(fort);
      syncIndexedRecord(state, realm.capital, fort, true, false);
      changed = true;
    }
    state.fortMigration = 1;
    return changed;
  }

  /* Save repair is deterministic and RNG-neutral. Bare building ids are
     normalized with the same head-settlement rule as FB.builtIn. Legacy
     walls become Stone Castles; only player-held legacy records receive the
     four-season old-rate maintenance grace. */
  FB.repairForts = function (state) {
    if (!state) return;
    FB.validateOpeningInfrastructureState(state);
    state.buildings = state.buildings || {};
    var changed = false;
    var fortId = FB.fortificationBuildingId();
    for (var pid in state.buildings) {
      if (!Object.prototype.hasOwnProperty.call(state.buildings, pid) ||
          !Array.isArray(state.buildings[pid])) continue;
      var list = state.buildings[pid];
      for (var i = 0; i < list.length; i++) {
        if (typeof list[i] === 'string') {
          list[i] = { s:0, id:list[i] };
          changed = true;
        }
        if (list[i] && list[i].id === fortId && normalizeRecord(state, pid, list[i])) {
          changed = true;
        }
      }
    }
    if (changed) FB.invalidateFortIndex();
    seedAiSeats(state);
    rebuildIndex(state);
  };

  function projectStatus(state, pid, settlement, targetLevel, options) {
    options = options || {};
    var result = {
      ok:false, pid:pid, settlement:settlement | 0, targetLevel:targetLevel || 0,
      currentLevel:0, cost:0, seasons:0, completeTurn:null,
      missingTech:[], reason:'unavailable'
    };
    if (!state || !siteExists(pid, result.settlement)) {
      result.reason = 'settlement';
      return result;
    }
    var realmId = options.realm || 'player';
    if (FB.homeAuthority && !FB.homeAuthority.quote(state, realmId, 'spend', {provinceId:pid}).allowed) {
      result.reason = 'home_authority'; return result;
    }
    if (realmId === 'player') {
      if (!playerHolds(state, pid)) { result.reason = 'ownership'; return result; }
      if (!state.player || !FB.station.isLanded(state.player, state)) { result.reason = 'rank'; return result; }
    } else {
      var directHolder = state.holder && state.holder[pid] || state.owner[pid];
      if (directHolder !== realmId) { result.reason = 'ownership'; return result; }
    }
    if (!options.contestedChecked && FB.fortCountyContested &&
        FB.fortCountyContested(state, pid, realmId)) {
      result.reason = 'contested';
      return result;
    }
    var fort = FB.fortAt(state, pid);
    var ruins = FB.fortAtSettlement(state, pid, result.settlement, true);
    var repairing = options.repair === true;
    var priorProfile = (fort || ruins) && (fort || ruins).buildingProfile;
    var profileId = options.profileId === undefined && priorProfile ? priorProfile.id : options.profileId;
    if (priorProfile && profileId !== priorProfile.id) { result.reason = 'profile'; return result; }
    if (!repairing && profileId != null && !(FB.fortProfiles && FB.fortProfiles.get(profileId))) {
      result.profileStatus = FB.buildingProfiles.status(state,pid,result.settlement,FB.fortificationBuildingId(),profileId,realmId);
      if (!result.profileStatus.ready) { result.reason = 'profile'; return result; }
    }
    if (profileId != null) result.profileId = profileId;
    var materialProfile = FB.fortProfiles && FB.fortProfiles.get(profileId);
    var occupied = (state.buildings[pid] || []).filter(function (r) { return r && FB.isFortificationBuilding(r.id); });
    if (materialProfile || occupied.some(function (r) { return r.buildingProfile && FB.fortProfiles.get(r.buildingProfile.id); })) {
      if (occupied.length > 1 || occupied.length && occupied[0].s !== result.settlement) { result.reason = 'other_settlement'; return result; }
      if (occupied.length && !priorProfile) { result.reason = 'profile'; return result; }
    }
    if (repairing && (!ruins || !ruins.ruined || fort)) {
      result.reason = fort ? 'other_settlement' : 'ruins'; return result;
    }
    if (ruins && ruins.ruined && !repairing) { result.reason = 'ruins'; return result; }
    if (fort) {
      result.currentLevel = Number(fort.level) || 0;
      if (fort.s !== result.settlement) { result.reason = 'other_settlement'; return result; }
      if (fort.targetLevel) { result.reason = 'active_project'; return result; }
    }
    if (!repairing) {
      var applicability = FB.buildingApplicabilityStatus(state, pid, FB.fortificationBuildingId(), realmId);
      if (!applicability.ready) {
        result.reason = 'applicability';
        result.applicability = applicability;
        return result;
      }
    }
    if (!fort && !repairing && FB.buildingConstructionGroupStatus) {
      var groupStatus = FB.buildingConstructionGroupStatus(state, pid, FB.fortificationBuildingId());
      if (!groupStatus.ok) { result.reason = 'construction_group'; return result; }
    }
    var expected = repairing ? Math.max(1, Math.min(4,
      Math.floor(Number(ruins.ruinedLevel || ruins.level) || 1))) : fort ? result.currentLevel + 1 : 1;
    result.targetLevel = targetLevel || expected;
    if (result.targetLevel !== expected || result.targetLevel > 4) {
      result.reason = result.currentLevel >= 4 ? 'maximum' : 'sequential';
      return result;
    }
    var def = levelDef(result.targetLevel);
    if (!def) { result.reason = 'maximum'; return result; }
    var baseCost = def.cost * (repairing ? 0.5 : 1);
    result.cost = realmId === 'player' && FB.marketCostQuote ?
      FB.marketCostQuote(state, baseCost,
        { materials:0.80, transport:0.15, wares:0.05 }, pid, 'up') : baseCost;
    result.seasons = def.seasons;
    result.completeTurn = (Number(state.turn) || 0) + def.seasons * 90;
    var requirements = def.requiresTech;
    if (materialProfile) {
      result.profileStatus = FB.fortProfiles.status(state,pid,result.settlement,profileId,result.targetLevel,realmId,repairing);
      requirements = result.profileStatus.requirements || [];
      if (!result.profileStatus.ready) {
        result.missingTech = result.profileStatus.missingTech;
        result.reason = result.missingTech.length ? 'technology' : 'profile'; return result;
      }
    }
    for (var i = 0; i < requirements.length; i++) {
      if (!repairing && (!FB.hasTech || !FB.hasTech(state, requirements[i], realmId))) {
        result.missingTech.push(requirements[i]);
      }
    }
    if (result.missingTech.length) { result.reason = 'technology'; return result; }
    if (realmId === 'player' && FB.treasuryPlayerWorksFunds(state) < result.cost) {
      result.reason = 'gold';
      return result;
    }
    result.ok = true;
    result.reason = null;
    return result;
  }

  FB.fortProjectStatus = projectStatus;

  FB.canStartFortProject = function (state, pid, settlement, targetLevel, options) {
    return projectStatus(state, pid, settlement, targetLevel, options).ok;
  };

  FB.startFortProject = function (state, pid, settlement, targetLevel, options) {
    options = options || {};
    var status = projectStatus(state, pid, settlement, targetLevel, options);
    if (!status.ok) return false;
    var realmId = options.realm || 'player';
    if (FB.fortProfiles && FB.fortProfiles.get(status.profileId) &&
        !FB.fortProfiles.authorized(state,pid,settlement | 0,status.targetLevel,realmId,options.repair === true)) {
      return FB.fortProfiles.commit(state,FB.fortProfiles.quote(state,{countyId:pid,settlement:settlement | 0,
        profileId:status.profileId,targetLevel:status.targetLevel,realmId:realmId,repair:options.repair === true}));
    }
    var fort = options.repair ? FB.fortAtSettlement(state, pid, settlement, true) : FB.fortAt(state, pid);
    var newRecord = !fort;
    if (realmId === 'player' && !FB.treasuryPlayerWorksSpend(state,status.cost)) return false;
    if (!fort) {
      state.buildings[pid] = state.buildings[pid] || [];
      fort = { s:settlement | 0, id:FB.fortificationBuildingId(), level:0 };
      state.buildings[pid].push(fort);
    }
    if (!fort.buildingProfile && status.profileId) FB.buildingProfiles.attach(fort, status.profileId);
    fort.targetLevel = status.targetLevel;
    fort.completeTurn = status.completeTurn;
    if (options.repair) {
      if (FB.fortProfiles && FB.fortProfiles.get(status.profileId)) fort.ruinedLevel = status.targetLevel;
      fort.level = 0; fort.repairing = true;
    }
    if (FB.fortProfiles) FB.fortProfiles.attachProject(state,fort,realmId,options.repair,status.cost);
    delete fort.ruined;
    syncIndexedRecord(state, pid, fort, newRecord, true);
    if (FB.reconcileSettlementCommunities) {
      FB.reconcileSettlementCommunities(state, pid);
    }
    if (realmId === 'player') {
      var site = FB.world.sitesByProv[pid].list[settlement | 0];
      FB.news(state, FB.msg('news.fort.project_started',
        '🏰 Work begins on {fort} at {settlement}, {province}.', {
          fort:FB.dataParam('fort', String(status.targetLevel)),
          settlement:site ? site.name : FB.world.byId[pid].name,
          province:FB.world.byId[pid].name
        }));
    }
    if (FB.map) FB.map.request();
    return fort;
  };

  FB.demolishFort = function (state, pid, settlement) {
    if (!playerHolds(state, pid)) return false;
    var building = FBDATA.buildings[FB.fortificationBuildingId()];
    var grouped = !!(building && building.constructionGroup);
    var fort = FB.fortAtSettlement(state, pid, settlement, grouped);
    if (!fort) return false;
    if (grouped) {
      var list = rawBuildings(state, pid), at = list.indexOf(fort);
      if (at < 0) return false;
      list.splice(at, 1);
      FB.invalidateFortIndex();
      if (FB.reconcileSettlementCommunities) FB.reconcileSettlementCommunities(state, pid);
      if (FB.map) FB.map.request();
      return true;
    }
    fort.ruinedLevel = Math.max(1, fort.level ||
      (fort.repairing ? fort.targetLevel : 0) || fort.ruinedLevel || 1);
    fort.ruined = true;
    fort.level = 0;
    delete fort.targetLevel;
    delete fort.completeTurn;
    delete fort.maintenanceGraceUntil;
    delete fort.fortProfileProject;
    delete fort.repairing;
    syncIndexedRecord(state, pid, fort);
    if (FB.reconcileSettlementCommunities) {
      FB.reconcileSettlementCommunities(state, pid);
    }
    if (FB.map) FB.map.request();
    return true;
  };

  /* Only active projects are visited daily; no county or realm scan sits on
     the daily path. The previous tier remains active during an upgrade. */
  FB.fortificationDay = function (state) {
    if (!state) return 0;
    var projects = indexOf(state).projects.slice();
    var completed = 0;
    for (var i = 0; i < projects.length; i++) {
      var item = projects[i], fort = item.record;
      if (fort.ruined || !fort.targetLevel || fort.completeTurn > state.turn) continue;
      var target = fort.targetLevel;
      var def = levelDef(target);
      var repairing = fort.repairing === true;
      fort.level = target;
      delete fort.targetLevel;
      delete fort.completeTurn;
      delete fort.maintenanceGraceUntil;
      delete fort.fortProfileProject;
      delete fort.repairing;
      delete fort.ruinedLevel;
      if (FB.invalidateBuildingIndex) {
        FB.invalidateBuildingIndex(state, item.pid);
      }
      if (FB.reconcileSettlementCommunities) {
        FB.reconcileSettlementCommunities(state, item.pid);
      }
      completed++;
      if (playerHolds(state, item.pid) && def) {
        if (!repairing) state.player.prestige += def.prestige;
        FB.news(state, FB.msg('news.fort.completed',
          '🏰 {fort} is completed in {province}; its defenses command the road.', {
            fort:FB.dataParam('fort', String(target)),
            province:FB.world.byId[item.pid] ? FB.world.byId[item.pid].name : item.pid
          }));
      }
    }
    if (completed) {
      var current = indexOf(state);
      current.projects = current.projects.filter(function (item) {
        return !item.record.ruined && !!item.record.targetLevel;
      });
      var armies = state.armies || [];
      for (var armyIndex = 0; armyIndex < armies.length; armyIndex++) {
        var army = armies[armyIndex];
        if (!FB.fortBlocksArmy(state, army.at, army)) continue;
        army.path = [];
        army.goal = null;
        army.moveLeft = 0;
      }
      if (FB.map) FB.map.request();
    }
    return completed;
  };

  FB.fortUpkeep = function (state) {
    var total = 0;
    var forts = indexOf(state).forts;
    for (var i = 0; i < forts.length; i++) {
      var item = forts[i], fort = item.record;
      if (fort.ruined || !fort.level || !playerHolds(state, item.pid)) continue;
      if (fort.maintenanceGraceUntil !== undefined &&
          state.turn <= fort.maintenanceGraceUntil) {
        total += config().legacyUpkeep || 1;
      } else {
        total += levelDef(fort.level).upkeep;
      }
    }
    return total;
  };

  FB.fortGarrisonBurden = function (state, subject, recruitmentRealm, recruitment) {
    var total = 0;
    var index = indexOf(state), forts = index.forts;
    if (recruitment && recruitment.counties && subject === recruitmentRealm && subject !== 'player') {
      forts = [];
      for (var c = 0; c < recruitment.counties.length; c++) {
        var county = index.countyForts[recruitment.counties[c]] || [];
        for (var f = 0; f < county.length; f++) forts.push(county[f]);
      }
    }
    for (var i = 0; i < forts.length; i++) {
      var item = forts[i], fort = item.record;
      if (fort.ruined || !fort.level) continue;
      var include = false;
      if (!subject || subject === 'player') include = playerHolds(state, item.pid);
      else if (state.realms && state.realms[subject]) {
        include = ((state.holder && state.holder[item.pid]) ||
          state.owner[item.pid]) === subject;
      } else include = item.pid === subject;
      if (!include) continue;
      // Recruitment restrictions matter only for forts charged to this holder.
      // Checking every foreign fort first multiplied campaign scans per muster.
      if (recruitmentRealm && FB.recruitmentCountyBlocked) {
        if (recruitment && recruitment.blocked.indexOf(item.pid) >= 0) continue;
        if ((!recruitment || recruitment.eligible.indexOf(item.pid) < 0) &&
            FB.recruitmentCountyBlocked(state, recruitmentRealm, item.pid)) continue;
      }
      total += levelDef(fort.level).garrison;
    }
    return total;
  };

  function resolveArmyTopRealm(state, realmId) {
    if (!state || !realmId) return null;
    if (realmId === 'player') {
      if (state.realms && state.realms.player && state.realms.player.alive && state.realms.player.liege) {
        return FB.topRealm(state, state.realms.player.liege);
      }
      if (state.player && state.player.liege) {
        return FB.topRealm(state, state.player.liege);
      }
      if (FB.playerRealmId) return FB.playerRealmId(state);
      return (state.owner && state.player && state.owner[state.player.provinceId]) || 'player';
    }
    return FB.topRealm ? FB.topRealm(state, realmId) : realmId;
  }

  function controllerHostile(state, army, controller, relations) {
    if (!relations || !relations.hostile) return !!(FB.armiesHostile && FB.armiesHostile(state, army, { realm:controller }));
    if (!Object.prototype.hasOwnProperty.call(relations.hostile, controller)) {
      relations.hostile[controller] = !!(FB.armiesHostile && FB.armiesHostile(state, army, { realm:controller }));
      if (FB.game && FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Paths: controller hostility builds');
    } else if (FB.game && FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Paths: controller hostility hits');
    return relations.hostile[controller];
  }
  function realmFriendlyTo(state, realmId, controller, relations) {
    if (!controller || realmId === controller) return true;
    if (controllerHostile(state, { realm:realmId }, controller, relations)) return false;
    if (state.greatHolyWar && state.greatHolyWar.phase === 'active' && FB.greatHolyWarCamp) {
      var camp = FB.greatHolyWarCamp(state, realmId);
      if (camp && camp === FB.greatHolyWarCamp(state, controller)) return true;
    }
    var topA = resolveArmyTopRealm(state, realmId);
    var topB = FB.topRealm ? FB.topRealm(state, controller) : controller;
    if (topA && topB && topA === topB) return true;
    if (topA === controller || topB === realmId) return true;
    if (state.realms && state.realms[controller]) {
      var cur = state.realms[controller];
      var guard = 0;
      while (cur && guard++ < 20) {
        if (cur.liege === realmId || (realmId === 'player' && cur.liege === 'player')) return true;
        cur = state.realms[cur.liege];
      }
    }
    if (relations && relations.allies) return relations.allies[realmId] === controller || !!(topA && topB && relations.allies[topA] === topB);
    return !!(FB.areAllied && (FB.areAllied(state, realmId, controller) || (topA && topB && FB.areAllied(state, topA, topB))));
  }

  FB.armyFriendlyProvince = function (state, army, pid, relations) {
    if (!state || !army || !pid) return false;
    function friendlyController(controller) {
      if (!relations) return realmFriendlyTo(state, army.realm, controller);
      if (!Object.prototype.hasOwnProperty.call(relations.friendly, controller)) {
        relations.friendly[controller] = realmFriendlyTo(state, army.realm, controller, relations);
      }
      return relations.friendly[controller];
    }
    if (army.realm === 'player' && playerHolds(state, pid)) return true;
    var holder = state.holder && state.holder[pid];
    if (holder === army.realm) return true;
    if (holder && friendlyController(holder)) return true;
    var owner = state.owner && state.owner[pid];
    if (owner && friendlyController(owner)) return true;
    return false;
  };

  function holyWarFortControl(state, army, pid) {
    var campaign = state.greatHolyWar;
    if (!campaign || campaign.phase !== 'active' ||
        !campaign.occupations || !campaign.occupations[pid] ||
        !FB.greatHolyWarCamp) return null;
    var camp = FB.greatHolyWarCamp(state, army.realm);
    if (!camp) return null;
    var occupation = campaign.occupations[pid];
    var controllingCamp = occupation.occupied ? 'attackers' : 'defenders';
    return camp === controllingCamp;
  }

  FB.fortBlocksArmy = function (state, pid, army, relations) {
    if (!FB.armiesHostile || !FB.armiesHostile.militaryCacheSafe || (army && army.rebellionId)) relations = null;
    var fort = FB.fortAt(state, pid);
    if (!fort || fort.ruined || !fort.level || !army) return false;
    var holyWarControl = holyWarFortControl(state, army, pid);
    if (holyWarControl !== null) return !holyWarControl;
    if (FB.armyFriendlyProvince(state, army, pid, relations)) return false;
    // Neutral passage applies to ordinary campaigns too. Military occupation
    // control above still takes precedence over the county's legal owner.
    if (!controllerHostile(state, army, (state.holder || {})[pid], relations) &&
        !controllerHostile(state, army, (state.owner || {})[pid], relations)) return false;
    return true;
  };

  FB.fortPinnedStatus = function (state, army) {
    if (!army || !FB.fortBlocksArmy(state, army.at, army)) return null;
    var fort = FB.fortAt(state, army.at), def = levelDef(fort.level);
    return {
      pid:army.at, fort:fort, level:fort.level,
      name:FB.fortLevelName(state, fort.level),
      retreat:army.from || null,
      minimum:def.garrison * (config().garrisonStrengthRatio || 3),
      shortage:Math.max(0,
        def.garrison * (config().garrisonStrengthRatio || 3) - (army.men || 0))
    };
  };

  FB.fortBattleBonus = function (state, pid, army) {
    var fort = FB.fortAt(state, pid);
    if (!fort || !fort.level || fort.ruined ||
        (army && FB.fortBlocksArmy(state, pid, army))) return 0;
    return levelDef(fort.level).defense;
  };

  function totalMen(hosts) {
    var total = 0;
    for (var i = 0; i < (hosts || []).length; i++) {
      total += Math.max(0, Number(hosts[i] && hosts[i].men) || 0);
    }
    return total;
  }

  FB.fortSiegeStatus = function (state, pid, siege, hosts) {
    siege = siege || {};
    var fort = FB.fortAt(state, pid);
    var level = siege.fortLevel !== undefined
      ? Math.max(0, Math.min(4, Number(siege.fortLevel) || 0))
      : (fort && !fort.ruined ? Number(fort.level) || 0 : 0);
    var def = levelDef(level);
    var garrison = def ? def.garrison : 0;
    var delay = def ? Math.max(0, Number(def.siegeDelay) || 0) : 0;
    var minimum = garrison * (config().garrisonStrengthRatio || 3);
    var present = Array.isArray(hosts) ? totalMen(hosts) :
      Math.max(0, Number(hosts && hosts.men) || Number(hosts) || 0);
    var progress = Math.max(0, Number(siege.progress) || 0);
    var required = (config().baseSiegeSteps || 3) + delay;
    return {
      pid:pid, fort:fort, level:level, delay:delay,
      name:def ? FB.fortLevelName(state, level) : null,
      garrison:garrison, minimum:minimum, present:present,
      shortage:Math.max(0, minimum - present),
      attrition:def ? Math.ceil(garrison *
        (config().seasonalAttritionRate || 0.15)) : 0,
      progress:progress, required:required, breached:progress >= required,
      canProgress:!level || present >= minimum
    };
  };

  function lossTotals() {
    var totals = { total:0 };
    var ids = FB.unitClassIds ? FB.unitClassIds() : [];
    for (var i = 0; i < ids.length; i++) totals[ids[i]] = 0;
    return totals;
  }

  function mergeLosses(total, losses) {
    for (var key in losses) {
      if (key in total) total[key] += Number(losses[key]) || 0;
    }
  }

  function applyProportionalLosses(state, hosts, casualties) {
    var losses = lossTotals();
    hosts = (hosts || []).filter(function (host) { return host && host.men > 0; });
    var men = totalMen(hosts);
    casualties = Math.min(men, Math.max(0, Math.round(casualties || 0)));
    if (!casualties || !men) return losses;
    var allocations = [], assigned = 0;
    for (var i = 0; i < hosts.length; i++) {
      var exact = casualties * hosts[i].men / men;
      var amount = Math.floor(exact);
      assigned += amount;
      allocations.push({ host:hosts[i], amount:amount, fraction:exact - amount,
        key:String(hosts[i].realm || '') + ':' + String(hosts[i].id || '') });
    }
    allocations.sort(function (a, b) {
      return b.fraction - a.fraction || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    });
    for (i = 0; assigned < casualties; i++, assigned++) {
      allocations[i % allocations.length].amount++;
    }
    for (i = 0; i < allocations.length; i++) {
      var hostLosses = FB.applyHostLosses
        ? FB.applyHostLosses(allocations[i].host, allocations[i].amount, state)
        : { total:0 };
      mergeLosses(losses, hostLosses);
      if (FB.noteCohortLosses) {
        FB.noteCohortLosses(state, allocations[i].host.realm, hostLosses);
      }
      if (allocations[i].host.realm === 'player' &&
          FB.notePlayerWarTroopLosses) {
        FB.notePlayerWarTroopLosses(state, hostLosses);
      }
      if (allocations[i].host.men <= 0 && FB.disbandArmy) {
        state.armyDown = state.armyDown || {};
        state.armyDown[allocations[i].host.realm] = state.turn;
        FB.disbandArmy(state, allocations[i].host);
      }
    }
    return losses;
  }

  /* Shared ordinary/AI siege pulse. `record` remains the caller's compact
     serializable object; key options let legacy numeric siege fields coexist
     with the new tier snapshot. */
  FB.advanceFortSiegePulse = function (state, pid, record, options) {
    options = options || {};
    var progressKey = options.progressKey || 'progress';
    var levelKey = options.levelKey || 'fortLevel';
    var hosts = options.hosts || [];
    if (record[levelKey] === undefined) {
      var active = FB.fortAt(state, pid);
      record[levelKey] = active && !active.ruined ? Number(active.level) || 0 : 0;
    }
    var probe = { fortLevel:record[levelKey], progress:record[progressKey] || 0 };
    var status = FB.fortSiegeStatus(state, pid, probe, hosts);
    if (options.contested || !status.canProgress) {
      status.stalled = options.contested ? 'contested' : 'shortage';
      return status;
    }
    var equipment = 0;
    if (FB.siegeSupport) {
      FB.siegeSupport.runAI(state, hosts);
      equipment = FB.siegeSupport.pulse(state, pid, record, hosts);
    }
    var losses = status.attrition
      ? applyProportionalLosses(state, hosts, status.attrition) : lossTotals();
    record[progressKey] = (Number(record[progressKey]) || 0) +
      (options.progressAmount === undefined ? 1 : options.progressAmount) + equipment;
    record.lastSiegeTurn = state.turn;
    if (options.playerCampaign && status.level && FB.adjustWarStrength) {
      FB.adjustWarStrength(state, -(config().campaignStrengthLoss || 0.05), {
        source:'fort_siege_attrition', condition:'thin_ranks', troopLosses:losses
      });
    }
    status = FB.fortSiegeStatus(state, pid, {
      fortLevel:record[levelKey], progress:record[progressKey]
    }, hosts);
    status.losses = losses;
    status.stalled = null;
    return status;
  };

  FB.fortCountyContested = function (state, pid, realmId) {
    var armies = state.armies || [];
    var friendlyRealm = realmId === 'player' ? 'player' :
      (FB.topRealm ? FB.topRealm(state, realmId) : realmId);
    var friendly = { realm:friendlyRealm };
    for (var i = 0; i < armies.length; i++) {
      if (armies[i].at !== pid) continue;
      if (FB.armiesHostile && FB.armiesHostile(state, armies[i], friendly)) return true;
    }
    var campaign = state.greatHolyWar;
    var occupation = campaign && campaign.occupations && campaign.occupations[pid];
    return !!(occupation && (occupation.progress || occupation.occupied));
  };

  function foreignFrontier(state, pid, rid) {
    var ownTop = FB.topRealm ? FB.topRealm(state, rid) : rid;
    var adj = FB.world.adj[pid] || {};
    for (var nb in adj) {
      var other = state.owner[nb];
      if (other && other !== ownTop) return true;
    }
    return false;
  }

  function nextAiTier(state, rid, pid) {
    var fort = FB.fortAt(state, pid);
    if (fort && fort.targetLevel) return 0;
    if (!FB.buildingApplicabilityStatus(state, pid, FB.fortificationBuildingId(), rid).ready) return 0;
    if (!fort && FB.buildingConstructionGroupStatus &&
        !FB.buildingConstructionGroupStatus(state, pid, FB.fortificationBuildingId()).ok) return 0;
    var next = fort ? (Number(fort.level) || 0) + 1 : 1;
    var highest = highestSupportedLevel(state, rid);
    return next <= highest ? next : 0;
  }

  function levelUpkeep(level) {
    var def = level > 0 ? levelDef(level) : null;
    return def ? Number(def.upkeep) || 0 : 0;
  }

  function addedFortUpkeep(state, pid, target) {
    var fort = FB.fortAt(state, pid);
    return levelUpkeep(target) - levelUpkeep(fort ? Number(fort.level) || 0 : 0);
  }

  /* Annual disrepair for an insolvent AI holder: each standing fort may lose
     one tier, least important first (interior, then frontier, then capital;
     lower development first), until the shed upkeep covers last season's
     civilian deficit. A Ringwork that decays is gone. Unfinished projects
     and contested counties are left alone. */
  function decayAiForts(state, rid, realm, counties, contested, year) {
    if (realm.fortDecayYear === year) return 0;
    realm.fortDecayYear = year;
    var deficit = -FB.treasuryCivilianNet(state, rid);
    var forts = [];
    for (var i = 0; i < counties.length; i++) {
      var pid = counties[i], fort = FB.fortAt(state, pid);
      if (!fort || fort.targetLevel || !(Number(fort.level) > 0) || contested[pid]) continue;
      forts.push({ pid:pid, fort:fort,
        priority:pid === realm.capital ? 0 : (foreignFrontier(state, pid, rid) ? 1 : 2),
        development:Number(state.dev[pid]) || 0 });
    }
    forts.sort(function (a, b) {
      return b.priority - a.priority || a.development - b.development ||
        (a.pid < b.pid ? -1 : a.pid > b.pid ? 1 : 0);
    });
    var shed = 0, decayed = 0;
    for (i = 0; i < forts.length && shed < deficit; i++) {
      var item = forts[i], level = Number(item.fort.level) || 0;
      shed += levelUpkeep(level) - levelUpkeep(level - 1);
      decayed++;
      delete item.fort.maintenanceGraceUntil;
      if (level > 1) {
        item.fort.level = level - 1;
        syncIndexedRecord(state, item.pid, item.fort);
      } else {
        var list = state.buildings[item.pid] || [];
        var at = list.indexOf(item.fort);
        if (at >= 0) list.splice(at, 1);
        FB.invalidateFortIndex();
      }
      if (FB.reconcileSettlementCommunities) FB.reconcileSettlementCommunities(state, item.pid);
    }
    if (decayed && FB.map) FB.map.request();
    return decayed;
  }

  /* One annual O(realms + counties) pass accumulates works and builds one
     stable-priority project per living AI holder at most. */
  FB.fortAIYear = function (state) {
    var held = {}, directDevelopment = {}, contested = {};
    var materialEnabled = FB.fortProfiles && Object.keys(FBDATA.fortProfiles).length > 0;
    var ids = Object.keys(state.realms || {}).sort();
    var year = Number(state.date && state.date.year) || 0;
    for (var i = 0; i < ids.length; i++) held[ids[i]] = [];
    for (var pid in state.dev) {
      if (!Object.prototype.hasOwnProperty.call(state.dev, pid)) continue;
      var holder = state.holder && state.holder[pid] || state.owner[pid];
      var realm = state.realms[holder];
      if (!realm || !realm.alive || holder === 'player') continue;
      if (!held[holder]) held[holder] = [];
      held[holder].push(pid);
      directDevelopment[holder] = (directDevelopment[holder] || 0) +
        Math.max(0, Number(state.dev[pid]) || 0);
    }
    /* Keep the yearly pass idempotent. A repaired save or diagnostic caller
       may invoke the world-year seam twice, but a holder earns its directly
       held development only once for that calendar year. */
    for (i = 0; i < ids.length; i++) {
      var accrualId = ids[i], accrualRealm = state.realms[accrualId];
      if (accrualId === 'player' || !accrualRealm || !accrualRealm.alive ||
          !directDevelopment[accrualId] || accrualRealm.fortWorksYear === year) continue;
      accrualRealm.fortWorks = Math.min(config().aiWorksCap || 400,
        (Number(accrualRealm.fortWorks) || 0) + directDevelopment[accrualId]);
      accrualRealm.fortWorksYear = year;
    }
    var armies = state.armies || [];
    for (i = 0; i < armies.length; i++) {
      var armyPid = armies[i].at;
      var armyHolder = state.holder && state.holder[armyPid] || state.owner[armyPid];
      var armyController = !armyHolder ? null : armyHolder === 'player' ? 'player' :
        (FB.topRealm ? FB.topRealm(state, armyHolder) : armyHolder);
      if (armyController && FB.armiesHostile &&
          FB.armiesHostile(state, armies[i], { realm:armyController })) {
        contested[armyPid] = true;
      }
    }
    var campaign = state.greatHolyWar;
    var occupations = campaign && campaign.occupations || {};
    for (pid in occupations) {
      if (occupations[pid] &&
          (occupations[pid].progress || occupations[pid].occupied)) {
        contested[pid] = true;
      }
    }
    for (i = 0; i < ids.length; i++) {
      var rid = ids[i], r = state.realms[rid];
      if (rid === 'player' || !r || !r.alive) continue;
      /* Works are free labor, but every completed tier charges seasonal
         upkeep. An indebted realm in recurring deficit lets walls decay
         instead of raising more. */
      if (FB.treasuryInsolvent && FB.treasuryInsolvent(state, rid)) {
        decayAiForts(state, rid, r, held[rid] || [], contested, year);
        continue;
      }
      if (r.fortProjectYear === year) continue;
      var policy = FB.aiDecisions.resolve(state,rid,'investment');
      var projection = FB.aiDecisions.report(policy,[],FB.aiDecisions.inputs(state,rid));
      var preference = projection.parameters, candidates = [];
      var counties = held[rid] || [];
      for (var j = 0; j < counties.length; j++) {
        pid = counties[j];
        if (contested[pid] || FB.playerDirectlyHoldsCounty && FB.playerDirectlyHoldsCounty(state,pid)) continue;
        var materialQuote = materialEnabled && FB.fortProfiles.aiQuote(state,rid,pid);
        var retained = materialEnabled && FB.fortAt(state,pid,true);
        var materialIdentity = retained && retained.buildingProfile && FB.fortProfiles.get(retained.buildingProfile.id);
        var target = materialQuote ? materialQuote.targetLevel : materialIdentity ? 0 : nextAiTier(state, rid, pid);
        if (!target) continue;
        var def = levelDef(target);
        if ((Number(r.fortWorks) || 0) < def.work) continue;
        if (FB.treasuryUpkeepAffordable &&
            !FB.treasuryUpkeepAffordable(state, rid, addedFortUpkeep(state, pid, target))) continue;
        var existingFort = FB.fortAt(state,pid), settlement = existingFort ? existingFort.s : 0;
        if (!materialQuote && !projectStatus(state,pid,settlement,target,{realm:rid,ai:true,contestedChecked:true}).ok) continue;
        var prior = existingFort && levelDef(existingFort.level) || {};
        // Rank only the incremental defenses. A material repair restores the
        // real ruined tier; the ordinary work transaction remains its owner.
        var benefits = {role:'fortification',upkeep:def.upkeep-(prior.upkeep || 0),
          defense:def.defense-(prior.defense || 0),garrison:def.garrison-(prior.garrison || 0),
          siegeDelay:def.siegeDelay-(prior.siegeDelay || 0)};
        var frontier = foreignFrontier(state,pid,rid);
        var candidate = {
          pid:pid, target:target, work:def.work, materialQuote:materialQuote,
          priority:pid === r.capital ? preference.capitalPriority :
            (frontier ? preference.frontierPriority : preference.interiorPriority),
          development:(Number(state.dev[pid]) || 0)*preference.fortDevelopmentWeight,
          score:FB.aiDecisions.investmentDelta(state,rid,benefits,def.work,policy,preference,projection),
          facts:{capitalPriority:pid === r.capital ? 0 : 1,development:Number(state.dev[pid]) || 0,
            buildOrder:0,cost:def.work,upkeep:benefits.upkeep,
            benefit:benefits.defense+benefits.garrison+benefits.siegeDelay,frontier:frontier ? 1 : 0}
        };
        candidate.facts.score = candidate.score;
        candidates.push(candidate);
      }
      candidates.sort(function (a,b) {
        return b.score-a.score || a.priority-b.priority || b.development-a.development ||
          (a.pid < b.pid ? -1 : a.pid > b.pid ? 1 : 0);
      });
      if (policy.definition.mode !== 'first') {
        var order = FB.aiDecisions.orderCandidates(state,rid,'investment',candidates.map(function (c) {
          return {id:c.pid,eligible:true,facts:c.facts};
        }));
        var byId = Object.create(null);
        candidates.forEach(function (c) { byId[c.pid] = c; });
        candidates = order.map(function (id) { return byId[id]; });
      }
      var chosen = candidates[0];
      if (!chosen) continue;
      var existing = FB.fortAt(state, chosen.pid);
      var settlement = existing ? existing.s : 0;
      if (chosen.materialQuote) {
        FB.fortProfiles.commit(state,chosen.materialQuote);
        continue;
      }
      if (FB.startFortProject(state, chosen.pid, settlement, chosen.target,
          { realm:rid, ai:true, contestedChecked:true })) {
        r.fortWorks -= chosen.work;
        r.fortProjectYear = year;
      }
    }
  };

  FB.advanceAIYearlyFortSiege = function (state, war, pid, besiegerRealm) {
    war.fortSieges = war.fortSieges || {};
    var siege = war.fortSieges[pid] = war.fortSieges[pid] || { progress:0 };
    /* any of the besieger's hosts standing on the fort presses the siege —
       a detachment's work counts, not only the main body's */
    var besiegers = [];
    var hosts = FB.hostsOf ? FB.hostsOf(state, besiegerRealm) : [];
    for (var h = 0; h < hosts.length; h++) {
      if (hosts[h].at === pid && FB.fortBlocksArmy(state, pid, hosts[h])) {
        besiegers.push(hosts[h]);
      }
    }
    besiegers.sort(function (a, b) { return b.men - a.men; });
    var host = besiegers.length ? besiegers[0]
      : (FB.hostOf ? FB.hostOf(state, besiegerRealm) : null);
    if (!host || host.at !== pid || !FB.fortBlocksArmy(state, pid, host)) {
      return FB.fortSiegeStatus(state, pid, siege, host ? [host] : []);
    }
    var contested = false;
    var here = FB.armiesAt ? FB.armiesAt(state, pid) : [];
    for (var i = 0; i < here.length; i++) {
      if (here[i] !== host && FB.armiesHostile(state, host, here[i])) {
        contested = true;
        break;
      }
    }
    var status = null;
    for (i = 0; i < 4; i++) {
      status = FB.advanceFortSiegePulse(state, pid, siege, {
        hosts:besiegers, contested:contested,
        progressAmount:1 + (FB.techBonus ? FB.techBonus(state, 'siege', besiegerRealm) * 3 : 0)
      });
      if (status.stalled || status.breached || host.men <= 0) break;
    }
    if (status && status.breached) siege.breached = true;
    return status;
  };

  FB.decayAIYearlyFortSieges = function (war, activePid) {
    if (!war || !war.fortSieges) return;
    for (var pid in war.fortSieges) {
      if (pid === activePid || !war.fortSieges[pid]) continue;
      war.fortSieges[pid].progress = Math.max(0,
        (Number(war.fortSieges[pid].progress) || 0) - 4);
    }
  };

  FB.fortBadgeDescriptor = function (state, pid, settlement) {
    var fort = FB.fortAtSettlement(state, pid, settlement, false);
    if (!fort) return null;
    return {
      level:Number(fort.level) || 0,
      marks:(Number(fort.level) || Number(fort.targetLevel) || 1),
      constructing:!!fort.targetLevel,
      targetLevel:Number(fort.targetLevel) || null
    };
  };

  /* Shape and repeated marks carry the badge without depending on color.
     Construction is a crossed diagonal in the badge corner. */
  FB.renderFortBadge = function (ctx, state, site, x, y, half, dpr) {
    var badge = FB.fortBadgeDescriptor(state, site.pid, site.index);
    if (!badge) return;
    var size = 5.5 * dpr;
    var bx = x + (half || 4 * dpr) * 0.72;
    var by = y - (half || 4 * dpr) * 0.72;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bx - size, by - size * 0.7);
    ctx.lineTo(bx + size, by - size * 0.7);
    ctx.lineTo(bx + size * 0.78, by + size * 0.45);
    ctx.lineTo(bx, by + size);
    ctx.lineTo(bx - size * 0.78, by + size * 0.45);
    ctx.closePath();
    ctx.fillStyle = 'rgba(24,18,10,0.9)';
    ctx.fill();
    ctx.strokeStyle = '#f5df9a';
    ctx.lineWidth = Math.max(1, dpr);
    ctx.stroke();
    ctx.fillStyle = '#f5df9a';
    var gap = size * 1.2 / Math.max(1, badge.marks - 1);
    for (var i = 0; i < badge.marks; i++) {
      var mx = badge.marks === 1 ? bx : bx - size * 0.6 + gap * i;
      ctx.beginPath();
      ctx.rect(mx - 0.65 * dpr, by - 1.4 * dpr, 1.3 * dpr, 3.4 * dpr);
      ctx.fill();
    }
    if (badge.constructing) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, 1.2 * dpr);
      ctx.beginPath();
      ctx.moveTo(bx + size * 0.35, by - size * 0.95);
      ctx.lineTo(bx + size * 0.95, by - size * 0.35);
      ctx.moveTo(bx + size * 0.95, by - size * 0.95);
      ctx.lineTo(bx + size * 0.35, by - size * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  };
})();
