/* Fallowborn — bounded ruler agency and managed-family ambitions.
   Rulers keep one durable aim and only structural relations. Player-facing
   approaches are annual, globally capped, and gated by map distance, culture,
   and faith. The family side is deliberately restricted to the player's
   managed household and resident manageable siblings. */
window.FB = window.FB || {};

(function () {
  'use strict';

  var AIM_IDS = [
    'secure_dynasty', 'expand_realm', 'amass_wealth', 'defend_faith',
    'strengthen_crown', 'win_independence', 'keep_peace'
  ];
  var FAMILY_AIM_IDS = [
    'learn', 'marry_well', 'prosper', 'serve_house', 'serve_faith',
    'build_household'
  ];

  FB.validateAgencyRules = function (rules) {
    var errors = [], bounds = {
      hostileLiegeFavor:[-100,100], secureFamilySize:[0,12,1], marriageAimAge:[16,100,1],
      relationYears:[1,8,1], familyProgressChance:[0,1], familyProgressSteps:[1,20,1],
      familyPrestige:[0,100], familyRequestChance:[0,1], familyRequestAge:[0,100,1],
      rebelChance:[0,1], rebelRegardMax:[-100,100], rebelFavorMax:[-100,100],
      rebelYears:[1,5,1], rebelMultiplier:[1,3], approachChance:[0,1],
      approachCooldownYears:[1,20,1], marriagePriority:[0,100]
    };
    function object(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    if (!object(rules)) return ['agencyRules must be a policy record.'];
    Object.keys(rules).forEach(function (key) {
      if (!bounds[key] && key !== 'aims' && key !== 'familySkills') errors.push('agencyRules.' + key + ' is unsupported.');
    });
    Object.keys(bounds).forEach(function (key) {
      var n = rules[key], b = bounds[key];
      if (typeof n !== 'number' || !Number.isFinite(n) || n < b[0] || n > b[1] || b[2] && !Number.isInteger(n)) errors.push('agencyRules.' + key + ' is outside its bounds.');
    });
    if (!object(rules.aims) || Object.keys(rules.aims).length !== AIM_IDS.length) errors.push('agencyRules.aims must define every registered aim.');
    else AIM_IDS.forEach(function (id) {
      var d = rules.aims[id];
      if (!object(d)) { errors.push('agencyRules.aims.' + id + ' needs a record.'); return; }
      var numeric = { cultivation:10,peerCultivation:10,courtshipBonus:1,liegeGrantBonus:1,countyPetitionBonus:1,intrigueAggression:4,intrigueRestraint:1,marriageScore:100,conversionFaithScore:100,conversionScore:100 };
      Object.keys(d).forEach(function (key) { if (!numeric[key] && ['sponsorRebels','marriageApproach','coerciveFaith','conversionMotivations','motions'].indexOf(key) < 0) errors.push('agencyRules.aims.' + id + '.' + key + ' is unsupported.'); });
      Object.keys(numeric).forEach(function (key) { if (typeof d[key] !== 'number' || !Number.isFinite(d[key]) || Math.abs(d[key]) > numeric[key] || key === 'intrigueRestraint' && d[key] < 0) errors.push('agencyRules.aims.' + id + '.' + key + ' is out of bounds.'); });
      ['sponsorRebels','marriageApproach','coerciveFaith'].forEach(function (key) { if (typeof d[key] !== 'boolean') errors.push('agencyRules.aims.' + id + '.' + key + ' must be boolean.'); });
      if (!Array.isArray(d.conversionMotivations) || d.conversionMotivations.length > 2 || d.conversionMotivations.some(function (kind,i) { return ['faith','culture'].indexOf(kind) < 0 || d.conversionMotivations.indexOf(kind) !== i; })) errors.push('agencyRules.aims.' + id + '.conversionMotivations needs unique identity kinds.');
      if (!Array.isArray(d.motions) || d.motions.length > 32 || d.motions.some(function (row) {
        return !object(row) || Object.keys(row).some(function (key) { return ['motion','family','value'].indexOf(key) < 0; }) ||
          !!row.motion === !!row.family || row.motion && !FBDATA.policies[row.motion] || row.family && !Object.keys(FBDATA.policies).some(function (key) { return FBDATA.policies[key].family === row.family; }) ||
          typeof row.value !== 'number' || !Number.isFinite(row.value) || Math.abs(row.value) > 100;
      })) errors.push('agencyRules.aims.' + id + '.motions needs bounded known policy selectors and values.');
    });
    if (!object(rules.familySkills) || Object.keys(rules.familySkills).length !== FAMILY_AIM_IDS.length || FAMILY_AIM_IDS.some(function (id) {
      return ['mar','dip','ste','int','lea'].indexOf(rules.familySkills[id]) < 0;
    })) errors.push('agencyRules.familySkills must map every registered family aim to a skill.');
    return errors;
  };

  FB.rulerAimPolicy = function (aim) { return aim && FBDATA.agencyRules.aims[typeof aim === 'string' ? aim : aim.id] || null; };

  function rulerGeneration(realm) {
    return realm && realm.ruler && realm.ruler.generation !== undefined
      ? Number(realm.ruler.generation) || 1 : 1;
  }

  function rulerCharacter(state, rid) {
    return rid === 'player'
      ? state.chars[state.player.charId]
      : (FB.realmRulerCharacterSnapshot
        ? FB.realmRulerCharacterSnapshot(state, rid) : null);
  }

  function realmCulture(state, rid) {
    var c = rulerCharacter(state, rid);
    var realm = state.realms[rid];
    var capital = realm && realm.capital && FB.world.byId[realm.capital];
    return c && c.culture || realm && realm.ruler && realm.ruler.culture ||
      capital && capital.culture || null;
  }

  function realmReligion(state, rid) {
    if (rid === 'player') {
      var me = state.chars[state.player.charId];
      return me && me.religion || null;
    }
    return FB.realmReligionId ? FB.realmReligionId(state, rid) : null;
  }

  function relationKey(fromRid, toRid) {
    return String(fromRid) + '|' + String(toRid);
  }

  function currentRulerRelation(state, record) {
    var from = record && state.realms[record.fromRid];
    var to = record && state.realms[record.toRid];
    return !!(from && to && from.alive && to.alive &&
      Number(record.fromGeneration) === rulerGeneration(from) &&
      Number(record.toGeneration) === rulerGeneration(to));
  }

  function aimForRealm(state, rid) {
    var realm = state.realms[rid];
    var c = rulerCharacter(state, rid);
    var ruler = c || realm && realm.ruler;
    var family = FB.realmFamilySnapshot
      ? FB.realmFamilySnapshot(state, rid) : [];
    if (realm && realm.liege && Number(realm.favor || 0) <= FBDATA.agencyRules.hostileLiegeFavor) {
      return 'win_independence';
    }
    var spouse = c ? c.spouseId : FB.realmConsortMember(state, rid);
    var age = ruler && (ruler.born !== undefined
      ? FB.ageOf(ruler, state.date.year) : Number(ruler.age) || 0);
    if (family.length < FBDATA.agencyRules.secureFamilySize || !ruler ||
        (!spouse && age < FBDATA.agencyRules.marriageAimAge)) {
      return 'secure_dynasty';
    }
    var preferred = null, weight = 0;
    var order = FB.aiDecisions.resolve(state,rid,'diplomacy').definition.aimOrder || [];
    order.concat(AIM_IDS.filter(function (id) { return order.indexOf(id) < 0; })).forEach(function (id) {
      var score = FB.traitAimWeight(ruler, id);
      if (score > weight) { preferred = id; weight = score; }
    });
    if (preferred) return preferred;
    return realm && realm.liege ? 'win_independence' : 'strengthen_crown';
  }

  FB.agencyFamilyMembers = function (state, kinSnapshot) {
    var out = [], seen = {};
    var me = state && state.player && state.chars[state.player.charId];
    function add(c) {
      if (!c || c.dead || !me || c.id === me.id || seen[c.id]) return;
      seen[c.id] = 1;
      out.push(c);
    }
    if (FB.householdMembers) {
      var household = FB.householdMembers(state);
      for (var i = 0; i < household.length; i++) add(household[i]);
    }
    if (FB.manageableKinKind) {
      var kin = kinSnapshot || (FB.kinOf && FB.kinOf(state));
      var siblings = kin && kin.siblings;
      if (siblings) {
        for (i = 0; i < siblings.length; i++) {
          if (FB.manageableKinKind(state, siblings[i].c.id)) add(siblings[i].c);
        }
      } else {
        for (var id in state.chars) {
          if (FB.manageableKinKind(state, id)) add(state.chars[id]);
        }
      }
    }
    out.sort(function (a, b) {
      return Number(a.born || 0) - Number(b.born || 0) ||
        String(a.id).localeCompare(String(b.id));
    });
    return out;
  };

  FB.isAgencyFamilyMember = function (state, cid, familySnapshot) {
    var family = familySnapshot || FB.agencyFamilyMembers(state);
    for (var i = 0; i < family.length; i++) {
      if (String(family[i].id) === String(cid)) return true;
    }
    return false;
  };

  function familyAimFor(state, c, avoid) {
    var traits = c.traits || [];
    var options = [];
    var age = FB.ageOf(c, state.date.year);
    if (age < 16) options.push('learn');
    if (age >= 12 && !c.spouseId && !c.betrothedId) {
      options.push('marry_well');
    }
    if (FB.traitMechanic(c, 'familyFaith') > 0 ||
        c.career && FB.professionHasRole(c.career.profession,
          ['cloister', 'clergy'])) options.push('serve_faith');
    if (FB.traitMechanic(c, 'familyWealth') > 0 ||
        c.career && FB.professionHasRole(c.career.profession, 'trading')) options.push('prosper');
    if (FB.traitMechanic(c, 'familyService') > 0) {
      options.push('serve_house');
    }
    options.push('build_household', 'serve_house', 'prosper', 'learn');
    for (var i = 0; i < options.length; i++) {
      if (options[i] !== avoid) return options[i];
    }
    return 'build_household';
  }

  FB.ensureAgency = function (state, familySnapshot) {
    if (!state || !state.player || !state.realms || !state.chars) return null;
    var agency = state.agency;
    if (!agency || typeof agency !== 'object' || Array.isArray(agency)) {
      agency = state.agency = {};
    }
    if (!agency.rulerAims || typeof agency.rulerAims !== 'object' ||
        Array.isArray(agency.rulerAims)) agency.rulerAims = {};
    if (!agency.familyAmbitions ||
        typeof agency.familyAmbitions !== 'object' ||
        Array.isArray(agency.familyAmbitions)) agency.familyAmbitions = {};
    if (!agency.relations || typeof agency.relations !== 'object' ||
        Array.isArray(agency.relations)) agency.relations = {};
    if (!agency.rebelSupport || typeof agency.rebelSupport !== 'object' ||
        Array.isArray(agency.rebelSupport)) agency.rebelSupport = {};
    if (agency.lastCommunitySituationYear !== undefined) {
      var situationYear = Number(agency.lastCommunitySituationYear);
      if (!isFinite(situationYear)) delete agency.lastCommunitySituationYear;
      else agency.lastCommunitySituationYear = FB.clamp(
        Math.round(situationYear),
        state.start && Number(state.start.year) || state.date.year,
        state.date.year);
    }

    var liveRulers = {};
    for (var rid in state.realms) {
      var realm = state.realms[rid];
      if (rid === 'player' || !realm || !realm.alive || !realm.ruler) continue;
      liveRulers[rid] = 1;
      var generation = rulerGeneration(realm);
      var record = agency.rulerAims[rid];
      if (!record || AIM_IDS.indexOf(record.id) < 0 ||
          Number(record.generation) !== generation) {
        agency.rulerAims[rid] = {
          id:aimForRealm(state, rid), generation:generation,
          sinceYear:state.date.year
        };
      }
    }
    for (rid in agency.rulerAims) {
      if (!liveRulers[rid]) delete agency.rulerAims[rid];
    }
    var relationsRepaired = false;
    for (var relationId in agency.relations) {
      if (!currentRulerRelation(state, agency.relations[relationId])) {
        delete agency.relations[relationId];
        relationsRepaired = true;
      }
    }
    if (relationsRepaired && FB.invalidatePoliticsState) {
      FB.invalidatePoliticsState();
    }

    var managed = {};
    var family = familySnapshot || FB.agencyFamilyMembers(state);
    for (var i = 0; i < family.length; i++) {
      var c = family[i];
      managed[c.id] = 1;
      var ambition = agency.familyAmbitions[c.id];
      if (!ambition || FAMILY_AIM_IDS.indexOf(ambition.id) < 0) {
        agency.familyAmbitions[c.id] = {
          id:familyAimFor(state, c), sinceYear:state.date.year,
          guidance:'neutral', progress:0, lastRequestYear:null
        };
      } else {
        if (ambition.guidance !== 'encouraged' &&
            ambition.guidance !== 'discouraged') ambition.guidance = 'neutral';
        ambition.progress = Math.max(0, Math.floor(Number(ambition.progress) || 0));
      }
    }
    for (var cid in agency.familyAmbitions) {
      if (!managed[cid]) delete agency.familyAmbitions[cid];
    }
    FB.familyOfficeRecords(state, family);
    return agency;
  };

  FB.rulerAimSnapshot = function (state, rid) {
    var realm = state && state.realms && state.realms[rid];
    if (!realm || !realm.alive || !realm.ruler || rid === 'player') return null;
    var stored = state.agency && state.agency.rulerAims &&
      state.agency.rulerAims[rid];
    if (stored && AIM_IDS.indexOf(stored.id) >= 0 &&
        Number(stored.generation) === rulerGeneration(realm)) {
      return Object.assign({}, stored);
    }
    return { id:aimForRealm(state, rid),
      generation:rulerGeneration(realm), sinceYear:state.date.year };
  };

  FB.rulerAimLabel = function (state, rid) {
    var aim = FB.rulerAimSnapshot(state, rid);
    var labels = {
      secure_dynasty:'Secure the dynasty', expand_realm:'Expand the realm',
      amass_wealth:'Amass wealth', defend_faith:'Defend the faith',
      strengthen_crown:'Strengthen the crown',
      win_independence:'Win independence', keep_peace:'Keep the peace'
    };
    return aim ? FB.T(labels[aim.id] || aim.id) : FB.T('Unknown');
  };

  FB.familyAmbitionSnapshot = function (state, cid, familySnapshot) {
    var c = state && state.chars && state.chars[cid];
    if (!c || c.dead ||
        !FB.isAgencyFamilyMember(state, cid, familySnapshot)) return null;
    var stored = state.agency && state.agency.familyAmbitions &&
      state.agency.familyAmbitions[cid];
    return stored || { id:familyAimFor(state, c), sinceYear:state.date.year,
      guidance:'neutral', progress:0, lastRequestYear:null };
  };

  FB.familyAmbitionLabel = function (state, cid, familySnapshot) {
    var ambition = FB.familyAmbitionSnapshot(state, cid, familySnapshot);
    var labels = {
      learn:'Master an art', marry_well:'Make a worthy marriage',
      prosper:'Build a fortune', serve_house:'Win a place in family service',
      serve_faith:'Serve the faith', build_household:'Build a household'
    };
    return ambition ? FB.T(labels[ambition.id] || ambition.id) : '';
  };

  FB.familyAmbitionGuidanceLabel = function (guidance) {
    if (guidance === 'encouraged') return FB.T('Encouraged');
    if (guidance === 'discouraged') return FB.T('Discouraged');
    return FB.T('Left to their judgment');
  };

  FB.setFamilyAmbitionGuidance = function (state, cid, guidance) {
    var agency = state.agency || FB.ensureAgency(state);
    var record = agency && agency.familyAmbitions[cid];
    if (!record || ['neutral', 'encouraged', 'discouraged'].indexOf(guidance) < 0) {
      return false;
    }
    record.guidance = guidance;
    if (guidance === 'discouraged') {
      var c = state.chars[cid];
      record.id = familyAimFor(state, c, record.id);
      record.sinceYear = state.date.year;
      record.progress = 0;
      record.guidance = 'neutral';
    }
    return true;
  };

  function baselineRegard(state, fromRid, toRid) {
    var score = 0;
    var fromCulture = realmCulture(state, fromRid);
    var toCulture = realmCulture(state, toRid);
    var fromReligion = realmReligion(state, fromRid);
    var toReligion = realmReligion(state, toRid);
    if (fromCulture && fromCulture === toCulture) score += 15;
    if (fromReligion && toReligion && FB.faithRelationBaseline) {
      score += FB.faithRelationBaseline(state, fromReligion, toReligion);
    }
    if (FB.areAlliedSnapshot && FB.areAlliedSnapshot(state, fromRid, toRid)) {
      score += 25;
    }
    var from = state.realms[fromRid];
    if (from && from.war && FB.topRealm(state, from.war.enemy) ===
        FB.topRealm(state, toRid)) score -= 50;
    return FB.clamp(score, -100, 100);
  }

  FB.rulerRegard = function (state, fromRid, toRid) {
    if (!state || !fromRid || !toRid) return 0;
    if (fromRid === toRid) return 100;
    if (fromRid === 'player' || toRid === 'player') {
      var other = fromRid === 'player' ? toRid : fromRid;
      return state.realms[other] && FB.standingOf
        ? FB.standingOf(state, { kind:'realm', id:other }) : 0;
    }
    var from = state.realms[fromRid];
    if (from && from.liege === toRid && isFinite(Number(from.favor))) {
      return Number(from.favor);
    }
    var record = state.agency && state.agency.relations &&
      state.agency.relations[relationKey(fromRid, toRid)];
    return currentRulerRelation(state, record) && isFinite(Number(record.value))
      ? Number(record.value) : baselineRegard(state, fromRid, toRid);
  };

  FB.adjustRulerRegard = function (state, fromRid, toRid, amount, reason) {
    if (!state || !fromRid || !toRid || fromRid === toRid) return 0;
    if (fromRid === 'player' || toRid === 'player') {
      var other = fromRid === 'player' ? toRid : fromRid;
      if (!state.realms[other] || !FB.adjustStanding) return 0;
      FB.adjustStanding(state, { kind:'realm', id:other }, amount,
        reason || 'agency:ruler_relation');
      return FB.rulerRegard(state, fromRid, toRid);
    }
    var from = state.realms[fromRid];
    if (from && from.liege === toRid) {
      from.favor = FB.clamp(Number(from.favor || 0) + Number(amount || 0),
        -100, 100);
      if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
      return from.favor;
    }
    var agency = state.agency || FB.ensureAgency(state);
    var key = relationKey(fromRid, toRid);
    var current = FB.rulerRegard(state, fromRid, toRid);
    agency.relations[key] = {
      fromRid:fromRid, toRid:toRid,
      fromGeneration:rulerGeneration(state.realms[fromRid]),
      toGeneration:rulerGeneration(state.realms[toRid]),
      value:FB.clamp(current + Number(amount || 0), -100, 100),
      lastYear:state.date.year, reason:reason || 'cultivation'
    };
    if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
    return agency.relations[key].value;
  };

  var distanceCache = { state:null, home:null, distances:null };
  function playerDistances(state) {
    var home = state.player.provinceId;
    if (distanceCache.state === state && distanceCache.home === home &&
        distanceCache.distances) return distanceCache.distances;
    var distances = {};
    if (!home || !FB.world.byId[home]) return distances;
    var queue = [home], head = 0;
    distances[home] = 0;
    while (head < queue.length) {
      var pid = queue[head++];
      var adjacent = FB.world.adj[pid] || {};
      for (var next in adjacent) {
        if (distances[next] !== undefined) continue;
        distances[next] = distances[pid] + 1;
        queue.push(next);
      }
    }
    distanceCache = { state:state, home:home, distances:distances };
    return distances;
  }

  function playerCommitment(state, rid) {
    if (state.player.liege && FB.liegeChain(state, state.player.liege)
        .indexOf(rid) >= 0) return true;
    if (state.player.war && state.player.war.enemy === rid) return true;
    if (state.pacts && state.pacts[rid] > state.turn) return true;
    if (FB.areAlliedSnapshot && FB.areAlliedSnapshot(state, 'player', rid)) {
      return true;
    }
    return !!(state.player.royalCompact &&
      state.player.royalCompact.realmId === rid);
  }

  FB.rulerPlayerRelevance = function (state, rid) {
    var realm = state && state.realms && state.realms[rid];
    var me = state && state.player && state.chars[state.player.charId];
    if (!realm || !realm.alive || !realm.ruler || rid === 'player' || !me) {
      return { eligible:false, reason:'invalid', distance:null, score:-999 };
    }
    var cap = realm.capital;
    var distances = playerDistances(state);
    var distance = distances[cap] === undefined ? Infinity : distances[cap];
    var culture = realmCulture(state, rid);
    var religion = realmReligion(state, rid);
    var sameCulture = !!culture && culture === me.culture;
    var sameReligion = !!religion && religion === me.religion;
    var faithRelation = religion && FB.faithRelation
      ? FB.faithRelation(state, religion, me.religion) : 'foreign';
    var sameFaithGroup = faithRelation === 'same' ||
      faithRelation === 'in_fold' || faithRelation === 'schismatic';
    var faithBaseline = religion && FB.faithRelationBaseline
      ? FB.faithRelationBaseline(state, religion, me.religion) : 0;
    var playerRealm = FB.playerRealmId ? FB.playerRealmId(state) :
      (state.player.liege || 'player');
    var inRealm = FB.topRealm(state, rid) === playerRealm;
    var committed = playerCommitment(state, rid);
    var maxDistance = sameCulture && sameFaithGroup ? 14 :
      (sameCulture || sameFaithGroup ? 8 : 3);
    var eligible = inRealm || committed ||
      (isFinite(distance) && distance <= maxDistance);
    var reason = eligible ? 'eligible' :
      (!isFinite(distance) ? 'unreachable' : 'too_distant');
    var scoreDistance = isFinite(distance) ? distance :
      (inRealm ? 0 : (committed ? maxDistance : 50));
    var score = 100 - scoreDistance * 8 +
      (sameCulture ? 18 : 0) + faithBaseline + (inRealm ? 35 : 0) +
      (committed ? 25 : 0);
    return {
      eligible:eligible, reason:reason, distance:isFinite(distance) ? distance : null,
      maxDistance:maxDistance, sameCulture:sameCulture,
      sameReligion:sameReligion, sameFaithGroup:sameFaithGroup,
      faithRelation:faithRelation, faithBaseline:faithBaseline,
      inRealm:inRealm, committed:committed, score:score
    };
  };

  FB.rulerPlayerRelevanceText = function (state, rid) {
    var status = FB.rulerPlayerRelevance(state, rid);
    if (status.inRealm) return FB.T('Inside your political realm');
    if (status.committed) return FB.T('Existing diplomatic commitment');
    if (!status.eligible) {
      return status.reason === 'unreachable'
        ? FB.T('Beyond reachable diplomatic routes')
        : FB.T('Too distant for this culture and faith');
    }
    var affinity = status.sameCulture && status.sameReligion
      ? FB.T('same culture and faith')
      : (status.sameCulture ? FB.T('shared culture') :
        (status.sameFaithGroup ? FB.T('related faith') :
          FB.T('nearby foreign court')));
    return FB.T('{distance} county steps · {affinity}', {
      distance:status.distance, affinity:affinity
    });
  };

  FB.rulerAimMotionValue = function (state, rid, motionId) {
    if (rid === 'player') return 0;
    var aim = FB.rulerAimSnapshot(state, rid);
    var def = FB.policyDef ? FB.policyDef(motionId) : null;
    var family = def && def.family || '';
    var policy = FB.rulerAimPolicy(aim);
    if (!policy) return 0;
    for (var row of policy.motions) if (row.motion === motionId || row.family && row.family === family)
      return row.value*FB.aiDecisions.parameters(state,rid,'diplomacy').courtAmbitionMultiplier;
    return 0;
  };

  /* A family member may fill the same office slot as a retainer. These are
     unpaid household duties and therefore do not consume retainer capacity. */
  FB.familyOfficeRecords = function (state, familySnapshot) {
    var p = state.player;
    if (!p.familyOffices || typeof p.familyOffices !== 'object' ||
        Array.isArray(p.familyOffices)) p.familyOffices = {};
    var seen = {};
    for (var office in p.familyOffices) {
      var cid = p.familyOffices[office];
      var c = state.chars[cid];
      var def = FB.positionDef && FB.positionDef(office);
      var career = c && FB.careerOf ? FB.careerOf(state, c) : null;
      if (!c || c.dead || !def || def.kind !== 'retainer' || seen[cid] ||
          (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, c.id)) ||
          !FB.isAgencyFamilyMember(state, cid, familySnapshot) ||
          FB.ageOf(c, state.date.year) < 16 ||
          !career || !FB.professionDoesWork(career.profession, def.profession) ||
          (def.maleOnly && c.sex !== 'm') ||
          (FB.retainerOfficeRecord && FB.retainerOfficeRecord(state, office)) ||
          !FB.station.reaches(state.player, def.minTier || 0, state)) {
        delete p.familyOffices[office];
        continue;
      }
      seen[cid] = 1;
    }
    var out = [];
    for (office in p.familyOffices) {
      out.push({ office:office, charId:p.familyOffices[office] });
    }
    return out;
  };

  FB.familyOfficeRecord = function (state, cid) {
    var records = FB.familyOfficeRecords(state);
    for (var i = 0; i < records.length; i++) {
      if (String(records[i].charId) === String(cid)) return records[i];
    }
    return null;
  };

  FB.familyOfficeHolder = function (state, office) {
    var records = FB.familyOfficeRecords(state);
    for (var i = 0; i < records.length; i++) {
      if (records[i].office === office) return state.chars[records[i].charId];
    }
    return null;
  };

  /* Semantic requirements feed both confirmation and the read-only review.
     Keep every blocker so matching occupation never masks household status. */
  FB.familyOfficeStatus = function (state, office, cid) {
    var def = FB.positionDef && FB.positionDef(office);
    var c = state.chars[cid];
    var career = c && FB.careerOf ? FB.careerOf(state, c) : null;
    var reasons = [];
    if (!def || def.kind !== 'retainer' || !c) {
      return { can:false, reasons:[{ type:'unavailable' }] };
    }
    if (c.dead) reasons.push({ type:'dead' });
    if (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, c.id)) {
      reasons.push({ type:'captivity' });
    }
    if (!FB.isAgencyFamilyMember(state, cid)) {
      var marriedDescendant = FB.playerDescendantKind(state, cid) &&
        FB.spousesOf(state, c).length > 0;
      reasons.push({ type:marriedDescendant ? 'married_descendant' : 'household' });
    }
    if (FB.ageOf(c, state.date.year) < 16) reasons.push({ type:'age', age:16 });
    if (!FB.station.reaches(state.player, def.minTier || 0, state)) {
      reasons.push({ type:'station', tier:def.minTier || 0 });
    }
    if (def.maleOnly && c.sex !== 'm') reasons.push({ type:'custom' });
    if (!career || !FB.professionDoesWork(career.profession, def.profession)) {
      reasons.push({ type:'career', profession:def.profession });
    }
    var current = FB.familyOfficeRecord(state, cid);
    if (current) reasons.push({ type:'current', office:current.office });
    var retainer = FB.retainerOfficeRecord && FB.retainerOfficeRecord(state, office);
    var holder = retainer ? state.chars[retainer.charId] : FB.familyOfficeHolder(state, office);
    if (holder && holder.id !== cid) {
      reasons.push({ type:'occupied', charId:holder.id, paid:!!retainer });
    } else if (retainer) {
      reasons.push({ type:'occupied', charId:retainer.charId, paid:true });
    }
    return { can:reasons.length === 0, reasons:reasons };
  };

  FB.canAppointFamilyOffice = function (state, office, cid) {
    return FB.familyOfficeStatus(state, office, cid).can;
  };

  FB.appointFamilyOffice = function (state, office, cid) {
    if (!FB.canAppointFamilyOffice(state, office, cid)) return false;
    if (FB.unassignEnterpriseWorker) FB.unassignEnterpriseWorker(state, cid);
    FB.familyOfficeRecords(state);
    state.player.familyOffices[office] = cid;
    FB.adjustStanding(state, { kind:'character', id:cid }, 8,
      'family:office_appointed');
    FB.news(state, FB.msg('news.family.office_appointed',
      '🗝 {name} is entrusted with the household office of {office}.', {
        name:state.chars[cid].name,
        office:FB.dataParam('position', office)
      }));
    return true;
  };

  FB.removeFamilyOffice = function (state, cid) {
    var record = FB.familyOfficeRecord(state, cid);
    if (!record) return false;
    delete state.player.familyOffices[record.office];
    return true;
  };

  function charCommitted(state, c) {
    if (!c || c.dead || c.betrothedId ||
        (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, c.id))) {
      return true;
    }
    if (FB.spousesSnapshot && FB.spousesSnapshot(state, c).length) return true;
    return false;
  }

  /* A ruler's initiative does not require the player's audience chain, but it
     cannot erase the class limits on an arranged match. Compare the royal
     partner with the player's house and candidate: a gap of two or more
     stations is unreachable, and an otherwise eligible one-station upward match
     requires the same 20 prestige as descendant matchmaking. The yearly
     selector and queued-event validator share this status so a later loss of
     station or prestige invalidates a stale offer. */
  FB.agencyMarriageOfferStatus = function (state, partner, target) {
    var playerStation = state && state.player
      ? FB.playerStation(state) : 0;
    var targetStation = target
      ? Math.max(FB.stationOf(target), playerStation)
      : playerStation;
    var partnerStation = partner ? FB.stationOf(partner) : 0;
    var stationGap = Math.max(0, FB.socialStation.gap(partnerStation, targetStation, state));
    var prestigeNeed = partner && FB.kinMatchPrestigeNeed
      ? FB.kinMatchPrestigeNeed(state, partner) : stationGap * 20;
    var reason = !state || !state.player || !partner
      ? 'invalid' : (stationGap >= 2 ? 'station' :
        (Number(state.player.prestige || 0) + 0.0001 < prestigeNeed
          ? 'prestige' : null));
    return {
      ready:!reason,
      reason:reason,
      playerStation:playerStation,
      targetStation:targetStation,
      partnerStation:partnerStation,
      stationGap:stationGap,
      prestigeNeed:prestigeNeed
    };
  };

  function royalKinCourtReach(state, rid) {
    var realm = state && state.realms && state.realms[rid];
    if (!realm || !realm.alive || rid === 'player') return false;
    var chain = state.player.liege && FB.liegeChain
      ? FB.liegeChain(state, state.player.liege) : [];
    if (chain.indexOf(rid) >= 0) return true;
    var playerRealm = FB.playerRealmId ? FB.playerRealmId(state) :
      (state.player.liege || 'player');
    if (FB.topRealm && FB.topRealm(state, rid) === playerRealm) return true;
    return !!(FB.isPlayerSovereign && FB.isPlayerSovereign(state) &&
      state.realms.player && FB.realmRank.isRoyal(state.realms.player, state) &&
      !realm.liege && FB.realmRank.isRoyal(realm, state) && FB.realmsAdjacent &&
      FB.realmsAdjacent(state, 'player', rid));
  }

  function royalKinMatchReason(code, values) {
    if (code === 'descendant') {
      return FB.T('Choose a resident child or grandchild whose marriage you manage.');
    }
    if (code === 'partner') return FB.T('This person is not an available royal family member.');
    if (code === 'age') return FB.T('Both partners must already be born.');
    if (code === 'pledged') return FB.T('One of these characters is already married or betrothed.');
    if (code === 'captive') return FB.T('A captive cannot enter or arrange a marriage.');
    if (code === 'faith') return FB.T('The royal court requires an exact shared faith for this arranged match.');
    if (code === 'doctrine') return FB.T('Marriage doctrine or a celibate office forbids this match.');
    if (code === 'kinship') return FB.T('Close kin cannot be joined through an arranged match.');
    if (code === 'courtship') return FB.T('This royal family member is already part of the protagonist’s courtship.');
    if (code === 'reach') return FB.T('Only a court within your sovereign realm or an adjacent sovereign court will hear this proposal.');
    if (code === 'access') return values && values.accessReason ||
      FB.T('Your house lacks access to this court.');
    if (code === 'station') return FB.T('The royal match stands two or more stations above your house.');
    if (code === 'prestige') {
      return FB.T('Requires {prestige} prestige; you have {current}.', {
        prestige:values.prestigeNeed,
        current:Math.floor(values.prestige)
      });
    }
    if (code === 'gold') {
      return FB.T('Your house must provide {money:cost}; you have {money:current}.', {
        cost:values.goldCost,
        current:Math.floor(values.gold)
      });
    }
    if (code === 'refused') return FB.T('This royal court has already refused this exact match.');
    return FB.T('This arranged match is unavailable.');
  }

  /* A player-initiated royal arrangement is distinct from protagonist
     courtship and from the three ordinary sounded-out families. It targets
     one eager royal-family record and one resident managed descendant. */
  FB.royalKinMatchStatus = function (state, target, partner) {
    var rid = partner && partner.royalLine && partner.royalLine.realmId;
    var realm = rid && state && state.realms && state.realms[rid];
    var memberId = partner && partner.royalLine && partner.royalLine.memberId;
    var member = realm && realm.succession && realm.succession.members &&
      realm.succession.members[memberId];
    var descendantKind = target && FB.playerDescendantKind &&
      FB.playerDescendantKind(state, target.id);
    var access = rid && FB.rankAccessStatus
      ? FB.rankAccessStatus(state, { kind:'realm', id:rid }) : null;
    var offer = partner && target
      ? FB.agencyMarriageOfferStatus(state, partner, target) : null;
    var terms = partner && target
      ? FB.marriageTerms(state, target, partner) : null;
    var values = {
      accessReason:access && access.reason,
      prestigeNeed:offer && offer.prestigeNeed || 0,
      prestige:Number(state && state.player && state.player.prestige || 0),
      goldCost:terms && terms.subjectPays ? terms.amount : 0,
      gold:Number(state && state.player && state.player.gold || 0)
    };
    var reason = null;
    if (!state || !state.player || !target || !descendantKind ||
        !FB.isHouseholdCharacter ||
        !FB.isHouseholdCharacter(state, target.id)) reason = 'descendant';
    else if (!partner || !realm || !member || member.alive === false ||
        String(member.charId || '') !== String(partner.id) ||
        partner.dead || (FB.isReigningRealmRuler &&
          FB.isReigningRealmRuler(state, partner))) reason = 'partner';
    else if (FB.ageOf(target, state.date.year) < 0 ||
        FB.ageOf(partner, state.date.year) < 0) reason = 'age';
    else if (charCommitted(state, target) || charCommitted(state, partner)) {
      reason = 'pledged';
    } else if ((state.player.flags && state.player.flags.in_prison) ||
        (FB.intrigueCaptivityOf &&
          (FB.intrigueCaptivityOf(state, target.id) ||
            FB.intrigueCaptivityOf(state, partner.id)))) reason = 'captive';
    else if (target.sex === partner.sex) reason = 'doctrine';
    else if (target.religion !== partner.religion) reason = 'faith';
    else if (FB.papacyCelibateSnapshot &&
        (FB.papacyCelibateSnapshot(state, target) ||
          FB.papacyCelibateSnapshot(state, partner))) reason = 'doctrine';
    else if (FB.closeMarriageKinSnapshot &&
        FB.closeMarriageKinSnapshot(state, target, partner)) reason = 'kinship';
    else if (state.player.courtingId === partner.id) reason = 'courtship';
    else if (!royalKinCourtReach(state, rid)) reason = 'reach';
    else if (!access || !access.ready) reason = 'access';
    else if (!offer || offer.reason === 'station') reason = 'station';
    else if (offer.reason === 'prestige') reason = 'prestige';
    else if (values.goldCost > values.gold + 0.0001) reason = 'gold';
    else if (Array.isArray(partner.royalMatchRefusals) &&
        partner.royalMatchRefusals.indexOf(target.id) >= 0) reason = 'refused';

    var chance = 0;
    if (!reason) {
      var me = state.chars[state.player.charId];
      var stationGap = FB.socialStation.gap(partner,
        Math.max(FB.playerStation(state), FB.stationOf(target)), state);
      chance = 0.30 + FB.rulerRegard(state, rid, 'player') / 400 +
        Number(state.player.prestige || 0) / 600 +
        // A rank held without land counts for the person (FB.station.personalTier).
        Number(FB.station.personalTier(state) || 0) * 0.05 +
        (me ? FB.skillOf(me, 'dip') * 0.01 : 0) +
        FB.skillOf(target, 'dip') * 0.005;
      if (stationGap > 0) {
        chance -= stationGap * FBDATA.balance.proposalStationPenalty;
      } else {
        chance += Math.min(0.1, -stationGap * 0.05);
      }
      var aim = FB.rulerAimSnapshot(state, rid);
      if (aim) chance += FB.rulerAimPolicy(aim).courtshipBonus;
      chance = FB.clamp(chance, 0.05, 0.90);
    }
    return {
      relevant:!!(partner && partner.royalLine && realm && member &&
        String(member.charId || '') === String(partner.id) &&
        !(FB.isReigningRealmRuler &&
          FB.isReigningRealmRuler(state, partner))),
      ready:!reason,
      reasonCode:reason,
      reason:reason ? royalKinMatchReason(reason, values) : '',
      realmId:rid || null,
      descendantKind:descendantKind || null,
      terms:terms,
      prestigeNeed:values.prestigeNeed,
      chance:chance
    };
  };

  FB.marriageDiscoverySubjects = function (state) {
    return [state.chars[state.player.charId]].concat(
      Object.keys(state.chars).map(function (id) { return state.chars[id]; }).filter(function (c) {
        return !c.dead && FB.playerDescendantKind(state, c.id) &&
          FB.isHouseholdCharacter(state, c.id);
      }));
  };

  /* Discovery deliberately never ensures a court or materializes a character. */
  FB.marriageCandidateQuery = function (state, options) {
    const o = options || {}, out = [], seen = {};
    const subject = FB.marriageDiscoverySubjects(state).filter(function (c) {
      return c.id === (o.subjectId || state.player.charId);
    })[0];
    if (!subject) return out;
    const home = FB.playerRealmId(state);
    const claims = {}, levyByRealm = {};
    // Count each living hereditary title once, even when a character has
    // compact records in several courts. Discovery must never repair them.
    if (o.sort === 'claims') {
      for (const rid in state.realms) {
        const realm = state.realms[rid], succession = realm.succession;
        if (!realm.alive || !succession || succession.papalElective || !succession.members) continue;
        const counted = {};
        const ids = [succession.rulerMemberId].concat(succession.order || []);
        for (const id of ids) {
          const member = succession.members[id];
          const character = member && member.charId && state.chars[member.charId];
          if (!member || member.alive === false || member.role === 'consort' ||
              (member.charId && (!character || character.dead))) continue;
          const key = character ? character.id : rid + ':' + member.id;
          if (counted[key]) continue;
          counted[key] = true;
          if (!claims[key]) claims[key] = { score:0, count:0 };
          claims[key].score += Number(realm.rank) || 0;
          claims[key].count++;
        }
      }
    }
    for (const rid in state.realms) {
      const r = state.realms[rid];
      if (!r.alive || rid === 'player' || (o.realmId && rid !== o.realmId)) continue;
      const sovereign = FB.topRealm(state, rid);
      if (o.scope !== 'all' && sovereign !== home &&
          !FB.realmsAdjacent(state, home, sovereign)) continue;
      const members = FB.realmFamilySnapshot(state, rid).slice();
      if (r.succession && r.succession.members && r.succession.members[r.succession.rulerMemberId]) {
        members.unshift(r.succession.members[r.succession.rulerMemberId]);
      }
      const consort = FB.realmConsortMember(state, rid);
      for (const member of members) {
        const c = member.charId && state.chars[member.charId];
        const key = c ? c.id : rid + ':' + member.id;
        if (seen[key] || member.alive === false || (c && c.dead)) continue;
        seen[key] = true;
        const person = c || member;
        if (person.sex === subject.sex || (c && c.id === subject.id)) continue;
        const age = c ? FB.ageOf(c, state.date.year) : state.date.year - member.born;
        const faith = person.religion || FB.realmReligionId(state, rid);
        const committed = c ? !!(FB.spousesSnapshot(state, c).length || c.betrothedId)
          : member.role === 'consort' || !!(r.succession && member.id === r.succession.rulerMemberId &&
            consort && consort.alive !== false && age >= 16 && state.date.year - consort.born >= 16);
        const heir = !!(r.succession && r.succession.heirId === member.id);
        const name = c ? FB.fullName(c) : member.name;
        if (o.availability !== 'all' && committed) continue;
        if (o.minAge !== undefined && o.minAge !== '' && age < Number(o.minAge)) continue;
        if (o.maxAge !== undefined && o.maxAge !== '' && age > Number(o.maxAge)) continue;
        if (o.faith && faith !== o.faith) continue;
        if (o.rank && Number(o.rank) !== r.rank) continue;
        if (o.heirs && !heir) continue;
        if (o.search && (name + ' ' + (person.dyn || person.house || r.dyn || '') + ' ' + r.name).toLowerCase().indexOf(o.search.toLowerCase()) < 0) continue;
        const status = !c ? { ready:false, reason:FB.T('Open this court to learn exact marriage terms.') }
          : subject.id === state.player.charId ? FB.courtshipStatus(state, c)
          : FB.royalKinMatchStatus(state, subject, c);
        let travel = null;
        if (c && subject.id === state.player.charId && status.ready &&
            FB.socialAttentionPresence(state, c).status !== 'active') {
          travel = FB.socialVisitPreview(state, c, { courtship:true, readOnly:true });
          if (!travel.eligible) { status.ready = false; status.reason = travel.reason; }
          else if (state.player.gold < travel.cost) {
            status.ready = false;
            status.reason = FB.T('Travel requires {money:cost}; you have {money:gold}.', { cost:travel.cost, gold:Math.floor(state.player.gold) });
          }
        }
        out.push({ key:key, memberKey:rid + ':' + member.id, realmId:rid, characterId:c && c.id, travel:travel,
          threshold:c && subject.id === state.player.charId ? FB.courtshipStandingThreshold(state, c) : null,
          name:name, age:age, faith:faith, rank:r.rank, heir:heir, portrait:person,
          committed:committed, status:status,
          terms:c ? (subject.id === state.player.charId ? FB.courtshipTerms(state, c, false) : FB.marriageTerms(state, subject, c)) : null });
      }
    }
    if (o.sort === 'alliance') {
      out.forEach(function (row) {
        if (levyByRealm[row.realmId] === undefined) {
          levyByRealm[row.realmId] = FB.realmHostAvailability(state, row.realmId).current;
        }
      });
    }
    return out.sort(function (a, b) {
      let priority = 0;
      if (o.sort === 'claims') {
        const ac = claims[a.key] || { score:0, count:0 };
        const bc = claims[b.key] || { score:0, count:0 };
        priority = bc.score - ac.score || bc.count - ac.count;
      } else if (o.sort === 'alliance') {
        priority = levyByRealm[b.realmId] - levyByRealm[a.realmId];
      }
      return priority || Number(b.status.ready) - Number(a.status.ready) ||
        String(a.name).localeCompare(String(b.name)) || a.key.localeCompare(b.key);
    });
  };

  FB.royalKinMatchCandidates = function (state, partner) {
    var out = [];
    var family = FB.agencyFamilyMembers ? FB.agencyFamilyMembers(state) : [];
    for (var i = 0; i < family.length; i++) {
      var c = family[i];
      if (!FB.playerDescendantKind(state, c.id)) continue;
      out.push({ character:c, status:FB.royalKinMatchStatus(state, c, partner) });
    }
    return out;
  };

  function marriagePair(state, rid, familySnapshot) {
    var relevance = FB.rulerPlayerRelevance(state, rid);
    if (!relevance.eligible) return null;
    var rulerAim = FB.rulerAimSnapshot(state, rid);
    if (!rulerAim || !FB.rulerAimPolicy(rulerAim).marriageApproach) return null;
    var family = (familySnapshot || FB.agencyFamilyMembers(state))
      .filter(function (c) {
        return FB.ageOf(c, state.date.year) >= 0 &&
          !charCommitted(state, c) &&
          !(FB.papacyCelibateSnapshot &&
            FB.papacyCelibateSnapshot(state, c)) &&
          !(FB.isReigningRealmRuler &&
            FB.isReigningRealmRuler(state, c));
      });
    var members = FB.realmFamilySnapshot ? FB.realmFamilySnapshot(state, rid) : [];
    var partners = [];
    for (var i = 0; i < members.length; i++) {
      var member = members[i];
      var partner = member.charId && state.chars[member.charId];
      if (!partner || partner.dead ||
          FB.ageOf(partner, state.date.year) < 0 ||
          charCommitted(state, partner) ||
          (FB.papacyCelibateSnapshot &&
            FB.papacyCelibateSnapshot(state, partner))) continue;
      partners.push(partner);
    }
    var best = null;
    for (i = 0; i < family.length; i++) {
      for (var j = 0; j < partners.length; j++) {
        var target = family[i], other = partners[j];
        if (target.sex === other.sex || target.religion !== other.religion ||
            FB.closeMarriageKinSnapshot &&
              FB.closeMarriageKinSnapshot(state, target, other)) continue;
        if (!FB.agencyMarriageOfferStatus(state, other, target).ready) continue;
        var terms = FB.marriageTerms(state, target, other);
        var score = relevance.score +
          FB.standingOf(state, { kind:'realm', id:rid }) +
          Math.min(30, Number(state.player.prestige || 0) / 5) +
          FB.station.personalTier(state) * 6 + FB.stationOf(target) * 8 +
          FB.skillOf(target, 'dip') * 2;
        score += FB.rulerAimPolicy(rulerAim).marriageScore;
        if (terms.subjectPays && terms.amount > state.player.gold) score -= 35;
        if (!best || score > best.score) {
          best = { target:target, partner:other, terms:terms, score:score };
        }
      }
    }
    return best && best.score >= 35 ? best : null;
  }

  function queuedAgencyEvent(state) {
    var queue = state.eventQueue || [];
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].id === 'ruler_overture' ||
          queue[i].id === 'ruler_marriage_offer') return true;
    }
    return false;
  }

  function sovereignNeighbors(state) {
    var out = {};
    for (var pid in state.owner) {
      var a = state.owner[pid];
      var adjacent = FB.world.adj[pid] || {};
      for (var next in adjacent) {
        var b = state.owner[next];
        if (!a || !b || a === b) continue;
        (out[a] = out[a] || {})[b] = 1;
        (out[b] = out[b] || {})[a] = 1;
      }
    }
    return out;
  }

  function cultivateRulers(state, neighbors) {
    var agency = state.agency;
    for (var rid in state.realms) {
      var realm = state.realms[rid];
      if (rid === 'player' || !realm || !realm.alive || !realm.ruler) continue;
      var target = null;
      if (realm.liege) target = realm.liege;
      if (!target) {
        var adjacent = neighbors[rid] || {};
        var ids = Object.keys(adjacent).sort();
        if (ids.length) target = FB.aiDecisions.resolve(state,rid,'diplomacy').definition.mode === 'first' ?
          ids[Math.abs(state.date.year) % ids.length] : FB.aiDecisions.choose(state,rid,'diplomacy',ids.map(function (id) {
            return {id:id,eligible:true,facts:FB.aiDecisions.diplomaticFacts(state,rid,id)};
          }));
      }
      if (!target || target === 'player' || !state.realms[target] ||
          !state.realms[target].alive) continue;
      var aim = FB.rulerAimSnapshot(state, rid);
      var amount = aim ? FBDATA.agencyRules.aims[aim.id].cultivation : 1;
      amount *= FB.aiDecisions.parameters(state,rid,'diplomacy').cultivationMultiplier;
      FB.adjustRulerRegard(state, rid, target, amount,
        'agency:annual_cultivation');
    }
    /* Only the protagonist's relevant court needs peer cultivation for bloc
       formation. Each AI house touches one stable peer, so this stays linear
       in the already-bounded court rather than becoming an all-realm graph. */
    var court = FB.politicalCourt && FB.politicalCourt(state);
    var peers = court ? court.houses.filter(function (house) {
      return !house.isPlayer;
    }) : [];
    for (var i = 0; i < peers.length; i++) {
      if (peers.length < 2) break;
      var from = peers[i];
      var to = peers[(i + 1) % peers.length];
      var peerAim = FB.rulerAimSnapshot(state, from.id);
      var peerAmount = peerAim ? FBDATA.agencyRules.aims[peerAim.id].peerCultivation : 1;
      peerAmount *= FB.aiDecisions.parameters(state,from.id,'diplomacy').peerCultivationMultiplier;
      FB.adjustRulerRegard(state, from.id, to.id, peerAmount,
        'agency:court_cultivation');
    }
    var relationsChanged = false;
    for (var key in agency.relations) {
      var record = agency.relations[key];
      if (!currentRulerRelation(state, record) ||
          state.date.year - Number(record.lastYear || 0) > FBDATA.agencyRules.relationYears) {
        delete agency.relations[key];
        relationsChanged = true;
      }
    }
    if (relationsChanged && FB.invalidatePoliticsState) {
      FB.invalidatePoliticsState();
    }
  }

  function maintainFamilyAmbitions(state, familySnapshot) {
    var agency = state.agency;
    var family = familySnapshot || FB.agencyFamilyMembers(state);
    for (var i = 0; i < family.length; i++) {
      var c = family[i];
      var record = agency.familyAmbitions[c.id];
      if (!record || record.guidance !== 'encouraged') continue;
      if (!FB.chance(FBDATA.agencyRules.familyProgressChance)) continue;
      FB.gainSkill(c, FBDATA.agencyRules.familySkills[record.id], 1);
      record.progress++;
      if (record.progress < FBDATA.agencyRules.familyProgressSteps) continue;
      record.progress = 0;
      record.guidance = 'neutral';
      state.player.prestige += FBDATA.agencyRules.familyPrestige;
      FB.news(state, FB.msg('news.family.ambition_progress',
        '🌟 {name} makes good on the ambition to {ambition}.', {
          name:c.name,
          ambition:FB.familyAmbitionLabel(state, c.id, family)
        }));
    }
  }

  function maybeQueueFamilyRequest(state, familySnapshot) {
    var agency = state.agency;
    if (FB.game && FB.game.observe ||
        Number(agency.lastFamilyRequestYear) === state.date.year ||
        !FB.chance(FBDATA.agencyRules.familyRequestChance)) return;
    var family = (familySnapshot || FB.agencyFamilyMembers(state))
      .filter(function (c) {
        var record = agency.familyAmbitions[c.id];
        return record && Number(record.lastRequestYear) !== state.date.year &&
          FB.ageOf(c, state.date.year) >= FBDATA.agencyRules.familyRequestAge;
      });
    if (!family.length) return;
    family.sort(function (a, b) {
      var standingOrder =
        FB.standingOf(state, { kind:'character', id:a.id }) -
        FB.standingOf(state, { kind:'character', id:b.id });
      return standingOrder || String(a.id).localeCompare(String(b.id));
    });
    var chosen = family[0];
    var record = agency.familyAmbitions[chosen.id];
    record.lastRequestYear = state.date.year;
    agency.lastFamilyRequestYear = state.date.year;
    FB.queueEvent(state, 'family_ambition_request', {
      studentId:chosen.id, ambitionId:record.id
    });
  }

  function maybeSponsorRebels(state, neighbors) {
    var agency = state.agency;
    for (var targetId in agency.rebelSupport) {
      var support = agency.rebelSupport[targetId];
      var target = state.realms[targetId];
      var sponsor = support && state.realms[support.sponsorRid];
      if (!support || !target || !target.alive || !target.liege ||
          !sponsor || !sponsor.alive ||
          Number(support.sponsorGeneration) !== rulerGeneration(sponsor) ||
          state.date.year >= Number(support.expiresYear || 0)) {
        delete agency.rebelSupport[targetId];
      }
    }
    if (Object.keys(agency.rebelSupport).length >= FB.aiDecisions.parameters(state,null,'diplomacy').rebelSupportCap ||
        !FB.chance(FBDATA.agencyRules.rebelChance)) return;
    var candidates = [];
    var vassalsByTop = {};
    for (var possibleId in state.realms) {
      var possible = state.realms[possibleId];
      if (!possible || !possible.alive || !possible.liege ||
          possibleId === 'player') continue;
      var possibleTop = FB.topRealm(state, possibleId);
      (vassalsByTop[possibleTop] = vassalsByTop[possibleTop] || [])
        .push(possibleId);
    }
    for (var sponsorId in state.realms) {
      var sponsorRealm = state.realms[sponsorId];
      var aim = FB.rulerAimSnapshot(state, sponsorId);
      if (sponsorId === 'player' || !sponsorRealm || !sponsorRealm.alive ||
          sponsorRealm.liege ||
          (FB.intrigueRealmRulerCaptive &&
            FB.intrigueRealmRulerCaptive(state, sponsorId)) || !aim ||
          !FBDATA.agencyRules.aims[aim.id].sponsorRebels) continue;
      var rivals = Object.keys(neighbors[sponsorId] || {});
      for (var rivalIndex = 0; rivalIndex < rivals.length; rivalIndex++) {
        var top = rivals[rivalIndex];
        if (top === sponsorId ||
            FB.rulerRegard(state, sponsorId, top) >= FBDATA.agencyRules.rebelRegardMax) continue;
        var targets = vassalsByTop[top] || [];
        for (var targetIndex = 0; targetIndex < targets.length; targetIndex++) {
          var targetId2 = targets[targetIndex];
          var targetRealm = state.realms[targetId2];
          if (agency.rebelSupport[targetId2] ||
              Number(targetRealm.favor || 0) > FBDATA.agencyRules.rebelFavorMax) continue;
          if ((top === 'player' || targetRealm.liege === 'player') &&
              !FB.rulerPlayerRelevance(state, sponsorId).eligible) continue;
          candidates.push({ sponsorRid:sponsorId, targetRid:targetId2,
            hostility:-Number(targetRealm.favor || 0) });
        }
      }
    }
    if (!candidates.length) return;
    candidates.sort(function (a, b) {
      return b.hostility - a.hostility ||
        String(a.targetRid).localeCompare(String(b.targetRid)) ||
        String(a.sponsorRid).localeCompare(String(b.sponsorRid));
    });
    var selected = FB.aiDecisions.resolve(state,null,'diplomacy').definition.mode === 'first' ? '0' :
      FB.aiDecisions.choose(state,null,'diplomacy',candidates.map(function (c,i) {
        return {id:String(i),eligible:true,facts:Object.assign(FB.aiDecisions.diplomaticFacts(state,c.sponsorRid,c.targetRid),{score:c.hostility})};
      }));
    if (selected === null) return;
    var chosen = candidates[Number(selected)];
    agency.rebelSupport[chosen.targetRid] = {
      sponsorRid:chosen.sponsorRid, startedYear:state.date.year,
      sponsorGeneration:rulerGeneration(state.realms[chosen.sponsorRid]),
      expiresYear:state.date.year + FBDATA.agencyRules.rebelYears, multiplier:FBDATA.agencyRules.rebelMultiplier
    };
    if (!(FB.game && FB.game.observe) &&
        state.realms[chosen.targetRid].liege === 'player') {
      FB.queueEvent(state, 'ruler_rebel_intrigue', {
        realmId:chosen.sponsorRid,
        rulerGeneration:rulerGeneration(state.realms[chosen.sponsorRid]),
        rebelRealmId:chosen.targetRid
      });
    }
  }

  function maybeApproachPlayer(state, familySnapshot) {
    var agency = state.agency;
    if (FB.game && FB.game.observe || queuedAgencyEvent(state) ||
        Number(agency.lastPlayerApproachYear) === state.date.year ||
        !FB.chance(FBDATA.agencyRules.approachChance)) return;
    var candidates = [];
    for (var rid in state.realms) {
      var realm = state.realms[rid];
      if (rid === 'player' || !realm || !realm.alive || !realm.ruler) continue;
      var aimRecord = agency.rulerAims[rid];
      if (aimRecord && isFinite(Number(aimRecord.lastApproachYear)) &&
          state.date.year - Number(aimRecord.lastApproachYear) < FBDATA.agencyRules.approachCooldownYears) continue;
      var relevance = FB.rulerPlayerRelevance(state, rid);
      if (!relevance.eligible) continue;
      var marriage = marriagePair(state, rid, familySnapshot);
      if (!marriage && !FB.station.isLanded(state.player, state)) continue;
      candidates.push({ rid:rid, relevance:relevance, marriage:marriage });
    }
    if (!candidates.length) return;
    candidates.sort(function (a, b) {
      var am = a.marriage ? FBDATA.agencyRules.marriagePriority : 0;
      var bm = b.marriage ? FBDATA.agencyRules.marriagePriority : 0;
      return b.relevance.score + bm - a.relevance.score - am ||
        String(a.rid).localeCompare(String(b.rid));
    });
    var selected = FB.aiDecisions.resolve(state,null,'diplomacy').definition.mode === 'first' ? '0' :
      FB.aiDecisions.choose(state,null,'diplomacy',candidates.map(function (c,i) {
        return {id:String(i),eligible:true,facts:{score:c.relevance.score+(c.marriage ? FBDATA.agencyRules.marriagePriority : 0),
          distance:c.relevance.distance === null ? 1000000000 : c.relevance.distance,
          regard:FB.rulerRegard(state,c.rid,'player'),strengthRatio:0,sharedFaith:c.relevance.sameReligion ? 1 : 0}};
      }));
    if (selected === null) return;
    var chosen = candidates[Number(selected)];
    var realm2 = state.realms[chosen.rid];
    agency.lastPlayerApproachYear = state.date.year;
    agency.rulerAims[chosen.rid].lastApproachYear = state.date.year;
    if (chosen.marriage) {
      var pair = chosen.marriage;
      FB.queueEvent(state, 'ruler_marriage_offer', {
        realmId:chosen.rid, rulerGeneration:rulerGeneration(realm2),
        studentId:pair.target.id, partnerId:pair.partner.id,
        lineage:FB.preferredMarriageLineage(state, pair.target, pair.partner),
        dowry:pair.terms.amount,
        playerPays:pair.terms.subjectPays ? 'yes' : 'no',
        aimId:FB.rulerAimSnapshot(state, chosen.rid).id
      });
      if (FB.ui && FB.ui.maybeTip) {
        FB.ui.maybeTip('marriage-offer',
          '💡 A marriage offer! Weigh the house, the dowry, and the standing. A good match is the surest ladder.',
          '#lefttabs .tab[data-tab="family"]');
      }
    } else {
      FB.queueEvent(state, 'ruler_overture', {
        realmId:chosen.rid, rulerGeneration:rulerGeneration(realm2),
        aimId:FB.rulerAimSnapshot(state, chosen.rid).id
      });
    }
  }

  FB.rebelSupportMultiplier = function (state, rid) {
    var support = state && state.agency && state.agency.rebelSupport &&
      state.agency.rebelSupport[rid];
    var sponsor = support && state.realms[support.sponsorRid];
    if (!support || !sponsor || !sponsor.alive ||
        Number(support.sponsorGeneration) !== rulerGeneration(sponsor) ||
        state.date.year >= Number(support.expiresYear || 0)) return 1;
    return Math.max(1, Number(support.multiplier) || 1);
  };

  function communityAxisShare(communities, kind, target) {
    var field = kind === 'faith' ? 'religion' : 'culture';
    var total = 0;
    var matching = 0;
    for (var i = 0; i < communities.length; i++) {
      total += communities[i].count;
      if (communities[i][field] === target) matching += communities[i].count;
    }
    return total ? matching / total : 0;
  }

  function communityAIRulerIdentity(state, rid) {
    var realm = state.realms[rid];
    var character = rulerCharacter(state, rid);
    return {
      culture:character && character.culture ||
        realm && realm.ruler && realm.ruler.culture || null,
      faith:realmReligion(state, rid),
      traits:Array.isArray(character && character.traits)
        ? character.traits : (Array.isArray(
          realm && realm.ruler && realm.ruler.traits)
          ? realm.ruler.traits : [])
    };
  }

  /* Pure candidate projection for diagnostics and tests. Difference from a
     ruler is deliberately insufficient: the ruler must directly hold the
     county, the target community must already be substantial, the county
     must be stable, and a capital, strong local base, or durable ruler aim
     must provide a political reason to intervene. */
  FB.communityProjectAICandidates = function (state) {
    var out = [];
    if (!state || !state.realms || !FB.countyCommunities ||
        !FB.countyCommunityProjectPreview) return out;
    var B = FBDATA.balance || {};
    var configuredPopulation = Number(B.countyCommunityAIMinPopulation);
    var configuredShare = Number(B.countyCommunityAIMinTargetShare);
    var configuredStrongShare = Number(B.countyCommunityAIStrongTargetShare);
    var configuredUnrest = Number(B.countyCommunityAIMaxUnrest);
    var minimumPopulation = Math.max(1, isFinite(configuredPopulation)
      ? configuredPopulation : 500);
    var minimumShare = FB.clamp(isFinite(configuredShare)
      ? configuredShare : 0.12, 0, 1);
    var strongShare = FB.clamp(isFinite(configuredStrongShare)
      ? configuredStrongShare : 0.25, 0, 1);
    var maximumUnrest = Math.max(0, isFinite(configuredUnrest)
      ? configuredUnrest : 0.20);
    var warSnapshot = FB.realmWarSnapshot
      ? FB.realmWarSnapshot(state) : null;
    var conflictSnapshot = FB.countyConflictSnapshot
      ? FB.countyConflictSnapshot(state) : null;
    var provinces = (FB.world.provs || []).filter(function (province) {
      return province && !province.wasteland;
    }).slice().sort(function (a, b) {
      return String(a.id).localeCompare(String(b.id));
    });
    for (var pi = 0; pi < provinces.length; pi++) {
      var province = provinces[pi];
      var pid = province.id;
      var rid = state.holder && state.holder[pid] ||
        state.owner && state.owner[pid];
      var realm = rid && state.realms[rid];
      if (!rid || rid === 'player' || !realm || !realm.alive ||
          (warSnapshot ? warSnapshot.has(rid) :
            (FB.isRealmAtWar && FB.isRealmAtWar(state, rid))) ||
          (conflictSnapshot ? !!conflictSnapshot[pid] :
            (FB.countyOccupiedOrBesieged &&
              FB.countyOccupiedOrBesieged(state, pid)))) continue;
      var unrest = FB.modBonus
        ? Math.max(0, Number(FB.modBonus(state, 'unrest', pid)) || 0) : 0;
      if (unrest > maximumUnrest) continue;
      var communities = FB.countyCommunities(state, pid);
      var population = 0;
      for (var ci = 0; ci < communities.length; ci++) {
        population += communities[ci].count;
      }
      if (population < minimumPopulation) continue;
      var identity = communityAIRulerIdentity(state, rid);
      var aim = FB.rulerAimSnapshot(state, rid);
      var isCapital = realm.capital === pid;
      for (var ki = 0; ki < 2; ki++) {
        var kind = ki ? 'culture' : 'faith';
        var target = kind === 'faith' ? identity.faith : identity.culture;
        if (!target || FB.countyCommunityProject(state, pid, kind)) continue;
        var dominant = kind === 'faith'
          ? FB.countyReligion(state, pid) : FB.countyCulture(state, pid);
        if (dominant === target) continue;
        var share = communityAxisShare(communities, kind, target);
        if (share < minimumShare || share >= 1) continue;
        var motivated = isCapital || share >= strongShare ||
          aim && FB.rulerAimPolicy(aim).conversionMotivations.indexOf(kind) >= 0;
        if (!motivated) continue;
        var relation = kind === 'faith' && FB.faithRelation
          ? FB.faithRelation(state, dominant, target) : null;
        var sameGroup = kind === 'culture' && FB.cultureRelation &&
          FB.cultureRelation(state, dominant, target) === 'same_group';
        var coercive = FB.traitMechanic(identity, 'coerciveConversion') > 0;
        var policy = relation === 'hostile' && coercive &&
          aim && FB.rulerAimPolicy(aim).coerciveFaith && share >= strongShare &&
          unrest <= maximumUnrest / 2 ? 'coercive' :
          ((kind === 'faith' && (relation === 'same' ||
            relation === 'in_fold' || relation === 'schismatic')) ||
            sameGroup || isCapital ? 'integrative' : 'voluntary');
        var preview = FB.countyCommunityProjectPreview(state, pid, {
          kind:kind, target:target, policy:policy, sponsor:rid
        }, { ownerAtWar:false, occupied:false });
        if (!preview || !preview.control || preview.rate <= 0) continue;
        out.push({
          rid:rid, pid:pid, kind:kind, target:target, policy:policy,
          share:share, population:population, unrest:unrest,
          relation:relation, aim:aim && aim.id || null,
          capital:isCapital,
          score:(isCapital ? 30 : 0) + Math.round(share * 100) +
            (aim && kind === 'faith' ? FB.rulerAimPolicy(aim).conversionFaithScore : 0) +
            (aim ? FB.rulerAimPolicy(aim).conversionScore : 0)
        });
      }
    }
    out.sort(function (a, b) {
      return b.score - a.score || String(a.pid).localeCompare(String(b.pid)) ||
        String(a.kind).localeCompare(String(b.kind));
    });
    return out;
  };

  FB.communityProjectAIActiveCount = function (state) {
    var counties = state && state.population && state.population.counties || {};
    var count = 0;
    for (var pid in counties) {
      var projects = counties[pid] && counties[pid].communityProjects;
      if (!projects) continue;
      for (var ki = 0; ki < 2; ki++) {
        var project = projects[ki ? 'culture' : 'faith'];
        if (project && project.sponsor && project.sponsor !== 'player') count++;
      }
    }
    return count;
  };

  FB.communityProjectAIYearly = function (state) {
    if (!state) return [];
    var B = FBDATA.balance || {};
    var configuredChance = Number(
      B.countyCommunityAIAnnualChance);
    var configuredCap = Number(
      B.countyCommunityAIMaxActiveProjects);
    var chance = FB.clamp(isFinite(configuredChance)
      ? configuredChance : 0.16, 0, 1);
    var cap = Math.max(0, Math.floor(isFinite(configuredCap)
      ? configuredCap : 4));
    if (FB.communityProjectAIActiveCount(state) >= cap) return [];
    if (!FB.chance(chance)) return [];
    var candidates = FB.communityProjectAICandidates(state);
    if (!candidates.length) return [];
    for (var i = 0; i < candidates.length; i++) {
      var candidate = candidates[i];
      var project = FB.startCountyCommunityProject(
        state, candidate.pid, {
          kind:candidate.kind, target:candidate.target,
          policy:candidate.policy, sponsor:candidate.rid
        });
      if (project) return [candidate];
    }
    return [];
  };

  function communitySituationTrigger(state, id, ctx) {
    var event = FB.eventById && FB.eventById(id);
    if (!event || !event.trigger) return false;
    var trigger = {};
    for (var key in event.trigger) {
      if (key !== 'never' && key !== 'chance') {
        trigger[key] = event.trigger[key];
      }
    }
    return FB.checkTrigger(state, trigger, ctx);
  }

  FB.fns = FB.fns || {};
  FB.fns.community_historical_context_valid = function (state, ctx) {
    var id = ctx && ctx.communitySituationId;
    var pid = ctx && ctx.locationId;
    if (!id || id.indexOf('community_') !== 0 || !pid) return false;
    if (id === 'community_frontier_settlement') {
      if (pid === state.player.provinceId || !FB.world.adj[pid] ||
          !FB.world.adj[pid][state.player.provinceId]) return false;
    } else if (id === 'community_coercive_backlash') {
      if (!ctx.destinationId || !FB.world.adj[pid] ||
          !FB.world.adj[pid][ctx.destinationId] ||
          !FB.world.byId[ctx.destinationId] ||
          FB.world.byId[ctx.destinationId].wasteland ||
          !FB.playerDirectlyHoldsCounty ||
          !FB.playerDirectlyHoldsCounty(state, pid)) return false;
    } else if (id === 'community_urban_minority') {
      if (!FB.playerControlsSettlementCommunity ||
          !FB.playerControlsSettlementCommunity(
            state, pid, Number(ctx.settlementIndex))) return false;
    } else if (!FB.playerDirectlyHoldsCounty ||
        !FB.playerDirectlyHoldsCounty(state, pid)) return false;
    return communitySituationTrigger(state, id, ctx);
  };

  function communitySituationCandidates(state) {
    var out = [];
    var p = state.player;
    if (!p || !FB.station.isLanded(p, state) || p.war) return out;
    var held = FB.buildingCounties(state);
    held.sort();
    function add(id, ctx) {
      ctx.communitySituationId = id;
      if (FB.fns.community_historical_context_valid(state, ctx)) {
        out.push({ id:id, ctx:ctx });
      }
    }
    for (var hi = 0; hi < held.length; hi++) {
      var pid = held[hi];
      add('community_peaceful_adoption', { locationId:pid });
      add('community_elite_led_conversion', { locationId:pid });
      var refuge = Object.keys(FB.world.adj[pid] || {}).filter(
        function (neighborId) {
          return FB.world.byId[neighborId] &&
            !FB.world.byId[neighborId].wasteland;
        }).sort()[0];
      if (refuge) add('community_coercive_backlash', {
        locationId:pid, destinationId:refuge
      });
      var sites = FB.settlementsOf ? FB.settlementsOf(state, pid) : [];
      for (var si = 0; si < sites.length; si++) {
        add('community_urban_minority', {
          locationId:pid, settlementIndex:si
        });
      }
    }
    var home = p.provinceId;
    var adjacent = Object.keys(FB.world.adj[home] || {}).sort();
    for (var ai = 0; ai < adjacent.length; ai++) {
      add('community_frontier_settlement', {
        locationId:adjacent[ai]
      });
    }
    return out;
  }

  function maybeQueueCommunitySituation(state) {
    if (FB.game && FB.game.observe || state.eventQueue &&
        state.eventQueue.length) return;
    var agency = state.agency || FB.ensureAgency(state);
    if (!agency) return;
    var cooldown = Math.max(1, Math.round(Number(
      FBDATA.balance.communityHistoricalSituationCooldownYears) || 8));
    if (isFinite(Number(agency.lastCommunitySituationYear)) &&
        state.date.year - Number(agency.lastCommunitySituationYear) <
          cooldown) return;
    var chance = Number(
      FBDATA.balance.communityHistoricalSituationAnnualChance);
    chance = FB.clamp(isFinite(chance) ? chance : 0.10, 0, 1);
    var candidates = communitySituationCandidates(state);
    if (!candidates.length || !FB.chance(chance)) return;
    var selected = FB.pick(candidates);
    if (FB.queueEvent(state, selected.id, selected.ctx)) {
      agency.lastCommunitySituationYear = state.date.year;
    }
  }

  /* ===== Court life as data: AI use =====
     One region per court life contract; each stays inert until its
     contract lands (docs/MODDING.md, Court life as data). Today the yearly
     AI scheme pool runs through FB.intrigueAgencyYearly below, AI hosting
     through FB.tournaments.season and AI ambitions through
     FB.historicalAmbitionsSeason. */
  /* ----- Court life as data: AI plot choice -----
     The hostile plots an AI ruler tries, in order, when its yearly scheme
     starts. An intrigue decision policy's explicit schemeOrder stands
     alone. Otherwise the ruler's trait order comes first and every other
     hostile plot follows by its row's ai.weight, highest first and ties in
     table order. A plot weighted 0 is left to the player, and a plot the
     ruler is not eligible for (eligibility on the row) is skipped. The
     order is a ranking, not a draw, so the seeded stream is unchanged. */
  FB.aiPlotOrder = function (state, rid, actor) {
    var policy = FB.aiDecisions.resolve(state, rid, 'intrigue').definition;
    if (policy.schemeOrder) return policy.schemeOrder.slice();
    var ranking = FB.intrigueAiPlotRanking ? FB.intrigueAiPlotRanking() : [];
    var traitOrder = FB.traitSchemeOrder(actor) || [];
    var order = traitOrder.filter(function (id) {
      return ranking.indexOf(id) >= 0;
    });
    ranking.forEach(function (id) {
      if (order.indexOf(id) < 0) order.push(id);
    });
    return order.filter(function (id) {
      return FB.intriguePlotEligible(state, FBDATA.plots[id], actor.id, rid);
    });
  };
  /* ----- end court life AI plot choice ----- */
  /* ----- Court life as data: AI gatherings -----
     tournamentRules.hostingProfiles sets AI hosting terms by government
     form or culture, and a programme's competitors rule draws real AI
     characters from the host's court and invited courts (docs/MODDING.md,
     Court life as data: gatherings). With no profiles and no competitors
     rule, FB.tournaments.season uses tournamentRules.aiHosting and generated
     entrants exactly as before, with the same draws. */
  function gatheringRules() { return FBDATA.tournamentRules; }
  var hostingCache = null;
  function sortedHostingProfiles(profiles) {
    if (!profiles) return null;
    var ids = Object.keys(profiles);
    if (!ids.length) return null;
    if (hostingCache && hostingCache.profiles === profiles && hostingCache.count === ids.length) {
      return hostingCache;
    }
    var needsForm = false, needsCulture = false;
    ids.sort(function (a, b) { return (profiles[b].priority || 0) - (profiles[a].priority || 0) || (a < b ? -1 : 1); });
    for (var i = 0; i < ids.length; i++) {
      var p = profiles[ids[i]];
      if (p.governmentForms) needsForm = true;
      if (p.cultures) needsCulture = true;
    }
    hostingCache = { profiles:profiles, count:ids.length, ids:ids, needsForm:needsForm, needsCulture:needsCulture };
    return hostingCache;
  }
  /* The hosting terms for one AI host: the highest-priority profile whose
     listed government forms and cultures all match, else aiHosting. */
  FB.gatheringHostingTerms = function (state, hostId) {
    var rules = gatheringRules(), base = rules.aiHosting, profiles = rules.hostingProfiles || {};
    var cached = sortedHostingProfiles(profiles);
    if (!cached) return base;
    var ids = cached.ids, c = state.chars[hostId];
    var rid = cached.needsForm && c ? FB.realmIdForRulerCharacter(state, c) : null;
    var form = rid && FB.governments ? FB.governments.forRealm(state, rid) : null;
    var lineage = cached.needsCulture && c && c.culture ? FB.cultureLineage(c.culture, state) : [];
    for (var i = 0; i < ids.length; i++) {
      var p = profiles[ids[i]];
      if (p.governmentForms && !(form && p.governmentForms.indexOf(form.id) >= 0)) continue;
      if (p.cultures && !lineage.some(function (id) { return p.cultures.indexOf(id) >= 0; })) continue;
      return { profile:ids[i],
        chance:p.chance !== undefined ? p.chance : base.chance,
        reserveMinimum:p.reserveMinimum !== undefined ? p.reserveMinimum : base.reserveMinimum,
        reserveIncome:p.reserveIncome !== undefined ? p.reserveIncome : base.reserveIncome,
        reserveMargin:p.reserveMargin !== undefined ? p.reserveMargin : base.reserveMargin,
        programmes:p.programmes || null };
    }
    return base;
  };
  /* A weighted programme from a hosting profile among those the venue can
     hold now; one seeded draw, or null without drawing when none is open. */
  FB.gatheringAiProgramme = function (state, venue, weights) {
    var open = Object.keys(weights).sort().filter(function (id) {
      return weights[id] > 0 && FB.tournaments.programmeOpen(state, id, venue);
    });
    if (!open.length) return null;
    var total = open.reduce(function (sum, id) { return sum + weights[id]; }, 0), roll = FB.rng() * total;
    for (var i = 0; i < open.length; i++) {
      roll -= weights[open[i]];
      if (roll < 0) return open[i];
    }
    return open[open.length - 1];
  };
  function gatheringCourtSeat(state, rid) {
    var ruler = rid && state.realms[rid] && state.realms[rid].alive && FB.realmRulerCharacterSnapshot(state, rid);
    return ruler ? FB.characterResidence(state, ruler) : null;
  }
  /* Real AI competitors for each contest of a new edition: up to
     competitors.places per contest, drawn by weight from characters residing
     at the host's seat (weight host) and at the seats of the host realm's
     liege and direct vassals (weight invited). Each character competes in
     one contest at most; an empty pool leaves the places to generated
     entrants without drawing. */
  FB.gatheringCompetitors = function (state, e, policy) {
    var rule = policy.competitors, out = {}, used = {};
    var host = state.chars[e.hostId], hostSeat = host && FB.characterResidence(state, host);
    var rid = host && FB.realmIdForRulerCharacter(state, host), seats = {};
    if (rid && state.realms[rid]) {
      [state.realms[rid].liege].concat(FB.realmDirectVassals(state, rid)).forEach(function (id) {
        var seat = gatheringCourtSeat(state, id);
        if (seat && seat !== hostSeat) seats[seat] = true;
      });
    }
    var pool = [], hostWeight = rule.host || 0, invitedWeight = rule.invited || 0;
    for (var id in state.chars) {
      var c = state.chars[id];
      if (!c || c.dead || id === e.hostId || !(c.health >= 3) || id === state.player.charId) continue;
      if (FB.isHouseholdCharacter && FB.isHouseholdCharacter(state, id)) continue;
      var seat = FB.characterResidence(state, c);
      var weight = seat && seat === hostSeat ? hostWeight : seat && seats[seat] ? invitedWeight : 0;
      if (weight > 0) pool.push({ id:id, weight:weight });
    }
    pool.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    policy.contests.forEach(function (track) {
      var ready = pool.filter(function (row) { return !used[row.id] && FB.tournaments.competitorReady(state, e, track, row.id); });
      var named = [];
      while (named.length < rule.places && ready.length) {
        var total = ready.reduce(function (sum, row) { return sum + row.weight; }, 0), roll = FB.rng() * total, pick = ready.length - 1;
        for (var i = 0; i < ready.length; i++) { roll -= ready[i].weight; if (roll < 0) { pick = i; break; } }
        named.push(ready[pick].id); used[ready[pick].id] = true;
        ready.splice(pick, 1);
      }
      out[track] = named;
    });
    return out;
  };
  /* ----- end court life AI gatherings ----- */
  /* ----- Court life as data: AI ambition pursuit -----
     The terms one AI realm faces for one ambition: its government form's
     entry, else the row's own chance and cost. Null keeps the default rule,
     the first eligible realm in sorted order, free. */
  FB.agencyAmbitionTerms = function (state, d, rid) {
    var ai = d.ai;
    if (!ai) return null;
    var form = ai.governmentForms && FB.governments.forRealm(state, rid);
    var terms = form && Object.prototype.hasOwnProperty.call(ai.governmentForms, form.id)
      ? ai.governmentForms[form.id] : ai;
    if (terms.chance === undefined && terms.cost === undefined) return null;
    return { chance:terms.chance === undefined ? 1 : terms.chance, cost:terms.cost || 0 };
  };
  /* A certain or impossible pursuit draws no random number. */
  FB.agencyAmbitionPursues = function (terms) {
    return terms.chance >= 1 || terms.chance > 0 && FB.chance(terms.chance);
  };
  /* ----- end court life AI ambition pursuit ----- */
  /* ===== end court life AI use ===== */

  FB.rulerAgencyYearly = function (state, familyLinks) {
    var family = FB.agencyFamilyMembers(state,
      familyLinks && familyLinks.kin);
    if (!FB.ensureAgency(state, family)) return;
    var neighbors = sovereignNeighbors(state);
    cultivateRulers(state, neighbors);
    maintainFamilyAmbitions(state, family);
    maybeSponsorRebels(state, neighbors);
    if (FB.intrigueAgencyYearly) FB.intrigueAgencyYearly(state, neighbors);
    if (FB.communityProjectAIYearly) FB.communityProjectAIYearly(state);
    maybeApproachPlayer(state, family);
    maybeQueueFamilyRequest(state, family);
    maybeQueueCommunitySituation(state);
  };

  FB.fns.agency_ruler_context_valid = function (state, ctx) {
    var realm = ctx && state.realms[ctx.realmId];
    return !!(realm && realm.alive && realm.ruler &&
      rulerGeneration(realm) === Number(ctx.rulerGeneration) &&
      FB.rulerPlayerRelevance(state, ctx.realmId).eligible);
  };

  FB.fns.agency_overture_context_valid = function (state, ctx) {
    return !!(state.player && FB.station.isLanded(state.player, state) &&
      FB.fns.agency_ruler_context_valid(state, ctx));
  };

  FB.fns.agency_overture_welcome = function (state, ctx) {
    if (!FB.fns.agency_overture_context_valid(state, ctx)) return false;
    FB.adjustRulerRegard(state, ctx.realmId, 'player', 8,
      'agency:overture_welcomed');
    return true;
  };

  FB.fns.agency_overture_gift = function (state, ctx) {
    if (!FB.fns.agency_overture_context_valid(state, ctx)) return false;
    if (ctx.treasuryPaid || !FB.treasuryTransferPersonal(state, 'player', FB.treasuryCounterparty(state, ctx.realmId), 8)) return false;
    ctx.treasuryPaid = true;
    FB.adjustRulerRegard(state, ctx.realmId, 'player', 15,
      'agency:overture_gift');
    return true;
  };

  FB.fns.agency_overture_rebuff = function (state, ctx) {
    if (!FB.fns.agency_overture_context_valid(state, ctx)) return false;
    FB.adjustRulerRegard(state, ctx.realmId, 'player', -8,
      'agency:overture_rebuffed');
    return true;
  };

  FB.fns.agency_marriage_context_valid = function (state, ctx) {
    if (!FB.fns.agency_ruler_context_valid(state, ctx)) return false;
    var target = state.chars[ctx.studentId];
    var partner = state.chars[ctx.partnerId];
    var offerStatus = FB.agencyMarriageOfferStatus(state, partner, target);
    if (ctx.lineage && !FB.marriageLineageStatus(state, target, partner, ctx.lineage).ok) return false;
    return !!(target && partner &&
      FB.ageOf(target, state.date.year) >= 0 &&
      FB.ageOf(partner, state.date.year) >= 0 &&
      !charCommitted(state, target) &&
      !charCommitted(state, partner) &&
      !(FB.papacyCelibateSnapshot &&
        (FB.papacyCelibateSnapshot(state, target) ||
          FB.papacyCelibateSnapshot(state, partner))) &&
      FB.isAgencyFamilyMember(state, target.id) &&
      target.sex !== partner.sex && target.religion === partner.religion &&
      partner.royalLine && partner.royalLine.realmId === ctx.realmId &&
      offerStatus.ready &&
      !(FB.closeMarriageKinSnapshot &&
        FB.closeMarriageKinSnapshot(state, target, partner)));
  };

  FB.fns.agency_marriage_affordable = function (state, ctx) {
    return FB.fns.agency_marriage_context_valid(state, ctx) &&
      (ctx.playerPays !== 'yes' || state.player.gold >= Number(ctx.dowry || 0));
  };

  function sealRoyalFamilyMatch(state, ctx, beforeWedding) {
    var target = state.chars[ctx.studentId];
    var partner = state.chars[ctx.partnerId];
    if (!target || !partner) return false;
    if (ctx.lineage && !FB.sealMarriageLineage(state, target, partner, ctx.lineage)) return false;
    var dowry = Math.max(0, Number(ctx.dowry) || 0);
    if (ctx.playerPays === 'yes') {
      state.player.gold -= dowry;
      partner.dowryAsk = dowry;
    } else partner.dowryDue = dowry;
    target.betrothedId = partner.id;
    partner.betrothedId = target.id;
    partner.role = 'kinspouse';
    if (FB.touchFamily) FB.touchFamily();
    FB.adjustRulerRegard(state, ctx.realmId, 'player', 15,
      'agency:marriage_offer_accepted');
    state.player.prestige += 8;
    if (beforeWedding) beforeWedding();
    if (FB.ageOf(target, state.date.year) >= 16 &&
        FB.ageOf(partner, state.date.year) >= 16) {
      FB.doKinWedding(state, target, partner);
    }
    return true;
  };

  FB.fns.agency_marriage_accept = function (state, ctx) {
    if (!FB.fns.agency_marriage_affordable(state, ctx)) return false;
    return sealRoyalFamilyMatch(state, ctx);
  };

  FB.fns.agency_marriage_decline = function (state, ctx) {
    if (!FB.fns.agency_ruler_context_valid(state, ctx)) return false;
    FB.adjustRulerRegard(state, ctx.realmId, 'player', -8,
      'agency:marriage_offer_declined');
    return true;
  };

  FB.proposeRoyalKinMatch = function (state, targetId, partnerId, lineage) {
    var target = state && state.chars && state.chars[targetId];
    var partner = state && state.chars && state.chars[partnerId];
    var status = FB.royalKinMatchStatus(state, target, partner);
    if (!status.ready) return { resolved:false, accepted:false, status:status };
    lineage = lineage || 'paternal';
    if (!FB.marriageLineageStatus(state, target, partner, lineage).ok) {
      return { resolved:false, accepted:false, status:status };
    }
    var realm = state.realms[status.realmId];
    var accepted = FB.chance(status.chance);
    if (!accepted) {
      if (!Array.isArray(partner.royalMatchRefusals)) {
        partner.royalMatchRefusals = [];
      }
      if (partner.royalMatchRefusals.indexOf(target.id) < 0) {
        partner.royalMatchRefusals.push(target.id);
      }
      FB.adjustRulerRegard(state, status.realmId, 'player', -5,
        'agency:royal_match_refused');
      FB.news(state, FB.msg('news.agency.royal_match_refused',
        'ðŸ“œ The court of {realm} refuses the proposed match between {student} and {partner}.', {
          realm:FB.realmNameParam(state, realm),
          student:target.name,
          partner:partner.name
        }));
      return { resolved:true, accepted:false, status:status };
    }
    var terms = status.terms;
    var ctx = {
      realmId:status.realmId,
      rulerGeneration:rulerGeneration(realm),
      studentId:target.id,
      partnerId:partner.id,
      lineage:lineage,
      dowry:terms.amount,
      playerPays:terms.subjectPays ? 'yes' : 'no'
    };
    if (!sealRoyalFamilyMatch(state, ctx, function () {
      FB.news(state, FB.msg('news.agency.royal_match_accepted',
        'ðŸ¤ {realm} accepts the match between {student} and {partner}.', {
          realm:FB.realmNameParam(state, realm),
          student:target.name,
          partner:partner.name
        }));
    })) {
      return { resolved:false, accepted:false, status:status };
    }
    return { resolved:true, accepted:true, status:status };
  };

  FB.fns.agency_family_context_valid = function (state, ctx) {
    var record = ctx && FB.familyAmbitionSnapshot(state, ctx.studentId);
    return !!(record && record.id === ctx.ambitionId);
  };

  function supportFamilyAmbition(state, ctx, amount, guidance) {
    if (!FB.fns.agency_family_context_valid(state, ctx)) return false;
    var c = state.chars[ctx.studentId];
    var skills = {
      learn:'lea', marry_well:'dip', prosper:'ste', serve_house:'mar',
      serve_faith:'lea', build_household:'dip'
    };
    if (amount > 0) FB.gainSkill(c, skills[ctx.ambitionId] || 'dip', amount);
    FB.adjustStanding(state, { kind:'character', id:c.id },
      guidance === 'encouraged' ? 8 : (guidance === 'discouraged' ? -8 : 3),
      'family:ambition_guidance');
    return FB.setFamilyAmbitionGuidance(state, c.id, guidance);
  }

  FB.fns.agency_family_support = function (state, ctx) {
    return supportFamilyAmbition(state, ctx, 1, 'encouraged');
  };
  FB.fns.agency_family_counsel = function (state, ctx) {
    return supportFamilyAmbition(state, ctx, 0, 'neutral');
  };
  FB.fns.agency_family_refuse = function (state, ctx) {
    return supportFamilyAmbition(state, ctx, 0, 'discouraged');
  };

  FB.fns.agency_rebel_context_valid = function (state, ctx) {
    var support = ctx && state.agency && state.agency.rebelSupport &&
      state.agency.rebelSupport[ctx.rebelRealmId];
    var target = ctx && state.realms[ctx.rebelRealmId];
    return !!(support && target && target.alive && target.liege &&
      target.liege === 'player' &&
      support.sponsorRid === ctx.realmId &&
      Number(support.sponsorGeneration) === Number(ctx.rulerGeneration) &&
      state.date.year < Number(support.expiresYear || 0) &&
      FB.fns.agency_ruler_context_valid(state, ctx));
  };

  FB.fns.agency_rebel_expose = function (state, ctx) {
    if (!FB.fns.agency_rebel_context_valid(state, ctx)) return false;
    delete state.agency.rebelSupport[ctx.rebelRealmId];
    FB.adjustRulerRegard(state, ctx.realmId, 'player', -12,
      'agency:rebel_scheme_exposed');
    return true;
  };

  FB.fns.agency_rebel_buyoff = function (state, ctx) {
    if (!FB.fns.agency_rebel_context_valid(state, ctx)) return false;
    delete state.agency.rebelSupport[ctx.rebelRealmId];
    FB.adjustStanding(state, { kind:'realm', id:ctx.rebelRealmId }, 15,
      'agency:rebel_bought_off');
    return true;
  };
})();
