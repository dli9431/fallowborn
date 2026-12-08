/* Optional systems: registry default -> era -> government -> faith -> culture ->
   bookmark. FBDATA.systemFollows says whose faith and culture a system reads.
   Queries are read-only, consume no RNG, and never stamp derived answers in saves. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var S = FB.systems = {};
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function text(value) { return typeof value === 'string' && !!value; }
  function known(id) { return typeof id === 'string' && own(FBDATA.systems, id); }
  function requireId(id) {
    if (!known(id)) throw new Error('Unknown system ' + String(id) + '.');
  }
  S.ids = function () { return Object.keys(FBDATA.systems || {}); };
  /* Bound dues belong to the county's people, so the ruler's government form
     does not close them. The era, the county and the start date still can. */
  FB.tenureEnabled = function (state) {
    return S.ids().some(function (id) {
      return !!FBDATA.systems[id].tenure && (FB.systemEnabled(state, id) ||
        FB.systemEnabled(state, id, { localCustom:true }));
    });
  };
  S.estateTenureDefinition = function (ids) {
    var id = (ids || S.ids()).find(function (id) {
      var def = FBDATA.systems[id];
      return def && def.tenure && def.tenure.estatePossessor;
    });
    return id ? FBDATA.systems[id] : null;
  };
  FB.colonateRules = function () {
    var def = S.estateTenureDefinition();
    return def && def.tenure;
  };
  FB.colonateEnabled = function (state) {
    var def = S.estateTenureDefinition();
    return !!def && FB.systemEnabled(state, def.id);
  };
  FB.colonateReleaseRoute = function (route) {
    var rules = FB.colonateRules();
    return rules && rules.releaseRoutes.find(function (row) { return row.id === route; });
  };
  FB.colonateReviewDeed = function () {
    var rules = FB.colonateRules();
    return rules && FBDATA.deeds.find(function (row) { return row.id === rules.reviewDeedId; });
  };
  S.ordinationEnabled = function (state) {
    return S.ids().some(function (id) {
      return FBDATA.systems[id].providesOrdination && FB.systemEnabled(state, id);
    });
  };
  S.known = known;

  /* Whose faith and culture a system reads (FBDATA.systemFollows): the person
     asked about, the ruler of the realm they live under, or the people of
     their county. A ruler answers for their own realm, the same realm the
     government rule reads. A system without an entry reads the person. */
  var SUBJECTS = { person:{}, ruler:{ court:true }, county:{ home:true } };
  S.follows = function (id) {
    return own(FBDATA.systemFollows, id) ? FBDATA.systemFollows[id] : null;
  };
  S.subject = function (id) { return SUBJECTS[S.follows(id)] || SUBJECTS.person; };
  S.followsFaults = function (table) {
    if (!plain(table)) return [FB.T('systemFollows must be an object.')];
    return Object.keys(table).filter(function (id) {
      return !known(id) || !text(table[id]) || !own(SUBJECTS, table[id]);
    }).map(function (id) {
      return known(id) ? FB.T('System {id} must follow person, ruler or county.', { id:id }) :
        FB.T('Unknown system {id}.', { id:id });
    });
  };

  /* Boolean maps remain supported for inherited faith definitions. Other
     layers may use the same map or {enable:[ids], disable:[ids]}. */
  S.validateLayer = function (layer, owner) {
    if (layer === undefined || layer === null) return [];
    var errors = [];
    function fault(text) { errors.push(FB.T('{owner}: {problem}', { owner:owner, problem:text })); }
    if (!plain(layer)) { fault(FB.T('systems must be an object.')); return errors; }
    var seen = {};
    for (var key in layer) if (own(layer, key)) {
      if (key === 'enable' || key === 'disable') {
        if (!Array.isArray(layer[key])) { fault(FB.T('systems.{list} must be a list.', { list:key })); continue; }
        for (var i = 0; i < layer[key].length; i++) {
          var id = layer[key][i];
          if (!known(id)) fault(FB.T('Unknown system {id}.', { id:String(id) }));
          else if (seen[id]) fault(FB.T('System {id} is declared more than once.', { id:id }));
          else seen[id] = true;
        }
      } else {
        if (!known(key)) fault(FB.T('Unknown system {id}.', { id:key }));
        else if (typeof layer[key] !== 'boolean') fault(FB.T('System {id} must be a boolean.', { id:key }));
        if (seen[key]) fault(FB.T('System {id} is declared more than once.', { id:key }));
        seen[key] = true;
      }
    }
    return errors;
  };
  function override(layer, id, previous) {
    if (!plain(layer)) return previous;
    if (own(layer, id) && typeof layer[id] === 'boolean') return layer[id];
    if (Array.isArray(layer.enable) && layer.enable.indexOf(id) >= 0) return true;
    if (Array.isArray(layer.disable) && layer.disable.indexOf(id) >= 0) return false;
    return previous;
  }
  /* Authoring uses declared scopes before characters or politics exist. Without
     a culture argument this asks whether the date can offer the system at all,
     so any culture that enables it counts. Pass null for no culture. */
  S.enabledForBookmark = function (bm, id, faith, government, culture) {
    if (!known(id) || !plain(FBDATA.systems[id])) return false;
    var eraId = FB.bookmarkEra(bm), era = FBDATA.eras[eraId];
    var form = FBDATA.governmentForms[government || era && era.defaultGovernment];
    var rel = faith && FB.faithExists(faith, null) ? FB.religionOf(faith, null) : null;
    var value = override(era && era.systems, id, FBDATA.systems[id].defaultEnabled);
    value = override(form && form.systems, id, value);
    value = override(rel && rel.systems, id, value);
    value = culture === undefined ? value === true || cultureEnables(null, id) :
      override(cultureLayer(culture, null), id, value);
    if (id === 'great_holy_wars' && typeof bm.greatHolyWars === 'boolean') value = bm.greatHolyWars;
    return override(bm.systems, id, value) === true;
  };
  function cultureLayer(culture, state) {
    return culture && FB.cultureExists(culture, state) ? FB.cultureOf(culture, state).systems : null;
  }
  S.layerMap = function (layer) {
    var out = {};
    S.ids().forEach(function (id) {
      var value = override(layer, id, null);
      if (value !== null) out[id] = value;
    });
    return out;
  };
  function bookmark(state, context) {
    if (context && context.bookmark) return context.bookmark;
    var start = state && state.start;
    return start && start.id !== undefined && FB.bookmark ? FB.campaignBookmark(state) : FB.activeBookmark;
  }
  /* The people of a county. Before a campaign exists the opening map answers. */
  function openingCounty(pid) { return FB.world && FB.world.byId && FB.world.byId[pid] || {}; }
  function homeFaith(state, pid) {
    return state && state.population ? FB.countyReligion(state, pid) : openingCounty(pid).religion;
  }
  function homeCulture(state, pid) {
    return state && state.population ? FB.countyCulture(state, pid) : openingCounty(pid).culture;
  }
  /* The ruler's own culture. A realm has no separate official culture. */
  FB.realmCultureId = function (state, rid) {
    var r = state && state.realms && state.realms[rid];
    if (!r) return null;
    var line = r.succession, member = line && line.members && line.members[line.rulerMemberId];
    var c = state.chars && state.chars[rid === 'player' ? state.player.charId : member && member.charId];
    return c && c.culture || r.ruler && r.ruler.culture || r.culture || null;
  };
  function homeOf(state, c, realm) {
    if (!c) return realm && realm.capital || null;
    if (!state || !state.player) return null;
    return c.id === state.player.charId ? state.player.provinceId : FB.characterResidence(state, c);
  }
  /* A court that is changing its religion (js/court_change.js) may keep the old
     one for system id a while longer. */
  function courtFaith(state, rid, id) {
    return id && state.courtChanges && FB.courtChanges.systemFaith(state, rid, id) || FB.realmReligionId(state, rid);
  }
  function scope(state, context, subject, id) {
    context = context || {};
    subject = subject || SUBJECTS.person;
    var explicit = context.character !== undefined || context.realm !== undefined || context.faith !== undefined ||
      context.culture !== undefined || context.province !== undefined;
    var c = context.character;
    if (typeof c === 'string') c = state && state.chars && state.chars[c];
    if (!explicit) c = state && state.player && state.chars && state.chars[state.player.charId];
    var rid = context.realm;
    if (plain(rid)) rid = rid.id;
    if (!rid && c && state) {
      rid = state.player && c.id === state.player.charId
        ? state.realms && state.realms.player && state.realms.player.alive ? 'player' : state.player.liege
        : FB.realmIdForRulerCharacter ? FB.realmIdForRulerCharacter(state, c) : null;
      if (!rid) {
        var pid = FB.characterResidence ? FB.characterResidence(state, c) : null;
        rid = pid && (state.holder && state.holder[pid] || state.owner && state.owner[pid]);
      }
    } else if (!rid && context.province && state) {
      rid = state.holder && state.holder[context.province] || state.owner && state.owner[context.province];
    }
    var realm = rid && state && state.realms && state.realms[rid];
    var home = subject.home ? context.province || homeOf(state, c, realm) : null;
    var faith = context.faith;
    if (faith === undefined) {
      faith = home ? homeFaith(state, home) : subject.court && realm ? courtFaith(state, rid, id) : null;
      if (!faith) faith = c ? c.religion : realm && realm.religion;
      if (!faith && state && rid && FB.realmReligionId) faith = FB.realmReligionId(state, rid);
    }
    // No bundled culture switches a system, so most worlds skip this lookup.
    var culture = null;
    if ((c || realm || home || context.culture) && FB.culturesWithSystems(state).length) {
      culture = context.culture;
      if (culture === undefined) {
        culture = home ? homeCulture(state, home) : subject.court && realm ? FB.realmCultureId(state, rid) : null;
        if (!culture) culture = c ? c.culture : realm ? FB.realmCultureId(state, rid) : null;
      }
    }
    var formId = state && rid && FB.political && FB.political.governmentFormId
      ? FB.political.governmentFormId(state, { kind:'realm', id:rid }) : null;
    return { faith:faith, culture:culture, character:c, realm:rid || null,
      government:formId || state && state.start && state.start.defaultGovernment };
  }
  /* A bound household keeps the terms it lives under until it is freed, so a
     change of faith, culture or county never hides its dues or its way out. */
  function tenureStands(state, id, c) {
    var p = state && state.player, tenure = p && p.tenure;
    if (!tenure || tenure.status !== 'active' || !c || c.id !== p.charId || !FB.station.isSerf(p, state)) return false;
    var arch = (FBDATA.tenureArchetypes || {})[tenure.archetypeId];
    return !!arch && (arch.systems || [arch.system]).concat(arch.alsoUnder || []).indexOf(id) >= 0;
  }
  function cultureEnables(state, id) {
    return FB.culturesWithSystems(state).some(function (culture) {
      return override(cultureLayer(culture, state), id, null) === true;
    });
  }
  function faithEnables(state, id) {
    return Object.keys(FBDATA.religions || {}).concat(Object.keys(state && state.faiths || {})).some(function (faith) {
      return FB.faithExists(faith, state) && override(FB.religionOf(faith, state).systems, id, null) === true;
    });
  }
  /* context names a character, realm, province, faith or culture; without one
     of those the protagonist answers. An explicit faith or culture answers for
     itself. standing:true asks about an office, charter or contract already
     made: a faith or culture may close a system to new ones, never end those.
     localCustom:true leaves out the ruler's government form. */
  FB.systemEnabled = function (state, id, context) {
    requireId(id);
    var def = FBDATA.systems[id], bm = bookmark(state, context);
    var final = override(bm && bm.systems, id, null);
    if (final !== null) return final;
    if (id === 'great_holy_wars' && bm && typeof bm.greatHolyWars === 'boolean') return bm.greatHolyWars;
    var eraId = state && FB.campaignEra ? FB.campaignEra(state) : bm && FB.bookmarkEra ? FB.bookmarkEra(bm) : null;
    var era = eraId && FBDATA.eras && FBDATA.eras[eraId];
    var resolved = scope(state, context, S.subject(id), id);
    var government = resolved.government || era && era.defaultGovernment;
    var form = !(context && context.localCustom) && government && FBDATA.governmentForms &&
      FBDATA.governmentForms[government];
    var value = override(era && era.systems, id, def.defaultEnabled);
    value = override(form && form.systems, id, value);
    var beneath = value;
    var religion = resolved.faith && FB.faithExists && FB.faithExists(resolved.faith, state)
      ? FB.religionOf(resolved.faith, state) : null;
    value = override(religion && religion.systems, id, value);
    value = override(cultureLayer(resolved.culture, state), id, value);
    if (value !== true && (context && context.standing !== undefined ? context.standing :
        def.tenure && tenureStands(state, id, resolved.character)))
      return beneath === true || cultureEnables(state, id) || faithEnables(state, id);
    return value === true;
  };
  /* World hooks must not depend on the player's personal faith. First test
     the unscoped rules, then the cultures, faiths and live realms that can
     enable them. */
  FB.systemAvailable = function (state, id) {
    requireId(id);
    var bm = bookmark(state);
    var final = override(bm && bm.systems, id, null);
    if (final !== null) return final;
    if (id === 'great_holy_wars' && bm && typeof bm.greatHolyWars === 'boolean') return bm.greatHolyWars;
    if (FB.systemEnabled(state, id, bm ? { faith:null, realm:null, bookmark:bm } : { faith:null, realm:null })) return true;
    if (cultureEnables(state, id)) return true;
    var faiths = FBDATA.religions || {};
    for (var faith in faiths) if (own(faiths, faith) &&
        FB.systemEnabled(state, id, bm ? { faith:faith, bookmark:bm } : { faith:faith })) return true;
    for (var generated in state && state.faiths || {}) {
      if (FB.systemEnabled(state, id, bm ? { faith:generated, bookmark:bm } : { faith:generated })) return true;
    }
    for (var rid in state && state.realms || {}) {
      if (state.realms[rid] && state.realms[rid].alive &&
          FB.systemEnabled(state, id, bm ? { realm:rid, bookmark:bm } : { realm:rid })) return true;
    }
    return false;
  };

  /* ---------- live rules ----------
     Answers are worked out when asked, so a conversion, a move or a new ruler
     changes them at once. FB.refreshLiveRules is the one step that brings the
     few things kept from the old answers up to date. It changes no rank, land,
     office, charter or contract. Call it after a person or a court changes
     faith or culture, or the household moves. Each played day and settled
     event also calls it with watch, which compares a few facts about the
     household, its ruler and its county and acts only when one has changed.
     Nothing here is saved. */
  var seenState = null, seenStamp = '', rulesRevision = 0;
  function ruleStamp(state) {
    var p = state.player, c = state.chars[p.charId] || {}, at = scope(state), rid = at.realm, pid = p.provinceId;
    return JSON.stringify([p.charId, c.culture, c.religion, pid, p.liege || null, rid, at.government,
      rid && FB.realmReligionId(state, rid), rid && FB.realmCultureId(state, rid),
      pid && homeFaith(state, pid), pid && homeCulture(state, pid), state.courtChanges && rid && FB.courtChanges.stamp(state, rid)]);
  }
  FB.liveRulesRevision = function () { return rulesRevision; };
  FB.refreshLiveRules = function (state, watch) {
    if (!state || !state.player || !state.chars) return false;
    var stamp = ruleStamp(state), known = seenState === state, changed = !known || seenStamp !== stamp;
    seenState = state; seenStamp = stamp;
    // A campaign just opened or loaded kept nothing from an earlier answer.
    if (watch && (!known || !changed)) return false;
    rulesRevision++;
    if (FB.invalidateLocalGovernmentDay) FB.invalidateLocalGovernmentDay();
    if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
    if (FB.clearPortraitCache) FB.clearPortraitCache();
    if (changed && !state.player.dead && !(FB.game && FB.game.observe)) FB.validateFocus(state);
    return changed;
  };

  /* alsoUnder lists dues systems that open the same content by local custom,
     whatever the ruler's government form. */
  FB.systemContentEnabled = function (state, definition, context) {
    if (!definition) return false;
    var ids = definition.systems || (definition.system ? [definition.system] : []), i;
    for (i = 0; i < ids.length; i++) if (!FB.systemEnabled(state, ids[i], context)) break;
    if (i === ids.length) return true;
    var also = definition.alsoUnder || [];
    if (!also.length) return false;
    var custom = Object.assign({}, context, { localCustom:true });
    return also.some(function (id) { return FB.systemEnabled(state, id, custom); });
  };
  S.validateContent = function (definition, owner) {
    if (!definition || typeof definition !== 'object') return [];
    var errors = [], ids = definition.systems;
    if (definition.system !== undefined) {
      if (ids !== undefined) errors.push(FB.T('{owner}: declare system or systems, not both.', { owner:owner }));
      ids = [definition.system];
    }
    if (ids !== undefined) {
      if (!Array.isArray(ids) || !ids.length) errors.push(FB.T('{owner}: systems must be a nonempty list.', { owner:owner }));
      else errors.push.apply(errors, S.validateLayer({ enable:ids }, owner));
    }
    if (definition.alsoUnder !== undefined) {
      var also = definition.alsoUnder;
      if (ids === undefined || !Array.isArray(also) || !also.length || also.length > 8 ||
          also.some(function (id, index) {
            return !known(id) || !FBDATA.systems[id].tenure || also.indexOf(id) !== index;
          })) errors.push(FB.T('{owner}: alsoUnder needs systems and must list different dues systems.', { owner:owner }));
    }
    ['trigger','require'].forEach(function (key) {
      if (definition[key]) errors.push.apply(errors, S.validateContent(definition[key], owner + '.' + key));
    });
    ['options','choices'].forEach(function (key) {
      if (Array.isArray(definition[key])) definition[key].forEach(function (option, index) {
        errors.push.apply(errors, S.validateContent(option, owner + '.' + key + '.' + index));
      });
    });
    return errors;
  };
  S.validate = function () {
    var errors = S.followsFaults(FBDATA.systemFollows || {}), defs = FBDATA.systems || {};
    for (var id in defs) if (own(defs, id)) {
      var def = defs[id];
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !plain(def) || def.id !== id ||
          typeof def.defaultEnabled !== 'boolean' || typeof def.desc !== 'string' ||
          !Array.isArray(def.modules) || !def.modules.length) {
        errors.push(FB.T('Invalid system definition {id}.', { id:id }));
        continue;
      }
      var tenure = def.tenure;
      if (def.eventReaderOwner !== undefined && (!FB.schema.valid(def.eventReaderOwner,
          {type:'string',pattern:/^[a-z][a-z0-9_]{0,79}$/}) || S.ids().some(function (other) {
            return other !== id && defs[other] && defs[other].eventReaderOwner === def.eventReaderOwner;
          }))) errors.push(FB.T('Invalid system definition {id}.', {id:id}));
      if (def.providesOrdination !== undefined && typeof def.providesOrdination !== 'boolean' ||
          tenure !== undefined && (!plain(tenure) ||
            tenure.estatePossessor !== undefined && typeof tenure.estatePossessor !== 'boolean')) {
        errors.push(FB.T('Invalid tenure system definition {id}.', { id:id }));
        continue;
      }
      if (tenure && tenure.estatePossessor) {
        var routes = tenure.releaseRoutes;
        if (tenure.estatePossessor !== true ||
            !FBDATA.deeds.some(function (row) { return row.id === tenure.reviewDeedId; }) ||
            !Array.isArray(tenure.blockedCareerRoles) || tenure.blockedCareerRoles.some(function (role) { return !own(FB.CAREER_ROLES, role); }) ||
            !Array.isArray(routes) || !routes.length || routes.some(function (row, index) {
              return !plain(row) || !text(row.id) || routes.some(function (other, j) { return j < index && other.id === row.id; }) ||
                (row.eventId !== undefined ? !text(row.eventId) || !!row.careerId || !!row.careerRank ||
                  !FBDATA.events.some(function (event) { return event.id === row.eventId; })
                : !FBDATA.careers[row.careerId] || !text(row.careerRank));
            })) errors.push(FB.T('Invalid estate release definition {id}.', { id:id }));
      }
    }
    return errors;
  };
  S.validateCatalogs = function () {
    var errors = S.validate();
    var tables = ['focuses','deeds','events','traits','policies','privileges',
      'elections','politicalBlocs','religiousPaths','feudalServiceCharters',
      'tenureArchetypes','councilSeats','careers','buildings','unitClasses','items','enterprises',
      'startScenarios','eventPacks','ambitions','ailments','modifiers','holdings','positions',
      'localCouncilMotions','schooling','auctionLotTypes','householdStandards','marketGoods',
      'marketEndowmentTypes','travelPurposes','travelSites','finance','plots','collectiveDemands',
      'countyCommunityPolicies'];
    tables.forEach(function (name) {
      var table = FBDATA[name] || {};
      for (var key in table) if (own(table, key)) {
        errors.push.apply(errors, S.validateContent(table[key], name + '.' + key));
      }
    });
    return errors;
  };
})();
