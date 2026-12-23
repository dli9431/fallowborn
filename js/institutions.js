/* Fallowborn — elections, durable privileges, and collective demands.
   Existing county modifiers, guild-monopoly contracts, obligations, and
   Council seats remain the mechanical ledgers. This module records the legal
   terms around them and owns the bounded election and demand workflows. It
   also owns the crown-side royal policy machinery (religious tolerance and
   settlement, `institution:'crown'` entries in data/policies.js): proclaimed
   levels, per-family yearly cooldowns, standing county-modifier effects, and
   the mistreatment wiring of persecution and unlawful revocation. */
window.FB = window.FB || {};

(function () {
  'use strict';

  var GUILD_ORDER = { none:0, member:1, master:2, officer:3, guildmaster:4 };
  var HISTORY_LIMIT = 24;
  var MISTREATMENT_DAYS = 2880;

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj || {}, key);
  }

  function compareId(a, b) {
    a = String(a);
    b = String(b);
    return a < b ? -1 : (a > b ? 1 : 0);
  }

  function finite(value, fallback) {
    var number = Number(value);
    return isFinite(number) ? number : fallback;
  }

  function playerChar(state) {
    return state && state.chars && state.chars[state.player.charId];
  }

  function electionDef(id) {
    var def = FBDATA.elections && FBDATA.elections[id];
    return def && typeof def === 'object' && !Array.isArray(def) ? def : null;
  }
  FB.electionDef = electionDef;

  FB.electionList = function (state) {
    var out = [];
    var defs = FBDATA.elections || {};
    for (var id in defs) {
      if (!own(defs, id) || !electionDef(id)) continue;
      if (state && !FB.systemContentEnabled(state, defs[id])) continue;
      out.push({ id:id, def:defs[id] });
    }
    out.sort(function (a, b) {
      return finite(a.def.order, 99) - finite(b.def.order, 99) ||
        compareId(a.id, b.id);
    });
    return out;
  };

  function privilegeDef(id) {
    var def = FBDATA.privileges && FBDATA.privileges[id];
    return def && typeof def === 'object' && !Array.isArray(def) ? def : null;
  }
  FB.privilegeDef = privilegeDef;

  FB.privilegeList = function (state) {
    var out = [];
    var defs = FBDATA.privileges || {};
    for (var id in defs) {
      if (!own(defs, id) || !privilegeDef(id)) continue;
      if (state && !FB.systemContentEnabled(state, defs[id])) continue;
      out.push({ id:id, def:defs[id] });
    }
    out.sort(function (a, b) {
      return finite(a.def.order, 99) - finite(b.def.order, 99) ||
        compareId(a.id, b.id);
    });
    return out;
  };

  function demandDef(id) {
    var def = FBDATA.collectiveDemands && FBDATA.collectiveDemands[id];
    return def && typeof def === 'object' && !Array.isArray(def) ? def : null;
  }

  function electionStore(state, create) {
    if (create) invalidateInstitutionInputs(state);
    var store = state && state.elections;
    if ((!store || typeof store !== 'object' || Array.isArray(store)) && create) {
      store = state.elections = {};
    }
    if (!store || typeof store !== 'object' || Array.isArray(store)) return null;
    if (create) {
      if (!store.guildScopes || typeof store.guildScopes !== 'object' ||
          Array.isArray(store.guildScopes)) store.guildScopes = {};
      if (!store.councilTerms || typeof store.councilTerms !== 'object' ||
          Array.isArray(store.councilTerms)) store.councilTerms = {};
      if (!store.cooldowns || typeof store.cooldowns !== 'object' ||
          Array.isArray(store.cooldowns)) store.cooldowns = {};
      if (!Array.isArray(store.history)) store.history = [];
      if (!own(store, 'active')) store.active = null;
    }
    return store;
  }

  function guildScopeKey(profession, provinceId) {
    return String(profession || '') + '@' + String(provinceId || '');
  }

  function guildScope(state, profession, provinceId, create) {
    var store = electionStore(state, create);
    if (!store || !profession || !provinceId) return null;
    var key = guildScopeKey(profession, provinceId);
    var scope = store.guildScopes && store.guildScopes[key];
    if ((!scope || typeof scope !== 'object' || Array.isArray(scope)) && create) {
      scope = store.guildScopes[key] = {
        profession:profession, provinceId:provinceId, offices:{}
      };
    }
    if (!scope) return null;
    if (create && (!scope.offices || typeof scope.offices !== 'object' ||
        Array.isArray(scope.offices))) scope.offices = {};
    return scope;
  }

  function validTerm(term) {
    return !!(term && typeof term === 'object' && !Array.isArray(term) &&
      (term.holderKind === 'character' || term.holderKind === 'realm' ||
       term.holderKind === 'abstract') &&
      typeof term.holderId === 'string' && term.holderId &&
      isFinite(Number(term.startTurn)) && isFinite(Number(term.endTurn)) &&
      Number(term.endTurn) > Number(term.startTurn));
  }

  function termRecord(kind, id, state, days, electionId) {
    return {
      holderKind:kind,
      holderId:id,
      startTurn:state.turn,
      endTurn:state.turn + Math.max(1, Math.round(finite(days, 1440))),
      electionId:electionId || null
    };
  }

  function guildCurrentScope(state, c) {
    var career = c && FB.careerOf ? FB.careerOf(state, c) : null;
    return career && state.player.provinceId ? {
      key:guildScopeKey(career.profession, state.player.provinceId),
      profession:career.profession,
      provinceId:state.player.provinceId,
      career:career
    } : null;
  }

  function downgradeGuildHolder(state, term, office, scope) {
    if (!term || term.holderKind !== 'character') return;
    var c = state.chars[term.holderId];
    if (!c || c.dead || !FB.careerOf) return;
    var career = FB.careerOf(state, c);
    if (!career || career.profession !== scope.profession) return;
    if (office === 'guildmaster' && career.guildRank === 'guildmaster') {
      var officer = scope.offices.officer;
      career.guildRank = validTerm(officer) &&
        officer.holderKind === 'character' && officer.holderId === c.id &&
        state.turn < officer.endTurn ? 'officer' : 'master';
    } else if (office === 'officer' && career.guildRank === 'officer') {
      career.guildRank = 'master';
    }
    if (c.id === state.player.charId && FB.syncPlayerCareer) {
      FB.syncPlayerCareer(state);
    }
  }

  function expireGuildTerms(state, store, silent) {
    if (!FB.systemAvailable(state, 'guild_elections')) return;
    for (var key in store.guildScopes) {
      if (!own(store.guildScopes, key)) continue;
      var scope = store.guildScopes[key];
      if (!scope || typeof scope !== 'object' || Array.isArray(scope) ||
          typeof scope.profession !== 'string' ||
          typeof scope.provinceId !== 'string' ||
          !FB.world.byId[scope.provinceId]) {
        delete store.guildScopes[key];
        continue;
      }
      if (!scope.offices || typeof scope.offices !== 'object' ||
          Array.isArray(scope.offices)) scope.offices = {};
      for (var officeIndex = 0; officeIndex < 2; officeIndex++) {
        var office = officeIndex ? 'guildmaster' : 'officer';
        var term = scope.offices[office];
        if (!term) continue;
        var valid = validTerm(term);
        if (valid && term.holderKind === 'character') {
          var holder = state.chars[term.holderId];
          if (holder && !FB.systemEnabled(state, 'guild_elections', { character:holder })) continue;
          var current = holder && !holder.dead ? guildCurrentScope(state, holder) : null;
          valid = !!(current && current.key === key);
        }
        if (valid && state.turn < Number(term.endTurn)) continue;
        downgradeGuildHolder(state, term, office, scope);
        delete scope.offices[office];
        if (!silent && term && term.holderKind === 'character' &&
            state.chars[term.holderId]) {
          FB.news(state, FB.msg('news.election.guild_term_ended',
            '🏅 {name}’s term in guild office ends; the bench is vacant again.',
            { name:state.chars[term.holderId].name }));
        }
      }
      if (!scope.offices.officer && !scope.offices.guildmaster) {
        delete store.guildScopes[key];
      }
    }
  }

  function grandfatherGuildTerms(state, store) {
    if (!FB.systemAvailable(state, 'guild_elections')) return;
    if (!FB.householdWorkers || !FB.careerOf) return;
    /* Cheap probe before the household-wide character scans: an officer rank
       only ever exists on an already-created career record (elections set it
       together with the term record, repairs never invent one), so a raw
       peek at career.guildRank finds every day the full pass could act on.
       The pass itself is unchanged and idempotent when nothing needs
       backfilling. */
    var anyOfficer = false;
    for (var probeId in state.chars) {
      var probeChar = state.chars[probeId];
      var probeCareer = probeChar && probeChar.career;
      if (probeCareer && GUILD_ORDER[probeCareer.guildRank] >= GUILD_ORDER.officer) {
        anyOfficer = true;
        break;
      }
    }
    if (!anyOfficer) return;
    var workers = FB.householdWorkers(state);
    for (var i = 0; i < workers.length; i++) {
      var c = workers[i];
      if (!c || c.dead) continue;
      if (!FB.systemEnabled(state, 'guild_elections', { character:c })) continue;
      var current = guildCurrentScope(state, c);
      var career = current && current.career;
      if (!career || GUILD_ORDER[career.guildRank] < GUILD_ORDER.officer) continue;
      var scope = guildScope(state, career.profession,
        current.provinceId, true);
      if (!scope.offices.officer) {
        scope.offices.officer = termRecord('character', c.id, state,
          1440, 'legacy_officer');
      }
      if (career.guildRank === 'guildmaster' && !scope.offices.guildmaster) {
        scope.offices.guildmaster = termRecord('character', c.id, state,
          1800, 'legacy_guildmaster');
        scope.offices.officer.endTurn = Math.max(
          scope.offices.officer.endTurn,
          scope.offices.guildmaster.endTurn);
      }
    }
  }

  /* The seats named by the confirmation privileges on record, before asking
     whether the royal council is in use at all. */
  function confirmationSeatIds(state) {
    const records = state && Array.isArray(state.privileges) ? state.privileges : [], seats = [];
    for (const record of records) {
      const def = record && privilegeDef(record.defId), effect = def && def.effect;
      if (!effect || effect.kind !== 'council_confirmation' ||
          isFinite(Number(record.endTurn)) && state.turn >= record.endTurn) continue;
      for (const id of effect.seats || []) if (seats.indexOf(id) < 0) seats.push(id);
    }
    return seats;
  }
  function electiveCouncilSeatIds(state) {
    return FB.systemEnabled(state, 'royal_council') ? confirmationSeatIds(state) : [];
  }

  FB.electiveCouncilSeatIds = electiveCouncilSeatIds;
  FB.councilSeatRequiresConfirmation = function (state, seatId) {
    return electiveCouncilSeatIds(state).indexOf(seatId) >= 0;
  };

  function councilElectionDefinition(seatId) {
    const table = FBDATA.elections || {};
    for (const id of Object.keys(table)) if (table[id].kind === 'council' && table[id].office === seatId) return id;
    return null;
  }

  /* Both term passes run in the daily repair. Without a term on record, or a
     seat that needs one, they change nothing, so whether the council is in
     use is asked last. */
  function ensureCouncilTerms(state, store) {
    var council = state.council;
    if (!council || !council.seats) return;
    var seats = confirmationSeatIds(state);
    if (!seats.length && !Object.keys(store.councilTerms).length) return;
    if (!FB.systemEnabled(state, 'royal_council')) return;
    for (var i = 0; i < seats.length; i++) {
      var seatId = seats[i];
      var holderId = council.seats[seatId];
      var term = store.councilTerms[seatId];
      if (term && (!validTerm(term) || term.holderKind !== 'realm' ||
          term.holderId !== holderId)) delete store.councilTerms[seatId];
      if (holderId && !store.councilTerms[seatId]) {
        var def = electionDef(councilElectionDefinition(seatId));
        store.councilTerms[seatId] = termRecord('realm', holderId, state,
          def && def.termDays, 'charter_incumbent');
      }
    }
    for (var key in store.councilTerms) {
      if (!own(store.councilTerms, key)) continue;
      if (seats.indexOf(key) < 0) delete store.councilTerms[key];
    }
  }

  function expireCouncilTerms(state, store, silent) {
    if (!Object.keys(store.councilTerms).length) return;
    if (!FB.systemEnabled(state, 'royal_council')) return;
    var council = state.council;
    for (var seatId in store.councilTerms) {
      if (!own(store.councilTerms, seatId)) continue;
      var term = store.councilTerms[seatId];
      var valid = validTerm(term) && term.holderKind === 'realm' &&
        council && council.seats && council.seats[seatId] === term.holderId &&
        state.realms[term.holderId] && state.realms[term.holderId].alive &&
        state.realms[term.holderId].liege === 'player';
      if (valid && state.turn < term.endTurn) continue;
      if (council && council.seats &&
          council.seats[seatId] === (term && term.holderId)) {
        council.seats[seatId] = null;
      }
      delete store.councilTerms[seatId];
      if (!silent && term && state.realms[term.holderId]) {
        FB.news(state, FB.msg('news.election.council_term_ended',
          { forms:{ select:'value', param:'office', cases:{
            treasurer:'🏛 The protected term of {ruler} ends; the Treasury awaits a new nominee.',
            constable:'🏛 The protected term of {ruler} ends; the Constabulary awaits a new nominee.',
            other:'🏛 The protected term of {ruler} ends; the office awaits a new nominee.'
          } } }, {
            ruler:state.realms[term.holderId].ruler.name, office:seatId
          }));
      }
    }
  }

  function cooldownKey(kind, office, candidateId) {
    return kind + ':' + office + ':' + candidateId;
  }

  function cooldownRemaining(state, kind, office, candidateId) {
    var store = electionStore(state, false);
    var end = store && store.cooldowns &&
      Number(store.cooldowns[cooldownKey(kind, office, candidateId)]);
    return isFinite(end) ? Math.max(0, Math.ceil(end - state.turn)) : 0;
  }

  function setCooldown(state, kind, office, candidateId, days) {
    var store = electionStore(state, true);
    store.cooldowns[cooldownKey(kind, office, candidateId)] =
      state.turn + Math.max(1, Math.round(finite(days, 360)));
  }

  function activeElectionValid(state, active) {
    var def = active && electionDef(active.definitionId);
    if (def && !FB.systemContentEnabled(state, def, active.candidateId
        ? { character:active.candidateId } : undefined)) return false;
    if (!def || !active.id || active.kind !== def.kind ||
        active.office !== def.office || !isFinite(Number(active.startedTurn)) ||
        !isFinite(Number(active.expiresTurn))) return false;
    if (active.kind === 'guild') {
      var c = state.chars[active.candidateId];
      var current = c && !c.dead ? guildCurrentScope(state, c) : null;
      return !!(current && current.profession === active.profession &&
        !(FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, c.id)) &&
        current.provinceId === active.scopeId);
    }
    if (active.kind === 'council') {
      var realm = state.realms[active.nomineeRealmId];
      return !!(FB.station.isRoyal(state.player, state) && realm && realm.alive &&
        realm.liege === 'player' &&
        !(FB.intrigueRealmRulerCaptive &&
          FB.intrigueRealmRulerCaptive(state, active.nomineeRealmId)) &&
        realm.ruler && isFinite(Number(active.nomineeGeneration)) &&
        Number(realm.ruler.generation || 0) ===
          Number(active.nomineeGeneration) &&
        FB.councilSeatRequiresConfirmation(state, active.office));
    }
    return false;
  }

  function archiveElection(state, record) {
    var store = electionStore(state, true);
    store.history.push(record);
    if (store.history.length > HISTORY_LIMIT) {
      store.history.splice(0, store.history.length - HISTORY_LIMIT);
    }
  }

  function expireActiveElection(state, store, silent) {
    var definition = store.active && electionDef(store.active.definitionId);
    if (definition && !FB.systemContentEnabled(state, definition, store.active.candidateId
        ? { character:store.active.candidateId } : undefined)) return;
    var active = store.active;
    if (!active) return;
    if (activeElectionValid(state, active) &&
        state.turn < Number(active.expiresTurn)) return;
    var def = electionDef(active.definitionId);
    if (def) {
      setCooldown(state, active.kind, active.office,
        active.kind === 'guild' ? active.candidateId : active.nomineeRealmId,
        def.defeatCooldownDays);
    }
    archiveElection(state, {
      id:active.id, definitionId:active.definitionId, kind:active.kind,
      office:active.office, candidateId:active.candidateId || null,
      nomineeRealmId:active.nomineeRealmId || null,
      nomineeGeneration:active.nomineeGeneration === undefined
        ? null : active.nomineeGeneration,
      resolvedTurn:state.turn, result:'expired'
    });
    store.active = null;
    if (!silent) {
      FB.news(state, FB.msg('news.election.expired',
        '🗳 The election campaign expires without a recorded vote.', {}));
    }
  }

  function repairElectionStore(state, silent, skipLegacyOfficers) {
    var store = electionStore(state, true);
    for (var key in store.cooldowns) {
      if (!own(store.cooldowns, key) ||
          !isFinite(Number(store.cooldowns[key])) ||
          Number(store.cooldowns[key]) <= state.turn) {
        delete store.cooldowns[key];
      }
    }
    store.history = store.history.filter(function (row) {
      return !!(row && typeof row === 'object' && !Array.isArray(row) &&
        typeof row.id === 'string' && electionDef(row.definitionId));
    });
    if (store.history.length > HISTORY_LIMIT) {
      store.history.splice(0, store.history.length - HISTORY_LIMIT);
    }
    expireGuildTerms(state, store, silent);
    if (!skipLegacyOfficers) grandfatherGuildTerms(state, store);
    expireCouncilTerms(state, store, silent);
    ensureCouncilTerms(state, store);
    expireActiveElection(state, store, silent);
    return store;
  }

  function baseGuildElectionStatus(state, c, definitionId) {
    var def = electionDef(definitionId);
    if (!def || !FB.systemContentEnabled(state, def, { character:c })) {
      return { ready:false, missing:[FB.T('No valid guild electorate is available.')] };
    }
    var career = c && FB.careerOf ? FB.careerOf(state, c) : null;
    var current = c && guildCurrentScope(state, c);
    var missing = [];
    if (!career || !current || !FBDATA.careers[career.profession] ||
        !FBDATA.careers[career.profession].guild) {
      return { ready:false, missing:[FB.T('No valid guild electorate is available.')] };
    }
    if (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, c.id)) {
      missing.push(FB.T('A captive cannot seek a new guild office.'));
    }
    if (c.id === state.player.charId && FB.station.isLanded(state.player, state)) {
      missing.push(FB.T('A landed ruler keeps the calling as biography and cannot seek a local guild office.'));
    }
    if (GUILD_ORDER[career.guildRank] < GUILD_ORDER[def.requiredRank]) {
      missing.push(FB.T('Requires guild rank {rank}.', {
        rank:FB.guildTitle({ guildRank:def.requiredRank })
      }));
    }
    var stewardship = FB.skillOf(c, 'ste');
    if (stewardship < finite(def.stewardship, 0)) {
      missing.push(FB.T('Stewardship {needed} (now {current})', {
        needed:def.stewardship, current:stewardship
      }));
    }
    if (FB.professionHasRole(career.profession, 'trading') && finite(def.merchantLearning, 0)) {
      var learning = FB.skillOf(c, 'lea');
      if (!FB.traitMechanic(c, 'literacy')) {
        missing.push(FB.T('Lettered'));
      }
      if (learning < def.merchantLearning) {
        missing.push(FB.T('Learning {needed} (now {current})', {
          needed:def.merchantLearning, current:learning
        }));
      }
    }
    if (state.player.prestige < finite(def.prestige, 0)) {
      missing.push(FB.T('{needed} prestige (now {current})', {
        needed:def.prestige, current:Math.floor(state.player.prestige)
      }));
    }
    if (career.guildStanding < finite(def.guildStanding, 0)) {
      missing.push(FB.T('Guild Standing {needed} (now {current})', {
        needed:def.guildStanding,
        current:Math.round(career.guildStanding || 0)
      }));
    }
    if (state.player.gold < finite(def.nominationCost, 0)) {
      missing.push(FB.T('{money:gold} in nomination expenses', {
        gold:def.nominationCost
      }));
    }
    var store = electionStore(state, false);
    if (store && store.active) {
      missing.push(FB.T('Another election campaign is already active.'));
    }
    var cooldown = cooldownRemaining(state, 'guild', def.office, c.id);
    if (cooldown) {
      missing.push(FB.T('Future candidacy cooldown: {days} days remain.', {
        days:cooldown
      }));
    }
    var scope = guildScope(state, career.profession,
      state.player.provinceId, false);
    var term = scope && scope.offices && scope.offices[def.office];
    if (validTerm(term) && state.turn < term.endTurn) {
      missing.push(FB.T('The office is not vacant; the current term has {days} days remaining.', {
        days:Math.ceil(term.endTurn - state.turn)
      }));
    }
    if (def.office === 'guildmaster') {
      var officer = scope && scope.offices && scope.offices.officer;
      if (!validTerm(officer) || officer.holderKind !== 'character' ||
          officer.holderId !== c.id || state.turn >= officer.endTurn) {
        missing.push(FB.T('The candidate must hold a current guild-officer term.'));
      } else if (state.turn - officer.startTurn <
          finite(def.minimumOfficeDays, 0)) {
        missing.push(FB.T('Requires {days} days of service as an officer; {remaining} remain.', {
          days:def.minimumOfficeDays,
          remaining:def.minimumOfficeDays - (state.turn - officer.startTurn)
        }));
      }
    }
    return {
      ready:!missing.length,
      definitionId:definitionId,
      def:def,
      candidate:c,
      career:career,
      profession:career.profession,
      scopeId:current.provinceId,
      office:def.office,
      cost:finite(def.nominationCost, 0),
      termDays:finite(def.termDays, 1440),
      missing:missing,
      vacancy:!(validTerm(term) && state.turn < term.endTurn)
    };
  }

  FB.guildElectionStatus = function (state, c, office) {
    var id = office === 'guildmaster' ? 'guildmaster' : 'guild_officer';
    return baseGuildElectionStatus(state, c, id);
  };

  FB.guildElectionStep = function (state, c, step) {
    if (!step || (step.to !== 'officer' && step.to !== 'guildmaster')) return step;
    if (!FB.systemEnabled(state, 'guild_elections', { character:c })) return null;
    var status = FB.guildElectionStatus(state, c, step.to);
    if (!status.def) return null;
    var out = {};
    for (var key in step) if (own(step, key)) out[key] = step[key];
    out.election = true;
    out.definitionId = status.definitionId;
    out.cost = status.cost;
    out.termDays = status.termDays;
    out.need = finite(status.def.stewardship, 0);
    out.prestige = finite(status.def.prestige, 0);
    out.learning = FB.professionHasRole(status.career.profession, 'trading')
      ? finite(status.def.merchantLearning, 0) : 0;
    out.lettered = !out.learning ||
      !!FB.traitMechanic(c, 'literacy');
    out.missing = status.missing;
    out.blocked = !status.ready;
    out.vacancy = status.vacancy;
    return out;
  };

  FB.beginGuildElection = function (state, c, office) {
    var status = FB.guildElectionStatus(state, c, office);
    if (!status.ready) return false;
    var store = electionStore(state, true);
    state.player.gold -= status.cost;
    store.active = {
      id:'election:' + status.definitionId + ':' + state.turn + ':' + c.id,
      definitionId:status.definitionId,
      kind:'guild', office:status.office,
      candidateId:c.id, profession:status.profession,
      scopeId:status.scopeId,
      startedTurn:state.turn,
      expiresTurn:state.turn + Math.max(1,
        Math.round(finite(status.def.campaignDays, 90))),
      tacticId:null
    };
    FB.news(state, FB.msg('news.election.guild_begins',
      '🗳 {name} enters the election for {office}; the nomination purse is spent.', {
        name:c.name,
        office:FB.dataParam('election', status.definitionId, 'name')
      }));
    return store.active;
  };

  FB.activeElection = function (state) {
    var store = electionStore(state, false);
    var active = store && store.active;
    return activeElectionValid(state, active) && state.turn < active.expiresTurn
      ? active : null;
  };

  FB.activeElectionForCharacter = function (state, cid) {
    var active = FB.activeElection(state);
    return active && active.kind === 'guild' && active.candidateId === cid
      ? active : null;
  };

  FB.activeCouncilElection = function (state, seatId) {
    var active = FB.activeElection(state);
    return active && active.kind === 'council' &&
      (!seatId || active.office === seatId) ? active : null;
  };

  function electionCandidateFacts(state, active) {
    if (active.kind === 'guild') {
      var c = state.chars[active.candidateId];
      var career = c && FB.careerOf(state, c);
      return {
        id:c.id, name:FB.fullName(c), characterId:c.id,
        standing:finite(career && career.guildStanding, 0),
        stewardship:FB.skillOf(c, 'ste'),
        diplomacy:FB.skillOf(c, 'dip'),
        martial:FB.skillOf(c, 'mar'),
        prestige:finite(state.player.prestige, 0),
        rank:0
      };
    }
    var realm = state.realms[active.nomineeRealmId];
    var snapshot = FB.realmRulerCharacterSnapshot
      ? FB.realmRulerCharacterSnapshot(state, active.nomineeRealmId) : null;
    return {
      id:active.nomineeRealmId,
      name:realm && realm.ruler ? realm.ruler.name : active.nomineeRealmId,
      realmId:active.nomineeRealmId,
      standing:FB.standingOf(state, {
        kind:'realm', id:active.nomineeRealmId
      }),
      stewardship:snapshot ? FB.skillOf(snapshot, 'ste') :
        finite(realm && realm.ruler && realm.ruler.ste, 6),
      diplomacy:snapshot ? FB.skillOf(snapshot, 'dip') :
        finite(realm && realm.ruler && realm.ruler.dip, 6),
      martial:snapshot ? FB.skillOf(snapshot, 'mar') :
        finite(realm && realm.ruler && realm.ruler.mar, 6),
      prestige:finite(state.player.prestige, 0),
      rank:finite(realm && realm.rank, 1)
    };
  }

  function electorateChance(state, active, def, electorate, facts) {
    var chance = finite(electorate.base, 0.4);
    var standingBase = active.kind === 'guild' ? 50 : 0;
    chance += (facts.standing - standingBase) *
      finite(electorate.standingRate, 0);
    chance += (facts.stewardship - 8) *
      finite(electorate.stewardshipRate, 0);
    chance += (facts.diplomacy - 6) *
      finite(electorate.diplomacyRate, 0);
    chance += (facts.martial - 6) *
      finite(electorate.martialRate, 0);
    chance += Math.max(-0.15, Math.min(0.15,
      (facts.prestige - 50) * finite(electorate.prestigeRate, 0)));
    chance += facts.rank * finite(electorate.rankRate, 0);
    var tactic = active.tacticId && def.tactics && def.tactics[active.tacticId];
    if (tactic && tactic.support) {
      chance += finite(tactic.support[electorate.id], 0);
    }
    return FB.clamp(chance, 0.10, 0.90);
  }

  FB.electionForecast = function (state, election) {
    var active = election || FB.activeElection(state);
    var def = active && electionDef(active.definitionId);
    if (!active || !def) return null;
    var facts = electionCandidateFacts(state, active);
    var electorates = [];
    var totalWeight = 0;
    var expected = 0;
    var defs = Array.isArray(def.electorates) ? def.electorates : [];
    for (var i = 0; i < defs.length; i++) {
      var electorate = defs[i];
      if (!electorate || typeof electorate.id !== 'string') continue;
      var weight = Math.max(1, Math.round(finite(electorate.weight, 1)));
      var chance = electorateChance(state, active, def, electorate, facts);
      totalWeight += weight;
      expected += chance * weight;
      electorates.push({
        id:electorate.id,
        index:i,
        weight:weight,
        supportChance:chance
      });
    }
    var candidateShare = totalWeight ? expected / totalWeight : 0;
    var candidates = [{
      id:facts.id, kind:active.kind === 'guild' ? 'character' : 'realm',
      characterId:facts.characterId || null,
      realmId:facts.realmId || null,
      support:candidateShare
    }];
    var rivals = Array.isArray(def.rivals) ? def.rivals : [];
    var remainder = Math.max(0, 1 - candidateShare);
    for (i = 0; i < rivals.length; i++) {
      var portion = rivals.length === 1 ? remainder :
        (i === 0 ? remainder * 0.6 : remainder * 0.4 / (rivals.length - 1));
      candidates.push({ id:rivals[i].id, kind:'abstract',
        definitionIndex:i, support:portion });
    }
    return {
      electionId:active.id,
      definitionId:active.definitionId,
      kind:active.kind,
      office:active.office,
      candidate:facts,
      candidates:candidates,
      electorates:electorates,
      totalWeight:totalWeight,
      majority:Math.floor(totalWeight / 2) + 1,
      expectedSupport:candidateShare,
      tacticId:active.tacticId,
      startedTurn:active.startedTurn,
      expiresTurn:active.expiresTurn,
      termDays:finite(def.termDays, 1440)
    };
  };

  FB.electionTacticStatus = function (state, tacticId) {
    var active = FB.activeElection(state);
    var def = active && electionDef(active.definitionId);
    var tactic = def && def.tactics && def.tactics[tacticId];
    var missing = [];
    if (!active || !tactic) return { ready:false, missing:[FB.T('No such election tactic is available.')] };
    if (active.tacticId) missing.push(FB.T('The campaign has already chosen its one election tactic.'));
    if (state.player.gold < finite(tactic.gold, 0)) {
      missing.push(FB.T('Requires {money:gold}; you have {money:current}.', {
        gold:tactic.gold, current:Math.floor(state.player.gold)
      }));
    }
    if (active.kind === 'guild' && finite(tactic.guildStanding, 0)) {
      var career = FB.careerOf(state, state.chars[active.candidateId]);
      if (!career || career.guildStanding < tactic.guildStanding) {
        missing.push(FB.T('Requires {standing} Guild Standing; currently {current}.', {
          standing:tactic.guildStanding,
          current:Math.round(career && career.guildStanding || 0)
        }));
      }
    }
    if (active.kind === 'council' && finite(tactic.authority, 0) &&
        (!state.council || FB.effectiveCrownAuthority(state) < tactic.authority)) {
      missing.push(FB.T('Requires {authority} {term:crown_authority.title}; currently {current}.', {
        authority:tactic.authority,
        current:Math.round(FB.effectiveCrownAuthority(state))
      }));
    }
    return {
      ready:!missing.length,
      tacticId:tacticId,
      gold:finite(tactic.gold, 0),
      guildStanding:finite(tactic.guildStanding, 0),
      authority:finite(tactic.authority, 0),
      missing:missing
    };
  };

  FB.chooseElectionTactic = function (state, tacticId) {
    var status = FB.electionTacticStatus(state, tacticId);
    var active = FB.activeElection(state);
    if (!active || !status.ready) return false;
    invalidateInstitutionInputs(state);
    state.player.gold -= status.gold;
    if (status.guildStanding) {
      var career = FB.careerOf(state, state.chars[active.candidateId]);
      career.guildStanding -= status.guildStanding;
    }
    if (status.authority && FB.councilAuthority) {
      FB.councilAuthority(state, -status.authority);
    }
    active.tacticId = tacticId;
    active.tacticTurn = state.turn;
    return true;
  };

  function abstractWinner(def, forecast) {
    var rivals = Array.isArray(def.rivals) ? def.rivals : [];
    if (!rivals.length) return 'opposition';
    var winner = rivals[0];
    var best = -1;
    for (var i = 1; i < forecast.candidates.length; i++) {
      if (forecast.candidates[i].support > best) {
        best = forecast.candidates[i].support;
        winner = rivals[forecast.candidates[i].definitionIndex] || winner;
      }
    }
    return winner.id;
  }

  function resolveGuildElection(state, active, def, won, forecast, winnerId) {
    var c = state.chars[active.candidateId];
    var career = FB.careerOf(state, c);
    var scope = guildScope(state, active.profession, active.scopeId, true);
    var term = termRecord(won ? 'character' : 'abstract',
      won ? c.id : winnerId, state, def.termDays, active.id);
    scope.offices[active.office] = term;
    if (won) {
      career.guildRank = active.office;
      career.guildStanding = Math.min(
        finite(FBDATA.balance.guildStandingMax, 100),
        finite(career.guildStanding, 0) +
          (active.office === 'guildmaster' ? 25 : 20));
      if (active.office === 'officer') state.player.prestige += 8;
      else {
        state.player.prestige += 20;
        var officer = scope.offices.officer;
        if (!validTerm(officer) || officer.holderKind !== 'character' ||
            officer.holderId !== c.id) {
          scope.offices.officer = termRecord('character', c.id, state,
            def.termDays, active.id);
        } else {
          officer.endTurn = Math.max(officer.endTurn, term.endTurn);
        }
      }
      if (c.id === state.player.charId) state.player.flags.guild_member = 1;
      FB.news(state, FB.msg('news.election.guild_won',
        { forms:{ select:'value', param:'rank', cases:{
          officer:'🏅 {name} wins the guild election and begins a fixed term as an officer.',
          guildmaster:'🏅 {name} wins the guild election and begins a fixed term as guildmaster.',
          other:'🏅 {name} wins the guild election and begins a fixed term.'
        } } }, { name:c.name, rank:active.office }));
    } else {
      setCooldown(state, 'guild', active.office, c.id,
        def.defeatCooldownDays);
      FB.news(state, FB.msg('news.election.guild_lost',
        '🗳 {name} loses the guild election; another candidate holds the office for the term.', {
          name:c.name
        }));
    }
    if (c.id === state.player.charId && FB.syncPlayerCareer) {
      FB.syncPlayerCareer(state);
    }
    return term;
  }

  function resolveCouncilElection(state, active, def, won) {
    var store = electionStore(state, true);
    if (won && FB.councilAppoint) {
      var result = FB.councilAppoint(state, active.office,
        active.nomineeRealmId, { confirmed:true });
      if (!result) won = false;
    }
    if (won) {
      store.councilTerms[active.office] = termRecord('realm',
        active.nomineeRealmId, state, def.termDays, active.id);
      var realm = state.realms[active.nomineeRealmId];
      FB.news(state, FB.msg('news.election.council_confirmed',
        '🏛 The chartered council confirms {ruler} for a protected term.', {
          ruler:realm && realm.ruler ? realm.ruler.name : active.nomineeRealmId
        }));
    } else {
      setCooldown(state, 'council', active.office,
        active.nomineeRealmId, def.defeatCooldownDays);
      FB.news(state, FB.msg('news.election.council_rejected',
        '🗳 The chartered council rejects the crown’s nominee; the existing holder or vacancy remains.', {}));
    }
    return won;
  }

  FB.resolveElection = function (state) {
    var active = FB.activeElection(state);
    var def = active && electionDef(active.definitionId);
    if (!active || !def || !active.tacticId) return false;
    var forecast = FB.electionForecast(state, active);
    var ballot = FB.politicalBallot(forecast.electorates);
    var outcomes = ballot.outcomes;
    var support = ballot.supportWeight;
    var won = support >= forecast.majority;
    var winnerId = won ? forecast.candidate.id : abstractWinner(def, forecast);
    var originalWon = won;
    if (active.kind === 'guild') {
      resolveGuildElection(state, active, def, won, forecast, winnerId);
    } else {
      won = resolveCouncilElection(state, active, def, won);
      if (!won && originalWon) winnerId = 'installation_failed';
    }
    var result = {
      id:active.id,
      definitionId:active.definitionId,
      kind:active.kind,
      office:active.office,
      candidateId:active.candidateId || null,
      nomineeRealmId:active.nomineeRealmId || null,
      nomineeGeneration:active.nomineeGeneration === undefined
        ? null : active.nomineeGeneration,
      profession:active.profession || null,
      scopeId:active.scopeId || null,
      tacticId:active.tacticId,
      outcomes:outcomes,
      supportWeight:support,
      totalWeight:forecast.totalWeight,
      majority:forecast.majority,
      passed:!!won,
      winnerId:winnerId,
      resolvedTurn:state.turn,
      result:won ? 'won' : 'lost'
    };
    archiveElection(state, result);
    electionStore(state, true).active = null;
    return result;
  };

  FB.withdrawElection = function (state) {
    var active = FB.activeElection(state);
    var def = active && electionDef(active.definitionId);
    if (!active || !def) return false;
    setCooldown(state, active.kind, active.office,
      active.kind === 'guild' ? active.candidateId : active.nomineeRealmId,
      Math.max(180, Math.round(finite(def.defeatCooldownDays, 360) / 2)));
    var result = {
      id:active.id, definitionId:active.definitionId, kind:active.kind,
      office:active.office, candidateId:active.candidateId || null,
      nomineeRealmId:active.nomineeRealmId || null,
      nomineeGeneration:active.nomineeGeneration === undefined
        ? null : active.nomineeGeneration,
      resolvedTurn:state.turn, result:'withdrawn'
    };
    archiveElection(state, result);
    electionStore(state, true).active = null;
    return result;
  };

  FB.councilAppointmentStatus = function (state, seatId, rid) {
    var requires = FB.councilSeatRequiresConfirmation(state, seatId);
    var definition = requires
      ? electionDef(councilElectionDefinition(seatId)) : null;
    var realm = rid && state.realms[rid];
    var missing = [];
    if (!FB.councilSeat || !FB.councilSeat(seatId, state)) {
      missing.push(FB.T('That great office does not exist.'));
    }
    if (!realm || !realm.alive || realm.liege !== 'player') {
      missing.push(FB.T('The nominee must be a living direct {term:vassal}.'));
    }
    var store = electionStore(state, false);
    if (requires && store && store.active) {
      missing.push(FB.T('Another election campaign is already active.'));
    }
    var term = store && store.councilTerms && store.councilTerms[seatId];
    var holder = state.council && state.council.seats &&
      state.council.seats[seatId];
    var terms = store && store.councilTerms || {};
    for (var protectedSeatId in terms) {
      if (!own(terms, protectedSeatId) || protectedSeatId === seatId) continue;
      var protectedTerm = terms[protectedSeatId];
      if (validTerm(protectedTerm) && protectedTerm.holderId === rid &&
          state.turn < protectedTerm.endTurn) {
        missing.push(FB.T('The nominee already holds another protected great office.'));
      }
    }
    if (requires && validTerm(term) && holder === term.holderId &&
        holder !== rid && state.turn < term.endTurn) {
      missing.push(FB.T('The confirmed holder has {days} protected days remaining.', {
        days:Math.ceil(term.endTurn - state.turn)
      }));
    }
    var cooldown = requires && rid
      ? cooldownRemaining(state, 'council', seatId, rid) : 0;
    if (cooldown) missing.push(FB.T('This nominee cannot stand again for {days} days.', {
      days:cooldown
    }));
    var cost = finite(definition && definition.nominationCost, 0);
    if (requires && state.player.gold < cost) {
      missing.push(FB.T('Requires {money:gold} in nomination expenses.', {
        gold:cost
      }));
    }
    return {
      ready:!missing.length,
      requiresConfirmation:requires,
      direct:!requires,
      seatId:seatId,
      nomineeRealmId:rid,
      cost:cost,
      term:validTerm(term) ? term : null,
      missing:missing
    };
  };

  FB.beginCouncilConfirmation = function (state, seatId, rid) {
    var status = FB.councilAppointmentStatus(state, seatId, rid);
    var definitionId = councilElectionDefinition(seatId);
    var def = electionDef(definitionId);
    if (!status.ready || !status.requiresConfirmation || !def) return false;
    var store = electionStore(state, true);
    state.player.gold -= status.cost;
    store.active = {
      id:'election:' + definitionId + ':' + state.turn + ':' + rid,
      definitionId:definitionId,
      kind:'council', office:seatId,
      nomineeRealmId:rid,
      nomineeGeneration:finite(state.realms[rid].ruler &&
        state.realms[rid].ruler.generation, 0),
      startedTurn:state.turn,
      expiresTurn:state.turn + Math.max(1,
        Math.round(finite(def.campaignDays, 60))),
      tacticId:null
    };
    return store.active;
  };

  FB.councilDismissalStatus = function (state, seatId) {
    var holder = state.council && state.council.seats &&
      state.council.seats[seatId];
    if (!holder) return { ready:false, reason:FB.T('The office is vacant.') };
    var store = electionStore(state, false);
    var term = store && store.councilTerms && store.councilTerms[seatId];
    if (FB.councilSeatRequiresConfirmation(state, seatId) &&
        validTerm(term) && term.holderId === holder && state.turn < term.endTurn) {
      return {
        ready:false,
        reason:FB.T('The charter protects this holder for {days} more days.', {
          days:Math.ceil(term.endTurn - state.turn)
        }),
        term:term
      };
    }
    return { ready:true, reason:null, term:validTerm(term) ? term : null };
  };

  function privilegeStore(state, create) {
    if (create) invalidateInstitutionInputs(state);
    var records = state && state.privileges;
    if (!Array.isArray(records) && create) records = state.privileges = [];
    return Array.isArray(records) ? records : [];
  }

  function privilegeRecordId(effectKind, effectId, scopeId) {
    return 'privilege:' + effectKind + ':' + effectId + ':' + scopeId;
  }

  function upsertPrivilege(state, next) {
    var records = privilegeStore(state, true);
    for (var i = 0; i < records.length; i++) {
      if (records[i] && records[i].id === next.id) {
        var grantedTurn = records[i].grantedTurn;
        records[i] = next;
        if (isFinite(Number(grantedTurn))) records[i].grantedTurn = grantedTurn;
        return records[i];
      }
    }
    records.push(next);
    return next;
  }

  function modifierPrivilegeDefinition(modifierId, sourceEventId, preferredId) {
    if (preferredId && privilegeDef(preferredId)) return preferredId;
    var candidates = [];
    var defs = FBDATA.privileges || {};
    for (var id in defs) {
      if (!own(defs, id)) continue;
      var def = privilegeDef(id);
      if (!def || !def.effect || def.effect.kind !== 'modifier' ||
          def.effect.id !== modifierId) continue;
      candidates.push({ id:id, def:def });
    }
    candidates.sort(function (a, b) {
      var aMatch = Array.isArray(a.def.sourceEvents) &&
        a.def.sourceEvents.indexOf(sourceEventId) >= 0;
      var bMatch = Array.isArray(b.def.sourceEvents) &&
        b.def.sourceEvents.indexOf(sourceEventId) >= 0;
      if (aMatch !== bMatch) return aMatch ? -1 : 1;
      var aSpecific = Array.isArray(a.def.sourceEvents);
      var bSpecific = Array.isArray(b.def.sourceEvents);
      if (aSpecific !== bSpecific) return aSpecific ? 1 : -1;
      return finite(a.def.order, 99) - finite(b.def.order, 99) ||
        compareId(a.id, b.id);
    });
    return candidates.length ? candidates[0].id : null;
  }

  /* read, when given, keeps each county's records for one pass that changes no
     county modifier, so many privileges in a county read them once. */
  function modifierRecord(state, modifierId, pid, read) {
    var records = read && read[pid];
    if (!records) {
      records = FB.countyModifierRecords
        ? FB.countyModifierRecords(state, pid) : [];
      if (read) read[pid] = records;
    }
    for (var i = 0; i < records.length; i++) {
      if (records[i].id === modifierId) return records[i];
    }
    return null;
  }

  function inferredGrantor(state, sourceEventId) {
    if (sourceEventId && sourceEventId.indexOf('parliament_') === 0 &&
        state.player.liege) return { type:'realm', id:state.player.liege };
    if (sourceEventId && sourceEventId.indexOf('council_') === 0) {
      return { type:'realm', id:'player' };
    }
    return { type:FB.station.isLanded(state.player, state) ? 'realm' : 'local',
      id:FB.station.isLanded(state.player, state) ? 'player' : null };
  }

  FB.recordModifierPrivilege = function (state, modifierId, pid, options) {
    options = options || {};
    var sourceEventId = options.sourceEventId || null;
    var defId = modifierPrivilegeDefinition(modifierId, sourceEventId,
      options.privilegeDefId);
    var def = defId && privilegeDef(defId);
    var effectRecord = def && modifierRecord(state, modifierId, pid);
    if (!def || !effectRecord) return null;
    var grantor = options.grantor || inferredGrantor(state, sourceEventId);
    var holderType = def.holderTypes && def.holderTypes.indexOf('faith') >= 0
      ? 'faith' : 'county';
    var province = FB.world.byId[pid];
    var holderId = holderType === 'faith'
      ? (province && FB.countyReligion
        ? FB.countyReligion(state, pid) : province && province.religion) ||
        (playerChar(state) || {}).religion
      : pid;
    var next = {
      id:privilegeRecordId('modifier', modifierId, pid),
      defId:defId,
      holderType:holderType,
      holderId:holderId || pid,
      grantorType:grantor.type || 'realm',
      grantorId:grantor.id || null,
      scopeType:'county', scopeId:pid,
      sourceType:options.sourceType || (sourceEventId ? 'event' : 'legacy'),
      sourceId:options.sourceId || sourceEventId || null,
      effectKind:'modifier', effectId:modifierId,
      grantedTurn:state.turn,
      revocationRule:def.revocation || 'protected_term'
    };
    if (isFinite(Number(effectRecord.endTurn))) {
      next.endTurn = Number(effectRecord.endTurn);
    }
    return upsertPrivilege(state, next);
  };

  FB.removePrivilegeForModifier = function (state, modifierId, pid) {
    var records = privilegeStore(state, false);
    var id = privilegeRecordId('modifier', modifierId, pid);
    for (var i = records.length - 1; i >= 0; i--) {
      if (records[i] && records[i].id === id) records.splice(i, 1);
    }
  };

  function monopolyPrivilegeRecord(state, slot, contract) {
    var holderType = slot === 'outgoing' ? 'guild' : 'house';
    var holderId = slot === 'outgoing'
      ? 'local_guild:' + contract.profession + ':' + contract.scopeId
      : state.player.charId;
    var scopeType = contract.scope === 'province' ? 'county' : 'realm';
    return {
      id:'privilege:guild_monopoly:' + contract.contractId,
      defId:'guild_monopoly',
      holderType:holderType, holderId:holderId,
      grantorType:contract.grantorKind === 'realm' ||
        contract.grantorKind === 'player' ? 'realm' : 'local',
      grantorId:contract.grantorId || null,
      scopeType:scopeType,
      scopeId:contract.scopeId,
      sourceType:'charter', sourceId:contract.contractId,
      effectKind:'guild_monopoly', effectId:contract.contractId,
      grantedTurn:contract.startTurn,
      endTurn:contract.endTurn,
      revocationRule:'term_only',
      profession:contract.profession,
      monopolySlot:slot,
      enterpriseBonus:finite(contract.enterpriseBonus, 0),
      taxBonus:finite(contract.taxBonus, 0),
      rulerFee:finite(contract.rulerFee, 0),
      popularOpinion:finite(contract.popularOpinion, 0)
    };
  }

  function consentPrivilegeRecord(state) {
    return {
      id:'privilege:obligation:revocationConsent:' + state.player.liege,
      defId:'consent_of_estates',
      holderType:'institution', holderId:'estates:' + state.player.liege,
      grantorType:'realm', grantorId:state.player.liege,
      scopeType:'realm', scopeId:state.player.liege,
      sourceType:'law', sourceId:'revocation_consent',
      effectKind:'obligation', effectId:'revocationConsent',
      grantedTurn:state.turn,
      revocationRule:'estates_vote'
    };
  }

  function privilegeEffectStillActive(state, record, read) {
    if (record.effectKind === 'modifier') {
      return !!modifierRecord(state, record.effectId, record.scopeId, read);
    }
    if (record.effectKind === 'guild_monopoly') {
      return !!(FB.guildMonopolyByContract &&
        FB.guildMonopolyByContract(state, record.effectId));
    }
    if (record.effectKind === 'obligation') {
      var realm = state.realms[record.scopeId];
      return !!(state.player.liege === record.scopeId && realm &&
        realm.obl && realm.obl.revocationConsent);
    }
    if (record.effectKind === 'council_confirmation') {
      return FB.station.mayHoldCouncil(state.player, state) && record.scopeId === 'player';
    }
    return false;
  }

  function repairPrivileges(state, skipLegacyModifiers) {
    var records = privilegeStore(state, true);
    var repaired = [];
    var seen = {};
    var read = Object.create(null);
    for (var i = 0; i < records.length; i++) {
      var record = records[i];
      if (!record || typeof record !== 'object' || Array.isArray(record) ||
          typeof record.id !== 'string' || !privilegeDef(record.defId) ||
          typeof record.holderType !== 'string' ||
          typeof record.scopeType !== 'string' ||
          typeof record.scopeId !== 'string' ||
          (isFinite(Number(record.endTurn)) &&
           Number(record.endTurn) <= state.turn) ||
          !privilegeEffectStillActive(state, record, read) || seen[record.id]) {
        continue;
      }
      seen[record.id] = 1;
      repaired.push(record);
    }
    state.privileges = repaired;

    /* Add/remove modifier APIs maintain privilege provenance live. The full
       county sweep is only for load-time legacy repair, not every daily tick. */
    if (!skipLegacyModifiers) {
      var county = state.modifiers && state.modifiers.county || {};
      for (var pid in county) {
        if (!own(county, pid)) continue;
        var modifierRecords = FB.countyModifierRecords
          ? FB.countyModifierRecords(state, pid) : [];
        for (i = 0; i < modifierRecords.length; i++) {
          var modifier = modifierRecords[i];
          var existingId = privilegeRecordId('modifier', modifier.id, pid);
          if (!seen[existingId]) {
            var added = FB.recordModifierPrivilege(state, modifier.id, pid, {
              sourceEventId:modifier.sourceEventId || null,
              sourceType:modifier.sourceEventId ? 'event' : 'legacy'
            });
            if (added) seen[existingId] = 1;
          }
        }
      }
    }
    if (FB.ensureGuildMonopolies) {
      var slots = FB.ensureGuildMonopolies(state);
      for (var slotIndex = 0; slotIndex < 2; slotIndex++) {
        var slot = slotIndex ? 'outgoing' : 'incoming';
        var contract = FB.guildMonopolyActive(state, slot);
        if (contract && !contract.lawId) upsertPrivilege(state,
          monopolyPrivilegeRecord(state, slot, contract));
      }
    }
    var liege = state.player.liege && state.realms[state.player.liege];
    if (liege && liege.obl && liege.obl.revocationConsent) {
      upsertPrivilege(state, consentPrivilegeRecord(state));
    }
    return state.privileges;
  }

  FB.privilegeSummary = function (state) {
    var records = privilegeStore(state, false).filter(function (record) {
      return !!(record && privilegeDef(record.defId) &&
        FB.systemContentEnabled(state, privilegeDef(record.defId), { standing:true }) &&
        (!isFinite(Number(record.endTurn)) || state.turn < record.endTurn));
    }).map(function (record) {
      return {
        id:record.id,
        defId:record.defId,
        holderType:record.holderType,
        holderId:record.holderId,
        grantorType:record.grantorType,
        grantorId:record.grantorId,
        scopeType:record.scopeType,
        scopeId:record.scopeId,
        sourceType:record.sourceType,
        sourceId:record.sourceId,
        effectKind:record.effectKind,
        effectId:record.effectId,
        grantedTurn:record.grantedTurn,
        endTurn:isFinite(Number(record.endTurn)) ? record.endTurn : null,
        remainingDays:isFinite(Number(record.endTurn))
          ? Math.max(0, Math.ceil(record.endTurn - state.turn)) : null,
        revocationRule:record.revocationRule,
        profession:record.profession || null,
        monopolySlot:record.monopolySlot || null,
        enterpriseBonus:finite(record.enterpriseBonus, 0),
        taxBonus:finite(record.taxBonus, 0),
        rulerFee:finite(record.rulerFee, 0),
        popularOpinion:finite(record.popularOpinion, 0)
      };
    });
    records.sort(function (a, b) {
      var ad = privilegeDef(a.defId) || {};
      var bd = privilegeDef(b.defId) || {};
      return finite(ad.order, 99) - finite(bd.order, 99) ||
        compareId(a.id, b.id);
    });
    return records;
  };

  FB.hasPrivilege = function (state, defId, scopeId) {
    if (!FB.systemContentEnabled(state, privilegeDef(defId), { standing:true })) return false;
    var records = privilegeStore(state, false);
    for (var i = 0; i < records.length; i++) {
      var record = records[i];
      if (record && record.defId === defId && privilegeDef(record.defId) &&
          (!scopeId || record.scopeId === scopeId) &&
          (!isFinite(Number(record.endTurn)) || state.turn < record.endTurn)) return true;
    }
    return false;
  };

  FB.privilegeGrantStatus = function (state, defId) {
    var def = privilegeDef(defId);
    if (!def || !def.effect || !FB.systemContentEnabled(state, def)) {
      return {
        ready:false,
        reason:FB.T('That privilege is not recognized.'),
        missingTech:[]
      };
    }
    var technology = FB.techRequirementStatus
      ? FB.techRequirementStatus(state, def.requiresTech) : {
          ready:!def.requiresTech || FB.techRequirementMet(state, def.requiresTech),
          requirements:[], missing:[]
        };
    if (!technology.ready) {
      return {
        ready:false,
        techLocked:true,
        requiredTech:technology.requirements,
        missingTech:technology.missing,
        reason:FB.techRequirementReason
          ? FB.techRequirementReason(state, def.requiresTech) : ''
      };
    }
    return { ready:true, reason:'', missingTech:[] };
  };

  FB.grantPrivilege = function (state, defId, options) {
    options = options || {};
    var def = privilegeDef(defId);
    if (!def || !def.effect) return false;
    var status = FB.privilegeGrantStatus(state, defId);
    if (!status.ready && !options.grandfathered) return false;
    var effect = def.effect;
    if (effect.kind === 'modifier') {
      var pid = options.scopeId || state.player.provinceId;
      if (!pid || !FB.addModifier(state, effect.id, pid, {
          sourceEventId:options.sourceId || null,
          privilegeDefId:defId,
          sourceType:options.sourceType || 'grant',
          grantor:options.grantor || { type:'realm', id:'player' }
        })) return false;
      return FB.recordModifierPrivilege(state, effect.id, pid, {
        sourceEventId:options.sourceId || null,
        privilegeDefId:defId,
        sourceType:options.sourceType || 'grant',
        sourceId:options.sourceId || null,
        grantor:options.grantor || { type:'realm', id:'player' }
      });
    }
    if (effect.kind === 'obligation' && state.player.liege) {
      var realm = state.realms[state.player.liege];
      if (!realm) return false;
      realm.obl = realm.obl || {};
      realm.obl.revocationConsent = true;
      return upsertPrivilege(state, consentPrivilegeRecord(state));
    }
    if (effect.kind === 'council_confirmation' && FB.station.mayHoldCouncil(state.player, state)) {
      var record = {
        id:'privilege:council_confirmation:' + defId + ':player',
        defId:defId,
        holderType:'institution', holderId:'council:player',
        grantorType:options.grantorType || 'realm',
        grantorId:options.grantorId || 'player',
        scopeType:'realm', scopeId:'player',
        sourceType:options.sourceType || 'charter',
        sourceId:options.sourceId || null,
        effectKind:'council_confirmation', effectId:defId,
        grantedTurn:state.turn,
        revocationRule:def.revocation || 'council_consent'
      };
      upsertPrivilege(state, record);
      ensureCouncilTerms(state, electionStore(state, true));
      return record;
    }
    return false;
  };

  FB.privilegeRevocationStatus = function (state, recordId) {
    var record = null;
    var records = privilegeStore(state, false);
    for (var i = 0; i < records.length; i++) {
      if (records[i] && records[i].id === recordId) record = records[i];
    }
    if (!record) return { ready:false, reason:FB.T('That privilege is no longer active.') };
    if (record.effectKind !== 'modifier') {
      return { ready:false, reason:FB.T('This charter cannot be revoked unilaterally through this authority.') };
    }
    var local = record.scopeId === state.player.provinceId ||
      (state.player.provs || []).indexOf(record.scopeId) >= 0;
    if (!FB.station.isLanded(state.player, state) || !local) {
      return { ready:false, reason:FB.T('The privilege lies outside your present territorial authority.') };
    }
    return {
      ready:true,
      unlawful:true,
      record:record,
      reason:FB.T('Revoking before the protected term ends is unlawful and organizes opposition.')
    };
  };

  FB.revokePrivilege = function (state, recordId) {
    var status = FB.privilegeRevocationStatus(state, recordId);
    if (!status.ready || !status.record) return false;
    var record = status.record;
    if (!FB.removeModifier(state, record.effectId, record.scopeId,
        { notice:true })) return false;
    FB.removePrivilegeForModifier(state, record.effectId, record.scopeId);
    FB.adjustCountySupport(state, record.scopeId || state.player.provinceId, -10);
    FB.notePoliticalMistreatment(state, 'unlawful_privilege_revocation', {
      privilegeId:record.defId, scopeId:record.scopeId
    });
    if (record.holderType === 'faith') {
      FB.notePoliticalMistreatment(state, 'religious_persecution', {
        privilegeId:record.defId, scopeId:record.scopeId
      });
    }
    FB.addCollectiveOpposition(state,
      record.holderType === 'faith' ? 'faith' : 'commons',
      record.defId, 1);
    FB.news(state, FB.msg('news.privilege.revoked_unlawfully',
      '✊ A protected privilege is revoked before its term; organized opposition hardens.', {}));
    return true;
  };

  function demandStore(state, create) {
    if (create) invalidateInstitutionInputs(state);
    var store = state && state.collectiveDemands;
    if ((!store || typeof store !== 'object' || Array.isArray(store)) && create) {
      store = state.collectiveDemands = {};
    }
    if (!store || typeof store !== 'object' || Array.isArray(store)) return null;
    if (create) {
      if (!own(store, 'pending')) store.pending = null;
      if (!store.lastYears || typeof store.lastYears !== 'object' ||
          Array.isArray(store.lastYears)) store.lastYears = {};
      if (!store.opposition || typeof store.opposition !== 'object' ||
          Array.isArray(store.opposition)) store.opposition = {};
      if (!Array.isArray(store.mistreatment)) store.mistreatment = [];
    }
    return store;
  }

  FB.notePoliticalMistreatment = function (state, kind, details) {
    var store = demandStore(state, true);
    if (typeof kind !== 'string' || !kind) return false;
    var record = { kind:kind, turn:state.turn };
    details = details || {};
    for (var key in details) {
      if (own(details, key) && (typeof details[key] === 'string' ||
          typeof details[key] === 'number' || typeof details[key] === 'boolean')) {
        record[key] = details[key];
      }
    }
    store.mistreatment.push(record);
    store.mistreatment = store.mistreatment.filter(function (item) {
      return item && isFinite(Number(item.turn)) &&
        state.turn - Number(item.turn) <= MISTREATMENT_DAYS;
    }).slice(-24);
    return record;
  };

  function recentMistreatment(state, kind) {
    var store = demandStore(state, false);
    var rows = store && Array.isArray(store.mistreatment)
      ? store.mistreatment : [];
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i] && rows[i].kind === kind &&
          state.turn - finite(rows[i].turn, -Infinity) <= MISTREATMENT_DAYS) {
        out.push(rows[i]);
      }
    }
    return out;
  }

  FB.addCollectiveOpposition = function (state, constituency, privilegeId, amount) {
    var store = demandStore(state, true);
    var current = store.opposition[constituency];
    var level = current && finite(current.level, 0) || 0;
    store.opposition[constituency] = {
      constituency:constituency,
      privilegeId:privilegeId || null,
      level:FB.clamp(level + Math.max(1, Math.round(finite(amount, 1))), 1, 5),
      lastTurn:state.turn,
      lastYear:state.date.year
    };
    return store.opposition[constituency];
  };

  function demandResult(pressure, scopeId, reasons) {
    return pressure > 0 ? {
      pressure:Math.round(pressure), scopeId:scopeId,
      reasons:reasons || []
    } : false;
  }

  FB.fns = FB.fns || {};
  FB.fns.collective_demand_commons = function (state, definition) {
    if (!definition || !privilegeDef(definition.privilege)) return false;
    var counties = (state.player.provs || []).filter(function (pid) {
      return uprisingHeld(state, pid) && !FB.hasPrivilege(state, definition.privilege, pid);
    }).sort(function (a, b) { return FB.countyPopularSupport(state, a) - FB.countyPopularSupport(state, b) || compareId(a, b); });
    var pid = counties[0] || state.player.provinceId;
    var voice = FB.countyPopularSupport(state, pid);
    if (!pid || voice > -20 || FB.hasPrivilege(state, definition.privilege, pid)) {
      return false;
    }
    return demandResult(-voice + 10, pid,
      [{ id:'common_voice', value:voice }]);
  };

  FB.fns.collective_demand_tax = function (state, definition) {
    if (!definition || !privilegeDef(definition.privilege)) return false;
    var pid = state.player.provinceId;
    var taxes = recentMistreatment(state, 'extraordinary_tax');
    if (!pid || !taxes.length || FB.hasPrivilege(state, definition.privilege, pid)) {
      return false;
    }
    var voice = FB.countyPopularSupport(state, pid);
    return demandResult(35 + taxes.length * 12 + Math.max(0, -voice), pid,
      [{ id:'extraordinary_tax', value:taxes.length },
       { id:'common_voice', value:voice }]);
  };

  FB.fns.collective_demand_guild = function (state, definition) {
    if (!definition || !privilegeDef(definition.privilege)) return false;
    var pid = state.player.provinceId;
    if (!pid || !FB.hasModifier || !FB.hasModifier(state, 'contested_tolls', pid) ||
        FB.hasPrivilege(state, definition.privilege, pid)) return false;
    return demandResult(45 + Math.max(0, -FB.countyPopularSupport(state, pid)), pid,
      [{ id:'contested_tolls', value:1 }]);
  };

  FB.fns.collective_demand_sanctuary = function (state, definition) {
    if (!definition || !privilegeDef(definition.privilege)) return false;
    var pid = state.player.provinceId;
    var persecution = recentMistreatment(state, 'religious_persecution');
    var burden = pid && FB.hasModifier &&
      (FB.hasModifier(state, 'muster_burden', pid) ||
       FB.hasModifier(state, 'settlement_grudge', pid));
    if ((!burden && !persecution.length) ||
        FB.hasPrivilege(state, definition.privilege, pid) ||
        Object.keys(FBDATA.privileges).some(function (id) {
          var other = privilegeDef(id), effect = privilegeDef(definition.privilege).effect;
          return other && other.effect && other.effect.kind === effect.kind && other.effect.id === effect.id && FB.hasPrivilege(state, id, pid);
        })) return false;
    return demandResult(38 + persecution.length * 15 +
      Math.max(0, -FB.countyPopularSupport(state, pid)), pid,
      [{ id:'coercive_local_burden', value:burden ? 1 : 0 },
       { id:'religious_persecution', value:persecution.length }]);
  };

  FB.fns.collective_demand_magnates = function (state) {
    if (!FB.station.mayHoldCouncil(state.player, state) || electiveCouncilSeatIds(state).length > 0) {
      return false;
    }
    var vassals = FB.playerVassals ? FB.playerVassals(state) : [];
    if (!vassals.length) return false;
    var total = 0;
    for (var i = 0; i < vassals.length; i++) {
      total += FB.standingOf(state, { kind:'realm', id:vassals[i] });
    }
    var average = total / vassals.length;
    var authority = FB.effectiveCrownAuthority ? FB.effectiveCrownAuthority(state) : 50;
    var aggression = FB.aggressiveWarHistory
      ? FB.aggressiveWarHistory(state).length : 0;
    var revocations = recentMistreatment(state, 'revocation').length +
      recentMistreatment(state, 'unlawful_privilege_revocation').length;
    var pressure = Math.max(0, -average - 5) +
      Math.max(0, authority - 65) + aggression * 18 + revocations * 15;
    if (pressure < 35) return false;
    return demandResult(pressure, 'player', [
      { id:'vassal_standing', value:average },
      { id:'crown_authority', value:authority },
      { id:'aggressive_wars', value:aggression },
      { id:'revocations', value:revocations }
    ]);
  };

  FB.collectiveDemandCandidates = function (state) {
    var out = [];
    var defs = FBDATA.collectiveDemands || {};
    var store = demandStore(state, false);
    for (var id in defs) {
      if (!own(defs, id)) continue;
      var def = demandDef(id);
      if (!def || !FB.station.reaches(state.player, finite(def.minTier, 0), state) ||
          FB.station.exceeds(state.player, finite(def.maxTier, 7), state)) continue;
      var privilegeStatus = FB.privilegeGrantStatus
        ? FB.privilegeGrantStatus(state, def.privilege) : { ready:true };
      if (!privilegeStatus.ready) continue;
      var lastYear = store && store.lastYears &&
        Number(store.lastYears[id]);
      if (isFinite(lastYear) && state.date.year - lastYear <
          Math.max(1, Math.round(finite(def.cooldownYears, 3)))) continue;
      var gate = def.gate && FB.fns[def.gate];
      var result = gate ? gate(state, def) : false;
      if (!result || typeof result !== 'object') continue;
      var opposition = store && store.opposition &&
        store.opposition[def.constituency];
      out.push({
        id:id, def:def, pressure:finite(result.pressure, 0) +
          (opposition ? finite(opposition.level, 0) * 10 : 0),
        scopeId:result.scopeId || state.player.provinceId,
        reasons:Array.isArray(result.reasons) ? result.reasons : []
      });
    }
    out.sort(function (a, b) {
      return b.pressure - a.pressure ||
        finite(a.def.order, 99) - finite(b.def.order, 99) ||
        compareId(a.id, b.id);
    });
    return out;
  };

  function pendingDemandValid(state, pending) {
    var def = pending && demandDef(pending.definitionId);
    return !!(def && pending.id && pending.privilegeId === def.privilege &&
      pending.constituency === def.constituency &&
      isFinite(Number(pending.demandedTurn)) &&
      typeof pending.scopeId === 'string' &&
      (!pending.protagonistId || pending.protagonistId ===
        state.player.charId) &&
      (!pending.polityId || pending.polityId ===
        (state.player.liege || 'player')));
  }

  function repairDemandStore(state) {
    var store = demandStore(state, true);
    store.mistreatment = store.mistreatment.filter(function (record) {
      return !!(record && typeof record.kind === 'string' &&
        isFinite(Number(record.turn)) &&
        state.turn - Number(record.turn) <= MISTREATMENT_DAYS);
    }).slice(-24);
    if (store.pending && store.pending.technologyApproved === undefined) {
      store.pending.technologyApproved = true;
    }
    if (store.pending && !pendingDemandValid(state, store.pending)) {
      store.pending = null;
    }
    for (var key in store.lastYears) {
      if (!own(store.lastYears, key) || !demandDef(key) ||
          !isFinite(Number(store.lastYears[key]))) delete store.lastYears[key];
    }
    for (key in store.opposition) {
      if (!own(store.opposition, key)) continue;
      var row = store.opposition[key];
      if (!row || typeof row !== 'object' || !isFinite(Number(row.level)) ||
          !isFinite(Number(row.lastTurn))) delete store.opposition[key];
    }
    return store;
  }

  FB.collectiveDemandSummary = function (state) {
    var store = demandStore(state, false);
    var pending = store && pendingDemandValid(state, store.pending)
      ? store.pending : null;
    var opposition = [];
    var rows = store && store.opposition || {};
    for (var id in rows) {
      if (!own(rows, id)) continue;
      opposition.push({
        constituency:id,
        privilegeId:rows[id].privilegeId || null,
        level:finite(rows[id].level, 1),
        lastTurn:finite(rows[id].lastTurn, 0)
      });
    }
    opposition.sort(function (a, b) {
      return b.level - a.level || compareId(a.constituency, b.constituency);
    });
    return { pending:pending, opposition:opposition };
  };

  function queueCollectiveDemand(state) {
    var store = demandStore(state, true);
    if (store.pending || FB.activeElection(state)) return null;
    var candidates = FB.collectiveDemandCandidates(state);
    if (!candidates.length) return null;
    var selected = candidates[0];
    var def = selected.def;
    store.pending = {
      id:'demand:' + selected.id + ':' + state.turn,
      definitionId:selected.id,
      privilegeId:def.privilege,
      constituency:def.constituency,
      scopeId:String(selected.scopeId),
      polityId:state.player.liege || 'player',
      protagonistId:state.player.charId,
      demandedTurn:state.turn,
      demandedYear:state.date.year,
      pressure:selected.pressure,
      reasons:selected.reasons,
      technologyApproved:true
    };
    FB.queueEvent(state, 'collective_privilege_demand', {
      demandId:store.pending.id,
      definitionId:selected.id,
      privilegeId:def.privilege,
      constituency:def.constituency,
      locationId:String(selected.scopeId),
      privilege:FB.dataParam('privilege', def.privilege, 'name')
    });
    return store.pending;
  }

  FB.fns.collective_demand_valid = function (state, ctx) {
    var store = demandStore(state, false);
    var pending = store && store.pending;
    return !!(pendingDemandValid(state, pending) && ctx &&
      ctx.demandId === pending.id &&
      ctx.definitionId === pending.definitionId &&
      ctx.privilegeId === pending.privilegeId);
  };

  function demandHolder(state, pending) {
    const definition = privilegeDef(pending.privilegeId);
    if (definition && definition.effect && definition.effect.kind === 'council_confirmation') {
      return { type:'institution', id:'council:player' };
    }
    if (definition && definition.holderTypes.indexOf('faith') >= 0) {
      var province = FB.world.byId[pending.scopeId];
      return { type:'faith', id:(province && FB.countyReligion
        ? FB.countyReligion(state, pending.scopeId)
        : province && province.religion) ||
        (playerChar(state) || {}).religion };
    }
    return { type:'county', id:pending.scopeId };
  }

  function acceptDemand(state, ctx) {
    var store = demandStore(state, true);
    var pending = store.pending;
    if (!FB.fns.collective_demand_valid(state, ctx)) return false;
    var holder = demandHolder(state, pending);
    var granted = FB.grantPrivilege(state, pending.privilegeId, {
      scopeId:pending.scopeId,
      holderType:holder.type,
      holderId:holder.id,
      grantor:{ type:'realm', id:'player' },
      sourceType:'demand', sourceId:pending.id,
      grandfathered:pending.technologyApproved !== false
    });
    if (!granted) return false;
    FB.adjustCountySupport(state, pending.scopeId || state.player.provinceId, 6);
    if (pending.constituency === 'magnates') {
      var vassals = FB.playerVassals(state);
      for (var i = 0; i < vassals.length; i++) {
        FB.adjustStanding(state, { kind:'realm', id:vassals[i] }, 8,
          'collective_demand:accepted');
      }
      if (FB.councilAuthority) FB.councilAuthority(state, -10);
    }
    store.lastYears[pending.definitionId] = state.date.year;
    delete store.opposition[pending.constituency];
    store.pending = null;
    return true;
  }

  function refuseDemand(state, ctx, softened) {
    var store = demandStore(state, true);
    var pending = store.pending;
    if (!FB.fns.collective_demand_valid(state, ctx)) return false;
    var loss = softened ? 4 : 8;
    FB.adjustCountySupport(state, pending.scopeId || state.player.provinceId, -loss);
    if (pending.constituency === 'magnates') {
      var vassals = FB.playerVassals(state);
      for (var i = 0; i < vassals.length; i++) {
        FB.adjustStanding(state, { kind:'realm', id:vassals[i] },
          softened ? -5 : -10, 'collective_demand:refused');
      }
      if (FB.councilAuthority) FB.councilAuthority(state, softened ? 3 : 6);
    }
    FB.addCollectiveOpposition(state, pending.constituency,
      pending.privilegeId, softened ? 1 : 2);
    startUprisingWarning(state, pending);
    store.lastYears[pending.definitionId] = state.date.year;
    store.pending = null;
    return true;
  }

  FB.fns.collective_demand_accept = function (state, ctx) {
    return acceptDemand(state, ctx);
  };
  FB.fns.collective_demand_compromise = function (state, ctx) {
    return acceptDemand(state, ctx);
  };
  FB.fns.collective_demand_refuse = function (state, ctx) {
    return refuseDemand(state, ctx, false);
  };
  FB.fns.collective_demand_negotiation_failed = function (state, ctx) {
    return refuseDemand(state, ctx, true);
  };

  /* One grievance with independently timed counties and gradual territorial spread. */
  function uprisingBalance(key, fallback) {
    return finite(FBDATA.balance[key], fallback);
  }

  function uprisingHeld(state, pid) {
    return !!(FB.station.rulesRealm(state.player, state) && !state.player.dead &&
      playerChar(state) && !playerChar(state).dead && FB.world.byId[pid] &&
      state.holder && state.holder[pid] === 'player' &&
      state.player.provs && state.player.provs.indexOf(pid) >= 0);
  }

  function uprisingCounties(row) {
    return row && Array.isArray(row.countyIds) ? row.countyIds :
      row && typeof row.scopeId === 'string' ? [row.scopeId] : [];
  }

  function uprisingInRealm(state, pid) {
    if (!FB.station.rulesRealm(state.player, state) || state.player.dead || !playerChar(state) ||
        playerChar(state).dead || !FB.world.byId[pid]) return false;
    var sovereign = FB.topRealm(state, 'player');
    if (!state.owner || state.owner[pid] !== sovereign) return false;
    var holder = state.holder && state.holder[pid];
    return holder === 'player' || (state.realms && state.realms[holder] && state.realms[holder].alive &&
      FB.liegeChain(state, holder).indexOf('player') >= 0);
  }

  function uprisingCountyState(row, pid) {
    if (row.countyStates && row.countyStates[pid]) return row.countyStates[pid];
    return { phase:row.stage === 'petition' ? 'petition' : row.stage === 'warning' ? 'warning' : 'active',
      joinedTurn:row.startedTurn, dueTurn:row.dueTurn };
  }

  function uprisingStamp(row) {
    return uprisingCounties(row).map(function (pid) {
      var entry = uprisingCountyState(row, pid);
      return pid + ':' + entry.phase + ':' + (entry.dueTurn === undefined ? '' : entry.dueTurn);
    }).join('|');
  }

  function normalizeUprisingCounties(state, row) {
    if (!row.sovereignId) row.sovereignId = FB.topRealm(state, 'player');
    if (!row.countyStates || typeof row.countyStates !== 'object' || Array.isArray(row.countyStates)) {
      row.countyStates = {};
    }
    if (!Array.isArray(row.visitedCountyIds)) row.visitedCountyIds = uprisingCounties(row).slice();
    uprisingCounties(row).forEach(function (pid) {
      if (!row.countyStates[pid]) row.countyStates[pid] = uprisingCountyState(row, pid);
      if (row.visitedCountyIds.indexOf(pid) < 0) row.visitedCountyIds.push(pid);
    });
  }

  function uprisingNextDue(row) {
    var dates = uprisingCounties(row).map(function (pid) { return uprisingCountyState(row, pid).dueTurn; })
      .filter(function (turn) { return Number.isFinite(turn); });
    return dates.length ? Math.min.apply(null, dates) : null;
  }

  function uprisingCountyNames(row) {
    return uprisingCounties(row).map(function (pid) {
      return (FB.world.byId[pid] || {}).name || pid;
    }).join(', ');
  }

  function uprisingValid(state, row) {
    var def = row && privilegeDef(row.privilegeId);
    return !!(row && typeof row.id === 'string' &&
      ['petition', 'warning', 'active', 'aftermath'].indexOf(row.stage) >= 0 &&
      row.protagonistId === state.player.charId &&
      row.liegeId === (state.player.liege || null) &&
      (!row.sovereignId || row.sovereignId === FB.topRealm(state, 'player')) &&
      uprisingCounties(row).some(function (pid) { return uprisingInRealm(state, pid); }) && def && def.effect &&
      def.effect.kind === 'modifier' && FBDATA.modifiers[def.effect.id] &&
      Number.isFinite(row.startedTurn) && row.startedTurn <= state.turn &&
      uprisingCounties(row).every(function (pid) {
        var entry = uprisingCountyState(row, pid);
        return entry && ['petition', 'warning', 'active'].indexOf(entry.phase) >= 0 &&
          (entry.phase === 'petition' || (Number.isFinite(entry.dueTurn) && entry.dueTurn >= row.startedTurn));
      }));
  }

  function endUprising(state, reason) {
    var store = demandStore(state, false), row = store && store.uprising;
    if (!row) return false;
    uprisingCounties(row).forEach(function (pid) {
      FB.removeModifier(state, 'commons_uprising', pid, { notice:false });
    });
    store.uprising = null;
    store.uprisingCooldownUntil = state.turn + uprisingBalance('commonsUprisingCooldownDays', 1080);
    if (reason) FB.news(state, FB.msg('news.commons_uprising.ended', {
      forms:{ select:'value', param:'reason', cases:{
        concession:'The commons of {county} accept the concession and end their resistance.',
        recovered:'The threatened uprising in {county} subsides as Popular support recovers.',
        suppressed:'The local uprising in {county} is suppressed. The commons remember the force used.',
        expired:'The local uprising in {county} disperses; collection and muster resume.',
        other:'The local uprising in {county} ends.'
      } }
    }, { reason:reason, county:uprisingCountyNames(row) }));
    return true;
  }

  function repairUprising(state) {
    var store = demandStore(state, false);
    if (!store) return;
    var row = store.uprising;
    if (row && !uprisingValid(state, row)) endUprising(state, null);
    else if (row) {
      if (FB.normalizeRevoltKind) FB.normalizeRevoltKind(row);
      normalizeUprisingCounties(state, row);
      var before = uprisingCounties(row);
      var kept = before.filter(function (pid, index) {
        if (before.indexOf(pid) !== index) return false;
        var keep = uprisingInRealm(state, pid) &&
          (!FB.hasPrivilege(state, row.privilegeId, pid) || (FB.countyInOpenRevolt && FB.countyInOpenRevolt(state, pid)));
        if (!keep) {
          FB.removeModifier(state, 'commons_uprising', pid, { notice:false });
          delete row.countyStates[pid];
        }
        return keep;
      });
      if (!kept.length) {
        delete store.opposition.commons;
        endUprising(state, 'concession');
      } else {
        row.countyIds = kept;
        if (before.join('|') !== kept.join('|')) row.refreshEvent = true;
      }
    }
    if (store.uprisingCooldownUntil !== undefined &&
        !Number.isFinite(store.uprisingCooldownUntil)) delete store.uprisingCooldownUntil;
  }

  function uprisingContext(state, row) {
    return { uprisingId:row.id, uprisingStage:row.stage, locationId:row.scopeId,
      countyIds:uprisingCounties(row).slice(), uprisingStamp:uprisingStamp(row),
      privilegeId:row.privilegeId,
      privilege:FB.dataParam('privilege', row.privilegeId, 'name'),
      warningDays:uprisingWarningDays(row),
      recoverySupport:uprisingBalance('commonsUprisingRecoverySupport', -10),
      uprisingDays:FBDATA.modifiers.commons_uprising.days,
      spreadDays:uprisingBalance('commonsUprisingSpreadDays', 30),
      reduction:Math.round(FB.commonsUprisingReduction(state, row.scopeId) * 100),
      county:uprisingCountyNames(row) };
  }

  FB.commonsUprisingSummary = function (state) {
    var store = demandStore(state, false), row = store && store.uprising;
    if (!uprisingValid(state, row)) return null;
    var counties = uprisingCounties(row).filter(function (pid) {
      return uprisingInRealm(state, pid) && (!FB.hasPrivilege(state, row.privilegeId, pid) || (FB.countyInOpenRevolt && FB.countyInOpenRevolt(state, pid)));
    });
    if (!counties.length) return null;
    var countyDetails = counties.map(function (pid) {
      var entry = uprisingCountyState(row, pid);
      return { id:pid, phase:entry.phase,
        support:FB.countyPopularSupport(state, pid),
        reduction:Math.round(FB.commonsUprisingReduction(state, pid) * 100),
        days:entry.phase === 'petition' ? uprisingWarningDays(row)
          : Math.max(0, entry.dueTurn - state.turn) };
    });
    return { id:row.id, stage:row.stage, scopeId:row.scopeId, countyIds:counties,
      counties:countyDetails,
      spreadDays:Number.isFinite(row.nextSpreadTurn) ? Math.max(0, row.nextSpreadTurn - state.turn) : null,
      spreadPaused:!counties.some(function (pid) { return uprisingCountyState(row, pid).phase === 'active' &&
        FB.countyPopularSupport(state, pid) <= uprisingBalance('commonsUprisingSupportThreshold', -20); }),
      privilegeId:row.privilegeId,
      reduction:Math.round(FB.commonsUprisingReduction(state, row.scopeId) * 100),
      days:row.stage === 'petition' ? uprisingWarningDays(row)
        : Math.max(0, (uprisingNextDue(row) || state.turn) - state.turn) };
  };

  FB.fns.commons_downfall_available = function (state) {
    var store = demandStore(state, false);
    return !(store && (store.uprising || state.turn < store.uprisingCooldownUntil));
  };

  /* ===== Revolts and descent: commons uprising revolt kind =====
     The commons uprising reads its revolt kind (FBDATA.revoltKinds) through
     js/rebellions.js. A petition takes the first other kind, in id order,
     that demands the petitioned privilege and has its grievance in the
     county; otherwise the default kind, which the row stores by leaving
     `kind` out. The kind names the event queued at each moment, with the
     shared event as fallback, its warning days and the terms of local
     talks. docs/designs/war.md (Revolt kinds) gives the shape. */
  function uprisingEvent(row, moment, fallback) {
    return FB.revoltKindEvent ? FB.revoltKindEvent(row, moment, fallback) : fallback;
  }
  function uprisingWarningDays(row) {
    var days = FB.revoltKindWarningDays ? FB.revoltKindWarningDays(row) : null;
    return days === null ? uprisingBalance('commonsUprisingWarningDays', 90) : days;
  }
  /* ===== end commons uprising revolt kind ===== */
  function startUprisingWarning(state, pending) {
    var store = demandStore(state, true), flags = state.player.flags || {};
    var support = FB.countyPopularSupport(state, pending.scopeId);
    if (pending.constituency !== 'commons' || !uprisingHeld(state, pending.scopeId) ||
        support > uprisingBalance('commonsUprisingSupportThreshold', -20) ||
        !FB.fns.commons_downfall_available(state) || flags.df_unrest || flags.df_league ||
        (state.eventQueue || []).some(function (event) {
          return ['df_murmurs', 'df_league', 'df_revolt'].indexOf(event.id) >= 0;
        })) return false;
    var row = { id:'uprising:' + pending.id, stage:'petition',
      scopeId:pending.scopeId, privilegeId:pending.privilegeId,
      countyIds:[pending.scopeId],
      protagonistId:state.player.charId, liegeId:state.player.liege || null,
      startedTurn:state.turn };
    var kind = FB.revoltKindForDemand ? FB.revoltKindForDemand(state, 'player', pending.scopeId, pending.privilegeId) : null;
    if (kind) row.kind = kind;
    if (!uprisingValid(state, row)) return false;
    normalizeUprisingCounties(state, row);
    store.uprising = row;
    FB.queueEvent(state, uprisingEvent(row, 'warning', 'commons_uprising_warning'), uprisingContext(state, row));
    return true;
  }

  FB.fns.commons_uprising_valid = function (state, ctx) {
    var store = demandStore(state, false), row = store && store.uprising;
    return !!(uprisingValid(state, row) && ctx && row.id === ctx.uprisingId &&
      row.stage === ctx.uprisingStage && row.scopeId === ctx.locationId &&
      row.privilegeId === ctx.privilegeId &&
      (!ctx.localRulerId || (ctx.localRulerId === 'player' && localUprisingContextValid(state, ctx))) &&
      uprisingCounties(row).every(function (pid) {
        return uprisingInRealm(state, pid) && (!FB.hasPrivilege(state, row.privilegeId, pid) || (FB.countyInOpenRevolt && FB.countyInOpenRevolt(state, pid)));
      }) &&
      (Array.isArray(ctx.countyIds) ? ctx.countyIds.join('|') === uprisingCounties(row).join('|')
        : uprisingCounties(row).length === 1 && uprisingCounties(row)[0] === ctx.locationId) &&
      (!ctx.uprisingStamp || ctx.uprisingStamp === uprisingStamp(row)) &&
      (!ctx.spreadCountyId || (row.countyStates && row.countyStates[ctx.spreadCountyId] &&
        row.countyStates[ctx.spreadCountyId].phase === 'petition')) &&
      uprisingCounties(row).every(function (pid) {
        var entry = uprisingCountyState(row, pid);
        return entry.phase === 'petition' || state.turn < entry.dueTurn || (FB.countyInOpenRevolt && !!FB.countyInOpenRevolt(state, pid));
      }));
  };

  /* Local terms are a pure snapshot. They never borrow the overlord's purse,
     support, or county authority, and remain separate from the shared response. */
  function localUprisingTerms(state, rid) {
    var store = demandStore(state, false), row = store && store.uprising;
    var ruler = rid === 'player' ? playerChar(state) : FB.realmRulerCharacterSnapshot(state, rid);
    if (!uprisingValid(state, row) || !ruler || ruler.dead ||
        (rid !== 'player' && (!state.realms[rid] || !state.realms[rid].alive))) return null;
    var counties = uprisingCounties(row).filter(function (pid) {
      var entry = uprisingCountyState(row, pid);
      return state.holder[pid] === rid && uprisingInRealm(state, pid) &&
        !FB.hasPrivilege(state, row.privilegeId, pid) &&
        (entry.phase === 'petition' || state.turn < entry.dueTurn || (FB.countyInOpenRevolt && !!FB.countyInOpenRevolt(state, pid)));
    });
    if (!counties.length) return null;
    var attempted = !!(row.localNegotiations && row.localNegotiations[rid]);
    var quote = FB.revoltResponseTerms && FB.revoltResponseTerms(state, counties, rid, FB.revoltKindOf(row));
    var allowed = !FB.localRevoltResponseAllowed || FB.localRevoltResponseAllowed(state, counties);
    var diplomacy = FB.skillSnapshot ? FB.skillSnapshot(state, ruler, 'dip') : FB.skillOf(ruler, 'dip');
    return { uprisingId:row.id, rulerId:rid, rulerCharId:ruler.id, countyIds:counties,
      attempted:attempted, chance:quote ? quote.negotiationChance : FB.clamp(0.30 + diplomacy * 0.04, 0.1, 0.9),
      cost:quote ? quote.negotiate : 20, prestige:quote ? quote.prestige : 0,
      eligible:!attempted && allowed, affordable:rid !== 'player' || state.player.gold >= (quote ? quote.negotiate : 20) };
  }
  FB.commonsUprisingLocalTerms = localUprisingTerms;

  function localUprisingContextValid(state, ctx) {
    var terms = ctx && localUprisingTerms(state, ctx.localRulerId);
    return !!(terms && terms.eligible && terms.uprisingId === ctx.uprisingId &&
      terms.rulerCharId === ctx.localRulerCharId && Array.isArray(ctx.localCountyIds) &&
      terms.countyIds.join('|') === ctx.localCountyIds.join('|'));
  }

  FB.fns.commons_uprising_local_valid = function (state, ctx) {
    return !!(ctx && ctx.localRulerId === 'player' && localUprisingContextValid(state, ctx) &&
      FB.fns.commons_uprising_valid(state, ctx));
  };

  FB.commonsUprisingLocalContext = function (state) {
    var terms = localUprisingTerms(state, 'player');
    if (!terms || !terms.eligible) return null;
    var ctx = uprisingContext(state, state.collectiveDemands.uprising);
    ctx.localRulerId = 'player';
    ctx.localRulerCharId = terms.rulerCharId;
    ctx.localCountyIds = terms.countyIds.slice();
    ctx.localCounty = uprisingCountyNames({ countyIds:terms.countyIds });
    return ctx;
  };

  function finishLocalUprisingNegotiation(state, rid, success) {
    var terms = localUprisingTerms(state, rid);
    if (!terms || !terms.eligible) return false;
    var row = state.collectiveDemands.uprising;
    if (!row.localNegotiations || typeof row.localNegotiations !== 'object' || Array.isArray(row.localNegotiations)) {
      row.localNegotiations = {};
    }
    row.localNegotiations[rid] = { turn:state.turn, rulerCharId:terms.rulerCharId,
      countyIds:terms.countyIds.slice(), success:success };
    if (success) {
      terms.countyIds.forEach(function (pid) {
        FB.grantPrivilege(state, row.privilegeId, {
          scopeId:pid, holderType:'county', holderId:pid,
          grantor:{ type:'realm', id:rid }, sourceType:'demand', sourceId:row.id,
          grandfathered:true
        });
      });
      repairUprising(state);
    }
    if (FB.applyRevoltLocalSettlement) FB.applyRevoltLocalSettlement(state, rid, terms.countyIds, success);
    FB.news(state, FB.msg('news.commons_uprising.local_negotiation', {
      forms:{ select:'value', param:'result', cases:{
        success:'A local settlement grants {privilege} in {county}. Resistance ends in those counties; other holders must resolve their own grievances.',
        other:'Local talks in {county} fail. Their warnings and disruption deadlines remain unchanged.'
      } }
    }, { result:success ? 'success' : 'failure',
      privilege:FB.dataParam('privilege', row.privilegeId, 'name'),
      county:uprisingCountyNames({ countyIds:terms.countyIds }) }));
    FB.restoreCommonsUprising(state);
    return true;
  }

  FB.negotiateCommonsUprisingLocal = function (state, ctx) {
    if (!ctx || ctx.localRulerId !== 'player') return false;
    var event = FB.eventById('commons_uprising_local_negotiation');
    return FB.resolveEventOption(state, event, event.options[0], ctx);
  };

  ['settle', 'failed'].forEach(function (result) {
    FB.fns['commons_uprising_local_' + result] = function (state, ctx) {
      if (!FB.fns.commons_uprising_local_valid(state, ctx)) return false;
      return finishLocalUprisingNegotiation(state, 'player', result === 'settle');
    };
    FB.eventImpactAdapters['commons_uprising_local_' + result] = {
      preview:function (state, ctx) {
        if (!FB.fns.commons_uprising_local_valid(state, ctx)) return [];
        var out = [{ type:'commonsUprising', action:'local_' + result }];
        if (result === 'settle') ctx.localCountyIds.forEach(function (pid) {
          out.push({ type:'modifier', action:'add', id:privilegeDef(ctx.privilegeId).effect.id, pid:pid });
        });
        return out;
      },
      report:function () { return [{ type:'commonsUprising', action:'local_' + result, resolved:true }]; }
    };
  });

  function localUprisingAIDay(state) {
    var row = state.collectiveDemands.uprising;
    if (!row) return;
    var holders = [];
    uprisingCounties(row).forEach(function (pid) {
      var holder = state.holder[pid];
      if (holder && holder !== 'player' && holders.indexOf(holder) < 0) holders.push(holder);
    });
    holders.sort(compareId).forEach(function (rid) {
      var terms = localUprisingTerms(state, rid);
      if (!terms || !terms.eligible) return;
      var ready = terms.countyIds.some(function (pid) {
        var entry = uprisingCountyState(row, pid);
        return state.turn >= finite(entry.joinedTurn, row.startedTurn) +
          uprisingBalance('commonsUprisingLocalNegotiationDays', 30);
      });
      if (ready) finishLocalUprisingNegotiation(state, rid, FB.chance(terms.chance));
    });
  }

  FB.concedeCommonsUprising = function (state, id) {
    var store = demandStore(state, false), row = store && store.uprising;
    if (!row || row.id !== id || !uprisingValid(state, row)) return false;
    var event = FB.eventById('commons_uprising_warning');
    return FB.resolveEventOption(state, event, event.options[0], uprisingContext(state, row));
  };

  FB.restoreCommonsUprising = function (state) {
    repairUprising(state);
    var store = demandStore(state, false), row = store && store.uprising;
    if (!row) return;
    state.eventQueue = (state.eventQueue || []).filter(function (item) {
      return !item.ctx || item.ctx.uprisingId !== row.id ||
        FB.fns.commons_uprising_valid(state, item.ctx);
    });
    function queue(id, pid) {
      var ctx = uprisingContext(state, row);
      if (pid) {
        ctx.spreadCountyId = pid;
        ctx.spreadCounty = FB.world.byId[pid].name;
      }
      if (!FB.fns.commons_uprising_valid(state, ctx)) return;
      if (!(state.eventQueue || []).some(function (item) {
        return item.id === id && item.ctx && item.ctx.spreadCountyId === ctx.spreadCountyId &&
          FB.fns.commons_uprising_valid(state, item.ctx);
      })) FB.queueEvent(state, id, ctx);
    }
    if (row.stage === 'petition') queue(uprisingEvent(row, 'warning', 'commons_uprising_warning'));
    if (row.stage === 'active') queue(uprisingEvent(row, 'begins', 'commons_uprising_begins'));
    if (row.stage !== 'petition') uprisingCounties(row).forEach(function (pid) {
      if (row.countyStates[pid].phase === 'petition') queue(uprisingEvent(row, 'spread', 'commons_uprising_spread'), pid);
    });
    delete row.refreshEvent;
  };

  FB.commonsUprisingDay = function (state) {
    repairUprising(state);
    var store = demandStore(state, false), row = store && store.uprising;
    if (!row) return;
    var began = [], beforeCounties = row.countyIds.slice(), recovered = false;
    row.countyIds = uprisingCounties(row).filter(function (pid) {
      var entry = row.countyStates[pid];
      var countyRecovered = FB.countyPopularSupport(state, pid) > uprisingBalance('commonsUprisingRecoverySupport', -10);
      if ((entry.phase !== 'active' && countyRecovered) || (entry.phase === 'active' && state.turn >= entry.dueTurn && !(FB.countyInOpenRevolt && FB.countyInOpenRevolt(state, pid)))) {
        recovered = recovered || countyRecovered;
        FB.removeModifier(state, 'commons_uprising', pid, { notice:false });
        delete row.countyStates[pid];
        return false;
      }
      if (entry.phase === 'warning' && state.turn >= entry.dueTurn) {
        entry.phase = 'active';
        entry.dueTurn = state.turn + FBDATA.modifiers.commons_uprising.days;
        FB.addModifier(state, 'commons_uprising', pid, { sourceEventId:'commons_uprising_begins' });
        began.push(pid);
        if (row.stage === 'warning') row.stage = 'active';
      }
      return true;
    });
    if (!row.countyIds.length) {
      row.countyIds = beforeCounties;
      endUprising(state, recovered ? 'recovered' : 'expired');
      return;
    }
    if (began.length) FB.news(state, FB.msg('news.commons_uprising.begins',
      'The commons of {county} refuse collection and muster after their demand goes unanswered.',
      { county:uprisingCountyNames({ countyIds:began }) }));
    localUprisingAIDay(state);
    if (!store.uprising) return;
    var active = row.countyIds.filter(function (pid) { return row.countyStates[pid].phase === 'active' &&
      FB.countyPopularSupport(state, pid) <= uprisingBalance('commonsUprisingSupportThreshold', -20); });
    if (!active.length) {
      delete row.nextSpreadTurn;
    } else if (!Number.isFinite(row.nextSpreadTurn)) {
      row.nextSpreadTurn = state.turn + uprisingBalance('commonsUprisingSpreadDays', 30);
    } else if (state.turn >= row.nextSpreadTurn) {
      var candidates = [];
      active.forEach(function (pid) {
        Object.keys(FB.world.adj[pid] || {}).forEach(function (neighbor) {
          if (candidates.indexOf(neighbor) < 0 && row.visitedCountyIds.indexOf(neighbor) < 0 &&
              uprisingInRealm(state, neighbor) && !FB.hasPrivilege(state, row.privilegeId, neighbor) &&
              FB.countyPopularSupport(state, neighbor) <= uprisingBalance('commonsUprisingSupportThreshold', -20)) {
            candidates.push(neighbor);
          }
        });
      });
      candidates.sort(compareId);
      if (candidates.length) {
        var joined = candidates[0];
        row.countyIds.push(joined);
        row.visitedCountyIds.push(joined);
        row.countyStates[joined] = { phase:'petition', joinedTurn:state.turn };
        FB.news(state, FB.msg('news.commons_uprising.spread',
          'The commons of {county} join the grievance. Their warning allows time for a settlement before disruption begins.',
          { county:FB.world.byId[joined].name }));
      }
      row.nextSpreadTurn = state.turn + uprisingBalance('commonsUprisingSpreadDays', 30);
    }
    row.dueTurn = uprisingNextDue(row);
    FB.restoreCommonsUprising(state);
  };

  FB.fns.commons_uprising_defer = function (state, ctx) {
    if (!FB.fns.commons_uprising_valid(state, ctx) || ctx.uprisingStage !== 'petition' || ctx.spreadCountyId) return false;
    var row = state.collectiveDemands.uprising;
    row.stage = 'warning';
    row.dueTurn = state.turn + uprisingWarningDays(row);
    uprisingCounties(row).forEach(function (pid) {
      row.countyStates[pid].phase = 'warning';
      row.countyStates[pid].dueTurn = row.dueTurn;
    });
    return true;
  };

  FB.fns.commons_uprising_spread_defer = function (state, ctx) {
    if (!ctx || !ctx.spreadCountyId || !FB.fns.commons_uprising_valid(state, ctx)) return false;
    var row = state.collectiveDemands.uprising, entry = row.countyStates[ctx.spreadCountyId];
    entry.phase = 'warning';
    entry.dueTurn = state.turn + uprisingWarningDays(row);
    row.dueTurn = uprisingNextDue(row);
    FB.restoreCommonsUprising(state);
    return true;
  };

  FB.fns.commons_uprising_concede = function (state, ctx) {
    if (!FB.fns.commons_uprising_valid(state, ctx)) return false;
    var row = state.collectiveDemands.uprising;
    var counties = uprisingCounties(row);
    for (var i = 0; i < counties.length; i++) {
      if (!FB.grantPrivilege(state, row.privilegeId, {
        scopeId:counties[i], holderType:'county', holderId:counties[i],
        grantor:{ type:'realm', id:'player' }, sourceType:'demand', sourceId:row.id,
        grandfathered:true
      })) return false;
    }
    delete state.collectiveDemands.opposition.commons;
    return endUprising(state, 'concession');
  };

  FB.fns.commons_uprising_suppress = function (state, ctx) {
    if (!FB.fns.commons_uprising_valid(state, ctx) || ctx.uprisingStage !== 'active') return false;
    return endUprising(state, 'suppressed');
  };

  FB.fns.commons_uprising_endure = function (state, ctx) {
    if (!FB.fns.commons_uprising_valid(state, ctx) || ctx.uprisingStage !== 'active') return false;
    state.collectiveDemands.uprising.stage = 'aftermath';
    return true;
  };

  ['defer', 'spread_defer', 'concede', 'suppress', 'endure'].forEach(function (action) {
    FB.eventImpactAdapters['commons_uprising_' + action] = {
      preview:function (state, ctx) {
        if (!FB.fns.commons_uprising_valid(state, ctx)) return [];
        var out = [{ type:'commonsUprising', action:action }];
        if (action === 'concede') {
          uprisingCounties(state.collectiveDemands.uprising).forEach(function (pid) {
            out.push({ type:'modifier', action:'add',
              id:privilegeDef(ctx.privilegeId).effect.id, pid:pid });
          });
        }
        return out;
      },
      report:function () { return [{ type:'commonsUprising', action:action, resolved:true }]; }
    };
  });

  /* ---------- royal policy (religious tolerance & settlement) ----------
     Crown-side `institution:'crown'` entries in the shared policy catalog
     (data/policies.js): standing laws the sovereign player (tier 6+)
     proclaims directly — no Estates campaign, no bloc vote. Only the current
     level id and proclamation stamps are saved (`state.realmPolicies`);
     effects are derived from the catalog. Standing county effects ride
     ordinary county modifiers maintained by FB.realmPolicySync — a
     proclamation never rewrites a county's faith or moves a population
     record. See docs/designs/council.md. */

  function realmPolicyRoyal(def) {
    return !!def && typeof def === 'object' && !Array.isArray(def) &&
      def.institution === 'crown' &&
      Array.isArray(def.levels) && def.levels.length > 0;
  }

  function realmPolicyEntryList(state) {
    var out = [];
    var defs = FBDATA.policies || {};
    for (var id in defs) {
      if (!own(defs, id)) continue;
      var def = defs[id];
      if (!realmPolicyRoyal(def)) continue;
      if (state && !FB.systemContentEnabled(state, def)) continue;
      out.push({ id:id, def:def });
    }
    out.sort(function (a, b) {
      return finite(a.def.order, 99) - finite(b.def.order, 99) ||
        compareId(a.id, b.id);
    });
    return out;
  }
  FB.realmPolicyList = realmPolicyEntryList;

  function realmPolicyLevelDef(def, levelId) {
    var levels = def && Array.isArray(def.levels) ? def.levels : [];
    for (var i = 0; i < levels.length; i++) {
      if (levels[i] && levels[i].id === levelId) return levels[i];
    }
    return null;
  }

  /* A royal policy whose level this store keeps (`states:'levels'`); the
     war laws keep theirs in state.warLaws (js/wars.js). */
  function realmPolicyStored(def) {
    return realmPolicyRoyal(def) && def.states === 'levels';
  }

  /* Catalogue reads for revolt kinds (js/rebellions.js), taken from the
     policy table being validated: a staged mod catalogue or FBDATA. A won
     law names a level of a stored royal policy; a won county modifier must
     not be one this upkeep owns, since the sync below removes it from every
     county the proclaimed level does not cover. */
  FB.realmPolicyRoyalLevel = function (policies, policyId, levelId) {
    var def = typeof policyId === 'string' && own(policies, policyId) ?
      policies[policyId] : null;
    return realmPolicyStored(def) ? realmPolicyLevelDef(def, levelId) : null;
  };
  FB.realmPolicyOwnsModifier = function (policies, modifierId) {
    for (var id in policies || {}) {
      if (!own(policies, id) || !realmPolicyRoyal(policies[id])) continue;
      var levels = policies[id].levels;
      for (var i = 0; i < levels.length; i++) {
        if (levels[i] && levels[i].modifier === modifierId) return true;
      }
    }
    return false;
  };

  function realmPolicyLevelIndex(def, levelId) {
    var levels = def && Array.isArray(def.levels) ? def.levels : [];
    for (var i = 0; i < levels.length; i++) {
      if (levels[i] && levels[i].id === levelId) return i;
    }
    return -1;
  }

  function realmPolicyDefaultLevel(def) {
    return realmPolicyLevelDef(def, def.defaultLevel)
      ? def.defaultLevel : def.levels[0].id;
  }

  function realmPolicyStore(state, create) {
    if (create) invalidateInstitutionInputs(state);
    var store = state && state.realmPolicies;
    if ((!store || typeof store !== 'object' || Array.isArray(store)) &&
        create) {
      store = state.realmPolicies = {};
    }
    return store && typeof store === 'object' && !Array.isArray(store)
      ? store : null;
  }

  /* Heal the saved levels: unknown policies drop out, and a missing or
     unknown level falls back to the def's declared default — old saves get
     the customary level on first sight, with no save-version bump. */
  function repairRealmPolicies(state) {
    var store = realmPolicyStore(state, true);
    var entries = realmPolicyEntryList();
    var valid = {};
    for (var i = 0; i < entries.length; i++) {
      var id = entries[i].id;
      var def = entries[i].def;
      var record = store[id];
      // A sound record is kept as it is, in use or not.
      if (record && typeof record === 'object' && !Array.isArray(record) &&
          realmPolicyLevelDef(def, record.level) &&
          typeof record.setTurn === 'number' && isFinite(record.setTurn) &&
          typeof record.setYear === 'number' && isFinite(record.setYear)) {
        valid[id] = record;
        continue;
      }
      if (!FB.systemContentEnabled(state, def)) {
        if (record) valid[id] = record;
        continue;
      }
      if (!record || typeof record !== 'object' || Array.isArray(record) ||
          !realmPolicyLevelDef(def, record.level)) {
        record = store[id] = { level:realmPolicyDefaultLevel(def) };
      }
      record.setTurn = isFinite(Number(record.setTurn))
        ? Number(record.setTurn) : 0;
      record.setYear = isFinite(Number(record.setYear))
        ? Number(record.setYear) : 0;
      valid[id] = record;
    }
    for (var key in store) {
      if (own(store, key) && !valid[key]) delete store[key];
    }
    return store;
  }

  FB.realmPolicyActive = function (state) {
    return !!(state && state.player && !state.player.dead &&
      FB.station.isRoyal(state.player, state) &&
      FB.isPlayerSovereign && FB.isPlayerSovereign(state));
  };

  FB.realmPolicyRecord = function (state, policyId) {
    if (!FB.systemContentEnabled(state, FBDATA.policies[policyId])) return null;
    var store = realmPolicyStore(state, false);
    return (store && store[policyId]) || null;
  };

  FB.realmPolicyLevelId = function (state, policyId) {
    if (!FB.systemContentEnabled(state, FBDATA.policies[policyId])) return null;
    var record = FB.realmPolicyRecord(state, policyId);
    if (record && typeof record.level === 'string') return record.level;
    var entries = realmPolicyEntryList(state);
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === policyId) {
        return realmPolicyDefaultLevel(entries[i].def);
      }
    }
    return null;
  };

  /* Pure projection used by authority, religion and community conversion. */
  FB.realmPolicyGovernance = function (state) {
    var out = { tolerance:null, coercivePressure:0, coerciveResistance:0, peacefulResistance:0 };
    realmPolicyEntryList(state).forEach(function (entry) {
      var levels = FBDATA.policyGovernance[entry.id];
      var rule = levels && levels[FB.realmPolicyLevelId(state, entry.id)];
      if (!rule) return;
      if (out.tolerance === null && rule.tolerance) out.tolerance = rule.tolerance;
      ['coercivePressure','coerciveResistance','peacefulResistance'].forEach(function (key) {
        out[key] += rule[key] || 0;
      });
    });
    return out;
  };

  /* The first active governance level, in ordinary policy order, that
     satisfies test, with its policy id; null when no declared level does. */
  function realmPolicyGovernanceSource(state, test) {
    var entries = realmPolicyEntryList(state);
    for (var i = 0; i < entries.length; i++) {
      var levels = FBDATA.policyGovernance[entries[i].id];
      var rule = levels && levels[FB.realmPolicyLevelId(state, entries[i].id)];
      if (rule && test(rule)) return { policyId:entries[i].id, rule:rule };
    }
    return null;
  }

  /* The policy whose declared tolerance governs (first declared wins, as in
     FB.realmPolicyGovernance) when that tolerance is persecution. */
  function realmPolicyPersecutionSource(state) {
    var source = realmPolicyGovernanceSource(state, function (rule) { return !!rule.tolerance; });
    return source && source.rule.tolerance === 'persecution' ? source : null;
  }

  /* Directly held counties whose faith lies outside the realm's fold —
     anything short of 'same' or 'in_fold' counts as a minority community.
     Read-only; policy never rewrites a county's faith. */
  /* The policy follows the live dominant county faith; controller and realm
     faith remain separate political identities. */
  FB.realmPolicyMinorityCounties = function (state) {
    var out = [];
    if (!state || !state.player || !FB.realmReligionId ||
        !FB.faithRelation) return out;
    var religion = FB.realmReligionId(state, 'player');
    if (!religion) return out;
    var provs = Array.isArray(state.player.provs) ? state.player.provs : [];
    for (var i = 0; i < provs.length; i++) {
      var province = FB.world.byId[provs[i]];
      var countyReligion = province && FB.countyReligion
        ? FB.countyReligion(state, provs[i])
        : province && province.religion;
      if (!countyReligion) continue;
      var relation = FB.faithRelation(state, religion, countyReligion);
      if (relation !== 'same' && relation !== 'in_fold') out.push(provs[i]);
    }
    out.sort(compareId);
    return out;
  };

  function realmPolicyManagedModifierIds(entries) {
    var ids = {};
    for (var i = 0; i < entries.length; i++) {
      var levels = entries[i].def.levels;
      for (var j = 0; j < levels.length; j++) {
        if (levels[j] && typeof levels[j].modifier === 'string' &&
            FBDATA.modifiers && FBDATA.modifiers[levels[j].modifier]) {
          ids[levels[j].modifier] = true;
        }
      }
    }
    return ids;
  }

  /* Maintain the standing county effects of proclaimed royal policy. Policy
     modifier ids belong to this system alone, so the county pass can remove
     lapsed records (a lost county, a changed level, a lost crown) without
     touching any other modifier. Additions stay silent; the proclamation
     itself carries the Chronicle notice. */
  FB.realmPolicySync = function (state) {
    if (!state || !state.player || !FB.world || !FB.world.byId) return;
    var managed = realmPolicyManagedModifierIds(realmPolicyEntryList());
    var desired = {};
    if (FB.realmPolicyActive(state)) {
      var entries = realmPolicyEntryList(state);
      var minority = null;
      for (var i = 0; i < entries.length; i++) {
        var def = entries[i].def;
        var level = realmPolicyLevelDef(def,
          FB.realmPolicyLevelId(state, entries[i].id));
        if (!level || !managed[level.modifier]) continue;
        var targets;
        if (level.modifierScope === 'minority') {
          if (!minority) minority = FB.realmPolicyMinorityCounties(state);
          targets = minority;
        } else {
          targets = Array.isArray(state.player.provs)
            ? state.player.provs : [];
        }
        var pids = {};
        for (var t = 0; t < targets.length; t++) pids[targets[t]] = true;
        desired[level.modifier] = {
          pids:pids,
          privilege:typeof level.privilege === 'string'
            ? level.privilege : null
        };
      }
    }
    var county = state.modifiers && state.modifiers.county || {};
    for (var pid in county) {
      if (!own(county, pid)) continue;
      var list = county[pid];
      if (!Array.isArray(list)) continue;
      for (var j = list.length - 1; j >= 0; j--) {
        var id = list[j] && list[j].id;
        if (managed[id] && (!desired[id] || !desired[id].pids[pid])) {
          FB.removeModifier(state, id, pid);
        }
      }
    }
    for (var modifierId in desired) {
      if (!own(desired, modifierId)) continue;
      for (pid in desired[modifierId].pids) {
        if (!own(desired[modifierId].pids, pid)) continue;
        if (!FB.hasModifier(state, modifierId, pid)) {
          FB.addModifier(state, modifierId, pid, {
            silent:true,
            sourceEventId:'realm_policy_' + modifierId,
            sourceType:'law',
            privilegeDefId:desired[modifierId].privilege || undefined,
            grantor:{ type:'realm', id:'player' }
          });
        }
      }
    }
  };

  function realmPolicyFamilyName(family) {
    switch (family) {
      case 'faith': return FB.T('faith');
      case 'settlement': return FB.T('settlement');
      default: return FB.T('policy');
    }
  }

  function realmPolicyProtectedDays() {
    return Math.max(1, Math.round(finite(
      FBDATA.balance.realmPolicyProtectedWorshipDays, 1440)));
  }

  /* The shared read-only gate for Governance and the royal-policy sheet:
     exact blocked reasons, the proclamation cost, and the protected-term
     warning when leaving a chartered level early. */
  FB.realmPolicyStatus = function (state, policyId, levelId) {
    var entries = realmPolicyEntryList(state);
    var def = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === policyId) def = entries[i].def;
    }
    if (!def || !FB.systemContentEnabled(state, def)) {
      return { ready:false, reason:FB.T('That royal policy is not recognized.') };
    }
    var level = realmPolicyLevelDef(def, levelId);
    if (!level) {
      return { ready:false,
        reason:FB.T('That level is not part of this policy.') };
    }
    var currentId = FB.realmPolicyLevelId(state, policyId);
    if (levelId === currentId) {
      return { ready:false, current:true,
        reason:FB.T('This is already the standing policy.') };
    }
    if (!FB.realmPolicyActive(state)) {
      return { ready:false, reason:FB.T(
        'Royal policy requires a crowned sovereign ruling a realm of their own.') };
    }
    if (!def.emergency && def.family) {
      var store = realmPolicyStore(state, false) || {};
      for (var otherIndex = 0; otherIndex < entries.length; otherIndex++) {
        var other = entries[otherIndex];
        if (other.def.family !== def.family) continue;
        var otherRecord = store[other.id];
        if (otherRecord && Number(otherRecord.setYear) === state.date.year) {
          return { ready:false, reason:FB.T(
            'The crown has already settled {family} policy this year.', {
              family:realmPolicyFamilyName(def.family)
            }) };
        }
      }
    }
    var cost = isFinite(Number(def.cost)) ? Number(def.cost) :
      finite(FBDATA.balance.realmPolicyChangeCost, 20);
    if (state.player.gold < cost) {
      return { ready:false, reason:FB.T(
        'Requires {money:cost}; you have {money:current}.', {
          cost:cost, current:Math.floor(state.player.gold)
        }) };
    }
    var warning = null;
    var record = FB.realmPolicyRecord(state, policyId);
    var currentLevel = realmPolicyLevelDef(def, currentId);
    if (currentLevel && currentLevel.protectedTerm && record &&
        state.turn < Number(record.setTurn) + realmPolicyProtectedDays()) {
      warning = {
        levelId:currentId,
        days:Math.ceil(Number(record.setTurn) +
          realmPolicyProtectedDays() - state.turn)
      };
    }
    return { ready:true, reason:'', cost:cost, warning:warning };
  };

  function realmPolicyFoldReactions(state, enact) {
    var religion = FB.realmReligionId && FB.realmReligionId(state, 'player');
    if (!religion) return;
    var sameFold = finite(enact.sameFold, 0);
    var otherFold = finite(enact.otherFold, 0);
    if (sameFold || otherFold) {
      for (var rid in state.realms) {
        if (!own(state.realms, rid) || rid === 'player') continue;
        var realm = state.realms[rid];
        if (!realm || !realm.alive) continue;
        if (FB.topRealm(state, rid) !== rid) continue; // sovereign courts only
        var foreignReligion = FB.realmReligionId(state, rid);
        var inFold = !!(foreignReligion &&
          FB.faithInFold(state, religion, foreignReligion));
        var amount = inFold ? sameFold : otherFold;
        if (amount) {
          FB.adjustStanding(state, { kind:'realm', id:rid }, amount,
            'realm_policy:faith');
        }
      }
    }
    var vassalSame = finite(enact.vassalSameFaith, 0);
    var vassalOther = finite(enact.vassalOtherFaith, 0);
    if (vassalSame || vassalOther) {
      var vassals = FB.playerVassals ? FB.playerVassals(state) : [];
      for (var i = 0; i < vassals.length; i++) {
        var vassalReligion = FB.realmReligionId(state, vassals[i]);
        var sameFoldVassal = !!(vassalReligion &&
          FB.faithInFold(state, religion, vassalReligion));
        var vassalAmount = sameFoldVassal ? vassalSame : vassalOther;
        if (vassalAmount) {
          FB.adjustStanding(state, { kind:'realm', id:vassals[i] },
            vassalAmount, 'realm_policy:faith');
        }
      }
    }
    var headFaith = finite(enact.headFaith, 0);
    if (headFaith && FB.religiousHeadOf) {
      var head = FB.religiousHeadOf(state, religion);
      if (head && head.id && head.id !== 'player') {
        FB.adjustStanding(state, { kind:FB.religionOf(religion, state).head.holderKind, id:head.id }, headFaith,
          'realm_policy:clergy');
      }
    }
  }

  FB.realmPolicyProclaim = function (state, policyId, levelId) {
    var status = FB.realmPolicyStatus(state, policyId, levelId);
    if (!status.ready) return false;
    var store = repairRealmPolicies(state);
    var entries = realmPolicyEntryList(state);
    var def = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === policyId) def = entries[i].def;
    }
    var level = realmPolicyLevelDef(def, levelId);
    var record = store[policyId];
    var oldLevel = realmPolicyLevelDef(def, record.level);
    /* Withdrawing a protected charter before its term mirrors the unlawful
       privilege-revocation path: Popular support falls, the mistreatment roll
       records it, and the faith constituency organizes. */
    if (oldLevel && oldLevel.protectedTerm &&
        state.turn < Number(record.setTurn) + realmPolicyProtectedDays()) {
      FB.setCountySupport(state, state.player.provinceId, FB.clamp((FB.countySupportBase(state, state.player.provinceId) || 0) - 10, -100, 100));
      FB.notePoliticalMistreatment(state, 'unlawful_privilege_revocation', {
        policyId:policyId, levelId:record.level
      });
      if (oldLevel.privilege) {
        FB.addCollectiveOpposition(state, 'faith', oldLevel.privilege, 1);
      }
    }
    state.player.gold -= status.cost;
    var enact = level.onEnact || {};
    if (enact.piety) {
      state.player.piety = Math.max(0, state.player.piety + enact.piety);
    }
    if (enact.prestige) state.player.prestige += enact.prestige;
    if (enact.pop) {
      FB.setCountySupport(state, state.player.provinceId, FB.clamp((FB.countySupportBase(state, state.player.provinceId) || 0) + enact.pop,
        -100, 100));
    }
    if (enact.authority && FB.councilAuthority) {
      FB.councilAuthority(state, enact.authority);
    }
    if (typeof enact.mistreatment === 'string' && enact.mistreatment) {
      FB.notePoliticalMistreatment(state, enact.mistreatment, {
        policyId:policyId, levelId:levelId
      });
    }
    realmPolicyFoldReactions(state, enact);
    store[policyId] = {
      level:levelId, setTurn:state.turn, setYear:state.date.year
    };
    FB.realmPolicySync(state);
    FB.news(state, FB.msg('news.realmpolicy.proclaimed',
      '👑 Royal policy proclaimed — {policy} now stands at {level}.',
      {
        policy:FB.dataParam('policy', policyId, 'name'),
        level:FB.dataParam('policy', policyId,
          'levels.' + realmPolicyLevelIndex(def, levelId) + '.name')
      }));
    return true;
  };

  /* A level the crown must concede: a revolt won for a law. The policy moves
     to the level with no cost, readiness or enactment effects (the revolt's
     own notice reports it), and its county effects follow at once. Returns
     false for a policy or level the realm does not keep. */
  FB.realmPolicyDecree = function (state, policyId, levelId) {
    var entries = realmPolicyEntryList(state), def = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === policyId) def = entries[i].def;
    }
    if (!realmPolicyStored(def) || !realmPolicyLevelDef(def, levelId)) return false;
    var store = repairRealmPolicies(state);
    if (store[policyId] && store[policyId].level === levelId) return true;
    store[policyId] = {
      level:levelId, setTurn:state.turn, setYear:state.date.year
    };
    FB.realmPolicySync(state);
    return true;
  };

  /* Locale-neutral, RNG-free projection for Governance and the royal-policy
     sheet; opening those surfaces never heals or writes simulation state. */
  FB.realmPolicySummary = function (state) {
    var entries = realmPolicyEntryList(state);
    var policies = [];
    for (var i = 0; i < entries.length; i++) {
      var id = entries[i].id;
      var def = entries[i].def;
      var record = FB.realmPolicyRecord(state, id);
      var currentId = FB.realmPolicyLevelId(state, id);
      var levels = [];
      for (var j = 0; j < def.levels.length; j++) {
        var level = def.levels[j];
        levels.push({
          id:level.id, index:j,
          current:level.id === currentId,
          status:FB.realmPolicyStatus(state, id, level.id)
        });
      }
      policies.push({
        id:id,
        family:def.family || null,
        currentId:currentId,
        currentIndex:realmPolicyLevelIndex(def, currentId),
        setYear:record ? Number(record.setYear) : null,
        levels:levels
      });
    }
    return {
      active:FB.realmPolicyActive(state),
      changeCost:finite(FBDATA.balance.realmPolicyChangeCost, 20),
      protectedDays:realmPolicyProtectedDays(),
      minorityCountyIds:FB.realmPolicyMinorityCounties(state),
      policies:policies
    };
  };

  /* The least-developed directly held county below its cap, deterministically
     (development, then county id), or null when no county can still grow. */
  function leastDevelopedHeldCounty(state) {
    if (!state.dev || !FB.devCap) return null;
    var provs = Array.isArray(state.player.provs)
      ? state.player.provs.slice() : [];
    provs.sort(compareId);
    var target = null;
    var bestDev = Infinity;
    for (var i = 0; i < provs.length; i++) {
      var pid = provs[i];
      if (state.dev[pid] === undefined) continue;
      var cap = Math.max(1, Number(FB.devCap(state, pid)) || 10);
      var dev = Number(state.dev[pid]);
      if (isFinite(dev) && dev < cap && dev < bestDev) {
        bestDev = dev;
        target = pid;
      }
    }
    return target;
  }

  /* Season tick (main.js): the piety trickle of the tolerance law and the
     settler development growth of Encouraged Settlement. */
  FB.realmPolicySeason = function (state) {
    if (!FB.realmPolicyActive(state)) return;
    var entries = realmPolicyEntryList(state);
    for (var i = 0; i < entries.length; i++) {
      var level = realmPolicyLevelDef(entries[i].def,
        FB.realmPolicyLevelId(state, entries[i].id));
      if (!level) continue;
      if (level.seasonPiety) {
        state.player.piety = Math.max(0,
          state.player.piety + level.seasonPiety);
      }
      if (level.developmentGrowth && FB.changeCountyDevelopment) {
        var growthChance = finite(
          FBDATA.balance.realmPolicySettlementDevChance, 0.25);
        if (growthChance > 0 && FB.chance(growthChance)) {
          var target = leastDevelopedHeldCounty(state);
          if (target) {
            FB.changeCountyDevelopment(state, target, 1, 'policy_settlement');
          }
        }
      }
    }
  };

  /* Yearly (FB.institutionsYearly): sustained persecution is sustained
     mistreatment — one note a year keeps the sanctuary-claim pressure alive
     for exactly as long as the policy stands. */
  FB.realmPolicyYearly = function (state) {
    if (!FB.realmPolicyActive(state)) return;
    var source = realmPolicyPersecutionSource(state);
    if (source && FB.realmPolicyMinorityCounties(state).length) {
      FB.notePoliticalMistreatment(state, 'religious_persecution', {
        policyId:source.policyId, sustained:true
      });
    }
  };

  /* The player realm's research-rate factor from standing royal policy
     (read by FB.techResearchRate in js/technology.js). */
  FB.realmPolicyResearchFactor = function (state, realmId) {
    if (realmId !== 'player' || !FB.realmPolicyActive(state)) return 0;
    var factor = 0;
    var entries = realmPolicyEntryList(state);
    for (var i = 0; i < entries.length; i++) {
      var level = realmPolicyLevelDef(entries[i].def,
        FB.realmPolicyLevelId(state, entries[i].id));
      if (level && level.researchFactor) factor += level.researchFactor;
    }
    return factor;
  };

  /* The migration-draw shift royal settlement policy gives player-owned
     counties (read by FB.countyMigrationAttraction in js/population.js); the
     conserved migration itself is untouched. */
  FB.realmPolicySettlementAttraction = function (state) {
    if (!FB.realmPolicyActive(state)) return 0;
    var entries = realmPolicyEntryList(state);
    for (var i = 0; i < entries.length; i++) {
      var level = realmPolicyLevelDef(entries[i].def,
        FB.realmPolicyLevelId(state, entries[i].id));
      if (level && level.migrationAttraction) {
        return Number(level.migrationAttraction) || 0;
      }
    }
    return 0;
  };

  /* ---------- royal policy event helpers ---------- */

  FB.fns.realm_policy_persecution_due = function (state) {
    return FB.realmPolicyActive(state) &&
      !!realmPolicyPersecutionSource(state) &&
      FB.realmPolicyMinorityCounties(state).length > 0;
  };
  FB.fns.realm_policy_encouraged_settlement_due = function (state) {
    return FB.realmPolicyActive(state) &&
      FB.realmPolicyLevelId(state, 'settlement_policy') === 'encouraged_settlement' &&
      Array.isArray(state.player.provs) && state.player.provs.length > 0;
  };
  FB.fns.realm_policy_protected_worship_due = function (state) {
    return FB.realmPolicyActive(state) &&
      !!realmPolicyGovernanceSource(state, function (rule) { return rule.protectsWorship === true; }) &&
      FB.realmPolicyMinorityCounties(state).length > 0;
  };

  function adjustForeignFold(state, amount, source) {
    var religion = FB.realmReligionId && FB.realmReligionId(state, 'player');
    if (!religion || !amount) return;
    for (var rid in state.realms) {
      if (!own(state.realms, rid) || rid === 'player') continue;
      var realm = state.realms[rid];
      if (!realm || !realm.alive || FB.topRealm(state, rid) !== rid) continue;
      var foreignReligion = FB.realmReligionId(state, rid);
      if (foreignReligion && !FB.faithInFold(state, religion, foreignReligion)) {
        FB.adjustStanding(state, { kind:'realm', id:rid }, amount, source);
      }
    }
  }

  FB.fns.realm_policy_persecution_noted = function (state) {
    var source = realmPolicyPersecutionSource(state), details = {};
    if (source) details.policyId = source.policyId;
    details.source = 'event';
    FB.notePoliticalMistreatment(state, 'religious_persecution', details);
  };
  FB.fns.realm_policy_settlers_welcome = function (state) {
    var target = leastDevelopedHeldCounty(state);
    if (target && FB.changeCountyDevelopment) {
      FB.changeCountyDevelopment(state, target, 1, 'policy_settlement');
    }
  };
  FB.fns.realm_policy_settlers_employ = function (state) {
    if (FB.addResearch) FB.addResearch(state, 8, 'player');
  };
  FB.fns.realm_policy_refugees_welcome = function (state) {
    adjustForeignFold(state, 3, 'realm_policy:refugees_welcomed');
  };
  FB.fns.realm_policy_refugees_refused = function (state) {
    adjustForeignFold(state, -2, 'realm_policy:refugees_refused');
  };

  var dailyRepairState = null;
  var dailyRepairSignature = '';
  var dailyRepairNextDue = -Infinity;
  var dailyRepairStores = [];
  var institutionRevisions = new WeakMap();

  function invalidateInstitutionInputs(state) {
    if (state) institutionRevisions.set(state, (institutionRevisions.get(state) || 0) + 1);
  }

  function institutionStores(state) {
    return [state.realmPolicies, state.elections, state.privileges, state.collectiveDemands];
  }

  function institutionInputSignature(state) {
    var p = state.player;
    var me = state.chars && state.chars[p.charId];
    var countyFaiths = [];
    var provs = Array.isArray(p.provs) ? p.provs : [];
    for (var provinceIndex = 0; provinceIndex < provs.length; provinceIndex++) {
      var province = FB.world && FB.world.byId && FB.world.byId[provs[provinceIndex]];
      countyFaiths.push(provs[provinceIndex] + ':' +
        (province && FB.countyReligion
          ? FB.countyReligion(state, provs[provinceIndex])
          : province && province.religion || ''));
    }
    var liege = p.liege && state.realms[p.liege];
    return [
      FB.realmStateRevision ? FB.realmStateRevision() : state.turn,
      FB.modifierStateRevision ? FB.modifierStateRevision() : state.turn,
      state.date.year, p.charId, p.tier, p.liege || '', p.provinceId || '',
      provs.join(','), countyFaiths.join(','),
      me && me.religion || '', me && me.culture || '',
      JSON.stringify(me && me.career || null),
      institutionRevisions.get(state) || 0,
      JSON.stringify(p.guildMonopolies || null),
      JSON.stringify(state.council || null),
      JSON.stringify(liege && liege.obl || null)
    ].join('|');
  }

  function institutionNextDueTurn(state) {
    var next = Infinity;
    function note(value) {
      value = Number(value);
      if (isFinite(value) && value >= state.turn && value < next) next = value;
    }
    var elections = state.elections || {};
    var cooldowns = elections.cooldowns || {};
    for (var cooldownId in cooldowns) {
      if (own(cooldowns, cooldownId)) note(cooldowns[cooldownId]);
    }
    if (elections.active) note(elections.active.expiresTurn);
    var guildScopes = elections.guildScopes || {};
    for (var scopeId in guildScopes) {
      if (!own(guildScopes, scopeId)) continue;
      var offices = guildScopes[scopeId] && guildScopes[scopeId].offices || {};
      for (var officeId in offices) {
        if (own(offices, officeId)) note(offices[officeId] && offices[officeId].endTurn);
      }
    }
    var councilTerms = elections.councilTerms || {};
    for (var seatId in councilTerms) {
      if (own(councilTerms, seatId)) note(councilTerms[seatId] && councilTerms[seatId].endTurn);
    }
    var privileges = state.privileges || [];
    for (var privilegeIndex = 0; privilegeIndex < privileges.length;
        privilegeIndex++) note(privileges[privilegeIndex] && privileges[privilegeIndex].endTurn);
    var mistreatment = state.collectiveDemands &&
      state.collectiveDemands.mistreatment || [];
    for (var mistreatmentIndex = 0; mistreatmentIndex < mistreatment.length;
        mistreatmentIndex++) {
      var turn = Number(mistreatment[mistreatmentIndex] &&
        mistreatment[mistreatmentIndex].turn);
      if (isFinite(turn)) note(turn + MISTREATMENT_DAYS + 1);
    }
    return next;
  }

  FB.ensureInstitutions = function (state, options) {
    if (!state || !state.player) return null;
    options = options || {};
    if (FB.ensureLocalInstitutions) FB.ensureLocalInstitutions(state);
    /* Royal-policy records and their standing county modifiers repair before
       the privilege roll, so protected-worship records are discovered against
       the modifiers the sync just maintained. */
    repairRealmPolicies(state);
    FB.realmPolicySync(state);
    repairPrivileges(state, !!options.skipLegacyRepairs);
    var elections = repairElectionStore(state, !!options.silent,
      !!options.skipLegacyRepairs);
    var demands = repairDemandStore(state);
    repairUprising(state);
    if (!options.skipLegacyRepairs) dailyRepairState = state;
    return { elections:elections, privileges:state.privileges, demands:demands };
  };

  /* With work, an empty object the caller keeps, one call does one piece and
     work.open stays true until the last. Nothing may act in between. */
  FB.institutionsDay = function (state, work) {
    return FB.dayPhases.piece(work, function (whole) { return institutionsDay(state, whole); });
  };
  // A quiet day has no yield: it waits only in the seasonal pass and before repairs.
  function* institutionsDay(state, whole) {
    if (FB.localInstitutionsSeason) {
      yield* FB.dayPhases.inPieces(whole, function (work) {
        return FB.localInstitutionsSeason(state, work);
      });
    }
    FB.commonsUprisingDay(state);
    if (FB.rebellionsDay) FB.rebellionsDay(state);
    var signature = institutionInputSignature(state);
    var stores = institutionStores(state);
    var sameStores = stores.every(function (store, index) {
      return store === dailyRepairStores[index];
    });
    if (dailyRepairState === state && dailyRepairSignature === signature &&
        sameStores && state.turn < dailyRepairNextDue) {
      return {
        elections:state.elections,
        privileges:state.privileges,
        demands:state.collectiveDemands
      };
    }
    yield;
    var skipLegacyRepairs = dailyRepairState === state;
    var result = FB.ensureInstitutions(state, {
      skipLegacyRepairs:skipLegacyRepairs
    });
    dailyRepairState = state;
    dailyRepairSignature = institutionInputSignature(state);
    dailyRepairStores = institutionStores(state);
    dailyRepairNextDue = institutionNextDueTurn(state);
    return result;
  }

  FB.institutionsYearly = function (state) {
    FB.ensureInstitutions(state);
    if (FB.realmPolicyYearly) FB.realmPolicyYearly(state);
    return queueCollectiveDemand(state);
  };
})();

/* Site institutions share the weighted voting primitive with council
   confirmations and the Estates. Reads never create or repair their ledger. */
(function () {
  'use strict';
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function church(def) { return !!def.officeId || def.kind === 'congregation'; }
  function enabled(s, def) {
    if (def && def.profileId) return !!(FB.religiousInstitutionEnabled && FB.religiousInstitutionEnabled(s, def));
    if (def && def.officeId && def.officeSystem !== undefined)
      return def.officeSystem === null || FB.systemEnabled(s, def.officeSystem, {faith:def.religion,realm:null});
    // The institution belongs to its own county, wherever the player lives.
    if (def && FB.systemEnabled(s, church(def) ? 'episcopal_sees' : 'civic_institutions',
      def.provinceId ? { province:def.provinceId } : undefined)) return true;
    // An office that sets its own system brings its chapter with it.
    var office = def && served(s, def);
    return !!office && office.officeSystem !== undefined && enabled(s, office);
  }
  /* The office a congregation serves as its chapter, or null. Callers may pass
     a copy of the definition. */
  function served(s, def) {
    if (def.kind !== 'congregation' || def.officeId || def.profileId) return null;
    var defs = FB.localInstitutionDefinitions(s), id = Object.keys(defs).filter(function (key) {
      var chapter = defs[key].officeId && defs[defs[key].chapterId];
      return !!chapter && chapter.provinceId === def.provinceId && chapter.site === def.site && chapter.city === def.city &&
        chapter.religion === def.religion && chapter.culture === def.culture;
    })[0];
    return id ? defs[id] : null;
  }
  // An abbey's head is one of its own monks or nuns.
  var MONASTIC = 'monk';
  FB.localInstitutionMonastic = function (def) {
    return !!def && !!def.officeProfile && def.officeProfile.holderRole === MONASTIC;
  };
  FB.localInstitutionEnabled = enabled;
  function row(s, id) { return s.localInstitutions && s.localInstitutions[id]; }
  function person(id) { return { kind:'character', id:id }; }
  function county(def) { return def.provinceId ? { kind:'county', id:def.provinceId } : null; }
  function subjectKey(subject) { return subject.kind + ':' + subject.id; }
  function generation(s, subject) {
    return subject.kind === 'realm' ? FB.realmRulerGeneration(s, subject.id) : subject.id;
  }
  function controller(s, def) { return def.provinceId && FB.settlementCountyHolder(s, def.provinceId) || null; }
  function representative(s, def, record, offices) {
    if (def.officeId) return FB.religiousOfficeSnapshot(s, def.officeId, offices);
    var c = record && s.chars[record.representativeId];
    return c && !c.dead ? c : null;
  }
  function present(s, def) {
    if (!def.provinceId) return true;
    var sites = FB.world.sitesByProv && FB.world.sitesByProv[def.provinceId];
    return !!(sites && sites.list.some(function (site) { return site.site === def.site; }) && controller(s, def));
  }
  function recognition(s, mandate, issuer, subject, scope) {
    var source = FB.legitimacySourceFor(s,mandate,issuer);
    if (!source) return null;
    var existing = FB.political.legitimacy(s, subject, scope, source).filter(function (r) {
      return r.issuer.kind === issuer.kind && r.issuer.id === issuer.id;
    })[0];
    if (existing) return existing;
    /* A succession can suspend an existing active recognition. Reaffirm it
       only in this explicit consenting transaction, never in a read. */
    var old = (s.authority && s.authority.recognitions || []).filter(function (r) {
      return r.status === 'active' && r.source === source &&
        r.issuer.kind === issuer.kind && r.issuer.id === issuer.id &&
        r.subject.kind === subject.kind && r.subject.id === subject.id &&
        ((!r.scope && !scope) || r.scope && scope && r.scope.kind === scope.kind && r.scope.id === scope.id);
    })[0];
    if (old) {
      FB.authorityRecognitionTransition(s, old.id, 'reaffirm');
      return FB.political.legitimacy(s, subject, scope, source).filter(function (r) { return r.id === old.id; })[0] || null;
    }
    return FB.authorityRecognize(s, { source:source, issuer:issuer, subject:subject, scope:scope });
  }
  function makeRepresentative(s, def, initial) {
    var profile = initial && def.representative || {};
    var name = profile.name || initial && def.historicalName;
    // Someone who holds an office, or speaks for its chapter, can hold it.
    var office = def.officeId ? def : served(s, def), fit = office && office.officeProfile || {};
    var sex = profile.sex || fit.holderSex || 'm';
    var c = FB.makeCharacter(s, { name:name || FB.randomName(def.culture, sex, null, s, def.religion),
      sex:sex, culture:def.culture, religion:def.religion,
      born:profile.born === undefined ? s.date.year - 48 : profile.born,
      station:profile.station === undefined ? church(def) ? 3 : 2 : profile.station,
      role:profile.role || fit.holderRole || (def.kind === 'congregation' ? MONASTIC : church(def) ? 'priest' : 'notable'), quality:2, traitsN:1,
      traits:profile.traits && profile.traits.slice() });
    if (profile.skills) Object.keys(profile.skills).forEach(function (skill) { c.skills[skill] = profile.skills[skill]; });
    c.homeProvinceId = def.provinceId;
    c.generatedOfficeholder = !name;
    return c.id;
  }
  // Each opening roster seat is drawn alone, so a new see or council moves no other.
  function openingRepresentative(s, id, def) {
    return FB.withSeed(FB.creationScope(s, 'institution|' + id), function () {
      return makeRepresentative(s, def, true);
    });
  }
  FB.ensureLocalInstitutions = function (s, seeds, options) {
    // Only a campaign without a ledger opens one; see creating below.
    if (s.localInstitutions) return s.localInstitutions;
    if (!FB.systemAvailable(s, 'civic_institutions') && !FB.systemAvailable(s, 'episcopal_sees') &&
        !Object.keys(FB.localInstitutionDefinitions(s)).some(function (id) {
          return enabled(s, FB.localInstitutionDefinitions(s)[id]);
        })) return null;
    // An existing ledger is the campaign's opening roster. Content additions
    // do not allocate new representatives while restoring or ticking that save.
    var creating = s.localInstitutions === undefined;
    var defs = FB.localInstitutionDefinitions(s);
    for (var id in defs) {
      var def = defs[id];
      if (!enabled(s, def) || !present(s, def)) continue;
      if (def.freshOnly && !(options && options.fresh) && !row(s, id)) continue;
      if (!s.localInstitutions) s.localInstitutions = {};
      if (row(s, id)) continue;
      if (!creating) continue;
      if (def.profileId) {
        s.localInstitutions[id] = FB.religiousInstitutionOpeningRow(id, def);
        if (def.officeId) {
          s.religiousHeads = s.religiousHeads || {};
          s.religiousHeads[def.officeId] = null;
          s.religiousHeadVacancies = s.religiousHeadVacancies || {};
          s.religiousHeadVacancies[def.officeId] = { turn:s.turn, formerHolder:null };
        }
        continue;
      }
      var seeded = seeds && seeds[id];
      var head = church(def) && s.religiousHeads && s.religiousHeads[def.officeId];
      var vacancy = church(def) && s.religiousHeadVacancies && s.religiousHeadVacancies[def.officeId];
      var vacant = !head && (def.vacant || vacancy && vacancy.formerHolder ||
        church(def) && seeded && (!s.chars[seeded] || s.chars[seeded].dead));
      /* Nulls seeded by the initial generic head repair are not historical
         vacancies unless the definition says so. Restore keeps known vacancies. */
      var repId = vacant ? null : head || seeded || openingRepresentative(s, id, def);
      s.localInstitutions[id] = { id:id, site:def.site, representativeId:repId,
        standing:{}, demands:['provision','protection','courts','tolerance','taxRelief'],
        consentRights:church(def) ? ['mediation'] : ['courts','taxation'],
        petitions:{}, history:[], rightIds:[] };
      if (def.officeId) {
        s.religiousHeads = s.religiousHeads || {};
        s.religiousHeads[def.officeId] = repId;
        s.religiousHeadVacancies = s.religiousHeadVacancies || {};
        if (repId) delete s.religiousHeadVacancies[def.officeId];
        else s.religiousHeadVacancies[def.officeId] = vacancy || { turn:s.turn, formerHolder:null };
      }
    }
    // Opening letters recognize these people, not every later successor or ruler.
    var offices = creating && options && options.fresh ? FB.religiousOffices(s) : null;
    if (creating && options && options.fresh) Object.keys(defs).forEach(function (id) {
      var def = defs[id], issuer = def.officeId && FB.religiousOfficeSnapshot(s, def.officeId, offices);
      if (!row(s, id) || !issuer) return;
      (def.communionWith || []).forEach(function (targetId) {
        var target = defs[targetId], holder = target && FB.religiousOfficeSnapshot(s, target.officeId, offices);
        if (row(s, targetId) && holder) FB.authorityRecognize(s, {
          source:FB.legitimacySourceFor(s,'religious_head',{kind:'religious-office',id:def.officeId}), issuer:{kind:'religious-office',id:def.officeId},
          subject:{kind:'character',id:holder.id}
        });
      });
    });
    return s.localInstitutions || null;
  };
  function listed(s, id, def) {
    return !def.profileId && !!row(s, id) && enabled(s, def) && present(s, def);
  }
  FB.localInstitutionList = function (s, kind) {
    var defs = FB.localInstitutionDefinitions(s);
    return Object.keys(defs).filter(function (id) {
      return (!kind || (kind === 'church') === church(defs[id])) && listed(s, id, defs[id]);
    }).map(function (id) { return { id:id, def:copy(defs[id]), record:copy(row(s, id)) }; });
  };
  /* The player deals with the seats of their own realm: the one that owns their
     county, or any county they control. An off-map seat belongs to no realm and
     stays in reach, and so does a seat with an unfinished petition of theirs. */
  function inPlayerReach(s, item) {
    var pid = item.def.provinceId, home = s.owner[s.player.provinceId];
    if (!pid || home && s.owner[pid] === home || controller(s, item.def) === 'player') return true;
    return ['realm:player', 'character:' + s.player.charId].some(function (key) {
      var asked = item.record.petitions[key];
      return !!asked && ['petition','bargain'].indexOf(asked.stage) >= 0 && s.turn < asked.expiresTurn;
    });
  }
  FB.playerCityInstitutions = function (s) {
    if (!s || !s.player) return [];
    return FB.localInstitutionList(s, 'city').filter(function (item) { return inPlayerReach(s, item); });
  };
  FB.playerChurchInstitutions = function (s) {
    var c = s && s.player && s.chars && s.chars[s.player.charId];
    if (!c || !c.religion) return [];
    var institutions = FB.localInstitutionList(s, 'church').filter(function (item) {
      return item.def.religion === c.religion;
    });
    // The Bishoprics deed requires an episcopal office of the player's faith.
    // A vacant see still qualifies; a congregation alone does not.
    if (!institutions.some(function (item) { return !!item.def.officeId; })) return [];
    return institutions.filter(function (item) { return inPlayerReach(s, item); });
  };
  FB.localInstitutionName = function (id, s) {
    var def = FB.localInstitutionDefinitions(s)[id];
    if (!def) return '';
    if (def.profileId) return FB.T('{institution} at {place}', {
      institution:FB.dataText(s, s && s.player && s.player.charId, 'religiousInstitutionProfile', def.profileId,
        FBDATA.religiousInstitutionProfiles[def.profileId], 'name', {}), place:def.city });
    if (def.kind === 'senate') return FB.T('Senate of {city}', { city:def.city });
    if (def.kind === 'patriarchate') return FB.T('Patriarchate of {city}', { city:def.city });
    if (def.kind === 'congregation') return FB.T('Congregation of {city}', { city:def.city });
    if (FB.localInstitutionMonastic(def)) return FB.T('Abbey of {city}', { city:def.city });
    if (church(def)) return FB.T('See of {city}', { city:def.city });
    return FB.T('Council of {city}', { city:def.city });
  };
  function termsCopy(terms) {
    terms = terms || {};
    return { provision:terms.provision === true, protection:terms.protection === true,
      courts:terms.courts === true, tolerance:terms.tolerance === true,
      taxRelief:terms.taxRelief === true, contractId:typeof terms.contractId === 'string' ? terms.contractId : null };
  }
  function treatment(s, pid) {
    // One reading of the county answers all three questions.
    var local = pid && FB.political.communityGovernance(s, pid) || null;
    return { governance:local,
      consent:!pid || FB.political.civicConsent(s, pid, local).allowed,
      extraction:!!pid && (FB.hasModifier(s, 'fiscal_extraction', pid) ||
        !!(local && local.identity && local.identity.taxation === 'discriminatory' && local.otherCultureShare > 0)),
      persecution:!!pid && !FB.political.worshipProtected(s, pid, local) };
  }
  function faithOf(actor, subject) {
    return actor && (subject.kind === 'realm' ? actor.realmReligionId : actor.religionId);
  }
  // Church support for the subject here from an office of the institution's faith.
  function mediations(s, def, subject, offices) {
    return FB.legitimacyByMandate(s, subject, county(def), 'religious_head').filter(function (rec) {
      return offices[rec.issuer.id] && offices[rec.issuer.id].religionId === def.religion;
    }).map(function (rec) { return rec.id; });
  }
  function facts(s, id, subject) {
    var offices = FB.religiousOffices(s);
    var def = FB.localInstitutionDefinitions(s)[id], record = row(s, id), rep = representative(s, def, record, offices);
    var owner = controller(s, def);
    var actor = FB.political.actor(s, subject);
    var pending = record.petitions[subjectKey(subject)] || null;
    var mediationIds = mediations(s, def, subject, offices);
    var policy = treatment(s, def.provinceId);
    return { representativeId:rep && rep.id || null, owner:owner,
      faithId:faithOf(actor, subject), mediationIds:mediationIds,
      ownerGeneration:owner ? FB.realmRulerGeneration(s, owner) : null,
      subjectGeneration:actor ? generation(s, subject) : null,
      standing:record.standing[subjectKey(subject)] || 0, pending:pending && copy(pending),
      atWar:owner ? FB.isRealmAtWar(s, owner) : false,
      governance:policy.governance, consent:policy.consent,
      extraction:policy.extraction, persecution:policy.persecution,
      funds:subject.kind === 'character' ? subject.id === s.player.charId ? s.player.gold : 0 :
        subject.id === 'player' ? s.player.gold : FB.treasuryAvailable(s, subject.id) };
  }
  /* known: the facts of a quote for the same institution and subject since which
     only their petition was written. The petition itself is always read anew. */
  FB.localInstitutionQuote = function (s, id, subject, action, terms, known) {
    var def = FB.localInstitutionDefinitions(s)[id], record = row(s, id);
    var out = { allowed:false, reason:FB.T('This institution is unavailable.'), action:action,
      institutionId:id, subject:subject && copy(subject), cost:0, stamp:null };
    if (!enabled(s, def) || def.profileId || !record || !present(s, def) || !FB.political.actor(s, subject)) return out;
    var asked = record.petitions[subjectKey(subject)] || null;
    var f = known ? Object.assign({}, known, { pending:asked && copy(asked) }) : facts(s, id, subject), pending = f.pending;
    out.terms = termsCopy(terms || pending && pending.terms);
    out.facts = f;
    out.cost = action === 'ratify' && out.terms.provision ? 5 : 0;
    var contract = out.terms.contractId && FB.political.contract(s, out.terms.contractId);
    var localContract = contract && contract.effective && subject.kind === 'realm' &&
      (contract.patronRealmId === f.owner || contract.federateRealmId === f.owner) &&
      (contract.federateRealmId === subject.id || contract.patronRealmId === subject.id);
    var authorized = subject.kind === 'realm' ? subject.id === f.owner :
      subject.id === s.player.charId && s.player.provinceId === def.provinceId;
    var pendingLive = pending && pending.representativeId === f.representativeId &&
      pending.owner === f.owner && pending.ownerGeneration === f.ownerGeneration &&
      pending.subjectGeneration === f.subjectGeneration && s.turn < pending.expiresTurn;
    var reason = null;
    if (!f.representativeId) reason = FB.T('The office is vacant.');
    else if (action === 'petition') {
      if (!authorized && !localContract)
        reason = FB.T('Only the local household, controlling ruler, or a contracted service partner may petition.');
      else if (pendingLive && (['petition','bargain'].indexOf(pending.stage) >= 0 ||
          pending.stage === 'ratified' && FB.localInstitutionConsent(s, id, subject, f)))
        reason = FB.T('A petition or current agreement already exists.');
      else if (pending && s.turn < pending.retryTurn) reason = FB.T('Wait until the next season before petitioning again.');
    } else if (['bargain','ratify','refuse'].indexOf(action) < 0 || !pendingLive ||
        ['petition','bargain'].indexOf(pending.stage) < 0) reason = FB.T('Petition the institution again; the counterparties or term have changed.');
    else if (action === 'ratify' && pending.stage !== 'bargain') reason = FB.T('Present terms before calling the vote.');
    if (!reason && action === 'ratify' && JSON.stringify(out.terms) !== JSON.stringify(pending.terms))
      reason = FB.T('Revise the bargain before voting on different terms.');
    if (!reason && out.terms.contractId && !localContract) reason = FB.T('The service contract must be active and bind this city’s controller and the applicant.');
    if (!reason && action === 'ratify' && out.cost > f.funds) reason = FB.T('Provisioning requires {money:cost}.', { cost:out.cost });
    if (!reason && action === 'ratify' && !church(def) && !f.consent)
      reason = FB.T('The community opposes a civic agreement under its current treatment.');
    if (!reason && action === 'ratify' && out.terms.tolerance && f.persecution)
      reason = FB.T('Protect worship before promising religious tolerance.');
    if (!reason && action === 'ratify' && out.terms.taxRelief && f.extraction)
      reason = FB.T('End discriminatory taxation and extraordinary extraction before promising tax relief.');
    if (!reason && action === 'ratify' && !church(def) && f.faithId !== def.religion && !f.mediationIds.length)
      reason = FB.T('A bishop of the city’s faith must mediate before this interfaith bargain is ratified.');
    if (!reason && action !== 'refuse' && out.terms.taxRelief && (subject.kind !== 'realm' || subject.id !== f.owner))
      reason = FB.T('Only the controlling ruler may promise tax relief.');
    out.allowed = !reason;
    out.reason = reason;
    var t = out.terms;
    out.electorates = [
      { id:'provision', weight:2, posture:t.provision || localContract ? 'support' : 'oppose' },
      { id:'protection', weight:2, posture:t.protection && (!f.atWar || f.standing >= 0) ? 'support' : 'oppose' },
      { id:'courts', weight:3, posture:t.courts && f.standing > -50 ? 'support' : 'oppose' },
      { id:'tolerance', weight:2, posture:t.tolerance && !f.persecution ? 'support' : 'oppose' },
      { id:'taxation', weight:1, posture:t.taxRelief && !f.extraction ? 'support' : 'oppose' }
    ];
    out.supportWeight = out.electorates.reduce(function (n, e) { return n + (e.posture === 'support' ? e.weight : 0); }, 0);
    out.majority = 6;
    out.stamp = JSON.stringify([id, subject, action, out.terms, f, contract]);
    return out;
  };
  /* Asks the cheap questions first: most lapsed or missing agreements need no
     look at the county or its recognitions. Every condition is a plain read, so
     their order does not matter. policy is the county's treatment when the
     caller has just read it. */
  FB.localInstitutionConsent = function (s, id, subject, policy) {
    var r = row(s, id), p = subject && r && r.petitions && r.petitions[subjectKey(subject)];
    if (!p || p.stage !== 'ratified' || !(s.turn < p.expiresTurn)) return false;
    var def = FB.localInstitutionDefinitions(s)[id];
    if (!enabled(s, def) || !present(s, def)) return false;
    var actor = FB.political.actor(s, subject);
    if (!actor) return false;
    var offices = FB.religiousOffices(s), rep = representative(s, def, r, offices), owner = controller(s, def);
    if (!rep || !rep.id || p.representativeId !== rep.id || p.owner !== owner ||
        p.ownerGeneration !== (owner ? FB.realmRulerGeneration(s, owner) : null) ||
        p.subjectGeneration !== generation(s, subject)) return false;
    if (p.terms.contractId && !(FB.political.contract(s, p.terms.contractId) || {}).effective) return false;
    policy = policy || treatment(s, def.provinceId);
    if (!church(def) && !policy.consent || p.terms.tolerance && policy.persecution ||
        p.terms.taxRelief && policy.extraction) return false;
    if (!church(def) && faithOf(actor, subject) !== def.religion && !mediations(s, def, subject, offices).length) return false;
    return FB.legitimacyByMandate(s, subject, county(def), church(def) ? 'religious_head' : 'community')
      .some(function (rec) { return rec.id === p.recognitionId; });
  };
  FB.localInstitutionRights = function (s, id, issuerId) {
    var def = FB.localInstitutionDefinitions(s)[id], r = row(s, id);
    var rep = def && r && representative(s, def, r);
    if (!enabled(s, def) || !rep || church(def) || controller(s, def) !== issuerId) return null;
    var proof = recognition(s, 'community', county(def), person(rep.id), county(def));
    if (!proof) return null;
    ['peace','consent'].forEach(function (power) {
      var right = FB.authorityEstablishRight(s, { issuer:{ kind:'realm', id:issuerId },
        beneficiary:person(rep.id), scope:county(def), power:power, basis:'recognition', basisRef:proof.id });
      if (right && r.rightIds.indexOf(right.id) < 0) r.rightIds.push(right.id);
    });
    var live = FB.political.rights(s, person(rep.id)).filter(function (right) {
      return right.effective && right.issuer.id === issuerId && right.scope.id === def.provinceId &&
        r.rightIds.indexOf(right.id) >= 0;
    }).map(function (right) { return right.id; });
    return live.length ? live : null;
  };
  /* A religious ruler agrees with their own office and chapter each year. That
     is news only to the people of those lands. */
  function ownOffice(s, id, subject) {
    var E = FB.ecclesiasticalGovernment, bound = E && FB.political.isRealmReference(subject) &&
      E.active(s, subject.id) && E.row(s, subject.id);
    var office = bound && FB.localInstitutionDefinitions(s)[bound.institutionId];
    return !!office && (id === bound.institutionId || id === office.chapterId) && E.localRealm(s) !== subject.id;
  }
  FB.localInstitutionApply = function (s, reviewed) {
    if (!reviewed || !reviewed.subject) return false;
    var fresh = FB.localInstitutionQuote(s, reviewed.institutionId, reviewed.subject, reviewed.action, reviewed.terms);
    if (!fresh.allowed || fresh.stamp !== reviewed.stamp) return false;
    return applyFresh(s, fresh);
  };
  // An allowed quote, made with nothing changed since.
  function applyFresh(s, fresh) {
    var id = fresh.institutionId, def = FB.localInstitutionDefinitions(s)[id], r = row(s, id);
    var key = subjectKey(fresh.subject), f = fresh.facts, p = r.petitions[key];
    if (fresh.action === 'petition') {
      r.petitions[key] = { subject:copy(fresh.subject), stage:'petition', terms:fresh.terms,
        representativeId:f.representativeId, owner:f.owner, ownerGeneration:f.ownerGeneration,
        subjectGeneration:f.subjectGeneration, expiresTurn:s.turn + 360, retryTurn:s.turn,
        startedTurn:s.turn, recognitionId:null };
    } else if (fresh.action === 'bargain') {
      p.terms = fresh.terms; p.stage = 'bargain';
    } else {
      var ballot = fresh.action === 'refuse' ? null : FB.politicalBallot(fresh.electorates);
      var passed = !!(ballot && ballot.passed);
      var rec = passed && recognition(s, church(def) ? 'religious_head' : 'community',
        def.officeId ? { kind:'religious-office', id:def.officeId } : church(def)
          ? person(f.representativeId) : county(def), fresh.subject, county(def));
      if (passed && !rec) return false;
      if (passed && fresh.cost && !FB.treasuryTransfer(s, fresh.subject.kind === 'character' ? 'player' : fresh.subject.id, null, fresh.cost, false, fresh.subject.kind === 'character')) return false;
      p.stage = passed ? 'ratified' : 'refused';
      p.recognitionId = rec && rec.id || null;
      p.retryTurn = s.turn + 90;
      p.resolvedTurn = s.turn;
      p.ballot = ballot;
      r.standing[key] = FB.clamp((r.standing[key] || 0) + (passed ? 10 : -10), -100, 100);
      r.history.push({ subject:copy(fresh.subject), result:p.stage, turn:s.turn, terms:copy(p.terms) });
      if (r.history.length > 24) r.history.shift();
      if (passed && def.provinceId) {
        if (fresh.terms.provision) FB.addModifier(s, 'civic_provisioning', def.provinceId);
        if (fresh.terms.protection && fresh.terms.courts && fresh.terms.tolerance) FB.addModifier(s, 'civic_guarantees', def.provinceId);
        if (fresh.terms.taxRelief) FB.addModifier(s, 'tax_concession', def.provinceId);
        if (fresh.subject.kind === 'realm' && fresh.subject.id === f.owner && fresh.terms.courts && !church(def))
          FB.localInstitutionRights(s, id, f.owner);
      } else if (!passed && def.provinceId && fresh.subject.kind === 'realm' && fresh.subject.id === f.owner) {
        FB.addModifier(s, 'institutional_resistance', def.provinceId);
      }
      if (!ownOffice(s, id, fresh.subject)) FB.news(s, FB.msg('news.institution.bargain',
        { forms:{ select:'value', param:'result', cases:{
          ratified:'📜 {city} records the promised terms of an institutional bargain.',
          other:'🏛 {city} refuses the proposed institutional bargain.' } } },
        { city:def.city, result:p.stage }));
    }
    return copy(r.petitions[key]);
  }
  FB.localInstitutionSettle = function (s, id, subject, terms) {
    if (FB.localInstitutionConsent(s, id, subject)) return copy(row(s, id).petitions[subjectKey(subject)]);
    // Petitioning and bargaining write only the petition, so the stages share
    // the other facts. Ratifying is the last and nothing is asked after it.
    var actions = ['petition','bargain','ratify'], known;
    for (var i = 0; i < actions.length; i++) {
      var p = row(s, id) && row(s, id).petitions[subjectKey(subject)];
      var q = FB.localInstitutionQuote(s, id, subject, actions[i], terms, known);
      known = q.facts;
      if (actions[i] === 'petition' && !q.allowed && p && ['petition','bargain'].indexOf(p.stage) >= 0 &&
          FB.localInstitutionQuote(s, id, subject, 'bargain', terms, known).allowed) continue;
      if (!q.allowed || !applyFresh(s, q)) return null;
    }
    return FB.localInstitutionConsent(s, id, subject) ? copy(row(s, id).petitions[subjectKey(subject)]) : null;
  };
  FB.localInstitutionMediationQuote = function (s, id, subject, provinceId) {
    var def = FB.localInstitutionDefinitions(s)[id], r = row(s, id);
    var rep = def && r && representative(s, def, r);
    var allowed = !!(enabled(s, def) && !def.profileId && church(def) && r && rep && present(s, def) &&
      FB.political.actor(s, subject) && provinceId && FB.world.byId[provinceId] && s.owner[provinceId] &&
      (!def.jurisdictionIds || def.jurisdictionIds.indexOf(provinceId) >= 0) &&
      FB.political.worshipProtected(s, provinceId));
    return { allowed:allowed, action:'mediate', institutionId:id, subject:subject && copy(subject),
      provinceId:provinceId, cost:0, reason:allowed ? null : FB.T('Mediation needs a living religious representative and a county where worship is protected.'),
      stamp:JSON.stringify([id, subject, subject && FB.political.actor(s, subject) && generation(s, subject),
        provinceId, rep && rep.id, def && controller(s, def), s.owner[provinceId],
        s.owner[provinceId] && FB.realmRulerGeneration(s, s.owner[provinceId]),
        provinceId && FB.political.communityGovernance(s, provinceId), allowed]) };
  };
  FB.localInstitutionMediate = function (s, id, subject, provinceId, reviewed) {
    var q = FB.localInstitutionMediationQuote(s, id, subject, provinceId);
    if (!q.allowed || reviewed && reviewed.stamp !== q.stamp) return null;
    var def = FB.localInstitutionDefinitions(s)[id];
    var scope = { kind:'county', id:provinceId };
    return recognition(s, 'religious_head', def.officeId ? { kind:'religious-office', id:def.officeId }
      : person(row(s, id).representativeId), subject, scope);
  };
  /* Asked every day, it acts once a season. With work, an empty object the caller
     keeps, one call does one piece and work.open stays true until the last. */
  FB.localInstitutionsSeason = function (s, work) {
    return FB.dayPhases.piece(work, function (whole) { return localInstitutionsSeason(s, whole); });
  };
  // Each yield is a place where the pass may wait for the next frame.
  function* localInstitutionsSeason(s, whole) {
    if (FB.religiousInstitutionCompact) FB.religiousInstitutionCompact(s);
    if (FB.religiousInstitutionAI) {
      yield* FB.dayPhases.inPieces(whole, function (work) { return FB.religiousInstitutionAI(s, work); });
    }
    if (FB.religiousActivityAI) FB.religiousActivityAI(s);
    if (!s.localInstitutions) return;
    var period = Math.floor(s.turn / 90);
    if (period < 1) return;
    if (s.localInstitutionPeriod === period) return;
    yield;
    // Read in place: a detached list would copy every record and its history.
    var defs = FB.localInstitutionDefinitions(s), items = Object.keys(defs).filter(function (id) { return listed(s, id, defs[id]); });
    var candidacies = Object.keys(s.localInstitutions).filter(function (id) {
      var p = s.localInstitutions[id].officePetition;
      return p && p.status === 'pending';
    });
    if (!items.length && !candidacies.length) return;
    s.localInstitutionPeriod = period;
    FB.ensureLocalInstitutions(s);
    for (var id of items) {
      institutionSeason(s, defs, id);
      yield;
    }
    for (var petitioned of candidacies) {
      FB.localOfficePetitionSeason(s, petitioned);
      yield;
    }
  }
  // One institution's standing and demands, then its bargain with the county's ruler.
  function institutionSeason(s, defs, id) {
    var def = defs[id], r = row(s, id), owner = controller(s, def);
    if (!owner || !FB.political.actor(s, { kind:'realm', id:owner })) return;
    var subject = { kind:'realm', id:owner }, key = subjectKey(subject);
    var p = r.petitions[key];
    var policy = treatment(s, def.provinceId);
    if (!def.officeId && !representative(s, def, r)) r.representativeId = makeRepresentative(s, def);
    var exposure = (FB.isRealmAtWar(s, owner) ? -2 : 1) +
      (FB.hasModifier(s, 'civic_provisioning', def.provinceId) ? 3 : 0) +
      (FB.hasModifier(s, 'civic_guarantees', def.provinceId) ? 2 : 0) +
      (FB.hasModifier(s, 'tax_concession', def.provinceId) ? 2 : 0) -
      (policy.extraction ? 10 : 0) - (policy.persecution ? 8 : 0);
    r.standing[key] = FB.clamp((r.standing[key] || 0) + exposure, -100, 100);
    r.demands = ['courts','tolerance'];
    if (FB.isRealmAtWar(s, owner)) r.demands.push('protection');
    if (!FB.hasModifier(s, 'civic_provisioning', def.provinceId)) r.demands.push('provision');
    if (policy.extraction) r.demands.push('taxRelief');
    if (owner === 'player' || p && (s.turn < p.retryTurn || FB.localInstitutionConsent(s, id, subject, policy))) return;
    if (!church(def) && FB.political.actor(s, subject).realmReligionId !== def.religion) {
      Object.keys(defs).some(function (seeId) {
        var see = defs[seeId];
        return see.provinceId === def.provinceId && see.religion === def.religion && church(see) && listed(s, seeId, see) &&
          !!FB.localInstitutionMediate(s, seeId, subject, def.provinceId);
      });
    }
    FB.localInstitutionSettle(s, id, subject, { provision:FB.treasuryAvailable(s, owner) >= 5,
      protection:true, courts:true, tolerance:!policy.persecution, taxRelief:!policy.extraction });
  }
  FB.validateLocalInstitutionState = function (s) {
    function plain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function own(o, key) { return Object.prototype.hasOwnProperty.call(o || {}, key); }
    function fail(path) { throw new Error(FB.T('Invalid v4 save field at {path}.', { path:path })); }
    function validTerms(terms) {
      return plain(terms) && ['provision','protection','courts','tolerance','taxRelief'].every(function (term) {
        return typeof terms[term] === 'boolean';
      }) && (terms.contractId === null || typeof terms.contractId === 'string' && !!terms.contractId);
    }
    if (s.localInstitutionPeriod !== undefined && (!Number.isInteger(s.localInstitutionPeriod) || s.localInstitutionPeriod < 0)) fail('state.localInstitutionPeriod');
    if (s.localInstitutions === undefined) return true;
    if (!plain(s.localInstitutions)) fail('state.localInstitutions');
    for (var id in s.localInstitutions) if (own(s.localInstitutions, id)) {
      var def = own(FB.localInstitutionDefinitions(s), id) && FB.localInstitutionDefinitions(s)[id];
      var r = s.localInstitutions[id], path = 'state.localInstitutions.' + id;
      if (!def || !plain(r) || r.id !== id || r.site !== def.site ||
          r.representativeId !== null && (typeof r.representativeId !== 'string' || !own(s.chars, r.representativeId)) ||
          !plain(r.standing) || !plain(r.petitions) || !Array.isArray(r.demands) || !Array.isArray(r.consentRights) ||
          !Array.isArray(r.rightIds) || !Array.isArray(r.history) || r.history.length > 24) fail(path);
      if (r.demands.some(function (d) { return ['provision','protection','courts','tolerance','taxRelief'].indexOf(d) < 0; }) ||
          r.consentRights.some(function (d) { return ['courts','taxation','mediation'].indexOf(d) < 0; }) ||
          r.rightIds.some(function (v) { return typeof v !== 'string' || !v; })) fail(path);
      for (var k in r.standing) if (own(r.standing, k) &&
          (!Number.isFinite(r.standing[k]) || r.standing[k] < -100 || r.standing[k] > 100)) fail(path + '.standing');
      for (var key in r.petitions) if (own(r.petitions, key)) {
        var p = r.petitions[key];
        if (!plain(p) || !plain(p.subject) || ['character','realm'].indexOf(p.subject.kind) < 0 ||
            typeof p.subject.id !== 'string' || subjectKey(p.subject) !== key ||
            !own(p.subject.kind === 'realm' ? s.realms : s.chars, p.subject.id) ||
            ['petition','bargain','ratified','refused'].indexOf(p.stage) < 0 ||
            !plain(p.terms) || !Number.isInteger(p.startedTurn) || !Number.isInteger(p.expiresTurn) ||
            p.expiresTurn <= p.startedTurn || !Number.isInteger(p.retryTurn) ||
            typeof p.representativeId !== 'string' || !own(s.chars, p.representativeId) ||
            p.owner !== null && (typeof p.owner !== 'string' || !own(s.realms, p.owner)) ||
            p.recognitionId !== null && typeof p.recognitionId !== 'string') fail(path + '.petitions.' + key);
        if (p.owner === null ? p.ownerGeneration !== null : !Number.isInteger(p.ownerGeneration) || p.ownerGeneration < 0)
          fail(path + '.petitions.' + key + '.ownerGeneration');
        if (p.subject.kind === 'realm' ? !Number.isInteger(p.subjectGeneration) || p.subjectGeneration < 0 : p.subjectGeneration !== p.subject.id)
          fail(path + '.petitions.' + key + '.subjectGeneration');
        if (!validTerms(p.terms)) fail(path + '.petitions.' + key + '.terms');
        if (p.stage === 'ratified' && (!p.recognitionId || !plain(p.ballot) || p.ballot.passed !== true)) fail(path + '.petitions.' + key + '.result');
      }
      if (r.history.some(function (entry) {
        return !plain(entry) || !plain(entry.subject) || typeof entry.subject.id !== 'string' ||
          ['character','realm'].indexOf(entry.subject.kind) < 0 || ['ratified','refused'].indexOf(entry.result) < 0 ||
          !Number.isInteger(entry.turn) || !validTerms(entry.terms);
      })) fail(path + '.history');
      if (r.officePetition !== undefined && !FB.validateLocalOfficePetition(s,id)) fail(path + '.officePetition');
    }
    return true;
  };
})();
