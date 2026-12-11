/* Fallowborn — temporary player travel, routes, encounters, and settlement. */
window.FB = window.FB || {};

(function () {
  'use strict';

  function balance(key, fallback) {
    return FBDATA.balance[key] !== undefined ? FBDATA.balance[key] : fallback;
  }
  function me(state) { return state.chars[state.player.charId]; }
  function purpose(id) { return FBDATA.travelPurposes && FBDATA.travelPurposes[id]; }
  FB.travelPurposeKind = function (id) { return (FBDATA.travelRules[id] || {}).kind; };
  FB.travelDefault = function (kind) { return FBDATA.travelDefaults[kind]; };
  function purposeMatches(actual, selected) {
    return actual === selected || (FBDATA.travelRules[actual] || {}).encounters === selected;
  }
  FB.validateTravelRules = function () {
    const errors = [], table = FBDATA.travelRules, defaults = FBDATA.travelDefaults, purposes = FBDATA.travelPurposes;
    const kinds = ['pilgrimage','trade','study','service','expedition','frontier','relationship','tournament','buying','quest'];
    function object(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function fields(o, keys, path) { for (const key of Object.keys(o)) if (keys.indexOf(key) < 0) errors.push(path + '.' + key + ' is unsupported.'); }
    if (!object(table) || !object(defaults) || !object(purposes) || Object.keys(purposes).length > 128) return ['travelRules requires bounded purpose, role and default tables.'];
    fields(defaults, ['trade','relationship','tournament','buying','quest'], 'travelDefaults');
    for (const kind of ['buying','quest']) if (defaults[kind] !== undefined && (!table[defaults[kind]] || table[defaults[kind]].kind !== kind)) errors.push('travelDefaults.' + kind + ' needs a matching purpose.');
    for (const kind of ['trade','relationship','tournament']) if (!table[defaults[kind]] || table[defaults[kind]].kind !== kind) errors.push('travelDefaults.' + kind + ' needs a matching purpose.');
    for (const id of Object.keys(table)) if (!Object.prototype.hasOwnProperty.call(purposes, id)) errors.push('travelRules.' + id + ' has no purpose definition.');
    for (const id of Object.keys(purposes)) {
      const def = purposes[id], rule = table[id], path = 'travelRules.' + id;
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !object(rule) || !object(def)) { errors.push(path + ' needs a purpose and role record.'); continue; }
      fields(rule, ['kind','encounters','arrivalEvent'], path);
      fields(def, ['name','icon','desc','cost','stake','minTier','maxTier','mode','minDev','targeted','repeatable','eras','yearMin','yearMax','system','systems','minStayDays'], 'travelPurposes.' + id);
      if (def.minStayDays !== undefined && (!Number.isInteger(def.minStayDays) || def.minStayDays < 1 || def.minStayDays > 360)) errors.push('travelPurposes.' + id + '.minStayDays must be a whole number from 1 to 360.');
      if (kinds.indexOf(rule.kind) < 0) errors.push(path + '.kind is unknown.');
      for (const key of ['name','desc']) if (typeof def[key] !== 'string' || !def[key].trim()) errors.push('travelPurposes.' + id + '.' + key + ' is required.');
      for (const key of ['cost','stake','minTier','maxTier','minDev']) {
        const n = def[key];
        if (key === 'cost' || n !== undefined) if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > (key === 'minTier' || key === 'maxTier' ? 7 : 100000)) errors.push('travelPurposes.' + id + '.' + key + ' is outside its numeric bounds.');
      }
      if (['minTier','maxTier'].some(function (key) { return def[key] !== undefined && !Number.isInteger(def[key]); }) || def.minTier !== undefined && def.maxTier !== undefined && def.minTier > def.maxTier) errors.push('travelPurposes.' + id + ' has an invalid tier range.');
      for (const key of ['targeted','repeatable']) if (def[key] !== undefined && typeof def[key] !== 'boolean') errors.push('travelPurposes.' + id + '.' + key + ' must be boolean.');
      const targeted = rule.kind === 'relationship' || rule.kind === 'tournament';
      if (!!def.targeted !== targeted || !targeted && ['sites','developed','capitals','foreign','frontier','makers','quest'].indexOf(def.mode) < 0 || (rule.kind === 'buying') !== (def.mode === 'makers') || (rule.kind === 'quest') !== (def.mode === 'quest') || rule.kind === 'frontier' && def.mode !== 'frontier' || rule.kind !== 'frontier' && def.mode === 'frontier') errors.push('travelPurposes.' + id + ' has an incompatible target mode.');
      if (!purposes[rule.encounters] || !table[rule.encounters] || table[rule.encounters].kind !== rule.kind) errors.push(path + '.encounters needs a purpose of the same kind.');
      if (rule.kind !== 'tournament' && !(FBDATA.events || []).some(function (event) { return event.id === rule.arrivalEvent; })) errors.push(path + '.arrivalEvent is unknown.');
      if (rule.kind === 'tournament' && rule.arrivalEvent !== undefined) errors.push(path + ' delegates arrival to scheduled games.');
      const period = FB.contentPeriodFault(def); if (period) errors.push(path + ' ' + period);
      errors.push.apply(errors, FB.systems.validateContent(def, 'travelPurposes.' + id));
    }
    return errors;
  };

  function settled(pid) {
    const pr = FB.world && FB.world.byId[pid];
    return !!(pr && !pr.wasteland && pr.culture && pr.religion);
  }
  function countyCulture(state, pid) {
    const pr = FB.world && FB.world.byId[pid];
    return pr && FB.countyCulture
      ? FB.countyCulture(state, pid) : pr && pr.culture;
  }
  function mercContractSeasonsTotal() {
    return Math.max(1, Math.floor(balance('mercContractSeasons', 4)));
  }
  function mercContractPay() {
    return Math.max(0, Number(balance('mercContractSeasonPay', 6)) || 0);
  }
  function mercContractCompletion() {
    return Math.max(0, Number(balance('mercContractCompletionGold', 20)) || 0);
  }
  function mercContractServed(state, contract) {
    return Math.max(0, Math.floor((state.turn - contract.startedTurn) / 90));
  }
  function mercContractAtWar(state, contract) {
    const realm = contract.realmId && state.realms[contract.realmId];
    return !!(realm && realm.alive &&
      FB.isRealmAtWar(state, contract.realmId));
  }

  function queueItem(state, id, travel, extra) {
    const loc = FB.world.byId[travel.currentId];
    const dest = FB.world.byId[travel.destinationId];
    const ctx = {
      locationId:loc ? loc.id : travel.currentId,
      destinationId:dest ? dest.id : travel.destinationId
    };
    if (travel.religiousActivity) ctx.activityJourneyTurn = travel.startTurn;
    const target = travel.targetCharId && state.chars[travel.targetCharId];
    if (target) ctx.visitname = FB.fullName(target);
    /* Contract stories quote the same frozen terms as the offer. */
    if (travel.contract) {
      ctx.realmId = travel.contract.realmId;
      ctx.mercPay = mercContractPay();
      ctx.mercSeasons = mercContractSeasonsTotal();
      ctx.mercPurse = mercContractCompletion();
      ctx.mercServed = Math.min(
        mercContractServed(state, travel.contract), ctx.mercSeasons);
    }
    if (extra) {
      for (const key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) ctx[key] = extra[key];
      }
    }
    FB.queueEvent(state, id, ctx, { travel:true });
  }
  function clearQueued(state) {
    state.eventQueue = (state.eventQueue || []).filter(function (item) {
      return !item.travel;
    });
    if (FB.ui && FB.ui.cancelTravelEvents) FB.ui.cancelTravelEvents();
  }
  function history(state) {
    const p = state.player;
    if (!Array.isArray(p.travelHistory)) p.travelHistory = [];
    return p.travelHistory;
  }
  function historyHas(state, purposeId, destinationId) {
    const list = Array.isArray(state.player.travelHistory) ? state.player.travelHistory : [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].purpose === purposeId &&
        (!destinationId || list[i].destinationId === destinationId)) return true;
    }
    return false;
  }
  function recordCompletion(state) {
    const t = state.player.travel;
    if (!t || t.completed) return;
    t.completed = true;
    if (purpose(t.purpose) && purpose(t.purpose).targeted) return;
    if (!historyHas(state, t.purpose, t.destinationId)) {
      history(state).push({
        purpose:t.purpose,
        destinationId:t.destinationId,
        turn:state.turn
      });
      if (FB.noteTraitProgress) FB.noteTraitProgress(state, 'roadwise', 1);
    }
  }
  /* The days a journey must stay at its destination before the road home: the
     purpose's own minStayDays, or the common minimum. */
  FB.travelMinimumStay = function (purposeId) {
    const def = purpose(purposeId);
    return def && def.minStayDays !== undefined
      ? def.minStayDays : balance('travelMinStayDays', 90);
  };
  function stayDays(state, travel) {
    if (!travel || travel.stayStartTurn === undefined) return 0;
    return Math.max(0, state.turn - travel.stayStartTurn);
  }
  function nextWorkDelay() {
    const min = Math.max(1, balance('travelWorkEventMinDays', 55));
    const max = Math.max(min, balance('travelWorkEventMaxDays', 85));
    return FB.ri(min, max);
  }

  FB.travelEnsure = function (state) {
    const p = state.player;
    if (!p.cooldowns) p.cooldowns = {};
    if (p.travel === undefined) p.travel = null;
    if (p.travelSettlement === undefined) p.travelSettlement = null;
    history(state);
    const t = p.travel;
    /* Old saves may be waiting on the former immediate return-or-settle
       decision. Its event id now introduces the mandatory stay, while these
       additive fields let destination time begin without a save migration. */
    if (t && !t.participationId && !t.partyInterrupted && t.phase === 'arrived' && t.completed) {
      if (t.stayStartTurn === undefined) t.stayStartTurn = state.turn;
      if (t.workEvents === undefined) t.workEvents = 0;
      if (t.stayStarted === undefined) t.stayStarted = true;
    }
    /* Journeys have always snapshotted their leg clock. Repair an older or
       mod-damaged record to the unmodified base value, never to a household
       standard that may have changed since departure. */
    if (t && (!isFinite(Number(t.legDays)) || Number(t.legDays) < 1)) {
      t.legDays = Math.max(1, balance('travelLegDays', 3));
    }
    if (t && (!isFinite(Number(t.legDaysLeft)) || Number(t.legDaysLeft) < 0)) {
      t.legDaysLeft = FB.travelNextLegDays(t);
    }
    if (t && t.targetCharId !== undefined &&
        typeof t.targetCharId !== 'string') delete t.targetCharId;
    if (t && t.wantedItem !== undefined &&
        typeof t.wantedItem !== 'string') delete t.wantedItem;
    if (t && t.targetCourtship !== undefined) {
      t.targetCourtship = !!t.targetCourtship;
    }
    if (t && t.marriageResidence !== undefined) {
      const residence = t.marriageResidence;
      if (!residence || typeof residence !== 'object' ||
          typeof residence.spouseId !== 'string' ||
          typeof residence.destinationId !== 'string') {
        delete t.marriageResidence;
      } else {
        residence.promptPending = !!residence.promptPending;
      }
    }
    /* An active mercenary contract rides the paid-service journey that
       created it. Additive repair keeps old saves (and mods) safe: a damaged
       record is dropped, never invented. */
    if (t && t.contract !== undefined) {
      const contract = t.contract;
      if (!contract || typeof contract !== 'object' || Array.isArray(contract) ||
          typeof contract.realmId !== 'string') {
        delete t.contract;
      } else {
        if (!isFinite(Number(contract.startedTurn))) {
          contract.startedTurn = state.turn;
        }
        contract.paidSeasons = Math.max(0, Number(contract.paidSeasons) || 0);
        contract.renewals = Math.max(0, Number(contract.renewals) || 0);
      }
    }
    /* A frontier withdrawal rides the journey record: the gateway, its
       controller, and the sovereign are snapshotted at departure and the
       milestones accrue during the stay. A damaged record is dropped, never
       invented; the tick and validation paths then cancel the journey because
       the attempt can no longer be resolved honestly. */
    if (t && FB.travelPurposeKind(t.purpose) === 'frontier') {
      const frontier = t.frontier;
      if (!frontier || typeof frontier !== 'object' || Array.isArray(frontier) ||
          typeof frontier.gatewayId !== 'string' ||
          typeof frontier.charId !== 'string') {
        t.frontier = null;
      } else {
        frontier.milestones = Math.max(0,
          Math.floor(Number(frontier.milestones) || 0));
        if (typeof frontier.holderId !== 'string') frontier.holderId = null;
        if (typeof frontier.sovereignId !== 'string') frontier.sovereignId = null;
      }
    }
    return t;
  };

  FB.travelLocation = function (state) {
    const t = FB.travelEnsure(state);
    const named = FB.householdParties && FB.householdParties.journeys;
    const partyPlace = named && named.location(state,state.player.charId);
    if (partyPlace) return FB.world.byId[partyPlace] || null;
    const carried = t && t.participationId && t.phase === 'arrived' && FB.expeditionParticipants && FB.expeditionParticipants.location(state);
    if (carried) return FB.world.byId[carried] || null;
    return FB.world.byId[t ? t.currentId : state.player.provinceId] || null;
  };

  /* The story owns admission. The ordinary personal travel owner retains the
     protagonist's temporary position and the separately funded return road. */
  FB.travelAttachTemporaryCarrier = function (state, id, pid) {
    const legDays = FB.travelLegDaysSnapshot(state);
    state.player.travel = {purpose:FB.travelDefault('relationship'), participationId:id,
      homeId:state.player.provinceId, destinationId:pid, destinationRealm:null, currentId:pid,
      phase:'arrived', remainingRoute:[], outboundRoute:[], visited:[pid], legDaysLeft:0,
      legDays:legDays, startTurn:state.turn, cost:0, overhead:0,
      encounters:{culture:0,road:0}, seenCultures:{}, seenEvents:{}, completed:true};
  };
  FB.travelUpdateTemporaryCarrier = function (state,pid) {
    const t=state.player.travel;
    if (!t || !t.participationId || t.phase !== 'arrived') return;
    t.currentId=pid; t.destinationId=pid; t.visited=[pid];
  };
  FB.travelTemporaryReturnQuote = function (state) {
    const t=state.player.travel, P=FB.expeditionParticipants;
    if (!t || !t.participationId || t.phase !== 'arrived') return null;
    const rec=state.stories && state.stories[t.participationId];
    const from=P && P.location(state), home=state.player.provinceId;
    const route=from && FB.travelRoute(from,home), actor=me(state);
    const shadow=Object.assign({},state,{player:Object.assign({},state.player,{provinceId:from})});
    const cost=route && route.length ? FB.travelCostSnapshot(FB.travelDefault('relationship'),route,shadow) : 0;
    const legDays=FB.travelLegDaysSnapshot(state);
    const def=purpose(t.purpose);
    return {allowed:!!(rec && ['pending','active','suspended'].indexOf(rec.status) < 0 &&
      actor && !actor.dead && !state.player.dead && FB.station.isFreeUnlanded(state.player,state) &&
      def && purposeTierAllowed(state,def) && FB.contentPeriodEnabled(state,def) && FB.systemContentEnabled(state,def) &&
      !actor.captive && !actor.prisonerOf && !actor.imprisoned && !actor.exiled &&
      !(FB.justiceCustodyOf && FB.justiceCustodyOf(state,actor.id)) && !(FB.characterGuarded && FB.characterGuarded(state,actor.id)) &&
      !(state.player.flags && state.player.flags.in_prison) && !FB.atWarPersonally(state) &&
      route && route.length && state.player.gold >= cost && !(FB.justiceExileBlocks && route.some(function (pid) {
        return FB.justiceExileBlocks(state,state.player.charId,pid);
      }))), id:t.participationId, from:from, home:home, route:route, cost:cost, legDays:legDays,
      days:route ? FB.travelRouteUnits(from,route)*legDays : 0, turn:state.turn, funds:state.player.gold};
  };
  FB.travelTemporaryReturnApply = function (state, reviewed) {
    const q=FB.travelTemporaryReturnQuote(state);
    if (!q || !q.allowed || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    state.player.gold-=q.cost;
    const t=state.player.travel;
    t.currentId=q.from; t.phase='return'; t.remainingRoute=q.route.slice();
    t.legDays=q.legDays; t.legDaysLeft=q.legDays*FB.landRouteUnits(q.from,q.route[0]);
    t.cost=q.cost; t.overhead=q.cost;
    return true;
  };

  FB.travelRecoveryRoadQuote = function (state,from,home,count) {
    const actor=me(state),purposeId=FB.travelDefault('relationship'),def=purpose(purposeId);
    const route=from && FB.travelRoute(from,home),legDays=FB.travelLegDaysSnapshot(state);
    const shadow=Object.assign({},state,{player:Object.assign({},state.player,{provinceId:from})});
    const cost=route && route.length ? FB.travelCostSnapshot(null,route,shadow)*count : 0;
    return {from:from,route:route,cost:cost,legDays:legDays,days:route ? FB.travelRouteUnits(from,route)*legDays : 0,
      allowed:!!(actor && !actor.dead && (actor.health===undefined || actor.health>0) && !state.player.dead &&
        Number.isSafeInteger(count) && count>0 && count<=16 && home===state.player.provinceId &&
        FB.station.isFreeUnlanded(state.player,state) && def && purposeTierAllowed(state,def) &&
        FB.contentPeriodEnabled(state,def) && FB.systemContentEnabled(state,def) &&
        !actor.captive && !actor.prisonerOf && !actor.imprisoned && !actor.exiled && !actor.travel && !actor.religiousActivity &&
        !(FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state,actor.id)) &&
        !(FB.justiceCustodyOf && FB.justiceCustodyOf(state,actor.id)) && !(FB.characterGuarded && FB.characterGuarded(state,actor.id)) && !(state.player.flags && state.player.flags.in_prison) &&
        !FB.atWarPersonally(state) && !!route && state.player.gold>=cost &&
        !route.some(function(pid){return FB.justiceExileBlocks && FB.justiceExileBlocks(state,actor.id,pid);}))};
  };

  FB.travelPartyReturnStart = function (state,id,from,home,route,legDays,purposeId,cost) {
    clearQueued(state);
    state.player.travel={purpose:purposeId,householdPartyId:id,homeId:home,destinationId:home,destinationRealm:null,
      currentId:from,phase:'return',remainingRoute:route.slice(),outboundRoute:[],visited:[from],
      legDaysLeft:route.length ? legDays*FB.landRouteUnits(from,route[0]) : 0,legDays:legDays,
      startTurn:state.turn,cost:cost,overhead:cost,encounters:{culture:0,road:0},seenCultures:{},seenEvents:{},completed:true};
  };

  /* Settled-only least-time route. Equal-cost ties retain adjacency order,
     including the original breadth-first ordering on ordinary maps. */
  function routeSearch(fromPid, toPid) {
    const targeted = toPid !== undefined && toPid !== null;
    if (!settled(fromPid) || (targeted && !settled(toPid))) return null;
    const prev = {};
    const q = [fromPid];
    const costs = {}, done = {};
    costs[fromPid] = 0;
    prev[fromPid] = fromPid;
    while (q.length) {
      let best = 0;
      for (let i = 1; i < q.length; i++) if (costs[q[i]] < costs[q[best]]) best = i;
      const cur = q.splice(best,1)[0];
      done[cur] = true;
      if (targeted && cur === toPid) return {from:fromPid,prev:prev};
      const adj = FB.world.adj[cur] || {};
      for (const nb in adj) {
        if (done[nb] || !settled(nb)) continue;
        const cost = costs[cur] + FB.landRouteUnits(cur,nb);
        if (costs[nb] !== undefined && costs[nb] <= cost) continue;
        if (costs[nb] === undefined) q.push(nb);
        costs[nb] = cost;
        prev[nb] = cur;
      }
    }
    return targeted ? null : { from:fromPid, prev:prev };
  }

  function routeFromSearch(search, toPid) {
    if (!search) return null;
    if (search.from === toPid) return [];
    if (search.prev[toPid] === undefined) return null;
    const route = [toPid];
    let step = toPid;
    while (step !== search.from) {
      step = search.prev[step];
      if (step !== search.from) route.unshift(step);
    }
    return route;
  }

  FB.travelRoute = function (fromPid, toPid) {
    if (fromPid === toPid) return [];
    return routeFromSearch(routeSearch(fromPid, toPid), toPid);
  };

  function travelTechRequirementSnapshot(state, requirement) {
    const required = requirement === undefined || requirement === null ||
      requirement === '' ? [] :
      (Array.isArray(requirement) ? requirement : [requirement]);
    if (!required.length) return true;
    const rid = FB.techRealmId ? FB.techRealmId(state) : 'player';
    const record = state.realmTech && state.realmTech[rid];
    const completed = record && Array.isArray(record.completed)
      ? record.completed : [];
    const legacy = Array.isArray(state.tech) ? state.tech : [];
    for (let i = 0; i < required.length; i++) {
      if (completed.indexOf(required[i]) < 0 &&
          legacy.indexOf(required[i]) < 0) return false;
    }
    return true;
  }

  /* Interaction cards need exact travel estimates without normalizing old
     saves. Only Transport can affect travel, so inspect its already-saved
     level and technology record directly instead of invoking the mutating
     household-standard and technology accessors. */
  function travelStandardEffectsSnapshot(state) {
    const out = { travelCost:1, travelLegDays:null };
    const p = state && state.player;
    const def = FBDATA.householdStandards &&
      FBDATA.householdStandards.transport;
    const standards = p && p.householdStandards;
    if (!p || FB.station.isLanded(p, state) || !def || !standards ||
        typeof standards !== 'object' || Array.isArray(standards) ||
        !Array.isArray(def.levels)) return out;
    let level = Number(standards.transport);
    if (!isFinite(level)) return out;
    level = Math.max(0, Math.min(def.levels.length, Math.floor(level)));
    const current = level ? def.levels[level - 1] : null;
    if (!current ||
        !travelTechRequirementSnapshot(state, current.requiresTech)) return out;
    const fx = current.fx || {};
    if (fx.travelCost !== undefined && isFinite(Number(fx.travelCost))) {
      out.travelCost = Number(fx.travelCost);
    }
    if (fx.travelLegDays !== undefined &&
        isFinite(Number(fx.travelLegDays))) {
      out.travelLegDays = Number(fx.travelLegDays);
    }
    return out;
  }

  FB.travelLegDaysSnapshot = function (state) {
    let days = Math.max(1, balance('travelLegDays', 3));
    if (state) {
      const modified = travelStandardEffectsSnapshot(state).travelLegDays;
      if (modified !== null && modified !== undefined) {
        days = Math.max(1, modified);
      }
    }
    const traveler = state && state.chars && state.player
      ? state.chars[state.player.charId] : null;
    if (FB.traitBonus) days += FB.traitBonus(traveler, 'travel', 'legDays');
    return Math.max(1, days);
  };

  FB.travelLegDays = function (state) {
    let days = Math.max(1, balance('travelLegDays', 3));
    if (state && FB.householdStandardEffects) {
      const modified = FB.householdStandardEffects(state).travelLegDays;
      if (modified !== null && modified !== undefined) days = Math.max(1, modified);
    }
    const traveler = state && state.chars && state.player
      ? state.chars[state.player.charId] : null;
    if (FB.traitBonus) days += FB.traitBonus(traveler, 'travel', 'legDays');
    return Math.max(1, days);
  };

  FB.travelRouteOverhead = function (routeOrLegs, state) {
    const legs = typeof routeOrLegs === 'number'
      ? routeOrLegs : FB.travelRouteUnits(state && state.player && state.player.provinceId,routeOrLegs);
    const base = Math.ceil(2 + legs * 2 * 0.25);
    const mult = state && FB.householdStandardEffects
      ? FB.householdStandardEffects(state).travelCost : 1;
    const raw = base * mult;
    return state && FB.marketCostQuote ? FB.marketCostQuote(state, raw,
      { provisions:0.65, transport:0.35 }, state.player.provinceId, 'up') : Math.ceil(raw);
  };

  FB.travelCostSnapshot = function (purposeId, routeOrLegs, state) {
    const def = purpose(purposeId);
    const legs = typeof routeOrLegs === 'number'
      ? routeOrLegs : FB.travelRouteUnits(state && state.player && state.player.provinceId,routeOrLegs);
    const supplies = Math.ceil(2 + legs * 2 * 0.25);
    const fee = (def && def.cost) || 0;
    const mult = state ? travelStandardEffectsSnapshot(state).travelCost : 1;
    const quoted = state && FB.marketCostQuote ? FB.marketCostQuote(state,
      supplies * mult, { provisions:0.65, transport:0.35 },
      state.player.provinceId, 'up') : Math.ceil(supplies * mult);
    return quoted + fee;
  };

  FB.travelCost = function (purposeId, routeOrLegs, state) {
    const def = purpose(purposeId);
    const legs = typeof routeOrLegs === 'number'
      ? routeOrLegs : FB.travelRouteUnits(state && state.player && state.player.provinceId,routeOrLegs);
    const supplies = Math.ceil(2 + legs * 2 * 0.25);
    const fee = (def && def.cost) || 0;
    const mult = state && FB.householdStandardEffects
      ? FB.householdStandardEffects(state).travelCost : 1;
    const quoted = state && FB.marketCostQuote ? FB.marketCostQuote(state,
      supplies * mult, { provisions:0.65, transport:0.35 },
      state.player.provinceId, 'up') : Math.ceil(supplies * mult);
    return quoted + fee;
  };

  /* ================= GIFT COURIERS =================
     Gifts crossing the sovereign border travel from the permanent household
     home. Their route, effect, exact object/cash, and leg duration are frozen
     at dispatch; only a failed courier's return destination follows a later
     permanent move of the household. */

  function deliveryRecipientKind(state, kind, id) {
    if (kind === 'character' && FB.realmIdForRulerCharacter) {
      const rid = FB.realmIdForRulerCharacter(state, id);
      if (rid) return { kind:'ruler', id:rid };
    }
    return { kind:kind, id:id };
  }

  function giftRecipientData(state, kind, id) {
    const normalized = deliveryRecipientKind(state, kind, id);
    kind = normalized.kind;
    id = normalized.id;
    if (kind === 'ruler') {
      const r = state.realms && state.realms[id];
      if (!r || !r.alive || !r.ruler || id === 'player' ||
          !r.capital || !settled(r.capital)) return null;
      return {
        kind:kind,
        id:id,
        name:r.ruler.name,
        destinationId:r.capital,
        generation:r.ruler.generation === undefined ? 1 : r.ruler.generation
      };
    }
    if (kind === 'character') {
      const c = state.chars && state.chars[id];
      if (!c || c.dead || id === state.player.charId) return null;
      const destinationId = FB.characterResidence
        ? FB.characterResidence(state, c) : FB.homeOf(state, c);
      if (!destinationId || !settled(destinationId)) return null;
      return {
        kind:kind,
        id:id,
        name:FB.fullName(c),
        destinationId:destinationId,
        generation:null
      };
    }
    return null;
  }

  function provinceSovereign(state, pid) {
    if (!pid) return null;
    if (state.owner && state.owner[pid]) return state.owner[pid];
    const holder = state.holder && state.holder[pid];
    return holder && FB.topRealm ? FB.topRealm(state, holder) : holder || null;
  }

  function deliveryEta(delivery) {
    const route = delivery.remainingRoute || [];
    if (!route.length) return 0;
    const legDays = Math.max(1, Number(delivery.legDays) || 1);
    const left = Math.max(0, Number(delivery.legDaysLeft) || 0);
    return left + FB.travelRouteUnits(route[0],route.slice(1)) * legDays;
  }

  FB.giftDeliveryEnsure = function (state) {
    const p = state.player;
    if (!Array.isArray(p.giftDeliveries)) p.giftDeliveries = [];
    const kept = [];
    const removed = deliveryTickRemovals.get(state);
    for (let i = 0; i < p.giftDeliveries.length; i++) {
      const d = p.giftDeliveries[i];
      if (removed && removed.has(d)) continue;
      if (!d || (d.recipientKind !== 'ruler' &&
          d.recipientKind !== 'character') ||
          (d.giftKind !== 'cash' && d.giftKind !== 'item') ||
          (d.phase !== 'outbound' && d.phase !== 'return') ||
          typeof d.recipientId !== 'string' ||
          typeof d.currentId !== 'string' ||
          !Array.isArray(d.remainingRoute)) continue;
      d.legDays = Math.max(1, Number(d.legDays) || balance('travelLegDays', 3));
      d.legDaysLeft = Math.max(0, Number(d.legDaysLeft) || 0);
      d.effect = Number(d.effect) || 0;
      if (d.giftKind === 'cash') d.amount = Math.max(0, Number(d.amount) || 0);
      kept.push(d);
    }
    p.giftDeliveries = kept;
    return kept;
  };

  function giftDeliverySnapshot(state) {
    const source = state && state.player && state.player.giftDeliveries;
    if (!Array.isArray(source)) return [];
    const removed = deliveryTickRemovals.get(state);
    return source.filter(function (d) {
      if (removed && removed.has(d)) return false;
      return !!(d && (d.recipientKind === 'ruler' ||
        d.recipientKind === 'character') &&
        (d.giftKind === 'cash' || d.giftKind === 'item') &&
        (d.phase === 'outbound' || d.phase === 'return') &&
        typeof d.recipientId === 'string' &&
        typeof d.currentId === 'string' &&
        Array.isArray(d.remainingRoute));
    });
  }

  FB.giftDeliveryPending = function (state, kind, id, options) {
    options = options || {};
    const normalized = deliveryRecipientKind(state, kind, id);
    const deliveries = options.readOnly
      ? giftDeliverySnapshot(state) : FB.giftDeliveryEnsure(state);
    const rulerLookup = options.readOnly
      ? FB.realmRulerCharacterSnapshot : FB.realmRulerCharacter;
    const currentRuler = normalized.kind === 'ruler' && rulerLookup
      ? rulerLookup(state, normalized.id) : null;
    const realm = normalized.kind === 'ruler' &&
      state.realms && state.realms[normalized.id];
    const generation = realm && realm.ruler &&
      (realm.ruler.generation === undefined ? 1 : realm.ruler.generation);
    for (let i = 0; i < deliveries.length; i++) {
      const d = deliveries[i];
      if (d.recipientKind === 'ruler' && normalized.kind === 'ruler' &&
          d.recipientId === normalized.id &&
          d.recipientGeneration === generation) return d;
      if (d.recipientKind === 'character' && currentRuler &&
          d.recipientId === currentRuler.id) return d;
      if (d.recipientKind === normalized.kind &&
          d.recipientKind !== 'ruler' &&
          d.recipientId === normalized.id) return d;
    }
    return null;
  };

  FB.giftDeliveryPreview = function (state, kind, id, options) {
    const recipient = giftRecipientData(state, kind, id);
    const pending = FB.giftDeliveryPending(state, kind, id, options);
    const out = {
      eligible:false,
      pending:pending,
      phase:pending ? pending.phase : null,
      eta:pending ? deliveryEta(pending) : 0
    };
    if (pending) {
      out.eligible = false;
      out.recipientKind = pending.recipientKind;
      out.recipientId = pending.recipientId;
      out.destinationId = pending.phase === 'return'
        ? pending.returnHomeId : pending.destinationId;
      out.foreign = true;
      return out;
    }
    if (!recipient) {
      out.reason = FB.T('That recipient cannot receive a gift.');
      return out;
    }
    const homeId = state.player.provinceId;
    const homeSovereign = provinceSovereign(state, homeId);
    const destinationSovereign = provinceSovereign(state,
      recipient.destinationId);
    const foreign = !!(homeSovereign && destinationSovereign &&
      homeSovereign !== destinationSovereign);
    out.recipientKind = recipient.kind;
    out.recipientId = recipient.id;
    out.recipientName = recipient.name;
    out.recipientGeneration = recipient.generation;
    out.homeId = homeId;
    out.homeSovereign = homeSovereign;
    out.destinationId = recipient.destinationId;
    out.destinationSovereign = destinationSovereign;
    out.foreign = foreign;
    const route = foreign
      ? FB.travelRoute(homeId, recipient.destinationId) : [];
    if (foreign && (!route || !route.length)) {
      out.reason = FB.T('No settled overland courier route reaches the recipient.');
      return out;
    }
    const legDays = options && options.readOnly
      ? FB.travelLegDaysSnapshot(state) : FB.travelLegDays(state);
    out.eligible = true;
    out.route = route || [];
    out.legs = out.route.length;
    out.legDays = legDays;
    out.days = FB.travelRouteUnits(homeId,out.route) * legDays;
    out.eta = out.days;
    return out;
  };

  FB.dispatchGiftDelivery = function (state, spec) {
    spec = spec || {};
    const access = FB.rankAccessStatus && FB.rankAccessStatus(state, {
      kind:spec.recipientKind === 'ruler' ? 'realm' : 'character',
      id:spec.recipientId
    });
    if (access && !access.ready) return false;
    const preview = FB.giftDeliveryPreview(state,
      spec.recipientKind, spec.recipientId);
    if (!preview.eligible || !preview.foreign || preview.pending) return false;
    const p = state.player;
    const giftKind = spec.giftKind;
    const effect = Number(spec.effect) || 0;
    let itemSnapshot = null;
    if (giftKind === 'cash') {
      const amount = Math.max(0, Number(spec.amount) || 0);
      if (p.gold < amount) return false;
    } else if (giftKind === 'item') {
      if (!spec.itemRef || !FB.resolveItem ||
          !FB.resolveItem(state, spec.itemRef) ||
          p.items.indexOf(spec.itemRef) < 0 ||
          (FB.itemAssignment && FB.itemAssignment(state, spec.itemRef)) ||
          (FB.financeCollateralPledged &&
            FB.financeCollateralPledged(state, 'item', spec.itemRef))) {
        return false;
      }
      itemSnapshot = FB.itemParam(state, spec.itemRef, true);
    } else {
      return false;
    }
    if (preview.recipientKind === 'ruler') {
      if (FB.rulerGiftReady && !FB.rulerGiftReady(
          state, preview.recipientId)) return false;
    } else if (FB.socialGiftReady &&
        !FB.socialGiftReady(state, preview.recipientId)) {
      return false;
    }

    const delivery = {
      id:'gift_delivery_' + FB.uid(),
      senderCharId:p.charId,
      recipientKind:preview.recipientKind,
      recipientId:preview.recipientId,
      recipientGeneration:preview.recipientGeneration,
      recipientName:preview.recipientName,
      giftKind:giftKind,
      amount:giftKind === 'cash' ? Math.max(0, Number(spec.amount) || 0) : 0,
      itemRef:giftKind === 'item' ? spec.itemRef : null,
      item:itemSnapshot,
      effect:effect,
      dispatchHomeId:preview.homeId,
      destinationId:preview.destinationId,
      destinationSovereign:preview.destinationSovereign,
      currentId:preview.homeId,
      phase:'outbound',
      remainingRoute:preview.route.slice(),
      outboundRoute:preview.route.slice(),
      legDays:preview.legDays,
      legDaysLeft:preview.legDays * FB.landRouteUnits(preview.homeId,preview.route[0]),
      startedTurn:state.turn,
      outboundArrivalTurn:state.turn + preview.days,
      failedReason:null
    };
    if (giftKind === 'cash') p.gold -= delivery.amount;
    else if (!FB.transferItem(state, delivery.itemRef, null)) return false;
    FB.giftDeliveryEnsure(state).push(delivery);

    const destination = FB.world.byId[delivery.destinationId];
    if (giftKind === 'cash') {
      FB.news(state, FB.msg('news.gift.courier_dispatched_cash',
        '📯 A courier leaves {home} carrying {money:amount} for {recipient} in {destination}; the road should take {days} days.', {
          home:FB.world.byId[delivery.dispatchHomeId].name,
          amount:delivery.amount,
          recipient:delivery.recipientName,
          destination:destination ? destination.name : '',
          days:preview.days
        }));
    } else {
      FB.news(state, FB.msg('news.gift.courier_dispatched_item',
        '📯 A courier leaves {home} carrying {item} for {recipient} in {destination}; the road should take {days} days.', {
          home:FB.world.byId[delivery.dispatchHomeId].name,
          item:delivery.item,
          recipient:delivery.recipientName,
          destination:destination ? destination.name : '',
          days:preview.days
        }));
    }
    return true;
  };

  function deliveryFailureReason(state, d) {
    if (state.player.charId !== d.senderCharId) return 'sender';
    if (d.recipientKind === 'ruler') {
      const r = state.realms && state.realms[d.recipientId];
      if (!r || !r.alive || !r.ruler ||
          (r.ruler.generation === undefined ? 1 : r.ruler.generation) !==
            d.recipientGeneration) return 'recipient';
      if (r.capital !== d.destinationId) return 'moved';
      return null;
    }
    const c = state.chars && state.chars[d.recipientId];
    if (!c || c.dead) return 'recipient';
    if (FB.isReigningRealmRuler && FB.isReigningRealmRuler(state, c)) {
      return 'succeeded';
    }
    const residence = FB.characterResidence
      ? FB.characterResidence(state, c) : FB.homeOf(state, c);
    return residence === d.destinationId ? null : 'moved';
  }

  const deliveryTickRemovals = new WeakMap();
  const deliveryTickBookkeeping = new WeakMap();

  function deliveryNews(state, message) {
    const batch = deliveryTickBookkeeping.get(state);
    if (!batch) return FB.news(state, message);
    if (!batch.archive || batch.archive !== state.chronicle) {
      FB.chronicleNoteHead(state);
      batch.archive = state.chronicle;
    }
    return FB.news(state, message, { preparedChronicle:batch.archive });
  }
  function removeDelivery(state, delivery) {
    const removed = deliveryTickRemovals.get(state);
    if (removed) { removed.add(delivery); return; }
    const deliveries = FB.giftDeliveryEnsure(state);
    const at = deliveries.indexOf(delivery);
    if (at >= 0) deliveries.splice(at, 1);
  }

  function deliveryReturnRoute(delivery, homeId) {
    if (delivery.currentId === homeId) return [];
    return FB.travelRoute(delivery.currentId, homeId);
  }

  function finishGiftReturn(state, delivery) {
    if (delivery.giftKind === 'cash') {
      state.player.gold += delivery.amount;
      FB.news(state, FB.msg('news.gift.courier_returned_cash',
        '📯 The courier reaches your home and restores the undelivered {money:amount} to the household purse.', {
          amount:delivery.amount
        }));
    } else {
      FB.transferItem(state, delivery.itemRef, 'armory', { force:true });
      FB.news(state, FB.msg('news.gift.courier_returned_item',
        '📯 The courier reaches your home and returns {item} to the family armory.', {
          item:delivery.item
        }));
    }
    removeDelivery(state, delivery);
  }

  function beginGiftReturn(state, delivery) {
    delivery.phase = 'return';
    delivery.returnHomeId = state.player.provinceId;
    delivery.remainingRoute =
      deliveryReturnRoute(delivery, delivery.returnHomeId) || [];
    delivery.legDaysLeft = FB.travelNextLegDays(delivery);
    delivery.returnStartedTurn = state.turn;
    delivery.returnArrivalTurn = state.turn + deliveryEta(delivery);
    const destination = FB.world.byId[delivery.destinationId];
    FB.news(state, FB.msg('news.gift.courier_return_begins', {
      forms:{
        select:'value', param:'reason', cases:{
          sender:'📯 The courier reaches {destination}, but the sender is dead; the undelivered gift begins its return journey.',
          recipient:'📯 The courier reaches {destination}, but the recipient is gone; the undelivered gift begins its return journey.',
          succeeded:'📯 The courier reaches {destination}, but the recipient now wears a crown and the old personal offer cannot be delivered; the gift begins its return journey.',
          moved:'📯 The courier reaches {destination}, but the recipient has moved; the undelivered gift begins its return journey.',
          other:'📯 The gift cannot be delivered at {destination}; the courier begins the return journey.'
        }
      }
    }, {
      reason:delivery.failedReason || 'other',
      destination:destination ? destination.name : ''
    }));
    if (!delivery.remainingRoute.length &&
        delivery.currentId === delivery.returnHomeId) {
      finishGiftReturn(state, delivery);
    }
  }

  function finishGiftDelivery(state, delivery) {
    if (delivery.recipientKind === 'ruler') {
      const r = state.realms[delivery.recipientId];
      const standing = FB.adjustStanding(state,
        { kind:'realm', id:delivery.recipientId }, delivery.effect,
        'gift:courier');
      if (FB.noteRulerGift) {
        const batch = deliveryTickBookkeeping.get(state);
        if (batch && (!batch.turns || batch.turns !== state.player.realmGiftTurns)) {
          batch.turns = FB.realmGiftTurns(state);
        }
        FB.noteRulerGift(state, delivery.recipientId, batch && batch.turns);
      }
      const usesFavor = FB.rulerGiftUsesFavor(state, delivery.recipientId);
      const rulerParams = {
        amount:delivery.amount,
        item:delivery.item,
        recipient:r.ruler.name,
        realm:FB.realmNameParam(state, r),
        value:Math.round(standing)
      };
      if (delivery.giftKind === 'cash') {
        if (!delivery.treasuryDelivered) {
          FB.treasuryTransfer(state, null, FB.treasuryCounterparty(state, delivery.recipientId), delivery.amount, true);
          delivery.treasuryDelivered = true;
        }
        if (usesFavor) {
          deliveryNews(state, FB.msg(
            'news.gift.courier_delivered_ruler_cash_favor',
            '🎁 Your courier delivers {money:amount} to {recipient} of {realm}. (Standing {value})',
            rulerParams));
        } else {
          deliveryNews(state, FB.msg(
            'news.gift.courier_delivered_ruler_cash_opinion',
            '🎁 Your courier delivers {money:amount} to {recipient} of {realm}. (Standing {value})',
            rulerParams));
        }
      } else {
        if (usesFavor) {
          deliveryNews(state, FB.msg(
            'news.gift.courier_delivered_ruler_item_favor',
            '🎁 Your courier delivers {item} to {recipient} of {realm}. (Standing {value})',
            rulerParams));
        } else {
          deliveryNews(state, FB.msg(
            'news.gift.courier_delivered_ruler_item_opinion',
            '🎁 Your courier delivers {item} to {recipient} of {realm}. (Standing {value})',
            rulerParams));
        }
      }
    } else {
      const c = state.chars[delivery.recipientId];
      if (delivery.giftKind === 'item') {
        FB.transferItem(state, delivery.itemRef, c.id, { force:true });
      }
      const standing = FB.adjustStanding(state,
        { kind:'character', id:c.id }, delivery.effect, 'gift:courier');
      if (FB.noteSocialGift) FB.noteSocialGift(state, c.id);
      const characterParams = {
        amount:delivery.amount,
        item:delivery.item,
        recipient:FB.fullName(c),
        regard:Math.round(standing)
      };
      deliveryNews(state, delivery.giftKind === 'cash'
        ? FB.msg('news.gift.courier_delivered_character_cash',
          '🎁 Your courier delivers {money:amount} to {recipient}. (Standing {regard})',
          characterParams)
        : FB.msg('news.gift.courier_delivered_character_item',
          '🎁 Your courier delivers {item} to {recipient}. (Standing {regard})',
          characterParams));
    }
    removeDelivery(state, delivery);
  }

  function giftDeliveryArrive(state, delivery) {
    if (!delivery.failedReason) {
      delivery.failedReason = deliveryFailureReason(state, delivery);
    }
    if (delivery.failedReason) beginGiftReturn(state, delivery);
    else finishGiftDelivery(state, delivery);
  }

  function rerouteGiftReturn(state, delivery) {
    const homeId = state.player.provinceId;
    if (delivery.returnHomeId === homeId && delivery.remainingRoute.length) return;
    if (delivery.currentId === homeId) {
      delivery.returnHomeId = homeId;
      delivery.remainingRoute = [];
      delivery.legDaysLeft = 0;
      finishGiftReturn(state, delivery);
      return;
    }
    const route = deliveryReturnRoute(delivery, homeId);
    if (!route || !route.length) return;
    delivery.returnHomeId = homeId;
    delivery.remainingRoute = route;
    delivery.legDaysLeft = FB.travelNextLegDays(delivery);
    delivery.returnArrivalTurn = state.turn + deliveryEta(delivery);
  }

  FB.giftDeliveryTick = function (state) {
    const list = FB.giftDeliveryEnsure(state);
    if (!list.length) return; // no copy, no loop — the ensure above still repairs
    const deliveries = list.slice();
    const removed = new Set();
    deliveryTickRemovals.set(state, removed);
    deliveryTickBookkeeping.set(state, {});
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) timing.count('Gifts: pending visits', deliveries.length);
    const scanEntry = timing && timing.enter('Gifts: checks movement and arrivals');
    try {
      for (let i = 0; i < deliveries.length; i++) {
        const d = deliveries[i];
        if (removed.has(d)) continue;
        if (d.phase === 'outbound' && !d.failedReason) {
          d.failedReason = deliveryFailureReason(state, d);
        } else if (d.phase === 'return') {
          rerouteGiftReturn(state, d);
          if (removed.has(d)) continue;
        }
        if (!d.remainingRoute.length) {
          if (d.phase === 'outbound') giftDeliveryArrive(state, d);
          else if (d.currentId === state.player.provinceId) {
            finishGiftReturn(state, d);
          }
          continue;
        }
        d.legDaysLeft--;
        if (d.legDaysLeft > 0) continue;
        d.currentId = d.remainingRoute.shift();
        d.legDaysLeft = FB.travelNextLegDays(d);
        if (!d.remainingRoute.length) {
          if (d.phase === 'outbound') giftDeliveryArrive(state, d);
          else if (d.currentId === state.player.provinceId) {
            finishGiftReturn(state, d);
          }
        }
      }
    } finally {
      if (timing) timing.leave(scanEntry);
      const removalEntry = timing && timing.enter('Gifts: queue removal');
      try {
      deliveryTickRemovals.delete(state);
      deliveryTickBookkeeping.delete(state);
      if (removed.size) state.player.giftDeliveries = state.player.giftDeliveries.filter(function (d) {
        return !removed.has(d);
      });
      if (timing) timing.count('Gifts: removed', removed.size);
      } finally { if (timing) timing.leave(removalEntry); }
    }
  };

  function purposeTierRange(def) {
    const explicit = !!(def &&
      (def.minTier !== undefined || def.maxTier !== undefined));
    let min = explicit && def.minTier !== undefined ? Math.floor(def.minTier) : 1;
    let max = explicit && def.maxTier !== undefined ? Math.floor(def.maxTier) :
      (explicit ? 7 : 2);
    if (!isFinite(min)) min = 1;
    if (!isFinite(max)) max = explicit ? 7 : 2;
    return {
      min:FB.clamp(min, 1, 7),
      max:FB.clamp(max, 1, 7)
    };
  }

  function purposeTierAllowed(state, def) {
    const range = purposeTierRange(def);
    return FB.station.reaches(state.player, range.min, state) && !FB.station.exceeds(state.player, range.max, state);
  }

  /* Whether the household's station and the date allow a journey for a legend
     at all. War, money and rest are left to travelEligible. */
  FB.travelQuestOpen = function (state) {
    const def = purpose(FB.travelDefault('quest'));
    return !!def && FB.contentPeriodEnabled(state, def) && FB.systemContentEnabled(state, def) &&
      purposeTierAllowed(state, def);
  };

  FB.travelEligible = function (state, purposeId, options) {
    const p = state.player;
    const c = me(state);
    if (FB.characterGuarded && FB.characterGuarded(state,p.charId)) return FB.T('The hosting authority must review this protective guard before departure.');
    const def = purposeId === undefined ? null :
      (typeof purposeId === 'string' ? purpose(purposeId) : purposeId);
    if (!(options && options.readOnly)) FB.travelEnsure(state);
    if (p.travel) return FB.T('Already on the road.');
    if (FB.householdParties && FB.householdParties.journeys && FB.householdParties.journeys.location(state,p.charId)) {
      return FB.T('This person still has a recorded journey location. Resolve that journey before starting another road.');
    }
    if (!c || FB.ageOf(c, state.date.year) < 16) {
      return FB.T('Only an adult can take to the road.');
    }
    if (def && (!FB.contentPeriodEnabled(state, def) || !FB.systemContentEnabled(state, def))) return FB.T('This travel purpose is unavailable.');
    if (purposeId !== undefined && !def) {
      return FB.T('That travel purpose is unavailable.');
    }
    if (def && def.mode === 'quest' && !p.artifactQuest) {
      return FB.T('You are not following a rumor of a legend.');
    }
    const names = FB.risePaths.names(state);
    if (purposeId === undefined && !FB.station.isFreeUnlanded(p, state)) {
      return names ? FB.T('The road is open to the ranks of {low} and {high}.', { low:names[1], high:names[2] })
        : FB.T('The road is open to freeholders and gentry.');
    }
    if (purposeId !== undefined && !purposeTierAllowed(state, def)) {
      if (!FB.station.isFree(p, state)) return names ? FB.T('A bound household cannot take to the road.')
        : FB.T('{Term:serf.other} cannot take to the road.');
      const range = purposeTierRange(def);
      if (range.min === 1 && range.max === 2) {
        return names ? FB.T('This journey is open to the ranks of {low} and {high}.', { low:names[1], high:names[2] })
          : FB.T('This journey is open to freeholders and gentry.');
      }
      return FB.T('This travel purpose is not open at your rank.');
    }
    if (p.flags && p.flags.in_prison) return FB.T('A prisoner cannot leave.');
    if (FB.atWarPersonally(state)) return FB.T('You cannot leave while personally at war.');
    const last = p.cooldowns && p.cooldowns.take_road;
    const cd = balance('travelCooldownDays', 360);
    if (FB.travelPurposeKind(purposeId) !== 'tournament' && last !== undefined && state.turn - last < cd) {
      return FB.T('Ready in {days} days.', {days:cd - (state.turn - last)});
    }
    return true;
  };

  FB.travelAnyPurposeEligible = function (state) {
    let reason = null;
    for (const id in (FBDATA.travelPurposes || {})) {
      const def = purpose(id);
      if (!def || def.targeted) continue;
      const eligible = FB.travelEligible(state, id);
      if (eligible === true) return true;
      if (!reason) reason = eligible;
    }
    return reason || FB.T('No travel purpose is available.');
  };

  function siteAllowed(state, site) {
    const c = me(state);
    if (site.religions && site.religions.indexOf(c.religion) < 0) return false;
    if (site.religionGroups && !site.religionGroups.some(function (id) {
      return FB.faithIsA(c.religion, id, state);
    })) return false;
    return true;
  }

  /* Counties an active special building opens to a sites journey: a
     pilgrimage building to travellers of a listed faith (parents count), a
     school to any student. Idle and ruined buildings open nothing. */
  function buildingSiteCounties(state, purposeId) {
    const kind = FB.travelPurposeKind(purposeId);
    const special = kind === 'pilgrimage' ? 'pilgrimage' : kind === 'study' ? 'school' : null;
    if (!special || !FB.buildingSpecialSites) return [];
    const c = me(state);
    return FB.buildingSpecialSites(state, special).filter(function (row) {
      return special !== 'pilgrimage' || row.special.faiths.some(function (id) {
        return FB.faithIsA(c.religion, id, state);
      });
    }).map(function (row) { return row.provinceId; });
  }

  function addDestination(state, out, seen, purposeId, pid, realmId, opts,
      search) {
    const p = state.player;
    opts = opts || {};
    const def = purpose(purposeId);
    if (!pid || pid === p.provinceId || seen[pid] || !settled(pid)) return;
    if (FB.justiceExileBlocks && FB.justiceExileBlocks(state, p.charId, pid)) return;
    if (!opts.ignoreHistory) {
      if (FB.travelPurposeKind(purposeId) === 'pilgrimage' &&
        ((state.player.travelHistory || []).some(function (entry) { return FB.travelPurposeKind(entry.purpose) === 'pilgrimage'; }) || FB.traitMechanic(me(state), 'pilgrimageExperience') > 0)) return;
      if (FB.travelPurposeKind(purposeId) !== 'pilgrimage' && !(def && def.repeatable) &&
          historyHas(state, purposeId, pid)) return;
    }
    const route = search === undefined
      ? FB.travelRoute(p.provinceId, pid)
      : routeFromSearch(search, pid);
    if (!route || !route.length) return;
    const legDays = opts.readOnly ? FB.travelLegDaysSnapshot(state) : FB.travelLegDays(state);
    const pr = FB.world.byId[pid];
    seen[pid] = 1;
    out.push({
      purpose:purposeId,
      destinationId:pid,
      destinationRealm:realmId || null,
      route:route,
      legs:route.length,
      days:FB.travelRouteUnits(state.player.provinceId,route) * legDays,
      legDays:legDays,
      development:(state.dev && state.dev[pid]) || (pr && pr.dev0) || 1,
      cost:opts.overheadOnly
        ? FB.travelRouteOverhead(route, state)
        : opts.readOnly ? FB.travelCostSnapshot(purposeId, route, state) : FB.travelCost(purposeId, route, state)
    });
  }

  function sortDestinations(out) {
    out.sort(function (a, b) {
      if (a.legs !== b.legs) return a.legs - b.legs;
      const ap = FB.world.byId[a.destinationId];
      const bp = FB.world.byId[b.destinationId];
      return (ap ? ap.name : '').localeCompare(bp ? bp.name : '');
    });
    return out;
  }

  FB.developedMarketDestinations = function (state, minDev, opts) {
    const out = [];
    const seen = {};
    opts = opts || {};
    minDev = Math.max(1, Number(minDev) || 4);
    if (!state || !state.player || !FB.world) return out;
    const target = opts.destinationId && FB.world.byId[opts.destinationId];
    const candidates = target ? [target] :
      (opts.destinationId ? [] : FB.world.provs);
    const search = routeSearch(state.player.provinceId,
      opts.destinationId || undefined);
    for (let i = 0; i < candidates.length; i++) {
      const pr = candidates[i];
      if (!pr.wasteland && (state.dev[pr.id] || pr.dev0 || 1) >= minDev) {
        addDestination(state, out, seen, opts.purpose || FB.travelDefault('trade'),
          pr.id, null, opts, search);
      }
    }
    return sortDestinations(out);
  };

  /* Every other county the roads of this search reach, with its legs. */
  function reachablePlaces(search) {
    const legs = {};
    legs[search.from] = 0;
    function steps(pid) {
      if (legs[pid] === undefined) legs[pid] = steps(search.prev[pid]) + 1;
      return legs[pid];
    }
    return FB.world.provs.filter(function (pr) {
      return search.prev[pr.id] !== undefined && pr.id !== search.from;
    }).map(function (pr) {
      return { destinationId:pr.id, legs:steps(pr.id) };
    });
  }

  /* For each test, the nearest county by road that passes it, or null; the
     lower id wins a tie. A county closed to an exile is passed over. Reads only. */
  FB.travelNearest = function (state, tests) {
    const search = routeSearch(state.player.provinceId);
    const places = search ? reachablePlaces(search).filter(function (place) {
      return !FB.justiceExileBlocks ||
        !FB.justiceExileBlocks(state, state.player.charId, place.destinationId);
    }) : [];
    return tests.map(function (test) {
      let best = null;
      places.forEach(function (place) {
        if (best && (place.legs > best.legs || place.legs === best.legs &&
            place.destinationId > best.destinationId)) return;
        if (test(place.destinationId)) best = place;
      });
      return best && best.destinationId;
    });
  };

  /* Whether a road to the county is still open. A journey under way looks at
     the legs it has left. Before that any road from home will do, and it is
     looked for only every 30 days. Reads only. */
  FB.travelRoadOpen = function (state, pid, trip) {
    if (!settled(pid) || FB.justiceExileBlocks &&
        FB.justiceExileBlocks(state, state.player.charId, pid)) return false;
    if (!trip) return state.turn % 30 !== 0 || !!FB.travelRoute(state.player.provinceId, pid);
    let at = trip.currentId;
    return trip.remainingRoute.every(function (next) {
      const open = settled(next) && (FB.world.adj[at] || {})[next] !== undefined;
      at = next;
      return open;
    });
  };

  /* The markets a buying journey for one item can reach by road, nearest
     first and bounded by balance.travelBuyingMaxDestinations. Reads only. */
  function makerDestinations(state, purposeId, itemId) {
    const search = routeSearch(state.player.provinceId);
    const out = [], seen = {};
    if (!search) return out;
    const places = sortDestinations(reachablePlaces(search));
    const cap = Math.max(1, Math.floor(balance('travelBuyingMaxDestinations', 5)));
    for (let i = 0; i < places.length && out.length < cap; i++) {
      if (FB.itemSeller(state, itemId, places[i].destinationId)) {
        addDestination(state, out, seen, purposeId, places[i].destinationId, null,
          { readOnly:true }, search);
      }
    }
    return out;
  }

  /* A buying journey for one item: its purpose, the nearest markets with
     their costs, and the reason it cannot start, or ''. The markets are listed
     even when the journey is blocked. Reads only. */
  FB.buyingJourney = function (state, itemId, purposeId) {
    const id = purposeId || FB.travelDefault('buying');
    const plan = { purpose:id, choices:[], reason:'' };
    const info = FB.itemDefinition(itemId);
    if (!info || FB.travelPurposeKind(id) !== 'buying') {
      plan.reason = FB.T('That travel purpose is unavailable.');
      return plan;
    }
    plan.choices = makerDestinations(state, id, itemId);
    const eligible = FB.travelEligible(state, id, { readOnly:true });
    if (info.unique && FB.itemOwner(state, itemId)) {
      plan.reason = FB.T('There is only one, and it already has an owner.');
    } else if (eligible !== true) {
      plan.reason = eligible;
    } else if (!plan.choices.length) {
      plan.reason = FB.T('No other market that sells it can be reached by road.');
    }
    return plan;
  };

  /* The journey the household's quest asks for: its purpose, the one
     destination with its cost and days, and the reason it cannot start, or ''.
     The destination is quoted even when the journey is blocked. Reads only. */
  FB.questJourney = function (state, purposeId) {
    const id = purposeId || FB.travelDefault('quest'), found = [];
    const quest = state.player.artifactQuest;
    if (quest) {
      addDestination(state, found, {}, id, quest.destinationId, null, { readOnly:true });
    }
    const eligible = FB.travelEligible(state, id, { readOnly:true });
    return { purpose:id, choice:found[0] || null, reason:eligible !== true ? eligible :
      (found.length ? '' : FB.T('No road leads there now.')) };
  };

  /* itemId is the item a buying journey is for; other purposes ignore it. */
  FB.travelDestinations = function (state, purposeId, itemId) {
    const def = purpose(purposeId);
    const out = [];
    const seen = {};
    if (!def || def.targeted || FB.travelEligible(state, purposeId, {readOnly:true}) !== true) return out;
    if (def.mode === 'makers') {
      const plan = FB.buyingJourney(state, itemId, purposeId);
      return plan.reason ? out : plan.choices;
    }
    if (def.mode === 'quest') {
      const journey = FB.questJourney(state, purposeId);
      return journey.reason ? out : [journey.choice];
    }
    const search = def.mode === 'developed'
      ? null : routeSearch(state.player.provinceId);

    if (def.mode === 'sites') {
      const sites = FBDATA.travelSites || [];
      for (let i = 0; i < sites.length; i++) {
        const site = sites[i];
        if (site.purpose === purposeId && siteAllowed(state, site)) {
          addDestination(state, out, seen, purposeId, site.provinceId, null,
            null, search);
        }
      }
      for (const pid of buildingSiteCounties(state, purposeId)) {
        addDestination(state, out, seen, purposeId, pid, null, null, search);
      }
    } else if (def.mode === 'developed') {
      const minDev = def.minDev || 4;
      const markets = FB.developedMarketDestinations(state, minDev, {
        purpose:purposeId
      });
      for (let i = 0; i < markets.length; i++) {
        out.push(markets[i]);
      }
    } else if (def.mode === 'capitals') {
      for (const rid in state.realms) {
        const realm = state.realms[rid];
        if (realm && realm.alive && realm.capital) {
          addDestination(state, out, seen, purposeId, realm.capital, rid,
            null, search);
        }
      }
    } else if (def.mode === 'foreign') {
      /* Expeditions seek what the traveler is not: every reachable settled
         county of another culture, nearest first, bounded by the configured
         destination cap so the picker stays a list rather than an atlas. */
      const homeCulture = me(state).culture;
      const provs = FB.world.provs || [];
      for (let i = 0; i < provs.length; i++) {
        const pr = provs[i];
        const culture = countyCulture(state, pr.id);
        if (!culture || culture === homeCulture) continue;
        addDestination(state, out, seen, purposeId, pr.id, null, null, search);
      }
      sortDestinations(out);
      const cap = Math.max(1,
        Math.floor(balance('travelExpeditionMaxDestinations', 40)));
      return out.slice(0, cap);
    } else if (def.mode === 'frontier') {
      /* Withdrawal into the wastes: the destination is a wasteland, but the
         route reaches it through one settled gateway county — entirely settled
         legs, then a single final wasteland leg. The nearest reachable gateway
         anchors the attempt; county ids break ties deterministically. */
      const legDays = FB.travelLegDays(state);
      const provs = FB.world.provs || [];
      for (let i = 0; i < provs.length; i++) {
        const waste = provs[i];
        if (!FB.wastelandSettlementEligible(waste) || seen[waste.id]) continue;
        const adjacency = FB.world.adj[waste.id] || {};
        const gateways = [];
        for (const nb in adjacency) {
          if (settled(nb)) gateways.push(nb);
        }
        gateways.sort();
        let best = null;
        for (let gi = 0; gi < gateways.length; gi++) {
          const gatewayId = gateways[gi];
          const settledRoute = routeFromSearch(search, gatewayId);
          /* An empty route means the gateway IS the home county: the
             withdrawal is one wasteland leg. */
          if (!settledRoute) continue;
          const route = settledRoute.concat([waste.id]);
          if (!best || route.length < best.route.length) {
            best = { gatewayId:gatewayId, route:route };
          }
        }
        if (!best) continue;
        seen[waste.id] = 1;
        out.push({
          purpose:purposeId,
          destinationId:waste.id,
          destinationRealm:null,
          gatewayId:best.gatewayId,
          route:best.route,
          legs:best.route.length,
          days:FB.travelRouteUnits(state.player.provinceId,best.route) * legDays,
          legDays:legDays,
          development:1,
          cost:FB.travelCost(purposeId, best.route, state)
        });
      }
    }
    return sortDestinations(out);
  };

  function beginJourney(state, purposeId, choice, opts) {
    if (FB.justiceExileBlocks && FB.justiceExileBlocks(state, state.player.charId, choice.destinationId)) return false;
    opts = opts || {};
    const p = state.player;
    const legDays = choice.legDays || FB.travelLegDays(state);
    const venturePayload = opts.venturePayload;
    let venture = null;
    let upfront = choice.cost;
    let overhead = choice.cost;
    if (venturePayload && venturePayload.kind === 'trade_venture' &&
        FB.travelPurposeKind(purposeId) === 'trade' && FB.tradeVenturePreview &&
        FB.tradeVentureCanStart) {
      const stake = Math.floor(Number(venturePayload.stake) || 0);
      const goodId = venturePayload.goodId || null;
      if (FB.tradeVentureCanStart(
          state, 'accompany', stake, choice.destinationId, goodId) !== true) {
        return false;
      }
      const preview = FB.tradeVenturePreview(state, stake, choice.destinationId,
        goodId);
      if (!preview) return false;
      overhead = preview.overhead;
      upfront = preview.totalCost;
      venture = {
        kind:'trade_venture',
        goodId:preview.goodId,
        originId:preview.originId,
        originPrice:preview.originPrice,
        quantity:preview.quantity,
        stake:preview.stake,
        overhead:preview.overhead,
        destinationId:preview.destinationId,
        route:preview.route.slice(),
        startedTurn:state.turn,
        status:'active'
      };
      if (preview.goodId && !FB.marketTakeStock(state, preview.originId,
          preview.goodId, preview.quantity)) return false;
    }
    if (state.player.gold < upfront) return false;
    p.gold -= upfront;
    p.cooldowns.take_road = state.turn;
    p.travel = {
      purpose:purposeId,
      homeId:p.provinceId,
      destinationId:choice.destinationId,
      destinationRealm:choice.destinationRealm || null,
      currentId:p.provinceId,
      phase:'outbound',
      remainingRoute:choice.route.slice(),
      outboundRoute:choice.route.slice(),
      visited:[p.provinceId],
      legDaysLeft:legDays * FB.landRouteUnits(p.provinceId,choice.route[0]),
      legDays:legDays,
      startTurn:state.turn,
      cost:upfront,
      overhead:overhead,
      encounters:{culture:0,road:0},
      seenCultures:{},
      seenEvents:{},
      completed:false
    };
    if (FB.travelPurposeKind(purposeId) === 'quest') p.artifactQuest.departed = true;
    if (venture) p.travel.venture = venture;
    if (opts.wantedItem) p.travel.wantedItem = opts.wantedItem;
    if (opts.targetCharId) p.travel.targetCharId = opts.targetCharId;
    if (opts.targetCourtship) p.travel.targetCourtship = true;
    if (opts.targetRulerRealm) {
      p.travel.targetRulerRealm = opts.targetRulerRealm;
      p.travel.targetRulerGeneration = opts.targetRulerGeneration;
    }
    /* The frontier attempt freezes everything needed to resolve a later
       settlement: the anchor gateway, its political holder and controlling
       sovereign, and the protagonist. The route, cost, and departure turn are
       already snapshotted on the journey record itself. */
    if (FB.travelPurposeKind(purposeId) === 'frontier' && choice.gatewayId) {
      p.travel.frontier = {
        gatewayId: choice.gatewayId,
        holderId: (state.holder && state.holder[choice.gatewayId]) || null,
        sovereignId: provinceSovereign(state, choice.gatewayId),
        charId: p.charId,
        milestones: 0
      };
    }
    p.travel.seenCultures[me(state).culture] = 1;
    clearQueued(state);
    if (venture) {
      FB.news(state, FB.msg('news.travel.trade_venture_departed',
        '🧭 Set out for {destination} with {money:stake} invested and {money:overhead} paid for the road.', {
          destination:FB.world.byId[p.travel.destinationId].name,
          stake:venture.stake,
          overhead:venture.overhead
        }));
    } else {
      FB.news(state, FB.msg('news.travel.departed',
        '🧭 Set out from {home} for {destination}.', {
          home:FB.world.byId[p.travel.homeId].name,
          destination:FB.world.byId[p.travel.destinationId].name
        }));
    }
    if (FB.map) {
      FB.map.travelPreview = null;
      FB.map.travelTargets = null;
      FB.map.request();
    }
    if (FB.ui && FB.ui.refresh) FB.ui.refresh();
    return true;
  }

  FB.travelStart = function (state, purposeId, destinationId, destinationRealm,
      venturePayload, itemId) {
    const def = purpose(purposeId);
    if (def && def.mode === 'frontier' && !FB.wastelandSettlementEligible(
        FB.world && FB.world.byId[destinationId])) return false;
    if (FB.travelEligible(state, purposeId) !== true) return false;
    if (!def || def.targeted) return false;
    const choices = FB.travelDestinations(state, purposeId, itemId);
    let choice = null;
    for (let i = 0; i < choices.length; i++) {
      if (choices[i].destinationId === destinationId &&
        (!destinationRealm || choices[i].destinationRealm === destinationRealm)) {
        choice = choices[i];
        break;
      }
    }
    if (!choice || state.player.gold < choice.cost) return false;
    return beginJourney(state, purposeId, choice, {
      venturePayload:venturePayload,
      wantedItem:def.mode === 'makers' ? itemId : null
    });
  };

  /* One authored site, with no repair of travel, standards or completion history. */
  FB.travelSiteSnapshot = function (state, siteId) {
    const site = (FBDATA.travelSites || []).filter(function (v) { return v.id === siteId; })[0];
    if (!site || !siteAllowed(state, site) || FB.travelEligible(state, site.purpose, { readOnly:true }) !== true) return null;
    const out = [], seen = {};
    addDestination(state, out, seen, site.purpose, site.provinceId, null, { readOnly:true });
    return out[0] || null;
  };

  FB.travelRealmSnapshot = function (state, purposeId, realmId) {
    const def = purpose(purposeId), realm = state.realms[realmId];
    if (!def || def.targeted || def.mode !== 'capitals' || !realm || !realm.alive ||
        FB.travelEligible(state, purposeId, { readOnly:true }) !== true) return null;
    const out = [], seen = {};
    addDestination(state, out, seen, purposeId, realm.capital, realmId, { readOnly:true });
    return out[0] || null;
  };

  FB.travelActivityCapstoneValid = function (state, ev, ctx) {
    const t = state.player.travel;
    if (ctx.activityJourneyTurn === undefined && !(t && t.religiousActivity)) return true;
    if (!ev || !ev.travel || ev.travel.kind !== 'capstone') return true;
    return !!(t && t.religiousActivity && t.phase === 'arrived' && !t.completed &&
      ctx.activityJourneyTurn === t.startTurn && ctx.destinationId === t.destinationId && purposeMatches(t.purpose, ev.travel.purpose) &&
      FB.religiousActivityJourneyReady(state, t));
  };

  FB.socialVisitPreview = function (state, c, options) {
    const out = {
      eligible:false,
      characterId:c && c.id || null,
      purpose:FB.travelDefault('relationship')
    };
    if (!c || c.dead || c.id === state.player.charId) {
      out.reason = FB.T('That character cannot receive a visit.');
      return out;
    }
    if (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, c.id)) {
      out.reason = FB.T('A captive cannot receive a relationship visit.');
      return out;
    }
    const access = FB.rankAccessStatus(state, {
      kind:'character', id:c.id
    });
    out.access = access;
    out.dailyRate = FB.socialAttentionDailyOpinion
      ? FB.socialAttentionDailyOpinion() * access.standingMultiplier : 0;
    if (!access.ready) {
      out.reason = access.reason;
      return out;
    }
    const eligible = FB.travelEligible(state, FB.travelDefault('relationship'), options);
    if (eligible !== true) {
      out.reason = eligible;
      return out;
    }
    const destinationId = FB.characterResidence ?
      FB.characterResidence(state, c) : FB.homeOf(state, c);
    if (!destinationId || !settled(destinationId)) {
      out.reason = FB.T('Their residence cannot be reached by road.');
      return out;
    }
    if (destinationId === state.player.provinceId) {
      out.reason = FB.T('{name} is already resident in your county.', {
        name:FB.fullName(c)
      });
      return out;
    }
    const route = FB.travelRoute(state.player.provinceId, destinationId);
    if (!route || !route.length) {
      out.reason = FB.T('No settled overland route reaches their county.');
      return out;
    }
    const readOnly = options && options.readOnly;
    const legDays = readOnly
      ? FB.travelLegDaysSnapshot(state) : FB.travelLegDays(state);
    const activeDays = FB.socialAttentionDaysToThreshold ?
      FB.socialAttentionDaysToThreshold(state, c,
        options && options.courtship) : null;
    out.standingThreshold = FB.socialAttentionStandingThreshold
      ? FB.socialAttentionStandingThreshold(state, c,
        options && options.courtship)
      : FB.relationshipOpinionThreshold();
    out.eligible = true;
    out.destinationId = destinationId;
    out.route = route;
    out.legs = route.length;
    out.legDays = legDays;
    out.days = FB.travelRouteUnits(state.player.provinceId,route) * legDays;
    out.cost = readOnly
      ? FB.travelCostSnapshot(FB.travelDefault('relationship'), route, state)
      : FB.travelCost(FB.travelDefault('relationship'), route, state);
    out.minimumStay = FB.travelMinimumStay(out.purpose);
    out.daysToThreshold = activeDays;
    out.daysFromDeparture = activeDays === null ? null : out.days + activeDays;
    return out;
  };

  FB.socialVisitStart = function (state, c, options) {
    options = options || {};
    const preview = FB.socialVisitPreview(state, c, options);
    if (!preview.eligible || state.player.gold < preview.cost) return false;

    if (options.courtship) {
      const alreadyCourting = state.player.courtingId === c.id;
      if (!alreadyCourting && (!FB.canCourt || !FB.canCourt(state, c))) return false;
      if (!FB.beginCourtship ||
          !FB.beginCourtship(state, c, { visitDeparture:true })) return false;
    } else if (!FB.socialAttentionAssign ||
        !FB.socialAttentionAssign(state, c)) {
      return false;
    }

    const targetRulerRealm = FB.realmIdForRulerCharacter
      ? FB.realmIdForRulerCharacter(state, c) : null;
    const started = beginJourney(state, FB.travelDefault('relationship'), {
      destinationId:preview.destinationId,
      destinationRealm:c.royalLine ? c.royalLine.realmId : null,
      route:preview.route,
      legDays:preview.legDays,
      cost:preview.cost
    }, {
      targetCharId:c.id,
      targetCourtship:!!options.courtship,
      targetRulerRealm:targetRulerRealm,
      targetRulerGeneration:targetRulerRealm && state.realms[targetRulerRealm].ruler
        .generation
    });
    if (started && options.courtship) {
      FB.news(state, FB.msg('news.social.courting_visit_begins',
        '🌷 You set out to court {name} in person.', {
          name:FB.fullName(c)
        }));
    }
    return started;
  };

  function eventPool(state, kind, travel) {
    const out = [];
    const events = FBDATA.events || [];
    const def = purpose(travel.purpose);
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!ev.travel || ev.travel.kind !== kind) continue;
      if (kind !== 'work' && travel.seenEvents[ev.id]) continue;
      if (ev.travel.purpose && !purposeMatches(travel.purpose, ev.travel.purpose)) continue;
      if (kind === 'work' && def && def.targeted &&
          !purposeMatches(travel.purpose, ev.travel.purpose)) continue;
      if (!FB.station.reaches(state.player, ev.travel.minTier, state)) continue;
      if (FB.station.exceeds(state.player, ev.travel.maxTier, state)) continue;
      /* contract:true stories exist only while a mercenary contract is
         served; contract:false stories stand down for its duration. */
      if (ev.travel.contract === true && !travel.contract) continue;
      if (ev.travel.contract === false && travel.contract) continue;
      /* A frontier withdrawal happens in an empty waste: only purpose-written
         survival and work stories exist there, never the settled-county work
         that presumes neighbors, stalls, or a hall. */
      if (kind === 'work' && FB.travelPurposeKind(travel.purpose) === 'frontier' &&
          !purposeMatches(travel.purpose, ev.travel.purpose)) continue;
      out.push(ev);
    }
    return out;
  }

  function queueEncounter(state, kind) {
    const t = state.player.travel;
    if (!t) return false;
    const cap = kind === 'culture'
      ? balance('travelCultureEventCap', 3)
      : balance('travelRoadEventCap', 4);
    if ((t.encounters[kind] || 0) >= cap) return false;
    const pool = eventPool(state, kind, t);
    if (!pool.length) return false;
    const ev = FB.pick(pool);
    t.seenEvents[ev.id] = 1;
    t.encounters[kind] = (t.encounters[kind] || 0) + 1;
    queueItem(state, ev.id, t);
    return true;
  }
  function queueWork(state) {
    const t = state.player.travel;
    if (!t) return false;
    let pool = eventPool(state, 'work', t);
    if (pool.length > 1 && t.lastWorkEventId) {
      pool = pool.filter(function (ev) { return ev.id !== t.lastWorkEventId; });
    }
    if (!pool.length) return false;
    const ev = FB.pick(pool);
    t.lastWorkEventId = ev.id;
    t.workEvents = (t.workEvents || 0) + 1;
    queueItem(state, ev.id, t);
    return true;
  }
  function tickDestinationStay(state) {
    const t = state.player.travel;
    if (!t || !t.completed || t.stayStartTurn === undefined) return;
    tickMercenaryContract(state, t);
    if (t.nextWorkTurn === undefined) t.nextWorkTurn = state.turn + nextWorkDelay();
    if (state.turn < t.nextWorkTurn) return;
    queueWork(state);
    t.nextWorkTurn = state.turn + nextWorkDelay();
  }

  function servicePatronAlive(state, t) {
    if (FB.travelPurposeKind(t.purpose) !== 'service') return true;
    const realm = t.destinationRealm && state.realms[t.destinationRealm];
    return !!(realm && realm.alive && realm.capital === t.destinationId);
  }

  /* A paid-service journey to a warring realm's capital becomes a sustained
     mercenary contract when the traveler is a working soldier. The contract
     lives on the journey record, so every ordinary travel exit — return,
     turn back, settlement, succession, or cancellation — disposes of it. */
  FB.mercContractOffer = function (state, t) {
    if (!t || FB.travelPurposeKind(t.purpose) !== 'service' || t.contract) return false;
    if (!servicePatronAlive(state, t)) return false;
    if (!FB.isRealmAtWar(state, t.destinationRealm)) return false;
    const career = FB.careerOf && FB.careerOf(state, me(state));
    if (!career || !career.chosen || !FB.professionHasRole(career.profession, 'arms')) return false;
    return career.rank === 'journeyman' || career.rank === 'master';
  };

  FB.mercContractActive = function (state) {
    const t = state && state.player && state.player.travel;
    return !!(t && t.contract);
  };

  /* Seasonal pay while the contract stands, then the completion or
     peace audiences. Each is queued once per contract term. */
  function tickMercenaryContract(state, t) {
    const contract = t && t.contract;
    if (!contract) return;
    if (!mercContractAtWar(state, contract)) {
      if (!contract.peaceQueued) {
        contract.peaceQueued = true;
        queueItem(state, 'travel_merc_contract_peace', t);
      }
      return;
    }
    const total = mercContractSeasonsTotal();
    const served = Math.min(mercContractServed(state, contract), total);
    while ((contract.paidSeasons || 0) < served) {
      contract.paidSeasons++;
      state.player.gold += mercContractPay();
      const realm = state.realms[contract.realmId];
      FB.news(state, FB.msg('news.lifepath.merc_pay',
        '⚔ The paymaster of {realm} counts out {money:pay} for the season’s service.', {
          realm:realm ? FB.realmNameParam(state, realm) : contract.realmId,
          pay:mercContractPay()
        }));
    }
    if (served >= total && !contract.completeQueued) {
      contract.completeQueued = true;
      queueItem(state, 'travel_merc_contract_complete', t);
    }
  }

  /* Coming home settles the contract one way or the other: a served-out
     term pays its purse even if the farewell audience never opened, while
     an abandoned term costs Standing with the patron. */
  function settleContractOnReturn(state, t) {
    const contract = t && t.contract;
    if (!contract) return;
    delete t.contract;
    const realm = contract.realmId && state.realms[contract.realmId];
    const realmName = realm ? FB.realmNameParam(state, realm) : contract.realmId;
    if (mercContractServed(state, contract) >= mercContractSeasonsTotal()) {
      state.player.gold += mercContractCompletion();
      FB.news(state, FB.msg('news.lifepath.merc_fulfilled',
        '⚔ The contract with {realm} is served out; the final purse of {money:purse} travels home with you.', {
          realm:realmName, purse:mercContractCompletion()
        }));
    } else {
      if (realm && realm.alive && FB.adjustStanding) {
        FB.adjustStanding(state, { kind:'realm', id:contract.realmId },
          balance('mercContractAbandonStanding', -8), 'merc_contract_abandon');
      }
      FB.news(state, FB.msg('news.lifepath.merc_abandoned',
        '⚔ You leave the contract with {realm} before its term; the company will remember.', {
          realm:realmName
        }));
    }
  }

  /* A frontier journey can only continue while its saved attempt record still
     resolves: same protagonist, a recorded gateway, and a destination that is
     still empty land. Anything else ends the attempt through the ordinary
     journey cleanup — no homestead, no property. */
  function frontierAttemptValid(state, t) {
    if (!t || FB.travelPurposeKind(t.purpose) !== 'frontier') return true;
    const frontier = t.frontier;
    if (!frontier || typeof frontier.gatewayId !== 'string') return false;
    if (frontier.charId !== state.player.charId) return false;
    const destination = FB.world.byId[t.destinationId];
    return FB.wastelandSettlementEligible(destination);
  }

  /* The quest's trial waits at the destination until it is answered, also
     after a load that lost the open event. */
  function queueSearch(state, t) {
    const quest = state.player.artifactQuest, eventId = FBDATA.travelRules[t.purpose].arrivalEvent;
    if (!quest || (state.eventQueue || []).some(function (item) { return item.id === eventId; })) return;
    queueItem(state, eventId, t, { artifact:quest.artifact,
      artifactprice:FB.artifactOfferingCost(state, quest.artifact) });
  }

  function arriveDestination(state) {
    const t = state.player.travel;
    if (!t) return;
    t.phase = 'arrived';
    if (t.householdPartyId && FB.householdParties) FB.householdParties.journeys.checkpoint(state,state.stories[t.householdPartyId]);
    if (FB.learnMaternalCustoms) FB.learnMaternalCustoms(state);
    t.legDaysLeft = 0;
    if (FB.localFolkArrive) FB.localFolkArrive(state, t.destinationId);
    const pr = FB.world.byId[t.destinationId];
    const c = me(state);
    const culture = pr && countyCulture(state, pr.id);
    /* A genuinely foreign destination guarantees one mismatch story when the
       road has not already supplied one. A wasteland has no culture, so the
       frontier's final leg never produces one. */
    if (culture && culture !== c.culture && !t.encounters.culture) {
      queueEncounter(state, 'culture');
    }
    FB.queueLifecycleEvents(state, 'travel_arrival', { locationId:t.currentId, destinationId:t.destinationId }, { travel:true });
    if (FB.travelPurposeKind(t.purpose) === 'tournament') {
      t.stayStartTurn = state.turn; t.stayStarted = true; t.completed = true;
      return;
    }
    if (FB.travelPurposeKind(t.purpose) === 'quest') {
      recordCompletion(state);
      t.stayStartTurn = state.turn; t.stayStarted = true; t.workEvents = 0;
      queueSearch(state, t);
      return;
    }
    if (FB.travelPurposeKind(t.purpose) === 'service' && !servicePatronAlive(state, t)) {
      queueItem(state, 'travel_patron_gone', t);
    } else if (FB.mercContractOffer(state, t)) {
      queueItem(state, 'travel_capstone_mercenary', t, {
        realmId:t.destinationRealm,
        mercPay:mercContractPay(),
        mercSeasons:mercContractSeasonsTotal()
      });
    } else {
      queueItem(state, FBDATA.travelRules[t.purpose].arrivalEvent, t);
    }
  }

  function arriveCounty(state) {
    const t = state.player.travel;
    if (!t) return;
    const pr = FB.world.byId[t.currentId];
    const c = me(state);
    const destination = t.currentId === t.destinationId && t.phase === 'outbound';
    const culture = pr && countyCulture(state, pr.id);
    if (culture && culture !== c.culture && !t.seenCultures[culture] &&
      t.encounters.culture < balance('travelCultureEventCap', 3) &&
      (destination || FB.chance(0.65))) {
      queueEncounter(state, 'culture');
    }
    if (culture) t.seenCultures[culture] = 1;
    const roadChance = 0.38 * (1 + (FB.traitBonus
      ? FB.traitBonus(c, 'travel', 'roadIncident') : 0));
    if (!destination && t.encounters.road < balance('travelRoadEventCap', 4) &&
      FB.chance(FB.clamp(roadChance, 0, 1))) {
      queueEncounter(state, 'road');
    }
    if (destination) arriveDestination(state);
  }

  function finishAtHome(state) {
    const p = state.player;
    const t = p.travel;
    if (!t) return;
    if (t.householdPartyId && FB.householdParties) FB.householdParties.journeys.returned(state,t);
    clearQueued(state);
    settleContractOnReturn(state, t);
    if (t.returnVenture && t.returnVenture.status === 'active' &&
        FB.resolveReturnTradeVenture) {
      FB.resolveReturnTradeVenture(state, t);
    }
    if (t.participationId && FB.expeditionParticipants) FB.expeditionParticipants.arrivedHome(state);
    p.travel = null;
    if (FB.localFolkArrive) FB.localFolkArrive(state, p.provinceId);
    FB.news(state, FB.msg('news.travel.returned',
      '🧭 Returned home to {home}.', {home:FB.world.byId[t.homeId].name}));
    if (FB.validateFocus) FB.validateFocus(state);
    if (FB.map) FB.map.request();
  }

  function targetStillValid(state, t) {
    if (!t || !t.targetCharId) return true;
    const c = state.chars[t.targetCharId];
    if (!c || c.dead) return false;
    const marriageResidence = t.marriageResidence;
    if (marriageResidence &&
        marriageResidence.spouseId === c.id &&
        marriageResidence.destinationId === t.destinationId) {
      const me = state.chars[state.player.charId];
      if (!me || !((me.spouseId === c.id) || (c.spouseId === me.id))) {
        return false;
      }
      /* An ordinary spouse shares the traveler’s temporary destination stay
         even though the household’s permanent home has not moved. A reigning
         spouse remains tied to the live capital and invalidates the visit if
         that court itself moves away. */
      if (FB.isReigningRealmRuler && FB.isReigningRealmRuler(state, c)) {
        const reigningResidence = FB.characterResidence
          ? FB.characterResidence(state, c) : FB.homeOf(state, c);
        if (reigningResidence !== t.destinationId) return false;
      }
      return true;
    }
    if (t.targetRulerRealm) {
      const r = state.realms[t.targetRulerRealm];
      if (!r || !r.alive || !r.ruler ||
          r.ruler.generation !== t.targetRulerGeneration ||
          !FB.isReigningRealmRuler ||
          !FB.isReigningRealmRuler(state, c)) return false;
    }
    const residence = FB.characterResidence ?
      FB.characterResidence(state, c) : FB.homeOf(state, c);
    if (residence !== t.destinationId) return false;
    if (!t.targetCourtship) return true;
    const p = state.player;
    if (p.courtingId !== c.id || !p.flags || !p.flags.courting) return false;
    return !!(FB.canCourt && FB.canCourt(state, c, true));
  }

  function endInvalidTargetVisit(state, t) {
    const targetId = t.targetCharId;
    const c = targetId && state.chars[targetId];
    if (state.player.courtingId === targetId) {
      if (c && FB.clearCourtship) FB.clearCourtship(state);
      else {
        state.player.courtingId = null;
        if (state.player.flags) delete state.player.flags.courting;
      }
    }
    if (FB.socialAttentionWithdraw) {
      FB.socialAttentionWithdraw(state, targetId, true);
    }
    clearQueued(state);
    delete t.targetCharId;
    delete t.targetCourtship;
    FB.news(state, FB.msg('news.travel.relationship_visit_ended', {
      forms: {
        select:'value', param:'known', cases:{
          yes:'🧭 The visit to {name} can no longer continue; you turn toward home.',
          no:'🧭 The planned visit can no longer continue; you turn toward home.',
          other:'🧭 The relationship visit ends; you turn toward home.'
        }
      }
    }, {
      known:c ? 'yes' : 'no',
      name:c ? FB.fullName(c) : ''
    }));
    if (t.currentId === t.homeId) {
      finishAtHome(state);
      return;
    }
    const route = FB.travelRoute(t.currentId, t.homeId);
    t.phase = 'return';
    t.remainingRoute = route || [];
    t.legDaysLeft = FB.travelNextLegDays(t);
    if (!t.remainingRoute.length) finishAtHome(state);
    if (FB.map) FB.map.request();
  }

  FB.invalidateSocialVisit = function (state, cid) {
    const t = FB.travelEnsure(state);
    if (!t || !cid || t.targetCharId !== cid) return false;
    endInvalidTargetVisit(state, t);
    return true;
  };

  FB.travelTick = function (state) {
    if (FB.tournaments && FB.systemAvailable(state, 'tournaments')) FB.tournaments.reconcile(state);
    const p = state.player;
    FB.artifactQuestCheck(state);
    const t = FB.travelEnsure(state);
    if (!t) return;
    if (t.householdPartyId && FB.householdParties) {
      const party = state.stories[t.householdPartyId];
      if (party) FB.householdParties.journeys.tick(state,party);
      if (t.partyInterrupted) return;
    }
    if (t.participationId && (p.dead || !me(state) || me(state).dead || me(state).captive || me(state).prisonerOf ||
        me(state).imprisoned || me(state).exiled || p.flags && p.flags.in_prison ||
        FB.justiceCustodyOf && FB.justiceCustodyOf(state,p.charId))) {
      FB.travelCancel(state,null,true);
      return;
    }
    if (t.participationId && t.phase === 'arrived') {
      const pid=FB.expeditionParticipants && FB.expeditionParticipants.location(state);
      if (pid) FB.travelUpdateTemporaryCarrier(state,pid);
      return;
    }
    if (!targetStillValid(state, t)) {
      endInvalidTargetVisit(state, t);
      return;
    }
    if (p.dead || !purpose(t.purpose) ||
      !purposeTierAllowed(state, purpose(t.purpose)) ||
      (p.flags && p.flags.in_prison) ||
      (FB.travelPurposeKind(t.purpose) !== 'tournament' && FB.atWarPersonally(state)) ||
      !frontierAttemptValid(state, t)) {
      FB.travelCancel(state);
      return;
    }
    if (FB.travelPurposeKind(t.purpose) === 'quest' && t.phase !== 'return') {
      if (t.phase === 'outbound' && !p.artifactQuest) {
        FB.travelTurnBack(state);
        return;
      }
      if (t.phase === 'arrived') queueSearch(state, t);
    }
    if (t.phase === 'arrived') {
      if (FB.travelPurposeKind(t.purpose) !== 'tournament') tickDestinationStay(state);
      return;
    }
    if (!t.remainingRoute.length) {
      if (t.phase === 'return') finishAtHome(state);
      else arriveDestination(state);
      return;
    }
    if (FB.travelPurposeKind(t.purpose) === 'tournament' && FB.justiceExileBlocks &&
        FB.justiceExileBlocks(state, p.charId, t.remainingRoute[0])) return;
    t.legDaysLeft--;
    if (t.legDaysLeft > 0) return;
    t.currentId = t.remainingRoute.shift();
    if (t.householdPartyId && FB.householdParties) FB.householdParties.journeys.checkpoint(state,state.stories[t.householdPartyId]);
    if (t.phase === 'outbound') t.visited.push(t.currentId);
    t.legDaysLeft = FB.travelNextLegDays(t);
    arriveCounty(state);
    if (!t.remainingRoute.length && t.phase === 'return') finishAtHome(state);
    if (FB.map) FB.map.request();
  };

  FB.travelStayDays = function (state) {
    return stayDays(state, FB.travelEnsure(state));
  };

  /* The town and city markets of the county where the player is staying at a
     journey's destination, or null anywhere else. */
  FB.travelMarket = function (state) {
    const t = state && state.player && state.player.travel;
    if (!t || t.phase !== 'arrived' || t.participationId || t.partyInterrupted) return null;
    const here = FB.travelLocation(state);
    if (!here || here.id !== t.destinationId) return null;
    const settlements = FB.settlementsOf(state, here.id).filter(function (place) {
      return place.kind === 'town' || place.kind === 'city';
    });
    return settlements.length ? { pid:here.id, settlements:settlements } : null;
  };

  FB.travelTradeReturnRoad = function (travel) {
    if (!travel || travel.householdPartyId || travel.participationId ||
        !settled(travel.destinationId) || !settled(travel.homeId) ||
        travel.destinationId === travel.homeId ||
        (travel.phase === 'arrived' && travel.currentId !== travel.destinationId)) return null;
    const outbound = travel.outboundRoute;
    if (!Array.isArray(outbound) || outbound[outbound.length - 1] !== travel.destinationId) return null;
    const route = outbound.slice(0, -1).reverse().concat(travel.homeId);
    let from = travel.destinationId;
    for (let i = 0; i < route.length; i++) {
      const to = route[i];
      if (!settled(to) || !(FB.world.adj[from] || {})[to]) return null;
      from = to;
    }
    const legDays = Number(travel.legDays);
    const days = isFinite(legDays) && legDays >= 1 ? legDays : Math.max(1, balance('travelLegDays', 3));
    return {route:route, days:FB.travelRouteUnits(travel.destinationId, route) * days};
  };

  FB.travelReturnEligible = function (state, options) {
    const t = FB.travelEnsure(state);
    if (!t) return FB.T('No journey is in progress.');
    if (t.householdPartyId && !(options && options.partyReview)) return FB.T('Review the named travellers and return terms in the household story.');
    if (t.householdPartyId && t.partyInterrupted) return true;
    if (t.participationId) return FB.T('Review departure and the separately priced return road in the expedition story.');
    if (t.phase === 'return') return FB.T('Already returning home.');
    if (FB.travelPurposeKind(t.purpose) === 'tournament') return true;
    if (t.phase !== 'arrived') return true;
    if (!t.householdPartyId && FB.travelPurposeKind(t.purpose) === 'trade' && !FB.travelTradeReturnRoad(t)) {
      return FB.T('The saved road home is no longer passable.');
    }
    const remaining = FB.travelMinimumStay(t.purpose) - stayDays(state, t);
    if (remaining <= 0) return true;
    if (FB.travelPurposeKind(t.purpose) === 'buying') {
      return FB.T('Stay near the market for {days} more days before returning home.', {
        days:remaining
      });
    }
    if (FB.travelPurposeKind(t.purpose) === 'quest') {
      return FB.T('Rest here for {days} more days before returning home.', {
        days:remaining
      });
    }
    if (FB.travelPurposeKind(t.purpose) === 'relationship') {
      return FB.T('Remain on the visit for {days} more days before returning home.', {
        days:remaining
      });
    }
    if (FB.station.isLanded(state.player, state)) {
      return FB.T('Remain in guest residence for {days} more days before returning home.', {
        days:remaining
      });
    }
    return FB.T('Stay and work here for {days} more days before returning home.', {
      days:remaining
    });
  };

  FB.travelSettlementEligible = function (state, options) {
    const p = state.player;
    const t = FB.travelEnsure(state);
    if (t && t.householdPartyId && !(options && options.partyReview)) return FB.T('Review the exact people settling in the household story.');
    if (t && t.partyInterrupted) return FB.T('An interrupted journey supplies no destination residence or local work.');
    if (t && t.participationId) return FB.T('Personal expedition admission supplies no household settlement right.');
    if (t && FB.travelPurposeKind(t.purpose) === 'tournament') return FB.T('A games journey preserves the household home.');
    if (!t || t.phase !== 'arrived') return FB.T('Reach the destination first.');
    if (!FB.station.isFreeUnlanded(p, state)) {
      return FB.T('Only freeholders and gentry may relocate the household this way.');
    }
    /* A frontier withdrawal never relocates into empty land through the
       ordinary rule: the homestead has to be proven first. */
    if (!settled(t.destinationId)) {
      return FB.T('Only a settled county can become a permanent home this way.');
    }
    if (p.travelSettlement) {
      return FB.T('{name} has already made the one permanent move allowed in this lifetime.', {
        name:FB.fullName(me(state))
      });
    }
    const remaining = balance('travelSettleOfferDays', 360) - stayDays(state, t);
    if (remaining > 0) {
      return FB.T('A permanent home can be considered after {days} more days here.', {
        days:remaining
      });
    }
    if ((t.workEvents || 0) < balance('travelSettleWorkEvents', 4)) {
      return FB.T('Build more of a life here through local work before settling permanently.');
    }
    return true;
  };

  function marriageResidenceRecord(state) {
    const t = FB.travelEnsure(state);
    return t && t.marriageResidence ? t.marriageResidence : null;
  }

  function marriageResidenceHeir(state) {
    const heirs = FB.heirsOf ? FB.heirsOf(state) : [];
    return heirs.length ? heirs[0] : null;
  }

  function marriageResidencePregnancyBlocks(state, spouseId) {
    const pregnancy = state.pregnant;
    if (!pregnancy) return false;
    const playerId = state.player.charId;
    return pregnancy.motherId === playerId ||
      pregnancy.fatherId === playerId ||
      pregnancy.motherId === spouseId ||
      pregnancy.fatherId === spouseId;
  }

  /* The post-wedding decision is live-validated every time it is shown and
     again when a button resolves. Passing no mode validates the shared
     situation; "self" and "heir" add their path-specific gates. */
  FB.travelMarriageResidenceEligible = function (state, mode) {
    const p = state && state.player;
    const t = p && FB.travelEnsure(state);
    const residence = t && marriageResidenceRecord(state);
    if (!p || !t || !residence) {
      return FB.T('No post-marriage residence decision is pending.');
    }
    if (FB.travelPurposeKind(t.purpose) !== 'relationship' ||
        residence.destinationId !== t.destinationId) {
      return FB.T('This journey is not the wedding visit that created the decision.');
    }
    if (t.phase !== 'arrived' || t.currentId !== t.destinationId) {
      return t.phase === 'return'
        ? FB.T('The return journey has already begun.')
        : FB.T('Reach the wedding county before deciding where to live.');
    }
    const protagonist = state.chars[p.charId];
    const spouse = state.chars[residence.spouseId];
    if (!protagonist || protagonist.dead || !spouse || spouse.dead ||
        !((protagonist.spouseId === spouse.id) ||
          (spouse.spouseId === protagonist.id))) {
      return FB.T('The marriage that created this choice is no longer in force.');
    }
    if (!FB.station.isLanded(p, state)) {
      return FB.T('Only a {term:baron} or greater ruler may abdicate through this decision.');
    }
    if (!settled(residence.destinationId)) {
      return FB.T('The wedding county can no longer receive the household.');
    }
    if (p.travelSettlement) {
      return FB.T('{name} has already made the one permanent move allowed in this lifetime.', {
        name:FB.fullName(protagonist)
      });
    }

    const heir = marriageResidenceHeir(state);
    if (mode === 'self') {
      if (FB.station.rulesRealm(p, state)) {
        if (!heir) {
          return FB.T('No living lawful heir can receive the realm.');
        }
        if (!state.realms.player || !state.realms.player.alive ||
            !p.provs || !p.provs.length) {
          return FB.T('Your landed realm cannot be handed over intact.');
        }
      }
    } else if (mode === 'heir') {
      if (!heir) {
        return FB.T('No living lawful heir can continue the family’s story.');
      }
      if (FB.station.rulesRealm(p, state) &&
          (!state.realms.player || !state.realms.player.alive ||
            !p.provs || !p.provs.length)) {
        return FB.T('Your landed realm cannot pass through a living abdication.');
      }
      if (marriageResidencePregnancyBlocks(state, spouse.id)) {
        return FB.T('Wait until the current pregnancy ends before leaving this couple outside the managed household.');
      }
    }
    return true;
  };

  /* A quest journey that turns home, settles or breaks off ends its search. */
  function leaveQuest(state, t) {
    if (FB.travelPurposeKind(t.purpose) === 'quest') FB.artifactQuestEnd(state, 'given_up');
  }

  function relocateHousehold(state, destination, t, message) {
    const p = state.player;
    leaveQuest(state, t);
    const party = t.householdPartyId && FB.householdParties && FB.householdParties.journeys;
    const movers = party && party.settlementPeople(state,t);
    if (movers) {
      const residents = FB.householdMembers(state).slice();
      for (const c of residents) {
        const home = FB.characterResidence(state,c);
        c.householdResidenceId = movers.indexOf(c.id) >= 0 ? destination : home;
        c.homeProvinceId = c.householdResidenceId;
      }
      party.settled(state,t);
    }
    const rival = FB.getRole ? FB.getRole(state, 'rival', false) : null;
    if (rival) rival.homeProvinceId = t.homeId;
    clearQueued(state);
    /* Settling in the patron's own lands ends a mercenary contract in good
       order: no purse, no abandonment penalty, no leftover record. */
    if (t.contract) {
      const contractRealm = state.realms[t.contract.realmId];
      delete t.contract;
      FB.news(state, FB.msg('news.lifepath.merc_released',
        '⚔ The contract with {realm} ends in good order; the camp keeps only your name.', {
          realm:contractRealm ? FB.realmNameParam(state, contractRealm) : 'the patron'
        }));
    }
    p.provinceId = destination;
    if (destination !== t.homeId) FB.noteFamilyMilestone(state, 'relocation', destination);
    if (FB.localCouncilValidate) FB.localCouncilValidate(state, false);
    FB.changePlayerLiege(state, null, 'travel:flight');
    delete state.roles.lord;
    delete state.roles.steward;
    delete state.roles.priest;
    if (FB.clearCourtship) FB.clearCourtship(state);
    if (FB.socialAttentionClear) FB.socialAttentionClear(state);
    if (FB.clearFriendship) FB.clearFriendship(state, true);
    else delete state.roles.friend;
    delete state.roles.notable;
    /* The active rival and all household/property/finance records are
       deliberately untouched. Local authority is regenerated at the new home. */
    if (FB.getRole) {
      FB.getRole(state, 'lord', true);
      FB.getRole(state, 'steward', true);
      FB.getRole(state, 'priest', true);
    }
    p.travelSettlement = { turn:state.turn, destinationId:destination };
    p.travel = null;
    if (FB.localFolkArrive) FB.localFolkArrive(state, destination);
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    if (FB.reconcileHouseholdLoadouts) FB.reconcileHouseholdLoadouts(state);
    if (FB.enterpriseList) FB.enterpriseList(state);
    if (FB.map) {
      FB.map.playerProv = destination;
      FB.map.travelPreview = null;
      FB.map.travelTargets = null;
      FB.map.request();
    }
    if (message) FB.news(state, message);
    if (FB.validateFocus) FB.validateFocus(state);
    if (FB.ui && FB.ui.refresh) FB.ui.refresh();
    return true;
  }

  function setCharacterResidence(state, c, destination) {
    if (!c) return;
    c.homeProvinceId = destination;
    if (!state.provChars) return;
    for (const pid in state.provChars) {
      if (!Array.isArray(state.provChars[pid])) continue;
      const at = state.provChars[pid].indexOf(c.id);
      if (at >= 0) state.provChars[pid].splice(at, 1);
    }
    state.provChars[destination] = state.provChars[destination] || [];
    if (state.provChars[destination].indexOf(c.id) < 0) {
      state.provChars[destination].push(c.id);
    }
  }

  FB.travelMarriageResidence = function (state, mode) {
    const p = state.player;
    const t = FB.travelEnsure(state);
    const residence = marriageResidenceRecord(state);
    if (!t || !residence) return false;
    if (mode === 'defer') {
      residence.promptPending = false;
      return true;
    }
    if (FB.travelMarriageResidenceEligible(state, mode) !== true) return false;

    const protagonist = state.chars[p.charId];
    const spouse = state.chars[residence.spouseId];
    const destination = residence.destinationId;
    const heir = marriageResidenceHeir(state); // recomputed at confirmation
    if (mode === 'self') {
      let handedRealm = null;
      if (FB.station.rulesRealm(p, state)) {
        handedRealm = FB.abdicatePlayerRealmToHeir
          ? FB.abdicatePlayerRealmToHeir(state, heir) : null;
        if (!handedRealm) return false;
        p.provs = [];
      } else if (FB.breakAlliance) {
        /* A barony is an office inside the local count’s county rather than
           a realm node, so there is no territorial object to transfer. */
        FB.breakAlliance(state, 'player');
      }
      FB.setPlayerTier(state, 2, { attachLiege:false });
      FB.changePlayerLiege(state, null, 'travel:marriage_residence');
      const rank = FB.risePaths.title(state, 2);
      return relocateHousehold(state, destination, t,
        rank ? FB.msg('news.travel.marriage_residence_rank',
          '💍 You give up your old rank and settle with {spouse} in {destination}. Your rank is now {rank}, and you hold no land there.', {
            spouse:FB.fullName(spouse), destination:FB.world.byId[destination].name, rank:rank
          }) : FB.msg('news.travel.marriage_residence_self', {
          forms: {
            select:'value', param:'landed', cases:{
              yes:'💍 You yield {realm} to {heir} and settle with {spouse} in {destination} as landless gentry.',
              no:'💍 You relinquish the barony and settle with {spouse} in {destination} as landless gentry.',
              other:'💍 You leave office and settle with {spouse} in {destination}.'
            }
          }
        }, {
          landed:handedRealm ? 'yes' : 'no',
          realm:handedRealm ? FB.realmNameParam(state, handedRealm) : '',
          heir:heir ? FB.fullName(heir) : '',
          spouse:FB.fullName(spouse),
          destination:FB.world.byId[destination].name
        }));
    }

    if (mode === 'heir') {
      setCharacterResidence(state, protagonist, destination);
      setCharacterResidence(state, spouse, destination);
      return !!(FB.game && FB.game.succeedTo &&
        FB.game.succeedTo(heir.id, {
          livingAbdication:true,
          formerName:FB.fullName(protagonist),
          destinationId:destination
        }));
    }
    return false;
  };

  FB.travelTurnBack = function (state) {
    const t = FB.travelEnsure(state);
    if (t && t.householdPartyId) return false;
    if (t && FB.travelPurposeKind(t.purpose) === 'tournament' && FB.tournaments) return FB.tournaments.returnHome(state, false);
    if (!t || FB.travelReturnEligible(state) !== true) return false;
    leaveQuest(state, t);
    clearQueued(state);
    if (t.phase === 'outbound' && t.venture && t.venture.status === 'active') {
      t.venture.status = 'cancelled';
      t.venture.cancelledTurn = state.turn;
    }
    const tradeRoad = t.phase === 'arrived' && FB.travelPurposeKind(t.purpose) === 'trade'
      ? FB.travelTradeReturnRoad(t) : null;
    const route = tradeRoad ? tradeRoad.route : (t.visited || [t.homeId]).slice(0, -1).reverse();
    if (t.currentId !== t.homeId && (!route.length || route[route.length - 1] !== t.homeId)) {
      route.push(t.homeId);
    }
    t.phase = 'return';
    t.remainingRoute = route;
    t.legDaysLeft = FB.travelNextLegDays(t);
    if (!route.length) finishAtHome(state);
    else FB.news(state, FB.msg('news.travel.turned_back',
      '🧭 Turned back toward {home}.', {home:FB.world.byId[t.homeId].name}));
    if (FB.map) FB.map.request();
    return true;
  };

  FB.travelReturn = function (state) {
    const t = FB.travelEnsure(state);
    if (t && t.householdPartyId) return false;
    if (t && FB.travelPurposeKind(t.purpose) === 'tournament' && FB.tournaments) return FB.tournaments.returnHome(state, false);
    if (!t || t.phase !== 'arrived' || FB.travelReturnEligible(state) !== true) return false;
    const route = FB.travelPurposeKind(t.purpose) === 'trade'
      ? FB.travelTradeReturnRoad(t).route
      : [t.homeId].concat(t.outboundRoute.slice(0, -1)).reverse();
    leaveQuest(state, t);
    clearQueued(state);
    t.phase = 'return';
    t.remainingRoute = route;
    t.legDaysLeft = FB.travelNextLegDays(t);
    if (!t.remainingRoute.length) finishAtHome(state);
    if (FB.map) FB.map.request();
    return true;
  };

  FB.travelSettle = function (state, options) {
    const p = state.player;
    const t = FB.travelEnsure(state);
    if (!t || t.phase !== 'arrived' || FB.travelSettlementEligible(state, options) !== true) return false;
    const destination = t.destinationId;
    if (t.householdPartyId) return relocateHousehold(state, destination, t, FB.msg('news.travel.named_settled',
      '🧭 Named travellers settle in {destination}.', {destination:FB.world.byId[destination].name}));
    return relocateHousehold(state, destination, t, FB.msg('news.travel.settled',
      '🧭 The household settles in {destination}.', {
        destination:FB.world.byId[destination].name
      }));
  };

  /* ================= FRONTIER SETTLEMENT =================
     A frontier withdrawal (purpose 'frontier') ends not in relocation to a
     settled county but in the materialization of a brand-new one: the shared
     FB.materializeWasteland helper turns the empty land into a development-1
     county of the settler's own culture and faith, owned and held by the
     gateway county's current political controller. The household then moves
     through the ordinary travel-settlement cleanup — consuming the character's
     one lifetime permanent move — and receives a starter land plot, never a
     county title or a demesne entry. */

  function frontierMilestonesRequired() {
    return Math.max(1, Math.floor(balance('frontierMilestonesRequired', 4)));
  }

  FB.frontierSettlementEligible = function (state) {
    const p = state.player;
    const destination = p.travel && FB.world.byId[p.travel.destinationId];
    if (destination && destination.settlementPolicy === 'protected') {
      return FB.T('This scenic region is protected from county settlement. This does not imply that it is uninhabited.');
    }
    const t = FB.travelEnsure(state);
    if (!t || FB.travelPurposeKind(t.purpose) !== 'frontier') {
      return FB.T('Only a withdrawal into the wastes can found a frontier homestead.');
    }
    if (t.phase !== 'arrived') return FB.T('Reach the wasteland first.');
    const frontier = t.frontier;
    if (!frontierAttemptValid(state, t)) {
      return FB.T('This frontier attempt can no longer be completed.');
    }
    if (!FB.station.isFreeUnlanded(p, state)) {
      return FB.T('Only freeholders and gentry may homestead the frontier.');
    }
    if (p.travelSettlement) {
      return FB.T('{name} has already made the one permanent move allowed in this lifetime.', {
        name:FB.fullName(me(state))
      });
    }
    const gateway = FB.world.byId[frontier.gatewayId];
    if (!gateway || !settled(frontier.gatewayId)) {
      return FB.T('The gateway county can no longer anchor a frontier settlement.');
    }
    if (!FB.world.adj[frontier.gatewayId] ||
        !FB.world.adj[frontier.gatewayId][t.destinationId]) {
      return FB.T('The gateway no longer borders this waste.');
    }
    const remaining = balance('travelSettleOfferDays', 360) - stayDays(state, t);
    if (remaining > 0) {
      return FB.T('The land can only be claimed after {days} more days of living from it.', {
        days:remaining
      });
    }
    const required = frontierMilestonesRequired();
    if ((frontier.milestones || 0) < required) {
      return FB.T('Prove the homestead through more frontier work — {done} of {needed} tasks endured.', {
        done:frontier.milestones || 0, needed:required
      });
    }
    return true;
  };

  /* Read-only progress summary for the Deeds commitment row and the
     settlement sheet: gateway, phase, milestones, residence, and whether
     permanent settlement is available. Nothing here is saved state. */
  FB.frontierStatus = function (state) {
    const t = FB.travelEnsure(state);
    if (!t || FB.travelPurposeKind(t.purpose) !== 'frontier' || !t.frontier) return null;
    const gateway = FB.world.byId[t.frontier.gatewayId];
    const required = frontierMilestonesRequired();
    const stayed = stayDays(state, t);
    const residence = balance('travelSettleOfferDays', 360);
    const eligible = t.phase === 'arrived'
      ? FB.frontierSettlementEligible(state) : null;
    return {
      gatewayId: t.frontier.gatewayId,
      gatewayName: gateway ? gateway.name : t.frontier.gatewayId,
      phase: t.phase,
      milestones: t.frontier.milestones || 0,
      milestonesRequired: required,
      stayDays: stayed,
      residenceRequired: residence,
      settlementReady: eligible === true,
      settlementReason: eligible === true ? null : eligible
    };
  };

  FB.frontierSettle = function (state) {
    const p = state.player;
    if (FB.frontierSettlementEligible(state) !== true) return false;
    const t = FB.travelEnsure(state);
    const frontier = t.frontier;
    const pid = t.destinationId;
    const protagonist = me(state);
    /* The gateway's LIVE political controller receives the county; the
       departure snapshot is the fallback for a damaged political record and
       the deterministic reference across save/load. */
    const gatewayId = frontier.gatewayId;
    const holderId = (state.holder && state.holder[gatewayId]) ||
      frontier.holderId;
    const ownerId = (state.owner && state.owner[gatewayId]) ||
      frontier.sovereignId ||
      (holderId && FB.topRealm ? FB.topRealm(state, holderId) : holderId);
    if (!holderId || !ownerId || !protagonist) return false;
    const done = FB.materializeWasteland && FB.materializeWasteland(state, pid, {
      culture: protagonist.culture,
      religion: protagonist.religion,
      holderId: holderId,
      ownerId: ownerId
    });
    if (!done) return false;
    const gatewayName = FB.world.byId[gatewayId].name;
    const moved = relocateHousehold(state, pid, t,
      FB.msg('news.travel.frontier_settled',
        '🛖 The household raises a permanent homestead in {province}, on land answerable to the lord of {gateway}.', {
          province:done.name, gateway:gatewayName
        }));
    if (!moved) return false;
    /* The starter homestead: ordinary commoner land plots at the county head,
       inheritable and productive under the existing holdings rules. */
    const plots = Math.max(1,
      Math.floor(Number(balance('frontierSettlementPlots', 1)) || 1));
    const land = FB.landPlots(state);
    for (let i = 0; i < plots; i++) {
      land.push({ provinceId:pid, settlement:0 });
    }
    FB.news(state, FB.msg('news.travel.frontier_plot',
      '🌾 The family clears its first field at the new homestead — land held by labor and custom.', {}));
    return true;
  };

  FB.travelCancel = function (state, reason, silent) {
    const p = state && state.player;
    if (!p) return false;
    /* A silent cancel comes from death, succession or captivity. It ends a
       quest that has not set out as well. */
    if (silent) FB.artifactQuestEnd(state, 'seeker_gone');
    if (!p.travel) return false;
    const traveler = me(state);
    if (!silent && FB.travelPurposeKind(p.travel.purpose) === 'tournament' && traveler && !traveler.dead && traveler.health > 0 && !p.dead &&
        !(p.flags && p.flags.in_prison) && p.travel.charId === p.charId &&
        FB.atWarPersonally(state) && FB.tournaments) {
      FB.tournaments.returnHome(state, true);
      return true;
    }
    clearQueued(state);
    const t = p.travel;
    if (t.householdPartyId && FB.householdParties && FB.householdParties.journeys.cancel(state,t) &&
        !p.dead && traveler && !traveler.dead) return true;
    if (t.participationId && FB.expeditionParticipants && !p.dead && traveler && !traveler.dead) {
      FB.expeditionParticipants.checkpoint(state,t.currentId,false);
      t.phase='arrived'; t.remainingRoute=[]; t.legDaysLeft=0;
      FB.travelUpdateTemporaryCarrier(state,t.currentId);
      return true;
    }
    if (t.returnVenture && t.returnVenture.status === 'active') {
      t.returnVenture.status = 'cancelled';
      t.returnVenture.cancelledTurn = state.turn;
    }
    if (p.flags && p.flags.in_prison) FB.artifactQuestCheck(state);
    leaveQuest(state, t);
    p.travel = null;
    if (!silent) {
      if ((t.venture && t.venture.status === 'active') || (t.returnVenture && t.returnVenture.status === 'cancelled')) {
        FB.news(state, FB.msg('news.travel.trade_venture_cancelled',
          '🧭 The accompanied venture ends without a payout. The household remains at {home}.', {
            home:FB.world.byId[t.homeId].name
          }));
      } else {
        FB.news(state, FB.msg('news.travel.cancelled',
          '🧭 The journey ends as your station or obligations change. The household remains at {home}.', {
            home:FB.world.byId[t.homeId].name
          }));
      }
      if (FB.validateFocus) FB.validateFocus(state);
    }
    if (FB.map) FB.map.request();
    return true;
  };

  FB.travelValidate = function (state) {
    if (FB.tournaments && FB.systemAvailable(state, 'tournaments')) FB.tournaments.reconcile(state);
    const t = FB.travelEnsure(state);
    if (!t) return true;
    const p = state.player;
    if (!targetStillValid(state, t)) {
      endInvalidTargetVisit(state, t);
      return false;
    }
    if (p.dead || !purpose(t.purpose) ||
      !purposeTierAllowed(state, purpose(t.purpose)) ||
      (p.flags && p.flags.in_prison) ||
      (FB.travelPurposeKind(t.purpose) !== 'tournament' && FB.atWarPersonally(state)) ||
      !frontierAttemptValid(state, t)) {
      FB.travelCancel(state);
      return false;
    }
    return true;
  };

  FB.travelCapstoneDone = function (state) {
    const t = FB.travelEnsure(state);
    if (t && (t.participationId || t.partyInterrupted)) return;
    if (!t || t.phase !== 'arrived') return;
    recordCompletion(state);
    if (t.religiousActivity && FB.religiousActivityJourneyDone) FB.religiousActivityJourneyDone(state, t);
    if (t.stayStarted) return;
    t.stayStarted = true;
    t.stayStartTurn = state.turn;
    t.workEvents = 0;
    t.nextWorkTurn = state.turn + nextWorkDelay();
    clearQueued(state);
    /* A buyer came for the market and has already heard how long the stay is. */
    if (FB.travelPurposeKind(t.purpose) === 'buying') return;
    queueItem(state, FB.travelPurposeKind(t.purpose) === 'relationship'
      ? 'travel_arrival_choice_relationship'
      : (FB.travelPurposeKind(t.purpose) === 'frontier'
        ? 'travel_arrival_choice_frontier'
        : (FB.station.isLanded(state.player, state)
          ? 'travel_arrival_choice_ruler' : 'travel_arrival_choice')), t);
  };

  FB.travelTradeSettle = function (state, outcome, multiplier) {
    const t = FB.travelEnsure(state);
    if (!t || FB.travelPurposeKind(t.purpose) !== 'trade') return false;
    const venture = t.venture;
    if (venture) {
      if (venture.status !== 'active') {
        FB.travelCapstoneDone(state);
        return false;
      }
      let payout;
      if (venture.goodId && isFinite(Number(venture.quantity)) &&
          FB.marketPrice) {
        const livePrice = FB.marketPrice(state, venture.destinationId,
          venture.goodId);
        const charter = FB.marketCharterReturnBonus ?
          FB.marketCharterReturnBonus(state, venture.goodId,
            venture.originId, venture.destinationId, venture.route) : 0;
        payout = Math.round(venture.quantity * livePrice * multiplier *
          (1 + charter) * 100) / 100;
        venture.arrivalPrice = livePrice;
        venture.charterBonus = charter;
        venture.deliveredQuantity = venture.quantity * Math.min(1,
          Math.max(0, multiplier));
        if (FB.marketDeliverStock) FB.marketDeliverStock(state,
          venture.destinationId, venture.goodId, venture.deliveredQuantity);
      } else payout = Math.round(venture.stake * multiplier * 100) / 100;
      venture.outcome = outcome;
      venture.multiplier = multiplier;
      venture.payout = payout;
      venture.status = 'resolved';
      venture.resolvedTurn = state.turn;
      state.player.gold += payout;
    } else {
      /* Compatibility for direct/mod calls to the original fixed-stake trade
         journey, whose ten-gold stake was embedded in purpose.cost. */
      state.player.gold += Math.round(10 * multiplier * 100) / 100;
    }
    FB.travelCapstoneDone(state);
    return true;
  };

  FB.fns = FB.fns || {};
  FB.fns.travel_capstone_done = function (state) {
    FB.travelCapstoneDone(state);
  };
  FB.fns.travel_trade_cautious = function (state) {
    FB.travelTradeSettle(state, 'cautious', 1.2);
  };
  FB.fns.travel_trade_bold_success = function (state) {
    FB.travelTradeSettle(state, 'bold_success', 2.5);
  };
  FB.fns.travel_trade_bold_failure = function (state) {
    FB.travelTradeSettle(state, 'bold_failure', 0.3);
  };
  FB.fns.travel_study_career = function (state) {
    const c = me(state);
    const career = FB.careerOf ? FB.careerOf(state, c) : null;
    const def = career && FBDATA.careers[career.profession];
    if (career) career.experience = (career.experience || 0) + 2;
    if (def && def.skill) FB.gainSkill(c, def.skill, 2);
    else FB.gainSkill(c, 'lea', 1);
    FB.travelCapstoneDone(state);
  };
  FB.fns.travel_work_career = function (state) {
    const c = me(state);
    const career = FB.careerOf ? FB.careerOf(state, c) : null;
    const def = career && FBDATA.careers[career.profession];
    if (career) career.experience = (career.experience || 0) + 1;
    FB.gainSkill(c, def && def.skill ? def.skill : 'ste', 1);
  };

  /* Signing on freezes the contract on the journey record and starts the
     ordinary destination stay; the patron realm is revalidated live at pay,
     completion, and renewal so a collapsed or pacified realm cannot pay. */
  FB.fns.merc_contract_accept = function (state) {
    const t = FB.travelEnsure(state);
    if (!t || FB.travelPurposeKind(t.purpose) !== 'service' || t.phase !== 'arrived') return false;
    /* The stay must always begin — a war that ends between arrival and
       resolution degrades the signature to ordinary court service rather
       than stranding the traveler in a stay that never starts. */
    if (FB.mercContractOffer(state, t)) {
      t.contract = {
        realmId:t.destinationRealm,
        startedTurn:state.turn,
        paidSeasons:0,
        renewals:0
      };
    }
    FB.travelCapstoneDone(state);
    return true;
  };
  FB.fns.merc_contract_ongoing = function (state) {
    const t = FB.travelEnsure(state);
    return !!(t && t.contract && mercContractAtWar(state, t.contract));
  };
  FB.fns.merc_contract_collect = function (state) {
    const t = FB.travelEnsure(state);
    const contract = t && t.contract;
    if (!contract) return false;
    const p = state.player;
    const realm = state.realms[contract.realmId];
    p.gold += mercContractCompletion();
    delete t.contract;
    if (!p.flags.merc_standard && FB.grantItem) {
      const ref = FB.grantItem(state, 'company_standard');
      if (ref) {
        p.flags.merc_standard = 1;
        FB.news(state, FB.msg('news.lifepath.company_standard',
          '🚩 The captain strikes the company’s standard from its pole and presses it into your hands: {item} — a campaign’s proof to hang at home.', {
            item:FB.itemParam ? FB.itemParam(state, ref, true) : ref
          }));
      }
    }
    FB.news(state, FB.msg('news.lifepath.merc_fulfilled',
      '⚔ The contract with {realm} is served out; the final purse of {money:purse} travels home with you.', {
        realm:realm ? FB.realmNameParam(state, realm) : contract.realmId,
        purse:mercContractCompletion()
      }));
    if (FB.travelReturnEligible(state) === true) FB.travelReturn(state);
    return true;
  };
  FB.fns.merc_contract_renew = function (state) {
    const t = FB.travelEnsure(state);
    const contract = t && t.contract;
    if (!contract || !mercContractAtWar(state, contract)) return false;
    contract.startedTurn = state.turn;
    contract.paidSeasons = 0;
    contract.renewals = (contract.renewals || 0) + 1;
    delete contract.completeQueued;
    delete contract.peaceQueued;
    const realm = state.realms[contract.realmId];
    FB.news(state, FB.msg('news.lifepath.merc_renewed',
      '⚔ The contract with {realm} is renewed for another term of seasons.', {
        realm:realm ? FB.realmNameParam(state, realm) : contract.realmId
      }));
    return true;
  };
  FB.fns.merc_contract_release = function (state) {
    const t = FB.travelEnsure(state);
    const contract = t && t.contract;
    if (!contract) return false;
    delete t.contract;
    const realm = state.realms[contract.realmId];
    FB.news(state, FB.msg('news.lifepath.merc_released',
      '⚔ The contract with {realm} ends in good order; the camp keeps only your name.', {
        realm:realm ? FB.realmNameParam(state, realm) : contract.realmId
      }));
    return true;
  };

  /* The expedition record is the durable accomplishment of foreign travel:
     the first charting of a genuinely foreign destination writes the
     family’s Travel Journal exactly once per protagonist life. */
  FB.fns.travel_expedition_record = function (state) {
    const t = FB.travelEnsure(state);
    if (!t || FB.travelPurposeKind(t.purpose) !== 'expedition' || t.phase !== 'arrived') return false;
    const p = state.player;
    const pr = FB.world.byId[t.destinationId];
    const culture = pr && countyCulture(state, pr.id);
    const foreign = !!(culture && culture !== me(state).culture);
    if (foreign && !p.flags.expedition_journal && FB.grantItem) {
      const ref = FB.grantItem(state, 'travel_journal', { origin:{ charId:me(state).id } });
      if (ref) {
        p.flags.expedition_journal = 1;
        FB.news(state, FB.msg('news.lifepath.travel_journal',
          '🗺 Months of coasts, customs, and strange tongues become {item}, written down for the family to keep.', {
            item:FB.itemParam ? FB.itemParam(state, ref, true) : ref
          }));
      }
    }
    FB.travelCapstoneDone(state);
    return true;
  };

  /* Frontier withdrawal stories: a successful piece of frontier work advances
     the attempt's saved milestone count; the persist-or-turn-back story can
     only send the traveler home once the ordinary minimum stay has passed. */
  FB.fns.frontier_milestone = function (state) {
    const t = FB.travelEnsure(state);
    if (!t || FB.travelPurposeKind(t.purpose) !== 'frontier' || !t.frontier) return false;
    t.frontier.milestones = (t.frontier.milestones || 0) + 1;
    return true;
  };
  FB.fns.frontier_leave_ready = function (state) {
    const t = FB.travelEnsure(state);
    return !!(t && FB.travelPurposeKind(t.purpose) === 'frontier' &&
      FB.travelReturnEligible(state) === true);
  };
  FB.fns.frontier_go_home = function (state) {
    const t = FB.travelEnsure(state);
    if (!t || FB.travelPurposeKind(t.purpose) !== 'frontier' || t.phase !== 'arrived') return false;
    if (FB.travelReturnEligible(state) !== true) return false;
    return FB.travelReturn(state);
  };

  /* Map overlay: destination rings while picking, the selected/active route,
     and a traveler marker separate from the household’s gold home flag. */
  FB.renderTravel = function (ctx, toScreen, z, dpr) {
    const map = FB.map;
    const state = FB.state;
    if (!map || !state) return;
    const targets = map.travelTargets || [];
    if (targets.length) {
      ctx.lineWidth = 2 * dpr;
      for (let i = 0; i < targets.length; i++) {
        const pr = FB.world.byId[targets[i]];
        if (!pr) continue;
        const point = toScreen(pr.cx, pr.cy);
        ctx.beginPath();
        ctx.arc(point[0], point[1], (8 + Math.min(5, z)) * dpr, 0, Math.PI * 2);
        ctx.strokeStyle = map.travelSelected === pr.id
          ? 'rgba(255,238,120,0.98)' : 'rgba(120,225,205,0.85)';
        ctx.stroke();
      }
    }

    let route = map.travelPreview;
    const t = state.player.travel;
    if (!route && t) route = [t.currentId].concat(t.remainingRoute || []);
    if (route && route.length > 1) {
      ctx.strokeStyle = 'rgba(120,225,205,0.92)';
      ctx.lineWidth = 2 * dpr;
      ctx.setLineDash([6 * dpr, 4 * dpr]);
      ctx.beginPath();
      for (let i = 0; i < route.length; i++) {
        const pr = FB.world.byId[route[i]];
        if (!pr) continue;
        const point = toScreen(pr.cx, pr.cy);
        if (i === 0) ctx.moveTo(point[0], point[1]);
        else ctx.lineTo(point[0], point[1]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (t) {
      const here = FB.world.byId[t.currentId];
      if (here) {
        const point = toScreen(here.cx, here.cy);
        ctx.font = Math.round(16 * dpr) + 'px Georgia';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText('🧭', point[0], point[1] - 10 * dpr);
        ctx.fillStyle = '#7fe1d2';
        ctx.fillText('🧭', point[0], point[1] - 10 * dpr);
      }
    }
  };
})();
